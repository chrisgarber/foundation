# Let two people edit a draft

Use this path when edits made while disconnected must merge. An organization owns a draft. Membership grants a subject editor or reader access to that draft. The HTTP API owns titles, ACLs and listing metadata. Each open editor owns one Y.Doc and its WebSocket provider. Yjs updates commute and tolerate duplicates. Establish an explicit policy for a user who edits offline and loses access before reconnect. [Yjs document updates](https://docs.yjs.dev/api/document-updates)

## Trace the connection and the data

- **Admit.** Derive a canonical room from validated tenant and draft IDs. Send the verified credential via the provider's auth message over WSS. Have the server verify it and check membership for that exact room before sending state. The [loopback test](../../../../docs/examples/realtime/document.test.mjs) uses Hocuspocus's authentication hook to set the connection's read-only flag. An editor in one tenant is denied the same draft ID in a different tenant.
- **Edit and resume.** The [client](../../../../docs/examples/realtime/document.mjs) binds edits to `doc.getText("body")`. The protocol exchanges state vectors and missing binary updates when reconnecting. The test disconnects both writers after “draft ”, inserts different letters at the same position and checks both characters survive in the same order on both peers. Losing one server process requires a durable snapshot or update log keyed by room. Re-creating a new document from plain text loses the CRDT identifiers needed for offline merging. Persist the encoded document state. Define when the product can promise a change is durable; provider synchronization and durable storage have distinct completion signals. [State vectors](https://docs.yjs.dev/api/document-updates#update-api) · [Server lifecycle hooks](https://tiptap.dev/docs/hocuspocus/server/hooks)
- **Display.** Bind a rich editor to the Yjs type using its supported editor binding. For a short plain-text preview, pass the stable `preview.subscribe` and `preview.getSnapshot` methods to `useSyncExternalStore`. A student's cursor location, name and active selection are ephemeral awareness data. Throttle presence updates, drop stale presence and recompute them after reconnect. Keep durable text updates separate so losing a cursor cannot lose a paragraph. [React external store](https://react.dev/reference/react/useSyncExternalStore) · [Yjs awareness](https://docs.yjs.dev/getting-started/adding-awareness)
- **Leave.** Key the editor boundary by verified subject, tenant and draft. Destroy the provider and doc on unmount. On denial, remove the editor, cached document content and any offline persistence for the relevant scope according to product policy. Verify revocation during an active session by closing affected connections and rechecking ACLs on reconnect. A client that stops sending edits may still receive data, so checking the next inbound edit alone is insufficient.

```jsx
function DraftSession({ identity, endpoint, token }) {
  // Parent keys this component by subject, tenant and draft.
  const [session, setSession] = useState(null);
  useEffect(() => {
    const handle = openDraft({ endpoint, tenant: identity.tenant, draft: identity.draft,
      token, onDenied: () => setSession({ denied: true }) });
    setSession({ handle });
    return () => handle.close();
  }, [identity.tenant, identity.draft, endpoint, token]);
  if (!session) return <LoadingView />;
  if (session.denied) return <AccessDeniedView />;
  return <DraftPreview preview={session.handle.preview} />;
}
function DraftPreview({ preview }) {
  const text = useSyncExternalStore(preview.subscribe, preview.getSnapshot);
  return <output>{text}</output>;
}
```

The example selects Hocuspocus for its per-document token callback and server-side read-only sessions. The simpler y-websocket provider can reuse a same-origin session cookie and has cross-tab synchronization to consider when switching identities. Its wire protocol and Hocuspocus's provider are paired with their respective servers. Verify the exact client/server versions together. Bound incoming frame size, outbound bytes per slow connection and unauthenticated connection lifetime; disconnect a slow consumer and resync from durable state. For large rooms, load-test initial state transfer, fan-out and persistence lag against the product's limits. [Provider configuration](https://tiptap.dev/docs/hocuspocus/provider/configuration) · [y-websocket](https://docs.yjs.dev/ecosystem/connection-provider/y-websocket)

From the generated app's `docs/examples/realtime`, run `npm ci --ignore-scripts` and `node --test document.test.mjs` on Node 24. It opens a real loopback WebSocket server and checks concurrent edits, read-only admission, cross-tenant refusal, listener cleanup and restoration after room unload. The fixture uses an in-memory map for binary snapshots and synthetic identities. For deployment, exercise process restart with a real store, credential expiry, revocation, and a fresh connection to another replica.
