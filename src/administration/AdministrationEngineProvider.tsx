import { useMemo, type ReactNode } from "react";
import { useProviders } from "../app/AppProviders";
import { EngineProvider } from "../engine/EngineProvider";
import { createAdministrationEngineProvider } from "./engine";

/** Scopes Universal View Engine screens to the administration metadata provider. */
export function AdministrationEngineProvider({ children }: { children: ReactNode }) {
  const providers = useProviders();
  const engine = useMemo(() => createAdministrationEngineProvider(providers.administration), [providers.administration]);
  return <EngineProvider provider={engine}>{children}</EngineProvider>;
}
