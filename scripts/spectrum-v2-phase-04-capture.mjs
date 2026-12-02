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

const out = resolve(process.cwd(), "screenshots", "spectrum-v2-phase-04-finance");
const base = process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:4173";
mkdirSync(out, { recursive: true });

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

async function measure(page, label, { mobile = false, fullPage = true } = {}) {
  await page.evaluate(() => document.fonts.ready);
  const metrics = await page.evaluate(({ mobile }) => {
    const node = (selector) => document.querySelector(selector);
    const box = (selector) => {
      const element = node(selector);
      if (!element) return null;
      const rect = element.getBoundingClientRect();
      return { width: Math.round(rect.width), height: Math.round(rect.height), top: Math.round(rect.top) };
    };
    const style = (selector) => {
      const element = node(selector);
      if (!element) return null;
      const computed = getComputedStyle(element);
      return {
        fontFamily: computed.fontFamily,
        fontSize: computed.fontSize,
        lineHeight: computed.lineHeight,
        fontVariantNumeric: computed.fontVariantNumeric,
        textAlign: computed.textAlign,
        height: computed.height,
      };
    };
    const rgb = (value) => value.match(/\d+(?:\.\d+)?/g)?.slice(0, 3).map(Number) ?? [0, 0, 0];
    const luminance = (value) => {
      const [red, green, blue] = rgb(value).map((channel) => {
        const scaled = channel / 255;
        return scaled <= 0.03928 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    };
    const contrast = (foreground, background) => {
      const first = luminance(foreground);
      const second = luminance(background);
      return Math.round(((Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05)) * 100) / 100;
    };
    const effectiveBackground = (element) => {
      let current = element;
      while (current) {
        const value = getComputedStyle(current).backgroundColor;
        if (value && value !== "transparent" && !/rgba?\([^)]*,\s*0\s*\)$/.test(value)) return value;
        current = current.parentElement;
      }
      return getComputedStyle(document.body).backgroundColor || "rgb(255, 255, 255)";
    };
    const contrastPair = (selector, backgroundSelector) => {
      const foreground = node(selector);
      if (!foreground) return null;
      const background = backgroundSelector ? node(backgroundSelector) : foreground;
      if (!background) return null;
      return contrast(getComputedStyle(foreground).color, effectiveBackground(background));
    };
    const clipped = Array.from(document.querySelectorAll(".fin-page *, .dashboard-v2 *"))
      .filter((element) => {
        if (element.closest(".fin-nav, .fin-table-wrap, .fin-lines, select") || element.classList.contains("sr-only")) return false;
        const computed = getComputedStyle(element);
        return element.clientWidth > 0
          && element.scrollWidth > element.clientWidth + 1
          && !["auto", "scroll"].includes(computed.overflowX)
          && computed.textOverflow !== "ellipsis"
          && !["INPUT", "TEXTAREA", "SELECT", "SVG", "path"].includes(element.tagName);
      })
      .slice(0, 8)
      .map((element) => `${element.tagName.toLowerCase()}.${String(element.className)}`.slice(0, 110));

    const numericCells = Array.from(document.querySelectorAll(".fin-table th.is-numeric, .fin-table td.is-numeric"));
    const numericAlignment = numericCells.slice(0, 4).map((element) => getComputedStyle(element).textAlign);
    const numericTabular = numericCells.slice(0, 4).map((element) => getComputedStyle(element).fontVariantNumeric);

    const pageHeading = node(".fin-head h1") ?? node(".dashboard-v2 h1") ?? node("h1");
    const actions = node(".fin-head__actions") ?? node(".dash-head__actions");

    return {
      viewport: { innerWidth: window.innerWidth, innerHeight: window.innerHeight },
      fonts: {
        inter: document.fonts.check('14px "Inter Variable"'),
        spaceGrotesk: document.fonts.check('28px "Space Grotesk Variable"'),
      },
      heading: pageHeading ? {
        text: pageHeading.textContent?.trim(),
        fontFamily: getComputedStyle(pageHeading).fontFamily,
        fontSize: getComputedStyle(pageHeading).fontSize,
        lineHeight: getComputedStyle(pageHeading).lineHeight,
        box: box(".fin-head h1, .dashboard-v2 h1"),
      } : null,
      actionsTop: actions ? Math.round(actions.getBoundingClientRect().top) : null,
      headingTop: pageHeading ? Math.round(pageHeading.getBoundingClientRect().top) : null,
      copyTop: node(".fin-head__copy, .dash-head__copy") ? Math.round(node(".fin-head__copy, .dash-head__copy").getBoundingClientRect().top) : null,
      summaryValue: style(".dash-stat__value, .fin-summary__item > strong"),
      tableCell: style(".fin-table td"),
      numericCell: style(".fin-table td.is-numeric"),
      controls: {
        period: box(".dash-period"),
        search: box(".fin-search input"),
        select: box(".fin-select"),
        button: box(".fin-toolbar .button"),
      },
      tableLayout: node(".fin-table") ? {
        display: getComputedStyle(node(".fin-table")).display,
        theadDisplay: node(".fin-table thead") ? getComputedStyle(node(".fin-table thead")).display : null,
        wrapperWidth: box(".fin-table-wrap")?.width ?? null,
        tableWidth: Math.round(node(".fin-table").getBoundingClientRect().width),
      } : null,
      numericAlignment,
      numericTabular,
      contrast: {
        headingOnPage: contrastPair(".fin-head h1, .dashboard-v2 h1", ".app-main, main"),
        secondaryOnPage: contrastPair(".fin-head__copy > p:last-child, .dash-context", ".app-main, main"),
        tableCellOnPanel: contrastPair(".fin-table td", ".fin-panel"),
        navOnPage: contrastPair(".fin-nav__link", ".app-main, main"),
      },
      horizontalOverflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth,
      clipped,
      hasFinNav: Boolean(node(".fin-nav")),
      hasDemoDisclosure: Boolean(node(".fin-demo, .dash-demo")),
      mobileTableCards: mobile ? numericCells.length === 0 || getComputedStyle(node(".fin-table")).display === "block" : null,
    };
  }, { mobile });

  if (metrics.horizontalOverflow > 1) issues.push(`${label}: horizontal overflow ${metrics.horizontalOverflow}px`);
  if (metrics.clipped.length) issues.push(`${label}: clipped page elements: ${metrics.clipped.join(", ")}`);
  if (!metrics.fonts.inter || !metrics.fonts.spaceGrotesk) issues.push(`${label}: required fonts not loaded`);
  if (metrics.numericAlignment.some((align) => align !== "right")) issues.push(`${label}: numeric cells not right-aligned`);
  if (metrics.numericTabular.some((value) => !value.includes("tabular-nums"))) issues.push(`${label}: numeric cells not tabular`);
  if (!metrics.hasDemoDisclosure) issues.push(`${label}: demo disclosure is missing`);
  if (metrics.heading && metrics.actionsTop !== null && metrics.copyTop !== null && !mobile) {
    if (Math.abs(metrics.copyTop - metrics.actionsTop) > 2) issues.push(`${label}: header actions misaligned by ${Math.abs(metrics.copyTop - metrics.actionsTop)}px`);
  }
  for (const [name, value] of Object.entries(metrics.contrast)) {
    if (typeof value === "number" && value < 4.5) issues.push(`${label}: low contrast ${name} ${value}:1`);
  }
  for (const [name, control] of Object.entries(metrics.controls)) {
    if (control && (control.height < 30 || control.height > 38)) issues.push(`${label}: ${name} control height ${control.height}px out of 30-38px`);
  }
  if (mobile && metrics.tableLayout && metrics.tableLayout.display !== "block") issues.push(`${label}: mobile table did not become card rows`);

  const file = join(out, `${label}.png`);
  await page.screenshot({ path: file, fullPage });
  results.push({ label, file, metrics });
}

async function open(page, path) {
  await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
  await page.locator("main").waitFor({ state: "visible", timeout: 15_000 });
}

try {
  {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    await seedSession(context);
    const page = await context.newPage();
    watch(page, "1440x900");

    await open(page, "/");
    await page.getByRole("heading", { name: "Business overview" }).waitFor({ timeout: 15_000 });
    await measure(page, "1440x900-dashboard");

    await open(page, "/finance");
    await page.getByRole("heading", { name: "Finance overview" }).waitFor({ timeout: 15_000 });
    await measure(page, "1440x900-finance-overview");

    await open(page, "/finance/invoices");
    await page.getByRole("link", { name: "INV-2026-084" }).waitFor({ timeout: 15_000 });
    await measure(page, "1440x900-transaction-list");

    await page.getByRole("searchbox").fill("no invoice matches this");
    await page.getByText("No invoices match").waitFor({ timeout: 10_000 });
    await measure(page, "1440x900-empty-invoices");
    await page.getByRole("searchbox").fill("");

    await page.getByRole("link", { name: "INV-2026-084" }).click();
    await page.getByRole("heading", { level: 1, name: "INV-2026-084" }).waitFor({ timeout: 15_000 });
    await measure(page, "1440x900-record-details");

    await page.getByRole("button", { name: "Preview document" }).click();
    await page.getByRole("dialog", { name: "Invoice preview" }).waitFor({ timeout: 10_000 });
    await measure(page, "1440x900-invoice-preview", { fullPage: false });
    await page.keyboard.press("Escape");

    await open(page, "/finance/invoices/new");
    await page.getByRole("heading", { name: "New customer invoice" }).waitFor({ timeout: 15_000 });
    await measure(page, "1440x900-new-invoice");

    const customerSelect = page.getByLabel("Customer", { exact: true });
    const options = await customerSelect.locator("option").evaluateAll((nodes) => nodes.map((node) => ({ value: node.value, label: node.textContent ?? "" })));
    const customer = options.find((option) => option.value && option.value !== "partner-3");
    if (customer) await customerSelect.selectOption(customer.value);
    await page.getByLabel("Line description").fill("Brand identity and design retainer");
    await page.getByLabel("Quantity").fill("2");
    await page.getByLabel("Unit price").fill("85000");
    await page.getByLabel("Discount percent").fill("5");
    await page.getByLabel("Invoice date").fill("2026-12-02");
    await page.getByLabel("Due date").fill("2026-12-23");
    await page.getByRole("button", { name: "Add line" }).click();
    await page.getByLabel("Line description").nth(1).fill("Packaging production supervision");
    await page.getByLabel("Quantity").nth(1).fill("1");
    await page.getByLabel("Unit price").nth(1).fill("42000");
    await page.getByRole("button", { name: "Preview" }).click();
    await page.getByRole("dialog", { name: "Invoice preview" }).waitFor({ timeout: 10_000 });
    await page.keyboard.press("Escape");
    await measure(page, "1440x900-populated-invoice");

    await open(page, "/finance/invoices/missing-record");
    await page.getByRole("heading", { name: "Invoice not found" }).waitFor({ timeout: 15_000 });
    await measure(page, "1440x900-record-error");

    await open(page, "/finance/reports");
    await page.getByRole("heading", { name: "Reporting" }).waitFor({ timeout: 15_000 });
    await measure(page, "1440x900-reporting");

    await open(page, "/work/reconciliation");
    await page.getByText("INV-2026-084").first().waitFor({ timeout: 15_000 });
    await measure(page, "1440x900-reconciliation");

    await context.close();
  }

  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    await seedSession(context);
    const page = await context.newPage();
    watch(page, "1280x800");
    await open(page, "/");
    await page.getByRole("heading", { name: "Business overview" }).waitFor({ timeout: 15_000 });
    await measure(page, "1280x800-dashboard");
    await open(page, "/finance/transactions");
    await page.getByRole("heading", { name: "Transactions" }).waitFor({ timeout: 15_000 });
    await measure(page, "1280x800-transaction-list");
    await context.close();
  }

  {
    const context = await browser.newContext({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 1 });
    await seedSession(context);
    const page = await context.newPage();
    watch(page, "1024x768");
    await open(page, "/finance");
    await page.getByRole("heading", { name: "Finance overview" }).waitFor({ timeout: 15_000 });
    await measure(page, "1024x768-finance-overview");
    await context.close();
  }

  {
    const context = await browser.newContext({ viewport: { width: 768, height: 1024 }, deviceScaleFactor: 1 });
    await seedSession(context);
    const page = await context.newPage();
    watch(page, "768x1024");
    await open(page, "/work/reconciliation");
    await page.getByText("INV-2026-084").first().waitFor({ timeout: 15_000 });
    await measure(page, "768x1024-reconciliation", { mobile: true });
    await context.close();
  }

  {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    await seedSession(context);
    const page = await context.newPage();
    watch(page, "390x844");

    await open(page, "/");
    await page.getByRole("heading", { name: "Business overview" }).waitFor({ timeout: 15_000 });
    await measure(page, "390x844-mobile-dashboard", { mobile: true });

    await open(page, "/finance/invoices");
    await page.getByRole("link", { name: "INV-2026-084" }).waitFor({ timeout: 15_000 });
    await measure(page, "390x844-mobile-financial-records", { mobile: true });

    await open(page, "/finance/invoices/new");
    await page.getByRole("heading", { name: "New customer invoice" }).waitFor({ timeout: 15_000 });
    await measure(page, "390x844-mobile-invoice-composition", { mobile: true });

    await context.close();
  }

  // Loading state: throttle CPU and navigate in-app so the invoice skeleton is visible before data resolves.
  {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    await seedSession(context);
    const page = await context.newPage();
    watch(page, "1440x900-loading");
    await open(page, "/");
    await page.getByRole("heading", { name: "Business overview" }).waitFor({ timeout: 15_000 });
    const client = await context.newCDPSession(page);
    await client.send("Debugger.enable");
    await client.send("Emulation.setCPUThrottlingRate", { rate: 50 });
    await page.locator(".dash-panel--attention .dash-panel__link").click();
    const skeleton = page.locator('[aria-label="Loading customer invoices"]');
    try {
      await skeleton.waitFor({ state: "visible", timeout: 6_000 });
      await client.send("Debugger.pause");
      const file = join(out, "1440x900-loading-invoices.png");
      const shot = await client.send("Page.captureScreenshot", { format: "png", fromSurface: true });
      writeFileSync(file, Buffer.from(shot.data, "base64"));
      await client.send("Debugger.resume");
      const overflow = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth);
      if (overflow > 1) issues.push(`1440x900-loading: horizontal overflow ${overflow}px`);
      results.push({ label: "1440x900-loading-invoices", file, metrics: { immediate: true, capturedWhileSkeletonVisible: true, horizontalOverflow: overflow } });
    } catch {
      issues.push("1440x900-loading: could not capture the invoice loading skeleton before data resolved");
    }
    await context.close();
  }
} finally {
  await browser.close();
}

writeFileSync(join(out, "metrics.json"), JSON.stringify({ results, issues }, null, 2));

if (issues.length) {
  console.error("Phase 04 finance capture issues:\n" + issues.join("\n"));
  process.exitCode = 1;
} else {
  console.log(`Captured ${results.length} Phase 04 finance screenshots with zero issues.`);
}
