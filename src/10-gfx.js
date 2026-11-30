const L_DIRT = 0, L_ROCK = 1, L_CONC = 2, L_ASPHALT = 3, L_STEEL = 4, L_HAZARD = 5, L_CRYSTAL = 6, L_PLAIN = 7;
const TEX_LAYERS = 8, TEX_N = 256;

function pnoise2(x, y, perX, perY, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const mx = k => ((k % perX) + perX) % perX, my = k => ((k % perY) + perY) % perY;
  const a = h2(mx(xi), my(yi), s), b = h2(mx(xi + 1), my(yi), s), c = h2(mx(xi), my(yi + 1), s), d = h2(mx(xi + 1), my(yi + 1), s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function makeDetailTextures() {
  const N = TEX_N, data = new Uint8Array(N * N * 4 * TEX_LAYERS);
  const put = (layer, x, y, r, g, b, h) => {
    const i = ((layer * N + y) * N + x) * 4;
    data[i] = clamp(r * 127.5, 0, 255);
    data[i + 1] = clamp(g * 127.5, 0, 255);
    data[i + 2] = clamp(b * 127.5, 0, 255);
    data[i + 3] = clamp(h * 255, 0, 255);
  };
  const S = N / 64;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / S, v = y / S;
    // 0: Fine wasteland sand & mineral grain (macro wind ripples & mudcracks rendered live in world-space GLSL!)
    {
      const n = pfbm(u / 8, v / 8, 8, 1, 4), n2 = pfbm(u / 16, v / 16, 4, 5, 3), n3 = pfbm(u / 4, v / 4, 16, 9, 2);
      const sp = h2(x, y, 3);
      const micro = (pnoise2(u * 0.85, v * 0.85, 48, 48, 13) - 0.5) * 0.08;
      let m = 0.86 + 0.20 * n + (n2 - 0.5) * 0.16 + (n3 - 0.5) * 0.09 + micro;
      let h = 0.42 + 0.34 * n + (n3 - 0.5) * 0.18 + micro;
      if (sp > 0.988) { m += 0.14; h += 0.28; } else if (sp < 0.016) { m -= 0.10; h -= 0.14; }
      put(L_DIRT, x, y, m * 1.03, m, m * 0.95, h);
    }
    // 1: Natural granite / basalt rock grain (geological bedding strata rendered live in world-space GLSL!)
    {
      const n = pfbm(u / 8, v / 8, 8, 21, 4), n2 = pfbm(u / 16, v / 16, 4, 23, 3);
      const micro = (pnoise2(u * 0.85, v * 0.85, 48, 48, 29) - 0.5) * 0.14;
      const m = 0.80 + 0.30 * n + (n2 - 0.5) * 0.16 + micro;
      const h = 0.34 + 0.52 * n + micro * 0.6;
      put(L_ROCK, x, y, m, m, m * 1.03, h);
    }
    // 2: Weathered poured military concrete slabs with subtle expansion joints & worn aggregate
    {
      const ps = 64, bx = Math.floor(x / ps), by = Math.floor(y / ps), lx = x % ps, ly = y % ps;
      const id = h2(bx, by, 31), n = pfbm(u / 8, v / 8, 8, 33, 3) - 0.5, grain = (h2(x, y, 37) - 0.5) * 0.09;
      let m = 0.88 + 0.10 * id + n * 0.22 + grain, h = 0.58 + n * 0.20 + grain;
      if (lx === 0 || ly === 0) { m *= 0.72; h = 0.30; }
      else if (lx === 1 || ly === 1) { m *= 0.86; h = 0.44; }
      else if (lx === 2 || ly === 2) { m *= 1.05; h = 0.66; }
      put(L_CONC, x, y, m * 1.01, m, m * 0.98, h);
    }
    // 3: Realistic weathered military asphalt tarmac with fine stone aggregate & tire wear
    {
      const n = pfbm(u / 4, v / 4, 16, 41, 3), n2 = pfbm(u / 16, v / 16, 4, 43, 3);
      const sp = h2(x, y, 45);
      const grit = (h2(x >> 1, y >> 1, 47) - 0.5) * 0.14;
      let m = 0.72 + 0.22 * n + (n2 - 0.5) * 0.14 + grit + (sp - 0.5) * 0.12;
      let h = 0.42 + 0.26 * n + grit + (sp - 0.5) * 0.18;
      put(L_ASPHALT, x, y, m, m, m * 1.04, h);
    }
    // 4: Brushed riveted military armor steel (crisp panel bevels, bolts, directional metallic brush & edge wear!)
    {
      const ps = 64, lx = x % ps, ly = y % ps;
      const st = pnoise2(u / 3, v * 1.8, 21, 115, 61) - 0.5, wear = pfbm(u / 16, v / 16, 4, 63, 3);
      const subSeam = (lx === 32 && ly > 8 && ly < 56) || (ly === 32 && lx > 8 && lx < 56);
      let m = 0.94 + st * 0.22, r = m, g = m, b = m * 1.05, h = 0.56 + st * 0.16;
      if (lx <= 1 || ly <= 1) { r *= 0.36; g *= 0.36; b *= 0.42; h = 0.10; }
      else if (lx === 2 || ly === 2 || lx === 3 || ly === 3) { r *= 1.24; g *= 1.24; b *= 1.28; h = 0.84; }
      else if (lx >= ps - 2 || ly >= ps - 2) { r *= 0.72; g *= 0.72; b *= 0.78; h = 0.30; }
      else if (subSeam) { r *= 0.64; g *= 0.64; b *= 0.70; h = 0.26; }
      if (wear > 0.60) { const k = smooth(0.60, 0.78, wear); r = lerp(r, m * 1.12, k); g = lerp(g, m * 0.90, k); b = lerp(b, m * 0.74, k); }
      const rivet = ((lx >= 7 && lx <= 9) || (lx >= ps - 10 && lx <= ps - 8)) && ((ly >= 7 && ly <= 9) || (ly >= ps - 10 && ly <= ps - 8));
      if (rivet) { r *= 1.35; g *= 1.35; b *= 1.40; h = 0.98; }
      put(L_STEEL, x, y, r, g, b, h);
    }
    // 5: Crisp weathered industrial hazard chevrons with worn metallic paint chips
    {
      const stripe = (((x + y) >> 5) & 1), n = pnoise2(u / 2, v / 2, 32, 32, 71) - 0.5;
      const chip = pfbm(u / 8, v / 8, 8, 73, 2) > 0.74 ? 1 : 0;
      const r = chip ? 0.68 : (stripe ? (1.22 + n * 0.10) : (0.24 + n * 0.05));
      const g = chip ? 0.70 : (stripe ? (0.95 + n * 0.08) : (0.24 + n * 0.05));
      const b = chip ? 0.74 : (stripe ? (0.14 + n * 0.05) : (0.28 + n * 0.05));
      put(L_HAZARD, x, y, r, g, b, 0.52 + stripe * 0.12 + n * 0.08 - chip * 0.14);
    }
    // 6: Luminous multi-faceted Tiberium crystal striations & internal refraction veins
    {
      const f1 = Math.abs(Math.sin((u * 0.42 + v * 0.18) * 0.95)), f2 = pnoise2(u / 4, v / 8, 16, 8, 81);
      const f3 = Math.abs(Math.cos((u * 0.25 - v * 0.35) * 1.1));
      const m = 0.76 + 0.58 * f1 * f2 + 0.20 * f3;
      put(L_CRYSTAL, x, y, m * 0.96, m * 1.15, m * 1.0, 0.20 + 0.78 * f1);
    }
    // 7: Smooth subtle matte surface
    {
      const n = pnoise2(u / 2, v / 2, 32, 32, 91) - 0.5;
      put(L_PLAIN, x, y, 1 + n * 0.06, 1 + n * 0.06, 1 + n * 0.06, 0.5 + n * 0.08);
    }
  }
  const mk = (linear) => {
    const t = new THREE.DataArrayTexture(data, N, N, TEX_LAYERS);
    t.format = THREE.RGBAFormat;
    t.type = THREE.UnsignedByteType;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = linear ? THREE.LinearFilter : THREE.NearestFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.anisotropy = 4;
    t.generateMipmaps = true;
    t.colorSpace = THREE.NoColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return { albedo: mk(true), height: mk(true) };
}

// Procedural HDR Sky & Studio Environment Map for Realistic Metallic Tank Reflections!
let _pmrem = null, _envRT = null;
function buildZoneEnv(zone) {
  if (!R.renderer) return;
  if (!_pmrem) { _pmrem = new THREE.PMREMGenerator(R.renderer); _pmrem.compileEquirectangularShader(); }
  if (_envRT) { _envRT.dispose(); _envRT = null; }
  const W = 256, H = 128, d = new Uint8Array(W * H * 4);
  const top = new THREE.Color(zone.hemi[0]);
  const bot = new THREE.Color(zone.hemi[1]);
  const sun = new THREE.Color(zone.moon[0]);
  const hor = top.clone().lerp(sun, 0.48);
  const sunDir = new THREE.Vector3(zone.moonPos[0], zone.moonPos[1], zone.moonPos[2]).normalize();
  const dir = new THREE.Vector3();
  for (let y = 0; y < H; y++) {
    const theta = (y + 0.5) / H * PI;
    const st = Math.sin(theta), ct = Math.cos(theta);
    for (let x = 0; x < W; x++) {
      const phi = (x + 0.5) / W * TAU;
      dir.set(st * Math.cos(phi), ct, st * Math.sin(phi));
      let r, g, b;
      if (ct >= 0) {
        const k = Math.pow(ct, 0.58);
        const hGlow = Math.exp(-ct * 6.5) * 0.42;
        r = lerp(hor.r, top.r, k) * 1.12 + sun.r * hGlow;
        g = lerp(hor.g, top.g, k) * 1.12 + sun.g * hGlow;
        b = lerp(hor.b, top.b, k) * 1.12 + sun.b * hGlow;
      } else {
        const k = Math.pow(-ct, 0.48);
        r = lerp(hor.r * 0.62, bot.r * 0.72, k);
        g = lerp(hor.g * 0.62, bot.g * 0.72, k);
        b = lerp(hor.b * 0.62, bot.b * 0.72, k);
      }
      const sd = Math.max(0, dir.dot(sunDir));
      const spec = Math.pow(sd, 36) * 2.4 + Math.pow(sd, 6) * 0.42;
      r += sun.r * spec; g += sun.g * spec; b += sun.b * spec;
      const o = (y * W + x) * 4;
      d[o] = clamp(r * 255, 0, 255);
      d[o + 1] = clamp(g * 255, 0, 255);
      d[o + 2] = clamp(b * 255, 0, 255);
      d[o + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(d, W, H, THREE.RGBAFormat);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  _envRT = _pmrem.fromEquirectangular(tex);
  tex.dispose();
  R.scene.environment = _envRT.texture;
}

THREE.ShaderChunk.lights_pars_begin = THREE.ShaderChunk.lights_pars_begin.replace(
  'max( pow( lightDistance, decayExponent ), 0.01 )',
  '( pow( lightDistance, decayExponent ) + 1.8 )'
);
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin
  .split('RE_Direct( directLight,')
  .join('if ( directLight.visible ) RE_Direct( directLight,');

const SH = {
  uTime: { value: 0 }, uTexA: { value: null }, uTexH: { value: null }, uBump: { value: 0.115 },
  uSky: { value: new THREE.Color(0.06, 0.08, 0.12) }, uWind: { value: 1 }, uZone: { value: 0 },
  uCover: { value: new THREE.Vector4(0, 0.55, 0.3, 0.5) },
  uCoverCol: { value: new THREE.Vector3(0.4, 0.35, 0.25) },
  uCoverP: { value: new THREE.Vector4(0.82, 0.5, 0.2, 0.0) },
  uWat: { value: new THREE.Vector4(0, 1, 1, 0) },
  uWatA: { value: new THREE.Vector3(0.01, 0.025, 0.03) },
  uWatB: { value: new THREE.Vector3(0.18, 0.45, 0.28) },
};

// Analytical GLSL kernels below (dune ripples, mudcracks, rock strata, crystal internal glow, underwater caustics)
// adapted from gokayfem/glsl-studies (MIT License).
function litMaterial(kind, params = {}) {
  const mat = new THREE.MeshStandardMaterial(Object.assign({
    vertexColors: kind !== 'water', roughness: 0.68, metalness: 0.18, envMapIntensity: kind === 'inst' ? 1.55 : 1.35,
  }, params));
  const inst = kind === 'inst', water = kind === 'water', world = !inst && !water;
  mat.customProgramCacheKey = () => 'tw-hd3-' + kind;
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = SH.uTime; sh.uniforms.uTexA = SH.uTexA; sh.uniforms.uTexH = SH.uTexH;
    sh.uniforms.uBump = SH.uBump; sh.uniforms.uSky = SH.uSky; sh.uniforms.uWind = SH.uWind; sh.uniforms.uZone = SH.uZone;
    sh.uniforms.uCover = SH.uCover; sh.uniforms.uCoverCol = SH.uCoverCol; sh.uniforms.uCoverP = SH.uCoverP;
    sh.uniforms.uWat = SH.uWat; sh.uniforms.uWatA = SH.uWatA; sh.uniforms.uWatB = SH.uWatB;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 aSurf; varying vec4 vSurf; varying vec2 vTuv; varying vec3 vWpos; uniform float uTime; uniform float uWind;
${inst ? 'attribute float aFlash; varying float vFlash;' : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
${inst ? 'vWpos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;' : 'vWpos = (modelMatrix * vec4(transformed, 1.0)).xyz;'}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vSurf = aSurf; vTuv = uv;
${inst ? 'vFlash = aFlash;' : ''}
${world ? `if (aSurf.z > 0.0) {
  float ph = uTime * 1.5 + position.x * 0.8 + position.z * 0.7;
  transformed.x += sin(ph) * 0.05 * aSurf.z * uWind;
  transformed.z += cos(ph * 0.8) * 0.04 * aSurf.z * uWind;
}` : ''}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
precision highp sampler2DArray;
uniform sampler2DArray uTexA; uniform sampler2DArray uTexH; uniform float uBump; uniform float uTime; uniform vec3 uSky; uniform float uZone;
uniform vec4 uCover; uniform vec3 uCoverCol; uniform vec4 uCoverP; uniform vec4 uWat; uniform vec3 uWatA; uniform vec3 uWatB;
varying vec4 vSurf; varying vec2 vTuv; varying vec3 vWpos;
${inst ? 'varying float vFlash;' : ''}
vec3 twBump(vec3 P, vec3 N, float dBx, float dBy, float sc) {
  vec3 dPdx = dFdx(P), dPdy = dFdy(P);
  vec3 R1 = cross(dPdy, N), R2 = cross(N, dPdx);
  float det = dot(dPdx, R1);
  vec3 grad = sign(det) * (dBx * R1 + dBy * R2);
  return normalize(abs(det) * N - sc * grad);
}
float twH(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 twH2(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
float twN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(twH(i), twH(i + vec2(1.0, 0.0)), f.x), mix(twH(i + vec2(0.0, 1.0)), twH(i + vec2(1.0, 1.0)), f.x), f.y); }
float twFbm(vec2 p){
  const mat2 R = mat2(0.8, 0.6, -0.6, 0.8);
  return 0.54 * twN(p) + 0.27 * twN(R * p * 2.03 + 17.0) + 0.13 * twN(p * 4.19 - 8.0) + 0.06 * twN(R * p * 8.37);
}
// Voronoi edge distance (adapted from sculpt/lib/04_mudcrack.glsl)
float twVorEdge(vec2 p) {
  vec2 n = floor(p), f = fract(p);
  float d1 = 8.0, d2 = 8.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(float(i), float(j));
    vec2 o = twH2(n + g);
    vec2 r = g + (0.15 + 0.70 * o) - f;
    float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
  }
  return sqrt(d2) - sqrt(d1);
}
// Animated underwater sunlight caustics (adapted from volumes/lib/09_underwater_shimmer.glsl)
float twCaustic(vec2 p, float t) {
  vec2 q = p * 1.12;
  vec2 w1 = q * 0.85 + vec2(t * 0.14, -t * 0.11);
  vec2 w2 = q * 1.32 + vec2(-t * 0.12, t * 0.16) + 4.7;
  float c1 = 1.0 - smoothstep(0.0, 0.18, twVorEdge(w1 + 0.30 * vec2(sin(q.y * 1.2 + t), cos(q.x * 1.1 - t))));
  float c2 = 1.0 - smoothstep(0.0, 0.20, twVorEdge(w2 - 0.26 * vec2(cos(q.x * 1.4 + t * 0.8), sin(q.y * 1.3 + t))));
  return clamp(c1 * 0.45 + c2 * 0.38 + c1 * c2 * 0.55, 0.0, 1.0);
}
float twCloud(vec2 xz, float t) {
  vec2 p = xz * 0.036 + vec2(t * 0.016, t * 0.009);
  float c = twN(p) * 0.62 + twN(p * 2.15 - vec2(t * 0.01, -t * 0.006)) * 0.38;
  return mix(0.76, 1.09, smoothstep(0.32, 0.72, c));
}
float twRipple(vec2 p, float t) {
  return twN(vec2(p.x * 2.4 + t * 0.18, p.y * 1.6 - t * 0.55))
       + twN(vec2(p.x * 5.6 - t * 0.28 + 3.1, p.y * 3.4 - t * 0.85)) * 0.55
       + twN(vec2(p.x * 11.0 + 7.2, p.y * 9.5 + t * 1.1)) * 0.25;
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float twL = floor(vSurf.x + 0.5);
float twProcH = 0.0;
${water ? `vec4 twT = vec4(0.5);
float wn1 = twN(vTuv * vec2(1.8, 1.2) + uTime * 0.08), wn2 = twN(vTuv * vec2(4.6, 3.2) - uTime * 0.14);
float wPulse = smoothstep(0.46, 0.84, wn1 * 0.58 + wn2 * 0.42);
float wCaust = twCaustic(vWpos.xz, uTime * max(0.5, uWat.y));
diffuseColor.rgb = mix(uWatA, uWatB, clamp(wPulse * max(0.34, uWat.w) + wCaust * 0.18, 0.0, 0.92));` :
`vec4 twT = texture(uTexA, vec3(vTuv, twL));
diffuseColor.rgb *= twT.rgb * 2.0;
${world ? `{
  // World-space procedural terrain, cliff geology & grounded building weathering (adapted from dune_sea, mudcrack & strata!)
  if (twL < 0.5) {
    vec2 wp = vWpos.xz;
    float macro = twFbm(wp * 0.075 + 3.1);
    float microN = twFbm(wp * 0.34 + 11.4);
    float grit = twN(wp * 2.4) * 0.65 + twN(wp * 6.0 + 4.1) * 0.35;
    float isDesert = (uZone < 0.5 || uZone > 3.5) ? 1.0 : (uZone > 1.5 && uZone < 2.5 ? 0.25 : 0.20);
    // Two-scale asymmetric aeolian desert dunes + silky wind ripples (terrain/02_dune_sea.glsl)
    float megaPhase = 0.58 * (wp.y + 0.42 * wp.x) + 1.8 * twFbm(wp * 0.068);
    float sMega = fract(megaPhase * 0.159155);
    float megaH = mix(pow(clamp(sMega / 0.72, 0.0, 1.0), 1.3), pow(clamp((1.0 - sMega) / 0.28, 0.0, 1.0), 1.6), smoothstep(0.66, 0.78, sMega));
    float rPhase = 2.2 * (wp.y + 0.38 * wp.x) + 1.2 * sin(wp.x * 0.34 + wp.y * 0.18) + 2.2 * twN(wp * 0.36);
    float sRip = fract(rPhase * 0.159155);
    float stoss = pow(clamp(sRip / 0.74, 0.0, 1.0), 1.35);
    float lee = clamp((1.0 - sRip) / 0.26, 0.0, 1.0);
    float ripH = mix(stoss, lee * lee * (1.8 - 0.8 * lee), smoothstep(0.68, 0.80, sRip));
    float ripMask = isDesert * smoothstep(-0.35, 0.05, vWpos.y);
    // Warm ochre troughs -> sunlit golden-sand dune crests
    vec3 warmTone = mix(vec3(0.76, 0.62, 0.48), vec3(1.18, 1.09, 0.94), clamp(megaH * 0.68 + ripH * 0.38, 0.0, 1.0));
    diffuseColor.rgb *= mix(vec3(1.0), warmTone, ripMask * 0.78);
    diffuseColor.rgb *= (0.82 + 0.32 * macro) * (0.94 + 0.12 * grit);
    twProcH += (megaH * 0.85 + ripH * 0.34 + (grit - 0.5) * 0.12) * (0.30 + 0.70 * ripMask);
    // Organic domain-warped mudcracks & scorched fissures (sculpt/04_mudcrack.glsl)
    float mudZone = (uZone > 1.5 && uZone < 2.5) ? 0.72 : (uZone > 2.5 && uZone < 3.5 ? 0.34 : 0.10);
    float basin = smoothstep(-0.06, -0.55, vWpos.y);
    float mudMask = clamp(mudZone * smoothstep(0.34, 0.70, 1.0 - macro) * smoothstep(0.26, 0.66, microN) + basin * 0.52, 0.0, 0.82);
    if (mudMask > 0.03) {
      vec2 warp = vec2(twFbm(wp * 0.34 + 2.3) - 0.5, twFbm(wp * 0.34 + 9.7) - 0.5);
      vec2 mp = wp * 0.42 + warp * 1.35;
      float ve1 = twVorEdge(mp);
      float ve2 = twVorEdge(mp * 2.15 + warp * 0.85 + 5.1);
      float fissure = clamp((1.0 - smoothstep(0.008, 0.052, ve1)) + (1.0 - smoothstep(0.006, 0.038, ve2)) * 0.45, 0.0, 1.0);
      float curlRim = smoothstep(0.035, 0.11, ve1) * (1.0 - smoothstep(0.11, 0.24, ve1));
      diffuseColor.rgb *= 1.0 - fissure * 0.38 * mudMask + curlRim * 0.08 * mudMask;
      twProcH += (-fissure * 0.55 + curlRim * 0.14) * mudMask;
    }
  } else if (twL > 0.5 && twL < 1.5) {
    // Bold sedimentary rock strata & canyon bedding (sculpt/09_strata.glsl + terrain/03_bedded_canyon.glsl)
    float warp = twFbm(vWpos.xz * 0.22 + 5.7) * 1.55;
    float sCoord = vWpos.y * 4.6 + warp;
    float band1 = sin(sCoord) * 0.5 + 0.5;
    float band2 = sin(sCoord * 2.7 + 1.3) * 0.5 + 0.5;
    float ledge = smoothstep(0.28, 0.72, fract(sCoord * 0.3183));
    vec3 rockTint = mix(vec3(0.64, 0.58, 0.55), vec3(1.26, 1.15, 0.98), band1 * 0.68 + band2 * 0.32);
    diffuseColor.rgb *= rockTint;
    twProcH += (ledge * 0.75 + band2 * 0.28);
  } else if (twL > 1.5 && twL < 3.5) {
    // Windblown desert dust & tire grime softly blending roads & base pads into terrain!
    float dustW = twFbm(vWpos.xz * 0.28 + 4.2);
    float roadGrit = twN(vWpos.xz * 3.2);
    diffuseColor.rgb = mix(diffuseColor.rgb, uCoverCol * 1.18, dustW * 0.36);
    diffuseColor.rgb *= 0.88 + 0.18 * roadGrit;
    twProcH += (roadGrit - 0.5) * 0.12;
  } else if (twL > 3.5 && twL < 5.5) {
    // Ground-contact weathering & subtle battle grime skirt on armored buildings!
    float baseGrime = smoothstep(0.0, 0.85, max(0.0, vWpos.y));
    float bWear = twFbm(vWpos.xz * 0.75 + vWpos.y * 0.9);
    diffuseColor.rgb *= mix(0.66, 1.05, baseGrime) * (0.90 + 0.18 * bWear);
  }
}` : ''}`}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
${water ? 'metalnessFactor = 0.55;' : `
float twMet = 0.05;
if (twL > 3.5 && twL < 4.5) twMet = 0.84;
else if (twL > 4.5 && twL < 5.5) twMet = 0.42;
else if (twL > 5.5 && twL < 6.5) twMet = 0.32;
metalnessFactor = twMet;`}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
${water ? 'roughnessFactor = mix(0.05, 0.24, wPulse);' : `
float twR = vSurf.y * (1.08 - 0.36 * twT.a);
if (twL > 3.5 && twL < 4.5) twR *= 0.44;
else if (twL > 5.5 && twL < 6.5) twR = 0.06;
roughnessFactor = clamp(twR, 0.05, 0.98);`}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
${water ? `{
  float h0 = twRipple(vTuv, uTime * uWat.y);
  normal = twBump(-vViewPosition, normal, dFdx(h0), dFdy(h0), 0.14 * uWat.z);
}` : `float twH0 = texture(uTexH, vec3(vTuv, twL)).a;
{
  vec2 cdx = dFdx(vTuv), cdy = dFdy(vTuv);
  float hx = texture(uTexH, vec3(vTuv + cdx, twL)).a - twH0;
  float hy = texture(uTexH, vec3(vTuv + cdy, twL)).a - twH0;
  normal = twBump(-vViewPosition, normal, hx, hy, uBump * 1.15);
}
${world ? `if (abs(twProcH) > 0.0001) {
  normal = twBump(-vViewPosition, normal, dFdx(twProcH), dFdy(twProcH), 0.36);
}
// Apply atmospheric dust cover ONLY on rock ledges/props (never flatten L_DIRT dune ripples!)
if (uCover.x > 0.001 && twL > 0.5 && twL < 2.5) {
  vec3 wn = inverseTransformDirection(normal, viewMatrix);
  float n1 = twN(vWpos.xz * 0.55 + 17.0), n2 = twN(vWpos.xz * 2.8 + vWpos.y * 1.1), nn = n1 * 0.6 + n2 * 0.4;
  float cv = smoothstep(uCover.y, uCover.y + 0.22, wn.y + (nn - 0.5) * uCover.z);
  cv *= uCover.x * (1.0 - clamp(vSurf.w * 30.0, 0.0, 1.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, uCoverCol * (0.88 + 0.24 * n1), cv);
  roughnessFactor = mix(roughnessFactor, uCoverP.x, cv);
  normal = normalize(mix(normal, nonPerturbedNormal, cv * uCoverP.y * 0.5));
}` : ''}`}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if (twL > 5.5 && twL < 6.5) {
  // Jewel-like refractive internally-glowing Tiberium crystals (sharp facets, zero bloom washout!)
  vec3 vC = normalize(vViewPosition);
  float ndv = clamp(abs(dot(vC, normal)), 0.0, 1.0);
  vec3 refr = refract(-vC, normal, 0.66);
  vec2 innerUv = vTuv * 2.6 + refr.xy * 0.55 + vec2(0.0, uTime * 0.09);
  float coreVein = smoothstep(0.34, 0.86, twFbm(innerUv * 2.8 + vWpos.xz * 0.45));
  float deepCore = pow(ndv, 1.65) * (0.45 + 1.25 * coreVein);
  float rimSpark = pow(1.0 - ndv, 2.8);
  float pulse = 0.86 + 0.18 * sin(uTime * 2.6 + vWpos.x * 0.9 + vWpos.z * 0.7);
  vec3 opalEdge = diffuseColor.rgb.g > diffuseColor.rgb.b ? vec3(0.28, 1.45, 0.72) : vec3(0.48, 0.88, 1.65);
  diffuseColor.rgb *= 0.58;
  vec3 crystalRad = (diffuseColor.rgb * (0.72 + 1.85 * deepCore) + opalEdge * rimSpark * 1.45) * max(0.35, vSurf.w) * 2.25 * pulse;
  totalEmissiveRadiance += crystalRad;
} else {
  totalEmissiveRadiance += diffuseColor.rgb * vSurf.w * 4.6;
}
${water ? 'totalEmissiveRadiance += uWatB * (wPulse * uWat.x * 0.62 + wCaust * min(0.55, max(0.18, uWat.x)) * 0.28);' : ''}
${inst ? 'totalEmissiveRadiance += vec3(1.0, 0.85, 0.65) * vFlash * 0.90;' : ''}`)
      .replace('#include <opaque_fragment>', `${water ? `{
  vec3 vDirW = normalize(vViewPosition);
  float fres = pow(1.0 - clamp(abs(dot(vDirW, normal)), 0.0, 1.0), 3.0);
  float glint = pow(clamp(dot(reflect(-vDirW, normal), normalize(vec3(0.45, 0.72, 0.52))), 0.0, 1.0), 56.0);
  outgoingLight += uSky * (0.50 + 4.6 * fres) + vec3(1.15, 1.05, 0.92) * glint * 1.35 + uWatB * wCaust * (1.0 - fres) * 0.26;
}` : `{
  if (twL > 5.5 && twL < 6.5) {
    vec3 vCr = normalize(vViewPosition);
    float spCr = pow(clamp(dot(reflect(-vCr, normal), normalize(vec3(0.58, 0.52, -0.52))), 0.0, 1.0), 54.0);
    outgoingLight += vec3(1.35, 1.45, 1.38) * spCr * 1.45;
  }
  float clSh = twCloud(vWpos.xz, uTime);
  outgoingLight = mix(outgoingLight * clSh, outgoingLight, clamp(vSurf.w * 8.0, 0.0, 1.0));
}`}
${inst ? `{ float twRim = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 2.5); outgoingLight += (uSky * 2.8 + vec3(0.16, 0.19, 0.22)) * twRim * 0.48; }` : ''}
#include <opaque_fragment>`);
  };
  return mat;
}

const MAT = {};
function initMaterials() {
  const dt = makeDetailTextures();
  SH.uTexA.value = dt.albedo; SH.uTexH.value = dt.height;
  MAT.world = litMaterial('world');
  MAT.inst = litMaterial('inst');
  MAT.water = litMaterial('water', { transparent: true, opacity: 0.92 });
}

const ZERO3 = [0, 0, 0], WHITE = [1, 1, 1];
const GEO_CACHE = {};
function baseGeo(key, make) {
  let e = GEO_CACHE[key];
  if (!e) { let g = make(); if (g.index) g = g.toNonIndexed(); e = GEO_CACHE[key] = { pos: g.attributes.position.array, nrm: g.attributes.normal.array }; }
  return e;
}
const gBox = () => baseGeo('box', () => new THREE.BoxGeometry(1, 1, 1));
const gBevel = (ch = 0.14) => baseGeo('bev' + ch, () => {
  const s = new THREE.Shape(), h = 0.5, c = ch;
  s.moveTo(-h + c, -h); s.lineTo(h - c, -h); s.lineTo(h, -h + c); s.lineTo(h, h - c);
  s.lineTo(h - c, h); s.lineTo(-h + c, h); s.lineTo(-h, h - c); s.lineTo(-h, -h + c); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 1 - c * 2, bevelEnabled: true, bevelThickness: c, bevelSize: c * 0.72, bevelSegments: 1 });
  g.center();
  const bb = new THREE.Box3().setFromBufferAttribute(g.attributes.position);
  const sz = new THREE.Vector3(); bb.getSize(sz);
  g.scale(1 / (sz.x || 1), 1 / (sz.y || 1), 1 / (sz.z || 1));
  return g;
});
const gWedge = () => baseGeo('wedge', () => {
  const s = new THREE.Shape();
  s.moveTo(-0.5, -0.5); s.lineTo(0.5, -0.5); s.lineTo(-0.5, 0.5); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false });
  g.center();
  g.rotateY(-HPI); // Slopes downward toward +Z (front of vehicle/bunker!)
  return g;
});
const gTorus = (tube = 0.16, seg = 14) => baseGeo('tor' + tube + '_' + seg, () => {
  const g = new THREE.TorusGeometry(0.5, tube, 7, seg);
  g.rotateX(HPI);
  return g;
});
const gCyl = (n = 8, rt = 1, open = false) => baseGeo('cyl' + n + '_' + rt + (open ? 'o' : ''), () => new THREE.CylinderGeometry(rt, 1, 1, n, 1, open));
const gIco = (d = 1) => baseGeo('ico' + d, () => new THREE.IcosahedronGeometry(1, d));
const gSph = (w = 8, h = 6) => baseGeo('sph' + w + '_' + h, () => new THREE.SphereGeometry(1, w, h));
const gDome = (w = 8, h = 4) => baseGeo('dome' + w + '_' + h, () => new THREE.SphereGeometry(1, w, h, 0, TAU, 0, HPI));
const gOct = () => baseGeo('oct', () => new THREE.OctahedronGeometry(1, 0));

const _sv = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], _sn = new THREE.Vector3(), _snv = new THREE.Vector3();
const _sq = new THREE.Quaternion(), _se = new THREE.Euler(), _sa = new THREE.Vector3(), _sb = new THREE.Vector3(), _sp = new THREE.Vector3(), _su = new THREE.Vector3(0, 1, 0);
let soupRng = makeRng(777);

class Soup {
  constructor() { this.P = []; this.N = []; this.K = []; this.U = []; this.S = []; }
  get verts() { return this.P.length / 3; }
  clear() { this.P.length = this.N.length = this.K.length = this.U.length = this.S.length = 0; return this; }
  v(x, y, z, nx, ny, nz, r, g, b, u, w, layer, rough, sway = 0, emis = 0) {
    this.P.push(x, y, z); this.N.push(nx, ny, nz); this.K.push(r, g, b); this.U.push(u, w); this.S.push(layer, rough, sway, emis);
  }
  tri(a, b, c, col, layer, rough, o) {
    _sa.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    _sb.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    _sn.crossVectors(_sa, _sb);
    const len = _sn.length(); if (len < 1e-10) return; _sn.multiplyScalar(1 / len);
    const ax = Math.abs(_sn.x), ay = Math.abs(_sn.y), az = Math.abs(_sn.z), mode = (ay >= ax && ay >= az) ? 0 : (ax >= az ? 1 : 2);
    const sw = o && o.sway || 0, em = o && o.emis || 0, uvs = o && o.uvs || 0.25;
    for (const p of [a, b, c]) {
      const u = mode === 0 ? p[0] : (mode === 1 ? p[2] : p[0]), w = mode === 0 ? p[2] : p[1];
      const cc = p.length > 3 ? p[3] : col;
      this.v(p[0], p[1], p[2], _sn.x, _sn.y, _sn.z, cc[0], cc[1], cc[2], u * uvs, w * uvs, layer, rough, sw, em);
    }
  }
  quad(a, b, c, d, col, layer, rough, o) { this.tri(a, b, c, col, layer, rough, o); this.tri(a, c, d, col, layer, rough, o); }
  add(src, o) {
    const sp = src.pos, sn = src.nrm, n = sp.length;
    let sx = 1, sy = 1, sz = 1; const s = o.s;
    if (s !== undefined) { if (typeof s === 'number') sx = sy = sz = s; else { sx = s[0]; sy = s[1]; sz = s[2]; } }
    const q = _sq;
    if (o.q) q.copy(o.q); else if (o.r) q.setFromEuler(_se.set(o.r[0], o.r[1], o.r[2], o.ro || 'XYZ')); else q.identity();
    const p = o.p || ZERO3, px = p[0], py = p[1], pz = p[2];
    const c = o.c || WHITE, jit = o.jit === undefined ? 0.05 : o.jit, k = 1 + (soupRng() * 2 - 1) * jit;
    const cr = c[0] * k, cg = c[1] * k, cb = c[2] * k;
    const layer = o.l === undefined ? L_PLAIN : o.l, rough = o.rough === undefined ? 0.82 : o.rough, sway = o.sway || 0, emis = o.emis || 0;
    const uvs = o.uvs === undefined ? 0.28 : o.uvs, uo = Math.floor(soupRng() * 64) / 16, vo = Math.floor(soupRng() * 64) / 16;
    const smoothN = !!o.smooth, deform = o.deform, grad = o.grad;
    const P = this.P, N = this.N, K = this.K, U = this.U, S = this.S;
    for (let i = 0; i < n; i += 9) {
      for (let j = 0; j < 3; j++) { const v = _sv[j]; v.set(sp[i + j * 3] * sx, sp[i + j * 3 + 1] * sy, sp[i + j * 3 + 2] * sz); if (deform) deform(v); }
      _sa.subVectors(_sv[1], _sv[0]); _sb.subVectors(_sv[2], _sv[0]); _sn.crossVectors(_sa, _sb);
      const len = _sn.length(); if (len < 1e-12) continue; _sn.multiplyScalar(1 / len);
      const ax = Math.abs(_sn.x), ay = Math.abs(_sn.y), az = Math.abs(_sn.z), mode = (ay >= ax && ay >= az) ? 0 : (ax >= az ? 1 : 2);
      for (let j = 0; j < 3; j++) {
        const v = _sv[j];
        const u = mode === 0 ? v.x : (mode === 1 ? v.z : v.x), w = mode === 0 ? v.z : v.y;
        U.push(u * uvs + uo, w * uvs + vo);
        let g = 1; if (grad) g = lerp(grad[2], 1, smooth(grad[0], grad[1], v.y));
        K.push(cr * g, cg * g, cb * g);
        S.push(layer, rough, sway, emis);
        if (smoothN) _snv.set(sn[i + j * 3] / sx, sn[i + j * 3 + 1] / sy, sn[i + j * 3 + 2] / sz).normalize().applyQuaternion(q);
        else _snv.copy(_sn).applyQuaternion(q);
        N.push(_snv.x, _snv.y, _snv.z);
        v.applyQuaternion(q);
        P.push(v.x + px, v.y + py, v.z + pz);
      }
    }
    return this;
  }
  box(w, h, d, x, y, z, c, o = {}) { o.s = [w, h, d]; o.p = [x, y, z]; o.c = c; return this.add(gBox(), o); }
  bevel(w, h, d, x, y, z, c, o = {}) { o.s = [w, h, d]; o.p = [x, y, z]; o.c = c; return this.add(gBevel(o.ch || 0.14), o); }
  wedge(w, h, d, x, y, z, c, o = {}) { o.s = [w, h, d]; o.p = [x, y, z]; o.c = c; return this.add(gWedge(), o); }
  ring(r, tube, x, y, z, c, o = {}) { o.s = [r * 2, r * 2, r * 2]; o.p = [x, y, z]; o.c = c; if (o.smooth === undefined) o.smooth = true; return this.add(gTorus(tube / (r * 2 || 1), o.n || 16), o); }
  cyl(r, h, x, y, z, c, o = {}) { o.s = [r, h, o.rz === undefined ? r : o.rz]; o.p = [x, y, z]; o.c = c; return this.add(gCyl(o.n || 8, o.rt === undefined ? 1 : o.rt, o.open), o); }
  cone(r, h, x, y, z, c, o = {}) { o.s = [r, h, r]; o.p = [x, y, z]; o.c = c; return this.add(gCyl(o.n || 6, 0), o); }
  ico(r, x, y, z, c, o = {}) { o.s = o.sc ? [r * o.sc[0], r * o.sc[1], r * o.sc[2]] : r; o.p = [x, y, z]; o.c = c; return this.add(gIco(o.d === undefined ? 1 : o.d), o); }
  sph(r, x, y, z, c, o = {}) { o.s = o.sc ? [r * o.sc[0], r * o.sc[1], r * o.sc[2]] : r; o.p = [x, y, z]; o.c = c; if (o.smooth === undefined) o.smooth = true; return this.add(gSph(o.w || 8, o.h || 6), o); }
  shard(r, h, x, y, z, c, o = {}) {
    o.s = [r, h, r * .85]; o.p = [x, y, z]; o.c = c;
    if (o.l === undefined) o.l = L_CRYSTAL;
    if (o.rough === undefined) o.rough = .22;
    return this.add(gCyl(o.n || 5, o.rt === undefined ? .12 : o.rt), o);
  }
  seg(a, b, r0, r1, c, o = {}) {
    _sa.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = _sa.length(); if (len < 1e-5) return this;
    _sb.copy(_sa).multiplyScalar(1 / len);
    const q = new THREE.Quaternion().setFromUnitVectors(_su, _sb);
    o.q = q; o.p = [(a[0] + b[0]) * .5, (a[1] + b[1]) * .5, (a[2] + b[2]) * .5];
    o.s = [r0, len, r0]; o.c = c;
    return this.add(gCyl(o.n || 6, r1 / (r0 || 1)), o);
  }
  rock(r, x, y, z, c, o = {}) {
    const sd = soupRng() * 100, f = 1.5 / r, sq = o.sq === undefined ? .72 : o.sq;
    o.deform = v => { const k = .72 + .54 * vnoise(v.x * f + v.y * f * .7 + sd, v.z * f - v.y * f * .6 + sd, 7); v.multiplyScalar(k); v.y *= sq; };
    if (o.l === undefined) o.l = L_ROCK;
    if (o.r === undefined) o.r = [soupRng() * .4, soupRng() * TAU, soupRng() * .4];
    o.s = r; o.p = [x, y, z]; o.c = c; return this.add(gIco(o.d === undefined ? 1 : o.d), o);
  }
  merge(o2, opt = {}) {
    const p = opt.p || ZERO3, s = opt.s === undefined ? 1 : opt.s, q = _sq;
    if (opt.q) q.copy(opt.q); else if (opt.r) q.setFromEuler(_se.set(opt.r[0], opt.r[1], opt.r[2])); else q.setFromEuler(_se.set(0, opt.ry || 0, 0));
    const tint = opt.tint, nv = o2.P.length;
    const P = this.P, N = this.N, K = this.K;
    for (let i = 0; i < nv; i += 3) {
      _sp.set(o2.P[i] * s, o2.P[i + 1] * s, o2.P[i + 2] * s).applyQuaternion(q);
      P.push(_sp.x + p[0], _sp.y + p[1], _sp.z + p[2]);
      _sp.set(o2.N[i], o2.N[i + 1], o2.N[i + 2]).applyQuaternion(q);
      N.push(_sp.x, _sp.y, _sp.z);
      if (tint) K.push(o2.K[i] * tint[0], o2.K[i + 1] * tint[1], o2.K[i + 2] * tint[2]);
      else K.push(o2.K[i], o2.K[i + 1], o2.K[i + 2]);
    }
    for (let i = 0; i < o2.U.length; i++) this.U.push(o2.U[i]);
    for (let i = 0; i < o2.S.length; i++) this.S.push(o2.S[i]);
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.P), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.N), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.K), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.U), 2));
    g.setAttribute('aSurf', new THREE.BufferAttribute(new Float32Array(this.S), 4));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

const COL = {
  // Terrain & Architecture
  earth: C(0x524536), earthD: C(0x322921), rock: C(0x5c5852), rockD: C(0x3a3734), rockL: C(0x807a72),
  conc: C(0x7c8286), concD: C(0x4e5458), concL: C(0xa2a8ac), asphalt: C(0x303338), asphaltL: C(0x4a4e56),
  steel: C(0x6e7682), steelD: C(0x3c424c), steelL: C(0x9ea6b2), black: C(0x0b0d10), rust: C(0x6e4430),
  // Faction GDI (desert khaki / warm gold / steel blue)
  gdiA: C(0xc49c4c), gdiB: C(0x8d6e36), gdiTrim: C(0xeab842), gdiGlow: C(0x66c8ff), gdiWarm: C(0xffb44c),
  // Faction Nod (obsidian matte / dark gunmetal / fierce crimson)
  nodA: C(0x2d2e35), nodB: C(0x1b1c22), nodTrim: C(0xc42228), nodGlow: C(0xff2a38), nodCore: C(0xff6a2a),
  // Faction Scrin (alien bio-indigo / obsidian violet / electric plasma cyan)
  scrinA: C(0x523c8e), scrinB: C(0x251a48), scrinTrim: C(0xa290e0), scrinGlow: C(0xa058ff), scrinPlasma: C(0x48f2ff),
  // Tiberium
  tibG: C(0x2ef064), tibGD: C(0x168038), tibB: C(0x28b8ff), tibBD: C(0x105488),
  // Misc
  ember: C(0xff7a2a), white: C(0xeef4ff), hazard: C(0xdbb02a), skin: C(0xb88b6a),
};
