# Builds the game's rider from a Microsoft Rocketbox child avatar (MIT licence):
#   blender -b -P tools/build_rider.py -- <avatar.fbx> <texture prefix, e.g. .../cf001> <out dir, e.g. assets/rider>
# Writes rider.glb (the body, skinned to 14 simple bones that the game drives: pelvis, torso, neck, head and, each side,
# upper arm, forearm, hand, thigh, shin, foot; two shapes close the hands) and the textures the game wants:
#   body_detail.jpg   the clothes' folds and seams in grey (the game colours them: jacket, breeches, boots, gloves)
#   body_nor.jpg      the clothes' normal map
#   head_blonde.jpg, head_brown.jpg   the face with fair or brown hair
# The avatar's 80 bones are folded into the 14; its own skin weights are kept, so joints bend as its makers meant.
import bpy, sys, os
import numpy as np

fbx, tex, out = sys.argv[sys.argv.index('--') + 1:][:3]
os.makedirs(out, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=fbx)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
mesh = next(o for o in bpy.data.objects if o.type == 'MESH')

# where the avatar's joints are (world space, metres)
J = {b.name.replace('Bip02 ', ''): (arm.matrix_world @ b.head_local).copy() for b in arm.data.bones}
kids = {}
for b in arm.data.bones:
    kids.setdefault(b.parent.name.replace('Bip02 ', '') if b.parent else None, []).append(b.name.replace('Bip02 ', ''))
def under(name):
    r = [name]
    for k in kids.get(name, []): r += under(k)
    return r

# which of the avatar's bones each game bone takes over
FOLD = {'pelvis': ['Pelvis'], 'torso': ['Spine', 'Spine1', 'Spine2', 'L Clavicle', 'R Clavicle'], 'neck': ['Neck'], 'head': under('Head')}
HEADS = {'pelvis': J['Pelvis'], 'torso': J['Spine'], 'neck': J['Neck'], 'head': J['Head']}
for s in 'LR':
    FOLD['ua.' + s] = [s + ' UpperArm']; FOLD['fa.' + s] = [s + ' Forearm']; FOLD['hand.' + s] = under(s + ' Hand')
    FOLD['th.' + s] = [s + ' Thigh']; FOLD['sh.' + s] = [s + ' Calf']; FOLD['foot.' + s] = under(s + ' Foot')
    for g, a in (('ua', 'UpperArm'), ('fa', 'Forearm'), ('hand', 'Hand'), ('th', 'Thigh'), ('sh', 'Calf'), ('foot', 'Foot')): HEADS[g + '.' + s] = J[s + ' ' + a]
    HEADS['tip.' + s] = J[s + ' Finger2']          # a marker (no skin on it): which way the hand points
    HEADS['toe.' + s] = J[s + ' Toe0']

# free the mesh from the avatar's skeleton, in world space
bpy.context.view_layer.objects.active = mesh
for o in bpy.data.objects: o.select_set(o is mesh)
for m in list(mesh.modifiers): mesh.modifiers.remove(m)
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
me = mesh.data

# clean edges for the top of the boots (a level cut below the knees) and the cuff of the gloves (a cut across each wrist),
# so that boots and gloves can be their own material with a straight rim
import bmesh
from mathutils import Vector
BOOT_Z = J['L Calf'].z - 0.035
cuffs = []
for s_ in 'LR':
    w, e = J[s_ + ' Hand'], J[s_ + ' Forearm']; n = (w - e).normalized(); cuffs.append((w - n * 0.02, n))
bm = bmesh.new(); bm.from_mesh(me)
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, BOOT_Z), plane_no=(0, 0, 1))
for co, n in cuffs:
    near = [f for f in bm.faces if (f.calc_center_median() - co).length < 0.2]
    geom = list({v for f in near for v in f.verts}) + list({e for f in near for e in f.edges}) + near
    bmesh.ops.bisect_plane(bm, geom=geom, plane_co=co, plane_no=n)
bmesh.ops.triangulate(bm, faces=bm.faces[:])
bm.to_mesh(me); bm.free()

# the fingers: the avatar's hands are flat and spread. At rest they hang half curled; two shapes (gripL, gripR) close each hand
# into a fist round a rein. Worked out with the avatar's own finger bones and weights, before those are folded away
from mathutils import Matrix
from math import radians
def curl(s_, bends, thumb):                      # the matrix of each finger bone of one hand, with its joints bent by these degrees
    a = (J[s_ + ' Finger4'] - J[s_ + ' Finger1']).normalized(); inward = Vector((-1 if s_ == 'L' else 1, 0, 0))
    h = (J[s_ + ' Finger2'] - J[s_ + ' Hand']).normalized()
    toward = lambda ax, v: ax if ax.cross(v).dot(inward) > 0 else -ax             # the way round that brings v into the palm
    ax, tx, out_ = toward(a, h), toward(h, J[s_ + ' Finger02'] - J[s_ + ' Finger0']), {}
    for f in range(5):
        M = Matrix.Identity(4)
        for k, j in enumerate(['', '1', '2']):
            n = f'{s_} Finger{f}{j}'; c = J[n]
            R = Matrix.Rotation(radians(bends[k] if f else thumb[k]), 4, ax)
            if f == 0 and k == 0: R = Matrix.Rotation(radians(thumb[3]), 4, tx) @ R
            M = M @ Matrix.Translation(c) @ R @ Matrix.Translation(-c); out_[n] = M.copy()
    return out_
gname = {g.index: g.name.replace('Bip02 ', '') for g in mesh.vertex_groups}
def posed(mats):
    r = []
    for v in me.vertices:
        t = sum(g.weight for g in v.groups) or 1; p = Vector((0, 0, 0))
        for g in v.groups: m = mats.get(gname[g.group]); p += (m @ v.co if m else v.co) * (g.weight / t)
        r.append(p)
    return r
REST, GRIP = ((16, 24, 18), (4, 10, 8, 8)), ((62, 82, 50), (12, 24, 22, 34))
SHAPES = {'Basis': posed({**curl('L', *REST), **curl('R', *REST)}),
          'gripL': posed({**curl('L', *GRIP), **curl('R', *REST)}), 'gripR': posed({**curl('L', *REST), **curl('R', *GRIP)})}
for v, p in zip(me.vertices, SHAPES['Basis']): v.co = p

# fold the weights
old = {g.index: g.name.replace('Bip02 ', '') for g in mesh.vertex_groups}
owner = {a: g for g, names in FOLD.items() for a in names}
W = [dict() for _ in me.vertices]
for v in me.vertices:
    for ge in v.groups:
        g = owner.get(old[ge.group])
        if g and ge.weight > 0: W[v.index][g] = W[v.index].get(g, 0) + ge.weight
lost = sum(1 for w in W if not w)
for g in list(mesh.vertex_groups): mesh.vertex_groups.remove(g)
VG = {g: mesh.vertex_groups.new(name=g) for g in HEADS}
for i, w in enumerate(W):
    t = sum(w.values()) or 1
    for g, x in w.items(): VG[g].add([i], x / t, 'REPLACE')
print('RIDER verts', len(me.vertices), 'without weights', lost)

# boots and gloves are their own material: the faces that belong mostly to shin, foot or hand
names = [m.name for m in me.materials]
body_i = next(i for i, n in enumerate(names) if 'body' in n); head_i = next(i for i, n in enumerate(names) if 'head' in n)
me.materials[body_i].name = 'cloth'; me.materials[head_i].name = 'head'
leather = bpy.data.materials.new('leather'); me.materials.append(leather); leather_i = len(me.materials) - 1
for m in me.materials: m.use_nodes = False
for p in me.polygons:
    if p.material_index != body_i: continue
    c = Vector(p.center)
    if c.z < BOOT_Z or any((c - co).dot(n) > 0 and (c - co).length < 0.2 for co, n in cuffs): p.material_index = leather_i

for n, pts in SHAPES.items():
    k = mesh.shape_key_add(name=n, from_mix=False)
    for d, p in zip(k.data, pts): d.co = p

# the 14 bones, each a short stub at its joint
ad = bpy.data.armatures.new('rider'); ao = bpy.data.objects.new('rider', ad); bpy.context.scene.collection.objects.link(ao)
bpy.context.view_layer.objects.active = ao; bpy.ops.object.mode_set(mode='EDIT')
for g, h in HEADS.items():
    b = ad.edit_bones.new(g); b.head = h; b.tail = (h.x, h.y, h.z + 0.05)
bpy.ops.object.mode_set(mode='OBJECT')
mesh.parent = ao; mod = mesh.modifiers.new('arm', 'ARMATURE'); mod.object = ao
for o in list(bpy.data.objects):
    if o not in (mesh, ao): bpy.data.objects.remove(o)
bpy.ops.export_scene.gltf(filepath=os.path.join(out, 'rider.glb'), export_format='GLB', export_materials='EXPORT', export_image_format='NONE',
                          export_skins=True, export_all_influences=False, export_def_bones=False, export_animations=False, export_morph=True, export_morph_normal=False, export_yup=True, export_tangents=False)
print('RIDER triangles', sum(len(p.vertices) - 2 for p in me.polygons))

# ---- textures
def load(path):
    im = bpy.data.images.load(path); w, h = im.size
    return np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4), im
def save(a, name, size=1024, q=88):
    h, w = a.shape[:2]; k = w // size
    if k > 1: a = a.reshape(size, k, size, k, a.shape[2]).mean(axis=(1, 3))
    im = bpy.data.images.new(name, size, size, alpha=False)
    rgba = np.ones((size, size, 4), dtype=np.float32); rgba[..., :3] = a[..., :3] if a.shape[2] > 1 else np.repeat(a, 3, axis=2)
    im.pixels = rgba.ravel(); im.filepath_raw = os.path.join(out, name); im.file_format = 'JPEG'
    im.save(quality=q)
def blur(a, r):                                  # a box blur run three times: near enough to a gaussian
    for _ in range(3):
        for ax in (0, 1):
            c = np.cumsum(np.pad(a, [(r + 1, r) if i == ax else (0, 0) for i in range(a.ndim)], mode='edge'), axis=ax, dtype=np.float64)
            n = a.shape[ax]; hi = np.take(c, range(2 * r + 1, 2 * r + 1 + n), axis=ax); lo = np.take(c, range(0, n), axis=ax)
            a = ((hi - lo) / (2 * r + 1)).astype(np.float32)
    return a

bpy.context.scene.view_settings.view_transform = 'Standard'
body, _ = load(tex + '_body_color.tga')
lum = body[..., 0] * 0.3 + body[..., 1] * 0.55 + body[..., 2] * 0.15
mask = (lum > 0.02).astype(np.float32)
base = blur(lum * mask, 48) / np.maximum(blur(mask, 48), 1e-3)          # the colour of each garment, folds evened out
detail = np.where(mask > 0, np.clip(lum / np.maximum(base, 0.02), 0.55, 1.3) * 0.78, 0.78)
save(detail[..., None], 'body_detail.jpg')
nor, _ = load(tex + '_body_normal.tga'); save(nor[..., :3], 'body_nor.jpg')
head, _ = load(tex + '_head_color.tga')
save(head[..., :3], 'head_blonde.jpg')
# brown hair: the fair hair is told from the skin by its colour (yellower, less pink) and by where it is on the sheet
r, g, b = head[..., 0], head[..., 1], head[..., 2]
H, Wd = r.shape; yy, xx = np.mgrid[0:H, 0:Wd]; v = yy / H; u = xx / Wd         # v: 0 at the bottom of the sheet (images are stored bottom row first)
yellow = (g - b) / np.maximum(r - b, 0.02)
score = np.clip((yellow - 0.47) / 0.1, 0, 1) * np.clip((0.25 - (r - g)) / 0.06, 0, 1)
where = np.maximum(np.clip((v - 0.56) / 0.04, 0, 1), ((u > 0.52) & (v < 0.36) & (v > 0.02)).astype(np.float32))   # the top of the sheet, and the ponytail pieces
hair = blur(score * where, 2)
tint = np.stack([r * 0.42, g * 0.36, b * 0.33], axis=2)
save(head[..., :3] * (1 - hair[..., None]) + tint * hair[..., None], 'head_brown.jpg')
print('RIDER textures written')
