use super::storage::{db_error, statement};
use super::{actor, id, invalid, missing, viewer, ApiError, App, Page, Post, Problem, Profile};
use axum::{
    extract::{rejection::QueryRejection, Path, Query, State},
    http::HeaderMap,
    Json,
};
use sea_orm::{ConnectionTrait, FromQueryResult};
use serde::Deserialize;
use std::sync::Arc;

#[derive(FromQueryResult)]
struct PostRow {
    id: i32,
    handle: String,
    display_name: String,
    body: String,
    reply_to: Option<i32>,
    like_count: i64,
    liked_by_me: bool,
}

impl From<PostRow> for Post {
    fn from(row: PostRow) -> Self {
        Self {
            id: row.id,
            author: Profile {
                handle: row.handle,
                display_name: row.display_name,
            },
            body: row.body,
            reply_to: row.reply_to,
            like_count: row.like_count,
            liked_by_me: row.liked_by_me,
        }
    }
}

enum Source {
    Public,
    Home,
    Replies(i32),
    Single(i32),
}

async fn rows(
    cx: &impl ConnectionTrait,
    source: Source,
    viewer: Option<&str>,
    before: Option<i32>,
    limit: i32,
) -> Result<Vec<Post>, ApiError> {
    let mut args = vec![viewer.map(String::from).into(), before.into(), limit.into()];
    let condition=match source {
        Source::Public => "",
        Source::Home => "AND (p.author=$1 OR EXISTS(SELECT 1 FROM follows f WHERE f.follower=$1 AND f.followed=p.author))",
        Source::Replies(post) => {args.push(post.into()); "AND p.reply_to=$4"},
        Source::Single(post) => {args.push(post.into()); "AND p.id=$4"},
    };
    // Only the closed Source enum contributes SQL. Viewer, keyset and limit are bound.
    let sql = format!(
        "SELECT p.id, a.handle, a.display_name, p.body, p.reply_to,
        (SELECT COUNT(*) FROM likes l WHERE l.post_id=p.id) AS like_count,
        EXISTS(SELECT 1 FROM likes l WHERE l.post_id=p.id AND l.subject=$1) AS liked_by_me
        FROM posts p JOIN profiles a ON a.subject=p.author
        WHERE p.body IS NOT NULL AND (CAST($2 AS INTEGER) IS NULL OR p.id < $2) {condition}
        ORDER BY p.id DESC LIMIT $3"
    );
    let result = PostRow::find_by_statement(statement(cx, &sql, args))
        .all(cx)
        .await
        .map_err(db_error("timeline.read"))?;
    Ok(result.into_iter().map(Post::from).collect())
}

pub(super) async fn one(
    cx: &impl ConnectionTrait,
    viewer: Option<&str>,
    post: i32,
) -> Result<Post, ApiError> {
    rows(cx, Source::Single(post), viewer, None, 1)
        .await?
        .pop()
        .ok_or_else(missing)
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct PageQuery {
    scope: Option<String>,
    before: Option<i32>,
    limit: Option<i32>,
}

impl PageQuery {
    fn parse(query: Result<Query<Self>, QueryRejection>) -> Result<Self, ApiError> {
        let Query(q) = query.map_err(|_| invalid("malformed timeline query"))?;
        if q.limit.is_some_and(|n| !(1..=50).contains(&n)) || q.before.is_some_and(|n| n <= 0) {
            return Err(invalid("invalid timeline bounds"));
        }
        Ok(q)
    }
    async fn load(
        &self,
        cx: &impl ConnectionTrait,
        viewer: Option<&str>,
        source: Source,
    ) -> Result<Json<Page>, ApiError> {
        let limit = self.limit.unwrap_or(20);
        let mut items = rows(cx, source, viewer, self.before, limit + 1).await?;
        let more = items.len() > limit as usize;
        items.truncate(limit as usize);
        let next_before = if more {
            items.last().map(|p| p.id)
        } else {
            None
        };
        Ok(Json(Page { items, next_before }))
    }
}

#[utoipa::path(get,path="/timeline",params(("scope"=Option<String>,Query,description="public (default) or home (bearer required)"),("before"=Option<i32>,Query,description="exclusive post ID"),("limit"=Option<i32>,Query,minimum=1,maximum=50)),security((),("bearer"=[])),
    responses(
        (status=200,body=Page),
        (status=400,body=Problem,content_type="application/problem+json"),
        (status=401,body=Problem,content_type="application/problem+json"),
        (status=503,body=Problem,content_type="application/problem+json")
    )
)]
pub async fn timeline(
    State(app): State<Arc<App>>,
    headers: HeaderMap,
    query: Result<Query<PageQuery>, QueryRejection>,
) -> Result<Json<Page>, ApiError> {
    let q = PageQuery::parse(query)?;
    let (user, source) = match q.scope.as_deref().unwrap_or("public") {
        "public" => (viewer(&app, &headers).await?, Source::Public),
        "home" => (Some(actor(&app, &headers).await?), Source::Home),
        _ => return Err(invalid("unknown timeline scope")),
    };
    q.load(&app.db, user.as_deref(), source).await
}

#[utoipa::path(get,path="/posts/{id}/replies",params(("id"=i32,Path),("before"=Option<i32>,Query),("limit"=Option<i32>,Query,minimum=1,maximum=50)),security((),("bearer"=[])),
    responses(
        (status=200,body=Page),
        (status=400,body=Problem,content_type="application/problem+json"),
        (status=404,body=Problem,content_type="application/problem+json"),
        (status=503,body=Problem,content_type="application/problem+json"),
        (status=401,body=Problem,content_type="application/problem+json")
    )
)]
pub async fn replies(
    State(app): State<Arc<App>>,
    headers: HeaderMap,
    Path(raw): Path<String>,
    query: Result<Query<PageQuery>, QueryRejection>,
) -> Result<Json<Page>, ApiError> {
    let q = PageQuery::parse(query)?;
    if q.scope.is_some() {
        return Err(invalid("unexpected thread scope"));
    }
    let parent = id(&raw)?;
    let user = viewer(&app, &headers).await?;
    one(&app.db, user.as_deref(), parent).await?;
    q.load(&app.db, user.as_deref(), Source::Replies(parent))
        .await
}
