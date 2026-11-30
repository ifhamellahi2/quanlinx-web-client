import { describe, expect, it } from "vitest";
import { specializedInterfaces } from "./metadata";
import { parseSpecializedCatalog } from "./schema";

const valid = {
  id: "test", moduleId: "test", label: "Test", description: "Test interface", group: "Testing",
  applicationId: "contacts", route: "/work/test", requiredApplications: ["contacts"],
  requiredFeatures: [], requiredPermissions: ["model.contact.read"], layoutType: "wizard",
  actions: ["open"], dataRequirements: ["fields"], deviceLayouts: ["desktop"],
  loadingBehavior: "inline", fallback: "explanation",
};

describe("specialized catalog schema", () => {
  it("accepts the shipped catalog and rejects duplicate identity or route", () => {
    expect(parseSpecializedCatalog(specializedInterfaces).length).toBe(11);
    expect(() => parseSpecializedCatalog([valid, valid])).toThrow(/duplicate interface/);
    expect(() => parseSpecializedCatalog([valid, { ...valid, id: "other" }])).toThrow(/duplicate route/);
  });

  it("validates metadata boundaries", () => {
    expect(() => parseSpecializedCatalog([{ ...valid, route: "work/test" }])).toThrow(/Invalid specialized metadata/);
    expect(() => parseSpecializedCatalog([{ ...valid, layoutType: "unknown" }])).toThrow(/Invalid specialized metadata/);
    expect(() => parseSpecializedCatalog([{ ...valid, extra: true }])).toThrow(/Invalid specialized metadata/);
    expect(() => parseSpecializedCatalog([{ ...valid, actions: [] }])).toThrow(/Invalid specialized metadata/);
  });
});
