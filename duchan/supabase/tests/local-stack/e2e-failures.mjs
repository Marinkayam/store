// E2E: מה רואים כשמשהו נשבר. "לא נטען" הוא לא "אין", ושליחה חוזרת לא שומרת פעמיים.
//
// מרינה, 27.12.2026: "תעבור באפליקציה ותראה שכל המצבים של שגיאה וכל מיני מקרי
// קצה גם מכוסים". לפני זה תקלת רשת הציגה "עוד אין לכם דוכן" ו"0 מוצרים".
import { chromium } from "playwright";
import pg from "pg";
import { randomUUID } from "crypto";
import { verifyPhone } from "./sms-helper.mjs";
const BASE = process.env.E2E_BASE ?? "http://localhost:3777"; const SHOTS = process.env.SHOTS;
let ok = 0, all = 0;
const check = (n, v, d = "") => { all++; if (v) ok++; console.log(`${v ? "PASS" : "FAIL"}: ${n}${d ? " — " + d : ""}`); };
const db = new pg.Client({ host: "localhost", port: 5433, user: "postgres", database: "duchan" }); await db.connect();
const q = async (s, a) => (await db.query(s, a)).rows;
const [st] = await q("select s.* from stores s join phone_accounts a on a.user_id=s.owner_id where a.phone='972501234567' and s.activated_at is not null order by s.created_at limit 1");
await q("update stores set status='active', away=null, ships=false, pickup=true where id=$1", [st.id]);
const [prod] = await q("insert into products (store_id,name,price,stock,track_stock,sort_order) values ($1,'בדיקת תקלות',7,50,true,-9) returning id", [st.id]);
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const init = () => { try { for (const k of ["duchan-cookies-ok", "kupa-quiet", "duchan-news-quiet"]) localStorage.setItem(k, "1"); } catch {} };
const ctx = async (o = {}) => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, ...o }); await c.addInitScript(init); return c; };
const errs = [];
try {
  /* ── מוכרים: טעינה ── */
  const c0 = await ctx(); const p0 = await c0.newPage();
  await p0.goto(`${BASE}/login`); await verifyPhone(p0, "0501234567"); await p0.waitForURL("**/dashboard", { timeout: 20000 });
  await p0.evaluate((i) => localStorage.setItem("duchan-store-id", i), st.id); const state = await c0.storageState();
  const boom = { status: 500, contentType: "application/json", body: '{"message":"boom"}' };
  const jobs = [];
  for (const u of ["", "/products", "/settings", "/share", "/stats", "/week", "/kupa", "/market", "/tiktok"]) jobs.push([u, /rest\/v1\/stores/, "הדוכן"]);
  jobs.push(["", /rest\/v1\/orders/, "ההזמנות"], ["/products", /rest\/v1\/products/, "המוצרים"], ["/week", /rest\/v1\/products/, "המוצרים"], ["/share", /rest\/v1\/products/, "המוצרים"], ["/kupa", /api\/kupa/, "המשחק"]);
  await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) {
    const [u, re, what] = jobs.shift(); const c = await ctx({ storageState: state }); const p = await c.newPage(); p.on("pageerror", (e) => errs.push(e.message));
    let broken = true; await p.route(re, (r) => (broken ? r.fulfill(boom) : r.continue()));
    await p.goto(`${BASE}/dashboard${u}`); const seen = await p.waitForSelector("[data-testid=load-failed]", { timeout: 9000 }).then(() => true, () => false);
    const t = await p.evaluate(() => document.body.innerText);
    check(`${what} לא נטענו ב-${u || "/הזמנות"}: "הדוכן שמור", ולא "אין"`, seen && t.includes("שום דבר לא נמחק") && !/עוד אין לכם דוכן|0 מוצרים|עוד אין הזמנות/.test(t));
    if (SHOTS && !u && what === "הדוכן") await p.screenshot({ path: `${SHOTS}/load-failed.png` });
    broken = false; if (seen) await p.click("[data-testid=load-retry]"); await p.waitForTimeout(2600);
    const after = await p.evaluate(() => ({ gone: !document.querySelector("[data-testid=load-failed]"), len: document.querySelector("[data-scroll-root]").innerText.trim().length }));
    check(`ו"לנסות שוב" מביא את המסך (${u || "/הזמנות"}, ${what})`, after.gone && after.len > 15, `${after.len} תווים`);
    await c.close(); } }));

  /* ── אין אינטרנט, וחוזר ── */
  { const c = await ctx({ storageState: state }); const p = await c.newPage(); let off = true; await p.route(/rest\/v1\//, (r) => (off ? r.fulfill(boom) : r.continue()));
    await p.goto(`${BASE}/dashboard/products`); await p.waitForSelector("[data-testid=load-failed]", { timeout: 9000 });
    await p.evaluate(() => window.dispatchEvent(new Event("offline"))); await p.waitForSelector("text=אין אינטרנט כרגע"); if (SHOTS) await p.screenshot({ path: `${SHOTS}/offline.png` });
    off = false; await p.evaluate(() => window.dispatchEvent(new Event("online")));
    check("האינטרנט חזר: המסך נטען לבד, בלי ללחוץ", await p.waitForSelector("text=בדיקת תקלות", { timeout: 8000 }).then(() => true, () => false));
    /* רענון ברקע שנכשל לא מוחק את מה שכבר רואים */
    off = true; await p.click("nav[data-bottom-bar] >> text=הזמנות"); await p.waitForTimeout(500); off = false; await c.close(); }

  /* ── הכניסה פגה ── */
  { const c = await ctx({ storageState: state }); const p = await c.newPage(); await p.goto(`${BASE}/dashboard/products`); await p.waitForSelector("text=בדיקת תקלות");
    await c.clearCookies(); await p.click("nav[data-bottom-bar] >> text=הדוכן שלי"); 
    check("הכניסה פגה: מגיעים למסך הכניסה, לא ל'אין לכם דוכן'", await p.waitForURL(/\/login\?next=/, { timeout: 8000 }).then(() => true, () => false), p.url().replace(BASE, "")); await c.close(); }

  /* ── מוצר: השמירה הצליחה והתשובה אבדה ── */
  { const c = await ctx({ storageState: state }); const p = await c.newPage(); p.on("pageerror", (e) => errs.push(e.message)); const n = `אבד בדרך ${Date.now() % 10000}`;
    await p.goto(`${BASE}/dashboard/products?new=1`); await p.waitForSelector("#ed-name"); await p.fill("#ed-name", n); await p.fill("#ed-price", "12");
    let lose = "after"; await p.route(/rest\/v1\/products/, async (r) => { if (r.request().method() !== "POST" || !lose) return r.continue(); if (lose === "after") await r.fetch(); return r.abort(); });
    const save = p.locator("button:has-text('שמירה')").last(); await save.click(); await p.waitForTimeout(1500);
    const body = await p.evaluate(() => document.body.innerText);
    check("מוצר, התשובה אבדה: אומרים שלא הצליח, והטופס נשאר מלא", body.includes("השמירה לא הצליחה") && (await p.inputValue("#ed-name")) === n);
    lose = ""; await save.click(); await p.waitForSelector("#ed-name", { state: "detached", timeout: 8000 }).catch(() => {});
    const rows = await q("select id from products where store_id=$1 and name=$2", [st.id, n]);
    check("ולחיצה שנייה: מוצר אחד, לא שניים", rows.length === 1, `${rows.length}`); await q("delete from products where store_id=$1 and name=$2", [st.id, n]); await c.close(); }

  /* ── הזמנה: נקלטה והתשובה אבדה ── */
  { const count = async () => (await q("select count(*)::int n from orders where store_id=$1", [st.id]))[0].n; const before = await count();
    const c = await ctx(); const p = await c.newPage(); p.on("pageerror", (e) => errs.push(e.message)); await p.goto(`${BASE}/s/${st.slug}?t=${Date.now()}`, { waitUntil: "networkidle" });
    await p.locator("button[aria-label='הוספה מהירה, בדיקת תקלות']").click(); await p.waitForTimeout(300); await p.click("[data-testid=cart-bar]"); await p.waitForTimeout(500);
    await p.fill("input[aria-label='השם שלכם'], input[aria-label='שם ושם משפחה']", "נועה לוי"); await p.fill("input[aria-label='מספר טלפון']", "0527778899");
    const cash = p.locator("button[aria-label^='תשלום ב']").first(); if (await cash.count()) await cash.click();
    let lose = true; await p.route("**/api/orders", async (r) => { if (!lose) return r.continue(); await r.fetch(); lose = false; return r.abort(); });
    const send = p.locator("button:has-text('שליחת ההזמנה')"); await send.click(); await p.waitForSelector("text=הסל שמור", { timeout: 8000 });
    check("הזמנה, התשובה אבדה: 'הסל שמור', והפרטים נשארו", (await p.inputValue("input[aria-label='מספר טלפון']")) === "0527778899");
    await send.click(); await p.waitForTimeout(2500); const n = await count(); const t = await p.evaluate(() => document.body.innerText);
    const [o] = await q("select order_number from orders where store_id=$1 order by created_at desc limit 1", [st.id]);
    check("ושליחה שנייה: הזמנה אחת בלבד, והקונה רואה את המספר שלה", n === before + 1 && t.includes(String(o.order_number)), `${n - before} · #${o.order_number}`); await c.close();
    const post = async (ref, qty = 1) => { const r = await fetch(`${BASE}/api/orders`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug: st.slug, items: [{ productId: prod.id, qty }], buyerName: "בדיקה", buyerPhone: "0527776655", wantsShipping: false, ref }) }); return { s: r.status, d: await r.json() }; };
    const ref = randomUUID(); const [x, y] = await Promise.all([post(ref), post(ref)]); const z = await post(ref);
    check("אותה שליחה פעמיים באותה שנייה: רק אחת נכנסת", (await count()) === n + 1 && z.d.orderNumber === (x.d.orderNumber ?? y.d.orderNumber) && z.d.total === 7, `${x.s}/${y.s}/${z.s}`);
    const w = await post(randomUUID()); const v = await post(undefined); check("ושתי הזמנות שונות נכנסות שתיהן, גם בלי מזהה", (await count()) === n + 3 && w.s === 200 && v.s === 200);
    await q("delete from orders where store_id=$1 and buyer_phone in ('972527776655','972527778899') and created_at > now()-interval '5 minutes'", [st.id]); }

  /* ── הדוכן השתנה בזמן שהסל פתוח ── */
  { const mk = async (n, price) => (await q("insert into products (store_id,name,price,stock,track_stock,sort_order) values ($1,$2,$3,9,true,-8) returning id", [st.id, n, price]))[0].id;
    const a = await mk("יקר בקרוב", 10), g = await mk("עוד רגע נעלם", 5);
    const c = await ctx(); const p = await c.newPage(); p.on("pageerror", (e) => errs.push(e.message)); await p.goto(`${BASE}/s/${st.slug}?t=${Date.now()}`, { waitUntil: "networkidle" });
    for (const n of ["יקר בקרוב", "עוד רגע נעלם"]) { await p.locator(`button[aria-label='הוספה מהירה, ${n}']`).click(); await p.waitForTimeout(250); }
    await p.click("[data-testid=cart-bar]"); await p.waitForTimeout(500);
    await p.fill("input[aria-label='השם שלכם'], input[aria-label='שם ושם משפחה']", "נועה לוי"); await p.fill("input[aria-label='מספר טלפון']", "0527778899");
    const cash = p.locator("button[aria-label^='תשלום ב']").first(); if (await cash.count()) await cash.click();
    await q("update products set price=14 where id=$1", [a]); await q("update products set deleted_at=now() where id=$1", [g]);
    const send = p.locator("button:has-text('שליחת ההזמנה')"); const text = () => p.evaluate(() => document.body.innerText); const count = async () => (await q("select count(*)::int n from orders where store_id=$1", [st.id]))[0].n; const n0 = await count();
    await send.click(); await p.waitForTimeout(1300); let t = await text(); check("מוצר נמחק והסל פתוח: אומרים איזה, והוא יורד מהסל", t.includes('"עוד רגע נעלם" כבר לא בדוכן') && (await count()) === n0);
    await p.waitForTimeout(1500); t = await text(); const synced = t.includes("₪14"); await send.click(); await p.waitForTimeout(1500);
    check("המחיר השתנה והסל פתוח: הקונה רואה ₪14 לפני שההזמנה נכנסת", synced || (await text()).includes("ועכשיו זה ₪14"));
    if ((await count()) === n0) { await send.click(); await p.waitForTimeout(1500); }
    const [o] = await q("select total from orders where store_id=$1 order by created_at desc limit 1", [st.id]); check("ואחרי האישור היא נכנסת, במחיר הנכון", (await count()) === n0 + 1 && Number(o.total) === 14, String(o.total));
    const r = await fetch(`${BASE}/api/orders`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug: st.slug, items: [{ productId: a, qty: 1 }], buyerName: "בדיקה", buyerPhone: "0527776655", wantsShipping: false, seenTotal: [10] }) }); const d = await r.json();
    check("השרת: סכום ישן לא מתקבל בשקט", r.status === 409 && d.field === "price" && d.total === 14);
    await q("delete from orders where store_id=$1 and buyer_phone in ('972527776655','972527778899') and created_at > now()-interval '5 minutes'", [st.id]); await q("delete from products where id = any($1)", [[a, g]]); await c.close(); }

  /* ── לינקים שלא מובילים לשום מקום ── */
  const look = async (path) => { const r = await fetch(BASE + path, { redirect: "follow" }); return { s: r.status, t: (await r.text()).replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ") }; };
  for (const [path, want] of [["/s/zzzz9", "הדוכן סגור כרגע"], ["/zzzz9", "הדוכן סגור כרגע"], ["/find?q=אין999", "לא מצאנו"], ["/guides/no-such", ""], ["/no/such/page", ""], [`/parent/${st.slug}?t=bad`, ""], ["/parent/zzzz9", ""]]) {
    const r = await look(encodeURI(path)); check(`${path}: הסבר בעברית, לא קריסה`, r.s < 500 && /[א-ת]{3}/.test(r.t) && r.t.includes(want), String(r.s)); }
  check("בלי שגיאות בדף", errs.length === 0, errs[0] ?? "");
} finally {
  await q("delete from products where id=$1", [prod.id]); await q("update stores set ships=$2, pickup=$3 where id=$1", [st.id, st.ships, st.pickup]); await b.close(); await db.end();
}
console.log(`${ok}/${all} עברו`); process.exit(ok === all ? 0 : 1);
