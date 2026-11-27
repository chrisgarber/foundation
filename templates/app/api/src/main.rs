mod auth;
#[cfg(feature = "shared-cache")]
mod cache;
mod data;

use axum::{
    extract::{MatchedPath, Query, Request, State},
    http::{HeaderMap, StatusCode},
    middleware::{self, Next},
    response::Response,
    routing::get,
    Json, Router,
};
use data::{Migrator, Project};
use sea_orm::{ConnectOptions, ConnectionTrait, Database, DatabaseConnection, Statement};
use sea_orm_migration::MigratorTrait;
use serde::{Deserialize, Serialize};
use std::{
    env,
    sync::Arc,
    time::{Duration, Instant},
};
use utoipa::{Modify, OpenApi, ToSchema};

struct App {
    db: DatabaseConnection,
    auth: Option<auth::Verifier>,
    reports_enabled: bool,
    #[cfg(feature = "shared-cache")]
    cache: Option<cache::SharedCache>,
}

#[derive(Default, Deserialize, utoipa::IntoParams)]
struct Page {
    /// Exclusive project ID cursor. Each page contains at most 50 projects.
    after: Option<i32>,
}

#[utoipa::path(get, path = "/api/v1/projects", params(Page), responses(
    (status = 200, description = "Public projects ordered by ID", body = [Project]),
    (status = 400, description = "Invalid cursor"), (status = 503, description = "Database unavailable")
))]
async fn list_projects(
    State(app): State<Arc<App>>,
    Query(page): Query<Page>,
) -> Result<Json<Vec<Project>>, StatusCode> {
    let after = page.after.unwrap_or(0);
    if after < 0 {
        return Err(StatusCode::BAD_REQUEST);
    }
    #[cfg(feature = "shared-cache")]
    if let Some(cache) = &app.cache {
        if after == 0 {
            return cache.first_page(&app.db).await.map(Json).map_err(db_error);
        }
    }
    data::projects(&app.db, after)
        .await
        .map(Json)
        .map_err(db_error)
}

#[derive(Serialize, ToSchema)]
struct Report {
    project_count: u64,
}

#[utoipa::path(get, path = "/api/v1/reports/summary", security(("bearer" = [])), responses(
    (status = 200, body = Report), (status = 401, description = "Access token required"),
    (status = 403, description = "Report reader role required"), (status = 404, description = "Feature disabled"),
    (status = 503, description = "Auth or database unavailable")
))]
async fn report(
    State(app): State<Arc<App>>,
    headers: HeaderMap,
) -> Result<(HeaderMap, Json<Report>), StatusCode> {
    if !app.reports_enabled {
        return Err(StatusCode::NOT_FOUND);
    }
    app.auth
        .as_ref()
        .ok_or(StatusCode::SERVICE_UNAVAILABLE)?
        .require_report_reader(&headers)
        .await?;
    let project_count = data::count_projects(&app.db).await.map_err(db_error)?;
    let mut response_headers = HeaderMap::new();
    response_headers.insert("cache-control", "private, no-store".parse().unwrap());
    Ok((response_headers, Json(Report { project_count })))
}

fn db_error(_: sea_orm::DbErr) -> StatusCode {
    tracing::error!(dependency = "database", "query failed");
    StatusCode::SERVICE_UNAVAILABLE
}

async fn ready(State(app): State<Arc<App>>) -> StatusCode {
    match app
        .db
        .query_one(Statement::from_string(
            app.db.get_database_backend(),
            "SELECT id FROM projects LIMIT 1",
        ))
        .await
    {
        Ok(_) => StatusCode::NO_CONTENT,
        _ => StatusCode::SERVICE_UNAVAILABLE,
    }
}

struct Bearer;
impl Modify for Bearer {
    fn modify(&self, spec: &mut utoipa::openapi::OpenApi) {
        use utoipa::openapi::security::{Http, HttpAuthScheme, SecurityScheme};
        spec.components.as_mut().unwrap().add_security_scheme(
            "bearer",
            SecurityScheme::Http(Http::new(HttpAuthScheme::Bearer)),
        );
    }
}

#[derive(OpenApi)]
#[openapi(paths(list_projects, report), components(schemas(Project, Report)), modifiers(&Bearer))]
struct Contract;

async fn measure(req: Request, next: Next) -> Response {
    let start = Instant::now();
    let route = req
        .extensions()
        .get::<MatchedPath>()
        .map(|p| p.as_str().to_owned())
        .unwrap_or_else(|| "unmatched".into());
    let response = next.run(req).await;
    tracing::info!(%route, status = response.status().as_u16(), elapsed_ms = start.elapsed().as_millis() as u64, "http");
    response
}

fn router(app: App) -> Router {
    Router::new()
        .route("/api/v1/projects", get(list_projects))
        .route("/api/v1/reports/summary", get(report))
        .route(
            "/api/v1/openapi.json",
            get(|| async { Json(Contract::openapi()) }),
        )
        .route("/health/live", get(|| async { StatusCode::NO_CONTENT }))
        .route("/health/ready", get(ready))
        .layer(middleware::from_fn(measure))
        .with_state(Arc::new(app))
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    dotenvy::dotenv().ok();
    tracing_subscriber::fmt()
        .json()
        .with_max_level(tracing::Level::INFO)
        .init();
    let command = env::args().nth(1);
    if command.as_deref() == Some("openapi") {
        println!("{}", Contract::openapi().to_pretty_json()?);
        return Ok(());
    }
    let mut options = ConnectOptions::new(
        env::var("DATABASE_URL").unwrap_or_else(|_| "sqlite://foundation.db?mode=rwc".into()),
    );
    options
        .max_connections(8)
        .acquire_timeout(Duration::from_secs(3))
        .sqlx_logging(false);
    let db = Database::connect(options).await?;
    match command.as_deref() {
        Some("migrate") => {
            Migrator::up(&db, None).await?;
            return Ok(());
        }
        None => (),
        Some(other) => anyhow::bail!("Unknown command {other}"),
    }
    let app = App {
        db,
        auth: auth::Verifier::from_env()?,
        reports_enabled: env::var("FEATURE_REPORTS").as_deref() == Ok("true"),
        #[cfg(feature = "shared-cache")]
        cache: cache::SharedCache::from_env()?,
    };
    let listener = tokio::net::TcpListener::bind(
        env::var("BIND_ADDR").unwrap_or_else(|_| "127.0.0.1:3001".into()),
    )
    .await?;
    tracing::info!(address = %listener.local_addr()?, "listening");
    axum::serve(listener, router(app))
        .with_graceful_shutdown(shutdown())
        .await?;
    Ok(())
}

async fn shutdown() {
    #[cfg(unix)]
    {
        let mut term = tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
            .expect("SIGTERM");
        tokio::select! { _ = term.recv() => (), _ = tokio::signal::ctrl_c() => () }
    }
    #[cfg(not(unix))]
    {
        let _ = tokio::signal::ctrl_c().await;
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::{
        body::{to_bytes, Body},
        http::Request,
    };
    use tower::ServiceExt;

    #[tokio::test]
    async fn serves_seeded_projects_and_enforces_feature_boundary() {
        let db = Database::connect("sqlite::memory:").await.unwrap();
        Migrator::up(&db, None).await.unwrap();
        Migrator::up(&db, None).await.unwrap();
        for (path, code, json) in [
            (
                "/api/v1/projects",
                200,
                Some(r#"[{"id":1,"name":"Foundation"}]"#),
            ),
            ("/api/v1/projects?after=1", 200, Some("[]")),
            ("/api/v1/projects?after=-1", 400, None),
            ("/api/v1/reports/summary", 404, None),
            ("/health/ready", 204, None),
        ] {
            let svc = router(App {
                db: db.clone(),
                auth: None,
                reports_enabled: false,
                #[cfg(feature = "shared-cache")]
                cache: None,
            });
            let response = svc
                .oneshot(Request::get(path).body(Body::empty()).unwrap())
                .await
                .unwrap();
            assert_eq!(response.status().as_u16(), code);
            if let Some(expected) = json {
                assert_eq!(
                    to_bytes(response.into_body(), 4096).await.unwrap().as_ref(),
                    expected.as_bytes()
                );
            }
        }
    }
}
