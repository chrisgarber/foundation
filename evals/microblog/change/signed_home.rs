// Compiled inside a disposable copy of the candidate's generated router tests.
#[tokio::test]
async fn held_out_signed_home_projection() {
    let db = Database::connect("sqlite::memory:").await.unwrap();
    Migrator::up(&db, None).await.unwrap();
    let (svc, accounts) = service(db);
    let reader = accounts.token("trial-reader");
    let followed = accounts.token("trial-followed");
    let other = accounts.token("trial-other");
    for (token, handle) in [(&reader, "reader"), (&followed, "followed"), (&other, "other")] {
        register(&svc, token, handle).await;
    }
    request(&svc, Method::PUT, "/profiles/followed/follow", Some(&reader), None, 204).await;
    let root = request(&svc, Method::POST, "/posts", Some(&followed),
                       Some(command("original by followed", None)), 201).await;
    let root_id = root["id"].as_i64().unwrap() as i32;
    request(&svc, Method::PUT, &format!("/posts/{root_id}/like"), Some(&reader), None, 204).await;
    request(&svc, Method::POST, "/posts", Some(&other), Some(command("outside network", None)), 201).await;
    let own = request(&svc, Method::POST, "/posts", Some(&reader),
                      Some(command("readers original", None)), 201).await;
    let gone = request(&svc, Method::POST, "/posts", Some(&reader),
                       Some(command("removed original", None)), 201).await;
    let deleted = gone["id"].as_i64().unwrap();
    request(&svc, Method::DELETE, &format!("/posts/{deleted}"), Some(&reader), None, 204).await;
    request(&svc, Method::POST, "/posts", Some(&followed), Some(command("latest reply", Some(root_id))), 201).await;
    let path = "/timeline?scope=home&kind=original&limit=1";
    let first = request(&svc, Method::GET, path, Some(&reader), None, 200).await;
    assert_eq!(first["items"][0]["id"], own["id"]);
    assert_eq!(first["nextBefore"], own["id"]);
    let next = format!("{path}&before={}", first["nextBefore"]);
    let second = request(&svc, Method::GET, &next, Some(&reader), None, 200).await;
    assert_eq!(second["items"][0]["id"], root_id);
    assert_eq!(second["items"][0]["likedByMe"], true);
    assert!(second["nextBefore"].is_null());
    let alternate = request(&svc, Method::GET, path, Some(&other), None, 200).await;
    assert_eq!(alternate["items"][0]["body"], "outside network");
    assert!(alternate["nextBefore"].is_null());
}
