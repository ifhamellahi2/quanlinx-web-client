import type { AppNotification } from "../../types/domain";
import type { EngineDataProvider, EngineRecord, ModelDefinition, ViewDefinition } from "../contracts";
import { viewRegistry, type ActionRegistry } from "../registries";
import { UniversalActivityView } from "./UniversalActivityView";
import { UniversalCalendarView } from "./UniversalCalendarView";
import { UniversalFormView } from "./UniversalFormView";
import { UniversalGraphView } from "./UniversalGraphView";
import { UniversalKanbanView } from "./UniversalKanbanView";
import { UniversalListView } from "./UniversalListView";
import { UniversalPivotView } from "./UniversalPivotView";

export function UniversalViewRenderer({
  model,
  view,
  provider,
  companyId,
  role,
  relationOptions,
  records = [],
  record,
  initialMode,
  notifications,
  initialFilters,
  dataRevision,
  rowActions,
  onOpen,
  onCreate,
  onSaved,
  onCancel,
  onTransition,
  onUpdate,
  onDrilldown,
  onBulkAction,
  onDuplicate,
  onOpenRelated,
  onCreateRelated,
  actionRegistry,
}: {
  model: ModelDefinition;
  view: ViewDefinition;
  provider: EngineDataProvider;
  companyId?: string;
  role?: string;
  relationOptions?: Record<string, Array<{ value: string; label: string }>>;
  records?: EngineRecord[];
  record?: EngineRecord;
  initialMode?: "read" | "edit" | "create";
  notifications?: AppNotification[];
  initialFilters?: import("../contracts").FilterGroup;
  dataRevision?: number;
  rowActions?: (record: EngineRecord) => Array<{ id: string; label: string; onClick: () => void; disabled?: boolean }>;
  onOpen: (record: EngineRecord) => void;
  onCreate?: () => void;
  onSaved?: (record: EngineRecord) => void;
  onCancel?: () => void;
  onTransition?: (record: EngineRecord, stageId: string) => void;
  onUpdate?: (record: EngineRecord, values: Record<string, unknown>) => void;
  onDrilldown: (records: EngineRecord[]) => void;
  onBulkAction?: (actionId: string, records: EngineRecord[]) => void;
  onDuplicate?: (record: EngineRecord) => void;
  onOpenRelated?: (model: string, id: string | number) => void;
  onCreateRelated?: (model: string) => void;
  actionRegistry?: ActionRegistry;
}) {
  const renderer = viewRegistry.resolve(view.type);
  if (!renderer.supported) {
    const typeLabel = view.type === "unsupported" ? view.originalType : view.type;
    return <div className="engine-state" role="status"><strong>View not available</strong><p>The {typeLabel} renderer is not registered in this client.</p></div>;
  }

  switch (renderer.rendererId) {
    case "list":
      return view.type === "list"
        ? <UniversalListView model={model} view={view} provider={provider} companyId={companyId} role={role} relationOptions={relationOptions} initialFilters={initialFilters} dataRevision={dataRevision} onOpen={onOpen} onCreate={onCreate} onDuplicate={onDuplicate} onBulkAction={onBulkAction} rowActions={rowActions} />
        : <UnsupportedView model={model} view={view} />;
    case "form":
      return view.type === "form"
        ? <UniversalFormView model={model} view={view} record={record} provider={provider} companyId={companyId} role={role} initialMode={initialMode} relationOptions={relationOptions} registry={actionRegistry} onSaved={onSaved} onCancel={onCancel} onOpenRelated={onOpenRelated} onCreateRelated={onCreateRelated} />
        : <UnsupportedView model={model} view={view} />;
    case "kanban":
      return view.type === "kanban"
        ? <UniversalKanbanView model={model} view={view} records={records} onOpen={onOpen} onCreate={onCreate} onTransition={onTransition} />
        : <UnsupportedView model={model} view={view} />;
    case "calendar":
      return view.type === "calendar"
        ? <UniversalCalendarView model={model} view={view} records={records} onOpen={onOpen} onCreate={onCreate} />
        : <UnsupportedView model={model} view={view} />;
    case "graph":
      return view.type === "graph"
        ? <UniversalGraphView model={model} view={view} records={records} onDrilldown={onDrilldown} />
        : <UnsupportedView model={model} view={view} />;
    case "pivot":
      return view.type === "pivot"
        ? <UniversalPivotView model={model} view={view} records={records} onDrilldown={onDrilldown} />
        : <UnsupportedView model={model} view={view} />;
    case "activity":
      return view.type === "activity"
        ? <UniversalActivityView model={model} view={view} records={records} notifications={notifications} onOpen={onOpen} onCreate={onCreate} onUpdate={onUpdate} />
        : <UnsupportedView model={model} view={view} />;
  }
}

function UnsupportedView({ model, view }: { model: ModelDefinition; view: ViewDefinition }) {
  return <div className="engine-state" role="status"><strong>View metadata mismatch</strong><p>{view.label} cannot render records from {model.label}.</p></div>;
}
