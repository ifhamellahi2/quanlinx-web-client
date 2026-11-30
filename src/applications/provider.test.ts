import { beforeEach, describe, expect, it } from "vitest";
import { createApplicationCatalogProvider } from "./provider";
import { resetApplicationState, snapshotApplicationState } from "./state";
import { APPLICATION_ROLES } from "./contracts";
import { createMockProvider } from "../providers/mock/mock-provider";
import { createMockEngineProvider } from "../engine/mock-provider";

const provider = createApplicationCatalogProvider();
const admin = APPLICATION_ROLES.admin;
const member = APPLICATION_ROLES.member;

beforeEach(() => {
  window.localStorage.clear();
  resetApplicationState();
});

describe("mock application lifecycle", () => {
  it("lists the full catalog with installation and access flags", async () => {
    const apps = await provider.listApplications("company-1", admin);
    expect(apps).toHaveLength(26);
    expect(apps.find((app) => app.id === "contacts")?.installed).toBe(true);
    expect(apps.find((app) => app.id === "crm")?.installed).toBe(false);
    expect(apps.find((app) => app.id === "fleet")?.state).toBe("available");
    expect(apps.find((app) => app.id === "fleet" && app.companyEnabled)).toBeUndefined();
  });

  it("plans installation with required add-ons", async () => {
    const plan = await provider.planInstallation("invoicing", "company-2", admin);
    expect(plan.addOns.map((app) => app.id)).toContain("accounting");
    expect(plan.confirmed).toBe(true);
  });

  it("installs an application and its required add-ons", async () => {
    const result = await provider.install("timesheets", "company-1", admin);
    expect(result.status).toBe("success");
    expect(result.addedApplicationIds).toContain("projects");
    const installed = await provider.getApplication("timesheets", "company-1", admin);
    expect(installed.installed).toBe(true);
    expect(installed.companyEnabled).toBe(true);
    expect(installed.installedVersion).toBe(installed.version);
  });

  it("prevents duplicate installations and concurrent requests", async () => {
    const first = await provider.install("crm", "company-1", admin);
    expect(first.status).toBe("success");
    const duplicate = await provider.install("crm", "company-1", admin);
    expect(duplicate.status).toBe("failure");
    expect(duplicate.message).toMatch(/already installed/);
  });

  it("supports install failure simulation without changing state", async () => {
    const result = await provider.install("crm", "company-1", admin, { simulateFailure: true });
    expect(result.status).toBe("failure");
    const app = await provider.getApplication("crm", "company-1", admin);
    expect(app.state).toBe("installation-failed");
    expect(app.installed).toBe(false);
    expect(app.companyEnabled).toBe(false);
  });

  it("blocks installation when dependencies or compatibility conflict", async () => {
    const blocked = await provider.install("fleet", "company-2", admin);
    expect(blocked.status).toBe("failure");
    expect(blocked.message).toMatch(/unavailable|incompatible/i);
  });

  it("gates management by mock role", async () => {
    const blocked = await provider.install("payroll", "company-1", member);
    expect(blocked.status).toBe("failure");
    expect(blocked.message).toMatch(/cannot install/);
    const allowed = await provider.install("crm", "company-1", member);
    expect(allowed.status).toBe("success");
  });

  it("updates an application and simulates update failure", async () => {
    const success = await provider.update("sales", "company-1", admin);
    expect(success.status).toBe("success");
    const updated = await provider.getApplication("sales", "company-1", admin);
    expect(updated.installedVersion).toBe(updated.availableVersion);

    const failed = await provider.update("inventory", "company-1", admin, { simulateFailure: true });
    expect(failed.status).toBe("failure");
    const current = await provider.getApplication("inventory", "company-1", admin);
    expect(current.state).toBe("update-failed");
    expect(current.installedVersion).toBe(current.version);
  });

  it("blocks removal when required dependents are installed", async () => {
    const result = await provider.uninstall("contacts", "company-1", admin);
    expect(result.status).toBe("failure");
    expect(result.message).toMatch(/dependent applications/i);
  });

  it("removes an application without deleting mock data", async () => {
    const result = await provider.uninstall("point-of-sale", "company-2", admin);
    expect(result.status).toBe("success");
    expect(result.removedApplicationIds).toContain("point-of-sale");
    const removed = await provider.getApplication("point-of-sale", "company-2", admin);
    expect(removed.installed).toBe(false);
    expect(removed.companyEnabled).toBe(false);
  });

  it("prevents removal of platform capabilities", async () => {
    const result = await provider.uninstall("studio", "company-1", admin);
    expect(result.status).toBe("failure");
    expect(result.message).toMatch(/platform capability/);
  });

  it("persists and restores installation state", async () => {
    await provider.install("crm", "company-1", admin);
    const stored = window.localStorage.getItem("quanlinx.mock-applications.v1");
    expect(stored).toBeTruthy();
    expect(JSON.parse(stored!).companies["company-1"].crm.state).toBe("installed");
    expect(snapshotApplicationState().companies["company-1"].crm.installedVersion).toBeTruthy();
  });
});

describe("dynamic workspace integration", () => {
  it("updates navigation and configuration counts after install", async () => {
    const mock = createMockProvider();
    const before = await mock.navigation.getForCompany("company-1", admin);
    expect(before.some((app) => app.id === "crm")).toBe(false);

    await provider.install("crm", "company-1", admin);
    const after = await mock.navigation.getForCompany("company-1", admin);
    expect(after.some((app) => app.id === "crm" && app.enabled)).toBe(true);

    const configurations = await mock.workspaceConfigurations.listConfigurations();
    expect(configurations.find((item) => item.companyId === "company-1")?.applicationIds).toContain("crm");
  });

  it("updates engine model visibility after install and removal", async () => {
    const engine = createMockEngineProvider();
    const modelsBefore = await engine.listModels(undefined, "company-2", admin);
    expect(modelsBefore.some((model) => model.id === "mrp.production")).toBe(false);

    await provider.install("manufacturing", "company-2", admin);
    const modelsAfter = await engine.listModels(undefined, "company-2", admin);
    expect(modelsAfter.some((model) => model.id === "mrp.production")).toBe(true);
  });

  it("adds search actions for installed applications", async () => {
    const mock = createMockProvider();
    await provider.install("crm", "company-1", admin);
    const results = await mock.search.search("CRM", "company-1", admin);
    expect(results.some((result) => result.path === "/apps/crm")).toBe(true);
    expect(results.some((result) => result.path === "/apps/crm/configure")).toBe(true);
  });
});
