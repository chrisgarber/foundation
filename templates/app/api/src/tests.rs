use super::*;
use axum::{
    body::{to_bytes, Body},
    http::Request,
};
use tower::ServiceExt;

fn app(db: DatabaseConnection, reports_enabled: bool) -> App {
    App {
        db,
        auth: None,
        reports_enabled,
        #[cfg(feature = "shared-cache")]
        cache: None,
    }
}

#[tokio::test]
async fn contract_matches_query_and_problem_response() {
    let contract = serde_json::to_value(Contract::openapi()).unwrap();
    let get = &contract["paths"]["/api/v1/projects"]["get"];
    let cursor = &get["parameters"][0];
    assert_eq!(cursor["in"], "query");
    assert_eq!(cursor["required"], false);
    assert_eq!(cursor["name"], "after");
    assert!(get["responses"]["400"]["content"]["application/problem+json"].is_object());
    let db = Database::connect("sqlite::memory:").await.unwrap();
    let svc = router(app(db, true));
    for (path, status, code) in [
        (
            "/api/v1/projects?after=PRIVATE-MARKER",
            400,
            "invalid_request",
        ),
        ("/api/v1/projects", 503, "unavailable"), // Unmigrated dependency.
        ("/api/v1/reports/summary", 503, "unavailable"),
        ("/api/v1/missing", 404, "not_found"),
    ] {
        let response = svc
            .clone()
            .oneshot(Request::get(path).body(Body::empty()).unwrap())
            .await
            .unwrap();
        assert_eq!(response.status().as_u16(), status);
        assert!(
            uuid::Uuid::parse_str(response.headers()["x-request-id"].to_str().unwrap()).is_ok()
        );
        assert_eq!(
            response.headers()["content-type"],
            "application/problem+json"
        );
        let body = to_bytes(response.into_body(), 4096).await.unwrap();
        let value: serde_json::Value = serde_json::from_slice(&body).unwrap();
        assert_eq!(
            value,
            serde_json::json!({"code":code, "status":status, "title":StatusCode::from_u16(status).unwrap().canonical_reason().unwrap()})
        );
    }
    let response = svc
        .oneshot(Request::get("/metrics").body(Body::empty()).unwrap())
        .await
        .unwrap();
    let text = String::from_utf8(
        to_bytes(response.into_body(), 65536)
            .await
            .unwrap()
            .to_vec(),
    )
    .unwrap();
    assert!(text.contains(
        "foundation_http_requests_total{route=\"/api/v1/projects\",status_class=\"5xx\"} 1"
    ));
    assert!(text.contains("foundation_http_request_duration_seconds_bucket"));
    assert!(!text.contains("PRIVATE-MARKER"));
}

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
