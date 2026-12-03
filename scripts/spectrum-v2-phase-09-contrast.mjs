import { chromium } from "playwright";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { mkdirSync, writeFileSync } from "node:fs";
function lum(r,g,b){const f=(v)=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)};return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b)}
function parse(c){const m=c.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/);if(!m)return null;return [+m[1],+m[2],+m[3],m[4]===undefined?1:+m[4]]}
function bg(el){let node=el;while(node&&node!==document.documentElement){const c=parse(getComputedStyle(node).backgroundColor);if(c&&c[3]>0.9)return c;node=node.parentElement}return [255,254,250,1]}
const ratio=(a,b)=>{const l1=lum(a[0],a[1],a[2]),l2=lum(b[0],b[1],b[2]);return (Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05)};
const root = join(process.env.LOCALAPPDATA ?? "", "ms-playwright");
const folder = readdirSync(root).find((n) => /^chromium-\d+$/.test(n));
const browser = await chromium.launch({ headless: true, executablePath: join(root, folder, "chrome-win64", "chrome.exe") });
const results = [];
for (const path of ["/", "/finance/invoices", "/data/sale.order", "/auth/sign-in", "/settings/workspace", "/work/pos"]) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  if (path !== "/auth/sign-in") {
    await context.addInitScript(() => { localStorage.setItem("quanlinx.mock-auth.session", JSON.stringify({ userId: "user-demo", companyId: "company-1", databaseId: "operations-demo", issuedAt: Date.now(), expiresAt: Date.now() + 3600000 })); });
  }
  const page = await context.newPage();
  try {
    await page.goto("http://127.0.0.1:4173" + path, { waitUntil: "networkidle", timeout: 20000 });
    await page.locator("main, main, .authv2-shell").first().waitFor({ timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(300);
    const rows = await page.evaluate(() => {
      const seen = new Map();
      for (const el of Array.from(document.querySelectorAll("main *, .authv2-shell *"))) {
        const text = Array.from(el.childNodes).filter((n) => n.nodeType === 3 && n.textContent.trim()).length;
        if (!text) continue;
        const s = getComputedStyle(el);
        if (Number.parseFloat(s.fontSize) < 10 || s.visibility === "hidden" || s.display === "none") continue;
        const fg = s.color, bgc = s.backgroundColor;
        const key = fg + " on " + bgc;
        const n = seen.get(key) ?? 0; seen.set(key, n + 1);
      }
      return Array.from(seen.entries()).map(([k, count]) => ({ pair: k, count })).sort((a, b) => b.count - a.count).slice(0, 14);
    });
    for (const row of rows) {
      const [fg, bgKey] = row.pair.split(" on ");
      const f = parse(fg), b = parse(bgKey) ?? [255, 254, 250, 1];
      // resolve alpha-composited backgrounds against the page base
      const base = b[3] < 1 ? [255, 254, 250] : [b[0], b[1], b[2]];
      const mixed = b[3] < 1 ? b.slice(0,3).map((v, i) => v * b[3] + base[i] * (1 - b[3])) : [b[0], b[1], b[2]];
      const r = f && !fg.includes("rgba(0, 0, 0, 0)") ? ratio(f.slice(0,3), mixed) : null;
      results.push({ path, fg, bg: bgKey, count: row.count, ratio: r === null ? null : Math.round(r * 100) / 100 });
    }
  } catch (e) { results.push({ path, error: e.message.split("\n")[0] }); }
  await context.close();
}
mkdirSync("screenshots/spectrum-v2-phase-09-quality", { recursive: true });
writeFileSync("screenshots/spectrum-v2-phase-09-quality/contrast-pairs.json", JSON.stringify(results, null, 2));
const worst = results.filter((r) => r.ratio !== null && r.ratio < 4.5).slice(0, 12);
console.log("pairs below 4.5:1:");
for (const r of worst) console.log(`- ${r.path}: ${Math.round(r.ratio*100)/100}:1  ${r.fg} on ${r.bg} (used ${r.count}x)`);
await browser.close();
