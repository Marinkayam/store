// הבמה המשותפת: רקע שמתחלף בעיגול, התות שעובר בין סצנות בהחלקה, תוויות, וסוף עם קונפטי.
import { K, P, L, Y, G, B, R, cl, mix, io, back, ln, pop, txt, berry, label } from "./kit.mjs";
export const F = 1380;
export const jump = (t, a, h = 170, d = .55) => { const p = (t - a) / d; return p > 0 && p < 1 ? Math.sin(p * Math.PI) * h : 0; };
export const land = (t, a, amp = .25) => { const u = t - a; return u > 0 && u < .8 ? amp * Math.exp(-u * 6) * Math.cos(u * 22) : 0; };

/** scenes: [{ at, bg, pos: [x, גובה, גודל], label: [מספר, טקסט], draw(c) }]. הזמנים לפי הקריינות. */
export function film({ dur, scenes, sfx = [], O = .9, actor = "berry" }) {
  const all = [...scenes.slice(1).map((s) => ["whoosh", s.at - .1]), ...scenes.filter((s) => s.label).map((s) => ["pop", s.at + .15]), ...sfx];
  function draw(T, voice) {
    const t = T - O, m = voice(T); let i = 0; while (i < scenes.length - 1 && t >= scenes[i + 1].at) i++;
    const S = scenes[i], was = scenes[Math.max(0, i - 1)], into = i ? cl((t - S.at) / .5) : 1, z = scenes[i + 1] ? scenes[i + 1].at - .05 : 1e9;
    let s = `<rect width="1080" height="1920" fill="${into < 1 ? was.bg : S.bg}"/>${into < 1 ? `<circle cx="540" cy="1150" r="${io(into) * 1500}" fill="${S.bg}"/>` : ""}`;
    for (let a = 0; a < 26; a++) s += `<circle cx="${(a * 211 + T * 14) % 1160 - 40}" cy="${120 + ((a * 397) % 1700)}" r="${7 + (a % 3) * 4}" fill="#fff" opacity="${S.dark ? .12 : .6}"/>`;
    s += `<path d="M0 ${F} H1080 V1920 H0 Z" fill="#fff" opacity="${S.dark ? .12 : .55}"/><path d="M0 ${F} H1080" ${ln(9)}/>`;
    const p = i ? io((t - S.at) / .42) : 1, pw = was.pos, pn = S.pos;
    const b = { kind: actor, x: mix(pw[0], pn[0], p), y: F - mix(pw[1], pn[1], p) - (i && p < 1 ? Math.sin(p * Math.PI) * 60 : 0), k: mix(pw[2], pn[2], p), t: T, mouth: m, al: 28 + Math.sin(T * 5) * 5, ar: 28 - Math.sin(T * 5) * 5, q: Math.sin(T * 5) * .018 };
    const c = { t, T, b, m, f: "", o: "", s: "", F,
      /** נכנס בקפיצה מאחורי התות (put) או לפניו (top) */
      put: (a, x, y, body, rot = 0, to = z ?? 1e9) => { c.s += pop(t, a, to, x, y, body, rot); }, top: (a, x, y, body, rot = 0, to = z ?? 1e9) => { c.f += pop(t, a, to, x, y, body, rot); },
      hop: (a, h = 170, d = .55) => { b.y -= jump(t, a, h, d); b.q += land(t, a + d, .2); }, on: (a, e = 1e9) => t >= a && t < e,
      joy: () => { b.mood = "joy"; b.al = b.ar = 155; },
      title: (a, l1, l2, size = 150) => c.put(a, 540, 390, txt(0, 0, l1, size * .8, S.dark ? "#fff" : K) + txt(0, size * .92, l2, size, S.dark ? Y : R), Math.sin(T * 2) * 1.4),
      confetti: (a0) => { for (let a = 0; a < 80 && t > a0; a++) { const r1 = (Math.sin(a * 91.7) + 1) / 2, r2 = (Math.sin(a * 37.3 + 1) + 1) / 2, u = t - a0 - ((a * 7) % 10) / 14, y = -50 + u * (560 + r2 * 420); if (u > 0 && y < 1960) c.o += `<rect x="${r1 * 1080 + Math.sin(u * 3 + a) * 50}" y="${y}" width="22" height="34" fill="${[L, Y, P, G, B, R][a % 6]}" transform="rotate(${u * 260 + a * 40} ${r1 * 1080} ${y})"/>`; } },
      url: (a) => c.put(a, 540, 1580, `<rect x="-290" y="-78" width="580" height="156" fill="${K}"/><text y="30" text-anchor="middle" font-size="92" font-weight="800" fill="#fff" direction="ltr">duchan.app</text>`) };
    if (S.label) c.s += label(t, S.at + .12, z, S.label[0], S.label[1]);
    S.draw(c);
    const up = cl((F - b.y) / 500); return `${s}${c.s}${b.hide ? "" : `<ellipse cx="${b.x}" cy="${F + 6}" rx="${17 * b.k * (1 - up * .5)}" ry="20" fill="${K}" opacity="${pn[1] ? 0 : .14}"/>${b.filter ? `<g filter="${b.filter}">${berry(b)}</g>` : berry(b)}`}${c.f}${c.o}`;
  }
  return { draw, DUR: dur, O, sfx: all };
}
export { K, P, L, Y, G, B, R, back, io, mix, cl };
