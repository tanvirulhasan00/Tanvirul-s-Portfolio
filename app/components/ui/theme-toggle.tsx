import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import {
  COLOR_SCHEME_CHANGE_EVENT,
  COLOR_SCHEME_STORAGE_KEY,
  getRenderedColorScheme,
  syncColorSchemeFromStorage,
  toggleColorScheme,
} from "~/lib/theme";

interface ThemeToggleProps {
  className?: string;
  showLabel?: boolean;
}

/**
 * Tactile sliding dark mode switch.
 * Visual state (track tint, thumb position, sun/moon icon) is driven by CSS
 * bound to <meta name="color-scheme"> / prefers-color-scheme to prevent any
 * hydration flash, while `aria-checked` stays synced in JS.
 */
export function ThemeToggle({ className = "", showLabel = false }: ThemeToggleProps) {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    setIsDark(syncColorSchemeFromStorage() === "dark");

    const onThemeChange = (event: Event) => {
      const detail = (event as CustomEvent<"light" | "dark">).detail;
      setIsDark(detail ? detail === "dark" : getRenderedColorScheme() === "dark");
    };

    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === COLOR_SCHEME_STORAGE_KEY) {
        setIsDark(syncColorSchemeFromStorage() === "dark");
      }
    };

    const mql = window.matchMedia("(prefers-color-scheme: dark)");
    const onMediaChange = () => {
      setIsDark(syncColorSchemeFromStorage() === "dark");
    };

    window.addEventListener(COLOR_SCHEME_CHANGE_EVENT, onThemeChange);
    window.addEventListener("storage", onStorage);
    mql.addEventListener("change", onMediaChange);
    return () => {
      window.removeEventListener(COLOR_SCHEME_CHANGE_EVENT, onThemeChange);
      window.removeEventListener("storage", onStorage);
      mql.removeEventListener("change", onMediaChange);
    };
  }, []);

  const handleToggle = () => {
    const next = toggleColorScheme();
    setIsDark(next === "dark");
  };

  const switchTrack = (
    <span className="theme-switch-track relative inline-flex h-7 w-[52px] shrink-0 items-center rounded-full border border-border bg-muted/90 p-0.5 transition-colors duration-200">
      {/* Subtle track icons */}
      <Sun
        className="pointer-events-none absolute left-1.5 h-3.5 w-3.5 text-warn/70"
        aria-hidden="true"
      />
      <Moon
        className="pointer-events-none absolute right-1.5 h-3.5 w-3.5 text-muted-foreground/70"
        aria-hidden="true"
      />
      {/* Sliding thumb */}
      <span className="theme-switch-thumb relative z-10 inline-flex h-[22px] w-[22px] items-center justify-center rounded-full bg-panel border border-border/70 shadow-sm transition-transform duration-200 ease-out motion-reduce:transition-none">
        <Sun className="theme-toggle-to-dark h-3 w-3 text-warn" aria-hidden="true" />
        <Moon className="theme-toggle-to-light h-3 w-3 text-pass" aria-hidden="true" />
      </span>
    </span>
  );

  if (showLabel) {
    return (
      <button
        type="button"
        role="switch"
        aria-checked={isDark}
        onClick={handleToggle}
        className={`w-full flex items-center justify-between gap-3 px-3 min-h-11 py-2 text-sm font-medium text-muted-foreground hover:text-ink hover:bg-muted/70 rounded-md transition-colors ${className}`}
      >
        <span className="inline-flex items-center gap-2.5">
          <Moon className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Dark mode</span>
        </span>
        {switchTrack}
      </button>
    );
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label="Dark mode"
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={handleToggle}
      className={`inline-flex min-h-10 sm:min-h-9 items-center justify-center rounded-full px-1 py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pass shrink-0 cursor-pointer ${className}`}
    >
      {switchTrack}
      <span className="visually-hidden">
        <span className="theme-toggle-to-dark">Switch to dark mode</span>
        <span className="theme-toggle-to-light">Switch to light mode</span>
      </span>
    </button>
  );
}
