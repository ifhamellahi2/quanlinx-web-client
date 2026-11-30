import { createContext, useContext, type ReactNode } from "react";
import type { EngineDataProvider } from "./contracts";
import { mockEngineProvider } from "./mock-provider";

const EngineContext = createContext<EngineDataProvider>(mockEngineProvider);

export function EngineProvider({ children, provider = mockEngineProvider }: { children: ReactNode; provider?: EngineDataProvider }) {
  return <EngineContext.Provider value={provider}>{children}</EngineContext.Provider>;
}

export function useEngineProvider() {
  return useContext(EngineContext);
}
