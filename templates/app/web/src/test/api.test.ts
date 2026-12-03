import { expect, test, vi } from "vitest";
import { getJson } from "../api";

test.each([
  new Response("<html>private gateway details</html>", { status: 502 }),
  Response.json(
    { code: "future_code", title: "private upstream details" },
    { status: 500 },
  ),
  Response.json(null, { status: 503 }),
])(
  "unknown or malformed errors use a localized generic fallback",
  async (response) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
    await expect(getJson("/api/v1/projects", {})).rejects.toMatchObject({
      code: "unavailable",
    });
  },
);

test("offline failures have their own actionable message", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockRejectedValue(new TypeError("Failed to fetch")),
  );
  await expect(getJson("/api/v1/projects", {})).rejects.toMatchObject({
    code: "network_error",
  });
});
