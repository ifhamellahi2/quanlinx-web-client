import { useState } from "react";
import { Link } from "react-router-dom";
import { PageTitle } from "../layouts/AppShell";
import { SettingsArea } from "../settings/SettingsNavigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useProviders, useToast } from "../app/AppProviders";
import { Badge } from "../components/ui/Primitives";
import { statusTone, type AdminUser } from "./contracts";
import "./administration.css";

function flag(value: boolean, label: string) {
  return <Badge tone={value ? "success" : "neutral"}>{value ? label : `No ${label.toLowerCase()}`}</Badge>;
}

export function SecurityPage() {
  const providers = useProviders();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { data: snapshot } = useQuery({ queryKey: ["administration", "snapshot"], queryFn: () => providers.administration.snapshot() });
  const [userId, setUserId] = useState("user-samira");
  const user: AdminUser | undefined = snapshot?.users.find((item) => item.id === userId) ?? snapshot?.users[0];
  const sessions = (snapshot?.sessions ?? []).filter((session) => session.userId === user?.id).slice(0, 6);

  async function revokeAll() {
    if (!user || !window.confirm(`Terminate all other mock sessions for ${user.name}? This changes browser-local data only.`)) return;
    const count = await providers.administration.revokeAllSessions(user.defaultCompanyId, user.id);
    void queryClient.invalidateQueries({ queryKey: ["administration"] });
    showToast("Sessions terminated", `${count} mock sessions were terminated.`);
  }

  return (
    <div className="page administration-page">
      <SettingsArea>
      <PageTitle
        title="Security"
        description="Security posture, sign-in history and mock recovery status. No real second factor or password is stored."
        actions={<Link className="button button--secondary button--sm" to="/admin/permissions">Review permissions</Link>}
      />
      <div className="administration-intro">
        <span className="administration-intro__eyebrow">SETTINGS · SECURITY</span>
        <Link to="/admin/security/sessions">Open active sessions</Link>
        <Link to="/admin/permissions">Review permissions</Link>
      </div>
      <section className="admin-panel">
        <header className="admin-panel__header">
          <div><h2>Security posture</h2><p>Status flags are demonstration metadata. No real second factor, recovery code or password is stored.</p></div>
          <label>User
            <select aria-label="Security user" value={user?.id ?? ""} onChange={(event) => setUserId(event.target.value)}>
              {(snapshot?.users ?? []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
        </header>
        {user && (
          <div className="admin-security-grid">
            <div><span>Account status</span><strong><Badge tone={statusTone(user.status)}>{user.status}</Badge></strong></div>
            <div><span>Two-factor status</span><strong>{flag(user.twoFactorEnabled, "Enabled")}</strong></div>
            <div><span>Recovery codes</span><strong>{flag(user.recoveryConfigured, "Configured")}</strong></div>
            <div><span>Password reset</span><strong>{flag(user.passwordResetRequired, "Required")}</strong></div>
            <div><span>Login notifications</span><strong>{flag(user.loginNotifications, "Enabled")}</strong></div>
            <div><span>Last sign-in</span><strong>{user.lastSignInAt ? new Date(user.lastSignInAt).toLocaleString() : "No recorded sign-in"}</strong></div>
            <div><span>Allowed companies</span><strong>{user.companyIds.length}</strong></div>
            <div><span>Roles</span><strong>{user.roleIds.length}</strong></div>
          </div>
        )}
        <div className="admin-panel__actions">
          <Link className="button button--secondary" to={`/admin/users/${user?.id ?? ""}`}>Open user record</Link>
          <button type="button" className="button button--secondary" onClick={() => void revokeAll()}>Terminate other mock sessions</button>
        </div>
      </section>
      <section className="admin-panel">
        <header className="admin-panel__header"><div><h2>Recent sign-ins</h2><p>Mock devices and sign-in times recorded for this demonstration user.</p></div></header>
        <div className="admin-table-scroll">
          <table className="admin-table">
            <thead><tr><th scope="col">Device</th><th scope="col">Location</th><th scope="col">Started</th><th scope="col">Two-factor</th><th scope="col">Status</th></tr></thead>
            <tbody>
              {sessions.map((session) => (
                <tr key={session.id}>
                  <th scope="row">{session.device}</th>
                  <td>{session.location}</td>
                  <td>{new Date(session.startedAt).toLocaleString()}</td>
                  <td>{session.mfa ? "Verified" : "Not recorded"}</td>
                  <td><Badge tone={session.revoked ? "rose" : session.current ? "iris" : "success"}>{session.revoked ? "Terminated" : session.current ? "Current" : "Active"}</Badge></td>
                </tr>
              ))}
              {!sessions.length && <tr><td colSpan={5}>No mock sessions are recorded for this user.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
      </SettingsArea>
    </div>
  );
}
