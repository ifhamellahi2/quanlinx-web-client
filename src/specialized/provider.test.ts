import { beforeEach, describe, expect, it } from "vitest";
import { resetAdministrationState } from "../administration/state";
import { resetApplicationState } from "../applications/state";
import { resetSettingsState } from "../settings/provider";
import { installationKey, writeSettingValues } from "../settings/state";
import { visibleSpecializedInterfaces } from "./navigation";
import { specializedProvider } from "./provider";

const admin = "user-samira";
const member = "user-demo";

beforeEach(() => {
  resetAdministrationState();
  resetApplicationState();
  resetSettingsState();
});

describe("specialized catalog provider", () => {
  it("checks application, feature and permission requirements", async () => {
    const pos = await specializedProvider.getAvailability("pos", "company-1", admin);
    expect(pos.available).toBe(true);

    const missingApp = await specializedProvider.getAvailability("pos", "company-3", admin);
    expect(missingApp.available).toBe(false);
    expect(missingApp.missingApplications).toContain("sales");

    const missingFeature = await specializedProvider.getAvailability("barcode", "company-1", admin);
    expect(missingFeature.missingFeatures).toContain("inventory.barcode.enabled");

    const missingPermission = await specializedProvider.getAvailability("customization", "company-1", member);
    expect(missingPermission.missingPermissions).toContain("admin.roles.write");

    const unknown = await specializedProvider.getAvailability("unknown", "company-1", admin);
    expect(unknown.reasons[0]).toMatch(/not registered/);
  });

  it("reveals a feature-only workspace after the setting is enabled", async () => {
    expect(visibleSpecializedInterfaces("company-1").some((item) => item.id === "barcode")).toBe(false);
    writeSettingValues({ [installationKey("inventory", "inventory.barcode.enabled")]: true });
    expect(visibleSpecializedInterfaces("company-1").some((item) => item.id === "barcode")).toBe(true);
    expect((await specializedProvider.getAvailability("barcode", "company-1", admin)).available).toBe(true);
  });

  it("hides specialized navigation when a company lacks the application", () => {
    expect(visibleSpecializedInterfaces("company-3").some((item) => item.id === "pos")).toBe(false);
    expect(visibleSpecializedInterfaces("company-3").some((item) => item.id === "planning")).toBe(false);
    expect(visibleSpecializedInterfaces("company-1").some((item) => item.id === "pos")).toBe(true);
  });
});
