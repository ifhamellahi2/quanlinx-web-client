import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type {
  AuthCapabilities,
  AuthSession,
  RestoreSessionResult,
  SignInResult,
} from "../../providers/contracts";
import { useProviders } from "../../app/AppProviders";

type AuthStatus = "loading" | "anonymous" | "authenticated" | "expired" | "error";

interface AuthSessionContextValue {
  status: AuthStatus;
  session: AuthSession | null;
  capabilities: AuthCapabilities | null;
  challengeId: string | null;
  restoreError: string | null;
  signIn: (input: {
    username: string;
    password: string;
    rememberMe: boolean;
    databaseId: string;
  }) => Promise<SignInResult>;
  verifyTwoFactor: (code: string) => Promise<void>;
  verifyRecoveryCode: (code: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthSessionContext = createContext<AuthSessionContextValue | null>(null);

function applyRestoreResult(result: RestoreSessionResult, setState: (status: AuthStatus, session: AuthSession | null) => void) {
  if (result.status === "authenticated") {
    setState("authenticated", result.session);
  } else {
    setState(result.status, null);
  }
}

export function AuthSessionProvider({ children }: { children: ReactNode }) {
  const providers = useProviders();
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [session, setSession] = useState<AuthSession | null>(null);
  const [capabilities, setCapabilities] = useState<AuthCapabilities | null>(null);
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);

  const setRestoredState = useCallback((nextStatus: AuthStatus, nextSession: AuthSession | null) => {
    setStatus(nextStatus);
    setSession(nextSession);
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.all([
      providers.authentication.getCapabilities(),
      providers.authentication.restoreSession(),
    ]).then(([nextCapabilities, restoreResult]) => {
      if (!active) return;
      setCapabilities(nextCapabilities);
      applyRestoreResult(restoreResult, setRestoredState);
    }).catch((error: unknown) => {
      if (!active) return;
      setRestoreError(error instanceof Error ? error.message : "The demo session could not be restored.");
      setStatus("error");
    });
    return () => { active = false; };
  }, [providers.authentication, setRestoredState]);

  const signIn = useCallback(async (input: {
    username: string;
    password: string;
    rememberMe: boolean;
    databaseId: string;
  }) => {
    const result = await providers.authentication.signIn(input);
    if (result.status === "two-factor-required") {
      setChallengeId(result.challengeId);
      return result;
    }
    setChallengeId(null);
    setSession(result.session);
    setStatus("authenticated");
    setRestoreError(null);
    return result;
  }, [providers.authentication]);

  const verifyTwoFactor = useCallback(async (code: string) => {
    if (!challengeId) throw new Error("The verification request has expired. Sign in again.");
    const verifiedSession = await providers.authentication.verifyTwoFactor(challengeId, code);
    setChallengeId(null);
    setSession(verifiedSession);
    setStatus("authenticated");
  }, [challengeId, providers.authentication]);

  const verifyRecoveryCode = useCallback(async (code: string) => {
    if (!challengeId) throw new Error("The verification request has expired. Sign in again.");
    const verifiedSession = await providers.authentication.verifyRecoveryCode(challengeId, code);
    setChallengeId(null);
    setSession(verifiedSession);
    setStatus("authenticated");
  }, [challengeId, providers.authentication]);

  const signOut = useCallback(async () => {
    await providers.authentication.signOut();
    setSession(null);
    setChallengeId(null);
    setStatus("anonymous");
  }, [providers.authentication]);

  const value = useMemo<AuthSessionContextValue>(() => ({
    status,
    session,
    capabilities,
    challengeId,
    restoreError,
    signIn,
    verifyTwoFactor,
    verifyRecoveryCode,
    signOut,
  }), [
    status,
    session,
    capabilities,
    challengeId,
    restoreError,
    signIn,
    verifyTwoFactor,
    verifyRecoveryCode,
    signOut,
  ]);

  return <AuthSessionContext.Provider value={value}>{children}</AuthSessionContext.Provider>;
}

export function useAuthSession() {
  const context = useContext(AuthSessionContext);
  if (!context) throw new Error("useAuthSession must be used within AuthSessionProvider.");
  return context;
}
