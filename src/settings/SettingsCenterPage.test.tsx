import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AppProviders, queryClient } from "../app/AppProviders";
import { AuthSessionProvider } from "../features/auth/AuthSessionProvider";
import { WorkspaceProvider } from "../features/workspace/WorkspaceProvider";
import { resetApplicationState } from "../applications/state";
import { resetSettingsState } from "./provider";
import { SettingsDraftProvider, useSettingsDraft } from "./SettingsDraftContext";
import { SettingsCenterPage } from "./SettingsCenterPage";
import { SettingsField } from "./SettingsField";
import { settingsFieldsById } from "./metadata";
import { evaluateSetting } from "./dependencies";
import { ApplicationConfigurePage } from "../pages/ApplicationConfigurePage";
import { mockProvider } from "../providers/mock/mock-provider";

function renderSettings(path = "/settings") {
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={[path]}>
        <AuthSessionProvider>
          <WorkspaceProvider>
            <SettingsDraftProvider>
              <Routes>
                <Route path="/settings" element={<SettingsCenterPage />} />
                <Route path="/settings/:categoryId" element={<SettingsCenterPage />} />
                <Route path="/apps/:applicationId/configure" element={<ApplicationConfigurePage />} />
              </Routes>
            </SettingsDraftProvider>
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
  resetSettingsState();
});

describe("Settings Center rendering and drafts", () => {
  it("renders metadata-driven categories and fields with scope indicators", async () => {
    renderSettings("/settings/general");
    expect(await screen.findByRole("heading", { name: "General", level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Company preferences/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Organization information" })).toBeInTheDocument();
    expect(screen.getByText("Company name")).toBeInTheDocument();
    expect(screen.getAllByText(/Company · /).length).toBeGreaterThan(0);
  });

  it("shows a discovery landing page with workspace and application destinations", async () => {
    renderSettings();
    expect(await screen.findByRole("heading", { name: "Settings Center" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Company configuration/ })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /Application Center/ }).length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: /Equipment Rental settings/ })).toBeInTheDocument();
  });

  it("searches settings and applications locally and routes to the match", async () => {
    const user = userEvent.setup();
    renderSettings();
    await screen.findByRole("heading", { name: "Settings Center" });
    const search = screen.getByRole("searchbox", { name: /Search settings and apps/ });
    await user.type(search, "security deposit");
    const result = await screen.findByRole("option", { name: /Security deposit/ });
    expect(result).toBeInTheDocument();
    await user.click(result);
    expect(await screen.findByRole("heading", { name: "Equipment Rental configuration" })).toBeInTheDocument();
  });

  it("reveals conditional fields from application metadata", async () => {
    const user = userEvent.setup();
    renderSettings("/settings/application.sales");
    expect(await screen.findByRole("heading", { name: "Sales configuration" })).toBeInTheDocument();
    expect(screen.queryByText("Default discount")).not.toBeInTheDocument();

    await user.click(screen.getByRole("switch", { name: "Allow discounts" }));
    expect(await screen.findByText("Default discount")).toBeInTheDocument();
  });

  it("tracks dirty state and supports discard and simulated failure retry", async () => {
    const spy = vi.spyOn(mockProvider.users, "getCurrentUser").mockResolvedValue({
      id: "user-samira", name: "Samira Hasan", email: "samira@example.com", role: "Workspace administrator",
    });
    try {
      const user = userEvent.setup();
      renderSettings("/settings/advanced");
      await screen.findByRole("heading", { name: "Advanced configuration" });
      const summary = screen.getAllByText("Advanced options").map((el) => el.closest("summary")).find(Boolean);
      if (!summary) throw new Error("Missing advanced summary");
      await user.click(summary);
      const strict = await screen.findByRole("switch", { name: "Strict metadata validation" });
      await user.click(strict);

      expect(screen.getByText("Unsaved changes")).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Discard" }));
      await waitFor(() => expect(screen.queryByText("Unsaved changes")).not.toBeInTheDocument());

      await user.click(screen.getByRole("switch", { name: "Strict metadata validation" }));
      await user.click(screen.getByText("Development tools"));
      await user.click(screen.getByRole("checkbox", { name: /Simulate save failure/ }));
      await user.click(screen.getByRole("button", { name: /Save changes/ }));
      expect(await screen.findByText("Settings were not saved")).toBeInTheDocument();
      expect(screen.getByText("Unsaved changes")).toBeInTheDocument();
    } finally {
      spy.mockRestore();
    }
  });

  it("shows a safe fallback for unsupported metadata", () => {
    const setting = settingsFieldsById.get("advanced.extension.custom");
    if (!setting) throw new Error("Missing unsupported fixture.");
    render(
      <SettingsField
        setting={setting}
        value={setting.defaultValue}
        evaluation={evaluateSetting(setting, {}, { companyId: "company-1", userId: "user-demo", role: "Workspace member", enabledApps: [] })}
        context={{ companyId: "company-1", userId: "user-demo", role: "Workspace member", enabledApps: [] }}
        onChange={() => undefined}
        onReset={() => undefined}
      />,
    );
    expect(screen.getAllByText(/Unsupported field or widget: custom-extension/).length).toBeGreaterThan(0);
  });

  it("renders a second synthetic application without an app-specific page", async () => {
    renderSettings("/apps/equipment-rental/configure");
    expect(await screen.findByRole("heading", { name: "Equipment Rental configuration" })).toBeInTheDocument();
    expect(screen.getByText("Security deposit")).toBeInTheDocument();
    expect(screen.getByText("Default pickup location")).toBeInTheDocument();
    expect(screen.getByText("Availability schedule")).toBeInTheDocument();
    expect(screen.getByText(/Unsupported field or widget: rental-week-grid/)).toBeInTheDocument();
  });

  it("lists installed applications in the dynamic Apps folder", async () => {
    const user = userEvent.setup();
    renderSettings("/settings/general");
    await screen.findByRole("heading", { name: "General", level: 1 });
    const nav = screen.getByRole("navigation", { name: "Settings categories" });
    await user.click(within(nav).getByText("Applications"));
    expect(within(nav).getByRole("link", { name: "Equipment Rental" })).toHaveAttribute("href", "/apps/equipment-rental/configure");
    expect(within(nav).getByRole("link", { name: "Field Service" })).toHaveAttribute("href", "/apps/field-service/configure");
  });

  it("adds and removes app destinations as the mock install state changes", async () => {
    const admin = "Workspace administrator";
    await mockProvider.applications.install("crm", "company-1", admin);
    const installed = renderSettings("/settings/general");
    await screen.findByRole("heading", { name: "General", level: 1 });
    const nav = screen.getByRole("navigation", { name: "Settings categories" });
    expect(within(nav).getByRole("link", { name: "CRM" })).toHaveAttribute("href", "/apps/crm/configure");
    installed.unmount();

    queryClient.clear();
    await mockProvider.applications.uninstall("crm", "company-1", admin);
    renderSettings("/settings/general");
    await screen.findByRole("heading", { name: "General", level: 1 });
    const after = screen.getByRole("navigation", { name: "Settings categories" });
    expect(within(after).queryByRole("link", { name: "CRM" })).not.toBeInTheDocument();
  });

  it("keeps an unknown application discoverable with an explicit unavailable state", async () => {
    renderSettings("/apps/unknown-synthetic/configure");
    expect(await screen.findByText("Settings unavailable")).toBeInTheDocument();
    expect(document.querySelectorAll(".setting-field")).toHaveLength(0);
  });

  it("denies restricted settings without inventing access", async () => {
    renderSettings("/settings/advanced");
    expect(await screen.findByText("Restricted access")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Save changes/ })).toBeDisabled();
    expect(screen.queryByRole("switch", { name: "Strict metadata validation" })).not.toBeInTheDocument();
  });

  it("marks only modified fields and offers a contextual reset", async () => {
    const user = userEvent.setup();
    const { container } = renderSettings("/settings/general");
    await screen.findByRole("heading", { name: "General", level: 1 });
    const field = () => container.querySelector('[data-setting-id="general.organization.name"]') as HTMLElement;
    expect(field()).not.toHaveAttribute("data-modified");
    expect(within(field()).queryByRole("button", { name: "Reset" })).not.toBeInTheDocument();

    const input = screen.getByRole("textbox", { name: "Company name" });
    await user.clear(input);
    await user.type(input, "Renamed Demo");
    expect(field()).toHaveAttribute("data-modified", "true");
    await user.click(within(field()).getByRole("button", { name: "Reset" }));
    expect(field()).not.toHaveAttribute("data-modified");
  });
});

describe("unsaved change protection", () => {
  it("confirms guarded navigation only when the draft is dirty", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const onLeave = vi.fn();
    function Harness() {
      const { dirty, setDirty, guard } = useSettingsDraft();
      return <>
        <button type="button" onClick={() => setDirty(true)}>Mark dirty</button>
        <span>{dirty ? "draft active" : "clean"}</span>
        <button type="button" onClick={() => guard(onLeave)}>Leave</button>
      </>;
    }
    const user = userEvent.setup();
    render(<SettingsDraftProvider><Harness /></SettingsDraftProvider>);
    expect(screen.getByText("clean")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Leave" }));
    expect(onLeave).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Mark dirty" }));
    await user.click(screen.getByRole("button", { name: "Leave" }));
    expect(onLeave).toHaveBeenCalledTimes(1);
    expect(confirm).toHaveBeenCalled();

    confirm.mockReturnValue(true);
    await user.click(screen.getByRole("button", { name: "Leave" }));
    expect(onLeave).toHaveBeenCalledTimes(2);
    confirm.mockRestore();
  });
});
