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

const out = resolve(process.cwd(), "screenshots", "spectrum-v2-phase-06-settings");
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

async function seed(context, userId) {
  await context.addInitScript((id) => {
    localStorage.setItem("quanlinx.mock-auth.session", JSON.stringify({
      userId: id, companyId: "company-1", databaseId: "operations-demo",
      issuedAt: Date.now(), expiresAt: Date.now() + 8 * 60 * 60 * 1000,
    }));
  }, userId);
}

async function measure(page, label, { mobile = false } = {}) {
  await page.evaluate(() => document.fonts.ready);
  const metrics = await page.evaluate(() => {
    const box = (selector) => {
      const element = document.querySelector(selector);
      if (!element) return null;
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return {
        width: Math.round(rect.width), height: Math.round(rect.height),
        top: Math.round(rect.top), fontSize: style.fontSize, fontFamily: style.fontFamily,
      };
    };
    const controls = Array.from(document.querySelectorAll([
      ".settings-content input:not([type='checkbox']):not([type='radio']):not([type='file'])",
      ".settings-content select",
      ".settings-content .button:not(.button--sm)",
      ".app-catalog input:not([type='checkbox'])",
      ".app-catalog .button:not(.button--sm)",
      ".admin-panel select",
      ".admin-panel .button:not(.button--sm)",
    ].join(",")))
      .filter((element) => !element.closest(".engine-table__actions, .engine-pagination"))
      .filter((element) => element.getBoundingClientRect().height > 0)
      .map((element) => ({
        label: (element.getAttribute("aria-label") ?? element.textContent ?? element.tagName).trim().slice(0, 48),
        height: Math.round(element.getBoundingClientRect().height),
      }));
    const clipped = Array.from(document.querySelectorAll(".page *"))
      .filter((element) => {
        if (element.clientWidth <= 1 || element.clientHeight <= 1) return false;
        if (element.closest("select, .sr-only, thead, .settings-nav, .settings-search__results")) return false;
        const style = getComputedStyle(element);
        return element.scrollWidth > element.clientWidth + 1
          && !["auto", "scroll"].includes(style.overflowX)
          && style.textOverflow !== "ellipsis"
          && !["INPUT", "TEXTAREA", "SELECT", "SVG", "PATH"].includes(element.tagName);
      })
      .slice(0, 8)
      .map((element) => `${element.tagName.toLowerCase()}.${String(element.className).replace(/\s+/g, ".")}`.slice(0, 100));
    return {
      viewport: { width: window.innerWidth, height: window.innerHeight },
      horizontalOverflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth,
      heading: box(".page h1"),
      rail: box(".settings-rail"),
      content: box(".settings-content"),
      field: box(".setting-field"),
      card: box(".app-card"),
      controls,
      clipped,
      navLinks: document.querySelectorAll(".settings-nav__link").length,
      selectedCategory: document.querySelector(".settings-nav__link[aria-current='page']")?.textContent?.trim() ?? null,
    };
  });
  if (metrics.horizontalOverflow > 1) issues.push(`${label}: horizontal overflow ${metrics.horizontalOverflow}px`);
  if (metrics.clipped.length) issues.push(`${label}: clipped: ${metrics.clipped.join(", ")}`);
  const minimum = mobile ? 44 : 36;
  for (const control of metrics.controls) {
    if (control.height > 0 && control.height < minimum) issues.push(`${label}: control "${control.label}" is ${control.height}px`);
  }
  if (metrics.viewport.width > 960 && metrics.rail && metrics.content && metrics.rail.width > metrics.content.width) {
    issues.push(`${label}: settings rail wider than content`);
  }
  audit.push({ label, ...metrics });
}

async function capture(page, path, label, { userId, viewport, fullPage = true, mobile = false, waitFor } = {}) {
  await page.setViewportSize({ width: viewport.width, height: viewport.height });
  await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
  await page.locator("main").waitFor({ state: "visible", timeout: 15_000 });
  await page.locator(".page h1").first().waitFor({ state: "visible", timeout: 15_000 });
  await page.waitForTimeout(150);
  await measure(page, label, { mobile });
  await page.screenshot({ path: join(out, `${label}.png`), fullPage });
}

const admin = "user-samira";
const member = "user-demo";

const desktop = [
  ["/settings", "1440x900-settings-landing", member, "Configure the workspace"],
  ["/settings/general", "1440x900-settings-general", member, "Organization information"],
  ["/apps", "1440x900-application-center", member, "Catalog"],
  ["/apps/field-service/configure", "1440x900-app-config-field-service", member, "Field Service configuration"],
  ["/apps/equipment-rental/configure", "1440x900-app-config-equipment-rental", member, "Equipment Rental configuration"],
  ["/apps/field-service", "1440x900-app-detail-field-service", member, "About"],
  ["/admin/users", "1440x900-admin-members", admin, "Members"],
  ["/admin/invitations", "1440x900-admin-invitations", admin, "Invitations"],
  ["/admin/roles", "1440x900-admin-roles", admin, "Roles"],
  ["/admin/permissions", "1440x900-admin-permissions", admin, "Access permissions"],
  ["/admin/security", "1440x900-admin-security", admin, "Security"],
  ["/settings/profile", "1440x900-settings-profile", member, "My profile"],
];

{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await seed(context, member);
  const memberPage = await context.newPage();
  watch(memberPage, "1440x900");
  for (const [path, label, userId, waitFor] of desktop.filter((entry) => entry[2] === member)) {
    await capture(memberPage, path, label, { userId, viewport: { width: 1440, height: 900 }, waitFor });
  }
  await context.close();

  const adminContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await seed(adminContext, admin);
  const adminPage = await adminContext.newPage();
  watch(adminPage, "1440x900-admin");
  for (const [path, label, userId, waitFor] of desktop.filter((entry) => entry[2] === admin)) {
    await capture(adminPage, path, label, { userId, viewport: { width: 1440, height: 900 }, waitFor });
  }
  await adminContext.close();
}

for (const viewport of [
  { width: 1920, height: 1080, label: "1920x1080", mobile: false },
  { width: 1440, height: 900, label: "1440x900", mobile: false },
  { width: 1280, height: 800, label: "1280x800", mobile: false },
  { width: 1024, height: 768, label: "1024x768", mobile: false },
  { width: 768, height: 1024, label: "768x1024", mobile: true },
  { width: 390, height: 844, label: "390x844", mobile: true },
  { width: 320, height: 640, label: "320x640", mobile: true },
]) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: 1, isMobile: viewport.mobile, hasTouch: viewport.mobile,
  });
  await seed(context, member);
  const page = await context.newPage();
  watch(page, viewport.label);
  await capture(page, "/settings", `${viewport.label}-settings-landing`, {
    userId: member, viewport, mobile: viewport.mobile, waitFor: "Configure the workspace",
  });
  if (viewport.mobile) {
    await capture(page, "/apps", `${viewport.label}-application-center`, {
      userId: member, viewport, mobile: true, waitFor: "Catalog",
    });
  }
  await context.close();
}

{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await seed(context, admin);
  const page = await context.newPage();
  watch(page, "390x844-admin");
  await capture(page, "/admin/users", "390x844-admin-members", { userId: admin, viewport: { width: 390, height: 844 }, mobile: true, waitFor: "Members" });
  await context.close();
}

writeFileSync(join(out, "measurements.json"), JSON.stringify({ generatedAt: new Date().toISOString(), base, audit, issues }, null, 2));
await browser.close();

if (issues.length) {
  console.error(`Capture completed with ${issues.length} issue(s):`);
  for (const issue of issues) console.error(`- ${issue}`);
  process.exit(1);
}
console.log(`Capture passed: ${audit.length} screens, ${audit.reduce((total, entry) => total + entry.navLinks, 0)} navigation links audited.`);
