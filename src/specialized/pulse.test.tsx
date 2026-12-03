import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { EngineRecord, ModelDefinition } from "../engine/contracts";
import { buildRecordPulse, supportsRecordPulse } from "./pulse";
import { RecordPulse } from "./components/RecordPulse";
import { AppProviders } from "../app/AppProviders";
import { MemoryRouter } from "react-router-dom";

const partner: ModelDefinition = {
  id: "res.partner",
  label: "Customer",
  applicationId: "contacts",
  recordLabelField: "name",
  fields: [{ name: "name", label: "Name", type: "char" }],
  views: [],
  permissions: { canRead: true, canCreate: true, canEdit: true, canDelete: false, canExport: false, canChangeStage: false, bulkActionIds: [] },
};

const record: EngineRecord = { id: "partner-1", model: "res.partner", values: { name: "Northwind Traders", create_uid: "Amina", create_date: "2026-11-01" } };

describe("Record Pulse", () => {
  it("is capability-driven, not hardcoded to a model name", () => {
    expect(supportsRecordPulse("res.partner")).toBe(true);
    expect(supportsRecordPulse("stress.unknown.model")).toBe(false);
  });

  it("shows supplied accountability and marks missing values honestly", () => {
    render(<AppProviders><MemoryRouter><RecordPulse model={partner} record={record} /></MemoryRouter></AppProviders>);
    expect(screen.getByText("Amina")).toBeInTheDocument();
    expect(screen.getAllByText("Not supplied").length).toBeGreaterThan(0);
    expect(screen.getByText("Northwind Traders")).toBeInTheDocument();
  });

  it("presents tracked changes as previous → next and filters by tab", async () => {
    render(<AppProviders><MemoryRouter><RecordPulse model={partner} record={record} /></MemoryRouter></AppProviders>);
    await userEvent.click(screen.getByRole("tab", { name: "Changes" }));
    expect(screen.getByRole("tab", { name: "Changes" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("→")).toBeInTheDocument();
  });

  it("renders no fabricated changes for a model without tracking capability", () => {
    const data = buildRecordPulse({ ...partner, id: "custom.service" }, { id: "x", model: "custom.service", values: { name: "Unknown" } });
    expect(data.changes).toHaveLength(0);
    expect(data.accountability.createdBy).toBeUndefined();
    expect(data.simulated).toBe(true);
  });

  it("exposes record-reference navigation only through the supplied callback", async () => {
    const onOpenRelated = vi.fn();
    render(<AppProviders><MemoryRouter><RecordPulse model={partner} record={record} onOpenRelated={onOpenRelated} /></MemoryRouter></AppProviders>);
    await userEvent.click(screen.getByRole("button", { name: "Open related record" }));
    expect(onOpenRelated).toHaveBeenCalledTimes(1);
  });
});

describe("Record Pulse value formatting", () => {
  it("formats relations and selections without object artifacts", () => {
    const model = {
      ...partner,
      fields: [
        ...partner.fields,
        { name: "owner", label: "Owner", type: "many2one" as const, relation: { model: "hr.employee", labelField: "name", cardinality: "one" as const } },
        { name: "state", label: "Status", type: "selection" as const, options: [{ value: "confirmed", label: "Confirmed" }] },
      ],
    };
    const data = buildRecordPulse(model, { id: "p-1", model: model.id, values: { name: "Northwind", owner: { id: "emp-1", name: "Amina Shah" }, state: "confirmed" } });
    expect(data.accountability.assignedTo).toBe("Amina Shah");
    expect(data.changes[0]?.next).toBe("Confirmed");
    expect(JSON.stringify(data)).not.toContain("[object Object]");
  });
});

describe("Record Pulse compact presentation", () => {
  it("collapses the history on small viewports and expands on request", async () => {
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 390 });
    const user = userEvent.setup();
    render(<AppProviders><MemoryRouter><RecordPulse model={partner} record={record} /></MemoryRouter></AppProviders>);
    expect(screen.queryByRole("tablist", { name: "Record pulse views" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Show activity, conversation/ }));
    expect(screen.getByRole("tablist", { name: "Record pulse views" })).toBeInTheDocument();
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 1024 });
  });
});