// E2E: "מוכנים, ועוד סגורים" (0090): מי ברשימה, מה כתוב בהודעה, ומה קורה אחרי ששולחים.
import { chromium } from "playwright";
import pg from "pg";
import { verifyPhone } from "./sms-helper.mjs";
const BASE = process.env.E2E_BASE ?? "http://localhost:3777"; const SHOTS = process.env.SHOTS;
let ok = 0, all = 0;
const check = (n, v, d = "") => { all++; if (v === true) ok++; console.log(`${v === true ? "PASS" : "FAIL"}: ${n}${d ? " — " + d : ""}`); };
const db = new pg.Client({ host: "localhost", port: 5433, user: "postgres", database: "duchan" }); await db.connect();
const { rows: [{ owner_id: owner }] } = await db.query("select owner_id from stores where contact_phone='972501234567' order by created_at limit 1");
const ids = [];
const slug = () => Array.from({ length: 5 }, () => "abcdefghjkmnpqrstuvwxyz23456789"[Math.floor(Math.random() * 31)]).join("");
const mk = async (name, phone, products, extra = {}) => {
  const { rows: [s] } = await db.query("insert into stores (owner_id,slug,display_name,contact_phone,activated_at,payment_claimed_at,status) values ($1,$2,$3,$4,$5,$6,'active') returning id,slug", [owner, slug(), name, phone, extra.open ? new Date() : null, extra.claimed ? new Date() : null]);
  ids.push(s.id);
  for (let i = 0; i < products; i++) await db.query("insert into products (store_id,name,price,stock) values ($1,$2,10,3)", [s.id, `מוצר ${i + 1}`]);
  return s;
};
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
try {
  const A = await mk("נודג׳ מוכן", "972521110001", 4);
  await mk("נודג׳ קטן", "972521110001", 1);          // אותו מספר: רק המלא יותר
  const B = await mk("נודג׳ מוצר אחד", "972521110002", 1);
  await mk("נודג׳ שילמו", "972521110003", 5, { claimed: true });
  await mk("נודג׳ יש פתוח", "972521110004", 5); await mk("נודג׳ הפתוח", "972521110004", 5, { open: true });
  await mk("נודג׳ ריק", "972521110005", 0);
  await mk("נודג׳ בלי מספר", "", 3);

  const anon = await fetch(`${BASE}/api/admin/open-nudges`);
  check("מי שלא מנהלת לא רואה את הרשימה", anon.status === 403);
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(`${BASE}/login?next=/admin`); await verifyPhone(p, "0509990000");
  await p.waitForURL((u) => u.pathname.startsWith("/admin") || u.pathname === "/pin", { timeout: 20000 });
  await p.goto(`${BASE}/admin`); await p.waitForSelector("[data-testid=open-nudges]", { timeout: 20000 });
  const api = async () => p.evaluate(async () => (await fetch("/api/admin/open-nudges")).json());
  let d = await api(); const mine = d.rows.filter((r) => r.name.startsWith("נודג׳")).map((r) => r.name);
  check("ברשימה: מוכנים וסגורים בלבד", mine.sort().join() === ["נודג׳ מוכן", "נודג׳ מוצר אחד"].sort().join(), mine.join(" | "));
  check("בלי מספר: נספר בנפרד", d.noPhone >= 1);
  const row = p.locator("[data-testid=open-nudge-row]", { hasText: "נודג׳ מוכן" });
  check("3 מוצרים ומעלה מוצגים קודם", (await row.count()) === 1 && (await p.locator("[data-testid=open-nudge-row]", { hasText: "נודג׳ מוצר אחד" }).count()) === 0);
  const href = await row.locator("[data-testid=open-nudge-send]").getAttribute("href"); const text = decodeURIComponent(href.split("?text=")[1]);
  check("ההודעה: למספר של הדוכן, עם השם, המוצרים והמחיר", href.startsWith("https://wa.me/972521110001?") && text.includes("נודג׳ מוכן") && text.includes("4 מוצרים") && /₪\d+ פעם אחת/.test(text));
  check("ויש איך לבקש שלא לקבל עוד", text.includes("לא רוצים עוד תזכורות?"));
  const parent = text.match(/https?:\/\/\S+\/parent\/\S+/)?.[0] ?? "";
  const pp = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage(); await pp.goto(parent);
  check("הלינק להורים פותח את הדף של הדוכן הזה", ((await pp.textContent("main")) ?? "").includes("נודג׳ מוכן") && ((await pp.textContent("main")) ?? "").includes("סגור כרגע"));
  if (SHOTS) { await p.click("[data-testid=open-nudges-preview] summary"); await p.locator("[data-testid=open-nudges]").scrollIntoViewIfNeeded(); await p.locator("[data-testid=open-nudges]").screenshot({ path: `${SHOTS}/nudges.png` }); }

  await p.context().route("https://wa.me/**", (r) => r.fulfill({ status: 200, body: "ok" }));
  await p.context().route("https://api.whatsapp.com/**", (r) => r.fulfill({ status: 200, body: "ok" }));
  await row.locator("[data-testid=open-nudge-send]").click();
  await p.waitForFunction(() => ![...document.querySelectorAll("[data-testid=open-nudge-row]")].some((r) => r.textContent.includes("נודג׳ מוכן")), null, { timeout: 10000 });
  const { rows: [n] } = await db.query("select * from open_nudges where store_id=$1", [A.id]);
  check("אחרי שליחה: נשמר, והשורה עוברת ל'כבר טופלו'", !!n?.sent_at && n.times === 1 && ((await p.textContent("[data-testid=open-nudges-done]")) ?? "").includes("נודג׳ מוכן"));
  await db.query("update open_nudges set sent_at=now()-interval '8 days' where store_id=$1", [A.id]);
  d = await api(); let r = d.rows.find((x) => x.id === A.id);
  check("אחרי שבוע: אפשר להזכיר, בנוסח של תזכורת", r.state === "again" && decodeURIComponent(r.href).includes("תזכורת קטנה"));
  await db.query("update open_nudges set times=2 where store_id=$1", [A.id]);
  check("אחרי פעמיים: לא מופיע שוב", (await api()).rows.find((x) => x.id === A.id).state === "sent");
  await db.query("update stores set activated_at=now() where id=$1", [A.id]); d = await api();
  check("נפתח אחרי ההודעה: נספר, ויורד מהרשימה", d.openedAfter >= 1 && !d.rows.some((x) => x.id === A.id));

  await p.reload(); await p.waitForSelector("[data-testid=open-nudges]"); await p.click("[data-testid=open-nudges-all]");
  const more = p.locator("[data-testid=open-nudges-more]"); if (await more.count()) await more.click();
  const rb = p.locator("[data-testid=open-nudge-row]", { hasText: "נודג׳ מוצר אחד" });
  await rb.locator("[data-testid=open-nudge-more]").click(); await rb.locator("[data-testid=open-nudge-off]").click();
  await p.waitForFunction(() => ![...document.querySelectorAll("[data-testid=open-nudge-row]")].some((x) => x.textContent.includes("נודג׳ מוצר אחד")), null, { timeout: 10000 });
  check("'לא לשלוח להם' מוריד מהרשימה", (await db.query("select off_at from open_nudges where store_id=$1", [B.id])).rows[0]?.off_at != null);

  // הספירה של מוצרים בחמ"ל לא נעצרת ב-1,000
  await db.query("insert into products (store_id,name,price,stock) select $1,'הרבה '||g,5,1 from generate_series(1,1100) g", [B.id]);
  const ov = await p.evaluate(async () => (await (await fetch("/api/admin/overview")).json()).stores);
  check("חמ\"ל סופר גם מעל 1,000 מוצרים", ov.find((s) => s.id === B.id)?.products === 1101, String(ov.find((s) => s.id === B.id)?.products));
  check("בלי גלילה הצידה ובלי שגיאות", !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) && errs.length === 0, errs.join(" | ").slice(0, 160));
} finally {
  await b.close(); await db.query("delete from stores where id = any($1)", [ids]); await db.end();
}
console.log(`${ok}/${all} עברו`); process.exit(ok === all ? 0 : 1);
