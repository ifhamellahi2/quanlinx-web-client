import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ADMIN_ROLES } from "../../administration/contracts";
import { Badge, Button, Checkbox, SelectField, Surface, TextInput } from "../../components/ui/Primitives";
import { useSettingsDraft } from "../../settings/SettingsDraftContext";
import { SpecializedPageFrame, useSpecializedContext } from "../SpecializedContext";
import type { SpecializedPageProps } from "../contracts";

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

  const save = useMutation({ mutationFn: () => {
    if (!draft) return Promise.reject(new Error("Configuration is not loaded."));
    return providers.specializedWorkspace.saveCustomization(draft).then((result) => {
      const clone = structuredClone(result);
      setSaved(clone);
      setDraft(structuredClone(clone));
      setDirty(false);
      refresh();
      void config.refetch();
      showToast("Customization saved", `Mock metadata stored for ${modelId} in this browser.`);
    });
  } });
  const reset = useMutation({ mutationFn: () => providers.specializedWorkspace.resetCustomization(companyId, modelId).then((result) => {
    const clone = structuredClone(result);
    setSaved(clone);
    setDraft(structuredClone(clone));
    setDirty(false);
    refresh();
    void config.refetch();
    showToast("Defaults restored", "Saved mock customization for this model was removed.");
  }) });

  return (
    <SpecializedPageFrame definition={definition} actions={<Badge tone={isDirty ? "warning" : "success"}>{isDirty ? "Unsaved changes" : "Saved"}</Badge>}>
      <div className="specialized-grid">
        <Surface>
          <div className="specialized-toolbar">
            <div>
              <h2 className="specialized-section-title">Metadata configuration</h2>
              <p className="specialized-subtle">Preview only: these changes do not alter engine metadata or runtime behavior.</p>
            </div>
            <Button variant="ghost" loading={reset.isPending} onClick={() => guard(() => reset.mutate())}>Restore defaults</Button>
          </div>
          <SelectField label="Model" value={modelId} onValueChange={(value) => guard(() => { setModelId(value); setDraft(null); setSaved(null); })} options={(models.data ?? []).map((item) => ({ value: item.name, label: item.label }))} />
          {draft && (
            <>
              <div className="specialized-field-list">
                <TextInput label="Menu label" value={draft.menuLabel} onChange={(event) => patch({ menuLabel: event.target.value })} />
                <TextInput label="Saved view name" value={draft.savedViewName} onChange={(event) => patch({ savedViewName: event.target.value })} />
              </div>
              <h3 className="specialized-section-title">Field controls</h3>
              <div className="table-scroll">
                <table className="data-table">
                  <thead><tr><th>Field</th><th>Hidden column</th><th>Required</th><th>Read only</th><th>Hidden</th></tr></thead>
                  <tbody>
                    {(fields.data ?? []).map((field) => (
                      <tr key={field.name}>
                        <td>{field.label} <small>{field.name}</small></td>
                        <td><Checkbox label="Hide column" checked={draft.hiddenColumns.includes(field.name)} onChange={() => toggle(field.name, "hiddenColumns")} /></td>
                        <td><Checkbox label="Required" checked={draft.requiredFields.includes(field.name)} onChange={() => toggle(field.name, "requiredFields")} /></td>
                        <td><Checkbox label="Read only" checked={draft.readOnlyFields.includes(field.name)} onChange={() => toggle(field.name, "readOnlyFields")} /></td>
                        <td><Checkbox label="Hidden" checked={draft.hiddenFields.includes(field.name)} onChange={() => toggle(field.name, "hiddenFields")} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="specialized-actions">
                <Button loading={save.isPending} disabled={!isDirty} onClick={() => save.mutate()}>Save metadata</Button>
                <Button variant="secondary" disabled={!isDirty} onClick={() => guard(() => { if (saved) setDraft(structuredClone(saved)); setDirty(false); })}>Discard changes</Button>
              </div>
            </>
          )}
        </Surface>

        <Surface>
          <h2 className="specialized-section-title">Preview</h2>
          {draft ? (
            <>
              <p className="specialized-subtle">Menu: {draft.menuLabel || "Untitled"} · View: {draft.savedViewName || "Default"}</p>
              <div className="table-scroll">
                <table className="data-table">
                  <thead><tr>{(fields.data ?? []).filter((field) => !draft.hiddenColumns.includes(field.name)).map((field) => <th key={field.name}>{field.label}</th>)}</tr></thead>
                  <tbody><tr>{(fields.data ?? []).filter((field) => !draft.hiddenColumns.includes(field.name)).map((field) => <td key={field.name}>{draft.requiredFields.includes(field.name) ? "Required" : draft.readOnlyFields.includes(field.name) ? "Read only" : "Editable"}</td>)}</tr></tbody>
                </table>
              </div>
              <h3 className="specialized-section-title">Form sections</h3>
              {draft.formSections.map((section) => <p className="specialized-message" key={section.id}><strong>{section.label}</strong><br />{section.fields.join(", ")}</p>)}
            </>
          ) : <p className="specialized-subtle">Loading configuration…</p>}
          <p className="specialized-subtle">Preview uses roles from Administration: {ADMIN_ROLES.admin} in this demo. No conditions are evaluated here.</p>
        </Surface>
      </div>
    </SpecializedPageFrame>
  );
}
