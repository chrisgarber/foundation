# Select a table implementation for one release

Example decision for a paged, read-only directory. The requirement is a named native table, stable row identity, keyboard-accessible links and at most 50 rendered rows per page. The selected kit already supplies layout and buttons. A spreadsheet-style keyboard model and editing are outside this particular story.

| Candidate | Smallest distinguishing experiment | Decision signal |
| --- | --- | --- |
| Native table and the current component kit | Render the actual row actions and sort link. Test focus after a paging action. | All behaviors pass with a short domain view and no new dependency. |
| TanStack Table | Configure a stable row ID and controlled server sorting. Repeat exactly the same sequence. | Prefer when column state, visibility or later sorting would otherwise require substantial custom code. |
| A grid component | Check keyboard semantics and license for the exact packaged edition. Build the same route and measure production transfer. | A required gate that cannot be verified leaves this candidate unresolved. |

Record the actual version, reproducible checks and observations in a decision record. Compare initial implementation time and cost of adding one column *after* each candidate works. If all candidates pass and there are no measurements, the current implementation remains the comparison baseline. Revisit when editing or large row virtualization becomes a real requirement. [Architecture decision records](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions) · [Table patterns](https://www.w3.org/WAI/ARIA/apg/patterns/table/)
