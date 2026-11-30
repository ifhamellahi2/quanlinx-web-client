import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useProviders } from "../../app/AppProviders";
import { useAuthSession } from "../auth/AuthSessionProvider";
import { getAdministrationSnapshot } from "../../administration/state";
import type { Company, WorkspaceConfiguration } from "../../types/domain";

interface WorkspaceContextValue {
  companyId: string;
  activeCompany: Company | undefined;
  configuration: WorkspaceConfiguration | undefined;
  companies: Company[];
  configurations: WorkspaceConfiguration[];
  allowedCompanyIds: string[];
  setCompanyId: (companyId: string) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const providers = useProviders();
  const queryClient = useQueryClient();
  const { session } = useAuthSession();
  const [companyId, setActiveCompanyId] = useState(session?.companyId ?? "company-1");
  const { data: user } = useQuery({ queryKey: ["current-user"], queryFn: () => providers.users.getCurrentUser() });
  const { data: companies = [] } = useQuery({
    queryKey: ["companies"],
    queryFn: () => providers.companies.listCompanies(),
  });
  const { data: configurations = [] } = useQuery({
    queryKey: ["workspace-configurations"],
    queryFn: () => providers.workspaceConfigurations.listConfigurations(),
  });
  const allowedCompanyIds = useMemo(() => {
    const adminUser = getAdministrationSnapshot().users.find((item) => item.id === (user?.id ?? session?.userId));
    return adminUser?.companyIds ?? companies.map((company) => company.id);
  }, [user?.id, session?.userId, companies]);

  function setCompanyId(next: string) {
    if (!allowedCompanyIds.includes(next)) return;
    setActiveCompanyId(next);
    void queryClient.invalidateQueries({ queryKey: ["navigation"] });
    void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    void queryClient.invalidateQueries({ queryKey: ["global-search"] });
  }

  const value = useMemo<WorkspaceContextValue>(() => ({
    companyId,
    activeCompany: companies.find((company) => company.id === companyId),
    configuration: configurations.find((item) => item.companyId === companyId),
    companies,
    configurations,
    allowedCompanyIds,
    setCompanyId,
  }), [companyId, companies, configurations, allowedCompanyIds]);

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) throw new Error("useWorkspace must be used within WorkspaceProvider.");
  return context;
}
