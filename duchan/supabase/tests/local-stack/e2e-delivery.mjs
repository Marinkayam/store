// E2E: משלוח ואיסוף (0082). לקוחה, 12.2026:
//   1. "שיהיה רשום בלי משלוח 40 ואז עם משלוח 70" — בסל, אחרי השליחה, בהודעה ובכרטיס.
//   2. "אני רוצה שזה יהיה רק משלוח" — כל דרך נדלקת ונכבית לבד, אחת לפחות נשארת.
//   3. "ומאיפה" — המקום לאיסוף, בלי מספרים, ורק אחרי שמזמינים.
import { chromium } from "playwright";
import pg from "pg";
import { verifyPhone } from "./sms-helper.mjs";
const BASE = process.env.E2E_BASE ?? "http://localhost:3777", SHOTS = process.env.SHOTS;
const db = new pg.Pool({ host: "/tmp", port: 5433, user: "postgres", database: "duchan" });
let pass = 0, total = 0;
const check = (n, ok, d = "") => { total++; if (ok) pass++; console.log(`${ok ? "PASS" : "FAIL"}: ${n}${d ? " | " + d : ""}`); };
const { rows: [s] } = await db.query("select * from stores where contact_phone='972501234567' order by created_at limit 1");
const COLS = ["ships", "shipping_price", "shipping_note", "pickup", "pickup_note", "payout_bit", "payout_cash", "payout_whatsapp", "payout_bit_link", "payout_bit_phone", "status", "away"];
const set = (o) => { const k = Object.keys(o); return db.query(`update stores set ${k.map((c, i) => `${c}=$${i + 2}`).join(",")} where id=$1`, [s.id, ...k.map((c) => o[c])]); };
await set({ ships: false, shipping_price: null, shipping_note: null, pickup: null, pickup_note: null, payout_bit: true, payout_cash: true, payout_whatsapp: true, payout_bit_link: null, payout_bit_phone: null, status: "active", away: null });
const { rows: [prod] } = await db.query("insert into products (store_id,name,price,track_stock,stock,sort_order) values ($1,'מוצר למסירה',40,false,0,-5) returning id", [s.id]);
const { rows: [{ m: before }] } = await db.query("select coalesce(max(order_number),0) m from orders where store_id=$1", [s.id]);

const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const page = async () => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }); await c.addInitScript(() => { try { localStorage.setItem("duchan-cookies-ok", "1"); } catch {} }); return c.newPage(); };
const shot = (p, n) => (SHOTS ? p.screenshot({ path: `${SHOTS}/${n}.png` }) : null);

/* ── המוכרת ── */
const g = await page();
await g.goto(`${BASE}/login`);
await verifyPhone(g, "0501234567");
await g.waitForURL(/dashboard/, { timeout: 20000 });
const openWays = async () => { await g.goto(`${BASE}/dashboard/settings#shipping`); await g.reload(); await g.waitForSelector("[data-testid=pickup-choice]", { timeout: 15000 }); };
const save = async () => { await g.click("[data-testid=save-settings]"); await g.waitForTimeout(1500); };
const row = async () => (await db.query("select ships, shipping_price, shipping_note, pickup, pickup_note from stores where id=$1", [s.id])).rows[0];
await openWays();
await g.click("[data-testid=pickup-choice-off]");
await g.waitForTimeout(300);
check("אי אפשר לכבות את שתי הדרכים", (await g.getAttribute("[data-testid=pickup-choice]", "data-on")) === "true" && ((await g.textContent("body")) ?? "").includes("צריך להשאיר דרך אחת"));
await g.click("[data-testid=ships-choice-on]");
await g.fill("input[aria-label='מחיר משלוח']", "30");
check("ההגדרה מסבירה את הסכום: ₪40 = ₪70 כולל משלוח", ((await g.textContent("body")) ?? "").includes("₪70 כולל משלוח"));
await g.fill("input[aria-label='מאיפה אוספים']", "הרצל 12 ליד הספרייה");
const typed = await g.inputValue("input[aria-label='מאיפה אוספים']");
check("מספרים לא נכנסים למקום האיסוף, ויש הסבר", !/\d/.test(typed) && ((await g.textContent("body")) ?? "").includes("בלי מספרים כאן"), typed);
await g.fill("input[aria-label='מאיפה אוספים']", "ליד הספרייה");
await shot(g, "d1-settings");
await save();
let r = await row();
check("נשמר: משלוח ₪30 וגם איסוף ליד הספרייה", r.ships && Number(r.shipping_price) === 30 && r.pickup === true && r.pickup_note === "ליד הספרייה", JSON.stringify(r));

/* ── הקונה ── */
const cart = async () => {
  const p = await page();
  await p.goto(`${BASE}/s/${s.slug}?t=${Date.now()}`, { waitUntil: "networkidle" });
  p.html = await p.content();
  await p.click("button[aria-label='הוספה מהירה, מוצר למסירה']");
  await p.click("[data-testid=cart-bar]");
  await p.waitForSelector("[data-testid=delivery]");
  return p;
};
const last = async () => (await db.query("select * from orders where store_id=$1 order by order_number desc limit 1", [s.id])).rows[0];
let p = await cart();
check("המקום לאיסוף לא בדף הציבורי, גם לא בקוד", !p.html.includes("ליד הספרייה"));
let foot = (await p.textContent("[data-testid=cart-shipping]")) ?? "";
check("בסל: בלי משלוח ₪40, משלוח ₪30, סה\"כ ₪70", foot.includes("בלי משלוח₪40") && foot.includes("משלוח₪30") && (await p.textContent("[data-testid=order-total]")) === "₪70", foot);
await p.locator("[data-testid=delivery]").scrollIntoViewIfNeeded();
await shot(p, "d2-cart");
await p.click("[role=radio]:has-text('איסוף עצמי')");
check("איסוף: ₪40 בלבד", (await p.textContent("[data-testid=order-total]")) === "₪40" && (await p.locator("[data-testid=cart-shipping]").count()) === 0);
await p.fill("input[aria-label='השם שלכם']", "נועה");
await p.fill("input[aria-label='מספר טלפון']", "0527778899");
await p.click("button[aria-label='תשלום במזומן']");
await p.click("button:has-text('שליחת ההזמנה')");
await p.waitForSelector("[data-testid=order-confirmed]", { timeout: 15000 });
check("אחרי ההזמנה רואים איפה אוספים", ((await p.textContent("[data-testid=pickup-place]")) ?? "").includes("ליד הספרייה"));
await shot(p, "d3-pickup-done");
const pm = decodeURIComponent((await p.getAttribute("[data-testid=order-confirmed] a:has-text('יצירת קשר')", "href")) ?? "");
check("וההודעה: סה\"כ ₪40, איסוף עצמי ליד הספרייה", pm.includes('סה"כ: ₪40') && pm.includes("בחרתי איסוף עצמי: ליד הספרייה"));
await p.context().close();

/* ── רק משלוח ── */
await openWays();
await g.click("[data-testid=pickup-choice-off]");
await g.waitForTimeout(200);
await shot(g, "d4-ship-only-settings");
await save();
r = await row();
check("איסוף כבוי, והמקום נשמר להדלקה הבאה", r.pickup === false && r.pickup_note === "ליד הספרייה");
p = await cart();
check("בדוכן כתוב 'רק משלוח'", p.html.includes("רק משלוח"));
check("בסל אין בחירה, רק משלוח וכתובת", (await p.locator("[data-testid=delivery] [role=radio]").count()) === 0 && ((await p.textContent("[data-testid=delivery-only]")) ?? "").includes("רק משלוח · ₪30") && (await p.locator("[data-testid=ship-address]").count()) === 1);
await shot(p, "d5-ship-only-cart");
const bad = await p.evaluate(async ([slug, id]) => (await fetch("/api/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, items: [{ productId: id, qty: 1 }], buyerName: "נועה", buyerPhone: "0527778899", wantsShipping: false }) })).status, [s.slug, prod.id]);
check("השרת לא מקבל איסוף כשהוא כבוי", bad === 400, String(bad));
await p.fill("input[aria-label='שם ושם משפחה']", "נועה לוי");
await p.fill("input[aria-label='מספר טלפון']", "0527778899");
await p.fill("input[aria-label='עיר למשלוח']", "יבנה");
await p.fill("input[aria-label='כתובת למשלוח']", "הרצל 12");
await p.check("[data-testid=private-house]");
await p.click("button[aria-label='תשלום בביט']");
await p.click("button:has-text('שליחת ההזמנה')");
await p.waitForSelector("[data-testid=order-pay-first]", { timeout: 15000 });
const pay = (await p.textContent("[data-testid=order-pay-first]")) ?? "";
check("אחרי השליחה: ₪70 כולל משלוח", pay.includes("₪70 כולל משלוח"), pay.slice(0, 80));
await shot(p, "d6-pay");
check("ובהודעת התשלום", decodeURIComponent((await p.getAttribute("[data-testid=pay-whatsapp]", "href")) ?? "").includes("₪70 כולל משלוח"));
await p.click("button:has-text('שלחתי הודעה')");
const sm = decodeURIComponent((await p.getAttribute("[data-testid=order-confirmed] a:has-text('יצירת קשר')", "href")) ?? "");
check("ההודעה למוכרת: בלי משלוח 40, משלוח 30, סה\"כ כולל משלוח 70", sm.includes('בלי משלוח: ₪40\nמשלוח: ₪30\nסה"כ כולל משלוח: ₪70'), sm.split("\n").filter((l) => l.includes("₪")).join(" / "));
const o = await last();
check("ההזמנה נשמרה: 40 + משלוח 30", Number(o.total) === 40 && Number(o.shipping_fee) === 30 && o.wants_shipping === true);

/* ── כרטיס ההזמנה ── */
await g.goto(`${BASE}/dashboard`);
const card = g.locator("[data-testid=order-card]", { hasText: `#${o.order_number}` }).first();
await card.waitFor({ timeout: 15000 });
const ct = (await card.textContent()) ?? "";
check("בכרטיס: בלי משלוח ₪40, משלוח ₪30, סה\"כ כולל משלוח ₪70", ct.includes("בלי משלוח₪40") && ct.includes("משלוח₪30") && ct.includes('סה"כ כולל משלוח₪70'));
check("והצעד הבא אומר כמה צריך להגיע", ((await card.locator("[data-testid=order-next]").textContent()) ?? "").includes("₪70, כולל המשלוח"));
if (SHOTS) await card.screenshot({ path: `${SHOTS}/d7-card.png` });

/* ── המסד ── */
let blocked = false;
try { await db.query("update stores set pickup_note='הרצל 12' where id=$1", [s.id]); } catch { blocked = true; }
check("גם המסד לא מקבל מקום עם מספרים", blocked);

await db.query("delete from orders where store_id=$1 and order_number>$2", [s.id, before]);
await db.query("delete from products where id=$1", [prod.id]);
await set(Object.fromEntries(COLS.map((c) => [c, s[c] ?? null])));
await b.close(); await db.end();
console.log(`\n${pass}/${total} עברו`);
process.exit(pass === total ? 0 : 1);
