import { evaluateCondition, evaluationContext } from "../engine/conditions";
import { ADMIN_ROLES, type AdministrationSnapshot, type AdminUser, type EffectivePermission, type RecordRule } from "./contracts";

function unique(values: string[]): string[] {
  return Array.from(new Set(values));
}

export function ancestorGroupIds(snapshot: AdministrationSnapshot, groupId: string, seen = new Set<string>()): string[] {
  if (seen.has(groupId)) return [];
  seen.add(groupId);
  const group = snapshot.groups.find((item) => item.id === groupId);
  if (!group) return [];
  return unique([...group.parentIds, ...group.parentIds.flatMap((parent) => ancestorGroupIds(snapshot, parent, seen))]);
}

export function groupsForUser(snapshot: AdministrationSnapshot, user: AdminUser): string[] {
  const all = new Set<string>();
  for (const groupId of user.groupIds) {
    all.add(groupId);
    ancestorGroupIds(snapshot, groupId).forEach((id) => all.add(id));
  }
  return Array.from(all);
}

export function rolesForUser(snapshot: AdministrationSnapshot, user: AdminUser): string[] {
  const groupRoles = groupsForUser(snapshot, user)
    .flatMap((groupId) => snapshot.groups.find((group) => group.id === groupId)?.roleIds ?? []);
  return unique([...user.roleIds, ...groupRoles]);
}

export function hasAdminRole(snapshot: AdministrationSnapshot, user: AdminUser): boolean {
  return rolesForUser(snapshot, user).some((roleId) => {
    const role = snapshot.roles.find((item) => item.id === roleId);
    return role?.name === ADMIN_ROLES.admin && !role.archived;
  });
}

export function isLastActiveAdministrator(snapshot: AdministrationSnapshot, userId: string): boolean {
  const user = snapshot.users.find((item) => item.id === userId);
  if (!user || user.status !== "active" || !hasAdminRole(snapshot, user)) return false;
  return !snapshot.users.some((item) => item.id !== userId && item.status === "active" && hasAdminRole(snapshot, item));
}

export function wouldCreateGroupCycle(snapshot: AdministrationSnapshot, groupId: string, parentIds: string[]): boolean {
  return parentIds.some((parentId) => parentId === groupId || ancestorGroupIds(snapshot, parentId).includes(groupId));
}

export function wouldCreateUnitCycle(snapshot: AdministrationSnapshot, unitId: string, parentId?: string): boolean {
  if (!parentId || parentId === unitId) return Boolean(parentId && parentId === unitId);
  let current: string | undefined = parentId;
  const seen = new Set<string>();
  while (current) {
    if (current === unitId) return true;
    if (seen.has(current)) return true;
    seen.add(current);
    current = snapshot.units.find((unit) => unit.id === current)?.parentId;
  }
  return false;
}

export function validateCompanyAssignment(snapshot: AdministrationSnapshot, companyIds: string[], defaultCompanyId: string): string | undefined {
  if (!companyIds.length) return "Assign at least one company.";
  const active = snapshot.companies.filter((company) => company.status === "active").map((company) => company.id);
  const invalid = companyIds.find((id) => !active.includes(id));
  if (invalid) return `Company '${invalid}' is not active in this demonstration.`;
  if (!companyIds.includes(defaultCompanyId)) return "The default company must be included in allowed companies.";
  return undefined;
}

export function effectivePermissionsForUser(
  snapshot: AdministrationSnapshot,
  companyId: string,
  user: AdminUser,
  enabledApplicationIds: string[] = [],
): EffectivePermission[] {
  const unavailable = (detail: string): EffectivePermission[] => snapshot.permissions.map((permission) => ({
    permissionId: permission.id, label: permission.label, category: permission.category, kind: permission.kind,
    allowed: false, source: "unavailable", detail,
  }));
  if (user.status !== "active") return unavailable("This demonstration account is not active.");
  if (!user.companyIds.includes(companyId)) return unavailable("This company is not in the user's allowed companies.");
  const activeSubject = (id: string) => {
    const role = snapshot.roles.find((item) => item.id === id);
    const group = snapshot.groups.find((item) => item.id === id);
    return Boolean((role && !role.archived) || (group && !group.archived));
  };
  const directRoles = user.roleIds.filter(activeSubject);
  const directGroups = user.groupIds.filter(activeSubject);
  const inheritedRoles = unique(rolesForUser(snapshot, user).filter((roleId) => !directRoles.includes(roleId) && activeSubject(roleId)));
  const inheritedGroups = groupsForUser(snapshot, user).filter((groupId) => !directGroups.includes(groupId) && activeSubject(groupId));

  return snapshot.permissions.map((permission) => {
    const direct = snapshot.grants.filter((grant) => grant.permissionId === permission.id && directRoles.includes(grant.subjectId));
    const fromGroups = snapshot.grants.filter((grant) => grant.permissionId === permission.id && directGroups.includes(grant.subjectId));
    const inherited = snapshot.grants.filter((grant) => grant.permissionId === permission.id
      && [...inheritedRoles, ...inheritedGroups].includes(grant.subjectId));
    const grant = direct.find((item) => item.effect === "deny")
      ?? fromGroups.find((item) => item.effect === "deny")
      ?? inherited.find((item) => item.effect === "deny")
      ?? direct.find((item) => item.effect === "allow")
      ?? fromGroups.find((item) => item.effect === "allow")
      ?? inherited.find((item) => item.effect === "allow");
    const source: EffectivePermission["source"] = grant
      ? direct.includes(grant) || fromGroups.includes(grant) ? "direct" : "inherited"
      : "default";
    const detail = permission.requiresFeature
      ? `Requires the ${permission.requiresFeature} application or feature.`
      : source === "inherited" ? "Inherited through a group or parent group." : "Granted directly by role or group.";
    if (permission.requiresFeature && !enabledApplicationIds.includes(permission.requiresFeature)) {
      return { permissionId: permission.id, label: permission.label, category: permission.category, kind: permission.kind, allowed: false, source: "feature-dependent" as const, inheritedFrom: grant?.subjectId, detail };
    }
    return {
      permissionId: permission.id,
      label: permission.label,
      category: permission.category,
      kind: permission.kind,
      allowed: grant?.effect === "allow",
      source,
      inheritedFrom: grant?.subjectId,
      detail,
    };
  });
}

export function effectivePermissions(
  snapshot: AdministrationSnapshot,
  companyId: string,
  userId: string,
  enabledApplicationIds: string[] = [],
): EffectivePermission[] {
  const user = snapshot.users.find((item) => item.id === userId);
  return user ? effectivePermissionsForUser(snapshot, companyId, user, enabledApplicationIds) : [];
}

export function evaluateRecordRule(rule: RecordRule, values: Record<string, unknown>, companyId: string, role: string): boolean {
  if (!rule.condition) return true;
  return evaluateCondition(rule.condition, values, evaluationContext(role, companyId, rule.model));
}

export function ruleConceptLabel(concepts: Array<{ id: RecordRule["concept"]; label: string }>, concept: RecordRule["concept"]): string {
  return concepts.find((item) => item.id === concept)?.label ?? concept;
}
