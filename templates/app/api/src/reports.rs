use crate::{
    auth::policy::Permission,
    catalog::repository,
    problem::{ApiError, Problem, ProblemCode},
    App,
};
use axum::{
    extract::State,
    http::{header, HeaderMap},
    Json,
};
use serde::Serialize;
use std::sync::Arc;
use utoipa::ToSchema;

#[derive(Serialize, ToSchema)]
pub struct Report {
    project_count: u64,
}

#[utoipa::path(get, path = "/api/v1/reports/summary", security(("bearer" = [])), responses(
    (status = 200, body = Report),
    (status = 401, description = "Access token required", body = Problem, content_type = "application/problem+json"),
    (status = 403, description = "Report read permission required", body = Problem, content_type = "application/problem+json"),
    (status = 404, description = "Feature disabled", body = Problem, content_type = "application/problem+json"),
    (status = 503, description = "Auth or database unavailable", body = Problem, content_type = "application/problem+json")
))]
pub(crate) async fn report(
    State(app): State<Arc<App>>,
    headers: HeaderMap,
) -> Result<(HeaderMap, Json<Report>), ApiError> {
    if !app.reports_enabled {
        return Err(ApiError::new(
            ProblemCode::FeatureDisabled,
            "reports.summary",
            "report feature is disabled",
        ));
    }
    app.auth
        .as_ref()
        .ok_or_else(|| {
            ApiError::new(
                ProblemCode::Unavailable,
                "reports.authorize",
                "identity verifier is not configured",
            )
        })?
        .require(&headers, Permission::ReadReports)
        .await
        .map_err(ApiError::report_auth)?;
    let project_count = repository::count_projects(&app.db)
        .await
        .map_err(|e| ApiError::database("reports.count_projects", &e))?;
    let mut headers = HeaderMap::new();
    headers.insert(header::CACHE_CONTROL, "private, no-store".parse().unwrap());
    Ok((headers, Json(Report { project_count })))
}
