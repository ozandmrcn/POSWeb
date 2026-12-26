/*
 * Menu design endpoints (backend Phase 38), all for `QR_MENUS_DESIGN`. Edits
 * change the draft only; guests see it after publishing.
 */
"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { MenuStyle, PublicMenu } from "@/features/public-menu/types";
import type { ApiClient } from "@/lib/api/client";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { qrMenuKeys } from "../keys";

export interface DesignItem {
  productId: string;
  hidden: boolean;
  featured: boolean;
  description?: string | null;
}

export type DesignDraft = MenuStyle & { items: DesignItem[] };

export interface MenuDesign {
  version: number;
  draft: DesignDraft & { logoUrl: string | null; coverUrl: string | null };
  publishedAt: string | null;
  hasUnpublishedChanges: boolean;
}

export interface DesignOptions {
  templates: MenuStyle[];
  accents: { key: string; onLight: string; onDark: string }[];
  backgrounds: { key: string; color: string; dark: boolean }[];
  layouts: MenuStyle["layout"][];
}

export type ImageSlot = "logo" | "cover";

interface Options {
  businessId: string | null;
  qrMenuId: string;
  enabled?: boolean;
  client?: ApiClient;
  manager?: SessionManager;
}

function context({ client, manager = defaultSession }: Options) {
  return { manager, client: client ?? createAuthenticatedClient(manager) };
}

const designKey = (options: Options) =>
  [...qrMenuKeys.all(options.businessId), "design", options.qrMenuId] as const;

function useRead<T>(options: Options, key: string, path: string) {
  const { manager, client } = context(options);
  return useQuery({
    queryKey: [...designKey(options), key],
    enabled: (options.enabled ?? true) && Boolean(options.businessId),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(() => client.get<T>(path, { signal }), {
        method: "GET",
      }),
  });
}

export function useDesignOptions(options: Options) {
  return useRead<DesignOptions>(
    options,
    "options",
    "/v1/qr-menus/design-options",
  );
}

export function useMenuDesign(options: Options) {
  return useRead<MenuDesign>(
    options,
    "draft",
    `/v1/qr-menus/${options.qrMenuId}/design`,
  );
}

export function useMenuPreview(options: Options) {
  return useRead<PublicMenu>(
    options,
    "preview",
    `/v1/qr-menus/${options.qrMenuId}/preview`,
  );
}

function useDesignMutation<Input>(
  options: Options,
  method: "PUT" | "POST" | "DELETE",
  send: (client: ApiClient, input: Input) => Promise<MenuDesign>,
) {
  const { manager, client } = context(options);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Input) =>
      manager.withSessionRetry(() => send(client, input), { method }),
    onSuccess: (design) => {
      queryClient.setQueryData([...designKey(options), "draft"], design);
      void queryClient.invalidateQueries({
        queryKey: [...designKey(options), "preview"],
      });
    },
  });
}

export function useSaveDesign(options: Options) {
  return useDesignMutation<{ draft: DesignDraft; version: number }>(
    options,
    "PUT",
    (client, { draft, version }) =>
      client.request<MenuDesign>({
        method: "PUT",
        path: `/v1/qr-menus/${options.qrMenuId}/design`,
        body: draft,
        ifMatch: version,
      }),
  );
}

export function usePublishDesign(options: Options) {
  return useDesignMutation<number>(options, "POST", (client, version) =>
    client.post<MenuDesign>(
      `/v1/qr-menus/${options.qrMenuId}/design/publish`,
      undefined,
      { ifMatch: version },
    ),
  );
}

export function useDesignImage(options: Options) {
  return useDesignMutation<{ slot: ImageSlot; file: File | null }>(
    options,
    "PUT",
    (client, { slot, file }) => {
      const path = `/v1/qr-menus/${options.qrMenuId}/design/images/${slot}`;
      if (!file) {
        return client.request<MenuDesign>({ method: "DELETE", path });
      }
      const body = new FormData();
      body.append("file", file);
      return client.request<MenuDesign>({ method: "PUT", path, body });
    },
  );
}
