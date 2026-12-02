import { beforeEach, describe, expect, it } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AppProviders, queryClient } from "../app/AppProviders";
import { AuthSessionProvider } from "../features/auth/AuthSessionProvider";
import { WorkspaceProvider } from "../features/workspace/WorkspaceProvider";
import { SettingsDraftProvider } from "../settings/SettingsDraftContext";
import { resetApplicationState } from "../applications/state";
import { AppShell } from "./AppShell";

function renderShell(initialEntries = ["/"]) {
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={initialEntries}>
        <AuthSessionProvider>
          <WorkspaceProvider>
            <SettingsDraftProvider>
              <Routes>
                <Route element={<AppShell />}>
                  <Route index element={<p>Business overview route</p>} />
                  <Route path="contacts" element={<p>Contacts route</p>} />
                  <Route path="contacts/new" element={<p>New contact route</p>} />
                  <Route path="settings" element={<p>Settings route</p>} />
                  <Route path="settings/:categoryId" element={<p>Settings category route</p>} />
                  <Route path="apps" element={<p>Application Center route</p>} />
                  <Route path="apps/:applicationId/configure" element={<p>Configure app route</p>} />
                  <Route path="data/sale.order" element={<p>Sales orders route</p>} />
                  <Route path="auth/sign-out" element={<p>Sign out route</p>} />
                  <Route path="not-found" element={<p>Not found route</p>} />
                </Route>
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
});

describe("application shell", () => {
  it("opens command palette with keyboard shortcut, handles empty/no-results, and navigates", async () => {
    const user = userEvent.setup();
    renderShell();
    await screen.findByText("Business overview route");
    await user.keyboard("{Control>}k{/Control}");

    const search = await screen.findByRole("combobox", { name: "Search applications, records, actions and settings" });
    expect(screen.getByText(/Type to search applications/i)).toBeInTheDocument();

    await user.type(search, "zzzznonexistent");
    expect(await screen.findByText(/No results for/i)).toBeInTheDocument();

    await user.clear(search);
    await user.type(search, "Ayesha");
    await user.click(await screen.findByRole("option", { name: /Ayesha Rahman/ }));
    expect(await screen.findByText("Contacts route")).toBeInTheDocument();
  });

  it("switches workspace from the account menu and marks notifications read", async () => {
    const user = userEvent.setup();
    renderShell();

    await screen.findByText("Business overview route");
    await user.click(screen.getByRole("button", { name: "Open account menu" }));
    await user.click(await screen.findByRole("menuitem", { name: /Switch workspace/ }));
    await user.click(await screen.findByRole("menuitem", { name: /Northstar Foods Demo/ }));

    await waitFor(() => expect(screen.getByText("Northstar Foods Demo")).toBeInTheDocument());
    expect(await screen.findByRole("link", { name: "Point of Sale" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Notifications/ }));
    await user.click(await screen.findByRole("button", { name: "Mark all read" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Notifications" })).toBeInTheDocument());
  });

  it("removes Settings, Application Center, Administration, and Field Studio from main sidebar while preserving access", async () => {
    const user = userEvent.setup();
    renderShell();
    await screen.findByText("Business overview route");

    const mainNav = screen.getByRole("navigation", { name: "Main navigation" });
    expect(within(mainNav).queryByRole("link", { name: "Settings" })).not.toBeInTheDocument();
    expect(within(mainNav).queryByRole("link", { name: "Application Center" })).not.toBeInTheDocument();
    expect(within(mainNav).queryByRole("button", { name: /Administration/ })).not.toBeInTheDocument();
    expect(within(mainNav).queryByRole("link", { name: /Field Studio/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Open account menu" }));
    expect(await screen.findByRole("menuitem", { name: /My profile/ })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /Personal preferences/ })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /Switch workspace/ })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /Sign out/ })).toBeInTheDocument();

    await user.click(screen.getByRole("menuitem", { name: /Settings/ }));
    expect(await screen.findByText("Settings route")).toBeInTheDocument();
  });

  it("opens My profile dialog with personal info and preference shortcuts", async () => {
    const user = userEvent.setup();
    renderShell();
    await screen.findByText("Business overview route");

    await user.click(screen.getByRole("button", { name: "Open account menu" }));
    await user.click(await screen.findByRole("menuitem", { name: /My profile/ }));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Personal information")).toBeInTheDocument();
    expect(within(dialog).getByText("Regional & notification preferences")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Notification preferences" }));
    expect(await screen.findByText("Settings category route")).toBeInTheDocument();
  });

  it("highlights only the single active destination and avoids duplicate highlights on shared paths", async () => {
    renderShell(["/data/sale.order"]);
    expect(await screen.findByText("Sales orders route")).toBeInTheDocument();
    const active = await screen.findByRole("link", { name: "Sales order" });
    expect(active).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: /Sales/ })).not.toHaveAttribute("aria-current", "page");

    const mainNav = screen.getByRole("navigation", { name: "Main navigation" });
    expect(mainNav.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
  });

  it("highlights only canonical Contacts when navigating directly to /contacts", async () => {
    renderShell(["/contacts"]);
    expect(await screen.findByText("Contacts route")).toBeInTheDocument();
    const contactsLink = await screen.findByRole("link", { name: "Contacts" });
    expect(contactsLink).toHaveAttribute("aria-current", "page");
    const mainNav = screen.getByRole("navigation", { name: "Main navigation" });
    const activeLinks = mainNav.querySelectorAll('[aria-current="page"]');
    expect(activeLinks).toHaveLength(1);
    expect(activeLinks[0]).toHaveTextContent("Contacts");
  });

  it("keeps expandable menus accessible when sidebar is collapsed and hides wordmark", async () => {
    const user = userEvent.setup();
    renderShell();
    await screen.findByText("Business overview route");

    await user.click(screen.getByRole("button", { name: "Collapse navigation" }));
    expect(screen.queryByText("QuanLinx")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Expand navigation" })).toBeInTheDocument();

    const salesButton = screen.getByRole("button", { name: "Sales" });
    await user.click(salesButton);
    expect(await screen.findByRole("link", { name: "Sales order" })).toBeInTheDocument();
  });

  it("generates accurate breadcrumbs without duplicates", async () => {
    renderShell(["/contacts/new"]);
    expect(await screen.findByText("New contact route")).toBeInTheDocument();
    const breadcrumb = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(breadcrumb).toHaveTextContent("OverviewContactsNew contact");
    expect(breadcrumb.textContent).not.toMatch(/Workspace\s*Workspace/i);
  });
});
