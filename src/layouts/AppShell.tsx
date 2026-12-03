import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Dialog from "@radix-ui/react-dialog";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import * as Popover from "@radix-ui/react-popover";
import * as Tooltip from "@radix-ui/react-tooltip";
import {
  ArrowDown01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Building02Icon,
  CheckmarkCircle01Icon,
  CommandIcon,
  Contact01Icon,
  Home01Icon,
  LayoutGridIcon,
  Logout01Icon,
  MoreHorizontalIcon,
  Notification01Icon,
  Search01Icon,
  Settings01Icon,
  Settings02Icon,
  ShieldCheckIcon,
  UserCircleIcon,
  UserIcon,
} from "@hugeicons/core-free-icons";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useProviders } from "../app/AppProviders";
import { Avatar, Badge, Button, IconButton } from "../components/ui/Primitives";
import { Icon } from "../components/ui/Icon";
import type { IconSvgElement } from "@hugeicons/react";
import type { SearchResult } from "../providers/contracts";
import type { NavigationApplication, NavigationItem } from "../types/domain";
import { useWorkspace } from "../features/workspace/WorkspaceProvider";
import { applicationCatalogById } from "../applications/catalog";
import { applicationNavIcons } from "../applications/icons";
import { useSettingsDraft } from "../settings/SettingsDraftContext";
import { ADMIN_ROLES } from "../administration/contracts";
import "../spectrum/v2.css";

const appIcons: Record<string, IconSvgElement> = {
  dashboard: Home01Icon,
  contacts: Contact01Icon,
  "app-center": LayoutGridIcon,
  settings: Settings01Icon,
  ...applicationNavIcons,
};

const EXCLUDED_SIDEBAR_APPS = new Set(["app-center", "settings", "administration", "studio", "discuss"]);

const CANONICAL_ROUTE_OWNER: Record<string, string> = {
  "/": "dashboard",
  "/contacts": "contacts",
  "/pending/invoices": "accounting",
  "/pending/reports": "reporting",
  "/data/product.product": "inventory",
  "/data/hr.employee": "employees",
};

const categoryOrder = ["Applications", "Business records", "Actions", "Settings", "Reports"];
const searchCategoryLabel: Record<string, string> = {
  Applications: "Applications",
  Customers: "Business records",
  Products: "Business records",
  Documents: "Business records",
  Transactions: "Business records",
  Specialized: "Business records",
  Administration: "Settings",
  Actions: "Actions",
  Settings: "Settings",
  Reports: "Reports",
};

const pendingFeatureLabels: Record<string, string> = {
  approvals: "Pending approvals",
  bills: "Vendor bills",
  bom: "Bills of materials",
  invoices: "Invoices",
  inventory: "Inventory overview",
  pos: "Point of Sale sessions",
  production: "Production orders",
  products: "Products",
  purchases: "Purchase orders",
  quotations: "Quotations",
  reports: "Financial reports",
  sales: "Sales orders",
};

const adminSectionLabels: Record<string, string> = {
  users: "Users",
  companies: "Companies",
  invitations: "Invitations",
  roles: "Roles",
  audit: "Audit log",
  permissions: "Permissions",
  security: "Security",
};

function isActivePath(pathname: string, path?: string) {
  return Boolean(path && (pathname === path || (path !== "/" && pathname.startsWith(`${path}/`))));
}

interface NavLeafMatch {
  applicationId: string;
  applicationName: string;
  itemId: string;
  label: string;
  path: string;
  groupIds: string[];
  isEngineDuplicate: boolean;
}

function collectLeafMatches(
  items: NavigationItem[],
  applicationId: string,
  applicationName: string,
  groupIds: string[] = [],
  isEngineBranch = false,
): NavLeafMatch[] {
  const results: NavLeafMatch[] = [];
  for (const item of items) {
    if (!item.enabled) continue;
    const branchEngine = isEngineBranch || item.id.startsWith("engine-");
    if (item.children?.length) {
      results.push(
        ...collectLeafMatches(item.children, applicationId, applicationName, [...groupIds, item.id], branchEngine),
      );
    } else if (item.path) {
      results.push({
        applicationId,
        applicationName,
        itemId: item.id,
        label: item.label,
        path: item.path,
        groupIds,
        isEngineDuplicate: branchEngine,
      });
    }
  }
  return results;
}

export function resolveActiveNavigation(
  pathname: string,
  applications: NavigationApplication[],
  preferredItemId?: string | null,
): NavLeafMatch | undefined {
  const leaves = applications
    .filter((application) => application.enabled)
    .flatMap((application) => collectLeafMatches(application.items, application.id, application.name));

  const matching = leaves.filter((leaf) => isActivePath(pathname, leaf.path));
  if (!matching.length) return undefined;

  const maxLength = Math.max(...matching.map((leaf) => leaf.path.length));
  const longest = matching.filter((leaf) => leaf.path.length === maxLength);

  if (preferredItemId) {
    const preferred = longest.find((leaf) => leaf.itemId === preferredItemId);
    if (preferred) return preferred;
  }

  const ownerId = CANONICAL_ROUTE_OWNER[longest[0].path];
  if (ownerId) {
    const ownerMatches = longest.filter((leaf) => leaf.applicationId === ownerId);
    if (ownerMatches.length) {
      return ownerMatches.find((leaf) => !leaf.isEngineDuplicate) ?? ownerMatches[0];
    }
  }

  return longest.find((leaf) => !leaf.isEngineDuplicate) ?? longest[0];
}

function firstEnabledPath(items: NavigationItem[]): string | undefined {
  for (const item of items) {
    if (!item.enabled) continue;
    if (item.path) return item.path;
    const childPath = item.children ? firstEnabledPath(item.children) : undefined;
    if (childPath) return childPath;
  }
}

function preferredAppPath(items: NavigationItem[]): string | undefined {
  const flat: NavigationItem[] = [];
  const walk = (nodes: NavigationItem[]) => {
    for (const node of nodes) {
      if (!node.enabled) continue;
      if (node.children?.length) walk(node.children);
      else if (node.path) flat.push(node);
    }
  };
  walk(items);
  return flat.find((item) => item.path && !item.path.startsWith("/pending/"))?.path ?? flat[0]?.path;
}

export interface MobilePrimaryItem {
  id: string;
  label: string;
  path: string;
}

const mobilePrimaryLabels: Record<string, string> = {
  dashboard: "Overview",
  sales: "Sales",
  inventory: "Inventory",
  contacts: "Contacts",
  "app-center": "Apps",
};
const mobilePrimaryCandidates = ["dashboard", "sales", "inventory", "contacts"];
const mobilePrimaryPaths: Record<string, string> = {
  dashboard: "/",
  sales: "/data/sale.order",
  inventory: "/data/stock.quant",
  contacts: "/contacts",
};
const mobilePrimaryDefaults: MobilePrimaryItem[] = [
  { id: "dashboard", label: "Overview", path: "/" },
  { id: "contacts", label: "Contacts", path: "/contacts" },
  { id: "app-center", label: "Apps", path: "/apps" },
];

export function resolveMobilePrimaryItems(navigation: NavigationApplication[]): MobilePrimaryItem[] {
  const disabledIds = new Set(
    navigation
      .filter((application) => !application.installed || !application.enabled)
      .map((application) => application.id),
  );
  const available = new Map(
    navigation
      .filter((application) => application.installed && application.enabled)
      .map((application) => [application.id, application] as const),
  );
  const items: MobilePrimaryItem[] = [];
  function add(id: string) {
    if (items.length === 3 || items.some((item) => item.id === id)) return;
    const application = available.get(id);
    if (!application) return;
    const path = mobilePrimaryPaths[id] ?? preferredAppPath(application.items) ?? firstEnabledPath(application.items);
    if (!path) return;
    items.push({ id, label: mobilePrimaryLabels[id] ?? application.name ?? id, path });
  }
  mobilePrimaryCandidates.forEach(add);
  available.forEach((_application, id) => {
    if (!mobilePrimaryCandidates.includes(id)) add(id);
  });
  mobilePrimaryDefaults.forEach((item) => {
    if (
      items.length < 3
      && !disabledIds.has(item.id)
      && !items.some((existing) => existing.id === item.id || existing.path === item.path)
    ) {
      items.push(item);
    }
  });
  return items.slice(0, 3);
}

interface BreadcrumbSegment {
  label: string;
  path?: string;
}

function dedupeBreadcrumbs(segments: BreadcrumbSegment[]): BreadcrumbSegment[] {
  const result: BreadcrumbSegment[] = [];
  for (const segment of segments) {
    const label = segment.label.trim();
    if (!label) continue;
    const prev = result[result.length - 1];
    if (prev && prev.label.toLowerCase() === label.toLowerCase()) continue;
    result.push({ ...segment, label });
  }
  return result;
}

export function buildBreadcrumbs({
  pathname,
  activeMatch,
  sidebarApps,
  settingsCategoryLabels,
}: {
  pathname: string;
  activeMatch?: NavLeafMatch;
  sidebarApps: NavigationApplication[];
  settingsCategoryLabels: Map<string, string>;
}): BreadcrumbSegment[] {
  if (pathname === "/") return [{ label: "Business overview" }];

  if (pathname === "/contacts/new") {
    return dedupeBreadcrumbs([
      { label: "Overview", path: "/" },
      { label: "Contacts", path: "/contacts" },
      { label: "New contact" },
    ]);
  }
  if (pathname.startsWith("/contacts/") && pathname.endsWith("/edit")) {
    return dedupeBreadcrumbs([
      { label: "Overview", path: "/" },
      { label: "Contacts", path: "/contacts" },
      { label: "Edit contact" },
    ]);
  }
  if (pathname === "/contacts") {
    return dedupeBreadcrumbs([
      { label: "Overview", path: "/" },
      { label: "Contacts" },
    ]);
  }

  if (pathname === "/work/discuss") {
    return dedupeBreadcrumbs([
      { label: "Overview", path: "/" },
      { label: "Connect" },
    ]);
  }

  if (pathname === "/apps") {
    return dedupeBreadcrumbs([
      { label: "Overview", path: "/" },
      { label: "Settings", path: "/settings" },
      { label: "Application Center" },
    ]);
  }
  if (pathname.startsWith("/apps/")) {
    const [, , appId, action] = pathname.split("/");
    const appName = (appId ? applicationCatalogById.get(appId)?.name : undefined) ?? appId ?? "Application";
    if (action === "configure") {
      return dedupeBreadcrumbs([
        { label: "Overview", path: "/" },
        { label: "Application Center", path: "/apps" },
        { label: appName, path: `/apps/${appId}` },
        { label: "Configure" },
      ]);
    }
    return dedupeBreadcrumbs([
      { label: "Overview", path: "/" },
      { label: "Application Center", path: "/apps" },
      { label: appName },
    ]);
  }

  if (pathname === "/settings") {
    return dedupeBreadcrumbs([
      { label: "Overview", path: "/" },
      { label: "Settings" },
    ]);
  }
  if (pathname.startsWith("/settings/")) {
    const categoryId = pathname.slice("/settings/".length).split("/")[0];
    const categoryLabel = settingsCategoryLabels.get(categoryId)
      ?? (categoryId.startsWith("application.")
        ? `${applicationCatalogById.get(categoryId.slice("application.".length))?.name ?? categoryId} settings`
        : categoryId);
    return dedupeBreadcrumbs([
      { label: "Overview", path: "/" },
      { label: "Settings", path: "/settings" },
      { label: categoryLabel },
    ]);
  }

  if (pathname.startsWith("/admin")) {
    const parts = pathname.split("/").filter(Boolean);
    const section = parts[1] ?? "users";
    if (section === "security" && parts[2] === "sessions") {
      return dedupeBreadcrumbs([
        { label: "Overview", path: "/" },
        { label: "Administration", path: "/admin/users" },
        { label: "Security", path: "/admin/security" },
        { label: parts[3] ? "Session details" : "Active sessions" },
      ]);
    }
    const sectionLabel = adminSectionLabels[section] ?? "Overview";
    if (parts[2] === "new") {
      return dedupeBreadcrumbs([
        { label: "Overview", path: "/" },
        { label: "Administration", path: "/admin/users" },
        { label: sectionLabel, path: `/admin/${section}` },
        { label: "New" },
      ]);
    }
    if (parts[2]) {
      return dedupeBreadcrumbs([
        { label: "Overview", path: "/" },
        { label: "Administration", path: "/admin/users" },
        { label: sectionLabel, path: `/admin/${section}` },
        { label: "Details" },
      ]);
    }
    return dedupeBreadcrumbs([
      { label: "Overview", path: "/" },
      { label: "Administration", path: "/admin/users" },
      { label: sectionLabel },
    ]);
  }

  if (pathname === "/dev/component-lab") {
    return dedupeBreadcrumbs([
      { label: "Overview", path: "/" },
      { label: "Component Lab" },
    ]);
  }

  if (pathname === "/not-found") {
    return dedupeBreadcrumbs([
      { label: "Overview", path: "/" },
      { label: "Page not found" },
    ]);
  }

  if (activeMatch) {
    const app = sidebarApps.find((entry) => entry.id === activeMatch.applicationId);
    const appPath = app ? preferredAppPath(app.items) ?? firstEnabledPath(app.items) : undefined;
    const isSubRoute = pathname !== activeMatch.path && pathname.startsWith(`${activeMatch.path}/`);
    const segments: BreadcrumbSegment[] = [{ label: "Overview", path: "/" }];
    if (activeMatch.applicationName.toLowerCase() !== activeMatch.label.toLowerCase()) {
      segments.push({ label: activeMatch.applicationName, path: appPath });
    }
    if (isSubRoute) {
      segments.push({ label: activeMatch.label, path: activeMatch.path });
      segments.push({ label: pathname.endsWith("/new") ? "New record" : "Record details" });
    } else {
      segments.push({ label: activeMatch.label });
    }
    return dedupeBreadcrumbs(segments);
  }

  if (pathname.startsWith("/pending/")) {
    const feature = pathname.slice("/pending/".length).split("/")[0];
    return dedupeBreadcrumbs([
      { label: "Overview", path: "/" },
      { label: pendingFeatureLabels[feature] ?? "Application view" },
    ]);
  }

  return dedupeBreadcrumbs([
    { label: "Overview", path: "/" },
    { label: "Page" },
  ]);
}

export function resolveConnectAvailability(navigation: NavigationApplication[]): boolean {
  return navigation.some((application) => application.id === "discuss" && application.installed && application.enabled);
}

function NavigationTree({
  items,
  activeItemId,
  activeGroupIds,
  expandedGroups,
  onToggle,
  onSelectLeaf,
  depth = 0,
  compact = false,
}: {
  items: NavigationItem[];
  activeItemId?: string;
  activeGroupIds: Set<string>;
  expandedGroups: Set<string>;
  onToggle: (id: string) => void;
  onSelectLeaf: (item: NavigationItem) => void;
  depth?: number;
  compact?: boolean;
}) {
  return (
    <div className={`shell-nav__children shell-nav__children--depth-${depth} ${compact ? "shell-nav__children--popover" : ""}`}>
      {items
        .filter((item) => item.enabled)
        .map((item) => {
          const hasChildren = Boolean(item.children?.length);
          const expanded = compact || expandedGroups.has(item.id) || activeGroupIds.has(item.id);
          if (hasChildren) {
            const groupActive = activeGroupIds.has(item.id);
            return (
              <div className={`shell-nav__group ${groupActive ? "is-group-active" : ""}`} key={item.id}>
                {compact ? (
                  <p className="shell-nav__popover-group">{item.label}</p>
                ) : (
                  <button
                    type="button"
                    data-nav-focusable="true"
                    className={`shell-nav__link shell-nav__group-toggle ${groupActive ? "is-group-active" : ""}`}
                    aria-expanded={expanded}
                    onClick={() => onToggle(item.id)}
                  >
                    <span className="shell-nav__label">{item.label}</span>
                    <Icon icon={ArrowDown01Icon} size={14} className={expanded ? "is-rotated" : ""} />
                  </button>
                )}
                {expanded && (
                  <NavigationTree
                    items={item.children ?? []}
                    activeItemId={activeItemId}
                    activeGroupIds={activeGroupIds}
                    expandedGroups={expandedGroups}
                    onToggle={onToggle}
                    onSelectLeaf={onSelectLeaf}
                    depth={depth + 1}
                    compact={compact}
                  />
                )}
              </div>
            );
          }
          const active = activeItemId !== undefined && item.id === activeItemId;
          return (
            <NavLink
              data-nav-focusable={compact ? undefined : "true"}
              className={`shell-nav__link ${active ? "is-active" : ""}`}
              aria-current={active ? "page" : undefined}
              key={item.id}
              to={item.path ?? "/apps"}
              end={item.path === "/"}
              onClick={() => onSelectLeaf(item)}
            >
              <span className="shell-nav__label">{item.label}</span>
            </NavLink>
          );
        })}
    </div>
  );
}

function CollapsedAppPopover({
  application,
  icon,
  groupActive,
  activeItemId,
  activeGroupIds,
  expandedGroups,
  onToggleGroup,
  onSelectLeaf,
}: {
  application: NavigationApplication;
  icon: IconSvgElement;
  groupActive: boolean;
  activeItemId?: string;
  activeGroupIds: Set<string>;
  expandedGroups: Set<string>;
  onToggleGroup: (id: string) => void;
  onSelectLeaf: (item: NavigationItem) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>
          <Popover.Trigger asChild>
            <button
              type="button"
              data-nav-focusable="true"
              className={`shell-nav__link shell-nav__application ${groupActive ? "is-group-active" : ""}`}
              aria-label={application.name}
              aria-expanded={open}
            >
              <Icon icon={icon} size={20} />
            </button>
          </Popover.Trigger>
        </Tooltip.Trigger>
        {!open && (
          <Tooltip.Portal>
            <Tooltip.Content className="spectrum-v2-tooltip" side="right" sideOffset={8}>
              {application.name}
            </Tooltip.Content>
          </Tooltip.Portal>
        )}
      </Tooltip.Root>
      <Popover.Portal>
        <Popover.Content className="spectrum-v2-nav-popover" side="right" align="start" sideOffset={8} collisionPadding={12}>
          <div className="spectrum-v2-nav-popover__header">
            <strong>{application.name}</strong>
          </div>
          <NavigationTree
            items={application.items}
            activeItemId={activeItemId}
            activeGroupIds={activeGroupIds}
            expandedGroups={expandedGroups}
            onToggle={onToggleGroup}
            onSelectLeaf={(item) => {
              setOpen(false);
              onSelectLeaf(item);
            }}
            compact
          />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function SearchPalette({
  open,
  onOpenChange,
  companyId,
  role,
  onNavigate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  companyId: string;
  role: string;
  onNavigate: (path: string) => void;
}) {
  const providers = useProviders();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const resultRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const trimmed = query.trim();
  const { data: results = [], isPending } = useQuery({
    queryKey: ["global-search", companyId, role, trimmed],
    queryFn: () => providers.search.search(trimmed, companyId, role),
    enabled: open && trimmed.length > 0,
  });

  const groupedResults = useMemo(() => {
    const buckets = new Map<string, SearchResult[]>();
    for (const result of results) {
      const isReport = result.path === "/pending/reports" || result.id === "reporting" || result.id.startsWith("reporting-");
      const label = isReport ? "Reports" : (searchCategoryLabel[result.category] ?? "Business records");
      const bucket = buckets.get(label) ?? [];
      bucket.push(result);
      buckets.set(label, bucket);
    }
    return categoryOrder
      .map((category) => ({ category, results: buckets.get(category) ?? [] }))
      .filter((group) => group.results.length);
  }, [results]);

  const flatResults = useMemo(() => groupedResults.flatMap((group) => group.results), [groupedResults]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [trimmed]);

  useEffect(() => {
    const activeNode = resultRefs.current[activeIndex];
    if (activeNode && typeof activeNode.scrollIntoView === "function") {
      activeNode.scrollIntoView({ block: "nearest" });
    }
  }, [activeIndex, flatResults.length]);

  function choose(result: SearchResult) {
    onNavigate(result.path);
    onOpenChange(false);
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (!flatResults.length) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % flatResults.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => (index - 1 + flatResults.length) % flatResults.length);
    } else if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(flatResults.length - 1);
    } else if (event.key === "Enter" && flatResults[activeIndex]) {
      event.preventDefault();
      choose(flatResults[activeIndex]);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="command-overlay spectrum-v2-overlay" />
        <Dialog.Content className="command-palette spectrum-v2-command" aria-describedby="command-description">
          <Dialog.Title className="sr-only">Search the workspace</Dialog.Title>
          <p id="command-description" className="sr-only">
            Search applications, business records, actions, settings, and reports.
          </p>
          <div className="command-search">
            <Icon icon={Search01Icon} size={18} />
            <input
              autoFocus
              aria-label="Search applications, records, actions and settings"
              aria-controls="command-results"
              aria-activedescendant={flatResults[activeIndex] ? `search-result-${flatResults[activeIndex].id}` : undefined}
              role="combobox"
              aria-expanded={flatResults.length > 0}
              aria-autocomplete="list"
              placeholder="Search applications, records, actions, settings..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={handleKeyDown}
            />
            <kbd>Esc</kbd>
          </div>
          <div className="command-results" id="command-results" role="listbox" aria-label="Search results">
            {!trimmed && (
              <div className="command-empty">
                <p>Type to search applications, business records, actions, settings, and reports.</p>
                <p className="command-empty__hint">Use Arrow keys to move, Enter to open, and Esc to close.</p>
              </div>
            )}
            {isPending && trimmed && <p className="command-empty">Searching workspace…</p>}
            {!isPending && trimmed && flatResults.length === 0 && (
              <p className="command-empty">No results for “{query}”. Try an application, contact, setting, or action.</p>
            )}
            {groupedResults.map((group) => (
              <section className="command-group" key={group.category}>
                <h3>{group.category}</h3>
                {group.results.map((result) => {
                  const index = flatResults.findIndex((item) => item.id === result.id);
                  return (
                    <button
                      ref={(node) => { resultRefs.current[index] = node; }}
                      type="button"
                      role="option"
                      aria-selected={index === activeIndex}
                      id={`search-result-${result.id}`}
                      className={`command-result ${index === activeIndex ? "is-active" : ""}`}
                      key={result.id}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => choose(result)}
                    >
                      <span>
                        <strong>{result.title}</strong>
                        <small>{result.detail}</small>
                      </span>
                      <Icon icon={ArrowRight01Icon} size={14} />
                    </button>
                  );
                })}
              </section>
            ))}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function ApplicationNav({
  applications,
  collapsed,
  activeItemId,
  activeApplicationId,
  activeGroupIds,
  onSelectLeaf,
}: {
  applications: NavigationApplication[];
  collapsed: boolean;
  activeItemId?: string;
  activeApplicationId?: string;
  activeGroupIds: Set<string>;
  onSelectLeaf: (item: NavigationItem) => void;
}) {
  const [expandedApps, setExpandedApps] = useState<Set<string>>(new Set());
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  const navRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (activeApplicationId) {
      setExpandedApps((current) => (current.has(activeApplicationId) ? current : new Set(current).add(activeApplicationId)));
    }
    if (activeGroupIds.size) {
      setExpandedGroups((current) => {
        let changed = false;
        const next = new Set(current);
        activeGroupIds.forEach((id) => {
          if (!next.has(id)) {
            next.add(id);
            changed = true;
          }
        });
        return changed ? next : current;
      });
    }
  }, [activeApplicationId, activeGroupIds]);

  function toggle(setter: (value: Set<string>) => void, current: Set<string>, id: string) {
    const next = new Set(current);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setter(next);
  }

  function handleNavKeyDown(event: ReactKeyboardEvent<HTMLElement>) {
    const nav = navRef.current;
    if (!nav) return;
    const focusables = Array.from(nav.querySelectorAll<HTMLElement>('[data-nav-focusable="true"]'));
    const activeElement = document.activeElement as HTMLElement | null;
    const index = activeElement ? focusables.indexOf(activeElement) : -1;
    if (!activeElement || index < 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      focusables[Math.min(index + 1, focusables.length - 1)]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      focusables[Math.max(index - 1, 0)]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      focusables[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      focusables[focusables.length - 1]?.focus();
    } else if (!collapsed && event.key === "ArrowRight" && activeElement.getAttribute("aria-expanded") === "false") {
      event.preventDefault();
      activeElement.click();
    } else if (!collapsed && event.key === "ArrowLeft") {
      if (activeElement.getAttribute("aria-expanded") === "true") {
        event.preventDefault();
        activeElement.click();
      } else {
        const parentGroup = activeElement.closest(".shell-nav__group, .shell-nav__application-group");
        const parentToggle = parentGroup?.querySelector<HTMLElement>(':scope > button[aria-expanded]');
        if (parentToggle && parentToggle !== activeElement) {
          event.preventDefault();
          parentToggle.focus();
        }
      }
    }
  }

  return (
    <nav ref={navRef} className="shell-nav" aria-label="Main navigation" onKeyDown={handleNavKeyDown}>
      {!collapsed && <p className="shell-nav__section">Workspace</p>}
      {applications
        .filter((application) => application.enabled)
        .map((application) => {
          const icon = appIcons[application.id] ?? Home01Icon;
          const hasSingleLeaf = application.items.length === 1 && !application.items[0].children?.length && Boolean(application.items[0].path);
          const expanded = expandedApps.has(application.id) || activeApplicationId === application.id;

          if (hasSingleLeaf) {
            const item = application.items[0];
            const active = activeItemId !== undefined && item.id === activeItemId;
            const link = (
              <NavLink
                data-nav-focusable="true"
                className={`shell-nav__link shell-nav__application ${active ? "is-active" : ""}`}
                aria-current={active ? "page" : undefined}
                to={item.path ?? "/"}
                end={item.path === "/"}
                aria-label={collapsed ? application.name : undefined}
                key={application.id}
                onClick={() => onSelectLeaf(item)}
              >
                <Icon icon={icon} size={20} />
                {!collapsed && <span className="shell-nav__label">{application.name}</span>}
              </NavLink>
            );

            if (!collapsed) return link;
            return (
              <Tooltip.Root key={application.id}>
                <Tooltip.Trigger asChild>{link}</Tooltip.Trigger>
                <Tooltip.Portal>
                  <Tooltip.Content className="spectrum-v2-tooltip" side="right" sideOffset={8}>
                    {application.name}
                  </Tooltip.Content>
                </Tooltip.Portal>
              </Tooltip.Root>
            );
          }

          const groupActive = activeApplicationId === application.id;
          if (collapsed) {
            return (
              <CollapsedAppPopover
                key={application.id}
                application={application}
                icon={icon}
                groupActive={groupActive}
                activeItemId={activeItemId}
                activeGroupIds={activeGroupIds}
                expandedGroups={expandedGroups}
                onToggleGroup={(id) => toggle(setExpandedGroups, expandedGroups, id)}
                onSelectLeaf={onSelectLeaf}
              />
            );
          }

          return (
            <div className={`shell-nav__application-group ${groupActive ? "is-group-active" : ""}`} key={application.id}>
              <button
                type="button"
                data-nav-focusable="true"
                className={`shell-nav__link shell-nav__application ${groupActive ? "is-group-active" : ""}`}
                aria-expanded={expanded}
                onClick={() => toggle(setExpandedApps, expandedApps, application.id)}
              >
                <Icon icon={icon} size={20} />
                <span className="shell-nav__label">{application.name}</span>
                <Icon className={`shell-nav__chevron ${expanded ? "is-rotated" : ""}`} icon={ArrowDown01Icon} size={14} />
              </button>
              {expanded && (
                <NavigationTree
                  items={application.items}
                  activeItemId={activeItemId}
                  activeGroupIds={activeGroupIds}
                  expandedGroups={expandedGroups}
                  onToggle={(id) => toggle(setExpandedGroups, expandedGroups, id)}
                  onSelectLeaf={onSelectLeaf}
                />
              )}
            </div>
          );
        })}
    </nav>
  );
}

function ProfileDialog({
  open,
  onOpenChange,
  user,
  activeCompany,
  settings,
  onNavigate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user?: { id: string; name: string; email: string; role: string };
  activeCompany?: { id: string; name: string; location: string; currency: string };
  settings?: { locale: string; timezone: string; dateFormat: string; currency: string };
  onNavigate: (path: string) => void;
}) {
  const providers = useProviders();
  const companyId = activeCompany?.id ?? "company-1";
  const userId = user?.id ?? "user-demo";
  const role = user?.role ?? "";

  const { data: userValues } = useQuery({
    queryKey: ["settings-values", companyId, userId],
    queryFn: () => providers.settingsCenter.getValues({ companyId, userId, role }),
    enabled: open && Boolean(user),
  });
  const { data: capabilities } = useQuery({
    queryKey: ["auth-capabilities"],
    queryFn: () => providers.authentication.getCapabilities(),
    enabled: open,
  });

  const preferredLanguage = String(userValues?.["regional.language"] ?? settings?.locale ?? "en");
  const preferredTimezone = String(userValues?.["regional.timezone"] ?? settings?.timezone ?? "Asia/Karachi");
  const isAdmin = role === ADMIN_ROLES.admin;

  function goTo(path: string) {
    onOpenChange(false);
    onNavigate(path);
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="command-overlay spectrum-v2-overlay" />
        <Dialog.Content className="spectrum-v2-dialog" aria-describedby="profile-dialog-description">
          <div className="spectrum-v2-dialog__header">
            <div className="spectrum-v2-dialog__identity">
              <Avatar name={user?.name ?? "User"} size="lg" />
              <div>
                <Dialog.Title>{user?.name ?? "Workspace user"}</Dialog.Title>
                <p id="profile-dialog-description">{user?.email ?? "No email available"}</p>
              </div>
            </div>
            <Dialog.Close className="spectrum-v2-dialog__close" aria-label="Close profile dialog">
              ×
            </Dialog.Close>
          </div>

          <div className="spectrum-v2-dialog__body">
            <section className="spectrum-v2-profile-section">
              <h3>Personal information</h3>
              <dl className="spectrum-v2-profile-list">
                <div><dt>Full name</dt><dd>{user?.name ?? "—"}</dd></div>
                <div><dt>Email</dt><dd>{user?.email ?? "—"}</dd></div>
                <div><dt>Role</dt><dd>{user?.role ?? "—"}</dd></div>
                <div><dt>Current workspace</dt><dd>{activeCompany?.name ?? "—"}</dd></div>
              </dl>
            </section>

            <section className="spectrum-v2-profile-section">
              <h3>Regional &amp; notification preferences</h3>
              <dl className="spectrum-v2-profile-list">
                <div><dt>Language</dt><dd>{preferredLanguage === "ur" ? "Urdu (ur)" : "English (en)"}</dd></div>
                <div><dt>Time zone</dt><dd>{preferredTimezone}</dd></div>
                <div><dt>Date format</dt><dd>{String(userValues?.["regional.dateFormat"] ?? settings?.dateFormat ?? "dd MMM yyyy")}</dd></div>
                <div><dt>Display currency</dt><dd>{settings?.currency ?? activeCompany?.currency ?? "PKR"}</dd></div>
              </dl>
              <div className="spectrum-v2-profile-actions">
                <Button variant="secondary" type="button" onClick={() => goTo("/settings/personal")}>
                  Personal preferences
                </Button>
                <Button variant="secondary" type="button" onClick={() => goTo("/settings/notifications")}>
                  Notification preferences
                </Button>
              </div>
            </section>

            <section className="spectrum-v2-profile-section">
              <h3>Account security</h3>
              <p className="spectrum-v2-profile-note">
                Supported demonstration capabilities:{" "}
                {capabilities?.twoFactorAuthentication ? "2FA verification, " : ""}
                {capabilities?.recoveryCodes ? "recovery codes, " : ""}
                {capabilities?.passwordRecovery ? "password recovery" : "standard sign-in"}.
              </p>
              <div className="spectrum-v2-profile-actions">
                {isAdmin && (
                  <Button variant="secondary" type="button" onClick={() => goTo("/settings/security")}>
                    <Icon icon={ShieldCheckIcon} size={16} />
                    Security settings
                  </Button>
                )}
                <Button variant="ghost" type="button" onClick={() => goTo("/auth/forgot-password")}>
                  Password recovery
                </Button>
              </div>
            </section>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function AppShell() {
  const providers = useProviders();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const { companyId, activeCompany, companies, configurations, allowedCompanyIds, setCompanyId } = useWorkspace();
  const { dirty, guard } = useSettingsDraft();
  const [searchOpen, setSearchOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [accountView, setAccountView] = useState<"main" | "workspace">("main");
  const [profileOpen, setProfileOpen] = useState(false);
  const [preferredNavItem, setPreferredNavItem] = useState<{ id: string; path: string } | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);

  const { data: user } = useQuery({ queryKey: ["current-user"], queryFn: () => providers.users.getCurrentUser() });
  const { data: settings } = useQuery({ queryKey: ["settings"], queryFn: () => providers.settings.getSettings() });
  const { data: navigation = [] } = useQuery({
    queryKey: ["navigation", companyId, user?.role],
    queryFn: () => providers.navigation.getForCompany(companyId, user?.role ?? ""),
    enabled: Boolean(user),
  });
  const { data: settingsCategories = [] } = useQuery({
    queryKey: ["settings-categories", companyId, user?.role ?? ""],
    queryFn: () => providers.settingsCenter.listCategories({
      companyId,
      userId: user?.id ?? "user-demo",
      role: user?.role ?? "",
    }),
    enabled: Boolean(user),
  });
  const { data: notifications = [] } = useQuery({
    queryKey: ["notifications"],
    queryFn: () => providers.notifications.listNotifications(),
  });

  const unreadCount = notifications.filter((notification) => !notification.read).length;

  const sidebarApps = useMemo(
    () => navigation.filter((application) => application.installed && application.enabled && !EXCLUDED_SIDEBAR_APPS.has(application.id)),
    [navigation],
  );

  const activePreferredId = preferredNavItem && isActivePath(location.pathname, preferredNavItem.path)
    ? preferredNavItem.id
    : null;

  const activeNav = useMemo(
    () => resolveActiveNavigation(location.pathname, sidebarApps, activePreferredId),
    [location.pathname, sidebarApps, activePreferredId],
  );

  const activeGroupIds = useMemo(() => new Set(activeNav?.groupIds ?? []), [activeNav]);

  const settingsCategoryLabels = useMemo(
    () => new Map(settingsCategories.map((category) => [category.id, category.label])),
    [settingsCategories],
  );

  const breadcrumbs = useMemo(
    () => buildBreadcrumbs({
      pathname: location.pathname,
      activeMatch: activeNav,
      sidebarApps,
      settingsCategoryLabels,
    }),
    [location.pathname, activeNav, sidebarApps, settingsCategoryLabels],
  );

  const mobilePrimaryItems = useMemo(() => resolveMobilePrimaryItems(sidebarApps), [sidebarApps]);

  const connectAvailable = useMemo(
    () => resolveConnectAvailability(navigation),
    [navigation],
  );

  const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);

  useEffect(() => {
    function handleShortcut(event: globalThis.KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  useEffect(() => {
    setMobileMoreOpen(false);
    setNotificationsOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (preferredNavItem && !isActivePath(location.pathname, preferredNavItem.path)) {
      setPreferredNavItem(null);
    }
  }, [location.pathname, preferredNavItem]);

  function markRead(notificationId: string) {
    void providers.notifications.markRead(notificationId).then(() => queryClient.invalidateQueries({ queryKey: ["notifications"] }));
  }

  function guardedNavigate(path: string) {
    guard(() => navigate(path));
  }

  function guardedMobileLink(event: ReactMouseEvent<HTMLAnchorElement>, path: string) {
    setMobileMoreOpen(false);
    if (!dirty) return;
    event.preventDefault();
    guard(() => navigate(path));
  }

  function handleSelectLeaf(item: NavigationItem) {
    if (item.path) setPreferredNavItem({ id: item.id, path: item.path });
    setMobileMoreOpen(false);
  }

  const availableWorkspaces = useMemo(
    () => companies.filter((company) => allowedCompanyIds.includes(company.id) || company.id === companyId),
    [companies, allowedCompanyIds, companyId],
  );

  const mobileSecondaryApps = useMemo(() => {
    const primaryIds = new Set(mobilePrimaryItems.map((item) => item.id));
    const primaryPaths = new Set(mobilePrimaryItems.map((item) => item.path));
    return sidebarApps
      .filter((application) => !primaryIds.has(application.id))
      .map((application) => {
        const path = preferredAppPath(application.items) ?? firstEnabledPath(application.items);
        return path && !primaryPaths.has(path) ? { id: application.id, name: application.name, path } : null;
      })
      .filter((entry): entry is { id: string; name: string; path: string } => Boolean(entry));
  }, [sidebarApps, mobilePrimaryItems]);

  return (
    <Tooltip.Provider delayDuration={250}>
      <div className={`app-shell spectrum-v2-shell ${sidebarCollapsed ? "app-shell--collapsed" : ""}`}>
        <a className="sr-only skip-link" href="#main-content">
          Skip to main content
        </a>

        <aside className="sidebar">
          <div className="sidebar__top">
            {!sidebarCollapsed && (
              <Link className="shell-brand" to="/" aria-label="QuanLinx home">
                <span className="shell-brand__name">QuanLinx</span>
              </Link>
            )}
            <Tooltip.Root>
              <Tooltip.Trigger asChild>
                <IconButton
                  className="sidebar-collapse"
                  label={sidebarCollapsed ? "Expand navigation" : "Collapse navigation"}
                  aria-expanded={!sidebarCollapsed}
                  onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
                >
                  <Icon icon={sidebarCollapsed ? ArrowRight01Icon : ArrowLeft01Icon} size={18} />
                </IconButton>
              </Tooltip.Trigger>
              <Tooltip.Portal>
                <Tooltip.Content className="spectrum-v2-tooltip" side="right" sideOffset={8}>
                  {sidebarCollapsed ? "Expand navigation" : "Collapse navigation"}
                </Tooltip.Content>
              </Tooltip.Portal>
            </Tooltip.Root>
          </div>

          <ApplicationNav
            applications={sidebarApps}
            collapsed={sidebarCollapsed}
            activeItemId={activeNav?.itemId}
            activeApplicationId={activeNav?.applicationId}
            activeGroupIds={activeGroupIds}
            onSelectLeaf={handleSelectLeaf}
          />

          <div className="sidebar__utility">
            {connectAvailable && (
              <>
                {!sidebarCollapsed && <p className="shell-nav__section">Communication</p>}
                <NavLink
                  to="/work/discuss"
                  className={({ isActive }) => `shell-nav__link shell-connect ${isActive ? "is-active" : ""}`}
                  aria-label={sidebarCollapsed ? "Connect" : undefined}
                  onClick={() => setMobileMoreOpen(false)}
                >
                  <Icon icon={appIcons.discuss ?? MoreHorizontalIcon} size={20} />
                  {!sidebarCollapsed && <span className="shell-nav__label">Connect</span>}
                </NavLink>
              </>
            )}
            <DropdownMenu.Root
              open={accountMenuOpen}
              onOpenChange={(open) => {
                setAccountMenuOpen(open);
                if (!open) setAccountView("main");
              }}
            >
              <Tooltip.Root>
                <Tooltip.Trigger asChild>
                  <DropdownMenu.Trigger asChild>
                    <button
                      className={`shell-user ${sidebarCollapsed ? "shell-user--collapsed" : ""}`}
                      type="button"
                      aria-label="Open account menu"
                    >
                      {user ? <Avatar name={user.name} size="sm" /> : <span className="avatar avatar--sm" aria-hidden="true" />}
                      {!sidebarCollapsed && (
                        <>
                          <span className="shell-user__copy">
                            <strong>{user?.name ?? "Loading profile"}</strong>
                            <small>{activeCompany?.name ?? "Workspace"}</small>
                          </span>
                          <Icon icon={ArrowDown01Icon} size={14} className="shell-user__caret" />
                        </>
                      )}
                    </button>
                  </DropdownMenu.Trigger>
                </Tooltip.Trigger>
                {sidebarCollapsed && !accountMenuOpen && (
                  <Tooltip.Portal>
                    <Tooltip.Content className="spectrum-v2-tooltip" side="right" sideOffset={8}>
                      {user?.name ?? "Account"}{activeCompany ? ` · ${activeCompany.name}` : ""}
                    </Tooltip.Content>
                  </Tooltip.Portal>
                )}
              </Tooltip.Root>

              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  className="menu-content spectrum-v2-menu menu-content--account"
                  align="start"
                  side={sidebarCollapsed ? "right" : "top"}
                  sideOffset={8}
                  collisionPadding={12}
                >
                  {accountView === "main" ? (
                    <>
                      <DropdownMenu.Label className="menu-content__heading">
                        <span className="menu-account-heading">
                          <strong>{user?.name ?? "Account"}</strong>
                          <small>{activeCompany?.name ?? "Workspace"}</small>
                        </span>
                      </DropdownMenu.Label>
                      <DropdownMenu.Item className="menu-item" onSelect={() => setProfileOpen(true)}>
                        <span className="menu-item__label">
                          <Icon icon={UserIcon} size={18} />
                          <span>My profile</span>
                        </span>
                      </DropdownMenu.Item>
                      <DropdownMenu.Item className="menu-item" onSelect={() => guardedNavigate("/settings/personal")}>
                        <span className="menu-item__label">
                          <Icon icon={UserCircleIcon} size={18} />
                          <span>Personal preferences</span>
                        </span>
                      </DropdownMenu.Item>
                      <DropdownMenu.Item
                        className="menu-item"
                        onSelect={(event) => {
                          event.preventDefault();
                          setAccountView("workspace");
                        }}
                      >
                        <span className="menu-item__label">
                          <Icon icon={Building02Icon} size={18} />
                          <span>Switch workspace</span>
                        </span>
                        <span className="menu-item__trailing">
                          <small>{activeCompany?.name ?? ""}</small>
                          <Icon icon={ArrowRight01Icon} size={14} />
                        </span>
                      </DropdownMenu.Item>
                      <DropdownMenu.Separator className="menu-separator" />
                      <DropdownMenu.Item className="menu-item" onSelect={() => guardedNavigate("/settings")}>
                        <span className="menu-item__label">
                          <Icon icon={Settings01Icon} size={18} />
                          <span>Settings</span>
                        </span>
                      </DropdownMenu.Item>
                      <DropdownMenu.Separator className="menu-separator" />
                      <DropdownMenu.Item className="menu-item menu-item--danger" onSelect={() => guardedNavigate("/auth/sign-out")}>
                        <span className="menu-item__label">
                          <Icon icon={Logout01Icon} size={18} />
                          <span>Sign out</span>
                        </span>
                      </DropdownMenu.Item>
                    </>
                  ) : (
                    <>
                      <DropdownMenu.Item
                        className="menu-item menu-item--back"
                        onSelect={(event) => {
                          event.preventDefault();
                          setAccountView("main");
                        }}
                      >
                        <span className="menu-item__label">
                          <Icon icon={ArrowLeft01Icon} size={15} />
                          <span>Back to account</span>
                        </span>
                      </DropdownMenu.Item>
                      <DropdownMenu.Separator className="menu-separator" />
                      <DropdownMenu.Label className="menu-content__heading">Switch workspace</DropdownMenu.Label>
                      {availableWorkspaces.map((company) => {
                        const configName = configurations.find((item) => item.companyId === company.id)?.businessType;
                        const isCurrent = company.id === activeCompany?.id;
                        return (
                          <DropdownMenu.Item
                            className={`menu-item ${isCurrent ? "is-selected" : ""}`}
                            key={company.id}
                            title={company.name}
                            disabled={!allowedCompanyIds.includes(company.id)}
                            onSelect={() => {
                              guard(() => setCompanyId(company.id));
                              setAccountView("main");
                            }}
                          >
                            <span className="menu-item__workspace">
                              <strong>{company.name}</strong>
                              <small>
                                {configName ? `${configName} · ` : ""}
                                {company.location}
                              </small>
                            </span>
                            {isCurrent && (
                              <span className="menu-item__check">
                                <Icon icon={CheckmarkCircle01Icon} size={15} />
                                <span>Current</span>
                              </span>
                            )}
                          </DropdownMenu.Item>
                        );
                      })}
                    </>
                  )}
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          </div>
        </aside>

        <div className="workspace">
          <header className="topbar">
            <nav className="topbar__crumb" aria-label="Breadcrumb">
              {breadcrumbs.map((segment, index) => {
                const isLast = index === breadcrumbs.length - 1;
                return (
                  <span className="topbar__crumb-item" key={`${segment.label}-${index}`}>
                    {index > 0 && <Icon icon={ArrowRight01Icon} size={14} />}
                    {!isLast && segment.path ? (
                      <Link
                        to={segment.path}
                        onClick={(event) => {
                          if (!dirty) return;
                          event.preventDefault();
                          guardedNavigate(segment.path!);
                        }}
                      >
                        {segment.label}
                      </Link>
                    ) : (
                      <strong aria-current={isLast ? "page" : undefined}>{segment.label}</strong>
                    )}
                  </span>
                );
              })}
            </nav>

            <div className="topbar__actions">
              <button className="command-trigger" type="button" onClick={() => setSearchOpen(true)} aria-label="Search workspace">
                <Icon icon={Search01Icon} size={16} />
                <span>Search...</span>
                <kbd aria-hidden="true">
                  {isMac ? (
                    <>
                      <Icon icon={CommandIcon} size={11} />K
                    </>
                  ) : (
                    "Ctrl K"
                  )}
                </kbd>
              </button>

              <Popover.Root open={notificationsOpen} onOpenChange={setNotificationsOpen}>
                <Popover.Trigger asChild>
                  <IconButton className="notification-trigger" label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}>
                    <Icon icon={Notification01Icon} size={18} />
                    {unreadCount > 0 && <span className="notification-dot" aria-hidden="true" />}
                  </IconButton>
                </Popover.Trigger>
                <Popover.Portal>
                  <Popover.Content className="notification-popover spectrum-v2-popover" align="end" sideOffset={10} collisionPadding={12}>
                    <div className="popover-heading">
                      <div>
                        <strong>Notifications</strong>
                        <small>{unreadCount ? `${unreadCount} unread` : "All caught up"}</small>
                      </div>
                      {unreadCount > 0 && (
                        <button
                          className="notification-mark-all"
                          type="button"
                          onClick={() => {
                            void providers.notifications.markAllRead().then(() => queryClient.invalidateQueries({ queryKey: ["notifications"] }));
                          }}
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="notification-list">
                      {notifications.map((notification) => (
                        <button
                          className={`notification-item ${notification.read ? "" : "is-unread"}`}
                          key={notification.id}
                          type="button"
                          onClick={() => {
                            markRead(notification.id);
                            setNotificationsOpen(false);
                            if (notification.path) guardedNavigate(notification.path);
                          }}
                        >
                          <span className="notification-item__meta">
                            <span className="notification-item__meta-left">
                              {!notification.read && <span className="notification-item__unread-dot" aria-hidden="true" />}
                              <span className={`notification-category notification-category--${notification.category ?? "system"}`}>
                                {notification.category ?? "system"}
                              </span>
                            </span>
                            <small>{notification.time}</small>
                          </span>
                          <span className="notification-item__title">{notification.title}</span>
                          <span className="notification-item__message">{notification.message}</span>
                        </button>
                      ))}
                      {notifications.length === 0 && <p className="notification-empty">You’re all caught up.</p>}
                    </div>
                  </Popover.Content>
                </Popover.Portal>
              </Popover.Root>
            </div>
          </header>

          <main id="main-content" className="main-content" tabIndex={-1} ref={mainRef}>
            <Outlet />
          </main>
        </div>

        <nav className="mobile-bottom-nav" aria-label="Primary navigation">
          {mobilePrimaryItems.map((item) => (
            <NavLink
              className={({ isActive }) => `mobile-bottom-nav__link ${isActive ? "is-active" : ""}`}
              key={item.id}
              to={item.path}
              end={item.path === "/"}
            >
              <Icon icon={appIcons[item.id] ?? Home01Icon} size={20} />
              <span>{item.label}</span>
            </NavLink>
          ))}
          <Popover.Root open={mobileMoreOpen} onOpenChange={setMobileMoreOpen}>
            <Popover.Trigger asChild>
              <button
                className={`mobile-bottom-nav__link ${mobileMoreOpen ? "is-active" : ""}`}
                type="button"
                aria-expanded={mobileMoreOpen}
                aria-label="More workspace options"
              >
                <Icon icon={MoreHorizontalIcon} size={20} />
                <span>More</span>
              </button>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content className="mobile-workspace-menu spectrum-v2-mobile-menu" align="end" side="top" sideOffset={8} collisionPadding={8}>
                <div className="mobile-workspace-menu__heading">
                  <span>
                    <strong>{user?.name ?? "Account"}</strong>
                    <small>{activeCompany?.name ?? "Workspace"}</small>
                  </span>
                  <Popover.Close aria-label="Close menu">×</Popover.Close>
                </div>

                <div className="mobile-workspace-menu__section">
                  <span className="mobile-workspace-menu__label">Switch workspace</span>
                  <div className="mobile-workspace-menu__companies">
                    {availableWorkspaces.map((company) => {
                      const configName = configurations.find((item) => item.companyId === company.id)?.businessType;
                      return (
                        <button
                          type="button"
                          key={company.id}
                          title={`${company.name}${configName ? ` ┬╖ ${configName}` : ""}`}
                          aria-pressed={company.id === companyId}
                          onClick={() => {
                            guard(() => setCompanyId(company.id));
                            setMobileMoreOpen(false);
                          }}
                        >
                          <span className="mobile-workspace-menu__company-copy">
                            <strong>{company.name}</strong>
                            {configName && <small>{configName}</small>}
                          </span>
                          {company.id === companyId && <Badge tone="sage">Current</Badge>}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mobile-workspace-menu__section">
                  <span className="mobile-workspace-menu__label">Account</span>
                  <div className="mobile-workspace-menu__links">
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMoreOpen(false);
                        setProfileOpen(true);
                      }}
                    >
                      <span className="mobile-workspace-menu__link-label">
                        <Icon icon={UserCircleIcon} size={16} />
                        <span>My profile</span>
                      </span>
                    </button>
                    <Link to="/settings/personal" onClick={(event) => guardedMobileLink(event, "/settings/personal")}>
                      <span className="mobile-workspace-menu__link-label">
                        <Icon icon={Settings02Icon} size={16} />
                        <span>Personal preferences</span>
                      </span>
                    </Link>
                    <Link to="/settings" onClick={(event) => guardedMobileLink(event, "/settings")}>
                      <span className="mobile-workspace-menu__link-label">
                        <Icon icon={Settings01Icon} size={16} />
                        <span>Settings</span>
                      </span>
                    </Link>
                    <Link
                      to="/auth/sign-out"
                      className="mobile-workspace-menu__link--danger"
                      onClick={(event) => guardedMobileLink(event, "/auth/sign-out")}
                    >
                      <span className="mobile-workspace-menu__link-label">
                        <Icon icon={Logout01Icon} size={16} />
                        <span>Sign out</span>
                      </span>
                    </Link>
                  </div>
                </div>

                {mobileSecondaryApps.length > 0 && (
                  <div className="mobile-workspace-menu__section mobile-workspace-menu__section--nav">
                    <span className="mobile-workspace-menu__label">Applications</span>
                    <div className="mobile-workspace-menu__links">
                      {mobileSecondaryApps.map((application) => (
                        <Link key={application.id} to={application.path} onClick={(event) => guardedMobileLink(event, application.path)}>
                          <span className="mobile-workspace-menu__link-label">
                            <Icon icon={appIcons[application.id] ?? Home01Icon} size={16} />
                            <span>{application.name}</span>
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        </nav>

        <SearchPalette
          open={searchOpen}
          onOpenChange={setSearchOpen}
          companyId={companyId}
          role={user?.role ?? ""}
          onNavigate={(path) => guardedNavigate(path)}
        />

        <ProfileDialog
          open={profileOpen}
          onOpenChange={setProfileOpen}
          user={user}
          activeCompany={activeCompany}
          settings={settings}
          onNavigate={(path) => guardedNavigate(path)}
        />
      </div>
    </Tooltip.Provider>
  );
}

export function PageTitle({
  title,
  description,
  actions,
}: {
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <div className="page-title">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {actions && <div className="page-title__actions">{actions}</div>}
    </div>
  );
}
