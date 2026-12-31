// Who may do what to a customer's account, and what each action needs.
export const VIEW_ROLES = ["support_agent", "support_lead", "fraud_safety", "admin"];
export const ACT_ROLES = ["support_lead", "fraud_safety", "admin"];
export const PROOFS = ["Recent order item and amount", "Delivery address", "ID check", "Called back on a second known number"];
export type AccountAction = "keep" | "freeze" | "unfreeze";

// Handing an account back needs two proofs. Locking one needs only a reason, because speed protects the owner.
export function actionProblem(action: string, reason: string, proofs: string[]): string | null {
  if (!["keep", "freeze", "unfreeze"].includes(action)) return "Unknown action";
  if (reason.trim().length < 5) return "Write a reason";
  if (action !== "freeze" && new Set(proofs.filter((p) => PROOFS.includes(p))).size < 2) return "Tick at least two proofs";
  return null;
}
