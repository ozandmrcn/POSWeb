/*
 * Typed fetch client for the backend API (Web PLAN 3.1, decision D7).
 *
 * D7 puts server data in TanStack Query caches behind one custom hook per
 * endpoint, and components never call this client (or fetch) directly. This
 * module is the transport those future hooks will sit on: base URL from
 * `NEXT_PUBLIC_API_URL` (an origin such as `http://localhost:3000`, never
 * with `/v1` appended here; callers pass full `/v1/...` paths), JSON
 * handling, the backend error envelope mapped to a typed `ApiError`, and
 * the headers the conventions require: `Authorization: Bearer ...` from an
 * injected token provider, `Idempotency-Key` for mutations that require
 * it, and `If-Match` with the bill version for optimistic concurrency.
 *
 * Session handling is deliberately absent: item 3.2 provides the access
 * token through `getAccessToken`. This file stores no token, reads no
 * storage, and never logs headers. Endpoint hooks also stay out of this
 * item; they arrive with the TanStack Query work, which needs that package
 * approved and installed first.
 */
import type {
  ApiErrorBody,
  ApiErrorCode,
  ApiErrorEnvelope,
  CursorPaginationParams,
  ListResponse,
} from "./types";

/** Local fallback code for a non-envelope HTTP error; never a backend code. */
export type ClientApiErrorCode = ApiErrorCode | "UNKNOWN_ERROR";

/**
 * A backend failure the caller can branch on. `code` is the stable backend
 * error code to translate; `message` is the raw backend English text and
 * must never be shown to users directly.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: ClientApiErrorCode;
  readonly details?: unknown;
  readonly requestId?: string;
  /**
   * Seconds to wait before retrying, from a numeric or HTTP-date
   * `Retry-After` response header when the server sent one (429). The auth
   * error mapping (plan 3.3) shows it; the client itself never sleeps.
   */
  readonly retryAfterSeconds?: number;

  constructor(options: {
    status: number;
    code: ClientApiErrorCode;
    message: string;
    details?: unknown;
    requestId?: string;
    retryAfterSeconds?: number;
  }) {
    super(options.message);
    this.name = "ApiError";
    this.status = options.status;
    this.code = options.code;
    this.details = options.details;
    this.requestId = options.requestId;
    this.retryAfterSeconds = options.retryAfterSeconds;
  }
}

/** Transport failure before any HTTP response: DNS, offline, CORS, reset. */
export class ApiNetworkError extends Error {
  readonly cause: unknown;

  constructor(cause: unknown) {
    super("The API request could not be completed.");
    this.name = "ApiNetworkError";
    this.cause = cause;
  }
}

export interface ApiResponseMeta {
  status: number;
  requestId?: string;
  retryAfterSeconds?: number;
}

export interface ApiClientOptions {
  /** Backend origin; defaults to `NEXT_PUBLIC_API_URL` at request time. */
  baseUrl?: string;
  /**
   * Injection point for the access token (item 3.2). May be sync or async
   * and return null for signed-out or public calls. The token is only ever
   * sent as a Bearer header, never in a URL and never logged here.
   */
  getAccessToken?: () => string | null | Promise<string | null>;
  /** Injectable fetch for tests; defaults to the global `fetch`. */
  fetchFn?: typeof fetch;
  /** Receives the response status and `x-request-id` for support logs. */
  onResponse?: (meta: ApiResponseMeta) => void;
}

export interface ApiRequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  path: string;
  body?: unknown;
  query?: Record<string, string | number | boolean | null | undefined>;
  headers?: Record<string, string>;
  /**
   * Consult `getAccessToken` for this call (the default). Set false for
   * public endpoints such as the plan list or login, where no token exists
   * yet.
   */
  withAuth?: boolean;
  /**
   * One key per user intent (backend rule: 16-128 chars). Generate it once
   * with `createIdempotencyKey`, reuse the same value on retry, and never
   * generate a fresh key per click or per attempt.
   */
  idempotencyKey?: string;
  /** Bill version for `If-Match` optimistic concurrency on mutations. */
  ifMatch?: number | string;
  signal?: AbortSignal;
  /** "text" returns a successful body as it is (file downloads). */
  responseType?: "text";
}

/**
 * Generates one idempotency key. The caller owns its lifetime: create it
 * when the user starts the intent and pass the same key to every retry of
 * that intent, so the backend can replay the first result instead of
 * applying the mutation twice.
 */
export function createIdempotencyKey(): string {
  const webCrypto = globalThis.crypto;
  if (typeof webCrypto?.randomUUID === "function") {
    return webCrypto.randomUUID();
  }

  // `randomUUID()` is unavailable outside secure contexts, which includes
  // local HTTP development through a Tailscale hostname. `getRandomValues`
  // remains available in those browsers and is sufficient for a UUID v4
  // idempotency key. The Math.random branch is only a last-resort legacy
  // browser fallback; it still produces a unique intent key for the API.
  const bytes = new Uint8Array(16);
  if (typeof webCrypto?.getRandomValues === "function") {
    webCrypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"));
  return `${hex.slice(0, 4).join("")}-${hex.slice(4, 6).join("")}-${hex.slice(6, 8).join("")}-${hex.slice(8, 10).join("")}-${hex.slice(10).join("")}`;
}

function isAbortError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { name?: unknown }).name === "AbortError"
  );
}

function readErrorBody(value: unknown): ApiErrorBody | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const error = (value as ApiErrorEnvelope).error;
  if (typeof error !== "object" || error === null) {
    return null;
  }
  const body = error as ApiErrorBody;
  if (typeof body.code !== "string" || typeof body.message !== "string") {
    return null;
  }
  return body;
}

export class ApiClient {
  readonly #baseUrl?: string;
  readonly #getAccessToken?: ApiClientOptions["getAccessToken"];
  readonly #fetchFn?: typeof fetch;
  readonly #onResponse?: ApiClientOptions["onResponse"];

  constructor(options: ApiClientOptions = {}) {
    this.#baseUrl = options.baseUrl;
    this.#getAccessToken = options.getAccessToken;
    this.#fetchFn = options.fetchFn;
    this.#onResponse = options.onResponse;
  }

  async request<T>(options: ApiRequestOptions): Promise<T> {
    const url = this.#buildUrl(options.path, options.query);
    const headers = new Headers(options.headers);

    const hasBody = options.body !== undefined;
    const isFormData =
      typeof FormData !== "undefined" && options.body instanceof FormData;
    if (!headers.has("Accept")) {
      headers.set("Accept", "application/json");
    }
    if (hasBody && !isFormData && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    if (options.withAuth !== false && this.#getAccessToken) {
      const token = await this.#getAccessToken();
      if (token) {
        headers.set("Authorization", `Bearer ${token}`);
      }
    }
    if (options.idempotencyKey) {
      headers.set("Idempotency-Key", options.idempotencyKey);
    }
    if (options.ifMatch !== undefined) {
      headers.set("If-Match", String(options.ifMatch));
    }

    const fetchFn = this.#fetchFn ?? fetch;
    let response: Response;
    try {
      response = await fetchFn(url, {
        method: options.method ?? "GET",
        headers,
        body: hasBody
          ? isFormData
            ? (options.body as FormData)
            : typeof options.body === "string"
              ? options.body
              : JSON.stringify(options.body)
          : undefined,
        signal: options.signal,
      });
    } catch (error) {
      // Cancellation belongs to the caller (TanStack Query aborts on
      // unmount), so an AbortError propagates untouched instead of being
      // dressed up as a failure.
      if (isAbortError(error) || options.signal?.aborted) {
        throw error;
      }
      throw new ApiNetworkError(error);
    }

    const requestId = response.headers.get("x-request-id") ?? undefined;
    const retryAfterSeconds = parseRetryAfter(
      response.headers.get("retry-after"),
    );
    this.#onResponse?.({
      status: response.status,
      requestId,
      retryAfterSeconds,
    });

    if (response.status === 204) {
      return undefined as T;
    }

    const text = await response.text();
    const parsed: unknown = text ? safeJsonParse(text) : undefined;

    if (!response.ok) {
      const body = readErrorBody(parsed);
      if (body) {
        throw new ApiError({
          status: response.status,
          code: body.code as ClientApiErrorCode,
          message: body.message,
          details: body.details,
          requestId: body.requestId ?? requestId,
          retryAfterSeconds,
        });
      }
      throw new ApiError({
        status: response.status,
        code: response.status >= 500 ? "INTERNAL_ERROR" : "UNKNOWN_ERROR",
        message: "The API request failed.",
        requestId,
        retryAfterSeconds,
      });
    }

    if (options.responseType === "text") {
      return text as T;
    }

    if (parsed === undefined && text) {
      throw new ApiError({
        status: response.status,
        code: "INTERNAL_ERROR",
        message: "The API returned an invalid response.",
        requestId,
      });
    }
    return parsed as T;
  }

  get<T>(
    path: string,
    options: Omit<ApiRequestOptions, "method" | "body" | "path"> = {},
  ): Promise<T> {
    return this.request<T>({ ...options, method: "GET", path });
  }

  post<T>(
    path: string,
    body?: unknown,
    options: Omit<ApiRequestOptions, "method" | "body" | "path"> = {},
  ): Promise<T> {
    return this.request<T>({ ...options, method: "POST", path, body });
  }

  patch<T>(
    path: string,
    body?: unknown,
    options: Omit<ApiRequestOptions, "method" | "body" | "path"> = {},
  ): Promise<T> {
    return this.request<T>({ ...options, method: "PATCH", path, body });
  }

  put<T>(
    path: string,
    body?: unknown,
    options: Omit<ApiRequestOptions, "method" | "body" | "path"> = {},
  ): Promise<T> {
    return this.request<T>({ ...options, method: "PUT", path, body });
  }

  delete<T>(
    path: string,
    options: Omit<ApiRequestOptions, "method" | "body" | "path"> = {},
  ): Promise<T> {
    return this.request<T>({ ...options, method: "DELETE", path });
  }

  /**
   * One cursor page of a `{ data, meta }` list endpoint. Filters ride in
   * `query` next to `limit`/`cursor`; the caller keeps `meta.nextCursor`
   * and passes it back as `params.cursor` for the next page.
   */
  getListPage<T>(
    path: string,
    params: CursorPaginationParams &
      Record<string, string | number | boolean | null | undefined> = {},
    options: Omit<ApiRequestOptions, "method" | "body" | "path" | "query"> = {},
  ): Promise<ListResponse<T>> {
    return this.get<ListResponse<T>>(path, { ...options, query: params });
  }

  #buildUrl(path: string, query?: ApiRequestOptions["query"]): string {
    const base = (
      this.#baseUrl ??
      process.env.NEXT_PUBLIC_API_URL ??
      ""
    ).replace(/\/+$/, "");
    const normalizedPath = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${normalizedPath}`, "http://localhost");
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value !== undefined && value !== null) {
          url.searchParams.set(key, String(value));
        }
      }
    }
    // With a configured origin the absolute URL is used as-is. The dummy
    // host only lets relative (same-origin) paths parse in Node; strip it
    // again so a relative request stays relative in the browser.
    return base ? url.toString() : `${url.pathname}${url.search}`;
  }
}

function safeJsonParse(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

/**
 * Parses a `Retry-After` header (delta-seconds or HTTP-date) into whole
 * seconds to wait. Returns undefined when the header is absent or invalid,
 * so callers fall back to a generic "try again later" message.
 */
function parseRetryAfter(value: string | null): number | undefined {
  if (!value) {
    return undefined;
  }
  const seconds = Number(value.trim());
  if (Number.isFinite(seconds)) {
    return seconds > 0 ? Math.ceil(seconds) : undefined;
  }
  const retryAt = Date.parse(value);
  if (Number.isNaN(retryAt)) {
    return undefined;
  }
  const waitSeconds = Math.ceil((retryAt - Date.now()) / 1000);
  return waitSeconds > 0 ? waitSeconds : undefined;
}

/** Creates a client instance; prefer this over the shared default in tests. */
export function createApiClient(options: ApiClientOptions = {}): ApiClient {
  return new ApiClient(options);
}

/**
 * Shared client with no token provider yet. Item 3.2 replaces this wiring
 * with the in-memory session provider; endpoint hooks must receive a
 * configured client rather than importing a token from storage here.
 */
export const apiClient = createApiClient();
