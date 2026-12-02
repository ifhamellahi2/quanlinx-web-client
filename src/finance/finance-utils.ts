import type { EngineRecord } from "../engine/contracts";
import { formatMoney } from "../engine/format";
import type { BadgeTone } from "../components/ui/Primitives";

export const FINANCE_CURRENCY = "PKR";

export function money(value: number, compact = false) {
  if (compact) {
    return `${FINANCE_CURRENCY} ${new Intl.NumberFormat("en-PK", {
      notation: "compact",
      maximumFractionDigits: value >= 1_000_000 ? 2 : 1,
    }).format(value)}`;
  }
  return formatMoney(value, FINANCE_CURRENCY);
}

export function textValue(value: unknown) {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") {
    const label = (value as { name?: unknown; label?: unknown }).name ?? (value as { label?: unknown }).label;
    if (label !== undefined) return String(label);
  }
  return String(value);
}

export function numberValue(value: unknown) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function recordDate(value: unknown) {
  const text = textValue(value);
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (!match) return text || "—";
  return new Intl.DateTimeFormat("en-PK", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${match[1]}-${match[2]}-${match[3]}T00:00:00Z`));
}

export function invoiceStatusTone(status: unknown): BadgeTone {
  const value = textValue(status);
  if (value === "paid") return "success";
  if (value === "overdue") return "danger";
  if (value === "posted") return "info";
  if (value === "draft") return "neutral";
  return "neutral";
}

export function invoiceStatusLabel(status: unknown) {
  const value = textValue(status);
  if (!value) return "Unknown";
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function invoiceTotal(record: EngineRecord) {
  return numberValue(record.values.amount_total);
}

export function invoiceOutstanding(record: EngineRecord) {
  return numberValue(record.values.amount_residual);
}

export function invoiceCustomer(record: EngineRecord) {
  return textValue(record.values.customer) || "Unassigned customer";
}

export function sumInvoices(records: EngineRecord[], field: "amount_total" | "amount_residual") {
  return records.reduce((sum, record) => sum + numberValue(record.values[field]), 0);
}

export function hasOverdue(record: EngineRecord) {
  return textValue(record.values.status) === "overdue";
}

export function downloadCsv(filename: string, rows: Array<Array<string | number>>) {
  const escape = (value: string | number) => {
    const text = String(value);
    return /[",\n]/.test(text) ? `"${text.replaceAll("\"", "\"\"")}"` : text;
  };
  const csv = rows.map((row) => row.map(escape).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
