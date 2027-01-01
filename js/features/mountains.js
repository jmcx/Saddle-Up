// The mountains round the bay: a ring of real ones (the Matterhorn, Mont Blanc, the Tre Cime, the Eiger, the Torres del Paine and the
// Écrins, shrunk to about an eighth), shaped from elevation data by tools/build_mountains.py into assets/mountains.
// One polar grid, drawn in sectors with a light shader of its own: rock, turf, woods and snow, the sun with the shadows the peaks
// cast on each other, and haze that lies thick in the valleys and thins out towards the summits. The sea mirrors their outline.
const NT = 1536, NR = 176, R0 = 640, R1 = 3900, LO = -30, HI = 720, SECTORS = 48;      // the same numbers as the build script
const CX = 230, CZ = 0, WALL = 630;                                                    // the middle of the bay; how far out wings carry you
const DIR = 'assets/mountains/';

export async function init(SU) {
  const { THREE, scene, util: { clamp, lerp, TAU } } = SU, W = SU.world;
  const raw = new Uint16Array(await (await fetch(DIR + 'heights.bin')).arrayBuffer());
  if (raw.length !== NT * NR) throw new Error('heights.bin has the wrong size');
  const H = new Float32Array(NT * NR), R = Array.from({ length: NR }, (_, j) => R0 * Math.pow(R1 / R0, j / (NR - 1))), LOGK = (NR - 1) / Math.log(R1 / R0);
  for (let i = 0; i < H.length; i++) H[i] = LO + raw[i] / 65535 * (HI - LO);
  const tl = new THREE.TextureLoader(), tex = (f, srgb, repeat) => { const t = tl.load(DIR + f); t.flipY = false; t.wrapS = THREE.RepeatWrapping; t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const U = {
    relief: { value: tex('relief.jpg') }, cover: { value: tex('cover.jpg') }, rock: { value: tex('rock.jpg', true, true) }, turf: { value: tex('turf.jpg', true, true) },
    uSun: { value: SU.sunDir }, uSunCol: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() }, uHaze: { value: SU.FOG }, uVis: { value: 3000 }, uSpace: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `attribute float shade; varying vec3 vP; varying vec2 vUv; varying float vShade;
      void main(){ vP = position; vUv = uv; vShade = shade; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D relief, cover, rock, turf; uniform vec3 uSun, uSunCol, uAmb, uHaze; uniform float uVis, uSpace;
      varying vec3 vP; varying vec2 vUv; varying float vShade;
      void main(){
        vec3 N = normalize(texture2D(relief, vUv).xyz * 2.0 - 1.0), C = texture2D(cover, vUv).rgb, toCam = cameraPosition - vP;
        float d = length(toCam); vec3 V = toCam / d;
        // bare rock is mapped from the side it faces, in layers that run across the cliffs
        vec3 w = pow(abs(N), vec3(3.0)); w /= w.x + w.y + w.z;
        vec3 rk = texture2D(rock, vP.zy / vec2(70.0, 48.0)).rgb * w.x + texture2D(rock, vP.xz / 80.0).rgb * w.y + texture2D(rock, vP.xy / vec2(70.0, 48.0)).rgb * w.z;
        vec3 far = texture2D(rock, vP.xz / 410.0).rgb, tf = texture2D(turf, vP.xz / 55.0).rgb, tf2 = texture2D(turf, vP.xz / 330.0).rgb;
        float lum = dot(rk, vec3(0.3, 0.5, 0.2));
        rk = mix(rk, vec3(lum) * vec3(1.02, 1.0, 1.0), 0.45) * (0.55 + 1.5 * dot(far, vec3(0.333))) * 1.25;
        vec3 green = mix(vec3(0.07, 0.10, 0.035), vec3(0.15, 0.17, 0.06), smoothstep(0.1, 0.4, tf2.g)) * (0.5 + 2.2 * tf.g);
        float woods = C.b * smoothstep(0.16, 0.34, tf.g * 0.6 + tf2.r * 0.9);
        vec3 col = mix(rk, green, C.b * 0.9);
        col = mix(col, vec3(0.022, 0.042, 0.02) * (0.5 + 2.6 * tf.r), woods * 0.85);
        float snow = smoothstep(0.38, 0.6, C.g + (lum - 0.28) * 1.5 * (1.0 - 0.6 * C.g) + (far.g - 0.28) * 0.9);
        col = mix(col, vec3(0.86, 0.9, 0.96), snow);
        float ndl = max(dot(N, uSun), 0.0) * vShade;
        vec3 lit = col * (uSunCol * ndl + uAmb * C.r * (0.65 + 0.35 * N.y));
        lit += snow * vec3(0.02, 0.05, 0.11) * uAmb * (1.0 - ndl);                       // snow in the shade is blue
        // haze: deep in the valleys, thin on the summits; brighter towards the sun
        float low = exp(-max(vP.y, 0.0) / 95.0), k = 1.0 - exp(-d / uVis * (0.34 + 0.95 * low));
        vec3 hz = mix(uHaze * vec3(0.74, 0.88, 1.08), uHaze, clamp(low + 0.25 * k, 0.0, 1.0)) + uSunCol * 0.10 * pow(max(dot(-V, uSun), 0.0), 6.0);
        lit = mix(lit, hz, max(k, uSpace * 0.8));
        gl_FragColor = vec4(lit, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });

  // ------------------------------------------------------------------ the grid, in sectors so that only those in view are drawn
  const group = new THREE.Group(); group.name = 'mountains';
  const cols = NT / SECTORS, sectors = [];
  for (let s = 0; s < SECTORS; s++) {
    const n = (cols + 1) * NR, pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), shade = new Uint8Array(n).fill(255), idx = [];
    for (let c = 0, v = 0; c <= cols; c++) for (let j = 0; j < NR; j++, v++) {
      const i = s * cols + c, a = i / NT * TAU;
      pos[v * 3] = CX + Math.cos(a) * R[j]; pos[v * 3 + 1] = H[(i % NT) * NR + j]; pos[v * 3 + 2] = CZ + Math.sin(a) * R[j];
      uv[v * 2] = i / NT; uv[v * 2 + 1] = j / (NR - 1);
      if (c < cols && j < NR - 1) {
        const o = v + NR, hi = Math.max(pos[v * 3 + 1], H[(i % NT) * NR + j + 1], H[((i + 1) % NT) * NR + j], H[((i + 1) % NT) * NR + j + 1]);
        if (hi > W.SEA.level - 1) idx.push(v, o, v + 1, v + 1, o, o + 1);
      }
    }
    if (!idx.length) continue;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('shade', new THREE.BufferAttribute(shade, 1, true)); g.setIndex(idx); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; group.add(m); sectors.push({ s, m, shade });
  }
  scene.add(group);

  // the height of the mountains at a point (nearest bearing, between distances)
  const heightAt = (x, z) => {
    const dx = x - CX, dz = z - CZ, r = Math.hypot(dx, dz); if (r <= R0 || r >= R1) return LO;
    const u = Math.log(r / R0) * LOGK, j = Math.min(NR - 2, u | 0), i = ((Math.round(Math.atan2(dz, dx) / TAU * NT) % NT) + NT) % NT, k = i * NR + j;
    return H[k] + (H[k + 1] - H[k]) * (u - j);
  };
  // the shadows the peaks cast: each corner of the grid looks towards the sun. Done again, one sector a frame, when the sun has moved and settled
  const done = new THREE.Vector3(), seen = new THREE.Vector3(); let job = -1;
  function shadeSector({ s, m, shade }) {
    const L = done, hl = Math.hypot(L.x, L.z) || 1e-3, ux = L.x / hl, uz = L.z / hl, slope = L.y / hl, P = m.geometry.attributes.position.array;
    for (let v = 0; v < shade.length; v++) {
      const y = P[v * 3 + 1]; if (y < -8) continue;
      const x = P[v * 3], z = P[v * 3 + 2]; let open = 1;
      for (let t = 22; t < 1500 && y + t * slope < 520; t *= 1.24) { const over = heightAt(x + ux * t, z + uz * t) - (y + t * slope); if (over > 0) { const k = 1 - over / (2 + t * 0.03); if (k < open) { open = k; if (open <= 0) break; } } }
      shade[v] = clamp(open, 0, 1) * 255;
    }
    m.geometry.attributes.shade.needsUpdate = true;
  }

  // ------------------------------------------------------------------ their outline, upside down in the sea
  const prof = new Uint8Array(1024 * 4);
  for (let a = 0; a < 1024; a++) { let e = 0; const i = Math.round(a / 1024 * NT) % NT; for (let j = 0; j < NR; j++) e = Math.max(e, H[i * NR + j] / R[j]); prof[a * 4] = clamp(e / 0.5, 0, 1) * 255; }
  const outline = new THREE.DataTexture(prof, 1024, 1); outline.wrapS = THREE.RepeatWrapping; outline.minFilter = outline.magFilter = THREE.LinearFilter; outline.needsUpdate = true;
  const SM = W.seaMat, before = SM.onBeforeCompile, MU = { uOutline: { value: outline }, uMirror: { value: new THREE.Color() }, uClear: { value: 1 } };
  SM.onBeforeCompile = (sh, r) => {
    before(sh, r); Object.assign(sh.uniforms, MU);
    sh.fragmentShader = 'uniform sampler2D uOutline; uniform vec3 uMirror; uniform float uClear;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `
      { vec3 rv = (vec4(reflect(-normalize(vViewPosition), normal), 0.0) * viewMatrix).xyz;
        float e = rv.y / max(0.001, length(rv.xz)), top = texture2D(uOutline, vec2(atan(rv.z, rv.x) / 6.2831853, 0.5)).r * 0.5;
        float gl = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0);
        outgoingLight = mix(outgoingLight, uMirror, (1.0 - smoothstep(top * 0.75, top * 1.15 + 0.01, e)) * gl * 0.8 * uClear); }
      #include <opaque_fragment>`);
  };
  SM.customProgramCacheKey = () => 'sea-mirror'; SM.needsUpdate = true;

  // ------------------------------------------------------------------ every frame: light and haze follow the time and the weather
  let told = -1e9;
  SU.onUpdate((dt) => {
    const sp = W.SPACE.k ?? 0, far = scene.fog.far, clear = clamp((far - 120) / 900, 0, 1);
    U.uSunCol.value.copy(SU.gfx.sun.color).multiplyScalar(SU.gfx.sun.intensity / Math.PI); U.uAmb.value.copy(SU.FOG).multiplyScalar(0.62);
    U.uVis.value = far * (far < 400 ? 0.8 : 1.75); U.uSpace.value = sp; group.visible = far > 90;
    MU.uMirror.value.copy(SU.FOG).multiply(_tint); MU.uClear.value = clear * (1 - sp);
    if (job < 0) { if (seen.distanceToSquared(SU.sunDir) < 1e-7 && done.distanceToSquared(SU.sunDir) > 1e-3) { done.copy(SU.sunDir); job = 0; } seen.copy(SU.sunDir); }
    else { shadeSector(sectors[job]); if (++job >= sectors.length) job = -1; }
    // wings carry you over the bay, not into the rock: a wind off the mountains turns you back
    const st = SU.st; if (!st || SU.player?.mode !== 'ride') return;      // flying or down on the water
    const dx = st.x - CX, dz = st.z - CZ, d = Math.hypot(dx, dz);
    if (d > WALL) { const k = WALL / d; st.x = CX + dx * k; st.z = CZ + dz * k; st.prevX = st.x; st.prevZ = st.z; if (performance.now() - told > 8000) { told = performance.now(); SU.toast('Le vent des montagnes te ramène vers la baie.', 'info'); } }
  });
  const _tint = new THREE.Color(0.3, 0.42, 0.46);
  SU.features.mountains = { group, heightAt, mat, centre: { x: CX, z: CZ }, get shading() { return job >= 0; } };
}
