import type { SpecializedSnapshot } from "./domain";

export const SPECIALIZED_STORAGE_KEY = "quanlinx.specialized.v1";

function seed(): SpecializedSnapshot {
  return {
    version: 1,
    posSessions: [
      { id: "pos-session-seed", companyId: "company-1", registerId: "register-main", registerName: "Main counter", openedAt: "2026-11-29T08:00:00.000Z", openingCash: 12000, closingCash: 38400, status: "closed", note: "Previous mock session." },
    ],
    posOrders: [],
    posReturns: [],
    scans: [],
    workOperations: [
      { id: "work-op-301", companyId: "company-3", manufacturingOrderId: "mo-301", reference: "MO-2026-301", workOrderId: "WO-301-02", workCenter: "Weaving", productName: "Cotton fabric · 40s", targetQuantity: 120, producedQuantity: 42, rejectedQuantity: 2, status: "assigned", elapsedSeconds: 0, notes: [], scrap: 0, maintenanceRequested: false },
      { id: "work-op-302", companyId: "company-3", manufacturingOrderId: "mo-302", reference: "MO-2026-302", workOrderId: "WO-302-01", workCenter: "Cutting", productName: "Linen blend · 30m", targetQuantity: 80, producedQuantity: 0, rejectedQuantity: 0, status: "assigned", elapsedSeconds: 0, notes: [], scrap: 0, maintenanceRequested: false },
    ],
    reconciliationLines: [
      { id: "stmt-1", companyId: "company-1", journalId: "bank-hbl", date: "2026-11-28", reference: "STMT-2281", amount: 159000, description: "Customer settlement" },
      { id: "stmt-2", companyId: "company-1", journalId: "bank-hbl", date: "2026-11-29", reference: "STMT-2282", amount: 94000, description: "Supplier payment" },
      { id: "stmt-3", companyId: "company-1", journalId: "bank-hbl", date: "2026-11-30", reference: "STMT-2283", amount: 50000, description: "Partial receipt" },
    ],
    reconciliations: [],
    folders: [
      { id: "folder-root", companyId: "company-1", name: "Business documents" },
      { id: "folder-invoices", companyId: "company-1", name: "Invoices", parentId: "folder-root" },
      { id: "folder-contracts", companyId: "company-1", name: "Contracts", parentId: "folder-root" },
    ],
    documents: [
      { id: "doc-seed-1", companyId: "company-1", name: "Invoice INV-2026-084", folderId: "folder-invoices", category: "invoices", tags: ["posted", "receivable"], kind: "pdf", fileName: "INV-2026-084.pdf", mimeType: "application/pdf", size: 184320, origin: "bundled", relatedModel: "account.move", relatedId: "inv-084", archived: false, createdAt: "2026-11-28T09:00:00.000Z" },
      { id: "doc-seed-2", companyId: "company-1", name: "Warehouse photo", folderId: "folder-root", category: "images", tags: ["warehouse"], kind: "image", fileName: "warehouse.svg", mimeType: "image/svg+xml", size: 24576, origin: "bundled", archived: false, createdAt: "2026-11-27T09:00:00.000Z" },
      { id: "doc-seed-3", companyId: "company-1", name: "Supplier notes", folderId: "folder-contracts", category: "contracts", tags: ["supplier"], kind: "text", fileName: "supplier-notes.txt", mimeType: "text/plain", size: 2048, origin: "bundled", relatedModel: "purchase.order", relatedId: "po-2026-117", archived: false, createdAt: "2026-11-26T09:00:00.000Z" },
    ],
    conversations: [
      { id: "conv-channel-ops", companyId: "company-1", label: "Operations", kind: "channel", memberIds: ["user-demo", "user-samira", "user-bilal"], unread: 1 },
      { id: "conv-direct-samira", companyId: "company-1", label: "Samira Hasan", kind: "direct", memberIds: ["user-demo", "user-samira"], unread: 0 },
      { id: "conv-record-inv", companyId: "company-1", label: "INV-2026-084", kind: "record", memberIds: ["user-demo", "user-ayesha"], unread: 2, relatedModel: "account.move", relatedId: "inv-084" },
      { id: "conv-northstar-general", companyId: "company-2", label: "General", kind: "channel", memberIds: ["user-demo", "user-samira", "user-bilal"], unread: 0 },
      { id: "conv-northstar-sales", companyId: "company-2", label: "Store sales", kind: "channel", memberIds: ["user-demo", "user-samira"], unread: 1 },
      { id: "conv-northstar-ops", companyId: "company-2", label: "Daily operations", kind: "channel", memberIds: ["user-demo", "user-bilal"], unread: 0 },
      { id: "conv-northstar-samira", companyId: "company-2", label: "Samira Hasan", kind: "direct", memberIds: ["user-demo", "user-samira"], unread: 2 },
      { id: "conv-northstar-invoice", companyId: "company-2", label: "INV-2026-101", kind: "record", memberIds: ["user-demo", "user-ayesha"], unread: 0, relatedModel: "account.move", relatedId: "inv-101" },
    ],
    messages: [
      { id: "msg-1", companyId: "company-1", conversationId: "conv-channel-ops", authorId: "user-samira", body: "Please review the Cotton reorder before close.", mentions: [], attachments: [], createdAt: "2026-11-30T08:30:00.000Z" },
      { id: "msg-2", companyId: "company-1", conversationId: "conv-record-inv", authorId: "user-ayesha", body: "Invoice is ready for review @Demo Workspace User.", mentions: ["user-demo"], attachments: [], createdAt: "2026-11-30T09:10:00.000Z" },
      { id: "msg-northstar-1", companyId: "company-2", conversationId: "conv-northstar-sales", authorId: "user-samira", body: "Weekend promotion is live; please watch the flour stock.", mentions: [], attachments: [], createdAt: "2026-11-30T07:45:00.000Z" },
      { id: "msg-northstar-2", companyId: "company-2", conversationId: "conv-northstar-samira", authorId: "user-samira", body: "Can you approve the supplier payment today @Demo Workspace User?", mentions: ["user-demo"], attachments: [], createdAt: "2026-11-30T08:05:00.000Z" },
      { id: "msg-northstar-3", companyId: "company-2", conversationId: "conv-northstar-ops", authorId: "user-bilal", body: "Opening checklist completed. Two crates of rice moved to the front aisle.", mentions: [], attachments: [], createdAt: "2026-11-30T06:30:00.000Z" },
    ],
    planningEvents: [
      { id: "plan-1", companyId: "company-1", resourceId: "user-bilal", resourceGroup: "Sales", title: "Follow up INV-2026-084", start: "2026-11-30T09:00:00.000Z", end: "2026-11-30T10:00:00.000Z", kind: "activity", relatedModel: "mail.activity", relatedId: "act-2" },
      { id: "plan-2", companyId: "company-3", resourceId: "work-center-weaving", resourceGroup: "Work centers", title: "Weaving · MO-2026-301", start: "2026-11-30T11:00:00.000Z", end: "2026-11-30T15:00:00.000Z", kind: "production", relatedModel: "mrp.production", relatedId: "mo-301" },
      { id: "plan-3", companyId: "company-1", resourceId: "user-demo", resourceGroup: "Employees", title: "Morning shift", start: "2026-11-30T08:00:00.000Z", end: "2026-11-30T12:00:00.000Z", kind: "shift" },
    ],
    imports: [],
    customization: null,
  };
}

function valid(value: unknown): value is SpecializedSnapshot {
  if (!value || typeof value !== "object") return false;
  const snapshot = value as Partial<SpecializedSnapshot>;
  return snapshot.version === 1
    && Array.isArray(snapshot.posSessions)
    && Array.isArray(snapshot.posOrders)
    && Array.isArray(snapshot.posReturns)
    && Array.isArray(snapshot.scans)
    && Array.isArray(snapshot.workOperations)
    && Array.isArray(snapshot.reconciliationLines)
    && Array.isArray(snapshot.reconciliations)
    && Array.isArray(snapshot.documents)
    && Array.isArray(snapshot.folders)
    && Array.isArray(snapshot.conversations)
    && Array.isArray(snapshot.messages)
    && Array.isArray(snapshot.planningEvents)
    && Array.isArray(snapshot.imports);
}

function load(): SpecializedSnapshot {
  try {
    const stored = window.localStorage.getItem(SPECIALIZED_STORAGE_KEY);
    return stored && valid(JSON.parse(stored)) ? JSON.parse(stored) as SpecializedSnapshot : seed();
  } catch {
    return seed();
  }
}

let snapshot = load();

export function getSpecializedSnapshot(): SpecializedSnapshot {
  return snapshot;
}

export function setSpecializedSnapshot(next: SpecializedSnapshot): SpecializedSnapshot {
  if (!valid(next)) throw new Error("Invalid specialized demonstration state.");
  snapshot = structuredClone(next);
  try {
    window.localStorage.setItem(SPECIALIZED_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Browser storage can be unavailable; the in-memory snapshot still works.
  }
  return snapshot;
}

export function mutateSpecializedSnapshot(mutate: (current: SpecializedSnapshot) => SpecializedSnapshot): SpecializedSnapshot {
  return setSpecializedSnapshot(mutate(structuredClone(snapshot)));
}

export function resetSpecializedState(): SpecializedSnapshot {
  try {
    window.localStorage.removeItem(SPECIALIZED_STORAGE_KEY);
  } catch {
    // Ignore storage restrictions; in-memory state is reset below.
  }
  snapshot = seed();
  return snapshot;
}
