import HomeStall from "../home-stall";

/**
 * הדוכן מכוסה בבד עם שלט "סגור", עד שמשלמים.
 *
 * מרינה, 17.12.2026: "כרגע הוא סגור, ולעשות כמו כיסוי על הדוכן סגור בגדול
 * עד שמשלמים". אותו איור של הדוכן (השם על השלט נשאר גלוי), ומעליו שכבה
 * באותה מערכת צירים (viewBox 320×222): בד שנופל מהקורה העליונה עד הקרקע,
 * חבל שקושר אותו, ושלט עץ גדול. בתשלום הכיסוי יורד: מסך "הדוכן שלכם באוויר"
 * מציג את הדוכן בלעדיו, עם קונפטי.
 */
export default function ClosedStall({ name, className = "" }: { name: string; className?: string }) {
  return (
    <div className={`relative ${className}`} data-testid="closed-stall">
      <HomeStall name={name} className="w-full block" />
      <svg viewBox="0 0 320 222" className="absolute inset-0 w-full h-full" aria-hidden>
        {/* הבד: עליון ישר על הקורה, צדדים מעט נפתחים, שוליים גליים */}
        <path
          d="M48 54 H272 L278 200 Q262 210 246 200 Q230 210 214 200 Q198 210 182 200 Q166 210 150 200 Q134 210 118 200 Q102 210 86 200 Q70 210 54 200 Q46 206 42 200 Z"
          fill="#CFC3DA"
          stroke="#3B3A36"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        {/* קפלים */}
        {[86, 128, 192, 234].map((x) => (
          <path key={x} d={`M${x} 58 Q${x + 4} 130 ${x - 2} 198`} stroke="#A996BA" strokeWidth="2" fill="none" strokeLinecap="round" />
        ))}
        {/* אור על הבד */}
        <path d="M60 60 H262 L263 72 H59 Z" fill="#E4DBEC" />
        {/* חבל שקושר את הבד, עם קשר באמצע */}
        <path d="M44 118 Q160 132 276 118" stroke="#8A6A4A" strokeWidth="3.5" fill="none" strokeLinecap="round" />
        {/* השלט: לוח עץ תלוי על החבל */}
        <path d="M132 126 L118 140 M188 126 L202 140" stroke="#3B3A36" strokeWidth="2" strokeLinecap="round" />
        <rect x="104" y="138" width="112" height="44" rx="5" fill="#B07D52" stroke="#3B3A36" strokeWidth="2.5" />
        <rect x="110" y="144" width="100" height="32" rx="3" fill="#C9946A" />
        <text x="160" y="169" textAnchor="middle" fontSize="23" fontWeight="800" fill="#2B2A27" fontFamily="Heebo, system-ui, sans-serif">
          סגור
        </text>
        <circle cx="160" cy="125" r="5" fill="#8A6A4A" stroke="#3B3A36" strokeWidth="1.5" />
      </svg>
    </div>
  );
}
