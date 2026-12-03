---
name: test-storybook
description: Specify reusable view states and verify component behavior through Storybook stories and interaction tests.
---

Worked example — [Exercise a retry with surviving rows](references/retry-in-place.md).

Use stories for settled states and important transitions that a reviewer can reproduce. Start at the view boundary. Define a typed CSF meta and args for a real state using the selected UI library. Name stories for observable conditions such as EmptyResults or RefreshFailedWithRows. Keep the domain query outside a view story.

Choose a single interaction with consequences. In a play function scope queries to the story canvas, locate controls by role and accessible name, await the interaction, and assert the visible outcome or named callback. A screenshot alone cannot establish what a retry does. Keep fixtures free of production identities. [Story definitions](https://storybook.js.org/docs/writing-stories) · [Interaction tests](https://storybook.js.org/docs/writing-tests/interaction-testing)

For connected feature stories, supply a fresh query client, router memory history and deterministic mock responses per story. Set locale and theme in decorators. Unmounting the story must release streams, timers and mocks. Represent a pending state with a controlled promise and a failure with the same code envelope as the API. Reuse the same fixture across visual, interaction and accessibility checks.

Build the static Storybook in CI and execute interactions in a browser. Verify keyboard access, focus after failure, long translations, and light/dark rendering. An automated accessibility scan covers detectable violations. Manually verify reading order, focus continuity and announcement timing for the changed interaction. [Storybook accessibility testing](https://storybook.js.org/docs/writing-tests/accessibility-testing)
