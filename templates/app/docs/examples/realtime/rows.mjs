import { EventSourceParserStream } from "eventsource-parser/stream";

// GET tickets returns { rows, next, watermark }. The server can continue an
// exclusive cursor at a requested watermark or report an expired snapshot.
export function ticketPages(scope, readPage) {
  return {
    queryKey: ["tickets", scope.subject, scope.tenant, scope.status, scope.sort],
    initialPageParam: null,
    queryFn: ({ pageParam, signal }) => readPage(scope, pageParam, signal),
    getNextPageParam: (last, pages) =>
      last.next === null ? undefined : { after: last.next, at: pages[0].watermark },
    staleTime: Infinity,
  };
}

// The server guarantees a contiguous sequence for this authorized projection.
// "note" changes only a displayed field. Every membership/order change is a reset.
export function applyFrame(client, key, frame) {
  if (frame.event === "reset") return "snapshot";
  if (frame.event !== "note") throw new Error("Unknown ticket event");
  const version = Number(frame.id);
  if (!/^[1-9][0-9]*$/.test(frame.id) || !Number.isSafeInteger(version)) {
    throw new Error("Invalid ticket watermark");
  }
  const { id, note } = JSON.parse(frame.data);
  if (typeof id !== "string" || typeof note !== "string") throw new Error("Invalid note");

  const cached = client.getQueryData(key);
  if (!cached?.pages.length) return "snapshot";
  const watermark = cached.pages[0].watermark;
  if (version <= watermark) return "continue";
  if (version !== watermark + 1 || client.getQueryState(key).fetchStatus !== "idle") {
    return "snapshot";
  }
  const pages = cached.pages.map((page, index) => {
    const offset = page.rows.findIndex((row) => row.id === id);
    if (offset < 0) return index === 0 ? { ...page, watermark: version } : page;
    const rows = page.rows.with(offset, { ...page.rows[offset], note });
    return index === 0 ? { ...page, watermark: version, rows } : { ...page, rows };
  });
  client.setQueryData(key, { ...cached, pages });
  return "continue";
}

// One attempt. The feature owns retries and credential renewal. It reconnects
// from the last applied Query state, including after an interrupted frame.
export async function readTicketFeed({ client, key, url, token, signal, request = fetch, onOpen }) {
  const watermark = client.getQueryData(key)?.pages[0]?.watermark;
  if (watermark === undefined) return "snapshot";
  const credential = await token();
  signal.throwIfAborted();
  const response = await request(url, {
    headers: {
      Accept: "text/event-stream",
      Authorization: `Bearer ${credential}`,
      "Last-Event-ID": String(watermark),
    },
    redirect: "error",
    signal,
  });
  if (response.status !== 200) {
    await response.body?.cancel();
    if (response.status === 204) return "ended";
    if (response.status === 401) return "renew";
    if (response.status === 403) return "denied";
    if (response.status === 410) return "snapshot";
    if (response.status === 429 || response.status >= 500) return "resume";
    throw new Error(`Unexpected feed status ${response.status}`);
  }
  const type = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (type !== "text/event-stream" || !response.body) {
    await response.body?.cancel();
    throw new Error("Expected a ticket event stream");
  }
  signal.throwIfAborted();
  onOpen?.();
  const frames = response.body.pipeThrough(new TextDecoderStream())
    .pipeThrough(new EventSourceParserStream({ maxBufferSize: 65_536, onError: "terminate" }));
  for await (const frame of frames) {
    signal.throwIfAborted();
    if (applyFrame(client, key, frame) === "snapshot") return "snapshot";
  }
  return "resume";
}
