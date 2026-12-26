"""סאונד, תוויות והרכבה לסרטון "מה זה דוכן, ההסבר" (film_explain.py).
finish_explain.py <תיקיית עבודה: frames2, caps, voice.wav> <תיקיית אודיו: mfun, ding, whoosh, pop> <out.mp4>
הזמנים של הפתיחה הם זמני הסרטון. מהדוכן שנבנה והלאה הם זמני film_explain.py, ונוסף להם OFF. בסוף נחתכת 0.6 שנייה מההתחלה, כי שם השולחן עוד ריק."""
import random, subprocess, sys, wave
import numpy as np
OFF = 125 / 24; SR, DUR, TRIM, VOICE = 48000, 33.5 + OFF, .6, .6
W, A, OUT = sys.argv[1:4]

def load(p):
    r = subprocess.run(["ffmpeg", "-nostdin", "-loglevel", "error", "-i", p, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
    return np.frombuffer(r, "<f4").copy()
def save(n, x):
    w = wave.open(f"{W}/{n}.wav", "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes()); w.close()
db = lambda d: 10 ** (d / 20)
fx = np.zeros(int(DUR * SR)); r = random.Random(5)
def put(s, at, gain, off=OFF):
    i = int((at + off) * SR); s = s[:len(fx) - i]; fx[i:i + len(s)] += s * db(gain)
def tm(d): return np.arange(int(d * SR)) / SR

t = tm(.25); thud = .9 * np.sin(2 * np.pi * (150 - 220 * t) * t) * np.exp(-22 * t)
t = tm(.12); wood = (np.sin(2 * np.pi * 420 * t) * .6 + np.sin(2 * np.pi * 910 * t) * .3) * np.exp(-55 * t)
t = tm(.08); bead = (np.sin(2 * np.pi * 2300 * t) * .5 + np.sin(2 * np.pi * 3900 * t) * .3) * np.exp(-90 * t)
nz = np.random.default_rng(4).normal(size=int(.09 * SR)); t = tm(.09)
shut = nz * .35 * (np.exp(-160 * t) + .8 * np.exp(-160 * np.abs(t - .05)) * (t > .05))
def coin(f=1.):
    t = tm(.3); return sum(g * np.sin(2 * np.pi * h * f * t) * np.exp(-d * t) for g, h, d in ((.5, 3150, 26), (.35, 4720, 34), (.2, 6890, 42), (.15, 2210, 30)))
ding, whoosh, pop = (load(f"{A}/{n}.mp3") for n in ("ding", "whoosh", "pop"))

put(thud, .95, -8, 0); put(thud, 1.62, -8, 0)
for k in range(5): put(wood * .8, 5.0 + k * .15, -13, 0)
put(thud, 6.72, -8, 0)
for k in range(5): put(pop, 8.75 + k * .16, -14, 0)
for k in range(6): put(coin(.94 + .04 * k), 10.42 + k * .14, -12, 0)
for k in range(22): put(bead * r.uniform(.6, 1), 3.2 + k * 1.2 / 22, -17, 0)
for k in range(7): put(wood * r.uniform(.7, 1), 6.25 + k * .2, -11)
for k in range(6): put(pop, 7.75 + k * .13, -19)
[put(pop, 9.18 + k * .10, -14) for k in range(5)]
put(shut, 10.6, -4); put(pop, 12.42, -10); put(pop, 14.42, -9)
put(coin(), 15.62, -10); put(coin(1.08), 15.92, -10)
put(whoosh, 17.5, -10); put(whoosh, 19.3, -18); put(pop, 20.24, -11)
put(ding, 22.7, -7)
put(thud, 24.02, -8); put(pop, 24.62, -10); put(whoosh, 25.7, -19)
for k in range(40): put(coin(r.uniform(.88, 1.15)) * r.uniform(.35, 1), 26.75 + k * .052, -20)
put(pop, 29.45, -10); put(whoosh, 29.5, -17)
save("fx", fx)

# המוזיקה קצרה מהסרטון: חוזרים אחורה בנקודה שבה הקטע הכי דומה לעצמו, כדי שהקצב לא יקפוץ
m = load(f"{A}/mfun.mp3"); env = np.abs(m)[: len(m) // 480 * 480].reshape(-1, 480).mean(1)
need = DUR - len(m) / SR + .1; best = None
for cut in np.arange(14, 24, .05):
    a = env[int(cut * 100) - 200:int(cut * 100) + 200]
    for back in np.arange(need, need + 4.5, .01):
        s = int((cut - back) * 100) - 200
        if s < 0: continue
        b = env[s:s + 400]; c = np.corrcoef(a, b)[0, 1]
        if best is None or c > best[0]: best = (c, cut, back)
c, cut, back = best; print("music loop: similarity %.2f, cut %.2f, back %.2f" % best)
x = int(.06 * SR); i = int(cut * SR); j = int((cut - back) * SR); f = np.linspace(0, 1, x)
m = np.concatenate([m[:i], m[i:i + x] * np.sqrt(1 - f) + m[j:j + x] * np.sqrt(f), m[j + x:]])
save("music", m[-int(DUR * SR):] if len(m) > DUR * SR else m)

caps = [(n, s + OFF, e + OFF, p) for n, s, e, p in [("b", 7.5, 9.7, "t"), ("c", 10.1, 11.4, "b"), ("d", 11.7, 13.55, "b"), ("e", 17.7, 18.9, "t"), ("f", 19.15, 20.95, "b"),
        ("g", 22.6, 23.4, "t"), ("h", 23.7, 26.3, "t"), ("i", 26.9, 28.95, "t")]]; caps = [("a", 1.1, 4.4, "b"), ("k", 4.95, 8.2, "b"), ("l", 8.6, 11.15, "b")] + caps
if len(sys.argv) > 4: caps = eval(open(sys.argv[4]).read())
inp = []; g = "[0]hqdn3d=1.2:1.2:2.5:2.5,scale=1080:1920:flags=lanczos,unsharp=5:5:0.45,noise=alls=3:allf=t,format=yuv420p[v0];"
for k, (n, s, e, pos) in enumerate(caps):
    inp += ["-loop", "1", "-framerate", "24", "-t", str(DUR), "-i", f"{W}/caps/{n}.png"]; y = 1430 if pos == "b" else 110
    g += f"[{k + 4}]format=rgba,fade=t=in:st={s}:d=0.16:alpha=1,fade=t=out:st={e - .16}:d=0.16:alpha=1[c{k}];[v{k}][c{k}]overlay=0:'{y}+26*exp(-14*(t-{s}))':enable='between(t,{s},{e})'[v{k + 1}];"
g += f"[v{len(caps)}]trim={TRIM},setpts=PTS-STARTPTS[v];"
g += f"""[1]aresample=48000,volume=3dB,adelay={int(VOICE * 1000)}:all=1,apad=whole_dur={DUR},asplit[vo][k];
[2]volume=-9.5dB,afade=t=in:st={TRIM}:d=0.15,afade=t=out:st={DUR - 1.2}:d=1.2[m0];[m0][k]sidechaincompress=threshold=0.03:ratio=5:attack=30:release=350[m];
[vo][m][3]amix=inputs=3:normalize=0:duration=first,volume=2.5dB,alimiter=limit=0.89:level=0,atrim={TRIM}:{DUR},asetpts=PTS-STARTPTS[a]"""
subprocess.run(["ffmpeg", "-nostdin", "-loglevel", "error", "-y", "-framerate", "24", "-i", f"{W}/frames2/%05d.jpg", "-i", f"{W}/voice.wav", "-i", f"{W}/music.wav", "-i", f"{W}/fx.wav", *inp,
                "-filter_complex", g, "-map", "[v]", "-map", "[a]", "-t", str(DUR - TRIM), "-c:v", "libx264", "-crf", "18", "-preset", "medium", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", OUT], check=True)
