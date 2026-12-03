import { InfiniteQueryObserver, QueryClient } from "@tanstack/react-query";
import { expect, test, vi } from "vitest";
import { projectsQuery } from "../catalog/queries";

test("concurrent observers share one request and reuse a fresh public page", async () => {
  const fetcher = vi.fn().mockResolvedValue(Response.json([]));
  vi.stubGlobal("fetch", fetcher);
  const client = new QueryClient();
  const first = new InfiniteQueryObserver(client, projectsQuery).subscribe(
    () => {},
  );
  const second = new InfiniteQueryObserver(client, projectsQuery).subscribe(
    () => {},
  );
  try {
    await vi.waitFor(() =>
      expect(client.getQueryState(projectsQuery.queryKey)?.status).toBe(
        "success",
      ),
    );
    await client.fetchInfiniteQuery(projectsQuery);
    expect(fetcher).toHaveBeenCalledTimes(1);
  } finally {
    first();
    second();
    client.clear();
  }
});
