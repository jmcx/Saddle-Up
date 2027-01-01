// What makes the bay an adventure: the volcano's lava, smoke and eruptions, a castle on a rock in the sea (a winged animal can land in
// its courtyard), sea stacks and a rock arch, hot-air balloons, a tall ship under sail, and clouds that hang on the mountains.
export function init(SU) {
  const { THREE, scene, camera, mergeGeometries, util: { clamp, lerp, TAU } } = SU, W = SU.world, I = W.ISLE, SEA = W.SEA.level;
  const V3 = THREE.Vector3, v = new V3(), q = new THREE.Quaternion(), sc = new V3(), m4 = new THREE.Matrix4(), col = new THREE.Color(), UP = new V3(0, 1, 0);
  let seed = 4711; const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
  const tl = new THREE.TextureLoader(), tex = (f) => { const t = tl.load(f); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const wob = (x, y, z) => Math.sin(x * 1.7 + y * 0.9) * Math.sin(z * 1.9 - y * 0.6) + 0.5 * Math.sin(x * 4.1 - z * 2.3 + y * 1.7) + 0.25 * Math.sin(x * 8.3 + z * 7.1 + y * 5.3);

  // a material mapped in metres from whichever way a face looks, with another picture where it faces up
  function faced(side, scale, top, topScale) {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.95, vertexColors: true }), u = { tS: { value: side }, tT: { value: top ?? side } };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying vec3 vWp, vWn;\nvoid main() {\n  vWp = (modelMatrix * vec4(position, 1.0)).xyz; vWn = mat3(modelMatrix) * normal;');
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform sampler2D tS, tT; varying vec3 vWp, vWn;\nvoid main() {').replace('#include <map_fragment>', `
        vec3 wn = normalize(vWn), ww = pow(abs(wn), vec3(4.0)); ww /= ww.x + ww.y + ww.z;
        vec3 sd = texture2D(tS, vWp.zy / ${scale.toFixed(2)}).rgb * ww.x + texture2D(tS, vWp.xy / ${scale.toFixed(2)}).rgb * ww.z + texture2D(tS, vWp.xz / ${scale.toFixed(2)}).rgb * ww.y;
        ${top ? `sd = mix(sd, texture2D(tT, vWp.xz / ${topScale.toFixed(2)}).rgb * vec3(0.75, 0.85, 0.6), smoothstep(0.62, 0.82, wn.y));` : ''}
        diffuseColor.rgb *= sd;`);
    };
    m.customProgramCacheKey = () => `faced${scale}${!!top}`;
    return m;
  }
  const paint = (g, hex, shade) => { if (g.index) g = g.toNonIndexed(); const p = g.attributes.position, a = new Float32Array(p.count * 3); col.set(hex); for (let i = 0; i < p.count; i++) { const k = shade ? shade(p.getX(i), p.getY(i), p.getZ(i)) : 1; a.set([col.r * k, col.g * k, col.b * k], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const at = (g, x, y, z, ry = 0, rx = 0, rz = 0) => { if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); return g.translate(x, y, z); };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n);
  const add = (list, mat, cast) => { const m = new THREE.Mesh(list.length > 1 ? mergeGeometries(list) : list[0], mat); m.castShadow = !!cast; m.receiveShadow = true; scene.add(m); return m; };
  const painted = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  const rockMat = faced(tex('assets/mountains/rock.jpg'), 17, tex('assets/mountains/turf.jpg'), 12);

  // ------------------------------------------------------------------ rocks in the sea. crag: a column with cliffs all round and a flat top
  function crag(x, z, r, top, { foot = 1.5, lean = 0, round = true } = {}) {
    const g = new THREE.CylinderGeometry(1, 1, 1, 56, 34, false), p = g.attributes.position, base = SEA - 9, hgt = top - base, s0 = x * 0.13 + z * 0.07;
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i), pz = p.getZ(i), t = p.getY(i) + 0.5, a = Math.atan2(pz, px), d = Math.hypot(px, pz), y = base + t * hgt;
      const ledge = 0.09 * Math.sin(t * 21 + 2 * Math.sin(a * 2 + s0)), prof = lerp(foot, 1, Math.pow(t, 0.55)) + ledge * (1 - t * t), n = wob(Math.cos(a) * 2.2 + s0, y * 0.055, Math.sin(a) * 2.2) * 0.17;
      const cap = round && t > 0.72 ? Math.sqrt(Math.max(0.02, 1 - Math.pow((t - 0.72) / 0.28, 2) * 0.97)) : 1, rr = r * d * (prof + n) * cap;
      p.setXYZ(i, x + Math.cos(a) * rr + lean * t * r, y + (round ? n * 6 * t : 0), z + Math.sin(a) * rr);
    }
    g.computeVertexNormals(); return paint(g, 0xffffff, (_, y) => lerp(0.5, 1, clamp((y - SEA) / 2.2, 0, 1)) * 1.15);        // dark where the waves wet it
  }
  const CASTLE = { x: 196, z: 306, y: 34, r: 30 };
  add([crag(CASTLE.x, CASTLE.z, 40, CASTLE.y, { round: false }),
    crag(262, 262, 9, 21, { lean: 0.3 }), crag(146, 350, 13, 27), crag(118, 318, 6, 11), crag(282, 250, 5, 9),
    crag(262, -250, 12, 30, { lean: 0.25 }), crag(285, -272, 7, 17), crag(236, -284, 8, 22, { lean: -0.3 }), crag(215, -262, 4.5, 8)], rockMat);
  {   // the arch: a bent, lumpy tube from the sea to the sea
    const c = new THREE.CatmullRomCurve3([[-30, -12, 0], [-25, 8, 1], [-15, 23, 2], [0, 28, 0], [15, 22, -2], [22, 6, -1], [25, -12, 0]].map(a => new V3(...a))), g = new THREE.TubeGeometry(c, 60, 6.5, 18), p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { const k = wob(p.getX(i) * 0.14, p.getY(i) * 0.14, p.getZ(i) * 0.14) * 1.7; p.setXYZ(i, p.getX(i) + n.getX(i) * k, p.getY(i) + n.getY(i) * k * 0.7, p.getZ(i) + n.getZ(i) * k * 1.3); }
    g.computeVertexNormals(); g.rotateY(0.7); g.translate(330, SEA, -298); add([paint(g, 0xffffff, (_, y) => lerp(0.5, 1, clamp((y - SEA) / 2.2, 0, 1)) * 1.15)], rockMat);
  }

  // ------------------------------------------------------------------ the castle in the sea
  {
    const S = [], T = [], G = [], stone = 0xffffff, { x: X, y: Y, z: Z, r } = CASTLE;
    const tower = (x, z, rad, h, roof) => {
      S.push(paint(at(cyl(rad, rad * 1.12, h + 3, 20), x, h / 2 - 1.5, z), stone), paint(at(cyl(rad * 1.16, rad, 1.1, 20), x, h + 0.5, z), stone));
      for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; S.push(paint(at(box(0.5, 1.1, rad * 0.42), x + Math.cos(a) * rad * 1.08, h + 1.5, z + Math.sin(a) * rad * 1.08, -a), stone)); }
      if (roof) { T.push(paint(at(new THREE.ConeGeometry(rad * 1.12, roof, 20), x, h + 1 + roof / 2, z), 0x35507c)); G.push(paint(at(cyl(0.06, 0.06, 3.2, 5), x, h + roof + 2.2, z), 0x6b5b45), paint(at(box(1.9, 0.9, 0.05), x + 0.98, h + roof + 3.2, z), 0xd63a2e)); }
      for (let k = 0; k < 3; k++) { const a = k * 2.1 + x, y = h * (0.45 + 0.18 * k); G.push(paint(at(box(0.16, 1.2, 0.5), x + Math.cos(a) * rad * 1.02, y, z + Math.sin(a) * rad * 1.02, -a), 0xffd27a)); }
    };
    const N = 6, P = Array.from({ length: N }, (_, i) => { const a = i / N * TAU + 0.3; return [Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86]; });
    P.forEach(([x, z], i) => {
      tower(x, z, 3.1, 13 + (i % 3) * 2.5, 6 + (i % 2) * 2);
      const [x2, z2] = P[(i + 1) % N], L = Math.hypot(x2 - x, z2 - z), a = Math.atan2(z2 - z, x2 - x), mx = (x + x2) / 2, mz = (z + z2) / 2;
      S.push(paint(at(box(L, 10, 1.7), mx, 4, mz, -a), stone));
      for (let k = 1; k < L / 2 - 1; k++) S.push(paint(at(box(1.05, 1.1, 0.5), x + (x2 - x) * k * 2 / L, 9.5, z + (z2 - z) * k * 2 / L, -a), stone));
    });
    // the keep stands at the back; the courtyard is free for hooves to land
    const kx = 9, kz = 12; S.push(paint(at(box(13, 22, 9.5), kx, 10, kz), stone), paint(at(box(8, 12, 8), kx - 9, 5, kz + 1), stone)); tower(kx + 6.5, kz - 4.5, 2.5, 29, 8); tower(kx - 6.5, kz + 3, 2.2, 25, 7); tower(kx, kz, 3.6, 33, 10);
    const gable = new THREE.ConeGeometry(7.2, 6, 4); gable.rotateY(Math.PI / 4); gable.scale(0.86, 1, 0.9); T.push(paint(at(gable, kx - 9, 14, kz + 1), 0x35507c));
    for (let i = 0; i < 4; i++) for (const y of [8, 14]) G.push(paint(at(box(0.9, 1.7, 0.2), kx - 4.5 + i * 3, y, kz - 4.8), 0xffd27a));
    const stoneMat = faced(tex('assets/build/stone_diff.jpg'), 3.2); stoneMat.color.setRGB(2.1, 1.95, 1.7);
    for (const m of [add(S, stoneMat), add(T, painted), add(G, painted)]) m.position.set(X, Y, Z);
    const yard = new THREE.Mesh(new THREE.CircleGeometry(r * 0.84, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: (() => { const t = tex('assets/build/stone_diff.jpg'); t.repeat.set(14, 14); return t; })(), color: 0xcfc4b0, roughness: 0.95 }));
    yard.position.set(X, Y + 0.06, Z); yard.receiveShadow = true; scene.add(yard);
    W.SPACE.platforms.push({ x: X, y: Y + 0.03, z: Z, r: r * 1.0, h: 0.03 });
    let seen = false;
    SU.onUpdate(() => { const s = SU.st; if (!seen && !s.fly && Math.abs(s.rootY - Y) < 1 && Math.hypot(s.x - X, s.z - Z) < r) { seen = true; SU.toast('🏰 Tu as découvert le château de la baie !', 'good'); } }, { near: { x: X, z: Z, r: 60 }, hz: 4 });
  }

  // ------------------------------------------------------------------ soft puffs that turn to face you (clouds, smoke, steam)
  const puffTex = (() => {
    const s = 128, c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d');
    for (let i = 0; i < 46; i++) { const a = rnd(TAU), d = Math.sqrt(rnd()) * 30, x = s / 2 + Math.cos(a) * d, y = s / 2 + Math.sin(a) * d * 0.85, r = rnd(12, 27), gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.20)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
    return new THREE.CanvasTexture(c);
  })();
  // at: x, y, z, size · look: width, opacity, brightness, turn. body: GLSL that may move c (centre), s (size) and o (opacity) with time t
  function puffs(n, body, U = {}) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const A = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), L = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('a', A); g.setAttribute('b', L);
    const u = { map: { value: puffTex }, t: { value: 0 }, uLight: { value: new THREE.Color() }, uHaze: { value: SU.FOG }, uVis: { value: 3000 }, uK: { value: 1 }, ...U };
    const mat = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
      vertexShader: `attribute vec4 a, b; uniform float t, uVis, uK; varying vec2 vUv; varying float vO, vB, vHz, vY; varying vec3 vC;
        void main(){ vec3 c = a.xyz; float s = a.w, o = b.y, ang = b.w, br = b.z; vec3 tint = vec3(0.0); ${body}
          vec4 mv = viewMatrix * vec4(c, 1.0); float d = -mv.z, cs = cos(ang), sn = sin(ang); vec2 p = mat2(cs, sn, -sn, cs) * position.xy; vY = p.y;
          mv.xy += p * vec2(s * b.x, s); vUv = position.xy * 0.5 + 0.5; vO = o * uK * smoothstep(2.0, 14.0, d); vB = br; vC = tint; vHz = 1.0 - exp(-d / uVis * 0.6); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 uLight, uHaze; varying vec2 vUv; varying float vO, vB, vHz, vY; varying vec3 vC;
        void main(){ float a = texture2D(map, vUv).a * vO; if (a < 0.004) discard;
          vec3 c = mix(uLight * vB * (0.72 + 0.28 * vY) + vC, uHaze, vHz); gl_FragColor = vec4(c, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 3; scene.add(m);
    return { m, u, A, L, set(i, ...x) { A.setXYZW(i, x[0], x[1], x[2], x[3]); L.setXYZW(i, x[4], x[5], x[6], x[7]); } };
  }
  const groups = [];
  // clouds along the mountains, drifting round the bay
  {
    const n = 64, C = puffs(n, `float w = a.x + t * 0.00045 * (0.6 + b.z), r = a.z; c = vec3(230.0 + cos(w) * r, a.y, sin(w) * r);`);
    let i = 0; while (i < n) { const a = rnd(TAU), r = rnd(1000, 1900), y = rnd(70, 190), k = 3 + Math.floor(rnd() * 4); for (let j = 0; j < k && i < n; j++) C.set(i++, a + (j - k / 2) * rnd(0.03, 0.055), y + rnd(-9, 12), r + rnd(-30, 30), rnd(34, 66), rnd(2.0, 3.2), rnd(0.35, 0.75), rnd(0.9, 1.05), rnd(-0.12, 0.12)); }
    groups.push(C);
  }

  // ------------------------------------------------------------------ the volcano
  const VX = I.x + I.hill.x, VZ = I.z + I.hill.z, VTOP = I.hill.h, VLAKE = VTOP - I.hill.pit + 2.5;
  const U = { t: { value: 0 }, hot: { value: 0.35 } };
  const lavaMat = new THREE.ShaderMaterial({ uniforms: { ...U, uHaze: { value: SU.FOG }, uVis: { value: 3000 } }, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2,
    vertexShader: `varying vec2 vUv; varying float vD; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float t, hot, uVis; uniform vec3 uHaze; varying vec2 vUv; varying float vD;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main(){
        vec2 p = vec2(vUv.x * 3.0, vUv.y - t * 0.22); float a = n(p * vec2(1.3, 0.9) + 0.6 * n(p * 2.3)), b = n(p * 3.1 + 4.0 + t * 0.05);
        float edge = 1.0 - pow(abs(vUv.x * 2.0 - 1.0), 3.0), crust = smoothstep(0.42, 0.62, a * 0.65 + b * 0.35 + 0.22 * (1.0 - edge) - 0.25 * hot);
        vec3 c = mix(mix(vec3(2.6, 0.55, 0.06), vec3(4.2, 2.0, 0.35), smoothstep(0.45, 0.15, a)), vec3(0.05, 0.02, 0.018), crust) * (0.75 + hot * 0.7);
        c = mix(c, uHaze, 1.0 - exp(-vD / uVis)); if (edge < 0.06 * (1.0 + 6.0 * b)) discard; gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const lake = new THREE.Mesh(new THREE.CircleGeometry(I.hill.rim * 0.8, 32).rotateX(-Math.PI / 2), lavaMat); lake.position.set(VX, VLAKE, VZ); scene.add(lake);
  // a ribbon of lava lying on the ground along a list of points
  function ribbon(pts, half, lift = 0.35) {
    const pos = [], uv = [], idx = []; let L = 0;
    pts.forEach(([x, z], i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, w = typeof half === 'function' ? half(i / (pts.length - 1)) : half;
      if (i) L += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
      for (const s of [-1, 1]) { const px = x - dz / l * w * s, pz = z + dx / l * w * s; pos.push(px, W.baseH(px, pz) + lift, pz); uv.push(s * 0.5 + 0.5, L * 0.13); }
      if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k, k - 1, k + 1); }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new THREE.Mesh(g, lavaMat); scene.add(m); return m;
  }
  const flows = [-2.55, -1.75, 2.95, 1.05].map((a0) => {       // streams that run down from the rim, always downhill, and stop before the track
    let x = VX + Math.cos(a0) * I.hill.rim * 1.3, z = VZ + Math.sin(a0) * I.hill.rim * 1.3, dx = Math.cos(a0), dz = Math.sin(a0); const pts = [[x - dx * 2.5, z - dz * 2.5], [x, z]];
    for (let i = 0; i < 70; i++) {
      const gx = (W.baseH(x + 2, z) - W.baseH(x - 2, z)) / 4, gz = (W.baseH(x, z + 2) - W.baseH(x, z - 2)) / 4, g = Math.hypot(gx, gz);
      if (g < 0.12 || W.trackD(x, z) < 13) break;
      dx = lerp(dx, -gx / g, 0.35); dz = lerp(dz, -gz / g, 0.35); const l = Math.hypot(dx, dz); dx /= l; dz /= l; x += dx * 1.3; z += dz * 1.3; pts.push([x, z]);
    }
    return ribbon(pts, (u) => lerp(1.3, 2.3, u) * (1 - Math.pow(u, 8)) + 0.15);
  });
  const SM = puffs(70, `float u = fract(a.x + t / 46.0), up = pow(u, 0.72); float w = a.y * 6.28 + t * 0.05;
      c = vec3(${VX.toFixed(1)} + cos(w) * (5.0 + u * 20.0) + u * u * 115.0, ${VLAKE.toFixed(1)} + up * 175.0 * (1.0 + 0.3 * boom), ${VZ.toFixed(1)} + sin(w) * (5.0 + u * 20.0) - u * u * 55.0);
      s = (6.0 + 36.0 * up) * a.w; o *= smoothstep(0.0, 0.05, u) * pow(1.0 - u, 1.3) * (1.0 + boom); ang += t * 0.05 * (a.y - 0.5);
      tint = vec3(1.5, 0.38, 0.06) * exp(-u * 20.0) * (0.6 + boom * 2.0);`.replace(/boom/g, 'uBoom'), { uBoom: { value: 0 } });
  SM.m.material.vertexShader = 'uniform float uBoom;\n' + SM.m.material.vertexShader;
  for (let i = 0; i < 70; i++) SM.set(i, i / 70 + rnd(0.006), rnd(), 0, rnd(0.8, 1.2), 1, rnd(0.5, 0.8), rnd(0.28, 0.5), rnd(TAU));
  groups.push(SM);
  // embers thrown out of the crater
  const EN = 700, eg = new THREE.BufferGeometry(), ev = new Float32Array(EN * 4); for (let i = 0; i < EN; i++) { const a = rnd(TAU), s = rnd(2, 13); ev.set([Math.cos(a) * s, rnd(16, 40), Math.sin(a) * s, rnd()], i * 4); }
  eg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(EN * 3), 3)); eg.setAttribute('a', new THREE.BufferAttribute(ev, 4));
  const EU = { age: { value: 99 }, size: { value: 1 } };
  const embers = new THREE.Points(eg, new THREE.ShaderMaterial({ uniforms: EU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 a; uniform float age, size; varying float vL; void main(){ float t = age - a.w * 5.0, T = a.y / 4.5 + 1.5; vec3 p = vec3(${VX.toFixed(1)}, ${VTOP.toFixed(1)}, ${VZ.toFixed(1)}) + vec3(a.x * t, a.y * t - 4.5 * t * t, a.z * t);
      vL = t < 0.0 || t > T ? 0.0 : 1.0 - t / T; vec4 mv = viewMatrix * vec4(p, 1.0); gl_PointSize = vL > 0.0 ? max(2.0, size * (0.7 + a.w) / -mv.z) : 0.0; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vL; void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5 || vL <= 0.0) discard; gl_FragColor = vec4(mix(vec3(2.2, 0.35, 0.05), vec3(4.0, 2.4, 0.7), vL) * (1.0 - d * 1.6), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
  embers.frustumCulled = false; embers.visible = false; scene.add(embers);
  let boom = 0;
  function erupt(rumble = true) {
    boom = 1; EU.age.value = 0; embers.visible = true;
    const A = SU.audio; if (rumble && A.audioOk()) { const near = clamp(1 - Math.hypot(SU.st.x - VX, SU.st.z - VZ) / 500, 0.1, 1), t = A.ctx.currentTime + 0.02; for (let i = 0; i < 5; i++) A.noiseHit(t + i * 0.22, { type: 'lowpass', freq: 120 - i * 10, peak: 0.9 * near, decay: 1.4 }); }
  }

  // ------------------------------------------------------------------ hot-air balloons
  const BN = 6, skin = (() => {
    const pts = []; for (let i = 0; i <= 22; i++) { const u = i / 22; pts.push(new THREE.Vector2(Math.max(0.01, u < 0.62 ? 5.6 * Math.sin(Math.acos(clamp(1 - u / 0.62, -1, 1))) : lerp(5.6, 1.1, Math.pow((u - 0.62) / 0.38, 1.25))), 7 - u * 14.5)); }
    const g = new THREE.LatheGeometry(pts, 48).toNonIndexed(), p = g.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i += 3) { const a = Math.atan2(p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2), p.getX(i) + p.getX(i + 1) + p.getX(i + 2)), y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, w = Math.floor((a / TAU + 1) * 12 + 1e-4) % 2, k = w ? 1 : 0.16, pale = y > 0.2 && y < 2.2; for (let j = 0; j < 9; j++) c[i * 3 + j] = pale ? 1.6 : 0.25 + k * 0.9; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
  })();
  const balloons = new THREE.InstancedMesh(skin, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }), BN);
  const basketG = [paint(at(box(1.7, 1.2, 1.7), 0, -11, 0), 0x8a5f34), paint(at(box(1.9, 0.18, 1.9), 0, -10.4, 0), 0x5b3c20)]; for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) basketG.push(paint(at(cyl(0.03, 0.03, 3.1, 4), x * 0.85, -8.9, z * 0.85), 0x3a3026));
  const baskets = new THREE.InstancedMesh(mergeGeometries(basketG), painted, BN);
  const BC = [0xff3b30, 0xffb300, 0x2f8fff, 0x36c26a, 0xb35cff, 0xff6fae], BL = BC.map((c, i) => { balloons.setColorAt(i, col.set(c)); return { a: rnd(TAU), r: rnd(70, 190), cx: [20, 250, 420, 240, 560, -140][i], cz: [150, -190, 190, 210, -210, -210][i], y: rnd(46, 105), w: rnd(0.006, 0.013) * (i % 2 ? 1 : -1) }; });
  balloons.frustumCulled = baskets.frustumCulled = false; scene.add(balloons, baskets);

  // ------------------------------------------------------------------ a tall ship, sailing round the bay (x is forwards)
  const ship = (() => {
    const P = [], wood = 0x6a4226, hull = new THREE.BoxGeometry(30, 5.5, 8, 24, 5, 1), p = hull.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) / 15, t = p.getY(i) / 5.5 + 0.5, w = (1 - Math.pow(Math.abs(u), u > 0 ? 2.6 : 5) * (u > 0 ? 0.97 : 0.35)) * lerp(0.5, 1, Math.sqrt(t)); p.setXYZ(i, p.getX(i) * (u > 0 ? lerp(0.86, 1.08, t) : lerp(0.94, 1.02, t)), p.getY(i) + 1.7 * u * u * t, p.getZ(i) * w); }
    hull.computeVertexNormals(); P.push(paint(hull, wood, (x, y) => y > 1.1 && y < 2.0 ? 2.6 : 1));
    P.push(paint(at(box(6.5, 2.6, 6), -11.5, 4.4, 0), 0x7a4e2c), paint(at(box(7, 0.25, 6.5), -11.5, 5.8, 0), 0xc9a25e), paint(at(cyl(0.14, 0.24, 11, 7), 19.5, 5.9, 0, 0, 0, -1.2), 0x54361e));
    for (const [x, h, n] of [[9.5, 20, 3], [0.5, 24, 3], [-8.5, 17, 2]]) {
      P.push(paint(at(cyl(0.16, 0.34, h, 8), x, 2 + h / 2, 0), 0x54361e), paint(at(box(1.8, 0.7, 0.05), x - 0.9, 2.3 + h, 0), 0xd63a2e));
      for (let k = 0; k < n; k++) {
        const w = 13.5 - k * 2.6, sh = (h - 3.5) / n * 0.92, y = 4.6 + (k + 0.5) * (h - 3.5) / n, g = new THREE.PlaneGeometry(w, sh, 10, 6), q0 = g.attributes.position;
        for (let i = 0; i < q0.count; i++) { const a = q0.getX(i) / w * 2, b = q0.getY(i) / sh * 2; q0.setXYZ(i, x + 0.5 + 2.1 * (1 - a * a * 0.8) * (1 - b * b * 0.75), y + q0.getY(i), q0.getX(i) * (1 - 0.07 * (b + 1))); }
        g.computeVertexNormals(); P.push(paint(g, 0xf3e8cf, (_, yy, zz) => 0.94 + 0.06 * Math.sin(zz * 2.4)), paint(at(cyl(0.1, 0.1, w + 0.8, 6), x + 0.3, y + sh / 2, 0, 0, Math.PI / 2), 0x54361e));
      }
    }
    const jib = new THREE.BufferGeometry(); jib.setAttribute('position', new THREE.Float32BufferAttribute([10.5, 19, 0, 23.5, 7.6, 0, 11.5, 5, 0.8], 3)); jib.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 2)); jib.computeVertexNormals(); P.push(paint(jib, 0xf3e8cf));
    const m = add(P, painted); m.rotation.order = 'YXZ'; return m;
  })();
  const route = new THREE.CatmullRomCurve3([[262, 120], [250, 30], [262, -90], [250, -175], [380, -345], [590, -330], [770, -190], [800, 60], [720, 300], [500, 350], [330, 300]].map(([x, z]) => new V3(x, 0, z)), true, 'centripetal');
  const RL = route.getLength(), sp = new V3(), sd = new V3();

  // ------------------------------------------------------------------ every frame
  let nextBoom = 75;
  SU.onUpdate((dt, time) => {
    const sk = W.SPACE.k ?? 0, fog = scene.fog.far, vis = fog * (fog < 400 ? 0.8 : 1.3), sun = SU.gfx.sun;
    for (const g of groups) { g.u.t.value = time; g.u.uLight.value.copy(sun.color).multiplyScalar(0.18 * sun.intensity * clamp(SU.sunDir.y * 2.5 + 0.3, 0.3, 1)).add(col.copy(SU.FOG).multiplyScalar(0.72)); g.u.uVis.value = vis; g.u.uK.value = (1 - sk) * clamp((fog - 50) / 250, 0, 1); g.m.visible = g.u.uK.value > 0.02; }
    boom = Math.max(0, boom - dt / 9); SM.u.uBoom.value = boom; U.t.value = time; U.hot.value = 0.35 + boom * 0.65; lavaMat.uniforms.uVis.value = vis;
    if (embers.visible) { EU.age.value += dt; EU.size.value = innerHeight * 1.0; if (EU.age.value > 15) embers.visible = false; }
    if ((nextBoom -= dt) < 0) { nextBoom = 80 + Math.random() * 70; erupt(Math.hypot(SU.st.x - VX, SU.st.z - VZ) < 420); }
    BL.forEach((b, i) => { const a = b.a + time * b.w, x = b.cx + Math.cos(a) * b.r, z = b.cz + Math.sin(a) * b.r, y = b.y + 4 * Math.sin(time * 0.11 + i * 2); m4.compose(v.set(x, y, z), q.setFromAxisAngle(UP, time * 0.03 + i), sc.set(1, 1, 1)); balloons.setMatrixAt(i, m4); baskets.setMatrixAt(i, m4); });
    balloons.instanceMatrix.needsUpdate = baskets.instanceMatrix.needsUpdate = true;
    const u = (time * 3.2 / RL) % 1; route.getPointAt(u, sp); route.getTangentAt(u, sd);
    ship.position.set(sp.x, SEA + 1.1 + 0.22 * Math.sin(time * 0.8), sp.z); ship.rotation.set(0.035 * Math.sin(time * 0.62), Math.atan2(-sd.z, sd.x), 0.02 * Math.sin(time * 0.8 + 1));
  });
  SU.features.scenery = { erupt, lavaMat, ribbon, puffs, groups, castle: CASTLE, ship, balloons: BL, volcano: { x: VX, z: VZ, top: VTOP }, rockMat, faced, tex, flows };
}
