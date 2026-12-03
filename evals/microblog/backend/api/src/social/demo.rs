//! Optional example data for a newly migrated, empty social database.
use super::storage::statement;
use sea_orm::{ConnectionTrait, DatabaseConnection, TransactionTrait};

pub async fn seed(db: &DatabaseConnection) -> anyhow::Result<()> {
    let tx = db.begin().await?;
    anyhow::ensure!(
        tx.query_one(statement(
            &tx,
            "SELECT subject FROM profiles LIMIT 1",
            vec![]
        ))
        .await?
        .is_none(),
        "demo-social requires an empty social database"
    );
    for (handle, name) in [
        ("mira", "Mira Chen"),
        ("omar", "Omar Rivera"),
        ("joan", "Joan Lake"),
    ] {
        tx.execute(statement(
            &tx,
            "INSERT INTO profiles(subject,handle,display_name) VALUES($1,$2,$3)",
            vec![format!("demo:{handle}").into(), handle.into(), name.into()],
        ))
        .await?;
    }
    let mut root = None;
    for (handle, body, reply) in [
        (
            "mira",
            "The library is collecting neighborhood stories this Saturday.",
            false,
        ),
        ("omar", "I'll bring my field recorder.", true),
        (
            "joan",
            "Has anyone mapped the new bicycle route by the river?",
            false,
        ),
    ] {
        let result=tx.query_one(statement(&tx,"INSERT INTO posts(author,body,reply_to,request_id) VALUES($1,$2,$3,$4) RETURNING id",
            vec![format!("demo:{handle}").into(),body.into(),(if reply {root}else{None::<i32>}).into(),uuid::Uuid::new_v4().to_string().into()])).await?.expect("insert returns id");
        if root.is_none() {
            root = Some(result.try_get("", "id")?);
        }
    }
    tx.execute(statement(
        &tx,
        "INSERT INTO follows(follower,followed) VALUES($1,$2)",
        vec!["demo:omar".into(), "demo:mira".into()],
    ))
    .await?;
    tx.execute(statement(
        &tx,
        "INSERT INTO likes(post_id,subject) VALUES($1,$2)",
        vec![root.into(), "demo:joan".into()],
    ))
    .await?;
    tx.commit().await?;
    Ok(())
}
