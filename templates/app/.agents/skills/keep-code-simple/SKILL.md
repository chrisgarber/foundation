---
name: keep-code-simple
description: Choose the simplest design that preserves a business rule when features multiply, callers diverge or failure handling starts growing.
---

# Keep a growing codebase simple

Write down the rule in the product owner's vocabulary. Trace two real uses, if there are two. Find the code that already owns the fact, invariant or operation. Extend that owner and let callers ask it the same question. Similar-looking code owned by different business rules can evolve separately.

Try the direct implementation, the existing module, and the selected library's documented operation. If a mature library already handles the hard part, use it through the smallest interface the caller needs. Extract a private module when callers need to know too many steps or must repeat a fragile sequence. Publish a shared package only when actual consumers and its compatibility cost justify it. A wrapper that merely renames methods adds another place to learn the same API. [YAGNI](https://martinfowler.com/bliki/Yagni.html)

Ask what a user loses if two operations race or a response disappears. A dashboard count can be a moment behind. Read it again on refresh. An occasional failed preference save can show an error and offer a reload. A payment, access grant or inventory reservation may need a constraint, a transactional transition or reconciliation after an ambiguous result. A timeout alone cannot establish whether a remote write committed. Choose the lightest guarantee that meets the consequence. Record the accepted inconsistency and a revisit trigger when that choice is consequential.

At review, name the single owner, the observable rule and the complexity you removed or avoided. Test the rule at that owner's public boundary. When callers already diverge, use [small behavior-preserving steps](../split-refactor/SKILL.md) to converge before introducing the new behavior.
