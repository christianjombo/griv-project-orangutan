export type TransferSettlement = {
  state: "Partially paid" | "Fully paid" | "Reversed";
  expectedMinor: number; receivedMinor: number; settledMinor: number; suspenseMinor: number; refundMinor: number;
};

/** Simulator policy: exact order value only; return all short payments after 30 minutes. */
export function reconcileTransfer(expected: number, received: number, elapsedMinutes = 0, acceptPartial = false): TransferSettlement {
  if (received < expected) {
    const reversed = !acceptPartial && elapsedMinutes >= 30;
    return { state: reversed ? "Reversed" : "Partially paid", expectedMinor: expected, receivedMinor: received,
      settledMinor: 0, suspenseMinor: reversed ? 0 : received, refundMinor: reversed ? received : 0 };
  }
  return { state: "Fully paid", expectedMinor: expected, receivedMinor: received, settledMinor: expected, suspenseMinor: 0, refundMinor: received - expected };
}