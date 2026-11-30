import type { LineItemFieldDefinition, LineTotals } from "./contracts";

export interface MockCalculationOptions {
  discountField?: string;
  taxField?: string;
  taxRate?: number;
  subtotalField?: string;
}

/**
 * Demonstration-only line arithmetic. The future Odoo provider remains authoritative
 * for final amounts, rounding, tax rules and workflow validation.
 */
export function calculateLineTotals(
  value: unknown,
  fields: LineItemFieldDefinition[],
  options: MockCalculationOptions = {},
): LineTotals {
  const lines = (Array.isArray(value) ? value : []).filter((line) => line && typeof line === "object")
    .map((line) => ({ ...(line as Record<string, unknown>) }));
  const subtotalField = options.subtotalField ?? fields.find((field) => field.compute)?.name;
  const discountField = options.discountField ?? "discount";
  const taxField = options.taxField ?? "tax";
  let subtotal = 0;
  let discount = 0;
  for (const line of lines) {
    for (const field of fields) {
      if (field.compute?.operation !== "multiply") continue;
      const [left, right] = field.compute.fields;
      const product = Number(line[left] ?? 0) * Number(line[right] ?? 0);
      line[field.name] = Number.isFinite(product) ? product : 0;
    }
    const lineSubtotal = Number(subtotalField ? line[subtotalField] ?? 0 : line.amount_total ?? 0) || 0;
    subtotal += lineSubtotal;
    const discountValue = Number(line[discountField] ?? 0) || 0;
    discount += discountValue > 0 && discountValue <= 100 ? lineSubtotal * discountValue / 100 : discountValue;
    if (!Object.prototype.hasOwnProperty.call(line, taxField)) line[taxField] = 0;
  }
  const taxable = Math.max(0, subtotal - discount);
  const tax = options.taxRate && options.taxRate > 0 ? taxable * options.taxRate / 100 : 0;
  return { lines, subtotal, discount, tax, total: taxable + tax };
}
