use axum::{
    http::{header, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use sea_orm::{ConnAcquireErr, DbErr, RuntimeErr, SqlxError};
use serde::Serialize;
use utoipa::ToSchema;

/// Stable public identifiers. The browser owns localized copy for each code.
#[derive(Clone, Copy, Debug, Serialize, ToSchema)]
#[serde(rename_all = "snake_case")]
pub enum ProblemCode {
    InvalidRequest,
    Unauthorized,
    Forbidden,
    FeatureDisabled,
    NotFound,
    MethodNotAllowed,
    Unavailable,
}

impl ProblemCode {
    fn status(self) -> StatusCode {
        match self {
            Self::InvalidRequest => StatusCode::BAD_REQUEST,
            Self::Unauthorized => StatusCode::UNAUTHORIZED,
            Self::Forbidden => StatusCode::FORBIDDEN,
            Self::FeatureDisabled | Self::NotFound => StatusCode::NOT_FOUND,
            Self::MethodNotAllowed => StatusCode::METHOD_NOT_ALLOWED,
            Self::Unavailable => StatusCode::SERVICE_UNAVAILABLE,
        }
    }
}

#[derive(Serialize, ToSchema)]
pub struct Problem {
    pub status: u16,
    pub title: &'static str,
    pub code: ProblemCode,
}

pub struct ApiError {
    code: ProblemCode,
    operation: &'static str,
    reason: &'static str,
    // A database-provided SQLSTATE / SQLite error number. Free-text driver messages
    // may contain row values, SQL or credentials and never enter the response or log.
    database_code: Option<String>,
}

impl ApiError {
    pub fn new(code: ProblemCode, operation: &'static str, reason: &'static str) -> Self {
        Self {
            code,
            operation,
            reason,
            database_code: None,
        }
    }
    pub fn invalid_cursor() -> Self {
        Self::new(
            ProblemCode::InvalidRequest,
            "catalog.parse_cursor",
            "expected a nonnegative integer cursor",
        )
    }
    pub fn not_found() -> Self {
        Self::new(ProblemCode::NotFound, "http.route", "no matching route")
    }
    pub fn method_not_allowed() -> Self {
        Self::new(
            ProblemCode::MethodNotAllowed,
            "http.route",
            "method is unsupported for this resource",
        )
    }
    pub fn report_auth(status: StatusCode) -> Self {
        let (code, reason) = match status {
            StatusCode::UNAUTHORIZED => {
                (ProblemCode::Unauthorized, "access token missing or invalid")
            }
            StatusCode::FORBIDDEN => (
                ProblemCode::Forbidden,
                "verified caller lacks report reader permission",
            ),
            _ => (
                ProblemCode::Unavailable,
                "identity verification dependency unavailable",
            ),
        };
        Self::new(code, "reports.authorize", reason)
    }
    pub fn database(operation: &'static str, err: &DbErr) -> Self {
        let reason = match err {
            DbErr::ConnectionAcquire(ConnAcquireErr::Timeout) => {
                "database pool acquisition timed out"
            }
            DbErr::ConnectionAcquire(_) => "database connection pool closed",
            DbErr::Conn(_) => "database connection failed",
            DbErr::Exec(_) => "database statement execution failed",
            DbErr::Query(_) => "database read failed",
            _ => "database operation could not produce the requested result",
        };
        let mut failure = Self::new(ProblemCode::Unavailable, operation, reason);
        if let DbErr::Conn(RuntimeErr::SqlxError(SqlxError::Database(db)))
        | DbErr::Exec(RuntimeErr::SqlxError(SqlxError::Database(db)))
        | DbErr::Query(RuntimeErr::SqlxError(SqlxError::Database(db))) = err
        {
            failure.database_code = db
                .code()
                .map(|s| s.into_owned())
                .filter(|s| s.len() <= 8 && s.bytes().all(|b| b.is_ascii_alphanumeric()));
        }
        failure
    }
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        let status = self.code.status();
        if status.is_server_error() {
            tracing::error!(
                operation = self.operation,
                reason = self.reason,
                database_code = self.database_code.as_deref(),
                status = status.as_u16(),
                "API operation failed"
            );
        } else {
            tracing::info!(
                operation = self.operation,
                reason = self.reason,
                status = status.as_u16(),
                "API request rejected"
            );
        }
        let problem = Problem {
            code: self.code,
            title: status.canonical_reason().unwrap_or("Request failed"),
            status: status.as_u16(),
        };
        let mut response = (status, Json(problem)).into_response();
        response.headers_mut().insert(
            header::CONTENT_TYPE,
            "application/problem+json".parse().unwrap(),
        );
        response
            .headers_mut()
            .insert(header::CACHE_CONTROL, "no-store".parse().unwrap());
        if status == StatusCode::UNAUTHORIZED {
            response
                .headers_mut()
                .insert(header::WWW_AUTHENTICATE, "Bearer".parse().unwrap());
        }
        response
    }
}
