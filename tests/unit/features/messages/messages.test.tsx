// @vitest-environment jsdom
/* Staff message hooks and the expected recipient count. */
import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import {
  useMessageRecipients,
  useSendMessage,
} from "@/features/messages/hooks/message-hooks";
import { countRecipients } from "@/features/messages/types";
import { createApiClient } from "@/lib/api/client";
import { createQueryClient } from "@/lib/query/create-query-client";
import type { SessionManager } from "@/lib/session/session";
import { server } from "../../api/server";

const API = "http://localhost:3000";
const recipients = {
  members: [
    { id: "1", name: "Ada", role: "WAITER", customRoleId: null },
    { id: "2", name: "Ece", role: "CASHIER", customRoleId: "bar" },
  ],
  customRoles: [{ id: "bar", name: "Bar" }],
};

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe("countRecipients", () => {
  it("counts each target kind", () => {
    expect(countRecipients(recipients, { kind: "ALL" })).toBe(2);
    expect(
      countRecipients(recipients, { kind: "ROLES", roles: ["WAITER"] }),
    ).toBe(1);
    expect(
      countRecipients(recipients, {
        kind: "CUSTOM_ROLES",
        customRoleIds: ["bar"],
      }),
    ).toBe(1);
    expect(
      countRecipients(recipients, { kind: "MEMBERS", memberIds: [] }),
    ).toBe(0);
  });
});

describe("message hooks", () => {
  it("sends with the intent key", async () => {
    let key: string | null = null;
    server.use(
      http.get(`${API}/v1/notifications/recipients`, () =>
        HttpResponse.json(recipients),
      ),
      http.post(`${API}/v1/notifications/messages`, ({ request }) => {
        key = request.headers.get("idempotency-key");
        return HttpResponse.json({ id: "m1", recipientCount: 2 });
      }),
    );
    const options = {
      businessId: "b1",
      manager: {
        withSessionRetry: <T,>(request: () => Promise<T>) => request(),
      } as unknown as SessionManager,
      client: createApiClient({ baseUrl: API }),
    };
    const queryClient = createQueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(
      () => ({
        list: useMessageRecipients(options),
        send: useSendMessage(options),
      }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.list.isSuccess).toBe(true));
    await act(async () => {
      await result.current.send.mutateAsync({
        input: { title: "Hi", body: "All", target: { kind: "ALL" } },
        idempotencyKey: "key-1",
      });
    });
    expect(key).toBe("key-1");
  });
});
