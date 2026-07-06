import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "mailsentry-theme";

/**
 * Theme hook: persists the user's choice in localStorage and falls back to the
 * OS preference. Applies the theme by setting `data-theme` on <html>, which the
 * CSS variables in index.css key off.
 */
export function useTheme() {
  const [theme, setTheme] = useState(() => {
    if (typeof window === "undefined") return "light";
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(STORAGE_KEY, theme);
  }, [theme]);

  const toggle = useCallback(() => {
    setTheme((t) => (t === "dark" ? "light" : "dark"));
  }, []);

  return { theme, toggle };
}
