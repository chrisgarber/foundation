import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { ApiError, getJson, sendEmpty } from "../api";
import type { Session } from "../session";
import type { Author, Feed, Page, Post, Profile } from "./types";

export type Identity = Session | null | undefined;
const prefix = "/api/v1";

async function init(
  session: Identity,
  method: string,
  signal?: AbortSignal,
  value?: unknown,
): Promise<RequestInit> {
  const headers: Record<string, string> = {};
  if (session?.subject)
    headers.Authorization = `Bearer ${await session.token()}`;
  if (value !== undefined) headers["Content-Type"] = "application/json";
  signal?.throwIfAborted();
  return { method, headers, signal, body: JSON.stringify(value) };
}
async function read<T>(session: Identity, path: string, signal: AbortSignal) {
  return getJson<T>(prefix + path, await init(session, "GET", signal));
}

const scope = ["microblog"] as const;
export const myProfileKey = [...scope, "me"] as const;
export const feedPrefix = [...scope, "feed"] as const;
export const profileKey = (handle: string) =>
  [...scope, "profile", handle] as const;
export const postKey = (id: number) => [...scope, "post", id] as const;

export function myProfile(session: Identity) {
  return queryOptions({
    queryKey: myProfileKey,
    enabled: Boolean(session?.subject),
    queryFn: async ({ signal }) => {
      try {
        return await read<Author>(session, "/me/profile", signal);
      } catch (error) {
        if (error instanceof ApiError && error.code === "not_found")
          return null;
        throw error;
      }
    },
    staleTime: 30_000,
  });
}

export function profile(session: Identity, handle: string) {
  return queryOptions({
    queryKey: profileKey(handle),
    queryFn: ({ signal }) =>
      read<Profile>(session, "/profiles/" + encodeURIComponent(handle), signal),
    staleTime: 30_000,
  });
}
export function post(session: Identity, id: number) {
  return queryOptions({
    queryKey: postKey(id),
    queryFn: ({ signal }) => read<Post>(session, "/posts/" + id, signal),
    staleTime: 15_000,
  });
}

function feedPath(feed: Feed, cursor: number | null) {
  const params = new URLSearchParams({ limit: "20" });
  if (cursor !== null) params.set("before", String(cursor));
  if ("scope" in feed) {
    params.set("scope", feed.scope);
    return "/timeline?" + params;
  }
  return `/posts/${feed.repliesTo}/replies?${params}`;
}
export function feedPages(session: Identity, feed: Feed) {
  return infiniteQueryOptions({
    queryKey: [...feedPrefix, feed],
    queryFn: ({ signal, pageParam }) =>
      read<Page>(session, feedPath(feed, pageParam), signal),
    initialPageParam: null as number | null,
    getNextPageParam: (page) => page.nextBefore ?? undefined,
    staleTime: 15_000,
  });
}

export async function saveProfile(session: Session, value: Author) {
  return getJson<Author>(
    prefix + "/me/profile",
    await init(session, "PUT", undefined, value),
  );
}
export async function publish(
  session: Session,
  value: { body: string; replyTo: number | null; requestId: string },
) {
  return getJson<Post>(
    prefix + "/posts",
    await init(session, "POST", undefined, value),
  );
}
export async function like(session: Session, id: number, active: boolean) {
  return sendEmpty(
    `${prefix}/posts/${id}/like`,
    await init(session, active ? "PUT" : "DELETE"),
  );
}
export async function follow(
  session: Session,
  handle: string,
  active: boolean,
) {
  return sendEmpty(
    `${prefix}/profiles/${encodeURIComponent(handle)}/follow`,
    await init(session, active ? "PUT" : "DELETE"),
  );
}
export async function removePost(session: Session, id: number) {
  return sendEmpty(`${prefix}/posts/${id}`, await init(session, "DELETE"));
}
