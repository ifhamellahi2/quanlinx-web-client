import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Badge, Button, EmptyState, SelectField } from "../../components/ui/Primitives";
import { ActionBar, ContentPanel, FormGroup } from "../../components/ui/Layout";
import { parseCsv, sanitizeCsvCell } from "../csv";
import { useSpecializedContext } from "../SpecializedContext";
import type { SpecializedPageProps } from "../contracts";
import { SpecializedWorkspace } from "../components/Workspace";

const steps = ["Model", "File", "Mapping", "Validate", "Simulated import"];

export function DataImportWorkspacePage({ definition }: SpecializedPageProps) {
  const { providers, companyId, showToast, refresh } = useSpecializedContext(definition);
  const [step, setStep] = useState(0);
  const [model, setModel] = useState("res.partner");
  const [fileName, setFileName] = useState("");
  const [parsed, setParsed] = useState<ReturnType<typeof parseCsv> | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [error, setError] = useState("");

  const models = useQuery({ queryKey: ["specialized", "models"], queryFn: () => providers.models.listModels() });
  const fields = useQuery({ queryKey: ["specialized", "fields", model], queryFn: () => providers.fields.listFields(model) });
  const results = useQuery({ queryKey: ["specialized", "imports", companyId], queryFn: () => providers.specializedWorkspace.listImportResults(companyId) });

  function invalidate() { refresh(); void results.refetch(); }

  const record = useMutation({ mutationFn: () => {
    if (!parsed) return Promise.reject(new Error("No parsed file."));
    const requiredMissing = (fields.data ?? []).filter((field) => field.required && !Object.values(mapping).includes(field.name)).map((field) => field.name);
    if (requiredMissing.length) { setError(`Map required fields: ${requiredMissing.join(", ")}.`); return Promise.reject(new Error("Missing required mapping.")); }
    return providers.specializedWorkspace.recordImport({
      companyId, model, fileName,
      total: parsed.rows.length,
      imported: parsed.rows.length - parsed.errors.length,
      skipped: parsed.errors.length,
      errors: parsed.errors.length,
      warnings: 0,
    }).then(() => { showToast("Simulated import recorded", "No contact or business record was created."); setStep(4); invalidate(); })
      .catch((caught: unknown) => { setError(caught instanceof Error ? caught.message : "Import could not be recorded."); throw caught; });
  } });

  return (
    <SpecializedWorkspace
      definition={definition}
      description="Safe CSV preview, field mapping, validation and a simulated import. No records are written."
      meta={<Badge tone="warning">No records are created</Badge>}
    >
      <ContentPanel title="Import steps" description="The file is read in this browser; at most 500 rows are previewed.">
        <div className="specialized-wizard" role="list" aria-label="Import steps">
          {steps.map((label, index) => (
            <div className={`specialized-wizard-step ${index === step ? "specialized-wizard-step--active" : ""}`} key={label} role="listitem" aria-current={index === step ? "step" : undefined}>
              {index + 1}. {label}
            </div>
          ))}
        </div>
      </ContentPanel>
      {error && <p className="specialized-error" role="alert">{error}</p>}

      {step === 0 && (
        <ContentPanel title="Select a model" description="Only metadata is used; records are never written.">
          <FormGroup columns={1}>
            <SelectField label="Target model" value={model} onValueChange={(value) => { setModel(value); setParsed(null); setMapping({}); }} options={(models.data ?? []).map((item) => ({ value: item.name, label: item.label }))} />
          </FormGroup>
          <p className="v2-hint">{fields.data?.length ?? 0} fields are available for mapping.</p>
          <ActionBar align="start"><Button disabled={!model} onClick={() => setStep(1)}>Next: file</Button></ActionBar>
        </ContentPanel>
      )}

      {step === 1 && (
        <ContentPanel
          title="Choose a CSV file"
          description="The file is read in your browser. No upload occurs."
          actions={<label className="button button--primary" htmlFor="specialized-import-file">Choose CSV file</label>}
          footer={<ActionBar align="between"><Button variant="ghost" onClick={() => setStep(0)}>Back</Button>{parsed && <Badge tone="info">{fileName} · {parsed.rows.length} rows</Badge>}</ActionBar>}
        >
          <input
            id="specialized-import-file"
            type="file"
            accept=".csv,text/csv"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              setFileName(file.name);
              void file.text().then((text) => { setParsed(parseCsv(text)); setMapping({}); setError(""); setStep(2); });
              event.target.value = "";
            }}
          />
        </ContentPanel>
      )}

      {step === 2 && parsed && (
        <ContentPanel title="Map columns" description="Match CSV columns to model fields.">
          <FormGroup columns={2}>
            {parsed.headers.map((header) => (
              <SelectField
                key={header}
                label={`CSV column: ${header}`}
                value={mapping[header] ?? ""}
                onValueChange={(value) => setMapping((current) => ({ ...current, [header]: value }))}
                options={(fields.data ?? []).map((field) => ({ value: field.name, label: `${field.label}${field.required ? " *" : ""}` }))}
                placeholder="Do not import"
              />
            ))}
          </FormGroup>
          <ActionBar>
            <Button variant="ghost" onClick={() => setStep(1)}>Back</Button>
            <Button onClick={() => setStep(3)}>Next: validate</Button>
          </ActionBar>
        </ContentPanel>
      )}

      {step === 3 && parsed && (
        <ContentPanel
          title="Validation preview"
          description="Formula-like cell values are neutralized with an apostrophe."
          footer={<ActionBar><Button variant="ghost" onClick={() => setStep(2)}>Back</Button><Button loading={record.isPending} onClick={() => record.mutate()}>Record simulated import</Button></ActionBar>}
        >
          {parsed.errors.length ? parsed.errors.map((issue) => <p className="specialized-error" key={issue}>{issue}</p>) : <Badge tone="success">No structural CSV errors detected</Badge>}
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr>{parsed.headers.map((header) => <th key={header}>{mapping[header] || header}</th>)}</tr></thead>
              <tbody>
                {parsed.rows.slice(0, 5).map((row, index) => (
                  <tr key={index}>{row.map((value, cellIndex) => <td key={cellIndex}>{sanitizeCsvCell(value)}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        </ContentPanel>
      )}

      {step === 4 && (
        <ContentPanel
          title="Import history"
          description="Simulated imports are recorded for this browser only."
          footer={<Button variant="ghost" onClick={() => { setStep(0); setParsed(null); setMapping({}); setFileName(""); }}>Start another simulation</Button>}
        >
          <EmptyState title="Simulated import recorded" description="No records were created and no file was uploaded." />
          {(results.data ?? []).map((result) => (
            <div className="specialized-conversation" key={result.id}>
              <strong>{result.fileName} · {result.model}</strong>
              <span className="specialized-cell-stack"><small>{result.total} rows · {result.imported} would be imported · {result.errors} errors · {new Date(result.createdAt).toLocaleString("en-PK")}</small></span>
            </div>
          ))}
        </ContentPanel>
      )}
    </SpecializedWorkspace>
  );
}
