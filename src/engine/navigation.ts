import type { NavigationApplication, NavigationItem } from "../types/domain";
import type { EngineDataProvider } from "./contracts";

function declaredModelIds(items: NavigationItem[]): Set<string> {
  const ids = new Set<string>();
  const walk = (entries: NavigationItem[]) => {
    for (const entry of entries) {
      if (entry.path?.startsWith("/data/")) ids.add(decodeURIComponent(entry.path.slice("/data/".length)));
      if (entry.children) walk(entry.children);
    }
  };
  walk(items);
  return ids;
}

export async function addModelNavigation(
  current: NavigationApplication[],
  provider: Pick<EngineDataProvider, "listApplications" | "listModels">,
  companyId: string,
  role?: string,
): Promise<NavigationApplication[]> {
  const [applications, models] = await Promise.all([
    provider.listApplications(companyId),
    provider.listModels(undefined, companyId, role),
  ]);
  const next = [...current];
  for (const application of applications.filter((entry) => entry.installed && entry.enabled)) {
    const appModels = models.filter((model) => model.applicationId === application.id && model.permissions.canRead);
    if (!appModels.length) continue;
    const currentApp = next.findIndex((entry) => entry.id === application.id);
    // Metadata-declared model destinations win; only undeclared models fall back to "Records".
    const declared = currentApp >= 0 ? declaredModelIds(next[currentApp].items) : new Set<string>();
    const items: NavigationItem[] = appModels.filter((model) => !declared.has(model.id)).map((model) => ({
      id: `model-${model.id}`,
      label: model.label,
      path: `/data/${encodeURIComponent(model.id)}`,
      enabled: true,
    }));
    if (!items.length) continue;
    if (currentApp >= 0) {
      const currentItems = next[currentApp].items;
      next[currentApp] = {
        ...next[currentApp],
        items: [
          ...currentItems,
          { id: `engine-${application.id}-models`, label: "Records", enabled: true, children: items },
        ],
      };
    } else {
      next.push({
        id: application.id,
        name: application.label,
        installed: true,
        enabled: true,
        items,
      });
    }
  }
  return next;
}
