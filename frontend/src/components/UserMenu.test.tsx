import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// Fake the auth context so no Supabase client is built and sign-out can be
// observed. initials/name stand in for the signed-in user the shell shows.
const signOut = vi.fn();
vi.mock("../lib/auth", () => ({
  useAuth: () => ({
    user: { id: "u1", email: "sam@example.com", name: "Sam Rivera", initials: "SR" },
    name: "Sam Rivera",
    initials: "SR",
    loading: false,
    signIn: vi.fn(),
    signOut,
  }),
}));

import { UserMenu } from "./UserMenu";
import { THEME_STORAGE_KEY } from "../lib/theme";

// A controllable prefers-color-scheme match, as in theme.test.ts.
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
  Object.defineProperty(window, "matchMedia", {
    value: vi.fn().mockReturnValue(mql),
    configurable: true,
  });
  return {
    set(nextDark: boolean) {
      dark = nextDark;
      listeners.forEach((cb) => cb({ matches: dark } as MediaQueryListEvent));
    },
  };
}

function currentTheme(): string | null {
  return document.documentElement.getAttribute("data-theme");
}

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  signOut.mockClear();
});

afterEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  Reflect.deleteProperty(window, "matchMedia");
  vi.restoreAllMocks();
});

describe("UserMenu", () => {
  it("shows the signed-in user's initials and name", () => {
    render(<UserMenu />);
    expect(screen.getByText("SR")).toBeInTheDocument();
    expect(screen.getByText("Sam Rivera")).toBeInTheDocument();
  });

  it("opens the menu from the trigger and offers theme and sign out", async () => {
    render(<UserMenu />);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /account menu/i }));
    expect(screen.getByRole("menu")).toBeInTheDocument();
    expect(screen.getByRole("menuitemradio", { name: "Light" })).toBeInTheDocument();
    expect(screen.getByRole("menuitemradio", { name: "Dark" })).toBeInTheDocument();
    expect(screen.getByRole("menuitemradio", { name: "System" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Sign out" })).toBeInTheDocument();
  });

  it("defaults to light, with Light marked as the active choice", async () => {
    render(<UserMenu />);
    expect(currentTheme()).toBe("light");
    await userEvent.click(screen.getByRole("button", { name: /account menu/i }));
    expect(screen.getByRole("menuitemradio", { name: "Light" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });

  it("picking Dark applies and persists it", async () => {
    render(<UserMenu />);
    await userEvent.click(screen.getByRole("button", { name: /account menu/i }));
    await userEvent.click(screen.getByRole("menuitemradio", { name: "Dark" }));
    expect(currentTheme()).toBe("dark");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(screen.getByRole("menuitemradio", { name: "Dark" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });

  it("System reads back from storage and resolves to the device setting", async () => {
    mockMatchMedia(true);
    localStorage.setItem(THEME_STORAGE_KEY, "system");
    render(<UserMenu />);
    expect(currentTheme()).toBe("dark");
    await userEvent.click(screen.getByRole("button", { name: /account menu/i }));
    expect(screen.getByRole("menuitemradio", { name: "System" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });

  it("System follows the device changing while the menu is open", async () => {
    const device = mockMatchMedia(false);
    render(<UserMenu />);
    await userEvent.click(screen.getByRole("button", { name: /account menu/i }));
    await userEvent.click(screen.getByRole("menuitemradio", { name: "System" }));
    expect(currentTheme()).toBe("light");

    act(() => device.set(true));
    expect(currentTheme()).toBe("dark");
    act(() => device.set(false));
    expect(currentTheme()).toBe("light");
  });

  it("Sign out calls the auth context and closes the menu", async () => {
    render(<UserMenu />);
    await userEvent.click(screen.getByRole("button", { name: /account menu/i }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Sign out" }));
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });
});
