import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";

// Phase 09.1 before/after evidence with account-menu geometry checks.
// Usage: node scripts/spectrum-v2-phase-09-1-capture.mjs [before|after]

function installedChromium() {
  const explicit = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
  if (explicit) return explicit;
  const root = process.env.PLAYWRIGHT_BROWSERS_PATH ?? join(process.env.LOCALAPPDATA ?? "", "ms-playwright");
  if (!existsSync(root)) return undefined;
  const folder = readdirSync(root).find((name) => /^chromium-\d+$/.test(name) && existsSync(join(root, name, "chrome-win64", "chrome.exe")));
  return folder ? join(root, folder, "chrome-win64", "chrome.exe") : undefined;
}

const phase = process.argv[2] === "after" ? "after" : "before";
const out = resolve(process.cwd(), "screenshots", "spectrum-v2-phase-09-1-polish", phase);
mkdirSync(out, { recursive: true });
const base = process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:4173";
const browser = await chromium.launch({ headless: true, executablePath: installedChromium() });
const issues = [];
const geometry = [];
const index = [];

function watch(page, label) {
  page.on("pageerror", (error) => issues.push(`${label}: page error: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error" && !/\/favicon\.ico$/.test(message.location().url ?? "")) issues.push(`${label}: console error: ${message.text()}`);
  });
}

async function seed(context, { auth = true } = {}) {
  if (!auth) return;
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

async function open(viewport, path, { auth = true } = {}) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, isMobile: viewport.width < 821, hasTouch: viewport.width < 821 });
  await seed(context, { auth });
  const page = await context.newPage();
  watch(page, path);
  await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
  await page.locator("main").waitFor({ state: "visible", timeout: 15_000 });
  return { context, page };
}

async function shoot(page, name, { fullPage = true } = {}) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(200);
  const overflow = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth);
  if (overflow > 1) issues.push(`${name}: horizontal overflow ${overflow}px`);
  await page.screenshot({ path: join(out, `${name}.png`), fullPage });
  index.push({ file: `${name}.png`, kind: "screenshot" });
}

const desktop = { width: 1440, height: 900 };
const mobile = { width: 390, height: 844 };

// Auth -----------------------------------------------------------------------
{
  const { context, page } = await open(desktop, "/auth/sign-in", { auth: false });
  await shoot(page, "sign-in");
  const demo = page.getByRole("button", { name: /demo access/i });
  if (await demo.count()) {
    await demo.first().click();
    await page.waitForTimeout(250);
    await shoot(page, "sign-in-demo-expanded");
  }
  await context.close();
  const create = await open(desktop, "/auth/create-account", { auth: false });
  await shoot(create.page, "create-account");
  await create.context.close();
  const mobileAuth = await open(mobile, "/auth/sign-in", { auth: false });
  await shoot(mobileAuth.page, "mobile-sign-in");
  await mobileAuth.context.close();
}

// Dashboard ------------------------------------------------------------------
{
  const { context, page } = await open(desktop, "/");
  await shoot(page, "dashboard-upper", { fullPage: false });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(300);
  await shoot(page, "dashboard-lower", { fullPage: false });
  await page.evaluate(() => window.scrollTo(0, 0));
  const chart = page.locator(".dot-chart").first();
  if (await chart.count()) {
    const column = page.locator(".dot-chart__column").nth(2);
    if (await column.count()) await column.hover().catch(() => {});
    await page.waitForTimeout(250);
    const box = await chart.boundingBox();
    if (box) await page.screenshot({ path: join(out, "revenue-chart.png"), clip: { x: Math.max(0, box.x - 12), y: Math.max(0, box.y - 40), width: Math.min(box.width + 24, 1440), height: box.height + 52 } });
    index.push({ file: "revenue-chart.png", kind: "screenshot" });
  }
  await context.close();

  const mobileDash = await open(mobile, "/");
  await shoot(mobileDash.page, "mobile-dashboard");
  await mobileDash.context.close();
}

// Account menu geometry -------------------------------------------------------
async function accountMenuEvidence({ viewport, prefix }) {
  const { context, page } = await open(viewport, "/");
  await page.getByRole("button", { name: "Open account menu" }).click();
  await page.waitForTimeout(300);
  const rows = await page.evaluate(() => {
    const result = [];
    for (const item of document.querySelectorAll(".spectrum-v2-menu [role='menuitem'], .spectrum-v2-menu .menu-item")) {
      const label = item.querySelector(".menu-item__label");
      const icon = label?.querySelector("svg");
      const text = label?.querySelector("span");
      if (!label || !icon || !text) continue;
      const i = icon.getBoundingClientRect();
      const t = text.getBoundingClientRect();
      const row = item.getBoundingClientRect();
      result.push({
        label: text.textContent.trim().slice(0, 32),
        rowHeight: Math.round(row.height),
        icon: { x: Math.round(i.x), y: Math.round(i.y), w: Math.round(i.width), h: Math.round(i.height) },
        text: { x: Math.round(t.x), y: Math.round(t.y), h: Math.round(t.height) },
        horizontal: Math.abs(i.y + i.height / 2 - (t.y + t.height / 2)) <= 3 && i.right <= t.left + 1,
        gap: Math.round(t.left - i.right),
      });
    }
    return result;
  });
  for (const row of rows) {
    geometry.push({ phase, viewport: prefix, ...row });
    const minimum = viewport.width < 821 ? 44 : 36;
    if (!row.horizontal) issues.push(`${prefix} account menu "${row.label}": icon and label are not on one horizontal row`);
    if (row.rowHeight < minimum) issues.push(`${prefix} account menu "${row.label}": row ${row.rowHeight}px < ${minimum}px`);
    if (row.gap < 6 || row.gap > 14) issues.push(`${prefix} account menu "${row.label}": icon-to-label gap ${row.gap}px outside 6–14px`);
  }
  await shoot(page, `${prefix}-account-menu`, { fullPage: false });
  await context.close();
}

await accountMenuEvidence({ viewport: desktop, prefix: "account-menu" });

// Mobile account surface: the More menu carries the account destinations on phones.
{
  const { context, page } = await open(mobile, "/");
  await page.getByRole("button", { name: "Account, workspace and settings" }).click({ force: true });
  await page.waitForTimeout(300);
  const rows = await page.evaluate(() => Array.from(document.querySelectorAll(".mobile-workspace-menu__link-label")).map((label) => {
    const icon = label.querySelector("svg");
    const text = label.querySelector("span");
    if (!icon || !text) return null;
    const i = icon.getBoundingClientRect();
    const t = text.getBoundingClientRect();
    return {
      label: text.textContent.trim().slice(0, 32),
      rowHeight: Math.round(label.closest("a, button")?.getBoundingClientRect().height ?? 0),
      icon: { x: Math.round(i.x), y: Math.round(i.y), w: Math.round(i.width), h: Math.round(i.height) },
      text: { x: Math.round(t.x), y: Math.round(t.y), h: Math.round(t.height) },
      horizontal: Math.abs(i.y + i.height / 2 - (t.y + t.height / 2)) <= 3 && i.right <= t.left + 1,
      gap: Math.round(t.left - i.right),
    };
  }).filter(Boolean));
  for (const row of rows) {
    geometry.push({ phase, viewport: "mobile-account-menu", ...row });
    if (!row.horizontal) issues.push(`mobile account "${row.label}": icon and label are not on one row`);
    if (row.gap < 6 || row.gap > 16) issues.push(`mobile account "${row.label}": gap ${row.gap}px`);
  }
  await shoot(page, "mobile-account-menu", { fullPage: false });
  await context.close();
}

// Workspace switcher ----------------------------------------------------------
{
  const { context, page } = await open(desktop, "/");
  await page.getByRole("button", { name: "Open account menu" }).click();
  await page.getByRole("menuitem", { name: /Switch workspace/ }).click();
  await page.waitForTimeout(300);
  await shoot(page, "workspace-switcher", { fullPage: false });
  await context.close();
}

// Sidebar ---------------------------------------------------------------------
{
  const { context, page } = await open(desktop, "/data/res.partner");
  await shoot(page, "sidebar-expanded", { fullPage: false });
  await page.getByRole("button", { name: "Collapse navigation" }).click();
  await page.waitForTimeout(250);
  await shoot(page, "sidebar-collapsed", { fullPage: false });
  await context.close();
}

// Representative record --------------------------------------------------------
{
  const { context, page } = await open(desktop, "/data/res.partner");
  await shoot(page, "business-record");
  await context.close();
}

writeFileSync(join(out, "geometry.json"), JSON.stringify({ generatedAt: new Date().toISOString(), phase, geometry, issues }, null, 2));
writeFileSync(join(out, "index.json"), JSON.stringify(index, null, 2));
await browser.close();

if (issues.length) {
  console.error(`${phase} capture completed with ${issues.length} issue(s):`);
  for (const issue of issues.slice(0, 20)) console.error(`- ${issue}`);
  process.exit(1);
}
console.log(`${phase} capture passed: ${index.length} screens, ${geometry.length} menu items measured, 0 issues.`);
