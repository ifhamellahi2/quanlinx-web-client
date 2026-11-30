import { useMemo, useState } from "react";
import type { EngineRecord, KanbanViewDefinition, ModelDefinition, WorkflowStage } from "../contracts";
import { evaluateCondition } from "../conditions";
import { formatFieldValue } from "../format";
import "../engine.css";

function recordValue(record: EngineRecord, field: string) {
  const value = record.values[field];
  return value === null || value === undefined ? "" : String(value);
}

export function UniversalKanbanView({
  model,
  view,
  records,
  onOpen,
  onCreate,
  onTransition,
}: {
  model: ModelDefinition;
  view: KanbanViewDefinition;
  records: EngineRecord[];
  onOpen: (record: EngineRecord) => void;
  onCreate?: () => void;
  onTransition?: (record: EngineRecord, stageId: string) => void;
}) {
  const [draggedId, setDraggedId] = useState<EngineRecord["id"]>();
  const fieldByName = useMemo(() => new Map(model.fields.map((field) => [field.name, field])), [model.fields]);
  const stageField = fieldByName.get(view.groupBy);
  const workflowStages: WorkflowStage[] = model.workflow?.field === view.groupBy
    ? model.workflow.stages
    : stageField?.options?.map((option) => ({
      id: option.value,
      label: option.label,
      tone: option.tone === "information" ? "sky" : option.tone === "success" ? "sage" : option.tone === "warning" ? "amber" : option.tone === "danger" ? "rose" : option.tone,
    }))
      ?? [...new Set(records.map((record) => recordValue(record, view.groupBy)))].filter(Boolean).map((value) => ({ id: value, label: value }));
  const stages = workflowStages.length ? workflowStages : [{ id: "unassigned", label: "Unassigned" }];
  const columns = stages.map((stage) => ({
    ...stage,
    records: records.filter((record) => recordValue(record, view.groupBy) === stage.id),
  }));
  const canMove = model.permissions.canChangeStage && view.allowStageChange !== false && Boolean(onTransition);
  const canEnter = (stage: WorkflowStage) => canMove && !stage.terminal;

  function moveRecord(record: EngineRecord, stageId: string) {
    const target = stages.find((stage) => stage.id === stageId);
    if (target && canEnter(target) && recordValue(record, view.groupBy) !== stageId) onTransition?.(record, stageId);
  }

  return (
    <section className="engine-kanban" aria-label={`${model.label} kanban`}>
      <header className="engine-view-toolbar">
        <p>{records.length} records across {stages.length} stages</p>
        {model.permissions.canCreate && onCreate && <button type="button" className="button button--primary" onClick={onCreate}>New {model.label.toLowerCase()}</button>}
      </header>
      <div className="engine-kanban__columns">
        {columns.map((column) => {
          const amount = view.summaryField
            ? column.records.reduce((sum, record) => sum + (typeof record.values[view.summaryField!] === "number" ? Number(record.values[view.summaryField!]) : 0), 0)
            : undefined;
          return (
            <section
              className={`engine-kanban__column engine-kanban__column--${column.tone ?? "neutral"}`}
              aria-label={`${column.label}, ${column.records.length} records`}
              key={column.id}
              onDragOver={(event) => { if (canEnter(column)) event.preventDefault(); }}
              onDrop={(event) => {
                if (!canEnter(column)) return;
                event.preventDefault();
                const record = records.find((item) => String(item.id) === event.dataTransfer.getData("text/plain"));
                if (record) moveRecord(record, column.id);
                setDraggedId(undefined);
              }}
            >
              <header>
                <h2>{column.label}</h2>
                <span>{column.records.length}</span>
                {amount !== undefined && <small>{formatFieldValue(fieldByName.get(view.summaryField!) ?? { name: view.summaryField!, label: view.summaryField!, type: "integer" }, amount)}</small>}
              </header>
              <div className="engine-kanban__cards">
                {!column.records.length && <p className="engine-kanban__empty">No records in this stage.</p>}
                {column.records.map((record) => {
                  const titleField = fieldByName.get(model.recordLabelField);
                  return (
                    <article
                      className={`engine-kanban-card ${draggedId === record.id ? "is-dragging" : ""}`}
                      key={record.id}
                      draggable={canMove}
                      onDragStart={(event) => {
                        if (!canMove) return;
                        event.dataTransfer.setData("text/plain", String(record.id));
                        setDraggedId(record.id);
                      }}
                      onDragEnd={() => setDraggedId(undefined)}
                    >
                      <button type="button" className="engine-kanban-card__title" onClick={() => onOpen(record)}>
                        {formatFieldValue(titleField ?? { name: model.recordLabelField, label: model.label, type: "char" }, record.values[model.recordLabelField])}
                      </button>
                      <dl>
                        {view.cardFields.filter((name) => name !== model.recordLabelField).map((name) => {
                          const field = fieldByName.get(name);
                          if (!field || !evaluateCondition(field.visibleWhen, record.values)) return null;
                          return <div key={name}><dt>{field.label}</dt><dd>{formatFieldValue(field, record.values[name])}</dd></div>;
                        })}
                      </dl>
                      {canMove && (
                        <label className="engine-kanban-card__stage">
                          <span className="sr-only">Move {String(record.values[model.recordLabelField] ?? record.id)} to stage</span>
                          <select aria-label={`Move ${String(record.values[model.recordLabelField] ?? record.id)} to stage`} value={recordValue(record, view.groupBy)} onChange={(event) => moveRecord(record, event.target.value)}>
                            {stages.filter((stage) => !stage.terminal || stage.id === recordValue(record, view.groupBy)).map((stage) => <option value={stage.id} key={stage.id}>{stage.label}</option>)}
                          </select>
                        </label>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </section>
  );
}
