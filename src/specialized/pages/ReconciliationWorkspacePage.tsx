import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Badge, Button, EmptyState, SelectField, TextInput } from "../../components/ui/Primitives";
import {
  ActionBar,
  ContentPanel,
  FieldRow,
  FinancialSummary,
  FormGroup,
  PageHeader,
  SectionHeader,
  SplitPane,
  RecordList,
  RecordRow,
} from "../../components/ui/Layout";
import { reconciliationDifference } from "../operations";
import { useSpecializedContext } from "../SpecializedContext";
import type { SpecializedPageProps } from "../contracts";
import { FinanceNav } from "../../finance/FinanceLayout";
import "../../finance/finance.css";
import "../../spectrum/layout.css";

const journals = [
  { value: "bank-hbl", label: "Bank · HBL demo journal" },
  { value: "bank-ubl", label: "Bank · UBL demo journal" },
];

function money(value: number) {
  return `PKR ${value.toLocaleString("en-PK")}`;
}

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

  function selectLine(id: string) {
    setLineId(id);
    setCandidateId("");
    setApplied("");
    setError("");
  }

  return (
    <div className="page finance-reconciliation">
      <PageHeader
        eyebrow="Finance · Bank feed"
        title={definition.label}
        description="Presentation-only reconciliation against simulated statement lines. Recorded matches are browser-local and never post accounting entries."
        actions={<Link className="button button--secondary" to="/finance">Finance overview</Link>}
      />
      <FinanceNav />

      <SplitPane
        label="Reconciliation workspace"
        primary={
          <ContentPanel
            title="Statement lines"
            description="Pick the simulated bank line to reconcile."
            actions={<Badge tone="neutral">{lines.length} lines</Badge>}
          >
            <SelectField
              label="Journal"
              value={journalId}
              onValueChange={(value) => { setJournalId(value); selectLine(""); }}
              options={journals}
            />
            {lines.length ? (
              <RecordList label="Statement lines">
                {lines.map((item) => (
                  <RecordRow
                    key={item.id}
                    active={line?.id === item.id}
                    onSelect={() => selectLine(item.id)}
                    title={item.reference}
                    subtitle={item.date}
                    meta={item.description}
                    value={money(item.amount)}
                  />
                ))}
              </RecordList>
            ) : (
              <EmptyState title="No statement lines" description="This demo journal has no mock statement lines." />
            )}
          </ContentPanel>
        }
        secondary={
          <ContentPanel
            title="Match statement line"
            description="Partial matches are allowed. Confirm becomes available only when the difference is zero."
          >
            {line ? (
              <>
                <dl className="v2-recon__facts">
                  <FieldRow label="Reference" value={line.reference} />
                  <FieldRow label="Date" value={line.date} />
                  <FieldRow label="Description" value={line.description} />
                  <FieldRow label="Amount" value={money(line.amount)} numeric />
                </dl>

                <FormGroup title="Matching detail" columns={1}>
                  <SelectField
                    label="Matching record"
                    value={candidateId}
                    onValueChange={(value) => { setCandidateId(value); setApplied(""); }}
                    options={candidates.map((candidate) => ({ value: candidate.id, label: `${candidate.reference} · ${candidate.type} · ${money(candidate.amount)}` }))}
                    placeholder="Select invoice, bill or payment"
                  />
                  <TextInput
                    label="Applied amount (PKR)"
                    type="number"
                    min="0"
                    value={applied === "" ? appliedValue : applied}
                    onChange={(event) => setApplied(event.target.value)}
                  />
                </FormGroup>

                <FinancialSummary
                  items={[
                    { label: "Statement amount", value: money(line.amount) },
                    { label: "Applied", value: money(appliedValue) },
                    { label: "Difference", value: money(difference), emphasis: true, hint: difference === 0 ? "Amounts agree" : "Partial match allowed" },
                  ]}
                  footer="Difference is recalculated from the applied amount only."
                />

                {suggestions.length > 0 && (
                  <div className="v2-layout__stack">
                    <SectionHeader level={3} title="Exact amount suggestions" />
                    <ActionBar align="start" label="Exact amount suggestions">
                      {suggestions.map((candidate) => (
                        <Button key={candidate.id} variant="ghost" onClick={() => { setCandidateId(candidate.id); setApplied(String(candidate.amount)); }}>
                          {candidate.reference} · {money(candidate.amount)}
                        </Button>
                      ))}
                    </ActionBar>
                  </div>
                )}

                {error && <p className="specialized-error" role="alert">{error}</p>}

                <ActionBar>
                  <Button loading={match.isPending} onClick={() => match.mutate()}>Record mock match</Button>
                  <Button variant="ghost" onClick={() => { setCandidateId(""); setApplied(""); setError(""); }}>Clear</Button>
                </ActionBar>
              </>
            ) : (
              <EmptyState title="Select a statement line" description="Choose a line to see suggested invoice, bill and payment matches." />
            )}
          </ContentPanel>
        }
      />

      <ContentPanel
        title="Recorded matches"
        description="Mock matches recorded for this demo journal."
        actions={<Badge tone={history.some((entry) => entry.confirmedAt) ? "success" : "neutral"}>{history.filter((entry) => entry.confirmedAt).length} confirmed</Badge>}
      >
        {history.length ? (
          <RecordList label="Recorded matches">
            {history.map((entry) => (
              <RecordRow
                key={entry.id}
                title={entry.matches.map((item) => item.reference).join(" + ")}
                subtitle={entry.matches.map((item) => money(item.applied)).join(" + ")}
                meta={`Difference ${money(entry.difference)}`}
                status={<Badge tone={entry.confirmedAt ? "success" : entry.undoneAt ? "neutral" : "warning"}>{entry.confirmedAt ? "Confirmed" : entry.undoneAt ? "Undone" : "Pending"}</Badge>}
                action={
                  <ActionBar>
                    <Button variant="secondary" disabled={Boolean(entry.confirmedAt) || entry.difference !== 0} loading={confirm.isPending} onClick={() => confirm.mutate(entry.id)}>Confirm</Button>
                    <Button variant="ghost" disabled={!entry.confirmedAt} loading={undo.isPending} onClick={() => undo.mutate(entry.id)}>Undo</Button>
                  </ActionBar>
                }
              />
            ))}
          </RecordList>
        ) : (
          <EmptyState title="No matches recorded yet" description="Record a mock match to see it listed here." />
        )}
      </ContentPanel>
    </div>
  );
}
