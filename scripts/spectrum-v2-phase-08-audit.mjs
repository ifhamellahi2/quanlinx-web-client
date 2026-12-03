import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

// Phase 08 audit: measure every interface family at the required viewports and
// record concrete defects (overflow, clipped nodes, small touch targets, tiny
// text) before any implementation work.

function installedChromium() {
  const explicit = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
  if (explicit) return explicit;
  const root = process.env.PLAYWRIGHT_BROWSERS_PATH ?? join(process.env.LOCALAPPDATA ?? "", "ms-playwright");
  if (!existsSync(root)) return undefined;
  const folder = readdirSync(root).find((name) => /^chromium-\d+$/.test(name) && existsSync(join(root, name, "chrome-win64", "chrome.exe")));
  return folder ? join(root, folder, "chrome-win64", "chrome.exe") : undefined;
}

const out = "screenshots/spectrum-v2-phase-08-responsive";
mkdirSync(out, { recursive: true });
const base = process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:4173";
const browser = await chromium.launch({ headless: true, executablePath: installedChromium() });
const audit = [];

const viewports = [
  { width: 1920, height: 1080, label: "1920x1080", mobile: false },
  { width: 1440, height: 900, label: "1440x900", mobile: false },
  { width: 1280, height: 800, label: "1280x800", mobile: false },
  { width: 1024, height: 768, label: "1024x768", mobile: false },
  { width: 768, height: 1024, label: "768x1024", mobile: true },
  { width: 390, height: 844, label: "390x844", mobile: true },
  { width: 360, height: 800, label: "360x800", mobile: true },
  { width: 320, height: 640, label: "320x640", mobile: true },
  { width: 844, height: 390, label: "844x390-landscape", mobile: true },
  { width: 720, height: 900, label: "720x900-zoom125", mobile: false, zoom: "125% on 1440 emulated as 720px viewport" },
  { width: 390, height: 520, label: "390x520-keyboard", mobile: true, zoom: "reduced viewport height for open mobile keyboard" },
];

const routes = [
  { path: "/auth/sign-in", family: "auth", noAuth: true },
  { path: "/auth/forgot-password", family: "auth", noAuth: true },
  { path: "/", family: "dashboard" },
  { path: "/data/sale.order", family: "universal-list" },
  { path: "/data/res.partner", family: "universal-list" },
  { path: "/data/sale.order?view=sale.order-kanban", family: "kanban", tab: "Kanban" },
  { path: "/data/sale.order?view=sale.order-graph", family: "graph", tab: "Revenue graph" },
  { path: "/data/crm.lead?view=crm.lead-calendar", family: "calendar", tab: "Schedule" },
  { path: "/data/account.move?view=account.move-pivot", family: "pivot", tab: "Pivot" },
  { path: "/data/mail.activity?view=mail.activity-activity", family: "activity", tab: "Activities" },
  { path: "/data/sale.order/new", family: "universal-form" },
  { path: "/finance", family: "finance" },
  { path: "/finance/invoices", family: "finance" },
  { path: "/finance/invoices/new", family: "finance" },
  { path: "/finance/reports", family: "finance" },
  { path: "/work/reconciliation", family: "specialized" },
  { path: "/work/pos", family: "specialized" },
  { path: "/work/barcode", family: "specialized" },
  { path: "/work/manufacturing", family: "specialized" },
  { path: "/work/documents", family: "specialized" },
  { path: "/work/discuss", family: "specialized" },
  { path: "/work/planning", family: "specialized" },
  { path: "/work/import", family: "specialized" },
  { path: "/work/export", family: "specialized" },
  { path: "/work/previews", family: "specialized" },
  { path: "/work/customize", family: "specialized" },
  { path: "/settings", family: "settings" },
  { path: "/settings/workspace", family: "settings" },
  { path: "/apps", family: "settings" },
  { path: "/apps/equipment-rental/configure", family: "settings" },
  { path: "/admin/users", family: "settings" },
  { path: "/admin/invitations", family: "settings" },
];

async function seed(context, { noAuth = false } = {}) {
  if (noAuth) return;
  await context.addInitScript(() => {
    localStorage.setItem("quanlinx.mock-auth.session", JSON.stringify({
      userId: "user-demo", companyId: "company-1", databaseId: "operations-demo",
      issuedAt: Date.now(), expiresAt: Date.now() + 8 * 60 * 60 * 1000,
    }));
    localStorage.setItem("quanlinx.settings.v1", JSON.stringify({ version: 1, values: {
      "i:inventory:inventory.barcode.enabled": true,
      "c:company-1:manufacturing:manufacturing.workOrders.enabled": true,
    } }));
    localStorage.setItem("quanlinx.mock-applications.v1", JSON.stringify({ version: 1, companies: {
      "company-1": {
        documents: { state: "installed", installedVersion: "2.4.0", companyEnabled: true },
        discuss: { state: "installed", installedVersion: "2.5.0", companyEnabled: true },
      },
    } }));
  });
}

for (const viewport of viewports) {
  for (const route of routes) {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      deviceScaleFactor: 1, isMobile: viewport.mobile, hasTouch: viewport.mobile,
    });
    await seed(context, { noAuth: route.noAuth });
    const page = await context.newPage();
    page.on("pageerror", (error) => audit.push({ viewport: viewport.label, route: route.path, issue: `page error: ${error.message}` }));
    try {
      await page.goto(`${base}${route.path}`, { waitUntil: "networkidle", timeout: 20_000 });
      await page.locator("main").waitFor({ state: "visible", timeout: 10_000 });
      if (route.tab) {
        const tab = page.getByRole("tab", { name: route.tab, exact: true });
        if (await tab.count()) await tab.click().catch(() => audit.push({ viewport: viewport.label, route: route.path, issue: `tab ${route.tab} failed to activate` }));
      }
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(120);
      const metrics = await page.evaluate(() => {
        const issues = [];
        const overflow = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth;
        if (overflow > 1) issues.push(`page overflow ${overflow}px`);
        const inContainedScroll = (element) => Boolean(element.closest(".table-scroll, .engine-table-scroll, .engine-line-items__scroll, .specialized-timeline-grid, .engine-kanban__columns, .engine-form-tabs, .engine-calendar-grid, .fin-table-wrap, [style*='overflow-x'], [style*='overflow: auto']"));
        const clipped = [];
        const smallControls = [];
        const tinyText = [];
        const mobile = window.innerWidth < 821;
        const minimum = mobile ? 44 : 32;
        for (const element of document.querySelectorAll("main button, main a, main input, main select, main [role='combobox'], main [role='tab']")) {
          const rect = element.getBoundingClientRect();
          if (rect.width <= 0 || rect.height <= 0) continue;
          if (element.closest(".sr-only")) continue;
          const style = getComputedStyle(element);
          if (style.visibility === "hidden" || style.display === "none") continue;
          if (rect.right > window.innerWidth + 1 || rect.left < -1) {
            if (!inContainedScroll(element)) clipped.push(`${element.tagName.toLowerCase()}:${(element.textContent ?? "").trim().slice(0, 24)}`);
          }
          const interactive = element.matches("button, a, [role='combobox'], [role='tab'], select");
          if (interactive && rect.height < minimum && !element.closest("thead, .specialized-cart, .specialized-wizard, .command-palette, .spectrum-v2-menu")) {
            smallControls.push(`${element.tagName.toLowerCase()}:${rect.height}px:${(element.getAttribute("aria-label") ?? element.textContent ?? "").trim().slice(0, 24)}`);
          }
          const textNode = Array.from(element.childNodes).find((node) => node.nodeType === 3 && node.textContent?.trim());
          if (textNode && Number.parseFloat(style.fontSize) < 11) {
            tinyText.push(`${element.tagName.toLowerCase()}:${style.fontSize}:${(element.textContent ?? "").trim().slice(0, 24)}`);
          }
        }
        if (clipped.length) issues.push(`offscreen: ${clipped.slice(0, 4).join(" | ")}`);
        if (smallControls.length) issues.push(`small controls: ${smallControls.slice(0, 4).join(" | ")}`);
        if (tinyText.length) issues.push(`tiny text: ${tinyText.slice(0, 4).join(" | ")}`);
        const tables = Array.from(document.querySelectorAll("main table"));
        const unconstrained = tables.filter((table) => {
          const rect = table.getBoundingClientRect();
          return rect.width > window.innerWidth + 1 && !table.closest(".table-scroll, .engine-table-scroll, .engine-line-items__scroll, [style*='overflow']");
        }).length;
        if (unconstrained) issues.push(`${unconstrained} table(s) wider than viewport without scroll container`);
        return issues;
      });
      for (const issue of metrics) audit.push({ viewport: viewport.label, route: route.path, issue });
    } catch (error) {
      audit.push({ viewport: viewport.label, route: route.path, issue: `navigation failed: ${error instanceof Error ? error.message.split("\n")[0] : String(error)}` });
    }
    await context.close();
  }
}

await browser.close();
const problems = audit.filter((entry) => entry.issue);
writeFileSync(join(out, "audit.json"), JSON.stringify({ generatedAt: new Date().toISOString(), base, note: "Measurement audit; DOM evidence only, not human visual approval.", entries: audit }, null, 2));

const summary = new Map();
for (const entry of problems) {
  const key = `${entry.route} @ ${entry.viewport}`;
  summary.set(key, (summary.get(key) ?? 0) + 1);
}
console.log(`Audit complete: ${problems.length} issue(s) across ${viewports.length} viewports × ${routes.length} routes.`);
const byFamily = new Map();
for (const entry of problems) {
  const family = (routes.find((route) => route.path === entry.route)?.family ?? "unknown");
  byFamily.set(family, (byFamily.get(family) ?? 0) + 1);
}
console.log("By family:", [...byFamily.entries()].map(([family, count]) => `${family}=${count}`).join(", "));
const uniqueIssues = new Map();
for (const entry of problems) {
  const normalized = entry.issue.replace(/\d+px/g, "Npx");
  uniqueIssues.set(`${entry.route} @ ${entry.viewport} :: ${normalized}`, entry.issue);
}
console.log("Distinct issues:");
for (const [key, value] of [...uniqueIssues.entries()].slice(0, 60)) console.log(`- ${key}`);
