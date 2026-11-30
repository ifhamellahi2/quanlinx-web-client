import type { EngineDataProvider, EngineRecord, FilterGroup, ListQuery, ModelDefinition, RecordIdentifier, RecordMutationResult, ValidationIssue } from "./contracts";
import { evaluateCondition, evaluateFilterGroup, evaluationContext } from "./conditions";
import { demoApplications, demoModels, demoRecords } from "./demo-catalog";
import { validateFieldValue } from "./validation";
import { getConfiguredApplicationIds } from "../applications/state";

function companyApps(companyId?: string) {
  return getConfiguredApplicationIds(companyId ?? "company-1");
}

function comparable(value: unknown): string | number | boolean | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (typeof value === "object" && !Array.isArray(value)) {
    const relation = value as Record<string, unknown>;
    return String(relation.name ?? relation.display_name ?? relation.id ?? "");
  }
  return String(value);
}

function compareValues(a: unknown, b: unknown): number {
  const left = comparable(a);
  const right = comparable(b);
  if (left === null) return right === null ? 0 : -1;
  if (right === null) return 1;
  if (typeof left === "number" && typeof right === "number") return left - right;
  return String(left).localeCompare(String(right), undefined, { numeric: true, sensitivity: "base" });
}

function validate(model: ModelDefinition, values: Record<string, unknown>, context: Record<string, unknown>): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const field of model.fields) {
    if (field.generated || field.readonly || field.writable === false || !evaluateCondition(field.visibleWhen, values, context)) continue;
    const required = field.required === true || Boolean(field.requiredWhen && evaluateCondition(field.requiredWhen, values, context));
    const value = values[field.name];
    if (required && (value === undefined || value === null || value === "" || (Array.isArray(value) && value.length === 0))) {
      issues.push({ field: field.name, code: "required", message: `${field.label} is required.` });
    } else if (field.type === "email" && typeof value === "string" && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      issues.push({ field: field.name, code: "invalid-email", message: "Enter a valid email address." });
    } else {
      const rule = validateFieldValue(field, value);
      if (rule) issues.push({ field: field.name, code: "invalid", message: rule });
    }
  }
  return issues;
}

function applyDefaults(model: ModelDefinition, values: Record<string, unknown>) {
  const next = { ...values };
  for (const field of model.fields) {
    if (next[field.name] !== undefined || field.defaultValue === undefined) continue;
    const fallback = field.defaultValue;
    next[field.name] = Array.isArray(fallback) ? [...fallback] : fallback && typeof fallback === "object" ? { ...fallback } : fallback;
  }
  return next;
}

function applyDemoCalculations(model: ModelDefinition, values: Record<string, unknown>) {
  const next = { ...values };
  const form = model.views.find((view) => view.type === "form");
  for (const calculation of form?.type === "form" ? form.demoCalculations ?? [] : []) {
    if (calculation.operation !== "sum-line-values") continue;
    const lineField = model.fields.find((field) => field.name === calculation.sourceField);
    const lines = Array.isArray(next[calculation.sourceField]) ? next[calculation.sourceField] as Array<Record<string, unknown>> : [];
    const calculatedLines = lines.map((line) => {
      const updated = { ...line };
      for (const itemField of lineField?.lineItemFields ?? []) {
        if (itemField.compute?.operation !== "multiply") continue;
        const [left, right] = itemField.compute.fields;
        const leftValue = Number(updated[left] ?? 0);
        const rightValue = Number(updated[right] ?? 0);
        updated[itemField.name] = Number.isFinite(leftValue * rightValue) ? leftValue * rightValue : 0;
      }
      return updated;
    });
    next[calculation.sourceField] = calculatedLines;
    next[calculation.targetField] = calculatedLines.reduce((total, line) => total + (Number(line[calculation.sumField]) || 0), 0);
  }
  return next;
}

function filterRecords(records: EngineRecord[], filters?: FilterGroup) {
  return filters ? records.filter((record) => evaluateFilterGroup(filters, record.values)) : records;
}

function cloneRecord(record: EngineRecord): EngineRecord {
  return { ...record, values: { ...record.values } };
}

function resolveRelationValues(model: ModelDefinition, values: Record<string, unknown>, related: (modelId: string) => EngineRecord[]) {
  const next = { ...values };
  for (const field of model.fields) {
    const value = next[field.name];
    if (!field.relation || field.relation.cardinality !== "one" || typeof value !== "string" || !value) continue;
    const match = related(field.relation.model).find((record) => String(record.id) === value);
    if (match) next[field.name] = { id: match.id, [field.relation.labelField]: String(match.values[field.relation.labelField] ?? match.id) };
  }
  return next;
}

export function createMockEngineProvider(seed: Record<string, EngineRecord[]> = demoRecords): EngineDataProvider {
  const records = new Map(Object.entries(seed).map(([modelId, items]) => [modelId, items.map(cloneRecord)]));
  const sequences = new Map<string, number>();

  function getModel(modelId: string): ModelDefinition {
    const model = demoModels.find((entry) => entry.id === modelId);
    if (!model) throw new Error(`Unknown demonstration model '${modelId}'.`);
    return model;
  }

  function forRole(model: ModelDefinition, role?: string): ModelDefinition {
    const overrides = role ? model.rolePermissions?.[role] : undefined;
    return overrides ? { ...model, permissions: { ...model.permissions, ...overrides } } : model;
  }

  function modelRecords(modelId: string) {
    return records.get(modelId) ?? [];
  }

  function findRecord(modelId: string, recordId: RecordIdentifier, companyId?: string) {
    const found = modelRecords(modelId).find((record) => record.id === recordId && (!companyId || record.values.companyId === companyId));
    if (!found) throw new Error(`The requested ${getModel(modelId).label.toLowerCase()} record was not found.`);
    return found;
  }

  function nextName(model: ModelDefinition) {
    const sequence = (sequences.get(model.id) ?? modelRecords(model.id).length) + 1;
    sequences.set(model.id, sequence);
    const prefix: Record<string, string> = {
      "sale.order": "SO-2026",
      "purchase.order": "PO-2026",
      "account.move": "INV-2026",
      "mrp.production": "MO-2026",
      "stock.quant": "STK-2026",
    };
    return `${prefix[model.id] ?? model.id.toUpperCase()}-${String(sequence).padStart(3, "0")}`;
  }

  function canAccessCompany(model: ModelDefinition, companyId?: string) {
    return companyApps(companyId).includes(model.applicationId);
  }

  return {
    async listApplications(companyId) {
      const installed = new Set(companyApps(companyId));
      return demoApplications.map((application) => ({
        ...application,
        installed: installed.has(application.id),
        enabled: installed.has(application.id) && application.enabled,
      }));
    },
    async listModels(applicationId, companyId, role) {
      return demoModels.filter((model) => (!applicationId || model.applicationId === applicationId)
        && canAccessCompany(model, companyId)
        && forRole(model, role).permissions.canRead).map((model) => forRole(model, role));
    },
    async getModel(modelId, companyId, role) {
      const model = forRole(getModel(modelId), role);
      if (!canAccessCompany(model, companyId)) throw new Error(`${model.label} is not enabled for this demonstration company.`);
      return model;
    },
    async list(modelId, query: ListQuery) {
      const model = forRole(getModel(modelId), query.role);
      if (!model.permissions.canRead) throw new Error("You do not have permission to view these records.");
      if (!canAccessCompany(model, query.companyId)) throw new Error(`${model.label} is not enabled for this demonstration company.`);
      const filtered = filterRecords(modelRecords(modelId).filter((record) => !query.companyId || record.values.companyId === query.companyId), query.filters);
      const sort = query.sort ?? model.defaultSort;
      const sorted = sort ? [...filtered].sort((a, b) => compareValues(a.values[sort.field], b.values[sort.field]) * (sort.direction === "asc" ? 1 : -1)) : filtered;
      const start = (query.page - 1) * query.pageSize;
      const pageRecords = sorted.slice(start, start + query.pageSize).map(cloneRecord);
      const groupKey = (record: EngineRecord) => String(comparable(record.values[query.groupBy!]) ?? "Unassigned");
      const groups = query.groupBy
        ? [...new Set(sorted.map(groupKey))].sort().map((key) => {
          const grouped = pageRecords.filter((record) => groupKey(record) === key);
          const totalCount = sorted.filter((record) => groupKey(record) === key).length;
          return { key, label: key, count: totalCount, records: grouped };
        })
        : undefined;
      return { records: pageRecords, page: query.page, pageSize: query.pageSize, total: filtered.length, ...(groups ? { groups } : {}) };
    },
    async get(modelId, recordId, companyId, role) {
      const model = forRole(getModel(modelId), role);
      if (!model.permissions.canRead) throw new Error("You do not have permission to view this record.");
      return cloneRecord(findRecord(modelId, recordId, companyId));
    },
    async create(modelId, values, companyId = "company-1", role): Promise<RecordMutationResult> {
      const model = forRole(getModel(modelId), role);
      if (!model.permissions.canCreate) return { errors: [{ code: "forbidden", message: "You do not have permission to create this record." }] };
      if (!canAccessCompany(model, companyId)) return { errors: [{ code: "application-disabled", message: `${model.label} is not enabled for this demonstration company.` }] };
      const nextValues: Record<string, unknown> = applyDemoCalculations(model, resolveRelationValues(model, applyDefaults(model, { ...values, companyId }), modelRecords));
      for (const field of model.fields) {
        if (field.generated && !nextValues[field.name]) nextValues[field.name] = nextName(model);
        if (field.type === "status" && nextValues[field.name] === undefined) nextValues[field.name] = field.options?.[0]?.value;
      }
      Object.assign(nextValues, applyDemoCalculations(model, nextValues));
      const errors = validate(model, nextValues, evaluationContext(role, companyId, model.id));
      if (errors.length) return { errors };
      const created: EngineRecord = { id: `${model.id}-${Date.now()}-${Math.floor(Math.random() * 10000)}`, model: modelId, values: nextValues, version: 1 };
      records.set(modelId, [...modelRecords(modelId), created]);
      return { record: cloneRecord(created) };
    },
    async update(modelId, recordId, values, companyId, role): Promise<RecordMutationResult> {
      const model = forRole(getModel(modelId), role);
      if (!model.permissions.canEdit) return { errors: [{ code: "forbidden", message: "You do not have permission to edit this record." }] };
      let existing: EngineRecord;
      try {
        existing = findRecord(modelId, recordId, companyId);
      } catch (error) {
        return { errors: [{ code: "not-found", message: error instanceof Error ? error.message : "The record was not found." }] };
      }
      const nextValues = { ...existing.values };
      for (const field of model.fields) {
        if (field.generated || field.readonly || field.writable === false) continue;
        if (Object.prototype.hasOwnProperty.call(values, field.name)) nextValues[field.name] = values[field.name];
      }
      Object.assign(nextValues, resolveRelationValues(model, nextValues, modelRecords));
      Object.assign(nextValues, applyDemoCalculations(model, nextValues));
      const errors = validate(model, nextValues, evaluationContext(role, companyId, model.id));
      if (errors.length) return { errors };
      const updated: EngineRecord = { ...existing, values: nextValues, version: (existing.version ?? 0) + 1 };
      records.set(modelId, modelRecords(modelId).map((record) => record.id === recordId ? updated : record));
      return { record: cloneRecord(updated) };
    },
    async duplicate(modelId, recordId, companyId, role): Promise<RecordMutationResult> {
      const model = forRole(getModel(modelId), role);
      if (!model.permissions.canCreate) return { errors: [{ code: "forbidden", message: "You do not have permission to duplicate this record." }] };
      try {
        const source = findRecord(modelId, recordId, companyId);
        const values = { ...source.values };
        for (const field of model.fields) {
          if (field.generated) delete values[field.name];
        }
        return this.create(modelId, values, companyId ?? String(source.values.companyId ?? "company-1"), role);
      } catch (error) {
        return { errors: [{ code: "not-found", message: error instanceof Error ? error.message : "The record could not be duplicated." }] };
      }
    },
    async transition(modelId, recordId, stageId, companyId, role): Promise<RecordMutationResult> {
      const model = forRole(getModel(modelId), role);
      if (!model.permissions.canChangeStage || !model.workflow) return { errors: [{ code: "forbidden", message: "This workflow cannot be changed here." }] };
      if (!model.workflow.stages.some((stage) => stage.id === stageId)) return { errors: [{ field: model.workflow.field, code: "invalid-stage", message: "Choose an available workflow stage." }] };
      const existing = findRecord(modelId, recordId, companyId);
      return this.update(modelId, recordId, { ...existing.values, [model.workflow.field]: stageId }, companyId, role);
    },
    async relationOptions(modelId, fieldName, companyId, filters) {
      const model = getModel(modelId);
      const field = model.fields.find((entry) => entry.name === fieldName);
      if (!field?.relation) throw new Error(`Field '${fieldName}' is not a configured relationship.`);
      return modelRecords(field.relation.model)
        .filter((record) => !companyId || record.values.companyId === companyId)
        .filter((record) => evaluateFilterGroup(filters, record.values))
        .map((record) => ({ id: record.id, label: String(record.values[field.relation!.labelField] ?? record.id) }));
    },
  };
}

export const mockEngineProvider = createMockEngineProvider();
