use axum::http::{HeaderMap, StatusCode};
use jsonwebtoken::{decode, decode_header, jwk::JwkSet, Algorithm, DecodingKey, Validation};
use serde::Deserialize;
use std::{
    env,
    time::{Duration, Instant},
};
use tokio::sync::Mutex;

const PROVIDER: &str = include_str!("../provider.txt");

pub(crate) mod policy;
use policy::Permission;

#[cfg(test)]
mod tests;

pub struct Verifier {
    issuer: String,
    target: String,
    jwks: reqwest::Url,
    client: reqwest::Client,
    keys: Mutex<Option<(Instant, JwkSet)>>,
}

#[derive(Default, Deserialize)]
struct AppMetadata {
    #[serde(default)]
    roles: Vec<String>,
}

#[derive(Deserialize)]
struct Claims {
    sub: String,
    aud: Option<serde_json::Value>,
    client_id: Option<String>,
    #[serde(default)]
    permissions: Vec<String>,
    #[serde(default)]
    app_metadata: AppMetadata,
}

impl Verifier {
    pub fn from_env() -> anyhow::Result<Option<Self>> {
        let values = ["AUTH_ISSUER", "AUTH_TARGET", "AUTH_JWKS_URL"]
            .map(|key| env::var(key).unwrap_or_default());
        if values.iter().all(String::is_empty) {
            return Ok(None);
        }
        anyhow::ensure!(
            values.iter().all(|v| !v.is_empty()),
            "Incomplete auth configuration"
        );
        let [issuer, target, endpoint] = values;
        let jwks = reqwest::Url::parse(&endpoint)?;
        anyhow::ensure!(
            reqwest::Url::parse(&issuer)?.scheme() == "https" && jwks.scheme() == "https",
            "Auth requires HTTPS"
        );
        let client = reqwest::Client::builder()
            .timeout(Duration::from_secs(3))
            .redirect(reqwest::redirect::Policy::none())
            .build()?;
        Ok(Some(Self {
            issuer,
            target,
            jwks,
            client,
            keys: Mutex::new(None),
        }))
    }

    async fn signing_key(&self, kid: &str) -> Result<DecodingKey, StatusCode> {
        let mut cache = self.keys.lock().await;
        if cache
            .as_ref()
            .is_none_or(|(fetched, _)| fetched.elapsed() >= Duration::from_secs(300))
        {
            let response = self
                .client
                .get(self.jwks.clone())
                .send()
                .await
                .and_then(reqwest::Response::error_for_status)
                .map_err(|_| StatusCode::SERVICE_UNAVAILABLE)?;
            let keys = response
                .json::<JwkSet>()
                .await
                .map_err(|_| StatusCode::SERVICE_UNAVAILABLE)?;
            *cache = Some((Instant::now(), keys));
        }
        cache
            .as_ref()
            .and_then(|(_, keys)| keys.find(kid))
            .and_then(|key| DecodingKey::from_jwk(key).ok())
            .ok_or(StatusCode::UNAUTHORIZED)
    }

    async fn verified_claims(&self, headers: &HeaderMap) -> Result<Claims, StatusCode> {
        let token = headers
            .get("authorization")
            .and_then(|v| v.to_str().ok())
            .and_then(|v| v.strip_prefix("Bearer "))
            .ok_or(StatusCode::UNAUTHORIZED)?;
        let header = decode_header(token).map_err(|_| StatusCode::UNAUTHORIZED)?;
        let provider = PROVIDER.trim();
        let allowed = header.alg == Algorithm::RS256
            || (provider == "supabase" && header.alg == Algorithm::ES256);
        if !allowed {
            return Err(StatusCode::UNAUTHORIZED);
        }
        let key = self
            .signing_key(header.kid.as_deref().ok_or(StatusCode::UNAUTHORIZED)?)
            .await?;
        let mut validation = Validation::new(header.alg);
        validation.set_issuer(&[&self.issuer]);
        validation.set_required_spec_claims(&["iss", "sub", "exp"]);
        validation.validate_nbf = true;
        if provider == "workos" {
            validation.validate_aud = false;
        } else {
            validation.set_audience(&[&self.target]);
            validation.required_spec_claims.insert("aud".into());
        }
        let claims = decode::<Claims>(token, &key, &validation)
            .map_err(|_| StatusCode::UNAUTHORIZED)?
            .claims;
        if claims.sub.is_empty()
            || (provider == "workos"
                && (claims.client_id.as_deref() != Some(&self.target) || claims.aud.is_some()))
        {
            return Err(StatusCode::UNAUTHORIZED);
        }
        Ok(claims)
    }

    pub(crate) async fn require(
        &self,
        headers: &HeaderMap,
        action: Permission,
    ) -> Result<(), StatusCode> {
        let claims = self.verified_claims(headers).await?;
        let authorized = if PROVIDER.trim() == "supabase" {
            claims
                .app_metadata
                .roles
                .iter()
                .any(|role| policy::role_grants(role, action))
        } else {
            claims.permissions.iter().any(|p| p == action.claim())
        };
        if authorized {
            Ok(())
        } else {
            Err(StatusCode::FORBIDDEN)
        }
    }
}
