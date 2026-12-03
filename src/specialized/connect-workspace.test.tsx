import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AppProviders, queryClient } from "../app/AppProviders";
import { WorkspaceProvider } from "../features/workspace/WorkspaceProvider";
import { AuthSessionProvider } from "../features/auth/AuthSessionProvider";
import { UniversalListView } from "../engine/views/UniversalListView";
import { accountabilityModel, accountabilityProvider, accountabilityView } from "../engine/fixtures/accountability";
import { DiscussWorkspacePage } from "../specialized/pages/DiscussWorkspacePage";
import { specializedInterfaceById } from "../specialized/metadata";
import { resetSpecializedState, mutateSpecializedSnapshot } from "../specialized/state";
import { specializedWorkspaceProvider } from "../specialized/workspace-provider";

beforeEach(() => {
  queryClient.clear();
  window.localStorage.clear();
  resetSpecializedState();
});

function renderConnect() {
  return render(
    <AppProviders>
      <AuthSessionProvider>
        <WorkspaceProvider>
        <MemoryRouter initialEntries={["/work/discuss"]}>
          <DiscussWorkspacePage definition={specializedInterfaceById.get("discuss")!} />
        </MemoryRouter>
        </WorkspaceProvider>
      </AuthSessionProvider>
    </AppProviders>,
  );
}

describe("Connect workspace", () => {
  it("shows grouped channels, direct messages and unread indicators from the provider", async () => {
    renderConnect();
    const rail = await screen.findByRole("complementary", { name: "Communication navigation" });
    expect(within(rail).getByText("Business Inbox")).toBeInTheDocument();
    expect(within(rail).getByText("Channels")).toBeInTheDocument();
    expect(within(rail).getByText("Direct messages")).toBeInTheDocument();
    expect((await within(rail).findAllByText("Operations")).length).toBeGreaterThan(0);
    expect((await within(rail).findAllByText("Samira Hasan")).length).toBeGreaterThan(0);
    expect(screen.getByRole("heading", { name: "Connect" })).toBeInTheDocument();
  });

  it("filters the rail search with a distinct no-match state", async () => {
    renderConnect();
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText("Search conversations"), "zzz-no-such-channel");
    expect(await screen.findByText(/No conversations match/)).toBeInTheDocument();
  });

  it("renders typed record references as cards", async () => {
    mutateSpecializedSnapshot((current) => ({
      ...current,
      messages: [...current.messages, { id: "msg-ref", companyId: "company-1", conversationId: "conv-record-inv", authorId: "user-ayesha", body: "", mentions: [], attachments: [], createdAt: "2026-11-30T10:00:00.000Z", recordRef: { model: "account.move", id: "INV-2026-084", label: "Invoice INV-2026-084" } }],
    }));
    renderConnect();
    const user = userEvent.setup();
    await user.click((await screen.findAllByRole("button", { name: /INV-2026-084/ }))[0]);
    expect(await screen.findByRole("article", { name: "Invoice INV-2026-084 reference" })).toBeInTheDocument();
  });

  it("keeps company conversations isolated", async () => {
    expect((await specializedWorkspaceProvider.listConversations("company-2")).map((item) => item.label)).toContain("Store sales");
    expect((await specializedWorkspaceProvider.listConversations("company-1")).map((item) => item.label)).not.toContain("Store sales");
  });
});

describe("universal accountability columns", () => {
  it("renders optional synthetic accountability columns and values", async () => {
    render(
      <MemoryRouter>
        <UniversalListView model={accountabilityModel} view={accountabilityView} provider={accountabilityProvider} onOpen={() => {}} />
      </MemoryRouter>,
    );
    expect(await screen.findByText("Synthetic ledger review")).toBeInTheDocument();
    expect(screen.getAllByText("Created by").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Last updated by").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Assigned to").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Amina Shah").length).toBeGreaterThan(0);
  });

  it("leaves models without those metadata fields unchanged", async () => {
    render(
      <MemoryRouter>
        <UniversalListView model={accountabilityModel} view={{ ...accountabilityView, id: "minimal", columns: [{ field: "name" }] }} provider={accountabilityProvider} onOpen={() => {}} />
      </MemoryRouter>,
    );
    expect(await screen.findByText("Supplier follow-up")).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Created by" })).not.toBeInTheDocument();
  });
});

describe("Connect visual polish regressions", () => {
  it("does not duplicate Channels or Direct messages in the rail", async () => {
    renderConnect();
    const rail = await screen.findByRole("complementary", { name: "Communication navigation" });
    expect(within(rail).getAllByText("Channels", { exact: true })).toHaveLength(1);
    expect(within(rail).getAllByText("Direct messages", { exact: true })).toHaveLength(1);
    expect(within(rail).queryByText("All conversations")).not.toBeInTheDocument();
  });

  it("distinguishes the active view from the selected conversation", async () => {
    const user = userEvent.setup();
    renderConnect();
    const inbox = await screen.findByRole("button", { name: /Business Inbox/ });
    expect(inbox).toHaveAttribute("aria-pressed", "true");
    const conversation = within(await screen.findByRole("complementary", { name: "Communication navigation" })).getAllByRole("button", { name: /Operations/ })[0];
    await user.click(conversation);
    expect(conversation).toHaveAttribute("aria-current", "true");
    expect(inbox).toHaveAttribute("aria-pressed", "false");
  });

  it("resolves technical message authors to human names", async () => {
    renderConnect();
    const user = userEvent.setup();
    await user.click((await screen.findAllByRole("button", { name: /INV-2026-084/ }))[0]);
    expect(await screen.findByText("Ayesha Khan", { exact: false })).toBeInTheDocument();
    expect(screen.queryByText("user-ayesha", { exact: false })).not.toBeInTheDocument();
  });

  it("opens the record selector only on request, previews the choice and sends it", async () => {
    const user = userEvent.setup();
    renderConnect();
    await user.click((await screen.findAllByRole("button", { name: /INV-2026-084/ }))[0]);
    expect(screen.queryByLabelText("Link a business record")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Link record" }));
    expect(screen.getByLabelText("Link a business record")).toBeInTheDocument();
    await user.click(screen.getByRole("combobox", { name: /Link a business record/ }));
    await user.click(await screen.findByRole("option", { name: /Invoice INV-2026-084/ }));
    expect(screen.getByText(/Record · Invoice INV-2026-084/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^Send$/ }));
    expect(await screen.findByRole("article", { name: "Invoice INV-2026-084 reference" })).toBeInTheDocument();
  });
});

describe("compact Connect navigation and drafts", () => {
  const setWidth = (width: number) => Object.defineProperty(window, "innerWidth", { configurable: true, value: width });
  afterEach(() => setWidth(1024));

  it("switches from the conversation list to one focused conversation and back", async () => {
    setWidth(390);
    const user = userEvent.setup();
    renderConnect();
    const page = document.querySelector(".connect-page")!;
    expect(page.className).not.toContain("connect-page--detail");
    await user.click((await within(await screen.findByRole("complementary", { name: "Communication navigation" })).findAllByRole("button", { name: /Operations/ }))[0]);
    expect(document.querySelector(".connect-page")!.className).toContain("connect-page--detail");
    await user.click(screen.getByRole("button", { name: "Back to conversations" }));
    expect(document.querySelector(".connect-page")!.className).not.toContain("connect-page--detail");
  });

  it("keeps an independent draft per conversation", async () => {
    const user = userEvent.setup();
    renderConnect();
    const rail = await screen.findByRole("complementary", { name: "Communication navigation" });
    await user.click((await within(rail).findAllByRole("button", { name: /Operations/ }))[0]);
    await user.type(screen.getByRole("textbox", { name: "Message" }), "Operations draft");
    await user.click((await within(rail).findAllByRole("button", { name: /Samira Hasan/ }))[0]);
    await user.type(screen.getByRole("textbox", { name: "Message" }), "Direct draft");
    await user.click((await within(rail).findAllByRole("button", { name: /Operations/ }))[0]);
    expect(screen.getByRole("textbox", { name: "Message" })).toHaveValue("Operations draft");
  });
});