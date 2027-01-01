// La course du volcan: one lap of Sun Island against three riders. The track (SU.world.RACE, levelled into the island by the core) runs
// along the lagoon, up the flank of the volcano, through a lava tunnel full of crystals, over a plain of geysers and home along the beach.
//   geysers     blow in turn: ride over one as it blows and it throws you through the air, faster than you came
//   carrots     of gold: a burst of speed
//   fissures    of lava across the track: jump them, hot hooves slow you down
// Every horse can win: the others ride at the pace of the animal you are on. The best time of each level is kept.
const RIVALS = [
  { breed: (b) => b.kind === 'Zebra', name: 'Pépita', look: { jacket: 0xf2a51f, hair: 0x2a1a12, skin: 0xa9714b, bun: false, bangs: true }, col: '#f2a51f', lane: -1.6, pace: 1.0 },
  { breed: (b) => b.name === 'Friesian', name: 'Basile', look: { jacket: 0x7a3fc2, hair: 0x15110f, skin: 0xe2b396, bun: false, bangs: false }, col: '#a46be8', lane: 0.2, pace: 1.02 },
  { breed: (b) => /camargue/i.test(b.name), name: 'Colombe', look: { jacket: 0xe0457b, hair: 0xc9a05a, skin: 0xefc3a6, bun: true, bangs: false }, col: '#ff6d9d', lane: -3.4, pace: 0.98 },
];
const LEVELS = { doux: { name: 'Tranquille', k: 0.91, icon: '🌱' }, vif: { name: 'Rapide', k: 1.01, icon: '🔥' }, fou: { name: 'Volcanique', k: 1.14, icon: '🌋' } };
const PERIOD = 4.2, BLOW = 1.5, WARN = 0.9, MAXLAT = 15;

export function init(SU) {
  const { THREE, scene, mergeGeometries, util: { clamp, lerp, damp, smooth, TAU } } = SU, W = SU.world, { el } = SU.ui, SC = SU.features.scenery;
  const V3 = THREE.Vector3, C = W.RACE.curve, L = W.RACE.length, N = Math.round(L), STEP = L / N, P = [];
  for (let i = 0; i < N; i++) { const p = C.getPointAt(i / N), t = C.getTangentAt(i / N), l = Math.hypot(t.x, t.z); P.push({ x: p.x, y: p.y, z: p.z, tx: t.x / l, tz: t.z / l }); }
  const wrap = (s) => ((s % L) + L) % L, P_at = (s) => P[Math.floor(wrap(s) / STEP) % N];
  // a point on the track: s metres after the start, lat metres to the left
  const spot = (s, lat = 0, out = {}) => { const p = P_at(s); out.x = p.x + p.tz * lat; out.z = p.z - p.tx * lat; out.yaw = Math.atan2(p.tx, p.tz); out.y = W.groundH(out.x, out.z); return out; };
  const sOf = (k) => { const [x, z] = W.RACE.pts[k], X = W.ISLE.x + x, Z = W.ISLE.z + z; let b = 0, bd = 1e9; P.forEach((p, i) => { const d = Math.hypot(p.x - X, p.z - Z); if (d < bd) { bd = d; b = i; } }); return b * STEP; };
  // where along the track (near s0) a point is, and how far to the left
  function locate(x, z, s0, back = 14, ahead = 30) {
    let b = 0, bd = 1e9; const i0 = Math.round(s0 / STEP);
    for (let k = -back; k <= ahead; k++) { const i = (((i0 + k) % N) + N) % N, d = (P[i].x - x) ** 2 + (P[i].z - z) ** 2; if (d < bd) { bd = d; b = k; } }
    const p = P[(((i0 + b) % N) + N) % N]; return { s: (i0 + b) * STEP + (x - p.x) * p.tx + (z - p.z) * p.tz, lat: (x - p.x) * p.tz - (z - p.z) * p.tx };
  }
  const col = new THREE.Color(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new V3(), one = new V3(1, 1, 1), o = {};
  let seed = 99; const rnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + seed / 2147483647 * (b - a); };
  const paint = (g, hex) => { if (g.index) g = g.toNonIndexed(); const n = g.attributes.position.count, a = new Float32Array(n * 3); col.set(hex); for (let i = 0; i < n; i++) a.set([col.r, col.g, col.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const painted = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
  const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), cyl = (a, b, h, x = 0, y = 0, z = 0, n = 10) => new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z);

  // ------------------------------------------------------------------ the start: an arch of carved totems and a chequered line
  {
    const g = new THREE.Group(), S0 = spot(0), G = [];
    for (const s of [-1, 1]) {
      const x = s * 7.2; G.push(paint(cyl(0.62, 0.75, 6.6, x, 3.3, 0, 12), 0x6b4427));
      [[1.1, 0xd8472f], [2.9, 0xf2a51f], [4.7, 0x2f9d8f]].forEach(([y, c]) => {
        G.push(paint(cyl(0.86, 0.8, 1.45, x, y, 0, 12), c), paint(box(0.34, 0.9, 0.5, x, y, -0.9), 0xf3e2bd), paint(box(1.3, 0.22, 0.3, x, y + 0.48, -0.82), 0x3b2415), paint(box(0.9, 0.24, 0.2, x, y - 0.5, -0.82), 0xffffff));
        for (const k of [-1, 1]) G.push(paint(new THREE.SphereGeometry(0.17, 8, 6).translate(x + k * 0.38, y + 0.2, -0.8), 0xffffff), paint(new THREE.SphereGeometry(0.08, 6, 5).translate(x + k * 0.38, y + 0.2, -0.96), 0x111111), paint(box(0.7, 0.7, 0.12).rotateZ(k * 0.5).translate(x + k * 1.05, y + 0.25, 0), c));
      });
      W.colliders.push({ type: 'post', x: S0.x + Math.cos(S0.yaw) * x, z: S0.z - Math.sin(S0.yaw) * x, y: S0.y, r: 0.9, h: Infinity });
    }
    G.push(paint(cyl(0.16, 0.16, 15.4).rotateZ(Math.PI / 2).translate(0, 6.55, 0), 0x6b4427));
    const m = new THREE.Mesh(mergeGeometries(G), painted); m.castShadow = m.receiveShadow = true; g.add(m);
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 160; const c = cv.getContext('2d');
    const gr = c.createLinearGradient(0, 0, 1024, 0); gr.addColorStop(0, '#b3261e'); gr.addColorStop(0.5, '#f07a1c'); gr.addColorStop(1, '#b3261e'); c.fillStyle = gr; c.fillRect(0, 0, 1024, 160);
    c.fillStyle = '#fff'; for (let i = 0; i < 64; i++) for (const y of [0, 1, 8, 9]) if ((i + y) % 2) c.fillRect(i * 16, y * 16, 16, 16);
    c.font = '900 84px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 10; c.strokeStyle = '#3a0d08'; c.strokeText('COURSE DU VOLCAN', 512, 84); c.fillText('COURSE DU VOLCAN', 512, 84);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const bm = new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 });
    for (const s of [0, 1]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(12.6, 1.95), bm); b.position.set(0, 5.4, s ? 0.06 : -0.06); b.rotation.y = s ? 0 : Math.PI; g.add(b); }
    g.position.set(S0.x, S0.y - 0.1, S0.z); g.rotation.y = S0.yaw; scene.add(g);
    const cc = document.createElement('canvas'); cc.width = 128; cc.height = 16; const d = cc.getContext('2d'); for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { d.fillStyle = (i + j) % 2 ? '#15130f' : '#f6f1e4'; d.fillRect(i * 8, j * 8, 8, 8); }
    const lt = new THREE.CanvasTexture(cc); lt.magFilter = THREE.NearestFilter; lt.colorSpace = THREE.SRGBColorSpace;
    const ln = new THREE.Mesh(new THREE.PlaneGeometry(11.4, 1.4).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: lt, roughness: 1, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); ln.position.set(S0.x, S0.y + 0.05, S0.z); ln.rotation.y = S0.yaw; ln.receiveShadow = true; scene.add(ln);
  }

  // ------------------------------------------------------------------ torches along both edges (their flames flicker and glow at night)
  const TUN0 = sOf(9) + 8, TUN1 = sOf(10) + 6, inTunnel = (s) => { const x = wrap(s); return x > TUN0 && x < TUN1; };
  const torches = []; for (let s = 14; s < L - 8; s += 15) for (const k of [-1, 1]) if (!inTunnel(s) && !inTunnel(s - 5) && !inTunnel(s + 5)) torches.push(spot(s + (k > 0 ? 7 : 0), k * 6.3, {}));
  const poles = new THREE.InstancedMesh(mergeGeometries([paint(cyl(0.07, 0.1, 1.9, 0, 0.95, 0, 7), 0x5d3c22), paint(cyl(0.2, 0.1, 0.34, 0, 1.95, 0, 8), 0x3a2a1c), paint(box(0.24, 0.1, 0.24, 0, 1.2, 0), 0xe5552e)]), painted, torches.length);
  const flameM = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 1.35, 0.22) }), flames = new THREE.InstancedMesh(new THREE.ConeGeometry(0.15, 0.62, 7).translate(0, 0.28, 0), flameM, torches.length);
  torches.forEach((t, i) => { m4.makeTranslation(t.x, t.y, t.z); poles.setMatrixAt(i, m4); m4.makeTranslation(t.x, t.y + 2.08, t.z); flames.setMatrixAt(i, m4); });
  poles.castShadow = true; poles.computeBoundingSphere(); flames.computeBoundingSphere(); scene.add(poles, flames);

  // ------------------------------------------------------------------ the lava tunnel: a rocky vault over the track, crystals, and lava along both sides
  {
    const RW = 8.6, RH = 8.2, seg = 20, pos = [], idx = [], rows = []; let n = 0;
    const lump = (a, s) => 0.75 * Math.sin(a * 5 + s * 0.31) * Math.sin(s * 0.47 + a) + 0.35 * Math.sin(a * 11 - s * 0.9);
    for (const shell of [0, 1]) { rows.length = 0;
      for (let s = TUN0; s <= TUN1 + 0.1; s += 2) {
        const c = spot(s), row = [], cx = Math.cos(c.yaw), cz = -Math.sin(c.yaw);
        for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI, th = shell * (2.6 + 1.6 * Math.sin(a) + 0.8 * Math.sin(s * 0.3 + a * 3)), l = lump(a, s) * (shell ? 1.3 : 0.8), x = Math.cos(a) * (RW + th + l), y = Math.sin(a) * (RH + th + l) - 1.2; pos.push(c.x + cx * x, c.y + y, c.z + cz * x); row.push(n++); }
        if (rows.length) { const p = rows[rows.length - 1]; for (let k = 0; k < seg; k++) shell ? idx.push(p[k], p[k + 1], row[k], row[k], p[k + 1], row[k + 1]) : idx.push(p[k], row[k], p[k + 1], row[k], row[k + 1], p[k + 1]); }
        rows.push(row);
      }
    }
    const per = n / 2; for (const end of [0, per - seg - 1]) for (let k = 0; k < seg; k++) { const a = end + k, b = a + per; end ? idx.push(a, a + 1, b, b, a + 1, b + 1) : idx.push(a, b, a + 1, b, b + 1, a + 1); }        // the thickness of the rock at both mouths
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set([0.82, 0.6, 0.5], i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const mat = SC.faced(SC.tex('assets/mountains/rock.jpg'), 11); mat.side = THREE.DoubleSide; mat.shadowSide = THREE.DoubleSide;
    const vault = new THREE.Mesh(g, mat); vault.castShadow = vault.receiveShadow = true; scene.add(vault);
    const cry = []; for (let s = TUN0 + 2; s < TUN1 - 1; s += 0.8) for (let j = 0; j < 2; j++) { const a = rnd(0.16, Math.PI - 0.16), c0 = spot(s + rnd(-0.5, 0.5)), x = Math.cos(a) * (RW - 0.1), y = Math.sin(a) * (RH - 0.1) - 1.2; cry.push([c0.x + Math.cos(c0.yaw) * x, c0.y + y, c0.z - Math.sin(c0.yaw) * x, Math.cos(c0.yaw) * -Math.cos(a), -Math.sin(a), -Math.sin(c0.yaw) * -Math.cos(a), rnd(0.3, 0.95)]); }
    const shard = mergeGeometries([[0, 0, 1], [0.35, 0.2, 0.7], [-0.3, 0.25, 0.6], [0.05, -0.4, 0.5]].map(([x, z, h]) => new THREE.ConeGeometry(0.2 * h + 0.05, 1.5 * h, 5).rotateZ(-x * 1.2).rotateX(z * 1.2).translate(x, 0.6 * h, z)));
    const cryM = new THREE.MeshStandardMaterial({ roughness: 0.12, flatShading: true }); cryM.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * (0.45 + 1.5 * pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.0));'); };      // they glow, most at their edges
    const im = new THREE.InstancedMesh(shard, cryM, cry.length), tint = [[0.06, 0.5, 0.95], [0.62, 0.07, 0.8], [0.08, 0.75, 0.38], [0.95, 0.32, 0.05]];
    cry.forEach(([x, y, z, nx, ny, nz, k], i) => { q.setFromUnitVectors(v.set(0, 1, 0), new V3(nx, ny, nz)); im.setMatrixAt(i, m4.compose(new V3(x, y, z), q, new V3(k, k, k))); im.setColorAt(i, col.setRGB(...tint[Math.floor(rnd(0, 3.99))])); });
    im.computeBoundingSphere(); scene.add(im);
    for (const k of [-1, 1]) { const pts = []; for (let s = TUN0 - 6; s <= TUN1 + 6; s += 2) { const c0 = spot(s, k * 6.0); pts.push([c0.x, c0.z]); } SC.ribbon(pts, 0.5, 0.06); }
  }

  // ------------------------------------------------------------------ lava fissures to jump
  const FISS = [sOf(3) - 24, sOf(7) + 10, sOf(13) + 22].map((s) => { const pts = []; for (let k = -6; k <= 6; k++) { const c = spot(s + 0.28 * Math.sin(k * 2.1), k * 1.05); pts.push([c.x, c.z]); } SC.ribbon(pts, (u) => 0.55 * Math.sin(Math.PI * clamp(u, 0.04, 0.96)) + 0.12, 0.05); return s; });

  // ------------------------------------------------------------------ geysers
  const GEY = [[sOf(11) + 16, 2.2], [sOf(11) + 34, -2.2], [sOf(12) + 2, 0.4], [sOf(12) + 22, 2.6], [sOf(12) + 26, -2.6], [sOf(13) - 12, 0]].map(([s, lat], i) => ({ s, lat, ph: i * 1.37, ...spot(s, lat, {}) }));
  const phase = (g, time) => ((time + g.ph) % PERIOD);                // 0 to BLOW: blowing. The last WARN seconds: bubbling
  {
    const rim = mergeGeometries([paint(new THREE.TorusGeometry(1.15, 0.26, 7, 20).rotateX(Math.PI / 2), 0xe9dcc2), paint(new THREE.TorusGeometry(1.5, 0.2, 6, 20).rotateX(Math.PI / 2).translate(0, -0.07, 0), 0xd98a3d)]);
    rim.scale(1, 0.35, 1); const rims = new THREE.InstancedMesh(rim, painted, GEY.length), pools = new THREE.InstancedMesh(new THREE.CircleGeometry(1.05, 20).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x19b5b0, emissive: 0x0a5a58, roughness: 0.08 }), GEY.length);
    GEY.forEach((g, i) => { rims.setMatrixAt(i, m4.makeTranslation(g.x, g.y + 0.02, g.z)); pools.setMatrixAt(i, m4.makeTranslation(g.x, g.y + 0.05, g.z)); }); rims.receiveShadow = true; rims.computeBoundingSphere(); pools.computeBoundingSphere(); scene.add(rims, pools);
  }
  const jetM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, uL: { value: new THREE.Color() } },
    vertexShader: `attribute float k; varying vec2 vUv; varying float vK; void main(){ vUv = uv; vK = k; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float t; uniform vec3 uL; varying vec2 vUv; varying float vK; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main(){ vec2 p = vec2(floor(vUv.x * 14.0 + 0.5) * 0.0 + vUv.x * 14.0, vUv.y * 3.0 - t * 5.0); float a = n(p) * 0.6 + n(p * vec2(2.1, 2.7)) * 0.4; a = smoothstep(0.22 + 0.5 * vUv.y, 0.75, a + 0.35 * (1.0 - vUv.y)) * vK * (1.0 - vUv.y * vUv.y); if (a < 0.01) discard;
        gl_FragColor = vec4(uL * mix(vec3(0.75, 0.95, 1.0), vec3(1.1), a), a * 0.85);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const jg = mergeGeometries([new THREE.CylinderGeometry(1.35, 0.42, 1, 18, 1, true).translate(0, 0.5, 0), new THREE.CylinderGeometry(0.7, 0.3, 1.12, 12, 1, true).translate(0, 0.56, 0)]), jk = new THREE.InstancedBufferAttribute(new Float32Array(GEY.length), 1); jg.setAttribute('k', jk);
  const jets = new THREE.InstancedMesh(jg, jetM, GEY.length); jets.frustumCulled = false; jets.renderOrder = 4; scene.add(jets);
  const ST = 7, steam = SC.puffs(GEY.length * ST, `float u = fract(b.w + t / 3.2); c.y += 0.4 + u * 6.5; c.x += u * u * 2.6; s *= 0.5 + 1.9 * u; o *= smoothstep(0.0, 0.1, u) * (1.0 - u); ang = b.w * 6.0 + t * 0.2;`);
  GEY.forEach((g, i) => { for (let j = 0; j < ST; j++) steam.set(i * ST + j, g.x, g.y, g.z, rnd(0.9, 1.5), 1, 0.55, 1.05, j / ST + rnd(0, 0.1)); }); SC.groups.push(steam);

  // ------------------------------------------------------------------ golden carrots
  const CAR = []; for (let s = 52, i = 0; s < L - 30; s += 41, i++) { const lat = [2.6, -2.4, 0, -3.2, 3.2][i % 5]; if (FISS.some(f => Math.abs(f - s) < 7) || GEY.some(g => Math.abs(g.s - s) < 6)) continue; CAR.push({ s, lat, ...spot(s, lat, {}), got: false }); }
  const carrotG = mergeGeometries([paint(new THREE.ConeGeometry(0.2, 0.95, 12).rotateX(Math.PI), 0xffa412), ...[-0.35, 0, 0.35].map(a => paint(new THREE.ConeGeometry(0.06, 0.5, 5).translate(0, 0.25, 0).rotateZ(a).translate(0, 0.45, 0), 0x49b83a))]);
  const carrots = new THREE.InstancedMesh(carrotG, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.25, emissive: 0xff8a00, emissiveIntensity: 0.42 }), CAR.length); carrots.frustumCulled = false; carrots.castShadow = true; scene.add(carrots);

  // ------------------------------------------------------------------ the other riders (built the first time you race)
  let crew = null;
  function riders() {
    return crew ??= RIVALS.map((r) => {
      const B = SU.BREEDS.find(r.breed) ?? SU.BREEDS[0], R = SU.buildHorse(B); scene.add(R.root); SU.perf?.batchRig?.(R);
      const P0 = SU.buildPerson({ name: '', size: 0.9, ...r.look }); P0.mode = 'free'; scene.add(P0.group); SU.actions.seatPerson(P0, R); R.rider = P0;
      return { ...r, B, R, s: SU.newRigState(0, 0, 0), ctl: { target: 0, turnIn: 0, player: false, vol: 0.35, rearHeld: false }, prog: 0, lat: r.lane, want: r.lane, boost: 0, done: 0, hot: 0 };
    });
  }

  // ------------------------------------------------------------------ the board, the map and the big numbers
  const css = document.createElement('style');
  css.textContent = `
#su-race { position: fixed; top: 146px; left: 16px; z-index: 6; display: none; box-sizing: border-box; width: 250px; color: #fff; background: rgba(20,22,18,0.62); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); border: 1px solid rgba(255,255,255,0.22); border-radius: 14px; padding: 10px 14px; font-size: 14.5px; line-height: 1.4; }
#su-race.show { display: block; } body:not(.touch) #dock > #su-race { pointer-events: auto; }
#su-race .top { display: flex; justify-content: space-between; align-items: baseline; } #su-race .pos { font-size: 30px; font-weight: 800; } #su-race .pos small { font-size: 15px; font-weight: 600; opacity: .8; } #su-race .clk { font-size: 19px; font-weight: 700; font-variant-numeric: tabular-nums; }
#su-race canvas { display: block; width: 100%; margin-top: 4px; } #su-race .tip { font-size: 13px; opacity: .9; } #su-race ol { margin: 6px 0; padding-left: 24px; } #su-race li.me { font-weight: 800; color: #ffe08a; }
#su-race .row { display: flex; gap: 8px; margin-top: 8px; } #su-race button { font: inherit; font-size: 14px; font-weight: 650; cursor: pointer; color: #2a1d12; background: #f1e3c8; border: 1px solid #f1e3c8; border-radius: 10px; padding: 8px 12px; min-height: 40px; } #su-race button.alt { color: #fff; background: rgba(255,255,255,0.12); border-color: rgba(255,255,255,0.3); }
#su-raceBig { position: fixed; left: 50%; top: 36%; transform: translate(-50%, -50%); z-index: 6; pointer-events: none; font-size: min(24vw, 180px); font-weight: 800; color: #fff; text-shadow: 0 6px 30px rgba(0,0,0,0.55); opacity: 0; white-space: nowrap; }
#su-raceBig.go { font-size: min(13vw, 110px); color: #ffd06b; } #su-raceBig.pop { animation: su-racePop .95s ease-out; }
@keyframes su-racePop { 0% { opacity: 0; transform: translate(-50%, -50%) scale(1.5); } 15% { opacity: 1; transform: translate(-50%, -50%) scale(1); } 70% { opacity: 1; } 100% { opacity: 0; } }`;
  document.head.append(css);
  const board = el('div'); board.id = 'su-race'; board.setAttribute('role', 'status'); (document.getElementById('dock') || document.body).append(board);
  const bigEl = el('div'); bigEl.id = 'su-raceBig'; document.body.append(bigEl);
  const big = (t, go) => { bigEl.textContent = t; bigEl.className = go ? 'go' : ''; void bigEl.offsetWidth; bigEl.classList.add('pop'); };
  const posE = el('div', 'pos'), clkE = el('div', 'clk'), top = el('div', 'top'); top.append(posE, clkE);
  const map = document.createElement('canvas'); map.width = 444; map.height = 330; const mc = map.getContext('2d'), tip = el('div', 'tip'), rest = el('div');
  const bx = P.reduce((a, p) => [Math.min(a[0], p.x), Math.max(a[1], p.x), Math.min(a[2], p.z), Math.max(a[3], p.z)], [1e9, -1e9, 1e9, -1e9]), MS = Math.min(404 / (bx[1] - bx[0]), 290 / (bx[3] - bx[2]));
  const mx = (x) => 222 + (x - (bx[0] + bx[1]) / 2) * MS, my = (z) => 165 - (z - (bx[2] + bx[3]) / 2) * MS;     // north (+z) up, east (+x) right
  const ground = document.createElement('canvas'); ground.width = map.width; ground.height = map.height;
  { const g = ground.getContext('2d'); g.lineJoin = 'round'; for (const [w, c] of [[17, 'rgba(0,0,0,.45)'], [11, '#e9d6a4']]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); P.forEach((p, i) => i ? g.lineTo(mx(p.x), my(p.z)) : g.moveTo(mx(p.x), my(p.z))); g.closePath(); g.stroke(); }
    g.font = '44px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🌋', mx(SC.volcano.x), my(SC.volcano.z)); g.font = '26px system-ui'; g.fillText('💨', mx(GEY[2].x), my(GEY[2].z) + 30); g.fillText('🏁', mx(P[0].x) - 24, my(P[0].z)); }
  board.append(top, map, tip, rest);
  const secs = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0').replace('.', ',')}`, rank = (n) => n === 1 ? '1<small>er</small>' : `${n}<small>e</small>`;
  const btn = (label, alt, f) => { const b = el('button', alt ? 'alt' : null, label); b.addEventListener('click', () => { b.blur(); f(); }); return b; };
  function tone(f, at = 0, len = 0.25, peak = 0.2, type = 'triangle') { const A = SU.audio; if (!A.audioOk()) return; const t = A.ctx.currentTime + 0.01 + at, os = A.ctx.createOscillator(), g = A.ctx.createGain(); os.type = type; os.frequency.value = f; A.env(g, t, peak, 0.008, len); os.connect(g).connect(A.out); os.start(t); os.stop(t + len + 0.1); }
  const whoosh = (f, d, pk) => { const A = SU.audio; if (A.audioOk()) A.noiseHit(A.ctx.currentTime + 0.01, { type: 'bandpass', freq: f, q: 0.6, peak: pk, decay: d }); };

  // ------------------------------------------------------------------ the race
  const G = { phase: 'off', t: 0, T: 0, prog: 0, lat: 0, boost: 0, place: 4, level: SU.store.get('race.level', 'doux'), shown: 9, hot: 0, told: 0, steady: 0, order: [] };
  const IDX = SU.courses.findIndex(c => c.key === 'race');
  const riding = () => SU.player?.mode === 'ride';
  function begin() {
    Object.assign(G, { phase: 'count', t: 4.2, T: 0, prog: -7, lat: -3, boost: 0, place: 4, shown: 9, hot: 0, order: [], best: SU.store.get('race.best.' + G.level, null), record: false });
    for (const c of CAR) c.got = false;
    riders().forEach((r, i) => { spot(-7 + (i % 2) * 1.5, r.lane + 0.8, o); Object.assign(r.s, SU.newRigState(o.x, o.z, o.yaw)); Object.assign(r, { prog: -7, want: r.lane + 0.8, boost: 0, done: 0, hot: 0 }); r.ctl.target = 0; r.R.root.visible = true; });
    const s = SU.st; spot(-7, 3.4, o); Object.assign(s, { x: o.x, z: o.z, yaw: o.yaw, prevX: o.x, prevZ: o.z, speed: 0, rootY: o.y }); G.hold = { x: o.x, z: o.z, yaw: o.yaw };
    rest.textContent = ''; map.style.display = ''; board.classList.add('show'); SU.gait && SU.actions.setGait(0);
  }
  function stop() { if (G.phase === 'off') return; G.phase = 'off'; board.classList.remove('show'); if (crew) for (const r of crew) r.R.root.visible = false; }
  SU.on('reset', () => { if (SU.course === 'race' && riding()) begin(); else stop(); });
  const launch = (s, boostTo) => { s.jump = { state: 'air', t: 0, y: 0, vy: 9.2, base: s.rootY, T: 2 * 9.2 / 9.8, h: 4.3 }; s.speed = Math.max(s.speed, boostTo); };
  function finish() {
    const s = SU.st; G.phase = 'done'; G.place = 1 + crew.filter(r => r.done).length;
    G.record = G.best == null || G.T < G.best; if (G.record) SU.store.set('race.best.' + G.level, Math.round(G.T * 10) / 10);
    if (G.place === 1) { SC.erupt(); big('Victoire !', true); [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.13, 0.4)); SU.toast('🏆 Tu gagnes la course, le volcan te salue !', 'good'); SU.store.set('race.won', { ...SU.store.get('race.won', {}), [G.level]: true }); }
    else { big(`${G.place}e place`, true); tone(523, 0, 0.3); tone(659, 0.14, 0.4); SU.toast(G.place === 2 ? 'Deuxième ! Tu y étais presque.' : 'Arrivée ! Attrape les carottes d’or et saute avec les geysers.', 'good'); }
    G.order = [{ name: SU.player.look?.name ?? 'Toi', t: G.T, me: true }, ...crew.map(r => ({ name: r.name, t: r.done || G.T + Math.max(0.4, (L - r.prog) / Math.max(4, r.vmax ?? 9)) }))].sort((a, b) => a.t - b.t);
    map.style.display = 'none'; tip.textContent = G.record ? '⭐ Ton nouveau record !' : `Ton record : ${secs(G.best)}`; rest.textContent = '';
    const ol = el('ol'); G.order.forEach((x) => { const li = el('li', x.me ? 'me' : null); li.textContent = `${x.name} · ${secs(x.t)}`; ol.append(li); });
    const row = el('div', 'row'); row.append(btn('Rejouer', false, () => SU.actions.resetCourse('La course du volcan')), btn('Niveau', true, openMenu)); rest.append(ol, row);
  }
  function openMenu() {
    const won = SU.store.get('race.won', {});
    SU.ui.menu('🌋 La course du volcan', Object.entries(LEVELS).map(([k, l]) => { const b = SU.store.get('race.best.' + k, null); return { icon: won[k] ? '🏆' : l.icon, label: l.name, sub: b != null ? `Ton record : ${secs(b)}` : 'Pas encore de record', action: () => { G.level = k; SU.store.set('race.level', k); SU.actions.setCourse(IDX); } }; }),
      { intro: 'Un tour de l’île contre trois cavaliers.<br>🥕 Carotte d’or : tu vas plus vite.<br>💨 Geyser qui souffle : il te lance dans les airs.<br>🔥 Lave sur la piste : saute par-dessus !' });
  }
  { const g = spot(-12, -9.5); SU.interact.add({ id: 'race-menu', label: 'La course du volcan 🌋', icon: '🌋', pos: { x: g.x, z: g.z }, radius: 16, modes: ['ride'], when: () => G.phase === 'off' || G.phase === 'done', action: openMenu }); }

  const crossed = (a, b, s) => a < s && b >= s;
  function rival(r, i, dt, time) {
    const s = r.s, me = SU.H.B.speed, vmax = r.vmax = 9.5 * me * r.pace * LEVELS[G.level].k, was = r.prog;
    const at = locate(s.x, s.z, r.prog); if (G.phase !== 'count') r.prog = at.s; r.lat = at.lat;
    if (G.phase === 'count') { r.ctl.target = 0; r.ctl.turnIn = 0; }
    else {
      const gap = G.prog - r.prog; let k = 1 + clamp(gap / 260, -0.09, 0.13);                       // they wait a little for you, and chase you a little
      if (r.done) k = 0.45; r.boost = Math.max(0, r.boost - dt); r.hot = Math.max(0, r.hot - dt); if (r.hot) k *= 0.6;
      r.ctl.target = vmax * k * (r.boost ? 1.22 : 1);
      if (s.speed < r.ctl.target - 1) s.speed += 1.6 * dt;
      r.want = damp(r.want, r.lane * 0.9 + 2.2 * Math.sin(r.prog * 0.021 + i * 2.1), 0.8, dt);
      const ahead = gap > 0 && gap < 9 ? 1 : 0; let w = r.want; if (ahead && Math.abs(w - G.lat) < 1.9) w = G.lat + (G.lat > 0 ? -2.3 : 2.3);            // overtake on the free side
      const c = spot(r.prog + 6 + s.speed * 0.6, clamp(w, -4.2, 4.2), o); let a = Math.atan2(c.x - s.x, c.z - s.z) - s.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); r.ctl.turnIn = clamp(a * 2.6, -1, 1); s.yaw += a * dt * 0.9;
      for (const f of FISS) if (!s.jump && crossed(was + 3.4, r.prog + 3.4, f)) s.jump = { state: 'prep', t: 0, y: 0, vy: 0, T: 1, h: 0.95 };
      for (const g of GEY) if (!s.jump && Math.abs(r.lat - g.lat) < 1.7 && crossed(was, r.prog, g.s) && phase(g, time) < BLOW) { launch(s, vmax * 1.2); r.boost = 1.6; }
      for (const c0 of CAR) if (!c0.got && Math.abs(r.lat - c0.lat) < 1 && crossed(was, r.prog, c0.s)) { c0.got = true; r.boost = 1.5; }
      if (!r.done && r.prog >= L) r.done = G.T;
    }
    SU.updateRig(r.R, s, r.ctl, dt, time);
  }
  let dim = 0, mapT = 0;
  SU.onUpdate((dt, time) => {
    const F = SU.camFocus(), night = clamp(1.5 - SU.gfx.sun.intensity, 0, 1); flameM.color.setRGB(3.4, 1.35, 0.22).multiplyScalar(0.8 + 0.4 * night);
    torches.forEach((t, i) => { const k = 0.85 + 0.25 * Math.sin(time * 11 + i * 1.9) + 0.12 * Math.sin(time * 23 + i); m4.compose(v.set(t.x, t.y + 2.08, t.z), q.setFromEuler(e.set(0.14 * Math.sin(time * 7 + i), 0, 0.16 * Math.sin(time * 5.3 + i * 2))), _s.set(1, k, 1)); flames.setMatrixAt(i, m4); }); flames.instanceMatrix.needsUpdate = true;
    // geysers
    jetM.uniforms.t.value = time; jetM.uniforms.uL.value.copy(SU.FOG).multiplyScalar(1.5);
    GEY.forEach((g, i) => {
      const p = phase(g, time), up = p < BLOW ? smooth(clamp(p / 0.22, 0, 1)) * (1 - smooth(clamp((p - BLOW + 0.5) / 0.5, 0, 1))) : 0, w = p > PERIOD - WARN ? 0.12 + 0.05 * Math.sin(time * 30) : 0, k = Math.max(up, w);
      if (g.was !== undefined && g.was > p && Math.hypot(F.x - g.x, F.z - g.z) < 45) whoosh(900, 1.1, 0.4 * (1 - Math.hypot(F.x - g.x, F.z - g.z) / 45)); g.was = p;
      jets.setMatrixAt(i, m4.compose(v.set(g.x, g.y, g.z), q.identity(), _s.set(0.5 + 0.8 * k, 0.001 + 9 * k, 0.5 + 0.8 * k))); jk.setX(i, k > 0 ? 1 : 0);
    }); jets.instanceMatrix.needsUpdate = true; jk.needsUpdate = true;
    CAR.forEach((c, i) => { m4.compose(v.set(c.x, c.y + 1.25 + 0.14 * Math.sin(time * 2.6 + i), c.z), q.setFromEuler(e.set(0.3, time * 2.4 + i, 0)), _s.setScalar(c.got ? 0.0001 : 1.15)); carrots.setMatrixAt(i, m4); }); carrots.instanceMatrix.needsUpdate = true;
    // it is dark in the tunnel
    const here = locate(SU.camera.position.x, SU.camera.position.z, (TUN0 + TUN1) / 2, 40, 40), inside = Math.abs(here.lat) < 9 && here.s > TUN0 + 1 && here.s < TUN1 - 1 && SU.camera.position.y < P_at(here.s).y + 9;
    dim = damp(dim, inside ? 1 : 0, 3, dt); if (dim > 0.01) { scene.environmentIntensity *= 1 - 0.6 * dim; }
  }, { near: { x: W.ISLE.x, z: W.ISLE.z, r: 420 }, onRange: (on) => { for (const m of [poles, flames, jets, carrots]) m.visible = on; } });
  const _s = new V3();

  SU.onUpdate((dt, time) => {
    if (G.phase === 'off') return;
    if (SU.course !== 'race' || !riding()) { stop(); return; }
    const s = SU.st, B = SU.H.B, was = G.prog;
    if (G.phase === 'count') {
      G.t -= dt; Object.assign(s, { x: G.hold.x, z: G.hold.z, yaw: G.hold.yaw, speed: 0 }); if (SU.gait) SU.actions.setGait(0);
      const n = Math.ceil(G.t - 0.4); if (n !== G.shown) { G.shown = n; if (n <= 3) { big(n > 0 ? String(n) : 'Partez !', n <= 0); tone(n > 0 ? 520 : 880, 0, n > 0 ? 0.14 : 0.5); } }
      if (G.t <= 0.4) { G.phase = 'run'; G.T = 0; SU.actions.setGait(3); s.speed = Math.max(s.speed, 2); }
    } else {
      if (G.phase === 'run') G.T += dt;
      const at = locate(s.x, s.z, G.prog), low = s.rootY - P_at(at.s).y < 7.5;
      if (Math.abs(at.lat) < MAXLAT && low) { G.prog = at.s; G.lat = at.lat; }
      const full = 9.5 * B.speed; G.boost = Math.max(0, G.boost - dt); G.hot = Math.max(0, G.hot - dt);
      if (s.stun <= 0 && SU.gait === 3) {
        if (s.speed < full) s.speed += 2.4 * dt;                                                         // race horses pick up quickly
        if (G.boost && !s.fly) s.speed = Math.max(s.speed, damp(s.speed, full * 1.34, 5, dt) + 4 * dt);
      }
      if (Math.abs(at.lat) > 7.4 && !s.fly && s.speed > full * 0.68 && !s.jump) { s.speed -= 9 * dt; }
      if (G.hot) s.speed = Math.min(s.speed, full * 0.55);
      if (G.phase === 'run') {
        for (const c of CAR) if (!c.got && Math.hypot(s.x - c.x, s.z - c.z) < 1.35 && s.rootY - c.y < 1.6) { c.got = true; G.boost = 1.9; tone(784, 0, 0.18); tone(1175, 0.08, 0.3); SU.toast('🥕 Carotte d’or ! Plus vite !', 'good'); }
        for (const g of GEY) if (Math.hypot(s.x - g.x, s.z - g.z) < 1.9 && phase(g, time) < BLOW * 0.9 && !s.fly && s.jump?.state !== 'air') { launch(s, full * 1.25); G.boost = 2.3; whoosh(1400, 0.9, 0.8); v.set(s.x, s.rootY + 0.3, s.z); SU.fx.splash.spawn(v, 40, 2.2); SU.toast('💨 Propulsion !', 'good'); }
        for (const f of FISS) if (crossed(was, G.prog, f) && Math.abs(G.lat) < 6.6 && s.jump?.state !== 'air' && !s.fly) { G.hot = 1.3; G.boost = 0; tone(180, 0, 0.3, 0.25, 'sawtooth'); v.set(s.x, s.rootY + 0.2, s.z); SU.fx.dust.spawn(v, 16, 1.2); SU.toast('🔥 Aïe, ça chauffe ! Saute par-dessus la lave.', 'warn'); }
        if (G.prog >= L) finish();
      }
      // shoulder to shoulder, nobody goes through anybody
      for (const r of crew) { const dx = s.x - r.s.x, dz = s.z - r.s.z, d = Math.hypot(dx, dz); if (d < 1.15 && d > 1e-3 && Math.abs(s.rootY - r.s.rootY) < 1.5) { const k = (1.15 - d) / d * 0.5; s.x += dx * k; s.z += dz * k; r.s.x -= dx * k; r.s.z -= dz * k; } }
      if (G.phase === 'run') {
        const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), p = P_at(G.prog), back = fx * p.tx + fz * p.tz < -0.3, msg = back ? '↩️ Demi-tour !' : !low ? '⬇️ Reste près du sol !' : Math.abs(at.lat) >= MAXLAT ? '↔️ Reviens sur la piste (R pour recommencer)' : '';
        tip.textContent = msg || (G.boost ? '⚡ Turbo !' : inTunnel(G.prog) ? '💎 Le tunnel de lave' : '');
      }
    }
    crew.forEach((r, i) => rival(r, i, dt, time));
    if (G.phase !== 'done') G.place = 1 + crew.filter(r => r.done || r.prog > G.prog).length;
    const ph = G.phase === 'count' ? `<small>${LEVELS[G.level].icon} ${LEVELS[G.level].name}</small>` : rank(G.place) + '<small>/4</small>'; if (ph !== G.ph) posE.innerHTML = G.ph = ph; clkE.textContent = secs(G.T);
    if ((mapT -= dt) < 0 && G.phase !== 'done') {
      mapT = 0.1; mc.clearRect(0, 0, map.width, map.height); mc.drawImage(ground, 0, 0);
      for (const [x, z, c, r] of [...crew.map(r => [r.s.x, r.s.z, r.col, 10]), [s.x, s.z, '#ffffff', 13]]) { mc.beginPath(); mc.arc(mx(x), my(z), r, 0, TAU); mc.fillStyle = c; mc.fill(); mc.lineWidth = 3; mc.strokeStyle = '#1b1712'; mc.stroke(); }
    }
  });
  SU.features.race = { open: openMenu, begin, state: G, length: L, geysers: GEY, fissures: FISS, carrots: CAR, tunnel: [TUN0, TUN1], spot, locate, get rivals() { return crew; } };
}
