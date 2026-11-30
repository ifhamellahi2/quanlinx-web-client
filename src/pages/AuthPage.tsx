import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { AlertState, Button, Checkbox, TextInput } from "../components/ui/Primitives";
import { useProviders } from "../app/AppProviders";
import { useAuthSession } from "../features/auth/AuthSessionProvider";
import { DEMO_AUTH } from "../providers/mock/mock-provider";

function AuthLayout({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <main className="auth-layout">
      <section className="auth-introduction" aria-label="QuanLinx">
        <div className="auth-brand">
          <span className="auth-brand__name">QuanLinx</span>
          <span className="auth-brand__edition">Web client</span>
        </div>
        <div className="auth-introduction__footer">
          <span>Customer-owned workspace</span>
          <span>Private · Secure · Spectrum V1.0</span>
        </div>
      </section>
      <section className="auth-panel">
        <div className="auth-card">
          <header className="auth-card__header">
            <h1>{title}</h1>
            <p>{description}</p>
          </header>
          {children}
          {footer}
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
  const [showPassword, setShowPassword] = useState(false);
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
      description="Enter your QuanLinx account details."
      footer={<p className="auth-demo-note">Demo users: <strong>{DEMO_AUTH.username}</strong> or <strong>{DEMO_AUTH.mfaUsername}</strong><br />Password: <strong>{DEMO_AUTH.password}</strong></p>}
    >
      {error && <AlertState title="Could not sign in" message={error} />}
      <form className="auth-form" onSubmit={submit}>
        <TextInput
          label="Email or username"
          name="username"
          autoComplete="username"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          required
        />
        <div className="password-field">
          <TextInput
            label="Password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
          <button className="password-field__toggle" type="button" onClick={() => setShowPassword((value) => !value)}>
            {showPassword ? "Hide" : "Show"}
          </button>
        </div>
        {auth.capabilities?.requiresDatabaseSelection && (
          <div className="field">
            <label className="field__label" htmlFor="database">Database</label>
            <select className="input auth-select" id="database" value={databaseId} onChange={(event) => setDatabaseId(event.target.value)}>
              {auth.capabilities.databases.map((database) => (
                <option value={database.id} key={database.id}>{database.name}</option>
              ))}
            </select>
          </div>
        )}
        <div className="auth-form__row">
          {auth.capabilities?.rememberMe && <Checkbox label="Remember me" checked={rememberMe} onChange={setRememberMe} />}
          <Link className="auth-link" to="/auth/forgot-password">Forgot password?</Link>
        </div>
        <Button className="auth-submit" loading={loading} type="submit">Sign in</Button>
      </form>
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
      <AuthLayout title="Check your email" description="If an account matches this address, recovery instructions are available."
        footer={<Link className="auth-link auth-link--back" to="/auth/sign-in">Back to sign in</Link>}
      >
        <div className="auth-confirmation">
          <span className="auth-confirmation__mark" aria-hidden="true">✓</span>
          <p>For this demo, use the reset link below to continue.</p>
          <Button variant="secondary" onClick={() => navigate("/auth/reset-password/demo-reset-token")}>Open demo reset link</Button>
        </div>
      </AuthLayout>
    );
  }

  if (route === "reset-confirmation") {
    return (
      <AuthLayout title="Password reset" description="Your password has been updated."
        footer={<Button className="auth-submit" onClick={() => navigate("/auth/sign-in")}>Return to sign in</Button>}
      >
        <div className="auth-confirmation">
          <span className="auth-confirmation__mark" aria-hidden="true">✓</span>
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
    <AuthLayout title="Forgot password" description="Request a password reset for your workspace account."
      footer={<Link className="auth-link auth-link--back" to="/auth/sign-in">Back to sign in</Link>}
    >
      {error && <AlertState title="Recovery unavailable" message={error} />}
      <form className="auth-form" onSubmit={submit}>
        <TextInput label="Email address" name="email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        <Button className="auth-submit" loading={loading} type="submit">Send reset instructions</Button>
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
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (password !== confirmation) {
      setError("The passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      await providers.authentication.resetPassword(token ?? "", password);
      navigate("/auth/reset-confirmation");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "The password could not be reset.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout title="Reset password" description="Choose a strong password for this workspace.">
      {error && <AlertState title="Password not reset" message={error} />}
      <form className="auth-form" onSubmit={submit}>
        <div className="password-field">
          <TextInput label="New password" name="new-password" type={showPassword ? "text" : "password"} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} hint="At least 12 characters" required />
          <button className="password-field__toggle" type="button" onClick={() => setShowPassword((value) => !value)}>{showPassword ? "Hide" : "Show"}</button>
        </div>
        <TextInput label="Confirm new password" name="confirm-password" type={showPassword ? "text" : "password"} autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} required />
        <Button className="auth-submit" loading={loading} type="submit">Reset password</Button>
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
      title={recovery ? "Use a recovery code" : "Two-factor authentication"}
      description={recovery ? "Enter one of the recovery codes for your account." : "Enter the verification code from your authenticator."}
      footer={!recovery ? <Link className="auth-link auth-link--back" to="/auth/recovery-code">Use a recovery code instead</Link> : <Link className="auth-link auth-link--back" to="/auth/2fa">Use an authenticator code</Link>}
    >
      {error && <AlertState title="Verification failed" message={error} />}
      <form className="auth-form" onSubmit={submit}>
        <TextInput
          label={recovery ? "Recovery code" : "Verification code"}
          name="verification-code"
          value={code}
          onChange={(event) => setCode(recovery ? event.target.value : event.target.value.replace(/\D/g, "").slice(0, 6))}
          hint={recovery ? `Demo code: ${DEMO_AUTH.recoveryCode}` : `Demo code: ${DEMO_AUTH.verificationCode}`}
          required
        />
        <Button className="auth-submit" loading={loading} type="submit">Verify and continue</Button>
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
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (activation) {
      document.title = "Activate account · QuanLinx";
      return;
    }
    void providers.authentication.getInvitation(token ?? "")
      .then(setInvitation)
      .catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : "This invitation could not be loaded."));
  }, [activation, providers.authentication, token]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (activation) {
        await providers.authentication.activateAccount(token ?? "");
        navigate("/auth/sign-in");
      } else {
        await providers.authentication.acceptInvitation(token ?? "", name, password);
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
      <AuthLayout title="Activate account" description="Confirm activation to finish setting up this invited account."
        footer={<Link className="auth-link auth-link--back" to="/auth/sign-in">Back to sign in</Link>}
      >
        {error && <AlertState title="Activation unavailable" message={error} />}
        <form className="auth-form" onSubmit={submit}>
          <p className="auth-form__copy">Activation is simulated locally. No email or account service is contacted.</p>
          <Button className="auth-submit" loading={loading} type="submit">Activate account</Button>
        </form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Set up your profile" description={invitation ? `Join ${invitation.companyName}` : "Invitation details"}
      footer={<Link className="auth-link auth-link--back" to="/auth/sign-in">Back to sign in</Link>}
    >
      {error && <AlertState title="Invitation unavailable" message={error} />}
      {invitation && (
        <form className="auth-form" onSubmit={submit}>
          <TextInput label="Email" name="invitation-email" type="email" value={invitation.email} disabled />
          <TextInput label="Full name" name="full-name" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} required />
          <div className="password-field">
            <TextInput label="Create password" name="invitation-password" type={showPassword ? "text" : "password"} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} hint="At least 12 characters" required />
            <button className="password-field__toggle" type="button" onClick={() => setShowPassword((value) => !value)}>{showPassword ? "Hide" : "Show"}</button>
          </div>
          <Button className="auth-submit" loading={loading} type="submit">Continue to activation</Button>
        </form>
      )}
    </AuthLayout>
  );
}

function SessionExpiredView() {
  return (
    <AuthLayout title="Session expired" description="For your security, your workspace session has ended."
      footer={<Button className="auth-submit" onClick={() => window.location.assign("/auth/sign-in")}>Sign in again</Button>}
    >
      <div className="auth-confirmation auth-confirmation--neutral">
        <p>Your unsaved changes may have been discarded. Sign in to continue.</p>
      </div>
    </AuthLayout>
  );
}

function AccessDeniedView() {
  return (
    <AuthLayout title="Access denied" description="This account does not have permission to open that workspace area."
      footer={<Link className="auth-link auth-link--back" to="/">Return to workspace</Link>}
    >
      <div className="auth-confirmation auth-confirmation--neutral">
        <p>Contact your workspace administrator if you believe this is incorrect.</p>
      </div>
    </AuthLayout>
  );
}

function SignOutView() {
  const auth = useAuthSession();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  async function signOut() {
    setLoading(true);
    await auth.signOut();
    setLoading(false);
    navigate("/auth/sign-in", { replace: true });
  }

  return (
    <AuthLayout title="Sign out" description="End this QuanLinx workspace session."
      footer={<Link className="auth-link auth-link--back" to="/">Cancel and return</Link>}
    >
      <div className="auth-form">
        <p className="auth-form__copy">You will need to sign in again to access protected workspace pages.</p>
        <Button className="auth-submit" variant="danger" loading={loading} onClick={signOut}>Sign out</Button>
      </div>
    </AuthLayout>
  );
}

export function AuthPage() {
  const location = useLocation();
  const path = location.pathname;

  if (path === "/auth/sign-in" || path === "/auth") return <SignInView />;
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
