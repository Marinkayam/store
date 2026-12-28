/** שני צלילים קטנים, רק אחרי לחיצה. בלי קבצים. */
let ctx: AudioContext | null = null;
function tone(f: number, to: number, at: number, len: number, vol: number) {
  const o = ctx!.createOscillator(), g = ctx!.createGain(), t = ctx!.currentTime + at;
  o.type = "sine"; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(ctx!.destination); o.start(t); o.stop(t + len);
}
export function play(kind: "pop" | "ding") {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") ctx.resume();
    if (kind === "pop") tone(330, 660, 0, 0.1, 0.12);
    else { tone(1175, 1175, 0, 0.5, 0.12); tone(1568, 1568, 0.11, 0.7, 0.1); }
  } catch { /* בלי שמע */ }
}
