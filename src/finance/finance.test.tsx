import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { AppProviders, queryClient } from "../app/AppProviders";
import { AuthSessionProvider } from "../features/auth/AuthSessionProvider";
import { WorkspaceProvider } from "../features/workspace/WorkspaceProvider";
import { FinanceInvoiceListPage } from "./FinanceInvoiceListPage";
import { FinanceInvoiceDetailPage } from "./FinanceInvoiceDetailPage";
import { FinanceInvoiceCompositionPage } from "./FinanceInvoiceCompositionPage";
import { money } from "./finance-utils";

function renderFinance(page: React.ReactNode, path = "/finance/invoices") {
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={[path]}>
        <AuthSessionProvider>
          <WorkspaceProvider>{page}</WorkspaceProvider>
        </AuthSessionProvider>
      </MemoryRouter>
    </AppProviders>,
  );
}

beforeEach(() => {
  queryClient.clear();
  window.localStorage.clear();
});

describe("finance presentation", () => {
  it("formats PKR amounts with tabular grouping", () => {
    expect(money(159000)).toBe("PKR 159,000");
    expect(money(1_471_000, true)).toBe("PKR 1.47M");
  });

  it("lists invoices and filters the ledger by status", async () => {
    const user = userEvent.setup();
    renderFinance(<FinanceInvoiceListPage />, "/finance/invoices?status=posted");

    expect(await screen.findByRole("link", { name: "INV-2026-084" }, { timeout: 10000 })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Overview" })).toHaveAttribute("href", "/finance");

    await user.selectOptions(screen.getByLabelText("Filter by status"), "overdue");
    expect(await screen.findByRole("link", { name: "INV-2026-082" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "INV-2026-084" })).not.toBeInTheDocument();
  });

  it("composes and saves a presentation-only invoice draft", async () => {
    const user = userEvent.setup();
    renderFinance(<FinanceInvoiceCompositionPage />, "/finance/invoices/new");

    await user.selectOptions(await screen.findByLabelText("Customer"), "partner-1");
    await user.type(screen.getByLabelText("Line description"), "Design retainer");
    await user.type(screen.getByLabelText("Unit price"), "100000");
    expect(screen.getAllByText("PKR 100,000").length).toBeGreaterThan(0);

    await user.click(screen.getAllByRole("button", { name: "Save draft" })[0]);
    expect(await screen.findByText("Draft invoice saved")).toBeInTheDocument();
  });

  it("opens a read-first invoice and its document preview", async () => {
    const user = userEvent.setup();
    renderFinance(
      <Routes><Route path="/finance/invoices/:recordId" element={<FinanceInvoiceDetailPage />} /></Routes>,
      "/finance/invoices/inv-084",
    );

    expect(await screen.findByRole("heading", { level: 1, name: "INV-2026-084" })).toBeInTheDocument();
    expect(screen.getAllByText("PKR 159,000").length).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { name: "Preview document" }));
    const dialog = screen.getByRole("dialog", { name: "Invoice preview" });
    expect(within(dialog).getByText("Mehran Trading Demo")).toBeInTheDocument();
    expect(within(dialog).getByText(/not an accounting posting/)).toBeInTheDocument();
  });
});
