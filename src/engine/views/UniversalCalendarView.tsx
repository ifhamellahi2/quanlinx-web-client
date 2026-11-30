import { useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import type { CalendarViewDefinition, EngineRecord, ModelDefinition } from "../contracts";
import { formatFieldValue } from "../format";
import "../engine.css";

type CalendarMode = "month" | "week" | "day" | "agenda";

function isDateOnly(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function readDate(value: unknown): Date | null {
  if (typeof value !== "string" && !(value instanceof Date)) return null;
  const date = value instanceof Date
    ? new Date(value)
    : isDateOnly(value) ? new Date(`${value}T12:00:00Z`) : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function eventDateKey(value: unknown, timeZone: string): string | null {
  if (isDateOnly(value)) return value;
  const date = readDate(value);
  if (!date) return null;
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function formatDay(key: string) {
  return new Intl.DateTimeFormat("en-PK", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${key}T12:00:00Z`));
}

function weekStart(source: Date) {
  const date = new Date(source.getFullYear(), source.getMonth(), source.getDate());
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return date;
}

export function UniversalCalendarView({
  model,
  view,
  records,
  onOpen,
  onCreate,
}: {
  model: ModelDefinition;
  view: CalendarViewDefinition;
  records: EngineRecord[];
  onOpen: (record: EngineRecord) => void;
  onCreate?: () => void;
}) {
  const [cursor, setCursor] = useState(() => new Date());
  const [mode, setMode] = useState<CalendarMode>("month");
  const [category, setCategory] = useState("");
  const [selected, setSelected] = useState<EngineRecord>();
  const fieldByName = useMemo(() => new Map(model.fields.map((field) => [field.name, field])), [model.fields]);
  const categories = [...new Set(records.map((record) => String(record.values[view.categoryField ?? ""] ?? "")).filter(Boolean))];
  const events = records.map((record) => ({ record, key: eventDateKey(record.values[view.startField], view.timezone), date: readDate(record.values[view.startField]) }))
    .filter((entry): entry is { record: EngineRecord; key: string; date: Date } => Boolean(entry.key && entry.date))
    .filter(({ record }) => !category || String(record.values[view.categoryField ?? ""]) === category);
  const heading = new Intl.DateTimeFormat("en-PK", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(cursor.getFullYear(), cursor.getMonth(), 1)));
  const firstMonthDay = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const monthGridStart = weekStart(firstMonthDay);
  const monthDays = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(monthGridStart);
    date.setDate(date.getDate() + index);
    return date;
  });
  const visibleDays = mode === "month" ? monthDays
    : mode === "day" ? [new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate())]
      : Array.from({ length: 7 }, (_, index) => {
        const date = weekStart(cursor);
        date.setDate(date.getDate() + index);
        return date;
      });

  function navigateDate(direction: number) {
    setCursor((current) => {
      const next = new Date(current);
      if (mode === "month") next.setMonth(next.getMonth() + direction);
      else if (mode === "week") next.setDate(next.getDate() + direction * 7);
      else next.setDate(next.getDate() + direction);
      return next;
    });
  }

  function eventsOn(date: Date) {
    const day = dateKey(date);
    return events.filter(({ record, key }) => {
      const end = view.endField ? eventDateKey(record.values[view.endField], view.timezone) ?? key : key;
      return key <= day && end >= day;
    }).sort((a, b) => a.key.localeCompare(b.key));
  }

  function renderEvent(record: EngineRecord, date: Date) {
    const titleField = fieldByName.get(view.titleField);
    const allDay = isDateOnly(record.values[view.startField]) || (view.allDayField ? Boolean(record.values[view.allDayField]) : false);
    const timeLabel = allDay ? "All day" : new Intl.DateTimeFormat("en-PK", { hour: "numeric", minute: "2-digit", timeZone: view.timezone }).format(date);
    const categoryValue = String(record.values[view.categoryField ?? ""] ?? "");
    return (
      <button type="button" className={`engine-calendar-event ${categoryValue ? `engine-calendar-event--${categoryValue.toLowerCase().replace(/[^a-z0-9]+/g, "-")}` : ""}`} key={record.id} onClick={() => setSelected(record)}>
        <span>{timeLabel}</span>
        <strong>{formatFieldValue(titleField ?? { name: view.titleField, label: model.label, type: "char" }, record.values[view.titleField])}</strong>
      </button>
    );
  }

  return (
    <section className="engine-calendar" aria-label={`${model.label} calendar`}>
      <header className="engine-view-toolbar">
        <div className="engine-calendar__navigation">
          <button type="button" className="button button--secondary" onClick={() => navigateDate(-1)} aria-label="Previous date range">Previous</button>
          <button type="button" className="button button--secondary" onClick={() => setCursor(new Date())}>Today</button>
          <button type="button" className="button button--secondary" onClick={() => navigateDate(1)} aria-label="Next date range">Next</button>
          <h2>{heading}</h2>
        </div>
        <div className="engine-calendar__tools">
          <label>Activity category
            <select aria-label="Activity category" value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">All categories</option>{categories.map((item) => <option value={item} key={item}>{item}</option>)}
            </select>
          </label>
          <div className="engine-calendar__modes" role="group" aria-label="Calendar display">
            {(["month", "week", "day", "agenda"] as const).map((next) => <button type="button" key={next} aria-pressed={mode === next} onClick={() => setMode(next)}>{next[0].toUpperCase() + next.slice(1)}</button>)}
          </div>
          {model.permissions.canCreate && onCreate && <button type="button" className="button button--primary" onClick={onCreate}>New event</button>}
        </div>
      </header>

      {mode === "agenda" ? (
        <div className="engine-calendar-agenda">
          {events.length ? events.map(({ record, key, date }) => (
            <div className="engine-calendar-agenda__row" key={record.id}>
              <time dateTime={key}>{formatDay(key)}</time>
              {renderEvent(record, date)}
            </div>
          )) : <p className="engine-view-empty">No scheduled events match this category.</p>}
        </div>
      ) : (
        <div className={`engine-calendar-grid engine-calendar-grid--${mode}`} role="grid" aria-label={`${mode} calendar`}>
          {mode === "month" && ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <span className="engine-calendar-grid__weekday" role="columnheader" key={day}>{day}</span>)}
          {visibleDays.map((date) => (
            <section
              className={`engine-calendar-day ${mode === "month" && date.getMonth() !== cursor.getMonth() ? "is-outside-month" : ""} ${dateKey(date) === eventDateKey(new Date(), view.timezone) ? "is-today" : ""}`}
              role="gridcell"
              aria-label={new Intl.DateTimeFormat("en-PK", { dateStyle: "full", timeZone: "UTC" }).format(date)}
              key={dateKey(date)}
            >
              <header><time dateTime={dateKey(date)}>{mode === "month" ? date.getDate() : new Intl.DateTimeFormat("en-PK", { weekday: "short", day: "numeric", timeZone: "UTC" }).format(date)}</time></header>
              <div>{eventsOn(date).map(({ record, date: eventDate }) => renderEvent(record, eventDate))}</div>
            </section>
          ))}
        </div>
      )}

      <Dialog.Root open={Boolean(selected)} onOpenChange={(open) => { if (!open) setSelected(undefined); }}>
        <Dialog.Portal>
          <Dialog.Overlay className="engine-dialog-overlay" />
          <Dialog.Content className="engine-record-preview">
            <Dialog.Title>{selected ? String(selected.values[view.titleField] ?? model.label) : "Event details"}</Dialog.Title>
            <Dialog.Description>{selected ? formatDay(eventDateKey(selected.values[view.startField], view.timezone) ?? dateKey(new Date())) : "Calendar event"}</Dialog.Description>
            {view.categoryField && selected && <p>{String(selected.values[view.categoryField] ?? "")}</p>}
            {selected && <button type="button" className="button button--primary" onClick={() => { onOpen(selected); setSelected(undefined); }}>Open event</button>}
            <Dialog.Close asChild><button type="button" className="button button--ghost">Close</button></Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <span className="sr-only">Calendar timezone: {view.timezone}. Start date field: {view.startField}. End date field: {view.endField ?? "not configured"}.</span>
    </section>
  );
}
