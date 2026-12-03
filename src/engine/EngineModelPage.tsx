import { useCallback, useEffect, useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useProviders, useToast } from "../app/AppProviders";
import { useWorkspace } from "../features/workspace/WorkspaceProvider";
import { formatFieldValue } from "./format";
import type { EngineRecord, FilterGroup, ModelDefinition, ViewDefinition } from "./contracts";
import { useEngineProvider } from "./EngineProvider";
import { createModelActionRegistry, executeBulkAction } from "./actions";
import { ViewSwitcher } from "./views/ViewSwitcher";
import { UniversalViewRenderer } from "./views/UniversalViewRenderer";
import { RecordPulse } from "../specialized/components/RecordPulse";
import { supportsRecordPulse } from "../specialized/pulse";
import "./engine.css";

type LoadState<T> = { status: "loading" } | { status: "ready"; value: T } | { status: "error"; message: string };

function isRecordState<T>(state: LoadState<T>): state is { status: "ready"; value: T } {
  return state.status === "ready";
}

type RowAction = { id: string; label: string; onClick: () => void | Promise<void>; disabled?: boolean };

export function EngineModelPage({
  create = false,
  basePath = "/data",
  modelId: modelIdProp,
  companyIdOverride,
  initialFilters,
  rowActions,
  title,
  description,
  banner,
  hideViewSwitcher = false,
}: {
  create?: boolean;
  basePath?: string;
  modelId?: string;
  companyIdOverride?: string;
  initialFilters?: FilterGroup;
  rowActions?: (record: EngineRecord) => RowAction[];
  title?: string;
  description?: string;
  banner?: string;
  hideViewSwitcher?: boolean;
}) {
  const { modelId: routeModelId = "", recordId } = useParams();
  const modelId = modelIdProp ?? routeModelId;
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const engine = useEngineProvider();
  const providers = useProviders();
  const workspace = useWorkspace();
  const companyId = companyIdOverride ?? workspace.companyId;
  const configuration = workspace.configuration;
  function modelPath(id: string) {
    return `${basePath}/${encodeURIComponent(id)}`;
  }
  const { showToast } = useToast();
  const { data: currentUser } = useQuery({ queryKey: ["current-user"], queryFn: () => providers.users.getCurrentUser() });
  const role = currentUser?.role ?? "Workspace member";
  const [modelState, setModelState] = useState<LoadState<ModelDefinition>>({ status: "loading" });
  const [recordState, setRecordState] = useState<LoadState<EngineRecord> | null>(null);
  const [records, setRecords] = useState<EngineRecord[]>([]);
  const [recordsError, setRecordsError] = useState("");
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [relationOptions, setRelationOptions] = useState<Record<string, Array<{ value: string; label: string }>>>({});
  const [drilldownRecords, setDrilldownRecords] = useState<EngineRecord[]>([]);
  const [mutationError, setMutationError] = useState("");
  const { data: notifications = [] } = useQuery({ queryKey: ["notifications"], queryFn: () => providers.notifications.listNotifications() });
  const isNewRecord = create;

  useEffect(() => {
    let active = true;
    setModelState({ status: "loading" });
    void engine.getModel(decodeURIComponent(modelId), companyId, role).then((model) => {
      if (active) setModelState({ status: "ready", value: model });
    }).catch((error: unknown) => {
      if (active) setModelState({ status: "error", message: error instanceof Error ? error.message : "The model metadata could not be loaded." });
    });
    return () => { active = false; };
  }, [engine, modelId, companyId, role]);

  const model = isRecordState(modelState) ? modelState.value : undefined;
  const formView = model?.views.find((view): view is Extract<ViewDefinition, { type: "form" }> => view.type === "form");
  const requestedViewId = searchParams.get("view");
  const requestedView = model?.views.find((entry) => entry.id === requestedViewId);
  const view = isNewRecord || recordId
    ? formView
    : requestedView?.type === "form"
      ? model?.views.find((entry) => entry.type === "list")
      : requestedView
      ?? model?.views.find((entry) => entry.default)
      ?? model?.views[0];
  const viewPermissionDenied = Boolean(view?.permission && model && model.permissions[view.permission] !== true);
  const actionRegistry = useMemo(() => model ? createModelActionRegistry(engine, model, companyId, role) : undefined, [engine, model, companyId, role]);
  const currentRecord = recordState?.status === "ready" ? recordState.value : undefined;

  useEffect(() => {
    if (!model || !view || view.type === "list") {
      setRecords([]);
      setRecordsError("");
      return;
    }
    let active = true;
    setRecordsError("");
    void engine.list(model.id, { page: 1, pageSize: 200, companyId, role }).then((result) => {
      if (active) setRecords(result.records);
    }).catch((error: unknown) => {
      if (active) setRecordsError(error instanceof Error ? error.message : "The demonstration records could not be loaded.");
    });
    return () => { active = false; };
  }, [engine, model, view, companyId, role, refreshVersion]);

  useEffect(() => {
    if (!model || !recordId) {
      setRecordState(null);
      return;
    }
    let active = true;
    setRecordState({ status: "loading" });
    void engine.get(model.id, decodeURIComponent(recordId), companyId, role).then((record) => {
      if (active) setRecordState({ status: "ready", value: record });
    }).catch((error: unknown) => {
      if (active) setRecordState({ status: "error", message: error instanceof Error ? error.message : "The record could not be loaded." });
    });
    return () => { active = false; };
  }, [engine, model, recordId, companyId, role]);

  useEffect(() => {
    if (!model) {
      setRelationOptions({});
      return;
    }
    let active = true;
    const relationalFields = model.fields.filter((field) => field.relation);
    void Promise.all(relationalFields.map(async (field) => {
      const options = await engine.relationOptions(model.id, field.name, companyId, field.relationFilter);
      return [field.name, options.map((option) => ({ value: String(option.id), label: option.label }))] as const;
    })).then((entries) => {
      if (active) setRelationOptions(Object.fromEntries(entries));
    }).catch((error: unknown) => {
      if (active) setMutationError(error instanceof Error ? error.message : "Related records could not be loaded.");
    });
    return () => { active = false; };
  }, [engine, model, companyId]);

  function setView(next: ViewDefinition) {
    if (next.type === "form" && !recordId && !isNewRecord) {
      if (model?.permissions.canCreate) createRecord();
      else showToast("Form unavailable", "Open a record from the list to view its form.");
      return;
    }
    if ((recordId || isNewRecord) && next.type !== "form") {
      const returnPath = searchParams.get("from") || modelPath(model?.id ?? modelId);
      navigate(`${returnPath.split("?")[0]}?view=${encodeURIComponent(next.id)}`);
      return;
    }
    const params = new URLSearchParams(searchParams);
    params.set("view", next.id);
    setSearchParams(params);
  }

  const openRecord = useCallback((record: EngineRecord) => {
    const params = new URLSearchParams(searchParams);
    params.set("view", formView?.id ?? "form");
    params.set("from", `${location.pathname}${location.search}`);
    navigate(`${modelPath(model?.id ?? modelId)}/${encodeURIComponent(String(record.id))}?${params.toString()}`);
  }, [searchParams, formView?.id, location.pathname, location.search, navigate, model?.id, modelId]);

  function createRecord() {
    if (!model || !formView) return;
    const params = new URLSearchParams(searchParams);
    params.set("view", formView.id);
    params.set("from", `${location.pathname}${location.search}`);
    navigate(`${modelPath(model.id)}/new?${params.toString()}`);
  }

  function openRelated(relatedModel: string, id: string | number) {
    navigate(`${basePath}/${encodeURIComponent(relatedModel)}/${encodeURIComponent(String(id))}?view=${encodeURIComponent(`${relatedModel}-form`)}`);
  }

  function createRelated(relatedModel: string) {
    navigate(`${basePath}/${encodeURIComponent(relatedModel)}/new?view=${encodeURIComponent(`${relatedModel}-form`)}&from=${encodeURIComponent(`${location.pathname}${location.search}`)}`);
  }

  async function runRowAction(action: RowAction) {
    setMutationError("");
    try {
      await action.onClick();
      refreshRecords();
    } catch (error) {
      setMutationError(error instanceof Error ? error.message : "The action could not be completed.");
    }
  }

  function cancelForm() {
    const returnPath = searchParams.get("from");
    if (returnPath) navigate(returnPath);
    else navigate(`${modelPath(model?.id ?? modelId)}?view=${encodeURIComponent(model?.views.find((entry) => entry.type === "list")?.id ?? "")}`);
  }

  function refreshRecords() {
    setRefreshVersion((value) => value + 1);
  }

  async function updateRecord(record: EngineRecord, values: Record<string, unknown>) {
    setMutationError("");
    const result = await engine.update(record.model, record.id, values, companyId, role);
    if (result.errors?.length) {
      setMutationError(result.errors.map((issue) => issue.message).join(" "));
      return;
    }
    setRecords((current) => current.map((item) => item.id === record.id ? result.record ?? item : item));
    setRecordState(result.record ? { status: "ready", value: result.record } : null);
    refreshRecords();
  }

  async function transitionRecord(record: EngineRecord, stageId: string) {
    setMutationError("");
    const result = await engine.transition(record.model, record.id, stageId, companyId, role);
    if (result.errors?.length) {
      setMutationError(result.errors.map((issue) => issue.message).join(" "));
      return;
    }
    setRecords((current) => current.map((item) => item.id === record.id ? result.record ?? item : item));
    refreshRecords();
  }

  async function duplicateRecord(record: EngineRecord) {
    const result = await engine.duplicate(record.model, record.id, companyId, role);
    if (result.errors?.length) {
      setMutationError(result.errors.map((issue) => issue.message).join(" "));
      return;
    }
    if (result.record) {
      refreshRecords();
      openRecord(result.record);
    }
  }

  async function runBulkAction(actionId: string, selectedRecords: EngineRecord[]) {
    if (!model || !actionRegistry) return;
    try {
      await executeBulkAction(actionRegistry, actionId, model.id, selectedRecords.map((record) => record.id), selectedRecords);
      showToast("Bulk action complete", `${selectedRecords.length} demonstration records were updated.`);
      refreshRecords();
    } catch (error) {
      showToast("Bulk action failed", error instanceof Error ? error.message : "The action could not be completed.");
    }
  }

  function recordSaved(record: EngineRecord) {
    setMutationError("");
    setRecordState({ status: "ready", value: record });
    refreshRecords();
    const params = new URLSearchParams(searchParams);
    params.set("view", formView?.id ?? "form");
    navigate(`${modelPath(model?.id ?? modelId)}/${encodeURIComponent(String(record.id))}?${params.toString()}`, { replace: true });
  }

  if (modelState.status === "loading") {
    return <div className="engine-state engine-state--loading" role="status" aria-label="Loading model"><span /><span /><span /></div>;
  }
  if (modelState.status === "error") {
    return <div className="page"><div className="engine-state" role="alert"><strong>Model unavailable</strong><p>{modelState.message}</p><button type="button" className="button button--secondary" onClick={() => navigate("/apps")}>Open Application Center</button></div></div>;
  }
  if (!model) return null;
  if (!model.permissions.canRead) {
    return <div className="page"><div className="engine-state" role="status"><strong>Access restricted</strong><p>Your demonstration role cannot view {model.label.toLowerCase()} records.</p></div></div>;
  }
  if (isNewRecord && !model.permissions.canCreate) {
    return <div className="page"><div className="engine-state" role="status"><strong>Creation restricted</strong><p>Your demonstration role cannot create {model.label.toLowerCase()} records.</p></div></div>;
  }
  if (!view) {
    return <div className="page"><div className="engine-state" role="status"><strong>No supported views</strong><p>This model does not provide a view that can be rendered by this client.</p></div></div>;
  }
  if (viewPermissionDenied) {
    return <div className="page"><div className="engine-state" role="status"><strong>View restricted</strong><p>Your demonstration role cannot access this view.</p></div></div>;
  }
  if (view.type === "form" && recordId && recordState?.status === "loading") {
    return <div className="engine-state engine-state--loading" role="status" aria-label="Loading record"><span /><span /><span /></div>;
  }
  if (view.type === "form" && recordState?.status === "error") {
    return <div className="page"><div className="engine-state" role="alert"><strong>Record unavailable</strong><p>{recordState.message}</p><button type="button" className="button button--secondary" onClick={cancelForm}>Return to list</button></div></div>;
  }
  if (recordsError && view.type !== "list") {
    return <div className="page"><div className="engine-state" role="alert"><strong>View data unavailable</strong><p>{recordsError}</p><button type="button" className="button button--secondary" onClick={refreshRecords}>Try again</button></div></div>;
  }

  return (
    <div className="page engine-model-page">
      <header className="page-title">
        <div>
          <h1>{title ?? (isNewRecord ? `New ${model.label.toLowerCase()}` : model.label)}</h1>
          <p>{description ?? model.description ?? `Metadata-driven ${model.label.toLowerCase()} records for ${configuration?.name ?? "this demo company"}. Demonstration data only.`}</p>
        </div>
      </header>
      <div className="demo-banner">
        <span className="demo-banner__dot" />
        <p><strong>Mock view engine.</strong> {banner ?? "Records, permissions, workflow changes and aggregation are demonstration-only."}</p>
        <span>{configuration?.businessType ?? "Mock environment"}</span>
      </div>
      {!isNewRecord && !recordId && !hideViewSwitcher && <ViewSwitcher views={model.views} permissions={model.permissions} activeViewId={view.id} onSelect={setView} />}
      {mutationError && <div className="engine-form-error" role="alert">{mutationError}</div>}
      {view.type === "form" && recordId && !recordState ? (
        <div className="engine-state engine-state--loading" role="status" aria-label="Loading record"><span /><span /><span /></div>
      ) : (
        <div id="engine-view-content">
        <UniversalViewRenderer
          key={`${model.id}-${view.id}-${searchParams.get("tab") ?? ""}`}
          model={model}
          view={view}
          provider={engine}
          companyId={companyId}
          role={role}
          relationOptions={relationOptions}
          initialFilters={initialFilters}
          dataRevision={refreshVersion}
          rowActions={rowActions ? (record) => rowActions(record).map((action) => ({ ...action, onClick: () => void runRowAction(action) })) : undefined}
          records={records}
          record={currentRecord}
          initialMode={isNewRecord ? "create" : "read"}
          notifications={notifications}
          actionRegistry={actionRegistry}
          onOpen={openRecord}
          onCreate={createRecord}
          onOpenRelated={openRelated}
          onCreateRelated={createRelated}
          onSaved={recordSaved}
          onCancel={cancelForm}
          onDuplicate={(record) => void duplicateRecord(record)}
          onTransition={(record, stageId) => void transitionRecord(record, stageId)}
          onUpdate={(record, values) => void updateRecord(record, values)}
          onDrilldown={setDrilldownRecords}
          onBulkAction={(actionId, selected) => void runBulkAction(actionId, selected)}
        />
        </div>
      )}
      {currentRecord && supportsRecordPulse(model.id) && (
        <RecordPulse model={model} record={currentRecord} onOpenRelated={() => openRecord(currentRecord)} />
      )}
      <Dialog.Root open={drilldownRecords.length > 0} onOpenChange={(open) => { if (!open) setDrilldownRecords([]); }}>
        <Dialog.Portal>
          <Dialog.Overlay className="engine-dialog-overlay" />
          <Dialog.Content className="engine-record-preview">
            <Dialog.Title>Related {model.label.toLowerCase()} records</Dialog.Title>
            <Dialog.Description>Records contributing to this summary</Dialog.Description>
            <ul className="engine-drilldown-list">
              {drilldownRecords.map((record) => <li key={record.id}><button type="button" className="engine-inline-link" onClick={() => { setDrilldownRecords([]); openRecord(record); }}>{String(record.values[model.recordLabelField] ?? record.id)}</button><span>{formatFieldValue(model.fields.find((field) => field.type === "money") ?? { name: "value", label: "Amount", type: "money" }, Object.values(record.values).find((value) => typeof value === "number"))}</span></li>)}
            </ul>
            <Dialog.Close asChild><button type="button" className="button button--secondary">Close</button></Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
