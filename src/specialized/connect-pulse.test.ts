import { describe, expect, it, beforeEach } from "vitest";
import { computeDotScale } from "../components/charts/SpectrumDotMatrixChart";
import { resolveConnectAvailability } from "../layouts/AppShell";
import { parseLegacyRecordReference } from "./pulse";
import { specializedWorkspaceProvider } from "./workspace-provider";
import { resetSpecializedState } from "./state";

const app = (id: string, installed = true, enabled = true) => ({ id, name: id, installed, enabled, items: [] }) as never;

describe("Connect availability", () => {
  it("appears for installed, enabled workspaces such as Northstar and Mehran", () => {
    expect(resolveConnectAvailability([app("dashboard"), app("discuss")])).toBe(true);
  });
  it("stays hidden when discuss is uninstalled or disabled", () => {
    expect(resolveConnectAvailability([app("dashboard"), app("discuss", false)])).toBe(false);
    expect(resolveConnectAvailability([app("dashboard"), app("discuss", true, false)])).toBe(false);
  });
});

describe("record references", () => {
  it("accepts validated legacy references and rejects ordinary text", () => {
    expect(parseLegacyRecordReference("[record] sale.order|SO-1|Order SO-1")).toEqual({ model: "sale.order", id: "SO-1", label: "Order SO-1" });
    expect(parseLegacyRecordReference("please check [record] sometime")).toBeNull();
    expect(parseLegacyRecordReference("[record] sale.order|SO-1")).toBeNull();
  });
});

describe("dot matrix grouped scale", () => {
  it("uses the grouped total so the axis covers the largest period", () => {
    const { unit, columns, rows, scaleMax, maxDots } = computeDotScale([265000, 120000, 80000, 40000, 20000, 10000, 5000]);
    expect(columns).toBe(4);
    expect(unit).toBe(5000);
    expect(maxDots).toBe(53);
    expect(rows).toBe(14);
    expect(scaleMax).toBe(rows * columns * unit);
    expect(scaleMax).toBeGreaterThanOrEqual(265000);
  });
  it("derives a sensible scale for arbitrary period counts and magnitudes", () => {
    for (const values of [[1], [12, 8], [1_000_000, 250_000], Array.from({ length: 31 }, (_u, i) => (i + 1) * 1000)]) {
      const scale = computeDotScale(values);
      expect(scale.scaleMax).toBeGreaterThanOrEqual(Math.max(...values));
      expect(scale.unit).toBeGreaterThan(0);
    }
  });
});

describe("record note isolation", () => {
  beforeEach(() => { window.localStorage.clear(); resetSpecializedState(); });

  it("scopes notes to company, model and record", async () => {
    await specializedWorkspaceProvider.addRecordNote({ companyId: "company-1", model: "res.partner", recordId: "p1", authorId: "user-demo", body: "Internal note" });
    expect((await specializedWorkspaceProvider.listRecordNotes("company-1", "res.partner", "p1")).map((note) => note.body)).toEqual(["Internal note"]);
    expect(await specializedWorkspaceProvider.listRecordNotes("company-2", "res.partner", "p1")).toHaveLength(0);
    expect(await specializedWorkspaceProvider.listRecordNotes("company-1", "sale.order", "p1")).toHaveLength(0);
  });
});
