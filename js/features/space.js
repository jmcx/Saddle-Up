// L'espace: fly a winged animal high enough and the sky turns dark (the core does that part, see SPACE in index.html).
// Up there: stars, six little planets you can land and walk on, aliens who wave and say hello, flying saucers, rocks,
// and the "Space course" (C): ten star gates between the planets, saucers and rocks to avoid, and a landing on the aliens' planet.
// The rider (yours and your friends') gets a cosmonaut helmet on the way up. F in space flies you back down to Earth.
//
// Cost: the planets are one mesh that is always drawn (you can see them from the yard, faint in the sky). Everything else is
// hidden, and nothing is animated, until someone is on the way up.
const PLANETS = [   // x, z over the map · alt: height of the middle above the ground · r: radius · h: half its thickness (they are squashed)
  { id: 'home', x: -60, z: -60, alt: 175, r: 15, h: 6, look: 'violet' },
  { id: 'alien', x: -100, z: -28, alt: 196, r: 20, h: 8, look: 'green' },
  { id: 'saturn', x: 75, z: -75, alt: 238, r: 24, h: 10, look: 'gas', ring: true },
  { id: 'moon', x: 125, z: 60, alt: 182, r: 14, h: 6, look: 'moon' },
  { id: 'red', x: -12, z: 42, alt: 262, r: 18, h: 8, look: 'red' },
  { id: 'blue', x: 130, z: -35, alt: 290, r: 11, h: 5, look: 'blue' },
];
const GATES = [[-30, 188, -50], [0, 196, -30], [30, 206, 0], [50, 214, 35], [45, 220, 75], [15, 214, 105], [-25, 206, 115], [-60, 214, 95], [-85, 224, 60], [-95, 216, 22]];   // x, height, z
const ALIENS = { alien: [[7, 3], [5, -6], [-3, -8], [-8, -1], [-6, 6], [2, 9]], home: [[6, 5]], moon: [[4, 2], [-3, 4]], red: [[5, -3], [-5, 4]], saturn: [[6, 6], [-7, 2]], blue: [[3, -2]] };
const RADIUS = 4.2, TUBE = 0.3, NEAR_MISS = 18, PENALTY = 3;
const HELLO = ['Bonjour, petit terrien !', 'Bienvenue sur notre planète !', 'Ton dragon est très beau !', 'Reviens nous voir bientôt !', 'Tu voles très bien !'];

export function init(SU) {
  const { THREE, scene, camera, mergeGeometries, util: { clamp, lerp, damp, smooth, TAU } } = SU, SP = SU.world.SPACE;
  if (!SP) return;
  const { el } = SU.ui, V3 = THREE.Vector3;
  const y0 = SU.world.groundH(0, 0);
  const n3 = (x, y, z) => Math.sin(x * 1.7 + Math.sin(z * 1.3)) * Math.sin(y * 2.1 + Math.sin(x * 0.9)) * Math.sin(z * 1.9 + Math.sin(y * 1.1));
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const col = new THREE.Color(), c2 = new THREE.Color();
  const tint = (geo, f) => {          // vertex colours from a function of the position
    const p = geo.attributes.position, a = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { f(col, p.getX(i), p.getY(i), p.getZ(i)); a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo;
  };
  const flat = (geo, hex) => tint(geo, (c) => c.set(hex));

  // ------------------------------------------------------------------ planets: one mesh, and a platform each for the core
  const LOOKS = {
    violet: (c, x, y, z) => c.set(0x8a63d2).lerp(c2.set(0xd3b6ff), smooth(clamp(n3(x * 3, y * 3, z * 3) + 0.5, 0, 1))),
    green: (c, x, y, z) => { c.set(0x3fae62).lerp(c2.set(0x9be07a), smooth(clamp(n3(x * 2.6 + 1, y * 2.6, z * 2.6) + 0.45, 0, 1))); if (n3(x * 7, y * 7, z * 7) > 0.55) c.lerp(c2.set(0xf2e36b), 0.8); },
    gas: (c, x, y) => c.set(0xe3b46c).lerp(c2.set(0xb9773f), 0.5 + 0.5 * Math.sin(y * 13 + Math.sin(x * 3) * 0.6)).lerp(c2.set(0xf6e2ad), 0.35 * (0.5 + 0.5 * Math.sin(y * 31))),
    moon: (c, x, y, z) => { c.set(0xc3c3cc); const n = n3(x * 5 + 2, y * 5, z * 5 + 1); if (n > 0.3) c.lerp(c2.set(0x82828e), smooth(clamp((n - 0.3) / 0.15, 0, 1)) * 0.85); },
    red: (c, x, y, z) => c.set(0xcf5a3c).lerp(c2.set(0x8a3120), smooth(clamp(n3(x * 3.3, y * 3.3 + 1, z * 3.3) + 0.5, 0, 1))),
    blue: (c, x, y, z) => { c.set(0x3f86e0).lerp(c2.set(0x9fd4ff), smooth(clamp(n3(x * 3, y * 3, z * 3 + 2) + 0.4, 0, 1))); if (Math.abs(y) > 0.78) c.lerp(c2.set(0xffffff), 0.9); },
  };
  const planets = PLANETS.map(p => ({ ...p, y: y0 + p.alt, top: y0 + p.alt + p.h }));
  const byId = Object.fromEntries(planets.map(p => [p.id, p]));
  const topAt = (p, x, z) => p.y + p.h * Math.sqrt(Math.max(0, 1 - ((x - p.x) ** 2 + (z - p.z) ** 2) / (p.r * p.r)));
  {
    // each planet wears a photographic map (Solar System Scope, CC BY 4.0; assets/planets): the Moon, Mars, Jupiter and Neptune as
    // they are, two more tinted violet and green. Until a map has arrived (or if it cannot be had) the planet keeps its painted colours.
    const tl = new THREE.TextureLoader(), TINT = { violet: 0xc9a4ff, green: 0x8fe08a, gas: 0xffffff, moon: 0xffffff, red: 0xffffff, blue: 0xffffff };
    const map = (f, srgb = true) => { const t = tl.load('assets/planets/' + f); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
    for (const p of planets) {
      const geo = tint(new THREE.SphereGeometry(1, 48, 28), LOOKS[p.look]).scale(p.r, p.h, p.r);
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, emissive: 0x2a2a44, emissiveIntensity: 0.5 });
      tl.load('assets/planets/' + p.look + '.jpg', (t) => {
        t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
        Object.assign(mat, { map: t, vertexColors: false, emissiveMap: t, emissive: new THREE.Color(TINT[p.look]).multiplyScalar(0.3), emissiveIntensity: 1 });
        mat.color.set(TINT[p.look]); if (p.look !== 'gas' && p.look !== 'blue' && p.look !== 'green') { mat.bumpMap = t; mat.bumpScale = 1.5; }
        mat.needsUpdate = true;
      });
      const m = new THREE.Mesh(geo, mat); m.position.set(p.x, p.y, p.z); m.receiveShadow = true; scene.add(m);
      if (p.ring) {
        // the ring: a photographed band of Saturn's rings, laid from the inner edge to the outer
        const rg = new THREE.RingGeometry(p.r * 1.3, p.r * 1.95, 96, 1), pos = rg.attributes.position, uv = rg.attributes.uv;
        for (let i = 0; i < pos.count; i++) uv.setXY(i, (Math.hypot(pos.getX(i), pos.getY(i)) - p.r * 1.3) / (p.r * 0.65), 0.5);
        const ring = new THREE.Mesh(rg.rotateX(-Math.PI / 2).rotateZ(0.22), new THREE.MeshBasicMaterial({ map: map('ring.png'), transparent: true, side: THREE.DoubleSide, depthWrite: false, color: 0xd8d0c0 }));
        ring.position.set(p.x, p.y, p.z); scene.add(ring);
      }
      SP.platforms.push({ x: p.x, y: p.y, z: p.z, r: p.r, h: p.h });
    }
  }
  const home = byId.home, goal = byId.alien;
  SP.start = { x: home.x, z: home.z, y: home.top, yaw: Math.atan2(GATES[0][0] - home.x, GATES[0][2] - home.z) };

  // ------------------------------------------------------------------ everything below is hidden until someone is on the way up
  const deco = new THREE.Group(); deco.visible = false; scene.add(deco);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new V3(1, 1, 1), sc = new V3(), Z = new V3(0, 0, 1);

  // stars all around (they follow the camera)
  const stars = (() => {
    const N = 1300, a = new Float32Array(N * 3), v = new V3();
    for (let i = 0; i < N; i++) { v.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize().multiplyScalar(700); a.set([v.x, v.y, v.z], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    pts.frustumCulled = false; deco.add(pts); return pts;
  })();

  // star gates and the trail of little stars between them
  const N = GATES.length;
  const centres = GATES.map(([x, h, z]) => new V3(x, y0 + h, z));
  const first = new V3(home.x, home.top + 1.5, home.z), last = new V3(goal.x, goal.top + 2, goal.z);
  const curve = new THREE.CatmullRomCurve3([first, ...centres, last], false, 'catmullrom', 0.5);
  const normals = centres.map((c, i) => new V3().subVectors(centres[i + 1] ?? last, centres[i - 1] ?? first).normalize());
  const rings = new THREE.InstancedMesh(new THREE.TorusGeometry(RADIUS + TUBE, TUBE, 10, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), N);
  const quats = normals.map(n => new THREE.Quaternion().setFromUnitVectors(Z, n));
  const place = (i, s) => { m4.compose(centres[i], quats[i], sc.setScalar(s)); rings.setMatrixAt(i, m4); rings.instanceMatrix.needsUpdate = true; };
  const NEXT = 0x6ff2ff, AHEAD = 0x5a86c9, DONE = 0x8fe38a, MISSED = 0x8a8496;
  const paint = (i, c) => { rings.setColorAt(i, col.set(c)); rings.instanceColor.needsUpdate = true; };
  for (let i = 0; i < N; i++) { place(i, 1); rings.setColorAt(i, col.set(AHEAD)); }
  rings.frustumCulled = false; deco.add(rings);
  const way = curve.getSpacedPoints(Math.round(curve.getLength() / 7));
  {
    const pts = way.filter(p => !centres.some(c => c.distanceTo(p) < 5.5) && p.distanceTo(first) > 6 && p.distanceTo(last) > 6);
    const dots = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.26), new THREE.MeshBasicMaterial({ color: 0xbfe9ff, fog: false }), pts.length);
    pts.forEach((p, i) => { m4.compose(p, q.identity(), one); dots.setMatrixAt(i, m4); });
    dots.frustumCulled = false; deco.add(dots);
  }

  // rocks beside the way: cutting a corner means weaving between them
  const rocks = [];
  {
    for (const k of [0, 3, 5, 6, 8]) {
      const a = centres[k], b = centres[k + 1] ?? last, mid = new V3().addVectors(a, b).multiplyScalar(0.5), d = new V3().subVectors(b, a).normalize();
      for (const side of [-1, 1]) for (let j = 0; j < 3; j++) {
        const off = 9 + rnd() * 9, along = (rnd() - 0.5) * 22;
        rocks.push({ x: mid.x + d.z * side * off + d.x * along, y: mid.y + (rnd() - 0.5) * 9, z: mid.z - d.x * side * off + d.z * along, r: 1.3 + rnd() * 1.9 });
      }
    }
    for (let j = 0; j < 14; j++) rocks.push({ x: (rnd() - 0.5) * 320, y: y0 + 170 + rnd() * 130, z: (rnd() - 0.5) * 320, r: 1.5 + rnd() * 3 });
    for (let i = rocks.length - 1; i >= 0; i--) {
      const r = rocks[i], p = new V3(r.x, r.y, r.z);
      if (way.some(w => w.distanceTo(p) < r.r + 6.5) || planets.some(pl => Math.hypot(pl.x - r.x, pl.z - r.z) < pl.r + r.r + 2 && Math.abs(pl.y - r.y) < pl.h + r.r + 2)) rocks.splice(i, 1);
    }
    const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: 0x9a8f86, flatShading: true, emissive: 0x2a2630 }), rocks.length);
    const e = new THREE.Euler();
    rocks.forEach((r, i) => { m4.compose(new V3(r.x, r.y, r.z), q.setFromEuler(e.set(rnd() * 6, rnd() * 6, rnd() * 6)), sc.set(r.r, r.r * (0.7 + rnd() * 0.3), r.r * (0.8 + rnd() * 0.3))); im.setMatrixAt(i, m4); });
    im.frustumCulled = false; deco.add(im);
    // a scanned moon rock (Poly Haven, CC0; assets/space) takes the faceted one's place once it has arrived, made to fill the same ball
    SU.scan?.load('assets/space/rock_hi.glb').then((parts) => {
      const g = parts.body; g.computeBoundingSphere(); const c = g.boundingSphere.center, k = 1 / g.boundingSphere.radius;
      g.translate(-c.x, -c.y, -c.z).scale(k, k, k);
      im.geometry.dispose(); im.geometry = g;
      im.material = new THREE.MeshStandardMaterial({ ...SU.scan.pbr('assets/space/rock', 1), emissive: 0x2a2630, emissiveIntensity: 0.6 });
      for (const t of ['map', 'normalMap', 'roughnessMap']) im.material[t].flipY = false;
    }).catch((e) => console.warn('scanned space rock not loaded, keeping the simple one', e));
  }

  // flying saucers: three patrol across the way, the others just wander
  const saucerGeo = (() => {
    const prof = [[0.01, -0.28], [0.9, -0.3], [2.1, -0.12], [2.45, 0], [2.1, 0.14], [1.0, 0.34], [0.01, 0.36]].map(([x, y]) => new THREE.Vector2(x, y));
    const parts = [flat(new THREE.LatheGeometry(prof, 28), 0xb9c0cc), flat(new THREE.SphereGeometry(0.95, 20, 10, 0, TAU, 0, Math.PI / 2).translate(0, 0.3, 0), 0x7fe6ff)];
    for (let i = 0; i < 8; i++) parts.push(flat(new THREE.SphereGeometry(0.16, 8, 6).translate(Math.cos(i * TAU / 8) * 1.75, 0.16, Math.sin(i * TAU / 8) * 1.75), i % 2 ? 0xffe066 : 0xff7ab0));
    return mergeGeometries(parts);
  })();
  const saucerMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x3a4658, emissiveIntensity: 0.8 });
  const mid = (a, b) => new V3().addVectors(centres[a], centres[b]).multiplyScalar(0.5);
  const saucers = [
    { c: mid(1, 2), R: 13, T: 8.5, ph: 0 }, { c: mid(4, 5), R: 12, T: 7.5, ph: 2 }, { c: mid(7, 8), R: 13, T: 9, ph: 4 },
    { c: new V3(byId.saturn.x, byId.saturn.top + 8, byId.saturn.z), R: 44, T: 26, ph: 1 },
    { c: new V3(goal.x, goal.top + 11, goal.z), R: 7, T: 14, ph: 3 },
    { c: new V3(10, y0 + 300, 10), R: 150, T: 70, ph: 5 },
  ].map(s => { const m = new THREE.Mesh(saucerGeo, saucerMat); deco.add(m); return { ...s, m, x: 0, y: 0, z: 0 }; });

  // aliens: small, green, big eyes, two antennae, one arm up to wave
  const alienGeo = (() => {
    const G = 0x67d35f, L = 0x9df08a, K = 0x16181c;
    const parts = [flat(new THREE.CapsuleGeometry(0.2, 0.26, 4, 12).translate(0, 0.42, 0), G), flat(new THREE.SphereGeometry(0.3, 18, 14).scale(1.1, 0.95, 1).translate(0, 0.98, 0), L)];
    for (const sx of [1, -1]) {
      parts.push(flat(new THREE.SphereGeometry(0.085, 10, 8).scale(1, 1.35, 0.5).translate(sx * 0.12, 1.0, 0.255), K));
      parts.push(flat(new THREE.CylinderGeometry(0.014, 0.014, 0.24, 6).translate(0, 0.12, 0).rotateZ(-sx * 0.3).translate(sx * 0.1, 1.24, 0), G), flat(new THREE.SphereGeometry(0.045, 8, 6).translate(sx * 0.172, 1.47, 0), 0xffe066));
      parts.push(flat(new THREE.CapsuleGeometry(0.055, 0.22, 3, 8).translate(0, 0.16, 0).rotateZ(-sx * (sx > 0 ? 2.5 : 0.5)).translate(sx * 0.2, 0.56, 0), G));
      parts.push(flat(new THREE.SphereGeometry(0.1, 8, 6).scale(1, 0.5, 1.4).translate(sx * 0.11, 0.05, 0.04), G));
    }
    return mergeGeometries(parts);
  })();
  const alienMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x1d3a1f, emissiveIntensity: 0.8 });
  const aliens = [];
  for (const [id, list] of Object.entries(ALIENS)) for (const [dx, dz] of list) {
    const p = byId[id], x = p.x + dx, z = p.z + dz, m = new THREE.Mesh(alienGeo, alienMat);
    const a = { m, p, x, z, y: topAt(p, x, z), ph: rnd() * 6, joy: 0, yaw: rnd() * 6 }; m.position.set(x, a.y, z); deco.add(m); aliens.push(a);
  }

  // ------------------------------------------------------------------ the cosmonaut helmet
  const glass = new THREE.SphereGeometry(0.168, 24, 16), collar = new THREE.TorusGeometry(0.112, 0.03, 8, 24).rotateX(Math.PI / 2).translate(0, -0.125, 0);
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xd6ecff, transparent: true, opacity: 0.24, roughness: 0.05, clearcoat: 1, depthWrite: false }), collarMat = new THREE.MeshLambertMaterial({ color: 0xf4f4f6 });
  const helmets = new WeakMap();
  function helmet(P, on) {
    if (!P?.headG) return false;
    let h = helmets.get(P);
    if (!h) { if (!on) return false; h = new THREE.Group(); h.add(new THREE.Mesh(collar, collarMat), new THREE.Mesh(glass, glassMat)); h.position.y = 0.012; h.visible = false; P.headG.add(h); helmets.set(P, h); }
    const was = h.visible; h.visible = on; return on && !was;
  }
  const altOf = (s) => s.rootY - SU.world.groundH(s.x, s.z);

  // ------------------------------------------------------------------ sounds
  function tone(freq, t0, dur, peak = 0.18, type = 'sine') {
    const A = SU.audio; if (!A.audioOk()) return;
    const t = A.ctx.currentTime + 0.01 + t0, o = A.ctx.createOscillator(), g = A.ctx.createGain();
    o.type = type; o.frequency.value = freq; A.env(g, t, peak, 0.01, dur); o.connect(g).connect(A.out); o.start(t); o.stop(t + dur + 0.1);
  }
  const blips = () => { for (let i = 0; i < 5; i++) tone(700 + Math.random() * 900, i * 0.09, 0.12, 0.12, 'square'); };

  // ------------------------------------------------------------------ the board
  const css = document.createElement('style');
  css.textContent = `
#su-space { position: fixed; top: 146px; left: 50%; transform: translateX(-50%); z-index: 5; display: none; box-sizing: border-box; width: max-content; max-width: calc(100vw - 24px); pointer-events: none;
  color: #fff; background: rgba(14,16,34,0.66); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); border: 1px solid rgba(160,200,255,0.3); border-radius: 12px; padding: 7px 14px; font-size: 15px; font-weight: 600; text-align: center; }
body.touch #su-space { top: auto; bottom: 236px; }
#su-space.show { display: block; } #su-space small { display: block; font-size: 12.5px; font-weight: 500; opacity: .85; }`;
  document.head.append(css);
  const box = el('div'); box.id = 'su-space'; box.setAttribute('role', 'status'); (document.getElementById('dock') || document.body).append(box);
  const secs = (t) => t.toFixed(1).replace('.', ',') + ' s';
  let shown = '';
  const show = (html) => { if (html !== shown) { shown = html; box.innerHTML = html; } box.classList.toggle('show', !!html); };

  // ------------------------------------------------------------------ the round
  const R = { k: 0, got: 0, t: 0, bumps: 0, flying: false, over: false, prev: null };
  function restart() {
    Object.assign(R, { k: 0, got: 0, t: 0, bumps: 0, flying: false, over: false, prev: null, record: false });
    for (let i = 0; i < N; i++) { place(i, 1); paint(i, i ? AHEAD : NEXT); }
  }
  SU.on('reset', () => { if (SU.course === 'space') restart(); });
  const running = () => SU.course === 'space' && R.flying && !R.over;

  let bumpT = 0;
  function bump(nx, nz, what) {
    if (bumpT > 0) return; bumpT = 1.2;
    const s = SU.st; s.rvx += nx * 8; s.rvz += nz * 8;
    SU.audio.audioOk() && SU.audio.noiseHit(SU.audio.ctx.currentTime + 0.01, { type: 'lowpass', freq: 320, q: 1, peak: 0.5, attack: 0.005, decay: 0.3 });
    if (running()) { R.bumps++; R.t += PENALTY; SU.toast(`Boum ! ${what} · +${PENALTY} secondes`, 'warn'); } else SU.toast(`Boum ! ${what}`, 'warn');
  }

  // ------------------------------------------------------------------ F: back down to Earth, and hello to the aliens
  const pp = {}; let inSpace = false, landedOn = null, greeted = null;
  const nearAliens = () => landedOn && aliens.some(a => a.p === landedOn && Math.hypot(a.x - SU.st.x, a.z - SU.st.z) < 16);
  SU.interact.add({ id: 'space-hello', label: 'Dire bonjour aux extraterrestres 👽', modes: ['ride'], radius: 3, priority: 1, pos: () => nearAliens() ? SU.personPos(pp) : null,
    action: () => { for (const a of aliens) if (a.p === landedOn) a.joy = 2.4; blips(); SU.ui.say(HELLO[Math.floor(Math.random() * HELLO.length)], { rate: 1.12, pitch: 1.9 }); } });
  SU.interact.add({ id: 'space-home', label: 'Retour sur Terre 🌍', modes: ['ride'], radius: 3, pos: () => inSpace ? SU.personPos(pp) : null,
    action: () => { const s = SU.st; s.fly ??= { vy: 0, t: 0, pitch: 0 }; s.fly.down = true; SU.toast('On redescend sur Terre ! 🌍', 'info'); } });

  // ------------------------------------------------------------------ every frame
  const p = new V3(), d = new V3();
  let helmT = 0;
  function tick(dt, time) {
    const s = SU.st, P = SU.player, B = SU.H?.B; if (!s || !P) return;
    const alt = altOf(s), riding = P.mode === 'ride', k = SP.k ?? 0;
    // helmets, a few times a second: mine, and my friends'
    if ((helmT -= dt) <= 0) {
      helmT = 0.15;
      if (helmet(P, riding && alt > SP.fade)) { SU.toast('🧑‍🚀 Casque de cosmonaute !', 'good'); tone(880, 0, 0.15); tone(1320, 0.12, 0.25); }
      const gs = SU.features.multi?.ghosts;
      if (gs?.size) for (const G of gs.values()) if (G.P && G.s) helmet(G.P, G.P.mode !== 'free' && altOf(G.s) > SP.fade);
    }
    const now = alt > SP.floor - 8;
    if (now && !inSpace) SU.toast('🚀 Tu es dans l’espace ! Tu peux te poser sur les planètes.', 'good');
    inSpace = now;
    const course = SU.course === 'space' && !SU.features.chrono?.race && !SU.features.chrono?.lobby;
    deco.visible = k > 0.01;
    if (!deco.visible) { if (shown) show(''); landedOn = null; return; }

    stars.position.copy(camera.position); stars.material.opacity = k * k;
    bumpT -= dt;
    // saucers
    for (const u of saucers) {
      const a = u.ph + time * TAU / u.T;
      u.x = u.c.x + Math.cos(a) * u.R; u.z = u.c.z + Math.sin(a) * u.R; u.y = u.c.y + Math.sin(time * 1.3 + u.ph) * 0.8;
      u.m.position.set(u.x, u.y, u.z); u.m.rotation.set(Math.sin(time * 0.9 + u.ph) * 0.1, time * 1.6 + u.ph, Math.cos(time * 0.8 + u.ph) * 0.1);
    }
    // what I am standing on
    landedOn = null;
    if (!s.fly && alt > 30) for (const pl of planets) if (Math.hypot(pl.x - s.x, pl.z - s.z) < pl.r) { landedOn = pl; break; }
    if (landedOn !== greeted) { greeted = landedOn; if (landedOn && aliens.some(a => a.p === landedOn)) { SU.toast('👽 Les extraterrestres te font coucou !', 'good'); blips(); for (const a of aliens) if (a.p === landedOn) a.joy = 1.2; } }
    // aliens turn to look at you, bob, and jump for joy
    for (const a of aliens) {
      const dx = s.x - a.x, dz = s.z - a.z, dist = Math.hypot(dx, dz, s.rootY - a.y);
      if (dist < 45) a.yaw += Math.atan2(Math.sin(Math.atan2(dx, dz) - a.yaw), Math.cos(Math.atan2(dx, dz) - a.yaw)) * Math.min(1, dt * 4);
      a.joy = Math.max(0, a.joy - dt);
      const hop = a.joy > 0 ? Math.abs(Math.sin((time + a.ph) * 9)) * 0.55 : dist < 30 ? Math.abs(Math.sin((time + a.ph) * 3.2)) * 0.12 : 0;
      a.m.position.y = a.y + hop; a.m.rotation.set(0, a.yaw + (a.joy > 0 ? time * 8 : 0), Math.sin(time * 2.2 + a.ph) * 0.08);
    }
    // bumping into things while flying
    if (s.fly && riding) {
      const cy = s.rootY + 1;
      for (const u of saucers) { const dx = s.x - u.x, dz = s.z - u.z, h = Math.hypot(dx, dz); if (h < 3.3 && Math.abs(cy - u.y) < 1.9) { bump(dx / (h || 1), dz / (h || 1), 'Une soucoupe volante !'); break; } }
      for (const r of rocks) { const dx = s.x - r.x, dz = s.z - r.z, h = Math.hypot(dx, dz); if (h < r.r + 1 && Math.abs(cy - r.y) < r.r + 1) { bump(dx / (h || 1), dz / (h || 1), 'Un caillou de l’espace !'); break; } }
      // a planet is solid from the side and from below: slide around it
      for (const pl of planets) {
        const dx = s.x - pl.x, dz = s.z - pl.z, h2 = (dx * dx + dz * dz) / (pl.r * pl.r), v = (cy - pl.y) / (pl.h + 1);
        if (h2 + v * v < 1 && s.rootY < topAt(pl, s.x, s.z) - 0.9) { const h = Math.sqrt(h2) || 1e-3, want = Math.sqrt(Math.max(0, 1 - v * v)); s.x = pl.x + dx / h * want; s.z = pl.z + dz / h * want; }
      }
    }

    // ---- the course
    if (!course) { if (shown) show(''); return; }
    if (!B?.wings) { show('🚀 Parcours de l’espace<small>Il faut des ailes : choisis le dragon (Tab).</small>'); return; }
    const pen = R.bumps ? ` · ${R.bumps} choc${R.bumps > 1 ? 's' : ''}` : '';
    if (R.over) { show(`🚀 ${R.got}/${N} portes en ${secs(R.t)}${pen}${R.record ? ' · ⭐ record !' : ''}<small>R pour recommencer · F pour rentrer sur Terre</small>`); return; }
    if (!R.flying) {
      if (s.fly && riding) R.flying = true;
      else { const best = SU.store.get('space.best', null); show(`🚀 Parcours de l’espace<small>Passe les portes, évite les soucoupes et pose-toi chez les extraterrestres.${best ? `<br>Ton record : ${best.gates}/${N} portes en ${secs(best.time)}` : ''}</small>`); return; }
    }
    R.t += dt;
    if (R.k >= N) {                                             // all the gates are behind: land on the aliens' planet
      if (landedOn === goal) {
        R.over = true;
        const best = SU.store.get('space.best', null);
        R.record = R.got > 0 && (!best || R.got > best.gates || (R.got === best.gates && R.t < best.time));
        if (R.record) SU.store.set('space.best', { gates: R.got, time: Math.round(R.t * 10) / 10 });
        SU.toast(R.got === N ? `Bravo, cosmonaute ! Toutes les portes en ${secs(R.t)}` : `Arrivée ! ${R.got} portes sur ${N}`, 'good');
        [0, 4, 7, 12].forEach((n, i) => tone(523.25 * Math.pow(2, n / 12), i * 0.12, 0.5));
        for (const a of aliens) if (a.p === goal) a.joy = 4;
        return;
      }
      show(`🚀 Pose-toi sur la planète verte ! · ${secs(R.t)}<small>Lâche Espace pour descendre doucement${pen}</small>`); return;
    }
    const c = centres[R.k], n = normals[R.k];
    place(R.k, 1 + 0.07 * Math.sin(time * 6));
    p.set(s.x, s.rootY + 1.2 * B.S, s.z); d.subVectors(p, c);
    const along = d.dot(n);
    if (R.prev != null && R.prev < 0 && along >= 0) {
      const off = d.addScaledVector(n, -along).length();
      if (off < NEAR_MISS) {
        const good = off < RADIUS, i = R.k;
        if (good) R.got++;
        place(i, good ? 0.82 : 1); paint(i, good ? DONE : MISSED);
        tone(good ? 392 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16, 19, 21][i] / 12) : 160, 0, good ? 0.5 : 0.25, good ? 0.2 : 0.12);
        R.k++; R.prev = null;
        if (R.k < N) { paint(R.k, NEXT); SU.toast(good ? `Porte ${i + 1}/${N} ✨` : 'Raté ! Vise la porte suivante.', good ? 'good' : 'warn'); }
        else SU.toast(good ? 'Dernière porte ✨ Maintenant, pose-toi sur la planète verte !' : 'Raté ! Maintenant, pose-toi sur la planète verte.', good ? 'good' : 'warn');
        return;
      }
    }
    R.prev = along;
    show(`🚀 Porte ${R.k + 1}/${N} · ${secs(R.t)}<small>${R.got} réussie${R.got > 1 ? 's' : ''}${pen}</small>`);
  }
  SU.onUpdate(tick);
  restart();

  SU.features.space = { planets, gates: centres, normals, saucers, rocks, aliens, get state() { return R; }, restart, topAt, _test: { tick } };
}
