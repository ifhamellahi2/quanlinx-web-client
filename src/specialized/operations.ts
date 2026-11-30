import type { POSLine, POSPayment, WorkOperationStatus } from "./domain";

export interface POSCalculation {
  subtotal: number;
  tax: number;
  total: number;
  amountReceived: number;
  change: number;
  shortfall: number;
}

export function calculatePOS(lines: POSLine[], discount: number, taxRate: number, payments: POSPayment[]): POSCalculation {
  const rounded = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
  const lineSubtotal = lines.reduce((sum, line) => sum + line.quantity * line.unitPrice - line.discount, 0);
  const subtotal = rounded(Math.max(0, lineSubtotal));
  const taxable = rounded(Math.max(0, subtotal - discount));
  const tax = rounded(taxable * taxRate / 100);
  const total = rounded(taxable + tax);
  const amountReceived = rounded(payments.reduce((sum, payment) => sum + payment.amount, 0));
  return {
    subtotal,
    tax,
    total,
    amountReceived,
    change: rounded(Math.max(0, amountReceived - total)),
    shortfall: rounded(Math.max(0, total - amountReceived)),
  };
}

export function validatePOSCheckout(lines: POSLine[], payments: POSPayment[], calculation: POSCalculation, failure?: string): string[] {
  const errors: string[] = [];
  if (!lines.length) errors.push("Add at least one product to the order.");
  if (failure) errors.push(failure);
  if (!payments.length) errors.push("Select a payment method.");
  if (calculation.shortfall > 0) errors.push(`Amount received is PKR ${calculation.shortfall} short.`);
  return errors;
}

export function resolveBarcode<T extends { id: string; sku: string; name: string }>(products: T[], barcode: string): T | undefined {
  const normalized = barcode.trim().toLowerCase();
  if (!normalized) return undefined;
  return products.find((product) =>
    product.sku.toLowerCase() === normalized
    || product.name.toLowerCase() === normalized
    || product.id.toLowerCase() === normalized,
  );
}

export function validateScan(quantity: number, duplicate: boolean, known: boolean): string | undefined {
  if (!known) return "Unknown barcode. No mock product matched this code.";
  if (!Number.isFinite(quantity) || quantity <= 0) return "Quantity must be greater than zero.";
  if (duplicate) return "Duplicate scan. This batch or serial was already captured.";
  return undefined;
}

const WORK_TRANSITIONS: Record<WorkOperationStatus, WorkOperationStatus[]> = {
  assigned: ["in_progress"],
  in_progress: ["paused", "done"],
  paused: ["in_progress"],
  done: [],
};

export function canTransitionWork(from: WorkOperationStatus, to: WorkOperationStatus): boolean {
  return WORK_TRANSITIONS[from].includes(to);
}

export function validateProductionQuantities(target: number, produced: number, rejected: number): string | undefined {
  if (produced < 0 || rejected < 0) return "Quantities cannot be negative.";
  if (produced + rejected > target) return "Produced plus rejected quantity cannot exceed the target.";
  return undefined;
}

export function reconciliationDifference(lineAmount: number, applied: number[]): number {
  return Math.round((lineAmount - applied.reduce((sum, value) => sum + value, 0) + Number.EPSILON) * 100) / 100;
}
