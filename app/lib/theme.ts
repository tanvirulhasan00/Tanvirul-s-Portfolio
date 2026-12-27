export type ColorSchemePreference = "light" | "dark";
export type ColorSchemeMetaValue = "light dark" | "light" | "dark";

export const COLOR_SCHEME_STORAGE_KEY = "color-scheme";
export const COLOR_SCHEME_CHANGE_EVENT = "portfolio:color-scheme-change";

const THEME_COLOR_LIGHT = "#EEF2F4";
const THEME_COLOR_DARK = "#0B1218";

export function getSystemScheme(): ColorSchemePreference {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function getStoredColorScheme(): ColorSchemePreference | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = window.localStorage.getItem(COLOR_SCHEME_STORAGE_KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    // Ignore storage access errors (e.g. blocked site data)
  }
  return null;
}

export function getRenderedColorScheme(): ColorSchemePreference {
  return getStoredColorScheme() ?? getSystemScheme();
}

export function applyColorSchemeToDocument(value: ColorSchemeMetaValue): ColorSchemePreference {
  const effective: ColorSchemePreference =
    value === "light" || value === "dark" ? value : getSystemScheme();

  if (typeof document === "undefined") return effective;

  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute("content", value);
  }

  // Mirror explicit override on <html> so browsers with quirky :has(> head > meta) invalidation update instantly
  if (value === "light" || value === "dark") {
    document.documentElement.dataset.colorScheme = value;
  } else {
    delete document.documentElement.dataset.colorScheme;
  }

  const themeColorMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (themeColorMeta) {
    themeColorMeta.setAttribute("content", effective === "dark" ? THEME_COLOR_DARK : THEME_COLOR_LIGHT);
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent<ColorSchemePreference>(COLOR_SCHEME_CHANGE_EVENT, { detail: effective }));
  }

  return effective;
}

/**
 * Two-state color-scheme toggle following Modern Web Guidance:
 * - Switches to the opposite of the currently rendered scheme.
 * - Stores literal "light"/"dark" only when diverging from system preference.
 * - Removes stored value (restoring "light dark") when matching system preference.
 */
export function toggleColorScheme(): ColorSchemePreference {
  const system = getSystemScheme();
  const rendered = getRenderedColorScheme();
  const target: ColorSchemePreference = rendered === "dark" ? "light" : "dark";

  try {
    if (target !== system) {
      window.localStorage.setItem(COLOR_SCHEME_STORAGE_KEY, target);
      applyColorSchemeToDocument(target);
    } else {
      window.localStorage.removeItem(COLOR_SCHEME_STORAGE_KEY);
      applyColorSchemeToDocument("light dark");
    }
  } catch {
    // Even if persistence is blocked, still apply for the current session
    applyColorSchemeToDocument(target);
  }

  return target;
}

export function syncColorSchemeFromStorage(): ColorSchemePreference {
  const stored = getStoredColorScheme();
  return applyColorSchemeToDocument(stored ?? "light dark");
}
