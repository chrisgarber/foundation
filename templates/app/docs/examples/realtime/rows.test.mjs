import assert from "node:assert/strict";
import test from "node:test";
import { InfiniteQueryObserver, QueryClient } from "@tanstack/query-core";
import { applyFrame, readTicketFeed, ticketPages } from "./rows.mjs";

const scope = { subject: "u1", tenant: "orchard", status: "open", sort: "priority,id" };
const key = ticketPages(scope, () => {}).queryKey;
const baseline = {
  pages: [
    { rows: [{ id: "r2", note: "first" }], next: "boundary", watermark: 9 },
    { rows: [{ id: "r8", note: "second" }], next: null, watermark: 9 },
  ],
  pageParams: [null, { after: "boundary", at: 9 }],
};
function encodedFeed(text, chunkSize = 1) {
  const bytes = new TextEncoder().encode(text);
  const body = new ReadableStream({ start(controller) {
    for (let start = 0; start < bytes.length; start += chunkSize) {
      controller.enqueue(bytes.subarray(start, start + chunkSize));
    }
    controller.close();
  } });
  return new Response(body, { headers: { "Content-Type": "text/event-stream; charset=UTF-8" } });
}
function frame(version, id = "r8", note = "new") {
  return { id: String(version), event: "note", data: JSON.stringify({ id, note }) };
}
function attempt(client, request) {
  return readTicketFeed({ client, key, url: "https://example.test/feed", request,
    token: async () => "fixture", signal: new AbortController().signal });
}

test("chunked Unicode patches page two once and resumes at the last applied frame", async () => {
  const client = new QueryClient();
  const other = ticketPages({ ...scope, tenant: "elsewhere" }, () => {}).queryKey;
  client.setQueryData(key, baseline);
  client.setQueryData(other, baseline);
  const events = 'event: note\r\nid: 10\r\ndata: {"id":"r8",\r\ndata: "note":"café"}\r\n\r\n';
  const headers = [];
  assert.equal(await attempt(client, (_url, init) => {
    headers.push(init.headers["Last-Event-ID"]);
    return encodedFeed(": heartbeat\r\n" + events + "event: note\nid: 11\ndata: partial");
  }), "resume");
  assert.equal(await attempt(client, (_url, init) => {
    headers.push(init.headers["Last-Event-ID"]);
    return encodedFeed(events);
  }), "resume");
  assert.deepEqual(headers, ["9", "10"]);
  const result = client.getQueryData(key);
  assert.equal(result.pages[1].rows[0].note, "café");
  assert.equal(result.pages[0].rows, baseline.pages[0].rows);
  assert.equal(result.pageParams, baseline.pageParams);
  assert.deepEqual(client.getQueryData(other), baseline);
  assert.equal(ticketPages(scope).getNextPageParam(result.pages[0], result.pages).at, 10);
  client.clear();
});

test("a replay gap, reset or expired cursor asks for a fresh authorized snapshot", async () => {
  const client = new QueryClient();
  client.setQueryData(key, baseline);
  assert.equal(applyFrame(client, key, frame(12)), "snapshot");
  assert.equal(applyFrame(client, key, { event: "reset" }), "snapshot");
  assert.equal(await attempt(client, () => new Response(null, { status: 410 })), "snapshot");
  assert.equal(await attempt(client, () => new Response(null, { status: 403 })), "denied");
  assert.equal(client.getQueryData(key).pages[0].watermark, 9);
  await assert.rejects(attempt(client, () => encodedFeed("data: " + "x".repeat(66_000), 4096)), /buffer/i);
  client.clear();
});

test("a delta racing page two discards the old request and reseeds the filtered list", async () => {
  const client = new QueryClient();
  let latest = baseline.pages[0];
  let oldSignal;
  const options = ticketPages(scope, async (_scope, cursor, signal) => {
    if (cursor === null) return latest;
    oldSignal = signal;
    return new Promise((_resolve, reject) => signal.addEventListener("abort", () => reject(signal.reason)));
  });
  const observer = new InfiniteQueryObserver(client, options);
  const stop = observer.subscribe(() => {});
  try {
    await observer.refetch();
    const pending = observer.fetchNextPage();
    assert.equal(applyFrame(client, key, frame(10)), "snapshot");
    latest = { rows: [{ id: "r10", note: "moved into open tickets" }], next: null, watermark: 11 };
    await client.resetQueries({ queryKey: key, exact: true });
    await pending;
    assert.equal(oldSignal.aborted, true);
    assert.deepEqual(observer.getCurrentResult().data, { pages: [latest], pageParams: [null] });
  } finally {
    stop();
    client.clear();
  }
});
