use super::Project;
use sea_orm::{entity::prelude::*, QueryOrder, QuerySelect};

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

fn page_query(after: i32) -> sea_orm::Select<Entity> {
    Entity::find()
        .filter(Column::Id.gt(after))
        .order_by_asc(Column::Id)
        .limit(50)
}

pub async fn projects(db: &impl ConnectionTrait, after: i32) -> Result<Vec<Project>, DbErr> {
    let rows = page_query(after).all(db).await?;
    Ok(rows
        .into_iter()
        .map(|row| Project {
            id: row.id,
            name: row.name,
        })
        .collect())
}

pub async fn count_projects(db: &impl ConnectionTrait) -> Result<u64, DbErr> {
    Entity::find().count(db).await
}

#[cfg(test)]
mod benchmark;
