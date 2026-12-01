import { useState, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import * as Tabs from "@radix-ui/react-tabs";
import * as Tooltip from "@radix-ui/react-tooltip";
import {
  Add01Icon,
  ArrowDown01Icon,
  ArrowRight01Icon,
  CheckmarkCircle01Icon,
  Contact01Icon,
  Home01Icon,
  LayoutGridIcon,
  MoreHorizontalIcon,
  Notification01Icon,
  Search01Icon,
} from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import { Link } from "react-router-dom";
import { Icon } from "../components/ui/Icon";
import "../spectrum/v2.css";

const foundationTabs = ["Foundations", "Components", "Shell", "Settings", "Access"] as const;
type FoundationTab = (typeof foundationTabs)[number];

const palette = [
  { name: "Canvas", value: "#F5F3EF", css: "var(--v2-canvas)" },
  { name: "Paper", value: "#FFFEFA", css: "var(--v2-paper)" },
  { name: "Sidebar", value: "#F0EEEA", css: "var(--v2-sidebar)" },
  { name: "Border", value: "#E7E4DE", css: "var(--v2-border)" },
  { name: "Text", value: "#292923", css: "var(--v2-text)" },
  { name: "Secondary", value: "#77766F", css: "var(--v2-secondary)" },
  { name: "Primary action", value: "#30352F", css: "var(--v2-action)" },
  { name: "Iris", value: "#8D73C2", css: "var(--v2-iris)" },
  { name: "Sky", value: "#7098C5", css: "var(--v2-sky)" },
  { name: "Sage", value: "#6E9B80", css: "var(--v2-sage)" },
  { name: "Amber", value: "#C99556", css: "var(--v2-amber)" },
  { name: "Rose", value: "#C88C95", css: "var(--v2-rose)" },
  { name: "Iris tint", value: "#EEE7F7", css: "var(--v2-iris-tint)" },
  { name: "Sky tint", value: "#E6EDF6", css: "var(--v2-sky-tint)" },
  { name: "Sage tint", value: "#E5EEE5", css: "var(--v2-sage-tint)" },
  { name: "Amber tint", value: "#F6EBD9", css: "var(--v2-amber-tint)" },
  { name: "Rose tint", value: "#F5E6E8", css: "var(--v2-rose-tint)" },
  { name: "Success", value: "#3E7653", css: "var(--v2-success)" },
  { name: "Warning", value: "#926422", css: "var(--v2-warning)" },
  { name: "Danger", value: "#A74740", css: "var(--v2-danger)" },
  { name: "Information", value: "#4C7097", css: "var(--v2-information)" },
  { name: "Neutral", value: "#77766F", css: "var(--v2-neutral)" },
];

const typeScale = [
  { label: "Display / H1", size: "28 / 36", className: "v2-type-28", sample: "Business overview" },
  { label: "Section / H2", size: "18 / 26", className: "v2-type-18", sample: "Recent activity" },
  { label: "Body", size: "16 / 24", className: "v2-type-16", sample: "Review the month’s activity before closing." },
  { label: "UI text", size: "14 / 20", className: "v2-type-14", sample: "Customer, supplier, or both" },
  { label: "Compact", size: "13 / 18", className: "v2-type-13", sample: "Save changes" },
  { label: "Metadata", size: "12 / 16", className: "v2-type-12", sample: "Last updated just now" },
];

const spacing = [4, 8, 12, 16, 24, 32, 40, 48];

type StatusTone = "success" | "warning" | "danger" | "information" | "neutral" | "iris" | "draft";

function Card({ title, note, aside, children }: { title: string; note: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="v2-card">
      <div className="v2-card__header">
        <div><h2>{title}</h2><p>{note}</p></div>
        {aside && <div className="v2-row">{aside}</div>}
      </div>
      <div className="v2-card__body">{children}</div>
    </section>
  );
}

function Status({ tone, children }: { tone: StatusTone; children: ReactNode }) {
  return <span className={`v2-status v2-status--${tone}`}><span className="v2-status__mark" aria-hidden="true" />{children}</span>;
}

function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <label className="v2-field">
      <span className="v2-field__label">{label}</span>
      {children}
      {error ? <span className="v2-field__error">{error}</span> : hint ? <span className="v2-field__hint">{hint}</span> : null}
    </label>
  );
}

function StateRow({ label, note, children }: { label: string; note: string; children: ReactNode }) {
  return (
    <div className="v2-state-table">
      <div className="v2-state-table__label"><strong>{label}</strong><span>{note}</span></div>
      <div className="v2-row">{children}</div>
    </div>
  );
}

function StaticMenuItem({ label, detail, danger = false }: { label: string; detail?: string; danger?: boolean }) {
  return (
    <button type="button" className={`v2-menu-item ${danger ? "v2-menu-item--danger" : ""}`}>
      <span>{label}</span>{detail && <small>{detail}</small>}
    </button>
  );
}

function AccountMenuContent() {
  return (
    <>
      <div className="v2-menu-label">Current workspace · QuanLinx Demo Group</div>
      <DropdownMenu.Item className="v2-menu-item">My profile</DropdownMenu.Item>
      <DropdownMenu.Item className="v2-menu-item">Personal preferences</DropdownMenu.Item>
      <DropdownMenu.Item className="v2-menu-item">Switch workspace <small>Current: Demo Group</small></DropdownMenu.Item>
      <DropdownMenu.Separator className="v2-menu-separator" />
      <DropdownMenu.Item className="v2-menu-item">Settings</DropdownMenu.Item>
      <DropdownMenu.Item className="v2-menu-item v2-menu-item--danger">Sign out</DropdownMenu.Item>
    </>
  );
}

function NavRow({ icon, label, active = false, expanded = false, nested = false }: {
  icon?: IconSvgElement;
  label: string;
  active?: boolean;
  expanded?: boolean;
  nested?: boolean;
}) {
  return (
    <button type="button" className={`v2-nav-item ${active ? "is-active" : ""}`} aria-current={active ? "page" : undefined}>
      {icon && <Icon icon={icon} size={20} />}
      <span className="v2-sidebar__name">{label}</span>
      {expanded && <Icon className="v2-nav-item__chevron" icon={ArrowDown01Icon} size={14} />}
      {nested && <span aria-hidden="true">·</span>}
    </button>
  );
}

function ShellMock({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <div className={`v2-shell ${collapsed ? "v2-shell--collapsed" : ""}`}>
      <aside className="v2-sidebar" aria-label={collapsed ? "Collapsed navigation preview" : "Expanded navigation preview"}>
        <div className="v2-sidebar__brand"><span className="v2-sidebar__mark" aria-hidden="true">QL</span><span className="v2-sidebar__name">QuanLinx</span></div>
        <span className="v2-sidebar__label">Workspace</span>
        <div className="v2-nav-list">
          <NavRow icon={Home01Icon} label="Dashboard / Overview" active />
          <NavRow icon={LayoutGridIcon} label="Sales" expanded />
          <div className="v2-nav-children"><NavRow label="Orders" nested /><NavRow label="Quotations" nested /></div>
          <NavRow icon={Contact01Icon} label="Contacts" />
          <NavRow icon={LayoutGridIcon} label="Inventory" />
        </div>
        <button type="button" className="v2-sidebar__account" aria-label="Open account menu">
          <span className="v2-avatar">SH</span>
          <span className="v2-sidebar__account-copy"><strong>Samira Hasan</strong><span>Workspace administrator</span></span>
        </button>
      </aside>
      <div className="v2-shell__main">
        <div className="v2-shell__header">
          <span className="v2-shell__crumb">Workspace / <strong>Overview</strong></span>
          <div className="v2-row">
            <div className="v2-search-trigger" aria-hidden="true"><Icon icon={Search01Icon} size={18} /><span>Search</span><kbd>⌘K</kbd></div>
            <button type="button" className="v2-icon-button" aria-label="Notifications"><Icon icon={Notification01Icon} size={20} /></button>
          </div>
        </div>
        <div className="v2-shell__content">
          <h3>Business overview</h3>
          <p>No top company selector, standalone Settings, Application Center, or demo controls in the target shell.</p>
          <div className="v2-metric-grid">
            <div className="v2-metric"><span>Open orders</span><strong className="v2-numeric">24</strong></div>
            <div className="v2-metric"><span>Receivables</span><strong className="v2-numeric">184,500</strong></div>
            <div className="v2-metric"><span>Active apps</span><strong className="v2-numeric">08</strong></div>
          </div>
        </div>
      </div>
    </div>
  );
}

function CommandResult({ title, detail, active = false }: { title: string; detail: string; active?: boolean }) {
  return (
    <button type="button" className={`v2-command__result ${active ? "is-active" : ""}`}>
      <span><strong>{title}</strong><small>{detail}</small></span>
      <Icon icon={ArrowRight01Icon} size={16} />
    </button>
  );
}

function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="v2-auth-card"><h3>{title}</h3><p>{children}</p></div>
  );
}

function FoundationsPanel() {
  return (
    <div className="v2-panel">
      <Card title="Color" note="Canvas, paper, surfaces, text, accents, tints, and semantics from the approved V2 palette." aside={<span className="v2-chip">22 tokens</span>}>
        <div className="v2-swatches">
          {palette.map((item) => (
            <div className="v2-swatch" key={item.name}>
              <span className="v2-swatch__sample" style={{ background: item.css }} aria-hidden="true" />
              <span className="v2-swatch__copy"><strong>{item.name}</strong><code>{item.value}</code></span>
            </div>
          ))}
        </div>
        <p className="v2-hint" style={{ marginTop: 16 }}>Accents and tints label categories only. Meaning is carried by text and shape, never color alone.</p>
      </Card>

      <Card title="Typography" note="Space Grotesk for headings; Inter for interface text; tabular numerals for all data values." aside={<span className="v2-chip">Actual fonts via @fontsource</span>}>
        <div>
          {typeScale.map((item) => (
            <div className="v2-type-row" key={item.label}>
              <div className="v2-type-row__meta"><strong>{item.label}</strong><span>{item.size} px</span></div>
              <div className={item.className}>{item.sample}</div>
            </div>
          ))}
        </div>
        <p className="v2-hint" style={{ marginTop: 16 }}>Amounts, quantities, dates, and identifiers use <code>font-variant-numeric: tabular-nums</code>.</p>
      </Card>

      <div className="v2-grid v2-grid--two">
        <Card title="Spacing" note="The only permitted step values: 4, 8, 12, 16, 24, 32, 40, 48 px.">
          <div className="v2-spacing-row">
            {spacing.map((value) => (
              <div className="v2-spacing-item" key={value}>
                <span>{value} px</span><span className="v2-spacing-bar" style={{ width: value }} aria-hidden="true" />
              </div>
            ))}
          </div>
        </Card>
        <Card title="Radii" note="4 px badges, 6 px controls, 8 px surfaces, 12 px containers.">
          <div className="v2-radius-row">
            {[4, 6, 8, 12].map((value) => (
              <div className="v2-radius-sample" style={{ borderRadius: value }} key={value}>{value} px</div>
            ))}
          </div>
        </Card>
      </div>

      <Card title="Icons" note="Hugeicons Stroke Rounded, 20 px, charcoal or muted, aligned to the 36 px control grid." aside={<span className="v2-chip">Single icon library</span>}>
        <div className="v2-icon-row">
          <span><Icon icon={Home01Icon} size={20} /> Overview</span>
          <span><Icon icon={Contact01Icon} size={20} /> Contacts</span>
          <span><Icon icon={LayoutGridIcon} size={20} /> Applications</span>
          <span><Icon icon={Search01Icon} size={20} /> Search</span>
          <span><Icon icon={Notification01Icon} size={20} /> Notifications</span>
          <span><Icon icon={MoreHorizontalIcon} size={20} /> More</span>
        </div>
        <p className="v2-hint">No emojis, decorative colored circles, mixed libraries, or icons added to headings that do not need them.</p>
      </Card>
    </div>
  );
}

function ComponentsPanel() {
  return (
    <div className="v2-panel">
      <Card title="Buttons" note="Desktop controls are 36 px; primary, secondary, ghost, destructive, and icon variants.">
        <StateRow label="Variants" note="One action hierarchy">
          <button type="button" className="v2-button v2-button--primary">Save changes</button>
          <button type="button" className="v2-button v2-button--secondary">Secondary</button>
          <button type="button" className="v2-button v2-button--ghost">Ghost action</button>
          <button type="button" className="v2-button v2-button--destructive">Delete</button>
          <Tooltip.Provider delayDuration={300}>
            <Tooltip.Root>
              <Tooltip.Trigger asChild><button type="button" className="v2-button v2-button--icon v2-button--secondary" aria-label="Add record"><Icon icon={Add01Icon} size={20} /></button></Tooltip.Trigger>
              <Tooltip.Portal><Tooltip.Content className="v2-tooltip-content" sideOffset={6}>Add record</Tooltip.Content></Tooltip.Portal>
            </Tooltip.Root>
          </Tooltip.Provider>
        </StateRow>
        <StateRow label="States" note="Static specimens mirror hover and focus styles">
          <button type="button" className="v2-button v2-button--primary is-hovered">Hover</button>
          <button type="button" className="v2-button v2-button--primary is-focused">Focus</button>
          <button type="button" className="v2-button v2-button--secondary" disabled>Disabled</button>
          <button type="button" className="v2-button v2-button--primary" aria-busy="true"><span className="v2-spinner" aria-hidden="true" />Loading</button>
        </StateRow>
      </Card>

      <Card title="Inputs" note="Text, password, number, select, combobox, checkbox, radio, toggle, file, validation, and focus states.">
        <div className="v2-grid v2-grid--two">
          <Field label="Search contacts"><input className="v2-input" type="search" placeholder="Name, company, or email" defaultValue="" /></Field>
          <Field label="Password" hint="Masked by default"><input className="v2-input" type="password" defaultValue="spectrum-demo" /></Field>
          <Field label="Number of seats"><input className="v2-input" type="number" min={1} defaultValue={12} /></Field>
          <Field label="Credit limit" hint="PKR · tabular numerals"><input className="v2-input v2-numeric" type="number" defaultValue={250000} /></Field>
          <Field label="Contact type">
            <select className="v2-select" defaultValue="customer"><option value="customer">Customer</option><option value="supplier">Supplier</option><option value="both">Customer &amp; supplier</option></select>
          </Field>
          <Field label="Company (combobox)">
            <input className="v2-combobox" list="v2-company-options" placeholder="Choose or enter a company" />
            <datalist id="v2-company-options"><option value="Mehrab Supply Demo" /><option value="Northstar Foods Demo" /><option value="Orbit Textile Demo" /></datalist>
          </Field>
          <Field label="Email address" error="Enter a complete email address."><input className="v2-input v2-input--error" type="email" defaultValue="samira@" /></Field>
          <Field label="Disabled input"><input className="v2-input" defaultValue="Managed by the system" disabled /></Field>
          <Field label="Hover state"><input className="v2-input is-hovered" defaultValue="Border changes on hover" readOnly /></Field>
          <Field label="Focus state"><input className="v2-input is-focused" defaultValue="Ring is visible on focus" readOnly /></Field>
          <Field label="Internal note"><textarea className="v2-input v2-textarea" defaultValue="Ready for review." /></Field>
          <Field label="Attachment" hint="PDF, CSV, or XLSX"><input className="v2-file" type="file" /></Field>
        </div>
        <div className="v2-divider" />
        <div className="v2-row">
          <label className="v2-check"><input type="checkbox" defaultChecked /> Send a copy to me</label>
          <div className="v2-radio-group" role="radiogroup" aria-label="Workspace location">
            <label className="v2-check"><input type="radio" name="v2-location" defaultChecked /> Karachi</label>
            <label className="v2-check"><input type="radio" name="v2-location" /> Lahore</label>
          </div>
          <label className="v2-toggle"><input type="checkbox" role="switch" defaultChecked /><span className="v2-toggle__track" aria-hidden="true" /><span>Enabled</span></label>
        </div>
      </Card>

      <div className="v2-grid v2-grid--two">
        <Card title="Tabs and status" note="Selected row uses a 2 px action underline; status uses text plus a small square marker.">
          <div className="v2-tab-list" role="tablist" aria-label="V2 tab states">
            <button type="button" className="v2-tab-trigger" role="tab" data-state="active" aria-selected="true">Overview</button>
            <button type="button" className="v2-tab-trigger" role="tab" data-state="inactive" aria-selected="false">Activity</button>
            <button type="button" className="v2-tab-trigger" role="tab" data-state="inactive" aria-selected="false">Settings</button>
          </div>
          <div className="v2-row" style={{ marginTop: 16 }}>
            <Status tone="success">Active</Status><Status tone="warning">Pending review</Status><Status tone="danger">Overdue</Status>
            <Status tone="information">Information</Status><Status tone="neutral">Draft</Status>
            <Status tone="iris">CRM</Status>
          </div>
        </Card>
        <Card title="Menus and overlays" note="Account menu, action menu, tooltip, dialog, and toast specimens.">
          <div className="v2-row">
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild><button type="button" className="v2-button v2-button--secondary">More actions <Icon icon={ArrowDown01Icon} size={16} /></button></DropdownMenu.Trigger>
              <DropdownMenu.Portal><DropdownMenu.Content className="v2-menu-content" align="start" sideOffset={6}>
                <div className="v2-menu-label">Record actions</div>
                <DropdownMenu.Item className="v2-menu-item">Open record</DropdownMenu.Item>
                <DropdownMenu.Item className="v2-menu-item">Copy link</DropdownMenu.Item>
                <DropdownMenu.Separator className="v2-menu-separator" />
                <DropdownMenu.Item className="v2-menu-item v2-menu-item--danger">Delete record</DropdownMenu.Item>
              </DropdownMenu.Content></DropdownMenu.Portal>
            </DropdownMenu.Root>
            <Dialog.Root>
              <Dialog.Trigger asChild><button type="button" className="v2-button v2-button--ghost">Open dialog</button></Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Overlay className="v2-overlay" />
                <Dialog.Content className="v2-dialog-content">
                  <Dialog.Title asChild><h2>Quick note</h2></Dialog.Title>
                  <Dialog.Description>Short contained tasks stay in focus.</Dialog.Description>
                  <div className="v2-dialog-actions">
                    <Dialog.Close asChild><button type="button" className="v2-button v2-button--secondary">Cancel</button></Dialog.Close>
                    <Dialog.Close asChild><button type="button" className="v2-button v2-button--primary">Save note</button></Dialog.Close>
                  </div>
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog.Root>
          </div>
          <div className="v2-row" style={{ marginTop: 16 }}>
            <div className="v2-toast"><Icon icon={CheckmarkCircle01Icon} size={20} /><span><strong>Changes saved</strong><span>The demo record is up to date.</span></span></div>
            <div className="v2-toast v2-toast--error"><Icon icon={MoreHorizontalIcon} size={20} /><span><strong>Could not save</strong><span>Review the highlighted fields.</span></span></div>
          </div>
        </Card>
      </div>

      <Card title="Tables and record rows" note="Comfortable rows are 56 px; compact rows are 40 px; numeric columns are right-aligned and tabular.">
        <div className="v2-grid v2-grid--two">
          <div>
            <p className="v2-section-note" style={{ marginBottom: 8 }}>Comfortable · 56 px</p>
            <div className="v2-table-scroll"><table className="v2-table">
              <thead><tr><th>Contact</th><th>Company</th><th className="numeric">Balance</th></tr></thead>
              <tbody>
                <tr><td><strong>Ayesha Rahman</strong><small>ayesha@mehran.example</small></td><td>Mehran Trading Demo</td><td className="numeric">PKR 184,500</td></tr>
                <tr><td><strong>Hamza Siddiqui</strong><small>hamza@crescent.example</small></td><td>Crescent Looms Demo</td><td className="numeric">PKR −72,500</td></tr>
              </tbody>
            </table></div>
          </div>
          <div>
            <p className="v2-section-note" style={{ marginBottom: 8 }}>Compact · 40 px</p>
            <div className="v2-table-scroll"><table className="v2-table v2-table--compact">
              <thead><tr><th>Order</th><th>Stage</th><th className="numeric">Total</th></tr></thead>
              <tbody>
                <tr><td>SO-1042</td><td><Status tone="success">Confirmed</Status></td><td className="numeric">PKR 96,000</td></tr>
                <tr><td>SO-1043</td><td><Status tone="warning">Review</Status></td><td className="numeric">PKR 42,800</td></tr>
              </tbody>
            </table></div>
          </div>
        </div>
        <div className="v2-divider" />
        <div className="v2-record-row"><span><strong>Cotton fabric · 40s</strong><small>FAB-COT-040</small></span><Status tone="neutral">In stock</Status><span className="v2-numeric">2 × 2,400</span></div>
        <div className="v2-record-row"><span><strong>Wheat flour · 20kg</strong><small>FLR-WHT-020</small></span><Status tone="warning">Low stock</Status><span className="v2-numeric">4 × 1,850</span></div>
      </Card>

      <Card title="Form groups and system states" note="Labels, help text, errors, empty, loading, and error states stay explicit.">
        <div className="v2-grid v2-grid--two">
          <section className="v2-form-section">
            <div className="v2-form-section__header"><h3>Customer details</h3><p>Metadata can supply labels, ordering, required flags, and help text.</p></div>
            <div className="v2-form-section__body">
              <Field label="Customer name"><input className="v2-input" defaultValue="Mehrab Supply Demo" /></Field>
              <Field label="Supplier code" hint="Read-only from metadata"><input className="v2-input" defaultValue="SUP-0102" readOnly /></Field>
            </div>
          </section>
          <div className="v2-grid v2-grid--two">
            <div className="v2-state-card"><strong>Empty</strong><p>No contacts yet. Create one to begin.</p><button type="button" className="v2-button v2-button--secondary">Create contact</button></div>
            <div className="v2-state-card"><strong>Loading</strong><span className="v2-skeleton" /><span className="v2-skeleton" /></div>
            <div className="v2-state-card"><strong>Error</strong><p>Could not load records. Try again.</p><button type="button" className="v2-button v2-button--secondary">Retry</button></div>
            <div className="v2-state-card"><strong>Access denied</strong><p>Ask an administrator to review permissions.</p></div>
          </div>
        </div>
      </Card>
    </div>
  );
}

function ShellPanel() {
  return (
    <div className="v2-panel">
      <Card title="Sidebar" note="240 px expanded, 64 px collapsed. Branding, overview, authorized apps, expandable menus, bottom account control.">
        <div className="v2-stack"><ShellMock /><ShellMock collapsed /></div>
        <p className="v2-hint" style={{ marginTop: 16 }}>Sidebar width: 240 px expanded / 64 px collapsed · nav row: 36 px · account control: 44 px touch target on mobile.</p>
      </Card>

      <div className="v2-grid v2-grid--two">
        <Card title="Header and search" note="56 px header; compact 200 × 34 search; standalone icon; Ctrl/Cmd+K affordance.">
          <div className="v2-row">
            <div className="v2-search-trigger"><Icon icon={Search01Icon} size={18} /><span>Search</span><kbd>⌘K</kbd></div>
            <button type="button" className="v2-icon-button" aria-label="Open search"><Icon icon={Search01Icon} size={20} /></button>
            <button type="button" className="v2-icon-button" aria-label="Notifications"><Icon icon={Notification01Icon} size={20} /></button>
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild><button type="button" className="v2-account-chip"><span className="v2-avatar">SH</span><span>Samira Hasan</span><Icon icon={ArrowDown01Icon} size={14} /></button></DropdownMenu.Trigger>
              <DropdownMenu.Portal><DropdownMenu.Content className="v2-menu-content" align="end" sideOffset={6}><AccountMenuContent /></DropdownMenu.Content></DropdownMenu.Portal>
            </DropdownMenu.Root>
          </div>
          <p className="v2-hint" style={{ marginTop: 16 }}>No company selector in the header. Workspace switching lives only in the account menu item “Switch workspace”.</p>
        </Card>
        <Card title="Account menu" note="My profile, Personal preferences, Switch workspace, Settings, Sign out.">
          <div className="v2-menu-static">
            <div className="v2-menu-label">Current workspace · QuanLinx Demo Group</div>
            <StaticMenuItem label="My profile" />
            <StaticMenuItem label="Personal preferences" />
            <StaticMenuItem label="Switch workspace" detail="Current: Demo Group" />
            <div className="v2-menu-separator" />
            <StaticMenuItem label="Settings" />
            <StaticMenuItem label="Sign out" danger />
          </div>
        </Card>
      </div>

      <Card title="Command palette" note="Linear-inspired grouping for authorized applications, records, settings, actions, and reports.">
        <div className="v2-command">
          <div className="v2-command__input-row"><Icon icon={Search01Icon} size={20} /><input className="v2-command__input" aria-label="Command palette search" placeholder="Search apps, records, settings, actions" defaultValue="order" /><span className="v2-command__kbd">ESC</span></div>
          <div className="v2-command__results">
            <section className="v2-command__group"><h3>Applications</h3><CommandResult title="Sales orders" detail="Authorized application · Sales" active /></section>
            <section className="v2-command__group"><h3>Records</h3><CommandResult title="SO-1042 · Mehrab Supply Demo" detail=" sales.order · Confirmed" /></section>
            <section className="v2-command__group"><h3>Settings</h3><CommandResult title="Users and access" detail="Organization settings" /></section>
            <section className="v2-command__group"><h3>Actions &amp; reports</h3><CommandResult title="Create quotation" detail="Sales action" /><CommandResult title="Monthly sales report" detail="Sales report" /></section>
          </div>
        </div>
      </Card>

      <Card title="Mobile composition" note="390 px base pattern with 44 px activation and navigation targets; workspace padding is 16 px below 640 px.">
        <div className="v2-phone">
          <div className="v2-phone__header"><strong>QuanLinx</strong><button type="button" className="v2-phone__search" aria-label="Open search"><Icon icon={Search01Icon} size={20} /></button></div>
          <div className="v2-phone__body"><h3>Business overview</h3><p>Primary apps remain reachable from the bottom navigation. Search activates as a compact icon.</p><div className="v2-metric-grid"><div className="v2-metric"><span>Open orders</span><strong className="v2-numeric">24</strong></div><div className="v2-metric"><span>Receivables</span><strong className="v2-numeric">184,500</strong></div></div></div>
          <nav className="v2-phone__nav" aria-label="Mobile primary navigation">
            <button type="button" className="v2-phone__nav-item is-active"><Icon icon={Home01Icon} size={20} /><span>Overview</span></button>
            <button type="button" className="v2-phone__nav-item"><Icon icon={Contact01Icon} size={20} /><span>Contacts</span></button>
            <button type="button" className="v2-phone__nav-item"><Icon icon={LayoutGridIcon} size={20} /><span>Apps</span></button>
            <button type="button" className="v2-phone__nav-item"><Icon icon={MoreHorizontalIcon} size={20} /><span>More</span></button>
          </nav>
        </div>
      </Card>
    </div>
  );
}

function SettingsPanel() {
  const organization = ["General", "Companies", "Users and access", "Invitations", "Roles and permissions", "Security", "Audit history"];
  return (
    <div className="v2-panel">
      <Card title="Settings destination" note="Settings opens from the account menu. Organization and Applications share one metadata-driven navigation model.">
        <div className="v2-settings-layout">
          <nav className="v2-settings-nav" aria-label="V2 settings navigation">
            <h3>Organization</h3>
            {organization.map((item) => <button type="button" className={`v2-settings-nav__item ${item === "General" ? "is-active" : ""}`} key={item}>{item}</button>)}
            <h3>Applications</h3>
            <button type="button" className="v2-settings-nav__item">Application Center</button>
            <button type="button" className="v2-settings-nav__item">Apps folder · 8 installed</button>
            <button type="button" className="v2-settings-nav__item v2-settings-nav__item--nested">Sales</button>
            <button type="button" className="v2-settings-nav__item v2-settings-nav__item--nested">Inventory</button>
            <button type="button" className="v2-settings-nav__item v2-settings-nav__item--nested">Point of Sale</button>
          </nav>
          <div>
            <div className="v2-tier-list" aria-label="Settings disclosure tiers">
              <button type="button" className="v2-tier is-active">Essential</button>
              <button type="button" className="v2-tier">Advanced</button>
              <button type="button" className="v2-tier">Technical</button>
            </div>
            <section className="v2-form-section">
              <div className="v2-form-section__header"><h3>General</h3><p>Essential identity and local preferences for this workspace.</p></div>
              <div className="v2-card__body">
                <div className="v2-setting-row"><div><strong>Workspace name</strong><p>Shown in navigation and account context.</p></div><input className="v2-input" defaultValue="QuanLinx Demo Group" /></div>
                <div className="v2-setting-row"><div><strong>Default currency</strong><p>Used for new records and reports.</p></div><select className="v2-select" defaultValue="pkr"><option value="pkr">PKR · Pakistani rupee</option><option value="usd">USD · US dollar</option></select></div>
                <div className="v2-setting-row"><div><strong>Locale and time zone</strong><p>Personal preferences can override this default.</p></div><label className="v2-toggle"><input type="checkbox" role="switch" defaultChecked /><span className="v2-toggle__track" aria-hidden="true" /><span>Use workspace default</span></label></div>
              </div>
            </section>
            <p className="v2-hint" style={{ marginTop: 16 }}>Categories, sections, groups, fields, dependencies, required roles, and advanced/technical tiers remain provider metadata; V2 changes presentation only.</p>
          </div>
        </div>
      </Card>
    </div>
  );
}

function AccessPanel() {
  return (
    <div className="v2-panel">
      <Card title="Authentication and access states" note="The V2 shell must be ready for these flows; Phase 01 documents their presentation, not a new authorization backend.">
        <div className="v2-auth-grid">
          <AuthCard title="Sign in">Email or username, password, MFA challenge, and optional database selection.</AuthCard>
          <AuthCard title="Create account">Administrator-invited account creation only; no public registration grants admin access.</AuthCard>
          <AuthCard title="Sign out">Account menu action clears the session and returns to sign in.</AuthCard>
          <AuthCard title="Invitations">Invite, accept, and activation links carry only the minimum context needed.</AuthCard>
          <AuthCard title="Activation">New accounts finish setup before receiving workspace privileges.</AuthCard>
          <AuthCard title="Password recovery">Neutral confirmation avoids disclosing whether an address exists.</AuthCard>
          <AuthCard title="Password reset">Reset token, new password, and confirmation state.</AuthCard>
          <AuthCard title="MFA">Six-digit challenge with a recovery-code alternative.</AuthCard>
          <AuthCard title="Recovery codes">Single-use codes remain user-managed and clearly labeled.</AuthCard>
          <AuthCard title="Session expiration">Expired sessions redirect to sign in with a short explanation.</AuthCard>
          <AuthCard title="Access denied">Roles and permissions explain what to request next.</AuthCard>
          <AuthCard title="Route protection">Authenticated and admin-only routes stay separated at the router boundary.</AuthCard>
        </div>
      </Card>
      <Card title="Provider seams to preserve" note="V2 must keep the existing typed boundaries and mock-data isolation.">
        <div className="v2-table-scroll"><table className="v2-table v2-table--compact">
          <thead><tr><th>Seam</th><th>Contract</th><th>V2 Phase 01 position</th></tr></thead>
          <tbody>
            <tr><td>Authentication</td><td>AuthenticationProvider</td><td>Presentation only; mock credentials remain local.</td></tr>
            <tr><td>Metadata</td><td>FieldProvider, ViewProvider, ModelProvider</td><td>No new field schema; controls follow metadata.</td></tr>
            <tr><td>Permissions</td><td>PermissionProvider, AdministrationProvider</td><td>No server enforcement is implied by this lab.</td></tr>
            <tr><td>Settings</td><td>SettingsCatalogProvider</td><td>Tiers are presentation grouping, not new storage.</td></tr>
            <tr><td>Navigation/search</td><td>NavigationProvider, SearchProvider</td><td>Command groups are a shell pattern, not new data.</td></tr>
          </tbody>
        </table></div>
      </Card>
    </div>
  );
}

export function SpectrumV2Page() {
  const [activeTab, setActiveTab] = useState<FoundationTab>("Foundations");

  return (
    <div className="spectrum-v2">
      <header className="v2-topbar">
        <div className="v2-topbar__brand"><strong>QuanLinx</strong><span className="v2-topbar__edition">Spectrum V2 · Phase 01</span></div>
        <div className="v2-topbar__actions">
          <button type="button" className="v2-search-trigger" aria-label="Open command palette"><Icon icon={Search01Icon} size={18} /><span>Search apps, records, settings</span><kbd>⌘K</kbd></button>
          <button type="button" className="v2-icon-button" aria-label="Notifications"><Icon icon={Notification01Icon} size={20} /></button>
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild><button type="button" className="v2-account-chip" aria-label="Open account menu"><span className="v2-avatar">SH</span><span>Samira Hasan</span><Icon icon={ArrowDown01Icon} size={14} /></button></DropdownMenu.Trigger>
            <DropdownMenu.Portal><DropdownMenu.Content className="v2-menu-content" align="end" sideOffset={6}><AccountMenuContent /></DropdownMenu.Content></DropdownMenu.Portal>
          </DropdownMenu.Root>
        </div>
      </header>
      <main className="v2-main">
        <div className="v2-page-head">
          <div>
            <p className="v2-eyebrow">Phase 01 · Distinctive Spectrum</p>
            <h1>Design foundations review</h1>
            <p>An isolated visual review of V2 tokens, components, shell patterns, settings, and access states. Production screens remain on Spectrum V1.0.</p>
          </div>
          <div className="v2-head-meta"><span className="v2-chip">Isolated lab</span><Link className="v2-text-link" to="/dev/component-lab">Back to Component Lab</Link></div>
        </div>

        <Tabs.Root className="v2-tabs" value={activeTab} onValueChange={(value) => setActiveTab(value as FoundationTab)}>
          <Tabs.List className="v2-tab-list" aria-label="Spectrum V2 review groups">
            {foundationTabs.map((tab) => <Tabs.Trigger className="v2-tab-trigger" key={tab} value={tab}>{tab}</Tabs.Trigger>)}
          </Tabs.List>
          <Tabs.Content value="Foundations"><FoundationsPanel /></Tabs.Content>
          <Tabs.Content value="Components"><ComponentsPanel /></Tabs.Content>
          <Tabs.Content value="Shell"><ShellPanel /></Tabs.Content>
          <Tabs.Content value="Settings"><SettingsPanel /></Tabs.Content>
          <Tabs.Content value="Access"><AccessPanel /></Tabs.Content>
        </Tabs.Root>

        <p className="v2-hint" style={{ marginTop: 24 }}>
          Review-only route: no mock data is authoritative, no Odoo connection is attempted, and no V2 class is applied to production screens.
        </p>
      </main>
    </div>
  );
}
