import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Badge, Button, Checkbox, EmptyState, SelectField, Surface, TextInput } from "../../components/ui/Primitives";
import type { POSLine, POSOrder, POSPayment } from "../domain";
import { calculatePOS, validatePOSCheckout } from "../operations";
import { SpecializedPageFrame, useSpecializedContext } from "../SpecializedContext";
import type { SpecializedPageProps } from "../contracts";

const paymentOptions = [
  { value: "cash", label: "Cash" },
  { value: "card", label: "Card" },
  { value: "bank-transfer", label: "Bank transfer" },
  { value: "split", label: "Split tender" },
];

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
    <SpecializedPageFrame definition={definition} actions={<Badge tone={activeSessions.length ? "success" : "warning"}>{activeSessions.length ? "Session open" : "No open session"}</Badge>}>
      <div className="specialized-grid">
        <div className="specialized-stack">
          <Surface className="pos-session">
            <div className="specialized-toolbar">
              <div>
                <h2 className="specialized-section-title">Register session</h2>
                <p className="specialized-subtle">Sessions are mock records. No cash drawer or payment terminal is connected.</p>
              </div>
              {activeSessions.length ? (
                <TextInput label="Closing cash (PKR)" type="number" min="0" value={closingCash} onChange={(event) => setClosingCash(event.target.value)} />
              ) : (
                <TextInput label="Opening cash (PKR)" type="number" min="0" value={openingCash} onChange={(event) => setOpeningCash(event.target.value)} />
              )}
            </div>
            <div className="specialized-actions">
              {activeSessions.length ? (
                <Button variant="secondary" loading={closeSession.isPending} onClick={() => closeSession.mutate()}>Close session</Button>
              ) : (
                <Button loading={openSession.isPending} onClick={() => openSession.mutate()}>Open session</Button>
              )}
              <SelectField label="Active session" value={effectiveSessionId} onValueChange={setSessionId} options={activeSessions.map((session) => ({ value: session.id, label: `${session.registerName} · ${session.id.slice(-6)}` }))} placeholder="No open session" disabled={!activeSessions.length} />
            </div>
          </Surface>

          <Surface className="pos-products">
            <h2 className="specialized-section-title">Products</h2>
            <TextInput label="Search by name or SKU" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cotton, GRN-WHT-020..." />
            {products.isPending ? <p className="specialized-subtle">Loading mock products…</p> : products.data?.length ? (
              <div className="specialized-product-list">
                {products.data.map((product) => (
                  <button type="button" className="specialized-product" key={product.id} onClick={() => addProduct(product.id)} disabled={!effectiveSessionId || product.stock <= 0}>
                    <span className="specialized-cell-stack"><strong>{product.name}</strong><small>{product.sku} · {product.category}</small></span>
                    <span className="specialized-cell-stack"><strong>PKR {product.price.toLocaleString("en-PK")}</strong><small>{product.stock} in stock</small></span>
                  </button>
                ))}
              </div>
            ) : <EmptyState title="No products found" description="Try a different name, SKU or category." />}
          </Surface>

          <Surface className="pos-held">
            <h2 className="specialized-section-title">Held orders</h2>
            {heldOrders.length ? heldOrders.map((order) => (
              <div className="specialized-toolbar" key={order.id}>
                <span><strong>{order.reference}</strong> · {order.customerName} · PKR {order.total.toLocaleString("en-PK")}</span>
                <Button variant="secondary" loading={resumeOrder.isPending && heldId === order.id} onClick={() => resumeOrder.mutate(order)}>Resume</Button>
              </div>
            )) : <p className="specialized-subtle">No held orders. Use “Hold order” to park the current cart.</p>}
          </Surface>
        </div>

        <div className="specialized-stack">
          <Surface className="pos-order">
            <h2 className="specialized-section-title">Current order</h2>
            {cart.length ? (
              <div className="table-scroll"><table className="specialized-cart">
                <thead><tr><th>Product</th><th>Qty</th><th>Price</th><th>Disc.</th><th>Tax %</th></tr></thead>
                <tbody>
                  {cart.map((line) => (
                    <tr key={line.productId}>
                      <td>{line.name}</td>
                      <td><TextInput label="Qty" type="number" min="1" value={line.quantity} onChange={(event) => updateLine(line.productId, { quantity: Number(event.target.value) })} /></td>
                      <td>PKR {line.unitPrice.toLocaleString("en-PK")}</td>
                      <td><TextInput label="Disc." type="number" min="0" value={line.discount} onChange={(event) => updateLine(line.productId, { discount: Number(event.target.value) })} /></td>
                      <td><TextInput label="Tax %" type="number" min="0" value={line.taxRate} onChange={(event) => updateLine(line.productId, { taxRate: Number(event.target.value) })} /></td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
            ) : <EmptyState title="Cart is empty" description="Select a product to begin a mock sale." />}
            <div className="specialized-field-list">
              <SelectField label="Customer" value={customerId} onValueChange={setCustomerId} options={(customers.data ?? []).map((customer) => ({ value: customer.id, label: customer.name }))} placeholder="Walk-in customer" />
              <TextInput label="Order discount (PKR)" type="number" min="0" value={discount} onChange={(event) => setDiscount(event.target.value)} />
              <TextInput label="Tax rate (%)" type="number" min="0" value={taxRate} onChange={(event) => setTaxRate(event.target.value)} />
              <SelectField label="Payment method" value={paymentMethod} onValueChange={setPaymentMethod} options={paymentOptions} />
              <TextInput label="Amount received (PKR)" type="number" min="0" value={received} onChange={(event) => setReceived(event.target.value)} />
              <Checkbox label="Simulate payment terminal failure" checked={failure} onChange={setFailure} />
            </div>
            <div className="specialized-total">
              <div><span>Subtotal</span><span>PKR {totals.subtotal.toLocaleString("en-PK")}</span></div>
              <div><span>Tax</span><span>PKR {totals.tax.toLocaleString("en-PK")}</span></div>
              <div><span>Total</span><strong>PKR {totals.total.toLocaleString("en-PK")}</strong></div>
              <div><span>Change</span><span>PKR {totals.change.toLocaleString("en-PK")}</span></div>
              {totals.shortfall > 0 && <div><span>Shortfall</span><span className="specialized-error">PKR {totals.shortfall.toLocaleString("en-PK")}</span></div>}
            </div>
            {error && <p className="specialized-error" role="alert">{error}</p>}
            <div className="specialized-actions">
              <Button loading={saveOrder.isPending} disabled={!effectiveSessionId} onClick={() => saveOrder.mutate(false)}>Checkout</Button>
              <Button variant="secondary" disabled={!effectiveSessionId || !cart.length} onClick={() => saveOrder.mutate(true)}>Hold order</Button>
              <Button variant="ghost" onClick={() => { setCart([]); setReceived(""); setDiscount("0"); setError(""); setHeldId(""); }}>Clear cart</Button>
            </div>
          </Surface>

          <Surface className="pos-returns">
            <h2 className="specialized-section-title">Returns</h2>
            <p className="specialized-subtle">Only completed mock orders can be returned. No inventory movement is posted.</p>
            <SelectField label="Completed order" value={returnOrderId} onValueChange={(value) => { setReturnOrderId(value); setReturnProductId(""); }} options={completedOrders.map((order) => ({ value: order.id, label: `${order.reference} · ${order.customerName}` }))} placeholder="Select order" />
            <SelectField label="Product" value={returnProductId} onValueChange={setReturnProductId} options={(returnOrder?.lines ?? []).map((line) => ({ value: line.productId, label: line.name }))} placeholder="Select product" disabled={!returnOrder} />
            <TextInput label="Return quantity" type="number" min="1" value={returnQuantity} onChange={(event) => setReturnQuantity(event.target.value)} />
            <Button variant="secondary" loading={createReturn.isPending} onClick={() => createReturn.mutate()}>Record simulated return</Button>
          </Surface>
        </div>
      </div>
    </SpecializedPageFrame>
  );
}
