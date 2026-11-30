import { useState, type ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { FieldDefinition } from "../contracts";
import { FieldControl } from "../fields/FieldControl";
import type { FieldRendererProps } from "../registries";

const base = (options: Partial<FieldDefinition>): FieldDefinition => ({ name: "value", label: "Value", type: "char", ...options });

function Stateful({ field, initial, ...rest }: { field: FieldDefinition; initial: unknown } & Omit<FieldRendererProps, "field" | "value">): ReactNode {
  const [value, setValue] = useState(initial);
  return <FieldControl field={field} value={value} {...rest} onChange={(next) => { setValue(next); rest.onChange?.(next); }} />;
}

const productOptions = [{ value: "product-1", label: "Cotton fabric" }, { value: "product-2", label: "Wheat flour" }];
const lineField = base({
  name: "lines", label: "Mock lines", type: "one2many", widget: "line-items", currency: "PKR",
  context: { taxRate: 10, discountField: "discount", subtotalField: "subtotal" },
  lineItemFields: [
    { name: "product", label: "Product", type: "many2one" },
    { name: "quantity", label: "Quantity", type: "integer" },
    { name: "unit_price", label: "Unit price", type: "money" },
    { name: "discount", label: "Discount %", type: "percentage" },
    { name: "subtotal", label: "Line total", type: "money", readonly: true, compute: { operation: "multiply", fields: ["quantity", "unit_price"] } },
  ],
});

describe("Phase 05 widgets", () => {
  it("searches, selects, clears and opens relational records using labelled options", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onOpenRelated = vi.fn();
    const onCreateRelated = vi.fn();
    render(<Stateful
      field={base({ name: "customer", label: "Customer", type: "many2one", widget: "many2one", relation: { model: "res.partner", labelField: "name", cardinality: "one" } })}
      initial={{ id: "partner-1", name: "Mehran Trading Demo" }}
      options={[{ value: "partner-1", label: "Mehran Trading Demo" }, { value: "partner-2", label: "Crescent Looms Demo" }]}
      onChange={onChange} onOpenRelated={onOpenRelated} onCreateRelated={onCreateRelated}
    />);
    await user.click(screen.getByRole("button", { name: "Open record" }));
    expect(onOpenRelated).toHaveBeenCalledWith("res.partner", "partner-1");
    await user.click(screen.getByRole("button", { name: "Create related record" }));
    expect(onCreateRelated).toHaveBeenCalledWith("res.partner");
    await user.type(screen.getByRole("searchbox", { name: "Search Customer" }), "Crescent");
    expect(screen.getByRole("combobox", { name: "Customer" })).not.toHaveTextContent("Mehran Trading Demo");
    await user.selectOptions(screen.getByRole("combobox", { name: "Customer" }), "partner-2");
    expect(onChange).toHaveBeenCalledWith({ id: "partner-2", name: "Crescent Looms Demo" });
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(onChange).toHaveBeenLastCalledWith("");
  });

  it("adds and removes many2many labels with readable chips", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Stateful
      field={base({ name: "labels", label: "Labels", type: "many2many", widget: "many2many", relation: { model: "demo.tag", labelField: "name", cardinality: "many" } })}
      initial={[{ id: "p1", name: "Priority" }]}
      options={[{ value: "p1", label: "Priority" }, { value: "p2", label: "Needs review" }]}
      onChange={onChange}
    />);
    expect(screen.getByRole("button", { name: "Remove Priority" })).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Add labels"), "p2");
    expect(onChange).toHaveBeenCalledWith(["p1", "p2"]);
    await user.click(screen.getByRole("button", { name: "Remove Priority" }));
    expect(onChange).toHaveBeenLastCalledWith(["p2"]);
  });

  it("adds, edits, duplicates and removes order lines with non-authoritative totals", async () => {
    const user = userEvent.setup();
    render(<Stateful field={lineField} initial={[]} options={productOptions} />);
    expect(screen.getByText(/No lines added yet/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add line" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Product is required on line 1.");
    await user.selectOptions(screen.getByLabelText("Product for line 1"), "product-1");
    await user.type(screen.getByLabelText("Quantity for line 1"), "2");
    await user.type(screen.getByLabelText("Unit price for line 1"), "3000");
    await user.type(screen.getByLabelText("Discount % for line 1"), "10");
    expect(screen.getByText("Subtotal PKR 6,000")).toBeInTheDocument();
    expect(screen.getByText("Discount PKR 600")).toBeInTheDocument();
    expect(screen.getByText("Tax PKR 540")).toBeInTheDocument();
    expect(screen.getByText("Total PKR 5,940")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Duplicate line 1" }));
    expect(screen.getByLabelText("Quantity for line 2")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Remove line 1" }));
    await user.click(screen.getByRole("button", { name: "Remove line 1" }));
    expect(screen.getByText(/No lines added yet/)).toBeInTheDocument();
    expect(screen.getByText(/future Odoo provider remains authoritative/i)).toBeInTheDocument();
  });

  it("renders read-only line items without editing controls", () => {
    render(<FieldControl field={lineField} value={[{ product: { id: "product-1", name: "Cotton fabric" }, quantity: 1, unit_price: 3000 }]} readOnly />);
    expect(screen.queryByRole("button", { name: "Add line" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Remove line 1" })).not.toBeInTheDocument();
    expect(screen.getAllByText("PKR 3,000").length).toBeGreaterThan(0);
  });

  it("renders business widgets with accessible states and metadata options", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { rerender } = render(<FieldControl field={base({
      name: "stage", label: "Stage", type: "status", widget: "status-bar",
      options: [{ value: "draft", label: "Draft" }, { value: "review", label: "Review", tone: "information" }],
    })} value="review" />);
    expect(screen.getByText("Review").closest("li")).toHaveAttribute("aria-current", "step");

    rerender(<FieldControl field={base({ name: "availability", label: "Availability", type: "integer", widget: "stock-availability", context: { threshold: 30, unit: "units" } })} value={5} />);
    expect(screen.getByText("Low stock")).toBeInTheDocument();
    expect(screen.getByText(/5 units/)).toBeInTheDocument();

    rerender(<FieldControl field={base({ name: "progress", label: "Progress", type: "float", widget: "progress" })} value={62} />);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "62");
    expect(screen.getByText("62%")).toBeInTheDocument();

    rerender(<Stateful field={base({ name: "labels", label: "Labels", type: "selection", widget: "tags", options: [{ value: "review", label: "Needs review" }] })} initial={[]} onChange={onChange} />);
    await user.click(screen.getByLabelText("Needs review"));
    expect(onChange).toHaveBeenCalledWith(["review"]);

    rerender(<FieldControl field={base({ name: "deadline", label: "Deadline", type: "date", widget: "deadline" })} value="2020-01-01" />);
    expect(screen.getByText(/overdue/)).toBeInTheDocument();
  });

  it("validates mock files by type and size and can remove an existing attachment", async () => {
    const user = userEvent.setup();
    const onError = vi.fn();
    const fileField = base({ name: "documents", label: "Documents", type: "attachment", widget: "files", context: { accept: ".pdf", maxSize: 2 * 1024 * 1024 } });
    const first = render(<FieldControl field={fileField} value={[]} onError={onError} />);
    const input = first.container.querySelector('input[type="file"]') as HTMLInputElement;
    const oversized = new File(["x"], "large.pdf", { type: "application/pdf" });
    Object.defineProperty(oversized, "size", { value: 3 * 1024 * 1024 });
    await user.upload(input, oversized);
    expect(screen.getByRole("alert")).toHaveTextContent("exceeds the 2 MB demonstration limit");
    expect(onError).toHaveBeenCalledWith("File too large.");
    fireEvent.change(input, { target: { files: [new File(["x"], "notes.txt", { type: "text/plain" })] } });
    expect(screen.getByRole("alert")).toHaveTextContent("not an accepted file type");
    expect(onError).toHaveBeenCalledWith("Unsupported file type.");

    first.unmount();
    const onChange = vi.fn();
    render(<Stateful field={fileField} initial={[{ id: "f1", name: "notes.pdf", size: 2048, type: "application/pdf", status: "demo-ready" }]} onChange={onChange} />);
    expect(screen.getByText("notes.pdf")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Remove" }));
    expect(onChange).toHaveBeenCalledWith([]);
  });

  it("adds simulated notes, mentions and follow-ups without sending anything", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const notes = render(<Stateful field={base({ name: "discussion", label: "Discussion", type: "text", widget: "comments" })} initial={[]} onChange={onChange} />);
    expect(screen.getByText("No entries yet.")).toBeInTheDocument();
    expect(screen.getByText(/No messages or notifications are sent/)).toBeInTheDocument();
    await user.type(screen.getByLabelText("Discussion message"), "Hello @amina");
    await user.click(screen.getByRole("button", { name: "Add entry" }));
    expect(onChange).toHaveBeenCalledWith([expect.objectContaining({ body: "Hello @amina · mentions: @amina", type: "note" })]);
    notes.unmount();

    render(<Stateful field={base({ name: "follow_up", label: "Next follow-up", type: "date", widget: "follow-up" })} initial={[{ id: "a1", author: "Demo user", body: "Call back", date: "2026-12-01T00:00:00.000Z", type: "follow-up" }]} onChange={onChange} />);
    await user.click(screen.getByRole("button", { name: "Mark complete" }));
    expect(onChange).toHaveBeenLastCalledWith([expect.objectContaining({ done: true })]);

    expect(screen.queryByText("1 activity entries")).not.toBeInTheDocument();
    render(<FieldControl field={base({ name: "discussion", label: "Discussion", type: "text", widget: "comments" })} value={[{ id: "a1", author: "Demo user", body: "Call back", date: "2026-12-01T00:00:00.000Z", type: "note" }]} readOnly />);
    expect(screen.getAllByText("1 activity entries")).toHaveLength(1);
  });

  it("exposes loading, disabled, read-only and keyboard-operable states", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { rerender } = render(<FieldControl field={base({ widget: "char" })} value="" loading />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading value…");

    rerender(<FieldControl field={base({ widget: "char" })} value="" disabled />);
    expect(screen.getByRole("textbox", { name: "Value" })).toBeDisabled();

    rerender(<FieldControl field={base({ type: "money", currency: "PKR", widget: "money" })} value={184500} readOnly />);
    expect(screen.getByText("PKR 184,500")).toBeInTheDocument();

    rerender(<Stateful field={base({ name: "enabled", label: "Enabled", type: "boolean", widget: "toggle" })} initial={false} onChange={onChange} />);
    screen.getByRole("switch", { name: "Enabled" }).focus();
    await user.keyboard(" ");
    expect(onChange).toHaveBeenCalledWith(true);
  });
});
