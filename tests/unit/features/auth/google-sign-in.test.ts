/* Which Google failures are silent, ask for the password or show a message. */
import { describe, expect, it } from "vitest";
import { googleFailure } from "@/features/auth/google/errors";
import { firebaseSettings } from "@/features/auth/google/firebase";
import { ApiError } from "@/lib/api/client";

const api = (status: number, code: string) =>
  Object.assign(Object.create(ApiError.prototype) as ApiError, {
    status,
    code,
  });

describe("google sign-in", () => {
  it("stays quiet when the popup is closed", () => {
    expect(googleFailure({ code: "auth/popup-closed-by-user" })).toEqual({
      kind: "silent",
    });
  });

  it("asks for the password of an existing account", () => {
    expect(googleFailure(api(409, "GOOGLE_LINK_REQUIRED"))).toEqual({
      kind: "link",
    });
  });

  it("explains a blocked popup, a refusal and a switched-off server", () => {
    expect(googleFailure({ code: "auth/popup-blocked" })).toMatchObject({
      key: "popupBlocked",
    });
    expect(googleFailure(api(401, "INVALID_CREDENTIALS"))).toMatchObject({
      key: "rejected",
    });
    expect(googleFailure(api(503, "FEATURE_DISABLED"))).toMatchObject({
      key: "unavailable",
    });
    expect(googleFailure(api(401, "OUTSIDE_WORKING_HOURS"))).toMatchObject({
      error: { key: "outsideWorkingHours" },
    });
  });

  it("is off until every Firebase setting exists", () => {
    expect(firebaseSettings()).toBeNull();
  });
});
