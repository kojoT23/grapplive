import { useRiderIdStore } from "@/lib/store/useRiderIdStore";

// For tests of other things (deliveries, cash, notifications) that need a rider who is
// allowed to work: records an approved ID check for them, as staff would have.
export function approveRiderIdForTests(riderId: string): void {
  useRiderIdStore.setState((state) => ({
    submissions: [
      ...state.submissions.filter((s) => s.riderId !== riderId),
      {
        id: `rid-test-${riderId}`,
        riderId,
        riderName: "Test rider",
        submittedBy: "+233500000000",
        idType: "ghana_card",
        nameOnId: "Test Rider",
        idLast4: "1234",
        status: "approved",
        submittedAt: 1,
        decidedAt: 2,
        decidedBy: "+233500000001",
        photosRemoved: { at: 2, why: "approved" },
      },
    ],
  }));
}
