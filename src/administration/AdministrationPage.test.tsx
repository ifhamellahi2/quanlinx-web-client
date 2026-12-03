import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AppProviders, queryClient } from "../app/AppProviders";
import { AuthSessionProvider } from "../features/auth/AuthSessionProvider";
import { WorkspaceProvider } from "../features/workspace/WorkspaceProvider";
import { AdministrationEngineProvider } from "./AdministrationEngineProvider";
import { AdministrationPage } from "./AdministrationPage";
import { PermissionMatrixPage } from "./PermissionMatrixPage";
import { SecurityPage } from "./SecurityPage";
import { getAdministrationSnapshot, resetAdministrationState } from "./state";

function renderAdmin(path: string) {
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={[path]}>
        <AuthSessionProvider>
          <WorkspaceProvider>
            <AdministrationEngineProvider>
              <Routes>
                <Route path="/admin/users" element={<AdministrationPage />} />
                <Route path="/admin/users/:recordId" element={<AdministrationPage />} />
                <Route path="/admin/permissions" element={<PermissionMatrixPage />} />
                <Route path="/admin/security" element={<SecurityPage />} />
              </Routes>
            </AdministrationEngineProvider>
          </WorkspaceProvider>
        </AuthSessionProvider>
      </MemoryRouter>
    </AppProviders>,
  );
}

beforeEach(() => {
  queryClient.clear();
  resetAdministrationState();
  vi.stubGlobal("confirm", vi.fn(() => true));
});

describe("administration screens", () => {
  it("renders status tabs and applies a tab filter through the shared list view", async () => {
    const user = userEvent.setup();
    renderAdmin("/admin/users");
    expect(await screen.findByRole("heading", { name: "Members" })).toBeInTheDocument();
    expect((await screen.findAllByText("Ayesha Khan")).length).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { name: "Invited" }));
    expect((await screen.findAllByText("Amina Rahman")).length).toBeGreaterThan(0);
    await waitFor(() => expect(screen.queryAllByText("Ayesha Khan")).toHaveLength(0));
  });

  it("runs a guarded user lifecycle action and preserves related records", async () => {
    const user = userEvent.setup();
    renderAdmin("/admin/users");
    const name = (await screen.findAllByText("Ayesha Khan"))[0];
    const row = name.closest("tr")!;
    await user.click(within(row).getByRole("button", { name: "Deactivate" }));
    await waitFor(() => expect(getAdministrationSnapshot().users.find((item) => item.id === "user-ayesha")?.status).toBe("inactive"));
    expect(getAdministrationSnapshot().users.find((item) => item.id === "user-ayesha")?.groupIds).toContain("group-finance");
    expect(window.confirm).toHaveBeenCalled();
  });

  it("changes a permission grant and previews effective access", async () => {
    const user = userEvent.setup();
    renderAdmin("/admin/permissions");
    expect(await screen.findByRole("heading", { name: "Access permissions" })).toBeInTheDocument();
    await waitFor(() => expect((screen.getByLabelText("Permission subject") as HTMLSelectElement).options.length).toBeGreaterThan(0), { timeout: 3000 });
    await waitFor(() => expect(screen.queryAllByRole("row").length).toBeGreaterThan(1), { timeout: 3000 });
    await user.selectOptions(screen.getByLabelText("Grant Financial reports"), "deny");
    await waitFor(() => expect(getAdministrationSnapshot().grants.some((grant) => grant.permissionId === "report.financial" && grant.effect === "deny")).toBe(true));
    expect(await screen.findByRole("heading", { name: "Effective access preview" })).toBeInTheDocument();
  });

  it("shows security posture and sign-in history without secrets", async () => {
    renderAdmin("/admin/security");
    expect(await screen.findByRole("heading", { name: "Security" })).toBeInTheDocument();
    expect(await screen.findByText("Two-factor status")).toBeInTheDocument();
    expect(screen.getByText("Recent sign-ins")).toBeInTheDocument();
    expect(document.body.textContent).not.toContain("SpectrumDemo!24");
  });
});
