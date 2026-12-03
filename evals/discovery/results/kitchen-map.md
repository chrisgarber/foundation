# Domain model

## From kitchen offer to confirmed pickup

The kitchen network confirmed this first slice using Monday's offer of 30 meals at Oak Kitchen. Quantities are counted in portions.

| Record | Relationship | Who can act and what changes |
| --- | --- | --- |
| Offer | One kitchen owns an offer. Several pantries can claim from it. | A cook at the kitchen offers a quantity. That quantity becomes available. |
| Claim | Each claim belongs to one partner pantry and one offer. It can have zero or more confirmed pickups. | A pantry claims a quantity. Acceptance holds those portions immediately, reducing what another pantry can claim. |
| Pickup | Each pickup records one collection against one claim. The pantry can send different volunteers on separate trips against that same claim. | A volunteer collects portions. A steward at the offering kitchen confirms how many were collected. Each confirmation moves that quantity from reserved to delivered. |

### Monday at Oak Kitchen

| Event | Available on Oak's offer | Reserved for pantry A | Reserved for pantry B | Delivered from the offer |
| --- | ---: | ---: | ---: | ---: |
| Oak offers 30 | 30 | 0 | 0 | 0 |
| Pantry A claims 12 | 18 | 12 | 0 | 0 |
| Pantry B claims 18 | 0 | 12 | 18 | 0 |
| Oak's steward confirms 5 collected by A's first volunteer | 0 | 7 | 18 | 5 |
| Oak's steward confirms 7 collected by A's second volunteer | 0 | 0 | 18 | 12 |

A claim is fulfilled when its confirmed pickups sum to its claimed quantity. For each offer, the available portions plus all still reserved plus all confirmed delivered must equal the offered quantity.

### Acceptance checks for implementation

- Run the Monday sequence through the API. A volunteer arriving leaves the totals unchanged until the steward confirms. The two confirmations remain distinct on A's claim after a restart.
- Race two claims for the last 18 portions on separate database connections. Exactly one succeeds. The offer has zero available and a single new claim for 18.
- After A collects 5, a confirmation for 8 must fail with 7 still reserved and 5 delivered. If two stewards concurrently confirm the same remaining 7, only one confirmation may consume that balance.
- A volunteer or a steward from a different kitchen cannot confirm a pickup at Oak. A rejected confirmation creates no pickup and leaves every balance intact.

### Proposed module owners

| Owner | Responsibility |
| --- | --- |
| New meal distribution feature in `api/src/meals/` | Validate positive whole portions and enforce kitchen and pantry scope. Atomically check offer availability and insert a claim. For a pickup, atomically check the claim balance and persist the steward's confirmation and portion count. |
| [API identity verification](../../../templates/app/api/src/auth.rs) | Supply the verified identity to the feature. The feature needs a trusted association between this identity, its role and its kitchen or pantry. How the network maintains those associations is open. |
| [Database migrations](../../../templates/app/api/src/migrations.rs) | Add durable offers, claims and pickup confirmations with foreign keys and quantity constraints. |
| [Routes and OpenAPI](../../../templates/app/api/src/main.rs) and [API tests](../../../templates/app/api/src/tests.rs) | Register the operations and publish the contract. Exercise the acceptance checks against persisted records. |
| New feature in `web/src/meals/` and [browser routes](../../../templates/app/web/src/App.tsx) | Present the cook's offer, pantry claim and steward confirmation workflows. Show available, reserved and confirmed delivered quantities from the API. |

## Existing starter behavior

| Capability | Relationship and authority | Implementation |
| --- | --- | --- |
| Public catalog | A project has one stable identifier and one display name. A page represents an ordered slice of projects after a cursor. | [Catalog repository](../../../templates/app/api/src/catalog/repository.rs), [catalog query](../../../templates/app/web/src/catalog/queries.ts) |
| Reporting | A report projects facts from the catalog. The API checks access and the feature flag before reading report data. | [Report handler](../../../templates/app/api/src/reports.rs) |
