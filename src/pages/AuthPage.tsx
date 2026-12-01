import { useEffect, useState, type ComponentProps, type FormEvent, type ReactNode } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { AlertState, Button, Checkbox, SelectField, TextInput } from "../components/ui/Primitives";
import { Icon } from "../components/ui/Icon";
import { ArrowRight01Icon, CheckmarkCircle01Icon } from "@hugeicons/core-free-icons";
import { useProviders } from "../app/AppProviders";
import { useAuthSession } from "../features/auth/AuthSessionProvider";
import { DEMO_AUTH } from "../providers/mock/mock-provider";
import "../spectrum/v2.css";
import "../spectrum/auth-v2.css";

function AuthButton({ className = "", variant = "primary", ...props }: ComponentProps<typeof Button>) {
  return (
    <Button
      variant={variant}
      className={`authv2-button authv2-button--${variant} ${className}`.trim()}
      {...props}
    />
  );
}

function PasswordField({
  label,
  name,
  value,
  onChange,
  hint,
  autoComplete,
  toggleLabel,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  autoComplete: string;
  toggleLabel: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="authv2-password">
      <TextInput
        label={label}
        name={name}
        type={visible ? "text" : "password"}
        autoComplete={autoComplete}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        hint={hint}
        required
      />
      <button
        className="authv2-password__toggle"
        type="button"
        aria-label={`${visible ? "Hide" : "Show"} ${toggleLabel}`}
        onClick={() => setVisible((current) => !current)}
      >
        {visible ? "Hide" : "Show"}
      </button>
    </div>
  );
}

function ConfirmationMark({ tone = "success" }: { tone?: "success" | "neutral" }) {
  return (
    <span className={`authv2-mark authv2-mark--${tone}`} aria-hidden="true">
      <Icon icon={tone === "success" ? CheckmarkCircle01Icon : ArrowRight01Icon} size={20} />
    </span>
  );
}

function AuthLayout({
  eyebrow = "Workspace access",
  title,
  description,
  children,
  footer,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <main className="spectrum-v2 auth-v2 authv2-shell">
      <aside className="authv2-aside" aria-label="About QuanLinx">
        <div className="authv2-brand">
          <span className="authv2-brand__name">QuanLinx</span>
          <span className="authv2-brand__edition">Workspace access</span>
        </div>
        <div className="authv2-aside__body">
          <p className="authv2-aside__kicker">Spectrum V2.0</p>
          <h2>One calm place for the work that keeps moving.</h2>
          <p>A focused interface for finance, inventory, operations and customer work.</p>
          <div className="authv2-aside__list">
            <div className="authv2-aside__item">
              <span>01</span>
              <div>
                <strong>Clarity first</strong>
                <p>Every screen has one job and a clear next step.</p>
              </div>
            </div>
            <div className="authv2-aside__item">
              <span>02</span>
              <div>
                <strong>Built for teams</strong>
                <p>Navigation follows the apps your workspace actually uses.</p>
              </div>
            </div>
            <div className="authv2-aside__item">
              <span>03</span>
              <div>
                <strong>Private by design</strong>
                <p>Sessions, recovery and access stay deliberate and visible.</p>
              </div>
            </div>
          </div>
        </div>
        <div className="authv2-aside__footer">
          <span>Customer-owned workspace</span>
          <span>Private · Secure · Spectrum V2.0</span>
        </div>
      </aside>
      <section className="authv2-main" aria-label={title}>
        <div className="authv2-card">
          <header className="authv2-card__header">
            <p className="authv2-eyebrow">{eyebrow}</p>
            <h1>{title}</h1>
            <p>{description}</p>
          </header>
          {children}
          {footer && <footer className="authv2-card__footer">{footer}</footer>}
        </div>
      </section>
    </main>
  );
}

function SignInView() {
  const auth = useAuthSession();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [databaseId, setDatabaseId] = useState("operations-demo");
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = "Sign in · QuanLinx";
  }, []);

  if (auth.status === "authenticated") return <Navigate to="/" replace />;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const result = await auth.signIn({ username, password, rememberMe, databaseId });
      if (result.status === "two-factor-required") navigate("/auth/2fa");
      else navigate("/");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Sign-in could not be completed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Sign in"
      description="Enter your workspace credentials to continue."
      footer={
        <>
          <span>New to QuanLinx?</span>
          <Link className="authv2-link" to="/auth/create-account">Create an account</Link>
        </>
      }
    >
      {error && <AlertState title="Could not sign in" message={error} />}
      <form className="authv2-form" onSubmit={submit}>
        <TextInput
          label="Email or username"
          name="username"
          autoComplete="username"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          required
        />
        <PasswordField
          label="Password"
          name="password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          toggleLabel="sign-in value"
        />
        {auth.capabilities?.requiresDatabaseSelection && (
          <SelectField
            label="Database"
            name="database"
            value={databaseId}
            options={auth.capabilities.databases.map((database) => ({ value: database.id, label: database.name }))}
            onValueChange={setDatabaseId}
          />
        )}
        <div className="authv2-row">
          {auth.capabilities?.rememberMe && <Checkbox label="Remember me" checked={rememberMe} onChange={setRememberMe} />}
          <Link className="authv2-link" to="/auth/forgot-password">Forgot password?</Link>
        </div>
        <AuthButton loading={loading} type="submit">Sign in</AuthButton>
      </form>
      <div className="authv2-demo">
        <div className="authv2-demo__head">
          <strong>Demo access</strong>
          <button
            className="authv2-demo__fill"
            type="button"
            onClick={() => {
              setUsername(DEMO_AUTH.username);
              setPassword(DEMO_AUTH.password);
            }}
          >
            Use details
          </button>
        </div>
        <p>Demo users: <code>{DEMO_AUTH.username}</code> or <code>{DEMO_AUTH.mfaUsername}</code></p>
        <p>Password: <code>{DEMO_AUTH.password}</code></p>
      </div>
    </AuthLayout>
  );
}

function CreateAccountView() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = "Create account · QuanLinx";
  }, []);

  function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (name.trim().length < 2) {
      setError("Enter your full name to continue.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid work email address.");
      return;
    }
    if (password.length < 12) {
      setError("Choose a password with at least 12 characters.");
      return;
    }
    navigate("/auth/create-account/pending");
  }

  return (
    <AuthLayout
      eyebrow="Get started"
      title="Create your account"
      description="Set up the details you would use to join a workspace."
      footer={
        <>
          <span>Already have access?</span>
          <Link className="authv2-link" to="/auth/sign-in">Sign in</Link>
        </>
      }
    >
      {error && <AlertState title="Check your details" message={error} />}
      <form className="authv2-form" onSubmit={submit}>
        <TextInput label="Full name" name="full-name" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} required />
        <TextInput label="Work email" name="email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        <PasswordField label="Password" name="password" value={password} onChange={setPassword} hint="At least 12 characters" autoComplete="new-password" toggleLabel="account value" />
        <p className="authv2-form__note">Frontend demo only: no account is created and no email is sent.</p>
        <AuthButton type="submit">Create account</AuthButton>
      </form>
    </AuthLayout>
  );
}

function CreateAccountPendingView() {
  const navigate = useNavigate();

  useEffect(() => {
    document.title = "Check your inbox · QuanLinx";
  }, []);

  return (
    <AuthLayout
      eyebrow="Get started"
      title="Check your inbox"
      description="An activation link would normally arrive here."
      footer={<Link className="authv2-link" to="/auth/sign-in">Back to sign in</Link>}
    >
      <div className="authv2-confirmation">
        <ConfirmationMark />
        <p>No email was sent in this demo. Continue with the existing invitation to explore activation.</p>
        <AuthButton variant="secondary" onClick={() => navigate(`/auth/invitation/${DEMO_AUTH.invitationToken}`)}>
          Open demo invitation
        </AuthButton>
      </div>
    </AuthLayout>
  );
}

function SimpleAuthView({
  route,
}: {
  route: "forgot-password" | "recovery-confirmation" | "reset-confirmation";
}) {
  const providers = useProviders();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = route === "forgot-password" ? "Forgot password · QuanLinx" : "Account recovery · QuanLinx";
  }, [route]);

  if (route === "recovery-confirmation") {
    return (
      <AuthLayout
        eyebrow="Account recovery"
        title="Check your email"
        description="If an account matches this address, recovery instructions are available."
        footer={<Link className="authv2-link" to="/auth/sign-in">Back to sign in</Link>}
      >
        <div className="authv2-confirmation">
          <ConfirmationMark />
          <p>For this demo, use the reset link below to continue.</p>
          <AuthButton variant="secondary" onClick={() => navigate("/auth/reset-password/demo-reset-token")}>Open demo reset link</AuthButton>
        </div>
      </AuthLayout>
    );
  }

  if (route === "reset-confirmation") {
    return (
      <AuthLayout
        eyebrow="Account recovery"
        title="Password reset"
        description="Your password has been updated."
        footer={<AuthButton onClick={() => navigate("/auth/sign-in")}>Return to sign in</AuthButton>}
      >
        <div className="authv2-confirmation">
          <ConfirmationMark />
          <p>You can now sign in with the new password.</p>
        </div>
      </AuthLayout>
    );
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await providers.authentication.requestPasswordRecovery(email);
      navigate("/auth/recovery-confirmation");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Recovery could not be requested.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="Account recovery"
      title="Forgot password"
      description="Request a password reset for your workspace account."
      footer={<Link className="authv2-link" to="/auth/sign-in">Back to sign in</Link>}
    >
      {error && <AlertState title="Recovery unavailable" message={error} />}
      <form className="authv2-form" onSubmit={submit}>
        <TextInput label="Email address" name="email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        <AuthButton loading={loading} type="submit">Send reset instructions</AuthButton>
      </form>
    </AuthLayout>
  );
}

function ResetPasswordView() {
  const location = useLocation();
  const token = location.pathname.split("/").filter(Boolean).at(-1) ?? "";
  const providers = useProviders();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = "Reset password · QuanLinx";
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (password !== confirmation) {
      setError("The passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      await providers.authentication.resetPassword(token, password);
      navigate("/auth/reset-confirmation");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "The password could not be reset.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="Account recovery"
      title="Reset password"
      description="Choose a strong password for this workspace."
      footer={<Link className="authv2-link" to="/auth/sign-in">Back to sign in</Link>}
    >
      {error && <AlertState title="Password not reset" message={error} />}
      <form className="authv2-form" onSubmit={submit}>
        <PasswordField label="New password" name="new-password" value={password} onChange={setPassword} hint="At least 12 characters" autoComplete="new-password" toggleLabel="new value" />
        <PasswordField label="Confirm new password" name="confirm-password" value={confirmation} onChange={setConfirmation} autoComplete="new-password" toggleLabel="confirmation value" />
        <AuthButton loading={loading} type="submit">Reset password</AuthButton>
      </form>
    </AuthLayout>
  );
}

function TwoFactorView({ recovery = false }: { recovery?: boolean }) {
  const auth = useAuthSession();
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = recovery ? "Recovery code · QuanLinx" : "Two-factor authentication · QuanLinx";
  }, [recovery]);

  if (!auth.challengeId) return <Navigate to="/auth/sign-in" replace />;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (recovery) await auth.verifyRecoveryCode(code);
      else await auth.verifyTwoFactor(code);
      navigate("/");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Verification could not be completed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="Security check"
      title={recovery ? "Use a recovery code" : "Two-factor authentication"}
      description={recovery ? "Enter one of the recovery codes for your account." : "Enter the verification code from your authenticator."}
      footer={
        <Link className="authv2-link" to={recovery ? "/auth/2fa" : "/auth/recovery-code"}>
          {recovery ? "Use an authenticator code" : "Use a recovery code instead"}
        </Link>
      }
    >
      {error && <AlertState title="Verification failed" message={error} />}
      <form className="authv2-form" onSubmit={submit}>
        <span className="authv2-meta">Step 2 of 2</span>
        <TextInput
          label={recovery ? "Recovery code" : "Verification code"}
          name="verification-code"
          value={code}
          onChange={(event) => setCode(recovery ? event.target.value : event.target.value.replace(/\D/g, "").slice(0, 6))}
          hint={`Demo code: ${recovery ? DEMO_AUTH.recoveryCode : DEMO_AUTH.verificationCode}`}
          inputMode={recovery ? "text" : "numeric"}
          autoComplete={recovery ? "off" : "one-time-code"}
          required
        />
        <AuthButton loading={loading} type="submit">Verify and continue</AuthButton>
      </form>
    </AuthLayout>
  );
}

function InvitationView({ activation = false }: { activation?: boolean }) {
  const location = useLocation();
  const token = location.pathname.split("/").filter(Boolean).at(-1) ?? "";
  const providers = useProviders();
  const navigate = useNavigate();
  const [invitation, setInvitation] = useState<{ email: string; companyName: string } | null>(null);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (activation) {
      document.title = "Activate account · QuanLinx";
      return;
    }
    void providers.authentication.getInvitation(token)
      .then(setInvitation)
      .catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : "This invitation could not be loaded."));
  }, [activation, providers.authentication, token]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (activation) {
        await providers.authentication.activateAccount(token);
        navigate("/auth/sign-in");
      } else {
        await providers.authentication.acceptInvitation(token, name, password);
        navigate(`/auth/activate/${token}`);
      }
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "The account could not be updated.");
    } finally {
      setLoading(false);
    }
  }

  if (activation) {
    return (
      <AuthLayout
        eyebrow="Invitation"
        title="Activate account"
        description="Confirm activation to finish setting up this invited account."
        footer={<Link className="authv2-link" to="/auth/sign-in">Back to sign in</Link>}
      >
        {error && <AlertState title="Activation unavailable" message={error} />}
        <form className="authv2-form" onSubmit={submit}>
          <p className="authv2-copy">Activation is simulated locally. No email or account service is contacted.</p>
          <AuthButton loading={loading} type="submit">Activate account</AuthButton>
        </form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      eyebrow="Invitation"
      title="Set up your profile"
      description={invitation ? `Join ${invitation.companyName}` : "Invitation details"}
      footer={<Link className="authv2-link" to="/auth/sign-in">Back to sign in</Link>}
    >
      {error && <AlertState title="Invitation unavailable" message={error} />}
      {invitation ? (
        <form className="authv2-form" onSubmit={submit}>
          <TextInput label="Email" name="invitation-email" type="email" value={invitation.email} disabled readOnly />
          <TextInput label="Full name" name="full-name" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} required />
          <PasswordField label="Create password" name="invitation-password" value={password} onChange={setPassword} hint="At least 12 characters" autoComplete="new-password" toggleLabel="invitation value" />
          <AuthButton loading={loading} type="submit">Continue to activation</AuthButton>
        </form>
      ) : (
        !error && <p className="authv2-loading" aria-live="polite">Loading invitation…</p>
      )}
    </AuthLayout>
  );
}

function SessionExpiredView() {
  const navigate = useNavigate();

  useEffect(() => {
    document.title = "Session expired · QuanLinx";
  }, []);

  return (
    <AuthLayout
      eyebrow="Security"
      title="Session expired"
      description="For your security, your workspace session has ended."
      footer={<AuthButton onClick={() => navigate("/auth/sign-in")}>Sign in again</AuthButton>}
    >
      <div className="authv2-confirmation">
        <ConfirmationMark tone="neutral" />
        <p>Your unsaved changes may have been discarded. Sign in to continue.</p>
      </div>
    </AuthLayout>
  );
}

function AccessDeniedView() {
  return (
    <AuthLayout
      eyebrow="Security"
      title="Access denied"
      description="This account does not have permission to open that workspace area."
      footer={<Link className="authv2-link" to="/">Return to workspace</Link>}
    >
      <div className="authv2-confirmation">
        <ConfirmationMark tone="neutral" />
        <p>Contact your workspace administrator if you believe this is incorrect.</p>
      </div>
    </AuthLayout>
  );
}

function SignOutView() {
  const auth = useAuthSession();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = "Sign out · QuanLinx";
  }, []);

  async function signOut() {
    setLoading(true);
    await auth.signOut();
    setLoading(false);
    navigate("/auth/sign-in", { replace: true });
  }

  return (
    <AuthLayout
      eyebrow="Security"
      title="Sign out"
      description="End this QuanLinx workspace session."
      footer={<Link className="authv2-link" to="/">Cancel and return</Link>}
    >
      <div className="authv2-form">
        <p className="authv2-copy">You will need to sign in again to access protected workspace pages.</p>
        <AuthButton variant="danger" loading={loading} onClick={signOut}>Sign out</AuthButton>
      </div>
    </AuthLayout>
  );
}

export function AuthPage() {
  const location = useLocation();
  const path = location.pathname;

  if (path === "/auth/sign-in" || path === "/auth") return <SignInView />;
  if (path === "/auth/create-account") return <CreateAccountView />;
  if (path === "/auth/create-account/pending") return <CreateAccountPendingView />;
  if (path === "/auth/forgot-password") return <SimpleAuthView route="forgot-password" />;
  if (path === "/auth/recovery-confirmation") return <SimpleAuthView route="recovery-confirmation" />;
  if (path === "/auth/reset-confirmation") return <SimpleAuthView route="reset-confirmation" />;
  if (path.startsWith("/auth/reset-password/")) return <ResetPasswordView />;
  if (path === "/auth/2fa") return <TwoFactorView />;
  if (path === "/auth/recovery-code") return <TwoFactorView recovery />;
  if (path === "/auth/session-expired") return <SessionExpiredView />;
  if (path === "/auth/access-denied") return <AccessDeniedView />;
  if (path === "/auth/sign-out") return <SignOutView />;
  if (path.startsWith("/auth/activate/")) return <InvitationView activation />;
  if (path.startsWith("/auth/invitation/")) return <InvitationView />;
  return <Navigate to="/auth/sign-in" replace />;
}
