import type { ChangeEvent } from "react";
import type { FieldRendererProps } from "../registries";
import { formatDuration, formatMoney, formatPercentage, formatFieldValue } from "../format";

const textWidgets = ["char", "short-text", "text", "long-text", "textarea", "rich-text"];
const numberWidgets = ["integer", "decimal", "money", "currency", "percentage", "duration"];
const choiceWidgets = ["selection", "select", "dropdown"];
const multiWidgets = ["multi-select", "multi-selection", "tags-input"];

function displayedValue({ field, value }: FieldRendererProps) {
  if (value === null || value === undefined || value === "") return "—";
  const widget = field.widget ?? field.type;
  if (widget === "duration" && typeof value === "number") return formatDuration(value);
  if (widget === "percentage" && typeof value === "number") return formatPercentage(value, field.precision);
  if (["money", "currency"].includes(widget) && typeof value === "number") return formatMoney(value, field.currency, field.precision);
  if (widget === "date-range" && value && typeof value === "object") {
    const range = value as { from?: string; to?: string };
    return `${range.from || "—"} → ${range.to || "—"}`;
  }
  if (Array.isArray(value)) return value.map((entry) => typeof entry === "object" && entry && "label" in entry ? String(entry.label) : String(entry)).join(", ") || "—";
  return formatFieldValue(field, value);
}

function inputProps(props: FieldRendererProps) {
  return {
    id: props.field.name,
    name: props.field.name,
    "aria-label": props.field.label,
    disabled: props.disabled || props.loading,
    required: props.required,
    "aria-invalid": props.invalid || undefined,
    "aria-describedby": props.field.help ? `${props.field.name}-help` : undefined,
  };
}

function numberValue(value: unknown) {
  return value === null || value === undefined || value === "" ? "" : String(value);
}

function parseNumber(value: string) {
  return value === "" ? "" : Number(value);
}

/** One metadata-driven control covering the standard field and widget catalogue. */
export function StandardWidget(props: FieldRendererProps) {
  const { field, value, options = field.options ?? [], disabled, readOnly, loading, invalid, onChange } = props;
  const widget = field.widget ?? field.type;
  const shared = inputProps(props);

  if (loading) return <span className="engine-widget__loading" role="status">Loading {field.label.toLowerCase()}…</span>;
  if (readOnly) return <output id={field.name} className="engine-widget__readonly">{displayedValue(props)}</output>;

  const update = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => onChange?.(event.target.value);

  if (textWidgets.includes(widget)) {
    return widget === "rich-text" || widget === "long-text" || widget === "textarea" || field.type === "text"
      ? <textarea {...shared} rows={4} placeholder={field.placeholder} value={String(value ?? "")} onChange={update} />
      : <input {...shared} type="text" placeholder={field.placeholder} value={String(value ?? "")} onChange={update} />;
  }
  if (widget === "email") return <input {...shared} type="email" placeholder={field.placeholder} value={String(value ?? "")} onChange={update} />;
  if (["phone", "tel"].includes(widget)) return <input {...shared} type="tel" placeholder={field.placeholder} value={String(value ?? "")} onChange={update} />;
  if (widget === "url") return <input {...shared} type="url" placeholder={field.placeholder} value={String(value ?? "")} onChange={update} />;
  if (widget === "password") return <input {...shared} type="password" autoComplete="off" value={String(value ?? "")} onChange={update} />;
  if (widget === "color") return <input {...shared} type="color" value={String(value || "#30352F")} onChange={update} />;
  if (["barcode", "serial-number", "batch-number"].includes(widget)) return <input {...shared} inputMode="numeric" placeholder={field.placeholder ?? "Scan or enter code"} value={String(value ?? "")} onChange={update} />;

  if (numberWidgets.includes(widget)) {
    const step = field.type === "integer" || widget === "integer" ? "1" : field.precision ? String(1 / 10 ** field.precision) : "any";
    return <input {...shared} type="number" step={step} min={field.validation?.min} max={field.validation?.max} placeholder={field.placeholder} value={numberValue(value)} onChange={(event) => onChange?.(parseNumber(event.target.value))} />;
  }
  if (["boolean", "checkbox", "toggle"].includes(widget)) {
    if (widget === "toggle") return (
      <button type="button" role="switch" id={field.name} aria-label={field.label} aria-checked={Boolean(value)} disabled={disabled} className="engine-widget__toggle" onClick={() => onChange?.(!value)}>
        <span>{value ? "On" : "Off"}</span>
      </button>
    );
    return <input {...shared} type="checkbox" checked={Boolean(value)} onChange={(event) => onChange?.(event.target.checked)} />;
  }
  if (widget === "radio") return (
    <div className="engine-widget__radios" role="radiogroup" aria-label={field.label} aria-invalid={invalid || undefined}>
      {options.map((option) => (
        <label key={option.value}>
          <input type="radio" name={field.name} value={option.value} checked={String(value ?? "") === option.value} disabled={disabled} onChange={() => onChange?.(option.value)} />
          {option.label}
        </label>
      ))}
    </div>
  );
  if (choiceWidgets.includes(widget)) return (
    <select {...shared} value={String(value ?? "")} onChange={update}>
      <option value="">Choose {field.label.toLowerCase()}</option>
      {options.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
    </select>
  );
  if (multiWidgets.includes(widget)) {
    const selected = Array.isArray(value) ? value.map(String) : [];
    return (
      <div className="engine-widget__multi" aria-label={field.label}>
        {selected.map((entry) => <span className="engine-widget__chip" key={entry}>{options.find((option) => option.value === entry)?.label ?? entry}<button type="button" aria-label={`Remove ${entry}`} disabled={disabled} onClick={() => onChange?.(selected.filter((item) => item !== entry))}>×</button></span>)}
        <select aria-label={`Add ${field.label.toLowerCase()}`} value="" disabled={disabled} onChange={(event) => { if (event.target.value) onChange?.([...selected, event.target.value]); }}>
          <option value="">Add {field.label.toLowerCase()}</option>
          {options.filter((option) => !selected.includes(option.value)).map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
        </select>
      </div>
    );
  }
  if (widget === "date-range") {
    const range = value && typeof value === "object" ? value as { from?: string; to?: string } : {};
    return (
      <div className="engine-widget__range">
        <input aria-label={`${field.label} from`} type="date" disabled={disabled} value={range.from ?? ""} onChange={(event) => onChange?.({ ...range, from: event.target.value })} />
        <span aria-hidden="true">→</span>
        <input aria-label={`${field.label} to`} type="date" disabled={disabled} value={range.to ?? ""} onChange={(event) => onChange?.({ ...range, to: event.target.value })} />
      </div>
    );
  }
  if (["date", "datetime", "time"].includes(widget)) return <input {...shared} type={widget === "date" ? "date" : widget === "time" ? "time" : "datetime-local"} value={String(value ?? "")} onChange={update} />;
  if (["currency-select", "country", "language", "timezone", "uom", "unit-of-measure"].includes(widget)) {
    const defaults: Record<string, Array<{ value: string; label: string }>> = {
      "currency-select": [{ value: "PKR", label: "PKR — Pakistani rupee" }, { value: "USD", label: "USD — US dollar" }, { value: "EUR", label: "EUR — Euro" }],
      language: [{ value: "en", label: "English" }, { value: "ur", label: "اردو (Urdu)" }],
      timezone: [{ value: "Asia/Karachi", label: "Asia/Karachi (PKT)" }, { value: "UTC", label: "UTC" }],
    };
    return <select {...shared} value={String(value ?? "PKR")} onChange={update}>
      {options.length ? options.map((option) => <option value={option.value} key={option.value}>{option.label}</option>) : (defaults[widget] ?? []).map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
    </select>;
  }
  return <output className="engine-field-fallback">Unsupported field or widget: {field.unsupportedType ?? widget} · {displayedValue(props)}</output>;
}

export const standardWidgetKeys = [
  ...textWidgets, "email", "phone", "tel", "url", "password", "color", "barcode", "serial-number", "batch-number",
  ...numberWidgets, "boolean", "checkbox", "toggle", "radio", ...choiceWidgets, ...multiWidgets,
  "date", "datetime", "time", "date-range", "currency-select", "country", "language", "timezone", "uom", "unit-of-measure",
];
