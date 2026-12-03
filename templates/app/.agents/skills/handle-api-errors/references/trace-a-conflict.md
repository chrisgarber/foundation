# Trace a stale draft from database to screen

For a new versioned editing feature, a conditional update affecting zero rows on a visible record maps to HTTP 412 and a stable code such as `revision_changed`. Add the code to the Rust problem enum and OpenAPI response. Extend the client's wire-code allowlist and each locale's message map. The starter exposes those seams in [problem.rs](../../../../api/src/problem.rs), [api.ts](../../../../web/src/api.ts) and the [display component](../../../../web/src/shared/Problem.tsx).

| Boundary | Example value |
| --- | --- |
| Public HTTP | `412 application/problem+json`, body `{"status":412,"title":"Precondition Failed","code":"revision_changed"}`, response header `x-request-id` |
| Private correlated log | Route template, generated request ID, operation `project.rename`, reason `version precondition failed` |
| Editor | “This project changed while you were editing.” Keep the draft and expose reload/compare. |

Test the raw response and actual access/application logs with a synthetic marker in the draft. Only safe diagnostics and the request ID should appear. Switch language while the error remains visible. Exercise an older client receiving the new wire code and a proxy responding with non-JSON. Both should land on safe fallback copy. [Problem Details security considerations](https://www.rfc-editor.org/rfc/rfc9457#section-5) · [HTTP preconditions](https://www.rfc-editor.org/rfc/rfc9110#section-13.1.1)
