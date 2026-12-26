"""סרטון 2: "מה זה דוכן", ההסבר המלא. קריינות של 36.1 שניות (היסט 0.6).
שימוש: כמו film_what_is.py. הפתיחה (A סקווישים וצמיד, K עוגיות וחלה, L כולם יחד) בזמני הסרטון.
השוטים B עד J כתובים בזמני הגרסה הראשונה, ונשמרים OFF פריימים מאוחר יותר. הצנצנת (26.6-29.1) היא שוט F מהסרטון הראשון."""
import sys, os, argparse, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from stage import *
ap = argparse.ArgumentParser(); A = ap.add_argument
A("--tex"); A("--out"); A("--shot"); A("--still", type=float); A("--res", type=int, default=720); A("--spp", type=int, default=24); A("--start", type=int); A("--end", type=int); A("--step", type=int, default=1)
a = ap.parse_args(); FPS = 24; T = a.tex
OFF = 125; SHOTS = {"A": (0, 4.6667), "K": (4.6667, 8.4167), "L": (8.4167, 11.3083), "B": (6.1, 9.95), "C": (9.95, 11.5), "D": (11.5, 13.7), "E": (13.7, 19.0), "F": (19.0, 21.1), "G": (21.1, 23.5), "H": (23.5, 26.6), "J": (29.1, 33.5)}
t0, t1 = SHOTS[a.shot]; f0, f1 = round(t0 * FPS), round(t1 * FPS)
sc = reset(); sc.render.fps = FPS; bpy.context.preferences.edit.keyframe_new_interpolation_type = "LINEAR"
cl = lambda v: max(0., min(1., v)); ease = lambda v: (lambda x: x * x * (3 - 2 * x))(cl(v)); lerp = lambda p, q, k: p + (q - p) * k
back = lambda v: (lambda x: 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2)(cl(v))      # נכנס עם קפיצה קטנה
S = a.shot; V = Vector; upd = []; pre = []
def key(o, *paths):
    for p in paths: o.keyframe_insert(p, frame=sc.frame_current)
def pop(o, at, dur=.32, size=1.0):
    def f(t): o.scale = [max(.0001, back((t - at) / dur) * size if t > at else 0)] * 3; key(o, "scale")
    upd.append(f)
def land(o, at, z, h0=2.6, soft=.40):
    """נופל, נמעך וחוזר"""
    def f(t):
        d = t - at; h = h0 * max(0, -d) + 5.9 * max(0, -d) ** 2 if d < 0 else 0; q = 0
        if d >= 0: q = soft * math.exp(-d * 5.6) * math.cos(d * 19) * min(1, d / .035 + .15)
        if d >= 0 and q < 0: h = -q * .28
        o.location[2] = z + h; o.scale = (1 + q * .48, 1 + q * .48, 1 - q * .92); key(o, "location", "scale")
    upd.append(f)

room(T); light(); st = None; Y = 1.2 - .30; cz = 1.305
if S not in "AKL": st, cz = stall(T); st.location = (0, 1.2, 0)
standm = m_wood("standw", "#d9b184", "#b98955", "#8a5c36", "x", 1.6, .5)
def standing(P, rz=-.10, body=None):
    """טלפון על מעמד עץ"""
    n0 = set(bpy.data.materials); ph, pm = phone(); ph.location = P; ph.rotation_euler = (-.20, 0, rz)
    if body:
        for m in set(bpy.data.materials) - n0:
            if m.name.startswith("alu"): next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Base Color"].default_value = hexc(body)
    base = empty("st", P); base.rotation_euler[2] = rz
    box("stand", (.92, .42, .10), (0, .02, -.05), standm, .018, 3, base); box("lip", (.92, .05, .085), (0, -.125, .032), standm, .012, 3, base); box("back", (.5, .06, .92), (0, .205, .43), standm, .015, 3, base, (-.20, 0, 0)); return ph, pm
GOODS = {}; ALLT = [(10, -1.27), (12, -.62), (14, 0), (9, .62), (15, 1.27)]
def on_counter(full=False):
    s = strawberry(.31); s.location = (-1.18 if full else -.62, Y, cz); s.rotation_euler[2] = .2
    c = cookies(.27)[0]; h = challah(.66)
    if full: c.location = (-.72, 1.60, 2.15); h.location = (.66, 1.60, 2.15); bu = butter(T, .58); bu.location = (.40, Y, cz)
    else: c.location = (-1.27, Y, cz); h.location = (1.27, Y, cz); h.rotation_euler[2] = .12; bu = butter(T, .56); bu.location = (0, Y - .05, cz); bu.rotation_euler[2] = -.12
    GOODS.update(c=c, h=h, bu=bu)
    b = bracelet(.25); b.location = (1.18 if full else .62, Y + .02, cz + .235); b.rotation_euler = (1.25, 0, -.15)
    x = b.location.x; pg = box("peg", (.44, .10, .42), (x + .01, Y + .14, cz + .20), m_plain("peg", "#f6e6d6", .7), .03, 3, None, (-.30, 0, -.15)); return s, b, pg
def tags(L):
    for n, x in L: tag(T, n, (x, 1.2 - .862, cz - .275), None, 0)
CAM = None

if S == "A":                                                   # ── תות נוחת, וצמיד מושחל חרוז אחרי חרוז
    s = strawberry(.36); s.location = (-.60, -2.25, 0); s.rotation_euler[2] = .25; land(s, .95, 0, 3.0)
    bu = butter(T, .92); bu.location = (.42, -2.02, 0); bu.rotation_euler[2] = -.16; land(bu, 1.62, 0, 3.0, .34)
    b = bracelet(.33); b.location = (.36, -2.86, 0); beads = [c for c in b.children]
    for i, c in enumerate(beads):
        z = c.location[2]; at = 3.15 + i * .046
        def f(t, c=c, z=z, at=at):
            d = at - t; c.location[2] = z + (2.4 * d + 5 * d * d if d > 0 else .05 * abs(math.sin((t - at) * 20)) * math.exp(-(t - at) * 11)); key(c, "location")
        upd.append(f)
    CAM = (V((-.50, -6.6, 1.95)), V((.12, -6.3, 1.75)), V((-.10, -2.3, .42)), V((-.06, -2.35, .34)), 39, V((-.3, -2.4, .4)), V((.1, -2.6, .2)), .50, (2.7, 3.6))
if S == "K":                                                   # ── עוגיות נערמות על צלחת, וחלה נוחתת
    c, L = cookies(.46); c.location = (-.52, -2.45, 0); c.rotation_euler[2] = .3
    for i, o in enumerate(L):
        z = o.location[2]; at = 5.0 + i * .15
        def f(t, o=o, z=z, at=at):
            d = at - t; o.location[2] = z + (2.2 * d + 5 * d * d if d > 0 else .05 * abs(math.sin((t - at) * 18)) * math.exp(-(t - at) * 10)); key(o, "location")
        upd.append(f)
    h = challah(1.12); h.location = (.42, -1.95, 0); h.rotation_euler[2] = .28; land(h, 6.72, 0, 2.6, .10)
    CAM = (V((-.75, -6.2, 2.15)), V((.10, -6.1, 1.95)), V((-.32, -2.3, .30)), V((-.02, -2.2, .28)), 37, V((-.5, -2.7, .1)), V((.3, -2.2, .2)), .50, (6.4, 7.0))
if S in "LB":                                                  # ── כל המוצרים על השולחן (באותם מקומות גם כשהדוכן נבנה)
    SRC = {"c": V((-1.12, -2.55, 0)), "s": V((-.60, -1.95, 0)), "bu": V((.02, -2.60, 0)), "b": V((.42, -2.05, .02)), "h": V((1.02, -2.50, 0))}
if S == "L":
    s = strawberry(.31); c = cookies(.27)[0]; bu = butter(T, .56); b = bracelet(.25); h = challah(.66)
    for o, k in ((c, "c"), (s, "s"), (bu, "bu"), (b, "b"), (h, "h")): o.location = SRC[k]
    s.rotation_euler[2] = .2; bu.rotation_euler[2] = -.12; h.rotation_euler[2] = .12
    for i, (n, x, y) in enumerate(((10, -1.12, -3.02), (12, -.60, -2.35), (14, .02, -3.06), (9, .46, -2.42), (15, 1.02, -3.0))): pop(tag(T, n, (x, y, 0)), 8.75 + i * .16, .26)
    g = coin_mesh()
    for i, (x, y, at) in enumerate(((-.72, -3.25, 10.42), (-.34, -3.36, 10.56), (.40, -3.38, 10.70), (.74, -3.22, 10.84), (.02, -3.50, 10.98), (.10, -3.42, 11.10))):
        o = g if i == 0 else link(bpy.data.objects.new("coin", g.data)); z0 = .025 + (.035 if i == 5 else 0)
        def f(t, o=o, x=x, y=y, at=at, i=i, z0=z0):
            d = at - t; h_ = 3 * d + 6 * d * d if d > 0 else .08 * abs(math.sin(-d * 13)) * math.exp(d * 7); r = max(0, d) * 9 + (.3 * math.exp(d * 6) * math.sin(-d * 22) if d < 0 else 0); o.location = (x, y, z0 + h_); o.rotation_euler = (r, r * .4, .5 + i); key(o, "location", "rotation_euler")
        upd.append(f)
    CAM = (V((.55, -7.6, 2.75)), V((-.10, -7.2, 2.55)), V((-.02, -2.4, .34)), V((-.05, -2.5, .30)), 35, V((0, -2.6, .2)), V((0, -2.8, .15)), .9, (10, 10.6))
if S == "B":                                                   # ── הדוכן נבנה מסביב
    order = {"floor": 0, "post": .10, "shelfin": .45, "railf": .55, "rail": .50, "counter": .70, "skirt": 1.0, "awn": 1.30, "signroot": 2.15, "fline": 2.40, "flag": 2.45}; cnt = {}
    for o in st.children:
        n = o.name.split(".")[0]; k = cnt.get(n, 0); cnt[n] = k + 1; at = 6.22 + order.get(n, 1) + k * (.075 if n in ("awn", "post") else .03); base = o.location.copy(); up = 2.6 if n != "skirt" else 0
        def f(t, o=o, at=at, base=base, up=up):
            k = (t - at) / .34; o.scale = [1 if k > 0 else .0001] * 3
            if not up: o.scale = (1, 1, max(.0001, back(k)) if k > 0 else .0001)
            o.location = base + V((0, 0, up * (1 - back(k)))); key(o, "location", "scale")
        upd.append(f)
    s, b, pg = on_counter(); pg.scale = (1, 1, 1); pop(pg, 9.0, .25)
    for o, src, at in ((GOODS["c"], SRC["c"], 8.62), (s, SRC["s"], 8.72), (GOODS["bu"], SRC["bu"], 8.82), (b, SRC["b"], 8.92), (GOODS["h"], SRC["h"], 9.02)):
        dst = o.location.copy(); r1 = o.rotation_euler.copy(); r0 = Euler((0, 0, r1[2]))
        def f(t, o=o, src=src, dst=dst, at=at, r0=r0, r1=r1):
            k = ease((t - at) / .62); o.location = src.lerp(dst, k) + V((0, 0, 1.5 * math.sin(math.pi * k))); o.rotation_euler = [lerp(p, q, k) for p, q in zip(r0, r1)]
            d = t - at - .60; q = .34 * math.exp(-d * 6) * math.cos(d * 19) if d > 0 and o in (s, GOODS["bu"]) else 0; o.scale = (1 + q * .48, 1 + q * .48, 1 - q * .92); key(o, "location", "rotation_euler", "scale")
        upd.append(f)
    CAM = (V((-1.5, -10.0, 2.9)), V((-.15, -9.1, 2.5)), V((0, .6, 1.45)), V((0, 1, 1.72)), 39, V((0, -.6, 1.2)), V((0, .4, 1.6)), .5, (6, 9))
if S == "C":                                                   # ── מצלמים
    s, b, pg = on_counter(); s.location.x = -.78; b.location.x = 1.25; pg.location.x = 1.26; GOODS["c"].location.x = -1.42; GOODS["bu"].location.x = -.02; GOODS["h"].scale = (.0001,) * 3; tags([(10, -1.42), (12, -.78), (14, -.02), (9, 1.25)])
    ph, pm = phone(); mp, _ = screen(pm, f"{T}/camera.png", None); em = pm.p.inputs["Emission Strength"]; shot = 10.62
    fl = bpy.data.lights.new("flash", "AREA"); fl.size = .5; fl.color = (1, .97, .92); flo = link(bpy.data.objects.new("flash", fl)); flo.location = (.05, -.75, 2.75); flo.rotation_euler = (V((-.7, Y, 1.6)) - flo.location).to_track_quat("-Z", "Y").to_euler()
    def f(t):
        k = ease((t - 9.95) / .5); w = t * 6.28; ph.location = (lerp(.45, .17, k), -.95, 1.30 + .012 * math.sin(w * .8)); ph.rotation_euler = (-.05, .03 * math.sin(w * .5), lerp(.30, .16, k)); key(ph, "location", "rotation_euler")
        d = t - shot; p = math.exp(-(d / .09) ** 2) if d > -.2 else 0; em.default_value = .86 + 5 * p; em.keyframe_insert("default_value", frame=sc.frame_current); fl.energy = 520 * p; fl.keyframe_insert("energy", frame=sc.frame_current)
        q = .10 * math.exp(-max(0, d) * 7) * math.sin(max(0, d) * 24); s.scale = (1 - q, 1 - q, 1 + q); key(s, "scale")
    upd.append(f)
    CAM = (V((-.16, -5.5, 2.45)), V((-.18, -5.1, 2.32)), V((-.20, 0, 1.95)), V((-.22, 0, 1.93)), 46, V((-.7, .7, 1.6)), V((.3, -1.0, 2.0)), .42, (10.75, 11.15))
if S == "D":                                                   # ── שם ומחיר, והוא בדוכן
    on_counter(); tags(ALLT); ph, pm = standing(V((.30, -2.0, .10)), -.06); mp, mix = screen(pm, f"{T}/editor.png", f"{T}/stall2.png")
    def f(t): mix.inputs[0].default_value = ease((t - 12.42) / .16); mix.inputs[0].keyframe_insert("default_value", frame=sc.frame_current)
    upd.append(f); CAM = (V((.95, -4.75, 1.50)), V((.62, -4.25, 1.22)), V((.31, -2.0, .92)), V((.30, -2.0, .90)), 58, V((.3, -2.05, .9)), V((.3, -2.05, .9)), 1.6, (12, 13))
if S == "E":                                                   # ── מכוסה בבד, ההורים מאשרים, והבד עף
    on_counter(); tags(ALLT); lil = m_fabric("sheet", "#b79bdc", 120)
    cache = os.path.join(T, "cloth.npz"); NX, NY = 134, 116                # מ-cloth.py
    fs = [(j * NX + i, j * NX + i + 1, (j + 1) * NX + i + 1, (j + 1) * NX + i) for j in range(NY - 1) for i in range(NX - 1)]
    P0 = np.load(cache)["co"]; cl_ = mesh("cloth", P0, fs, lil); so = cl_.modifiers.new("s", "SOLIDIFY"); so.thickness = .022; cl_.modifiers.new("ss", "SUBSURF").render_levels = 1
    ap_ = np.array([0, .45, 4.2]); dist = np.linalg.norm(P0 - ap_, axis=1); go = 17.62
    note = empty("note"); nb = box("nb", (1.35, .035, .58), (0, 0, 0), m_wood("nbw", "#efd3a6", "#dcb47f", "#b98a56", "x", .8, .5), .02, 3, note); plane("nt", 1.05, .44, m_decal("nt", f"{T}/soon.png", .6), note, (0, -.022, 0))
    fr_ = np.where((np.abs(P0[:, 0]) < .72) & (np.abs(P0[:, 2] - 2.05) < .34) & (P0[:, 1] < .6))[0]; yf = float(P0[fr_, 1].min()) if len(fr_) else -.4; iv = int(fr_[np.argmin(P0[fr_, 1])]) if len(fr_) else 0
    def shape(t):
        u = np.clip(t - go - dist * .040, 0, None); k = u[:, None]; Q = P0.copy(); g = np.clip((u - .10) * 1.7, 0, 1)[:, None] ** 1.3
        Q[:, :2] = P0[:, :2] * (1 - .72 * g) + ap_[:2] * .72 * g; Q[:, 2] += 3.4 * u + 10.5 * u ** 2; Q[:, 0] += 1.9 * u ** 2; Q[:, 0] += .10 * g[:, 0] * np.sin(P0[:, 2] * 5 + t * 14); Q[:, 1] += .10 * g[:, 0] * np.cos(P0[:, 0] * 5 + t * 12); return Q
    def f(t):
        Q = shape(t); cl_.data.vertices.foreach_set("co", Q.ravel()); cl_.data.update(); note.location = (0, Q[iv, 1] - .06, 2.05 + Q[iv, 2] - P0[iv, 2]); note.rotation_euler = (-.04 - 1.2 * max(0, t - go), .02 * math.sin(t * 2), 0)
    pre.append(f); upd.append(lambda t: None)
    cd = m_plain("cardp", "#fbf3e4", .8); c = empty("card", (-.66, -2.75, 0)); c.rotation_euler[2] = .16; box("cardb", (1.62, .016, 1.12), (0, 0, .54), cd, .004, 2, c, (-.20, 0, 0)); box("cardk", (1.62, .016, 1.1), (0, .42, .53), cd, .004, 2, c, (.20, 0, 0)); plane("cardt", 1.44, .975, m_decal("cardt", f"{T}/consent.png", .7), c, (0, -.012, .55), (-.20, 0, 0))
    ck = empty("ck", (.66, -.16, 1.06)); ck.parent = c; ck.rotation_euler = (-.20, 0, 0); plane("ckp", .46, .46, m_decal("ckp", f"{T}/check.png", .4), ck); pop(ck, 14.42, .34)
    g = coin_mesh(); g.scale = (1.5, 1.5, 1.5)
    for i, (x, at) in enumerate(((.62, 15.62), (1.0, 15.92))):
        o = g if i == 0 else link(bpy.data.objects.new("coin", g.data)); 
        def f(t, o=o, x=x, at=at, i=i):
            d = at - t; o.scale = (1.5,) * 3; h = 3 * d + 6 * d * d if d > 0 else .10 * abs(math.sin(-d * 13)) * math.exp(d * 7); o.location = (x, -3.0 + i * .16, .032 + h); r = max(0, d) * 9 + (.35 * math.exp(d * 6) * math.sin(-d * 22) if d < 0 else 0); o.rotation_euler = (r, r * .4, .5 + i); key(o, "location", "rotation_euler", "scale")
        upd.append(f)
    CAM = (V((-.55, -8.6, 2.35)), V((.05, -9.0, 2.45)), V((-.15, .2, 1.52)), V((0, .5, 1.70)), 39, V((-1.0, -2.4, .7)), V((0, .1, 1.7)), .75, (16.9, 17.6))
if S == "F":                                                   # ── לינק עובר מטלפון לטלפון
    on_counter(); tags(ALLT)
    p1, m1 = standing(V((-.52, -2.1, .10)), .14); screen(m1, f"{T}/share.png"); p2, m2 = standing(V((.54, -2.0, .10)), -.14, "#e79aa8"); _, mx = screen(m2, f"{T}/lock2-0.png", f"{T}/stall2.png")
    pl = empty("plane"); pm_ = m_plain("paper", "#ffffff", .7); mesh("pl", [(0, -.24, 0), (-.17, .20, .035), (-.02, .16, .0), (0, .16, -.085), (.02, .16, .0), (.17, .20, .035)], [(0, 2, 1), (0, 3, 2), (0, 4, 3), (0, 5, 4)], pm_, False, pl).modifiers.new("s", "SOLIDIFY").thickness = .005
    pts = [V((-.52, -2.35, 1.05)), V((-.65, -3.0, 1.85)), V((.25, -3.05, 2.35)), V((.54, -2.22, 1.10))]
    def bz(k): return pts[0] * (1 - k) ** 3 + pts[1] * 3 * k * (1 - k) ** 2 + pts[2] * 3 * k * k * (1 - k) + pts[3] * k ** 3
    def f(t):
        k = ease((t - 19.30) / .95); p = bz(k); d = (bz(min(1, k + .02)) - bz(max(0, k - .02))); pl.location = p; pl.rotation_mode = "QUATERNION"; pl.rotation_quaternion = d.to_track_quat("-Y", "Z") if d.length > 1e-5 else pl.rotation_quaternion
        s_ = cl((t - 19.26) / .12) * cl((20.30 - t) / .10); pl.scale = [max(.0001, s_)] * 3; key(pl, "location", "rotation_quaternion", "scale")
        mx.inputs[0].default_value = ease((t - 20.24) / .14); mx.inputs[0].keyframe_insert("default_value", frame=sc.frame_current)
    upd.append(f); CAM = (V((-.25, -6.9, 2.0)), V((.12, -6.5, 1.8)), V((-.01, -2.05, 1.0)), V((.03, -2.05, .98)), 46, V((-.3, -2.2, .9)), V((.5, -2.15, .9)), .55, (19.8, 20.3))
if S == "G":                                                   # ── דינג
    ph, pm = phone(); ph.rotation_euler = (-math.pi / 2, 0, .16); ph.location = (.06, -3.3, .045); mp, mix = screen(pm, f"{T}/lock2-0.png", f"{T}/lock2-1.png", 0.0)
    hit = 22.72; pm.p.inputs["Specular IOR Level"].default_value = .18; em = pm.p.inputs["Emission Strength"]; base = ph.location.copy()
    def f(t):
        k = cl((t - hit) / .10); em.default_value = 1.7 * k; em.keyframe_insert("default_value", frame=sc.frame_current); mix.inputs[0].default_value = ease((t - hit - .04) / .16); mix.inputs[0].keyframe_insert("default_value", frame=sc.frame_current)
        v = sum(math.exp(-((t - hit - d - .14) / .13) ** 2) for d in (0, .40)); w = t * 2 * math.pi; ph.location = base + V((.012 * math.sin(w * 11) * v, .008 * math.sin(w * 9.3) * v, 0)); ph.rotation_euler[2] = .16 + .012 * math.sin(w * 10.1) * v; key(ph, "location", "rotation_euler")
    upd.append(f); s2 = strawberry(.26); s2.location = (-.66, -2.30, 0); s2.rotation_euler = (0, 0, .5); b2 = bracelet(.24, 3); b2.location = (.80, -2.75, 0)
    def f(t):                                                  # התות קופץ משמחה
        d = t - hit - .18; h = .28 * abs(math.sin(d * 9)) * math.exp(-d * 2.6) if d > 0 else 0; s2.location[2] = h; key(s2, "location")
    upd.append(f); CAM = (V((.30, -5.35, 3.05)), V((.12, -5.0, 2.65)), V((-.06, -2.50, .05)), V((-.05, -2.46, .05)), 54, V((-.05, -2.6, .05)), V((-.05, -2.6, .05)), 1.4, (22, 23))
if S == "H":                                                   # ── אורזים
    on_counter()[0].scale = (.0001,) * 3; tags(ALLT); bg = bag(T, (0, -2.3, 0), .10); B0 = 1.34
    for c in bg.children:
        if c.name.split(".")[0] in ("stk", "hrt"): c.hide_render = True
    s = strawberry(.27); s.rotation_euler = (0, 0, .4)
    def f(t):
        d = 24.02 - t; s.location = (0, -2.3, .06 + (2.6 * d + 6 * d * d if d > 0 else 0)); key(s, "location")
        q = .13 * math.exp(-max(0, -d) * 6) * math.sin(max(0, -d) * 20) if d < 0 else 0; e = t - 24.72; q2 = .05 * math.exp(-e * 8) * math.sin(e * 30) if e > 0 else 0
        g = max(0, t - 25.75); x = 5.2 * g ** 2; bg.scale = (B0 * (1 + q * .5), B0 * (1 + q * .5), B0 * (1 - q)); bg.location = (x, -2.3, .10 * abs(math.sin(g * 11)) if g > 0 else 0); bg.rotation_euler = (q2, .10 * min(1, g * 3), .10); key(bg, "scale", "location", "rotation_euler"); s.location[0] = x; key(s, "location")
    upd.append(f); sk = empty("sk", (0, -.27, .56)); sk.parent = bg; plane("skp", .84, .84, m_decal("skp", f"{T}/packed.png", .45), sk)
    def f(t): k = cl((t - 24.55) / .20); z = 1 + 1.6 * (1 - k); sk.scale = [z if t > 24.55 else .0001] * 3; sk.location = (0, -.27 - .9 * (1 - k), .56); sk.rotation_euler = (0, .10 + .5 * (1 - k), 0); key(sk, "scale", "location", "rotation_euler")
    upd.append(f); CAM = (V((-.75, -7.0, 2.55)), V((-.10, -6.6, 2.15)), V((0, -2.3, .98)), V((.05, -2.3, .90)), 48, V((0, -2.6, .7)), V((0, -2.6, .7)), .42, (24, 25))
if S == "J":                                                   # ── דוכן מלא, התות נמכר
    s, b, pg = on_counter(True); s.scale = (.0001,) * 3
    for o, x, r in ((bao(.33), -.40, .1),): o.location = (x, Y, cz); o.rotation_euler[2] = r
    for o, x, r in ((mushroom(.29), -.08, .15),): o.location = (x, 1.66, 2.15); o.rotation_euler[2] = r
    tags([(12, -1.18), (15, -.40), (14, .40), (9, 1.18)]); so_ = empty("sold", (-1.18, Y - .18, cz + .26)); plane("soldp", .80, .38, m_decal("soldp", f"{T}/sold.png", .5), so_); box("soldl", (.04, .04, .20), (0, .02, -.17), standm, .008, 2, so_); pop(so_, 29.45, .30)
    ph, pm = standing(V((1.42, -1.55, .10)), -.10); screen(pm, f"{T}/stall2.png")
    cd = m_plain("cardp", "#fbf3e4", .8); c = empty("card", (-.10, -2.15, 0)); box("cardb", (1.62, .014, .60), (0, 0, .29), cd, .004, 2, c, (-.26, 0, 0)); box("cardk", (1.62, .014, .60), (0, .30, .29), cd, .004, 2, c, (.26, 0, 0)); plane("cardt", 1.36, .537, m_decal("cardt", f"{T}/card.png", .7), c, (0, -.0095, .292), (-.26, 0, 0))
    rng = random.Random(9); cm = [m_plain("cf%d" % i, x, .6) for i, x in enumerate(["#a07cc4", "#f2c94c", "#ef7d86", "#8ec5c0", "#fff6ea", "#b0cfee"])]
    for i in range(170):
        o = mesh("cf", [(-.034, -.05, 0), (.034, -.05, 0), (.034, .05, .006), (-.034, .05, .006)], [(0, 1, 2, 3)], cm[i % 6], False)
        x, y, d, v, p, w = rng.uniform(-2.6, 2.6), rng.uniform(-4.2, 1.6), rng.uniform(0, 2.2), rng.uniform(1.5, 2.3), rng.uniform(0, 6), rng.uniform(4, 9)
        def f(t, o=o, x=x, y=y, d=d, v=v, p=p, w=w):
            u = max(0, t - 29.5 - d); z = 6.4 - v * u - .10 * math.sin(u * w); fl = z < .012; u2 = min(u, 6.39 / v)
            o.location = (x + .22 * math.sin(u2 * w * .5 + p), y + .16 * math.cos(u2 * w * .4 + p), max(.012, z)); o.rotation_euler = (0, 0, p) if fl else (math.sin(u2 * w + p) * 1.3, u2 * w * .8 + p, p); key(o, "location", "rotation_euler")
        upd.append(f)
    CAM = (V((-1.05, -6.4, 2.25)), V((.05, -9.1, 2.45)), V((-.55, .4, 1.62)), V((0, .2, 1.72)), 39, V((-.8, .4, 1.6)), V((0, -.8, 1.2)), .55, (30, 32))

# ── מצלמה: ביד, עם נשימה קלה ופוקוס שזז
cam = bpy.data.cameras.new("cam"); co = link(bpy.data.objects.new("cam", cam)); sc.camera = co; cam.dof.use_dof = True; cam.sensor_width = 36; cam.dof.aperture_blades = 9; co.rotation_mode = "QUATERNION"
def f(t):
    k = (t - t0) / (t1 - t0); k = lerp(k, ease(k), .55); p, q, l0, l1, lens, d0, d1, fs, (u0, u1) = CAM; w = t * 2 * math.pi
    sh = V((.55 * math.sin(w * .43) + .3 * math.sin(w * 1.13 + 1), 0, .5 * math.sin(w * .37 + 2) + .28 * math.sin(w * .97))) * .018
    co.location = p.lerp(q, k) + sh; look = l0.lerp(l1, k) + V((math.sin(w * .51 + 1), 0, math.sin(w * .61))) * .010
    r = (look - co.location).to_track_quat("-Z", "Y"); co.rotation_quaternion = r if r.dot(co.rotation_quaternion) >= 0 else -r; key(co, "location", "rotation_quaternion")
    fo = d0.lerp(d1, ease((t - u0) / (u1 - u0))); cam.dof.focus_distance = (fo - co.location).dot(r @ V((0, 0, -1))); cam.dof.keyframe_insert("focus_distance", frame=sc.frame_current)
    cam.lens = lens; cam.dof.aperture_fstop = fs
upd.append(f)

r = sc.render; r.engine = "CYCLES"; r.resolution_x = a.res; r.resolution_y = a.res * 16 // 9; c = sc.cycles; c.samples = a.spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .04; c.adaptive_min_samples = 8
c.use_denoising = True; c.denoiser = "OPENIMAGEDENOISE"; c.denoising_input_passes = "RGB_ALBEDO_NORMAL"; c.max_bounces = 14 if S == "Z" else 5; c.diffuse_bounces = 2; c.glossy_bounces = 3; c.transmission_bounces = 14 if S == "Z" else 2; c.transparent_max_bounces = 8; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 4; c.blur_glossy = 1
r.use_persistent_data = True; r.use_motion_blur = a.still is None; r.motion_blur_shutter = .45; sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - High Contrast"; sc.view_settings.exposure = float(os.environ.get("EXP", 0)); r.image_settings.file_format = "JPEG"; r.image_settings.quality = 96
frames = [round(a.still * FPS)] if a.still is not None else range(f0, f1)
for fr in range(f0 - 1, f1 + 2):
    if a.still is not None and fr not in (f0 - 1, frames[0]): continue
    sc.frame_set(fr)
    for u in upd: u(fr / FPS)
os.makedirs(a.out, exist_ok=True); b = time.time()
for fr in list(frames)[(a.start or 0):a.end:a.step]:
    p = f"{a.out}/{S}-still.jpg" if a.still is not None else f"{a.out}/{fr + (0 if S in 'AKL' else OFF):05d}.jpg"
    if a.still is None and os.path.exists(p): continue
    sc.frame_set(fr)
    for g in pre: g(fr / FPS)
    r.filepath = p; bpy.ops.render.render(write_still=True); print("OK", S, fr, round(time.time() - b, 1), flush=True); b = time.time()
