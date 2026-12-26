// @vitest-environment jsdom
/* Admin subscriptions workspace: choose a business, then read and act. */
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import tr from "../../../../messages/tr.json";
import { AdminSubscriptionsPageContent } from "@/features/admin/components/admin-subscriptions-page-content";
import { createQueryClient } from "@/lib/query/create-query-client";
import {
  createAuthenticatedClient,
  SessionManager,
} from "@/lib/session/session";
import { server } from "../../api/server";

beforeAll(() => server.listen());
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

it.each(["en", "tr"] as const)(
  "shows the chosen business's history in words (%s)",
  async (locale) => {
    const messages = locale === "en" ? en : tr;
    server.use(
      http.get("*/v1/admin/businesses", () =>
        HttpResponse.json({
          data: [
            {
              businessId: "biz-1",
              businessName: "Cafe Mavi",
              status: "ACTIVE",
              closedAt: null,
              members: [],
            },
          ],
          meta: { nextCursor: null, hasMore: false },
        }),
      ),
      http.get("*/v1/admin/businesses/biz-1/subscriptions", () =>
        HttpResponse.json({
          data: [
            {
              id: "sub-1",
              planCode: "manual",
              source: "MANUAL",
              status: "ACTIVE",
              currentPeriodEnd: "2027-01-01T10:00:00.000Z",
              createdAt: "2026-12-01T10:00:00.000Z",
            },
          ],
          meta: { nextCursor: null, hasMore: false },
        }),
      ),
    );
    const manager = new SessionManager({
      locks: null,
      channelFactory: null,
      refreshFn: async () => null,
    });
    manager.adoptTokens({ accessToken: "admin-token", expiresIn: 900 });

    render(
      <NextIntlClientProvider locale={locale} messages={messages}>
        <QueryClientProvider client={createQueryClient()}>
          <AdminSubscriptionsPageContent
            manager={manager}
            client={createAuthenticatedClient(manager)}
          />
        </QueryClientProvider>
      </NextIntlClientProvider>,
    );

    await screen.findByRole("option", { name: "Cafe Mavi" });
    fireEvent.change(
      screen.getByLabelText(messages.AdminSubscriptions.business),
      { target: { value: "biz-1" } },
    );

    const { detail } = messages.AdminBusinesses;
    expect(
      await screen.findByText(new RegExp(detail.sources.MANUAL + " ·")),
    ).toBeTruthy();
    expect(screen.queryByText(/MANUAL/)).toBeNull();
    expect(
      screen.getByRole("button", { name: detail.grantAction }),
    ).toBeTruthy();
  },
);
