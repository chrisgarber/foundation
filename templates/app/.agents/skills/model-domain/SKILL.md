---
name: model-domain
description: Model a business concept, value object or repository boundary before changing handlers or storage.
---

Write the invariant and the operation that owns it. Group values that travel together into a named type, such as TenantScope or PageCursor. Validate once when constructing the type. Distinguish transport DTOs, business values and ORM entities when their invariants or exposure differ. The starter maps its projects entity to a public Project projection in api/src/data.rs.

Keep authorization scope explicit through domain operations and repository queries. Make transactional boundaries follow invariants. Prefer a uniquely constrained domain key when two writers could create the same fact. Demonstrate the behavior through a real repository test, including an empty result and a boundary case.
