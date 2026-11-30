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
});
