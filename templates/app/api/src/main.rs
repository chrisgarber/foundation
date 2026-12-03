mod auth;
mod catalog;
mod migrations;
mod problem;
mod reports;
mod telemetry;

use axum::{extract::State, http::StatusCode, middleware, routing::get, Json, Router};
use migrations::Migrator;
use problem::{Problem, ProblemCode};
use sea_orm::{ConnectOptions, ConnectionTrait, Database, DatabaseConnection, Statement};
use sea_orm_migration::MigratorTrait;
use std::{env, sync::Arc, time::Duration};
use utoipa::{Modify, OpenApi};

struct App {
    db: DatabaseConnection,
    auth: Option<auth::Verifier>,
    reports_enabled: bool,
    #[cfg(feature = "shared-cache")]
    cache: Option<catalog::cache::SharedCache>,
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
#[openapi(paths(catalog::list_projects, reports::report), components(schemas(catalog::Project, reports::Report, Problem, ProblemCode)), modifiers(&Bearer))]
struct Contract;

fn router(app: App) -> Router {
    let metrics = telemetry::Metrics::new();
    Router::new()
        .route("/api/v1/projects", get(catalog::list_projects))
        .route("/api/v1/reports/summary", get(reports::report))
        .route(
            "/api/v1/openapi.json",
            get(|| async { Json(Contract::openapi()) }),
        )
        .route("/health/live", get(|| async { StatusCode::NO_CONTENT }))
        .route("/health/ready", get(ready))
        .route(
            "/metrics",
            get({
                let metrics = metrics.clone();
                move || async move { metrics.render() }
            }),
        )
        .fallback(|| async { problem::ApiError::not_found() })
        .method_not_allowed_fallback(|| async { problem::ApiError::method_not_allowed() })
        .layer(middleware::from_fn_with_state(metrics, telemetry::measure))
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
        cache: catalog::cache::SharedCache::from_env()?,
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
mod tests;
