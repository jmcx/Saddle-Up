// Sun Island: the other country, east of the strait. The core (index.html) owns the sea, the island's ground and colours, its light
// and the three animals that live there (ISLE_HOMES); this module builds what stands on it:
//   the ranch (white walls, red tiles, an open shelter for the three, a house, a corral, a wind pump), a lighthouse on the west cape,
//   palms, acacias, cacti and red rocks, flamingos in the lagoon, turtles on the beach, dolphins in the strait and wild zebras.
// Everything static is one merged mesh with vertex colours; plants and animals are one InstancedMesh per kind.
import { makeAnimal } from './pasture/rig.js';

export function init(SU) {
  const { THREE, scene, mergeGeometries, util: { clamp, lerp, damp, smooth, TAU } } = SU, W = SU.world, I = W.ISLE, SEA = W.SEA;
  if (!I || !SEA) return;
  const { scan, scatterLOD } = SU;
  const V3 = THREE.Vector3, FX = I.x + I.farm.x, FZ = I.z + I.farm.z, FY = I.farm.y;
  const col = new THREE.Color(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new V3(), sc = new V3(), UP = new V3(0, 1, 0), eu = new THREE.Euler();
  let seed = 20261;
  const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
  const isleD = (x, z) => W.coastD(I, x, z);
  const dFarm = (x, z) => Math.hypot(x - FX, z - FZ), dLagoon = (x, z) => Math.hypot(x - I.x - I.lagoon.x, z - I.z - I.lagoon.z), dHill = (x, z) => Math.hypot(x - I.x - I.hill.x, z - I.z - I.hill.z);

  // ------------------------------------------------------------------ geometry with baked colours
  // paint(g, colour, shade): a colour attribute for the whole geometry; shade(x, y, z) scales it per vertex
  const paint = (g, hex, shade) => {
    if (g.index) g = g.toNonIndexed();
    const p = g.attributes.position, a = new Float32Array(p.count * 3); col.set(hex);
    for (let i = 0; i < p.count; i++) { const k = shade ? shade(p.getX(i), p.getY(i), p.getZ(i)) : 1; a[i * 3] = col.r * k; a[i * 3 + 1] = col.g * k; a[i * 3 + 2] = col.b * k; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(p.count * 2), 2));
    return g;
  };
  const at = (g, x, y, z, ry = 0, rx = 0, rz = 0) => { if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); return g.translate(x, y, z); };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (r0, r1, h, n = 10) => new THREE.CylinderGeometry(r0, r1, h, n), ball = (r, a = 10, b = 7) => new THREE.SphereGeometry(r, a, b);
  const merged = (list, mat, cast = true) => { const m = new THREE.Mesh(mergeGeometries(list), mat); m.castShadow = cast; m.receiveShadow = true; return m; };
  const baked = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const leafy = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  // what is built wears scanned materials (assets/build): each piece is sorted by its colour into plaster, clay tiles, planks or
  // stone, and mapped in metres from whichever way each face looks (tiles always run down the slope of a roof)
  const KIND = new Map(), REP = { plaster: 0.45, tiles: 0.42, planks: 0.8, stone: 0.5 }, TINT = { plaster: 0.96, tiles: 1.0, planks: 0.9, stone: 1.0 };
  const boxUV = (g, k) => {
    const p = g.attributes.position, uv = g.attributes.uv, a = new V3(), b = new V3(), c = new V3();
    for (let t = 0; t < p.count; t += 3) {                       // one way of looking per triangle (the pieces are not indexed)
      a.fromBufferAttribute(p, t); b.fromBufferAttribute(p, t + 1).sub(a); c.fromBufferAttribute(p, t + 2).sub(a); b.cross(c).normalize();
      const ax = Math.abs(b.x), ay = Math.abs(b.y), az = Math.abs(b.z);
      for (let i = t; i < t + 3; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        if (ay > 0.55) ax > az ? uv.setXY(i, z * k, x * k * Math.sign(b.x)) : uv.setXY(i, x * k, -z * k * Math.sign(b.z || 1));
        else if (ax > az) uv.setXY(i, z * k, y * k); else uv.setXY(i, x * k, y * k);
      }
    }
    return g;
  };
  const built = (P, x, y, z) => {
    const by = {}; for (const g of P) (by[g.userData.kind ?? ''] ??= []).push(g);
    for (const kind in by) {
      const mat = kind ? new THREE.MeshStandardMaterial({ ...scan.pbr('assets/build/' + kind, 1), vertexColors: true }) : baked;
      if (kind) by[kind].forEach(g => boxUV(g, REP[kind]));
      const m = merged(by[kind], mat); m.position.set(x, y, z); scene.add(m);
    }
  };
  const put = (P, painted) => (g, hex, ...pos) => {              // painted: colours that are paint on plaster (they keep their colour)
    g = at(g, ...pos); const kind = KIND.get(hex) ?? (painted?.includes(hex) ? 'plaster' : undefined);
    if (!kind) { P.push(paint(g, hex)); return; }
    const dark = hex === C.woodD || hex === C.tileD ? 0.62 : 1; if (KIND.has(hex)) col.setScalar(TINT[kind] * dark); else col.set(hex);
    g = paint(g, col.getHex()); g.userData.kind = kind; P.push(g);
  };
  const C = { wall: 0xf3ead9, tile: 0xb5532f, tileD: 0x9a4326, wood: 0x7a5636, woodD: 0x4f3622, stone: 0xa39684, blue: 0x2f6fa8, water: 0x3f8fa8, hay: 0xd6b558, iron: 0x7d8288, red: 0xc23a2e, glass: 0xfff3b8 };

  for (const [k, kind] of [['wall', 'plaster'], ['tile', 'tiles'], ['tileD', 'tiles'], ['wood', 'planks'], ['woodD', 'planks'], ['stone', 'stone']]) KIND.set(C[k], kind);

  // ------------------------------------------------------------------ the ranch (metres from its middle; +z is north)
  {
    const P = [], add = put(P);
    const solid = (x0, x1, z0, z1) => W.walls.push({ minX: FX + x0, maxX: FX + x1, minZ: FZ + z0, maxZ: FZ + z1 });
    const post = (x, z, r = 0.16, h = Infinity) => W.colliders.push({ type: 'post', x: FX + x, z: FZ + z, y: FY, r, h });
    // the open shelter: back wall to the north, three standings open to the south
    add(box(26.4, 3.3, 0.4), C.wall, 0, 1.65, 20.2); solid(-13.2, 13.2, 20, 20.4);
    for (const x of [-13, 13]) { add(box(0.4, 3.3, 6.6), C.wall, x, 1.65, 17.1); solid(x - 0.2, x + 0.2, 13.8, 20.4); }
    for (const x of [-4, 4]) { add(box(0.25, 1.5, 5), C.wall, x, 0.75, 17.7); add(box(0.32, 0.1, 5.05), C.tile, x, 1.55, 17.7); solid(x - 0.13, x + 0.13, 15.2, 20.2); }
    for (const x of [-13, -4, 4, 13]) { add(box(0.28, 3.0, 0.28), C.woodD, x, 1.5, 13.4); post(x, 13.4, 0.2); }
    add(box(26.8, 0.24, 0.3), C.woodD, 0, 3.05, 13.4);
    add(box(27.6, 0.16, 8.6), C.tile, 0, 3.72, 16.6, 0, -0.17);                         // the roof slopes down to the front
    for (const x of [-8, 0, 8]) { add(box(1.4, 0.5, 0.5), C.wood, x + 2.6, 0.55, 19.6); add(box(1.25, 0.06, 0.38), C.water, x + 2.6, 0.79, 19.6); add(box(1.1, 0.6, 0.8), C.hay, x - 2.6, 0.3, 19.4); }
    // the house
    const HX = -23, HZ = -10;
    add(box(9, 3.5, 7), C.wall, HX, 1.75, HZ); solid(HX - 4.5, HX + 4.5, HZ - 3.5, HZ + 3.5);
    add(new THREE.ConeGeometry(7.4, 2.3, 4), C.tile, HX, 4.65, HZ, Math.PI / 4); P[P.length - 1].scale(1, 1, 0.82).translate(0, 0, HZ * 0.18);
    add(box(0.7, 1.3, 0.7), C.wall, HX + 2.2, 5.0, HZ - 1); add(box(0.9, 0.14, 0.9), C.tile, HX + 2.2, 5.7, HZ - 1);
    add(box(0.12, 2.1, 1.1), C.blue, HX + 4.52, 1.05, HZ + 0.2);
    for (const z of [-2.2, 2.4]) { add(box(0.1, 1.0, 0.9), C.glass, HX + 4.5, 1.9, HZ + z); for (const s of [-1, 1]) add(box(0.12, 1.1, 0.42), C.blue, HX + 4.54, 1.9, HZ + z + s * 0.68); }
    for (const x of [-2.4, 2.4]) { add(box(0.9, 1.0, 0.1), C.glass, HX + x, 1.9, HZ + 3.5); for (const s of [-1, 1]) add(box(0.42, 1.1, 0.12), C.blue, HX + x + s * 0.68, 1.9, HZ + 3.54); }
    add(box(2.4, 0.45, 0.6), C.wood, HX + 5.1, 0.42, HZ - 2.3); add(box(2.4, 0.5, 0.1), C.wood, HX + 4.85, 0.9, HZ - 2.3);   // bench
    for (const z of [1.7, -1.2]) { add(cyl(0.34, 0.26, 0.5, 10), C.tile, HX + 5.2, 0.25, HZ + z); add(ball(0.42, 8, 6), 0x5f8a3d, HX + 5.2, 0.75, HZ + z); }
    // the gateway on the track up from the beach
    const GXl = -33, GZ = 10;
    for (const s of [-1, 1]) { add(box(1, 4.2, 1), C.wall, GXl, 2.1, GZ + s * 3.2); add(box(1.25, 0.2, 1.25), C.tile, GXl, 4.3, GZ + s * 3.2); post(GXl, GZ + s * 3.2, 0.62); }
    add(box(0.7, 0.8, 7.4), C.wall, GXl, 4.75, GZ); add(box(0.95, 0.18, 7.8), C.tile, GXl, 5.24, GZ);
    // a low wall either side of the gateway
    for (const [z0, z1] of [[GZ + 3.7, GZ + 14], [GZ - 14, GZ - 3.7]]) { add(box(0.45, 1.0, z1 - z0), C.wall, GXl, 0.5, (z0 + z1) / 2); add(box(0.6, 0.1, z1 - z0), C.tile, GXl, 1.05, (z0 + z1) / 2); solid(GXl - 0.23, GXl + 0.23, z0, z1); }
    // the corral: a round pen of posts and two rails, open towards the yard
    const CX = 17, CZ = -13, CR = 9.5;
    for (let i = 0; i < 30; i++) {
      const a = i / 30 * TAU; if (Math.abs(a - Math.PI * 0.75) < 0.2) continue;
      add(cyl(0.085, 0.1, 1.45, 7), C.wood, CX + Math.cos(a) * CR, 0.72, CZ + Math.sin(a) * CR); post(CX + Math.cos(a) * CR, CZ + Math.sin(a) * CR, 0.5, 1.25);
    }
    for (const y of [0.62, 1.18]) add(new THREE.TorusGeometry(CR, 0.05, 5, 60, TAU - 0.5), C.wood, CX, y, CZ, -(Math.PI * 0.75 + 0.25), Math.PI / 2);
    // the well and the drinking trough
    add(cyl(1.0, 1.0, 0.9, 16), C.stone, 3, 0.45, -1); add(cyl(0.82, 0.82, 0.06, 16), C.water, 3, 0.8, -1); post(3, -1, 1.05);
    for (const s of [-1, 1]) add(box(0.14, 2.3, 0.14), C.woodD, 3 + s * 0.95, 1.15, -1);
    add(new THREE.ConeGeometry(1.5, 0.7, 4), C.tile, 3, 2.6, -1, Math.PI / 4); add(cyl(0.07, 0.07, 1.9, 6), C.woodD, 3, 2.05, -1, 0, 0, Math.PI / 2);
    add(box(3, 0.55, 0.8), C.wood, 9, 0.4, 8); add(box(2.8, 0.06, 0.62), C.water, 9, 0.66, 8); solid(7.5, 10.5, 7.6, 8.4);
    // hay bales, barrels and a cart
    for (const [x, y, z, r] of [[-11, 0.35, 11, 0.2], [-11, 0.35, 9.7, -0.1], [-10.9, 1.05, 10.4, 0.5]]) add(box(1.3, 0.7, 0.8), C.hay, x, y, z, r);
    solid(-11.8, -10.2, 9.2, 11.6);
    for (const [x, z] of [[12, 11], [12.9, 11.5]]) { add(cyl(0.38, 0.33, 0.95, 12), C.wood, x, 0.48, z); post(x, z, 0.4); }
    add(box(2.6, 0.14, 1.4), C.wood, -6, 0.75, -20, 0.5); for (const s of [-1, 1]) add(cyl(0.55, 0.55, 0.1, 14), C.woodD, -6 + s * 0.42, 0.55, -20 + s * 0.75, 0.5, 0, Math.PI / 2);
    post(-6, -20, 1.3);
    // the wind pump's tower (its wheel turns: see below)
    const WX = -19, WZ = 21, TH = 9;
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) add(cyl(0.05, 0.07, TH + 0.2, 5), C.iron, WX + sx * 0.55, TH / 2, WZ + sz * 0.55, 0, sz * 0.105, -sx * 0.105);
    for (const y of [2, 4.3, 6.6]) { const w = lerp(2.05, 0.35, y / TH); for (const s of [-1, 1]) { add(box(w, 0.05, 0.05), C.iron, WX, y, WZ + s * w / 2); add(box(0.05, 0.05, w), C.iron, WX + s * w / 2, y, WZ); } }
    add(box(0.5, 0.5, 0.9), C.iron, WX, TH + 0.1, WZ); add(box(0.04, 0.9, 1.5), C.red, WX, TH + 0.2, WZ + 1.6); add(cyl(0.03, 0.03, 1.4, 5), C.iron, WX, TH + 0.15, WZ + 0.9, 0, Math.PI / 2);
    add(cyl(0.9, 0.9, 1.0, 14), C.stone, WX + 2.6, 0.5, WZ - 0.5); add(cyl(0.75, 0.75, 0.05, 14), C.water, WX + 2.6, 0.95, WZ - 0.5); post(WX + 2.6, WZ - 0.5, 0.95); post(WX, WZ, 0.9);
    built(P, FX, FY, FZ);

    // the wheel: a ring of blades facing south (towards the yard)
    const B = [];
    for (let i = 0; i < 14; i++) { const g = box(0.34, 1.25, 0.03); g.rotateY(0.45); g.translate(0, 0.95, 0); g.rotateZ(i / 14 * TAU); B.push(paint(g, i % 2 ? 0xd9dde0 : 0xb9c0c6)); }
    B.push(paint(new THREE.TorusGeometry(1.5, 0.03, 5, 28), C.iron), paint(at(cyl(0.12, 0.12, 0.3, 8), 0, 0, 0, 0, Math.PI / 2), C.iron));
    const wheel = merged(B, leafy); wheel.position.set(FX + WX, FY + TH + 0.15, FZ + WZ - 0.6); scene.add(wheel);
    SU.onUpdate((dt) => { wheel.rotation.z -= dt * 1.7; }, { near: { x: FX, z: FZ, r: 110 } });

    // the name over the gateway
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 96; const g = cv.getContext('2d');
    g.fillStyle = '#f3ead9'; g.fillRect(0, 0, 512, 96); g.fillStyle = '#8a3a22'; g.font = 'bold 58px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Ranch du Soleil', 256, 52);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.78), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
    sign.position.set(FX + GXl - 0.36, FY + 4.75, FZ + GZ); sign.rotation.y = -Math.PI / 2; scene.add(sign);
  }

  // ------------------------------------------------------------------ the lighthouse on the west cape, and a signpost on the home shore
  const light = (() => {
    const a = Math.PI + 0.42; let r = 60; while (isleD(I.x + Math.cos(a) * r, I.z + Math.sin(a) * r) > 16 && r < 300) r += 1;
    const x = I.x + Math.cos(a) * r, z = I.z + Math.sin(a) * r, y = W.baseH(x, z), P = [], add = put(P, [C.red, 0xf6f1e6]);
    add(cyl(2.3, 2.6, 1.2, 18), C.stone, 0, 0.6, 0);
    for (let i = 0; i < 5; i++) add(cyl(1.75 - (i + 1) * 0.17, 1.75 - i * 0.17, 2.6, 18), i % 2 ? C.red : 0xf6f1e6, 0, 2.5 + i * 2.6, 0);
    add(cyl(1.5, 1.5, 0.2, 18), C.iron, 0, 14.3, 0); add(cyl(0.75, 0.75, 1.5, 12), C.glass, 0, 15.15, 0); add(new THREE.ConeGeometry(1.15, 1.1, 12), C.red, 0, 16.45, 0);
    add(box(0.9, 1.9, 0.2), C.blue, 0, 2.2, 2.42);
    built(P, x, y - 0.3, z);
    W.colliders.push({ type: 'tree', x, z, y, r: 2.7, h: Infinity });
    return { x, z, y };
  })();
  {
    // where the home shore faces the island: a post with an arrow that says where the island is
    let x = 120; const z = 20; while (W.baseH(x, z) > SEA.level + 2.6 && x < 260) x += 1;
    x -= 5; const y = W.baseH(x, z);
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const g = cv.getContext('2d');
    g.fillStyle = '#e9dcb8'; g.beginPath(); g.moveTo(0, 0); g.lineTo(440, 0); g.lineTo(512, 64); g.lineTo(440, 128); g.lineTo(0, 128); g.closePath(); g.fill();
    g.fillStyle = '#3d2c1c'; g.font = 'bold 62px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Île du Soleil', 228, 68);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.65), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, side: THREE.DoubleSide, alphaTest: 0.5, transparent: false }));
    board.position.set(x, y + 2.1, z); board.rotation.y = Math.PI; scene.add(board);                    // seen from the land side, the arrow points east
    const postM = merged([paint(at(cyl(0.08, 0.1, 2.6, 8), 0, 1.3, 0.06), C.woodD)], baked); postM.position.set(x, y, z); scene.add(postM);
    W.colliders.push({ type: 'post', x, z, y, r: 0.3, h: Infinity });
  }

  // ------------------------------------------------------------------ plants: one InstancedMesh per kind
  const clearOfTrack = (x, z) => {            // keep the way from the beach to the gateway open
    const ax = I.x + I.start.x - 14, az = I.z + I.start.z, bx = FX - 33, bz = FZ + 10, dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    return Math.hypot(x - ax - dx * t, z - az - dz * t) > 6;
  };
  function scatter(geo, mat, n, ok, { k0 = 0.8, k1 = 1.25, hue = 0.06, col: tint = true, r = 0, h = Infinity, type = 'tree', sink = 0.1, tilt = 0 } = {}) {
    const im = new THREE.InstancedMesh(geo, mat, n); im.castShadow = true; im.receiveShadow = true;
    let i = 0, tries = 0;
    while (i < n && tries++ < n * 400) {
      const x = I.x + rnd(-250, 250), z = I.z + rnd(-250, 250);
      if (!ok(x, z, isleD(x, z)) || !clearOfTrack(x, z) || W.trackD(x, z) < 10) continue;
      const k = rnd(k0, k1), y = W.baseH(x, z);
      q.setFromEuler(eu.set(rnd(-tilt, tilt), rnd(TAU), rnd(-tilt, tilt)));
      im.setMatrixAt(i, m4.compose(v.set(x, y - sink * k, z), q, sc.set(k, k * rnd(0.9, 1.15), k)));
      if (tint) im.setColorAt(i, col.setHSL(0, 0, 1).offsetHSL(0, 0, rnd(-hue, 0)));
      if (r) W.colliders.push({ type, x, z, y, r: r * k, h: h === Infinity ? h : h * k });
      i++;
    }
    im.count = i; im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); scene.add(im);
    return im;
  }
  // scanned plants (assets/plants: Poly Haven scans, CC0, cut down by tools/build_tree.py and tools/build_prop.py) take the places of
  // the simple ones once their files have arrived: swap(simple, K, pieces) stands the pieces where the simple ones stood, K times the scan's size
  const swap = (im, K, pieces, dy = 0) => {
    for (const { geo, mat, depth, lo, loDist, tint } of pieces) {
      const n = new THREE.InstancedMesh(geo, mat, im.count), k = new THREE.Matrix4().makeTranslation(0, dy, 0).scale(v.set(K, K, K));
      for (let i = 0; i < im.count; i++) {
        im.getMatrixAt(i, m4); n.setMatrixAt(i, m4.multiply(k));
        if (tint) { const h = rnd(); n.setColorAt(i, col.setRGB(tint[0] * (0.82 + 0.18 * h), tint[1] * (0.85 + 0.15 * rnd()), tint[2] * (0.8 + 0.2 * h))); }
      }
      if (depth) n.customDepthMaterial = depth;
      scatterLOD(n, lo === undefined ? null : lo, loDist);
    }
    scene.remove(im); im.dispose();
  };
  const P_ = 'assets/plants/', later = (what, p) => p.catch((e) => console.warn('scanned ' + what + ' not loaded, keeping the simple ones', e));
  // palm: a leaning ringed trunk, a crown of drooping fronds, a few coconuts
  const palmGeo = (() => {
    const P = [], H = 7, lean = (y) => 0.028 * y * y;
    const t = cyl(0.13, 0.24, H, 8); t.dispose(); const trunk = new THREE.CylinderGeometry(0.13, 0.24, H, 8, 10).translate(0, H / 2, 0);
    const tp = trunk.attributes.position; for (let i = 0; i < tp.count; i++) tp.setX(i, tp.getX(i) + lean(tp.getY(i)));
    trunk.computeVertexNormals(); P.push(paint(trunk, 0x8a6f4d, (x, y) => 0.82 + 0.18 * Math.sin(y * 9)));
    for (let k = 0; k < 11; k++) {
      const L = rnd(3.0, 3.9), g = new THREE.PlaneGeometry(1, 1, 2, 6), p = g.attributes.position, up = k < 4 ? 1.5 : 1.0;
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i) * 2, t = p.getY(i) + 0.5, w = 0.42 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.12));
        p.setXYZ(i, u * w, up * t - (1.5 + up * 0.5) * t * t - Math.abs(u) * 0.22, t * L);
      }
      g.rotateY(k / 11 * TAU + rnd(-0.2, 0.2)); g.translate(lean(H), H - 0.05, 0); g.computeVertexNormals();
      P.push(paint(g, k % 3 ? 0x4f8a35 : 0x6a9a3a, (x, y) => 0.7 + 0.3 * clamp((y - H + 2.2) / 2.4, 0, 1)));
    }
    for (let k = 0; k < 3; k++) P.push(paint(at(ball(0.15, 7, 5), lean(H) + Math.cos(k * 2.1) * 0.22, H - 0.28, Math.sin(k * 2.1) * 0.22), 0x5a3f26));
    return mergeGeometries(P);
  })();
  const palms = scatter(palmGeo, leafy, 110, (x, z, d) => ((d > 9 && d < 34) || (dLagoon(x, z) > I.lagoon.r + 5 && dLagoon(x, z) < I.lagoon.r + 16) || (dFarm(x, z) > I.farm.r && dFarm(x, z) < I.farm.r + 12 && rnd() < 0.3)) && dFarm(x, z) > I.farm.r - 1 && dHill(x, z) > 84, { k0: 0.75, k1: 1.3, r: 0.3 });
  // (modelled: a coconut palm with real leaflets, tools/build_palm.py; its bark is a Poly Haven scan)
  later('palms', Promise.all([scan.load(P_ + 'palm_hi.glb'), scan.load(P_ + 'palm_lo.glb')]).then(([hi, lo]) => {
    const trunk = scan.bark(P_ + 'palm_trunk'); for (const k of ['map', 'normalMap', 'roughnessMap']) trunk[k].wrapS = trunk[k].wrapT = THREE.RepeatWrapping;
    const frond = new THREE.MeshStandardMaterial({ map: scan.tex(P_ + 'palm_frond_diff.jpg', true), normalMap: scan.tex(P_ + 'palm_frond_nor_gl.jpg'), roughness: 0.55, side: THREE.DoubleSide });
    const nut = new THREE.MeshStandardMaterial({ color: 0x4a3420, roughness: 0.8 });
    swap(palms, 1.05, [
      { geo: hi.fronds, mat: frond, lo: { geometry: lo.fronds, material: frond } },
      { geo: hi.trunk, mat: trunk, lo: { geometry: lo.trunk, material: trunk } },
      { geo: hi.nuts, mat: nut, lo: {}, loDist: 60 },
    ]);
  }));
  // acacia: a forked trunk under a wide flat crown
  const acaciaGeo = (() => {
    const P = [paint(at(cyl(0.16, 0.28, 2.6, 7), 0, 1.3, 0), 0x5e4a36)];
    for (const [a, l] of [[0.3, 2.6], [2.4, 2.4], [4.5, 2.7]]) P.push(paint(at(cyl(0.07, 0.14, l, 6), Math.cos(a) * 0.75, 2.5 + l * 0.36, Math.sin(a) * 0.75, -a, 0, -0.75), 0x5e4a36));
    for (const [x, z, r] of [[0, 0, 3.0], [1.9, 0.6, 2.3], [-1.6, 1.3, 2.2], [-0.6, -1.9, 2.4]]) {
      const g = ball(r, 9, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setY(i, (y > 0 ? y * 0.2 : y * 0.1) + 0.12 * Math.sin(p.getX(i) * 3.1 + x) * Math.sin(p.getZ(i) * 2.7)); }
      g.computeVertexNormals(); P.push(paint(at(g, x, 4.25 + r * 0.04, z), 0x6d7e38, (px, py) => 0.72 + 0.28 * clamp((py - 4.0) * 2.2, 0, 1)));
    }
    return mergeGeometries(P);
  })();
  const acacias = scatter(acaciaGeo, leafy, 52, (x, z, d) => d > 36 && dFarm(x, z) > I.farm.r + 8 && dLagoon(x, z) > I.lagoon.r + 14 && dHill(x, z) > 86, { k0: 0.8, k1: 1.35, r: 0.3 });
  later('island trees', Promise.all([scan.load(P_ + 'islandtree_hi.glb'), scan.load(P_ + 'islandtree_lo.glb')]).then(([hi, lo]) => {
    const L = scan.leaves(P_ + 'islandtree_leaves.png'), bark = scan.bark(P_ + 'islandtree_trunk');
    swap(acacias, 1.9, [
      { geo: hi.leaves, mat: L.near, depth: L.depth, lo: { geometry: lo.leaves, material: L.far }, tint: [0.78, 0.86, 0.6] },
      { geo: hi.trunk, mat: bark, lo: { geometry: lo.trunk, material: bark } },
      ...(hi.twigs ? [{ geo: hi.twigs, mat: scan.twig, lo: {}, loDist: 45 }] : []),
    ]);
  }));
  // cactus: a ribbed column with one or two arms
  const cactusGeo = (() => {
    const rib = (x, y, z) => 0.82 + 0.18 * Math.cos(Math.atan2(z, x) * 8), P = [paint(at(cyl(0.2, 0.24, 2.5, 10), 0, 1.25, 0), 0x4e7c48, rib), paint(at(ball(0.2, 10, 6), 0, 2.5, 0), 0x4e7c48)];
    for (const [s, y, h] of [[1, 1.0, 1.0], [-1, 1.45, 0.7]]) {
      P.push(paint(at(cyl(0.13, 0.13, 0.55, 8), s * 0.42, y, 0, 0, 0, Math.PI / 2), 0x4e7c48), paint(at(cyl(0.12, 0.14, h, 8), s * 0.68, y + h / 2, 0), 0x4e7c48), paint(at(ball(0.13, 8, 5), s * 0.68, y + h, 0), 0x4e7c48), paint(at(ball(0.14, 8, 5), s * 0.68, y, 0), 0x4e7c48));
    }
    return mergeGeometries(P);
  })();
  const cacti = scatter(cactusGeo, baked, 70, (x, z, d) => d > 14 && dFarm(x, z) > I.farm.r + 3 && dLagoon(x, z) > I.lagoon.r + 8 && W.baseH(x, z) < 13, { k0: 0.6, k1: 1.5, r: 0.3, sink: 0.05 });
  // (scanned: quiver trees, the tree aloes of dry country)
  later('quiver trees', Promise.all([scan.load(P_ + 'quiver_hi.glb'), scan.load(P_ + 'quiver_lo.glb')]).then(([hi, lo]) => {
    const trunk = scan.bark(P_ + 'quiver_trunk'), leaf = new THREE.MeshStandardMaterial({ map: scan.tex(P_ + 'quiver_leaf_diff.jpg', true), normalMap: scan.tex(P_ + 'quiver_leaf_nor_gl.jpg'), roughness: 0.6, side: THREE.DoubleSide });
    swap(cacti, 1.25, [{ geo: hi.trunk, mat: trunk, lo: { geometry: lo.trunk, material: trunk } }, { geo: hi.leaf, mat: leaf, lo: { geometry: lo.leaf, material: leaf } }]);
  }));
  // red rocks, most of them on and around the hill
  const rockGeo = (() => { const g = ball(1, 8, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 0.78 + 0.34 * Math.sin(v.x * 3.3 + v.y * 2.1) * Math.sin(v.z * 2.9 + v.x); p.setXYZ(i, v.x * k, v.y * k * 0.62, v.z * k); } g.computeVertexNormals(); return paint(g, 0xa56f52, (x, y) => 0.75 + 0.25 * clamp(y + 0.5, 0, 1)); })();
  const redRocks = scatter(rockGeo, baked, 130, (x, z, d) => d > 2 && dFarm(x, z) > I.farm.r + 2 && dLagoon(x, z) > I.lagoon.r + 2 && (dHill(x, z) < 96 || rnd() < 0.12), { k0: 0.35, k1: 1.9, r: 0.8, h: 0.55, type: 'rock', sink: 0.25, tilt: 0.25, hue: 0.12 });
  later('boulders', scan.load(P_ + 'boulder_hi.glb').then((b) => swap(redRocks, 0.6, [{ geo: b.body, mat: scan.rock(P_ + 'boulder'), tint: [1.08, 0.95, 0.86] }], -0.3)));     // set a little into the ground
  // tufts of dry bush
  const bushGeo = (() => { const P = []; for (let k = 0; k < 5; k++) { const g = ball(rnd(0.3, 0.5), 7, 5); g.scale(1, 0.7, 1); P.push(paint(at(g, rnd(-0.4, 0.4), 0.28, rnd(-0.4, 0.4)), k % 2 ? 0x8f8a45 : 0xa39a52, (x, y) => 0.7 + 0.5 * clamp(y, 0, 0.6))); } return mergeGeometries(P); })();
  const bushes = scatter(bushGeo, baked, 190, (x, z, d) => d > 12 && dFarm(x, z) > I.farm.r + 1 && dLagoon(x, z) > I.lagoon.r + 5, { k0: 0.7, k1: 1.6, sink: 0.05 });

  later('bushes', scan.load(P_ + 'bush_hi.glb').then((b) => {
    const L = scan.leaves(P_ + 'bush.png', 0.3), stem = new THREE.MeshStandardMaterial({ map: L.map, roughness: 0.9 });
    swap(bushes, 1.9, [{ geo: b.leaves, mat: L.near, depth: L.depth, lo: {}, loDist: 90, tint: [1.0, 0.98, 0.8] }, { geo: b.trunk, mat: stem, lo: {}, loDist: 60 }]);
  }));

  // ------------------------------------------------------------------ flamingos in the lagoon
  const LX = I.x + I.lagoon.x, LZ = I.z + I.lagoon.z;
  const flamingoGeo = (feeding) => {
    const P = [], pink = 0xf48ea6, dark = 0xe0607f;
    for (const s of [-1, 1]) P.push(paint(at(cyl(0.012, 0.012, 0.78, 5), s * 0.05, 0.39, 0, 0, s > 0 || !feeding ? 0 : 0.12), dark), paint(at(ball(0.022, 5, 4), s * 0.05, 0.4, 0), dark));
    const body = ball(0.19, 12, 8); body.scale(0.72, 0.78, 1.5); P.push(paint(at(body, 0, 0.9, -0.03, 0, -0.12), pink, (x, y, z) => 0.92 + 0.12 * clamp((y - 0.85) * 5, 0, 1)));
    const tail = new THREE.ConeGeometry(0.1, 0.3, 6); P.push(paint(at(tail, 0, 0.9, -0.36, 0, -Math.PI / 2 - 0.3), 0xf7a9bb));
    const pts = feeding ? [[0, 0.95, 0.2], [0, 1.0, 0.36], [0, 0.82, 0.5], [0, 0.5, 0.52], [0, 0.26, 0.47]] : [[0, 0.95, 0.2], [0, 1.12, 0.33], [0, 1.3, 0.24], [0, 1.47, 0.2], [0, 1.56, 0.27]];
    P.push(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new V3(...p))), 12, 0.03, 6), pink));
    const [hx, hy, hz] = pts[4], dn = feeding ? -1 : 0;
    P.push(paint(at(ball(0.055, 8, 6), hx, hy, hz + 0.02), pink));
    P.push(paint(at(new THREE.ConeGeometry(0.03, 0.12, 6), hx, hy - 0.035 + dn * 0.04, hz + 0.1, 0, Math.PI / 2 + 0.6 - dn * 0.5), 0x2a2224));
    return mergeGeometries(P);
  };
  const flock = [false, true].map((feeding, gi) => {
    const n = feeding ? 6 : 8, im = new THREE.InstancedMesh(flamingoGeo(feeding), baked, n); im.castShadow = true;
    const list = [];
    for (let i = 0; i < n; i++) {
      const a = rnd(TAU), r = rnd(2, I.lagoon.r - 9), x = LX + Math.cos(a) * r, z = LZ + Math.sin(a) * r;
      list.push({ x, z, y: W.baseH(x, z), yaw: rnd(TAU), k: rnd(0.9, 1.15), ph: rnd(TAU), turn: 0 });
    }
    scene.add(im);
    return { im, list };
  });
  const placeFlock = (time) => {
    for (const { im, list } of flock) {
      list.forEach((f, i) => {
        q.setFromEuler(eu.set(0.03 * Math.sin(time * 0.9 + f.ph), f.yaw + 0.25 * Math.sin(time * 0.23 + f.ph), 0.02 * Math.sin(time * 1.3 + f.ph)));
        im.setMatrixAt(i, m4.compose(v.set(f.x, f.y - 0.04, f.z), q, sc.setScalar(f.k)));
      });
      im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere();
    }
  };
  placeFlock(0);
  SU.onUpdate((dt, time) => placeFlock(time), { near: { x: LX, z: LZ, r: 90 }, hz: 12 });

  // ------------------------------------------------------------------ turtles on the west beach
  const turtleGeo = (() => {
    const shell = new THREE.SphereGeometry(0.42, 12, 6, 0, TAU, 0, Math.PI / 2); shell.scale(1, 0.6, 1.25);
    const P = [paint(shell, 0x5f6b3a, (x, y, z) => 0.75 + 0.3 * Math.abs(Math.sin(x * 9) * Math.sin(z * 8))), paint(at(ball(0.11, 8, 6), 0, 0.1, 0.6), 0x7d8a4c)];
    for (const [sx, sz, l] of [[1, 1, 0.34], [-1, 1, 0.34], [1, -1, 0.22], [-1, -1, 0.22]]) { const g = ball(l, 8, 4); g.scale(1, 0.18, 0.5); P.push(paint(at(g, sx * 0.48, 0.05, sz * 0.36, sx * sz * 0.5), 0x7d8a4c)); }
    return mergeGeometries(P);
  })();
  const turtles = new THREE.InstancedMesh(turtleGeo, baked, 4); turtles.castShadow = true; scene.add(turtles);
  const beach = [];
  {
    // points on the wet sand of the west shore, found by walking out from the land
    for (let i = 0; i < 4; i++) {
      const a = Math.PI + (i - 1.5) * 0.16 - 0.1; let r = 140; while (W.baseH(I.x + Math.cos(a) * r, I.z + Math.sin(a) * r) > SEA.level + 0.75 && r < 300) r += 0.5;
      beach.push({ a, r, t: rnd(TAU), dir: i % 2 ? 1 : -1 });
    }
  }
  const placeTurtles = (dt) => {
    beach.forEach((b, i) => {
      b.t += dt * 0.12; const along = Math.sin(b.t) * 7, x0 = I.x + Math.cos(b.a) * b.r, z0 = I.z + Math.sin(b.a) * b.r;
      const x = x0 - Math.sin(b.a) * along, z = z0 + Math.cos(b.a) * along, yaw = Math.atan2(-Math.sin(b.a), Math.cos(b.a)) + (Math.cos(b.t) < 0 ? Math.PI : 0);
      q.setFromEuler(eu.set(0, yaw + 0.12 * Math.sin(b.t * 9), 0.04 * Math.sin(b.t * 18)));
      turtles.setMatrixAt(i, m4.compose(v.set(x, Math.max(W.baseH(x, z), SEA.level - 0.15) + 0.07, z), q, sc.setScalar(1 + i * 0.12)));
    });
    turtles.instanceMatrix.needsUpdate = true; turtles.computeBoundingSphere();
  };
  placeTurtles(0);
  SU.onUpdate(placeTurtles, { near: { x: I.x - 190, z: I.z, r: 90 }, hz: 10 });

  // ------------------------------------------------------------------ dolphins leaping in the strait
  const dolphinGeo = (() => {
    const g = ball(0.5, 14, 10), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); const t = v.z / 0.5, taper = t < 0 ? 1 - 0.8 * Math.pow(-t, 1.6) : 1 - 0.5 * Math.pow(t, 3);
      p.setXYZ(i, v.x * 0.5 * taper, v.y * 0.56 * taper, v.z * 2.3 + (t > 0.75 ? (t - 0.75) * 0.9 : 0));
    }
    g.computeVertexNormals();
    const shade = (x, y) => y < -0.05 ? 1.75 : 1, P = [paint(g, 0x56728c, shade)];
    const fin = new THREE.ConeGeometry(0.16, 0.38, 4); fin.scale(0.25, 1, 1); P.push(paint(at(fin, 0, 0.36, -0.1, 0, -0.5), 0x4a657e));
    for (const s of [-1, 1]) { const f = new THREE.ConeGeometry(0.12, 0.42, 4); f.scale(1, 1, 0.22); P.push(paint(at(f, s * 0.28, -0.12, 0.45, 0, 0.5, s * -2.0), 0x4a657e)); const fl = new THREE.ConeGeometry(0.14, 0.42, 4); fl.scale(1, 1, 0.2); P.push(paint(at(fl, s * 0.2, 0, -1.22, 0, -Math.PI / 2, s * 0.9), 0x4a657e)); }
    return mergeGeometries(P);
  })();
  const dolphins = new THREE.InstancedMesh(dolphinGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3 }), 4); dolphins.frustumCulled = false; scene.add(dolphins);
  // the middle of the strait at z: half way between the two shores
  const midX = (z) => { let a = 120, b = I.x; while (W.baseH(a, z) > SEA.level - 2 && a < b) a += 4; while (W.baseH(b, z) > SEA.level - 2 && b > a) b -= 4; return (a + b) / 2; };
  const STRAIT = { z0: I.z - 70, z1: I.z + 90 }; STRAIT.x0 = midX(STRAIT.z0); STRAIT.x1 = midX(STRAIT.z1);
  const pod = [0, 1, 2, 3].map(i => ({ u: i * 0.07 + (i > 1 ? 0.45 : 0), dir: i > 1 ? -1 : 1, off: (i % 2 ? 1 : -1) * 3.5, ph: i * 1.7, T: 3.4 + i * 0.3 }));
  const placePod = (dt, time) => {
    pod.forEach((d, i) => {
      d.u += d.dir * dt * 7 / (STRAIT.z1 - STRAIT.z0); if (d.u > 1) { d.u = 1; d.dir = -1; } else if (d.u < 0) { d.u = 0; d.dir = 1; }
      const c = ((time + d.ph) % d.T) / 1.5, air = c < 1, s = air ? Math.sin(Math.PI * c) : 0, vy = air ? Math.cos(Math.PI * c) : 0;
      const x = lerp(STRAIT.x0, STRAIT.x1, d.u) + d.off, z = lerp(STRAIT.z0, STRAIT.z1, d.u);
      const yaw = Math.atan2(STRAIT.x1 - STRAIT.x0, STRAIT.z1 - STRAIT.z0) + (d.dir < 0 ? Math.PI : 0);
      q.setFromEuler(eu.set(air ? -vy * 0.95 : 0, yaw, 0, 'YXZ'));
      dolphins.setMatrixAt(i, m4.compose(v.set(x, SEA.level - 0.9 + 2.9 * s, z), q, sc.setScalar(air ? 1 : 0.001)));
    });
    dolphins.instanceMatrix.needsUpdate = true;
  };
  placePod(0, 0);
  SU.onUpdate(placePod, { near: { x: (STRAIT.x0 + STRAIT.x1) / 2, z: I.z + 10, r: 230 }, onRange: (on) => { dolphins.visible = on; } });
  dolphins.visible = false;

  // ------------------------------------------------------------------ wild zebras on the dry grass east of the ranch
  const ZB = SU.BREEDS.find(b => b.kind === 'Zebra');
  const herd = [];
  if (ZB) {
    const HX0 = I.x - 26, HZ0 = I.z + 62;
    [[1, 0, 0], [0.94, 5, 3], [0.6, 3, -4]].forEach(([k, ox, oz], i) => {
      const B = k === 1 ? ZB : { ...ZB, S: ZB.S * k, headS: ZB.headS * (k < 0.8 ? 1.12 : 1), neckL: ZB.neckL * (k < 0.8 ? 0.9 : 1) };
      const R = makeAnimal(SU, B, 0.5), s = SU.newRigState(HX0 + ox, HZ0 + oz, rnd(TAU));
      scene.add(R.root); R.root.visible = false;
      herd.push({ R, s, B, tx: s.x, tz: s.z, wait: 4 + i * 5, ctl: { target: 0, turnIn: 0, player: false, vol: 0 } });
    });
    const okSpot = (x, z) => isleD(x, z) > 30 && dFarm(x, z) > I.farm.r + 10 && dHill(x, z) > 84 && W.trackD(x, z) > 9 && dLagoon(x, z) > I.lagoon.r + 12;
    SU.onUpdate((dt, time) => {
      const F = SU.camFocus();
      for (const h of herd) {
        const s = h.s, dx = h.tx - s.x, dz = h.tz - s.z, d = Math.hypot(dx, dz);
        // someone coming close on a fast animal sends them trotting off
        const px = F.x - s.x, pz = F.z - s.z, pd = Math.hypot(px, pz);
        if (pd < 7 && Math.abs(F.speed) > 3 && h.wait > 0) { h.wait = 0; h.tx = s.x - px / pd * 16; h.tz = s.z - pz / pd * 16; if (!okSpot(h.tx, h.tz)) { h.tx = HX0; h.tz = HZ0; } h.run = 3; }
        if (h.wait > 0) { h.wait -= dt; h.ctl.target = 0; h.ctl.turnIn = 0; if (h.wait <= 0) { do { h.tx = HX0 + rnd(-22, 22); h.tz = HZ0 + rnd(-22, 22); } while (!okSpot(h.tx, h.tz)); } }
        else if (d < 1.6) { h.wait = rnd(7, 18); h.run = 0; }
        else {
          let a = Math.atan2(dx, dz) - s.yaw; a = Math.atan2(Math.sin(a), Math.cos(a));
          h.ctl.turnIn = clamp(a * 1.6, -1, 1); h.ctl.target = (h.run ? 4.2 : 1.5) * h.B.S * (Math.abs(a) > 1.2 ? 0.4 : 1);
        }
        h.ctl.vol = clamp(1 - pd / 14, 0, 1) * 0.5;
        SU.updateRig(h.R, s, h.ctl, dt, time);
      }
    }, { near: { x: HX0, z: HZ0, r: 150 }, onRange: (on) => { for (const h of herd) h.R.root.visible = on; }, hz: 30 });
  }

  // ------------------------------------------------------------------ hello when you come ashore
  let ashore = false, told = 0;
  SU.onUpdate(() => {
    const F = SU.camFocus(), on = isleD(F.x, F.z) > 4 && F.rootY - W.groundH(F.x, F.z) < 6;
    if (on && !ashore && performance.now() - told > 60000) { told = performance.now(); SU.toast('Bienvenue sur l’île du Soleil !', 'good'); }
    ashore = on;
  }, { near: { x: I.x, z: I.z, r: 320 }, hz: 4 });

  SU.features.island = { herd, flock, pod, lighthouse: light, strait: STRAIT, ranch: { x: FX, y: FY, z: FZ } };
}
