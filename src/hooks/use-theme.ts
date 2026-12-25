import { useEffect } from "react";

import type { ThemeChoice } from "@/types";

const THEME_KEY = "ccg-theme";
const DENSITY_KEY = "ccg-density";

export function applyTheme(choice: ThemeChoice): void {
  const dark =
    choice === "dark" ||
    (choice === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
  window.localStorage.setItem(THEME_KEY, choice);
}

export function applyDensity(density: "comfortable" | "compact"): void {
  document.documentElement.dataset["density"] = density;
  window.localStorage.setItem(DENSITY_KEY, density);
}

/** Applies the appearance saved on this device after hydration, before the account loads. */
export function useStoredAppearance(): void {
  useEffect(() => {
    const theme = window.localStorage.getItem(THEME_KEY);
    if (theme === "dark" || theme === "system") applyTheme(theme);
    if (window.localStorage.getItem(DENSITY_KEY) === "compact") applyDensity("compact");
  }, []);
}
