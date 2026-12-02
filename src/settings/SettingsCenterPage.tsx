import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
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
import { settingsCatalog, settingsFieldsById } from "./metadata";
import { evaluateSetting, collectSettingIssues } from "./dependencies";
import { SettingsField } from "./SettingsField";
import { useSettingsDraft } from "./SettingsDraftContext";
import type { SettingDefinition, SettingValue, SettingsCategory, SettingsContextInput } from "./contracts";

interface Props {
  applicationId?: string;
}

const EMPTY_VALUES: Record<string, SettingValue> = {};
const EMPTY_CATEGORIES: SettingsCategory[] = [];

function valuesEqual(left: Record<string, SettingValue>, right: Record<string, SettingValue>): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

export function SettingsCenterPage({ applicationId }: Props) {
  const { categoryId } = useParams();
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

  const activeCategoryId = applicationId
    ? `application.${applicationId}`
    : (categoryId ?? categories[0]?.id ?? "general");

  const { data: activeCategory, isLoading: loadingCategory } = useQuery({
    queryKey: ["settings-category", activeCategoryId, companyId, role],
    queryFn: () => providers.settingsCenter.getCategory(activeCategoryId, input),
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

  const application = applicationId ? applicationCatalogById.get(applicationId) : undefined;
  const installed = applicationId ? isInstalledState(getApplicationState(companyId, applicationId).state) : true;
  const configureAllowed = application
    ? installed && canConfigureApplication(application, role)
    : true;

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

  if (loadingCategories || loadingValues || loadingCategory) return <Skeleton className="settings-skeleton" />;

  const title = application ? `${application.name} configuration` : "Settings Center";
  const description = application
    ? "Metadata-driven configuration for this installed application."
    : "Configure installation, company and personal preferences from one place.";

  return (
    <div className="page settings-page">
      {applicationId && (
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <Link to="/apps">Application Center</Link><span aria-hidden="true">/</span>
          <Link to={`/apps/${applicationId}`}>{application?.name ?? applicationId}</Link><span aria-hidden="true">/</span><span>Configure</span>
        </nav>
      )}
      <PageTitle
        title={title}
        description={description}
        actions={
          <div className="settings-actions">
            {dirty && <Badge tone="warning">Unsaved changes</Badge>}
            <label className="settings-actions__simulate">
              <input type="checkbox" checked={simulateFailure} onChange={(event) => setSimulateFailure(event.target.checked)} />
              Simulate save failure
            </label>
            <Button type="button" variant="secondary" disabled={!dirty || saving} onClick={handleDiscard}>Discard</Button>
            <Button type="button" disabled={!dirty || saving || !configureAllowed} loading={saving} onClick={handleSave}>Save changes</Button>
          </div>
        }
      />

      <div className="demo-banner">
        All values are mock settings stored in this browser. No backend, email, security policy or module installation is performed.
      </div>

      <div className={`settings-layout${applicationId ? " settings-layout--single" : ""}`}>
        {!applicationId && (
          <nav className="settings-nav" aria-label="Settings categories">
            <p className="settings-nav__title">Categories</p>
            {categories.map((category) => {
              const restricted = Boolean(category.requiredRoles?.length && !category.requiredRoles.includes(role));
              const active = category.id === activeCategoryId;
              return (
                <Link
                  key={category.id}
                  to={`/settings/${category.id}`}
                  aria-current={active ? "page" : undefined}
                  className={`settings-nav__link ${active ? "is-active" : ""}`}
                  onClick={(event) => {
                    if (!dirty) return;
                    event.preventDefault();
                    go(`/settings/${category.id}`);
                  }}
                >
                  <span>{category.label}</span>
                  {restricted && <Badge tone="warning">Restricted</Badge>}
                  {category.applicationId && <Badge tone="neutral">App</Badge>}
                </Link>
              );
            })}
            <div className="settings-nav__divider" aria-hidden="true" />
            <Link
              to="/apps"
              className="settings-nav__link settings-nav__link--utility"
              onClick={(event) => {
                if (!dirty) return;
                event.preventDefault();
                go("/apps");
              }}
            >
              <span>Application Center</span>
            </Link>
            {role === ADMIN_ROLES.admin && (
              <Link
                to="/admin/users"
                className="settings-nav__link settings-nav__link--utility"
                onClick={(event) => {
                  if (!dirty) return;
                  event.preventDefault();
                  go("/admin/users");
                }}
              >
                <span>Administration</span>
              </Link>
            )}
          </nav>
        )}

        <div className="settings-content">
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

              {activeCategory.sections.map((section) => (
                <section className="settings-section" key={section.id} aria-labelledby={`${section.id}-title`}>
                  <header className="settings-section__header">
                    <div>
                      <h2 id={`${section.id}-title`}>{section.label === title ? "Configuration" : section.label}</h2>
                      {section.description && <p>{section.description}</p>}
                    </div>
                    {section.applicationId && <Badge tone="sky">Application specific</Badge>}
                  </header>

                  {section.groups.map((group) => {
                    const groupFields = group.fields.filter((field) => evaluateSetting(field, draft, evaluationContext).visible);
                    if (groupFields.length === 0) return null;
                    const content = (
                      <div className="settings-group__fields">
                        {groupFields.map((field) => (
                          <SettingsField
                            key={field.id}
                            setting={field}
                            value={draft[field.id] ?? field.defaultValue}
                            evaluation={evaluateSetting(field, draft, evaluationContext)}
                            context={evaluationContext}
                            invalid={invalidIds.has(field.id)}
                            onChange={(value) => update(field.id, value)}
                            onReset={() => resetField(field.id)}
                          />
                        ))}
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
                    return group.advanced ? (
                      <details className="settings-group settings-group--advanced" key={group.id}>
                        <summary>{group.label}<span>Advanced options</span></summary>
                        {group.description && <p className="settings-group__description">{group.description}</p>}
                        {content}
                      </details>
                    ) : (
                      <div className="settings-group" key={group.id}>
                        <h3>{group.label}</h3>
                        {group.description && <p className="settings-group__description">{group.description}</p>}
                        {content}
                      </div>
                    );
                  })}

                  {section.groups.every((group) => group.fields.every((field) => !evaluateSetting(field, draft, evaluationContext).visible)) && (
                    <EmptyState title="No active controls" description="Turn on a prerequisite feature to reveal its settings." />
                  )}
                </section>
              ))}

              <div className="settings-footer">
                <ConfirmationDialog
                  trigger={<Button type="button" variant="secondary" disabled={saving || fieldIds.length === 0}>Reset {activeCategory.label} to defaults</Button>}
                  title={`Reset ${activeCategory.label}?`}
                  description={`Every field in ${activeCategory.label} returns to its default value. Saved values for other categories and companies are untouched.`}
                  confirmLabel="Reset category"
                  onConfirm={handleResetCategory}
                />
                {issues.length > 0 && <span className="muted">Resolve highlighted issues before saving.</span>}
                <span className="muted">{settingsCatalog.length} categories available</span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
