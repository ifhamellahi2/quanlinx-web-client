import { beforeEach, describe, expect, it } from "vitest";
import { specializedWorkspaceProvider } from "./workspace-provider";
import { resetSpecializedState } from "./state";

beforeEach(() => resetSpecializedState());

describe("specialized workspace provider", () => {
  it("runs a company-isolated POS session, checkout and return", async () => {
    const session = await specializedWorkspaceProvider.openPOSSession({
      companyId: "company-1", registerId: "register-main", registerName: "Main counter", openingCash: 10000,
    });
    const products = await specializedWorkspaceProvider.listProducts("company-1", "FAB-COT");
    expect(products[0]).toMatchObject({ sku: "FAB-COT-040" });

    const order = await specializedWorkspaceProvider.savePOSOrder({
      companyId: "company-1", sessionId: session.id, reference: "", customerName: "Walk-in customer",
      lines: [{ productId: products[0].id, sku: products[0].sku, name: products[0].name, quantity: 2, unitPrice: products[0].price, discount: 0, taxRate: 0 }],
      payments: [{ method: "cash", amount: products[0].price * 2 }], discount: 0, taxRate: 0,
      subtotal: products[0].price * 2, tax: 0, total: products[0].price * 2, amountReceived: products[0].price * 2,
      change: 0, status: "completed",
    });
    expect(order.total).toBe(products[0].price * 2);
    expect((await specializedWorkspaceProvider.listPOSOrders("company-1")).some((item) => item.id === order.id)).toBe(true);
    expect((await specializedWorkspaceProvider.listPOSOrders("company-2")).some((item) => item.id === order.id)).toBe(false);

    const returned = await specializedWorkspaceProvider.createPOSReturn({
      companyId: "company-1", orderId: order.id, lines: [{ productId: products[0].id, quantity: 1, amount: products[0].price }],
    });
    expect(returned.total).toBe(products[0].price);
    await expect(specializedWorkspaceProvider.createPOSReturn({
      companyId: "company-1", orderId: order.id, lines: [{ productId: products[0].id, quantity: 99, amount: 1 }],
    })).rejects.toThrow(/within the original/);
  });

  it("rejects duplicate scans, supports undo and isolates operations by company", async () => {
    const input = {
      companyId: "company-1", barcode: "FAB-COT-040", productId: "product-1", productName: "Cotton fabric · 40s",
      quantity: 1, operation: "incoming" as const, location: "Karachi",
    };
    await specializedWorkspaceProvider.recordScan(input);
    await expect(specializedWorkspaceProvider.recordScan(input)).rejects.toThrow(/Duplicate scan/);
    expect((await specializedWorkspaceProvider.snapshot()).scans.filter((scan) => scan.companyId === "company-1")).toHaveLength(1);
    await specializedWorkspaceProvider.undoLastScan("company-1", "incoming");
    await expect(specializedWorkspaceProvider.completeScanOperation("company-1", "incoming")).rejects.toThrow(/at least one scan/);
  });

  it("enforces manufacturing transitions and quantity limits", async () => {
    const operations = await specializedWorkspaceProvider.listWorkOperations("company-3");
    const operation = operations[0];
    await expect(specializedWorkspaceProvider.transitionWorkOperation(operation.id, "done")).rejects.toThrow(/Cannot change assigned to done/);
    const started = await specializedWorkspaceProvider.transitionWorkOperation(operation.id, "in_progress");
    expect(started.status).toBe("in_progress");
    await expect(specializedWorkspaceProvider.updateWorkOperation(operation.id, { producedQuantity: operation.targetQuantity + 1 })).rejects.toThrow(/cannot exceed the target/);
    expect((await specializedWorkspaceProvider.updateWorkOperation(operation.id, { producedQuantity: 10, rejectedQuantity: 2, scrap: 2 })).producedQuantity).toBe(10);
  });

  it("validates reconciliation differences before confirmation", async () => {
    const data = await specializedWorkspaceProvider.listReconciliationData("company-1");
    const line = data.lines.find((item) => item.id === "stmt-1")!;
    const invoice = data.candidates.find((candidate) => candidate.type === "invoice" && candidate.amount <= line.amount)!;
    const matched = await specializedWorkspaceProvider.matchReconciliation({
      companyId: "company-1", journalId: "bank-hbl", lineId: "stmt-1",
      matches: [{ recordId: invoice.id, recordType: invoice.type, reference: invoice.reference, applied: invoice.amount - 1 }],
    });
    expect(matched.difference).toBe(1);
    expect(matched.matches[0].reference).toBe(invoice.reference);
    await expect(specializedWorkspaceProvider.setReconciliationConfirmed(matched.id, true)).rejects.toThrow(/remaining difference/);
    const exact = await specializedWorkspaceProvider.matchReconciliation({
      companyId: "company-1", journalId: "bank-hbl", lineId: "stmt-2",
      matches: [{ recordId: invoice.id, recordType: invoice.type, reference: invoice.reference, applied: 94000 }],
    });
    expect((await specializedWorkspaceProvider.setReconciliationConfirmed(exact.id, true)).confirmedAt).toBeTruthy();
  });

  it("persists customization per company and restores defaults", async () => {
    const original = await specializedWorkspaceProvider.getCustomization("company-1", "res.partner");
    const changed = { ...original, menuLabel: "Custom contacts", savedViewName: "Review" };
    await specializedWorkspaceProvider.saveCustomization(changed);
    expect((await specializedWorkspaceProvider.getCustomization("company-1", "res.partner")).menuLabel).toBe("Custom contacts");
    expect((await specializedWorkspaceProvider.getCustomization("company-2", "res.partner")).menuLabel).toBe("Contacts");
    await specializedWorkspaceProvider.resetCustomization("company-1", "res.partner");
    expect((await specializedWorkspaceProvider.getCustomization("company-1", "res.partner")).menuLabel).toBe("Contacts");
  });

  it("classifies unsafe document uploads as unsafe metadata", async () => {
    const document = await specializedWorkspaceProvider.addDocument({
      companyId: "company-1", name: "bad.html", folderId: "folder-root", category: "uploads", tags: [],
      kind: "unsafe", fileName: "bad.html", mimeType: "text/html", size: 128, origin: "simulated",
    });
    expect(document.kind).toBe("unsafe");
    expect((await specializedWorkspaceProvider.listDocuments("company-2")).documents.some((item) => item.id === document.id)).toBe(false);
  });
});
