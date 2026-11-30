import { describe, expect, it } from "vitest";
import type { FieldDefinition } from "./contracts";
import { formatDateTime, formatDuration, formatFieldValue, formatMoney, formatNumber, formatPercentage, formatUnit, isNumericField, toCsv } from "./format";

const field = (options: Partial<FieldDefinition>): FieldDefinition => ({ name: "value", label: "Value", type: "char", ...options });

describe("Phase 05 formatting", () => {
  it("keeps PKR primary currency formatting and honours explicit precision", () => {
    expect(formatMoney(184500)).toBe("PKR 184,500");
    expect(formatMoney(184500.5, "PKR", 2)).toBe("PKR 184,500.50");
    expect(formatMoney(1299.99, "USD", 1)).toBe("USD 1,300.0");
    expect(formatNumber(1234567.891, 0)).toBe("1,234,568");
    expect(formatNumber(12.345, 2)).toBe("12.35");
  });

  it("formats percentages, durations, units and timezone-aware dates", () => {
    expect(formatPercentage(62)).toBe("62%");
    expect(formatPercentage(12.25, 1)).toBe("12.3%");
    expect(formatDuration(3661)).toBe("1h 1m");
    expect(formatDuration(5400)).toBe("1h 30m");
    expect(formatUnit(40, "units", 0)).toBe("40 units");
    expect(formatDateTime("2026-11-30T09:00:00.000Z", "Asia/Karachi", false)).toBe("30 Nov 2026");
    expect(formatDateTime("not-a-date")).toBe("not-a-date");
  });

  it("renders widget metadata without changing the underlying raw value", () => {
    expect(formatFieldValue(field({ type: "money", currency: "PKR", precision: 2 }), 184500.5)).toBe("PKR 184,500.50");
    expect(formatFieldValue(field({ type: "float", widget: "percentage" }), 62)).toBe("62%");
    expect(formatFieldValue(field({ type: "integer", widget: "duration" }), 3661)).toBe("1h 1m");
    expect(formatFieldValue(field({ type: "char", widget: "date-range" }), { from: "2026-12-01", to: "2026-12-18" })).toBe("2026-12-01 → 2026-12-18");
    expect(formatFieldValue(field({ type: "char", widget: "reference" }), { model: "res.partner", id: "partner-1", label: "Mehran Trading Demo" })).toBe("Mehran Trading Demo");
    expect(formatFieldValue(field({ type: "many2one", relation: { model: "res.partner", labelField: "name", cardinality: "one" } }), { id: "partner-1", name: "Mehran Trading Demo" })).toBe("Mehran Trading Demo");
    expect(formatFieldValue(field({ type: "boolean" }), false)).toBe("No");
    expect(isNumericField(field({ type: "float", widget: "percentage" }))).toBe(true);
    expect(isNumericField(field({ type: "char" }))).toBe(false);
  });

  it("exports display values as quoted CSV while leaving record values untouched", () => {
    const records = [{ balance: 184500.5, name: "Mehran, Trading" }];
    const fields = [field({ name: "balance", label: "Balance", type: "money", precision: 2 }), field({ name: "name", label: "Name", type: "char" })];
    expect(toCsv(records, fields)).toBe('"Balance","Name"\r\n"PKR 184,500.50","Mehran, Trading"');
    expect(records[0].balance).toBe(184500.5);
  });

  it("neutralizes formula-like values in engine CSV exports", () => {
    const records = [{ name: "=HYPERLINK(\"http://example.com\")", notes: "+cmd" }];
    const fields = [field({ name: "name", label: "Name", type: "char" }), field({ name: "notes", label: "Notes", type: "char" })];
    expect(toCsv(records, fields)).toBe('"Name","Notes"\r\n"\'=HYPERLINK(""http://example.com"")","\'+cmd"');
  });
});
