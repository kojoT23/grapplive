// Sends customers and debt payments (ROADMAP.md phase 8-5). Each is sent again
// whenever what would be sent has changed: a new limit, or a cancelled payment.
import { inAccount } from "@/lib/sync/saleSync";
import type { CashNote, ShopCustomer } from "@/lib/sales/types";

export type Outgoing = { key: string; url: string; body: string };

export function debtChanges(customers: ShopCustomer[], notes: CashNote[], bookId: string, sent: Record<string, string>): Outgoing[] {
  const all: Outgoing[] = [
    ...customers
      .filter((c) => inAccount(c.sellerId, bookId))
      .map((c) => ({
        key: c.id,
        url: "/api/shop/customers",
        body: JSON.stringify({ id: c.id, name: c.name, phone: c.phone, creditLimitGHS: c.creditLimitGHS, payBy: c.payBy }),
      })),
    ...notes
      .filter((n) => inAccount(n.sellerId, bookId) && n.kind === "debt_payment")
      .map((n) => ({
        key: n.id,
        url: "/api/shop/payments",
        body: JSON.stringify({ id: n.id, customerId: n.customerId, amountGHS: n.amountGHS, method: n.method, at: n.at, voidedAt: n.voided?.at }),
      })),
  ];
  return all.filter((x) => sent[x.key] !== x.body);
}
