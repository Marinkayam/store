"""הסט: חדר, שולחן, דוכן קטן, טלפון, קופה ותאורת חלון."""
import os
from kit import *

def room(tex):
    """שולחן עץ, קיר, מדף מטושטש, עציץ, שרשרת אורות וחלון שמטיל אור"""
    oak = m_wood("oak", "#dcb88f", "#cda376", "#a97b50", "x", 1.25, .40, .22)
    for i in range(13): box(f"plank{i}", (16, 1.52, .3), (0, -12.41 + i * 1.535, -.15), oak, .012, 2)
    wall = N("wall"); v = wall.coords(); wall.set(Base_Color=hexc("#e9dccb"), Roughness=.9); wall.bump(wall.noise(v, 9, 6, .6), .12, .02)
    box("wall", (30, .2, 16), (0, 8.6, 5), wall.m, 0)
    pine = m_wood("shelf", "#e3c49b", "#cfa674", "#a3774a", "x", .7, .5)
    box("shelf", (9, 1.0, .16), (1.2, 8.0, 3.55), pine, .02)
    rng = random.Random(5)
    x = -2.7
    for w, h, c in [(.32, 1.3, "#7d6aa5"), (.26, 1.5, "#e7b65c"), (.36, 1.2, "#d98d95"), (.24, 1.42, "#6f9a94"), (.3, 1.25, "#efe5d6"), (.34, 1.55, "#5d5a86"), (.27, 1.3, "#d9774f")]:
        box("book", (w, .8, h), (x + w / 2, 8.0, 3.63 + h / 2), m_plain("bk", c, .7), .02); x += w + .015
    pot = lathe("pot", [(0, 0), (.42, 0), (.46, .05), (.55, .75), (.58, .8), (.53, .82), (.5, .72), (0, .7)], m_plain("pot", "#c9785a", .7)); pot.location = (3.9, 8.0, 3.63)
    leaf = m_plain("lf", "#4c7d4a", .5, sss=.2)
    for i in range(34):
        a = rng.uniform(0, 6.28); r = rng.uniform(.1, .95); sphere("lf", .2, (3.9 + r * math.cos(a), 8.0 + r * .7 * math.sin(a), 4.4 + rng.uniform(.0, 1.25) * (1.15 - r * .6)), (1.5, .8, .18), leaf, None, 14, (rng.uniform(-1, 1), rng.uniform(-1, 1), a))
    # שרשרת אורות
    bulb = N("bulb"); bulb.set(Base_Color=(1, .8, .5, 1), Emission_Color=(1, .62, .28, 1), Emission_Strength=26.0)
    pts = []
    for s in range(4):
        x0 = -6.4 + s * 3.4
        for i in range(12): t = i / 12; pts.append((x0 + t * 3.4, 8.3, 7.0 - .95 * (1 - (2 * t - 1) ** 2)))
    tube("wire", pts, .018, m_plain("wire", "#5a4636", .6), res=2)
    for i, p in enumerate(pts): sphere("bulb", .062, (p[0], p[1] - .02, p[2] - .08), (1, 1, 1.25), bulb.m, None, 10)

def light(kind="day"):
    sc = bpy.context.scene; w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; nt = w.node_tree
    e = nt.nodes.new("ShaderNodeTexEnvironment"); e.image = bpy.data.images.load(hdri("interior")); m = nt.nodes.new("ShaderNodeMapping"); c = nt.nodes.new("ShaderNodeTexCoord")
    m.inputs["Rotation"].default_value = (0, 0, 2.2); nt.links.new(c.outputs["Generated"], m.inputs[0]); nt.links.new(m.outputs[0], e.inputs[0])
    b = next(n for n in nt.nodes if n.type == "BACKGROUND"); nt.links.new(e.outputs[0], b.inputs[0]); b.inputs[1].default_value = .62
    l = bpy.data.lights.new("window", "AREA"); l.shape = "RECTANGLE"; l.size = 4.2; l.size_y = 5.0; l.energy = 980; l.color = (1, .945, .87); o = link(bpy.data.objects.new("window", l)); o.location = (-7.2, -1.6, 6.2); o.rotation_euler = (Vector((0, .6, .8)) - o.location).to_track_quat("-Z", "Y").to_euler()
    q = bpy.data.lights.new("fill", "AREA"); q.size = 6; q.energy = 300; q.color = (1, .95, .92); qo = link(bpy.data.objects.new("fill", q)); qo.location = (4.5, -9, 5); qo.rotation_euler = (Vector((0, 1, 1.4)) - qo.location).to_track_quat("-Z", "Y").to_euler()
    s = bpy.data.lights.new("sun", "SUN"); s.energy = 3.0; s.angle = .035; s.color = (1, .86, .67); so = link(bpy.data.objects.new("sun", s)); so.rotation_euler = Vector((.80, .50, -.56)).to_track_quat("-Z", "Y").to_euler()
    # מסגרת חלון: מטילה על הקיר והשולחן כתמי שמש
    fr = m_plain("frame", "#ffffff", .6); d = Vector((-.80, -.50, .56)).normalized(); cen = Vector((.4, 3.4, 1.4)) + d * 11
    q = d.to_track_quat("Y", "Z").to_matrix().to_4x4(); par = empty("win"); par.matrix_world = Matrix.Translation(cen) @ q
    for x, z, w_, h_ in [(0, 0, .22, 7), (-2.1, 0, .22, 7), (2.1, 0, .22, 7), (0, 0, 4.4, .2), (0, 1.7, 4.4, .2), (0, -1.7, 4.4, .2), (0, 3.4, 40, .5), (0, -8.0, 40, 9), (-21, 0, 38, 30), (21.0, 0, 38, 30), (0, 18.5, 40, 30)]:
        f = box("fr", (w_, .1, h_), (x, 0, z), fr, 0, parent=par); f.visible_camera = f.visible_glossy = f.visible_diffuse = False

def stall(tex, W=3.5, D=1.35, H=3.55):
    """דוכן עץ קטן עם סוכך בד מפוספס, דגלונים ושלט"""
    root = empty("stall"); wood = m_wood("pine", "#dcb081", "#c08a55", "#895a33", "z", .9, .45); woodx = m_wood("pinex", "#dcb081", "#c08a55", "#895a33", "x", .9, .45)
    lil = m_fabric("lil", "#a07cc4"); cre = m_fabric("cre", "#fbf1e2"); ch = 1.25
    for x in (-1, 1):
        for y, h in ((-D / 2, H - .32), (D / 2, H)): box("post", (.13, .13, h), (x * (W / 2 - .07), y, h / 2), wood, .015, 2, root)
    box("counter", (W + .28, D + .34, .11), (0, 0, ch), woodx, .022, 3, root); box("rail", (W, .09, .12), (0, D / 2, H - .32), woodx, .015, 2, root); box("railf", (W, .09, .12), (0, -D / 2, H - .52), woodx, .015, 2, root)
    box("shelfin", (W - .1, .5, .06), (0, D / 2 - .2, 2.12), woodx, .012, 2, root); box("floor", (W, D, .07), (0, 0, .12), woodx, .012, 2, root)
    # בד קדמי עם קפלים
    n, m = 260, 26; vs = []; cols = []
    for j in range(m + 1):
        z = .10 + (ch - .16) * j / m
        for i in range(n + 1):
            t = i / n; a = (1 - j / m) ** .7 * .055 + .012; vs.append((-W / 2 + .02 + t * (W - .04), -D / 2 - .05 + a * (math.sin(t * 74 + .6 * math.sin(t * 9)) + .4 * math.sin(t * 31 + j * .05)), z))
    fs, mi = [], []
    for j in range(m):
        for i in range(n): a = j * (n + 1) + i; fs.append((a, a + 1, a + n + 2, a + n + 1)); mi.append(int(i / n * 9) % 2)
    o = mesh("skirt", vs, fs, lil, True, root); o.data.materials.append(cre)
    for p, q in zip(o.data.polygons, mi): p.material_index = q
    # סוכך: פסים מעוגלים עם שוליים בצורת חצאי עיגול
    k = 9; sw = (W + .5) / k; y0, z0, y1, z1 = D / 2 + .12, H + .06, -D / 2 - .62, H - .74
    for s in range(k):
        x0 = -(W + .5) / 2 + s * sw; vs, fs = [], []; nx, ny, nv = 14, 22, 12
        for j in range(ny + nv + 1):
            for i in range(nx + 1):
                u = i / nx; x = x0 + u * sw
                if j <= ny:
                    t = j / ny; y = y0 + (y1 - y0) * t; z = z0 + (z1 - z0) * t + .10 * math.sin(math.pi * t) + .022 * math.sin(math.pi * u) * math.sin(math.pi * min(1, t * 1.1)); 
                else:
                    t = (j - ny) / nv; L = .16 + .15 * math.sqrt(max(0, 1 - (2 * u - 1) ** 2)); y = y1 - .035 * math.sin(t * 1.6) - .02 * math.sin(math.pi * u) * t; z = z1 - L * t
                vs.append((x, y, z))
        for j in range(ny + nv):
            for i in range(nx): a = j * (nx + 1) + i; fs.append((a, a + 1, a + nx + 2, a + nx + 1))
        o = mesh("awn", vs, fs, lil if s % 2 == 0 else cre, True, root); q = o.modifiers.new("s", "SOLIDIFY"); q.thickness = .018
    # שלט
    sg = empty("signroot", (0, -D / 2 - .20, H + .30)); sg.parent = root; sg.rotation_euler = (-.05, 0, 0)
    box("sign", (1.75, .10, .66), (0, 0, 0), m_wood("signw", "#efd3a6", "#dcb47f", "#b98a56", "x", .8, .5), .05, 4, sg); plane("signt", 1.45, .532, m_decal("signt", f"{tex}/sign.png", .55), sg, (0, -.0525, .0))
    for x in (-.6, .6): box("sgleg", (.07, .07, .55), (x, .06, -.38), wood, .01, 2, sg)
    # דגלונים
    cs = ["#f2c94c", "#ef7d86", "#a07cc4", "#8ec5c0", "#fbf1e2"]; ff = [m_fabric("fl%d" % i, c, 220) for i, c in enumerate(cs)]; pts = [(-W / 2 + .1 + (W - .2) * i / 24, -D / 2 - .09, 2.62 - .24 * (1 - (2 * i / 24 - 1) ** 2)) for i in range(25)]
    tube("fline", pts, .009, m_plain("str", "#7b5c46", .8), root)
    for i in range(11):
        t = (i + 1) / 12 * 24; a = int(t); x, y, z = pts[a]; w = .085
        o = mesh("flag", [(-w, 0, 0), (w, 0, 0), (0, -.012, -.21)], [(0, 1, 2)], ff[i % 5], False, root); o.location = (x, y, z); o.rotation_euler = (.12 * math.sin(i * 1.7), (pts[min(24, a + 1)][2] - pts[a - 1][2]) * -2.6, .2 * math.sin(i * 2.3)); o.modifiers.new("s", "SOLIDIFY").thickness = .006
    return root, ch + .055

def tag(tex, n, loc, parent=None, rz=0):
    """תגית מחיר עומדת"""
    r = empty("tag", loc); r.parent = parent; r.rotation_euler = (0, 0, rz); c = m_plain("tagc", "#fff8ea", .75); box("tagb", (.30, .012, .21), (0, 0, .105), c, .004, 2, r); plane("tagt", .25, .177, m_decal(f"tag{n}", f"{tex}/tag-{n}.png", .75), r, (0, -.0085, .107)); return r

def phone():
    """טלפון 7.4×15.6 ס"מ. מחזיר (שורש, חומר מסך) — הראשית במרכז התחתית, המסך פונה ל- -Y"""
    W, H, T, R = .74, 1.56, .082, .115; root = empty("phone")
    def rr(w, h, r, n=14):
        p = []
        for cx, cz, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
            for i in range(n + 1): a = math.radians(a0 + 90 * i / n); p.append((cx + r * math.cos(a), cz + r * math.sin(a)))
        return p
    def slab(name, w, h, r, t, mat, y, bev):
        p = rr(w, h, r); k = len(p); vs = [(x, -t / 2, z) for x, z in p] + [(x, t / 2, z) for x, z in p]; o = mesh(name, vs, [tuple(range(k)), tuple(reversed(range(k, 2 * k)))] + [(i, i + k, (i + 1) % k + k, (i + 1) % k) for i in range(k)], mat, True, root)
        o.location = (0, y, H / 2)
        if bev: b = o.modifiers.new("b", "BEVEL"); b.width = bev; b.segments = 4; b.limit_method = "ANGLE"; o.modifiers.new("w", "WEIGHTED_NORMAL")
        return o
    slab("body", W, H, R, T, m_plain("alu", "#c9bfd6", .28, 1), 0, .014); slab("glass", W - .022, H - .022, R - .01, .006, m_plain("blk", "#050506", .06, coat=1), -T / 2 - .001, .002)
    sw, sh = W - .058, H - .058; p = rr(sw, sh, R - .028); uv = [((x + sw / 2) / sw, (z + sh / 2) / sh) for x, z in p]
    m = N("screen"); m.set(Base_Color=(0, 0, 0, 1), Roughness=.055, Specular_IOR_Level=.5, Coat_Weight=.0)
    s = mesh("screen", [(x, 0, z) for x, z in p], [tuple(range(len(p)))], m.m, False, root, uv); s.location = (0, -T / 2 - .0052, H / 2)
    o = lathe("cam", [(0, 0), (.017, 0)], m_plain("blk2", "#000000", .1), 24, root); o.rotation_euler = (math.pi / 2, 0, 0); o.location = (0, -T / 2 - .0058, H - .085)
    return root, m

def screen(m, a, b=None, emit=.86, tall=None):
    """תמונות המסך. tall = יחס גובה התמונה למסך, לגלילה. מחזיר (מיפוי, ערבוב)"""
    uv = m.n("UVMap"); mp = m.n("Mapping"); m.l(uv.outputs[0], mp.inputs[0])
    if tall: mp.inputs["Scale"].default_value = (1, 1 / tall, 1); mp.inputs["Location"].default_value = (0, 1 - 1 / tall, 0)
    ia = m.n("TexImage"); ia.image = bpy.data.images.load(a); ia.extension = "EXTEND"; m.l(mp.outputs[0], ia.inputs[0]); out = ia.outputs[0]; mix = None
    if b:
        ib = m.n("TexImage"); ib.image = bpy.data.images.load(b); m.l(uv.outputs[0], ib.inputs[0]); mix = m.n("Mix"); mix.data_type = "RGBA"; cs = [i for i in mix.inputs if i.type == "RGBA"]; m.l(ia.outputs[0], cs[0]); m.l(ib.outputs[0], cs[1]); out = next(o for o in mix.outputs if o.type == "RGBA")
    h = m.n("HueSaturation"); h.inputs["Saturation"].default_value = 1.45; m.l(out, h.inputs["Color"]); out = h.outputs[0]
    # מעט צבע בסיס מהתמונה, כדי שניקוי הרעש יידע איפה הטקסט ולא ימרח אותו
    d = m.n("Mix"); d.data_type = "RGBA"; d.inputs[0].default_value = .22; ci = [i for i in d.inputs if i.type == "RGBA"]; ci[0].default_value = (0, 0, 0, 1); m.l(out, ci[1]); m.l(next(o for o in d.outputs if o.type == "RGBA"), m.p.inputs["Base Color"])
    m.l(out, m.p.inputs["Emission Color"]); m.p.inputs["Emission Strength"].default_value = emit; return mp, mix

def jar(tex):
    """צנצנת זכוכית עם תווית"""
    root = empty("jar"); g = N("glass"); g.set(Base_Color=(1, 1, 1, 1), Roughness=.0, Transmission_Weight=1, IOR=1.45)
    # הזכוכית לא חוסמת את האור למטבעות
    lp, tr, mx = g.n("LightPath"), g.n("BsdfTransparent"), g.n("MixShader"); tr.inputs[0].default_value = (.93, .95, .96, 1); g.l(lp.outputs["Is Shadow Ray"], mx.inputs[0]); g.l(g.p.outputs[0], mx.inputs[1]); g.l(tr.outputs[0], mx.inputs[2]); g.l(mx.outputs[0], g.out.inputs[0])
    prof = [(0, 0), (.50, 0), (.56, .03), (.58, .10), (.58, 1.05), (.55, 1.17), (.49, 1.24), (.49, 1.36), (.51, 1.38), (.51, 1.42), (.465, 1.42), (.455, 1.36), (.455, 1.22), (.51, 1.14), (.54, 1.03), (.54, .12), (.50, .065), (0, .06)]
    o = lathe("jarg", prof, g.m, 96, root); o.modifiers.new("s", "SUBSURF").render_levels = 1
    w, h, r = .74, .42, .585; vs, uv, fs = [], [], []
    for i in range(25):
        a = -math.pi / 2 + (i / 24 - .5) * w / r
        for j in (0, 1): vs.append((r * math.cos(a), r * math.sin(a), .36 + j * h)); uv.append((i / 24, j))
    for i in range(24): fs.append((2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1))
    mesh("lab", vs, fs, m_decal("lab", f"{tex}/jar-label.png", .7), True, root, uv); return root

def coin_mesh():
    g = N("gold"); g.set(Base_Color=hexc("#e2b04a"), Metallic=1, Roughness=.24); v = g.coords(); g.bump(g.noise(v, 30, 4), .08, .004)
    prof = [(0, -.013), (.105, -.013), (.112, -.020), (.128, -.020), (.133, -.014), (.133, .014), (.128, .020), (.112, .020), (.105, .013), (0, .013)]
    o = lathe("coin", prof, g.m, 56); st = [(math.cos(math.pi / 2 + i * math.pi / 5) * (.062 if i % 2 == 0 else .028), math.sin(math.pi / 2 + i * math.pi / 5) * (.062 if i % 2 == 0 else .028)) for i in range(10)]
    vs = [(x, y, .0175) for x, y in st] + [(x * 1.12, y * 1.12, .012) for x, y in st]; s = mesh("star", vs, [tuple(range(10))] + [(i, i + 10, (i + 1) % 10 + 10, (i + 1) % 10) for i in range(10)], g.m, False)
    bpy.ops.object.select_all(action="DESELECT"); s.select_set(True); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.join(); return o

def bag(tex, loc=(0, 0, 0), rz=0):
    """שקית קראפט עם מדבקת לב"""
    root = empty("bag", loc); root.rotation_euler[2] = rz; k = N("kraft"); v = k.coords(); k.l(k.ramp(k.noise(v, 14, 6, .7), [(.3, "#b98d5e"), (.7, "#cda679")]), k.p.inputs["Base Color"]); k.set(Roughness=.85); k.bump(k.noise(k.coords((3, 3, .5)), 3.2, 5, .6, .8), .5, .05)
    W, D, H = .92, .5, 1.12; vs, fs = [], []; n, m = 48, 26
    for j in range(m + 1):
        t = j / m; pin = 1 - .12 * t
        for i in range(n):
            a = 4 * i / n; s = int(a); f = a - s; c = [(-1, -1), (1, -1), (1, 1), (-1, 1)]; p, q = c[s], c[(s + 1) % 4]; x = p[0] + (q[0] - p[0]) * f; y = p[1] + (q[1] - p[1]) * f
            if s in (1, 3): x *= 1 - .16 * t * (1 - abs(2 * f - 1))
            vs.append((x * W / 2 * (1 - .02 * t), y * D / 2 * pin, t * H + (.018 * math.sin(i * 2.6) if j == m else 0)))
    for j in range(m):
        for i in range(n): b = (i + 1) % n; fs.append((j * n + i, j * n + b, (j + 1) * n + b, (j + 1) * n + i))
    o = mesh("bag", vs, fs, k.m, True, root); o.modifiers.new("s", "SOLIDIFY").thickness = .012
    for y in (-1, 1): tube("handle", [(-.2, y * D * .43, H - .05), (-.2, y * D * .43, H + .14), (-.1, y * D * .42, H + .27), (.1, y * D * .42, H + .27), (.2, y * D * .43, H + .14), (.2, y * D * .43, H - .05)], .016, k.m, root)
    st = m_plain("stk", "#a07cc4", .5); d = lathe("stk", [(0, 0), (.19, 0)], st, 48, root); d.rotation_euler = (math.pi / 2, 0, 0); d.location = (0, -D / 2 - .004, .58); plane("hrt", .2, .187, m_decal("hrt", f"{tex}/heart.png", .5), root, (0, -D / 2 - .008, .575)); return root
