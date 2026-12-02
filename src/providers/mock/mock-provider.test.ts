import { beforeEach, describe, expect, it } from "vitest";
import { mutateAdministrationSnapshot, resetAdministrationState } from "../../administration/state";
import { createMockProvider, DEMO_AUTH } from "./mock-provider";

describe("mock authentication provider", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    resetAdministrationState();
  });

  it("starts anonymous and rejects invalid sign-in details", async () => {
    const provider = createMockProvider();
    expect(await provider.authentication.restoreSession()).toEqual({ status: "anonymous" });
    await expect(provider.authentication.signIn({
      username: "unknown@demo.example",
      password: "wrong",
      rememberMe: false,
      databaseId: "operations-demo",
    })).rejects.toThrow("incorrect");
  });

  it("supports demo sign-in and sign-out", async () => {
    const provider = createMockProvider();
    const result = await provider.authentication.signIn({
      username: DEMO_AUTH.username,
      password: DEMO_AUTH.password,
      rememberMe: true,
      databaseId: "operations-demo",
    });
    expect(result.status).toBe("authenticated");
    expect(await provider.authentication.restoreSession()).toMatchObject({ status: "authenticated" });
    await provider.authentication.signOut();
    expect(await provider.authentication.restoreSession()).toEqual({ status: "anonymous" });
  });

  it("rejects a stored session for an inactive user", async () => {
    const provider = createMockProvider();
    const result = await provider.authentication.signIn({
      username: DEMO_AUTH.username,
      password: DEMO_AUTH.password,
      rememberMe: true,
      databaseId: "operations-demo",
    });
    if (result.status !== "authenticated") throw new Error("Expected a demo session");
    mutateAdministrationSnapshot((current) => ({
      ...current,
      users: current.users.map((user) => user.id === "user-demo" ? { ...user, status: "inactive" } : user),
    }));
    expect(await provider.authentication.restoreSession()).toEqual({ status: "anonymous" });
    expect(await provider.sessions.getActiveSession()).toBeNull();
  });

  it("keeps the active session company in sync with workspace switching", async () => {
    const provider = createMockProvider();
    await provider.authentication.signIn({
      username: DEMO_AUTH.username,
      password: DEMO_AUTH.password,
      rememberMe: true,
      databaseId: "operations-demo",
    });
    await provider.sessions.setActiveCompany("company-2");
    expect(await provider.sessions.getActiveSession()).toMatchObject({ companyId: "company-2" });
    expect(await provider.authentication.restoreSession()).toMatchObject({
      status: "authenticated",
      session: { companyId: "company-2" },
    });
  });

  it("supports MFA verification and recovery codes", async () => {
    const provider = createMockProvider();
    const challenge = await provider.authentication.signIn({
      username: DEMO_AUTH.mfaUsername,
      password: DEMO_AUTH.password,
      rememberMe: false,
      databaseId: "operations-demo",
    });
    expect(challenge.status).toBe("two-factor-required");
    if (challenge.status !== "two-factor-required") throw new Error("Expected MFA challenge");
    await expect(provider.authentication.verifyTwoFactor(challenge.challengeId, "111111")).rejects.toThrow("not valid");
    await provider.authentication.signOut();
  });

  it("supports password recovery, reset, and invitation activation", async () => {
    const provider = createMockProvider();
    await provider.authentication.requestPasswordRecovery(DEMO_AUTH.username);
    await provider.authentication.resetPassword(DEMO_AUTH.resetToken, "NewSpectrum!24");

    await provider.authentication.acceptInvitation(DEMO_AUTH.invitationToken, "Amina Khan", "InvitedPassword!24");
    await provider.authentication.activateAccount(DEMO_AUTH.invitationToken);
    const invitation = await provider.authentication.getInvitation(DEMO_AUTH.invitationToken);
    expect(invitation.companyName).toBe("Mehran Trading Demo");
  });

  it("adapts navigation, search and dashboard datasets to company and role", async () => {
    const provider = createMockProvider();
    const memberNavigation = await provider.navigation.getForCompany("company-1", "Workspace member");
    const adminNavigation = await provider.navigation.getForCompany("company-1", "Workspace administrator");
    const memberReport = memberNavigation.find((app) => app.id === "accounting")?.items
      .flatMap((item) => item.children ?? [item]).find((item) => item.id === "accounting-reports");
    const adminReport = adminNavigation.find((app) => app.id === "accounting")?.items
      .flatMap((item) => item.children ?? [item]).find((item) => item.id === "accounting-reports");
    expect(memberReport?.enabled).toBe(false);
    expect(adminReport?.enabled).toBe(true);

    const fieldService = adminNavigation.find((app) => app.id === "field-service");
    expect(fieldService?.items.map((item) => item.label)).toEqual(["Dispatch", "Customers", "Dispatch board"]);
    expect(fieldService?.items[0].children?.map((item) => item.path)).toEqual(["/data/field.service.job", "/data/field.service.visit"]);

    const companyOneSearch = await provider.search.search("Ayesha", "company-1", "Workspace member");
    const companyTwoSearch = await provider.search.search("Ayesha", "company-2", "Workspace member");
    expect(companyOneSearch.some((result) => result.title === "Ayesha Rahman")).toBe(true);
    expect(companyTwoSearch.some((result) => result.title === "Ayesha Rahman")).toBe(false);

    const dashboard = await provider.dashboard.getDashboard("company-1", "month");
    expect(dashboard.revenue).toBe(dashboard.revenueSeries.reduce((sum, point) => sum + point.revenue, 0));
    expect(dashboard.netProfit).toBe(dashboard.revenue - dashboard.expenses);
    expect(await provider.workspaceConfigurations.listConfigurations()).toHaveLength(3);
  });

  it("marks the notification feed read as a single operation", async () => {
    const provider = createMockProvider();
    await provider.notifications.markAllRead();
    expect((await provider.notifications.listNotifications()).every((notification) => notification.read)).toBe(true);
  });
});
