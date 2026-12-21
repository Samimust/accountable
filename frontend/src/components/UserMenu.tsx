import { useEffect, useRef, useState } from "react";
import { useAuth } from "../lib/auth";
import { useTheme, type ThemePreference } from "../lib/theme";

// The theme choices offered in the menu, in display order.
const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

function IconCheck() {
  return (
    <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
      <path d="M5 13l4 4L19 7" />
    </svg>
  );
}

// The user menu sits at the end of the shell. The initials open a popover that
// holds the theme choice (light / dark / system) and a sign-out action. The
// initials and name are the signed-in user's, from the auth context; nothing is
// hard-coded.
export function UserMenu() {
  const { name, initials, signOut } = useAuth();
  const { preference, setPreference } = useTheme();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Collapse the menu on a click outside, or on Escape.
  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div className="usermenu" ref={containerRef}>
      <button
        type="button"
        className="usermenu-trigger"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={name ? `Account menu for ${name}` : "Account menu"}
      >
        <span className="av" aria-hidden="true">
          {initials}
        </span>
        <span className="usermenu-name">{name}</span>
      </button>
      {open && (
        <div className="usermenu-popover" role="menu">
          <div className="usermenu-section">
            <div className="usermenu-section-label" id="usermenu-theme-label">
              Theme
            </div>
            <div className="usermenu-themes" role="group" aria-labelledby="usermenu-theme-label">
              {THEME_OPTIONS.map(({ value, label }) => {
                const active = preference === value;
                return (
                  <button
                    key={value}
                    type="button"
                    className="usermenu-item"
                    role="menuitemradio"
                    aria-checked={active}
                    onClick={() => setPreference(value)}
                  >
                    <span>{label}</span>
                    {active ? <IconCheck /> : null}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="usermenu-sep" role="separator" />
          <button
            type="button"
            className="usermenu-item usermenu-signout"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              void signOut();
            }}
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
