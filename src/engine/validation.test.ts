import { describe, expect, it } from "vitest";
import type { FieldDefinition, LineItemFieldDefinition } from "./contracts";
import { validateFieldValue, validateLineItems } from "./validation";

const field = (validation: NonNullable<FieldDefinition["validation"]>): FieldDefinition => ({
  name: "progress", label: "Progress", type: "integer", validation,
});

describe("structured validation", () => {
  it("validates numeric bounds and string rules with a metadata message", () => {
    const numeric = field({ min: 0, max: 100, message: "Progress must be between 0 and 100." });
    expect(validateFieldValue(numeric, 120)).toBe("Progress must be between 0 and 100.");
    expect(validateFieldValue(numeric, 50)).toBeUndefined();
    expect(validateFieldValue(numeric, undefined)).toBeUndefined();

    const code = { ...field({ pattern: "^[A-Z]{2}-\\d+$", message: "Use a valid code." }), name: "code", label: "Code" };
    expect(validateFieldValue(code, "AB-12")).toBeUndefined();
    expect(validateFieldValue(code, "ab")).toBe("Use a valid code.");
    expect(validateFieldValue({ ...code, validation: { pattern: "[", message: "Use a valid code." } }, "AB-12")).toBe("Use a valid code.");
  });

  it("validates nested line values without executing metadata", () => {
    const columns: LineItemFieldDefinition[] = [
      { name: "quantity", label: "Quantity", type: "integer" },
      { name: "unit_price", label: "Unit price", type: "money" },
      { name: "subtotal", label: "Line total", type: "money", readonly: true },
    ];
    const issues = validateLineItems(columns, [{ quantity: 1, unit_price: 3000 }, { quantity: 2 }]);
    expect(issues).toEqual([{ field: "unit_price-2", code: "required", message: "Unit price is required on line 2." }]);
    expect(validateLineItems(columns, [{ quantity: -1, unit_price: -5 }]).map((issue) => issue.code)).toEqual(["invalid", "invalid"]);
  });
});
