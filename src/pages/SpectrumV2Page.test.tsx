import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { SpectrumV2Page } from "./SpectrumV2Page";

describe("SpectrumV2Page", () => {
  it("exposes isolated foundations and component specimens", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><SpectrumV2Page /></MemoryRouter>);

    expect(screen.getByRole("heading", { name: "Design foundations review" })).toBeInTheDocument();
    expect(screen.getByText("#8D73C2")).toBeInTheDocument();
    expect(screen.getByText("28 / 36 px")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Components" }));
    expect(screen.getByRole("button", { name: "Save changes" })).toBeInTheDocument();
    expect(screen.getByRole("searchbox", { name: "Search contacts" })).toBeInTheDocument();
    expect(screen.getAllByText("Comfortable · 56 px")[0]).toBeInTheDocument();
  });

  it("shows target shell, settings, and access states", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><SpectrumV2Page /></MemoryRouter>);

    await user.click(screen.getByRole("tab", { name: "Shell" }));
    expect(screen.getByRole("complementary", { name: "Expanded navigation preview" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Command palette search" })).toBeInTheDocument();
    expect(screen.getByText("Switch workspace")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Settings" }));
    expect(screen.getByRole("navigation", { name: "V2 settings navigation" })).toBeInTheDocument();
    expect(screen.getByText("Users and access")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Access" }));
    expect(screen.getByText(/no public registration grants admin access/i)).toBeInTheDocument();
  });
});
