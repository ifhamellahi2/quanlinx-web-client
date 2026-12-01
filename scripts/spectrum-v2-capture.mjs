import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";

const root = process.cwd();
const out = resolve(root, "screenshots", "spectrum-v2-phase-01");
const base = process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:4173";
mkdirSync(out, { recursive: true });

const browserFolder = join(process.env.LOCALAPPDATA ?? "", "ms-playwright");
const installed = readdirSync(browserFolder).find((name) => /^chromium-\d+$/.test(name));
const browser = await chromium.launch({
  headless: true,
  ...(installed ? { executablePath: join(browserFolder, installed, "chrome-win64", "chrome.exe") } : {}),
});

const shots = [
  { width: 1440, height: 900, tab: "Foundations" },
  { width: 1440, height: 900, tab: "Components" },
  { width: 1440, height: 900, tab: "Shell" },
  { width: 1440, height: 900, tab: "Settings" },
  { width: 1440, height: 900, tab: "Access" },
  { width: 1280, height: 800, tab: "Foundations" },
  { width: 1280, height: 800, tab: "Components" },
  { width: 768, height: 1024, tab: "Foundations" },
  { width: 768, height: 1024, tab: "Components" },
  { width: 390, height: 844, tab: "Foundations" },
  { width: 390, height: 844, tab: "Components" },
  { width: 390, height: 844, tab: "Shell" },
  { width: 320, height: 640, tab: "Foundations" },
  { width: 320, height: 640, tab: "Components" },
];

const results = [];
const issues = [];

for (const shot of shots) {
  const { width, height, tab } = shot;
  const label = `${width}x${height}-${tab.toLowerCase()}`;
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    isMobile: width < 600,
    hasTouch: width < 600,
  });
  await context.addInitScript(() => {
    localStorage.setItem("quanlinx.mock-auth.session", JSON.stringify({
      userId: "user-demo",
      companyId: "company-1",
      databaseId: "operations-demo",
      issuedAt: Date.now(),
      expiresAt: Date.now() + 8 * 60 * 60 * 1000,
    }));
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => issues.push(`${label}: page error: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error" && !/\/favicon\.ico$/.test(message.location().url ?? "")) issues.push(`${label}: console error: ${message.text()}`);
  });
  page.on("response", (response) => {
    if (response.status() >= 400 && !/\/favicon\.ico$/.test(response.url())) issues.push(`${label}: HTTP ${response.status()} ${response.url()}`);
  });

  await page.goto(`${base}/dev/spectrum-v2`, { waitUntil: "networkidle" });
  await page.locator(".spectrum-v2").waitFor({ state: "visible", timeout: 15_000 });
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole("tab", { name: tab, exact: true }).click();
  await page.locator(".v2-panel").waitFor({ state: "visible" });

  const metrics = await page.evaluate(() => {
    const node = (selector) => document.querySelector(selector);
    const box = (selector) => {
      const element = node(selector);
      if (!element) return null;
      const rect = element.getBoundingClientRect();
      return { width: Math.round(rect.width), height: Math.round(rect.height) };
    };
    const style = (selector) => {
      const element = node(selector);
      if (!element) return null;
      const computed = getComputedStyle(element);
      return { fontFamily: computed.fontFamily, fontSize: computed.fontSize, lineHeight: computed.lineHeight };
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
    const contrastPair = (selector, backgroundSelector) => {
      const foreground = node(selector);
      const background = node(backgroundSelector);
      if (!foreground || !background) return null;
      return contrast(getComputedStyle(foreground).color, getComputedStyle(background).backgroundColor);
    };
    const clipped = Array.from(document.querySelectorAll(".spectrum-v2 *"))
      .filter((element) => {
        const computed = getComputedStyle(element);
        return element.clientWidth > 0
          && element.scrollWidth > element.clientWidth + 1
          && !["auto", "scroll"].includes(computed.overflowX)
          && computed.textOverflow !== "ellipsis"
          && !["INPUT", "TEXTAREA", "SELECT"].includes(element.tagName);
      })
      .slice(0, 8)
      .map((element) => `${element.tagName.toLowerCase()}.${element.className}`.slice(0, 100));

    return {
      viewport: { innerWidth: window.innerWidth, innerHeight: window.innerHeight, devicePixelRatio: window.devicePixelRatio },
      fonts: {
        inter: document.fonts.check('14px "Inter Variable"'),
        spaceGrotesk: document.fonts.check('28px "Space Grotesk Variable"'),
      },
      computed: {
        h1: style(".v2-page-head h1"),
        body: style(".spectrum-v2"),
        button: style(".v2-button"),
        input: style(".v2-input"),
        tableCell: style(".v2-table td"),
      },
      dimensions: {
        header: box(".v2-topbar"),
        search: box(".v2-topbar .v2-search-trigger"),
        sidebarExpanded: box(".v2-shell:not(.v2-shell--collapsed) .v2-sidebar"),
        sidebarCollapsed: box(".v2-shell--collapsed .v2-sidebar"),
        navRow: box(".v2-shell .v2-nav-item"),
        button: box(".v2-button"),
        input: box(".v2-input"),
        tableComfortable: box(".v2-table:not(.v2-table--compact) tbody tr"),
        tableCompact: box(".v2-table--compact tbody tr"),
        workspacePaddingLeft: node(".v2-main") ? getComputedStyle(node(".v2-main")).paddingLeft : null,
      },
      contrast: {
        bodyOnCanvas: contrastPair(".spectrum-v2", ".spectrum-v2"),
        secondaryOnPaper: contrastPair(".v2-hint", ".v2-card"),
        primaryButton: contrastPair(".v2-button--primary", ".v2-button--primary"),
        successStatus: contrastPair(".v2-status--success", ".v2-status--success"),
        dangerStatus: contrastPair(".v2-status--danger", ".v2-status--danger"),
      },
      horizontalOverflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth,
      clipped,
    };
  });

  if (metrics.horizontalOverflow > 1) issues.push(`${label}: horizontal overflow ${metrics.horizontalOverflow}px`);
  if (metrics.clipped.length) issues.push(`${label}: clipped elements: ${metrics.clipped.join(", ")}`);
  if (!metrics.fonts.inter || !metrics.fonts.spaceGrotesk) issues.push(`${label}: required fonts not loaded`);
  for (const [name, value] of Object.entries(metrics.contrast)) {
    if (typeof value === "number" && value < 4.5) issues.push(`${label}: low contrast ${name} ${value}:1`);
  }

  const file = join(out, `${label}.png`);
  await page.screenshot({ path: file, fullPage: true });
  results.push({ label, file, metrics });
  await context.close();
}

await browser.close();
writeFileSync(join(out, "metrics.json"), `${JSON.stringify(results, null, 2)}\n`);
if (issues.length) {
  console.error(`${issues.length} issue(s):\n${issues.join("\n")}`);
  process.exitCode = 1;
} else {
  console.log(`${results.length} screenshots and metrics captured in ${out}; no overflow, font, contrast, or runtime errors.`);
}
