import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import { lazy, Suspense } from "react";
import { useQuery } from "@tanstack/react-query";
import { AppProviders, useProviders } from "./AppProviders";
import { ADMIN_ROLES } from "../administration/contracts";
import { AppShell } from "../layouts/AppShell";
import { Skeleton } from "../components/ui/Primitives";
import { AuthSessionProvider, useAuthSession } from "../features/auth/AuthSessionProvider";
import { WorkspaceProvider } from "../features/workspace/WorkspaceProvider";
import { EngineProvider } from "../engine/EngineProvider";
import { SettingsDraftProvider } from "../settings/SettingsDraftContext";
import type { ReactNode } from "react";
import { SpecializedRouteFromLocation } from "../specialized/SpecializedRoute";

const ComponentLabPage = lazy(() => import("../pages/ComponentLabPage").then((module) => ({ default: module.ComponentLabPage })));
const SpectrumV2Page = lazy(() => import("../pages/SpectrumV2Page").then((module) => ({ default: module.SpectrumV2Page })));
const ContactFormPage = lazy(() => import("../pages/ContactFormPage").then((module) => ({ default: module.ContactFormPage })));
const ContactsPage = lazy(() => import("../pages/ContactsPage").then((module) => ({ default: module.ContactsPage })));
const NotFoundPage = lazy(() => import("../pages/NotFoundPage").then((module) => ({ default: module.NotFoundPage })));
const AuthPage = lazy(() => import("../pages/AuthPage").then((module) => ({ default: module.AuthPage })));
const DashboardPage = lazy(() => import("../pages/DashboardPage").then((module) => ({ default: module.DashboardPage })));
const ApplicationCenterPage = lazy(() => import("../pages/ApplicationCenterPage").then((module) => ({ default: module.ApplicationCenterPage })));
const AppsLauncherPage = lazy(() => import("../pages/AppsLauncherPage").then((module) => ({ default: module.AppsLauncherPage })));
const ApplicationDetailPage = lazy(() => import("../pages/ApplicationDetailPage").then((module) => ({ default: module.ApplicationDetailPage })));
const ApplicationConfigurePage = lazy(() => import("../pages/ApplicationConfigurePage").then((module) => ({ default: module.ApplicationConfigurePage })));
const EngineModelPage = lazy(() => import("../engine/EngineModelPage").then((module) => ({ default: module.EngineModelPage })));
const AccountabilityDemoPage = lazy(() => import("../engine/AccountabilityDemoPage").then((module) => ({ default: module.AccountabilityDemoPage })));
const FinanceOverviewPage = lazy(() => import("../finance/FinanceOverviewPage").then((module) => ({ default: module.FinanceOverviewPage })));
const FinanceInvoiceListPage = lazy(() => import("../finance/FinanceInvoiceListPage").then((module) => ({ default: module.FinanceInvoiceListPage })));
const FinanceInvoiceDetailPage = lazy(() => import("../finance/FinanceInvoiceDetailPage").then((module) => ({ default: module.FinanceInvoiceDetailPage })));
const FinanceInvoiceCompositionPage = lazy(() => import("../finance/FinanceInvoiceCompositionPage").then((module) => ({ default: module.FinanceInvoiceCompositionPage })));
const FinanceTransactionsPage = lazy(() => import("../finance/FinanceTransactionsPage").then((module) => ({ default: module.FinanceTransactionsPage })));
const FinanceReportsPage = lazy(() => import("../finance/FinanceReportsPage").then((module) => ({ default: module.FinanceReportsPage })));
const FinanceUnavailablePage = lazy(() => import("../finance/FinanceUnavailablePage").then((module) => ({ default: module.FinanceUnavailablePage })));
const PendingFeaturePage = lazy(() => import("../pages/PendingFeaturePage").then((module) => ({ default: module.PendingFeaturePage })));
const SettingsCenterPage = lazy(() => import("../settings/SettingsCenterPage").then((module) => ({ default: module.SettingsCenterPage })));
const AdministrationEngineProvider = lazy(() => import("../administration/AdministrationEngineProvider").then((module) => ({ default: module.AdministrationEngineProvider })));
const AdministrationPage = lazy(() => import("../administration/AdministrationPage").then((module) => ({ default: module.AdministrationPage })));
const PermissionMatrixPage = lazy(() => import("../administration/PermissionMatrixPage").then((module) => ({ default: module.PermissionMatrixPage })));
const SecurityPage = lazy(() => import("../administration/SecurityPage").then((module) => ({ default: module.SecurityPage })));

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { status } = useAuthSession();
  if (status === "loading") {
    return <div className="route-loading" aria-label="Restoring session"><Skeleton className="route-loading__title" /><Skeleton className="route-loading__body" /></div>;
  }
  if (status === "expired") return <Navigate to="/auth/session-expired" replace />;
  if (status !== "authenticated") return <Navigate to="/auth/sign-in" replace />;
  return children;
}

function AdminRoute({ children }: { children: ReactNode }) {
  const providers = useProviders();
  const { status } = useAuthSession();
  const { data: user, isPending } = useQuery({
    queryKey: ["current-user"],
    queryFn: () => providers.users.getCurrentUser(),
    enabled: status === "authenticated",
  });
  if (status === "loading" || (status === "authenticated" && isPending)) {
    return <div className="route-loading" aria-label="Checking administration access"><Skeleton className="route-loading__title" /><Skeleton className="route-loading__body" /></div>;
  }
  if (status !== "authenticated") return <Navigate to="/auth/sign-in" replace />;
  if (user?.role !== ADMIN_ROLES.admin) return <Navigate to="/not-found" replace />;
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
              <Route path="/dev/spectrum-v2" element={<ProtectedRoute><SpectrumV2Page /></ProtectedRoute>} />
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
                <Route path="dev/accountability" element={<AccountabilityDemoPage />} />
                <Route path="contacts" element={<ContactsPage />} />
                <Route path="contacts/new" element={<ContactFormPage />} />
                <Route path="contacts/:contactId/edit" element={<ContactFormPage />} />
                <Route path="data/:modelId/new" element={<EngineModelPage create />} />
                <Route path="data/:modelId/:recordId" element={<EngineModelPage />} />
                <Route path="data/:modelId" element={<EngineModelPage />} />
                <Route path="apps" element={<ApplicationCenterPage />} />
                <Route path="apps/launcher" element={<AppsLauncherPage />} />
                <Route path="apps/:applicationId" element={<ApplicationDetailPage />} />
                <Route path="apps/:applicationId/configure" element={<ApplicationConfigurePage />} />
                <Route path="finance" element={<FinanceOverviewPage />} />
                <Route path="finance/invoices" element={<FinanceInvoiceListPage />} />
                <Route path="finance/invoices/new" element={<FinanceInvoiceCompositionPage />} />
                <Route path="finance/invoices/:recordId" element={<FinanceInvoiceDetailPage />} />
                <Route path="finance/bills" element={<FinanceUnavailablePage kind="bills" />} />
                <Route path="finance/payments" element={<FinanceUnavailablePage kind="payments" />} />
                <Route path="finance/transactions" element={<FinanceTransactionsPage />} />
                <Route path="finance/reports" element={<FinanceReportsPage />} />
                <Route path="pending/invoices" element={<Navigate to="/finance/invoices" replace />} />
                <Route path="pending/bills" element={<Navigate to="/finance/bills" replace />} />
                <Route path="pending/reports" element={<Navigate to="/finance/reports" replace />} />
                <Route path="admin" element={<AdminRoute><AdministrationEngineProvider><Outlet /></AdministrationEngineProvider></AdminRoute>}>
                  <Route index element={<Navigate to="/admin/users" replace />} />
                  <Route path="permissions" element={<PermissionMatrixPage />} />
                  <Route path="security" element={<SecurityPage />} />
                  <Route path="security/sessions" element={<AdministrationPage section="sessions" />} />
                  <Route path="security/sessions/:recordId" element={<AdministrationPage section="sessions" />} />
                  <Route path=":section" element={<AdministrationPage />} />
                  <Route path=":section/new" element={<AdministrationPage />} />
                  <Route path=":section/:recordId" element={<AdministrationPage />} />
                </Route>
                <Route path="settings" element={<SettingsCenterPage />} />
                <Route path="settings/:categoryId" element={<SettingsCenterPage />} />
                <Route path="work/*" element={<SpecializedRouteFromLocation />} />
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
