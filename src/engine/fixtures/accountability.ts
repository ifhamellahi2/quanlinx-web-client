import type { EngineDataProvider, EngineRecord, ListResult, ModelDefinition, ListViewDefinition } from "../contracts";

/**
 * Isolated synthetic accountability fixture. Values are explicitly supplied demo
 * data used only to demonstrate the universal list/column capabilities; it is
 * not production record history and is never merged into a real model.
 */
export const accountabilityModel: ModelDefinition = {
  id: "demo.accountability.entry",
  label: "Accountability demo",
  applicationId: "contacts",
  recordLabelField: "name",
  fields: [
    { name: "name", label: "Entry", type: "char", required: true },
    { name: "create_uid", label: "Created by", type: "char", readonly: true },
    { name: "create_date", label: "Created on", type: "date", readonly: true },
    { name: "write_uid", label: "Last updated by", type: "char", readonly: true },
    { name: "write_date", label: "Last updated on", type: "date", readonly: true },
    { name: "owner", label: "Assigned to", type: "char", readonly: true },
  ],
  views: [],
  permissions: { canRead: true, canCreate: false, canEdit: false, canDelete: false, canExport: false, canChangeStage: false, bulkActionIds: [] },
};

export const accountabilityView: ListViewDefinition = {
  id: "demo.accountability.entry-list",
  type: "list",
  label: "Accountability entries",
  default: true,
  columns: [
    { field: "name" },
    { field: "create_uid" },
    { field: "create_date" },
    { field: "write_uid" },
    { field: "write_date" },
    { field: "owner" },
  ],
  pageSize: 20,
  allowBulkActions: false,
};

export const accountabilityRecords: EngineRecord[] = [
  { id: "acc-1", model: accountabilityModel.id, values: { name: "Synthetic ledger review", create_uid: "Amina Shah", create_date: "2026-11-03", write_uid: "Bilal Ahmed", write_date: "2026-11-21", owner: "Samira Hasan" } },
  { id: "acc-2", model: accountabilityModel.id, values: { name: "Supplier follow-up", create_uid: "Bilal Ahmed", create_date: "2026-11-12", write_uid: "Amina Shah", write_date: "2026-11-18", owner: "Amina Shah" } },
  { id: "acc-3", model: accountabilityModel.id, values: { name: "Opening stock count", create_uid: "Samira Hasan", create_date: "2026-11-01", write_uid: "", write_date: "", owner: "Bilal Ahmed" } },
];

/** In-memory provider for the isolated demonstration page. */
export const accountabilityProvider = {
  list: async (_modelId: string, query: { page: number; pageSize: number }): Promise<ListResult> => ({
    records: accountabilityRecords.slice((query.page - 1) * query.pageSize, query.page * query.pageSize),
    page: query.page,
    pageSize: query.pageSize,
    total: accountabilityRecords.length,
  }),
} as unknown as EngineDataProvider;
