"""Amber's canon sword for Rai -> assets/weapons/rai_sword.glb: blade up, wrapped grip on the axis, one mesh, lighter guard."""
import bpy, sys, mathutils
src, dst = sys.argv[-2:]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
M = [o for o in bpy.data.objects if o.type == 'MESH']; bpy.ops.object.select_all(action='DESELECT')
for o in M:
    o.data.transform(o.matrix_world); o.parent = None; o.matrix_world = mathutils.Matrix.Identity(4)
    n = len(o.data.polygons)
    if n > 3000:
        d = o.modifiers.new('d', 'DECIMATE'); d.ratio = max(.12, 900 / n if 'piping' in o.name else 2600 / n); bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='d')
G = .018
for o in M:   # length x -> up (tip up), flat y -> x, spine z -> y
    for v in o.data.vertices: x, y, z = v.co; v.co = (y, G - z, .54 - x)
    o.data.update(); o.select_set(True)
bpy.context.view_layer.objects.active = M[0]; bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = o.data.name = 'Rai_Sword'
bm = o.data; print('det check: tris', sum(len(p.vertices) - 2 for p in bm.polygons), 'mats', [m.name for m in bm.materials], 'z', min(v.co.z for v in bm.vertices), max(v.co.z for v in bm.vertices))
for m in bm.materials:   # the game has no reflections to light bare metal with, so the blade and the gold keep their own color
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Metallic'].default_value = min(b.inputs['Metallic'].default_value, .25); c = b.inputs['Base Color'].default_value
    if any(k in m.name for k in ('sapphire', 'blue', 'steel', 'old')): b.inputs['Base Color'].default_value = [min(1, x * 1.5) for x in c[:3]] + [1]
for x in list(bpy.data.objects):
    if x is not o: bpy.data.objects.remove(x)
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_animations=False, export_yup=True)
