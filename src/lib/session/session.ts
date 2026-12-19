/*
 * Browser-side session layer (Web PLAN 3.2, decisions D2 + D7).
 *
 * The access token lives only in this module's memory: never in
 * localStorage/sessionStorage, never in a URL, and this file writes no
 * storage at all. The refresh token never reaches the browser; refresh
 * and logout go to our own `/api/auth/*` route handlers, which own the
 * httpOnly cookie.
 *
 * Refresh safety: within one tab, concurrent callers share a single
 * in-flight refresh (single-flight). Across tabs, the Web Locks API
 * serializes refreshers so two tabs cannot rotate the same refresh token
 * at once and trip the backend reuse detection; the winning tab shares
 * the new access token over BroadcastChannel. Where Web Locks or
 * BroadcastChannel are unavailable the manager degrades to in-tab
 * single-flight only, which keeps the session working but cannot fully
 * exclude the multi-tab race.
 *
 * Retry rule for 401s: safe requests (GET/HEAD) and mutations carrying an
 * `Idempotency-Key` or `If-Match` may be replayed exactly once after a
 * refresh, because the backend can replay them safely. Other mutations
 * are never replayed automatically; their 401 propagates to the caller.
 * A second 401 after a refresh ends the session locally.
 *
 * Note: owner decision D11 (docs/DECISIONS.md) confirms this framework-free
 * manager as the session store — no Zustand. React binds to it with
 * `useSyncExternalStore` (see `use-session-state.ts`); the token and refresh
 * rules above are the contract that binding must not change.
 *
 * Admin separation (item 9.1): the same state machine serves the admin
 * panel with DIFFERENT handlers, Web Lock, BroadcastChannel and cookie
 * behind it (`adminSession` below). No user token, channel message or
 * refresh call can reach the admin session and vice versa.
 *
 * Restore on load (plan 3.3): the access token is memory-only, so a full
 * page reload starts with no token even when the refresh cookie survives.
 * Until `restoreSession()` has run its single refresh attempt, `getState()`
 * reports `restoring` (never a false "signed-out"), so screens can show a
 * loading state instead of flashing the signed-out UI; the attempt resolves
 * to `signed-in` (adopted tokens) or `signed-out` (no/failed refresh), and
 * an explicit adopt/clear (login, sign-out, a second 401) resolves it too.
 */
import {
  ApiError,
  createApiClient,
  type ApiClient,
  type ApiClientOptions,
} from "@/lib/api/client";

export type SessionState =
  | { status: "restoring" }
  | { status: "signed-in"; expiresAt: number }
  | { status: "signed-out" };

/*
 * Stable snapshot objects for the two token-less states. `getState()` must
 * return the SAME object until the state actually changes, because React's
 * `useSyncExternalStore` re-renders (and can loop) when `getSnapshot`
 * returns a fresh object every call; the signed-in snapshot is likewise
 * cached per token+expiry below.
 */
const RESTORING_STATE: SessionState = { status: "restoring" };
const SIGNED_OUT_STATE: SessionState = { status: "signed-out" };

export interface SessionTokens {
  accessToken: string;
  /** Access-token lifetime in seconds, as returned by the auth handlers. */
  expiresIn: number;
}

export interface SessionChannelLike {
  postMessage(message: unknown): void;
  addEventListener(
    type: "message",
    listener: (event: { data: unknown }) => void,
  ): void;
  removeEventListener(
    type: "message",
    listener: (event: { data: unknown }) => void,
  ): void;
  close(): void;
}

export interface SessionLocksLike {
  request<T>(
    name: string,
    options: { mode: "exclusive" },
    callback: () => Promise<T>,
  ): Promise<T>;
}

export interface SessionManagerOptions {
  refreshFn?: () => Promise<SessionTokens | null>;
  logoutFn?: () => Promise<void>;
  now?: () => number;
  locks?: SessionLocksLike | null;
  channelFactory?: ((name: string) => SessionChannelLike | null) | null;
  /** Same-origin refresh/logout handlers; overridden for the admin session. */
  refreshEndpoint?: string;
  logoutEndpoint?: string;
  /** Distinct channel/lock names keep two sessions from sharing tokens. */
  channelName?: string;
  refreshLockName?: string;
}

export interface ReplayableRequestOptions {
  method?: string;
  idempotencyKey?: string;
  ifMatch?: number | string;
}

export const SESSION_CHANNEL = "pos-session";
export const REFRESH_LOCK = "pos-session-refresh";
export const ADMIN_SESSION_CHANNEL = "pos-admin-session";
export const ADMIN_REFRESH_LOCK = "pos-admin-session-refresh";

type ChannelMessage =
  | { type: "tokens"; accessToken: string; expiresAt: number }
  | { type: "sign-out" };

/**
 * Whether a failed request may be replayed once after a refresh. Safe
 * methods always may; mutations only with a replay key (Idempotency-Key)
 * or a version guard (If-Match), which make the backend replay-safe.
 */
export function isReplayableRequest(
  options: ReplayableRequestOptions = {},
): boolean {
  const method = (options.method ?? "GET").toUpperCase();
  if (method === "GET" || method === "HEAD") {
    return true;
  }
  if (options.idempotencyKey) {
    return true;
  }
  return options.ifMatch !== undefined;
}

async function defaultRefresh(endpoint: string): Promise<SessionTokens | null> {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    return null;
  }
  const body: unknown = await response.json().catch(() => null);
  if (
    typeof body !== "object" ||
    body === null ||
    typeof (body as SessionTokens).accessToken !== "string" ||
    typeof (body as SessionTokens).expiresIn !== "number"
  ) {
    return null;
  }
  return body as SessionTokens;
}

async function defaultLogout(endpoint: string): Promise<void> {
  await fetch(endpoint, { method: "POST" });
}

function defaultLocks(): SessionLocksLike | null {
  try {
    const locks = (globalThis as { navigator?: Navigator }).navigator?.locks;
    return (locks as unknown as SessionLocksLike | undefined) ?? null;
  } catch {
    return null;
  }
}

function defaultChannelFactory(name: string): SessionChannelLike | null {
  try {
    if (typeof BroadcastChannel === "undefined") {
      return null;
    }
    return new BroadcastChannel(name) as unknown as SessionChannelLike;
  } catch {
    return null;
  }
}

export class SessionManager {
  readonly #refreshFn: () => Promise<SessionTokens | null>;
  readonly #logoutFn: () => Promise<void>;
  readonly #now: () => number;
  readonly #locks: SessionLocksLike | null;
  readonly #channel: SessionChannelLike | null;
  readonly #refreshEndpoint: string;
  readonly #logoutEndpoint: string;
  readonly #refreshLockName: string;
  readonly #listeners = new Set<(state: SessionState) => void>();
  #accessToken: string | null = null;
  #expiresAt: number | null = null;
  #refreshInFlight: Promise<string | null> | null = null;
  #restorePromise: Promise<string | null> | null = null;
  /** Active token-changing transition that refreshes must wait for. */
  #sessionTransition: Promise<void> | null = null;
  #signedInState: Extract<SessionState, { status: "signed-in" }> | null = null;
  /** True until the first adopt/clear/restore resolves the initial state. */
  #restorePending = true;

  constructor(options: SessionManagerOptions = {}) {
    this.#refreshEndpoint = options.refreshEndpoint ?? "/api/auth/refresh";
    this.#logoutEndpoint = options.logoutEndpoint ?? "/api/auth/logout";
    this.#refreshLockName = options.refreshLockName ?? REFRESH_LOCK;
    this.#refreshFn =
      options.refreshFn ?? (() => defaultRefresh(this.#refreshEndpoint));
    this.#logoutFn =
      options.logoutFn ?? (() => defaultLogout(this.#logoutEndpoint));
    this.#now = options.now ?? (() => Date.now());
    this.#locks = options.locks === undefined ? defaultLocks() : options.locks;
    const factory =
      options.channelFactory === undefined
        ? defaultChannelFactory
        : options.channelFactory;
    this.#channel = factory
      ? factory(options.channelName ?? SESSION_CHANNEL)
      : null;
    this.#channel?.addEventListener("message", (event) => {
      this.#handleChannelMessage(event.data);
    });
  }

  getAccessToken(): string | null {
    if (!this.#accessToken || this.#expiresAt === null) {
      return null;
    }
    return this.#now() < this.#expiresAt ? this.#accessToken : null;
  }

  getState(): SessionState {
    if (this.getAccessToken()) {
      if (
        this.#signedInState &&
        this.#signedInState.expiresAt === this.#expiresAt
      ) {
        return this.#signedInState;
      }
      this.#signedInState = {
        status: "signed-in",
        expiresAt: this.#expiresAt ?? 0,
      };
      return this.#signedInState;
    }
    return this.#restorePending ? RESTORING_STATE : SIGNED_OUT_STATE;
  }

  subscribe(listener: (state: SessionState) => void): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  /** Stores a fresh access token in memory (login/refresh/switch results). */
  adoptTokens(
    tokens: SessionTokens,
    options: { broadcast?: boolean } = {},
  ): void {
    this.#accessToken = tokens.accessToken;
    this.#expiresAt = this.#now() + tokens.expiresIn * 1000;
    this.#restorePending = false;
    this.#signedInState = null;
    this.#notify();
    if (options.broadcast !== false) {
      this.#post({
        type: "tokens",
        accessToken: tokens.accessToken,
        expiresAt: this.#expiresAt,
      });
    }
  }

  clearSession(options: { broadcast?: boolean } = {}): void {
    const hadToken = this.#accessToken !== null;
    const wasRestoring = this.#restorePending;
    this.#accessToken = null;
    this.#expiresAt = null;
    this.#restorePending = false;
    this.#signedInState = null;
    if (hadToken || wasRestoring) {
      this.#notify();
    }
    if (options.broadcast !== false) {
      this.#post({ type: "sign-out" });
    }
  }

  /** Ends the session everywhere: backend logout best-effort, memory always cleared. */
  async signOut(): Promise<void> {
    try {
      await this.#logoutFn();
    } catch {
      // The cookie is cleared by the logout handler even on backend
      // failure; locally the token must be dropped either way.
    }
    this.clearSession();
  }

  /**
   * Refreshes the access token once for all concurrent callers. Cross-tab
   * callers serialize on the Web Lock when available and re-check the
   * in-memory token inside the lock, because another tab may have
   * refreshed and broadcast while this tab was waiting.
   */
  refreshAccessToken(): Promise<string | null> {
    if (this.#refreshInFlight) {
      return this.#refreshInFlight;
    }
    if (this.#sessionTransition) {
      return this.#sessionTransition.then(() => this.refreshAccessToken());
    }
    const run = this.#refreshWithLock();
    this.#refreshInFlight = run;
    void run.finally(() => {
      if (this.#refreshInFlight === run) {
        this.#refreshInFlight = null;
      }
    });
    return run;
  }

  /**
   * Runs a token-changing transition next to refreshes in the same session.
   *
   * Business switching rotates the refresh cookie as well as the access token.
   * Keeping the whole switch behind the same transition gate prevents an older refresh
   * response from arriving after the switch and replacing the cookie with the
   * previous business session. The Web Lock also serializes the transition
   * with refreshes in other tabs when the browser provides it.
   */
  withSessionLock<T>(operation: () => Promise<T>): Promise<T> {
    const previousTransition = this.#sessionTransition;
    const run = (async () => {
      if (previousTransition) {
        await previousTransition;
      }
      // A refresh that started before the transition must finish first. Any
      // refresh started after this assignment sees the transition and waits.
      if (this.#refreshInFlight) {
        await this.#refreshInFlight;
      }
      if (!this.#locks) {
        return operation();
      }
      return this.#locks.request(
        this.#refreshLockName,
        { mode: "exclusive" },
        operation,
      );
    })();
    const transition = run.then(
      () => undefined,
      () => undefined,
    );
    this.#sessionTransition = transition;
    void transition.finally(() => {
      if (this.#sessionTransition === transition) {
        this.#sessionTransition = null;
      }
    });
    return run;
  }

  /** Returns a usable access token, refreshing first when missing/expired. */
  async ensureAccessToken(): Promise<string | null> {
    return this.getAccessToken() ?? this.refreshAccessToken();
  }

  /**
   * Restores the session on app start from the refresh cookie (plan 3.3):
   * runs the single-flight refresh at most once and resolves the initial
   * `restoring` state to signed-in (tokens adopted) or signed-out (no
   * cookie / refresh rejected). Concurrent and repeat callers share the
   * same attempt; a token adopted meanwhile (login in another tab,
   * broadcast) is kept. Callers: `SessionProvider` on mount.
   */
  restoreSession(): Promise<string | null> {
    const current = this.getAccessToken();
    if (current) {
      this.#restorePending = false;
      return Promise.resolve(current);
    }
    if (this.#restorePromise) {
      return this.#restorePromise;
    }
    const run = this.refreshAccessToken();
    this.#restorePromise = run;
    void run.finally(() => {
      if (this.#restorePromise === run) {
        this.#restorePromise = null;
        this.#restorePending = false;
      }
    });
    return run;
  }

  /**
   * Runs a request; on a 401 it refreshes once and replays exactly once
   * when the request is replay-safe (see `isReplayableRequest`). A second
   * 401 ends the session. Non-replayable mutations keep their original
   * 401 without a refresh or a replay.
   */
  async withSessionRetry<T>(
    request: () => Promise<T>,
    options: ReplayableRequestOptions = {},
  ): Promise<T> {
    try {
      return await request();
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401) {
        throw error;
      }
      if (!isReplayableRequest(options)) {
        throw error;
      }
      const token = await this.refreshAccessToken();
      if (!token) {
        throw error;
      }
      try {
        return await request();
      } catch (secondError) {
        if (secondError instanceof ApiError && secondError.status === 401) {
          this.clearSession();
        }
        throw secondError;
      }
    }
  }

  async #refreshWithLock(): Promise<string | null> {
    if (!this.#locks) {
      return this.#doRefresh();
    }
    return this.#locks.request(
      this.#refreshLockName,
      { mode: "exclusive" },
      async () => {
        const alreadyFresh = this.getAccessToken();
        if (alreadyFresh) {
          return alreadyFresh;
        }
        return this.#doRefresh();
      },
    );
  }

  async #doRefresh(): Promise<string | null> {
    const tokenAtStart = this.#accessToken;
    let tokens: SessionTokens | null = null;
    try {
      tokens = await this.#refreshFn();
    } catch {
      tokens = null;
    }
    if (!tokens?.accessToken) {
      // A login or cross-tab broadcast that landed while this refresh was
      // in flight must not be wiped by its failure.
      const adoptedMeanwhile = this.getAccessToken();
      if (adoptedMeanwhile && adoptedMeanwhile !== tokenAtStart) {
        return adoptedMeanwhile;
      }
      this.clearSession();
      return null;
    }
    // A login or business switch can adopt a newer token while this refresh
    // was in flight. Do not let the older refresh response roll the session
    // back to the previous business.
    const adoptedMeanwhile = this.getAccessToken();
    if (adoptedMeanwhile && adoptedMeanwhile !== tokenAtStart) {
      return adoptedMeanwhile;
    }
    this.adoptTokens(tokens);
    return tokens.accessToken;
  }

  #handleChannelMessage(data: unknown): void {
    const message = data as ChannelMessage | null;
    if (!message || typeof message !== "object") {
      return;
    }
    if (message.type === "tokens") {
      if (
        typeof message.accessToken !== "string" ||
        typeof message.expiresAt !== "number"
      ) {
        return;
      }
      this.#accessToken = message.accessToken;
      this.#expiresAt = message.expiresAt;
      this.#restorePending = false;
      this.#signedInState = null;
      this.#notify();
    } else if (message.type === "sign-out") {
      this.clearSession({ broadcast: false });
    }
  }

  #post(message: ChannelMessage): void {
    try {
      this.#channel?.postMessage(message);
    } catch {
      // A broken channel must not break the session in this tab.
    }
  }

  #notify(): void {
    const state = this.getState();
    for (const listener of this.#listeners) {
      listener(state);
    }
  }
}

/** The app-wide user session used by POS hooks; memory only, one per tab. */
export const session = new SessionManager();

/*
 * Admin session (item 9.1). Every differentiator is explicit here: admin
 * handlers own a separate httpOnly cookie, the lock and channel names are
 * distinct so cross-tab messages cannot leak tokens between surfaces, and
 * the manager never shares an instance with the user session. An admin
 * token is only ever sent to `/v1/admin/*` by admin hooks.
 */
export const adminSession = new SessionManager({
  refreshEndpoint: "/api/admin/auth/refresh",
  logoutEndpoint: "/api/admin/auth/logout",
  channelName: ADMIN_SESSION_CHANNEL,
  refreshLockName: ADMIN_REFRESH_LOCK,
});

/**
 * Builds an API client whose Authorization header comes from the session
 * manager. Callers wrap mutating calls in `manager.withSessionRetry` with
 * the same options they passed to the client (method, idempotency key,
 * If-Match) so the replay rule matches the request actually sent.
 */
export function createAuthenticatedClient(
  manager: SessionManager,
  options: Omit<ApiClientOptions, "getAccessToken"> = {},
): ApiClient {
  return createApiClient({
    ...options,
    getAccessToken: () => manager.getAccessToken(),
  });
}
