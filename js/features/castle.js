// The castle in the bay. The core owns its rock (SU.world.rockH: real ground you can ride and walk on, up to the cliff); this module
// builds what stands on it and everything there is to do there: a gatehouse, a curtain wall with a walk along the top that you can ride
// round, a great hall with a passage behind a tapestry, the royal stables, a hedge maze, a bell, five golden keys that open the
// treasure room, and a timed lap under the flower arches outside the walls.
export function init(SU) {
  const { THREE, scene, mergeGeometries, util: { clamp, lerp, damp, smooth, TAU } } = SU, W = SU.world, C = W.CASTLE, SC = SU.features.scenery;
  const X = C.x, Y = C.y, Z = C.z, V3 = THREE.Vector3, col = new THREE.Color(), RAD = Math.PI / 180;
  let seed = 977; const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); };

  // ------------------------------------------------------------------ building kit. Everything is in metres from the middle of the castle:
  // x to the east, z away from the gate, y up from the lawn. S stone, T roof tiles, G painted things; I: the same, indoors and small
  // (drawn only when you are near); L: things that shine
  const S = [], T = [], G = [], I = [], IS = [], L = [], STONE = 0xffffff, GOLD = 0xe0a82e, RED = 0xa3262b, BLUE = 0x35507c, WOOD = 0x6e4a2c, DARK = 0x3a2a1c, CREAM = 0xe9dcc0;
  const paint = (g, hex) => { if (g.index) g = g.toNonIndexed(); const n = g.attributes.position.count, a = new Float32Array(n * 3); col.set(hex); for (let i = 0; i < n; i++) a.set([col.r, col.g, col.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const at = (g, x, y, z, ry = 0, rx = 0, rz = 0) => { if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); return g.translate(x, y, z); };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n), ball = (r, n = 10) => new THREE.SphereGeometry(r, n, Math.ceil(n * 0.7)), cone = (r, h, n = 14) => new THREE.ConeGeometry(r, h, n);
  const put = (list, hex, g, ...a) => { list.push(paint(a.length ? at(g, ...a) : g, hex)); };
  // what stops you: a box (turned by ry) from y0 to y1, or a round post
  const block = (x, z, w, d, y0, y1, ry = 0, low = false) => { const b = { x: X + x, z: Z + z, ux: Math.cos(ry), uz: -Math.sin(ry), hl: w / 2, hd: d / 2, y0: Y + y0, y1: Y + y1, low }; W.blocks.push(b); return b; };
  const round = (x, z, r, y0, h, cone = 0) => { W.colliders.push({ type: 'tower', x: X + x, z: Z + z, y: Y + y0, r, h, cone }); };
  const deck = (x, z, r, f) => W.decks.push({ x: X + x, z: Z + z, r, at: (wx, wz) => { const h = f(wx - X, wz - Z); return h === null ? -Infinity : Y + h; } });
  const solid = (list, hex, w, h, d, x, y0, z, ry = 0, low = false) => { put(list, hex, box(w, h, d), x, y0 + h / 2, z, ry); return block(x, z, w, d, y0, y0 + h, ry, low); };
  // an upright block with a flat shape (seen from above), from y0 to y1
  const prism = (pts, y0, y1) => { const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))); return new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y0, 0); };
  // a wall w wide and h high in the plane of x, with a round-headed opening ow wide and oh high at ox; it stops you beside and above the opening
  function archWall(list, w, h, t, x, z, ow, oh, ox = 0, ry = 0) {
    const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath();
    const o = new THREE.Path(), r = ow / 2; o.moveTo(ox - r, 0.001); o.lineTo(ox - r, oh - r); o.absarc(ox, oh - r, r, Math.PI, 0, true); o.lineTo(ox + r, 0.001); o.closePath(); s.holes.push(o);
    put(list, STONE, new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, -t / 2), x, 0, z, ry);
    const c = Math.cos(ry), n = -Math.sin(ry), side = (a, b, y0) => { const m = (a + b) / 2; if (b - a > 0.05) block(x + m * c, z + m * n, b - a, t, y0, h, ry); };
    side(-w / 2, ox - r, -1); side(ox + r, w / 2, -1); side(ox - r, ox + r, oh - 0.3);
    // voussoirs round the opening
    for (let i = 0; i < 9; i++) { const a = (i + 0.5) / 9 * Math.PI, px = ox + Math.cos(a) * (r + 0.28), py = oh - r + Math.sin(a) * (r + 0.28); const g = box(0.5, r * 0.36 + 0.12, t + 0.24); g.rotateZ(a); g.translate(px, py, 0); put(list, 0xe2d8c6, g, x, 0, z, ry); }
  }
  function tower(x, z, rad, h, roof, base = 0, tile = BLUE) {
    put(S, STONE, cyl(rad, rad * (base ? 1 : 1.1), h + 3 - base, 22), x, (h + base) / 2 - 1.5, z); put(S, STONE, cyl(rad * 1.16, rad, 1.1, 22), x, h + 0.5, z);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; put(S, STONE, box(0.5, 1.1, rad * 0.36), x + Math.cos(a) * rad * 1.08, h + 1.5, z + Math.sin(a) * rad * 1.08, -a); }
    if (roof) { put(T, tile, cone(rad * 1.12, roof, 22), x, h + 1 + roof / 2, z); put(G, 0x6b5b45, cyl(0.06, 0.06, 3.2, 5), x, h + roof + 2.2, z); put(G, 0xd63a2e, box(1.9, 0.9, 0.05), x + 0.98, h + roof + 3.2, z); }
    for (let k = 0; k < 4; k++) { const a = k * 1.7 + x, y = lerp(base, h, 0.35 + 0.16 * k); put(L, 0xffd27a, box(0.16, 1.2, 0.45), x + Math.cos(a) * rad * 1.03, y, z + Math.sin(a) * rad * 1.03, -a); }
    round(x, z, rad * (base ? 1 : 1.06), base - 3, h + 4 - base, roof);
  }
  const banner = (list, x, y, z, w, h, hex, ry = 0) => { put(list, hex, box(w, h, 0.05), x, y - h / 2, z, ry); const g = cone(w * 0.71, w * 0.5, 4); g.rotateY(Math.PI / 4); g.rotateX(Math.PI); g.scale(1, 1, 0.05); put(list, hex, g, x, y - h - w * 0.25, z, ry); put(list, GOLD, box(w * 0.34, w * 0.34, 0.09), x, y - h * 0.5, z, ry, 0, Math.PI / 4); put(list, DARK, box(w + 0.3, 0.09, 0.12), x, y, z, ry); };

  // ------------------------------------------------------------------ the curtain wall: six sides and a walk along the top
  const wk = C.walk, k30 = Math.tan(30 * RAD), A0 = C.in, A1 = C.out, Am = (A0 + A1) / 2, vtx = (a, ap) => [Math.cos(a) * ap / Math.cos(30 * RAD), Math.sin(a) * ap / Math.cos(30 * RAD)];
  for (let i = 0; i < 6; i++) {
    const n = (30 + 60 * i) * RAD, cn = Math.cos(n), sn = Math.sin(n), ry = -(n + Math.PI / 2), gate = i === 4, back = i === 1, a = n - 30 * RAD, b = n + 30 * RAD;
    const along = (u, ap) => [cn * ap - sn * u, sn * ap + cn * u];
    if (gate) for (const s of [-1, 1]) { put(S, STONE, prism(s < 0 ? [[-3.4, -A0], [-A0 * k30, -A0], [-A1 * k30, -A1], [-3.4, -A1]] : [[3.4, -A1], [A1 * k30, -A1], [A0 * k30, -A0], [3.4, -A0]], -2, wk)); block(s * 14, -Am, 21.8, A1 - A0, -1, wk); }
    else { put(S, STONE, prism([vtx(a, A0), vtx(b, A0), vtx(b, A1), vtx(a, A1)], -2, wk)); block(...along(0, Am), Am * k30 * 2, A1 - A0, -1, wk, ry); }
    // parapets: battlements on the outside, a low one on the inside (open where the ramp comes up)
    const lo = (A1 - 0.3) * k30 * 2; put(S, STONE, box(lo, 1.15, 0.6), ...(([x, z]) => [x, wk + 0.575, z])(along(0, A1 - 0.3)), ry); block(...along(0, A1 + 0.4), lo + 1, 2, wk, wk + 1.2, ry);      // (what stops you reaches well past the stones, so nothing squeezes you out over the edge)
    for (let u = -lo / 2 + 1; u < lo / 2; u += 2) put(S, STONE, box(1.1, 0.95, 0.6), ...(([x, z]) => [x, wk + 1.6, z])(along(u, A1 - 0.3)), ry);
    if (back) { solid(S, STONE, 12.5, 0.9, 0.4, 16.2, wk, A0 + 0.2, 0, true); solid(S, STONE, 4.4, 0.9, 0.4, -20.3, wk, A0 + 0.2, 0, true); }
    else { const li = A0 * k30 * 2, [x, z] = along(0, A0 + 0.2); put(S, STONE, box(li, 0.9, 0.4), x, wk + 0.45, z, ry); block(...along(0, A0 - 0.5), li, 1.8, wk, wk + 0.9, ry, true); }
    // a tower at the corner, set outwards so the walk goes by behind it
    const tx = Math.cos(a) * 54, tz = Math.sin(a) * 54; tower(tx, tz, 4.6, 16 + (i % 3) * 2.5, 8 + (i % 2) * 2.5);
    if (!gate) for (const u of [-11, 11]) { const [x, z] = along(u, A1 + 0.1); banner(G, x, 7.6, z, 1.7, 3.6, i % 2 ? RED : BLUE, ry); }
  }
  deck(0, 0, 52, (x, z) => { const h = W.castleHex(x, z); return h >= A0 - 0.3 && h <= A1 + 0.2 ? wk : null; });
  // the ramp up to it, along the back wall (x from 20 down to -9), and its landing
  const R0 = 20, R1 = -9, RZ = A0 - 4.2, rampY = (x) => clamp((R0 - x) / (R0 - R1), 0, 1) * wk;
  {
    const s = new THREE.Shape(); s.moveTo(R0, 0); s.lineTo(R1, wk); s.lineTo(-18, wk); s.lineTo(-18, -1); s.lineTo(R0, -1); s.closePath();
    put(S, STONE, new THREE.ExtrudeGeometry(s, { depth: 4.2, bevelEnabled: false }).translate(0, 0, RZ));
    deck(1, A0 - 2, 22, (x, z) => x < R0 && x > -18 && z > RZ && z < A0 + 0.1 ? rampY(x) : null);
    const N = 14, st = (R0 - R1) / N; for (let i = 1; i < N; i++) { const x1 = R0 - i * st; block(x1 - st / 2, (RZ + A0) / 2, st, 4.2, -1, rampY(x1) - 0.05); }
    block((R1 - 18) / 2, (RZ + A0) / 2, 9, 4.2, -1, wk - 0.05);
    for (let i = 0; i < N; i++) { const x = R0 - (i + 0.5) * st; put(S, STONE, box(0.35, 1.1, 0.35), x, rampY(x) + 0.5, RZ + 0.2); block(x, RZ + 0.15, st, 0.3, rampY(x) - 0.2, rampY(x) + 1.1, 0, true); }
    const len = Math.hypot(R0 - R1, wk), rail = box(len, 0.22, 0.45); rail.rotateZ(-Math.atan2(wk, R0 - R1)); put(S, STONE, rail, (R0 + R1) / 2, wk / 2 + 1.1, RZ + 0.2);
    solid(S, STONE, 9, 1.1, 0.35, -13.5, wk, RZ + 0.18, 0, true); solid(S, STONE, 0.35, 1.1, 4.2, -17.8, wk, (RZ + A0) / 2, 0, true);
  }
  // the gatehouse
  archWall(S, 6.8, wk, A1 - A0, 0, -Am, 6, 6.4); archWall(S, 7.6, 14, 2.2, 0, -45.6, 6, 6.4);
  for (const s of [-1, 1]) { tower(s * 7.4, -46.8, 3.8, 17, 8); put(G, WOOD, box(0.22, 5.4, 2.9), s * 2.85, 2.7, -41.2); for (const y of [1, 2.7, 4.4]) put(G, 0x2c2c30, box(0.28, 0.2, 2.9), s * 2.85, y, -41.2); banner(G, s * 2.1, 12.6, -46.8, 1.3, 3.2, s < 0 ? RED : BLUE); }
  for (let i = 0; i < 4; i++) put(S, STONE, box(1.1, 1, 2.2), -2.85 + i * 1.9, 14.5, -45.6);
  for (let i = -4; i <= 4; i++) { put(G, 0x2c2c30, box(0.13, 2.1, 0.13), i * 0.66, 5.75, -44.3); put(G, 0x2c2c30, cone(0.1, 0.35, 5), i * 0.66, 4.55, -44.3, 0, Math.PI); } for (const y of [5.2, 6.1]) put(G, 0x2c2c30, box(5.9, 0.12, 0.12), 0, y, -44.3);

  // ------------------------------------------------------------------ the keep: the great hall below, a roof with battlements to land on
  const KZ = 14, K = { x0: -15, x1: 15, z0: 4.5, z1: 23.5, h: 11, top: 24 };
  archWall(S, 30, K.h, 1.2, 0, K.z0 + 0.6, 5.6, 6.6); archWall(S, 30, K.h, 1.2, 0, K.z1 - 0.6, 3.4, 4.6, 9);
  for (const s of [-1, 1]) solid(S, STONE, 1.2, K.h, 16.6, s * 14.4, 0, KZ);
  solid(S, STONE, 30, K.top - K.h, 19, 0, K.h, KZ);
  deck(0, KZ, 19, (x, z) => Math.abs(x) < 15 && Math.abs(z - KZ) < 9.5 ? K.top : null);
  for (const [w, x, z, ry] of [[30, 0, K.z0 + 0.3, 0], [30, 0, K.z1 - 0.3, 0], [19, -14.7, KZ, Math.PI / 2], [19, 14.7, KZ, Math.PI / 2]]) { solid(S, STONE, w, 1, 0.6, x, K.top, z, ry); for (let u = -w / 2 + 1; u < w / 2; u += 2) put(S, STONE, box(1.1, 0.9, 0.6), x + u * Math.cos(ry), K.top + 1.45, z - u * Math.sin(ry), ry); }
  for (const [x, z, h, rf] of [[-15, K.z0, 30, 8], [15, K.z0, 33, 9], [-15, K.z1, 33, 9], [15, K.z1, 30, 8]]) tower(x, z, 2.3, h, rf);
  tower(0, 17, 4.3, 41, 13, K.top); tower(7.5, 19.5, 2.1, 34, 8, K.top);
  for (let i = 0; i < 6; i++) { const x = -10 + i * 4; for (const y of [14.5, 19]) { put(L, 0xffd27a, box(1, 2, 0.2), x, y, K.z0 - 0.05); put(S, STONE, box(1.5, 0.3, 0.5), x, y - 1.2, K.z0 - 0.1); } }
  for (const s of [-1, 1]) { banner(G, s * 5.2, 9.6, K.z0 - 0.1, 2, 5, RED); banner(G, s * 9.4, 9.6, K.z0 - 0.1, 2, 5, BLUE); }
  // two wings with pitched roofs: the royal stables (west) and the treasure room (east)
  for (const s of [-1, 1]) {
    const cx = s * 21, tile = s < 0 ? 0x8a4a33 : BLUE;
    archWall(S, 12, 7, 0.8, cx, 7.4, 4.4, 5); solid(S, STONE, 12, 7, 0.8, cx, 0, 21.6); solid(S, STONE, 0.8, 7, 13.4, s * 26.6, 0, 14.5);
    const r = new THREE.Shape([new THREE.Vector2(-6.6, 0), new THREE.Vector2(0, 5.2), new THREE.Vector2(6.6, 0), new THREE.Vector2(6.1, 0), new THREE.Vector2(0, 4.8), new THREE.Vector2(-6.1, 0)]);
    put(T, tile, new THREE.ExtrudeGeometry(r, { depth: 16, bevelEnabled: false }), cx, 7, 6.5);
    for (const z of [7.4, 21.6]) put(S, STONE, new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-6, 0), new THREE.Vector2(0, 4.7), new THREE.Vector2(6, 0)]), { depth: 0.6, bevelEnabled: false }), cx, 7, z - 0.3);
    for (const z of [10, 14.5, 19]) put(G, WOOD, box(12, 0.3, 0.3), cx, 6.9, z);
    deck(cx, 14.5, 11, (x, z) => Math.abs(x - cx) < 6.6 && z > 6.5 && z < 22.5 ? 7 + 5.2 * (1 - Math.abs(x - cx) / 6.6) : null);
    block(cx, 14.5, 5, 15, 7.5, 9.8);
  }
  const room = (x0, x1, z0, z1, top) => W.interiors.push({ minX: X + x0, maxX: X + x1, minZ: Z + z0, maxZ: Z + z1, top: Y + top, free: true });      // (free: only the ceiling holds the camera, it may look in from the doorway)
  room(-13.8, 13.8, 5.7, 22.3, 10.9); room(-26.2, -15.1, 7.8, 21.2, 7.6); room(15.1, 26.2, 7.8, 21.2, 7.6);

  // ------------------------------------------------------------------ inside the great hall
  for (const x of [-4.6, 4.6]) for (const z of [8.6, 13.4, 18.2]) { put(IS, STONE, cyl(0.55, 0.62, 11, 12), x, 5.5, z); put(IS, STONE, cyl(1, 0.55, 0.9, 12), x, 10.5, z); put(IS, STONE, box(1.5, 0.4, 1.5), x, 0.2, z); round(x, z, 0.72, 0, 11); }
  put(I, RED, box(3, 0.05, 13.6), 0, 0.05, 11.6); for (const s of [-1, 1]) put(I, GOLD, box(0.16, 0.055, 13.6), s * 1.35, 0.055, 11.6);
  put(IS, STONE, box(9, 0.36, 3.9), 0, 0.18, 20.3); put(I, RED, box(8.4, 0.04, 3.4), 0, 0.38, 20.4);
  deck(0, 20.3, 5, (x, z) => Math.abs(x) < 4.5 && z > 18.35 && z < 22.3 ? 0.38 : null);
  for (const [x, h] of [[-1.15, 2.7], [1.15, 2.4]]) {      // the thrones
    put(I, GOLD, box(1.05, 0.14, 0.95), x, 0.95, 21.3); put(I, RED, box(0.9, 0.16, 0.85), x, 1.06, 21.25); put(I, GOLD, box(1.05, h, 0.16), x, 0.38 + h / 2, 21.8); put(I, RED, box(0.8, h - 1.2, 0.1), x, 1.25 + (h - 1.2) / 2, 21.69);
    for (const s of [-1, 1]) { put(I, GOLD, box(0.12, 0.75, 0.95), x + s * 0.52, 0.75, 21.3); put(I, GOLD, ball(0.12), x + s * 0.52, 0.5 + h, 21.8); put(I, GOLD, ball(0.09), x + s * 0.52, 1.5, 20.85); put(I, GOLD, box(0.12, 0.1, 0.95), x + s * 0.52, 1.43, 21.3); } put(I, 0x3d7bd6, ball(0.15), x, 0.3 + h, 21.68);
    block(x, 21.5, 1.15, 0.9, 0, 2.6, 0, true);
  }
  for (const s of [-1, 1]) {                                // the feast
    const x = s * 9; solid(I, WOOD, 1.5, 0.1, 9, x, 0.85, 12.6, 0, true).y0 = Y; for (const z of [8.6, 12.6, 16.6]) put(I, DARK, box(1.2, 0.85, 0.2), x, 0.43, z); put(I, CREAM, box(0.7, 0.02, 9.02), x, 0.96, 12.6);
    for (const q of [-1, 1]) { put(I, WOOD, box(0.4, 0.08, 8.6), x + q * 1.25, 0.5, 12.6); block(x + q * 1.25, 12.6, 0.4, 8.6, 0, 0.6, 0, true); for (const z of [9, 16.2]) put(I, DARK, box(0.34, 0.48, 0.12), x + q * 1.25, 0.24, z); }
    for (let i = 0; i < 9; i++) { const z = 8.7 + i, k = i % 3; for (const q of [-1, 1]) { put(I, 0xd8d2c4, cyl(0.17, 0.13, 0.03, 12), x + q * 0.52, 0.98, z); put(I, GOLD, cyl(0.055, 0.03, 0.16, 8), x + q * 0.45, 1.05, z + 0.32); }
      if (k === 0) { put(I, 0xb06a2c, ball(0.2), x, 1.1, z, 0.4); put(I, 0xb06a2c, ball(0.09), x + 0.16, 1.12, z + 0.17); put(I, 0xb06a2c, ball(0.09), x - 0.16, 1.12, z + 0.17); } else if (k === 1) for (let j = 0; j < 6; j++) put(I, [0xc92f2a, 0x7cae2f, 0xe7a021][j % 3], ball(0.085, 8), x + Math.cos(j) * 0.13, 1.05 + (j > 3 ? 0.11 : 0), z + Math.sin(j * 1.05) * 0.13); else { put(I, 0xe9c46a, cyl(0.24, 0.24, 0.13, 14), x, 1.04, z); put(I, 0xfff3d6, cyl(0.19, 0.24, 0.05, 14), x, 1.13, z); } }
    // a great fireplace in each side wall, hangings and suits of armour
    const fx = s * 13.35; put(IS, STONE, box(0.9, 3.4, 0.7), fx, 1.7, 11.1); put(IS, STONE, box(0.9, 3.4, 0.7), fx, 1.7, 14.9); put(IS, STONE, box(1.2, 0.7, 5), fx - s * 0.1, 3.6, 13); put(IS, STONE, box(0.9, 6.6, 3), fx + s * 0.1, 7.3, 13); put(I, 0x15100c, box(0.1, 3.3, 3.2), s * 13.75, 1.65, 13);
    for (let i = 0; i < 5; i++) put(I, DARK, cyl(0.13, 0.13, 1.8, 7), fx, 0.2 + (i > 2 ? 0.22 : 0), 12.6 + (i % 3) * 0.35 + (i > 2 ? 0.18 : 0), 0.2 * i, Math.PI / 2); block(fx, 13, 1.1, 4.6, 0, 4);
    for (const z of [8, 18]) { banner(I, s * 13.7, 9.4, z, 2, 4.6, z < 10 ? BLUE : RED, Math.PI / 2); armour(s * 12.9, z, -s * Math.PI / 2); }
  }
  function armour(x, z, ry) {
    const g = [], m = 0x8d949e, p = (hex, q, ...a) => g.push(paint(at(q, ...a), hex));
    p(0x4b3a2a, box(0.8, 0.2, 0.8), 0, 0.1, 0); for (const s of [-1, 1]) { p(m, cyl(0.1, 0.085, 0.85, 8), s * 0.13, 0.65, 0); p(m, box(0.15, 0.1, 0.32), s * 0.13, 0.25, 0.06); p(m, cyl(0.075, 0.065, 0.62, 8), s * 0.34, 1.32, 0.02, 0, 0, s * 0.16); p(m, ball(0.14), s * 0.3, 1.62, 0); }
    p(m, cyl(0.27, 0.2, 0.62, 12), 0, 1.38, 0); p(m, cyl(0.21, 0.27, 0.2, 12), 0, 1.02, 0); p(m, cyl(0.13, 0.15, 0.3, 12), 0, 1.9, 0); p(m, ball(0.135), 0, 2.03, 0); p(0x15171a, box(0.2, 0.03, 0.06), 0, 1.93, 0.12); p(0xb3262b, cone(0.07, 0.34, 7), 0, 2.28, -0.04); p(0xc9ced6, box(0.05, 1.7, 0.02), 0.5, 1.2, 0.2); p(GOLD, box(0.26, 0.05, 0.05), 0.5, 1.15, 0.2);
    for (const q of g) { q.rotateY(ry); q.translate(x, 0, z); I.push(q); } block(x, z, 0.8, 0.8, 0, 2.2, 0, true);
  }
  for (const z of [10.8, 16]) { put(I, DARK, cyl(0.03, 0.03, 3, 5), 0, 9.5, z); const t = new THREE.TorusGeometry(1.35, 0.07, 6, 24); t.rotateX(Math.PI / 2); put(I, GOLD, t, 0, 7.9, z); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; put(I, CREAM, cyl(0.05, 0.05, 0.3, 6), Math.cos(a) * 1.35, 8.1, z + Math.sin(a) * 1.35); put(L, 0xffc45c, ball(0.07, 6), Math.cos(a) * 1.35, 8.34, z + Math.sin(a) * 1.35); } for (const r of [0, Math.PI / 2]) put(I, GOLD, box(2.7, 0.05, 0.05), 0, 7.9, z, r); }
  // stained glass high in the side walls and over the thrones, and candles on the columns
  const GLASS = [0xd8433a, 0x3f7fe0, 0xf0b93a, 0x3fae63, 0x9b59d0];
  const glass = (x, y, z, w, h, ry) => { const nx = Math.round(w / 0.5), ny = Math.round(h / 0.6); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const u = (i + 0.5 - nx / 2) * 0.5; put(L, GLASS[(i * 2 + j * 3 + (i * j) % 2) % 5], box(0.45, 0.55, 0.06), x + u * Math.cos(ry), y + (j + 0.5) * 0.6, z - u * Math.sin(ry), ry); } };
  glass(0, 5.2, 22.25, 4, 4.8, 0); for (const s of [-1, 1]) { glass(-s * 5.6, 5.8, 22.25, 1.5, 3.6, 0); }
  // the tapestry that hides the passage at the back of the hall (nothing stops you riding through it)
put(G, 0x3f6b35, box(3.9, 4.9, 0.1), 9, 2.4, 23.6); for (let i = 0; i < 60; i++) put(G, [0x3f6b35, 0x4d7d3d, 0x2f5529][i % 3], ball(0.3, 6), 9 + rnd(-1.9, 1.9), rnd(0.2, 4.8), 23.68);

  // ------------------------------------------------------------------ the royal stables
  for (const z of [11.6, 16.2]) { solid(I, WOOD, 4, 1.5, 0.14, -24.2, 0, z, 0, true); put(I, GOLD, box(4.1, 0.08, 0.2), -24.2, 1.54, z); put(I, WOOD, cyl(0.12, 0.12, 2.2, 8), -22.2, 1.1, z); put(I, GOLD, ball(0.19), -22.2, 2.3, z); }
  for (const z of [9.6, 13.9, 18.6]) { banner(I, -26.1, 5.6, z, 1.5, 2.4, [RED, BLUE, 0x3f7a4d][z < 11 ? 0 : z < 16 ? 1 : 2], Math.PI / 2); solid(I, DARK, 0.8, 0.6, 2, -25.7, 0, z, 0, true); put(L, 0xffc45c, ball(0.1, 6), -16.3, 3.4, z); put(I, 0x2c2c30, cyl(0.12, 0.05, 0.3, 6), -16.3, 3.15, z); }
  const hayM = new THREE.MeshStandardMaterial({ color: 0xcdb15a, roughness: 1 });
  for (const z of [9.6, 13.9, 18.6]) { const g = ball(0.62, 12); g.scale(0.55, 0.5, 1.3); const m = new THREE.Mesh(g, hayM); m.position.set(X - 25.6, Y + 0.6, Z + z); m.castShadow = m.receiveShadow = true; scene.add(m); W.haySpots.push({ x: X - 25.6, z: Z + z, y: Y + 0.6, reach: 1.5, low: false, size: 1, amount: 1, mesh: m }); }

  // ------------------------------------------------------------------ the treasure room, shut until the five keys are found
  const gems = [0x2fb36a, 0xd8344a, 0x3f7fe0, 0xb35cff];
  for (const [x, z, r, h] of [[24, 18.6, 2, 1.5], [18.4, 19.4, 1.6, 1.1], [24.6, 12.4, 1.4, 0.9], [17.4, 12, 1.1, 0.7]]) { put(I, 0xd99c1e, cone(r, h, 22), x, h / 2, z); for (let i = 0; i < 90; i++) { const a = rnd(TAU), d = Math.sqrt(rnd()) * r * 1.12; put(I, i % 9 ? 0xf2c23e : gems[i % 4], i % 9 ? cyl(0.09, 0.09, 0.03, 8) : ball(0.07, 6), x + Math.cos(a) * d, Math.max(0.03, h * (1 - d / r) + 0.02), z + Math.sin(a) * d, rnd(TAU), rnd(-0.8, 0.8)); } block(x, z, r * 1.2, r * 1.2, 0, h, 0, true); }
  put(I, RED, box(3.2, 0.05, 8), 21, 0.05, 12); solid(IS, STONE, 2.2, 0.8, 1.4, 21, 0, 18.2, 0, true);
  put(I, WOOD, box(1.5, 0.62, 0.85), 21, 1.11, 18.2); for (const u of [-0.55, 0, 0.55]) put(I, GOLD, box(0.1, 0.66, 0.9), 21 + u, 1.12, 18.2); put(I, 0xf2c23e, box(1.36, 0.06, 0.72), 21, 1.43, 18.2);
  const bars = [], bar = (g, ...a) => bars.push(paint(at(g, ...a), GOLD)); for (let i = -5; i <= 5; i++) bar(cyl(0.06, 0.06, 5, 8), i * 0.4, 2.5, 0); for (const y of [0.4, 2.3, 4.1]) bar(box(4.4, 0.13, 0.13), 0, y, 0); { const t = new THREE.TorusGeometry(0.42, 0.09, 8, 20); bar(t, 0, 2.3, -0.1); }
  const doorBlock = block(21, 7.4, 4.4, 0.5, -1, 5);

  // ------------------------------------------------------------------ the courtyard
  {   // the fountain
    put(S, STONE, cyl(2.7, 2.8, 0.75, 28), 0, 0.37, -17); put(G, 0x2f7486, cyl(2.35, 2.35, 0.04, 28), 0, 0.77, -17); put(S, STONE, cyl(0.28, 0.4, 2, 12), 0, 1.4, -17); put(S, STONE, cyl(1.15, 0.3, 0.4, 20), 0, 2.2, -17); put(G, 0x2f7486, cyl(1.02, 1.02, 0.04, 20), 0, 2.4, -17); put(G, GOLD, ball(0.3), 0, 3, -17); round(0, -17, 2.8, 0, 0.9); round(0, -17, 0.6, 0, 3);
  }
  const stall = (x, z, ry, a, b, kind) => {
    const g = [], p = (hex, q, ...r) => g.push(paint(at(q, ...r), hex));
    for (const u of [-1.6, 1.6]) for (const v of [-1, 1]) p(WOOD, cyl(0.06, 0.06, v > 0 ? 2.3 : 2.9, 6), u, v > 0 ? 1.15 : 1.45, v); for (let i = 0; i < 8; i++) { p(i % 2 ? a : b, box(0.45, 0.05, 2.7), -1.58 + i * 0.45, 2.65, 0, 0, 0.27); }
    p(WOOD, box(3.2, 0.9, 0.9), 0, 0.45, 0.7); for (let i = 0; i < 18; i++) { const u = -1.35 + (i % 6) * 0.54, v = 0.45 + Math.floor(i / 6) * 0.24; kind === 0 ? p([0xc92f2a, 0xe7a021, 0x7cae2f][Math.floor(i / 2) % 3], ball(0.11, 8), u, 1, v) : kind === 1 ? p(0xc98a45, ball(0.15, 8), u, 0.98, v) : p([0x3f7fe0, 0xb35cff, 0xf0b93a][i % 3], cyl(0.08, 0.1, 0.26, 8), u, 1.03, v); }
    for (const q of g) { q.rotateY(ry); q.translate(x, 0, z); G.push(q); } block(x, z, 3.4, 2.2, 0, 2.2, ry, true);
  };
  stall(13, -26, Math.PI, RED, CREAM, 0); stall(19, -22, -2.4, BLUE, CREAM, 1); stall(23.5, -15.5, -1.9, 0x3f7a4d, CREAM, 2);
  for (const [x, z, a, b] of [[25, -4, RED, CREAM], [30, 2.5, BLUE, GOLD]]) {     // the knights' tents
    for (let i = 0; i < 12; i++) { const g = new THREE.CylinderGeometry(2.1, 2.3, 2.3, 2, 1, true, i / 12 * TAU, TAU / 12), h = new THREE.ConeGeometry(2.6, 2, 2, 1, true, i / 12 * TAU, TAU / 12); put(G, i % 2 ? a : b, g, x, 1.15, z); put(G, i % 2 ? a : b, h, x, 3.3, z); } put(G, GOLD, ball(0.16), x, 4.35, z); round(x, z, 2.35, 0, 2.3, 2);
  }
  for (const [x, z] of [[-9.5, -33], [9.5, -33], [-12, 1], [12, 1]]) { put(S, STONE, cyl(0.16, 0.22, 2.6, 8), x, 1.3, z); put(G, 0x2c2c30, cyl(0.3, 0.16, 0.35, 8), x, 2.75, z); put(L, 0xff9a3c, cone(0.2, 0.6, 7), x, 3.15, z); round(x, z, 0.25, 0, 3); }
  for (let i = 0; i < 7; i++) { const x = 6.5 + rnd(-1, 1) + (i > 3 ? 1 : 0), z = -36.4 + (i % 4) * 0.95; put(G, WOOD, cyl(0.38, 0.34, 0.95, 12), x, 0.48, z); for (const y of [0.25, 0.72]) put(G, 0x2c2c30, cyl(0.395, 0.395, 0.06, 12), x, y, z); round(x, z, 0.42, 0, 1); }

  // the hedge maze: 5 × 5 squares of 3.3 m. Each row of text is a line of hedge running east, or the gaps between squares
  const MZ = { x: -19.5, z: -15.5, c: 3.3 }, hedge = [];
  {
    const rows = ['+-+-+ +-+-+', '|     |   |', '+ +-+-+ + +', '| |     | |', '+ + + +-+ +', '| | |   | |', '+ + +-+-+ +', '| |       |', '+ +-+-+-+ +', '|         |', '+-+-+-+-+-+'];
    const leafG = [], add = (x, z, w, d) => { const g = box(w, 1.75, d); leafG.push(g.translate(x, 0.87, z)); block(x, z, w, d, 0, 1.75, 0, true); };
    rows.forEach((r, j) => [...r].forEach((ch, i) => { const x = MZ.x + (i / 2 - 2.5) * MZ.c, z = MZ.z + (j / 2 - 2.5) * MZ.c; if (ch === '-') add(x, z, MZ.c + 0.7, 0.7); if (ch === '|') add(x, z, 0.7, MZ.c + 0.7); }));
    for (const g of leafG) hedge.push(paint(g, 0xffffff));
    put(G, 0x8f7d58, box(MZ.c * 5, 0.05, MZ.c * 5), MZ.x, 0.03, MZ.z);
  }
  // leaves drawn on the hedges, so they don't look like green boxes
  const leafTex = (() => { const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.fillStyle = '#1f3a18'; g.fillRect(0, 0, n, n); for (let i = 0; i < 2600; i++) { const x = rnd(n), y = rnd(n), l = rnd(3, 7), a = rnd(TAU), k = i / 2600; g.fillStyle = `hsl(${96 + rnd(-14, 12)},${38 + rnd(14)}%,${12 + k * 20 + rnd(6)}%)`; for (const ox of [0, -n, n]) for (const oy of [0, -n, n]) { if (x + ox < -9 || x + ox > n + 9 || y + oy < -9 || y + oy > n + 9) continue; g.beginPath(); g.ellipse(x + ox, y + oy, l, l * 0.45, a, 0, TAU); g.fill(); } } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })();

  // pictures drawn here: straw for the stables' floor, and the tapestry of the unicorn in its meadow
  const drawn = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const strawTex = drawn(512, 512, (g) => { g.fillStyle = '#4a3a1c'; g.fillRect(0, 0, 512, 512); g.lineCap = 'round'; for (let i = 0; i < 5200; i++) { const x = rnd(512), y = rnd(512), a = rnd(TAU), l = rnd(14, 46), k = i / 5200, b = rnd(-5, 5); g.strokeStyle = `hsl(${rnd(38, 47)},${rnd(38, 58)}%,${20 + k * 34 + rnd(8)}%)`; g.lineWidth = rnd(1.2, 2.8); for (const ox of [0, -512, 512]) for (const oy of [0, -512, 512]) { const X0 = x + ox, Y0 = y + oy; if (X0 < -50 || X0 > 562 || Y0 < -50 || Y0 > 562) continue; g.beginPath(); g.moveTo(X0, Y0); g.quadraticCurveTo(X0 + Math.cos(a) * l / 2 + b, Y0 + Math.sin(a) * l / 2 + b, X0 + Math.cos(a) * l, Y0 + Math.sin(a) * l); g.stroke(); } } });
  strawTex.wrapS = strawTex.wrapT = THREE.RepeatWrapping; strawTex.repeat.set(5, 6);
  const tapTex = drawn(512, 660, (g) => {
    g.fillStyle = '#6d1f2b'; g.fillRect(0, 0, 512, 660); g.fillStyle = '#c9982f'; g.fillRect(22, 22, 468, 616); g.fillStyle = '#1f3f33'; g.fillRect(34, 34, 444, 592);
    const flower = (x, y, r, c) => { g.fillStyle = '#4f7d4a'; g.fillRect(x - 1, y, 2, r * 3); g.fillStyle = c; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(x + Math.cos(i * 1.256) * r * 0.8, y + Math.sin(i * 1.256) * r * 0.8, r * 0.6, r * 0.45, i * 1.256, 0, TAU); g.fill(); } g.fillStyle = '#f2d27a'; g.beginPath(); g.arc(x, y, r * 0.35, 0, TAU); g.fill(); };
    for (let i = 0; i < 90; i++) flower(rnd(52, 460), rnd(52, 596), rnd(6, 11), ['#c8596a', '#e9dcc0', '#d9a441', '#7f9fd0'][i % 4]);
    g.fillStyle = '#1f3f33'; g.beginPath(); g.arc(256, 320, 172, 0, TAU); g.fill(); g.strokeStyle = '#c9982f'; g.lineWidth = 9; g.stroke(); g.font = '230px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🦄', 256, 332);
    g.globalAlpha = 0.13; for (let y = 0; y < 660; y += 4) { g.fillStyle = y % 8 ? '#000' : '#fff'; g.fillRect(0, y, 512, 2); }      // the weave
  });

  // the bell on the wall, over the gate
  // (its frame stands on the two parapets, so you ride under it)
  for (const s of [-1, 1]) { const z = -Am + s * 1.95; put(G, WOOD, box(0.26, 4.6, 0.26), 0, wk + 2.3, z); put(G, WOOD, box(0.16, 1.2, 0.16), 0, wk + 4.1, z - s * 0.4, 0, -s * 0.8); } put(G, WOOD, box(0.3, 0.3, 4.5), 0, wk + 4.7, -Am); put(G, BLUE, box(1.5, 0.1, 5), -0.5, wk + 5.2, -Am, 0, 0, 0.5); put(G, BLUE, box(1.5, 0.1, 5), 0.5, wk + 5.2, -Am, 0, 0, -0.5);
  const bell = new THREE.Group(); bell.position.set(X, Y + wk + 4.5, Z - Am); { const pr = [[0.02, 0], [0.16, -0.02], [0.24, -0.14], [0.28, -0.42], [0.36, -0.66], [0.5, -0.84], [0.46, -0.84], [0.3, -0.64]].map(a => new THREE.Vector2(...a)); const m = new THREE.Mesh(new THREE.LatheGeometry(pr, 24), new THREE.MeshStandardMaterial({ color: 0xb98a3a, metalness: 0.75, roughness: 0.35, side: THREE.DoubleSide })); m.castShadow = true; bell.add(m); } scene.add(bell);

  // the lap: flower arches on the lawn outside the walls, clockwise from the gate
  const ARCH = [300, 330, 0, 30, 60, 90, 120, 150, 180, 210, 240].map((d) => { const a = d * RAD, r = d % 60 ? 61 : 68.5; return { a, x: Math.cos(a) * r, z: Math.sin(a) * r }; });
  ARCH.forEach((p, i) => { p.y = W.rockH(X + p.x, Z + p.z) - Y; const c = Math.cos(p.a), s = Math.sin(p.a); for (const u of [-2.7, 2.7]) { const x = p.x + c * u, z = p.z + s * u, y = W.rockH(X + x, Z + z) - Y; put(G, CREAM, cyl(0.09, 0.11, 3.4, 8), x, y + 1.65, z); round(x, z, 0.14, y, 3.4); }
    for (let k = 0; k < 34; k++) { const t = k / 33 * Math.PI, u = Math.cos(t) * 2.7, h = 3.2 + Math.sin(t) * 1.3; put(G, k % 3 ? [0x3f6b35, 0x4d7d3d][k % 2] : [0xe2557a, 0xf3ead6, 0xf0b93a][(k / 3 + i) % 3 | 0], ball(k % 3 ? 0.2 : 0.17, 6), p.x + c * u + rnd(-0.05, 0.05), p.y + h, p.z + s * u + rnd(-0.1, 0.1)); } });
  const START = { x: 7.5, z: -60 }; put(G, WOOD, cyl(0.08, 0.1, 2.4, 7), START.x, 1.2, START.z); put(G, CREAM, box(1.7, 0.95, 0.08), START.x, 2, START.z); put(G, RED, box(1.7, 0.16, 0.1), START.x, 2.5, START.z); for (let i = 0; i < 3; i++) put(G, [0xe2557a, 0xf0b93a, 0x4d7d3d][i], new THREE.TorusGeometry(0.2, 0.05, 6, 14), START.x - 0.5 + i * 0.5, 2, START.z - 0.07);
  round(START.x, START.z, 0.16, 0, 2.5);

  // ------------------------------------------------------------------ into the scene
  const stoneM = SC.faced(SC.tex('assets/build/stone_diff.jpg'), 3.2); stoneM.color.setRGB(2.1, 1.95, 1.7);
  const paintM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }), glowM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
  glowM.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vColor * 0.85;'); };
  const mesh = (list, mat, cast = true) => { const m = new THREE.Mesh(mergeGeometries(list), mat); m.position.set(X, Y, Z); m.castShadow = cast; m.receiveShadow = true; scene.add(m); return m; };
  mesh(S, stoneM); mesh(T, paintM); mesh(G, paintM); mesh(L, glowM, false);
  const hedgeM = new THREE.MeshStandardMaterial({ map: leafTex, roughness: 0.95, color: 0xd8e8c8 }), hm = mergeGeometries(hedge), hp = hm.attributes.position, hn = hm.attributes.normal, hu = hm.attributes.uv;
  for (let i = 0; i < hp.count; i++) { const ax = Math.abs(hn.getX(i)) > 0.5, up = hn.getY(i) > 0.5; hu.setXY(i, (ax ? hp.getZ(i) : hp.getX(i)) / 1.1, (up ? hp.getZ(i) : hp.getY(i)) / 1.1); }
  const near = [mesh([hm], hedgeM), mesh(IS, stoneM), mesh(I, paintM)];
  for (const [g, map, x, y, z] of [[new THREE.PlaneGeometry(11.6, 13.6).rotateX(-Math.PI / 2), strawTex, -21, 0.03, 14.4], [new THREE.PlaneGeometry(3.9, 5), tapTex, 9, 2.52, 22.2]]) { const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, roughness: 1, side: THREE.DoubleSide })); m.position.set(X + x, Y + y, Z + z); if (y > 1) m.rotation.y = Math.PI; m.receiveShadow = true; scene.add(m); near.push(m); }
  const door = new THREE.Mesh(mergeGeometries(bars), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.35 })); door.position.set(X + 21, Y, Z + 7.4); door.castShadow = true; scene.add(door); near.push(door);
  // the paving inside the walls
  const pave = SC.tex('assets/build/stone_diff.jpg'); pave.repeat.set(0.28, 0.28);
  const yard = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([0, 1, 2, 3, 4, 5].map(i => { const [x, z] = vtx(i * 60 * RAD, A1 - 0.5); return new THREE.Vector2(x, -z); }))).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: pave, color: 0xd6cbb6, roughness: 0.95 }));
  yard.position.set(X, Y + 0.01, Z); yard.receiveShadow = true; scene.add(yard);
  {   // the lawn outside them: the same scanned turf as the fields, down over the lip of the cliff, with a worn way to the gate
    const NA = 300, NR = 18, pos = [], tint = [], mix = [], uv = [], idx = [], path = (x, z) => z < -40 ? 1 - clamp((Math.abs(x + 1.5 * Math.sin(z * 0.16) * smooth(clamp((-z - 48) / 10, 0, 1))) - 2 - 3 * (1 - smooth(clamp((-z - 46) / 4, 0, 1)))) / 2, 0, 1) : 0;
    for (let i = 0; i <= NA; i++) {
      const a = i / NA * TAU, c = Math.cos(a), s = Math.sin(a), e = W.rockEdge(a), r0 = (A1 - 0.8) / W.castleHex(c, s);
      for (let j = 0; j <= NR + 2; j++) { const r = j <= NR ? lerp(r0, e - 0.02, j / NR) : e + (j - NR) * 0.35, x = c * r, z = s * r, p = path(x, z), y = j <= NR ? W.rockH(X + x, Z + z) : Y - (j - NR) * 0.5; pos.push(X + x, y, Z + z); uv.push(0, 0); tint.push(1, 1, 1, 1); mix.push(1 - p, p, 0, 0); if (i < NA && j < NR + 2) { const k = i * (NR + 3) + j; idx.push(k, k + NR + 3, k + 1, k + 1, k + NR + 3, k + NR + 4); } }
    }
    const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); f('position', pos, 3); f('uv', uv, 2); f('tint', tint, 4); f('mix4', mix, 4); g.setIndex(idx); g.computeVertexNormals();
    if (g.attributes.normal.getY(NR * 2) < 0) { idx.reverse(); g.setIndex(idx); g.computeVertexNormals(); }
    const m = new THREE.Mesh(g, W.groundPBR); m.receiveShadow = true; scene.add(m);
  }

  // ------------------------------------------------------------------ sounds
  function tone(f, when = 0, len = 0.3, peak = 0.18, type = 'sine') {
    const A = SU.audio; if (!A.audioOk()) return;
    const t = A.ctx.currentTime + 0.01 + when, o = A.ctx.createOscillator(), g = A.ctx.createGain();
    o.type = type; o.frequency.value = f; A.env(g, t, peak, 0.008, len); o.connect(g).connect(A.out); o.start(t); o.stop(t + len + 0.1);
  }
  const fanfare = () => [[392, 0], [523, 0.16], [659, 0.32], [784, 0.48], [659, 0.72], [784, 0.86]].forEach(([f, t], i) => { tone(f, t, i > 4 ? 0.9 : 0.2, 0.09, 'sawtooth'); tone(f / 2, t, i > 4 ? 0.9 : 0.2, 0.06, 'triangle'); });
  const dong = () => [[196, 0.3, 3.5], [392, 0.16, 2.6], [466, 0.1, 2], [588, 0.08, 1.5], [784, 0.05, 1]].forEach(([f, p, l]) => tone(f, 0, l, p));

  // ------------------------------------------------------------------ the five golden keys
  const KEYS = [
    { x: MZ.x, z: MZ.z, y: 0, hint: 'Au cœur du labyrinthe de haies' }, { x: 41.5, z: 1, y: wk, hint: 'Tout en haut, sur les remparts' }, { x: -19, z: 19.6, y: 0, hint: 'Au fond des écuries royales' },
    { x: 9, z: 26.4, y: 0, hint: 'Derrière une tapisserie…' }, { x: 2, z: 74, y: 0, hint: 'Dehors, tout au bout du rocher' }];
  const found = new Set((SU.store.get('castle.keys', []) || []).filter(i => KEYS[i])), keyG = (() => { const g = [new THREE.TorusGeometry(0.2, 0.055, 8, 20).translate(0, 0.42, 0), cyl(0.05, 0.05, 0.75, 8).translate(0, -0.14, 0), box(0.24, 0.07, 0.07).translate(0.12, -0.45, 0), box(0.17, 0.07, 0.07).translate(0.1, -0.3, 0)]; return mergeGeometries(g); })();
  const goldM = new THREE.MeshStandardMaterial({ color: 0xffc23a, metalness: 0.55, roughness: 0.28, emissive: 0xa86a00, emissiveIntensity: 0.6 });
  KEYS.forEach((k, i) => { const m = k.m = new THREE.Mesh(keyG, goldM); m.position.set(X + k.x, W.groundH(X + k.x, Z + k.z) + k.y + 1.5, Z + k.z); k.wy = m.position.y; m.castShadow = true; m.visible = !found.has(i); scene.add(m); near.push(m); });
  let crowned = SU.store.get('castle.crown', false), opened = false, doorK = 0;
  const openDoor = (now) => { if (opened) return; opened = true; W.blocks.splice(W.blocks.indexOf(doorBlock), 1); if (now) doorK = 1; };
  if (found.size === KEYS.length) openDoor(true);
  function take(i) {
    found.add(i); SU.store.set('castle.keys', [...found]); KEYS[i].m.visible = false; tone(880, 0, 0.2, 0.14); tone(1175, 0.1, 0.2, 0.14); tone(1568, 0.2, 0.5, 0.14);
    if (found.size < KEYS.length) SU.toast(`🗝️ Clé d'or ${found.size} sur ${KEYS.length} !`, 'good');
    else { SU.toast('🗝️ Les cinq clés ! La salle du trésor s\'ouvre, à droite du donjon.', 'good'); setTimeout(fanfare, 500); openDoor(false); }
  }

  // ------------------------------------------------------------------ the crown
  const crownG = (() => { const g = [new THREE.CylinderGeometry(0.118, 0.11, 0.05, 20, 1, true)]; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, c = cone(0.03, 0.1, 5); c.translate(Math.cos(a) * 0.115, 0.065, Math.sin(a) * 0.115); g.push(c); } return mergeGeometries(g.map(q => q.index ? q.toNonIndexed() : q)); })(), crownM = new THREE.MeshStandardMaterial({ color: 0xffc23a, metalness: 0.6, roughness: 0.25, emissive: 0x7a4a00, emissiveIntensity: 0.5, side: THREE.DoubleSide });
  const crown = new THREE.Mesh(crownG, crownM), prize = new THREE.Mesh(crownG, crownM); crown.position.set(0, 0.105, 0); crown.scale.setScalar(1.1); prize.scale.setScalar(2.2); prize.position.set(X + 21, Y + 1.62, Z + 18.2); scene.add(prize); near.push(prize);
  const wear = () => { const h = SU.player?.headG; if (!crowned || !h) { crown.removeFromParent(); return; } if (crown.parent !== h) h.add(crown); prize.visible = false; };

  // ------------------------------------------------------------------ fireworks over the keep
  const FN = 1100, fg = new THREE.BufferGeometry(), fa = new Float32Array(FN * 4), fc = new Float32Array(FN * 3);
  for (let i = 0; i < FN; i++) { const b = i % 10, u = rnd(-1, 1), a = rnd(TAU), r = Math.sqrt(1 - u * u) * rnd(0.85, 1); fa.set([Math.cos(a) * r, u, Math.sin(a) * r, b], i * 4); col.setHSL([0.02, 0.13, 0.58, 0.34, 0.8][b % 5], 0.95, 0.6); fc.set([col.r, col.g, col.b], i * 3); }
  fg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FN * 3), 3)); fg.setAttribute('a', new THREE.BufferAttribute(fa, 4)); fg.setAttribute('c', new THREE.BufferAttribute(fc, 3));
  const FU = { t: { value: 99 }, px: { value: 800 } }, fire = new THREE.Points(fg, new THREE.ShaderMaterial({ uniforms: FU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 a; attribute vec3 c; uniform float t, px; varying vec3 vC; void main(){ float b = a.w, s = t - b * 0.75 - 0.2, k = clamp(s / 2.2, 0.0, 1.0);
      vec3 p = vec3(${X.toFixed(1)} + sin(b * 2.4) * 26.0, ${(Y + 62).toFixed(1)} + 9.0 * sin(b * 4.1), ${(Z - 6).toFixed(1)} + cos(b * 3.3) * 20.0) + a.xyz * 15.0 * (1.0 - pow(1.0 - k, 3.0)) - vec3(0.0, 7.0 * k * k, 0.0);
      vC = c * (s < 0.0 || k >= 1.0 ? 0.0 : 1.0 - k); vec4 mv = viewMatrix * vec4(p, 1.0); gl_PointSize = s < 0.0 || k >= 1.0 ? 0.0 : clamp(px * 0.9 / -mv.z, 2.0, 16.0); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(vC * (1.0 - d * 1.7) * 3.0, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); fire.frustumCulled = false; fire.visible = false; scene.add(fire);
  function fireworks() { FU.t.value = 0; FU.px.value = SU.renderer.domElement.height; fire.visible = true; for (let b = 0; b < 10; b++) { const A = SU.audio; if (A.audioOk()) A.noiseHit(A.ctx.currentTime + 0.3 + b * 0.75, { type: 'lowpass', freq: 420, peak: 0.45, decay: 0.7 }); } }

  // ------------------------------------------------------------------ two knights on guard (built the first time you come near)
  const guards = [{ x: 4.6, z: -50.5, yaw: Math.PI + 0.35, c: 0x35507c }, { x: 3.4, z: 17.6, yaw: Math.PI + 0.3, c: 0xa3262b }];
  function buildGuards() {
    const steel = new THREE.MeshStandardMaterial({ color: 0xaab2bd, metalness: 0.7, roughness: 0.35 }), helm = mergeGeometries([new THREE.CylinderGeometry(0.135, 0.145, 0.24, 16).translate(0, 0.03, 0.01), new THREE.SphereGeometry(0.135, 16, 8, 0, TAU, 0, Math.PI / 2).translate(0, 0.15, 0.01)]);
    for (const g of guards) {
      const P = g.P = SU.buildPerson({ name: '', size: 1.06, jacket: g.c, hair: 0x2a2018, skin: 0xd9a98a, bun: false, bangs: false }); P.mode = 'free'; scene.add(P.group);
      const h = new THREE.Mesh(helm, steel); h.castShadow = true; P.headG.add(h); const slit = new THREE.Mesh(box(0.17, 0.018, 0.03), new THREE.MeshBasicMaterial({ color: 0x0b0c0e })); slit.position.set(0, 0.06, 0.145); h.add(slit); const pl = new THREE.Mesh(cone(0.05, 0.32, 8), new THREE.MeshStandardMaterial({ color: g.c })); pl.position.set(0, 0.38, -0.03); pl.rotation.x = -0.3; h.add(pl);
      P.x = X + g.x; P.z = Z + g.z; P.y = Y + 1; P.yaw = g.yaw; SU.actions.placeFree(P); SU.poseStanding(P, 0, 0.1, null);
      const sp = new THREE.Mesh(mergeGeometries([cyl(0.022, 0.022, 2.5, 7).translate(0, 1.25, 0), cone(0.06, 0.34, 6).translate(0, 2.65, 0)]), steel); sp.position.set(-0.42, 0, 0.12); sp.castShadow = true; P.group.add(sp);
      round(g.x, g.z, 0.35, 0, 2);
    }
  }

  // ------------------------------------------------------------------ what there is to do
  const M = { x: 0, y: 0, z: 0 }, here = (y) => { SU.personPos(M); return Math.abs((M.y ?? 0) - Y - y) < 2; }, spot = (x, z) => ({ x: X + x, z: Z + z }), ALL = ['free', 'lead', 'ride'];
  const lap = { on: false, k: 0, t: 0, px: 0, pz: 0 }, secs = (t) => `${t.toFixed(1).replace('.', ',')} s`;
  function quest() {
    const P = SU.ui.panel({ title: '🏰 Les secrets du château' }), best = SU.store.get('castle.lap', null), line = (ok, t, s = '') => `<div style="display:flex;gap:10px;align-items:baseline;padding:7px 0;border-bottom:1px solid #e9dfc8"><span>${ok ? '✅' : '⬜'}</span><span><b>${t}</b>${s ? `<br><small style="opacity:.75">${s}</small>` : ''}</span></div>`;
    P.body.innerHTML = `<p style="margin-top:0">« Bienvenue, cavalier ! Cinq clés d'or sont cachées ici. Trouve-les, et la salle du trésor s'ouvrira. »</p>` + KEYS.map((k, i) => line(found.has(i), `Clé ${i + 1}`, k.hint)).join('')
      + line(crowned, 'Le trésor', found.size < KEYS.length ? 'La porte dorée, à droite du donjon' : 'La porte est ouverte !') + line(SU.store.get('castle.bell', false), 'Sonner la cloche', 'Au-dessus de la porte. La rampe est derrière le donjon.') + line(best != null, 'Le tour du château à cheval', best != null ? `Ton record : ${secs(best)}` : 'Passe sous les onze arches de fleurs. Départ : le panneau devant la porte.');
    SU.ui.say('Bienvenue, cavalier ! Cinq clés d\'or sont cachées dans le château.');
  }
  SU.interact.add({ id: 'castle-guard', label: 'Parler au chevalier', icon: '🛡️', pos: spot(4.6, -50.5), radius: 4, modes: ALL, when: () => here(0), action: quest });
  SU.interact.add({ id: 'castle-guard2', label: 'Parler à la garde', icon: '🛡️', pos: spot(3.4, 17.6), radius: 2, modes: ALL, when: () => here(0), action: quest });
  SU.interact.add({ id: 'castle-throne', label: 'Monter sur le trône', icon: '👑', pos: spot(0, 20.6), radius: 1.9, modes: ['free'], when: () => here(0.4), action: () => { fanfare(); const n = SU.player.look?.name; SU.toast(`👑 Vive ${n ? `${n}, souverain` : 'le souverain'} du château !`, 'good'); } });
  const FOOD = ['🍗 Mmm, du poulet rôti !', '🍎 Une pomme bien croquante !', '🎂 Une part de gâteau à la crème !', '🧀 Un bon morceau de fromage !']; let bite = 0;
  for (const s of [-1, 1]) SU.interact.add({ id: 'castle-feast' + s, label: 'Goûter au banquet', icon: '🍗', pos: () => { SU.personPos(M); return { x: X + s * 9, z: clamp(M.z, Z + 8.5, Z + 16.7) }; }, radius: 2.2, modes: ['free', 'lead'], when: () => here(0), action: () => { SU.toast(FOOD[bite++ % FOOD.length], 'good'); SU.audio.munch?.(); } });
  let ring = 0;
  SU.interact.add({ id: 'castle-bell', label: 'Sonner la cloche', icon: '🔔', pos: spot(0, -Am), radius: 3.2, modes: ALL, when: () => here(wk), action: () => { ring = 1; dong(); if (!SU.store.get('castle.bell', false)) { SU.store.set('castle.bell', true); SU.toast('🔔 Dong ! Toute la baie t\'a entendu !', 'good'); } } });
  SU.interact.add({ id: 'castle-door', label: () => `Porte du trésor : ${found.size} clé${found.size > 1 ? 's' : ''} sur ${KEYS.length}`, icon: '🗝️', pos: spot(21, 6), radius: 3, modes: ALL, when: () => !opened && here(0), action: quest });
  SU.interact.add({ id: 'castle-chest', label: () => crowned ? 'Enlever la couronne' : 'Ouvrir le coffre', icon: '👑', pos: spot(21, 17), radius: 2.4, modes: ALL, when: () => opened && here(0), action: () => { crowned = !crowned; SU.store.set('castle.crown', crowned); prize.visible = !crowned; wear(); if (crowned) { fanfare(); fireworks(); SU.toast('👑 La couronne est à toi ! Regarde le ciel !', 'good'); } } });
  SU.interact.add({ id: 'castle-lap', label: () => lap.on ? 'Arrêter le tour' : 'Faire le tour du château', icon: '🏇', pos: spot(START.x - 2, START.z), radius: 5, modes: ['ride'], when: () => here(0), action: () => { lap.on = !lap.on; lap.k = 0; lap.t = -1; lap.from = SU.st.rootY; SU.toast(lap.on ? '🏇 Passe sous les arches, l\'une après l\'autre. Le temps part à la première !' : 'Tour arrêté', 'info'); } });
  // an arrow over the next arch
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.2, 4).rotateX(Math.PI), goldM); arrow.visible = false; scene.add(arrow);
  function runLap(dt, time) {
    const s = SU.st; if (lap.on && (SU.player?.mode !== 'ride' || Math.hypot(s.x - X, s.z - Z) > 110)) { lap.on = false; SU.toast('Tour arrêté', 'info'); }
    arrow.visible = lap.on; if (!lap.on) return;
    if (lap.t >= 0) lap.t += dt;
    const a = ARCH[lap.k], rx = s.x - X, rz = s.z - Z, c = Math.cos(a.a), n = Math.sin(a.a);
    arrow.position.set(X + a.x, Y + a.y + 5.6 + 0.3 * Math.sin(time * 4), Z + a.z); arrow.rotation.y = time * 2;
    // side: which side of the arch you are on, going round; across: how far from its middle
    const side = -(rx - a.x) * n + (rz - a.z) * c, was = -(lap.px - a.x) * n + (lap.pz - a.z) * c, across = (rx - a.x) * c + (rz - a.z) * n; lap.px = rx; lap.pz = rz;
    if (was < 0 && side >= 0 && side - was < 3 && Math.abs(across) < 2.7 && s.rootY - Y < 4) {
      if (lap.t < 0) lap.t = 0; lap.k++; tone(620 + lap.k * 50, 0, 0.18, 0.12);
      if (lap.k === ARCH.length) { const b = SU.store.get('castle.lap', null), rec = b == null || lap.t < b; if (rec) SU.store.set('castle.lap', +lap.t.toFixed(1)); lap.on = false; arrow.visible = false; fanfare(); SU.toast(`🏁 Tour du château en ${secs(lap.t)}${b == null ? ' !' : rec ? ' · nouveau record !' : ` · ton record : ${secs(b)}`}`, 'good'); }
      else SU.toast(`Arche ${lap.k} sur ${ARCH.length}`, 'good');
    }
  }

  let seen = SU.store.get('castle.seen', false);
  for (const m of near) m.userData.on = true;
  const show = (on) => { for (const m of near) { if (!on) { if (m.visible) { m.userData.was = true; m.visible = false; } } else if (m.userData.was) { m.userData.was = false; m.visible = true; } } if (on && !guards[0].P) buildGuards(); for (const g of guards) if (g.P) g.P.group.visible = on; if (!on) { lap.on = false; arrow.visible = false; } };
  show(false);
  SU.onUpdate((dt, time) => {
    SU.personPos(M); const px = M.x - X, pz = M.z - Z;
    KEYS.forEach((k, i) => { if (found.has(i)) return; k.m.rotation.y = time * 1.6 + i; k.m.position.y = k.wy + 0.12 * Math.sin(time * 2 + i); if (Math.hypot(px - k.x, pz - k.z) < 1.9 && Math.abs((M.y ?? 0) - (k.wy - 1.5)) < 1.6) take(i); });
    if (opened && doorK < 1) doorK = Math.min(1, doorK + dt / 2.5); door.position.y = Y + smooth(doorK) * 4.7;
    if (ring > 0.01) { ring *= Math.exp(-0.5 * dt); bell.rotation.z = Math.sin(time * 4.2) * 0.55 * ring; }
    if (fire.visible) { FU.t.value += dt; if (FU.t.value > 11) fire.visible = false; }
    if (prize.visible) prize.rotation.y = time * 0.6;
    for (const g of guards) if (g.P && Math.hypot(px - g.x, pz - g.z) < 45) SU.poseStanding(g.P, 0, dt, null);
    runLap(dt, time);
    if (!seen && !SU.st.fly && Math.hypot(px, pz) < C.r && Math.abs((M.y ?? 0) - Y) < 3) { seen = true; SU.store.set('castle.seen', true); SU.toast('🏰 Tu as découvert le château de la baie ! Va voir le chevalier à la porte.', 'good'); }
  }, { near: { x: X, z: Z, r: 170 }, onRange: show });
  SU.onUpdate(wear, { hz: 2 });

  SU.features.castle = { keys: KEYS, found, arches: ARCH, lap, blocks: W.blocks, quest, fireworks, open: () => openDoor(false), take, get crowned() { return crowned; } };
}
