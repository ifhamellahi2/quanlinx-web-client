import { z } from "zod";
import type { ApplicationMetadata } from "./contracts";

const categories = [
  "Sales", "Customer", "Data", "Operations", "Finance", "Manufacturing",
  "People", "Services", "Productivity", "Developer",
] as const;
const accents = ["iris", "sky", "sage", "amber", "rose"] as const;
const states = [
  "available", "installed", "installing", "installation-failed", "update-available",
  "updating", "update-failed", "uninstalling", "uninstallation-failed", "unavailable", "incompatible",
] as const;

const navigationSchema: z.ZodType<ApplicationMetadata["navigation"][number]> = z.lazy(() => z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  path: z.string().min(1).optional(),
  enabled: z.boolean(),
  requiredRole: z.array(z.string()).optional(),
  requiredRoles: z.array(z.string()).optional(),
  children: z.array(navigationSchema).optional(),
}).strict());

const applicationSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().min(1),
  category: z.enum(categories),
  icon: z.string().min(1),
  accent: z.enum(accents),
  publisher: z.string().min(1),
  version: z.string().min(1),
  availableVersion: z.string().min(1),
  initialState: z.enum(states),
  platform: z.boolean().optional(),
  dependencies: z.array(z.object({
    id: z.string().min(1),
    type: z.enum(["required", "optional"]),
    minVersion: z.string().optional(),
    reason: z.string().optional(),
  }).strict()),
  supportedModels: z.array(z.string()),
  views: z.array(z.string()),
  navigation: z.array(navigationSchema),
  settings: z.array(z.object({
    id: z.string().min(1),
    label: z.string().min(1),
    description: z.string().min(1),
    path: z.string().min(1),
    preview: z.array(z.string()).min(1),
  }).strict()),
  features: z.array(z.object({
    id: z.string().min(1),
    label: z.string().min(1),
    description: z.string().min(1),
    enabledByDefault: z.boolean(),
  }).strict()),
  compatibility: z.object({
    minClientVersion: z.string().min(1),
    supportedCompanies: z.array(z.string()).optional(),
    incompatibleCompanies: z.array(z.string()).optional(),
    incompatibleWith: z.array(z.string()).optional(),
    notes: z.string().min(1),
  }).strict(),
  permissionRequirements: z.object({
    installRoles: z.array(z.string()).min(1),
    updateRoles: z.array(z.string()).min(1),
    uninstallRoles: z.array(z.string()).min(1),
    configureRoles: z.array(z.string()).min(1),
    navigationRoles: z.array(z.string()).min(1),
  }).strict(),
  releaseNotes: z.array(z.string()).min(1),
  dependencyChanges: z.array(z.string()),
  compatibilityWarnings: z.array(z.string()),
  dashboardWidgets: z.array(z.string()),
  installBehavior: z.object({
    mockFailure: z.boolean().optional(),
    failureMessage: z.string().optional(),
    conflictWith: z.array(z.string()).optional(),
  }).strict().optional(),
}).strict();

const catalogSchema = z.array(applicationSchema).min(1);

export function parseApplicationCatalog(value: unknown): ApplicationMetadata[] {
  const result = catalogSchema.safeParse(value);
  if (!result.success) {
    const first = result.error.issues[0];
    const path = first?.path.join(".") || "catalog";
    throw new Error(`Invalid application metadata at ${path}: ${first?.message ?? "unknown validation error"}`);
  }
  return result.data as ApplicationMetadata[];
}
