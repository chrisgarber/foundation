use super::*;
use sea_orm::{Database, DatabaseBackend, QueryTrait, Statement, TransactionTrait};
use serde_json::json;
use std::{env, hint::black_box, time::Instant};

fn setting(key: &str, default: usize, max: usize) -> anyhow::Result<usize> {
    let value = env::var(key).map_or(Ok(default), |value| value.parse())?;
    anyhow::ensure!(
        (2..=max).contains(&value),
        "{key} must be between 2 and {max}"
    );
    Ok(value)
}

#[tokio::test]
#[ignore = "explicit workload experiment; see docs/performance.md"]
async fn benchmark_catalog_queries() -> anyhow::Result<()> {
    let rows = setting("BENCH_ROWS", 10_000, 1_000_000)?;
    let samples = setting("BENCH_SAMPLES", 200, 100_000)?;
    let db = Database::connect(
        env::var("BENCH_POSTGRES_URL").unwrap_or_else(|_| "sqlite::memory:".into()),
    )
    .await?;
    let backend = db.get_database_backend();
    let tx = db.begin().await?;
    // All workload data lives in a transaction-local fixture. PostgreSQL resolves
    // this temporary relation ahead of permanent relations named projects.
    let (ddl, seed, explain, plan_column) = match backend {
        DatabaseBackend::Sqlite => (
            "CREATE TEMP TABLE projects (id INTEGER PRIMARY KEY, name TEXT NOT NULL)",
            "WITH RECURSIVE seq(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM seq WHERE i < ?) INSERT INTO projects SELECT i, 'sample' FROM seq",
            "EXPLAIN QUERY PLAN", "detail"),
        DatabaseBackend::Postgres => (
            "CREATE TEMP TABLE projects (id INTEGER PRIMARY KEY, name TEXT NOT NULL) ON COMMIT DROP",
            "INSERT INTO projects SELECT i, 'sample' FROM generate_series(1, $1::integer) i",
            "EXPLAIN (ANALYZE, BUFFERS)", "QUERY PLAN"),
        _ => anyhow::bail!("Supported benchmark engines are SQLite and PostgreSQL"),
    };
    tx.execute_unprepared(ddl).await?;
    tx.execute(Statement::from_sql_and_values(
        backend,
        seed,
        [((rows as i32).into())],
    ))
    .await?;
    // The table is populated; give the planner the statistics available in a warmed database.
    tx.execute_unprepared("ANALYZE projects").await?;
    for (name, cursor) in [
        ("first_page", Some(0)),
        ("deep_page", Some((rows / 2) as i32)),
        ("empty_page", Some(rows as i32)),
        ("count_projects", None),
    ] {
        let mut durations = Vec::with_capacity(samples);
        for i in 0..(samples + 5) {
            let start = Instant::now();
            if let Some(after) = cursor {
                black_box(projects(&tx, after).await?);
            } else {
                assert_eq!(black_box(count_projects(&tx).await?), rows as u64);
            }
            if i >= 5 {
                durations.push(start.elapsed().as_micros());
            }
        }
        durations.sort_unstable();
        let percentile = |p: usize| durations[(samples * p).div_ceil(100) - 1];
        let mut plan = Vec::new();
        if let Some(after) = cursor {
            let mut statement = page_query(after).build(backend);
            statement.sql = format!("{explain} {}", statement.sql);
            for row in tx.query_all(statement).await? {
                plan.push(row.try_get::<String>("", plan_column)?);
            }
        }
        println!(
            "{}",
            json!({"engine":format!("{backend:?}"),"operation":name,"rows":rows,
            "samples":samples,"warmup":5,"concurrency":1,"p50_us":percentile(50),
            "p95_us":percentile(95),"p99_us":percentile(99),"page_plan":plan})
        );
    }
    tx.rollback().await?;
    Ok(())
}
