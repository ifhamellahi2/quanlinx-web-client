import { describe, expect, it } from "vitest";
import { parseFieldDefinition, parseModelDefinition, parseViewDefinition } from "./metadata-schema";
import { viewRegistry } from "./registries";

const model = {
  id: "sale.order",
  label: "Sales order",
  applicationId: "sales",
  recordLabelField: "name",
  fields: [{ name: "name", label: "Order", type: "char" }],
  views: [{ id: "orders", type: "list", label: "Orders", columns: [{ field: "name" }] }],
  permissions: { canRead: true, canCreate: true, canEdit: true, canDelete: false, canExport: true, canChangeStage: false, bulkActionIds: [] },
};

describe("metadata contracts", () => {
  it("accepts valid model metadata and rejects unresolved field references", () => {
    expect(parseModelDefinition(model).id).toBe("sale.order");
    expect(() => parseModelDefinition({
      ...model,
      views: [{ id: "orders", type: "list", label: "Orders", columns: [{ field: "missing" }] }],
    })).toThrow(/unknown field/i);
  });

  it("accepts optional mobile presentation metadata and rejects unknown field references", () => {
    const parsed = parseModelDefinition({
      ...model,
      mobileList: { titleField: "name", hiddenFields: ["name"], action: "preview" },
    });
    expect(parsed.mobileList).toEqual({ titleField: "name", hiddenFields: ["name"], action: "preview" });
    expect(() => parseModelDefinition({ ...model, mobileList: { titleField: "missing" } })).toThrow(/mobile list metadata references unknown field/i);
    expect(() => parseModelDefinition({ ...model, mobileList: { onClick: "alert(1)" } })).toThrow();
  });

  it("rejects executable or unknown metadata instead of evaluating it", () => {
    expect(() => parseViewDefinition({ id: "unsafe", type: "list", label: "Unsafe", columns: [{ field: "name" }], onClick: "window.alert(1)" })).toThrow();
    expect(() => parseModelDefinition({ ...model, fields: [{ ...model.fields[0], visibleWhen: "window.location" }] })).toThrow();
  });

  it("rejects cross-references in conditions, calculations, workflow and sort metadata", () => {
    expect(() => parseModelDefinition({
      ...model,
      fields: [{ ...model.fields[0], visibleWhen: { kind: "field", field: "missing", operator: "eq", value: "x" } }],
    })).toThrow(/visibility references unknown field/i);
    expect(() => parseModelDefinition({ ...model, defaultSort: { field: "missing", direction: "asc" } })).toThrow(/unknown default sort field/i);
    expect(() => parseModelDefinition({ ...model, workflow: { field: "missing", stages: [{ id: "draft", label: "Draft" }] } })).toThrow(/unknown workflow field/i);
    expect(() => parseModelDefinition({
      ...model,
      fields: [
        ...model.fields,
        { name: "lines", label: "Lines", type: "one2many", lineItemFields: [{ name: "quantity", label: "Quantity", type: "integer" }] },
        { name: "total", label: "Total", type: "money" },
      ],
      views: [{ id: "order-form", type: "form", label: "Form", sections: [{ id: "details", label: "Details", groups: [{ id: "main", fields: ["lines", "total"] }] }], demoCalculations: [{ sourceField: "lines", sumField: "missing", targetField: "total", operation: "sum-line-values" }] }],
    })).toThrow(/sums unknown line field/i);
  });

  it("accepts serialisable widget metadata and rejects executable context values", () => {
    const parsed = parseFieldDefinition({
      name: "amount", label: "Amount", type: "money", widget: "money", currency: "PKR", precision: 2,
      defaultValue: 0, description: "Display only", validation: { min: 0, max: 100000 },
      context: { accept: ".pdf,.png", pageSize: 8 },
      visibleWhen: { kind: "context", key: "role", operator: "eq", value: "Manager" },
      relationFilter: { operator: "and", rules: [{ id: "company", field: "companyId", operator: "eq", value: "company-1" }] },
    });
    expect(parsed).toMatchObject({ widget: "money", currency: "PKR", precision: 2, defaultValue: 0 });
    expect(() => parseFieldDefinition({ name: "file", label: "File", type: "attachment", widget: "files", context: { accept: () => true } })).toThrow();
    expect(() => parseFieldDefinition({ name: "secret", label: "Secret", type: "char", visibleWhen: { kind: "context", key: "eval", operator: "eq", value: "1" } })).toThrow();
  });

  it("selects only registered renderers and safely identifies unsupported view types", () => {
    expect(viewRegistry.resolve("list")).toEqual({ supported: true, rendererId: "list" });
    expect(viewRegistry.resolve("timeline")).toEqual({ supported: false, rendererId: null });
    const unsupportedView = parseViewDefinition({ id: "timeline", type: "timeline", label: "Timeline", executable: "ignored" });
    expect(unsupportedView).toMatchObject({ type: "unsupported", originalType: "timeline" });
    expect(parseFieldDefinition({ name: "measurement", label: "Measurement", type: "custom-money" })).toMatchObject({
      type: "unsupported",
      unsupportedType: "custom-money",
    });
  });
});
