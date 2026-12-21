// One source for the theme choice: the types, the storage key, the pure
// read/write + resolve helpers, and the hook the user menu and the app shell
// use. The *resolved* mode (light or dark) is driven onto `<html data-theme>`,
// which the token blocks in brand.css key off. The stored *preference* may also
// be "system", which follows the device's own light/dark setting and tracks it
// live while the app is open.

import { useCallback, useEffect, useState } from "react";

/** What the user chose. "system" defers to the device. */
export type ThemePreference = "light" | "dark" | "system";

/** The concrete mode the app renders in — what lands on `data-theme`. */
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "accountable.theme";

const DEFAULT_PREFERENCE: ThemePreference = "light";

const DARK_QUERY = "(prefers-color-scheme: dark)";

function isPreference(value: unknown): value is ThemePreference {
  return value === "light" || value === "dark" || value === "system";
}

/** The stored choice, or the default when nothing valid is stored. */
export function readStoredPreference(): ThemePreference {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    return isPreference(stored) ? stored : DEFAULT_PREFERENCE;
  } catch {
    // localStorage can throw (private mode, disabled storage); fall back quietly.
    return DEFAULT_PREFERENCE;
  }
}

/** Whether the device currently prefers dark, guarding a missing matchMedia. */
function deviceSaysDark(): boolean {
  try {
    return typeof window.matchMedia === "function" && window.matchMedia(DARK_QUERY).matches;
  } catch {
    return false;
  }
}

/** Fold a preference to the concrete mode to render: "system" asks the device. */
export function resolvePreference(preference: ThemePreference): ResolvedTheme {
  if (preference === "system") {
    return deviceSaysDark() ? "dark" : "light";
  }
  return preference;
}

/** Write the attribute that the CSS token blocks key off. */
export function applyTheme(resolved: ResolvedTheme): void {
  document.documentElement.setAttribute("data-theme", resolved);
}

/** Persist the preference and apply its resolved mode. Kept pure of React. */
export function setStoredPreference(preference: ThemePreference): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Persisting is best-effort; still apply so the current session reflects it.
  }
  applyTheme(resolvePreference(preference));
}

export interface UseTheme {
  /** The stored choice: light, dark or system. */
  preference: ThemePreference;
  /** The concrete mode currently shown — "system" already folded to a side. */
  resolved: ResolvedTheme;
  setPreference: (preference: ThemePreference) => void;
}

/**
 * Holds the current preference, keeps `<html data-theme>` and storage in step,
 * and — while the preference is "system" — follows the device changing its
 * light/dark setting while the app is open. Initialises from storage so a
 * reload restores the choice.
 */
export function useTheme(): UseTheme {
  const [preference, setPreferenceState] = useState<ThemePreference>(readStoredPreference);
  const [resolved, setResolved] = useState<ResolvedTheme>(() => resolvePreference(preference));

  // Apply on mount and whenever the resolved mode changes, so the attribute
  // follows state.
  useEffect(() => {
    applyTheme(resolved);
  }, [resolved]);

  // Keep the resolved mode in step with the preference. When the preference is
  // "system", also react to the device's setting changing while we are open.
  useEffect(() => {
    setResolved(resolvePreference(preference));
    if (preference !== "system" || typeof window.matchMedia !== "function") {
      return;
    }
    const media = window.matchMedia(DARK_QUERY);
    const onChange = () => setResolved(media.matches ? "dark" : "light");
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [preference]);

  const setPreference = useCallback((next: ThemePreference) => {
    setStoredPreference(next);
    setPreferenceState(next);
  }, []);

  return { preference, resolved, setPreference };
}
