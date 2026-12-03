//! Only the first page of the public catalog tolerates a 30-second stale read.
use super::{repository, Project};
use sea_orm::{DatabaseConnection, DbErr};
use std::{env, sync::Arc, time::Duration};
use tokio::{sync::Semaphore, time::timeout};

pub struct SharedCache {
    redis: redis::Client,
    memcached_url: String,
    key: String,
    slots: Arc<Semaphore>,
}

impl SharedCache {
    pub fn from_env() -> anyhow::Result<Option<Self>> {
        if env::var("CACHE_ENABLED").as_deref() != Ok("true") {
            return Ok(None);
        }
        let namespace = env::var("CACHE_NAMESPACE")?;
        anyhow::ensure!(
            !namespace.is_empty()
                && namespace.len() < 100
                && namespace
                    .bytes()
                    .all(|b| b.is_ascii_alphanumeric() || b == b'-'),
            "Invalid cache namespace"
        );
        Ok(Some(Self {
            redis: redis::Client::open(env::var("REDIS_URL")?)?,
            memcached_url: env::var("MEMCACHED_URL")?,
            key: format!("{namespace}:v1:public-projects:first"),
            slots: Arc::new(Semaphore::new(4)),
        }))
    }

    async fn with_memcached<T: Send + 'static>(
        &self,
        work: impl FnOnce(memcache::Client, String) -> Option<T> + Send + 'static,
    ) -> Option<T> {
        let permit = self.slots.clone().try_acquire_owned().ok()?;
        let url = self.memcached_url.clone();
        let key = self.key.clone();
        timeout(
            Duration::from_millis(120),
            tokio::task::spawn_blocking(move || {
                let _permit = permit;
                let client = memcache::Client::connect(url.as_str()).ok()?;
                work(client, key)
            }),
        )
        .await
        .ok()?
        .ok()?
    }

    async fn cached(&self) -> Option<Vec<Project>> {
        self.with_memcached(|client, key| {
            let value = client.get::<String>(&key).ok()??;
            serde_json::from_str(&value).ok()
        })
        .await
    }

    pub async fn first_page(&self, db: &DatabaseConnection) -> Result<Vec<Project>, DbErr> {
        if let Some(rows) = self.cached().await {
            return Ok(rows);
        }
        // One refresh writer per lease window. Expiry releases abandoned leases.
        let lease = timeout(Duration::from_millis(120), async {
            let mut conn = self.redis.get_multiplexed_async_connection().await?;
            redis::cmd("SET")
                .arg(format!("{}:fill", self.key))
                .arg(1)
                .arg("NX")
                .arg("EX")
                .arg(2)
                .query_async::<Option<String>>(&mut conn)
                .await
        })
        .await;
        let writer = matches!(lease, Ok(Ok(Some(_))));
        if matches!(lease, Ok(Ok(None))) {
            tokio::time::sleep(Duration::from_millis(25)).await;
            if let Some(rows) = self.cached().await {
                return Ok(rows);
            }
        }
        let rows = repository::projects(db, 0).await?;
        if writer {
            if let Ok(payload) = serde_json::to_string(&rows) {
                self.with_memcached(move |client, key| client.set(&key, payload.as_str(), 30).ok())
                    .await;
            }
        }
        Ok(rows)
    }
}
