/*
 * Reads the device-local preferences and follows changes made in the same tab.
 * The first render uses the defaults because the cookie is only readable in
 * the browser; the saved values follow in the next frame.
 */
"use client";

import { useEffect, useState } from "react";
import {
  DEFAULT_LOCAL_LAUNCHER_SETTINGS,
  LOCAL_SETTINGS_EVENT,
  readLocalLauncherSettings,
  type LocalLauncherSettings,
} from "../local-settings";

export function useLocalLauncherSettings(): LocalLauncherSettings {
  const [settings, setSettings] = useState(DEFAULT_LOCAL_LAUNCHER_SETTINGS);
  useEffect(() => {
    const apply = () => setSettings(readLocalLauncherSettings());
    const frame = window.requestAnimationFrame(apply);
    window.addEventListener(LOCAL_SETTINGS_EVENT, apply);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener(LOCAL_SETTINGS_EVENT, apply);
    };
  }, []);
  return settings;
}
