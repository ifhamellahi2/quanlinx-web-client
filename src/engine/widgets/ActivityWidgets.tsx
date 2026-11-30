import { useState } from "react";
import type { FieldRendererProps } from "../registries";

type Entry = { id: string; author: string; body: string; date: string; type?: string; done?: boolean; attachment?: string };

const asEntries = (value: unknown): Entry[] => Array.isArray(value)
  ? value.filter((entry): entry is Entry => Boolean(entry) && typeof entry === "object" && "body" in entry)
  : [];

export function ActivityWidget(props: FieldRendererProps) {
  const { field, value, disabled, readOnly, onChange } = props;
  const widget = field.widget ?? field.type;
  const entries = asEntries(value);
  const [draft, setDraft] = useState("");
  const [due, setDue] = useState("");
  const [attachment, setAttachment] = useState("");
  const mentions = draft.match(/@[\w-]+/g) ?? [];

  if (readOnly) return <output className="engine-widget__readonly">{entries.length ? `${entries.length} ${widget === "change-history" ? "history entries" : "activity entries"}` : "No activity"}</output>;

  function add(type: string) {
    if (!draft.trim()) return;
    const entry: Entry = {
      id: `activity-${Date.now()}`, author: "Demo user", body: draft.trim(), date: due || new Date().toISOString(),
      type, ...(mentions.length ? { body: `${draft.trim()} · mentions: ${mentions.join(", ")}` } : {}), ...(attachment ? { attachment } : {}),
    };
    onChange?.([...entries, entry]);
    setDraft(""); setDue(""); setAttachment("");
  }

  return (
    <div className="engine-activity-widget">
      <p className="engine-widget__note">Simulated record communication. No messages or notifications are sent.</p>
      {widget !== "change-history" && <>
        <label>{widget === "schedule-activity" || widget === "follow-up" ? "Schedule or note" : "Write a note or comment"}
          <textarea aria-label={`${field.label} message`} rows={2} disabled={disabled} value={draft} placeholder="Use @name to mention a teammate" onChange={(event) => setDraft(event.target.value)} />
        </label>
        {(widget === "schedule-activity" || widget === "follow-up") && <label>Reminder
          <input aria-label={`${field.label} reminder`} type="datetime-local" disabled={disabled} value={due} onChange={(event) => setDue(event.target.value)} />
        </label>}
        <label>Attach file name (demo)
          <input aria-label={`${field.label} attachment`} type="text" disabled={disabled} value={attachment} placeholder="e.g. quotation.pdf" onChange={(event) => setAttachment(event.target.value)} />
        </label>
        <button type="button" className="button button--secondary" disabled={disabled || !draft.trim()} onClick={() => add(widget === "follow-up" ? "follow-up" : widget === "schedule-activity" ? "scheduled" : "note")}>
          {widget === "follow-up" ? "Schedule follow-up" : "Add entry"}
        </button>
      </>}
      <ul className="engine-activity-widget__list">
        {entries.map((entry) => <li key={entry.id}>
          <div><strong>{entry.author}</strong><time dateTime={entry.date}>{entry.date}</time></div>
          <p>{entry.body}</p>
          {entry.attachment && <span className="engine-widget__chip">{entry.attachment}</span>}
          {entry.type === "scheduled" || entry.type === "follow-up" ? <button type="button" disabled={disabled} onClick={() => onChange?.(entries.map((item) => item.id === entry.id ? { ...item, done: !item.done } : item))}>
            {entry.done ? "Mark incomplete" : "Mark complete"}
          </button> : null}
        </li>)}
      </ul>
      {!entries.length && <p className="engine-widget__empty">No entries yet.</p>}
    </div>
  );
}

export const activityWidgetKeys = ["notes", "comments", "activity", "activity-history", "message", "mentions", "assigned-activities", "schedule-activity", "follow-up", "change-history"];
