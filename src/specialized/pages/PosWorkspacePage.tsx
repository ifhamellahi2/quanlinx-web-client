import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Badge, Button, Checkbox, EmptyState, SelectField, TextInput } from "../../components/ui/Primitives";
import {
  ActionBar,
  ContentPanel,
  FinancialSummary,
  FormGroup,
  RecordList,
  RecordRow,
  SplitPane,
} from "../../components/ui/Layout";
import type { POSLine, POSOrder, POSPayment } from "../domain";
import { calculatePOS, validatePOSCheckout } from "../operations";
import { useSpecializedContext } from "../SpecializedContext";
import type { SpecializedPageProps } from "../contracts";
import { CatalogGrid, SpecializedWorkspace } from "../components/Workspace";

const paymentOptions = [
  { value: "cash", label: "Cash" },
  { value: "card", label: "Card" },
  { value: "bank-transfer", label: "Bank transfer" },
  { value: "split", label: "Split tender" },
];

function money(value: number) {
  return `PKR ${value.toLocaleString("en-PK")}`;
}

export function PosWorkspacePage({ definition }: SpecializedPageProps) {
  const { providers, companyId, showToast, refresh } = useSpecializedContext(definition);
  const [query, setQuery] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [openingCash, setOpeningCash] = useState("12000");
  const [closingCash, setClosingCash] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [cart, setCart] = useState<POSLine[]>([]);
  const [discount, setDiscount] = useState("0");
  const [taxRate, setTaxRate] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [received, setReceived] = useState("");
  const [failure, setFailure] = useState(false);
  const [error, setError] = useState("");
  const [returnOrderId, setReturnOrderId] = useState("");
  const [returnProductId, setReturnProductId] = useState("");
  const [returnQuantity, setReturnQuantity] = useState("1");
  const [heldId, setHeldId] = useState("");

  const products = useQuery({ queryKey: ["specialized", "products", companyId, query], queryFn: () => providers.specializedWorkspace.listProducts(companyId, query) });
  const customers = useQuery({ queryKey: ["specialized", "customers", companyId], queryFn: () => providers.specializedWorkspace.listCustomers(companyId) });
  const sessions = useQuery({ queryKey: ["specialized", "pos-sessions", companyId], queryFn: () => providers.specializedWorkspace.listPOSSessions(companyId) });
  const orders = useQuery({ queryKey: ["specialized", "pos-orders", companyId], queryFn: () => providers.specializedWorkspace.listPOSOrders(companyId) });
  const activeSessions = (sessions.data ?? []).filter((session) => session.status === "open");
  const effectiveSessionId = sessionId && activeSessions.some((session) => session.id === sessionId) ? sessionId : activeSessions[0]?.id ?? "";

  function run<T>(mutation: () => Promise<T>, success: string) {
    setError("");
    return mutation()
      .then((result) => { showToast(success, "Simulated POS operation · browser-local data only"); refresh(); void sessions.refetch(); void orders.refetch(); return result; })
      .catch((caught: unknown) => { setError(caught instanceof Error ? caught.message : "The simulated operation failed."); throw caught; });
  }

  const openSession = useMutation({ mutationFn: () => run(() => providers.specializedWorkspace.openPOSSession({ companyId, registerId: "register-main", registerName: "Main counter", openingCash: Number(openingCash), note: "Simulated opening balance" }), "POS session opened") });
  const closeSession = useMutation({ mutationFn: () => run(() => providers.specializedWorkspace.closePOSSession(effectiveSessionId, Number(closingCash)), "POS session closed") });
  const saveOrder = useMutation({ mutationFn: (held: boolean) => {
    const payments: POSPayment[] = [{ method: paymentMethod as POSPayment["method"], amount: Number(received) || 0 }];
    const totals = calculatePOS(cart, Number(discount), Number(taxRate), payments);
    const issues = held ? [] : validatePOSCheckout(cart, payments, totals, failure ? "Simulated payment terminal failure." : undefined);
    if (issues.length) { setError(issues.join(" ")); return Promise.reject(new Error(issues[0])); }
    return run(() => providers.specializedWorkspace.savePOSOrder({
      companyId, sessionId: effectiveSessionId, reference: "", customerId: customerId || undefined,
      customerName: customers.data?.find((customer) => customer.id === customerId)?.name ?? "Walk-in customer",
      lines: cart, payments, discount: Number(discount), taxRate: Number(taxRate),
      ...totals, status: held ? "held" : "completed",
      simulatedFailure: failure ? "Simulated payment terminal failure." : undefined,
    }), held ? "Order held" : "Simulated checkout completed");
  } });
  const resumeOrder = useMutation({ mutationFn: (order: POSOrder) => run(() => providers.specializedWorkspace.resumePOSOrder(order.id), "Held order resumed").then(() => {
    setCart(order.lines);
    setDiscount(String(order.discount));
    setTaxRate(String(order.taxRate));
    setReceived(String(order.amountReceived));
    setHeldId(order.id);
    void orders.refetch();
  }) });
  const createReturn = useMutation({ mutationFn: () => {
    const order = (orders.data ?? []).find((item) => item.id === returnOrderId);
    const line = order?.lines.find((item) => item.productId === returnProductId);
    if (!order || !line) { setError("Select an order and a product to return."); return Promise.reject(new Error("Missing return selection.")); }
    const quantity = Number(returnQuantity);
    if (quantity < 1 || quantity > line.quantity) { setError("Return quantity exceeds the original line."); return Promise.reject(new Error("Invalid return quantity.")); }
    const unit = (line.quantity * line.unitPrice - line.discount) / line.quantity;
    return run(() => providers.specializedWorkspace.createPOSReturn({ companyId, orderId: order.id, lines: [{ productId: line.productId, quantity, amount: Math.round(unit * quantity * 100) / 100 }] }), "Simulated return recorded");
  } });

  function addProduct(productId: string) {
    const product = products.data?.find((item) => item.id === productId);
    if (!product) return;
    setError("");
    setCart((current) => {
      const existing = current.find((line) => line.productId === product.id);
      if (existing) return current.map((line) => line.productId === product.id ? { ...line, quantity: line.quantity + 1 } : line);
      return [...current, { productId: product.id, sku: product.sku, name: product.name, quantity: 1, unitPrice: product.price, discount: 0, taxRate: Number(taxRate) }];
    });
  }

  function updateLine(productId: string, patch: Partial<POSLine>) {
    setCart((current) => current.map((line) => line.productId === productId ? { ...line, ...patch } : line).filter((line) => line.quantity > 0));
  }

  const totals = calculatePOS(cart, Number(discount) || 0, Number(taxRate) || 0, [{ method: paymentMethod as POSPayment["method"], amount: Number(received) || 0 }]);
  const heldOrders = (orders.data ?? []).filter((order) => order.status === "held");
  const completedOrders = (orders.data ?? []).filter((order) => order.status === "completed");
  const returnOrder = completedOrders.find((order) => order.id === returnOrderId);

  return (
    <SpecializedWorkspace
      definition={definition}
      description="Retail register for browsing the mock catalog, building a cart and completing a simulated checkout."
      meta={<Badge tone={activeSessions.length ? "success" : "warning"}>{activeSessions.length ? "Session open" : "No open session"}</Badge>}
    >
      <SplitPane
        label="Point of sale workspace"
        className="specialized-split--pos"
        primary={
          <div className="specialized-stack">
            <ContentPanel
              title="Register session"
              description="Sessions are mock records. No cash drawer or payment terminal is connected."
              actions={<Badge tone={activeSessions.length ? "success" : "neutral"}>{activeSessions.length ? "Open" : "Closed"}</Badge>}
              footer={
                <ActionBar>
                  {activeSessions.length ? (
                    <Button variant="secondary" loading={closeSession.isPending} onClick={() => closeSession.mutate()}>Close session</Button>
                  ) : (
                    <Button loading={openSession.isPending} onClick={() => openSession.mutate()}>Open session</Button>
                  )}
                </ActionBar>
              }
            >
              <FormGroup columns={2}>
                {activeSessions.length ? (
                  <TextInput label="Closing cash (PKR)" type="number" min="0" value={closingCash} onChange={(event) => setClosingCash(event.target.value)} />
                ) : (
                  <TextInput label="Opening cash (PKR)" type="number" min="0" value={openingCash} onChange={(event) => setOpeningCash(event.target.value)} />
                )}
                <SelectField label="Active session" value={effectiveSessionId} onValueChange={setSessionId} options={activeSessions.map((session) => ({ value: session.id, label: `${session.registerName} · ${session.id.slice(-6)}` }))} placeholder="No open session" disabled={!activeSessions.length} />
              </FormGroup>
            </ContentPanel>

            <ContentPanel
              title="Products"
              description="Select a product to add it to the current order."
              actions={<Badge tone="neutral">{products.data?.length ?? 0} items</Badge>}
            >
              <TextInput label="Search by name or SKU" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cotton, GRN-WHT-020..." />
              {products.isPending ? <p className="v2-hint">Loading mock products…</p> : products.data?.length ? (
                <CatalogGrid
                  label="Products"
                  onSelect={addProduct}
                  items={products.data.map((product) => ({
                    id: product.id,
                    title: product.name,
                    subtitle: `${product.sku} · ${product.category}`,
                    value: money(product.price),
                    meta: `${product.stock} in stock`,
                    disabled: !effectiveSessionId || product.stock <= 0,
                  }))}
                />
              ) : <EmptyState title="No products found" description="Try a different name, SKU or category." />}
            </ContentPanel>

            <ContentPanel
              title="Held orders"
              description="Parked mock carts can be resumed without losing their lines."
              actions={<Badge tone="neutral">{heldOrders.length}</Badge>}
            >
              {heldOrders.length ? (
                <RecordList label="Held orders">
                  {heldOrders.map((order) => (
                    <RecordRow
                      key={order.id}
                      title={order.reference}
                      subtitle={order.customerName}
                      meta={`${order.lines.length} line${order.lines.length === 1 ? "" : "s"}`}
                      value={money(order.total)}
                      action={<Button variant="secondary" loading={resumeOrder.isPending && heldId === order.id} onClick={() => resumeOrder.mutate(order)}>Resume</Button>}
                    />
                  ))}
                </RecordList>
              ) : <EmptyState title="No held orders" description="Use “Hold order” to park the current cart." />}
            </ContentPanel>
          </div>
        }
        secondary={
          <div className="specialized-stack">
            <ContentPanel
              title="Current order"
              description={effectiveSessionId ? "Amounts update as lines and payment values change." : "Open a register session to start a mock sale."}
              actions={<Badge tone={cart.length ? "iris" : "neutral"}>{cart.length} line{cart.length === 1 ? "" : "s"}</Badge>}
              footer={
                <ActionBar>
                  <Button loading={saveOrder.isPending} disabled={!effectiveSessionId} onClick={() => saveOrder.mutate(false)}>Checkout</Button>
                  <Button variant="secondary" disabled={!effectiveSessionId || !cart.length} onClick={() => saveOrder.mutate(true)}>Hold order</Button>
                  <Button variant="ghost" onClick={() => { setCart([]); setReceived(""); setDiscount("0"); setError(""); setHeldId(""); }}>Clear cart</Button>
                </ActionBar>
              }
            >
              {cart.length ? (
                <div className="table-scroll">
                  <table className="specialized-cart">
                    <thead><tr><th>Product</th><th>Qty</th><th>Price</th><th>Disc.</th><th>Tax %</th></tr></thead>
                    <tbody>
                      {cart.map((line) => (
                        <tr key={line.productId}>
                          <td>{line.name}</td>
                          <td><TextInput label="Qty" type="number" min="1" value={line.quantity} onChange={(event) => updateLine(line.productId, { quantity: Number(event.target.value) })} /></td>
                          <td>{money(line.unitPrice)}</td>
                          <td><TextInput label="Disc." type="number" min="0" value={line.discount} onChange={(event) => updateLine(line.productId, { discount: Number(event.target.value) })} /></td>
                          <td><TextInput label="Tax %" type="number" min="0" value={line.taxRate} onChange={(event) => updateLine(line.productId, { taxRate: Number(event.target.value) })} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <EmptyState title="Cart is empty" description="Select a product to begin a mock sale." />}

              <FormGroup columns={2}>
                <SelectField label="Customer" value={customerId} onValueChange={setCustomerId} options={(customers.data ?? []).map((customer) => ({ value: customer.id, label: customer.name }))} placeholder="Walk-in customer" />
                <SelectField label="Payment method" value={paymentMethod} onValueChange={setPaymentMethod} options={paymentOptions} />
                <TextInput label="Order discount (PKR)" type="number" min="0" value={discount} onChange={(event) => setDiscount(event.target.value)} />
                <TextInput label="Tax rate (%)" type="number" min="0" value={taxRate} onChange={(event) => setTaxRate(event.target.value)} />
                <TextInput label="Amount received (PKR)" type="number" min="0" value={received} onChange={(event) => setReceived(event.target.value)} />
                <Checkbox label="Simulate payment terminal failure" checked={failure} onChange={setFailure} />
              </FormGroup>

              <FinancialSummary
                items={[
                  { label: "Subtotal", value: money(totals.subtotal) },
                  { label: "Tax", value: money(totals.tax) },
                  { label: "Total", value: money(totals.total), emphasis: true },
                  { label: "Change", value: money(totals.change) },
                  ...(totals.shortfall > 0 ? [{ label: "Shortfall", value: money(totals.shortfall) }] : []),
                ]}
                footer="No payment is processed and no stock movement is posted."
              />

              {error && <p className="specialized-error" role="alert">{error}</p>}
            </ContentPanel>

            <ContentPanel
              title="Returns"
              description="Only completed mock orders can be returned. No inventory movement is posted."
            >
              <SelectField label="Completed order" value={returnOrderId} onValueChange={(value) => { setReturnOrderId(value); setReturnProductId(""); }} options={completedOrders.map((order) => ({ value: order.id, label: `${order.reference} · ${order.customerName}` }))} placeholder="Select order" />
              <SelectField label="Product" value={returnProductId} onValueChange={setReturnProductId} options={(returnOrder?.lines ?? []).map((line) => ({ value: line.productId, label: line.name }))} placeholder="Select product" disabled={!returnOrder} />
              <FormGroup columns={2}>
                <TextInput label="Return quantity" type="number" min="1" value={returnQuantity} onChange={(event) => setReturnQuantity(event.target.value)} />
              </FormGroup>
              <ActionBar align="start">
                <Button variant="secondary" loading={createReturn.isPending} onClick={() => createReturn.mutate()}>Record simulated return</Button>
              </ActionBar>
            </ContentPanel>
          </div>
        }
      />
    </SpecializedWorkspace>
  );
}
