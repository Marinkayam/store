// E2E: נרשמים עם מספר וקוד סודי, בלי סמס (0086).
//
// מרינה, 12.2026: "אמרנו שאפשר גם להתחבר עם קוד ולא סמס. השאלה איך מוודאים
// שהפרטים של הבנאדם נשמרים".
import { chromium } from "playwright";
import pg from "pg";
import { lastCode, closeHelper } from "./sms-helper.mjs";

const BASE = process.env.E2E_BASE ?? "http://localhost:3777";
const SHOTS = process.env.SHOTS;
const db = new pg.Pool({ host: "/tmp", port: 5433, user: "postgres", database: "duchan" });
const results = [];
const check = (n, ok, d = "") => { if (typeof ok !== "boolean") throw new Error(n); results.push(ok); console.log(`${ok ? "PASS" : "FAIL"}: ${n}${d ? " — " + d : ""}`); };
const L = "0527430186", E = "972527430186";
const clean = async () => {
  await db.query("delete from stores where contact_phone=$1", [E]); await db.query("delete from phone_otps where phone=$1", [E]);
  await db.query("delete from phone_accounts where phone=$1", [E]); await db.query("delete from auth.users where email like $1", [`${E}@%`]);
  await db.query("delete from login_events where kind in ('pin_signup','signup_taken')");
};
await clean();
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const ctx = () => b.newContext({ viewport: { width: 390, height: 844 } });
const shot = (p, n) => (SHOTS ? p.screenshot({ path: `${SHOTS}/${n}.png` }) : null);
const pins = async (p, v) => { await p.locator("[data-testid=ob-pin] input").first().click(); await p.keyboard.type(v); };

const c = await ctx(); await c.grantPermissions(["clipboard-read", "clipboard-write"]); let p = await c.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.goto(`${BASE}/onboarding`, { waitUntil: "networkidle" });
await shot(p, "1-name");
await p.fill("input[aria-label='שם הדוכן']", "הדברים של טל");
check("השם מופיע על השלט של הדוכן", ((await p.textContent("main svg")) ?? "").includes("הדברים של טל"));
await shot(p, "1b-name"); await p.click("[data-testid=ob-next]");
await p.waitForSelector("[data-testid=ob-card]"); await shot(p, "2-product");
if (process.env.IMG) { await p.setInputFiles("input[type=file]", process.env.IMG); await p.waitForSelector("[data-testid=ob-card] img"); }
await p.fill("input[aria-label='שם המוצר']", "סקוויש מדוזה"); await p.click("[data-testid=ob-price-10]");
check("מחיר בלחיצה ממלא את השדה", (await p.inputValue("input[aria-label='מחיר המוצר']")) === "10");
await shot(p, "2b-product");

/* סוגרים את הלשונית באמצע */
await p.waitForTimeout(500); await p.close(); p = await c.newPage(); p.on("pageerror", (e) => errs.push(e.message));
await p.goto(`${BASE}/onboarding`, { waitUntil: "networkidle" });
check("סגרו את הלשונית וחזרו: הכול שמור, באותו שלב", await p.locator("[data-testid=ob-resumed]").isVisible() && (await p.inputValue("input[aria-label='שם המוצר']")) === "סקוויש מדוזה");
await p.click("[data-testid=ob-next]"); await p.waitForTimeout(300); await shot(p, "3-color"); await p.click("[data-testid=ob-next]");
await p.waitForSelector("[data-testid=ob-save-step]"); await shot(p, "4-save");

/* מה המספר שלי? איפה הוא כתוב */
await p.click("button:has-text('לא יודעים מה המספר?')"); await p.waitForSelector("[data-testid=find-number]"); await shot(p, "5-find");
check("שלושה צעדים, בלי עוד כפתורים", (await p.locator("[data-testid=find-number] li").count()) === 3);
await p.click("[data-testid=find-help-close]"); await p.fill("input[aria-label='מספר טלפון']", L);

await p.check("input[aria-label='ההורים שלי יודעים']"); await p.click("[data-testid=ob-to-pin]"); await p.waitForSelector("[data-testid=ob-pin]");
check("המספר מופיע בגדול לפני השמירה", ((await p.textContent("[data-testid=ob-phone-shown]")) ?? "") === "052-743-0186");
await pins(p, "1234"); await p.click("[data-testid=ob-save]"); await p.waitForSelector("[data-testid=ob-pin] [role=alert]");
check("קוד קל מדי לא מתקבל", (await db.query("select 1 from phone_accounts where phone=$1", [E])).rowCount === 0);
await pins(p, "7302"); await shot(p, "7-pin"); const before = (await db.query("select count(*)::int n from sms_outbox")).rows[0].n;
await p.click("[data-testid=ob-save]"); await p.waitForSelector("[data-testid=ob-done]", { timeout: 40000 }); await p.waitForTimeout(700); await shot(p, "8-done");
await p.click("[data-testid=ob-copy]"); await p.waitForSelector("text=הועתק ✓");
{ const t = await p.evaluate(() => navigator.clipboard.readText()); check("כפתור העתקה: כתובת הכניסה והמספר, בלי הקוד הסודי", t.includes("duchan.app/login") && t.includes(L) && !t.includes("7302")); }
const { rows: [st] } = await db.query("select * from stores where contact_phone=$1", [E]);
check("הדוכן נשמר, עם המוצר, ובלי שום סמס", !!st && (await db.query("select 1 from products where store_id=$1 and name='סקוויש מדוזה' and price=10", [st.id])).rowCount === 1 && (await db.query("select count(*)::int n from sms_outbox")).rows[0].n === before);
check("החשבון מסומן כלא מאומת", (await db.query("select unverified from phone_accounts where phone=$1", [E])).rows[0].unverified === true);
check("הטיוטה נמחקה מהמכשיר", (await p.evaluate(() => localStorage.getItem("duchan-draft-saved"))) === null);

/* נכנסים ממכשיר אחר עם המספר והקוד */
const c2 = await ctx(); const q = await c2.newPage(); await q.goto(BASE);
const li = await q.evaluate(async ([phone, pin]) => (await fetch("/api/auth/pin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phone, pin }) })).json(), [L, "7302"]);
await q.goto(`${BASE}/dashboard/settings`); await q.waitForSelector("[data-testid=settings-hero]", { timeout: 20000 });
check("מטלפון אחר, עם המספר והקוד: אותו דוכן", li.hasStore === true && ((await q.textContent("[data-testid=settings-hero]")) ?? "").includes("הדברים של טל"));

/* מישהו אחר מנסה להירשם על אותו מספר */
const c3 = await ctx(); const r = await c3.newPage(); await r.goto(`${BASE}/onboarding`, { waitUntil: "networkidle" });
await r.fill("input[aria-label='שם הדוכן']", "מתחזה"); await r.click("[data-testid=ob-next]"); await r.click("[data-testid=ob-skip-product]"); await r.click("[data-testid=ob-next]");
await r.fill("input[aria-label='מספר טלפון']", L); await r.check("input[aria-label='ההורים שלי יודעים']"); await r.click("[data-testid=ob-to-pin]"); await r.waitForSelector("[data-testid=ob-pin]"); await pins(r, "8461"); await r.click("[data-testid=ob-save]");
await r.waitForSelector("[data-testid=ob-exists]", { timeout: 15000 }); await shot(r, "9-exists");
check("מספר שכבר רשום לא נדרס, ולא נפתח דוכן נוסף", (await db.query("select count(*)::int n from stores where contact_phone=$1", [E])).rows[0].n === 1);

/* לפני שפותחים: מאמתים */
await p.goto(`${BASE}/activate`, { waitUntil: "networkidle" }); await p.waitForSelector("[data-testid=step-verify]"); await shot(p, "10-activate");
await p.click("[data-testid=verify-number]"); await p.waitForSelector("[data-testid=fixed-phone]");
check("באימות רואים את המספר ואי אפשר להחליף אותו", (await p.locator("input[aria-label='מספר טלפון']").count()) === 0);
await p.click("button:has-text('לשלוח לי קוד')"); await p.waitForSelector("input[aria-label='קוד אימות']"); await p.fill("input[aria-label='קוד אימות']", await lastCode(L));
await p.waitForSelector("[data-testid=step-verify]", { state: "detached", timeout: 20000 });
check("אחרי הקוד: המספר מאומת והצעד נעלם", (await db.query("select unverified from phone_accounts where phone=$1", [E])).rows[0].unverified !== true);
check("והקוד הסודי נשאר למי שאימתו מאותו טלפון", (await db.query("select 1 from account_pins where user_id=$1", [st.owner_id])).rowCount === 1);

/* מספר של מישהו אחר: הבעלים האמיתיים נכנסים בסמס, והקוד של המתחזה מת */
await db.query("update phone_accounts set unverified=true where phone=$1", [E]); await db.query("delete from phone_otps where phone=$1", [E]);
const own = await c3.newPage(); await own.goto(BASE);
const post = (pg_, u, body) => pg_.evaluate(async ([u, body]) => (await fetch(u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).status, [u, body]);
await post(own, "/api/auth/sms/start", { phone: L }); check("בעל המספר נכנס בסמס", (await post(own, "/api/auth/sms/verify", { phone: L, code: await lastCode(L) })) === 200);
check("והקוד הסודי הישן לא עובד יותר", (await post(q, "/api/auth/pin/login", { phone: L, pin: "7302" })) !== 200);
check("בלי שגיאות בדף", errs.length === 0, errs.join(" | "));
await clean(); await b.close(); await db.end(); await closeHelper();
console.log(`\n${results.filter(Boolean).length}/${results.length} עברו`); process.exit(results.every(Boolean) ? 0 : 1);
