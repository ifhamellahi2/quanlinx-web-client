import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AppProviders } from "../app/AppProviders";
import { AuthSessionProvider } from "../features/auth/AuthSessionProvider";
import { WorkspaceProvider } from "../features/workspace/WorkspaceProvider";
import { EngineProvider } from "./EngineProvider";
import { EngineModelPage } from "./EngineModelPage";
import { createMockEngineProvider } from "./mock-provider";

function renderEngine(path: string) {
  const provider = createMockEngineProvider();
  render(
    <AppProviders>
      <EngineProvider provider={provider}>
        <MemoryRouter initialEntries={[path]}>
          <AuthSessionProvider>
            <WorkspaceProvider>
              <Routes>
                <Route path="/data/:modelId/new" element={<EngineModelPage create />} />
                <Route path="/data/:modelId/:recordId" element={<EngineModelPage />} />
                <Route path="/data/:modelId" element={<EngineModelPage />} />
              </Routes>
            </WorkspaceProvider>
          </AuthSessionProvider>
        </MemoryRouter>
      </EngineProvider>
    </AppProviders>,
  );
  return provider;
}

describe("metadata-driven model workspace", () => {
  it("uses the same list and view switcher for different model metadata", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<AppProviders><EngineProvider provider={createMockEngineProvider()}>
      <MemoryRouter initialEntries={["/data/sale.order"]}>
        <AuthSessionProvider><WorkspaceProvider><Routes><Route path="/data/:modelId" element={<EngineModelPage />} /></Routes></WorkspaceProvider></AuthSessionProvider>
      </MemoryRouter>
    </EngineProvider></AppProviders>);
    expect(await screen.findByText("SO-2026-101")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Kanban" }));
    expect(await screen.findByRole("region", { name: "Confirmed, 1 records" })).toBeInTheDocument();
    unmount();

    renderEngine("/data/res.partner");
    expect(await screen.findByText("Mehran Trading Demo")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Customer list" })).toBeInTheDocument();
  });

  it("creates a record through the metadata form and returns to a read-first record page", async () => {
    const user = userEvent.setup();
    const provider = renderEngine("/data/res.partner");
    await screen.findByText("Mehran Trading Demo");
    await user.click(screen.getByRole("button", { name: "New customer" }));
    await user.type(await screen.findByLabelText(/Customer/), "Harbor Supplies Demo");
    await user.selectOptions(screen.getByLabelText(/Relationship/), "Customer");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Harbor Supplies Demo", undefined, { timeout: 5000 })).toBeInTheDocument();
    await waitFor(async () => expect((await provider.list("res.partner", { page: 1, pageSize: 20, companyId: "company-1" })).total).toBe(4));
  });

  it("hides role-restricted models from the current user", async () => {
    renderEngine("/data/hr.employee/new");
    expect(await screen.findByText("Access restricted")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
  });
});
