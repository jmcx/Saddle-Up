# Builds the coconut palm from nothing (no scan): a leaning ringed trunk, a spiral crown of fronds with real leaflets, a few nuts.
#   blender -b --python-exit-code 1 -P tools/build_palm.py -- assets/plants/palm
# Writes <out>_hi.glb and <out>_lo.glb (geometry only, y up, base of the trunk at the origin): separate pieces named trunk,
# fronds and nuts; the game makes the materials from the pictures next to them (palm_trunk_*.jpg, palm_frond_*.jpg).
# Trunk UVs: u round, v up (one tile every TILE metres). Frond UVs: u across a leaflet, v from its base to its tip; the stem of
# a frond uses the pale midrib strip down the middle of the same picture. Everything is seeded: a rebuild gives the same tree.
import bpy, sys, math, numpy as np
out = sys.argv[sys.argv.index('--') + 1]
SEED, FRONDS, TOP, LEAN, TILE = 5, 16, 6.45, 0.028, 1.1          # TOP: height of the crown (where the fronds leave the trunk)
# name, trunk sides, trunk rings, stem segments, leaflets per side, quads per leaflet, leaflet width, nut segments x rings (0: no nuts)
LODS = [('hi', 16, 52, 11, 44, 3, 0.068, (8, 6)), ('lo', 8, 10, 4, 24, 1, 0.125, (6, 4))]
unit = lambda v: v / np.maximum(1e-9, np.linalg.norm(v, axis=-1, keepdims=True))
centre = lambda z: np.array([LEAN * z * z, 0.0, z])

class Mesh:
    """collects vertices (position, normal, uv) and quads/triangles; faces are wound to agree with the normals given"""
    def __init__(s): s.v, s.n, s.uv, s.f = [], [], [], []
    def add(s, p, n, uv): s.v.append(p); s.n.append(n); s.uv.append(uv); return len(s.v) - 1
    def face(s, *idx):
        p = [np.asarray(s.v[i]) for i in idx]; g = np.cross(p[1] - p[0], p[2] - p[0])
        s.f.append(idx if np.dot(g, sum(np.asarray(s.n[i]) for i in idx)) >= 0 else idx[::-1])
    def tris(s): return sum(len(f) - 2 for f in s.f)
    def object(s, name):
        me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, p)) for p in s.v], [], s.f)
        uv = me.uv_layers.new(name='UVMap'); uv.data.foreach_set('uv', np.array([s.uv[l.vertex_index] for l in me.loops], np.float32).ravel())
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.update()
        me.normals_split_custom_set_from_vertices([tuple(map(float, n)) for n in unit(np.array(s.n))])
        ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob

def trunk(sides, rings):
    m = Mesh(); zs = TOP * np.linspace(0, 1, rings + 1) ** 1.12; zs = np.r_[zs, TOP + 0.16]      # closer rings low down, where the foot flares
    rows, length, prev = [], 0.0, centre(0)
    for k, z in enumerate(zs):
        c = centre(z); length += np.linalg.norm(c - prev); prev = c
        t = unit(np.array([2 * LEAN * z, 0.0, 1.0])); ex = unit(np.cross([0, 1, 0], t)); ey = np.cross(t, ex)
        r = 0.13 + 0.11 * (1 - z / TOP) ** 1.25 + 0.075 * math.exp(-z / 0.22) + 0.035 * math.exp(-((TOP - z) / 0.32) ** 2)   # flared foot, swollen crown
        if rings > 20 and 0 < k < rings: r += 0.006 * (1 if k % 2 else -1)                        # leaf scars: faint rings
        if k == len(zs) - 1: r = 0.07                                                            # the shoulder under the crown
        row = []
        for j in range(sides + 1):
            a = 2 * math.pi * j / sides; d = ex * math.cos(a) + ey * math.sin(a)
            row.append(m.add(c + d * r, d + (t * 0.8 if k == len(zs) - 1 else 0), (j / sides, length / TILE)))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for j in range(sides): m.face(a[j], a[j + 1], b[j + 1], b[j])
    top = m.add(centre(TOP + 0.24), (0, 0, 1), (0.5, (length + 0.1) / TILE))
    for j in range(sides): m.face(rows[-1][j], rows[-1][j + 1], top)
    return m

def frond_params(rng):
    """one set per frond, the same for both levels of detail: the youngest stand in the middle, the oldest hang"""
    P = []
    for i in range(FRONDS):
        a = i / (FRONDS - 1)
        P.append(dict(age=a, az=i * math.radians(137.5) + rng.uniform(-0.2, 0.2),
                      rise=math.radians(27 + 70 * a ** 0.9 + rng.uniform(-5, 5)),          # angle from straight up where it leaves the crown
                      droop=math.radians(62 + 26 * a + rng.uniform(-9, 9)),                 # how much further it bends over by the tip
                      curl=rng.uniform(-0.3, 0.3), twist=rng.uniform(-0.5, 0.5),
                      length=(3.0 + 0.45 * math.sin(math.pi * min(1, a * 1.25)) + rng.uniform(0, 0.42)),
                      sag=0.55 + 0.9 * a + rng.uniform(-0.12, 0.12), seed=int(rng.integers(1 << 30))))
    return P

def frond(m, p, segs, per_side, quads, width):
    rng = np.random.default_rng(p['seed']); L = p['length']; n = 80
    # the stem: walk along it, bending over (and a little sideways) as it goes
    ts = np.linspace(0, 1, n + 1); pts = np.zeros((n + 1, 3)); T = np.zeros((n + 1, 3)); S0 = np.zeros((n + 1, 3))
    start = centre(TOP + 0.05) + 0.05 * np.array([math.cos(p['az']), math.sin(p['az']), 0])
    for k, t in enumerate(ts):
        th = min(p['rise'] + p['droop'] * t ** 1.6, math.radians(168)); az = p['az'] + p['curl'] * t * t
        T[k] = (math.sin(th) * math.cos(az), math.sin(th) * math.sin(az), math.cos(th)); S0[k] = (-math.sin(az), math.cos(az), 0)
        pts[k] = start if k == 0 else pts[k - 1] + (T[k - 1] + T[k]) * 0.5 * L / n
    def frame(t):
        x = t * n; k = min(n - 1, int(x)); f = x - k
        pos = pts[k] * (1 - f) + pts[k + 1] * f; tan = unit(T[k] * (1 - f) + T[k + 1] * f); s0 = unit(S0[k] * (1 - f) + S0[k + 1] * f)
        n0 = np.cross(tan, s0); ph = p['twist'] * t                    # the upper face of the frond, rolled a little along its length
        side = s0 * math.cos(ph) + n0 * math.sin(ph); return pos, tan, side, np.cross(tan, side)
    # stem: three-sided, flat on top, thinning to the tip
    rows = []
    for k in range(segs + 1):
        t = (k / segs) ** 0.9; pos, tan, side, up = frame(t); r = 0.042 * (1 - t) ** 0.8 + 0.006
        row = []
        for j, (cs, cu) in enumerate(((1.25, 0.25), (-1.25, 0.25), (0, -0.9), (1.25, 0.25))):
            d = side * cs + up * cu; row.append(m.add(pos + d * r, unit(d) + up * 0.4, (0.478 + 0.015 * j, t)))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for j in range(3): m.face(a[j], a[j + 1], b[j + 1], b[j])
    # leaflets: two rows, swept toward the tip, lifted into a shallow V over the stem, then hanging under their own weight
    t0 = 0.13
    for i in range(per_side):
        for sg in (1, -1):
            t = t0 + (1 - t0) * (i + 0.5 + (0.22 if sg > 0 else -0.22) + rng.uniform(-0.15, 0.15)) / per_side
            t = min(0.995, max(t0, t)); pos, tan, side, up = frame(t); q = (t - t0) / (1 - t0)
            ln = (0.34 + 0.72 * math.sin(math.pi * min(1, 0.16 + 0.84 * q) ** 0.75) ** 0.8) * (0.92 + 0.16 * rng.random()) * (0.78 + 0.07 * L)
            fwd = math.radians(24 + 42 * q ** 1.5 + rng.uniform(-6, 6)); vee = math.radians(rng.uniform(8, 30) * (1 - 0.6 * p['age']))
            d = unit(unit(side * sg * math.cos(fwd) + tan * math.sin(fwd)) * math.cos(vee) + up * math.sin(vee))
            tilt = sg * math.radians(rng.uniform(5, 30)); sag = p['sag'] * rng.uniform(0.75, 1.25)
            face_up = unit(up * math.cos(tilt) + np.cross(d, up) * math.sin(tilt))
            at = pos + up * 0.01; prev = None
            for j in range(quads + 1):
                s = j / quads
                dj = unit(d + np.array([0, 0, -1.0]) * sag * s ** 1.3 * (0.35 + ln))            # longer leaflets hang further
                if j: at = at + unit(prev + dj) * ln / quads
                prev = dj
                across = unit(np.cross(dj, face_up)); nrm = unit(np.cross(across, dj)); nrm = nrm if np.dot(nrm, up) >= 0 else -nrm
                w = width * (0.55 if j == 0 else (0.10 if quads > 1 else 0.3) if j == quads else 1.0 - 0.25 * s) * 0.5
                nrm = unit(nrm + up * 0.35)
                # the two edges lean a little apart, as on a leaflet folded along its midrib
                cur = (m.add(at - across * w, nrm - across * 0.25, (0, s)), m.add(at + across * w, nrm + across * 0.25, (1, s)))
                if j: m.face(last[0], last[1], cur[1], cur[0])
                last = cur

def nuts(m, seg, rings, rng):
    c0 = centre(TOP - 0.16)
    for i in range(5):
        a = i * 2 * math.pi / 5 * 0.8 + rng.uniform(-0.25, 0.25) + 0.6; r = 0.135 * rng.uniform(0.88, 1.08)
        c = c0 + np.array([math.cos(a), math.sin(a), 0]) * rng.uniform(0.24, 0.29) + np.array([0, 0, rng.uniform(-0.20, 0.03)])
        ax = unit(np.array([math.cos(a) * 0.35, math.sin(a) * 0.35, -1.0]) + rng.uniform(-0.15, 0.15, 3))      # hanging, tipped outward
        ex = unit(np.cross(ax, [0.3, 0.2, 1.0])); ey = np.cross(ax, ex); rows = []
        for k in range(rings + 1):
            ph = math.pi * k / rings; row = []
            for j in range(seg + 1):
                th = 2 * math.pi * j / seg; d = (ex * math.cos(th) + ey * math.sin(th)) * math.sin(ph) - ax * math.cos(ph)
                sh = d + ax * np.dot(d, ax) * 0.22                                               # a little longer than round
                row.append(m.add(c + sh * r, d, (j / seg, k / rings)))
            rows.append(row)
        for k, (p0, p1) in enumerate(zip(rows, rows[1:])):
            for j in range(seg):
                if k == 0: m.face(p0[j], p1[j + 1], p1[j])
                elif k == rings - 1: m.face(p0[j], p0[j + 1], p1[j])
                else: m.face(p0[j], p0[j + 1], p1[j + 1], p1[j])

for lod, sides, rings, segs, per_side, quads, width, nut in LODS:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    rng = np.random.default_rng(SEED); params = frond_params(rng)
    parts = {'trunk': trunk(sides, rings), 'fronds': Mesh()}
    for p in params: frond(parts['fronds'], p, segs, per_side, quads, width)
    if nut: parts['nuts'] = Mesh(); nuts(parts['nuts'], nut[0], nut[1], np.random.default_rng(SEED + 1))
    objs = [m.object(name) for name, m in parts.items()]
    for ob in objs: ob.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    allv = np.concatenate([np.array(m.v) for m in parts.values()])
    bpy.ops.export_scene.gltf(filepath=f'{out}_{lod}.glb', use_selection=True, export_format='GLB', export_materials='PLACEHOLDER', export_apply=True, export_yup=True, export_normals=True, export_texcoords=True)
    print('BUILT', lod, 'triangles', sum(m.tris() for m in parts.values()), {k: m.tris() for k, m in parts.items()},
          'box', np.round(allv.min(0), 2).tolist(), np.round(allv.max(0), 2).tolist())
