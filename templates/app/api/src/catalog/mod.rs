#[cfg(feature = "shared-cache")]
pub(crate) mod cache;
pub(crate) mod repository;

use crate::{
    problem::{ApiError, Problem},
    App,
};
use axum::{
    extract::{rejection::QueryRejection, Query, State},
    Json,
};
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use utoipa::ToSchema;

#[derive(Clone, Serialize, Deserialize, ToSchema)]
pub struct Project {
    pub id: i32,
    pub name: String,
}

#[derive(Deserialize, utoipa::IntoParams)]
#[into_params(parameter_in = Query)]
pub struct Page {
    /// Exclusive project ID cursor. Each page contains at most 50 projects.
    #[param(minimum = 0)]
    after: Option<i32>,
}

#[utoipa::path(get, path = "/api/v1/projects", params(Page), responses(
    (status = 200, description = "Public projects ordered by ID", body = [Project]),
    (status = 400, description = "Invalid cursor", body = Problem, content_type = "application/problem+json"),
    (status = 503, description = "Catalog unavailable", body = Problem, content_type = "application/problem+json")
))]
pub(crate) async fn list_projects(
    State(app): State<Arc<App>>,
    query: Result<Query<Page>, QueryRejection>,
) -> Result<Json<Vec<Project>>, ApiError> {
    let after = query
        .map_err(|_| ApiError::invalid_cursor())?
        .after
        .unwrap_or(0);
    if after < 0 {
        return Err(ApiError::invalid_cursor());
    }
    #[cfg(feature = "shared-cache")]
    if let Some(cache) = &app.cache {
        if after == 0 {
            return cache
                .first_page(&app.db)
                .await
                .map(Json)
                .map_err(|e| ApiError::database("catalog.list_first_page", &e));
        }
    }
    repository::projects(&app.db, after)
        .await
        .map(Json)
        .map_err(|e| ApiError::database("catalog.list_projects", &e))
}
