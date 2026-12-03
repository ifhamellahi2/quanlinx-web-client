import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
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
    await user.click(await screen.findByRole("button", { name: /INV-2026-084/ }));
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
