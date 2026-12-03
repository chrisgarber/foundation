use sea_orm::{ConnectionTrait, DbErr};
use sea_orm_migration::prelude::{MigrationTrait, MigratorTrait, SchemaManager};

pub struct Migrator;
#[async_trait::async_trait]
impl MigratorTrait for Migrator {
    fn migrations() -> Vec<Box<dyn MigrationTrait>> {
        vec![Box::new(CreateProjects)]
    }
}

struct CreateProjects;
impl sea_orm_migration::MigrationName for CreateProjects {
    fn name(&self) -> &str {
        "m0001_create_projects"
    }
}
#[async_trait::async_trait]
impl MigrationTrait for CreateProjects {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        use sea_orm::sea_query::{Alias, ColumnDef, Query, Table};
        let table = Alias::new("projects");
        let id = Alias::new("id");
        let name = Alias::new("name");
        manager
            .create_table(
                Table::create()
                    .table(table.clone())
                    .col(
                        ColumnDef::new(id)
                            .integer()
                            .not_null()
                            .auto_increment()
                            .primary_key(),
                    )
                    .col(ColumnDef::new(name.clone()).string().not_null())
                    .to_owned(),
            )
            .await?;
        let insert = Query::insert()
            .into_table(table)
            .columns([name])
            .values_panic(["Foundation".into()])
            .to_owned();
        manager
            .get_connection()
            .execute(manager.get_database_backend().build(&insert))
            .await?;
        Ok(())
    }
    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .drop_table(
                sea_orm::sea_query::Table::drop()
                    .table(sea_orm::sea_query::Alias::new("projects"))
                    .to_owned(),
            )
            .await
    }
}
