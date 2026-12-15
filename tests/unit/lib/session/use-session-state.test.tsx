// @vitest-environment jsdom
/*
 * React binding tests for the session store (owner decision D11, plan
 * 3.3). `useSessionState` must track the manager lifecycle — restoring,
 * signed-in, signed-out — through `useSyncExternalStore` without a
 * snapshot-identity loop, and must follow adopt/clear transitions made
 * outside React (login hook, cross-tab messages).
 */
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SessionManager } from "@/lib/session/session";
import { useSessionState } from "@/lib/session/use-session-state";

function makeManager() {
  return new SessionManager({
    locks: null,
    channelFactory: null,
    refreshFn: async () => null,
  });
}

describe("useSessionState", () => {
  it("reports restoring, then signed-in, then signed-out", () => {
    const manager = makeManager();
    const { result, rerender } = renderHook(() => useSessionState(manager));

    expect(result.current).toEqual({ status: "restoring" });

    act(() => {
      manager.adoptTokens({ accessToken: "access-1", expiresIn: 900 });
    });
    rerender();
    expect(result.current.status).toBe("signed-in");

    act(() => {
      manager.clearSession({ broadcast: false });
    });
    rerender();
    expect(result.current).toEqual({ status: "signed-out" });
  });

  it("keeps a stable snapshot reference between renders", () => {
    const manager = makeManager();
    const { result, rerender } = renderHook(() => useSessionState(manager));

    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
  });
});
