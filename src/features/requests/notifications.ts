/* Browser-local unread request count and optional notification sound. */

import { readLocalLauncherSettings } from "@/features/settings/local-settings";

let unreadCount = 0;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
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
  playNotificationSound();
  emit();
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
