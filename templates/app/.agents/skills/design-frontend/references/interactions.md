# Choosing an interaction

| Need | Implementation choice | Check |
| --- | --- | --- |
| A few rows and static headings | Semantic table with a caption or accessible name and proper headers | A screen reader can associate a cell with its column. |
| Sort, page, select or filter many rows | Use TanStack Table for row/column state, stable row IDs and column definitions. Use Query for the remote data. | Declare server versus client sorting and filtering. Sorting a loaded page alone must never masquerade as global sorting. |
| Editable validated record | Prefer React Hook Form for field registration, touched/dirty state, validation and submit lifecycle. Use Controller for a kit input that exposes controlled value/change props. | Keep the draft on a rejected save. Bind field messages using aria-describedby; focus the first invalid control or a summary. |
| Simple toggle or search param | A native control plus a URL param or component state is enough | Back, Forward and reload preserve shareable state. |
| Asynchronous section | Keep existing usable content during a refresh, show initial loading only when data is absent, and present a recoverable error near the failed action | Retry works with the keyboard and a status update is announced once. |

Choose typed props that describe what the user sees. For example, a project result view can take rows, a page state and a load-more callback. Passing a query-client instance to that view couples every story to a network configuration.

React Hook Form caches defaultValues. Mount an editor with a new entity key when identity changes. For a background update to the same record, preserve edits and show a conflict or refresh option. A reset on every query refetch can discard unsaved work. [React Hook Form](https://react-hook-form.com/docs/useform) · [TanStack Table data](https://tanstack.com/table/latest/docs/guide/data) · [Accessible form feedback](https://www.w3.org/WAI/tutorials/forms/notifications/)
