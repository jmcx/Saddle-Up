// The turtles you can ride: a giant tortoise (B.swims === 'land') and a giant sea turtle (B.swims === 'sea').
// index.html builds the ordinary rig first (so mounting, leading, tack care, friends' animals and the rest keep working), then
// dressTurtle() hides the horse and hangs a turtle's body on it, and poseTurtle() moves that body every frame.
// Shell: one dome whose plates (five down the middle, four each side, a ring of small ones round the rim) are painted and
// embossed from the same function. Limbs and head: lofted tubes wearing a tileable scale pattern.
// Everything is in the rig's own units (metres): origin on the ground under the middle, +z forward, +x left.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V3 = THREE.Vector3, TAU = Math.PI * 2, PI = Math.PI;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = sm(0, 1, x - i), v = sm(0, 1, y - j); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v); };

const KIND = {
  sea: { L: 2.15, W: 1.72, H: 0.5, rim: 0.36, belly: 0.13, p: 2.1, q: 0.82, seat: 0.16, hue: 0 },
  land: { L: 1.95, W: 1.46, H: 0.84, rim: 0.48, belly: 0.27, p: 2.7, q: 0.66, seat: 0.1, hue: 1 },
};
// a point of the shell: t 0 at the top .. 1 at the rim, th the bearing (0 = forward, towards +x)
function shellAt(K, t, th, out) {
  const r = Math.sin(t * PI / 2), c = Math.cos(th), s = Math.sin(th), back = Math.max(0, -c), sea = K.hue === 0;
  const x = s * K.W / 2 * (1 + 0.06 * c - (sea ? 0.3 : 0.06) * back * back), z = c * K.L / 2 - (sea ? 0.07 : 0.05) * Math.exp(-((Math.atan2(s, c) / 0.4) ** 2)) * r;
  let y = K.rim + K.H * Math.pow(Math.max(0, 1 - Math.pow(r, K.p)), K.q);
  if (sea) y += 0.03 * Math.exp(-((x * r / 0.07) ** 2)) * (1 - t) - 0.05 * back * back * r + 0.02 * sm(0.9, 1, t); else y += 0.05 * sm(0.86, 1, t) * (0.3 + back);
  return out.set(x * r, y, z * r);
}
// height of the shell over (x, z)
function topAt(K, x, z) { const nx = x / (K.W / 2), nz = z / (K.L / 2), r = Math.min(1, Math.hypot(nx, nz)); return K.rim + K.H * Math.pow(Math.max(0, 1 - Math.pow(r, K.p)), K.q); }

// ---------------------------------------------------------------- the plates
const PLATES = [[0, 0.68], [0, 0.35], [0, 0.0], [0, -0.35], [0, -0.66]];
for (const [x, z] of [[0.46, 0.5], [0.57, 0.17], [0.56, -0.19], [0.44, -0.51]]) PLATES.push([x, z], [-x, z]);
const RIM = 0.845, MARG = 24;
// plate at (x, z) of the flattened shell: e = how far to its nearest edge, c = its middle, id
const _pl = { e: 0, cx: 0, cz: 0, id: 0 };
function plateAt(x, z) {
  const t = Math.hypot(x, z), a = Math.atan2(x, z);
  if (t > RIM) { const u = (a / TAU + 0.5) * MARG, i = Math.floor(u), f = u - i, m = (i + 0.5) / MARG * TAU - PI; _pl.e = Math.min(t - RIM, Math.min(f, 1 - f) * TAU / MARG * t); _pl.cx = Math.sin(m) * 0.95; _pl.cz = Math.cos(m) * 0.95; _pl.id = 20 + i; return _pl; }
  let d1 = 9, d2 = 9, a1 = 0, a2 = 0;
  for (let i = 0; i < PLATES.length; i++) { const d = (x - PLATES[i][0]) ** 2 + (z - PLATES[i][1]) ** 2; if (d < d1) { d2 = d1; a2 = a1; d1 = d; a1 = i; } else if (d < d2) { d2 = d; a2 = i; } }
  const p = PLATES[a1], q = PLATES[a2];
  _pl.e = Math.min((d2 - d1) / (2 * Math.hypot(p[0] - q[0], p[1] - q[1])), RIM - t); _pl.cx = p[0]; _pl.cz = p[1]; _pl.id = a1; return _pl;
}
const bump = (K, P, x, z) => K.hue === 0
  ? 0.016 * sm(0, 0.03, P.e) + 0.004 * Math.sin(Math.atan2(x - P.cx, z - P.cz) * 26 + P.id) * sm(0.02, 0.09, P.e)
  : 0.02 * sm(0, 0.03, P.e) + 0.05 * sm(0.02, 0.17, P.e) + 0.0045 * Math.sin(P.e * 210) * sm(0.01, 0.04, P.e) * (1 - sm(0.13, 0.19, P.e));
const C = (h) => new THREE.Color(h), _c = new THREE.Color();
function normalsFrom(h, n, texel, wrap) {
  const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), im = g.createImageData(n, n), at = (i, j) => wrap ? h[((j + n) % n) * n + (i + n) % n] : h[clamp(j, 0, n - 1) * n + clamp(i, 0, n - 1)];
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k += 4) {
    const dx = (at(i + 1, j) - at(i - 1, j)) / (2 * texel), dy = (at(i, j - 1) - at(i, j + 1)) / (2 * texel), l = 1 / Math.hypot(dx, dy, 1);
    im.data[k] = (-dx * l * 0.5 + 0.5) * 255; im.data[k + 1] = (-dy * l * 0.5 + 0.5) * 255; im.data[k + 2] = (l * 0.5 + 0.5) * 255; im.data[k + 3] = 255;
  }
  g.putImageData(im, 0, 0); return new THREE.CanvasTexture(c);
}
function paint(n, f) {
  const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), im = g.createImageData(n, n), h = new Float32Array(n * n), o = new THREE.Color();
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k += 4) { h[k / 4] = f(i, j, o); o.convertLinearToSRGB(); im.data[k] = clamp(o.r, 0, 1) * 255; im.data[k + 1] = clamp(o.g, 0, 1) * 255; im.data[k + 2] = clamp(o.b, 0, 1) * 255; im.data[k + 3] = 255; }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return [t, h];
}
function shellMat(K) {
  const N = 768, sea = K.hue === 0, pal = sea ? [C(0x23150c), C(0x6b3f1c), C(0xc08a45), C(0x160e08)] : [C(0x231912), C(0x8a6a38), C(0xd0ac62), C(0x1a120c)];
  const [map, h] = paint(N, (i, j, o) => {
    const x = ((i + 0.5) / N - 0.5) / 0.48, z = -((j + 0.5) / N - 0.5) / 0.48, P = plateAt(x, z), dx = x - P.cx, dz = z - P.cz, a = Math.atan2(dx, dz), d = Math.hypot(dx, dz);
    if (sea) {      // rays of amber and dark brown fanning out of each plate
      const ray = noise(a * 5.5 + P.id * 17, d * 5 + P.id) * 0.65 + noise(a * 15 + P.id * 5, d * 9) * 0.35;
      o.copy(pal[0]).lerp(pal[1], sm(0.25, 0.5, ray)).lerp(pal[2], sm(0.52, 0.78, ray) * 0.85); o.multiplyScalar(0.85 + 0.3 * noise(x * 40, z * 40));
    } else {        // straw-coloured, with a dark blotch on the front of each plate, and a ring for every year
      const ring = 0.5 + 0.5 * Math.sin(P.e * 210), blot = noise(x * 9 + 3, z * 9 + 7) * 0.5 + 0.5 * sm(-0.1, 0.16, dz + Math.abs(dx) * 0.5) ;
      o.copy(pal[1]).lerp(pal[2], 0.35 + 0.5 * sm(0.06, 0.2, P.e) + 0.18 * ring).lerp(pal[0], sm(0.5, 0.68, blot) * 0.86 * (1 - sm(0.13, 0.2, P.e) * 0.75)); o.multiplyScalar(0.84 + 0.3 * noise(x * 46, z * 46));
    }
    o.lerp(pal[3], 0.85 * (1 - sm(0.002, 0.014, P.e))); return bump(K, P, x, z) + 0.0016 * noise(x * 70, z * 70);
  });
  const nm = normalsFrom(h, N, K.L / 0.96 / N * 1.1, false); map.anisotropy = nm.anisotropy = 8;
  return new THREE.MeshPhysicalMaterial({ map, normalMap: nm, roughness: sea ? 0.36 : 0.55, clearcoat: sea ? 0.5 : 0.12, clearcoatRoughness: 0.35 });
}
// a tile of scales: uneven cells, dark inside with pale edges (sea) or grey-brown with dark creases (land)
function skinMat(K) {
  const N = 384, G = 9, sea = K.hue === 0, pts = []; for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) pts.push([(i + 0.5 * (j % 2) + 0.24 + 0.5 * hash(i, j)) / G, (j + 0.24 + 0.5 * hash(j, i + 40)) / G]);
  const A = sea ? C(0x3b3324) : C(0x6a5c45), B = sea ? C(0x6d5c3c) : C(0x8d7c5d), E = sea ? C(0xd3c294) : C(0x332a1e);
  const [map, h] = paint(N, (i, j, o) => {
    const x = i / N, y = 1 - j / N, ci = Math.floor(x * G), cj = Math.floor(y * G); let d1 = 9, d2 = 9, id = 0;
    for (let b = -1; b <= 1; b++) for (let a = -2; a <= 1; a++) { const ii = (ci + a + G) % G, jj = (cj + b + G) % G, p = pts[jj * G + ii]; let dx = Math.abs(x - p[0]) % 1, dy = Math.abs(y - p[1]); dx = Math.min(dx, 1 - dx); dy = Math.min(dy, 1 - dy); const d = dx * dx + dy * dy; if (d < d1) { d2 = d1; d1 = d; id = jj * G + ii; } else if (d < d2) d2 = d; }
    const e = (Math.sqrt(d2) - Math.sqrt(d1)) * G, k = sm(0.05, 0.28, e); o.copy(E).lerp(_c.copy(A).lerp(B, hash(id, 3)), k); return 0.006 * sm(0, 0.35, e);
  });
  const nm = normalsFrom(h, N, 0.5 / N, true); for (const t of [map, nm]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; }
  return new THREE.MeshStandardMaterial({ map, normalMap: nm, normalScale: new THREE.Vector2(0.8, 0.8), vertexColors: true, roughness: sea ? 0.5 : 0.78 });
}

// ---------------------------------------------------------------- shapes
// a tube through keys [x, y, z, a (half width across), b (half height)], with scales of `tile` metres and a colour multiplier
function loft(keys, { rows = 26, ring = 18, up = [0, 1, 0], tile = 0.34, col = () => 1, sharp = 1 } = {}) {
  const P = new THREE.CatmullRomCurve3(keys.map(k => new V3(k[0], k[1], k[2])), false, 'centripetal'), A = new THREE.CatmullRomCurve3(keys.map((k, i) => new V3(k[3], k[4], i)), false, 'catmullrom', 0.4);
  const pos = [], uv = [], cs = [], idx = [], p = new V3(), T = new V3(), S = new V3(), U = new V3(...up), B = new V3(), a = new V3(); let run = 0; const last = new V3();
  for (let i = 0; i <= rows; i++) {
    const t = i / rows; P.getPoint(t, p); P.getTangent(t, T); A.getPoint(t, a); S.crossVectors(U, T).normalize(); B.crossVectors(T, S); if (i) run += p.distanceTo(last); last.copy(p);
    const cap = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (t - 0.94) / 0.06), 2)));
    for (let j = 0; j <= ring; j++) {
      const th = j / ring * TAU, c = Math.cos(th), s = Math.sin(th), w = Math.max(0.002, a.x) * cap * c, h = Math.max(0.002, a.y) * cap * Math.sign(s) * Math.pow(Math.abs(s), sharp);
      pos.push(p.x + S.x * w + B.x * h, p.y + S.y * w + B.y * h, p.z + S.z * w + B.z * h); uv.push(j / ring * Math.max(1, Math.round(TAU * (keys[1][3] + keys[1][4]) / 2 / tile)), run / tile);
      const k = col(t, s, c); cs.push(...(typeof k === 'number' ? [k, k, k] : k));
      if (i < rows && j < ring) { const q = i * (ring + 1) + j; idx.push(q, q + 1, q + ring + 1, q + 1, q + ring + 2, q + ring + 1); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal; for (let i = 0; i <= rows; i++) { const q = i * (ring + 1), r = q + ring; const x = n.getX(q) + n.getX(r), y = n.getY(q) + n.getY(r), z = n.getZ(q) + n.getZ(r), l = 1 / (Math.hypot(x, y, z) || 1); n.setXYZ(q, x * l, y * l, z * l); n.setXYZ(r, x * l, y * l, z * l); }
  return g;
}
function mirror(g) { const m = g.clone(), p = m.attributes.position, n = m.attributes.normal, ix = m.index.array; for (let i = 0; i < p.count; i++) { p.setX(i, -p.getX(i)); n.setX(i, -n.getX(i)); } for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } return m; }
function plain(g, hex) { const n = g.attributes.position.count, a = new Float32Array(n * 3), c = C(hex); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }

const MADE = {};      // geometry and textures of each kind, made once (friends ride them too)
function make(kind) {
  if (MADE[kind]) return MADE[kind];
  const K = KIND[kind], sea = kind === 'sea', G = {}, v = new V3();
  {   // the dome: embossed where the plates are
    const R = 44, M = 120, pos = [], uv = [], idx = [], e = new V3(), a = new V3(), b = new V3();
    for (let i = 0; i <= R; i++) for (let j = 0; j <= M; j++) {
      const t = i / R, th = j / M * TAU, x = Math.sin(th) * t, z = Math.cos(th) * t; shellAt(K, t, th, v); shellAt(K, Math.min(1, t + 0.01), th, a).sub(shellAt(K, Math.max(0, t - 0.01), th, e)); shellAt(K, Math.max(0.05, t), th + 0.02, b).sub(shellAt(K, Math.max(0.05, t), th - 0.02, e)); a.cross(b).normalize(); if (a.y < 0) a.negate(); if (i === 0) a.set(0, 1, 0);
      let k = bump(K, plateAt(x, z), x, z) * (1 - sm(0.97, 1, t)); v.addScaledVector(a, k);
      if (sea && t > 0.9) { const u = (th / TAU + 0.5) * MARG, f = u - Math.floor(u), bk = sm(0.1, 0.9, -Math.cos(th)); v.x *= 1 + 0.03 * bk * (t - 0.9) * 10 * (Math.abs(f - 0.5) * -2 + 0.5); v.z *= 1 + 0.04 * bk * (t - 0.9) * 10 * (Math.abs(f - 0.5) * -2 + 0.5); }
      pos.push(v.x, v.y, v.z); uv.push(0.5 + 0.48 * x, 0.5 + 0.48 * z); if (i < R && j < M) { const q = i * (M + 1) + j; idx.push(q, q + M + 1, q + 1, q + 1, q + M + 1, q + M + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); G.shell = g;
  }
  {   // the underside: in from the rim and down to the flat pale breastplate
    const R = 16, M = 72, pos = [], cs = [], idx = [], dark = C(sea ? 0x2c2418 : 0x2a2117), pale = C(sea ? 0xd9c48c : 0xb99b5e);
    for (let i = 0; i <= R; i++) for (let j = 0; j <= M; j++) {
      const u = i / R, th = j / M * TAU, r = lerp(0.995, 0, Math.pow(u, 1.15)); shellAt(K, 1, th, v); const y = lerp(v.y, K.belly, sm(0, 0.42, u)), in2 = sm(0.05, 0.5, u);
      pos.push(v.x * r, y, v.z * r); _c.copy(dark).lerp(pale, in2).multiplyScalar(1 - 0.35 * (1 - sm(0, 0.02, Math.min(Math.abs(v.x * r), Math.abs(((v.z * r * 2.4 + 9) % 1) - 0.5) / 2.4)))); cs.push(_c.r, _c.g, _c.b);
      if (i < R && j < M) { const q = i * (M + 1) + j; idx.push(q, q + M + 1, q + 1, q + 1, q + M + 1, q + M + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); g.setIndex(idx); g.computeVertexNormals(); G.under = g;
  }
  const belly = (t, s) => 1 + 1.1 * sm(0.1, -0.7, s) * (sea ? 1 : 0.2);
  if (sea) {
    G.head = loft([[0, -0.02, -0.5, 0.17, 0.13], [0, -0.01, -0.22, 0.165, 0.135], [0, 0.03, 0, 0.15, 0.14], [0, 0.06, 0.14, 0.165, 0.165], [0, 0.065, 0.28, 0.16, 0.165], [0, 0.035, 0.42, 0.115, 0.125], [0, -0.005, 0.51, 0.055, 0.075], [0, -0.03, 0.545, 0.02, 0.03]], { rows: 40, ring: 28, tile: 0.42,
      col: (t, s, c) => { const b = belly(t, s), beak = sm(0.86, 0.93, t), mouth = t > 0.74 ? 1 - 0.75 * Math.exp(-(((s + 0.28) / 0.07) ** 2)) * sm(0.74, 0.8, t) : 1; return [lerp(b, 1.9, beak) * mouth, lerp(b, 1.6, beak) * mouth, lerp(b, 1.05, beak) * mouth]; } });
    G.fl = loft([[-0.12, 0, 0, 0.17, 0.09], [0.06, 0, 0.03, 0.185, 0.085], [0.32, 0, 0.1, 0.2, 0.065], [0.66, -0.01, 0.08, 0.195, 0.045], [1.02, -0.02, -0.1, 0.145, 0.03], [1.3, -0.03, -0.36, 0.075, 0.018], [1.42, -0.03, -0.55, 0.02, 0.008]], { rows: 34, ring: 20, tile: 0.44, sharp: 1.35, col: (t, s, c) => (s < 0 ? 1.7 : 1) * (1 + 0.5 * sm(0.75, 1, Math.abs(c))) });
    G.hl = loft([[-0.1, 0, 0.05, 0.11, 0.07], [0.06, 0, 0, 0.13, 0.065], [0.24, 0, -0.16, 0.16, 0.045], [0.36, 0, -0.38, 0.17, 0.028], [0.42, 0, -0.56, 0.11, 0.014], [0.43, 0, -0.64, 0.03, 0.008]], { rows: 22, ring: 18, tile: 0.4, sharp: 1.3, col: (t, s, c) => (s < 0 ? 1.7 : 1) * (1 + 0.5 * sm(0.75, 1, Math.abs(c))) });
  } else {
    G.head = loft([[0, -0.1, -0.5, 0.13, 0.13], [0, -0.03, -0.22, 0.105, 0.11], [0, 0.03, 0, 0.1, 0.105], [0, 0.07, 0.12, 0.125, 0.12], [0, 0.08, 0.24, 0.125, 0.122], [0, 0.055, 0.35, 0.09, 0.095], [0, 0.03, 0.41, 0.045, 0.055], [0, 0.02, 0.43, 0.015, 0.02]], { rows: 38, ring: 26, tile: 0.3,
      col: (t, s) => { const beak = sm(0.9, 0.95, t), mouth = t > 0.76 ? 1 - 0.7 * Math.exp(-(((s + 0.3) / 0.07) ** 2)) * sm(0.76, 0.82, t) : 1; return [lerp(1, 1.3, beak) * mouth, lerp(1, 1.1, beak) * mouth, lerp(1, 0.8, beak) * mouth]; } });
    const leg = (f) => { const g = loft([[0, 0.1, 0, 0.16, 0.17], [0.02, -0.06, 0.02 * f, 0.165, 0.175], [0.05, -0.2, 0.05 * f, 0.14, 0.15], [0.06, -0.34, 0.05 * f, 0.125, 0.135], [0.06, -0.44, 0.05 * f, 0.14, 0.155], [0.06, -0.478, 0.05 * f, 0.15, 0.165], [0.06, -0.482, 0.05 * f, 0.07, 0.08]], { rows: 26, ring: 20, up: [0, 0, 1], tile: 0.26 }); return g; };
    const claws = () => [-0.09, -0.032, 0.032, 0.09].map(x => { const c = new THREE.ConeGeometry(0.026, 0.1, 8); c.rotateX(1.75); c.translate(0.06 + x, -0.45, 0.205 - Math.abs(x) * 0.35); return plain(c, 0x3a2f22); });
    G.fl = leg(1); G.hl = leg(-0.6); G.claws = mergeGeometries(claws());
  }
  G.tail = loft([[0, 0, 0.1, 0.09, 0.07], [0, -0.02, -0.08, 0.06, 0.05], [0, -0.06, -0.22, 0.03, 0.028], [0, -0.09, -0.3, 0.008, 0.008]], { rows: 12, ring: 12, tile: 0.25, col: belly });
  G.fr = mirror(G.fl); G.hr = mirror(G.hl);
  // the saddle: a pad that follows the shell, a raised seat, a bar to hold on to, and straps down to the rim
  const sheet = (x0, x1, z0, z1, off, n = 16) => { const g = new THREE.PlaneGeometry(1, 1, n, n), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) + 0.5, w = p.getY(i) + 0.5, x = lerp(x0, x1, u), z = lerp(z1, z0, w), edge = Math.min(u, 1 - u, w, 1 - w) * 12; p.setXYZ(i, x, topAt(K, x, z) + (typeof off === 'function' ? off(u, w) : off) * Math.min(1, edge) + 0.02, z); } const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g.computeVertexNormals(); const nn = g.attributes.normal; if (nn.getY(nn.count >> 1) < 0) { for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g.computeVertexNormals(); } return g; };
  const sz = K.seat; G.pad = plain(sheet(-0.36, 0.36, sz - 0.34, sz + 0.42, 0.022), 0xffffff);
  G.seat = plain(sheet(-0.22, 0.22, sz - 0.27, sz + 0.24, (u, w) => 0.05 + 0.06 * sm(0.7, 1, w)), 0xffffff);
  const ty = topAt(K, 0, sz + 0.31) + 0.03, bar = new THREE.TorusGeometry(0.125, 0.017, 8, 20, PI).scale(1, 1.55, 1).translate(0, ty, sz + 0.31), feet = [-1, 1].map(s => new THREE.CylinderGeometry(0.03, 0.035, 0.05, 10).translate(s * 0.125, ty, sz + 0.31)); G.bar = mergeGeometries([plain(bar, 0xffffff), ...feet.map(f => plain(f, 0xffffff))]); G.barTop = ty + 0.19;
  const strap = (th0, z) => { const n = 26, w = 0.032, pos = [], idx = []; for (let i = 0; i <= n; i++) { const x = lerp(0.3, 1.0, i / n) * Math.sign(th0) * K.W / 2 * 0.985, zz = z * (1 - 0.15 * i / n), nx = Math.abs(x) / (K.W / 2), lim = Math.sqrt(Math.max(0, 1 - Math.min(0.999, (zz / (K.L / 2)) ** 2))), X = Math.sign(x) * Math.min(nx, lim * 0.995) * K.W / 2; for (const s of [-1, 1]) { const Z = zz + s * w, th = Math.atan2(X / K.W, Z / K.L), t = Math.asin(Math.min(1, Math.hypot(X / (K.W / 2), Z / (K.L / 2)))) * 2 / PI; shellAt(K, t, th, v); pos.push(v.x * 1.012, v.y + 0.026, v.z); } if (i < n) { const q = i * 2; th0 > 0 ? idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2) : idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return plain(g, 0xffffff); };
  G.straps = mergeGeometries([strap(1, sz + 0.28), strap(-1, sz + 0.28), strap(1, sz - 0.24), strap(-1, sz - 0.24)]);
  return MADE[kind] = { K, G, shell: shellMat(K), skin: skinMat(K) };
}

// ---------------------------------------------------------------- putting it on the rig
export function dressTurtle(R) {
  const kind = R.B.swims, { K, G, shell, skin } = make(kind), sea = kind === 'sea';
  R.root.traverse(o => { if (o.isMesh) { o.layers.set(31); o.castShadow = false; } }); for (const o of R.extras ?? []) o.layers.set(31);      // the horse underneath is never drawn
  R.root.userData.batched = true;
  const mesh = (g, m, parent, rec = true) => { const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = rec; parent.add(o); return o; };
  const T = new THREE.Group(); R.body.add(T);
  const under = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }); mesh(G.shell, shell, T); mesh(G.under, under, T);
  const neck = new THREE.Group(); neck.position.set(0, sea ? 0.27 : 0.42, K.L / 2 - (sea ? 0.02 : 0.05)); T.add(neck); mesh(G.head, skin, neck);
  const eyeM = new THREE.MeshPhysicalMaterial({ color: 0x0b0806, roughness: 0.06, clearcoat: 1 }), ex = sea ? 0.137 : 0.104, ey = sea ? 0.105 : 0.115, ez = sea ? 0.29 : 0.25, er = sea ? 0.036 : 0.026;
  for (const s of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(er, 16, 12), eyeM, neck); e.position.set(s * ex, ey, ez); const lid = mesh(plain(new THREE.TorusGeometry(er * 1.05, er * 0.34, 8, 20), sea ? 0xffffff : 0xcfcfcf), skin, neck); lid.position.set(s * (ex + er * 0.32), ey, ez); lid.rotation.y = s * (PI / 2 - 0.22); }
  const limb = (g, x, y, z, flex) => { const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.order = 'YXZ'; T.add(o); let m = skin; const u = { value: 0 };
    if (flex) { m = skin.clone(); m.onBeforeCompile = (sh) => { sh.uniforms.uFlex = u; sh.vertexShader = 'uniform float uFlex;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  { float k = abs(position.x) / 1.4; transformed.y += uFlex * k * k; }'); }; m.customProgramCacheKey = () => 'flip'; }
    mesh(g, m, o); if (G.claws) mesh(x > 0 ? G.claws : (G.clawsR ??= G.claws.clone().translate(-0.12, 0, 0)), under, o).position.z = z > 0 ? 0 : -0.08; return { o, x, y, z, flex: u, sx: Math.sign(x), front: z > 0 }; };
  const legs = sea ? [limb(G.fl, 0.52, 0.29, 0.56, true), limb(G.fr, -0.52, 0.29, 0.56, true), limb(G.hl, 0.36, 0.26, -0.72), limb(G.hr, -0.36, 0.26, -0.72)] : [limb(G.fl, 0.42, 0.48, 0.58), limb(G.fr, -0.42, 0.48, 0.58), limb(G.hl, 0.42, 0.48, -0.56), limb(G.hr, -0.42, 0.48, -0.56)];
  const tail = new THREE.Group(); tail.position.set(0, sea ? 0.27 : 0.36, -K.L / 2 + 0.06); T.add(tail); mesh(G.tail, skin, tail);
  // tack: the names js/features/care.js knows
  const leather = (hex, r = 0.55) => new THREE.MeshStandardMaterial({ color: hex, roughness: r, side: THREE.DoubleSide }), t = R.tack;
  if (t) {
    const padM = leather(0xf1eee6, 0.9), seatM = leather(0x6b4023), strapM = leather(0x3a2414), barM = new THREE.MeshStandardMaterial({ color: 0x3a2414, roughness: 0.5 });
    t.parts.pad.splice(0, 99, mesh(G.pad, padM, T)); t.parts.saddle.splice(0, 99, mesh(G.seat, seatM, T)); t.parts.girth.splice(0, 99, mesh(G.straps, strapM, T)); t.parts.bridle.splice(0, 99, mesh(G.bar, barM, T)); t.parts.noseband.length = t.parts.flash.length = 0;
    const sy = topAt(K, 0, K.seat) + 0.115;
    t.seatPos.set(0, sy, K.seat); t.handsBody.set(0.1, G.barTop, K.seat + 0.31); t.restBody.set(0, G.barTop, K.seat + 0.31); t.leatherTopBody = (sx) => new V3(sx * 0.25, sy - 0.05, K.seat); t.widthAt = () => 0.3;
  }
  R.turtle = { kind, K, T, neck, legs, tail, sy: t ? t.seatPos.y : 1, topAt: (x, z) => topAt(K, x, z), phase: 0, sw: 0, tuck: 0, amp: 0 };
  return R;
}

// a sea turtle carved in stone, for the sunken temple (js/features/reef.js): one geometry, positions and normals only
export function stoneTurtle() {
  const { K, G } = make('sea'), P = [], put = (g, x = 0, y = 0, z = 0, ry = 0, rz = 0) => { const c = g.clone(); for (const k of Object.keys(c.attributes)) if (k !== 'position' && k !== 'normal') c.deleteAttribute(k); if (rz) c.rotateZ(rz); if (ry) c.rotateY(ry); P.push(c.translate(x, y, z)); };
  put(G.shell); put(G.under); put(G.head, 0, 0.27, K.L / 2); for (const s of [1, -1]) { put(s > 0 ? G.fl : G.fr, s * 0.52, 0.29, 0.56, s * 0.3, s * 0.35); put(s > 0 ? G.hl : G.hr, s * 0.36, 0.26, -0.72, 0, s * 0.1); } put(G.tail, 0, 0.27, -K.L / 2 + 0.06);
  return mergeGeometries(P);
}

// ---------------------------------------------------------------- moving it
// g: { speed, up (climbing speed in the water), tuck (true: pulled into its shell), graze }
export function poseTurtle(R, s, g, dt, time) {
  const Q = R.turtle, K = Q.K, sea = Q.kind === 'sea', v = Math.abs(s.speed), turn = s.turn, W = s.swim, L = Q.legs, spin = v < 0.3 ? Math.abs(turn) : 0;
  const sw = Q.sw = damp(Q.sw, W ? 1 : 0, 4, dt), tk = Q.tuck = damp(Q.tuck, g.tuck ? 1 : 0, g.tuck ? 9 : 3, dt), land = 1 - sw, vy = W ? W.vy : 0;
  const go = clamp(v / (sea ? 1.2 : 1.6) + spin, 0, 1), effort = clamp(v / 7 + Math.max(0, vy) / 4, 0, 1);
  Q.amp = damp(Q.amp, 0.22 + 0.78 * clamp(v / 2.2 + Math.abs(vy) / 2.5 + spin * 0.5, 0, 1), 2.5, dt);
  const f = W ? lerp(0.32, 1.0, effort) * (sea ? 1 : 1.5) : Math.min(sea ? 1.9 : 2.3, Math.max(v, spin * 0.8) / (sea ? 1.5 : 1.15));
  Q.phase = (Q.phase + dt * f * Math.sign(s.speed || 1)) % 1; if (Q.phase < 0) Q.phase += 1; const ph = Q.phase * TAU;
  // the whole body: nose up or down with the climb, leaning into turns, rocking along on land
  const pitch = Q.pitch = damp(Q.pitch ?? 0, W ? -Math.atan2(vy, Math.max(3, v)) * 0.85 : 0, 3.5, dt), roll = Q.roll = damp(Q.roll ?? 0, W ? -turn * 0.3 : 0, 3, dt), py = 0.5;
  const surf = W && !W.deep ? 1 : 0; Q.surf = damp(Q.surf ?? 0, surf, 3, dt);
  const b = R.body, tp = pitch + s.slope * land + sw * 0.05 * Math.sin(ph + 0.6) * Q.amp + land * go * (sea ? 0.05 * Math.sin(ph) : 0.014 * Math.sin(ph * 2)) + Q.surf * 0.02 * Math.sin(time * 1.1);
  b.scale.set(1, 1, 1); b.rotation.set(tp, 0, roll + land * go * (sea ? 0 : 0.03 * Math.sin(ph)) + Q.surf * 0.025 * Math.sin(time * 0.83));
  b.position.set(0, py * (1 - Math.cos(tp)) + sw * 0.05 * Math.sin(ph) * Q.amp + Q.surf * 0.035 * Math.sin(time * 1.4) + land * ((sea ? 0.06 * Math.max(0, Math.sin(ph)) : 0.015 * Math.cos(ph * 2)) * go - (K.belly - 0.02) * (sea ? 1 - go : 1) * (sea ? 1 : tk)), -py * Math.sin(tp));
  // limbs
  for (let i = 0; i < 4; i++) {
    const l = L[i], o = l.o, sx = l.sx, in_ = 1 - 0.62 * tk; let rx = 0, ry = 0, rz = 0, up = 0;
    if (sea && l.front) {
      const beat = Math.sin(ph), a = Q.amp, st = ((Q.phase + 0.25) % 1), back = st < 0.55 ? st / 0.55 : 1 - (st - 0.55) / 0.45;      // on the sand both flippers row together
      rx = lerp(0, 0.5 * Math.cos(ph) * a + 0.05, sw); ry = lerp(lerp(0.25, lerp(-0.5, 0.55, back), go), 0.16 - 0.22 * Math.cos(ph) * a + turn * sx * 0.12, sw); rz = sx * lerp(-0.1 + (st > 0.55 ? 0.34 * Math.sin((st - 0.55) / 0.45 * PI) : 0) * go, lerp(0.05 + 0.62 * beat * a, -0.3 + 0.34 * beat * a, Q.surf), sw);
      l.flex.value = lerp(-0.08, -0.42 * Math.cos(ph - 0.35) * a * (1 - 0.5 * Q.surf), sw);
    } else if (sea) { const k = Math.sin(ph * (W ? 0.5 : 1) + (sx > 0 ? 0 : PI) * (W ? 1 : 0)); ry = -sx * turn * 0.35 * sw + (land * go * 0.3 + sw * 0.12) * k; rz = sx * (-0.12 * land + 0.1 * sw * k); rx = 0.16 * sw * k; }
    else {
      const p = (Q.phase + (l.front === (sx > 0) ? 0 : 0.5) + (l.front ? 0 : 0.06)) % 1, A = lerp(0.2, 0.5, go), stance = p < 0.6, u = stance ? p / 0.6 : (p - 0.6) / 0.4, walk = stance ? lerp(-A, A, u) : lerp(A, -A, u * u * (3 - 2 * u));
      const pad = Math.sin(ph + (l.front === (sx > 0) ? 0 : PI)); rx = lerp(walk * go, 0.35 + 0.75 * pad * Q.amp, sw); up = land * go * (stance ? 0 : 0.09 * Math.sin(u * PI)); rz = sx * lerp(0, 0.45 + 0.2 * Math.cos(ph) * Q.amp, sw); ry = spin * turn * 0.2 * land;
    }
    o.rotation.set(rx * (1 - tk), ry + tk * (sea ? 0.9 : 0), rz * (1 - tk)); o.scale.setScalar(in_); o.position.set(l.x * (1 - 0.3 * tk), l.y + up, l.z * (1 - 0.22 * tk));
  }
  // head: out and looking about; down to eat; right back inside when it hides
  const look = (1 - clamp(v, 0, 1)) * (Math.sin(time * 0.43 + (s.seed ??= Math.random() * 9)) * 0.35 + Math.sin(time * 0.19) * 0.2), gz = s.graze * land;
  Q.neck.rotation.set((sea ? -0.1 : -0.28) * land + gz * 0.75 - tp * 0.45 + 0.05 * Math.sin(ph) * go - sw * 0.06 + gz * 0.05 * Math.sin(time * 5), turn * 0.4 + look * (1 - gz), 0);
  Q.neck.position.z = K.L / 2 - (sea ? 0.02 : 0.05) - tk * (sea ? 0.34 : 0.52) + (sea ? 0 : 0.04 * Math.sin(time * 0.31) * (1 - tk)) + gz * 0.06; Q.neck.position.y = (sea ? 0.27 : 0.42) + tk * (sea ? 0.02 : 0.03); Q.neck.scale.setScalar(1 - 0.12 * tk);
  Q.tail.rotation.set(0.1, 0.25 * Math.sin(time * 1.3) - turn * 0.3, 0);
}
