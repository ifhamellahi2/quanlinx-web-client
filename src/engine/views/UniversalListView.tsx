import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import * as Dialog from "@radix-ui/react-dialog";
import type { EngineDataProvider, EngineRecord, FieldDefinition, FilterGroup, ListQuery, ListResult, ListViewDefinition, ModelDefinition, SavedViewDefinition } from "../contracts";
import { formatFieldValue, isNumericField, toCsv } from "../format";
import { FilterBuilder } from "../filters/FilterBuilder";
import { parseSavedViewDefinition } from "../metadata-schema";
import "../engine.css";

type Density = "comfortable" | "compact";

function readSavedViews(modelId: string): { views: SavedViewDefinition[]; error?: string } {
  try {
    const stored = window.localStorage.getItem(`quanlinx.saved-views.${modelId}`);
    if (!stored) return { views: [] };
    const value: unknown = JSON.parse(stored);
    if (!Array.isArray(value)) throw new Error("Saved views must be a list.");
    return { views: value.map(parseSavedViewDefinition) };
  } catch {
    return { views: [], error: "Saved views could not be read. You can create a new saved view." };
  }
}

export function readPersistedListView(modelId: string) {
  try {
    const stored = window.sessionStorage.getItem(`quanlinx.current-list-view.${modelId}`);
    return stored ? parseSavedViewDefinition(JSON.parse(stored) as unknown) : undefined;
  } catch {
    return undefined;
  }
}

function relationValue(value: unknown, field: FieldDefinition): string {
  return formatFieldValue(field, value);
}

function statusTone(value: string) {
  const text = value.toLowerCase();
  if (/paid|completed|done|approved|active|confirmed|received|available/.test(text)) return "success";
  if (/overdue|cancelled|rejected|blocked|failed/.test(text)) return "danger";
  if (/pending|waiting|review|draft|scheduled|shipped/.test(text)) return "warning";
  return "neutral";
}

type MobileRole = "title" | "subtitle" | "reference" | "value" | "status" | "date" | "hidden";

function mobileRoles(model: ModelDefinition): Map<string, MobileRole> {
  const meta = model.mobileList;
  if (!meta) return new Map();
  const roles = new Map<string, MobileRole>();
  for (const field of meta.hiddenFields ?? []) roles.set(field, "hidden");
  for (const [role, field] of [
    ["title", meta.titleField], ["subtitle", meta.subtitleField], ["reference", meta.referenceField],
    ["value", meta.valueField], ["status", meta.statusField], ["date", meta.dateField],
  ] as Array<[MobileRole, string | undefined]>) {
    if (field && !roles.has(field)) roles.set(field, role);
  }
  return roles;
}

export function UniversalListView({
  model,
  view,
  provider,
  companyId,
  role,
  relationOptions,
  initialFilters,
  dataRevision = 0,
  onOpen,
  onCreate,
  onDuplicate,
  onBulkAction,
  rowActions,
}: {
  model: ModelDefinition;
  view: ListViewDefinition;
  provider: Pick<EngineDataProvider, "list">;
  companyId?: string;
  role?: string;
  relationOptions?: Record<string, Array<{ value: string; label: string }>>;
  initialFilters?: FilterGroup;
  dataRevision?: number;
  onOpen: (record: EngineRecord) => void;
  onCreate?: () => void;
  onDuplicate?: (record: EngineRecord) => void;
  onBulkAction?: (actionId: string, records: EngineRecord[]) => void;
  rowActions?: (record: EngineRecord) => Array<{ id: string; label: string; onClick: () => void; disabled?: boolean }>;
}) {
  const [restoredView] = useState(() => initialFilters ? undefined : readPersistedListView(model.id));
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(view.pageSize ?? 10);
  const [sort, setSort] = useState(restoredView?.sort ?? model.defaultSort);
  const [filters, setFilters] = useState<FilterGroup | undefined>(restoredView?.filters ?? initialFilters);
  const [groupBy, setGroupBy] = useState(restoredView?.groupBy ?? view.groupBy ?? "");
  const [density, setDensity] = useState<Density>("comfortable");
  const [visibleColumns, setVisibleColumns] = useState(() => new Set(
    view.columns.filter((column) => restoredView?.columns
      ? restoredView.columns.includes(column.field)
      : column.visible !== false).map((column) => column.field),
  ));
  const [result, setResult] = useState<ListResult>();
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [previewRecord, setPreviewRecord] = useState<EngineRecord>();
  const [selectedIds, setSelectedIds] = useState<Set<string | number>>(new Set());
  const [bulkActionId, setBulkActionId] = useState(model.permissions.bulkActionIds[0] ?? "");
  const [savedViewName, setSavedViewName] = useState("");
  const [savedViewState, setSavedViewState] = useState(() => readSavedViews(model.id));
  const [listStateError, setListStateError] = useState("");
  const savedViews = savedViewState.views;

  const query = useMemo<ListQuery>(() => ({
    page,
    pageSize,
    ...(companyId ? { companyId } : {}),
    ...(role ? { role } : {}),
    ...(sort ? { sort } : {}),
    ...(filters ? { filters } : {}),
    ...(groupBy ? { groupBy } : {}),
  }), [page, pageSize, companyId, role, sort, filters, groupBy]);
  const fieldByName = useMemo(() => new Map(model.fields.map((field) => [field.name, field])), [model.fields]);
  const columns = view.columns.filter((column) => visibleColumns.has(column.field));
  const rows = result?.records ?? [];
  const canSelect = view.allowBulkActions === true
    && model.permissions.bulkActionIds.length > 0
    && Boolean(onBulkAction);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(undefined);
    provider.list(model.id, query).then((next) => {
      if (active) setResult(next);
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : "The records could not be loaded.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [provider, model.id, query, revision, dataRevision]);

  useEffect(() => {
    setFilters(restoredView?.filters ?? initialFilters);
    setPage(1);
  }, [initialFilters, restoredView]);

  useEffect(() => {
    setSelectedIds(new Set());
  }, [model.id, page, sort, filters, groupBy]);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(`quanlinx.current-list-view.${model.id}`, JSON.stringify({
        id: `${model.id}-current`,
        name: "Current view",
        filters,
        sort,
        groupBy: groupBy || undefined,
        columns: [...visibleColumns],
      }));
      setListStateError("");
    } catch {
      setListStateError("Current filters could not be preserved between views.");
    }
  }, [model.id, filters, sort, groupBy, visibleColumns]);

  function changeFilters(next: FilterGroup | undefined) {
    setFilters(next);
    setPage(1);
  }

  function changeSort(field: string) {
    setSort((current) => current?.field === field
      ? { field, direction: current.direction === "asc" ? "desc" : "asc" }
      : { field, direction: "asc" });
    setPage(1);
  }

  function exportRows() {
    if (!model.permissions.canExport || view.allowExport === false || !result) return;
    const fields = columns.map((column) => fieldByName.get(column.field)).filter((field): field is FieldDefinition => Boolean(field));
    const csv = toCsv(result.records.map((record) => record.values), fields);
    const anchor = document.createElement("a");
    anchor.href = `data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`;
    anchor.download = `${model.id.replaceAll(".", "-")}-page-${page}.csv`;
    anchor.click();
  }

  function saveView() {
    const name = savedViewName.trim();
    if (!name) return;
    const saved: SavedViewDefinition = {
      id: `${model.id}-${Date.now()}`,
      name,
      filters,
      sort,
      groupBy: groupBy || undefined,
      columns: [...visibleColumns],
    };
    const next = [...savedViews, saved];
    try {
      window.localStorage.setItem(`quanlinx.saved-views.${model.id}`, JSON.stringify(next));
      setSavedViewState({ views: next });
    } catch {
      setSavedViewState((current) => ({ ...current, error: "This view could not be saved in browser storage." }));
      return;
    }
    setSavedViewName("");
  }

  function restoreView(id: string) {
    const saved = savedViews.find((entry) => entry.id === id);
    if (!saved) return;
    setFilters(saved.filters);
    setSort(saved.sort);
    setGroupBy(saved.groupBy ?? "");
    if (saved.columns) setVisibleColumns(new Set(saved.columns));
    setPage(1);
  }

  function toggleSelected(recordId: EngineRecord["id"]) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(recordId)) next.delete(recordId);
      else next.add(recordId);
      return next;
    });
  }

  const groups = result?.groups;
  const pageCount = Math.max(1, Math.ceil((result?.total ?? 0) / pageSize));

  return (
    <section className={`engine-list engine-list--${density}`} aria-label={`${model.label} list`}>
      <div className="engine-list__toolbar">
        <FilterBuilder fields={model.fields} value={filters} relationOptions={relationOptions} onChange={changeFilters} />
        <div className="engine-list__tools">
          {view.allowColumnChooser !== false && (
            <details className="engine-column-menu">
              <summary>Columns</summary>
              <div className="engine-column-menu__panel">
                {view.columns.map((column) => {
                  const field = fieldByName.get(column.field);
                  if (!field) return null;
                  return (
                    <label key={column.field}>
                      <input
                        type="checkbox"
                        checked={visibleColumns.has(column.field)}
                        onChange={(event) => setVisibleColumns((current) => {
                          const next = new Set(current);
                          if (event.target.checked) next.add(column.field);
                          else next.delete(column.field);
                          return next;
                        })}
                      />
                      {column.label ?? field.label}
                    </label>
                  );
                })}
              </div>
            </details>
          )}
          {model.fields.some((field) => ["selection", "status", "many2one", "boolean"].includes(field.type)) && (
            <label className="engine-list__select-label">
              Group by
              <select aria-label="Group by" value={groupBy} onChange={(event) => { setGroupBy(event.target.value); setPage(1); }}>
                <option value="">None</option>
                {model.fields.filter((field) => ["selection", "status", "many2one", "boolean"].includes(field.type)).map((field) => (
                  <option value={field.name} key={field.name}>{field.label}</option>
                ))}
              </select>
            </label>
          )}
          <label className="engine-list__select-label">
            Density
            <select aria-label="Display density" value={density} onChange={(event) => setDensity(event.target.value as Density)}>
              <option value="comfortable">Comfortable</option><option value="compact">Compact</option>
            </select>
          </label>
          {model.permissions.canExport && view.allowExport !== false && (
            <button type="button" className="button button--secondary" onClick={exportRows} disabled={loading || !result?.records.length}>Export</button>
          )}
          {model.permissions.canCreate && onCreate && (
            <button type="button" className="button button--primary" onClick={onCreate}>New {model.label.toLowerCase()}</button>
          )}
        </div>
      </div>

      {savedViews.length > 0 && (
        <label className="engine-list__saved-views">
          Saved views
          <select aria-label="Saved views" defaultValue="" onChange={(event) => restoreView(event.target.value)}>
            <option value="">Choose a saved view</option>
            {savedViews.map((saved) => <option key={saved.id} value={saved.id}>{saved.name}</option>)}
          </select>
        </label>
      )}
      {savedViewState.error && <p className="engine-list__preference-error" role="status">{savedViewState.error}</p>}
      {listStateError && <p className="engine-list__preference-error" role="status">{listStateError}</p>}

      <div className="engine-list__save-view">
        <label>
          <span className="sr-only">Saved view name</span>
          <input aria-label="Saved view name" placeholder="Name this view" value={savedViewName} onChange={(event) => setSavedViewName(event.target.value)} />
        </label>
        <button type="button" className="button button--ghost" onClick={saveView} disabled={!savedViewName.trim()}>Save view</button>
      </div>

      {canSelect && rows.length > 0 && (
        <div className="engine-bulk-actions">
          <span>{selectedIds.size} selected</span>
          <select aria-label="Bulk action" value={bulkActionId} onChange={(event) => setBulkActionId(event.target.value)}>
            {model.permissions.bulkActionIds.map((id) => <option value={id} key={id}>{model.actions?.find((action) => action.id === id)?.label ?? id}</option>)}
          </select>
          <button type="button" className="button button--secondary" disabled={!selectedIds.size || !bulkActionId} onClick={() => {
            onBulkAction?.(bulkActionId, rows.filter((record) => selectedIds.has(record.id)));
            setSelectedIds(new Set());
          }}>Apply</button>
        </div>
      )}

      {loading ? (
        <div className="engine-state engine-state--loading" role="status" aria-label="Loading records">
          <span /><span /><span />
        </div>
      ) : error ? (
        <div className="engine-state" role="alert">
          <strong>Records could not be loaded</strong><p>{error}</p>
          <button type="button" className="button button--secondary" onClick={() => setRevision((value) => value + 1)}>Try again</button>
        </div>
      ) : !rows.length ? (
        <div className="engine-state">
          <strong>No {model.label.toLowerCase()} found</strong>
          <p>Try clearing a filter or add the first record to this demonstration view.</p>
          {model.permissions.canCreate && onCreate && <button type="button" className="button button--primary" onClick={onCreate}>Create {model.label.toLowerCase()}</button>}
        </div>
      ) : (
        <>
          {groups?.length ? (
            <div className="engine-list__groups">
              {groups.map((group) => (
                <section key={group.key} className="engine-list__group">
                  <h3>{group.label}<span>{group.count}</span></h3>
                  <ListTable
                    model={model}
                    columns={columns}
                    fieldByName={fieldByName}
                    records={group.records}
                    sort={sort}
                    onSort={changeSort}
                    canSelect={canSelect}
                    selectedIds={selectedIds}
                    onSelect={toggleSelected}
                    onOpen={onOpen}
                    onPreview={setPreviewRecord}
                    onDuplicate={onDuplicate}
                    rowActions={rowActions}
                  />
                </section>
              ))}
            </div>
          ) : (
            <ListTable
              model={model}
              columns={columns}
              fieldByName={fieldByName}
              records={rows}
              sort={sort}
              onSort={changeSort}
              canSelect={canSelect}
              selectedIds={selectedIds}
              onSelect={toggleSelected}
              onOpen={onOpen}
              onPreview={setPreviewRecord}
              onDuplicate={onDuplicate}
              rowActions={rowActions}
            />
          )}
          <footer className="engine-pagination" aria-label="List pagination">
            <span>{result?.total ?? 0} records</span>
            <label>Rows per page
              <select aria-label="Rows per page" value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setPage(1); }}>
                {[10, 25, 50].map((size) => <option key={size} value={size}>{size}</option>)}
              </select>
            </label>
            <button type="button" className="button button--secondary" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page <= 1}>Previous</button>
            <span>Page {page} of {pageCount}</span>
            <button type="button" className="button button--secondary" onClick={() => setPage((current) => Math.min(pageCount, current + 1))} disabled={page >= pageCount}>Next</button>
          </footer>
        </>
      )}

      <Dialog.Root open={Boolean(previewRecord)} onOpenChange={(open) => { if (!open) setPreviewRecord(undefined); }}>
        <Dialog.Portal>
          <Dialog.Overlay className="engine-dialog-overlay" />
          <Dialog.Content className="engine-record-preview">
            <Dialog.Title>{previewRecord?.values[model.recordLabelField] ? String(previewRecord.values[model.recordLabelField]) : `${model.label} preview`}</Dialog.Title>
            <Dialog.Description>Read-only record preview</Dialog.Description>
            <dl>
              {columns.map((column) => {
                const field = fieldByName.get(column.field);
                return field ? <div key={field.name}><dt>{field.label}</dt><dd>{relationValue(previewRecord?.values[field.name], field)}</dd></div> : null;
              })}
            </dl>
            {previewRecord && <button type="button" className="button button--primary" onClick={() => { onOpen(previewRecord); setPreviewRecord(undefined); }}>Open full record</button>}
            <Dialog.Close asChild><button type="button" className="button button--ghost">Close</button></Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </section>
  );
}

function ListTable({
  model,
  columns,
  fieldByName,
  records,
  sort,
  onSort,
  canSelect,
  selectedIds,
  onSelect,
  onOpen,
  onPreview,
  onDuplicate,
  rowActions,
}: {
  model: ModelDefinition;
  columns: ListViewDefinition["columns"];
  fieldByName: Map<string, FieldDefinition>;
  records: EngineRecord[];
  sort?: ListQuery["sort"];
  onSort: (field: string) => void;
  canSelect: boolean;
  selectedIds: Set<EngineRecord["id"]>;
  onSelect: (id: EngineRecord["id"]) => void;
  onOpen: (record: EngineRecord) => void;
  onPreview: (record: EngineRecord) => void;
  onDuplicate?: (record: EngineRecord) => void;
  rowActions?: (record: EngineRecord) => Array<{ id: string; label: string; onClick: () => void; disabled?: boolean }>;
}) {
  const roles = mobileRoles(model);
  return (
    <div className="engine-table-scroll">
      <table className="engine-table">
        <thead><tr>
          {canSelect && <th className="engine-table__selection"><span className="sr-only">Select</span></th>}
          {columns.map((column) => {
            const field = fieldByName.get(column.field);
            const numeric = field ? isNumericField(field) : false;
            const direction = sort?.field === column.field ? sort.direction : undefined;
            return (
              <th key={column.field} className={numeric || column.align === "end" ? "is-numeric" : ""} aria-sort={direction === "asc" ? "ascending" : direction === "desc" ? "descending" : "none"}>
                <button type="button" className="engine-table__sort" disabled={column.sortable === false || field?.sortable === false} onClick={() => onSort(column.field)}>
                  {column.label ?? field?.label ?? column.field}
                  {direction && <span aria-hidden="true"> {direction === "asc" ? "↑" : "↓"}</span>}
                </button>
              </th>
            );
          })}
          <th><span className="sr-only">Record actions</span></th>
        </tr></thead>
        <tbody>
          {records.map((record) => (
            <tr key={record.id}>
              {canSelect && <td className="engine-table__selection"><input type="checkbox" aria-label={`Select ${String(record.values[model.recordLabelField] ?? record.id)}`} checked={selectedIds.has(record.id)} onChange={() => onSelect(record.id)} /></td>}
              {columns.map((column) => {
                const field = fieldByName.get(column.field);
                const numeric = field ? isNumericField(field) : false;
                const cellValue = field ? formatFieldValue(field, record.values[field.name]) : "—";
                const isStatus = field?.type === "status" || field?.name === model.workflow?.field;
                return (
                  <td key={column.field} data-label={column.label ?? field?.label ?? column.field} data-mobile-role={roles.get(column.field)} className={numeric || column.align === "end" ? "is-numeric" : ""}>
                    {isStatus ? <span className={`engine-status engine-status--${statusTone(cellValue)}`}><i className="engine-status__dot" aria-hidden="true" />{cellValue}</span> : cellValue}
                  </td>
                );
              })}
              <td className="engine-table__actions" data-label="Actions">
                <button type="button" className="button button--ghost" onClick={() => onPreview(record)}>Preview</button>
                <button type="button" className="button button--ghost" onClick={() => onOpen(record)}>Open</button>
                {model.permissions.canCreate && onDuplicate && <button type="button" className="button button--ghost" onClick={() => onDuplicate(record)}>Duplicate</button>}
                {rowActions?.(record).map((action) => <button type="button" className="button button--ghost" key={action.id} disabled={action.disabled} onClick={action.onClick}>{action.label}</button>)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Link className="sr-only" to={`/data/${encodeURIComponent(model.id)}`}>Return to {model.label} list</Link>
    </div>
  );
}
