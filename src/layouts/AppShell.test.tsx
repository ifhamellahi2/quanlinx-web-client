import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AppProviders } from "../app/AppProviders";
import { AuthSessionProvider } from "../features/auth/AuthSessionProvider";
import { WorkspaceProvider } from "../features/workspace/WorkspaceProvider";
import { AppShell } from "./AppShell";

function renderShell() {
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={["/"]}>
        <AuthSessionProvider>
          <WorkspaceProvider>
            <Routes>
              <Route element={<AppShell />}>
                <Route index element={<p>Business overview route</p>} />
                <Route path="contacts" element={<p>Contacts route</p>} />
              </Route>
            </Routes>
          </WorkspaceProvider>
        </AuthSessionProvider>
      </MemoryRouter>
    </AppProviders>,
  );
}

describe("application shell", () => {
  it("opens global search with the keyboard and navigates to a result", async () => {
    const user = userEvent.setup();
    renderShell();
    await screen.findByText("Business overview route");
    await user.keyboard("{Control>}k{/Control}");
    const search = await screen.findByRole("combobox", { name: "Search applications, customers and records" });
    await user.type(search, "Ayesha");
    await user.click(await screen.findByRole("option", { name: /Ayesha Rahman/ }));
    expect(await screen.findByText("Contacts route")).toBeInTheDocument();
  });

  it("switches company context and marks notifications read", async () => {
    const user = userEvent.setup();
    renderShell();
    const switchCompany = await screen.findByRole("button", { name: /Switch company/ });
    await user.click(switchCompany);
    await user.click(await screen.findByRole("menuitem", { name: /Northstar Foods Demo/ }));
    await waitFor(() => expect(screen.getByRole("button", { name: /Northstar Foods Demo/ })).toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: /Notifications/ }));
    await user.click(await screen.findByRole("button", { name: "Mark all read" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Notifications" })).toBeInTheDocument());
  });
});
