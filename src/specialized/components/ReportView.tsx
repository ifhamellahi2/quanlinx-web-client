import type { ReactNode } from "react";
import { ReportContainer, SectionHeader } from "../../components/ui/Layout";

export interface ReportColumn {
  key: string;
  label: string;
  numeric?: boolean;
}

export interface ReportRow {
  id: string;
  cells: Record<string, ReactNode>;
}

export interface ReportSection {
  id: string;
  title: string;
  description?: string;
  columns: ReportColumn[];
  rows: ReportRow[];
  empty?: ReactNode;
  footer?: ReactNode;
}

/**
 * Table presentation for supplied report metadata and final values. Callers do
 * the aggregation; this component never calculates, posts or reconciles.
 */
export function ReportTable({
  columns,
  rows,
  empty = "No values were supplied for this section.",
  label,
}: {
  columns: ReportColumn[];
  rows: ReportRow[];
  empty?: ReactNode;
  label?: string;
}) {
  if (!rows.length) return <p className="v2-hint">{empty}</p>;
  return (
    <div className="table-scroll">
      <table className="data-table specialized-report-table" aria-label={label}>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} className={column.numeric ? "is-numeric" : undefined}>{column.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              {columns.map((column) => (
                <td key={column.key} className={column.numeric ? "is-numeric" : undefined}>{row.cells[column.key]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Reusable presentation for supplied report metadata and values. It performs no
 * aggregation, posting or accounting calculation; callers pass final values.
 */
export function ReportView({
  title,
  description,
  meta,
  actions,
  sections,
  notes,
  footer,
}: {
  title: string;
  description?: string;
  meta?: ReactNode;
  actions?: ReactNode;
  sections: ReportSection[];
  notes?: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <ReportContainer title={title} description={description} meta={meta} actions={actions} footer={footer}>
      <div className="specialized-report">
        {sections.map((section) => (
          <section className="specialized-report__section" key={section.id} aria-label={section.title}>
            <SectionHeader level={3} title={section.title} description={section.description} />
            <ReportTable columns={section.columns} rows={section.rows} empty={section.empty} label={section.title} />
            {section.footer}
          </section>
        ))}
        {notes && <p className="v2-hint">{notes}</p>}
      </div>
    </ReportContainer>
  );
}
