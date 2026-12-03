import { Link } from "react-router-dom";
import {
  ActionBar,
  ContentPanel,
  FieldRow,
  PageHeader,
  SectionHeader,
} from "../../components/ui/Layout";
import { Badge } from "../../components/ui/Primitives";
import type { SpecializedPageProps } from "../contracts";
import { specializedRegistry } from "../registry";
import "../../spectrum/layout.css";

/**
 * Documented fallback for a registered specialized interface whose layout type
 * has no renderer in this build. Nothing is discarded: the metadata stays
 * visible and the definition keeps its route.
 */
export function UnsupportedInterfacePage({ definition }: SpecializedPageProps) {
  return (
    <div className="page v2-layout__page">
      <PageHeader
        eyebrow={`${definition.group} · specialized interface`}
        title={definition.label}
        description="This interface is registered in metadata, but the current client build has no renderer for its layout type yet."
        meta={<Badge tone="warning">Renderer pending</Badge>}
      />

      <ContentPanel
        title="Preserved metadata"
        description="The definition is intact, so adding a renderer later requires no metadata change."
        actions={<Badge tone="neutral">{definition.layoutType}</Badge>}
      >
        <dl className="v2-field-list">
          <FieldRow label="Interface id" value={definition.id} />
          <FieldRow label="Layout type" value={definition.layoutType} />
          <FieldRow label="Application" value={definition.applicationId} />
          <FieldRow label="Route" value={definition.route} />
          <FieldRow label="Loading behaviour" value={definition.loadingBehavior} />
          <FieldRow label="Fallback" value={definition.fallback} />
        </dl>
        <div className="v2-layout__stack">
          <SectionHeader level={3} title="Declared actions" />
          <ActionBar align="start" label="Declared actions">
            {definition.actions.map((action) => <Badge key={action} tone="neutral">{action}</Badge>)}
          </ActionBar>
        </div>
        <div className="v2-layout__stack">
          <SectionHeader level={3} title="Data requirements" />
          <ActionBar align="start" label="Data requirements">
            {definition.dataRequirements.map((requirement) => <Badge key={requirement} tone="iris">{requirement}</Badge>)}
          </ActionBar>
        </div>
        <div className="v2-layout__stack">
          <SectionHeader level={3} title="Device layouts" />
          <ActionBar align="start" label="Device layouts">
            {definition.deviceLayouts.map((device) => <Badge key={device} tone="sky">{device}</Badge>)}
          </ActionBar>
        </div>
      </ContentPanel>

      <ContentPanel
        title="Renderer contract"
        description="A specialized workspace needs a registered renderer for its layout type. Interface metadata is never rewritten to fit a renderer."
      >
        <p className="v2-hint">
          This build registers the layout renderers below. A new interface can reuse any of them by declaring the same
          layout type, or ship with its own registered renderer. Standard list, form, board, calendar, graph and pivot
          views generated from the same metadata remain available while a specialized layout is pending.
        </p>
        <ActionBar align="start" label="Registered layout renderers">
          {specializedRegistry.listLayouts().map((layout) => <Badge key={layout} tone="neutral">{layout}</Badge>)}
        </ActionBar>
        <p className="v2-hint">
          Recognized but unrendered layout: <strong>{definition.layoutType}</strong>. Actions, data requirements and
          device layouts stay preserved above so no capability is lost or invented.
        </p>
        <ActionBar>
          <Link className="button button--secondary" to={`/apps/${definition.applicationId}/configure`}>Configure application</Link>
          <Link className="button button--ghost" to="/apps">Application Center</Link>
        </ActionBar>
      </ContentPanel>
    </div>
  );
}
