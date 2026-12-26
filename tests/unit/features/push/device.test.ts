// @vitest-environment jsdom
/*
 * This browser as a push device: key bytes, the answers of the switch and
 * removing the device at sign-out. The HTTP client and the browser push APIs
 * are replaced; the permission is never asked before the server is ready.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const client = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  request: vi.fn(),
}));

vi.mock("@/lib/session/session", () => ({
  session: { withSessionRetry: (run: () => unknown) => run() },
  createAuthenticatedClient: () => client,
}));

import {
  decodeKey,
  disablePush,
  enablePush,
  pushSupported,
} from "@/features/push/device";

const requestPermission = vi.fn();

beforeEach(() => {
  vi.stubGlobal("Notification", { requestPermission, permission: "default" });
  window.localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("push device", () => {
  it("decodes a base64url key", () => {
    expect([...decodeKey("AQID-_8")]).toEqual([1, 2, 3, 251, 255]);
  });

  it("is unsupported without a service worker and PushManager", () => {
    expect(pushSupported()).toBe(false);
  });

  it("does not ask for permission when the server has no web push", async () => {
    client.get.mockResolvedValue({ kinds: [], vapidPublicKey: null });
    await expect(enablePush("tr")).resolves.toBe("unavailable");
    expect(requestPermission).not.toHaveBeenCalled();
  });

  it("reports a refused permission and registers nothing", async () => {
    client.get.mockResolvedValue({ kinds: ["WEB"], vapidPublicKey: "AQID" });
    requestPermission.mockResolvedValue("denied");
    await expect(enablePush("tr")).resolves.toBe("denied");
    expect(client.post).not.toHaveBeenCalled();
  });

  it("removes the registered device once", async () => {
    client.request.mockResolvedValue(undefined);
    window.localStorage.setItem("pos-push-device", "d1");
    await disablePush();
    await disablePush();
    expect(client.request).toHaveBeenCalledTimes(1);
    expect(client.request).toHaveBeenCalledWith({
      method: "DELETE",
      path: "/v1/push/devices/d1",
    });
  });
});
