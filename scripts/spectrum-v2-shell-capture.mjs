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

const root = process.cwd();
const out = resolve(root, "screenshots", "spectrum-v2-phase-03-shell");
const base = process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:4173";
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  executablePath: installedChromium(),
});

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

async function seedSession(context, { userId = "user-samira", companyId = "company-1" } = {}) {
  await context.addInitScript(({ userId, companyId }) => {
    localStorage.setItem("quanlinx.mock-auth.session", JSON.stringify({
      userId,
      companyId,
      databaseId: "operations-demo",
      issuedAt: Date.now(),
      expiresAt: Date.now() + 8 * 60 * 60 * 1000,
    }));
  }, { userId, companyId });
}

async function measureAndCapture(page, label, { fullPage = false, checkCollapsed = false, isMobile = false } = {}) {
  await page.locator(".spectrum-v2-shell").waitFor({ state: "visible", timeout: 15_000 });
  await page.evaluate(() => document.fonts.ready);

  const metrics = await page.evaluate(({ checkCollapsed, isMobile }) => {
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

    const clipped = Array.from(document.querySelectorAll(".sidebar *, .topbar *, .mobile-bottom-nav *"))
      .filter((element) => {
        const computed = getComputedStyle(element);
        return element.clientWidth > 0
          && element.scrollWidth > element.clientWidth + 1
          && !["auto", "scroll"].includes(computed.overflowX)
          && computed.textOverflow !== "ellipsis"
          && !["INPUT", "TEXTAREA", "SELECT", "SVG", "path"].includes(element.tagName);
      })
      .slice(0, 8)
      .map((element) => `${element.tagName.toLowerCase()}.${String(element.className)}`.slice(0, 100));

    return {
      viewport: { innerWidth: window.innerWidth, innerHeight: window.innerHeight },
      fonts: {
        inter: document.fonts.check('14px "Inter Variable"'),
        spaceGrotesk: document.fonts.check('28px "Space Grotesk Variable"'),
      },
      computed: {
        navItem: style(".shell-nav__link"),
        crumb: style(".topbar__crumb"),
      },
      dimensions: {
        sidebar: isMobile ? null : box(".sidebar"),
        topbar: box(".topbar"),
        navRow: isMobile ? null : box(".shell-nav__application"),
        searchTrigger: box(".command-trigger"),
        notificationTrigger: box(".notification-trigger"),
        mobileNavLink: isMobile ? box(".mobile-bottom-nav__link") : null,
      },
      contrast: {
        navTextOnSidebar: isMobile ? null : contrastPair(".shell-nav__link", ".sidebar"),
        userSecondaryOnSidebar: (isMobile || checkCollapsed) ? null : contrastPair(".shell-user__copy small", ".sidebar"),
        crumbOnHeader: contrastPair(".topbar__crumb strong", ".topbar"),
        searchTextOnTrigger: isMobile ? null : contrastPair(".command-trigger span", ".command-trigger"),
      },
      horizontalOverflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth,
      clipped,
      activeNavCount: document.querySelectorAll('.shell-nav [aria-current="page"]').length,
    };
  }, { checkCollapsed, isMobile });

  if (metrics.horizontalOverflow > 1) issues.push(`${label}: horizontal overflow ${metrics.horizontalOverflow}px`);
  if (metrics.clipped.length) issues.push(`${label}: clipped shell elements: ${metrics.clipped.join(", ")}`);
  if (!metrics.fonts.inter || !metrics.fonts.spaceGrotesk) issues.push(`${label}: required fonts not loaded`);
  if (metrics.dimensions.topbar && metrics.dimensions.topbar.height !== 56) {
    issues.push(`${label}: topbar height ${metrics.dimensions.topbar.height}px !== 56px`);
  }
  if (!isMobile && metrics.dimensions.sidebar) {
    const expectedWidth = checkCollapsed ? 64 : (metrics.viewport.innerWidth <= 1100 ? 228 : 240);
    if (Math.abs(metrics.dimensions.sidebar.width - expectedWidth) > 2) {
      issues.push(`${label}: sidebar width ${metrics.dimensions.sidebar.width}px !== ${expectedWidth}px`);
    }
  }
  if (!isMobile && metrics.dimensions.searchTrigger) {
    const { width, height } = metrics.dimensions.searchTrigger;
    if (width < 180 || width > 220 || height < 32 || height > 36) {
      issues.push(`${label}: desktop search trigger ${width}x${height} out of target 180-220 x 32-36`);
    }
  }
  if (isMobile && metrics.dimensions.searchTrigger && (metrics.dimensions.searchTrigger.width < 44 || metrics.dimensions.searchTrigger.height < 44)) {
    issues.push(`${label}: mobile search trigger below 44px: ${JSON.stringify(metrics.dimensions.searchTrigger)}`);
  }
  if (isMobile && metrics.dimensions.notificationTrigger && (metrics.dimensions.notificationTrigger.width < 44 || metrics.dimensions.notificationTrigger.height < 44)) {
    issues.push(`${label}: mobile notification trigger below 44px: ${JSON.stringify(metrics.dimensions.notificationTrigger)}`);
  }
  for (const [name, value] of Object.entries(metrics.contrast)) {
    if (typeof value === "number" && value < 4.5) issues.push(`${label}: low contrast ${name} ${value}:1`);
  }

  const file = join(out, `${label}.png`);
  await page.screenshot({ path: file, fullPage });
  results.push({ label, file, metrics });
}

try {
  // 1. Desktop 1440x900: Expanded sidebar, Nested app nav, Active destination, Account menu, Workspace switcher, Profile, Command palette, Notifications, Settings
  {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    await seedSession(context);
    const page = await context.newPage();
    watch(page, "1440x900");

    await page.goto(`${base}/`, { waitUntil: "networkidle" });
    await page.getByText("Business overview", { exact: true }).first().waitFor({ state: "visible", timeout: 15_000 });
    await measureAndCapture(page, "1440x900-expanded-sidebar");

    // Nested app nav + active business destination (/data/sale.order)
    await page.goto(`${base}/data/sale.order`, { waitUntil: "networkidle" });
    await page.getByRole("link", { name: "Sales order", exact: true }).waitFor({ state: "visible", timeout: 15_000 });
    await measureAndCapture(page, "1440x900-nested-active-destination");

    // Collapsed sidebar + collapsed submenu popover
    await page.getByRole("button", { name: "Collapse navigation" }).click();
    await page.getByRole("button", { name: "Expand navigation" }).waitFor({ state: "visible", timeout: 10_000 });
    await measureAndCapture(page, "1440x900-collapsed-sidebar", { checkCollapsed: true });

    await page.getByRole("button", { name: "Sales", exact: true }).click();
    await page.locator(".spectrum-v2-nav-popover").waitFor({ state: "visible", timeout: 10_000 });
    await measureAndCapture(page, "1440x900-collapsed-submenu-popover", { checkCollapsed: true });
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Expand navigation" }).click();

    // Account menu
    await page.getByRole("button", { name: "Open account menu" }).click();
    await page.getByRole("menuitem", { name: /Switch workspace/ }).waitFor({ state: "visible", timeout: 10_000 });
    await measureAndCapture(page, "1440x900-account-menu");

    // Workspace switcher
    await page.getByRole("menuitem", { name: /Switch workspace/ }).click();
    await page.getByRole("menuitem", { name: /Northstar Foods Demo/ }).waitFor({ state: "visible", timeout: 10_000 });
    await measureAndCapture(page, "1440x900-workspace-switcher");
    await page.keyboard.press("Escape");

    // My profile dialog
    await page.getByRole("button", { name: "Open account menu" }).click();
    await page.getByRole("menuitem", { name: /My profile/ }).click();
    await page.locator(".spectrum-v2-dialog").waitFor({ state: "visible", timeout: 10_000 });
    await measureAndCapture(page, "1440x900-profile-dialog");
    await page.keyboard.press("Escape");

    // Command palette
    await page.getByRole("button", { name: "Search workspace" }).click();
    const searchInput = page.getByRole("combobox", { name: "Search applications, records, actions and settings" });
    await searchInput.fill("in");
    await page.locator(".command-result").first().waitFor({ state: "visible", timeout: 10_000 });
    await measureAndCapture(page, "1440x900-command-palette");
    await page.keyboard.press("Escape");

    // Notifications popover
    await page.getByRole("button", { name: /Notifications/ }).click();
    await page.locator(".spectrum-v2-popover").waitFor({ state: "visible", timeout: 10_000 });
    await measureAndCapture(page, "1440x900-notifications");
    await page.keyboard.press("Escape");

    // Settings access + Application Center link
    await page.getByRole("button", { name: "Open account menu" }).click();
    await page.getByRole("menuitem", { name: /^Settings$/ }).click();
    await page.getByRole("heading", { name: "Settings Center" }).waitFor({ state: "visible", timeout: 10_000 });
    await measureAndCapture(page, "1440x900-settings-access");

    await context.close();
  }

  // 2. Laptop 1280x800 & Tablet 768x1024
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    await seedSession(context);
    const page = await context.newPage();
    watch(page, "1280x800");
    await page.goto(`${base}/`, { waitUntil: "networkidle" });
    await measureAndCapture(page, "1280x800-dashboard");
    await context.close();
  }

  {
    const context = await browser.newContext({ viewport: { width: 768, height: 1024 }, deviceScaleFactor: 1 });
    await seedSession(context);
    const page = await context.newPage();
    watch(page, "768x1024");
    await page.goto(`${base}/`, { waitUntil: "networkidle" });
    await measureAndCapture(page, "768x1024-tablet-shell", { isMobile: true });
    await context.close();
  }

  // 3. Mobile 390x844 & 320x640
  for (const [width, height] of [[390, 844], [320, 640]]) {
    const label = `${width}x${height}`;
    const context = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: 1,
      isMobile: true,
      hasTouch: true,
    });
    await seedSession(context);
    const page = await context.newPage();
    watch(page, label);

    await page.goto(`${base}/`, { waitUntil: "networkidle" });
    await measureAndCapture(page, `${label}-mobile-dashboard`, { isMobile: true });

    await page.getByRole("button", { name: "More workspace options" }).click();
    await page.locator(".spectrum-v2-mobile-menu").waitFor({ state: "visible", timeout: 10_000 });
    await measureAndCapture(page, `${label}-mobile-more-menu`, { isMobile: true });

    await context.close();
  }
} finally {
  await browser.close();
}

writeFileSync(join(out, "metrics.json"), JSON.stringify({ results, issues }, null, 2));

if (issues.length) {
  console.error("Shell capture issues:\n" + issues.join("\n"));
  process.exitCode = 1;
} else {
  console.log(`Captured ${results.length} Phase 03 shell screenshots cleanly with zero issues.`);
}
