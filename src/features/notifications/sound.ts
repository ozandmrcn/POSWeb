/* A short tone for a new notification, when this device asks for sounds. */
import { readLocalLauncherSettings } from "@/features/settings/local-settings";

export function playNotificationSound() {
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
    // Browser autoplay policy can reject the sound; the badge remains.
  }
}
