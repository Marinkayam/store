"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/app/icons";
import FindForm from "@/app/find/find-form";
import { supabaseBrowser } from "@/lib/supabase/client";
import { confettiBurst } from "@/app/confetti";
import { WHAT_SEEN } from "@/app/what/seen";
import { ACTIVATION_PRICE, DONATION_NOTE } from "@/lib/pricing";
import type { ThemeKey } from "@/lib/themes";
import { Actor, Logo, Parent, Shutter, Speaker, Town, CREAM, DARK, GOODS, Good, INK, LAV, MUS, OLIVE, PINK, WOOD, type GoodKey, type Who } from "./art";
import { play } from "./sound";
import "./start.css";

/**
 * דף הנחיתה: יום אחד בדוכן. מרינה, 28.12.2026: "תעשה לי דף נחיתה יפה... להפוך את הכול
 * לחוויה אחת גדולה".
 *
 * במקום לספר על דוכן, בונים אחד. הדוכן עומד במקום, והגלילה מעבירה את היום: בוקר, צהריים,
 * שקיעה, לילה. בכל תחנה משפט אחד ודבר אחד לגעת בו: שם, מוצרים, צבע, חברים. מי שרק גוללים
 * רואים את הכול קורה לבד. השם והצבע עוברים להרשמה (duchan-draft). מאז 28.12.2026 זה דף הבית.
 */
/** כפתור בהאדר */
const HB = "h-10 px-[9px] min-[375px]:px-2.5 items-center justify-center whitespace-nowrap text-[14px] min-[375px]:text-[14.5px] font-bold leading-none border-[1.5px] border-[#4A3B2F] active:translate-y-px";
const STEPS = 8, LAST = STEPS - 1, STEP_VH = 75;
const DEMO = ["הסקווישים שלי", "צמידים ועוד", "העוגיות של השכונה", "דוכן האוצרות"];
const COLORS: { key: ThemeKey; name: string; deep: string; pale: string }[] = [
  { key: "berry", name: "לבנדר", deep: LAV, pale: "#E4D8EC" }, { key: "bubble", name: "מסטיק", deep: "#E8A5BB", pale: "#F9E0E8" }, { key: "melon", name: "אבטיח", deep: "#DF8C85", pale: "#F7DAD5" },
  { key: "lemon", name: "לימונדה", deep: "#EBCB74", pale: "#F8EBC2" }, { key: "mint", name: "מנטה", deep: "#94C2AC", pale: "#D7EBE1" }, { key: "slush", name: "ברד כחול", deep: "#9DBDDA", pale: "#DAE7F3" },
];
const FRIENDS: { who: Who; name: string; x: number; from: number }[] = [{ who: "cat", name: "החתול", x: 62, from: -150 }, { who: "cookie", name: "העוגייה", x: 336, from: 150 }, { who: "lemon", name: "הלימון", x: 234, from: 230 }];
const NEXT = ["לשים משהו על המדף", "לבחור צבע", "לפתוח אותו למכירות", "להזמין חברים", "לראות את הכסף", "ומי שומר עלינו?", "לסיום"];
const SKIES = ["linear-gradient(#FBE6D8, #FBF6EC 70%)", "linear-gradient(#D6E6EC, #F6F4E9 75%)", "linear-gradient(#E9C3C9, #F6DDB6 72%)", "linear-gradient(#2F2848, #5B4E80 78%)"];
const skyOf = (i: number) => (i === 0 ? 0 : i <= 4 ? 1 : i === 5 ? 2 : 3);
const STARS = Array.from({ length: 26 }, (_, i) => ({ x: (i * 37 + 11) % 100, y: (i * 23 + 5) % 52, r: 1 + (i % 3) * 0.6 }));

export default function World() {
  const router = useRouter();
  const track = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null), sun = useRef<HTMLDivElement>(null), berry = useRef<SVGGElement>(null);
  const [at, setAt] = useState(0);
  const [name, setName] = useState("");
  const [demo, setDemo] = useState("");
  const [goods, setGoods] = useState<GoodKey[]>([]);
  const [color, setColor] = useState<ThemeKey | null>(null);
  const [orders, setOrders] = useState<number[]>([]);
  /** ההורים והתשלום: 0 סגור, 1 בודקים שהכסף הגיע, 2 נפתח */
  const [pay, setPay] = useState(0);
  const [happy, setHappy] = useState(false);
  const [sound, setSound] = useState(true);
  const [ref, setRef] = useState<string | null>(null);
  /** הדוכן של החבר שממנו הגיעו */
  const [from, setFrom] = useState("");
  /** כבר מחוברים ויש דוכן? undefined = עוד לא יודעים, ולא שואלים "כבר יש לכם דוכן?" לשנייה */
  const [mine, setMine] = useState<string | null | undefined>();

  const c = COLORS.find((x) => x.key === color) ?? COLORS[0];
  const title = name.trim(), sign = title || (at === 0 && demo) || "הדוכן שלכם";
  const shown = goods.map((k) => GOODS.find((g) => g.key === k)!);
  const total = orders.reduce((s, i) => s + (shown[i]?.price ?? 0), 0);
  const night = at >= 6, shut = at === 3 && pay < 2;
  const beep = useCallback((k: "pop" | "ding") => { if (sound) play(k); }, [sound]);

  /* הגיעו מדוכן של חבר: נשמר להרשמה, כמו בדף הבית */
  useEffect(() => {
    const r = new URLSearchParams(window.location.search).get("ref");
    if (!r || !/^[a-z0-9]{3,12}$/i.test(r)) return;
    setRef(r);
    fetch("/api/track/ref", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug: r }) }).then((x) => x.json()).then((d) => d?.name && setFrom(d.name)).catch(() => {});
  }, []);
  useEffect(() => {
    const supa = supabaseBrowser();
    supa.auth.getUser().then(async ({ data }) => {
      if (!data.user) return setMine(null);
      const { data: s } = await supa.from("stores").select("display_name").order("created_at", { ascending: true }).limit(1).maybeSingle();
      setMine(s?.display_name ?? null);
    }).catch(() => setMine(null));
  }, []);

  /* הגלילה קובעת באיזו תחנה אנחנו, ואיפה השמש */
  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      const el = track.current;
      if (!el) return;
      const step = (el.offsetHeight - window.innerHeight) / (STEPS - 1);
      const p = Math.max(0, Math.min(STEPS - 1, -el.getBoundingClientRect().top / step));
      setAt(Math.round(p));
      const d = Math.min(1, p / 5.6);
      if (sun.current) sun.current.style.transform = `translate(${84 - d * 70}vw, calc(var(--band) + ${((1 - Math.sin(d * Math.PI)) * 7 + (d > 0.88 ? (d - 0.88) * 330 : 0)).toFixed(2)}svh))`;
    };
    const on = () => { raf ||= requestAnimationFrame(read); };
    read();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", on); window.removeEventListener("resize", on); };
  }, []);

  /* השלט כותב לעצמו שמות, עד שמקלידים */
  useEffect(() => {
    if (title || at !== 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let w = 0, n = 0, wait = 6;
    const id = setInterval(() => {
      if (wait-- > 0) return;
      const t = DEMO[w % DEMO.length];
      n++; wait = 0;
      if (n <= t.length) setDemo(t.slice(0, n));
      else if (n > t.length + 16) { w++; n = 0; }
    }, 105);
    return () => clearInterval(id);
  }, [title, at]);

  /* סגור עד שהורה משלם. לוחצים, או שזה קורה לבד. נפתח רק אחרי ש"הכסף הגיע", כמו באמת. */
  useEffect(() => {
    if (at < 3) return setPay(0);
    if (at > 3) return setPay(2);
    if (pay === 2) return;
    const t = setTimeout(() => setPay(pay + 1), pay ? 2100 : 6000);
    return () => clearTimeout(t);
  }, [at, pay]);

  /* מי שרק גוללים: המדף מתמלא לבד, והחברים קונים לבד */
  useEffect(() => { if (at >= 2) setGoods((g) => (g.length >= 3 ? g : [...g, ...GOODS.map((x) => x.key).filter((k) => !g.includes(k))].slice(0, 3))); }, [at]);
  useEffect(() => {
    if (at > 4) setOrders((o) => [...o, ...[0, 1, 2].filter((i) => !o.includes(i))]);
    if (at !== 4 || orders.length >= 3) return;
    const t = setTimeout(() => setOrders((o) => [...o, [0, 1, 2].find((i) => !o.includes(i))!]), orders.length ? 2600 : 3400);
    return () => clearTimeout(t);
  }, [at, orders.length]);
  useEffect(() => { if (at === LAST) [0.25, 0.5, 0.75].forEach((x, i) => setTimeout(() => confettiBurst(window.innerWidth * x, window.innerHeight * 0.28), 350 + i * 180)); }, [at]);

  function goTo(i: number) {
    const el = track.current!;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: el.offsetTop + ((el.offsetHeight - window.innerHeight) / (STEPS - 1)) * i, behavior: calm ? "auto" : "smooth" });
  }
  function look(e: PointerEvent) {
    const s = stage.current!, r = s.getBoundingClientRect();
    s.style.setProperty("--lx", (((e.clientX - r.left) / r.width - 0.4) * 4.4).toFixed(2));
    s.style.setProperty("--ly", (((e.clientY - r.top) / r.height - 0.55) * 4.4).toFixed(2));
  }
  function squish() {
    beep("pop"); setHappy(true); setTimeout(() => setHappy(false), 900);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    berry.current?.animate([{ transform: "scale(1)" }, { transform: "scale(1.3,.6)" }, { transform: "scale(.86,1.14)" }, { transform: "scale(1.06,.95)" }, { transform: "scale(1)" }], { duration: 620, easing: "ease-out" });
  }
  function put(k: GoodKey) {
    beep("pop");
    setGoods((g) => (g.includes(k) ? g.filter((x) => x !== k) : g.length < 3 ? [...g, k] : [g[1], g[2], k]));
  }
  function buy(i: number) { if (at !== 4 || orders.includes(i)) return; beep("ding"); setOrders((o) => (o.includes(i) ? o : [...o, i])); }
  function open() {
    try {
      localStorage.setItem(WHAT_SEEN, "1");
      sessionStorage.setItem("duchan-draft", JSON.stringify({ step: 1, ref, ...(title ? { name: title } : {}), ...(color ? { theme: color } : {}) }));
    } catch { /* אין אחסון */ }
    router.push("/onboarding");
  }

  const cap = (i: number) => ({ className: "st-cap", "data-on": at === i || undefined, onFocusCapture: () => { if (at !== i) goTo(i); } });
  const last = orders[orders.length - 1];
  const fs = sign.length <= 9 ? 25 : sign.length <= 14 ? 21 : sign.length <= 20 ? 16.5 : 13;
  const signW = Math.min(290, Math.max(130, sign.length * fs * 0.6 + 40));
  const label = sign.length > 26 ? `${sign.slice(0, 25)}…` : sign;

  return (
    <>
    {/* מרינה, 28.12.2026: "ההאדר שיהיה יפה, עם לוגו וכפתור וסאונד אייקון", ואז "לא מרגיש כמו
        האדר". לכן פס של ממש: רקע, קו מתחתיו, נשאר למעלה לאורך כל הדף, ואותם דברים תמיד. */}
    <header className="fixed top-0 inset-x-0 z-30 bg-[#FFFBF4] text-[#262626] border-b-[1.5px] border-[#4A3B2F]" data-testid="start-bar">
      <div className="h-[64px] flex items-center gap-1.5 px-gutter w-full max-w-5xl mx-auto" data-testid="start-header">
        <a href="/" onClick={(e) => { e.preventDefault(); goTo(0); }} className="min-h-11 inline-flex items-center -ms-1" aria-label="דוכן, להתחלה"><Logo /></a>
        <span className="flex-1" />
        <button type="button" onClick={() => { if (!sound) play("pop"); setSound(!sound); }} aria-pressed={sound} aria-label="צליל" title={sound ? "להשתיק" : "להפעיל צליל"} className={`w-11 h-11 place-items-center ${at === 0 ? "hidden min-[375px]:grid" : "grid"}`} data-testid="start-sound"><Speaker on={sound} /></button>
        {/* מרינה, 28.12.2026: "יש לי כבר דוכן ולפתוח צריכים להיות כפתורים". אותו גודל, והמלא הוא הראשי */}
        {mine === null && <a href="/login" className={`${HB} bg-white ${at === 0 ? "inline-flex" : "hidden min-[375px]:inline-flex"}`} data-testid="home-login">יש לי כבר דוכן</a>}
        {mine ? <a href="/dashboard" className="h-10 px-4 inline-flex items-center text-[15px] font-bold leading-none bg-[#262626] text-white" title={mine} data-testid="my-store-card">לדוכן שלי</a>
          : <button type="button" onClick={open} className={`${HB} inline-flex bg-[#CDB9DA]`} data-testid="home-start">לפתוח דוכן</button>}
      </div>
    </header>
    <div ref={track} className="relative" style={{ height: `calc(100svh + ${(STEPS - 1) * STEP_VH}svh)` }} data-testid="start-world">
      <div ref={stage} className="st-stage sticky top-0 h-[100lvh] overflow-hidden" data-at={at} data-night={night || undefined} data-time={at === 5 ? "dusk" : undefined} onPointerMove={look} onPointerDown={look}>
        {SKIES.map((s, i) => <div key={i} className="st-sky" data-on={skyOf(at) === i || undefined} style={{ background: s }} aria-hidden />)}
        <div className="st-sky" data-on={night || undefined} aria-hidden>
          {STARS.map((s, i) => <i key={i} className="st-star absolute rounded-full bg-[#FFF3CF]" style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.r * 2, height: s.r * 2, animationDelay: `${(i % 7) * 0.4}s` }} />)}
          <svg viewBox="-30 -30 60 60" className="absolute w-[60px] left-[10%] top-[var(--band)]"><path d="M8 -22 A23 23 0 1 0 21 12 A18 18 0 1 1 8 -22 Z" fill="#FFE9A8" stroke={INK} strokeWidth="1.6" /></svg>
        </div>
        <div ref={sun} className="absolute top-0 left-0 will-change-transform" style={{ transform: "translate(84vw, calc(var(--band) + 7svh))" }} aria-hidden>
          <svg viewBox="-34 -34 68 68" className="w-[68px] -ml-[34px]"><g stroke="#E0B75C" strokeWidth="2.4" strokeLinecap="round">{Array.from({ length: 10 }, (_, i) => <path key={i} d="M0 -23 V-29" transform={`rotate(${i * 36})`} />)}</g><circle r="17" fill="#F0CE78" stroke={INK} strokeWidth="1.5" /></svg>
        </div>
        {!night && [[1, 0, 74], [9, -17, 52], [5, -31, 60]].map(([y, d, w], i) => (
          <svg key={i} viewBox="0 0 80 34" className="st-cloud absolute left-0" style={{ top: `calc(var(--band) + ${y}svh)`, width: w, animationDelay: `${d}s` }} aria-hidden><path d="M14 30 C0 30 0 15 13 16 C14 3 34 1 38 12 C46 4 62 8 61 18 C76 16 78 30 65 30 Z" fill="#fff" opacity=".85" /></svg>
        ))}

        <div className="st-inner relative h-[100svh] pt-[65px] flex flex-col">

          <div className="st-capbox relative shrink-0">
            <div {...cap(0)}><h1 className="text-[31px] font-black leading-[1.1]">בואו נבנה דוכן.</h1><p className="st-sub text-[16px] leading-snug max-w-full truncate shrink-0" data-testid={from ? "referred-from" : undefined}>{from ? <>הגעתם מ<b>{from}</b>. עכשיו תורכם!</> : "חנות קטנה באינטרנט, רק שלכם."}</p><div className="w-full flex justify-center" data-testid="home-find"><FindForm bar /></div></div>
            <div {...cap(1)}><h2 className="text-[29px] font-black leading-[1.1]">מה תמכרו?</h2><p className="text-[16.5px] leading-snug">מוצרים מקוריים, דברים שהכנתם,<br />או שכבר לא צריך. בחרו שלושה.</p></div>
            <div {...cap(2)}><h2 className="text-[29px] font-black leading-[1.1]">איזה צבע?</h2><p className="text-[16.5px] leading-snug">מעצבים את הדוכן איך שבא לכם.</p></div>
            <div {...cap(3)} aria-live="polite">{pay < 2
              ? <><h2 className="text-[29px] font-black leading-[1.1]">עכשיו צריך הורה</h2><p className="text-[16px] leading-snug">כדי להתחיל למכור משלמים ₪{ACTIVATION_PRICE} פעם אחת{DONATION_NOTE ? `, ${DONATION_NOTE}` : ""}. לילדים בדרך כלל אין ביט או פייבוקס, אז ההורים משלמים.</p></>
              : <><h2 className="text-[29px] font-black leading-[1.1]">הדוכן נפתח!</h2><p className="text-[16.5px] leading-snug">ההורים שילמו, הכסף הגיע,<br />ועכשיו אפשר למכור.</p></>}</div>
            <div {...cap(4)}><h2 className="text-[29px] font-black leading-[1.1]">שולחים לינק לחברים</h2><p className="text-[16.5px] leading-snug">הם בוחרים ומזמינים, וזה מגיע אליכם לוואטסאפ.<br />לחצו על חבר!</p></div>
            <div {...cap(5)}><h2 className="text-[29px] font-black leading-[1.1]">מכרתם ב-₪{total}!</h2><p className="text-[16.5px] leading-snug">הקונים משלמים ישר לכם או להורים.<br />אנחנו לא לוקחים מזה כלום.</p></div>
            <div {...cap(6)}><h2 className="text-[29px] font-black leading-[1.1]">הדוכן לא בגוגל. בכוונה.</h2><p className="text-[16.5px] leading-snug">ככה אנחנו שומרים עליכם:<br />אנשים זרים לא מגיעים אליכם מחיפוש בגוגל.<br />גם הטלפון והכתובת לא מופיעים בדוכן.</p></div>
            <div {...cap(LAST)}><h2 className="text-[29px] font-black leading-[1.1] text-balance">{title ? <><span className="block truncate">{title}</span>יוצא לדרך!</> : "הדוכן שלכם מחכה!"}</h2><p className="text-[16.5px] leading-snug">{title ? "בוחרים סיסמה וממשיכים לבנות." : "בוחרים שם וסיסמה, וממשיכים לבנות."}<br />לבנות זה בחינם.</p></div>
          </div>

          <div className="relative flex-1 min-h-0">
            <svg className="absolute bottom-0 left-1/2 -translate-x-1/2 h-[78%] w-[max(100%,900px)]" viewBox="0 0 900 300" preserveAspectRatio="xMidYMax slice" aria-hidden>
              <Town />
            </svg>
            <div className="st-ground absolute inset-x-0 bottom-0 h-[11%]" aria-hidden />
            <svg viewBox="0 0 390 356" preserveAspectRatio="xMidYMax meet" className="absolute inset-0 w-full h-full" role="img" aria-label={`הדוכן "${title || "שלכם"}": סוכך, מדף עם מוצרים, ותות שעומד מאחורי הדלפק`} data-testid="start-stall">
              <g stroke={INK} strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round">
                <ellipse cx="195" cy="306" rx="172" ry="7" fill="#000" opacity=".07" stroke="none" />
                <rect className="st-wall" x="60" y="67" width="270" height="156" stroke="none" />
                <circle className="st-glow" cx="195" cy="158" r="92" fill="#FFE3A0" stroke="none" />
                <rect x="50" y="64" width="11" height="240" fill={WOOD} /><rect x="329" y="64" width="11" height="240" fill={WOOD} />
              </g>
              <g clipPath={shut ? "url(#st-in)" : undefined}><g transform="translate(108 178) scale(2)" onClick={squish} style={{ cursor: "pointer" }} data-testid="start-berry"><g ref={berry} className="st-squish"><Actor who="berry" legs={false} joy={happy || at === LAST || at === 5} talk={at < 5 && !shut && !happy} up={at === LAST || at === 5} /></g></g></g>
              {[0, 1, 2].map((i) => { const g = shown[i], sold = at === 5 || (at === 4 && orders.includes(i)); return g && !sold ? <g key={i} transform={`translate(${200 + i * 50} 223)`}><g key={g.key + (at >= 6 ? "n" : "")} className="st-pop"><Good k={g.key} /></g></g> : at === 1 ? <rect key={i} x={181 + i * 50} y="184" width="38" height="38" rx="3" fill="none" stroke={INK} strokeWidth="1.2" strokeDasharray="4 5" opacity=".45" /> : null; })}
              <clipPath id="st-in"><rect x="61" y="67" width="268" height="156" /></clipPath>
              <g clipPath="url(#st-in)" aria-hidden><g className="st-shutter" data-shut={shut || undefined} stroke={INK} strokeWidth="1.3">
                <Shutter />
              </g></g>
              {at === 5 && (
                <g transform="translate(250 223)"><g className="st-jar" data-on="1" stroke={INK} strokeWidth="1.7">
                  <rect x="-31" y="-74" width="62" height="74" rx="9" fill="#fff" opacity=".9" />
                  {Array.from({ length: 13 }, (_, i) => { const row = Math.floor(i / 4), x = -19.5 + (i % 4) * 13 + (row % 2 ? 3 : 0); return <g key={i} className="st-coin" style={{ animationDelay: `${0.25 + i * 0.11}s` }}><circle cx={x} cy={-10 - row * 13} r="7.6" fill={MUS} strokeWidth="1.2" /><text x={x} y={-6.600 - row * 13} fontSize="9.5" fontWeight="800" textAnchor="middle" fill={INK} stroke="none">₪</text></g>; })}
                  <rect x="-27" y="-82" width="54" height="10" rx="3" fill={PINK} />
                </g></g>
              )}
              <g stroke={INK} strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round">
                {Array.from({ length: 7 }, (_, i) => <path key={i} d={`M${48 + i * 42} 67 h42 v18 a21 13 0 0 1 -42 0 z`} fill={i % 2 ? CREAM : c.deep} className="st-tint" />)}
                <path d="M61 102 Q195 132 329 102" fill="none" strokeWidth="1.1" />
                {Array.from({ length: 11 }, (_, i) => { const t = 0.06 + i * 0.088, x = 61 + 268 * t, y = 102 + 60 * t * (1 - t); return i % 2 ? <g key={i}><circle className="st-glow" cx={x} cy={y + 6} r="13" fill="#FFE9A8" stroke="none" /><circle className="st-bulb" cx={x} cy={y + 5.500} r="4.2" strokeWidth="1.1" /></g> : <path key={i} className="st-flag" style={{ animationDelay: `${(i % 3) * 0.4}s` }} d={`M${x - 7} ${y} h14 l-7 12 z`} fill={[MUS, PINK, OLIVE][(i / 2) % 3]} strokeWidth="1.1" />; })}
                <rect x="38" y="222" width="314" height="13" fill={DARK} /><rect x="58" y="235" width="274" height="69" fill={CREAM} />
                {[0, 1, 2, 3].map((i) => <rect key={i} x={76 + i * 68} y="236" width="34" height="67" fill={c.pale} stroke="none" className="st-tint" />)}
                <path d="M148 40 V56 M242 40 V56" /><rect x="40" y="55" width="310" height="13" fill={DARK} />
                <rect x={195 - signW / 2} y="6" width={signW} height="42" rx="9" fill={CREAM} style={{ transition: "all .15s" }} />
                <text x="195" y={27 + fs * 0.36} textAnchor="middle" fontSize={fs} fontWeight="800" fill={INK} stroke="none" data-testid="start-sign">{label}</text>
                {at !== 5 && at !== 3 && shown.map((g, i) => <g key={i}><path d={`M${200 + i * 50} 235 v7`} strokeWidth="1.1" /><rect x={184 + i * 50} y="242" width="32" height="17" fill="#fff" strokeWidth="1.2" /><text x={200 + i * 50} y="254.500" textAnchor="middle" fontSize="11.500" fontWeight="700" fill={INK} stroke="none">₪{g.price}</text></g>)}
              </g>
              {at === 6 && <g transform="translate(195 306)"><g className="st-pop"><path d="M0 -92 C16 -80 32 -78 44 -78 C46 -40 34 -14 0 0 C-34 -14 -46 -40 -44 -78 C-32 -78 -16 -80 0 -92 Z" fill={LAV} stroke={INK} strokeWidth="1.9" strokeLinejoin="round" /><path d="M0 -80 C12 -71 24 -69 34 -69 C35 -39 26 -19 0 -9 C-26 -19 -35 -39 -34 -69 C-24 -69 -12 -71 0 -80 Z" fill={CREAM} stroke={INK} strokeWidth="1.2" /><path d="M0 -25 C-24 -42 -18 -61 -6 -58 Q0 -57 0 -50 Q0 -57 6 -58 C18 -61 24 -42 0 -25 Z" fill={PINK} stroke={INK} strokeWidth="1.5" /></g></g>}
              <g transform="translate(342 345)" aria-hidden><g className="st-friend" data-in={at === 3 || undefined} style={{ "--from": "150px" } as CSSProperties}><g transform="scale(1.08)"><Parent joy={pay === 2} /></g></g></g>
              {at === 3 && pay === 1 && <g transform="translate(300 268)"><g className="st-send"><circle r="13" fill={MUS} stroke={INK} strokeWidth="1.5" /><text y="5" fontSize="14" fontWeight="800" textAnchor="middle" fill={INK}>₪</text></g></g>}
              {FRIENDS.map((f, i) => {
                const inn = at === 4 || at === 5 || at === LAST, done = orders.includes(i);
                return (
                  <g key={f.who} transform={`translate(${f.x} 300)`}>
                    <g className="st-friend" data-in={inn || undefined} style={{ "--from": `${f.from}px`, transitionDelay: inn ? `${i * 0.28}s` : "0s" } as CSSProperties} onClick={() => buy(i)} data-testid={`start-friend-${f.who}`}>
                      <g className={at === LAST || (at === 4 && !done) ? "st-hop" : undefined} style={{ animationDelay: `${i * 0.17}s` }}>
                        <g transform="scale(1.3)"><Actor who={f.who} joy={done || at === LAST} up={at === LAST} /></g>
                        {done && at === 4 && shown[i] && <g transform="translate(0 -36)"><g className="st-pop"><g transform="scale(.8)"><Good k={shown[i].key} /></g></g></g>}
                      </g>
                    </g>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="st-ground shrink-0">
            <div className="relative h-[104px] w-full max-w-md mx-auto px-gutter">
              <div {...cap(0)} className="st-cap px-gutter">
                <label htmlFor="start-name" className="text-[15px] font-bold">איך יקראו לו?</label>
                <input id="start-name" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.currentTarget.blur(); goTo(1); } }} maxLength={40} placeholder="כתבו שם, והוא על השלט" autoComplete="off" enterKeyHint="next" className="field bg-white w-full text-center text-[18px] px-4 py-3 mt-1.5" data-testid="start-name" />
              </div>
              <div {...cap(1)}>
                <div className="grid grid-cols-6 gap-1.5 px-gutter">
                  {GOODS.map((g) => (
                    <button key={g.key} type="button" onClick={() => put(g.key)} aria-pressed={goods.includes(g.key)} className="min-h-[72px] pt-1 pb-1.5 flex flex-col items-center justify-end gap-1 text-[12.5px] font-bold aria-pressed:bg-white" data-testid={`start-good-${g.key}`}>
                      <svg viewBox="-26 -48 52 50" className="w-full max-w-[46px]" aria-hidden><Good k={g.key} /></svg>{g.name}
                    </button>
                  ))}
                </div>
              </div>
              <div {...cap(2)}>
                <div className="flex justify-center gap-2.5">
                  {COLORS.map((x) => (
                    <button key={x.key} type="button" onClick={() => { beep("pop"); setColor(x.key); }} aria-pressed={c.key === x.key} aria-label={x.name} className="w-12 h-12 rounded-full border-[1.5px] border-[#4A3B2F] grid place-items-center" style={{ background: x.deep }} data-testid={`start-color-${x.key}`}>{c.key === x.key && <Icon name="check" size={22} />}</button>
                  ))}
                </div>
                <p className="text-[14.5px] font-bold mt-2" aria-live="polite">{c.name}</p>
              </div>
              <div {...cap(4)} aria-live="polite">
                {last !== undefined && shown[last] ? (
                  <div key={orders.length} className="st-note mx-gutter bg-white text-right px-4 py-3 flex items-center gap-3" data-testid="start-order">
                    <Icon name="bell" size={26} />
                    <p className="text-[15.5px] leading-snug"><b>דינג! הזמנה חדשה</b><br />{FRIENDS[last].name}: {shown[last].name}, ₪{shown[last].price}</p>
                  </div>
                ) : <p className="text-[15.5px]">הם כבר בדרך…</p>}
              </div>
              <div {...cap(5)}><p className="text-[16px] px-gutter">{shown.map((g) => `${g.name} ₪${g.price}`).join(" + ")}</p></div>
              <div {...cap(6)} data-testid="start-safe">
                <p className="text-[15px] font-bold">אז איך מגיעים אליכם?</p>
                <ul className="flex justify-center gap-5 text-[14px] leading-tight mt-2.5">
                  {([["link", "עם הלינק"], ["key", "עם מילת הקוד"], ["search", "עם שם הדוכן"]] as const).map(([k, t]) => <li key={k} className="flex flex-col items-center gap-1.5"><Icon name={k === "key" ? "lock" : k} size={24} />{t}</li>)}
                </ul>
              </div>
              <div {...cap(3)} data-testid="start-pay">
                <p className="text-[15.5px] px-gutter flex items-center justify-center gap-2" aria-live="polite">{pay < 2 && <Icon name={pay ? "hourglass" : "lock"} size={20} />}{["בינתיים הדוכן סגור.", "בודקים שהכסף הגיע. רק אז פותחים.", "עכשיו חברים יכולים להזמין!"][pay]}</p>
                <a href="/story" className="text-[14px] underline min-h-11 inline-flex items-center justify-center" tabIndex={at === 3 ? 0 : -1}>כל הפרטים להורים</a>
              </div>
              <div {...cap(LAST)}><p className="text-[15.5px]">{title && color ? "השם והצבע שבחרתם עוברים איתכם." : title ? "השם שבחרתם עובר איתכם." : color ? "הצבע שבחרתם עובר איתכם." : "הכול ישר מהטלפון."}</p></div>
            </div>
            <div className="px-gutter pb-5 pt-1 w-full max-w-sm mx-auto">
              {at < LAST
                ? shut
                ? <button type="button" onClick={() => { if (!pay) { beep("pop"); setPay(1); } }} disabled={pay === 1} className="btn btn-primary w-full" data-testid="start-parent-pays">{pay ? "רגע, בודקים…" : `הורה משלם ₪${ACTIVATION_PRICE}`}</button>
                : <button type="button" onClick={() => goTo(at + 1)} className={`btn w-full st-next ${night ? "bg-white text-[#262626]" : "btn-primary"}`} data-testid="start-next">{NEXT[at]}</button>
                : <button type="button" onClick={open} className="btn w-full bg-[#F0CE78] text-[#262626] font-bold" data-testid="start-open">לפתוח את הדוכן ←</button>}
            </div>
          </div>
        </div>
      </div>
    </div>
    </>
  );
}
