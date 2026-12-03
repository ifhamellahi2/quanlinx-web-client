import type { ReactNode } from "react";
import { PageHeader } from "../../components/ui/Layout";
import type { SpecializedInterfaceDefinition } from "../contracts";

/**
 * Shared frame for registered specialized workspaces. It keeps the Spectrum V2
 * header contract and states the simulation boundary once, without a page-wide
 * warning banner.
 */
export function SpecializedWorkspace({
  definition,
  description,
  meta,
  actions,
  children,
}: {
  definition: SpecializedInterfaceDefinition;
  description?: string;
  meta?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="page v2-layout__page specialized-workspace">
      <PageHeader
        eyebrow={`${definition.group} · specialized interface`}
        title={definition.label}
        description={description ?? definition.description}
        meta={meta}
        actions={actions}
      />
      <p className="specialized-note">
        <span className="specialized-note__dot" aria-hidden="true" />
        Simulated workspace · browser-local data · no external service is connected
      </p>
      {children}
    </div>
  );
}

export interface CatalogItem {
  id: string;
  title: string;
  subtitle: string;
  value?: string;
  meta?: string;
  disabled?: boolean;
}

/** Catalog/list buttons shared by POS and scan workspaces. */
export function CatalogGrid({
  label,
  items,
  onSelect,
}: {
  label: string;
  items: CatalogItem[];
  onSelect: (id: string) => void;
}) {
  return (
    <div className="specialized-product-list" role="group" aria-label={label}>
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className="specialized-product"
          onClick={() => onSelect(item.id)}
          disabled={item.disabled}
        >
          <span className="specialized-cell-stack">
            <strong>{item.title}</strong>
            <small>{item.subtitle}</small>
          </span>
          {(item.value || item.meta) && (
            <span className="specialized-cell-stack specialized-product__value">
              {item.value && <strong>{item.value}</strong>}
              {item.meta && <small>{item.meta}</small>}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

export function Metric({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="specialized-metric">
      <span>{label}</span>
      <strong>{value}</strong>
      {hint && <span>{hint}</span>}
    </div>
  );
}

export function ProgressTrack({ value, label }: { value: number; label: string }) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      className="specialized-progress"
      role="progressbar"
      aria-label={label}
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <span style={{ width: `${clamped}%` }} />
    </div>
  );
}
