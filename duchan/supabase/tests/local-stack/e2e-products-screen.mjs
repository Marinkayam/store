// E2E: מסך המוצרים — מה רואים, ומה תופס מקום.
//
// מרינה, 12.2026: "תעבור על מסך המוצרים". בעורך היו שלושה כפתורים קבועים
// בתחתית (שמירה, שכפול, מחיקה) שתפסו רבע מסך, ומוצר בלי תמונה הופיע כריבוע ריק.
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
const NAME = "מוצר בדיקה בלי תמונה";
await db.query("delete from products where store_id=$1 and name=$2", [store.id, NAME]);
const { rows: [prod] } = await db.query("insert into products (store_id, name, price, stock, track_stock, sort_order) values ($1,$2,7,3,true,-1) returning id", [store.id, NAME]);

const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
await page.goto(`${BASE}/login`);
await verifyPhone(page, "0" + store.contact_phone.slice(3));
await page.waitForURL("**/dashboard", { timeout: 20000 });
await page.evaluate(() => localStorage.removeItem("duchan-editor-more")); // כמו מוכרת חדשה
await page.goto(`${BASE}/dashboard/products`, { waitUntil: "networkidle" });
const row = page.locator("[data-testid=product-row]", { hasText: NAME }).first();
await row.waitFor({ timeout: 15000 });
check("מוצר בלי תמונה: 'להוסיף תמונה' במקום ריבוע ריק", ((await row.locator("[data-testid=row-no-photo]").textContent()) ?? "").includes("להוסיף תמונה"));

await row.click();
await page.waitForSelector("[data-testid=editor-more]");
check("'עוד אפשרויות' סגור למי שלא פתחה אותו", (await page.getAttribute("[data-testid=editor-more]", "aria-expanded")) === "false");
const sticky = await page.evaluate(() => {
  const save = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "שמירה");
  return save ? save.parentElement.querySelectorAll("button").length : -1;
});
check("בתחתית הקבועה רק 'שמירה'", sticky === 1, String(sticky));
check("שכפול ומחיקה כקישורים בסוף הטופס",
  (await page.locator("[data-testid=editor-extra-actions] [data-testid=product-duplicate]").count()) === 1 &&
  (await page.locator("[data-testid=editor-extra-actions] [data-testid=product-delete]").count()) === 1);
/* מרינה, 12.2026: "כמה זה עולה — אם מסמנים 0 זה שואל אם בחינם" */
check("אין כפתור 'בחינם' נפרד", (await page.locator("[data-testid=price-free]").count()) === 0);
await page.fill("input[aria-label='מחיר']", "0");
await page.locator("input[aria-label='שם המוצר']").focus(); // יוצאים משדה המחיר
const ask = page.locator("[data-testid=price-free-ask]");
check("מחיר 0: חלון 'בחינם?' באמצע המסך", await ask.isVisible() && (await ask.getAttribute("role")) === "dialog");
await page.click("[data-testid=price-free-no]");
check("'לא, לתקן' מנקה את המחיר וסוגר את החלון", (await page.inputValue("input[aria-label='מחיר']")) === "" && !(await ask.isVisible()));
await page.fill("input[aria-label='מחיר']", "0");
await page.click("button:text-is('שמירה')");
await page.waitForTimeout(800);
check("שמירה עם 0 בלי תשובה פותחת את החלון ולא שומרת", await ask.isVisible() &&
  Number((await db.query("select price from products where id=$1", [prod.id])).rows[0].price) === 7);
await page.click("[data-testid=price-free-yes]");
check("'כן, בחינם' מאשר וסוגר את החלון", await page.locator("[data-testid=price-free-ok]").isVisible() && !(await ask.isVisible()));
await page.click("button:text-is('שמירה')");
await page.waitForTimeout(1500);
check("ונשמר כבחינם (מחיר 0)", Number((await db.query("select price from products where id=$1", [prod.id])).rows[0].price) === 0);
await page.locator("[data-testid=product-row]", { hasText: NAME }).first().click();
await page.waitForSelector("[data-testid=editor-extra-actions]");
check("מוצר שכבר בחינם נפתח בלי לשאול שוב", (await page.locator("[data-testid=price-free-ok]").count()) === 1 && (await page.locator("[data-testid=price-free-ask]").count()) === 0);
await page.click("[data-testid=product-delete]");
await page.waitForTimeout(1500);
const { rows: [after] } = await db.query("select deleted_at from products where id=$1", [prod.id]);
check("והמחיקה עובדת (נמחק רך, אפשר לשחזר)", !!after.deleted_at);

await db.query("delete from products where id=$1", [prod.id]);
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} products-screen checks passed`);
await browser.close();
await db.end();
process.exit(failed.length ? 1 : 0);
