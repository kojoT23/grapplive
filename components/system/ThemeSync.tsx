"use client";

import { useEffect } from "react";
import { useSettingsStore } from "@/lib/store/useSettingsStore";

// Keeps the page in step with the settings, and with the phone when set to follow it.
export function ThemeSync() {
  const theme = useSettingsStore((s) => s.theme);
  const textSize = useSettingsStore((s) => s.textSize);

  useEffect(() => {
    const phone = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      document.documentElement.dataset.theme = theme === "system" ? (phone.matches ? "dark" : "light") : theme;
      document.documentElement.dataset.text = textSize;
    };
    apply();
    phone.addEventListener("change", apply);
    return () => phone.removeEventListener("change", apply);
  }, [theme, textSize]);

  return null;
}
