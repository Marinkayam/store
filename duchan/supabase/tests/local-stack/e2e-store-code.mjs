// E2E: מילת הקוד של דוכן ("פיל274") — להגיע לדוכן מטיקטוק בלי לינק לחיץ.
//
//   1. /api/store-code: רק לצוות של הדוכן; אותה מילה בכל פעם
//   2. /find?q= ו-duchan.app/<מילים>: סדר, רווחים, מקפים ואותיות סופיות לא משנים
//   3. לינק שהודבק בשדה מגיע לדוכן; מילה לא קיימת → "לא מצאנו"
//   4. בדף הבית: "ראיתם דוכן בטיקטוק?" עם שדה
//   5. במסך הטיקטוק: המילה, טקסט להעתקה, והחלפה (הישנה מפסיקה לעבוד)
import { chromium } from "playwright";
import pg from "pg";
import { verifyPhone } from "./sms-helper.mjs";

const BASE = process.env.E2E_BASE ?? "http://localhost:3777";
const db = new pg.Pool({ host: "/tmp", port: 5433, user: "postgres", database: "duchan" });
const results = [];
const check = (n, ok, d = "") => {
  if (typeof ok !== "boolean") throw new Error(`check("${n}") לא קיבל בוליאני`);
  results.push({ n, ok });
  console.log(`${ok ? "PASS" : "FAIL"}: ${n}${d ? " — " + d : ""}`);
};
const { rows: [store] } = await db.query("select * from stores where contact_phone='972501234567' and activated_at is not null order by created_at limit 1");
await db.query("delete from store_codes where store_id=$1", [store.id]);
const go = async (path) => {
  const r = await fetch(`${BASE}${path}`, { redirect: "manual" });
  return { status: r.status, loc: r.headers.get("location") ?? "" };
};
const reachesStore = (r) => [307, 308].includes(r.status) && (r.loc.endsWith(`/${store.slug}`) || r.loc.endsWith(`/s/${store.slug}`));

const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
await ctx.addInitScript(() => { try { localStorage.setItem("duchan-cookies-ok", "1"); localStorage.setItem("kupa-quiet", "1"); } catch {} });
const p = await ctx.newPage();

/* ── 1 ── */
const anon = await fetch(`${BASE}/api/store-code?storeId=${store.id}`);
check("בלי כניסה: 401", anon.status === 401, String(anon.status));
await p.goto(`${BASE}/login`);
await verifyPhone(p, "0501234567");
await p.waitForURL("**/dashboard", { timeout: 20000 });
const get = async () => (await (await p.request.get(`${BASE}/api/store-code?storeId=${store.id}`)).json()).code;
const code = await get();
check("מילת קוד: מילה קצרה וספרה אחת, בלי רווח", /^[\u05d0-\u05ea]{2,4}[1-9]$/.test(code ?? ""), code);
check("ואותה מילה בפעם הבאה", (await get()) === code);
const [, word, n] = code.match(/^(\D+)(\d+)$/);

/* ── 2 ── */
const enc = encodeURIComponent;
check("/find?q=<המילה> מגיע לדוכן", reachesStore(await go(`/find?q=${enc(code)}`)));
check("מספר לפני המילה מגיע לדוכן", reachesStore(await go(`/find?q=${enc(`${n} ${word}`)}`)));
const typo = word.replace(/ת/g, "ט").replace(/כ/g, "ק");
check("טעות כתיב (ת/ט, כ/ק) מגיעה לדוכן", reachesStore(await go(`/find?q=${enc(`${typo} ${n}`)}`)));
check("עם רווח מגיע לדוכן", reachesStore(await go(`/find?q=${enc(`${word} ${n}`)}`)));
const unfinal = (s) => s.replace(/ך/g, "כ").replace(/ם/g, "מ").replace(/ן/g, "נ").replace(/ף/g, "פ").replace(/ץ/g, "צ");
check("בלי אותיות סופיות מגיע לדוכן", reachesStore(await go(`/find?q=${enc(unfinal(code))}`)));
check("duchan.app/<מילה-מילה-מספר> מגיע לדוכן", reachesStore(await go(`/${enc(`${word}-${n}`)}`)));

/* ── 3 ── */
check("לינק שהודבק בשדה מגיע לדוכן", reachesStore(await go(`/find?q=${enc(`https://duchan.app/${store.slug}`)}`)));
const miss = await fetch(`${BASE}/find?q=${enc(`${word} 99`)}`);
const missHtml = await miss.text();
check("מילה שלא קיימת: 'לא מצאנו דוכן כזה'", miss.status === 200 && missHtml.includes("לא מצאנו דוכן כזה"));
const findHtml = await (await fetch(`${BASE}/find`)).text();
check("בדף החיפוש: למה יש לדוכן מילה, ואיך מקבלים אחת באפליקציה", findHtml.includes("למה יש לדוכן מילה?") && findHtml.includes("איפה המילה שלי?") && findHtml.includes("לטיקטוק ולאינסטגרם"));

/* ── 4 ── */
const guest = await browser.newContext({ viewport: { width: 390, height: 844 } });
await guest.addInitScript(() => { try { localStorage.setItem("duchan-cookies-ok", "1"); } catch {} });
const g = await guest.newPage();
await g.goto(BASE);
check("בדף הבית: 'מחפשים דוכן?'", ((await g.getAttribute("[data-testid=home-find] input", "placeholder")) ?? "").includes("מילת קוד"));
await g.fill("[data-testid=home-find] [data-testid=find-input]", code);
await g.click("[data-testid=home-find] [data-testid=find-go]");
await g.waitForURL((u) => u.pathname.endsWith(store.slug), { timeout: 15000 });
check("ומהשדה בדף הבית מגיעים לדוכן", g.url().includes(store.slug), g.url());
const hasX = await g.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
await g.goto(BASE);
check("בלי גלילה הצידה בדף הבית", !(await g.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) && !hasX);

/* ── 5 ── */
await p.goto(`${BASE}/dashboard/tiktok`);
await p.waitForSelector("[data-testid=store-code-word]", { timeout: 15000 });
check("במסך הטיקטוק: מילת הקוד", ((await p.textContent("[data-testid=store-code-word]")) ?? "").trim() === code);
const cardText = ((await p.textContent("[data-testid=store-code]")) ?? "").replace(/\s+/g, " ");
check("במסך הטיקטוק מעט טקסט: בלי רשימת צעדים ובלי רשימת טקסטים", (await p.locator("[data-testid=store-code-how], [data-testid=code-captions]").count()) === 0 && cardText.length < 220, String(cardText.length));
check("סרטון 'מה זו מילת הקוד?' במסך הטיקטוק", (await p.locator("[data-testid=video-code-play]").count()) === 1);
const desc = (await p.getAttribute("[data-testid=store-code-copy]", "data-copy")) ?? "";
const pin = (await p.getAttribute("[data-testid=code-pin-copy]", "data-copy")) ?? "";
check("להעתיק לתיאור הסרטון: עם השורה של הדפדפן והמילה", desc.includes("בשורה של הדפדפן") && desc.includes(code), desc);
check("להעתיק לתגובה נעוצה: עם המילה", pin.includes(code), pin);
check("כתוב שהמילה קבועה", ((await p.textContent("[data-testid=code-fixed]")) ?? "").includes("קבועה"));
const vid = await fetch(`${BASE}/video/what-is-code.mp4`, { method: "HEAD" });
check("קובץ הסרטון נגיש", vid.status === 200);
await p.click("[data-testid=store-code-renew]");
await p.waitForFunction((old) => (document.querySelector("[data-testid=store-code-word]")?.textContent ?? "").trim() !== old, code, { timeout: 10000 });
const code2 = ((await p.textContent("[data-testid=store-code-word]")) ?? "").trim();
check("החלפה: מילה חדשה", !!code2 && code2 !== code, code2);
check("והמילה החדשה מגיעה לדוכן", reachesStore(await go(`/find?q=${enc(code2)}`)));
check("והישנה כבר לא", !reachesStore(await go(`/find?q=${enc(code)}`)));
// קוד בפורמט הישן ("סוסון אגס 74") מוחלף אוטומטית
await db.query("update store_codes set code='סוסון אגס 74', key='סוסונאגס74-x' where store_id=$1", [store.id]);
const fresh = await get();
check("קוד ישן מוחלף למילה קלה", /^[\u05d0-\u05ea]+[1-9]\d?$/.test(fresh ?? ""), fresh);
// קוד עם רווח ("פיל 274") מוצג צמוד, אותו דוכן
await db.query("update store_codes set code=$2 where store_id=$1", [store.id, fresh.replace(/(\d+)$/, " $1")]);
check("קוד עם רווח מוצג צמוד", (await get()) === fresh);
const { rows } = await db.query("select count(*)::int n from store_codes where store_id=$1", [store.id]);
check("שורה אחת לדוכן", rows[0].n === 1);

await browser.close();
await db.end();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} עברו`);
process.exit(failed.length ? 1 : 0);
