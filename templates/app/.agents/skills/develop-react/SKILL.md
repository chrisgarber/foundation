---
name: develop-react
description: Implement React feature components, cached server queries, URL-driven state and loading behavior with minimal effects.
---

Worked example — [Keep an unsaved edit during background refresh](references/edit-draft.md).

Identify the owner of each value before writing a hook. Shareable selection and filters belong in the URL. Server facts belong in a query cache. A form owns its draft. Derive filtered rows, counts, and button availability during render. Put a save, notification or navigation caused by a click in the event or mutation handler. Reset a draft on a change of entity with a keyed component. Profile an expensive pure calculation before memoizing it.

Put the query subscription in the feature that consumes the result. Reuse a single query definition when another component or route loader needs the same resource. Let presentational views receive props. Read [Data and routing](references/query-routing.md) when adding a request, prefetch, route or mutation.

Reserve an effect for synchronization with an external system such as a stream or imperative widget. Document its synchronization key, cleanup and behavior on reconnect. For a readable external store, consider useSyncExternalStore. Never silence exhaustive-deps to keep a stale closure alive. A Strict Mode setup–cleanup–setup cycle should leave one active subscription.

Verify pending, empty, success and failure states, plus an identity change during a pending request. For independent consumers, mount each first in turn. Join once while its request is pending and once after completion within staleTime. Assert both views render the expected data and count network calls. See [component stories](../test-storybook/SKILL.md) when the view has new states or interactions. [React's effect decision guide](https://react.dev/learn/you-might-not-need-an-effect) · [External store subscriptions](https://react.dev/reference/react/useSyncExternalStore)
