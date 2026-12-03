import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Badge, EmptyState, TextInput } from "../components/ui/Primitives";
import { PageHeader } from "../components/ui/Layout";
import { Icon } from "../components/ui/Icon";
import { useProviders } from "../app/AppProviders";
import { applicationNavIcons } from "../applications/icons";
import { Home01Icon } from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import type { NavigationApplication, NavigationItem } from "../types/domain";
import { useWorkspace } from "../features/workspace/WorkspaceProvider";
import "../spectrum/layout.css";
import "./apps-launcher.css";

const SYSTEM_APPS = new Set(["app-center", "settings", "administration", "studio"]);

const icons: Record<string, IconSvgElement> = { ...applicationNavIcons };

interface Leaf {
  id: string;
  label: string;
  path: string;
  group?: string;
}

function leavesOf(items: NavigationItem[], group?: string): Leaf[] {
  const leaves: Leaf[] = [];
  for (const item of items) {
    if (!item.enabled) continue;
    if (item.children?.length) leaves.push(...leavesOf(item.children, group ?? item.label));
    else if (item.path) leaves.push({ id: item.id, label: item.label, path: item.path, group });
  }
  return leaves;
}

/** Dynamic launcher: installed/authorized applications and their supported destinations. */
export function AppsLauncherPage() {
  const providers = useProviders();
  const { companyId } = useWorkspace();
  const { data: user } = useQuery({ queryKey: ["current-user"], queryFn: () => providers.users.getCurrentUser() });
  const { data: navigation = [], isPending } = useQuery({
    queryKey: ["navigation", companyId, user?.role],
    queryFn: () => providers.navigation.getForCompany(companyId, user?.role ?? ""),
    enabled: Boolean(user),
  });
  const [query, setQuery] = useState("");
  const [openApp, setOpenApp] = useState<string | null>(null);

  const applications = useMemo(
    () => navigation
      .filter((application) => application.installed && application.enabled && !SYSTEM_APPS.has(application.id))
      .map((application) => ({ application, leaves: leavesOf(application.items) })),
    [navigation],
  );

  const visible = applications.filter(({ application, leaves }) =>
    !query.trim()
    || application.name.toLowerCase().includes(query.toLowerCase())
    || leaves.some((leaf) => leaf.label.toLowerCase().includes(query.toLowerCase())),
  );

  return (
    <div className="page apps-launcher">
      <PageHeader
        title="Apps"
        description="Every installed and authorized application for this workspace, with the destinations it declares."
        meta={<Badge tone="neutral">{applications.length} apps</Badge>}
      />
      <TextInput label="Search apps" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search applications or destinations" />

      {isPending ? (
        <p className="v2-hint">Loading applications…</p>
      ) : visible.length ? (
        <div className="apps-launcher__grid">
          {visible.map(({ application, leaves }: { application: NavigationApplication; leaves: Leaf[] }) => {
            const open = openApp === application.id;
            const icon = icons[application.id] ?? Home01Icon;
            const primary = leaves.find((leaf) => !leaf.path.startsWith("/pending/")) ?? leaves[0];
            return (
              <section className={`apps-launcher__card ${open ? "is-open" : ""}`} key={application.id}>
                <div className="apps-launcher__head">
                  <span className="apps-launcher__mark"><Icon icon={icon} size={20} /></span>
                  <div className="apps-launcher__copy">
                    <strong>{application.name}</strong>
                    <small>{leaves.length} destination{leaves.length === 1 ? "" : "s"}</small>
                  </div>
                  {primary && <Link className="apps-launcher__open" to={primary.path}>Open</Link>}
                </div>
                {leaves.length > 0 && (
                  <button type="button" className="apps-launcher__toggle" aria-expanded={open} onClick={() => setOpenApp(open ? null : application.id)}>
                    {open ? "Hide destinations" : "Show destinations"}
                  </button>
                )}
                {open && (
                  <ul className="apps-launcher__leaves">
                    {leaves.map((leaf) => (
                      <li key={`${application.id}-${leaf.id}`}>
                        <Link to={leaf.path}>
                          <span>{leaf.label}</span>
                          {leaf.group && <small>{leaf.group}</small>}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <EmptyState title="No matching applications" description="Try another search term, or install applications from the Application Center." action={<Link className="button button--secondary" to="/apps">Open Application Center</Link>} />
      )}

      <p className="apps-launcher__footer">
        <Link to="/apps">Application Center</Link>
        <span>·</span>
        <span>Installed and authorized applications appear here automatically.</span>
      </p>
    </div>
  );
}
