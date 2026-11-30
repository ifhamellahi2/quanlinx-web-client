import type { AuthSession, QuanLinxProviders, RestoreSessionResult } from "../contracts";
import { ADMIN_ROLES } from "../../administration/contracts";
import { administrationCatalog } from "../../administration/metadata";
import { administrationProvider } from "../../administration/provider";
import { getAdministrationSnapshot } from "../../administration/state";
import { applicationCatalog } from "../../applications/catalog";
import { applicationProvider } from "../../applications/provider";
import { getConfiguredApplicationIds, toApplicationCatalogEntry } from "../../applications/state";
import { workspaceConfigurations } from "../../applications/workspace-seed";
import { mockEngineProvider } from "../../engine/mock-provider";
import { settingsProvider } from "../../settings/provider";
import { settingsCatalog, defaultSettingValues } from "../../settings/metadata";
import { specializedProvider } from "../../specialized/provider";
import { specializedWorkspaceProvider } from "../../specialized/workspace-provider";
import { visibleSpecializedInterfaces } from "../../specialized/navigation";
import { companyKey, installationKey, readStoredSettingValues } from "../../settings/state";
import type {
  ActionDefinition,
  AppNotification,
  AppSettings,
  Company,
  Contact,
  DashboardData,
  DashboardPeriod,
  DynamicRecord,
  FieldDefinition,
  MenuItem,
  ModelDefinition,
  ModelPermissions,
  NavigationApplication,
  NavigationItem,
  UserProfile,
  ViewDefinition,
} from "../../types/domain";

export const DEMO_AUTH = {
  username: "demo@quanlinx.example",
  password: "SpectrumDemo!24",
  mfaUsername: "samira@quanlinx.example",
  verificationCode: "246810",
  recoveryCode: "QLX-RECOVERY-01",
  resetToken: "demo-reset-token",
  invitationToken: "demo-invite-7b6",
} as const;

const authStorageKey = "quanlinx.mock-auth.session";
const databases = [
  { id: "operations-demo", name: "Operations Demo" },
  { id: "textile-demo", name: "Textile Demo" },
];

const demoContacts: Contact[] = [
  { id: "c-1001", name: "Ayesha Rahman", company: "Mehran Trading Demo", email: "ayesha@mehran.example", phone: "+92 300 000 0101", type: "Customer", status: "Active", balance: 184500, updatedAt: "Today" },
  { id: "c-1002", name: "Hamza Siddiqui", company: "Crescent Looms Demo", email: "hamza@crescent.example", phone: "+92 300 000 0102", type: "Supplier", status: "Active", balance: -72500, updatedAt: "Yesterday" },
  { id: "c-1003", name: "Sana Qureshi", company: "Indus Grain Demo", email: "sana@indusgrain.example", phone: "+92 300 000 0103", type: "Both", status: "Prospect", balance: 0, updatedAt: "20 Nov 2026" },
  { id: "c-1004", name: "Bilal Ahmed", company: "Blue Fig Logistics Demo", email: "bilal@bluefig.example", phone: "+92 300 000 0104", type: "Customer", status: "Active", balance: 96500, updatedAt: "19 Nov 2026" },
  { id: "c-1005", name: "Noor Fatima", company: "Mehrab Supply Demo", email: "noor@mehrab.example", phone: "+92 300 000 0105", type: "Supplier", status: "On hold", balance: -18300, updatedAt: "16 Nov 2026" },
  { id: "c-1006", name: "Omar Farooq", company: "Saffron Works Demo", email: "omar@saffron.example", phone: "+92 300 000 0106", type: "Customer", status: "Prospect", balance: 0, updatedAt: "14 Nov 2026" },
  { id: "c-1007", name: "Mariam Khan", company: "Riverstone Foods Demo", email: "mariam@riverstone.example", phone: "+92 300 000 0107", type: "Both", status: "Active", balance: 212000, updatedAt: "12 Nov 2026" },
  { id: "c-1008", name: "Daniyal Iqbal", company: "Orbit Textile Demo", email: "daniyal@orbit.example", phone: "+92 300 000 0108", type: "Supplier", status: "Active", balance: -45600, updatedAt: "08 Nov 2026" },
  { id: "c-1009", name: "Zara Javed", company: "Northstar Foods Demo", email: "zara@northstar.example", phone: "+92 300 000 0109", type: "Customer", status: "On hold", balance: 0, updatedAt: "04 Nov 2026" },
  { id: "c-1010", name: "Rayan Malik", company: "Kite & Key Demo", email: "rayan@kitekey.example", phone: "+92 300 000 0110", type: "Customer", status: "Active", balance: 57200, updatedAt: "02 Nov 2026" },
];

const fields: FieldDefinition[] = [
  { name: "name", label: "Contact name", type: "char", required: true, readonly: false },
  { name: "email", label: "Email", type: "email", required: false, readonly: false },
  { name: "phone", label: "Phone", type: "phone", required: false, readonly: false },
  { name: "type", label: "Contact type", type: "selection", required: true, readonly: false, options: ["Customer", "Supplier", "Both"] },
  { name: "balance", label: "Balance", type: "money", required: false, readonly: true },
  { name: "supplier_code", label: "Supplier code", type: "char", required: false, readonly: false, visibleWhen: { field: "type", equals: "Supplier" } },
  { name: "statement_enabled", label: "Send monthly statement", type: "boolean", required: false, readonly: false },
  { name: "next_follow_up", label: "Next follow-up", type: "date", required: false, readonly: false },
];

const companies: Company[] = [
  { id: "company-1", name: "Mehran Trading Demo", location: "Karachi, Pakistan", currency: "PKR" },
  { id: "company-2", name: "Northstar Foods Demo", location: "Lahore, Pakistan", currency: "PKR" },
  { id: "company-3", name: "Orbit Textile Demo", location: "Faisalabad, Pakistan", currency: "PKR" },
];

const notifications: AppNotification[] = [
  { id: "n-1", title: "Invoice due tomorrow", message: "INV-2026-084 is due for Mehran Trading Demo.", time: "15 min ago", read: false, category: "reminder", path: "/pending/invoices" },
  { id: "n-2", title: "Purchase approval needed", message: "PO-2026-117 is waiting for your review.", time: "1 hour ago", read: false, category: "approval", path: "/pending/purchases" },
  { id: "n-3", title: "Stock below reorder point", message: "Cotton fabric · 22 units available.", time: "Yesterday", read: false, category: "transaction", path: "/pending/inventory" },
  { id: "n-4", title: "Demo data refreshed", message: "All business records are synthetic demonstration data.", time: "Yesterday", read: true, category: "system" },
];

const models: ModelDefinition[] = [
  { name: "res.partner", label: "Contact", fields },
  { name: "res.company", label: "Company", fields: [{ name: "name", label: "Company name", type: "char", required: true, readonly: false }] },
];

const modelViews: ViewDefinition[] = [
  { model: "res.partner", type: "list", fields: ["name", "company", "email", "type", "status", "balance"] },
  { model: "res.partner", type: "form", fields: ["name", "email", "phone", "type"] },
];

const actions: ActionDefinition[] = [
  { id: "contacts.open", label: "Open contacts", model: "res.partner", kind: "open" },
  { id: "contacts.create", label: "Create contact", model: "res.partner", kind: "create" },
];

type NavigableItem = NavigationItem & { requiredRoles?: string[] };

function navigationItems(items: NavigableItem[], role: string): NavigationApplication["items"] {
  return items.map((item) => {
    const allowed = !item.requiredRoles || item.requiredRoles.includes(role);
    return {
      ...item,
      enabled: item.enabled && allowed,
      requiredRole: item.requiredRoles,
      children: item.children ? navigationItems(item.children, role) : undefined,
    };
  });
}

function createNavigation(companyId: string, role: string): NavigationApplication[] {
  const specializedItems = new Map<string, NavigationApplication["items"]>();
  for (const definition of visibleSpecializedInterfaces(companyId)) {
    const item = { id: `specialized-${definition.id}`, label: definition.label, path: definition.route, enabled: true };
    specializedItems.set(definition.applicationId, [...(specializedItems.get(definition.applicationId) ?? []), item]);
  }
  const applications = applicationCatalog
    .map((metadata) => toApplicationCatalogEntry(metadata, companyId, role))
    .filter((application) => application.accessible && (import.meta.env.DEV || application.id !== "studio"))
    .map((application) => ({
      id: application.id,
      name: application.name,
      installed: application.installed,
      enabled: application.enabled,
      items: [...navigationItems(application.navigation, role), ...(specializedItems.get(application.id) ?? [])],
    }));
  return [
    { id: "dashboard", name: "Dashboard", installed: true, enabled: true, items: [{ id: "dashboard-home", label: "Overview", path: "/", enabled: true }] },
    ...applications,
    ...(role === ADMIN_ROLES.admin ? [{
      id: "administration", name: "Administration", installed: true, enabled: true,
      items: administrationCatalog.navigation.map((item) => ({ id: item.id, label: item.label, path: item.path, enabled: true })),
    }] : []),
    { id: "app-center", name: "Application Center", installed: true, enabled: true, items: [{ id: "app-center-home", label: "Manage applications", path: "/apps", enabled: true }] },
    {
      id: "settings", name: "Settings", installed: true, enabled: true,
      items: [{
        id: "settings-home", label: "Settings Center", path: "/settings", enabled: true,
        children: settingsCatalog
          .filter((category) => !category.applicationId && (!category.requiredRoles?.length || category.requiredRoles.includes(role)))
          .map((category) => ({ id: `settings-${category.id}`, label: category.label, path: `/settings/${category.id}`, enabled: true })),
      }],
    },
  ];
}

function getDashboardData(companyId: string, period: DashboardPeriod): DashboardData {
  const defaults = defaultSettingValues();
  const stored = readStoredSettingValues();
  function settingFlag(id: string, scope: "company" | "installation", applicationId: string): boolean {
    const key = scope === "company" ? companyKey(companyId, applicationId, id) : installationKey(applicationId, id);
    const value = Object.prototype.hasOwnProperty.call(stored, key) ? stored[key] : defaults[id];
    return value === true;
  }
  const isRetail = companyId === "company-2";
  const isManufacturing = companyId === "company-3";
  const factor = period === "week" ? 0.26 : period === "quarter" ? 2.85 : 1;
  const ledgerValues = [160000, 185000, 198000, 207000, 216000, 240000, 265000];
  const baseTransactions = ledgerValues.map((amount, index) => ({
    id: `tx-${index + 1}`,
    reference: `INV-2026-${84 - index}`,
    description: index === 0
      ? isManufacturing ? "Fabric order · LOT-24" : isRetail ? "Daily store sales" : "Wholesale order · SO-2418"
      : index === 1 ? "Monthly supply contract" : index === 2 ? "Regional distribution" : "Goods received and invoiced",
    party: ["Mehran Trading Demo", "Crescent Looms Demo", "Indus Grain Demo", "Blue Fig Logistics Demo"][index % 4],
    amount,
    status: (index === 0 ? "Pending" : index === 2 ? "Overdue" : "Paid") as "Paid" | "Pending" | "Overdue",
    date: ["Today", "Yesterday", "27 Nov", "26 Nov", "25 Nov", "24 Nov", "23 Nov"][index],
    path: index === 2 ? "/pending/sales" : "/pending/invoices",
  }));
  const transactions = baseTransactions.map((transaction) => ({
    ...transaction,
    amount: Math.round(transaction.amount * factor),
  }));
  const revenue = transactions.reduce((sum, transaction) => sum + transaction.amount, 0);
  const expenseRecords = [
    { id: "exp-1", reference: "BILL-2026-201", amount: Math.round(345000 * factor) },
    { id: "exp-2", reference: "BILL-2026-198", amount: Math.round(186000 * factor) },
    { id: "exp-3", reference: "BILL-2026-194", amount: Math.round(93000 * factor) },
  ];
  const expenses = expenseRecords.reduce((sum, record) => sum + record.amount, 0);
  const netProfit = revenue - expenses;
  const salesSeries = [160000, 185000, 198000, 207000, 216000, 240000, 265000]
    .map((amount) => Math.round(amount * factor));
  const labels = period === "week"
    ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    : period === "quarter"
      ? ["Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar"]
      : ["1–4", "5–8", "9–12", "13–16", "17–20", "21–24", "25–30"];
  const categories = isManufacturing
    ? ["Finished goods", "Raw material", "Work in progress"]
    : isRetail
      ? ["Grocery", "Beverages", "Household"]
      : ["Textiles", "Grain", "Household"];
  const categoryValues = [Math.round(revenue * 0.46), Math.round(revenue * 0.32)];
  categoryValues.push(revenue - categoryValues[0] - categoryValues[1]);
  const outstandingReceivables = transactions
    .filter((transaction) => transaction.status !== "Paid")
    .reduce((sum, transaction) => sum + transaction.amount, 0);
  const outstandingPayables = expenseRecords[0].amount + expenseRecords[2].amount;
  return {
    revenue,
    expenses,
    netProfit,
    inventoryAlerts: isRetail ? 3 : isManufacturing ? 8 : 5,
    pendingApprovals: 1,
    metrics: [
      { id: "revenue", label: "Total revenue", value: revenue, changePercent: 12.8, comparisonLabel: "vs previous period", path: "/pending/invoices" },
      { id: "expenses", label: "Total expenses", value: expenses, changePercent: 4.2, comparisonLabel: "vs previous period", path: "/pending/bills" },
      { id: "profit", label: "Net profit", value: netProfit, changePercent: 18.4, comparisonLabel: "vs previous period", path: "/pending/reports" },
      { id: "orders", label: "Sales orders", value: transactions.length, changePercent: 8.6, comparisonLabel: "vs previous period", path: "/pending/sales" },
      { id: "receivables", label: "Outstanding receivables", value: outstandingReceivables, changePercent: -3.1, comparisonLabel: "vs previous period", path: "/pending/invoices" },
      { id: "payables", label: "Outstanding payables", value: outstandingPayables, changePercent: 2.3, comparisonLabel: "vs previous period", path: "/pending/bills" },
      { id: "inventory", label: "Inventory alerts", value: isRetail ? 3 : isManufacturing ? 8 : 5, changePercent: -2.0, comparisonLabel: "below reorder point", path: "/pending/inventory" },
      { id: "approvals", label: "Pending approvals", value: 1, changePercent: 0, comparisonLabel: "needs your review", path: "/pending/approvals" },
    ]
      .filter((metric) => settingFlag("company.dashboard.revenueWidget", "company", "shared") || !["revenue", "profit", "receivables"].includes(metric.id))
      .filter((metric) => settingFlag("company.dashboard.inventoryAlerts", "company", "shared") || metric.id !== "inventory")
      .filter((metric) => settingFlag("company.dashboard.activityWidget", "company", "shared") || metric.id !== "approvals")
      .concat(settingFlag("inventory.warehouses.multiple", "company", "inventory")
        ? [{ id: "warehouses", label: "Active warehouses", value: 3, changePercent: 0, comparisonLabel: "enabled in settings", path: "/data/stock.quant" }]
        : [])
      .concat(settingFlag("inventory.tracking.batches", "company", "inventory")
        ? [{ id: "batches", label: "Batch-tracked products", value: 12, changePercent: 0, comparisonLabel: "enabled in settings", path: "/data/stock.quant" }]
        : [])
      .concat(settingFlag("manufacturing.workOrders.enabled", "company", "manufacturing")
        ? [{ id: "work-orders", label: "Open work orders", value: 4, changePercent: 0, comparisonLabel: "enabled in settings", path: "/data/mrp.production" }]
        : [])
      .concat(settingFlag("sales.discounts.enabled", "company", "sales")
        ? [{ id: "discounts", label: "Discounted orders", value: 2, changePercent: 0, comparisonLabel: "enabled in settings", path: "/data/sale.order" }]
        : []),
    revenueSeries: salesSeries.map((amount, index) => ({ label: labels[index], revenue: amount })),
    salesCategories: categories.map((name, index) => ({
      name,
      revenue: categoryValues[index],
      sharePercent: Math.round((categoryValues[index] / revenue) * 100),
    })),
    transactions,
    activities: [
      { id: "act-1", title: "Approve purchase order", description: "PO-2026-117 · Crescent Looms", due: "Due in 2 hours", path: "/pending/purchases", category: "approval" as const },
      { id: "act-2", title: "Follow up on overdue invoice", description: "INV-2026-079 · Indus Grain", due: "Due today", path: "/pending/invoices", category: "follow-up" as const },
      { id: "act-3", title: "Review reorder suggestion", description: "Cotton fabric · 22 units on hand", due: "Due tomorrow", path: "/pending/inventory", category: "inventory" as const },
    ],
  };
}

export function createMockProvider(): QuanLinxProviders {
  const records = [...demoContacts];
  const inbox = notifications.map((notification) => ({ ...notification }));
  const users: Record<string, UserProfile> = {
    "user-demo": {
      id: "user-demo",
      name: "Demo Workspace User",
      email: DEMO_AUTH.username,
      role: "Workspace member",
    },
    "user-samira": {
      id: "user-samira",
      name: "Samira Hasan",
      email: DEMO_AUTH.mfaUsername,
      role: "Workspace administrator",
    },
  };
  const passwords: Record<string, string> = {
    "user-demo": DEMO_AUTH.password,
    "user-samira": DEMO_AUTH.password,
  };
  let invitedUser: { profile: UserProfile; password: string; activated: boolean } | null = null;
  let currentSession: AuthSession | null = null;
  let recoveryRequested = false;
  let recoveryCodeUsed = false;
  let resetTokenIssued = false;
  const challenges = new Map<string, { userId: string; databaseId: string; rememberMe: boolean }>();

  function createSession(userId: string, databaseId: string): AuthSession {
    const now = Date.now();
    const user = adminUserFor(userId);
    const textileAllowed = Boolean(user?.companyIds.includes("company-3"));
    return {
      userId,
      companyId: databaseId === "textile-demo" && textileAllowed ? "company-3" : user?.defaultCompanyId ?? "company-1",
      databaseId,
      issuedAt: now,
      expiresAt: now + 8 * 60 * 60 * 1000,
    };
  }

  function persistSession(session: AuthSession, rememberMe: boolean) {
    window.localStorage.removeItem(authStorageKey);
    window.sessionStorage.removeItem(authStorageKey);
    const storage = rememberMe ? window.localStorage : window.sessionStorage;
    storage.setItem(authStorageKey, JSON.stringify(session));
    currentSession = session;
  }

  function clearStoredSession() {
    window.localStorage.removeItem(authStorageKey);
    window.sessionStorage.removeItem(authStorageKey);
    currentSession = null;
    challenges.clear();
  }

  function validateSession(value: unknown): value is AuthSession {
    if (!value || typeof value !== "object") return false;
    const session = value as Partial<AuthSession>;
    return typeof session.userId === "string"
      && typeof session.companyId === "string"
      && typeof session.databaseId === "string"
      && typeof session.issuedAt === "number"
      && typeof session.expiresAt === "number";
  }

  function adminUserFor(userId: string) {
    return getAdministrationSnapshot().users.find((user) => user.id === userId);
  }

  function adminUserByEmail(email: string) {
    const normalized = email.trim().toLowerCase();
    return getAdministrationSnapshot().users.find((user) => user.email.toLowerCase() === normalized);
  }

  function canUseCompany(companyId: string): boolean {
    if (!currentSession) return true;
    const user = adminUserFor(currentSession.userId);
    return Boolean(user && user.status === "active" && user.companyIds.includes(companyId));
  }

  function sessionAllowedFor(session: AuthSession): boolean {
    const user = adminUserFor(session.userId);
    if (!user) return session.userId in users || session.userId === invitedUser?.profile.id;
    return user.status === "active" && user.companyIds.includes(session.companyId);
  }

  function toUserProfile(user: { id: string; name: string; email: string; role: string }): UserProfile {
    return { id: user.id, name: user.name, email: user.email, role: user.role };
  }

  return {
    authentication: {
      async getCapabilities() {
        return {
          rememberMe: true,
          requiresDatabaseSelection: true,
          databases: databases.map((database) => ({ ...database })),
          passwordRecovery: true,
          invitations: true,
          twoFactorAuthentication: true,
          recoveryCodes: true,
        };
      },
      async restoreSession(): Promise<RestoreSessionResult> {
        const stored = window.localStorage.getItem(authStorageKey)
          ?? window.sessionStorage.getItem(authStorageKey);
        if (!stored) {
          currentSession = null;
          return { status: "anonymous" };
        }

        let parsed: unknown;
        try {
          parsed = JSON.parse(stored);
        } catch {
          clearStoredSession();
          throw new Error("The saved demo session is unreadable. Sign in again.");
        }
        if (!validateSession(parsed)) {
          clearStoredSession();
          throw new Error("The saved demo session is invalid. Sign in again.");
        }
        if (parsed.expiresAt <= Date.now()) {
          clearStoredSession();
          return { status: "expired" };
        }
        if (!sessionAllowedFor(parsed)) {
          clearStoredSession();
          return { status: "anonymous" };
        }

        currentSession = parsed;
        return { status: "authenticated", session: parsed };
      },
      async signIn({ username, password, rememberMe, databaseId }) {
        const normalizedUsername = username.trim().toLowerCase();
        if (!normalizedUsername || !password) throw new Error("Enter a username and password to continue.");
        if (normalizedUsername === "offline@quanlinx.example") {
          throw new Error("QuanLinx could not connect to the demo authentication service. Check the connection and try again.");
        }
        if (!databases.some((database) => database.id === databaseId)) {
          throw new Error("Choose an available demo database before signing in.");
        }

        const invitedMatch = invitedUser?.profile.email === normalizedUsername ? invitedUser : null;
        const adminMatch = adminUserByEmail(normalizedUsername);
        const matchedUserId = invitedMatch?.profile.id
          ?? adminMatch?.id
          ?? Object.entries(users).find(([, user]) => user.email === normalizedUsername)?.[0];
        const expectedPassword = invitedMatch
          ? invitedMatch.password
          : matchedUserId ? passwords[matchedUserId] ?? DEMO_AUTH.password : undefined;
        if (!matchedUserId || !expectedPassword || password !== expectedPassword) {
          throw new Error("The username or password is incorrect. Check your details and try again.");
        }
        if (matchedUserId === invitedUser?.profile.id && !invitedUser.activated) {
          throw new Error("This invitation has not been activated yet. Finish account activation before signing in.");
        }
        if (adminMatch && adminMatch.status !== "active") {
          throw new Error("This demonstration account is not active. Ask an administrator to reactivate it.");
        }

        if (matchedUserId === "user-samira") {
          const challengeId = `mock-challenge-${Date.now()}`;
          challenges.set(challengeId, { userId: matchedUserId, databaseId, rememberMe });
          return { status: "two-factor-required", challengeId };
        }

        const session = createSession(matchedUserId, databaseId);
        persistSession(session, rememberMe);
        return { status: "authenticated", session };
      },
      async verifyTwoFactor(challengeId, code) {
        const challenge = challenges.get(challengeId);
        if (!challenge) throw new Error("This verification request has expired. Sign in again.");
        if (code !== DEMO_AUTH.verificationCode) throw new Error("That verification code is not valid. Try again.");
        challenges.delete(challengeId);
        const session = createSession(challenge.userId, challenge.databaseId);
        persistSession(session, challenge.rememberMe);
        return session;
      },
      async verifyRecoveryCode(challengeId, code) {
        const challenge = challenges.get(challengeId);
        if (!challenge) throw new Error("This verification request has expired. Sign in again.");
        if (code !== DEMO_AUTH.recoveryCode || recoveryCodeUsed) {
          throw new Error("That recovery code is not valid or has already been used.");
        }
        recoveryCodeUsed = true;
        challenges.delete(challengeId);
        const session = createSession(challenge.userId, challenge.databaseId);
        persistSession(session, challenge.rememberMe);
        return session;
      },
      async requestPasswordRecovery(email) {
        recoveryRequested = Boolean(email.trim());
        resetTokenIssued = recoveryRequested;
      },
      async resetPassword(token, password) {
        if (token !== DEMO_AUTH.resetToken || !resetTokenIssued) {
          throw new Error("This password reset link is invalid or has expired. Request a new one.");
        }
        if (password.length < 12) throw new Error("Choose a password with at least 12 characters.");
        passwords["user-demo"] = password;
        passwords["user-samira"] = password;
        resetTokenIssued = false;
        recoveryRequested = false;
      },
      async getInvitation(token) {
        const invitation = await administrationProvider.getInvitation(token);
        const company = await administrationProvider.getCompany(invitation.companyId);
        return { token, email: invitation.email, companyName: company.name };
      },
      async acceptInvitation(token, name, password) {
        if (name.trim().length < 2) throw new Error("Enter your full name to continue.");
        if (password.length < 12) throw new Error("Choose a password with at least 12 characters.");
        const accepted = await administrationProvider.acceptInvitation(token, name);
        invitedUser = { profile: toUserProfile(accepted), password, activated: false };
      },
      async activateAccount(token) {
        const activated = await administrationProvider.activateInvitation(token);
        if (!invitedUser) invitedUser = { profile: toUserProfile(activated), password: DEMO_AUTH.password, activated: false };
        invitedUser.activated = true;
      },
      async signOut() { clearStoredSession(); },
    },
    sessions: {
      async getActiveSession() {
        return currentSession
          ? { userId: currentSession.userId, companyId: currentSession.companyId }
          : null;
      },
      async setActiveCompany(companyId) {
        if (!currentSession) return;
        const next = { ...currentSession, companyId };
        if (!sessionAllowedFor(next)) return;
        currentSession = next;
        const storage = window.localStorage.getItem(authStorageKey) ? window.localStorage : window.sessionStorage;
        storage.setItem(authStorageKey, JSON.stringify(next));
      },
    },
    users: {
      async getCurrentUser() {
        if (currentSession?.userId === invitedUser?.profile.id && invitedUser) return invitedUser.profile;
        const adminUser = adminUserFor(currentSession?.userId ?? "user-demo");
        if (adminUser) return toUserProfile(adminUser);
        return users[currentSession?.userId ?? "user-demo"];
      },
    },
    companies: {
      async listCompanies() {
        const current = getAdministrationSnapshot().companies
          .filter((company) => company.status === "active")
          .map((company) => ({ id: company.id, name: company.name, location: company.location, currency: company.currency }));
        return current.length ? current : companies;
      },
    },
    applications: applicationProvider,
    menus: {
      async listMenus(companyId = "company-1"): Promise<MenuItem[]> {
        const menuRole = adminUserFor(currentSession?.userId ?? "")?.role ?? "Workspace member";
        return createNavigation(companyId, menuRole).flatMap((application) =>
          application.items.flatMap((item) => item.children
            ? item.children.map((child) => ({ id: child.id, label: child.label, path: child.path ?? "", applicationId: application.id }))
            : [{ id: item.id, label: item.label, path: item.path ?? "", applicationId: application.id }]),
        );
      },
    },
    navigation: {
      async getForCompany(companyId, role): Promise<NavigationApplication[]> {
        if (!canUseCompany(companyId)) return [];
        return createNavigation(companyId, role).map((application) => ({
          ...application,
          items: application.items.map((item) => ({
            ...item,
            children: item.children?.filter((child) =>
              !child.requiredRole || child.requiredRole.includes(role),
            ),
          })),
        }));
      },
    },
    workspaceConfigurations: {
      async listConfigurations() {
        return workspaceConfigurations.map((configuration) => ({
          ...configuration,
          applicationIds: getConfiguredApplicationIds(configuration.companyId),
        }));
      },
    },
    dashboard: {
      async getDashboard(companyId, period) {
        if (!canUseCompany(companyId)) throw new Error("This company is not in your allowed companies.");
        return getDashboardData(companyId, period);
      },
    },
    search: {
      async search(query, companyId, role) {
        const normalized = query.trim().toLowerCase();
        if (!normalized) return [];
        if (!canUseCompany(companyId)) return [];
        const enabledApplicationIds = getConfiguredApplicationIds(companyId);
        const navigation = createNavigation(companyId, role);
        const catalog = await applicationProvider.listApplications(companyId, role);
        const engineModels = await mockEngineProvider.listModels(undefined, companyId, role);
        const matching = (value: string) => value.toLowerCase().includes(normalized);
        const results = [
          ...navigation
            .filter((application) => application.enabled)
            .flatMap((application) => [
              { id: application.id, title: application.name, detail: "Application", category: "Applications" as const, path: application.items[0]?.path ?? "/apps" },
              ...application.items.flatMap((item) => item.children ?? [item])
                .filter((item) => item.enabled && item.path)
                .map((item) => ({ id: item.id, title: item.label, detail: application.name, category: "Applications" as const, path: item.path! })),
            ])
            .filter((result) => matching(`${result.title} ${result.detail}`)),
          ...catalog
            .filter((application) => application.installed)
            .flatMap((application) => [
              { id: `app-detail-${application.id}`, title: application.name, detail: `Application · ${application.category}`, category: "Applications" as const, path: `/apps/${application.id}` },
              { id: `app-config-${application.id}`, title: `Configure ${application.name}`, detail: "Application settings", category: "Actions" as const, path: `/apps/${application.id}/configure` },
            ])
            .filter((result) => matching(`${result.title} ${result.detail}`)),
          ...(role === ADMIN_ROLES.admin
            ? administrationCatalog.navigation.map((item) => ({
              id: item.id,
              title: item.label,
              detail: `Administration · ${item.description}`,
              category: "Administration" as const,
              path: item.path,
            }))
            : [])
            .filter((result) => matching(`${result.title} ${result.detail}`)),
          ...engineModels
            .map((model) => ({ id: `model-${model.id}`, title: model.label, detail: "Record list", category: "Applications" as const, path: `/data/${model.id}` }))
            .filter((result) => matching(`${result.title} ${result.detail}`)),
          ...visibleSpecializedInterfaces(companyId)
            .map((definition) => ({
              id: `specialized-${definition.id}`,
              title: definition.label,
              detail: `${definition.group} · ${definition.description}`,
              category: "Specialized" as const,
              path: definition.route,
            }))
            .filter((result) => matching(`${result.title} ${result.detail}`)),
          ...demoContacts
            .filter((contact) => {
              const inCompany = companyId === "company-1"
                ? demoContacts.indexOf(contact) < 6
                : companyId === "company-2"
                  ? demoContacts.indexOf(contact) >= 5 && demoContacts.indexOf(contact) < 9
                  : demoContacts.indexOf(contact) >= 7;
              return inCompany && matching(`${contact.name} ${contact.company} ${contact.email}`);
            })
            .map((contact) => ({ id: contact.id, title: contact.name, detail: `${contact.company} · Contact`, category: "Customers" as const, path: "/contacts" })),
          ...[
            { id: "product-cotton", title: "Cotton fabric · CTN-034", detail: "22 units · Reorder required", path: "/pending/products" },
            { id: "product-basmati", title: "Basmati rice · BSM-012", detail: "118 bags · In stock", path: "/pending/products" },
          ]
            .filter((product) => enabledApplicationIds.includes("inventory") && matching(`${product.title} ${product.detail}`))
            .map((product) => ({ ...product, category: "Products" as const })),
          ...[
            { id: "doc-po-117", title: "PO-2026-117", detail: "Purchase order · Approval pending", path: "/pending/purchases" },
            { id: "doc-inv-084", title: "INV-2026-084", detail: "Customer invoice · Due tomorrow", path: "/pending/invoices" },
          ]
            .filter((document) => matching(`${document.title} ${document.detail}`))
            .map((document) => ({ ...document, category: "Documents" as const })),
          ...getDashboardData(companyId, "month").transactions
            .filter((transaction) => matching(`${transaction.reference} ${transaction.description} ${transaction.party}`))
            .map((transaction) => ({ id: transaction.id, title: transaction.reference, detail: `${transaction.description} · PKR ${transaction.amount}`, category: "Transactions" as const, path: transaction.path })),
          ...settingsCatalog
            .filter((category) => !category.applicationId || enabledApplicationIds.includes(category.applicationId))
            .filter((category) => !category.requiredRoles?.length || category.requiredRoles.includes(role))
            .map((category) => ({
              id: `settings-${category.id}`,
              title: category.label,
              detail: category.applicationId ? "Application settings" : "Settings category",
              category: "Settings" as const,
              path: `/settings/${category.id}`,
            }))
            .filter((result) => matching(`${result.title} ${result.detail}`)),
          ...[
            { id: "action-create-contact", title: "Create contact", detail: "Available action", path: "/contacts/new" },
            { id: "action-settings", title: "Workspace settings", detail: "Available action", path: "/settings" },
          ]
            .filter((action) => matching(`${action.title} ${action.detail}`))
            .map((action) => ({ ...action, category: "Actions" as const })),
        ];
        return results.slice(0, 20);
      },
    },
    models: {
      async listModels() { return models; },
    },
    fields: {
      async listFields(model) {
        return models.find((definition) => definition.name === model)?.fields ?? [];
      },
    },
    records: {
      async listRecords(model): Promise<DynamicRecord[]> {
        if (model !== "res.partner") return [];
        return records.map((contact) => ({
          id: contact.id,
          model,
          values: { ...contact },
        }));
      },
    },
    contacts: {
      async listContacts() { return records.map((contact) => ({ ...contact })); },
      async createContact(input) {
        const contact: Contact = {
          ...input,
          id: `c-${Date.now()}`,
          updatedAt: "Just now",
        };
        records.unshift(contact);
        return contact;
      },
      async updateContact(id, input) {
        const index = records.findIndex((contact) => contact.id === id);
        if (index < 0) throw new Error("This demo contact could not be found.");
        const updated: Contact = { ...input, id, updatedAt: "Just now" };
        records[index] = updated;
        return updated;
      },
    },
    views: {
      async getView(model, type) {
        const view = modelViews.find((item) => item.model === model && item.type === type);
        if (!view) throw new Error(`No ${type} view is defined for ${model}.`);
        return view;
      },
    },
    actions: {
      async listActions(model): Promise<ActionDefinition[]> {
        return actions.filter((action) => action.model === model);
      },
      async executeAction(actionId) {
        if (!actions.some((action) => action.id === actionId)) throw new Error(`Unknown action: ${actionId}`);
      },
    },
    settings: {
      async getSettings(): Promise<AppSettings> {
        const values = await settingsProvider.getValues({ companyId: "company-1", userId: "user-demo", role: "Workspace member" });
        return {
          locale: String(values["general.regional.language"] ?? "en"),
          timezone: String(values["general.regional.timezone"] ?? "Asia/Karachi"),
          dateFormat: String(values["general.regional.dateFormat"] ?? "dd MMM yyyy"),
          currency: "PKR",
        };
      },
    },
    settingsCenter: settingsProvider,
    administration: administrationProvider,
    specialized: specializedProvider,
    specializedWorkspace: specializedWorkspaceProvider,
    permissions: {
      async getPermissions(model = "res.partner"): Promise<ModelPermissions> {
        const userId = currentSession?.userId ?? "user-demo";
        const companyId = currentSession?.companyId ?? "company-1";
        const permissions = await administrationProvider.getEffectivePermissions(companyId, userId);
        const allows = (id: string) => permissions.some((permission) => permission.permissionId === id && permission.allowed);
        const byModel: Record<string, ModelPermissions> = {
          "res.partner": { read: allows("model.contact.read"), create: allows("model.contact.create"), update: allows("model.contact.write"), delete: allows("model.contact.delete") },
          "sale.order": { read: allows("model.sale.read"), create: allows("model.sale.create"), update: allows("model.sale.confirm"), delete: false },
          "purchase.order": { read: allows("model.purchase.read"), create: allows("model.purchase.approve"), update: allows("model.purchase.approve"), delete: false },
          "stock.move": { read: allows("model.stock.read"), create: allows("model.stock.write"), update: allows("model.stock.write"), delete: false },
          "hr.employee": { read: allows("model.hr.read"), create: false, update: false, delete: false },
        };
        return byModel[model] ?? { read: true, create: true, update: true, delete: false };
      },
    },
    notifications: {
      async listNotifications() { return inbox.map((notification) => ({ ...notification })); },
      async markRead(notificationId) {
        const notification = inbox.find((item) => item.id === notificationId);
        if (notification) notification.read = true;
      },
      async markAllRead() {
        inbox.forEach((notification) => { notification.read = true; });
      },
    },
  };
}

export const mockProvider = createMockProvider();
