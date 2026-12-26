/*
 * This browser as a push device (backend Phase 32). Only the server's device
 * id is remembered, so it can be removed at sign-out; it is not a secret.
 * The permission is asked only by `enablePush`, after a press.
 */
import {
  createAuthenticatedClient,
  session,
  type SessionManager,
} from "@/lib/session/session";

const ID_KEY = "pos-push-device";

export interface PushConfig {
  kinds: string[];
  vapidPublicKey: string | null;
}

export function pushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

/** The VAPID key in the byte form `subscribe` wants. */
export function decodeKey(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

async function register(
  subscription: PushSubscription,
  locale: string,
  manager: SessionManager,
): Promise<void> {
  const { endpoint, keys } = subscription.toJSON();
  const client = createAuthenticatedClient(manager);
  const device = await manager.withSessionRetry(
    () =>
      client.post<{ id: string }>("/v1/push/devices", {
        kind: "WEB",
        endpoint,
        keys,
        locale: locale === "tr" ? "tr-TR" : "en-US",
      }),
    { method: "POST" },
  );
  window.localStorage.setItem(ID_KEY, device.id);
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!pushSupported()) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

export type EnableResult = "on" | "denied" | "unavailable";

export async function enablePush(
  locale: string,
  manager: SessionManager = session,
): Promise<EnableResult> {
  const client = createAuthenticatedClient(manager);
  const config = await manager.withSessionRetry(
    () => client.get<PushConfig>("/v1/push/config"),
    { method: "GET" },
  );
  if (!config.vapidPublicKey) return "unavailable";
  if ((await Notification.requestPermission()) !== "granted") return "denied";
  const registration = await navigator.serviceWorker.ready;
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: decodeKey(config.vapidPublicKey),
    }));
  await register(subscription, locale, manager);
  return "on";
}

/** At every start, sign-in and business switch, when already on. */
export async function syncPush(
  locale: string,
  manager: SessionManager = session,
): Promise<void> {
  if (!pushSupported() || Notification.permission !== "granted") return;
  const subscription = await currentSubscription();
  if (subscription && window.localStorage.getItem(ID_KEY)) {
    await register(subscription, locale, manager);
  }
}

export async function disablePush(
  manager: SessionManager = session,
): Promise<void> {
  if (typeof window === "undefined") return;
  const id = window.localStorage.getItem(ID_KEY);
  if (!id) return;
  window.localStorage.removeItem(ID_KEY);
  const client = createAuthenticatedClient(manager);
  await manager
    .withSessionRetry(
      () =>
        client.request({ method: "DELETE", path: `/v1/push/devices/${id}` }),
      { method: "DELETE" },
    )
    .catch(() => {});
  await (await currentSubscription())?.unsubscribe();
}
