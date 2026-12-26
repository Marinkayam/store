// E2E: כל מה שיכול להשתבש לילדים עם שם וסיסמה.
//
// מרינה, 27.12.2026: "תבדוק יותר טוב שלא יהיו בעיות של סיסמאות ועוד, ותבדוק מקצה לקצה".
import { chromium } from "playwright";
import pg from "pg";
import { lastCode, signupStall, verifyPhone, closeHelper } from "./sms-helper.mjs";

const BASE = process.env.E2E_BASE ?? "http://localhost:3777";
const SHOTS = process.env.SHOTS;
const db = new pg.Pool({ host: "/tmp", port: 5433, user: "postgres", database: "duchan" });
const results = [];
const check = (n, ok, d = "") => { if (typeof ok !== "boolean") throw new Error(n); results.push(ok); console.log(`${ok ? "PASS" : "FAIL"}: ${n}${d ? " — " + d : ""}`); };
const TAG = "בדיקתילדים", L = "0527430188", E = "972527430188", N = `צמידים ${TAG}`, PASS = "sunny-73";
const clean = async () => {
  const { rows } = await db.query("select owner_id id from stores where display_name like $1 union select user_id from login_names where name like $1", [`%${TAG}%`]);
  await db.query("delete from stores where display_name like $1", [`%${TAG}%`]);
  for (const r of rows) await db.query("delete from auth.users where id=$1", [r.id]);
  await db.query("delete from phone_accounts where phone=$1", [E]); await db.query("delete from phone_otps where phone=$1", [E]); await db.query("delete from auth.users where email like $1", [`${E}@%`]);
  await db.query("delete from login_events where kind in ('pin_signup','pin_wrong','pin_locked')");
};
await clean();
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const errs = [];
const open = async (path, size = { width: 390, height: 844 }) => { const c = await b.newContext({ viewport: size, permissions: ["clipboard-read", "clipboard-write"] }); await c.addInitScript(() => { try { localStorage.setItem("duchan-cookies-ok", "1"); localStorage.setItem("duchan-updates-quiet", "1"); } catch {} }); const p = await c.newPage(); p.on("pageerror", (e) => errs.push(e.message)); await p.goto(BASE + path, { waitUntil: "networkidle" }); return p; };
const shot = (p, n) => (SHOTS ? p.screenshot({ path: `${SHOTS}/${n}.png` }) : null);
const post = (p, u, body) => p.evaluate(async ([u, body]) => { const r = await fetch(u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); return { s: r.status, d: await r.json().catch(() => null) }; }, [u, body]);
const login = async (name, password) => { const p = await open("/login"); const r = await post(p, "/api/auth/login", { name, password }); await p.context().close(); return r; };
const who = (p) => p.evaluate(async () => { const r = await fetch("/api/auth/pin"); return r.ok ? (await r.json()).loginName ?? "בלי שם" : null; });
const fill = async (p, name, pass) => { await p.fill("input[aria-label='שם הדוכן']", name); await p.fill("input[aria-label='סיסמה']", pass); };

/* ── הרשמה: טעויות רגילות ── */
const s = await open("/onboarding", { width: 320, height: 568 });
{ const box = await s.locator("[data-testid=ob-save]").boundingBox(); const wide = await s.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1); check("גם במסך הכי קטן אין גלילה לצדדים, והכפתור במרחק גלילה קצרה", wide && !!box && box.y < 700, String(box?.y)); await shot(s, "k0-small"); }
await s.click("[data-testid=ob-save]"); check("בלי שם: אומרים מה חסר", ((await s.textContent("main [role=alert]")) ?? "").includes("שם"));
await fill(s, N, "abc12"); await s.click("[data-testid=ob-save]"); await s.waitForSelector("main [role=alert]:has-text('חסרה עוד')"); check("סיסמה קצרה: אומרים כמה חסר", true);
check("הסיסמה גלויה כשבוחרים אותה", (await s.getAttribute("#password", "type")) === "text");
/* השרת נופל באמצע, ואז לוחצים שוב, פעמיים */
let fails = 0; await s.route("**/api/stores", (r) => (r.request().method() === "POST" && fails++ === 0 ? r.fulfill({ status: 500, body: "{}" }) : r.continue()));
await s.fill("input[aria-label='סיסמה']", `${PASS} `); await s.click("[data-testid=ob-save]"); await s.waitForSelector("main [role=alert]");
await s.dblclick("[data-testid=ob-save]"); await s.waitForSelector("[data-testid=ob-done]", { timeout: 30000 });
check("תקלה באמצע ולחיצה כפולה: דוכן אחד וחשבון אחד", (await db.query("select 1 from stores where display_name=$1", [N])).rowCount === 1 && (await db.query("select 1 from login_names where name=$1", [N])).rowCount === 1);
{ const t = (await s.textContent("[data-testid=ob-details]")) ?? ""; await s.click("[data-testid=ob-copy]"); await s.waitForSelector("text=הועתק ✓"); const c = await s.evaluate(() => navigator.clipboard.readText()); check("בסוף רואים שם וסיסמה, ואפשר להעתיק", t.includes(N) && t.includes(PASS) && c.includes(N) && c.includes(PASS)); await shot(s, "k1-done"); }

/* ── כניסה: מה שמקלדות עושות ── */
for (const [what, n, p] of [["רווח בסוף הסיסמה", N, "sunny-73 "], ["אות ראשונה גדולה", N, "Sunny-73"], ["Caps Lock דלוק", N, "SUNNY-73"], ["רווחים, ניקוד ואימוג'י בשם", ` צְמידים   ${TAG} 🎀`, PASS]])
  check(`נכנסים גם עם ${what}`, (await login(n, p)).s === 200);
check("אבל סיסמה אחרת לא נכנסת", (await login(N, "sunny-74")).s === 400);

/* ── שם תפוס ── */
{ const t = await open("/onboarding"); await fill(t, N, "other-55"); await t.click("[data-testid=ob-save]"); await t.waitForSelector("[data-testid=name-ideas] button"); await shot(t, "k2-taken"); const idea = (await t.textContent("[data-testid=name-ideas] button")) ?? ""; await t.click("[data-testid=name-ideas] button"); await t.click("[data-testid=ob-save]"); await t.waitForSelector("[data-testid=ob-done]", { timeout: 30000 });
  check("שם תפוס: לוחצים על הצעה, ויש דוכן", (await db.query("select 1 from stores where display_name=$1", [idea.trim()])).rowCount === 1, idea); }

/* ── שינו את שם הדוכן ── */
const NEWNAME = `שם חדש ${TAG}`; await db.query("update stores set display_name=$2 where display_name=$1", [N, NEWNAME]);
check("שינו את שם הדוכן: נכנסים עם החדש וגם עם הישן", (await login(NEWNAME, PASS)).s === 200 && (await login(N, PASS)).s === 200);

/* ── דוכן ותיק, בלי סיסמה ── */
{ const { rows: [old] } = await db.query("select s.display_name n from stores s join phone_accounts p on p.user_id=s.owner_id where not exists (select 1 from login_names l where l.user_id=s.owner_id) order by s.created_at limit 1");
  const o = await open("/login"); await fill(o, old.n, "whatever-1"); await o.click("[data-testid=name-enter]"); await o.waitForSelector("[data-testid=name-login] [role=alert]"); await shot(o, "k3-old");
  check("דוכן ותיק: אומרים להיכנס עם מספר, והכפתור מודגש", ((await o.textContent("[role=alert]")) ?? "").includes("מספר הטלפון") && ((await o.getAttribute("[data-testid=to-phone-login]", "class")) ?? "").includes("btn-primary")); }

/* ── שכחו: אחרי שתי טעויות מראים מה עושים ── */
{ const f = await open("/login"); await fill(f, N, "wrong-11"); await f.click("[data-testid=name-enter]"); await f.waitForSelector("[role=alert]"); const early = await f.locator("[data-testid=forgot-help]").count(); await f.fill("input[aria-label='סיסמה']", "wrong-12"); await f.click("[data-testid=name-enter]"); await f.waitForSelector("[data-testid=forgot-help]"); check("אחרי שתי טעויות מראים מה עושים כששכחו", early === 0); }

/* ── ניסו להיכנס עם מספר לפני שהוסיפו אותו לדוכן ── */
const m = await open("/login"); await verifyPhone(m, L); await m.waitForSelector("[data-testid=no-stall-for-phone]", { timeout: 20000 }); await shot(m, "k4-empty");
check("מספר בלי דוכן: לא שולחים להקמה כאילו הדוכן נעלם", m.url().includes("/login"));
await m.click("[data-testid=empty-to-name]"); await fill(m, N, PASS); await m.click("[data-testid=name-enter]"); await m.waitForURL("**/dashboard", { timeout: 20000 });
check("ומשם נכנסים עם שם וסיסמה", (await who(m)) === N);
await db.query("delete from phone_otps where phone=$1", [E]);
await m.goto(`${BASE}/activate`, { waitUntil: "networkidle" }); await m.click("[data-testid=consent-here]"); await m.fill("input[aria-label='מספר טלפון']", L); await m.click("button:has-text('לשלוח קוד')"); await m.waitForSelector("input[aria-label='קוד אימות']"); await m.fill("input[aria-label='קוד אימות']", await lastCode(L)); await m.waitForSelector("[data-testid=pay-bit]", { timeout: 20000 });
await db.query("delete from phone_otps where phone=$1", [E]);
const ph = await open("/login"); await verifyPhone(ph, L); await ph.waitForURL("**/dashboard", { timeout: 20000 });
check("אחרי שהוסיפו את המספר, הטלפון מביא לאותו דוכן ולא לחשבון ריק", (await who(ph)) === N);

/* ── יציאה והחלפת סיסמה ── */
await ph.goto(`${BASE}/dashboard/settings`, { waitUntil: "networkidle" });
{ const btn = ph.locator("button:has-text('יציאה'), button:has-text('להתנתק'), button:has-text('לצאת')").first(); await btn.scrollIntoViewIfNeeded(); await btn.click(); await ph.waitForURL(BASE + "/", { timeout: 15000 }); }
check("יציאה מטלפון אחד לא מנתקת את השני", (await who(ph)) === null && (await who(m)) === N);
const third = await open("/login"); await post(third, "/api/auth/login", { name: N, password: PASS });
await m.goto(`${BASE}/pin`); await m.fill("input[aria-label='סיסמה']", "fresh-55"); await m.click("[data-testid=password-save]"); await m.waitForSelector("[data-testid=password-saved]");
const refreshed = (await db.query("select count(*)::int n from auth.sessions s join login_names l on l.user_id=s.user_id where l.name=$1", [N]).catch(() => ({ rows: [{ n: -1 }] }))).rows[0].n;
check("החליפו סיסמה: נשארים מחוברים כאן, והישנה לא עובדת", (await who(m)) === N && (await login(N, PASS)).s === 400 && (await login(N, "fresh-55")).s === 200, `sessions=${refreshed}`);

/* ── כיתה שלמה על אותה רשת ── */
await db.query("delete from login_events where kind in ('pin_wrong','pin_locked')");
{ const c = await open("/login"); for (let i = 0; i < 30; i++) await post(c, "/api/auth/login", { name: `ילד ${i}`, password: "no-such-1" }); check("30 טעויות של ילדים אחרים באותה רשת לא חוסמות אותי", (await login(N, "fresh-55")).s === 200);
  let locked = 0; for (let i = 0; i < 12; i++) locked += (await post(c, "/api/auth/login", { name: N, password: `guess-${i}` })).s === 429 ? 1 : 0; check("אבל מי שמנחש דוכן אחד נחסם אחרי 10", locked === 2, String(locked)); }
await db.query("delete from login_events where kind in ('pin_wrong','pin_locked')");

/* ── סגרו את הדף בדיוק אחרי ההרשמה, לפני שנוצר דוכן ── */
{ const x = await open("/login"); await post(x, "/api/auth/signup", { name: `באמצע ${TAG}`, password: PASS }); const y = await open("/login"); await fill(y, `באמצע ${TAG}`, PASS); await y.click("[data-testid=name-enter]"); await y.waitForURL("**/dashboard", { timeout: 20000 }); await y.waitForSelector("a[href='/onboarding']", { timeout: 15000 }); await y.click("a[href='/onboarding']"); await y.waitForSelector("[data-testid=ob-other]"); await y.fill("input[aria-label='שם הדוכן']", `באמצע ${TAG}`); await y.click("[data-testid=ob-save]"); await y.waitForSelector("[data-testid=ob-done]", { timeout: 30000 }); check("סגרו באמצע ההרשמה: חוזרים, נכנסים וממשיכים", true); }

/* ── אייפון: השרת כותב מחדש את עוגיית הכניסה ── */
{ const r = await m.request.post(`${BASE}/api/auth/keep`); const set = r.headersArray().filter((h) => h.name.toLowerCase() === "set-cookie" && h.value.includes("auth-token")); check("הכניסה נשמרת ליותר משנה, ומהשרת", set.length > 0 && set.every((h) => /max-age=34560000/i.test(h.value)), `${set.length}`); check("ואחרי זה עדיין מחוברים", (await who(m)) === N); }
await signupStall(await open("/onboarding"), `סיסמה בעברית ${TAG}`, "חתול כחול"); check("סיסמה בעברית עם רווח", (await login(`סיסמה בעברית ${TAG}`, " חתול  כחול")).s === 200);
check("בלי שגיאות בדף", errs.length === 0, errs.join(" | "));
await clean(); await b.close(); await db.end(); await closeHelper();
console.log(`\n${results.filter(Boolean).length}/${results.length} עברו`); process.exit(results.every(Boolean) ? 0 : 1);
