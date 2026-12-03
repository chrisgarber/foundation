use super::storage::{db_error, statement};
use super::{actor, id, missing, profiles, timelines, ApiError, App, Problem};
use axum::{
    extract::{Path, State},
    http::{HeaderMap, StatusCode},
};
use sea_orm::ConnectionTrait;
use std::sync::Arc;

async fn set_like(
    app: &App,
    headers: &HeaderMap,
    raw: &str,
    active: bool,
) -> Result<StatusCode, ApiError> {
    let subject = actor(app, headers).await?;
    profiles::ensure_registered(&app.db, &subject).await?;
    let post = id(raw)?;
    if active {
        let sql = "INSERT INTO likes(post_id,subject)
            SELECT id,$2 FROM posts WHERE id=$1 AND body IS NOT NULL
            ON CONFLICT(post_id,subject) DO NOTHING";
        let result = app
            .db
            .execute(statement(
                &app.db,
                sql,
                vec![post.into(), subject.clone().into()],
            ))
            .await
            .map_err(db_error("reaction.like"))?;
        if result.rows_affected() == 0 {
            // A repeat for a live post is a success. A missing target is not.
            if !timelines::one(&app.db, Some(&subject), post)
                .await?
                .liked_by_me
            {
                return Err(missing());
            }
        }
    } else {
        timelines::one(&app.db, None, post).await?;
        app.db
            .execute(statement(
                &app.db,
                "DELETE FROM likes WHERE post_id=$1 AND subject=$2",
                vec![post.into(), subject.into()],
            ))
            .await
            .map_err(db_error("reaction.unlike"))?;
    }
    Ok(StatusCode::NO_CONTENT)
}

#[utoipa::path(put,path="/posts/{id}/like",params(("id"=i32,Path)),security(("bearer"=[])),
    responses(
        (status=204),
        (status=400,body=Problem,content_type="application/problem+json"),
        (status=401,body=Problem,content_type="application/problem+json"),
        (status=403,body=Problem,content_type="application/problem+json"),
        (status=404,body=Problem,content_type="application/problem+json"),
        (status=503,body=Problem,content_type="application/problem+json")
    )
)]
pub async fn like(
    State(app): State<Arc<App>>,
    headers: HeaderMap,
    Path(raw): Path<String>,
) -> Result<StatusCode, ApiError> {
    set_like(&app, &headers, &raw, true).await
}

#[utoipa::path(delete,path="/posts/{id}/like",params(("id"=i32,Path)),security(("bearer"=[])),
    responses(
        (status=204),
        (status=400,body=Problem,content_type="application/problem+json"),
        (status=401,body=Problem,content_type="application/problem+json"),
        (status=403,body=Problem,content_type="application/problem+json"),
        (status=404,body=Problem,content_type="application/problem+json"),
        (status=503,body=Problem,content_type="application/problem+json")
    )
)]
pub async fn unlike(
    State(app): State<Arc<App>>,
    headers: HeaderMap,
    Path(raw): Path<String>,
) -> Result<StatusCode, ApiError> {
    set_like(&app, &headers, &raw, false).await
}
