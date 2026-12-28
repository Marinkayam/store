/** חלקי הציור של הסצנות: צבעים, מטבע, תג, טלפון, בועה ועוד. */
import { ART } from "./ideas-art";

export const K = "#4A3B2F", P = "#F2C9CF", L = "#B89AC8", Y = "#E9C979", G = "#C9CFA4", B = "#CBDDE3", W = "#B9875A", C = "#FFFBF4", R = "#DB7B80", GR = "#A8A46D";
export const s = { stroke: K, strokeWidth: 1.7, strokeLinejoin: "round", strokeLinecap: "round" } as const;
export const line = { ...s, fill: "none" } as const;
export type XY = { x: number; y: number; k?: number };
export const at = ({ x, y, k = 1 }: XY) => `translate(${x} ${y}) scale(${k})`;

export const T = ({ x, y, t, size = 14, fill = K, w = 800 }: { x: number; y: number; t: string; size?: number; fill?: string; w?: number }) => <text x={x} y={y} textAnchor="middle" fontSize={size} fontWeight={w} fill={fill} style={{ fontFamily: "var(--font-body)" }}>{t}</text>;
export const Berry = ({ anim, ...p }: XY & { anim?: string }) => (
  <g transform={at(p)}><g className={anim}>
    <path d="M0 30 C-26 18 -30 -12 -14 -18 Q-6 -21 0 -15 Q6 -21 14 -18 C30 -12 26 18 0 30 Z" fill={R} {...s} />
    <path d="M-14 -19 q7 -11 14 -3 q7 -8 14 3 q-7 6 -14 2 q-7 4 -14 -2 z" fill={GR} {...s} />
    <circle cx="-7" cy="2" r="2.2" fill={K} /><circle cx="7" cy="2" r="2.2" fill={K} /><path d="M-4 6 q4 4 8 0" {...line} strokeWidth="1.44" />
    <circle cx="-14" cy="-3" r="1.6" fill="#F7E6C0" /><circle cx="14" cy="-3" r="1.6" fill="#F7E6C0" /><circle cx="0" cy="18" r="1.6" fill="#F7E6C0" />
  </g></g>
);
export const Coin = (p: XY & { d?: number }) => <g transform={at(p)}><g className="g-bob" style={{ animationDelay: `${p.d ?? 0}s` }}><circle r="11" fill={Y} {...s} strokeWidth="1.44" /><T x={0} y={4.6} t="₪" size={13} /></g></g>;
export const Bag = (p: XY & { fill?: string }) => <g transform={at(p)}><path d="M-9 -18 Q-9 -32 0 -32 Q9 -32 9 -18" {...line} /><path d="M-20 -18 H20 L17 24 H-17 Z" fill={p.fill ?? L} {...s} /><path d="M0 8 C-9 1 -7 -7 -2 -6 Q0 -5.5 0 -3 Q0 -5.5 2 -6 C7 -7 9 1 0 8 Z" fill={C} /></g>;
export const Phone = ({ children, ...p }: XY & { children?: React.ReactNode }) => <g transform={at(p)}><rect x="-26" y="-46" width="52" height="92" rx="9" fill={K} /><rect x="-21.5" y="-39" width="43" height="77" rx="4" fill={C} />{children}</g>;
export const Tag = ({ t, fill = C, r = 0, w = 52, ...p }: XY & { t: string; fill?: string; r?: number; /** רוחב הטקסט */ w?: number }) => <g transform={`${at(p)} rotate(${r})`}><path d={`M${-w / 2 - 4} -13 H${w / 2} L${w / 2 + 12} 0 L${w / 2} 13 H${-w / 2 - 4} Z`} fill={fill} {...s} /><circle cx={w / 2 + 2} cy="0" r="2.6" fill={K} /><T x={-3} y={5.5} t={t} size={15} /></g>;
export const Ring = ({ n = 8, R: rr = 20, ...p }: XY & { n?: number; R?: number }) => <g transform={at(p)}>{Array.from({ length: n }, (_, i) => { const q = (i / n) * Math.PI * 2; return <circle key={i} cx={rr * Math.cos(q)} cy={rr * .88 * Math.sin(q)} r={rr * .36} fill={[P, B, Y, L][i % 4]} {...s} strokeWidth="1.3" />; })}</g>;
export const Check = (p: XY & { d?: number }) => <g transform={at(p)}><g className="what-pop" style={{ animationDelay: `${p.d ?? 0}s`, transformBox: "fill-box", transformOrigin: "center" }}><circle r="12" fill={GR} {...s} strokeWidth="1.44" /><path d="M-5 0 L-1.5 4 L5.5 -4" stroke="#fff" strokeWidth="2.16" fill="none" strokeLinecap="round" strokeLinejoin="round" /></g></g>;
export const Star = (p: XY & { fill?: string; d?: number }) => <g transform={at(p)}><path className="g-twinkle" style={{ animationDelay: `${p.d ?? 0}s` }} d="M0 -10 L3 -3 L10 0 L3 3 L0 10 L-3 3 L-10 0 L-3 -3 Z" fill={p.fill ?? Y} {...s} strokeWidth="1.3" /></g>;
export const Bubble = ({ w = 70, fill = C, flip, children, ...p }: XY & { w?: number; fill?: string; flip?: boolean; children?: React.ReactNode }) => <g transform={at(p)}><path d={`M${-w / 2} -20 H${w / 2} V14 H${flip ? w / 2 - 12 : -w / 2 + 26} L${flip ? w / 2 - 8 : -w / 2 + 8} 27 L${flip ? w / 2 - 26 : -w / 2 + 12} 14 H${-w / 2} Z`} fill={fill} {...s} />{children}</g>;
export const Shelf = ({ y = 108 }: { y?: number }) => <rect x="22" y={y} width="196" height="11" fill={W} {...s} />;
/** אחד מ-30 הציורים הקטנים, בתוך סצנה */
export const Item = ({ n, x, y, k = 44, anim }: { n: string; x: number; y: number; k?: number; anim?: string }) => <g className={anim}><svg x={x - k / 2} y={y - k / 2} width={k} height={k} viewBox="0 0 64 64">{ART[n]}</svg></g>;
