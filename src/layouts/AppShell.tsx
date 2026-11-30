import { useEffect, useMemo, useState, type ReactNode, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Dialog from "@radix-ui/react-dialog";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import * as Popover from "@radix-ui/react-popover";
import {
  ArrowDown01Icon,
  ArrowRight01Icon,
  Building02Icon,
  Contact01Icon,
  Home01Icon,
  LayoutGridIcon,
  Menu01Icon,
  MoreHorizontalIcon,
  Notification01Icon,
  Search01Icon,
} from "@hugeicons/core-free-icons";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useProviders, useToast } from "../app/AppProviders";
import { Avatar, Badge, IconButton } from "../components/ui/Primitives";
import { Icon } from "../components/ui/Icon";
import type { IconSvgElement } from "@hugeicons/react";
import type { SearchResult } from "../providers/contracts";
import type { NavigationApplication, NavigationItem } from "../types/domain";
import { useWorkspace } from "../features/workspace/WorkspaceProvider";
import { applicationNavIcons } from "../applications/icons";
import { useSettingsDraft } from "../settings/SettingsDraftContext";

const appIcons: Record<string, IconSvgElement> = {
  dashboard: Home01Icon,
  contacts: Contact01Icon,
  "app-center": LayoutGridIcon,
  settings: LayoutGridIcon,
  ...applicationNavIcons,
};

const categoryOrder = ["Applications", "Customers", "Products", "Documents", "Transactions", "Specialized", "Actions", "Administration", "Settings"];

function isActivePath(pathname: string, path?: string) {
  return Boolean(path && (pathname === path || (path !== "/" && pathname.startsWith(`${path}/`))));
}

function collectPaths(items: NavigationItem[]): string[] {
  return items.flatMap((item) => [item.path, ...(item.children ? collectPaths(item.children) : [])].filter((path): path is string => Boolean(path)));
}

export interface MobilePrimaryItem {
  id: string;
  label: string;
  path: string;
}

const mobilePrimaryLabels: Record<string, string> = { dashboard: "Overview", "app-center": "Apps" };
const mobilePrimaryCandidates = ["dashboard", "sales", "inventory", "contacts", "app-center"];
const mobilePrimaryDefaults: MobilePrimaryItem[] = [
  { id: "dashboard", label: "Overview", path: "/" },
  { id: "contacts", label: "Contacts", path: "/contacts" },
  { id: "app-center", label: "Apps", path: "/apps" },
];

function firstEnabledPath(items: NavigationItem[]): string | undefined {
  for (const item of items) {
    if (!item.enabled) continue;
    if (item.path) return item.path;
    const childPath = item.children ? firstEnabledPath(item.children) : undefined;
    if (childPath) return childPath;
  }
}

export function resolveMobilePrimaryItems(navigation: NavigationApplication[]): MobilePrimaryItem[] {
  const available = new Map(navigation
    .filter((application) => application.installed && application.enabled)
    .map((application) => [application.id, application] as const));
  const items: MobilePrimaryItem[] = [];
  function add(id: string) {
    if (items.length === 3 || items.some((item) => item.id === id)) return;
    const application = available.get(id);
    const path = application ? firstEnabledPath(application.items) : undefined;
    if (!path) return;
    items.push({ id, label: mobilePrimaryLabels[id] ?? application?.name ?? id, path });
  }
  mobilePrimaryCandidates.forEach(add);
  available.forEach((_application, id) => { if (!mobilePrimaryCandidates.includes(id)) add(id); });
  mobilePrimaryDefaults.forEach((item) => {
    if (items.length < 3 && !items.some((existing) => existing.id === item.id || existing.path === item.path)) items.push(item);
  });
  return items.slice(0, 3);
}

function NavigationTree({
  items,
  pathname,
  expandedGroups,
  onToggle,
  onNavigate,
  depth = 0,
}: {
  items: NavigationItem[];
  pathname: string;
  expandedGroups: Set<string>;
  onToggle: (id: string) => void;
  onNavigate: () => void;
  depth?: number;
}) {
  return (
    <div className={`side-nav__children side-nav__children--depth-${depth}`}>
      {items.filter((item) => item.enabled).map((item) => {
        const active = isActivePath(pathname, item.path);
        const hasChildren = Boolean(item.children?.length);
        const expanded = expandedGroups.has(item.id);
        if (hasChildren) {
          return (
            <div className="side-nav__group" key={item.id}>
              <button
                type="button"
                className={`side-nav__link side-nav__group-toggle ${active ? "is-active" : ""}`}
                aria-expanded={expanded}
                onClick={() => onToggle(item.id)}
              >
                <span>{item.label}</span>
                <Icon icon={ArrowDown01Icon} size={14} className={expanded ? "is-rotated" : ""} />
              </button>
              {expanded && <NavigationTree items={item.children ?? []} pathname={pathname} expandedGroups={expandedGroups} onToggle={onToggle} onNavigate={onNavigate} depth={depth + 1} />}
            </div>
          );
        }
        return (
          <NavLink
            className={`side-nav__link ${active ? "is-active" : ""}`}
            key={item.id}
            to={item.path ?? "/apps"}
            end={item.path === "/"}
            onClick={onNavigate}
            aria-disabled={!item.path}
          >
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </div>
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
  const { data: results = [], isPending } = useQuery({
    queryKey: ["global-search", companyId, role, query],
    queryFn: () => providers.search.search(query, companyId, role),
    enabled: open && query.trim().length > 0,
  });
  const groupedResults = useMemo(() => categoryOrder.map((category) => ({
    category,
    results: results.filter((result) => result.category === category),
  })).filter((group) => group.results.length), [results]);
  const flatResults = groupedResults.flatMap((group) => group.results);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
    }
  }, [open]);

  function choose(result: SearchResult) {
    onNavigate(result.path);
    onOpenChange(false);
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => Math.min(index + 1, flatResults.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter" && flatResults[activeIndex]) {
      event.preventDefault();
      choose(flatResults[activeIndex]);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="command-overlay" />
        <Dialog.Content className="command-palette" aria-describedby="command-description">
          <Dialog.Title className="sr-only">Search the workspace</Dialog.Title>
          <p id="command-description" className="sr-only">Search applications, customers, products, documents, transactions, and actions.</p>
          <div className="command-search">
            <Icon icon={Search01Icon} size={19} />
            <input
              autoFocus
              aria-label="Search applications, customers and records"
              aria-controls="command-results"
              aria-activedescendant={flatResults[activeIndex] ? `search-result-${flatResults[activeIndex].id}` : undefined}
              role="combobox"
              aria-expanded={flatResults.length > 0}
              aria-autocomplete="list"
              placeholder="Search anything in this workspace"
              value={query}
              onChange={(event) => { setQuery(event.target.value); setActiveIndex(0); }}
              onKeyDown={handleKeyDown}
            />
            <kbd>ESC</kbd>
          </div>
          <div className="command-results" id="command-results" role="listbox">
            {!query.trim() && <p className="command-empty">Search across the applications and records available in this company.</p>}
            {isPending && query.trim() && <p className="command-empty">Searching demonstration data…</p>}
            {!isPending && query.trim() && flatResults.length === 0 && <p className="command-empty">No matches found for “{query}”. Try a customer, invoice or application name.</p>}
            {groupedResults.map((group) => (
              <section className="command-group" key={group.category}>
                <h3>{group.category}</h3>
                {group.results.map((result) => {
                  const index = flatResults.findIndex((item) => item.id === result.id);
                  return (
                    <button
                      type="button"
                      role="option"
                      aria-selected={index === activeIndex}
                      id={`search-result-${result.id}`}
                      className={`command-result ${index === activeIndex ? "is-active" : ""}`}
                      key={result.id}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => choose(result)}
                    >
                      <span><strong>{result.title}</strong><small>{result.detail}</small></span>
                      <Icon icon={ArrowRight01Icon} size={15} />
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
  pathname,
  onNavigate,
}: {
  applications: NavigationApplication[];
  collapsed: boolean;
  pathname: string;
  onNavigate: () => void;
}) {
  const [expandedApps, setExpandedApps] = useState<Set<string>>(new Set(["sales"]));
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set(["sales-orders"]));

  function toggle(setter: (value: Set<string>) => void, current: Set<string>, id: string) {
    const next = new Set(current);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setter(next);
  }

  return (
    <nav className="side-nav" aria-label="Main navigation">
      <span className="sidebar__label">APPLICATIONS</span>
      {applications.filter((application) => application.enabled).map((application) => {
        const icon = appIcons[application.id] ?? Home01Icon;
        const paths = collectPaths(application.items);
        const active = paths.some((path) => isActivePath(pathname, path));
        const hasPath = application.items.length === 1 && Boolean(application.items[0].path);
        const expanded = expandedApps.has(application.id);
        if (hasPath) {
          const item = application.items[0];
          return (
            <NavLink
              className={({ isActive }) => `side-nav__link side-nav__application ${isActive || active ? "is-active" : ""}`}
              to={item.path ?? "/"}
              end={item.path === "/"}
              title={collapsed ? application.name : undefined}
              aria-label={collapsed ? application.name : undefined}
              key={application.id}
              onClick={onNavigate}
            >
              <Icon icon={icon} size={18} />
              {!collapsed && <span>{application.name}</span>}
            </NavLink>
          );
        }
        return (
          <div className="side-nav__application-group" key={application.id}>
            <button
              type="button"
              className={`side-nav__link side-nav__application ${active ? "is-active" : ""}`}
              aria-expanded={expanded}
              title={collapsed ? application.name : undefined}
              aria-label={collapsed ? application.name : undefined}
              onClick={() => toggle(setExpandedApps, expandedApps, application.id)}
            >
              <Icon icon={icon} size={18} />
              {!collapsed && <><span>{application.name}</span><Icon className={`side-nav__chevron ${expanded ? "is-rotated" : ""}`} icon={ArrowDown01Icon} size={14} /></>}
            </button>
            {expanded && !collapsed && <NavigationTree
              items={application.items}
              pathname={pathname}
              expandedGroups={expandedGroups}
              onToggle={(id) => toggle(setExpandedGroups, expandedGroups, id)}
              onNavigate={onNavigate}
            />}
          </div>
        );
      })}
    </nav>
  );
}

export function AppShell() {
  const providers = useProviders();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const { companyId, activeCompany, configuration, companies, configurations, allowedCompanyIds, setCompanyId } = useWorkspace();
  const { dirty, guard } = useSettingsDraft();
  const [searchOpen, setSearchOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const { data: user } = useQuery({ queryKey: ["current-user"], queryFn: () => providers.users.getCurrentUser() });
  const { data: settings } = useQuery({ queryKey: ["settings"], queryFn: () => providers.settings.getSettings() });

  function guardedMobileLink(event: ReactMouseEvent<HTMLAnchorElement>, path: string) {
    setMobileMoreOpen(false);
    if (!dirty) return;
    event.preventDefault();
    guard(() => navigate(path));
  }
  const { data: navigation = [] } = useQuery({
    queryKey: ["navigation", companyId, user?.role],
    queryFn: () => providers.navigation.getForCompany(companyId, user?.role ?? ""),
    enabled: Boolean(user),
  });
  const { data: notifications = [] } = useQuery({
    queryKey: ["notifications"],
    queryFn: () => providers.notifications.listNotifications(),
  });
  const unreadCount = notifications.filter((notification) => !notification.read).length;
  const pageTitle = useMemo(() => {
    if (location.pathname === "/") return "Business overview";
    if (location.pathname === "/contacts/new") return "New contact";
    if (location.pathname.startsWith("/contacts/")) return "Contact details";
    if (location.pathname.startsWith("/contacts")) return "Contacts";
    if (location.pathname === "/apps") return "Application Center";
    if (location.pathname.startsWith("/settings")) return "Settings Center";
    if (location.pathname.endsWith("/configure")) return "Application configuration";
    const leaf = navigation.flatMap((application) => application.items.flatMap((item) => [item, ...(item.children ?? [])]))
      .find((item) => item.path === location.pathname);
    return leaf?.label ?? "Workspace";
  }, [location.pathname, navigation]);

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

  function markRead(notificationId: string) {
    void providers.notifications.markRead(notificationId).then(() =>
      queryClient.invalidateQueries({ queryKey: ["notifications"] }),
    );
  }

  const mobilePrimaryItems = useMemo(() => resolveMobilePrimaryItems(navigation), [navigation]);

  return (
    <div className={`app-shell ${sidebarCollapsed ? "app-shell--collapsed" : ""}`}>
      <a className="sr-only skip-link" href="#main-content">Skip to main content</a>
      <aside className="sidebar">
        <div className="sidebar__top">
          <Link className="brand" to="/" aria-label="QuanLinx home">
            <span className="brand__name">QuanLinx</span>
            {!sidebarCollapsed && <span className="brand__edition">WEB CLIENT</span>}
          </Link>
          <IconButton
            className="sidebar-collapse"
            label={sidebarCollapsed ? "Expand navigation" : "Collapse navigation"}
            aria-expanded={!sidebarCollapsed}
            onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
          >
            <Icon icon={Menu01Icon} size={17} />
          </IconButton>
        </div>

        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button className="sidebar-company" type="button" aria-label={`Switch company. Current company ${activeCompany?.name ?? "loading"}`}>
              <Icon icon={Building02Icon} size={17} />
              {!sidebarCollapsed && <span><small>{configuration?.businessType ?? "WORKSPACE"}</small><strong>{activeCompany?.name ?? "Loading company"}</strong></span>}
              {!sidebarCollapsed && <Icon className="sidebar-company__chevron" icon={ArrowDown01Icon} size={14} />}
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content className="menu-content" align="start" side="bottom" sideOffset={6}>
              <DropdownMenu.Label className="menu-content__heading">Switch company</DropdownMenu.Label>
              {companies.filter((company) => allowedCompanyIds.includes(company.id) || company.id === companyId).map((company) => {
                const configName = configurations.find((item) => item.companyId === company.id)?.businessType ?? "";
                return (
                  <DropdownMenu.Item
                    className="menu-item"
                    key={company.id}
                    disabled={!allowedCompanyIds.includes(company.id)}
                    onSelect={() => guard(() => setCompanyId(company.id))}
                  >
                    <span><strong>{company.name}</strong><small>{company.location}{configName ? ` · ${configName}` : ""}</small></span>
                    {company.id === companyId && <span className="menu-item__check">Current</span>}
                  </DropdownMenu.Item>
                );
              })}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>

        <ApplicationNav applications={navigation} collapsed={sidebarCollapsed} pathname={location.pathname} onNavigate={() => undefined} />

        <div className="sidebar__utility">
          <Link className={`side-nav__link ${location.pathname === "/dev/component-lab" ? "is-active" : ""}`} to="/dev/component-lab" title={sidebarCollapsed ? "Component Lab" : undefined}>
            <Icon icon={LayoutGridIcon} size={18} />
            {!sidebarCollapsed && <span>Component Lab</span>}
          </Link>
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <button className={`user-switch ${sidebarCollapsed ? "user-switch--collapsed" : ""}`} type="button" aria-label="Open profile and settings">
                {user && <Avatar name={user.name} size="sm" />}
                {!sidebarCollapsed && <span className="user-switch__copy"><strong>{user?.name ?? "Loading profile"}</strong><span>{user?.role ?? " "}</span></span>}
                {!sidebarCollapsed && <Icon icon={ArrowRight01Icon} size={15} />}
              </button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content className="menu-content" align="start" side="top" sideOffset={8}>
                <DropdownMenu.Label className="menu-content__heading">Profile & workspace</DropdownMenu.Label>
                <DropdownMenu.Item className="menu-item" onSelect={() => showToast(user?.name ?? "Profile", user?.email ?? "Profile details are loading.")}>Profile details</DropdownMenu.Item>
                <DropdownMenu.Item className="menu-item" onSelect={() => showToast("Workspace preferences", `${settings?.locale ?? "en-PK"} · ${settings?.timezone ?? "Asia/Karachi"} · ${settings?.currency ?? "PKR"}`)}>Workspace preferences</DropdownMenu.Item>
                <DropdownMenu.Item className="menu-item" onSelect={() => guard(() => navigate("/settings"))}>Settings</DropdownMenu.Item>
                <DropdownMenu.Item className="menu-item" onSelect={() => guard(() => navigate("/apps"))}>Application Center</DropdownMenu.Item>
                <DropdownMenu.Separator className="menu-separator" />
                <DropdownMenu.Item className="menu-item" onSelect={() => guard(() => navigate("/auth/sign-out"))}>Sign out</DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
          {!sidebarCollapsed && <div className="sidebar__footnote">Spectrum V1.0 · Demo workspace</div>}
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="topbar__crumb" aria-label="Breadcrumb">
            <Link to="/">Workspace</Link>
            <Icon icon={ArrowRight01Icon} size={14} />
            <strong>{pageTitle}</strong>
          </div>
          <div className="topbar__actions">
            <button className="command-trigger" type="button" onClick={() => setSearchOpen(true)} aria-label="Search workspace">
              <Icon icon={Search01Icon} size={17} />
              <span>Search workspace</span>
              <kbd>Ctrl K</kbd>
            </button>
            <Popover.Root>
              <Popover.Trigger asChild>
                <IconButton className="notification-trigger" label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}>
                  <Icon icon={Notification01Icon} />
                  {unreadCount > 0 && <span className="notification-dot" aria-hidden="true" />}
                </IconButton>
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content className="notification-popover" align="end" sideOffset={10}>
                  <div className="popover-heading">
                    <div><strong>Notifications</strong><small>{notifications.length} workspace updates</small></div>
                    {unreadCount > 0 && <button className="notification-mark-all" type="button" onClick={() => {
                      void providers.notifications.markAllRead().then(() => queryClient.invalidateQueries({ queryKey: ["notifications"] }));
                    }}>Mark all read</button>}
                  </div>
                  <div className="notification-list">
                    {notifications.map((notification) => (
                      <button
                        className={`notification-item ${notification.read ? "" : "is-unread"}`}
                        key={notification.id}
                        type="button"
                        onClick={() => {
                          markRead(notification.id);
                          if (notification.path) navigate(notification.path);
                        }}
                      >
                        <span className="notification-item__meta">
                          <span className={`notification-category notification-category--${notification.category ?? "system"}`}>{notification.category ?? "system"}</span>
                          <small>{notification.time}</small>
                        </span>
                        <span className="notification-item__title">{notification.title}</span>
                        <span>{notification.message}</span>
                      </button>
                    ))}
                    {notifications.length === 0 && <p className="notification-empty">You’re all caught up.</p>}
                  </div>
                  <Popover.Close className="popover-close">Close</Popover.Close>
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          </div>
        </header>

        <main id="main-content" className="main-content" tabIndex={-1}><Outlet /></main>
      </div>

      <nav className="mobile-bottom-nav" aria-label="Primary navigation">
        {mobilePrimaryItems.map((item) => (
          <NavLink className={({ isActive }) => `mobile-bottom-nav__link ${isActive ? "is-active" : ""}`} key={item.id} to={item.path} end={item.path === "/"}>
            <Icon icon={appIcons[item.id] ?? Home01Icon} size={20} /><span>{item.label}</span>
          </NavLink>
        ))}
        <Popover.Root open={mobileMoreOpen} onOpenChange={setMobileMoreOpen}>
          <Popover.Trigger asChild>
            <button className={`mobile-bottom-nav__link ${mobileMoreOpen ? "is-active" : ""}`} type="button" aria-expanded={mobileMoreOpen} aria-label="More workspace options">
              <Icon icon={MoreHorizontalIcon} size={20} /><span>More</span>
            </button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content className="mobile-workspace-menu" align="end" side="top" sideOffset={8}>
              <div className="mobile-workspace-menu__heading">
                <span><strong>{activeCompany?.name}</strong><small>{configuration?.businessType}</small></span>
                <Popover.Close aria-label="Close workspace menu">×</Popover.Close>
              </div>
              <div className="mobile-workspace-menu__companies">
                {companies.filter((company) => allowedCompanyIds.includes(company.id) || company.id === companyId).map((company) => (
                  <button type="button" key={company.id} aria-pressed={company.id === companyId} onClick={() => guard(() => setCompanyId(company.id))}>
                    <span>{company.name}</span>{company.id === companyId && <Badge tone="sage">Current</Badge>}
                  </button>
                ))}
              </div>
              <div className="mobile-workspace-menu__links">
                {navigation.filter((application) => !["dashboard", "contacts", "app-center"].includes(application.id) && application.enabled).map((application) => {
                  const item = application.items.flatMap((navItem) => navItem.children ?? [navItem]).find((navItem) => navItem.enabled && navItem.path);
                  return item?.path
                    ? <Link key={application.id} to={item.path} onClick={(event) => guardedMobileLink(event, item.path!)}>{application.name}</Link>
                    : null;
                })}
                <button type="button" onClick={() => { setMobileMoreOpen(false); showToast(user?.name ?? "Profile", user?.email ?? "Profile details are loading."); }}>Profile details</button>
                <button type="button" onClick={() => { setMobileMoreOpen(false); showToast("Workspace preferences", `${settings?.locale ?? "en-PK"} · ${settings?.timezone ?? "Asia/Karachi"} · ${settings?.currency ?? "PKR"}`); }}>Workspace preferences</button>
                <Link to="/settings" onClick={(event) => guardedMobileLink(event, "/settings")}>Settings</Link>
                <Link to="/dev/component-lab" onClick={(event) => guardedMobileLink(event, "/dev/component-lab")}>Component Lab</Link>
                <Link to="/auth/sign-out" onClick={(event) => guardedMobileLink(event, "/auth/sign-out")}>Sign out</Link>
              </div>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      </nav>

      <SearchPalette
        open={searchOpen}
        onOpenChange={setSearchOpen}
        companyId={companyId}
        role={user?.role ?? ""}
        onNavigate={(path) => navigate(path)}
      />
    </div>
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
      <div><h1>{title}</h1><p>{description}</p></div>
      {actions && <div className="page-title__actions">{actions}</div>}
    </div>
  );
}
