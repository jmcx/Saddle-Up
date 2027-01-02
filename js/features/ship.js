// The tall ship that sails round the bay. You can land on her, get off, walk about on deck and ring the bell while she carries you along.
// Her deck is a SU.world.decks floor and her sides, masts and cargo are SU.world.blocks, all moved with her every frame (SHIP.step, called
// before anyone else moves), and whoever is aboard is moved by the same amount, with the camera.
// Under the hatch a ramp leads down to her hold and the horses who sail with her (ship/hold.js).
// Ship coordinates: x forwards, z to starboard, y up from the waterline.
import { initHold } from './ship/hold.js';
export function init(SU) {
  const { THREE, scene, mergeGeometries, util: { clamp, lerp, damp, smooth, TAU } } = SU, W = SU.world, SEA = W.SEA.level, SHIP = W.SHIP;
  const V3 = THREE.Vector3, col = new THREE.Color(), v = new V3();
  let seed = 977; const rnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
  const LEN = 26, BEAM = 7, D0 = 4.2, D1 = 6.4, QX = -12, RX = -5.4, RZ = 3, RAIL = 1.15, KEEL = -3.2;   // half length and breadth, main deck, quarterdeck (aft of QX), its two ramps (from RX, outside ±RZ)
  const hb = (x) => { const u = x / LEN; return BEAM * (u > 0 ? Math.pow(Math.max(0, 1 - Math.pow(u, 3.2)), 0.8) : 1 - 0.28 * Math.pow(-u, 2.5)); };
  const railY = (x) => (x < QX ? D1 : D0) + RAIL + (x > 14 ? 1.1 * Math.pow((x - 14) / 12, 2) : 0);
  const rampY = (x) => lerp(D0, D1, clamp((RX - x) / 6, 0, 1));
  // the hold: its floor, its ends, and the hatch (HX0..HX1, ±HZ) where a ramp goes down towards the stern
  const HF = 0.8, AFT = -14, FORE = 20, HX0 = -10, HX1 = -2, HZ = 1.35, hatch = (x, z) => x > HX0 && x < HX1 && Math.abs(z) < HZ, inner = (x) => hb(x) * 0.951 - 0.3, hatchY = (x) => lerp(HF, D0, clamp((x - HX0) / (HX1 - HX0), 0, 1));
  const holdH = (x, z) => x < AFT || x > FORE || Math.abs(z) > inner(x) ? null : hatch(x, z) ? hatchY(x) : HF;
  // the height of the deck at (x, z), or null off the ship and over the hatch
  const deckH = (x, z) => { if (x < -LEN || x > LEN - 0.6 || Math.abs(z) > hb(x) || hatch(x, z)) return null; return x < QX ? D1 : x < RX && Math.abs(z) > RZ ? rampY(x) : D0; };
  // what someone at height y stands on or over: the deck, or the hold under it
  const floorAt = (x, z, y) => { const d = deckH(x, z); return d !== null && y >= d - 0.9 ? d : holdH(x, z) ?? d; };

  // ------------------------------------------------------------------ building her
  const tl = new THREE.TextureLoader(), tex = (f, srgb) => { const t = tl.load(f); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const wood = new THREE.MeshStandardMaterial({ map: tex('assets/build/planks_diff.jpg', true), normalMap: tex('assets/build/planks_nor.jpg'), vertexColors: true, roughness: 0.82, side: THREE.DoubleSide });
  const plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.85, roughness: 0.3 });
  const Wd = [], Pl = [], Gd = [];
  const at = (g, x, y, z, ry = 0, rx = 0, rz = 0) => { if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); return g.translate(x, y, z); };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
  // colour, and for wood the planks mapped in metres along the ship
  const put = (list, hex, g, shade) => {
    if (!g.attributes.normal) g.computeVertexNormals(); if (g.index) g = g.toNonIndexed(); Array.isArray(hex) ? col.setRGB(...hex) : col.set(hex);
    const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = shade ? shade(x, y, z) : 1, f = i - i % 3, ax = Math.abs(n.getX(f)), ay = Math.abs(n.getY(f)), az = Math.abs(n.getZ(f));
      c.set([col.r * k, col.g * k, col.b * k], i * 3);
      uv.set(ay > ax && ay > az ? [z / 2.2, x / 2.2] : ax > az ? [y / 2.2, z / 2.2] : [y / 2.2, x / 2.2], i * 2);
    }
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); list.push(g);
  };
  const HULL = [0.62, 0.4, 0.26], DARK = [0.34, 0.22, 0.15], DECK = [1.25, 1.05, 0.8], SPAR = [0.85, 0.6, 0.4], CREAM = 0xf3e8cf, RED = 0xb8322a, IRON = 0x2b2c30;
  // a surface from a grid of points
  const grid = (nu, nv, f) => { const P = [], I = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) P.push(...f(i / nu, j / nv)); for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; I.push(a, b, a + 1, b, b + 1, a + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g; };
  const wide = (x, y) => hb(x) * (y < 0 ? 0.94 * Math.sqrt(Math.max(0, 1 - (y / (KEEL - 0.05)) ** 2)) : lerp(0.94, 1, clamp(y / D0, 0, 1))), rake = (x, y) => x > 0 ? x * lerp(0.84, 1, clamp((y - KEEL) / (D0 - KEEL), 0, 1)) : x;
  const beam = (a, b, r, hex, list = Pl, n = 5) => { const d = new V3().subVectors(b, a), g = cyl(r, r, d.length(), n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.clone().normalize())); put(list, hex, g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)); };
  for (const s of [-1, 1]) {
    const side = (x0, x1, y0, y1, hex, inset = 0) => put(Wd, hex, grid(Math.ceil((x1 - x0) / 1.1), 9, (u, t) => { const x = lerp(x0, x1, u), y = lerp(typeof y0 === 'number' ? y0 : y0(x), typeof y1 === 'number' ? y1 : y1(x), t); return [rake(x, y), y, s * Math.max(0, wide(x, y) - inset)]; }), (x, y) => y < 0.15 ? 0.55 : 1);
    side(-LEN, LEN, KEEL, D0, HULL); side(QX, LEN, D0, railY, [0.5, 0.3, 0.2]); side(QX, LEN - 0.4, D0, railY, DECK, 0.24);
    side(-LEN, QX, D0, railY, [0.5, 0.3, 0.2]); side(-LEN, QX, D1, railY, DECK, 0.24);
    // the cap along the top of her sides, and two painted bands
    for (const [x0, x1] of [[-LEN, QX], [QX, LEN]]) for (const [dy, r, hex, w] of [[0, 0.16, DARK, 0.1], [-RAIL - 0.15, 0.1, null, -0.06]]) {
      const pts = []; for (let i = 0; i <= 26; i++) { const x = lerp(x0 + (x0 === QX ? 0.01 : 0), x1, i / 26), y = railY(x) + dy; pts.push(new V3(x, y, s * Math.max(0, hb(x) - w))); }
      const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, r, 6); hex ? put(Wd, hex, g) : put(Pl, 0xd9a441, g);
    }
    // the ramp up to the quarterdeck, with slats for hooves
    put(Wd, DECK, grid(6, 2, (u, t) => { const x = lerp(RX, RX - 6, u); return [x, rampY(x) + 0.02, s * lerp(RZ, hb(x) - 0.03, t)]; })); put(Wd, DECK, grid(1, 2, (u, t) => { const x = lerp(RX - 6, QX, u); return [x, D1 + 0.02, s * lerp(RZ, hb(x) - 0.03, t)]; }));
    put(Wd, HULL, grid(6, 1, (u, t) => { const x = lerp(RX, QX, u); return [x, lerp(D0, rampY(x), t), s * RZ]; }));
    for (let x = RX - 0.4; x > RX - 6; x -= 0.55) put(Wd, DARK, at(box(0.09, 0.07, hb(x) - RZ - 0.5), x, rampY(x) + 0.04, s * (RZ + hb(x) - 0.1) / 2, 0, 0, -Math.atan2(D1 - D0, 6)));
  }
  for (const [x0, x1, n] of [[AFT, HX0, 4], [HX1, LEN - 0.3, 28]]) put(Wd, DECK, grid(n, 2, (u, t) => { const x = lerp(x0, x1, u); return [x, D0, lerp(-1, 1, t) * hb(x) * 0.985]; }));
  for (const s of [-1, 1]) put(Wd, DECK, grid(8, 1, (u, t) => { const x = lerp(HX0, HX1, u); return [x, D0, s * lerp(HZ, hb(x) * 0.985, t)]; }));
  put(Wd, DECK, grid(14, 2, (u, t) => { const x = lerp(-LEN, QX, u); return [x, D1, lerp(-1, 1, t) * hb(x) * 0.985]; }));
  // her stern: a flat back with gilded windows
  put(Wd, HULL, grid(1, 12, (u, t) => { const y = lerp(KEEL + 0.1, railY(-LEN), t); return [-LEN, y, lerp(-1, 1, u) * wide(-LEN, y)]; }));
  put(Wd, DARK, at(box(0.3, 0.22, hb(-LEN) * 2 + 0.3), -LEN, railY(-LEN), 0));
  for (let i = -2; i <= 2; i++) { put(Gd, 0xffffff, at(box(0.1, 1.5, 1.25), -LEN - 0.04, 4.5, i * 1.75)); put(Pl, 0x35556b, at(box(0.1, 1.22, 0.98), -LEN - 0.08, 4.5, i * 1.75)); put(Gd, 0xffffff, at(box(0.06, 1.3, 0.07), -LEN - 0.13, 4.5, i * 1.75)); put(Gd, 0xffffff, at(box(0.06, 0.07, 1.05), -LEN - 0.13, 4.55, i * 1.75)); }
  // the front of the cabin under the quarterdeck: a door and two windows, and a rail above
  put(Wd, HULL, at(box(0.16, D1 - D0, RZ * 2), QX, (D0 + D1) / 2, 0)); put(Wd, [0.75, 0.3, 0.2], at(box(0.12, 1.85, 1.15), QX + 0.07, D0 + 0.93, 0)); put(Gd, 0xffffff, at(new THREE.SphereGeometry(0.07, 8, 6), QX + 0.17, D0 + 0.95, 0.4));
  for (const s of [-1, 1]) { put(Gd, 0xffffff, at(box(0.1, 0.95, 1.15), QX + 0.07, D0 + 1.2, s * 1.75)); put(Pl, 0xffd98a, at(box(0.1, 0.78, 0.98), QX + 0.1, D0 + 1.2, s * 1.75)); put(Wd, DARK, at(box(0.06, 0.8, 0.06), QX + 0.16, D0 + 1.2, s * 1.75)); }
  put(Wd, DARK, at(box(0.18, 0.14, RZ * 2), QX + 0.02, D1 + 1.05, 0)); for (let z = -RZ; z <= RZ + 0.01; z += 0.5) put(Wd, SPAR, at(cyl(0.05, 0.07, 1.05, 7), QX + 0.02, D1 + 0.5, z));
  // masts, yards, sails filled by the wind, ropes, pennants
  const MASTS = [[15, D0, 27, 3, 14], [0, D0, 32, 3, 15.5], [-19, D1, 23, 2, 12]];
  for (const [x, y0, h, n, w0] of MASTS) {
    put(Wd, SPAR, at(cyl(0.17, 0.36, h, 12), x, y0 + h / 2, 0)); for (const y of [0.9, 1.1]) put(Pl, IRON, at(cyl(0.38, 0.38, 0.08, 12), x, y0 + y, 0));
    const low = y0 + 8.6, sh = (y0 + h - 1.2 - low) / n;
    for (let k = 0; k < n; k++) {
      const w = w0 - k * 2.6, y = low + (k + 0.5) * sh, hh = sh * 0.9;
      put(Pl, CREAM, grid(14, 8, (u, t) => { const a = u * 2 - 1, b = t * 2 - 1; return [x + 0.45 + 2.2 * (1 - a * a * 0.8) * (1 - b * b * 0.8), y + b * hh / 2 - (b < 0 ? 0.5 * (1 - a * a) * b : 0), a * w / 2 * (1 - 0.07 * (b + 1))]; }), (_, yy, zz) => 0.95 + 0.05 * Math.sign(Math.sin(zz * 5.2)) * (Math.abs(Math.sin(zz * 5.2)) < 0.15 ? -1 : 0.4));
      put(Wd, SPAR, at(cyl(0.11, 0.11, w + 0.9, 7), x + 0.35, y + hh / 2, 0, 0, Math.PI / 2));
    }
    put(Pl, RED, grid(12, 1, (u, t) => [x - 0.2 - u * 3.4, y0 + h - 0.1 - t * lerp(0.9, 0.1, u), 0.28 * Math.sin(u * 7) * u]));
    const top = y0 + h * 0.52;
    for (const s of [-1, 1]) { const foot = [-1.5, -0.5, 0.5, 1.5].map(d => new V3(x - 0.7 + d, railY(x - 0.7 + d), s * (hb(x - 0.7 + d) - 0.1))), head = new V3(x, top, s * 0.2); for (const f of foot) beam(f, head, 0.035, 0x3a2d20, Pl, 4); for (let t = 0.06; t < 0.86; t += 0.055) beam(foot[0].clone().lerp(head, t), foot[3].clone().lerp(head, t), 0.02, 0x4a3a2a, Pl, 3); }
  }
  put(Wd, SPAR, at(cyl(0.13, 0.28, 14, 10), LEN + 4.6, 8, 0, 0, 0, -1.2));
  const tip = new V3(LEN + 11, 10.5, 0); for (const [y, x1] of [[28.8, 0], [19.8, -4]]) { const a = new V3(15.2, y, 0), b = tip.clone().setX(tip.x + x1).setY(tip.y + x1 * 0.38), c = new V3(17.5, D0 + 6, 0.9); beam(a, b, 0.03, 0x3a2d20, Pl, 4); put(Pl, CREAM, grid(8, 8, (u, t) => { const p = a.clone().lerp(b, 0.1 + 0.85 * u), q = a.clone().lerp(c.clone().setX(c.x + x1 * 0.2), 0.1 + 0.85 * u); p.lerp(q, t); return [p.x, p.y, p.z + 1.3 * Math.sin(Math.PI * t) * u * (1 - 0.5 * u)]; })); }
  beam(new V3(0, 35.3, 0), new V3(15, 30.3, 0), 0.03, 0x3a2d20, Pl, 4); beam(new V3(-19, 28.8, 0), new V3(0, 34.8, 0), 0.03, 0x3a2d20, Pl, 4); beam(new V3(-LEN, railY(-LEN), 0), new V3(-19, 28.8, 0), 0.03, 0x3a2d20, Pl, 4);
  // solid things, in her own coordinates: x, z, half length, half depth, bottom, top, turned by
  const solid = [];
  const S = (x, z, hl, hd, y0, y1, a = 0, o = {}) => { const q = { x, z, a, b: { x: 0, z: 0, ux: 1, uz: 0, hl, hd, y0: 0, y1: 0, low: true, quiet: true, ...o }, y0, y1 }; solid.push(q); return q; };
  for (let x = -LEN; x < LEN - 0.1; x += 2) {                                        // the hull, in slices, and the sides round the deck
    const x1 = Math.min(x + 2, LEN), w = Math.min(hb(x), hb(x1)), y = x < QX ? D1 : D0, xe = Math.min(x1, LEN - 0.3); if (w > 0.4) S(x + 1, 0, 1, w, KEEL, (x >= AFT && x < FORE ? HF : y) - 0.06);
    for (const s of [-1, 1]) { const za = s * (hb(x) - 0.12), zb = s * (hb(xe) - 0.12), L = Math.hypot(xe - x, zb - za); S((x + xe) / 2, (za + zb) / 2, L / 2, 0.14, KEEL, y + RAIL, Math.atan2(zb - za, xe - x)); }
  }
  S(-LEN + 0.1, 0, 0.14, hb(-LEN), D1 - 0.5, D1 + RAIL); S(LEN - 1.6, 0, 0.14, 1.6, D0, D0 + 2); S(QX, 0, 0.12, RZ, D0, D1 + 1.1);
  for (const s of [-1, 1]) for (const k of [1, 2]) S(RX - 1 - k * 2, s * (RZ + 1.9), 1, 1.85, D0 - 0.5, rampY(RX - k * 2) - 0.15);
  for (const [x, y0] of MASTS) S(x, 0, 0.3, 0.3, x < AFT ? y0 : HF, y0 + 30);
  // cargo and cannons along the sides, clear of the middle where you land
  const barrel = (x, z, y = D0) => { put(Wd, SPAR, at(new THREE.LatheGeometry([[0, 0], [0.34, 0], [0.44, 0.35], [0.46, 0.55], [0.44, 0.75], [0.34, 1.1], [0, 1.1]].map(p => new THREE.Vector2(...p)), 14), x, y, z)); for (const h of [0.25, 0.85]) put(Pl, IRON, at(cyl(0.44, 0.44, 0.06, 14), x, y + h, z)); S(x, z, 0.38, 0.38, y, y + 1.1); };
  const crate = (x, z, r, y = D0, a = 0) => { put(Wd, [1, 0.78, 0.55], at(box(r, r, r), x, y + r / 2, z, a)); for (const e of [0.04, r - 0.04]) put(Wd, DARK, at(box(r + 0.06, 0.1, r + 0.06), x, y + e, z, a)); S(x, z, r / 2, r / 2, y, y + r); };
  barrel(2.2, 5.9); barrel(3.2, 6); barrel(2.3, -5.9); crate(19.2, 2.9, 1.1); crate(20.4, 2.6, 0.8); barrel(19.3, -3.2); crate(-22.5, 3.9, 1, D1, 0.3); barrel(-23.5, -3.9, D1); barrel(-22.5, -4.2, D1);
  for (const s of [-1, 1]) for (const x of [-2.6, 6, 11]) { const z = s * (hb(x) - 1.25); put(Pl, IRON, at(cyl(0.15, 0.24, 2, 12), x, D0 + 0.72, z + s * 0.35, 0, s * Math.PI / 2)); put(Pl, IRON, at(cyl(0.2, 0.2, 0.14, 12), x, D0 + 0.72, z + s * 1.33, 0, Math.PI / 2)); put(Wd, [0.7, 0.28, 0.18], at(box(0.62, 0.42, 1.2), x, D0 + 0.42, z)); for (const a of [-1, 1]) for (const b of [-0.38, 0.38]) put(Wd, DARK, at(cyl(0.18, 0.18, 0.12, 12), x + a * 0.36, D0 + 0.18, z + b, 0, 0, Math.PI / 2)); S(x, z, 0.42, 0.75, D0, D0 + 1); }
  const tooTall = S(HX1 - 0.3, 0, 0.1, HZ, D0 - 0.3, D0 + 1.3);      // (only there for the giraffe)
  // a grating over the fore hold, coils of rope, lanterns on the stern
  put(Wd, DARK, at(box(3, 0.06, 2.6), 7.5, D0 + 0.01, 0)); for (let i = -5; i <= 5; i++) { put(Wd, SPAR, at(box(0.07, 0.05, 2.5), 7.5 + i * 0.27, D0 + 0.05, 0)); if (Math.abs(i) < 5) put(Wd, SPAR, at(box(2.9, 0.05, 0.07), 7.5, D0 + 0.05, i * 0.27)); }
  for (const [x, z, y] of [[17, -3.9, D0], [-4.2, 2.2, D0], [-16.6, 4.6, D1]]) for (let k = 0; k < 4; k++) put(Pl, 0xb79a66, at(new THREE.TorusGeometry(0.42 - k * 0.03, 0.05, 6, 20), x, y + 0.05 + k * 0.09, z, 0, Math.PI / 2));
  for (const z of [-4, 0, 4]) { put(Pl, IRON, at(cyl(0.04, 0.05, 1.1, 6), -LEN + 0.05, railY(-LEN) + 0.5, z)); put(Gd, 0xffffff, at(cyl(0.05, 0.3, 0.25, 8), -LEN + 0.05, railY(-LEN) + 1.65, z)); put(Pl, 0xffe2a0, at(cyl(0.2, 0.15, 0.5, 8), -LEN + 0.05, railY(-LEN) + 1.3, z)); }

  const ship = new THREE.Group(); ship.name = 'ship'; ship.rotation.order = 'YXZ'; scene.add(ship);
  for (const [list, mat] of [[Wd, wood], [Pl, plain], [Gd, gold]]) { const m = new THREE.Mesh(mergeGeometries(list), mat); m.castShadow = m.receiveShadow = true; ship.add(m); }
  // the wheel, which turns as she does, and the bell
  const mesh = (list, mat, x, y, z) => { const m = new THREE.Mesh(mergeGeometries(list), mat); m.castShadow = true; m.position.set(x, y, z); ship.add(m); return m; };
  const WG = []; put(WG, SPAR, new THREE.TorusGeometry(0.62, 0.05, 8, 28).rotateY(Math.PI / 2)); put(WG, DARK, cyl(0.13, 0.13, 0.2, 10).rotateZ(Math.PI / 2)); for (let i = 0; i < 8; i++) put(WG, SPAR, cyl(0.03, 0.04, 1.7, 6).translate(0, 0, 0).rotateX(i * Math.PI / 8));
  const wheel = mesh(WG, wood, -14.4, D1 + 1.2, 0), FG = []; put(FG, DARK, at(box(0.3, 1.2, 0.4), 0.3, -0.6, 0)); mesh(FG, wood, -14.4, D1 + 1.2, 0); S(-14.3, 0, 0.35, 0.6, D1, D1 + 1.8);
  const BX = QX + 0.55, BZ = 2.3, BY = D1 + 1.75, BF = []; put(BF, DARK, at(box(0.1, 0.9, 0.1), QX + 0.02, D1 + 1.45, BZ)); put(BF, DARK, at(box(0.75, 0.1, 0.1), QX + 0.3, BY + 0.1, BZ)); mesh(BF, wood, 0, 0, 0);
  const BG = []; put(BG, 0xffffff, new THREE.LatheGeometry([[0, 0], [0.09, -0.01], [0.14, -0.12], [0.17, -0.3], [0.25, -0.42], [0.22, -0.42], [0, -0.2]].map(p => new THREE.Vector2(...p)), 18)); const bell = mesh(BG, gold, BX, BY + 0.05, BZ);
  const hold3 = initHold(SU, { put, at, box, cyl, grid, S, D0, HF, AFT, FORE, HX0, HX1, HZ, inner, hatchY, wood, plain, ship, mergeGeometries, get now() { return now; }, world: (x, z) => ({ x: wx(now, x, z), z: wz(now, x, z) }), height: (x, z, h) => h + tilt(now, x, z), below: () => under, hatchView: () => on && (under || lx(now, SU.camFocus().x, SU.camFocus().z) < 5) });
  // her wake: foam that spreads and fades behind her, and lies along her sides
  const foam = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d');
    for (let i = 0; i < 2600; i++) { const t = Math.pow(rnd(0, 1), 1.5), w = lerp(0.17, 0.46, t), e = rnd(0, 1) < 0.6 ? (rnd(0, 1) < 0.5 ? -1 : 1) * rnd(0.75, 1) : rnd(-1, 1); g.fillStyle = `rgba(255,255,255,${0.3 * (1 - t) ** 1.3})`; g.beginPath(); g.ellipse(128 + e * w * 256, t * 512, rnd(1, 5), rnd(2, 9), rnd(-0.5, 0.5), 0, TAU); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(26, 100).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.receiveShadow = false; scene.add(m); return m;
  })();

  // ------------------------------------------------------------------ her course round the bay
  const route = new THREE.CatmullRomCurve3([[262, 120], [250, 30], [262, -90], [262, -165], [335, -285], [420, -350], [590, -330], [770, -190], [800, 60], [720, 300], [500, 350], [330, 300]].map(([x, z]) => new V3(x, 0, z)), true, 'centripetal');
  const RL = route.getLength(), SPEED = 3.2, sd = new V3(), sp = new V3();
  // where she is follows the clock on the wall, so that friends playing together all see her in the same place
  let T = Date.now() / 1000; const now = { x: 0, y: 0, z: 0, a: 0, c: 1, s: 0, rx: 0, rz: 0 }, old = { ...now };
  function pose(o) {
    const u = (T * SPEED / RL) % 1; route.getPointAt(u, sp); route.getTangentAt(u, sd);
    o.x = sp.x; o.z = sp.z; o.y = SEA + 0.16 * Math.sin(T * 0.8); o.a = Math.atan2(-sd.z, sd.x); o.c = Math.cos(o.a); o.s = Math.sin(o.a); o.rx = 0.016 * Math.sin(T * 0.62); o.rz = 0.01 * Math.sin(T * 0.8 + 1);
  }
  const lx = (o, x, z) => (x - o.x) * o.c - (z - o.z) * o.s, lz = (o, x, z) => (x - o.x) * o.s + (z - o.z) * o.c;     // world to ship
  const wx = (o, x, z) => o.x + x * o.c + z * o.s, wz = (o, x, z) => o.z - x * o.s + z * o.c;                           // ship to world
  const tilt = (o, x, z) => o.y + x * o.rz - z * o.rx;
  const deck = { x: 0, z: 0, r: LEN + 1, at: (x, z) => { const a = lx(now, x, z), b = lz(now, x, z), h = deckH(a, b); return h === null ? -Infinity : h + tilt(now, a, b); } };
  const low = { x: 0, z: 0, r: LEN + 1, at: (x, z) => { const a = lx(now, x, z), b = lz(now, x, z), h = holdH(a, b); return h === null ? -Infinity : h + tilt(now, a, b); } };
  W.decks.push(deck, low); const zone = { x: 0, z: 0, r: LEN + 10 }; W.blockZones.push(zone); for (const q of solid) W.blocks.push(q.b);
  function place() {
    const o = now; ship.position.set(o.x, o.y, o.z); ship.rotation.set(o.rx, o.a, o.rz);
    deck.x = low.x = zone.x = o.x; deck.z = low.z = zone.z = o.z;
    for (const q of solid) { const b = q.b, t = tilt(o, q.x, q.z), ca = Math.cos(q.a), sa = Math.sin(q.a); b.x = wx(o, q.x, q.z); b.z = wz(o, q.x, q.z); b.ux = ca * o.c + sa * o.s; b.uz = -ca * o.s + sa * o.c; b.y0 = q.y0 + t; b.y1 = q.y1 + t; }
    if (!SU.H?.B.ossicones) tooTall.b.y1 = -1e3;
    foam.position.set(wx(o, -31, 0), SEA + 0.05, wz(o, -31, 0)); foam.rotation.y = o.a;
  }
  // how much she carries something at (x, y, z): all the way on deck, less and less in the air above it, and wings (fly) also close beside
  // her, so that she doesn't sail away from under someone who is landing
  const hold = (o, x, y, z, fly) => { const a = lx(o, x, z), b = lz(o, x, z), out = Math.max(Math.abs(a) - LEN, Math.abs(b) - hb(clamp(a, -LEN, LEN)) - 0.1); if (out > 0) return fly ? smooth(clamp(1 - out / 14, 0, 1)) * (1 - smooth(clamp((y - o.y - D0 - 4) / 10, 0, 1))) : 0; const t = y - tilt(o, a, b), h = t - (floorAt(a, b, t) ?? D0); return h < -0.9 ? 0 : 1 - smooth(clamp((h - 4) / 10, 0, 1)); };
  const turned = () => Math.atan2(Math.sin(now.a - old.a), Math.cos(now.a - old.a));
  const _m = { x: 0, y: 0, z: 0 };
  function moved(x, z) { const a = lx(old, x, z), b = lz(old, x, z); _m.x = wx(now, a, b) - x; _m.z = wz(now, a, b) - z; _m.y = tilt(now, a, b) - tilt(old, a, b); return _m; }
  function carry(s) {
    const k = s.swim ? 0 : hold(old, s.x, s.rootY, s.z, s.fly && !s.fly.ext); if (!k) return 0;
    const m = moved(s.x, s.z), dx = m.x * k, dz = m.z * k; s.x += dx; s.z += dz; s.prevX += dx; s.prevZ += dz; s.rootY += m.y * k; if (s.jump?.base !== undefined) s.jump.base += m.y * k; s.yaw += turned() * k; return k;
  }
  const level = (s, y) => y - tilt(now, lx(now, s.x, s.z), lz(now, s.x, s.z));                                            // height over her waterline
  const aboard = (s) => { const y = level(s, s.rootY); return hold(now, s.x, s.rootY, s.z) > 0 && y - (floorAt(lx(now, s.x, s.z), lz(now, s.x, s.z), y) ?? -99) < 0.4; };
  let on = false, under = false, told = false, seen = false, ring = 0, spray = 0;
  // nobody gets squeezed out through her sides, between a barrel and the rail (jumping over is another matter)
  SHIP.keep = (s, r) => {
    if (!on || !under && (s.fly || s.jump) || s.swim) return;
    const a = lx(now, s.x, s.z), b = lz(now, s.x, s.z), e = under ? clamp(a, AFT + 0.2 + r, FORE - 0.2 - r) : clamp(a, -LEN + 0.3 + r, LEN - 1.8 - r), w = Math.max(0, (under ? inner(e) - 0.15 : hb(e) - 0.26) - r), f = clamp(b, -w, w), d = Math.hypot(a - e, b - f);
    if (d > 1e-3 && d < 3) { s.x = wx(now, e, f); s.z = wz(now, e, f); }
  };
  // in the hold the camera stays between the floor, the sides and the deck overhead (on the ramp it may look down from the deck)
  SHIP.frame = (F, want) => {
    if (!on) return; const fa = lx(now, F.x, F.z), fb = lz(now, F.x, F.z);
    // a mast in the way: look past it from one side
    { const ca = lx(now, want.x, want.z) - fa, cb = lz(now, want.x, want.z) - fb, L = Math.hypot(ca, cb) || 1; for (const [x, y0] of MASTS) { if (x < AFT && under) continue; const u = ((x - fa) * ca - fb * cb) / L, o = ((x - fa) * cb + fb * ca) / L; if (u < 0.3 || u > L + 0.5 || Math.abs(o) > 0.9) continue; const k = (0.9 - Math.abs(o)) * (o < 0 ? -1 : 1) * Math.min(L / u, 3.5), a = fa + ca - cb / L * k, b = fb + cb + ca / L * k; want.x = wx(now, a, b); want.z = wz(now, a, b); break; } }
    if (!under) return; const y = level(F, F.rootY), ramp = hatch(fa, fb); if (ramp && y > HF + 1) return;
    let a = clamp(lx(now, want.x, want.z), AFT + 0.4, FORE - 0.4), b = clamp(lz(now, want.x, want.z), -inner(a) + 0.4, inner(a) - 0.4);
    if (!ramp && hatch(a, b)) { if (fa > HX1) a = HX1 + 0.3; else if (fa > HX0) b = Math.sign(fb) * (HZ + 0.35); }
    const t = tilt(now, a, b), open = hatch(a, b); want.set(wx(now, a, b), clamp(want.y, (open ? hatchY(a) + 0.7 : HF + 0.5) + t, (open ? D0 + 2 : D0 - 0.5) + t), wz(now, a, b));
  };
  SHIP.step = (dt) => {
    Object.assign(old, now);
    const wall = Date.now() / 1000, err = wall - T; T = SHIP.free ? T + dt : Math.abs(err) > 2 ? wall : T + dt * (1 + clamp(err, -0.5, 0.5) * 0.2);
    pose(now); place();
    const P = SU.player, st = SU.st; let k = 0;
    for (const h of SU.horses) { const q = carry(h.s); if (q) { h.R.root.position.set(h.s.x, h.s.rootY, h.s.z); h.R.root.rotation.y = h.s.yaw; } if (h.s === st) k = q; }
    if (P && (P.mode === 'free' || P.mode === 'toTake')) {
      k = hold(old, P.x, P.y ?? -99, P.z);
      if (k) { const m = moved(P.x, P.z); P.x += m.x; P.z += m.z; P.y += m.y; P.yaw += turned(); if (P.mode === 'toTake') { const f = moved(P.from.x, P.from.z); P.from.x += f.x; P.from.z += f.z; P.fromYaw += turned(); } }
    }
    if (k) for (const p of [SHIP.cam.pos, SHIP.cam.look]) { const m = moved(p.x, p.z); p.x += m.x * k; p.y += m.y * k; p.z += m.z * k; }
    if (k) SHIP.cam.yaw += turned() * k;
    const F = SU.camFocus(), d = Math.hypot(F.x - now.x, F.z - now.z); SHIP.near = d < 75 && F.rootY < SEA + 45;      // (no sea wind near her: it would blow you past the deck)
    SHIP.riding = P?.mode !== 'free' && P?.mode !== 'toTake' && aboard(st);
    const here = SHIP.riding || P?.mode === 'free' && k === 1;
    if (here && !on) { if (SHIP.riding && SU.gait > 1) SU.actions.setGait(1); if (!told) { told = true; SU.toast('⛵ Bienvenue à bord ! Le bateau t’emmène faire le tour de la baie', 'good'); } }
    on = here; const at0 = P?.mode === 'free' || P?.mode === 'toTake' ? P : st, h0 = on || under ? level(at0, at0 === P ? P.y ?? 0 : st.rootY) : 99, was = under;
    under = h0 < D0 - 0.95 && h0 > HF - 0.6 && holdH(lx(now, at0.x, at0.z), lz(now, at0.x, at0.z)) !== null;
    if (under && !was && !seen) { seen = true; SU.toast('🐴 L’écurie du bateau : va dire bonjour aux chevaux !', 'good'); }
    if (under && at0 === st) {
      if (SU.H.B.ossicones) { const p = SHIP.start(); put0(p.x, p.z, p.yaw, p.y); under = false; }      // no room for that neck
      else if (st.fly && !hatch(lx(now, st.x, st.z), lz(now, st.x, st.z))) { const top = HF + 0.9 + st.rootY - h0; if (st.rootY > top) { st.rootY = Math.max(top, st.rootY - 6 * dt); st.fly.vy = Math.min(st.fly.vy, 0); } }   // no flying up through the deck
    }
    if (SHIP.riding && st.speed > 4) st.speed = damp(st.speed, 3.5, 4, dt);
    // coming in too low to land: the wind off her side lifts you over the rail, and a little way in
    if (st.fly && !st.fly.ext && !under) {
      const a = lx(now, st.x, st.z), b = lz(now, st.x, st.z), e = clamp(a, -LEN, LEN - 2), w = hb(e), h = st.rootY - tilt(now, a, b) - (a < QX + 3 ? D1 : D0), ox = Math.abs(a - e), oz = Math.abs(b) - Math.max(0.3, w - 1.9);
      if ((ox > 0 || oz > 0) && ox < 7 && oz < 7.9 && h < 2.2 && h > -12) {
        st.fly.vy = damp(st.fly.vy, h < 1.6 ? 5 : 0.5, 7, dt);
        if (h > 1.2) { const ix = ox > 0 ? Math.sign(e - a) * 1.5 * dt : 0, iz = oz > 0 ? -Math.sign(b) * 1.5 * dt : 0; st.x += ix * now.c + iz * now.s; st.z += -ix * now.s + iz * now.c; }
      }
    }
    // someone who can neither fly nor swim went over the side
    if (!st.fly && !st.jump && !SU.H.B.wings && !SU.H.B.swims && P?.mode !== 'free' && st.rootY < SEA && W.baseH(st.x, st.z) < SEA - 3) { ashore(); SU.toast('Plouf ! Te voilà revenu sur la plage', 'info'); }
    // the wheel, the bell, spray at the bow
    wheel.rotation.x = damp(wheel.rotation.x, turned() / Math.max(dt, 1e-3) * 60, 1.5, dt); ring = Math.max(0, ring - dt / 3); bell.rotation.x = 0.6 * ring * Math.sin(T * 9);
    if (d < 130 && (spray -= dt) < 0) { spray = 0.09; const s = rnd(0, 1) < 0.5 ? -1 : 1, x = rnd(17, 21.5); v.set(wx(now, x, s * (hb(x) * 0.95 + 0.2)), SEA + 0.1, wz(now, x, s * (hb(x) * 0.95 + 0.2))); SU.fx.splash.spawn(v, 2, 0.9); }
  };
  function put0(x, z, yaw, y) { const s = SU.st; Object.assign(s, { x, z, yaw, prevX: x, prevZ: z, rootY: y, speed: 0, jump: null, fly: null, swim: null, rear: null, rvx: 0, rvz: 0 }); SU.actions.setGait(0); SHIP.cam.yaw = yaw; SHIP.cam.pos.set(x - Math.sin(yaw) * 7, y + 3, z - Math.cos(yaw) * 7); SHIP.cam.look.set(x, y + 1.2, z); }
  function ashore() { const b = W.toBeach(SU.st.x, SU.st.z); put0(b.x, b.z, b.yaw, W.groundH(b.x, b.z)); }
  // a place on deck, between the two big masts, looking forward
  SHIP.start = () => { const x = wx(now, 8.5, 0), z = wz(now, 8.5, 0); return { x, z, yaw: now.a + Math.PI / 2, y: deck.at(x, z) }; };
  SHIP.aboard = () => on;

  // ------------------------------------------------------------------ things to do
  function dong() {
    const A = SU.audio, ac = A.ctx; if (!ac || A.muted) return; const t = ac.currentTime + 0.01;
    for (const k of [0, 0.28]) for (const [f, g, l] of [[1180, 0.12, 1.8], [2390, 0.06, 1.1], [3320, 0.035, 0.7], [590, 0.05, 2.2]]) { const o = ac.createOscillator(), e = ac.createGain(); o.frequency.value = f; e.gain.setValueAtTime(0.0001, t + k); e.gain.exponentialRampToValueAtTime(g, t + k + 0.004); e.gain.exponentialRampToValueAtTime(0.0001, t + k + l); o.connect(e).connect(A.out); o.start(t + k); o.stop(t + k + l + 0.05); }
  }
  const spot = (x, z) => () => ({ x: wx(now, x, z), z: wz(now, x, z) }), me = {}, side = () => { SU.personPos(me); return lz(now, me.x, me.z) < 0 ? -1 : 1; };
  SU.interact.add({ id: 'ship-bell', label: 'Sonner la cloche du bateau', icon: '🔔', pos: spot(QX, BZ), radius: 3.2, modes: ['free', 'lead', 'ride'], when: () => on && !under, action: () => { ring = 1; dong(); } });
  // the side nearest to you, for getting aboard from the water and back
  const edge = () => { const s = side(), x = clamp(lx(now, me.x, me.z), -22, 18); return spot(x, s * hb(x))(); };
  SU.interact.add({ id: 'ship-board', label: 'Monter sur le bateau', icon: '⛵', pos: edge, radius: 6, modes: ['ride'], when: () => !!SU.st.swim && SU.st.rootY > SEA - 3, action: () => { const p = SHIP.start(); put0(p.x, p.z, p.yaw, p.y); } });
  SU.interact.add({ id: 'ship-leave', label: () => SU.H.B.swims ? 'Plonger dans la mer' : 'Retourner à la plage', icon: '🌊', pos: edge, radius: 2.6, modes: ['ride', 'lead'], when: () => on && !under && SHIP.riding && !SU.H.B.wings, action: () => {
    if (!SU.H.B.swims || SU.player.mode !== 'ride') { ashore(); return; }
    const s = side(), x = wx(now, 2, s * 11), z = wz(now, 2, s * 11); put0(x, z, now.a + (s < 0 ? Math.PI : 0), SEA + 0.5); SU.st.swim = { vy: 0, deep: false }; v.set(x, SEA, z); SU.fx.splash.spawn(v, 26, 2);
  } });

  pose(now); place(); Object.assign(old, now);
  SU.features.ship = { sail: (t) => { T = t; SHIP.free = true; },      // (for tests: put her somewhere on her route and let her go by the game's own time)
    group: ship, now, deck, solid, route, toWorld: (x, z) => spot(x, z)(), toShip: (x, z) => ({ x: lx(now, x, z), z: lz(now, x, z) }), deckH, holdH, hb, hold: hold3, get under() { return under; } };
}
