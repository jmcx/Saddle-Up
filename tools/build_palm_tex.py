# python3 maketex.py <mats dir> <out prefix e.g. assets/plants/palm> : palm trunk (Poly Haven palm_tree_bark, lower half, made to tile) and a painted leaflet
import sys, numpy as np
from PIL import Image, ImageFilter
mats, out = sys.argv[1], sys.argv[2]
H, B = 1024, 128
for k in ('diff', 'nor_gl', 'arm'):
    im = Image.open(f'{mats}/palm_tree_bark_{k}.jpg').convert('RGB'); assert im.size == (1024, 2048), im.size
    a = np.asarray(im, np.float32)[2048 - H - B:]            # rows: B extra then H
    o = a[B:].copy(); w = (np.arange(B) / (B - 1))[:, None, None]; w = w * w * (3 - 2 * w)
    o[H - B:] = o[H - B:] * (1 - w) + a[:B] * w
    # the scan has one dark drip mark that would repeat up the trunk: cover it with bark from further round, feathered
    o = np.roll(o, 200, 0); yy, xx = np.mgrid[0:H, 0:1024]
    m = np.clip(1 - np.maximum(np.abs(xx - 150) / 150, np.abs(yy - 270) / 270), 0, 1); m = np.clip(m * 5, 0, 1)[..., None]; m = m * m * (3 - 2 * m)
    o = np.roll(o * (1 - m) + np.roll(o, -520, 1) * m, -200, 0)
    Image.fromarray(np.clip(o + 0.5, 0, 255).astype(np.uint8)).save(f'{out}_trunk_{k}.jpg', quality=86)
# ---- leaflet: u across (x), v along (y up: base at the bottom row)
rng = np.random.default_rng(11); N = 1024
def smooth(shape, blur):
    a = rng.random(shape).astype(np.float32)
    im = Image.fromarray((a * 255).astype(np.uint8)).resize((N, N), Image.BICUBIC).filter(ImageFilter.GaussianBlur(blur))
    a = np.asarray(im, np.float32) / 255; return (a - a.mean()) / max(1e-6, a.std())
u = (np.arange(N) + 0.5) / N; v = 1 - (np.arange(N) + 0.5) / N
U, V = np.meshgrid(u, v)
veins = 0.55 * smooth((6, 340), 0.6) + 0.45 * smooth((10, 120), 1.0) + 0.3 * smooth((4, 40), 2)   # long streaks: fine across, slow along
blotch = smooth((9, 9), 30); grain = smooth((256, 256), 0.8)
rib = np.exp(-((U - 0.5) / 0.022) ** 2)
sec = 0.5 + 0.5 * np.cos((U - 0.5) * 2 * np.pi * 7)            # a few stronger parallel veins
base = np.array([0.105, 0.235, 0.070]); mid = np.array([0.215, 0.400, 0.105]); tip = np.array([0.400, 0.470, 0.150])
t = V[..., None]
col = np.where(t < 0.45, base + (mid - base) * np.clip(t / 0.45, 0, 1) ** 0.8, mid + (tip - mid) * np.clip((t - 0.45) / 0.55, 0, 1) ** 2.2)
shade = 1 + 0.065 * veins + 0.035 * blotch + 0.03 * grain + 0.05 * (sec ** 6) + np.where(U < 0.5, -0.05, 0.04) - 0.16 * np.abs(U - 0.5) * 2
col = col * shade[..., None]
yel = np.clip(0.5 * blotch - 0.4, 0, 1)[..., None] * np.clip(t * 1.4, 0, 1)      # the odd dry, yellow patch toward the tip
col = col * (1 - 0.5 * yel) + np.array([0.50, 0.47, 0.17]) * 0.5 * yel
ribcol = np.array([0.56, 0.62, 0.30]) * (0.92 + 0.08 * t) * (1 + 0.04 * grain[..., None])
col = col * (1 - rib[..., None]) + ribcol * rib[..., None]
Image.fromarray((np.clip(col, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f'{out}_frond_diff.jpg', quality=86)
h = 0.9 * rib + 0.10 * veins + 0.10 * sec ** 6 + 0.02 * grain - 0.5 * np.abs(U - 0.5)     # the blade folds down from the midrib
gx = np.gradient(h, axis=1) * N / 60; gy = -np.gradient(h, axis=0) * N / 60              # image rows run down, v runs up
n = np.dstack([-gx, -gy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
Image.fromarray(((n * 0.5 + 0.5) * 255 + 0.5).astype(np.uint8)).save(f'{out}_frond_nor_gl.jpg', quality=86)
print('textures written')
