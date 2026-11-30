import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Badge, Button, EmptyState, SelectField, Surface, TextArea, TextInput } from "../../components/ui/Primitives";
import type { WorkOperationStatus } from "../domain";
import { validateProductionQuantities } from "../operations";
import { SpecializedPageFrame, useSpecializedContext } from "../SpecializedContext";
import type { SpecializedPageProps } from "../contracts";

const toneByStatus: Record<WorkOperationStatus, "info" | "success" | "warning" | "neutral"> = {
  assigned: "info", in_progress: "warning", paused: "warning", done: "success",
};

export function ManufacturingWorkspacePage({ definition }: SpecializedPageProps) {
  const { providers, companyId, showToast, refresh } = useSpecializedContext(definition);
  const [selectedId, setSelectedId] = useState("");
  const [produced, setProduced] = useState("");
  const [rejected, setRejected] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const operations = useQuery({ queryKey: ["specialized", "work-operations", companyId], queryFn: () => providers.specializedWorkspace.listWorkOperations(companyId) });
  const operationsList = operations.data ?? [];
  const selected = operationsList.find((operation) => operation.id === selectedId) ?? operationsList[0];

  function mutate(action: () => Promise<unknown>, message: string) {
    setError("");
    return action().then(() => { showToast(message, "Simulated production operation · no shop-floor system is connected"); refresh(); void operations.refetch(); })
      .catch((caught: unknown) => { setError(caught instanceof Error ? caught.message : "The operation could not be completed."); throw caught; });
  }

  const transition = useMutation({ mutationFn: (status: WorkOperationStatus) => {
    if (!selected) return Promise.reject(new Error("Select a work operation."));
    return mutate(() => providers.specializedWorkspace.transitionWorkOperation(selected.id, status), `Operation ${status.replace("_", " ")}`);
  } });
  const update = useMutation({ mutationFn: () => {
    if (!selected) return Promise.reject(new Error("Select a work operation."));
    const nextProduced = produced === "" ? selected.producedQuantity : Number(produced);
    const nextRejected = rejected === "" ? selected.rejectedQuantity : Number(rejected);
    const issue = validateProductionQuantities(selected.targetQuantity, nextProduced, nextRejected);
    if (issue) { setError(issue); return Promise.reject(new Error(issue)); }
    return mutate(() => providers.specializedWorkspace.updateWorkOperation(selected.id, {
      producedQuantity: nextProduced, rejectedQuantity: nextRejected,
      notes: note.trim() ? [...selected.notes, note.trim()] : selected.notes,
      scrap: selected.scrap + (nextRejected - selected.rejectedQuantity),
    }), "Production quantities recorded").then(() => { setProduced(""); setRejected(""); setNote(""); });
  } });
  const maintenance = useMutation({ mutationFn: () => selected ? mutate(() => providers.specializedWorkspace.updateWorkOperation(selected.id, { maintenanceRequested: true, notes: [...selected.notes, "Maintenance requested (simulated)."] }), "Maintenance request recorded") : Promise.reject(new Error("Select a work operation.")) });

  const progress = selected ? Math.round(selected.producedQuantity / Math.max(1, selected.targetQuantity) * 100) : 0;

  return (
    <SpecializedPageFrame definition={definition} actions={<Badge tone="info">Operator view · simulated</Badge>}>
      <div className="specialized-grid">
        <Surface>
          <h2 className="specialized-section-title">Work operations</h2>
          <p className="specialized-subtle">Work orders are a settings-driven concept. Enable “Work orders” in Manufacturing settings to expose this workspace.</p>
          {operationsList.length ? (
            <div className="specialized-conversation-list">
              {operationsList.map((operation) => (
                <button type="button" key={operation.id} className={`specialized-conversation ${selected?.id === operation.id ? "specialized-conversation--active" : ""}`} onClick={() => { setSelectedId(operation.id); setProduced(""); setRejected(""); setNote(""); setError(""); }}>
                  <strong>{operation.reference} · {operation.workOrderId}</strong>
                  <span className="specialized-subtle">{operation.productName} · {operation.workCenter}</span>
                  <div className="specialized-toolbar"><Badge tone={toneByStatus[operation.status]}>{operation.status.replace("_", " ")}</Badge><span className="specialized-subtle">{operation.producedQuantity}/{operation.targetQuantity} units</span></div>
                </button>
              ))}
            </div>
          ) : <EmptyState title="No work operations" description="This company has no mock manufacturing operations." />}
        </Surface>

        <div className="specialized-stack">
          <Surface>
            <div className="specialized-toolbar">
              <div>
                <h2 className="specialized-section-title">{selected ? selected.reference : "No operation selected"}</h2>
                {selected && <p className="specialized-subtle">{selected.workOrderId} · {selected.workCenter} · {selected.productName}</p>}
              </div>
              {selected && <Badge tone={toneByStatus[selected.status]}>{selected.status.replace("_", " ")}</Badge>}
            </div>
            {selected ? (
              <>
                <div className="specialized-metric"><strong>{progress}%</strong><span>of target complete · {selected.rejectedQuantity} rejected · {selected.scrap} scrap</span></div>
                <div className="specialized-field-list">
                  <TextInput label="Produced quantity" type="number" min="0" value={produced === "" ? selected.producedQuantity : produced} onChange={(event) => setProduced(event.target.value)} />
                  <TextInput label="Rejected quantity" type="number" min="0" value={rejected === "" ? selected.rejectedQuantity : rejected} onChange={(event) => setRejected(event.target.value)} />
                  <SelectField label="Operation" value={selected.id} onValueChange={setSelectedId} options={operationsList.map((operation) => ({ value: operation.id, label: `${operation.reference} · ${operation.workOrderId}` }))} />
                </div>
                <TextArea label="Operator note" value={note} onChange={(event) => setNote(event.target.value)} placeholder="Record a simulated production note" />
                {error && <p className="specialized-error" role="alert">{error}</p>}
                <div className="specialized-actions">
                  {selected.status === "assigned" && <Button loading={transition.isPending} onClick={() => transition.mutate("in_progress")}>Start operation</Button>}
                  {selected.status === "in_progress" && <Button variant="secondary" loading={transition.isPending} onClick={() => transition.mutate("paused")}>Pause</Button>}
                  {selected.status === "in_progress" && <Button loading={transition.isPending} onClick={() => transition.mutate("done")}>Complete</Button>}
                  {selected.status === "paused" && <Button loading={transition.isPending} onClick={() => transition.mutate("in_progress")}>Resume</Button>}
                  <Button variant="secondary" loading={update.isPending} onClick={() => update.mutate()}>Record quantities</Button>
                  <Button variant="ghost" disabled={selected.maintenanceRequested} loading={maintenance.isPending} onClick={() => maintenance.mutate()}>Request maintenance</Button>
                </div>
                {selected.maintenanceRequested && <p className="specialized-subtle">Maintenance has been requested in this mock workspace; no work order is created.</p>}
                {selected.notes.length > 0 && (
                  <div className="specialized-stack">
                    <h3 className="specialized-section-title">Operator notes</h3>
                    {selected.notes.map((entry, index) => <p className="specialized-message" key={`${index}-${entry}`}>{entry}</p>)}
                  </div>
                )}
              </>
            ) : <EmptyState title="Select an operation" description="Choose a mock work operation to see its operator controls." />}
          </Surface>
        </div>
      </div>
    </SpecializedPageFrame>
  );
}
