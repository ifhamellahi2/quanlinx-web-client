import { beforeEach, describe, expect, it } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AppProviders, queryClient } from "../app/AppProviders";
import { AuthSessionProvider } from "../features/auth/AuthSessionProvider";
import { WorkspaceProvider } from "../features/workspace/WorkspaceProvider";
import { applicationCatalog } from "../applications/catalog";
import { resetApplicationState } from "../applications/state";
import { ApplicationCenterPage } from "./ApplicationCenterPage";
import { ApplicationDetailPage } from "./ApplicationDetailPage";
import { ApplicationConfigurePage } from "./ApplicationConfigurePage";

function renderApp(path = "/apps") {
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={[path]}>
        <AuthSessionProvider>
          <WorkspaceProvider>
            <Routes>
              <Route path="/apps" element={<ApplicationCenterPage />} />
              <Route path="/apps/:applicationId" element={<ApplicationDetailPage />} />
              <Route path="/apps/:applicationId/configure" element={<ApplicationConfigurePage />} />
            </Routes>
          </WorkspaceProvider>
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

describe("Application Center", () => {
  it("renders a metadata-driven catalog with contextual filters", async () => {
    renderApp();
    expect(await screen.findAllByRole("article")).toHaveLength(applicationCatalog.length);
    expect(screen.getByRole("heading", { name: "Catalog" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "All" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("group", { name: "Application category" })).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: /search applications/i })).not.toBeInTheDocument();
  });

  it("filters by status tab and category and clears to an empty state", async () => {
    const user = userEvent.setup();
    renderApp();
    await screen.findByRole("heading", { name: "Catalog" });

    await user.click(screen.getByRole("tab", { name: "Installed" }));
    expect(screen.getAllByRole("article").length).toBeGreaterThan(0);
    expect(screen.getAllByRole("article").length).toBeLessThan(applicationCatalog.length);

    await user.click(screen.getByRole("button", { name: "Developer" }));
    await user.click(screen.getByRole("tab", { name: "Available" }));
    expect(screen.getByText("No matching applications")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getAllByRole("article")).toHaveLength(applicationCatalog.length);
  });

  it("shows a connection error state and recovers", async () => {
    const user = userEvent.setup();
    renderApp();
    await screen.findByRole("heading", { name: "Catalog" });
    await user.click(screen.getByRole("button", { name: "Simulate connection issue" }));
    expect(screen.getByText("Connection unavailable")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear connection issue" }));
    expect(await screen.findByRole("heading", { name: "Catalog" })).toBeInTheDocument();
  });

  it("installs an application through the reviewed flow", async () => {
    const user = userEvent.setup();
    renderApp();
    const crmCard = await screen.findByRole("article", { name: "CRM" });
    await user.click(within(crmCard).getByRole("button", { name: "Install" }));

    const dialog = screen.getByRole("dialog", { name: "Install CRM" });
    expect(within(dialog).getByText("Requirements")).toBeInTheDocument();
    expect(within(dialog).getByText("Contacts")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Confirm installation" }));
    expect(await screen.findByText("Completed")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Done" }));

    await waitFor(() => expect(within(screen.getByRole("article", { name: "CRM" })).getByText("Installed")).toBeInTheDocument());
  });

  it("respects restricted administration permissions in the catalog", async () => {
    renderApp();
    const payrollCard = await screen.findByRole("article", { name: "Payroll" });
    expect(within(payrollCard).getByText("Restricted")).toBeInTheDocument();
    expect(within(payrollCard).queryByRole("button", { name: "Install" })).not.toBeInTheDocument();
  });
});

describe("Application detail and configuration", () => {
  it("shows full details including dependencies, compatibility and version information", async () => {
    renderApp("/apps/sales");
    expect(await screen.findByRole("heading", { name: "Sales" })).toBeInTheDocument();
    expect(screen.getAllByText("QuanLinx Core").length).toBeGreaterThan(0);
    expect(screen.getByRole("heading", { name: "Dependencies" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Compatibility" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Features" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Updates" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Update to 2.4.0/ })).toBeInTheDocument();
  });

  it("shows metadata-driven configuration for installed applications", async () => {
    renderApp("/apps/sales/configure");
    expect(await screen.findByRole("heading", { name: "Sales configuration" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Quotations" })).toBeInTheDocument();
    expect(screen.getByText("Quotation validity")).toBeInTheDocument();
    expect(screen.getByText("Allow discounts")).toBeInTheDocument();
    expect(screen.queryByText(/Detailed settings previews are planned/)).not.toBeInTheDocument();
  });

  it("blocks configuration for uninstalled applications", async () => {
    renderApp("/apps/crm/configure");
    expect(await screen.findByText("Application not installed")).toBeInTheDocument();
    expect(screen.queryByText("Require purchase approvals")).not.toBeInTheDocument();
  });

  it("renders settings for other installed applications without a preview notice", async () => {
    renderApp("/apps/purchase/configure");
    expect(await screen.findByRole("heading", { name: "Purchases configuration" })).toBeInTheDocument();
    expect(screen.getByText("Require purchase approvals")).toBeInTheDocument();
    expect(screen.queryByText(/Detailed settings previews are planned/)).not.toBeInTheDocument();
  });
});
