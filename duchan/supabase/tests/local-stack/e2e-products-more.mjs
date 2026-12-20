// E2E: חיפוש מוצרים, עוד תמונות למוצר (0079), ולינק לשיתוף מוצר אחד.
// מרינה, 12.2026: "חיפוש מוצרים · לינק לשיתוף מוצר אחד · כמה תמונות למוצר אחד".
import { chromium } from "playwright";
import pg from "pg";
import { readFileSync } from "fs";
import { verifyPhone } from "./sms-helper.mjs";

const BASE = "http://localhost:3777";
const db = new pg.Client({ host: "/tmp", port: 5433, user: "postgres", database: "duchan" });
await db.connect();
const results = [];
const check = (n, ok, d = "") => {
  if (typeof ok !== "boolean") throw new Error(`check("${n}") לא קיבל בוליאני`);
  results.push({ n, ok });
  console.log(`${ok ? "PASS" : "FAIL"}: ${n}${d ? " — " + d : ""}`);
};

const { rows: [store] } = await db.query("select * from stores where activated_at is not null order by created_at limit 1");
const TAG = "בדיקת-עוד";
await db.query("delete from products where store_id=$1 and name like $2", [store.id, `%${TAG}%`]);
const names = ["צמיד ורוד", "סקוויש ענק", "עוגיית שוקולד", "ציור ים", "כרטיס ברכה", "סליים סגול"].map((n) => `${n} ${TAG}`);
for (const [i, n] of names.entries()) {
  await db.query("insert into products (store_id, name, price, stock, track_stock, sort_order, description) values ($1,$2,$3,3,true,$4,$5)",
    [store.id, n, 10 + i, -20 + i, i === 3 ? "צבעי מים על בד" : null]);
}
const { rows: [main] } = await db.query("select id from products where store_id=$1 and name=$2", [store.id, names[0]]);
// תמונה ראשית מוכנה, כדי שאזור "עוד תמונות" יופיע
const mainKey = `${store.id}/products/test-main.webp`;
await fetch(`http://localhost:9000/duchan-media/${mainKey}`, { method: "PUT", body: readFileSync("../../../public/demo/strawberry.webp") });
await db.query("update products set image_key=$2, extra_images=null where id=$1", [main.id, mainKey]);

const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
await ctx.addInitScript(() => { try { localStorage.setItem("duchan-cookies-ok", "1"); } catch {} });
const page = await ctx.newPage();
await page.goto(`${BASE}/login`);
await verifyPhone(page, "0" + store.contact_phone.slice(3));
await page.waitForURL("**/dashboard", { timeout: 20000 });
await page.goto(`${BASE}/dashboard/products`, { waitUntil: "networkidle" });

/* ── חיפוש ── */
await page.waitForSelector("[data-testid=product-search]", { timeout: 15000 });
check("עם 6 מוצרים ומעלה יש שדה חיפוש", true);
await page.fill("[data-testid=product-search]", "סקוויש ענק");
await page.waitForTimeout(300);
const shown = await page.locator("[data-testid=product-row]").allTextContents();
check("החיפוש מסנן לפי שם", shown.length >= 1 && shown.every((t) => t.includes("סקוויש")), shown.map((t) => t.slice(0, 20)).join(" | "));
await page.fill("[data-testid=product-search]", "צבעי מים");
await page.waitForTimeout(300);
check("וגם לפי תיאור", ((await page.locator("[data-testid=product-row]").allTextContents()).join(" ")).includes("ציור ים"));
await page.fill("[data-testid=product-search]", "אין-כזה-מוצר");
await page.waitForTimeout(300);
check("כשאין תוצאה: הודעה ברורה", await page.locator("[data-testid=product-search-empty]").isVisible());
await page.fill("[data-testid=product-search]", "");

/* ── עוד תמונות ── */
await page.locator("[data-testid=product-row]", { hasText: names[0] }).first().click();
await page.waitForSelector("[data-testid=extra-photos]", { timeout: 15000 });
await page.setInputFiles("[data-testid=extra-photo-input]", ["../../../public/demo/jellyfish.webp", "../../../public/demo/bao.webp"]);
await page.waitForFunction(() => document.querySelectorAll("[data-testid=extra-photo-remove]").length === 2, null, { timeout: 30000 }).catch(() => {});
check("שתי תמונות נוספות עלו", (await page.locator("[data-testid=extra-photo-remove]").count()) === 2);
await page.locator("[data-testid=extra-photo-remove]").first().click();
check("ואפשר להוריד אחת", (await page.locator("[data-testid=extra-photo-remove]").count()) === 1);
await page.click("button:text-is('שמירה')");
await page.waitForTimeout(1500);
const { rows: [saved] } = await db.query("select extra_images from products where id=$1", [main.id]);
check("נשמרה תמונה נוספת אחת, מתחת לתיקיית המוצרים של הדוכן",
  saved.extra_images?.length === 1 && saved.extra_images[0].startsWith(`${store.id}/products/`), JSON.stringify(saved.extra_images));

/* ── לינק למוצר ── */
await page.locator("[data-testid=product-row]", { hasText: names[0] }).first().click();
await page.waitForSelector("[data-testid=editor-extra-actions]");
check("בדוכן פתוח: 'לשתף את המוצר' בעריכה", await page.locator("[data-testid=product-share]").isVisible());
await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
await page.evaluate(() => { Object.defineProperty(navigator, "share", { value: undefined, configurable: true }); });
await page.click("[data-testid=product-share]");
await page.waitForTimeout(800);
const link = await page.evaluate(() => navigator.clipboard.readText()).catch(() => "");
check("הלינק למוצר הועתק: duchan/<קוד>/<מספר>", new RegExp(`/${store.slug}/\\d+$`).test(link), link);

/* ── בדוכן: גלריה ── */
const buyer = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
await buyer.goto(link || `${BASE}/s/${store.slug}`, { waitUntil: "networkidle" });
if (!link) await buyer.locator(`button[aria-label='${names[0]}']`).first().click();
await buyer.waitForSelector("[data-testid=product-gallery]", { timeout: 15000 }).catch(() => {});
check("הלינק פותח את המוצר, ובו גלריה של שתי תמונות", (await buyer.locator("[data-testid=product-gallery] img").count()) === 2);

await db.query("delete from products where store_id=$1 and name like $2", [store.id, `%${TAG}%`]);
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} products-more checks passed`);
await browser.close();
await db.end();
process.exit(failed.length ? 1 : 0);
