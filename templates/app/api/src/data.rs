use sea_orm::{entity::prelude::*, QueryOrder, QuerySelect};
use sea_orm_migration::prelude::{MigrationTrait, MigratorTrait, SchemaManager};
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;

#[derive(Clone, Debug, PartialEq, DeriveEntityModel)]
#[sea_orm(table_name = "projects")]
pub struct Model {
    #[sea_orm(primary_key)]
    pub id: i32,
    pub name: String,
}

#[derive(Copy, Clone, Debug, EnumIter, DeriveRelation)]
pub enum Relation {}
impl ActiveModelBehavior for ActiveModel {}

#[derive(Clone, Serialize, Deserialize, ToSchema)]
pub struct Project {
    pub id: i32,
    pub name: String,
}

pub async fn projects(db: &DatabaseConnection, after: i32) -> Result<Vec<Project>, DbErr> {
    let rows = Entity::find()
        .filter(Column::Id.gt(after))
        .order_by_asc(Column::Id)
        .limit(50)
        .all(db)
        .await?;
    Ok(rows
        .into_iter()
        .map(|row| Project {
            id: row.id,
            name: row.name,
        })
        .collect())
}

pub struct Migrator;
pub async fn count_projects(db: &DatabaseConnection) -> Result<u64, DbErr> {
    Entity::find().count(db).await
}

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
