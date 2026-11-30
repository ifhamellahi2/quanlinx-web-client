import { getConfiguredApplicationIds } from "../applications/state";
import { defaultSettingValues, settingsCategoryByFieldId, settingsFieldsById } from "../settings/metadata";
import { companyKey, installationKey, readStoredSettingValues } from "../settings/state";
import type { SpecializedInterfaceDefinition } from "./contracts";
import { specializedInterfaces } from "./metadata";

function featureEnabled(featureId: string, companyId: string): boolean {
  const field = settingsFieldsById.get(featureId);
  if (!field) return false;
  const stored = readStoredSettingValues();
  const defaults = defaultSettingValues();
  const applicationId = settingsCategoryByFieldId.get(featureId)?.applicationId ?? "general";
  const key = field.scope === "company" ? companyKey(companyId, applicationId, featureId) : installationKey(applicationId, featureId);
  return Object.prototype.hasOwnProperty.call(stored, key) ? stored[key] === true : defaults[featureId] === true;
}

export function visibleSpecializedInterfaces(companyId: string): SpecializedInterfaceDefinition[] {
  const applications = getConfiguredApplicationIds(companyId);
  return specializedInterfaces.filter((definition) =>
    definition.requiredApplications.every((id) => applications.includes(id))
    && definition.requiredFeatures.every((id) => featureEnabled(id, companyId)),
  );
}
