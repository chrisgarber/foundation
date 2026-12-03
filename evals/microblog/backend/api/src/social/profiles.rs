use super::storage::{db_error, profile_write_error, statement};
use super::{
    actor, conflict, invalid, missing, viewer, ApiError, App, EditProfile, Problem, ProblemCode,
    Profile, ProfileView,
};
use axum::{
    extract::{rejection::JsonRejection, Path, State},
    http::{HeaderMap, StatusCode},
    Json,
};
use sea_orm::{ColumnTrait, ConnectionTrait, EntityTrait, QueryFilter};
use std::sync::Arc;

mod entity {
    use sea_orm::entity::prelude::*;
    #[derive(Clone, Debug, PartialEq, DeriveEntityModel)]
    #[sea_orm(table_name = "profiles")]
    pub struct Model {
        #[sea_orm(primary_key, auto_increment = false)]
        pub subject: String,
        pub handle: String,
        pub display_name: String,
    }
    #[derive(Copy, Clone, Debug, EnumIter, DeriveRelation)]
    pub enum Relation {}
    impl ActiveModelBehavior for ActiveModel {}
}

pub(super) async fn ensure_registered(
    cx: &impl ConnectionTrait,
    subject: &str,
) -> Result<(), ApiError> {
    entity::Entity::find_by_id(subject)
        .one(cx)
        .await
        .map_err(db_error("profile.verify"))?
        .map(|_| ())
        .ok_or_else(|| {
            ApiError::new(
                ProblemCode::Forbidden,
                "profile.verify",
                "register a profile before participating",
            )
        })
}

#[utoipa::path(get,path="/me/profile",security(("bearer"=[])),
    responses(
        (status=200,body=Profile),
        (status=404,body=Problem,content_type="application/problem+json"),
        (status=401,body=Problem,content_type="application/problem+json"),
        (status=503,body=Problem,content_type="application/problem+json")
    )
)]
pub async fn me(
    State(app): State<Arc<App>>,
    headers: HeaderMap,
) -> Result<Json<Profile>, ApiError> {
    let subject = actor(&app, &headers).await?;
    let row = entity::Entity::find_by_id(subject)
        .one(&app.db)
        .await
        .map_err(db_error("profile.me"))?
        .ok_or_else(missing)?;
    Ok(Json(Profile {
        handle: row.handle,
        display_name: row.display_name,
    }))
}

#[utoipa::path(put,path="/me/profile",request_body=EditProfile,security(("bearer"=[])),
    responses(
        (status=200,body=Profile),
        (status=400,body=Problem,content_type="application/problem+json"),
        (status=401,body=Problem,content_type="application/problem+json"),
        (status=409,body=Problem,content_type="application/problem+json"),
        (status=503,body=Problem,content_type="application/problem+json")
    )
)]
pub async fn save(
    State(app): State<Arc<App>>,
    headers: HeaderMap,
    input: Result<Json<EditProfile>, JsonRejection>,
) -> Result<Json<Profile>, ApiError> {
    let subject = actor(&app, &headers).await?;
    let Json(input) = input.map_err(|_| invalid("invalid profile payload"))?;
    let name = input.display_name.trim();
    if !(3..=24).contains(&input.handle.len())
        || !input
            .handle
            .bytes()
            .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'_')
    {
        return Err(invalid("invalid handle"));
    }
    if !(1..=80).contains(&name.chars().count()) {
        return Err(invalid("invalid display name"));
    }
    let sql="INSERT INTO profiles(subject,handle,display_name) VALUES($1,$2,$3)
             ON CONFLICT(subject) DO UPDATE SET display_name=excluded.display_name WHERE profiles.handle=excluded.handle
             RETURNING handle";
    app.db
        .query_one(statement(
            &app.db,
            sql,
            vec![subject.into(), input.handle.clone().into(), name.into()],
        ))
        .await
        .map_err(profile_write_error)?
        .ok_or_else(|| conflict("registered handles cannot change"))?;
    Ok(Json(Profile {
        handle: input.handle,
        display_name: name.into(),
    }))
}

#[utoipa::path(get,path="/profiles/{handle}",params(("handle"=String,Path)),security((),("bearer"=[])),
    responses(
        (status=200,body=ProfileView),
        (status=404,body=Problem,content_type="application/problem+json"),
        (status=503,body=Problem,content_type="application/problem+json"),
        (status=401,body=Problem,content_type="application/problem+json")
    )
)]
pub async fn show(
    State(app): State<Arc<App>>,
    headers: HeaderMap,
    Path(handle): Path<String>,
) -> Result<Json<ProfileView>, ApiError> {
    let subject = viewer(&app, &headers).await?;
    let sql="SELECT handle,display_name,EXISTS(SELECT 1 FROM follows f WHERE f.followed=p.subject AND f.follower=$1) AS followed FROM profiles p WHERE handle=$2";
    let row = app
        .db
        .query_one(statement(&app.db, sql, vec![subject.into(), handle.into()]))
        .await
        .map_err(db_error("profile.read"))?
        .ok_or_else(missing)?;
    Ok(Json(ProfileView {
        handle: row
            .try_get("", "handle")
            .map_err(db_error("profile.read"))?,
        display_name: row
            .try_get("", "display_name")
            .map_err(db_error("profile.read"))?,
        followed_by_me: row
            .try_get("", "followed")
            .map_err(db_error("profile.read"))?,
    }))
}

async fn set_follow(
    app: &App,
    headers: &HeaderMap,
    handle: String,
    active: bool,
) -> Result<StatusCode, ApiError> {
    let subject = actor(app, headers).await?;
    ensure_registered(&app.db, &subject).await?;
    let target = entity::Entity::find()
        .filter(entity::Column::Handle.eq(handle))
        .one(&app.db)
        .await
        .map_err(db_error("follow.target"))?
        .ok_or_else(missing)?;
    if target.subject == subject {
        return Err(invalid("cannot follow self"));
    }
    let sql = if active {
        "INSERT INTO follows(follower,followed) VALUES($1,$2) ON CONFLICT(follower,followed) DO NOTHING"
    } else {
        "DELETE FROM follows WHERE follower=$1 AND followed=$2"
    };
    app.db
        .execute(statement(
            &app.db,
            sql,
            vec![subject.into(), target.subject.into()],
        ))
        .await
        .map_err(db_error("follow.write"))?;
    Ok(StatusCode::NO_CONTENT)
}

#[utoipa::path(put,path="/profiles/{handle}/follow",params(("handle"=String,Path)),security(("bearer"=[])),
    responses(
        (status=204),
        (status=400,body=Problem,content_type="application/problem+json"),
        (status=401,body=Problem,content_type="application/problem+json"),
        (status=403,body=Problem,content_type="application/problem+json"),
        (status=404,body=Problem,content_type="application/problem+json"),
        (status=503,body=Problem,content_type="application/problem+json")
    )
)]
pub async fn follow(
    State(app): State<Arc<App>>,
    headers: HeaderMap,
    Path(handle): Path<String>,
) -> Result<StatusCode, ApiError> {
    set_follow(&app, &headers, handle, true).await
}
#[utoipa::path(delete,path="/profiles/{handle}/follow",params(("handle"=String,Path)),security(("bearer"=[])),
    responses(
        (status=204),
        (status=400,body=Problem,content_type="application/problem+json"),
        (status=401,body=Problem,content_type="application/problem+json"),
        (status=403,body=Problem,content_type="application/problem+json"),
        (status=404,body=Problem,content_type="application/problem+json"),
        (status=503,body=Problem,content_type="application/problem+json")
    )
)]
pub async fn unfollow(
    State(app): State<Arc<App>>,
    headers: HeaderMap,
    Path(handle): Path<String>,
) -> Result<StatusCode, ApiError> {
    set_follow(&app, &headers, handle, false).await
}
