import { chromium } from "playwright";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
const root = join(process.env.LOCALAPPDATA ?? "", "ms-playwright");
const folder = readdirSync(root).find((n) => /^chromium-\d+$/.test(n));
const out = "screenshots/spectrum-v2-phase-09-2-final/after";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: join(root, folder, "chrome-win64", "chrome.exe") });
async function shot(name, path, viewport, company = "company-1", action) {
  const context = await browser.newContext({ viewport, isMobile: viewport.width < 821, hasTouch: viewport.width < 821 });
  await context.addInitScript(({ company }) => {
    localStorage.setItem("quanlinx.mock-auth.session", JSON.stringify({ userId: "user-demo", companyId: company, databaseId: company === "company-2" ? "northstar-demo" : company === "company-3" ? "textile-demo" : "operations-demo", issuedAt: Date.now(), expiresAt: Date.now() + 3600000 }));
    localStorage.setItem("quanlinx.mock-applications.v1", JSON.stringify({ version: 1, companies: { [company]: { discuss: { state: "installed", installedVersion: "2.5.0", companyEnabled: true }, documents: { state: "installed", installedVersion: "2.4.0", companyEnabled: true } } } }));
  }, { company });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:4173" + path, { waitUntil: "networkidle" });
  await page.locator("main").waitFor();
  if (action) await action(page);
  await page.waitForTimeout(250);
  await page.screenshot({ path: join(out, name + ".png"), fullPage: true });
  console.log("captured", name);
  await context.close();
}
const d = { width: 1440, height: 900 };
const m = { width: 390, height: 844 };
await shot("1440-connect", "/work/discuss", d);
await shot("1440-connect-record-shared", "/work/discuss", d, "company-1", async (page) => { const b = page.getByRole("button", { name: /Share Sales/ }); if (await b.count()) await b.first().click(); const s = page.getByRole("button", { name: "Add mock message" }); if (await s.count()) await s.first().click(); });
await shot("1440-dashboard-northstar", "/", d, "company-2");
await shot("1440-record-pulse", "/data/res.partner", d, "company-1", async (page) => { const open = page.getByRole("button", { name: "Open" }).first(); if (await open.count()) { await open.click(); await page.waitForTimeout(400); } });
await shot("390-connect", "/work/discuss", m);
await shot("390-dashboard-northstar", "/", m, "company-2");
await browser.close();
