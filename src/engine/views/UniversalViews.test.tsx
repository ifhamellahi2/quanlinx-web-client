import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { ActivityViewDefinition, CalendarViewDefinition, EngineRecord, GraphViewDefinition, KanbanViewDefinition, ModelDefinition, PivotViewDefinition, ViewDefinition } from "../contracts";
import { UniversalActivityView } from "./UniversalActivityView";
import { UniversalCalendarView } from "./UniversalCalendarView";
import { UniversalGraphView } from "./UniversalGraphView";
import { UniversalKanbanView } from "./UniversalKanbanView";
import { UniversalPivotView } from "./UniversalPivotView";
import { ViewSwitcher } from "./ViewSwitcher";
import { viewRegistry } from "../registries";

const choices = [{ value: "new", label: "New" }, { value: "done", label: "Done" }];
const stages = choices.map(({ value, label }) => ({ id: value, label }));
const model: ModelDefinition = {
  id: "demo.record",
  label: "Demo record",
  applicationId: "sales",
  recordLabelField: "name",
  fields: [
    { name: "name", label: "Record", type: "char" },
    { name: "status", label: "Status", type: "status", options: choices },
    { name: "category", label: "Category", type: "selection", options: [{ value: "A", label: "A" }, { value: "B", label: "B" }] },
    { name: "amount", label: "Amount", type: "money", format: "currency" },
    { name: "date", label: "Date", type: "date" },
    { name: "owner", label: "Owner", type: "char" },
  ],
  views: [],
  permissions: { canRead: true, canCreate: true, canEdit: true, canDelete: false, canExport: true, canChangeStage: true, bulkActionIds: [] },
  workflow: { field: "status", stages },
};

// Dates stay relative to today so the overdue/upcoming filters never depend on the calendar.
const daysFromNow = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
};

const records: EngineRecord[] = [
  { id: "r1", model: "demo.record", values: { name: "Record one", status: "new", category: "A", amount: 100, date: daysFromNow(-3), owner: "Amina" } },
  { id: "r2", model: "demo.record", values: { name: "Record two", status: "done", category: "A", amount: 200, date: daysFromNow(-2), owner: "Bilal" } },
  { id: "r3", model: "demo.record", values: { name: "Record three", status: "new", category: "B", amount: 300, date: daysFromNow(5), owner: "Amina" } },
];

describe("universal secondary view renderers", () => {
  it("groups Kanban cards by metadata and exposes an accessible stage control", async () => {
    const user = userEvent.setup();
    const onTransition = vi.fn();
    const view: KanbanViewDefinition = { id: "kanban", type: "kanban", label: "Pipeline", groupBy: "status", cardFields: ["category", "amount"], allowStageChange: true };
    render(<UniversalKanbanView model={model} view={view} records={records} onOpen={vi.fn()} onTransition={onTransition} />);
    expect(screen.getByRole("region", { name: "New, 2 records" })).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Move Record one to stage"), "done");
    expect(onTransition).toHaveBeenCalledWith(records[0], "done");
  });

  it("excludes terminal workflow stages from Kanban move options", async () => {
    const terminalModel: ModelDefinition = {
      ...model,
      workflow: { field: "status", stages: stages.map((stage) => stage.id === "done" ? { ...stage, terminal: true } : stage) },
    };
    const view: KanbanViewDefinition = { id: "kanban", type: "kanban", label: "Pipeline", groupBy: "status", cardFields: ["category"], allowStageChange: true };
    render(<UniversalKanbanView model={terminalModel} view={view} records={records} onOpen={vi.fn()} onTransition={vi.fn()} />);
    expect(within(screen.getByLabelText("Move Record one to stage")).queryByRole("option", { name: "Done" })).not.toBeInTheDocument();
  });

  it("filters calendar categories and opens a timezone-labelled event detail", async () => {
    const user = userEvent.setup();
    const view: CalendarViewDefinition = { id: "calendar", type: "calendar", label: "Schedule", titleField: "name", startField: "date", categoryField: "category", timezone: "Asia/Karachi" };
    render(<UniversalCalendarView model={model} view={view} records={records} onOpen={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Agenda" }));
    await user.selectOptions(screen.getByLabelText("Activity category"), "B");
    await user.click(screen.getByRole("button", { name: /Record three/ }));
    expect(within(await screen.findByRole("dialog")).getByRole("button", { name: "Open event" })).toBeInTheDocument();
  });

  it("aggregates chart data and drills down to its contributing records", async () => {
    const view: GraphViewDefinition = { id: "graph", type: "graph", label: "Revenue", chart: "bar", dimension: "category", measure: "amount", aggregation: "sum" };
    const onDrilldown = vi.fn();
    render(<UniversalGraphView model={model} view={view} records={records} onDrilldown={onDrilldown} />);
    expect(screen.getAllByText("PKR 300")).toHaveLength(2);
    await userEvent.click(screen.getByRole("button", { name: "2 records" }));
    expect(onDrilldown).toHaveBeenCalledWith(records.slice(0, 2));
  });

  it("calculates pivot subtotals, expands row groups, and drills into cells", async () => {
    const user = userEvent.setup();
    const view: PivotViewDefinition = {
      id: "pivot", type: "pivot", label: "Amounts", rowDimension: "category", columnDimension: "status",
      measures: [{ field: "amount", label: "Amount", aggregation: "sum" }],
    };
    const onDrilldown = vi.fn();
    render(<UniversalPivotView model={model} view={view} records={records} onDrilldown={onDrilldown} />);
    expect(screen.getByText("PKR 600")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /A 2/ }));
    await user.click(screen.getByRole("button", { name: "PKR 100" }));
    expect(onDrilldown).toHaveBeenCalledWith([records[0]]);
  });

  it("filters and completes activities using the provided update handler", async () => {
    const user = userEvent.setup();
    const view: ActivityViewDefinition = { id: "activity", type: "activity", label: "Activities", dueField: "date", statusField: "status", ownerField: "owner", categoryField: "category", relatedField: "name" };
    const onUpdate = vi.fn();
    render(<UniversalActivityView model={model} view={view} records={records} onOpen={vi.fn()} onUpdate={onUpdate} />);
    await user.selectOptions(screen.getByLabelText("Activity status"), "overdue");
    expect(screen.getAllByText("Record one")).toHaveLength(2);
    await user.click(screen.getByRole("button", { name: "Mark complete" }));
    expect(onUpdate).toHaveBeenCalledWith(records[0], expect.objectContaining({ status: "done" }));
  });

  it("switches only to metadata-supported views permitted by model access", async () => {
    const onSelect = vi.fn();
    const views: ViewDefinition[] = [
      { id: "list", type: "list", label: "List", columns: [{ field: "name" }] },
      { id: "graph", type: "graph", label: "Graph", chart: "bar", dimension: "category", measure: "amount", aggregation: "sum", permission: "canExport" },
    ];
    render(<ViewSwitcher views={[...views]} permissions={model.permissions} activeViewId="list" onSelect={onSelect} />);
    await userEvent.click(screen.getByRole("tab", { name: "Graph" }));
    expect(onSelect).toHaveBeenCalledWith(views[1]);
    expect(viewRegistry.resolve("unknown-view").supported).toBe(false);
    expect(within(screen.getByRole("tablist", { name: "Available views" })).getAllByRole("tab")).toHaveLength(2);
  });
});
