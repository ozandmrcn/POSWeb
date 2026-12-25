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

export type DashboardNotificationKind = "table-request" | "order-phase";

/** The phases worth telling others about; a new order is not one. */
export type NotifiedOrderPhase = Exclude<
  NonNullable<Bill["orderPhase"]>,
  "OPEN_ORDER"
>;

export interface OrderPhaseNotice {
  billId: string;
  /** Null for a counter or takeaway sale. */
  tableId: string | null;
  /** `NEW` when items were just ordered; otherwise the phase it moved to. */
  phase: NotifiedOrderPhase | "NEW";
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

/*
 * There is no "new order" event: `bill.updated` follows every change. Line ids
 * are UUIDv7, so they carry their creation time; a line born together with
 * this update means products were just ordered (a payment or a phase change
 * finds only older lines). Both times come from the server.
 */
const NEW_LINE_WINDOW_MS = 5_000;
const announcedLines = new Set<string>();

function uuidTime(id: string): number {
  return /^[\da-f]{8}-[\da-f]{4}-7/i.test(id)
    ? Number.parseInt(id.slice(0, 8) + id.slice(9, 13), 16)
    : Number.NaN;
}

/**
 * Every device is told, also the one that ordered. The lines of one order
 * arrive one by one, so they share one notice and one sound.
 */
export function notifyNewOrder(businessId: string, bill: Bill): void {
  if (bill.status !== "OPEN") return;
  const updatedAt = Date.parse(bill.updatedAt);
  const fresh = bill.items.filter(
    (item) =>
      !announcedLines.has(item.id) &&
      updatedAt - uuidTime(item.id) < NEW_LINE_WINDOW_MS,
  );
  if (fresh.length === 0) return;
  for (const item of fresh) announcedLines.add(item.id);

  const older = dashboardNotifications.findIndex(
    (item) => item.order?.billId === bill.id,
  );
  const previous = older >= 0 ? dashboardNotifications[older] : undefined;
  if (older >= 0) dashboardNotifications.splice(older, 1);
  addDashboardNotification("order-phase", {
    businessId,
    order: {
      billId: bill.id,
      tableId: (bill.tableId as string | null) ?? null,
      phase: "NEW",
    },
  });
  const sameOrder =
    previous?.order?.phase === "NEW" &&
    Date.now() - previous.createdAt < NEW_LINE_WINDOW_MS;
  if (!sameOrder) playNotificationSound();
}

export function notifyNewTableRequest(businessId?: string): void {
  unreadCount += 1;
  addDashboardNotification("table-request", { businessId });
  playNotificationSound();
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
