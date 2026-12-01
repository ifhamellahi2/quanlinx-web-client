import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { AppProviders } from "../app/AppProviders";
import { AuthSessionProvider } from "../features/auth/AuthSessionProvider";
import { AuthPage } from "./AuthPage";

function renderAuth(path = "/auth/sign-in") {
  window.history.pushState({}, "", path);
  return render(
    <AppProviders>
      <AuthSessionProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/auth/*" element={<AuthPage />} />
            <Route path="/" element={<div>Workspace</div>} />
          </Routes>
        </MemoryRouter>
      </AuthSessionProvider>
    </AppProviders>,
  );
}

describe("authentication experience", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it("shows validation feedback for invalid credentials", async () => {
    const user = userEvent.setup();
    renderAuth();
    await user.type(await screen.findByLabelText(/Email or username/i), "unknown@demo.example");
    await user.type(screen.getByLabelText(/Password/i), "wrong-password");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText(/username or password is incorrect/i)).toBeInTheDocument();
  });

  it("renders recovery and invitation screens", async () => {
    const recovery = renderAuth("/auth/forgot-password");
    expect(await screen.findByRole("heading", { name: "Forgot password" })).toBeInTheDocument();
    recovery.unmount();
    renderAuth("/auth/invitation/demo-invite-7b6");
    expect(await screen.findByRole("heading", { name: "Set up your profile" })).toBeInTheDocument();
  });

  it("runs the create-account flow as a frontend-only simulation", async () => {
    const user = userEvent.setup();
    renderAuth("/auth/create-account");
    expect(await screen.findByRole("heading", { name: "Create your account" })).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Full name/i), "Ayesha Rahman");
    await user.type(screen.getByLabelText(/Work email/i), "ayesha@example.test");
    await user.type(screen.getByLabelText(/Password/i), "SpectrumDemo!24");
    expect(screen.getByText(/no account is created and no email is sent/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByRole("heading", { name: "Check your inbox" })).toBeInTheDocument();
  });

  it("uses the Spectrum V2 shell for security states", async () => {
    renderAuth("/auth/session-expired");
    expect(await screen.findByRole("heading", { name: "Session expired" })).toBeInTheDocument();
    expect(document.querySelector(".auth-v2")).toBeTruthy();
  });
});
