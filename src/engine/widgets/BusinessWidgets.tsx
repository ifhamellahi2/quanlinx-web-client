import { Badge, Avatar } from "../../components/ui/Primitives";
import { formatDateTime, formatMoney, formatNumber, formatPercentage } from "../format";
import type { FieldRendererProps } from "../registries";

const toneMap: Record<string, "neutral" | "success" | "warning" | "danger" | "info" | "iris" | "sky" | "sage" | "amber" | "rose"> = {
  information: "info", info: "info",
};

function tone(value: unknown) {
  return toneMap[String(value ?? "")] ?? (["neutral", "success", "warning", "danger", "info", "iris", "sky", "sage", "amber", "rose"].includes(String(value)) ? String(value) : "neutral") as "neutral";
}

function numeric(value: unknown) {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function status(props: FieldRendererProps) {
  const { field, value, options = field.options ?? [], onChange, disabled, readOnly } = props;
  if (readOnly) return <Badge tone={tone(options.find((option) => option.value === String(value))?.tone)}>{options.find((option) => option.value === String(value))?.label ?? String(value ?? "—")}</Badge>;
  if (!(field.context?.editable === true) || disabled) return <Badge tone={tone(options.find((option) => option.value === String(value))?.tone)}>{options.find((option) => option.value === String(value))?.label ?? String(value ?? "—")}</Badge>;
  return <select aria-label={field.label} value={String(value ?? "")} disabled={disabled} onChange={(event) => onChange?.(event.target.value)}>
    {options.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
  </select>;
}

export function BusinessWidget(props: FieldRendererProps) {
  const { field, value, options = field.options ?? [], disabled, readOnly, invalid, onChange } = props;
  const widget = field.widget ?? field.type;
  const context = field.context ?? {};
  const currency = field.currency ?? "PKR";
  const label = options.find((option) => option.value === String(value))?.label ?? (value === null || value === undefined || value === "" ? "—" : String(value));

  if (widget === "status-bar" || widget === "workflow-status" || widget === "status-indicator" || widget === "approval-status" || widget === "payment-status") {
    if (widget === "status-bar") return (
      <ol className="engine-widget__status-bar" aria-label={field.label}>
        {options.map((option) => <li key={option.value} className={option.value === String(value) ? "is-current" : undefined} aria-current={option.value === String(value) ? "step" : undefined}>
          <Badge tone={tone(option.tone)}>{option.label}</Badge>
        </li>)}
      </ol>
    );
    return status(props);
  }
  if (widget === "priority" || widget === "star-rating" || widget === "rating") {
    const max = Number(context.max ?? 5);
    if (widget === "priority") return <select aria-label={field.label} value={String(value ?? "")} disabled={disabled || readOnly} onChange={(event) => onChange?.(event.target.value)}>
      {options.length ? options.map((option) => <option value={option.value} key={option.value}>{option.label}</option>) : ["Low", "Normal", "High", "Urgent"].map((option) => <option value={option} key={option}>{option}</option>)}
    </select>;
    return <div className="engine-widget__rating" role="group" aria-label={field.label}>
      {Array.from({ length: max }, (_, index) => <button type="button" key={index} disabled={disabled || readOnly} aria-label={`Rate ${index + 1}`} aria-pressed={numeric(value) >= index + 1} onClick={() => onChange?.(index + 1)}>{numeric(value) >= index + 1 ? "★" : "☆"}</button>)}
    </div>;
  }
  if (["progress", "percentage-complete", "progress-bar"].includes(widget)) {
    const percent = Math.max(0, Math.min(100, numeric(value)));
    return <div className="engine-widget__progress" aria-label={field.label}>
      <div className="engine-widget__progress-track" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${percent}%` }} /></div>
      <span>{formatPercentage(percent, 0)}</span>
    </div>;
  }
  if (widget === "remaining-quantity") {
    const target = numeric(context.target);
    const remaining = Math.max(0, target - numeric(value));
    return <span className="engine-widget__metric">{formatNumber(remaining)} remaining of {formatNumber(target)}</span>;
  }
  if (["stock-availability", "forecasted-stock"].includes(widget)) {
    const available = numeric(value);
    const threshold = numeric(context.threshold);
    return <span className="engine-widget__metric"><Badge tone={available <= 0 ? "danger" : available <= threshold ? "warning" : "success"}>{available <= 0 ? "Out of stock" : available <= threshold ? "Low stock" : "In stock"}</Badge> {formatNumber(available)} {String(context.unit ?? "units")}{widget === "forecasted-stock" ? " forecast" : ""}</span>;
  }
  if (["monetary-summary", "outstanding-balance"].includes(widget)) {
    return <span className="engine-widget__metric engine-widget__number">{formatMoney(numeric(value), currency, field.precision)}{widget === "outstanding-balance" ? " outstanding" : ""}</span>;
  }
  if (widget === "product-variants") {
    const variants = (context.variants as string[] | undefined) ?? options.map((option) => option.label);
    return <div className="engine-widget__variants">{variants.map((variant) => <button type="button" key={variant} aria-pressed={variant === String(value)} disabled={disabled || readOnly} onClick={() => onChange?.(variant)}>{variant}</button>)}</div>;
  }
  if (["user-assignment", "employee-assignment"].includes(widget)) {
    if (readOnly) return <span className="engine-widget__assignment"><Avatar name={label} size="sm" />{label}</span>;
    return <div className="engine-widget__assignment"><Avatar name={options.find((option) => option.value === String(value))?.label ?? "Unassigned"} size="sm" />
      <select aria-label={field.label} value={String(value ?? "")} disabled={disabled} onChange={(event) => onChange?.(event.target.value)}>
        <option value="">Unassigned</option>
        {options.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
      </select>
    </div>;
  }
  if (widget === "tags") {
    const selected = Array.isArray(value) ? value.map(String) : value ? [String(value)] : [];
    if (readOnly) return <span className="engine-widget__tags">{selected.map((tag) => <Badge key={tag}>{tag}</Badge>)}</span>;
    return <div className="engine-widget__tags">{options.map((option) => <label key={option.value}><input type="checkbox" disabled={disabled} checked={selected.includes(option.value)} onChange={(event) => onChange?.(event.target.checked ? [...selected, option.value] : selected.filter((tag) => tag !== option.value))} />{option.label}</label>)}</div>;
  }
  if (widget === "avatar") return <span className="engine-widget__assignment"><Avatar name={label} size="md" />{label}</span>;
  if (widget === "activity-indicator") return <span className="engine-widget__metric"><span aria-hidden="true">●</span> {numeric(value)} scheduled {numeric(value) === 1 ? "activity" : "activities"}</span>;
  if (widget === "deadline") {
    const overdue = typeof value === "string" && new Date(value).getTime() < Date.now();
    return <span className={overdue ? "engine-widget__deadline is-overdue" : "engine-widget__deadline"}>{value ? formatDateTime(String(value), field.timezone, false) : "No deadline"}{overdue ? " · overdue" : ""}</span>;
  }
  if (readOnly) return <output className="engine-widget__readonly">{label}</output>;
  return <output className="engine-field-fallback" aria-invalid={invalid || undefined}>Unsupported business widget: {widget} · {label}</output>;
}

export const businessWidgetKeys = [
  "status", "status-indicator", "status-bar", "workflow-status", "priority", "star-rating", "rating",
  "progress", "progress-bar", "percentage-complete", "remaining-quantity", "stock-availability", "forecasted-stock",
  "monetary-summary", "payment-status", "outstanding-balance", "product-variants", "user-assignment", "employee-assignment",
  "tags", "avatar", "activity-indicator", "approval-status", "deadline",
];
