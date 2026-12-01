/**
 * The commerce half of the shared simulation layer must stay interconnected: the money a
 * payment link, invoice or order shows is literally the same ledger row Transactions shows,
 * and POS receipts must never be recorded as payments as well as sales.
 */
import { describe, it, expect } from "vitest";
import { generateDataset, getDataset } from "@/lib/sim/dataset";
import { totals } from "@/lib/demo/order-model";
import { invoiceTotals } from "@/lib/demo/invoice-model";

describe("commerce records and the shared ledger", () => {
  const live = getDataset("live");
  const linkIds = new Set(live.paymentLinks.map((l) => l.id));
  const invoiceIds = new Set(live.invoices.map((r) => r.id));
  const orderIds = new Set(live.orders.map((o) => o.id));
  const accountIds = new Set(live.virtualAccounts.map((a) => a.id));

  it("every commerce reference on a ledger row points at a real record", () => {
    for (const e of live.ledger) {
      if (e.linkId) expect(linkIds.has(e.linkId), `link ${e.linkId}`).toBe(true);
      if (e.invoiceId) expect(invoiceIds.has(e.invoiceId), `invoice ${e.invoiceId}`).toBe(true);
      if (e.orderId) expect(orderIds.has(e.orderId), `order ${e.orderId}`).toBe(true);
      if (e.virtualAccountId) expect(accountIds.has(e.virtualAccountId), `account ${e.virtualAccountId}`).toBe(true);
    }
  });

  it("every payment a link shows is a ledger row that points back to it", () => {
    const byId = new Map(live.ledger.map((e) => [e.id, e]));
    let checked = 0;
    for (const link of live.paymentLinks) {
      for (const p of link.payments) {
        const row = byId.get(p.reference);
        expect(row, `ledger row for ${p.reference}`).toBeDefined();
        expect(row!.linkId).toBe(link.id);
        expect(row!.amount).toBe(p.amount);
        expect(row!.currency).toBe(link.currency);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(50);
  });

  it("every payment an invoice shows is a ledger row that points back to it", () => {
    const byId = new Map(live.ledger.map((e) => [e.id, e]));
    let checked = 0;
    for (const r of live.invoices) {
      for (const p of r.payments) {
        const row = byId.get(p.reference);
        expect(row, `ledger row for ${p.reference}`).toBeDefined();
        expect(row!.invoiceId).toBe(r.id);
        expect(row!.amount).toBe(p.amount);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(20);
  });

  it("a paid invoice never collected more than its own total", () => {
    for (const r of live.invoices) {
      const paid = r.payments.reduce((s, p) => s + p.amount, 0);
      expect(paid, `invoice ${r.id}`).toBeLessThanOrEqual(invoiceTotals(r).total + 0.01);
    }
  });

  it("every paid order collected exactly its order total", () => {
    const byOrder = new Map<string, number>();
    for (const e of live.ledger) {
      if (!e.orderId) continue;
      byOrder.set(e.orderId, (byOrder.get(e.orderId) ?? 0) + e.amount);
    }
    let checked = 0;
    for (const o of live.orders) {
      if (o.payment !== "Paid") {
        expect(byOrder.has(o.id), `unpaid order ${o.id} has no payment`).toBe(false);
        continue;
      }
      expect(byOrder.get(o.id), `order ${o.id} payment`).toBeCloseTo(totals(o).total, 2);
      checked++;
    }
    expect(checked).toBeGreaterThan(30);
  });

  it("POS receipts are sales, never extra ledger payments", () => {
    const saleIds = new Set(live.posSales.map((s) => s.id));
    for (const e of live.ledger) {
      if (e.orderId) expect(saleIds.has(e.orderId), `order ${e.orderId} is not a POS receipt`).toBe(false);
    }
    // Receipts still exist as their own records, and their totals add up.
    for (const s of live.posSales) {
      expect(s.total).toBeCloseTo(s.subtotal - s.discount + s.vat, 2);
    }
  });

  it("a virtual account only shows collections the ledger recorded through it", () => {
    const byId = new Map(live.ledger.map((e) => [e.id, e]));
    for (const a of live.virtualAccounts) {
      for (const t of a.transactions) {
        const row = byId.get(t.reference);
        expect(row, `ledger row for ${t.reference}`).toBeDefined();
        expect(row!.virtualAccountId).toBe(a.id);
        expect(row!.amount).toBe(t.amount);
      }
    }
    const withCollections = live.virtualAccounts.filter((a) => a.transactions.length > 0);
    expect(withCollections.length).toBeGreaterThan(0);
  });

  it("commerce records are deterministic for a given seed", () => {
    const a = generateDataset("live");
    const b = generateDataset("live");
    expect(a.paymentLinks.length).toBe(b.paymentLinks.length);
    expect(a.paymentLinks[10]).toEqual(b.paymentLinks[10]);
    expect(a.invoices[12]).toEqual(b.invoices[12]);
    expect(a.orders[50]).toEqual(b.orders[50]);
    expect(a.posSales[5]).toEqual(b.posSales[5]);
    expect(a.virtualAccounts[30]).toEqual(b.virtualAccounts[30]);
  });

  it("keeps commerce in one currency per record and never mixes currencies", () => {
    for (const o of live.orders) {
      // Orders are NGN-only; a USD row would silently sum two currencies.
      const rows = live.ledger.filter((e) => e.orderId === o.id);
      for (const r of rows) expect(r.currency).toBe("NGN");
    }
    for (const l of live.paymentLinks) {
      for (const r of live.ledger.filter((e) => e.linkId === l.id)) expect(r.currency).toBe(l.currency);
    }
  });

  it("appends generated records after the original literal ones", () => {
    // The original nine invoices and nine links keep their identities for existing screens.
    expect(live.invoices[0]!.id).toBe("GRV-INV-1041");
    expect(live.invoices[8]!.id).toBe("GRV-INV-1049");
    expect(live.paymentLinks[0]!.id).toBe("link_0");
    expect(live.paymentLinks[8]!.id).toBe("link_sub_2");
    expect(live.invoices.length).toBeGreaterThan(9);
    expect(live.paymentLinks.length).toBeGreaterThan(9);
    expect(live.orders.length).toBeGreaterThan(40);
    // Generated invoice numbers continue the sequence without colliding.
    const numbers = live.invoices.map((r) => Number(r.id.slice(8)));
    expect(new Set(numbers).size).toBe(numbers.length);
  });
});
