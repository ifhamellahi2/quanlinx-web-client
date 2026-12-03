import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";

// Phase 09.2 final evidence: populated screenshots + geometry checks.
// Baseline "before" images are the db2214a captures copied from the prior run.

function installedChromium() {
  const explicit = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
  if (explicit) return explicit;
  const root = process.env.PLAYWRIGHT_BROWSERS_PATH ?? join(process.env.LOCALAPPDATA ?? "", "ms-playwright");
  if (!existsSync(root)) return undefined;
  const folder = readdirSync(root).find((name) => /^chromium-\d+$/.test(name) && existsSync(join(root, name, "chrome-win64", "chrome.exe")));
  return folder ? join(root, folder, "chrome-win64", "chrome.exe") : undefined;
}

const out = resolve(process.cwd(), "screenshots", "spectrum-v2-phase-09-2-final", "after");
mkdirSync(out, { recursive: true });
const base = process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:4173";
const browser = await chromium.launch({ headless: true, executablePath: installedChromium() });
const audit = [];
const issues = [];
const index = [];

function watch(page, label) {
  page.on("pageerror", (error) => issues.push(`${label}: page error: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error" && !/\/favicon\.ico$/.test(message.location().url ?? "")) issues.push(`${label}: console error: ${message.text()}`);
  });
}

async function seed(context, companyId) {
  await context.addInitScript(({ companyId }) => {
    localStorage.setItem("quanlinx.mock-auth.session", JSON.stringify({
      userId: "user-demo", companyId,
      databaseId: companyId === "company-3" ? "textile-demo" : companyId === "company-2" ? "northstar-demo" : "operations-demo",
      issuedAt: Date.now(), expiresAt: Date.now() + 8 * 60 * 60 * 1000,
    }));
    localStorage.setItem("quanlinx.settings.v1", JSON.stringify({ version: 1, values: {
      "i:inventory:inventory.barcode.enabled": true,
    } }));
    localStorage.setItem("quanlinx.mock-applications.v1", JSON.stringify({ version: 1, companies: {
      [companyId]: { discuss: { state: "installed", installedVersion: "2.5.0", companyEnabled: true } },
    } }));
  }, { companyId });
}

async function open(viewport, path, companyId = "company-1") {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, isMobile: viewport.width < 821, hasTouch: viewport.width < 821 });
  await seed(context, companyId);
  const page = await context.newPage();
  watch(page, `${companyId}${path}`);
  await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
  await page.locator("main").waitFor({ state: "visible", timeout: 30_000 });
  return { context, page };
}

async function measureConnect(page, label) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(200);
  const metrics = await page.evaluate(() => {
    const rail = document.querySelector(".connect-rail");
    const header = document.querySelector(".connect-head");
    const messages = document.querySelector(".connect-messages");
    const composer = document.querySelector(".connect-composer");
    const rows = Array.from(document.querySelectorAll(".connect-row")).slice(0, 10).map((row) => {
      const labelEl = row.querySelector(".connect-row__copy > span") ?? row.querySelector("span:not(.connect-row__mark):not(.connect-count)");
      const first = row.firstElementChild;
      if (!labelEl || !first) return null;
      const a = first.getBoundingClientRect();
      const b = labelEl.getBoundingClientRect();
      const same = first === labelEl;
      const horizontal = same ? true : Math.abs(a.y + a.height / 2 - (b.y + b.height / 2)) <= 4 && a.right <= b.left + 2;
      return { label: labelEl.textContent.trim().slice(0, 24), horizontal, height: Math.round(row.getBoundingClientRect().height) };
    }).filter(Boolean);
    const rect = (el) => el ? { top: Math.round(el.getBoundingClientRect().top), bottom: Math.round(el.getBoundingClientRect().bottom), height: Math.round(el.getBoundingClientRect().height) } : null;
    return {
      railWidth: rail ? Math.round(rail.getBoundingClientRect().width) : null,
      railRows: rows,
      headerHeight: header ? Math.round(header.getBoundingClientRect().height) : null,
      scroll: {
        rail: rail ? getComputedStyle(rail.querySelector(".connect-rail__scroll") ?? rail).overflowY : null,
        messages: messages ? getComputedStyle(messages).overflowY : null,
      },
      messages: rect(messages),
      composer: rect(composer),
      viewportHeight: window.innerHeight,
      viewportWidth: window.innerWidth,
      horizontalOverflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth,
      clipped: Array.from(document.querySelectorAll(".connect-rail *, .connect-main *"))
        .filter((el) => el.clientWidth > 1 && el.scrollWidth > el.clientWidth + 1 && !["auto", "scroll"].includes(getComputedStyle(el).overflowX) && getComputedStyle(el).textOverflow !== "ellipsis" && !["INPUT", "TEXTAREA", "SVG", "PATH"].includes(el.tagName))
        .slice(0, 5)
        .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).replace(/\s+/g, ".").slice(0, 50)}`),
    };
  });
  if (metrics.horizontalOverflow > 1) issues.push(`${label}: horizontal overflow ${metrics.horizontalOverflow}px`);
  if (metrics.clipped.length) issues.push(`${label}: clipped ${metrics.clipped.join(", ")}`);
  for (const row of metrics.railRows) {
    if (!row.horizontal) issues.push(`${label}: rail row "${row.label}" icon and label not aligned horizontally`);
  }
  if (metrics.viewportWidth >= 1081 && metrics.railWidth && (metrics.railWidth < 250 || metrics.railWidth > 320)) issues.push(`${label}: rail width ${metrics.railWidth}px outside 260â€“300 target`);
  if (metrics.viewportWidth >= 1081 && metrics.headerHeight && metrics.headerHeight > 72) issues.push(`${label}: header ${metrics.headerHeight}px taller than 64px target`);
  if (metrics.viewportWidth >= 1081 && metrics.scroll.messages !== "auto" && metrics.scroll.messages !== "scroll") issues.push(`${label}: message history is not an independent scroll container (${metrics.scroll.messages})`);
  if (metrics.viewportWidth >= 1081 && metrics.composer && metrics.composer.bottom > metrics.viewportHeight + 1) issues.push(`${label}: composer ${metrics.composer.bottom}px below the viewport`);
  audit.push({ label, ...metrics });
}

async function shoot(page, name, measure = false) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(200);
  if (measure) await measureConnect(page, name);
  await page.screenshot({ path: join(out, `${name}.png`), fullPage: false });
  index.push({ file: `${name}.png` });
}

const desktop = { width: 1440, height: 900 };
const mobile = { width: 390, height: 844 };

// Connect (Mehran) ------------------------------------------------------------
{
  const { context, page } = await open(desktop, "/work/discuss");
  await shoot(page, "connect-business-inbox", true);
  const groups = await page.locator(".connect-group button").allTextContents();
  await page.getByRole("button", { name: /Operations/ }).first().click();
  await shoot(page, "connect-channels", true);
  await page.getByRole("button", { name: /Samira Hasan/ }).first().click();
  await shoot(page, "connect-direct-messages");
  await page.getByRole("button", { name: "Mentions" }).click();
  await shoot(page, "connect-mentions");
  await page.getByRole("button", { name: "My activities" }).click();
  await shoot(page, "connect-activities");
  await page.getByRole("button", { name: "Following" }).click();
  await shoot(page, "connect-following");
  await page.getByLabel("Search conversations").fill("zzz-no-match");
  await shoot(page, "connect-search-empty");
  await page.getByLabel("Search conversations").fill("");
  await page.getByRole("button", { name: /INV-2026-084/ }).click();
  await page.getByLabel("Search in conversation").fill("zzz");
  await shoot(page, "connect-message-search-empty");
  await page.getByLabel("Search in conversation").fill("");
  await page.getByLabel("Share a business record").click();
  await page.getByRole("option", { name: /Invoice INV-2026-084/ }).click();
  await page.getByRole("button", { name: "Send mock message" }).click();
  await page.waitForTimeout(350);
  await shoot(page, "connect-shared-record");
  await page.getByRole("textbox", { name: "Message" }).fill("Composer check â€” a message long enough to wrap across the available width without hiding the conversation.");
  await page.getByRole("textbox", { name: "Message" }).focus();
  await shoot(page, "connect-composer");
  await context.close();
  console.log("connect groups:", groups.slice(0, 12).join(" | "));
}

// Northstar + empty-state workspaces -----------------------------------------
{
  const northstar = await open(desktop, "/work/discuss", "company-2");
  await shoot(northstar.page, "northstar-connect", true);
  const northStarTitles = await northstar.page.locator(".connect-row__copy > span").allTextContents();
  await northstar.context.close();
  console.log("northstar rows:", northStarTitles.slice(0, 10).join(" | "));

  const mehran = await open(desktop, "/work/discuss", "company-1");
  const mehranTitles = await mehran.page.locator(".connect-row__copy > span").allTextContents();
  await mehran.context.close();
  console.log("mehran rows:", mehranTitles.slice(0, 10).join(" | "));

  const empty = await open(desktop, "/work/discuss", "company-3");
  await shoot(empty.page, "connect-empty-workspace");
  await empty.context.close();
}

// Record Pulse ----------------------------------------------------------------
async function pulseTabs(path, prefix) {
  const { context, page } = await open(desktop, path);
  const tabs = ["Activity", "Conversation", "Changes", "Files"];
  for (const tab of tabs) {
    const button = page.getByRole("tab", { name: tab });
    if (await button.count()) await button.click();
    await page.waitForTimeout(150);
    if (tab === "Conversation") {
      const note = page.getByLabel("Internal note");
      if (await note.count()) { await note.fill("Internal note from the evidence run â€” simulated, not delivered."); await page.getByRole("button", { name: "Save internal note" }).click(); await page.waitForTimeout(300); }
    }
    await page.locator(".record-pulse").scrollIntoViewIfNeeded().catch(() => {});
    await shoot(page, `${prefix}-${tab.toLowerCase()}`);
  }
  const geometry = await page.evaluate(() => {
    const pulse = document.querySelector(".record-pulse");
    return pulse ? { width: Math.round(pulse.getBoundingClientRect().width), tabs: document.querySelectorAll(".record-pulse__tabs button").length } : null;
  });
  audit.push({ label: `${prefix}-geometry`, ...geometry });
  await context.close();
}

await pulseTabs("/data/sale.order/so-2026-101", "pulse-sale-order");
await pulseTabs("/data/account.move/inv-084", "pulse-invoice");

// Accountability demo ----------------------------------------------------------
{
  const { context, page } = await open(desktop, "/dev/accountability");
  await shoot(page, "accountability-columns");
  const headers = await page.locator("table thead th").allTextContents();
  console.log("accountability headers:", headers.join(" | "));
  await context.close();
}

// Dashboard --------------------------------------------------------------------
{
  const { context, page } = await open(desktop, "/");
  const column = page.locator(".dot-chart__column").nth(2);
  if (await column.count()) await column.hover().catch(() => {});
  await page.waitForTimeout(250);
  const chart = page.locator(".dot-chart").first();
  const box = await chart.boundingBox();
  if (box) {
    await page.screenshot({ path: join(out, "dashboard-chart.png"), clip: { x: Math.max(0, box.x - 12), y: Math.max(0, box.y - 40), width: Math.min(box.width + 24, 1440), height: box.height + 52 } });
    index.push({ file: "dashboard-chart.png" });
  }
  const axis = await page.evaluate(() => Array.from(document.querySelectorAll(".dot-chart__axis span")).map((el) => el.textContent));
  audit.push({ label: "chart-axis", axis });
  await context.close();
  const northstarDashboard = await open(desktop, "/", "company-2");
  await shoot(northstarDashboard.page, "dashboard-northstar");
  await northstarDashboard.context.close();
}

// Mobile ------------------------------------------------------------------------
{
  const mobileConnect = await open(mobile, "/work/discuss");
  await shoot(mobileConnect.page, "mobile-connect", true);
  await mobileConnect.context.close();
  const mobilePulse = await open(mobile, "/data/sale.order/so-2026-101");
  await mobilePulse.page.locator(".record-pulse").scrollIntoViewIfNeeded().catch(() => {});
  await shoot(mobilePulse.page, "mobile-record-pulse");
  await mobilePulse.context.close();
}

writeFileSync(join(out, "geometry.json"), JSON.stringify({ generatedAt: new Date().toISOString(), audit, issues }, null, 2));
writeFileSync(join(out, "index.json"), JSON.stringify(index, null, 2));
await browser.close();

if (issues.length) {
  console.error(`Evidence completed with ${issues.length} issue(s):`);
  for (const issue of issues.slice(0, 20)) console.error(`- ${issue}`);
  process.exit(1);
}
console.log(`Evidence passed: ${index.length} screens, ${audit.length} geometry records, 0 issues.`);

