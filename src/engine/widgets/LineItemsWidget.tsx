import type { ChangeEvent } from "react";
import type { FieldRendererProps } from "../registries";
import { calculateLineTotals } from "../calculations";
import { validateLineItems } from "../validation";
import { formatFieldValue, formatMoney } from "../format";

const numeric = new Set(["integer", "float", "money", "percentage"]);

export function LineItemsWidget(props: FieldRendererProps) {
  const { field, value, options = [], disabled, readOnly, invalid, onChange, relationOptions = {} } = props;
  const columns = field.lineItemFields ?? [];
  const context = field.context ?? {};
  const currency = field.currency ?? "PKR";
  const calcOptions = {
    taxRate: typeof context.taxRate === "number" ? context.taxRate : undefined,
    discountField: typeof context.discountField === "string" ? context.discountField : undefined,
    subtotalField: typeof context.subtotalField === "string" ? context.subtotalField : undefined,
  };
  const totals = calculateLineTotals(value, columns, calcOptions);
  const issues = validateLineItems(columns, totals.lines);
  const lines = totals.lines;

  function commit(next: Array<Record<string, unknown>>) {
    onChange?.(calculateLineTotals(next, columns, calcOptions).lines);
  }

  function update(index: number, name: string, nextValue: unknown) {
    commit(lines.map((line, position) => position === index ? { ...line, [name]: nextValue } : line));
  }

  function move(index: number, offset: number) {
    const target = index + offset;
    if (target < 0 || target >= lines.length) return;
    const next = [...lines];
    [next[index], next[target]] = [next[target], next[index]];
    commit(next);
  }

  function cell(index: number, line: Record<string, unknown>, column: (typeof columns)[number]) {
    const current = line[column.name];
    const issue = issues.find((entry) => entry.field === `${column.name}-${index + 1}`);
    if (readOnly || column.readonly || column.compute) {
      return <span className={numeric.has(column.type) ? "engine-widget__number" : undefined}>
        {column.type === "money" ? formatMoney(Number(current ?? 0), currency, field.precision) : formatFieldValue(column, current)}
      </span>;
    }
    const common = {
      "aria-label": `${column.label} for line ${index + 1}`,
      "aria-invalid": Boolean(issue) || undefined,
      disabled,
      value: current === null || current === undefined ? "" : String(current),
    };
    if (column.type === "many2one" || column.type === "selection") {
      const configured = relationOptions[column.name] ?? relationOptions[field.name] ?? (column.options ?? []).map((option) => ({ value: option.value, label: option.label }));
      const choices = configured.length ? configured : options;
      return <select {...common} onChange={(event: ChangeEvent<HTMLSelectElement>) => {
        const choice = choices.find((option) => option.value === event.target.value);
        update(index, column.name, choice ? { id: choice.value, name: choice.label } : "");
      }}>
        <option value="">Choose {column.label.toLowerCase()}</option>
        {choices.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
      </select>;
    }
    return <input {...common} type={column.type === "char" ? "text" : "number"} step={column.type === "integer" ? "1" : "any"} min={0} onChange={(event) => update(index, column.name, column.type === "char" ? event.target.value : event.target.value === "" ? "" : Number(event.target.value))} />;
  }

  return (
    <div className="engine-line-items" id={field.name} aria-invalid={invalid || undefined}>
      <div className="engine-line-items__scroll">
        <table className="engine-line-items__table">
          <caption className="sr-only">{field.label} — demonstration calculations only</caption>
          <thead><tr>{columns.map((column) => <th key={column.name}>{column.label}</th>)}<th><span className="sr-only">Line actions</span></th></tr></thead>
          <tbody>
            {lines.map((line, index) => <tr key={index}>
              {columns.map((column) => <td key={column.name} className={numeric.has(column.type) ? "is-numeric" : undefined}>{cell(index, line, column)}</td>)}
              <td className="engine-line-items__actions">
                {!readOnly && !disabled && <>
                  <button type="button" aria-label={`Duplicate line ${index + 1}`} onClick={() => commit([...lines.slice(0, index + 1), { ...lines[index] }, ...lines.slice(index + 1)])}>Duplicate</button>
                  <button type="button" aria-label={`Move line ${index + 1} up`} disabled={index === 0} onClick={() => move(index, -1)}>↑</button>
                  <button type="button" aria-label={`Move line ${index + 1} down`} disabled={index === lines.length - 1} onClick={() => move(index, 1)}>↓</button>
                  <button type="button" aria-label={`Remove line ${index + 1}`} onClick={() => commit(lines.filter((_, position) => position !== index))}>Remove</button>
                </>}
              </td>
            </tr>)}
            {!lines.length && <tr><td colSpan={columns.length + 1}><p className="engine-widget__empty">No lines added yet. Add the first line item to begin.</p></td></tr>}
          </tbody>
          <tfoot>
            <tr><th scope="row" colSpan={Math.max(1, columns.length - 3)}>Mock totals</th>
              <td className="is-numeric">Subtotal {formatMoney(totals.subtotal, currency, field.precision)}</td>
              <td className="is-numeric">Discount {formatMoney(totals.discount, currency, field.precision)}</td>
              <td className="is-numeric">Tax {formatMoney(totals.tax, currency, field.precision)}</td>
              <td className="is-numeric"><strong>Total {formatMoney(totals.total, currency, field.precision)}</strong></td>
            </tr>
          </tfoot>
        </table>
      </div>
      {issues.length > 0 && <p className="engine-line-items__issues" role="alert">{issues[0].message} {issues.length > 1 ? `(+${issues.length - 1} more)` : ""}</p>}
      {!readOnly && !disabled && <button type="button" className="button button--secondary" onClick={() => commit([...lines, {}])}>Add line</button>}
      <p className="engine-line-items__note">Demonstration arithmetic only. The future Odoo provider remains authoritative for amounts, rounding, tax rules and workflow validation.</p>
    </div>
  );
}

export const lineItemWidgetKeys = ["line-items", "transaction-lines", "one2many-lines"];
