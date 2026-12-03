import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Search01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "../components/ui/Icon";
import { Badge } from "../components/ui/Primitives";
import { ADMIN_ROLES } from "../administration/contracts";
import { useProviders } from "../app/AppProviders";
import { useWorkspace } from "../features/workspace/WorkspaceProvider";
import type { SettingsCategory, SettingsContextInput } from "./contracts";
import { useSettingsDraft } from "./SettingsDraftContext";

export interface SettingsDestination {
  id: string;
  label: string;
  path: string;
  description?: string;
  restricted?: boolean;
  applicationId?: string;
  kind: "category" | "admin" | "applications";
}

export interface SettingsDestinationGroup {
  id: string;
  label: string;
  destinations: SettingsDestination[];
  folder?: boolean;
}

const WORKSPACE_ORDER = ["general", "company", "security", "advanced"];

function categoryPath(category: SettingsCategory): string {
  return category.applicationId
    ? `/apps/${category.applicationId}/configure`
    : `/settings/${category.id}`;
}

function destinationFor(category: SettingsCategory, role?: string): SettingsDestination {
  const restricted = Boolean(category.requiredRoles?.length && !category.requiredRoles.includes(role ?? ""));
  return {
    id: category.id,
    label: category.label,
    path: categoryPath(category),
    description: category.description,
    restricted,
    applicationId: category.applicationId,
    kind: category.applicationId ? "applications" : "category",
  };
}

/**
 * Navigation is derived from the same metadata the renderer uses. Installed
 * application categories come from the provider, so new metadata appears here
 * without a hand-written menu entry.
 */
export function buildSettingsNavigation(
  categories: SettingsCategory[],
  role?: string,
  canAdmin = role === ADMIN_ROLES.admin,
): SettingsDestinationGroup[] {
  const byId = new Map(categories.map((category) => [category.id, category]));
  const workspace = categories
    .filter((category) => !category.applicationId && WORKSPACE_ORDER.includes(category.id))
    .sort((left, right) => WORKSPACE_ORDER.indexOf(left.id) - WORKSPACE_ORDER.indexOf(right.id))
    .map((category) => destinationFor(category, role));

  const workspaceDestinations: SettingsDestination[] = [
    ...workspace.slice(0, 2),
    ...(canAdmin ? [
      { id: "admin-companies", label: "Companies", path: "/admin/companies", description: "Company profiles and assignments.", kind: "admin" as const },
      { id: "admin-members", label: "Members", path: "/admin/users", description: "People, roles and company access.", kind: "admin" as const },
      { id: "admin-invitations", label: "Invitations", path: "/admin/invitations", description: "Pending, accepted and expired invitations.", kind: "admin" as const },
      { id: "admin-roles", label: "Roles & permissions", path: "/admin/roles", description: "Groups, access and effective permissions.", kind: "admin" as const },
    ] : []),
    ...workspace.slice(2),
    ...(canAdmin ? [
      { id: "admin-audit", label: "Audit history", path: "/admin/audit", description: "Browser-local administration events.", kind: "admin" as const },
    ] : []),
  ];

  const personalOrder = ["profile", "personal", "regional", "notifications", "account"];
  const personal = personalOrder
    .map((id) => byId.get(id))
    .filter((category): category is SettingsCategory => Boolean(category))
    .map((category) => destinationFor(category, role));

  const applications = categories
    .filter((category) => category.applicationId)
    .map((category) => destinationFor(category, role));

  return [
    { id: "workspace", label: "Workspace", destinations: workspaceDestinations },
    { id: "personal", label: "Personal", destinations: personal },
    {
      id: "applications",
      label: "Applications",
      folder: true,
      destinations: [
        { id: "application-center", label: "Application Center", path: "/apps", description: "Install, update and remove mock applications.", kind: "applications" },
        ...applications,
      ],
    },
  ];
}

function isDestinationActive(destination: SettingsDestination, pathname: string): boolean {
  if (destination.id === "application-center") return pathname === "/apps";
  if (destination.applicationId) {
    return pathname === destination.path || pathname === `/settings/application.${destination.applicationId}`;
  }
  if (destination.kind === "admin") return pathname === destination.path || pathname.startsWith(`${destination.path}/`);
  return pathname === destination.path;
}

function DestinationLink({ destination, pathname, nested }: { destination: SettingsDestination; pathname: string; nested?: boolean }) {
  const active = isDestinationActive(destination, pathname);
  const { dirty, guard } = useSettingsDraft();
  const navigate = useNavigate();

  return (
    <Link
      to={destination.path}
      aria-current={active ? "page" : undefined}
      title={destination.description}
      className={`settings-nav__link${nested ? " settings-nav__link--nested" : ""}${active ? " is-active" : ""}`}
      onClick={(event) => {
        if (!dirty) return;
        event.preventDefault();
        guard(() => navigate(destination.path));
      }}
    >
      <span>{destination.label}</span>
      {destination.restricted && <Badge tone="warning">Restricted</Badge>}
    </Link>
  );
}

export function SettingsNav({ groups, pathname }: { groups: SettingsDestinationGroup[]; pathname: string }) {
  const navigate = useNavigate();
  const { guard } = useSettingsDraft();
  const currentPath = groups.flatMap((group) => group.destinations)
    .find((destination) => isDestinationActive(destination, pathname))?.path ?? "";

  return (
    <nav className="settings-nav" aria-label="Settings categories">
      <div className="settings-nav__mobile">
        <label htmlFor="settings-mobile-destination">Settings section</label>
        <select
          id="settings-mobile-destination"
          value={currentPath}
          onChange={(event) => {
            const next = event.target.value;
            if (next) guard(() => navigate(next));
          }}
        >
          {!currentPath && <option value="">Choose a section</option>}
          {groups.map((group) => (
            <optgroup label={group.label} key={group.id}>
              {group.destinations.map((destination) => (
                <option value={destination.path} key={destination.id}>{destination.label}</option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>
      <div className="settings-nav__desktop">
        {groups.map((group) => {
          const containsActive = group.destinations.some((destination) => isDestinationActive(destination, pathname));
          if (group.folder) {
            return (
              <details className="settings-nav__folder" key={group.id} open={containsActive || pathname === "/apps"}>
                <summary>
                  <span>{group.label}</span>
                  <span className="settings-nav__count">{group.destinations.length - 1}</span>
                </summary>
                <div className="settings-nav__folder-links">
                  {group.destinations.map((destination) => (
                    <DestinationLink
                      key={destination.id}
                      destination={destination}
                      pathname={pathname}
                      nested={Boolean(destination.applicationId)}
                    />
                  ))}
                </div>
              </details>
            );
          }
          return (
            <div className="settings-nav__group" key={group.id}>
              <p className="settings-nav__title">{group.label}</p>
              {group.destinations.map((destination) => (
                <DestinationLink key={destination.id} destination={destination} pathname={pathname} />
              ))}
            </div>
          );
        })}
      </div>
    </nav>
  );
}

interface SearchResult {
  id: string;
  label: string;
  description: string;
  path: string;
  meta: string;
  unsupported?: boolean;
}

function resultForCategory(category: SettingsCategory): SearchResult {
  return {
    id: `category-${category.id}`,
    label: category.label,
    description: category.description,
    path: categoryPath(category),
    meta: category.applicationId ? "Application settings" : "Settings",
  };
}

export function searchSettings(categories: SettingsCategory[], rawQuery: string): SearchResult[] {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return [];
  const results: SearchResult[] = [];
  for (const category of categories) {
    const categoryHaystack = [category.label, category.description, category.id, ...category.sections.map((section) => section.label)]
      .join(" ").toLowerCase();
    if (categoryHaystack.includes(query)) results.push(resultForCategory(category));
    for (const section of category.sections) {
      for (const group of section.groups) {
        for (const field of group.fields) {
          const haystack = [field.label, field.description, field.help, section.label, group.label, category.label]
            .filter(Boolean).join(" ").toLowerCase();
          if (!haystack.includes(query)) continue;
          results.push({
            id: `field-${field.id}`,
            label: field.label,
            description: field.description,
            path: categoryPath(category),
            meta: `${category.label} · ${field.type === "unsupported" ? "Technical definition" : "Setting"}`,
            unsupported: field.type === "unsupported",
          });
        }
      }
    }
  }
  const seen = new Set<string>();
  return results.filter((result) => {
    if (seen.has(result.id)) return false;
    seen.add(result.id);
    return true;
  }).slice(0, 10);
}

export function SettingsSearch({ categories }: { categories: SettingsCategory[] }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const navigate = useNavigate();
  const { guard } = useSettingsDraft();
  const results = useMemo(() => searchSettings(categories, query), [categories, query]);
  const listId = "settings-search-results";

  useEffect(() => {
    function close(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  function go(path: string) {
    setOpen(false);
    setQuery("");
    guard(() => navigate(path));
  }

  return (
    <div className="settings-search" ref={containerRef}>
      <label className="settings-search__label" htmlFor="settings-search-input">
        <Icon icon={Search01Icon} size={16} strokeWidth={1.7} />
        <input
          id="settings-search-input"
          type="search"
          value={query}
          placeholder="Search settings and apps"
          aria-label="Search settings and apps"
          autoComplete="off"
          aria-controls={open && query ? listId : undefined}
          aria-expanded={open && Boolean(query)}
          onFocus={() => setOpen(true)}
          onChange={(event) => { setQuery(event.target.value); setOpen(true); }}
          onKeyDown={(event) => {
            if (event.key === "Escape") { setOpen(false); event.currentTarget.blur(); }
            if (event.key === "Enter" && results[0]) { event.preventDefault(); go(results[0].path); }
          }}
        />
      </label>
      {open && query && (
        <div className="settings-search__results" id={listId} role="listbox" aria-label="Settings search results">
          {results.length === 0 ? (
            <p className="settings-search__empty">No settings or apps match “{query}”.</p>
          ) : results.map((result) => (
            <button
              type="button"
              role="option"
              aria-selected="false"
              key={result.id}
              className="settings-search__result"
              onClick={() => go(result.path)}
            >
              <span>
                <strong>{result.label}</strong>
                <small>{result.description}</small>
              </span>
              <span className="settings-search__meta">
                {result.unsupported && <Badge tone="warning">Unsupported</Badge>}
                {result.meta}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function SettingsLayout({
  categories,
  role,
  pathname,
  children,
}: {
  categories: SettingsCategory[];
  role?: string;
  pathname: string;
  children: ReactNode;
}) {
  const groups = useMemo(() => buildSettingsNavigation(categories, role), [categories, role]);
  return (
    <div className="settings-layout">
      <aside className="settings-rail">
        <SettingsSearch categories={categories} />
        <SettingsNav groups={groups} pathname={pathname} />
      </aside>
      <div className="settings-content">{children}</div>
    </div>
  );
}

const EMPTY_CATEGORIES: SettingsCategory[] = [];

/** Shared Settings frame so administration and app pages keep the same rail. */
export function SettingsArea({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const providers = useProviders();
  const { companyId } = useWorkspace();
  const { data: user } = useQuery({ queryKey: ["current-user"], queryFn: () => providers.users.getCurrentUser() });
  const role = user?.role;
  const input: SettingsContextInput = { companyId, userId: user?.id ?? "user-demo", role: role ?? "" };
  const { data: categories = EMPTY_CATEGORIES } = useQuery({
    queryKey: ["settings-categories", companyId, role],
    queryFn: () => providers.settingsCenter.listCategories(input),
    enabled: Boolean(role),
  });

  return (
    <SettingsLayout categories={categories} role={role} pathname={pathname}>
      {children}
    </SettingsLayout>
  );
}
