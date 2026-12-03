import { describe, expect, it } from "vitest";
import type { SpecializedInterfaceDefinition } from "./contracts";
import { SpecializedRegistry } from "./registry";

function definition(id: string, layoutType: string): SpecializedInterfaceDefinition {
  return {
    id, moduleId: id, label: id, description: `${id} workspace`, group: "Test",
    applicationId: "test", route: `/test/${id}`,
    requiredApplications: [], requiredFeatures: [], requiredPermissions: [],
    layoutType, actions: ["open"], dataRequirements: ["records"],
    deviceLayouts: ["desktop"], loadingBehavior: "inline", fallback: "explanation",
  };
}

const renderer = () => Promise.resolve({ default: () => null });
const override = () => Promise.resolve({ default: () => null });

describe("specialized renderer registry", () => {
  it("resolves a renderer from layout metadata instead of the interface id", async () => {
    const registry = new SpecializedRegistry([definition("rental-week", "weekly-board")]);
    registry.registerLayout("weekly-board", renderer);
    const target = registry.resolve("rental-week")!;
    expect(registry.hasRenderer(target)).toBe(true);
    expect(await registry.loadRenderer(target)).toBeTypeOf("function");
  });

  it("reuses one registered layout for many interfaces, including an unknown application", () => {
    const registry = new SpecializedRegistry([definition("pos", "pos-workspace"), definition("retail-unknown", "pos-workspace")]);
    registry.registerLayout("pos-workspace", renderer);
    expect(registry.resolveRenderer(registry.resolve("pos")!)).toBe(renderer);
    expect(registry.resolveRenderer(registry.resolve("retail-unknown")!)).toBe(renderer);
  });

  it("prefers an interface-specific renderer over its layout renderer", () => {
    const registry = new SpecializedRegistry([definition("data-import", "wizard")]);
    registry.registerLayout("wizard", renderer);
    registry.registerLoader("data-import", override);
    expect(registry.resolveRenderer(registry.resolve("data-import")!)).toBe(override);
  });

  it("keeps an unknown layout registered but unrendered", () => {
    const registry = new SpecializedRegistry([definition("dispatch", "dispatch-board")]);
    registry.registerLayout("weekly-board", renderer);
    const target = registry.resolve("dispatch")!;
    expect(registry.resolve("dispatch")).toBe(target);
    expect(target.actions).toEqual(["open"]);
    expect(registry.hasRenderer(target)).toBe(false);
    expect(registry.listLayouts()).toEqual(["weekly-board"]);
  });
});
