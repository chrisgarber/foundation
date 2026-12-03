import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { QueryClient } from "@tanstack/query-core";
import { readTicketFeed } from "./rows.mjs";

// One ACL scope and one row keep the contract visible. The snapshot is one SQL
// statement. Both servers can reopen the same store and read committed events.
function changeNote(db, note) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const { version } = db.prepare(
      "UPDATE tickets SET note = ?, version = version + 1 WHERE id = 'r8' RETURNING version"
    ).get(note);
    db.prepare("INSERT INTO events (version, note) VALUES (?, ?)").run(version, note);
    db.prepare("DELETE FROM events WHERE version <= ?").run(version - 2);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

function serve(db) {
  const server = createServer((req, res) => {
    if (req.headers.authorization !== "Bearer fixture") {
      res.writeHead(403).end();
      return;
    }
    if (req.url === "/tickets") {
      const { id, note, version } = db.prepare("SELECT id, note, version FROM tickets").get();
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ rows: [{ id, note }], next: null, watermark: version }));
      return;
    }
    if (req.url !== "/events") return res.writeHead(404).end();
    const after = Number(req.headers["last-event-id"]);
    // Capture retention bounds and replay in one consistent read transaction.
    db.exec("BEGIN");
    const { version } = db.prepare("SELECT version FROM tickets").get();
    const events = db.prepare("SELECT version, note FROM events WHERE version > ? ORDER BY version").all(after);
    db.exec("COMMIT");
    if (!Number.isSafeInteger(after) || after < 0 || after > version ||
        (after < version && events[0]?.version !== after + 1)) {
      return res.writeHead(410).end();
    }
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store" });
    for (const event of events) {
      const payload = JSON.stringify({ id: "r8", note: event.note });
      res.write(`event: note\nid: ${event.version}\ndata: ${payload}\n\n`);
    }
    // End the connection deliberately so the next attempt can use another instance.
    res.end();
  });
  server.listen(0, "127.0.0.1");
  return server;
}

test("a write between snapshot and subscription replays on a second HTTP instance", async () => {
  const path = await mkdtemp(join(tmpdir(), "ticket-journal-"));
  const db = new DatabaseSync(join(path, "tickets.db"));
  const replica = new DatabaseSync(join(path, "tickets.db"));
  const servers = [];
  const client = new QueryClient();
  try {
    db.exec("CREATE TABLE tickets(id TEXT PRIMARY KEY, note TEXT, version INTEGER);" +
      "CREATE TABLE events(version INTEGER PRIMARY KEY, note TEXT);" +
      "INSERT INTO tickets VALUES ('r8','draft',0);");
    for (const connection of [db, replica]) {
      const server = serve(connection);
      servers.push(server);
      await once(server, "listening");
    }
    const urls = servers.map((server) => `http://127.0.0.1:${server.address().port}`);
    const key = ["tickets", "member", "orchard", "open", "priority,id"];
    const snapshot = async () => {
      const response = await fetch(urls[0] + "/tickets", { headers: { Authorization: "Bearer fixture" } });
      assert.equal(response.status, 200);
      client.setQueryData(key, { pages: [await response.json()], pageParams: [null] });
    };
    const read = () => readTicketFeed({ key, client, url: urls[1] + "/events",
      token: async () => "fixture", signal: AbortSignal.timeout(3_000) });
    await snapshot();
    changeNote(db, "committed between GET and subscribe");
    assert.equal(await read(), "resume");
    const page = () => client.getQueryData(key).pages[0];
    assert.equal(page().rows[0].note, "committed between GET and subscribe");
    assert.equal(page().watermark, 1);
    for (const note of ["two", "three", "four"]) changeNote(db, note);
    assert.equal(await read(), "snapshot");
    await snapshot();
    assert.equal(page().watermark, 4);
    assert.equal(page().rows[0].note, "four");
  } finally {
    client.clear();
    for (const server of servers) await new Promise((resolve) => server.close(resolve));
    db.close();
    replica.close();
    await rm(path, { recursive: true });
  }
});
