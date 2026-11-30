import type { ComponentType } from "react";
import type { EngineDataProvider, FieldDefinition, ViewType } from "./contracts";

export type RendererId = "list" | "form" | "kanban" | "calendar" | "graph" | "pivot" | "activity";

export interface FieldRendererProps {
  field: FieldDefinition;
  value: unknown;
  options?: Array<{ value: string; label: string; tone?: string }>;
  disabled?: boolean;
  readOnly?: boolean;
  loading?: boolean;
  invalid?: boolean;
  required?: boolean;
  relationOptions?: Record<string, Array<{ value: string; label: string }>>;
  provider?: Partial<EngineDataProvider>;
  companyId?: string;
  role?: string;
  onChange?: (value: unknown) => void;
  onError?: (message?: string) => void;
  onOpenRelated?: (model: string, id: string | number) => void;
  onCreateRelated?: (model: string) => void;
}

export type FieldRenderer = ComponentType<FieldRendererProps>;
export type ActionHandler = (context: { modelId: string; recordId?: string | number; values?: Record<string, unknown> }) => Promise<void> | void;

export class ViewRegistry {
  private readonly renderers = new Map<ViewType, RendererId>();

  register(type: ViewType, rendererId: RendererId) {
    this.renderers.set(type, rendererId);
  }

  resolve(type: string): { supported: true; rendererId: RendererId } | { supported: false; rendererId: null } {
    const rendererId = this.renderers.get(type as ViewType);
    return rendererId ? { supported: true, rendererId } : { supported: false, rendererId: null };
  }

  supportedTypes(): ViewType[] {
    return [...this.renderers.keys()];
  }
}

export class FieldRegistry {
  private readonly renderers = new Map<string, FieldRenderer>();

  register(key: string, renderer: FieldRenderer) {
    this.renderers.set(key, renderer);
  }

  registerMany(entries: Record<string, FieldRenderer>) {
    for (const [key, renderer] of Object.entries(entries)) this.register(key, renderer);
  }

  resolve(field: FieldDefinition): FieldRenderer | null {
    return this.renderers.get(field.widget ?? field.type) ?? null;
  }

  supports(key: string) {
    return this.renderers.has(key);
  }

  keys() {
    return [...this.renderers.keys()];
  }
}

export class ActionRegistry {
  private readonly handlers = new Map<string, ActionHandler>();

  register(id: string, handler: ActionHandler) {
    this.handlers.set(id, handler);
  }

  async execute(id: string, context: Parameters<ActionHandler>[0]) {
    const handler = this.handlers.get(id);
    if (!handler) throw new Error(`Unsupported action handler '${id}'.`);
    await handler(context);
  }
}

export const viewRegistry = new ViewRegistry();
for (const type of ["list", "form", "kanban", "calendar", "graph", "pivot", "activity"] as const) {
  viewRegistry.register(type, type);
}

export const fieldRegistry = new FieldRegistry();
/** Phase 05 widget registry. FieldControl prefers this when metadata declares `widget`. */
export const widgetRegistry = new FieldRegistry();
export const actionRegistry = new ActionRegistry();
