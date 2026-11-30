import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AppProviders } from "../app/AppProviders";
import { ComponentLabPage } from "./ComponentLabPage";

describe("ComponentLabPage", () => {
  it("switches component groups and exposes metadata-driven fields", async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter><ComponentLabPage /></MemoryRouter>
      </AppProviders>,
    );

    const inputsTab = screen.getByRole("tab", { name: "Inputs" });
    await user.click(inputsTab);

    expect(await screen.findByRole("searchbox", { name: "Search contacts" })).toBeInTheDocument();
    expect(screen.getByText("Metadata-driven fields")).toBeInTheDocument();
    expect(await screen.findByText("Supplier code")).toBeInTheDocument();

    await user.keyboard("{ARROWRIGHT}");
    expect(screen.getByRole("tab", { name: "Display" })).toHaveAttribute("aria-selected", "true");
  });
});
