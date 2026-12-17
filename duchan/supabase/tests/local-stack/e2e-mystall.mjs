// E2E: "הדוכן שלי" — עיצוב בקבוצות שנפתחות, ובלי מקפים ארוכים ואימוג'י בטקסט.
//
// מרינה, 12.2026: "עכשיו תעבור על מסך הדוכן שלי". בעיצוב הדוכן היו ארבע
// קבוצות (צבעים, סגנון, רקע, קטגוריות) פתוחות יחד: כחמישה מסכים של גלילה.
import { chromium } from "playwright";
import pg from "pg";
import { verifyPhone } from "./sms-helper.mjs";

const BASE = process.env.E2E_BASE ?? "http://localhost:3777";
const db = new pg.Pool({ host: "/tmp", port: 5433, user: "postgres", database: "duchan" });
const results = [];
const check = (n, ok, d = "") => {
  if (typeof ok !== "boolean") throw new Error(`check("${n}") לא קיבל בוליאני`);
  results.push({ n, ok });
  console.log(`${ok ? "PASS" : "FAIL"}: ${n}${d ? " — " + d : ""}`);
};
const { rows: [store] } = await db.query("select * from stores where activated_at is not null order by created_at limit 1");
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
await page.goto(`${BASE}/login`);
await verifyPhone(page, "0" + store.contact_phone.slice(3));
await page.waitForURL("**/dashboard", { timeout: 20000 });
await page.evaluate(() => localStorage.removeItem("duchan-design-open")); // כמו מוכרת חדשה

await page.goto(`${BASE}/dashboard/settings#design`, { waitUntil: "networkidle" });
await page.waitForSelector("[data-testid=design-group-head-1]", { timeout: 20000 });
const closed = await Promise.all([1, 2, 3, 4].map((n) => page.locator(`[data-testid=design-group-${n}]`).isVisible()));
check("ארבע קבוצות העיצוב סגורות בהתחלה", closed.every((v) => !v), closed.join(","));
const head1 = (await page.textContent("[data-testid=design-group-head-1]")) ?? "";
check("בשורה רואים מה נבחר עכשיו", head1.includes("צבעים") && head1.includes("לשנות"), head1);
const h = await page.evaluate(() => Math.max(...[...document.querySelectorAll("*")].filter((e) => ["auto","scroll"].includes(getComputedStyle(e).overflowY)).map((e) => e.scrollHeight), document.documentElement.scrollHeight));
check("העיצוב קצר: עד שלושה מסכים כשהכול סגור", h < 844 * 3, String(h));
await page.click("[data-testid=design-group-head-1]");
check("לחיצה פותחת את הצבעים", await page.locator("[data-testid=design-group-1]").isVisible());
await page.reload({ waitUntil: "networkidle" });
await page.waitForSelector("[data-testid=design-group-head-1]");
check("ומה שנפתח נשאר פתוח בפעם הבאה", await page.locator("[data-testid=design-group-1]").isVisible());

for (const sec of ["payment", "shipping"]) {
  await page.goto(`${BASE}/dashboard/settings#${sec}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  const txt = await page.evaluate(() => document.body.innerText);
  check(`'${sec}': בלי מקף ארוך ובלי אימוג'י בטקסט`, !txt.includes("—") && !/💬|📷|✨/.test(txt));
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} my-stall checks passed`);
await browser.close();
await db.end();
process.exit(failed.length ? 1 : 0);
