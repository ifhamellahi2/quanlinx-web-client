import type { KeyboardEvent } from "react";
import type { PermissionMetadata, ViewDefinition } from "../contracts";
import { viewRegistry } from "../registries";

export function ViewSwitcher({
  views,
  permissions,
  activeViewId,
  onSelect,
}: {
  views: ViewDefinition[];
  permissions: PermissionMetadata;
  activeViewId: string;
  onSelect: (view: ViewDefinition) => void;
}) {
  const allowed = views.filter((view) => !view.permission || permissions[view.permission] === true);
  const available = allowed.filter((view) => viewRegistry.resolve(view.type).supported);
  const unsupported = allowed.filter((view) => !viewRegistry.resolve(view.type).supported);

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const currentIndex = available.findIndex((view) => view.id === activeViewId);
    const delta = event.key === "ArrowRight" ? 1 : -1;
    const next = available[(currentIndex + delta + available.length) % available.length];
    if (!next) return;
    onSelect(next);
    document.getElementById(`view-tab-${next.id}`)?.focus();
  }

  return (
    <div className="engine-view-switcher">
      <div role="tablist" aria-label="Available views">
        {available.map((view) => (
          <button
            type="button"
            role="tab"
            key={view.id}
            id={`view-tab-${view.id}`}
            aria-selected={view.id === activeViewId}
            aria-controls="engine-view-content"
            tabIndex={view.id === activeViewId ? 0 : -1}
            onClick={() => onSelect(view)}
            onKeyDown={handleKeyDown}
          >{view.label}</button>
        ))}
      </div>
      {unsupported.length > 0 && <span role="status">Unavailable view metadata: {unsupported.map((view) => view.label).join(", ")}.</span>}
    </div>
  );
}
