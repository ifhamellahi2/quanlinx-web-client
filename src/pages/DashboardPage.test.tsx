import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { AppProviders, queryClient } from "../app/AppProviders";
import { APPLICATION_ROLES } from "../applications/contracts";
import { createApplicationCatalogProvider } from "../applications/provider";
import { resetApplicationState } from "../applications/state";
import { AuthSessionProvider } from "../features/auth/AuthSessionProvider";
import { WorkspaceProvider } from "../features/workspace/WorkspaceProvider";
import { DashboardPage, collectActiveWidgets } from "./DashboardPage";
import { ApplicationCenterPage } from "./ApplicationCenterPage";
import { mockProvider } from "../providers/mock/mock-provider";

function renderWorkspace(page: React.ReactNode) {
  return render(
    <AppProviders>
      <MemoryRouter>
        <AuthSessionProvider>
          <WorkspaceProvider>{page}</WorkspaceProvider>
        </AuthSessionProvider>
      </MemoryRouter>
    </AppProviders>,
  );
}

beforeEach(() => {
  queryClient.clear();
  window.localStorage.clear();
  resetApplicationState();
});

describe("business workspace", () => {
  it("loads consistent dashboard totals and switches reporting period", async () => {
    const user = userEvent.setup();
    renderWorkspace(<DashboardPage />);

    expect(await screen.findByRole("heading", { name: "Business overview" })).toBeInTheDocument();
    expect(screen.getByText("PKR 1.47M")).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Dashboard period"), "week");
    expect(await screen.findByText(/This week · PKR/)).toBeInTheDocument();
  });

  it("searches and filters the mock application catalog", async () => {
    const user = userEvent.setup();
    renderWorkspace(<ApplicationCenterPage />);

    expect(await screen.findByRole("heading", { name: "Application Center" })).toBeInTheDocument();
    const catalog = screen.getByRole("region", { name: "Application catalog" });
    await user.type(screen.getByRole("searchbox", { name: "Search applications" }), "field service");
    expect(await within(catalog).findByText("Field Service")).toBeInTheDocument();
    expect(within(catalog).queryByRole("heading", { name: "Manufacturing" })).not.toBeInTheDocument();

    await user.clear(screen.getByRole("searchbox", { name: "Search applications" }));
    await user.click(within(catalog).getByRole("button", { name: "Services" }));
    expect(within(catalog).getByText("Equipment Rental")).toBeInTheDocument();
  });

  it("opens a focused transaction preview", async () => {
    const user = userEvent.setup();
    renderWorkspace(<DashboardPage />);
    await user.click(await screen.findByRole("button", { name: "Preview INV-2026-84" }));
    expect(screen.getByRole("dialog", { name: "Transaction preview" })).toBeInTheDocument();
    expect(within(screen.getByRole("dialog")).getByText("Mehran Trading Demo")).toBeInTheDocument();
  });

  it("updates dashboard widgets when an application is installed", async () => {
    const initial = renderWorkspace(<DashboardPage />);
    expect(await screen.findByRole("heading", { name: "Business overview" })).toBeInTheDocument();
    expect(screen.queryByText(/dashboard widgets available/)).not.toBeInTheDocument();
    initial.unmount();

    const before = collectActiveWidgets(await mockProvider.navigation.getForCompany("company-1", APPLICATION_ROLES.admin));
    expect(before.size).toBe(5);

    const result = await createApplicationCatalogProvider().install("manufacturing", "company-1", APPLICATION_ROLES.admin);
    expect(result.status).toBe("success");
    queryClient.clear();
    renderWorkspace(<DashboardPage />);
    expect(await screen.findByRole("heading", { name: "Business overview" })).toBeInTheDocument();

    const after = collectActiveWidgets(await mockProvider.navigation.getForCompany("company-1", APPLICATION_ROLES.admin));
    expect(after.size).toBe(6);
    expect(after.has("production-planning") || [...after].some((widget) => !before.has(widget))).toBe(true);
  });
});
