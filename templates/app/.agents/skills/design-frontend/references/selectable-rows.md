# Keep selection attached to an entity

A user selects a row, sorts the table, then expands its details. Key both the table and the UI state by the durable ID. In the starter, [ProjectTable](../../../../web/src/catalog/ProjectTable.tsx) already calls `getRowId`. Using the array index in the selection state would undo that guarantee.

```tsx
const [selectedId, select] = useState<string | null>(null);
const selected = rows.find(row => row.id === selectedId);
return <ResultsView rows={rows} selectedId={selected?.id ?? null}
                    onSelect={select} />;
```

This example uses string IDs. A view can put a real button or link inside a cell and retain native table/header semantics. Keep tab order predictable; use a grid only if the product needs composite keyboard navigation and the team implements its focus model. Render row selection and focus as distinct states using semantic theme roles. When a row is removed, put focus on a surviving control according to the user's last action.

Story fixture: select Bea (ID B), reverse two rows, verify Bea is still selected, remove B, and verify the fallback focus destination. Assert accessible names and active element. [WAI table pattern](https://www.w3.org/WAI/ARIA/apg/patterns/table/) · [Grid keyboard model](https://www.w3.org/WAI/ARIA/apg/patterns/grid/)
