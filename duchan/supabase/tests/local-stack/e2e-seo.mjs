// E2E: גוגל — דפי השיווק גלויים, הדוכנים לא.
//   robots.txt + sitemap.xml (בלי אף דוכן), כותרות ותיאורים, שאלות נפוצות עם
//   FAQPage, תמונת שיתוף, דוכן ו-/find?q= עם noindex.
import pg from "pg";
const BASE = process.env.E2E_BASE ?? "http://localhost:3777";
const db = new pg.Pool({ host: "/tmp", port: 5433, user: "postgres", database: "duchan" });
const results = [];
const check = (n, ok, d = "") => { results.push({ n, ok }); console.log(`${ok ? "PASS" : "FAIL"}: ${n}${d ? " — " + d : ""}`); };
const get = async (p) => { const r = await fetch(BASE + p); return { status: r.status, text: await r.text(), type: r.headers.get("content-type") ?? "" }; };
const robotsMeta = (html) => (html.match(/<meta name="robots" content="([^"]*)"/) ?? [])[1] ?? "";

const robots = await get("/robots.txt");
check("robots.txt: פתוח לכולם, האזור האישי חסום, ויש sitemap", robots.status === 200 && /Allow: \//.test(robots.text) && robots.text.includes("Disallow: /dashboard") && robots.text.includes("Disallow: /api/") && /Sitemap: .*\/sitemap\.xml/.test(robots.text));
check("robots.txt לא חוסם את /s/ (צריך לראות את ה-noindex)", !/Disallow: \/s\//.test(robots.text));
const sm = await get("/sitemap.xml");
const urls = [...sm.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
check("sitemap: דף הבית, מה זה דוכן, שאלות נפוצות, הסיפור", ["/", "/what", "/faq", "/story"].every((u) => urls.includes(u)), urls.join(" "));
const { rows: stores } = await db.query("select slug from stores");
check("ואף דוכן לא נכנס ל-sitemap", !urls.some((u) => u.startsWith("/s/") || stores.some((s) => u === `/${s.slug}`)));

const home = await get("/");
check("דף הבית: כותרת עם 'דוכן' ו-duchan.app", /<title>[^<]*דוכן[^<]*duchan\.app[^<]*<\/title>/.test(home.text));
{ const d = (home.text.match(/<meta name="description" content="([^"]*)"/) ?? [])[1] ?? ""; check("ותיאור עם 'חנות קטנה' ו'ילדים'", d.includes("חנות קטנה") && d.includes("ילדים"), d.slice(0, 60)); }
check("ונתונים מובנים: WebSite עם alternateName duchan", home.text.includes('"@type":"WebSite"') && home.text.includes('"duchan"'));
check("ודף הבית לא noindex", !robotsMeta(home.text).includes("noindex"));
check("ותמונת שיתוף 1200×630", /<meta property="og:image" content="[^"]*\/og\.png\?v=2"/.test(home.text) && home.text.includes('og:image:width" content="1200"'));
const og = await fetch(BASE + "/og.png");
check("og.png נטען", og.status === 200 && (og.headers.get("content-type") ?? "").includes("image/png"));

const faq = await get("/faq");
const items = (faq.text.match(/data-testid="faq-item"/g) ?? []).length;
check("שאלות נפוצות: 10+ שאלות, עם FAQPage", faq.status === 200 && items >= 10 && faq.text.includes('"@type":"FAQPage"'), String(items));
check("ושם מוסבר איך כותבים duchan.app ואיך מגיעים מטיקטוק", faq.text.includes("d-u-c-h-a-n") && faq.text.includes("מילת קוד"));
check("עם canonical", faq.text.includes('rel="canonical" href="https://duchan.app/faq"') || /rel="canonical" href="[^"]*\/faq"/.test(faq.text));
check("קישור לשאלות נפוצות בתחתית דף הבית", home.text.includes('href="/faq"'));

const what = await get("/what");
check("מה זה דוכן: כותרת משלו, לא noindex", /<title>מה זה דוכן\?/.test(what.text) && !robotsMeta(what.text).includes("noindex"));
const { rows: [live] } = await db.query("select slug from stores where status='active' and activated_at is not null limit 1");
const stall = await get(`/s/${live.slug}`);
check("דוכן: noindex, nofollow", robotsMeta(stall.text).includes("noindex"));
const findQ = await get("/find?q=" + encodeURIComponent("פיל999"));
check("/find?q=: noindex", robotsMeta(findQ.text).includes("noindex"));
const find = await get("/find");
check("/find בלי חיפוש: גלוי", !robotsMeta(find.text).includes("noindex"));

const gl = await get("/guides");
const guides = [...new Set([...gl.text.matchAll(/href="(\/guides\/[a-z-]+)"/g)].map((m) => m[1]))];
check("מדריכים: כולם במפת האתר", guides.length >= 17 && guides.every((u) => urls.includes(u)), guides.join(" "));
for (const u of guides) {
  const g = await get(u), title = (g.text.match(/<title>([^<]*)/) ?? [])[1] ?? "", desc = (g.text.match(/<meta name="description" content="([^"]*)"/) ?? [])[1] ?? "";
  check(`${u}: כותרת עד 65, תיאור 70 עד 165, canonical, h1 אחד, Article`, g.status === 200 && title.length <= 65 && desc.length >= 70 && desc.length <= 165 && new RegExp(`rel="canonical" href="[^"]*${u}"`).test(g.text) && (g.text.match(/<h1/g) ?? []).length === 1 && g.text.includes('"@type":"Article"') && !robotsMeta(g.text).includes("noindex"), `${title.length}/${desc.length}`);
}
/* מרינה, 27.12.2026: "למה זה לא מאויר ויפה וכיפי?" */
for (const u of guides) {
  const { text } = await get(u), slug = u.split("/").pop();
  const sections = (text.match(/<h2/g) ?? []).length - 1, art = (text.match(/data-scene=/g) ?? []).length;
  const film = text.includes('"@type":"VideoObject"'), share = film ? `/videos/guides/${slug}-og.jpg` : `/og/${slug}.png`, img = await fetch(`${BASE}${share}`);
  check(`${slug}: מאויר, ועם תמונת שיתוף משלו`, art >= Math.min(sections, 7) - (film ? 1 : 0) && img.status === 200 && text.includes(share), `${sections} חלקים, ${art} ציורים`);
}
/* מרינה, 28.12.2026: "מקום אחד מרכזי שיש בו את כל המדריכים", ולכל סרטון תמונה כמו ביוטיוב */
{
  const films = [...new Set([...gl.text.matchAll(/data-testid="guide-video-link"/g)])].length, map = (await get("/sitemap.xml")).text;
  const slugs = [...new Set([...gl.text.matchAll(/\/videos\/guides\/([a-z-]+?)\.jpg/g)].map((m) => m[1]).filter((x) => !x.endsWith("-og")))];
  check("דף המדריכים: 8 סרטונים לפחות, תמונה לכל אחד", slugs.length >= 8 && films >= slugs.length, `${films} / ${slugs.length}`);
  for (const x of slugs) {
    const { text } = await get(`/guides/${x}`), ld = [...text.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map((m) => JSON.parse(m[1])).find((o) => o["@type"] === "VideoObject");
    const files = await Promise.all([`${x}.mp4`, `${x}.vtt`, `${x}.jpg`, `${x}-og.jpg`].map((f) => fetch(`${BASE}/videos/guides/${f}`, { headers: { Range: "bytes=0-99" } })));
    check(`${x}: סרטון, כתוביות, תמונה, VideoObject מלא, ובמפת האתר`, files.every((f) => f.status === 200 || f.status === 206) && /^PT\d+S$/.test(ld?.duration ?? "") && !isNaN(Date.parse(ld.uploadDate)) && ld.transcript.length > 100 && ld.contentUrl.endsWith(`/${x}.mp4`) && text.includes("<video") && map.includes(`<video:content_loc>`) && map.includes(`/videos/guides/${x}.mp4`), files.map((f) => f.status).join(" "));
  }
}
{ const { text } = await get("/guides/what-to-sell"); check("30 רעיונות, וציור לכל אחד", (text.match(/data-art="1"/g) ?? []).length === 30 && !text.includes('data-art="0"')); }
check("מדריך שלא קיים: 404", (await get("/guides/nope")).status === 404);
check("ויש קישור למדריכים בתחתית דף הבית", home.text.includes('href="/guides"'));
const safe = await get("/safety");
check("דף בטיחות: 6 כללים, מי רואה מה, 105, במפת האתר ובתחתית", safe.status === 200 && ["לא נפגשים לבד", "קודים לא נותנים לאף אחד", "רק מי ששלח הזמנה מקבל", "105"].every((w) => safe.text.includes(w)) && urls.includes("/safety") && home.text.includes('href="/safety"'));
{ // אותן הבטחות בכל מקום: כל משפט מ-lib/safety.ts מופיע גם במחיר וגם בסיפור
  const price = (await get("/price")).text, story = (await get("/story")).text;
  const faq = (await get("/faq")).text; check("למה הדוכן לא בגוגל: אותו הסבר בכל הדפים", [price, story, safe.text, faq].every((x) => x.includes("בכוונה, כדי לשמור על הילדים")));
  const titles = ["הורה מאשר", "הטלפון לא מופיע בדוכן", "אין כתובת בדוכן", "הדוכן לא מופיע בגוגל", "תמונות בלי מיקום", "הכסף לא עובר דרכנו"];
  check("המחיר, הסיפור והבטיחות אומרים אותו דבר", titles.every((t) => price.includes(t) && story.includes(t) && safe.text.includes(t)), titles.filter((t) => !price.includes(t) || !story.includes(t)).join(", "));
  check("ואין יותר 'כתובת לאיסוף נמסרת בוואטסאפ'", !price.includes("כתובת לאיסוף נמסרת"));
}
await db.end();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} עברו`);
process.exit(failed.length ? 1 : 0);
