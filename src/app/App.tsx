import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { lazy, Suspense } from "react";
import { AppProviders } from "./AppProviders";
import { AppShell } from "../layouts/AppShell";
import { Skeleton } from "../components/ui/Primitives";
import { AuthSessionProvider, useAuthSession } from "../features/auth/AuthSessionProvider";
import { WorkspaceProvider } from "../features/workspace/WorkspaceProvider";
import { EngineProvider } from "../engine/EngineProvider";
import { EngineModelPage } from "../engine/EngineModelPage";
import { SettingsDraftProvider } from "../settings/SettingsDraftContext";
import type { ReactNode } from "react";

const ComponentLabPage = lazy(() => import("../pages/ComponentLabPage").then((module) => ({ default: module.ComponentLabPage })));
const ContactFormPage = lazy(() => import("../pages/ContactFormPage").then((module) => ({ default: module.ContactFormPage })));
const ContactsPage = lazy(() => import("../pages/ContactsPage").then((module) => ({ default: module.ContactsPage })));
const NotFoundPage = lazy(() => import("../pages/NotFoundPage").then((module) => ({ default: module.NotFoundPage })));
const AuthPage = lazy(() => import("../pages/AuthPage").then((module) => ({ default: module.AuthPage })));
const DashboardPage = lazy(() => import("../pages/DashboardPage").then((module) => ({ default: module.DashboardPage })));
const ApplicationCenterPage = lazy(() => import("../pages/ApplicationCenterPage").then((module) => ({ default: module.ApplicationCenterPage })));
const ApplicationDetailPage = lazy(() => import("../pages/ApplicationDetailPage").then((module) => ({ default: module.ApplicationDetailPage })));
const ApplicationConfigurePage = lazy(() => import("../pages/ApplicationConfigurePage").then((module) => ({ default: module.ApplicationConfigurePage })));
const PendingFeaturePage = lazy(() => import("../pages/PendingFeaturePage").then((module) => ({ default: module.PendingFeaturePage })));
const SettingsCenterPage = lazy(() => import("../settings/SettingsCenterPage").then((module) => ({ default: module.SettingsCenterPage })));

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { status } = useAuthSession();
  if (status === "loading") {
    return <div className="route-loading" aria-label="Restoring session"><Skeleton className="route-loading__title" /><Skeleton className="route-loading__body" /></div>;
  }
  if (status === "expired") return <Navigate to="/auth/session-expired" replace />;
  if (status !== "authenticated") return <Navigate to="/auth/sign-in" replace />;
  return children;
}

export function App() {
  return (
    <AppProviders>
      <EngineProvider>
       <BrowserRouter>
        <AuthSessionProvider>
          <Suspense fallback={<div className="route-loading" aria-label="Loading page"><Skeleton className="route-loading__title" /><Skeleton className="route-loading__body" /></div>}>
            <Routes>
              <Route path="/auth/*" element={<AuthPage />} />
              <Route
                element={
                  <ProtectedRoute>
                    <WorkspaceProvider>
                      <SettingsDraftProvider>
                        <AppShell />
                      </SettingsDraftProvider>
                    </WorkspaceProvider>
                  </ProtectedRoute>
                }
              >
                <Route index element={<DashboardPage />} />
                <Route path="dev/component-lab" element={<ComponentLabPage />} />
                <Route path="contacts" element={<ContactsPage />} />
                <Route path="contacts/new" element={<ContactFormPage />} />
                <Route path="contacts/:contactId/edit" element={<ContactFormPage />} />
                <Route path="data/:modelId/new" element={<EngineModelPage create />} />
                <Route path="data/:modelId/:recordId" element={<EngineModelPage />} />
                <Route path="data/:modelId" element={<EngineModelPage />} />
                <Route path="apps" element={<ApplicationCenterPage />} />
                <Route path="apps/:applicationId" element={<ApplicationDetailPage />} />
                <Route path="apps/:applicationId/configure" element={<ApplicationConfigurePage />} />
                <Route path="settings" element={<SettingsCenterPage />} />
                <Route path="settings/:categoryId" element={<SettingsCenterPage />} />
                <Route path="pending/:feature" element={<PendingFeaturePage />} />
                <Route path="not-found" element={<NotFoundPage />} />
                <Route path="*" element={<Navigate to="/not-found" replace />} />
              </Route>
            </Routes>
          </Suspense>
        </AuthSessionProvider>
       </BrowserRouter>
      </EngineProvider>
    </AppProviders>
  );
}
