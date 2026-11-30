import { Fragment, useEffect, useMemo, useState } from "react";
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { useQuery } from "@tanstack/react-query";
import { Add01Icon, ArrowDown01Icon, ArrowUp01Icon, Search01Icon } from "@hugeicons/core-free-icons";
import { Link, useSearchParams } from "react-router-dom";
import { useProviders } from "../app/AppProviders";
import { Button, EmptyState, IconButton, SelectField, Skeleton } from "../components/ui/Primitives";
import { Icon } from "../components/ui/Icon";
import { PageTitle } from "../layouts/AppShell";
import type { Contact } from "../types/domain";

function currency(value: number) {
  return `PKR ${new Intl.NumberFormat("en-PK").format(Math.abs(value))}${value < 0 ? " CR" : ""}`;
}

function contactBadge(status: Contact["status"]) {
  if (status === "Active") return "success";
  if (status === "Prospect") return "info";
  return "warning";
}

export function ContactsPage() {
  const providers = useProviders();
  const [searchParams] = useSearchParams();
  const searchFromUrl = searchParams.get("search") ?? "";
  const [globalFilter, setGlobalFilter] = useState(searchFromUrl);
  const [statusFilter, setStatusFilter] = useState("all");
  const [sorting, setSorting] = useState<SortingState>([{ id: "name", desc: false }]);
  const [expandedContact, setExpandedContact] = useState<string | null>(null);
  const { data: contacts = [], isPending, isError, error, refetch } = useQuery({
    queryKey: ["contacts"],
    queryFn: () => providers.contacts.listContacts(),
  });

  useEffect(() => {
    setGlobalFilter(searchFromUrl);
  }, [searchFromUrl]);

  const columns = useMemo<ColumnDef<Contact>[]>(() => [
    {
      accessorKey: "name",
      header: "Contact",
      cell: ({ row, getValue }) => (
        <button
          className="contact-name-button"
          type="button"
          aria-expanded={expandedContact === row.original.id}
          onClick={() => setExpandedContact((current) => current === row.original.id ? null : row.original.id)}
        >
          <strong>{String(getValue())}</strong>
          <small>{row.original.email}</small>
        </button>
      ),
    },
    { accessorKey: "company", header: "Company" },
    {
      accessorKey: "type",
      header: "Type",
      cell: ({ getValue }) => <span className="text-secondary">{String(getValue())}</span>,
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ getValue }) => {
        const status = getValue<Contact["status"]>();
        return <span className={`contact-status contact-status--${contactBadge(status)}`}><i className="contact-status__dot" aria-hidden="true" />{String(status)}</span>;
      },
    },
    {
      accessorKey: "balance",
      header: "Balance",
      cell: ({ getValue }) => <span className="numeric">{currency(getValue<number>())}</span>,
    },
    { accessorKey: "updatedAt", header: "Updated" },
  ], [expandedContact]);

  const table = useReactTable({
    data: contacts,
    columns,
    state: { globalFilter, sorting },
    onGlobalFilterChange: setGlobalFilter,
    onSortingChange: setSorting,
    globalFilterFn: "includesString",
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 8 } },
  });

  const filteredRows = table.getFilteredRowModel().rows;
  const pageRows = table.getRowModel().rows;
  const currentPage = table.getState().pagination.pageIndex;
  const pageSize = table.getState().pagination.pageSize;
  const shownStart = filteredRows.length ? currentPage * pageSize + 1 : 0;
  const shownEnd = Math.min((currentPage + 1) * pageSize, filteredRows.length);

  function changeStatus(value: string) {
    setStatusFilter(value);
    table.getColumn("status")?.setFilterValue(value === "all" ? undefined : value);
  }

  return (
    <div className="page">
      <PageTitle
        title="Contacts"
        description="People and organizations in this demonstration workspace."
        actions={<Link className="button button--primary" to="/contacts/new"><Icon icon={Add01Icon} size={16} /> New contact</Link>}
      />
      <div className="demo-banner">
        <span className="demo-banner__dot" />
        <p><strong>Synthetic business data.</strong> Not connected to Odoo or a customer database.</p>
        <span>{contacts.length} demo contacts</span>
      </div>

      <section className="contacts-workspace" aria-label="Contacts list">
        <div className="contacts-toolbar">
          <div className="contacts-toolbar__filters">
            <div className="contacts-search">
              <Icon icon={Search01Icon} size={17} />
              <input
                aria-label="Search contacts"
                placeholder="Find a contact"
                value={globalFilter}
                onChange={(event) => {
                  setGlobalFilter(event.target.value);
                  table.setPageIndex(0);
                }}
              />
              {globalFilter && <IconButton label="Clear search" onClick={() => setGlobalFilter("")}>×</IconButton>}
            </div>
            <SelectField
              label="Status filter"
              value={statusFilter}
              onValueChange={changeStatus}
              options={[
                { value: "all", label: "All statuses" },
                { value: "Active", label: "Active" },
                { value: "Prospect", label: "Prospect" },
                { value: "On hold", label: "On hold" },
              ]}
            />
          </div>
          <span className="contacts-toolbar__hint">Select a contact name to preview details</span>
        </div>

        <div className="table-scroll">
          <table className="data-table contacts-table">
            <thead>
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map((header) => {
                    const sorted = header.column.getIsSorted();
                    return (
                      <th key={header.id} aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : "none"}>
                        {header.isPlaceholder ? null : (
                          <button
                            className={`table-sort ${header.column.getCanSort() ? "" : "table-sort--static"}`}
                            type="button"
                            onClick={header.column.getToggleSortingHandler()}
                          >
                            {flexRender(header.column.columnDef.header, header.getContext())}
                            {sorted === "asc" && <Icon icon={ArrowUp01Icon} size={14} />}
                            {sorted === "desc" && <Icon icon={ArrowDown01Icon} size={14} />}
                          </button>
                        )}
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody>
              {isPending && Array.from({ length: 5 }, (_, index) => (
                <tr key={`loading-${index}`}><td colSpan={columns.length}><Skeleton className="table-skeleton" /></td></tr>
              ))}
              {isError && (
                <tr><td colSpan={columns.length}>
                  <div className="table-message">
                    <strong>Contacts could not be loaded</strong>
                    <span>{error instanceof Error ? error.message : "The mock provider returned an error."}</span>
                    <Button variant="secondary" onClick={() => void refetch()}>Try again</Button>
                  </div>
                </td></tr>
              )}
              {!isPending && !isError && pageRows.length === 0 && (
                <tr><td colSpan={columns.length}>
                  <EmptyState
                    title="No matching contacts"
                    description="Try another search or clear the current filters."
                    action={<Button variant="secondary" onClick={() => { setGlobalFilter(""); changeStatus("all"); }}>Clear filters</Button>}
                  />
                </td></tr>
              )}
              {!isPending && !isError && pageRows.map((row) => (
                <Fragment key={row.id}>
                  <tr className={expandedContact === row.original.id ? "is-expanded" : ""} key={row.id}>
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>
                    ))}
                  </tr>
                  {expandedContact === row.original.id && (
                    <tr className="contact-preview-row" key={`${row.id}-preview`}>
                      <td colSpan={columns.length}>
                        <div className="contact-preview">
                          <div><span>Phone</span><strong>{row.original.phone}</strong></div>
                          <div><span>Contact type</span><strong>{row.original.type}</strong></div>
                          <div><span>Balance</span><strong className="numeric">{currency(row.original.balance)}</strong></div>
                          <Link to={`/contacts/${row.original.id}/edit`}>Edit contact <span aria-hidden="true">→</span></Link>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>

        <footer className="table-pagination">
          <span>Showing {shownStart}–{shownEnd} of {filteredRows.length} contacts</span>
          <div className="table-pagination__actions">
            <label className="page-size-select">
              <span>Rows</span>
              <select aria-label="Rows per page" value={pageSize} onChange={(event) => table.setPageSize(Number(event.target.value))}>
                {[5, 8, 15].map((size) => <option key={size} value={size}>{size}</option>)}
              </select>
            </label>
            <Button variant="secondary" disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()}>Previous</Button>
            <span className="page-number">{currentPage + 1} / {Math.max(table.getPageCount(), 1)}</span>
            <Button variant="secondary" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()}>Next</Button>
          </div>
        </footer>
      </section>
    </div>
  );
}
