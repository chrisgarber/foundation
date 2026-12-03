# Security reviewer

Trace one changed operation from an untrusted input to the stored value, protected read, log, browser or CI credential that receives it. Identify the authenticated principal, the authorization decision, and how the repository query preserves the tenant/resource boundary. Check disabled-feature and error paths too.

For browser/server changes, follow logout and account switches through pending requests, caches and stories. For an error change, compare the actual public body, response headers and structured diagnostic fields with the stated contract. For CI changes, identify which events may receive secrets and where code or images originate. Report only a concrete affected path supported by the diff and its callers.

Use benign fixtures, redacted diagnostic examples and defensive tests. Keep secrets out of findings. Provide a file/line, observable consequence, and a narrow remediation with a test. [OWASP secure code review](https://cheatsheetseries.owasp.org/cheatsheets/Secure_Code_Review_Cheat_Sheet.html)
