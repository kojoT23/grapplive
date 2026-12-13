import { create } from "zustand";
import { persist } from "zustand/middleware";
import { safeJSONStorage } from "@/lib/utils/safe-storage";
import { DEFAULT_MOMO_NETWORK, isMomoNetwork, type MomoNetwork } from "@/lib/checkout/momoNetworks";

// What the buyer last chose on checkout that isn't part of an order (phase 7z): the mobile
// money network they approve on. Kept on this device only.
type PaymentPrefsState = {
  momoNetwork: MomoNetwork;
  setMomoNetwork: (network: MomoNetwork) => void;
};

export const usePaymentPrefsStore = create<PaymentPrefsState>()(
  persist(
    (set) => ({
      momoNetwork: DEFAULT_MOMO_NETWORK,
      // Ignores anything that isn't a real network, so a bad value can never be saved.
      setMomoNetwork: (network) => {
        if (isMomoNetwork(network)) set({ momoNetwork: network });
      },
    }),
    { name: "grapplive-payment-prefs", storage: safeJSONStorage },
  ),
);
