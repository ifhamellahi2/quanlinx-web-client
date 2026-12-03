import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";

// Connect visual-polish evidence with layout/identity/avatar geometry checks.

function installedChromium() {
  const explicit = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
  if (explicit) return explicit;
  const root = process.env.PLAYWRIGHT_BROWSERS_PATH ?? join(process.env.LOCALAPPDATA ?? "", "ms-playwright");
  if (!existsSync(root)) return undefined;
  const folder = readdirSync(root).find((name) => /^chromium-\d+$/.test(name) && existsSync(join(root, name, "chrome-win64", "chrome.exe")));
  return folder ? join(root, folder, "chrome-win64", "chrome.exe") : undefined;
}

const out = resolve(process.cwd(), "screenshots", "spectrum-v2-connect-polish", "after");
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
    localStorage.setItem("quanlinx.mock-applications.v1", JSON.stringify({ version: 1, companies: {
      [companyId]: { discuss: { state: "installed", installedVersion: "2.5.0", companyEnabled: true } },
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

async function measure(page, label) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(200);
  const metrics = await page.evaluate(() => {
    const rect = (selector) => {
      const element = document.querySelector(selector);
      if (!element) return null;
      const box = element.getBoundingClientRect();
      return { width: Math.round(box.width), height: Math.round(box.height), top: Math.round(box.top), bottom: Math.round(box.bottom) };
    };
    const rail = document.querySelector(".connect-rail");
    const railAvatars = Array.from(document.querySelectorAll(".connect-rail .avatar")).map((el) => Math.round(el.getBoundingClientRect().width));
    const messageAvatars = Array.from(document.querySelectorAll(".connect-messages .avatar")).map((el) => Math.round(el.getBoundingClientRect().width));
    const viewButtons = Array.from(document.querySelectorAll(".connect-row--view")).map((el) => ({ text: el.textContent.trim().slice(0, 20), pressed: el.getAttribute("aria-pressed") }));
    const rows = Array.from(document.querySelectorAll(".connect-row")).slice(0, 12).map((row) => {
      const label = row.querySelector(".connect-row__label");
      const first = row.firstElementChild;
      if (!label || !first) return null;
      const a = first.getBoundingClientRect();
      const b = label.getBoundingClientRect();
      const same = first === label;
      return { label: label.textContent.trim().slice(0, 22), height: Math.round(row.getBoundingClientRect().height), horizontal: same ? true : Math.abs(a.y + a.height / 2 - (b.y + b.height / 2)) <= 4 };
    }).filter(Boolean);
    return {
      viewport: { width: window.innerWidth, height: window.innerHeight },
      horizontalOverflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth,
      railWidth: rect(".connect-rail")?.width ?? null,
      headerHeight: rect(".connect-head")?.height ?? null,
      composerSurface: Boolean(document.querySelector(".connect-composer__surface")),
      composerBottom: rect(".connect-composer")?.bottom ?? null,
      messagesOverflow: document.querySelector(".connect-messages") ? getComputedStyle(document.querySelector(".connect-messages")).overflowY : null,
      railAvatars,
      messageAvatars,
      viewButtons,
      rows,
      duplicateChannels: Array.from(document.querySelectorAll(".connect-group__label")).filter((el) => el.textContent.trim() === "Channels").length,
      rawIdentifiers: /user-(samira|ayesha|bilal|demo)\b/.test(document.querySelector(".connect-main")?.textContent ?? ""),
      clipped: Array.from(document.querySelectorAll(".connect-rail *, .connect-main *"))
        .filter((el) => el.clientWidth > 1 && el.scrollWidth > el.clientWidth + 1 && !["auto", "scroll"].includes(getComputedStyle(el).overflowX) && getComputedStyle(el).textOverflow !== "ellipsis" && !["INPUT", "TEXTAREA", "SVG", "PATH"].includes(el.tagName))
        .slice(0, 5)
        .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).replace(/\s+/g, ".").slice(0, 40)}`),
    };
  });
  if (metrics.horizontalOverflow > 1) issues.push(`${label}: horizontal overflow ${metrics.horizontalOverflow}px`);
  if (metrics.clipped.length) issues.push(`${label}: clipped ${metrics.clipped.join(", ")}`);
  if (metrics.duplicateChannels > 1) issues.push(`${label}: duplicated Channels group`);
  if (metrics.rawIdentifiers) issues.push(`${label}: technical user identifier visible in conversation`);
  const connectVisible = metrics.railWidth !== null;
  if (connectVisible && metrics.viewport.width >= 1081) {
    if (metrics.railWidth && (metrics.railWidth < 250 || metrics.railWidth > 320)) issues.push(`${label}: rail ${metrics.railWidth}px`);
    if (metrics.headerHeight && metrics.headerHeight > 72) issues.push(`${label}: header ${metrics.headerHeight}px`);
    if (metrics.messagesOverflow && metrics.messagesOverflow !== "auto" && metrics.messagesOverflow !== "scroll") issues.push(`${label}: message history not independently scrollable`);
    if (metrics.composerBottom && metrics.composerBottom > metrics.viewport.height + 1) issues.push(`${label}: composer below viewport`);
  }
  for (const width of metrics.railAvatars) if (width < 26 || width > 30) issues.push(`${label}: rail avatar ${width}px outside 26–30`);
  for (const width of metrics.messageAvatars) if (width < 32 || width > 36) issues.push(`${label}: message avatar ${width}px outside 32–36`);
  for (const row of metrics.rows) if (!row.horizontal) issues.push(`${label}: row "${row.label}" not horizontally aligned`);
  audit.push({ label, ...metrics });
}

async function shoot(page, name) {
  await measure(page, name);
  await page.screenshot({ path: join(out, `${name}.png`), fullPage: false });
  index.push({ file: `${name}.png` });
}

const desktop = { width: 1440, height: 900 };
const mobile = { width: 390, height: 844 };

// Rail, views and conversations ------------------------------------------------
{
  const { context, page } = await open(desktop, "/work/discuss");
  await shoot(page, "connect-inbox");
  await page.getByRole("button", { name: /^Mentions/ }).click();
  await shoot(page, "connect-mentions");
  await page.getByRole("button", { name: /^My activities/ }).click();
  await shoot(page, "connect-activities");
  await page.getByRole("button", { name: /^Following/ }).click();
  await shoot(page, "connect-following");
  await page.getByLabel("Search conversations").fill("operations");
  await shoot(page, "connect-search");
  await page.getByLabel("Search conversations").fill("zzz-none");
  await shoot(page, "connect-search-empty");
  await page.getByLabel("Search conversations").fill("");
  await page.locator(".connect-rail__scroll").getByRole("button", { name: /Operations/ }).first().click();
  await shoot(page, "connect-channel");
  await page.locator(".connect-rail__scroll").getByRole("button", { name: /Samira Hasan/ }).first().click();
  await shoot(page, "connect-direct-message");
  await context.close();
}

// Composer + linked record ------------------------------------------------------
{
  const { context, page } = await open(desktop, "/work/discuss");
  await page.locator(".connect-rail__scroll").getByRole("button", { name: /INV-2026-084/ }).first().click();
  await shoot(page, "connect-conversation");
  await page.getByRole("button", { name: "Search in conversation" }).click();
  await page.getByLabel("Search in conversation").fill("review");
  await shoot(page, "connect-message-search");
  await page.getByLabel("Search in conversation").fill("");
  await page.getByRole("button", { name: "Close message search" }).click();
  await page.getByRole("button", { name: "Link record" }).click();
  await page.getByRole("combobox", { name: /Link a business record/ }).click();
  await page.getByRole("option", { name: /Invoice INV-2026-084/ }).click();
  await shoot(page, "connect-record-selected");
  await page.getByRole("button", { name: /^Send$/ }).click();
  await page.waitForTimeout(400);
  await page.getByRole("textbox", { name: "Message" }).fill("Polish check — compact composer with a linked record and readable sender identity.");
  await shoot(page, "connect-composer");
  await context.close();
}

// Pulse tabs -------------------------------------------------------------------
{
  const { context, page } = await open(desktop, "/data/sale.order/so-2026-101");
  for (const tab of ["Activity", "Conversation", "Changes", "Files"]) {
    await page.getByRole("tab", { name: tab }).click();
    await page.waitForTimeout(120);
    if (tab === "Conversation") {
      const note = page.getByLabel("Internal note");
      if (await note.count()) { await note.fill("Polish evidence note — simulated."); await page.getByRole("button", { name: "Save internal note" }).click(); await page.waitForTimeout(250); }
    }
    await page.locator(".record-pulse").scrollIntoViewIfNeeded().catch(() => {});
    await shoot(page, `pulse-${tab.toLowerCase()}`);
  }
  const pulseMetrics = await page.evaluate(() => ({
    rawObject: /\[object Object\]/.test(document.querySelector(".record-pulse")?.textContent ?? ""),
    avatars: Array.from(document.querySelectorAll(".record-pulse .avatar")).map((el) => Math.round(el.getBoundingClientRect().width)),
  }));
  if (pulseMetrics.rawObject) issues.push("pulse: [object Object] value visible");
  for (const width of pulseMetrics.avatars) if (width < 24 || width > 30) issues.push(`pulse: avatar ${width}px outside 24–30`);
  audit.push({ label: "pulse-metrics", ...pulseMetrics });
  await context.close();
}

// Northstar + mobile -----------------------------------------------------------
{
  const northstar = await open(desktop, "/work/discuss", "company-2");
  await shoot(northstar.page, "northstar-connect");
  await northstar.context.close();
  const mobileConnect = await open(mobile, "/work/discuss");
  await shoot(mobileConnect.page, "mobile-connect");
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
  for (const issue of issues.slice(0, 25)) console.error(`- ${issue}`);
  process.exit(1);
}
console.log(`Evidence passed: ${index.length} screens, ${audit.length} geometry records, 0 issues.`);
