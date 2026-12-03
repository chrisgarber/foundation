import * as Y from "yjs";
import { HocuspocusProvider } from "@hocuspocus/provider";

// Called once by the editor's effect for a verified subject, tenant and draft.
// The server must authorize its own canonical room when upgrading the request.
export function openDraft({ endpoint, tenant, draft, token, onDenied }) {
  for (const id of [tenant, draft]) {
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(id)) throw new Error("Invalid room segment");
  }
  const doc = new Y.Doc();
  const body = doc.getText("body");
  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    provider.destroy();
    doc.destroy();
  }
  const provider = new HocuspocusProvider({
    url: endpoint, name: `${tenant}/${draft}`, document: doc, token,
    onAuthenticationFailed() {
      close();
      onDenied();
    },
  });
  // A string is an immutable snapshot for useSyncExternalStore. Bind a rich
  // editor directly to the Y.Text for large documents to avoid serializing it.
  const preview = {
    getSnapshot: () => body.toString(),
    subscribe(listener) {
      body.observe(listener);
      return () => body.unobserve(listener);
    },
  };
  return {
    body, provider, preview,
    close,
  };
}
