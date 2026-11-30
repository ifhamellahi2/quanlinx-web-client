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
import { DashboardPage } from "./DashboardPage";
import { ApplicationCenterPage } from "./ApplicationCenterPage";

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

  it("switches the mock business configuration and its application set", async () => {
    const user = userEvent.setup();
    renderWorkspace(<ApplicationCenterPage />);

    const manufacturing = (await screen.findByText("Orbit Textile Demo")).closest("button");
    expect(manufacturing).not.toBeNull();
    await user.click(manufacturing!);
    expect(manufacturing).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/Production orders, material planning and finished goods/)).toBeInTheDocument();
    expect(screen.getAllByText("Manufacturing").length).toBeGreaterThan(0);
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
    expect(await screen.findByText(/5 dashboard widgets available/)).toBeInTheDocument();
    initial.unmount();

    const result = await createApplicationCatalogProvider().install("manufacturing", "company-1", APPLICATION_ROLES.admin);
    expect(result.status).toBe("success");
    queryClient.clear();
    renderWorkspace(<DashboardPage />);
    expect(await screen.findByText(/6 dashboard widgets available/)).toBeInTheDocument();
  });
});
