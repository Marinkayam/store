// E2E: פותחים דוכן עם שם וסיסמה במסך אחד, וזהו. המספר נכנס רק כשפותחים להזמנות.
//
// מרינה, 26.12.2026: "תעשה הכי פשוט שיש", "איך כל האתרים עובדים".
import { chromium } from "playwright";
import pg from "pg";
import { lastCode, signupStall, verifyPhone, closeHelper } from "./sms-helper.mjs";

const BASE = process.env.E2E_BASE ?? "http://localhost:3777";
const SHOTS = process.env.SHOTS;
const db = new pg.Pool({ host: "/tmp", port: 5433, user: "postgres", database: "duchan" });
const results = [];
const check = (n, ok, d = "") => { if (typeof ok !== "boolean") throw new Error(n); results.push(ok); console.log(`${ok ? "PASS" : "FAIL"}: ${n}${d ? " — " + d : ""}`); };
const L = "0527430186", E = "972527430186", ADMIN = "0509990000";
const NAMES = ["הדברים של טל", "הדוכן של האחות", "דוכן הלינק"];
const clean = async () => {
  const { rows } = await db.query("select owner_id from stores where display_name = any($1)", [NAMES]);
  await db.query("delete from stores where display_name = any($1)", [NAMES]);
  await db.query("delete from phone_accounts where phone=$1", [E]); await db.query("delete from phone_otps where phone=$1", [E]);
  for (const r of rows) await db.query("delete from auth.users where id=$1", [r.owner_id]);
  await db.query("delete from login_events where kind in ('pin_signup','pin_wrong','pin_locked')");
};
await clean();
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const errs = [];
const open = async (path) => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ["clipboard-read", "clipboard-write"] }); await c.addInitScript(() => { try { localStorage.setItem("duchan-cookies-ok", "1"); } catch {} }); const p = await c.newPage(); p.on("pageerror", (e) => errs.push(e.message)); await p.goto(BASE + path, { waitUntil: "networkidle" }); return p; };
const shot = (p, n) => (SHOTS ? p.screenshot({ path: `${SHOTS}/${n}.png` }) : null);
const post = (p, u, body) => p.evaluate(async ([u, body]) => { const r = await fetch(u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); return { s: r.status, d: await r.json().catch(() => null) }; }, [u, body]);
const stall = async (n) => (await db.query("select * from stores where display_name=$1 order by created_at desc", [n])).rows;

/* ── שם, קוד, דוכן ── */
const sms0 = (await db.query("select count(*)::int n from sms_outbox")).rows[0].n;
const p = await open("/onboarding");
await p.fill("input[aria-label='שם הדוכן']", NAMES[0]); await p.waitForTimeout(300);
check("השם מופיע על השלט", ((await p.textContent("main svg")) ?? "").includes(NAMES[0])); await shot(p, "1-name");
const PASS = "sunny-73", HE = "חתול כחול";
await p.fill("input[aria-label='סיסמה']", "123456"); await p.click("[data-testid=ob-save]"); await p.waitForSelector("main [role=alert]");
check("סיסמה קלה מדי לא מתקבלת", (await stall(NAMES[0])).length === 0);
await p.fill("input[aria-label='סיסמה']", PASS); await p.waitForTimeout(300); await shot(p, "1-name");
check("הטלפון יציע לשמור את הסיסמה", (await p.getAttribute("#password", "autocomplete")) === "new-password" && (await p.getAttribute("#stall-name", "autocomplete")) === "username");
await p.click("[data-testid=ob-save]"); await p.waitForSelector("[data-testid=ob-done]", { timeout: 40000 }); await p.waitForTimeout(900); await shot(p, "3-done");
const [st] = await stall(NAMES[0]);
check("דוכן נשמר, בלי מספר ובלי סמס", st?.contact_phone === "" && (await db.query("select count(*)::int n from sms_outbox")).rows[0].n === sms0);
check("הסיסמה נשמרת מגובבת", (await db.query("select hash from account_pins where user_id=$1", [st.owner_id])).rows[0]?.hash.length === 64);

/* ── יצאו לפני המוצר הראשון וחזרו: ממשיכים, ולא פותחים עוד דוכן (30.12.2026) ── */
{ const r = await p.context().newPage(); await r.goto(BASE + "/onboarding"); await r.waitForSelector("[data-testid=ob-resume]", { timeout: 20000 }); await shot(r, "3b-resume");
  check("חזרו באמצע: 'הדוכן שלכם מחכה', עם השם שלו", ((await r.textContent("[data-testid=ob-resume]")) ?? "").includes(NAMES[0]));
  await r.click("[data-testid=ob-resume-new]"); check("ואפשר בכל זאת לפתוח דוכן אחר", await r.locator("[data-testid=ob-form]").isVisible());
  await r.reload(); await r.click("[data-testid=ob-resume-go]"); await r.waitForSelector("[data-testid=ob-card]");
  check("ממשיכים ישר למוצר, ועדיין יש דוכן אחד", (await db.query("select count(*)::int n from stores where owner_id=$1", [st.owner_id])).rows[0].n === 1); await r.close(); }

/* ── מוצר ראשון ── */
await p.click("[data-testid=ob-add-product]"); await p.waitForSelector("[data-testid=ob-card]"); await shot(p, "4-product");
if (process.env.IMG) { await p.setInputFiles("input[type=file]", process.env.IMG); await p.waitForSelector("[data-testid=ob-card] img"); }
await p.fill("input[aria-label='שם המוצר']", "סקוויש מדוזה"); await p.click("[data-testid=ob-price-10]"); await p.waitForTimeout(300); await shot(p, "5-product-full");
await p.click("[data-testid=ob-save-product]"); await p.click("[data-testid=ob-enough]", { timeout: 30000 }); await p.waitForURL("**/dashboard", { timeout: 30000 });
{ const { rows: [pr] } = await db.query("select name, price, image_key from products where store_id=$1", [st.id]); check("המוצר נשמר, עם מחיר ותמונה", pr?.name === "סקוויש מדוזה" && Number(pr.price) === 10 && (!process.env.IMG || !!pr.image_key)); }

/* ── מטלפון אחר, עם השם והסיסמה ── */
const q = await open("/login"); await q.fill("input[aria-label='שם הדוכן']", NAMES[0]); await q.fill("input[aria-label='סיסמה']", "not-it-99"); await q.click("[data-testid=name-enter]"); await q.waitForSelector("[data-testid=name-login] [role=alert]");
check("סיסמה שגויה לא מכניסה", q.url().includes("/login")); await shot(q, "6-login");
await q.fill("input[aria-label='שם הדוכן']", "  הדברים  של טל! "); await q.fill("input[aria-label='סיסמה']", PASS); await q.click("[data-testid=name-enter]"); await q.waitForURL("**/dashboard", { timeout: 20000 });
await q.goto(`${BASE}/dashboard/settings`); await q.waitForSelector("[data-testid=settings-hero]");
check("נכנסים לאותו דוכן, גם עם רווחים וסימן קריאה", ((await q.textContent("[data-testid=settings-hero]")) ?? "").includes(NAMES[0]));
await q.goto(`${BASE}/pin`); await q.waitForSelector("[data-testid=password-page]");
check("במסך הסיסמה רואים את שם הכניסה", (await q.inputValue("[data-testid=login-name]")) === NAMES[0]);
await q.fill("input[aria-label='סיסמה']", HE); await q.click("[data-testid=password-save]"); await q.waitForSelector("[data-testid=password-saved]");
const enter = async (pg_, name, password) => post(pg_, "/api/auth/login", { name, password });
check("החליפו סיסמה: החדשה עובדת, גם בעברית, והישנה לא", (await enter(q, NAMES[0], HE)).s === 200 && (await enter(q, NAMES[0], PASS)).s === 400);

/* ── שם תפוס ── */
{ const t = await open("/onboarding"); await t.fill("input[aria-label='שם הדוכן']", "הדברים של-טל"); await t.fill("input[aria-label='סיסמה']", "other-55"); await t.click("[data-testid=ob-save]"); await t.waitForSelector("main [role=alert]");
  check("שם תפוס: הודעה ברורה וקישור לכניסה", ((await t.textContent("main [role=alert]")) ?? "").includes("תפוס") && await t.locator("[data-testid=name-ideas] a").isVisible()); }

/* ── שומרים הגדרות בלי מספר ── */
await q.goto(`${BASE}/dashboard/settings#details`); await q.reload({ waitUntil: "networkidle" });
check("ב'הפרטים שלי' כתוב שהמספר נכנס בפתיחה", await q.locator("[data-testid=no-number]").isVisible());

/* ── החמ"ל לא פותח דוכן בלי מספר ── */
const a = await open("/login"); await verifyPhone(a, ADMIN); await a.waitForTimeout(1500);
const act = () => a.evaluate(async (id) => { const r = await fetch("/api/admin/stores", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ storeId: id, activate: true, paymentAmount: 20 }) }); return r.status; }, st.id);
check("דוכן בלי מספר לא נפתח להזמנות", (await act()) === 409 && !(await stall(NAMES[0]))[0].activated_at);
const reset = await post(a, "/api/admin/pin-reset", { storeId: st.id });
check("שכחו? החמ\"ל נותן סיסמה חדשה, והישנה מתה", reset.s === 200 && (await enter(q, NAMES[0], HE)).s !== 200 && (await enter(q, NAMES[0], reset.d.password)).s === 200);
check("ורק מנהלת יכולה", (await post(q, "/api/admin/pin-reset", { storeId: st.id })).s === 403);

/* ── מישהו זר לא מצרף מספר לדוכן ── */
const x = await open("/login");
check("זר לא יכול להוסיף מספר לדוכן", (await post(x, "/api/auth/sms/verify", { phone: L, code: "123456", attach: { storeId: st.id } })).s === 403);

/* ── פותחים: הורים, מספר, תשלום ── */
await p.goto(`${BASE}/activate`, { waitUntil: "networkidle" });
check("קודם ההורים, ורק אחר כך המספר", (await p.locator("[data-testid=add-number]").count()) === 0);
await p.click("[data-testid=consent-here]"); await p.waitForSelector("[data-testid=add-number]"); await p.waitForTimeout(400); if (SHOTS) await p.screenshot({ path: `${SHOTS}/7-activate.png`, fullPage: true });
check("עוד לא משלמים לפני שיש מספר", (await p.locator("[data-testid=pay-bit]").count()) === 0);
await p.fill("input[aria-label='מספר טלפון']", L); await p.click("button:has-text('לשלוח קוד')"); await p.waitForSelector("input[aria-label='קוד אימות']"); await p.fill("input[aria-label='קוד אימות']", await lastCode(L));
await p.waitForSelector("[data-testid=pay-bit]", { timeout: 20000 });
check("אחרי הקוד: המספר נשמר בדוכן, ומשלמים", (await stall(NAMES[0]))[0].contact_phone === E);
const { rows: [acc] } = await db.query("select user_id from phone_accounts where phone=$1", [E]);
check("והוא מחובר לאותו חשבון, והשם והסיסמה ממשיכים לעבוד", acc?.user_id === st.owner_id && (await enter(x, NAMES[0], reset.d.password)).s === 200);
check("עכשיו החמ\"ל יכול לפתוח", (await act()) === 200);

/* ── אחות שנייה, אותו אבא: דרך הלינק להורה ── */
const s2 = await open("/onboarding"); await signupStall(s2, NAMES[1], "moon-846");
const [sis] = await stall(NAMES[1]);
const link = await s2.evaluate(async (id) => (await (await fetch(`/api/stores/parent-link?storeId=${id}`)).json()).path, sis.id);
const dad = await open(link); await dad.waitForSelector("[data-testid=parent-number]"); if (SHOTS) await dad.screenshot({ path: `${SHOTS}/8-parent.png`, fullPage: true });
check("ההורה לא מסמן 'שילמנו' לפני שיש מספר", (await dad.locator("[data-testid=parent-paid]").count()) === 0);
await db.query("delete from phone_otps where phone=$1", [E]);
await dad.fill("input[aria-label='מספר טלפון']", L); await dad.click("button:has-text('לשלוח קוד')"); await dad.waitForSelector("input[aria-label='קוד אימות']"); await dad.fill("input[aria-label='קוד אימות']", await lastCode(L));
await dad.waitForSelector("[data-testid=parent-number]", { state: "detached", timeout: 20000 });
check("אותו מספר לשתי אחיות: ההזמנות אליו, והחשבונות נשארים נפרדים", (await stall(NAMES[1]))[0].contact_phone === E && (await db.query("select user_id from phone_accounts where phone=$1", [E])).rows[0].user_id === st.owner_id);
check("והאחות נכנסת עם השם והסיסמה שלה", (await enter(await open("/login"), NAMES[1], "moon-846")).s === 200);
check("וההורה לא נכנס בטעות לחשבון", (await dad.evaluate(async () => (await fetch("/api/auth/pin")).status)) === 401);
check("בלי שגיאות בדף", errs.length === 0, errs.join(" | "));
await clean(); await b.close(); await db.end(); await closeHelper();
console.log(`\n${results.filter(Boolean).length}/${results.length} עברו`); process.exit(results.every(Boolean) ? 0 : 1);
