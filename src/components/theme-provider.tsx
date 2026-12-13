import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useBrand } from "@/contexts/BrandContext";

/** Egna teman definierade i src/index.css */
type ThemeName =
  | "elsabeauty"
  | "elsabeauty-night"
  | "salon-rose"
  | "salon-emerald"
  | "salon-noir-gold"
  | "salon-sand"
  | "salon-blush"
  | "salon-olive"
  | "salon-ivory-gold";

type Mode = "light" | "dark";
type Theme = ThemeName | "system";

/**
 * Varumärkesparet som lampan i navbaren växlar mellan.
 * Håll i synk med FOUC-guarden i index.html.
 */
export const LIGHT_THEME: ThemeName = "elsabeauty";
export const DARK_THEME: ThemeName = "elsabeauty-night";

/** Teman som räknas som mörka (inkl. äldre sparade värden i localStorage). */
const DARK_THEMES = new Set<string>([DARK_THEME, "salon-noir-gold", "dracula"]);

type ThemeProviderProps = {
  children: React.ReactNode;
  defaultTheme?: Theme;
  storageKey?: string;
};
type ThemeProviderState = { theme: Theme; setTheme: (theme: Theme) => void };

const initialState: ThemeProviderState = {
  theme: "system",
  setTheme: () => null,
};
const ThemeProviderContext = createContext<ThemeProviderState>(initialState);

const themeMap: Record<Mode, ThemeName> = {
  light: LIGHT_THEME,
  dark: DARK_THEME,
};

const KNOWN_THEMES = new Set<string>([
  "elsabeauty",
  "elsabeauty-night",
  "salon-rose",
  "salon-emerald",
  "salon-noir-gold",
  "salon-sand",
  "salon-blush",
  "salon-olive",
  "salon-ivory-gold",
]);

function toMode(theme: Theme): Mode {
  if (theme === "system") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }
  return DARK_THEMES.has(theme) ? "dark" : "light";
}

export function ThemeProvider({
  children,
  defaultTheme = "system",
  storageKey = "vite-ui-theme",
  ...props
}: ThemeProviderProps) {
  const { profile } = useBrand();
  const [theme, setTheme] = useState<Theme>(
    () => (localStorage.getItem(storageKey) as Theme) || defaultTheme
  );

  const { effectiveTheme, mode } = useMemo(() => {
    const m = toMode(theme);
    // Okända/legacy-värden (t.ex. borttagna stock-teman) faller tillbaka
    // på varumärkesparet utifrån sitt läge.
    const resolved =
      theme !== "system" && KNOWN_THEMES.has(theme)
        ? (theme as ThemeName)
        : themeMap[m];
    return { effectiveTheme: resolved, mode: m };
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", effectiveTheme);
    root.classList.toggle("dark", mode === "dark");
    root.classList.toggle("light", mode === "light");
    root.style.colorScheme = mode;
    const primaryColor = accessibleThemeColor(profile.primaryColor, mode);
    const accentColor = accessibleThemeColor(profile.accentColor, mode);
    root.style.setProperty("--color-primary", primaryColor);
    root.style.setProperty(
      "--color-primary-content",
      readableContentColor(primaryColor)
    );
    root.style.setProperty("--color-accent", accentColor);
    root.style.setProperty(
      "--color-accent-content",
      readableContentColor(accentColor)
    );
  }, [effectiveTheme, mode, profile.accentColor, profile.primaryColor]);

  const value = {
    theme,
    setTheme: (t: Theme) => {
      localStorage.setItem(storageKey, t);
      setTheme(t);
    },
  };

  return (
    <ThemeProviderContext.Provider {...props} value={value}>
      {children}
    </ThemeProviderContext.Provider>
  );
}

function accessibleThemeColor(hex: string, mode: Mode): string {
  const surface = mode === "dark" ? "#171217" : "#FFFFFF";
  if (contrastRatio(hex, surface) >= 4.5) {
    return hex;
  }

  const target = mode === "dark" ? "#FFFFFF" : "#000000";
  for (let targetWeight = 10; targetWeight <= 100; targetWeight += 10) {
    const candidate = mixHexColors(hex, target, targetWeight / 100);
    if (contrastRatio(candidate, surface) >= 4.5) {
      return candidate;
    }
  }

  return target;
}

function readableContentColor(hex: string): "#111827" | "#FFFFFF" {
  return contrastRatio(hex, "#111827") >= 4.5 ? "#111827" : "#FFFFFF";
}

function contrastRatio(first: string, second: string): number {
  const lighter = Math.max(relativeLuminance(first), relativeLuminance(second));
  const darker = Math.min(relativeLuminance(first), relativeLuminance(second));
  return (lighter + 0.05) / (darker + 0.05);
}

function relativeLuminance(hex: string): number {
  const weights = [0.2126, 0.7152, 0.0722];
  return [1, 3, 5]
    .map((start) => Number.parseInt(hex.slice(start, start + 2), 16) / 255)
    .map((channel) =>
      channel <= 0.03928
        ? channel / 12.92
        : ((channel + 0.055) / 1.055) ** 2.4
    )
    .reduce((total, channel, index) => total + channel * weights[index], 0);
}

function mixHexColors(first: string, second: string, secondWeight: number): string {
  const channel = (start: number) => Math.round(
    Number.parseInt(first.slice(start, start + 2), 16) * (1 - secondWeight)
      + Number.parseInt(second.slice(start, start + 2), 16) * secondWeight
  );
  return `#${[1, 3, 5]
    .map(channel)
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("")}`;
}

// Provider and consumer hook intentionally share this module; this affects development HMR only.
// eslint-disable-next-line react-refresh/only-export-components
export const useTheme = () => {
  const ctx = useContext(ThemeProviderContext);
  if (ctx === undefined)
    throw new Error("useTheme must be used within a ThemeProvider");
  return ctx;
};
