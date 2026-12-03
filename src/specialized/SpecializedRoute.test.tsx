import { beforeEach, describe, expect, it } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AppProviders, queryClient } from "../app/AppProviders";
import { resetAdministrationState } from "../administration/state";
import { resetApplicationState } from "../applications/state";
import { resetSettingsState } from "../settings/provider";
import { resetSpecializedState } from "./state";
import { SpecializedRouteFromLocation } from "./SpecializedRoute";

function renderRoute(path: string) {
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={[path]}>
        <Routes><Route path="work/*" element={<SpecializedRouteFromLocation />} /></Routes>
      </MemoryRouter>
    </AppProviders>,
  );
}

beforeEach(() => {
  queryClient.clear();
  resetAdministrationState();
  resetApplicationState();
  resetSettingsState();
  resetSpecializedState();
});

describe("specialized lazy routes", () => {
  it("loads an available workspace from the registry", async () => {
    renderRoute("/work/pos");
    expect(await screen.findAllByText(/Point of Sale/)).not.toHaveLength(0);
    expect(await screen.findByText(/Simulated workspace/)).toBeTruthy();
    expect(await screen.findByRole("button", { name: "Open session" })).toBeTruthy();
  });

  it("opens a mock POS session and builds a cart from the catalog", async () => {
    const user = userEvent.setup();
    renderRoute("/work/pos");
    await user.click(await screen.findByRole("button", { name: "Open session" }));
    const product = await screen.findByRole("button", { name: /Cotton fabric/ });
    await waitFor(() => expect(product).toBeEnabled());
    await user.click(product);
    expect((await screen.findAllByText(/1 line/)).length).toBeGreaterThan(0);
    expect(await screen.findByRole("button", { name: "Checkout" })).toBeEnabled();
  });

  it("shows a reason when a required feature is disabled", async () => {
    renderRoute("/work/barcode");
    expect(await screen.findByText("Interface unavailable")).toBeTruthy();
    expect(await screen.findByText(/inventory.barcode.enabled/)).toBeTruthy();
  });

  it("handles an unregistered route without crashing", async () => {
    renderRoute("/work/does-not-exist");
    expect(await screen.findByText("Unknown interface")).toBeTruthy();
  });

  it("explains a registered layout with no renderer instead of discarding it", async () => {
    renderRoute("/work/dispatch-board");
    expect(await screen.findByText("Preserved metadata")).toBeTruthy();
    expect(await screen.findAllByText("dispatch-board")).not.toHaveLength(0);
    expect(await screen.findByText("assign-technician")).toBeTruthy();
  });
});
