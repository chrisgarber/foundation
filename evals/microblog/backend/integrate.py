"""Wire the social bounded contexts into a freshly assembled Foundation API."""
from pathlib import Path
import sys


def integrate(app):
    src = Path(app) / "api/src"
    replacements = {
        "auth.rs": [
            ("mod tests;", "pub(crate) mod social_fixture;\n#[cfg(test)]\nmod tests;"),
            ("    pub async fn require_report_reader(&self, headers: &HeaderMap) -> Result<(), StatusCode> {",
             "    async fn verified_claims(&self, headers: &HeaderMap) -> Result<Claims, StatusCode> {"),
            ("        let authorized = if provider", """        Ok(claims)
    }

    pub async fn subject(&self, headers: &HeaderMap) -> Result<String, StatusCode> {
        Ok(self.verified_claims(headers).await?.sub)
    }

    pub async fn require_report_reader(&self, headers: &HeaderMap) -> Result<(), StatusCode> {
        let claims = self.verified_claims(headers).await?;
        let provider = PROVIDER.trim();
        let authorized = if provider"""),
        ],
        "main.rs": [
            ("mod telemetry;", "mod social;\nmod telemetry;"),
            ("modifiers(&Bearer)", "modifiers(&Bearer), nest((path = \"/api/v1\", api = social::Contract))"),
            ('.route("/api/v1/projects",', '.nest("/api/v1", social::router())\n        .route("/api/v1/projects",'),
            ('        Some("migrate") => {', '''        Some("demo-social") => {
            social::demo::seed(&db).await?;
            return Ok(());
        }
        Some("migrate") => {'''),
        ],
        "migrations.rs": [("vec![Box::new(CreateProjects)]",
                           "vec![\n            Box::new(CreateProjects),\n            Box::new(crate::social::migration::CreateSocial),\n        ]")],
        "problem.rs": [("    InvalidRequest,", "    InvalidRequest,\n    Conflict,"),
                       ("            Self::InvalidRequest =>", "            Self::Conflict => StatusCode::CONFLICT,\n            Self::InvalidRequest =>")],
    }
    updates = {}
    for name, edits in replacements.items():
        path = src / name
        before = path.read_text(encoding="utf-8")
        for old, new in edits:
            if before.count(old) != 1:
                raise ValueError(f"Expected exactly one integration seam in {path}: {old!r}")
            before = before.replace(old, new)
        updates[path] = before
    for path, content in updates.items():
        path.write_text(content, encoding="utf-8")


if __name__ == "__main__":
    integrate(sys.argv[1])
