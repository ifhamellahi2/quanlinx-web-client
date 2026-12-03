import { ADMIN_ROLES } from "../administration/contracts";
import { mockEngineProvider } from "../engine/mock-provider";
import type {
  CommunicationMessage,
  CustomizationConfig,
  DocumentRecord,
  POSOrder,
  POSReturn,
  POSSession,
  PlanningEvent,
  ReconciliationEntry,
  RecordNote,
  WorkOperation,
} from "./domain";
import type { SpecializedWorkspaceProvider } from "./contracts";
import { canTransitionWork, calculatePOS, reconciliationDifference, validateProductionQuantities, validateScan } from "./operations";
import { getSpecializedSnapshot, mutateSpecializedSnapshot, resetSpecializedState } from "./state";

const ROLE = ADMIN_ROLES.admin;
const RECORD_NOTES_KEY = "quanlinx.mock-record-notes.v1";
const id = (prefix: string) => `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
const amount = (value: unknown) => Number(value ?? 0);
const text = (value: unknown) => String(value ?? "");

function readRecordNotes(): RecordNote[] {
  try {
    const stored = window.localStorage.getItem(RECORD_NOTES_KEY);
    const parsed = stored ? JSON.parse(stored) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function documentKind(mimeType: string, fileName: string): DocumentRecord["kind"] {
  if (mimeType.startsWith("image/")) return "image";
  if (mimeType === "application/pdf") return "pdf";
  if (/<\s*(script|html)|javascript:/i.test(fileName) || mimeType.includes("html") || mimeType.includes("javascript")) return "unsafe";
  return "text";
}

async function engineList(model: string, companyId: string) {
  const result = await mockEngineProvider.list(model, { page: 1, pageSize: 200, companyId, role: ROLE });
  return result.records;
}

function defaultCustomization(companyId: string, modelId: string): CustomizationConfig {
  return {
    companyId,
    modelId,
    fieldOrder: ["name", "email", "phone", "category", "status"],
    hiddenColumns: ["avatar", "notes"],
    formSections: [
      { id: "identity", label: "Identity", fields: ["name", "email", "phone"] },
      { id: "classification", label: "Classification", fields: ["category", "status"] },
    ],
    requiredFields: ["name"],
    readOnlyFields: ["balance"],
    hiddenFields: [],
    menuLabel: "Contacts",
    savedViewName: "Default",
  };
}

export const specializedWorkspaceProvider: SpecializedWorkspaceProvider = {
  async snapshot() {
    return structuredClone(getSpecializedSnapshot());
  },

  async resetDemoData() {
    resetSpecializedState();
  },

  async listProducts(companyId, query = "") {
    const records = await engineList("product.product", companyId);
    const normalized = query.trim().toLowerCase();
    return records
      .map((record) => ({
        id: String(record.id),
        sku: text(record.values.sku),
        name: text(record.values.name),
        price: amount(record.values.sale_price),
        stock: amount(record.values.stock),
        category: text(record.values.category),
      }))
      .filter((product) => !normalized || `${product.name} ${product.sku} ${product.category}`.toLowerCase().includes(normalized));
  },

  async listCustomers(companyId) {
    const records = await engineList("res.partner", companyId);
    return records
      .filter((record) => ["Customer", "Both"].includes(text(record.values.category)))
      .map((record) => ({ id: String(record.id), name: text(record.values.name) }));
  },

  async listPOSSessions(companyId) {
    return getSpecializedSnapshot().posSessions.filter((session) => session.companyId === companyId);
  },

  async openPOSSession(input) {
    if (!Number.isFinite(input.openingCash) || input.openingCash < 0) throw new Error("Enter a valid opening cash balance.");
    const open = getSpecializedSnapshot().posSessions.some((session) => session.companyId === input.companyId && session.status === "open");
    if (open) throw new Error("Close the current POS session before opening another.");
    const session: POSSession = { ...input, id: id("pos-session"), openedAt: new Date().toISOString(), status: "open" };
    mutateSpecializedSnapshot((current) => ({ ...current, posSessions: [session, ...current.posSessions] }));
    return structuredClone(session);
  },

  async closePOSSession(sessionId, closingCash) {
    if (!Number.isFinite(closingCash) || closingCash < 0) throw new Error("Enter a valid closing cash balance.");
    let updated!: POSSession;
    mutateSpecializedSnapshot((current) => ({
      ...current,
      posSessions: current.posSessions.map((session) => {
        if (session.id !== sessionId) return session;
        if (session.status === "closed") throw new Error("This POS session is already closed.");
        updated = { ...session, closingCash, status: "closed" };
        return updated;
      }),
    }));
    return structuredClone(updated);
  },

  async listPOSOrders(companyId) {
    return getSpecializedSnapshot().posOrders.filter((order) => order.companyId === companyId);
  },

  async savePOSOrder(input) {
    const snapshot = getSpecializedSnapshot();
    const session = snapshot.posSessions.find((item) => item.id === input.sessionId && item.companyId === input.companyId);
    if (!session || session.status !== "open") throw new Error("Open a POS session before saving an order.");
    const totals = calculatePOS(input.lines, input.discount, input.taxRate, input.payments);
    const order: POSOrder = {
      ...input,
      ...totals,
      id: id("pos-order"),
      reference: `POS-${snapshot.posOrders.length + 1}`,
      createdAt: new Date().toISOString(),
    };
    mutateSpecializedSnapshot((current) => ({ ...current, posOrders: [order, ...current.posOrders] }));
    return structuredClone(order);
  },

  async resumePOSOrder(orderId) {
    const order = getSpecializedSnapshot().posOrders.find((item) => item.id === orderId && item.status === "held");
    if (!order) throw new Error("This held order was not found.");
    mutateSpecializedSnapshot((current) => ({ ...current, posOrders: current.posOrders.filter((item) => item.id !== orderId) }));
  },

  async createPOSReturn(input) {
    const snapshot = getSpecializedSnapshot();
    const order = snapshot.posOrders.find((item) => item.id === input.orderId && item.companyId === input.companyId);
    if (!order || order.status === "held") throw new Error("Only completed mock orders can be returned.");
    for (const line of input.lines) {
      const original = order.lines.find((item) => item.productId === line.productId);
      if (!original) throw new Error("A return line does not belong to this order.");
      if (line.quantity <= 0 || line.quantity > original.quantity) throw new Error("Return quantities must be within the original order quantities.");
    }
    const returned: POSReturn = {
      id: id("pos-return"),
      companyId: input.companyId,
      orderId: input.orderId,
      reference: `RET-${snapshot.posReturns.length + 1}`,
      lines: input.lines,
      total: Math.round(input.lines.reduce((sum, line) => sum + line.amount, 0) * 100) / 100,
      createdAt: new Date().toISOString(),
    };
    mutateSpecializedSnapshot((current) => ({
      ...current,
      posReturns: [returned, ...current.posReturns],
      posOrders: current.posOrders.map((item) => item.id === input.orderId ? { ...item, status: "returned" } : item),
    }));
    return structuredClone(returned);
  },

  async recordScan(input) {
    const snapshot = getSpecializedSnapshot();
    const duplicate = snapshot.scans.some((scan) =>
      scan.companyId === input.companyId && scan.operation === input.operation
      && scan.barcode.toLowerCase() === input.barcode.trim().toLowerCase(),
    );
    const error = validateScan(input.quantity, duplicate, Boolean(input.productId));
    if (error) throw new Error(error);
    const scan = { ...input, barcode: input.barcode.trim(), id: id("scan"), createdAt: new Date().toISOString(), duplicate: false };
    mutateSpecializedSnapshot((current) => ({ ...current, scans: [scan, ...current.scans] }));
    return structuredClone(scan);
  },

  async undoLastScan(companyId, operation) {
    mutateSpecializedSnapshot((current) => {
      const index = current.scans.findIndex((scan) => scan.companyId === companyId && scan.operation === operation);
      if (index < 0) throw new Error("There is no scan to undo in this operation.");
      return { ...current, scans: current.scans.filter((_, position) => position !== index) };
    });
  },

  async completeScanOperation(companyId, operation) {
    const count = getSpecializedSnapshot().scans.filter((scan) => scan.companyId === companyId && scan.operation === operation).length;
    if (!count) throw new Error("Capture at least one scan before completing the operation.");
    return count;
  },

  async listWorkOperations(companyId) {
    const snapshot = getSpecializedSnapshot();
    const orders = await engineList("mrp.production", companyId);
    return snapshot.workOperations
      .filter((operation) => operation.companyId === companyId)
      .map((operation) => {
        const record = orders.find((item) => String(item.id) === operation.manufacturingOrderId);
        const product = record ? record.values.product : undefined;
        const productName = product && typeof product === "object" && "name" in product ? text(product.name) : text(product ?? operation.productName);
        return record ? { ...operation, productName, targetQuantity: amount(record.values.quantity) } : operation;
      });
  },

  async transitionWorkOperation(operationId, status) {
    let updated!: WorkOperation;
    mutateSpecializedSnapshot((current) => ({
      ...current,
      workOperations: current.workOperations.map((operation) => {
        if (operation.id !== operationId) return operation;
        if (!canTransitionWork(operation.status, status)) throw new Error(`Cannot change ${operation.status.replace("_", " ")} to ${status.replace("_", " ")}.`);
        updated = {
          ...operation,
          status,
          startedAt: status === "in_progress" ? operation.startedAt ?? new Date().toISOString() : operation.startedAt,
        };
        return updated;
      }),
    }));
    if (!updated) throw new Error("This work operation was not found.");
    return structuredClone(updated);
  },

  async updateWorkOperation(operationId, patch) {
    let updated!: WorkOperation;
    mutateSpecializedSnapshot((current) => ({
      ...current,
      workOperations: current.workOperations.map((operation) => {
        if (operation.id !== operationId) return operation;
        const produced = patch.producedQuantity ?? operation.producedQuantity;
        const rejected = patch.rejectedQuantity ?? operation.rejectedQuantity;
        const error = validateProductionQuantities(operation.targetQuantity, produced, rejected);
        if (error) throw new Error(error);
        updated = { ...operation, ...patch, producedQuantity: produced, rejectedQuantity: rejected };
        return updated;
      }),
    }));
    if (!updated) throw new Error("This work operation was not found.");
    return structuredClone(updated);
  },

  async listReconciliationData(companyId) {
    const snapshot = getSpecializedSnapshot();
    const invoices = await engineList("account.move", companyId);
    const bills = await engineList("purchase.order", companyId);
    return {
      lines: snapshot.reconciliationLines.filter((line) => line.companyId === companyId),
      candidates: [
        ...invoices.map((record) => ({ id: String(record.id), type: "invoice" as const, reference: text(record.values.name), amount: amount(record.values.amount_total) })),
        ...bills.map((record) => ({ id: String(record.id), type: "bill" as const, reference: text(record.values.name), amount: amount(record.values.amount_total) })),
        ...bills.filter((record) => text(record.values.status) === "approved").map((record) => ({ id: `payment-${record.id}`, type: "payment" as const, reference: `PAY-${text(record.values.name)}`, amount: amount(record.values.amount_total) })),
      ],
      history: snapshot.reconciliations.filter((entry) => entry.companyId === companyId),
    };
  },

  async matchReconciliation(input) {
    const snapshot = getSpecializedSnapshot();
    const line = snapshot.reconciliationLines.find((item) => item.id === input.lineId && item.companyId === input.companyId);
    if (!line) throw new Error("This statement line was not found.");
    const applied = input.matches.map((match) => match.applied);
    if (applied.some((value) => !Number.isFinite(value) || value <= 0)) throw new Error("Match amounts must be greater than zero.");
    const totalApplied = applied.reduce((sum, value) => sum + value, 0);
    if (totalApplied > line.amount) throw new Error("Matched amounts cannot exceed the statement amount.");
    const entry: ReconciliationEntry = {
      id: id("recon"),
      companyId: input.companyId,
      journalId: input.journalId,
      lineId: input.lineId,
      matches: input.matches.map((match) => ({ ...match, amount: amount(match.applied) })),
      difference: reconciliationDifference(line.amount, applied),
    };
    mutateSpecializedSnapshot((current) => ({ ...current, reconciliations: [entry, ...current.reconciliations] }));
    return structuredClone(entry);
  },

  async setReconciliationConfirmed(entryId, confirmed) {
    let updated!: ReconciliationEntry;
    mutateSpecializedSnapshot((current) => ({
      ...current,
      reconciliations: current.reconciliations.map((entry) => {
        if (entry.id !== entryId) return entry;
        if (entry.difference !== 0 && confirmed) throw new Error("A line with a remaining difference cannot be confirmed.");
        updated = { ...entry, confirmedAt: confirmed ? new Date().toISOString() : undefined, undoneAt: confirmed ? undefined : new Date().toISOString() };
        return updated;
      }),
    }));
    if (!updated) throw new Error("This reconciliation was not found.");
    return structuredClone(updated);
  },

  async listDocuments(companyId) {
    const snapshot = getSpecializedSnapshot();
    return {
      folders: snapshot.folders.filter((folder) => folder.companyId === companyId),
      documents: snapshot.documents.filter((document) => document.companyId === companyId),
    };
  },

  async addDocument(input) {
    const document: DocumentRecord = {
      ...input,
      kind: documentKind(input.mimeType, input.fileName),
      id: id("doc"),
      createdAt: new Date().toISOString(),
      archived: false,
    };
    mutateSpecializedSnapshot((current) => ({ ...current, documents: [document, ...current.documents] }));
    return structuredClone(document);
  },

  async updateDocument(documentId, patch) {
    let updated!: DocumentRecord;
    mutateSpecializedSnapshot((current) => ({
      ...current,
      documents: current.documents.map((document) => {
        if (document.id !== documentId) return document;
        updated = { ...document, ...patch };
        return updated;
      }),
    }));
    if (!updated) throw new Error("This document was not found.");
    return structuredClone(updated);
  },

  async listConversations(companyId) {
    return getSpecializedSnapshot().conversations.filter((conversation) => conversation.companyId === companyId);
  },

  async listMessages(companyId, conversationId) {
    return getSpecializedSnapshot().messages
      .filter((message) => message.companyId === companyId && message.conversationId === conversationId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  },

  async sendMessage(input) {
    const body = input.body.trim();
    const recordRef = input.recordRef;
    if (!body && !recordRef) throw new Error("Enter a message before sending.");
    const mentions = Array.from(body.matchAll(/@([\w\s.-]+?)(?=\s|,|$)/g)).map((match) => match[1].trim().toLowerCase());
    const message: CommunicationMessage = { ...input, body, mentions, id: id("msg"), createdAt: new Date().toISOString() };
    mutateSpecializedSnapshot((current) => ({ ...current, messages: [...current.messages, message] }));
    return structuredClone(message);
  },

  // Record notes live in browser-local mock storage, scoped by company, model and record.
  async listRecordNotes(companyId, modelId, recordId) {
    return readRecordNotes().filter((note) => note.companyId === companyId && note.model === modelId && note.recordId === recordId);
  },

  async addRecordNote(input) {
    const body = input.body.trim();
    if (!body) throw new Error("Enter a note before saving.");
    const note = { ...input, body, id: id("note"), createdAt: new Date().toISOString() };
    const notes = readRecordNotes();
    window.localStorage.setItem(RECORD_NOTES_KEY, JSON.stringify([...notes, note]));
    return note;
  },

  async markConversationRead(conversationId) {
    mutateSpecializedSnapshot((current) => ({
      ...current,
      conversations: current.conversations.map((conversation) => conversation.id === conversationId ? { ...conversation, unread: 0 } : conversation),
    }));
  },

  async listPlanningEvents(companyId) {
    return getSpecializedSnapshot().planningEvents.filter((event) => event.companyId === companyId);
  },

  async savePlanningEvent(input) {
    const existing = input.id ? getSpecializedSnapshot().planningEvents.find((event) => event.id === input.id) : undefined;
    if (input.id && !existing) throw new Error("This planning event was not found.");
    if (input.end <= input.start) throw new Error("The end time must be after the start time.");
    const event: PlanningEvent = { ...input, id: input.id ?? id("plan") };
    mutateSpecializedSnapshot((current) => ({
      ...current,
      planningEvents: existing ? current.planningEvents.map((item) => item.id === event.id ? event : item) : [...current.planningEvents, event],
    }));
    return structuredClone(event);
  },

  async listImportResults(companyId) {
    return getSpecializedSnapshot().imports.filter((result) => result.companyId === companyId);
  },

  async recordImport(input) {
    const result = { ...input, id: id("import"), createdAt: new Date().toISOString() };
    mutateSpecializedSnapshot((current) => ({ ...current, imports: [result, ...current.imports] }));
    return structuredClone(result);
  },

  async getCustomization(companyId, modelId) {
    return getSpecializedSnapshot().customization?.companyId === companyId && getSpecializedSnapshot().customization?.modelId === modelId
      ? structuredClone(getSpecializedSnapshot().customization!)
      : defaultCustomization(companyId, modelId);
  },

  async saveCustomization(config) {
    mutateSpecializedSnapshot((current) => ({ ...current, customization: structuredClone(config) }));
    return structuredClone(config);
  },

  async resetCustomization(companyId, modelId) {
    mutateSpecializedSnapshot((current) => ({
      ...current,
      customization: current.customization?.companyId === companyId && current.customization.modelId === modelId ? null : current.customization,
    }));
    return defaultCustomization(companyId, modelId);
  },
};
