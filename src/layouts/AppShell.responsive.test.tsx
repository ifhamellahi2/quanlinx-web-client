import { describe, expect, it } from "vitest";
import type { NavigationApplication } from "../types/domain";
import { resolveMobilePrimaryItems } from "./AppShell";

function app(id: string, path: string, enabled = true, installed = true): NavigationApplication {
  return { id, name: id, installed, enabled, items: [{ id: `${id}-item`, label: id, path, enabled }] };
}

describe("mobile primary navigation", () => {
  it("uses home, sales and inventory as the default destinations", () => {
    const items = resolveMobilePrimaryItems([
      app("dashboard", "/"),
      app("sales", "/data/sale.order"),
      app("inventory", "/data/stock.quant"),
      app("contacts", "/contacts"),
      app("app-center", "/apps"),
    ]);
    expect(items.map((item) => item.id)).toEqual(["dashboard", "sales", "inventory"]);
    expect(items.map((item) => item.path)).toEqual(["/", "/data/sale.order", "/data/stock.quant"]);
  });

  it("falls back to available destinations and never exceeds three links", () => {
    const items = resolveMobilePrimaryItems([
      app("contacts", "/contacts"),
      app("app-center", "/apps"),
      app("accounting", "/data/account.move"),
    ]);
    expect(items).toHaveLength(3);
    expect(items.map((item) => item.path)).toContain("/contacts");
    expect(items.map((item) => item.path)).toContain("/apps");
    expect(new Set(items.map((item) => item.path)).size).toBe(3);
  });

  it("ignores disabled or uninstalled applications", () => {
    const items = resolveMobilePrimaryItems([
      app("dashboard", "/"),
      app("sales", "/data/sale.order", false),
      app("inventory", "/data/stock.quant", true, false),
    ]);
    expect(items.map((item) => item.id)).not.toContain("sales");
    expect(items.map((item) => item.id)).not.toContain("inventory");
    expect(items.length).toBeGreaterThan(0);
  });
});
