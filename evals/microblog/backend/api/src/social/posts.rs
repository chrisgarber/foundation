use super::storage::{db_error, statement};
use super::{
    actor, conflict, id, invalid, missing, profiles, timelines, viewer, ApiError, App, Post,
    Problem, ProblemCode, PublishPost,
};
use axum::{
    extract::{rejection::JsonRejection, Path, State},
    http::{header, HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use sea_orm::{ConnectionTrait, FromQueryResult, TransactionTrait};
use std::sync::Arc;

#[derive(FromQueryResult)]
struct Receipt {
    id: i32,
    body: Option<String>,
    reply_to: Option<i32>,
}

async fn receipt(
    cx: &impl ConnectionTrait,
    author: &str,
    key: &str,
) -> Result<Option<Receipt>, ApiError> {
    Receipt::find_by_statement(statement(
        cx,
        "SELECT id,body,reply_to FROM posts WHERE author=$1 AND request_id=$2",
        vec![author.into(), key.into()],
    ))
    .one(cx)
    .await
    .map_err(db_error("post.receipt"))
}

#[utoipa::path(post,path="/posts",request_body=PublishPost,security(("bearer"=[])),
    responses(
        (status=201,body=Post),
        (status=200,description="Original post for a repeated command",body=Post),
        (status=400,body=Problem,content_type="application/problem+json"),
        (status=401,body=Problem,content_type="application/problem+json"),
        (status=403,body=Problem,content_type="application/problem+json"),
        (status=404,body=Problem,content_type="application/problem+json"),
        (status=409,body=Problem,content_type="application/problem+json"),
        (status=503,body=Problem,content_type="application/problem+json")
    )
)]
pub async fn publish(
    State(app): State<Arc<App>>,
    headers: HeaderMap,
    input: Result<Json<PublishPost>, JsonRejection>,
) -> Result<Response, ApiError> {
    let author = actor(&app, &headers).await?;
    let Json(command) = input.map_err(|_| invalid("invalid publish payload"))?;
    let body = command.body.trim();
    if !(1..=280).contains(&body.chars().count()) || command.reply_to.is_some_and(|p| p <= 0) {
        return Err(invalid("invalid post body or parent"));
    }
    let key = uuid::Uuid::parse_str(&command.request_id)
        .map_err(|_| invalid("expected UUID request ID"))?
        .to_string();
    profiles::ensure_registered(&app.db, &author).await?;
    let tx = app.db.begin().await.map_err(db_error("post.begin"))?;
    // The first operation in the transaction is a write. SQLite does not need to
    // upgrade a read snapshot while another writer commits the same request ID.
    let sql="INSERT INTO posts(author,body,reply_to,request_id)
        SELECT $1, $2, CAST($3 AS INTEGER), $4
        WHERE CAST($3 AS INTEGER) IS NULL OR EXISTS (SELECT 1 FROM posts WHERE id=$3 AND body IS NOT NULL)
        ON CONFLICT(author,request_id) DO NOTHING RETURNING id";
    let inserted = tx
        .query_one(statement(
            &tx,
            sql,
            vec![
                author.clone().into(),
                body.into(),
                command.reply_to.into(),
                key.clone().into(),
            ],
        ))
        .await
        .map_err(db_error("post.publish"))?;
    let record = receipt(&tx, &author, &key).await?.ok_or_else(missing)?;
    if record.body.as_deref() != Some(body) || record.reply_to != command.reply_to {
        return Err(conflict(
            "command key already used for a different or deleted post",
        ));
    }
    let post = timelines::one(&tx, Some(&author), record.id).await?;
    tx.commit().await.map_err(db_error("post.commit"))?;
    let status = if inserted.is_some() {
        StatusCode::CREATED
    } else {
        StatusCode::OK
    };
    Ok((
        status,
        [(header::LOCATION, format!("/api/v1/posts/{}", post.id))],
        Json(post),
    )
        .into_response())
}

#[utoipa::path(get,path="/posts/{id}",params(("id"=i32,Path)),security((),("bearer"=[])),
    responses(
        (status=200,body=Post),
        (status=404,body=Problem,content_type="application/problem+json"),
        (status=400,body=Problem,content_type="application/problem+json"),
        (status=503,body=Problem,content_type="application/problem+json"),
        (status=401,body=Problem,content_type="application/problem+json")
    )
)]
pub async fn show(
    State(app): State<Arc<App>>,
    headers: HeaderMap,
    Path(raw): Path<String>,
) -> Result<Json<Post>, ApiError> {
    let subject = viewer(&app, &headers).await?;
    Ok(Json(
        timelines::one(&app.db, subject.as_deref(), id(&raw)?).await?,
    ))
}

#[utoipa::path(delete,path="/posts/{id}",params(("id"=i32,Path)),security(("bearer"=[])),
    responses(
        (status=204),
        (status=400,body=Problem,content_type="application/problem+json"),
        (status=401,body=Problem,content_type="application/problem+json"),
        (status=403,body=Problem,content_type="application/problem+json"),
        (status=404,body=Problem,content_type="application/problem+json"),
        (status=503,body=Problem,content_type="application/problem+json")
    )
)]
pub async fn remove(
    State(app): State<Arc<App>>,
    headers: HeaderMap,
    Path(raw): Path<String>,
) -> Result<StatusCode, ApiError> {
    let subject = actor(&app, &headers).await?;
    let post = id(&raw)?;
    let affected = app
        .db
        .execute(statement(
            &app.db,
            "UPDATE posts SET body=NULL WHERE id=$1 AND author=$2",
            vec![post.into(), subject.into()],
        ))
        .await
        .map_err(db_error("post.delete"))?;
    if affected.rows_affected() == 0 {
        timelines::one(&app.db, None, post).await?;
        return Err(ApiError::new(
            ProblemCode::Forbidden,
            "post.delete",
            "only the author may delete a post",
        ));
    }
    Ok(StatusCode::NO_CONTENT)
}
