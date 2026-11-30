import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Badge, Button, EmptyState, SelectField, Surface } from "../../components/ui/Primitives";
import { parseCsv, sanitizeCsvCell } from "../csv";
import { SpecializedPageFrame, useSpecializedContext } from "../SpecializedContext";
import type { SpecializedPageProps } from "../contracts";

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
    <SpecializedPageFrame definition={definition} actions={<Badge tone="warning">No records are created</Badge>}>
      <Surface>
        <div className="specialized-wizard">
          {steps.map((label, index) => <div className={`specialized-wizard-step ${index === step ? "specialized-wizard-step--active" : ""}`} key={label}>{index + 1}. {label}</div>)}
        </div>
      </Surface>
      {error && <p className="specialized-error" role="alert">{error}</p>}
      <div className="specialized-grid specialized-grid--single">
        {step === 0 && (
          <Surface>
            <h2 className="specialized-section-title">Select a model</h2>
            <SelectField label="Target model" value={model} onValueChange={(value) => { setModel(value); setParsed(null); setMapping({}); }} options={(models.data ?? []).map((item) => ({ value: item.name, label: item.label }))} />
            <p className="specialized-subtle">{fields.data?.length ?? 0} fields are available for mapping. Only metadata is used; records are never written.</p>
            <Button disabled={!model} onClick={() => setStep(1)}>Next: file</Button>
          </Surface>
        )}
        {step === 1 && (
          <Surface>
            <h2 className="specialized-section-title">Choose a CSV file</h2>
            <p className="specialized-subtle">The file is read in your browser. At most 500 rows are previewed and no upload occurs.</p>
            <label className="button button--primary" htmlFor="specialized-import-file">Choose CSV file</label>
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
            {parsed && <Badge tone="info">{fileName} · {parsed.rows.length} rows</Badge>}
            <Button variant="ghost" onClick={() => setStep(0)}>Back</Button>
          </Surface>
        )}
        {step === 2 && parsed && (
          <Surface>
            <h2 className="specialized-section-title">Map columns</h2>
            <div className="specialized-field-list">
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
            </div>
            <div className="specialized-actions">
              <Button variant="ghost" onClick={() => setStep(1)}>Back</Button>
              <Button onClick={() => setStep(3)}>Next: validate</Button>
            </div>
          </Surface>
        )}
        {step === 3 && parsed && (
          <Surface>
            <h2 className="specialized-section-title">Validation preview</h2>
            {parsed.errors.length ? parsed.errors.map((issue) => <p className="specialized-error" key={issue}>{issue}</p>) : <Badge tone="success">No structural CSV errors detected</Badge>}
            <p className="specialized-subtle">Formula-like cell values are neutralized with an apostrophe in this preview to keep exports safe.</p>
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
            <div className="specialized-actions">
              <Button variant="ghost" onClick={() => setStep(2)}>Back</Button>
              <Button loading={record.isPending} onClick={() => record.mutate()}>Record simulated import</Button>
            </div>
          </Surface>
        )}
        {step === 4 && (
          <Surface>
            <h2 className="specialized-section-title">Import history</h2>
            <EmptyState title="Simulated import recorded" description="No records were created and no file was uploaded." />
            {(results.data ?? []).map((result) => (
              <div className="specialized-conversation" key={result.id}>
                <strong>{result.fileName} · {result.model}</strong>
                <span className="specialized-subtle">{result.total} rows · {result.imported} would be imported · {result.errors} errors · {new Date(result.createdAt).toLocaleString("en-PK")}</span>
              </div>
            ))}
            <Button variant="ghost" onClick={() => { setStep(0); setParsed(null); setMapping({}); setFileName(""); }}>Start another simulation</Button>
          </Surface>
        )}
      </div>
    </SpecializedPageFrame>
  );
}
