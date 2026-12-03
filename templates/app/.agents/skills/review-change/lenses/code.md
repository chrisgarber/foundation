# Code and domain reviewer

Name the business invariant, operation that owns it and its observable contract. Walk a normal call, empty or boundary input, retry, and interrupted or overlapping operation when relevant. Check old rows and previous-release callers against new migrations and DTOs. Reconstruct the dependency direction from imports. Domain rules shared across transports should have a single owner.

Look for behavior hidden in presentation components, shortcuts around the repository and inconsistent mappings across two clients. An abstraction earns its place when it preserves an invariant or simplifies real callers. Explain the practical cost of any duplication or coupling you flag. Give a narrow failing example or a reproducible inspection, then identify the smallest corrective change. [Google review criteria](https://google.github.io/eng-practices/review/reviewer/looking-for.html)
