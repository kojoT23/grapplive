import { useDeliveryStore } from "@/lib/store/useDeliveryStore";
import { MIN_CALL_ATTEMPTS, WAIT_MINUTES } from "@/lib/delivery/handover";

// Test helpers for deliveries that have the handover safeguards (ROADMAP.md §16 phase 7-B13).
// They do what a real rider and seller would: the seller tells the rider the pickup code, the
// rider waits at the door and tries calling. Tests about something else (pay, cash, notifications)
// use these so they do not each repeat the handover. Never import this from app code.

// One rider-driven step. At the seller it enters the pickup code the seller would have given.
export function advanceForTests(deliveryId: string, riderId: string) {
  const s = useDeliveryStore.getState();
  const d = s.deliveries.find((x) => x.id === deliveryId);
  if (d?.status === "at_pickup" && d.pickupCode !== undefined) {
    return s.confirmPickup(deliveryId, riderId, d.pickupCode) === "ok" ? "ok" : "invalid";
  }
  return s.advance(deliveryId, riderId);
}

// Pretend the rider has waited at the door long enough and tried calling, then report.
export function reportCustomerUnavailableForTests(deliveryId: string, riderId: string) {
  const arrivedAgo = (WAIT_MINUTES + 1) * 60_000;
  useDeliveryStore.setState((state) => ({
    deliveries: state.deliveries.map((d) => {
      if (d.id !== deliveryId || !d.requireWait) return d;
      const history = d.history.map((h) => (h.status === "at_dropoff" ? { ...h, at: Date.now() - arrivedAgo } : h));
      const calls = Array.from({ length: MIN_CALL_ATTEMPTS }, (_, i) => Date.now() - arrivedAgo + (i + 1) * 60_000);
      return { ...d, history, callAttempts: calls };
    }),
  }));
  return useDeliveryStore.getState().reportFailure(deliveryId, riderId, "customer_unavailable");
}
