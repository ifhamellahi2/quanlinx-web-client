import { ADMIN_ROLES, type AdministrationSnapshot, type AdminCompany, type AdminGroup, type AdminInvitation, type AdminRole, type AdminSession, type AdminUser, type AuditEvent, type OrganizationUnit, type PermissionDefinition, type PermissionGrant, type RecordRule } from "./contracts";
import { parseAdministrationCatalog } from "./schema";

const allCompanies = ["company-1", "company-2", "company-3"];
const iso = (day: number) => `2026-11-${String(day).padStart(2, "0")}T09:00:00.000Z`;

export const administrationCatalog = parseAdministrationCatalog({
  navigation: [
    { id: "admin-users", label: "Users", path: "/admin/users", description: "People, roles, groups and company access.", requiredRoles: [ADMIN_ROLES.admin] },
    { id: "admin-invitations", label: "Invitations", path: "/admin/invitations", description: "Pending, accepted, expired and cancelled invitations.", requiredRoles: [ADMIN_ROLES.admin] },
    { id: "admin-companies", label: "Companies", path: "/admin/companies", description: "Profiles, hierarchy and allowed users.", requiredRoles: [ADMIN_ROLES.admin] },
    { id: "admin-organization", label: "Organizational structure", path: "/admin/organization", description: "Branches, departments, business units and warehouses.", requiredRoles: [ADMIN_ROLES.admin] },
    { id: "admin-roles", label: "Roles and groups", path: "/admin/roles", description: "Demonstration roles, groups and inheritance.", requiredRoles: [ADMIN_ROLES.admin] },
    { id: "admin-permissions", label: "Access permissions", path: "/admin/permissions", description: "Direct, inherited, effective and feature-dependent access.", requiredRoles: [ADMIN_ROLES.admin] },
    { id: "admin-security", label: "Security", path: "/admin/security", description: "Mock security posture, sign-in history and recovery status.", requiredRoles: [ADMIN_ROLES.admin] },
    { id: "admin-sessions", label: "Active sessions", path: "/admin/security/sessions", description: "Mock sign-in activity and session termination.", requiredRoles: [ADMIN_ROLES.admin] },
    { id: "admin-audit", label: "Audit log", path: "/admin/audit", description: "Simulated administrative activity history.", requiredRoles: [ADMIN_ROLES.admin] },
  ],
  unitKinds: [
    { id: "branch", label: "Branch", description: "A company operating location, distinct from a warehouse." },
    { id: "department", label: "Department", description: "A functional team with a manager and employee assignments." },
    { id: "business_unit", label: "Business unit", description: "An organizational grouping used for reporting concepts." },
    { id: "warehouse", label: "Warehouse", description: "An inventory location, not an organizational department." },
  ],
  recordRuleConcepts: [
    { id: "own-records", label: "Own records only", description: "Illustrative rule scoped to records created by the user." },
    { id: "assigned-records", label: "Assigned records", description: "Illustrative rule scoped to records assigned to the user." },
    { id: "department-records", label: "Department-specific records", description: "Illustrative rule scoped to an organizational department." },
    { id: "company-records", label: "Company-specific records", description: "Illustrative rule scoped to the active company." },
    { id: "allowed-companies", label: "Allowed-company records", description: "Illustrative rule scoped to all companies allowed for the user." },
    { id: "authorized-records", label: "All authorized records", description: "Illustrative broad scope within already authorized models." },
    { id: "conditional-filter", label: "Structured conditional filter", description: "Illustrative structured condition; no code is executed." },
  ],
});

export const ADMIN_PERMISSION_DEFINITIONS: PermissionDefinition[] = [
  { id: "app.sales", label: "Sales application", category: "Applications", kind: "application", applicationId: "sales", requiresFeature: "sales", description: "Mock access to installed Sales views." },
  { id: "app.accounting", label: "Accounting application", category: "Applications", kind: "application", applicationId: "accounting", requiresFeature: "accounting", description: "Mock access to installed Accounting views." },
  { id: "app.inventory", label: "Inventory application", category: "Applications", kind: "application", applicationId: "inventory", requiresFeature: "inventory", description: "Mock access to installed Inventory views." },
  { id: "app.hr", label: "Employees application", category: "Applications", kind: "application", applicationId: "employees", requiresFeature: "employees", description: "Mock access to installed HR views." },
  { id: "model.contact.read", label: "Read contacts", category: "Records", kind: "model", model: "res.partner", action: "read", description: "View demonstration contact records." },
  { id: "model.contact.create", label: "Create contacts", category: "Records", kind: "model", model: "res.partner", action: "create", description: "Create demonstration contact records." },
  { id: "model.contact.write", label: "Edit contacts", category: "Records", kind: "model", model: "res.partner", action: "write", description: "Edit demonstration contact records." },
  { id: "model.contact.delete", label: "Delete contacts", category: "Records", kind: "model", model: "res.partner", action: "delete", description: "Remove demonstration contact records." },
  { id: "model.sale.read", label: "Read sales orders", category: "Records", kind: "model", model: "sale.order", action: "read", description: "View demonstration sales orders." },
  { id: "model.sale.create", label: "Create sales orders", category: "Records", kind: "model", model: "sale.order", action: "create", description: "Create demonstration sales orders." },
  { id: "model.sale.confirm", label: "Confirm sales orders", category: "Records", kind: "business_action", model: "sale.order", action: "confirm", description: "Run the mock confirmation action." },
  { id: "model.purchase.read", label: "Read purchase orders", category: "Records", kind: "model", model: "purchase.order", action: "read", description: "View demonstration purchase orders." },
  { id: "model.purchase.approve", label: "Approve purchase orders", category: "Records", kind: "business_action", model: "purchase.order", action: "approve", description: "Run the mock approval action." },
  { id: "model.stock.read", label: "Read stock moves", category: "Records", kind: "model", model: "stock.move", action: "read", description: "View demonstration stock operations." },
  { id: "model.stock.write", label: "Process stock moves", category: "Records", kind: "model", model: "stock.move", action: "write", description: "Process demonstration stock operations." },
  { id: "model.hr.read", label: "Read employee records", category: "Records", kind: "model", model: "hr.employee", action: "read", description: "View demonstration employee records." },
  { id: "report.financial", label: "Financial reports", category: "Reports", kind: "report", action: "financial", description: "Open illustrative financial reports." },
  { id: "report.sales", label: "Sales reports", category: "Reports", kind: "report", action: "sales", description: "Open illustrative sales reports." },
  { id: "report.inventory", label: "Inventory reports", category: "Reports", kind: "report", action: "inventory", description: "Open illustrative inventory reports." },
  { id: "admin.users.read", label: "View users", category: "Administration", kind: "administrative", action: "users.read", description: "View mock user administration." },
  { id: "admin.users.write", label: "Manage users", category: "Administration", kind: "administrative", action: "users.write", description: "Create, edit and change mock user status." },
  { id: "admin.companies.write", label: "Manage companies", category: "Administration", kind: "administrative", action: "companies.write", description: "Create and edit simulated company records." },
  { id: "admin.roles.write", label: "Manage roles and groups", category: "Administration", kind: "administrative", action: "roles.write", description: "Create and edit demonstration roles and groups." },
  { id: "admin.permissions.write", label: "Manage permissions", category: "Administration", kind: "administrative", action: "permissions.write", description: "Review and change mock permission grants." },
  { id: "admin.security.manage", label: "Manage security sessions", category: "Administration", kind: "administrative", action: "security.manage", description: "Review and terminate mock sessions." },
  { id: "admin.audit.read", label: "Read audit log", category: "Administration", kind: "administrative", action: "audit.read", description: "View simulated audit events." },
];

const roles: AdminRole[] = [
  { id: "role-admin", name: ADMIN_ROLES.admin, description: "Full mock administration access in this demonstration.", kind: "system", applicationIds: ["sales", "inventory", "accounting", "employees"], archived: false, userIds: ["user-samira"] },
  { id: "role-owner", name: ADMIN_ROLES.owner, description: "Business ownership overview with broad reporting access.", kind: "system", applicationIds: ["sales", "inventory", "accounting"], archived: false, userIds: [] },
  { id: "role-finance-manager", name: ADMIN_ROLES.financeManager, description: "Finance oversight and approval concepts.", kind: "system", applicationIds: ["accounting", "invoicing"], archived: false, userIds: ["user-danish"] },
  { id: "role-accountant", name: ADMIN_ROLES.accountant, description: "Accounting and invoice work with read-only sales visibility.", kind: "system", applicationIds: ["accounting", "invoicing"], archived: false, userIds: ["user-ayesha"] },
  { id: "role-sales-manager", name: ADMIN_ROLES.salesManager, description: "Sales team oversight and confirmation concepts.", kind: "system", applicationIds: ["sales", "crm"], archived: false, userIds: [] },
  { id: "role-salesperson", name: ADMIN_ROLES.sales, description: "Create and manage assigned sales documents.", kind: "system", applicationIds: ["sales", "crm"], archived: false, userIds: ["user-bilal"] },
  { id: "role-purchase-manager", name: ADMIN_ROLES.purchaseManager, description: "Purchase approval and supplier concepts.", kind: "system", applicationIds: ["purchase"], archived: false, userIds: ["user-farah"] },
  { id: "role-warehouse-manager", name: ADMIN_ROLES.warehouseManager, description: "Warehouse operations and stock moves.", kind: "system", applicationIds: ["inventory"], archived: false, userIds: [] },
  { id: "role-warehouse-staff", name: ADMIN_ROLES.warehouse, description: "Process stock operations in assigned warehouses.", kind: "system", applicationIds: ["inventory"], archived: false, userIds: ["user-chen"] },
  { id: "role-manufacturing-manager", name: ADMIN_ROLES.manufacturingManager, description: "Manufacturing orders and work order concepts.", kind: "system", applicationIds: ["manufacturing"], archived: false, userIds: [] },
  { id: "role-production-operator", name: ADMIN_ROLES.productionOperator, description: "Production operations without administrative access.", kind: "system", applicationIds: ["manufacturing"], archived: false, userIds: ["user-ghulam"] },
  { id: "role-hr-manager", name: ADMIN_ROLES.hrManager, description: "Employee and time-off concepts.", kind: "system", applicationIds: ["employees"], archived: false, userIds: ["user-elif"] },
  { id: "role-employee", name: ADMIN_ROLES.employee, description: "General workspace access for internal staff.", kind: "system", applicationIds: [], archived: false, userIds: ["user-demo", "user-imran"] },
  { id: "role-auditor", name: ADMIN_ROLES.auditor, description: "Read-only demonstration review access.", kind: "system", applicationIds: [], archived: false, userIds: ["user-hina"] },
];

const groups: AdminGroup[] = [
  { id: "group-administrators", name: "Administrators", description: "Mock administrative group.", parentIds: [], userIds: ["user-samira"], roleIds: ["role-admin"], companyIds: allCompanies, archived: false },
  { id: "group-managers", name: "Managers", description: "Parent group for management concepts.", parentIds: [], userIds: ["user-danish", "user-farah"], roleIds: ["role-finance-manager", "role-purchase-manager"], companyIds: allCompanies, archived: false },
  { id: "group-finance", name: "Finance", description: "Inherits manager access concepts.", parentIds: ["group-managers"], userIds: ["user-ayesha"], roleIds: ["role-accountant"], companyIds: ["company-1", "company-3"], archived: false },
  { id: "group-sales", name: "Sales", description: "Inherits manager access concepts.", parentIds: ["group-managers"], userIds: ["user-bilal"], roleIds: ["role-salesperson", "role-sales-manager"], companyIds: ["company-1", "company-2"], archived: false },
  { id: "group-warehouse", name: "Warehouse", description: "Inventory operations group.", parentIds: [], userIds: ["user-chen"], roleIds: ["role-warehouse-staff", "role-warehouse-manager"], companyIds: ["company-1", "company-3"], archived: false },
  { id: "group-hr", name: "Human resources", description: "Employee administration concepts.", parentIds: [], userIds: ["user-elif"], roleIds: ["role-hr-manager"], companyIds: ["company-2"], archived: false },
  { id: "group-employees", name: "Employees", description: "Baseline internal user group.", parentIds: [], userIds: ["user-demo", "user-imran", "user-ghulam", "user-javeria"], roleIds: ["role-employee"], companyIds: allCompanies, archived: false },
  { id: "group-readonly", name: "Read-only reviewers", description: "Review group without write grants.", parentIds: [], userIds: ["user-hina"], roleIds: ["role-auditor"], companyIds: allCompanies, archived: false },
];

const grants: PermissionGrant[] = [
  ...ADMIN_PERMISSION_DEFINITIONS.filter((permission) => permission.category === "Administration").map((permission) => ({ subjectId: "role-admin", permissionId: permission.id, effect: "allow" as const })),
  ...ADMIN_PERMISSION_DEFINITIONS.filter((permission) => permission.category !== "Administration").map((permission) => ({ subjectId: "role-admin", permissionId: permission.id, effect: "allow" as const })),
  { subjectId: "role-owner", permissionId: "report.financial", effect: "allow" },
  { subjectId: "role-owner", permissionId: "report.sales", effect: "allow" },
  { subjectId: "role-finance-manager", permissionId: "report.financial", effect: "allow" },
  { subjectId: "role-finance-manager", permissionId: "model.purchase.approve", effect: "allow" },
  { subjectId: "role-accountant", permissionId: "app.accounting", effect: "allow" },
  { subjectId: "role-accountant", permissionId: "report.financial", effect: "allow" },
  { subjectId: "role-accountant", permissionId: "model.contact.read", effect: "allow" },
  { subjectId: "role-accountant", permissionId: "model.sale.read", effect: "allow" },
  { subjectId: "role-sales-manager", permissionId: "app.sales", effect: "allow" },
  { subjectId: "role-sales-manager", permissionId: "report.sales", effect: "allow" },
  { subjectId: "role-sales-manager", permissionId: "model.sale.confirm", effect: "allow" },
  { subjectId: "role-salesperson", permissionId: "app.sales", effect: "allow" },
  { subjectId: "role-salesperson", permissionId: "model.contact.read", effect: "allow" },
  { subjectId: "role-salesperson", permissionId: "model.contact.create", effect: "allow" },
  { subjectId: "role-salesperson", permissionId: "model.sale.read", effect: "allow" },
  { subjectId: "role-salesperson", permissionId: "model.sale.create", effect: "allow" },
  { subjectId: "role-purchase-manager", permissionId: "model.purchase.read", effect: "allow" },
  { subjectId: "role-purchase-manager", permissionId: "model.purchase.approve", effect: "allow" },
  { subjectId: "role-warehouse-manager", permissionId: "app.inventory", effect: "allow" },
  { subjectId: "role-warehouse-manager", permissionId: "report.inventory", effect: "allow" },
  { subjectId: "role-warehouse-staff", permissionId: "app.inventory", effect: "allow" },
  { subjectId: "role-warehouse-staff", permissionId: "model.stock.read", effect: "allow" },
  { subjectId: "role-warehouse-staff", permissionId: "model.stock.write", effect: "allow" },
  { subjectId: "role-manufacturing-manager", permissionId: "report.inventory", effect: "allow" },
  { subjectId: "role-production-operator", permissionId: "app.inventory", effect: "allow" },
  { subjectId: "role-hr-manager", permissionId: "app.hr", effect: "allow" },
  { subjectId: "role-hr-manager", permissionId: "model.hr.read", effect: "allow" },
  { subjectId: "role-employee", permissionId: "model.contact.read", effect: "allow" },
  { subjectId: "role-employee", permissionId: "model.contact.create", effect: "allow" },
  { subjectId: "role-employee", permissionId: "model.contact.write", effect: "allow" },
  { subjectId: "role-employee", permissionId: "model.contact.delete", effect: "deny" },
  { subjectId: "role-employee", permissionId: "model.sale.read", effect: "allow" },
  { subjectId: "role-employee", permissionId: "model.sale.create", effect: "allow" },
  { subjectId: "role-employee", permissionId: "model.purchase.read", effect: "allow" },
  { subjectId: "role-employee", permissionId: "model.stock.read", effect: "allow" },
  { subjectId: "role-employee", permissionId: "model.stock.write", effect: "allow" },
  { subjectId: "role-auditor", permissionId: "model.contact.read", effect: "allow" },
  { subjectId: "role-auditor", permissionId: "model.sale.read", effect: "allow" },
  { subjectId: "role-auditor", permissionId: "model.contact.create", effect: "deny" },
  { subjectId: "group-managers", permissionId: "report.sales", effect: "allow" },
];

type SeedUser = Omit<AdminUser, "twoFactorEnabled" | "recoveryConfigured" | "passwordResetRequired" | "loginNotifications">;

function withSecurity(user: SeedUser): AdminUser {
  return {
    ...user,
    twoFactorEnabled: user.id === "user-samira",
    recoveryConfigured: user.id === "user-samira",
    passwordResetRequired: false,
    loginNotifications: ["user-samira", "user-danish", "user-elif"].includes(user.id),
  };
}

const seedUsers: SeedUser[] = [
  { id: "user-demo", name: "Demo Workspace User", email: "demo@quanlinx.example", role: ADMIN_ROLES.member, username: "demo@quanlinx.example", phone: "+92 300 000 0101", jobTitle: "Operations Coordinator", department: "Operations", employeeId: "EMP-001", defaultCompanyId: "company-1", companyIds: allCompanies, roleIds: ["role-employee"], groupIds: ["group-employees"], language: "English", timezone: "Asia/Karachi", status: "active", lastSignInAt: iso(30), preferences: { "dashboard.compact": true, language: "English" } },
  { id: "user-samira", name: "Samira Hasan", email: "samira@quanlinx.example", role: ADMIN_ROLES.admin, username: "samira@quanlinx.example", phone: "+92 300 000 0102", jobTitle: "System Administrator", department: "Information Technology", employeeId: "EMP-002", defaultCompanyId: "company-1", companyIds: allCompanies, roleIds: ["role-admin"], groupIds: ["group-administrators"], language: "English", timezone: "Asia/Karachi", status: "active", lastSignInAt: iso(30), preferences: { "notifications.security": true, language: "English" } },
  { id: "user-aamina", name: "Amina Rahman", email: "amina@mehran.example", role: ADMIN_ROLES.sales, username: "amina@mehran.example", phone: "+92 300 000 0103", jobTitle: "Sales Executive", department: "Sales", defaultCompanyId: "company-1", companyIds: ["company-1"], roleIds: ["role-salesperson"], groupIds: ["group-sales"], language: "English", timezone: "Asia/Karachi", status: "invited", invitationStatus: "pending", preferences: {} },
  { id: "user-ayesha", name: "Ayesha Khan", email: "ayesha@mehran.example", role: ADMIN_ROLES.accountant, username: "ayesha@mehran.example", phone: "+92 300 000 0104", jobTitle: "Accountant", department: "Finance", employeeId: "EMP-004", defaultCompanyId: "company-1", companyIds: ["company-1", "company-3"], roleIds: ["role-accountant"], groupIds: ["group-finance"], language: "English", timezone: "Asia/Karachi", status: "active", lastSignInAt: iso(29), preferences: { "notifications.finance": true } },
  { id: "user-bilal", name: "Bilal Ahmed", email: "bilal@mehran.example", role: ADMIN_ROLES.sales, username: "bilal@mehran.example", phone: "+92 300 000 0105", jobTitle: "Sales Executive", department: "Sales", employeeId: "EMP-005", defaultCompanyId: "company-1", companyIds: ["company-1", "company-2"], roleIds: ["role-salesperson"], groupIds: ["group-sales"], language: "English", timezone: "Asia/Karachi", status: "active", lastSignInAt: iso(28), preferences: {} },
  { id: "user-chen", name: "Chen Iqbal", email: "chen@mehran.example", role: ADMIN_ROLES.warehouse, username: "chen@mehran.example", phone: "+92 300 000 0106", jobTitle: "Warehouse Associate", department: "Inventory", employeeId: "EMP-006", defaultCompanyId: "company-1", companyIds: ["company-1", "company-3"], roleIds: ["role-warehouse-staff"], groupIds: ["group-warehouse"], language: "English", timezone: "Asia/Karachi", status: "active", lastSignInAt: iso(27), preferences: {} },
  { id: "user-danish", name: "Danish Malik", email: "danish@mehran.example", role: ADMIN_ROLES.financeManager, username: "danish@mehran.example", phone: "+92 300 000 0107", jobTitle: "Finance Manager", department: "Finance", employeeId: "EMP-007", defaultCompanyId: "company-3", companyIds: ["company-1", "company-3"], roleIds: ["role-finance-manager"], groupIds: ["group-managers"], language: "English", timezone: "Asia/Karachi", status: "active", lastSignInAt: iso(26), preferences: {} },
  { id: "user-elif", name: "Elif Yousuf", email: "elif@northstar.example", role: ADMIN_ROLES.hrManager, username: "elif@northstar.example", phone: "+92 300 000 0108", jobTitle: "HR Manager", department: "Human Resources", employeeId: "EMP-008", defaultCompanyId: "company-2", companyIds: ["company-2"], roleIds: ["role-hr-manager"], groupIds: ["group-hr"], language: "English", timezone: "Asia/Karachi", status: "active", lastSignInAt: iso(25), preferences: {} },
  { id: "user-farah", name: "Farah Najeeb", email: "farah@orbit.example", role: ADMIN_ROLES.purchaseManager, username: "farah@orbit.example", phone: "+92 300 000 0109", jobTitle: "Purchase Manager", department: "Purchasing", employeeId: "EMP-009", defaultCompanyId: "company-3", companyIds: ["company-3"], roleIds: ["role-purchase-manager"], groupIds: ["group-managers"], language: "English", timezone: "Asia/Karachi", status: "active", lastSignInAt: iso(24), preferences: {} },
  { id: "user-ghulam", name: "Ghulam Abbas", email: "ghulam@orbit.example", role: ADMIN_ROLES.productionOperator, username: "ghulam@orbit.example", phone: "+92 300 000 0110", jobTitle: "Production Operator", department: "Manufacturing", employeeId: "EMP-010", defaultCompanyId: "company-3", companyIds: ["company-3"], roleIds: ["role-production-operator"], groupIds: ["group-employees"], language: "English", timezone: "Asia/Karachi", status: "active", lastSignInAt: iso(23), preferences: {} },
  { id: "user-hina", name: "Hina Qureshi", email: "hina@mehran.example", role: ADMIN_ROLES.auditor, username: "hina@mehran.example", phone: "+92 300 000 0111", jobTitle: "Internal Auditor", department: "Audit", employeeId: "EMP-011", defaultCompanyId: "company-1", companyIds: allCompanies, roleIds: ["role-auditor"], groupIds: ["group-readonly"], language: "English", timezone: "Asia/Karachi", status: "active", lastSignInAt: iso(22), preferences: {} },
  { id: "user-imran", name: "Imran Sheikh", email: "imran@northstar.example", role: ADMIN_ROLES.employee, username: "imran@northstar.example", phone: "+92 300 000 0112", jobTitle: "Sales Assistant", department: "Sales", employeeId: "EMP-012", defaultCompanyId: "company-2", companyIds: ["company-2"], roleIds: ["role-employee"], groupIds: ["group-employees"], language: "English", timezone: "Asia/Karachi", status: "inactive", lastSignInAt: iso(12), preferences: {} },
  { id: "user-javeria", name: "Javeria Noor", email: "javeria@mehran.example", role: ADMIN_ROLES.employee, username: "javeria@mehran.example", phone: "+92 300 000 0113", jobTitle: "Administrative Assistant", department: "Operations", employeeId: "EMP-013", defaultCompanyId: "company-1", companyIds: ["company-1"], roleIds: ["role-employee"], groupIds: ["group-employees"], language: "English", timezone: "Asia/Karachi", status: "archived", lastSignInAt: iso(2), preferences: {} },
];

const users: AdminUser[] = seedUsers.map(withSecurity);

const invitations: AdminInvitation[] = [
  { id: "invite-demo", token: "demo-invite-7b6", email: "amina@mehran.example", fullName: "Amina Rahman", companyId: "company-1", defaultCompanyId: "company-1", allowedCompanyIds: ["company-1"], roleId: "role-salesperson", groupIds: ["group-sales"], status: "pending", createdAt: iso(28), expiresAt: iso(5), note: "Demo invitation for the Phase 02 acceptance flow." },
  { id: "invite-expired", token: "demo-invite-expired", email: "usman@mehran.example", companyId: "company-1", defaultCompanyId: "company-1", allowedCompanyIds: ["company-1"], roleId: "role-employee", groupIds: ["group-employees"], status: "expired", createdAt: iso(1), expiresAt: iso(2), note: "Expired demonstration invitation." },
  { id: "invite-cancelled", token: "demo-invite-cancelled", email: "sana@northstar.example", companyId: "company-2", defaultCompanyId: "company-2", allowedCompanyIds: ["company-2"], roleId: "role-hr-manager", groupIds: ["group-hr"], status: "cancelled", createdAt: iso(4), expiresAt: iso(11), note: "Cancelled demonstration invitation." },
];

const companies: AdminCompany[] = [
  { id: "company-1", name: "Mehran Trading Demo", location: "Karachi, Pakistan", currency: "PKR", status: "active", registrationNumber: "REG-KHI-001", taxReference: "NTN-40112026", address: "12 Harbour Road, Karachi", contactEmail: "office@mehran.example", phone: "+92 21 0000 0101", defaultCurrency: "PKR", language: "English", timezone: "Asia/Karachi", initials: "MT", allowedUserIds: users.filter((user) => user.companyIds.includes("company-1")).map((user) => user.id), createdAt: iso(1) },
  { id: "company-2", name: "Northstar Foods Demo", location: "Lahore, Pakistan", currency: "PKR", parentCompanyId: "company-1", status: "active", registrationNumber: "REG-LHE-014", taxReference: "NTN-77452026", address: "8 Garden Boulevard, Lahore", contactEmail: "office@northstar.example", phone: "+92 42 0000 0102", defaultCurrency: "PKR", language: "English", timezone: "Asia/Karachi", initials: "NF", allowedUserIds: users.filter((user) => user.companyIds.includes("company-2")).map((user) => user.id), createdAt: iso(2) },
  { id: "company-3", name: "Orbit Textile Demo", location: "Faisalabad, Pakistan", currency: "PKR", parentCompanyId: "company-1", status: "active", registrationNumber: "REG-FSD-027", taxReference: "NTN-91832026", address: "31 Mill Street, Faisalabad", contactEmail: "office@orbit.example", phone: "+92 41 0000 0103", defaultCurrency: "PKR", language: "English", timezone: "Asia/Karachi", initials: "OT", allowedUserIds: users.filter((user) => user.companyIds.includes("company-3")).map((user) => user.id), createdAt: iso(3) },
];

const units: OrganizationUnit[] = [
  { id: "unit-karachi", companyId: "company-1", kind: "branch", name: "Karachi Branch", userIds: ["user-demo", "user-samira", "user-aamina", "user-bilal"], description: "Primary trading branch." },
  { id: "unit-sales", companyId: "company-1", kind: "department", name: "Sales Department", parentId: "unit-karachi", managerId: "user-bilal", userIds: ["user-aamina", "user-bilal"], description: "Sales team under Karachi Branch." },
  { id: "unit-finance", companyId: "company-1", kind: "department", name: "Finance Department", parentId: "unit-karachi", managerId: "user-danish", userIds: ["user-ayesha", "user-danish"], description: "Finance and accounting team." },
  { id: "unit-main-warehouse", companyId: "company-1", kind: "warehouse", name: "Main Warehouse", parentId: "unit-karachi", managerId: "user-chen", userIds: ["user-chen"], description: "Inventory location, separate from departments." },
  { id: "unit-distribution", companyId: "company-1", kind: "business_unit", name: "Distribution Unit", userIds: ["user-demo"], description: "Reporting business unit." },
  { id: "unit-lahore", companyId: "company-2", kind: "branch", name: "Lahore Branch", userIds: ["user-elif", "user-imran"], description: "Northern retail branch." },
  { id: "unit-hr", companyId: "company-2", kind: "department", name: "Human Resources", parentId: "unit-lahore", managerId: "user-elif", userIds: ["user-elif"], description: "HR department." },
  { id: "unit-textile", companyId: "company-3", kind: "branch", name: "Textile Plant", userIds: ["user-farah", "user-ghulam"], description: "Manufacturing branch." },
  { id: "unit-production", companyId: "company-3", kind: "department", name: "Production Department", parentId: "unit-textile", managerId: "user-farah", userIds: ["user-ghulam"], description: "Production team." },
  { id: "unit-fabric-store", companyId: "company-3", kind: "warehouse", name: "Fabric Store", parentId: "unit-textile", userIds: ["user-chen"], description: "Raw material warehouse." },
];

const recordRules: RecordRule[] = [
  { id: "rule-own", name: "Own sales orders", description: "Concept: users see sales orders they created.", concept: "own-records", model: "sale.order", companyScope: "current", demoOnly: true },
  { id: "rule-assigned", name: "Assigned opportunities", description: "Concept: opportunities assigned to the current user.", concept: "assigned-records", model: "crm.lead", companyScope: "current", demoOnly: true },
  { id: "rule-department", name: "Department expenses", description: "Concept: expenses in the user's organizational department.", concept: "department-records", model: "hr.expense", companyScope: "current", demoOnly: true },
  { id: "rule-company", name: "Company invoices", description: "Concept: invoices scoped to the active company.", concept: "company-records", model: "account.move", companyScope: "current", demoOnly: true },
  { id: "rule-allowed", name: "Allowed company stock", description: "Concept: stock records across allowed companies.", concept: "allowed-companies", model: "stock.move", companyScope: "allowed", demoOnly: true },
  { id: "rule-authorized", name: "All authorized contacts", description: "Concept: contacts within already authorized models.", concept: "authorized-records", model: "res.partner", companyScope: "all-authorized", demoOnly: true },
  { id: "rule-conditional", name: "Approved purchase orders", description: "Concept: structured filter for demonstration only.", concept: "conditional-filter", model: "purchase.order", companyScope: "current", condition: { kind: "field", field: "state", operator: "eq", value: "approved" }, demoOnly: true },
];

const sessions: AdminSession[] = [
  { id: "session-demo", userId: "user-demo", companyId: "company-1", device: "Chrome · Windows", location: "Karachi, Pakistan", startedAt: iso(30), expiresAt: iso(31), mfa: false, current: true, revoked: false },
  { id: "session-samira", userId: "user-samira", companyId: "company-1", device: "Edge · Windows", location: "Karachi, Pakistan", startedAt: iso(30), expiresAt: iso(31), mfa: true, current: false, revoked: false },
  { id: "session-bilal", userId: "user-bilal", companyId: "company-2", device: "Safari · iPad", location: "Lahore, Pakistan", startedAt: iso(29), expiresAt: iso(30), mfa: false, current: false, revoked: false },
  { id: "session-aamina", userId: "user-aamina", companyId: "company-1", device: "Chrome · Android", location: "Karachi, Pakistan", startedAt: iso(28), expiresAt: iso(29), mfa: false, current: false, revoked: false },
  { id: "session-hina", userId: "user-hina", companyId: "company-3", device: "Firefox · Linux", location: "Faisalabad, Pakistan", startedAt: iso(27), expiresAt: iso(28), mfa: true, current: false, revoked: false },
];

const audit: AuditEvent[] = [
  { id: "audit-1", timestamp: iso(30), actorId: "user-samira", action: "Signed in", resourceType: "session", resourceId: "session-demo", companyId: "company-1", result: "success", summary: "Demo session started with two-factor verification.", simulated: true },
  { id: "audit-2", timestamp: iso(29), actorId: "user-samira", action: "Created user", resourceType: "user", resourceId: "user-aamina", companyId: "company-1", result: "success", summary: "Invitation prepared for Amina Rahman.", simulated: true },
  { id: "audit-3", timestamp: iso(28), actorId: "user-samira", action: "Updated role", resourceType: "role", resourceId: "role-salesperson", companyId: "company-1", result: "success", summary: "Sales records access reviewed.", simulated: true, before: { confirmOrders: false }, after: { confirmOrders: false } },
  { id: "audit-4", timestamp: iso(27), actorId: "user-danish", action: "Approved purchase", resourceType: "purchase.order", resourceId: "PO-2026-117", companyId: "company-3", result: "success", summary: "Mock approval recorded for a demonstration purchase order.", simulated: true },
  { id: "audit-5", timestamp: iso(26), actorId: "user-samira", action: "Changed company access", resourceType: "company", resourceId: "company-2", companyId: "company-2", result: "warning", summary: "Allowed companies reviewed for two users.", simulated: true },
  { id: "audit-6", timestamp: iso(25), actorId: "user-samira", action: "Blocked deactivation", resourceType: "user", resourceId: "user-samira", companyId: "company-1", result: "failure", summary: "Self-deactivation was prevented by a mock safeguard.", simulated: true },
  { id: "audit-7", timestamp: iso(24), actorId: "user-elif", action: "Updated employee", resourceType: "hr.employee", resourceId: "EMP-008", companyId: "company-2", result: "success", summary: "Department assignment changed in demonstration data.", simulated: true },
  { id: "audit-8", timestamp: iso(23), actorId: "user-samira", action: "Revoked session", resourceType: "session", resourceId: "session-old", companyId: "company-1", result: "success", summary: "An older demonstration session was terminated.", simulated: true },
];

export const SEED_ADMINISTRATION: AdministrationSnapshot = {
  version: 1, users, invitations, companies, units, roles, groups,
  permissions: ADMIN_PERMISSION_DEFINITIONS, grants, recordRules, sessions, audit,
};

export function seedAdministrationSnapshot(): AdministrationSnapshot {
  return {
    version: 1,
    users: users.map((user) => ({ ...user, companyIds: [...user.companyIds], roleIds: [...user.roleIds], groupIds: [...user.groupIds], preferences: { ...user.preferences } })),
    invitations: invitations.map((invitation) => ({ ...invitation, allowedCompanyIds: [...invitation.allowedCompanyIds], groupIds: [...invitation.groupIds] })),
    companies: companies.map((company) => ({ ...company, allowedUserIds: [...company.allowedUserIds] })),
    units: units.map((unit) => ({ ...unit, userIds: [...unit.userIds] })),
    roles: roles.map((role) => ({ ...role, applicationIds: [...role.applicationIds], userIds: [...role.userIds] })),
    groups: groups.map((group) => ({ ...group, parentIds: [...group.parentIds], userIds: [...group.userIds], roleIds: [...group.roleIds], companyIds: [...group.companyIds] })),
    permissions: ADMIN_PERMISSION_DEFINITIONS.map((permission) => ({ ...permission })),
    grants: grants.map((grant) => ({ ...grant })),
    recordRules: recordRules.map((rule) => ({ ...rule })),
    sessions: sessions.map((session) => ({ ...session })),
    audit: audit.map((event) => ({ ...event })),
  };
}
