import { useState } from "react";
import type { ConditionOperator, FieldDefinition, FilterGroup, FilterRule } from "../contracts";

const operators: Array<{ value: ConditionOperator; label: string }> = [
  { value: "eq", label: "is" },
  { value: "neq", label: "is not" },
  { value: "contains", label: "contains" },
  { value: "gt", label: "greater than" },
  { value: "gte", label: "at least" },
  { value: "lt", label: "less than" },
  { value: "lte", label: "at most" },
  { value: "between", label: "between" },
  { value: "is-set", label: "is set" },
];

function availableOperators(field?: FieldDefinition) {
  if (!field) return operators.filter((option) => option.value === "eq");
  if (["date", "datetime", "integer", "float", "money"].includes(field.type)) return operators.filter((option) => option.value !== "contains");
  if (["selection", "status", "boolean", "many2one"].includes(field.type)) {
    return operators.filter((option) => ["eq", "neq", "is-set"].includes(option.value));
  }
  return operators.filter((option) => ["eq", "neq", "contains", "is-set"].includes(option.value));
}

export function FilterBuilder({
  fields,
  value,
  onChange,
  relationOptions = {},
}: {
  fields: FieldDefinition[];
  value?: FilterGroup;
  onChange: (group: FilterGroup | undefined) => void;
  relationOptions?: Record<string, Array<{ value: string; label: string }>>;
}) {
  const filterableFields = fields.filter((field) => field.searchable !== false
    && ["selection", "status", "boolean", "date", "datetime", "integer", "float", "money", "char", "many2one"].includes(field.type));
  const [fieldName, setFieldName] = useState(filterableFields[0]?.name ?? "");
  const [operator, setOperator] = useState<ConditionOperator>("eq");
  const [filterValue, setFilterValue] = useState<unknown>("");
  const [rangeEnd, setRangeEnd] = useState("");
  const rules = value?.rules ?? [];
  const flatRules = rules.filter((rule): rule is FilterRule => "field" in rule);
  const selectedField = fields.find((field) => field.name === fieldName);
  const fieldOperators = availableOperators(selectedField);

  function addFilter() {
    if (!selectedField || (operator !== "is-set" && (filterValue === "" || filterValue === undefined))
      || (operator === "between" && rangeEnd === "")) return;
    const normalizeInput = (input: unknown) => selectedField && ["integer", "float", "money"].includes(selectedField.type) ? Number(input) : input;
    const rule: FilterRule = {
      id: `${selectedField.name}-${Date.now()}-${flatRules.length}`,
      field: selectedField.name,
      operator,
      value: operator === "is-set" ? undefined
        : selectedField.type === "boolean" ? filterValue === "true"
          : operator === "between" ? [normalizeInput(filterValue), normalizeInput(rangeEnd)]
            : normalizeInput(filterValue),
    };
    onChange({ operator: value?.operator ?? "and", rules: [...rules, rule] });
    setFilterValue("");
    setRangeEnd("");
  }

  function removeFilter(id: string) {
    const prune = (entries: FilterGroup["rules"]): FilterGroup["rules"] => entries.reduce<FilterGroup["rules"]>((next, entry) => {
      if ("field" in entry) {
        if (entry.id !== id) next.push(entry);
      } else {
        const nested = prune(entry.rules);
        if (nested.length) next.push({ ...entry, rules: nested });
      }
      return next;
    }, []);
    const next = prune(rules);
    onChange(next.length ? { operator: value?.operator ?? "and", rules: next } : undefined);
  }

  return (
    <div className="engine-filter-builder">
      <div className="engine-filter-builder__controls">
        <label>
          <span>Filter field</span>
          <select aria-label="Filter field" value={fieldName} onChange={(event) => {
            setFieldName(event.target.value);
            setFilterValue("");
            setRangeEnd("");
            setOperator("eq");
          }}>
            {filterableFields.map((field) => <option value={field.name} key={field.name}>{field.label}</option>)}
          </select>
        </label>
        <label>
          <span>Operator</span>
          <select aria-label="Filter operator" value={operator} onChange={(event) => setOperator(event.target.value as ConditionOperator)}>
            {fieldOperators.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
          </select>
        </label>
        {selectedField && ["selection", "status"].includes(selectedField.type) ? (
          <label>
            <span>Filter value</span>
            <select aria-label="Filter value" value={String(filterValue)} onChange={(event) => setFilterValue(event.target.value)}>
              <option value="">Choose…</option>
              {(selectedField.options ?? []).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
        ) : selectedField?.type === "boolean" ? (
          <label>
            <span>Filter value</span>
            <select aria-label="Filter value" value={String(filterValue)} onChange={(event) => setFilterValue(event.target.value)}>
              <option value="">Choose…</option><option value="true">Yes</option><option value="false">No</option>
            </select>
          </label>
        ) : selectedField?.type === "many2one" ? (
          <label>
            <span>Filter value</span>
            <select aria-label="Filter value" value={String(filterValue)} onChange={(event) => setFilterValue(event.target.value)}>
              <option value="">Choose…</option>
              {(relationOptions[selectedField.name] ?? []).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
        ) : operator !== "is-set" && (
          <div className={operator === "between" ? "engine-filter-range" : undefined}>
            <label>
              <span>{operator === "between" ? "From" : "Filter value"}</span>
              <input
                aria-label={operator === "between" ? "Filter start" : "Filter value"}
                type={selectedField && ["integer", "float", "money"].includes(selectedField.type) ? "number" : selectedField?.type === "date" ? "date" : "text"}
                value={String(filterValue)}
                onChange={(event) => setFilterValue(event.target.value)}
              />
            </label>
            {operator === "between" && <label><span>To</span><input aria-label="Filter end" type={selectedField?.type === "date" ? "date" : "number"} value={rangeEnd} onChange={(event) => setRangeEnd(event.target.value)} /></label>}
          </div>
        )}
        <button type="button" className="button button--secondary" onClick={addFilter} disabled={!selectedField || !fieldOperators.some((option) => option.value === operator)}>Add filter</button>
      </div>
      {flatRules.length > 1 && (
        <label className="engine-filter-builder__operator">
          Combine rules
          <select
            aria-label="Combine filter rules"
            value={value?.operator ?? "and"}
            onChange={(event) => onChange({ operator: event.target.value as "and" | "or", rules })}
          >
            <option value="and">Match all (AND)</option><option value="or">Match any (OR)</option>
          </select>
        </label>
      )}
      {rules.length > 0 && (
        <div className="engine-filter-chips" aria-label="Applied filters">
          {flatRules.map((rule) => {
            const field = fields.find((entry) => entry.name === rule.field);
            return (
              <span className="engine-filter-chip" key={rule.id}>
                {field?.label ?? rule.field} {operators.find((option) => option.value === rule.operator)?.label ?? rule.operator}
                {rule.operator !== "is-set" && ` ${Array.isArray(rule.value) ? rule.value.join(" – ") : String(rule.value)}`}
                <button type="button" aria-label={`Remove ${field?.label ?? rule.field} filter`} onClick={() => removeFilter(rule.id)}>×</button>
              </span>
            );
          })}
          <button type="button" className="button button--ghost" onClick={() => onChange(undefined)}>Clear filters</button>
        </div>
      )}
    </div>
  );
}
