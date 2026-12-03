import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Badge, Button, EmptyState, SelectField, TextArea, TextInput } from "../../components/ui/Primitives";
import {
  ActionBar,
  ContentPanel,
  FieldRow,
  FormGroup,
  RecordList,
  RecordRow,
  SectionHeader,
  SplitPane,
} from "../../components/ui/Layout";
import type { WorkOperationStatus } from "../domain";
import { validateProductionQuantities } from "../operations";
import { useSpecializedContext } from "../SpecializedContext";
import type { SpecializedPageProps } from "../contracts";
import { Metric, ProgressTrack, SpecializedWorkspace } from "../components/Workspace";

const toneByStatus: Record<WorkOperationStatus, "info" | "success" | "warning" | "neutral"> = {
  assigned: "info", in_progress: "warning", paused: "warning", done: "success",
};

const stages: Array<{ id: WorkOperationStatus; label: string }> = [
  { id: "assigned", label: "Assigned" },
  { id: "in_progress", label: "In progress" },
  { id: "done", label: "Done" },
];

function statusLabel(status: WorkOperationStatus) {
  return status.replace("_", " ");
}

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
    return mutate(() => providers.specializedWorkspace.transitionWorkOperation(selected.id, status), `Operation ${statusLabel(status)}`);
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
  const stageIndex = selected ? stages.findIndex((stage) => stage.id === selected.status) : -1;

  return (
    <SpecializedWorkspace
      definition={definition}
      description="Operator and manager view of simulated manufacturing orders, work orders and production stages."
      meta={<Badge tone="info">Operator view · simulated</Badge>}
    >
      <SplitPane
        label="Manufacturing workspace"
        side="start"
        primary={
          <ContentPanel
            title="Work operations"
            description="Work orders are exposed by Manufacturing settings."
            actions={<Badge tone="neutral">{operationsList.length}</Badge>}
          >
            {operationsList.length ? (
              <RecordList label="Work operations">
                {operationsList.map((operation) => (
                  <RecordRow
                    key={operation.id}
                    active={selected?.id === operation.id}
                    onSelect={() => { setSelectedId(operation.id); setProduced(""); setRejected(""); setNote(""); setError(""); }}
                    title={`${operation.reference} · ${operation.workOrderId}`}
                    subtitle={`${operation.productName} · ${operation.workCenter}`}
                    meta={`${operation.producedQuantity}/${operation.targetQuantity} units`}
                    status={<Badge tone={toneByStatus[operation.status]}>{statusLabel(operation.status)}</Badge>}
                  />
                ))}
              </RecordList>
            ) : <EmptyState title="No work operations" description="This company has no mock manufacturing operations." />}
          </ContentPanel>
        }
        secondary={
          <div className="specialized-stack">
            <ContentPanel
              title={selected ? selected.reference : "No operation selected"}
              description={selected ? `${selected.workOrderId} · ${selected.workCenter} · ${selected.productName}` : undefined}
              actions={selected ? <Badge tone={toneByStatus[selected.status]}>{statusLabel(selected.status)}</Badge> : undefined}
            >
              {selected ? (
                <>
                  <dl className="v2-field-list">
                    <FieldRow label="Manufacturing order" value={selected.manufacturingOrderId} />
                    <FieldRow label="Work order" value={selected.workOrderId} />
                    <FieldRow label="Work center" value={selected.workCenter} />
                    <FieldRow label="Product" value={selected.productName} />
                  </dl>

                  <div className="v2-layout__stack">
                    <ActionBar align="start" label="Production stages">
                      {stages.map((stage, index) => (
                        <Badge key={stage.id} tone={index < stageIndex || selected.status === "done" ? "success" : index === stageIndex ? toneByStatus[stage.id] : "neutral"}>{stage.label}</Badge>
                      ))}
                    </ActionBar>
                    <Metric label="Progress" value={`${progress}%`} hint={`${selected.producedQuantity}/${selected.targetQuantity} units · ${selected.rejectedQuantity} rejected · ${selected.scrap} scrap`} />
                    <ProgressTrack value={progress} label={`${selected.reference} production progress`} />
                  </div>

                  <FormGroup columns={2}>
                    <TextInput label="Produced quantity" type="number" min="0" value={produced === "" ? selected.producedQuantity : produced} onChange={(event) => setProduced(event.target.value)} />
                    <TextInput label="Rejected quantity" type="number" min="0" value={rejected === "" ? selected.rejectedQuantity : rejected} onChange={(event) => setRejected(event.target.value)} />
                    <SelectField label="Operation" value={selected.id} onValueChange={setSelectedId} options={operationsList.map((operation) => ({ value: operation.id, label: `${operation.reference} · ${operation.workOrderId}` }))} />
                  </FormGroup>
                  <TextArea label="Operator note" value={note} onChange={(event) => setNote(event.target.value)} placeholder="Record a simulated production note" />
                  {error && <p className="specialized-error" role="alert">{error}</p>}

                  <ActionBar align="start">
                    {selected.status === "assigned" && <Button loading={transition.isPending} onClick={() => transition.mutate("in_progress")}>Start operation</Button>}
                    {selected.status === "in_progress" && <Button variant="secondary" loading={transition.isPending} onClick={() => transition.mutate("paused")}>Pause</Button>}
                    {selected.status === "in_progress" && <Button loading={transition.isPending} onClick={() => transition.mutate("done")}>Complete</Button>}
                    {selected.status === "paused" && <Button loading={transition.isPending} onClick={() => transition.mutate("in_progress")}>Resume</Button>}
                    <Button variant="secondary" loading={update.isPending} onClick={() => update.mutate()}>Record quantities</Button>
                    <Button variant="ghost" disabled={selected.maintenanceRequested} loading={maintenance.isPending} onClick={() => maintenance.mutate()}>Request maintenance</Button>
                  </ActionBar>

                  {selected.maintenanceRequested && <p className="v2-hint">Maintenance has been requested in this mock workspace; no work order is created.</p>}
                  {selected.notes.length > 0 && (
                    <div className="v2-layout__stack">
                      <SectionHeader level={3} title="Operator notes" />
                      {selected.notes.map((entry, index) => <p className="v2-hint" key={`${index}-${entry}`}>{entry}</p>)}
                    </div>
                  )}
                </>
              ) : <EmptyState title="Select an operation" description="Choose a mock work operation to see its operator controls." />}
            </ContentPanel>

            <ContentPanel
              title="Materials and BOM"
              description="Kept honest: this mock provider exposes work operations only."
            >
              <EmptyState
                title="No material lines supplied"
                description="Material availability, reservations, BOM components and consumption are not simulated, so no quantities are invented."
              />
            </ContentPanel>
          </div>
        }
      />
    </SpecializedWorkspace>
  );
}
