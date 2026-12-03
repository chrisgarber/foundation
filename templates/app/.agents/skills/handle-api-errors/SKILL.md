---
name: handle-api-errors
description: Design stable API problem codes, safe server diagnostics and localized, actionable frontend error states.
---

Worked example — [Trace a stale draft from database to screen](references/trace-a-conflict.md).

Start with what the caller can do: correct input, sign in, request permission, retry later, or contact support. Assign a stable code and meaningful HTTP status. Keep the code independent of prose and of the internal error class. The starter's ProblemCode and browser translation map are the cross-service contract. Add a code and its OpenAPI response plus every supported translation together. Older browsers need a known generic fallback.

Map parsing, authorization and dependency failures at the API boundary. Emit application/problem+json with an allowlisted code, status and safe title. Return a server-generated request ID in the response header. Log the same ID with the route template, operation, safe reason, dependency and relevant safe driver identifier. Exclude credentials, tokens, cookies, raw SQL/bind values, arbitrary upstream response bodies and user input. For query rejection record which input contract failed without recording the submitted value. [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457.html) · [OWASP logging guidance](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html)

On the client, distinguish canceled requests from offline/network errors and HTTP failures. Parse the advertised JSON shape defensively. Allowlist the wire code and translate it at display time. Handle non-JSON gateway pages, unknown future codes and malformed bodies with a generic message. Preserve a draft after a failed save. Offer retry for a transient read; require safe replay semantics for a write. Put field errors beside their inputs and announce actionable status changes with an appropriate live region. [Accessible notifications](https://www.w3.org/WAI/tutorials/forms/notifications/) · [Status messages](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html)

Verify a real rejection, a dependency failure and a success through the router. Assert content type, code, status, request ID and absence of a synthetic private marker in the response. Verify a developer can locate the matching diagnostic. On the frontend, test an unknown code from a newer API and a locale switch while the error is already visible.
