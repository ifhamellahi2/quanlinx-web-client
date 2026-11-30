import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { FieldDefinition } from "../contracts";
import { FilterBuilder } from "./FilterBuilder";

const fields: FieldDefinition[] = [
  { name: "amount", label: "Amount", type: "money" },
  { name: "due", label: "Due date", type: "date" },
  { name: "customer", label: "Customer", type: "many2one", relation: { model: "res.partner", labelField: "name", cardinality: "one" } },
];

describe("FilterBuilder", () => {
  it("emits numeric values as numbers and allows inclusive date ranges", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<FilterBuilder fields={fields} onChange={onChange} />);
    await user.selectOptions(screen.getByLabelText("Filter field"), "amount");
    await user.selectOptions(screen.getByLabelText("Filter operator"), "gt");
    await user.type(screen.getByLabelText("Filter value"), "2500");
    await user.click(screen.getByRole("button", { name: "Add filter" }));
    expect(onChange).toHaveBeenLastCalledWith({ operator: "and", rules: [expect.objectContaining({ field: "amount", value: 2500 })] });

    await user.selectOptions(screen.getByLabelText("Filter field"), "due");
    await user.selectOptions(screen.getByLabelText("Filter operator"), "between");
    await user.type(screen.getByLabelText("Filter start"), "2026-11-01");
    await user.type(screen.getByLabelText("Filter end"), "2026-11-30");
    await user.click(screen.getByRole("button", { name: "Add filter" }));
    expect(onChange).toHaveBeenLastCalledWith({
      operator: "and",
      rules: [expect.objectContaining({ field: "due", operator: "between", value: ["2026-11-01", "2026-11-30"] })],
    });
  });

  it("offers relation choices as identifiers, not labels", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<FilterBuilder fields={fields} relationOptions={{ customer: [{ value: "partner-1", label: "Mehran Trading Demo" }] }} onChange={onChange} />);
    await user.selectOptions(screen.getByLabelText("Filter field"), "customer");
    await user.selectOptions(screen.getByLabelText("Filter value"), "partner-1");
    await user.click(screen.getByRole("button", { name: "Add filter" }));
    expect(onChange).toHaveBeenCalledWith({ operator: "and", rules: [expect.objectContaining({ field: "customer", value: "partner-1" })] });
  });
});
