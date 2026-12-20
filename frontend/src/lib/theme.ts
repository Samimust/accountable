// One source for the light/dark choice: the type, the storage key, the pure
// read/write helpers, and the hook the toggle and the app shell use. The choice
// is driven onto `<html data-theme>`, which the token blocks in brand.css key off.

import { useCallback, useEffect, useState } from "react";

export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "accountable.theme";

const DEFAULT_THEME: Theme = "light";

function isTheme(value: unknown): value is Theme {
  return value === "light" || value === "dark";
}

/** The stored choice, or the default when nothing valid is stored. */
export function readStoredTheme(): Theme {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(stored) ? stored : DEFAULT_THEME;
  } catch {
    // localStorage can throw (private mode, disabled storage); fall back quietly.
    return DEFAULT_THEME;
  }
}

/** Write the attribute that the CSS token blocks key off. */
export function applyTheme(theme: Theme): void {
  document.documentElement.setAttribute("data-theme", theme);
}

/** Persist the choice and apply it. Kept pure of React so it is easy to test. */
export function setStoredTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Persisting is best-effort; still apply so the current session reflects it.
  }
  applyTheme(theme);
}

export interface UseTheme {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

/**
 * Holds the current theme, keeps `<html data-theme>` and storage in step, and
 * offers a toggle. Initialises from storage so a reload restores the choice.
 */
export function useTheme(): UseTheme {
  const [theme, setThemeState] = useState<Theme>(readStoredTheme);

  // Apply on mount and whenever the value changes, so the attribute follows state.
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const setTheme = useCallback((next: Theme) => {
    setStoredTheme(next);
    setThemeState(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((current) => {
      const next: Theme = current === "dark" ? "light" : "dark";
      setStoredTheme(next);
      return next;
    });
  }, []);

  return { theme, setTheme, toggleTheme };
}
