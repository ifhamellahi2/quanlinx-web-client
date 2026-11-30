import { applicationCatalog } from "./catalog";
import type {
  ApplicationDependencyReport,
  ApplicationDependencyRequirement,
  ApplicationMetadata,
  ApplicationPlan,
  DependencyStatus,
} from "./contracts";
import { toApplicationCatalogEntry } from "./state";

function versionAtLeast(current: string | undefined, minimum: string | undefined): boolean {
  if (!minimum) return true;
  if (!current) return false;
  const parse = (value: string) => value.split(".").map((part) => Number.parseInt(part, 10) || 0);
  const left = parse(current);
  const right = parse(minimum);
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    const a = left[index] ?? 0;
    const b = right[index] ?? 0;
    if (a > b) return true;
    if (a < b) return false;
  }
  return true;
}

export function detectCircularDependencies(applicationId: string, catalog: ApplicationMetadata[] = applicationCatalog): string[] {
  const byId = new Map(catalog.map((application) => [application.id, application]));
  const visiting = new Set<string>();
  const visited = new Set<string>();
  let cycle: string[] = [];

  function walk(id: string, path: string[]) {
    if (cycle.length) return;
    if (visiting.has(id)) {
      cycle = path.slice(path.indexOf(id));
      return;
    }
    if (visited.has(id)) return;
    visiting.add(id);
    const metadata = byId.get(id);
    for (const dependency of metadata?.dependencies ?? []) {
      walk(dependency.id, [...path, dependency.id]);
    }
    visiting.delete(id);
    visited.add(id);
  }

  walk(applicationId, [applicationId]);
  return cycle;
}

function dependencyStatus(
  requirement: ApplicationDependencyRequirement,
  companyId: string,
  byId: Map<string, ApplicationMetadata>,
): DependencyStatus {
  const metadata = byId.get(requirement.id);
  const name = metadata?.name ?? requirement.id;
  const entry = metadata ? toApplicationCatalogEntry(metadata, companyId) : undefined;
  const incompatible = !metadata || entry?.state === "incompatible" || entry?.state === "unavailable";
  const installed = Boolean(entry?.installed);
  return {
    ...requirement,
    name,
    installed,
    incompatible,
    versionSatisfied: versionAtLeast(entry?.installedVersion, requirement.minVersion),
  };
}

export function resolveDependencyReport(
  applicationId: string,
  companyId: string,
  catalog: ApplicationMetadata[] = applicationCatalog,
): ApplicationDependencyReport {
  const byId = new Map(catalog.map((application) => [application.id, application]));
  const metadata = byId.get(applicationId);
  if (!metadata) throw new Error(`Unknown application '${applicationId}'.`);
  const target = toApplicationCatalogEntry(metadata, companyId);
  const required = metadata.dependencies.filter((dependency) => dependency.type === "required").map((dependency) => dependencyStatus(dependency, companyId, byId));
  const optional = metadata.dependencies.filter((dependency) => dependency.type === "optional").map((dependency) => dependencyStatus(dependency, companyId, byId));
  const all = [...required, ...optional];
  const missing = required.filter((dependency) => !dependency.installed || !dependency.versionSatisfied);
  const installed = all.filter((dependency) => dependency.installed);
  const incompatible = all.filter((dependency) => dependency.incompatible);

  const conflicts = catalog
    .filter((candidate) => {
      if (candidate.id === applicationId) return false;
      const installedCandidate = toApplicationCatalogEntry(candidate, companyId).installed;
      const candidateBlocksTarget = candidate.compatibility.incompatibleWith?.includes(applicationId);
      const targetBlocksCandidate = metadata.compatibility.incompatibleWith?.includes(candidate.id);
      return installedCandidate && Boolean(candidateBlocksTarget || targetBlocksCandidate);
    })
    .map((candidate) => dependencyStatus({ id: candidate.id, type: "required", reason: "Incompatible installed application" }, companyId, byId));

  const dependents = catalog
    .filter((candidate) => candidate.dependencies.some((dependency) => dependency.id === applicationId && dependency.type === "required"))
    .map((candidate) => toApplicationCatalogEntry(candidate, companyId));

  const addOns = missing
    .map((dependency) => byId.get(dependency.id))
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))
    .map((entry) => toApplicationCatalogEntry(entry, companyId));

  const circular = detectCircularDependencies(applicationId, catalog);
  const reasons: string[] = [];
  if (target.state === "unavailable") reasons.push("This application is unavailable for the selected company.");
  if (target.state === "incompatible") reasons.push("This application is incompatible with the selected company configuration.");
  if (incompatible.length) reasons.push(`Dependent applications are incompatible: ${incompatible.map((dependency) => dependency.name).join(", ")}.`);
  if (conflicts.length) reasons.push(`Conflicts with installed applications: ${conflicts.map((dependency) => dependency.name).join(", ")}.`);
  if (circular.length) reasons.push(`Circular dependency detected: ${circular.join(" → ")}.`);

  return {
    applicationId,
    required,
    optional,
    missing,
    installed,
    incompatible,
    conflicts,
    circular,
    dependents,
    addOns,
    blocked: reasons.length > 0,
    reasons,
  };
}

export function createInstallationPlan(
  applicationId: string,
  companyId: string,
  catalog: ApplicationMetadata[] = applicationCatalog,
): ApplicationPlan {
  const byId = new Map(catalog.map((application) => [application.id, application]));
  const metadata = byId.get(applicationId);
  if (!metadata) throw new Error(`Unknown application '${applicationId}'.`);
  const dependencyReport = resolveDependencyReport(applicationId, companyId, catalog);
  const target = toApplicationCatalogEntry(metadata, companyId);
  return {
    applicationId,
    state: target.state,
    addOns: dependencyReport.addOns,
    dependencyReport,
    warnings: [
      ...metadata.compatibilityWarnings,
      ...dependencyReport.circular.map((id) => `Circular dependency: ${id}`),
    ],
    confirmed: !dependencyReport.blocked,
  };
}
