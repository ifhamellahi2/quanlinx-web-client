import { useMemo, useState } from "react";
import type { AppNotification } from "../../types/domain";
import type { ActivityViewDefinition, EngineRecord, ModelDefinition } from "../contracts";
import { formatFieldValue } from "../format";
import "../engine.css";

type ActivityFilter = "all" | "upcoming" | "overdue" | "completed";

function activityDate(record: EngineRecord, field: string) {
  const raw = record.values[field];
  if (typeof raw !== "string") return null;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(`${raw}T12:00:00`) : new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function UniversalActivityView({
  model,
  view,
  records,
  notifications = [],
  onOpen,
  onCreate,
  onUpdate,
}: {
  model: ModelDefinition;
  view: ActivityViewDefinition;
  records: EngineRecord[];
  notifications?: AppNotification[];
  onOpen: (record: EngineRecord) => void;
  onCreate?: () => void;
  onUpdate?: (record: EngineRecord, values: Record<string, unknown>) => void;
}) {
  const [filter, setFilter] = useState<ActivityFilter>("all");
  const [category, setCategory] = useState("");
  const [rescheduling, setRescheduling] = useState<string | number>();
  const [dueDate, setDueDate] = useState("");
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const categories = [...new Set(records.map((record) => String(record.values[view.categoryField] ?? "")).filter(Boolean))];
  const fieldByName = useMemo(() => new Map(model.fields.map((field) => [field.name, field])), [model.fields]);

  const categorized = records.map((record) => {
    const date = activityDate(record, view.dueField);
    const status = String(record.values[view.statusField] ?? "").toLowerCase();
    const completed = ["done", "completed", "closed"].includes(status);
    const overdue = !completed && Boolean(date && date < today);
    return { record, date, completed, overdue };
  }).filter((entry) => {
    const categoryMatches = !category || String(entry.record.values[view.categoryField] ?? "") === category;
    const statusMatches = filter === "all" || (filter === "completed" ? entry.completed : filter === "overdue" ? entry.overdue : !entry.completed && !entry.overdue);
    return categoryMatches && statusMatches;
  }).sort((a, b) => (a.date?.getTime() ?? Number.MAX_SAFE_INTEGER) - (b.date?.getTime() ?? Number.MAX_SAFE_INTEGER));

  function complete(record: EngineRecord) {
    if (!model.permissions.canEdit || !onUpdate) return;
    const statusField = fieldByName.get(view.statusField);
    const completedOption = statusField?.options?.find((option) => ["done", "completed"].includes(option.value.toLowerCase()));
    onUpdate(record, { ...record.values, [view.statusField]: completedOption?.value ?? "done" });
  }

  function saveReschedule(record: EngineRecord) {
    if (!model.permissions.canEdit || !onUpdate || !dueDate) return;
    onUpdate(record, { ...record.values, [view.dueField]: dueDate });
    setRescheduling(undefined);
    setDueDate("");
  }

  const unreadNotifications = notifications.filter((notification) => !notification.read);

  return (
    <section className="engine-activity" aria-label={`${view.label} activities`}>
      <header className="engine-view-toolbar">
        <div><h2>{view.label}</h2><p>{categorized.length} activities · dates shown in local workspace time</p></div>
        {model.permissions.canCreate && onCreate && <button type="button" className="button button--primary" onClick={onCreate}>Schedule activity</button>}
      </header>
      {unreadNotifications.length > 0 && (
        <div className="engine-activity__reminders" role="status">
          <strong>{unreadNotifications.length} unread workspace reminders</strong>
          <span>{unreadNotifications.slice(0, 2).map((notification) => notification.title).join(" · ")}</span>
        </div>
      )}
      <div className="engine-activity__filters">
        <label>Activity status
          <select aria-label="Activity status" value={filter} onChange={(event) => setFilter(event.target.value as ActivityFilter)}>
            <option value="all">All activities</option><option value="upcoming">Upcoming</option><option value="overdue">Overdue</option><option value="completed">Completed</option>
          </select>
        </label>
        <label>Category
          <select aria-label="Activity category" value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">All categories</option>{categories.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
      </div>
      {categorized.length ? (
        <div className="engine-activity__list">
          {categorized.map(({ record, date, completed, overdue }) => {
            const title = String(record.values[view.relatedField] ?? record.values[model.recordLabelField] ?? model.label);
            return (
              <article className={`engine-activity-row ${overdue ? "is-overdue" : ""} ${completed ? "is-complete" : ""}`} key={record.id}>
                <span className="engine-activity-row__marker" aria-hidden="true" />
                <div className="engine-activity-row__main">
                  <div className="engine-activity-row__title">
                    <strong>{String(record.values[model.recordLabelField] ?? record.values[view.categoryField] ?? model.label)}</strong>
                    <span className={`engine-status ${overdue ? "engine-status--danger" : completed ? "engine-status--success" : ""}`}>{completed ? "Completed" : overdue ? "Overdue" : String(record.values[view.statusField] ?? "Upcoming")}</span>
                  </div>
                  <p>{String(record.values[view.categoryField] ?? "Activity")} · Related to <button type="button" className="engine-inline-link" onClick={() => onOpen(record)}>{title}</button></p>
                  <div className="engine-activity-row__meta">
                    <span>Assigned to {String(record.values[view.ownerField] ?? "Unassigned")}</span>
                    <time dateTime={date?.toISOString()}>{date ? new Intl.DateTimeFormat("en-PK", { dateStyle: "medium" }).format(date) : "No due date"}</time>
                    {record.values[view.dueField] !== undefined && <span className="sr-only">Due {formatFieldValue(fieldByName.get(view.dueField) ?? { name: view.dueField, label: "Due date", type: "date" }, record.values[view.dueField])}</span>}
                  </div>
                </div>
                <div className="engine-activity-row__actions">
                  {!completed && model.permissions.canEdit && onUpdate && (
                    <>
                      <button type="button" className="button button--ghost" onClick={() => { setRescheduling(record.id); setDueDate(String(record.values[view.dueField] ?? "").slice(0, 10)); }}>Reschedule</button>
                      <button type="button" className="button button--secondary" onClick={() => complete(record)}>Mark complete</button>
                    </>
                  )}
                  <button type="button" className="button button--ghost" onClick={() => onOpen(record)}>Open</button>
                </div>
                {rescheduling === record.id && (
                  <div className="engine-activity-row__reschedule">
                    <label htmlFor={`activity-date-${record.id}`}>New due date</label>
                    <input id={`activity-date-${record.id}`} type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
                    <button type="button" className="button button--primary" disabled={!dueDate} onClick={() => saveReschedule(record)}>Save date</button>
                    <button type="button" className="button button--ghost" onClick={() => setRescheduling(undefined)}>Cancel</button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      ) : <p className="engine-view-empty">No activities match this status and category.</p>}
    </section>
  );
}
