import { applicationCatalog, applicationCatalogById } from "../applications/catalog";
import { APPLICATION_ROLES } from "../applications/contracts";
import type {
  SettingDefinition, SettingGroup, SettingOption, SettingScope, SettingSection,
  SettingType, SettingValue, SettingsCategory,
} from "./contracts";
import { parseSettingsCatalog } from "./schema";

type Extra = Partial<Omit<SettingDefinition, "id" | "label" | "description" | "type" | "scope" | "defaultValue">>;

const { admin, member } = APPLICATION_ROLES;
const ALL_ROLES = [admin, member];
const ADMIN_ONLY = [admin];

const options = (...entries: Array<[string, string]>): SettingOption[] => entries.map(([value, label]) => ({ value, label }));
const languages = options(["en", "English"], ["ur", "اردو (Urdu)"]);
const timezones = options(["Asia/Karachi", "Asia/Karachi (PKT)"], ["UTC", "UTC"]);
const currencies = options(["PKR", "PKR — Pakistani rupee"], ["USD", "USD — US dollar"], ["EUR", "EUR — Euro"]);
const dateFormats = options(["dd MMM yyyy", "dd MMM yyyy"], ["yyyy-MM-dd", "yyyy-MM-dd"], ["dd/MM/yyyy", "dd/MM/yyyy"]);
const timeFormats = options(["12h", "12-hour"], ["24h", "24-hour"]);
const numberFormats = options(["en-PK", "Pakistan (1,234.56)"], ["en-US", "US (1,234.56)"]);
const teams = options(["north", "North region team"], ["south", "South region team"], ["online", "Online team"]);
const warehouses = options(["karachi", "Karachi warehouse"], ["lahore", "Lahore store"], ["faisalabad", "Faisalabad plant"]);
const paymentTerms = options(["immediate", "Due on receipt"], ["net15", "Net 15 days"], ["net30", "Net 30 days"]);
const owners = options(["user-demo", "Demo Workspace User"], ["user-samira", "Samira Hasan"]);

function field(id: string, label: string, description: string, type: SettingType, scope: SettingScope, defaultValue: SettingValue, extra: Extra = {}): SettingDefinition {
  return { id, label, description, type, scope, defaultValue, resettable: true, ...extra };
}
const bool = (id: string, label: string, description: string, scope: SettingScope, defaultValue = false, extra: Extra = {}) => field(id, label, description, "boolean", scope, defaultValue, extra);
const text = (id: string, label: string, description: string, scope: SettingScope, defaultValue = "", extra: Extra = {}) => field(id, label, description, "text", scope, defaultValue, extra);
const longText = (id: string, label: string, description: string, scope: SettingScope, defaultValue = "", extra: Extra = {}) => field(id, label, description, "longText", scope, defaultValue, extra);
const number = (id: string, label: string, description: string, scope: SettingScope, defaultValue = 0, extra: Extra = {}) => field(id, label, description, "number", scope, defaultValue, extra);
const money = (id: string, label: string, description: string, scope: SettingScope, defaultValue = 0, extra: Extra = {}) => field(id, label, description, "money", scope, defaultValue, extra);
const percent = (id: string, label: string, description: string, scope: SettingScope, defaultValue = 0, extra: Extra = {}) => field(id, label, description, "percent", scope, defaultValue, extra);
const select = (id: string, label: string, description: string, scope: SettingScope, defaultValue: string, choices: SettingOption[], extra: Extra = {}) => field(id, label, description, "select", scope, defaultValue, { ...extra, options: choices });
const radio = (id: string, label: string, description: string, scope: SettingScope, defaultValue: string, choices: SettingOption[], extra: Extra = {}) => field(id, label, description, "radio", scope, defaultValue, { ...extra, options: choices });
const multi = (id: string, label: string, description: string, scope: SettingScope, defaultValue: string[], choices: SettingOption[], extra: Extra = {}) => field(id, label, description, "multiselect", scope, defaultValue, { ...extra, options: choices });
const relation = (id: string, label: string, description: string, scope: SettingScope, defaultValue: string, choices: SettingOption[], model: string, extra: Extra = {}) => field(id, label, description, "relation", scope, defaultValue, { ...extra, options: choices, relation: model });
const date = (id: string, label: string, description: string, scope: SettingScope, defaultValue: string, extra: Extra = {}) => field(id, label, description, "date", scope, defaultValue, extra);
const time = (id: string, label: string, description: string, scope: SettingScope, defaultValue: string, extra: Extra = {}) => field(id, label, description, "time", scope, defaultValue, extra);
const file = (id: string, label: string, description: string, scope: SettingScope, extra: Extra = {}) => field(id, label, description, "file", scope, null, extra);
const image = (id: string, label: string, description: string, scope: SettingScope, extra: Extra = {}) => field(id, label, description, "image", scope, null, extra);
const readonly = (id: string, label: string, description: string, scope: SettingScope, value: string, extra: Extra = {}) => field(id, label, description, "readonly", scope, value, { ...extra, readOnly: true });

const group = (id: string, label: string, fields: SettingDefinition[], extra: Partial<Omit<SettingGroup, "id" | "label" | "fields">> = {}): SettingGroup => ({ id, label, fields, ...extra });
const section = (id: string, label: string, groups: SettingGroup[], extra: Partial<Omit<SettingSection, "id" | "label" | "groups">> = {}): SettingSection => ({ id, label, groups, ...extra });

const when = (id: string, value: unknown) => ({ kind: "field" as const, field: id, operator: "eq" as const, value });

const generalCategories: SettingsCategory[] = [
  {
    id: "general", label: "General", description: "Organization, regional defaults, document appearance and communication concepts.", icon: "building",
    sections: [
      section("organization", "Organization information", [
        group("identity", "Identity", [
          text("general.organization.name", "Company name", "Displayed in the workspace and document previews.", "company", "Mehran Trading Demo", { required: true, validation: { minLength: 2, maxLength: 80 } }),
          image("general.organization.logo", "Company logo", "A mock image selection; no file is uploaded.", "company", { help: "The chosen file name is stored in this browser only." }),
          longText("general.organization.address", "Business address", "Used on illustrative document headers.", "company", "Plot 24, Industrial Avenue, Karachi"),
          select("general.organization.country", "Country", "Primary business country.", "company", "PK", options(["PK", "Pakistan"], ["AE", "United Arab Emirates"], ["GB", "United Kingdom"])),
          text("general.organization.state", "State or region", "Province or region.", "company", "Sindh"),
          text("general.organization.city", "City", "Business city.", "company", "Karachi"),
          text("general.organization.postalCode", "Postal code", "Postal or ZIP code.", "company", "74000"),
          text("general.organization.telephone", "Telephone", "Primary contact number.", "company", "+92 21 111 222 333"),
          text("general.organization.email", "Email", "Public business email address.", "company", "hello@example.com", { validation: { pattern: "^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$", message: "Enter a valid email address." } }),
          text("general.organization.website", "Website", "Public website address.", "company", "https://example.com"),
          text("general.organization.taxReference", "Tax registration reference", "Illustrative tax reference; no authority is contacted.", "company", "PK-TAX-1234567", { requiredWhen: when("general.organization.country", "PK"), warning: "Tax references are demonstration values only." }),
          text("general.organization.registrationReference", "Business registration reference", "Illustrative registration number.", "company", "REG-2026-001"),
        ]),
      ]),
      section("regional", "Regional preferences", [
        group("locale", "Locale and format", [
          select("general.regional.language", "Language", "Installation-wide default language.", "installation", "en", languages),
          select("general.regional.timezone", "Time zone", "Installation-wide default time zone.", "installation", "Asia/Karachi", timezones),
          select("general.regional.currency", "Currency", "Primary display currency. Future Odoo mapping is not verified.", "installation", "PKR", currencies, { warning: "PKR is the only authoritative display currency in this demo." }),
          select("general.regional.dateFormat", "Date format", "Default date display format.", "installation", "dd MMM yyyy", dateFormats),
          select("general.regional.timeFormat", "Time format", "Default time display format.", "installation", "12h", timeFormats),
          select("general.regional.numberFormat", "Number format", "Default numeric grouping.", "installation", "en-PK", numberFormats),
          date("general.regional.financialYearStart", "Financial year start", "Illustrative accounting period start.", "installation", "2026-07-01", { warning: "Future Odoo fiscal-year semantics are not verified." }),
        ], { actions: [{ id: "open-company-preferences", label: "Open company preferences", path: "/settings/company" }] }),
      ], { description: "Installation-wide defaults. Company and user preferences can override the experience." }),
      section("documents", "Business document preferences", [
        group("appearance", "Appearance", [
          image("general.documents.logo", "Document logo", "Mock logo used in document previews.", "company"),
          longText("general.documents.header", "Document header", "Static header text for illustrative documents.", "company", "Thank you for your business."),
          longText("general.documents.footer", "Document footer", "Static footer text for illustrative documents.", "company", "QuanLinx demo · not a tax invoice"),
          radio("general.documents.invoiceAppearance", "Invoice appearance", "Layout used by invoice previews.", "company", "standard", options(["standard", "Standard"], ["compact", "Compact"], ["detailed", "Detailed"])),
          radio("general.documents.quotationAppearance", "Quotation appearance", "Layout used by quotation previews.", "company", "standard", options(["standard", "Standard"], ["compact", "Compact"])),
          select("general.documents.paperFormat", "Paper format", "Illustrative print paper size.", "company", "A4", options(["A4", "A4"], ["letter", "US Letter"])),
          text("general.documents.numberingPrefix", "Reference prefix", "Prefix for demonstration document references.", "company", "QLX", { validation: { minLength: 2, maxLength: 10 } }),
          file("general.documents.letterhead", "Letterhead attachment", "A mock file selection; no upload occurs.", "company", { help: "Only the chosen file name is stored locally." }),
        ]),
      ]),
      section("communication", "Communication preferences", [
        group("reminders", "Reminders", [
          bool("general.communication.businessReminders", "Business reminders", "Show illustrative reminder activities.", "installation", true),
          bool("general.communication.activityReminders", "Activity reminders", "Show activity due-date prompts.", "installation", true),
          select("general.communication.digest", "Notification digest", "How often digest notifications are grouped.", "installation", "daily", options(["daily", "Daily"], ["weekly", "Weekly"], ["off", "Off"])),
          readonly("general.communication.emailConcept", "Email configuration concept", "Future configuration only; no message is sent.", "installation", "Mock SMTP concept · not connected"),
        ], { actions: [{ id: "open-notifications", label: "Open notification preferences", path: "/settings/notifications" }] }),
      ], { description: "No real email, SMS or external communication service is configured." }),
    ],
  },
  {
    id: "company", label: "Company preferences", description: "Values that apply only to the selected demonstration company.", scope: "company",
    sections: [
      section("defaults", "Company defaults", [
        group("operations", "Operating defaults", [
          relation("company.defaults.salesTeam", "Default sales team", "Used when creating mock sales records.", "company", "north", teams, "crm.team"),
          relation("company.defaults.warehouse", "Default warehouse", "Used by inventory placeholders.", "company", "karachi", warehouses, "stock.warehouse"),
          multi("company.defaults.workingDays", "Working days", "Days considered active for reminders.", "company", ["mon", "tue", "wed", "thu", "fri"], options(["mon", "Monday"], ["tue", "Tuesday"], ["wed", "Wednesday"], ["thu", "Thursday"], ["fri", "Friday"], ["sat", "Saturday"], ["sun", "Sunday"])),
          text("company.defaults.registrationNumber", "Local registration number", "Company-specific reference used in previews.", "company", "BL-0001"),
        ]),
      ]),
      section("dashboard", "Dashboard display", [
        group("widgets", "Widgets", [
          bool("company.dashboard.inventoryAlerts", "Inventory alert widget", "Show the inventory alert metric when inventory is installed.", "company", true),
          bool("company.dashboard.revenueWidget", "Revenue widgets", "Show revenue charts and totals when sales or accounting is installed.", "company", true),
          bool("company.dashboard.activityWidget", "Activity widget", "Show upcoming activity reminders.", "company", true),
        ], { actions: [{ id: "open-dashboard", label: "Open dashboard", path: "/" }] }),
      ]),
    ],
  },
  {
    id: "profile", label: "My profile", description: "Your personal identity details in this demonstration workspace.", scope: "user", requiredRoles: ALL_ROLES,
    sections: [
      section("profile", "Personal profile", [
        group("identity", "Identity", [
          text("profile.displayName", "Display name", "Personal display name; does not change the user record.", "user", "Demo Workspace User"),
          text("profile.jobTitle", "Job title", "Shown beside your name in demonstrations.", "user", "Operations lead"),
          text("profile.phone", "Contact number", "Personal contact number for mock activity.", "user", "+92 300 1234567"),
          image("profile.avatar", "Profile photo", "A mock image selection; no file is uploaded.", "user", { help: "Only the chosen file name is stored in this browser." }),
        ]),
      ]),
    ],
  },
  {
    id: "personal", label: "Personal preferences", description: "Personal workspace behaviour, isolated for each mock user.", scope: "user", requiredRoles: ALL_ROLES,
    sections: [
      section("workspace", "Workspace experience", [
        group("layout", "Layout", [
          radio("personal.listDensity", "List density", "Preferred density for list views.", "user", "comfortable", options(["comfortable", "Comfortable"], ["compact", "Compact"])),
          select("personal.defaultWorkspace", "Default workspace", "Page shown after sign-in.", "user", "/", options(["/", "Business overview"], ["/contacts", "Contacts"], ["/apps", "Application Center"])),
          multi("personal.shortcuts", "Navigation shortcuts", "Preferred shortcuts; visibility is simulated.", "user", ["dashboard", "contacts"], options(["dashboard", "Overview"], ["contacts", "Contacts"], ["apps", "Application Center"], ["settings", "Settings"])),
          bool("personal.reducedMotion", "Reduce motion", "Requests reduced animation where supported.", "user", false, { help: "A preference only; the design system does not add a new theme." }),
        ], { actions: [{ id: "open-user-notifications", label: "Open notification preferences", path: "/settings/notifications" }] }),
      ]),
    ],
  },
  {
    id: "regional", label: "Language & regional", description: "Personal language, time zone and formatting preferences.", scope: "user", requiredRoles: ALL_ROLES,
    sections: [
      section("locale", "Language and regional format", [
        group("formats", "Formats", [
          select("regional.language", "Preferred language", "Personal language preference.", "user", "en", languages),
          select("regional.timezone", "Preferred time zone", "Personal time zone preference.", "user", "Asia/Karachi", timezones),
          select("regional.dateFormat", "Preferred date format", "Personal date display format.", "user", "dd MMM yyyy", dateFormats),
          select("regional.timeFormat", "Preferred time format", "Personal time display format.", "user", "12h", timeFormats),
          select("regional.numberFormat", "Number format", "Preferred numeric grouping.", "user", "en-PK", numberFormats),
          select("regional.firstDay", "First day of week", "Used in calendar and date pickers.", "user", "monday", options(["monday", "Monday"], ["sunday", "Sunday"])),
        ]),
      ]),
    ],
  },
  {
    id: "account", label: "Account security", description: "Sign-in concepts for your personal account. No policy is enforced.", scope: "user", requiredRoles: ALL_ROLES,
    sections: [
      section("account", "Account security", [
        group("access", "Sign-in", [
          readonly("account.password.changed", "Password", "Managed by the demonstration sign-in flow; no password is stored here.", "user", "Mock password · last changed in this demo"),
          bool("account.twoFactor", "Two-factor verification", "Concept only; the mock sign-in flow is unchanged.", "user", false, { warning: "This does not enforce real two-factor authentication." }),
          bool("account.loginAlerts", "Sign-in alerts", "Concept only; no email is sent.", "user", true),
          readonly("account.sessions", "Active sessions", "Review mock sessions in Administration → Active sessions.", "user", "Mock entry point · no real sessions revoked"),
        ], { actions: [{ id: "open-account-sessions", label: "Review active sessions", path: "/admin/security/sessions" }] }),
      ]),
    ],
  },
  {
    id: "security", label: "Security", description: "Frontend security configuration concepts. No policy is enforced by these controls.", requiredRoles: ADMIN_ONLY,
    sections: [
      section("policies", "Policy concepts", [
        group("access", "Access", [
          number("security.password.minLength", "Minimum password length", "Illustrative password policy value.", "installation", 12, { validation: { min: 8, max: 64 } }),
          bool("security.password.requireNumbers", "Require numbers", "Illustrative complexity rule.", "installation", true),
          bool("security.twoFactor.required", "Require two-factor verification", "Concept only; the mock sign-in flow is unchanged.", "installation", false, { warning: "This does not enforce real two-factor authentication." }),
          number("security.session.expiryMinutes", "Session expiry (minutes)", "Illustrative session duration.", "installation", 60, { validation: { min: 5, max: 1440 } }),
          bool("security.session.loginNotifications", "Login notifications", "Concept only; no email is sent.", "installation", true),
          bool("security.recovery.allowCodes", "Allow recovery codes", "Concept only; demo recovery codes are fixed.", "installation", true),
          readonly("security.recovery.sessions", "Active session management", "Review mock sessions in Administration Center. Termination is simulated.", "installation", "Mock entry point · no real sessions revoked"),
        ], { actions: [
          { id: "open-sign-in", label: "Open sign-in demonstration", path: "/auth/sign-in" },
          { id: "open-admin-sessions", label: "Open active sessions", path: "/admin/security/sessions" },
        ] }),
      ], { requiredRoles: ADMIN_ONLY }),
    ],
  },
  {
    id: "notifications", label: "Notification settings", description: "Personal notification preferences. No messages are delivered.", scope: "user",
    sections: [
      section("channels", "Channels", [
        group("delivery", "Delivery concepts", [
          bool("notifications.inApp.approvals", "Approval notifications", "Show mock approval reminders.", "user", true),
          bool("notifications.inApp.reminders", "Business reminders", "Show due-date and stock reminders.", "user", true),
          bool("notifications.email.digest", "Email digest concept", "Illustrative preference only; no email is sent.", "user", false, { warning: "No external communication service is connected." }),
          select("notifications.quietHours.start", "Quiet hours start", "Illustrative quiet-hours boundary.", "user", "18:00", options(["18:00", "18:00"], ["20:00", "20:00"], ["off", "Off"])),
        ]),
      ]),
    ],
  },
  {
    id: "advanced", label: "Advanced configuration", description: "Installation-level advanced concepts and safe unsupported metadata fallbacks.", requiredRoles: ADMIN_ONLY,
    sections: [
      section("engine", "Configuration engine", [
        group("options", "Advanced options", [
          bool("advanced.metadata.strictValidation", "Strict metadata validation", "Reject invalid settings metadata at load time.", "installation", true),
          bool("advanced.metadata.showFallbacks", "Show unsupported metadata", "Display a visible fallback for unknown setting types.", "installation", true),
          number("advanced.cache.minutes", "Metadata cache (minutes)", "Illustrative cache duration for future integrations.", "installation", 30, { validation: { min: 0, max: 240 } }),
          field("advanced.extension.custom", "Custom extension", "Reserved for metadata supplied by a future integration.", "unsupported", "installation", "raw-value-preserved", { unsupportedType: "custom-extension", warning: "This field intentionally demonstrates an unsupported setting type." }),
        ], { advanced: true }),
      ], { requiredRoles: ADMIN_ONLY, description: "Progressive disclosure is used because these concepts are not product features." }),
    ],
  },
];

const appSettingSections: Record<string, SettingSection[]> = {
  sales: [section("configuration", "Sales configuration", [
    group("quotations", "Quotations", [
      number("sales.quotations.validityDays", "Quotation validity", "Number of days a mock quotation stays valid.", "company", 30, { validation: { min: 1, max: 365 } }),
      relation("sales.quotations.template", "Quotation template", "Default template for demonstration documents.", "company", "standard", options(["standard", "Standard quotation"], ["detailed", "Detailed quotation"]), "sale.quotation.template"),
      bool("sales.discounts.enabled", "Allow discounts", "Reveals supported discount fields in sales forms.", "company", false, { help: "Feature enablement is separate from installation and permissions." }),
      percent("sales.discounts.defaultPercent", "Default discount", "Default percentage when discounts are enabled.", "company", 5, { visibleWhen: when("sales.discounts.enabled", true), validation: { min: 0, max: 100 } }),
      bool("sales.priceLists.multiple", "Multiple price lists", "Enables illustrative price-list selection concepts.", "company", false),
      bool("sales.variants.enabled", "Product variants", "Shows variant concepts as configuration only.", "company", false),
    ], { actions: [{ id: "open-sales", label: "Open sales orders", path: "/data/sale.order" }] }),
    group("teams", "Teams and approvals", [
      relation("sales.teams.default", "Sales team", "Default team for mock records.", "company", "north", teams, "crm.team"),
      bool("sales.approvals.enabled", "Require sales approvals", "Reveals approval threshold and approver fields.", "company", false),
      money("sales.approvals.threshold", "Approval threshold", "Orders above this amount require approval in the demo.", "company", 250000, { visibleWhen: when("sales.approvals.enabled", true), validation: { min: 0 } }),
      relation("sales.approvals.approver", "Approver", "Approver used by demonstration workflows.", "company", "user-samira", owners, "res.users", { visibleWhen: when("sales.approvals.enabled", true), editableWhen: when("sales.approvals.enabled", true) }),
      bool("sales.online.enabled", "Online quotation concepts", "Concept only; no customer portal exists.", "installation", false, { warning: "No real online quotation capability is provided." }),
      number("sales.delivery.leadDays", "Delivery lead time", "Illustrative fulfilment lead time in days.", "company", 7, { validation: { min: 0, max: 90 } }),
      radio("sales.invoicing.preference", "Invoicing preference", "How sales documents are invoiced in the demo.", "company", "after_delivery", options(["after_delivery", "After delivery"], ["on_order", "On order confirmation"])),
    ]),
    group("preferences", "Personal sales view", [
      radio("sales.user.defaultView", "Default sales view", "Personal view preference.", "user", "list", options(["list", "List"], ["kanban", "Kanban"])),
    ], { advanced: true }),
  ])],
  crm: [section("configuration", "CRM configuration", [
    group("pipeline", "Pipeline", [
      bool("crm.leads.enabled", "Lead management", "Enable lead concepts in the mock workspace.", "company", true),
      bool("crm.opportunities.enabled", "Opportunity management", "Enable opportunity concepts.", "company", true),
      relation("crm.teams.default", "Sales team", "Default team for mock opportunities.", "company", "north", teams, "crm.team"),
      multi("crm.pipeline.stages", "Pipeline stages", "Stages shown in the demonstration pipeline.", "company", ["qualified", "proposal", "won"], options(["new", "New"], ["qualified", "Qualified"], ["proposal", "Proposal"], ["won", "Won"], ["lost", "Lost"])),
      radio("crm.assignment.mode", "Lead assignment", "Assignment concept for new mock leads.", "company", "round_robin", options(["round_robin", "Round robin"], ["manual", "Manual"])),
      bool("crm.reminders.enabled", "Activity reminders", "Show follow-up reminders on opportunities.", "user", true),
      multi("crm.lostReasons", "Lost opportunity reasons", "Reasons available in the mock pipeline.", "company", ["price", "timing"], options(["price", "Price"], ["timing", "Timing"], ["competitor", "Competitor"])),
      percent("crm.probability.default", "Default probability", "Default opportunity probability.", "company", 20, { validation: { min: 0, max: 100 } }),
      bool("crm.sourceTracking", "Lead source tracking", "Show source concepts on lead forms.", "company", true),
    ], { actions: [{ id: "open-crm", label: "Open CRM opportunities", path: "/data/crm.lead" }] }),
  ])],
  inventory: [section("configuration", "Inventory configuration", [
    group("tracking", "Tracking", [
      bool("inventory.warehouses.multiple", "Multiple warehouses", "Reveals warehouse selectors in supported forms.", "company", false),
      relation("inventory.warehouses.default", "Default warehouse", "Warehouse used when multiple warehouses are enabled.", "company", "karachi", warehouses, "stock.warehouse", { visibleWhen: when("inventory.warehouses.multiple", true), editableWhen: when("inventory.warehouses.multiple", true) }),
      bool("inventory.tracking.batches", "Batch and lot tracking", "Reveals batch fields and inventory navigation.", "company", false),
      bool("inventory.tracking.serials", "Serial number tracking", "Reveals serial number concepts in mock records.", "company", false),
      bool("inventory.tracking.expiration", "Expiration dates", "Requires batch tracking in this mock configuration.", "company", false, { requiresFeatures: [{ id: "inventory.tracking.batches", label: "Batch and lot tracking" }] }),
      date("inventory.tracking.referenceDate", "Reference expiration date", "Illustrative baseline for expiration previews.", "company", "2027-01-01", { visibleWhen: when("inventory.tracking.expiration", true) }),
    ], { actions: [{ id: "open-inventory", label: "Open inventory positions", path: "/data/stock.quant" }] }),
    group("operations", "Operations", [
      bool("inventory.reorder.enabled", "Reordering rules", "Show reorder suggestions in the demo.", "company", true),
      multi("inventory.routes", "Inventory routes", "Illustrative stock routes.", "company", ["receive", "deliver"], options(["receive", "Receive"], ["deliver", "Deliver"], ["transfer", "Internal transfer"])),
      select("inventory.uom", "Unit of measure", "Primary unit used in mock stock records.", "company", "units", options(["units", "Units"], ["kg", "Kilograms"], ["boxes", "Boxes"])),
      bool("inventory.packaging", "Packaging", "Show packaging concepts on product forms.", "company", false),
      bool("inventory.barcode.enabled", "Barcode functionality", "Illustrative barcode field support.", "installation", false),
      select("inventory.storage.preference", "Storage preference", "Preferred putaway concept.", "company", "fixed", options(["fixed", "Fixed locations"], ["dynamic", "Dynamic locations"])),
      radio("inventory.valuation.method", "Valuation concept", "Illustrative valuation method; no financial calculation changes.", "installation", "standard", options(["standard", "Standard cost"], ["average", "Average cost"]), { warning: "No authoritative accounting calculation is performed." }),
      bool("inventory.reservations.automatic", "Automatic reservations", "Automatically reserve stock in the mock workflow.", "company", false, { conflictsWith: [{ id: "inventory.reservations.manual", label: "Manual reservations" }] }),
      bool("inventory.reservations.manual", "Manual reservations", "Reserve stock manually in the mock workflow.", "company", false, { conflictsWith: [{ id: "inventory.reservations.automatic", label: "Automatic reservations" }] }),
    ]),
  ])],
  purchase: [section("configuration", "Purchase configuration", [
    group("approvals", "Approvals", [
      bool("purchase.approvals.enabled", "Require purchase approvals", "Reveals approval threshold and workflow concepts.", "company", false),
      money("purchase.approvals.threshold", "Approval threshold", "Orders above this amount require approval.", "company", 100000, { visibleWhen: when("purchase.approvals.enabled", true), validation: { min: 0 } }),
      bool("purchase.priceLists.vendor", "Vendor price lists", "Enable vendor-specific price-list concepts.", "company", false),
      bool("purchase.agreements.enabled", "Purchase agreements", "Enable agreement concepts for mock suppliers.", "company", false),
      radio("purchase.procurement.mode", "Procurement preference", "Preferred mock procurement flow.", "company", "purchase", options(["purchase", "Purchase orders"], ["drop_ship", "Drop shipping"])),
      multi("purchase.warnings", "Purchase warnings", "Warnings shown on mock purchase forms.", "company", [], options(["late", "Late delivery"], ["price", "Price change"], ["quality", "Quality hold"])),
      readonly("purchase.supplier.concept", "Supplier configuration", "Supplier master data remains in Contacts.", "company", "Shared contact registry"),
      text("purchase.documents.prefix", "Document prefix", "Prefix for mock purchase references.", "company", "PO-2026"),
    ], { actions: [{ id: "open-purchases", label: "Open purchase orders", path: "/data/purchase.order" }] }),
  ])],
  accounting: [section("configuration", "Accounting configuration", [
    group("currency", "Currency", [
      select("accounting.currency.primary", "Primary currency", "Installation-wide display currency concept.", "installation", "PKR", currencies, { warning: "No live exchange rate or tax authority is consulted." }),
      bool("accounting.currency.additional", "Additional currencies", "Enables secondary currency concepts.", "installation", false),
      select("accounting.currency.secondary", "Secondary currency", "Illustrative secondary display currency.", "installation", "USD", currencies, { visibleWhen: when("accounting.currency.additional", true), editableWhen: when("accounting.currency.additional", true) }),
    ]),
    group("documents", "Accounting documents", [
      relation("accounting.paymentTerms.default", "Payment terms", "Default terms for mock invoices and bills.", "company", "net30", paymentTerms, "account.payment.term"),
      multi("accounting.paymentMethods", "Payment methods", "Methods available in demonstration records.", "company", ["bank", "cash"], options(["bank", "Bank transfer"], ["cash", "Cash"], ["online", "Online payment"])),
      readonly("accounting.tax.concept", "Tax configuration concept", "Tax rules are illustrative and will be validated during Odoo integration.", "installation", "Mock tax mapping · no compliance", { warning: "Not authoritative tax configuration." }),
      bool("accounting.analytic.enabled", "Analytic accounting", "Show analytic concept fields in forms.", "company", false),
      text("accounting.invoicePrefix", "Invoice numbering prefix", "Prefix for mock invoice references.", "company", "INV-2026"),
      multi("accounting.journals", "Journals", "Journals available in the demonstration.", "company", ["sales", "purchase"], options(["sales", "Sales journal"], ["purchase", "Purchase journal"], ["bank", "Bank journal"])),
      select("accounting.financialYear", "Financial year", "Illustrative accounting period.", "company", "jul2026", options(["jul2026", "July 2026 – June 2027"], ["jan2026", "January – December 2026"])),
      bool("accounting.reminders.enabled", "Outstanding payment reminders", "Show overdue receivable reminders.", "company", true),
      bool("accounting.invoiceApproval.enabled", "Invoice approval concept", "Illustrative approval step for mock invoices.", "company", false),
    ], { actions: [{ id: "open-invoices", label: "Open invoices", path: "/data/account.move" }] }),
    group("preferences", "Personal reporting", [
      radio("accounting.user.reportLayout", "Report layout", "Personal report display preference.", "user", "summary", options(["summary", "Summary"], ["detailed", "Detailed"])),
    ], { advanced: true }),
  ])],
  invoicing: [section("configuration", "Invoicing configuration", [
    group("invoices", "Invoices", [
      text("invoicing.numberPrefix", "Invoice prefix", "Prefix for illustrative invoice numbers.", "company", "INV-2026"),
      bool("invoicing.approvals.enabled", "Invoice approval concept", "Requires an additional review step in mock records.", "company", false),
      bool("invoicing.reminders.enabled", "Outstanding reminders", "Show overdue invoice reminders.", "company", true),
      readonly("invoicing.accountingLink", "Accounting link", "Accounting must be installed for realistic totals.", "company", "Illustrative link to accounting"),
    ], { actions: [{ id: "open-invoices", label: "Open invoices", path: "/data/account.move" }] }),
  ])],
  manufacturing: [section("configuration", "Manufacturing configuration", [
    group("production", "Production", [
      bool("manufacturing.bom.enabled", "Bills of materials", "Enable BOM concepts on product forms.", "company", true),
      bool("manufacturing.workOrders.enabled", "Work orders", "Reveals work-order navigation in the mock workspace.", "company", false),
      multi("manufacturing.workCenters", "Work centers", "Centres available in demonstration orders.", "company", ["cutting", "packing"], options(["cutting", "Cutting"], ["sewing", "Sewing"], ["packing", "Packing"])),
      number("manufacturing.planning.horizon", "Planning horizon", "Illustrative planning window in days.", "company", 14, { validation: { min: 1, max: 180 } }),
      multi("manufacturing.routes", "Manufacturing routes", "Routes available in mock orders.", "company", ["make_to_stock"], options(["make_to_stock", "Make to stock"], ["make_to_order", "Make to order"])),
      radio("manufacturing.materialAvailability", "Material availability", "How materials are checked in the demo.", "company", "check", options(["check", "Check availability"], ["ignore", "Informational only"])),
      bool("manufacturing.byProducts", "By-products", "Show by-product concepts on orders.", "company", false),
      bool("manufacturing.tracking", "Production tracking", "Show detailed production history concepts.", "company", true),
      bool("manufacturing.qualityInspection.enabled", "Quality inspection concepts", "Requires work orders in this mock configuration.", "company", false, { requiresFeatures: [{ id: "manufacturing.workOrders.enabled", label: "Work orders" }] }),
      bool("manufacturing.maintenanceIntegration", "Maintenance integration", "Conceptual link only; no maintenance workflows are executed.", "company", false, { warning: "No real integration is performed." }),
    ], { actions: [{ id: "open-manufacturing", label: "Open manufacturing orders", path: "/data/mrp.production" }] }),
  ])],
  employees: [section("configuration", "Human resources", [
    group("people", "Employees", [
      multi("employees.departments", "Departments", "Departments available in mock HR records.", "company", ["operations", "sales"], options(["operations", "Operations"], ["sales", "Sales"], ["finance", "Finance"])),
      bool("employees.attendance.enabled", "Attendance tracking", "Show attendance concepts when installed.", "company", true),
      relation("employees.schedules.default", "Working schedule", "Default mock working schedule.", "company", "standard", options(["standard", "Standard 9–5"], ["flex", "Flexible"]), "hr.schedule"),
      relation("employees.leavePolicies.default", "Leave policy", "Default leave policy concept.", "company", "standard", options(["standard", "Standard leave"], ["custom", "Custom leave"]), "hr.leave.policy"),
      bool("employees.expenses.enabled", "Employee expenses", "Enable expense concepts for employees.", "company", false),
      bool("employees.timesheets.enabled", "Timesheets", "Enable timesheet concepts.", "company", false),
      readonly("employees.payroll.concept", "Payroll concept", "Payroll figures are illustrative and not statutory.", "installation", "Mock payroll concept", { warning: "Community feature availability is not verified." }),
    ]),
  ], { requiredRoles: ADMIN_ONLY })],
  attendance: [section("configuration", "Attendance", [
    group("shifts", "Shifts", [
      time("attendance.checkIn", "Default check-in", "Illustrative check-in time.", "company", "09:00"),
      time("attendance.checkOut", "Default check-out", "Illustrative check-out time.", "company", "17:00"),
      number("attendance.graceMinutes", "Grace period", "Minutes allowed before a late marker.", "company", 10, { validation: { min: 0, max: 120 } }),
      multi("attendance.shifts", "Shifts", "Shifts available in mock attendance records.", "company", ["morning"], options(["morning", "Morning"], ["evening", "Evening"])),
    ]),
  ])],
  "time-off": [section("configuration", "Time off", [
    group("policies", "Leave policies", [
      relation("time-off.policy.default", "Default policy", "Policy used by mock leave requests.", "company", "standard", options(["standard", "Standard leave"], ["unpaid", "Unpaid leave"]), "hr.leave.policy"),
      bool("time-off.accrual.enabled", "Leave accrual", "Show accrual concepts in previews.", "company", false),
      bool("time-off.carryForward", "Carry forward", "Allow illustrative carry-forward balances.", "company", false),
      bool("time-off.approvals.required", "Approval required", "Require approval in mock leave workflows.", "company", true),
    ]),
  ])],
  recruitment: [section("configuration", "Recruitment", [
    group("hiring", "Hiring", [
      multi("recruitment.stages", "Pipeline stages", "Stages for mock applicants.", "company", ["applied", "interview"], options(["applied", "Applied"], ["interview", "Interview"], ["offer", "Offer"], ["hired", "Hired"])),
      multi("recruitment.sources", "Applicant sources", "Sources tracked in demonstration records.", "company", ["referral"], options(["referral", "Referral"], ["website", "Website"], ["agency", "Agency"])),
      bool("recruitment.interviewReminders", "Interview reminders", "Show interview reminders.", "user", true),
    ]),
  ])],
  payroll: [section("configuration", "Payroll", [
    group("cycles", "Payroll concepts", [
      bool("payroll.enabled", "Payroll concepts", "Illustrative switch; no payslip is calculated.", "company", false, { warning: "Payroll figures are not authoritative and cannot be used for statutory filing." }),
      multi("payroll.components", "Salary components", "Components shown in mock payslips.", "company", ["basic"], options(["basic", "Basic salary"], ["allowance", "Allowance"], ["deduction", "Deduction"])),
      select("payroll.cycle", "Payroll cycle", "Illustrative payroll period.", "company", "monthly", options(["monthly", "Monthly"], ["weekly", "Weekly"])),
      readonly("payroll.statutoryConcept", "Statutory configuration", "Reserved for future integration.", "installation", "Not implemented"),
    ]),
  ], { requiredRoles: ADMIN_ONLY })],
  "point-of-sale": [section("configuration", "Point of Sale", [
    group("sessions", "Sessions", [
      bool("point-of-sale.sessions.enabled", "Session summaries", "Show daily session summaries.", "company", true),
      multi("point-of-sale.paymentMethods", "Payment methods", "Methods available at the mock counter.", "company", ["cash", "card"], options(["cash", "Cash"], ["card", "Card"], ["wallet", "Wallet"])),
      text("point-of-sale.receiptPrefix", "Receipt prefix", "Prefix for demonstration receipts.", "company", "POS-2026"),
      readonly("point-of-sale.offlineConcept", "Offline operation", "Concept only; no offline service exists.", "installation", "Mock concept"),
    ]),
  ])],
  projects: [section("configuration", "Projects", [
    group("tasks", "Tasks", [
      relation("projects.template.default", "Project template", "Template for mock projects.", "company", "standard", options(["standard", "Standard project"], ["phased", "Phased project"]), "project.template"),
      multi("projects.taskStages", "Task stages", "Stages available on project boards.", "company", ["todo", "doing"], options(["todo", "To do"], ["doing", "In progress"], ["done", "Done"])),
      bool("projects.billable", "Billable tasks", "Show billable concepts on mock tasks.", "company", false),
    ]),
  ])],
  timesheets: [section("configuration", "Timesheets", [
    group("hours", "Hours", [
      bool("timesheets.approvals.required", "Approval required", "Require approval in mock timesheet workflows.", "company", true),
      number("timesheets.hoursPerWeek", "Hours per week", "Expected weekly hours.", "company", 40, { validation: { min: 1, max: 80 } }),
    ]),
  ])],
  expenses: [section("configuration", "Expenses", [
    group("reports", "Expense reports", [
      bool("expenses.approvals.required", "Approval required", "Require approval in mock expense reports.", "company", true),
      money("expenses.reviewLimit", "Review threshold", "Reports above this amount are flagged for review.", "company", 50000, { validation: { min: 0 } }),
      multi("expenses.categories", "Categories", "Categories available in mock reports.", "company", ["travel"], options(["travel", "Travel"], ["meals", "Meals"], ["supplies", "Supplies"])),
    ]),
  ])],
  maintenance: [section("configuration", "Maintenance", [
    group("equipment", "Equipment", [
      relation("maintenance.equipment.default", "Default equipment", "Equipment used in mock requests.", "company", "vehicle-1", options(["vehicle-1", "Demo vehicle 1"], ["vehicle-2", "Demo vehicle 2"]), "maintenance.equipment"),
      bool("maintenance.preventive", "Preventive maintenance", "Show preventive maintenance concepts.", "company", false),
      bool("maintenance.reminders", "Maintenance reminders", "Show due-date reminders.", "user", true),
    ]),
  ])],
  documents: [section("configuration", "Documents", [
    group("library", "Document library", [
      multi("documents.categories", "Categories", "Categories for mock document records.", "company", ["invoices"], options(["invoices", "Invoices"], ["contracts", "Contracts"], ["hr", "HR documents"])),
      number("documents.retentionDays", "Retention concept", "Illustrative retention period in days.", "installation", 365, { validation: { min: 1, max: 3650 }, warning: "No retention policy is enforced." }),
    ]),
  ])],
  "quality-management": [section("configuration", "Quality management", [
    group("checks", "Quality checks", [
      bool("quality-management.checks.enabled", "Quality checks", "Show check concepts on mock records.", "company", false),
      multi("quality-management.stages", "Inspection stages", "Stages available in demonstration checks.", "company", ["receiving"], options(["receiving", "Receiving"], ["in_process", "In process"], ["final", "Final"])),
    ]),
  ])],
  barcode: [section("configuration", "Barcode", [
    group("formats", "Formats", [
      multi("barcode.formats", "Supported formats", "Illustrative barcode formats.", "installation", ["code128"], options(["code128", "Code 128"], ["ean13", "EAN-13"], ["qr", "QR"])),
      readonly("barcode.scannerConcept", "Scanner integration", "Concept only; no scanner is connected.", "installation", "Mock scanner concept"),
    ]),
  ])],
  reporting: [section("configuration", "Reporting", [
    group("reports", "Reports", [
      select("reporting.defaultReport", "Default report", "Report opened from the dashboard link.", "user", "revenue", options(["revenue", "Revenue overview"], ["stock", "Stock summary"], ["sales", "Sales by category"])),
      bool("reporting.scheduledDelivery", "Scheduled delivery concept", "Illustrative scheduling only; nothing is sent.", "installation", false, { warning: "No report is generated or delivered." }),
    ]),
  ], { requiredRoles: ADMIN_ONLY })],
  calendar: [section("configuration", "Calendar", [
    group("views", "Calendar", [
      time("calendar.workingHours.start", "Working day start", "Illustrative working-hours boundary.", "user", "09:00"),
      select("calendar.defaultView", "Default view", "Personal calendar view preference.", "user", "week", options(["day", "Day"], ["week", "Week"], ["month", "Month"])),
    ]),
  ])],
  discuss: [section("configuration", "Discuss", [
    group("channels", "Channels", [
      multi("discuss.channels", "Pinned channels", "Preferred channels in the mock workspace.", "user", ["general"], options(["general", "General"], ["sales", "Sales"], ["operations", "Operations"])),
      bool("discuss.mentions", "Mention reminders", "Show mention reminders.", "user", true),
    ]),
  ])],
  fleet: [section("configuration", "Fleet", [
    group("vehicles", "Vehicles", [
      relation("fleet.vehicle.default", "Default vehicle", "Vehicle used in mock fleet records.", "company", "vehicle-1", options(["vehicle-1", "Demo vehicle 1"], ["vehicle-2", "Demo vehicle 2"]), "fleet.vehicle"),
      bool("fleet.maintenanceReminders", "Maintenance reminders", "Show vehicle maintenance reminders.", "user", true),
    ]),
  ])],
  contacts: [section("configuration", "Contacts", [
    group("records", "Contact records", [
      relation("contacts.owner.default", "Default owner", "Owner assigned to new mock contacts.", "company", "user-demo", owners, "res.users"),
      bool("contacts.duplicateWarning", "Duplicate warning", "Show illustrative duplicate-contact warnings.", "company", true),
      select("contacts.addressFormat", "Address format", "Preferred address display format.", "company", "standard", options(["standard", "Standard"], ["compact", "Compact"])),
    ]),
  ])],
  "equipment-rental": [section("configuration", "Equipment rental configuration", [
    group("agreements", "Rental agreements", [
      number("rental.defaultDurationDays", "Default rental duration", "Days proposed for a new rental agreement.", "company", 7, { validation: { min: 1, max: 365 } }),
      money("rental.deposit", "Security deposit", "Illustrative deposit requested with each agreement.", "company", 25000, { validation: { min: 0 } }),
      percent("rental.lateFee", "Late return fee", "Percentage applied after the agreed return date.", "company", 10, { validation: { min: 0, max: 100 } }),
      bool("rental.contractRequired", "Require a signed agreement", "Reveals the agreement confirmation step in mock handovers.", "company", true),
      relation("rental.pickupLocation", "Default pickup location", "Location proposed when an agreement starts.", "company", "karachi", warehouses, "stock.warehouse"),
      select("rental.handoverMode", "Handover mode", "How equipment is handed to the renter.", "company", "pickup", options(["pickup", "Customer pickup"], ["delivery", "Delivery"], ["onsite", "On-site handover"])),
      multi("rental.equipmentCategories", "Equipment categories", "Categories available in the rental catalogue.", "company", ["tools"], options(["tools", "Tools"], ["vehicles", "Vehicles"], ["events", "Event equipment"])),
      field("rental.scheduleWidget", "Availability schedule", "Metadata supplied by the rental integration using a widget this client does not implement.", "unsupported", "company", "week-grid", { unsupportedType: "rental-week-grid", warning: "The definition and its stored value are preserved for a future integration." }),
    ], { actions: [{ id: "open-rental", label: "Open rental agreements", path: "/pending/rental-agreements" }] }),
  ])],
};

function applicationSections(applicationId: string, name: string): SettingSection[] {
  const configured = appSettingSections[applicationId];
  if (configured) return configured;
  return [section("general", "Configuration concepts", [
    group("options", "Options", [
      bool(`${applicationId}.enabled`, `Enable ${name} concepts`, "Illustrative capability switch for future integration.", "company", true, { warning: "This is a configuration concept, not a verified backend capability." }),
      text(`${applicationId}.notes`, "Configuration notes", "Local notes for this mock application.", "company", ""),
    ]),
  ])];
}

const applicationCategories: SettingsCategory[] = applicationCatalog
  .filter((application) => !application.platform)
  .map((application) => ({
    id: `application.${application.id}`,
    label: application.name,
    description: application.description,
    icon: application.icon,
    applicationId: application.id,
    requiredRoles: application.permissionRequirements.configureRoles,
    sections: applicationSections(application.id, application.name),
  }));

export const settingsCatalog = parseSettingsCatalog([...generalCategories, ...applicationCategories]);

export const settingsFieldsById = new Map(
  settingsCatalog.flatMap((category) => category.sections.flatMap((sectionDef) =>
    sectionDef.groups.flatMap((groupDef) => groupDef.fields.map((setting) => [setting.id, setting] as const)))),
);

export const settingsCategoryByFieldId = new Map(
  settingsCatalog.flatMap((category) => category.sections.flatMap((sectionDef) =>
    sectionDef.groups.flatMap((groupDef) => groupDef.fields.map((setting) => [setting.id, category] as const)))),
);

export function defaultSettingValues(): Record<string, SettingValue> {
  const values: Record<string, SettingValue> = {};
  for (const [id, setting] of settingsFieldsById) {
    values[id] = Array.isArray(setting.defaultValue) ? [...setting.defaultValue] : setting.defaultValue;
  }
  return values;
}

export function settingSectionForApplication(applicationId: string): SettingSection | undefined {
  return applicationCategories.find((category) => category.applicationId === applicationId)?.sections[0];
}

export function settingsCategoryForApplication(applicationId: string): SettingsCategory | undefined {
  return applicationCategories.find((category) => category.applicationId === applicationId);
}

export function applicationConfigureRoles(applicationId: string): string[] {
  return applicationCatalogById.get(applicationId)?.permissionRequirements.configureRoles ?? ALL_ROLES;
}
