// E2E: קוד סודי בן 4 ספרות — כניסה בלי סמס (0081).
//
//   1. אחרי כניסה בסמס (וגם בקישור) מציעים לבחור קוד; "לא עכשיו" ממשיך לדשבורד.
//   2. קוד קל לניחוש נדחה; הקוד נשמר מגובב.
//   3. כניסה עם מספר וקוד, בלי שנשלח סמס.
//   4. 5 טעויות נועלות לשעה גם לקוד הנכון; 10 מכבות עד כניסה אחרת.
//   5. מספר שלא קיים מקבל אותה תשובה. מנהלת לא יכולה לבחור קוד.
//   6. הטבלה סגורה לדפדפן, והפונקציות לא נקראות מבחוץ.
import { chromium } from "playwright";
import pg from "pg";
import { verifyPhone, phoneLogin } from "./sms-helper.mjs";

const BASE = process.env.E2E_BASE ?? "http://localhost:3777";
const db = new pg.Pool({ host: "/tmp", port: 5433, user: "postgres", database: "duchan" });
let pass = 0, total = 0;
const check = (n, ok, d = "") => { total++; if (ok) pass++; console.log(`${ok ? "PASS" : "FAIL"}: ${n}${d ? " | " + d : ""}`); };

const { rows: [acct] } = await db.query(
  `select pa.phone, pa.user_id from phone_accounts pa join stores s on s.owner_id = pa.user_id
   where pa.phone not in (select phone from admin_phones) order by s.created_at limit 1`);
const local = "0" + acct.phone.slice(3);
const reset = async () => {
  await db.query("delete from account_pins where user_id=$1", [acct.user_id]);
  await db.query("delete from login_events where kind like 'pin_%'");
};
await reset();
const smsCount = async () => (await db.query("select count(*)::int n from sms_outbox where recipient=$1", [local])).rows[0].n;
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const fresh = async (offer = false) => {
  const c = await b.newContext({ viewport: { width: 390, height: 844 } });
  if (offer) await c.addInitScript(() => { try { localStorage.setItem("e2e-pin-offer", "1"); } catch {} });
  return c.newPage();
};
const post = (page, path, body) => page.evaluate(async ([p, d]) => {
  const r = await fetch(p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d) });
  return { status: r.status, body: await r.json().catch(() => null) };
}, [path, body]);

/* ── 1. ההצעה ── */
const p = await fresh(true);
await p.goto(`${BASE}/login`);
await verifyPhone(p, local);
await p.waitForURL(/\/pin\?offer=1/, { timeout: 20000 });
await p.waitForSelector("[data-testid=pin-save]");
check("אחרי כניסה בסמס מציעים לבחור קוד סודי", true);

/* ── 2. בחירה ── */
await p.fill("input[aria-label='קוד סודי חדש']", "1234");
await p.click("[data-testid=pin-save]");
await p.waitForSelector("[role=alert]:has-text('קל מדי')");
check("1234 נדחה", true);
const tail = await post(p, "/api/auth/pin", { pin: acct.phone.slice(-4) });
check("4 הספרות האחרונות של הטלפון נדחות", tail.status === 400);
await p.fill("input[aria-label='קוד סודי חדש']", "7392");
await p.click("[data-testid=pin-save]");
await p.waitForSelector("[data-testid=pin-saved]");
const { rows: [row] } = await db.query("select * from account_pins where user_id=$1", [acct.user_id]);
check("הקוד נשמר מגובב", !!row && row.hash.length === 64 && !JSON.stringify([row.hash, row.salt]).includes('"7392"'));
await p.click("[data-testid=pin-continue]");
await p.waitForURL(/\/dashboard/, { timeout: 20000 });
check("וממשיכים לדשבורד", true);

/* ── 3. כניסה עם הקוד, במכשיר חדש ── */
const before = await smsCount();
const q = await fresh();
await q.goto(`${BASE}/login`);
await q.waitForTimeout(800);
await phoneLogin(q);
await q.fill("input[aria-label='מספר טלפון']", local);
await q.click("[data-testid=use-pin]");
await q.fill("input[aria-label='קוד סודי']", "7391");
await q.waitForSelector("[role=alert]:has-text('לא נכונים')");
check("קוד שגוי: הודעה ברורה", (await q.inputValue("input[aria-label='קוד סודי']")) === "");
await q.fill("input[aria-label='קוד סודי']", "7392");
await q.waitForURL(/\/dashboard/, { timeout: 20000 });
await q.waitForLoadState("networkidle").catch(() => {});
check("הקוד הנכון מכניס לדשבורד", !/login|pin/.test(new URL(q.url()).pathname));
check("ולא נשלח סמס", (await smsCount()) === before);
const { rows: [r1] } = await db.query("select fails_total from account_pins where user_id=$1", [acct.user_id]);
check("כניסה מוצלחת מאפסת את הטעויות", r1.fails_total === 0);
await q.context().clearCookies();
await q.goto(`${BASE}/login`);
await q.waitForSelector("button.btn-primary[data-testid=use-pin]");
check("במכשיר שכבר נכנסו בו, הקוד הסודי הוא הכפתור הראשי", true);

/* ── 4. נעילה ── */
const z = await fresh();
await z.goto(`${BASE}/login`);
const five = [];
for (let i = 0; i < 5; i++) five.push((await post(z, "/api/auth/pin/login", { phone: local, pin: "5555" })).status);
const good = await post(z, "/api/auth/pin/login", { phone: local, pin: "7392" });
check("אחרי 5 טעויות גם הקוד הנכון נעול", five.every((s) => s === 400) && good.status === 429, `${five} → ${good.status}`);
await db.query("update account_pins set locked_until = now() - interval '1 minute' where user_id=$1", [acct.user_id]);
// בקשות מקבילות לא עוקפות את הספירה
await db.query("update login_events set at = now() - interval '2 hours' where kind='pin_wrong'");
const burst = await Promise.all(Array.from({ length: 12 }, () => post(z, "/api/auth/pin/login", { phone: local, pin: "5556" })));
check("12 ניסיונות במקביל: רק 5 נבדקו", burst.filter((r) => r.status === 400).length === 5, burst.map((r) => r.status).join(","));
await db.query("update account_pins set locked_until = null where user_id=$1", [acct.user_id]);
const off = await post(z, "/api/auth/pin/login", { phone: local, pin: "7392" });
check("אחרי 10 טעויות הקוד כבוי", off.status === 429);

/* נכנסים בסמס, ומציעים קוד חדש */
await db.query("update login_events set at = now() - interval '2 hours' where phone=$1", [acct.phone]);
const n = await fresh(true);
await n.goto(`${BASE}/login`);
await verifyPhone(n, local);
await n.waitForURL(/\/pin\?offer=1/, { timeout: 20000 });
await n.click("[data-testid=pin-later]");
await n.waitForURL(/\/dashboard/, { timeout: 20000 });
check("אחרי טעויות וכניסה בסמס מציעים קוד חדש, ו'לא עכשיו' ממשיך", true);
const again = await post(n, "/api/auth/pin", { pin: "8051" });
const back = await post(z, "/api/auth/pin/login", { phone: local, pin: "8051" });
check("קוד חדש פותח את הנעילה", again.status === 200 && back.status === 200, `${again.status} ${back.status}`);

/* ── 5. מי לא ── */
const y = await fresh();
await y.goto(`${BASE}/login`);
await db.query("delete from login_events where kind like 'pin_%'");
const known = await post(y, "/api/auth/pin/login", { phone: local, pin: "5555" });
const nobody = await post(y, "/api/auth/pin/login", { phone: "0500000017", pin: "5555" });
check("מספר שלא קיים מקבל בדיוק אותה תשובה", known.status === nobody.status && known.body.error === nobody.body.error);
const anon = await post(y, "/api/auth/pin", { pin: "7392" });
check("בלי כניסה אי אפשר לבחור קוד", anon.status === 401);
const a = await fresh();
await a.goto(`${BASE}/login`);
await verifyPhone(a, "0509990000");
await a.waitForTimeout(2500);
const adm = await post(a, "/api/auth/pin", { pin: "7392" });
check("מנהלת לא יכולה לבחור קוד סודי", adm.status === 403, String(adm.status));

/* ── 6. קישור כניסה מציע קוד ── */
await db.query("delete from account_pins where user_id=$1", [acct.user_id]);
const mint = await post(a, "/api/admin/login-link", { phone: local, for: "store" });
const l = await fresh();
await l.goto(mint.body.url.replace(/^https?:\/\/[^/]+/, BASE));
await l.click("button[type=submit]");
await l.waitForURL(/\/pin\?offer=1&next=%2Fdashboard/, { timeout: 20000 });
check("גם כניסה בקישור מציעה קוד סודי", true);
await l.goto(`${BASE}/pin?next=//evil.example`);
await l.waitForSelector("[data-testid=pin-page]");
check("next חיצוני לא עובר", (await l.getAttribute("a:has-text('חזרה')", "href")) === "/dashboard");

/* ── 6ב. הוזמנה, יצאה לפני שהצטרפה, וחזרה לדשבורד ── */
const G = "0527770099", GE = "972527770099";
const { rows: [stall] } = await db.query("select id, display_name, owner_id from stores where owner_id=$1 order by created_at limit 1", [acct.user_id]);
await db.query("delete from store_invites where phone=$1", [GE]);
await db.query("insert into store_invites (store_id, phone, token, created_by, expires_at) values ($1,$2,$3,$4, now() + interval '1 day')",
  [stall.id, GE, "e2epin" + Date.now().toString(36) + "abcdefghijkl", acct.user_id]);
const w = await fresh(true);
await w.goto(`${BASE}/login`);
await verifyPhone(w, G);
await w.waitForURL(/\/(pin|join)/, { timeout: 20000 });
await w.goto(`${BASE}/dashboard`);
await w.waitForSelector("[data-testid=stall-invite]", { timeout: 20000 });
check("הזמנה שמחכה מופיעה בדשבורד, ולא 'להיכנס עם המספר של אבא'", ((await w.textContent("[data-testid=stall-invite]")) ?? "").includes(stall.display_name));
await w.click("[data-testid=stall-invite-go]");
await w.check("[data-testid=join-consent]", { timeout: 20000 });
await w.click("[data-testid=join-submit]");
await w.waitForURL(/\/pin\?offer=1/, { timeout: 20000 });
await w.fill("input[aria-label='קוד סודי חדש']", "6183");
await w.click("[data-testid=pin-save]");
await w.click("[data-testid=pin-continue]");
await w.waitForURL(/\/dashboard/, { timeout: 20000 });
const w2 = await fresh();
await w2.goto(`${BASE}/login`);
const inG = await post(w2, "/api/auth/pin/login", { phone: G, pin: "6183" });
check("הצטרפה, בחרה קוד, ונכנסת איתו לבד ממכשיר אחר", inG.status === 200 && inG.body.hasStore === true);
await db.query("delete from store_members where phone=$1", [GE]);
await db.query("delete from store_invites where phone=$1", [GE]);
await db.query("delete from account_pins where user_id=(select user_id from phone_accounts where phone=$1)", [GE]);

/* ── 7. המסד ── */
const { rows: [g] } = await db.query(`select has_table_privilege('authenticated','account_pins','select') t1, has_table_privilege('anon','account_pins','select') t2,
  has_function_privilege('authenticated','pin_ok(uuid)','execute') f1, has_function_privilege('anon','pin_attempt(uuid)','execute') f2`);
check("הטבלה והפונקציות סגורות לדפדפן", !g.t1 && !g.t2 && !g.f1 && !g.f2);

await reset();
await b.close();
await db.end();
console.log(`\n${pass}/${total} עברו`);
process.exit(pass === total ? 0 : 1);
