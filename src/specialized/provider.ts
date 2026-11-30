import { getConfiguredApplicationIds } from "../applications/state";
import { administrationProvider } from "../administration/provider";
import { isTruthySetting } from "../settings/contracts";
import { settingsProvider } from "../settings/provider";
import type { SpecializedAvailability, SpecializedCatalogProvider } from "./contracts";
import { specializedRegistry } from "./registry";

function unavailable(interfaceId: string, reason: string): SpecializedAvailability {
  return { interfaceId, available: false, missingApplications: [], missingFeatures: [], missingPermissions: [], reasons: [reason] };
}

export const specializedProvider: SpecializedCatalogProvider = {
  async listInterfaces() {
    return specializedRegistry.list();
  },

  async getInterface(interfaceId) {
    return specializedRegistry.resolve(interfaceId);
  },

  async getAvailability(interfaceId, companyId, userId) {
    const definition = specializedRegistry.resolve(interfaceId);
    if (!definition) return unavailable(interfaceId, "This specialized interface is not registered.");

    const configured = getConfiguredApplicationIds(companyId);
    const missingApplications = definition.requiredApplications.filter((id) => !configured.includes(id));
    const values = await settingsProvider.getValues({ companyId, userId });
    const missingFeatures = definition.requiredFeatures.filter((id) => !isTruthySetting(values[id]));
    const permissions = await administrationProvider.getEffectivePermissions(companyId, userId);
    const missingPermissions = definition.requiredPermissions.filter((id) => !permissions.some((permission) => permission.permissionId === id && permission.allowed));

    const reasons: string[] = [];
    if (missingApplications.length) reasons.push(`Required application${missingApplications.length > 1 ? "s" : ""}: ${missingApplications.join(", ")}.`);
    if (missingFeatures.length) reasons.push(`Required feature${missingFeatures.length > 1 ? "s" : ""}: ${missingFeatures.join(", ")}.`);
    if (missingPermissions.length) reasons.push(`Required permission${missingPermissions.length > 1 ? "s" : ""}: ${missingPermissions.join(", ")}.`);

    return {
      interfaceId,
      available: reasons.length === 0,
      missingApplications,
      missingFeatures,
      missingPermissions,
      reasons,
    };
  },
};
