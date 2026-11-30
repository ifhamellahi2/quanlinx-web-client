import { describe, expect, it } from "vitest";
import type { POSLine } from "./domain";
import { calculatePOS, canTransitionWork, reconciliationDifference, resolveBarcode, validatePOSCheckout, validateProductionQuantities, validateScan } from "./operations";

const lines: POSLine[] = [{ productId: "p1", sku: "SKU-1", name: "Fabric", quantity: 2, unitPrice: 100, discount: 20, taxRate: 5 }];

describe("specialized calculations", () => {
  it("computes line totals, discount, tax and change", () => {
    const calculation = calculatePOS(lines, 30, 5, [{ method: "cash", amount: 300 }]);
    expect(calculation.subtotal).toBe(180);
    expect(calculation.tax).toBeCloseTo(7.5, 2);
    expect(calculation.total).toBeCloseTo(157.5, 2);
    expect(calculation.change).toBeCloseTo(142.5, 2);
    expect(calculation.shortfall).toBe(0);
  });

  it("blocks incomplete or deliberately failing checkouts", () => {
    const calculation = calculatePOS(lines, 0, 0, []);
    expect(validatePOSCheckout(lines, [], calculation)).toContain("Select a payment method.");
    expect(validatePOSCheckout([], [{ method: "cash", amount: 10 }], calculatePOS([], 0, 0, []))).toContain("Add at least one product to the order.");
    expect(validatePOSCheckout(lines, [{ method: "cash", amount: 1 }], calculatePOS(lines, 0, 0, [{ method: "cash", amount: 1 }]), "Terminal offline")).toContain("Terminal offline");
  });

  it("resolves barcodes and rejects invalid scans", () => {
    const products = [{ id: "p1", sku: "FAB-COT-040", name: "Cotton fabric" }];
    expect(resolveBarcode(products, " fab-cot-040 ")?.id).toBe("p1");
    expect(resolveBarcode(products, "unknown")).toBeUndefined();
    expect(validateScan(1, false, false)).toMatch(/Unknown barcode/);
    expect(validateScan(0, false, true)).toMatch(/Quantity/);
    expect(validateScan(1, true, true)).toMatch(/Duplicate/);
    expect(validateScan(1, false, true)).toBeUndefined();
  });

  it("enforces work transitions, production quantities and partial-match differences", () => {
    expect(canTransitionWork("assigned", "done")).toBe(false);
    expect(canTransitionWork("assigned", "in_progress")).toBe(true);
    expect(canTransitionWork("done", "paused")).toBe(false);
    expect(validateProductionQuantities(100, 80, 30)).toMatch(/cannot exceed/);
    expect(validateProductionQuantities(100, 80, 20)).toBeUndefined();
    expect(reconciliationDifference(100, [40, 39.5])).toBe(20.5);
  });
});
