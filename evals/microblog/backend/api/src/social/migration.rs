use sea_orm::{ConnectionTrait, DbBackend, DbErr};
use sea_orm_migration::prelude::{MigrationName, MigrationTrait, SchemaManager};

pub struct CreateSocial;

impl MigrationName for CreateSocial {
    fn name(&self) -> &str {
        "m0002_create_social"
    }
}

#[async_trait::async_trait]
impl MigrationTrait for CreateSocial {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        let cx = manager.get_connection();
        cx.execute_unprepared("CREATE TABLE profiles (subject TEXT NOT NULL PRIMARY KEY, handle VARCHAR(24) NOT NULL UNIQUE, display_name VARCHAR(80) NOT NULL)").await?;
        let key = match manager.get_database_backend() {
            DbBackend::Sqlite => "INTEGER PRIMARY KEY AUTOINCREMENT",
            DbBackend::Postgres => "SERIAL PRIMARY KEY",
            _ => return Err(DbErr::Custom("unsupported social database".into())),
        };
        cx.execute_unprepared(&format!(
            "CREATE TABLE posts (
            id {key}, author TEXT NOT NULL REFERENCES profiles(subject), body TEXT,
            reply_to INTEGER REFERENCES posts(id), request_id VARCHAR(36) NOT NULL,
            UNIQUE(author, request_id))"
        ))
        .await?;
        for ddl in [
            "CREATE INDEX posts_author_id ON posts(author, id)",
            "CREATE INDEX posts_reply_id ON posts(reply_to, id)",
            "CREATE TABLE follows (follower TEXT NOT NULL REFERENCES profiles(subject), followed TEXT NOT NULL REFERENCES profiles(subject), PRIMARY KEY(follower, followed), CHECK(follower <> followed))",
            "CREATE TABLE likes (post_id INTEGER NOT NULL REFERENCES posts(id), subject TEXT NOT NULL REFERENCES profiles(subject), PRIMARY KEY(post_id, subject))",
        ] { cx.execute_unprepared(ddl).await?; }
        Ok(())
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        for table in ["likes", "follows", "posts", "profiles"] {
            manager
                .get_connection()
                .execute_unprepared(&format!("DROP TABLE {table}"))
                .await?;
        }
        Ok(())
    }
}
