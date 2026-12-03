# Domain model

This is the entry point for product vocabulary, relationships and decisions. Replace the demonstration below as the product takes shape. Link deeper capability models here when the map grows. A reader starting a change should be able to find both the rule and the module that enforces it.

## Starter behavior

| Capability | Relationship and authority | Implementation |
| --- | --- | --- |
| Public catalog | A project has one stable identifier and one display name. A page represents an ordered slice of projects after a cursor. | [Catalog repository](../api/src/catalog/repository.rs), [catalog query](../web/src/catalog/queries.ts) |
| Reporting | A report projects facts from the catalog. The API checks access and the feature flag before reading report data. | [Report handler](../api/src/reports.rs) |

## Product decisions

Record the actor, command, affected objects, multiplicity or lifecycle, and an example with an observable outcome. Name who confirmed the rule. For implementation, link the enforcing module and a check that would fail if the rule changed. Leave an open question with its consequence when the user has yet to decide.
