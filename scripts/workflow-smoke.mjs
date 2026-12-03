import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
const failures = [];
const results = [];
let browser;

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

async function pageFor(label, { userId = "user-demo", companyId = "company-1", databaseId, apps = false } = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  await context.addInitScript(({ userId, companyId, databaseId, apps }) => {
    localStorage.setItem("quanlinx.mock-auth.session", JSON.stringify({
      userId, companyId, databaseId: databaseId ?? (companyId === "company-3" ? "textile-demo" : "operations-demo"),
      issuedAt: Date.now(), expiresAt: Date.now() + 8 * 60 * 60 * 1000,
    }));
    localStorage.setItem("quanlinx.settings.v1", JSON.stringify({ version: 1, values: {
      "i:inventory:inventory.barcode.enabled": true,
      [`c:${companyId}:manufacturing:manufacturing.workOrders.enabled`]: true,
    } }));
    if (apps) {
      localStorage.setItem("quanlinx.mock-applications.v1", JSON.stringify({ version: 1, companies: {
        [companyId]: {
          documents: { state: "installed", installedVersion: "2.4.0", companyEnabled: true },
          discuss: { state: "installed", installedVersion: "2.5.0", companyEnabled: true },
        },
      } }));
    }
  }, { userId, companyId, databaseId, apps });
  const page = await context.newPage();
  watch(page, label);
  return { context, page };
}

async function route(page, path) {
  await page.goto(`${baseUrl}${path}`, { waitUntil: "networkidle" });
  await page.locator("main").waitFor({ state: "visible", timeout: 15_000 });
}

async function choose(page, label, option) {
  const id = label.toLowerCase().replace(/\s+/g, "-");
  const trigger = page.locator(`button[role="combobox"][aria-labelledby="${id}-label"]`);
  await trigger.waitFor({ state: "visible", timeout: 10_000 });
  await trigger.click();
  await page.getByRole("option").filter({ hasText: option }).first().click();
}

async function fill(page, label, value) {
  const input = page.getByLabel(label, { exact: false });
  await input.waitFor({ state: "visible", timeout: 10_000 });
  await input.fill(value);
}

async function toast(page, text) {
  const region = page.locator(".toast-region");
  await region.getByText(text, { exact: false }).first().waitFor({ state: "visible", timeout: 10_000 });
}

async function run(label, fn) {
  let ctx;
  try {
    ctx = await fn();
    const note = typeof ctx === "string" ? ctx : ctx?.note;
    results.push(`PASS ${label}${note ? ` — ${note}` : ""}`);
  } catch (error) {
    failures.push(`${label}: ${error instanceof Error ? error.message : String(error)}`);
    results.push(`FAIL ${label}`);
  } finally {
    if (ctx?.context) await ctx.context.close();
  }
}

async function main() {
  browser = await chromium.launch({ executablePath: installedChromium(), headless: true });

  await run("A auth sign-in", async () => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    watch(page, "A auth");
    await page.goto(`${baseUrl}/auth/sign-in`, { waitUntil: "networkidle" });
    await fill(page, "Email or username", "demo@quanlinx.example");
    await fill(page, "Password", "SpectrumDemo!24");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.getByText("Business overview", { exact: true }).first().waitFor({ state: "visible", timeout: 15_000 });
    assert.match(page.url(), /\/($|dashboard)/);
    return { context, note: "authenticated into dashboard" };
  });

  await run("B POS checkout", async () => {
    const { context, page } = await pageFor("B POS");
    await route(page, "/work/pos");
    const open = page.getByRole("button", { name: "Open session", exact: true });
    if (await open.count()) {
      await open.click();
      await page.getByText("Session open", { exact: true }).first().waitFor({ state: "visible", timeout: 10_000 });
    }
    await page.locator("button.specialized-product").filter({ hasText: "FAB-COT-040" }).first().click();
    await fill(page, "Amount received (PKR)", "999999");
    await page.getByRole("button", { name: "Checkout", exact: true }).click();
    await toast(page, "Simulated checkout completed");
    return { context, note: "mock sale completed" };
  });

  await run("C barcode scan", async () => {
    const { context, page } = await pageFor("C barcode");
    await route(page, "/work/barcode");
    await fill(page, "Barcode / SKU", "NO-SUCH-SKU");
    await page.getByRole("button", { name: "Capture simulated scan" }).click();
    await page.getByText("Unknown barcode. No mock product matched this code.").waitFor({ state: "visible", timeout: 10_000 });
    await fill(page, "Barcode / SKU", "FAB-COT-040");
    await page.getByText("Product matched", { exact: true }).waitFor({ state: "visible", timeout: 10_000 });
    await page.getByRole("button", { name: "Capture simulated scan" }).click();
    await toast(page, "Scan captured");
    await page.getByText("FAB-COT-040", { exact: false }).first().waitFor({ state: "visible" });
    return { context, note: "valid scan captured after invalid rejection" };
  });

  await run("D manufacturing", async () => {
    const { context, page } = await pageFor("D manufacturing", { companyId: "company-3" });
    await route(page, "/work/manufacturing");
    await page.getByRole("button", { name: "Start operation" }).click();
    await toast(page, "Operation in progress");
    await fill(page, "Produced quantity", "60");
    await page.getByRole("button", { name: "Record quantities" }).click();
    await toast(page, "Production quantities recorded");
    assert.match(await page.locator("main").innerText(), /60\/120 units|50%/);
    return { context, note: "operation started and quantities recorded" };
  });

  await run("E reconciliation", async () => {
    const { context, page } = await pageFor("E reconciliation");
    await route(page, "/work/reconciliation");
    const suggestion = page.getByRole("button").filter({ hasText: "INV-2026-084" }).first();
    await suggestion.waitFor({ state: "visible", timeout: 10_000 });
    await suggestion.click();
    await page.getByRole("button", { name: "Record mock match" }).click();
    await toast(page, "Mock match recorded");
    await page.getByRole("button", { name: "Confirm", exact: true }).first().click();
    await page.getByText("Confirmed", { exact: true }).first().waitFor({ state: "visible", timeout: 10_000 });
    return { context, note: "match recorded and confirmed" };
  });

  await run("F documents", async () => {
    const { context, page } = await pageFor("F documents", { apps: true });
    await route(page, "/work/documents");
    await page.locator("#specialized-upload").setInputFiles({ name: "phase-11-proof.txt", mimeType: "text/plain", buffer: Buffer.from("Phase 11 workflow check") });
    await toast(page, "File metadata captured");
    await page.getByText("phase-11-proof.txt", { exact: false }).first().waitFor({ state: "visible" });
    return { context, note: "metadata-only upload reflected in library" };
  });

  await run("G discuss", async () => {
    const { context, page } = await pageFor("G discuss", { apps: true });
    await route(page, "/work/discuss");
    await page.locator(".connect-rail__scroll").getByRole("button", { name: /Operations/ }).first().click();
    await page.getByRole("textbox", { name: "Message" }).fill("Phase 11 workflow check @Samira");
    await page.getByRole("button", { name: "Send", exact: true }).click();
    await toast(page, "Mock message added");
    await page.getByText("Phase 11 workflow check @Samira", { exact: false }).first().waitFor({ state: "visible" });
    return { context, note: "mock message visible in conversation" };
  });

  await run("H planning", async () => {
    const { context, page } = await pageFor("H planning", { companyId: "company-3" });
    await route(page, "/work/planning");
    await fill(page, "Title", "Phase 11 review");
    await page.getByRole("button", { name: "Add mock event" }).click();
    await toast(page, "Planning event created");
    await page.getByText("Phase 11 review", { exact: true }).first().waitFor({ state: "visible" });
    return { context, note: "event appears on timeline" };
  });

  await run("I import", async () => {
    const { context, page } = await pageFor("I import");
    await route(page, "/work/import");
    await page.getByRole("button", { name: "Next: file" }).click();
    await page.locator("#specialized-import-file").setInputFiles({ name: "phase-11-partners.csv", mimeType: "text/csv", buffer: Buffer.from("name,category\nPhase 11 Partner,Supplier\n") });
    await page.getByText("Map columns").waitFor({ state: "visible", timeout: 10_000 });
    await choose(page, "CSV column: name", "Contact name");
    await choose(page, "CSV column: category", "Contact type");
    await page.getByRole("button", { name: "Next: validate" }).click();
    await page.getByText("No structural CSV errors detected").waitFor({ state: "visible", timeout: 10_000 });
    await page.getByRole("button", { name: "Record simulated import" }).click();
    await toast(page, "Simulated import recorded");
    await page.getByText("phase-11-partners.csv", { exact: false }).first().waitFor({ state: "visible" });
    return { context, note: "2 required fields mapped, import recorded" };
  });

  await run("J export", async () => {
    const { context, page } = await pageFor("J export");
    await route(page, "/work/export");
    await page.getByRole("button", { name: "Generate preview" }).click();
    const rows = page.locator("table.data-table tbody tr");
    assert.ok(await rows.count() > 1, "preview table has no data rows");
    const [download] = await Promise.all([
      page.waitForEvent("download", { timeout: 10_000 }),
      page.getByRole("button", { name: "Download safe CSV" }).click(),
    ]);
    assert.match(download.suggestedFilename(), /-safe-export\.csv$/);
    const content = readFileSync(await download.path(), "utf8");
    assert.match(content, /^"name","email","phone"/);
    assert.ok(!/^["']?[=+@]/m.test(content.replace(/^"[^"]*",/gm, "")), "CSV contains an unescaped formula-like value");
    await toast(page, "Formula-safe CSV generated");
    return { context, note: `downloaded ${download.suggestedFilename()}` };
  });

  await run("K previews", async () => {
    const { context, page } = await pageFor("K previews");
    await route(page, "/work/previews");
    await page.locator("[aria-label='quotation preview']").waitFor({ state: "visible", timeout: 10_000 });
    await choose(page, "Preview type", "Invoice");
    await page.locator("[aria-label='invoice preview']").waitFor({ state: "visible", timeout: 10_000 });
    assert.match(await page.locator("[aria-label='invoice preview']").innerText(), /INVOICE/);
    await page.getByRole("button", { name: "Download mock copy" }).click();
    await toast(page, "Simulated preview downloaded");
    return { context, note: "invoice preview rendered and mock copy downloaded" };
  });

  await run("L customization", async () => {
    const { context, page } = await pageFor("L customization", { userId: "user-samira" });
    await route(page, "/work/customize");
    await fill(page, "Menu label", "Phase 11 Contacts");
    await page.getByText("Unsaved changes", { exact: true }).waitFor({ state: "visible", timeout: 10_000 });
    await page.getByRole("button", { name: "Save metadata" }).click();
    await toast(page, "Customization saved");
    await page.getByText("Saved", { exact: true }).first().waitFor({ state: "visible", timeout: 10_000 });
    return { context, note: "admin customization saved" };
  });

  await browser.close();
  browser = undefined;

  console.log(results.join("\n"));
  if (failures.length) {
    console.error(`\n${failures.length} workflow failure(s):\n${failures.join("\n")}`);
    process.exitCode = 1;
  } else {
    console.log(`\nWorkflow smoke passed: ${results.length}/12 workflows A–L, no page/console/HTTP errors.`);
  }
}

main().catch(async (error) => {
  if (browser) await browser.close();
  console.error(error);
  process.exitCode = 1;
});
