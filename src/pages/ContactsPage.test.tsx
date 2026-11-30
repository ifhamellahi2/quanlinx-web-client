import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AppProviders } from "../app/AppProviders";
import { ContactsPage } from "./ContactsPage";

function renderContactsPage() {
  return render(
    <AppProviders>
      <MemoryRouter><ContactsPage /></MemoryRouter>
    </AppProviders>,
  );
}

describe("ContactsPage", () => {
  it("filters synthetic contacts by search text", async () => {
    const user = userEvent.setup();
    renderContactsPage();

    expect(await screen.findByText("Ayesha Rahman")).toBeInTheDocument();
    await user.type(screen.getByRole("textbox", { name: "Search contacts" }), "Saffron");

    expect(await screen.findByText("Omar Farooq")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("Ayesha Rahman")).not.toBeInTheDocument());
  });

  it("opens an inline contact preview without a side drawer", async () => {
    const user = userEvent.setup();
    renderContactsPage();

    const contactButton = await screen.findByRole("button", { name: /Ayesha Rahman/ });
    await user.click(contactButton);

    expect(screen.getByText("+92 300 000 0101")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Edit contact/ })).toBeInTheDocument();
  });
});
