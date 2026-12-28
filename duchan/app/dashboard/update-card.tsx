import Icon from "@/app/icons";
import type { Update, UpdateArt } from "@/lib/updates";

/** הכרטיס של עדכון אחד: ציור, מה חדש, למה, ואיך מגיעים לשם. בחלון ובמסך "מה חדש". */
export default function UpdateCard({ u, titleId }: { u: Update; titleId?: string }) {
  return (
    <div className="text-center">
      <div className="h-[150px] flex items-center justify-center overflow-hidden" style={{ background: BG[u.art] }} aria-hidden>
        <Art kind={u.art} />
      </div>
      <h2 id={titleId} className="text-[21px] font-black leading-tight mt-4">{u.title}</h2>
      <p className="text-[15px] leading-relaxed mt-1.5">{u.what}</p>
      <dl className="mt-3 text-right text-[13.5px] leading-relaxed flex flex-col gap-1">
        <div className="flex gap-2"><dt className="font-bold shrink-0">למה?</dt><dd className="text-[var(--muted)]">{u.why}</dd></div>
        <div className="flex gap-2"><dt className="font-bold shrink-0">איך?</dt><dd className="text-[var(--muted)]">{u.where.join(" ← ")}</dd></div>
      </dl>
    </div>
  );
}

const BG: Record<UpdateArt, string> = { delivery: "#EFE8F5", pin: "#E9EEDC", word: "#FBEBD9", stickers: "#FCE9EE", photos: "#E3EEFA", search: "#EFE8F5", week: "#FBEBD9", guides: "#FBF8F3" };
const wait = (s: number) => ({ animationDelay: `${s}s` });

function Art({ kind }: { kind: UpdateArt }) {
  if (kind === "delivery")
    return (
      <div className="w-[200px] bg-white px-4 py-3 text-[14px] text-right">
        <div className="what-pop flex justify-between" style={wait(0.1)}><span>בלי משלוח</span><span>₪40</span></div>
        <div className="what-pop flex justify-between" style={wait(0.35)}><span>משלוח</span><span>₪30</span></div>
        <div className="what-pop flex justify-between items-baseline font-black border-t border-[var(--line)] mt-1.5 pt-1.5" style={wait(0.65)}>
          <span>ביחד</span><span className="text-[22px] leading-none">₪70</span>
        </div>
      </div>
    );
  if (kind === "pin")
    return (
      <div className="flex flex-col items-center gap-3">
        <span className="what-pop"><Icon name="lock" size={44} /></span>
        <span className="flex gap-2" dir="ltr">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="what-pop w-9 h-11 bg-white border-[1.5px] border-[var(--ink)] grid place-items-center" style={wait(0.2 + i * 0.12)}>
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--ink)]" />
            </span>
          ))}
        </span>
      </div>
    );
  if (kind === "search")
    return (
      <div className="w-[220px] flex flex-col gap-2 text-right text-[14px]">
        <span className="what-pop bg-white border-[1.5px] border-[var(--ink)] px-3 py-2 flex items-center gap-2"><Icon name="search" size={18} />סקוויש</span>
        <span className="what-pop bg-white px-3 py-2 font-bold" style={wait(0.35)}>הדוכן של הסקווישים</span>
      </div>
    );
  if (kind === "week")
    return (
      <div className="flex items-center gap-3">
        {([["cookie", 15, 10], ["gift", 20, 15]] as const).map(([n, was, now], i) => (
          <span key={n} className="what-pop bg-white w-[96px] h-[112px] flex flex-col items-center justify-center gap-1.5" style={wait(0.1 + i * 0.25)}>
            <Icon name={n} size={44} />
            <span className="text-[15px] font-black">₪{now} <s className="text-[12px] font-normal text-[var(--muted)]">₪{was}</s></span>
          </span>
        ))}
      </div>
    );
  if (kind === "guides")
    return <img src="/videos/guides/first-customers.jpg" alt="" width={248} height={140} className="what-pop" />;
  if (kind === "word")
    return (
      <div className="flex flex-col items-center gap-2.5">
        <span className="what-pop bg-white px-5 py-2 text-[15px]" dir="ltr">duchan.app</span>
        <span className="what-pop bg-[var(--ink)] text-white px-5 py-1.5 text-[30px] font-black leading-tight" style={wait(0.3)}>פיל7</span>
      </div>
    );
  if (kind === "stickers")
    return (
      <div className="flex items-center -space-x-3 space-x-reverse">
        {["13-packed", "01-ding", "07-thanks"].map((f, i) => (
          <img key={f} src={`/stickers/${f}.webp`} alt="" width={i === 1 ? 128 : 108} height={i === 1 ? 128 : 108} className="what-pop" style={wait(i * 0.15)} />
        ))}
      </div>
    );
  return (
    <div className="flex items-center gap-2">
      {(["cookie", "gift", "heart"] as const).map((n, i) => (
        <span key={n} className={`what-pop bg-white grid place-items-center ${i === 1 ? "w-[92px] h-[92px]" : "w-[66px] h-[66px]"}`} style={wait(i * 0.15)}>
          <Icon name={n} size={i === 1 ? 52 : 34} />
        </span>
      ))}
    </div>
  );
}
