// E2E: דוכן ותיק (עם טלפון) בוחר שם וסיסמה, ומי יכול ומי לא. והחיבור של שני
// חשבונות לאחד (0088).
//
// מרינה, 26.12.2026: "איך הדוכנים ייקשרו אחד לשני אם אני נכנסת עם טלפון או עם
// שם וסיסמה".
import { chromium } from "playwright";
import pg from "pg";
import { lastCode, phoneLogin, signupStall, verifyPhone, closeHelper } from "./sms-helper.mjs";

const BASE = process.env.E2E_BASE ?? "http://localhost:3777";
const SHOTS = process.env.SHOTS;
const db = new pg.Pool({ host: "/tmp", port: 5433, user: "postgres", database: "duchan" });
const results = [];
const check = (n, ok, d = "") => { if (typeof ok !== "boolean") throw new Error(n); results.push(ok); console.log(`${ok ? "PASS" : "FAIL"}: ${n}${d ? " — " + d : ""}`); };
const L = "0527430187", E = "972527430187", OLD = "הדוכן הוותיק", NEW = "הדוכן החדש שלי", LOGIN = "מאיה מוכרת", PASS = "sunny-73";
const clean = async () => {
  const { rows } = await db.query("select owner_id from stores where display_name = any($1)", [[OLD, NEW]]);
  await db.query("delete from stores where display_name = any($1)", [[OLD, NEW]]);
  await db.query("delete from phone_accounts where phone=$1", [E]); await db.query("delete from phone_otps where phone=$1", [E]);
  await db.query("delete from login_names where name = any($1)", [[OLD, NEW, LOGIN]]);
  for (const r of rows) await db.query("delete from auth.users where id=$1", [r.owner_id]);
  await db.query("delete from auth.users where email like $1", [`${E}@%`]);
  await db.query("delete from login_events where kind in ('pin_signup','pin_wrong','pin_locked')");
};
await clean();
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const errs = [];
const open = async (path, offer = false) => { const c = await b.newContext({ viewport: { width: 390, height: 844 } }); await c.addInitScript((o) => { try { localStorage.setItem("duchan-cookies-ok", "1"); if (o) localStorage.setItem("e2e-pin-offer", "1"); } catch {} }, offer); const p = await c.newPage(); p.on("pageerror", (e) => errs.push(e.message)); await p.goto(BASE + path, { waitUntil: "networkidle" }); return p; };
const shot = (p, n) => (SHOTS ? p.screenshot({ path: `${SHOTS}/${n}.png` }) : null);
const post = (p, u, body) => p.evaluate(async ([u, body]) => { const r = await fetch(u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); return { s: r.status, d: await r.json().catch(() => null) }; }, [u, body]);
const mine = (p) => p.evaluate(async () => (await (await fetch("/api/auth/pin")).json()));

/* ── דוכן ותיק: נכנסים עם מספר, ומציעים שם וסיסמה ── */
const p = await open("/login", true); await verifyPhone(p, L); await p.click("[data-testid=empty-to-new]", { timeout: 20000 }); await p.waitForURL("**/onboarding", { timeout: 20000 });
await p.fill("input[aria-label='שם הדוכן']", OLD); await p.waitForSelector("[data-testid=ob-other]"); await p.click("[data-testid=ob-save]"); await p.waitForSelector("[data-testid=ob-done]", { timeout: 40000 });
const q = await open("/login", true); await verifyPhone(q, L); await q.waitForURL(/\/pin\?offer=1/, { timeout: 20000 }); await q.waitForSelector("[data-testid=password-page]");
check("אחרי כניסה עם מספר מציעים לבחור סיסמה, והשם כבר מלא", (await q.inputValue("[data-testid=login-name]")) === OLD);
await q.fill("[data-testid=login-name]", LOGIN); await q.fill("input[aria-label='סיסמה']", PASS); await shot(q, "p1-choose"); await q.click("[data-testid=password-save]"); await q.waitForSelector("[data-testid=password-saved]"); await q.click("[data-testid=password-continue]"); await q.waitForURL("**/dashboard", { timeout: 20000 });
const z = await open("/login");
check("ומטלפון אחר נכנסים עם השם והסיסמה לאותו חשבון", (await post(z, "/api/auth/login", { name: LOGIN, password: PASS })).s === 200 && (await mine(z)).phone === E);

/* ── אותו ילד פותח עוד דוכן עם שם וסיסמה, ומוסיף את אותו מספר ── */
await db.query("delete from login_names where name=$1", [LOGIN]); // כאילו עוד לא בחרו סיסמה בדוכן הוותיק
const n = await open("/onboarding"); await signupStall(n, NEW, "moon-846");
const owners = async () => (await db.query("select display_name, owner_id, contact_phone from stores where display_name = any($1) order by display_name", [[OLD, NEW]])).rows;
check("בהתחלה אלה שני חשבונות", new Set((await owners()).map((r) => r.owner_id)).size === 2);
await n.goto(`${BASE}/activate`, { waitUntil: "networkidle" }); await n.click("[data-testid=consent-here]");
await db.query("delete from phone_otps where phone=$1", [E]);
await n.fill("input[aria-label='מספר טלפון']", L); await n.click("button:has-text('לשלוח קוד')"); await n.waitForSelector("input[aria-label='קוד אימות']"); await n.fill("input[aria-label='קוד אימות']", await lastCode(L));
await n.waitForSelector("[data-testid=link-ask]", { timeout: 20000 }); await shot(n, "p2-link");
check("שואלים אם גם הדוכן הוותיק שלהם", ((await n.textContent("[data-testid=link-ask]")) ?? "").includes(OLD));
check("אישור מזויף לא מחבר", (await post(n, "/api/auth/link", { token: "a.b.9999999999999.x" })).s === 403);
await n.click("[data-testid=link-yes]"); await n.waitForSelector("[data-testid=pay-bit]", { timeout: 20000 });
{ const o = await owners(); check("אחרי 'כן': שני הדוכנים באותו חשבון, עם אותו מספר", o.length === 2 && o[0].owner_id === o[1].owner_id && o.every((r) => r.contact_phone === E)); }
const both = (pg_) => pg_.evaluate(async () => (await fetch("/api/auth/pin")).json());
const byName = await open("/login"), nameIn = await post(byName, "/api/auth/login", { name: NEW, password: "moon-846" });
const byPhone = await open("/login"); await verifyPhone(byPhone, L); await byPhone.waitForURL("**/dashboard", { timeout: 20000 });
const [m1, m2] = [await both(byName), await both(byPhone)];
check("עם השם והסיסמה או עם הטלפון: אותו חשבון", nameIn.s === 200 && m1.phone === E && m2.phone === E && m1.loginName === NEW && m2.loginName === NEW);

/* ── שכחו סיסמה, ויש מספר ── */
await db.query("delete from phone_otps where phone=$1", [E]);
const f = await open("/login"); await f.click("[data-testid=forgot]"); await f.click("[data-testid=forgot-phone]"); await verifyPhone(f, L); await f.waitForURL(/\/pin/, { timeout: 20000 }); await f.waitForSelector("[data-testid=password-page]");
await f.fill("input[aria-label='סיסמה']", "new-pass-9"); await f.click("[data-testid=password-save]"); await f.waitForSelector("[data-testid=password-saved]");
check("שכחו? נכנסים עם המספר ובוחרים סיסמה חדשה", (await post(byName, "/api/auth/login", { name: NEW, password: "new-pass-9" })).s === 200 && (await post(byName, "/api/auth/login", { name: NEW, password: "moon-846" })).s === 400);

/* ── מי לא ── */
const x = await open("/login");
check("בלי כניסה אי אפשר לבחור סיסמה", (await post(x, "/api/auth/pin", { name: "abc", password: PASS })).s === 401);
const w1 = await post(x, "/api/auth/login", { name: NEW, password: "nope-nope" }), w2 = await post(x, "/api/auth/login", { name: "אין דוכן כזה", password: "nope-nope" });
check("שם שלא קיים מקבל בדיוק אותה תשובה", w1.s === w2.s && w1.d.error === w2.d.error);
{ const rs = await Promise.all(Array.from({ length: 4 }, async () => { const out = []; for (let i = 0; i < 6; i++) out.push((await post(x, "/api/auth/login", { name: NEW, password: `guess-${i}-x` })).s); return out; })); check("אחרי הרבה ניחושים נחסמים", rs.flat().includes(429)); }
await db.query("delete from login_events where kind in ('pin_wrong','pin_locked')");
const a = await open("/login"); await phoneLogin(a); await verifyPhone(a, "0509990000"); await a.waitForTimeout(1500);
check("מנהלת לא נכנסת עם סיסמה", (await post(a, "/api/auth/pin", { name: "מנהלת", password: PASS })).s === 403);
const { rows: [g] } = await db.query("select has_table_privilege('authenticated','login_names','select') a, has_table_privilege('anon','login_names','select') b, has_function_privilege('authenticated','link_accounts(uuid,uuid)','execute') c");
check("הטבלה והפונקציה סגורות לדפדפן", !g.a && !g.b && !g.c);
await q.goto(`${BASE}/pin?next=//evil.example`); await q.waitForSelector("[data-testid=password-page]");
check("next חיצוני לא עובר", (await q.getAttribute("a:has-text('חזרה')", "href")) === "/dashboard");
check("בלי שגיאות בדף", errs.length === 0, errs.join(" | "));
await clean(); await b.close(); await db.end(); await closeHelper();
console.log(`\n${results.filter(Boolean).length}/${results.length} עברו`); process.exit(results.every(Boolean) ? 0 : 1);
