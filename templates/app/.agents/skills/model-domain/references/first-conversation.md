# From a request to a domain map

**User** “Let members reserve equipment.”

**Agent** “Walk me through one successful pickup. What does the member choose when reserving, and who assigns the physical item?”

**User** “They reserve one camera model. The person at the desk scans a particular camera on pickup.”

**Agent** “So a reservation belongs to one member and one model. The physical camera is assigned at pickup. If two members want the last camera for Friday, when does one of them earn the place?”

**User** “Correction: requests are for a branch as well as a model. Staff confirm the request. Until then it doesn't take capacity.”

The correction changes both the scope of a capacity check and the moment it becomes binding. Update the model before proposing an endpoint.

| Fact | Rule for this example | First proof |
| --- | --- | --- |
| Stock | A branch stocks copies of a model. Each copy has one current branch. | A spare copy at West cannot satisfy a request at East. |
| Reservation | One member requests one branch/model for a time window. A pending request holds zero copies. | Two pending requests for the same last unit are allowed. |
| Confirmation | Staff confirm against branch/model availability for overlapping windows. | Concurrent confirmations of the last unit allow one winner; verify on separate connections. |
| Checkout | At pickup, a loan records the scanned copy and the reservation it fulfilled. | A scan from another branch cannot fulfill the reservation. |

Read back one normal journey and one disputed boundary. Ask the user to correct them. Mark cancellations, transfers or waitlists as open if their answers can wait. Start implementation once the first slice has an agreed outcome, failure case and owner; continue discovery when another slice needs a decision. The central map can link to `reservations`, `inventory` and `checkout` modules as each is introduced. [Example mapping](https://cucumber.io/docs/bdd/example-mapping/) · [Domain analysis](https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis) · [Ubiquitous language](https://martinfowler.com/bliki/UbiquitousLanguage.html)

Listen for verbs with more than one operational meaning. “Put a show on air” could mean publishing a schedule entry or actually transmitting audio. Ask for the observable outcome at that moment. If a private object supplies a public listing, ask which fields listeners can see and whether the source object stays private. Record an inferred boundary as a proposal until the user confirms it.
