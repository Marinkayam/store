/**
 * הציורים של דף הנחיתה: השחקנים מהסרטונים (social/videos/toon/kit.mjs) והדברים שעל המדף,
 * בקו ובצבעים של הדוכן בדף הבית (app/home-stall.tsx). התנועה ב-start.css.
 */
export const INK = "#4A3B2F", WOOD = "#B9875A", DARK = "#9C6E45", CREAM = "#FFFBF4", MUS = "#E9C979", PINK = "#F2C9CF", OLIVE = "#A8A46D", LAV = "#B89AC8", RED = "#DB7B80", SKY = "#CBDDE3";
const line = (w: number, c = INK) => ({ fill: "none", stroke: c, strokeWidth: w, strokeLinecap: "round" as const, strokeLinejoin: "round" as const });
const edge = (w: number) => ({ stroke: INK, strokeWidth: w, strokeLinecap: "round" as const, strokeLinejoin: "round" as const });

export type Who = "berry" | "cat" | "cookie" | "lemon";
const ARM: Record<Who, [string, number]> = { berry: [RED, 22], cat: ["#574B46", 20], cookie: ["#DDB07C", 25], lemon: ["#F0D795", 26] };

function Body({ who }: { who: Who }) {
  const e = edge(1.5);
  if (who === "berry")
    return (
      <>
        <path d="M0 30 C-26 18 -30 -12 -14 -18 Q-6 -21 0 -15 Q6 -21 14 -18 C30 -12 26 18 0 30 Z" fill={RED} {...e} />
        <path d="M-19 -6 Q-20 6 -12 15" {...line(2, "#EBA5A8")} />
        <path d="M-15 -19 q7 -12 15 -3 q8 -9 15 3 q-7 6 -15 2 q-8 4 -15 -2 z" fill={OLIVE} {...e} />
        {[[-15, -4], [15, -4], [0, 19], [-10, 13], [10, 13]].map(([x, y]) => <ellipse key={`${x}${y}`} cx={x} cy={y} rx="1.3" ry="1.8" fill="#F7E6C0" />)}
      </>
    );
  if (who === "cat")
    return (
      <>
        <path d="M-20 -14 L-19 -34 L-6 -23 Q0 -24 6 -23 L19 -34 L20 -14 C27 -4 25 12 21 22 Q17 30 0 30 Q-17 30 -21 22 C-25 12 -27 -4 -20 -14 Z" fill="#574B46" {...e} />
        <path d="M-16 -20 L-15.6 -28 L-9.6 -22.6 Z M16 -20 L15.6 -28 L9.6 -22.6 Z" fill={PINK} />
        <ellipse cy="21" rx="9" ry="7.5" fill="#fff" />
        <path d="M-14 6 L-26 3 M-14 9 L-26 10 M14 6 L26 3 M14 9 L26 10" {...line(0.9, "#A79C95")} />
      </>
    );
  if (who === "cookie")
    return (
      <>
        <path d="M0 -24 C8 -24 14 -22 18 -18 q-5 5 0 9 q-3 6 4 8 q0 6 5 5 C25 20 14 30 0 30 C-15 30 -27 18 -27 3 C-27 -12 -15 -24 0 -24 Z" fill="#DDB07C" {...e} />
        {[[-15, -13, 3.4], [3, -17, 3], [9, 21, 3], [-19, 13, 2.8], [18, 16, 3.2]].map(([x, y, r]) => <circle key={`${x}${y}`} cx={x} cy={y} r={r} fill="#5B3A22" />)}
      </>
    );
  return (
    <>
      <path d="M0 -22 C16 -22 26 -12 27 0 Q34 4 27 9 C25 21 14 30 0 30 C-14 30 -25 21 -27 9 Q-34 4 -27 0 C-26 -12 -16 -22 0 -22 Z" fill="#F0D795" {...e} />
      <path d="M-20 -4 Q-21 8 -13 17" {...line(2, "#FAEFCB")} />
      <path d="M0 -22 q3 -12 15 -11 q-2 11 -15 11 z" fill={OLIVE} {...e} />
    </>
  );
}

/** שחקן. אמצע הגוף ב-0,0 והרגליים ב-38. העיניים עוקבות אחרי --lx ו---ly. joy = עיניים שמחות. */
export function Actor({ who, joy, talk, legs = true, up }: { who: Who; joy?: boolean; talk?: boolean; legs?: boolean; up?: boolean }) {
  const [hand, ax] = ARM[who], cat = who === "cat";
  return (
    <g className="st-breathe">
      {cat && <g className="st-tail"><path d="M18 22 Q42 20 38 -2 Q35 -14 44 -16" {...line(6.4)} /><path d="M18 22 Q42 20 38 -2 Q35 -14 44 -16" {...line(4, "#574B46")} /></g>}
      {legs && [-1, 1].map((s) => <g key={s}><path d={`M${s * 7} 27 V36`} {...line(2.4)} /><ellipse cx={s * 8.4} cy="37" rx="4.6" ry="2.6" fill={INK} /></g>)}
      {[-1, 1].map((s) => (
        <g key={s} transform={`translate(${s * ax} 3)`}>
          <g className={s < 0 ? "st-arm-l" : "st-arm-r"} data-up={up || undefined}>
            <path d={`M0 0 Q${s * 9} 8 ${s * 14} 5`} {...line(2.4)} /><circle cx={s * 14} cy="5" r="3" fill={hand} {...edge(1.3)} />
          </g>
        </g>
      ))}
      <Body who={who} />
      {[-13, 13].map((x) => <circle key={x} cx={x} cy="6" r="3" fill="#F3B4B4" opacity={cat ? 0.7 : 1} />)}
      {[-7, 7].map((x) => joy ? <path key={x} d={`M${x - 3.4} 1 q3.4 -5 6.8 0`} {...line(1.7, cat ? "#fff" : INK)} /> : (
        <g key={x} className="st-blink">
          {cat && <ellipse cx={x} rx="4.6" ry="5" fill={MUS} />}
          <g className="st-look"><ellipse cx={x} rx={cat ? 2 : 3.1} ry={cat ? 3.6 : 3.9} fill={INK} /><circle cx={x + 1} cy="-1.4" r="1.1" fill="#fff" /></g>
        </g>
      ))}
      {cat && <path d="M-2 4.4 h4 l-2 2.4 z" fill={PINK} />}
      {talk || joy ? <ellipse cy={cat ? 10.5 : 9.5} rx="3.7" ry="3" fill="#8C4A4F" {...edge(1.1)} className={talk ? "st-talk" : undefined} /> : <path d={cat ? "M-5 7.5 q2.5 4 5 0 q2.5 4 5 0" : "M-5 7 q5 5 10 0"} {...line(1.6, cat ? "#fff" : INK)} />}
    </g>
  );
}

/** הורה עם טלפון. הרגליים ב-y=0, הגובה בערך 112. */
export function Parent({ joy }: { joy?: boolean }) {
  const e = edge(1.8);
  return (
    <g className="st-breathe">
      {[-8, 8].map((x) => <g key={x}><path d={`M${x} -10 V-2`} {...line(3)} /><ellipse cx={x} cy="-1" rx="7" ry="3.4" fill={INK} /></g>)}
      <path d="M-22 -9 C-23 -42 -18 -66 0 -66 C18 -66 23 -42 22 -9 Z" fill={LAV} {...e} />
      <path d="M-19 -88 C-22 -112 22 -112 19 -88 C21 -74 15 -70 15 -70 L-15 -70 C-15 -70 -21 -74 -19 -88 Z" fill="#6B4A36" {...e} />
      <circle cy="-85" r="15.500" fill="#F0C9A0" {...e} /><path d="M-15 -89 C-8 -92 0 -97 3 -101 C7 -94 12 -91 15 -89 C14 -106 -14 -106 -15 -89 Z" fill="#6B4A36" />
      {[-5.5, 5.5].map((x) => joy ? <path key={x} d={`M${x - 2.6} -84 q2.6 -4 5.2 0`} {...line(1.5)} /> : <circle key={x} cx={x - 1} cy="-85" r="1.9" fill={INK} />)}
      <path d="M-4 -78.500 q4 3.800 8 0" {...line(1.4)} />{[-9.5, 9.5].map((x) => <circle key={x} cx={x} cy="-80" r="2.2" fill="#F3B4B4" />)}
      <path d="M-15 -50 Q-30 -46 -33 -60" {...line(8.4)} /><path d="M-15 -50 Q-30 -46 -33 -60" {...line(5.4, LAV)} /><rect x="-42" y="-84" width="16" height="27" rx="3" fill={INK} /><rect x="-39.500" y="-80.500" width="11" height="19" fill={joy ? "#C9CFA4" : CREAM} /><circle cx="-33" cy="-60" r="4" fill="#F0C9A0" {...edge(1.3)} />
    </g>
  );
}

/** מה אפשר לשים על המדף. הבסיס ב-y=0, הגובה עד 46. */
export const GOODS = [
  { key: "squish", name: "סקוויש", price: 15 }, { key: "bracelet", name: "צמיד", price: 8 }, { key: "cookies", name: "עוגיות", price: 5 },
  { key: "drawing", name: "ציור", price: 10 }, { key: "book", name: "ספר", price: 12 }, { key: "plant", name: "עציץ", price: 14 },
] as const;
export type GoodKey = (typeof GOODS)[number]["key"];

export function Good({ k }: { k: GoodKey }) {
  const e = edge(1.4);
  if (k === "squish") return <g><path d="M-22 0 C-27 -16 -17 -36 0 -36 C17 -36 27 -16 22 0 z" fill={MUS} {...e} /><circle cx="-6" cy="-17" r="1.9" fill={INK} /><circle cx="6" cy="-17" r="1.9" fill={INK} /><path d="M-3.5 -11.5 q3.5 3.6 7 0" {...line(1.3)} /><ellipse cx="-12" cy="-12" rx="3" ry="1.8" fill={PINK} /><ellipse cx="12" cy="-12" rx="3" ry="1.8" fill={PINK} /></g>;
  if (k === "bracelet") return <g>{Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * Math.PI * 2; return <circle key={i} cx={+(Math.cos(a) * 15.5).toFixed(2)} cy={+(-20 + Math.sin(a) * 15.5).toFixed(2)} r="4.7" fill={[LAV, MUS, PINK, SKY][i % 4]} {...edge(1.2)} />; })}</g>;
  if (k === "cookies") return <g>{[[-11, -11], [11, -11], [0, -29]].map(([x, y]) => <g key={x}><circle cx={x} cy={y} r="11" fill="#DDB07C" {...e} /><circle cx={x - 3} cy={y - 3} r="1.9" fill="#5B3A22" /><circle cx={x + 4} cy={y + 1} r="1.9" fill="#5B3A22" /><circle cx={x - 1} cy={y + 5} r="1.7" fill="#5B3A22" /></g>)}</g>;
  if (k === "drawing") return <g><rect x="-20" y="-42" width="40" height="42" fill={WOOD} {...e} /><rect x="-15" y="-37" width="30" height="32" fill={CREAM} {...edge(1)} /><circle cx="6" cy="-29" r="4" fill={MUS} /><path d="M-15 -14 Q-6 -27 2 -14 Q8 -22 15 -13 V-5 H-15 z" fill={OLIVE} /></g>;
  if (k === "book") return <g transform="rotate(-6)"><rect x="-17" y="-43" width="34" height="43" rx="1.5" fill={LAV} {...e} /><path d="M-11 -43 V0" {...line(1.1)} /><path d="M3 -15 C-7 -22 -4 -31 1 -29.500 Q3 -29 3 -26 Q3 -29 5 -29.500 C10 -31 13 -22 3 -15 Z" fill={PINK} {...edge(1)} /></g>;
  return <g><path d="M-14 -19 H14 L10 0 H-10 z" fill={PINK} {...e} /><path d="M0 -19 V-34" {...line(1.4)} /><ellipse cx="-10" cy="-29" rx="9" ry="5" fill={OLIVE} transform="rotate(24 -10 -29)" {...edge(1.2)} /><ellipse cx="10" cy="-32" rx="9" ry="5" fill={OLIVE} transform="rotate(-24 10 -32)" {...edge(1.2)} /><ellipse cx="0" cy="-39" rx="5" ry="7.500" fill={OLIVE} {...edge(1.2)} /></g>;
}
