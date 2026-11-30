import { describe, expect, it } from "vitest";
import type { ListQuery } from "./contracts";
import { createMockEngineProvider } from "./mock-provider";

describe("mock view-engine provider", () => {
  it("provides company-aware applications, models, and paginated lists", async () => {
    const provider = createMockEngineProvider();
    const installedForRetail = await provider.listApplications("company-2");
    expect(installedForRetail.find((app) => app.id === "accounting")?.installed).toBe(false);
    expect((await provider.listModels("sales", "company-1")).map((model) => model.id)).toContain("sale.order");

    const query: ListQuery = { page: 1, pageSize: 1, companyId: "company-1", sort: { field: "name", direction: "asc" } };
    const first = await provider.list("sale.order", query);
    const second = await provider.list("sale.order", { ...query, page: 2 });
    expect(first.total).toBe(3);
    expect(first.records).toHaveLength(1);
    expect(second.records[0].id).not.toBe(first.records[0].id);
  });

  it("validates create/update permissions and required fields", async () => {
    const provider = createMockEngineProvider();
    const invalid = await provider.create("res.partner", { name: "", category: "" }, "company-1");
    expect(invalid.errors?.map((error) => error.field)).toContain("name");
    const denied = await provider.update("hr.employee", "emp-1", { job_title: "Updated" }, "company-1");
    expect(denied.errors?.[0].code).toBe("forbidden");
  });

  it("performs allowed workflow transitions and exposes relational choices", async () => {
    const provider = createMockEngineProvider();
    const transition = await provider.transition("sale.order", "so-2026-102", "confirmed", "company-1");
    expect(transition.record?.values.status).toBe("confirmed");

    const options = await provider.relationOptions("sale.order", "customer", "company-1");
    expect(options.some((option) => option.label === "Mehran Trading Demo")).toBe(true);

    const badStage = await provider.transition("sale.order", "so-2026-102", "unlisted", "company-1");
    expect(badStage.errors?.[0].code).toBe("invalid-stage");
  });

  it("calculates synthetic order totals from declared line-item metadata", async () => {
    const provider = createMockEngineProvider();
    const created = await provider.create("sale.order", {
      order_date: "2026-12-01",
      line_items: [{ quantity: 2, unit_price: 3000 }],
    }, "company-1");
    expect(created.record?.values.amount_total).toBe(6000);
    expect(created.record?.values.status).toBe("draft");
  });

  it("resolves edited relational identifiers back to labelled records", async () => {
    const provider = createMockEngineProvider();
    const updated = await provider.update("sale.order", "so-2026-102", { customer: "partner-2" }, "company-1");
    expect(updated.record?.values.customer).toMatchObject({ id: "partner-2", name: "Crescent Looms Demo" });
  });

  it("applies structured relation filters, metadata defaults and validation rules", async () => {
    const provider = createMockEngineProvider();
    const filtered = await provider.relationOptions("sale.order", "customer", "company-1", {
      operator: "and",
      rules: [{ id: "status", field: "status", operator: "eq", value: "prospect" }],
    });
    expect(filtered.map((option) => option.label)).toEqual(["Indus Grain Demo"]);

    const invalid = await provider.create("demo.widget-lab", { name: "Walkthrough", progress: 120 }, "company-1");
    expect(invalid.errors?.map((issue) => issue.field)).toContain("progress");
    const created = await provider.create("demo.widget-lab", { name: "Walkthrough", progress: 40 }, "company-1");
    expect(created.record?.values).toMatchObject({ stage: "draft", priority: "Normal", progress: 40 });
  });

  it("reports group counts across the whole result while paging only the current records", async () => {
    const provider = createMockEngineProvider();
    const result = await provider.list("sale.order", { page: 1, pageSize: 1, companyId: "company-1", groupBy: "status" });
    expect(result.groups?.reduce((total, group) => total + group.count, 0)).toBe(result.total);
    expect(result.groups?.reduce((total, group) => total + group.records.length, 0)).toBe(1);
  });
});
