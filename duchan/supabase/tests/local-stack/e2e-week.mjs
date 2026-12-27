// E2E: מבצעי השבוע (0089): להדליק ולכבות, להוסיף ולהוריד מוצרים, המחיר בדוכן ובהזמנה.
import { chromium } from "playwright";
import pg from "pg";
import { verifyPhone } from "./sms-helper.mjs";
const BASE = process.env.E2E_BASE ?? "http://localhost:3777";
const SHOTS = process.env.SHOTS;
let ok = 0, all = 0;
const check = (n, v, d = "") => { all++; if (v) ok++; console.log(`${v ? "PASS" : "FAIL"}: ${n}${d ? " — " + d : ""}`); };
const db = new pg.Client({ host: "localhost", port: 5433, user: "postgres", database: "duchan" }); await db.connect();
const { rows: [store] } = await db.query("select s.* from stores s join phone_accounts a on a.user_id=s.owner_id where a.phone='972501234567' and s.activated_at is not null order by s.created_at limit 1");
const ids = [];
for (const [n, price, stock] of [["בדיקה מדוזה", 15, 9], ["בדיקה תות", 20, 9], ["בדיקה חינם", 0, 9]])
  ids.push((await db.query("insert into products (store_id,name,price,stock,track_stock,sort_order) values ($1,$2,$3,$4,true,-5) returning id", [store.id, n, price, stock])).rows[0].id);
await db.query("update stores set week_on=null, away=null, status='active' where id=$1", [store.id]);
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const mk = async () => { const c = await b.newContext({ viewport: { width: 390, height: 844 } }); await c.addInitScript(() => { try { localStorage.setItem("duchan-cookies-ok", "1"); localStorage.setItem("kupa-quiet", "1"); localStorage.setItem("duchan-news-quiet", "1"); } catch {} }); return c.newPage(); };
const order = async (qty, id = ids[0]) => (await (await fetch(`${BASE}/api/orders`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug: store.slug, items: [{ productId: id, qty }], buyerName: "בדיקה", buyerPhone: "0527776655", payMethod: "cash", wantsShipping: false }) })).json());
const lastTotal = async () => { const r = (await db.query("select id,total from orders where store_id=$1 order by created_at desc limit 1", [store.id])).rows[0]; await db.query("delete from orders where id=$1", [r.id]); return Number(r.total); };
const stock = () => db.query("update products set stock=9 where id = any($1)", [ids]);
try {
  const p = await mk(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(`${BASE}/login`); await verifyPhone(p, "0501234567"); await p.waitForURL("**/dashboard", { timeout: 20000 });
  await p.evaluate((id) => localStorage.setItem("duchan-store-id", id), store.id);
  await p.goto(`${BASE}/dashboard/products`); await p.click("[data-testid=products-week-link]"); await p.waitForSelector("[data-testid=week-page]");
  check("נכנסים ממסך המוצרים", true);
  check("בהתחלה כבוי", (await p.getAttribute("[data-testid=week-toggle]", "data-on")) === "false");
  const pick = async (n) => { await p.click(`[data-testid=week-pick]:has-text("${n}")`); await p.waitForSelector("[data-testid=week-sheet]"); };
  await pick("בדיקה מדוזה");
  if (SHOTS) { await p.waitForTimeout(500); await p.screenshot({ path: `${SHOTS}/2-sheet.png` }); }
  await p.fill("[data-testid=week-price]", "15"); await p.click("[data-testid=week-save]");
  check("מחיר שלא נמוך מהרגיל: הסבר, ולא נשמר", ((await p.textContent("[data-testid=week-error]")) ?? "").includes("נמוך מ-₪15"));
  await p.click("[data-testid=week-price-10]"); await p.click("[data-testid=week-save]"); await p.waitForSelector("[data-testid=week-item]");
  await p.waitForFunction(() => document.querySelector("[data-testid=week-toggle]")?.dataset.on === "true");
  check("המוצר הראשון נכנס למבצע, והחלק נדלק לבד", (await db.query("select week_on from stores where id=$1", [store.id])).rows[0].week_on === true);
  await pick("בדיקה תות"); await p.click("[data-testid=week-free]"); await p.waitForFunction(() => document.querySelectorAll("[data-testid=week-item]").length === 2);
  check("1+1 בלחיצה אחת", ((await p.textContent("[data-testid=week-list]")) ?? "").includes("1+1"));
  await pick("בדיקה חינם"); await p.click("[data-testid=week-save]"); await p.waitForFunction(() => document.querySelectorAll("[data-testid=week-item]").length === 3);
  check("מוצר בחינם: נוסף בלי לשאול מחיר", true);
  await p.waitForTimeout(2800);
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/1-manage.png` });
  check("בלי גלילה הצידה", !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));

  const buyer = await mk(); buyer.on("pageerror", (e) => errs.push(e.message));
  const see = async () => { await buyer.goto(`${BASE}/s/${store.slug}?t=${Date.now()}`, { waitUntil: "networkidle" }); return buyer.locator("[data-testid=week-section]"); };
  let sec = await see(); const txt = (await sec.textContent()) ?? "";
  check("בדוכן: 'מבצעי השבוע' עם המוצרים, בראש", txt.includes("מבצעי השבוע") && txt.includes("בדיקה מדוזה") && txt.includes("₪10") && txt.includes("בדיקה תות"));
  check("ומוצר במבצע לא מופיע פעמיים", (await buyer.locator("text=בדיקה מדוזה").count()) === 1, String(await buyer.locator("text=בדיקה מדוזה").count()));
  if (SHOTS) { await sec.scrollIntoViewIfNeeded(); await buyer.screenshot({ path: `${SHOTS}/3-stall.png` }); }
  let r = await order(2); check("הזמנה: 2 במחיר השבוע = ₪20", !!r.orderNumber && (await lastTotal()) === 20, r.error ?? "");
  r = await order(2, ids[1]); check("הזמנה: 1+1 = ₪20", !!r.orderNumber && (await lastTotal()) === 20, r.error ?? ""); await stock();

  await p.click("[data-testid=week-toggle] >> text=כבויים"); await p.waitForFunction(() => document.querySelector("[data-testid=week-toggle]")?.dataset.on === "false"); await p.waitForTimeout(1200);
  sec = await see();
  check("כיבוי: החלק נעלם מהדוכן, והמוצר נשאר במחיר הרגיל", (await sec.count()) === 0 && (await buyer.locator("text=בדיקה מדוזה").count()) === 1);
  check("המחיר שהוכן לא נמצא בקוד של הדף", !(await (await fetch(`${BASE}/s/${store.slug}`)).text()).includes("week_deal"));
  r = await order(2); check("כבוי: הזמנה במחיר הרגיל = ₪30", !!r.orderNumber && (await lastTotal()) === 30, r.error ?? "");
  check("והרשימה שמורה", (await p.locator("[data-testid=week-item]").count()) === 3);
  await p.click("[data-testid=week-remove] >> nth=0"); await p.waitForFunction(() => document.querySelectorAll("[data-testid=week-item]").length === 2);
  check("הורדה: יורד מהרשימה, והחלק נשאר כבוי", (await db.query("select count(*)::int c from products where store_id=$1 and in_week", [store.id])).rows[0].c === 2 && (await db.query("select week_on from stores where id=$1", [store.id])).rows[0].week_on === false);
  await pick("בדיקה מדוזה"); await p.click("[data-testid=week-no-discount]"); await p.waitForFunction(() => document.querySelectorAll("[data-testid=week-item]").length === 3);
  check("מי שכיבו נשארים כבויים גם כשמוסיפים", (await db.query("select week_on from stores where id=$1", [store.id])).rows[0].week_on === false);
  await p.goto(`${BASE}/dashboard/settings`); await p.waitForSelector("[data-testid=settings-week-link]");
  check("יש כניסה גם מ'הדוכן שלי'", (await p.getAttribute("[data-testid=settings-week-link]", "href")) === "/dashboard/week");
  check("בלי שגיאות", errs.length === 0, errs.join(" | ").slice(0, 200));
} finally {
  await b.close();
  await db.query("delete from products where id = any($1)", [ids]);
  await db.query("update stores set week_on=null where id=$1", [store.id]);
  await db.end();
}
console.log(`${ok}/${all} עברו`); process.exit(ok === all ? 0 : 1);
