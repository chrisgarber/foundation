# Keep an unsaved edit during background refresh

Give the editor two inputs with different owners: a cached server representation and a local draft created from a specific revision. Key the editor on account and entity so that a switch discards the previous draft. Once mounted, retain its base revision until save or intentional reset.

```tsx
const [base, setBase] = useState(project);
const form = useForm({ defaultValues: { name: base.name } });
const changedElsewhere = project.version !== base.version;
async function save(draft: {name: string}) {
  const saved = await rename(project.id, draft.name, base.version);
  client.setQueryData(detailKey, saved);
  setBase(saved);
  form.reset({ name: saved.name });
  await client.invalidateQueries({ queryKey: listPrefix });
}
```

Wire save to the form submit handler, show the mutation error and keep the draft when a precondition fails. Ignore out-of-order responses or disable duplicate submissions while one save is pending. Carry the base version through the request. Refreshing the cached representation must not silently grant an old draft the new version. Show a conflict action that intentionally adopts the server value. In a view test, type “mine”, deliver a newer query result, submit and inspect both the draft and the version sent. [React state identity](https://react.dev/learn/preserving-and-resetting-state) · [Form reset](https://react-hook-form.com/docs/useform/reset) · [Updating cached data](https://tanstack.com/query/latest/docs/framework/react/guides/updates-from-mutation-responses)
