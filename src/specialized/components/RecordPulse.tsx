import { Fragment, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Avatar, Badge, Button, TextArea } from "../../components/ui/Primitives";
import { useProviders } from "../../app/AppProviders";
import type { EngineRecord, ModelDefinition } from "../../engine/contracts";
import { buildRecordPulse, type PulseEvent } from "../pulse";
import { participantName, useParticipantNames } from "../identity";
import { useCompactViewport } from "../../responsive/useCompactViewport";

/** Shared business-record reference card, used by Connect and Record Pulse. */
export function RecordReferenceCard({
  model,
  label,
  reference,
  status,
  amount,
  responsible,
}: {
  model: string;
  label: string;
  reference?: string;
  status?: string;
  amount?: string;
  responsible?: string;
}) {
  return (
    <article className="record-reference" aria-label={`${label} reference`}>
      <span className="record-reference__type">{model}</span>
      <div className="record-reference__main">
        <strong>{label}</strong>
        <span>{[reference, responsible].filter(Boolean).join(" · ")}</span>
      </div>
      <span className="record-reference__meta">
        {status && <Badge tone="info">{status}</Badge>}
        {amount && <strong>{amount}</strong>}
      </span>
    </article>
  );
}

const tabs = [
  { id: "activity", label: "Activity" },
  { id: "conversation", label: "Conversation" },
  { id: "changes", label: "Changes" },
  { id: "files", label: "Files" },
] as const;

type PulseTab = (typeof tabs)[number]["id"];

function eventTone(event: PulseEvent) {
  if (event.automated) return "neutral";
  if (event.kind === "note") return "warning";
  if (event.kind === "change") return "info";
  return "sage";
}

export function RecordPulse({
  model,
  record,
  onOpenRelated,
}: {
  model: ModelDefinition;
  record: EngineRecord;
  onOpenRelated?: () => void;
}) {
  const compact = useCompactViewport();
  const [expanded, setExpanded] = useState(false);
  const [tab, setTab] = useState<PulseTab>("activity");
  const [note, setNote] = useState("");
  const providers = useProviders();
  const companyIdForDirectory = record.values.companyId ? String(record.values.companyId) : "company-1";
  const directory = useParticipantNames(companyIdForDirectory);
  const data = useMemo(() => buildRecordPulse(model, record), [model, record]);
  const companyId = companyIdForDirectory;
  const resolveName = (value: string | undefined) => (value ? participantName(value, directory) : undefined);
  const notes = useQuery({
    queryKey: ["record-notes", companyId, model.id, record.id],
    queryFn: () => providers.specializedWorkspace.listRecordNotes(companyId, model.id, String(record.id)),
  });
  const addNote = useMutation({
    mutationFn: () => providers.specializedWorkspace.addRecordNote({ companyId, model: model.id, recordId: String(record.id), authorId: "user-demo", body: note }),
    onSuccess: () => { setNote(""); void notes.refetch(); },
  });
  const recordNotes = notes.data ?? [];
  const label = String(record.values[model.recordLabelField] ?? record.id);
  const accountability = [
    ["Created by", resolveName(data.accountability.createdBy)],
    ["Created on", data.accountability.createdOn],
    ["Last updated by", resolveName(data.accountability.updatedBy)],
    ["Last updated on", data.accountability.updatedOn],
    ["Assigned to", resolveName(data.accountability.assignedTo)],
    ["Approved by", resolveName(data.accountability.approvedBy)],
  ] as const;

  const activeEvents = tab === "activity" ? data.events : tab === "conversation" ? data.conversation : [];
  const timeline = [
    ...activeEvents.map((event) => ({ id: event.id, actor: resolveName(event.actor), at: event.at, title: event.summary, detail: event.detail, tone: eventTone(event) })),
    ...(tab === "conversation" ? recordNotes.map((entry) => ({ id: entry.id, actor: resolveName(entry.authorId), at: entry.createdAt, title: `${resolveName(entry.authorId)} added an internal note`, detail: entry.body, tone: "warning" })) : []),
  ];

  return (
    <section className="record-pulse" aria-label={`Record pulse for ${label}`}>
      <header className="record-pulse__head">
        <div>
          <h2>Record pulse</h2>
          <p>Accountability, communication and tracked changes supplied for this record.</p>
        </div>
        <Badge tone="warning">Simulated activity</Badge>
      </header>
      {compact && (
        <button type="button" className="record-pulse__toggle" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>
          {expanded ? "Hide activity and history" : "Show activity, conversation, changes and files"}
        </button>
      )}
      {(!compact || expanded) ? (<>

      <dl className="record-pulse__accountability">
        {accountability.map(([term, value]) => (
          <div key={term}>
            <dt>{term}</dt>
            <dd>{value ?? "Not supplied"}</dd>
          </div>
        ))}
      </dl>

      <RecordReferenceCard
        model={model.id}
        label={label}
        reference={String(record.id)}
        status={String(record.values.state ?? "") || undefined}
        responsible={resolveName(data.accountability.assignedTo)}
        amount={typeof record.values.amount_total === "number" ? `PKR ${record.values.amount_total.toLocaleString("en-PK")}` : undefined}
      />

      <div className="record-pulse__tabs" role="tablist" aria-label="Record pulse views">
        {tabs.map((entry) => (
          <button
            key={entry.id}
            type="button"
            role="tab"
            aria-selected={tab === entry.id}
            className={tab === entry.id ? "is-active" : ""}
            onClick={() => setTab(entry.id)}
          >
            {entry.label}
          </button>
        ))}
      </div>

      {tab === "changes" ? (
        data.changes.length ? (
          <ul className="record-pulse__changes">
            {data.changes.map((change) => (
              <li key={change.id}>
                <span className="record-pulse__change-field">{change.field}</span>
                <span className="record-pulse__change-values">
                  <span>{change.previous}</span>
                  <span aria-hidden="true">→</span>
                  <strong>{change.next}</strong>
                </span>
                <small>{[change.actor, change.at].filter(Boolean).join(" · ") || "Actor not supplied"}</small>
              </li>
            ))}
          </ul>
        ) : <p className="record-pulse__empty">No tracked changes supplied for this model.</p>
      ) : tab === "files" ? (
        data.files.length ? (
          <ul className="record-pulse__timeline">{data.files.map((file) => <li key={file.id}>{file.name}</li>)}</ul>
        ) : <p className="record-pulse__empty">No files supplied.</p>
      ) : activeEvents.length || (tab === "conversation" && recordNotes.length) ? (
        <ol className="record-pulse__timeline">
          {timeline.map((entry, index) => {
            const day = entry.at ? new Date(entry.at).toDateString() : "";
            const showDay = Boolean(entry.at) && (!timeline[index - 1]?.at || new Date(timeline[index - 1].at).toDateString() !== day);
            return (
              <Fragment key={entry.id}>
                {showDay && <li className="record-pulse__day" data-day="true"><span>{new Date(entry.at).toLocaleDateString("en-PK", { weekday: "short", day: "numeric", month: "short" })}</span></li>}
                <li data-tone={entry.tone}>
                  <span className="record-pulse__marker" aria-hidden="true" />
                  <Avatar name={entry.actor ?? "System"} size="sm" />
                  <div>
                    <strong>{entry.title}</strong>
                    {entry.detail && <p>{entry.detail}</p>}
                    <small>{entry.at ? new Date(entry.at).toLocaleString("en-PK", { hour: "2-digit", minute: "2-digit" }) : "Time not supplied"}{entry.actor ? ` · ${entry.actor}` : " · system event"}</small>
                  </div>
                </li>
              </Fragment>
            );
          })}
        </ol>
      ) : <p className="record-pulse__empty">No {tab} supplied for this record.</p>}
      {tab === "conversation" && (
        <div className="record-pulse__composer">
          <TextArea label="Internal note" value={note} onChange={(event) => setNote(event.target.value)} placeholder="Add a simulated internal note" />
          <Button loading={addNote.isPending} onClick={() => { if (note.trim()) addNote.mutate(); }}>Save internal note</Button>
        </div>
      )}

      <div className="record-pulse__actions">
        <Link className="button button--ghost" to={`/data/${encodeURIComponent(model.id)}/${encodeURIComponent(String(record.id))}`}>Open record</Link>
        <Link className="button button--ghost" to="/work/discuss">Open Connect</Link>
        {onOpenRelated && <button type="button" className="button button--ghost" onClick={onOpenRelated}>Open related record</button>}
      </div>
      </>) : null}
    </section>
  );
}
