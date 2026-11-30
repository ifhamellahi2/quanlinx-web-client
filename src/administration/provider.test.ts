import { beforeEach, describe, expect, it } from "vitest";
import { ADMIN_ROLES } from "./contracts";
import { administrationCatalog, seedAdministrationSnapshot } from "./metadata";
import { createAdministrationProvider } from "./provider";
import { resetAdministrationState } from "./state";

const provider = createAdministrationProvider();

beforeEach(() => resetAdministrationState());

describe("administration provider", () => {
  it("seeds role-aware navigation, users, companies and simulated audit events", async () => {
    const snapshot = await provider.snapshot();
    expect(snapshot.version).toBe(1);
    expect(snapshot.users.length).toBeGreaterThan(10);
    expect(snapshot.roles.length).toBeGreaterThan(10);
    expect(snapshot.companies.map((company) => company.name)).toContain("Mehran Trading Demo");
    expect(snapshot.audit.every((event) => event.simulated)).toBe(true);
    expect(administrationCatalog.navigation.length).toBe(9);
    expect(administrationCatalog.navigation.filter((item) => item.requiredRoles.includes(ADMIN_ROLES.admin)).length).toBe(9);
  });

  it("validates company assignments and records auditable user creation", async () => {
    await expect(provider.createUser({
      name: "Invalid User", email: "invalid@demo.example", username: "invalid@demo.example", phone: "",
      jobTitle: "", department: "", defaultCompanyId: "company-9", companyIds: ["company-9"],
      roleIds: ["role-employee"], groupIds: [], language: "English", timezone: "UTC", status: "active",
    })).rejects.toThrow(/not active/);

    const created = await provider.createUser({
      name: "New Demo User", email: "new@demo.example", username: "new@demo.example", phone: "",
      jobTitle: "Assistant", department: "Operations", defaultCompanyId: "company-2",
      companyIds: ["company-1", "company-2"], roleIds: ["role-employee"], groupIds: ["group-employees"],
      language: "English", timezone: "UTC", status: "active",
    });
    expect(created.status).toBe("active");
    const events = await provider.listAuditEvents({ action: "Created user" });
    expect(events[0]).toMatchObject({ simulated: true, resourceId: created.id, result: "success" });
    expect(JSON.stringify(events)).not.toContain("password");
  });

  it("blocks self-deactivation, the last administrator and an incomplete role set", async () => {
    const actorProvider = createAdministrationProvider(() => "user-demo");
    await expect(actorProvider.setUserStatus("user-samira", "inactive")).rejects.toThrow(/last active administrator/);
    await expect(provider.setUserStatus("user-samira", "inactive")).rejects.toThrow(/own account/);
    await expect(provider.assignUserRoles("user-demo", [])).rejects.toThrow(/at least one role/);
  });

  it("records a password reset without storing a secret", async () => {
    const updated = await provider.resetPassword("user-ayesha");
    expect(updated.passwordResetRequired).toBe(true);
    expect(JSON.stringify(await provider.snapshot())).not.toContain("SpectrumDemo!24");
    expect((await provider.listAuditEvents({ action: "Reset password" }))[0].result).toBe("warning");
  });

  it("runs the invitation lifecycle from the mock provider", async () => {
    const invitation = await provider.createInvitation({
      email: "guest@demo.example", defaultCompanyId: "company-1", allowedCompanyIds: ["company-1"],
      roleId: "role-employee", groupIds: ["group-employees"], fullName: "Guest User",
    });
    expect(invitation.status).toBe("pending");
    expect((await provider.getInvitation(invitation.token)).email).toBe("guest@demo.example");
    const accepted = await provider.acceptInvitation(invitation.token, "Guest User");
    expect(accepted.status).toBe("invited");
    const activated = await provider.activateInvitation(invitation.token);
    expect(activated.status).toBe("active");
    expect((await provider.getInvitation(invitation.token)).status).toBe("accepted");
  });

  it("resends and cancels pending invitations with confirmation-safe states", async () => {
    const invitation = await provider.createInvitation({
      email: "second@demo.example", defaultCompanyId: "company-1", allowedCompanyIds: ["company-1"], roleId: "role-employee", groupIds: [],
    });
    const resent = await provider.resendInvitation(invitation.id);
    expect(resent.status).toBe("pending");
    expect(resent.token).not.toBe(invitation.token);
    const cancelled = await provider.cancelInvitation(invitation.id);
    expect(cancelled.status).toBe("cancelled");
    await expect(provider.resendInvitation(invitation.id)).rejects.toThrow(/pending or expired/);
  });

  it("preserves child companies when archiving and rejects invalid parent archives", async () => {
    await expect(provider.setCompanyStatus("company-1", "archived")).rejects.toThrow(/child companies/);
    const created = await provider.createCompany({
      name: "Satellite Demo", location: "Lahore", registrationNumber: "REG-9", taxReference: "TAX-9",
      address: "", contactEmail: "ops@demo.example", phone: "", language: "English", timezone: "Asia/Karachi",
      allowedUserIds: ["user-demo"],
    });
    expect(created.currency).toBe("PKR");
    expect((await provider.setCompanyStatus(created.id, "archived")).status).toBe("archived");
  });

  it("prevents circular organization units and group inheritance", async () => {
    const parent = await provider.createOrganizationUnit({
      companyId: "company-1", kind: "department", name: "Testing", userIds: ["user-demo"],
    });
    const child = await provider.createOrganizationUnit({
      companyId: "company-1", kind: "branch", name: "Testing branch", parentId: parent.id, userIds: [],
    });
    await expect(provider.updateOrganizationUnit(parent.id, { parentId: child.id })).rejects.toThrow(/circular/);
    await expect(provider.setGroupInheritance("group-managers", ["group-finance"])).rejects.toThrow(/circular/);
    await expect(provider.setGroupInheritance("group-finance", ["group-finance"])).rejects.toThrow(/circular/);
  });

  it("keeps related records when roles and groups are archived", async () => {
    const role = await provider.createRole({ name: "Temporary reviewer", description: "", applicationIds: [] });
    const archived = await provider.setRoleArchived(role.id, true);
    expect(archived.archived).toBe(true);
    const group = await provider.setGroupArchived("group-employees", true);
    expect(group.userIds).toContain("user-demo");
    expect((await provider.snapshot()).users.find((user) => user.id === "user-demo")?.groupIds).toContain("group-employees");
  });

  it("changes effective permissions through role grants", async () => {
    const before = await provider.can("company-1", "user-demo", "report.financial");
    expect(before).toBe(false);
    await provider.setPermissionGrant("role-employee", "report.financial", "allow");
    expect(await provider.can("company-1", "user-demo", "report.financial")).toBe(true);
    await provider.setPermissionGrant("role-employee", "report.financial", "deny");
    expect(await provider.can("company-1", "user-demo", "report.financial")).toBe(false);
    expect((await provider.listAuditEvents({ action: "Updated permission" })).length).toBe(2);
  });

  it("revokes mock sessions except the current one and filters unauthorized companies", async () => {
    const sessions = await provider.listSessions("company-1");
    const revocable = sessions.find((session) => !session.current && !session.revoked);
    expect(revocable).toBeDefined();
    const revoked = await provider.revokeSession(revocable!.id);
    expect(revoked.revoked).toBe(true);
    await expect(provider.revokeSession(sessions.find((session) => session.current)!.id)).rejects.toThrow(/current demonstration session/);
    const permissions = await provider.getEffectivePermissions("company-9", "user-demo");
    expect(permissions.every((permission) => permission.source === "unavailable" && !permission.allowed)).toBe(true);
  });

  it("resets the demonstration snapshot and audit history", async () => {
    await provider.setUserStatus("user-ayesha", "inactive");
    expect((await provider.snapshot()).users.find((user) => user.id === "user-ayesha")?.status).toBe("inactive");
    await provider.resetDemoData();
    const snapshot = await provider.snapshot();
    expect(snapshot.users.find((user) => user.id === "user-ayesha")?.status).toBe("active");
    expect(snapshot.audit.length).toBe(seedAdministrationSnapshot().audit.length);
  });
});

