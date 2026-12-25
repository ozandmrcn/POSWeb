// @vitest-environment jsdom
/*
 * Invite share card: one-tap copy of the code and the link, and a QR code that a
 * reader decodes back to the invite link.
 */
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import enMessages from "../../../../messages/en.json";
import trMessages from "../../../../messages/tr.json";
import { InviteShareCard } from "@/features/staff/components/invite-share-card";

const copy = vi.hoisted(() => vi.fn());
const written = vi.hoisted(() => vi.fn());

vi.mock("@/lib/copy-to-clipboard", () => ({ copyTextToClipboard: copy }));
vi.mock("@zxing/browser", async (importOriginal) => {
  const original = await importOriginal<typeof import("@zxing/browser")>();
  return {
    ...original,
    BrowserQRCodeSvgWriter: class extends original.BrowserQRCodeSvgWriter {
      override write(contents: string, width: number, height: number) {
        written(contents);
        return super.write(contents, width, height);
      }
    },
  };
});

const CODE = "Abc_123-defghijklmnopqrs";
const LINK = `${window.location.origin}/invite-redeem#code=${CODE}`;

function renderCard(locale: "en" | "tr" = "en") {
  return render(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === "en" ? enMessages : trMessages}
    >
      <InviteShareCard
        invite={{
          id: "invite-1",
          code: CODE,
          role: "WAITER",
          customRoleId: null,
          customRoleName: null,
          expiresAt: "2026-01-02T10:00:00.000Z",
        }}
      />
    </NextIntlClientProvider>,
  );
}

beforeEach(() => {
  copy.mockReset().mockResolvedValue(undefined);
  written.mockReset();
});
afterEach(cleanup);

describe("InviteShareCard", () => {
  it("copies only the code with one tap and confirms it", async () => {
    renderCard();
    fireEvent.click(screen.getByRole("button", { name: "Copy code" }));
    expect(await screen.findByRole("button", { name: "Copied" })).toBeTruthy();
    expect(copy).toHaveBeenCalledExactlyOnceWith(CODE);
  });

  it("copies the invite link", async () => {
    renderCard();
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    await screen.findByRole("button", { name: "Copied" });
    expect(copy).toHaveBeenCalledExactlyOnceWith(LINK);
  });

  it("says when copying failed and never claims success", async () => {
    copy.mockRejectedValue(new Error("blocked"));
    renderCard();
    fireEvent.click(screen.getByRole("button", { name: "Copy code" }));
    expect(await screen.findByText(/Could not copy/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Copied" })).toBeNull();
  });

  it("draws the QR code of the invite link (tr)", async () => {
    renderCard("tr");
    expect(screen.getByText("Garson daveti hazır")).toBeTruthy();
    expect(screen.getByText("veya QR gösterin")).toBeTruthy();
    const qr = screen.getByRole("img", { name: "Davet bağlantısının QR kodu" });
    await waitFor(() =>
      expect(qr.querySelectorAll("svg rect").length).toBeGreaterThan(100),
    );
    expect(written).toHaveBeenCalledWith(LINK);
  });
});
