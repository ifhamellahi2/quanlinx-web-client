import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Badge, Button, EmptyState, SelectField, Surface, TextInput } from "../../components/ui/Primitives";
import { reconciliationDifference } from "../operations";
import { SpecializedPageFrame, useSpecializedContext } from "../SpecializedContext";
import type { SpecializedPageProps } from "../contracts";
import { FinanceNav } from "../../finance/FinanceLayout";
import "../../finance/finance.css";

const journals = [
  { value: "bank-hbl", label: "Bank · HBL demo journal" },
  { value: "bank-ubl", label: "Bank · UBL demo journal" },
];

export function ReconciliationWorkspacePage({ definition }: SpecializedPageProps) {
  const { providers, companyId, showToast, refresh } = useSpecializedContext(definition);
  const [journalId, setJournalId] = useState("bank-hbl");
  const [lineId, setLineId] = useState("stmt-1");
  const [candidateId, setCandidateId] = useState("");
  const [applied, setApplied] = useState("");
  const [error, setError] = useState("");

  const data = useQuery({ queryKey: ["specialized", "reconciliation", companyId], queryFn: () => providers.specializedWorkspace.listReconciliationData(companyId) });
  const lines = (data.data?.lines ?? []).filter((line) => line.journalId === journalId);
  const line = lines.find((item) => item.id === lineId) ?? lines[0];
  const candidates = data.data?.candidates ?? [];
  const suggestions = line ? candidates.filter((candidate) => candidate.amount === line.amount).slice(0, 4) : [];
  const selectedCandidate = candidates.find((candidate) => candidate.id === candidateId);
  const history = (data.data?.history ?? []).filter((entry) => entry.journalId === journalId);
  const appliedValue = applied === "" ? (selectedCandidate?.amount ?? 0) : Number(applied);
  const difference = line ? reconciliationDifference(line.amount, [appliedValue]) : 0;

  function invalidate() { refresh(); void data.refetch(); }

  const match = useMutation({ mutationFn: () => {
    setError("");
    if (!line || !selectedCandidate) { setError("Select a statement line and a matching record."); return Promise.reject(new Error("Missing match selection.")); }
    return providers.specializedWorkspace.matchReconciliation({
      companyId, journalId, lineId: line.id,
      matches: [{ recordId: selectedCandidate.id, recordType: selectedCandidate.type, reference: selectedCandidate.reference, applied: appliedValue }],
    }).then(() => { showToast("Mock match recorded", difference === 0 ? "Amounts agree; the line can be confirmed." : `Difference PKR ${difference.toLocaleString("en-PK")}`); setApplied(""); setCandidateId(""); invalidate(); })
      .catch((caught: unknown) => { setError(caught instanceof Error ? caught.message : "The match could not be recorded."); throw caught; });
  } });
  const confirm = useMutation({ mutationFn: (entryId: string) => providers.specializedWorkspace.setReconciliationConfirmed(entryId, true).then(() => { showToast("Mock reconciliation confirmed", "No accounting entry was posted."); invalidate(); }).catch((caught: unknown) => setError(caught instanceof Error ? caught.message : "Confirmation failed.")) });
  const undo = useMutation({ mutationFn: (entryId: string) => providers.specializedWorkspace.setReconciliationConfirmed(entryId, false).then(() => { showToast("Mock reconciliation undone"); invalidate(); }).catch((caught: unknown) => setError(caught instanceof Error ? caught.message : "Undo failed.")) });

  return (
    <div className="finance-reconciliation">
      <FinanceNav />
      <p className="fin-demo">
        <span className="fin-demo__dot" aria-hidden="true" />
        Presentation-only reconciliation · simulated matches, no accounting entries are posted
      </p>
      <SpecializedPageFrame
        definition={definition}
        actions={<><Link className="button button--secondary" to="/finance">Finance overview</Link><Badge tone="warning">No accounting entries are posted</Badge></>}
      >
      <div className="specialized-grid">
        <div className="specialized-stack">
          <Surface>
            <h2 className="specialized-section-title">Statement lines</h2>
            <SelectField label="Journal" value={journalId} onValueChange={(value) => { setJournalId(value); setLineId(""); }} options={journals} />
            {lines.length ? (
              <div className="specialized-conversation-list">
                {lines.map((item) => (
                  <button type="button" key={item.id} className={`specialized-conversation ${line?.id === item.id ? "specialized-conversation--active" : ""}`} onClick={() => { setLineId(item.id); setCandidateId(""); setApplied(""); setError(""); }}>
                    <strong>{item.reference} · PKR {item.amount.toLocaleString("en-PK")}</strong>
                    <span className="specialized-subtle">{item.date} · {item.description}</span>
                  </button>
                ))}
              </div>
            ) : <EmptyState title="No statement lines" description="This demo journal has no mock statement lines." />}
          </Surface>

          <Surface>
            <h2 className="specialized-section-title">Mock matches</h2>
            {history.length ? history.map((entry) => (
              <div className="specialized-conversation" key={entry.id}>
                <div className="specialized-toolbar">
                  <strong>{entry.matches.map((match) => match.reference).join(" + ")}</strong>
                  <Badge tone={entry.confirmedAt ? "success" : entry.undoneAt ? "neutral" : "warning"}>{entry.confirmedAt ? "Confirmed" : entry.undoneAt ? "Undone" : "Pending"}</Badge>
                </div>
                <span className="specialized-subtle">Difference PKR {entry.difference.toLocaleString("en-PK")} · {entry.matches.map((match) => `PKR ${match.applied.toLocaleString("en-PK")}`).join(" + ")}</span>
                <div className="specialized-actions">
                  <Button variant="secondary" disabled={Boolean(entry.confirmedAt) || entry.difference !== 0} loading={confirm.isPending} onClick={() => confirm.mutate(entry.id)}>Confirm</Button>
                  <Button variant="ghost" disabled={!entry.confirmedAt} loading={undo.isPending} onClick={() => undo.mutate(entry.id)}>Undo</Button>
                </div>
              </div>
            )) : <p className="specialized-subtle">No matches recorded yet.</p>}
          </Surface>
        </div>

        <Surface>
          <h2 className="specialized-section-title">Match statement line</h2>
          {line ? (
            <>
              <div className="specialized-metric"><strong>PKR {line.amount.toLocaleString("en-PK")}</strong><span>{line.reference} · {line.date}</span></div>
              <div className="specialized-toolbar">
                <SelectField label="Matching record" value={candidateId} onValueChange={(value) => { setCandidateId(value); setApplied(""); }} options={candidates.map((candidate) => ({ value: candidate.id, label: `${candidate.reference} · ${candidate.type} · PKR ${candidate.amount.toLocaleString("en-PK")}` }))} placeholder="Select invoice, bill or payment" />
              </div>
              <TextInput label="Applied amount (PKR)" type="number" min="0" value={applied === "" ? appliedValue : applied} onChange={(event) => setApplied(event.target.value)} />
              <div className="specialized-total">
                <div><span>Statement amount</span><span>PKR {line.amount.toLocaleString("en-PK")}</span></div>
                <div><span>Applied</span><span>PKR {appliedValue.toLocaleString("en-PK")}</span></div>
                <div><span>Difference</span><strong className={difference === 0 ? "" : "specialized-error"}>PKR {difference.toLocaleString("en-PK")}</strong></div>
              </div>
              {suggestions.length > 0 && (
                <div className="specialized-stack">
                  <h3 className="specialized-section-title">Exact amount suggestions</h3>
                  {suggestions.map((candidate) => (
                    <Button key={candidate.id} variant="ghost" onClick={() => { setCandidateId(candidate.id); setApplied(String(candidate.amount)); }}>{candidate.reference} · PKR {candidate.amount.toLocaleString("en-PK")}</Button>
                  ))}
                </div>
              )}
              {error && <p className="specialized-error" role="alert">{error}</p>}
              <div className="specialized-actions">
                <Button loading={match.isPending} onClick={() => match.mutate()}>Record mock match</Button>
                <Button variant="ghost" onClick={() => { setCandidateId(""); setApplied(""); setError(""); }}>Clear</Button>
              </div>
              <p className="specialized-subtle">Partial matches are allowed. Confirm is enabled only when the difference is zero.</p>
            </>
          ) : <EmptyState title="Select a statement line" description="Choose a line to see suggested invoice, bill and payment matches." />}
        </Surface>
      </div>
      </SpecializedPageFrame>
    </div>
  );
}
