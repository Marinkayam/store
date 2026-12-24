"""צלילי הסט: מכה רכה של סקוויש ומטבעות לצנצנת, לפי הזמנים ב-film_what_is.py. sounds.py <תיקיית פלט>"""
import random, sys, wave
import numpy as np
SR = 48000; OUT = sys.argv[1]

def save(name, x):
    w = wave.open(f"{OUT}/{name}.wav", "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((x * 32767).astype("<i2").tobytes())

t = np.arange(int(.25 * SR)) / SR
save("thud", .9 * np.sin(2 * np.pi * (150 - 220 * t) * t) * np.exp(-22 * t))

x = np.zeros(int(16.5 * SR)); r = random.Random(3)
for k in range(48):
    t0 = 9.95 + .12 + k * .048 + .09 + r.uniform(-.01, .01); f = r.uniform(.88, 1.15); a = r.uniform(.35, 1)
    t = np.arange(int(.3 * SR)) / SR; i = int(t0 * SR)
    x[i:i + len(t)] += a * sum(g * np.sin(2 * np.pi * h * f * t) * np.exp(-d * t) for g, h, d in ((.5, 3150, 26), (.35, 4720, 34), (.2, 6890, 42), (.15, 2210, 30)))
save("coins", x / np.abs(x).max() * .5)
