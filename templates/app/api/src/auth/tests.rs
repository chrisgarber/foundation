use super::*;
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use jsonwebtoken::{encode, EncodingKey, Header};
use rsa::{
    pkcs8::{EncodePrivateKey, LineEnding},
    rand_core::OsRng,
    traits::PublicKeyParts,
    RsaPrivateKey,
};
use serde_json::{json, Value};

#[tokio::test]
async fn validates_signed_tokens_and_role_assignments() {
    let private = RsaPrivateKey::new(&mut OsRng, 2048).unwrap();
    let signer =
        EncodingKey::from_rsa_pem(private.to_pkcs8_pem(LineEnding::LF).unwrap().as_bytes())
            .unwrap();
    let jwks = serde_json::from_value(json!({"keys": [{
        "kid": "local-test", "kty": "RSA", "alg": "RS256", "use": "sig",
        "n": URL_SAFE_NO_PAD.encode(private.n().to_bytes_be()),
        "e": URL_SAFE_NO_PAD.encode(private.e().to_bytes_be())
    }]}))
    .unwrap();
    let verifier = Verifier {
        issuer: "https://issuer.example".into(),
        target: "catalog".into(),
        jwks: "https://issuer.example/keys".parse().unwrap(),
        client: reqwest::Client::new(),
        keys: Mutex::new(Some((Instant::now(), jwks))),
    };
    let mut header = Header::new(Algorithm::RS256);
    header.kid = Some("local-test".into());
    let mut claims = json!({"sub":"user-1","iss":verifier.issuer,"exp":4102444800_u64});
    let provider = PROVIDER.trim();
    let binding = if provider == "workos" {
        "client_id"
    } else {
        "aud"
    };
    claims[binding] = json!("catalog");
    let request = |claims: &Value| {
        let token = encode(&header, claims, &signer).unwrap();
        let mut headers = HeaderMap::new();
        headers.insert("authorization", format!("Bearer {token}").parse().unwrap());
        headers
    };
    assert_eq!(
        verifier
            .require(&HeaderMap::new(), Permission::ReadReports)
            .await,
        Err(StatusCode::UNAUTHORIZED)
    );
    assert_eq!(
        verifier
            .require(&request(&claims), Permission::ReadReports)
            .await,
        Err(StatusCode::FORBIDDEN)
    );
    // Unknown roles, unrelated grants and user-editable metadata cannot authorize this action.
    claims["app_metadata"] = json!({"roles":["unknown"]});
    claims["user_metadata"] = json!({"roles":["report-reader"]});
    claims["permissions"] = json!(["reports:export"]);
    assert_eq!(
        verifier
            .require(&request(&claims), Permission::ReadReports)
            .await,
        Err(StatusCode::FORBIDDEN)
    );
    if provider == "supabase" {
        claims["app_metadata"] = json!({"roles":["report-reader"]});
    } else {
        claims["permissions"] = json!(["reports:read"]);
    }
    assert_eq!(
        verifier
            .require(&request(&claims), Permission::ReadReports)
            .await,
        Ok(())
    );
    for (field, invalid) in [
        (binding, json!("another-app")),
        ("iss", json!("https://other.example")),
        ("exp", json!(1)),
    ] {
        let mut invalid_claims = claims.clone();
        invalid_claims[field] = invalid;
        assert_eq!(
            verifier
                .require(&request(&invalid_claims), Permission::ReadReports)
                .await,
            Err(StatusCode::UNAUTHORIZED)
        );
    }
}
