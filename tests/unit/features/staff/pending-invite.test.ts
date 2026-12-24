// @vitest-environment jsdom
/*
 * Invite links: the code travels in the fragment (never in a request), pasted
 * and scanned values are parsed strictly, and declining removes every trace.
 */
import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  buildInviteUrl,
  clearPendingInvite,
  parseInvite,
  setPendingInvite,
  usePendingInvite,
} from "@/features/staff/pending-invite";

const CODE = "Abc_123-defghijklmnopqrs";

afterEach(() => {
  act(() => clearPendingInvite());
  window.history.replaceState(null, "", "/");
});

describe("invite link", () => {
  it("keeps the code out of the path and the query", () => {
    const url = new URL(buildInviteUrl("https://cafe.example", CODE));
    expect(url.pathname).toBe("/invite-redeem");
    expect(url.search).toBe("");
    expect(url.hash).toBe(`#code=${CODE}`);
  });

  it("reads a bare code, a link and a localized link", () => {
    expect(parseInvite(`  ${CODE}\n`)).toBe(CODE);
    expect(parseInvite(buildInviteUrl("https://cafe.example", CODE))).toBe(
      CODE,
    );
    expect(
      parseInvite(`https://cafe.example/tr/invite-redeem#code=${CODE}`),
    ).toBe(CODE);
  });

  it.each([
    "",
    "short",
    "https://cafe.example/qr-menu/1",
    `https://cafe.example/other#code=${CODE}`,
    "https://cafe.example/invite-redeem#code=short",
    "has spaces in the middle of it",
  ])("rejects %j", (text) => {
    expect(parseInvite(text)).toBeNull();
  });
});

describe("usePendingInvite", () => {
  it("keeps the invite when in-app navigation drops the fragment", () => {
    window.history.replaceState(null, "", `/tr/invite-redeem#code=${CODE}`);
    const first = renderHook(() => usePendingInvite());
    expect(first.result.current).toBe(CODE);
    first.unmount();

    window.history.replaceState(null, "", "/en/invite-redeem");
    const second = renderHook(() => usePendingInvite());
    expect(second.result.current).toBe(CODE);
  });

  it("forgets the invite and cleans the address when it is cleared", () => {
    window.history.replaceState(null, "", `/tr/invite-redeem#code=${CODE}`);
    const { result } = renderHook(() => usePendingInvite());
    act(() => clearPendingInvite());
    expect(result.current).toBeNull();
    expect(window.location.hash).toBe("");
  });

  it("shows a code that was typed or scanned on the page", () => {
    const { result } = renderHook(() => usePendingInvite());
    expect(result.current).toBeNull();
    act(() => setPendingInvite(CODE));
    expect(result.current).toBe(CODE);
  });
});
