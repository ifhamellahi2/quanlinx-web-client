import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useProviders } from "../../app/AppProviders";
import { useAuthSession } from "../auth/AuthSessionProvider";
import type { Company, WorkspaceConfiguration } from "../../types/domain";

interface WorkspaceContextValue {
  companyId: string;
  activeCompany: Company | undefined;
  configuration: WorkspaceConfiguration | undefined;
  companies: Company[];
  configurations: WorkspaceConfiguration[];
  setCompanyId: (companyId: string) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const providers = useProviders();
  const { session } = useAuthSession();
  const [companyId, setCompanyId] = useState(session?.companyId ?? "company-1");
  const { data: companies = [] } = useQuery({
    queryKey: ["companies"],
    queryFn: () => providers.companies.listCompanies(),
  });
  const { data: configurations = [] } = useQuery({
    queryKey: ["workspace-configurations"],
    queryFn: () => providers.workspaceConfigurations.listConfigurations(),
  });
  const value = useMemo<WorkspaceContextValue>(() => ({
    companyId,
    activeCompany: companies.find((company) => company.id === companyId),
    configuration: configurations.find((item) => item.companyId === companyId),
    companies,
    configurations,
    setCompanyId,
  }), [companyId, companies, configurations]);

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) throw new Error("useWorkspace must be used within WorkspaceProvider.");
  return context;
}
