import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";

const root = process.cwd();
const out = resolve(root, "screenshots", "spectrum-v2-phase-02-auth");
const base = process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:4173";
mkdirSync(out, { recursive: true });

const browserFolder = join(process.env.LOCALAPPDATA ?? "", "ms-playwright");
const installed = readdirSync(browserFolder).find((name) => /^chromium-\d+$/.test(name));
const browser = await chromium.launch({
  headless: true,
  ...(installed ? { executablePath: join(browserFolder, installed, "chrome-win64", "chrome.exe") } : {}),
});

const routes = [
  ["sign-in", "/auth/sign-in"],
  ["create-account", "/auth/create-account"],
  ["create-account-pending", "/auth/create-account/pending"],
  ["forgot-password", "/auth/forgot-password"],
  ["recovery-confirmation", "/auth/recovery-confirmation"],
  ["reset-confirmation", "/auth/reset-confirmation"],
  ["reset-password", "/auth/reset-password/demo-reset-token"],
  ["session-expired", "/auth/session-expired"],
  ["access-denied", "/auth/access-denied"],
  ["sign-out", "/auth/sign-out"],
  ["invitation", "/auth/invitation/demo-invite-7b6"],
  ["activate", "/auth/activate/demo-invite-7b6"],
];

const viewports = [
  { width: 1440, height: 900, routes: routes.map(([name]) => name) },
  { width: 1280, height: 800, routes: ["sign-in", "create-account"] },
  { width: 768, height: 1024, routes: ["sign-in", "create-account"] },
  { width: 390, height: 844, routes: ["sign-in", "create-account", "forgot-password", "invitation", "sign-out"] },
  { width: 320, height: 640, routes: ["sign-in", "create-account"] },
];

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

async function capture(page, label, width) {
  await page.locator(".auth-v2").waitFor({ state: "visible", timeout: 15_000 });
  await page.evaluate(() => document.fonts.ready);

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
    const padding = (selector) => {
      const element = node(selector);
      return element ? getComputedStyle(element).paddingLeft : null;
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
    const clipped = Array.from(document.querySelectorAll(".auth-v2 *"))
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
        h1: style(".authv2-card__header h1"),
        body: style(".auth-v2"),
        input: style(".authv2-form .input"),
      },
      dimensions: {
        card: box(".authv2-card"),
        input: box(".authv2-form .input"),
        button: box(".authv2-button"),
        cardPaddingLeft: padding(".authv2-card"),
        mainPaddingLeft: padding(".authv2-main"),
      },
      contrast: {
        headingOnPaper: contrastPair(".authv2-card__header h1", ".authv2-card"),
        secondaryOnPaper: contrastPair(".authv2-card__header > p:last-child", ".authv2-card"),
        linkOnPaper: contrastPair(".authv2-link", ".authv2-card"),
        primaryButton: contrastPair(".authv2-button--primary", ".authv2-button--primary"),
        dangerButton: contrastPair(".authv2-button--danger", ".authv2-button--danger"),
      },
      horizontalOverflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth,
      clipped,
    };
  });

  if (metrics.horizontalOverflow > 1) issues.push(`${label}: horizontal overflow ${metrics.horizontalOverflow}px`);
  if (metrics.clipped.length) issues.push(`${label}: clipped elements: ${metrics.clipped.join(", ")}`);
  if (!metrics.fonts.inter || !metrics.fonts.spaceGrotesk) issues.push(`${label}: required fonts not loaded`);
  if (metrics.computed.h1 && (metrics.computed.h1.fontSize !== "28px" || metrics.computed.h1.lineHeight !== "36px")) {
    issues.push(`${label}: unexpected h1 metrics ${JSON.stringify(metrics.computed.h1)}`);
  }
  if (metrics.dimensions.input) {
    const minimum = width <= 480 ? 44 : 40;
    if (metrics.dimensions.input.height < minimum) issues.push(`${label}: input height ${metrics.dimensions.input.height}px below ${minimum}px`);
  }
  if (metrics.dimensions.button) {
    const minimum = width <= 480 ? 44 : 40;
    if (metrics.dimensions.button.height < minimum) issues.push(`${label}: button height ${metrics.dimensions.button.height}px below ${minimum}px`);
  }
  for (const [name, value] of Object.entries(metrics.contrast)) {
    if (typeof value === "number" && value < 4.5) issues.push(`${label}: low contrast ${name} ${value}:1`);
  }

  const file = join(out, `${label}.png`);
  await page.screenshot({ path: file, fullPage: true });
  results.push({ label, file, metrics });
}

for (const viewport of viewports) {
  const { width, height } = viewport;
  const size = `${width}x${height}`;

  for (const name of viewport.routes) {
    const [, path] = routes.find(([routeName]) => routeName === name);
    const label = `${size}-${name}`;
    const context = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: 1,
      isMobile: width < 600,
      hasTouch: width < 600,
    });
    const page = await context.newPage();
    watch(page, label);
    await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
    await capture(page, label, width);
    await context.close();
  }

  if (width === 1440 || width === 390) {
    const label = `${size}-2fa`;
    const context = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: 1,
      isMobile: width < 600,
      hasTouch: width < 600,
    });
    const page = await context.newPage();
    watch(page, label);
    await page.goto(`${base}/auth/sign-in`, { waitUntil: "networkidle" });
    await page.getByLabel("Email or username").fill("samira@quanlinx.example");
    await page.getByLabel("Password").fill("SpectrumDemo!24");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.waitForURL(/\/auth\/2fa$/, { timeout: 15_000 });
    await capture(page, label, width);
    await page.getByRole("link", { name: "Use a recovery code instead" }).click();
    await page.waitForURL(/\/auth\/recovery-code$/, { timeout: 15_000 });
    await capture(page, `${size}-recovery-code`, width);
    await context.close();
  }
}

await browser.close();
writeFileSync(join(out, "metrics.json"), `${JSON.stringify(results, null, 2)}\n`);
if (issues.length) {
  console.error(`${issues.length} issue(s):\n${issues.join("\n")}`);
  process.exitCode = 1;
} else {
  console.log(`${results.length} screenshots and metrics captured in ${out}; no overflow, font, contrast, dimension, or runtime errors.`);
}
