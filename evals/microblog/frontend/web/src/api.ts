import type en from "./locales/en.json";

export type ErrorCode = keyof typeof en.errors;
const apiCodes = new Set<ErrorCode>([
  "unauthorized",
  "forbidden",
  "conflict",
  "unavailable",
  "feature_disabled",
  "invalid_request",
  "not_found",
  "method_not_allowed",
]);

export class ApiError extends Error {
  constructor(readonly code: ErrorCode) {
    super(code);
  }
}

export const errorCode = (error: unknown): ErrorCode =>
  error instanceof ApiError ? error.code : "unavailable";

async function request(path: string, init: RequestInit) {
  try {
    return await fetch(path, init);
  } catch (error) {
    if (init.signal?.aborted) throw error;
    throw new ApiError("network_error");
  }
}

async function checked(path: string, init: RequestInit) {
  const response = await request(path, init);
  if (response.ok) return response;
  const problem = await response.json().catch(() => null);
  const code = problem?.code;
  throw new ApiError(apiCodes.has(code) ? code : "unavailable");
}

export async function getJson<T>(path: string, init: RequestInit): Promise<T> {
  return (await checked(path, init)).json();
}
export async function sendEmpty(
  path: string,
  init: RequestInit,
): Promise<void> {
  await checked(path, init);
}
