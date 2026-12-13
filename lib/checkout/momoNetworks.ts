// The mobile money networks a buyer can approve a payment on (AGENTS.md §8: MTN MoMo, Telecel
// Cash, AT Money). Phase 7z. For now this is only the buyer's choice, remembered for next time:
// nothing is charged through any network until mobile money is really connected.
export const MOMO_NETWORKS = [
  { id: "mtn", label: "MTN MoMo" },
  { id: "telecel", label: "Telecel Cash" },
  { id: "at", label: "AT Money" },
] as const;

export type MomoNetwork = (typeof MOMO_NETWORKS)[number]["id"];

export const DEFAULT_MOMO_NETWORK: MomoNetwork = "mtn";

export const isMomoNetwork = (value: unknown): value is MomoNetwork => MOMO_NETWORKS.some((n) => n.id === value);

export const networkLabel = (id: MomoNetwork): string => MOMO_NETWORKS.find((n) => n.id === id)?.label ?? "Mobile money";
