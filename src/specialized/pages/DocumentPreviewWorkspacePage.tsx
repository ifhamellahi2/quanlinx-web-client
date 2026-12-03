import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ADMIN_ROLES } from "../../administration/contracts";
import { Badge, Button, EmptyState, SelectField } from "../../components/ui/Primitives";
import { ActionBar, ContentPanel, SplitPane } from "../../components/ui/Layout";
import { useEngineProvider } from "../../engine/EngineProvider";
import { settingsProvider } from "../../settings/provider";
import { useSpecializedContext } from "../SpecializedContext";
import type { SpecializedPageProps } from "../contracts";
import { SpecializedWorkspace } from "../components/Workspace";

type PreviewKind = "quotation" | "invoice" | "delivery" | "receipt" | "report";

interface BusinessDocument {
  id: string;
  kind: PreviewKind;
  reference: string;
  party: string;
  date: string;
  amount: number;
  details: string[];
}

const text = (value: unknown) => String(value ?? "");
const amount = (value: unknown) => Number(value ?? 0);

export function DocumentPreviewWorkspacePage({ definition }: SpecializedPageProps) {
  const { companyId, userId, showToast } = useSpecializedContext(definition);
  const engine = useEngineProvider();
  const [kind, setKind] = useState<PreviewKind>("quotation");
  const [documentId, setDocumentId] = useState("");

  const settings = useQuery({ queryKey: ["specialized", "document-settings", companyId, userId], queryFn: () => settingsProvider.getValues({ companyId, userId }) });
  const documents = useQuery({
    queryKey: ["specialized", "business-documents", companyId, kind],
    queryFn: async (): Promise<BusinessDocument[]> => {
      const context = { page: 1, pageSize: 200, companyId, role: ADMIN_ROLES.admin };
      if (kind === "quotation" || kind === "delivery") {
        const result = await engine.list("sale.order", context);
        return result.records.map((record) => ({
          id: String(record.id), kind, reference: text(record.values.name),
          party: text((record.values.customer as { name?: string } | undefined)?.name ?? record.values.customer),
          date: text(record.values.order_date), amount: amount(record.values.amount_total),
          details: [`Status: ${text(record.values.status)}`, `Delivery window: ${text(record.values.delivery_window)}`],
        }));
      }
      if (kind === "invoice" || kind === "receipt") {
        const result = await engine.list("account.move", context);
        return result.records.map((record) => ({
          id: String(record.id), kind, reference: text(record.values.name),
          party: text((record.values.customer as { name?: string } | undefined)?.name ?? record.values.customer),
          date: text(record.values.invoice_date), amount: amount(record.values.amount_total),
          details: [`Status: ${text(record.values.status)}`, `Residual: PKR ${amount(record.values.amount_residual).toLocaleString("en-PK")}`],
        }));
      }
      const result = await engine.list("mrp.production", context);
      return result.records.map((record) => ({
        id: String(record.id), kind, reference: text(record.values.name),
        party: text(record.values.work_center), date: text(record.values.planned_start), amount: amount(record.values.estimated_cost),
        details: [`Quantity: ${amount(record.values.quantity)}`, `Progress: ${amount(record.values.progress)}%`],
      }));
    },
  });
  const list = documents.data ?? [];
  const selected = list.find((document) => document.id === documentId) ?? list[0];
  const companyName = text(settings.data?.["general.organization.name"] ?? "Mehran Trading Demo");
  const address = text(settings.data?.["general.organization.address"] ?? "Karachi");
  const header = text(settings.data?.["general.documents.header"] ?? "Thank you for your business.");
  const footer = text(settings.data?.["general.documents.footer"] ?? "QuanLinx demo — not a tax invoice");
  const currency = text(settings.data?.["accounting.currency.primary"] ?? "PKR");

  function download() {
    if (!selected) return;
    const content = [
      companyName, address, `${kind.toUpperCase()} ${selected.reference}`, `Party: ${selected.party}`,
      `Date: ${selected.date}`, `Amount: ${currency} ${selected.amount.toLocaleString("en-PK")}`,
      ...selected.details, header, footer,
    ].join("\n");
    const url = URL.createObjectURL(new Blob([content], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${selected.reference}-preview.txt`;
    link.click();
    URL.revokeObjectURL(url);
    showToast("Simulated preview downloaded", "This is illustrative text, not an authoritative document.");
  }

  return (
    <SpecializedWorkspace
      definition={definition}
      description="Print-friendly previews of mock sales, purchase, delivery, receipt and production records."
      meta={<Badge tone="warning">Illustrative — not a tax invoice</Badge>}
    >
      <SplitPane
        label="Document preview workspace"
        side="start"
        primary={
          <ContentPanel
            title="Document selection"
            description="Content comes from mock records and Settings Center for the active company."
            footer={
              <ActionBar align="start">
                <Button variant="secondary" onClick={() => window.print()}>Print preview</Button>
                <Button variant="secondary" disabled={!selected} onClick={download}>Download mock copy</Button>
              </ActionBar>
            }
          >
            <SelectField label="Preview type" value={kind} onValueChange={(value) => { setKind(value as PreviewKind); setDocumentId(""); }} options={[
              { value: "quotation", label: "Quotation" },
              { value: "invoice", label: "Invoice" },
              { value: "delivery", label: "Delivery order" },
              { value: "receipt", label: "Receipt" },
              { value: "report", label: "Production report" },
            ]} />
            <SelectField label="Record" value={selected?.id ?? ""} onValueChange={setDocumentId} options={list.map((document) => ({ value: document.id, label: `${document.reference} — ${document.party}` }))} placeholder="Select a mock record" disabled={!list.length} />
            <p className="v2-hint">Header, footer, company details and currency come from Settings Center. Printing uses the browser print dialog; nothing is emailed or stored.</p>
          </ContentPanel>
        }
        secondary={
          <ContentPanel title="Preview" description="Illustrative layout only — no accounting or inventory effect." flush>
            {selected ? (
              <div className="specialized-preview" aria-label={`${kind} preview`}>
                <div className="specialized-preview-header">
                  <div><h1>{companyName}</h1><p>{address}</p></div>
                  <div><h2>{kind.toUpperCase()}</h2><p>{selected.reference}</p></div>
                </div>
                <div className="table-scroll">
                  <table className="specialized-preview-table">
                    <thead><tr><th>Description</th><th>Reference</th><th>Amount</th></tr></thead>
                    <tbody>
                      <tr><td>{kind} summary</td><td>{selected.reference}</td><td>{currency} {selected.amount.toLocaleString("en-PK")}</td></tr>
                    </tbody>
                  </table>
                </div>
                <dl className="specialized-preview-facts">
                  <div><dt>Party</dt><dd>{selected.party}</dd></div>
                  <div><dt>Date</dt><dd>{selected.date}</dd></div>
                  {selected.details.map((detail) => <div key={detail}><dt>Detail</dt><dd>{detail}</dd></div>)}
                </dl>
                <div className="specialized-preview-total"><div>Total: {currency} {selected.amount.toLocaleString("en-PK")}</div></div>
                <p>{header}</p>
                <div className="specialized-preview-footer"><span>{footer}</span><span>Simulated document — no accounting or inventory effect</span></div>
              </div>
            ) : <EmptyState title="No records available" description="This company has no mock records for the selected preview type." />}
          </ContentPanel>
        }
      />
    </SpecializedWorkspace>
  );
}
