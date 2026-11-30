import type { ChangeEvent } from "react";
import type { LineItemFieldDefinition } from "../contracts";
import { formatFieldValue } from "../format";
import { fieldRegistry, widgetRegistry, type FieldRenderer, type FieldRendererProps } from "../registries";
import "../widgets";

type Props = FieldRendererProps & { lineItemFields?: LineItemFieldDefinition[] };

function TextControl({ field, value, disabled, onChange }: Props) {
  const isEmail = field.type === "email";
  const isPhone = field.type === "phone";
  const shared = {
    id: field.name,
    name: field.name,
    placeholder: field.placeholder,
    disabled,
    value: String(value ?? ""),
    autoComplete: isEmail ? "email" : isPhone ? "tel" : "off",
    spellCheck: false,
    enterKeyHint: "done" as const,
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange?.(event.target.value),
  };
  return field.type === "text"
    ? <textarea {...shared} rows={4} />
    : <input {...shared} type={isEmail ? "email" : isPhone ? "tel" : "text"} inputMode={isEmail ? "email" : isPhone ? "tel" : "text"} />;
}

function NumberControl({ field, value, disabled, onChange }: Props) {
  return (
    <input
      id={field.name}
      name={field.name}
      type="number"
      step={field.type === "integer" ? "1" : field.precision ? String(1 / (10 ** field.precision)) : "any"}
      value={value === null || value === undefined ? "" : String(value)}
      disabled={disabled}
      placeholder={field.placeholder}
      inputMode={field.type === "integer" ? "numeric" : "decimal"}
      autoComplete="off"
      spellCheck={false}
      enterKeyHint="done"
      onChange={(event) => onChange?.(event.target.value === "" ? "" : Number(event.target.value))}
    />
  );
}

function BooleanControl({ field, value, disabled, onChange }: Props) {
  return <input id={field.name} name={field.name} type="checkbox" checked={Boolean(value)} disabled={disabled} onChange={(event) => onChange?.(event.target.checked)} />;
}

function DateControl({ field, value, disabled, onChange }: Props) {
  return (
    <input
      id={field.name}
      name={field.name}
      type={field.type === "datetime" ? "datetime-local" : "date"}
      value={String(value ?? "")}
      disabled={disabled}
      onChange={(event) => onChange?.(event.target.value)}
    />
  );
}

function ChoiceControl({ field, value, options, disabled, onChange }: Props) {
  return (
    <select id={field.name} name={field.name} value={String(value ?? "")} disabled={disabled} onChange={(event) => onChange?.(event.target.value)}>
      <option value="">Choose {field.label.toLocaleLowerCase()}</option>
      {(options ?? field.options ?? []).map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
    </select>
  );
}

function RelationControl({ field, value, options, disabled, onChange }: Props) {
  const many = field.type === "many2many" || field.type === "one2many";
  const normalize = (entry: unknown) => entry && typeof entry === "object" && "id" in entry
    ? String((entry as { id: unknown }).id)
    : String(entry ?? "");
  const selected = many ? (Array.isArray(value) ? value.map(normalize) : []) : normalize(value);
  return (
    <select
      id={field.name}
      name={field.name}
      multiple={many}
      value={selected}
      disabled={disabled}
      onChange={(event) => onChange?.(many
        ? Array.from(event.currentTarget.selectedOptions, (option) => option.value)
        : event.target.value)}
    >
      {!many && <option value="">Choose {field.label.toLocaleLowerCase()}</option>}
      {(options ?? []).map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
    </select>
  );
}

function LineItemControl({ field, value, options = [], lineItemFields = [], disabled, onChange }: Props) {
  const lines = Array.isArray(value) ? value.filter((line): line is Record<string, unknown> => Boolean(line) && typeof line === "object").map((line) => ({ ...line })) : [];

  function withComputedValues(line: Record<string, unknown>) {
    const updated = { ...line };
    for (const column of lineItemFields) {
      if (column.compute?.operation !== "multiply") continue;
      const [left, right] = column.compute.fields;
      const total = Number(updated[left] ?? 0) * Number(updated[right] ?? 0);
      updated[column.name] = Number.isFinite(total) ? total : 0;
    }
    return updated;
  }

  function updateLine(index: number, name: string, nextValue: unknown) {
    const next = lines.map((line, position) => position === index ? withComputedValues({ ...line, [name]: nextValue }) : line);
    onChange?.(next);
  }

  function renderCell(column: LineItemFieldDefinition, line: Record<string, unknown>, index: number) {
    const current = line[column.name];
    if (column.readonly || column.compute) {
      return formatFieldValue(column, current);
    }
    if (column.type === "many2one") {
      const selected = current && typeof current === "object" && "id" in current ? String((current as { id: unknown }).id) : String(current ?? "");
      return <select aria-label={`${column.label} for line ${index + 1}`} disabled={disabled} value={selected} onChange={(event) => {
        const selectedOption = options.find((option) => option.value === event.target.value);
        updateLine(index, column.name, selectedOption ? { id: selectedOption.value, name: selectedOption.label } : "");
      }}>
        <option value="">Choose product</option>
        {options.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
      </select>;
    }
    return <input
      aria-label={`${column.label} for line ${index + 1}`}
      type={column.type === "char" ? "text" : "number"}
      step={column.type === "integer" ? "1" : "any"}
      disabled={disabled}
      value={String(current ?? "")}
      inputMode={column.type === "char" ? "text" : column.type === "integer" ? "numeric" : "decimal"}
      autoComplete="off"
      spellCheck={false}
      enterKeyHint="done"
      onChange={(event) => updateLine(index, column.name, column.type === "char" ? event.target.value : event.target.value === "" ? "" : Number(event.target.value))}
    />;
  }

  return (
    <div className="engine-line-items" id={field.name}>
      <div className="engine-line-items__scroll">
        <table>
          <thead><tr>{lineItemFields.map((column) => <th key={column.name}>{column.label}</th>)}<th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {lines.map((line, index) => <tr key={index}>
              {lineItemFields.map((column) => <td key={column.name} className={column.type === "money" || column.type === "integer" || column.type === "float" ? "is-numeric" : undefined}>{renderCell(column, withComputedValues(line), index)}</td>)}
              <td><button type="button" className="button button--ghost" aria-label={`Remove line ${index + 1}`} disabled={disabled} onClick={() => onChange?.(lines.filter((_, position) => position !== index))}>Remove</button></td>
            </tr>)}
            {lines.length === 0 && <tr><td colSpan={lineItemFields.length + 1}>No lines added yet.</td></tr>}
          </tbody>
        </table>
      </div>
      <button type="button" className="button button--secondary" disabled={disabled} onClick={() => onChange?.([...lines, withComputedValues({})])}>Add line</button>
    </div>
  );
}

function AttachmentControl({ field, value, disabled, onChange }: Props) {
  const files = Array.isArray(value) ? value.map(String) : [];
  return (
    <div className="engine-attachment-field">
      {files.length > 0 && <span>{files.join(", ")}</span>}
      <input id={field.name} name={field.name} type="file" multiple disabled={disabled} onChange={(event) => onChange?.(Array.from(event.currentTarget.files ?? [], (file) => file.name))} />
    </div>
  );
}

function UnsupportedField({ field, value }: Props) {
  return <output className="engine-field-fallback">{formatFieldValue(field, value)} · Unsupported field or widget: {field.unsupportedType ?? field.widget ?? field.type}</output>;
}

const textRenderer: FieldRenderer = TextControl;
const numberRenderer: FieldRenderer = NumberControl;
const booleanRenderer: FieldRenderer = BooleanControl;
const dateRenderer: FieldRenderer = DateControl;
const choiceRenderer: FieldRenderer = ChoiceControl;
const relationRenderer: FieldRenderer = RelationControl;
const attachmentRenderer: FieldRenderer = AttachmentControl;

for (const type of ["char", "text", "email", "phone"] as const) fieldRegistry.register(type, textRenderer);
for (const type of ["integer", "float", "money"] as const) fieldRegistry.register(type, numberRenderer);
fieldRegistry.register("boolean", booleanRenderer);
fieldRegistry.register("date", dateRenderer);
fieldRegistry.register("datetime", dateRenderer);
fieldRegistry.register("selection", choiceRenderer);
fieldRegistry.register("status", choiceRenderer);
for (const type of ["many2one", "many2many", "one2many"] as const) fieldRegistry.register(type, relationRenderer);
fieldRegistry.register("attachment", attachmentRenderer);

export function FieldControl(props: Props) {
  if (props.field.widget) {
    const WidgetRenderer = widgetRegistry.resolve(props.field) ?? UnsupportedField;
    return <WidgetRenderer {...props} />;
  }
  if (props.field.type === "one2many" && (props.lineItemFields?.length || props.field.lineItemFields?.length)) {
    return <LineItemControl {...props} />;
  }
  const Renderer = fieldRegistry.resolve(props.field) ?? UnsupportedField;
  return <Renderer {...props} />;
}
