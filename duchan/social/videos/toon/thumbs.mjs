// התמונה של כל סרטון: דוכן, שם המדריך על השלט, והשחקן מאחורי הדלפק (מרינה בחרה, 28.12.2026).
// node thumbs.mjs <תיקיית יעד> [slug,...]  → <slug>.jpg לדף (עם אורך וכפתור), <slug>-og.jpg לגוגל ולוואטסאפ
import { createRequire } from "module"; import { readFileSync, mkdirSync, existsSync } from "fs"; import path from "path";
import { heart, tag, paper, sock, glass, jar, coin, ring, phone, bubble, berry, txt, st } from "./kit.mjs"; import { brand, INK, WOOD, DARK, CREAM, WALL, LAV, PALE, MUS } from "./brand.mjs";
const at = (x, y, s, h, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${h}</g>`;
const cookies = `<path d="M-130 -170 H130 L108 150 H-108 Z" fill="#F4F0F7" ${st(12)}/>${[[-46, 96], [46, 96], [0, 20]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="44" fill="#E2B071" ${st(8)}/><circle cx="${x - 12}" cy="${y - 10}" r="6" fill="#5B3A22"/><circle cx="${x + 14}" cy="${y + 8}" r="6" fill="#5B3A22"/>`).join("")}<path d="M0 -170 Q-90 -240 -96 -166 Q-86 -112 0 -170 Q90 -240 96 -166 Q86 -112 0 -170 Z" fill="#E8505B" ${st(10)}/>`;
/** שם על השלט, השחקן, החפץ על הדלפק, הגודל וההזזה שלו */
export const THUMBS = {
  "ask-parents": ["איך מבקשים מההורים?", { al: 88, ar: 120, look: [1.6, -.6], mouth: .5 }, bubble("כן!", 240, "#FFFDF9", -1, 110), .44, -22],
  "first-customers": ["איך מביאים קונים?", { kind: "cat", al: 40, ar: 40, look: [1.4, -.4], tail: -1 }, phone(0, 0, 1, `<rect x="-108" y="-196" width="216" height="392" rx="16" fill="#E9EEDC"/>${heart(0, -30, 5, "#E8505B")}`), .36, 0],
  "sell-cookies": ["איך מוכרים עוגיות?", { kind: "cookie", bite: true, al: 100, ar: 60, look: [-.5, -.6], mouth: .7 }, cookies, .4, 4],
  "lemonade-stand": ["דוכן לימונדה", { al: 140, ar: 70, mood: "joy", mouth: .5 }, glass(.92), .62, 6],
  "make-bracelets": ["מכינים צמיד ומוכרים", { al: 60, ar: 120, mood: "joy", mouth: .4 }, ring(100, 11), .6, -14],
  "save-money": ["מה עושים עם הכסף?", { al: 60, ar: 110, look: [1.8, -1], mouth: .5 }, `${jar(.7, "#F2A7B8", "")}${coin(-30, -230, 44)}`, .46, 14],
  "product-photos": ["איך מצלמים מוצר?", { mood: "oops", al: 100, ar: 60, look: [1.8, -.6], mouth: .6 }, paper(330, 390, `<rect x="-138" y="-168" width="276" height="260" fill="#57506E"/>${at(-10, 0, .95, sock())}${txt(0, 160, "אוי!", 80, "#E8505B")}`), .31, -13],
  "sell-squishies": ["איך מוכרים סקוויש?", { al: 60, ar: 60, mouth: .8, q: .1 }, tag("₪15", "#F2C94C"), .46, 26],
};
const SIZE = { cat: .86, lemon: .93 };
const awning = Array.from({ length: 8 }, (_, i) => { const a = 508 / 8, X = 66 + i * a, h = 108; return `<path d="M${X} 74 H${X + a} V${h} Q${X + a} ${h + a * .42} ${X + a / 2} ${h + a * .42} Q${X} ${h + a * .42} ${X} ${h} Z" fill="${i % 2 ? CREAM : LAV}" stroke="${INK}" stroke-width="2.4"/>`; }).join("");
const rect = (x, y, w, h, f, rx = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}" stroke="${INK}" stroke-width="2.4"/>`;
export function stall([title, who, prop, ps, py], time) {
  const fs = title.length > 17 ? 29 : 33, sw = Math.max(210, title.length * fs * .53 + 50);
  return `<rect width="640" height="360" fill="#FBF8F3"/><g transform="translate(0 -3)"><ellipse cx="320" cy="353" rx="290" ry="8" fill="#EFE6DA"/><rect x="82" y="92" width="476" height="180" fill="${WALL}"/>${rect(66, 66, 20, 284, WOOD)}${rect(554, 66, 20, 284, WOOD)}
  ${brand(berry({ t: .3, x: 235, y: 318, k: 3.05 * (SIZE[who.kind] ?? 1), ...who }), .52)}${brand(at(430, 208 + py, ps, prop, 4), .52)}
  ${rect(46, 262, 548, 20, DARK)}${rect(76, 282, 488, 66, CREAM)}${[0, 1, 2, 3].map((n) => `<rect x="${112 + n * 118}" y="283.2" width="52" height="63.6" fill="${PALE}"/>`).join("")}${awning}${rect(50, 56, 540, 19, DARK)}${rect(320 - sw / 2, 6, sw, 52, CREAM, 10)}<text x="320" y="42.5" text-anchor="middle" font-size="${fs}" font-weight="800" fill="${INK}">${title}</text>
  ${time ? `<path d="M500 282 V294" stroke="${INK}" stroke-width="2"/>${rect(460, 294, 80, 34, CREAM)}<text x="500" y="319" text-anchor="middle" font-size="22" font-weight="700" fill="${INK}" direction="ltr">${time}</text><circle cx="320" cy="315" r="26" fill="${CREAM}" stroke="${INK}" stroke-width="2.4"/><path d="M313 304 L333 315 L313 326 Z" fill="${INK}"/>` : ""}</g>`;
}
if (process.argv[1]?.endsWith("thumbs.mjs")) {
  const { chromium } = createRequire(process.env.PW ?? import.meta.url)("playwright"); const [, , out, only] = process.argv, F = process.env.FONTS; const f64 = (f) => readFileSync(f).toString("base64"); mkdirSync(out, { recursive: true });
  const J = path.resolve(import.meta.dirname, "../../../lib/guide-videos.json"), data = existsSync(J) ? JSON.parse(readFileSync(J)) : {}; const clock = (n) => `${Math.floor(n / 60)}:${String(Math.round(n % 60)).padStart(2, "0")}`;
  const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" }), p = await (await b.newContext({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 2 })).newPage();
  await p.setContent(`<style>@font-face{font-family:H;font-weight:100 900;src:url(data:font/woff2;base64,${f64(`${F}/heb.woff2`)});unicode-range:U+0590-05FF,U+20AA}@font-face{font-family:H;font-weight:100 900;src:url(data:font/woff2;base64,${f64(`${F}/lat.woff2`)})}*{margin:0}svg{display:block;font-family:H;direction:rtl}</style><svg id="s" width="640" height="360" viewBox="0 0 640 360"><text>אa0</text></svg>`); await p.evaluate(() => document.fonts.ready);
  for (const [k, v] of Object.entries(THUMBS)) if (!only || only.split(",").includes(k)) for (const [end, time] of [["", clock(data[k]?.seconds ?? 33)], ["-og", ""]]) { await p.evaluate((h) => { document.getElementById("s").innerHTML = h; }, stall(v, time)); await p.screenshot({ path: `${out}/${k}${end}.jpg`, type: "jpeg", quality: 88 }); }
  await b.close();
}
