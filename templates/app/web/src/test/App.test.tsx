import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { expect, test, vi } from "vitest";
import { App } from "../App";
import { SessionContext, type Session } from "../session";
import en from "../locales/en.json";
import es from "../locales/es.json";

function app(path = "/", session?: Session | null) {
  return (
    <MemoryRouter initialEntries={[path]}>
      <SessionContext.Provider value={session}>
        <App />
      </SessionContext.Provider>
    </MemoryRouter>
  );
}

const account = (subject: string | null): Session => ({
  subject,
  login: vi.fn(),
  logout: vi.fn(),
  token: async () => subject ?? "",
});

test("retains the first page and retries the same cursor when loading more fails", async () => {
  const first = Array.from({ length: 50 }, (_, i) => ({
    id: i + 1,
    name: `Project ${i + 1}`,
  }));
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json(first))
    .mockResolvedValueOnce(
      Response.json({ code: "unavailable" }, { status: 503 }),
    )
    .mockResolvedValueOnce(Response.json([{ id: 51, name: "Harbor" }]));
  vi.stubGlobal("fetch", fetcher);
  const user = userEvent.setup();
  render(app());
  expect(screen.getByRole("status").textContent).toBe("Loading projects…");
  await user.click(await screen.findByRole("button", { name: "Load more" }));
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(screen.getByText("Project 1")).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Retry" }));
  expect(await screen.findByText("Harbor")).toBeTruthy();
  expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
    "/api/v1/projects?after=0",
    "/api/v1/projects?after=50",
    "/api/v1/projects?after=50",
  ]);
  await user.type(screen.getByRole("searchbox"), "HARB");
  expect(screen.queryByText("Project 1")).toBeNull();
  expect(screen.getByText("Harbor")).toBeTruthy();
});

test("navigates to an authenticated report and translates the stable server error", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json([]))
    .mockResolvedValueOnce(
      Response.json(
        { code: "forbidden", detail: "internal detail" },
        { status: 403 },
      ),
    );
  vi.stubGlobal("fetch", fetcher);
  const user = userEvent.setup();
  render(app("/", account("reader")));
  expect(await screen.findByText(en.empty)).toBeTruthy();
  await user.click(screen.getByRole("link", { name: en.report }));
  expect((await screen.findByRole("alert")).textContent).toBe(
    en.errors.forbidden,
  );
  await user.click(screen.getByRole("button", { name: en.language }));
  expect(screen.getByRole("alert").textContent).toBe(es.errors.forbidden);
  expect(document.documentElement.lang).toBe("es");
  expect(fetcher.mock.calls[1][1].headers.Authorization).toBe("Bearer reader");
});

test("a late report cannot reach a different account or a signed-out screen", async () => {
  let finish: (value: Response) => void = () => {};
  const delayed = new Promise<Response>((resolve) => {
    finish = resolve;
  });
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ project_count: 24 }))
    .mockReturnValueOnce(delayed)
    .mockResolvedValueOnce(Response.json({ project_count: 0 }));
  vi.stubGlobal("fetch", fetcher);
  const view = render(app("/reports", account("one")));
  expect(await screen.findByText("Total projects: 24")).toBeTruthy();
  view.rerender(app("/reports", account("two")));
  expect(screen.queryByText("Total projects: 24")).toBeNull();
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
  view.rerender(app("/reports", account(null)));
  expect(screen.getByText(en.signInRequired)).toBeTruthy();
  expect(fetcher.mock.calls[1][1].signal.aborted).toBe(true);
  await act(async () => finish(Response.json({ project_count: 55 })));
  expect(screen.queryByText("Total projects: 55")).toBeNull();
  view.rerender(app("/reports", account("one")));
  expect(await screen.findByText("Total projects: 0")).toBeTruthy();
});

test("direct navigation with an unconfigured provider makes no private request", () => {
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  render(app("/reports"));
  expect(screen.getByText(en.signInUnavailable)).toBeTruthy();
  expect(fetcher).not.toHaveBeenCalled();
});

test("both languages cover the same catalog and server error codes", () => {
  expect(Object.keys(es).sort()).toEqual(Object.keys(en).sort());
  expect(Object.keys(es.errors).sort()).toEqual(Object.keys(en.errors).sort());
});
