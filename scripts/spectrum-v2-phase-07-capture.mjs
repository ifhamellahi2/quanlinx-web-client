import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";

function installedChromium() {
  const explicit = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
  if (explicit) return explicit;
  const root = process.env.PLAYWRIGHT_BROWSERS_PATH ?? join(process.env.LOCALAPPDATA ?? "", "ms-playwright");
  if (!existsSync(root)) return undefined;
  const folder = readdirSync(root).find((name) => /^chromium-\d+$/.test(name) && existsSync(join(root, name, "chrome-win64", "chrome.exe")));
  return folder ? join(root, folder, "chrome-win64", "chrome.exe") : undefined;
}

const out = resolve(process.cwd(), "screenshots", "spectrum-v2-phase-07-specialized");
mkdirSync(out, { recursive: true });
const base = process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:4173";
const browser = await chromium.launch({ headless: true, executablePath: installedChromium() });
const audit = [];
const issues = [];

function watch(page, label) {
  page.on("pageerror", (error) => issues.push(`${label}: page error: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error" && !/\/favicon\.ico$/.test(message.location().url ?? "")) {
      issues.push(`${label}: console error: ${message.text()}`);
    }
  });
}

async function seed(context, { userId = "user-demo", companyId = "company-1" } = {}) {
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

async function measure(page, label, { mobile = false } = {}) {
  await page.evaluate(() => document.fonts.ready);
  const metrics = await page.evaluate(() => {
    const box = (selector) => {
      const element = document.querySelector(selector);
      if (!element) return null;
      const rect = element.getBoundingClientRect();
      return { width: Math.round(rect.width), height: Math.round(rect.height), top: Math.round(rect.top) };
    };
    const controls = Array.from(document.querySelectorAll([
      ".specialized-workspace input:not([type='checkbox']):not([type='radio']):not([type='file'])",
      ".specialized-workspace select",
      ".specialized-workspace .button:not(.button--sm)",
      ".specialized-workspace [role='combobox']",
    ].join(",")))
      .filter((element) => element.getBoundingClientRect().height > 0)
      .map((element) => ({
        label: (element.getAttribute("aria-label") ?? element.textContent ?? element.tagName).trim().slice(0, 48),
        height: Math.round(element.getBoundingClientRect().height),
      }));
    const clipped = Array.from(document.querySelectorAll(".specialized-workspace *"))
      .filter((element) => {
        if (element.clientWidth <= 1 || element.clientHeight <= 1) return false;
        if (element.closest("select, .sr-only, thead, .table-scroll, .specialized-preview")) return false;
        const style = getComputedStyle(element);
        return element.scrollWidth > element.clientWidth + 1
          && !["auto", "scroll"].includes(style.overflowX)
          && style.textOverflow !== "ellipsis"
          && !["INPUT", "TEXTAREA", "SELECT", "SVG", "PATH"].includes(element.tagName);
      })
      .slice(0, 8)
      .map((element) => `${element.tagName.toLowerCase()}.${String(element.className).replace(/\s+/g, ".")}`.slice(0, 100));
    const split = document.querySelector(".v2-split");
    let splitRatio = null;
    if (split) {
      const children = split.querySelectorAll(":scope > div");
      if (children.length === 2) {
        const first = children[0].getBoundingClientRect().width;
        const second = children[1].getBoundingClientRect().width;
        splitRatio = Number((first / Math.max(1, first + second)).toFixed(3));
      }
    }
    return {
      viewport: { width: window.innerWidth, height: window.innerHeight },
      horizontalOverflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth,
      heading: box(".specialized-workspace .v2-page-head h1, .page h1"),
      panel: box(".specialized-workspace .v2-card"),
      splitRatio,
      controls,
      clipped,
      note: document.querySelector(".specialized-note")?.textContent?.trim() ?? null,
      navLinks: document.querySelectorAll(".sidebar a, nav a").length,
    };
  });
  if (metrics.horizontalOverflow > 1) issues.push(`${label}: horizontal overflow ${metrics.horizontalOverflow}px`);
  if (metrics.clipped.length) issues.push(`${label}: clipped: ${metrics.clipped.join(", ")}`);
  const minimum = mobile ? 44 : 36;
  for (const control of metrics.controls) {
    if (control.height > 0 && control.height < minimum) issues.push(`${label}: control "${control.label}" is ${control.height}px`);
  }
  audit.push({ label, ...metrics });
}

async function capture(page, path, label, { viewport, fullPage = true, mobile = false } = {}) {
  await page.setViewportSize({ width: viewport.width, height: viewport.height });
  await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
  await page.locator("main").waitFor({ state: "visible", timeout: 15_000 });
  await page.locator(".page h1").first().waitFor({ state: "visible", timeout: 15_000 });
  await page.waitForTimeout(150);
  await measure(page, label, { mobile });
  await page.screenshot({ path: join(out, `${label}.png`), fullPage });
}

const desktop = [
  ["/work/pos", "1440x900-pos", { companyId: "company-1" }],
  ["/work/barcode", "1440x900-barcode", { companyId: "company-1" }],
  ["/work/manufacturing", "1440x900-manufacturing", { companyId: "company-3" }],
  ["/work/reconciliation", "1440x900-reconciliation", { companyId: "company-1" }],
  ["/work/documents", "1440x900-documents", { companyId: "company-1" }],
  ["/work/discuss", "1440x900-discuss", { companyId: "company-1" }],
  ["/work/planning", "1440x900-planning", { companyId: "company-3" }],
  ["/work/import", "1440x900-import", { companyId: "company-1" }],
  ["/work/export", "1440x900-export", { companyId: "company-1" }],
  ["/work/previews", "1440x900-previews", { companyId: "company-1" }],
  ["/work/customize", "1440x900-customize", { companyId: "company-1" }],
  ["/work/dispatch-board", "1440x900-unsupported-dispatch", { companyId: "company-1" }],
  ["/finance/reports", "1440x900-finance-reports", { companyId: "company-1" }],
];

for (const [path, label, options] of desktop) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await seed(context, options);
  const page = await context.newPage();
  watch(page, label);
  await capture(page, path, label, { viewport: { width: 1440, height: 900 } });
  await context.close();
}

const responsive = [
  { width: 1920, height: 1080, label: "1920x1080", mobile: false },
  { width: 1280, height: 800, label: "1280x800", mobile: false },
  { width: 1024, height: 768, label: "1024x768", mobile: false },
  { width: 768, height: 1024, label: "768x1024", mobile: true },
  { width: 390, height: 844, label: "390x844", mobile: true },
  { width: 320, height: 640, label: "320x640", mobile: true },
];

for (const viewport of responsive) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: 1, isMobile: viewport.mobile, hasTouch: viewport.mobile,
  });
  await seed(context, { companyId: "company-1" });
  const page = await context.newPage();
  watch(page, viewport.label);
  await capture(page, "/work/pos", `${viewport.label}-pos`, { viewport, mobile: viewport.mobile });
  await capture(page, "/work/barcode", `${viewport.label}-barcode`, { viewport, mobile: viewport.mobile });
  await context.close();
}

writeFileSync(join(out, "measurements.json"), JSON.stringify({
  generatedAt: new Date().toISOString(),
  base,
  baseline: "68ab1b2 / spectrum-v2-phase-06-local",
  note: "Current-build after captures. Baseline before screenshots were not re-run; DOM measurements are evidence, not human visual approval.",
  audit,
  issues,
}, null, 2));
await browser.close();

if (issues.length) {
  console.error(`Capture completed with ${issues.length} issue(s):`);
  for (const issue of issues) console.error(`- ${issue}`);
  process.exit(1);
}
const navTotal = audit.reduce((total, entry) => total + entry.navLinks, 0);
console.log(`Capture passed: ${audit.length} screens, ${navTotal} navigation links, ${issues.length} measured issues.`);
