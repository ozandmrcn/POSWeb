// @vitest-environment jsdom
/*
 * Admin login form tests (Web PLAN 9.1). The form is rendered with
 * next-intl message files and a mocked admin login hook, so the
 * validation rules, the mutation call and the post-login navigation
 * are asserted without a backend.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { readFileSync } from "node:fs";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextIntlClientProvider } from "next-intl";
import { AdminLoginForm } from "@/features/admin/components/admin-login-form";
import { createQueryClient } from "@/lib/query/create-query-client";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));

vi.mock("@/i18n/navigation", async () => {
  const React = await import("react");
  return {
    useRouter: () => nav,
    Link: ({ href, children }: { href: string; children: ReactNode }) =>
      React.createElement("a", { href }, children),
  };
});

const adminLoginMock = vi.hoisted(() => ({
  mutateAsync: vi.fn(async () => ({})),
}));

vi.mock("@/features/admin/hooks/use-admin-login", () => ({
  useAdminLogin: () => ({
    isPending: false,
    mutateAsync: adminLoginMock.mutateAsync,
  }),
}));

const enMessages = JSON.parse(
  readFileSync("messages/en.json", "utf8"),
) as never;

function renderForm(node: ReactNode) {
  return render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <QueryClientProvider client={createQueryClient()}>
        {node}
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

async function fill(input: HTMLElement, value: string) {
  fireEvent.change(input, { target: { value } });
}

describe("AdminLoginForm validation", () => {
  it("shows translated validation messages for empty fields (en)", async () => {
    renderForm(<AdminLoginForm />);
    fireEvent.submit(
      screen.getByRole("button", { name: "Sign in" }).closest("form")!,
    );

    expect(
      await screen.findByText("Enter a valid email address."),
    ).toBeTruthy();
    expect(
      await screen.findByText("Password must be at least 8 characters."),
    ).toBeTruthy();
  });
});

describe("AdminLoginForm submit", () => {
  beforeEach(() => {
    nav.push.mockClear();
    adminLoginMock.mutateAsync.mockClear();
  });

  it("sends the entered credentials to the admin login hook and navigates to /admin", async () => {
    renderForm(<AdminLoginForm />);
    await fill(screen.getByLabelText("Email"), "admin@pos.example");
    await fill(screen.getByLabelText("Password"), "correct-password");
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() =>
      expect(adminLoginMock.mutateAsync).toHaveBeenCalledWith({
        email: "admin@pos.example",
        password: "correct-password",
      }),
    );
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/admin"));
  });
});

afterEach(() => {
  cleanup();
  nav.push.mockClear();
  adminLoginMock.mutateAsync.mockClear();
});
