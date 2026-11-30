import { z } from "zod";
import type { SpecializedInterfaceDefinition } from "./contracts";

const definitionSchema = z.object({
  id: z.string().min(1),
  moduleId: z.string().min(1),
  label: z.string().min(1),
  description: z.string().min(1),
  group: z.string().min(1),
  applicationId: z.string().min(1),
  route: z.string().startsWith("/"),
  requiredApplications: z.array(z.string().min(1)),
  requiredFeatures: z.array(z.string().min(1)),
  requiredPermissions: z.array(z.string().min(1)),
  layoutType: z.enum([
    "pos-workspace", "scan-workspace", "workstation", "reconciliation",
    "document-library", "communication", "timeline", "wizard",
    "document-preview", "configuration",
  ]),
  actions: z.array(z.string().min(1)).min(1),
  dataRequirements: z.array(z.string().min(1)).min(1),
  deviceLayouts: z.array(z.enum(["desktop", "tablet", "mobile", "touch"])).min(1),
  loadingBehavior: z.enum(["route-skeleton", "workspace-skeleton", "inline"]),
  fallback: z.enum(["explanation", "pending-feature"]),
}).strict();

export function parseSpecializedCatalog(value: unknown): SpecializedInterfaceDefinition[] {
  const result = z.array(definitionSchema).safeParse(value);
  if (!result.success) {
    throw new Error(`Invalid specialized metadata: ${result.error.issues.map((issue) => issue.message || issue.path.join(".")).join("; ")}`);
  }
  const ids = new Set<string>();
  const routes = new Set<string>();
  for (const definition of result.data) {
    if (ids.has(definition.id)) throw new Error(`Invalid specialized metadata: duplicate interface '${definition.id}'.`);
    if (routes.has(definition.route)) throw new Error(`Invalid specialized metadata: duplicate route '${definition.route}'.`);
    ids.add(definition.id);
    routes.add(definition.route);
  }
  return result.data;
}
