import { getConfiguredApplicationIds } from "../applications/state";
import {
  effectivePermissions, effectivePermissionsForUser, hasAdminRole, isLastActiveAdministrator,
  rolesForUser, validateCompanyAssignment, wouldCreateGroupCycle, wouldCreateUnitCycle,
} from "./access";
import {
  ADMIN_ROLES, type AdministrationProvider, type AdministrationSnapshot, type AdminCompany,
  type AdminGroup, type AdminInvitation, type AdminRole, type AdminSession,
  type AdminUser, type AuditEvent, type AuditFilter, type EffectivePermission,
  type OrganizationUnit, type PermissionEffect, type RecordRule, type RecordRuleInput,
} from "./contracts";
import { seedAdministrationSnapshot } from "./metadata";
import { getAdministrationSnapshot, mutateAdministrationSnapshot, setAdministrationSnapshot } from "./state";

type ActorLookup = () => string;
type EnabledApplicationsLookup = (companyId: string) => string[];

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function shortId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function initials(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0).toUpperCase()).join("") || "CO";
}

function auditValues(value: Record<string, unknown>): Record<string, string | number | boolean> {
  return Object.fromEntries(Object.entries(value).filter(([, entry]) =>
    typeof entry === "string" || typeof entry === "number" || typeof entry === "boolean",
  )) as Record<string, string | number | boolean>;
}

export function createAdministrationProvider(
  getActorId: ActorLookup = () => "user-samira",
  getEnabledApplications: EnabledApplicationsLookup = (companyId) => getConfiguredApplicationIds(companyId),
): AdministrationProvider {
  function actor(): string {
    return getActorId() || "user-samira";
  }

  function audit(event: Omit<AuditEvent, "id" | "timestamp" | "actorId" | "simulated">): void {
    mutateAdministrationSnapshot((current) => ({
      ...current,
      audit: [{
        ...event,
        id: shortId("audit"),
        timestamp: new Date().toISOString(),
        actorId: actor(),
        simulated: true,
      }, ...current.audit],
    }));
  }

  function requireUser(current: AdministrationSnapshot, userId: string): AdminUser {
    const user = current.users.find((item) => item.id === userId);
    if (!user) throw new Error(`User '${userId}' was not found in the demonstration data.`);
    return user;
  }

  function requireCompany(current: AdministrationSnapshot, companyId: string): AdminCompany {
    const company = current.companies.find((item) => item.id === companyId);
    if (!company) throw new Error(`Company '${companyId}' was not found in the demonstration data.`);
    return company;
  }

  function requireRole(current: AdministrationSnapshot, roleId: string): AdminRole {
    const role = current.roles.find((item) => item.id === roleId);
    if (!role) throw new Error(`Role '${roleId}' was not found in the demonstration data.`);
    return role;
  }

  function requireGroup(current: AdministrationSnapshot, groupId: string): AdminGroup {
    const group = current.groups.find((item) => item.id === groupId);
    if (!group) throw new Error(`Group '${groupId}' was not found in the demonstration data.`);
    return group;
  }

  function requirePermission(current: AdministrationSnapshot, permissionId: string) {
    const permission = current.permissions.find((item) => item.id === permissionId);
    if (!permission) throw new Error(`Permission '${permissionId}' is not defined in the demonstration metadata.`);
    return permission;
  }

  function applicationIds(companyId: string): string[] {
    try {
      return getEnabledApplications(companyId);
    } catch {
      return [];
    }
  }

  function effectiveForSubject(current: AdministrationSnapshot, subjectId: string, companyId: string): EffectivePermission[] {
    const role = current.roles.find((item) => item.id === subjectId);
    const group = current.groups.find((item) => item.id === subjectId);
    const user: AdminUser = {
      id: subjectId, name: role?.name ?? group?.name ?? subjectId,
      email: "", role: "", username: subjectId, phone: "", jobTitle: "", department: "",
      defaultCompanyId: companyId, companyIds: [companyId], roleIds: role ? [subjectId] : [],
      groupIds: group ? [subjectId] : [], language: "English", timezone: "Asia/Karachi",
      status: "active", twoFactorEnabled: false, recoveryConfigured: false,
      passwordResetRequired: false, loginNotifications: false, preferences: {},
    };
    return effectivePermissionsForUser(current, companyId, user, applicationIds(companyId)).map((permission) => {
      if (role || group) {
        const grant = current.grants.find((item) => item.permissionId === permission.permissionId && item.subjectId === subjectId);
        if (grant) return { ...permission, source: "direct" as const, allowed: grant.effect === "allow", inheritedFrom: undefined, detail: "Granted directly to this role or group." };
      }
      return permission;
    });
  }

  function changeStatus(userId: string, status: AdminUser["status"], action: string): AdminUser {
    let changed: AdminUser | undefined;
    mutateAdministrationSnapshot((current) => {
      const user = requireUser(current, userId);
      if (status === "inactive" || status === "archived") {
        if (actor() === userId) throw new Error("You cannot deactivate or archive your own account in this demonstration.");
        if (isLastActiveAdministrator(current, userId)) throw new Error("The last active administrator cannot be deactivated or archived.");
      }
      changed = { ...user, status };
      return { ...current, users: current.users.map((item) => item.id === userId ? changed! : item) };
    });
    audit({ action, resourceType: "user", resourceId: userId, companyId: changed!.defaultCompanyId, result: "success", summary: `${changed!.name} is now ${status}. Related records were preserved.`, after: { status } });
    return clone(changed!);
  }

  const provider: AdministrationProvider = {
    async snapshot() { return clone(getAdministrationSnapshot()); },

    async listUsers(companyId) {
      return clone(getAdministrationSnapshot().users
        .filter((user) => user.companyIds.includes(companyId))
        .sort((left, right) => left.name.localeCompare(right.name)));
    },

    async getUser(userId) {
      return clone(requireUser(getAdministrationSnapshot(), userId));
    },

    async createUser(input) {
      let created: AdminUser | undefined;
      mutateAdministrationSnapshot((current) => {
        if (current.users.some((user) => user.email.toLowerCase() === input.email.trim().toLowerCase())) {
          throw new Error("A user with this email already exists in the demonstration data.");
        }
        const message = validateCompanyAssignment(current, input.companyIds, input.defaultCompanyId);
        if (message) throw new Error(message);
        if (!input.roleIds.length) throw new Error("Assign at least one role to this user.");
        input.roleIds.forEach((id) => requireRole(current, id));
        input.groupIds.forEach((id) => requireGroup(current, id));
        created = {
          ...input,
          id: shortId("user"),
          name: input.name.trim(),
          email: input.email.trim().toLowerCase(),
          username: input.username.trim() || input.email.trim().toLowerCase(),
          role: requireRole(current, input.roleIds[0]).name,
          preferences: input.preferences ?? {},
          status: input.status,
          twoFactorEnabled: input.twoFactorEnabled ?? false,
          recoveryConfigured: input.recoveryConfigured ?? false,
          passwordResetRequired: input.passwordResetRequired ?? false,
          loginNotifications: input.loginNotifications ?? true,
        };
        return { ...current, users: [created, ...current.users] };
      });
      audit({ action: "Created user", resourceType: "user", resourceId: created!.id, companyId: input.defaultCompanyId, result: "success", summary: `${created!.name} was added to the demonstration workspace.`, after: auditValues({ status: created!.status, defaultCompanyId: created!.defaultCompanyId }) });
      return clone(created!);
    },

    async updateUser(userId, patch) {
      let updated: AdminUser | undefined;
      mutateAdministrationSnapshot((current) => {
        const user = requireUser(current, userId);
        const next = { ...user, ...patch } as AdminUser;
        if (patch.companyIds || patch.defaultCompanyId) {
          const message = validateCompanyAssignment(current, next.companyIds, next.defaultCompanyId);
          if (message) throw new Error(message);
        }
        if (patch.roleIds?.length === 0) throw new Error("A user must keep at least one role.");
        if (patch.email && current.users.some((item) => item.id !== userId && item.email.toLowerCase() === patch.email!.trim().toLowerCase())) {
          throw new Error("A user with this email already exists in the demonstration data.");
        }
        if (patch.roleIds?.length) next.role = requireRole(current, patch.roleIds[0]).name;
        updated = next;
        return { ...current, users: current.users.map((item) => item.id === userId ? next : item) };
      });
      audit({ action: "Updated user", resourceType: "user", resourceId: userId, companyId: updated!.defaultCompanyId, result: "success", summary: `${updated!.name}'s profile was updated.`, after: auditValues({ jobTitle: updated!.jobTitle, department: updated!.department }) });
      return clone(updated!);
    },

    async setUserStatus(userId, status) { return changeStatus(userId, status, "Changed user status"); },

    async resetPassword(userId) {
      let updated: AdminUser | undefined;
      mutateAdministrationSnapshot((current) => {
        const user = requireUser(current, userId);
        updated = { ...user, passwordResetRequired: true };
        return { ...current, users: current.users.map((item) => item.id === userId ? updated! : item) };
      });
      audit({ action: "Reset password", resourceType: "user", resourceId: userId, companyId: updated!.defaultCompanyId, result: "warning", summary: `A password reset was requested for ${updated!.name}. No secret was stored or sent.`, after: { passwordResetRequired: true } });
      return clone(updated!);
    },
    async assignUserRoles(userId, roleIds) {
      let updated: AdminUser | undefined;
      mutateAdministrationSnapshot((current) => {
        const user = requireUser(current, userId);
        if (!roleIds.length) throw new Error("A user must keep at least one role.");
        roleIds.forEach((id) => requireRole(current, id));
        updated = { ...user, roleIds, role: requireRole(current, roleIds[0]).name };
        return { ...current, users: current.users.map((item) => item.id === userId ? updated! : item) };
      });
      audit({ action: "Assigned roles", resourceType: "user", resourceId: userId, companyId: updated!.defaultCompanyId, result: "success", summary: `${updated!.name}'s roles were updated.` });
      return clone(updated!);
    },
    async assignUserGroups(userId, groupIds) { return provider.updateUser(userId, { groupIds }); },
    async assignUserCompanies(userId, companyIds) {
      const user = await provider.getUser(userId);
      return provider.updateUser(userId, { companyIds, defaultCompanyId: user.defaultCompanyId });
    },

    async listInvitations(companyId) {
      return clone(getAdministrationSnapshot().invitations.filter((invitation) => invitation.companyId === companyId || invitation.allowedCompanyIds.includes(companyId)));
    },

    async createInvitation(input) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) throw new Error("Enter a valid email address for the invitation.");
      let created: AdminInvitation | undefined;
      mutateAdministrationSnapshot((current) => {
        if (current.invitations.some((item) => item.status === "pending" && item.email.toLowerCase() === input.email.trim().toLowerCase())) {
          throw new Error("A pending invitation already exists for this email.");
        }
        const message = validateCompanyAssignment(current, input.allowedCompanyIds, input.defaultCompanyId);
        if (message) throw new Error(message);
        requireRole(current, input.roleId);
        input.groupIds?.forEach((id) => requireGroup(current, id));
        const now = new Date();
        created = {
          id: shortId("invite"), token: shortId("token"), email: input.email.trim().toLowerCase(),
          fullName: input.fullName?.trim() || undefined, companyId: input.defaultCompanyId,
          defaultCompanyId: input.defaultCompanyId, allowedCompanyIds: input.allowedCompanyIds,
          roleId: input.roleId, groupIds: input.groupIds ?? [], status: "pending",
          createdAt: now.toISOString(), expiresAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString(),
          note: input.note,
        };
        return { ...current, invitations: [created, ...current.invitations] };
      });
      audit({ action: "Created invitation", resourceType: "invitation", resourceId: created!.id, companyId: input.defaultCompanyId, result: "success", summary: `A mock invitation was prepared for ${created!.email}. No email was sent.` });
      return clone(created!);
    },

    async resendInvitation(invitationId) {
      let updated: AdminInvitation | undefined;
      mutateAdministrationSnapshot((current) => {
        const invitation = current.invitations.find((item) => item.id === invitationId);
        if (!invitation) throw new Error("This invitation was not found.");
        if (invitation.status === "cancelled" || invitation.status === "accepted") throw new Error("Only pending or expired invitations can be resent.");
        updated = { ...invitation, status: "pending", token: shortId("token"), expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() };
        return { ...current, invitations: current.invitations.map((item) => item.id === invitationId ? updated! : item) };
      });
      audit({ action: "Resent invitation", resourceType: "invitation", resourceId: invitationId, companyId: updated!.companyId, result: "success", summary: `The mock invitation for ${updated!.email} was refreshed. No email was sent.` });
      return clone(updated!);
    },

    async cancelInvitation(invitationId) {
      let updated: AdminInvitation | undefined;
      mutateAdministrationSnapshot((current) => {
        const invitation = current.invitations.find((item) => item.id === invitationId);
        if (!invitation) throw new Error("This invitation was not found.");
        if (invitation.status === "accepted") throw new Error("An accepted invitation cannot be cancelled.");
        updated = { ...invitation, status: "cancelled" };
        return { ...current, invitations: current.invitations.map((item) => item.id === invitationId ? updated! : item) };
      });
      audit({ action: "Cancelled invitation", resourceType: "invitation", resourceId: invitationId, companyId: updated!.companyId, result: "warning", summary: `The mock invitation for ${updated!.email} was cancelled.` });
      return clone(updated!);
    },

    async getInvitation(token) {
      const invitation = getAdministrationSnapshot().invitations.find((item) => item.token === token);
      if (!invitation || invitation.status === "cancelled") throw new Error("This invitation link is invalid or has expired.");
      if (invitation.status === "expired") throw new Error("This invitation link is invalid or has expired.");
      return clone(invitation);
    },

    async acceptInvitation(token, fullName) {
      const invitation = await provider.getInvitation(token);
      if (invitation.status === "accepted") throw new Error("This invitation has already been accepted.");
      if (fullName.trim().length < 2) throw new Error("Enter your full name to continue.");
      let user: AdminUser | undefined;
      mutateAdministrationSnapshot((current) => {
        const role = requireRole(current, invitation.roleId);
        const existing = current.users.find((item) => item.email === invitation.email);
        user = existing
          ? { ...existing, name: fullName.trim(), status: "invited", invitationStatus: "accepted" }
          : {
            id: shortId("user"), name: fullName.trim(), email: invitation.email, role: role.name,
            username: invitation.email, phone: "", jobTitle: "Invited user", department: "",
            defaultCompanyId: invitation.defaultCompanyId, companyIds: [...invitation.allowedCompanyIds],
            roleIds: [invitation.roleId], groupIds: [...invitation.groupIds], language: "English",
            timezone: "Asia/Karachi", status: "invited", invitationStatus: "accepted",
            twoFactorEnabled: false, recoveryConfigured: false,
            passwordResetRequired: false, loginNotifications: true, preferences: {},
          };
        return {
          ...current,
          invitations: current.invitations.map((item) => item.token === token ? { ...item, status: "accepted", fullName: fullName.trim() } : item),
          users: existing ? current.users.map((item) => item.id === existing.id ? user! : item) : [user!, ...current.users],
        };
      });
      audit({ action: "Accepted invitation", resourceType: "user", resourceId: user!.id, companyId: invitation.companyId, result: "success", summary: `${fullName.trim()} accepted the mock invitation. Account activation is still required.` });
      return clone(user!);
    },

    async activateInvitation(token) {
      const invitation = getAdministrationSnapshot().invitations.find((item) => item.token === token);
      if (!invitation || invitation.status !== "accepted") throw new Error("Complete the invitation profile before activating this account.");
      const user = getAdministrationSnapshot().users.find((item) => item.email === invitation.email);
      if (!user) throw new Error("The invited user profile was not found.");
      const activated = await provider.setUserStatus(user.id, "active");
      audit({ action: "Activated account", resourceType: "user", resourceId: user.id, companyId: invitation.companyId, result: "success", summary: `The mock account for ${user.name} is active.` });
      return activated;
    },

    async listCompanies() { return clone(getAdministrationSnapshot().companies); },

    async getCompany(companyId) { return clone(requireCompany(getAdministrationSnapshot(), companyId)); },

    async createCompany(input) {
      if (!input.name.trim()) throw new Error("Enter a company name.");
      let created: AdminCompany | undefined;
      mutateAdministrationSnapshot((current) => {
        if (current.companies.some((company) => company.name.toLowerCase() === input.name.trim().toLowerCase())) {
          throw new Error("A company with this name already exists in the demonstration data.");
        }
        if (input.parentCompanyId) requireCompany(current, input.parentCompanyId);
        created = {
          id: shortId("company"), name: input.name.trim(), location: input.location,
          currency: "PKR", parentCompanyId: input.parentCompanyId || undefined, status: "active",
          registrationNumber: input.registrationNumber, taxReference: input.taxReference,
          address: input.address, contactEmail: input.contactEmail, phone: input.phone,
          defaultCurrency: "PKR", language: input.language, timezone: input.timezone,
          initials: initials(input.name), allowedUserIds: input.allowedUserIds ?? [],
          createdAt: new Date().toISOString(),
        };
        return { ...current, companies: [created, ...current.companies] };
      });
      audit({ action: "Created company", resourceType: "company", resourceId: created!.id, companyId: created!.id, result: "success", summary: `${created!.name} was added inside the existing demonstration ERP environment. No database or customer account was created.` });
      return clone(created!);
    },

    async updateCompany(companyId, patch) {
      let updated: AdminCompany | undefined;
      mutateAdministrationSnapshot((current) => {
        const company = requireCompany(current, companyId);
        if (patch.parentCompanyId === companyId) throw new Error("A company cannot be its own parent.");
        if (patch.parentCompanyId) requireCompany(current, patch.parentCompanyId);
        updated = { ...company, ...patch, id: company.id, currency: "PKR", defaultCurrency: "PKR", status: company.status };
        return { ...current, companies: current.companies.map((item) => item.id === companyId ? updated! : item) };
      });
      audit({ action: "Updated company", resourceType: "company", resourceId: companyId, companyId, result: "success", summary: `${updated!.name}'s mock profile was updated.`, after: auditValues({ name: updated!.name, location: updated!.location }) });
      return clone(updated!);
    },

    async setCompanyStatus(companyId, status) {
      let updated: AdminCompany | undefined;
      mutateAdministrationSnapshot((current) => {
        const company = requireCompany(current, companyId);
        if (status === "archived" && current.companies.some((item) => item.parentCompanyId === companyId && item.status === "active")) {
          throw new Error("Archive child companies before archiving their parent company.");
        }
        updated = { ...company, status };
        return { ...current, companies: current.companies.map((item) => item.id === companyId ? updated! : item) };
      });
      audit({ action: "Changed company status", resourceType: "company", resourceId: companyId, companyId, result: status === "archived" ? "warning" : "success", summary: `${updated!.name} is now ${status}.`, after: { status } });
      return clone(updated!);
    },

    async listOrganizationUnits(companyId) {
      return clone(getAdministrationSnapshot().units.filter((unit) => unit.companyId === companyId));
    },

    async createOrganizationUnit(input) {
      let created: OrganizationUnit | undefined;
      mutateAdministrationSnapshot((current) => {
        requireCompany(current, input.companyId);
        if (input.parentId) {
          const parent = current.units.find((unit) => unit.id === input.parentId);
          if (!parent || parent.companyId !== input.companyId) throw new Error("Choose a parent in the same company.");
        }
        created = { ...input, id: shortId("unit"), userIds: input.userIds ?? [] };
        return { ...current, units: [created, ...current.units] };
      });
      audit({ action: "Created organization unit", resourceType: "organization", resourceId: created!.id, companyId: input.companyId, result: "success", summary: `${created!.name} was added as a ${created!.kind}.`, after: { kind: created!.kind } });
      return clone(created!);
    },

    async updateOrganizationUnit(unitId, patch) {
      let updated: OrganizationUnit | undefined;
      mutateAdministrationSnapshot((current) => {
        const unit = current.units.find((item) => item.id === unitId);
        if (!unit) throw new Error("This organization unit was not found.");
        const parentId = patch.parentId === undefined ? unit.parentId : patch.parentId;
        if (wouldCreateUnitCycle(current, unitId, parentId)) throw new Error("This parent would create a circular organizational relationship.");
        updated = { ...unit, ...patch, parentId };
        return { ...current, units: current.units.map((item) => item.id === unitId ? updated! : item) };
      });
      audit({ action: "Updated organization unit", resourceType: "organization", resourceId: unitId, companyId: updated!.companyId, result: "success", summary: `${updated!.name} was updated.` });
      return clone(updated!);
    },

    async removeOrganizationUnit(unitId) {
      mutateAdministrationSnapshot((current) => {
        const unit = current.units.find((item) => item.id === unitId);
        if (!unit) throw new Error("This organization unit was not found.");
        if (current.units.some((item) => item.parentId === unitId)) throw new Error("Reassign child units before removing this unit.");
        return { ...current, units: current.units.filter((item) => item.id !== unitId) };
      });
      audit({ action: "Removed organization unit", resourceType: "organization", resourceId: unitId, companyId: "company-1", result: "warning", summary: "An empty organization unit was removed from demonstration data." });
    },

    async listRoles() { return clone(getAdministrationSnapshot().roles); },

    async createRole(input) {
      if (!input.name.trim()) throw new Error("Enter a role name.");
      let created: AdminRole | undefined;
      mutateAdministrationSnapshot((current) => {
        if (current.roles.some((role) => role.name.toLowerCase() === input.name.trim().toLowerCase())) throw new Error("A role with this name already exists.");
        created = { id: shortId("role"), name: input.name.trim(), description: input.description, kind: "custom", applicationIds: input.applicationIds, archived: false, userIds: [] };
        return { ...current, roles: [created, ...current.roles] };
      });
      audit({ action: "Created role", resourceType: "role", resourceId: created!.id, companyId: "company-1", result: "success", summary: `${created!.name} was added as a demonstration role.` });
      return clone(created!);
    },

    async updateRole(roleId, patch) {
      let updated: AdminRole | undefined;
      mutateAdministrationSnapshot((current) => {
        const role = requireRole(current, roleId);
        updated = { ...role, ...patch, id: role.id, kind: role.kind, userIds: role.userIds };
        return { ...current, roles: current.roles.map((item) => item.id === roleId ? updated! : item) };
      });
      audit({ action: "Updated role", resourceType: "role", resourceId: roleId, companyId: "company-1", result: "success", summary: `${updated!.name} was updated.`, after: auditValues({ name: updated!.name }) });
      return clone(updated!);
    },

    async duplicateRole(roleId) {
      const source = requireRole(getAdministrationSnapshot(), roleId);
      return provider.createRole({ name: `Copy of ${source.name}`, description: source.description, applicationIds: [...source.applicationIds] });
    },

    async setRoleArchived(roleId, archived) {
      let updated: AdminRole | undefined;
      mutateAdministrationSnapshot((current) => {
        const role = requireRole(current, roleId);
        if (archived && role.name === ADMIN_ROLES.admin && isLastActiveAdministrator(current, "user-samira")) {
          throw new Error("The active administrator role cannot be archived while it is the last administrator access.");
        }
        updated = { ...role, archived };
        return { ...current, roles: current.roles.map((item) => item.id === roleId ? updated! : item) };
      });
      audit({ action: "Changed role status", resourceType: "role", resourceId: roleId, companyId: "company-1", result: archived ? "warning" : "success", summary: `${updated!.name} is ${archived ? "archived" : "active"}.`, after: { archived } });
      return clone(updated!);
    },

    async listGroups() { return clone(getAdministrationSnapshot().groups); },

    async createGroup(input) {
      if (!input.name.trim()) throw new Error("Enter a group name.");
      let created: AdminGroup | undefined;
      mutateAdministrationSnapshot((current) => {
        if (current.groups.some((group) => group.name.toLowerCase() === input.name.trim().toLowerCase())) throw new Error("A group with this name already exists.");
        input.parentIds.forEach((id) => requireGroup(current, id));
        created = { ...input, id: shortId("group"), name: input.name.trim(), archived: false };
        return { ...current, groups: [created, ...current.groups] };
      });
      audit({ action: "Created group", resourceType: "group", resourceId: created!.id, companyId: "company-1", result: "success", summary: `${created!.name} was added as a demonstration group.` });
      return clone(created!);
    },

    async updateGroup(groupId, patch) {
      let updated: AdminGroup | undefined;
      mutateAdministrationSnapshot((current) => {
        const group = requireGroup(current, groupId);
        const parentIds = patch.parentIds ?? group.parentIds;
        if (wouldCreateGroupCycle(current, groupId, parentIds)) throw new Error("This inheritance would create a circular group relationship.");
        parentIds.forEach((id) => requireGroup(current, id));
        updated = { ...group, ...patch, parentIds, id: group.id, archived: group.archived };
        return { ...current, groups: current.groups.map((item) => item.id === groupId ? updated! : item) };
      });
      audit({ action: "Updated group", resourceType: "group", resourceId: groupId, companyId: "company-1", result: "success", summary: `${updated!.name} was updated.`, after: auditValues({ name: updated!.name }) });
      return clone(updated!);
    },

    async setGroupInheritance(groupId, parentIds) {
      currentCycleCheck(groupId, parentIds);
      return provider.updateGroup(groupId, { parentIds });
    },

    async setGroupArchived(groupId, archived) {
      let updated: AdminGroup | undefined;
      mutateAdministrationSnapshot((current) => {
        const group = requireGroup(current, groupId);
        if (archived && group.userIds.includes("user-samira") && isLastActiveAdministrator(current, "user-samira")) {
          throw new Error("Archive the last administrator group only after another active administrator exists.");
        }
        updated = { ...group, archived };
        return { ...current, groups: current.groups.map((item) => item.id === groupId ? updated! : item) };
      });
      audit({ action: "Changed group status", resourceType: "group", resourceId: groupId, companyId: "company-1", result: archived ? "warning" : "success", summary: `${updated!.name} is ${archived ? "archived" : "active"}.`, after: { archived } });
      return clone(updated!);
    },

    async listPermissionDefinitions() { return clone(getAdministrationSnapshot().permissions); },

    async getPermissionMatrix(subjectId) {
      const current = getAdministrationSnapshot();
      if (!current.roles.some((role) => role.id === subjectId) && !current.groups.some((group) => group.id === subjectId)) {
        throw new Error("Choose a role or group to review permissions.");
      }
      return effectiveForSubject(current, subjectId, "company-1");
    },

    async setPermissionGrant(subjectId, permissionId, effect: PermissionEffect) {
      mutateAdministrationSnapshot((current) => {
        if (!current.roles.some((role) => role.id === subjectId) && !current.groups.some((group) => group.id === subjectId)) {
          throw new Error("Choose a role or group to change permissions.");
        }
        requirePermission(current, permissionId);
        const existing = current.grants.find((grant) => grant.subjectId === subjectId && grant.permissionId === permissionId);
        const grant = { subjectId, permissionId, effect };
        return {
          ...current,
          grants: existing
            ? current.grants.map((item) => item === existing ? grant : item)
            : [...current.grants, grant],
        };
      });
      audit({ action: "Updated permission", resourceType: "permission", resourceId: `${subjectId}:${permissionId}`, companyId: "company-1", result: effect === "deny" ? "warning" : "success", summary: `A demonstration permission grant was changed to ${effect}.`, after: { effect } });
    },

    async listRecordRules() { return clone(getAdministrationSnapshot().recordRules); },

    async createRecordRule(input: RecordRuleInput) {
      let created: RecordRule | undefined;
      mutateAdministrationSnapshot((current) => {
        created = { ...input, id: shortId("rule"), demoOnly: true };
        return { ...current, recordRules: [created, ...current.recordRules] };
      });
      audit({ action: "Created record rule", resourceType: "record-rule", resourceId: created!.id, companyId: "company-1", result: "warning", summary: `${created!.name} is a structured demonstration concept, not an enforced record rule.` });
      return clone(created!);
    },

    async getEffectivePermissions(companyId, userId) {
      return effectivePermissions(getAdministrationSnapshot(), companyId, userId, applicationIds(companyId));
    },

    async can(companyId, userId, permissionId) {
      return (await provider.getEffectivePermissions(companyId, userId)).some((permission) => permission.permissionId === permissionId && permission.allowed);
    },

    async listSessions(companyId, userId) {
      return clone(getAdministrationSnapshot().sessions.filter((session) => session.companyId === companyId && (!userId || session.userId === userId)));
    },

    async revokeSession(sessionId) {
      let updated: AdminSession | undefined;
      mutateAdministrationSnapshot((current) => {
        const session = current.sessions.find((item) => item.id === sessionId);
        if (!session) throw new Error("This session was not found.");
        if (session.current) throw new Error("The current demonstration session cannot be terminated from this screen. Sign out instead.");
        updated = { ...session, revoked: true };
        return { ...current, sessions: current.sessions.map((item) => item.id === sessionId ? updated! : item) };
      });
      audit({ action: "Revoked session", resourceType: "session", resourceId: sessionId, companyId: updated!.companyId, result: "success", summary: `A mock session for ${updated!.device} was terminated.`, after: { revoked: true } });
      return clone(updated!);
    },

    async revokeAllSessions(companyId, userId) {
      let count = 0;
      mutateAdministrationSnapshot((current) => ({
        ...current,
        sessions: current.sessions.map((session) => {
          if (session.companyId !== companyId || session.userId !== userId || session.revoked || session.current) return session;
          count += 1;
          return { ...session, revoked: true };
        }),
      }));
      audit({ action: "Revoked sessions", resourceType: "session", resourceId: userId, companyId, result: "success", summary: `${count} mock sessions were terminated.`, after: { count } });
      return count;
    },

    async listAuditEvents(filters: AuditFilter = {}) {
      return clone(getAdministrationSnapshot().audit.filter((event) => {
        if (filters.companyId && event.companyId !== filters.companyId) return false;
        if (filters.actorId && event.actorId !== filters.actorId) return false;
        if (filters.action && !event.action.toLowerCase().includes(filters.action.toLowerCase())) return false;
        if (filters.resourceType && event.resourceType !== filters.resourceType) return false;
        if (filters.result && event.result !== filters.result) return false;
        if (filters.search && !`${event.action} ${event.summary} ${event.resourceId}`.toLowerCase().includes(filters.search.toLowerCase())) return false;
        return true;
      }));
    },

    async resetDemoData() {
      setAdministrationSnapshot(seedAdministrationSnapshot());
    },
  };

  function currentCycleCheck(groupId: string, parentIds: string[]) {
    if (wouldCreateGroupCycle(getAdministrationSnapshot(), groupId, parentIds)) {
      throw new Error("This inheritance would create a circular group relationship.");
    }
  }

  return provider;
}

export const administrationProvider = createAdministrationProvider();

export function activeAdministrationUser(snapshot: AdministrationSnapshot): AdminUser | undefined {
  return snapshot.users.find((user) => hasAdminRole(snapshot, user) && user.status === "active");
}

export function userRoles(snapshot: AdministrationSnapshot, userId: string): string[] {
  const user = snapshot.users.find((item) => item.id === userId);
  return user ? rolesForUser(snapshot, user) : [];
}
