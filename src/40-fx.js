const LT = {
  hemi: null, moon: null, fill: null, spots: [], flashes: [], tibLights: [], env: [],
  tick: 0, shadowsAt: -1,
};

function initLights() {
  const S = R.scene;
  LT.hemi = new THREE.HemisphereLight(0x7e8ba8, 0x2a2018, 1.15); S.add(LT.hemi);
  const sm = window.matchMedia && matchMedia('(pointer: coarse)').matches ? 0.75 : 1;
  const moon = LT.moon = new THREE.DirectionalLight(0xffd8a8, 1.65);
  moon.castShadow = true; moon.shadow.mapSize.set(2048 * sm, 2048 * sm);
  const sc = moon.shadow.camera;
  sc.left = -36; sc.right = 36; sc.top = 36; sc.bottom = -36; sc.near = 4; sc.far = 140;
  moon.shadow.bias = -0.0005; moon.shadow.normalBias = 0.06;
  S.add(moon); S.add(moon.target);
  LT.fill = new THREE.DirectionalLight(0x488068, 0.36); LT.fill.position.set(28, 16, 32); S.add(LT.fill);

  // 3 shadow-casting spotlights for major base landmarks / superweapons
  for (let i = 0; i < 3; i++) {
    const s = new THREE.SpotLight(0xffb44c, 0, 22, 1.05, 0.8, 2);
    s.castShadow = true; s.shadow.mapSize.set(1024 * sm, 1024 * sm);
    s.shadow.camera.near = 0.5; s.shadow.camera.far = 24; s.shadow.bias = -0.0025; s.shadow.normalBias = 0.04;
    S.add(s); S.add(s.target);
    LT.spots.push({ l: s });
  }
  // 4 Tiberium field lights
  for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0x2ef064, 0, 15, 2); S.add(l); LT.tibLights.push(l); }
  // 4 Streetlamp / environmental lights
  for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xffaa48, 0, 12, 2); S.add(l); LT.env.push(l); }
  // 8 Dynamic combat/explosion/beam flash lights
  for (let i = 0; i < 8; i++) { const l = new THREE.PointLight(0xffa040, 0, 26, 2); S.add(l); LT.flashes.push({ l, t: 1, dur: 1, i0: 0 }); }
}

function scheduleShadows(busy) {
  const f = LT.tick = (LT.tick + 1) % 3, all = LT.shadowsAt < 0; LT.shadowsAt = 0;
  const set = (l, on) => { l.shadow.autoUpdate = false; l.shadow.needsUpdate = (on || all) && l.intensity > 0; };
  set(LT.moon, busy || f === 0);
  set(LT.spots[0].l, f === 1); set(LT.spots[1].l, f === 2); set(LT.spots[2].l, f === 0);
}

function lightFlash(x, y, z, color, intensity, dur, range = 22) {
  let best = LT.flashes[0];
  for (const f of LT.flashes) { if (f.t >= 1) { best = f; break; } if (f.l.intensity < best.l.intensity) best = f; }
  best.l.position.set(x, y, z); best.l.color.set(color); best.l.distance = range;
  best.i0 = intensity; best.t = 0; best.dur = dur; best.l.intensity = intensity;
}

function updateLights(dt, t) {
  const M = G.M; if (!M) return;
  const live = G.phase === 'play' || G.phase === 'over' || G.phase === 'title';
  // Update combat flash lights
  for (const f of LT.flashes) {
    if (f.t < 1) { f.t += dt / f.dur; const k = Math.max(0, 1 - f.t); f.l.intensity = f.i0 * k * k; }
    else f.l.intensity = 0;
  }
  // Tiberium field eerie pulsing emerald/cyan lights
  for (let i = 0; i < LT.tibLights.length; i++) {
    const l = LT.tibLights[i], fis = M.fissures[i];
    if (fis && live) {
      const pulse = 0.85 + 0.15 * Math.sin(t * 2.2 + i * 1.9);
      l.position.set(fis.x, fis.y + 1.4, fis.z);
      l.color.setHex(fis.blue ? 0x38c8ff : 0x32f068);
      l.intensity = (fis.blue ? 72 : 64) * pulse;
    } else l.intensity = 0;
  }
  // Streetlamps
  for (let i = 0; i < LT.env.length; i++) {
    const l = LT.env[i], e = M.envLights[i];
    if (e && live) {
      l.position.set(e.x, e.y, e.z); l.color.setHex(e.c); l.distance = e.d;
      l.intensity = e.I * (0.9 + 0.1 * n1(t * 5 + i * 7, i));
    } else l.intensity = 0;
  }
  // Assign base spotlights to Player HQ, Enemy HQ, and Superweapon/Obelisk
  const keyB = [];
  for (const b of G.buildings) {
    if (b.dead) continue;
    if (b.type === 'cyard' || b.type === 'super' || b.type === 'obelisk' || b.type === 'sonic') keyB.push(b);
  }
  keyB.sort((a, b) => (b.type === 'super' ? 3 : b.type === 'cyard' ? 2 : 1) - (a.type === 'super' ? 3 : a.type === 'cyard' ? 2 : 1));
  for (let i = 0; i < LT.spots.length; i++) {
    const s = LT.spots[i].l, b = keyB[i];
    if (b && live) {
      s.position.set(b.x, b.y + 6.5, b.z);
      s.target.position.set(b.x, b.y, b.z);
      s.color.setHex(b.faction === 'gdi' ? 0xffbb55 : b.faction === 'scrin' ? 0xb468ff : 0xff2c38);
      s.intensity = b.lowPow ? 25 : 155;
    } else s.intensity = 0;
  }
}

function collectMistLights() {
  let k = 0;
  const add = (x, y, z, r, g, b, sc) => {
    if (k >= R.NL) return;
    R.lightPos[k].set(x, y, z);
    R.lightCol[k].set(r * sc, g * sc, b * sc);
    k++;
  };
  for (const l of LT.tibLights) if (l.intensity > 1) add(l.position.x, l.position.y, l.position.z, l.color.r, l.color.g, l.color.b, l.intensity * 0.045);
  for (const s of LT.spots) if (s.l.intensity > 1) add(s.l.position.x, s.l.position.y - 4.5, s.l.position.z, s.l.color.r, s.l.color.g, s.l.color.b, s.l.intensity * 0.025);
  for (const f of LT.flashes) if (f.l.intensity > 4) add(f.l.position.x, f.l.position.y, f.l.position.z, f.l.color.r, f.l.color.g, f.l.color.b, f.l.intensity * 0.025);
  for (const l of LT.env) if (l.intensity > 1) add(l.position.x, l.position.y, l.position.z, l.color.r, l.color.g, l.color.b, l.intensity * 0.03);
  while (k < R.NL) { R.lightPos[k].set(0, -100, 0); R.lightCol[k].set(0, 0, 0); k++; }
}

// =========================================================================
// Sprite / Ring / Particle / Beam / Debris / Scar FX Engine
// =========================================================================
const FX = {
  add: [], alpha: [], shields: [], parts: [], smoke: [], timed: [], beams: [], debris: [], weather: [],
  scars: [], tracks: [], wrecks: [], popups: [], stormT: 6,
  shake: 0, shakeX: 0, shakeY: 0,
  addMesh: null, alphaMesh: null, shieldMesh: null, beamMesh: null,
};

function makeSpriteBatch(cap, additive) {
  const geo = new THREE.PlaneGeometry(1, 1);
  const inst = new THREE.InstancedBufferGeometry();
  inst.index = geo.index;
  inst.attributes.position = geo.attributes.position;
  inst.attributes.uv = geo.attributes.uv;
  const aPos = new Float32Array(cap * 3), aSz = new Float32Array(cap * 4), aCol = new Float32Array(cap * 4), aKind = new Float32Array(cap * 4);
  inst.setAttribute('aPos', new THREE.InstancedBufferAttribute(aPos, 3));
  inst.setAttribute('aSz', new THREE.InstancedBufferAttribute(aSz, 4));
  inst.setAttribute('aCol', new THREE.InstancedBufferAttribute(aCol, 4));
  inst.setAttribute('aKind', new THREE.InstancedBufferAttribute(aKind, 4));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uTime: SH.uTime },
    vertexShader: `
attribute vec3 aPos; attribute vec4 aSz; attribute vec4 aCol; attribute vec4 aKind;
varying vec2 vUv; varying vec4 vCol; varying vec4 vKind; varying float vSeed;
void main(){
  vUv = uv; vCol = aCol; vKind = aKind; vSeed = aSz.z;
  vec2 p = position.xy * aSz.xy;
  vec3 wp;
  if (aKind.w > 0.5) {
    float c = cos(aSz.z), s = sin(aSz.z);
    wp = aPos + vec3(p.x * c - p.y * s, 0.0, p.x * s + p.y * c);
  } else {
    float c = cos(aSz.z), s = sin(aSz.z);
    vec2 rp = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
    vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    wp = aPos + r * rp.x + u * rp.y;
  }
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`,
    fragmentShader: `
precision highp float;
uniform float uTime;
varying vec2 vUv; varying vec4 vCol; varying vec4 vKind; varying float vSeed;
float shH(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float shN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(shH(i), shH(i + vec2(1.0, 0.0)), f.x), mix(shH(i + vec2(0.0, 1.0)), shH(i + vec2(1.0, 1.0)), f.x), f.y); }
float shFbm(vec2 p){ return shN(p) * 0.56 + shN(p * 2.15 + 3.1) * 0.28 + shN(p * 4.4 - 1.7) * 0.16; }
void main(){
  vec2 q = vUv * 2.0 - 1.0;
  float r = length(q);
  float k = vKind.x;
  vec3 rgb = vCol.rgb;
  float a = 0.0;
  if (k < 0.5) {
    // Soft radial glow / spark
    a = exp(-r * r * 4.2) * (1.0 - smoothstep(0.75, 1.0, r));
  } else if (k < 1.5) {
    // Crisp tactical ring (selection / shockwave / build radius)
    float w = max(0.03, vKind.y);
    a = smoothstep(w, 0.0, abs(r - 0.88)) * (1.0 - step(1.0, r));
    if (vKind.z > 0.5) {
      float ang = atan(q.y, q.x);
      a *= step(0.0, sin(ang * 12.0));
    }
  } else if (k < 2.5) {
    // Self-shadowed turbulent smoke plume (adapted from volumes/02_self_shadowed_plume.glsl)
    float n1 = shFbm(q * 2.3 + vec2(vSeed * 1.9, -uTime * 0.45));
    float n2 = shFbm(q * 4.6 + vec2(-vSeed * 1.1, -uTime * 0.72));
    float d = r + (n1 - 0.5) * 0.46 + (n2 - 0.5) * 0.16;
    a = smoothstep(0.96, 0.24, d) * 0.90;
    float sunDot = clamp(q.y * 0.55 + q.x * 0.35 + (n1 - 0.5) * 0.65, -0.6, 1.0);
    float coreShadow = smoothstep(0.62, 0.05, d) * 0.32;
    vec3 litCol = rgb * mix(vec3(0.45, 0.48, 0.58), vec3(1.48, 1.38, 1.24), smoothstep(-0.35, 0.75, sunDot));
    rgb = litCol * (1.0 - coreShadow);
  } else if (k < 3.5) {
    // Soot-cap incandescent fireball / napalm plume (adapted from volumes/14_soot_flame.glsl)
    float n = shFbm(q * 2.9 + vec2(vSeed * 2.3, -uTime * 1.8));
    float f2 = shFbm(q * 5.8 + vec2(-vSeed * 1.7, -uTime * 2.6));
    float d = r + (n - 0.46) * 0.48 + (f2 - 0.5) * 0.14;
    a = smoothstep(0.98, 0.18, d);
    float filament = smoothstep(0.68, 0.12, d) * (0.45 + 1.15 * smoothstep(0.32, 0.78, f2));
    float sootCap = smoothstep(0.38, 0.84, d) * smoothstep(-0.25, 0.65, q.y + (n - 0.5) * 0.45);
    vec3 fireRamp = mix(vec3(2.2, 0.32, 0.04), vec3(4.8, 2.2, 0.48), clamp(filament, 0.0, 1.0));
    vec3 fireCol = mix(rgb * 1.25, fireRamp * (0.55 + 0.45 * normalize(rgb + 0.01)), 0.68);
    rgb = mix(fireCol, vec3(0.08, 0.07, 0.075), clamp(sootCap * 0.78, 0.0, 0.82));
  } else if (k < 4.5) {
    // Scalloped 3D impact crater with raised ejecta rim & radial rays (adapted from sculpt/03_crater.glsl)
    float ang = atan(q.y, q.x);
    float scallop = (shN(vec2(ang * 3.8 + vSeed, 1.7)) - 0.5) * 0.16;
    float rays = shN(vec2(ang * 7.5 + vSeed * 2.1, r * 1.6));
    float x = r / max(0.55, 0.72 + scallop);
    float pit = smoothstep(1.02, 0.34, x);
    float rim = exp(-pow((x - 1.0) / 0.18, 2.0));
    float ejecta = smoothstep(1.42, 0.92, x) * smoothstep(0.38, 0.85, rays) * 0.44;
    a = clamp(pit * 0.86 + rim * 0.62 + ejecta, 0.0, 0.94);
    float sunGrad = clamp(0.62 + (q.x * 0.62 + q.y * 0.62), 0.25, 1.50);
    vec3 bowlCol = vec3(0.025, 0.022, 0.020) * (0.75 + 0.45 * smoothstep(0.25, 0.88, x));
    vec3 rimCol = vec3(0.28, 0.22, 0.16) * sunGrad;
    rgb = mix(bowlCol, rimCol, clamp(rim * 0.92 + ejecta * 0.55, 0.0, 1.0));
  } else if (k < 5.5) {
    // Crisp twin tank tread track mark
    float edge = smoothstep(0.95, 0.65, abs(q.x)) * smoothstep(0.95, 0.55, abs(q.y));
    float tracks = smoothstep(0.26, 0.16, abs(abs(q.x) - 0.64));
    float bars = 0.6 + 0.4 * step(0.0, sin(q.y * 16.0));
    a = edge * tracks * bars * 0.72;
  } else {
    // Smooth grounded contact shadow
    a = smoothstep(1.0, 0.12, r) * 0.62;
  }
  a *= vCol.a;
  if (a < 0.004) discard;
  gl_FragColor = vec4(rgb, a);
}`,
  });
  const mesh = new THREE.Mesh(inst, mat);
  mesh.frustumCulled = false; mesh.renderOrder = additive ? 12 : 10;
  R.scene.add(mesh);
  return { mesh, cap, aPos, aSz, aCol, aKind, inst };
}

// GPU-Instanced Thin-Film Optical Energy Shield & Stealth Cloak Shimmer Domes
// Two-beam optical path interference adapted from gokayfem/glsl-studies (materials/lib/06_thinfilm.glsl, MIT)
function makeShieldBatch(cap = 64) {
  const geo = new THREE.SphereGeometry(1, 20, 14);
  const inst = new THREE.InstancedBufferGeometry();
  inst.index = geo.index;
  inst.attributes.position = geo.attributes.position;
  inst.attributes.normal = geo.attributes.normal;
  const aPos = new Float32Array(cap * 4); // x, y, z, radius
  const aOpt = new Float32Array(cap * 4); // mode(0=shield,1=stealth), intensity, phaseSeed, squashY
  inst.setAttribute('aPos', new THREE.InstancedBufferAttribute(aPos, 4));
  inst.setAttribute('aOpt', new THREE.InstancedBufferAttribute(aOpt, 4));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.FrontSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: SH.uTime },
    vertexShader: `
attribute vec4 aPos; attribute vec4 aOpt;
varying vec3 vNrmV; varying vec3 vViewPos; varying vec3 vLoc; varying vec4 vOpt;
void main() {
  vOpt = aOpt;
  vLoc = position;
  vec3 sc = vec3(aPos.w, aPos.w * aOpt.w, aPos.w);
  vec3 wp = aPos.xyz + position * sc;
  vec4 mv = viewMatrix * vec4(wp, 1.0);
  vViewPos = -mv.xyz;
  vNrmV = normalize(mat3(viewMatrix) * normalize(normal / vec3(1.0, aOpt.w, 1.0)));
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: `
precision highp float;
uniform float uTime;
varying vec3 vNrmV; varying vec3 vViewPos; varying vec3 vLoc; varying vec4 vOpt;
float tfH(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float tfN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(tfH(i), tfH(i + vec2(1.0, 0.0)), f.x), mix(tfH(i + vec2(0.0, 1.0)), tfH(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  vec3 N = normalize(vNrmV);
  vec3 V = normalize(vViewPos);
  float cosT = clamp(abs(dot(N, V)), 0.0, 1.0);
  float fres = pow(1.0 - cosT, 2.35);
  // Swirling optical film thickness (nm) advected along sphere latitude/longitude
  float phi = atan(vLoc.z, vLoc.x);
  vec2 sw = vec2(phi * 1.6 + uTime * 0.55 + vOpt.z, vLoc.y * 3.2 - uTime * 0.42);
  float swirl = tfN(sw) * 0.65 + tfN(sw * 2.1 - vec2(uTime * 0.3, -uTime * 0.25)) * 0.35;
  float thickNm = 340.0 + 420.0 * swirl + 180.0 * (1.0 - vLoc.y);
  // Two-beam Airy optical path difference: 2 * n * d * cos(theta_t) across RGB wavelengths (650/532/460nm)
  float cosTt = sqrt(max(0.05, 1.0 - (1.0 - cosT * cosT) / 1.77));
  float opd = 2.0 * 1.33 * thickNm * cosTt;
  vec3 airy = 0.5 + 0.5 * cos(6.283185 * opd / vec3(650.0, 532.0, 460.0));
  float isStealth = step(0.5, vOpt.x);
  // Subtle hex-grid energy shimmer for Scrin forcefields
  float hexBand = 0.78 + 0.22 * sin(vLoc.y * 22.0 - uTime * 3.8 + swirl * 3.0);
  vec3 shieldCol = mix(vec3(0.32, 0.85, 1.55), vec3(0.95, 0.52, 1.65), swirl) * (0.45 + 0.85 * airy) * hexBand;
  vec3 stealthCol = mix(vec3(0.28, 0.58, 0.92), vec3(0.85, 0.26, 0.45), airy.r * 0.55) * (0.55 + 0.65 * airy);
  vec3 col = mix(shieldCol, stealthCol, isStealth);
  float groundFade = smoothstep(-0.78, -0.15, vLoc.y);
  float alpha = mix(0.06 + 0.62 * fres, 0.02 + 0.36 * pow(1.0 - cosT, 3.0), isStealth) * vOpt.y * groundFade;
  if (alpha < 0.005) discard;
  gl_FragColor = vec4(col * (0.75 + 1.25 * fres), alpha);
}`,
  });
  const mesh = new THREE.Mesh(inst, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 13;
  R.scene.add(mesh);
  return { mesh, cap, aPos, aOpt, inst };
}

// GPU-Instanced Energy Beam Batch (1 draw call for all lasers, railguns, obelisks, plasma & harvester beams!)
function makeBeamBatch(cap = 256) {
  const geo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
  const inst = new THREE.InstancedBufferGeometry();
  inst.index = geo.index;
  inst.attributes.position = geo.attributes.position;
  const aStart = new Float32Array(cap * 4); // x0, y0, z0, rad
  const aEnd = new Float32Array(cap * 4);   // x1, y1, z1, 0
  const aCol = new Float32Array(cap * 4);   // r, g, b, alpha
  inst.setAttribute('aStart', new THREE.InstancedBufferAttribute(aStart, 4));
  inst.setAttribute('aEnd', new THREE.InstancedBufferAttribute(aEnd, 4));
  inst.setAttribute('aCol', new THREE.InstancedBufferAttribute(aCol, 4));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `
attribute vec4 aStart; attribute vec4 aEnd; attribute vec4 aCol;
varying vec4 vCol;
void main() {
  vCol = aCol;
  vec3 d = aEnd.xyz - aStart.xyz;
  float len = max(length(d), 0.001);
  vec3 ax = d / len;
  vec3 up = abs(ax.y) > 0.92 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
  vec3 t1 = normalize(cross(up, ax));
  vec3 t2 = cross(ax, t1);
  vec3 wp = mix(aStart.xyz, aEnd.xyz, position.y + 0.5) + (t1 * position.x + t2 * position.z) * aStart.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`,
    fragmentShader: `
precision highp float;
varying vec4 vCol;
void main() {
  gl_FragColor = vCol;
}`,
  });
  const mesh = new THREE.Mesh(inst, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 12;
  R.scene.add(mesh);
  return { mesh, cap, aStart, aEnd, aCol, inst };
}

function initFX() {
  FX.addMesh = makeSpriteBatch(1600, true);
  FX.alphaMesh = makeSpriteBatch(1500, false);
  FX.shieldMesh = makeShieldBatch(64);
  FX.beamMesh = makeBeamBatch(256);
  // Pre-seed ambient weather particles
  for (let i = 0; i < 120; i++) {
    FX.weather.push({
      x: rr(-28, 28), y: rr(0.3, 9), z: rr(-28, 28),
      vx: rr(0.35, 0.9), vy: rr(-0.25, 0.35), vz: rr(0.15, 0.45),
      sz: rr(0.08, 0.16), spore: i < 48, ph: rr(0, TAU),
    });
  }
}

function fxPush(arr, x, y, z, sx, sy, rot, r, g, b, a, kind, param1 = 0.08, dashed = 0, flat = 0) {
  arr.push(x, y, z, sx, sy, rot, 0, r, g, b, a, kind, param1, dashed, flat);
}
function fxShield(x, y, z, rad, mode = 0, intensity = 0.85, seed = 0, squashY = 0.78) {
  FX.shields.push(x, y, z, rad, mode, intensity, seed, squashY);
}
function fxRing(x, y, z, diam, r, g, b, a, thick = 0.09, dashed = 0) {
  fxPush(FX.add, x, y + 0.08, z, diam, diam, 0, r, g, b, a, 1, thick, dashed, 1);
}
function fxPart(x, y, z, vx, vy, vz, life, sz, r, g, b, o = {}) {
  if (FX.parts.length > 520) return;
  FX.parts.push({ x, y, z, vx, vy, vz, t: 0, life, sz, r, g, b, grav: o.grav === undefined ? 6 : o.grav, drag: o.drag || 0.3 });
}
function fxSmoke(x, y, z, vx, vy, vz, life, sz0, sz1, r, g, b, a = 0.5) {
  if (FX.smoke.length > 320) return;
  FX.smoke.push({ x, y, z, vx, vy, vz, t: 0, life, sz0, sz1, r, g, b, a });
}
function fxTimed(x, y, z, sz0, sz1, r, g, b, a, life, kind = 0, flat = 0, thick = 0.1) {
  FX.timed.push({ x, y, z, sz0, sz1, r, g, b, a, t: 0, life, kind, flat, thick });
}

// Zero-Allocation 3D Energy Beam (Obelisk of Light, Laser Turret, Sonic Emitter, Ion Cannon, Harvester beam)
function fxBeam(x0, y0, z0, x1, y1, z1, rad, colorHex, dur, coreWhite = true) {
  if (FX.beams.length >= 120) return;
  const r = ((colorHex >> 16) & 255) / 255;
  const g = ((colorHex >> 8) & 255) / 255;
  const b = (colorHex & 255) / 255;
  FX.beams.push({ x0, y0, z0, x1, y1, z1, rad, r, g, b, coreWhite, t: 0, dur });
}

function fxScar(x, z, diam, glow = null, life = 42) {
  if (FX.scars.length > 64) FX.scars.shift();
  const y = G.M ? G.M.heightAt(x, z) + 0.04 : 0.04;
  FX.scars.push({ x, y, z, diam, rot: rr(0, TAU), glow, t: 0, life });
}
function fxTrack(x, z, yaw, w = 1.0, l = 1.2) {
  if (FX.tracks.length > 220) FX.tracks.shift();
  const y = G.M ? G.M.heightAt(x, z) + 0.03 : 0.03;
  FX.tracks.push({ x, y, z, yaw, w, l, t: 0, life: 13 });
}
function addWreck(batch, x, y, z, yaw, scale = 1) {
  if (!batch) return;
  if (FX.wrecks.length > 26) FX.wrecks.shift();
  FX.wrecks.push({
    batch, x, y, z, yaw,
    pitch: rr(-0.18, 0.18), roll: rr(-0.24, 0.24),
    scale, t: 0, life: rr(16, 23), smkT: 0,
  });
}
function fxPopup(x, y, z, text, col = '#56ff88') {
  if (FX.popups.length > 24) FX.popups.shift();
  FX.popups.push({ x, y, z, text, col, t: 0, life: 1.55 });
}
function triggerShockwave(wx, wy, wz, str = 1.0, dur = 0.85, flash = 0.65) {
  const v = new THREE.Vector3(wx, wy, wz).project(R.cam);
  R.shock.x = clamp(v.x * 0.5 + 0.5, 0.05, 0.95);
  R.shock.y = clamp(v.y * 0.5 + 0.5, 0.05, 0.95);
  R.shock.t = 0; R.shock.dur = dur; R.shock.str = Math.max(R.shock.str, str);
  R.flash = Math.max(R.flash, flash);
}
function fxLightning(x, z, colHex = 0x58ffb0) {
  const gy = G.M ? G.M.heightAt(x, z) : 0;
  let px = x + rr(-3, 3), py = gy + 28, pz = z + rr(-3, 3);
  const segs = 6;
  for (let i = 1; i <= segs; i++) {
    const u = i / segs;
    const nx = lerp(px, x, u) + (i < segs ? rr(-1.4, 1.4) : 0);
    const ny = lerp(gy + 28, gy + 0.1, u);
    const nz = lerp(pz, z, u) + (i < segs ? rr(-1.4, 1.4) : 0);
    fxBeam(px, py, pz, nx, ny, nz, i === segs ? 0.16 : 0.12, colHex, 0.28, true);
    px = nx; py = ny; pz = nz;
  }
  lightFlash(x, gy + 3, z, colHex, 950, 0.35, 36);
  fxTimed(x, gy + 0.15, z, 0.5, 4.2, 0.4, 2.6, 1.4, 0.85, 0.35, 1, 1, 0.12);
  R.lightning = 1.0;
  FX.shake = Math.min(1.6, FX.shake + 0.32);
  sfx('thunder', x, z, 0.75);
}

function fxExplosion(x, y, z, sc = 1, nuke = false) {
  const col = nuke ? 0x60ff70 : 0xff8c30;
  lightFlash(x, y + 1.2 * sc, z, col, (nuke ? 2000 : 520) * sc, nuke ? 1.5 : 0.5, (nuke ? 48 : 20) * sc);
  FX.shake = Math.min(2.2, FX.shake + (nuke ? 1.8 : 0.35 * sc));
  if (sc >= 0.65) fxScar(x, z, sc * (nuke ? 5.2 : 2.5), nuke ? [0.4, 2.5, 0.65] : [2.1, 0.65, 0.15], nuke ? 60 : 38);
  if (nuke) triggerShockwave(x, y, z, 1.35, 1.15, 0.95);
  else if (sc >= 1.3) triggerShockwave(x, y, z, 0.55, 0.65, 0.28);
  // Boiling volumetric fireball core + outer shockwave ring
  fxTimed(x, y + 0.35 * sc, z, 0.7 * sc, 3.9 * sc, nuke ? 0.5 : 2.9, nuke ? 2.8 : 1.35, nuke ? 0.6 : 0.25, 0.96, 0.44 * sc, 3, 0);
  fxTimed(x + rr(-0.3, 0.3) * sc, y + 0.65 * sc, z + rr(-0.3, 0.3) * sc, 0.5 * sc, 3.1 * sc, nuke ? 0.6 : 2.6, nuke ? 2.5 : 0.9, nuke ? 0.5 : 0.18, 0.85, 0.56 * sc, 3, 0);
  fxTimed(x, y + 0.12, z, 0.4 * sc, 5.4 * sc, nuke ? 0.4 : 2.4, nuke ? 2.5 : 1.25, nuke ? 0.5 : 0.3, 0.88, 0.55 * sc, 1, 1, 0.14);
  const n = Math.min(36, Math.round(16 * sc));
  for (let i = 0; i < n; i++) {
    const a = rr(0, TAU), sp = rr(1.8, 7.0) * sc;
    fxPart(x, y + 0.3, z, Math.cos(a) * sp, rr(2.5, 9.0) * sc, Math.sin(a) * sp, rr(0.35, 1.0), rr(0.14, 0.34) * sc,
      nuke ? rr(0.4, 1.2) : rr(2.2, 3.4), nuke ? rr(1.8, 3.0) : rr(0.75, 1.55), nuke ? 0.4 : 0.15, { grav: 11 });
  }
  for (let i = 0; i < Math.round(7 * sc); i++) {
    fxSmoke(x + rr(-0.5, 0.5) * sc, y + 0.45, z + rr(-0.5, 0.5) * sc, rr(-0.6, 0.6), rr(1.3, 3.2) * sc, rr(-0.6, 0.6),
      rr(1.4, 2.8) * sc, 0.65 * sc, 2.6 * sc, 0.16, 0.15, 0.15, 0.70);
  }
}

function addDebris(batch, x, y, z, vx, vy, vz, scale = 1, tint = null) {
  if (FX.debris.length > 140) FX.debris.shift();
  FX.debris.push({
    batch, x, y, z, vx, vy, vz,
    rx: rr(0, TAU), ry: rr(0, TAU), rz: rr(0, TAU),
    vrx: rr(-7, 7), vry: rr(-7, 7), vrz: rr(-7, 7),
    scale, tint, t: 0, life: rr(2.2, 3.8),
  });
}

function clearFX() {
  FX.parts.length = 0; FX.smoke.length = 0; FX.timed.length = 0; FX.debris.length = 0;
  FX.scars.length = 0; FX.tracks.length = 0; FX.wrecks.length = 0; FX.popups.length = 0;
  FX.beams.length = 0;
  R.shock.str = 0; R.flash = 0; R.lightning = 0;
}

const _dm = new THREE.Matrix4(), _dq = new THREE.Quaternion(), _de = new THREE.Euler(), _dv = new THREE.Vector3(), _ds = new THREE.Vector3();
function updateFX(dt, t) {
  FX.add.length = 0; FX.alpha.length = 0; FX.shields.length = 0;
  FX.shake = Math.max(0, FX.shake - dt * 2.4);
  const sh = FX.shake * FX.shake * 0.35;
  FX.shakeX = (rnd() * 2 - 1) * sh; FX.shakeY = (rnd() * 2 - 1) * sh;

  // Decay post-processing shockwave, exposure flash & lightning
  if (R.shock.str > 0.001) {
    R.shock.t += dt;
    if (R.shock.t >= R.shock.dur) R.shock.str = 0;
  }
  R.flash = Math.max(0, R.flash - dt * 2.6);
  R.lightning = Math.max(0, R.lightning - dt * 4.5);

  // Persistent tank tread tracks
  for (let i = FX.tracks.length - 1; i >= 0; i--) {
    const tr = FX.tracks[i]; tr.t += dt;
    if (tr.t >= tr.life) { swapRemove(FX.tracks, i); continue; }
    const fade = smooth(tr.life, tr.life - 4, tr.t);
    fxPush(FX.alpha, tr.x, tr.y, tr.z, tr.w, tr.l, -tr.yaw, 0.06, 0.05, 0.04, 0.34 * fade, 5, 0, 0, 1);
  }
  // Persistent battlefield 3D-shaded scorch craters & cooling superweapon glass rings
  for (let i = FX.scars.length - 1; i >= 0; i--) {
    const s = FX.scars[i]; s.t += dt;
    if (s.t >= s.life) { swapRemove(FX.scars, i); continue; }
    const fade = smooth(s.life, s.life - 6, s.t);
    fxPush(FX.alpha, s.x, s.y, s.z, s.diam, s.diam, s.rot, 0.05, 0.04, 0.035, 0.85 * fade, 4, 0, 0, 1);
    if (s.glow && s.t < 9) {
      const gk = (1 - s.t / 9) * (0.7 + 0.3 * Math.sin(t * 5 + i));
      fxPush(FX.add, s.x, s.y + 0.02, s.z, s.diam * 0.72, s.diam * 0.72, s.rot, s.glow[0], s.glow[1], s.glow[2], 0.56 * gk, 1, 0.16, 0, 1);
    }
  }
  // Smoking charred 3D burning unit hulks
  for (let i = FX.wrecks.length - 1; i >= 0; i--) {
    const w = FX.wrecks[i]; w.t += dt; w.smkT -= dt;
    if (w.t >= w.life) { swapRemove(FX.wrecks, i); continue; }
    const sink = smooth(w.life - 3.0, w.life, w.t) * 0.75;
    _dq.setFromEuler(_de.set(w.pitch, w.yaw, w.roll, 'YXZ'));
    _dm.compose(_dv.set(w.x, w.y - sink, w.z), _dq, _ds.set(w.scale, w.scale, w.scale));
    w.batch.put(_dm, 0, [0.22, 0.20, 0.20]);
    if (w.smkT <= 0 && w.t < w.life - 3.5) {
      w.smkT = rr(0.28, 0.52);
      fxSmoke(w.x + rr(-0.25, 0.25), w.y + 0.35, w.z + rr(-0.25, 0.25), rr(-0.25, 0.25), rr(0.9, 1.6), rr(-0.25, 0.25), rr(1.3, 2.2), 0.38 * w.scale, 1.35 * w.scale, 0.12, 0.11, 0.11, 0.56);
      if (w.t < 9 && rnd() < 0.55) {
        fxPart(w.x + rr(-0.2, 0.2), w.y + 0.3, w.z + rr(-0.2, 0.2), rr(-0.4, 0.4), rr(1.2, 2.6), rr(-0.4, 0.4), rr(0.35, 0.65), 0.22 * w.scale, 2.8, 1.1, 0.2, { grav: -1.5, drag: 1.0 });
      }
    }
  }
  // Floating world popups (+$credits, veterancy promotions)
  for (let i = FX.popups.length - 1; i >= 0; i--) {
    const p = FX.popups[i]; p.t += dt; p.y += dt * 1.45;
    if (p.t >= p.life) swapRemove(FX.popups, i);
  }

  // Sparks & fire particles
  for (let i = FX.parts.length - 1; i >= 0; i--) {
    const p = FX.parts[i]; p.t += dt;
    if (p.t >= p.life) { swapRemove(FX.parts, i); continue; }
    p.vy -= p.grav * dt;
    const d = Math.exp(-p.drag * dt); p.vx *= d; p.vz *= d;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (G.M && p.y < G.M.heightAt(p.x, p.z) + 0.05) { p.y = G.M.heightAt(p.x, p.z) + 0.05; p.vy *= -0.35; p.vx *= 0.6; p.vz *= 0.6; }
    const k = 1 - p.t / p.life;
    fxPush(FX.add, p.x, p.y, p.z, p.sz * (0.4 + 0.6 * k), p.sz * (0.4 + 0.6 * k), 0, p.r, p.g, p.b, k, 0);
  }
  // Smoke plumes
  for (let i = FX.smoke.length - 1; i >= 0; i--) {
    const s = FX.smoke[i]; s.t += dt;
    if (s.t >= s.life) { swapRemove(FX.smoke, i); continue; }
    s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
    const u = s.t / s.life, sz = lerp(s.sz0, s.sz1, easeOut(u));
    fxPush(FX.alpha, s.x, s.y, s.z, sz, sz, u * 1.4 + i * 0.7, s.r, s.g, s.b, s.a * (1 - u) * smooth(0, 0.12, u), 2);
  }
  // Timed flashes / shockwaves
  for (let i = FX.timed.length - 1; i >= 0; i--) {
    const e = FX.timed[i]; e.t += dt;
    if (e.t >= e.life) { swapRemove(FX.timed, i); continue; }
    const u = e.t / e.life, sz = lerp(e.sz0, e.sz1, easeOut(u));
    fxPush(FX.add, e.x, e.y, e.z, sz, sz, i * 1.1, e.r, e.g, e.b, e.a * (1 - u), e.kind, e.thick, 0, e.flat);
  }
  // 3D Energy Beams (zero-allocation instanced tick)
  for (let i = FX.beams.length - 1; i >= 0; i--) {
    const b = FX.beams[i]; b.t += dt;
    if (b.t >= b.dur) swapRemove(FX.beams, i);
  }
  // Tumbling physics debris
  for (let i = FX.debris.length - 1; i >= 0; i--) {
    const d = FX.debris[i]; d.t += dt;
    if (d.t >= d.life) { swapRemove(FX.debris, i); continue; }
    d.vy -= 14 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
    d.rx += d.vrx * dt; d.ry += d.vry * dt; d.rz += d.vrz * dt;
    const gy = G.M ? G.M.heightAt(d.x, d.z) : 0;
    if (d.y < gy + 0.12) { d.y = gy + 0.12; d.vy *= -0.35; d.vx *= 0.65; d.vz *= 0.65; d.vrx *= 0.6; d.vry *= 0.6; d.vrz *= 0.6; }
    const sc = d.scale * smooth(d.life, d.life - 0.5, d.t);
    _dq.setFromEuler(_de.set(d.rx, d.ry, d.rz));
    _dm.compose(_dv.set(d.x, d.y, d.z), _dq, _ds.set(sc, sc, sc));
    d.batch.put(_dm, 0, d.tint);
  }
  // Ambient floating dust, glowing Tiberium spores, Blue Zone dusk rain & Red Zone Ion Storm lightning
  if (G.M && (G.phase === 'play' || G.phase === 'title')) {
    const zKey = G.M.zone.key;
    const dc = G.M.zone.dustCol, sc = G.M.zone.sporeCol;
    for (const w of FX.weather) {
      if (zKey === 'blue' && !w.spore) {
        // Dusk Metro diagonal rain streaks
        w.x += 0.9 * dt; w.y -= 9.5 * dt; w.z += 0.5 * dt;
        if (w.x > 28) w.x -= 56; if (w.z > 28) w.z -= 56;
        if (w.y < 0.1) w.y = 9.5;
        fxPush(FX.add, w.x, w.y, w.z, 0.04, 0.72, 0.18, 0.55, 0.78, 1.15, 0.28, 0);
        continue;
      }
      w.x += (w.vx + Math.sin(t + w.ph) * 0.25) * dt;
      w.y += (w.spore ? 0.34 : w.vy) * dt;
      w.z += (w.vz + Math.cos(t * 0.8 + w.ph) * 0.2) * dt;
      if (w.x > 28) w.x -= 56; if (w.z > 28) w.z -= 56;
      if (w.y > 9) w.y = 0.2; if (w.y < 0.2) w.y = 8.5;
      if (w.spore) {
        const pulse = 0.45 + 0.45 * Math.sin(t * 3 + w.ph);
        fxPush(FX.add, w.x, w.y, w.z, w.sz * 1.45, w.sz * 1.45, 0, sc[0], sc[1], sc[2], pulse * 0.68, 0);
      } else {
        fxPush(FX.alpha, w.x, w.y, w.z, w.sz, w.sz, 0, dc[0], dc[1], dc[2], 0.28, 0);
      }
    }
    if (zKey === 'red') {
      FX.stormT -= dt;
      if (FX.stormT <= 0) {
        FX.stormT = rr(6.5, 13.5);
        fxLightning(rr(-20, 20), rr(-20, 20), rnd() < 0.65 ? 0x56ff98 : 0x58dcff);
      }
    }
  }
}

function flushSpriteBatch(b, arr) {
  const n = Math.min(b.cap, (arr.length / 15) | 0);
  for (let i = 0; i < n; i++) {
    const o = i * 15;
    b.aPos[i * 3] = arr[o]; b.aPos[i * 3 + 1] = arr[o + 1]; b.aPos[i * 3 + 2] = arr[o + 2];
    b.aSz[i * 4] = arr[o + 3]; b.aSz[i * 4 + 1] = arr[o + 4]; b.aSz[i * 4 + 2] = arr[o + 5]; b.aSz[i * 4 + 3] = arr[o + 6];
    b.aCol[i * 4] = arr[o + 7]; b.aCol[i * 4 + 1] = arr[o + 8]; b.aCol[i * 4 + 2] = arr[o + 9]; b.aCol[i * 4 + 3] = arr[o + 10];
    b.aKind[i * 4] = arr[o + 11]; b.aKind[i * 4 + 1] = arr[o + 12]; b.aKind[i * 4 + 2] = arr[o + 13]; b.aKind[i * 4 + 3] = arr[o + 14];
  }
  b.inst.instanceCount = n;
  b.mesh.visible = n > 0;
  if (n > 0) {
    for (const k of ['aPos', 'aSz', 'aCol', 'aKind']) {
      const a = b.inst.attributes[k];
      a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true;
    }
  }
}
function flushShieldBatch(b, arr) {
  if (!b) return;
  const n = Math.min(b.cap, (arr.length / 8) | 0);
  for (let i = 0; i < n; i++) {
    const o = i * 8;
    b.aPos[i * 4] = arr[o]; b.aPos[i * 4 + 1] = arr[o + 1]; b.aPos[i * 4 + 2] = arr[o + 2]; b.aPos[i * 4 + 3] = arr[o + 3];
    b.aOpt[i * 4] = arr[o + 4]; b.aOpt[i * 4 + 1] = arr[o + 5]; b.aOpt[i * 4 + 2] = arr[o + 6]; b.aOpt[i * 4 + 3] = arr[o + 7];
  }
  b.inst.instanceCount = n;
  b.mesh.visible = n > 0;
  if (n > 0) {
    for (const k of ['aPos', 'aOpt']) {
      const a = b.inst.attributes[k];
      a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true;
    }
  }
}
function flushBeamBatch(b, beams) {
  if (!b) return;
  let n = 0;
  for (let i = 0; i < beams.length && n < b.cap; i++) {
    const e = beams[i];
    const k = clamp(1 - e.t / e.dur, 0, 1);
    const rOuter = e.rad * (0.5 + 0.6 * k);
    b.aStart[n * 4] = e.x0; b.aStart[n * 4 + 1] = e.y0; b.aStart[n * 4 + 2] = e.z0; b.aStart[n * 4 + 3] = rOuter;
    b.aEnd[n * 4]   = e.x1; b.aEnd[n * 4 + 1]   = e.y1; b.aEnd[n * 4 + 2]   = e.z1; b.aEnd[n * 4 + 3]   = 0;
    b.aCol[n * 4]   = e.r;  b.aCol[n * 4 + 1]   = e.g;  b.aCol[n * 4 + 2]   = e.b;  b.aCol[n * 4 + 3]   = k;
    n++;
    if (e.coreWhite && n < b.cap) {
      const rCore = e.rad * 0.42 * k;
      b.aStart[n * 4] = e.x0; b.aStart[n * 4 + 1] = e.y0; b.aStart[n * 4 + 2] = e.z0; b.aStart[n * 4 + 3] = rCore;
      b.aEnd[n * 4]   = e.x1; b.aEnd[n * 4 + 1]   = e.y1; b.aEnd[n * 4 + 2]   = e.z1; b.aEnd[n * 4 + 3]   = 0;
      b.aCol[n * 4]   = 1;    b.aCol[n * 4 + 1]   = 1;    b.aCol[n * 4 + 2]   = 1;    b.aCol[n * 4 + 3]   = k;
      n++;
    }
  }
  b.inst.instanceCount = n;
  b.mesh.visible = n > 0;
  if (n > 0) {
    for (const k of ['aStart', 'aEnd', 'aCol']) {
      const a = b.inst.attributes[k];
      a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true;
    }
  }
}
function endFX() {
  flushSpriteBatch(FX.addMesh, FX.add);
  flushSpriteBatch(FX.alphaMesh, FX.alpha);
  flushShieldBatch(FX.shieldMesh, FX.shields);
  flushBeamBatch(FX.beamMesh, FX.beams);
}
