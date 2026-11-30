import { describe, expect, it } from "vitest";
import { applicationCatalog, applicationCatalogById } from "./catalog";
import { parseApplicationCatalog } from "./schema";

describe("application catalog metadata", () => {
  it("validates and exposes the full illustrative catalog", () => {
    expect(applicationCatalog.length).toBe(26);
    expect(applicationCatalogById.get("sales")?.name).toBe("Sales");
    expect(parseApplicationCatalog(applicationCatalog)).toHaveLength(26);
  });

  it("rejects invalid metadata at the trust boundary", () => {
    const invalid = [{ ...applicationCatalog[0], accent: "not-an-accent" }];
    expect(() => parseApplicationCatalog(invalid)).toThrow(/Invalid application metadata/);
  });

  it("covers every required metadata contract", () => {
    for (const application of applicationCatalog) {
      expect(application.id).toBeTruthy();
      expect(application.name).toBeTruthy();
      expect(application.description).toBeTruthy();
      expect(application.category).toBeTruthy();
      expect(application.icon).toBeTruthy();
      expect(application.publisher).toBeTruthy();
      expect(application.version).toBeTruthy();
      expect(application.availableVersion).toBeTruthy();
      expect(application.initialState).toBeTruthy();
      expect(Array.isArray(application.dependencies)).toBe(true);
      expect(Array.isArray(application.supportedModels)).toBe(true);
      expect(Array.isArray(application.views)).toBe(true);
      expect(application.navigation.length).toBeGreaterThan(0);
      expect(application.settings.length).toBeGreaterThan(0);
      expect(application.features.length).toBeGreaterThan(0);
      expect(application.compatibility.minClientVersion).toBeTruthy();
      expect(application.permissionRequirements.installRoles.length).toBeGreaterThan(0);
    }
  });
});
