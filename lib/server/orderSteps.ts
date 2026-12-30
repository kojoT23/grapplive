// Who may move an order where. The server is the only judge of this.
export type Side = "seller" | "buyer";
export type Status = "placed" | "accepted" | "sent" | "delivered" | "cancelled";

const steps: Record<Side, Partial<Record<Status, Status[]>>> = {
  seller: { placed: ["accepted", "cancelled"], accepted: ["sent", "cancelled"], sent: ["delivered", "cancelled"] },
  buyer: { placed: ["cancelled"], sent: ["delivered"] },
};

export const nextSteps = (side: Side, from: Status): Status[] => steps[side][from] ?? [];
