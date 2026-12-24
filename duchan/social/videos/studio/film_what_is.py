"""סרטון 1: "מה זה דוכן", מצולם. שבעה שוטים לפי הקריינות (series/duchan-07).
שימוש: film_what_is.py --tex DIR --out DIR --shot A [--still 1.5] [--res 720] [--spp 24] [--from F --to F]"""
import sys, os, argparse, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from stage import *
ap = argparse.ArgumentParser(); A = ap.add_argument
A("--tex"); A("--out"); A("--shot"); A("--still", type=float); A("--res", type=int, default=720); A("--spp", type=int, default=24); A("--start", type=int); A("--end", type=int); A("--step", type=int, default=1)
a = ap.parse_args(); FPS = 24; T = a.tex
SHOTS = {"A": (0, 2.85), "B": (2.85, 4.42), "C": (4.42, 6.38), "D": (6.38, 7.95), "E": (7.95, 9.95), "F": (9.95, 13.02), "G": (13.02, 16.5)}
t0, t1 = SHOTS[a.shot]; f0, f1 = round(t0 * FPS), round(t1 * FPS)
sc = reset(); sc.render.fps = FPS; bpy.context.preferences.edit.keyframe_new_interpolation_type = "LINEAR"
cl = lambda v: max(0., min(1., v)); ease = lambda v: (lambda x: x * x * (3 - 2 * x))(cl(v)); lerp = lambda p, q, k: p + (q - p) * k
S = a.shot
room(T); light(); st, cz = stall(T); st.location = (0, 1.2, 0)
Y = 1.2 - .30; items = {}
def put(k, o, x, y, z, r=0): o.location = (x, y, z); o.rotation_euler[2] = r; items[k] = o
put("strawberry", strawberry(.31), -1.18, Y, cz, .2); put("bao", bao(.33), -.40, Y - .02, cz, .1); put("cheese", cheese(.54), .40, Y + .02, cz, .55); put("bracelet", bracelet(.25), 1.18, Y + .02, cz + .235); items["bracelet"].rotation_euler = (1.25, 0, -.15); box("peg", (.44, .10, .42), (1.19, Y + .14, cz + .20), m_plain("peg", "#f6e6d6", .7), .03, 3, None, (-.30, 0, -.15))
if S in "ABG": put("mushroom", mushroom(.29), -.75, 1.66, 2.15, .15); put("cloud", cloud(.88), .62, 1.66, 2.15, -.1)
if S not in "EF":
    for n, x in ((12, -1.18), (14, -.40), (12, .42), (9, 1.18)): tag(T, n, (x, 1.2 - .862, cz - .275), None, 0)
upd = []                                   # פונקציות שרצות בכל פריים
def key(o, *paths):
    for p in paths: o.keyframe_insert(p, frame=sc.frame_current)

# ── טלפון
ph, pm = phone(); stand = m_wood("standw", "#d9b184", "#b98955", "#8a5c36", "x", 1.6, .5)
if S == "E":
    ph.rotation_euler = (-math.pi / 2, 0, .22); ph.location = (.10, -3.3, .045)
    # שוכב על השולחן, המסך למעלה
    mp, mix = screen(pm, f"{T}/lock-0.png", f"{T}/lock-1.png", 0.0)
    hit = 8.26; pm.p.inputs["Specular IOR Level"].default_value = .18; em = pm.p.inputs["Emission Strength"]; base = ph.location.copy()
    def f(t):
        k = cl((t - hit) / .10); em.default_value = 1.7 * k; em.keyframe_insert("default_value", frame=sc.frame_current)
        mix.inputs[0].default_value = ease((t - hit - .06) / .22); mix.inputs[0].keyframe_insert("default_value", frame=sc.frame_current)
        v = sum(math.exp(-((t - hit - d - .16) / .13) ** 2) for d in (0, .42)); w = t * 2 * math.pi
        ph.location = base + Vector((.012 * math.sin(w * 11) * v, .008 * math.sin(w * 9.3) * v, 0)); ph.rotation_euler[2] = .22 + .012 * math.sin(w * 10.1) * v; key(ph, "location", "rotation_euler")
    upd.append(f)
    s2 = strawberry(.26); s2.location = (-.66, -2.62, .0); s2.rotation_euler = (0, 0, .5); b2 = bracelet(.24, 3); b2.location = (.80, -2.75, 0)
else:
    P = Vector((1.42, -1.55, .10)); ph.location = P; ph.rotation_euler = (-.20, 0, -.10)
    bl = box("stand", (.92, .42, .10), (P.x, P.y + .02, .05), stand, .018, 3, None, (0, 0, -.10)); box("lip", (.92, .05, .085), (P.x - .012, P.y - .125, .132), stand, .012, 3, None, (0, 0, -.10))
    box("back", (.5, .06, .92), (P.x + .02, P.y + .205, .53), stand, .015, 3, None, (-.20, 0, -.10))
    tall = 1500 / 844
    if S == "D": mp, _ = screen(pm, f"{T}/share.png", None)
    else:
        mp, _ = screen(pm, f"{T}/stall-tall.png", None, tall=tall)
        def f(t):
            k = ease((t - 3.25) / 1.0) * .42 if S == "B" else 0; mp.inputs["Location"].default_value = (0, (1 - 1 / tall) * (1 - k), 0); mp.inputs["Location"].keyframe_insert("default_value", frame=sc.frame_current)
        upd.append(f)

# ── סקווישים נוחתים על הדלפק ונמעכים
if S == "C":
    for k, at in (("strawberry", 4.66), ("bao", 5.16), ("cheese", 5.66)):
        o = items[k]; z = cz; o.location[2] = z
        def f(t, o=o, at=at, z=z):
            d = t - at; h = 2.6 * max(0, -d) + 4.9 * max(0, -d) ** 2 * 1.2 if d < 0 else 0; q = 0
            if d >= 0: q = .40 * math.exp(-d * 5.6) * math.cos(d * 19) * min(1, d / .035 + .15)
            else: q = -.07 * cl((h) / .5)
            if d >= 0 and q < 0: h = -q * .28
            o.location[2] = z + h; o.scale = (1 + q * .48, 1 + q * .48, 1 - q * .92); key(o, "location", "scale")
        upd.append(f)

# ── קופה: מטבעות נופלים לצנצנת, בפיזיקה אמיתית
if S in "FG":
    J = Vector((-1.35, -2.6, 0)) if S == "F" else Vector((-1.62, -1.55, 0)); jr = jar(T); jr.location = J; jr.rotation_euler[2] = .12 if S == "F" else .3
    src = coin_mesh(); src.data.transform(Matrix.Diagonal((1, 1, .62, 1))); n = 72 if S == "F" else 40; rng = random.Random(4); coins = []
    for i in range(n):
        o = src if i == 0 else link(bpy.data.objects.new("coin", src.data)); pre = i < (24 if S == "F" else n)
        o.location = J + Vector((rng.uniform(-.26, .26), rng.uniform(-.26, .26), .2 + i * .055 if pre else 2.55 + (i - 24) * .0 + 4)); o.rotation_euler = (rng.uniform(-.6, .6), rng.uniform(-.6, .6), rng.uniform(0, 6)); coins.append(o)
    # גוף התנגשות פשוט: צינור עבה בלי מכסה
    bpy.ops.rigidbody.world_add(); rw = sc.rigidbody_world; col = bpy.data.collections.new("rb"); rw.collection = col; rw.substeps_per_frame = 24; rw.solver_iterations = 30
    prof = [(0, .062), (.50, .068), (.538, .125), (.538, 1.03), (.508, 1.14), (.453, 1.22), (.453, 1.6), (.72, 1.6), (.72, -.1), (0, -.1)]
    hull = lathe("hull", prof, None, 48); hull.location = J; hull.hide_render = True; bpy.context.view_layer.update()
    def rb(o, kind, shape, **k):
        col.objects.link(o); bpy.context.view_layer.objects.active = o; r = o.rigid_body
        r.type = kind; r.collision_shape = shape
        for a_, b_ in k.items(): setattr(r, a_, b_)
    rb(hull, "PASSIVE", "MESH", friction=.4, restitution=.25, use_margin=True, collision_margin=.004)
    for o in coins: rb(o, "ACTIVE", "CYLINDER", mass=.01, friction=.35, restitution=.32, use_margin=True, collision_margin=.003, linear_damping=.02, angular_damping=.05)
    pre = 70; total = pre + (f1 - f0) + 4; sc.frame_start = 1; sc.frame_end = total; rw.point_cache.frame_start = 1; rw.point_cache.frame_end = total; sc.gravity = (0, 0, -32); traj = []
    # כל מטבע מחכה בגובה אחר: באותו גובה הם התנגשו ועפו מחוץ לצנצנת. השחרור מתוזמן לפי ההגעה לפתח (z=1.2)
    hold = lambda k: 3.6 + k * .14
    drop = {24 + k: pre + round((.12 + k * .048 - math.sqrt((hold(k) - 1.2) / 16)) * FPS) for k in range(n - 24)} if S == "F" else {}
    for i, fr in drop.items():
        o = coins[i]; o.rigid_body.kinematic = True; o.rigid_body.keyframe_insert("kinematic", frame=1); o.location = J + Vector((rng.uniform(-.10, .10), rng.uniform(-.10, .10), hold(i - 24))); o.keyframe_insert("location", frame=1); o.keyframe_insert("location", frame=fr)
        o.rigid_body.keyframe_insert("kinematic", frame=fr - 1); o.rigid_body.kinematic = False; o.rigid_body.keyframe_insert("kinematic", frame=fr)
    for fr in range(1, total + 1):
        sc.frame_set(fr); dg = bpy.context.evaluated_depsgraph_get()
        if fr >= pre: traj.append([o.evaluated_get(dg).matrix_world.copy() for o in coins])
    bpy.ops.rigidbody.world_remove()
    for o in coins: o.animation_data_clear(); o.rotation_mode = "QUATERNION"
    def f(t):
        m = traj[max(0, min(len(traj) - 1, sc.frame_current - f0))]
        for i, o in enumerate(coins):
            if S == "G" and sc.frame_current != f0 - 1: continue
            q = m[i].to_quaternion(); q = q if q.dot(o.rotation_quaternion) >= 0 else -q; o.location = m[i].to_translation(); o.rotation_quaternion = q; key(o, "location", "rotation_quaternion")
    upd.append(f)
if S in "AG": bag(T, (2.15, -.55, 0), -.35)
if S == "G":
    cd = m_plain("cardp", "#fbf3e4", .8); c = empty("card", (0, -2.15, 0)); box("cardb", (1.62, .014, .60), (0, 0, .29), cd, .004, 2, c, (-.26, 0, 0)); box("cardk", (1.62, .014, .60), (0, .30, .29), cd, .004, 2, c, (.26, 0, 0)); plane("cardt", 1.36, .537, m_decal("cardt", f"{T}/card.png", .7), c, (0, -.0095, .292), (-.26, 0, 0))
    # קונפטי מנייר
    rng = random.Random(9); cm = [m_plain("cf%d" % i, x, .6) for i, x in enumerate(["#a07cc4", "#f2c94c", "#ef7d86", "#8ec5c0", "#fff6ea", "#b0cfee"])]
    for i in range(150):
        o = mesh("cf", [(-.034, -.05, 0), (.034, -.05, 0), (.034, .05, .006), (-.034, .05, .006)], [(0, 1, 2, 3)], cm[i % 6], False)
        x, y, d, v, p, w = rng.uniform(-2.6, 2.6), rng.uniform(-4.2, 1.6), rng.uniform(0, 1.5), rng.uniform(1.5, 2.3), rng.uniform(0, 6), rng.uniform(4, 9)
        def f(t, o=o, x=x, y=y, d=d, v=v, p=p, w=w):
            u = max(0, t - 13.12 - d); z = 6.4 - v * u - .10 * math.sin(u * w); fl = z < .012; u2 = min(u, 6.39 / v)
            o.location = (x + .22 * math.sin(u2 * w * .5 + p), y + .16 * math.cos(u2 * w * .4 + p), max(.012, z)); o.rotation_euler = (0, 0, p) if fl else (math.sin(u2 * w + p) * 1.3, u2 * w * .8 + p, p); key(o, "location", "rotation_euler")
        upd.append(f)

# ── מצלמה: ביד, עם נשימה קלה ופוקוס שזז
cam = bpy.data.cameras.new("cam"); co = link(bpy.data.objects.new("cam", cam)); sc.camera = co; cam.dof.use_dof = True; cam.sensor_width = 36; cam.dof.aperture_blades = 9; co.rotation_mode = "QUATERNION"
V = Vector; phc = V((1.42, -1.55, .92))
CAM = {  # (מ-, אל, מבט מ-, מבט אל, עדשה, פוקוס מ-, פוקוס אל, צמצם, מתי הפוקוס זז)
    "A": (V((-1.7, -10.6, 3.0)), V((-.25, -8.7, 2.5)), V((.12, 1, 1.72)), V((.05, 1, 1.75)), 39, V((0, .5, 1.6)), V((0, .5, 1.6)), .42, (0, 1)),
    "B": (V((.35, -5.0, 1.50)), V((.75, -4.55, 1.30)), V((1.25, -1.5, 1.05)), V((1.36, -1.55, .92)), 52, V((0, .6, 1.6)), phc, .30, (2.9, 3.4)),
    "C": (V((-1.30, -4.35, 2.35)), V((-.60, -4.15, 2.15)), V((-.42, .8, 1.58)), V((-.38, .8, 1.56)), 47, V((-.6, .72, 1.6)), V((-.3, .72, 1.6)), .36, (4.5, 6)),
    "D": (V((2.55, -4.3, 1.55)), V((2.15, -3.75, 1.28)), V((1.46, -1.55, .95)), V((1.44, -1.55, .92)), 56, phc, phc, .34, (6, 7)),
    "E": (V((.42, -4.85, 2.80)), V((.26, -4.60, 2.50)), V((-.04, -2.55, .02)), V((-.05, -2.48, .02)), 58, V((-.05, -2.6, .05)), V((-.05, -2.6, .05)), .42, (8, 9)),
    "F": (V((-.75, -6.5, 1.85)), V((-1.0, -6.0, 1.55)), V((-1.32, -2.6, .86)), V((-1.34, -2.6, .80)), 50, V((-1.35, -3.15, .7)), V((-1.35, -3.15, .7)), .42, (9, 10)),
    "G": (V((.25, -7.5, 2.15)), V((.05, -9.1, 2.45)), V((0, .2, 1.55)), V((0, .2, 1.72)), 39, V((0, -1.6, 1)), V((0, -.8, 1.2)), .55, (13, 15)),
}[S]
def f(t):
    k = (t - t0) / (t1 - t0); k = lerp(k, ease(k), .55); p, q, l0, l1, lens, d0, d1, fs, (u0, u1) = CAM; w = t * 2 * math.pi
    sh = V((.55 * math.sin(w * .43) + .3 * math.sin(w * 1.13 + 1), 0, .5 * math.sin(w * .37 + 2) + .28 * math.sin(w * .97))) * .018
    co.location = p.lerp(q, k) + sh; look = l0.lerp(l1, k) + V((math.sin(w * .51 + 1), 0, math.sin(w * .61))) * .010
    r = (look - co.location).to_track_quat("-Z", "Y"); co.rotation_quaternion = r if r.dot(co.rotation_quaternion) >= 0 else -r; key(co, "location", "rotation_quaternion")
    fo = d0.lerp(d1, ease((t - u0) / (u1 - u0))); cam.dof.focus_distance = (fo - co.location).dot(r @ V((0, 0, -1))); cam.dof.keyframe_insert("focus_distance", frame=sc.frame_current)
    cam.lens = lens; cam.dof.aperture_fstop = fs
upd.append(f)

r = sc.render; r.engine = "CYCLES"; r.resolution_x = a.res; r.resolution_y = a.res * 16 // 9; c = sc.cycles; c.samples = a.spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .04; c.adaptive_min_samples = 8
c.use_denoising = True; c.denoiser = "OPENIMAGEDENOISE"; c.denoising_input_passes = "RGB_ALBEDO_NORMAL"; c.max_bounces = 14 if S in "FG" else 5; c.diffuse_bounces = 2; c.glossy_bounces = 3; c.transmission_bounces = 14 if S in "FG" else 2; c.transparent_max_bounces = 8; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 4; c.blur_glossy = 1
r.use_persistent_data = True; r.use_motion_blur = a.still is None; r.motion_blur_shutter = .45; sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - High Contrast"; sc.view_settings.exposure = float(os.environ.get("EXP", 0)); r.image_settings.file_format = "JPEG"; r.image_settings.quality = 96
frames = [round(a.still * FPS)] if a.still is not None else range(f0, f1)
for fr in range(f0 - 1, f1 + 2):
    if a.still is not None and fr not in (f0 - 1, frames[0]): continue
    sc.frame_set(fr)
    for u in upd: u(fr / FPS)
os.makedirs(a.out, exist_ok=True); b = time.time()
for fr in list(frames)[(a.start or 0):a.end:a.step]:
    p = f"{a.out}/{S}-still.jpg" if a.still is not None else f"{a.out}/{fr:05d}.jpg"
    if a.still is None and os.path.exists(p): continue
    sc.frame_set(fr); r.filepath = p; bpy.ops.render.render(write_still=True); print("OK", S, fr, round(time.time() - b, 1), flush=True); b = time.time()
