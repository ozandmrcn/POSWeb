/*
 * Tests for the QueryClient factory, the plan key factory and the
 * reference plans queryFn (Web PLAN 3.1). Render-based hook tests would
 * need a DOM renderer that is not installed; they stay "needs approval".
 * The queryFn, keys and client defaults are the logic the hook delegates
 * to, so they are tested here without rendering React.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient } from "@/lib/api/client";
import { createQueryClient } from "@/lib/query/create-query-client";
import { SessionManager } from "@/lib/session/session";
import { planKeys } from "@/features/billing/keys";
import { cancelSubscriptionMutationOptions } from "@/features/billing/hooks/use-cancel-subscription";
import { startSubscriptionMutationOptions } from "@/features/billing/hooks/use-start-subscription";
import { plansQueryOptions } from "@/features/billing/hooks/use-plans";
import { ownedBusinessQueryOptions } from "@/features/businesses/hooks/use-owned-business";
import { createCheckoutSchema } from "@/features/billing/schemas";
import { parsePaymentReturnStatus } from "@/features/billing/payment-return";
import { server } from "../../api/server";

beforeAll(() => {
  server.listen();
});

afterEach(() => {
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});

describe("createQueryClient", () => {
  it("creates a distinct client per call with mutations not auto-retried", () => {
    const first = createQueryClient();
    const second = createQueryClient();

    expect(first).not.toBe(second);
    expect(first.getDefaultOptions().mutations?.retry).toBe(false);
    expect(first.getDefaultOptions().queries?.staleTime).toBe(30_000);
  });
});

describe("planKeys", () => {
  it("always includes the business slot in the list key", () => {
    expect(planKeys.list("business-1")).toEqual([
      "business",
      "business-1",
      "billing",
      "plans",
      "list",
    ]);
    expect(planKeys.list(null)).toEqual([
      "business",
      null,
      "billing",
      "plans",
      "list",
    ]);
  });
});

describe("plansQueryOptions", () => {
  it("uses the factory key and fetches plans through MSW", async () => {
    const client = createApiClient({ baseUrl: "http://localhost:3000" });
    const options = plansQueryOptions(client, "business-1");

    expect(options.queryKey).toEqual(planKeys.list("business-1"));

    expect(options.queryFn).toBeDefined();
    const result = await options.queryFn!({ signal: undefined } as never);
    expect(result.data[0]?.code).toBe("cafe-monthly");
    expect(result.meta.hasMore).toBe(false);
  });
});

describe("owned business detail", () => {
  it("reads backend-owned access and payment state", async () => {
    const manager = new SessionManager({
      locks: null,
      channelFactory: null,
      refreshFn: async () => null,
      logoutFn: async () => undefined,
    });
    manager.adoptTokens({ accessToken: "access-1", expiresIn: 900 });
    const client = createApiClient({
      baseUrl: "http://localhost:3000",
      getAccessToken: () => manager.getAccessToken(),
    });
    const options = ownedBusinessQueryOptions({
      targetBusinessId: "business-3",
      businessId: "business-3",
      client,
      manager,
    });

    const result = await options.queryFn!({ signal: undefined } as never);

    expect(result).toMatchObject({
      businessId: "business-3",
      status: "ACTIVE",
      accessLevel: "FULL",
      accessEndsAt: "2027-01-15T10:30:00.000Z",
    });
  });
});

describe("checkout schema", () => {
  const checkoutSchema = createCheckoutSchema({
    required: "Required",
    invalid: "Invalid",
  });

  it("accepts provider initialization fields without card data", () => {
    const result = checkoutSchema.safeParse({
      name: "Ayse",
      surname: "Yilmaz",
      email: "owner@cafe.example",
      gsmNumber: "+905554445555",
      identityNumber: "12345678901",
      address: "Main Street 1",
      contactName: "Ayse Yilmaz",
      city: "Istanbul",
      country: "Turkey",
      zipCode: "34000",
    });

    expect(result.success).toBe(true);
  });

  it("rejects an identity value that is not exactly eleven digits", () => {
    const result = checkoutSchema.safeParse({
      name: "Ayse",
      surname: "Yilmaz",
      email: "owner@cafe.example",
      gsmNumber: "+905554445555",
      identityNumber: "123",
      address: "Main Street 1",
      contactName: "Ayse Yilmaz",
      city: "Istanbul",
      country: "Turkey",
      zipCode: "34000",
    });

    expect(result.success).toBe(false);
  });
});

describe("payment return status", () => {
  it("accepts only neutral provider callback values", () => {
    expect(parsePaymentReturnStatus("success")).toBe("success");
    expect(parsePaymentReturnStatus("failed")).toBe("failed");
    expect(parsePaymentReturnStatus("active")).toBeNull();
    expect(parsePaymentReturnStatus("1")).toBeNull();
    expect(parsePaymentReturnStatus(null)).toBeNull();
  });
});

describe("subscription mutation options", () => {
  it("starts hosted checkout with the caller's idempotency key", async () => {
    const manager = new SessionManager({
      locks: null,
      channelFactory: null,
      refreshFn: async () => null,
      logoutFn: async () => undefined,
    });
    manager.adoptTokens({ accessToken: "access-1", expiresIn: 900 });
    const options = startSubscriptionMutationOptions({
      manager,
      client: createApiClient({
        baseUrl: "http://localhost:3000",
        getAccessToken: () => manager.getAccessToken(),
      }),
      businessId: "business-1",
    });

    const result = await options.mutationFn!(
      {
        input: {
          planCode: "cafe-monthly",
          renewal: false,
          name: "Ayse",
          surname: "Yilmaz",
          email: "owner@example.test",
          gsmNumber: "+905554445555",
          identityNumber: "12345678901",
          billingAddress: {
            address: "Main Street 1",
            contactName: "Ayse Yilmaz",
            city: "Istanbul",
            country: "Turkey",
            zipCode: "34000",
          },
        },
        idempotencyKey: "checkout-intent-1",
      },
      {} as never,
    );

    expect(result).toMatchObject({
      id: "checkout-1",
      planCode: "cafe-monthly",
      checkoutFormContent: "<form id=iyzico></form>",
    });
  });

  it("cancels subscription and keeps the optional business id in the request body", async () => {
    const manager = new SessionManager({
      locks: null,
      channelFactory: null,
      refreshFn: async () => null,
      logoutFn: async () => undefined,
    });
    manager.adoptTokens({ accessToken: "access-1", expiresIn: 900 });
    const options = cancelSubscriptionMutationOptions({
      manager,
      client: createApiClient({
        baseUrl: "http://localhost:3000",
        getAccessToken: () => manager.getAccessToken(),
      }),
      businessId: "business-1",
    });

    await expect(
      options.mutationFn!({ businessId: "business-1" }, {} as never),
    ).resolves.toBeUndefined();
  });
});
