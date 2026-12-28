// תמונות לסרטונים, כמו ביוטיוב: דמות גדולה, 2 שורות, ורמז למה שקורה. node thumbs.mjs <תיקיית יעד> [slug,...]
import { createRequire } from "module"; import { readFileSync, mkdirSync } from "fs";
import { K, P, L, Y, G, B, W, C, R, GR, st, ln, txt, star, heart, coin, tick, no, paper, tag, bubble, person, sun, ring, lemon, glass, jar, sock, phone, berry } from "./kit.mjs";
const { chromium } = createRequire(process.env.PW ?? import.meta.url)("playwright"); const [, , out, only] = process.argv; const F = process.env.FONTS;
const at = (x, y, s, h, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${h}</g>`;
const A = (o) => berry({ t: .3, y: 696, x: 330, k: 10, mouth: .9, al: 60, ar: 150, ...o });
export const THUMBS = {
  "sell-squishies": ["#F7A9BC", "איך מוכרים", "סקוויש?", A({ ar: 60, al: 60 }) + at(330, 560, 1.25, tag("₪15", Y), -6) + at(620, 560, 1.4, star(0, 0, 42, 1)) + at(80, 180, 1.3, star(0, 0, 42, 2, "#fff"))],
  "ask-parents": ["#8FCBA6", "איך מבקשים", "מההורים?", at(590, 760, .92, person(500, L, "#6B4A34", -1, "talk")) + A({ x: 270, k: 9.6, al: 88, ar: 88, look: [1.6, -.6], mouth: .5 }) + at(655, 82, .72, bubble("כן!", 230, C, -1, 104), 4)],
  "product-photos": ["#6E659A", "איך מצלמים", "מוצר?", at(560, 450, 1.1, `<g>${paper(330, 390, `<rect x="-138" y="-168" width="276" height="260" fill="#3E3857"/>${at(-10, 0, .95, sock())}${txt(0, 160, "אוי!", 74, R)}`)}</g>`, 8) + A({ x: 270, k: 9.6, mood: "oops", mouth: .8, al: 100, ar: 80, look: [1.8, -.6] })],
  "lemonade-stand": ["#FFC93C", "דוכן", "לימונדה!", at(110, 130, .95, sun(1, 80)) + A({ x: 300, k: 10, mood: "joy", al: 150, ar: 70 }) + at(590, 545, 1.35, glass(.92), 8)],
  "make-bracelets": ["#B79CDB", "מכינים צמיד", "ומוכרים!", at(120, 170, 1, ring(92, 10, [Y, "#fff", P, B])) + A({ x: 330, k: 10, mood: "joy", al: 150, ar: 150 }) + Array.from({ length: 9 }, (_, i) => { const u = i / 4 - 1; return `<circle cx="${330 + u * 202}" cy="${480 + (1 - u * u) * 68}" r="35" fill="${[P, Y, B, G, "#fff"][i % 5]}" ${st(9)}/>`; }).join("") + at(640, 170, .9, ring(92, 10, [P, G, Y]))],
  "save-money": ["#5FBF8A", "מה עושים", "עם הכסף?", at(560, 500, 1.35, jar(.75, P, "")) + at(560, 200, 1.3, coin(0, 0, 50)) + at(660, 90, 1, coin(0, 0, 44)) + at(470, 90, .9, coin(0, 0, 44)) + A({ x: 265, k: 9.6, al: 60, ar: 130, look: [1.8, -1.2] })],
  "first-customers": ["#FF9E6D", "איך מביאים", "קונים?", at(640, 520, 1.15, phone(0, 0, 1, `<rect x="-108" y="-196" width="216" height="392" rx="16" fill="#DCF8C6"/>${heart(0, -40, 4.4, R)}${txt(0, 92, "רוצה!", 68)}`, 9)) + A({ kind: "cat", x: 270, k: 9.6, ar: 120, look: [1.8, -.6] }) + at(60, 640, 1.3, heart(0, 0, 3.2, "#fff"), -14)],
  "sell-cookies": ["#7CC3E8", "איך מוכרים", "עוגיות?", A({ kind: "cookie", bite: true, x: 330, k: 10, al: 100, ar: 80, look: [-.6, -.6] }) + at(655, 110, 1, bubble("היי!", 210, C, -1, 92), 6)],
};
const draw = ([bg, l1, l2, art]) => { const rays = Array.from({ length: 16 }, (_, i) => `<path d="M330 420 L${330 + Math.cos(i * .3927) * 1500} ${420 + Math.sin(i * .3927) * 1500} L${330 + Math.cos(i * .3927 + .19) * 1500} ${420 + Math.sin(i * .3927 + .19) * 1500} Z" fill="#fff" opacity=".17"/>`).join("");
  const fit = (t, max) => Math.min(max, 520 / (t.length * .56)); const s1 = fit(l1, 118), s2 = fit(l2, 168); const line = (y, t, s, f) => `<text x="985" y="${y}" text-anchor="middle" font-size="${s}" font-weight="900" stroke="${K}" stroke-width="${s * .2}" stroke-linejoin="round" paint-order="stroke" fill="${f}">${t}</text>`;
  return `<rect width="1280" height="720" fill="${bg}"/>${rays}${art}<g transform="rotate(-3 985 360)">${line(310, l1, s1, "#fff")}${line(330 + s2, l2, s2, "#FFE45C")}</g>`; };
const f64 = (f) => readFileSync(f).toString("base64"); mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" }); const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
await p.setContent(`<style>@font-face{font-family:H;font-weight:100 900;src:url(data:font/woff2;base64,${f64(`${F}/heb.woff2`)});unicode-range:U+0590-05FF,U+20AA}@font-face{font-family:H;font-weight:100 900;src:url(data:font/woff2;base64,${f64(`${F}/lat.woff2`)})}*{margin:0}svg{display:block;font-family:H;direction:rtl}</style><svg id="s" width="1280" height="720" viewBox="0 0 1280 720"><text>אa</text></svg>`); await p.evaluate(() => document.fonts.ready);
for (const [k, v] of Object.entries(THUMBS)) if (!only || only.split(",").includes(k)) { await p.evaluate((h) => { document.getElementById("s").innerHTML = h; }, draw(v)); await p.screenshot({ path: `${out}/${k}.jpg`, type: "jpeg", quality: 86 }); }
await b.close();
