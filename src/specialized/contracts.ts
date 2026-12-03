export type SpecializedLayout =
  | "pos-workspace"
  | "scan-workspace"
  | "workstation"
  | "reconciliation"
  | "document-library"
  | "communication"
  | "timeline"
  | "wizard"
  | "document-preview"
  | "configuration"
  // Unknown layout keys are preserved so new interface types can ship before their renderer.
  | (string & {});

export type SpecializedDeviceLayout = "desktop" | "tablet" | "mobile" | "touch";

export type SpecializedLoadingBehavior = "route-skeleton" | "workspace-skeleton" | "inline";

export type SpecializedFallback = "explanation" | "pending-feature";

export interface SpecializedPageProps {
  definition: SpecializedInterfaceDefinition;
}

export interface SpecializedWorkspaceProvider {
  snapshot(): Promise<import("./domain").SpecializedSnapshot>;
  resetDemoData(): Promise<void>;
  listProducts(companyId: string, query?: string): Promise<Array<{ id: string; sku: string; name: string; price: number; stock: number; category: string }>>;
  listCustomers(companyId: string): Promise<Array<{ id: string; name: string }>>;
  listPOSSessions(companyId: string): Promise<import("./domain").POSSession[]>;
  openPOSSession(input: { companyId: string; registerId: string; registerName: string; openingCash: number; note?: string }): Promise<import("./domain").POSSession>;
  closePOSSession(sessionId: string, closingCash: number): Promise<import("./domain").POSSession>;
  listPOSOrders(companyId: string): Promise<import("./domain").POSOrder[]>;
  savePOSOrder(order: Omit<import("./domain").POSOrder, "id" | "createdAt">): Promise<import("./domain").POSOrder>;
  resumePOSOrder(orderId: string): Promise<void>;
  createPOSReturn(input: { companyId: string; orderId: string; lines: Array<{ productId: string; quantity: number; amount: number }> }): Promise<import("./domain").POSReturn>;
  recordScan(input: Omit<import("./domain").BarcodeScan, "id" | "createdAt" | "duplicate">): Promise<import("./domain").BarcodeScan>;
  undoLastScan(companyId: string, operation: string): Promise<void>;
  completeScanOperation(companyId: string, operation: string): Promise<number>;
  listWorkOperations(companyId: string): Promise<import("./domain").WorkOperation[]>;
  transitionWorkOperation(operationId: string, status: import("./domain").WorkOperationStatus): Promise<import("./domain").WorkOperation>;
  updateWorkOperation(operationId: string, patch: Partial<Pick<import("./domain").WorkOperation, "producedQuantity" | "rejectedQuantity" | "notes" | "scrap" | "maintenanceRequested">>): Promise<import("./domain").WorkOperation>;
  listReconciliationData(companyId: string): Promise<{
    lines: import("./domain").ReconciliationLine[];
    candidates: Array<{ id: string; type: "invoice" | "bill" | "payment"; reference: string; amount: number }>;
    history: import("./domain").ReconciliationEntry[];
  }>;
  matchReconciliation(input: { companyId: string; journalId: string; lineId: string; matches: Array<{ recordId: string; recordType: "invoice" | "bill" | "payment"; reference: string; applied: number }> }): Promise<import("./domain").ReconciliationEntry>;
  setReconciliationConfirmed(entryId: string, confirmed: boolean): Promise<import("./domain").ReconciliationEntry>;
  listDocuments(companyId: string): Promise<{ folders: import("./domain").DocumentFolder[]; documents: import("./domain").DocumentRecord[] }>;
  addDocument(input: Omit<import("./domain").DocumentRecord, "id" | "createdAt" | "archived">): Promise<import("./domain").DocumentRecord>;
  updateDocument(documentId: string, patch: Partial<Pick<import("./domain").DocumentRecord, "name" | "folderId" | "archived">>): Promise<import("./domain").DocumentRecord>;
  listConversations(companyId: string): Promise<import("./domain").Conversation[]>;
  listMessages(companyId: string, conversationId: string): Promise<import("./domain").CommunicationMessage[]>;
  sendMessage(input: Omit<import("./domain").CommunicationMessage, "id" | "createdAt">): Promise<import("./domain").CommunicationMessage>;
  listRecordNotes(companyId: string, modelId: string, recordId: string): Promise<import("./domain").RecordNote[]>;
  addRecordNote(input: Omit<import("./domain").RecordNote, "id" | "createdAt">): Promise<import("./domain").RecordNote>;
  markConversationRead(conversationId: string): Promise<void>;
  listPlanningEvents(companyId: string): Promise<import("./domain").PlanningEvent[]>;
  savePlanningEvent(event: Omit<import("./domain").PlanningEvent, "id"> & { id?: string }): Promise<import("./domain").PlanningEvent>;
  listImportResults(companyId: string): Promise<import("./domain").ImportResult[]>;
  recordImport(result: Omit<import("./domain").ImportResult, "id" | "createdAt">): Promise<import("./domain").ImportResult>;
  getCustomization(companyId: string, modelId: string): Promise<import("./domain").CustomizationConfig>;
  saveCustomization(config: import("./domain").CustomizationConfig): Promise<import("./domain").CustomizationConfig>;
  resetCustomization(companyId: string, modelId: string): Promise<import("./domain").CustomizationConfig>;
}

export interface SpecializedInterfaceDefinition {
  id: string;
  moduleId: string;
  label: string;
  description: string;
  group: string;
  applicationId: string;
  route: string;
  requiredApplications: string[];
  requiredFeatures: string[];
  requiredPermissions: string[];
  layoutType: SpecializedLayout;
  actions: string[];
  dataRequirements: string[];
  deviceLayouts: SpecializedDeviceLayout[];
  loadingBehavior: SpecializedLoadingBehavior;
  fallback: SpecializedFallback;
}

export interface SpecializedAvailability {
  interfaceId: string;
  available: boolean;
  missingApplications: string[];
  missingFeatures: string[];
  missingPermissions: string[];
  reasons: string[];
}

export interface SpecializedCatalogProvider {
  listInterfaces(): Promise<SpecializedInterfaceDefinition[]>;
  getInterface(interfaceId: string): Promise<SpecializedInterfaceDefinition | undefined>;
  getAvailability(interfaceId: string, companyId: string, userId: string): Promise<SpecializedAvailability>;
}
