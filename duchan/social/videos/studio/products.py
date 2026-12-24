"""מצלם את המוצרים בסט קטן, כמו תמונות שילדים מצלמים לדוכן. שימוש: products.py <out>"""
import sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
from kit import *
out = sys.argv[1]; only = sys.argv[2].split(",") if len(sys.argv) > 2 else None
ITEMS = {"strawberry": (strawberry, "#f7dfe3", .62, 2.25), "bao": (bao, "#efe6f6", .42, 1.95), "cheese": (cheese, "#fdf0cf", .46, 2.15),
         "cloud": (cloud, "#dfeaf6", .40, 1.95), "mushroom": (mushroom, "#e6efe0", .52, 2.0), "bracelet": (bracelet, "#f6e9dc", .12, 1.7)}
for k, (fn, bg, h, dist) in ITEMS.items():
    if only and k not in only: continue
    sc = reset(); o = fn(); o.rotation_euler[2] = {"cheese": .62, "strawberry": .2}.get(k, -.12)
    v = [(-6, -5, 0), (6, -5, 0)]; prof = [(-5, 0), (1.2, 0)] + [(1.2 + math.sin(a) * 1.2, 1.2 - math.cos(a) * 1.2) for a in np.linspace(.1, math.pi / 2, 14)] + [(2.4, 6)]
    vs = [(x, y, z) for y, z in prof for x in (-6, 6)]; mesh("bg", vs, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(prof) - 1)], m_plain("paper", bg, .8))
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; nt = w.node_tree; e = nt.nodes.new("ShaderNodeTexEnvironment")
    e.image = bpy.data.images.load(hdri("interior"))
    b = next(n for n in nt.nodes if n.type == "BACKGROUND"); nt.links.new(e.outputs[0], b.inputs[0]); b.inputs[1].default_value = .38
    l = bpy.data.lights.new("key", "AREA"); l.energy = 190; l.size = 2.2; l.color = (1, .95, .88); lo = link(bpy.data.objects.new("key", l)); lo.location = (-2.6, -1.6, 3.2); lo.rotation_euler = (Vector((0, 0, .2)) - lo.location).to_track_quat("-Z", "Y").to_euler()
    c = bpy.data.cameras.new("c"); c.lens = 62; c.dof.use_dof = True; c.dof.focus_distance = dist * 1.02; c.dof.aperture_fstop = .55; co = link(bpy.data.objects.new("c", c)); sc.camera = co
    tilt = .95 if k == "bracelet" else .30; co.location = (0, -math.cos(tilt) * dist, h * .55 + math.sin(tilt) * dist); co.rotation_euler = (Vector((0, 0, h * .55)) - co.location).to_track_quat("-Z", "Y").to_euler()
    r = sc.render; r.engine = "CYCLES"; r.resolution_x = r.resolution_y = 720; sc.cycles.samples = 24; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 4; sc.cycles.diffuse_bounces = 2; sc.cycles.use_adaptive_sampling = True; sc.cycles.adaptive_threshold = .03; sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - High Contrast"; sc.view_settings.exposure = -.05
    r.image_settings.file_format = "PNG"; r.filepath = f"{out}/{k}.png"; bpy.ops.render.render(write_still=True); print("ok", k, flush=True)
