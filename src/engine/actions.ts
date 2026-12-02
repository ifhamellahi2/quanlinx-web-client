import type { Condition, EngineDataProvider, ModelDefinition, RecordIdentifier } from "./contracts";
import { evaluateCondition, evaluationContext } from "./conditions";
import { ActionRegistry } from "./registries";

async function assertActionResult(result: Awaited<ReturnType<EngineDataProvider["transition"]>>) {
  if (result.errors?.length) throw new Error(result.errors.map((issue) => issue.message).join(" "));
}

function registerAction(
  registry: ActionRegistry,
  action: { handler: string; condition?: Condition },
  handler: Parameters<ActionRegistry["register"]>[1],
  context: Record<string, unknown>,
) {
  registry.register(action.handler, (actionContext) => {
    if (action.condition && actionContext.values && !evaluateCondition(action.condition, actionContext.values, context)) return;
    return handler(actionContext);
  });
}

export function createModelActionRegistry(provider: EngineDataProvider, model: ModelDefinition, companyId: string, role?: string) {
  const registry = new ActionRegistry();
  const context = evaluationContext(role, companyId, model.id);
  for (const action of model.actions ?? []) {
    if (action.handler === "sale.confirm") {
      registerAction(registry, action, async ({ recordId }) => {
        if (recordId === undefined) throw new Error("Choose a sales order first.");
        await assertActionResult(await provider.transition(model.id, recordId, "confirmed", companyId, role));
      }, context);
    } else if (action.handler === "purchase.receive") {
      registerAction(registry, action, async ({ recordId }) => {
        if (recordId === undefined) throw new Error("Choose a purchase order first.");
        await assertActionResult(await provider.transition(model.id, recordId, "received", companyId, role));
      }, context);
    } else if (action.handler === "production.start") {
      registerAction(registry, action, async ({ recordId }) => {
        if (recordId === undefined) throw new Error("Choose a manufacturing order first.");
        await assertActionResult(await provider.transition(model.id, recordId, "in_progress", companyId, role));
      }, context);
    } else if (action.handler === "field.job.start") {
      registerAction(registry, action, async ({ recordId }) => {
        if (recordId === undefined) throw new Error("Choose a service job first.");
        await assertActionResult(await provider.transition(model.id, recordId, "in_progress", companyId, role));
      }, context);
    } else if (action.handler === "activity.complete") {
      registerAction(registry, action, async ({ recordId, values }) => {
        if (recordId === undefined || !values) throw new Error("Choose an activity first.");
        const statusField = model.workflow?.field ?? "status";
        const result = await provider.update(model.id, recordId, { ...values, [statusField]: "done" }, companyId, role);
        if (result.errors?.length) throw new Error(result.errors.map((issue) => issue.message).join(" "));
      }, context);
    }
  }
  return registry;
}

export async function executeBulkAction(
  registry: ActionRegistry,
  actionId: string,
  modelId: string,
  recordIds: RecordIdentifier[],
  records: Array<{ id: RecordIdentifier; values: Record<string, unknown> }>,
) {
  for (const recordId of recordIds) {
    const record = records.find((item) => item.id === recordId);
    await registry.execute(actionId, { modelId, recordId, values: record?.values });
  }
}
