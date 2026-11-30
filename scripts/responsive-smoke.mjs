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
  ["/", null],
  ["/data/res.partner", null],
  ["/data/sale.order", "Kanban"],
  ["/data/sale.order", "Graph"],
  ["/apps", null],
  ["/settings", null],
  ["/work/pos", null],
];

const browser = await chromium.launch({ executablePath: installedChromium() });
const failures = [];

for (const [width, height] of viewports) {
  const page = await browser.newPage({ viewport: { width, height }, isMobile: width < 768 });
  page.on("pageerror", (error) => failures.push(`${width}x${height}: ${error.message}`));
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  if (await page.getByLabel(/Email or username/i).count()) {
    await page.getByLabel(/Email or username/i).fill("demo@quanlinx.example");
    await page.getByLabel(/password/i).fill("SpectrumDemo!24");
    await page.getByRole("button", { name: /sign in/i }).click();
    await page.waitForLoadState("networkidle");
  }
  await page.evaluate(() => localStorage.setItem("quanlinx.settings.v1", JSON.stringify({ version: 1, values: {
    "i:inventory:inventory.barcode.enabled": true,
    "c:company-1:manufacturing:manufacturing.workOrders.enabled": true,
  } })));
  for (const [route, view] of checks) {
    await page.goto(`${baseUrl}${route}`, { waitUntil: "networkidle" });
    if (view) {
      const tab = page.getByRole("tab", { name: view });
      if (await tab.count()) await tab.click();
    }
    const state = await page.evaluate(() => ({
      inner: window.innerWidth,
      scroll: document.documentElement.scrollWidth,
    }));
    if (state.scroll > state.inner + 1) {
      failures.push(`${width}x${height} ${route}${view ? ` (${view})` : ""}: page overflow ${state.scroll}px > ${state.inner}px`);
    }
  }
  await page.close();
}

await browser.close();
if (failures.length) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
} else {
  console.log(`Responsive smoke passed: ${viewports.length} viewports, ${checks.length} checks each.`);
}
