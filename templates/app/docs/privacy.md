# Marketing, privacy and retention

The starter's public catalog contains one example project. It ships with no marketing SDK. Before collecting identifiable data, record the controller, purpose, data fields, recipients, legal basis, retention trigger, deletion mechanism and owner for each flow. Include auth-provider logs, analytics exports, support tools and backups. Product and privacy owners should determine the applicable rules for the actual markets and processing.

| Flow | Implementation decision | Verification |
| --- | --- | --- |
| Marketing email | Separate product notices from marketing. Record purpose, source, notice version and timestamp for consent where used. Route sends through a suppression check and process opt-outs before the next campaign. | Withdraw or object, replay a queued send, then reimport the previous audience. The address stays suppressed. |
| Analytics and advertising | Classify tags by purpose. Where consent is required, load them only after consent and propagate withdrawal to every destination. Evaluate local electronic communications rules. | A fresh browser declining optional tracking makes zero requests to those vendors. |
| Account rights | Verify the requester and scope. Track export, correction and deletion requests with deadlines and applicable exceptions. Propagate to processors, caches, search and analytical copies. | Exercise the workflow with a test identity and reconcile downstream acknowledgements. |
| Retention | Assign purpose-specific durations and any justified holds. Give purges bounded batches, checkpoints and count-only audit evidence. Include a policy for expiring backups and reapplying deletions after restore. | Seed an expired record and one on hold. Run the purge twice, restore a backup and verify resulting visibility. |

Under the GDPR, purposes and storage duration require justification. Consent, when used, must be withdrawable. Objection to direct marketing ends processing for that purpose. A minimal suppression record can prevent accidental re-enrollment subject to a documented basis and retention decision. The appropriate deadlines and exceptions depend on the request and jurisdiction. [GDPR Articles 5–7, 12–22 and 28](https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng)
