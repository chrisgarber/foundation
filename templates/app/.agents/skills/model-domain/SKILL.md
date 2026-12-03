---
name: model-domain
description: Discover a new product with its user, maintain its canonical domain map, and translate business rules into feature modules, constraints and tests.
---

# Model the domain

For a new repository, learn one real journey with the user before implementing business behavior. Start with the brief and the current [domain map](../../../docs/domain.md). Ask one or two questions whose answers would change who can do what or when a fact becomes binding. Reflect back a concrete example; use the answer to choose the next question. Keep proposals and unresolved rules distinguishable from user decisions. If a correction changes the model, revise the relevant relationship, rule and acceptance example together. See the [first conversation](references/first-conversation.md) for a worked exchange and stopping condition.

Trace one operation from its caller to a durable fact. Name the actor, vocabulary, legal transitions, authorization scope and facts that must commit together. A catalog entry and a report row may describe the same project with different meanings or visibility. Keep each model with the operation that owns its rules. [Bounded contexts](https://martinfowler.com/bliki/BoundedContext.html)

Use that design to choose file and type boundaries. The starter's catalog HTTP contract and public projection live in `api/src/catalog/mod.rs`. Bounded SeaORM queries and entities live in `api/src/catalog/repository.rs`. Migrations and shared transport errors have separate owners. The browser's `web/src/catalog/` owns its query and view. Add a feature module when a capability has its own operations and rules. Expose a narrow interface and keep implementation details private. A small read does not require a trait for each function. [Rust visibility](https://doc.rust-lang.org/reference/visibility-and-privacy.html)

Convert transport primitives into validated values where that conversion prevents errors. Use fallible constructors, private fields and enums with state-specific data. Carry verified scope into queries. Map internal values to public DTOs at the edge. For a retried or concurrent write, follow the [approval transition example](references/approval-workflow.md) to choose which rules types can enforce and which need a database constraint or transaction.

Demonstrate the rule at the boundary that enforces it. For a read, check empty, last-page and duplicate-sort-key fixtures through the real handler. For a write, test the invalid transition, a racing update and what persists after restart.
