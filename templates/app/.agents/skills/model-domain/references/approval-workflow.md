# Race two approval decisions

A tenant's pending approval can be decided once by an eligible reviewer. The durable decision records who decided it. A second service instance can handle another command at the same time.

| Boundary | Representation or operation | Failure it prevents |
| --- | --- | --- |
| Caller | Convert untrusted input to `ApprovalId`; derive tenant and reviewer identity from verified context. | An ID in JSON cannot select the caller's tenant or impersonate a reviewer. |
| Domain | Represent `Pending` and `Approved { by: ReviewerId }` as variants. A consuming `PendingApproval::approve` can return a decided type if the starting state is known statically. | Clients of the domain cannot construct an approved value without a reviewer. |
| Repository | Issue one conditional update matching tenant, ID and pending state. Require one affected row. | Concurrent decisions cannot both succeed. |
| Commit | Write the transition and required audit or outbox fact in one transaction. For a retriable command, enforce a unique tenant/operation/key and recover the saved result only for an equivalent request. | A process crash cannot leave a published decision without its required record. |
| Read model | Expose only fields visible to the viewer. Map a missing or unauthorized row to the documented disclosure policy. | List counts and detail views cannot reveal a neighboring tenant's facts. |

Put approval types and operations in `api/src/approvals/mod.rs`, scoped durable operations in its private `repository.rs`, and HTTP mapping near the handler. Introduce an `http.rs` when the adapter grows. Distinct `TenantId`, `ApprovalId` and `ReviewerId` types prevent accidental swaps. Validate persisted values when decoding older rows. If historical states violate the new rule, plan a compatible migration and cover those rows in the upgrade test. [Rust state transitions](https://doc.rust-lang.org/book/ch18-03-oo-design-patterns.html) · [PostgreSQL constraints](https://www.postgresql.org/docs/current/ddl-constraints.html)

Test a failed construction, a legal transition, an unrelated tenant and two simultaneous decisions through separate database connections. Reopen the database and read the resulting transition and audit fact. Keep the losing caller's conflict distinct from an internal error without disclosing an inaccessible row.
