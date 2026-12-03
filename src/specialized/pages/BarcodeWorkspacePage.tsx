import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Badge, Button, EmptyState, SelectField, TextInput } from "../../components/ui/Primitives";
import { ActionBar, ContentPanel, FormGroup, RecordList, RecordRow, SplitPane } from "../../components/ui/Layout";
import type { BarcodeOperationKind } from "../domain";
import { resolveBarcode } from "../operations";
import { useSpecializedContext } from "../SpecializedContext";
import type { SpecializedPageProps } from "../contracts";
import { CatalogGrid, SpecializedWorkspace } from "../components/Workspace";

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

  function focusScanInput() {
    document.getElementById("barcode-sku")?.focus();
  }

  const capture = useMutation({ mutationFn: () => {
    setError("");
    if (!product) { setError("Unknown barcode. No mock product matched this code."); return Promise.reject(new Error("Unknown barcode.")); }
    return providers.specializedWorkspace.recordScan({
      companyId, barcode, productId: product.id, productName: product.name,
      quantity: Number(quantity), operation, location,
      batch: batch.trim() || undefined, serial: serial.trim() || undefined,
    }).then((scan) => { showToast("Scan captured", `${scan.productName} · ${scan.operation} · simulated only`); setBarcode(""); setQuantity("1"); setBatch(""); setSerial(""); invalidate(); focusScanInput(); return scan; })
      .catch((caught: unknown) => { setError(caught instanceof Error ? caught.message : "The scan could not be captured."); throw caught; });
  } });
  const undo = useMutation({ mutationFn: () => providers.specializedWorkspace.undoLastScan(companyId, operation).then(invalidate).catch((caught: unknown) => setError(caught instanceof Error ? caught.message : "Undo failed.")) });
  const complete = useMutation({ mutationFn: () => providers.specializedWorkspace.completeScanOperation(companyId, operation).then((count) => { showToast("Operation completed", `${count} simulated scan${count === 1 ? "" : "s"} captured`); invalidate(); return count; }).catch((caught: unknown) => setError(caught instanceof Error ? caught.message : "Completion failed.")) });

  return (
    <SpecializedWorkspace
      definition={definition}
      description="Fast manual or keyboard-wedge capture for simulated receipts, transfers, deliveries and counts."
      meta={<Badge tone="warning">Keyboard-wedge simulation</Badge>}
    >
      <SplitPane
        label="Barcode workspace"
        primary={
          <ContentPanel
            title="Capture scan"
            description="Type or send a SKU, then press Enter. No camera or scanner hardware is accessed."
            actions={<Badge tone={product ? "success" : "neutral"}>{product ? "Product matched" : "Awaiting code"}</Badge>}
            footer={
              <ActionBar>
                <Button loading={capture.isPending} onClick={() => capture.mutate()}>Capture simulated scan</Button>
                <Button variant="secondary" disabled={!scans.length} loading={undo.isPending} onClick={() => undo.mutate()}>Undo last scan</Button>
                <Button variant="secondary" disabled={!scans.length} loading={complete.isPending} onClick={() => complete.mutate()}>Complete operation</Button>
              </ActionBar>
            }
          >
            <FormGroup columns={2}>
              <SelectField label="Operation" value={operation} onValueChange={(value) => { setOperation(value as BarcodeOperationKind); setError(""); }} options={operations} />
              <SelectField label="Location" value={location} onValueChange={setLocation} options={locations.map((item) => ({ value: item, label: item }))} />
              <TextInput
                id="barcode-sku"
                className="specialized-scan-input"
                label="Barcode / SKU"
                value={barcode}
                autoFocus
                onChange={(event) => setBarcode(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key !== "Enter") return;
                  event.preventDefault();
                  if (product) capture.mutate();
                }}
                placeholder="FAB-COT-040"
                hint="Press Enter to capture, like a keyboard-wedge scanner."
              />
              <TextInput label="Quantity" type="number" min="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} />
              <TextInput label="Batch (optional)" value={batch} onChange={(event) => setBatch(event.target.value)} />
              <TextInput label="Serial (optional)" value={serial} onChange={(event) => setSerial(event.target.value)} />
            </FormGroup>

            <div className="specialized-cell-stack" aria-live="polite">
              <strong>{product ? product.name : "Awaiting a valid code"}</strong>
              <small>{product ? `${product.sku} · ${product.stock} units in stock · PKR ${product.price.toLocaleString("en-PK")}` : "Manual entry and keyboard-wedge input behave the same."}</small>
            </div>
            {error && <p className="specialized-error" role="alert">{error}</p>}
          </ContentPanel>
        }
        secondary={
          <div className="specialized-stack">
            <ContentPanel
              title={`Captured scans · ${operation}`}
              description="Scan history is stored only in this browser."
              actions={<Badge tone="neutral">{scans.length}</Badge>}
            >
              {scans.length ? (
                <RecordList label={`Captured scans for ${operation}`}>
                  {scans.map((scan) => (
                    <RecordRow
                      key={scan.id}
                      title={scan.productName}
                      subtitle={`${scan.barcode} · ×${scan.quantity}`}
                      meta={`${scan.location}${scan.batch ? ` · Batch ${scan.batch}` : ""}${scan.serial ? ` · Serial ${scan.serial}` : ""}`}
                    />
                  ))}
                </RecordList>
              ) : <EmptyState title="No scans captured" description="Use the scan field or select a scan-ready product." />}
            </ContentPanel>

            <ContentPanel
              title="Scan-ready products"
              description="Select a mock SKU to fill the scan field."
            >
              <CatalogGrid
                label="Scan-ready products"
                onSelect={setBarcode}
                items={(products.data ?? []).map((item) => ({
                  id: item.id,
                  title: item.name,
                  subtitle: item.sku,
                  meta: `${item.stock} in stock`,
                }))}
              />
            </ContentPanel>
          </div>
        }
      />
    </SpecializedWorkspace>
  );
}
