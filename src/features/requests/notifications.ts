/*
 * Browser-local notifications: the unread request count, the dashboard rail
 * and an optional sound. Nothing is stored; a reload starts empty. The store
 * outlives a workspace switch, so what belongs to a business names it and the
 * reader filters by it.
 */

import { readLocalLauncherSettings } from "@/features/settings/local-settings";
import type { Bill } from "@/lib/api/types";

let unreadCount = 0;
const listeners = new Set<() => void>();
const dashboardNotifications: DashboardNotification[] = [];

export type DashboardNotificationKind =
  "table-request" | "order-phase" | "demo-one" | "demo-two" | "demo-three";

/** The phases worth telling others about; a new order is not one. */
export type NotifiedOrderPhase = Exclude<
  NonNullable<Bill["orderPhase"]>,
  "OPEN_ORDER"
>;

export interface OrderPhaseNotice {
  billId: string;
  /** Null for a counter or takeaway sale. */
  tableId: string | null;
  phase: NotifiedOrderPhase;
}

export type DashboardNotification = {
  id: string;
  kind: DashboardNotificationKind;
  createdAt: number;
  businessId?: string;
  order?: OrderPhaseNotice;
};

function emit() {
  for (const listener of listeners) listener();
}

function addDashboardNotification(
  kind: DashboardNotificationKind,
  extra: Pick<DashboardNotification, "businessId" | "order"> = {},
): void {
  dashboardNotifications.unshift({
    ...extra,
    id: `${kind}-${Date.now()}-${Math.random()}`,
    kind,
    createdAt: Date.now(),
  });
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

/*
 * The gateway also tells the device that changed a phase, and its event does
 * not say who did it. The changing hook leaves a mark for the version it is
 * about to create.
 */
const ownPhaseChanges = new Set<string>();

export function rememberOwnOrderPhase(billId: string, version: number): void {
  ownPhaseChanges.add(`${billId}:${version}`);
}

/** Tells the other devices; a bill keeps only its latest phase in the rail. */
export function notifyOrderPhase(
  businessId: string,
  notice: OrderPhaseNotice,
  version: number,
): void {
  const older = dashboardNotifications.findIndex(
    (item) => item.order?.billId === notice.billId,
  );
  if (older >= 0) dashboardNotifications.splice(older, 1);
  if (ownPhaseChanges.delete(`${notice.billId}:${version}`)) {
    emit();
    return;
  }
  addDashboardNotification("order-phase", { businessId, order: notice });
  playNotificationSound();
}

export function notifyNewTableRequest(businessId?: string): void {
  unreadCount += 1;
  addDashboardNotification("table-request", { businessId });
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
