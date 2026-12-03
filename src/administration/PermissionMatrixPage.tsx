import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { PageTitle } from "../layouts/AppShell";
import { SettingsArea } from "../settings/SettingsNavigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useProviders, useToast } from "../app/AppProviders";
import { Badge } from "../components/ui/Primitives";
import type { EffectivePermission, PermissionEffect } from "./contracts";
import "./administration.css";

function sourceLabel(permission: EffectivePermission): string {
  if (permission.source === "unavailable") return "Unavailable";
  if (permission.source === "feature-dependent") return "Feature-dependent";
  if (permission.source === "inherited") return `Inherited · ${permission.inheritedFrom ?? "group"}`;
  if (permission.source === "direct") return "Direct";
  return "Default";
}

export function PermissionMatrixPage() {
  const providers = useProviders();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { data: snapshot } = useQuery({ queryKey: ["administration", "snapshot"], queryFn: () => providers.administration.snapshot() });
  const subjects = useMemo(() => [
    ...(snapshot?.roles ?? []).map((role) => ({ id: role.id, label: `Role · ${role.name}` })),
    ...(snapshot?.groups ?? []).map((group) => ({ id: group.id, label: `Group · ${group.name}` })),
  ], [snapshot]);
  const [subjectId, setSubjectId] = useState("role-admin");
  const [userId, setUserId] = useState("user-samira");
  const [companyId, setCompanyId] = useState("company-1");
  const [category, setCategory] = useState("All");
  const { data: matrix = [] } = useQuery({
    queryKey: ["administration", "matrix", subjectId],
    queryFn: () => providers.administration.getPermissionMatrix(subjectId),
    enabled: Boolean(subjectId),
  });
  const { data: effective = [] } = useQuery({
    queryKey: ["administration", "effective", companyId, userId],
    queryFn: () => providers.administration.getEffectivePermissions(companyId, userId),
  });
  const { data: definitions = [] } = useQuery({
    queryKey: ["administration", "permissions"],
    queryFn: () => providers.administration.listPermissionDefinitions(),
  });
  const categories = ["All", ...new Set(definitions.map((permission) => permission.category))];
  const visible = category === "All" ? matrix : matrix.filter((permission) => permission.category === category);

  async function changeGrant(permissionId: string, effect: PermissionEffect) {
    try {
      await providers.administration.setPermissionGrant(subjectId, permissionId, effect);
      void queryClient.invalidateQueries({ queryKey: ["administration"] });
      void queryClient.invalidateQueries({ queryKey: ["permissions"] });
      showToast("Permission updated", "The mock grant was recorded in the audit log.");
    } catch (error) {
      showToast("Permission not updated", error instanceof Error ? error.message : "The grant could not be changed.");
    }
  }

  return (
    <div className="page administration-page">
      <SettingsArea>
      <PageTitle
        title="Roles & permissions"
        description="Direct, inherited, effective and feature-dependent access. Browser-local only; nothing is enforced by a backend."
        actions={<Link className="button button--secondary button--sm" to="/admin/record-rules">Review record rules</Link>}
      />
      <div className="administration-intro">
        <span className="administration-intro__eyebrow">SETTINGS · ACCESS</span>
        <Link to="/admin/record-rules">Review record rule concepts</Link>
      </div>
      <section className="admin-panel">
        <header className="admin-panel__header">
          <div><h2>Access permissions</h2><p>Review a role or group, then change a mock grant. A future backend would enforce these definitions.</p></div>
          <label>Subject
            <select aria-label="Permission subject" value={subjectId} onChange={(event) => setSubjectId(event.target.value)}>
              {subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.label}</option>)}
            </select>
          </label>
        </header>
        <div className="admin-panel__filters">
          <label>Category
            <select aria-label="Permission category" value={category} onChange={(event) => setCategory(event.target.value)}>
              {categories.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <Badge tone="iris">{visible.length} permissions</Badge>
        </div>
        <div className="admin-table-scroll">
          <table className="admin-table admin-table--permissions">
            <thead><tr><th scope="col">Permission</th><th scope="col">Type</th><th scope="col">Effective</th><th scope="col">Source</th><th scope="col">Direct grant</th></tr></thead>
            <tbody>
              {visible.map((permission) => (
                <tr key={permission.permissionId}>
                  <th scope="row"><strong>{permission.label}</strong><small>{permission.detail}</small></th>
                  <td data-label="Type">{permission.kind.replace("_", " ")}</td>
                  <td data-label="Effective"><Badge tone={permission.allowed ? "success" : "neutral"}>{permission.allowed ? "Allowed" : "Not allowed"}</Badge></td>
                  <td data-label="Source">{sourceLabel(permission)}</td>
                  <td data-label="Direct grant">
                    <select
                      aria-label={`Grant ${permission.label}`}
                      value={permission.source === "direct" ? permission.allowed ? "allow" : "deny" : "inherit"}
                      onChange={(event) => void changeGrant(permission.permissionId, event.target.value as PermissionEffect)}
                    >
                      <option value="inherit">Inherit</option><option value="allow">Allow</option><option value="deny">Deny</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="admin-panel">
        <header className="admin-panel__header">
          <div><h2>Effective access preview</h2><p>See what a user can reach in a chosen company, then verify it in the workspace.</p></div>
          <div className="admin-panel__controls">
            <label>User
              <select aria-label="Effective user" value={userId} onChange={(event) => setUserId(event.target.value)}>
                {(snapshot?.users ?? []).map((user) => <option key={user.id} value={user.id}>{user.name} · {user.role}</option>)}
              </select>
            </label>
            <label>Company
              <select aria-label="Effective company" value={companyId} onChange={(event) => setCompanyId(event.target.value)}>
                {(snapshot?.companies ?? []).map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
              </select>
            </label>
          </div>
        </header>
        <div className="admin-permission-chips">
          {effective.filter((permission) => permission.allowed).map((permission) => <Badge key={permission.permissionId} tone={permission.source === "inherited" ? "sky" : "sage"}>{permission.label}</Badge>)}
          {!effective.some((permission) => permission.allowed) && <p>No permissions are allowed for this user and company combination.</p>}
        </div>
      </section>
      </SettingsArea>
    </div>
  );
}
