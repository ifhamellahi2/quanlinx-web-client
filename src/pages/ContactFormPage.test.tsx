import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AppProviders } from "../app/AppProviders";
import { ContactFormPage } from "./ContactFormPage";

describe("ContactFormPage", () => {
  it("shows field validation before saving an incomplete contact", async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter initialEntries={["/contacts/new"]}>
          <Routes><Route path="/contacts/new" element={<ContactFormPage />} /></Routes>
        </MemoryRouter>
      </AppProviders>,
    );

    await user.click(screen.getByRole("button", { name: "Create contact" }));

    expect(await screen.findByText("Enter at least 2 characters.")).toBeInTheDocument();
    expect(screen.getByText("Enter a valid email address.")).toBeInTheDocument();
  });
});
