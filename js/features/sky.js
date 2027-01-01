// Parcours du ciel: twelve golden rings in the air for the animal with wings, with a trail of little stars showing the way
// and a few clouds to fly between. The course is the core's "Sky course" (C): it puts you on the unicorn outside the yard.
// Fly through the rings in order; a ring you fly past is missed and the next one lights up. The clock starts when you take off.
//
// Three draw calls for everything (rings, stars, clouds: one InstancedMesh each), no shadows, and no per-frame work
// unless the sky course is the current one.
const PATH = [[30, 0, 6], [62, 6, 12], [92, 18, 18], [120, 40, 22], [138, 70, 26], [136, 104, 21], [116, 132, 27], [82, 144, 20], [48, 134, 25], [20, 112, 18], [2, 82, 13], [-4, 50, 8]];   // east, north, height above the start
const RADIUS = 3.4, TUBE = 0.24, NEAR_MISS = 16;

export function init(SU) {
  const { THREE, scene } = SU, S0 = SU.world.SKY_START;
  if (!S0) return;
  const { el } = SU.ui, V3 = THREE.Vector3;
  const y0 = SU.world.groundH(S0.x, S0.z);
  const N = PATH.length;
  const centres = PATH.map(([e, n, h]) => new V3(S0.x + e, y0 + h, S0.z + n));
  const curve = new THREE.CatmullRomCurve3([new V3(S0.x, y0 + 1.5, S0.z), new V3(S0.x + 12, y0 + 2, S0.z), ...centres, new V3(S0.x - 4, y0 + 2, S0.z + 22)], false, 'catmullrom', 0.5);
  const normals = centres.map((c, i) => new V3().subVectors(centres[i + 1] ?? new V3(S0.x - 4, y0 + 2, S0.z + 22), centres[i - 1] ?? new V3(S0.x, y0 + 1.5, S0.z)).normalize());

  // ---- rings
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new V3(1, 1, 1), sc = new V3(), Z = new V3(0, 0, 1), col = new THREE.Color();
  const rings = new THREE.InstancedMesh(new THREE.TorusGeometry(RADIUS + TUBE, TUBE, 10, 44), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), N);
  const quats = normals.map(n => new THREE.Quaternion().setFromUnitVectors(Z, n));
  const place = (i, s) => { m4.compose(centres[i], quats[i], sc.setScalar(s)); rings.setMatrixAt(i, m4); rings.instanceMatrix.needsUpdate = true; };
  const NEXT = 0xffd23f, AHEAD = 0xd9b869, DONE = 0x8fd98a, MISSED = 0xb9a6a0;
  const paint = (i, c) => { rings.setColorAt(i, col.set(c)); rings.instanceColor.needsUpdate = true; };
  for (let i = 0; i < N; i++) { place(i, 1); rings.setColorAt(i, col.set(AHEAD)); }
  const shown3d = [rings]; rings.frustumCulled = false; scene.add(rings);

  // ---- the star trail between the rings
  {
    const pts = curve.getSpacedPoints(Math.round(curve.getLength() / 7)).filter(p => p.y > y0 + 3 && !centres.some(c => c.distanceTo(p) < 4.5));
    const stars = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.22), new THREE.MeshBasicMaterial({ color: 0xfff2b0, fog: false }), pts.length);
    pts.forEach((p, i) => { m4.compose(p, q.identity(), one); stars.setMatrixAt(i, m4); });
    stars.frustumCulled = false; scene.add(stars); shown3d.push(stars);
  }
  // ---- clouds beside the way (never on it)
  {
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const puffs = [];
    for (let i = 0; i < N; i++) for (const side of [-1, 1]) {
      if (rnd() < 0.25) continue;
      const c = centres[i], n = normals[i], d = 13 + rnd() * 16, cx = c.x + n.z * side * d, cz = c.z - n.x * side * d, cy = c.y + (rnd() - 0.4) * 9;
      const k = 3 + Math.floor(rnd() * 3);
      for (let j = 0; j < k; j++) puffs.push([cx + (j - k / 2) * 2.6 + rnd(), Math.max(y0 + 9, cy) + rnd() * 1.2, cz + (rnd() - 0.5) * 3, 2.2 + rnd() * 1.8]);
    }
    const clouds = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x8d96a6, emissiveIntensity: 0.55 }), puffs.length);
    puffs.forEach(([x, y, z, r], i) => { m4.compose(new V3(x, y, z), q.identity(), sc.set(r * 1.25, r * 0.75, r)); clouds.setMatrixAt(i, m4); });
    clouds.frustumCulled = false; scene.add(clouds); shown3d.push(clouds);
  }

  // ---- the little board under the banner
  const css = document.createElement('style');
  css.textContent = `
#su-sky { position: fixed; top: 146px; left: 50%; transform: translateX(-50%); z-index: 5; display: none; box-sizing: border-box; width: max-content; max-width: calc(100vw - 24px); pointer-events: none;
  color: #fff; background: rgba(20,22,18,0.6); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); border: 1px solid rgba(255,255,255,0.22); border-radius: 12px; padding: 7px 14px; font-size: 15px; font-weight: 600; text-align: center; font-variant-numeric: tabular-nums; }
body.touch #su-sky { top: auto; bottom: 236px; }
#su-sky.show { display: block; } #su-sky small { display: block; font-size: 12.5px; font-weight: 500; opacity: .85; }`;
  document.head.append(css);
  const box = el('div'); box.id = 'su-sky'; box.setAttribute('role', 'status'); (document.getElementById('dock') || document.body).append(box);
  const secs = (t) => t.toFixed(1).replace('.', ',') + ' s';
  let shown = '';
  const show = (html) => { if (html !== shown) { shown = html; box.innerHTML = html; } box.classList.toggle('show', !!html); };

  function chime(i, good) {
    const A = SU.audio; if (!A.audioOk()) return;
    const t = A.ctx.currentTime + 0.01, o = A.ctx.createOscillator(), g = A.ctx.createGain();
    o.type = 'sine'; o.frequency.value = good ? 523.25 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 28][i] / 12) : 196;
    A.env(g, t, good ? 0.2 : 0.12, 0.01, good ? 0.5 : 0.25); o.connect(g).connect(A.out); o.start(t); o.stop(t + 0.6);
  }

  // ---- the round
  const R = { k: 0, got: 0, t: 0, flying: false, over: false, prev: null };
  function restart() {
    Object.assign(R, { k: 0, got: 0, t: 0, flying: false, over: false, prev: null });
    for (let i = 0; i < N; i++) { place(i, 1); paint(i, i ? AHEAD : NEXT); }
  }
  SU.on('reset', () => { if (SU.course === 'sky') restart(); });
  const p = new V3(), d = new V3();
  function tick(dt, time) {
    const here = SU.course === 'sky'; if (rings.visible !== here) for (const m of shown3d) m.visible = here;      // the rings only hang in the sky while you play
    const on = SU.course === 'sky' && !SU.features.chrono?.race && !SU.features.chrono?.lobby;
    if (!on) { if (shown) show(''); return; }
    const s = SU.st, B = SU.H?.B, riding = SU.player?.mode === 'ride';
    if (!B?.wings) { show('☁️ Parcours du ciel<small>Il faut des ailes : choisis la licorne (Tab).</small>'); return; }
    if (R.over) { show(`☁️ ${R.got}/${N} anneaux en ${secs(R.t)}${R.record ? ' · ⭐ record !' : ''}<small>R pour recommencer</small>`); return; }
    if (!R.flying) {
      if (s.fly && riding) R.flying = true;
      else { const best = SU.store.get('sky.best', null); show(`☁️ Parcours du ciel<small>${document.body.classList.contains('touch') ? 'Garde le doigt sur FLY pour monter, lâche pour planer.' : 'Maintiens Espace pour monter, lâche pour planer.'}${best ? ` Record : ${best.rings}/${N} en ${secs(best.time)}` : ''}</small>`); return; }
    }
    R.t += dt;
    const c = centres[R.k], n = normals[R.k];
    place(R.k, 1 + 0.07 * Math.sin(time * 6));                  // the ring to aim for breathes
    p.set(s.x, s.rootY + 1.2 * B.S, s.z); d.subVectors(p, c);
    const along = d.dot(n);
    if (R.prev != null && R.prev < 0 && along >= 0) {
      const off = d.addScaledVector(n, -along).length();
      if (off < RADIUS || off < NEAR_MISS) {
        const good = off < RADIUS, i = R.k;
        if (good) R.got++;
        place(i, good ? 0.82 : 1); paint(i, good ? DONE : MISSED); chime(i, good);
        R.k++; R.prev = null;
        if (R.k < N) { paint(R.k, NEXT); SU.toast(good ? `Anneau ${i + 1}/${N} ✨` : 'Raté ! Vise l’anneau suivant.', good ? 'good' : 'warn'); }
        else {
          R.over = true;
          const best = SU.store.get('sky.best', null);
          R.record = R.got > 0 && (!best || R.got > best.rings || (R.got === best.rings && R.t < best.time));
          if (R.record) SU.store.set('sky.best', { rings: R.got, time: Math.round(R.t * 10) / 10 });
          SU.toast(R.got === N ? `Bravo ! Tous les anneaux en ${secs(R.t)}` : `Arrivée ! ${R.got} anneaux sur ${N}`, 'good');
        }
        return;
      }
    }
    R.prev = along;
    show(`☁️ Anneau ${R.k + 1}/${N} · ${secs(R.t)}<small>${R.got} réussi${R.got > 1 ? 's' : ''}</small>`);
  }
  SU.onUpdate(tick);
  restart();

  SU.features.sky = { rings: centres, normals, get state() { return R; }, restart, _test: { tick } };
}
