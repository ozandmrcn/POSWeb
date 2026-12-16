/*
 * Verifies decision D4 at the proxy boundary: explicit prefix, saved cookie,
 * Accept-Language, Vercel country hint and finally English. next-intl owns the
 * first three priorities; this test guards the wrapper that supplies the last
 * two without duplicating library behaviour.
 */
import { NextRequest } from "next/server";
import { describe, expect, test } from "vitest";
import {
  COUNTRY_HEADER,
  defaultLocaleForCountry,
} from "@/i18n/locale-detection";
import { routing } from "@/i18n/routing";
import { paymentReturnLocale } from "@/i18n/payment-return-locale";
import proxy from "@/proxy";

const origin = "http://localhost:3001";

type ProxyResult = {
  location: string | null;
  setCookie: string | null;
  status: number;
};

function requestLocale(
  path: string,
  headers: Record<string, string> = {},
): ProxyResult {
  const response = proxy(new NextRequest(new URL(path, origin), { headers }));

  return {
    location: response.headers.get("location"),
    setCookie: response.headers.get("set-cookie"),
    status: response.status,
  };
}

describe("routing configuration", () => {
  test("supports only English and Turkish with visible prefixes", () => {
    expect([...routing.locales]).toEqual(["en", "tr"]);
    expect(routing.defaultLocale).toBe("en");
    expect(routing.localePrefix).toBe("always");
    expect(routing.localeCookie).toMatchObject({ name: "NEXT_LOCALE" });
  });
});

describe("defaultLocaleForCountry", () => {
  test("uses Turkish only for a TR country hint", () => {
    expect(defaultLocaleForCountry("TR")).toBe("tr");
    expect(defaultLocaleForCountry(" tr ")).toBe("tr");
  });

  test("falls back to English for other or missing hints", () => {
    expect(defaultLocaleForCountry("US")).toBe("en");
    expect(defaultLocaleForCountry(null)).toBe("en");
    expect(defaultLocaleForCountry(undefined)).toBe("en");
  });
});

describe("locale proxy", () => {
  test("keeps the saved Turkish locale on a payment callback", () => {
    const result = requestLocale("/en/payment?status=success", {
      Cookie: "NEXT_LOCALE=tr",
    });
    expect(result.location).toBe(`${origin}/tr/payment?status=success`);
  });

  test("prefers the payment locale over a stale locale cookie", () => {
    const result = requestLocale("/en/payment?status=success", {
      Cookie: "NEXT_LOCALE=en; PAYMENT_LOCALE=tr",
    });
    expect(result.location).toBe(`${origin}/tr/payment?status=success`);
  });

  test("does not rewrite an unknown payment status", () => {
    expect(
      paymentReturnLocale({
        pathLocale: "en",
        cookieLocale: "tr",
        status: "active",
      }),
    ).toBeNull();
  });

  test("redirects to English when no locale hint is present", () => {
    expect(requestLocale("/").location).toBe(`${origin}/en`);
  });

  test("uses the country hint after Accept-Language has no match", () => {
    const result = requestLocale("/", { [COUNTRY_HEADER]: "TR" });
    expect(result.location).toBe(`${origin}/tr`);
  });

  test("lets Accept-Language beat the country hint", () => {
    expect(
      requestLocale("/", {
        "accept-language": "en-US,en;q=0.9",
        [COUNTRY_HEADER]: "TR",
      }).location,
    ).toBe(`${origin}/en`);

    expect(
      requestLocale("/", {
        "accept-language": "tr-TR,tr;q=0.9",
        [COUNTRY_HEADER]: "US",
      }).location,
    ).toBe(`${origin}/tr`);
  });

  test("lets the saved cookie beat both other hints", () => {
    expect(
      requestLocale("/", {
        cookie: "NEXT_LOCALE=en",
        "accept-language": "tr-TR,tr;q=0.9",
        [COUNTRY_HEADER]: "TR",
      }).location,
    ).toBe(`${origin}/en`);
  });

  test("lets an explicit prefix win and remembers a manual switch", () => {
    const result = requestLocale("/tr", { cookie: "NEXT_LOCALE=en" });
    expect(result.location).toBeNull();
    expect(result.status).toBe(200);
    expect(result.setCookie).toContain("NEXT_LOCALE=tr");
  });
});
