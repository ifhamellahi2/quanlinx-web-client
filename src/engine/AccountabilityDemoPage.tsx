import { Badge } from "../components/ui/Primitives";
import { PageHeader } from "../components/ui/Layout";
import { UniversalListView } from "./views/UniversalListView";
import { accountabilityModel, accountabilityProvider, accountabilityView } from "./fixtures/accountability";
import "../spectrum/layout.css";

/**
 * Isolated dev-only demonstration of optional accountability columns in the
 * universal list. The fixture supplies explicit values; no real model is
 * modified and nothing here is production record history.
 */
export function AccountabilityDemoPage() {
  return (
    <div className="page v2-layout__page">
      <PageHeader
        title="Accountability columns"
        description="Universal list columns driven by isolated synthetic metadata. Values are supplied by the fixture, not derived from production records."
        meta={<Badge tone="warning">Synthetic fixture</Badge>}
      />
      <UniversalListView
        model={accountabilityModel}
        view={accountabilityView}
        provider={accountabilityProvider}
        onOpen={() => {}}
      />
    </div>
  );
}
