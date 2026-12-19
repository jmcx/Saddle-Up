// La joute: the jousting lists (the core's "Jousting lists" course, at SU.world.JOUST). You ride north along the tilt, which is
// on your left; Space lowers the lance, the mouse aims its tip, the arrows keep the horse fast and straight. Three events,
// chosen with F at the start of the lane:
//   rings     five hanging rings, each smaller than the last: spear them on the lance tip
//   quintain  a shield on a turning arm, three passes: hit it near the centre, and not at a walk or the sandbag catches you
//   joust     four passes against a computer knight; a lance broken on the shield scores 3, on the chest 2, on the arm 1
// What makes it hard is what makes the real thing hard: the horse drifts away from the oncoming rider, the lowered lance gets
// heavy and starts to sway, the tip bounces with the gallop, and it all has to come together in a few seconds.
//
// For a computer (mouse and keyboard). The scenery is one merged mesh; everything else is hidden and idle away from the lists.
const L = 3.35;                       // lance, armpit to tip (m)
const AIM0 = 0.52, AIM_YAW = 0.27, AIM_PITCH = 0.3;   // lance angle across the horse's neck, and how far the mouse moves it (rad)
const KNIGHTS = [
  { key: 'gontran', name: 'Sire Gontran', sub: 'facile : il arrive au trot', v: 4.2, odds: [0.45, 0.3, 0.2, 0.05], col: 0x2f6fb3, drift: 0.05, zone: 1.25, tired: 2.8 },
  { key: 'alienor', name: 'Dame Aliénor', sub: 'moyen : elle arrive au petit galop', v: 7, odds: [0.3, 0.25, 0.3, 0.15], col: 0x2e8b57, drift: 0.09, zone: 1, tired: 2.2 },
  { key: 'noir', name: 'le Chevalier Noir', sub: 'difficile : il arrive au grand galop', v: 9, odds: [0.15, 0.2, 0.35, 0.3], col: 0x26262b, drift: 0.13, zone: 0.85, tired: 1.8 },
];
const RING_R = [0.32, 0.26, 0.2, 0.15, 0.11], RING_DY = [0, 0.16, -0.1, 0.2, -0.04];

export function init(SU) {
  const { THREE, scene } = SU, J = SU.world.JOUST;
  if (!J) return;
  const { clamp, lerp, smooth } = SU.util, { el } = SU.ui, V3 = THREE.Vector3;
  // heading north (+z) your left hand is at +x: the tilt is at J.x, your lane just west of it, the knight's just east
  const y0 = J.y, TX = J.x, PX = J.x - J.lane, KX = J.x + J.lane, Z0 = J.z - J.len / 2, Z1 = J.z + J.len / 2;
  const TGT_X = PX + 1.5;             // where rings and the quintain's shield hang: where the knight's shield passes

  // ------------------------------------------------------------------ geometry helpers (vertex colours: one material for everything)
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const _c = new THREE.Color();
  function bake(parts) {              // parts: [geometry, colour, x, y, z, (g) => {} to turn it first]
    const out = parts.map(([geo, colour, x = 0, y = 0, z = 0, turn]) => {
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      if (turn) turn(g);
      g.translate(x, y, z);
      _c.set(colour);
      const n = g.attributes.position.count, a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; }
      g.setAttribute('color', new THREE.BufferAttribute(a, 3));
      return g;
    });
    const m = SU.mergeGeometries(out); out.forEach(g => g.dispose()); return m;
  }
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (r1, r2, h, n = 10) => new THREE.CylinderGeometry(r1, r2, h, n), cone = (r, h, n = 12) => new THREE.ConeGeometry(r, h, n);
  const alongZ = (g) => g.rotateX(Math.PI / 2);          // a cylinder or cone standing up now points north
  const RED = 0xb3262b, CREAM = 0xf3ead2, WOOD = 0x7a5a3a, GOLD = 0xe0b23c, BLUE = 0x2f5fa8;

  // ------------------------------------------------------------------ the lists: tilt, tents and banners (one mesh)
  {
    const P = [];
    for (let z = Z0, i = 0; z < Z1 - 0.01; z += 3, i++) P.push([box(0.07, 1.0, 3), i % 2 ? CREAM : RED, TX, y0 + 0.62, z + 1.5]);
    P.push([box(0.13, 0.09, J.len), WOOD, TX, y0 + 1.16, J.z]);
    for (let z = Z0; z <= Z1 + 0.01; z += 6) P.push([cyl(0.07, 0.08, 1.25), WOOD, TX, y0 + 0.62, z]);
    for (const z of [Z0, Z1]) { P.push([cyl(0.05, 0.06, 3.4), WOOD, TX, y0 + 1.7, z], [box(0.03, 0.4, 0.9), GOLD, TX, y0 + 3.1, z + 0.5]); }
    // two pavilions and a row of banners on each side
    for (const [x, z, a, b] of [[TX - 15, J.z - 9, RED, CREAM], [TX - 15, J.z + 9, BLUE, CREAM], [TX + 15, J.z, GOLD, RED]]) {
      P.push([cyl(3, 3, 2.2, 16), b, x, y0 + 1.1, z], [cone(3.5, 2.4, 16), a, x, y0 + 3.4, z], [cyl(0.04, 0.04, 1.2), WOOD, x, y0 + 5.2, z], [box(0.03, 0.35, 0.8), a, x, y0 + 5.6, z + 0.42]);
    }
    for (let i = 0; i < 7; i++) for (const sx of [-1, 1]) {
      const x = TX + sx * 9, z = Z0 + 3 + i * 9;
      P.push([cyl(0.04, 0.05, 3.6), WOOD, x, y0 + 1.8, z], [box(0.03, 1.1, 0.55), [RED, BLUE, GOLD][(i + (sx > 0 ? 1 : 0)) % 3], x, y0 + 2.95, z + 0.3]);
    }
    const m = new THREE.Mesh(bake(P), mat); m.castShadow = m.receiveShadow = true; m.name = 'joust'; scene.add(m);
  }

  // ------------------------------------------------------------------ things that only show at the lists
  const live = new THREE.Group(); live.visible = false; scene.add(live);

  // ---- rings
  const ringsG = new THREE.Group(); live.add(ringsG);
  const RING_Z = [14, 23, 32, 41, 50].map(d => Z0 + d), ARM_Y = y0 + 4.7;
  {
    const P = [];
    for (const z of RING_Z) P.push([cyl(0.07, 0.09, 4.8), WOOD, TX + 2.4, y0 + 2.4, z], [box(1.95, 0.09, 0.09), WOOD, TX + 1.5, ARM_Y, z]);
    const m = new THREE.Mesh(bake(P), mat); m.castShadow = true; ringsG.add(m);
  }
  const ringMat = new THREE.MeshLambertMaterial({ color: GOLD, emissive: 0x6a4a00 }), stringMat = new THREE.MeshBasicMaterial({ color: 0x3a3026 });
  const stringGeo = cyl(0.006, 0.006, 1, 5);
  const rings = RING_R.map((r, i) => {
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(r, 0.022, 8, 28), ringMat), str = new THREE.Mesh(stringGeo, stringMat);
    ringsG.add(mesh, str);
    return { r, z: RING_Z[i], mesh, str, y: 0, got: false, swing: 0, t: 0 };
  });
  function hangRings(h) {
    for (const [i, r] of rings.entries()) {
      r.y = h + RING_DY[i];
      r.mesh.position.set(TGT_X, r.y, r.z); r.mesh.rotation.set(0, 0, 0); r.mesh.visible = !r.got;
      const top = r.y + r.r, len = ARM_Y - top;
      r.str.position.set(TGT_X, top + len / 2, r.z); r.str.scale.y = len; r.str.visible = !r.got;
    }
  }

  // ---- quintain: a post east of the tilt, an arm that turns on it, the shield over the far lane, a sandbag on the other end
  const quintG = new THREE.Group(); live.add(quintG);
  const QX = TGT_X + 0.75, QZ = J.z;
  const qPost = new THREE.Mesh(bake([[cyl(0.08, 0.1, 1), WOOD, 0, 0.5, 0]]), mat); qPost.position.set(QX, y0, QZ); qPost.castShadow = true; quintG.add(qPost);
  const qArm = new THREE.Mesh(bake([
    [box(1.5, 0.07, 0.07), WOOD],
    [cyl(0.3, 0.3, 0.04, 28), CREAM, -0.75, 0, 0, alongZ], [cyl(0.2, 0.2, 0.02, 24), RED, -0.75, 0, -0.03, alongZ], [cyl(0.09, 0.09, 0.02, 18), GOLD, -0.75, 0, -0.045, alongZ],
    [cyl(0.008, 0.008, 0.5, 5), 0x3a3026, 0.75, -0.25, 0], [new THREE.SphereGeometry(0.2, 12, 10), 0x9a7b52, 0.75, -0.6, 0],
  ]), mat);
  qArm.castShadow = true; quintG.add(qArm);
  const Q = { a: 0, w: 0, y: 0 };
  function standQuintain(h) { Q.y = h; qPost.scale.y = h - y0; qArm.position.set(QX, h, QZ); }

  // ---- lances (the origin is the armpit, +z the tip; the front half disappears when it breaks)
  function makeLance(a, b) {
    const g = new THREE.Group(), seg = (z0, z1, r0, r1, c) => [cyl(r1, r0, z1 - z0, 8), c, 0, 0, (z0 + z1) / 2, alongZ];
    const rearP = [seg(-0.75, 0.25, 0.034, 0.03, a), [cone(0.12, 0.2, 14), b, 0, 0, 0.36, alongZ]], frontP = [];
    for (let i = 0; i < 8; i++) { const z0 = 0.46 + i * 0.36, z1 = z0 + 0.36, r0 = lerp(0.03, 0.017, i / 8), r1 = lerp(0.03, 0.017, (i + 1) / 8); (z1 <= 1.55 ? rearP : frontP).push(seg(z0, z1, r0, r1, i % 2 ? b : a)); }
    frontP.push([cyl(0.03, 0.02, 0.05, 8), GOLD, 0, 0, L - 0.02, alongZ]);
    const rear = new THREE.Mesh(bake(rearP), mat), front = new THREE.Mesh(bake(frontP), mat);
    rear.castShadow = front.castShadow = true; g.add(rear, front); live.add(g);
    return { g, front, breakZ: 1.54 };
  }
  const myLance = makeLance(CREAM, RED);

  // ---- splinters
  const SPL = 16, splMesh = new THREE.InstancedMesh(box(0.03, 0.03, 0.22), new THREE.MeshLambertMaterial({ color: 0xe8d9b0 }), SPL);
  splMesh.frustumCulled = false; splMesh.visible = false; live.add(splMesh);
  const spl = Array.from({ length: SPL }, () => ({ p: new V3(), v: new V3(), r: new THREE.Euler(), w: new V3(), life: 0 }));
  const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _one = new V3(1, 1, 1), _zero = new V3(0, 0, 0);
  function burst(at, vx, vz, n = 8) {
    let k = 0;
    for (const s of spl) { if (s.life > 0 || k >= n) continue; k++; s.life = 1.1 + Math.random() * 0.5; s.p.copy(at); s.v.set(vx * 0.4 + (Math.random() - 0.5) * 5, 1.5 + Math.random() * 4, vz * 0.4 + (Math.random() - 0.5) * 5); s.w.set(Math.random() * 14, Math.random() * 14, Math.random() * 14); }
    splMesh.visible = true;
  }
  function updateSplinters(dt) {
    if (!splMesh.visible) return;
    let any = false;
    for (const [i, s] of spl.entries()) {
      if (s.life > 0) {
        any = true; s.life -= dt; s.v.y -= 9.8 * dt; s.p.addScaledVector(s.v, dt);
        if (s.p.y < y0 + 0.02) { s.p.y = y0 + 0.02; s.v.set(0, 0, 0); s.w.set(0, 0, 0); }
        s.r.x += s.w.x * dt; s.r.y += s.w.y * dt; s.r.z += s.w.z * dt;
        _m4.compose(s.p, _q.setFromEuler(s.r), _one);
      } else _m4.compose(_zero, _q.identity(), _zero);
      splMesh.setMatrixAt(i, _m4);
    }
    splMesh.instanceMatrix.needsUpdate = true; if (!any) splMesh.visible = false;
  }

  // ---- helms (yours while you are at the lists, the knight's always)
  const helmGeo = bake([[cyl(0.118, 0.122, 0.24, 16), 0x7d848e, 0, 0.0, 0], [box(0.17, 0.022, 0.03), 0x15161a, 0, 0.02, 0.112], [cyl(0.05, 0.118, 0.05, 16), 0x7d848e, 0, 0.145, 0]]);
  const helms = new WeakMap();
  function helm(P, on, colour = RED) {
    if (!P?.headG) return;
    let h = helms.get(P);
    if (!h) {
      if (!on) return;
      h = new THREE.Group(); h.add(new THREE.Mesh(helmGeo, mat));
      const plume = new THREE.Mesh(cone(0.045, 0.3, 8), new THREE.MeshLambertMaterial({ color: colour })); plume.position.set(0, 0.3, -0.03); plume.rotation.x = -0.35; h.add(plume); h.plume = plume;
      h.position.y = 0.0; P.headG.add(h); helms.set(P, h);
    }
    h.visible = on;
    return h;
  }

  // ------------------------------------------------------------------ the knight (built the first time you joust)
  let K = null;
  function knight() {
    if (K) return K;
    const R = SU.buildHorse(SU.BREEDS[1]); scene.add(R.root);          // the black Friesian
    const s = SU.newRigState(KX, Z1 - 2, Math.PI);
    SU.perf?.batchRig?.(R);
    const P = SU.buildPerson({ name: '', size: 1, jacket: 0x8a8f98, hair: 0x2a2018, skin: 0xd9a98a, bun: false, bangs: false }); P.mode = 'free'; scene.add(P.group);
    SU.actions.seatPerson(P, R); R.rider = P;
    const shieldM = new THREE.MeshLambertMaterial({ color: BLUE });
    const shield = new THREE.Mesh(box(0.035, 0.44, 0.36), shieldM); shield.position.set(0.26 / 1.18, 0.02, 0.05); shield.castShadow = true; P.torso.add(shield);
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshLambertMaterial({ color: GOLD })); boss.position.x = 0.03; shield.add(boss);
    const h = helm(P, true, BLUE);
    const lance = makeLance(0x2a2a2e, GOLD);
    K = { R, s, P, shieldM, plumeM: h.plume.material, lance, ctl: { target: 0, turnIn: 0, player: false, vol: 0.5, rearHeld: false }, couch: 0, down: false };
    return K;
  }
  function seatKnight() { const k = knight(); if (k.down) { SU.actions.seatPerson(k.P, k.R); k.R.rider = k.P; k.down = false; } }
  function knightToStart() {
    const k = knight(); seatKnight();
    Object.assign(k.s, { x: KX, z: Z1 - 2, yaw: Math.PI, speed: 0, prevX: KX, prevZ: Z1 - 2 }); k.ctl.target = 0; k.couch = 0; k.lance.front.visible = true;
    k.R.root.visible = k.lance.g.visible = true;
  }
  function unhorse() {
    const k = K; k.down = true; k.R.rider = null;
    scene.attach(k.P.group); k.P.mode = 'free';
    k.P.group.position.set(k.s.x + 0.9, y0 + 0.42, k.s.z); k.P.group.rotation.set(-0.35, Math.PI, 0);
  }

  // ------------------------------------------------------------------ board, aiming mark, sounds
  const css = document.createElement('style');
  css.textContent = `
#su-joust { position: fixed; top: 146px; left: 50%; transform: translateX(-50%); z-index: 5; display: none; box-sizing: border-box; width: max-content; max-width: calc(100vw - 24px); pointer-events: none;
  color: #fff; background: rgba(20,22,18,0.6); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); border: 1px solid rgba(255,255,255,0.22); border-radius: 12px; padding: 7px 14px; font-size: 15px; font-weight: 600; text-align: center; font-variant-numeric: tabular-nums; }
body.touch #su-joust { top: auto; bottom: 236px; }
#su-joust.show { display: block; } #su-joust small { display: block; font-size: 12.5px; font-weight: 500; opacity: .85; }
#su-aim { position: fixed; left: 0; top: 0; width: 22px; height: 22px; margin: -11px 0 0 -11px; border-radius: 50%; border: 2px solid rgba(255,255,255,.55); box-shadow: 0 0 0 1px rgba(0,0,0,.35); z-index: 4; display: none; pointer-events: none; will-change: transform; }
#su-aim.on { border-color: #ffd23f; } #su-aim::after { content: ''; position: absolute; left: 8px; top: 8px; width: 2px; height: 2px; border-radius: 50%; background: #fff; }`;
  document.head.append(css);
  const board = el('div'); board.id = 'su-joust'; board.setAttribute('role', 'status'); (document.getElementById('dock') || document.body).append(board);
  const mark = el('div'); mark.id = 'su-aim'; document.body.append(mark);
  let shown = '';
  const show = (html) => { if (html !== shown) { shown = html; board.innerHTML = html; } board.classList.toggle('show', !!html); };
  function tone(f, at = 0, len = 0.3, peak = 0.18, type = 'sine') {
    const A = SU.audio; if (!A.audioOk()) return;
    const t = A.ctx.currentTime + 0.01 + at, o = A.ctx.createOscillator(), g = A.ctx.createGain();
    o.type = type; o.frequency.value = f; A.env(g, t, peak, 0.008, len); o.connect(g).connect(A.out); o.start(t); o.stop(t + len + 0.1);
  }
  function crack(big) {
    const A = SU.audio; if (!A.audioOk()) return;
    const t = A.ctx.currentTime + 0.01;
    A.noiseHit(t, { type: 'bandpass', freq: 1900, q: 0.7, peak: big ? 0.9 : 0.5, decay: 0.16 }); A.noiseHit(t + 0.02, { type: 'lowpass', freq: 300, peak: big ? 0.8 : 0.4, decay: 0.25 });
  }

  // ------------------------------------------------------------------ input: Space lowers the lance, the mouse aims it
  let spaceDown = false, mx = innerWidth / 2, my = innerHeight * 0.45;
  const playing = () => SU.course === 'joust' && SU.player?.mode === 'ride' && !SU.MOBILE && G.phase !== 'off';
  SU.keyHooks.push((k) => k === ' ' && playing());                // no jumping (or flying) in the lists: Space is the lance
  addEventListener('keydown', (e) => { if (e.key === ' ' && !SU.modal && playing()) spaceDown = true; });
  addEventListener('keyup', (e) => { if (e.key === ' ') spaceDown = false; });
  addEventListener('blur', () => { spaceDown = false; });
  addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; }, { passive: true });

  // ------------------------------------------------------------------ the game
  const G = {
    phase: 'off', stage: SU.store.get('joust.stage', 'rings'), knight: KNIGHTS[0], pass: 0, passes: 1, me: 0, him: 0, t: 0, note: '', got: 0,
    couch: 0, couchT: 0, yaw: AIM0, pitch: 0, bob: 0, touched: false, prev: null, jolt: 0, hY: y0 + 1.9, noise: 0, done: false, record: false,
  };
  const tip = new V3(), pivot = new V3(), dir = new V3(), _v = new V3(), _w = new V3();
  const gaitMult = (v) => v < 2.6 ? 1 : v < 6 ? 2 : 3, gaitName = (v) => v < 2.6 ? 'au pas ×1' : v < 6 ? 'au trot ×2' : 'au galop ×3';

  function setStage(key, kn) {
    G.stage = key; if (kn) G.knight = kn;
    SU.store.set('joust.stage', key);
    begin(true);
  }
  // a fresh round of the current event; place: also put the rider back at the start
  function begin(place) {
    G.pass = 0; G.me = 0; G.him = 0; G.got = 0; G.done = false; G.record = false; G.note = '';
    G.passes = G.stage === 'rings' ? 1 : G.stage === 'quintain' ? 3 : 4;
    ringsG.visible = G.stage === 'rings'; quintG.visible = G.stage === 'quintain';
    if (G.stage === 'joust') { const k = knight(); k.shieldM.color.set(G.knight.col === 0x26262b ? 0x5a1010 : G.knight.col); k.plumeM.color.set(G.knight.col === 0x26262b ? 0xb3262b : G.knight.col); }
    if (K) K.R.root.visible = K.lance.g.visible = K.P.group.visible = G.stage === 'joust';
    nextPass(place);
  }
  function nextPass(place) {
    G.phase = 'ready'; G.t = 0; G.couch = 0; G.couchT = 0; G.touched = false; G.prev = null; G.side = 0;
    myLance.front.visible = true;
    for (const r of rings) { r.got = false; r.swing = 0; }
    Q.a = 0; Q.w = 0; qArm.rotation.y = 0;
    if (G.stage === 'joust') knightToStart();
    if (place) {
      const s = SU.st;
      Object.assign(s, { x: PX, z: Z0 + 2, yaw: 0, speed: 0, prevX: PX, prevZ: Z0 + 2 }); s.jump = null; s.fly = null; s.rootY = SU.world.groundH(s.x, s.z);
      SU.actions.setGait(0);
    }
  }
  function openMenu() {
    const best = (k) => { const b = SU.store.get(k, 0); return b ? ` · record : ${b}` : ''; };
    const won = SU.store.get('joust.won', {});
    SU.ui.menu('⚔️ La joute', [
      { icon: '⭕', label: 'Les anneaux', sub: `Attrape cinq anneaux avec la pointe de ta lance${best('joust.rings')}`, action: () => setStage('rings') },
      { icon: '🛡️', label: 'La quintaine', sub: `Trois passages : frappe le bouclier au centre${best('joust.quintain')}`, action: () => setStage('quintain') },
      ...KNIGHTS.map(k => ({ icon: won[k.key] ? '🏆' : '🐴', label: `Joute contre ${k.name}`, sub: k.sub, action: () => setStage('joust', k) })),
    ], { intro: 'Espace : baisse la lance. Souris : vise avec la pointe. Flèches : va vite et reste tout droit, près de la barrière.' });
  }
  SU.interact.add({ id: 'joust-menu', label: 'Choisir l’épreuve ⚔️', icon: '⚔️', pos: { x: PX, z: Z0 + 2 }, radius: 7, modes: ['ride'], when: () => playing() && G.phase !== 'run', action: openMenu });
  SU.on('reset', () => { if (SU.course === 'joust' && G.phase !== 'off') begin(false); });

  // ---- what the lance does this frame
  function updateLance(dt, time, s, v) {
    const tired = G.stage === 'rings' ? 99 : G.stage === 'quintain' ? 2.6 : G.knight.tired;
    G.couch = clamp(G.couch + (spaceDown && G.phase !== 'over' ? dt / 0.8 : -dt / 0.5), 0, 1);
    G.couchT = G.couch > 0.5 ? G.couchT + dt : 0;
    const ax = clamp((mx - innerWidth / 2) / (innerHeight * 0.45), -1, 1), ay = clamp((my - innerHeight * 0.45) / (innerHeight * 0.4), -1, 1);
    const k = 1 - Math.exp(-6 * dt);                       // the lance is heavy: it follows your hand with a little delay
    G.yaw += (AIM0 - ax * AIM_YAW - G.yaw) * k; G.pitch += (-ay * AIM_PITCH - G.pitch) * k;
    const fat = clamp((G.couchT - tired) / 2, 0, 2);
    G.bob += dt * Math.PI * 2 * (1 + 0.14 * v);
    const sway = 0.005 + 0.03 * fat;
    const th = G.yaw + sway * Math.sin(time * 1.7 + 1), ph = G.pitch + (0.004 + 0.002 * v) * Math.sin(G.bob) + sway * Math.cos(time * 2.3) - 0.035 * fat;
    const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), lx = fz, lz = -fx;     // forward, and your left
    const P = SU.player, sz = P.size ?? 1;
    pivot.set(s.x - lx * 0.2 * sz, P.torso.getWorldPosition(_v).y + 0.06 * sz, s.z - lz * 0.2 * sz);
    const c = Math.cos(ph), a = smooth(G.couch);
    dir.set((fx * Math.cos(th) + lx * Math.sin(th)) * c, Math.sin(ph), (fz * Math.cos(th) + lz * Math.sin(th)) * c);
    _w.set(fx * 0.17, 0.985, fz * 0.17); dir.lerpVectors(_w, dir, a).normalize();
    myLance.g.position.copy(pivot); myLance.g.lookAt(_w.copy(pivot).add(dir));
    tip.copy(pivot).addScaledVector(dir, L);
    G.fat = fat;
  }
  function breakMine(vx, vz) { myLance.front.visible = false; burst(_w.copy(pivot).addScaledVector(dir, 2.2), vx, vz, 8); crack(true); }

  // ---- results
  function finishPass(text, kind = 'info') {
    G.note = text; G.phase = 'after'; G.t = 0; G.pass++;
    SU.toast(text, kind);
  }
  function crossRing(r, i, v) {
    if (G.couch < 0.9) return;
    const d = Math.hypot(tip.x - TGT_X, tip.y - r.y);
    if (d < r.r - 0.015) {
      const pts = (i + 1) * gaitMult(v); r.got = true; G.got++; G.me += pts; r.mesh.visible = r.str.visible = false;
      tone(880 * Math.pow(2, i * 2 / 12), 0, 0.35); SU.toast(`Anneau ${i + 1} ! +${pts} (${gaitName(v)})`, 'good');
    } else if (d < r.r + 0.12) { r.swing = 0.9; r.t = 0; tone(300, 0, 0.12, 0.12, 'triangle'); }
  }
  function crossQuintain(v) {
    if (G.couch < 0.9) return finishPass('Ta lance n’était pas baissée !', 'warn');
    const d = Math.hypot(tip.x - TGT_X, tip.y - Q.y);
    const base = d < 0.09 ? 5 : d < 0.2 ? 3 : d < 0.3 ? 1 : 0;
    if (!base) return finishPass('Raté ! Vise le bouclier.', 'warn');
    let pts = base * gaitMult(v); Q.w = 2 + 1.1 * v; crack(false); tone(base === 5 ? 1320 : 660, 0.02, 0.3);
    const where = base === 5 ? 'En plein centre' : base === 3 ? 'Dans le rouge' : 'Sur le bord';
    if (v < 2.6) { pts -= 1; G.jolt = 0.5; G.me += pts; return finishPass(`${where}, mais trop lent : le sac de sable te rattrape ! +${pts}`, 'warn'); }
    G.me += pts; finishPass(`${where} ! +${pts} (${gaitName(v)})`, 'good');
  }
  function crossKnight(v, s) {
    const k = K, kn = G.knight, kv = Math.abs(k.s.speed);
    // his go at you
    let roll = Math.random(), him = 0; for (let i = 0; i < 4; i++) { if (roll < kn.odds[i]) { him = i; break; } roll -= kn.odds[i]; }
    if (kv < 2) him = 0;
    // your go at him
    const ty = k.P.torso.getWorldPosition(_v).y, sx = k.s.x - 0.27, seatY = ty - 0.34;
    const ds = Math.hypot(tip.x - sx, tip.y - (ty + 0.02)), dc = Math.hypot(tip.x - k.s.x, (tip.y - ty) / 1.2), z = kn.zone;
    let me = 0, what = 'Raté', kind = 'warn', foul = false, perfect = false;
    G.last = { dx: tip.x - sx, dy: tip.y - (ty + 0.02), ds, dc, couch: G.couch, off: s.x - PX };
    if (G.couch < 0.9) what = 'Ta lance n’était pas baissée';
    else if (ds < 0.075 * z) { me = 5; what = 'En plein centre du bouclier'; perfect = true; }
    else if (ds < 0.23 * z) { me = 3; what = 'Sur le bouclier'; }
    else if (dc < 0.2 * z) { me = 2; what = 'Sur la poitrine'; }
    else if (dc < 0.42 * z && tip.y > seatY) { me = 1; what = 'Sur le bras'; }
    else if (tip.y <= seatY && tip.y > y0 + 0.4 && Math.abs(tip.x - k.s.x) < 0.5) { foul = true; what = 'Jamais le cheval ! Tu perds 2 points'; }
    if (me && v < 3) { me = 0; what = 'Touché, mais trop lentement : la lance ne casse pas'; }
    if (me) { breakMine(Math.sin(s.yaw) * v, Math.cos(s.yaw) * v); kind = 'good'; }
    if (foul) { G.me = Math.max(0, G.me - 2); kind = 'bad'; }
    if (him) { k.lance.front.visible = false; burst(_w.set(s.x + 0.3, pivot.y, s.z + 1), 0, -kv, 6); crack(false); G.jolt = 0.25 + 0.15 * him; }
    if (perfect && v > 7) { unhorse(); what = `En plein centre ! ${kn.name} tombe dans le sable et te salue`; }
    G.me += me; G.him += [0, 1, 2, 3][him];
    const his = ['te rate', 'touche ton bras : 1', 'touche ta poitrine : 2', 'casse sa lance sur ton bouclier : 3'][him];
    finishPass(`${what}${me ? ` : ${me}` : ''} · ${kn.name} ${his}`, kind);
  }
  function endRound() {
    G.phase = 'over'; G.done = true;
    if (G.stage === 'joust') {
      const kn = G.knight, win = G.me > G.him;
      if (win) { const w = SU.store.get('joust.won', {}); w[kn.key] = true; SU.store.set('joust.won', w); tone(523, 0, 0.2); tone(659, 0.15, 0.2); tone(784, 0.3, 0.5); }
      G.note = win ? `🏆 Victoire ${G.me} à ${G.him} contre ${kn.name} !` : G.me === G.him ? `Égalité ${G.me} partout avec ${kn.name}` : `${kn.name} gagne ${G.him} à ${G.me}`;
      SU.toast(G.note, win ? 'good' : 'info');
    } else {
      const key = G.stage === 'rings' ? 'joust.rings' : 'joust.quintain', best = SU.store.get(key, 0);
      G.record = G.me > best; if (G.record) SU.store.set(key, G.me);
      G.note = G.stage === 'rings' ? `${G.got}/5 anneaux · ${G.me} points` : `Quintaine : ${G.me} points`;
      SU.toast(G.note + (G.record ? ' · ⭐ record !' : ''), 'good');
    }
  }

  // ---- the camera sits behind your left shoulder, over the tilt, so the other lane is in clear view
  function camShape(F, tgt, want) {
    const fx = Math.sin(F.yaw), fz = Math.cos(F.yaw), lx = fz, lz = -fx;
    want.set(F.x - fx * 4.2 + lx * 0.75, F.base + F.h * 1.9, F.z - fz * 4.2 + lz * 0.75);
    tgt.set(F.x + fx * 9 + lx * 1.0, F.base + F.h * 1.1, F.z + fz * 9 + lz * 1.0);
    if (G.jolt > 0.01) { want.x += (Math.random() - 0.5) * G.jolt; want.y += (Math.random() - 0.5) * G.jolt; }
  }

  function leave() {
    G.phase = 'off'; live.visible = false; mark.style.display = 'none'; show('');
    if (SU.camShape === camShape) SU.camShape = null;
    helm(SU.player, false);
    if (K) { seatKnight(); K.R.root.visible = false; }
  }

  let lastP = null;
  function tick(dt, time) {
    const here = SU.course === 'joust';
    if (!here) { if (G.phase !== 'off') leave(); return; }
    const s = SU.st, P = SU.player, riding = P?.mode === 'ride';
    if (SU.MOBILE) { show('⚔️ La joute<small>Elle se joue sur un ordinateur, avec la souris et le clavier.</small>'); return; }
    if (!riding || Math.hypot(s.x - J.x, s.z - J.z) > J.r + 25) {
      if (G.phase !== 'off') leave();
      show(riding ? '⚔️ La joute<small>Reviens aux lices : appuie sur R.</small>' : '⚔️ La joute<small>Monte à cheval pour jouter.</small>');
      return;
    }
    if (G.phase === 'off') { live.visible = true; SU.camShape = camShape; begin(false); }
    if (P !== lastP) { helm(lastP, false); lastP = P; }
    helm(P, true);
    const v = Math.abs(s.speed);
    G.jolt = Math.max(0, G.jolt - dt * 1.2);
    updateLance(dt, time, s, v);
    updateSplinters(dt);

    // the tilt is solid: touching it costs a point (once a pass)
    if (s.z > Z0 - 0.5 && s.z < Z1 + 0.5) {
      if (!G.side) G.side = s.x < TX ? -1 : 1;
      const lim = TX + G.side * 0.42;
      if ((s.x - lim) * G.side < 0) {
        s.x = lim; s.yaw += G.side * Math.sign(Math.cos(s.yaw) || 1) * 0.5 * dt;
        if (!G.touched && G.phase === 'run') { G.touched = true; G.me = Math.max(0, G.me - 1); SU.toast('Tu as touché la barrière ! −1', 'warn'); tone(160, 0, 0.2, 0.2, 'triangle'); }
      }
    } else G.side = 0;

    // targets follow the height of whoever you ride
    const h = pivot.y;
    if (G.phase === 'ready' && Math.abs(h - G.hY) > 0.02) G.hY = h;
    if (G.stage === 'rings') {
      hangRings(G.hY);
      for (const r of rings) if (r.swing > 0.01) { r.t += dt; r.swing *= Math.exp(-1.5 * dt); r.mesh.rotation.x = r.swing * Math.sin(r.t * 7); }
    } else if (G.stage === 'quintain') {
      standQuintain(G.hY); Q.a += Q.w * dt; Q.w *= Math.exp(-0.9 * dt); qArm.rotation.y = Q.a;
    }

    // the knight
    const k = G.stage === 'joust' ? K : null;
    if (k) {
      const gap = k.s.z - s.z;
      if (G.phase === 'run') k.ctl.target = G.knight.v; else if (G.phase === 'ready' || k.s.z < Z0 + 6) k.ctl.target = 0;
      k.s.x = KX; k.s.yaw = Math.PI;
      SU.updateRig(k.R, k.s, k.ctl, dt, time);
      k.s.x = KX; k.s.yaw = Math.PI;
      k.couch = clamp(k.couch + (G.phase === 'run' && gap < 30 && gap > -2 ? dt / 0.9 : -dt / 0.6), 0, 1);
      if (!k.down) {
        const ty = k.P.torso.getWorldPosition(_v).y + 0.06, a = smooth(k.couch), bob = 0.012 * Math.sin(G.bob * 0.9);
        _v.set(k.s.x + 0.2, ty, k.s.z);
        _w.set(-Math.sin(AIM0) * a, lerp(0.985, bob, a), -Math.cos(AIM0) * a - 0.17 * (1 - a)).normalize();
        k.lance.g.visible = true; k.lance.g.position.copy(_v); k.lance.g.lookAt(_v.add(_w));
      } else k.lance.g.visible = false;
    }

    // phases
    if (G.phase === 'ready') {
      if (v > 0.6 && s.z > Z0 + 2.5) { G.phase = 'run'; G.t = 0; G.prev = null; }
    } else if (G.phase === 'run') {
      G.t += dt;
      // the horse does not like running at another horse: it drifts away from the tilt, and wanders a little
      const kn = G.knight, near = k ? clamp(1 - (k.s.z - s.z) / 45, 0, 1) : 0;
      const wander = 0.03 * Math.sin(time * 1.3) + 0.02 * Math.sin(time * 2.9 + 2);
      if (v > 1) s.yaw += (wander * (G.stage === 'joust' ? 1.5 : 1) - (k ? kn.drift * near : 0)) * dt * clamp(v / 6, 0.4, 1.4);
      const reach = tip.z;                                // the lance tip's place along the lane
      if (G.stage === 'rings') {
        for (const [i, r] of rings.entries()) { if (r.got || r.passed) continue; if (reach >= r.z) { r.passed = true; crossRing(r, i, v); } }
        if (s.z > Z1 - 3 || (rings.every(r => r.passed) && G.t > 1)) { G.note = ''; G.phase = 'after'; G.t = 1.6; G.pass++; }
      } else if (G.stage === 'quintain') {
        if (reach >= QZ) crossQuintain(v);
      } else if (k) {
        if (reach >= k.s.z) crossKnight(v, s);
      }
      if (G.phase === 'run' && (G.t > 40 || s.z > Z1 + 4)) finishPass('Passage annulé', 'info');
    } else if (G.phase === 'after') {
      G.t += dt;
      if (G.t > 2.6) { if (G.pass >= G.passes) endRound(); else nextPass(true); }
    } else if (G.phase === 'over') {
      G.t += dt;
      if (G.done && G.t > 3.2) { G.done = false; nextPassKeepScore(); }
    }
    for (const r of rings) if (G.phase !== 'run') r.passed = false;

    // the aiming mark: where the tip is on screen
    if (G.couch > 0.25 && G.phase !== 'over') {
      _v.copy(tip).project(SU.camera);
      if (_v.z < 1) { mark.style.display = 'block'; mark.style.transform = `translate(${((_v.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - _v.y) / 2 * innerHeight).toFixed(1)}px)`; mark.classList.toggle('on', G.couch >= 0.9); }
    } else mark.style.display = 'none';

    // the board
    const title = G.stage === 'rings' ? '⭕ Les anneaux' : G.stage === 'quintain' ? `🛡️ La quintaine · passage ${Math.min(G.pass + 1, G.passes)}/${G.passes}` : `⚔️ Passe ${Math.min(G.pass + 1, G.passes)}/${G.passes} · Toi ${G.me} – ${G.him} ${G.knight.name}`;
    const pts = G.stage === 'joust' ? '' : ` · ${G.me} point${G.me > 1 ? 's' : ''}`;
    let sub;
    if (G.phase === 'ready') sub = G.pass === 0 && !G.note ? 'Pars avec ↑. Espace : baisse la lance. Souris : vise. F : changer d’épreuve.' : `${G.note ? G.note + ' · ' : ''}Pars quand tu veux. F : changer d’épreuve.`;
    else if (G.phase === 'run') sub = G.couch < 0.9 ? 'Maintiens Espace pour baisser la lance' : G.fat > 0.3 ? 'La lance devient lourde…' : 'Vise avec la souris';
    else sub = G.note;
    show(`${title}${pts}<small>${sub}</small>`);
  }
  // after a finished round: back to the start, the result stays on the board until you set off again
  function nextPassKeepScore() { const note = G.note + (G.record ? ' · ⭐ record !' : ''); begin(true); G.note = note; }

  SU.onUpdate(tick);
  SU.features.joust = { state: G, knights: KNIGHTS, rings, quintain: Q, tip, pivot, setStage, begin, openMenu, get knight() { return K; }, lance: myLance, _test: { tick, aim: (x, y) => { mx = x; my = y; }, space: (on) => { spaceDown = on; } } };
}
