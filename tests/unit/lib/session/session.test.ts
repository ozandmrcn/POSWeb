// @vitest-environment jsdom
/*
 * Session manager tests (Web PLAN 3.2). Cross-tab behavior is exercised
 * with a fake Web Lock and a fake BroadcastChannel bus shared by two
 * managers, which proves the lock calls and the token sharing message
 * flow without needing two real browser tabs.
 */
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import {
  SessionManager,
  isReplayableRequest,
  type SessionChannelLike,
  type SessionLocksLike,
  type SessionState,
} from "@/lib/session/session";

class FakeBroadcastChannel implements SessionChannelLike {
  static instances = new Set<FakeBroadcastChannel>();
  readonly #listeners = new Set<(event: { data: unknown }) => void>();

  constructor(readonly name: string) {
    FakeBroadcastChannel.instances.add(this);
  }

  postMessage(message: unknown): void {
    for (const peer of FakeBroadcastChannel.instances) {
      if (peer === this) continue;
      queueMicrotask(() => {
        for (const listener of peer.#listeners) {
          listener({ data: message });
        }
      });
    }
  }

  addEventListener(
    _type: "message",
    listener: (event: { data: unknown }) => void,
  ): void {
    this.#listeners.add(listener);
  }

  removeEventListener(
    _type: "message",
    listener: (event: { data: unknown }) => void,
  ): void {
    this.#listeners.delete(listener);
  }

  close(): void {
    FakeBroadcastChannel.instances.delete(this);
  }
}

class FakeLocks implements SessionLocksLike {
  calls: Array<{ name: string; mode: string }> = [];

  async request<T>(
    name: string,
    options: { mode: "exclusive" },
    callback: () => Promise<T>,
  ): Promise<T> {
    this.calls.push({ name, mode: options.mode });
    return callback();
  }
}

function token(accessToken = "access-1", expiresIn = 900) {
  return { accessToken, expiresIn };
}

function unauthorized(): ApiError {
  return new ApiError({
    status: 401,
    code: "AUTHENTICATION_REQUIRED",
    message: "Authentication is required.",
  });
}

describe("SessionManager in-memory tokens", () => {
  it("adopts tokens in memory only and reports expiry on read", () => {
    let now = 1_000_000;
    const manager = new SessionManager({
      now: () => now,
      locks: null,
      channelFactory: null,
      refreshFn: async () => null,
    });

    manager.adoptTokens(token("access-1", 60));

    expect(manager.getAccessToken()).toBe("access-1");
    expect(manager.getState()).toEqual({
      status: "signed-in",
      expiresAt: 1_000_000 + 60_000,
    });

    now += 61_000;
    expect(manager.getAccessToken()).toBeNull();
    expect(manager.getState()).toEqual({ status: "signed-out" });
  });

  it("notifies subscribers and stops after unsubscribe", () => {
    const manager = new SessionManager({
      locks: null,
      channelFactory: null,
      refreshFn: async () => null,
    });
    const seen: SessionState[] = [];
    const unsubscribe = manager.subscribe((state) => seen.push(state));

    manager.adoptTokens(token());
    unsubscribe();
    manager.clearSession();

    expect(seen).toEqual([expect.objectContaining({ status: "signed-in" })]);
  });
});

describe("single-flight refresh", () => {
  it("serializes business transitions behind an in-flight refresh", async () => {
    let releaseRefresh!: () => void;
    const refreshDone = new Promise<void>((resolve) => {
      releaseRefresh = resolve;
    });
    const events: string[] = [];
    const manager = new SessionManager({
      locks: null,
      channelFactory: null,
      refreshFn: async () => {
        events.push("refresh-start");
        await refreshDone;
        events.push("refresh-end");
        return token("refreshed-access");
      },
    });

    const refresh = manager.refreshAccessToken();
    const transition = manager.withSessionLock(async () => {
      events.push("switch");
      return "switched";
    });

    await Promise.resolve();
    expect(events).toEqual(["refresh-start"]);
    releaseRefresh();

    await expect(refresh).resolves.toBe("refreshed-access");
    await expect(transition).resolves.toBe("switched");
    expect(events).toEqual(["refresh-start", "refresh-end", "switch"]);
  });

  it("runs exactly one refresh for concurrent callers", async () => {
    let refreshCalls = 0;
    const manager = new SessionManager({
      locks: null,
      channelFactory: null,
      refreshFn: async () => {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 20));
        return token("fresh-access");
      },
    });

    const results = await Promise.all([
      manager.refreshAccessToken(),
      manager.refreshAccessToken(),
      manager.refreshAccessToken(),
      manager.refreshAccessToken(),
      manager.refreshAccessToken(),
    ]);

    expect(refreshCalls).toBe(1);
    expect(new Set(results)).toEqual(new Set(["fresh-access"]));
    expect(manager.getAccessToken()).toBe("fresh-access");
  });

  it("clears the session when refresh fails", async () => {
    const manager = new SessionManager({
      locks: null,
      channelFactory: null,
      refreshFn: async () => null,
    });
    manager.adoptTokens(token());

    await expect(manager.refreshAccessToken()).resolves.toBeNull();

    expect(manager.getAccessToken()).toBeNull();
    expect(manager.getState().status).toBe("signed-out");
  });
});

describe("retry-once rules", () => {
  it("classifies replayable requests", () => {
    expect(isReplayableRequest({ method: "GET" })).toBe(true);
    expect(isReplayableRequest({ method: "HEAD" })).toBe(true);
    expect(isReplayableRequest({ method: "POST" })).toBe(false);
    expect(
      isReplayableRequest({ method: "POST", idempotencyKey: "key-1" }),
    ).toBe(true);
    expect(isReplayableRequest({ method: "PATCH", ifMatch: 3 })).toBe(true);
  });

  it("refreshes once and replays a GET after a 401", async () => {
    const refreshFn = vi.fn(async () => token("fresh-access"));
    const manager = new SessionManager({
      locks: null,
      channelFactory: null,
      refreshFn,
    });
    let attempts = 0;

    const result = await manager.withSessionRetry(async () => {
      attempts += 1;
      if (attempts === 1) throw unauthorized();
      return "ok";
    });

    expect(result).toBe("ok");
    expect(attempts).toBe(2);
    expect(refreshFn).toHaveBeenCalledTimes(1);
  });

  it("does not refresh or replay a plain mutation after a 401", async () => {
    const refreshFn = vi.fn(async () => token("fresh-access"));
    const manager = new SessionManager({
      locks: null,
      channelFactory: null,
      refreshFn,
    });
    let attempts = 0;

    await expect(
      manager.withSessionRetry(
        async () => {
          attempts += 1;
          throw unauthorized();
        },
        { method: "POST" },
      ),
    ).rejects.toBeInstanceOf(ApiError);

    expect(attempts).toBe(1);
    expect(refreshFn).not.toHaveBeenCalled();
  });

  it("replays a mutation carrying an Idempotency-Key once after refresh", async () => {
    const refreshFn = vi.fn(async () => token("fresh-access"));
    const manager = new SessionManager({
      locks: null,
      channelFactory: null,
      refreshFn,
    });
    let attempts = 0;

    const result = await manager.withSessionRetry(
      async () => {
        attempts += 1;
        if (attempts === 1) throw unauthorized();
        return "closed";
      },
      { method: "POST", idempotencyKey: "intent-key-1" },
    );

    expect(result).toBe("closed");
    expect(attempts).toBe(2);
    expect(refreshFn).toHaveBeenCalledTimes(1);
  });

  it("ends the session when the replayed request is still 401", async () => {
    const manager = new SessionManager({
      locks: null,
      channelFactory: null,
      refreshFn: async () => token("fresh-access"),
    });
    manager.adoptTokens(token("stale-access"));

    await expect(
      manager.withSessionRetry(async () => {
        throw unauthorized();
      }),
    ).rejects.toBeInstanceOf(ApiError);

    expect(manager.getState().status).toBe("signed-out");
  });
});

describe("cross-tab coordination", () => {
  it("shares the refreshed token over BroadcastChannel", async () => {
    FakeBroadcastChannel.instances.clear();
    const locks = new FakeLocks();
    const tabA = new SessionManager({
      locks,
      channelFactory: (name) => new FakeBroadcastChannel(name),
      refreshFn: async () => token("tab-a-access"),
    });
    const tabBRefresh = vi.fn(async () => token("tab-b-access"));
    const tabB = new SessionManager({
      locks,
      channelFactory: (name) => new FakeBroadcastChannel(name),
      refreshFn: tabBRefresh,
    });

    await tabA.refreshAccessToken();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(locks.calls.length).toBeGreaterThan(0);
    expect(locks.calls[0]?.mode).toBe("exclusive");
    expect(tabB.getAccessToken()).toBe("tab-a-access");
    FakeBroadcastChannel.instances.clear();
  });

  it("reuses a broadcast token inside the lock without refreshing again", async () => {
    FakeBroadcastChannel.instances.clear();
    const locks = new FakeLocks();
    const tabA = new SessionManager({
      locks,
      channelFactory: (name) => new FakeBroadcastChannel(name),
      refreshFn: async () => token("shared-access"),
    });
    const tabBRefresh = vi.fn(async () => token("tab-b-access"));
    const tabB = new SessionManager({
      locks,
      channelFactory: (name) => new FakeBroadcastChannel(name),
      refreshFn: tabBRefresh,
    });

    await tabA.refreshAccessToken();
    await new Promise((resolve) => setTimeout(resolve, 0));
    const result = await tabB.refreshAccessToken();

    expect(result).toBe("shared-access");
    expect(tabBRefresh).not.toHaveBeenCalled();
    expect(locks.calls.length).toBeGreaterThanOrEqual(2);
    FakeBroadcastChannel.instances.clear();
  });

  it("propagates sign-out to the other tab", async () => {
    FakeBroadcastChannel.instances.clear();
    const tabA = new SessionManager({
      channelFactory: (name) => new FakeBroadcastChannel(name),
      refreshFn: async () => null,
      logoutFn: async () => undefined,
    });
    const tabB = new SessionManager({
      channelFactory: (name) => new FakeBroadcastChannel(name),
      refreshFn: async () => null,
    });
    tabA.adoptTokens(token("shared-access"));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(tabB.getAccessToken()).toBe("shared-access");

    await tabA.signOut();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(tabB.getAccessToken()).toBeNull();
    FakeBroadcastChannel.instances.clear();
  });
});

describe("restore on load (plan 3.3)", () => {
  it("starts in restoring state with a stable snapshot identity", () => {
    const manager = new SessionManager({
      locks: null,
      channelFactory: null,
      refreshFn: async () => null,
    });

    expect(manager.getState()).toEqual({ status: "restoring" });
    // useSyncExternalStore loops on fresh snapshots; identity must hold.
    expect(manager.getState()).toBe(manager.getState());
  });

  it("restores tokens from one refresh for all concurrent callers", async () => {
    let refreshCalls = 0;
    const manager = new SessionManager({
      locks: null,
      channelFactory: null,
      refreshFn: async () => {
        refreshCalls += 1;
        return token("restored-access");
      },
    });

    const results = await Promise.all([
      manager.restoreSession(),
      manager.restoreSession(),
      manager.restoreSession(),
    ]);

    expect(results).toEqual([
      "restored-access",
      "restored-access",
      "restored-access",
    ]);
    expect(refreshCalls).toBe(1);
    expect(manager.getState().status).toBe("signed-in");

    // A repeat restore after success must not refresh again.
    await manager.restoreSession();
    expect(refreshCalls).toBe(1);
  });

  it("resolves to signed-out and notifies when restore finds no session", async () => {
    const manager = new SessionManager({
      locks: null,
      channelFactory: null,
      refreshFn: async () => null,
    });
    const seen: string[] = [];
    manager.subscribe((state) => seen.push(state.status));

    await expect(manager.restoreSession()).resolves.toBeNull();

    expect(manager.getState()).toEqual({ status: "signed-out" });
    expect(seen).toEqual(["signed-out"]);
  });

  it("keeps a token adopted while the restore refresh was in flight", async () => {
    let finishRefresh: (value: unknown) => void = () => undefined;
    const manager = new SessionManager({
      locks: null,
      channelFactory: null,
      refreshFn: () =>
        new Promise((resolve) => {
          finishRefresh = resolve;
        }) as never,
    });

    const restoring = manager.restoreSession();
    manager.adoptTokens(token("login-access"));
    finishRefresh(null);
    await restoring;

    expect(manager.getAccessToken()).toBe("login-access");
    expect(manager.getState().status).toBe("signed-in");
  });

  it("does not roll back a business switch when an old refresh resolves later", async () => {
    let finishRefresh: (value: unknown) => void = () => undefined;
    const manager = new SessionManager({
      locks: null,
      channelFactory: null,
      refreshFn: () =>
        new Promise((resolve) => {
          finishRefresh = resolve;
        }) as never,
    });

    const restoring = manager.restoreSession();
    manager.adoptTokens(token("casss-access"));
    finishRefresh(token("deneme-access"));

    await expect(restoring).resolves.toBe("casss-access");
    expect(manager.getAccessToken()).toBe("casss-access");
  });
});

describe("sign-out", () => {
  it("clears memory even when the logout call fails", async () => {
    const manager = new SessionManager({
      locks: null,
      channelFactory: null,
      refreshFn: async () => null,
      logoutFn: async () => {
        throw new Error("network down");
      },
    });
    manager.adoptTokens(token());

    await manager.signOut();

    expect(manager.getAccessToken()).toBeNull();
    expect(manager.getState().status).toBe("signed-out");
  });
});
