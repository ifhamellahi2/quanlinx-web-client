import { beforeEach, describe, expect, it } from "vitest";
import { adminFilter, ADMIN_MODEL_IDS, createAdministrationEngineProvider } from "./engine";
import { createAdministrationProvider } from "./provider";
import { resetAdministrationState } from "./state";

const admin = createAdministrationProvider();
const engine = createAdministrationEngineProvider(admin);

beforeEach(() => resetAdministrationState());

describe("administration engine adapter", () => {
  it("exposes models and relation options to the Universal View Engine", async () => {
    const models = await engine.listModels();
    expect(models.map((model) => model.id)).toContain(ADMIN_MODEL_IDS.users);
    expect((await engine.relationOptions(ADMIN_MODEL_IDS.users, "defaultCompanyId")).length).toBeGreaterThan(2);
    expect(await engine.getModel(ADMIN_MODEL_IDS.users)).toMatchObject({ id: ADMIN_MODEL_IDS.users });
  });

  it("lists all users and filters by status across companies", async () => {
    const all = await engine.list(ADMIN_MODEL_IDS.users, { page: 1, pageSize: 50, companyId: "all" });
    expect(all.total).toBeGreaterThan(10);
    const active = await engine.list(ADMIN_MODEL_IDS.users, {
      page: 1, pageSize: 50, companyId: "all", filters: adminFilter("status", "active"),
    });
    expect(active.total).toBeGreaterThan(0);
    expect(active.records.every((record) => record.values.status === "active")).toBe(true);
  });

  it("creates and duplicates records through shared engine mutations", async () => {
    const created = await engine.create(ADMIN_MODEL_IDS.roles, { name: "Engine reviewer", description: "", applicationIds: [] }, "company-1");
    expect(created.errors).toBeUndefined();
    const duplicated = await engine.duplicate(ADMIN_MODEL_IDS.roles, String(created.record!.id));
    expect(String(duplicated.record!.values.name)).toContain("Copy of");
    const readOnly = await engine.update(ADMIN_MODEL_IDS.sessions, "session-samira", { device: "Changed" });
    expect(readOnly.errors?.[0].code).toBe("read-only");
  });

  it("lists simulated audit events and sessions across companies", async () => {
    const audit = await engine.list(ADMIN_MODEL_IDS.audit, { page: 1, pageSize: 50, companyId: "all" });
    expect(audit.records.every((record) => String(record.values.action).length > 0)).toBe(true);
    const sessions = await engine.list(ADMIN_MODEL_IDS.sessions, { page: 1, pageSize: 50, companyId: "all" });
    expect(sessions.records.some((record) => record.values.current === true)).toBe(true);
  });
});
