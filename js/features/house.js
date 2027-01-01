// The house on Sun Island: two floors you can walk all over. Downstairs a kitchen where you cook for real (fetch what the recipe needs,
// mix it, bake or fry it, sit down and eat it), a corner for hot chocolate, and a living room with a fire, a piano and a cat; up the
// stairs two bedrooms and a balcony with a telescope; outside a veranda and a vegetable garden.
// Its walls and furniture are solid (SU.world.blocks), its floors, stairs and roof are SU.world.decks. Animals stay outside (`hooves`).
export function init(SU) {
  const { THREE, scene, mergeGeometries, util: { clamp, lerp, damp, smooth, TAU } } = SU, W = SU.world, R0 = SU.features.island?.ranch, SC = SU.features.scenery;
  if (!R0) return;
  const V3 = THREE.Vector3, col = new THREE.Color(), PI = Math.PI;
  // metres from the middle of the house: x east, z north (the front, towards the yard), y up from the yard. F0, F1: the two floors
  const X = R0.x - 15, Y = R0.y, Z = R0.z - 14.5, HX = 10, HZ = 6.5, T = 0.35, F0 = 0.3, F1 = 3.6, TOP = 6.25, VZ = 9.4;
  let seed = 4711; const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); };

  // ------------------------------------------------------------------ building kit: pieces sorted by what they are made of. Out: seen from
  // afar; In: furniture, drawn only when you are near
  const Out = {}, In = {}; let L = Out, fy = 0;
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n), ball = (r, n = 12) => new THREE.SphereGeometry(r, n, Math.ceil(n * 0.7)), cone = (r, h, n = 12) => new THREE.ConeGeometry(r, h, n), ring = (r, t, n = 20, a = TAU) => new THREE.TorusGeometry(r, t, 7, n, a);
  // a box with soft edges: cushions, bread, worktops
  const soft = (w, h, d, r = 0.05, n = 2) => {
    const g = new THREE.BoxGeometry(1, 1, 1, 2 * n + 1, 2 * n + 1, 2 * n + 1), p = g.attributes.position, nn = g.attributes.normal, v = new V3(), q = Math.min(r, w / 2, h / 2, d / 2) * 0.999;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const cx = Math.sign(v.x) * (w / 2 - q), cy = Math.sign(v.y) * (h / 2 - q), cz = Math.sign(v.z) * (d / 2 - q); v.normalize(); nn.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, cx + v.x * q, cy + v.y * q, cz + v.z * q); }
    return g;
  };
  const at = (g, x, y, z, ry = 0, rx = 0, rz = 0) => { if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); return g.translate(x, y, z); };
  const paint = (g, hex) => { if (g.index) g = g.toNonIndexed(); Array.isArray(hex) ? col.setRGB(...hex) : col.set(hex); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([col.r, col.g, col.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const put = (kind, hex, g, x = 0, y = 0, z = 0, ...r) => { (L[kind] ??= []).push(paint(at(g, x, y + fy, z, ...r), hex)); };
  // colours that tint a scanned material (1 = as scanned), and plain paints
  const PINE = [1.25, 1.08, 0.86], OAK = [0.92, 0.74, 0.55], DARK = [0.5, 0.38, 0.28], WHITE = 0xf3ece0, WARM = [1, 0.97, 0.9], BLUE = 0x2f6fa8, SAGE = 0x8fa98a, CREAM = 0xf1e3c6, RED = 0xb8402f, GOLD = 0xd9a441, STEEL = 0xb9bec2, BLACK = 0x26272b, TEAL = 0x3f8f8c, PINK = 0xe59aa8, LEAF = 0x4f8a3d, TERRA = 0xb5653a, FUR = 0xd98a42;
  const block = (x, z, w, d, y0, y1, o = {}) => { const b = { x: X + x, z: Z + z, ux: 1, uz: 0, hl: w / 2, hd: d / 2, y0: Y + fy + y0, y1: Y + fy + y1, pad: 0.1, ...o }; W.blocks.push(b); return b; };
  const low = (x, z, w, d, h, y0 = 0) => block(x, z, w, d, y0, h, { low: true });
  const post = (x, z, r, h) => W.colliders.push({ type: 'tower', x: X + x, z: Z + z, y: Y + fy, r, h, cone: 0 });
  const deck = (x0, x1, z0, z1, f) => { const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; W.decks.push({ x: X + cx, z: Z + cz, r: Math.hypot(x1 - x0, z1 - z0) / 2, at: (wx, wz) => { const x = wx - X, z = wz - Z; if (x < x0 || x > x1 || z < z0 || z > z1) return -Infinity; const h = typeof f === 'number' ? f : f(x, z); return h === null ? -Infinity : Y + h; } }); };
  W.blockZones.push({ x: X, z: Z, r: 24 });

  // a wall along x (ax true) or z, at k, from u0 to u1, with openings { a, b, y0, y1 } (y0 = 0: a door). thin panels on it (solid = false) use the same
  function wall(kind, hex, ax, k, u0, u1, y0, y1, t, holes = [], solid = true) {
    const P = (a, b, c, d) => { if (b - a > 0.01 && d - c > 0.01) put(kind, hex, ax ? box(b - a, d - c, t) : box(t, d - c, b - a), ax ? (a + b) / 2 : k, (c + d) / 2, ax ? k : (a + b) / 2); };
    const B = (a, b, c, d) => { if (solid && b - a > 0.01) ax ? block((a + b) / 2, k, b - a, t, c, d) : block(k, (a + b) / 2, t, b - a, c, d); };
    let u = u0, s = u0;
    for (const h of holes.filter(h => h.a > u0 - 0.01 && h.b < u1 + 0.01).sort((p, q) => p.a - q.a)) { P(u, h.a, y0, y1); P(h.a, h.b, y0, Math.min(y1, h.y0)); P(h.a, h.b, Math.max(y0, h.y1), y1); u = h.b; if (!h.y0) { B(s, h.a, y0, y1); B(h.a, h.b, h.y1, y1); s = h.b; } }
    P(u, u1, y0, y1); B(s, u1, y0, y1);
  }
  // a window in an outside wall: white frame and bars, glass, blue shutters and a tiled sill outside, curtains inside. s: which way is outside
  const glass = [];
  function windowIn(ax, k, s, h, cloth) {
    const m = (h.a + h.b) / 2, w = h.b - h.a, H = h.y1 - h.y0, my = (h.y0 + h.y1) / 2, P = (kind, hex, g, u, y, o) => { if (!ax) g.rotateY(PI / 2); put(kind, hex, g, ax ? m + u : k + o, y, ax ? k + o : m + u); };
    for (const q of [-1, 1]) { P('paint', WHITE, box(0.07, H, 0.12), q * (w / 2 - 0.035), my, 0); P('paint', WHITE, box(w, 0.07, 0.12), 0, my + q * (H / 2 - 0.035), 0);
      const sx = q * (w * 0.75 + 0.02), so = s * (T / 2 + 0.03); P('paint', 0x2a6299, box(w / 2, H + 0.1, 0.03), sx, my, so); for (const e of [-1, 1]) { P('paint', 0x3878b4, box(0.07, H + 0.1, 0.05), sx + e * (w / 4 - 0.035), my, so + s * 0.01); P('paint', 0x3878b4, box(w / 2, 0.07, 0.05), sx, my + e * (H / 2 + 0.015), so + s * 0.01); } for (let i = 1; i < 14; i++) P('paint', 0x3878b4, box(w / 2 - 0.13, 0.045, 0.012).rotateX(s * 0.5), sx, my - H / 2 + i * H / 14, so + s * 0.02); }
    P('paint', WHITE, box(0.05, H, 0.08), 0, my, 0); P('paint', WHITE, box(w, 0.04, 0.08), 0, my + H * 0.14, 0); P('tiles', [1, 1, 1], box(w + 0.2, 0.06, 0.2), 0, h.y0 - 0.03, s * (T / 2 + 0.05)); P('planks', PINE, box(w + 0.1, 0.04, 0.3), 0, h.y0, -s * 0.16);
    const g = box(w, H, 0.02); if (!ax) g.rotateY(PI / 2); glass.push(g.translate(ax ? m : k, my + fy, ax ? k : m));
    if (cloth) { const was = L; L = In; const o = -s * (T / 2 + 0.07); P('paint', GOLD, cyl(0.018, 0.018, w + 0.7, 8).rotateZ(PI / 2), 0, h.y1 + 0.13, o);
      for (const q of [-1, 1]) for (let i = 0; i < 6; i++) P('cloth', cloth, cyl(0.04, 0.055, H + 0.3, 8), q * (w / 2 + 0.24 - i * 0.065), my + 0.0, o + (i % 2 ? 0.02 : -0.012)); L = was; }
  }

  const flower = (x, y, z, hex, k = 1, tip = 0.5) => { const a0 = rnd(TAU); for (let i = 0; i < 5; i++) put('cloth', hex, ball(0.03 * k, 5).scale(1, 0.25, 1.5).translate(0, 0, 0.036 * k).rotateX(-0.25).rotateY(a0 + i * TAU / 5).rotateX(tip), x, y, z); put('paint', GOLD, ball(0.014 * k, 5), x, y + 0.006, z); };
  const leaves = (x, y, z, n, r, hex, k = 1) => { for (let i = 0; i < n; i++) { const a = rnd(TAU), e = rnd(-0.2, 1.1), g = new THREE.PlaneGeometry(0.055 * k, 0.11 * k, 1, 2).translate(0, 0.055 * k, 0), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const t = p.getY(j) / (0.11 * k); p.setX(j, p.getX(j) * (t < 0.1 ? 0.3 : t > 0.9 ? 0.15 : 1)); p.setZ(j, -0.05 * k * t * t); } g.computeVertexNormals(); const d = rnd(0.3, 1) * r; col.set(hex).multiplyScalar(rnd(0.7, 1.25)); put('cloth', [col.r, col.g, col.b], g.rotateX(PI / 2 - e).rotateY(a), x + Math.sin(a) * d, y + rnd(-0.3, 0.7) * r, z + Math.cos(a) * d); } };

  // ------------------------------------------------------------------ the shell
  const D0 = { a: 0.2, b: 1.8, y0: 0, y1: 2.35 }, D1 = { a: 0, b: 1.2, y0: 0, y1: 2.2 }, win = (c, w = 1.3, y0 = 0.95, y1 = 2.15) => ({ a: c - w / 2, b: c + w / 2, y0, y1 });
  const NS = HZ - T / 2, EW = HX - T / 2, H0 = F1 - F0, H1 = TOP - F1;
  const wins = { n0: [win(-7.6), win(-4.2), win(4.4), win(7.8)], s0: [win(-8.4, 1), win(2.6, 1.4, 1.2, 2.2)], w0: [win(-4), win(4)], e0: [win(0.9), win(3.9)], n1: [win(-7.4), win(-3.8), win(4.2), win(7.8)], s1: [win(-7.2), win(-3.6), win(0.5, 0.9), win(4.4), win(7.8)], w1: [win(-1.5, 1.1), win(3.6)], e1: [win(3.6), win(-3.6)] };
  put('stone', [1, 1, 1], box(2 * HX + 0.3, 0.9, 2 * HZ + 0.3), 0, -0.2, 0);
  for (const f of [0, 1]) {
    fy = f ? F1 : F0; const H = f ? H1 : H0, doorN = f ? D1 : D0, c = f ? 0xc9788a : 0x9db8c9;
    wall('plaster', WARM, true, NS, -HX, HX, f ? 0 : -0.1, H, T, [...wins['n' + f], doorN]); wall('plaster', WARM, true, -NS, -HX, HX, f ? 0 : -0.1, H, T, wins['s' + f]);
    wall('plaster', WARM, false, EW, -HZ + T, HZ - T, f ? 0 : -0.1, H, T, wins['e' + f]); wall('plaster', WARM, false, -EW, -HZ + T, HZ - T, f ? 0 : -0.1, H, T, wins['w' + f]);
    const C = (x) => f ? (x < 0 ? 0x7fb0c9 : 0xd9899a) : (x < 0 ? 0xc2563c : 0xe3c26a);
    for (const h of wins['n' + f]) windowIn(true, NS, 1, h, C(h.a)); for (const h of wins['s' + f]) windowIn(true, -NS, -1, h, !f && h.a > 0 ? null : C(h.a)); for (const h of wins['e' + f]) windowIn(false, EW, 1, h, C(1)); for (const h of wins['w' + f]) windowIn(false, -EW, -1, h, C(-1));
    // the door: a frame, and its leaves standing open against the wall
    for (const u of [doorN.a, doorN.b]) put('paint', 0x3878b4, box(0.1, doorN.y1, T + 0.08), u, doorN.y1 / 2, NS); put('paint', 0x3878b4, box(doorN.b - doorN.a + 0.1, 0.1, T + 0.08), (doorN.a + doorN.b) / 2, doorN.y1, NS);
    for (const s of [-1, 1]) { const w = (doorN.b - doorN.a) / 2, x = (s < 0 ? doorN.a - w / 2 : doorN.b + w / 2) + s * 0.06, z = NS + T / 2 + 0.05; put('paint', 0x3878b4, box(w, doorN.y1 - 0.05, 0.06), x, doorN.y1 / 2, z); for (const y of [0.55, 1.5]) put('paint', 0x255b8c, box(w - 0.2, 0.55, 0.03), x, y, z + 0.035); put('gloss', GOLD, ball(0.035), x - s * w * 0.38, 1.02, z + 0.07); }
  }
  // floors: the ground floor and veranda, the upper floor with a hole for the stairs, and the balcony over the veranda
  const ST = { x0: -1.5, x1: -0.15, z0: -3.2, z1: 2.1 };
  fy = 0;
  put('planks', OAK, box(2 * HX - 0.4, 0.06, 2 * HZ - 0.4), 0, F0 - 0.03, 0); put('planks', PINE, box(2 * HX, 0.3, VZ - HZ), 0, F0 - 0.15, (VZ + HZ) / 2); put('stone', [1, 1, 1], box(3.6, 0.15, 0.7), 1, 0.075, VZ + 0.35);
  deck(-HX, HX, -HZ, VZ, F0); deck(-0.8, 2.8, VZ, VZ + 0.7, 0.15);
  const IX = HX - T, IZ = HZ - T;
  for (const [x0, x1, z0, z1] of [[-IX, ST.x0, -IZ, IZ], [ST.x1, IX, -IZ, IZ], [ST.x0, ST.x1, -IZ, ST.z0], [ST.x0, ST.x1, ST.z1, IZ]]) { const w = x1 - x0, d = z1 - z0, x = (x0 + x1) / 2, z = (z0 + z1) / 2; put('planks', PINE, box(w, 0.05, d), x, F1 - 0.025, z); put('plaster', WARM, box(w, 0.2, d), x, F1 - 0.15, z); block(x, z, w, d, F1 - 0.25, F1); }
  put('planks', PINE, box(2 * HX, 0.25, VZ - HZ), 0, F1 - 0.125, (VZ + HZ) / 2); block(0, (VZ + HZ) / 2, 2 * HX, VZ - HZ, F1 - 0.25, F1);
  deck(-HX, HX, -HZ, VZ, (x, z) => x > ST.x0 && x < ST.x1 && z > ST.z0 && z < ST.z1 ? null : F1);
  for (let x = -8.5; x < HX; x += 1.9) for (const [z0, z1] of (x > ST.x0 - 0.2 && x < ST.x1 + 0.2 ? [[-IZ, ST.z0], [ST.z1, IZ]] : [[-IZ, IZ]])) put('planks', DARK, box(0.16, 0.16, z1 - z0), x, F1 - 0.33, (z0 + z1) / 2);
  // the stairs climb south from the hall, against the living-room wall
  const stairY = (z) => lerp(F1, F0, clamp((z - ST.z0) / (ST.z1 - ST.z0), 0, 1)), NS2 = 16, sd = (ST.z1 - ST.z0) / NS2, smx = (ST.x0 + ST.x1) / 2, sw = ST.x1 - ST.x0;
  deck(ST.x0 - 0.1, ST.x1 + 0.05, ST.z0, ST.z1 + 0.1, (x, z) => stairY(z));
  for (let i = 0; i < NS2; i++) { const z = ST.z1 - (i + 0.5) * sd, y = F0 + (i + 0.75) * H0 / NS2; put('planks', OAK, box(sw, 0.05, sd + 0.05), smx, y - 0.025, z + 0.01); put('paint', WHITE, box(sw - 0.02, H0 / NS2 + 0.02, 0.03), smx, y - 0.1, z + sd / 2 - 0.02); put('paint', WHITE, box(0.05, y - F0, sd + 0.01), ST.x1 - 0.03, (y + F0) / 2, z); if (i % 2 === 0) { put('paint', WHITE, box(0.045, 0.9, 0.045), ST.x1 - 0.04, y + 0.45, z); } if (i > 1) block(smx, z, sw, sd, F0, stairY(z) - 0.08, { low: true }); }
  { const len = Math.hypot(H0, ST.z1 - ST.z0); put('planks', DARK, box(0.07, 0.07, len), ST.x1 - 0.04, (F0 + F1) / 2 + 1.0, (ST.z0 + ST.z1) / 2, 0, Math.atan2(H0, ST.z1 - ST.z0)); put('planks', DARK, box(0.12, 1.15, 0.12), ST.x1 - 0.04, F0 + 0.58, ST.z1 + 0.05); put('paint', GOLD, ball(0.08), ST.x1 - 0.04, F0 + 1.2, ST.z1 + 0.05); }
  for (let i = 1; i < NS2; i++) { const z = ST.z1 - (i + 0.5) * sd; block(ST.x1 - 0.01, z, 0.08, sd, stairY(z) - 0.1, stairY(z) + 0.9, { low: true }); }
  // banisters round the hole upstairs, and the balcony's
  const rails = (ax, k, a, b, y) => { const n = Math.round((b - a) / 0.16), m = (a + b) / 2, l = b - a; for (let i = 0; i <= n; i++) { const u = a + i / n * l; put('paint', WHITE, box(0.035, 0.85, 0.035), ax ? u : k, y + 0.43, ax ? k : u); } for (const h of [0.08, 0.9]) put('planks', h < 0.5 ? PINE : DARK, ax ? box(l + 0.08, 0.06, 0.08) : box(0.08, 0.06, l + 0.08), ax ? m : k, y + h, ax ? k : m); ax ? low(m, k, l, 0.1, y + 1, y) : low(k, m, 0.1, l, y + 1, y); };
  rails(false, ST.x1 + 0.08, ST.z0, ST.z1 + 0.1, F1); rails(true, ST.z1 + 0.13, ST.x0, ST.x1 + 0.08, F1);
  rails(true, VZ - 0.1, -HX + 0.1, HX - 0.1, F1); for (const s of [-1, 1]) rails(false, s * (HX - 0.1), HZ, VZ - 0.1, F1);
  for (const x of [-9.7, -5.2, -0.9, 2.9, 6.3, 9.7]) { put('planks', DARK, box(0.2, F1 - F0 - 0.25, 0.2), x, (F0 + F1 - 0.25) / 2, VZ - 0.2); for (const s of [-1, 1]) if (Math.abs(x + s * 0.4) < 9.8) put('planks', DARK, box(0.1, 0.8, 0.1), x + s * 0.3, F1 - 0.6, VZ - 0.2, 0, 0, s * 0.8 * -1); post(x, VZ - 0.2, 0.14, F1); } put('planks', DARK, box(2 * HX, 0.2, 0.2), 0, F1 - 0.34, VZ - 0.2);
  rails(true, VZ - 0.1, -9.6, -1, F0); rails(true, VZ - 0.1, 3, 9.6, F0); for (const s of [-1, 1]) rails(false, s * (HX - 0.1), HZ, VZ - 0.1, F0);
  // animals wait outside
  block(1, NS, 1.6, 0.5, F0, F0 + 2.4, { hooves: true, low: true }); block(0.6, NS, 1.2, 0.5, F1, F1 + 2.4, { hooves: true, low: true });
  // the walls between the rooms
  fy = F0; wall('plaster', WARM, false, ST.x0 - 0.1, -IZ, 2.15, 0, H0 - 0.25, 0.16); put('planks', DARK, box(0.24, H0 - 0.25, 0.16), ST.x0 - 0.1, (H0 - 0.25) / 2, 2.2); put('planks', DARK, box(0.22, 0.24, IZ - 2.2), ST.x0 - 0.1, H0 - 0.37, (IZ + 2.2) / 2);
  fy = F1; const DW = { a: 3.3, b: 4.5, y0: 0, y1: 2.15 }; wall('plaster', WARM, false, ST.x0 - 0.1, -IZ, IZ, 0, H1, 0.16, [DW]); wall('plaster', WARM, false, 2.4, -IZ, IZ, 0, H1, 0.16, [DW]);
  for (const x of [ST.x0 - 0.1, 2.4]) { for (const z of [DW.a, DW.b]) put('paint', WHITE, box(0.24, DW.y1, 0.09), x, DW.y1 / 2, z); put('paint', WHITE, box(0.24, 0.1, 1.3), x, DW.y1, 3.9); const s = x < 0 ? -1 : 1; put('paint', WHITE, box(1.1, 2.08, 0.05), x + s * 0.62, 1.04, DW.a - 0.05); put('gloss', GOLD, ball(0.035), x + s * 1.05, 1, DW.a + 0.01); low(x + s * 0.62, DW.a - 0.05, 1.1, 0.08, 2); }
  // the ceiling upstairs, the roof, the chimney
  fy = 0; put('plaster', WARM, box(2 * IX, 0.06, 2 * IZ), 0, TOP - 0.11, 0); for (let x = -8.5; x < HX; x += 1.9) put('planks', OAK, box(0.14, 0.14, 2 * IZ), x, TOP - 0.2, 0);
  {
    const ex = HX + 0.65, ez = HZ + 0.65, rh = 2.9, rx = ex - ez, e = TOP - 0.02, v = [[-ex, e, ez], [ex, e, ez], [ex, e, -ez], [-ex, e, -ez], [-rx, e + rh, 0], [rx, e + rh, 0]], tri = [[0, 1, 5], [0, 5, 4], [2, 3, 4], [2, 4, 5], [1, 2, 5], [3, 0, 4]], g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(tri.flat().flatMap(i => v[i]), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(36).fill(0), 2)); g.computeVertexNormals(); put('tiles', [1, 1, 1], g);
    put('planks', PINE, box(2 * ex, 0.05, 2 * ez), 0, TOP - 0.05, 0); for (const s of [-1, 1]) { put('planks', DARK, box(2 * ex, 0.16, 0.05), 0, TOP - 0.05, s * ez); put('planks', DARK, box(0.05, 0.16, 2 * ez), s * ex, TOP - 0.05, 0);
      for (const q of [-1, 1]) { const l = Math.hypot(ez, ez, rh), c = cyl(0.12, 0.12, l, 8); c.rotateX(PI / 2); const m = new THREE.Matrix4().lookAt(new V3(s * ex, 0, q * ez), new V3(s * rx, rh, 0), new V3(0, 1, 0)); c.applyMatrix4(m); put('tiles', [0.85, 0.8, 0.78], c, s * (ex + rx) / 2, e + rh / 2 + 0.03, q * ez / 2); } }
    put('tiles', [0.85, 0.8, 0.78], cyl(0.13, 0.13, 2 * rx, 8).rotateZ(PI / 2), 0, e + rh + 0.03, 0);
    const roofY = (x, z) => e + rh * Math.min(ez - Math.abs(z), ex - Math.abs(x)) / ez; deck(-ex, ex, -ez, ez, roofY); block(0, 0, 13, 7, TOP + 0.1, TOP + 1.3);
    put('stone', [1, 1, 1], box(0.8, 10.3, 1.7), -HX - 0.32, 4.9, 0); put('tiles', [1, 1, 1], box(1.05, 0.12, 1.95), -HX - 0.32, 10.1, 0); for (const z of [-0.4, 0.4]) put('tiles', [1, 1, 1], cyl(0.16, 0.2, 0.5, 10), -HX - 0.32, 10.4, z); block(-HX - 0.32, 0, 0.8, 1.7, -1, 10);
  }
  W.interiors.push(...[[ST.x0 - 0.02, ST.x1 + 0.02, ST.z0 - 0.05, ST.z1 - 0.3, TOP - 0.15], [-IX, IX, -IZ, IZ, F1 - 0.2], [-IX, IX, -IZ, IZ, TOP - 0.15]].map(([a, b, c, d, t]) => ({ minX: X + a, maxX: X + b, minZ: Z + c, maxZ: Z + d, top: Y + t, free: true })));

  // ------------------------------------------------------------------ the kitchen
  L = In; fy = F0;
  const WT = [1.35, 1.2, 1.0];                                 // scrubbed wood of the worktops
  const counter = (x0, x1) => { const w = x1 - x0, m = (x0 + x1) / 2; put('paint', SAGE, box(w, 0.8, 0.56), m, 0.48, -6.02); put('paint', BLACK, box(w, 0.09, 0.5), m, 0.045, -6.04); put('planks', WT, box(w, 0.05, 0.64), m, 0.905, -5.99); const n = Math.round(w / 0.6); for (let i = 0; i < n; i++) { const x = x0 + (i + 0.5) * w / n; put('paint', 0x9db697, box(w / n - 0.05, 0.5, 0.03), x, 0.36, -5.73); put('paint', 0x9db697, box(w / n - 0.05, 0.17, 0.03), x, 0.74, -5.73); put('gloss', GOLD, ball(0.022), x, 0.74, -5.7); put('gloss', GOLD, ball(0.022), x + w / n * 0.36, 0.5, -5.7); } low(m, -6.0, w, 0.64, 0.95); };
  counter(0.3, 4.4); counter(5.4, 8.4);
  for (let i = 0; i < 40; i++) for (let j = 0; j < 4; j++) { const x = 0.45 + i * 0.2025; if (x > 1.85 && x < 3.35 && j > 0) continue; put('gloss', [0xf4efe2, 0xe9f0ee, 0xf4efe2, 0x7fb3c4, 0xf4efe2, 0xe9c77a][(i * 5 + j * 7 + (i * j) % 3) % 6], box(0.19, 0.145, 0.015), x, 1.01 + j * 0.155, -IZ + 0.012); }
  // the sink under the window
  put('gloss', WHITE, box(0.95, 0.07, 0.52), 2.6, 0.92, -6.0); put('gloss', 0xb9c4c6, box(0.8, 0.012, 0.38), 2.6, 0.956, -5.98); put('gloss', STEEL, cyl(0.02, 0.025, 0.3), 2.6, 1.1, -6.24); { const g = ring(0.1, 0.016, 12, PI); g.rotateY(PI / 2); put('gloss', STEEL, g, 2.6, 1.25, -6.14); } for (const s of [-1, 1]) put('gloss', STEEL, cyl(0.03, 0.03, 0.05), 2.6 + s * 0.13, 0.98, -6.24);
  for (let i = 0; i < 4; i++) { const g = cyl(0.12, 0.12, 0.014, 18); put('gloss', [0xf3ece0, 0x8fc0cf][i % 2], g, 3.55 + i * 0.07, 1.06, -6.05, 0, 0, PI / 2 - 0.12); } put('planks', PINE, box(0.42, 0.03, 0.3), 3.65, 0.945, -6.05);
  // the stove: an oven with a glass door, four rings, a hood that goes up through the ceiling
  put('gloss', 0x7a2430, box(0.98, 0.88, 0.62), 4.9, 0.46, -6.0); put('gloss', BLACK, box(1.0, 0.03, 0.64), 4.9, 0.915, -6.0); put('gloss', 0x14100e, box(0.7, 0.42, 0.02), 4.9, 0.42, -5.685); put('gloss', GOLD, cyl(0.016, 0.016, 0.76, 8).rotateZ(PI / 2), 4.9, 0.7, -5.63); for (let i = 0; i < 5; i++) put('gloss', GOLD, cyl(0.026, 0.026, 0.03, 12).rotateX(PI / 2), 4.55 + i * 0.175, 0.82, -5.68);
  for (const [x, z] of [[-0.24, -0.15], [0.24, -0.15], [-0.24, 0.15], [0.24, 0.15]]) { const g = ring(0.1, 0.012); g.rotateX(PI / 2); put('paint', 0x3a3c40, g, 4.9 + x, 0.945, -6.0 + z); } low(4.9, -6.0, 1, 0.64, 0.95);
  { const g = new THREE.CylinderGeometry(0.2, 0.72, 0.6, 4, 1); g.rotateY(PI / 4); g.scale(1, 1, 0.62); put('gloss', 0xb87448, g, 4.9, 2.0, -5.98); put('gloss', 0xb87448, box(0.3, 0.9, 0.24), 4.9, 2.6, -6.05); put('gloss', GOLD, box(1.04, 0.05, 0.66), 4.9, 1.71, -5.98); for (let i = 0; i < 4; i++) { put('gloss', [0xb87448, STEEL][i % 2], cyl(0.07 + i * 0.008, 0.06 + i * 0.008, 0.06, 16), 4.55 + i * 0.23, 1.55, -5.66); put('gloss', BLACK, cyl(0.008, 0.008, 0.14, 6), 4.55 + i * 0.23, 1.64, -5.66); } }
  // cupboards on the wall, shelves of jars
  put('paint', SAGE, box(2.3, 0.75, 0.34), 7.2, 1.98, -6.14); for (let i = 0; i < 4; i++) { const x = 6.34 + i * 0.575; put('paint', 0x9db697, box(0.52, 0.68, 0.03), x, 1.98, -5.96); put('gloss', GOLD, ball(0.022), x + (i % 2 ? -0.2 : 0.2), 1.75, -5.93); }
  put('planks', OAK, box(1.1, 0.04, 0.26), 0.95, 1.75, -6.18); for (let i = 0; i < 6; i++) { const x = 0.5 + i * 0.18; put('gloss', [0xe8c27a, 0xc9543d, 0x7c9a4c, 0xf0e4cc, 0x7a4a2a, 0xd98a3a][i], cyl(0.06, 0.06, 0.16, 12), x, 1.85, -6.18); put('planks', PINE, cyl(0.062, 0.062, 0.03, 12), x, 1.945, -6.18); }
  // the fridge
  put('gloss', 0xe9e2d2, soft(0.85, 2.0, 0.72, 0.07), 9.05, 1.02, -5.92); put('paint', 0xb9b09c, box(0.84, 0.012, 0.01), 9.05, 1.3, -5.555); for (const y of [1.05, 1.5]) put('gloss', STEEL, cyl(0.018, 0.018, 0.3, 8), 8.74, y, -5.52); for (const [x, y, c] of [[9.2, 1.7, RED], [9.05, 1.62, GOLD], [9.28, 1.5, TEAL]]) put('paint', c, box(0.07, 0.07, 0.02), x, y, -5.55, 0, 0, 0.3); put('paint', 0xfdfaf0, box(0.2, 0.26, 0.01), 9.1, 0.95, -5.553); block(9.05, -5.95, 0.9, 0.8, 0, 2.05);
  // the larder, in the cupboard under the stairs' landing: shelves of flour, oats, sugar, chocolate
  { const x = ST.x1 + 0.02, zc = -4.7; put('paint', WHITE, box(1.3, H0 - 0.3, 0.05), smx, (H0 - 0.3) / 2, ST.z0); put('paint', 0xe7dfcf, box(0.9, 2.2, 1.3), x - 0.56, 1.1, zc); for (const s of [-1, 1]) put('paint', WHITE, box(0.3, 2.3, 0.08), x - 0.13, 1.15, zc + s * 0.68); put('paint', WHITE, box(0.3, 0.1, 1.44), x - 0.13, 2.3, zc);
    wall('plaster', WARM, false, x - 0.04, -IZ, ST.z0, 0, H0 - 0.25, 0.08, [{ a: zc - 0.68, b: zc + 0.68, y0: 0, y1: 2.3 }], false); block(smx, (ST.z0 - IZ) / 2, sw + 0.1, IZ + ST.z0, 0, H0 - 0.2);
    for (let j = 0; j < 4; j++) { const y = 0.35 + j * 0.48; put('planks', PINE, box(0.3, 0.035, 1.3), x - 0.12, y, zc); for (let i = 0; i < 5; i++) { const z = zc - 0.5 + i * 0.25; if (j === 0) put('cloth', i % 2 ? 0xe8dcc0 : 0xd9c7a0, soft(0.22, 0.32, 0.2, 0.07), x - 0.1, y + 0.17, z); else if ((i + j) % 2) { put('gloss', [0xf3e7cf, 0x6b3d22, 0xd8b06a, 0xa63d2f][(i + j * 2) % 4], cyl(0.075, 0.075, 0.2, 12), x - 0.1, y + 0.12, z); put('gloss', GOLD, cyl(0.078, 0.078, 0.035, 12), x - 0.1, y + 0.235, z); } else put('paint', [RED, TEAL, GOLD, 0x6a8fc0][(i + j) % 4], box(0.1, 0.26, 0.17), x - 0.1, y + 0.15, z); } } }
  // the big worktop in the middle, where everything is prepared, with the recipe book on its stand
  const KI = { x: 5, z: -3.3, w: 2.7, d: 1.0, h: 0.95 }; put('paint', BLUE, box(KI.w - 0.2, 0.86, KI.d - 0.2), KI.x, 0.45, KI.z); put('planks', WT, soft(KI.w, 0.07, KI.d, 0.025), KI.x, 0.915, KI.z); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) put('paint', 0x3a7bb5, box(0.55, 0.66, 0.03), KI.x - 0.93 + i * 0.62, 0.47, KI.z + s * 0.4); low(KI.x, KI.z, KI.w, KI.d, 0.95);
  const BOOK = { x: KI.x - 1.05, z: KI.z + 0.05 }; for (const s of [-1, 1]) { put('paint', 0xfffaf0, soft(0.19, 0.03, 0.27, 0.01), BOOK.x + s * 0.096, 1.07, BOOK.z, 0, 0.5, s * -0.08); for (let i = 0; i < 6; i++) put('paint', 0x8a7a66, box(0.13, 0.004, 0.008), BOOK.x + s * 0.096, 1.165 - i * 0.019, BOOK.z - 0.065 + i * 0.034, 0, 0.5); } put('planks', OAK, box(0.42, 0.02, 0.32), BOOK.x, 1.045, BOOK.z, 0, 0.5); put('planks', OAK, box(0.3, 0.14, 0.03), BOOK.x, 1.0, BOOK.z - 0.08);
  for (const x of [4.3, 5.1, 5.9]) { put('planks', OAK, cyl(0.17, 0.17, 0.05, 16), x, 0.65, -2.2); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.78; put('planks', OAK, cyl(0.018, 0.022, 0.64, 6), x + Math.cos(a) * 0.13, 0.32, -2.2 + Math.sin(a) * 0.13); } } for (const x of [4.3, 5.9]) low(x, -2.2, 0.3, 0.3, 0.65); low(5.1, -2.2, 0.3, 0.3, 0.65);
  // the hot-chocolate corner against the east wall
  const CC = { x: 9.5, z: -2.3 }; put('paint', 0xa8503c, box(0.5, 0.86, 2.0), CC.x + 0.05, 0.45, CC.z); put('planks', WT, box(0.6, 0.05, 2.1), CC.x + 0.02, 0.905, CC.z); for (let i = 0; i < 3; i++) { put('paint', 0xb9624c, box(0.03, 0.64, 0.58), CC.x - 0.21, 0.46, CC.z - 0.66 + i * 0.66); put('gloss', GOLD, ball(0.022), CC.x - 0.24, 0.66, CC.z - 0.46 + i * 0.5); } low(CC.x + 0.05, CC.z, 0.6, 2.1, 0.95);
  for (const y of [1.6, 2.0]) { put('planks', OAK, box(0.24, 0.04, 1.9), 9.53, y, CC.z); for (let i = 0; i < 6; i++) mug(In, 9.54, y + 0.02, CC.z - 0.75 + i * 0.3, [RED, TEAL, GOLD, 0x6a8fc0, PINK, SAGE][(i + (y > 1.8 ? 2 : 0)) % 6]); }
  { put('gloss', 0x5a3520, cyl(0.1, 0.1, 0.24, 16), 9.53, 1.05, CC.z + 0.8); put('gloss', GOLD, cyl(0.104, 0.104, 0.05, 16), 9.53, 1.19, CC.z + 0.8); put('gloss', 0xfaf4ea, cyl(0.09, 0.09, 0.2, 14), 9.53, 1.03, CC.z + 0.55); for (let i = 0; i < 9; i++) put('paint', i % 2 ? 0xffffff : 0xf7c9d2, cyl(0.028, 0.028, 0.04, 8), 9.53 + rnd(-0.05, 0.05), 1.14 + rnd(0.03), CC.z + 0.55 + rnd(-0.05, 0.05), rnd(3), rnd(1)); put('gloss', STEEL, cyl(0.15, 0.16, 0.05, 20), CC.x, 0.955, CC.z - 0.5); }
  function mug(list, x, y, z, hex) { const was = L; L = list; const pr = [[0.001, 0], [0.04, 0], [0.045, 0.01], [0.046, 0.1], [0.041, 0.1], [0.04, 0.015], [0.001, 0.012]].map(a => new THREE.Vector2(...a)); put('gloss', hex, new THREE.LatheGeometry(pr, 16), x, y, z); const h = ring(0.028, 0.008, 10); h.rotateY(PI / 2); put('gloss', hex, h, x, y + 0.052, z - 0.062); L = was; }
  // the dining table, laid with a cloth runner and a jug of flowers
  const TB = { x: 5.5, z: 2.2, h: 0.76 }; put('planks', OAK, soft(2.9, 0.07, 1.1, 0.025), TB.x, TB.h - 0.035, TB.z); for (const a of [-1, 1]) for (const b of [-1, 1]) put('planks', OAK, cyl(0.05, 0.035, 0.7, 10), TB.x + a * 1.25, 0.35, TB.z + b * 0.4); put('cloth', 0xe9dcc0, box(3.0, 0.008, 0.4), TB.x, TB.h + 0.004, TB.z); for (const s of [-0.16, 0.16]) put('cloth', RED, box(3.0, 0.01, 0.03), TB.x, TB.h + 0.005, TB.z + s); low(TB.x, TB.z, 2.9, 1.1, 0.8);
  put('gloss', 0x6a9fc0, cyl(0.06, 0.08, 0.2, 14), TB.x + 1.05, TB.h + 0.1, TB.z); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.05 + (i % 3) * 0.045, h = 0.34 + (i % 4) * 0.045; put('paint', LEAF, cyl(0.005, 0.005, h - 0.1, 4), TB.x + 1.05 + Math.cos(a) * r * 0.6, TB.h + 0.1 + h / 2, TB.z + Math.sin(a) * r * 0.6, 0, Math.sin(a) * 0.2, -Math.cos(a) * 0.2); flower(TB.x + 1.05 + Math.cos(a) * r * 1.5, TB.h + 0.065 + h, TB.z + Math.sin(a) * r * 1.5, [0xf2c23e, 0xe8657a, 0xffffff][i % 3], 0.95); }
  const chair = (x, z, s) => { put('cloth', RED, soft(0.42, 0.05, 0.4, 0.02), x, 0.475, z); put('planks', OAK, box(0.44, 0.04, 0.44), x, 0.44, z); for (const a of [-1, 1]) { put('planks', OAK, box(0.04, 0.44, 0.04), x + a * 0.19, 0.22, z - s * 0.19); put('planks', OAK, box(0.04, 1.0, 0.04), x + a * 0.19, 0.5, z + s * 0.2); } for (const y of [0.66, 0.8, 0.94]) put('planks', OAK, box(0.4, 0.07, 0.02), x, y, z + s * 0.2); low(x, z + s * 0.05, 0.44, 0.44, 0.9); };
  for (const x of [-0.95, 0, 0.95]) for (const s of [-1, 1]) chair(TB.x + x, TB.z + s * 0.78, s);
  put('cloth', 0xb9c9b8, soft(3.9, 0.02, 2.9, 0.01), TB.x, 0.008, TB.z); put('cloth', 0xf0e6d0, soft(3.5, 0.024, 2.5, 0.01), TB.x, 0.009, TB.z); put('cloth', 0x7f9f8c, soft(3.2, 0.028, 2.2, 0.01), TB.x, 0.01, TB.z);
  // the sideboard with the fruit, under a window
  const SB = { x: 6.1, z: 6.02 }; put('planks', DARK, box(1.5, 0.8, 0.42), SB.x, 0.42, SB.z); put('planks', OAK, box(1.6, 0.05, 0.48), SB.x, 0.845, SB.z); for (const s of [-1, 1]) { put('planks', OAK, box(0.66, 0.62, 0.03), SB.x + s * 0.36, 0.42, SB.z - 0.22); put('gloss', GOLD, ball(0.025), SB.x + s * 0.09, 0.45, SB.z - 0.25); } low(SB.x, SB.z, 1.6, 0.5, 0.9);
  { put('planks', PINE, cyl(0.3, 0.2, 0.13, 18), SB.x, 0.935, SB.z); const F = (hex, r, x, y, z) => put('paint', hex, ball(r), SB.x + x, 0.98 + y, SB.z + z); F(0xc8342b, 0.07, -0.13, 0.05, 0.05); F(0xd6453a, 0.07, 0.0, 0.05, 0.12); F(0x86ad3a, 0.07, 0.1, 0.05, 0.07); F(0xe98a2c, 0.075, 0.13, 0.06, -0.06); F(0xe98a2c, 0.075, -0.02, 0.07, -0.02); F(0xe3a23a, 0.085, -0.13, 0.07, -0.09); F(0xc8342b, 0.07, 0.04, 0.15, 0.03); for (let i = 0; i < 4; i++) { const g = ring(0.16, 0.026, 12, 1.5); g.scale(1, 1, 1.1); put('paint', 0xf2cf3c, g, SB.x - 0.05 + i * 0.03, 1.02, SB.z - 0.05 + i * 0.035, 0.3, 0.2); }
    put('paint', 0xc48a2e, (() => { const g = ball(0.11, 14); g.scale(1, 1.4, 1); return g; })(), SB.x + 0.5, 1.02, SB.z); for (let i = 0; i < 9; i++) { const g = cone(0.022, 0.26, 4); put('paint', 0x4d7f3a, g, SB.x + 0.5 + Math.cos(i * 0.7) * 0.04, 1.26, SB.z + Math.sin(i * 0.7) * 0.04, 0, Math.sin(i * 0.7) * 0.45, -Math.cos(i * 0.7) * 0.45); } }

  // ------------------------------------------------------------------ the living room
  // painted boards up to waist height: a flat panel, a rail along the top and a skirting, and the joints between the boards
  const wains = (ax, k, u0, u1, hex, y, holes) => {
    const s = (ax ? k < 0 : k < 0) ? 1 : -1, dir = Math.abs(k) > 5 ? s : (k < 0 ? -1 : 1), o = k + dir * 0.012;
    wall('paint', hex, ax, k, u0, u1, 0, y, 0.03, holes, false); const door = holes.filter(h => !h.y0);
    wall('paint', WHITE, ax, o, u0, u1, y - 0.03, y + 0.03, 0.045, door, false); wall('paint', WHITE, ax, o, u0, u1, 0, 0.12, 0.04, door, false);
    col.set(hex).multiplyScalar(0.62); const c = [col.r, col.g, col.b]; for (let u = u0 + 0.14; u < u1; u += 0.14) if (!holes.some(h => u > h.a - 0.02 && u < h.b + 0.02)) put('paint', c, ax ? box(0.008, y - 0.15, 0.004) : box(0.004, y - 0.15, 0.008), ax ? u : k + dir * 0.016, 0.12 + (y - 0.15) / 2, ax ? k + dir * 0.016 : u);
  };
  wains(true, -IZ + 0.015, -IX, ST.x0 - 0.18, 0x86a79b, 0.95, wins.s0); wains(true, IZ - 0.015, -IX, -0.2, 0x86a79b, 0.95, wins.n0); wains(false, -IX + 0.015, -IZ, IZ, 0x86a79b, 0.95, wins.w0); wains(false, ST.x0 - 0.195, -IZ, 2.1, 0x86a79b, 0.95, []);
  // the fireplace
  const FP = { x: -9.3, z: 0 }; for (const s of [-1, 1]) put('stone', [1, 1, 1], box(0.75, 1.15, 0.4), FP.x + 0.02, 0.57, s * 0.9); put('stone', [1, 1, 1], box(0.75, 0.3, 2.2), FP.x + 0.02, 1.2, 0); put('planks', DARK, soft(0.95, 0.12, 2.5, 0.03), FP.x + 0.08, 1.41, 0); put('stone', [1.05, 1.02, 0.98], box(0.6, H0 - 1.7, 1.7), FP.x - 0.05, 1.45 + (H0 - 1.7) / 2, 0); put('paint', 0x1b1512, box(0.05, 1.15, 1.4), FP.x - 0.32, 0.57, 0); put('stone', [0.75, 0.72, 0.7], box(1.35, 0.06, 2.3), FP.x + 0.3, 0.03, 0); block(FP.x, 0, 0.8, 2.2, 0, H0);
  for (let i = 0; i < 5; i++) put('planks', DARK, cyl(0.055, 0.055, 0.7, 8).rotateX(PI / 2), FP.x + 0.05 + (i % 3) * 0.12 - (i > 2 ? -0.06 : 0), 0.12 + (i > 2 ? 0.1 : 0), (i % 2) * 0.05, (i - 2) * 0.12); for (const s of [-1, 1]) { put('gloss', BLACK, box(0.5, 0.03, 0.03), FP.x + 0.15, 0.09, s * 0.25); put('gloss', GOLD, ball(0.04), FP.x + 0.42, 0.16, s * 0.25); }
  put('planks', PINE, cyl(0.24, 0.2, 0.32, 16), -9.1, 0.16, 1.55); for (let i = 0; i < 6; i++) put('planks', DARK, cyl(0.045, 0.045, 0.5, 7), -9.1 + Math.cos(i) * 0.1, 0.38, 1.55 + Math.sin(i) * 0.1, 0, 0.1 * Math.sin(i * 3), 0.1 * Math.cos(i * 2)); low(-9.1, 1.55, 0.42, 0.42, 0.5);
  for (const [z, c] of [[-0.85, 0], [0.85, 1]]) { put('gloss', GOLD, cyl(0.045, 0.055, 0.03, 12), FP.x + 0.2, 1.485, z); put('paint', 0xf7f0dd, cyl(0.025, 0.025, 0.2, 10), FP.x + 0.2, 1.6, z); put('glow', 0xffc45c, ball(0.018, 6), FP.x + 0.2, 1.73, z); } put('gloss', TEAL, cyl(0.07, 0.045, 0.22, 14), FP.x + 0.2, 1.58, 0.45);
  // armchairs, sofa, rug, low table
  const sofa = (x, z, ry, w, hex, hex2) => { const q = []; const was = L; L = {}; put('cloth', hex, soft(w, 0.26, 0.85, 0.07), 0, 0.26, 0); put('cloth', hex, soft(w, 0.55, 0.24, 0.09), 0, 0.62, -0.36, 0, -0.14); for (const s of [-1, 1]) put('cloth', hex, soft(0.2, 0.36, 0.85, 0.08), s * (w / 2 + 0.02), 0.45, 0); const n = Math.max(1, Math.round((w - 0.1) / 0.7)); for (let i = 0; i < n; i++) put('cloth', hex2, soft((w - 0.2) / n - 0.01, 0.13, 0.62, 0.05), (i + 0.5 - n / 2) * (w - 0.2) / n, 0.43, 0.08); for (const a of [-1, 1]) for (const b of [-1, 1]) put('planks', DARK, cyl(0.03, 0.02, 0.14, 8), a * (w / 2 - 0.08), 0.07 - 0.0, b * 0.33); const made = L; L = was; for (const k in made) for (const g of made[k]) { g.translate(0, -fy, 0); g.rotateY(ry); g.translate(x, fy, z); (L[k] ??= []).push(g); } const b = low(x, z, w + 0.25, 0.9, 0.85); b.ux = Math.cos(ry); b.uz = -Math.sin(ry); };
  sofa(-5.1, 0, -PI / 2, 2.2, 0x3f6f74, 0x4f858a); sofa(-7.0, -2.25, -0.55, 0.75, 0xb5573c, 0xc76a4c); sofa(-7.0, 2.25, PI + 0.55, 0.75, 0xb5573c, 0xc76a4c);
  for (const [z, c] of [[-0.8, GOLD], [0.8, 0xe9dcc0]]) put('cloth', c, soft(0.16, 0.4, 0.42, 0.07), -4.95, 0.68, z, 0, 0, -0.25);
  for (let i = 0; i < 5; i++) put('cloth', [0xa33b2e, 0xe5cf9f, 0x2f5f6a, 0xe5cf9f, 0xa33b2e][i], cyl(1.5 - i * 0.28, 1.5 - i * 0.28, 0.012, 40), -7.25, 0.01 + i * 0.004, 0);
  put('planks', OAK, cyl(0.42, 0.42, 0.05, 28), -6.75, 0.4, 0.1); for (let i = 0; i < 3; i++) put('planks', OAK, cyl(0.03, 0.02, 0.4, 8), -6.75 + Math.cos(i * 2.1) * 0.28, 0.2, 0.1 + Math.sin(i * 2.1) * 0.28); low(-6.75, 0.1, 0.7, 0.7, 0.45); for (let i = 0; i < 3; i++) put('paint', [RED, 0x35618c, 0xd9c08a][i], box(0.26, 0.04, 0.19), -6.85, 0.445 + i * 0.04, 0.1, i * 0.25);
  // the piano against the south wall, and a picture over it
  const PN = { x: -5, z: -5.85 }; put('gloss', 0x3b2216, box(1.5, 1.25, 0.42), PN.x, 0.63, PN.z - 0.08); put('gloss', 0x4a2c1c, soft(1.58, 0.05, 0.5, 0.015), PN.x, 1.275, PN.z - 0.07); put('gloss', 0x3b2216, box(1.5, 0.09, 0.34), PN.x, 0.68, PN.z + 0.28); for (const s of [-1, 1]) { put('gloss', 0x3b2216, box(0.08, 0.68, 0.3), PN.x + s * 0.7, 0.34, PN.z + 0.28); put('gloss', 0x3b2216, box(0.09, 0.16, 0.34), PN.x + s * 0.71, 0.76, PN.z + 0.28); }
  for (let i = 0; i < 36; i++) { put('gloss', 0xfbf7ee, box(0.0345, 0.022, 0.2), PN.x - 0.63 + i * 0.036, 0.737, PN.z + 0.3); if (![2, 6].includes(i % 7)) put('gloss', 0x15151a, box(0.018, 0.022, 0.12), PN.x - 0.612 + i * 0.036, 0.755, PN.z + 0.255); } put('planks', DARK, box(0.7, 0.26, 0.02), PN.x, 0.98, PN.z + 0.15, 0, -0.15); for (const s of [-1, 1]) put('paint', 0xfffaf0, box(0.2, 0.25, 0.008), PN.x + s * 0.105, 0.99, PN.z + 0.175, 0, -0.15); block(PN.x, PN.z, 1.58, 0.75, 0, 1.3, { low: true });
  put('cloth', 0x6a2430, soft(0.62, 0.08, 0.34, 0.03), PN.x, 0.5, -4.9); for (const a of [-1, 1]) for (const b of [-1, 1]) put('planks', DARK, box(0.05, 0.47, 0.05), PN.x + a * 0.25, 0.235, -4.9 + b * 0.12); low(PN.x, -4.9, 0.6, 0.32, 0.5);
  // the bookcase, pot plants
  const shelf = (x, z, len, h, s) => { put('planks', OAK, box(0.03, h, len), x - s * 0.15, h / 2, z); for (const a of [-1, 1]) put('planks', OAK, box(0.34, h, 0.04), x, h / 2, z + a * len / 2); for (let y = 0.06; y <= h; y += (h - 0.06) / 4 - 0.001) { put('planks', OAK, box(0.34, 0.035, len), x, y, z); if (y < h - 0.3) for (let u = -len / 2 + 0.06; u < len / 2 - 0.1;) { const w = rnd(0.03, 0.06), hh = rnd(0.22, 0.34); if (rnd() < 0.1) { u += 0.14; continue; } put('paint', [0xa33b2e, 0x2f5f7a, 0xd9a441, 0x4d7a52, 0x7a4a6a, 0xe5d6b4, 0x3a3f5a][Math.floor(rnd(7))], box(rnd(0.18, 0.24), hh, w - 0.004), x + s * 0.03, y + 0.02 + hh / 2, z + u + w / 2); u += w; } } block(x, z, 0.36, len, 0, h); };
  shelf(ST.x0 - 0.4, -3.6, 2.6, 2.1, -1);
  const plant = (x, z, k = 1) => { put('paint', TERRA, cyl(0.2 * k, 0.15 * k, 0.34 * k, 16), x, 0.17 * k, z); put('paint', 0x3a2a1c, cyl(0.18 * k, 0.18 * k, 0.02, 16), x, 0.335 * k, z); for (let i = 0; i < 15; i++) { const a = i * 2.4, t = 0.35 + (i % 5) * 0.17, g = ball(0.5, 8); g.scale(0.16 * k, 0.02, 0.5 * k); g.translate(0, 0, 0.27 * k); g.rotateX(-1.25 + t); g.rotateY(a); put('cloth', [0x3f7a3a, 0x569048, 0x2f6434][i % 3], g, x, (0.36 + (i % 3) * 0.1) * k, z); } post(x, z, 0.2 * k, 0.9); };
  plant(-9.2, -5.7, 1.5); plant(-2.2, 5.6, 1.4); plant(9.3, 5.7, 1.5);
  // the hall: a mat, a row of hooks, riding boots
  put('cloth', 0x8a6a44, box(1.5, 0.02, 0.8), 1, 0.012, 5.6); put('planks', DARK, box(0.03, 0.12, 1.4), ST.x0 - 0.0, 1.7, 1.2); for (let i = 0; i < 2; i++) { const g = cyl(0.055, 0.06, 0.4, 10); put('gloss', 0x1d1a18, g, -0.45 + i * 0.16, 0.2, 5.9); put('gloss', 0x1d1a18, soft(0.1, 0.08, 0.24, 0.035), -0.45 + i * 0.16, 0.05, 5.84); }

  // ------------------------------------------------------------------ upstairs
  fy = F1;
  wains(false, ST.x0 - 0.195, -IZ, IZ, 0x9cc0d2, 0.9, [DW]); wains(false, -IX + 0.015, -IZ, IZ, 0x9cc0d2, 0.9, wins.w1); wains(true, -IZ + 0.015, -IX, ST.x0 - 0.18, 0x9cc0d2, 0.9, wins.s1); wains(true, IZ - 0.015, -IX, ST.x0 - 0.18, 0x9cc0d2, 0.9, wins.n1);
  wains(false, 2.495, -IZ, IZ, 0xe2b3b8, 0.9, [DW]); wains(false, IX - 0.015, -IZ, IZ, 0xe2b3b8, 0.9, wins.e1); wains(true, -IZ + 0.015, 2.5, IX, 0xe2b3b8, 0.9, wins.s1); wains(true, IZ - 0.015, 2.5, IX, 0xe2b3b8, 0.9, wins.n1);
  const bed = (x, z, w, s, hex, wood) => {                     // s: the side its head is on (-1 west, 1 east)
    put('planks', wood, box(2.05, 0.2, w), x, 0.3, z); put('planks', wood, soft(0.08, 1.05, w + 0.1, 0.03), x + s * 1.05, 0.53, z); put('planks', wood, soft(0.07, 0.6, w + 0.1, 0.03), x - s * 1.05, 0.3, z); put('cloth', 0xf6f1e6, soft(1.98, 0.2, w - 0.04, 0.06), x, 0.47, z); for (let i = 0; i < (w > 1.3 ? 2 : 1); i++) put('cloth', 0xffffff, soft(0.42, 0.14, 0.62, 0.065), x + s * 0.72, 0.62, z + (w > 1.3 ? (i - 0.5) * 0.76 : 0), 0, 0, s * 0.12);
    put('cloth', hex, soft(1.3, 0.1, w + 0.05, 0.045), x - s * 0.33, 0.55, z); put('cloth', 0xfbf6ea, soft(0.24, 0.11, w + 0.06, 0.045), x + s * 0.26, 0.555, z); low(x, z, 2.15, w + 0.05, 0.65);
  };
  bed(-8.5, -3.9, 1.05, -1, 0x3f86b0, PINE); bed(-8.5, 0.6, 1.05, -1, 0xe0a83c, PINE); bed(8.5, 0, 1.75, 1, 0xc9667a, OAK);
  const night = (x, z) => { put('planks', OAK, box(0.42, 0.5, 0.42), x, 0.25, z); put('gloss', GOLD, ball(0.02), x, 0.34, z + 0.22); put('gloss', WHITE, cyl(0.03, 0.06, 0.2, 12), x, 0.6, z); put('glow', 0xffd9a0, cyl(0.08, 0.14, 0.17, 16), x, 0.77, z); low(x, z, 0.44, 0.44, 0.5); };
  night(-9.35, -1.65); night(9.3, 1.3);
  put('cloth', 0x3f86b0, cyl(1.25, 1.25, 0.014, 36), -5.2, 0.01, -1.2); put('cloth', 0xf1e3c6, cyl(1.0, 1.0, 0.018, 36), -5.2, 0.012, -1.2); for (let i = 0; i < 5; i++) { const a = i * TAU / 5; put('cloth', GOLD, cone(0.24, 0.6, 3).scale(1, 1, 0.05).rotateX(-PI / 2), -5.2 + Math.sin(a) * 0.32, 0.024, -1.2 - Math.cos(a) * 0.32, -a); }
  // toy chest, garland of little flags, a chest of drawers
  put('planks', [1.1, 0.55, 0.45], box(1.0, 0.5, 0.5), -3.0, 0.27, 5.85); put('planks', [1.2, 0.62, 0.5], soft(1.06, 0.07, 0.56, 0.03), -3.0, 0.55, 5.85); low(-3, 5.85, 1.05, 0.55, 0.6); { const g = ball(0.13); put('cloth', 0xa8703c, g, -2.8, 0.72, 5.9); put('cloth', 0xa8703c, ball(0.1), -2.8, 0.92, 5.88); for (const s of [-1, 1]) { put('cloth', 0xa8703c, ball(0.04, 8), -2.8 + s * 0.08, 1.0, 5.88); put('cloth', 0xa8703c, ball(0.05, 8), -2.8 + s * 0.12, 0.66, 5.8); } put('cloth', 0xe0c090, ball(0.045, 8), -2.8, 0.9, 5.79); put('paint', BLACK, ball(0.012, 6), -2.8, 0.91, 5.745); for (const s of [-1, 1]) put('paint', BLACK, ball(0.011, 6), -2.8 + s * 0.035, 0.95, 5.79); }
  for (let i = 0; i < 16; i++) { const t = i / 15, x = lerp(-9.5, -1.9, t), y = 2.35 - Math.sin(t * PI * 2 % PI) * 0.3; put('cloth', [RED, GOLD, TEAL, 0xf1e3c6][i % 4], cone(0.13, 0.24, 3).scale(1, 1, 0.06), x, y, -IZ + 0.1, 0, PI); }
  put('planks', OAK, box(0.5, 0.95, 1.3), 2.85, 0.48, -4.3); for (let j = 0; j < 3; j++) { put('planks', PINE, box(0.03, 0.26, 1.2), 3.11, 0.2 + j * 0.3, -4.3); for (const s of [-1, 1]) put('gloss', GOLD, ball(0.022), 3.14, 0.2 + j * 0.3, -4.3 + s * 0.3); } low(2.85, -4.3, 0.5, 1.3, 1);
  // the reading tent, hung with little lights
  const TN = { x: 5.6, z: -4.6 }; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + PI / 6; put('planks', PINE, cyl(0.02, 0.025, 2.5, 7), TN.x + Math.cos(a) * 0.52, 1.18, TN.z + Math.sin(a) * 0.52, 0, -Math.sin(a) * 0.44, Math.cos(a) * 0.44); if (i === 0 || i === 1) { /* open to the room */ } if (i !== 1) { const b = a - TAU / 12, c = a + TAU / 12, r = 1.02, g = new THREE.BufferGeometry(); const A = [Math.cos(a) * r, 0, Math.sin(a) * r], B = [Math.cos(a + TAU / 6) * r, 0, Math.sin(a + TAU / 6) * r]; if (i === 0) continue; g.setAttribute('position', new THREE.Float32BufferAttribute([...A, 0, 2.25, 0, ...B], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 2)); g.computeVertexNormals(); put('cloth', i % 2 ? 0xf4ead4 : 0xe8d3b0, g, TN.x, 0, TN.z); for (let k = 1; k < 7; k++) put('glow', 0xffc96a, ball(0.022, 6), TN.x + lerp(A[0], 0, k / 7) * 1.02, 2.25 * k / 7, TN.z + lerp(A[2], 0, k / 7) * 1.02); } }
  put('cloth', 0xd98a98, soft(1.1, 0.16, 1.1, 0.07), TN.x, 0.08, TN.z + 0.05); put('cloth', TEAL, soft(0.5, 0.42, 0.16, 0.07), TN.x - 0.1, 0.36, TN.z - 0.5, 0.1, -0.3); put('cloth', GOLD, soft(0.4, 0.14, 0.4, 0.06), TN.x + 0.35, 0.2, TN.z - 0.2, 0.5); for (let i = 0; i < 4; i++) put('paint', [RED, BLUE, GOLD, 0x4d7a52][i], box(0.2, 0.03, 0.28), TN.x + 1.15, 0.02 + i * 0.03, TN.z + 0.75, i * 0.4); low(TN.x, TN.z - 0.55, 1.6, 0.5, 2); low(TN.x - 0.75, TN.z, 0.3, 1.2, 2); low(TN.x + 0.75, TN.z - 0.2, 0.3, 0.9, 2);
  put('cloth', 0xe7cfd2, soft(2.0, 0.025, 2.6, 0.012), 6.3, 0.012, 0); put('cloth', 0xc9667a, soft(1.7, 0.03, 2.3, 0.012), 6.3, 0.013, 0);
  put('planks', OAK, box(1.5, 2.1, 0.6), 4.0, 1.05, 5.98); for (const s of [-1, 1]) { put('planks', PINE, box(0.68, 1.9, 0.03), 4.0 + s * 0.36, 1.08, 5.67); put('gloss', GOLD, ball(0.03), 4.0 + s * 0.07, 1.1, 5.63); } block(4, 5.98, 1.5, 0.6, 0, 2.1);
  plant(1.9, -5.6, 1.2); put('cloth', 0xa8503c, box(1.1, 0.014, 5), 1.15, 0.008, 2.5); for (const s of [-1, 1]) put('cloth', GOLD, box(0.06, 0.018, 5), 1.15 + s * 0.45, 0.008, 2.5);
  // the balcony: the telescope on its stand, a hammock, flower boxes along the rail
  const TS = { x: 6.6, z: 8.5 }; for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + 0.5; put('planks', DARK, cyl(0.02, 0.03, 1.25, 8), TS.x + Math.cos(a) * 0.24, 0.6, TS.z + Math.sin(a) * 0.24, 0, -Math.sin(a) * 0.38, Math.cos(a) * 0.38); } put('gloss', GOLD, ball(0.06), TS.x, 1.2, TS.z); low(TS.x, TS.z, 0.5, 0.5, 1.2);
  const scopeG = (() => { const g = [[0.075, 0.55, 0.5, 0x3b2216], [0.062, 0.4, 0.05, GOLD], [0.05, 0.3, -0.28, GOLD], [0.082, 0.05, 0.78, GOLD], [0.056, 0.04, -0.44, BLACK]].map(([r, l, z, c]) => paint(cyl(r, r, l, 18).rotateX(PI / 2).translate(0, 0, z), c)); return mergeGeometries(g); })();
  const HM = { x: -6.6, z: 8 }; for (const s of [-1, 1]) { put('planks', DARK, cyl(0.05, 0.06, 1.35, 10), HM.x + s * 1.55, 0.67, HM.z); for (let k = -2; k <= 2; k++) { const A = new V3(HM.x + s * 1.55, 1.25, HM.z), B = new V3(HM.x + s * 1.02, 0.86, HM.z + k * 0.16), d = B.clone().sub(A), c = cyl(0.007, 0.007, d.length(), 4); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize())); put('cloth', 0xe9dcc0, c, (A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); } post(HM.x + s * 1.55, HM.z, 0.07, 1.3); }
  { const g = new THREE.PlaneGeometry(2.1, 0.72, 24, 8).rotateX(-PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, 0.5 + 0.36 * (x / 1.05) ** 2 + 0.7 * z * z); } g.computeVertexNormals(); const q = g.toNonIndexed(), n = q.attributes.position.count, a = new Float32Array(n * 3), P = q.attributes.position; for (let i = 0; i < n; i += 3) { const m = (P.getZ(i) + P.getZ(i + 1) + P.getZ(i + 2)) / 3; col.set([0xe9dcc0, 0xc2563c, 0xe9dcc0, 0x2f7f86][Math.floor((m + 0.36) / 0.09) % 4]); for (let k = 0; k < 3; k++) a.set([col.r, col.g, col.b], (i + k) * 3); } q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.translate(HM.x, fy, HM.z); (L.cloth ??= []).push(q); low(HM.x, HM.z, 2.1, 0.7, 0.6, 0.3); }
  L = Out;
  for (const x of [-8.2, -4, 0.8, 4.6, 8.4]) { put('planks', DARK, box(1.5, 0.22, 0.24), x, 0.62, VZ + 0.1); leaves(x - 0.45, 0.76, VZ + 0.12, 34, 0.2, LEAF, 1.1); leaves(x, 0.76, VZ + 0.12, 34, 0.2, LEAF, 1.1); leaves(x + 0.45, 0.76, VZ + 0.12, 34, 0.2, LEAF, 1.1); for (let i = 0; i < 15; i++) flower(x - 0.66 + (i % 8) * 0.19 + rnd(-0.03, 0.03), 0.86 + rnd(-0.05, 0.06) - (i > 7 ? 0.13 : 0), VZ + 0.1 + (i > 7 ? 0.17 : 0), [0xd83a5a, 0xf3e4d8, 0xe8728e][(i + Math.abs(Math.round(x))) % 3], 1.15, i > 7 ? 1.1 : 0.5); }
  // the veranda: a bench, lanterns either side of the door, pots; hay for whoever waits
  fy = F0; put('planks', OAK, box(1.9, 0.06, 0.45), -3.3, 0.46, 6.9); put('planks', OAK, box(1.9, 0.4, 0.05), -3.3, 0.78, 6.68, 0, -0.1); for (const s of [-1, 1]) put('planks', OAK, box(0.07, 0.46, 0.42), -3.3 + s * 0.85, 0.23, 6.9); low(-3.3, 6.85, 1.9, 0.5, 0.9); for (const x of [-1.15, 3.1]) { put('gloss', BLACK, box(0.16, 0.03, 0.22), x, 2.2, 6.62); put('glow', 0xffcf80, box(0.11, 0.17, 0.11), x, 2.02, 6.68); put('gloss', BLACK, cone(0.12, 0.1, 4).rotateY(PI / 4), x, 2.15, 6.68); } plant(5.4, 7.0, 1.3); plant(-6.0, 7.0, 1.3);
  // the vegetable garden, east of the house
  fy = 0; const GD = { x: 13, z: 1 }; for (let b = 0; b < 3; b++) { const z = -3.5 + b * 3, w = 2.6, d = 1.5; for (const s of [-1, 1]) { put('planks', OAK, box(w, 0.34, 0.07), GD.x, 0.17, z + s * d / 2); put('planks', OAK, box(0.07, 0.34, d), GD.x + s * w / 2, 0.17, z); } put('paint', 0x4a3322, box(w - 0.06, 0.28, d - 0.06), GD.x, 0.14, z); low(GD.x, z, w, d, 0.5);
    for (let i = 0; i < 12; i++) { const x = GD.x - 1.05 + (i % 6) * 0.42, zz = z + (i < 6 ? -0.36 : 0.36); if (b === 0) { put('paint', 0xe8782a, cyl(0.035, 0.02, 0.1, 8), x, 0.31, zz); for (let k = 0; k < 5; k++) put('cloth', 0x5c9a3f, cone(0.018, 0.3, 4), x + Math.cos(k * 1.3) * 0.04, 0.46, zz + Math.sin(k * 1.3) * 0.04, 0, Math.sin(k * 1.3) * 0.35, -Math.cos(k * 1.3) * 0.35); } else if (b === 1) { put('planks', PINE, cyl(0.012, 0.012, 1.1, 5), x, 0.8, zz); for (let k = 0; k < 4; k++) leaves(x, 0.42 + k * 0.22, zz, 13, 0.14, 0x4a8539, 1.5); for (let k = 0; k < 3; k++) put('gloss', 0xd8372a, ball(0.05, 8), x + rnd(-0.14, 0.14), 0.55 + k * 0.2, zz - 0.1 + (k % 2) * 0.22); } else if (i % 3 === 0) { const g = ball(0.24, 16); g.scale(1, 0.75, 1); put('paint', 0xe07f25, g, x + 0.2, 0.44, zz); put('paint', 0x5f7a35, cyl(0.02, 0.03, 0.1, 6), x + 0.2, 0.66, zz); } else leaves(x + 0.12, 0.33, zz, 14, 0.2, 0x5a8f42, 2); } }

  // ------------------------------------------------------------------ materials. Lamps and the fire are worked out in the shader of everything
  // indoors (no real lights): uL the lamps (x, y, z from the middle of the house, strength), uG how bright they are, uF the fire
  const U = { uL: { value: [[-6.2, 2.9, 0, 1.3], [5.4, 2.75, 2.2, 1.25], [5, 2.75, -3.6, 1.35], [0.8, 2.9, 4.4, 0.7], [-5.6, 5.9, -0.8, 1.25], [6.2, 5.9, 0, 1.2], [0.6, 5.9, 0, 0.7], [1, 2.3, 7.4, 0.8]].map(a => new THREE.Vector4(...a)) }, uG: { value: 0 }, uD: { value: 0 }, uF: { value: 0 }, uO: { value: new V3(X, Y, Z) } };
  const lampLit = (m) => {
    const was = m.onBeforeCompile, key = m.customProgramCacheKey.call(m);
    m.customProgramCacheKey = () => key + 'house';
    m.onBeforeCompile = (sh, rr) => {
      was.call(m, sh, rr); Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('void main() {', 'uniform vec3 uO; varying vec3 vHp, vHn;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\n  vHp = (modelMatrix * vec4(transformed, 1.0)).xyz - uO; vHn = inverseTransformDirection(transformedNormal, viewMatrix);');
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', `uniform vec4 uL[8]; uniform float uG, uF, uD; varying vec3 vHp, vHn;
        float lamp(vec3 p, float k, vec3 n){ vec3 d = p - vHp; float r = dot(d, d); return k * (0.3 + 0.7 * max(0.0, dot(n, d) / sqrt(r))) / (1.0 + 0.28 * r); }
        void main() {`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 hn = normalize(vHn); if (!gl_FrontFacing) hn = -hn; bool up = vHp.y > ${(F1 - 0.15).toFixed(2)}, inn = abs(vHp.x) < ${(IX + 0.01).toFixed(2)} && abs(vHp.z) < ${(IZ + 0.01).toFixed(2)} && vHp.y < ${TOP.toFixed(2)}; float w = 0.0;
          if (inn) { int a = up ? 4 : 0, b = up ? 7 : 4; for (int i = 0; i < 7; i++) if (i >= a && i < b) w += lamp(uL[i].xyz, uL[i].w, hn); } else if (vHp.z > 6.3 && !up && vHp.y > 0.0) w = lamp(uL[7].xyz, uL[7].w, hn);
          totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.72, 0.43) * w * uG; if (inn) totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.95, 0.88) * uD * (hn.y < -0.5 ? 1.5 : 1.0);
          if (inn && !up && uF > 0.0) totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.45, 0.14) * uF * lamp(vec3(${(FP.x + 0.6).toFixed(2)}, 0.85, 0.0), 1.7, hn); }`);
    };
    return m;
  };
  const scanM = (name) => lampLit(new THREE.MeshStandardMaterial({ ...SU.scan.pbr('assets/build/' + name, 1), vertexColors: true }));
  const MAT = { plaster: scanM('plaster'), planks: scanM('planks'), stone: scanM('stone'), tiles: scanM('tiles'), paint: lampLit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })), gloss: lampLit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28 })), cloth: lampLit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97, side: THREE.DoubleSide })), glow: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }) };
  const uGlow = { value: 0.5 }; MAT.glow.onBeforeCompile = (sh) => { sh.uniforms.uGlow = uGlow; sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform float uGlow;\nvoid main() {').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vColor * uGlow;'); };
  // scanned materials are mapped in metres, from whichever way each face looks
  const REP = { plaster: 0.45, tiles: 0.42, planks: 0.8, stone: 0.5 };
  const boxUV = (g, k) => { const p = g.attributes.position, uv = g.attributes.uv, a = new V3(), b = new V3(), c = new V3(); for (let t = 0; t < p.count; t += 3) { a.fromBufferAttribute(p, t); b.fromBufferAttribute(p, t + 1).sub(a); c.fromBufferAttribute(p, t + 2).sub(a); b.cross(c).normalize(); const ax = Math.abs(b.x), ay = Math.abs(b.y), az = Math.abs(b.z); for (let i = t; i < t + 3; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (ay > 0.55) ax > az ? uv.setXY(i, z * k, x * k * Math.sign(b.x)) : uv.setXY(i, x * k, -z * k * Math.sign(b.z || 1)); else if (ax > az) uv.setXY(i, z * k, y * k); else uv.setXY(i, x * k, y * k); } } return g; };
  const near = [], mesh = (g, m, x = 0, y = 0, z = 0, cast = true) => { const o = new THREE.Mesh(g, m); o.position.set(X + x, Y + y, Z + z); o.castShadow = cast; o.receiveShadow = true; scene.add(o); return o; };
  for (const [list, inn] of [[Out, false], [In, true]]) for (const k in list) { if (REP[k]) list[k].forEach(g => boxUV(g, REP[k])); const o = mesh(mergeGeometries(list[k]), MAT[k], 0, 0, 0, k !== 'glow'); if (inn) near.push(o); }
  const panes = mesh(mergeGeometries(glass), new THREE.MeshStandardMaterial({ color: 0xbfd8e0, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.2, depthWrite: false }), 0, 0, 0, false); panes.receiveShadow = false;
  const bits = (list, m = MAT.paint) => mergeGeometries(list.map(([hex, g]) => paint(g, hex))), part = (list, m, x, y, z) => { const o = mesh(bits(list), m, x, y, z); near.push(o); return o; };

  // pictures drawn here: over the piano the ranch at sunset, upstairs the galloping herd; the name over the door
  const drawn = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const picture = (tex, w, h, x, y, z, ry, frame = DARK) => { const was = L; L = {}; fy = 0; const m = mesh(new THREE.PlaneGeometry(w, h), lampLit(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 })), x, y, z, false); m.rotation.y = ry; near.push(m); const fr = new THREE.Mesh(mergeGeometries([[w + 0.12, 0.07, 0, h / 2], [w + 0.12, 0.07, 0, -h / 2], [0.07, h, w / 2, 0], [0.07, h, -w / 2, 0]].map(([a, b, u, v]) => boxUV(paint(box(a, b, 0.05).translate(u, v, 0), frame), 0.8))), MAT.planks); m.add(fr); L = was; };
  const sunset = (sil) => (g) => { const s = g.createLinearGradient(0, 0, 0, 300); s.addColorStop(0, '#3c5a86'); s.addColorStop(0.45, '#e58f63'); s.addColorStop(0.7, '#f7cf7e'); g.fillStyle = s; g.fillRect(0, 0, 512, 320); g.fillStyle = '#fff1c4'; g.beginPath(); g.arc(350, 185, 30, 0, TAU); g.fill(); g.fillStyle = '#7a5a6e'; g.beginPath(); g.moveTo(0, 215); g.lineTo(110, 130); g.lineTo(135, 142); g.lineTo(160, 128); g.lineTo(260, 214); g.lineTo(512, 205); g.lineTo(512, 320); g.lineTo(0, 320); g.fill(); g.fillStyle = '#a86a3a'; g.fillRect(0, 226, 512, 94); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${90 + rnd(90) | 0},${60 + rnd(50) | 0},30,0.5)`; g.fillRect(rnd(512), 226 + rnd(94), rnd(1, 3), rnd(4, 11)); } sil(g); };
  picture(drawn(512, 320, sunset((g) => { g.fillStyle = '#2b1a14'; for (const [x, s] of [[96, 62], [190, 74], [300, 58]]) { g.font = `${s}px serif`; g.save(); g.translate(x, 262); g.filter = 'brightness(0.35)'; g.fillText('🐎', -s / 2, 0); g.restore(); } })), 1.5, 0.94, PN.x, F0 + 1.95, -IZ + 0.05, 0);
  picture(drawn(512, 400, (g) => { g.fillStyle = '#cfe6ec'; g.fillRect(0, 0, 512, 400); g.fillStyle = '#f6e3b0'; g.fillRect(0, 290, 512, 110); g.fillStyle = '#4fa3b5'; g.fillRect(0, 240, 512, 56); g.font = '150px serif'; g.textAlign = 'center'; g.fillText('🦓', 190, 350); g.font = '90px serif'; g.fillText('🌴', 400, 300); g.font = '60px serif'; g.fillText('☀️', 90, 90); }), 1.1, 0.86, -5.6, F1 + 1.65, -IZ + 0.05, 0, PINE);
  picture(drawn(512, 400, (g) => { g.fillStyle = '#f3dfd2'; g.fillRect(0, 0, 512, 400); g.font = '170px serif'; g.textAlign = 'center'; g.fillText('🦄', 256, 260); g.font = '44px serif'; for (let i = 0; i < 9; i++) g.fillText('🌸', 50 + i * 52, 350 + (i % 2) * 20); }), 0.95, 0.74, IX - 0.05, F1 + 1.75, 0, -PI / 2, PINE);
  { const t = drawn(512, 96, (g) => { g.fillStyle = '#e9d9b4'; g.fillRect(0, 0, 512, 96); g.fillStyle = '#7a3a22'; g.font = 'bold 44px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('La maison du Soleil', 256, 52); }); mesh(new THREE.PlaneGeometry(1.9, 0.36), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }), 1, F0 + 2.62, HZ + 0.03, 0, false); }

  // lamps hanging from the ceilings
  { const g = []; for (const [x, y, z, r] of [[-6.2, 2.98, 0, 0.3], [5.4, 2.55, 2.2, 0.26], [4.3, 2.6, -3.3, 0.17], [5.7, 2.6, -3.3, 0.17], [-5.6, 5.75, -0.8, 0.26], [6.2, 5.75, 0, 0.26], [0.8, 3.02, 4.4, 0.15], [0.7, 5.8, 0, 0.18]]) { const c = y > 4 ? TOP : F1 - 0.25; g.push([BLACK, cyl(0.008, 0.008, c - y, 5).translate(x, (c + y) / 2, z)], [[0xb5573c, 0x2f6f76, 0xd9a441][g.length % 3], new THREE.CylinderGeometry(r * 0.25, r, r * 0.7, 20, 1, true).translate(x, y, z)]); } part(g, MAT.cloth, 0, 0, 0).castShadow = false; part([[-6.2, 2.9, 0], [5.4, 2.49, 2.2], [4.3, 2.56, -3.3], [5.7, 2.56, -3.3], [-5.6, 5.69, -0.8], [6.2, 5.69, 0], [0.8, 3.0, 4.4], [0.7, 5.76, 0]].map(([x, y, z]) => [0xffdf9f, ball(0.055).translate(x, y, z)]), MAT.glow, 0, 0, 0).castShadow = false; }

  // the fire, drawn as flames that turn to face you
  const fireM = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, k: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vU; varying float vI; void main(){ vU = uv; vI = position.z; vec4 mv = viewMatrix * vec4(modelMatrix * vec4(0.0, 0.0, position.z, 1.0)); mv.xy += position.xy; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform float t, k; varying vec2 vU; varying float vI; float h(vec2 p){ return fract(sin(dot(p, vec2(12.99, 78.2))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main(){ vec2 p = vec2(vU.x * 2.0 - 1.0, vU.y); p.x += (n(vec2(p.y * 2.2 - t * 1.7, vI * 13.0 + 3.0)) - 0.5) * 1.3 * p.y; p.y *= 0.8 + 0.5 * n(vec2(t * 1.3, vI * 21.0)); float q = n(vec2(p.x * 2.5 + vI * 9.0, p.y * 2.6 - t * 2.3)) * 0.65 + n(vec2(p.x * 6.0, p.y * 6.0 - t * 4.2 + vI * 5.0)) * 0.35; float e = (1.0 - p.y) * (1.0 - abs(p.x) * (1.0 + p.y * 1.3)) * 1.5 - (1.0 - q) * (0.35 + p.y); float a = smoothstep(0.02, 0.45, e) * k; vec3 c = mix(vec3(1.0, 0.18, 0.02), vec3(1.0, 0.78, 0.25), smoothstep(0.1, 0.75, e)); gl_FragColor = vec4(c * a * 1.5, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
  const fire = mesh(mergeGeometries([[-0.29, 0.34, 0.5], [-0.17, 0.5, 0.72], [-0.03, 0.62, 0.9], [0.1, 0.5, 0.78], [0.22, 0.44, 0.6], [0.31, 0.3, 0.42]].map(([z, w, h]) => new THREE.PlaneGeometry(w, h).translate(0, h / 2 - 0.02, z))), fireM, FP.x + 0.12, F0 + 0.16, 0, false); fire.visible = false; fire.receiveShadow = false;
  // steam and smoke: a few soft puffs rising from a point. s: size, h: how high
  const puff = (n, s, h, grey, op) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('a', new THREE.BufferAttribute(Float32Array.from({ length: n * 2 }, (_, i) => i % 2 ? rnd(TAU) : (i / 2 + rnd(0.6)) / n), 2)); const u = { t: { value: 0 }, px: { value: 900 }, k: { value: 1 } };
    const o = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: `attribute vec2 a; uniform float t, px; varying float vA; void main(){ float u = fract(a.x + t); vec3 p = vec3(sin(a.y + u * 4.0) * 0.16 * ${h.toFixed(2)} * u, u * ${h.toFixed(2)}, cos(a.y * 1.7 + u * 3.0) * 0.16 * ${h.toFixed(2)} * u); vA = smoothstep(0.0, 0.2, u) * (1.0 - u); vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = px * ${s.toFixed(3)} * (0.5 + 1.3 * u) / -mv.z; gl_Position = projectionMatrix * mv; }`, fragmentShader: `uniform float k; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(${grey}), smoothstep(0.5, 0.0, d) * vA * k * ${op});
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` })); o.frustumCulled = false; o.visible = false; o.userData.u = u; return o; };
  const mugSteam = puff(9, 0.09, 0.3, 0.95, 0.3), potSteam = puff(14, 0.22, 0.8, 0.95, 0.35), smoke = puff(16, 0.9, 4.5, 0.62, 0.4); for (const o of [potSteam, smoke]) scene.add(o); smoke.position.set(X - HX - 0.32, Y + 10.6, Z);

  // ------------------------------------------------------------------ Bao the kitten, grey tabby and white, asleep by the fire
  const BAO = 1.2, cat = new THREE.Group(); {
    const C3 = (h) => new THREE.Color(h), GREY = C3(0x8f8d8a), PALE = C3(0xb3b0ab), INK = C3(0x35363b), SNOW = C3(0xf6f3ec), c = new THREE.Color(), v = new V3(), all = [];
    const st = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, wob = (x, y, z) => Math.sin(x * 61 + y * 37) * Math.sin(z * 53 - x * 29) + 0.5 * Math.sin(x * 131 - z * 117 + y * 90), fuzz = (x, y, z) => { const q = Math.sin(x * 1271.3 + y * 3117.7 + z * 2741.9) * 43758.5; return q - Math.floor(q) - 0.5; };
    const near2 = (list, k) => (p) => { let d = 9; for (const [x, y, z, r, sy = 1] of list) { const e = Math.hypot(p.x - x, (p.y - y) / sy, p.z - z) - r, h = Math.min(1, Math.max(0, 0.5 + 0.5 * (d - e) / k)); d = d + (e - d) * h - k * h * (1 - h); } return d; };
    // one smooth skin around several balls, seen from a point inside; `hue` paints each point of it
    const skin = (o, list, k, n, hue) => { const g = new THREE.SphereGeometry(1, n, Math.round(n * 0.6)), p = g.attributes.position, D = near2(list, k); for (let i = 0; i < p.count; i++) { const dx = p.getX(i), dy = p.getY(i), dz = p.getZ(i); let t = 0; for (let q = 0; q < 26; q++) { v.set(o[0] + dx * t, o[1] + dy * t, o[2] + dz * t); const d = D(v); t -= d * 0.9; if (Math.abs(d) < 1e-4) break; } t += 0.0007 * wob(v.x * 3, v.y * 3, v.z * 3); p.setXYZ(i, o[0] + dx * t, Math.max(o[1] > 0.01 ? 0.002 : -1, o[1] + dy * t), o[2] + dz * t); } g.computeVertexNormals(); return dye(g, hue); };
    const dye = (g, hue) => { const p = g.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); hue(c, x, y, z); c.multiplyScalar(1 + 0.16 * fuzz(Math.round(x * 900) / 900, Math.round(y * 900) / 900, Math.round(z * 900) / 900)); a.set([c.r, c.g, c.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g.index ? g.toNonIndexed() : g; };
    const flat = (k) => (o) => o.copy(k);
    // curled body: stripes run across the back, all round the curl; the belly is white
    all.push(skin([0, 0.07, -0.01], [[-0.085, 0.068, 0.035, 0.07], [-0.065, 0.08, -0.05, 0.068], [0.005, 0.08, -0.085, 0.064], [0.075, 0.075, -0.05, 0.058], [0.1, 0.066, 0.015, 0.05], [0, 0.055, 0.01, 0.06]], 0.045, 170, (o, x, y, z) => {
      const a = Math.atan2(x, 0.035 - z), r = Math.hypot(x, z - 0.035), w = wob(x, y, z), line = st(0.1, 0.85, Math.sin(a * 11 + w * 0.55 + (y - 0.08) * 9)) * st(0.02, 0.05, y), spine = 1 - st(0.006, 0.014, Math.abs(r - 0.088 + w * 0.003)); o.copy(GREY).lerp(PALE, 1 - st(0.03, 0.1, y)).lerp(INK, Math.max(line * 0.85, spine * st(0.1, 0.13, y) * 0.9)).lerp(SNOW, Math.max(1 - st(0.012, 0.03, y + w * 0.004), (1 - st(0.035, 0.055, r + w * 0.004)), st(0.02, 0.05, z) * st(0.07, 0.1, x))); }));
    // thigh, folded in front of the hips
    all.push(skin([-0.075, 0.05, 0.075], [[-0.085, 0.052, 0.07, 0.044], [-0.05, 0.03, 0.1, 0.026]], 0.03, 70, (o, x, y, z) => { const w = wob(x, y, z); o.copy(GREY).lerp(INK, 0.85 * st(0.3, 0.75, Math.sin((x * 0.8 + y) * 190 + w * 0.7)) * st(0.03, 0.05, y)).lerp(SNOW, Math.max(st(-0.062, -0.048, x + w * 0.002), 1 - st(0.01, 0.025, y))); }));
    // the tail comes round to the front, ringed, with a dark tip
    { const way = new THREE.CatmullRomCurve3([[-0.12, 0.04, -0.01], [-0.155, 0.028, 0.05], [-0.135, 0.023, 0.115], [-0.075, 0.021, 0.155], [-0.005, 0.02, 0.172], [0.045, 0.02, 0.166]].map(p => new V3(...p))), N = 70, M = 14, g = new THREE.TubeGeometry(way, N, 1, M), p = g.attributes.position, mid = new V3(), a = new Float32Array(p.count * 3);
      for (let i = 0; i <= N; i++) { const u = i / N, r = 0.0195 * (1 - 0.25 * u) * Math.sqrt(Math.max(0, 1 - Math.pow(u, 14))); way.getPointAt(u, mid); for (let q = 0; q <= M; q++) { const k = i * (M + 1) + q; v.fromBufferAttribute(p, k).sub(mid).multiplyScalar(r).add(mid); p.setXYZ(k, v.x, v.y, v.z); c.copy(GREY).lerp(INK, u > 0.88 ? 0.95 : 0.85 * st(0.2, 0.6, Math.sin(u * 52 + 0.4 * Math.sin(q)))).multiplyScalar(1 + 0.14 * fuzz(v.x, v.y, v.z)); a.set([c.r, c.g, c.b], k * 3); } }
      g.computeVertexNormals(); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); all.push(g.toNonIndexed()); }
    // front paws, in white socks, under the chin
    for (const [x, z, r] of [[0.062, 0.135, 0.25], [0.112, 0.14, -0.15]]) { const q = skin([0, 0.016, 0], [[0, 0.026, -0.072, 0.021], [0, 0.02, -0.038, 0.018], [0, 0.017, 0, 0.0165], [0, 0.0155, 0.02, 0.0185, 0.85]], 0.016, 48, flat(SNOW)); q.rotateY(r); q.translate(x, 0, z); all.push(q); for (const s of [-1, 1]) { const l = ring(0.008, 0.0009, 6, 1.5); l.rotateZ(PI / 2 - 0.75); l.rotateY(-PI / 2); l.translate(s * 0.006, 0.016, 0.0305); l.rotateY(r); l.translate(x, 0, z); all.push(dye(l, flat(C3(0xb9aea6)))); } }
    // the head: round, big ears, an M on the forehead, white muzzle and chin; made facing +z, then laid on the paws
    const H = [], add2 = (g, k) => H.push(dye(g, typeof k === 'function' ? k : flat(C3(k))));
    const FACE = [[0, 0.004, -0.004, 0.056, 0.92], [-0.024, -0.012, 0.012, 0.033], [0.024, -0.012, 0.012, 0.033], [-0.0095, -0.018, 0.047, 0.0155, 0.85], [0.0095, -0.018, 0.047, 0.0155, 0.85], [0, -0.029, 0.04, 0.0125], [0, -0.004, 0.044, 0.0125]], onFace = near2(FACE, 0.016);
    const lay = (g, up) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { v.set(p.getX(i), p.getY(i), 0.1); for (let q = 0; q < 30; q++) v.z -= onFace(v) * 0.8; p.setZ(i, v.z + p.getZ(i) + up); } g.computeVertexNormals(); return g; };
    H.push(skin([0, 0, 0], FACE, 0.016, 120, (o, x, y, z) => {
      const ax = Math.abs(x), w = wob(x, y, z), front = st(-0.01, 0.02, z), M = Math.max(1 - st(0.002, 0.0045, Math.abs(ax - 0.007 - Math.max(0, y - 0.03) * 0.1)), 1 - st(0.002, 0.0045, Math.abs(ax - 0.021 - (0.04 - y) * 0.25))) * st(0.014, 0.022, y), back = st(0.3, 0.7, Math.sin(ax * 260 + w * 0.5)) * st(0.02, 0.035, y) * (1 - front), cheek = (1 - st(0.0018, 0.004, Math.min(Math.abs(y + 0.001 + (ax - 0.03) * 0.25), Math.abs(y + 0.016 + (ax - 0.03) * 0.35)))) * st(0.03, 0.038, ax), blaze = 1 - st(0.003, 0.007, ax - (0.02 - y) * 0.12 + w * 0.0008);
      o.copy(GREY).lerp(PALE, front * (1 - st(0.008, 0.02, Math.abs(ax - 0.024)) ) * (1 - st(0.01, 0.024, y)) * 0.8).lerp(INK, 0.9 * Math.max(M, back, cheek)).lerp(SNOW, Math.max(blaze * front * (1 - st(0.012, 0.022, y)), st(0.03, 0.042, z) * (1 - st(-0.008, -0.002, y - (0.02 - ax) * 0.2)), 1 - st(-0.034, -0.024, y + w * 0.002))); }));
    for (const s of [-1, 1]) {
      // ears: a curved, open triangle, grey behind and pink inside
      const ear = (k, zz, hue) => { const g = new THREE.PlaneGeometry(1, 1, 10, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, t = p.getY(i) + 0.5, wd = 0.0235 * k * Math.pow(1 - t, 0.72) + 0.0012; p.setXYZ(i, u * wd, t * 0.052 * k, zz - 0.011 * k * (u * u) * (1 - t) - t * 0.006); } g.computeVertexNormals(); g.rotateX(-0.08); g.rotateZ(-s * 0.36); g.rotateY(s * 0.3); g.translate(s * 0.033, 0.033, -0.004); add2(g, hue); };
      ear(1, 0, 0x77797e); ear(0.8, 0.0016, 0xe8b3ad);
      for (let i = 0; i < 5; i++) { const t = cone(0.0016, 0.024 - i * 0.002, 4); t.translate(0, 0.011, 0); t.rotateZ(-s * (0.05 + i * 0.16) + s * 0.2); t.translate(s * (0.024 + i * 0.0035), 0.036, 0.004); add2(t, 0xf6f3ec); }
const e = ring(0.0118, 0.0014, 16, 2.3); e.rotateZ(PI + (PI - 2.3) / 2 + s * 0.14); e.translate(s * 0.0255, 0.0125, 0); lay(e, 0.0006); add2(e, 0x1d1b1e);
      for (let i = 0; i < 3; i++) { const h = cyl(0.0003, 0.0006, 0.055, 4); h.rotateZ(-s * PI / 2); h.translate(s * 0.0275, 0, 0); h.rotateZ(s * (0.16 - i * 0.16)); h.rotateY(-s * 0.25); h.translate(s * 0.014, -0.018 - i * 0.003, 0.058); add2(h, 0xffffff); }
      const l = ring(0.0055, 0.0008, 8, 2.2); l.rotateZ(PI + 0.47); l.translate(s * 0.0054, -0.0185, 0); lay(l, 0.0002); add2(l, 0x6b5a58);
    }
    const nose = ball(0.0052, 12); nose.scale(1.15, 0.75, 0.7); nose.translate(0, -0.0118, 0); lay(nose, 0.0004); add2(nose, 0xd98a8c);
    const head = mergeGeometries(H); head.rotateX(-0.1); head.rotateZ(-0.12); head.rotateY(-0.12); head.translate(0.088, 0.07, 0.096); all.push(head);
    const m = new THREE.Mesh(mergeGeometries(all), MAT.cloth); m.castShadow = m.receiveShadow = true; cat.add(m); cat.position.set(X - 8.15, Y + F0 + 0.021, Z + 1.05); cat.rotation.y = 1.1; cat.scale.setScalar(BAO); scene.add(cat); near.push(cat);
  }
  // the rocking horse in the children's room
  const RK = { x: -4.6, z: -4.3, t: 0 }, rocker = new THREE.Group(); {
    const g = [], A = (hex, q, ...p) => g.push([hex, at(q, ...p)]), b = soft(0.3, 0.32, 0.8, 0.14); A(0xe9dcc0, b, 0, 0.62, 0); A(0xe9dcc0, soft(0.17, 0.52, 0.24, 0.08), 0, 0.9, 0.42, 0, 0.45); A(0xe9dcc0, soft(0.16, 0.2, 0.42, 0.075), 0, 1.13, 0.62, 0, 0.35); for (const s of [-1, 1]) { A(0xe9dcc0, cone(0.035, 0.1, 6), s * 0.05, 1.27, 0.5); A(BLACK, ball(0.02, 8), s * 0.078, 1.17, 0.62); A(0x6b4a2c, cyl(0.025, 0.025, 0.2, 8).rotateZ(PI / 2), s * 0.16, 0.97, 0.47); for (const z of [-0.28, 0.28]) { A(0xe9dcc0, cyl(0.055, 0.035, 0.5, 10), s * 0.14, 0.34, z * 1.15, 0, z > 0 ? -0.3 : 0.3); } const r = ring(1.5, 0.03, 20, 0.84); r.rotateZ(-PI / 2 - 0.42); r.rotateY(PI / 2); A(0xa8503c, r, s * 0.2, 1.53, 0); }
    A(0xb8402f, soft(0.34, 0.06, 0.42, 0.03), 0, 0.79, -0.05); for (let i = 0; i < 9; i++) A(0x8a5a30, ball(0.06, 7), 0, 1.22 - i * 0.06, 0.44 - i * 0.045 + 0.0); for (let i = 0; i < 5; i++) A(0x8a5a30, ball(0.055 - i * 0.004, 7), 0, 0.66 - i * 0.08, -0.44 - i * 0.02);
    const m = new THREE.Mesh(bits(g), MAT.paint); m.castShadow = m.receiveShadow = true; rocker.add(m); rocker.position.set(X + RK.x, Y + F1, Z + RK.z); rocker.rotation.y = 0.5; scene.add(rocker); near.push(rocker); fy = F1; const bl = low(RK.x, RK.z, 0.5, 1.1, 0.9); bl.ux = Math.cos(0.5); bl.uz = -Math.sin(0.5);
  }
  const scope = mesh(scopeG, MAT.gloss, TS.x, F1 + 1.27, TS.z); scope.rotation.set(-0.08, 0.5, 0, 'YXZ'); near.push(scope);
  // covers pulled up over whoever sleeps
  const cover = (x, z, s, hex, w) => { const o = mesh(mergeGeometries([paint(soft(1.36, 0.36, w, 0.16, 4), hex), paint(soft(0.5, 0.3, 0.5, 0.149, 4).translate(-s * 0.42, 0.14, 0), hex)]), MAT.cloth, x - s * 0.33, F1 + 0.67, z); o.visible = false; return o; };

  // hay for the animals that wait, by the steps
  { const g = ball(0.62, 14); g.scale(1.2, 0.5, 0.9); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xcdb15a, roughness: 1 })); m.position.set(X - 4, Y + 0.15, Z + VZ + 1.3); m.castShadow = m.receiveShadow = true; scene.add(m); W.haySpots.push({ x: m.position.x, z: m.position.z, y: Y + 0.15, reach: 1.4, low: true, size: 1, amount: 1, mesh: m }); }

  // ------------------------------------------------------------------ sounds
  const A = SU.audio, ok = () => A.audioOk() && A.ctx;
  const tone = (f, when = 0, len = 0.3, peak = 0.16, type = 'sine') => { if (!ok()) return; const t = A.ctx.currentTime + 0.01 + when, o = A.ctx.createOscillator(), g = A.ctx.createGain(); o.type = type; o.frequency.value = f; A.env(g, t, peak, 0.008, len); o.connect(g).connect(A.out); o.start(t); o.stop(t + len + 0.1); };
  const hiss = (freq, peak, decay, when = 0, type = 'bandpass') => { if (ok()) A.noiseHit(A.ctx.currentTime + 0.01 + when, { type, freq, peak, decay }); };
  const ding = () => { tone(1568, 0, 0.5, 0.14); tone(2093, 0.12, 0.7, 0.12); }, pop = () => { tone(520, 0, 0.09, 0.12, 'triangle'); tone(780, 0.05, 0.1, 0.1, 'triangle'); }, yum = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, i > 2 ? 0.6 : 0.2, 0.13)), note = (f) => { tone(f, 0, 1.3, 0.16, 'triangle'); tone(f * 2, 0, 0.8, 0.05); tone(f * 3, 0, 0.35, 0.02); };
  const purr = () => { if (!ok()) return; for (let i = 0; i < 34; i++) A.noiseHit(A.ctx.currentTime + 0.05 + i * 0.045 + (i > 16 ? 0.25 : 0), { type: 'lowpass', freq: 190, peak: 0.16, decay: 0.03 }); };

  // ------------------------------------------------------------------ cooking. The ingredients come from four places; a recipe says what it
  // needs, how it is prepared and how it is cooked (oven, pan, or nothing at all)
  const ING = {
    farine: { n: 'de la farine', e: '🌾', from: 'placard', g: [[0xe8dcc0, soft(0.16, 0.24, 0.12, 0.05).translate(0, 0.12, 0)], [0xb8402f, box(0.1, 0.08, 0.122).translate(0, 0.12, 0)]] }, chocolat: { n: 'du chocolat', e: '🍫', from: 'placard', g: [0, 1, 2, 3, 4, 5].map(i => [0x4a2614, box(0.055, 0.025, 0.055).translate((i % 3) * 0.06 - 0.06, 0.015, (i > 2 ? 0.03 : -0.03))]) }, avoine: { n: 'de l’avoine', e: '🌾', from: 'placard', g: [[0xc9a768, cyl(0.07, 0.07, 0.2, 14).translate(0, 0.1, 0)], [GOLD, cyl(0.073, 0.073, 0.03, 14).translate(0, 0.21, 0)]] },
    oeufs: { n: 'des œufs', e: '🥚', from: 'frigo', g: [[-0.05, 0], [0.05, 0.02], [0, -0.06]].map(([x, z]) => [0xf0d9bd, ball(0.037).scale(1, 1.25, 1).translate(x, 0.045, z)]) }, lait: { n: 'du lait', e: '🥛', from: 'frigo', g: [[0xf7f7f4, cyl(0.045, 0.05, 0.2, 14).translate(0, 0.1, 0)], [0xf7f7f4, cyl(0.022, 0.045, 0.06, 14).translate(0, 0.225, 0)], [0x3f86c0, cyl(0.025, 0.025, 0.025, 12).translate(0, 0.265, 0)]] }, fromage: { n: 'du fromage', e: '🧀', from: 'frigo', g: [[0xf0bd45, new THREE.CylinderGeometry(0.13, 0.13, 0.08, 10, 1, false, 0, 1.1).translate(-0.05, 0.04, -0.08)]] }, beurre: { n: 'du beurre', e: '🧈', from: 'frigo', g: [[WHITE, box(0.18, 0.015, 0.11).translate(0, 0.008, 0)], [0xf5dc7a, box(0.13, 0.055, 0.065).translate(0, 0.043, 0)]] },
    bananes: { n: 'des bananes', e: '🍌', from: 'fruits', g: [0, 1, 2].map(i => [0xf2cf3c, ring(0.1, 0.02, 10, 1.6).rotateX(-PI / 2 + 0.3).translate(-0.05, 0.03 + i * 0.012, i * 0.03)]) }, ananas: { n: 'un ananas', e: '🍍', from: 'fruits', g: [[0xc48a2e, ball(0.075, 14).scale(1, 1.4, 1).translate(0, 0.1, 0)], ...[0, 1, 2, 3, 4, 5].map(i => [0x4d7f3a, cone(0.018, 0.16, 4).rotateX(Math.sin(i) * 0.4).rotateZ(Math.cos(i) * 0.4).translate(Math.cos(i) * -0.03, 0.25, Math.sin(i) * 0.03)])] }, mangue: { n: 'une mangue', e: '🥭', from: 'fruits', g: [[0xe3863a, ball(0.065).scale(1.25, 0.95, 0.9).translate(0, 0.06, 0)]] }, pommes: { n: 'des pommes', e: '🍎', from: 'fruits', g: [[0xc8342b, ball(0.05).translate(-0.05, 0.05, 0)], [0xd6453a, ball(0.05).translate(0.06, 0.05, 0.02)]] },
    carottes: { n: 'des carottes', e: '🥕', from: 'potager', g: [0, 1, 2].flatMap(i => [[0xe8782a, cone(0.026, 0.2, 10).rotateX(PI / 2).translate(-0.06 + i * 0.06, 0.028, 0.02)], [0x5c9a3f, cone(0.025, 0.12, 5).rotateX(PI / 2).translate(-0.06 + i * 0.06, 0.028, -0.12)]]) }, tomates: { n: 'des tomates', e: '🍅', from: 'potager', g: [[-0.06, 0], [0.05, 0.03], [0, -0.07]].map(([x, z]) => [0xd8372a, ball(0.046).scale(1, 0.85, 1).translate(x, 0.04, z)]) },
  };
  const PLATE = () => [0xfaf6ec, new THREE.LatheGeometry([[0.001, 0.004], [0.1, 0.004], [0.165, 0.022], [0.165, 0.028], [0.1, 0.012], [0.001, 0.012]].map(a => new THREE.Vector2(...a)), 28)];
  // what a dish looks like: six portions that go one by one
  const slices = (r, h, fn) => [0, 1, 2, 3, 4, 5].map(i => fn(i, (a, b, hh, y, hex) => [hex, new THREE.CylinderGeometry(b, b, hh, 6, 1, false, i * TAU / 6 + 0.02, TAU / 6 - 0.04).translate(0, y, 0)]));
  const RECIPES = [
    { id: 'crepes', bite: 0xe0b05c, e: '🥞', n: 'Des crêpes', need: ['farine', 'oeufs', 'lait'], mix: 'Mélanger la pâte', bowl: 0xf3e2b4, cook: 'pan', eat: '🥞 Toute chaude, avec du sucre !', portions: () => [0, 1, 2, 3, 4, 5].map(i => [[0xe0b05c, cyl(0.145 - i * 0.004, 0.145 - i * 0.004, 0.011, 26).translate(rnd(-0.006, 0.006), 0.02 + i * 0.0125, rnd(-0.006, 0.006))], [0xb87a34, cyl(0.1, 0.1, 0.0115, 20).translate(0.01, 0.0205 + i * 0.0125, 0)]]).reverse() },
    { id: 'pizza', bite: 0xe8a24a, e: '🍕', n: 'Une pizza', need: ['farine', 'tomates', 'fromage'], mix: 'Étaler la pâte', bowl: 0xf0e2c0, cook: 'oven', eat: '🍕 Le fromage fait des fils !', portions: () => slices(0.16, 0.02, (i, S) => { const a = (i + 0.5) * TAU / 6; return [S(0, 0.165, 0.016, 0.02, 0xdba556), S(0, 0.145, 0.006, 0.03, 0xc23e22), S(0, 0.135, 0.005, 0.034, 0xf4cf6a), [0xb8301f, cyl(0.024, 0.024, 0.006, 12).translate(Math.sin(a) * 0.095, 0.039, Math.cos(a) * 0.095)], [0x3f7a35, ball(0.012, 6).scale(1.6, 0.4, 1).translate(Math.sin(a + 0.25) * 0.065, 0.04, Math.cos(a + 0.25) * 0.065)]]; }) },
    { id: 'gateau', bite: 0x6b3a20, e: '🍰', n: 'Un gâteau au chocolat', need: ['farine', 'oeufs', 'beurre', 'chocolat'], mix: 'Mélanger la pâte', bowl: 0x6b3a20, cook: 'oven', eat: '🍰 Tout moelleux au milieu !', portions: () => slices(0.13, 0.09, (i, S) => { const a = (i + 0.5) * TAU / 6; return [S(0, 0.13, 0.04, 0.035, 0x6b3a20), S(0, 0.13, 0.012, 0.06, 0xf6ead6), S(0, 0.13, 0.04, 0.086, 0x6b3a20), S(0, 0.133, 0.012, 0.112, 0x3a1c0e), [0xf6ead6, ball(0.02, 8).translate(Math.sin(a) * 0.09, 0.128, Math.cos(a) * 0.09)], [0xd8243a, ball(0.014, 8).translate(Math.sin(a) * 0.09, 0.15, Math.cos(a) * 0.09)]]; }) },
    { id: 'salade', bite: 0xf2b234, e: '🥗', n: 'Une salade de fruits', need: ['bananes', 'ananas', 'mangue'], mix: 'Couper les fruits', bowl: 0xf4c04a, cook: null, eat: '🍍 C’est frais et sucré !', portions: () => [0, 1, 2, 3, 4, 5].map(i => Array.from({ length: 7 }, (_, k) => { const a = i * 1.05 + k * 0.9, r = (k % 3) * 0.042 + 0.012, y = 0.035 + (5 - i) * 0.009; return [[0xf4dc8a, 0xf2b234, 0xe98a2c, 0xd8342f][(i + k) % 4], (k % 2 ? box(0.03, 0.026, 0.03) : cyl(0.019, 0.019, 0.012, 10)).rotateX(rnd(1)).translate(Math.cos(a) * r, y, Math.sin(a) * r)]; })) },
    { id: 'biscuits', bite: 0xc98a45, e: '🥕', n: 'Des biscuits pour ton cheval', need: ['avoine', 'carottes', 'pommes'], mix: 'Mélanger la pâte', bowl: 0xd89a52, cook: 'oven', horse: true, eat: '', portions: () => [0, 1, 2, 3, 4, 5].map(i => { const a = i / 6 * TAU, x = Math.cos(a) * 0.09, z = Math.sin(a) * 0.09; return [[0xc98a45, soft(0.075, 0.025, 0.06, 0.012).rotateY(a).translate(x, 0.028, z)], [0xe8782a, box(0.02, 0.008, 0.02).translate(x, 0.043, z)], [0x8a5a2c, box(0.012, 0.006, 0.02).translate(x + 0.018, 0.043, z + 0.01)]]; }) },
  ];
  const ingY = F0 + 0.95, order = Object.keys(ING);
  order.forEach((k) => { const o = ING[k]; o.m = part(o.g, MAT.paint, 0, ingY, 0); o.m.visible = false; });
  const bowl = part([[0x6a9fc0, new THREE.LatheGeometry([[0.001, 0], [0.07, 0], [0.15, 0.1], [0.16, 0.115], [0.15, 0.115], [0.07, 0.012], [0.001, 0.012]].map(a => new THREE.Vector2(...a)), 26)]], MAT.gloss, KI.x + 0.1, ingY, KI.z + 0.22), doughM = lampLit(new THREE.MeshStandardMaterial({ roughness: 0.6 })), dough = new THREE.Mesh(ball(0.125, 20).scale(1, 0.3, 1), doughM); dough.position.y = 0.07; bowl.add(dough); dough.visible = false; const spoon = new THREE.Mesh(bits([[0xc79a62, cyl(0.009, 0.009, 0.3, 8).translate(0, 0.17, 0)], [0xc79a62, ball(0.03, 10).scale(1, 1.3, 0.4)]]), MAT.paint); bowl.add(spoon); spoon.position.set(0.05, 0.06, 0); spoon.rotation.z = -0.5;
  const pan = part([[BLACK, new THREE.LatheGeometry([[0.001, 0], [0.13, 0], [0.155, 0.035], [0.148, 0.035], [0.125, 0.008], [0.001, 0.008]].map(a => new THREE.Vector2(...a)), 26)], [0x6b4a2c, cyl(0.014, 0.014, 0.22, 8).rotateX(PI / 2 - 0.15).translate(0, 0.045, 0.26)]], MAT.gloss, 4.66, F0 + 0.955, -5.85), crepeM = lampLit(new THREE.MeshStandardMaterial({ roughness: 0.75, color: 0xf3e2b4 })), crepe = new THREE.Mesh(cyl(0.122, 0.122, 0.008, 26), crepeM); crepe.castShadow = true; pan.add(crepe); crepe.visible = false;
  const milkPan = part([[0xb87448, new THREE.LatheGeometry([[0.001, 0], [0.085, 0], [0.09, 0.11], [0.085, 0.11], [0.08, 0.01], [0.001, 0.01]].map(a => new THREE.Vector2(...a)), 22)], [0x6b4a2c, cyl(0.012, 0.012, 0.2, 8).rotateZ(PI / 2).translate(-0.18, 0.09, 0)]], MAT.gloss, CC.x, F0 + 0.98, CC.z - 0.5), milkM = lampLit(new THREE.MeshStandardMaterial({ roughness: 0.25, color: 0xfaf6ee })), milk = new THREE.Mesh(cyl(0.082, 0.082, 0.01, 20), milkM); milk.position.y = 0.07; milkPan.add(milk); milk.visible = false;
  // the dish: one group that is on the worktop, in the oven, in your hands or on the table
  const dishG = new THREE.Group(), dishM = MAT.paint.clone(); lampLit(dishM); scene.add(dishG); dishG.visible = false;
  const dishes = {}; for (const r of RECIPES) { const g = new THREE.Group(), pl = new THREE.Mesh(bits([r.id === 'salade' ? [0xd8eef0, new THREE.LatheGeometry([[0.001, 0.004], [0.08, 0.004], [0.155, 0.085], [0.15, 0.09], [0.075, 0.016], [0.001, 0.016]].map(a => new THREE.Vector2(...a)), 26)] : PLATE()]), MAT.gloss); pl.castShadow = pl.receiveShadow = true; g.add(pl); r.parts = r.portions().map(p => { const m = new THREE.Mesh(bits(p), dishM); m.castShadow = true; g.add(m); return m; }); g.visible = false; dishG.add(g); dishes[r.id] = g; }
  // the mug in your hand
  const mugG = new THREE.Group(), mugL = {}; mug(mugL, 0, -fy, 0, RED); { const o = new THREE.Mesh(mergeGeometries(mugL.gloss), MAT.gloss); o.castShadow = true; mugG.add(o); } const cocoM = lampLit(new THREE.MeshStandardMaterial({ color: 0x6b3a1e, roughness: 0.3 })), coco = new THREE.Mesh(cyl(0.04, 0.04, 0.006, 18), cocoM); mugG.add(coco);
  const TOPS = { creme: new THREE.Mesh(bits([0, 1, 2, 3].map(i => [0xfffdf6, ball(0.032 - i * 0.006, 10).translate(Math.cos(i * 2) * 0.008, 0.012 + i * 0.016, Math.sin(i * 2) * 0.008)])), MAT.paint), marsh: new THREE.Mesh(bits([0, 1, 2, 3, 4].map(i => [i % 2 ? 0xf7b9c6 : 0xffffff, cyl(0.011, 0.011, 0.016, 8).rotateX(i).translate(Math.cos(i * 1.26) * 0.02, 0.008, Math.sin(i * 1.26) * 0.02)])), MAT.paint), cannelle: new THREE.Mesh(bits([[0x8a4a22, cyl(0.006, 0.006, 0.11, 7).rotateZ(0.5).translate(0.012, 0.03, 0)], ...Array.from({ length: 12 }, (_, i) => [0x8a4a22, box(0.003, 0.002, 0.003).translate(Math.cos(i * 2.4) * 0.008 * Math.sqrt(i), 0.005, Math.sin(i * 2.4) * 0.008 * Math.sqrt(i))])]), MAT.paint), nature: new THREE.Group() }; for (const k in TOPS) { coco.add(TOPS[k]); TOPS[k].visible = false; } mugG.add(mugSteam); mugSteam.position.y = 0.1; scene.add(mugG); mugG.visible = false;
  // in the hand: a fork with a mouthful, or the book
  const fork = new THREE.Group(), bite = new THREE.Mesh(soft(0.045, 0.03, 0.045, 0.012), new THREE.MeshStandardMaterial({ roughness: 0.7 })); fork.add(new THREE.Mesh(bits([[STEEL, cyl(0.004, 0.005, 0.13, 6).rotateX(PI / 2)], [STEEL, box(0.022, 0.004, 0.05).translate(0, 0, -0.085)]]), MAT.gloss), bite); bite.position.set(0, 0.01, -0.1); scene.add(fork); fork.visible = false;
  const tome = new THREE.Mesh(bits([-1, 1].flatMap(s => [[0x2f5f7a, box(0.15, 0.008, 0.21).rotateZ(s * 0.25).translate(s * 0.073, 0.012, 0)], [0xfffaf0, box(0.14, 0.016, 0.195).rotateZ(s * 0.25).translate(s * 0.07, 0.025, 0)]])), MAT.paint); tome.castShadow = true; scene.add(tome); tome.visible = false;
  // indoors the riding helmet comes off and hangs on its hook in the hall; people are lit by the lamps and the fire too
  const hat = new THREE.Mesh(SU.player.helmet.geometry, SU.player.helmet.material); hat.position.set(X + ST.x0 + 0.13, Y + F0 + 1.62, Z + 1.2); hat.rotation.set(0, PI / 2, -0.25); hat.scale.setScalar(1.25); scene.add(hat); hat.visible = false;
  const lit = new WeakSet(), lightUp = (p) => { if (lit.has(p)) return; lit.add(p); for (const m of p.mats) { lampLit(m); m.needsUpdate = true; } }; lightUp(SU.player);
  let bare = null; const hatOff = (p) => { if (bare === p) return; if (bare) bare.helmet.visible = true; bare = p; if (p) p.helmet.visible = false; hat.visible = !!p; };
  // the little panel that says what to do next
  const css = document.createElement('style'); css.textContent = `#su-house { position: fixed; top: 146px; left: 50%; transform: translateX(-50%); z-index: 5; display: none; box-sizing: border-box; width: max-content; max-width: calc(100vw - 24px); padding: 9px 16px 10px; color: #fff; background: rgba(20,22,18,0.76); border: 1px solid rgba(255,255,255,0.22); border-radius: 13px; font-size: 14.5px; text-align: center; line-height: 1.45; pointer-events: none; }
#su-house.on { display: block; } #su-house b { font-size: 15.5px; } #su-house i { font-style: normal; margin: 0 5px; white-space: nowrap; } #su-house i.no { opacity: .62; } #su-house .bar { position: relative; height: 9px; border-radius: 5px; margin-top: 7px; min-width: 260px; background: rgba(255,255,255,.2); overflow: hidden; } #su-house .bar u { position: absolute; top: 0; bottom: 0; background: #63b35c; } #su-house .bar s { position: absolute; top: -1px; bottom: -1px; width: 4px; margin-left: -2px; background: #fff; border-radius: 2px; }
#su-sleep { position: fixed; inset: 0; z-index: 12; background: #060812; opacity: 0; transition: opacity 1.1s; pointer-events: none; } #su-scope { position: fixed; inset: 0; z-index: 4; pointer-events: none; display: none; background: radial-gradient(circle at 50% 50%, transparent 0, transparent min(40vh, 40vw), #0b0a09 calc(min(40vh, 40vw) + 3px)); }
.su-piano { position: relative; display: flex; margin-top: 14px; padding: 12px 12px 10px; height: 222px; box-sizing: border-box; border-radius: 8px; background: linear-gradient(#4a2c1c, #2a170e); box-shadow: inset 0 2px 0 #ffffff22; user-select: none; touch-action: none; }
.su-piano .bed { position: relative; display: flex; flex: 1; border-top: 4px solid #8e2431; background: #17100c; } .su-piano button { font: inherit; cursor: pointer; padding: 0; margin: 0; }
.su-piano .w { flex: 1 1 0; min-width: 0; border: 0; border-right: 1px solid #7d776c; border-radius: 0 0 5px 5px; background: linear-gradient(#d9d4c9, #fffdf8 14%, #fbf8f0 90%, #d8d2c4); color: #3a2f26; font-size: 13px; font-weight: 650; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; padding-bottom: 9px; } .su-piano .w:last-of-type { border-right: 0; }
.su-piano .w small { height: 15px; font-size: 11px; opacity: .55; font-weight: 500; } .su-piano .w.next { background: linear-gradient(#e0bb55, #ffe9a3 20%, #f5cf62 92%, #c79a2e); } .su-piano .w.down { background: linear-gradient(#bdb7aa, #e9e4d8 20%, #e4decf); box-shadow: inset 0 5px 7px #0005; padding-bottom: 6px; }
.su-piano .b { position: absolute; top: 0; height: 61%; width: 3.9%; transform: translateX(-50%); border: 0; border-radius: 0 0 4px 4px; background: linear-gradient(90deg, #000, #3a3a40 22%, #26262b 78%, #000); box-shadow: inset 0 -9px 0 -1px #0d0d10, inset 0 -10px 0 #55555c, 2px 3px 4px #0008; } .su-piano .b.down { background: linear-gradient(90deg, #000, #2a2a2f 22%, #1a1a1e 78%, #000); box-shadow: inset 0 -5px 0 -1px #0d0d10, inset 0 -6px 0 #44444a, 1px 1px 2px #0008; }`; document.head.append(css);
  const hud = SU.ui.el('div'); hud.id = 'su-house'; const veil = SU.ui.el('div'); veil.id = 'su-sleep'; const ringV = SU.ui.el('div'); ringV.id = 'su-scope'; document.body.append(hud, veil, ringV);

  const K = { r: null, got: new Set(), stage: 'idle', n: 0, t: 0, good: 0, left: 6, where: null }, done = new Set(SU.store.get('house.done', []) || []), stars = SU.store.get('house.stars', {}) || {};
  const CO = { stage: 'idle', t: 0, left: 0, top: 'nature' };
  let hold = null, act = null, fireOn = false, fireK = 0, catT = 0, scopeOn = false, scopeI = 0, hudTxt = '', seat = null, crackle = 0;
  const begin = (kind, dur, fn) => { if (act) return false; act = { kind, t: 0, dur, fn }; return true; };
  const P = () => SU.player, M = { x: 0, y: 0, z: 0 };
  const FROM = { placard: ['le garde-manger', '🗄️'], frigo: ['le frigo', '🧊'], fruits: ['la corbeille de fruits', '🍎'], potager: ['le potager, dehors', '🌱'] };

  function start(r) {
    clearDish(); K.r = r; K.got.clear(); K.stage = 'gather'; K.n = 0; K.good = 0; K.left = 6; dough.visible = false;
    SU.toast(`${r.e} ${r.n} : va chercher ce qu'il faut !`, 'good'); pop();
  }
  function clearDish() { K.r = null; K.stage = 'idle'; K.where = null; for (const k of order) ING[k].m.visible = false; dishG.visible = false; dough.visible = crepe.visible = false; if (hold === 'dish') hold = null; }
  function gather(src) {
    const list = K.r.need.filter(k => ING[k].from === src && !K.got.has(k)); if (!list.length) return;
    for (const k of list) { K.got.add(k); const i = K.r.need.indexOf(k); ING[k].m.position.set(X + KI.x - 0.45 + i * 0.37, Y + ingY, Z + KI.z - 0.22); ING[k].m.rotation.y = i * 1.3; ING[k].m.visible = true; }
    pop(); SU.toast(`${list.map(k => ING[k].e).join(' ')} Tu as pris ${list.map(k => ING[k].n).join(' et ')}.`, 'good');
    if (K.got.size === K.r.need.length) { K.stage = 'mix'; K.n = 0; setTimeout(() => SU.toast('Tout est sur le plan de travail. À toi de cuisiner !', 'good'), 1500); }
  }
  function mix() {
    begin('mix', 0.9, () => {
      K.n++; dough.visible = true; doughM.color.set(K.r.bowl); dough.scale.setScalar(0.55 + 0.11 * K.n); const k = K.r.need[K.n - 1]; if (k) ING[k].m.visible = false;
      if (K.n < 4) return; for (const q of K.r.need) ING[q].m.visible = false;
      if (K.r.cook === 'pan') { K.stage = 'pour'; K.n = 0; SU.toast('La pâte est prête. Va à la cuisinière !', 'good'); }
      else if (K.r.cook === 'oven') { K.stage = 'bake'; serve(0.72); SU.toast('C\'est prêt pour le four !', 'good'); dough.visible = false; }
      else { K.good = 3; dough.visible = false; ready(); }
    }); if (act?.kind === 'mix') for (let i = 0; i < 3; i++) K.r.id === 'salade' ? tone(210, 0.15 + i * 0.25, 0.05, 0.2, 'square') : hiss(900, 0.1, 0.12, 0.1 + i * 0.27);
  }
  // the dish on the worktop, as pale (k < 1) or dark (k > 1) as it is cooked
  const tint = (v) => { v < 1 ? dishM.color.setRGB(1.18, 1.2, 1.22) : dishM.color.setRGB(1, 1, 1).lerp(col.setRGB(0.36, 0.28, 0.24), clamp((v - 1) * 0.8, 0, 0.85)); };
  function serve(v) { for (const k in dishes) dishes[k].visible = K.r.id === k; K.r.parts.forEach((m, i) => { m.visible = i < 99; }); K.left = 6; dishG.visible = true; tint(v); K.where = 'top'; place(KI.x + 0.1, F0 + 0.95, KI.z + 0.22); }
  const place = (x, y, z) => { if (dishG.parent !== scene) scene.add(dishG); dishG.position.set(X + x, Y + y, Z + z); dishG.rotation.set(0, 0, 0); dishG.scale.setScalar(1); };
  const STARS = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
  function ready() { K.stage = 'ready'; if (K.r.cook !== 'oven') serve(1); hold = 'dish'; K.where = 'hands'; ding(); const b = Math.max(stars[K.r.id] ?? 0, K.good); stars[K.r.id] = b; SU.store.set('house.stars', stars); SU.toast(`${K.r.e} ${STARS(K.good)} ${K.good > 2 ? 'Parfait !' : K.good > 1 ? 'Un peu trop doré, mais bon !' : 'Un peu brûlé… mais ça se mange !'} ${K.r.horse ? 'Va les donner à ton cheval.' : 'Pose le plat sur la table.'}`, 'good'); }
  function bake() { K.stage = 'baking'; K.t = 0; K.rang = false; place(4.9, F0 + 0.3, -5.95); dishG.visible = false; K.where = 'oven'; tone(180, 0, 0.18, 0.2, 'triangle'); hiss(500, 0.1, 0.2); }
  const BT = [8, 15, 23];                                       // seconds: cooked, too brown, burnt
  function unbake() { K.good = K.t < BT[1] ? 3 : K.t < BT[2] ? 2 : 1; dishG.visible = true; tint(K.good > 2 ? 1 : K.good > 1 ? 1.35 : 2); tone(180, 0, 0.18, 0.2, 'triangle'); ready(); }
  const PT = [2.6, 5.2];
  function pour() { K.stage = 'pan'; K.t = 0; crepe.visible = true; crepe.position.y = 0.016; crepe.rotation.set(0, 0, 0); crepeM.color.set(0xf3e2b4); crepe.scale.setScalar(0.2); hiss(3200, 0.14, 1.2); }
  function flip() { K.good += K.t < PT[1] ? 1 : 0; K.late = K.t >= PT[1]; K.stage = 'flip'; K.t = 0; begin('flip', 0.7, null); hiss(900, 0.12, 0.15); }

  // ------------------------------------------------------------------ hot chocolate, step by step
  function coco1() { CO.stage = 'milk'; CO.t = 0; milk.visible = true; milkM.color.set(0xfaf6ee); hiss(700, 0.12, 0.7, 0, 'lowpass'); pop(); }
  function coco2() { if (begin('stir', 1.5, () => { CO.stage = 'choco'; milkM.color.set(0x6b3a1e); SU.toast('Ça sent bon le chocolat ! Qu\'est-ce que tu mets dessus ?', 'good'); })) for (let i = 0; i < 4; i++) hiss(800, 0.08, 0.12, 0.2 + i * 0.3); }
  function coco3() {
    const T1 = [['creme', '🍦', 'De la chantilly'], ['marsh', '🍡', 'Des guimauves'], ['cannelle', '🌿', 'De la cannelle'], ['nature', '☕', 'Rien du tout']];
    SU.ui.menu('☕ Ton chocolat chaud', T1.map(([k, icon, label]) => ({ icon, label, action: () => { CO.top = k; CO.stage = 'mug'; CO.left = 5; milk.visible = false; hold = 'mug'; for (const q in TOPS) TOPS[q].visible = q === k; level(); pop(); SU.toast('☕ Attention, c\'est chaud ! Va t\'asseoir près du feu pour le boire.', 'good'); } })));
  }
  const level = () => { coco.position.y = 0.022 + 0.014 * CO.left; coco.visible = CO.left > 0; if (CO.left < 3) for (const q in TOPS) TOPS[q].visible = false; };
  function sip() {
    begin('sip', 1.7, () => { CO.left--; level(); if (CO.left > 0) return; hold = null; CO.stage = 'idle'; yum(); SU.toast(CO.top === 'creme' ? '☕ Tout bu ! Tu as une moustache de chantilly !' : '☕ Tout bu ! Ça réchauffe !', 'good'); if (!done.has('chocolat')) { done.add('chocolat'); SU.store.set('house.done', [...done]); } });
    hiss(2400, 0.05, 0.35, 0.65);
  }

  // ------------------------------------------------------------------ places to sit and lie down. y: how high the seat is, yaw: the way you
  // face, out: where you stand when you get up, cam: where you are seen from (degrees round from your front, how far, how high)
  const LIV = [-9.7, -1.8, -6.1, 6.1], KIT = [0, 9.7, -6.1, 6.1];
  const SEATS = [
    ...[-0.95, 0, 0.95].flatMap(x => [1, -1].map(s => ({ id: 'table', f: 0, x: TB.x + x, z: TB.z + s * 0.76, y: 0.5, yaw: s > 0 ? PI : 0, out: [TB.x + x, TB.z + s * 1.36], cam: [s > 0 ? 32 : -32, 2.6, 1.0], room: KIT, label: 'S\'asseoir à table', icon: '🪑', r: 1.0, lean: 0, at: [TB.x + x, TB.z + s * 1.3] }))),
    { id: 'sofa', f: 0, x: -5.15, z: 0.35, y: 0.5, yaw: -PI / 2, out: [-5.95, 0.85], cam: [40, 2.7, 0.9], room: LIV, label: 'S\'asseoir sur le canapé', icon: '🛋️', r: 1.1, lean: 0.24, at: [-5.95, 0.6] },
    { id: 'fauteuil', f: 0, x: -6.98, z: -2.2, y: 0.5, yaw: -0.55, out: [-7.35, -1.45], cam: [48, 2.6, 0.9], room: LIV, label: 'S\'asseoir près du feu', icon: '🔥', r: 1.1, lean: 0.24, at: [-7.3, -1.5] },
    { id: 'fauteuil', f: 0, x: -6.98, z: 2.2, y: 0.5, yaw: PI + 0.55, out: [-7.35, 1.5], cam: [-48, 2.6, 0.9], room: LIV, label: 'S\'asseoir près du feu', icon: '🔥', r: 1.0, lean: 0.24, at: [-7.3, 1.6] },
    { id: 'piano', f: 0, x: PN.x, z: -4.9, y: 0.54, yaw: PI, out: [PN.x, -4.4], cam: [140, 2.6, 0.85], room: LIV, label: 'Jouer du piano', icon: '🎹', r: 1.1, lean: -0.1, at: [PN.x, -4.4], hands: 'keys', go: piano },
    { id: 'tente', f: 1, x: TN.x, z: TN.z + 0.02, y: 0.17, yaw: 0.35, out: [TN.x + 0.35, TN.z + 1.15], cam: [12, 2.6, 0.6], room: [2.6, 9.6, -6.1, 6.1], label: 'Lire une histoire', icon: '📖', r: 1.1, lean: 0.12, at: [TN.x + 0.3, TN.z + 1.1], floor: true, hands: 'book', go: story },
    { id: 'bascule', f: 1, x: RK.x, z: RK.z - 0.05, y: 0.86, yaw: 0.5, out: [RK.x + 0.75, RK.z - 0.4], cam: [55, 2.9, 0.7], room: [-9.6, -1.8, -6.1, 6.1], label: 'Monter sur le cheval à bascule', icon: '🎠', r: 1.15, lean: -0.1, at: [RK.x, RK.z], hands: 'reins', astride: true },
    { id: 'banc', f: 0, x: -3.3, z: 6.95, y: 0.5, yaw: 0, out: [-3.3, 7.6], cam: [38, 3.2, 0.9], room: [-12, 12, 6.8, 14], label: 'S\'asseoir sur le banc', icon: '🪑', r: 1.1, lean: 0.1, at: [-3.3, 7.5] },
    { id: 'hamac', f: 1, x: HM.x, z: HM.z, y: 0.52, lie: [-1, 0], out: [HM.x, HM.z - 0.8], cam: [0, 2.9, 1.5], room: [-9.9, 9.9, 6.7, 14], label: 'S\'allonger dans le hamac', icon: '🏝️', r: 1.2, at: [HM.x, HM.z], sway: true },
    ...[[-8.5, -3.9, -1, 0x3f86b0, 1.0, 'lit'], [-8.5, 0.6, -1, 0xe0a83c, 1.0, 'lit'], [8.5, -0.38, 1, 0xc9667a, 0.95, 'lit']].map(([x, z, s, hex, w, id]) => ({ id, f: 1, x, z, y: 0.55, lie: [s, 0], out: [x - s * 1.45, z], cam: [0, 3.0, 1.45], room: s < 0 ? [-9.6, -1.8, -6.1, 6.1] : [2.6, 9.6, -6.1, 6.1], label: 'Dormir jusqu\'au matin', icon: '🛏️', r: 1.35, at: [x - s * 0.9, z], cover: cover(x, z, s, hex, w), go: sleep })),
  ];
  const q1 = new THREE.Quaternion(), m1 = new THREE.Matrix4(), v1 = new V3(), v2 = new V3(), v3 = new V3();
  const floorOf = (s) => s.f ? F1 : F0;
  function sit(s) {
    const p = P(); if (p.mode !== 'free' || seat) return;
    seat = s; s.t = 0; s.turn = SU.camTurn; s.tilt = SU.camTilt; p.speed = 0; p.x = X + s.x; p.z = Z + s.z; p.y = Y + floorOf(s); p.yaw = s.lie ? Math.atan2(-s.lie[0], 0) : s.yaw; if (s.cover) s.cover.visible = true;
    SU.footSeat = { pose: (q, T, dt) => poseSeat(q, T, dt), place: (q) => placeSeat(q), leave: (q) => rise(q), ready: false }; SU.camShape = seatCam; SU.camShape.busy = true;
    if (s.go) s.go(s); else SU.toast('Avance ou recule pour te lever', 'info');
  }
  function rise(p = P()) { if (!seat) return; const s = seat; seat = null; SU.footSeat = null; if (SU.camShape === seatCam) SU.camShape = null; if (s.cover) s.cover.visible = false; if (p.mode === 'free') { p.x = X + s.out[0]; p.z = Z + s.out[1]; p.y = Y + floorOf(s); p.group.quaternion.identity(); SU.actions.placeFree(p); } if (scopeOn) scopeOff(); }
  function poseSeat(p, T, dt) {
    const s = seat; s.t += dt; if (s.lie) { T.p.y = 0.927; T.head[0] = -0.05; for (const k of ['L', 'R']) { const sx = k === 'L' ? 1 : -1; T['h' + k].set(sx * 0.12, 1.02, 0.17); T['e' + k].set(sx, -0.3, -0.2); T['f' + k].set(sx * 0.09, 0.09, 0); T['t' + k][0] = 0.35; } hands(p, T, dt); return; }
    if (s.stand) { hands(p, T, dt); return; }
    const h = (s.y + 0.1) / p.size, L1 = s.lean; T.p.set(0, h, 0); T.pelvis[0] = -L1 * 0.6; T.torso[0] = -L1; T.chest[0] = -L1 * 0.9 + 0.01 * Math.sin(p.clock * 1.5); T.head[0] = -L1 * 0.2 + 0.04; for (const a of [T.pelvis, T.torso, T.chest]) a[1] = a[2] = 0;
    for (const k of ['L', 'R']) {
      const sx = k === 'L' ? 1 : -1, back = -Math.sin(L1) * 0.4;
      if (s.astride) { T['f' + k].set(sx * 0.25, h - 0.56, 0.06); T['k' + k].set(sx * 0.8, 0.1, 1); } else if (s.floor) { T['f' + k].set(-sx * 0.1, 0.13, 0.42); T['k' + k].set(sx * 1.2, 0.5, 0.5); } else { const reach = Math.min(0.5, 0.43); T['f' + k].set(sx * 0.11, Math.max(0.09, h - 0.48), reach); T['k' + k].set(sx * 0.1, 0.6, 1); } T['t' + k][0] = 0; T['t' + k][1] = 0.12;
      T['h' + k].set(sx * 0.13, h + 0.1, 0.3 + back * 0.3); T['e' + k].set(sx * 0.6, -1, -0.4); T.grip[sx > 0 ? 0 : 1] = 0.25;
      if (s.hands === 'keys') { const b = s.press > 0 && (s.side > 0) === (sx > 0) ? 1 : 0; T['h' + k].set(sx * 0.16 + (b ? s.at2 * 0.1 : 0), (0.84 - 0.02 * b) / p.size, 0.5); } else if (s.hands === 'reins') { T['h' + k].set(sx * 0.15, (0.99) / p.size, 0.44); T.grip[sx > 0 ? 0 : 1] = 1; } else if (s.hands === 'book') { T['h' + k].set(sx * 0.14, h + 0.3, 0.34); T.head[0] = 0.3; if (tome.parent !== p.group) p.group.add(tome); tome.scale.setScalar(1 / p.size); tome.position.set(0, h + 0.31, 0.37); tome.rotation.set(0.75, 0, 0); tome.visible = true; }
    }
    if (s.press > 0) s.press -= dt;
    hands(p, T, dt);
  }
  function placeSeat(p) {
    const s = seat; if (!s) return; const g = p.group; g.scale.setScalar(p.size);
    if (s.lie) {                                             // on your back, your head towards s.lie
      v1.set(s.lie[0], 0, 0); v3.set(0, 1, 0); v2.crossVectors(v1, v3); q1.setFromRotationMatrix(m1.makeBasis(v2, v1, v3)); g.quaternion.copy(q1); const w = s.sway ? 0.05 * Math.sin(s.t * 1.1) : 0; g.position.set(X + s.x - s.lie[0] * 0.87 * p.size, Y + floorOf(s) + s.y + 0.11, Z + s.z + w); return;
    }
    g.position.set(p.x, p.y, p.z); g.rotation.set(0, p.yaw, 0);
    if (s.astride) { const a = 0.16 * Math.sin(s.t * 3.1) * Math.min(1, s.t); rocker.rotation.set(a, 0.5, 0, 'YXZ'); g.rotation.set(a, p.yaw, 0, 'YXZ'); g.position.y = p.y; g.position.x += Math.sin(p.yaw) * 0.0; }
  }
  function seatCam(F, tgt, want) {
    const s = seat; if (!s) return; const a = (s.lie ? 0 : s.yaw) + s.cam[0] * PI / 180 + (SU.camTurn - s.turn), tl = SU.camTilt - s.tilt, y = Y + floorOf(s), R1 = s.cam[1];
    tgt.set(X + s.x + (s.lie ? s.lie[0] * 0.25 : 0), y + s.y + (s.lie ? 0.2 : 0.42), Z + s.z); const e = clamp(Math.atan2(s.cam[2] - 0.25, R1) + tl, -0.1, 1.2);
    want.set(clamp(tgt.x + Math.sin(a) * Math.cos(e) * R1, X + s.room[0], X + s.room[1]), clamp(tgt.y + Math.sin(e) * R1, y + 0.3, s.room[2] > 6 && s.f ? y + 4 : y + (s.f ? H1 : H0 - 0.3) - 0.2), clamp(tgt.z + Math.cos(a) * Math.cos(e) * R1, Z + s.room[2], Z + s.room[3]));
  }
  // what your hands do with a mug, a dish, a spoon or a fork; worked out on foot and sitting
  const mouth = (T, o) => o.set(T.p.x * 0 + 0.0, T.p.y + 0.215 + 0.345 * Math.cos(T.torso[0]), 0.13 + T.p.z + 0.45 * Math.sin(T.torso[0]));
  function hands(p, T, dt) {
    const u = act ? clamp(act.t / act.dur, 0, 1) : 0, up = Math.sin(PI * clamp(u, 0, 1)) ** 0.6, held = hold === 'mug' || hold === 'dish' && !seat;
    if (act?.kind === 'mix' || act?.kind === 'stir') { const a = act.t * 12; T.hR.set(-0.1 + Math.cos(a) * 0.06, (act.kind === 'mix' ? 1.2 : 1.15) / p.size, 0.42 + Math.sin(a) * 0.05); T.eR.set(-1, -0.6, -0.4); T.hL.set(0.15, 1.06 / p.size, 0.38); T.head[0] = 0.28; T.grip[1] = 1; }
    if (act?.kind === 'flip') { T.hR.set(-0.1, (1.05 + 0.16 * Math.sin(PI * u)) / p.size, 0.42); T.grip[1] = 1; }
    if (act?.kind === 'pet') { T.p.y -= 0.42 * up; T.torso[0] = 0.75 * up; T.chest[0] = 0.8 * up; T.p.z -= 0.12 * up; T.hR.lerp(v1.set(-0.05 + 0.08 * Math.sin(act.t * 5), 0.38, 0.55), up); T.head[0] = 0.5 * up; }
    if (act?.kind === 'eat') { mouth(T, v1); T.hR.lerp(v1.add(v2.set(-0.03, -0.03, 0.05)), up); T.eR.set(-0.9, -0.7, -0.1); T.grip[1] = 0.9; if (fork.parent !== p.group) p.group.add(fork); fork.scale.setScalar(1 / p.size); fork.position.copy(T.hR).add(v2.set(0.035, 0.005, lerp(0.05, -0.02, up))); fork.rotation.set(0.25, 0.5 * up + (1 - up) * 2.6, 0); fork.visible = true; bite.visible = u < 0.55 && u > 0.05; bite.material.color.set(K.r.bite); }
    if (hold === 'dish' && !seat) { for (const [k, sx] of [['hL', 1], ['hR', -1]]) { T[k].set(sx * 0.15, 1.08 + (T.p.y - 0.947), 0.36); T['e' + k[1]].set(sx * 0.6, -1, -0.3); } T.grip[0] = T.grip[1] = 0.5; if (dishG.parent !== p.group) p.group.add(dishG); dishG.scale.setScalar(1 / p.size); dishG.position.set(0, 1.1 + (T.p.y - 0.947), 0.42); dishG.rotation.set(0, 0, 0); dishG.visible = true; }
    if (hold === 'mug') {
      const k = act?.kind === 'sip' ? up : 0; if (!seat?.lie) { v3.set(-0.14, T.p.y + 0.19, 0.31); mouth(T, v1); v1.add(v2.set(-0.035, -0.055, 0.075)); T.hR.copy(v3).lerp(v1, k); T.eR.set(-0.9, -0.9, -0.2); T.grip[1] = 0.85; }
      if (mugG.parent !== p.group) p.group.add(mugG); mugG.scale.setScalar(1 / p.size); mugG.position.copy(T.hR).add(v2.set(0.045, -0.05, 0.03)); mugG.rotation.set(-0.75 * k, 1.4, 0, 'XYZ'); mugG.visible = true;
    }
  }
  SU.footPose = (p, T, dt) => hands(p, T, dt);

  // ------------------------------------------------------------------ sleeping, reading, playing, looking far away
  function sleep(s) { SU.toast('🌙 Bonne nuit…', 'info'); [523, 440, 349].forEach((f, i) => tone(f, i * 0.5, 0.9, 0.08)); setTimeout(() => { if (seat === s) veil.style.opacity = 1; }, 1700); setTimeout(() => { if (seat === s) SU.env.setTime(0, true); }, 3100); setTimeout(() => { veil.style.opacity = 0; if (seat !== s) return; [784, 988, 1175].forEach((f, i) => tone(f, i * 0.14, 0.3, 0.08)); SU.toast('🐓 Cocorico ! C\'est le matin. Tu as bien dormi !', 'good'); done.add('dormir'); SU.store.set('house.done', [...done]); }, 4300); }
  const STORIES = [
    ['🌋 Le volcan qui avait froid', ['Au milieu de l\'île, il y avait un petit volcan qui avait toujours froid aux pieds.', '« C\'est à cause de la mer », disait-il. « Elle me chatouille avec ses vagues glacées ! »', 'Un soir, Zigzag le zèbre lui apporta une couverture tricotée, toute rayée noir et blanc.', 'Le volcan fut si content qu\'il fit un grand rond de fumée en forme de cœur.', 'Depuis ce jour, quand tu vois sa fumée monter, c\'est qu\'il dit merci.']],
    ['⭐ La jument qui comptait les étoiles', ['Toutes les nuits, une jument grise montait sur la plage pour compter les étoiles.', 'Une, deux, trois… mais elle s\'endormait toujours avant d\'arriver à cent.', 'Un petit crabe lui dit : « Compte celles qui sont dans l\'eau, elles sont plus près ! »', 'Elle posa un sabot dans la mer, et toutes les étoiles se mirent à danser.', 'Alors la jument arrêta de compter. Elle dansa avec elles jusqu\'au matin.']],
    ['🐈 Bao et la tempête', ['Ce soir-là, le vent soufflait si fort que les palmiers se couchaient presque.', 'Dans l\'abri, le poulain tremblait. Il n\'aimait pas le tonnerre.', 'Bao le chaton traversa toute la cour sous la pluie, et se blottit contre lui.', '« Écoute mon ronron », dit Bao. « Il est plus fort que l\'orage. »', 'Et c\'était vrai. Au matin, ils dormaient encore, au soleil.']]];
  function story() {
    SU.ui.menu('📖 Quelle histoire veux-tu lire ?', STORIES.map(([t, pages]) => ({ label: t, action: () => { let i = 0; const Q = SU.ui.panel({ title: t, pause: false, onClose: () => { if ('speechSynthesis' in window) speechSynthesis.cancel(); } }), show = () => { Q.body.innerHTML = `<p style="font-size:20px;line-height:1.55;margin:6px 0 18px;min-height:96px">${pages[i]}</p><small style="opacity:.6">Page ${i + 1} sur ${pages.length}</small>`; const b = SU.ui.el('button', 'su-btn primary', i < pages.length - 1 ? 'Tourner la page' : 'Fin'); b.style.marginTop = '12px'; b.onclick = () => { if (++i < pages.length) show(); else { Q.close(); if (!done.has('histoire')) { done.add('histoire'); SU.store.set('house.done', [...done]); } SU.toast('📖 Quelle belle histoire ! Il y en a d\'autres.', 'good'); } }; Q.body.append(b); SU.ui.say(pages[i].replace(/[«»]/g, '')); }; Q.onKey = (k) => { if (k === ' ' || k === 'Enter' || k === 'ArrowRight') { Q.body.querySelector('button').click(); return true; } return false; }; show(); } })));
  }
  // two octaves, as on a real piano: 15 white keys (the first 8 also on the number keys) and 10 black ones between them
  const NOTES = ['Do', 'Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si'], STEP = [0, 2, 4, 5, 7, 9, 11], SHIFT = [-0.1, 0.1, 0, -0.14, 0, 0.14], TUNE = [0, 0, 0, 1, 2, 1, 0, 2, 1, 1, 0];
  function piano(s) {
    let k = 0; const Q = SU.ui.panel({ title: '🎹 Le piano', pause: false }), txt = SU.ui.el('p'), row = SU.ui.el('div', 'su-piano'), bed = SU.ui.el('div', 'bed'), keys = []; txt.style.cssText = 'margin:0;text-align:center'; row.append(bed); Q.body.append(txt, row);
    const say = () => { txt.innerHTML = k < 0 ? 'Joue ce que tu veux !' : '<b>Au clair de la lune</b> : appuie sur la touche dorée, ou joue ce que tu veux (touches 1 à 8).'; keys.forEach((b, i) => b.classList.toggle('next', k >= 0 && TUNE[k] === i)); };
    // i: the white key (or the one just left of a black key)
    const hit = (i, black, b = keys[i]) => { note(261.63 * 2 ** ((STEP[i % 7] + 12 * Math.floor(i / 7) + (black ? 1 : 0)) / 12)); b.classList.add('down'); clearTimeout(b.up); b.up = setTimeout(() => b.classList.remove('down'), 170); if (s) { const u = i + (black ? 0.5 : 0); s.press = 0.2; s.side = u < 7.5 ? 1 : -1; s.at2 = ((u < 7.5 ? 3.75 : 11.25) - u) / 3.75; } if (!black && k >= 0 && TUNE[k] === i) { k++; if (k === TUNE.length) { k = -1; setTimeout(yum, 500); SU.toast('🎵 Bravo, quel concert !', 'good'); if (!done.has('piano')) { done.add('piano'); SU.store.set('house.done', [...done]); } } } say(); };
    const key = (cls, html, i, black) => { const b = SU.ui.el('button', cls, html); b.addEventListener('pointerdown', (e) => { e.preventDefault(); hit(i, black, b); }); bed.append(b); return b; };
    for (let i = 0; i < 15; i++) keys.push(key('w', `${NOTES[i % 7]}<small>${i < 8 ? i + 1 : ''}</small>`, i, false));
    for (let i = 0; i < 14; i++) if (i % 7 !== 2 && i % 7 !== 6) { const b = key('b', '', i, true); b.title = NOTES[i % 7] + ' dièse'; b.setAttribute('aria-label', b.title); b.style.left = (i + 1 + SHIFT[i % 7]) / 15 * 100 + '%'; }
    Q.onKey = (c, e) => { const i = +c - 1; if (i >= 0 && i < 8) { if (!e?.repeat) hit(i, false); return true; } return false; }; say();
  }
  const isle = W.ISLE, LH = SU.features.island.lighthouse, VOL = SC?.volcano;
  const VIEWS = [VOL && { n: '🌋 Le volcan', x: VOL.x, y: VOL.top - 6, z: VOL.z, fov: 15 }, { n: '🏰 Le château de la baie', x: W.CASTLE.x, y: W.CASTLE.y + 14, z: W.CASTLE.z, fov: 20 }, LH && { n: '🗼 Le phare', x: LH.x, y: LH.y + 9, z: LH.z, fov: 11 }, { n: '🐴 Ton club, de l\'autre côté de la mer', x: W.STABLE.x, y: W.groundH(W.STABLE.x, W.STABLE.z) + 5, z: W.STABLE.z, fov: 8 }].filter(Boolean);
  let fov0 = 0;
  function look(i) { const c = SU.camera, v = VIEWS[i]; scopeI = i; if (!scopeOn) fov0 = c.fov; scopeOn = true; c.fov = v.fov; c.updateProjectionMatrix(); ringV.style.display = 'block'; const dx = v.x - X - TS.x, dz = v.z - Z - TS.z, d = Math.hypot(dx, dz), y = Y + F1 + 1.45; scope.rotation.set(-Math.atan2(v.y - y, d), Math.atan2(dx, dz), 0, 'YXZ');
    SU.camOverride = (dt, time) => { c.position.set(X + TS.x + dx / d * 1.6, y, Z + TS.z + dz / d * 1.6); c.lookAt(v.x + Math.sin(time * 0.5) * d * 0.004, v.y + Math.sin(time * 0.7) * d * 0.003, v.z); c.updateMatrixWorld(); }; SU.toast(v.n, 'info'); tone(300, 0, 0.06, 0.1, 'square'); }
  function scopeOff() { scopeOn = false; SU.camOverride = null; SU.camera.fov = fov0; SU.camera.updateProjectionMatrix(); ringV.style.display = 'none'; }
  const SCOPE = { id: 'longue-vue', f: 1, x: TS.x, z: TS.z - 0.62, yaw: 0.2, y: 0, out: [TS.x, TS.z - 0.75], cam: [150, 2.5, 1.6], room: [-9.9, 9.9, 6.7, 14], stand: true, go: () => look(0) };

  // ------------------------------------------------------------------ what there is to do
  const spot = (x, z) => ({ x: X + x, z: Z + z }), on = (f) => { SU.personPos(M); return Math.abs(M.y - Y - (f ? F1 : F0)) < 0.9; }, free = () => !seat && !act, empty = () => free() && !hold;
  const add = (id, icon, label, x, z, r, when, action, o = {}) => SU.interact.add({ id: 'house-' + id, icon, label, pos: spot(x, z), radius: r, modes: ['free'], when, action, ...o });
  // at the door
  add('off', '🏠', 'Descendre et entrer dans la maison', 1, VZ + 1, 4.5, () => !SU.st.fly && !SU.st.jump && M.y - Y < 2, () => SU.actions.actionE(), { modes: ['ride'] });
  add('leave', '🏠', () => `Laisser ${SU.horse.name} ici et entrer`, 1, VZ + 1, 5, () => true, () => { SU.actions.letGo(); SU.toast(`${SU.horse.name} t'attend dehors. La porte est ouverte !`, 'good'); }, { modes: ['lead'] });
  // the book: recipes and everything there is to do
  function book() {
    const sub = (r) => `${stars[r.id] ? STARS(stars[r.id]) + ' · ' : ''}${r.need.map(k => ING[k].e).join(' ')}`, L2 = [['chocolat', 'boire un chocolat chaud'], ['piano', 'jouer un air de piano'], ['histoire', 'lire une histoire sous la tente'], ['dormir', 'dormir jusqu\'au matin'], ['cheval', 'offrir des biscuits à ton cheval']];
    SU.ui.menu('📖 Le livre de recettes', [...RECIPES.map(r => ({ icon: r.e, label: r.n, sub: sub(r), action: () => start(r) })), ...(K.r ? [{ icon: '🧽', label: 'Tout ranger', sub: 'Arrêter cette recette', action: clearDish }] : [])], { intro: `<p style="margin:0 0 10px">Que veux-tu cuisiner ?</p><p style="margin:0 0 12px;font-size:13px;opacity:.8">À faire aussi dans la maison : ${L2.map(([k, t]) => `${done.has(k) ? '✅ ' : ''}${t}`).join(', ')}.</p>` });
  }
  const mixing = () => K.stage === 'mix' && empty();
  add('book', '📖', 'Ouvrir le livre de recettes', KI.x, KI.z + 0.1, 1.9, () => empty() && on(0) && ['idle', 'gather', 'done'].includes(K.stage), book);
  add('mix', '🥣', () => `${K.r.mix} (${K.n + 1} sur 4)`, KI.x, KI.z, 1.9, () => mixing() && on(0), mix);
  const SRC = { placard: [0.55, -4.7, 1.25], frigo: [8.9, -5.1, 1.35], fruits: [SB.x, 5.3, 1.5], potager: [GD.x, GD.z - 1.5, 3.6] };
  for (const k in SRC) add(k, FROM[k][1], () => `Prendre ${K.r.need.filter(q => ING[q].from === k && !K.got.has(q)).map(q => ING[q].n).join(' et ')}`, ...SRC[k], () => K.stage === 'gather' && empty() && K.r.need.some(q => ING[q].from === k && !K.got.has(q)), () => gather(k));
  add('bake', '🔥', 'Mettre au four', 4.9, -5.1, 1.5, () => K.stage === 'bake' && empty() && on(0), bake);
  add('unbake', '🧤', 'Sortir le plat du four', 4.9, -5.1, 1.5, () => K.stage === 'baking' && K.t >= BT[0] && empty() && on(0), unbake);
  add('pour', '🥞', () => `Verser la pâte (crêpe ${K.n + 1} sur 3)`, 4.8, -5.1, 1.5, () => K.stage === 'pour' && empty() && on(0), pour);
  add('flip', '🍳', 'Retourner la crêpe !', 4.8, -5.1, 1.5, () => K.stage === 'pan' && K.t > PT[0] && empty() && on(0), flip);
  // at the table
  const tableSeat = () => { let b = null, d = 9; for (const s of SEATS) if (s.id === 'table') { const q = Math.hypot(P().x - X - s.at[0], P().z - Z - s.at[1]); if (q < d) { d = q; b = s; } } return b; };
  add('serve', '🍽️', 'Poser le plat et s\'asseoir', TB.x, TB.z, 2.6, () => hold === 'dish' && !K.r?.horse && free() && on(0), () => { const s = tableSeat(); hold = null; K.where = 'table'; K.stage = 'eat'; sit(s); place(s.x, F0 + TB.h + 0.01, TB.z + Math.sign(s.z - TB.z) * 0.3); SU.toast('Bon appétit !', 'good'); });
  add('eat', '🍴', () => `Manger (${6 - K.left + 1} sur 6)`, TB.x, TB.z, 2.2, () => K.stage === 'eat' && seat?.id === 'table' && !act && !hold && Math.hypot(seat.x - (dishG.position.x - X), seat.z - (dishG.position.z - Z)) < 0.9, () => begin('eat', 1.15, () => {
    K.r.parts[6 - K.left].visible = false; K.left--; A.munch?.(0.4); if (K.left === 5) SU.toast(K.r.eat, 'good'); if (K.left > 0) return;
    yum(); K.stage = 'done'; SU.toast(`${K.r.e} Miam ! C'était délicieux !`, 'good'); if (!done.has(K.r.id)) { done.add(K.r.id); SU.store.set('house.done', [...done]); if (RECIPES.every(r => r.horse || done.has(r.id))) setTimeout(() => SU.toast('👩‍🍳 Tu sais faire toutes les recettes du livre !', 'good'), 2500); }
  }), { priority: 1 });
  // biscuits for a horse: wherever one is, in reach of its head
  let pal = null; SU.interact.add({ id: 'house-treat', icon: '🥕', label: () => `Donner un biscuit à ${pal.name}`, modes: ['free', 'lead'], radius: 2.6, pos: () => { if (hold !== 'dish' || !K.r?.horse) return null; SU.personPos(M); pal = null; let d = 2.6, o = null; for (const h of SU.horses) { const x = h.s.x + Math.sin(h.s.yaw) * 1.1 * h.B.S, z = h.s.z + Math.cos(h.s.yaw) * 1.1 * h.B.S, q = Math.hypot(x - M.x, z - M.z); if (q < d && Math.abs(h.s.rootY - M.y) < 2) { d = q; pal = h; o = { x, z }; } } return o; }, when: () => !act && !!pal, priority: 2, action: () => { const h = pal; K.r.parts[6 - K.left].visible = false; K.left--; A.munch?.(0.6); SU.features.care?.fx?.burst?.(h); SU.toast(`🥕 ${h.name} adore tes biscuits !`, 'good'); if (!done.has('cheval')) { done.add('cheval'); SU.store.set('house.done', [...done]); } if (K.left <= 0) { clearDish(); yum(); } } });
  // hot chocolate
  const coc = (st, f = () => true) => () => CO.stage === st && empty() && on(0) && f();
  add('coco1', '🥛', 'Chauffer du lait pour un chocolat', 9.1, CC.z, 1.6, coc('idle'), coco1); add('coco2', '🍫', 'Ajouter le chocolat et mélanger', 9.1, CC.z, 1.6, coc('hot'), coco2); add('coco3', '☕', 'Remplir ta tasse', 9.1, CC.z, 1.6, coc('choco'), coco3);
  const nearSeat = () => { for (const s of SEATS) if (on(s.f) && Math.hypot(M.x - X - s.at[0], M.z - Z - s.at[1]) < s.r) return true; return false; };
  SU.interact.add({ id: 'house-sip', icon: '☕', label: () => `Boire ton chocolat (${5 - CO.left + 1} sur 5)`, modes: ['free'], radius: 9, pos: () => hold === 'mug' ? { x: P().x, z: P().z } : null, when: () => !act && !(seat?.lie) && (!!seat || !nearSeat()), action: sip, priority: 1 });
  // sitting, sleeping, playing
  for (const s of SEATS) add(s.id, s.icon, s.label, ...s.at, s.r, () => free() && hold !== 'dish' && !(hold === 'mug' && s.hands) && on(s.f) && (s.id !== 'table' || tableSeat() === s), () => sit(s));
  add('again', '🎹', 'Rejouer du piano', PN.x, -4.9, 1.5, () => seat?.id === 'piano' && !hold, () => piano(seat), {}); add('again2', '📖', 'Lire une autre histoire', TN.x, TN.z, 1.5, () => seat?.id === 'tente', story);
  add('scope', '🔭', 'Regarder dans la longue-vue', TS.x, TS.z - 0.6, 1.3, () => empty() && on(1), () => sit(SCOPE)); add('scope2', '🔭', () => `Regarder : ${VIEWS[(scopeI + 1) % VIEWS.length].n}`, TS.x, TS.z, 2, () => scopeOn, () => look((scopeI + 1) % VIEWS.length));
  add('fire', '🔥', () => fireOn ? 'Éteindre le feu' : 'Allumer le feu', FP.x + 0.9, 0, 1.05, () => free() && hold !== 'dish' && on(0), () => { fireOn = !fireOn; fireOn ? (hiss(2600, 0.14, 0.5), setTimeout(() => SU.toast('🔥 Un bon feu ! Il fait tout de suite plus chaud.', 'good'), 500)) : hiss(1800, 0.14, 0.9); });
  add('cat', '🐈', 'Caresser Bao', -8.15, 1.05, 0.95, () => empty() && on(0), () => { const p = P(); p.yaw = Math.atan2(X - 8.15 - p.x, Z + 1.05 - p.z); begin('pet', 2, null); catT = 3; purr(); setTimeout(() => SU.toast('🐈 Ronron… Bao est content.', 'good'), 700); });

  // ------------------------------------------------------------------ every frame, near the house
  const html = () => {
    if (hold === 'mug' || !K.r || K.stage === 'done') return CO.stage === 'milk' ? `<b>☕ Le lait chauffe…</b><div class="bar"><u style="left:0;width:${(CO.t / 4 * 100).toFixed(0)}%"></u></div>` : '';
    const r = K.r, t = `<b>${r.e} ${r.n}</b><br>`, step = (s) => t + s;
    if (K.stage === 'gather') return t + r.need.map(k => `<i class="${K.got.has(k) ? '' : 'no'}">${K.got.has(k) ? '✅' : '⬜'} ${ING[k].e} ${ING[k].n}</i>`).join('') + `<br><small>Cherche dans ${[...new Set(r.need.filter(k => !K.got.has(k)).map(k => FROM[ING[k].from][0]))].join(', ')}</small>`;
    if (K.stage === 'mix') return step(`${r.mix}, au plan de travail bleu`); if (K.stage === 'bake') return step('Mets le plat au four, dans la cuisinière rouge'); if (K.stage === 'pour') return step('Verse la pâte dans la poêle');
    const bar = (v, a, b, max, s) => step(`${s}<div class="bar"><u style="left:${a / max * 100}%;width:${(b - a) / max * 100}%"></u><s style="left:${Math.min(99, v / max * 100).toFixed(1)}%"></s></div>`);
    if (K.stage === 'baking') return bar(K.t, BT[0], BT[1], 26, K.t < BT[0] ? 'Ça cuit… attends la zone verte' : K.t < BT[1] ? 'C\'est cuit ! Sors-le vite !' : 'Attention, ça brûle !'); if (K.stage === 'pan') return bar(K.t, PT[0], PT[1], 7.5, K.t < PT[0] ? 'La crêpe cuit…' : K.t < PT[1] ? 'Maintenant, retourne-la !' : 'Vite, ça brunit !'); if (K.stage === 'flip') return step('Hop !');
    if (K.stage === 'ready') return step(r.horse ? 'Porte-les à un cheval et donne-les-lui' : 'Porte le plat jusqu\'à la table'); return K.stage === 'eat' ? '' : '';
  };
  const showHud = () => { const h = P() && SU.modal === 0 && !scopeOn ? html() : ''; if (h === hudTxt) return; hudTxt = h; hud.innerHTML = h; hud.classList.toggle('on', !!h); };
  let seen = SU.store.get('house.seen', false), t0 = 0;
  function update(dt, time) {
    const p = P(); SU.personPos(M);
    if (seat && p.mode !== 'free') rise(p);
    if (act?.kind !== 'eat') fork.visible = false; if (seat?.hands !== 'book') tome.visible = false;
    hatOff(p.mode === 'free' && M.y - Y > -0.5 && M.y - Y < TOP && Math.abs(M.x - X) < IX && Math.abs(M.z - Z) < IZ ? p : null); lightUp(p);
    // an animal picked from the list while you were indoors waits at the door
    if (p.mode !== 'free' && !SU.st.fly && SU.st.rootY - Y > -1 && SU.st.rootY - Y < 5 && Math.abs(SU.st.x - X) < IX && SU.st.z - Z > -IZ && SU.st.z - Z < IZ) { const s = SU.st; s.x = s.prevX = X + 1; s.z = s.prevZ = Z + VZ + 3; s.yaw = PI / 2; s.speed = 0; s.rootY = W.groundH(s.x, s.z); }
    if (act) { act.t += dt; if (p.mode !== 'free') act = null; else if (act.t >= act.dur) { const f = act.fn; act = null; f?.(); } }
    if (act?.kind === 'mix') { const a = act.t * 12; spoon.position.set(Math.cos(a) * 0.06, 0.06, Math.sin(a) * 0.06); spoon.rotation.set(Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3); }
    if (act && ['mix', 'stir', 'flip'].includes(act.kind) && !seat) { const [x, z] = act.kind === 'mix' ? [KI.x + 0.1, KI.z + 0.2] : act.kind === 'stir' ? [CC.x, CC.z - 0.5] : [4.66, -5.85], w = Math.atan2(X + x - p.x, Z + z - p.z) - p.yaw; p.yaw += Math.atan2(Math.sin(w), Math.cos(w)) * Math.min(1, dt * 9); }
    // oven and pan
    if (K.stage === 'baking') { K.t += dt; if (!K.rang && K.t > BT[0]) { K.rang = true; ding(); ding(); SU.toast('🔔 Ding ! C\'est cuit, sors vite le plat du four !', 'good'); } }
    if (K.stage === 'pan') { K.t += dt; crepe.scale.setScalar(Math.min(1, 0.25 + K.t * 1.1)); crepeM.color.set(0xf3e2b4).lerp(col.set(0xe0b05c), clamp(K.t / PT[0], 0, 1)).lerp(col.set(0x5a3418), clamp((K.t - PT[1]) / 5, 0, 0.8)); if (Math.random() < dt * 5) hiss(3800, 0.04, 0.12); }
    if (K.stage === 'flip') { K.t += dt; const u = clamp(K.t / 0.7, 0, 1); crepe.position.y = 0.016 + 1.9 * u * (1 - u) * 1.0; crepe.rotation.x = u * PI; crepeM.color.set(0xd79a48); if (K.t > 1.5) { K.n++; crepe.visible = false; if (K.n < 3) { pour(); } else { K.good = Math.max(1, K.good); ready(); } } }
    pan.rotation.x = act?.kind === 'flip' ? -0.35 * Math.sin(PI * clamp(act.t / 0.35, 0, 1)) : 0;
    if (CO.stage === 'milk') { CO.t += dt; if (CO.t >= 4) { CO.stage = 'hot'; ding(); SU.toast('🥛 Le lait est chaud !', 'good'); } }
    const hotPot = CO.stage === 'hot' || CO.stage === 'choco' || (CO.stage === 'milk' && CO.t > 2), hotPan = K.stage === 'pan' || K.stage === 'flip' || K.stage === 'baking' && K.t > BT[1]; potSteam.visible = hotPot || hotPan; if (potSteam.visible) { hotPan ? potSteam.position.set(X + (K.stage === 'baking' ? 4.9 : 4.66), Y + F0 + 1.0, Z - 5.8) : potSteam.position.set(X + CC.x, Y + F0 + 1.1, Z + CC.z - 0.5); potSteam.userData.u.t.value = time * 0.55; potSteam.userData.u.px.value = SU.renderer.domElement.height; }
    mugSteam.visible = hold === 'mug' && CO.left > 1; mugSteam.userData.u.t.value = time * 0.5; mugSteam.userData.u.px.value = SU.renderer.domElement.height;
    if (hold !== 'mug' || p.mode !== 'free') mugG.visible = false; if (hold === 'dish' && p.mode !== 'free') dishG.visible = false;
    if (p.mode !== 'free' && hold === 'mug' && p.mode === 'ride') { hold = null; CO.stage = 'idle'; }
    // fire and lamps
    fireK = damp(fireK, fireOn ? 1 : 0, 2.5, dt); fire.visible = fireK > 0.02; fireM.uniforms.t.value = time; fireM.uniforms.k.value = fireK; U.uF.value = fireK * (0.85 + 0.1 * Math.sin(time * 11) + 0.08 * Math.sin(time * 17.3 + 1)); smoke.visible = fireK > 0.2; smoke.userData.u.t.value = time * 0.14; smoke.userData.u.k.value = fireK; smoke.userData.u.px.value = SU.renderer.domElement.height;
    if (fireOn && Math.abs(M.x - X) < 11 && (crackle -= dt) < 0) { crackle = 0.15 + Math.random() * 0.7; hiss(1500 + Math.random() * 2500, 0.05 * clamp(1 - Math.hypot(M.x - X - FP.x, M.z - Z) / 11, 0, 1), 0.025); }
    const dim = 1 - SU.env.light; U.uG.value = damp(U.uG.value, 0.14 + 0.8 * dim, 2, dt); U.uD.value = 0.13 * (1 - 0.7 * dim); uGlow.value = 0.55 + 0.9 * dim;
    catT = Math.max(0, catT - dt); const br = 1 + 0.018 * Math.sin(time * (catT > 0 ? 9 : 1.7)); cat.scale.set(BAO, BAO * br, BAO);
    if (seat?.id !== 'bascule' && Math.abs(rocker.rotation.x) > 0.001) { RK.t += dt; rocker.rotation.x = damp(rocker.rotation.x, 0, 2, dt); }
    if (!scopeOn && Math.abs(scope.rotation.x + 0.08) > 1) scope.rotation.x = -0.08;
    if (!seen && p.mode === 'free' && on(0) && Math.abs(M.x - X) < IX && Math.abs(M.z - Z) < IZ) { seen = true; SU.store.set('house.seen', true); SU.toast('🏠 Bienvenue ! Le livre de recettes est sur le plan de travail bleu.', 'good'); }
    if ((t0 += dt) > 0.1) { t0 = 0; showHud(); }
  }
  // far away: nothing indoors is drawn, and what you were doing stops (biscuits for a horse can be taken anywhere on the island)
  let shown = true; const show = (v) => { if (v === shown) return; shown = v; for (const o of near) { if (!v) { o.userData.was = o.visible; o.visible = false; } else if (o.userData.was !== undefined) o.visible = o.userData.was; } if (!v) { rise(); hatOff(null); fork.visible = tome.visible = false; if (hold !== 'dish' || !K.r?.horse) clearDish(); if (hold === 'mug') hold = null; CO.stage = 'idle'; milk.visible = false; mugG.visible = potSteam.visible = false; fireOn = false; fireK = 0; fire.visible = smoke.visible = false; hudTxt = ''; hud.classList.remove('on'); act = null; } };
  show(false);
  SU.onUpdate(update, { near: { x: X, z: Z, r: 75 }, onRange: show });
  W.places.house = { minX: X - HX, maxX: X + HX, minZ: Z - HZ, maxZ: Z + HZ, door: { x: X + 1, z: Z + HZ } };
  SU.features.house = { x: X, y: Y, z: Z, F0, F1, cook: K, coco: CO, recipes: RECIPES, seats: SEATS, scope: SCOPE, start, sit, rise, get seat() { return seat; }, get hold() { return hold; }, get fire() { return fireOn; }, set fire(v) { fireOn = v; }, done };
}
