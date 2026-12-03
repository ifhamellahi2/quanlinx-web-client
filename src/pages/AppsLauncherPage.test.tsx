import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { AppProviders, queryClient } from "../app/AppProviders";
import { AuthSessionProvider } from "../features/auth/AuthSessionProvider";
import { WorkspaceProvider } from "../features/workspace/WorkspaceProvider";
import { AppsLauncherPage } from "./AppsLauncherPage";
import { AppShell } from "../layouts/AppShell";
import { createApplicationCatalogProvider } from "../applications/provider";
import { APPLICATION_ROLES } from "../applications/contracts";

beforeEach(() => {
  queryClient.clear();
  window.localStorage.clear();
  window.localStorage.setItem("quanlinx.mock-auth.session", JSON.stringify({
    userId: "user-demo", companyId: "company-1", databaseId: "operations-demo",
    issuedAt: Date.now(), expiresAt: Date.now() + 8 * 60 * 60 * 1000,
  }));
  window.localStorage.setItem("quanlinx.mock-applications.v1", JSON.stringify({ version: 1, companies: {
    "company-1": { discuss: { state: "installed", installedVersion: "2.5.0", companyEnabled: true } },
  } }));
});

function renderWithProviders(ui: React.ReactNode) {
  return render(
    <AppProviders>
      <AuthSessionProvider>
        <WorkspaceProvider>
          <MemoryRouter initialEntries={["/apps/launcher"]}>{ui}</MemoryRouter>
        </WorkspaceProvider>
      </AuthSessionProvider>
    </AppProviders>,
  );
}

describe("dynamic Apps launcher", () => {
  it("discovers installed applications including unknown ones and their submenus", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppsLauncherPage />);
    const fieldService = await screen.findByText("Field Service", { exact: false });
    const card = fieldService.closest(".apps-launcher__card") as HTMLElement;
    expect(card).not.toBeNull();
    await user.click(within(card).getByRole("button", { name: /Show destinations/ }));
    expect(within(card).getByText(/Service jobs/)).toBeInTheDocument();
  });

  it("filters applications and destinations by search", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppsLauncherPage />);
    await user.type(await screen.findByLabelText("Search apps"), "dispatch");
    expect(await screen.findByText("Field Service", { exact: false })).toBeInTheDocument();
    expect(screen.queryByText("Inventory", { exact: false })).not.toBeInTheDocument();
  });
});

describe("adaptive primary navigation", () => {
  it("exposes Home, Apps, Connect and You in the mobile bar", async () => {
    await createApplicationCatalogProvider().install("discuss", "company-1", APPLICATION_ROLES.admin);
    queryClient.clear();
    renderWithProviders(<AppShell />);
    const nav = await screen.findByRole("navigation", { name: "Primary navigation" });
    expect(await within(nav).findByText("Home")).toBeInTheDocument();
    expect(within(nav).getByText("Apps")).toBeInTheDocument();
    expect(await within(nav).findByText("Connect")).toBeInTheDocument();
    expect(within(nav).getByText("You")).toBeInTheDocument();
  });
});
