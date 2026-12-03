//! Bound statements and API error mapping shared by the social repositories.
use super::{conflict, ApiError};
use sea_orm::{ConnectionTrait, DbErr, SqlErr, Statement, Value};

pub fn statement(cx: &impl ConnectionTrait, sql: &str, params: Vec<Value>) -> Statement {
    Statement::from_sql_and_values(cx.get_database_backend(), sql, params)
}

pub fn db_error(operation: &'static str) -> impl FnOnce(DbErr) -> ApiError {
    move |e| ApiError::database(operation, &e)
}

pub fn profile_write_error(e: DbErr) -> ApiError {
    if matches!(e.sql_err(), Some(SqlErr::UniqueConstraintViolation(_))) {
        conflict("handle is already in use")
    } else {
        ApiError::database("profile.save", &e)
    }
}
