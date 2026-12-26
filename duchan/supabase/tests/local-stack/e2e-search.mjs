// E2E: חיפוש דוכנים לפי שם (0084), ומונה הכניסות לאתר (0083).
//   1. דוכן שלא הדליק לא נמצא, גם אם מחפשים את השם המדויק שלו.
//   2. מדליקים רק אחרי סימון שההורים יודעים. ואז מוצאים, ונכנסים לדוכן.
//   3. בתוצאות אין טלפון, עיר או כתובת, והדף noindex. דוכן סגור או מושהה לא נמצא.
//   4. כניסה מגוגל נספרת פעם אחת ללשונית, ומי שהתחילו לבנות נזקפים לגוגל. החמ"ל מראה את זה.
import { chromium } from "playwright";
import pg from "pg";
import { verifyPhone } from "./sms-helper.mjs";
const BASE = process.env.E2E_BASE ?? "http://localhost:3777", SHOTS = process.env.SHOTS;
const db = new pg.Pool({ host: "/tmp", port: 5433, user: "postgres", database: "duchan" });
let pass = 0, total = 0;
const check = (n, ok, d = "") => { total++; if (ok) pass++; console.log(`${ok ? "PASS" : "FAIL"}: ${n}${d ? " | " + d : ""}`); };
const { rows: [me] } = await db.query("select pa.phone, s.* from phone_accounts pa join stores s on s.owner_id=pa.user_id where pa.phone not in (select phone from admin_phones) and s.status='active' and s.activated_at is not null and (select count(*) from stores x where x.owner_id=pa.user_id)=1 and exists (select 1 from products p where p.store_id=s.id and p.deleted_at is null and p.is_visible is not false) order by s.created_at limit 1");
const NAME = "זברה מתוקה בדיקה";
await db.query("update stores set display_name=$2, searchable=null where id=$1", [me.id, NAME]);
const find = async (q) => (await fetch(`${BASE}/find?q=${encodeURIComponent(q)}`)).text();
const has = (h) => h.includes('data-testid="find-result"') && h.includes(NAME);

let h = await find(NAME);
check("דוכן שלא הדליק: לא נמצא", !has(h) && h.includes("לא מצאנו דוכן כזה"));
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
await p.goto(`${BASE}/login`); await verifyPhone(p, "0" + me.phone.slice(3)); await p.waitForURL(/dashboard/, { timeout: 20000 });
await p.evaluate(() => { localStorage.setItem("duchan-updates-quiet", String(Date.now() + 9e8)); localStorage.setItem("duchan-cookies-ok", "1"); });
const noParents = await p.evaluate(async (id) => (await fetch("/api/stores/searchable", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ storeId: id, on: true }) })).status, me.id);
check("בלי סימון ההורים: השרת מסרב", noParents === 400);
await p.goto(`${BASE}/dashboard/settings#share`);
await p.waitForSelector("[data-testid=searchable-switch]", { timeout: 20000 });
await p.click("[data-testid=searchable-switch]");
check("כפתור ההדלקה נעול עד שמסמנים", await p.locator("[data-testid=searchable-on]").isDisabled());
if (SHOTS) await p.locator("[data-testid=searchable]").screenshot({ path: `${SHOTS}/switch.png` });
await p.check("[data-testid=searchable-parents]"); await p.click("[data-testid=searchable-on]");
await p.waitForFunction(() => document.querySelector("[data-testid=searchable-switch]")?.getAttribute("aria-checked") === "true", null, { timeout: 15000 }).catch(() => {});
check("נדלק ונשמר", (await db.query("select searchable from stores where id=$1", [me.id])).rows[0].searchable === true);

for (const q of [NAME, "זברה", "מתוקה זברה", "בדיקה"]) check(`מוצאים לפי "${q}"`, has(await find(q)));
h = await find("זברה");
check("אות אחת: לא מחזיר רשימה", !has(await find("ז")));
check("תווים מיוחדים: לא מחזיר הכול", !(await find("%%%")).includes("find-result") && !(await find("___")).includes("find-result"));
check("אין טלפון בתוצאות", !h.includes(me.phone) && !h.includes("0" + me.phone.slice(3)) && !h.includes(me.id));
check("דף התוצאות noindex", /<meta name="robots" content="noindex/.test(h));
const g = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
await g.goto(BASE); await g.evaluate(() => localStorage.setItem("duchan-cookies-ok", "1"));
await g.fill("[data-testid=home-find] [data-testid=find-input]", "זברה"); await g.click("[data-testid=home-find] [data-testid=find-go]");
await g.waitForSelector("[data-testid=find-result]", { timeout: 15000 });
if (SHOTS) await g.screenshot({ path: `${SHOTS}/results.png` });
await g.click("[data-testid=find-result]"); await g.waitForURL(new RegExp(me.slug), { timeout: 15000 });
check("מדף הבית → תוצאות → הדוכן", g.url().includes(me.slug));
await g.waitForSelector("[data-testid=stall-find]", { timeout: 15000 });
check("בתחתית הדוכן יש 'חיפוש דוכנים'", (await g.locator("[data-testid=stall-find]").getAttribute("href")) === "/find");
await db.query("update stores set status='hidden' where id=$1", [me.id]).catch(async () => db.query("update stores set status='paused' where id=$1", [me.id]).catch(() => {}));
check("דוכן מושהה: לא נמצא", !has(await find("זברה")));
await db.query("update stores set status='active', activated_at=null where id=$1", [me.id]);
check("דוכן שעוד לא נפתח: לא נמצא", !has(await find("זברה")));
await db.query("update stores set activated_at=$2 where id=$1", [me.id, me.activated_at]);
await p.click("[data-testid=searchable-switch]"); await p.waitForTimeout(1500);
check("מכבים, ולא נמצא יותר", !has(await find("זברה")));

// ── מונה הכניסות ──
await db.query("delete from site_stats");
const v = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
await v.goto(`${BASE}/guides/set-a-price?beacon`, { referer: "https://www.google.com/" }); await v.waitForTimeout(1200);
await v.reload(); await v.waitForTimeout(800);
await v.goto(`${BASE}/what?beacon`); await v.waitForTimeout(1000);
await v.goto(`${BASE}/onboarding?beacon`); await v.waitForTimeout(1200);
const { rows } = await db.query("select page, source, kind, n from site_stats order by 1,3");
const n = (pg_, k) => rows.find((r) => r.page === pg_ && r.kind === k && r.source === "google")?.n ?? 0;
check("כניסה מגוגל למדריך נספרת פעם אחת", n("/guides/set-a-price", "land") === 1 && n("/guides/set-a-price", "visit") === 1, JSON.stringify(rows));
check("הדף השני: ביקור, לא כניסה חדשה", n("/what", "visit") === 1 && n("/what", "land") === 0);
check("והתחילו לבנות דוכן: נזקף לגוגל", n("/onboarding", "build") === 1);
const bad = await fetch(`${BASE}/api/visit`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ page: "/s/abcde", src: "google" }) });
check("נתיב שלא ברשימה לא נספר", bad.status === 400);
check("בלי הרשאת מנהלת אין נתונים", (await fetch(`${BASE}/api/admin/site-stats?days=7`)).status === 403);
const a = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
await a.goto(`${BASE}/login`); await verifyPhone(a, "0509990000"); await a.waitForTimeout(1500); await a.goto(`${BASE}/admin`);
await a.waitForSelector("[data-testid=site-total]", { timeout: 25000 });
const txt = await a.locator("[data-testid=admin-site-stats]").innerText();
check('בחמ"ל: כניסה אחת מגוגל, ואחד התחיל לבנות', txt.includes("כניסה אחת") && txt.includes("גוגל") && /לבנות דוכן: 1/.test(txt), txt.replace(/\s+/g, " ").slice(0, 120));
if (SHOTS) await a.locator("[data-testid=admin-site-stats]").screenshot({ path: `${SHOTS}/admin.png` });

await db.query("update stores set display_name=$2, searchable=$3, status=$4, activated_at=$5 where id=$1", [me.id, me.display_name, me.searchable, me.status, me.activated_at]);
await db.query("delete from site_stats");
await b.close(); await db.end();
console.log(`\n${pass}/${total} עברו`);
process.exit(pass === total ? 0 : 1);
