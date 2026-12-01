import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import * as Tabs from "@radix-ui/react-tabs";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import * as Popover from "@radix-ui/react-popover";
import * as Tooltip from "@radix-ui/react-tooltip";
import {
  Add01Icon,
  ArrowDown01Icon,
  CheckmarkCircle01Icon,
  MoreHorizontalIcon,
  UserCircleIcon,
} from "@hugeicons/core-free-icons";
import { Link } from "react-router-dom";
import { useProviders, useToast } from "../app/AppProviders";
import { Avatar, Badge, Button, Checkbox, EmptyState, IconButton, SelectField, Skeleton, Surface, TextArea, TextInput, Toggle } from "../components/ui/Primitives";
import { ConfirmationDialog, ContextActionMenu, ExpandableAction, FocusedModal, MiniWizard, TooltipText } from "../components/ui/Interactions";
import { Icon } from "../components/ui/Icon";
import { MultiSelectField } from "../components/ui/MultiSelectField";
import { PageTitle } from "../layouts/AppShell";
import { RegisteredField, type FieldValue } from "../engine/fields/field-registry";
import { FieldControl } from "../engine/fields/FieldControl";
import { widgetRegistry } from "../engine/registries";
import type { FieldDefinition as EngineFieldDefinition } from "../engine/contracts";
import type { FieldDefinition } from "../types/domain";

type LabSection = "Actions" | "Inputs" | "Display" | "Interactions" | "States" | "Field & Widget";
const sections: LabSection[] = ["Actions", "Inputs", "Display", "Interactions", "States", "Field & Widget"];

function isLabSection(value: string): value is LabSection {
  return sections.some((section) => section === value);
}

function SectionHeading({ title, note }: { title: string; note: string }) {
  return (
    <div className="showcase-section__heading">
      <div>
        <h2>{title}</h2>
        <p>{note}</p>
      </div>
    </div>
  );
}

function MetadataFieldDemo() {
  const providers = useProviders();
  const { data: fields = [] } = useQuery({
    queryKey: ["fields", "res.partner"],
    queryFn: () => providers.fields.listFields("res.partner"),
  });
  const [values, setValues] = useState<Record<string, FieldValue>>({
    name: "Ayesha Rahman",
    email: "ayesha@mehran.example",
    phone: "+92 300 000 0101",
    type: "Supplier",
    balance: 72500,
    supplier_code: "SUP-0102",
    statement_enabled: true,
    next_follow_up: "2026-12-05",
  });

  function updateField(field: FieldDefinition, value: FieldValue) {
    setValues((current) => ({ ...current, [field.name]: value }));
  }

  return (
    <div className="metadata-fields">
      {fields.map((field) => (
        <RegisteredField
          key={field.name}
          field={field}
          values={values}
          value={values[field.name]}
          onChange={(value) => updateField(field, value)}
        />
      ))}
      <p className="field__hint metadata-fields__note">Field order, labels, required/read-only state, and conditional visibility come from provider metadata.</p>
    </div>
  );
}

function FieldWidgetDemo() {
  const [values, setValues] = useState<Record<string, unknown>>({
    short_text: "Cotton fabric · 40s",
    precision_money: 184500.5,
    choice: "High",
    toggle: true,
    related: { id: "partner-1", name: "Mehran Trading Demo" },
    stage: "review",
    progress: 62,
    availability: 22,
    files: [{ id: "lab-file", name: "spec-sheet.pdf", size: 184320, type: "application/pdf", status: "demo-ready" }],
    discussion: [{ id: "lab-note", author: "Demo user", body: "Ready for review.", date: "2026-11-30T09:00:00.000Z", type: "note" }],
    lines: [{ product: { id: "product-1", name: "Cotton fabric · 40s" }, quantity: 2, unit_price: 2400, discount: 5 }],
    future: "Raw value preserved",
  });
  const productOptions = [{ value: "product-1", label: "Cotton fabric · 40s" }, { value: "product-2", label: "Wheat flour · 20kg" }];
  const examples: Array<{ field: EngineFieldDefinition; note: string; options?: Array<{ value: string; label: string }> }> = [
    { field: { name: "short_text", label: "Short text", type: "char", widget: "char", help: "Standard text widget with metadata help text." }, note: "Text / char" },
    { field: { name: "precision_money", label: "Amount (PKR)", type: "money", widget: "money", currency: "PKR", precision: 2, format: "currency" }, note: "PKR · 2 decimals" },
    { field: { name: "choice", label: "Choice", type: "selection", widget: "radio", options: [{ value: "Low", label: "Low" }, { value: "High", label: "High" }] }, note: "Radio selection" },
    { field: { name: "toggle", label: "Enabled", type: "boolean", widget: "toggle" }, note: "Boolean toggle" },
    { field: { name: "related", label: "Related contact", type: "many2one", widget: "many2one", relation: { model: "res.partner", labelField: "name", cardinality: "one" } }, options: [{ value: "partner-1", label: "Mehran Trading Demo" }, { value: "partner-2", label: "Crescent Looms Demo" }], note: "Search · clear · paginate" },
    { field: { name: "stage", label: "Stage", type: "status", widget: "status-bar", options: [{ value: "draft", label: "Draft" }, { value: "review", label: "Review", tone: "information" }, { value: "approved", label: "Approved", tone: "success" }] }, note: "Workflow status" },
    { field: { name: "progress", label: "Progress", type: "float", widget: "progress", format: "percentage" }, note: "Progress bar" },
    { field: { name: "availability", label: "Availability", type: "integer", widget: "stock-availability", context: { threshold: 30, unit: "units" } }, note: "Business indicator" },
    { field: { name: "files", label: "Documents", type: "attachment", widget: "files", context: { accept: ".pdf,.png" } }, note: "File validation · demo only" },
    { field: { name: "discussion", label: "Discussion", type: "text", widget: "comments" }, note: "Notes and mentions" },
    {
      field: {
        name: "lines",
        label: "Mock line items",
        type: "one2many",
        widget: "line-items",
        currency: "PKR",
        context: { taxRate: 17, discountField: "discount", subtotalField: "subtotal" },
        lineItemFields: [
          { name: "product", label: "Product", type: "many2one", relation: { model: "product.product", labelField: "name", cardinality: "one" } },
          { name: "quantity", label: "Quantity", type: "integer" },
          { name: "unit_price", label: "Unit price", type: "money" },
          { name: "discount", label: "Discount %", type: "percentage" },
          { name: "subtotal", label: "Line total", type: "money", readonly: true, compute: { operation: "multiply", fields: ["quantity", "unit_price"] } },
        ],
      },
      note: "Nested validation · mock totals",
    },
    { field: { name: "future", label: "Future widget", type: "char", widget: "hologram" }, note: "Visible fallback" },
  ];

  return (
    <div className="widget-lab">
      <p className="widget-lab__intro">
        {widgetRegistry.keys().length} registered widget keys resolve from metadata only. Unsupported keys keep their raw value; files and line totals stay in this browser and are never authoritative.
      </p>
      <div className="widget-lab__grid">
        {examples.map(({ field, note, options }) => (
          <Surface className="widget-lab__card" key={field.name}>
            <div className="widget-lab__heading"><strong>{field.label}</strong><span>{note}</span></div>
            <FieldControl
              field={field}
              value={values[field.name]}
              options={options}
              relationOptions={field.name === "lines" ? { product: productOptions } : undefined}
              onChange={(value) => setValues((current) => ({ ...current, [field.name]: value }))}
            />
          </Surface>
        ))}
        <Surface className="widget-lab__card">
          <div className="widget-lab__heading"><strong>Loading and read-only</strong><span>Explicit states</span></div>
          <FieldControl field={{ name: "loading", label: "Loading field", type: "char" }} value="" loading />
          <FieldControl field={{ name: "readonly", label: "Read-only field", type: "money", currency: "PKR" }} value={72500} readOnly />
        </Surface>
      </div>
    </div>
  );
}

export function ComponentLabPage() {
  const { showToast } = useToast();
  const [activeSection, setActiveSection] = useState<LabSection>("Actions");
  const [sampleQuery, setSampleQuery] = useState("");
  const [sampleSelect, setSampleSelect] = useState("customer");
  const [checked, setChecked] = useState(true);
  const [enabled, setEnabled] = useState(true);
  const [selectedRadio, setSelectedRadio] = useState("karachi");
  const [selectedSegments, setSelectedSegments] = useState(["crm"]);
  const [showLoading, setShowLoading] = useState(false);
  const [showValidation, setShowValidation] = useState(true);
  const [demoPage, setDemoPage] = useState(1);

  function showLoadingState() {
    setShowLoading(true);
    window.setTimeout(() => setShowLoading(false), 1200);
  }

  return (
    <div className="page">
      <PageTitle
        title="Component Lab"
        description="A working reference for the building blocks of your workspace."
        actions={
          <>
            <Badge tone="sage">DEMO DATA</Badge>
            <Link className="button button--secondary" to="/dev/spectrum-v2">Spectrum V2 review</Link>
            <Link className="button button--primary" to="/contacts/new">
              <Icon icon={Add01Icon} size={16} /> Create contact
            </Link>
          </>
        }
      />

      <div className="demo-banner">
        <span className="demo-banner__dot" />
        <p><strong>Demonstration workspace.</strong> Names, companies, and activity shown here are synthetic.</p>
        <span>Last updated just now</span>
      </div>

      <Tabs.Root
        className="lab-tabs"
        value={activeSection}
        onValueChange={(value) => { if (isLabSection(value)) setActiveSection(value); }}
      >
        <div className="showcase-toolbar">
          <Tabs.List className="section-switcher" aria-label="Component categories">
          {sections.map((section) => (
            <Tabs.Trigger
              className="section-switcher__trigger"
              key={section}
              value={section}
            >
              {section}
            </Tabs.Trigger>
          ))}
          </Tabs.List>
          <span className="showcase-toolbar__count">Spectrum V1.0 <span>·</span> 6 groups</span>
        </div>

      <Tabs.Content value="Actions">
        <div className="showcase-stack">
          <Surface className="showcase-panel">
            <SectionHeading title="Actions" note="Clear hierarchy for common, quiet, and destructive choices." />
            <div className="specimen-row">
              <div className="specimen-label"><strong>Buttons</strong><span>Primary, secondary, ghost, and danger</span></div>
              <div className="specimen-controls">
                <Button onClick={() => showToast("Changes saved", "This is a mock confirmation.")}>Save changes</Button>
                <Button variant="secondary" onClick={() => showToast("Draft saved")}>Secondary</Button>
                <Button variant="ghost" onClick={() => showToast("No changes made")}>Ghost action</Button>
                <Button variant="danger" onClick={() => showToast("Delete is disabled in this demo")}>Destructive</Button>
                <Button loading>Saving</Button>
                <Button disabled>Disabled</Button>
              </div>
            </div>
            <div className="specimen-row">
              <div className="specimen-label"><strong>Icon button</strong><span>Monochromatic, labeled controls</span></div>
              <div className="specimen-controls">
                <TooltipText label="Add a contact">
                  <IconButton label="Add contact" onClick={() => showToast("Create a contact", "Use the primary action above to open the form.")}>
                    <Icon icon={Add01Icon} />
                  </IconButton>
                </TooltipText>
                <span className="specimen-hint">Hover or keyboard-focus for a tooltip</span>
              </div>
            </div>
            <div className="specimen-row">
              <div className="specimen-label"><strong>Menus</strong><span>Focused action lists</span></div>
              <div className="specimen-controls">
                <DropdownMenu.Root>
                  <DropdownMenu.Trigger asChild><Button variant="secondary">More actions <Icon icon={ArrowDown01Icon} size={15} /></Button></DropdownMenu.Trigger>
                  <DropdownMenu.Portal>
                    <DropdownMenu.Content className="menu-content" align="start" sideOffset={6}>
                      <DropdownMenu.Item className="menu-item" onSelect={() => showToast("Record opened")}>Open record</DropdownMenu.Item>
                      <DropdownMenu.Item className="menu-item" onSelect={() => showToast("Link copied")}>Copy link</DropdownMenu.Item>
                      <DropdownMenu.Separator className="menu-separator" />
                      <DropdownMenu.Item className="menu-item menu-item--danger" onSelect={() => showToast("Delete is not available in the demo")}>Delete record</DropdownMenu.Item>
                    </DropdownMenu.Content>
                  </DropdownMenu.Portal>
                </DropdownMenu.Root>
                <ContextActionMenu>
                  <button className="context-target" type="button"><Icon icon={MoreHorizontalIcon} size={17} /> Right-click or press the context-menu key</button>
                </ContextActionMenu>
              </div>
            </div>
          </Surface>
        </div>
      </Tabs.Content>

      <Tabs.Content value="Inputs">
        <div className="showcase-stack">
          <Surface className="showcase-panel">
            <SectionHeading title="Inputs" note="Form controls with labels, focus, disabled, and validation states." />
            <div className="input-showcase-grid">
              <TextInput label="Search contacts" type="search" placeholder="Name, company, or email" value={sampleQuery} onChange={(event) => setSampleQuery(event.target.value)} />
              <TextInput label="Number of seats" type="number" min={1} defaultValue={12} />
              <TextInput label="Credit limit" type="number" inputMode="decimal" defaultValue="250000" hint="PKR · Displayed as demonstration data" />
              <TextInput label="Disabled input" defaultValue="Read only in this state" disabled />
              <TextInput label="Email address" type="email" placeholder="name@company.example" error={showValidation ? "Enter a valid email address." : undefined} />
              <SelectField
                label="Contact type"
                value={sampleSelect}
                onValueChange={setSampleSelect}
                options={[
                  { value: "customer", label: "Customer" },
                  { value: "supplier", label: "Supplier" },
                  { value: "both", label: "Customer & supplier" },
                ]}
              />
              <div className="field">
                <label className="field__label" htmlFor="sample-combobox">Company (combobox)</label>
                <input className="input" id="sample-combobox" list="company-options" placeholder="Choose or enter a company" />
                <datalist id="company-options"><option value="Mehrab Supply Demo" /><option value="Northstar Foods Demo" /><option value="Orbit Textile Demo" /></datalist>
              </div>
              <MultiSelectField
                label="Modules (multi-select)"
                value={selectedSegments}
                onChange={setSelectedSegments}
                options={[
                  { value: "crm", label: "CRM" },
                  { value: "sales", label: "Sales" },
                  { value: "inventory", label: "Inventory" },
                ]}
              />
              <TextInput label="Start date" type="date" defaultValue="2026-11-01" />
              <TextInput label="End date" type="date" defaultValue="2026-11-30" />
              <TextArea label="Internal note" placeholder="Add a short note for your team" rows={3} />
              <div className="field">
                <label className="field__label" htmlFor="file-upload">File upload</label>
                <input className="file-input" id="file-upload" type="file" accept=".pdf,.csv,.xlsx" onChange={(event) => event.target.files?.[0] && showToast("File selected", event.target.files[0].name)} />
                <span className="field__hint">PDF, CSV, or XLSX · local demo only</span>
              </div>
            </div>
            <div className="specimen-row specimen-row--compact">
              <div className="specimen-label"><strong>Checkbox & switch</strong><span>Native keyboard interactions</span></div>
              <div className="specimen-controls">
                <Checkbox label="Send a copy to me" checked={checked} onChange={setChecked} />
                <Toggle label="Enabled" checked={enabled} onChange={setEnabled} />
                <Toggle label="Disabled" checked={false} onChange={() => undefined} disabled />
              </div>
            </div>
            <div className="specimen-row specimen-row--compact">
              <div className="specimen-label"><strong>Radio group</strong><span>Choose a workspace location</span></div>
              <div className="radio-group" role="radiogroup" aria-label="Workspace location">
                {["karachi", "lahore", "islamabad"].map((city) => (
                  <label key={city}><input type="radio" name="location" value={city} checked={selectedRadio === city} onChange={() => setSelectedRadio(city)} /> <span>{city.charAt(0).toUpperCase() + city.slice(1)}</span></label>
                ))}
              </div>
            </div>
            <div className="specimen-row specimen-row--compact">
              <div className="specimen-label"><strong>Validation state</strong><span>Toggle the example feedback</span></div>
              <div className="specimen-controls"><Checkbox label="Show email error" checked={showValidation} onChange={setShowValidation} /></div>
            </div>
            <div className="metadata-demo">
              <SectionHeading title="Metadata-driven fields" note="The same field renderer maps provider metadata to controls." />
              <MetadataFieldDemo />
            </div>
          </Surface>
        </div>
      </Tabs.Content>

      <Tabs.Content value="Display">
        <div className="showcase-stack">
          <Surface className="showcase-panel">
            <SectionHeading title="Display" note="A quiet information hierarchy for common business data." />
            <div className="specimen-row">
              <div className="specimen-label"><strong>Status & category</strong><span>Color communicates meaning</span></div>
              <div className="specimen-controls badge-row">
                <Badge tone="success">Active</Badge><Badge tone="warning">Pending review</Badge>
                <Badge tone="danger">Overdue</Badge><Badge tone="info">Information</Badge>
                <Badge tone="iris">CRM</Badge><Badge tone="sky">Sales</Badge><Badge tone="sage">Inventory</Badge>
              </div>
            </div>
            <div className="specimen-row">
              <div className="specimen-label"><strong>Avatar</strong><span>Text initials, no decorative container</span></div>
              <div className="specimen-controls">
                <Avatar name="Samira Hasan" size="sm" /><Avatar name="Ayesha Rahman" /><Avatar name="Bilal Ahmed" size="lg" />
                <span className="specimen-hint">Samira Hasan · Workspace administrator</span>
              </div>
            </div>
            <div className="specimen-row">
              <div className="specimen-label"><strong>Progress & separator</strong><span>Simple, labeled feedback</span></div>
              <div className="specimen-controls progress-demo">
                <div className="progress-track" role="progressbar" aria-label="Importing contacts" aria-valuenow={68} aria-valuemin={0} aria-valuemax={100}>
                  <span style={{ width: "68%" }} />
                </div>
                <span>68% · Importing contacts</span>
              </div>
            </div>
            <hr className="separator" />
            <div className="specimen-row">
              <div className="specimen-label"><strong>Breadcrumbs</strong><span>Current location stays clear</span></div>
              <nav className="breadcrumbs" aria-label="Breadcrumb">
                <Link to="/">Workspace</Link><span aria-hidden="true">/</span><Link to="/contacts">Contacts</Link><span aria-hidden="true">/</span><strong>Contact details</strong>
              </nav>
            </div>
            <div className="specimen-row">
              <div className="specimen-label"><strong>Accordion</strong><span>Open only what you need</span></div>
              <details className="accordion">
                <summary>How does the mock provider work?</summary>
                <p>All records in this showcase are synthetic and stored in memory. No live Odoo connection is made.</p>
              </details>
            </div>
            <div className="specimen-row specimen-row--table">
              <div className="specimen-label"><strong>Table</strong><span>Compact, scannable, no default row selection</span></div>
              <div className="table-scroll">
                <table className="data-table specimen-table">
                  <thead><tr><th>Contact</th><th>Company</th><th>Type</th><th>Balance</th></tr></thead>
                  <tbody>
                    <tr><td><strong>Ayesha Rahman</strong><small>ayesha@mehran.example</small></td><td>Mehran Trading Demo</td><td><Badge tone="sage">Customer</Badge></td><td className="numeric">PKR 184,500</td></tr>
                    <tr><td><strong>Hamza Siddiqui</strong><small>hamza@crescent.example</small></td><td>Crescent Looms Demo</td><td><Badge tone="sky">Supplier</Badge></td><td className="numeric">PKR −72,500</td></tr>
                  </tbody>
                </table>
              </div>
            </div>
            <div className="specimen-row">
              <div className="specimen-label"><strong>Pagination</strong><span>Current position and total are explicit</span></div>
              <div className="pagination">
                <span>Showing {((demoPage - 1) * 2) + 1}–{Math.min(demoPage * 2, 10)} of 10</span>
                <div>
                  <Button variant="secondary" disabled={demoPage === 1} onClick={() => setDemoPage((page) => Math.max(1, page - 1))}>Previous</Button>
                  <span className="page-number">{demoPage} / 5</span>
                  <Button variant="secondary" disabled={demoPage === 5} onClick={() => setDemoPage((page) => Math.min(5, page + 1))}>Next</Button>
                </div>
              </div>
            </div>
          </Surface>
        </div>
      </Tabs.Content>

      <Tabs.Content value="Interactions">
        <div className="showcase-stack">
          <Surface className="showcase-panel">
            <SectionHeading title="Interactions" note="Focused tasks, inline detail, and small, reversible steps." />
            <div className="specimen-row">
              <div className="specimen-label"><strong>Focused modal</strong><span>For short, contained tasks</span></div>
              <div className="specimen-controls">
                <FocusedModal title="Quick note" trigger={<Button variant="secondary">Open focused dialog</Button>}>
                  <div className="dialog-form"><TextArea label="Note" placeholder="Write a short note" rows={3} /><Button onClick={() => showToast("Note saved", "Added to the demo record.")}>Save note</Button></div>
                </FocusedModal>
                <ConfirmationDialog
                  title="Archive this contact?"
                  description="The contact will be hidden from the active list. This demo does not change any live data."
                  confirmLabel="Archive contact"
                  trigger={<Button variant="ghost">Confirmation dialog</Button>}
                  onConfirm={() => showToast("Contact archived", "Demo state only; no live record was changed.")}
                />
              </div>
            </div>
            <div className="specimen-row">
              <div className="specimen-label"><strong>Popover & tooltip</strong><span>Contextual help without a drawer</span></div>
              <div className="specimen-controls">
                <Popover.Root>
                  <Popover.Trigger asChild><Button variant="secondary">Open popover <Icon icon={ArrowDown01Icon} size={15} /></Button></Popover.Trigger>
                  <Popover.Portal><Popover.Content className="popover-content" sideOffset={6}>Company settings and actions can appear here.<Popover.Arrow className="popover-arrow" /></Popover.Content></Popover.Portal>
                </Popover.Root>
                <Tooltip.Provider><Tooltip.Root><Tooltip.Trigger asChild><IconButton label="More information"><Icon icon={UserCircleIcon} /></IconButton></Tooltip.Trigger><Tooltip.Portal><Tooltip.Content className="tooltip-content" sideOffset={6}>User and role details</Tooltip.Content></Tooltip.Portal></Tooltip.Root></Tooltip.Provider>
              </div>
            </div>
            <div className="specimen-row">
              <div className="specimen-label"><strong>Inline expandable action</strong><span>Detail appears in context</span></div>
              <ExpandableAction title="Show account details">
                <div className="inline-detail"><span>Account owner</span><strong>Samira Hasan</strong><span>Company</span><strong>QuanLinx Demo Group</strong></div>
              </ExpandableAction>
            </div>
            <div className="specimen-row">
              <div className="specimen-label"><strong>Wizard</strong><span>Small two-step example</span></div>
              <MiniWizard />
            </div>
            <div className="specimen-row">
              <div className="specimen-label"><strong>Toast</strong><span>Temporary status feedback</span></div>
              <div className="specimen-controls"><Button variant="secondary" onClick={() => showToast("Changes saved", "Your demo workspace is up to date.")}>Show toast</Button></div>
            </div>
          </Surface>
        </div>
      </Tabs.Content>

      <Tabs.Content value="States">
        <div className="showcase-stack">
          <Surface className="showcase-panel">
            <SectionHeading title="System states" note="Every state explains what happened and what the user can do next." />
            <div className="state-grid">
              <div className="state-sample"><span className="state-sample__label">Loading</span><div className="skeleton-line"><Skeleton /><Skeleton /><Skeleton /></div><Skeleton className="skeleton--short" /></div>
              <div className="state-sample"><span className="state-sample__label">Empty</span><EmptyState title="No contacts yet" description="Create a contact to begin building this list." action={<Button onClick={() => showToast("Create a contact", "Use the primary action above to open the form.")}>Create contact</Button>} /></div>
              <div className="state-sample"><span className="state-sample__label">Error</span><div className="alert-state" role="alert"><strong>Couldn’t load records</strong><span>Check your connection, then try again.</span><button type="button" onClick={() => showToast("Retry requested", "This is a local demo.")}>Try again</button></div></div>
              <div className="state-sample"><span className="state-sample__label">Access denied</span><div className="access-state"><strong>You don’t have access to this view</strong><p>Ask a workspace administrator to review your permissions.</p></div></div>
              <div className="state-sample"><span className="state-sample__label">Offline</span><div className="offline-state"><span /> Offline · changes are not being sent</div></div>
              <div className="state-sample"><span className="state-sample__label">Read only</span><TextInput label="Company code" value="QLX-DEMO-01" readOnly hint="This field is managed by the system." /></div>
              <div className="state-sample"><span className="state-sample__label">Validation</span><TextInput label="Work email" value="samira@" readOnly error="Enter a complete email address." /></div>
              <div className="state-sample"><span className="state-sample__label">Disabled</span><Button disabled>Unavailable action</Button></div>
              <div className="state-sample"><span className="state-sample__label">Loading action</span><Button loading={showLoading} onClick={showLoadingState}>Try loading state</Button></div>
            </div>
          </Surface>
        </div>
      </Tabs.Content>

      <Tabs.Content value="Field & Widget">
        <div className="showcase-stack">
          <Surface className="showcase-panel">
            <SectionHeading title="Field & widget library" note="One metadata-driven renderer covers standard, relational, business, media and communication widgets." />
            <FieldWidgetDemo />
          </Surface>
        </div>
      </Tabs.Content>

      <div className="showcase-footer">
        <span><Icon icon={CheckmarkCircle01Icon} size={15} /> Interactive reference</span>
        <span>Components are demonstrated with synthetic records only</span>
        <Link to="/contacts">Explore the Contacts example <Icon icon={ArrowDown01Icon} size={14} /></Link>
      </div>
      <span className="sr-only" aria-live="polite">{sampleQuery ? `Sample search: ${sampleQuery}` : ""}</span>
      </Tabs.Root>
    </div>
  );
}
