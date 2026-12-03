import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ADMIN_ROLES } from "../../administration/contracts";
import { Badge, Button, Checkbox, SelectField, TextInput } from "../../components/ui/Primitives";
import { ActionBar, ContentPanel, FormGroup, SplitPane } from "../../components/ui/Layout";
import { useSettingsDraft } from "../../settings/SettingsDraftContext";
import { useSpecializedContext } from "../SpecializedContext";
import type { SpecializedPageProps } from "../contracts";
import { SpecializedWorkspace } from "../components/Workspace";

export function CustomizationWorkspacePage({ definition }: SpecializedPageProps) {
  const { providers, companyId, showToast, refresh } = useSpecializedContext(definition);
  const { setDirty, guard } = useSettingsDraft();
  const [modelId, setModelId] = useState("res.partner");
  const [saved, setSaved] = useState<Awaited<ReturnType<typeof providers.specializedWorkspace.getCustomization>> | null>(null);
  const [draft, setDraft] = useState<Awaited<ReturnType<typeof providers.specializedWorkspace.getCustomization>> | null>(null);

  const models = useQuery({ queryKey: ["specialized", "models"], queryFn: () => providers.models.listModels() });
  const fields = useQuery({ queryKey: ["specialized", "fields", modelId], queryFn: () => providers.fields.listFields(modelId) });
  const config = useQuery({ queryKey: ["specialized", "customization", companyId, modelId], queryFn: () => providers.specializedWorkspace.getCustomization(companyId, modelId) });

  useEffect(() => {
    if (!config.data) return;
    const loaded = structuredClone(config.data);
    setSaved(loaded);
    setDraft(structuredClone(loaded));
    setDirty(false);
  }, [config.data, setDirty]);

  const isDirty = Boolean(saved && draft && JSON.stringify(saved) !== JSON.stringify(draft));
  useEffect(() => { setDirty(isDirty); }, [isDirty, setDirty]);

  function patch(next: Partial<NonNullable<typeof draft>>) {
    setDraft((current) => current ? { ...current, ...next } : current);
  }

  function toggle(id: string, key: "hiddenColumns" | "requiredFields" | "readOnlyFields" | "hiddenFields") {
    setDraft((current) => {
      if (!current) return current;
      const values = current[key];
      return { ...current, [key]: values.includes(id) ? values.filter((value) => value !== id) : [...values, id] };
    });
  }

  function apply(result: Awaited<ReturnType<typeof providers.specializedWorkspace.getCustomization>>) {
    const clone = structuredClone(result);
    setSaved(clone);
    setDraft(structuredClone(clone));
    setDirty(false);
    refresh();
    void config.refetch();
  }

  const save = useMutation({ mutationFn: () => {
    if (!draft) return Promise.reject(new Error("Configuration is not loaded."));
    return providers.specializedWorkspace.saveCustomization(draft).then((result) => {
      apply(result);
      showToast("Customization saved", `Mock metadata stored for ${modelId} in this browser.`);
    });
  } });
  const reset = useMutation({ mutationFn: () => providers.specializedWorkspace.resetCustomization(companyId, modelId).then((result) => {
    apply(result);
    showToast("Defaults restored", "Saved mock customization for this model was removed.");
  }) });

  const visibleFields = (fields.data ?? []).filter((field) => !draft?.hiddenColumns.includes(field.name));

  return (
    <SpecializedWorkspace
      definition={definition}
      description="Limited frontend metadata configuration preview. Changes stay in this browser and never alter engine metadata."
      meta={<Badge tone={isDirty ? "warning" : "success"}>{isDirty ? "Unsaved changes" : "Saved"}</Badge>}
      actions={<Button variant="ghost" loading={reset.isPending} onClick={() => guard(() => reset.mutate())}>Restore defaults</Button>}
    >
      <SplitPane
        label="Customization workspace"
        side="start"
        primary={
          <ContentPanel
            title="Metadata configuration"
            description="Preview only: these changes do not alter engine metadata or runtime behavior."
          >
            <FormGroup columns={1}>
              <SelectField label="Model" value={modelId} onValueChange={(value) => guard(() => { setModelId(value); setDraft(null); setSaved(null); })} options={(models.data ?? []).map((item) => ({ value: item.name, label: item.label }))} />
            </FormGroup>
            {draft ? (
              <>
                <FormGroup columns={2}>
                  <TextInput label="Menu label" value={draft.menuLabel} onChange={(event) => patch({ menuLabel: event.target.value })} />
                  <TextInput label="Saved view name" value={draft.savedViewName} onChange={(event) => patch({ savedViewName: event.target.value })} />
                </FormGroup>
                <div className="specialized-field-list">
                  {(fields.data ?? []).map((field) => (
                    <div className="specialized-field-controls" key={field.name}>
                      <div className="specialized-cell-stack">
                        <strong>{field.label}</strong>
                        <small>{field.name}</small>
                      </div>
                      <div className="specialized-field-controls__checks">
                        <Checkbox label="Hide column" checked={draft.hiddenColumns.includes(field.name)} onChange={() => toggle(field.name, "hiddenColumns")} />
                        <Checkbox label="Required" checked={draft.requiredFields.includes(field.name)} onChange={() => toggle(field.name, "requiredFields")} />
                        <Checkbox label="Read only" checked={draft.readOnlyFields.includes(field.name)} onChange={() => toggle(field.name, "readOnlyFields")} />
                        <Checkbox label="Hidden" checked={draft.hiddenFields.includes(field.name)} onChange={() => toggle(field.name, "hiddenFields")} />
                      </div>
                    </div>
                  ))}
                </div>
                <ActionBar align="start">
                  <Button loading={save.isPending} disabled={!isDirty} onClick={() => save.mutate()}>Save metadata</Button>
                  <Button variant="secondary" disabled={!isDirty} onClick={() => guard(() => { if (saved) setDraft(structuredClone(saved)); setDirty(false); })}>Discard changes</Button>
                </ActionBar>
              </>
            ) : <p className="v2-hint">Loading configuration…</p>}
          </ContentPanel>
        }
        secondary={
          <div className="specialized-stack">
            <ContentPanel title="Preview" description="A read-only summary of the current draft.">
              {draft ? (
                <>
                  <p className="v2-hint">Menu: {draft.menuLabel || "Untitled"} · View: {draft.savedViewName || "Default"}</p>
                  <div className="table-scroll">
                    <table className="data-table">
                      <thead><tr>{visibleFields.map((field) => <th key={field.name}>{field.label}</th>)}</tr></thead>
                      <tbody>
                        <tr>
                          {visibleFields.map((field) => (
                            <td key={field.name}>{draft.requiredFields.includes(field.name) ? "Required" : draft.readOnlyFields.includes(field.name) ? "Read only" : "Editable"}</td>
                          ))}
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </>
              ) : <p className="v2-hint">Loading configuration…</p>}
            </ContentPanel>

            <ContentPanel title="Form sections" description="Sections come from the stored mock metadata.">
              {draft ? draft.formSections.map((section) => (
                <div className="specialized-cell-stack" key={section.id}>
                  <strong>{section.label}</strong>
                  <small>{section.fields.join(", ")}</small>
                </div>
              )) : <p className="v2-hint">Loading sections…</p>}
              <p className="v2-hint">Preview uses roles from Administration: {ADMIN_ROLES.admin} in this demo. No conditions are evaluated here.</p>
            </ContentPanel>
          </div>
        }
      />
    </SpecializedWorkspace>
  );
}
