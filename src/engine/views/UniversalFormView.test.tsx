import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { EngineDataProvider, EngineRecord, FormViewDefinition, ModelDefinition } from "../contracts";
import { UniversalFormView } from "./UniversalFormView";

const model: ModelDefinition = {
  id: "res.partner",
  label: "Contact",
  applicationId: "contacts",
  recordLabelField: "name",
  fields: [
    { name: "name", label: "Name", type: "char", required: true },
    { name: "type", label: "Contact type", type: "selection", required: true, options: [{ value: "Customer", label: "Customer" }, { value: "Supplier", label: "Supplier" }] },
    { name: "supplier_code", label: "Supplier code", type: "char", requiredWhen: { kind: "field", field: "type", operator: "eq", value: "Supplier" }, visibleWhen: { kind: "field", field: "type", operator: "eq", value: "Supplier" } },
    { name: "balance", label: "Balance", type: "money", readonly: true },
    { name: "email", label: "Email", type: "email" },
  ],
  views: [],
  permissions: { canRead: true, canCreate: true, canEdit: true, canDelete: false, canExport: false, canChangeStage: false, bulkActionIds: [] },
};

const view: FormViewDefinition = {
  id: "contact-form",
  type: "form",
  label: "Contact",
  allowDuplicate: true,
  sections: [
    { id: "main", label: "Contact details", groups: [{ id: "identity", fields: ["name", "type", "supplier_code", "balance", "email"] }] },
  ],
};

const record: EngineRecord = {
  id: "contact-1",
  model: "res.partner",
  values: { name: "Ayesha Rahman", type: "Customer", supplier_code: "", balance: 184500, email: "ayesha@example.test" },
};

const labModel: ModelDefinition = {
  ...model,
  id: "demo.widget-lab",
  label: "Field lab",
  recordLabelField: "name",
  fields: [
    { name: "name", label: "Name", type: "char", required: true },
    { name: "priority", label: "Priority", type: "selection", widget: "priority", defaultValue: "Normal", options: [{ value: "Normal", label: "Normal" }, { value: "High", label: "High" }] },
    { name: "manager_note", label: "Manager note", type: "char", visibleWhen: { kind: "context", key: "role", operator: "eq", value: "Manager" } },
    { name: "locked", label: "Locked", type: "char", widget: "char", readonlyWhen: { kind: "context", key: "companyId", operator: "eq", value: "company-2" } },
    { name: "score", label: "Score", type: "integer", validation: { min: 0, max: 100, message: "Score must be between 0 and 100." } },
    { name: "future", label: "Future widget", type: "char", widget: "hologram" },
  ],
};

const labView: FormViewDefinition = {
  ...view,
  id: "lab-form",
  sections: [{ id: "main", label: "Lab", groups: [{ id: "fields", fields: ["name", "priority", "manager_note", "locked", "score", "future"] }] }],
};

function providerStub(overrides: Partial<Pick<EngineDataProvider, "create" | "update" | "duplicate">> = {}) {
  return {
    create: vi.fn(async (_modelId: string, values: Record<string, unknown>) => ({ record: { id: "new-1", model: "res.partner", values } })),
    update: vi.fn(async (_modelId: string, id: EngineRecord["id"], values: Record<string, unknown>) => ({ record: { id, model: "res.partner", values } })),
    duplicate: vi.fn(async () => ({ record: { id: "copy-1", model: "res.partner", values: { ...record.values, name: "Copy of Ayesha Rahman" } } })),
    ...overrides,
  };
}

describe("UniversalFormView", () => {
  it("uses read-first presentation and only exposes conditional fields when their condition matches", async () => {
    const user = userEvent.setup();
    const provider = providerStub();
    render(<UniversalFormView model={model} view={view} record={record} provider={provider} />);

    expect(screen.getByText("Ayesha Rahman")).toBeInTheDocument();
    expect(screen.getByText("PKR 184,500")).toBeInTheDocument();
    expect(screen.queryByText("Supplier code")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.selectOptions(screen.getByLabelText(/Contact type/), "Supplier");
    expect(screen.getByLabelText(/Supplier code/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByText("Supplier code is required.")).toBeInTheDocument();
    expect(provider.update).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/Supplier code/), "SUP-77");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(provider.update).toHaveBeenCalledWith("res.partner", "contact-1", expect.objectContaining({ type: "Supplier", supplier_code: "SUP-77" }), undefined, undefined));
    expect(screen.getByText("Ayesha Rahman")).toBeInTheDocument();
  });

  it("maps backend validation issues to field feedback", async () => {
    const user = userEvent.setup();
    const provider = providerStub({
      create: vi.fn(async () => ({ errors: [{ field: "name", code: "duplicate", message: "That contact already exists." }] })),
    });
    render(<UniversalFormView model={model} view={view} provider={provider} initialMode="create" />);
    await user.type(screen.getByLabelText(/Name/), "Ayesha Rahman");
    await user.selectOptions(screen.getByLabelText(/Contact type/), "Customer");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("That contact already exists.")).toBeInTheDocument();
    expect(provider.create).toHaveBeenCalledWith("res.partner", expect.objectContaining({ name: "Ayesha Rahman", type: "Customer" }), undefined, undefined);
    expect(provider.create).toHaveBeenCalledOnce();
  });

  it("protects dirty forms from discarding changes without confirmation", async () => {
    const user = userEvent.setup();
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<UniversalFormView model={model} view={view} record={record} provider={providerStub()} />);
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.clear(screen.getByLabelText(/Name/));
    await user.type(screen.getByLabelText(/Name/), "Changed name");
    await user.click(screen.getByRole("button", { name: "Discard" }));
    expect(screen.getByLabelText(/Name/)).toHaveValue("Changed name");
    expect(confirm).toHaveBeenCalledWith("Discard your unsaved changes?");
    confirm.mockRestore();
  });

  it("calculates demonstration line subtotals and totals without treating them as editable business logic", async () => {
    const user = userEvent.setup();
    const orderModel: ModelDefinition = {
      ...model,
      id: "sale.order",
      label: "Sales order",
      recordLabelField: "name",
      fields: [
        { name: "name", label: "Order", type: "char", required: true, generated: true, readonly: true },
        { name: "line_items", label: "Order lines", type: "one2many", relation: { model: "product.product", labelField: "name", cardinality: "many" }, lineItemFields: [
          { name: "product", label: "Product", type: "many2one", relation: { model: "product.product", labelField: "name", cardinality: "one" } },
          { name: "quantity", label: "Quantity", type: "integer" },
          { name: "unit_price", label: "Unit price", type: "money" },
          { name: "subtotal", label: "Line total", type: "money", readonly: true, compute: { operation: "multiply", fields: ["quantity", "unit_price"] } },
        ] },
        { name: "amount_total", label: "Order total", type: "money", readonly: true, writable: false },
      ],
    };
    const orderView: FormViewDefinition = {
      ...view,
      id: "order-form",
      demoCalculations: [{ sourceField: "line_items", sumField: "subtotal", targetField: "amount_total", operation: "sum-line-values" }],
      sections: [{ id: "order", label: "Order", groups: [{ id: "main", fields: ["name", "line_items", "amount_total"] }] }],
    };
    const provider = providerStub({
      create: vi.fn(async (_id: string, values: Record<string, unknown>) => ({ record: { id: "so-new", model: "sale.order", values } })),
    });
    render(<UniversalFormView
      model={orderModel}
      view={orderView}
      provider={provider}
      initialMode="create"
      relationOptions={{ line_items: [{ value: "product-1", label: "Cotton cloth" }] }}
    />);
    await user.click(screen.getByRole("button", { name: "Add line" }));
    await user.selectOptions(screen.getByLabelText("Product for line 1"), "product-1");
    await user.type(screen.getByLabelText("Quantity for line 1"), "2");
    await user.type(screen.getByLabelText("Unit price for line 1"), "3000");
    expect(screen.getAllByText("PKR 6,000")).toHaveLength(2);
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(provider.create).toHaveBeenCalledWith("sale.order", expect.objectContaining({
      amount_total: 6000,
      line_items: [expect.objectContaining({ quantity: 2, unit_price: 3000, subtotal: 6000 })],
    }), undefined, undefined));
  });

  it("applies metadata defaults, structured validation and visible fallbacks in forms", async () => {
    const user = userEvent.setup();
    const provider = providerStub();
    render(<UniversalFormView model={labModel} view={labView} provider={provider} initialMode="create" role="Member" companyId="company-1" />);
    expect((screen.getByLabelText("Priority") as HTMLSelectElement).value).toBe("Normal");
    expect(screen.queryByText("Manager note")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Locked")).toBeEnabled();
    expect(screen.getByText(/Unsupported field or widget: hologram/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByText("Name is required.")).toBeInTheDocument();
    expect(provider.create).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/Name/), "Walkthrough");
    await user.type(screen.getByLabelText("Score"), "120");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByText("Score must be between 0 and 100.")).toBeInTheDocument();
    expect(provider.create).not.toHaveBeenCalled();
  });

  it("gates visibility and read-only state on structured role and company conditions", () => {
    render(<UniversalFormView model={labModel} view={labView} provider={providerStub()} initialMode="create" role="Manager" companyId="company-2" />);
    expect(screen.getByText("Manager note")).toBeInTheDocument();
    expect(document.querySelector("#locked")?.tagName).toBe("OUTPUT");
  });
});
