import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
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
    renderSettings();
    expect(await screen.findByRole("heading", { name: "Settings Center" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Company preferences/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Organization information" })).toBeInTheDocument();
    expect(screen.getByText("Company name")).toBeInTheDocument();
    expect(screen.getAllByText("Company").length).toBeGreaterThan(0);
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
    const user = userEvent.setup();
    renderSettings();
    const reminders = await screen.findByRole("switch", { name: "Business reminders" });
    await user.click(reminders);

    expect(screen.getByText("Unsaved changes")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Discard" }));
    await waitFor(() => expect(screen.queryByText("Unsaved changes")).not.toBeInTheDocument());

    await user.click(screen.getByRole("switch", { name: "Business reminders" }));
    await user.click(screen.getByRole("checkbox", { name: /Simulate save failure/ }));
    await user.click(screen.getByRole("button", { name: /Save changes/ }));
    expect(await screen.findByText("Settings were not saved")).toBeInTheDocument();
    expect(screen.getByText("Unsaved changes")).toBeInTheDocument();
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
