import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";

// Interaction-state evidence for Phase 07: the static page captures live in
// spectrum-v2-phase-07-capture.mjs; this script drives the mock workflows and
// screenshots the resulting states.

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

async function openPage(viewport, options, path) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, isMobile: viewport.width < 768, hasTouch: viewport.width < 768 });
  await seed(context, options);
  const page = await context.newPage();
  await page.setViewportSize(viewport);
  await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
  await page.locator("main").waitFor({ state: "visible", timeout: 15_000 });
  await page.locator(".page h1").first().waitFor({ state: "visible", timeout: 15_000 });
  return { context, page };
}

async function toast(page, text) {
  await page.locator(".toast-region").getByText(text, { exact: false }).first().waitFor({ state: "visible", timeout: 10_000 });
}

async function shoot(page, label, auditEntry) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
  const metrics = await page.evaluate(() => ({
    viewport: { width: window.innerWidth, height: window.innerHeight },
    horizontalOverflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth,
    clipped: Array.from(document.querySelectorAll(".specialized-workspace *, .engine-model-page *"))
      .filter((element) => {
        if (element.clientWidth <= 1 || element.clientHeight <= 1) return false;
        if (element.closest("select, .sr-only, thead, .table-scroll, .specialized-preview")) return false;
        const style = getComputedStyle(element);
        return element.scrollWidth > element.clientWidth + 1
          && !["auto", "scroll"].includes(style.overflowX)
          && style.textOverflow !== "ellipsis"
          && !["INPUT", "TEXTAREA", "SELECT", "SVG", "PATH"].includes(element.tagName);
      })
      .slice(0, 6)
      .map((element) => `${element.tagName.toLowerCase()}.${String(element.className).replace(/\s+/g, ".")}`.slice(0, 90)),
  }));
  if (metrics.horizontalOverflow > 1) issues.push(`${label}: horizontal overflow ${metrics.horizontalOverflow}px`);
  if (metrics.clipped.length) issues.push(`${label}: clipped: ${metrics.clipped.join(", ")}`);
  audit.push({ label: auditEntry ?? label, state: true, ...metrics });
  await page.screenshot({ path: join(out, `${label}.png`), fullPage: true });
}

// POS: open session, populate cart, hold, resume, checkout, returns ----------
{
  const { context, page } = await openPage({ width: 1440, height: 900 }, { companyId: "company-1" }, "/work/pos");
  watch(page, "POS states");
  await page.getByRole("button", { name: "Open session", exact: true }).click();
  await page.getByText("Session open", { exact: true }).first().waitFor({ state: "visible", timeout: 10_000 });
  await shoot(page, "1440x900-pos-session-open");
  await page.locator("button.specialized-product").filter({ hasText: "FAB-COT-040" }).first().click();
  await page.getByText("1 line", { exact: true }).first().waitFor({ state: "visible", timeout: 10_000 });
  await shoot(page, "1440x900-pos-cart");
  await page.getByRole("button", { name: "Hold order", exact: true }).click();
  await page.getByRole("button", { name: "Resume" }).waitFor({ state: "visible", timeout: 10_000 });
  await shoot(page, "1440x900-pos-held");
  await page.getByRole("button", { name: "Resume" }).click();
  await page.getByText("1 line", { exact: true }).first().waitFor({ state: "visible", timeout: 10_000 });
  await page.getByLabel("Amount received (PKR)", { exact: false }).fill("999999");
  await page.getByRole("button", { name: "Checkout", exact: true }).click();
  await toast(page, "Simulated checkout completed");
  await shoot(page, "1440x900-pos-checkout-complete");
  await page.getByLabel("Completed order", { exact: false }).waitFor({ state: "visible", timeout: 10_000 });
  await shoot(page, "1440x900-pos-returns");
  await context.close();
}

// Barcode: captured scan state ------------------------------------------------
{
  const { context, page } = await openPage({ width: 1440, height: 900 }, { companyId: "company-1" }, "/work/barcode");
  watch(page, "Barcode state");
  await page.getByLabel("Barcode / SKU", { exact: false }).fill("FAB-COT-040");
  await page.getByRole("button", { name: "Capture simulated scan" }).click();
  await toast(page, "Scan captured");
  await shoot(page, "1440x900-barcode-scanned");
  await context.close();
}

// Manufacturing: operation progress ------------------------------------------
{
  const { context, page } = await openPage({ width: 1440, height: 900 }, { companyId: "company-3" }, "/work/manufacturing");
  watch(page, "Manufacturing state");
  await page.getByRole("button", { name: "Start operation" }).click();
  await toast(page, "Operation in progress");
  await page.getByLabel("Produced quantity", { exact: false }).fill("60");
  await page.getByRole("button", { name: "Record quantities" }).click();
  await toast(page, "Production quantities recorded");
  await shoot(page, "1440x900-manufacturing-progress");
  await context.close();
}

// Import wizard: mapping and validation steps --------------------------------
{
  const { context, page } = await openPage({ width: 1440, height: 900 }, { companyId: "company-1" }, "/work/import");
  watch(page, "Import states");
  await page.getByRole("button", { name: "Next: file" }).click();
  await page.locator("#specialized-import-file").setInputFiles({
    name: "phase-07-contacts.csv", mimeType: "text/csv",
    buffer: Buffer.from("name,email\nAisha Khan,aisha@example.com\n=1+1,injected@example.com\n"),
  });
  await page.getByText("Map columns").first().waitFor({ state: "visible", timeout: 10_000 });
  await shoot(page, "1440x900-import-mapping");
  await page.getByRole("button", { name: "Next: validate" }).click();
  await page.getByText("Validation preview").first().waitFor({ state: "visible", timeout: 10_000 });
  await shoot(page, "1440x900-import-validation");
  await context.close();
}

// Export wizard: preview step --------------------------------------------------
{
  const { context, page } = await openPage({ width: 1440, height: 900 }, { companyId: "company-1" }, "/work/export");
  watch(page, "Export state");
  await page.getByRole("button", { name: "Select all fields" }).click();
  await page.getByRole("button", { name: "Generate preview" }).click();
  await page.locator(".specialized-workspace table tbody tr").first().waitFor({ state: "visible", timeout: 10_000 });
  await shoot(page, "1440x900-export-preview");
  await context.close();
}

// Universal views: desktop list and mobile list --------------------------------
{
  const { context, page } = await openPage({ width: 1440, height: 900 }, { companyId: "company-1" }, "/data/sale.order");
  watch(page, "Universal desktop");
  await shoot(page, "1440x900-universal-list", "1440x900-universal-sale-order-list");
  await context.close();
  const mobile = await openPage({ width: 390, height: 844 }, { companyId: "company-1" }, "/data/sale.order");
  watch(mobile.page, "Universal mobile");
  await shoot(mobile.page, "390x844-universal-list", "390x844-universal-sale-order-list");
  await mobile.context.close();
}

writeFileSync(join(out, "measurements-states.json"), JSON.stringify({
  generatedAt: new Date().toISOString(),
  base,
  baseline: "68ab1b2 / spectrum-v2-phase-06-local",
  note: "Interaction-state captures. DOM measurements are evidence, not human visual approval.",
  audit,
  issues,
}, null, 2));
await browser.close();

if (issues.length) {
  console.error(`State capture completed with ${issues.length} issue(s):`);
  for (const issue of issues) console.error(`- ${issue}`);
  process.exit(1);
}
console.log(`State capture passed: ${audit.length} screens, ${issues.length} measured issues.`);
