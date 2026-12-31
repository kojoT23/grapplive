// Staff actions that the prototype's records already keep: voids and ID check decisions.
import type { Order } from "@/lib/mock-data/orders";

export interface AuditEvent {
  key: string;
  at: number;
  who: string;
  what: string;
}

interface Decision {
  id: string;
  status: string;
  decidedAt?: number;
  decidedBy?: string;
}

export function buildAudit(orders: Order[], sellerChecks: Decision[], riderChecks: Decision[], productChecks: Decision[] = []): AuditEvent[] {
  const events: AuditEvent[] = [];
  for (const order of orders)
    for (const g of order.groups)
      if (g.voided)
        events.push({ key: `void-${g.id}`, at: g.voided.at, who: g.voided.by.id ?? "", what: `Voided order ${g.id}: ${g.voided.reason}` });
  const decisions = (label: string, list: Decision[]) => {
    for (const d of list)
      if (d.decidedAt) events.push({ key: `${label}-${d.id}`, at: d.decidedAt, who: d.decidedBy ?? "", what: `${label} ${d.status}` });
  };
  decisions("Seller check", sellerChecks);
  decisions("Rider ID", riderChecks);
  decisions("Product check", productChecks);
  return events.sort((a, b) => b.at - a.at);
}
