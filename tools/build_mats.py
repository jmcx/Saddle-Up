# Prepares the buildings' scanned materials (Poly Haven, CC0) from the downloaded 1k pictures:
#   python3 tools/build_mats.py <folder with <id>_diff.jpg, <id>_nor_gl.jpg, <id>_arm.jpg> assets/build
# Each is saved under the game's own name; the colour picture is shifted to the colour the game wants (its grain kept), and the
# planks are turned a quarter so that they stand upright on a wall.
import sys, numpy as np
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
import os; os.makedirs(out, exist_ok=True)
#        game name   scan                      mean colour wanted   turn
MATS = [('planks',  'weathered_brown_planks', (128, 92, 62),       True),
        ('plaster', 'plastered_wall',         (232, 222, 200),     False),
        ('stone',   'old_stone_wall',         None,                False),
        ('concrete','concrete_floor_02',      (150, 147, 140),     False),
        ('slates',  'roof_slates_02',         (84, 90, 98),        False),
        ('iron',    'corrugated_iron_02',     (150, 150, 150),     False),
        ('brick',   'red_brick',              None,                False)]
for name, scan, mean, turn in MATS:
    d = np.asarray(Image.open(f'{src}/{scan}_diff.jpg').convert('RGB'), np.float32)
    if mean: d = np.clip(d * (np.array(mean, np.float32) / d.reshape(-1, 3).mean(0)), 0, 255)
    n = np.asarray(Image.open(f'{src}/{scan}_nor_gl.jpg').convert('RGB'), np.float32)
    a = np.asarray(Image.open(f'{src}/{scan}_arm.jpg').convert('RGB'), np.float32)
    if turn:                                     # a quarter turn anticlockwise; a normal (x, y) turns with it to (-y, x)
        d, n, a = np.rot90(d), np.rot90(n).copy(), np.rot90(a)
        n[..., 0], n[..., 1] = 255 - n[..., 1].copy(), n[..., 0].copy()
    for k, img in (('diff', d), ('nor', n), ('arm', a)):
        Image.fromarray(np.ascontiguousarray(img).astype(np.uint8)).save(f'{out}/{name}_{k}.jpg', quality=86)
    print('MAT', name)
