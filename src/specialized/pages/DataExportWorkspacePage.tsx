import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ADMIN_ROLES } from "../../administration/contracts";
import { Badge, Button, Checkbox, EmptyState, SelectField, Surface } from "../../components/ui/Primitives";
import { useEngineProvider } from "../../engine/EngineProvider";
import { sanitizeCsvCell, toSafeCsv } from "../csv";
import { SpecializedPageFrame, useSpecializedContext } from "../SpecializedContext";
import type { SpecializedPageProps } from "../contracts";

export function DataExportWorkspacePage({ definition }: SpecializedPageProps) {
  const { companyId, showToast } = useSpecializedContext(definition);
  const engine = useEngineProvider();
  const [model, setModel] = useState("res.partner");
  const [selected, setSelected] = useState<string[]>(["name", "email", "phone"]);
  const [filter, setFilter] = useState("");
  const [preview, setPreview] = useState<string[][]>([]);

  const models = useQuery({ queryKey: ["specialized", "engine-models", companyId], queryFn: () => engine.listModels(undefined, companyId, ADMIN_ROLES.admin) });
  const fields = useQuery({
    queryKey: ["specialized", "engine-fields", model, companyId],
    queryFn: async () => (await engine.getModel(model, companyId, ADMIN_ROLES.admin)).fields,
  });
  const records = useQuery({
    queryKey: ["specialized", "export-records", model, companyId],
    queryFn: () => engine.list(model, { page: 1, pageSize: 200, companyId, role: ADMIN_ROLES.admin }),
  });

  function buildPreview() {
    const rows = (records.data?.records ?? [])
      .map((record) => selected.map((field) => record.values[field]))
      .filter((row) => !filter || row.some((value) => String(value ?? "").toLowerCase().includes(filter.toLowerCase())));
    setPreview(rows.slice(0, 10).map((row) => row.map((value) => String(value ?? ""))));
    return rows;
  }

  function download() {
    const rows = (records.data?.records ?? [])
      .map((record) => selected.map((field) => record.values[field]))
      .filter((row) => !filter || row.some((value) => String(value ?? "").toLowerCase().includes(filter.toLowerCase())));
    if (!selected.length) { showToast("Select at least one field"); return; }
    const csv = toSafeCsv(selected, rows);
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${model}-safe-export.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast("Formula-safe CSV generated", `${rows.length} mock row${rows.length === 1 ? "" : "s"} · no backend export`);
  }

  return (
    <SpecializedPageFrame definition={definition} actions={<Badge tone="success">Formula-safe CSV</Badge>}>
      <div className="specialized-grid">
        <Surface>
          <h2 className="specialized-section-title">Export setup</h2>
          <SelectField label="Model" value={model} onValueChange={(value) => { setModel(value); setSelected([]); setPreview([]); }} options={(models.data ?? []).map((item) => ({ value: item.id, label: item.label }))} />
          <h3 className="specialized-section-title">Fields</h3>
          <div className="specialized-field-list">
            {(fields.data ?? []).map((field) => (
              <label className="specialized-field-row" key={field.name}>
                <Checkbox
                  label={field.label}
                  checked={selected.includes(field.name)}
                  onChange={(checked) => setSelected((current) => checked ? [...current, field.name] : current.filter((name) => name !== field.name))}
                />
              </label>
            ))}
          </div>
          <Button variant="secondary" onClick={() => setSelected((fields.data ?? []).map((field) => field.name))}>Select all fields</Button>
        </Surface>

        <div className="specialized-stack">
          <Surface>
            <h2 className="specialized-section-title">Preview</h2>
            <p className="specialized-subtle">Preview and download use the same formula-safe serializer. Values beginning with =, +, -, @ or whitespace are escaped.</p>
            <div className="table-scroll">
              <table className="data-table">
                <thead><tr>{selected.map((field) => <th key={field}>{field}</th>)}</tr></thead>
                <tbody>
                  {preview.length ? preview.map((row, index) => (
                    <tr key={index}>{row.map((value, cellIndex) => <td key={cellIndex}>{sanitizeCsvCell(value)}</td>)}</tr>
                  )) : <tr><td colSpan={Math.max(1, selected.length)}>Select fields and generate a preview.</td></tr>}
                </tbody>
              </table>
            </div>
            <div className="specialized-actions">
              <Button variant="secondary" disabled={!selected.length} onClick={buildPreview}>Generate preview</Button>
              <Button disabled={!selected.length} onClick={download}>Download safe CSV</Button>
            </div>
          </Surface>
          <Surface>
            <h2 className="specialized-section-title">Filter preview</h2>
            <div className="specialized-field-list">
              <div className="field"><label className="field__label" htmlFor="specialized-export-filter">Contains</label><input id="specialized-export-filter" className="input" value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Filter mock records" /></div>
            </div>
            {(records.data?.records ?? []).length ? <Badge tone="info">{(records.data?.records ?? []).length} company records available</Badge> : <EmptyState title="No records" description="This company has no records for the selected model." />}
          </Surface>
        </div>
      </div>
    </SpecializedPageFrame>
  );
}
