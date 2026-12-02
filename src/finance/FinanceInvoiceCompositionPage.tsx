import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Dialog from "@radix-ui/react-dialog";
import { Link, useNavigate } from "react-router-dom";
import { useProviders, useToast } from "../app/AppProviders";
import { Button } from "../components/ui/Primitives";
import { useEngineProvider } from "../engine/EngineProvider";
import { useWorkspace } from "../features/workspace/WorkspaceProvider";
import { FinancePage } from "./FinanceLayout";
import { money } from "./finance-utils";

interface DraftLine {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  tax: number;
}

const today = new Date().toISOString().slice(0, 10);
const dueDefault = new Date(Date.now() + 21 * 86_400_000).toISOString().slice(0, 10);

function lineAmounts(line: DraftLine) {
  const subtotal = line.quantity * line.unitPrice;
  const discount = subtotal * (line.discount / 100);
  const taxable = subtotal - discount;
  const tax = taxable * (line.tax / 100);
  return { subtotal, discount, tax, total: taxable + tax };
}

export function FinanceInvoiceCompositionPage() {
  const navigate = useNavigate();
  const engine = useEngineProvider();
  const providers = useProviders();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const { companyId } = useWorkspace();
  const [customerId, setCustomerId] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(today);
  const [dueDate, setDueDate] = useState(dueDefault);
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [error, setError] = useState("");
  const [lines, setLines] = useState<DraftLine[]>([
    { id: "line-1", description: "", quantity: 1, unitPrice: 0, discount: 0, tax: 0 },
  ]);

  const { data: user } = useQuery({ queryKey: ["current-user"], queryFn: () => providers.users.getCurrentUser() });
  const customers = useQuery({
    queryKey: ["finance", "customers", companyId],
    queryFn: () => engine.relationOptions("account.move", "customer", companyId),
  });

  const totals = useMemo(() => lines.reduce((sum, line) => {
    const amounts = lineAmounts(line);
    return {
      subtotal: sum.subtotal + amounts.subtotal,
      discount: sum.discount + amounts.discount,
      tax: sum.tax + amounts.tax,
      total: sum.total + amounts.total,
    };
  }, { subtotal: 0, discount: 0, tax: 0, total: 0 }), [lines]);

  function updateLine(id: string, patch: Partial<DraftLine>) {
    setLines((current) => current.map((line) => line.id === id ? { ...line, ...patch } : line));
  }
  function addLine() {
    setLines((current) => [...current, { id: `line-${Date.now()}`, description: "", quantity: 1, unitPrice: 0, discount: 0, tax: 0 }]);
  }
  function removeLine(id: string) {
    setLines((current) => current.length === 1 ? current : current.filter((line) => line.id !== id));
  }

  const save = useMutation({
    mutationFn: async () => {
      setError("");
      if (!customerId) throw new Error("Choose a customer before saving the draft.");
      const result = await engine.create("account.move", {
        customer: customerId,
        invoice_date: invoiceDate,
        due_date: dueDate,
        reference,
        status: "draft",
        amount_total: totals.total,
        amount_residual: totals.total,
      }, companyId, user?.role);
      if (result.errors?.length) throw new Error(result.errors.map((issue) => issue.message).join(" "));
      return result;
    },
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: ["finance"] });
      showToast("Draft invoice saved", "Mock record created; no posting, tax or payment was processed.");
      if (result.record) navigate(`/finance/invoices/${encodeURIComponent(result.record.id)}`);
      else navigate("/finance/invoices");
    },
    onError: (caught: unknown) => setError(caught instanceof Error ? caught.message : "The draft could not be saved."),
  });

  const selectedCustomer = customers.data?.find((customer) => String(customer.id) === customerId)?.label ?? "No customer selected";

  return (
    <FinancePage
      title="New customer invoice"
      description="Compose a customer invoice from demo data. Preview totals only; nothing is posted."
      actions={
        <>
          <Button variant="secondary" onClick={() => navigate("/finance/invoices")}>Discard</Button>
          <Button variant="secondary" onClick={() => setPreviewOpen(true)}>Preview</Button>
          <Button loading={save.isPending} onClick={() => save.mutate()}>Save draft</Button>
        </>
      }
    >
      <p className="fin-notice">
        Discounts, tax, and line amounts are presentation-only: they appear in the preview but are not saved
        on the record.
      </p>

      <div className="fin-compose">
        <div className="fin-stack">
          <section className="fin-panel" aria-label="Invoice header">
            <div className="fin-panel__head"><div><h2>Invoice details</h2><p>Customer and dated terms</p></div></div>
            <div className="fin-panel__body">
              <div className="fin-form-grid">
                <label className="fin-field fin-field--wide">
                  <span>Customer</span>
                  <select value={customerId} onChange={(event) => setCustomerId(event.target.value)} required>
                    <option value="">Select a customer</option>
                    {(customers.data ?? []).map((customer) => (
                      <option key={String(customer.id)} value={String(customer.id)}>{customer.label}</option>
                    ))}
                  </select>
                </label>
                <label className="fin-field">
                  <span>Invoice date</span>
                  <input type="date" value={invoiceDate} onChange={(event) => setInvoiceDate(event.target.value)} />
                </label>
                <label className="fin-field">
                  <span>Due date</span>
                  <input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
                </label>
                <label className="fin-field fin-field--wide">
                  <span>Customer reference</span>
                  <input value={reference} onChange={(event) => setReference(event.target.value)} placeholder="Optional purchase order or reference" />
                </label>
              </div>
            </div>
          </section>

          <section className="fin-panel" aria-label="Invoice lines">
            <div className="fin-panel__head">
              <div><h2>Line items</h2><p>Presentation example, not stored on the mock record</p></div>
              <Button variant="secondary" onClick={addLine}>Add line</Button>
            </div>
            <div className="fin-panel__body">
              <table className="fin-lines">
                <thead>
                  <tr>
                    <th>Product / description</th>
                    <th className="is-numeric">Qty</th>
                    <th className="is-numeric">Unit price</th>
                    <th className="is-numeric">Disc. %</th>
                    <th className="is-numeric">Tax %</th>
                    <th className="is-numeric">Line amount</th>
                    <th><span className="sr-only">Remove</span></th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((line) => (
                    <tr key={line.id}>
                      <td data-label="Description">
                        <input
                          aria-label="Line description"
                          value={line.description}
                          onChange={(event) => updateLine(line.id, { description: event.target.value })}
                          placeholder="Product or service description"
                        />
                      </td>
                      <td data-label="Quantity" className="is-numeric">
                        <input aria-label="Quantity" type="number" min="0" step="1" value={line.quantity} onChange={(event) => updateLine(line.id, { quantity: Number(event.target.value) })} />
                      </td>
                      <td data-label="Unit price" className="is-numeric">
                        <input aria-label="Unit price" type="number" min="0" step="1" value={line.unitPrice} onChange={(event) => updateLine(line.id, { unitPrice: Number(event.target.value) })} />
                      </td>
                      <td data-label="Discount %" className="is-numeric">
                        <input aria-label="Discount percent" type="number" min="0" max="100" step="1" value={line.discount} onChange={(event) => updateLine(line.id, { discount: Number(event.target.value) })} />
                      </td>
                      <td data-label="Tax %" className="is-numeric">
                        <input aria-label="Tax percent" type="number" min="0" max="100" step="1" value={line.tax} onChange={(event) => updateLine(line.id, { tax: Number(event.target.value) })} />
                      </td>
                      <td data-label="Line amount" className="is-numeric fin-lines__amount">{money(lineAmounts(line).total)}</td>
                      <td>
                        <button
                          className="fin-lines__remove"
                          type="button"
                          aria-label={`Remove ${line.description || "line"}`}
                          onClick={() => removeLine(line.id)}
                          disabled={lines.length === 1}
                        >
                          ×
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="fin-panel" aria-label="Notes">
            <div className="fin-panel__head"><div><h2>Notes</h2><p>Internal demonstration note</p></div></div>
            <div className="fin-panel__body">
              <label className="fin-field">
                <span>Notes</span>
                <textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Payment terms, delivery note or internal context" />
              </label>
            </div>
          </section>
        </div>

        <div className="fin-stack">
          <section className="fin-panel" aria-label="Invoice totals">
            <div className="fin-panel__head"><div><h2>Summary</h2><p>PKR · preview totals</p></div></div>
            <div className="fin-panel__body">
              <div className="fin-totals">
                <div><span>Subtotal</span><strong>{money(totals.subtotal)}</strong></div>
                <div><span>Discount</span><strong>− {money(totals.discount)}</strong></div>
                <div><span>Tax</span><strong>{money(totals.tax)}</strong></div>
                <div className="fin-totals__grand"><span>Total</span><strong>{money(totals.total)}</strong></div>
                <div><span>Outstanding</span><strong>{money(totals.total)}</strong></div>
              </div>
              <p className="fin-copy">
                Only the total and outstanding amount are saved. Tax is not calculated or posted.
              </p>
            </div>
          </section>

          <section className="fin-panel" aria-label="Invoice setup">
            <div className="fin-panel__head"><div><h2>Draft settings</h2><p>Record status and currency</p></div></div>
            <div className="fin-list">
              <div className="fin-list__row">
                <span className="fin-list__copy"><strong>Status</strong><span>Created as a draft</span></span>
                <span className="fin-list__value"><strong>Draft</strong></span>
              </div>
              <div className="fin-list__row">
                <span className="fin-list__copy"><strong>Currency</strong><span>Single demonstration currency</span></span>
                <span className="fin-list__value"><strong>PKR</strong></span>
              </div>
              <div className="fin-list__row">
                <span className="fin-list__copy"><strong>Customer</strong><span>{selectedCustomer}</span></span>
                <Link className="fin-row-action" to="/contacts">Contacts</Link>
              </div>
            </div>
          </section>

          {error && <p className="fin-state" role="alert"><strong>Draft not saved</strong><span>{error}</span></p>}

          <div className="fin-form-actions">
            <Button variant="secondary" onClick={() => navigate("/finance/invoices")}>Discard</Button>
            <Button loading={save.isPending} onClick={() => save.mutate()}>Save draft</Button>
          </div>
        </div>
      </div>

      <Dialog.Root open={previewOpen} onOpenChange={setPreviewOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="dialog-overlay" />
          <Dialog.Content className="dialog-content fin-dialog">
            <Dialog.Title className="dialog-title">Invoice preview</Dialog.Title>
            <Dialog.Description className="dialog-description">
              Preview only · line items and tax are not saved on the record
            </Dialog.Description>
            <div className="fin-doc">
              <div className="fin-doc__top">
                <div className="fin-doc__brand">QuanLinx<span>Demonstration workspace</span></div>
                <div className="fin-doc__title"><strong>Customer invoice</strong><span>Draft · PKR</span></div>
              </div>
              <div className="fin-doc__parties">
                <div><span>Billed to</span><strong>{selectedCustomer}</strong></div>
                <div><span>Invoice date / due</span><strong>{invoiceDate} · {dueDate}</strong></div>
              </div>
              <table className="fin-doc__table">
                <thead>
                  <tr><th>Description</th><th className="is-numeric">Qty</th><th className="is-numeric">Unit</th><th className="is-numeric">Amount</th></tr>
                </thead>
                <tbody>
                  {lines.map((line) => (
                    <tr key={line.id}>
                      <td>{line.description || "Untitled line"}</td>
                      <td className="is-numeric">{line.quantity}</td>
                      <td className="is-numeric">{money(line.unitPrice)}</td>
                      <td className="is-numeric">{money(lineAmounts(line).total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="fin-doc__total"><span>Total</span><strong>{money(totals.total)}</strong></div>
            </div>
            <div className="transaction-dialog__actions">
              <Dialog.Close asChild><Button variant="secondary">Back to composition</Button></Dialog.Close>
              <Button onClick={() => { setPreviewOpen(false); save.mutate(); }}>Save draft</Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </FinancePage>
  );
}
