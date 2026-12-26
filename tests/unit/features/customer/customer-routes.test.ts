/* The customer cookie is separate and its tokens carry no session id. */
import { describe, expect, it } from "vitest";
import {
  CUSTOMER_COOKIE_SETTINGS,
  stripRefreshToken,
  USER_COOKIE_SETTINGS,
} from "@/lib/auth/route-helpers";

describe("customer cookie", () => {
  it("has its own name and path", () => {
    expect(CUSTOMER_COOKIE_SETTINGS.name).not.toBe(USER_COOKIE_SETTINGS.name);
    expect(CUSTOMER_COOKIE_SETTINGS.path).toBe("/api/customer/auth");
  });

  it("never returns the refresh token", () => {
    const stripped = stripRefreshToken(
      { accessToken: "a", refreshToken: "r", expiresIn: 60 },
      true,
    );
    expect(stripped?.body).not.toHaveProperty("refreshToken");
    expect(
      stripRefreshToken({
        accessToken: "a",
        refreshToken: "r",
        expiresIn: 60,
      }),
    ).toBeNull();
  });
});
