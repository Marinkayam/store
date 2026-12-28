// ערכת האנימציה של המדריכים: התות וכל מה שמסביבו, בסגנון הציורים של duchan.app/guides.
// הכל מחושב לפי t, אז כל פריים יוצא זהה בכל ריצה.
export const K = "#3B3A36", P = "#F2A7B8", L = "#B39BD0", Y = "#F2C94C", G = "#B8DCC4", B = "#A8D8EA", W = "#B07D52", C = "#FFFDF9", R = "#E8505B", GR = "#7DB35A";
export const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const mix = (a, b, p) => a + (b - a) * p;
export const io = (p) => { p = cl(p); return p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; };
export const back = (p) => { p = cl(p); const c = 1.7; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); };
export const ln = (w = 9, c = K) => `fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
export const st = (w = 9) => `stroke="${K}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
/** נכנס בקפיצה ב-a, יוצא ב-z */
export const pop = (t, a, z = 1e9, x = 0, y = 0, body = "", rot = 0) => {
  if (t < a || t > z) return ""; const s = back((t - a) / .42) * (1 - io((t - z + .25) / .25));
  return s <= 0.001 ? "" : `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">${body}</g>`; };
export const txt = (x, y, t, size = 60, fill = K, w = 900) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" font-weight="${w}" fill="${fill}">${t}</text>`;
export const star = (x, y, r, t, c = Y) => { const k = r * (.75 + .25 * Math.sin(t * 5 + x)); return `<path transform="translate(${x} ${y}) scale(${k / 10})" d="M0 -10 L3 -3 L10 0 L3 3 L0 10 L-3 3 L-10 0 L-3 -3 Z" fill="${c}" ${st(1.8)}/>`; };
export const heart = (x, y, k, c = P) => `<path transform="translate(${x} ${y}) scale(${k})" d="M0 14 C-20 -1 -16 -20 -5 -18 Q0 -17 0 -11 Q0 -17 5 -18 C16 -20 20 -1 0 14 Z" fill="${c}" ${st(2.4)}/>`;
export const coin = (x, y, r = 46) => `<g transform="translate(${x} ${y})"><circle r="${r}" fill="${Y}" ${st(8)}/>${txt(0, r * .4, "₪", r * 1.15)}</g>`;
export const tick = (x, y, r = 50) => `<g transform="translate(${x} ${y})"><circle r="${r}" fill="${GR}" ${st(8)}/><path d="M${-r * .42} 0 L${-r * .1} ${r * .34} L${r * .46} ${-r * .34}" ${ln(r * .24, "#fff")}/></g>`;

/**
 * התות. x,y = הרגליים. q = מעיכה (0 רגיל, 0.5 שטוח). turn = 1 פנים, 1- גב.
 * mouth 0..1 מגיע מהקול עצמו. al/ar = זווית הידיים (0 למטה, 90 הצידה, 170 למעלה).
 */
export function berry({ x, y, k = 8, q = 0, rot = 0, t = 0, mouth = 0, look = [0, 0], al = 25, ar = 25, turn = 1, mood = "happy", stain = false, legs = true, hop = 0 }) {
  const sx = 1 + q * .75, sy = 1 - q, face = turn > 0, tx = Math.max(.06, Math.abs(turn));
  const bl = (t * .37 + .2) % 1 > .955 || (t * .23) % 1 > .97 ? .12 : 1;
  const arm = (side, a) => { const r = (a * Math.PI) / 180, len = 15, hx = side * Math.sin(r) * len, hy = Math.cos(r) * len; const mx = side * Math.sin(r - .5) * len * .55, my = Math.cos(r - .5) * len * .55;
    return `<g transform="translate(${side * 22} 3)"><path d="M0 0 Q${mx + side * 2} ${my} ${hx} ${hy}" ${ln(3)}/><circle cx="${hx}" cy="${hy}" r="3" fill="${R}" ${st(1.6)}/></g>`; };
  const eye = (ex) => mood === "joy" ? `<path d="M${ex - 3.4} 1 q3.4 -5 6.8 0" ${ln(2)}/>` : `<g transform="translate(${ex + look[0]} ${0 + look[1]}) scale(1 ${bl})"><ellipse rx="3.1" ry="3.9" fill="${K}"/><circle cx="1" cy="-1.4" r="1.1" fill="#fff"/></g>`;
  const mo = mouth > .12 ? `<ellipse cx="${look[0]}" cy="9" rx="${3.4 + mouth * .8}" ry="${1 + mouth * 3.6}" fill="#7E2230" ${st(1.5)}/>${mouth > .45 ? `<ellipse cx="${look[0]}" cy="${10 + mouth * 1.8}" rx="2.2" ry="${mouth * 1.3}" fill="${P}"/>` : ""}` : mood === "oops" ? `<path d="M-4 10 q2 -3 4 0 q2 3 4 0" ${ln(2)}/>` : `<path d="M${-5 + look[0]} 7 q5 5 10 0" ${ln(2)}/>`;
  const leg = (s) => `<path d="M${s * 7} ${26} V${36 - hop * 5}" ${ln(3)}/><ellipse cx="${s * 8.4}" cy="${37 - hop * 5}" rx="4.6" ry="2.7" fill="${K}"/>`;
  const seeds = [[-15, -4], [15, -4], [0, 19], [-10, 13], [10, 13]].map(([a, b]) => `<ellipse cx="${a}" cy="${b}" rx="1.3" ry="1.8" fill="#FFE6A6"/>`).join("");
  return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${k})"><g transform="translate(0 -38)">${legs ? leg(-1) + leg(1) : ""}</g>
  <g transform="translate(0 ${legs ? -8 : 0}) scale(${sx * tx} ${sy}) translate(0 -30)">${arm(-1, al)}${arm(1, ar)}
  <path d="M0 30 C-26 18 -30 -12 -14 -18 Q-6 -21 0 -15 Q6 -21 14 -18 C30 -12 26 18 0 30 Z" fill="${R}" ${st(2.2)}/><path d="M-19 -6 Q-20 6 -12 15" ${ln(2.4, "#F58A90")}/>
  <path d="M-15 -19 q7 -12 15 -3 q8 -9 15 3 q-7 6 -15 2 q-8 4 -15 -2 z" fill="${GR}" ${st(2.2)}/>${seeds}
  ${face ? `<circle cx="-13" cy="6" r="3" fill="#F9A3A8"/><circle cx="13" cy="6" r="3" fill="#F9A3A8"/>${eye(-7)}${eye(7)}${mo}` : ""}${!face && stain ? `<path d="M2 2 q7 -4 9 2 q3 6 -3 7 q-8 2 -9 -3 q-1 -4 3 -6z" fill="#8C5A3C"/>` : ""}</g></g>`;
}
export const hand = (x, y, k = 1, rot = 0, skin = "#F0C39B") => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${k})"><path d="M-60 -420 V-90 Q-64 -40 -36 -34 Q-34 0 0 0 Q34 0 36 -34 Q64 -40 60 -90 V-420 Z" fill="${skin}" ${st(9)}/><path d="M-22 -70 V-40 M22 -70 V-40" ${ln(7)}/><path d="M-76 -420 H76 V-300 H-76 Z" fill="${L}" ${st(9)}/></g>`;
export const phone = (x, y, k, inner = "", rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${k})"><rect x="-130" y="-230" width="260" height="460" rx="40" fill="${K}"/><rect x="-108" y="-196" width="216" height="392" rx="16" fill="${C}"/>${inner}</g>`;
export const label = (t, a, z, n, text) => pop(t, a, z, 540, 400, `<rect x="${-(text.length * 21 + 90)}" y="-68" width="${text.length * 42 + 180}" height="136" fill="${C}" ${st(9)}/><g transform="translate(${text.length * 21 + 76} 0)"><circle r="62" fill="${Y}" ${st(9)}/>${txt(0, 28, n, 80)}</g>${txt(-22, 27, text, 78)}`, Math.sin(t * 2) * 1.2);

/* ── אביזרים לכל הסרטונים ── */
export const no = (x, y, r = 60) => `<g transform="translate(${x} ${y})"><circle r="${r}" fill="${R}" ${st(9)}/><path d="M${-r * .36} ${-r * .36} L${r * .36} ${r * .36} M${r * .36} ${-r * .36} L${-r * .36} ${r * .36}" ${ln(r * .24, "#fff")}/></g>`;
export const paper = (w, h, body = "") => `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="${C}" ${st(10)}/>${body}`;
export const tag = (t, fill = C, size = 92, w = 270) => `<path d="M${-w / 2 - 20} -66 H${w / 2 - 20} L${w / 2 + 38} 0 L${w / 2 - 20} 66 H${-w / 2 - 20} Z" fill="${fill}" ${st(10)}/><circle cx="${w / 2 - 6}" r="11" fill="${K}"/>${txt(-32, size * .36, t, size)}`;
export const bubble = (t, w, fill = C, side = 1, size = 74) => `<path d="M${-w / 2} -80 H${w / 2} V62 H${side * w * .1 + 40} L${side * w * .28} 122 L${side * w * .1 - 40} 62 H${-w / 2} Z" fill="${fill}" ${st(10)}/>${txt(0, 18, t, size)}`;
export const person = (h, body, hair, dir = 0, mood = "smile") => `<path d="M-88 0 V${-h + 130} Q-88 ${-h + 40} 0 ${-h + 40} Q88 ${-h + 40} 88 ${-h + 130} V0 Z" fill="${body}" ${st(10)}/><circle cy="${-h - 34}" r="90" fill="#F0C39B" ${st(10)}/><path d="M-92 ${-h - 40} Q-96 ${-h - 142} 0 ${-h - 140} Q96 ${-h - 142} 92 ${-h - 40} Q44 ${-h - 100} -92 ${-h - 40} Z" fill="${hair}" ${st(9)}/><circle cx="${-28 + dir * 13}" cy="${-h - 28}" r="8.5" fill="${K}"/><circle cx="${28 + dir * 13}" cy="${-h - 28}" r="8.5" fill="${K}"/>${mood === "smile" ? `<path d="M${-24 + dir * 13} ${-h + 6} q24 22 48 0" ${ln(7)}/>` : `<ellipse cx="${dir * 13}" cy="${-h + 12}" rx="13" ry="${mood === "talk" ? 13 : 4}" fill="#7E2230" ${st(5)}/>`}`;
export const sun = (t, r = 80) => `<g transform="rotate(${t * 20})">${Array.from({ length: 10 }, (_, a) => `<path d="M0 ${-r - 26} V${-r - 62}" transform="rotate(${a * 36})" ${ln(13, Y)}/>`).join("")}</g><circle r="${r}" fill="${Y}" ${st(10)}/>`;
export const ring = (r, n = 11, cols = [P, Y, B, L], sx = 1) => Array.from({ length: n }, (_, a) => { const q = a / n * Math.PI * 2; return `<circle cx="${Math.cos(q) * r * sx}" cy="${Math.sin(q) * r * .9}" r="${r * .29}" fill="${cols[a % cols.length]}" ${st(8)}/>`; }).join("");
export const lemon = (k = 1) => `<g transform="scale(${k})"><circle r="70" fill="#FFE27A" ${st(9 / k)}/><circle r="50" fill="#FFF3B8"/>${[0, 45, 90, 135].map((a) => `<path d="M0 -50 V50" transform="rotate(${a})" ${ln(5)}/>`).join("")}</g>`;
export const glass = (level = 1, ice = true) => { const y = 95 - 160 * level; return `<path d="M-68 -95 H68 L52 95 H-52 Z" fill="#FFFBEA" ${st(9)}/>${level > .03 ? `<path d="M${-52 - 14 * level} ${y} H${52 + 14 * level} L50 91 H-50 Z" fill="${Y}"/>` : ""}${ice && level > .5 ? `<rect x="-36" y="-40" width="42" height="42" fill="#E6F5FB" ${st(6)} transform="rotate(14 -15 -19)"/><rect x="2" y="6" width="38" height="38" fill="#E6F5FB" ${st(6)} transform="rotate(-12 21 25)"/>` : ""}<path d="M-68 -95 H68 L52 95 H-52 Z" ${ln(9)}/><path d="M18 -90 L46 -172 L78 -164" ${ln(11, P)}/>`; };
export const jar = (level, fill, t) => { const h = 210 * level; return `<path d="M-92 -120 H92 L80 130 H-80 Z" fill="#fff" ${st(10)}/><path d="M${-80 - 5 * level} ${126 - h} H${80 + 5 * level} L78 126 H-78 Z" fill="${Y}" opacity=".85"/><path d="M-92 -120 H92 L80 130 H-80 Z" ${ln(10)}/><rect x="-104" y="-160" width="208" height="46" fill="${fill}" ${st(10)}/>${txt(0, 208, t, 58)}`; };
export const pencil = (h = 420) => `<path d="M0 ${-h} L-28 ${-h + 64} V-40 H28 V${-h + 64} Z" fill="${Y}" ${st(9)}/><path d="M-10 ${-h + 24} L0 ${-h} L10 ${-h + 24} Z" fill="${K}"/><rect x="-28" y="-40" width="56" height="40" fill="${P}" ${st(9)}/>`;
export const sock = () => `<path d="M-46 -110 H36 V6 Q36 36 66 46 L108 60 Q136 78 112 106 H-8 Q-46 100 -46 58 Z" fill="${B}" ${st(9)}/><path d="M-46 -76 H36 M-46 -44 H36" ${ln(9, "#fff")}/><path d="M-46 -110 H36 V6 Q36 36 66 46 L108 60 Q136 78 112 106 H-8 Q-46 100 -46 58 Z" ${ln(9)}/><path d="M-90 -60 q-16 -24 0 -48 M-122 -30 q-20 -30 0 -60" ${ln(7, "#9CB47A")}/>`;
export const sprout = (p) => { const h = 210 * p; return `<path d="M0 0 V${-h}" ${ln(12, GR)}/>${p > .35 ? `<g transform="translate(0 ${-h * .72}) scale(${cl((p - .35) * 2.4)})"><path d="M0 0 Q-80 -10 -92 -70 Q-16 -76 0 0 Z M0 0 Q80 -10 92 -70 Q16 -76 0 0 Z" fill="${GR}" ${st(8)}/></g>` : ""}${p > .85 ? `<g transform="translate(0 ${-h})">${[0, 72, 144, 216, 288].map((a) => `<circle cx="${Math.cos(a / 57.3) * 34}" cy="${Math.sin(a / 57.3) * 34}" r="25" fill="${P}" ${st(6)}/>`).join("")}<circle r="20" fill="${Y}" ${st(6)}/></g>` : ""}<path d="M-82 0 H82 L62 120 H-62 Z" fill="${W}" ${st(10)}/>`; };
export const stall = (name = "הדוכן שלי") => `<path d="M-300 -520 V0 M300 -520 V0" ${ln(26, W)}/><rect x="-290" y="-210" width="580" height="210" fill="#fff" ${st(10)}/>${[0, 2, 4].map((a) => `<rect x="${-240 + a * 105}" y="-205" width="60" height="200" fill="#E4D8EE"/>`).join("")}<rect x="-330" y="-240" width="660" height="40" fill="${W}" ${st(10)}/>${Array.from({ length: 6 }, (_, a) => `<path d="M${-330 + a * 110} -620 H${-220 + a * 110} V-520 Q${-275 + a * 110} -450 ${-330 + a * 110} -520 Z" fill="${a % 2 ? C : L}" ${st(10)}/>`).join("")}<rect x="-190" y="-740" width="380" height="110" fill="${C}" ${st(10)}/>${txt(0, -662, name, 66)}`;
