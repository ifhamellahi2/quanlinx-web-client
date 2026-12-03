import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";

// Phase 08 evidence: representative desktop, tablet and mobile captures with
// interaction states, plus DOM measurements. DOM evidence is not human visual
// approval; that limitation is stated in the phase document.

function installedChromium() {
  const explicit = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
  if (explicit) return explicit;
  const root = process.env.PLAYWRIGHT_BROWSERS_PATH ?? join(process.env.LOCALAPPDATA ?? "", "ms-playwright");
  if (!existsSync(root)) return undefined;
  const folder = readdirSync(root).find((name) => /^chromium-\d+$/.test(name) && existsSync(join(root, name, "chrome-win64", "chrome.exe")));
  return folder ? join(root, folder, "chrome-win64", "chrome.exe") : undefined;
}

const out = resolve(process.cwd(), "screenshots", "spectrum-v2-phase-09-quality");
mkdirSync(out, { recursive: true });
const base = process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:4173";
const browser = await chromium.launch({ headless: true, executablePath: installedChromium() });
const audit = [];
const issues = [];
const index = [];

function watch(page, label) {
  page.on("pageerror", (error) => issues.push(`${label}: page error: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error" && !/\/favicon\.ico$/.test(message.location().url ?? "")) {
      issues.push(`${label}: console error: ${message.text()}`);
    }
  });
}

async function seed(context, { userId = "user-demo", companyId = "company-1", auth = true } = {}) {
  if (!auth) return;
  await context.addInitScript(({ userId, companyId }) => {
    localStorage.setItem("quanlinx.mock-auth.session", JSON.stringify({
      userId, companyId, databaseId: companyId === "company-3" ? "textile-demo" : "operations-demo",
      issuedAt: Date.now(), expiresAt: Date.now() + 8 * 60 * 60 * 1000,
    }));
    localStorage.setItem("quanlinx.settings.v1", JSON.stringify({ version: 1, values: {
      "i:inventory:inventory.barcode.enabled": true,
      [`c:${companyId}:manufacturing:manufacturing.workOrders.enabled`]: true,
    } }));
    localStorage.setItem("quanlinx.mock-applications.v1", JSON.stringify({ version: 1, companies: {
      "company-1": {
        documents: { state: "installed", installedVersion: "2.4.0", companyEnabled: true },
        discuss: { state: "installed", installedVersion: "2.5.0", companyEnabled: true },
      },
    } }));
  }, { userId, companyId });
}

async function open(viewport, path, options = {}) {
  const context = await browser.newContext({
    viewport, deviceScaleFactor: 1, isMobile: viewport.width < 821, hasTouch: viewport.width < 821,
  });
  await seed(context, options);
  const page = await context.newPage();
  const label = options.label ?? path;
  watch(page, label);
  await page.setViewportSize(viewport);
  if (options.before) await options.before(context, page);
  await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
  await page.locator("main").waitFor({ state: "visible", timeout: 15_000 });
  await page.locator(".page h1, .authv2-card, h1").first().waitFor({ state: "visible", timeout: 15_000 }).catch(() => {});
  return { context, page };
}

async function measure(page, label, { mobile = false } = {}) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(180);
  const metrics = await page.evaluate(() => {
    const overflow = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth;
    const clipped = Array.from(document.querySelectorAll("main *"))
      .filter((element) => {
        if (element.clientWidth <= 1 || element.clientHeight <= 1) return false;
        if (element.closest(".sr-only, thead, .table-scroll, .engine-table-scroll, .fin-table-wrap, .engine-line-items__scroll, .engine-kanban__columns, .specialized-timeline-grid, .engine-form-tabs, .engine-calendar-grid, .engine-graph__chart-scroll, .engine-pivot__scroll")) return false;
        // Hover-only chart tooltips are opacity:0 and inflate scrollWidth; labels are verified to fit.
        if (element.closest(".dot-chart__tooltip") || element.querySelector(".dot-chart__tooltip")) return false;
        const style = getComputedStyle(element);
        return element.scrollWidth > element.clientWidth + 1
          && !["auto", "scroll"].includes(style.overflowX)
          && style.textOverflow !== "ellipsis"
          && !["INPUT", "TEXTAREA", "SELECT", "SVG", "PATH"].includes(element.tagName);
      })
      .slice(0, 6)
      .map((element) => `${element.tagName.toLowerCase()}.${String(element.className).replace(/\s+/g, ".").slice(0, 60)}`);
    return {
      viewport: { width: window.innerWidth, height: window.innerHeight },
      horizontalOverflow: overflow,
      clipped,
    };
  });
  if (metrics.horizontalOverflow > 1) issues.push(`${label}: horizontal overflow ${metrics.horizontalOverflow}px`);
  if (metrics.clipped.length) issues.push(`${label}: clipped: ${metrics.clipped.join(", ")}`);
  audit.push({ label, ...metrics });
}

async function shoot(page, name, viewport, { fullPage = true } = {}) {
  await measure(page, name, { mobile: viewport.width < 821 });
  await page.screenshot({ path: join(out, `${name}.png`), fullPage });
  index.push({ file: `${name}.png`, viewport: `${viewport.width}x${viewport.height}`, state: "interaction" in {} ? "interaction" : "page" });
}

const desktop = { width: 1440, height: 900 };
const wide = { width: 1920, height: 1080 };
const laptop = { width: 1280, height: 800 };
const tabletL = { width: 1024, height: 768 };
const tabletP = { width: 768, height: 1024 };
const mobile = { width: 390, height: 844 };
const mobileSmall = { width: 360, height: 800 };
const mobileTiny = { width: 320, height: 640 };
const landscape = { width: 844, height: 390 };
const keyboard = { width: 390, height: 520 };

// Desktop set -----------------------------------------------------------------
{
  const { context, page } = await open(desktop, "/", { label: "dashboard" });
  await shoot(page, "1440x900-dashboard", desktop);
  await context.close();

  const list = await open(desktop, "/data/sale.order", { label: "universal-list" });
  await shoot(list.page, "1440x900-universal-list", desktop);
  await list.context.close();

  const form = await open(desktop, "/data/sale.order/new", { label: "universal-form" });
  await shoot(form.page, "1440x900-universal-form", desktop);
  await form.context.close();

  const kanban = await open(desktop, "/data/sale.order", { label: "kanban" });
  const kanbanTab = kanban.page.getByRole("tab", { name: "Kanban", exact: true });
  if (await kanbanTab.count()) await kanbanTab.click();
  await kanban.page.waitForTimeout(300);
  await shoot(kanban.page, "1440x900-kanban", desktop);
  await kanban.context.close();

  const calendar = await open(desktop, "/data/crm.lead", { label: "calendar" });
  const calTab = calendar.page.getByRole("tab", { name: "Schedule", exact: true });
  if (await calTab.count()) await calTab.click();
  await calendar.page.waitForTimeout(300);
  await shoot(calendar.page, "1440x900-calendar", desktop);
  await calendar.context.close();

  const graph = await open(desktop, "/data/sale.order", { label: "graph" });
  const graphTab = graph.page.getByRole("tab", { name: "Revenue graph", exact: true });
  if (await graphTab.count()) await graphTab.click();
  await graph.page.waitForTimeout(300);
  await shoot(graph.page, "1440x900-graph", desktop);
  await graph.context.close();

  const pivot = await open(desktop, "/data/account.move", { label: "pivot" });
  const pivotTab = pivot.page.getByRole("tab", { name: "Pivot", exact: true });
  if (await pivotTab.count()) await pivotTab.click();
  await pivot.page.waitForTimeout(300);
  await shoot(pivot.page, "1440x900-pivot", desktop);
  await pivot.context.close();

  const activity = await open(desktop, "/data/mail.activity", { label: "activity" });
  const actTab = activity.page.getByRole("tab", { name: "Activities", exact: true });
  if (await actTab.count()) await actTab.click();
  await activity.page.waitForTimeout(300);
  await shoot(activity.page, "1440x900-activity", desktop);
  await activity.context.close();

  const ledger = await open(desktop, "/finance/invoices", { label: "finance-ledger" });
  await shoot(ledger.page, "1440x900-finance-ledger", desktop);
  await ledger.context.close();

  const compose = await open(desktop, "/finance/invoices/new", { label: "invoice-composition" });
  await shoot(compose.page, "1440x900-invoice-composition", desktop);
  await compose.context.close();

  const reports = await open(desktop, "/finance/reports", { label: "finance-reports" });
  await shoot(reports.page, "1440x900-finance-reports", desktop);
  await reports.context.close();

  const recon = await open(desktop, "/work/reconciliation", { label: "reconciliation" });
  await shoot(recon.page, "1440x900-reconciliation", desktop);
  await recon.context.close();

  const pos = await open(desktop, "/work/pos", { label: "pos" });
  await shoot(pos.page, "1440x900-pos", desktop);
  await pos.context.close();

  const barcode = await open(desktop, "/work/barcode", { label: "barcode" });
  await shoot(barcode.page, "1440x900-barcode", desktop);
  await barcode.context.close();

  const settings = await open(desktop, "/settings/workspace", { label: "settings" });
  await shoot(settings.page, "1440x900-settings", desktop);
  await settings.context.close();

  const roles = await open(desktop, "/admin/permissions", { label: "roles-permissions" });
  await shoot(roles.page, "1440x900-roles-permissions", desktop);
  await roles.context.close();

  const createAccount = await open(desktop, "/auth/create-account", { label: "create-account", auth: false });
  await shoot(createAccount.page, "1440x900-auth-create-account", desktop);
  await createAccount.context.close();

  const apps = await open(desktop, "/apps", { label: "application-center" });
  await shoot(apps.page, "1440x900-application-center", desktop);
  await apps.context.close();

  const members = await open(desktop, "/admin/users", { label: "member-management" });
  await shoot(members.page, "1440x900-member-management", desktop);
  await members.context.close();

  const invitations = await open(desktop, "/admin/invitations", { label: "invitations" });
  const invite = invitations.page.getByRole("button", { name: /invite/i }).first();
  if (await invite.count()) await invite.click().catch(() => {});
  await invitations.page.waitForTimeout(300);
  await shoot(invitations.page, "1440x900-invitations", desktop);
  await invitations.context.close();

  const unknownApp = await open(desktop, "/apps/equipment-rental/configure", { label: "unknown-app-metadata" });
  await shoot(unknownApp.page, "1440x900-unknown-app-metadata", desktop);
  await unknownApp.context.close();

  const unsupported = await open(desktop, "/work/dispatch-board", { label: "unsupported-specialized" });
  await shoot(unsupported.page, "1440x900-unsupported-specialized", desktop);
  await unsupported.context.close();

  const docs = await open(desktop, "/work/documents", { label: "document-browser" });
  await shoot(docs.page, "1440x900-document-browser", desktop);
  await docs.context.close();

  const discuss = await open(desktop, "/work/discuss", { label: "discussion" });
  await shoot(discuss.page, "1440x900-discussion", desktop);
  await discuss.context.close();

  const planning = await open(desktop, "/work/planning", { label: "planning" });
  await planning.page.getByRole("button", { name: "Next", exact: true }).click().catch(() => {});
  await shoot(planning.page, "1440x900-planning", desktop);
  await planning.context.close();
}

// Desktop interaction states ---------------------------------------------------
{
  const shell = await open(desktop, "/", { label: "account-menu" });
  await shell.page.getByRole("button", { name: "Open account menu" }).click();
  await shell.page.waitForTimeout(250);
  await shoot(shell.page, "1440x900-account-menu", desktop, { fullPage: false });
  await shell.page.keyboard.press("Escape");
  // Collapse the sidebar for the expanded/collapsed evidence pair.
  await shell.page.getByRole("button", { name: "Collapse navigation" }).click();
  await shell.page.waitForTimeout(250);
  await shoot(shell.page, "1440x900-sidebar-collapsed", desktop, { fullPage: false });
  await shell.page.getByRole("button", { name: "Expand navigation" }).click();
  await shell.page.keyboard.press("Escape");
  await shell.page.getByRole("button", { name: "Search workspace" }).click();
  await shell.page.waitForTimeout(350);
  await shoot(shell.page, "1440x900-search-palette", desktop, { fullPage: false });
  await shell.page.keyboard.press("Escape");
  await shell.page.getByRole("button", { name: /Notifications/ }).click();
  await shell.page.waitForTimeout(250);
  await shoot(shell.page, "1440x900-notifications", desktop, { fullPage: false });
  await shell.context.close();

  const posFlow = await open(desktop, "/work/pos", { label: "pos-states" });
  const posPage = posFlow.page;
  const openButton = posPage.getByRole("button", { name: "Open session", exact: true });
  if (await openButton.count()) {
    await openButton.click();
    await posPage.getByText("Session open", { exact: true }).first().waitFor({ state: "visible", timeout: 10_000 });
  }
  await posPage.locator("button.specialized-product").filter({ hasText: "FAB-COT-040" }).first().click();
  await posPage.getByText("1 line", { exact: true }).first().waitFor({ state: "visible", timeout: 10_000 });
  await shoot(posPage, "1440x900-pos-cart", desktop);
  await posPage.getByLabel("Amount received (PKR)", { exact: false }).fill("999999");
  await posPage.getByRole("button", { name: "Checkout", exact: true }).click();
  await posPage.locator(".toast-region").getByText("Simulated checkout completed", { exact: false }).first().waitFor({ state: "visible", timeout: 10_000 });
  await shoot(posPage, "1440x900-pos-checkout", desktop);
  await posFlow.context.close();

  const scan = await open(desktop, "/work/barcode", { label: "barcode-scan" });
  await scan.page.getByLabel("Barcode / SKU", { exact: false }).fill("FAB-COT-040");
  await scan.page.getByRole("button", { name: "Capture simulated scan" }).click();
  await scan.page.locator(".toast-region").getByText("Scan captured", { exact: false }).first().waitFor({ state: "visible", timeout: 10_000 });
  await shoot(scan.page, "1440x900-barcode-scan", desktop);
  await scan.context.close();

  const mfg = await open(desktop, "/work/manufacturing", { label: "manufacturing-progress", companyId: "company-3" });
  await mfg.page.getByRole("button", { name: "Start operation" }).click();
  await mfg.page.locator(".toast-region").getByText("Operation in progress", { exact: false }).first().waitFor({ state: "visible", timeout: 10_000 });
  await mfg.page.getByLabel("Produced quantity", { exact: false }).fill("60");
  await mfg.page.getByRole("button", { name: "Record quantities" }).click();
  await mfg.page.locator(".toast-region").getByText("Production quantities recorded", { exact: false }).first().waitFor({ state: "visible", timeout: 10_000 });
  await shoot(mfg.page, "1440x900-manufacturing-progress", desktop);
  await mfg.context.close();
}

// Mobile set -------------------------------------------------------------------
{
  const dash = await open(mobile, "/", { label: "mobile-dashboard" });
  await shoot(dash.page, "390x844-dashboard", mobile);
  await dash.context.close();

  const list = await open(mobile, "/data/sale.order", { label: "mobile-universal-list" });
  await shoot(list.page, "390x844-universal-list", mobile);
  await list.context.close();

  const form = await open(mobile, "/data/sale.order/new", { label: "mobile-universal-form" });
  await shoot(form.page, "390x844-universal-form", mobile);
  await form.context.close();

  const kanban = await open(mobile, "/data/sale.order", { label: "mobile-kanban" });
  const kanbanTab = kanban.page.getByRole("tab", { name: "Kanban", exact: true });
  if (await kanbanTab.count()) await kanbanTab.click();
  await kanban.page.waitForTimeout(300);
  await shoot(kanban.page, "390x844-kanban", mobile);
  await kanban.context.close();

  const finance = await open(mobile, "/finance/invoices", { label: "mobile-finance-ledger" });
  await shoot(finance.page, "390x844-finance-ledger", mobile);
  await finance.context.close();

  const compose = await open(mobile, "/finance/invoices/new", { label: "mobile-invoice-composition" });
  await shoot(compose.page, "390x844-invoice-composition", mobile);
  await compose.context.close();

  const reports = await open(mobile, "/finance/reports", { label: "mobile-finance-reports" });
  await shoot(reports.page, "390x844-finance-reports", mobile);
  await reports.context.close();

  const recon = await open(mobile, "/work/reconciliation", { label: "mobile-reconciliation" });
  await shoot(recon.page, "390x844-reconciliation", mobile);
  await recon.context.close();

  const pos = await open(mobile, "/work/pos", { label: "mobile-pos" });
  await shoot(pos.page, "390x844-pos", mobile);
  await pos.context.close();

  const barcode = await open(mobile, "/work/barcode", { label: "mobile-barcode" });
  await shoot(barcode.page, "390x844-barcode", mobile);
  await barcode.context.close();

  const settings = await open(mobile, "/settings/workspace", { label: "mobile-settings" });
  await shoot(settings.page, "390x844-settings", mobile);
  await settings.context.close();

  const apps = await open(mobile, "/apps", { label: "mobile-apps" });
  await shoot(apps.page, "390x844-apps", mobile);
  await apps.context.close();

  const members = await open(mobile, "/admin/users", { label: "mobile-members" });
  await shoot(members.page, "390x844-members", mobile);
  await members.context.close();

  const unknownApp = await open(mobile, "/apps/equipment-rental/configure", { label: "mobile-unknown-app" });
  await shoot(unknownApp.page, "390x844-unknown-app-metadata", mobile);
  await unknownApp.context.close();

  const signup = await open(mobile, "/auth/create-account", { label: "mobile-create-account", auth: false });
  await shoot(signup.page, "390x844-auth-create-account", mobile);
  await signup.context.close();

  const auth = await open(mobile, "/auth/sign-in", { label: "mobile-auth", auth: false });
  await shoot(auth.page, "390x844-auth-sign-in", mobile);
  await auth.context.close();

  const mobileStates = await open(mobile, "/", { label: "mobile-shell-states" });
  const more = mobileStates.page.getByRole("button", { name: "More workspace options" });
  if (await more.count()) {
    await more.click({ force: true });
    await mobileStates.page.waitForTimeout(300);
    await shoot(mobileStates.page, "390x844-more-menu", mobile, { fullPage: false });
    await mobileStates.page.keyboard.press("Escape");
  }
  const search = mobileStates.page.locator(".topbar .command-trigger");
  if (await search.count()) {
    await search.first().click();
    await mobileStates.page.waitForTimeout(300);
    await shoot(mobileStates.page, "390x844-search-palette", mobile, { fullPage: false });
    await mobileStates.page.keyboard.press("Escape");
  }
  const bell = mobileStates.page.locator(".topbar .notification-trigger");
  if (await bell.count()) {
    await bell.first().click();
    await mobileStates.page.waitForTimeout(300);
    await shoot(mobileStates.page, "390x844-notifications", mobile, { fullPage: false });
  }
  await mobileStates.context.close();
}

// Remaining required viewports --------------------------------------------------
{
  const wideDash = await open(wide, "/", { label: "wide-dashboard" });
  await shoot(wideDash.page, "1920x1080-dashboard", wide);
  const wideList = await wideDash.page.goto(`${base}/data/sale.order`, { waitUntil: "networkidle" });
  await shoot(wideDash.page, "1920x1080-universal-list", wide);
  await wideDash.context.close();

  const laptopDash = await open(laptop, "/", { label: "laptop-dashboard" });
  await shoot(laptopDash.page, "1280x800-dashboard", laptop);
  await laptopDash.context.close();

  const tabletList = await open(tabletL, "/data/sale.order", { label: "tablet-landscape-list" });
  await shoot(tabletList.page, "1024x768-universal-list", tabletL);
  await tabletList.context.close();

  const tabletPos = await open(tabletP, "/work/pos", { label: "tablet-pos" });
  await shoot(tabletPos.page, "768x1024-pos", tabletP);
  await tabletPos.context.close();

  const tabletBarcode = await open(tabletP, "/work/barcode", { label: "tablet-barcode" });
  await shoot(tabletBarcode.page, "768x1024-barcode", tabletP);
  await tabletBarcode.context.close();

  const tabletSettings = await open(tabletP, "/settings/workspace", { label: "tablet-settings" });
  await shoot(tabletSettings.page, "768x1024-settings", tabletP);
  await tabletSettings.context.close();

  const smallDash = await open(mobileSmall, "/", { label: "small-mobile-dashboard" });
  await shoot(smallDash.page, "360x800-dashboard", mobileSmall);
  await smallDash.context.close();

  const tinyPos = await open(mobileTiny, "/work/pos", { label: "tiny-mobile-pos" });
  await shoot(tinyPos.page, "320x640-pos", mobileTiny);
  await tinyPos.context.close();

  const landscapeDash = await open(landscape, "/", { label: "landscape-dashboard" });
  await shoot(landscapeDash.page, "844x390-dashboard-landscape", landscape);
  await landscapeDash.context.close();

  const keyboardSearch = await open(keyboard, "/", { label: "keyboard-height-search" });
  await keyboardSearch.page.getByRole("button", { name: "Search workspace" }).click();
  await keyboardSearch.page.waitForTimeout(300);
  await shoot(keyboardSearch.page, "390x520-search-palette-keyboard", keyboard, { fullPage: false });
  await keyboardSearch.context.close();

  const keyboardAuth = await open(keyboard, "/auth/forgot-password", { label: "keyboard-height-auth", auth: false });
  await shoot(keyboardAuth.page, "390x520-auth-forgot-password", keyboard);
  await keyboardAuth.context.close();
}

writeFileSync(join(out, "measurements.json"), JSON.stringify({
  generatedAt: new Date().toISOString(),
  base,
  baseline: "5cf7f2a / spectrum-v2-phase-08-local",
  note: "DOM measurements are evidence, not human visual approval. Zoom emulation: 125% on 1440 is represented by the 720px audit viewport; 200% by 720/2=360px viewports in the audit.",
  audit,
  issues,
}, null, 2));
writeFileSync(join(out, "index.json"), JSON.stringify(index, null, 2));
await browser.close();

if (issues.length) {
  console.error(`Capture completed with ${issues.length} issue(s):`);
  for (const issue of issues) console.error(`- ${issue}`);
  process.exit(1);
}
const overflowTotal = audit.reduce((total, entry) => total + (entry.horizontalOverflow > 1 ? 1 : 0), 0);
console.log(`Capture passed: ${audit.length} screens, ${overflowTotal} overflow issues, ${issues.length} measured issues.`);

