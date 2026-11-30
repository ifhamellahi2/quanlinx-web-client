import { useParams } from "react-router-dom";
import { SettingsCenterPage } from "../settings/SettingsCenterPage";

/** Preserves the Phase 06 route while using the shared, metadata-driven Settings Center. */
export function ApplicationConfigurePage() {
  const { applicationId = "" } = useParams();
  return <SettingsCenterPage applicationId={applicationId} />;
}
