import { useQuery } from "@tanstack/react-query";
import * as Dialog from "@radix-ui/react-dialog";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useState } from "react";
import { useProviders, useToast } from "../app/AppProviders";
import { Badge, Button, Skeleton } from "../components/ui/Primitives";
import { useEngineProvider } from "../engine/EngineProvider";
import { useWorkspace } from "../features/workspace/WorkspaceProvider";
import { FinancePage } from "./FinanceLayout";
import {
  invoiceCustomer,
  invoiceOutstanding,
  invoiceStatusLabel,
  invoiceStatusTone,
  invoiceTotal,
  money,
  recordDate,
  textValue,
} from "./finance-utils";

export function FinanceInvoiceDetailPage() {
  const { recordId = "" } = useParams();
  const navigate = useNavigate();
  const engine = useEngineProvider();
  const providers = useProviders();
  const { showToast } = useToast();
  const { companyId } = useWorkspace();
  const [previewOpen, setPreviewOpen] = useState(false);
  const { data: user } = useQuery({ queryKey: ["current-user"], queryFn: () => providers.users.getCurrentUser() });
  const invoice = useQuery({
    queryKey: ["finance", "invoice", companyId, recordId, user?.role],
    queryFn: () => engine.get("account.move", recordId, companyId, user?.role),
    enabled: Boolean(user && recordId),
  });

  if (invoice.isPending) {
    return (
      <FinancePage title="Invoice" description="Loading the mock customer invoice.">
        <div className="fin-loading" aria-label="Loading invoice">
          <div className="fin-loading__row"><Skeleton /><Skeleton /><Skeleton /></div>
          <Skeleton className="fin-loading__table" />
        </div>
      </FinancePage>
    );
  }

  if (invoice.isError || !invoice.data) {
    return (
      <FinancePage title="Invoice not found" description="This mock invoice could not be opened.">
        <div className="fin-state" role="alert">
          <strong>Invoice unavailable</strong>
          <span>{invoice.error instanceof Error ? invoice.error.message : "The record does not exist for this company."}</span>
          <Button variant="secondary" onClick={() => navigate("/finance/invoices")}>Back to invoices</Button>
        </div>
      </FinancePage>
    );
  }

  const record = invoice.data;
  const total = invoiceTotal(record);
  const outstanding = invoiceOutstanding(record);
  const paid = Math.max(0, total - outstanding);
  const status = textValue(record.values.status);
  const customer = invoiceCustomer(record);

  return (
    <FinancePage
      title={textValue(record.values.name)}
      description={`Customer invoice for ${customer} · read-only mock record`}
      actions={
        <>
          <Button variant="secondary" onClick={() => setPreviewOpen(true)}>Preview document</Button>
          <Button
            onClick={() => showToast("Mock payment recorded", "No accounting entry, settlement or external payment was created.")}
            disabled={outstanding === 0}
          >
            Record payment
          </Button>
        </>
      }
    >
      <div className="fin-detail">
        <div className="fin-stack">
          <section className="fin-detail__hero" aria-label="Invoice header">
            <div>
              <Badge tone={invoiceStatusTone(status)}>{invoiceStatusLabel(status)}</Badge>
              <h2>Customer invoice</h2>
              <p>{customer} · {textValue(record.values.reference) || "No customer reference"}</p>
            </div>
            <div className="fin-detail__hero-actions">
              <Link className="button button--secondary" to="/finance/invoices">Back to invoices</Link>
            </div>
          </section>

          <section className="fin-panel" aria-label="Invoice facts">
            <div className="fin-facts">
              <div className="fin-fact"><span>Customer</span><strong>{customer}</strong></div>
              <div className="fin-fact"><span>Invoice date</span><strong>{recordDate(record.values.invoice_date)}</strong></div>
              <div className="fin-fact"><span>Due date</span><strong>{recordDate(record.values.due_date)}</strong></div>
              <div className="fin-fact"><span>Reference</span><strong>{textValue(record.values.reference) || "—"}</strong></div>
            </div>
            <div className="fin-amounts fin-amounts--ruled">
              <div className="fin-amount"><span>Invoice total</span><strong>{money(total)}</strong></div>
              <div className="fin-amount"><span>Outstanding</span><strong>{money(outstanding)}</strong></div>
              <div className="fin-amount"><span>Paid</span><strong>{money(paid)}</strong></div>
            </div>
            <p className="fin-panel__note">Amounts are the mock record values. Currency is PKR for every seeded invoice.</p>
          </section>

          <section className="fin-panel" aria-label="Invoice lines">
            <div className="fin-panel__head">
              <div><h2>Line items</h2><p>This record keeps totals only</p></div>
            </div>
            <div className="fin-empty">
              <h3>No line items on this invoice</h3>
              <p>
                Product, quantity, discount and tax lines are not part of this record. The preview shows the
                recorded totals only.
              </p>
              <Link className="fin-panel__link" to="/finance/invoices/new">Create a new invoice</Link>
            </div>
          </section>
        </div>

        <div className="fin-stack">
          <section className="fin-panel" aria-label="Related records">
            <div className="fin-panel__head"><div><h2>Related records</h2><p>Links drawn from the mock dataset</p></div></div>
            <div className="fin-list">
              <div className="fin-list__row">
                <span className="fin-list__copy"><strong>Customer</strong><span>{customer}</span></span>
                <Link className="fin-row-action" to="/data/res.partner">Open</Link>
              </div>
              <div className="fin-list__row">
                <span className="fin-list__copy"><strong>Payments</strong><span>No payment records are linked</span></span>
                <span className="fin-list__value"><strong>{money(paid)}</strong><span className="fin-sub">Applied</span></span>
              </div>
              <div className="fin-list__row">
                <span className="fin-list__copy"><strong>Source sale order</strong><span>No linked sales order in this mock record</span></span>
                <Link className="fin-row-action" to="/data/sale.order">Sales</Link>
              </div>
            </div>
          </section>

          <section className="fin-panel" aria-label="Document">
            <div className="fin-panel__head"><div><h2>Document</h2><p>Read-only printable preview</p></div></div>
            <div className="fin-panel__body">
              <p className="fin-copy">
                Preview the invoice as a document with the customer, dates and record totals. Workflow actions
                remain simulated and never post to a ledger.
              </p>
              <div className="fin-form-actions fin-form-actions--start">
                <Button variant="secondary" onClick={() => setPreviewOpen(true)}>Open preview</Button>
              </div>
            </div>
          </section>
        </div>
      </div>

      <Dialog.Root open={previewOpen} onOpenChange={setPreviewOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="dialog-overlay" />
          <Dialog.Content className="dialog-content fin-dialog">
            <Dialog.Title className="dialog-title">Invoice preview</Dialog.Title>
            <Dialog.Description className="dialog-description">
              {textValue(record.values.name)} · demonstration document, not an accounting posting
            </Dialog.Description>
            <div className="fin-doc">
              <div className="fin-doc__top">
                <div className="fin-doc__brand">QuanLinx<span>Demonstration workspace</span></div>
                <div className="fin-doc__title"><strong>Customer invoice</strong><span>{textValue(record.values.name)}</span></div>
              </div>
              <div className="fin-doc__parties">
                <div><span>Billed to</span><strong>{customer}</strong></div>
                <div><span>Invoice date / due</span><strong>{recordDate(record.values.invoice_date)} · {recordDate(record.values.due_date)}</strong></div>
              </div>
              <table className="fin-doc__table">
                <thead><tr><th>Description</th><th className="is-numeric">Amount</th></tr></thead>
                <tbody>
                  <tr><td>Recorded invoice total (line detail unavailable)</td><td className="is-numeric">{money(total)}</td></tr>
                </tbody>
              </table>
              <div className="fin-doc__total"><span>Outstanding</span><strong>{money(outstanding)}</strong></div>
            </div>
            <div className="transaction-dialog__actions">
              <Dialog.Close asChild><Button variant="secondary">Close preview</Button></Dialog.Close>
              <Button onClick={() => showToast("Mock document ready", "No file was generated or downloaded.")}>Export mock PDF</Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </FinancePage>
  );
}
