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

      <ContentPanel title="What still works" description="Standard views generated from the same metadata are unaffected.">
        <p className="v2-hint">
          The service records for this application remain available through their generated list, form, board and
          schedule views. Only this specialized workspace is unavailable.
        </p>
        <ActionBar>
          <Link className="button button--secondary" to="/data/field.service.job">Open service jobs</Link>
          <Link className="button button--ghost" to="/apps">Application Center</Link>
        </ActionBar>
      </ContentPanel>
    </div>
  );
}
