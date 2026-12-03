import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PageTitle } from "../layouts/AppShell";
import { AlertState, Badge, Button, EmptyState, Skeleton } from "../components/ui/Primitives";
import { ConfirmationDialog } from "../components/ui/Interactions";
import { useProviders, useToast } from "../app/AppProviders";
import { useWorkspace } from "../features/workspace/WorkspaceProvider";
import { getApplicationState, getConfiguredApplicationIds } from "../applications/state";
import { ADMIN_ROLES } from "../administration/contracts";
import { applicationCatalogById } from "../applications/catalog";
import { canConfigureApplication, isInstalledState } from "../applications/contracts";
import { settingsFieldsById } from "./metadata";
import { evaluateSetting, collectSettingIssues } from "./dependencies";
import { SettingsField } from "./SettingsField";
import { SettingsLayout, buildSettingsNavigation } from "./SettingsNavigation";
import { useSettingsDraft } from "./SettingsDraftContext";
import { type SettingDefinition, type SettingScope, type SettingValue, type SettingsCategory, type SettingsContextInput } from "./contracts";

interface Props {
  applicationId?: string;
}

const EMPTY_VALUES: Record<string, SettingValue> = {};
const EMPTY_CATEGORIES: SettingsCategory[] = [];

function valuesEqual(left: Record<string, SettingValue>, right: Record<string, SettingValue>): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function collectScopes(fields: SettingDefinition[]): SettingScope[] {
  return [...new Set(fields.map((field) => field.scope))];
}

function describeScope(scope: SettingScope, companyName: string, userName: string): string {
  if (scope === "installation") return "Installation-wide";
  if (scope === "company") return `Company · ${companyName}`;
  return `Personal · ${userName}`;
}

function Landing({
  categories,
  companyName,
  userName,
  role,
}: {
  categories: SettingsCategory[];
  companyName: string;
  userName: string;
  role: string;
}) {
  const applicationCount = categories.filter((category) => category.applicationId).length;
  const isAdmin = role === ADMIN_ROLES.admin;
  const groups = buildSettingsNavigation(categories, role);
  const firstApplication = categories.find((category) => category.applicationId);

  const cards = [
    {
      id: "company",
      title: "Company configuration",
      description: `Identity, regional defaults and documents for ${companyName}.`,
      meta: "General · Company preferences",
      path: "/settings/general",
    },
    {
      id: "applications",
      title: "Applications",
      description: "Install, update and remove mock applications, then open their settings.",
      meta: `${applicationCount} installed app${applicationCount === 1 ? "" : "s"}`,
      path: "/apps",
    },
    {
      id: "people",
      title: "People & access",
      description: isAdmin ? "Members, invitations, companies and effective permissions." : "Your profile and personal preferences.",
      meta: isAdmin ? "Members · Invitations · Roles" : "Profile · Preferences",
      path: isAdmin ? "/admin/users" : "/settings/profile",
    },
    {
      id: "customize",
      title: "App customization",
      description: "Open the metadata-driven configuration of an installed application.",
      meta: "Metadata-driven settings",
      path: firstApplication ? `/apps/${firstApplication.applicationId}/configure` : "/apps",
    },
    {
      id: "security",
      title: "Security & permissions",
      description: isAdmin ? "Review policy concepts, sessions and audit history." : "Review your account security concepts.",
      meta: isAdmin ? "Policy · Sessions · Audit" : "Account security",
      path: isAdmin ? "/admin/security" : "/settings/account",
    },
  ];

  return (
    <div className="settings-landing">
      <div className="settings-landing__intro">
        <div>
          <p className="settings-landing__eyebrow">Workspace settings</p>
          <h2>{companyName}</h2>
          <p>Signed in as {userName || "Workspace user"} · {role || "Workspace member"}</p>
        </div>
      </div>

      <div className="settings-landing__grid">
        {cards.map((card) => (
          <Link className="settings-card" to={card.path} key={card.id}>
            <strong>{card.title}</strong>
            <span>{card.description}</span>
            <small>{card.meta}</small>
          </Link>
        ))}
      </div>

      <div className="settings-landing__groups">
        {groups.filter((group) => group.id !== "applications").map((group) => (
          <section className="settings-landing__group" key={group.id} aria-labelledby={`settings-landing-${group.id}`}>
            <h3 id={`settings-landing-${group.id}`}>{group.label}</h3>
            <ul>
              {group.destinations.map((destination) => (
                <li key={destination.id}>
                  <Link to={destination.path}>
                    <span>{destination.label}</span>
                    <small>{destination.description}</small>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <section className="settings-landing__group" aria-labelledby="settings-landing-applications">
          <h3 id="settings-landing-applications">Applications</h3>
          <ul>
            <li>
              <Link to="/apps">
                <span>Application Center</span>
                <small>Install, update and remove mock applications.</small>
              </Link>
            </li>
            {categories.filter((category) => category.applicationId).map((category) => (
              <li key={category.id}>
                <Link to={`/apps/${category.applicationId}/configure`}>
                  <span>{category.label} settings</span>
                  <small>{category.description}</small>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <p className="settings-landing__note">
        Settings are stored in this browser only. No backend, email delivery, security policy or module installation is performed.
      </p>
    </div>
  );
}

export function SettingsCenterPage({ applicationId }: Props) {
  const { categoryId } = useParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const providers = useProviders();
  const { showToast } = useToast();
  const { companyId, activeCompany } = useWorkspace();
  const { dirty, setDirty, guard } = useSettingsDraft();
  const { data: user } = useQuery({ queryKey: ["current-user"], queryFn: () => providers.users.getCurrentUser() });
  const [draft, setDraft] = useState<Record<string, SettingValue>>({});
  const [attempted, setAttempted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [simulateFailure, setSimulateFailure] = useState(false);

  const role = user?.role ?? "";
  const userId = user?.id ?? "user-demo";
  const input: SettingsContextInput = { companyId, userId, role };

  const { data: categories = EMPTY_CATEGORIES, isLoading: loadingCategories } = useQuery({
    queryKey: ["settings-categories", companyId, role],
    queryFn: () => providers.settingsCenter.listCategories(input),
  });
  const { data: values = EMPTY_VALUES, isLoading: loadingValues } = useQuery({
    queryKey: ["settings-values", companyId, userId],
    queryFn: () => providers.settingsCenter.getValues(input),
  });

  const application = applicationId ? applicationCatalogById.get(applicationId) : undefined;
  const landing = !applicationId && !categoryId;
  const activeCategoryId = applicationId
    ? `application.${applicationId}`
    : (categoryId ?? "");

  const { data: activeCategory, isLoading: loadingCategory } = useQuery({
    queryKey: ["settings-category", activeCategoryId, companyId, role],
    queryFn: async () => (await providers.settingsCenter.getCategory(activeCategoryId, input)) ?? null,
    enabled: Boolean(activeCategoryId),
  });

  const knownCategory = categories.some((category) => category.id === activeCategoryId);
  const categoryExists = Boolean(activeCategory) || knownCategory;

  useEffect(() => { setDraft(values); }, [values]);
  const isDirty = !valuesEqual(draft, values);
  useEffect(() => { setDirty(isDirty); }, [isDirty, setDirty]);

  const fields: SettingDefinition[] = useMemo(() =>
    (activeCategory?.sections ?? []).flatMap((section) =>
      section.groups.flatMap((group) => group.fields)), [activeCategory]);

  const fieldIds = useMemo(() => fields.map((field) => field.id), [fields]);
  const scopedDraft = useMemo(() => {
    const scoped: Record<string, SettingValue> = {};
    for (const id of fieldIds) if (Object.prototype.hasOwnProperty.call(draft, id)) scoped[id] = draft[id];
    return scoped;
  }, [draft, fieldIds]);

  const evaluationContext = useMemo(() => ({
    companyId, userId, role, enabledApps: getConfiguredApplicationIds(companyId),
  }), [companyId, userId, role]);

  const issues = useMemo(() =>
    (attempted || isDirty) ? collectSettingIssues(fields, draft, evaluationContext) : [],
  [attempted, isDirty, fields, draft, evaluationContext]);
  const invalidIds = new Set(issues.filter((issue) => ["required", "invalid", "dependency", "conflict"].includes(issue.code)).map((issue) => issue.field));

  const installed = applicationId ? isInstalledState(getApplicationState(companyId, applicationId).state) : true;
  const configureAllowed = application
    ? installed && canConfigureApplication(application, role)
    : true;
  const canEdit = configureAllowed && !activeCategory?.restricted;
  const developmentTools = activeCategoryId === "advanced";

  function go(path: string) {
    guard(() => navigate(path));
  }

  function update(id: string, value: SettingValue) {
    setDraft((current) => ({ ...current, [id]: value }));
  }

  function resetField(id: string) {
    setDraft((current) => ({ ...current, [id]: values[id] ?? settingsFieldsById.get(id)?.defaultValue ?? null }));
  }

  async function refresh() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["settings-values", companyId, userId] }),
      queryClient.invalidateQueries({ queryKey: ["settings"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      queryClient.invalidateQueries({ queryKey: ["navigation"] }),
      queryClient.invalidateQueries({ queryKey: ["global-search"] }),
    ]);
  }

  async function handleSave() {
    setAttempted(true);
    setSaving(true);
    const result = await providers.settingsCenter.saveValues(scopedDraft, { ...input, simulateFailure });
    setSaving(false);
    if (result.status === "success") {
      await refresh();
      setDirty(false);
      setAttempted(false);
      setSimulateFailure(false);
      showToast("Settings saved", result.message);
    } else {
      showToast("Settings were not saved", result.message);
    }
  }

  function handleDiscard() {
    setDraft(values);
    setDirty(false);
    setAttempted(false);
    showToast("Changes discarded", "Your saved settings have been restored.");
  }

  async function handleResetCategory() {
    setSaving(true);
    const result = await providers.settingsCenter.resetValues(fieldIds, { ...input, simulateFailure });
    setSaving(false);
    if (result.status === "success") {
      await refresh();
      setDirty(false);
      showToast("Settings reset", result.message);
    } else {
      showToast("Reset failed", result.message);
    }
  }

  if (loadingCategories || (activeCategoryId && (loadingValues || loadingCategory))) return <Skeleton className="settings-skeleton" />;

  const title = application
    ? `${application.name} configuration`
    : landing
      ? "Settings Center"
      : (activeCategory?.label ?? "Settings Center");
  const description = application
    ? "Metadata-driven configuration for this installed application."
    : landing
      ? "Configure the workspace, your personal preferences, installed applications and access."
      : (activeCategory?.description ?? "Configure this metadata-driven settings category.");

  return (
    <div className="page settings-page">
      {applicationId && (
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <Link to="/settings">Settings</Link><span aria-hidden="true">/</span>
          <Link to="/apps">Application Center</Link><span aria-hidden="true">/</span>
          <Link to={`/apps/${applicationId}`}>{application?.name ?? applicationId}</Link><span aria-hidden="true">/</span><span>Configure</span>
        </nav>
      )}
      <PageTitle
        title={title}
        description={description}
        actions={!landing ? (
          <div className="settings-actions">
            {dirty && <Badge tone="warning">Unsaved changes</Badge>}
            <Button type="button" variant="secondary" disabled={!dirty || saving} onClick={handleDiscard}>Discard</Button>
            <Button type="button" disabled={!dirty || saving || !canEdit} loading={saving} onClick={handleSave}>Save changes</Button>
          </div>
        ) : undefined}
      />

      <SettingsLayout categories={categories} role={role} pathname={pathname}>
        {landing ? (
          <Landing
            categories={categories}
            companyName={activeCompany?.name ?? companyId}
            userName={user?.name ?? userId}
            role={role}
          />
        ) : (
          <>
            {applicationId && (
              <Link className="settings-back" to="/apps" onClick={(event) => { if (dirty) { event.preventDefault(); go("/apps"); } }}>← Back to Application Center</Link>
            )}

            {applicationId && !configureAllowed && (
              <AlertState
                title={installed ? "Configuration access restricted" : "Application not installed"}
                message={installed
                  ? `Your role cannot configure ${application?.name ?? "this application"}.`
                  : "Install this application for this company before editing its settings."}
              />
            )}

            {!categoryExists && (
              <AlertState title="Settings unavailable" message="This category is not installed or enabled for the selected company." />
            )}

            {activeCategory?.restricted && (
              <AlertState title="Restricted access" message={activeCategory.unavailableReason ?? "Your role cannot view these settings."} />
            )}

            {activeCategory && !activeCategory.restricted && activeCategory.sections.length === 0 && (
              <EmptyState title="No settings available" description={activeCategory.unavailableReason ?? "No controls are available for this company."} />
            )}

            {activeCategory && !activeCategory.restricted && activeCategory.sections.length > 0 && (
              <>
                <div className="settings-context">
                  <span>Company: <strong>{activeCompany?.name ?? companyId}</strong></span>
                  <span>User: <strong>{user?.name ?? userId}</strong></span>
                  <span>Role: <strong>{role || "Unknown"}</strong></span>
                </div>

                {issues.length > 0 && (
                  <div className="settings-issues" role="alert">
                    <strong>Review before saving</strong>
                    <ul>
                      {issues.map((issue) => <li key={`${issue.field}-${issue.code}`}>{issue.message}</li>)}
                    </ul>
                  </div>
                )}

                {activeCategory.sections.map((section) => {
                  const sectionScopes = [...new Set(section.groups
                    .flatMap((group) => group.fields)
                    .filter((field) => evaluateSetting(field, draft, evaluationContext).visible)
                    .map((field) => field.scope))];
                  return (
                  <section className="settings-section" key={section.id} aria-labelledby={`${section.id}-title`}>
                    <header className="settings-section__header">
                      <div>
                        <h2 id={`${section.id}-title`}>{section.label === title ? "Configuration" : section.label}</h2>
                        {section.description && <p>{section.description}</p>}
                      </div>
                      <div className="settings-section__meta">
                        {sectionScopes.length === 1 && (
                          <span className="settings-section__scope">
                            {describeScope(sectionScopes[0], activeCompany?.name ?? "This company", user?.name ?? "You")}
                          </span>
                        )}
                        {section.applicationId && <Badge tone="sky">Application specific</Badge>}
                      </div>
                    </header>

                    {section.groups.map((group) => {
                      const groupFields = group.fields.filter((field) => evaluateSetting(field, draft, evaluationContext).visible);
                      if (groupFields.length === 0) return null;
                      const scopes = collectScopes(groupFields);
                      const content = (
                        <div className="settings-group__fields">
                          {groupFields.map((field) => {
                            const current = draft[field.id] ?? field.defaultValue;
                            const saved = values[field.id] ?? field.defaultValue;
                            return (
                            <SettingsField
                              key={field.id}
                              setting={field}
                              value={current}
                              evaluation={evaluateSetting(field, draft, evaluationContext)}
                              context={evaluationContext}
                              invalid={invalidIds.has(field.id)}
                              showScope={scopes.length > 1}
                              modified={JSON.stringify(current) !== JSON.stringify(saved)}
                              onChange={(value) => update(field.id, value)}
                              onReset={() => resetField(field.id)}
                            />
                            );
                          })}
                          {group.actions?.length ? (
                            <div className="settings-group__actions">
                              {group.actions.map((action) => (
                                <Link key={action.id} className="button button--secondary button--sm" to={action.path}
                                  onClick={(event) => { if (dirty) { event.preventDefault(); go(action.path); } }}>
                                  {action.label} →
                                </Link>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      );
                      const heading = (
                        <div className="settings-group__heading">
                          <h3>{group.label}</h3>
                          {sectionScopes.length > 1 && scopes.length === 1 && (
                            <span className="settings-group__scope">
                              {describeScope(scopes[0], activeCompany?.name ?? "This company", user?.name ?? "You")}
                            </span>
                          )}
                        </div>
                      );
                      const description = group.description && <p className="settings-group__description">{group.description}</p>;
                      return group.advanced ? (
                        <details className="settings-group settings-group--advanced" key={group.id}>
                          <summary>{group.label}<span>Advanced options</span></summary>
                          {description}
                          {content}
                        </details>
                      ) : (
                        <div className="settings-group" key={group.id}>
                          {heading}
                          {description}
                          {content}
                        </div>
                      );
                    })}

                    {section.groups.every((group) => group.fields.every((field) => !evaluateSetting(field, draft, evaluationContext).visible)) && (
                      <EmptyState title="No active controls" description="Turn on a prerequisite feature to reveal its settings." />
                    )}
                  </section>
                  );
                })}

                <div className="settings-footer">
                  <ConfirmationDialog
                    trigger={<Button type="button" variant="secondary" disabled={saving || fieldIds.length === 0 || !canEdit}>Reset {activeCategory.label} to defaults</Button>}
                    title={`Reset ${activeCategory.label}?`}
                    description={`Every field in ${activeCategory.label} returns to its default value. Saved values for other categories and companies are untouched.`}
                    confirmLabel="Reset category"
                    onConfirm={handleResetCategory}
                  />
                  {issues.length > 0 && <span className="muted">Resolve highlighted issues before saving.</span>}
                  {developmentTools ? (
                    <details className="settings-development">
                      <summary>Development tools</summary>
                      <label className="settings-actions__simulate">
                        <input type="checkbox" checked={simulateFailure} onChange={(event) => setSimulateFailure(event.target.checked)} />
                        Simulate save failure
                      </label>
                      <p>Used only to verify error states. No production setting is affected.</p>
                    </details>
                  ) : (
                    <span className="muted">Changes are saved to this browser only.</span>
                  )}
                </div>
              </>
            )}
          </>
        )}
      </SettingsLayout>
    </div>
  );
}
