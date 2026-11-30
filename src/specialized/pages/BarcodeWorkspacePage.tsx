import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Badge, Button, EmptyState, SelectField, Surface, TextInput } from "../../components/ui/Primitives";
import type { BarcodeOperationKind } from "../domain";
import { resolveBarcode } from "../operations";
import { SpecializedPageFrame, useSpecializedContext } from "../SpecializedContext";
import type { SpecializedPageProps } from "../contracts";

const operations = [
  { value: "incoming", label: "Incoming goods" },
  { value: "outgoing", label: "Outgoing goods" },
  { value: "transfer", label: "Internal transfer" },
  { value: "count", label: "Stock count" },
];
const locations = ["Karachi", "Lahore", "Faisalabad"];

export function BarcodeWorkspacePage({ definition }: SpecializedPageProps) {
  const { providers, companyId, showToast, refresh } = useSpecializedContext(definition);
  const [operation, setOperation] = useState<BarcodeOperationKind>("incoming");
  const [barcode, setBarcode] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [location, setLocation] = useState("Karachi");
  const [batch, setBatch] = useState("");
  const [serial, setSerial] = useState("");
  const [error, setError] = useState("");

  const products = useQuery({ queryKey: ["specialized", "products", companyId, ""], queryFn: () => providers.specializedWorkspace.listProducts(companyId, "") });
  const snapshot = useQuery({ queryKey: ["specialized", "snapshot", companyId], queryFn: () => providers.specializedWorkspace.snapshot() });
  const scans = (snapshot.data?.scans ?? []).filter((scan) => scan.companyId === companyId && scan.operation === operation);
  const product = resolveBarcode(products.data ?? [], barcode);

  function invalidate() {
    refresh();
    void snapshot.refetch();
  }

  const capture = useMutation({ mutationFn: () => {
    setError("");
    if (!product) { setError("Unknown barcode. No mock product matched this code."); return Promise.reject(new Error("Unknown barcode.")); }
    return providers.specializedWorkspace.recordScan({
      companyId, barcode, productId: product.id, productName: product.name,
      quantity: Number(quantity), operation, location,
      batch: batch.trim() || undefined, serial: serial.trim() || undefined,
    }).then((scan) => { showToast("Scan captured", `${scan.productName} · ${scan.operation} · simulated only`); setBarcode(""); setQuantity("1"); setBatch(""); setSerial(""); invalidate(); return scan; })
      .catch((caught: unknown) => { setError(caught instanceof Error ? caught.message : "The scan could not be captured."); throw caught; });
  } });
  const undo = useMutation({ mutationFn: () => providers.specializedWorkspace.undoLastScan(companyId, operation).then(invalidate).catch((caught: unknown) => setError(caught instanceof Error ? caught.message : "Undo failed.")) });
  const complete = useMutation({ mutationFn: () => providers.specializedWorkspace.completeScanOperation(companyId, operation).then((count) => { showToast("Operation completed", `${count} simulated scan${count === 1 ? "" : "s"} captured`); invalidate(); return count; }).catch((caught: unknown) => setError(caught instanceof Error ? caught.message : "Completion failed.")) });

  return (
    <SpecializedPageFrame definition={definition} actions={<Badge tone="warning">Keyboard wedge simulation</Badge>}>
      <div className="specialized-grid">
        <Surface>
          <h2 className="specialized-section-title">Capture scan</h2>
          <p className="specialized-subtle">Enter a SKU or product name as if a keyboard-wedge scanner sent it. No camera or scanner device is accessed.</p>
          <div className="specialized-field-list">
            <SelectField label="Operation" value={operation} onValueChange={(value) => { setOperation(value as BarcodeOperationKind); setError(""); }} options={operations} />
            <TextInput className="specialized-scan-input" label="Barcode / SKU" value={barcode} onChange={(event) => setBarcode(event.target.value)} placeholder="FAB-COT-040" />
            <TextInput label="Quantity" type="number" min="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} />
            <SelectField label="Location" value={location} onValueChange={setLocation} options={locations.map((item) => ({ value: item, label: item }))} />
            <TextInput label="Batch (optional)" value={batch} onChange={(event) => setBatch(event.target.value)} />
            <TextInput label="Serial (optional)" value={serial} onChange={(event) => setSerial(event.target.value)} />
          </div>
          <div className="specialized-toolbar">
            <div>
              <strong>{product ? product.name : "Awaiting a valid code"}</strong>
              {product && <p className="specialized-subtle">{product.sku} · {product.stock} units in stock · PKR {product.price.toLocaleString("en-PK")}</p>}
            </div>
            <Badge tone={product ? "success" : "warning"}>{product ? "Product matched" : "Unmatched"}</Badge>
          </div>
          {error && <p className="specialized-error" role="alert">{error}</p>}
          <div className="specialized-actions">
            <Button loading={capture.isPending} onClick={() => capture.mutate()}>Capture simulated scan</Button>
            <Button variant="secondary" disabled={!scans.length} loading={undo.isPending} onClick={() => undo.mutate()}>Undo last scan</Button>
            <Button variant="secondary" disabled={!scans.length} loading={complete.isPending} onClick={() => complete.mutate()}>Complete operation</Button>
          </div>
        </Surface>

        <div className="specialized-stack">
          <Surface>
            <h2 className="specialized-section-title">Captured scans · {operation}</h2>
            {scans.length ? (
              <div className="specialized-conversation-list">
                {scans.map((scan) => (
                  <div className="specialized-conversation" key={scan.id}>
                    <strong>{scan.productName}</strong>
                    <span className="specialized-subtle">{scan.barcode} · ×{scan.quantity}</span>
                    <span className="specialized-subtle">{scan.location}{scan.batch ? ` · Batch ${scan.batch}` : ""}{scan.serial ? ` · Serial ${scan.serial}` : ""}</span>
                  </div>
                ))}
              </div>
            ) : <EmptyState title="No scans captured" description="Scans are stored only in this browser for the demonstration." />}
          </Surface>
          <Surface>
            <h2 className="specialized-section-title">Scan-ready products</h2>
            <div className="specialized-product-list">
              {(products.data ?? []).map((item) => (
                <button type="button" className="specialized-product" key={item.id} onClick={() => setBarcode(item.sku)}>
                  <span className="specialized-cell-stack"><strong>{item.name}</strong><small>{item.sku}</small></span>
                  <span className="specialized-cell-stack"><small>Click to fill</small><small>{item.stock} in stock</small></span>
                </button>
              ))}
            </div>
          </Surface>
        </div>
      </div>
    </SpecializedPageFrame>
  );
}
