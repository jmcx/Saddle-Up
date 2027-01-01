# Fits the sculpted horse to the game's skeleton and writes assets/horse/horse.glb.
#   blender -b -P tools/build_horse.py -- <sculpt.glb> tools/horse_bind.json assets/horse/horse.glb [preview.png]
# horse_bind.json: where each of the game's bones is when the horse stands in its bind pose (game space: x left, y up, z forward;
# printed by SU.sculptBindPose in the browser). The sculpt is scaled and placed on those joints, given a bone per game bone
# (plus helper bones inside the barrel, merged into 'body'), and weighted automatically. The game ignores the bones' own
# placement: it only reads each vertex's bone names and weights.
import bpy, sys, json, math, numpy as np
from mathutils import Vector, Matrix
a = sys.argv[sys.argv.index('--') + 1:]
src, bind_path, out = a[:3]
J = json.load(open(bind_path))
SCALE, Y_SHIFT = 0.855, -0.195                                  # sculpt -> game size; slides it so its front legs stand on the rig's
B = lambda p: Vector((p[0], -p[2], p[1]))                       # game (x, y, z) -> Blender (x, -z, y)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
keep = {}
for o in list(bpy.data.objects):
    if o.type != 'MESH': continue
    n = o.data.materials[0].name
    if n in ('horse_body', 'horse_hooves', 'horse_iris'): keep[n] = o
    else: bpy.data.objects.remove(o)
for o in keep.values():
    mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = Matrix.Identity(4)
    o.data.transform(Matrix.Translation((0, Y_SHIFT, 0)) @ Matrix.Scale(SCALE, 4) @ mw); o.data.update()
body, hooves, iris = keep['horse_body'], keep['horse_hooves'], keep['horse_iris']
bpy.context.view_layer.objects.active = body

# ---- bones
arm_d = bpy.data.armatures.new('rig'); arm = bpy.data.objects.new('rig', arm_d); bpy.context.scene.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
def bone(name, head, tail):
    b = arm_d.edit_bones.new(name); b.head = B(head); b.tail = B(tail); return b
hz = np.array([0, -0.799, 0.602])                               # the way the head points in the bind pose
bone('body', (0, 1.32, -0.70), (0, 1.36, 0.42))
bone('body.belly', (0, 1.02, -0.45), (0, 0.98, 0.30))
bone('body.chest', (0, 1.12, 0.50), (0, 1.10, 0.74))
bone('body.rump', (0, 1.38, -0.74), (0, 1.36, -0.98))
bone('body.hipL', (0.16, 1.40, -0.62), (0.2, 1.30, -0.80)); bone('body.hipR', (-0.16, 1.40, -0.62), (-0.2, 1.30, -0.80))
bone('neck', (0, 1.42, 0.66), J['head'])
bone('head', J['head'], (np.array(J['head']) + hz * 0.52).tolist())
for i, sx in ((0, 1), (1, -1)):
    e = np.array(J['ear%d' % i]); bone('ear%d' % i, (e + [0, -0.01, -0.06]).tolist(), (e + [sx * 0.02, 0.13, -0.05]).tolist())
for leg in ('LF', 'RF', 'LH', 'RH'):
    ch = ['root', 'joint', 'knee', 'fet', 'hoof']
    for i, k in enumerate(ch):
        h = np.array(J[leg + '_' + k]); t = np.array(J[leg + '_' + ch[i + 1]]) if i < 4 else h + [0, -0.06, 0.05]
        bone(leg + '_' + k, h.tolist(), t.tolist())
bone('tail0', J['tail0'], (0, 1.30, -1.10)); bone('tail1', (0, 1.30, -1.10), (0, 1.18, -1.19)); bone('tail2', (0, 1.18, -1.19), (0, 1.02, -1.26))
bpy.ops.object.mode_set(mode='OBJECT')

# ---- weights: automatic for the body; each hoof follows its own hoof bone; the eyes follow the head
bpy.ops.object.select_all(action='DESELECT'); body.select_set(True); arm.select_set(True); bpy.context.view_layer.objects.active = arm
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
# (after weighting, which needs a clean surface) the sculpt's bare dock is drawn in to a short stub: the game grows its own tail of hair from there
dock = B((0, 1.37, -1.0))
for v in body.data.vertices:
    d = v.co.y - 1.0                                             # how far behind the root of the tail (Blender y is the game's -z)
    if d > 0 and abs(v.co.x) < 0.09 and v.co.z > 0.9: v.co = dock.lerp(v.co, 0.0 if d > 0.05 else 1 - d / 0.05)
body.data.update()
def merge(ob, src_name, dst_name):
    g = ob.vertex_groups.get(src_name)
    if not g: return
    d = ob.vertex_groups.get(dst_name) or ob.vertex_groups.new(name=dst_name)
    for v in ob.data.vertices:
        for ge in v.groups:
            if ge.group == g.index: d.add([v.index], ge.weight, 'ADD')
    ob.vertex_groups.remove(g)
for h in ('belly', 'chest', 'rump', 'hipL', 'hipR'): merge(body, 'body.' + h, 'body')
unweighted = sum(1 for v in body.data.vertices if not v.groups)
print('BODY verts', len(body.data.vertices), 'unweighted', unweighted)
if unweighted: raise SystemExit('automatic weighting failed')
def rigid(ob, pick):
    for n in list(ob.vertex_groups): ob.vertex_groups.remove(n)
    groups = {}
    for v in ob.data.vertices:
        n = pick(v.co); g = groups.get(n) or groups.setdefault(n, ob.vertex_groups.new(name=n)); g.add([v.index], 1.0, 'REPLACE')
    m = ob.modifiers.new('arm', 'ARMATURE'); m.object = arm; ob.parent = arm
hoof_pos = {leg: B(J[leg + '_hoof']) for leg in ('LF', 'RF', 'LH', 'RH')}
rigid(hooves, lambda co: min(hoof_pos, key=lambda l: (hoof_pos[l] - co).length) + '_hoof')
rigid(iris, lambda co: 'head')
for ob, name in ((body, 'coat'), (hooves, 'hoof'), (iris, 'eye')):
    ob.data.materials.clear(); ob.data.materials.append(bpy.data.materials.new(name))
bpy.ops.object.select_all(action='DESELECT')
for ob in (hooves, iris, body): ob.select_set(True)
bpy.context.view_layer.objects.active = body; bpy.ops.object.join()
body.name = 'horse'
bpy.ops.object.vertex_group_limit_total(limit=4); bpy.ops.object.vertex_group_normalize_all(lock_active=False)
bpy.ops.object.shade_smooth()
for b in arm_d.bones: b.use_deform = not b.name.startswith('body.')
bpy.ops.object.select_all(action='DESELECT'); body.select_set(True); arm.select_set(True)
bpy.ops.export_scene.gltf(filepath=out, use_selection=True, export_format='GLB', export_materials='PLACEHOLDER', export_yup=True, export_skins=True, export_def_bones=True, export_animations=False, export_texcoords=True, export_normals=True)
body.data.calc_loop_triangles(); print('BUILT', out, 'triangles', len(body.data.loop_triangles))

if len(a) > 3:                                                   # a side view with the bones drawn in, to check the fit by eye
    scene = bpy.context.scene
    cd = bpy.data.cameras.new('c'); cd.type = 'ORTHO'; cd.ortho_scale = 3.0
    cam = bpy.data.objects.new('c', cd); scene.collection.objects.link(cam); scene.camera = cam
    cam.location = (8, -0.2, 1.1); cam.rotation_euler = (math.radians(90), 0, math.radians(90))
    for b in arm_d.bones:
        if b.name.startswith('body.'): continue
        me = bpy.data.meshes.new('m'); me.from_pydata([b.head_local + Vector((0.6, 0, 0)), b.tail_local + Vector((0.6, 0, 0))], [(0, 1)], [])
        ob = bpy.data.objects.new('l', me); scene.collection.objects.link(ob)
        sk = ob.modifiers.new('s', 'SKIN'); 
        for v in me.skin_vertices[0].data: v.radius = (0.012, 0.012)
    scene.render.engine = 'BLENDER_WORKBENCH'; scene.render.resolution_x = 1300; scene.render.resolution_y = 1000
    scene.display.shading.light = 'MATCAP'; scene.display.shading.show_xray = True; scene.display.shading.xray_alpha = 0.45
    scene.render.filepath = a[3]; bpy.ops.render.render(write_still=True)
