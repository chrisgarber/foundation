import { useEffect, useMemo, useState } from "react";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { readTicketFeed, ticketPages } from "./rows.mjs";

function retryDelay(attempt, signal) {
  const ceiling = Math.min(30_000, 500 * 2 ** Math.min(attempt, 6));
  return new Promise((resolve) => {
    function done() {
      clearTimeout(timer);
      signal.removeEventListener("abort", done);
      resolve();
    }
    const timer = setTimeout(done, ceiling * (0.5 + Math.random() / 2));
    signal.addEventListener("abort", done, { once: true });
    if (signal.aborted) done();
  });
}

async function subscribe(client, key, io, signal, setStatus) {
  let attempt = 0;
  let renew = false;
  while (!signal.aborted) {
    const before = client.getQueryData(key)?.pages[0]?.watermark;
    let next;
    try {
      next = await readTicketFeed({
        client, key, url: io.feedUrl, request: io.request, signal,
        token: () => io.token({ renew }),
        onOpen: () => setStatus("live"),
      });
    } catch (error) {
      if (signal.aborted) return;
      // Fetch rejects network failures with TypeError. The adapter surfaces
      // malformed frames and unsupported protocol responses as terminal errors.
      if (!(error instanceof TypeError)) throw error;
      next = "resume";
    }
    if (signal.aborted) return;
    if (next === "renew" && !renew) {
      renew = true;
      continue;
    }
    if (next === "renew" || next === "denied") {
      setStatus("denied");
      await client.cancelQueries({ queryKey: key, exact: true });
      client.removeQueries({ queryKey: key, exact: true });
      return;
    }
    renew = false;
    if (next === "ended") {
      setStatus("ended");
      return;
    }
    if (next === "snapshot") {
      setStatus("loading");
      await client.resetQueries({ queryKey: key, exact: true }, { throwOnError: true });
    } else {
      setStatus("reconnecting");
    }
    if (client.getQueryData(key)?.pages[0]?.watermark !== before) attempt = 0;
    await retryDelay(attempt++, signal);
  }
}

// Mount one owner keyed by subject, tenant, filter and sort. Additional readers
// can call useInfiniteQuery with the same options and share this cache entry.
export function useLiveTickets(scope, io) {
  const { subject, tenant, status, sort } = scope;
  const options = useMemo(() => ticketPages({ subject, tenant, status, sort }, io.readPage),
    [subject, tenant, status, sort, io]);
  const client = useQueryClient();
  const [connection, setConnection] = useState("loading");
  const query = useInfiniteQuery({ ...options, enabled: connection !== "denied" });
  const hasSnapshot = Boolean(query.data);
  useEffect(() => {
    if (!hasSnapshot) return;
    const abort = new AbortController();
    subscribe(client, options.queryKey, io, abort.signal, setConnection).catch(() => {
      if (!abort.signal.aborted) setConnection("failed");
    });
    return () => abort.abort();
  }, [client, options, io, hasSnapshot]);
  const rows = useMemo(() => query.data?.pages.flatMap((page) => page.rows) ?? [], [query.data]);
  return { rows: connection === "denied" ? [] : rows, query, connection };
}
