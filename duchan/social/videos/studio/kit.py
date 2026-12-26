"""חלקי הסט של סרטוני דוכן: חומרים, סקווישים, דוכן, טלפון, קופה. הכול נבנה בקוד ב-Blender (bpy).
יחידה אחת בסצנה = 10 ס"מ."""
import bpy, math, random
import numpy as np
from mathutils import Vector, Matrix, Euler

# ───────── בסיס ─────────
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene

def link(o, parent=None):
    bpy.context.scene.collection.objects.link(o)
    if parent: o.parent = parent
    return o

def empty(name, loc=(0, 0, 0)):
    o = link(bpy.data.objects.new(name, None)); o.location = loc; return o

def mesh(name, verts, faces, mat=None, smooth=True, parent=None, uvs=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces]); me.update()
    if uvs is not None:
        uv = me.uv_layers.new(name="UVMap")
        for poly in me.polygons:
            for li in poly.loop_indices: uv.data[li].uv = uvs[me.loops[li].vertex_index]
    if smooth: me.shade_smooth()
    o = link(bpy.data.objects.new(name, me), parent)
    if mat: me.materials.append(mat)
    return o

def apply_mods(o):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    mats = [m for m in o.data.materials]
    o.modifiers.clear(); o.data = me
    if not me.materials:
        for m in mats: me.materials.append(m)
    return o

def box(name, size, loc=(0, 0, 0), mat=None, bevel=.02, seg=3, parent=None, rot=(0, 0, 0)):
    x, y, z = [s / 2 for s in size]
    v = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    o = mesh(name, v, f, mat, True, parent)
    if bevel:
        b = o.modifiers.new("b", "BEVEL"); b.width = bevel; b.segments = seg; b.harden_normals = False
        w = o.modifiers.new("w", "WEIGHTED_NORMAL"); w.keep_sharp = False
    o.location = loc; o.rotation_euler = rot
    return o

def lathe(name, prof, mat=None, n=96, parent=None):
    """prof = [(r, z)...]"""
    v, f = [], []
    for r, z in prof:
        for i in range(n):
            a = 2 * math.pi * i / n; v.append((r * math.cos(a), r * math.sin(a), z))
    for j in range(len(prof) - 1):
        for i in range(n):
            k = (i + 1) % n; f.append((j * n + i, j * n + k, (j + 1) * n + k, (j + 1) * n + i))
    return mesh(name, v, f, mat, True, parent)

def sphere(name, r=1, loc=(0, 0, 0), scale=(1, 1, 1), mat=None, parent=None, seg=32, rot=(0, 0, 0)):
    v, f = [], []
    n, m = seg, seg // 2
    for j in range(m + 1):
        p = math.pi * j / m
        for i in range(n):
            a = 2 * math.pi * i / n
            v.append((r * scale[0] * math.sin(p) * math.cos(a), r * scale[1] * math.sin(p) * math.sin(a), r * scale[2] * math.cos(p)))
    for j in range(m):
        for i in range(n):
            k = (i + 1) % n; f.append((j * n + i, (j + 1) * n + i, (j + 1) * n + k, j * n + k))
    o = mesh(name, v, f, mat, True, parent); o.location = loc; o.rotation_euler = rot
    return o

def tube(name, pts, r, mat=None, parent=None, cyclic=False, res=8):
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = r; cu.bevel_resolution = 4; cu.resolution_u = res; cu.use_fill_caps = True
    sp = cu.splines.new("NURBS"); sp.points.add(len(pts) - 1)
    for p, q in zip(sp.points, pts): p.co = (*q, 1)
    sp.use_endpoint_u = not cyclic; sp.use_cyclic_u = cyclic; sp.order_u = 4
    o = link(bpy.data.objects.new(name, cu), parent)
    if mat: cu.materials.append(mat)
    return o

def hdri(name):
    """צילומי תאורה שמגיעים עם Blender (CC0)"""
    import os
    return os.path.join(bpy.utils.resource_path("LOCAL"), "datafiles", "studiolights", "world", name + ".exr")

# ───────── חומרים ─────────
def hexc(h, a=1.0):
    h = h.lstrip("#"); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4) for x in c) + (a,)

class N:
    """עטיפה קצרה לעץ צמתים"""
    def __init__(s, name):
        s.m = bpy.data.materials.new(name)
        try: s.m.use_nodes = True
        except Exception: pass
        s.t = s.m.node_tree; s.t.nodes.clear()
        s.out = s.t.nodes.new("ShaderNodeOutputMaterial"); s.p = s.t.nodes.new("ShaderNodeBsdfPrincipled")
        s.t.links.new(s.p.outputs[0], s.out.inputs[0])
    def n(s, kind, **kw):
        x = s.t.nodes.new("ShaderNode" + kind)
        for k, v in kw.items():
            if hasattr(x, k): setattr(x, k, v)
            else: x.inputs[k.replace("_", " ")].default_value = v
        return x
    def l(s, a, b): s.t.links.new(a, b)
    def set(s, **kw):
        for k, v in kw.items(): s.p.inputs[k.replace("_", " ")].default_value = v
        return s
    def bump(s, height, strength=.2, dist=.02):
        b = s.n("Bump"); b.inputs["Strength"].default_value = strength; b.inputs["Distance"].default_value = dist
        s.l(height, b.inputs["Height"]); s.l(b.outputs[0], s.p.inputs["Normal"]); return b
    def ramp(s, fac, stops):
        r = s.n("ValToRGB"); e = r.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for el, (pos, col) in zip(e, stops): el.position = pos; el.color = hexc(col) if isinstance(col, str) else (col, col, col, 1)
        s.l(fac, r.inputs[0]); return r.outputs[0]
    def coords(s, scale=(1, 1, 1), kind="Object", rot=(0, 0, 0)):
        c = s.n("TexCoord"); m = s.n("Mapping"); m.inputs["Scale"].default_value = scale; m.inputs["Rotation"].default_value = rot
        s.l(c.outputs[kind], m.inputs[0]); return m.outputs[0]
    def noise(s, vec, scale=5, detail=6, rough=.55, dist=0):
        x = s.n("TexNoise"); x.inputs["Scale"].default_value = scale; x.inputs["Detail"].default_value = detail
        x.inputs["Roughness"].default_value = rough; x.inputs["Distortion"].default_value = dist
        s.l(vec, x.inputs["Vector"]); return x.outputs[0]

def m_foam(name, col, col2=None, sss=.35, rough=.5, coat=0.0):
    """קצף רך של סקוויש"""
    m = N(name); v = m.coords()
    c = m.ramp(m.noise(v, 3.2, 3), [(.3, col), (.75, col2 or col)])
    m.l(c, m.p.inputs["Base Color"])
    m.set(Roughness=rough, Subsurface_Weight=sss, Subsurface_Scale=.06, Coat_Weight=coat, Coat_Roughness=.25, Specular_IOR_Level=.4)
    m.p.inputs["Subsurface Radius"].default_value = (1, .55, .4)
    m.bump(m.noise(v, 55, 3, .6), .10, .006)
    return m.m

def m_plain(name, col, rough=.5, metal=0, coat=0, sss=0):
    m = N(name); m.set(Base_Color=hexc(col), Roughness=rough, Metallic=metal, Coat_Weight=coat, Subsurface_Weight=sss, Subsurface_Scale=.05); return m.m

def m_wood(name, light, mid, dark, axis="x", scale=1.0, rough=.42, grain=1.0):
    """עץ: טבעות מתוחות לאורך הסיב, עורקים דקים וחספוס משתנה"""
    m = N(name)
    st = {"x": (.16, 1.5, 1.5), "y": (1.5, .16, 1.5), "z": (1.5, 1.5, .16)}[axis]
    v = m.coords(tuple(a * scale for a in st))
    oi = m.n("ObjectInfo"); add = m.n("VectorMath", operation="ADD"); mul = m.n("VectorMath", operation="SCALE"); mul.inputs["Scale"].default_value = 37
    comb = m.n("CombineXYZ"); [m.l(oi.outputs["Random"], comb.inputs[i]) for i in range(3)]
    m.l(comb.outputs[0], mul.inputs[0]); m.l(v, add.inputs[0]); m.l(mul.outputs[0], add.inputs[1]); v = add.outputs[0]
    big = m.noise(v, 1.6, 4, .5, .6)
    wv = m.n("TexWave"); wv.wave_type = "RINGS"; wv.inputs["Scale"].default_value = 1.5; wv.inputs["Distortion"].default_value = 5.5 if grain == 1 else 9; wv.inputs["Detail"].default_value = 4; wv.inputs["Detail Scale"].default_value = 1.4
    m.l(v, wv.inputs["Vector"])
    fine = m.noise(v, 34, 5, .65)
    mx = m.n("Mix"); mx.data_type = "FLOAT"; mx.inputs[0].default_value = .42 * min(1, grain + .15); m.l(big, mx.inputs[2]); m.l(wv.outputs[1], mx.inputs[3])
    mx2 = m.n("Mix"); mx2.data_type = "FLOAT"; mx2.inputs[0].default_value = .30; m.l(mx.outputs[0], mx2.inputs[2]); m.l(fine, mx2.inputs[3])
    col = m.ramp(mx2.outputs[0], [(.22, dark), (.46, mid), (.72, light)])
    m.l(col, m.p.inputs["Base Color"])
    r = m.n("MapRange"); r.inputs[3].default_value = rough + .16; r.inputs[4].default_value = rough - .06; m.l(fine, r.inputs[0]); m.l(r.outputs[0], m.p.inputs["Roughness"])
    m.set(Coat_Weight=.12, Coat_Roughness=.35)
    m.bump(mx2.outputs[0], .28 * grain, .012)
    return m.m

def m_fabric(name, col, weave=150, rough=.85):
    m = N(name); v = m.coords()
    n = m.noise(v, 2.4, 3); hue = m.n("HueSaturation"); hue.inputs["Color"].default_value = hexc(col)
    r = m.n("MapRange"); r.inputs[3].default_value = .86; r.inputs[4].default_value = 1.08; m.l(n, r.inputs[0]); m.l(r.outputs[0], hue.inputs["Value"])
    m.l(hue.outputs[0], m.p.inputs["Base Color"])
    m.set(Roughness=rough, Sheen_Weight=.35, Sheen_Roughness=.4, Subsurface_Weight=.08, Subsurface_Scale=.03)
    a = m.n("TexWave"); a.bands_direction = "X"; a.inputs["Scale"].default_value = weave; m.l(v, a.inputs["Vector"])
    b = m.n("TexWave"); b.bands_direction = "Z"; b.inputs["Scale"].default_value = weave; m.l(v, b.inputs["Vector"])
    s = m.n("Math", operation="ADD"); m.l(a.outputs[1], s.inputs[0]); m.l(b.outputs[1], s.inputs[1])
    m.bump(s.outputs[0], .22, .004)
    return m.m

def m_decal(name, path, rough=.6, emit=0, alpha=True):
    m = N(name); im = m.n("TexImage"); im.image = bpy.data.images.load(path, check_existing=True); im.extension = "EXTEND"
    uv = m.n("UVMap"); m.l(uv.outputs[0], im.inputs[0])
    m.l(im.outputs[0], m.p.inputs["Base Color"]); m.set(Roughness=rough)
    if alpha: m.l(im.outputs[1], m.p.inputs["Alpha"])
    return m.m

def plane(name, w, h, mat, parent=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    """מישור עומד, פונה ל- -Y"""
    o = mesh(name, [(-w / 2, 0, -h / 2), (w / 2, 0, -h / 2), (w / 2, 0, h / 2), (-w / 2, 0, h / 2)], [(0, 1, 2, 3)], mat, False, parent, [(0, 0), (1, 0), (1, 1), (0, 1)])
    o.location = loc; o.rotation_euler = rot; return o

# ───────── סקווישים (ראשית הצירים בתחתית, כדי שיימעכו כלפי השולחן) ─────────
def face(par, body, z, s=1.0, spread=.13):
    """פרצוף קטן שמוצמד לפני הגוף: עיניים מבריקות, לחיים וחיוך"""
    k = m_plain("eye", "#17120f", .12, coat=1); w = m_plain("eyew", "#ffffff", .3); p = m_foam("cheek", "#f0708d", "#f0708d", .2, .6)
    dg = bpy.context.evaluated_depsgraph_get(); dg.update(); ev = body.evaluated_get(dg)
    def at(x, h):
        ok, loc, nr, _ = ev.ray_cast(Vector((x, -3, h)), Vector((0, 1, 0))); return (loc, nr) if ok else (Vector((x, 0, h)), Vector((0, -1, 0)))
    def put(o, x, h, sink=0):
        loc, nr = at(x, h); o.location = loc - nr * sink; o.rotation_euler = nr.to_track_quat("-Y", "Z").to_euler(); return loc, nr
    for d in (-1, 1):
        x = d * spread * s
        put(sphere("eye", .034 * s, (0, 0, 0), (1, .42, 1.18), k, par, 28), x, z, .002)
        loc, nr = at(x - .011 * s, z + .015 * s); g = sphere("glint", .0095 * s, loc + nr * .0125 * s, (1, .5, 1), w, par, 14)
        put(sphere("cheek", .032 * s, (0, 0, 0), (1.2, .12, .72), p, par, 24), d * (spread + .062) * s, z - .048 * s, .0008)
    pts = []
    for a in np.linspace(-1.25, 1.25, 9):
        loc, nr = at(math.sin(a) * .036 * s, z - .020 * s - math.cos(a) * .026 * s); pts.append(tuple(loc + nr * .001))
    tube("smile", pts, .006 * s, k, par)

def strawberry(r=.33):
    root = empty("strawberry"); rng = np.random.default_rng(3)
    n, m = 220, 150; th = np.linspace(0, 2 * np.pi, n, endpoint=False); u = np.linspace(0, 1, m)
    prof = np.interp(u, [0, .04, .12, .25, .42, .6, .76, .88, .95, 1], [.20, .36, .54, .74, .92, 1.0, .96, .72, .40, .0])
    prof = np.convolve(np.pad(prof, 6, mode="edge"), np.ones(13) / 13, "valid"); prof[0] = 0; prof[-1] = 0
    z = u * 1.02 * r * 2.1
    P = np.stack([np.outer(prof * r, np.cos(th)), np.outer(prof * r * .97, np.sin(th)), np.repeat(z[:, None], n, 1)], -1).reshape(-1, 3)
    c = np.array([0, 0, r * 1.05]); nr = (P - c) / (np.linalg.norm(P - c, axis=1, keepdims=True) + 1e-9)
    seeds = []
    for row, uu in enumerate(np.linspace(.13, .84, 9)):
        rr = np.interp(uu, u, prof) * r; k = max(5, int(round(2 * np.pi * rr / (.30 * r))))
        for i in range(k):
            a = 2 * np.pi * (i + (row % 2) * .5) / k; seeds.append((rr * math.cos(a), rr * .97 * math.sin(a), uu * 1.02 * r * 2.1))
    S = np.array(seeds); d = np.full(len(P), 9.)
    for q in S: d = np.minimum(d, np.linalg.norm(P - q, axis=1))
    P = P - nr * (np.exp(-(d / (.062 * r / .33 * .33 / .33)) ** 2) * .026)[:, None]
    f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(m - 1) for i in range(n)]
    mesh("berry", P, f, m_foam("berry", "#d3121f", "#ee2f33", .30, .34, .35), True, root)
    sm = m_foam("seed", "#f3c65b", "#e8b13c", .1, .45)
    for q in S:
        nn = Vector(q - c).normalized(); o = sphere("seed", .0165, Vector(q) - nn * .0205, (.62, .5, 1), sm, root, 14)
        o.rotation_euler = nn.to_track_quat("-Y", "Z").to_euler()
    gm = m_foam("leaf", "#4f9a3a", "#75bb4d", .25, .5); top = 1.02 * r * 2.1
    for i in range(7):
        a = 2 * math.pi * i / 7 + .2; L = .26 + .03 * math.sin(i * 2.1); vs, fs = [], []
        for j in range(13):
            t = j / 12; w = .062 * math.sin(math.pi * min(1, t * .92 + .08)) ** .8 * (1 - t * .25); x = .015 + t * L
            zz = top - .012 + .05 * math.sin(t * 2.6) - .13 * t * t
            for s in (-1, -.5, 0, .5, 1): vs.append((x, s * w, zz + abs(s) * .014))
        for j in range(12):
            for s in range(4): b = j * 5 + s; fs.append((b, b + 1, b + 6, b + 5))
        o = mesh("leaf", vs, fs, gm, True, root); o.rotation_euler = (0, 0, a)
        so = o.modifiers.new("s", "SOLIDIFY"); so.thickness = .016; o.modifiers.new("ss", "SUBSURF").render_levels = 1
    tube("stem", [(0, 0, top - .02), (.004, 0, top + .05), (.02, .01, top + .10)], .019, gm, root)
    return root

def bao(r=.34, col="#b79bdc", col2="#cdb6ea"):
    root = empty("bao"); n, m = 288, 160; th = np.linspace(0, 2 * np.pi, n, endpoint=False); u = np.linspace(0, 1, m)
    ph = np.pi * (1 - u); base = np.sin(ph) ** .82; zz = (np.cos(ph) * -1)
    z = (1 - np.cos(np.pi * u)) / 2
    H = 1.32 * r; hh = z * H; hh = np.where(hh < .13 * r, .13 * r * (hh / (.13 * r)) ** 2.2, hh)
    R = r * np.sin(np.pi * u) ** .62; k = np.clip((u - .52) / .48, 0, 1) ** 1.3
    A, U = np.meshgrid(th, u); K = np.interp(U, u, k); RR = np.interp(U, u, R)
    pl = np.abs(np.sin((A * 11 + U * 5.2) / 2)) ** .7
    RR = RR * (1 - .20 * K * (1 - pl)); ZZ = np.interp(U, u, hh) + .11 * r * np.clip((u[:, None] - .86) / .14, 0, 1) ** 2 - .035 * r * K * (1 - pl)
    P = np.stack([RR * np.cos(A), RR * np.sin(A), ZZ], -1).reshape(-1, 3)
    f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(m - 1) for i in range(n)]
    o = mesh("bao", P, f, m_foam("bao", col, col2, .3, .5), True, root); face(root, o, .50 * r, .95, .115); return root

def blob(name, balls, mat, vox=.016, smooth=14):
    """איחוד כדורים לגוש רך אחד"""
    vs, fs = [], []
    for (x, y, z), r in balls:
        o = len(vs); n, m = 40, 20
        for j in range(m + 1):
            p = math.pi * j / m
            for i in range(n): a = 2 * math.pi * i / n; vs.append((x + r * math.sin(p) * math.cos(a), y + r * math.sin(p) * math.sin(a), z + r * math.cos(p)))
        for j in range(m):
            for i in range(n): k = (i + 1) % n; fs.append((o + j * n + i, o + (j + 1) * n + i, o + (j + 1) * n + k, o + j * n + k))
    o = mesh(name, vs, fs, mat)
    a = o.modifiers.new("r", "REMESH"); a.mode = "VOXEL"; a.voxel_size = vox; a.use_smooth_shade = True
    b = o.modifiers.new("s", "SMOOTH"); b.factor = .5; b.iterations = smooth
    return apply_mods(o)

def cloud(s=1.0):
    root = empty("cloud")
    o = blob("cloudb", [((0, 0, .22 * s), .22 * s), ((-.21 * s, .01, .16 * s), .16 * s), ((.21 * s, .01, .165 * s), .165 * s), ((.10 * s, .03, .31 * s), .15 * s), ((-.10 * s, .03, .28 * s), .13 * s)], m_foam("cloud", "#cfe6fb", "#f3f8ff", .4, .55))
    o.parent = root; face(root, o, .19 * s, 1.0, .095); return root

def cheese(s=.56):
    root = empty("cheese"); mat = m_foam("cheese", "#f7bf33", "#ffd257", .35, .46)
    o = box("cheeseb", (s, s, s * .86), (0, 0, s * .43), mat, .05, 5); o.data.transform(Matrix.Translation((0, 0, s * .43))); o.location = (0, 0, 0)
    hs = s / 2; q = s / .56
    side = [(-.15, .13, .085), (.13, .06, .062), (-.02, -.12, .070), (.17, -.13, .045), (-.19, -.09, .040), (.06, .18, .038)]
    H = []
    for i, ax in enumerate([0, 1, 2, 3]):
        for x, z, r in side:
            x = x * (1 if i % 2 else -1); z = z * (1 if i < 2 else -1); r *= q; x *= q; z = s * .43 + z * q; d = hs + r * .25
            H.append(({0: (d, x, z), 1: (-d, x, z), 2: (x, -d, z), 3: (x, d, z)}[ax], r))
    for x, y, r in [(-.13, .10, .075), (.12, -.05, .055), (.05, .17, .04), (-.05, -.15, .05)]: H.append(((x * q, y * q, s * .86 + r * q * .25), r * q))
    vs, fs = [], []
    cut = []
    for i, (p, r) in enumerate(H):
        c = sphere("cut", r, p, (1, 1, 1), None, None, 28); cut.append(c)
    col = bpy.data.collections.new("cuts"); bpy.context.scene.collection.children.link(col)
    for c in cut: bpy.context.scene.collection.objects.unlink(c); col.objects.link(c)
    b = o.modifiers.new("bo", "BOOLEAN"); b.operation = "DIFFERENCE"; b.operand_type = "COLLECTION"; b.collection = col; b.solver = "EXACT"
    r = o.modifiers.new("r", "REMESH"); r.mode = "VOXEL"; r.voxel_size = .0085; r.use_smooth_shade = True
    q = o.modifiers.new("s", "SMOOTH"); q.factor = .5; q.iterations = 8
    apply_mods(o)
    for c in cut: bpy.data.objects.remove(c)
    bpy.data.collections.remove(col); o.parent = root
    return root

def mushroom(r=.31):
    root = empty("mushroom")
    st = [(0, 0), (.10, 0), (.150, .012), (.168, .05), (.160, .13), (.140, .20), (.128, .27), (.0, .29)]
    a = lathe("stem", [(x * r / .31, z * r / .31) for x, z in st], m_foam("mstem", "#fbeedd", "#fff7ea", .4, .55), parent=root); a.modifiers.new("s", "SUBSURF").render_levels = 2
    k = r / .31; cp = [(.0, .225), (.12, .222), (.24, .205), (.300, .212), (.318, .25), (.305, .33), (.255, .42), (.165, .495), (.075, .525), (0, .53)]
    b = lathe("cap", [(x * k, z * k) for x, z in cp], m_foam("cap", "#e2475a", "#ef6474", .32, .42, .15), parent=root); b.modifiers.new("s", "SUBSURF").render_levels = 2
    wm = m_foam("spot", "#fff6ec", "#ffffff", .3, .5)
    for ang, h, s in [(-1.9, .40, .055), (-1.15, .34, .042), (-1.5, .485, .048), (-2.6, .33, .05), (-.45, .42, .05), (.6, .36, .055), (2.0, .42, .05), (1.3, .33, .045), (-1.62, .275, .03)]:
        rr = np.interp(h, [.25, .33, .42, .495, .525], [.318, .305, .255, .165, .075]); p = Vector((rr * math.cos(ang), rr * math.sin(ang), h)) * k
        nv = (p - Vector((0, 0, .24 * k))).normalized(); o = sphere("spot", s * k, p - nv * .006, (1, .28, 1), wm, root, 28); o.rotation_euler = nv.to_track_quat("-Y", "Z").to_euler()
    face(root, a, .125 * k, .74 * k, .085); return root

def bracelet(R=.27, seed=1, cols=("#b89ac8", "#f3c9d3", "#f2c94c", "#8ec5c0", "#ffffff", "#ef7d86")):
    root = empty("bracelet"); rng = random.Random(seed); n = 27
    ms = [N("bead%d" % i).set(Base_Color=hexc(c), Roughness=.16, Coat_Weight=.6, Coat_Roughness=.06, Subsurface_Weight=.2, Subsurface_Scale=.02).m for i, c in enumerate(cols)]
    for i in range(n):
        a = 2 * math.pi * i / n; rr = R * (1 + .045 * math.sin(2 * a + .7)); r = math.pi * R / n * .985
        sphere("bead", r, (rr * math.cos(a), rr * math.sin(a), r), (1, 1, .92), ms[(i * 5 + (i // 6)) % len(ms)] if i % 4 else ms[4], root, 28)
    return root

def butter(tex, L=.80):
    """סקוויש חמאה: חפיסה צהובה רכה עם הדפס כחול (butter.png מ-butter_label.mjs)"""
    root = empty("butter"); k = L / .80; W, H = .235 * k, .225 * k; n = 40
    o = box("butterb", (L, W, H), (0, 0, 0), m_foam("butter", "#efc22c", "#f7d44c", .28, .5, .08), .045 * k, 6, root); o.data.transform(Matrix.Translation((0, 0, H / 2)))
    plane("butterp", L * .90, L * .90 * .26, m_decal("butterp", f"{tex}/butter.png", .55), root, (0, -W / 2 - .0012, H * .50)); return root

def cookies(R=.36, seed=2):
    """צלחת עוגיות שוקולד צ'יפס. הילדים של root.cks הם העוגיות עצמן"""
    root = empty("cookies"); rng = np.random.default_rng(seed)
    lathe("plate", [(0, .012), (R * .62, .012), (R * .70, .018), (R * .98, .050), (R, .054), (R, .046), (R * .72, .004), (R * .62, 0), (0, 0)], N("plate").set(Base_Color=hexc("#f3ece2"), Roughness=.22, Coat_Weight=.5).m, parent=root).modifiers.new("s", "SUBSURF").render_levels = 1
    m = N("dough"); v = m.coords(); m.l(m.ramp(m.noise(v, 7, 5, .6), [(.28, "#a9692c"), (.5, "#cf9048"), (.74, "#e6b36c")]), m.p.inputs["Base Color"]); m.set(Roughness=.72, Subsurface_Weight=.12, Subsurface_Scale=.02); m.bump(m.noise(v, 26, 6, .65), .55, .012)
    ch = N("choc").set(Base_Color=hexc("#3a1d10"), Roughness=.34, Coat_Weight=.25).m; root["n"] = 0; r = R * .46; L = []
    spots = [(-.42, -.30, 0, 0), (.44, -.26, 0, 0), (.02, .44, 0, 0), (-.03, -.06, 1, .10), (.24, .12, 2, -.16)]
    for i, (x, y, lv, tl) in enumerate(spots):
        c = empty("ck", (x * R, y * R, .020 + lv * r * .36)); c.parent = root; c.rotation_euler = (tl, tl * .6, i * 1.3); N1, N2 = 72, 26; P = []
        for j in range(N2 + 1):
            u = j / N2; rr = r * math.sin(math.pi * min(1, u * 1.0)) ** .42 if 0 < u < 1 else 0; z = r * .34 * (1 - math.cos(math.pi * u)) / 2
            for q in range(N1):
                a = 2 * math.pi * q / N1; w = 1 + .045 * math.sin(3 * a + i) + .025 * math.sin(7 * a + 2 * i); z2 = z * (1 + (.10 * math.sin(5 * a + i) * math.sin(math.pi * u) if u > .5 else 0)); P.append((rr * w * math.cos(a), rr * w * math.sin(a), z2))
        fs = [(j * N1 + q, j * N1 + (q + 1) % N1, (j + 1) * N1 + (q + 1) % N1, (j + 1) * N1 + q) for j in range(N2) for q in range(N1)]; mesh("cookie", P, fs, m.m, True, c)
        for q in range(11):
            a = q * 2.4 + i; d = r * .80 * math.sqrt((q + .5) / 11); h = r * .34 * (1 - .30 * (d / r) ** 3)
            o = sphere("chip", r * rng.uniform(.10, .155), (d * math.cos(a), d * math.sin(a), h - r * .02), (1, rng.uniform(.75, 1), .72), ch, c, 16); o.rotation_euler = (rng.uniform(-.4, .4), rng.uniform(-.4, .4), a)
        L.append(c)
    return root, L

def challah(L=.95):
    """חלה קלועה על קרש, עם שומשום"""
    root = empty("challah"); k = L / .95; box("board", (L * 1.16, .46 * k, .035 * k), (0, 0, .0175 * k), m_wood("boardw", "#d8ab78", "#b98350", "#8a5a34", "x", 1.6, .5), .012 * k, 3, root)
    bd = empty("bread", (0, 0, .035 * k)); bd.parent = root; balls = []; n = 120; T_ = 2.35
    for s in range(3):
        for i in range(n):
            u = i / (n - 1); p = 2 * math.pi * (T_ * u + s / 3); e = math.sin(math.pi * (.06 + .88 * u)) ** .62
            balls.append((((u - .5) * L * .92, .118 * k * e * math.sin(p), k * (.098 * e + .050 * e * math.sin(2 * p) + .01)), .076 * k * (.42 + .58 * e)))
    vs, fs = [], []
    for (x, y, z), r in balls:                                 # כדורים צפופים לאורך כל גדיל, מאוחדים לעור אחד
        o = len(vs); a, b = 18, 9
        vs += [(x + r * math.sin(math.pi * j / b) * math.cos(2 * math.pi * i / a), y + r * math.sin(math.pi * j / b) * math.sin(2 * math.pi * i / a), z + r * .92 * math.cos(math.pi * j / b)) for j in range(b + 1) for i in range(a)]
        fs += [(o + j * a + i, o + (j + 1) * a + i, o + (j + 1) * a + (i + 1) % a, o + j * a + (i + 1) % a) for j in range(b) for i in range(a)]
    m = N("crust"); v = m.coords(); g = m.n("NewGeometry"); xyz = m.n("SeparateXYZ"); m.l(g.outputs["Normal"], xyz.inputs[0]); mx = m.n("Math", operation="MULTIPLY_ADD"); m.l(xyz.outputs[2], mx.inputs[0]); mx.inputs[1].default_value = .42; mx.inputs[2].default_value = .28
    ad = m.n("Math", operation="MULTIPLY_ADD"); m.l(m.noise(v, 6, 5, .6), ad.inputs[0]); ad.inputs[1].default_value = .42; m.l(mx.outputs[0], ad.inputs[2])
    m.l(m.ramp(ad.outputs[0], [(.22, "#edc27c"), (.48, "#cf8436"), (.80, "#8f4614")]), m.p.inputs["Base Color"]); m.set(Roughness=.36, Coat_Weight=.45, Coat_Roughness=.22, Subsurface_Weight=.10, Subsurface_Scale=.02); m.bump(m.noise(v, 40, 5, .6), .16, .004)
    o = mesh("braid", vs, fs, m.m); a = o.modifiers.new("r", "REMESH"); a.mode = "VOXEL"; a.voxel_size = .0085 * k; a.use_smooth_shade = True; b = o.modifiers.new("s", "SMOOTH"); b.factor = .5; b.iterations = 4; apply_mods(o); o.parent = bd
    sm = m_plain("sesame", "#f6e3b8", .5); rng = random.Random(4); tree = o.data; pts = [(q.co.copy(), q.normal.copy()) for q in tree.vertices if q.normal.z > .55 and q.co.z > .10 * k]
    base = sphere("ses", .0105 * k, (0, 0, 0), (.62, 1, .42), sm, bd, 10); base.hide_render = True
    for co, nv in rng.sample(pts, min(150, len(pts))):
        q = link(bpy.data.objects.new("ses", base.data), bd); q.scale = base.scale; q.location = co + nv * .002; q.rotation_euler = nv.to_track_quat("Z", "Y").to_euler(); q.rotation_euler.rotate_axis("Z", rng.uniform(0, 6))
    return root
