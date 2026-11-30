import type { DisplayFormat, FieldDefinition } from "./contracts";
import { sanitizeCsvCell } from "../specialized/csv";

const dateFormatter = new Intl.DateTimeFormat("en-PK", { day: "numeric", month: "short", year: "numeric" });
const dateTimeFormatter = new Intl.DateTimeFormat("en-PK", { dateStyle: "medium", timeStyle: "short" });
const numberFormatters = new Map<string, Intl.NumberFormat>();
const timeZoneFormatters = new Map<string, Intl.DateTimeFormat>();

function isRelation(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function formatNumber(value: number, precision?: number, locale = "en-PK") {
  const key = `${locale}|${precision ?? "auto"}`;
  let formatter = numberFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, precision === undefined
      ? { maximumFractionDigits: 2 }
      : { minimumFractionDigits: precision, maximumFractionDigits: precision });
    numberFormatters.set(key, formatter);
  }
  return formatter.format(value);
}

export function formatMoney(value: number, currency = "PKR", precision?: number) {
  return `${currency} ${formatNumber(value, precision)}`;
}

export function formatPercentage(value: number, precision?: number) {
  return `${formatNumber(value, precision)}%`;
}

export function formatDuration(seconds: number) {
  const total = Math.max(0, Math.round(Number.isFinite(seconds) ? seconds : 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  return [hours ? `${hours}h` : "", minutes || !hours ? `${minutes}m` : ""].filter(Boolean).join(" ");
}

export function formatUnit(value: number, unit = "", precision?: number) {
  return `${formatNumber(value, precision)}${unit ? ` ${unit}` : ""}`;
}

export function formatDateTime(value: string, timeZone?: string, withTime = true) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  if (!timeZone) return (withTime ? dateTimeFormatter : dateFormatter).format(date);
  const key = `${timeZone}|${withTime}`;
  let formatter = timeZoneFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-PK", {
      day: "numeric", month: "short", year: "numeric",
      ...(withTime ? { hour: "numeric", minute: "2-digit", timeZoneName: "short" as const } : {}),
      timeZone,
    });
    timeZoneFormatters.set(key, formatter);
  }
  return formatter.format(date);
}

export function formatFieldValue(field: FieldDefinition, value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  const widget = field.widget ?? "";
  const widgetFormat = ["integer", "decimal", "currency", "percentage", "date", "datetime", "boolean"].includes(widget) ? widget as DisplayFormat : undefined;
  const format = field.format ?? (field.type === "money" ? "currency" : widgetFormat ?? field.type);

  if (widget === "reference" && value && typeof value === "object") {
    return String((value as Record<string, unknown>).label ?? (value as Record<string, unknown>).id ?? "—");
  }
  if (widget === "date-range" && value && typeof value === "object") {
    const range = value as { from?: string; to?: string };
    return `${range.from || "—"} → ${range.to || "—"}`;
  }
  if (widget === "duration" && typeof value === "number") return formatDuration(value);
  if (field.type === "many2many" || field.type === "one2many") {
    const values = Array.isArray(value) ? value : [value];
    return values.map((entry) => isRelation(entry)
      ? String(entry[field.relation?.labelField ?? "name"] ?? entry.id ?? "")
      : String(entry)).filter(Boolean).join(", ");
  }
  if (field.type === "many2one" || format === "relation") {
    if (isRelation(value)) return String(value[field.relation?.labelField ?? "name"] ?? value.id ?? "—");
  }
  if (format === "boolean") return value ? "Yes" : "No";
  if (format === "currency" && typeof value === "number") return formatMoney(value, field.currency, field.precision);
  if (format === "percentage" && typeof value === "number") return formatPercentage(value, field.precision);
  if ((format === "integer" || format === "decimal" || field.type === "integer" || field.type === "float") && typeof value === "number") {
    return formatNumber(value, field.precision);
  }
  if ((format === "date" || format === "datetime" || field.type === "date" || field.type === "datetime") && typeof value === "string") {
    return formatDateTime(value, field.timezone, format === "datetime" || field.type === "datetime");
  }
  return String(value);
}

export function isNumericField(field: FieldDefinition): boolean {
  return ["integer", "float", "money"].includes(field.type)
    || ["integer", "decimal", "currency", "percentage"].includes(field.format ?? "");
}

export function toCsv(records: Array<Record<string, unknown>>, fields: FieldDefinition[]): string {
  const escape = (value: unknown) => `"${sanitizeCsvCell(value).replaceAll('"', '""')}"`;
  const header = fields.map((field) => escape(field.label)).join(",");
  const rows = records.map((record) => fields.map((field) => escape(formatFieldValue(field, record[field.name]))).join(","));
  return [header, ...rows].join("\r\n");
}
