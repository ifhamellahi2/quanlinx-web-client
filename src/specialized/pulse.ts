import type { EngineRecord, ModelDefinition } from "../engine/contracts";
import { formatFieldValue } from "../engine/format";

/**
 * Record Pulse capability metadata. A real integration supplies this from the
 * Odoo model metadata (chatter / tracking / access-log support); in this demo
 * it is an explicit frontend capability map, not inferred from the model name.
 */
export const RECORD_PULSE_CAPABILITY: Record<string, { createdBy?: boolean; trackedChanges: boolean; conversation: boolean }> = {
  "res.partner": { createdBy: true, trackedChanges: true, conversation: true },
  "sale.order": { createdBy: true, trackedChanges: true, conversation: true },
  "account.move": { createdBy: true, trackedChanges: true, conversation: true },
  "product.product": { createdBy: true, trackedChanges: false, conversation: true },
};

export function supportsRecordPulse(modelId: string): boolean {
  return Boolean(RECORD_PULSE_CAPABILITY[modelId]);
}

export interface PulseEvent {
  id: string;
  kind: "created" | "message" | "note" | "activity" | "change" | "files";
  actor?: string;
  at: string;
  summary: string;
  detail?: string;
  automated?: boolean;
}

export interface PulseChange {
  id: string;
  field: string;
  previous: string;
  next: string;
  actor?: string;
  at: string;
}

export interface PulseAccountability {
  createdBy?: string;
  createdOn?: string;
  updatedBy?: string;
  updatedOn?: string;
  assignedTo?: string;
  approvedBy?: string;
}

export interface RecordPulseData {
  accountability: PulseAccountability;
  events: PulseEvent[];
  changes: PulseChange[];
  conversation: PulseEvent[];
  files: Array<{ id: string; name: string }>;
  simulated: boolean;
}

const text = (value: unknown) => {
  if (value === null || value === undefined || value === "") return undefined;
  if (typeof value === "object") {
    const relation = value as { name?: unknown; label?: unknown; id?: unknown };
    return String(relation.name ?? relation.label ?? relation.id ?? "");
  }
  return String(value);
};

/** Human-readable value for a model field, including selection labels and relations. */
export function displayFieldValue(model: ModelDefinition, fieldName: string, value: unknown): string | undefined {
  if (value === null || value === undefined || value === "") return undefined;
  const field = model.fields.find((entry) => entry.name === fieldName);
  if (field?.options && typeof value === "string") {
    return field.options.find((option) => option.value === value)?.label ?? value;
  }
  if (typeof value === "object") return text(value);
  if (field) return formatFieldValue(field, value);
  return String(value);
}

/**
 * Build pulse data for a record. Only supplied values are surfaced; missing
 * accountability is reported as unavailable rather than invented. Change rows
 * are representative mock events, never reconstructed from current values.
 */
export function buildRecordPulse(model: ModelDefinition, record: EngineRecord): RecordPulseData {
  const capability = RECORD_PULSE_CAPABILITY[model.id] ?? { trackedChanges: false, conversation: false };
  const label = String(record.values[model.recordLabelField] ?? record.id);
  const createdBy = capability.createdBy ? text(record.values.create_uid) ?? text(record.values.created_by) : undefined;
  const createdOn = capability.createdBy ? text(record.values.create_date) ?? text(record.values.created_on) : undefined;
  const updatedBy = text(record.values.write_uid) ?? text(record.values.updated_by);
  const updatedOn = text(record.values.write_date) ?? text(record.values.updated_on);
  const assignedTo = displayFieldValue(model, "owner", record.values.owner)
    ?? displayFieldValue(model, "assigned_to", record.values.assigned_to)
    ?? displayFieldValue(model, "salesperson", record.values.salesperson);

  const events: PulseEvent[] = [
    {
      id: `${model.id}-${record.id}-created`, kind: "created", actor: createdBy, at: createdOn ?? "",
      summary: createdBy ? `${createdBy} created ${label}` : `Record created · ${label}`,
      automated: !createdBy,
    },
    {
      id: `${model.id}-${record.id}-note`, kind: "note", actor: assignedTo, at: updatedOn ?? "",
      summary: assignedTo ? `${assignedTo} added an internal note` : "Internal note added",
      detail: "Simulated note: confirm delivery window with the customer before Friday.",
    },
    { id: `${model.id}-${record.id}-system`, kind: "activity", at: updatedOn ?? "", summary: "Follow-up activity scheduled · simulated", automated: true },
  ];

  const changes: PulseChange[] = capability.trackedChanges ? [
    {
      id: `${model.id}-${record.id}-change-status`, field: "Status", previous: "Draft", next: displayFieldValue(model, "state", record.values.state) ?? displayFieldValue(model, "status", record.values.status) ?? "Confirmed",
      actor: updatedBy, at: updatedOn ?? "",
    },
  ] : [];

  const conversation = capability.conversation ? [
    { id: `${model.id}-${record.id}-msg`, kind: "message" as const, actor: createdBy ?? "Workspace member", at: createdOn ?? "", summary: `Shared ${label} with the team`, detail: "Simulated record conversation." },
  ] : [];

  return {
    accountability: { createdBy, createdOn, updatedBy, updatedOn, assignedTo, approvedBy: text(record.values.approved_by) },
    events, changes, conversation, files: [], simulated: true,
  };
}

/** Legacy mock messages may encode references as "[record] model|id|label". */
export function parseLegacyRecordReference(body: string): { model: string; id: string; label: string } | null {
  if (!body.startsWith("[record]")) return null;
  const [model, id, label] = body.slice("[record]".length).trim().split("|");
  if (!model || !id || !label) return null;
  return { model, id, label };
}
