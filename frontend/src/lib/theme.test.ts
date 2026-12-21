import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import {
  applyTheme,
  readStoredPreference,
  resolvePreference,
  setStoredPreference,
  THEME_STORAGE_KEY,
  useTheme,
} from "./theme";

function currentAttr(): string | null {
  return document.documentElement.getAttribute("data-theme");
}

// A controllable `prefers-color-scheme: dark` match. `set(true)` flips it dark
// and notifies every listener, standing in for the device changing while open.
function mockMatchMedia(initialDark: boolean) {
  const listeners = new Set<(e: MediaQueryListEvent) => void>();
  let dark = initialDark;
  const mql = {
    get matches() {
      return dark;
    },
    media: "(prefers-color-scheme: dark)",
    addEventListener: (_: string, cb: (e: MediaQueryListEvent) => void) => void listeners.add(cb),
    removeEventListener: (_: string, cb: (e: MediaQueryListEvent) => void) =>
      void listeners.delete(cb),
  };
  const matchMedia = vi.fn().mockReturnValue(mql);
  Object.defineProperty(window, "matchMedia", { value: matchMedia, configurable: true });
  return {
    set(nextDark: boolean) {
      dark = nextDark;
      listeners.forEach((cb) => cb({ matches: dark } as MediaQueryListEvent));
    },
  };
}

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
});

afterEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  // Drop any matchMedia stub so a test that does not set one sees none.
  Reflect.deleteProperty(window, "matchMedia");
  vi.restoreAllMocks();
});

describe("readStoredPreference", () => {
  it("defaults to light when storage is empty", () => {
    expect(readStoredPreference()).toBe("light");
  });

  it("reads light, dark and system back", () => {
    for (const value of ["light", "dark", "system"] as const) {
      localStorage.setItem(THEME_STORAGE_KEY, value);
      expect(readStoredPreference()).toBe(value);
    }
  });

  it("falls back to light for an unknown stored value", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "sepia");
    expect(readStoredPreference()).toBe("light");
  });
});

describe("resolvePreference", () => {
  it("passes light and dark through unchanged", () => {
    expect(resolvePreference("light")).toBe("light");
    expect(resolvePreference("dark")).toBe("dark");
  });

  it("resolves system to the device setting", () => {
    mockMatchMedia(true);
    expect(resolvePreference("system")).toBe("dark");
    mockMatchMedia(false);
    expect(resolvePreference("system")).toBe("light");
  });

  it("resolves system to light when matchMedia is unavailable", () => {
    expect(resolvePreference("system")).toBe("light");
  });
});

describe("applyTheme", () => {
  it("writes the resolved mode to the data-theme attribute", () => {
    applyTheme("dark");
    expect(currentAttr()).toBe("dark");
    applyTheme("light");
    expect(currentAttr()).toBe("light");
  });
});

describe("setStoredPreference", () => {
  it("persists the preference and applies its resolved mode", () => {
    setStoredPreference("dark");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(currentAttr()).toBe("dark");
  });

  it("stores system and applies the device's current side", () => {
    mockMatchMedia(true);
    setStoredPreference("system");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("system");
    expect(currentAttr()).toBe("dark");
  });
});

describe("useTheme", () => {
  it("starts from the default and applies it on mount", () => {
    const { result } = renderHook(() => useTheme());
    expect(result.current.preference).toBe("light");
    expect(result.current.resolved).toBe("light");
    expect(currentAttr()).toBe("light");
  });

  it("initialises from a stored value", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "dark");
    const { result } = renderHook(() => useTheme());
    expect(result.current.preference).toBe("dark");
    expect(currentAttr()).toBe("dark");
  });

  it("setPreference updates state, storage and the attribute", () => {
    const { result } = renderHook(() => useTheme());
    act(() => result.current.setPreference("dark"));
    expect(result.current.preference).toBe("dark");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(currentAttr()).toBe("dark");
  });

  it("system resolves to the device setting on mount", () => {
    mockMatchMedia(true);
    localStorage.setItem(THEME_STORAGE_KEY, "system");
    const { result } = renderHook(() => useTheme());
    expect(result.current.preference).toBe("system");
    expect(result.current.resolved).toBe("dark");
    expect(currentAttr()).toBe("dark");
  });

  it("system follows the device changing while the app is open", () => {
    const device = mockMatchMedia(false);
    const { result } = renderHook(() => useTheme());
    act(() => result.current.setPreference("system"));
    expect(currentAttr()).toBe("light");

    act(() => device.set(true));
    expect(result.current.resolved).toBe("dark");
    expect(currentAttr()).toBe("dark");

    act(() => device.set(false));
    expect(currentAttr()).toBe("light");
  });

  it("stops following the device once the preference leaves system", () => {
    const device = mockMatchMedia(false);
    const { result } = renderHook(() => useTheme());
    act(() => result.current.setPreference("system"));
    act(() => result.current.setPreference("light"));

    // A later device flip must not move a fixed light choice.
    act(() => device.set(true));
    expect(result.current.resolved).toBe("light");
    expect(currentAttr()).toBe("light");
  });
});
