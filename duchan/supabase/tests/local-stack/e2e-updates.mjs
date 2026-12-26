// E2E: "חדש בדוכן" — חלון שמספר מה השתנה (lib/updates.ts).
//   1. דוכן ותיק רואה כרטיס לכל שינוי: מה, למה, איך. אפשר להתקדם, לדלג ולסגור.
//   2. כל שינוי פעם אחת, גם במכשיר אחר של אותו חשבון.
//   3. דוכן שנפתח אחרי השינוי לא רואה אותו.
//   4. הכל נשאר ב"הדוכן שלי" ← "מה חדש בדוכן".
import { chromium } from "playwright";
import pg from "pg";
import fs from "fs";
import { verifyPhone } from "./sms-helper.mjs";
const BASE = process.env.E2E_BASE ?? "http://localhost:3777", SHOTS = process.env.SHOTS;
const db = new pg.Pool({ host: "/tmp", port: 5433, user: "postgres", database: "duchan" });
let pass = 0, total = 0;
const check = (n, ok, d = "") => { total++; if (ok) pass++; console.log(`${ok ? "PASS" : "FAIL"}: ${n}${d ? " | " + d : ""}`); };
// הפריטים עצמם מהקוד, כדי שעדכון חדש לא ישבור את הבדיקה
const ITEMS = [...fs.readFileSync(new URL("../../../lib/updates.ts", import.meta.url), "utf8").matchAll(/id: "([a-z-]+)", at:[^\n]*\n[\s\S]*?href: "([^"]+)"/g)].map((m) => ({ id: m[1], href: m[2] }));
const POP = "[data-testid=updates-popup]";
const { rows: people } = await db.query("select pa.phone, s.id, s.created_at from phone_accounts pa join stores s on s.owner_id=pa.user_id where pa.phone not in (select phone from admin_phones) and (select count(*) from stores x where x.owner_id=pa.user_id)=1 order by s.created_at limit 2");
const [me, other] = people;
await db.query("update stores set created_at='2026-01-01' where id=$1", [me.id]);
await fetch("http://localhost:8000/__shim/reset-meta");
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const login = async (phone) => {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const p = await c.newPage();
  await p.goto(`${BASE}/login`);
  await verifyPhone(p, "0" + phone.slice(3));
  await p.waitForURL(/dashboard/, { timeout: 20000 });
  await p.evaluate(() => { localStorage.removeItem("duchan-updates-quiet"); localStorage.setItem("duchan-cookies-ok", "1"); });
  await p.goto(`${BASE}/dashboard`);
  return p;
};
const popup = (p, ms = 12000) => p.waitForSelector(POP, { timeout: ms }).then(() => true, () => false);

let p = await login(me.phone);
check("דוכן ותיק: קופץ 'חדש בדוכן'", await popup(p));
const seen = [];
for (let i = 0; i < 8; i++) {
  const id = await p.getAttribute(POP, "data-card");
  const t = (await p.textContent(POP)) ?? "";
  seen.push(id);
  check(`כרטיס ${id}: מה, למה ואיך, בלי אימוג'י`, t.includes("למה?") && t.includes("איך?") && !/\p{Extended_Pictographic}/u.test(t));
  const fits = await p.locator(POP + " > div").evaluate((e) => e.scrollHeight <= e.clientHeight + 1 && e.scrollWidth <= e.clientWidth + 1);
  check(`כרטיס ${id}: נכנס במסך בלי גלילה`, fits);
  if (SHOTS) { await p.waitForTimeout(1100); await p.screenshot({ path: `${SHOTS}/u${i + 1}-${id}.png` }); }
  const last = ((await p.textContent("[data-testid=updates-next]")) ?? "") === "הבנתי";
  await p.click("[data-testid=updates-next]");
  if (last) break;
}
check("לכל היותר 4 כרטיסים, החדש ראשון", seen.join() === ITEMS.slice(0, 4).map((u) => u.id).join(), seen.join(","));
check("'הבנתי' סוגר", (await p.locator(POP).count()) === 0);
await p.waitForTimeout(800);
await p.reload();
check("לא קופץ שוב", !(await popup(p, 3500)));
await p.context().close();

p = await login(me.phone);
check("גם לא במכשיר אחר של אותו חשבון", !(await popup(p, 3500)));
await p.goto(`${BASE}/dashboard?news=1`);
check("?news=1 מראה שוב, לתצוגה מקדימה", await popup(p));
await p.click("[data-testid=updates-skip]");
await p.waitForTimeout(300);
check("'דילוג' סוגר הכל", (await p.locator(POP).count()) === 0);
await p.goto(`${BASE}/dashboard?news=1`);
await popup(p);
await p.click("[data-testid=updates-go]");
check("'להראות לי איפה' לוקח למסך של השינוי", await p.waitForURL((u) => u.href.endsWith(ITEMS[0].href), { timeout: 15000 }).then(() => true, () => false), ITEMS[0].href);
if (ITEMS[0].id.startsWith("search")) check("ושם רואים את 'שימצאו אותנו בחיפוש'", await p.waitForSelector("[data-testid=searchable]", { timeout: 15000 }).then(() => true, () => false));
await p.goto(`${BASE}/dashboard/settings`);
await p.click("[data-testid=settings-news-link]");
await p.waitForSelector("[data-testid=news-page]");
check("'מה חדש בדוכן': כל השינויים", (await p.locator("[data-testid=news-page] li").count()) === ITEMS.length, String(ITEMS.length));
if (SHOTS) { await p.waitForTimeout(900); await p.screenshot({ path: `${SHOTS}/u9-page.png` }); }
await p.context().close();

if (other) {
  await db.query("update stores set created_at=now() + interval '1 day' where id=$1", [other.id]);
  p = await login(other.phone);
  check("דוכן שנפתח אחרי השינויים: בלי חלון", !(await popup(p, 3500)));
  await db.query("update stores set created_at=$2 where id=$1", [other.id, other.created_at]);
}
await db.query("update stores set created_at=$2 where id=$1", [me.id, me.created_at]);
await b.close(); await db.end();
console.log(`\n${pass}/${total} עברו`);
process.exit(pass === total ? 0 : 1);
