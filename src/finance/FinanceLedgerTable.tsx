import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Button } from "../components/ui/Primitives";
import type { EngineRecord } from "../engine/contracts";
import {
  downloadCsv,
  hasOverdue,
  invoiceCustomer,
  invoiceOutstanding,
  invoiceStatusLabel,
  invoiceStatusTone,
  invoiceTotal,
  money,
  recordDate,
  textValue,
} from "./finance-utils";

type SortField = "name" | "customer" | "type" | "invoice_date" | "due_date" | "amount_total" | "amount_residual" | "status";

const PAGE_SIZE = 8;

function sortValue(record: EngineRecord, field: SortField) {
  if (field === "customer") return invoiceCustomer(record).toLowerCase();
  if (field === "type") return "customer invoice";
  if (field === "amount_total") return invoiceTotal(record);
  if (field === "amount_residual") return invoiceOutstanding(record);
  if (field === "status") return textValue(record.values.status).toLowerCase();
  return textValue(record.values[field]).toLowerCase();
}

export function FinanceLedgerTable({
  records,
  mode = "invoices",
  initialStatus = "",
  onStatusChange,
}: {
  records: EngineRecord[];
  mode?: "invoices" | "transactions";
  initialStatus?: string;
  onStatusChange?: (status: string) => void;
}) {
  const singular = mode === "transactions" ? "transaction" : "invoice";
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState(initialStatus);
  const [sort, setSort] = useState<{ field: SortField; direction: "asc" | "desc" }>({ field: "invoice_date", direction: "desc" });
  const [page, setPage] = useState(1);
  const [density, setDensity] = useState<"comfortable" | "compact">("comfortable");

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    return records
      .filter((record) => !status || textValue(record.values.status) === status)
      .filter((record) => {
        if (!search) return true;
        return [
          textValue(record.values.name),
          invoiceCustomer(record),
          textValue(record.values.status),
          textValue(record.values.reference),
        ].some((value) => value.toLowerCase().includes(search));
      })
      .sort((first, second) => {
        const left = sortValue(first, sort.field);
        const right = sortValue(second, sort.field);
        const comparison = typeof left === "number" && typeof right === "number"
          ? left - right
          : String(left).localeCompare(String(right));
        return sort.direction === "asc" ? comparison : -comparison;
      });
  }, [records, query, status, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  function updateQuery(value: string) {
    setQuery(value);
    setPage(1);
  }
  function updateStatus(value: string) {
    setStatus(value);
    setPage(1);
    onStatusChange?.(value);
  }
  function toggleSort(field: SortField) {
    setSort((current) => current.field === field
      ? { field, direction: current.direction === "asc" ? "desc" : "asc" }
      : { field, direction: field === "invoice_date" || field === "due_date" ? "desc" : "asc" });
  }
  function exportRows() {
    downloadCsv(`quanlinx-${mode}.csv`, [
      ["Reference", "Customer", "Type", "Invoice date", "Due date", "Amount (PKR)", "Currency", "Outstanding (PKR)", "Status"],
      ...filtered.map((record) => [
        textValue(record.values.name),
        invoiceCustomer(record),
        "Customer invoice",
        textValue(record.values.invoice_date),
        textValue(record.values.due_date),
        invoiceTotal(record),
        "PKR",
        invoiceOutstanding(record),
        invoiceStatusLabel(record.values.status),
      ]),
    ]);
  }

  function sortHeader(label: string, field: SortField, numeric = false) {
    const active = sort.field === field;
    return (
      <th className={numeric ? "is-numeric" : ""} aria-sort={active ? (sort.direction === "asc" ? "ascending" : "descending") : "none"}>
        <button className="fin-sort" type="button" onClick={() => toggleSort(field)}>
          {label}
          <span className="fin-sort__arrow" aria-hidden="true">{active ? (sort.direction === "asc" ? "↑" : "↓") : "↕"}</span>
        </button>
      </th>
    );
  }

  return (
    <section className="fin-panel" aria-label={mode === "transactions" ? "Financial transactions" : "Customer invoices"}>
      <div className="fin-toolbar">
        <label className="fin-search">
          <span className="sr-only">Search {mode}</span>
          <input
            type="search"
            value={query}
            onChange={(event) => updateQuery(event.target.value)}
            placeholder={mode === "transactions" ? "Search reference or customer" : "Search invoices"}
          />
        </label>
        <label>
          <span className="sr-only">Filter by status</span>
          <select className="fin-select" aria-label="Filter by status" value={status} onChange={(event) => updateStatus(event.target.value)}>
            <option value="">All statuses</option>
            <option value="draft">Draft</option>
            <option value="posted">Posted</option>
            <option value="paid">Paid</option>
            <option value="overdue">Overdue</option>
          </select>
        </label>
        <div className="fin-toggle" role="group" aria-label="Row density">
          <button type="button" aria-pressed={density === "comfortable"} onClick={() => setDensity("comfortable")}>Comfortable</button>
          <button type="button" aria-pressed={density === "compact"} onClick={() => setDensity("compact")}>Compact</button>
        </div>
        <span className="fin-toolbar__spacer" />
        <Button variant="secondary" onClick={exportRows}>Export CSV</Button>
      </div>

      {visible.length === 0 ? (
        <div className="fin-empty">
          <h3>No {mode} match</h3>
          <p>{records.length === 0 ? `There are no ${singular} records for this demonstration company.` : "Try a different search term or status filter."}</p>
          {records.length > 0 && <Button variant="ghost" onClick={() => { updateQuery(""); updateStatus(""); }}>Clear filters</Button>}
        </div>
      ) : (
        <div className="fin-table-wrap">
          <table className={`fin-table ${density === "compact" ? "fin-table--compact" : ""}`}>
            <caption className="sr-only">{mode === "transactions" ? "Financial transactions" : "Customer invoices"}</caption>
            <thead>
              <tr>
                {sortHeader("Reference", "name")}
                {sortHeader("Customer", "customer")}
                {sortHeader("Type", "type")}
                {sortHeader("Invoice date", "invoice_date")}
                {sortHeader("Due date", "due_date")}
                {sortHeader("Amount", "amount_total", true)}
                <th className="is-numeric">Currency</th>
                {sortHeader("Outstanding", "amount_residual", true)}
                {sortHeader("Status", "status")}
                <th><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((record) => (
                <tr key={record.id}>
                  <td data-label="Reference" className="fin-cell-primary">
                    <Link className="fin-ref" to={`/finance/invoices/${encodeURIComponent(record.id)}`}>{textValue(record.values.name)}</Link>
                    <span className="fin-sub">{textValue(record.values.reference) || "Customer invoice"}</span>
                  </td>
                  <td data-label="Customer">{invoiceCustomer(record)}</td>
                  <td data-label="Type">Customer invoice</td>
                  <td data-label="Invoice date">{recordDate(record.values.invoice_date)}</td>
                  <td data-label="Due date">{recordDate(record.values.due_date)}</td>
                  <td data-label="Amount" className="is-numeric">{money(invoiceTotal(record))}</td>
                  <td data-label="Currency" className="is-numeric">PKR</td>
                  <td data-label="Outstanding" className="is-numeric">{money(invoiceOutstanding(record))}</td>
                  <td data-label="Status">
                    <Badge tone={invoiceStatusTone(record.values.status)}>{invoiceStatusLabel(record.values.status)}</Badge>
                    {hasOverdue(record) && <span className="fin-sub">Past due</span>}
                  </td>
                  <td data-label="Actions" className="fin-cell-action">
                    <Link className="fin-row-action" to={`/finance/invoices/${encodeURIComponent(record.id)}`}>Open</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="fin-table-footer">
        <span>
          {filtered.length === 0 ? "0 records" : `${(currentPage - 1) * PAGE_SIZE + 1}–${Math.min(currentPage * PAGE_SIZE, filtered.length)} of ${filtered.length}`}
          {filtered.length !== records.length ? ` · ${records.length} total` : ""}
        </span>
        <div className="fin-pager">
          <button type="button" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>Previous</button>
          <span>Page {currentPage} of {totalPages}</span>
          <button type="button" disabled={currentPage >= totalPages} onClick={() => setPage(currentPage + 1)}>Next</button>
        </div>
      </div>
    </section>
  );
}
