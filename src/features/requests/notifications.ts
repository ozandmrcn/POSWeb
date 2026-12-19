/* Browser-local unread request count and optional notification sound. */

import { readLocalLauncherSettings } from "@/features/settings/local-settings";

let unreadCount = 0;
const listeners = new Set<() => void>();
const dashboardNotifications: DashboardNotification[] = [];

export type DashboardNotificationKind =
  "table-request" | "demo-one" | "demo-two" | "demo-three";

export type DashboardNotification = {
  id: string;
  kind: DashboardNotificationKind;
  createdAt: number;
};

function emit() {
  for (const listener of listeners) listener();
}

function addDashboardNotification(kind: DashboardNotificationKind): void {
  dashboardNotifications.unshift({
    id: `${kind}-${Date.now()}-${Math.random()}`,
    kind,
    createdAt: Date.now(),
  });
  dashboardNotifications.splice(6);
  emit();
}

function playNotificationSound() {
  if (
    typeof window === "undefined" ||
    !readLocalLauncherSettings().requestSound
  )
    return;
  try {
    const context = new AudioContext();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(880, context.currentTime);
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.08, context.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.22);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.24);
    oscillator.addEventListener("ended", () => void context.close());
  } catch {
    // Browser autoplay policy can reject the sound; the visual badge remains.
  }
}

export function notifyNewTableRequest(): void {
  unreadCount += 1;
  addDashboardNotification("table-request");
  playNotificationSound();
}

export function pushDemoNotification(): void {
  const kinds: DashboardNotificationKind[] = [
    "demo-one",
    "demo-two",
    "demo-three",
  ];
  addDashboardNotification(kinds[Math.floor(Math.random() * kinds.length)]);
}

export function getDashboardNotifications(): DashboardNotification[] {
  return [...dashboardNotifications];
}

export function dismissDashboardNotification(id: string): void {
  const next = dashboardNotifications.filter(
    (notification) => notification.id !== id,
  );
  if (next.length === dashboardNotifications.length) return;
  dashboardNotifications.splice(0, dashboardNotifications.length, ...next);
  emit();
}

export function subscribeDashboardNotifications(
  listener: () => void,
): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function markTableRequestsRead(): void {
  if (unreadCount === 0) return;
  unreadCount = 0;
  emit();
}

export function getTableRequestUnreadCount(): number {
  return unreadCount;
}

export function subscribeTableRequestNotifications(
  listener: () => void,
): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
