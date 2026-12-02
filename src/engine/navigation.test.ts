import { describe, expect, it } from "vitest";
import type { NavigationApplication } from "../types/domain";
import { addModelNavigation } from "./navigation";
import { createMockEngineProvider } from "./mock-provider";

describe("metadata-driven model navigation", () => {
  it("adds only models enabled for the active company while preserving existing menu entries", async () => {
    const current: NavigationApplication[] = [{
      id: "sales",
      name: "Sales",
      installed: true,
      enabled: true,
      items: [{ id: "overview", label: "Overview", path: "/sales", enabled: true }],
    }];
    const provider = createMockEngineProvider();
    const wholesale = await addModelNavigation(current, provider, "company-1", "Workspace administrator");
    const sales = wholesale.find((application) => application.id === "sales");
    expect(sales?.items[0]).toEqual(current[0].items[0]);
    expect(sales?.items.find((item) => item.label === "Records")?.children?.map((item) => item.label)).toEqual([
      "Sales order",
      "CRM opportunity",
      "Activity",
    ]);
    expect(wholesale.some((application) => application.id === "employees")).toBe(true);
    const member = await addModelNavigation([], provider, "company-1", "Workspace member");
    expect(member.some((application) => application.id === "employees")).toBe(false);

    const retail = await addModelNavigation([], provider, "company-2");
    expect(retail.some((application) => application.id === "accounting")).toBe(false);
    expect(retail.some((application) => application.id === "manufacturing")).toBe(false);
  });

  it("keeps metadata menus and only fills in undeclared models", async () => {
    const current: NavigationApplication[] = [
      {
        id: "field-service", name: "Field Service", installed: true, enabled: true,
        items: [{ id: "dispatch", label: "Dispatch", enabled: true, children: [
          { id: "jobs", label: "Service jobs", path: "/data/field.service.job", enabled: true },
          { id: "visits", label: "Visit history", path: "/data/field.service.visit", enabled: true },
        ] }],
      },
      {
        id: "inventory", name: "Inventory", installed: true, enabled: true,
        items: [{ id: "products", label: "Products", path: "/data/product.product", enabled: true }],
      },
    ];
    const navigation = await addModelNavigation(current, createMockEngineProvider(), "company-1", "Workspace administrator");
    const fieldService = navigation.find((application) => application.id === "field-service");
    expect(fieldService?.items.map((item) => item.label)).toEqual(["Dispatch"]);
    expect(fieldService?.items[0].children?.map((item) => item.label)).toEqual(["Service jobs", "Visit history"]);

    const inventory = navigation.find((application) => application.id === "inventory");
    const records = inventory?.items.find((item) => item.label === "Records");
    expect(records?.children?.map((item) => item.label)).toEqual(["Inventory position"]);
  });
});
