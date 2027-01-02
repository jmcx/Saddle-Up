// The ship's hold: down the ramp under the hatch, a stable with six horses who sail with her. Built with ship.js's kit, in her coordinates.
import { makeAnimal, lookAt } from '../pasture/rig.js';

// ======== THE SHIP'S HORSES: edit this table freely. Coats as in pasture/ponies.js; like: which animal of SU.BREEDS it is built as
export const SAILORS = [
  { name: 'Écume', line: 'Écume est grise, presque blanche comme les vagues.', like: 'Thoroughbred', S: 0.98, coat: 0xd6d3cc, points: 0x9a9690, hair: 0xf0ede6, muzzle: 0x55504c, sheen: 0xf4f2ee, pattern: 'dapple', blaze: null, socks: [false, false, false, false] },
  { name: 'Pirate', line: 'Pirate est pie : de grandes taches blanches sur une robe noire.', like: 'Thoroughbred', S: 0.97, coat: 0x221a16, points: 0xe8e2d6, hair: 0x1a1512, muzzle: 0x2a211c, sheen: 0x8a8078, pattern: 'pinto', blaze: 'face', socks: [true, true, true, true] },
  { name: 'Perle', line: 'Perle est palomino : le corps doré, la crinière et la queue blanches.', like: 'Thoroughbred', S: 0.95, coat: 0xd29d4c, points: 0xc8913f, hair: 0xf1e7cf, muzzle: 0x4a3426, sheen: 0xf0cf90, pattern: null, blaze: 'star', socks: [true, false, true, false] },
  { name: 'Marin', line: 'Marin est bai : le corps marron, les crins et le bas des jambes noirs.', like: 'Thoroughbred', S: 1, coat: 0x6e3a1e, points: 0x1c1511, hair: 0x17110d, muzzle: 0x2e211a, sheen: 0xb98058, pattern: null, blaze: 'stripe', socks: [false, false, true, true] },
  { name: 'Corail', line: 'Corail est alezane : toute rousse, comme le corail.', like: 'Thoroughbred', S: 0.96, coat: 0xa4552a, points: 0x9a4e26, hair: 0xc27a40, muzzle: 0x4a2c1e, sheen: 0xe09a60, pattern: null, blaze: 'stripe', socks: [false, true, false, false] },
  { name: 'Mousse', line: 'Mousse est le plus petit du bateau : un poney gris pommelé.', like: 'Welsh Pony', S: 0.82 },
];

export function initHold(SU, K) {
  const { THREE, util: { lerp } } = SU, { put, at, box, cyl, grid, S, D0, HF, AFT, FORE, HX0, HX1, HZ, inner, hatchY, wood, plain, ship, mergeGeometries } = K;
  const LAN = [[-12, 2.6], [-12, -2.6], [1.2, 2.5], [6, 0], [12, 1.6], [12, -1.6], [17, 0]], W0 = [], P0 = [], Gl = [];
  // the light of the lanterns is painted on the wood
  const glow = (x, y, z) => { let k = 0.8; for (const [a, b] of LAN) k += 0.95 * Math.exp(-((x - a) ** 2 + (y - 2.9) ** 2 * 0.8 + (z - b) ** 2) / 7); return k; };
  const wd = (hex, g) => put(W0, hex, g, glow), pl = (hex, g) => put(P0, hex, g, glow);
  const PLANK = [0.95, 0.75, 0.56], RIB = [0.55, 0.38, 0.26], DARK = [0.38, 0.26, 0.18], LIGHT = [1.15, 0.92, 0.68], STRAW = 0xd8b45a, IRON = 0x2b2c30;
  wd(PLANK, grid(34, 12, (u, t) => { const x = lerp(AFT, FORE, u); return [x, HF, lerp(-1, 1, t) * (inner(x) + 0.1)]; }));
  for (const s of [-1, 1]) {
    wd(PLANK, grid(34, 5, (u, t) => { const x = lerp(AFT, FORE, u); return [x, lerp(HF, D0, t), s * inner(x)]; }));
    for (let x = AFT + 1; x < FORE; x += 2) wd(RIB, at(box(0.2, D0 - HF, 0.2), x, (D0 + HF) / 2, s * (inner(x) - 0.08)));
    // the stairwell: planks up to the ramp, and a rail on deck
    wd(PLANK, grid(8, 3, (u, t) => { const x = lerp(HX0, HX1, u); return [x, lerp(HF, hatchY(x) + 0.05, t), s * HZ]; }));
    const rail = (x0, x1, y0, y1) => { const L = Math.hypot(x1 - x0, y1 - y0); wd(DARK, at(box(L, 0.1, 0.12), (x0 + x1) / 2, (y0 + y1) / 2, s * HZ, 0, 0, Math.atan2(y1 - y0, x1 - x0))); };
    rail(HX0, HX1, HF + 0.95, D0 + 0.95); for (let x = HX0 + 0.1; x < HX1; x += 1) wd(RIB, at(box(0.09, 0.95, 0.09), x, hatchY(x) + 0.47, s * HZ));
    S((HX0 + HX1) / 2 + 0.25, s * HZ, (HX1 - HX0) / 2 - 0.25, 0.1, HF, D0 + 1);
    // three stalls on each side: partitions, a gate, straw, hay and a bucket
    for (let i = 0; i <= 3; i++) { const x = 2 + i * 2.7, z1 = inner(x); wd(LIGHT, at(box(0.1, 1.35, z1 - 2.9), x, HF + 0.72, s * (2.9 + z1) / 2)); wd(DARK, at(box(0.16, 0.1, z1 - 2.9), x, HF + 1.42, s * (2.9 + z1) / 2)); wd(RIB, at(box(0.18, D0 - HF, 0.18), x, (HF + D0) / 2, s * 2.9)); }
    for (let i = 0; i < 3; i++) {
      const x = 3.35 + i * 2.7; for (const y of [0.3, 0.62, 0.94]) wd(LIGHT, at(box(2.5, 0.16, 0.06), x, HF + y, s * 2.9)); wd(DARK, at(box(2.5, 0.09, 0.12), x, HF + 1.08, s * 2.9));
      pl(STRAW, grid(10, 10, (u, t) => { const q = x + (u - 0.5) * 2.5, z = lerp(3, inner(q), t); return [q, HF + 0.05 + 0.05 * Math.sin(q * 9 + z * 5) * Math.sin(z * 11), s * z]; }));
      pl(0xb3924a, at(new THREE.SphereGeometry(0.42, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.1, 0.6, 0.7), x - 0.6, HF + 0.05, s * 3.4)); pl(0x6d7a86, at(cyl(0.2, 0.15, 0.32, 12), x + 0.95, HF + 0.2, s * 3.25)); pl(0x3d7f9e, at(cyl(0.18, 0.18, 0.02, 12), x + 0.95, HF + 0.34, s * 3.25));
    }
    S(6.05, s * (2.9 + 1.7), 4.1, 1.7, HF, HF + 1.3);
  }
  for (const [x, z1] of [[AFT, inner(AFT)], [FORE, inner(FORE)]]) wd(PLANK, at(box(0.12, D0 - HF, z1 * 2 + 0.3), x, (D0 + HF) / 2, 0));
  wd(PLANK, at(box(0.1, D0 - HF - 0.05, HZ * 2), HX1, (D0 + HF) / 2 - 0.05, 0)); S(HX1, 0, 0.1, HZ, HF, D0 - 0.16);
  wd(LIGHT, grid(8, 2, (u, t) => { const x = lerp(HX0, HX1, u); return [x, hatchY(x) + 0.02, lerp(-HZ, HZ, t)]; }));
  for (let x = HX0 + 0.3; x < HX1; x += 0.5) wd(DARK, at(box(0.09, 0.06, HZ * 2 - 0.2), x, hatchY(x) + 0.04, 0, 0, 0, Math.atan2(D0 - HF, HX1 - HX0)));
  wd(DARK, at(box(0.12, 0.1, HZ * 2), HX0 - 0.12, D0 + 0.95, 0)); for (let z = -HZ; z <= HZ + 0.01; z += HZ / 2) wd(RIB, at(box(0.09, 0.95, 0.09), HX0 - 0.12, D0 + 0.47, z)); S(HX0 - 0.12, 0, 0.1, HZ, D0 - 0.2, D0 + 1);
  for (let x = AFT + 1; x < FORE; x += 2) for (const [z0, z1] of x > HX0 && x < HX1 ? [[-inner(x), -HZ], [HZ, inner(x)]] : [[-inner(x), inner(x)]]) wd(RIB, at(box(0.22, 0.2, z1 - z0), x, D0 - 0.13, (z0 + z1) / 2));
  for (const x of [0, 15]) wd([0.85, 0.6, 0.4], at(cyl(0.36, 0.36, D0 - HF, 12), x, (D0 + HF) / 2, 0));
  // stores forward and aft: bales of hay, sacks of oats, barrels of fresh water, a hammock
  const bale = (x, y, z, a = 0) => { pl(STRAW, at(box(1.1, 0.55, 0.6), x, HF + 0.28 + y, z, a)); for (const d of [-0.28, 0.28]) pl(0x7a5a2c, at(box(0.03, 0.57, 0.62), x + d * Math.cos(a), HF + 0.28 + y, z - d * Math.sin(a), a)); };
  for (const [x, y, z, a] of [[12.2, 0, 4.6, 0], [13.4, 0, 4.5, 0.1], [12.8, 0.55, 4.55, 0], [12.2, 0, 3.9, 0], [13.4, 0, 3.85, 0]]) bale(x, y, z, a); S(12.8, 4.3, 1.2, 0.8, HF, HF + 1.1);
  for (const [x, z] of [[12.2, -4.6], [13, -4.7], [13.8, -4.4], [12.6, -4]]) pl(0xc9b48a, at(new THREE.SphereGeometry(0.42, 10, 8).scale(1, 0.95, 0.8), x, HF + 0.36, z)); S(13, -4.4, 1.2, 0.7, HF, HF + 0.9);
  for (const [x, z] of [[17.6, 2.6], [18.4, 1.9], [17.7, -2.7], [-12.9, 4.9], [-13, -4.9]]) { wd([0.85, 0.6, 0.4], at(new THREE.LatheGeometry([[0, 0], [0.34, 0], [0.44, 0.35], [0.46, 0.55], [0.44, 0.75], [0.34, 1.1], [0, 1.1]].map(p => new THREE.Vector2(...p)), 14), x, HF, z)); for (const h of [0.25, 0.85]) pl(IRON, at(cyl(0.44, 0.44, 0.06, 14), x, HF + h, z)); S(x, z, 0.38, 0.38, HF, HF + 1.1); }
  for (const s of [-1, 1]) pl(0xa89878, grid(12, 4, (u, t) => [lerp(-9, -5, u), HF + 2.1 - 1.15 * Math.sin(Math.PI * u) + 0.25 * (2 * t - 1) ** 2, s * (4.9 + (t - 0.5) * 0.9 * (0.25 + Math.sin(Math.PI * u)))]));
  for (const [x, z] of LAN) { pl(IRON, at(cyl(0.015, 0.015, 0.4, 4), x, D0 - 0.4, z)); pl(IRON, at(cyl(0.03, 0.17, 0.12, 8), x, D0 - 0.6, z)); pl(IRON, at(cyl(0.15, 0.15, 0.05, 8), x, D0 - 0.98, z)); put(Gl, 0xffffff, at(cyl(0.11, 0.11, 0.32, 8), x, D0 - 0.8, z)); }
  const room = new THREE.Group(); ship.add(room);
  for (const [list, mat] of [[W0, wood], [P0, plain], [Gl, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.5, 0.75) })]]) { const m = new THREE.Mesh(mergeGeometries(list), mat); m.receiveShadow = true; room.add(m); }

  // ------------------------------------------------------------------ the horses, and their names on the gates
  const list = SAILORS.map((c, i) => {
    const { like, name, line, ...look } = c, B = { ...SU.BREEDS.find(b => b.name === like), ...look, name }, R = makeAnimal(SU, B, 0.55), s = SU.newRigState(0, 0, 0);
    s.graze = 0; SU.scene.add(R.root); R.root.visible = false; if (R.mesh) R.mesh.castShadow = false;
    const side = i % 2 ? -1 : 1; return { i, R, s, B, name, line, side, lx: 3.35 + (i >> 1) * 2.7, lz: side * (3.1 + 1.38 * B.S), petT: 0, att: 0, box: null, ctl: { target: 0, turnIn: 0, player: false, vol: 0 } };
  });
  {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 384; const g = cv.getContext('2d'), geos = [];
    list.forEach((a, i) => {
      const x = (i % 2) * 256, y = (i >> 1) * 128; g.fillStyle = '#6f4e32'; g.fillRect(x, y, 256, 128); g.fillStyle = '#f3e6c8'; g.fillRect(x + 8, y + 8, 240, 112); g.fillStyle = '#3a2616'; g.font = 'bold 54px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(a.name, x + 128, y + 66, 220);
      const p = new THREE.PlaneGeometry(0.8, 0.4), uv = p.attributes.uv; for (let k = 0; k < 4; k++) uv.setXY(k, (x + uv.getX(k) * 256) / 512, 1 - (y + (1 - uv.getY(k)) * 128) / 384);
      geos.push(at(p, a.lx, HF + 0.6, a.side * 2.84, a.side > 0 ? Math.PI : 0));
    });
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; room.add(new THREE.Mesh(mergeGeometries(geos), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 })));
  }
  const recent = (a) => a.petAt && performance.now() - a.petAt < 9000;
  function pet(a) { a.petT = 2.6; a.petAt = performance.now(); SU.features.care?.fx?.burst(a); if (SU.audio.audioOk?.()) { SU.audio.snort(a.B, 0.35); setTimeout(() => SU.audio.neigh(a.B, 0.18, 0), 450); } SU.toast(a.line, 'good'); SU.ui.say?.(a.line); }
  function treat(a) {
    const C = SU.features.care, give = (k) => { if (!C?.feed || C.feed(a, k)) a.petT = 2.6; }; a.box = { x: a.s.x, z: a.s.z };
    SU.ui.menu(`Une friandise pour ${a.name}`, [{ icon: '🥕', label: 'Une carotte', sub: 'Main bien à plat', action: () => give('carotte') }, { icon: '🍎', label: 'Une pomme', sub: 'Main bien à plat', action: () => give('pomme') }, { icon: '🎨', label: 'Sa robe', sub: a.line, action: () => pet(a) }]);
  }
  for (const a of list) SU.interact.add({ id: 'sailor-' + a.i, icon: '🐴', radius: 2, modes: ['free', 'lead', 'ride'], label: () => recent(a) ? `Une friandise pour ${a.name}` : `Caresser ${a.name}`, pos: () => K.world(a.lx, a.side * 2.2), when: () => K.below(), action: () => (recent(a) ? treat(a) : pet(a)) });
  const me = {};
  SU.onUpdate((dt, time) => {
    const F = SU.camFocus(), d = Math.hypot(F.x - K.now.x, F.z - K.now.z), show = K.hatchView(); room.visible = d < 90;
    if (!show && !list[0].R.root.visible) return;
    SU.personPos(me);
    for (const a of list) {
      const s = a.s, n = K.now, p = K.world(a.lx, a.lz); a.R.root.visible = show; if (!show) continue;
      s.x = s.prevX = p.x; s.z = s.prevZ = p.z; s.yaw = Math.atan2(-a.side * n.s, -a.side * n.c); s.rootY = K.height(a.lx, a.lz, HF); s.speed = 0; s.jump = s.fly = null;
      const near = Math.hypot(me.x - p.x, me.z - p.z); if (near < 6 || a.petT > 0) s.idle = 0;      // (left alone they eat; they look up when you come)
      a.ctl.vol = K.below() ? 0.5 * Math.max(0, 1 - near / 12) : 0; SU.updateRig(a.R, s, a.ctl, dt, time);
      a.att += ((K.below() && near < 7 ? 1 - near / 9 : 0) - a.att) * Math.min(1, dt * 3);
      if (a.petT > 0) { a.petT -= dt; const u = Math.max(0, Math.min(1, a.petT / 0.5, (2.6 - a.petT) / 0.4)); a.R.neck.rotation.x += 0.3 * u; a.R.head.rotation.x += 0.08 * u; } else lookAt(a, me.x, me.z, Math.max(0, a.att));
    }
  });
  return { list, room };
}
