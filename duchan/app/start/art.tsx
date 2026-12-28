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

/** אמא עם טלפון, שמשלמת. הרגליים ב-y=0, הגובה בערך 124. מסתכלת על הטלפון, ומחייכת כשהדוכן נפתח. */
export function Parent({ joy }: { joy?: boolean }) {
  const e = edge(1.7), hair = "#7D553D", skin = "#F3CFA8", knit = "#E9C979", jeans = "#94A9BC";
  return (
    <g className="st-breathe">
      {/* שיער מאחור */}
      <path d="M-20 -100 C-27 -82 -25 -66 -29 -57 C-21 -50 -12 -53 0 -53 C12 -53 21 -50 29 -57 C25 -66 27 -82 20 -100 Z" fill={hair} {...e} />
      {/* מכנסיים ונעליים */}
      <path d="M-15 -34 L-13.500 -6 H-2.500 L0 -24 L2.500 -6 H13.500 L15 -34 Z" fill={jeans} {...e} /><path d="M-13.300 -10 H-3 M3 -10 H13.300" {...line(1, "#B9C8D4")} />
      {[-1, 1].map((k) => <path key={k} d={`M${k * 2.500} -1 C${k * 2} -8 ${k * 12} -8 ${k * 15} -4 C${k * 18} -3 ${k * 18} 0 ${k * 16} 0 H${k * 3} z`} fill={CREAM} {...edge(1.4)} />)}
      {/* תיק על הכתף */}
      <path d="M13 -56 C22 -50 25 -40 25 -30" {...line(1.8, DARK)} /><path d="M15 -32 H35 L37.500 -12 H13 Z" fill={PINK} {...edge(1.5)} /><path d="M25 -17 C17 -22.500 19 -28.500 23 -27.500 Q25 -27 25 -25 Q25 -27 27 -27.500 C31 -28.500 33 -22.500 25 -17 Z" fill={RED} {...edge(0.9)} />
      {/* חולצה וסריג */}
      <path d="M-13 -60 H13 L14 -31 H-14 Z" fill={CREAM} {...edge(1.2)} />
      <path d="M-9 -61 C-18 -60 -21 -52 -20 -29 H-7 C-5 -42 -6 -52 -4 -60 Z" fill={knit} {...e} /><path d="M9 -61 C18 -60 21 -52 20 -29 H7 C5 -42 6 -52 4 -60 Z" fill={knit} {...e} />
      <path d="M-19.500 -33.500 H-7 M7 -33.500 H19.500 M10 -44 H16.500" {...line(1, "#CFA95A")} />{[-48, -40].map((y) => <circle key={y} cx="-8" cy={y} r="1.100" fill={DARK} />)}
      <path d="M16 -55 C22 -50 23 -44 21 -37" {...line(9.6)} /><path d="M16 -55 C22 -50 23 -44 21 -37" {...line(6.600, knit)} /><circle cx="20.500" cy="-34" r="3.900" fill={skin} {...edge(1.3)} />
      {/* צוואר, פנים */}
      <path d="M-4.500 -67 V-60 Q0 -55.500 4.500 -60 V-67 Z" fill="#E6BB92" {...edge(1.1)} />
      <path d="M-18 -90 C-18 -73 -10 -65 0 -65 C10 -65 18 -73 18 -90 C18 -106 -18 -106 -18 -90 Z" fill={skin} {...e} />
      {[-1, 1].map((k) => <g key={k}><circle cx={k * 11.500} cy="-79" r="3.200" fill="#F3B4B4" /><circle cx={k * 19} cy="-78" r="1.700" fill={MUS} {...edge(0.9)} /><path d={`M${k * 4} -93.500 q${k * 3} -2 ${k * 6} -0.300`} {...line(1.1, hair)} /></g>)}
      {[-7, 7].map((x) => joy ? <path key={x} d={`M${x - 3} -84.500 q3 -4.600 6 0`} {...line(1.6)} /> : <g key={x} className="st-blink"><ellipse cx={x - 1.500} cy="-85" rx="2.300" ry="3" fill={INK} /><circle cx={x - 2.200} cy="-86.200" r="0.900" fill="#fff" /><path d={`M${x + 0.400} -87 l1.800 -1.200`} {...line(1)} /></g>)}
      <path d="M-1.200 -80 q1.200 1.100 2.200 0" {...line(0.9, "#C98F6C")} />
      {joy ? <path d="M-5 -76.500 Q0 -68.500 5 -76.500 Z" fill="#8C4A4F" {...edge(1.1)} /> : <path d="M-4 -75.500 q4 3.600 8 0" {...line(1.5)} />}
      {/* שיער מלפנים, עם שביל בצד */}
      <path d="M6 -106 C-12 -112 -24 -100 -21 -82 C-17 -86 -15 -91 -14 -95 C-6 -93 2 -97 6 -103 C9 -96 14 -93 17 -88 C18 -85 20 -83 21 -82 C25 -98 18 -108 6 -106 Z" fill={hair} {...e} /><path d="M-15 -101 C-9 -106 -3 -106 1 -105 M12 -103 C16 -100 18 -96 18.500 -93" {...line(1.3, "#A5795B")} />
      {/* היד עם הטלפון */}
      <path d="M-16 -54 C-24 -46 -31 -45 -34 -55" {...line(9.600)} /><path d="M-16 -54 C-24 -46 -31 -45 -34 -55" {...line(6.600, knit)} />
      <g transform="translate(-36 -69) rotate(-10)"><rect x="-8.500" y="-15" width="17" height="29" rx="3.500" fill={INK} /><rect x="-6.300" y="-12" width="12.600" height="22.500" rx="1.200" fill={joy ? "#DDE3C2" : CREAM} />{joy ? <path d="M-3.400 -1 l2.600 2.800 l4.600 -5.400" {...line(1.8, "#6F7B3F")} /> : <text y="3.400" fontSize="11" fontWeight="800" textAnchor="middle" fill={INK}>₪</text>}</g>
      <path d="M-38.500 -58 q4.500 -5 9 -1 q1.500 5 -3 6.500 q-6 1 -6 -5.500 z" fill={skin} {...edge(1.3)} />
    </g>
  );
}

/** תריס עץ סגור, עם שלט. רוחב 268, מ-y=60 עד 222. */
export function Shutter() {
  return (
    <g stroke={INK} strokeWidth="1.2">
      {Array.from({ length: 10 }, (_, i) => <g key={i}><rect x="58" y={56 + i * 16.500} width="274" height="16.500" fill={i % 2 ? "#D3B083" : "#DDBE95"} /><path d={`M${74 + (i * 47) % 150} ${64 + i * 16.500} q22 -3 46 0 M${212 + (i * 31) % 70} ${66 + i * 16.500} q12 2 26 0`} {...line(0.9, "#C39A68")} /></g>)}
      <rect x="58" y="212" width="274" height="12" fill={DARK} />
      <circle cx="195" cy="132" r="2.600" fill={MUS} strokeWidth="1.100" /><path d="M160 152 L195 134 L230 152" {...line(1.400, "#7D553D")} />
      <rect x="146" y="151" width="98" height="46" rx="5" fill={WOOD} strokeWidth="1.800" /><rect x="151" y="156" width="88" height="36" rx="3" fill={CREAM} strokeWidth="1.100" />
      <text x="195" y="182" textAnchor="middle" fontSize="23" fontWeight="800" fill={INK} stroke="none">סגור</text>
    </g>
  );
}

/** השכונה שמאחורי הדוכן. הצבעים ב-start.css, כי הם משתנים עם שעות היום. 900×300. */
export function Town() {
  const house = (x: number, y: number, w: number, i: number) => {
    const h = w * 1.05, t = y - h * 0.72;
    return (
      <g key={x}>
        <rect className="st-roof" x={x + w * 0.7} y={t - w * 0.5} width={w * 0.14} height={w * 0.3} />
        <rect className="st-house" x={x} y={t} width={w} height={h} />
        <path className="st-roof" d={i % 2 ? `M${x - 5} ${t} Q${x + w / 2} ${t - w * 0.9} ${x + w + 5} ${t} Z` : `M${x - 5} ${t} L${x + w / 2} ${t - w * 0.56} L${x + w + 5} ${t} Z`} />
        {[0.14, 0.62].map((k) => <g key={k}><rect className="st-win" x={x + w * k} y={t + h * 0.18} width={w * 0.24} height={w * 0.26} rx={i % 2 ? w * 0.12 : 1} /><path className="st-frame" d={`M${x + w * (k + 0.12)} ${t + h * 0.18} v${w * 0.26} M${x + w * k} ${t + h * 0.18 + w * 0.13} h${w * 0.24}`} /></g>)}
        <path className="st-door" d={`M${x + w * 0.38} ${t + h} v${-h * 0.32} a${w * 0.12} ${w * 0.12} 0 0 1 ${w * 0.24} 0 v${h * 0.32} z`} />
      </g>
    );
  };
  const tree = (x: number, y: number, k: number, tall?: boolean) => <g key={x} transform={`translate(${x} ${y}) scale(${k})`}><rect className="st-trunk" x="-2.500" y="-14" width="5" height="16" /><path className="st-leaf" d={tall ? "M0 -62 C15 -44 15 -12 0 -12 C-15 -12 -15 -44 0 -62 Z" : "M-4 -12 C-24 -10 -24 -32 -12 -34 C-10 -50 12 -50 13 -35 C26 -32 23 -10 4 -12 Z"} /><path className="st-shine" d={tall ? "M-6 -40 q-3 12 0 20" : "M-12 -28 q2 -8 9 -9"} /></g>;
  return (
    <>
      <path className="st-hill-a" d="M0 170 Q140 90 300 150 T620 130 T900 160 V300 H0 Z" />
      {[[62, 152, 44], [150, 126, 32], [214, 138, 40], [274, 152, 34], [590, 146, 34], [662, 136, 42], [736, 128, 32], [806, 142, 46]].map(([x, y, w], i) => house(x, y, w, i))}
      {[[42, 172, 0.9], [130, 142, 0.7], [326, 168, 0.8], [572, 164, 0.8], [780, 146, 0.75], [872, 172, 1]].map(([x, y, k], i) => tree(x, y, k, i % 2 === 1))}
      <path className="st-hill-b" d="M0 215 Q190 150 420 205 T900 195 V300 H0 Z" />
      {[[258, 212, 1.1], [664, 222, 1.15], [30, 226, 1.2], [868, 214, 1.1]].map(([x, y, k], i) => tree(x, y, k, i === 1))}
      {[[236, 236], [282, 246], [300, 226], [618, 240], [646, 252], [690, 236], [90, 236], [820, 238]].map(([x, y], i) => <g key={x} transform={`translate(${x} ${y})`}><path className="st-stem" d="M0 0 v9" />{[0, 72, 144, 216, 288].map((r) => <ellipse key={r} className={`st-petal-${i % 3}`} cy="-3.400" rx="2" ry="3" transform={`rotate(${r})`} />)}<circle r="1.600" className="st-core" /></g>)}
    </>
  );
}

/**
 * הלוגו: המילה "דוכן" מתחת לסוכך, כמו דוכן שהוא מילה. מרינה, 28.12.2026: "הדוכן והאייקון
 * לא נראים יפה בהאדר" (היו אייקון קטן ומילה רגילה לידו). האותיות הן מתאר של Fredoka
 * (רישיון OFL) ולא טקסט, אז הלוגו נראה אותו דבר בכל טלפון, גם לפני שהגופן נטען.
 */
export function Logo({ className = "h-[50px] w-auto block" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 50" className={className} aria-hidden>
      {[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M${(5 + i * 10.74).toFixed(2)} 7 h10.74 v4.200 a5.37 5.200 0 0 1 -10.74 0 z`} fill={i % 2 ? CREAM : LAV} {...edge(1.5)} />)}
      <rect x="2.600" y="3.200" width="58.5" height="3.900" rx="1.600" fill={INK} />
      <path transform="translate(3.32 40) scale(0.03419)" d="M124 149Q88 149 72 138Q56 126 52 109Q49 92 49 73V-509Q49 -528 52 -546Q56 -563 72 -574Q88 -585 125 -585Q162 -585 178 -574Q193 -562 196 -544Q200 -527 200 -508V74Q200 93 196 110Q192 127 176 138Q161 149 124 149ZM496 19Q436 19 394 4Q351 -10 323 -26Q301 -38 288 -55Q274 -72 272 -90Q272 -100 277 -114Q282 -128 290 -144Q302 -165 316 -175Q329 -185 346 -185Q357 -185 368 -178Q380 -171 389 -164Q412 -149 436 -141Q461 -133 490 -133Q532 -133 564 -151Q595 -169 612 -203Q628 -237 628 -284Q628 -351 594 -392Q559 -432 500 -432H374Q355 -432 340 -436Q324 -440 315 -456Q306 -473 306 -508Q306 -545 317 -561Q328 -577 346 -581Q364 -585 383 -585H515Q591 -585 650 -546Q710 -507 744 -439Q778 -371 778 -284Q778 -211 754 -154Q730 -97 690 -58Q649 -20 598 0Q548 19 496 19ZM932 9Q896 9 880 -2Q864 -13 860 -30Q857 -48 857 -67V-509Q857 -528 860 -546Q864 -563 880 -574Q896 -585 933 -585Q970 -585 986 -574Q1001 -562 1004 -544Q1008 -527 1008 -508V-66Q1008 -47 1004 -30Q1000 -13 984 -2Q969 9 932 9ZM1164 -432Q1145 -432 1127 -436Q1109 -440 1098 -456Q1087 -472 1087 -508Q1087 -545 1098 -561Q1109 -577 1127 -581Q1145 -585 1163 -585H1543Q1562 -585 1580 -581Q1597 -577 1608 -561Q1619 -545 1619 -508Q1619 -472 1608 -456Q1597 -440 1580 -436Q1562 -432 1542 -432ZM1438 9Q1402 9 1386 -2Q1371 -13 1367 -30Q1363 -48 1363 -68V-469L1514 -456V-61Q1514 -44 1510 -28Q1507 -11 1490 -1Q1474 9 1438 9Z" fill={INK} />
    </svg>
  );
}

/** רמקול: עם גלים כשיש צליל, עם X כשמושתק */
export function Speaker({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="27" height="27" aria-hidden {...line(1.8)}>
      <path d="M4.200 9.200 H7.200 L11 5.900 Q12.500 4.800 12.500 6.700 V17.300 Q12.500 19.200 11 18.100 L7.200 14.800 H4.200 Q3 14.800 3 13.600 V10.400 Q3 9.200 4.200 9.200 Z" fill={LAV} />
      {on ? <path d="M15.800 9.300 A4 4 0 0 1 15.800 14.700 M18.300 6.700 A7.600 7.600 0 0 1 18.300 17.300" /> : <path d="M16.300 9.700 L20.900 14.300 M20.900 9.700 L16.300 14.300" />}
    </svg>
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
