/* The server's VAPID key is base64url; the browser wants bytes. */
import { describe, expect, it } from "vitest";
import { decodeKey, pushSupported } from "@/features/push/device";

describe("push device", () => {
  it("decodes a base64url key", () => {
    expect([...decodeKey("AQID-_8")]).toEqual([1, 2, 3, 251, 255]);
  });

  it("is unsupported outside a browser", () => {
    expect(pushSupported()).toBe(false);
  });
});
