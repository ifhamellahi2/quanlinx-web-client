import { useEffect, useState } from "react";
import type { ComponentType } from "react";
import { Link, useLocation } from "react-router-dom";
import { AlertState, Skeleton } from "../components/ui/Primitives";
import { ActionBar, PageHeader } from "../components/ui/Layout";
import type { SpecializedInterfaceDefinition, SpecializedPageProps } from "./contracts";
import { specializedRegistry } from "./registry";
import { useSpecializedContext } from "./SpecializedContext";
import { UnsupportedInterfacePage } from "./pages/UnsupportedInterfacePage";
import "./loaders";
import "./specialized.css";

function Gate({ title, message }: { title: string; message: string }) {
  return (
    <div className="page v2-layout__page">
      <PageHeader title={title} description="This specialized interface is not available in the current demonstration configuration." />
      <AlertState title="Interface unavailable" message={message} />
      <ActionBar align="start">
        <Link className="button button--secondary" to="/apps">Open Application Center</Link>
        <Link className="button button--ghost" to="/settings">Review settings</Link>
      </ActionBar>
    </div>
  );
}

function RegisteredRoute({ definition }: { definition: SpecializedInterfaceDefinition }) {
  const [Component, setComponent] = useState<ComponentType<SpecializedPageProps> | null>(null);
  const [loadError, setLoadError] = useState("");
  const { availability, isPending } = useSpecializedContext(definition);

  useEffect(() => {
    if (!availability?.available || !specializedRegistry.hasRenderer(definition)) return;
    let active = true;
    setComponent(null);
    setLoadError("");
    specializedRegistry.loadRenderer(definition)
      .then((module) => { if (active) setComponent(() => module); })
      .catch((error: unknown) => { if (active) setLoadError(error instanceof Error ? error.message : "The interface could not be loaded."); });
    return () => { active = false; };
  }, [definition, availability?.available]);

  if (isPending) {
    return <div className="page v2-layout__page" aria-label="Loading specialized interface"><Skeleton className="route-loading__title" /><Skeleton className="route-loading__body" /></div>;
  }
  if (!availability?.available) {
    return <Gate title={definition.label} message={availability?.reasons.join(" ") ?? "The required application, feature or permission is unavailable."} />;
  }
  if (!specializedRegistry.hasRenderer(definition)) {
    return <UnsupportedInterfacePage definition={definition} />;
  }
  if (loadError) return <Gate title={definition.label} message={loadError} />;
  if (!Component) {
    return <div className="page v2-layout__page" aria-label="Loading workspace"><Skeleton className="route-loading__title" /><Skeleton className="route-loading__body" /></div>;
  }
  return <Component definition={definition} />;
}

export function SpecializedRoute({ definitionId }: { definitionId: string }) {
  const definition = specializedRegistry.resolve(definitionId);
  return definition ? <RegisteredRoute definition={definition} /> : <Gate title="Unknown interface" message="No registry definition matches this route." />;
}

export function SpecializedRouteFromLocation() {
  const { pathname } = useLocation();
  const normalized = pathname.replace(/\/$/, "");
  const definition = specializedRegistry.resolveRoute(normalized);
  return <SpecializedRoute definitionId={definition?.id ?? ""} />;
}
