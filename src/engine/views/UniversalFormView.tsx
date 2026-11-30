import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { EngineDataProvider, EngineRecord, FieldDefinition, FormSection, FormViewDefinition, ModelDefinition, ValidationIssue } from "../contracts";
import { evaluateCondition, evaluationContext } from "../conditions";
import { formatFieldValue } from "../format";
import { validateFieldValue } from "../validation";
import { FieldControl } from "../fields/FieldControl";
import { actionRegistry as defaultActionRegistry, type ActionRegistry } from "../registries";
import "../engine.css";

type FormMode = "read" | "edit" | "create";

function initialValues(record: EngineRecord | undefined, model?: ModelDefinition): Record<string, unknown> {
  const values = record ? { ...record.values } : {};
  for (const field of model?.fields ?? []) {
    if (values[field.name] !== undefined || field.defaultValue === undefined) continue;
    const fallback = field.defaultValue;
    values[field.name] = Array.isArray(fallback) ? [...fallback] : fallback && typeof fallback === "object" ? { ...fallback } : fallback;
  }
  return values;
}

function fieldIsReadonly(field: FieldDefinition, values: Record<string, unknown>, mode: FormMode, canEdit: boolean, context: Record<string, unknown>): boolean {
  return mode === "read" || !canEdit || field.readonly === true || field.writable === false
    || Boolean(field.readonlyWhen && evaluateCondition(field.readonlyWhen, values, context));
}

function sectionFields(section: FormSection, fields: Map<string, FieldDefinition>) {
  return section.groups.flatMap((group) => group.fields.map((name) => ({
    field: fields.get(name),
    group,
  }))).filter((entry): entry is { field: FieldDefinition; group: FormSection["groups"][number] } => Boolean(entry.field));
}

export function UniversalFormView({
  model,
  view,
  record,
  provider,
  companyId,
  role,
  initialMode = "read",
  relationOptions = {},
  registry = defaultActionRegistry,
  onSaved,
  onCancel,
  onOpenRelated,
  onCreateRelated,
}: {
  model: ModelDefinition;
  view: FormViewDefinition;
  record?: EngineRecord;
  provider: Pick<EngineDataProvider, "create" | "update" | "duplicate">;
  companyId?: string;
  role?: string;
  initialMode?: FormMode;
  relationOptions?: Record<string, Array<{ value: string; label: string }>>;
  registry?: ActionRegistry;
  onSaved?: (record: EngineRecord) => void;
  onCancel?: () => void;
  onOpenRelated?: (model: string, id: string | number) => void;
  onCreateRelated?: (model: string) => void;
}) {
  const [mode, setMode] = useState<FormMode>(initialMode);
  const [currentRecord, setCurrentRecord] = useState(record);
  const [values, setValues] = useState<Record<string, unknown>>(() => initialValues(record, model));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [activeTab, setActiveTab] = useState(view.tabs?.[0]?.id ?? "");
  const originalValues = useRef(initialValues(record, model));
  const context = useMemo(() => evaluationContext(role, companyId, model.id), [role, companyId, model.id]);
  const fieldByName = useMemo(() => new Map(model.fields.map((field) => [field.name, field])), [model.fields]);
  const isWideForm = useMemo(() => {
    const sections = [...view.sections, ...(view.tabs ?? []).flatMap((tab) => tab.sections)];
    return sections.some((section) => sectionFields(section, fieldByName).some(({ field }) => field.type === "one2many" || Boolean(field.lineItemFields?.length)));
  }, [view, fieldByName]);
  const calculatedValues = useMemo(() => {
    const next = { ...values };
    for (const calculation of view.demoCalculations ?? []) {
      if (calculation.operation !== "sum-line-values") continue;
      const lineField = fieldByName.get(calculation.sourceField);
      const lines = Array.isArray(values[calculation.sourceField]) ? values[calculation.sourceField] as Array<Record<string, unknown>> : [];
      const calculatedLines = lines.map((line) => {
        const updated = { ...line };
        for (const itemField of lineField?.lineItemFields ?? []) {
          if (itemField.compute?.operation !== "multiply") continue;
          const [left, right] = itemField.compute.fields;
          const product = Number(updated[left] ?? 0) * Number(updated[right] ?? 0);
          updated[itemField.name] = Number.isFinite(product) ? product : 0;
        }
        return updated;
      });
      next[calculation.sourceField] = calculatedLines;
      next[calculation.targetField] = calculatedLines.reduce((total, line) => total + (Number(line[calculation.sumField]) || 0), 0);
    }
    return next;
  }, [values, view.demoCalculations, fieldByName]);
  const dirty = mode !== "read" && JSON.stringify(values) !== JSON.stringify(originalValues.current);
  const canEdit = mode === "create" ? model.permissions.canCreate : model.permissions.canEdit;

  useEffect(() => {
    const snapshot = initialValues(record, model);
    originalValues.current = snapshot;
    setCurrentRecord(record);
    setValues(snapshot);
    setMode(initialMode);
    setErrors({});
    setFormError("");
  }, [record, initialMode, model]);

  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    const guardLinks = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement) || anchor.target || anchor.origin !== window.location.origin) return;
      if (!window.confirm("You have unsaved changes. Leave this form and discard them?")) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", guardLinks, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", guardLinks, true);
    };
  }, [dirty]);

  function updateValue(field: FieldDefinition, value: unknown) {
    setValues((current) => ({ ...current, [field.name]: value }));
    setErrors((current) => {
      if (!current[field.name]) return current;
      const next = { ...current };
      delete next[field.name];
      return next;
    });
  }

  function validate(): boolean {
    const next: Record<string, string> = {};
    for (const field of model.fields) {
      if (!evaluateCondition(field.visibleWhen, calculatedValues, context)) continue;
      const required = !field.generated && (field.required === true || Boolean(field.requiredWhen && evaluateCondition(field.requiredWhen, calculatedValues, context)));
      const value = calculatedValues[field.name];
      if (required && (value === undefined || value === null || value === "" || (Array.isArray(value) && value.length === 0))) {
        next[field.name] = `${field.label} is required.`;
      } else if (field.type === "email" && typeof value === "string" && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        next[field.name] = "Enter a valid email address.";
      } else if (field.type === "integer" && typeof value === "number" && !Number.isInteger(value)) {
        next[field.name] = "Enter a whole number.";
      } else {
        const ruleError = validateFieldValue(field, value);
        if (ruleError) next[field.name] = ruleError;
      }
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function applyBackendIssues(issues: ValidationIssue[]) {
    const next: Record<string, string> = {};
    for (const issue of issues) {
      if (issue.field) next[issue.field] = issue.message;
      else setFormError((current) => current ? `${current} ${issue.message}` : issue.message);
    }
    setErrors(next);
  }

  async function save() {
    if (!validate()) return;
    setSaving(true);
    setFormError("");
    try {
      const result = mode === "create"
        ? await provider.create(model.id, calculatedValues, companyId, role)
        : currentRecord
          ? await provider.update(model.id, currentRecord.id, calculatedValues, companyId, role)
          : null;
      if (!result) throw new Error("The record is unavailable. Return to the list and open it again.");
      if (result.errors?.length) {
        applyBackendIssues(result.errors);
        return;
      }
      if (!result.record) throw new Error("The provider did not return the saved record.");
      const savedValues = { ...result.record.values };
      originalValues.current = savedValues;
      setCurrentRecord(result.record);
      setValues(savedValues);
      setMode("read");
      onSaved?.(result.record);
    } catch (cause: unknown) {
      setFormError(cause instanceof Error ? cause.message : "The record could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  function discard() {
    if (dirty && !window.confirm("Discard your unsaved changes?")) return;
    if (mode === "create") {
      onCancel?.();
      return;
    }
    setValues(initialValues(currentRecord, model));
    originalValues.current = initialValues(currentRecord, model);
    setErrors({});
    setFormError("");
    setMode("read");
  }

  async function duplicate() {
    if (!currentRecord || !view.allowDuplicate || !model.permissions.canCreate) return;
    setActionBusy(true);
    setFormError("");
    try {
      const result = await provider.duplicate(model.id, currentRecord.id, companyId, role);
      if (result.errors?.length) {
        applyBackendIssues(result.errors);
        return;
      }
      if (!result.record) throw new Error("The provider did not return the duplicated record.");
      onSaved?.(result.record);
    } catch (cause: unknown) {
      setFormError(cause instanceof Error ? cause.message : "The record could not be duplicated.");
    } finally {
      setActionBusy(false);
    }
  }

  async function runAction(actionId: string, handler: string) {
    if (!currentRecord) return;
    const action = model.actions?.find((entry) => entry.id === actionId);
    if (action?.condition && !evaluateCondition(action.condition, calculatedValues, context)) return;
    if (action?.confirmation && !window.confirm(action.confirmation)) return;
    setActionBusy(true);
    setFormError("");
    try {
      await registry.execute(handler, { modelId: model.id, recordId: currentRecord.id, values: calculatedValues });
    } catch (cause: unknown) {
      setFormError(cause instanceof Error ? cause.message : "The action could not be completed.");
    } finally {
      setActionBusy(false);
    }
  }

  function renderSection(section: FormSection, tabId?: string) {
    if (!evaluateCondition(section.condition, calculatedValues, context)) return null;
    const entries = sectionFields(section, fieldByName);
    const regular = entries.filter(({ field, group }) => !field.advanced && !group.advanced);
    const advanced = entries.filter(({ field, group }) => field.advanced || group.advanced);
    const fieldView = ({ field }: { field: FieldDefinition }) => {
      const visible = evaluateCondition(field.visibleWhen, calculatedValues, context);
      if (!visible) return null;
      const required = !field.generated && (field.required === true || Boolean(field.requiredWhen && evaluateCondition(field.requiredWhen, calculatedValues, context)));
      const disabled = fieldIsReadonly(field, calculatedValues, mode, canEdit, context);
      const lineItems = field.type === "one2many" && field.lineItemFields?.length && !field.widget;
      const sharedControl = {
        field,
        value: calculatedValues[field.name],
        options: relationOptions[field.name],
        relationOptions,
        provider,
        companyId,
        role,
        readOnly: disabled,
        disabled,
        required,
        invalid: Boolean(errors[field.name]),
        onChange: (value: unknown) => updateValue(field, value),
        onOpenRelated,
        onCreateRelated,
      };
      return (
        <div className={`engine-form-field ${field.type === "boolean" || field.widget === "toggle" ? "engine-form-field--boolean" : ""}`} key={`${tabId ?? "main"}-${section.id}-${field.name}`}>
          <label htmlFor={lineItems ? undefined : field.name}>
            {field.label}{required && mode !== "read" && <span aria-hidden="true"> *</span>}
          </label>
          {lineItems ? (
            <FieldControl {...sharedControl} lineItemFields={field.lineItemFields} />
          ) : mode === "read" || disabled ? (
            <output id={field.name} className="engine-form-field__readonly">{formatFieldValue(field, calculatedValues[field.name])}</output>
          ) : (
            <FieldControl {...sharedControl} lineItemFields={field.lineItemFields} />
          )}
          {(field.description ?? field.help) && <small id={field.help ? `${field.name}-help` : undefined}>{field.description ?? field.help}</small>}
          {errors[field.name] && <span className="engine-form-field__error" role="alert">{errors[field.name]}</span>}
        </div>
      );
    };

    return (
      <section className="engine-form-section" key={`${tabId ?? "main"}-${section.id}`}>
        <header><h2>{section.label}</h2>{section.description && <p>{section.description}</p>}</header>
        {section.groups.map((group) => (
          <div className="engine-form-group" key={group.id}>
            {group.label && <h3>{group.label}</h3>}
            <div className="engine-form-grid" style={{ "--engine-columns": group.columns ?? 2 } as React.CSSProperties}>
              {regular.filter((entry) => entry.group.id === group.id).map(({ field }) => fieldView({ field }))}
            </div>
          </div>
        ))}
        {advanced.length > 0 && (
          <details className="engine-form-advanced" open={section.defaultCollapsed === false}>
            <summary aria-label={`Advanced details for ${section.label}`}>Advanced details</summary>
            {section.groups.filter((group) => group.advanced || advanced.some((entry) => entry.group.id === group.id)).map((group) => (
              <div className="engine-form-grid" style={{ "--engine-columns": group.columns ?? 2 } as React.CSSProperties} key={group.id}>
                {advanced.filter((entry) => entry.group.id === group.id).map(({ field }) => fieldView({ field }))}
              </div>
            ))}
          </details>
        )}
      </section>
    );
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const tabs = view.tabs ?? [];
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const currentIndex = tabs.findIndex((tab) => tab.id === activeTab);
    const delta = event.key === "ArrowRight" ? 1 : -1;
    const next = tabs[(currentIndex + delta + tabs.length) % tabs.length];
    if (next) {
      setActiveTab(next.id);
      document.getElementById(`tab-${next.id}`)?.focus();
    }
  }

  const activeTabDefinition = view.tabs?.find((tab) => tab.id === activeTab);
  const sections = activeTabDefinition?.sections ?? view.sections;

  return (
    <form className={`engine-form${isWideForm ? " engine-form--wide" : ""}`} aria-label="Record form" noValidate onSubmit={(event) => { event.preventDefault(); void save(); }}>
      {formError && <div className="engine-form-error" role="alert">{formError}</div>}
      <div className="engine-form__actions">
        {mode === "read" ? (
          <>
            {model.permissions.canEdit && <button type="button" className="button button--primary" onClick={() => setMode("edit")}>Edit</button>}
            {view.allowDuplicate && model.permissions.canCreate && <button type="button" className="button button--secondary" disabled={actionBusy} onClick={() => void duplicate()}>Duplicate</button>}
            {model.actions?.filter((action) => action.kind !== "open" && action.kind !== "create" && (!action.condition || evaluateCondition(action.condition, calculatedValues, context))).map((action) => (
              <button type="button" className="button button--secondary" key={action.id} disabled={actionBusy} onClick={() => void runAction(action.id, action.handler)}>{action.label}</button>
            ))}
            {onCancel && <button type="button" className="button button--ghost" onClick={onCancel}>Back to list</button>}
          </>
        ) : (
          <>
            <button type="submit" className="button button--primary" disabled={saving}>{saving ? "Saving…" : "Save"}</button>
            <button type="button" className="button button--secondary" disabled={saving} onClick={discard}>Discard</button>
          </>
        )}
      </div>
      {view.tabs && view.tabs.length > 0 && (
        <div className="engine-form-tabs" role="tablist" aria-label={`${model.label} sections`}>
          {view.tabs.map((tab) => (
            <button type="button" role="tab" id={`tab-${tab.id}`} aria-controls={`panel-${tab.id}`} aria-selected={tab.id === activeTab} tabIndex={tab.id === activeTab ? 0 : -1} key={tab.id} onKeyDown={handleTabKeyDown} onClick={() => setActiveTab(tab.id)}>{tab.label}</button>
          ))}
        </div>
      )}
      <div className="engine-form__sections" role={activeTabDefinition ? "tabpanel" : undefined} id={activeTabDefinition ? `panel-${activeTabDefinition.id}` : undefined} aria-labelledby={activeTabDefinition ? `tab-${activeTabDefinition.id}` : undefined}>
        {sections.map((section) => renderSection(section, activeTabDefinition?.id))}
      </div>
    </form>
  );
}
