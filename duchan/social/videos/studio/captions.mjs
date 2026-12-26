// תוויות קצרות על הסרטון (PNG שקוף, 1080x260). מריצים מ-supabase/tests/local-stack:
//   node ../../../social/videos/studio/captions.mjs <פלט> <קובץ פונט Heebo משתנה woff2>
import { createRequire } from "module"; import fs from "fs";
const { chromium } = createRequire(process.cwd() + "/")("playwright");
const [, , out, font, film = "what-is"] = process.argv; fs.mkdirSync(out, { recursive: true });
const CAPS = {
  "what-is": { a: "חנות קטנה, רק שלכם", b: "פותחים מהטלפון", c: "מעלים מה שרוצים למכור", d: "שולחים לינק לחברים", e: "דינג! מישהו הזמין", f: "כל הרווח שלכם" },
  explain: { a: "יש לכם סקוויש?", k: "עוגיות? חלה?", l: "תמכרו ותרוויחו!", b: "חנות קטנה משלכם", c: "מצלמים", d: "שם ומחיר, וזהו", e: "הדוכן נפתח!", f: "שולחים לינק לחברים", g: "דינג! הזמנה", h: "אורזים ומוסרים", i: "כל הרווח שלכם" },
}[film];
const css = `@font-face{font-family:H;font-weight:100 900;src:url(data:font/woff2;base64,${fs.readFileSync(font).toString("base64")})}html,body{margin:0;background:transparent}body{height:260px;display:grid;place-items:center;direction:rtl}span{font:600 66px H;color:#2b2730;background:#fffdf9;padding:20px 40px 24px;border-radius:10px;transform:rotate(-1.2deg);box-shadow:0 10px 26px rgba(60,40,20,.22);white-space:nowrap}`;
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const p = await b.newPage({ viewport: { width: 1080, height: 260 } });
for (const [k, t] of Object.entries(CAPS)) {
  await p.setContent(`<style>${css}</style><span>${t}</span>`); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(150);
  await p.screenshot({ path: `${out}/${k}.png`, omitBackground: true });
}
await b.close();
