"use client";

import { useRef, useState } from "react";

/** התמונה הרחבה של הדוכן, ובלחיצה הסרטון עצמו (לאורך). שום דבר לא נטען לפני הלחיצה. */
export default function Player({ src, poster, captions, title }: { src: string; poster: string; captions: string; title: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [on, setOn] = useState(false);
  const play = () => { setOn(true); ref.current?.play().catch(() => {}); };
  const end = () => { setOn(false); ref.current?.load(); };
  return (
    <div className="relative" data-testid="guide-video">
      <video ref={ref} src={src} poster={poster} preload="none" playsInline controls={on} onEnded={end} aria-label={title}
        className={`block mx-auto ${on ? "aspect-[9/16] h-[min(78dvh,640px)] max-w-full" : "aspect-video w-full object-cover"}`}>
        <track kind="captions" src={captions} srcLang="he" label="עברית" />
      </video>
      {!on && <button type="button" onClick={play} className="absolute inset-0 w-full" aria-label={`לנגן: ${title}`} data-testid="guide-play" />}
    </div>
  );
}
