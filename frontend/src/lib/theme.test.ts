import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { applyTheme, readStoredTheme, setStoredTheme, THEME_STORAGE_KEY, useTheme } from "./theme";

function currentAttr(): string | null {
  return document.documentElement.getAttribute("data-theme");
}

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
});

afterEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
});

describe("readStoredTheme", () => {
  it("defaults to light when storage is empty", () => {
    expect(readStoredTheme()).toBe("light");
  });

  it("reads a stored value back", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "dark");
    expect(readStoredTheme()).toBe("dark");
  });

  it("falls back to light for an unknown stored value", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "sepia");
    expect(readStoredTheme()).toBe("light");
  });
});

describe("applyTheme", () => {
  it("writes the data-theme attribute", () => {
    applyTheme("dark");
    expect(currentAttr()).toBe("dark");
    applyTheme("light");
    expect(currentAttr()).toBe("light");
  });
});

describe("setStoredTheme", () => {
  it("persists to storage and applies the attribute", () => {
    setStoredTheme("dark");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(currentAttr()).toBe("dark");
  });
});

describe("useTheme", () => {
  it("starts from the default and applies it on mount", () => {
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe("light");
    expect(currentAttr()).toBe("light");
  });

  it("initialises from a stored value", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "dark");
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe("dark");
    expect(currentAttr()).toBe("dark");
  });

  it("setTheme updates state, storage and the attribute", () => {
    const { result } = renderHook(() => useTheme());
    act(() => result.current.setTheme("dark"));
    expect(result.current.theme).toBe("dark");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(currentAttr()).toBe("dark");
  });

  it("toggleTheme flips light↔dark and persists each flip", () => {
    const { result } = renderHook(() => useTheme());
    act(() => result.current.toggleTheme());
    expect(result.current.theme).toBe("dark");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");

    act(() => result.current.toggleTheme());
    expect(result.current.theme).toBe("light");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    expect(currentAttr()).toBe("light");
  });
});
