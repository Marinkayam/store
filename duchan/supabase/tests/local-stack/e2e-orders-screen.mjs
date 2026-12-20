// E2E: מסך ההזמנות — מה לעשות קודם, ובמילים ברורות.
//
// מרינה, 12.2026: "תעבור על מסך ההזמנות". לפני ההזמנה הראשונה היו שבעה
// כרטיסים, כל הזמנה תפסה מסך שלם, ו"שולם"/"נמסר" נקראו כמו מצב ולא כמו פעולה.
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
const base = 9100;
await db.query("delete from orders where store_id=$1 and order_number between $2 and $3", [store.id, base, base + 9]);
const mk = (n, status, mins, extra = {}) => db.query(
  `insert into orders (store_id, order_number, items, total, subtotal, status, created_at, buyer_phone, buyer_name, pay_method, wants_shipping, cancel_reason, ship_address, ship_city)
   values ($1,$2,$3,$4,$4,$5, now() - ($6 || ' minutes')::interval, $7, $8, $9, $10, $11, $12, $13)`,
  [store.id, base + n, JSON.stringify([{ name: "סקוויש בדיקה", qty: 1, price: 10 }]), 10, status, String(mins),
   extra.phone ?? "972501119900", `קונה ${n}`, "bit", !!extra.ship, extra.reason ?? null, extra.ship ? "הרצל 5 · בית פרטי" : null, extra.ship ? "יבנה" : null]);
const shipOrig = (await db.query("select ships, shipping_price from stores where id=$1", [store.id])).rows[0];
await db.query("update stores set ships=true, shipping_price=15 where id=$1", [store.id]);
await mk(1, "delivered", 5);          // הכי חדשה, אבל הסתיימה
await mk(2, "paid", 30);
await mk(3, "sent", 60);
await mk(4, "cancelled", 10, { reason: "unpaid" });
await mk(5, "paid", 40, { ship: true });

const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
await page.goto(`${BASE}/login`);
await verifyPhone(page, "0" + store.contact_phone.slice(3));
await page.waitForURL("**/dashboard", { timeout: 20000 });
await page.waitForSelector("[data-testid=order-card]", { timeout: 20000 });

const order = await page.evaluate((base) => [...document.querySelectorAll("[data-testid=order-card]")]
  .filter((c) => !c.closest("[data-testid=orders-done]"))
  .map((c) => (c.textContent.match(/#(\d+)/) ?? [])[1]).filter((n) => Number(n) >= base && Number(n) < base + 10), base);
check("מה שמחכה לכסף קודם, אחר כך מה שצריך למסור", order[0] === String(base + 3) && order[1] === String(base + 2), order.join(","));
const done = page.locator("[data-testid=orders-done]");
check("מה שנמסר או בוטל בקבוצה מקופלת 'הסתיימו'",
  (await done.count()) === 1 && !(await done.evaluate((d) => d.open)) &&
  ((await done.textContent()) ?? "").includes(`#${base + 1}`) && ((await done.textContent()) ?? "").includes(`#${base + 4}`));
const sentCard = page.locator("[data-testid=order-card]", { hasText: `#${base + 3}` }).first();
check("כפתור ברור: 'קיבלתי את הכסף', עם הצעד הבא במילים",
  ((await sentCard.locator("[data-testid=order-paid]").textContent()) ?? "").includes("קיבלתי את הכסף") &&
  ((await sentCard.locator("[data-testid=order-next]").textContent()) ?? "").includes("שהכסף הגיע"));
/* 12.2026: מוכרת ששולחת בדואר צריכה את הטלפון של הקונה, אז הוא חזר לכרטיס */
check("הטלפון של הקונה מופיע בכרטיס, עם קישור חיוג", ((await sentCard.locator("[data-testid=order-phone]").textContent()) ?? "").includes("050-111-9900") &&
  ((await sentCard.locator("[data-testid=order-phone] a").getAttribute("href")) ?? "").startsWith("tel:+972"));
check("איסוף ותשלום בשורה אחת", ((await sentCard.locator("[data-testid=order-details]").textContent()) ?? "").includes("איסוף מהדוכן · תשלום בביט"));

await sentCard.locator("[data-testid=order-paid]").click();
await page.waitForTimeout(1500);
const paidCard = page.locator("[data-testid=order-card]", { hasText: `#${base + 3}` }).first();
check("אחרי 'קיבלתי את הכסף': 'מסרתי' והצעד הבא",
  (await db.query("select status from orders where store_id=$1 and order_number=$2", [store.id, base + 3])).rows[0].status === "paid" &&
  ((await paidCard.locator("[data-testid=order-delivered]").textContent()) ?? "").includes("מסרתי") &&
  ((await paidCard.locator("[data-testid=order-next]").textContent()) ?? "").includes("מוסרים"));
check("'מי מסתכל' לא לפני ההזמנות", await page.evaluate(() => {
  const peek = document.querySelector("[data-testid=stats-peek]");
  const first = document.querySelector("[data-testid=order-card]");
  return !peek || !!(first.compareDocumentPosition(peek) & Node.DOCUMENT_POSITION_FOLLOWING);
}));

/* הזמנה במשלוח: המשלוח בסכום לגבייה, והצעד הבא הוא לשלוח בדואר */
const shipCard = page.locator("[data-testid=order-card]", { hasText: `#${base + 5}` }).first();
check("משלוח: הסכום לגבייה כולל את המשלוח (10 + 15)",
  ((await shipCard.locator("[data-testid=order-total]").textContent()) ?? "").includes("25") &&
  ((await shipCard.locator("[data-testid=order-shipping-fee]").textContent()) ?? "").includes("15"));
check("משלוח: 'אורזים ושולחים בדואר' והכפתור 'שלחתי'",
  ((await shipCard.locator("[data-testid=order-next]").textContent()) ?? "").includes("שולחים בדואר") &&
  ((await shipCard.locator("[data-testid=order-delivered]").textContent()) ?? "").includes("שלחתי"));
check("משלוח: הכתובת בכרטיס", ((await shipCard.locator("[data-testid=order-details]").textContent()) ?? "").includes("הרצל 5"));

await db.query("update stores set ships=$2, shipping_price=$3 where id=$1", [store.id, shipOrig.ships, shipOrig.shipping_price]);
await db.query("delete from orders where store_id=$1 and order_number between $2 and $3", [store.id, base, base + 9]);
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} orders-screen checks passed`);
await browser.close();
await db.end();
process.exit(failed.length ? 1 : 0);
