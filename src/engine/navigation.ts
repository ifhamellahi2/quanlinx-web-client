import type { NavigationApplication, NavigationItem } from "../types/domain";
import type { EngineDataProvider } from "./contracts";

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
    const items: NavigationItem[] = appModels.map((model) => ({
      id: `model-${model.id}`,
      label: model.label,
      path: `/data/${encodeURIComponent(model.id)}`,
      enabled: true,
    }));
    const currentApp = next.findIndex((entry) => entry.id === application.id);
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
