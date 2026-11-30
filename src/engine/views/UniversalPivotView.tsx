import { useMemo, useState } from "react";
import type { EngineRecord, FieldDefinition, FilterGroup, ModelDefinition, PivotViewDefinition } from "../contracts";
import { evaluateFilterGroup } from "../conditions";
import { formatFieldValue } from "../format";
import { FilterBuilder } from "../filters/FilterBuilder";
import "../engine.css";

interface PivotRow {
  key: string;
  records: EngineRecord[];
  cells: Map<string, number>;
  cellRecords: Map<string, EngineRecord[]>;
}

function valueKey(value: unknown) {
  return value === null || value === undefined || value === "" ? "Unassigned" : String(value);
}

function aggregateRecords(records: EngineRecord[], field: string, aggregation: PivotViewDefinition["measures"][number]["aggregation"]) {
  if (aggregation === "count") return records.length;
  const values = records.map((record) => record.values[field]).filter((value): value is number => typeof value === "number");
  if (!values.length) return 0;
  const total = values.reduce((sum, value) => sum + value, 0);
  return aggregation === "average" ? total / values.length : total;
}

export function UniversalPivotView({
  model,
  view,
  records,
  onDrilldown,
}: {
  model: ModelDefinition;
  view: PivotViewDefinition;
  records: EngineRecord[];
  onDrilldown: (records: EngineRecord[]) => void;
}) {
  const [measureField, setMeasureField] = useState(view.measures[0]?.field ?? "");
  const [filters, setFilters] = useState<FilterGroup>();
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [ascending, setAscending] = useState(true);
  const fields = useMemo(() => new Map(model.fields.map((field) => [field.name, field])), [model.fields]);
  const selectedMeasure = view.measures.find((measure) => measure.field === measureField) ?? view.measures[0];
  const measureDefinition = fields.get(selectedMeasure.field);
  const rowField = fields.get(view.rowDimension);
  const columnField = fields.get(view.columnDimension);
  const filtered = records.filter((record) => evaluateFilterGroup(filters, record.values));

  const columnKeys = [...new Set(filtered.map((record) => valueKey(record.values[view.columnDimension])))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const rows = new Map<string, PivotRow>();
  for (const record of filtered) {
    const rowKey = valueKey(record.values[view.rowDimension]);
    const columnKey = valueKey(record.values[view.columnDimension]);
    const row = rows.get(rowKey) ?? { key: rowKey, records: [], cells: new Map<string, number>(), cellRecords: new Map<string, EngineRecord[]>() };
    row.records.push(record);
    row.cellRecords.set(columnKey, [...(row.cellRecords.get(columnKey) ?? []), record]);
    rows.set(rowKey, row);
  }
  for (const row of rows.values()) {
    for (const [key, entries] of row.cellRecords) row.cells.set(key, aggregateRecords(entries, selectedMeasure.field, selectedMeasure.aggregation));
  }
  const sortedRows = [...rows.values()].sort((a, b) => (ascending ? 1 : -1) * a.key.localeCompare(b.key, undefined, { numeric: true }));
  const grandTotals = columnKeys.map((key) => aggregateRecords(
    filtered.filter((record) => valueKey(record.values[view.columnDimension]) === key),
    selectedMeasure.field,
    selectedMeasure.aggregation,
  ));
  const grandTotal = aggregateRecords(filtered, selectedMeasure.field, selectedMeasure.aggregation);

  function exportPivot() {
    if (!model.permissions.canExport) return;
    const rowsText = [
      [rowField?.label ?? view.rowDimension, ...columnKeys, "Total"],
      ...sortedRows.map((row) => [row.key, ...columnKeys.map((key) => String(row.cells.get(key) ?? 0)), String(aggregateRecords(row.records, selectedMeasure.field, selectedMeasure.aggregation))]),
      ["Grand total", ...grandTotals.map(String), String(grandTotal)],
    ].map((line) => line.map((value) => `"${value.replaceAll('"', '""')}"`).join(",")).join("\r\n");
    const anchor = document.createElement("a");
    anchor.href = `data:text/csv;charset=utf-8,${encodeURIComponent(rowsText)}`;
    anchor.download = `${model.id.replaceAll(".", "-")}-pivot.csv`;
    anchor.click();
  }

  function toggleRow(key: string) {
    setExpandedRows((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  return (
    <section className="engine-pivot" aria-label={`${view.label} pivot table`}>
      <header className="engine-view-toolbar">
        <div>
          <h2>{view.label}</h2>
          <p>{filtered.length} records · {rowField?.label ?? view.rowDimension} by {columnField?.label ?? view.columnDimension}</p>
        </div>
        <div className="engine-pivot__tools">
          <label>Measure
            <select aria-label="Pivot measure" value={measureField} onChange={(event) => setMeasureField(event.target.value)}>
              {view.measures.map((measure) => <option value={measure.field} key={measure.field}>{measure.label}</option>)}
            </select>
          </label>
          {model.permissions.canExport && <button type="button" className="button button--secondary" onClick={exportPivot}>Export</button>}
        </div>
      </header>
      <FilterBuilder fields={model.fields} value={filters} onChange={setFilters} />
      {filtered.length ? (
        <div className="engine-pivot__scroll">
          <table className="engine-pivot__table">
            <caption>Pivot summary. Choose a value cell to open its source records.</caption>
            <thead><tr>
              <th><button type="button" className="engine-pivot__sort" onClick={() => setAscending((value) => !value)}>{rowField?.label ?? view.rowDimension} {ascending ? "↑" : "↓"}</button></th>
              {columnKeys.map((key) => <th className="is-numeric" key={key}>{key}</th>)}
              <th className="is-numeric">Subtotal</th>
            </tr></thead>
            <tbody>
              {sortedRows.map((row) => {
                return (
                  <PivotRowGroup
                    key={row.key}
                    row={row}
                    columns={columnKeys}
                    columnDimension={view.columnDimension}
                    measure={selectedMeasure}
                    measureDefinition={measureDefinition}
                    subtotal={aggregateRecords(row.records, selectedMeasure.field, selectedMeasure.aggregation)}
                    recordLabelField={model.recordLabelField}
                    expanded={expandedRows.has(row.key)}
                    onToggle={() => toggleRow(row.key)}
                    onDrilldown={onDrilldown}
                  />
                );
              })}
            </tbody>
            <tfoot><tr><th>Grand total</th>{grandTotals.map((total, index) => <td className="is-numeric" key={columnKeys[index]}>{formatFieldValue(selectedMeasure.aggregation === "count" ? { name: selectedMeasure.field, label: selectedMeasure.label, type: "integer" } : measureDefinition ?? { name: selectedMeasure.field, label: selectedMeasure.label, type: "float" }, total)}</td>)}<td className="is-numeric">{formatFieldValue(selectedMeasure.aggregation === "count" ? { name: selectedMeasure.field, label: selectedMeasure.label, type: "integer" } : measureDefinition ?? { name: selectedMeasure.field, label: selectedMeasure.label, type: "float" }, grandTotal)}</td></tr></tfoot>
          </table>
        </div>
      ) : <p className="engine-view-empty">No records match the current filters.</p>}
    </section>
  );
}

function PivotRowGroup({
  row,
  columns,
  columnDimension,
  measure,
  measureDefinition,
  subtotal,
  recordLabelField,
  expanded,
  onToggle,
  onDrilldown,
}: {
  row: PivotRow;
  columns: string[];
  columnDimension: string;
  measure: PivotViewDefinition["measures"][number];
  measureDefinition?: FieldDefinition;
  subtotal: number;
  recordLabelField: string;
  expanded: boolean;
  onToggle: () => void;
  onDrilldown: (records: EngineRecord[]) => void;
}) {
  const format = (value: number) => formatFieldValue(measureDefinition ?? { name: measure.field, label: measure.label, type: "float" }, value);
  return (
    <>
      <tr className="engine-pivot__group-row">
        <th scope="row"><button type="button" aria-expanded={expanded} onClick={onToggle}>{expanded ? "−" : "+"} {row.key} <small>{row.records.length}</small></button></th>
        {columns.map((column) => {
          const value = row.cells.get(column) ?? 0;
          const matching = row.cellRecords.get(column) ?? [];
          return <td className="is-numeric" key={column}><button type="button" className="engine-pivot__cell" onClick={() => onDrilldown(matching)}>{format(value)}</button></td>;
        })}
        <td className="is-numeric">{format(subtotal)}</td>
      </tr>
      {expanded && row.records.map((record) => (
        <tr className="engine-pivot__record" key={record.id}>
          <th scope="row">↳ {String(record.values[recordLabelField] ?? record.id)}</th>
          {columns.map((column) => <td className="is-numeric" key={column}>{valueKey(record.values[columnDimension]) === column && typeof record.values[measure.field] === "number" ? format(Number(record.values[measure.field])) : "—"}</td>)}
          <td className="is-numeric"><button type="button" className="button button--ghost" onClick={() => onDrilldown([record])}>Open record</button></td>
        </tr>
      ))}
    </>
  );
}
