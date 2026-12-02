import { copyFileSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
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

const root = resolve(process.cwd(), "screenshots", "spectrum-v2-phase-05");
const beforeDir = join(root, "before");
const afterDir = join(root, "after");
mkdirSync(beforeDir, { recursive: true });
mkdirSync(afterDir, { recursive: true });

// Phase 04 captures are the true "before" state for the visual-consistency pass.
const baseline = resolve(process.cwd(), "screenshots", "spectrum-v2-phase-04-finance");
for (const name of ["1440x900-dashboard.png", "1440x900-reconciliation.png", "768x1024-reconciliation.png", "390x844-mobile-dashboard.png"]) {
  const source = join(baseline, name);
  if (existsSync(source)) copyFileSync(source, join(beforeDir, name));
}

const base = process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:4173";
const browser = await chromium.launch({ headless: true, executablePath: installedChromium() });
const results = [];
const issues = [];

function watch(page, label) {
  page.on("pageerror", (error) => issues.push(`${label}: page error: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error" && !/\/favicon\.ico$/.test(message.location().url ?? "")) {
      issues.push(`${label}: console error: ${message.text()}`);
    }
  });
  page.on("response", (response) => {
    if (response.status() >= 400 && !/\/favicon\.ico$/.test(response.url())) {
      issues.push(`${label}: HTTP ${response.status()} ${response.url()}`);
    }
  });
}

async function seedSession(context) {
  await context.addInitScript(() => {
    localStorage.setItem("quanlinx.mock-auth.session", JSON.stringify({
      userId: "user-samira",
      companyId: "company-1",
      databaseId: "operations-demo",
      issuedAt: Date.now(),
      expiresAt: Date.now() + 8 * 60 * 60 * 1000,
    }));
  });
}

async function open(page, path) {
  await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
  await page.locator("main").waitFor({ state: "visible", timeout: 15_000 });
}

async function audit(page, label, { mobile = false, fullPage = true, screenshot = true } = {}) {
  await page.evaluate(() => document.fonts.ready);
  const metrics = await page.evaluate(({ mobile }) => {
    const visible = (element) => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return rect.width > 0 && rect.height > 0 && style.visibility !== "hidden" && style.display !== "none";
    };
    const box = (selector) => {
      const element = document.querySelector(selector);
      if (!element) return null;
      const rect = element.getBoundingClientRect();
      return { width: Math.round(rect.width), height: Math.round(rect.height), top: Math.round(rect.top) };
    };
    const padding = (element) => {
      const computed = getComputedStyle(element);
      return ["Top", "Right", "Bottom", "Left"].map((side) => Math.round(parseFloat(computed[`padding${side}`]) || 0));
    };
    const clipped = Array.from(document.querySelectorAll(".page *"))
      .filter((element) => {
        if (!visible(element)) return false;
        if (element.clientWidth <= 1 || element.clientHeight <= 1) return false;
        if (element.closest(".fin-table-wrap, .fin-lines, select, .dot-chart__tooltip, .sr-only, thead")) return false;
        if (element.closest(".dot-chart") || element.querySelector(".dot-chart")) return false;
        if (element.getAttribute("aria-hidden") === "true" && !element.classList.contains("dot-chart__axis")) return false;
        const computed = getComputedStyle(element);
        return element.scrollWidth > element.clientWidth + 1
          && !["auto", "scroll"].includes(computed.overflowX)
          && computed.textOverflow !== "ellipsis"
          && !["INPUT", "TEXTAREA", "SELECT", "SVG", "PATH", "CANVAS"].includes(element.tagName);
      })
      .slice(0, 10)
      .map((element) => `${element.tagName.toLowerCase()}.${String(element.className).replace(/\s+/g, ".")}`.slice(0, 110));

    const panelBodies = Array.from(document.querySelectorAll(".v2-layout__panel > .v2-card__body"))
      .filter(visible)
      .map(padding);
    const controls = Array.from(document.querySelectorAll(
      ".v2-layout__panel .button, .v2-layout__panel .input, .v2-layout__panel .select-trigger, .v2-action-bar .button",
    ))
      .filter(visible)
      .map((element) => ({
        label: (element.getAttribute("aria-label") ?? element.textContent ?? element.tagName).trim().slice(0, 48),
        height: Math.round(element.getBoundingClientRect().height),
      }));
    const chartColumns = Array.from(document.querySelectorAll(".dot-chart__column"));
    const chart = chartColumns.length ? {
      columns: chartColumns.length,
      rows: document.querySelectorAll(".dot-chart__column:first-child .dot-chart__dot").length,
      filledDots: chartColumns.reduce((total, column) => total + column.querySelectorAll(".is-filled").length, 0),
      labels: Array.from(document.querySelectorAll(".dot-chart__label")).map((node) => node.textContent?.trim()),
      values: Array.from(document.querySelectorAll(".dot-chart__value")).map((node) => node.textContent?.trim()),
      ticks: Array.from(document.querySelectorAll(".dot-chart__axis span")).map((node) => node.textContent?.trim()),
      caption: document.querySelector(".dot-chart__caption")?.textContent?.trim(),
      tooltip: document.querySelector(".dot-chart__tooltip")?.textContent?.trim(),
      width: box(".dot-chart")?.width ?? 0,
      labelOverflow: chartColumns.map((column) => {
        const columnWidth = column.getBoundingClientRect().width;
        const label = column.querySelector(".dot-chart__label");
        const value = column.querySelector(".dot-chart__value");
        return Math.max(label?.getBoundingClientRect().width ?? 0, value?.getBoundingClientRect().width ?? 0) > columnWidth + 1;
      }),
    } : null;
    const pageHeading = document.querySelector(".v2-layout__header h1") ?? document.querySelector(".page h1");
    const headerText = document.querySelector(".v2-layout__header > div:first-child") ?? pageHeading;
    const headerActions = document.querySelector(".v2-layout__header .v2-head-meta");

    return {
      viewport: { innerWidth: window.innerWidth, innerHeight: window.innerHeight },
      horizontalOverflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth,
      clipped,
      panelBodies,
      controls,
      chart,
      heading: pageHeading?.textContent?.trim() ?? null,
      headerTextBottom: headerText ? Math.round(headerText.getBoundingClientRect().bottom) : null,
      headerActionsBottom: headerActions ? Math.round(headerActions.getBoundingClientRect().bottom) : null,
      hasFinanceNav: Boolean(document.querySelector(".fin-nav")),
      hasLegacySpecializedBanner: Boolean(document.querySelector(".specialized-page .specialized-banner, .specialized-page .demo-banner")),
      recordRows: document.querySelectorAll(".v2-record-row").length,
      emptyStates: document.querySelectorAll(".empty-state").length,
      htmlLang: document.documentElement.lang,
    };
  }, { mobile });

  if (metrics.horizontalOverflow > 1) issues.push(`${label}: horizontal overflow ${metrics.horizontalOverflow}px`);
  if (metrics.clipped.length) issues.push(`${label}: clipped elements: ${metrics.clipped.join(", ")}`);
  if (!metrics.htmlLang) issues.push(`${label}: document language is missing`);
  for (const values of metrics.panelBodies) {
    if (values.some((value) => value < 16 || value > 24)) issues.push(`${label}: panel padding ${values.join("/")} outside 16-24px`);
  }
  for (const control of metrics.controls) {
    const min = mobile ? 44 : 36;
    if (control.height < min) issues.push(`${label}: control "${control.label}" is ${control.height}px, below ${min}px`);
    if (!mobile && control.height > 44) issues.push(`${label}: control "${control.label}" is ${control.height}px, above 44px`);
  }
  if (metrics.headerTextBottom !== null && metrics.headerActionsBottom !== null && !mobile
    && Math.abs(metrics.headerTextBottom - metrics.headerActionsBottom) > 2) {
    issues.push(`${label}: header actions misaligned by ${Math.abs(metrics.headerTextBottom - metrics.headerActionsBottom)}px`);
  }

  let file = null;
  if (screenshot) {
    file = join(afterDir, `${label}.png`);
    await page.screenshot({ path: file, fullPage });
  }
  results.push({ label, file, metrics });
  return metrics;
}

try {
  {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    await seedSession(context);
    const page = await context.newPage();
    watch(page, "1440x900");

    await open(page, "/");
    await page.getByRole("heading", { name: "Business overview" }).waitFor({ timeout: 15_000 });
    const dashboard = await audit(page, "1440x900-dashboard");
    if (!dashboard.chart) issues.push("1440x900-dashboard: dot-matrix chart is missing");
    else {
      if (dashboard.chart.rows < 10 || dashboard.chart.rows > 20) issues.push(`1440x900-dashboard: ${dashboard.chart.rows} chart rows outside 10-20`);
      if (dashboard.chart.ticks.length !== 3) issues.push(`1440x900-dashboard: expected 3 axis ticks, got ${dashboard.chart.ticks.length}`);
      if (!dashboard.chart.caption?.includes("Each dot")) issues.push("1440x900-dashboard: per-dot unit disclosure is missing");
      if (!dashboard.chart.tooltip?.includes("PKR")) issues.push("1440x900-dashboard: tooltip does not show an exact money value");
      if (dashboard.chart.labelOverflow.some(Boolean)) issues.push("1440x900-dashboard: chart labels overflow their columns");
    }

    await open(page, "/finance");
    await page.getByRole("heading", { name: "Finance overview" }).waitFor({ timeout: 15_000 });
    await audit(page, "1440x900-finance-overview");

    await open(page, "/finance/invoices");
    await page.getByRole("link", { name: "INV-2026-084" }).waitFor({ timeout: 15_000 });
    await audit(page, "1440x900-invoices");

    await open(page, "/finance/reports");
    await page.getByRole("heading", { name: "Reporting" }).waitFor({ timeout: 15_000 });
    await audit(page, "1440x900-reporting");

    await open(page, "/work/reconciliation");
    await page.getByText("INV-2026-084").first().waitFor({ timeout: 15_000 });
    const reconciliation = await audit(page, "1440x900-reconciliation");
    if (!reconciliation.hasFinanceNav) issues.push("1440x900-reconciliation: finance navigation is missing");
    if (reconciliation.hasLegacySpecializedBanner) issues.push("1440x900-reconciliation: legacy duplicated demo banner is present");
    const navOverflow = await page.locator(".fin-nav").evaluate((node) => node.scrollWidth - node.clientWidth);
    if (navOverflow > 1) issues.push(`1440x900-reconciliation: finance navigation overflows by ${navOverflow}px`);

    await page.getByRole("button", { name: /INV-2026-084/ }).click();
    await page.getByRole("button", { name: "Record mock match" }).click();
    await page.getByRole("button", { name: "Confirm", exact: true }).first().click();
    await page.getByText("Confirmed").first().waitFor({ timeout: 15_000 });
    await audit(page, "1440x900-reconciliation-confirmed");

    await open(page, "/data/field.service.job");
    await page.getByRole("heading", { name: "Service job" }).waitFor({ timeout: 15_000 });
    await audit(page, "1440x900-field-service-list");

    await open(page, "/data/field.service.job/fs-job-1");
    await page.getByText("FS-2026-041").first().waitFor({ timeout: 15_000 });
    await audit(page, "1440x900-field-service-form");

    await open(page, "/work/dispatch-board");
    await page.getByText("Preserved metadata").waitFor({ timeout: 15_000 });
    const unsupported = await audit(page, "1440x900-dispatch-board-unsupported");
    if (!unsupported.heading?.includes("Dispatch board")) issues.push("1440x900-dispatch-board-unsupported: interface heading is missing");

    await open(page, "/apps");
    await page.getByRole("heading", { name: "Catalog" }).waitFor({ timeout: 15_000 });
    await page.getByRole("article", { name: "Field Service" }).scrollIntoViewIfNeeded();
    await audit(page, "1440x900-app-center");

    await open(page, "/apps/field-service/configure");
    await page.getByRole("heading", { name: "Field Service configuration" }).waitFor({ timeout: 15_000 });
    await audit(page, "1440x900-settings-field-service");

    await open(page, "/data/field.service.job");
    await page.getByRole("heading", { name: "Service job" }).waitFor({ timeout: 15_000 });
    const fieldServiceButton = page.getByRole("button", { name: "Field Service", exact: true });
    if (await fieldServiceButton.count()) {
      await fieldServiceButton.first().click();
      await page.getByRole("link", { name: "Service jobs", exact: true }).waitFor({ timeout: 10_000 });
    }
    await audit(page, "1440x900-dynamic-sidebar");

    await context.close();
  }

  {
    const context = await browser.newContext({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 1 });
    await seedSession(context);
    const page = await context.newPage();
    watch(page, "1024x768");
    await open(page, "/work/reconciliation");
    await page.getByText("INV-2026-084").first().waitFor({ timeout: 15_000 });
    await audit(page, "1024x768-reconciliation");
    await context.close();
  }

  {
    const context = await browser.newContext({ viewport: { width: 768, height: 1024 }, deviceScaleFactor: 1, hasTouch: true });
    await seedSession(context);
    const page = await context.newPage();
    watch(page, "768x1024");
    await open(page, "/work/reconciliation");
    await page.getByText("INV-2026-084").first().waitFor({ timeout: 15_000 });
    await audit(page, "768x1024-reconciliation", { mobile: true });
    await context.close();
  }

  {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    await seedSession(context);
    const page = await context.newPage();
    watch(page, "390x844");

    await open(page, "/");
    await page.getByRole("heading", { name: "Business overview" }).waitFor({ timeout: 15_000 });
    await audit(page, "390x844-mobile-dashboard", { mobile: true });

    await open(page, "/work/reconciliation");
    await page.getByText("INV-2026-084").first().waitFor({ timeout: 15_000 });
    await audit(page, "390x844-mobile-reconciliation", { mobile: true });

    await open(page, "/data/field.service.job");
    await page.getByRole("heading", { name: "Service job" }).waitFor({ timeout: 15_000 });
    await audit(page, "390x844-mobile-field-service-list", { mobile: true });

    await context.close();
  }
} finally {
  await browser.close();
}

writeFileSync(join(root, "metrics.json"), JSON.stringify({ results, issues }, null, 2));

if (issues.length) {
  console.error("Phase 05 capture issues:\n" + issues.join("\n"));
  process.exitCode = 1;
} else {
  console.log(`Captured ${results.length} Phase 05 screenshots with zero issues.`);
}
