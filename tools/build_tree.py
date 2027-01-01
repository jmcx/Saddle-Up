# Turns a scanned Poly Haven tree (millions of triangles) into game-sized models.
#   blender -b -P tools/build_tree.py -- <tree.gltf> <leaf material> <trunk material> <out prefix> [twig material or -] [levels]
# Trunk and limbs are simplified; each kept leaf cluster becomes one flat card (two triangles) showing the same piece of the
# leaf picture, enlarged so the crown stays as full with far fewer leaves. Writes <out>_hi.glb and <out>_lo.glb (geometry only:
# the game makes the materials from the pictures next to them).
import bpy, bmesh, sys, numpy as np
args = sys.argv[sys.argv.index('--') + 1:]
src, leaf_mat, trunk_mat, out = args[:4]
twig_mat = args[4] if len(args) > 4 and args[4] != '-' else None
LODS = [('hi', 11000, 7000, 300), ('lo', 2600, 700, 0)]       # name, leaf cards, trunk triangles, twig pieces kept
if len(args) > 5: LODS = [(n, int(c), int(t), int(w)) for n, c, t, w in (l.split(':') for l in args[5].split(','))]   # e.g. hi:700:1200:0

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
o = [o for o in bpy.data.objects if o.type == 'MESH'][0]; m = o.data
names = [s.material.name for s in o.material_slots]
nv, ne, nf, nl = len(m.vertices), len(m.edges), len(m.polygons), len(m.loops)
co = np.empty(nv * 3, np.float32); m.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
ev = np.empty(ne * 2, np.int32); m.edges.foreach_get('vertices', ev); ev = ev.reshape(-1, 2)
mi = np.empty(nf, np.int32); m.polygons.foreach_get('material_index', mi)
ls = np.empty(nf, np.int32); m.polygons.foreach_get('loop_start', ls)
lt = np.empty(nf, np.int32); m.polygons.foreach_get('loop_total', lt)
area = np.empty(nf, np.float32); m.polygons.foreach_get('area', area)
lv = np.empty(nl, np.int32); m.loops.foreach_get('vertex_index', lv)
uv = np.empty(nl * 2, np.float32); m.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
# connected pieces: every vertex gets the lowest vertex number of its piece
lab = np.arange(nv)
while True:
    a = np.minimum(lab[ev[:, 0]], lab[ev[:, 1]])
    new = lab.copy(); np.minimum.at(new, ev[:, 0], a); np.minimum.at(new, ev[:, 1], a); new = new[new]
    if np.array_equal(new, lab): break
    lab = new
face_piece = lab[lv[ls]]
loop_face = np.repeat(np.arange(nf), lt)

# ---- leaf cards
def leaf_cards(count, rng):
    k = names.index(leaf_mat)
    sel = mi[loop_face] == k
    L = np.nonzero(sel)[0]; piece = lab[lv[L]]
    order = np.argsort(piece, kind='stable'); L = L[order]; piece = piece[order]
    starts = np.nonzero(np.r_[True, piece[1:] != piece[:-1]])[0]; ends = np.r_[starts[1:], len(piece)]
    total_area = area[mi == k].sum()
    pick = rng.choice(len(starts), size=min(count, len(starts)), replace=False)
    grow = min(9.0, np.sqrt(len(starts) / len(pick)) * 0.8)       # fewer cards, each larger (not quite area for area: big cards hide more)
    centre = co[lv[L]].mean(0); centre[2] = co[lv[L]][:, 2].min() + 0.35 * (co[lv[L]][:, 2].max() - co[lv[L]][:, 2].min())
    V, U, N = [], [], []
    for i in pick:
        idx = L[starts[i]:ends[i]]; P = co[lv[idx]]; T = uv[idx]
        A = np.c_[T, np.ones(len(T))]
        M, *_ = np.linalg.lstsq(A, P, rcond=None)                  # position = [u, v, 1] · M : the flat card closest to the bent leaf
        u0, v0 = T.min(0); u1, v1 = T.max(0)
        q = np.array([[u0, v0, 1], [u1, v0, 1], [u1, v1, 1], [u0, v1, 1]]) @ M
        c = q.mean(0); q = c + (q - c) * grow
        V.append(q); U.append([[u0, v0], [u1, v0], [u1, v1], [u0, v1]])
        n = c - centre; n /= max(1e-6, np.linalg.norm(n)); N.append(np.repeat(n[None], 4, 0))     # lit like a rounded crown, not like flat cards
    return np.concatenate(V), np.concatenate(U), np.concatenate(N), grow

def new_object(name, verts, faces, uvs, mat, normals=None):
    me = bpy.data.meshes.new(name); me.from_pydata(verts.tolist(), [], faces)
    l = me.uv_layers.new(name='UVMap'); l.data.foreach_set('uv', np.asarray(uvs, np.float32).ravel())
    me.materials.append(globals()['mat'](mat))
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.update()
    if normals is not None: me.normals_split_custom_set_from_vertices(normals.tolist())
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob

def mat(name):
    return bpy.data.materials.get(name) or bpy.data.materials.new(name)

def part(name, face_mask, tris):
    """a copy of the faces in face_mask as one object with material `name`, simplified to about `tris` triangles"""
    me = m.copy(); bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[f for f, k in zip(bm.faces, face_mask) if not k], context='FACES')
    for f in bm.faces: f.material_index = 0
    bm.to_mesh(me); bm.free()
    me.materials.clear(); me.materials.append(mat(name))
    d = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(d)
    me.calc_loop_triangles(); n = len(me.loop_triangles)
    if n > tris:
        bpy.ops.object.select_all(action='DESELECT'); d.select_set(True); bpy.context.view_layer.objects.active = d
        mod = d.modifiers.new('dec', 'DECIMATE'); mod.ratio = tris / n; bpy.ops.object.modifier_apply(modifier='dec')
    return d

for lod, n_leaf, n_trunk, n_twig in LODS:
    rng = np.random.default_rng(7)
    V, U, N, grow = leaf_cards(n_leaf, rng)
    faces = [(i, i + 1, i + 2, i + 3) for i in range(0, len(V), 4)]
    leaves = new_object('leaves', V, faces, U, 'leaves', N)
    trunk = part('trunk', mi == names.index(trunk_mat), n_trunk)
    objs = [leaves, trunk]
    if twig_mat and n_twig:
        k = names.index(twig_mat); pieces, inv = np.unique(face_piece[mi == k], return_inverse=True)
        pa = np.zeros(len(pieces)); np.add.at(pa, inv, area[mi == k])
        keep = pieces[np.argsort(-pa)[:n_twig]]
        mask = (mi == k) & np.isin(face_piece, keep)
        objs.append(part('twigs', mask, int(mask.sum() * 0.12)))
    bpy.ops.object.select_all(action='DESELECT')
    for ob in objs: ob.select_set(True)
    tri = 0
    for ob in objs: ob.data.calc_loop_triangles(); tri += len(ob.data.loop_triangles)
    bpy.ops.export_scene.gltf(filepath=f'{out}_{lod}.glb', use_selection=True, export_format='GLB', export_materials='PLACEHOLDER', export_apply=True, export_yup=True, export_normals=True, export_texcoords=True)
    print('BUILT', lod, 'triangles', tri, 'leaf cards', len(faces), 'grow', round(float(grow), 2))
    for ob in objs: bpy.data.objects.remove(ob, do_unlink=True)
