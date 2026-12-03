use super::*;
use crate::{auth::social_fixture::Accounts, migrations::Migrator};
use axum::{
    body::{to_bytes, Body},
    http::{Method, Request},
};
use sea_orm::{Database, DatabaseConnection};
use sea_orm_migration::MigratorTrait;
use serde_json::{json, Value};
use tower::ServiceExt;

fn service(db: DatabaseConnection) -> (Router, Accounts) {
    let (verifier, accounts) = Accounts::new();
    (
        crate::router(App {
            db,
            auth: Some(verifier),
            reports_enabled: false,
            #[cfg(feature = "shared-cache")]
            cache: None,
        }),
        accounts,
    )
}

async fn request(
    svc: &Router,
    method: Method,
    path: &str,
    token: Option<&str>,
    body: Option<Value>,
    status: u16,
) -> Value {
    let mut req = Request::builder()
        .method(method)
        .uri(format!("/api/v1{path}"));
    if let Some(token) = token {
        req = req.header("authorization", format!("Bearer {token}"))
    }
    let req = match body {
        Some(body) => req
            .header("content-type", "application/json")
            .body(Body::from(body.to_string())),
        None => req.body(Body::empty()),
    }
    .unwrap();
    let res = svc.clone().oneshot(req).await.unwrap();
    let actual = res.status();
    let headers = res.headers().clone();
    let bytes = to_bytes(res.into_body(), 2_000_000).await.unwrap();
    assert_eq!(
        actual.as_u16(),
        status,
        "{path}: {}",
        String::from_utf8_lossy(&bytes)
    );
    if status >= 400 {
        assert_eq!(headers["content-type"], "application/problem+json")
    }
    if bytes.is_empty() {
        Value::Null
    } else {
        serde_json::from_slice(&bytes).unwrap()
    }
}

fn command(body: &str, parent: Option<i32>) -> Value {
    json!({"body":body,"requestId":uuid::Uuid::new_v4().to_string(),"replyTo":parent})
}
async fn register(svc: &Router, token: &str, handle: &str) {
    request(
        svc,
        Method::PUT,
        "/me/profile",
        Some(token),
        Some(json!({"handle":handle,"displayName":handle})),
        200,
    )
    .await;
}

#[tokio::test]
async fn signed_social_journeys_and_durable_cursor() {
    // Set SOCIAL_TEST_DATABASE_URL only to an empty disposable PostgreSQL database.
    // SQLite uses an on-disk fixture so a fresh pool and router can re-check state.
    let file = std::path::PathBuf::from(format!("social-{}.db", uuid::Uuid::new_v4()));
    let url = std::env::var("SOCIAL_TEST_DATABASE_URL")
        .unwrap_or_else(|_| format!("sqlite://{}?mode=rwc", file.display()));
    let db = Database::connect(&url).await.unwrap();
    Migrator::up(&db, None).await.unwrap();
    let (svc, accounts) = service(db.clone());
    let alice = accounts.token("identity/1");
    let bob = accounts.token("identity/2");
    let carl = accounts.token("identity/3");
    request(&svc, Method::GET, "/me/profile", Some(&alice), None, 404).await;
    request(&svc, Method::GET, "/timeline?scope=home", None, None, 401).await;
    request(
        &svc,
        Method::GET,
        "/timeline",
        Some("invalid-fixture"),
        None,
        401,
    )
    .await;
    register(&svc, &alice, "alice").await;
    register(&svc, &bob, "bob").await;
    request(
        &svc,
        Method::POST,
        "/posts",
        Some(&carl),
        Some(command("unregistered", None)),
        403,
    )
    .await;
    request(
        &svc,
        Method::PUT,
        "/me/profile",
        Some(&carl),
        Some(json!({"handle":"alice","displayName":"other"})),
        409,
    )
    .await;
    request(
        &svc,
        Method::PUT,
        "/me/profile",
        Some(&alice),
        Some(json!({"handle":"alice2","displayName":"a"})),
        409,
    )
    .await;
    let command1 = command("Original", None);
    // A lost response and concurrent client retry must leave exactly one post.
    let submit = || async {
        let req = Request::post("/api/v1/posts")
            .header("authorization", format!("Bearer {alice}"))
            .header("content-type", "application/json")
            .body(Body::from(command1.to_string()))
            .unwrap();
        let res = svc.clone().oneshot(req).await.unwrap();
        let status = res.status().as_u16();
        let bytes = to_bytes(res.into_body(), 10_000).await.unwrap();
        (status, serde_json::from_slice::<Value>(&bytes).unwrap())
    };
    let (left, right) = tokio::join!(submit(), submit());
    assert!(
        [left.0, right.0] == [201, 200] || [left.0, right.0] == [200, 201],
        "{left:?} {right:?}"
    );
    assert_eq!(left.1, right.1);
    let post = left.1["id"].as_i64().unwrap() as i32;
    let mut changed = command1.clone();
    changed["body"] = json!("Changed");
    request(
        &svc,
        Method::POST,
        "/posts",
        Some(&alice),
        Some(changed),
        409,
    )
    .await;
    let reply = request(
        &svc,
        Method::POST,
        "/posts",
        Some(&bob),
        Some(command("Reply", Some(post))),
        201,
    )
    .await;
    assert_eq!(reply["replyTo"], post);
    let thread = request(
        &svc,
        Method::GET,
        &format!("/posts/{post}/replies"),
        None,
        None,
        200,
    )
    .await;
    assert_eq!(thread["items"][0]["id"], reply["id"]);
    let home = request(
        &svc,
        Method::GET,
        "/timeline?scope=home",
        Some(&bob),
        None,
        200,
    )
    .await;
    assert_eq!(home["items"].as_array().unwrap().len(), 1);
    for _ in 0..2 {
        request(
            &svc,
            Method::PUT,
            "/profiles/alice/follow",
            Some(&bob),
            None,
            204,
        )
        .await;
        request(
            &svc,
            Method::PUT,
            &format!("/posts/{post}/like"),
            Some(&bob),
            None,
            204,
        )
        .await;
    }
    assert_eq!(
        request(&svc, Method::GET, "/profiles/alice", Some(&bob), None, 200).await["followedByMe"],
        true
    );
    let first = request(
        &svc,
        Method::GET,
        "/timeline?scope=home&limit=1",
        Some(&bob),
        None,
        200,
    )
    .await;
    let cursor = first["nextBefore"].as_i64().unwrap();
    request(
        &svc,
        Method::POST,
        "/posts",
        Some(&alice),
        Some(command("Newer", None)),
        201,
    )
    .await;
    let next = request(
        &svc,
        Method::GET,
        &format!("/timeline?scope=home&before={cursor}&limit=1"),
        Some(&bob),
        None,
        200,
    )
    .await;
    assert_eq!(next["items"][0]["id"], post);
    assert_eq!(next["items"][0]["likedByMe"], true);
    assert_eq!(next["items"][0]["likeCount"], 1);
    assert!(next["nextBefore"].is_null());
    let url_post = format!("/posts/{post}");
    assert_eq!(
        request(&svc, Method::GET, &url_post, None, None, 200).await["likedByMe"],
        false
    );
    request(&svc, Method::DELETE, &url_post, Some(&bob), None, 403).await;
    request(
        &svc,
        Method::DELETE,
        "/profiles/alice/follow",
        Some(&bob),
        None,
        204,
    )
    .await;
    request(
        &svc,
        Method::DELETE,
        &format!("{url_post}/like"),
        Some(&bob),
        None,
        204,
    )
    .await;
    assert_eq!(
        request(&svc, Method::GET, &url_post, Some(&bob), None, 200).await["likeCount"],
        0
    );
    request(&svc, Method::GET, "/timeline?limit=51", None, None, 400).await;
    request(&svc, Method::GET, "/timeline?before=-1", None, None, 400).await;
    request(&svc, Method::DELETE, &url_post, Some(&alice), None, 204).await;
    request(
        &svc,
        Method::POST,
        "/posts",
        Some(&alice),
        Some(command1),
        409,
    )
    .await;
    request(
        &svc,
        Method::POST,
        "/posts",
        Some(&alice),
        Some(command("late", Some(post))),
        404,
    )
    .await;

    drop(svc);
    db.close().await.unwrap();
    let db = Database::connect(&url).await.unwrap();
    let (restarted, _) = service(db.clone());
    request(&restarted, Method::GET, &url_post, None, None, 404).await;
    request(
        &restarted,
        Method::GET,
        &format!("/posts/{}", reply["id"]),
        None,
        None,
        200,
    )
    .await;
    let contract = request(&restarted, Method::GET, "/openapi.json", None, None, 200).await;
    assert!(contract["paths"]["/api/v1/posts/{id}/like"]["put"]["security"].is_array());
    drop(restarted);
    db.close().await.unwrap();
    if url.starts_with("sqlite:") {
        let _ = std::fs::remove_file(file);
    }
}
