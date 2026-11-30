import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

interface SettingsDraftContextValue {
  dirty: boolean;
  setDirty: (dirty: boolean) => void;
  guard: (action: () => void) => void;
}

const SettingsDraftContext = createContext<SettingsDraftContextValue | null>(null);

const LEAVE_MESSAGE = "You have unsaved settings changes. Leave without saving?";

export function SettingsDraftProvider({ children }: { children: ReactNode }) {
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = LEAVE_MESSAGE;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const guard = useCallback((action: () => void) => {
    if (!dirty || window.confirm(LEAVE_MESSAGE)) {
      setDirty(false);
      action();
    }
  }, [dirty]);

  const value = useMemo(() => ({ dirty, setDirty, guard }), [dirty, guard]);
  return <SettingsDraftContext.Provider value={value}>{children}</SettingsDraftContext.Provider>;
}

const inactiveDraft: SettingsDraftContextValue = {
  dirty: false,
  setDirty: () => undefined,
  guard: (action) => action(),
};

export function useSettingsDraft(): SettingsDraftContextValue {
  return useContext(SettingsDraftContext) ?? inactiveDraft;
}
