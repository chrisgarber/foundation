import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { expect, test, vi } from "vitest";
import { Microblog } from "../microblog/Microblog";
import type { Author, Post, Profile } from "../microblog/types";
import { SessionContext, type Session } from "../session";
import en from "../locales/en.json";
import es from "../locales/es.json";

const lina = { handle: "lina", displayName: "Lina" };
const sam = { handle: "sam", displayName: "Sam" };
const first: Post = {
  id: 52,
  author: lina,
  body: "From the observatory",
  replyTo: null,
  likedByMe: false,
  likeCount: 0,
};
const session = (subject: string): Session => ({
  subject,
  token: async () => "test-" + subject,
  login: vi.fn(),
  logout: vi.fn(),
});
function tree(path: string, account?: Session) {
  return (
    <MemoryRouter initialEntries={[path]}>
      <SessionContext.Provider value={account}>
        <Microblog />
      </SessionContext.Provider>
    </MemoryRouter>
  );
}
function intercept(
  respond: (
    method: string,
    path: string,
    init: RequestInit,
  ) => Response | Promise<Response>,
) {
  const mock = vi.fn((url: string, init: RequestInit) =>
    respond(init.method ?? "GET", url.replace("/api/v1", ""), init),
  );
  vi.stubGlobal("fetch", mock);
  return mock;
}
function list(items: Post[], nextBefore: number | null = null) {
  return Response.json({ items, nextBefore });
}
const problem = (code: string, status: number) =>
  Response.json({ code, status }, { status });

test("an anonymous reader loads a sparse cursor and opens the author's profile without a private request", async () => {
  const requests = intercept((_method, path) => {
    if (path === "/timeline?limit=20&scope=public") return list([first], 17);
    if (path === "/timeline?limit=20&before=17&scope=public")
      return list([{ ...first, id: 8, body: "Before dawn" }]);
    if (path === "/profiles/lina")
      return Response.json({ ...lina, followedByMe: false });
    throw new Error(path);
  });
  const user = userEvent.setup();
  render(tree("/"));
  await screen.findByText(first.body);
  await user.click(screen.getByRole("button", { name: en.more }));
  await screen.findByText("Before dawn");
  expect(screen.getByText(first.body)).toBeTruthy();
  await user.click(screen.getAllByRole("link", { name: "Lina (@lina)" })[0]);
  expect(await screen.findByRole("heading", { name: "Lina" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: en.micro.follow })).toBeNull();
  expect(
    requests.mock.calls.every(
      ([, init]) => !new Headers(init.headers).has("Authorization"),
    ),
  ).toBe(true);
  expect(requests).toHaveBeenCalledTimes(3);
});

test("registration unlocks composing; retrying a lost response reuses the request ID", async () => {
  let mine: Author | null = null;
  const receipts: {
    body: string;
    requestId: string;
    replyTo: number | null;
  }[] = [];
  intercept((method, path, init) => {
    expect(new Headers(init.headers).get("Authorization")).toBe(
      "Bearer test-sam",
    );
    const route = method + " " + path;
    if (route === "GET /me/profile")
      return mine ? Response.json(mine) : problem("not_found", 404);
    if (route === "PUT /me/profile") {
      mine = JSON.parse(String(init.body));
      return Response.json(mine);
    }
    if (route === "POST /posts") {
      receipts.push(JSON.parse(String(init.body)));
      if (receipts.length === 1)
        throw new TypeError("Connection closed after commit");
      return Response.json({
        ...first,
        id: 71,
        author: sam,
        body: receipts[0].body,
      });
    }
    if (path.startsWith("/timeline?"))
      return list(
        receipts.length
          ? [{ ...first, id: 71, author: sam, body: receipts[0].body }]
          : [],
      );
    throw new Error(path);
  });
  const user = userEvent.setup();
  render(tree("/", session("sam")));
  await user.click(
    await screen.findByRole("link", { name: en.micro.register }),
  );
  await user.type(screen.getByLabelText(en.micro.handle), "sam");
  await user.type(screen.getByLabelText(en.micro.displayName), "Sam");
  await user.click(screen.getByRole("button", { name: en.micro.save }));
  await screen.findByRole("link", { name: en.micro.viewProfile });
  await user.click(screen.getByRole("link", { name: en.micro.public }));
  await user.type(
    await screen.findByLabelText(en.micro.writePost),
    "New orbit",
  );
  await user.click(screen.getByRole("button", { name: en.micro.publish }));
  expect((await screen.findByRole("alert")).textContent).toBe(
    en.errors.network_error,
  );
  await user.click(screen.getByRole("button", { name: en.micro.publish }));
  await screen.findByText("New orbit", { selector: "p" });
  expect(receipts).toHaveLength(2);
  expect(receipts[0].requestId).toMatch(/^[\da-f-]{36}$/);
  expect(receipts[1]).toEqual(receipts[0]);
});

test("following, liking and replying refresh the affected server views", async () => {
  let following = false;
  let liked = false;
  let reply: Post | undefined;
  function respond(method: string, path: string, init: RequestInit) {
    const profiles = new Map<string, Author | Profile>([
      ["/me/profile", sam],
      ["/profiles/lina", { ...lina, followedByMe: following }],
    ]);
    if (profiles.has(path)) return Response.json(profiles.get(path));
    if (path === "/profiles/lina/follow") {
      following = method === "PUT";
      return new Response(null, { status: 204 });
    }
    if (path === "/posts/52/like") {
      liked = method === "PUT";
      return new Response(null, { status: 204 });
    }
    const updated = { ...first, likedByMe: liked, likeCount: Number(liked) };
    if (path === "/posts/52") return Response.json(updated);
    if (path.startsWith("/timeline?")) return list(following ? [updated] : []);
    if (path.startsWith("/posts/52/replies?"))
      return list(reply ? [reply] : []);
    if (path === "/posts") {
      const command = JSON.parse(String(init.body));
      expect(command.replyTo).toBe(52);
      reply = {
        ...first,
        id: 70,
        author: sam,
        body: command.body,
        replyTo: 52,
      };
      return Response.json(reply, { status: 201 });
    }
    throw new Error(path);
  }
  intercept(respond);
  const user = userEvent.setup();
  render(tree("/people/lina", session("sam")));
  await user.click(
    await screen.findByRole("button", { name: en.micro.follow }),
  );
  await screen.findByRole("button", { name: en.micro.unfollow });
  await user.click(screen.getByRole("link", { name: en.micro.home }));
  await user.click(await screen.findByRole("link", { name: en.micro.thread }));
  await user.click(await screen.findByRole("button", { name: en.micro.like }));
  await screen.findByText("1 like");
  await user.type(screen.getByLabelText(en.micro.writeReply), "I see it too");
  await user.click(screen.getByRole("button", { name: en.micro.reply }));
  await screen.findByText("I see it too", { selector: "p" });
  const ownCard = screen
    .getByText("I see it too", { selector: "p" })
    .closest("article")!;
  expect(
    within(ownCard).getByRole("button", { name: en.micro.delete }),
  ).toBeTruthy();
  expect(screen.getAllByRole("button", { name: en.micro.delete })).toHaveLength(
    1,
  );
});

test("an account switch aborts private loads and ignores late home-timeline data", async () => {
  let complete!: (response: Response) => void;
  const old = new Promise<Response>((resolve) => {
    complete = resolve;
  });
  const requests = intercept((_method, path, init) => {
    const mine =
      new Headers(init.headers).get("Authorization") === "Bearer test-lina";
    if (path === "/me/profile") return Response.json(mine ? lina : sam);
    return mine ? old : list([]);
  });
  const view = render(tree("/home", session("lina")));
  await waitFor(() => expect(requests).toHaveBeenCalledTimes(2));
  view.rerender(tree("/home", session("sam")));
  await screen.findByText(en.micro.noPosts);
  expect(requests.mock.calls[1][1].signal?.aborted).toBe(true);
  await act(async () => complete(list([first])));
  expect(screen.queryByText(first.body)).toBeNull();
});

test("switching locale after a conflict translates the code without resubmitting", async () => {
  const requests = intercept((method) =>
    method === "GET" ? Response.json(sam) : problem("conflict", 409),
  );
  const user = userEvent.setup();
  render(tree("/account", session("sam")));
  await user.click(await screen.findByRole("button", { name: en.micro.save }));
  await screen.findByText(en.errors.conflict);
  await user.click(screen.getByRole("button", { name: en.language }));
  expect(screen.getByRole("alert").textContent).toBe(es.errors.conflict);
  expect(requests).toHaveBeenCalledTimes(2);
  expect(Object.keys(es.micro).sort()).toEqual(Object.keys(en.micro).sort());
});
