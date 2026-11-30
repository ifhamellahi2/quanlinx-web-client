import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { EngineDataProvider, EngineRecord, ListQuery, ListResult, ModelDefinition } from "../contracts";
import { UniversalListView } from "./UniversalListView";

const records: EngineRecord[] = [
  { id: "so-1", model: "sale.order", values: { name: "SO-1001", status: "Confirmed", amount: 125000 } },
  { id: "so-2", model: "sale.order", values: { name: "SO-1002", status: "Draft", amount: 86000 } },
];

const model: ModelDefinition = {
  id: "sale.order",
  label: "Sales order",
  applicationId: "sales",
  recordLabelField: "name",
  fields: [
    { name: "name", label: "Order", type: "char", searchable: true, sortable: true },
    { name: "status", label: "Status", type: "selection", options: [{ value: "Confirmed", label: "Confirmed" }, { value: "Draft", label: "Draft" }] },
    { name: "amount", label: "Total", type: "money" },
  ],
  views: [],
  permissions: { canRead: true, canCreate: false, canEdit: false, canDelete: false, canExport: false, canChangeStage: false, bulkActionIds: [] },
};

const view = {
  id: "orders",
  type: "list" as const,
  label: "Orders",
  columns: [{ field: "name" }, { field: "status" }, { field: "amount" }],
  pageSize: 1,
  allowBulkActions: false,
};

function renderList(list: (modelId: string, query: ListQuery) => Promise<ListResult>) {
  const provider: Pick<EngineDataProvider, "list"> = { list };
  return render(
    <MemoryRouter>
      <UniversalListView model={model} view={view} provider={provider} onOpen={vi.fn()} />
    </MemoryRouter>,
  );
}

describe("UniversalListView", () => {
  afterEach(() => {
    window.sessionStorage.clear();
    window.localStorage.clear();
  });

  it("requests paginated records, sorts numeric columns, and keeps selection hidden without bulk actions", async () => {
    const list = vi.fn(async (_modelId: string, query: ListQuery) => ({
      records: query.page === 1 ? records.slice(0, 1) : records.slice(1),
      page: query.page,
      pageSize: query.pageSize,
      total: records.length,
    }));
    renderList(list);

    expect(await screen.findByText("SO-1001")).toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: /^Select / })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Total" }));
    await waitFor(() => expect(list).toHaveBeenLastCalledWith("sale.order", expect.objectContaining({ sort: { field: "amount", direction: "asc" } })));

    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("SO-1002")).toBeInTheDocument();
    expect(list).toHaveBeenLastCalledWith("sale.order", expect.objectContaining({ page: 2, pageSize: 1 }));
  });

  it("sends a structured contextual filter to the provider", async () => {
    const list = vi.fn(async (_modelId: string, query: ListQuery) => ({
      records: records.filter((record) => query.filters?.rules.some((rule) => "field" in rule && rule.field === "status" && rule.value === "Confirmed") ? record.values.status === "Confirmed" : true),
      page: query.page,
      pageSize: query.pageSize,
      total: 1,
    }));
    renderList(list);

    await screen.findByText("SO-1001");
    await userEvent.selectOptions(screen.getByLabelText("Filter field"), "status");
    await userEvent.selectOptions(screen.getByLabelText("Filter value"), "Confirmed");
    await userEvent.click(screen.getByRole("button", { name: "Add filter" }));
    await waitFor(() => expect(list).toHaveBeenLastCalledWith("sale.order", expect.objectContaining({
      filters: { operator: "and", rules: [expect.objectContaining({ field: "status", operator: "eq", value: "Confirmed" })] },
    })));
    expect(await screen.findByText("SO-1001")).toBeInTheDocument();
    expect(screen.queryByText("SO-1002")).not.toBeInTheDocument();
  });

  it("opens a focused, read-only record preview", async () => {
    renderList(async (_modelId, query) => ({ records: records.slice(0, 1), page: query.page, pageSize: query.pageSize, total: 1 }));
    await screen.findByText("SO-1001");
    await userEvent.click(screen.getByRole("button", { name: "Preview" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Read-only record preview")).toBeInTheDocument();
    expect(within(dialog).getByText("PKR 125,000")).toBeInTheDocument();
  });

  it("passes only selected visible records to a declared bulk action", async () => {
    const bulkModel: ModelDefinition = {
      ...model,
      permissions: { ...model.permissions, bulkActionIds: ["sale.confirm"] },
      actions: [{ id: "sale.confirm", label: "Confirm order", kind: "transition", handler: "sale.confirm" }],
    };
    const onBulkAction = vi.fn();
    render(
      <MemoryRouter>
        <UniversalListView
          model={bulkModel}
          view={{ ...view, allowBulkActions: true }}
          provider={{ list: async (_modelId, query) => ({ records: records.slice(0, 1), page: query.page, pageSize: query.pageSize, total: 1 }) }}
          onOpen={vi.fn()}
          onBulkAction={onBulkAction}
        />
      </MemoryRouter>,
    );
    await screen.findByText("SO-1001");
    await userEvent.click(screen.getByRole("checkbox", { name: "Select SO-1001" }));
    await userEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(onBulkAction).toHaveBeenCalledWith("sale.confirm", [records[0]]);
    expect(screen.getByText("0 selected")).toBeInTheDocument();
  });

  it("exposes mobile presentation roles on the same table cells for CSS card layout", async () => {
    const mobileModel: ModelDefinition = {
      ...model,
      mobileList: { titleField: "name", statusField: "status", valueField: "amount", hiddenFields: ["status"] },
    };
    render(
      <MemoryRouter>
        <UniversalListView
          model={mobileModel}
          view={view}
          provider={{ list: async (_modelId, query) => ({ records: records.slice(0, 1), page: query.page, pageSize: query.pageSize, total: 1 }) }}
          onOpen={vi.fn()}
        />
      </MemoryRouter>,
    );
    await screen.findByText("SO-1001");
    expect(screen.getByText("SO-1001").closest("td")).toHaveAttribute("data-mobile-role", "title");
    expect(screen.getByText("PKR 125,000").closest("td")).toHaveAttribute("data-mobile-role", "value");
    expect(document.querySelector('td[data-mobile-role="hidden"]')).toHaveTextContent("Confirmed");
  });

  it("restores a persisted list view on mount", async () => {
    window.sessionStorage.setItem("quanlinx.current-list-view.sale.order", JSON.stringify({
      id: "restored", name: "Restored", sort: { field: "amount", direction: "desc" },
    }));
    const list = vi.fn(async (_modelId: string, query: ListQuery) => ({ records: [], page: query.page, pageSize: query.pageSize, total: 0 }));
    renderList(list);
    await screen.findByText("No sales order found");
    expect(list).toHaveBeenCalledWith("sale.order", expect.objectContaining({ sort: { field: "amount", direction: "desc" } }));
  });

  it("shows loading, error with retry, and empty states", async () => {
    let calls = 0;
    renderList(async (_modelId, query) => {
      calls += 1;
      if (calls === 1) throw new Error("Provider unavailable");
      return { records: [], page: query.page, pageSize: query.pageSize, total: 0 };
    });
    expect(screen.getByRole("status", { name: "Loading records" })).toBeInTheDocument();
    expect(await screen.findByRole("alert")).toHaveTextContent("Provider unavailable");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("No sales order found")).toBeInTheDocument();
  });
});
