#!/usr/bin/env python3
"""Shapes the ring of mountains around the bay from real elevation data (Terrain Tiles on AWS Open Data).

python3 -I tools/build_mountains.py CACHE_DIR OUT_DIR
Writes heights.bin (uint16, NT bearings x NR distances), relief.jpg (world normals) and cover.jpg (r: light reaching the spot, g: snow, b: woods).
The grid is polar: bearing = i / NT of a turn from +x towards +z, distance = R0 * (R1 / R0) ** (j / (NR - 1)), round the middle of the bay.
js/features/mountains.js reads the same numbers.
"""
import io, math, os, sys, urllib.request
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, zoom

CACHE, OUT = sys.argv[1], sys.argv[2]
NT, NR, R0, R1, LO, HI = 1536, 176, 640.0, 3900.0, -30.0, 720.0
TW, TH = 4096, 640
Z = 12
# name, lat, lon, half width of the window in real km, bearing (deg), distance, size in the game (radius, m), height factor, turn (deg)
MASSIFS = [
    ('matterhorn', 45.976, 7.658, 7.0, 178, 1750, 1050, 1.28, 200),
    ('montblanc', 45.865, 6.900, 11.0, 128, 2150, 1350, 1.12, 20),
    ('trecime', 46.605, 12.300, 7.0, 82, 1650, 950, 1.25, 90),
    ('eiger', 46.560, 7.990, 10.0, 232, 2050, 1300, 1.12, 150),
    ('paine', -50.960, -73.020, 9.0, 24, 1850, 1100, 1.25, 60),
    ('ecrins', 44.920, 6.360, 9.0, 322, 2100, 1250, 1.10, 250),
]

def tile(x, y):
    p = os.path.join(CACHE, f'{Z}_{x}_{y}.png')
    if not os.path.exists(p):
        with urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png', timeout=60) as r: open(p, 'wb').write(r.read())
    a = np.asarray(Image.open(p).convert('RGB')).astype(np.float64)
    return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768

def window(lat, lon, km):
    """heights on a square window, and its metres per pixel"""
    n = 2 ** Z; fx = (lon + 180) / 360 * n; s = math.sin(math.radians(lat)); fy = (0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * n
    mpp = 156543.034 * math.cos(math.radians(lat)) / n; half = km * 1000 / mpp / 256
    x0, x1, y0, y1 = [int(math.floor(v)) for v in (fx - half, fx + half, fy - half, fy + half)]
    big = np.vstack([np.hstack([tile(x, y) for x in range(x0, x1 + 1)]) for y in range(y0, y1 + 1)])
    cx, cy, h = (fx - x0) * 256, (fy - y0) * 256, half * 256
    return big, cx, cy, h

def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

wins = []
for name, lat, lon, km, brg, dist, size, k, turn in MASSIFS:
    big, cx, cy, h = window(lat, lon, km)
    big = gaussian_filter(big, 0.7); lo = np.percentile(big, 6)
    wins.append((name, big - lo, cx, cy, h, math.radians(brg), dist, size, k * size / (km * 1000), math.radians(turn)))
    print(name, big.shape, 'relief', round(big.max() - lo), 'm ->', round((big.max() - lo) * k * size / (km * 1000)), 'm')

_g = np.random.default_rng(3); _F = [gaussian_filter(_g.standard_normal((512, 512)), 1, mode='wrap') * 3.5 for _ in range(5)]
def ridges(X, Y):
    """sharp-crested noise for the foothills, about 0 to 1"""
    s, a, out, keep = 340.0, 0.5, 0, 1
    for f in _F:
        n = 1 - np.minimum(1, np.abs(map_coordinates(f, [(Y / s * 2) % 512, (X / s * 2) % 512], order=3, mode='grid-wrap'))); out = out + a * n * n * keep; keep = np.clip(n * 1.3, 0, 1); s *= 0.47; a *= 0.5
    return out

def height(nt, nr):
    t = (np.arange(nt) / nt * 2 * np.pi)[None, :]; r = (R0 * (R1 / R0) ** (np.arange(nr) / (nr - 1)))[:, None]
    X, Y = r * np.cos(t), r * np.sin(t)
    # low wooded hills join the big groups, except towards two stretches of open sea
    hills = 40 + 26 * np.sin(3 * t + 1) * np.sin(r / 260 + 2 * t) + 18 * np.sin(11 * t + r / 120) + 9 * np.sin(23 * t - r / 70)
    gap = np.ones_like(X)
    for a, w in ((math.radians(282), 0.30), (math.radians(53), 0.10)):
        d = np.abs(np.angle(np.exp(1j * (t - a)))); gap *= smooth(w * 0.55, w * 1.5, d)
    H = (np.maximum(hills, 4) * 0.55 + 95 * ridges(X, Y)) * gap * smooth(3800, 2600, r)
    for name, big, cx, cy, h, a, dist, size, kv, turn in wins:
        dx, dy = X - dist * math.cos(a), Y - dist * math.sin(a); u, v = dx * math.cos(turn) - dy * math.sin(turn), dx * math.sin(turn) + dy * math.cos(turn)
        d = np.hypot(dx, dy) / size
        e = map_coordinates(big, [cy + v / size * h, cx + u / size * h], order=1, mode='nearest') * kv * smooth(1.06, 0.45, d)
        m = np.maximum(H, e); H = m + np.exp(-np.abs(H - e) / 12) * 3 * smooth(1.05, 0.9, d)   # a soft join
    shore = 800 + 70 * np.sin(2 * t + 0.6) + 45 * np.sin(5 * t + 2) + 22 * np.sin(13 * t) + 9 * np.sin(31 * t + 1)
    k = smooth(-60, 260, r - shore); H = -26 + (H + 26) * k
    return H * (1 - smooth(3500, 3900, r)) - 26 * smooth(3500, 3900, r), X, Y, r

H, X, Y, r = height(NT, NR)
np.round((np.clip(H, LO, HI) - LO) / (HI - LO) * 65535).astype('<u2').T.tofile(os.path.join(OUT, 'heights.bin'))   # bearing after bearing
print('highest', round(H.max()), 'angle', round(math.degrees(np.arctan2(H, r).max()), 1))

# the finer maps
H, X, Y, r = height(TW, TH)
dlog = math.log(R1 / R0) / (TH - 1)
P = np.pad(H, ((0, 0), (2, 2)), mode='wrap'); gt = (np.gradient(P, axis=1)[:, 2:-2]) / (r * 2 * np.pi / TW); gr = np.gradient(H, axis=0) / (r * dlog)
t = (np.arange(TW) / TW * 2 * np.pi)[None, :]
gx, gy = gr * np.cos(t) - gt * np.sin(t), gr * np.sin(t) + gt * np.cos(t)
L = np.sqrt(gx * gx + gy * gy + 1); N = np.stack([-gx / L, 1 / L, -gy / L], -1)
save = lambda a, name, q: Image.fromarray(np.clip(np.round(a), 0, 255).astype(np.uint8)).save(os.path.join(OUT, name), quality=q, subsampling=0)
save(N * 127.5 + 127.5, 'relief.jpg', 88)
W = np.pad(H, ((0, 0), (200, 200)), mode='wrap')
occ = sum(np.clip((gaussian_filter(W, s, mode='nearest') - W) / (s * 2.4), -0.6, 1) * w for s, w in ((3, 0.5), (9, 0.6), (26, 0.5)))[:, 200:-200]
light = np.clip(0.8 - 0.75 * occ, 0.2, 1)
rng = np.random.default_rng(7); noise = lambda n: zoom(rng.standard_normal((TH // n + 2, TW // n + 2)), n, order=3)[:TH, :TW]
nz = 0.6 * noise(16) + 0.4 * noise(5)
steep = 1 - N[..., 1]
snow = smooth(150, 235, H + 26 * nz - 40 * gaussian_filter(occ * -1, 1)) * smooth(0.62, 0.36, steep + 0.03 * nz)
wood = smooth(125, 60, H + 22 * nz) * smooth(0.42, 0.24, steep + 0.04 * nz)
save(np.stack([light, snow, wood], -1) * 255, 'cover.jpg', 86)
prev = np.clip(N @ np.array([-.5, .62, -.6]), 0, 1)[..., None] * light[..., None] * (np.array([120, 112, 104]) * (1 - snow - wood)[..., None].clip(0) + 245 * snow[..., None] + np.array([50, 70, 35]) * wood[..., None])
Image.fromarray(np.clip(prev * 1.3, 0, 255).astype(np.uint8)[::-1]).save(os.path.join(CACHE, 'preview.png'))
