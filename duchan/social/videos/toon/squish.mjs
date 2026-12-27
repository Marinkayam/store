// "איך מוכרים סקוויש?" מפי הסקוויש. הזמנים לפי הקריינות (audio/v.mp3).
import { K, P, L, Y, G, B, W, C, R, GR, cl, mix, io, back, ln, st, pop, txt, star, heart, coin, tick, berry, hand, phone, label } from "./kit.mjs";
export const O = 0.9, DUR = 33.2, music = "mfun";
const F = 1380; // הרצפה
const SC = [[0, "#FCE4EA"], [3.62, "#DDEEF7"], [7.0, "#FFF1C9"], [10.4, "#E6F2E9"], [15.3, "#EFE8F5"], [18.85, "#FFE3D3"], [22.85, "#DDEEF7"], [26.1, "#FFF1C9"], [28.25, "#FCE4EA"]];
export const sfx = [["pop", -0.42], ["pop", .9], ["whoosh", 3.5], ["pop", 3.9], ["whoosh", 4.75], ["pop", 5.95], ["whoosh", 6.9], ["pop", 7.86], ["pop", 8.8], ["whoosh", 10.3], ["whoosh", 12.2], ["pop", 12.9], ["whoosh", 15.2], ["pop", 15.7], ["pop", 17.75], ["whoosh", 18.75], ["whoosh", 19.4], ["ding", 20.86], ["whoosh", 22.75], ["pop", 24.9], ["pop", 25.55], ["whoosh", 26.0], ["pop", 26.3], ["whoosh", 28.15], ["pop", 28.6], ["pop", 29.4]];
const jump = (t, a, h = 170, d = .55) => { const p = (t - a) / d; return p > 0 && p < 1 ? Math.sin(p * Math.PI) * h : 0; };
const land = (t, a, amp = .28) => { const u = t - a; return u > 0 && u < .8 ? amp * Math.exp(-u * 6) * Math.cos(u * 22) : 0; };

export function draw(T, voice) {
  const t = T - O, m = voice(T); let s = "";
  /* רקע: עיגול שנפתח מהתות */
  let i = 0; while (i < SC.length - 1 && t >= SC[i + 1][0]) i++;
  s += `<rect width="1080" height="1920" fill="${SC[i][1]}"/>`;
  const nx = SC[i + 1]; const into = i > 0 ? cl((t - SC[i][0]) / .5) : 1;
  if (into < 1) s = `<rect width="1080" height="1920" fill="${SC[i - 1][1]}"/><circle cx="540" cy="1150" r="${io(into) * 1500}" fill="${SC[i][1]}"/>`;
  // נקודות עדינות שזזות לאט
  for (let a = 0; a < 26; a++) { const x = (a * 211 + T * 14) % 1160 - 40, y = 120 + ((a * 397) % 1700); s += `<circle cx="${x}" cy="${y}" r="${7 + (a % 3) * 4}" fill="#fff" opacity=".6"/>`; }
  s += `<path d="M0 ${F} H1080 V1920 H0 Z" fill="#fff" opacity=".55"/><path d="M0 ${F} H1080" ${ln(9)}/>`;
  const shade = (x, w, o = .13) => `<ellipse cx="${x}" cy="${F + 6}" rx="${w}" ry="20" fill="${K}" opacity="${o}"/>`;
  const b = { x: 540, y: F, k: 10.5, t: T, mouth: m, al: 28 + Math.sin(T * 5) * 5, ar: 28 - Math.sin(T * 5) * 5, q: Math.sin(T * 5) * .018 };
  /* מקום, גובה וגודל של התות בכל סצנה: עובר ביניהם בהחלקה, בלי קפיצות */
  const POS = [[540, 0, 10.5], [540, 0, 10.5], [430, 0, 8.6], [290, 0, 8.2], [540, 0, 10.5], [330, 0, 9.2], [540, 95, 7.6], [540, 254, 6], [540, 0, 9]];
  { const now = POS[i], was = POS[Math.max(0, i - 1)], p = i ? io((t - SC[i][0]) / .42) : 1; b.x = mix(was[0], now[0], p); b.y = F - mix(was[1], now[1], p) - (i && p < 1 ? Math.sin(p * Math.PI) * 60 : 0); b.k = mix(was[2], now[2], p); }
  let front = "", over = "";

  if (i === 0) {
    const fall = cl((t + .9) / .48); b.y = mix(-200, F, fall * fall); b.q += land(t, -.42, .42); b.y -= jump(t, 2.9, 130); b.q += land(t, 3.45); b.hop = jump(t, 2.9, 1);
    if (fall < 1) b.al = b.ar = 150;
    if (t > .05 && t < 1.5) b.ar = 145 + Math.sin(T * 16) * 22;
    if (t > 1.65 && t < 2.75) { b.al = b.ar = 60 + Math.sin(T * 9) * 8; b.look = [0, -.8]; }
    if (t > 2.85) { b.al = b.ar = 160; b.mood = "joy"; }
    s += pop(t, .75, 3.5, 540, 400, txt(0, 0, "איך מוכרים", 118) + txt(0, 132, "סקוויש?", 150, R), Math.sin(T * 2) * 1.5);
    s += pop(t, 1.0, 3.5, 190, 860, star(0, 0, 46, T)) + pop(t, 1.15, 3.5, 890, 800, star(0, 0, 58, T, P)) + pop(t, 1.3, 3.5, 860, 1090, star(0, 0, 34, T, B));
  }
  if (i === 1) {
    s += label(t, 3.8, 6.95, 1, "בודקים");
    const press = io((t - 4.75) / .5) * (1 - cl((t - 5.86) / .09)), hy = mix(-120, F - 455, io((t - 4.35) / .45)) + press * 205, lift = io((t - 5.88) / .5);
    b.q += press * .52; if (t > 5.9) { const u = t - 5.9; b.q += .5 * Math.exp(-u * 4.2) * Math.cos(u * 19); b.y -= jump(t, 6.3, 120, .45); b.mood = "joy"; b.al = b.ar = 140; }
    if (press > .3) { b.mood = "oops"; b.al = b.ar = 92; }
    if (t > 4 && t < 4.7) b.look = [0, -2];
    front += hand(540, mix(hy, -300, lift), 1.15);
    if (t > 5.95) for (const [x, y, c, d] of [[210, 930, Y, 0], [860, 900, P, .1], [170, 1180, B, .15], [905, 1160, G, .05]]) s += pop(t, 5.98 + d, 6.95, x, y, star(0, 0, 52, T, c));
  }
  if (i === 2) {
    s += label(t, 7.1, 10.35, 2, "מצלמים");
    s += pop(t, 7.1, 10.35, 235, 850, `<path d="M120 -80 L560 520 H40 Z" fill="${Y}" opacity=".35"/><rect x="-150" y="-190" width="300" height="380" fill="#CFEAF6" ${st(11)}/><circle cx="-60" cy="-90" r="52" fill="${Y}" ${st(8)}/><path d="M0 -190 V190 M-150 0 H150" ${ln(11)}/>`);
    const px = mix(1300, 850, back((t - 7.2) / .45)); 
    if (t > 7.3 && t < 8.75) { b.al = 60; b.ar = 160; b.rot = -5; b.look = [1.4, -.4]; } if (t > 9.3) { b.mood = "joy"; b.al = b.ar = 68; b.rot = Math.sin(T * 7) * 5; }
    front += t < 8.75 ? phone(px, 1090, .92, `<circle cx="0" cy="0" r="58" fill="${B}" ${st(9)}/><circle r="26" fill="${K}"/><circle cx="-60" cy="-150" r="13" fill="${R}"/>`, -6) : "";
    front += pop(t, 8.75, 10.35, 835, 960, `<rect x="-165" y="-200" width="330" height="400" fill="#fff" ${st(10)}/><rect x="-138" y="-172" width="276" height="270" fill="#FCE4EA"/>${berry({ x: 0, y: 92, k: 5.2, t: 0.1, al: 60, ar: 160, rot: -5 })}${heart(0, 146, 1.9, R)}`, 7 + Math.sin(T * 3) * 2);
    const fl = (t - 7.84) / .4; if (fl > 0 && fl < 1) over += `<rect width="1080" height="1920" fill="#fff" opacity="${1 - fl}"/>`;
  }
  if (i === 3) {
    s += label(t, 10.6, 15.25, 3, "כותבים את האמת");
    const tb = io((t - 12.2) / .4), tf = io((t - 13.95) / .4); b.turn = Math.cos((tb - tf) * Math.PI); b.stain = true; 
    if (t > 14.1) { b.mood = "oops"; b.al = b.ar = 78 + Math.sin(T * 8) * 6; b.rot = Math.sin(T * 5) * 4; if (m > .2) b.mood = "happy"; }
    if (t > 11 && t < 12.2) b.look = [2, 0];
    const wr = cl((t - 12.75) / .9), full = "יש כתם קטן מאחור", shown = full.slice(0, Math.round(wr * full.length));
    s += pop(t, 10.7, 15.25, 800, 1000, `<rect x="-185" y="-240" width="370" height="480" fill="${C}" ${st(10)}/>${txt(0, -150, "סקוויש תות", 54)}<path d="M130 -95 H-130" ${ln(8, "#CFC7BB")}/>${txt(0, -10, shown.slice(0, 7), 56, R, 700)}${txt(0, 66, shown.slice(7), 56, R, 700)}`, 3);
    const pw = t > 12.7 && t < 13.7; front += pop(t, 11.0, 15.25, pw ? mix(930, 690, (wr * 2) % 1) : 1010, pw ? (wr < .45 ? 985 : 1065) : 1335, `<g transform="rotate(-38)"><path d="M0 0 L-20 -44 V-210 H20 V-44 Z" fill="${Y}" ${st(8)}/><path d="M-20 -210 H20 V-246 H-20 Z" fill="${P}" ${st(8)}/></g>`);
    const ring = cl((t - 12.75) / .35) * (1 - cl((t - 13.8) / .15)); if (ring > 0) front += `<circle cx="${b.x + 40}" cy="${F - 238}" r="${82 * back(ring)}" ${ln(12, R)} stroke-dasharray="26 22" stroke-dashoffset="${-T * 60}"/>`;
  }
  if (i === 4) {
    s += label(t, 15.4, 18.8, 4, "קובעים מחיר");
    const half = t > 17.75; b.y -= jump(t, 17.8, 110, .45); b.q += land(t, 15.98, .16) + land(t, 18.25, .2);
    if (t > 16.35 && t < 17.4) { b.look = [-1.8, 1]; b.al = 70; } b.al = Math.max(b.al, 34); if (half) { b.mood = "joy"; b.al = b.ar = 150; }
    const sw = Math.sin(T * 4) * 7, ty = mix(-1300, 0, io((t - 15.5) / .42));
    front += `<g transform="translate(${b.x} ${b.y - 285 + ty}) rotate(${sw})"><g transform="translate(0 135)"><path d="M-150 -66 H120 L176 0 L120 66 H-150 Z" fill="${half ? Y : C}" ${st(10)}/><circle cx="128" cy="0" r="12" fill="${K}"/>${half ? `<g transform="scale(${back((t - 17.75) / .35)})">${txt(-22, 34, "₪15", 100)}</g>` : txt(-22, 34, "₪30", 92)}${t > 17.45 && !half ? `<path d="M-120 34 L${mix(-120, 80, cl((t - 17.45) / .25))} -34" ${ln(12, R)}/>` : ""}</g></g>`;
    if (half) s += pop(t, 17.85, 18.8, 215, 900, coin(0, 0, 70)) + pop(t, 17.95, 18.8, 870, 860, coin(0, 0, 56)) + pop(t, 18.05, 18.8, 850, 1130, star(0, 0, 46, T));
  }
  if (i === 5) {
    s += label(t, 18.95, 22.8, 5, "שולחים לחברים");
    const D = t > 20.86;
    if (t > 19.2 && t < 19.8) b.ar = mix(30, 150, io((t - 19.2) / .25)); if (!D && t > 19.6) b.look = [2, -1.5];
    if (D) { b.mood = "joy"; b.al = b.ar = 160; b.y -= jump(t, 20.95, 190, .5) + jump(t, 21.6, 190, .5) + jump(t, 22.2, 130, .45); b.q += land(t, 21.45, .2) + land(t, 22.1, .2); }
    const pl = cl((t - 19.4) / 1.1); if (pl > 0 && pl < 1) { const x = mix(450, 800, io(pl)), y = 1020 - Math.sin(pl * Math.PI) * 330; front += `<path d="M450 1020 Q640 420 ${x} ${y}" ${ln(7)} stroke-dasharray="4 26" opacity=".5"/><g transform="translate(${x} ${y}) rotate(${mix(-35, 40, pl)})"><path d="M-62 -34 L70 0 L-62 34 L-34 0 Z" fill="#fff" ${st(9)}/><path d="M-34 0 H70" ${ln(7)}/></g>`; }
    const sh = D && t < 21.6 ? Math.sin(t * 60) * 7 : 0;
    front += pop(t, 19.05, 22.8, 805, 1090, phone(0, 0, 1, D ? `<rect x="-108" y="-196" width="216" height="392" rx="16" fill="#DCF8C6"/><g transform="scale(${back((t - 20.86) / .35)})">${heart(0, -40, 4.4, R)}${txt(0, 88, "רוצה!", 66)}</g>` : `<circle cx="0" cy="-40" r="62" fill="${P}" ${st(8)}/><circle cx="-20" cy="-48" r="7" fill="${K}"/><circle cx="20" cy="-48" r="7" fill="${K}"/><path d="M-20 -20 q20 18 40 0" ${ln(7)}/>${txt(0, 90, "חברים", 52)}`, sh));
    if (D) front += pop(t, 20.86, 22.8, 830, 760, `<path d="M-52 34 Q-52 -50 0 -58 Q52 -50 52 34 Z" fill="${Y}" ${st(9)}/><path d="M-68 34 H68" ${ln(11)}/><circle cy="52" r="14" fill="${K}"/>`, Math.sin(t * 22) * 16 * Math.exp(-(t - 20.86) * 1.3));
  }
  if (i === 6) {
    s += label(t, 22.95, 26.05, 6, "מוסרים עם הורה");
    const paid = t > 25.5; b.legs = false; b.al = b.ar = 150; if (paid) { b.mood = "joy"; b.q += Math.sin(T * 14) * .04; }
    const p1 = back((t - 23) / .5);
    const person = (x, h, body, hair, dir) => `<g transform="translate(${x} ${F}) scale(${p1})"><path d="M-80 0 V${-h + 120} Q-80 ${-h + 40} 0 ${-h + 40} Q80 ${-h + 40} 80 ${-h + 120} V0 Z" fill="${body}" ${st(10)}/><circle cy="${-h - 30}" r="82" fill="#F0C39B" ${st(10)}/><path d="M-84 ${-h - 36} Q-88 ${-h - 130} 0 ${-h - 128} Q88 ${-h - 130} 84 ${-h - 36} Q40 ${-h - 92} -84 ${-h - 36} Z" fill="${hair}" ${st(9)}/><circle cx="${-26 + dir * 10}" cy="${-h - 26}" r="8" fill="${K}"/><circle cx="${26 + dir * 10}" cy="${-h - 26}" r="8" fill="${K}"/><path d="M${-22 + dir * 10} ${-h + 6} q22 20 44 0" ${ln(7)}/></g>`;
    s += person(115, 500, L, "#6B4A34", 1) + person(262, 290, G, "#6B4A34", 1) + person(915, 330, P, "#D9A24A", -1);
    front += `<g transform="translate(540 ${F - 6}) scale(${Math.max(.001, back((t - 23.05) / .4))})"><path d="M-170 -250 H170 L146 0 H-146 Z" fill="${Y}" ${st(11)}/><path d="M-90 -250 Q-90 -110 -30 -110" ${ln(0)}/>${heart(0, -110, 4, C)}</g>`;
    const cp = cl((t - 24.75) / .7); if (cp > 0 && cp < 1) front += coin(mix(850, 330, io(cp)), 1010 - Math.sin(cp * Math.PI) * 240, 58);
    front += pop(t, 25.5, 26.05, 540, 740, tick(0, 0, 92));
  }
  if (i === 7) {
    b.mood = m > .2 ? "happy" : "joy"; b.ar = 150 + Math.sin(T * 15) * 20; b.al = 60; b.y -= jump(t, 26.9, 60, .4) + jump(t, 27.4, 60, .4);
    s += pop(t, 26.05, 28.3, 540, 1000, `<path d="M-380 380 V-120 L0 -420 L380 -120 V380 Z" fill="${C}" ${st(12)}/><path d="M-440 -90 L0 -440 L440 -90" ${ln(30, R)}/><path d="M-440 -90 L0 -440 L440 -90" ${ln(0)}/><rect x="-250" y="130" width="500" height="26" fill="${W}" ${st(9)}/><rect x="-235" y="-20" width="44" height="150" fill="${B}" ${st(8)}/><rect x="-190" y="10" width="38" height="120" fill="${Y}" ${st(8)}/><circle cx="205" cy="82" r="46" fill="${P}" ${st(8)}/>`);
    for (let a = 0; a < 7; a++) { const u = ((T * .55 + a * .29) % 1); s += `<g opacity="${1 - u}">${heart(230 + a * 105, 1050 - u * 480, 1.6 + (a % 3) * .7, [P, R, L][a % 3])}</g>`; }
  }
  if (i === 8) {
    b.y -= jump(t, 28.35, 150, .5) + jump(t, 29.75, 150, .5) + jump(t, 30.7, 150, .5); b.q += land(t, 28.85, .2) + land(t, 30.25, .2) + land(t, 31.2, .2); b.al = b.ar = t > 29.6 ? 160 : 100; if (t > 29.7) b.mood = "joy";
    s += pop(t, 28.45, 99, 540, 500, txt(0, 0, "ומה אתם", 128) + txt(0, 140, "תמכרו?", 172, R), Math.sin(T * 2) * 1.4);
    s += pop(t, 29.4, 99, 540, 1580, `<rect x="-290" y="-78" width="580" height="156" fill="${K}"/><text y="30" text-anchor="middle" font-size="92" font-weight="800" fill="#fff" direction="ltr">duchan.app</text>`);
    if (t > 29.6) for (let a = 0; a < 80; a++) { const r1 = (Math.sin(a * 91.7) + 1) / 2, r2 = (Math.sin(a * 37.3 + 1) + 1) / 2, u = t - 29.6 - ((a * 7) % 10) / 14; if (u > 0) { const y = -50 + u * (560 + r2 * 420); if (y < 1960) over += `<rect x="${r1 * 1080 + Math.sin(u * 3 + a) * 50}" y="${y}" width="22" height="34" fill="${[L, Y, P, G, B, R][a % 6]}" transform="rotate(${u * 260 + a * 40} ${r1 * 1080} ${y})"/>`; } }
  }
  const lift = cl((F - b.y) / 500); s += shade(b.x, 150 * (b.k / 9) * (1 - lift * .5), i === 7 ? 0 : .14);
  return s + berry(b) + front + over;
}
