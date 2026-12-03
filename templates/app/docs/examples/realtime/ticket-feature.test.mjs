import assert from "node:assert/strict";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { JSDOM } from "jsdom";
import { act, createElement as h } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useLiveTickets } from "./ticket-feature.mjs";
import { ticketPages } from "./rows.mjs";

test("mounted feature shares query state with the table and clears a revoked subject", async () => {
  const dom = new JSDOM("<main></main>", { url: "http://localhost/" });
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const { createRoot } = await import("react-dom/client");
  const root = createRoot(document.querySelector("main"));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const scope = { subject: "member", tenant: "orchard", status: "open", sort: "priority,id" };
  let wire;
  let snapshots = 0;
  let denied = false;
  const io = {
    readPage: async () => {
      snapshots++;
      return { rows: [{ id: "t7", note: "initial" }], watermark: 1, next: null };
    },
    token: async () => "fixture",
    feedUrl: "http://localhost/events",
    request: async (_url, { signal }) => {
      if (denied) return new Response(null, { status: 403 });
      const stream = new ReadableStream({
        start(controller) {
          wire = controller;
          signal.addEventListener("abort", () => controller.error(signal.reason), { once: true });
        },
      });
      return new Response(stream, { headers: { "Content-Type": "text/event-stream" } });
    },
  };
  function TableFeature() {
    const { connection, rows } = useLiveTickets(scope, io);
    return h("section", null, h("output", null, connection),
      h("table", null, h("tbody", null, rows.map((row) =>
        h("tr", { key: row.id }, h("td", null, row.note))))));
  }
  async function see(selector, value) {
    for (let i = 0; i < 140; i++) {
      await act(async () => delay(15));
      if (document.querySelector(selector)?.textContent === value) return;
    }
    assert.equal(document.querySelector(selector)?.textContent, value);
  }
  try {
    await act(async () => root.render(h(QueryClientProvider, { client }, h(TableFeature))));
    await see("output", "live");
    await see("td", "initial");
    await act(async () => {
      wire.enqueue(new TextEncoder().encode('event: note\nid: 2\ndata: {"id":"t7","note":"changed"}\n\n'));
    });
    await see("td", "changed");
    assert.equal(snapshots, 1);
    denied = true;
    await act(async () => wire.close());
    await see("output", "denied");
    assert.equal(document.querySelectorAll("td").length, 0);
    assert.equal(client.getQueryData(ticketPages(scope).queryKey), undefined);
  } finally {
    await act(async () => root.unmount());
    client.clear();
    dom.window.close();
    delete globalThis.window;
    delete globalThis.document;
    delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  }
});
