import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Badge, Button, EmptyState, SelectField, TextInput } from "../../components/ui/Primitives";
import { ActionBar, ContentPanel, FormGroup, SplitPane, TabNav } from "../../components/ui/Layout";
import type { PlanningEvent } from "../domain";
import { useSpecializedContext } from "../SpecializedContext";
import type { SpecializedPageProps } from "../contracts";
import { SpecializedWorkspace } from "../components/Workspace";

const resources = [
  { value: "user-demo", label: "Demo Workspace User" },
  { value: "user-bilal", label: "Bilal Ahmed" },
  { value: "work-center-weaving", label: "Weaving work center" },
];

function dayKey(value: string) { return value.slice(0, 10); }
function shiftDate(value: string, days: number) {
  const date = new Date(`${value}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function PlanningWorkspacePage({ definition }: SpecializedPageProps) {
  const { providers, companyId, showToast, refresh } = useSpecializedContext(definition);
  const [date, setDate] = useState("2026-11-30");
  const [view, setView] = useState<"day" | "week">("week");
  const [editingId, setEditingId] = useState("");
  const [title, setTitle] = useState("");
  const [resourceId, setResourceId] = useState(resources[0].value);
  const [start, setStart] = useState("2026-11-30T09:00");
  const [end, setEnd] = useState("2026-11-30T10:00");
  const [kind, setKind] = useState<PlanningEvent["kind"]>("activity");
  const [error, setError] = useState("");

  const events = useQuery({ queryKey: ["specialized", "planning", companyId], queryFn: () => providers.specializedWorkspace.listPlanningEvents(companyId) });
  const allEvents = events.data ?? [];
  const days = view === "day" ? [date] : Array.from({ length: 7 }, (_, index) => shiftDate(date, index));

  function invalidate() { refresh(); void events.refetch(); }

  const save = useMutation({ mutationFn: () => {
    setError("");
    if (!title.trim()) { setError("Enter an event title."); return Promise.reject(new Error("Missing title.")); }
    const startIso = new Date(start).toISOString();
    const endIso = new Date(end).toISOString();
    if (endIso <= startIso) { setError("The end time must be after the start time."); return Promise.reject(new Error("Invalid time range.")); }
    const conflict = allEvents.find((event) => event.id !== editingId && event.resourceId === resourceId && event.start < endIso && event.end > startIso);
    if (conflict) { setError(`Conflict with “${conflict.title}” for this resource.`); return Promise.reject(new Error("Resource conflict.")); }
    return providers.specializedWorkspace.savePlanningEvent({
      id: editingId || undefined, companyId, resourceId,
      resourceGroup: resources.find((resource) => resource.value === resourceId)?.label ?? "Resources",
      title: title.trim(), start: startIso, end: endIso, kind,
    }).then(() => { showToast(editingId ? "Planning event updated" : "Planning event created", "Mock schedule only · no calendar is connected"); setEditingId(""); setTitle(""); invalidate(); })
      .catch((caught: unknown) => { setError(caught instanceof Error ? caught.message : "The event could not be saved."); throw caught; });
  } });

  function edit(event: PlanningEvent) {
    setEditingId(event.id);
    setTitle(event.title);
    setResourceId(event.resourceId);
    setStart(event.start.slice(0, 16));
    setEnd(event.end.slice(0, 16));
    setKind(event.kind);
    setError("");
  }

  function clear() { setEditingId(""); setTitle(""); setStart(`${date}T09:00`); setEnd(`${date}T10:00`); setKind("activity"); setError(""); }

  return (
    <SpecializedWorkspace
      definition={definition}
      description="Mock resource timeline with daily and weekly scheduling. Overlaps on one resource are rejected."
      meta={<Badge tone="warning">Mock calendar · no external sync</Badge>}
    >
      <SplitPane
        label="Planning workspace"
        side="start"
        primary={
          <ContentPanel
            title={editingId ? "Edit planning event" : "Create planning event"}
            description="No calendar account or notification is connected."
            actions={<Button variant="ghost" onClick={clear}>Clear</Button>}
            footer={<ActionBar align="start"><Button loading={save.isPending} onClick={() => save.mutate()}>{editingId ? "Save mock event" : "Add mock event"}</Button></ActionBar>}
          >
            <FormGroup columns={1}>
              <TextInput label="Title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Follow up customer" />
              <SelectField label="Resource" value={resourceId} onValueChange={setResourceId} options={resources} />
              <TextInput label="Start" type="datetime-local" value={start} onChange={(event) => setStart(event.target.value)} />
              <TextInput label="End" type="datetime-local" value={end} onChange={(event) => setEnd(event.target.value)} />
              <SelectField label="Kind" value={kind} onValueChange={(value) => setKind(value as PlanningEvent["kind"])} options={[
                { value: "activity", label: "Activity" }, { value: "shift", label: "Shift" }, { value: "production", label: "Production" }, { value: "maintenance", label: "Maintenance" },
              ]} />
            </FormGroup>
            {error && <p className="specialized-error" role="alert">{error}</p>}
          </ContentPanel>
        }
        secondary={
          <ContentPanel
            title="Timeline"
            description={view === "week" ? "Seven days from the selected date." : "A single selected day."}
            actions={
              <TabNav
                label="Timeline scale"
                tabs={[{ id: "day", label: "Day" }, { id: "week", label: "Week" }]}
                activeId={view}
                onChange={(id) => setView(id as "day" | "week")}
              />
            }
          >
            <ActionBar align="between">
              <Button variant="secondary" onClick={() => setDate(shiftDate(date, view === "day" ? -1 : -7))}>Previous</Button>
              <TextInput label="Anchor date" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
              <Button variant="secondary" onClick={() => setDate(shiftDate(date, view === "day" ? 1 : 7))}>Next</Button>
            </ActionBar>
            <div className="specialized-timeline-grid" style={view === "day" ? { gridTemplateColumns: "minmax(0, 1fr)" } : undefined}>
              {days.map((day) => {
                const dayEvents = allEvents.filter((event) => dayKey(event.start) === day);
                return (
                  <div className="specialized-timeline-day" key={day}>
                    <strong>{new Date(`${day}T00:00:00Z`).toLocaleDateString("en-PK", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })}</strong>
                    {dayEvents.length ? dayEvents.map((event) => (
                      <button type="button" key={event.id} className={`specialized-event ${editingId === event.id ? "specialized-conversation--active" : ""}`} onClick={() => edit(event)}>
                        <span className="specialized-cell-stack">
                          <strong>{event.title}</strong>
                          <small>{new Date(event.start).toLocaleTimeString("en-PK", { hour: "2-digit", minute: "2-digit" })}–{new Date(event.end).toLocaleTimeString("en-PK", { hour: "2-digit", minute: "2-digit" })}</small>
                          <small>{resources.find((resource) => resource.value === event.resourceId)?.label ?? event.resourceGroup}</small>
                          <Badge tone={event.kind === "maintenance" ? "warning" : event.kind === "production" ? "iris" : "info"}>{event.kind}</Badge>
                        </span>
                      </button>
                    )) : <EmptyState title="No events" description="Mock events appear here." />}
                  </div>
                );
              })}
            </div>
          </ContentPanel>
        }
      />
    </SpecializedWorkspace>
  );
}
