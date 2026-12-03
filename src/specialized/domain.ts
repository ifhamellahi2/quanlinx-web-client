export type POSSessionStatus = "open" | "closed";
export type POSPaymentMethod = "cash" | "card" | "bank-transfer" | "split";
export type POSOrderStatus = "completed" | "held" | "returned";

export interface POSLine {
  productId: string;
  sku: string;
  name: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  taxRate: number;
}

export interface POSPayment {
  method: POSPaymentMethod;
  amount: number;
  reference?: string;
}

export interface POSSession {
  id: string;
  companyId: string;
  registerId: string;
  registerName: string;
  openedAt: string;
  openingCash: number;
  closingCash?: number;
  status: POSSessionStatus;
  note?: string;
}

export interface POSOrder {
  id: string;
  companyId: string;
  sessionId: string;
  reference: string;
  customerId?: string;
  customerName: string;
  lines: POSLine[];
  payments: POSPayment[];
  discount: number;
  taxRate: number;
  subtotal: number;
  tax: number;
  total: number;
  amountReceived: number;
  change: number;
  status: POSOrderStatus;
  createdAt: string;
  simulatedFailure?: string;
}

export interface POSReturn {
  id: string;
  companyId: string;
  orderId: string;
  reference: string;
  lines: Array<{ productId: string; quantity: number; amount: number }>;
  total: number;
  createdAt: string;
}

export type BarcodeOperationKind = "incoming" | "outgoing" | "transfer" | "count";

export interface BarcodeScan {
  id: string;
  companyId: string;
  barcode: string;
  productId: string;
  productName: string;
  quantity: number;
  operation: BarcodeOperationKind;
  location: string;
  batch?: string;
  serial?: string;
  createdAt: string;
  duplicate: boolean;
}

export type WorkOperationStatus = "assigned" | "in_progress" | "paused" | "done";

export interface WorkOperation {
  id: string;
  companyId: string;
  manufacturingOrderId: string;
  reference: string;
  workOrderId: string;
  workCenter: string;
  productName: string;
  targetQuantity: number;
  producedQuantity: number;
  rejectedQuantity: number;
  status: WorkOperationStatus;
  startedAt?: string;
  elapsedSeconds: number;
  notes: string[];
  scrap: number;
  maintenanceRequested: boolean;
}

export interface ReconciliationLine {
  id: string;
  companyId: string;
  journalId: string;
  date: string;
  reference: string;
  amount: number;
  description: string;
}

export interface ReconciliationMatch {
  recordId: string;
  recordType: "invoice" | "bill" | "payment";
  reference: string;
  amount: number;
  applied: number;
}

export interface ReconciliationEntry {
  id: string;
  companyId: string;
  journalId: string;
  lineId: string;
  matches: ReconciliationMatch[];
  difference: number;
  confirmedAt?: string;
  undoneAt?: string;
}

export type DocumentKind = "pdf" | "image" | "text" | "unsafe";

export interface DocumentRecord {
  id: string;
  companyId: string;
  name: string;
  folderId: string;
  category: string;
  tags: string[];
  kind: DocumentKind;
  fileName: string;
  mimeType: string;
  size: number;
  origin: "bundled" | "temporary" | "simulated";
  relatedModel?: string;
  relatedId?: string;
  archived: boolean;
  createdAt: string;
}

export interface DocumentFolder {
  id: string;
  companyId: string;
  name: string;
  parentId?: string;
}

export interface MessageAttachment {
  name: string;
  mimeType: string;
  size: number;
}

export interface RecordReference {
  model: string;
  id: string;
  label: string;
  status?: string;
}

export interface CommunicationMessage {
  id: string;
  companyId: string;
  conversationId: string;
  authorId: string;
  body: string;
  mentions: string[];
  attachments: MessageAttachment[];
  createdAt: string;
  /** Typed record reference; legacy mock messages may still use body prefixes. */
  recordRef?: RecordReference;
}

export interface RecordNote {
  id: string;
  companyId: string;
  model: string;
  recordId: string;
  authorId: string;
  body: string;
  createdAt: string;
}

export interface Conversation {
  id: string;
  companyId: string;
  label: string;
  kind: "channel" | "direct" | "record";
  memberIds: string[];
  unread: number;
  relatedModel?: string;
  relatedId?: string;
}

export interface PlanningEvent {
  id: string;
  companyId: string;
  resourceId: string;
  resourceGroup: string;
  title: string;
  start: string;
  end: string;
  kind: "shift" | "activity" | "production" | "maintenance";
  relatedModel?: string;
  relatedId?: string;
}

export interface ImportResult {
  id: string;
  companyId: string;
  model: string;
  fileName: string;
  total: number;
  imported: number;
  skipped: number;
  errors: number;
  warnings: number;
  createdAt: string;
}

export interface CustomizationConfig {
  companyId: string;
  modelId: string;
  fieldOrder: string[];
  hiddenColumns: string[];
  formSections: Array<{ id: string; label: string; fields: string[] }>;
  requiredFields: string[];
  readOnlyFields: string[];
  hiddenFields: string[];
  menuLabel: string;
  savedViewName: string;
}

export interface SpecializedSnapshot {
  version: 1;
  posSessions: POSSession[];
  posOrders: POSOrder[];
  posReturns: POSReturn[];
  scans: BarcodeScan[];
  workOperations: WorkOperation[];
  reconciliationLines: ReconciliationLine[];
  reconciliations: ReconciliationEntry[];
  documents: DocumentRecord[];
  folders: DocumentFolder[];
  conversations: Conversation[];
  messages: CommunicationMessage[];
  planningEvents: PlanningEvent[];
  imports: ImportResult[];
  customization: CustomizationConfig | null;
}
