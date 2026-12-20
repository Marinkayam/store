// E2E: מילת הקוד של דוכן ("ינשוף תות 7") — להגיע לדוכן מטיקטוק בלי לינק לחיץ.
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
check("מילת קוד: חיה, אוכל ומספר", /^[\u05d0-\u05ea]+ [\u05d0-\u05ea]+ \d{1,2}$/.test(code ?? ""), code);
check("ואותה מילה בפעם הבאה", (await get()) === code);
const [animal, food, n] = code.split(" ");

/* ── 2 ── */
const enc = encodeURIComponent;
check("/find?q=<המילה> מגיע לדוכן", reachesStore(await go(`/find?q=${enc(code)}`)));
check("סדר הפוך מגיע לדוכן", reachesStore(await go(`/find?q=${enc(`${food} ${animal} ${n}`)}`)));
check("בלי רווחים מגיע לדוכן", reachesStore(await go(`/find?q=${enc(`${animal}${food}${n}`)}`)));
const unfinal = (s) => s.replace(/ך/g, "כ").replace(/ם/g, "מ").replace(/ן/g, "נ").replace(/ף/g, "פ").replace(/ץ/g, "צ");
check("בלי אותיות סופיות מגיע לדוכן", reachesStore(await go(`/find?q=${enc(unfinal(code))}`)));
check("duchan.app/<מילה-מילה-מספר> מגיע לדוכן", reachesStore(await go(`/${enc(`${animal}-${food}-${n}`)}`)));

/* ── 3 ── */
check("לינק שהודבק בשדה מגיע לדוכן", reachesStore(await go(`/find?q=${enc(`https://duchan.app/${store.slug}`)}`)));
const miss = await fetch(`${BASE}/find?q=${enc(`${animal} ${food} ${n === "99" ? 98 : Number(n) + 1}`)}`);
const missHtml = await miss.text();
check("מילה שלא קיימת: 'לא מצאנו דוכן כזה'", miss.status === 200 && missHtml.includes("לא מצאנו דוכן כזה"));

/* ── 4 ── */
const guest = await browser.newContext({ viewport: { width: 390, height: 844 } });
await guest.addInitScript(() => { try { localStorage.setItem("duchan-cookies-ok", "1"); } catch {} });
const g = await guest.newPage();
await g.goto(BASE);
check("בדף הבית: 'ראיתם דוכן בטיקטוק?'", ((await g.textContent("[data-testid=home-find]")) ?? "").includes("ראיתם דוכן בטיקטוק"));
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
const txt = (await p.textContent("[data-testid=store-code-text]")) ?? "";
check("וטקסט מוכן: 'נכנסים ל-... וכותבים: <המילה>'", txt.includes("וכותבים") && txt.includes(code), txt);
await p.click("[data-testid=store-code-renew]");
await p.waitForFunction((old) => (document.querySelector("[data-testid=store-code-word]")?.textContent ?? "").trim() !== old, code, { timeout: 10000 });
const code2 = ((await p.textContent("[data-testid=store-code-word]")) ?? "").trim();
check("החלפה: מילה חדשה", !!code2 && code2 !== code, code2);
check("והמילה החדשה מגיעה לדוכן", reachesStore(await go(`/find?q=${enc(code2)}`)));
check("והישנה כבר לא", !reachesStore(await go(`/find?q=${enc(code)}`)));
const { rows } = await db.query("select count(*)::int n from store_codes where store_id=$1", [store.id]);
check("שורה אחת לדוכן", rows[0].n === 1);

await browser.close();
await db.end();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} עברו`);
process.exit(failed.length ? 1 : 0);
