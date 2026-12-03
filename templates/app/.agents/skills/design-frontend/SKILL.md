---
name: design-frontend
description: Build reusable accessible views with the selected component kit, semantic tokens and domain-specific presenters.
---

Worked example — [Keep selection attached to an entity](references/selectable-rows.md).

Start with the user's task and the information needed to complete it. Sketch the smallest set of meaningful states. For a catalog these include first load, rows, no matches, failed load, and a failed refresh with rows still visible.

Keep a display view renderable from props in a story. Give it display-ready values, semantic state and callbacks such as `onRetry`. Put session checks, query subscriptions, URL parameters and mutations in the owning feature component. This lets two domains reuse a layout without teaching the layout their business rules. Introduce a shared view when the interaction and accessibility contract actually repeat.

Use the selected kit's layout, spacing, typography and controls. Map core colors to roles in the theme, then consume a role such as foreground-on-action. Preserve focus rings, contrast, accessible names and reading order across light/dark and narrow layouts. Use a native table for tabular data. Rich interactive grids need their own documented keyboard model.

Verify by rendering the view with fixtures alone, zooming to 200%, navigating by keyboard and testing a long translated label in each supported theme. For forms, tables or asynchronous views consult [Choosing an interaction](references/interactions.md). [eBay semantic colors](https://playbook.ebay.com/design-system/tokens/color-tokens?tab=semantic) · [WAI table guidance](https://www.w3.org/WAI/ARIA/apg/patterns/table/)
