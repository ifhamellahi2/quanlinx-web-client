import { useEffect, useMemo, useState } from "react";
import type { EngineRecord } from "../contracts";
import { formatFieldValue } from "../format";
import type { FieldRendererProps } from "../registries";
import { LineItemsWidget } from "./LineItemsWidget";

type Option = { value: string; label: string };

function readRecent(model: string): Option[] {
  try {
    const parsed: unknown = JSON.parse(window.sessionStorage.getItem(`quanlinx.recent-relations.${model}`) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((entry): entry is Option => Boolean(entry)
      && typeof entry === "object"
      && typeof (entry as Option).value === "string"
      && typeof (entry as Option).label === "string");
  } catch {
    return [];
  }
}

const idOf = (value: unknown) => value && typeof value === "object" && "id" in value ? String((value as { id: unknown }).id) : String(value ?? "");
const labelOf = (value: unknown, fallback = "") => value && typeof value === "object" && "name" in value ? String((value as { name: unknown }).name) : fallback;

function useRelatedOptions(props: FieldRendererProps) {
  const [loaded, setLoaded] = useState<Option[]>([]);
  const [loading, setLoading] = useState(false);
  const external = props.options ?? [];
  const signature = JSON.stringify(external);
  useEffect(() => {
    if (external.length) return;
    const loadOptions = props.provider?.relationOptions;
    if (!loadOptions || !props.field.relation) return;
    let active = true;
    setLoading(true);
    void loadOptions.call(props.provider, props.field.relation.model, props.field.name, props.companyId, props.field.relationFilter)
      .then((options) => { if (active) setLoaded(options.map((option) => ({ value: String(option.id), label: option.label }))); })
      .catch(() => { if (active) setLoaded([]); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, props.companyId, props.field.name, props.provider]);
  return { options: external.length ? external : loaded, loading };
}

function RecentSelections({ model, onPick }: { model: string; onPick: (option: Option) => void }) {
  const [recent] = useState<Option[]>(() => readRecent(model));
  if (!recent.length) return null;
  return (
    <div className="engine-relation__recent">
      <span>Recent</span>
      {recent.map((option) => <button type="button" key={option.value} className="engine-widget__chip" onClick={() => onPick(option)}>{option.label}</button>)}
    </div>
  );
}

function remember(model: string, option: Option) {
  try {
    const key = `quanlinx.recent-relations.${model}`;
    const current = readRecent(model);
    window.sessionStorage.setItem(key, JSON.stringify([option, ...current.filter((entry) => entry.value !== option.value)].slice(0, 5)));
  } catch {
    // Recent selections are optional; storage may be unavailable.
  }
}

function Many2oneWidget(props: FieldRendererProps) {
  const { field, value, disabled, readOnly, invalid, required, onChange, onOpenRelated, onCreateRelated } = props;
  const { options, loading } = useRelatedOptions(props);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const pageSize = Number(field.context?.pageSize ?? 8);
  const selectedId = idOf(value);
  const selectedLabel = labelOf(value) || options.find((option) => option.value === selectedId)?.label || "";
  const model = field.relation?.model ?? field.name;
  const visible = useMemo(() => options.filter((option) => option.label.toLocaleLowerCase().includes(query.toLocaleLowerCase())), [options, query]);
  const pageOptions = visible.slice(page * pageSize, (page + 1) * pageSize);

  if (readOnly) return <output id={field.name} className="engine-widget__readonly">{formatFieldValue(field, value)}</output>;

  function pick(option: Option) {
    remember(model, option);
    onChange?.({ id: option.value, name: option.label });
  }

  return (
    <div className="engine-relation" aria-invalid={invalid || undefined}>
      <div className="engine-relation__value">
        {selectedId && <span className="engine-widget__chip">{selectedLabel || selectedId}</span>}
        {selectedId && !disabled && <button type="button" className="button button--ghost" onClick={() => onChange?.("")}>Clear</button>}
        {selectedId && onOpenRelated && <button type="button" className="button button--ghost" onClick={() => onOpenRelated(model, selectedId)}>Open record</button>}
      </div>
      <input aria-label={`Search ${field.label}`} type="search" placeholder="Search records" value={query} disabled={disabled || loading} onChange={(event) => { setQuery(event.target.value); setPage(0); }} />
      {loading ? <span role="status" className="engine-widget__loading">Loading related records…</span> : pageOptions.length ? (
        <>
          <select aria-label={field.label} value="" disabled={disabled} aria-required={required} onChange={(event) => { const option = options.find((entry) => entry.value === event.target.value); if (option) pick(option); }}>
            <option value="">Choose {field.label.toLowerCase()}</option>
            {pageOptions.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
          </select>
          <div className="engine-relation__pager">
            <button type="button" disabled={page === 0} onClick={() => setPage((current) => current - 1)}>Previous</button>
            <span>{page + 1} / {Math.max(1, Math.ceil(visible.length / pageSize))}</span>
            <button type="button" disabled={(page + 1) * pageSize >= visible.length} onClick={() => setPage((current) => current + 1)}>Next</button>
          </div>
        </>
      ) : <p className="engine-widget__empty">No matching records.</p>}
      <RecentSelections model={model} onPick={pick} />
      {onCreateRelated && !disabled && <button type="button" className="button button--secondary" onClick={() => onCreateRelated(model)}>Create related record</button>}
    </div>
  );
}

function Many2manyWidget(props: FieldRendererProps) {
  const { field, value, options: given, disabled, readOnly, onChange } = props;
  const { options, loading } = useRelatedOptions(props);
  const [query, setQuery] = useState("");
  const choices = given?.length ? given : options;
  const selected = Array.isArray(value) ? value.map(idOf) : [];
  const selectedOptions = selected.map((id) => choices.find((option) => option.value === id) ?? { value: id, label: labelOf(value) || id });
  const labelFor = (id: string) => choices.find((option) => option.value === id)?.label ?? id;

  if (readOnly) return <output id={field.name} className="engine-widget__readonly">{formatFieldValue(field, value)}</output>;

  const remove = (id: string) => onChange?.(selected.filter((entry) => entry !== id));
  return (
    <div className="engine-relation">
      {selectedOptions.length > 0 && field.context?.presentation === "table" ? (
        <table className="engine-relation__table"><tbody>{selectedOptions.map((option) => (
          <tr key={option.value}><th scope="row">{option.label}</th><td><button type="button" disabled={disabled} onClick={() => remove(option.value)}>Remove</button></td></tr>
        ))}</tbody></table>
      ) : (
        <div className="engine-relation__tags">
          {selectedOptions.map((option) => <span className="engine-widget__chip" key={option.value}>{labelFor(option.value)}<button type="button" aria-label={`Remove ${option.label}`} disabled={disabled} onClick={() => remove(option.value)}>×</button></span>)}
          {!selectedOptions.length && <span className="engine-widget__empty">No related records selected.</span>}
        </div>
      )}
      <input aria-label={`Search ${field.label}`} type="search" value={query} disabled={disabled || loading} onChange={(event) => setQuery(event.target.value)} placeholder="Search records" />
      {loading ? <span role="status" className="engine-widget__loading">Loading related records…</span> : (
        <select aria-label={`Add ${field.label.toLowerCase()}`} value="" disabled={disabled} onChange={(event) => { if (event.target.value) onChange?.([...selected, event.target.value]); }}>
          <option value="">Add {field.label.toLowerCase()}</option>
          {choices.filter((option) => option.label.toLocaleLowerCase().includes(query.toLocaleLowerCase()) && !selected.includes(option.value)).map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
        </select>
      )}
    </div>
  );
}

function ReferenceWidget(props: FieldRendererProps) {
  const { field, value, disabled, readOnly, provider, companyId, onChange } = props;
  const models = (field.context?.models as string[] | undefined) ?? [];
  const [modelId, setModelId] = useState(() => {
    const current = value && typeof value === "object" ? value as { model?: string } : {};
    return current.model ?? models[0] ?? "";
  });
  const [records, setRecords] = useState<EngineRecord[]>([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    const listRecords = provider?.list;
    if (!listRecords || !modelId) return;
    let active = true;
    setLoading(true);
    void listRecords.call(provider, modelId, { page: 1, pageSize: 50, companyId }).then((result) => { if (active) setRecords(result.records); })
      .catch(() => { if (active) setRecords([]); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [provider, modelId, companyId]);
  if (readOnly) return <output id={field.name} className="engine-widget__readonly">{value && typeof value === "object" && "label" in value ? String((value as { label: unknown }).label) : formatFieldValue(field, value)}</output>;
  if (!models.length) return <output className="engine-field-fallback">Unsupported reference: no models configured for {field.label}.</output>;
  return (
    <div className="engine-relation">
      <select aria-label={`${field.label} model`} disabled={disabled} value={modelId} onChange={(event) => setModelId(event.target.value)}>
        {models.map((model) => <option value={model} key={model}>{model}</option>)}
      </select>
      {loading ? <span role="status" className="engine-widget__loading">Loading references…</span> : records.length ? (
        <select aria-label={`${field.label} record`} disabled={disabled} value={idOf(value)} onChange={(event) => {
          const record = records.find((entry) => String(entry.id) === event.target.value);
          if (record) onChange?.({ model: modelId, id: record.id, label: String(record.values.name ?? record.id) });
        }}>
          <option value="">Choose record</option>
          {records.map((record) => <option value={String(record.id)} key={record.id}>{String(record.values.name ?? record.values[field.relation?.labelField ?? ""] ?? record.id)}</option>)}
        </select>
      ) : <p className="engine-widget__empty">No referenced records.</p>}
    </div>
  );
}

export function RelationWidget(props: FieldRendererProps) {
  const widget = props.field.widget ?? props.field.type;
  if (widget === "one2many") {
    return props.field.lineItemFields?.length ? <LineItemsWidget {...props} /> : <Many2manyWidget {...props} />;
  }
  if (widget === "many2many") return <Many2manyWidget {...props} />;
  if (widget === "reference" || widget === "dynamic-reference") return <ReferenceWidget {...props} />;
  return <Many2oneWidget {...props} />;
}

export const relationWidgetKeys = ["many2one", "many2many", "one2many", "reference", "dynamic-reference", "relation-search"];
