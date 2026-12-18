import { describe, expect, it } from "vitest";
import { getPostLoginPath } from "@/features/auth/role-routing";

describe("post-login routing", () => {
  it("keeps claim-less accounts in the workspace setup", () => {
    expect(
      getPostLoginPath({
        activeBusinessId: null,
        userRole: null,
        membershipCount: 0,
      }),
    ).toBe("/signed-in");
  });

  it("shows the explicit chooser when multiple memberships exist", () => {
    expect(
      getPostLoginPath({
        activeBusinessId: "business-1",
        userRole: "OWNER",
        membershipCount: 2,
      }),
    ).toBe("/signed-in");
  });

  it("enters the POS only from backend-owned role context", () => {
    expect(
      getPostLoginPath({
        activeBusinessId: "business-1",
        userRole: "CASHIER",
        membershipCount: 1,
      }),
    ).toBe("/dashboard");
    expect(
      getPostLoginPath({
        activeBusinessId: "business-1",
        userRole: null,
        membershipCount: 1,
      }),
    ).toBe("/signed-in");
  });
});
