import { describe, expect, it } from "vitest";
import { calculateLineTotals } from "./calculations";
import type { LineItemFieldDefinition } from "./contracts";

const columns: LineItemFieldDefinition[] = [
  { name: "product", label: "Product", type: "many2one" },
  { name: "quantity", label: "Quantity", type: "integer" },
  { name: "unit_price", label: "Unit price", type: "money" },
  { name: "discount", label: "Discount %", type: "percentage" },
  { name: "subtotal", label: "Line total", type: "money", readonly: true, compute: { operation: "multiply", fields: ["quantity", "unit_price"] } },
];

describe("mock line calculations", () => {
  it("computes subtotal, percentage discount, tax and total from metadata only", () => {
    const result = calculateLineTotals([{ quantity: 2, unit_price: 3000, discount: 10 }], columns, { taxRate: 17 });
    expect(result.lines[0].subtotal).toBe(6000);
    expect(result.subtotal).toBe(6000);
    expect(result.discount).toBe(600);
    expect(result.tax).toBeCloseTo(918);
    expect(result.total).toBeCloseTo(6318);
  });

  it("supports custom discount and subtotal field names", () => {
    const result = calculateLineTotals([{ qty: 3, price: 100, rebate: 5, line_total: 300 }], columns, { discountField: "rebate", subtotalField: "line_total" });
    expect(result.discount).toBe(15);
    expect(result.subtotal).toBe(300);
  });

  it("keeps raw input untouched and tolerates non-numeric values", () => {
    const raw = [{ quantity: "many", unit_price: 3000 }];
    const result = calculateLineTotals(raw, columns);
    expect(result.lines[0].subtotal).toBe(0);
    expect(raw[0]).not.toHaveProperty("subtotal");
    expect(calculateLineTotals(undefined, columns).total).toBe(0);
  });
});
