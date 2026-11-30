export type ContactStatus = "Active" | "Prospect" | "On hold";

export interface Contact {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  type: "Customer" | "Supplier" | "Both";
  status: ContactStatus;
  balance: number;
  updatedAt: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface Company {
  id: string;
  name: string;
  location: string;
  currency: "PKR";
}

export interface Application {
  id: string;
  name: string;
  enabled: boolean;
}

export interface MenuItem {
  id: string;
  label: string;
  path: string;
  applicationId: string;
}

export interface FieldDefinition {
  name: string;
  label: string;
  type: "char" | "email" | "phone" | "money" | "selection" | "boolean" | "date";
  required: boolean;
  readonly: boolean;
  options?: string[];
  visibleWhen?: { field: string; equals: string | number | boolean };
}

export interface ModelDefinition {
  name: string;
  label: string;
  fields: FieldDefinition[];
}

export interface DynamicRecord {
  id: string;
  model: string;
  values: Record<string, unknown>;
}

export interface ViewDefinition {
  model: string;
  type: "list" | "form";
  fields: string[];
}

export interface ActionDefinition {
  id: string;
  label: string;
  model: string;
  kind: "open" | "create" | "execute";
}

export interface AppSettings {
  locale: string;
  timezone: string;
  dateFormat: string;
  currency: "PKR";
}

export interface ModelPermissions {
  read: boolean;
  create: boolean;
  update: boolean;
  delete: boolean;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  time: string;
  read: boolean;
  category?: "reminder" | "approval" | "system" | "transaction";
  path?: string;
}

export type DashboardPeriod = "week" | "month" | "quarter";

export interface NavigationItem {
  id: string;
  label: string;
  path?: string;
  enabled: boolean;
  requiredRole?: string[];
  children?: NavigationItem[];
}

export interface NavigationApplication {
  id: string;
  name: string;
  installed: boolean;
  enabled: boolean;
  items: NavigationItem[];
}

export interface WorkspaceConfiguration {
  companyId: string;
  businessType: "Wholesale distributor" | "Retail business" | "Manufacturing";
  name: string;
  description: string;
  applicationIds: string[];
}

export interface DashboardMetric {
  id: string;
  label: string;
  value: number;
  changePercent: number;
  comparisonLabel: string;
  path: string;
}

export interface DashboardSalesPoint {
  label: string;
  revenue: number;
}

export interface DashboardCategory {
  name: string;
  revenue: number;
  sharePercent: number;
}

export interface DashboardTransaction {
  id: string;
  reference: string;
  description: string;
  party: string;
  amount: number;
  status: "Paid" | "Pending" | "Overdue";
  date: string;
  path: string;
}

export interface DashboardActivity {
  id: string;
  title: string;
  description: string;
  due: string;
  path: string;
  category: "approval" | "follow-up" | "inventory";
}

export interface DashboardData {
  metrics: DashboardMetric[];
  revenueSeries: DashboardSalesPoint[];
  salesCategories: DashboardCategory[];
  transactions: DashboardTransaction[];
  activities: DashboardActivity[];
  revenue: number;
  expenses: number;
  netProfit: number;
  inventoryAlerts: number;
  pendingApprovals: number;
}
