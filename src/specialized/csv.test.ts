import { describe, expect, it } from "vitest";
import { parseCsv, sanitizeCsvCell, toSafeCsv } from "./csv";

describe("specialized CSV handling", () => {
  it("parses quoted fields, escaped quotes and CRLF rows", () => {
    const result = parseCsv("name,note\r\n\"Doe, Jane\",\"He said \"\"hello\"\"\"\r\n");
    expect(result.headers).toEqual(["name", "note"]);
    expect(result.rows).toEqual([["Doe, Jane", "He said \"hello\""]]);
    expect(result.errors).toEqual([]);
  });

  it("reports malformed rows without throwing", () => {
    const result = parseCsv("name,email\nOnly one\n");
    expect(result.errors.some((error) => error.includes("has 1 columns"))).toBe(true);
    expect(parseCsv("   ").errors).toContain("The file has no readable rows.");
  });

  it("neutralizes spreadsheet formulas but keeps negative numbers numeric", () => {
    expect(sanitizeCsvCell("=HYPERLINK(\"http://example.com\")")).toMatch(/^'/);
    expect(sanitizeCsvCell("+cmd")).toBe("'+cmd");
    expect(sanitizeCsvCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(sanitizeCsvCell("-1250")).toBe("-1250");
    expect(sanitizeCsvCell("Mehran Trading")).toBe("Mehran Trading");
  });

  it("quotes and escapes exported cells safely", () => {
    const csv = toSafeCsv(["name", "formula"], [["Doe, Jane", "=1+1"]]);
    expect(csv).toBe("\"name\",\"formula\"\r\n\"Doe, Jane\",\"'=1+1\"\r\n");
  });
});
