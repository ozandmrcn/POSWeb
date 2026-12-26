/*
 * The three staff message endpoints, for `NOTIFICATIONS_SEND`: who can be
 * chosen, sending with one key per intent, and what was sent.
 */
"use client";

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { messageKeys } from "../keys";
import type {
  MessageRecipients,
  SendMessageInput,
  SentMessage,
} from "../types";

interface Options {
  businessId: string | null;
  enabled?: boolean;
  client?: ApiClient;
  manager?: SessionManager;
}

function context({ client, manager = defaultSession }: Options) {
  return { manager, client: client ?? createAuthenticatedClient(manager) };
}

export function useMessageRecipients(options: Options) {
  const { manager, client } = context(options);
  return useQuery({
    queryKey: messageKeys.recipients(options.businessId),
    enabled: (options.enabled ?? true) && Boolean(options.businessId),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<MessageRecipients>("/v1/notifications/recipients", {
            signal,
          }),
        { method: "GET" },
      ),
  });
}

export function useSendMessage(options: Options) {
  const { manager, client } = context(options);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      input,
      idempotencyKey,
    }: {
      input: SendMessageInput;
      idempotencyKey: string;
    }) =>
      manager.withSessionRetry(
        () =>
          client.post<SentMessage>("/v1/notifications/messages", input, {
            idempotencyKey,
          }),
        { method: "POST", idempotencyKey },
      ),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: messageKeys.sent(options.businessId),
      }),
  });
}

export function useSentMessages(options: Options) {
  const { manager, client } = context(options);
  return useInfiniteQuery({
    queryKey: messageKeys.sent(options.businessId),
    enabled: (options.enabled ?? true) && Boolean(options.businessId),
    queryFn: ({ pageParam, signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<{
            data: SentMessage[];
            meta: { nextCursor: string | null; hasMore: boolean };
          }>("/v1/notifications/messages", {
            query: { limit: 20, cursor: pageParam },
            signal,
          }),
        { method: "GET" },
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) =>
      last.meta.hasMore ? (last.meta.nextCursor ?? undefined) : undefined,
    select: (result) => result.pages.flatMap((page) => page.data),
  });
}
