//! A signer and matching, preloaded public key for HTTP tests. No auth bypass.
use super::*;
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use jsonwebtoken::{encode, EncodingKey, Header};
use rsa::{
    pkcs8::{EncodePrivateKey, LineEnding},
    rand_core::OsRng,
    traits::PublicKeyParts,
    RsaPrivateKey,
};
use serde_json::json;

pub struct Accounts {
    key: EncodingKey,
}

impl Accounts {
    pub fn new() -> (Verifier, Self) {
        let private = RsaPrivateKey::new(&mut OsRng, 2048).unwrap();
        let key =
            EncodingKey::from_rsa_pem(private.to_pkcs8_pem(LineEnding::LF).unwrap().as_bytes())
                .unwrap();
        let jwks=serde_json::from_value(json!({"keys":[{"kid":"fixture","kty":"RSA","alg":"RS256","use":"sig",
            "n":URL_SAFE_NO_PAD.encode(private.n().to_bytes_be()),"e":URL_SAFE_NO_PAD.encode(private.e().to_bytes_be())}]})).unwrap();
        (
            Verifier {
                issuer: "https://social.example".into(),
                target: "social".into(),
                jwks: "https://social.example/keys".parse().unwrap(),
                client: reqwest::Client::new(),
                keys: Mutex::new(Some((Instant::now(), jwks))),
            },
            Self { key },
        )
    }
    pub fn token(&self, subject: &str) -> String {
        let mut header = Header::new(Algorithm::RS256);
        header.kid = Some("fixture".into());
        let mut claims = json!({"iss":"https://social.example","sub":subject,"exp":4102444800_u64});
        claims[if PROVIDER.trim() == "workos" {
            "client_id"
        } else {
            "aud"
        }] = json!("social");
        encode(&header, &claims, &self.key).unwrap()
    }
}
