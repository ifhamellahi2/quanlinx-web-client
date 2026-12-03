import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

function installedChromium() {
  const explicit = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
  if (explicit) return explicit;
  const root = process.env.PLAYWRIGHT_BROWSERS_PATH ?? join(process.env.LOCALAPPDATA ?? "", "ms-playwright");
  if (!existsSync(root)) return undefined;
  const folder = readdirSync(root).find((name) => /^chromium-\d+$/.test(name) && existsSync(join(root, name, "chrome-win64", "chrome.exe")));
  return folder ? join(root, folder, "chrome-win64", "chrome.exe") : undefined;
}

const baseUrl = process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:4173";
const viewports = [
  [320, 640], [375, 812], [390, 844], [430, 932], [768, 1024],
  [1024, 768], [1280, 800], [1440, 900], [1920, 1080],
];
const checks = [
  ["/", /Business overview/i],
  ["/finance", /Finance overview/i],
  ["/finance/invoices", /Customer invoices/i],
  ["/finance/invoices/new", /New customer invoice/i],
  ["/finance/reports", /Reporting/i],
  ["/work/reconciliation", /Bank reconciliation/i],
  ["/data/res.partner", /customer/i],
  ["/data/sale.order", /sales/i, "Kanban"],
  ["/data/sale.order", /sales/i, "Revenue graph"],
  ["/apps", /Application Center/i],
  ["/settings", /settings/i],
  ["/work/pos", /Point of Sale/i],
  ["/work/barcode", /Barcode operations/i],
  ["/work/manufacturing", /Manufacturing workstation/i],
  ["/work/documents", /^Documents$/im],
  ["/work/discuss", /Connect/i],
  ["/work/planning", /Planning/i],
  ["/work/previews", /Document previews/i],
  ["/work/import", /Data import/i],
  ["/work/export", /Data export/i],
];

const failures = [];
const browser = await chromium.launch({ executablePath: installedChromium() });

function watch(page, label) {
  page.on("pageerror", (error) => failures.push(`${label}: page error: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const url = message.location().url ?? "unknown";
    if (/\/favicon\.ico$/.test(url)) return;
    failures.push(`${label}: console error (${url}): ${message.text()}`);
  });
  page.on("response", (response) => {
    if (response.status() >= 400 && !/\/favicon\.ico$/.test(response.url())) {
      failures.push(`${label}: HTTP ${response.status()} ${response.url()}`);
    }
  });
}

async function installSession(context) {
  await context.addInitScript(() => {
    localStorage.setItem("quanlinx.mock-auth.session", JSON.stringify({
      userId: "user-demo", companyId: "company-1", databaseId: "operations-demo",
      issuedAt: Date.now(), expiresAt: Date.now() + 8 * 60 * 60 * 1000,
    }));
    localStorage.setItem("quanlinx.settings.v1", JSON.stringify({ version: 1, values: {
      "i:inventory:inventory.barcode.enabled": true,
      "c:company-1:manufacturing:manufacturing.workOrders.enabled": true,
    } }));
    localStorage.setItem("quanlinx.mock-applications.v1", JSON.stringify({ version: 1, companies: {
      "company-1": {
        documents: { state: "installed", installedVersion: "2.4.0", companyEnabled: true },
        discuss: { state: "installed", installedVersion: "2.5.0", companyEnabled: true },
      },
    } }));
  });
}

try {
  for (const [width, height] of viewports) {
    const label = `${width}x${height}`;
    const options = { viewport: { width, height }, isMobile: width < 768 };

    const authContext = await browser.newContext(options);
    try {
      const authPage = await authContext.newPage();
      watch(authPage, `${label} /auth/sign-in`);
      await authPage.goto(`${baseUrl}/auth/sign-in`, { waitUntil: "networkidle" });
      await authPage.getByRole("button", { name: "Sign in" }).waitFor({ state: "visible", timeout: 10_000 });
    } catch (error) {
      failures.push(`${label} /auth/sign-in: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      await authContext.close();
    }

    const context = await browser.newContext(options);
    try {
      await installSession(context);
      const page = await context.newPage();
      watch(page, label);
      for (const [route, expected, view] of checks) {
        await page.goto(`${baseUrl}${route}`, { waitUntil: "networkidle" });
        await page.locator("main").waitFor({ state: "visible", timeout: 10_000 });
        assert.match(await page.locator("main").innerText(), expected, `${label} ${route}: expected page content is missing`);
        if (view) {
          const tab = page.getByRole("tab", { name: view, exact: true });
          assert.equal(await tab.count(), 1, `${label} ${route}: ${view} tab is missing`);
          await tab.click();
          await page.waitForFunction((name) => Array.from(document.querySelectorAll('[role="tab"]'))
            .some((node) => node.textContent?.trim() === name && node.getAttribute("aria-selected") === "true"), view, { timeout: 10_000 })
            .catch(() => { throw new Error(`${label} ${route}: ${view} tab did not activate`); });
        }
        const state = await page.evaluate(() => ({
          inner: window.innerWidth,
          scroll: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
        }));
        assert.ok(state.scroll <= state.inner + 1, `${label} ${route}${view ? ` (${view})` : ""}: page overflow ${state.scroll}px > ${state.inner}px`);
      }
    } catch (error) {
      failures.push(`${label}: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
} else {
  console.log(`Responsive smoke passed: ${viewports.length} viewports, ${checks.length} checks each, no page/console/HTTP errors.`);
}

