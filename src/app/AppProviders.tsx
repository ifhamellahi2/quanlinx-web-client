import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import type { QuanLinxProviders } from "../providers/contracts";
import { mockProvider } from "../providers/mock/mock-provider";
import { mockEngineProvider } from "../engine/mock-provider";
import { addModelNavigation } from "../engine/navigation";

const ProvidersContext = createContext<QuanLinxProviders | null>(null);

const providersWithEngineNavigation: QuanLinxProviders = {
  ...mockProvider,
  navigation: {
    async getForCompany(companyId, role) {
      const current = await mockProvider.navigation.getForCompany(companyId, role);
      return addModelNavigation(current, mockEngineProvider, companyId, role);
    },
  },
};

export function useProviders() {
  const providers = useContext(ProvidersContext);
  if (!providers) throw new Error("useProviders must be used within AppProviders.");
  return providers;
}

interface ToastMessage {
  id: number;
  title: string;
  description?: string;
}

interface ToastContextValue {
  showToast: (title: string, description?: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used within AppProviders.");
  return context;
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1 },
  },
});

export { queryClient };

export function AppProviders({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastContext = useMemo<ToastContextValue>(() => ({
    showToast(title, description) {
      const id = Date.now() + Math.random();
      setToasts((current) => [...current, { id, title, description }]);
      window.setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), 3600);
    },
  }), []);

  return (
    <QueryClientProvider client={queryClient}>
      <ProvidersContext.Provider value={providersWithEngineNavigation}>
        <ToastContext.Provider value={toastContext}>
          {children}
          <div className="toast-region" aria-live="polite" aria-atomic="false">
            {toasts.map((toast) => (
              <div className="toast" key={toast.id} role="status">
                <strong>{toast.title}</strong>
                {toast.description && <span>{toast.description}</span>}
              </div>
            ))}
          </div>
        </ToastContext.Provider>
      </ProvidersContext.Provider>
    </QueryClientProvider>
  );
}
