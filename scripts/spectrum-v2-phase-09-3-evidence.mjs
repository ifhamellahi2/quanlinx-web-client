import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";

// Phase 09.3 evidence: desktop / tablet / mobile populated states + geometry.
// Usage: node scripts/spectrum-v2-phase-09-3-evidence.mjs before|after

function installedChromium() {
  const explicit = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
  if (explicit) return explicit;
  const root = process.env.PLAYWRIGHT_BROWSERS_PATH ?? join(process.env.LOCALAPPDATA ?? "", "ms-playwright");
  if (!existsSync(root)) return undefined;
  const folder = readdirSync(root).find((name) => /^chromium-\d+$/.test(name) && existsSync(join(root, name, "chrome-win64", "chrome.exe")));
  return folder ? join(root, folder, "chrome-win64", "chrome.exe") : undefined;
}

const phase = process.argv[2] === "before" ? "before" : "after";
const out = resolve(process.cwd(), "screenshots", "spectrum-v2-phase-09-3-mobile", phase);
mkdirSync(out, { recursive: true });
const base = process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:4173";
const browser = await chromium.launch({ headless: true, executablePath: installedChromium() });
const audit = [];
const issues = [];
const index = [];

async function seed(context, companyId = "company-1") {
  await context.addInitScript(({ companyId }) => {
    localStorage.setItem("quanlinx.mock-auth.session", JSON.stringify({
      userId: "user-demo", companyId, databaseId: companyId === "company-2" ? "northstar-demo" : "operations-demo",
      issuedAt: Date.now(), expiresAt: Date.now() + 8 * 60 * 60 * 1000,
    }));
    localStorage.setItem("quanlinx.settings.v1", JSON.stringify({ version: 1, values: { "i:inventory:inventory.barcode.enabled": true, "c:company-1:manufacturing:manufacturing.workOrders.enabled": true } }));
    localStorage.setItem("quanlinx.mock-applications.v1", JSON.stringify({ version: 1, companies: {
      [companyId]: {
        discuss: { state: "installed", installedVersion: "2.5.0", companyEnabled: true },
        documents: { state: "installed", installedVersion: "2.4.0", companyEnabled: true },
      },
    } }));
  }, { companyId });
}

async function open(viewport, path, companyId = "company-1") {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, isMobile: viewport.width < 821, hasTouch: viewport.width < 821 });
  await seed(context, companyId);
  const page = await context.newPage();
  page.on("pageerror", (error) => issues.push(`${path}: ${error.message}`));
  await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
  await page.locator("main").waitFor({ state: "visible", timeout: 20_000 });
  return { context, page };
}

async function measure(page, label, { mobile = false } = {}) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(200);
  const metrics = await page.evaluate(() => {
    const box = (selector) => {
      const el = document.querySelector(selector);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { width: Math.round(r.width), height: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom) };
    };
    const controls = Array.from(document.querySelectorAll("main button, main a, main input, main select, main [role='tab'], main [role='combobox']"))
      .filter((el) => el.getBoundingClientRect().width > 0 && getComputedStyle(el).visibility !== "hidden")
      .map((el) => ({ tag: el.tagName, label: (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 26), height: Math.round(el.getBoundingClientRect().height) }));
    const nav = document.querySelector(".mobile-bottom-nav");
    const navLinks = nav ? Array.from(nav.querySelectorAll("a, button")).map((el) => el.textContent.trim()) : [];
    return {
      viewport: { width: window.innerWidth, height: window.innerHeight },
      horizontalOverflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth,
      navLinks,
      railVisible: (() => { const el = document.querySelector(".connect-rail"); return el ? getComputedStyle(el).display !== "none" : null; })(),
      composer: box(".connect-composer"),
      pulse: box(".record-pulse"),
      smallControls: controls.filter((c) => c.height > 0 && c.height < 42).slice(0, 6),
      clipped: Array.from(document.querySelectorAll("main *"))
        .filter((el) => !el.closest(".dot-chart__tooltip") && !el.querySelector(".dot-chart__tooltip"))
        .filter((el) => el.clientWidth > 1 && el.scrollWidth > el.clientWidth + 1 && !["auto", "scroll"].includes(getComputedStyle(el).overflowX) && getComputedStyle(el).textOverflow !== "ellipsis" && !["INPUT", "TEXTAREA", "SVG", "PATH", "SELECT"].includes(el.tagName))
        .slice(0, 5)
        .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).replace(/\s+/g, ".").slice(0, 44)}`),
    };
  });
  if (metrics.horizontalOverflow > 1) issues.push(`${label}: horizontal overflow ${metrics.horizontalOverflow}px`);
  if (metrics.clipped.length) issues.push(`${label}: clipped ${metrics.clipped.join(", ")}`);
  if (mobile) {
    for (const control of metrics.smallControls) {
      if (control.tag === "INPUT" || control.tag === "SELECT") continue;
      issues.push(`${label}: touch target "${control.label}" is ${control.height}px`);
    }
  }
  audit.push({ label, ...metrics });
}

async function shoot(page, name, opts = {}) {
  await measure(page, name, opts);
  await page.screenshot({ path: join(out, `${name}.png`), fullPage: false });
  index.push({ file: `${name}.png` });
}

const desktop = { width: 1440, height: 900 };
const tabletL = { width: 1024, height: 768 };
const tabletP = { width: 768, height: 1024 };
const mobile = { width: 390, height: 844 };
const small = { width: 360, height: 800 };

// Desktop ----------------------------------------------------------------------
{
  const { context, page } = await open(desktop, "/");
  await shoot(page, "desktop-dashboard");
  await page.goto(`${base}/apps/launcher`, { waitUntil: "networkidle" }).catch(() => {});
  await context.close();
  const list = await open(desktop, "/data/sale.order");
  await shoot(list.page, "desktop-universal-list");
  await list.context.close();
  const finance = await open(desktop, "/finance");
  await shoot(finance.page, "desktop-finance");
  await finance.context.close();
  const pos = await open(desktop, "/work/pos");
  await shoot(pos.page, "desktop-pos");
  await pos.context.close();
  const connect = await open(desktop, "/work/discuss");
  await connect.page.locator(".connect-rail__scroll").getByRole("button", { name: /Operations/ }).first().click();
  await shoot(connect.page, "desktop-connect");
  await connect.context.close();
}

// Tablet -----------------------------------------------------------------------
{
  const dash = await open(tabletL, "/");
  await shoot(dash.page, "tablet-landscape-dashboard");
  await dash.context.close();
  const connect = await open(tabletL, "/work/discuss");
  const rows = connect.page.locator(".connect-rail__scroll").getByRole("button", { name: /Operations/ });
  if (await rows.count()) await rows.first().click();
  await shoot(connect.page, "tablet-landscape-connect");
  await connect.context.close();
  const portrait = await open(tabletP, "/work/discuss");
  await shoot(portrait.page, "tablet-portrait-connect");
  await portrait.context.close();
}

// Mobile -----------------------------------------------------------------------
{
  const home = await open(mobile, "/");
  await shoot(home.page, "mobile-home", { mobile: true });
  await home.context.close();

  const apps = await open(mobile, "/apps/launcher");
  await shoot(apps.page, "mobile-apps", { mobile: true });
  await apps.context.close();

  const connect = await open(mobile, "/work/discuss");
  await shoot(connect.page, "mobile-connect-list", { mobile: true });
  const target = connect.page.locator(".connect-rail__scroll").getByRole("button", { name: /Operations/ }).first();
  if (await target.count()) await target.click();
  await shoot(connect.page, "mobile-connect-conversation", { mobile: true });
  const messageBox = connect.page.getByRole("textbox", { name: "Message" });
  if (await messageBox.count()) { await messageBox.fill("Mobile polish draft — keyboard-aware composer."); await messageBox.focus(); }
  await shoot(connect.page, "mobile-connect-composer", { mobile: true });
  await connect.context.close();

  const pulse = await open(mobile, "/data/sale.order/so-2026-101");
  await shoot(pulse.page, "mobile-record-pulse", { mobile: true });
  const pulseToggle = pulse.page.getByRole("button", { name: /Show activity, conversation/ });
  if (await pulseToggle.count()) {
    await pulseToggle.click();
    await pulse.page.waitForTimeout(250);
    await shoot(pulse.page, "mobile-record-pulse-expanded", { mobile: true });
    const changes = pulse.page.getByRole("tab", { name: "Changes" });
    if (await changes.count()) { await changes.click(); await pulse.page.locator(".record-pulse").scrollIntoViewIfNeeded().catch(() => {}); await shoot(pulse.page, "mobile-record-pulse-changes", { mobile: true }); }
  }
  await pulse.context.close();

  const settings = await open(mobile, "/settings/workspace");
  await shoot(settings.page, "mobile-settings", { mobile: true });
  await settings.context.close();

  const finance = await open(mobile, "/finance/invoices");
  await shoot(finance.page, "mobile-finance", { mobile: true });
  await finance.context.close();

  const pos = await open(mobile, "/work/pos");
  await shoot(pos.page, "mobile-pos", { mobile: true });
  await pos.context.close();

  const tiny = await open(small, "/");
  await shoot(tiny.page, "mobile-small-home", { mobile: true });
  await tiny.context.close();
}

writeFileSync(join(out, "geometry.json"), JSON.stringify({ generatedAt: new Date().toISOString(), phase, audit, issues }, null, 2));
writeFileSync(join(out, "index.json"), JSON.stringify(index, null, 2));
await browser.close();

if (issues.length) {
  console.error(`${phase} evidence completed with ${issues.length} issue(s):`);
  for (const issue of issues.slice(0, 25)) console.error(`- ${issue}`);
  process.exit(1);
}
console.log(`${phase} evidence passed: ${index.length} screens, ${audit.length} geometry records, 0 issues.`);
