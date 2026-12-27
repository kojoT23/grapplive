import { create } from "zustand";
import { persist } from "zustand/middleware";
import { safeJSONStorage } from "@/lib/utils/safe-storage";
import type { NotificationKind } from "@/lib/mock-data/notifications";

// How the app looks on this phone, for buyers and sellers alike (ROADMAP.md §16 phase 7-B41).
export type Theme = "dark" | "light" | "system";
export type TextSize = "normal" | "large";

type Settings = {
  theme: Theme;
  textSize: TextSize;
  muted: NotificationKind[]; // kinds of alert this phone hides
  setTheme: (theme: Theme) => void;
  setTextSize: (textSize: TextSize) => void;
  toggleMuted: (kind: NotificationKind) => void;
};

export const useSettingsStore = create<Settings>()(
  persist(
    (set) => ({
      theme: "dark",
      textSize: "normal",
      muted: [],
      setTheme: (theme) => set({ theme }),
      setTextSize: (textSize) => set({ textSize }),
      toggleMuted: (kind) => set((s) => ({ muted: s.muted.includes(kind) ? s.muted.filter((k) => k !== kind) : [...s.muted, kind] })),
    }),
    { name: "grapplive-settings", storage: safeJSONStorage }
  )
);
