// The signed-in token as the buying screens use it. Set by lib/sync/authClient.ts.
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { safeJSONStorage } from "@/lib/utils/safe-storage";

export const useBuyerSession = create<{ token?: string }>()(persist(() => ({}), { name: "grapplive-buyer-session", storage: safeJSONStorage }));
