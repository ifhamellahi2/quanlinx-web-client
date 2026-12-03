import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import type { EngineDataProvider, EngineRecord, FormViewDefinition, ListResult, ListViewDefinition, ModelDefinition } from "./contracts";
import { UniversalListView } from "./views/UniversalListView";
import { UniversalFormView } from "./views/UniversalFormView";

// Phase 09 acceptance fixtures: synthetic metadata from a previously unknown
// application, exercising stress content (long labels, many records, missing
// values, large and negative amounts) through the standard renderers only —
// no dedicated page is written for this application.

const longName = "Karachi Metropolitan Wholesale & Distribution Consortium — Northern Region Satellite Depot";
const stressModel: ModelDefinition = {
  id: "stress.ledger.entry",
  label: "Stress ledger entry",
  applicationId: "stress-app",
  recordLabelField: "name",
  fields: [
    { name: "name", label: "Entry name", type: "char", required: true },
    { name: "account", label: "Account", type: "many2one", widget: "many2one", relation: { model: "account.account", labelField: "name", cardinality: "one" } },
    { name: "amount", label: "Amount", type: "money", currency: "PKR" },
    { name: "memo", label: "Memo", type: "text" },
    { name: "posted", label: "Posted", type: "boolean", widget: "boolean" },
  ],
  views: [],
  permissions: { canRead: true, canCreate: true, canEdit: true, canDelete: false, canExport: true, canChangeStage: false, bulkActionIds: [] },
};

const stressListView: ListViewDefinition = {
  id: "stress.ledger.entry-list",
  type: "list",
  label: "Entries",
  default: true,
  columns: [{ field: "name" }, { field: "account" }, { field: "amount" }, { field: "posted" }],
  pageSize: 20,
  allowBulkActions: false,
};

function records(count: number): EngineRecord[] {
  return Array.from({ length: count }, (_unused, index) => ({
    id: `stress-${index + 1}`,
    model: "stress.ledger.entry",
    values: {
      name: index === 0 ? longName : `Stress entry ${index + 1}`,
      account: index === 0 ? null : `Account ${index}`,
      amount: index === 0 ? -985_000.5 : index === 2 ? 12_345_678.9 : index === 1 ? null : index * 100,
      memo: null,
      posted: index % 2 === 0,
    },
  }));
}

function listProvider(rows: EngineRecord[]): EngineDataProvider {
  return {
    list: async (_modelId: string, query: { page: number; pageSize: number }): Promise<ListResult> => ({
      records: rows.slice((query.page - 1) * query.pageSize, query.page * query.pageSize),
      page: query.page,
      pageSize: query.pageSize,
      total: rows.length,
    }),
  } as EngineDataProvider;
}

describe("synthetic stress metadata through the standard renderers", () => {
  it("renders 120 records with long names, missing values and extreme amounts", async () => {
    const rows = records(120);
    render(
      <MemoryRouter>
        <UniversalListView model={stressModel} view={stressListView} provider={listProvider(rows)} onOpen={vi.fn()} />
      </MemoryRouter>,
    );
    await screen.findByText(longName);
    expect(screen.getByText(longName)).toBeInTheDocument();
    expect(await screen.findAllByText(/Stress entry \d+/)).not.toHaveLength(0);
    expect(screen.getByText("PKR -985,000.5")).toBeInTheDocument();
    expect(screen.getAllByText("—").length).toBeGreaterThan(0);
    expect(screen.getByText(/Page 1 of \d+/)).toHaveTextContent("Page 1 of");
  });

  it("renders the same synthetic model as a form with registered widgets and honest empty values", async () => {
    const view: FormViewDefinition = {
      id: "stress.ledger.entry-form",
      type: "form",
      label: "Entry",
      sections: [{ id: "main", label: "Entry", groups: [{ id: "fields", fields: ["name", "account", "amount", "memo", "posted"] }] }],
    };
    const record = records(1)[0];
    const provider = {
      update: vi.fn(async (_modelId: string, id: EngineRecord["id"], values: Record<string, unknown>) => ({ record: { id, model: record.model, values } })),
      duplicate: vi.fn(async () => ({ record })),
    } as unknown as EngineDataProvider;
    render(
      <MemoryRouter>
        <UniversalFormView model={stressModel} view={view} record={record} provider={provider} initialMode="read" onOpenRelated={vi.fn()} onCreateRelated={vi.fn()} />
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByLabelText("Entry name")).toBeInTheDocument());
    expect(screen.getByLabelText("Amount")).toHaveValue("PKR -985,000.5");
    expect(screen.getByLabelText("Memo")).toHaveValue("—");
    expect(screen.getByText("Yes")).toBeInTheDocument();
  });
});
