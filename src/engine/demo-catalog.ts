import type { ApplicationDefinition, EngineRecord, FieldDefinition, FieldOption, FormViewDefinition, ModelDefinition, ViewDefinition, WorkflowStage } from "./contracts";
import { parseApplicationDefinition, parseModelDefinition } from "./metadata-schema";

const stages: WorkflowStage[] = [
  { id: "draft", label: "Draft", tone: "neutral" },
  { id: "confirmed", label: "Confirmed", tone: "sky" },
  { id: "in_progress", label: "In progress", tone: "amber" },
  { id: "done", label: "Done", tone: "sage", terminal: true },
];

const f = (name: string, label: string, type: FieldDefinition["type"], options: Partial<FieldDefinition> = {}): FieldDefinition => ({
  name, label, type, ...options,
});
const status = (options: FieldOption[] = stages.map(({ id, label }) => ({ value: id, label }))) => f("status", "Status", "status", { options, searchable: true });

function listView(modelId: string, fields: FieldDefinition[]) {
  const columns = fields.filter((field) => !field.advanced).slice(0, 6).map((field) => ({
    field: field.name,
    sortable: field.sortable !== false,
    align: ["money", "float", "integer"].includes(field.type) ? "end" as const : "start" as const,
  }));
  return {
    id: `${modelId}-list`,
    type: "list" as const,
    label: "List",
    default: true,
    columns,
    pageSize: 10,
    allowColumnChooser: true,
    allowExport: true,
    allowBulkActions: true,
  };
}

function formView(modelId: string, fields: FieldDefinition[], demoCalculations?: FormViewDefinition["demoCalculations"]) {
  const primary = fields.filter((field) => !field.advanced).map((field) => field.name);
  const advanced = fields.filter((field) => field.advanced).map((field) => field.name);
  const groups = [
    { id: "primary", label: undefined, fields: primary, columns: 2 as const },
    ...(advanced.length ? [{ id: "advanced", label: "Additional information", fields: advanced, columns: 2 as const, advanced: true }] : []),
  ];
  return {
    id: `${modelId}-form`,
    type: "form" as const,
    label: "Form",
    sections: [{ id: "details", label: "Record details", groups }],
    allowDuplicate: true,
    ...(demoCalculations ? { demoCalculations } : {}),
  };
}

function makeModel({
  id,
  label,
  applicationId,
  fields,
  recordLabelField = "name",
  extraViews = [],
  workflowField,
  workflowStages,
  permissions,
  actions,
  demoCalculations,
  rolePermissions,
  mobileList,
}: {
  id: string;
  label: string;
  applicationId: string;
  fields: FieldDefinition[];
  recordLabelField?: string;
  extraViews?: ViewDefinition[];
  workflowField?: string;
  workflowStages?: WorkflowStage[];
  permissions?: Partial<ModelDefinition["permissions"]>;
  actions?: ModelDefinition["actions"];
  demoCalculations?: Array<{ sourceField: string; sumField: string; targetField: string; operation: "sum-line-values" }>;
  rolePermissions?: ModelDefinition["rolePermissions"];
  mobileList?: ModelDefinition["mobileList"];
}): ModelDefinition {
  return parseModelDefinition({
    id,
    label,
    applicationId,
    recordLabelField,
    fields,
    views: [listView(id, fields), formView(id, fields, demoCalculations), ...extraViews],
    permissions: {
      canRead: true,
      canCreate: true,
      canEdit: true,
      canDelete: false,
      canExport: true,
      canChangeStage: Boolean(workflowField),
      bulkActionIds: [],
      ...permissions,
    },
    rolePermissions,
    workflow: workflowField ? { field: workflowField, stages: workflowStages ?? stages } : undefined,
    actions,
    defaultSort: { field: recordLabelField, direction: "asc" },
    mobileList,
  });
}

const money = (name: string, label: string, extra: Partial<FieldDefinition> = {}) => f(name, label, "money", { format: "currency", sortable: true, ...extra });
const customer = () => f("customer", "Customer", "many2one", { relation: { model: "res.partner", labelField: "name", cardinality: "one" }, searchable: true });
const product = () => f("product", "Product", "many2one", { relation: { model: "product.product", labelField: "name", cardinality: "one" }, searchable: true });
const employee = () => f("owner", "Assigned to", "many2one", { relation: { model: "hr.employee", labelField: "name", cardinality: "one" }, searchable: true });

const rawApplications: ApplicationDefinition[] = [
  { id: "sales", label: "Sales", description: "Orders, customer pipeline and sales activity.", modelIds: ["sale.order", "crm.lead", "mail.activity"], installed: true, enabled: true },
  { id: "contacts", label: "Contacts", description: "Customer and supplier relationships.", modelIds: ["res.partner"], installed: true, enabled: true },
  { id: "inventory", label: "Inventory", description: "Products, stock positions and replenishment.", modelIds: ["product.product", "stock.quant"], installed: true, enabled: true },
  { id: "purchase", label: "Purchase", description: "Supplier orders and procurement.", modelIds: ["purchase.order"], installed: true, enabled: true },
  { id: "accounting", label: "Accounting", description: "Customer invoices and receivables.", modelIds: ["account.move"], installed: true, enabled: true },
  { id: "employees", label: "Employees", description: "People and organizational records.", modelIds: ["hr.employee"], installed: true, enabled: true },
  { id: "manufacturing", label: "Manufacturing", description: "Production orders and work in progress.", modelIds: ["mrp.production"], installed: true, enabled: true },
  { id: "field-service", label: "Field Service", description: "On-site service jobs, technicians and dispatch.", modelIds: ["field.service.job", "field.service.visit"], installed: true, enabled: true },
  { id: "studio", label: "Field Studio", description: "Metadata-driven field and widget catalogue.", modelIds: ["demo.widget-lab"], installed: true, enabled: true },
];

const apps = rawApplications.map(parseApplicationDefinition);

const models: ModelDefinition[] = [
  makeModel({
    id: "sale.order", label: "Sales order", applicationId: "sales", workflowField: "status",
    mobileList: { titleField: "name", subtitleField: "customer", valueField: "amount_total", statusField: "status", dateField: "order_date", hiddenFields: ["owner"] },
    workflowStages: [{ id: "draft", label: "Draft" }, { id: "sent", label: "Sent", tone: "iris" }, { id: "confirmed", label: "Confirmed", tone: "sky" }, { id: "delivered", label: "Delivered", tone: "sage", terminal: true }, { id: "cancelled", label: "Cancelled", tone: "rose", terminal: true }],
    fields: [
      f("name", "Order", "char", { required: true, readonly: true, generated: true }),
      customer(),
      f("order_date", "Order date", "date", { required: true }),
      status([{ value: "draft", label: "Draft" }, { value: "sent", label: "Sent" }, { value: "confirmed", label: "Confirmed", tone: "information" }, { value: "delivered", label: "Delivered", tone: "success" }, { value: "cancelled", label: "Cancelled", tone: "danger" }]),
      money("amount_total", "Total", { readonly: true, writable: false }),
      employee(),
      f("probability", "Win probability", "float", { format: "percentage", precision: 1 }),
      f("delivery_window", "Delivery window", "char", { widget: "date-range", advanced: true }),
      f("documents", "Order documents", "attachment", { widget: "files", advanced: true }),
      f("notes", "Notes", "text", { advanced: true }),
      f("line_items", "Order lines", "one2many", {
        advanced: true,
        relation: { model: "product.product", labelField: "name", cardinality: "many" },
        lineItemFields: [
          { name: "product", label: "Product", type: "many2one", relation: { model: "product.product", labelField: "name", cardinality: "one" } },
          { name: "quantity", label: "Quantity", type: "integer" },
          { name: "unit_price", label: "Unit price", type: "money" },
          { name: "subtotal", label: "Line total", type: "money", readonly: true, compute: { operation: "multiply", fields: ["quantity", "unit_price"] } },
        ],
      }),
    ],
    extraViews: [
      { id: "sales-kanban", type: "kanban", label: "Kanban", groupBy: "status", cardFields: ["customer", "order_date", "amount_total"], summaryField: "amount_total", allowStageChange: true },
      { id: "sales-graph", type: "graph", label: "Revenue graph", chart: "dots", dimension: "customer", measure: "amount_total", aggregation: "sum" },
      { id: "sales-pivot", type: "pivot", label: "Sales pivot", rowDimension: "customer", columnDimension: "status", measures: [{ field: "amount_total", label: "Order total", aggregation: "sum" }] },
    ],
    permissions: { bulkActionIds: ["sale.confirm"] },
    actions: [{ id: "sale.confirm", label: "Confirm order", kind: "transition", handler: "sale.confirm", condition: { kind: "field", field: "status", operator: "in", value: ["draft", "sent"] }, confirmation: "Confirm this demonstration sales order?" }],
    demoCalculations: [{ sourceField: "line_items", sumField: "subtotal", targetField: "amount_total", operation: "sum-line-values" }],
  }),
  makeModel({
    id: "res.partner", label: "Customer", applicationId: "contacts",
    mobileList: { titleField: "name", subtitleField: "email", referenceField: "phone", valueField: "balance", statusField: "status" },
    fields: [
      f("name", "Customer", "char", { required: true, searchable: true }),
      f("email", "Email", "email"),
      f("phone", "Phone", "phone"),
      f("category", "Relationship", "selection", { options: [{ value: "Customer", label: "Customer" }, { value: "Supplier", label: "Supplier" }, { value: "Both", label: "Customer and supplier" }], required: true }),
      status([{ value: "active", label: "Active", tone: "success" }, { value: "prospect", label: "Prospect", tone: "information" }, { value: "on_hold", label: "On hold", tone: "warning" }]),
      money("balance", "Balance", { readonly: true }),
      f("credit_limit", "Credit limit", "money", { advanced: true, format: "currency" }),
      f("avatar", "Relationship owner", "char", { widget: "avatar", advanced: true }),
      f("relationship_tags", "Relationship tags", "selection", { widget: "tags", advanced: true, options: [{ value: "key", label: "Key account" }, { value: "risk", label: "Credit review" }, { value: "urdu", label: "اردو correspondence" }] }),
      f("follow_up_notes", "Follow-up notes", "text", { widget: "comments", advanced: true }),
      f("notes", "Notes", "text", { advanced: true }),
    ],
  }),
  makeModel({
    id: "product.product", label: "Product", applicationId: "inventory",
    fields: [
      f("name", "Product", "char", { required: true, searchable: true }),
      f("sku", "SKU", "char", { required: true, sortable: true }),
      f("category", "Category", "selection", { options: [{ value: "Textiles", label: "Textiles" }, { value: "Grain", label: "Grain" }, { value: "Household", label: "Household" }, { value: "Food", label: "Food" }] }),
      money("sale_price", "Sales price"),
      f("stock", "On hand", "integer", { format: "integer" }),
      status([{ value: "active", label: "Active", tone: "success" }, { value: "archived", label: "Archived", tone: "neutral" }]),
      f("availability", "Availability", "integer", { widget: "stock-availability", advanced: true, context: { threshold: 30, unit: "units" } }),
      f("product_image", "Product image", "attachment", { widget: "image", advanced: true, context: { accept: "image/*" } }),
      f("description", "Description", "text", { advanced: true }),
    ],
    extraViews: [
      { id: "products-graph", type: "graph", label: "Stock by category", chart: "bar", dimension: "category", measure: "stock", aggregation: "sum" },
    ],
  }),
  makeModel({
    id: "stock.quant", label: "Inventory position", applicationId: "inventory",
    mobileList: { titleField: "name", subtitleField: "product", referenceField: "warehouse", valueField: "on_hand", statusField: "status" },
    fields: [
      f("name", "Stock position", "char", { required: true, readonly: true, generated: true }),
      product(),
      f("warehouse", "Warehouse", "selection", { options: [{ value: "Karachi", label: "Karachi warehouse" }, { value: "Lahore", label: "Lahore store" }, { value: "Faisalabad", label: "Faisalabad plant" }] }),
      f("on_hand", "On hand", "integer", { format: "integer" }),
      f("reorder_point", "Reorder point", "integer", { format: "integer" }),
      status([{ value: "available", label: "Available", tone: "success" }, { value: "reorder", label: "Reorder soon", tone: "warning" }]),
      f("last_count", "Last stock count", "date", { advanced: true }),
    ],
    extraViews: [
      { id: "stock-graph", type: "graph", label: "Units by warehouse", chart: "bar", dimension: "warehouse", measure: "on_hand", aggregation: "sum" },
      { id: "stock-pivot", type: "pivot", label: "Stock pivot", rowDimension: "warehouse", columnDimension: "status", measures: [{ field: "on_hand", label: "Units on hand", aggregation: "sum" }] },
    ],
  }),
  makeModel({
    id: "purchase.order", label: "Purchase order", applicationId: "purchase", workflowField: "status",
    workflowStages: [{ id: "draft", label: "Draft" }, { id: "sent", label: "Sent", tone: "iris" }, { id: "approved", label: "Approved", tone: "sage" }, { id: "received", label: "Received", tone: "sky", terminal: true }],
    fields: [
      f("name", "Purchase order", "char", { required: true, readonly: true, generated: true }),
      f("vendor", "Supplier", "many2one", { relation: { model: "res.partner", labelField: "name", cardinality: "one" } }),
      f("order_date", "Order date", "date", { required: true }),
      f("expected_date", "Expected delivery", "date"),
      status([{ value: "draft", label: "Draft" }, { value: "sent", label: "Sent" }, { value: "approved", label: "Approved", tone: "success" }, { value: "received", label: "Received", tone: "information" }]),
      money("amount_total", "Order total"),
      employee(),
      f("reference", "Supplier reference", "char", { advanced: true }),
    ],
    extraViews: [
      { id: "purchase-kanban", type: "kanban", label: "Kanban", groupBy: "status", cardFields: ["vendor", "expected_date", "amount_total"], summaryField: "amount_total", allowStageChange: true },
    ],
    permissions: { canDelete: false, bulkActionIds: ["purchase.mark-received"] },
    actions: [{ id: "purchase.mark-received", label: "Mark received", kind: "transition", handler: "purchase.receive", condition: { kind: "field", field: "status", operator: "neq", value: "received" }, confirmation: "Receive these demonstration purchase orders?" }],
  }),
  makeModel({
    id: "crm.lead", label: "CRM opportunity", applicationId: "sales", workflowField: "stage",
    workflowStages: [{ id: "new", label: "New" }, { id: "qualified", label: "Qualified", tone: "sky" }, { id: "proposal", label: "Proposal", tone: "iris" }, { id: "won", label: "Won", tone: "sage", terminal: true }, { id: "lost", label: "Lost", tone: "rose", terminal: true }],
    fields: [
      f("name", "Opportunity", "char", { required: true, searchable: true }),
      customer(),
      employee(),
      f("stage", "Pipeline stage", "status", { required: true, options: [{ value: "new", label: "New" }, { value: "qualified", label: "Qualified", tone: "information" }, { value: "proposal", label: "Proposal", tone: "iris" }, { value: "won", label: "Won", tone: "success" }, { value: "lost", label: "Lost", tone: "danger" }] }),
      money("expected_revenue", "Expected revenue"),
      f("probability", "Probability", "float", { format: "percentage", precision: 1 }),
      f("next_activity", "Next activity", "date"),
      f("progress", "Pipeline progress", "float", { widget: "progress", advanced: true, format: "percentage", precision: 0 }),
      f("source", "Lead source", "selection", { advanced: true, options: [{ value: "Referral", label: "Referral" }, { value: "Trade fair", label: "Trade fair" }, { value: "Website", label: "Website" }] }),
    ],
    extraViews: [
      { id: "crm-kanban", type: "kanban", label: "Pipeline", groupBy: "stage", cardFields: ["customer", "owner", "expected_revenue", "probability"], summaryField: "expected_revenue", allowStageChange: true },
      { id: "crm-graph", type: "graph", label: "Pipeline value", chart: "donut", dimension: "stage", measure: "expected_revenue", aggregation: "sum" },
    ],
    permissions: { bulkActionIds: [] },
  }),
  makeModel({
    id: "account.move", label: "Customer invoice", applicationId: "accounting",
    fields: [
      f("name", "Invoice", "char", { required: true, readonly: true, generated: true }),
      customer(),
      f("invoice_date", "Invoice date", "date"),
      f("due_date", "Due date", "date"),
      status([{ value: "draft", label: "Draft" }, { value: "posted", label: "Posted", tone: "information" }, { value: "paid", label: "Paid", tone: "success" }, { value: "overdue", label: "Overdue", tone: "danger" }]),
      money("amount_total", "Invoice total"),
      money("amount_residual", "Outstanding"),
      f("reference", "Reference", "char", { advanced: true }),
    ],
    extraViews: [
      { id: "invoices-graph", type: "graph", label: "Receivables", chart: "area", dimension: "status", measure: "amount_residual", aggregation: "sum" },
      { id: "invoices-pivot", type: "pivot", label: "Receivables pivot", rowDimension: "customer", columnDimension: "status", measures: [{ field: "amount_residual", label: "Outstanding amount", aggregation: "sum" }] },
    ],
    permissions: { canEdit: false, canDelete: false, canChangeStage: false, bulkActionIds: [] },
  }),
  makeModel({
    id: "hr.employee", label: "Employee", applicationId: "employees",
    fields: [
      f("name", "Employee", "char", { required: true }),
      f("job_title", "Job title", "char", { required: true }),
      f("department", "Department", "selection", { options: [{ value: "Sales", label: "Sales" }, { value: "Finance", label: "Finance" }, { value: "Operations", label: "Operations" }, { value: "Production", label: "Production" }] }),
      f("email", "Work email", "email"),
      employee(),
      status([{ value: "active", label: "Active", tone: "success" }, { value: "leave", label: "On leave", tone: "warning" }]),
      money("salary", "Monthly salary", { advanced: true, readonly: true }),
    ],
    extraViews: [
      { id: "employees-pivot", type: "pivot", label: "Headcount", rowDimension: "department", columnDimension: "status", measures: [{ field: "name", label: "Employee count", aggregation: "count" }] },
    ],
    permissions: { canRead: false, canCreate: false, canEdit: false, canDelete: false, canExport: false, bulkActionIds: [] },
    rolePermissions: { "Workspace administrator": { canRead: true, canCreate: false, canEdit: true, canDelete: false, canExport: true, bulkActionIds: [] } },
  }),
  makeModel({
    id: "mrp.production", label: "Manufacturing order", applicationId: "manufacturing", workflowField: "status",
    mobileList: { titleField: "name", subtitleField: "product", valueField: "quantity", statusField: "status", dateField: "planned_start", hiddenFields: ["progress"] },
    workflowStages: [{ id: "draft", label: "Draft" }, { id: "ready", label: "Ready", tone: "sky" }, { id: "in_progress", label: "In progress", tone: "amber" }, { id: "done", label: "Done", tone: "sage", terminal: true }],
    fields: [
      f("name", "Manufacturing order", "char", { required: true, readonly: true, generated: true }),
      product(),
      f("planned_start", "Planned start", "date"),
      f("quantity", "Quantity", "integer", { format: "integer" }),
      f("progress", "Progress", "float", { format: "percentage" }),
      status([{ value: "draft", label: "Draft" }, { value: "ready", label: "Ready", tone: "information" }, { value: "in_progress", label: "In progress", tone: "warning" }, { value: "done", label: "Done", tone: "success" }]),
      money("estimated_cost", "Estimated cost", { advanced: true, format: "currency", readonly: true }),
      f("work_center", "Work center", "selection", { advanced: true, options: [{ value: "Cutting", label: "Cutting" }, { value: "Weaving", label: "Weaving" }, { value: "Finishing", label: "Finishing" }] }),
    ],
    extraViews: [
      { id: "manufacturing-kanban", type: "kanban", label: "Production board", groupBy: "status", cardFields: ["product", "planned_start", "quantity", "progress"], summaryField: "quantity", allowStageChange: true },
      { id: "production-calendar", type: "calendar", label: "Schedule", titleField: "name", startField: "planned_start", categoryField: "status", timezone: "Asia/Karachi" },
    ],
    permissions: { bulkActionIds: ["production.start"] },
    actions: [{ id: "production.start", label: "Start production", kind: "transition", handler: "production.start", confirmation: "Move this demonstration order into production?" }],
  }),
  makeModel({
    id: "field.service.job", label: "Service job", applicationId: "field-service", workflowField: "status",
    workflowStages: [
      { id: "new", label: "New" },
      { id: "scheduled", label: "Scheduled", tone: "sky" },
      { id: "in_progress", label: "In progress", tone: "amber" },
      { id: "completed", label: "Completed", tone: "sage", terminal: true },
    ],
    fields: [
      f("name", "Job reference", "char", { required: true, searchable: true, placeholder: "FS-2026-000" }),
      customer(),
      f("site", "Service site", "char", { searchable: true }),
      f("technician", "Technician", "many2one", { relation: { model: "hr.employee", labelField: "name", cardinality: "one" }, searchable: true }),
      f("scheduled_date", "Scheduled", "date", { sortable: true }),
      f("priority", "Priority", "selection", { options: [{ value: "Low", label: "Low" }, { value: "Normal", label: "Normal", tone: "information" }, { value: "High", label: "High", tone: "warning" }, { value: "Emergency", label: "Emergency", tone: "danger" }], defaultValue: "Normal" }),
      f("sla_hours", "SLA hours", "integer", { sortable: true }),
      money("amount", "Job value"),
      status([{ value: "new", label: "New" }, { value: "scheduled", label: "Scheduled", tone: "information" }, { value: "in_progress", label: "In progress", tone: "warning" }, { value: "completed", label: "Completed", tone: "success" }]),
      f("description", "Work description", "text", { advanced: true }),
      f("notes", "Technician notes", "text", { advanced: true }),
    ],
    extraViews: [
      { id: "field-jobs-kanban", type: "kanban", label: "Dispatch board", groupBy: "status", cardFields: ["customer", "scheduled_date", "priority"], summaryField: "amount", allowStageChange: true },
      { id: "field-jobs-calendar", type: "calendar", label: "Schedule", titleField: "name", startField: "scheduled_date", categoryField: "status", timezone: "Asia/Karachi" },
    ],
    actions: [{ id: "field.job.start", label: "Start job", kind: "transition", handler: "field.job.start", condition: { kind: "field", field: "status", operator: "in", value: ["new", "scheduled"] }, confirmation: "Start this demonstration service job?" }],
  }),
  makeModel({
    id: "field.service.visit", label: "Service visit", applicationId: "field-service",
    fields: [
      f("name", "Visit reference", "char", { required: true, searchable: true }),
      f("job", "Service job", "many2one", { relation: { model: "field.service.job", labelField: "name", cardinality: "one" }, searchable: true }),
      f("technician", "Technician", "many2one", { relation: { model: "hr.employee", labelField: "name", cardinality: "one" }, searchable: true }),
      f("visit_date", "Visit date", "date", { sortable: true }),
      f("duration_minutes", "Duration (minutes)", "integer", { sortable: true }),
      f("outcome", "Outcome", "selection", { options: [{ value: "resolved", label: "Resolved", tone: "success" }, { value: "follow-up", label: "Follow-up needed", tone: "warning" }, { value: "awaiting-parts", label: "Awaiting parts", tone: "information" }] }),
      f("notes", "Visit notes", "text", { advanced: true }),
    ],
  }),
  makeModel({
    id: "demo.widget-lab", label: "Field & widget catalogue", applicationId: "studio",
    fields: [
      f("name", "Catalogue record", "char", { required: true, searchable: true, placeholder: "Name this demonstration" }),
      f("primary_contact", "Primary contact", "many2one", { widget: "many2one", relation: { model: "res.partner", labelField: "name", cardinality: "one" }, relationFilter: { operator: "and", rules: [{ id: "company", field: "companyId", operator: "eq", value: "company-1" }] } }),
      f("stage", "Stage", "status", { widget: "status-bar", options: [{ value: "draft", label: "Draft" }, { value: "review", label: "Review", tone: "information" }, { value: "approved", label: "Approved", tone: "success" }], defaultValue: "draft" }),
      f("priority", "Priority", "selection", { widget: "priority", options: [{ value: "Low", label: "Low" }, { value: "Normal", label: "Normal" }, { value: "High", label: "High" }, { value: "Urgent", label: "Urgent" }], defaultValue: "Normal" }),
      f("progress", "Progress", "float", { widget: "progress", format: "percentage", precision: 0, validation: { min: 0, max: 100, message: "Progress must be between 0 and 100." } }),
      f("deadline", "Deadline", "date", { widget: "deadline", timezone: "Asia/Karachi" }),
      f("owner", "Owner", "many2one", { widget: "user-assignment", relation: { model: "hr.employee", labelField: "name", cardinality: "one" } }),
      f("labels", "Labels", "selection", { widget: "tags", options: [{ value: "priority", label: "Priority" }, { value: "review", label: "Needs review" }, { value: "urdu", label: "اردو ready" }] }),
      f("related_record", "Related record", "char", { widget: "reference", context: { models: ["res.partner", "product.product"] } }),
      f("delivery_window", "Delivery window", "char", { widget: "date-range" }),
      f("documents", "Documents", "attachment", { widget: "files", context: { accept: ".pdf,.png,.jpg", maxSize: 5242880 } }),
      f("cover_image", "Cover image", "attachment", { widget: "image", context: { accept: "image/*" } }),
      f("discussion", "Discussion", "text", { widget: "comments" }),
      f("follow_up", "Next follow-up", "date", { widget: "follow-up" }),
      f("history", "Change history", "text", { widget: "change-history" }),
      f("lines", "Mock line items", "one2many", {
        widget: "line-items", currency: "PKR",
        relation: { model: "product.product", labelField: "name", cardinality: "many" },
        context: { taxRate: 17, discountField: "discount", subtotalField: "subtotal" },
        lineItemFields: [
          { name: "product", label: "Product", type: "many2one", relation: { model: "product.product", labelField: "name", cardinality: "one" } },
          { name: "quantity", label: "Quantity", type: "integer" },
          { name: "unit_price", label: "Unit price", type: "money" },
          { name: "discount", label: "Discount %", type: "percentage" },
          { name: "subtotal", label: "Line total", type: "money", readonly: true, compute: { operation: "multiply", fields: ["quantity", "unit_price"] } },
        ],
      }),
      f("future_widget", "Future widget", "char", { widget: "hologram", advanced: true, help: "Unsupported widget keys keep their raw value and show a visible fallback." }),
    ],
  }),
  makeModel({
    id: "mail.activity", label: "Activity", applicationId: "sales",
    fields: [
      f("name", "Activity", "char", { required: true }),
      f("category", "Category", "selection", { options: [{ value: "Call", label: "Call", tone: "information" }, { value: "Meeting", label: "Meeting", tone: "iris" }, { value: "Email", label: "Email", tone: "warning" }, { value: "Follow-up", label: "Follow-up", tone: "sage" }] }),
      employee(),
      f("due_date", "Due date", "date", { required: true }),
      status([{ value: "planned", label: "Planned" }, { value: "done", label: "Completed", tone: "success" }]),
      f("related_record", "Related record", "char"),
      f("discussion", "Activity discussion", "text", { widget: "comments", advanced: true }),
      f("notes", "Notes", "text", { advanced: true }),
    ],
    extraViews: [
      { id: "activities-calendar", type: "calendar", label: "Calendar", titleField: "name", startField: "due_date", categoryField: "category", timezone: "Asia/Karachi" },
      { id: "activities-timeline", type: "activity", label: "Activity timeline", dueField: "due_date", statusField: "status", ownerField: "owner", categoryField: "category", relatedField: "related_record" },
    ],
    permissions: { bulkActionIds: ["activity.complete"] },
    actions: [{ id: "activity.complete", label: "Mark complete", kind: "transition", handler: "activity.complete" }],
  }),
];

export const demoApplications = apps;
export const demoModels = models;

const record = (id: string, model: string, values: Record<string, unknown>, companyId = "company-1"): EngineRecord => ({
  id, model, values: { companyId, ...values },
});

export const demoRecords: Record<string, EngineRecord[]> = {
  "sale.order": [
    record("so-2026-101", "sale.order", { name: "SO-2026-101", customer: { id: "partner-1", name: "Mehran Trading Demo" }, order_date: "2026-11-28", status: "confirmed", amount_total: 159000, owner: { id: "emp-1", name: "Amina Shah" }, probability: 80, line_items: [
      { product: { id: "product-1", name: "Cotton fabric · 40s" }, quantity: 40, unit_price: 2400, subtotal: 96000 },
      { product: { id: "product-2", name: "Wheat flour · 20kg" }, quantity: 20, unit_price: 1850, subtotal: 37000 },
      { product: { id: "product-3", name: "Kitchen storage set" }, quantity: 5, unit_price: 5200, subtotal: 26000 },
    ], delivery_window: { from: "2026-12-01", to: "2026-12-12" } }),
    record("so-2026-102", "sale.order", { name: "SO-2026-102", customer: { id: "partner-2", name: "Crescent Looms Demo" }, order_date: "2026-11-27", status: "sent", amount_total: 185400, owner: { id: "emp-2", name: "Bilal Ahmed" }, probability: 65, line_items: [
      { product: { id: "product-1", name: "Cotton fabric · 40s" }, quantity: 50, unit_price: 2400, subtotal: 120000 },
      { product: { id: "product-5", name: "Basmati rice · 5kg" }, quantity: 20, unit_price: 1450, subtotal: 29000 },
      { product: { id: "product-3", name: "Kitchen storage set" }, quantity: 7, unit_price: 5200, subtotal: 36400 },
    ] }),
    record("so-2026-103", "sale.order", { name: "SO-2026-103", customer: { id: "partner-3", name: "Indus Grain Demo" }, order_date: "2026-11-24", status: "delivered", amount_total: 200000, owner: { id: "emp-1", name: "Amina Shah" }, probability: 100, line_items: [
      { product: { id: "product-2", name: "Wheat flour · 20kg" }, quantity: 80, unit_price: 1850, subtotal: 148000 },
      { product: { id: "product-3", name: "Kitchen storage set" }, quantity: 10, unit_price: 5200, subtotal: 52000 },
    ] }),
    record("so-2026-104", "sale.order", { name: "SO-2026-104", customer: { id: "partner-4", name: "Northstar Foods Demo" }, order_date: "2026-11-22", status: "draft", amount_total: 207000, owner: { id: "emp-3", name: "Hassan Raza" }, probability: 35, line_items: [
      { product: { id: "product-1", name: "Cotton fabric · 40s" }, quantity: 40, unit_price: 2400, subtotal: 96000 },
      { product: { id: "product-2", name: "Wheat flour · 20kg" }, quantity: 60, unit_price: 1850, subtotal: 111000 },
    ] }, "company-2"),
    record("so-2026-105", "sale.order", { name: "SO-2026-105", customer: { id: "partner-5", name: "Orbit Textile Demo" }, order_date: "2026-11-20", status: "confirmed", amount_total: 216000, owner: { id: "emp-4", name: "Nadia Iqbal" }, probability: 85, line_items: [
      { product: { id: "product-1", name: "Cotton fabric · 40s" }, quantity: 90, unit_price: 2400, subtotal: 216000 },
    ] }, "company-3"),
  ],
  "res.partner": [
    record("partner-1", "res.partner", { name: "Mehran Trading Demo", email: "accounts@mehran.example", phone: "+92 300 000 1001", category: "Customer", status: "active", balance: 184500, credit_limit: 500000, avatar: "Mehran Trading Demo", relationship_tags: ["key"], follow_up_notes: [{ id: "partner-note-1", author: "Demo user", body: "Confirm credit terms before dispatch.", date: "2026-11-28T10:00:00.000Z", type: "note" }] }),
    record("partner-2", "res.partner", { name: "Crescent Looms Demo", email: "finance@crescent.example", phone: "+92 300 000 1002", category: "Both", status: "active", balance: -72500, credit_limit: 800000 }),
    record("partner-3", "res.partner", { name: "Indus Grain Demo", email: "office@indusgrain.example", phone: "+92 300 000 1003", category: "Customer", status: "prospect", balance: 0, credit_limit: 300000 }),
    record("partner-4", "res.partner", { name: "Northstar Foods Demo", email: "hello@northstar.example", phone: "+92 300 000 1004", category: "Supplier", status: "active", balance: 96500, credit_limit: 400000 }, "company-2"),
    record("partner-5", "res.partner", { name: "Orbit Textile Demo", email: "supply@orbit.example", phone: "+92 300 000 1005", category: "Supplier", status: "active", balance: -45600, credit_limit: 900000 }, "company-3"),
  ],
  "product.product": [
    record("product-1", "product.product", { name: "Cotton fabric · 40s", sku: "FAB-COT-040", category: "Textiles", sale_price: 2400, stock: 22, status: "active", availability: 22 }),
    record("product-2", "product.product", { name: "Wheat flour · 20kg", sku: "GRN-WHT-020", category: "Grain", sale_price: 1850, stock: 185, status: "active" }),
    record("product-3", "product.product", { name: "Kitchen storage set", sku: "HOM-STO-004", category: "Household", sale_price: 5200, stock: 64, status: "active" }),
    record("product-4", "product.product", { name: "Linen blend · 30m", sku: "FAB-LIN-030", category: "Textiles", sale_price: 6800, stock: 41, status: "active" }),
    record("product-5", "product.product", { name: "Basmati rice · 5kg", sku: "GRN-RIC-005", category: "Grain", sale_price: 1450, stock: 98, status: "active" }),
  ],
  "stock.quant": [
    record("stock-1", "stock.quant", { name: "Cotton fabric · Karachi", product: { id: "product-1", name: "Cotton fabric · 40s" }, warehouse: "Karachi", on_hand: 22, reorder_point: 30, status: "reorder", last_count: "2026-11-26" }),
    record("stock-2", "stock.quant", { name: "Wheat flour · Karachi", product: { id: "product-2", name: "Wheat flour · 20kg" }, warehouse: "Karachi", on_hand: 185, reorder_point: 50, status: "available", last_count: "2026-11-25" }),
    record("stock-3", "stock.quant", { name: "Storage set · Lahore", product: { id: "product-3", name: "Kitchen storage set" }, warehouse: "Lahore", on_hand: 64, reorder_point: 25, status: "available" }, "company-2"),
    record("stock-4", "stock.quant", { name: "Linen blend · Faisalabad", product: { id: "product-4", name: "Linen blend · 30m" }, warehouse: "Faisalabad", on_hand: 41, reorder_point: 20, status: "available" }, "company-3"),
  ],
  "purchase.order": [
    record("po-2026-117", "purchase.order", { name: "PO-2026-117", vendor: { id: "partner-2", name: "Crescent Looms Demo" }, order_date: "2026-11-22", expected_date: "2026-12-03", status: "sent", amount_total: 128000, owner: { id: "emp-2", name: "Bilal Ahmed" } }),
    record("po-2026-118", "purchase.order", { name: "PO-2026-118", vendor: { id: "partner-3", name: "Indus Grain Demo" }, order_date: "2026-11-20", expected_date: "2026-11-30", status: "approved", amount_total: 94000, owner: { id: "emp-1", name: "Amina Shah" } }),
    record("po-2026-119", "purchase.order", { name: "PO-2026-119", vendor: { id: "partner-5", name: "Orbit Textile Demo" }, order_date: "2026-11-25", expected_date: "2026-12-06", status: "draft", amount_total: 215000, owner: { id: "emp-4", name: "Nadia Iqbal" } }, "company-3"),
  ],
  "crm.lead": [
    record("lead-1", "crm.lead", { name: "Uniform supply · Q1", customer: { id: "partner-2", name: "Crescent Looms Demo" }, owner: { id: "emp-1", name: "Amina Shah" }, stage: "qualified", expected_revenue: 420000, probability: 60, next_activity: "2026-12-02", source: "Referral" }),
    record("lead-2", "crm.lead", { name: "Retail launch · Lahore", customer: { id: "partner-4", name: "Northstar Foods Demo" }, owner: { id: "emp-3", name: "Hassan Raza" }, stage: "proposal", expected_revenue: 280000, probability: 45, next_activity: "2026-12-04", source: "Trade fair" }, "company-2"),
    record("lead-3", "crm.lead", { name: "Factory linens · annual", customer: { id: "partner-5", name: "Orbit Textile Demo" }, owner: { id: "emp-4", name: "Nadia Iqbal" }, stage: "won", expected_revenue: 680000, probability: 100, next_activity: "2026-12-08", source: "Website" }, "company-3"),
    record("lead-4", "crm.lead", { name: "Grain procurement · winter", customer: { id: "partner-3", name: "Indus Grain Demo" }, owner: { id: "emp-2", name: "Bilal Ahmed" }, stage: "new", expected_revenue: 195000, probability: 20, next_activity: "2026-12-01", source: "Referral" }),
  ],
  "account.move": [
    record("inv-084", "account.move", { name: "INV-2026-084", customer: { id: "partner-1", name: "Mehran Trading Demo" }, invoice_date: "2026-11-25", due_date: "2026-12-01", status: "posted", amount_total: 159000, amount_residual: 159000 }),
    record("inv-083", "account.move", { name: "INV-2026-083", customer: { id: "partner-2", name: "Crescent Looms Demo" }, invoice_date: "2026-11-20", due_date: "2026-11-29", status: "paid", amount_total: 185400, amount_residual: 0 }),
    record("inv-082", "account.move", { name: "INV-2026-082", customer: { id: "partner-3", name: "Indus Grain Demo" }, invoice_date: "2026-11-17", due_date: "2026-11-27", status: "overdue", amount_total: 200000, amount_residual: 200000 }),
    record("inv-081", "account.move", { name: "INV-2026-081", customer: { id: "partner-4", name: "Northstar Foods Demo" }, invoice_date: "2026-11-15", due_date: "2026-11-25", status: "posted", amount_total: 207000, amount_residual: 90000 }, "company-2"),
    record("inv-080", "account.move", { name: "INV-2026-080", customer: { id: "partner-5", name: "Orbit Textile Demo" }, invoice_date: "2026-11-11", due_date: "2026-11-22", status: "paid", amount_total: 216000, amount_residual: 0 }, "company-3"),
  ],
  "hr.employee": [
    record("emp-1", "hr.employee", { name: "Amina Shah", job_title: "Sales manager", department: "Sales", email: "amina@quanlinx.example", owner: { id: "emp-1", name: "Amina Shah" }, status: "active", salary: 185000 }),
    record("emp-2", "hr.employee", { name: "Bilal Ahmed", job_title: "Procurement officer", department: "Operations", email: "bilal@quanlinx.example", owner: { id: "emp-1", name: "Amina Shah" }, status: "active", salary: 142000 }),
    record("emp-3", "hr.employee", { name: "Hassan Raza", job_title: "Store lead", department: "Operations", email: "hassan@quanlinx.example", owner: { id: "emp-2", name: "Bilal Ahmed" }, status: "active", salary: 156000 }, "company-2"),
    record("emp-4", "hr.employee", { name: "Nadia Iqbal", job_title: "Production planner", department: "Production", email: "nadia@quanlinx.example", owner: { id: "emp-1", name: "Amina Shah" }, status: "leave", salary: 172000 }, "company-3"),
  ],
  "mrp.production": [
    record("mo-301", "mrp.production", { name: "MO-2026-301", product: { id: "product-1", name: "Cotton fabric · 40s" }, planned_start: "2026-11-30", quantity: 120, progress: 35, status: "in_progress", estimated_cost: 245000, work_center: "Weaving" }, "company-3"),
    record("mo-302", "mrp.production", { name: "MO-2026-302", product: { id: "product-4", name: "Linen blend · 30m" }, planned_start: "2026-12-02", quantity: 80, progress: 0, status: "ready", estimated_cost: 186000, work_center: "Cutting" }, "company-3"),
    record("mo-303", "mrp.production", { name: "MO-2026-303", product: { id: "product-1", name: "Cotton fabric · 40s" }, planned_start: "2026-11-27", quantity: 100, progress: 100, status: "done", estimated_cost: 208000, work_center: "Finishing" }, "company-3"),
  ],
  "mail.activity": [
    record("act-1", "mail.activity", { name: "Follow up on overdue invoice", category: "Call", owner: { id: "emp-1", name: "Amina Shah" }, due_date: "2026-11-28", status: "planned", related_record: "INV-2026-082" }),
    record("act-2", "mail.activity", { name: "Review reorder suggestion", category: "Meeting", owner: { id: "emp-2", name: "Bilal Ahmed" }, due_date: "2026-11-30", status: "planned", related_record: "Cotton fabric · 40s" }),
    record("act-3", "mail.activity", { name: "Confirm supplier delivery", category: "Email", owner: { id: "emp-2", name: "Bilal Ahmed" }, due_date: "2026-12-02", status: "planned", related_record: "PO-2026-117" }),
    record("act-4", "mail.activity", { name: "Quarterly account review", category: "Meeting", owner: { id: "emp-1", name: "Amina Shah" }, due_date: "2026-11-26", status: "done", related_record: "Mehran Trading Demo" }),
  ],
  "field.service.job": [
    record("fs-job-1", "field.service.job", { name: "FS-2026-041", customer: { id: "partner-1", name: "Mehran Trading Demo" }, site: "Korangi warehouse · Karachi", technician: { id: "emp-2", name: "Bilal Ahmed" }, scheduled_date: "2026-12-03", priority: "High", sla_hours: 8, amount: 84000, status: "scheduled", description: "Replace the loading bay seal and verify the dock leveller.", notes: "Access after 09:00 through the north gate." }),
    record("fs-job-2", "field.service.job", { name: "FS-2026-042", customer: { id: "partner-2", name: "Crescent Looms Demo" }, site: "Weaving hall · Faisalabad", technician: { id: "emp-1", name: "Amina Shah" }, scheduled_date: "2026-12-01", priority: "Emergency", sla_hours: 2, amount: 126000, status: "in_progress", description: "Loom drive fault diagnosed as a worn belt.", notes: "Spare belt collected from stores." }),
    record("fs-job-3", "field.service.job", { name: "FS-2026-039", customer: { id: "partner-3", name: "Indus Grain Demo" }, site: "Grain silo · Hyderabad", technician: { id: "emp-4", name: "Nadia Iqbal" }, scheduled_date: "2026-11-27", priority: "Normal", sla_hours: 24, amount: 46500, status: "completed", description: "Quarterly calibration of the moisture sensor array.", notes: "Calibration certificate left with site supervisor." }),
  ],
  "field.service.visit": [
    record("fs-visit-1", "field.service.visit", { name: "VIS-2026-118", job: { id: "fs-job-3", name: "FS-2026-039" }, technician: { id: "emp-4", name: "Nadia Iqbal" }, visit_date: "2026-11-27", duration_minutes: 95, outcome: "resolved", notes: "All sensors within tolerance after adjustment." }),
    record("fs-visit-2", "field.service.visit", { name: "VIS-2026-119", job: { id: "fs-job-2", name: "FS-2026-042" }, technician: { id: "emp-1", name: "Amina Shah" }, visit_date: "2026-12-01", duration_minutes: 140, outcome: "awaiting-parts", notes: "Belt replaced; second drive belt ordered for the follow-up visit." }),
  ],
  "demo.widget-lab": [
    record("lab-1", "demo.widget-lab", {
      name: "Widget catalogue walkthrough",
      primary_contact: { id: "partner-1", name: "Mehran Trading Demo" },
      stage: "review",
      priority: "High",
      progress: 62,
      deadline: "2026-12-18",
      owner: { id: "emp-1", name: "Amina Shah" },
      labels: ["key", "urdu"],
      related_record: { model: "product.product", id: "product-1", label: "Cotton fabric · 40s" },
      delivery_window: { from: "2026-12-01", to: "2026-12-18" },
      documents: [{ id: "lab-file-1", name: "catalogue-notes.pdf", size: 184320, type: "application/pdf", status: "demo-ready" }],
      cover_image: [],
      discussion: [{ id: "lab-note-1", author: "Demo user", body: "Ready for the Phase 05 review.", date: "2026-11-30T09:00:00.000Z", type: "note" }],
      follow_up: "2026-12-05",
      history: [{ id: "lab-history-1", author: "Demo user", body: "Stage changed from draft to review.", date: "2026-11-29T11:30:00.000Z", type: "note" }],
      lines: [
        { product: { id: "product-1", name: "Cotton fabric · 40s" }, quantity: 4, unit_price: 2400, discount: 5 },
        { product: { id: "product-3", name: "Kitchen storage set" }, quantity: 2, unit_price: 5200, discount: 0 },
      ],
      future_widget: "Raw value kept for unsupported widgets",
    }),
  ],
};

for (const model of models) demoRecords[model.id] ??= [];

export function getDemoModel(modelId: string) {
  const model = models.find((entry) => entry.id === modelId);
  if (!model) throw new Error(`Unknown demonstration model '${modelId}'.`);
  return model;
}

export function getDemoApplication(applicationId: string) {
  const application = apps.find((entry) => entry.id === applicationId);
  if (!application) throw new Error(`Unknown demonstration application '${applicationId}'.`);
  return application;
}
