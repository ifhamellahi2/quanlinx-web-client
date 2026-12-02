import { useQuery } from "@tanstack/react-query";
import { useProviders } from "../app/AppProviders";
import { useEngineProvider } from "../engine/EngineProvider";
import { useWorkspace } from "../features/workspace/WorkspaceProvider";

export function useFinanceInvoices() {
  const providers = useProviders();
  const engine = useEngineProvider();
  const { companyId } = useWorkspace();
  const { data: user } = useQuery({ queryKey: ["current-user"], queryFn: () => providers.users.getCurrentUser() });
  return useQuery({
    queryKey: ["finance", "invoices", companyId, user?.role],
    queryFn: () => engine.list("account.move", { page: 1, pageSize: 100, companyId, role: user?.role }),
    enabled: Boolean(user),
  });
}

export function useFinanceDashboard() {
  const providers = useProviders();
  const { companyId } = useWorkspace();
  return useQuery({
    queryKey: ["finance", "dashboard", companyId, "month"],
    queryFn: () => providers.dashboard.getDashboard(companyId, "month"),
  });
}
