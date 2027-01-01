// Under the sea: the coral reef south of Sun Island, for the two turtles (js/turtle.js; the course "Coral reef").
// The core does the swimming (swimStep), the depth of the bed (bedH) and the blue light under water (underLook). Here is everything
// there is to see and find: coral gardens, a kelp forest, shoals of fish, rays, jellyfish, a whale, a shipwreck with a treasure, a
// sunken temple, a blue hole with crystals, and twelve pearls. Plus what goes with being under water anywhere at sea: the surface
// seen from below, shafts of light, drifting specks, bubbles and the rider's diving mask.
// What does not move is merged or instanced per material and hidden when you are far away; what sways or swims does so in its shader.
import { stoneTurtle } from '../turtle.js';

export function init(SU) {
  const { THREE, scene, camera, mergeGeometries, util: { clamp, lerp, damp, smooth, TAU } } = SU, W = SU.world, { SEA, SEA_U, REEF, baseH } = W, V3 = THREE.Vector3, PI = Math.PI, { el } = SU.ui;
  let seed = 4711; const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
  const v = new V3(), v2 = new V3(), v3 = new V3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), sc = new V3(), eu = new THREE.Euler(), Y = new V3(0, 1, 0), col = new THREE.Color(), c2 = new THREE.Color();
  const sstep = (a, b, x) => smooth(clamp((x - a) / (b - a), 0, 1));
  const n3 = (x, y, z) => Math.sin(x * 1.7 + Math.sin(z * 1.3)) * Math.sin(y * 2.1 + Math.sin(x * 0.9)) * Math.sin(z * 1.9 + Math.sin(y * 1.1));
  const G = new THREE.Group(); scene.add(G); G.visible = false;
  const tl = new THREE.TextureLoader(), tex = (f, srgb = true) => { const t = tl.load(f); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const LV = SEA.level.toFixed(3);

  // ------------------------------------------------------------------ materials: the waves' net of light on everything, and what moves
  // body: GLSL in the vertex shader that may move `transformed` (uT: seconds, id: which instance) · tri: a texture laid on from three sides
  let keyN = 0;
  function wet(mat, { body = '', tri = null, scale = 3, amount = 1, skin = '' } = {}) {
    const key = 'wet' + keyN++; mat.onBeforeCompile = (sh) => {
      sh.uniforms.uT = SEA_U.uT; if (tri) sh.uniforms.tR = { value: tri };
      sh.vertexShader = 'uniform float uT; varying vec3 vWp, vWn, vL;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float id = float(gl_InstanceID); mat4 iM = modelMatrix * instanceMatrix;
        #else
          float id = 0.0; mat4 iM = modelMatrix;
        #endif
        vec3 at = iM[3].xyz; vL = position; ${body}
        vWp = (iM * vec4(transformed, 1.0)).xyz; vWn = mat3(iM) * objectNormal; vWn /= length(vWn) + 1e-5;`);
      sh.fragmentShader = `uniform float uT; varying vec3 vWp, vWn, vL; ${tri ? 'uniform sampler2D tR;' : ''}\n${W.CAUSTIC_GLSL}\n` + sh.fragmentShader;
      if (tri) sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `vec3 tw = pow(abs(vWn) / (length(vWn) + 1e-4), vec3(4.0)) + 1e-5; tw /= tw.x + tw.y + tw.z; vec3 tp = vWp / ${scale.toFixed(2)};
        diffuseColor.rgb *= texture2D(tR, tp.zy).rgb * tw.x + texture2D(tR, tp.xz).rgb * tw.y + texture2D(tR, tp.xy).rgb * tw.z;`);
      if (skin) sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n${skin}`);      // (skin: GLSL that colours by vL, the place on the shape itself)
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float up = clamp(inverseTransformDirection(normal, viewMatrix).y * 0.75 + 0.35, 0.0, 1.0); diffuseColor.rgb *= 0.85 + ${amount.toFixed(2)} * up * caustic(vWp.xz, ${LV} - vWp.y, uT); }`);
    };
    mat.customProgramCacheKey = () => key; return mat;
  }
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.8, ...o });
  const tint = (g, f) => { const p = g.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { f(col, p.getX(i), p.getY(i), p.getZ(i)); a.set([col.r, col.g, col.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const flat = (g, hex) => tint(g, c => c.set(hex));
  const merge = (L) => mergeGeometries(L.map(g => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'color'].includes(k)) n.deleteAttribute(k); if (!n.attributes.color) flat(n, 0xffffff); return n; }));
  const mesh = (g, m, shadow = true) => { const o = new THREE.Mesh(g, m); o.castShadow = shadow; o.receiveShadow = true; G.add(o); return o; };
  // many copies of one shape, split into squares of the sea bed: under water nothing shows past the blue, so far squares are not drawn
  const squares = [], SQ = 42;
  const fogEnd = () => SEA.under ? 84 : 190;
  function scatter(g, m, list, cast = true) {      // list: { p, q, s, c }
    const by = new Map(); for (const o of list) { const k = Math.floor(o.p.x / SQ) + '|' + Math.floor(o.p.z / SQ); by.has(k) ? by.get(k).push(o) : by.set(k, [o]); }
    for (const L of by.values()) { const im = new THREE.InstancedMesh(g, m, L.length); L.forEach((o, i) => { im.setMatrixAt(i, m4.compose(o.p, o.q, o.s)); im.setColorAt(i, o.c); }); im.castShadow = cast; im.receiveShadow = true; im.computeBoundingSphere(); G.add(im); squares.push(im); }
  }
  const showSquares = () => { const e = fogEnd(), c = camera.position; for (const o of squares) { const b = o.boundingSphere; o.visible = Math.hypot(b.center.x - c.x, b.center.z - c.z) - b.radius < e; } };
  const ball = (x, y, z, r) => SEA.solids.push({ x, y, z, r }), pillar = (x, y, z, r, h) => SEA.solids.push({ x, y, z, r, h });

  // ------------------------------------------------------------------ where things are
  const SHIP = { x: 452, z: 296, yaw: 0.5 }, TEMPLE = { x: 566, z: 283, yaw: -0.35 }, ARCH = { x: 507, z: 352, yaw: 0.5 }, KELP = { x: 440, z: 346, r: 27 }, HOLE = REEF.hole;
  const clearOf = (x, z, m = 0) => Math.hypot(x - SHIP.x, z - SHIP.z) > 15 + m && Math.hypot(x - TEMPLE.x, z - TEMPLE.z) > 13 + m && Math.hypot(x - ARCH.x, z - ARCH.z) > 11 + m && Math.hypot(x - HOLE.x, z - HOLE.z) > HOLE.r + 2 + m && Math.hypot(x - KELP.x, z - KELP.z) > KELP.r * 0.7 + m;
  const inReef = (x, z) => Math.hypot((x - REEF.x) / REEF.a, (z - REEF.z) / REEF.b);

  // the feet of the sea stacks and of the great arch round the island (js/features/mountains.js), for swimmers
  for (const [x, z, r] of [[300, 392, 9], [84, 396, 13], [66, 370, 6], [318, 408, 5], [262, -250, 12], [285, -272, 7], [236, -284, 8], [215, -262, 4.5]]) pillar(x, -45, z, r * 1.25, 62);

  // ------------------------------------------------------------------ rocks: mounds the corals grow on, and the arch
  const rockT = tex('assets/mountains/rock.jpg'), rockMat = wet(std({ vertexColors: true, roughness: 0.95 }), { tri: rockT, scale: 5.5, amount: 0.9 });
  const lump = (b, x, y, z) => 1 + 0.24 * n3(x * 1.3 + b.s, y * 1.3, z * 1.3) + 0.12 * n3(x * 3.1 + b.s, y * 3.1 + 2, z * 3.1) + 0.05 * n3(x * 7, y * 7 + b.s, z * 7);
  const mounds = [], rocks = [];
  for (let t = 0; t < 3000 && mounds.length < 66; t++) {
    const a = rnd(TAU), d = Math.pow(rnd(), 0.68) * 0.88, x = REEF.x + Math.cos(a) * d * REEF.a, z = REEF.z + Math.sin(a) * d * REEF.b, r = rnd(1.7, mounds.length < 14 ? 5.8 : 3.3);
    if (!clearOf(x, z, r) || z < 236 || mounds.some(m => Math.hypot(m.x - x, m.z - z) < (m.r + r) * 1.1 + 2.2)) continue;
    mounds.push({ x, z, r, y: baseH(x, z) - r * 0.12, s: rnd(50), sy: rnd(0.75, 1.25) });
  }
  const rockColor = (c, y01) => c.setRGB(1.25, 1.12, 1.2).lerp(c2.setRGB(1.5, 1.25, 0.95), y01);
  for (const b of mounds) {
    const g = new THREE.SphereGeometry(1, 44, 26), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = lump(b, p.getX(i), p.getY(i), p.getZ(i)) * b.r; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * b.sy, p.getZ(i) * k); }
    g.computeVertexNormals(); tint(g, (c, x, y) => rockColor(c, clamp(y / b.r * 0.5 + 0.5, 0, 1))); rocks.push(g.translate(b.x, b.y, b.z));
    if (b.sy > 1) { ball(b.x, b.y, b.z, b.r * 0.95); ball(b.x, b.y + b.r * (b.sy - 0.85), b.z, b.r * 0.85); } else ball(b.x, b.y - b.r * (1 - b.sy) * 0.6, b.z, b.r);
  }
  {   // the arch: a lumpy tube from sand to sand, wide enough to swim through
    const y = baseH(ARCH.x, ARCH.z), C = new THREE.CatmullRomCurve3([[-7.5, -2, 0], [-7, 3, 0.6], [-4.4, 7.4, 0.4], [0, 8.8, -0.3], [4.8, 7, -0.6], [7.6, 2.6, 0], [8.2, -2, 0.4]].map(a => new V3(...a)), false, 'centripetal'), g = new THREE.TubeGeometry(C, 70, 1, 22), p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { const u = Math.floor(i / 23) / 70, k = 1.1 + 1.1 * Math.abs(u - 0.5) + 0.75 * n3(p.getX(i) * 0.5, p.getY(i) * 0.5, p.getZ(i) * 0.5) + 0.25 * n3(p.getX(i) * 1.6, p.getY(i) * 1.6, p.getZ(i) * 1.6); p.setXYZ(i, p.getX(i) + n.getX(i) * k, p.getY(i) + n.getY(i) * k, p.getZ(i) + n.getZ(i) * k); }
    g.computeVertexNormals(); g.rotateY(ARCH.yaw).translate(ARCH.x, y, ARCH.z); tint(g, (c, x, yy) => rockColor(c, clamp((yy - y) / 9, 0, 1))); rocks.push(g); ARCH.pts = [];
    for (let i = 0; i <= 16; i++) { C.getPoint(i / 16, v).applyAxisAngle(Y, ARCH.yaw); ball(ARCH.x + v.x, y + v.y, ARCH.z + v.z, 1.9 + 0.9 * Math.abs(i / 16 - 0.5)); if (v.y > 2) ARCH.pts.push(new V3(ARCH.x + v.x, y + v.y + 1.7, ARCH.z + v.z)); }
  }
  for (let i = 0, t = 0; i < 90 && t < 900; t++) {   // loose stones on the sand, in the basin and on the way down from the beach
    const a = rnd(TAU), d = Math.sqrt(rnd()) * 1.02, x = REEF.x + Math.cos(a) * d * REEF.a, z = REEF.z + Math.sin(a) * d * REEF.b; if (!clearOf(x, z) || baseH(x, z) > SEA.level - 2.6) continue; i++;
    const r = rnd(0.25, 1), g = new THREE.SphereGeometry(1, 14, 9), p = g.attributes.position, s = rnd(40); for (let k = 0; k < p.count; k++) { const f = r * (1 + 0.4 * n3(p.getX(k) * 1.6 + s, p.getY(k) * 1.6, p.getZ(k) * 1.6)); p.setXYZ(k, p.getX(k) * f, p.getY(k) * f * 0.7, p.getZ(k) * f); } g.computeVertexNormals(); flat(g, 0xffffff); tint(g, c => rockColor(c, 0.4)); rocks.push(g.translate(x, baseH(x, z) + r * 0.1, z));
  }
  mesh(merge(rocks), rockMat);

  // ------------------------------------------------------------------ corals, each shape once
  const tube = (a, b, r0, r1, n = 6) => { const h = a.distanceTo(b), g = new THREE.CylinderGeometry(r1, r0, h, n, 1, false); g.translate(0, h / 2, 0); q.setFromUnitVectors(Y, v.subVectors(b, a).normalize()); return g.applyQuaternion(q).translate(a.x, a.y, a.z); };
  const shade = (g, lo, hi, h) => tint(g, (c, x, y) => c.setScalar(lerp(lo, hi, clamp(y / h, 0, 1))));
  function staghorn() {
    const P = [], grow = (a, dir, l, r, n) => { const b = a.clone().addScaledVector(dir, l); P.push(tube(a, b, r, r * 0.78)); if (n === 0) { P.push(tube(b, b.clone().addScaledVector(dir, r * 2.4), r * 0.78, r * 0.3)); return; } const k = n > 2 ? 3 : 2; for (let i = 0; i < k; i++) grow(b, dir.clone().add(v2.set(rnd(-0.75, 0.75), rnd(0, 0.35), rnd(-0.75, 0.75))).normalize(), l * rnd(0.68, 0.9), r * 0.78, n - 1); };
    for (let i = 0; i < 4; i++) grow(new V3(rnd(-0.08, 0.08), -0.05, rnd(-0.08, 0.08)), new V3(rnd(-0.8, 0.8), 1, rnd(-0.8, 0.8)).normalize(), 0.3, 0.055, 3); return shade(merge(P), 0.5, 1.25, 0.9);
  }
  function brain() { const g = new THREE.SphereGeometry(0.5, 40, 24).scale(1, 0.72, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.09 * n3(p.getX(i) * 4, p.getY(i) * 4, p.getZ(i) * 4); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } g.computeVertexNormals(); return tint(merge([g]), (c, x, y) => c.setScalar(lerp(0.6, 1.1, y * 1.4 + 0.5))); }
  function table() {
    const P = [new THREE.CylinderGeometry(0.2, 0.13, 0.42, 10).translate(0, 0.2, 0)], L = new THREE.CylinderGeometry(0.95, 0.24, 0.16, 40, 2), p = L.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.1 * Math.sin(a * 5) + 0.06 * Math.sin(a * 11 + 1); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } P.push(L.translate(0, 0.46, 0));
    for (let i = 0; i < 90; i++) { const a = rnd(TAU), d = Math.sqrt(rnd()) * 0.92; P.push(new THREE.ConeGeometry(0.035, rnd(0.08, 0.17), 5).translate(Math.cos(a) * d, 0.59, Math.sin(a) * d)); } const g = merge(P); g.computeVertexNormals(); return shade(g, 0.45, 1.2, 0.62);
  }
  function tubes() { const P = []; for (let i = 0; i < 7; i++) { const a = i * 0.9, d = i ? 0.17 : 0, h = rnd(0.45, 1.05), r = rnd(0.07, 0.11), g = new THREE.LatheGeometry([[r * 0.7, 0], [r * 0.95, h * 0.5], [r * 1.15, h], [r * 1.05, h + 0.02], [r * 0.75, h - 0.02], [r * 0.6, h * 0.6], [0.001, h * 0.55]].map(p => new THREE.Vector2(...p)), 14); g.rotateZ(-Math.cos(a) * 0.25 * (i ? 1 : 0)).rotateX(Math.sin(a) * 0.25 * (i ? 1 : 0)).translate(Math.cos(a) * d, 0, Math.sin(a) * d); tint(g, (c, x, y, z) => c.setScalar(lerp(0.55, 1.2, clamp(y / h, 0, 1)))); P.push(g); } return merge(P); }
  function anemone() { const P = []; for (let i = 0; i < 70; i++) { const a = i * 2.4, d = Math.sqrt(i / 70) * 0.24, g = new THREE.CylinderGeometry(0.012, 0.022, 0.34, 5, 4); g.translate(0, 0.17, 0); const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const y = p.getY(k); p.setX(k, p.getX(k) + y * y * 1.1); } g.rotateZ(-d * 2.6).rotateY(-a).translate(Math.cos(a) * d, 0.03, Math.sin(a) * d); P.push(shade(g, 0.55, 1.3, 0.34)); } P.push(flat(new THREE.SphereGeometry(0.26, 16, 8).scale(1, 0.35, 1), 0x9a8a8a)); return merge(P); }
  const fanTex = (() => {
    const s = 512, c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d'); g.strokeStyle = '#fff'; g.lineCap = 'round';
    const grow = (x, y, a, l, w, n) => { const X = x + Math.cos(a) * l, Yy = y - Math.sin(a) * l; if (Math.hypot(X - s / 2, (Yy - s * 0.52)) > s * 0.48) return; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Yy); g.stroke(); if (n <= 0) return; grow(X, Yy, a + rnd(0.14, 0.4), l * 0.95, w * 0.77, n - 1); grow(X, Yy, a - rnd(0.14, 0.4), l * 0.95, w * 0.77, n - 1); };
    for (const a of [0.9, 1.35, 1.8, 2.25]) grow(s / 2, s, a, 66, 13, 7); g.lineWidth = 2; for (let i = 0; i < 620; i++) { const a = rnd(0.1, PI - 0.1), d = rnd(60, 470), x = s / 2 + Math.cos(a) * d * 0.6, y = s - Math.sin(a) * d; if (Math.hypot(x - s / 2, y - s * 0.52) > s * 0.45) continue; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd(-15, 15), y + rnd(-8, 8)); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
  })();
  const fan = (() => { const g = new THREE.PlaneGeometry(1.5, 1.5, 8, 8).translate(0, 0.72, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.22 * p.getX(i) ** 2); g.computeVertexNormals(); return g; })();
  const SWAY = (a, k = 1.1) => `{ float h = max(0.0, transformed.y); float w = ${a.toFixed(3)} * h * h; transformed.x += w * sin(uT * ${k.toFixed(2)} + at.x * 0.21 + at.z * 0.13 + id); transformed.z += w * 0.7 * cos(uT * ${(k * 0.83).toFixed(2)} + at.z * 0.19 + id * 0.7); }`;
  // a coral up close is all little pores; a brain coral winding grooves
  const PORES = '{ float fine = 1.0 - smoothstep(4.0, 14.0, length(vWp - cameraPosition)); vec3 p = vL * 95.0; float d = sin(p.x + sin(p.y * 0.7)) * sin(p.y + sin(p.z * 0.6)) * sin(p.z + sin(p.x * 0.8)); diffuseColor.rgb *= 1.0 + fine * (0.55 * smoothstep(0.12, 0.5, d) - 0.3 * smoothstep(0.0, -0.45, d)); }';
  const GROOVES = '{ vec3 p = vL * 27.0; p += 1.5 * sin(p.yzx * 0.9 + 1.0) + 0.8 * sin(p.zxy * 1.9); float w = abs(sin(p.x * 1.5 + p.y * 1.1 + p.z * 1.3)); diffuseColor.rgb *= mix(0.42, 1.2, smoothstep(0.15, 0.7, w)); }';
  const KINDS = [
    { g: staghorn(), m: wet(std({ vertexColors: true }), { skin: PORES }), C: [0xffa63c, 0xff86b4, 0x86b8ff, 0xffe2a0, 0xff7a5a], s: [1, 2.5], n: 560 },
    { g: brain(), m: wet(std({ vertexColors: true }), { skin: GROOVES }), C: [0xe0d25a, 0xf0a850, 0x9ed06a, 0xffc890], s: [0.8, 2.7], n: 240 },
    { g: table(), m: wet(std({ vertexColors: true }), { skin: PORES }), C: [0xe0a060, 0xb8a0ff, 0xffc080, 0x80d8c8], s: [0.9, 2.1], n: 190 },
    { g: tubes(), m: wet(std({ vertexColors: true, side: THREE.DoubleSide }), { skin: PORES }), C: [0xffd028, 0xff5a98, 0xb060f0, 0xff7a30], s: [0.9, 2], n: 250 },
    { g: anemone(), m: wet(std({ vertexColors: true, roughness: 0.5 }), { body: SWAY(0.7, 1.5) }), C: [0xf0a0c0, 0xa8e08a, 0xe8d8b8, 0xc088e8], s: [1.2, 2.6], n: 170 },
    { g: fan, m: wet(std({ alphaMap: fanTex, alphaTest: 0.4, side: THREE.DoubleSide }), { body: SWAY(0.05, 0.9) }), C: [0xff3a7a, 0xb040e0, 0xff6a28, 0xffc030], s: [0.9, 2.2], n: 260, up: 0.5 },
  ];
  const spot = (b, n) => { const a = rnd(TAU), y = Math.pow(rnd(), 0.75) * 0.95 + 0.02, r = Math.sqrt(1 - y * y), x = Math.cos(a) * r, z = Math.sin(a) * r, k = lump(b, x, y, z) * b.r * 0.985; n.set(x, y / b.sy, z).normalize(); return v.set(b.x + x * k, b.y + y * k * b.sy, b.z + z * k); };
  const anemones = [];
  KINDS.forEach((K, ki) => {
    const list = [];
    for (let i = 0; i < K.n; i++) {
      const n = v3, onRock = rnd() < 0.78; let p;
      if (onRock) { const b = mounds[Math.floor(Math.pow(rnd(), 1.4) * mounds.length)]; p = spot(b, n); } else { let x, z, t = 0; do { const a = rnd(TAU), d = Math.sqrt(rnd()) * 0.9; x = REEF.x + Math.cos(a) * d * REEF.a; z = REEF.z + Math.sin(a) * d * REEF.b; } while (t++ < 40 && (!clearOf(x, z) || n3(x * 0.05, 1, z * 0.05) < 0.02 || z < 246)); p = v.set(x, baseH(x, z) - 0.04, z); n.set(0, 1, 0); }
      if (rnd() < 0.12 && ARCH.pts.length && ki !== 1 && ki !== 2) { const A = ARCH.pts[Math.floor(rnd(ARCH.pts.length))]; p = v.copy(A); n.set(0, 1, 0); p.y -= 0.35; }
      n.lerp(Y, K.up ?? 0.35).normalize(); q.setFromUnitVectors(Y, n).multiply(q2.setFromAxisAngle(Y, rnd(TAU))); const s = rnd(...K.s) * (onRock ? 0.85 : 0.75);
      list.push({ p: p.clone(), q: q.clone(), s: new V3(s, s * rnd(0.85, 1.15), s), c: new THREE.Color(K.C[Math.floor(rnd(K.C.length))]).multiplyScalar(rnd(0.85, 1.15)) }); if (ki === 4 && anemones.length < 18) anemones.push(p.clone().addScaledVector(n, 0.45 * s));
    }
    scatter(K.g, K.m, list, ki !== 4);
  });

  // ------------------------------------------------------------------ plants: kelp as tall as a house, and meadows of sea grass
  {
    const blade = (L, w, n, tw) => { const g = new THREE.PlaneGeometry(w, L, 1, n).translate(0, L / 2, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / L, k = Math.pow(Math.sin(PI * clamp(t * 0.94 + 0.05, 0, 1)), 0.6); p.setXYZ(i, p.getX(i) * k, p.getY(i), 0.06 * L * t * t + 0.1 * w * Math.sin(t * 22) * Math.sign(p.getX(i))); } g.computeVertexNormals(); return g.rotateY(tw); };
    const P = [], H = 13; P.push(shade(new THREE.CylinderGeometry(0.03, 0.05, H, 5, 20).translate(0, H / 2, 0), 0.5, 0.9, H)); for (let i = 0; i < 46; i++) { const y = 0.9 + i * 0.262, g = blade(rnd(0.9, 1.7), 0.17, 6, 0); g.rotateX(rnd(0.6, 1.2)).rotateY(i * 2.4).translate(0, y, 0); P.push(tint(g, c => c.setScalar(lerp(0.55, 1.2, y / H)))); } P.push(tint(blade(1.6, 0.2, 6, 1).translate(0, H - 0.2, 0), c => c.setScalar(1.25)));
    const N = 84, im = new THREE.InstancedMesh(merge(P), wet(std({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.55 }), { body: `{ float h = max(0.0, transformed.y) / 13.0; float w = h * h * 2.0; transformed.x += w * sin(uT * 0.55 + at.x * 0.12 - h * 2.2 + id * 0.3); transformed.z += w * 0.7 * cos(uT * 0.47 + at.z * 0.14 - h * 2.0 + id * 0.2); }` }), N); im.castShadow = true; im.receiveShadow = true;
    for (let i = 0; i < N; i++) { const a = i * 2.39996, d = Math.sqrt((i + 1) / N) * KELP.r + rnd(-1, 1), x = KELP.x + Math.cos(a) * d * 1.15, z = KELP.z + Math.sin(a) * d * 0.85, y = baseH(x, z); q.setFromAxisAngle(Y, rnd(TAU)); const k = clamp((SEA.level - 0.8 - y) / H, 0.3, 1.35) * rnd(0.7, 1); im.setMatrixAt(i, m4.compose(v.set(x, y - 0.1, z), q, sc.set(1.1, k, 1.1))); im.setColorAt(i, col.setHSL(rnd(0.15, 0.21), 0.6, rnd(0.27, 0.36))); }
    im.computeBoundingSphere(); G.add(im);
    const T = []; for (let i = 0; i < 9; i++) T.push(shade(blade(rnd(0.5, 0.95), 0.045, 5, i * 1.9).translate(Math.cos(i * 2.4) * 0.12, 0, Math.sin(i * 2.4) * 0.12), 0.5, 1.25, 0.9));
    const M = 2600, L = [];
    for (let t = 0; L.length < M && t < 40000; t++) { const a = rnd(TAU), d = Math.sqrt(rnd()) * 1.1, x = REEF.x + Math.cos(a) * d * REEF.a, z = REEF.z + Math.sin(a) * d * REEF.b, y = baseH(x, z); if (y > SEA.level - 2.2 || !clearOf(x, z, -4) || n3(x * 0.045 + 3, 1.2, z * 0.06) < (y > -16 ? 0.05 : 0.22)) continue; q.setFromAxisAngle(Y, rnd(TAU)); const s = rnd(0.8, 1.7); L.push({ p: new V3(x, y - 0.02, z), q: q.clone(), s: new V3(s, s, s), c: new THREE.Color().setHSL(rnd(0.2, 0.31), 0.5, rnd(0.25, 0.36)) }); }
    scatter(merge(T), wet(std({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.6 }), { body: SWAY(0.26, 1.2) }), L, false);
  }
  {   // starfish on the sand
    const g = new THREE.SphereGeometry(0.3, 50, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), d = Math.hypot(p.getX(i), p.getZ(i)) / 0.3, k = lerp(1, 0.36 + 0.64 * Math.pow(0.5 + 0.5 * Math.cos(a * 5), 1.6), d); p.setXYZ(i, p.getX(i) * k, p.getY(i) * 0.3 * (1.2 - d * 0.5), p.getZ(i) * k); } g.computeVertexNormals(); tint(g, (c, x, y, z) => c.setScalar(0.8 + 0.5 * Math.abs(n3(x * 40, y * 40, z * 40))));
    const im = new THREE.InstancedMesh(g, wet(std({ vertexColors: true })), 46); let i = 0; for (let t = 0; i < 46 && t < 3000; t++) { const a = rnd(TAU), d = Math.sqrt(rnd()), x = REEF.x + Math.cos(a) * d * REEF.a, z = REEF.z + Math.sin(a) * d * REEF.b, y = baseH(x, z); if (y > SEA.level - 1.2 || !clearOf(x, z)) continue; q.setFromAxisAngle(Y, rnd(TAU)); im.setMatrixAt(i, m4.compose(v.set(x, y + 0.03, z), q, sc.setScalar(rnd(0.7, 1.6)))); im.setColorAt(i++, col.set([0xe8662e, 0xc8323c, 0x4a6ad0, 0xe8b050][i % 4])); } im.count = i; im.computeBoundingSphere(); G.add(im);
  }

  // ------------------------------------------------------------------ the shipwreck: a wooden ship on her side in the sand, one flank torn open
  // in her own measures: z along her (bow at +), x across, y up from the keel
  const ship = new THREE.Group(), LEN = 11, hb = (u) => 3.3 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), u > 0 ? 2.4 : 5)), 0.62), deckY = (u) => 4.3 + 1.1 * u * u;
  {
    const y0 = baseH(SHIP.x, SHIP.z); ship.position.set(SHIP.x, y0 - 0.7, SHIP.z); ship.rotation.set(0.05, SHIP.yaw, 0.2, 'YXZ'); G.add(ship); ship.updateMatrixWorld(true);
    const wood = tex('assets/build/planks_diff.jpg'), woodN = tex('assets/build/planks_nor.jpg', false), woodM = wet(std({ map: wood, normalMap: woodN, vertexColors: true, side: THREE.DoubleSide, roughness: 0.95 }));
    const side = (u, w, s, o) => { const b = hb(u), t = w * PI / 2; return o.set(s * b * Math.pow(Math.sin(t), 0.55), deckY(u) * (1 - Math.pow(Math.cos(t), 1.25)), u * LEN); };
    const gone = (u, w, s) => (s > 0 && Math.hypot((u + 0.05) / 0.3, (w - 0.55) / 0.42) < 1 + 0.22 * Math.sin(u * 40) * Math.sin(w * 23)) || (s < 0 && Math.hypot((u - 0.5) / 0.13, (w - 0.75) / 0.25) < 1 + 0.3 * Math.sin(u * 60)) || (w > 0.86 && Math.sin(u * 34 + s) > 0.55);
    const P = [], add = (g, hex = 0xffffff, uvk) => { if (g.index) g = g.toNonIndexed(); if (uvk) { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getZ(i) * uvk, (p.getX(i) + p.getY(i)) * uvk); } tint(g, (c, x, y, z) => c.set(hex).multiplyScalar(0.8 + 0.5 * Math.abs(n3(x * 0.7, y * 0.7, z * 0.7))).lerp(c2.setRGB(0.42, 0.6, 0.42), 0.35 * clamp(n3(x * 0.5 + 4, y * 0.5, z * 0.5) + 0.3, 0, 1))); P.push(g); return g; };
    const NU = 88, NW = 20; for (const s of [-1, 1]) { const pos = [], uv = []; for (let i = 0; i < NU; i++) for (let j = 0; j < NW; j++) { const u0 = i / NU * 1.98 - 0.99, u1 = (i + 1) / NU * 1.98 - 0.99, w0 = j / NW, w1 = (j + 1) / NW; if (gone((u0 + u1) / 2, (w0 + w1) / 2, s)) continue; for (const [u, w] of [[u0, w0], [u1, w0], [u1, w1], [u0, w0], [u1, w1], [u0, w1]]) { side(u, w, s, v); pos.push(v.x, v.y, v.z); uv.push(u * LEN * 0.3, w * 1.9); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); add(g); }
    for (let k = 0; k < 15; k++) for (const s of [-1, 1]) {      // her ribs, bare where the planks are gone
      const u = -0.9 + k * 0.128, pts = []; for (let j = 0; j <= 8; j++) { side(u, j / 8 * (s > 0 && Math.abs(u) < 0.3 ? rnd(0.75, 1) : 1), s, v); pts.push(new V3(v.x * 0.96, v.y + (j === 0 ? 0.05 : 0), v.z)); } add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.11, 6), 0xc9b294);
    }
    add(new THREE.BoxGeometry(0.34, 0.4, LEN * 1.96), 0xb39c80, 0.3); for (const s of [-1, 1]) { const pts = []; for (let i = 0; i <= 20; i++) { side(i / 10 * 0.98 - 0.98, 1, s, v); pts.push(v.clone()); } add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.12, 6), 0xc4ab8a); }
    for (let k = 0; k < 44; k++) { const u = -0.93 + k * 0.0425, b = hb(u); if (b < 0.3 || (u > -0.3 && u < 0.42) || rnd() < 0.15) continue; const g = new THREE.BoxGeometry(b * 2, 0.08, 0.42, 6, 1, 1); g.rotateY(rnd(-0.02, 0.02)).rotateZ(rnd() < 0.15 ? rnd(-0.1, 0.1) : 0).translate(0, deckY(u) - 0.1, u * LEN); add(g, 0xd2bb9a, 0.35); }
    // the cabin at the stern, the masts (one still up, one fallen across her), the bowsprit
    const cw = 2.5; for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.12, 1.9, 3.4).translate(s * cw, deckY(-0.75) + 0.9, -0.77 * LEN), 0xc8b090, 0.3); add(new THREE.BoxGeometry(cw * 2, 1.9, 0.12).translate(0, deckY(-0.75) + 0.9, -0.77 * LEN - 1.7), 0xc8b090, 0.3); for (let k = 0; k < 8; k++) if (k !== 3) add(new THREE.BoxGeometry(cw * 2 + 0.4, 0.09, 0.42).translate(0, deckY(-0.75) + 1.95, -0.77 * LEN - 1.6 + k * 0.45), 0xbfa683, 0.3);
    add(new THREE.CylinderGeometry(0.17, 0.27, 10.5, 10).rotateX(-0.06).translate(0, 7.6, -0.18 * LEN), 0xc2a785); add(new THREE.CylinderGeometry(0.09, 0.09, 5.2, 8).rotateZ(PI / 2 + 0.16).translate(0.2, 10.2, -0.2 * LEN), 0xc2a785); add(new THREE.CylinderGeometry(0.75, 0.6, 0.7, 12, 1, true).translate(0, 12, -0.14 * LEN), 0xb39c80);
    add(new THREE.CylinderGeometry(0.15, 0.24, 9, 10).rotateZ(1.32).rotateY(0.5).translate(4.6, 3.4, 0.36 * LEN), 0xc2a785); add(new THREE.CylinderGeometry(0.09, 0.17, 4.6, 8).rotateX(1.25).translate(0, 5.9, LEN * 1.12), 0xc2a785);
    for (let k = 0; k < 9; k++) { const g = new THREE.CylinderGeometry(0.3, 0.3, 0.8, 14, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = 1 + 0.18 * (1 - (p.getY(i) / 0.4) ** 2); p.setX(i, p.getX(i) * t); p.setZ(i, p.getZ(i) * t); } if (k % 3) g.rotateZ(PI / 2).rotateY(rnd(TAU)); const out = k > 4; g.translate(out ? rnd(3.5, 7) : rnd(-0.8, 0.8), out ? 0.9 - rnd(0.2) : 0.75, out ? rnd(-5, 5) : rnd(0.5, 6)); add(g, 0xa98a66); }
    const hull = new THREE.Mesh(merge2(P), woodM); hull.castShadow = hull.receiveShadow = true; ship.add(hull);
    const iron = std({ color: 0x3a4038, roughness: 0.75, metalness: 0.35 }), I = []; for (const [x, y, z, r] of [[1.6, 4.55, -1.4, 0.2], [-1.9, 4.55, 4.6, 0], [5.4, 0.55, 2.6, 1.1]]) I.push(new THREE.LatheGeometry([[0.001, -0.75], [0.16, -0.7], [0.2, -0.4], [0.15, 0.1], [0.12, 0.75], [0.15, 0.8], [0.15, 0.88], [0.08, 0.88], [0.07, 0.3]].map(a => new THREE.Vector2(...a)), 14).rotateX(PI / 2).rotateY(r + PI / 2).translate(x, y, z));
    { const A = [new THREE.CylinderGeometry(0.09, 0.09, 2.6, 8), new THREE.CylinderGeometry(0.06, 0.06, 1.5, 8).rotateZ(PI / 2).translate(0, 1.05, 0), new THREE.TorusGeometry(0.22, 0.05, 8, 16).translate(0, 1.5, 0), new THREE.TorusGeometry(0.95, 0.09, 8, 24, PI).rotateZ(PI).translate(0, -0.4, 0)]; for (const s of [-1, 1]) A.push(new THREE.ConeGeometry(0.2, 0.42, 4).rotateZ(s * 0.3).translate(s * 0.95, -0.28, 0)); I.push(mergeGeometries(A.map(g => g.index ? g.toNonIndexed() : g)).rotateX(-1.15).rotateY(0.7).translate(5.2, 1.1, 8.4)); }
    const im = new THREE.Mesh(mergeGeometries(I.map(g => { const n = g.index ? g.toNonIndexed() : g; return n; })), wet(iron)); im.castShadow = im.receiveShadow = true; ship.add(im);
    for (const s of [-1, 1]) for (let u = -0.92; u <= 0.93; u += 0.095) for (const w of [0.22, 0.5, 0.8]) { if (gone(u, w, s)) continue; side(u, w, s, v); v.x -= s * 0.1; ship.localToWorld(v); ball(v.x, v.y, v.z, 0.62); }
    for (const u of [-0.9, -0.8, -0.68, -0.56, -0.45, -0.34, 0.5, 0.62, 0.74, 0.86]) for (const x of [-0.66, 0, 0.66]) { v.set(x * hb(u), deckY(u), u * LEN); ship.localToWorld(v); ball(v.x, v.y, v.z, 0.55); } for (let k = 0; k < 9; k++) { v.set(0, 5.2 + k * 0.9, -0.18 * LEN); ship.localToWorld(v); ball(v.x, v.y, v.z, 0.45); }
  }
  function merge2(L) { return mergeGeometries(L.map(g => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) n.deleteAttribute(k); return n; })); }
  // the treasure chest in her hold
  const chest = { open: 0, goal: 0 }; {
    const B = std({ map: tex('assets/build/planks_diff.jpg'), color: 0xb58a60, roughness: 0.85, side: THREE.DoubleSide }), M = std({ color: 0xc79a3a, metalness: 0.75, roughness: 0.35 }), g = new THREE.Group(); g.position.set(0.1, 0.55, -5.2); g.rotation.z = -0.12; ship.add(g); const add = (geo, m, p = g) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
    add(new THREE.BoxGeometry(1.3, 0.6, 0.8).translate(0, 0.3, 0), B); const lid = new THREE.Group(); lid.position.set(0, 0.6, -0.4); g.add(lid); add(new THREE.CylinderGeometry(0.4, 0.4, 1.3, 18, 1, false, -PI / 2, PI).rotateZ(PI / 2).rotateX(-PI / 2).translate(0, 0, 0.4).scale(1, 0.8, 1), B, lid);
    add(mergeGeometries([-0.5, 0.5].map(x => new THREE.BoxGeometry(0.1, 0.63, 0.84).translate(x, 0.3, 0))), M); add(mergeGeometries([-0.5, 0.5].map(x => new THREE.TorusGeometry(0.41, 0.035, 6, 18, PI).rotateY(PI / 2).translate(x, 0, 0.4).scale(1, 0.82, 1))), M, lid); add(new THREE.BoxGeometry(0.18, 0.2, 0.06).translate(0, 0.56, 0.42), M);
    const C = []; for (let i = 0; i < 90; i++) C.push(new THREE.CylinderGeometry(0.06, 0.06, 0.018, 12).rotateX(rnd(-0.6, 0.6)).rotateZ(rnd(-0.6, 0.6)).translate(rnd(-0.55, 0.55), 0.52 + rnd(0.13), rnd(-0.32, 0.32))); const coins = add(mergeGeometries(C), std({ color: 0xffc83a, metalness: 0.9, roughness: 0.25, emissive: 0xb87410, emissiveIntensity: 0.55 })), gems = add(mergeGeometries([[-0.3, 0], [0.1, 0.15], [0.36, -0.1]].map(([x, z]) => new THREE.OctahedronGeometry(0.075).translate(x, 0.7, z))), std({ color: 0xff2f55, emissive: 0xa0102c, roughness: 0.1 })); coins.visible = gems.visible = false;
    chest.lid = lid; chest.gold = [coins, gems]; g.updateWorldMatrix(true, false); chest.at = g.localToWorld(new V3(0, 0.6, 0.5));
  }

  // ------------------------------------------------------------------ the sunken temple: steps, a ring of columns, and a great stone turtle
  const stoneM = wet(std({ vertexColors: true, roughness: 0.9 }), { tri: tex('assets/build/concrete_diff.jpg'), scale: 2.4 }), templeY = baseH(TEMPLE.x, TEMPLE.z), glow = new THREE.MeshBasicMaterial({ color: 0x35504c, fog: true }); let statueAt;
  {
    const P = [], T = new THREE.Matrix4().makeRotationY(TEMPLE.yaw).setPosition(TEMPLE.x, templeY, TEMPLE.z), add = (g, k = 1) => { g.applyMatrix4(T); tint(g, (c, x, y, z) => c.setRGB(1.5, 1.45, 1.28).multiplyScalar(k * (0.85 + 0.3 * Math.abs(n3(x * 0.8, y * 0.8, z * 0.8)))).lerp(c2.setRGB(0.5, 0.85, 0.5), 0.8 * clamp(n3(x * 0.4 + 2, y * 0.4, z * 0.4) + 0.25, 0, 1))); P.push(g); };
    for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(17 - i * 1.3, 0.5, 13 - i * 1.3).translate(0, 0.0 + i * 0.45, 0)); const top = 1.15;
    const column = (x, z, h, whole) => { const g = new THREE.CylinderGeometry(0.5, 0.62, h, 96, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 - 0.07 * Math.abs(Math.sin(a * 8)); p.setXYZ(i, p.getX(i) * k, p.getY(i) + (!whole && p.getY(i) > h / 2 - 0.01 ? (0.22 * Math.sin(a * 2 + x) + 0.1 * Math.sin(a * 5 + z)) : 0), p.getZ(i) * k); } g.computeVertexNormals(); add(g.translate(x, top + h / 2, z)); add(new THREE.BoxGeometry(1.6, 0.25, 1.6).translate(x, top + 0.1, z)); if (whole) { add(new THREE.CylinderGeometry(0.85, 0.52, 0.35, 24).translate(x, top + h + 0.15, z)); add(new THREE.BoxGeometry(1.8, 0.28, 1.8).translate(x, top + h + 0.45, z)); } v.set(x, 0, z).applyMatrix4(T); pillar(v.x, templeY + 0.5, v.z, 0.68, h + 1); };
    const H = 6.2; for (const [x, z, h] of [[-6.4, -4.4, H], [-2.2, -4.4, H], [2.2, -4.4, H], [6.4, -4.4, 3.1], [-6.4, 0, H], [6.4, 0, 1.6], [-6.4, 4.4, H], [6.4, 4.4, H], [-2.6, 4.4, 2.2]]) column(x, z, h, h === H);
    add(new THREE.BoxGeometry(10.6, 0.8, 1.3).translate(-2.1, top + H + 1, -4.4)); add(new THREE.BoxGeometry(1.3, 0.8, 10.4).translate(-6.4, top + H + 1, 0)); for (let y = 0; y < 3; y++) add(new THREE.BoxGeometry(7.4 - y * 2.4, 0.6, 1).translate(-2.4, top + H + 1.65 + y * 0.6, -4.4));
    for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(0.5, 0.55, 1.3, 28).rotateZ(PI / 2 + 0.06).rotateY(0.5 + i * 0.1).translate(7.6 + i * 1.35, 0.5 - i * 0.05, 6.4 - i * 0.7)); add(new THREE.BoxGeometry(3.4, 0.7, 1.2).rotateZ(0.35).rotateY(0.7).translate(4, 1.5, 6.9));
    add(new THREE.BoxGeometry(3.4, 1.1, 3.8).translate(0, top + 0.5, -0.4)); const g = stoneTurtle(); g.scale(1.55, 1.55, 1.55).rotateX(-0.12).translate(0, top + 1.05, -0.4); add(g.index ? g.toNonIndexed() : g, 1.05); mesh(merge(P), stoneM);
    statueAt = new V3(0, top + 2, -0.4).applyMatrix4(T); ball(statueAt.x, templeY + 2, statueAt.z, 1.9); const eyes = mergeGeometries([-1, 1].map(s => new THREE.SphereGeometry(0.085, 12, 8).translate(s * 0.212, top + 1.9, -0.4 + 2.05))); const e = mesh(eyes.applyMatrix4(T), glow, false); e.receiveShadow = false;
    // (a floor to swim over, not through)
    for (let x = -7; x <= 7; x += 2) for (let z = -5; z <= 5; z += 2) { v.set(x, -0.25, z).applyMatrix4(T); ball(v.x, v.y, v.z, 1.35); }
  }

  // ------------------------------------------------------------------ the blue hole: crystals that shine in the dark
  const crystal = new THREE.MeshStandardMaterial({ color: 0x58c8f0, emissive: 0x0f7fc0, emissiveIntensity: 0.8, roughness: 0.15, flatShading: true }); {
    const P = []; for (let i = 0; i < 34; i++) { const a = i * 2.4, d = HOLE.r * rnd(0.5, 0.94), x = HOLE.x + Math.cos(a) * d, z = HOLE.z + Math.sin(a) * d, y = baseH(x, z); for (let k = 0; k < 5; k++) { const h = rnd(0.4, 1.35); P.push(mergeGeometries([new THREE.CylinderGeometry(0.16, 0.12, h, 6).translate(0, h / 2, 0), new THREE.CylinderGeometry(0.001, 0.16, 0.35, 6).translate(0, h + 0.175, 0)]).rotateX(rnd(-0.5, 0.5)).rotateZ(-0.35 * Math.cos(a) * -1 + (k - 2) * 0.22).translate(x + (k - 2) * 0.12, y - 0.1, z + rnd(-0.2, 0.2))); } }
    const g = mergeGeometries(P); mesh(g, crystal, false);
  }

  // ------------------------------------------------------------------ fish
  // a fish is a flattened loft, 1 long, nose at +z: h(t) half height, w(t) half width, t from nose 0 to tail 1; paint(c, t, y) colours it
  function fish(h, w, paintF, { tail = 0.22, fin = 0.12, belly = 0.1 } = {}) {
    const N = 20, M = 12, pos = [], cs = [], idx = []; for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const t = i / N, a = j / M * TAU, H = h(t), Wd = w(t), y = Math.sin(a) * H, x = Math.cos(a) * Wd; pos.push(x, y, 0.5 - t * 0.82); paintF(col, t, y / 0.25); cs.push(col.r, col.g, col.b); if (i < N && j < M) { const k = i * (M + 1) + j; idx.push(k, k + M + 1, k + 1, k + 1, k + M + 1, k + M + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); g.setIndex(idx); g.computeVertexNormals();
    const tri = (pts, t) => { const f = new THREE.BufferGeometry(), a = []; for (const k of [[0, 1, 2], [0, 2, 3]]) for (const i of k) a.push(...pts[i]); f.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); f.computeVertexNormals(); return tint(f, (c, x, y) => paintF(c, t, y / 0.25)); };
    return merge([g, tri([[0, 0, -0.3], [0, tail, -0.52], [0, tail * 0.25, -0.44], [0, -tail * 0.05, -0.42]], 1), tri([[0, 0, -0.3], [0, tail * 0.05, -0.42], [0, -tail * 0.25, -0.44], [0, -tail, -0.52]], 1), tri([[0, h(0.3) * 0.9, 0.25], [0, h(0.4) + fin, 0.08], [0, h(0.75) + fin * 0.7, -0.16], [0, h(0.8) * 0.9, -0.2]], 0.5), tri([[0, -h(0.55) * 0.9, 0.05], [0, -h(0.8) * 0.9, -0.18], [0, -h(0.75) - belly * 0.7, -0.16], [0, -h(0.6) - belly, -0.04]], 0.5), ...[-1, 1].flatMap(s => [flat(new THREE.SphereGeometry(0.022, 8, 6).translate(s * w(0.13) * 0.86, h(0.13) * 0.25, 0.5 - 0.13 * 0.82), 0x080808), tri([[s * w(0.3) * 0.9, -0.01, 0.24], [s * (w(0.35) + 0.07), -0.05, 0.1], [s * (w(0.35) + 0.05), -0.09, 0.09], [s * w(0.3) * 0.9, -0.05, 0.2]], 0.5)])]);
  }
  const arc = (H, a = 0.75, b = 0.8) => (t) => H * Math.pow(Math.sin(PI * Math.pow(clamp(t, 0.001, 0.999), a)), b) * (1 - 0.25 * t) + 0.016;
  const mixC = (c, a, b, k) => c.set(a).lerp(c2.set(b), clamp(k, 0, 1));
  const fishM = () => wet(std({ vertexColors: true, roughness: 0.35, metalness: 0.15, side: THREE.DoubleSide }), { body: '{ float w = uT * 9.0 + id * 1.7; float k = clamp(0.35 - transformed.z, 0.0, 1.0); transformed.x += sin(w - transformed.z * 4.0) * k * k * 0.16; }', amount: 0.6 });
  const SPECIES = [
    { g: fish(arc(0.125), arc(0.06), (c, t, y) => mixC(c, 0xcfe0ea, 0x3f6f96, 0.5 + y * 2.2)), n: 260, size: [0.42, 0.6], R: [4.4, 2], path: [[500, -15, 306, 46, 24]], sp: 0.05 },                                                            // sardines, one big silver shoal
    { g: fish(arc(0.26, 0.7, 0.7), arc(0.055), (c, t, y) => mixC(c, 0xffd61f, 0xf0a010, t * 0.6), { tail: 0.17, fin: 0.1 }), n: 64, size: [0.45, 0.65], R: [1.8, 1.0], path: [[540, -21, 322, 20, 14], [478, -20, 322, 14, 17]], sp: 0.1 },   // yellow tangs
    { g: fish(arc(0.16), arc(0.07), (c, t, y) => mixC(c, 0x2fd0c8, 0x2a6fe0, t)), n: 130, size: [0.26, 0.38], R: [1.9, 1.3], path: [[556, -20.5, 345, 8, 9], [470, -21, 262, 10, 8], [528, -20, 262, 9, 9], [588, -21, 300, 10, 7]], sp: 0.16 },          // blue-green chromis over the mounds
    { g: fish(arc(0.27, 0.66, 0.66), arc(0.06), (c, t, y) => { const b = Math.sin(t * 17 + 0.6); mixC(c, 0xf7f2e0, 0x101014, sstep(0.05, 0.3, b)); if (t > 0.9) c.set(0xffd61f); }, { tail: 0.16, fin: 0.24, belly: 0.16 }), n: 34, size: [0.55, 0.85], R: [2.6, 1.2], path: [[TEMPLE.x, -19, TEMPLE.z, 9, 7], [452, -17, 300, 13, 9]], sp: 0.09 },      // striped angelfish
    { g: fish(arc(0.17, 0.72), arc(0.1), (c, t) => { c.set(0xf26a12); if (Math.abs(t - 0.27) < 0.045 || Math.abs(t - 0.56) < 0.05 || Math.abs(t - 0.86) < 0.03) c.set(0xffffff); else if (Math.abs(t - 0.27) < 0.065 || Math.abs(t - 0.56) < 0.07) c.set(0x18100c); }, { tail: 0.14, fin: 0.07 }), n: 36, size: [0.26, 0.38], home: true },                  // clownfish, at home in the anemones
    { g: fish(arc(0.19, 0.8, 0.75), arc(0.1), (c, t, y) => { mixC(c, 0x1fb0a8, 0x7a5ae0, 0.5 + 0.5 * Math.sin(t * 9 + y * 3)); if (y < -0.3) c.lerp(c2.set(0xff8ab0), 0.6); }), n: 22, size: [0.9, 1.4], R: [4.5, 1.6], path: [[520, -19, 320, 62, 38]], sp: 0.045 },       // parrotfish
  ];
  for (const S of SPECIES) {
    const im = S.im = new THREE.InstancedMesh(S.g, fishM(), S.n); im.frustumCulled = false; im.castShadow = S.size[0] > 0.28; G.add(im);
    S.F = Array.from({ length: S.n }, (_, i) => ({ k: S.home ? i % Math.max(1, anemones.length) : i % S.path.length, lag: rnd(0.5), a: rnd(TAU), d: Math.sqrt(rnd()), y: rnd(-1, 1), w: rnd(0.5, 1.3), s: rnd(...S.size), px: 0, py: 0, pz: 0, x: 0, yy: 0, z: 0, hx: 0, hy: 0, hz: 1, on: false }));
  }
  const way = (P, t, o) => { const a = t * TAU; return o.set(P[0] + Math.cos(a) * P[3] + Math.cos(a * 3 + 1) * P[3] * 0.12, P[1] + Math.sin(a * 2 + P[0]) * 1.6, P[2] + Math.sin(a) * P[4] + Math.sin(a * 2) * P[4] * 0.14); };
  const me = new V3();
  function swimFish(dt, time) {
    for (const S of SPECIES) {
      const F = S.F; for (let i = 0; i < F.length; i++) {
        const f = F[i]; if (S.home) { const A = anemones[f.k]; if (!A) continue; const a = f.a + time * f.w * 0.9; v.set(A.x + Math.cos(a) * 0.55 * (0.5 + f.d), A.y + 0.15 + 0.2 * Math.sin(a * 1.7 + i) + 0.2 * f.d, A.z + Math.sin(a * 1.3) * 0.5); }
        else { const P = S.path[f.k]; way(P, time * S.sp * 0.22 + f.lag * 0.05 + f.k * 0.3, v); const a = f.a + time * f.w * 0.22; v.x += Math.cos(a) * f.d * S.R[0]; v.y += f.y * S.R[1] * (0.7 + 0.3 * Math.sin(time * f.w + f.a)); v.z += Math.sin(a) * f.d * S.R[0]; const b = baseH(v.x, v.z) + 0.5; if (v.y < b) v.y = b; }
        // they dart aside when a turtle comes close
        const dx = v.x + f.px - me.x, dy = v.y + f.py - me.y, dz = v.z + f.pz - me.z, d = Math.hypot(dx, dy, dz), rr = S.home ? 1.5 : 3.6; if (d < rr && d > 1e-3) { const k = (rr - d) * 5 * dt / d; f.px += dx * k; f.py += dy * k * 0.6; f.pz += dz * k; } const e = Math.exp(-0.7 * dt); f.px *= e; f.py *= e; f.pz *= e;
        const x = v.x + f.px, y = v.y + f.py, z = v.z + f.pz; if (f.on && dt > 0) { const hx = (x - f.x) / dt, hy = (y - f.yy) / dt * 0.6, hz = (z - f.z) / dt, l = Math.hypot(hx, hy, hz); if (l > 0.02) { const k = 1 - Math.exp(-6 * dt); f.hx += (hx / l - f.hx) * k; f.hy += (hy / l - f.hy) * k; f.hz += (hz / l - f.hz) * k; } } f.x = x; f.yy = y; f.z = z; f.on = true;
        eu.set(-Math.atan2(f.hy, Math.hypot(f.hx, f.hz)), Math.atan2(f.hx, f.hz), 0, 'YXZ'); S.im.setMatrixAt(i, m4.compose(v.set(x, y, z), q.setFromEuler(eu), sc.setScalar(f.s)));
      }
      S.im.instanceMatrix.needsUpdate = true;
    }
  }

  // ------------------------------------------------------------------ the big ones: two rays and a whale
  const ray = (() => {
    const N = 40, M = 16, pos = [], cs = [], idx = []; for (const s of [1, -1]) { const o = pos.length / 3; for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const x = i / N * 2 - 1, a = Math.abs(x), w = j / M, lead = 0.62 * (1 - Math.pow(a, 1.35)) - 0.16 * a * a + 0.06 * Math.exp(-((a - 0.12) ** 2) / 0.002), trail = -0.5 * Math.pow(1 - a, 1.25) - 0.16 * a; const z = lerp(trail, lead, w), th = 0.2 * Math.pow(Math.max(0, 1 - a * 1.05), 1.5) * Math.pow(Math.sin(PI * clamp(w, 0.02, 0.98)), 0.7) + 0.004; pos.push(x * 2.1, s * th * 0.9, z * 2); col.set(s > 0 ? 0x1f2a36 : 0xe6e9ea); if (s > 0) col.lerp(c2.set(0xbcc8d0), 0.75 * sstep(0.3, 0.42, n3(a * 6 + 1, 1.5, z * 5))); cs.push(col.r, col.g, col.b); if (i < N && j < M) { const k = o + i * (M + 1) + j; s > 0 ? idx.push(k, k + 1, k + M + 1, k + 1, k + M + 2, k + M + 1) : idx.push(k, k + M + 1, k + 1, k + 1, k + M + 1, k + M + 2); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); g.setIndex(idx); g.computeVertexNormals(); return merge([g, flat(new THREE.ConeGeometry(0.035, 2.4, 6).rotateX(-PI / 2).translate(0, 0, -2.1), 0x1f2a36), ...[-1, 1].map(s => flat(new THREE.ConeGeometry(0.07, 0.5, 6).scale(1, 1, 0.5).rotateX(PI / 2 + 0.2).translate(s * 0.3, -0.03, 1.5), 0x26323e))]);
  })();
  const rays = new THREE.InstancedMesh(ray, wet(std({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.5 }), { body: '{ float a = abs(transformed.x) / 2.1; transformed.y += a * a * 1.05 * sin(uT * 1.5 + id * 2.0 - a * 1.1); }' }), 3); rays.frustumCulled = false; rays.castShadow = true; G.add(rays);
  const whale = (() => {
    const L = 15, N = 64, M = 30, pos = [], cs = [], idx = [], prof = [[0, 0.02, 0.02], [0.012, 0.42, 0.34], [0.05, 0.78, 0.66], [0.14, 1.15, 1.08], [0.28, 1.45, 1.5], [0.42, 1.5, 1.6], [0.58, 1.15, 1.3], [0.74, 0.62, 0.8], [0.88, 0.28, 0.42], [1, 0.12, 0.2]];
    const at = (t, k) => { let i = 0; while (i < prof.length - 2 && t > prof[i + 1][0]) i++; const a = prof[i], b = prof[i + 1]; return lerp(a[k], b[k], smooth(clamp((t - a[0]) / (b[0] - a[0]), 0, 1))); };
    for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const t = i / N, a = j / M * TAU, s = Math.sin(a), c = Math.cos(a), under = s < -0.15 && t < 0.56, gro = under ? 0.045 * Math.sin(a * 40) : 0, x = c * at(t, 1) * (1 + gro), y = s * at(t, 2) * (s < 0 ? 0.92 : 0.86) * (1 + gro) + (t < 0.2 ? -0.35 * (1 - t / 0.2) : 0); pos.push(x, y, L * (0.5 - t)); col.set(0x33485a).multiplyScalar(0.9 + 0.35 * n3(x, y * 2, t * 20)); col.lerp(c2.set(0xdfe7ea), sstep(-0.3, -0.62, s) * (1 - sstep(0.5, 0.72, t)) * 0.9); if (Math.abs(s + 0.12) < 0.05 && t < 0.2) col.multiplyScalar(0.45); cs.push(col.r, col.g, col.b); if (i < N && j < M) { const k = i * (M + 1) + j; idx.push(k, k + M + 1, k + 1, k + 1, k + M + 1, k + M + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); g.setIndex(idx); g.computeVertexNormals(); const P = [g];
    // a fin: u runs from root to tip; lead(u), trail(u): its edges along the body; span(u) out from it; th: thickness at the root
    const fin = (span, lead, trail, th, place) => {
      const pos = [], idx = [], A = 26, B = 20; for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) { const u = i / A, a = j / B * TAU, l = lead(u), t = trail(u), k = (1 - Math.cos(a)) / 2; pos.push(span * u, Math.sin(a) * th * Math.sqrt(Math.max(0.02, 1 - u)) * (1 - k * 0.55), lerp(l, t, k)); if (i < A && j < B) { const n = i * (B + 1) + j; idx.push(n, n + B + 1, n + 1, n + 1, n + B + 1, n + B + 2); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); tint(g, (c, x, y) => c.set(th < 0.12 || y >= -0.01 ? 0x33485a : 0xb9c6cc)); place(g); P.push(g);
    };
    const tip = (u, k = 0.5) => Math.pow(Math.max(0, 1 - u ** 4), k);
    for (const s of [0, 1]) {
      const turn = (g) => { if (s) { g.scale(-1, 1, 1); const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } } return g; };
      fin(4.1, u => -1.5 * u * u + 0.1 * u, u => -1.5 * u * u - 1.05 * tip(u) * (1 - 0.35 * u) - 0.02, 0.2, g => turn(g.rotateZ(-0.5).translate(0.75, -0.6, L * 0.25)));      // flippers
      fin(2.6, u => -0.95 * u ** 1.6, u => -0.95 * u ** 1.6 - 1.15 * tip(u) * (1 - 0.72 * u) - 0.02, 0.13, g => turn(g.translate(0, 0.02, -L / 2 + 0.65)));                       // flukes
      P.push(flat(new THREE.SphereGeometry(0.085, 12, 8).translate((s ? -1 : 1) * 1.1, -0.18, L * 0.355), 0x0a0a0a));
    }
    fin(0.75, u => -0.75 * u, u => -0.75 * u - 0.95 * tip(u) * (1 - 0.6 * u) - 0.02, 0.11, g => g.rotateZ(PI / 2).translate(0, 0.7, -L * 0.14));
    const m = mesh(merge(P), wet(std({ vertexColors: true, roughness: 0.55 }), { body: '{ float k = clamp(0.25 - transformed.z / 15.0, 0.0, 1.0); transformed.y += sin(uT * 0.9 + transformed.z * 0.16) * k * k * 2.1; }' })); m.frustumCulled = false; return m;
  })();
  const WHALE = [REEF.x, -14.2, REEF.z, 92, 50], body = [0, 1, 2, 3].map(() => { const b = { x: 0, y: -999, z: 0, r: 1.5 }; SEA.solids.push(b); return b; }); let whaleT = 0.1, songT = 9;
  function bigOnes(dt, time) {
    whaleT += dt * 0.0062; way(WHALE, whaleT, v); way(WHALE, whaleT + 0.004, v2); whale.position.copy(v); whale.rotation.set(-Math.atan2(v2.y - v.y, Math.hypot(v2.x - v.x, v2.z - v.z)) * 0.8, Math.atan2(v2.x - v.x, v2.z - v.z), 0.06 * Math.sin(time * 0.3), 'YXZ'); whale.updateMatrixWorld();
    body.forEach((b, i) => { v3.set(0, 0, 4.6 - i * 2.5).applyMatrix4(whale.matrixWorld); b.x = v3.x; b.y = v3.y; b.z = v3.z; b.r = [1.15, 1.6, 1.5, 1][i]; });
    for (let i = 0; i < 3; i++) { const P = [REEF.x + 12 * (i - 1), -15 - i * 1.5, REEF.z - 4 * i, 52 + i * 14, 27 + i * 6], t = time * (0.014 - i * 0.002) + i * 0.37; way(P, t, v); way(P, t + 0.005, v2); eu.set(-Math.atan2(v2.y - v.y, v.distanceTo(v2)) * 0.8, Math.atan2(v2.x - v.x, v2.z - v.z), 0.14, 'YXZ'); rays.setMatrixAt(i, m4.compose(v, q.setFromEuler(eu), sc.setScalar(1 - i * 0.18))); } rays.instanceMatrix.needsUpdate = true;
    if ((songT -= dt) < 0) { songT = rnd(16, 30); const d = whale.position.distanceTo(camera.position); if (SEA.under && d < 110) song(clamp(1.15 - d / 110, 0.1, 1)); }
  }
  // a whale's song: slow glides, low and hollow (sent past the muffling, which would swallow it)
  function song(vol) { const A = SU.audio; if (!A.audioOk?.()) return; const x = A.ctx, t0 = x.currentTime; for (let i = 0, t = t0; i < 4; i++) { const o = x.createOscillator(), g = x.createGain(), f = [150, 220, 120, 260][i] * rnd(0.9, 1.15), d = rnd(1.1, 2.1); o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * (i % 2 ? 0.6 : 1.7), t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16 * vol, t + d * 0.3); g.gain.linearRampToValueAtTime(0, t + d); o.connect(g).connect(A.out); o.start(t); o.stop(t + d + 0.05); t += d + 0.25; } }

  // ------------------------------------------------------------------ jellyfish, glowing over the blue hole
  const jelly = (() => {
    const P = [tint(new THREE.LatheGeometry([[0.001, 0.42], [0.2, 0.39], [0.38, 0.27], [0.47, 0.08], [0.45, -0.03], [0.4, 0.02], [0.28, 0.16], [0.001, 0.24]].map(a => new THREE.Vector2(...a)), 48), (c, x, y, z) => c.setScalar(0.65 + 0.6 * Math.abs(Math.sin(Math.atan2(z, x) * 8)) * (y > 0 ? 1 : 0.6)))];
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, r = i % 2 ? 0.42 : 0.14, L = i % 2 ? rnd(1.3, 2.1) : rnd(0.7, 1.1), g = new THREE.PlaneGeometry(i % 2 ? 0.018 : 0.1, L, 1, 12).translate(0, -L / 2, 0).rotateY(a).translate(Math.cos(a) * r, 0, Math.sin(a) * r); P.push(tint(g, c => c.setScalar(0.75))); } return merge(P);
  })();
  const jellies = new THREE.InstancedMesh(jelly, wet(new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide, roughness: 0.3, emissive: 0x8a5ad8, emissiveIntensity: 0.55 }), { body: '{ float b = sin(uT * 2.1 + id * 1.9); float h = transformed.y; if (h > -0.05) { transformed.xz *= 1.0 + 0.14 * b * (1.0 - h * 1.6); transformed.y += 0.05 * b; } else { transformed.x += 0.16 * -h * sin(uT * 1.6 + h * 3.5 + id); transformed.z += 0.16 * -h * cos(uT * 1.4 + h * 3.1 + id * 1.3); transformed.xz *= 1.0 + 0.1 * b * exp(h * 2.0); } }' }), 22); jellies.frustumCulled = false; G.add(jellies);
  const JL = Array.from({ length: 22 }, (_, i) => ({ x: HOLE.x + Math.cos(i * 2.4) * rnd(2, HOLE.r * 0.9), z: HOLE.z + Math.sin(i * 2.4) * rnd(2, HOLE.r * 0.9), y: rnd(-32, -15), s: rnd(0.7, 1.8), p: rnd(TAU) })); JL.forEach((j, i) => jellies.setColorAt(i, col.set([0xf2a8d8, 0xa8c8ff, 0xd8b0ff, 0xffd0b8][i % 4])));
  const placeJellies = (time) => { JL.forEach((j, i) => { eu.set(0.16 * Math.sin(time * 0.3 + j.p), time * 0.1 + j.p, 0.16 * Math.cos(time * 0.27 + j.p)); jellies.setMatrixAt(i, m4.compose(v.set(j.x + Math.sin(time * 0.11 + j.p) * 1.6, j.y + Math.sin(time * 0.23 + j.p) * 1.5, j.z + Math.cos(time * 0.09 + j.p) * 1.6), q.setFromEuler(eu), sc.setScalar(j.s))); }); jellies.instanceMatrix.needsUpdate = true; };

  // ------------------------------------------------------------------ twelve pearls, each in an open giant clam
  const inShip = ship.localToWorld(new V3(0.2, 0.75, 3.4)), onM = (i) => { const b = mounds[i % mounds.length]; return [b.x + b.r * 1.5, b.z + 0.6]; };
  const PEARLS = [[516, 240], onM(0), onM(3), [inShip.x, inShip.z, inShip.y], [ARCH.x, ARCH.z], [KELP.x + 3, KELP.z - 2], [TEMPLE.x + Math.sin(TEMPLE.yaw) * 4, TEMPLE.z + Math.cos(TEMPLE.yaw) * 4, templeY + 1.2], [HOLE.x, HOLE.z], onM(6), onM(9), [SHIP.x - 11, SHIP.z + 9], onM(15)].map(([x, z, y]) => new V3(x, y ?? baseH(x, z), z));
  const found = new Set(SU.store?.get('reef.pearls', []) ?? []), pearlM = new THREE.MeshPhysicalMaterial({ color: 0xfff4ec, emissive: 0x9a7f88, emissiveIntensity: 0.5, roughness: 0.12, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.5 }), pearls = new THREE.InstancedMesh(new THREE.SphereGeometry(0.19, 24, 16), pearlM, PEARLS.length);
  {
    const half = (s) => { const g = new THREE.SphereGeometry(0.62, 120, 12, 0, TAU, 0, PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i), a = Math.atan2(x, z + 0.62), d = Math.hypot(x, z + 0.62) / 1.24, k = 1 + 0.07 * Math.cos(a * 12) * d; p.setXYZ(i, x * k, y * 0.55 + 0.05 * Math.cos(a * 12) * d, (z + 0.62) * k); } g.computeVertexNormals(); tint(g, (c, x, y, z) => c.set(0xf4e8cc).multiplyScalar(0.85 + 0.2 * Math.cos(Math.atan2(x, z + 0.62) * 12))); if (s < 0) { g.scale(1, -1, 1); const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } } return g; };
    const g = merge([half(-1).translate(0, 0.35, -0.6), half(1).rotateX(-0.85).translate(0, 0.4, -0.6), tint(new THREE.TorusGeometry(0.42, 0.1, 8, 40).rotateX(PI / 2).scale(1, 0.7, 0.9).translate(0, 0.36, 0), (c, x, y, z) => c.set(0x4a5ad0).lerp(c2.set(0xc060c8), 0.5 + 0.5 * Math.sin(Math.atan2(z, x) * 14))), flat(new THREE.CircleGeometry(0.48, 24).rotateX(-PI / 2).translate(0, 0.34, 0), 0xf0c8c8)]), clams = new THREE.InstancedMesh(g, wet(std({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.6 })), PEARLS.length); clams.castShadow = clams.receiveShadow = true;
    PEARLS.forEach((p, i) => { q.setFromAxisAngle(Y, i * 1.3); clams.setMatrixAt(i, m4.compose(p, q, sc.setScalar(1.15))); }); clams.computeBoundingSphere(); pearls.frustumCulled = false; G.add(clams, pearls);
  }
  const showPearls = () => { PEARLS.forEach((p, i) => pearls.setMatrixAt(i, m4.compose(v.set(p.x, p.y + 0.62, p.z), q.identity(), sc.setScalar(found.has(i) ? 0.0001 : 1)))); pearls.instanceMatrix.needsUpdate = true; }; showPearls();
  const tone = (f, t = 0, d = 0.3, k = 0.12) => { const A = SU.audio; if (!A.audioOk?.()) return; const x = A.ctx, o = x.createOscillator(), g = x.createGain(), s = x.currentTime + t; o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(k, s); g.gain.exponentialRampToValueAtTime(0.0005, s + d); o.connect(g).connect(x.destination); if (A.muted) g.disconnect(); o.start(s); o.stop(s + d + 0.02); };
  // all twelve: the stone turtle's eyes light up, and your turtles wear a string of pearls
  const strings = []; function reward() {
    glow.color.set(0xffd860).multiplyScalar(2.2); if (strings.length) return; for (const h of SU.horses) if (h.R.turtle) { const sea = h.R.turtle.kind === 'sea', P = []; for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; P.push(new THREE.SphereGeometry(0.026, 10, 8).translate(Math.cos(a) * (sea ? 0.18 : 0.13), Math.sin(a) * (sea ? 0.16 : 0.135), 0.02 - 0.05 * Math.sin(a))); } const m = new THREE.Mesh(mergeGeometries(P), pearlM); m.position.set(0, sea ? 0.02 : 0.015, sea ? -0.05 : -0.04); h.R.turtle.neck.add(m); strings.push(m); }
  }
  if (found.size >= PEARLS.length) reward();

  // ------------------------------------------------------------------ everywhere at sea: the surface from below, light, specks, bubbles
  const nor = tl.load('assets/water/waternormals.jpg'); nor.wrapS = nor.wrapT = THREE.RepeatWrapping;
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000, 1, 1).rotateX(PI / 2), new THREE.ShaderMaterial({       // (faces down: from above it is not drawn)
    uniforms: { tN: { value: nor }, uT: SEA_U.uT, uFog: { value: SU.FOG }, uFar: { value: 80 }, uSun: { value: SU.sunDir }, uDay: { value: 1 } },
    vertexShader: 'varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vP; uniform sampler2D tN; uniform float uT, uFar, uDay; uniform vec3 uFog, uSun;
      void main(){
        vec3 d = vP - cameraPosition; float dist = length(d); d /= dist;
        vec3 n = texture2D(tN, vP.xz * 0.052 + uT * vec2(0.011, 0.007)).xyz + texture2D(tN, vP.xz * 0.019 - uT * vec2(0.006, 0.009)).xyz - 1.0;
        float up = d.y + dot(n.xy, vec2(0.16, 0.16)) * (0.35 + 0.65 * d.y);
        // straight above you the sky shows through a bright round window; further out the surface is a mirror of the deep
        float w = smoothstep(0.5, 0.82, up);
        vec3 deep = uFog * (1.0 + 0.55 * n.x + 0.9 * smoothstep(0.1, 0.5, up)), sky = mix(vec3(0.30, 0.78, 0.86), vec3(0.86, 0.98, 1.0), smoothstep(0.72, 1.0, up)) * (1.15 * uDay);
        vec3 c = mix(deep, sky, w);
        vec3 r = normalize(vec3(d.x * 1.33 + n.x * 0.35, d.y, d.z * 1.33 + n.y * 0.35)); c += vec3(1.0, 0.96, 0.8) * uDay * (pow(max(0.0, dot(r, uSun)), 60.0) * 2.6 + pow(max(0.0, dot(r, uSun)), 7.0) * 0.35);
        c = mix(c, uFog, smoothstep(2.0, uFar, dist)); gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  roof.position.set(0, SEA.level - 0.01, 0); roof.frustumCulled = false; scene.add(roof); roof.onBeforeRender = () => { const u = roof.material.uniforms; u.uFar.value = Math.max(20, scene.fog.far * 1.15); u.uDay.value = clamp(0.25 + SU.env.light * 0.8, 0.2, 1); };
  const air = new THREE.Group(); air.visible = false; scene.add(air);
  const shafts = (() => {      // shafts of sunlight: tall soft ribbons round you that always face you
    const N = 26, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = N; g.setAttribute('a', new THREE.InstancedBufferAttribute(Float32Array.from({ length: N * 4 }, () => rnd()), 4));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uT: SEA_U.uT, uSun: { value: SU.sunDir }, uK: { value: 1 } },
      vertexShader: `attribute vec4 a; uniform float uT; uniform vec3 uSun; varying vec2 vU; varying float vK; void main(){ vec2 c = cameraPosition.xz + (fract(a.xy - cameraPosition.xz / 64.0) - 0.5) * 64.0; float L = 19.0 + 8.0 * a.z, y = position.y; vec3 top = vec3(c.x, ${LV}, c.y), p = top - vec3(uSun.x, max(0.5, uSun.y), uSun.z) * (1.0 - y) * L; vec2 s = normalize(vec2(cameraPosition.z - c.y, c.x - cameraPosition.x) + 1e-4); p.xz += s * position.x * (0.35 + 1.5 * a.w) * (1.0 + 0.8 * (1.0 - y)); vU = vec2(position.x, y); float d = length(c - cameraPosition.xz); vK = (0.45 + 0.55 * sin(uT * (0.35 + a.z * 0.5) + a.x * 40.0)) * smoothstep(32.0, 20.0, d) * smoothstep(3.0, 9.0, d); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: 'varying vec2 vU; varying float vK; uniform float uK; void main(){ float e = 1.0 - vU.x * vU.x; gl_FragColor = vec4(vec3(0.55, 0.92, 1.0) * e * e * vU.y * vU.y * vK * 0.13 * uK, 1.0); }' })); m.frustumCulled = false; m.renderOrder = 5; air.add(m); return m;
  })();
  {   // specks adrift in the water
    const N = 520, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Float32Array.from({ length: N * 3 }, () => rnd()), 3)); const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: SEA_U.uT }, vertexShader: `uniform float uT; varying float vA; void main(){ vec3 p = cameraPosition + (fract(position + vec3(uT * 0.006, -uT * 0.004, uT * 0.005) - cameraPosition / 22.0) - 0.5) * 22.0; vec4 m = viewMatrix * vec4(p, 1.0); vA = smoothstep(11.0, 5.0, -m.z) * smoothstep(0.4, 1.5, -m.z) * step(p.y, ${LV}); gl_PointSize = clamp(26.0 / max(0.5, -m.z), 1.0, 5.0); gl_Position = projectionMatrix * m; }`, fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(0.8, 0.95, 0.95, vA * 0.34 * smoothstep(0.5, 0.1, d)); }' })); m.frustumCulled = false; m.renderOrder = 6; air.add(m);
  }
  const NB = 150, bub = { i: 0, p: new Float32Array(NB * 3).fill(-999), s: new Float32Array(NB), v: new Float32Array(NB), g: new THREE.BufferGeometry() }; {
    bub.g.setAttribute('position', new THREE.BufferAttribute(bub.p, 3)); bub.g.setAttribute('size', new THREE.BufferAttribute(bub.s, 1)); const m = bub.m = new THREE.Points(bub.g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uPx: { value: 900 } }, vertexShader: 'attribute float size; uniform float uPx; void main(){ vec4 m = viewMatrix * vec4(position, 1.0); gl_PointSize = size * uPx / max(0.3, -m.z); gl_Position = projectionMatrix * m; }', fragmentShader: 'void main(){ vec2 p = gl_PointCoord * 2.0 - 1.0; float d = dot(p, p); if (d > 1.0) discard; float rim = smoothstep(0.35, 0.95, d), hi = smoothstep(0.25, 0.0, length(p - vec2(-0.35, -0.4))); gl_FragColor = vec4(vec3(0.75, 0.95, 1.0) + hi, 0.1 + 0.55 * rim + 0.8 * hi); }' })); m.frustumCulled = false; m.renderOrder = 7; scene.add(m); m.visible = false;
  }
  const bubble = (x, y, z, n, spread = 0.12, size = 0.07) => { for (let k = 0; k < n; k++) { const i = bub.i = (bub.i + 1) % NB; bub.p[i * 3] = x + (Math.random() - 0.5) * spread; bub.p[i * 3 + 1] = y + (Math.random() - 0.5) * spread; bub.p[i * 3 + 2] = z + (Math.random() - 0.5) * spread; bub.s[i] = size * (0.35 + Math.random() * 0.9); bub.v[i] = 0.9 + Math.random() * 0.8; } };
  const blub = () => { const A = SU.audio; if (!A.audioOk?.()) return; for (let i = 0; i < 4; i++) { const x = A.ctx, o = x.createOscillator(), g = x.createGain(), t = x.currentTime + i * 0.07 + Math.random() * 0.03, f = 260 + Math.random() * 260; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.9, t + 0.07); g.gain.setValueAtTime(0.09, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.09); o.connect(g).connect(A.out); o.start(t); o.stop(t + 0.1); } };

  // ------------------------------------------------------------------ the diving mask and snorkel
  const masks = new WeakMap(); let maskParts = null; function mask(P, on) {
    let m = masks.get(P); if (!m && !on) return; if (!m) {
      if (!maskParts) { const sh = new THREE.Shape(), w = 0.073, h = 0.036; sh.moveTo(-w, h * 0.3); sh.quadraticCurveTo(-w, h, -w * 0.55, h); sh.lineTo(w * 0.55, h); sh.quadraticCurveTo(w, h, w, h * 0.3); sh.quadraticCurveTo(w, -h, w * 0.5, -h); sh.quadraticCurveTo(w * 0.22, -h, 0, -h * 0.35); sh.quadraticCurveTo(-w * 0.22, -h, -w * 0.5, -h); sh.quadraticCurveTo(-w, -h, -w, h * 0.3); const bend = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - 4.6 * p.getX(i) ** 2); g.computeVertexNormals(); return g; }, pts = sh.getPoints(14).map(p => new V3(p.x, p.y, 0));
        const snork = new THREE.CatmullRomCurve3([[0.0, -0.085, 0.118], [0.045, -0.09, 0.125], [0.098, -0.07, 0.07], [0.112, 0.02, 0.0], [0.116, 0.15, -0.03], [0.112, 0.25, -0.045]].map(a => new V3(...a)));
        maskParts = [[bend(mergeGeometries([new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 70, 0.0085, 8, true), new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new V3(p.x * 0.97, p.y * 0.97, -0.014)), true), 70, 0.0105, 8, true)])), new THREE.MeshStandardMaterial({ color: 0x12262c, roughness: 0.45 }), true], [bend(new THREE.ShapeGeometry(sh, 14)), new THREE.MeshPhysicalMaterial({ color: 0xbfeaf2, transparent: true, opacity: 0.22, roughness: 0.03, clearcoat: 1, depthWrite: false }), true], [new THREE.TubeGeometry(snork, 40, 0.0105, 10), new THREE.MeshStandardMaterial({ color: 0xff7a2a, roughness: 0.4 }), false]]; }
      m = new THREE.Group(); for (const [g, mat, face] of maskParts) { const o = new THREE.Mesh(g, mat); if (face) o.position.set(0, 0.004, 0.122); m.add(o); } m.visible = false; P.headG.add(m); masks.set(P, m);
    } m.visible = on;
  }

  // ------------------------------------------------------------------ places, pearls and the board
  const css = document.createElement('style'); css.textContent = `#su-reef { position: fixed; top: 146px; left: 50%; transform: translateX(-50%); z-index: 5; display: none; box-sizing: border-box; width: max-content; max-width: calc(100vw - 24px); pointer-events: none; color: #fff; background: rgba(8,44,58,0.78); border: 1px solid rgba(160,230,255,0.35); border-radius: 12px; padding: 7px 14px; font-size: 15px; font-weight: 600; text-align: center; font-variant-numeric: tabular-nums; }
body.touch #su-reef { top: auto; bottom: 236px; } #su-reef.show { display: block; } #su-reef small { display: block; font-size: 12.5px; font-weight: 500; opacity: .9; } #su-reef kbd { background: #d8f4ff; color: #0b3442; font-weight: 700; }`; document.head.append(css);
  const box = el('div'); box.id = 'su-reef'; box.setAttribute('role', 'status'); (document.getElementById('dock') || document.body).append(box); let shown = ''; const show = (h) => { if (h === shown) return; shown = h; box.innerHTML = h; box.classList.toggle('show', !!h); };
  const SITES = [{ id: 'coral', x: REEF.x + 12, z: REEF.z + 4, r: 26, y: -16, t: 'Le jardin de corail' }, { id: 'ship', x: SHIP.x, z: SHIP.z, r: 17, y: -11, t: 'L’épave du vieux bateau. Un trésor dort dans la cale !' }, { id: 'temple', x: TEMPLE.x, z: TEMPLE.z, r: 13, y: -12, t: 'Le temple de la grande tortue' }, { id: 'kelp', x: KELP.x, z: KELP.z, r: 20, y: -9, t: 'La forêt d’algues géantes' }, { id: 'hole', x: HOLE.x, z: HOLE.z, r: HOLE.r, y: -24, t: 'Le trou bleu et ses cristaux' }];
  const seen = new Set(SU.store?.get('reef.sites', []) ?? []); let gold = !!SU.store?.get('reef.gold', false); if (gold) { chest.goal = chest.open = 1; for (const o of chest.gold) o.visible = true; }
  const learned = { up: 0, down: 0 }, touch = () => document.body.classList.contains('touch');
  SU.interact.add({ id: 'reef-chest', icon: '💰', label: 'Ouvrir le coffre au trésor', modes: ['ride'], radius: 4, pos: chest.at, when: () => !chest.goal && !!SU.st.swim && Math.abs(SU.st.rootY - chest.at.y) < 3.5,
    action: () => { chest.goal = 1; gold = true; SU.store?.set('reef.gold', true); for (const o of chest.gold) o.visible = true; bubble(chest.at.x, chest.at.y + 0.2, chest.at.z, 40, 0.9, 0.1); blub(); [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.11, 0.6)); SU.toast('Le trésor de l’épave ! Des pièces d’or et des rubis !', 'good'); } });

  let breath = 2, mk = 0;
  const near = { x: REEF.x, z: REEF.z, r: 330 };
  SU.onUpdate((dt, time) => { const s = SU.st; me.set(s.x, s.rootY + 0.5, s.z); showSquares(); swimFish(dt, time); bigOnes(dt, time); placeJellies(time); crystal.emissiveIntensity = 0.75 + 0.3 * Math.sin(time * 1.3); if (chest.open !== chest.goal) { chest.open = Math.min(1, chest.open + dt * 0.8); } chest.lid.rotation.x = -1.9 * smooth(chest.open); }, { near, onRange: (on) => { G.visible = on; } });
  SU.onUpdate((dt, time) => {
    const s = SU.st, P = SU.player, B = SU.H?.B, swim = !!s?.swim && P?.mode === 'ride', under = SEA.under; air.visible = under; if (under) shafts.material.uniforms.uK.value = clamp(SU.env.light, 0.15, 1) * clamp(1.25 - (SEA.level - camera.position.y) / 26, 0.1, 1);
    // bubbles: every breath of the turtle and its rider, and little ones off fast flippers
    bub.m.visible = under; if (under) bub.m.material.uniforms.uPx.value = SU.renderer.domElement.height * 1.2;
    if (swim && s.swim.deep) { if ((breath -= dt) < 0) { breath = 2.6 + Math.random() * 2; const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw); bubble(s.x + fx * 1.6, s.rootY + 0.5, s.z + fz * 1.6, 7); P.headG.getWorldPosition(v); bubble(v.x + fx * 0.2, v.y + 0.05, v.z + fz * 0.2, 9, 0.1, 0.06); blub(); } if (Math.abs(s.speed) > 5 && Math.random() < dt * 7) { const k = Math.random() < 0.5 ? 1.3 : -1.3; bubble(s.x + Math.cos(s.yaw) * k, s.rootY + 0.4, s.z - Math.sin(s.yaw) * k, 2, 0.2, 0.04); } }
    if (under || swim) { for (let i = 0; i < NB; i++) { const k = i * 3; if (bub.p[k + 1] < -900) continue; bub.p[k + 1] += bub.v[i] * dt; bub.p[k] += Math.sin(time * 5 + i) * 0.12 * dt; bub.s[i] *= 1 + 0.06 * dt; if (bub.p[k + 1] > SEA.level - 0.05) bub.p[k + 1] = -999; } bub.g.attributes.position.needsUpdate = bub.g.attributes.size.needsUpdate = true; }
    if ((mk += dt) < 0.15) return; mk = 0;
    mask(P, swim); const gs = SU.features.multi?.ghosts; if (gs?.size) for (const g of gs.values()) if (g.P && g.s) mask(g.P, !!g.s.swim && g.P.mode === 'ride');
    if (!swim) { show(SU.course === 'reef' && P?.mode === 'ride' && B?.swims && Math.hypot(s.x - REEF.x, s.z - REEF.z) < 240 ? '🐢 Le récif de corail<small>Avance dans la mer, puis plonge !</small>' : SU.course === 'reef' && P?.mode === 'ride' && !B?.swims ? '🐢 Le récif de corail<small>Choisis une tortue pour plonger (Tab).</small>' : ''); return; }
    if (s.swim.vy > 1) learned.up += 0.15; if (s.swim.vy < -1) learned.down += 0.15;
    const d = Math.max(0, SEA.level - 0.5 - s.rootY), help = learned.up < 1.2 || learned.down < 1.2 ? (touch() ? 'Dive : plonger · Up : remonter' : '<kbd>X</kbd> plonger · <kbd>Espace</kbd> remonter') : '', here = inReef(s.x, s.z) < 1.25;
    show(here || help || d > 0.5 ? `🐢 ${d < 0.5 ? 'À la surface' : `${d.toFixed(0)} m de profondeur`}${here ? ` · Perles ${found.size}/${PEARLS.length}` : ''}${help ? `<small>${help}</small>` : ''}` : '');
    if (!here) return;
    for (const S of SITES) if (!seen.has(S.id) && s.rootY < S.y && Math.hypot(s.x - S.x, s.z - S.z) < S.r) { seen.add(S.id); SU.store?.set('reef.sites', [...seen]); SU.toast(`${S.t} (${seen.size}/${SITES.length})`, 'good'); tone(660, 0, 0.4); tone(880, 0.13, 0.5); }
    PEARLS.forEach((p, i) => { if (found.has(i) || Math.hypot(p.x - s.x, p.y + 0.3 - s.rootY, p.z - s.z) > 2.3) return; found.add(i); SU.store?.set('reef.pearls', [...found]); showPearls(); bubble(p.x, p.y + 0.6, p.z, 14, 0.3, 0.08); blub(); [784, 988, 1319].forEach((f, k) => tone(f, k * 0.09, 0.5)); if (found.size === PEARLS.length) { reward(); SU.toast('Les 12 perles ! La grande tortue de pierre ouvre les yeux, et ta tortue porte un collier de perles.', 'good'); } else SU.toast(`Une perle ! ${found.size} sur ${PEARLS.length}`, 'good'); });
  });
  SU.features.reef = { mounds, PEARLS, SITES, SHIP, TEMPLE, ARCH, KELP, HOLE, found, chest, group: G, whale, statueAt, inShip };
}
