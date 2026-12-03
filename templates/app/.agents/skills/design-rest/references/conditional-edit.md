# Two editors rename the same project

Suppose a new project editing endpoint returns a strong ETag for a single, versioned representation. Both editors read version 7. Ada sends `If-Match: "7"` with a rename. The handler compares the validator for the current representation and writes in one conditional operation. An example bound SQL statement for this policy:

```sql
UPDATE projects SET name = $1, version = version + 1
WHERE tenant_id = $2 AND id = $3 AND version = $4
RETURNING id, name, version;
```

Derive tenant scope from the verified caller. Use a transaction if the command also records an audit fact. Returning a row lets the handler return the saved DTO and its new validator. With zero rows, apply the endpoint's scoped not-found policy or return 412 for a visible resource whose precondition failed. Implement HTTP entity-tag parsing, including strong comparison, lists and `*`, for the preconditions the API supports. Document what an absent precondition does. When the second editor submits version 7, preserve the draft and offer to reload the current representation.

Test with two independent clients holding the same validator. Exactly one edit lands. Fetch afterward and verify both the version and winner's name. A read followed by an unconditional update loses this guarantee. [HTTP conditional requests](https://www.rfc-editor.org/rfc/rfc9110#section-13.1.1)
