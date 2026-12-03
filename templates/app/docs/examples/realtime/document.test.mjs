import assert from "node:assert/strict";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { Server } from "@hocuspocus/server";
import * as Y from "yjs";
import { openDraft } from "./document.mjs";

async function until(check, description) {
  for (let attempt = 0; attempt < 200; attempt++) {
    if (check()) return;
    await delay(25);
  }
  throw new Error("Timed out waiting for " + description);
}

// The test owns this loopback server and its synthetic identities. The
// production boundary verifies the token and resolves the ACL for documentName.
test("two disconnected writers converge; room admission and stored state survive reconnect", async () => {
  const room = "orchard/d1";
  const saved = new Map();
  const members = new Map([["alice", "editor"], ["bob", "editor"], ["riley", "reader"]]);
  const server = new Server({
    address: "127.0.0.1", port: 0, quiet: true, stopOnSignals: false,
    websocketOptions: { maxPayload: 128 * 1024 },
    debounce: 20, maxDebounce: 50,
    async onAuthenticate({ token, documentName, connectionConfig }) {
      if (documentName !== room || !members.has(token)) throw new Error("Denied");
      connectionConfig.readOnly = members.get(token) === "reader";
      return { subject: token };
    },
    async onLoadDocument({ documentName }) {
      return saved.get(documentName);
    },
    async onStoreDocument({ documentName, document }) {
      saved.set(documentName, Y.encodeStateAsUpdate(document));
    },
  });
  await server.listen();
  const clients = new Set();
  function join(identity, tenant = "orchard", onDenied = () => {}) {
    const client = openDraft({
      endpoint: `ws://127.0.0.1:${server.address.port}`,
      tenant, draft: "d1", token: () => identity, onDenied,
    });
    clients.add(client);
    return client;
  }
  function leave(client) {
    client.close();
    clients.delete(client);
  }
  try {
    const alice = join("alice");
    const bob = join("bob");
    await until(() => alice.provider.synced && bob.provider.synced, "initial sync");
    alice.body.insert(0, "draft ");
    await until(() => bob.preview.getSnapshot() === "draft ", "baseline");
    alice.provider.disconnect();
    bob.provider.disconnect();
    await until(() => server.hocuspocus.getDocumentsCount() === 0, "room unload");

    let notifications = 0;
    const stop = alice.preview.subscribe(() => notifications++);
    alice.body.insert(6, "A");
    stop();
    bob.body.insert(6, "B");
    await Promise.all([alice.provider.connect(), bob.provider.connect()]);
    await until(() => {
      const text = alice.preview.getSnapshot();
      return /^draft (AB|BA)$/.test(text) && text === bob.preview.getSnapshot();
    }, "both concurrent edits");
    assert.equal(notifications, 1);

    const finalText = alice.preview.getSnapshot();
    const reader = join("riley");
    await until(() => reader.preview.getSnapshot() === finalText, "authorized read");
    reader.body.insert(0, "client-only ");
    // A subsequent edit from an editor establishes a positive message barrier.
    alice.body.insert(alice.body.length, "!");
    await until(() => reader.preview.getSnapshot().endsWith("!"), "reader receiving edits");
    let rejected = false;
    const elsewhere = join("alice", "another-tenant", () => { rejected = true; });
    await until(() => rejected, "ACL refusal");
    assert.equal(elsewhere.preview.getSnapshot(), "");
    for (const client of clients) leave(client);
    await until(() => server.hocuspocus.getDocumentsCount() === 0, "persist and unload");
    const reopened = join("bob");
    await until(() => reopened.provider.synced, "fresh client restoring snapshot");
    assert.equal(reopened.preview.getSnapshot(), finalText + "!");
  } finally {
    for (const client of clients) leave(client);
    await server.destroy();
  }
});
