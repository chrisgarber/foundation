//! Social HTTP contracts and actor resolution. Storage rules belong to each capability.
pub mod demo;
pub mod migration;
mod posts;
mod profiles;
mod reactions;
mod storage;
#[cfg(test)]
mod tests;
mod timelines;

use crate::{
    problem::{ApiError, Problem, ProblemCode},
    App,
};
use axum::{
    extract::Request,
    http::{header, HeaderMap, StatusCode},
    middleware,
    response::Response,
    routing::{get, post, put},
    Router,
};
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use utoipa::{OpenApi, ToSchema};

#[derive(Debug, Clone, Serialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct Profile {
    pub handle: String,
    pub display_name: String,
}

#[derive(Serialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct ProfileView {
    pub handle: String,
    pub display_name: String,
    pub followed_by_me: bool,
}

#[derive(Serialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct Post {
    pub id: i32,
    pub author: Profile,
    pub body: String,
    pub reply_to: Option<i32>,
    pub like_count: i64,
    pub liked_by_me: bool,
}

#[derive(Serialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct Page {
    pub items: Vec<Post>,
    pub next_before: Option<i32>,
}

#[derive(Deserialize, ToSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct EditProfile {
    pub handle: String,
    pub display_name: String,
}

#[derive(Deserialize, ToSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct PublishPost {
    pub body: String,
    pub reply_to: Option<i32>,
    pub request_id: String,
}

#[derive(OpenApi)]
#[openapi(
    paths(
        profiles::show,
        profiles::me,
        profiles::save,
        posts::publish,
        posts::show,
        posts::remove,
        timelines::timeline,
        timelines::replies,
        reactions::like,
        reactions::unlike,
        profiles::follow,
        profiles::unfollow
    ),
    components(schemas(
        Profile,
        ProfileView,
        Post,
        Page,
        EditProfile,
        PublishPost,
        Problem,
        ProblemCode
    ))
)]
pub struct Contract;

pub fn router() -> Router<Arc<App>> {
    Router::new()
        .route("/me/profile", get(profiles::me).put(profiles::save))
        .route("/profiles/{handle}", get(profiles::show))
        .route(
            "/profiles/{handle}/follow",
            put(profiles::follow).delete(profiles::unfollow),
        )
        .route("/posts", post(posts::publish))
        .route("/posts/{id}", get(posts::show).delete(posts::remove))
        .route("/posts/{id}/replies", get(timelines::replies))
        .route(
            "/posts/{id}/like",
            put(reactions::like).delete(reactions::unlike),
        )
        .route("/timeline", get(timelines::timeline))
        .layer(middleware::from_fn(private_response))
}

async fn private_response(req: Request, next: middleware::Next) -> Response {
    let mut response = next.run(req).await;
    response
        .headers_mut()
        .insert(header::CACHE_CONTROL, "private, no-store".parse().unwrap());
    response
}

async fn actor(app: &App, headers: &HeaderMap) -> Result<String, ApiError> {
    if !headers.contains_key(header::AUTHORIZATION) {
        return Err(ApiError::new(
            ProblemCode::Unauthorized,
            "identity.verify",
            "a bearer token is required",
        ));
    }
    let verifier = app.auth.as_ref().ok_or_else(|| {
        ApiError::new(
            ProblemCode::Unavailable,
            "identity.verify",
            "identity provider is unconfigured",
        )
    })?;
    verifier.subject(headers).await.map_err(|status| {
        if status == StatusCode::UNAUTHORIZED {
            ApiError::new(
                ProblemCode::Unauthorized,
                "identity.verify",
                "invalid access token",
            )
        } else {
            ApiError::new(
                ProblemCode::Unavailable,
                "identity.verify",
                "identity service unavailable",
            )
        }
    })
}

async fn viewer(app: &App, headers: &HeaderMap) -> Result<Option<String>, ApiError> {
    if headers.contains_key(header::AUTHORIZATION) {
        Ok(Some(actor(app, headers).await?))
    } else {
        Ok(None)
    }
}

fn invalid(reason: &'static str) -> ApiError {
    ApiError::new(ProblemCode::InvalidRequest, "social.validate", reason)
}

fn conflict(reason: &'static str) -> ApiError {
    ApiError::new(ProblemCode::Conflict, "social.write", reason)
}

fn missing() -> ApiError {
    ApiError::new(
        ProblemCode::NotFound,
        "social.lookup",
        "resource unavailable",
    )
}

fn id(raw: &str) -> Result<i32, ApiError> {
    raw.parse::<i32>()
        .ok()
        .filter(|id| *id > 0)
        .ok_or_else(|| invalid("expected a positive integer"))
}
