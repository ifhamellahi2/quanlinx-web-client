import { beforeEach, describe, expect, it } from "vitest";
import {
  ancestorGroupIds, effectivePermissions, evaluateRecordRule, groupsForUser,
  hasAdminRole, isLastActiveAdministrator, rolesForUser, validateCompanyAssignment,
  wouldCreateGroupCycle, wouldCreateUnitCycle,
} from "./access";
import { ADMIN_ROLES } from "./contracts";
import { resetAdministrationState, getAdministrationSnapshot } from "./state";

beforeEach(() => resetAdministrationState());

describe("administration access rules", () => {
  it("resolves group inheritance and inherited roles", () => {
    const snapshot = getAdministrationSnapshot();
    expect(ancestorGroupIds(snapshot, "group-finance")).toContain("group-managers");
    const accountant = snapshot.users.find((user) => user.id === "user-ayesha")!;
    expect(groupsForUser(snapshot, accountant)).toContain("group-managers");
    expect(rolesForUser(snapshot, accountant)).toContain("role-finance-manager");
    expect(hasAdminRole(snapshot, snapshot.users.find((user) => user.id === "user-samira")!)).toBe(true);
    expect(hasAdminRole(snapshot, accountant)).toBe(false);
    expect(isLastActiveAdministrator(snapshot, "user-samira")).toBe(true);
  });

  it("detects circular group and organization relationships", () => {
    const snapshot = getAdministrationSnapshot();
    expect(wouldCreateGroupCycle(snapshot, "group-managers", ["group-finance"])).toBe(true);
    expect(wouldCreateGroupCycle(snapshot, "group-finance", ["group-managers"])).toBe(false);
    const branch = snapshot.units.find((unit) => unit.id === "unit-karachi")!;
    expect(wouldCreateUnitCycle(snapshot, branch.id, branch.parentId ?? branch.id)).toBe(true);
    expect(wouldCreateUnitCycle(snapshot, branch.id, undefined)).toBe(false);
  });

  it("rejects invalid company assignments and non-default company choices", () => {
    const snapshot = getAdministrationSnapshot();
    expect(validateCompanyAssignment(snapshot, [], "company-1")).toMatch(/at least one/);
    expect(validateCompanyAssignment(snapshot, ["company-9"], "company-9")).toMatch(/not active/);
    expect(validateCompanyAssignment(snapshot, ["company-1"], "company-2")).toMatch(/default company/);
    expect(validateCompanyAssignment(snapshot, ["company-1"], "company-1")).toBeUndefined();
  });

  it("marks feature-dependent and unavailable permissions", () => {
    const snapshot = getAdministrationSnapshot();
    const accountant = effectivePermissions(snapshot, "company-1", "user-ayesha", []);
    expect(accountant.find((item) => item.permissionId === "app.accounting")?.source).toBe("feature-dependent");
    expect(accountant.find((item) => item.permissionId === "report.financial")?.allowed).toBe(true);
    const disabled = effectivePermissions(snapshot, "company-2", "user-ayesha", ["accounting"]);
    expect(disabled.find((item) => item.permissionId === "report.financial")?.source).toBe("unavailable");
    const inactive = effectivePermissions(snapshot, "company-1", "user-javeria", ["accounting"]);
    expect(inactive.every((item) => item.source === "unavailable")).toBe(true);
  });

  it("keeps role naming consistent with permission grants", () => {
    const snapshot = getAdministrationSnapshot();
    expect(snapshot.roles.find((role) => role.name === ADMIN_ROLES.warehouse)?.id).toBe("role-warehouse-staff");
    const warehouse = effectivePermissions(snapshot, "company-1", "user-chen", ["inventory"]);
    expect(warehouse.find((item) => item.permissionId === "model.stock.write")?.allowed).toBe(true);
    expect(warehouse.find((item) => item.permissionId === "admin.users.write")?.allowed).toBe(false);
  });

  it("evaluates structured record rule conditions without executing code", () => {
    const snapshot = getAdministrationSnapshot();
    const rule = snapshot.recordRules.find((item) => item.condition);
    expect(rule).toBeDefined();
    if (!rule?.condition) return;
    expect(evaluateRecordRule(rule, {}, "company-1", "Accountant")).toBe(false);
    expect(evaluateRecordRule({ ...rule, condition: undefined }, {}, "company-1", "Accountant")).toBe(true);
  });
});
