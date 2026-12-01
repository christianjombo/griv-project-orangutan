import { describe, expect, it } from "vitest";
import { reconcileTransfer } from "@/lib/checkout/reconciliation";
import { amountDirectionClass } from "@/lib/status";
import { logoFileError } from "@/lib/logo-upload";
import { accountVisibleTo } from "@/lib/demo/settings/access";
describe("PDF corrections", () => {
  it("credits are green and debits red", () => { expect(amountDirectionClass(244550)).toBe("text-credit"); expect(amountDirectionClass(-315950)).toBe("text-destructive"); });
  it("underpaid funds never settle", () => { const r = reconcileTransfer(100000, 60000); expect(r.settledMinor).toBe(0); expect(r.suspenseMinor).toBe(60000); });
  it("uncompleted underpayments reverse in full at 30 minutes", () => { const r = reconcileTransfer(100000, 60000, 30); expect(r.state).toBe("Reversed"); expect(r.refundMinor).toBe(60000); expect(r.suspenseMinor).toBe(0); });
  it("overpayments settle only the order value and refund excess", () => { const r = reconcileTransfer(100000, 110000); expect(r.settledMinor).toBe(100000); expect(r.refundMinor).toBe(10000); });
  it("partial-payment opt-in keeps funds held beyond the default window", () => { expect(reconcileTransfer(100000, 60000, 30, true).state).toBe("Partially paid"); });
  it("logo uploads reject files above 2 MB", () => { expect(logoFileError({ type: "image/png", size: 2 * 1024 * 1024 + 1 })).toBe("Logo must be 2 MB or smaller."); });
  it("logo uploads accept PNG JPG and SVG", () => { for (const type of ["image/png", "image/jpeg", "image/svg+xml"]) expect(logoFileError({ type, size: 1024 })).toBeNull(); });
  it("account-scoped previews exclude unassigned virtual accounts", () => { expect(accountVisibleTo({ accountAccess: ["va_1"] }, "va_1")).toBe(true); expect(accountVisibleTo({ accountAccess: ["va_1"] }, "va_2")).toBe(false); });
});