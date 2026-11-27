const L_DIRT = 0, L_ROCK = 1, L_CONC = 2, L_ASPHALT = 3, L_STEEL = 4, L_HAZARD = 5, L_CRYSTAL = 6, L_PLAIN = 7;
const TEX_LAYERS = 8, TEX_N = 64;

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
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    // 0: Cracked wasteland dirt / dust
    {
      const n = pfbm(x / 8, y / 8, 8, 1, 4), sp = h2(x, y, 3), n2 = pfbm(x / 16, y / 16, 4, 5, 2);
      let m = .76 + .36 * n + (n2 - .5) * .22, h = .35 + .4 * n;
      if (sp > .982) { m += .15; h += .35; } else if (sp < .03) { m -= .12; h -= .15; }
      put(L_DIRT, x, y, m * 1.03, m, m * .96, h);
    }
    // 1: Stratified cliff rock / basalt
    {
      const n = pfbm(x / 8, y / 8, 8, 21, 4), n2 = pfbm(x / 16, y / 16, 4, 23, 3), n3 = pfbm(x / 16 + 9, y / 16 + 3, 4, 27, 3);
      const crack = (Math.abs(n2 - .5) < .024 || Math.abs(n3 - .52) < .018) ? 1 : 0;
      const strata = Math.sin((y + n2 * 24) * TAU / 16) * .06;
      const m = .72 + .42 * n + strata - crack * .36 + (h2(x, y, 29) - .5) * .08, h = .3 + .6 * n - crack * .4;
      put(L_ROCK, x, y, m, m, m * 1.03, h);
    }
    // 2: Poured military concrete panels with expansion seams & bolt dimples
    {
      const bx = Math.floor(x / 16), by = Math.floor(y / 16), lx = x % 16, ly = y % 16;
      const id = h2(bx, by, 31), n = pfbm(x / 8, y / 8, 8, 33, 3) - .5;
      let m = .88 + .16 * id + n * .18, h = .62 + n * .16;
      if (lx === 0 || ly === 0) { m = .46; h = .12; }
      else if (lx === 1 || ly === 1) { m += .08; h += .08; }
      else if (lx === 15 || ly === 15) { m -= .08; }
      if ((lx === 3 || lx === 12) && (ly === 3 || ly === 12)) { m *= .74; h = .3; }
      put(L_CONC, x, y, m, m, m * 1.02, h);
    }
    // 3: Cracked highway asphalt
    {
      const n = pfbm(x / 4, y / 4, 16, 41, 3), n2 = pfbm(x / 16, y / 16, 4, 43, 3);
      const sp = h2(x, y, 45), crack = Math.abs(n2 - .5) < .016 ? 1 : 0;
      let m = .78 + .26 * n + (sp - .5) * .16 - crack * .35, h = .45 + .25 * n + (sp - .5) * .2 - crack * .35;
      put(L_ASPHALT, x, y, m, m, m * 1.04, h);
    }
    // 4: Brushed riveted armor steel
    {
      const st = pnoise2(x / 3, y * 1.5, 21, 96, 61) - .5, wear = pfbm(x / 16, y / 16, 4, 63, 3), lx = x % 16, ly = y % 16;
      let m = .92 + st * .2, r = m, g = m, b = m * 1.03, h = .55 + st * .12;
      if (lx === 0 || ly === 0) { r *= .62; g *= .62; b *= .65; h = .2; }
      if (wear > .62) { const k = smooth(.62, .78, wear); r = lerp(r, m * 1.06, k); g = lerp(g, m * .86, k); b = lerp(b, m * .72, k); }
      if ((lx === 2 || lx === 13) && (ly === 2 || ly === 13)) { r *= 1.24; g *= 1.24; b *= 1.26; h = .96; }
      put(L_STEEL, x, y, r, g, b, h);
    }
    // 5: Industrial hazard stripes (yellow & charcoal)
    {
      const stripe = (((x + y) >> 3) & 1), n = pnoise2(x / 2, y / 2, 32, 32, 71) - .5;
      const r = stripe ? (1.18 + n * .12) : (.28 + n * .06);
      const g = stripe ? (.92 + n * .1) : (.28 + n * .06);
      const b = stripe ? (.18 + n * .06) : (.31 + n * .06);
      put(L_HAZARD, x, y, r, g, b, .52 + stripe * .1 + n * .08);
    }
    // 6: Faceted Tiberium crystal striations
    {
      const f1 = Math.abs(Math.sin((x * .4 + y * .18) * .9)), f2 = pnoise2(x / 4, y / 8, 16, 8, 81);
      const m = .72 + .52 * f1 * f2 + (h2(x, y, 83) - .5) * .1;
      put(L_CRYSTAL, x, y, m * .95, m * 1.12, m * .98, .25 + .7 * f1);
    }
    // 7: Matte plain
    {
      const n = pnoise2(x / 2, y / 2, 32, 32, 91) - .5;
      put(L_PLAIN, x, y, 1 + n * .08, 1 + n * .08, 1 + n * .08, .5 + n * .1);
    }
  }
  const mk = (linear) => {
    const t = new THREE.DataArrayTexture(data, N, N, TEX_LAYERS);
    t.format = THREE.RGBAFormat;
    t.type = THREE.UnsignedByteType;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = linear ? THREE.LinearFilter : THREE.NearestFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.colorSpace = THREE.NoColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return { albedo: mk(false), height: mk(true) };
}

THREE.ShaderChunk.lights_pars_begin = THREE.ShaderChunk.lights_pars_begin.replace(
  'max( pow( lightDistance, decayExponent ), 0.01 )',
  '( pow( lightDistance, decayExponent ) + 1.8 )'
);
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin
  .split('RE_Direct( directLight,')
  .join('if ( directLight.visible ) RE_Direct( directLight,');

const SH = {
  uTime: { value: 0 }, uTexA: { value: null }, uTexH: { value: null }, uBump: { value: 0.055 },
  uSky: { value: new THREE.Color(0.014, 0.024, 0.036) }, uWind: { value: 1 },
  uCover: { value: new THREE.Vector4(0, 0.55, 0.3, 0.5) },
  uCoverCol: { value: new THREE.Vector3(0.4, 0.35, 0.25) },
  uCoverP: { value: new THREE.Vector4(0.82, 0.5, 0.2, 0.0) },
  uWat: { value: new THREE.Vector4(0, 1, 1, 0) },
  uWatA: { value: new THREE.Vector3(0.01, 0.025, 0.03) },
  uWatB: { value: new THREE.Vector3(0.18, 0.45, 0.28) },
};

function litMaterial(kind, params = {}) {
  const mat = new THREE.MeshStandardMaterial(Object.assign({ vertexColors: kind !== 'water', roughness: 1, metalness: 0 }, params));
  const inst = kind === 'inst', water = kind === 'water', world = !inst && !water;
  mat.customProgramCacheKey = () => 'tw-' + kind;
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = SH.uTime; sh.uniforms.uTexA = SH.uTexA; sh.uniforms.uTexH = SH.uTexH;
    sh.uniforms.uBump = SH.uBump; sh.uniforms.uSky = SH.uSky; sh.uniforms.uWind = SH.uWind;
    sh.uniforms.uCover = SH.uCover; sh.uniforms.uCoverCol = SH.uCoverCol; sh.uniforms.uCoverP = SH.uCoverP;
    sh.uniforms.uWat = SH.uWat; sh.uniforms.uWatA = SH.uWatA; sh.uniforms.uWatB = SH.uWatB;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 aSurf; varying vec4 vSurf; varying vec2 vTuv; uniform float uTime; uniform float uWind;
${world ? 'varying vec3 vWpos;' : ''}
${inst ? 'attribute float aFlash; varying float vFlash;' : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
${world ? 'vWpos = (modelMatrix * vec4(transformed, 1.0)).xyz;' : ''}`)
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
uniform sampler2DArray uTexA; uniform sampler2DArray uTexH; uniform float uBump; uniform float uTime; uniform vec3 uSky;
uniform vec4 uCover; uniform vec3 uCoverCol; uniform vec4 uCoverP; uniform vec4 uWat; uniform vec3 uWatA; uniform vec3 uWatB;
varying vec4 vSurf; varying vec2 vTuv;
${world ? 'varying vec3 vWpos;' : ''}
${inst ? 'varying float vFlash;' : ''}
vec3 twBump(vec3 P, vec3 N, float dBx, float dBy, float sc) {
  vec3 dPdx = dFdx(P), dPdy = dFdy(P);
  vec3 R1 = cross(dPdy, N), R2 = cross(N, dPdx);
  float det = dot(dPdx, R1);
  vec3 grad = sign(det) * (dBx * R1 + dBy * R2);
  return normalize(abs(det) * N - sc * grad);
}
float twH(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float twN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(twH(i), twH(i + vec2(1.0, 0.0)), f.x), mix(twH(i + vec2(0.0, 1.0)), twH(i + vec2(1.0, 1.0)), f.x), f.y); }
float twRipple(vec2 p, float t) {
  return twN(vec2(p.x * 2.2, p.y * 1.4 - t * 0.6)) + twN(vec2(p.x * 5.0 + 3.1, p.y * 3.0 - t * 0.9)) * 0.6;
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float twL = floor(vSurf.x + 0.5);
${water ? `vec4 twT = vec4(0.5);
float wn1 = twN(vTuv * vec2(1.8, 1.2) + uTime * 0.08), wn2 = twN(vTuv * vec2(4.4, 3.0) - uTime * 0.14);
float wPulse = smoothstep(0.52, 0.85, wn1 * 0.6 + wn2 * 0.4);
diffuseColor.rgb = mix(uWatA, uWatB, wPulse * uWat.w);` :
'vec4 twT = texture(uTexA, vec3(vTuv, twL)); diffuseColor.rgb *= twT.rgb * 2.0;'}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = clamp(vSurf.y * (1.14 - 0.28 * twT.a), 0.05, 1.0);
${water ? 'roughnessFactor = mix(0.12, 0.48, wPulse);' : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
${water ? `{
  float h0 = twRipple(vTuv, uTime * uWat.y);
  normal = twBump(-vViewPosition, normal, dFdx(h0), dFdy(h0), 0.08 * uWat.z);
}` : `float twH0 = texture(uTexH, vec3(vTuv, twL)).a;
{
  vec2 cdx = dFdx(vTuv), cdy = dFdy(vTuv);
  float hx = texture(uTexH, vec3(vTuv + cdx, twL)).a - twH0;
  float hy = texture(uTexH, vec3(vTuv + cdy, twL)).a - twH0;
  normal = twBump(-vViewPosition, normal, hx, hy, uBump);
}
${world ? `if (uCover.x > 0.001) {
  vec3 wn = inverseTransformDirection(normal, viewMatrix);
  float n1 = twN(vWpos.xz * 0.55 + 17.0), n2 = twN(vWpos.xz * 2.8 + vWpos.y * 1.1), nn = n1 * 0.6 + n2 * 0.4;
  float cv = smoothstep(uCover.y, uCover.y + 0.22, wn.y + (nn - 0.5) * uCover.z);
  cv *= uCover.x * (1.0 - clamp(vSurf.w * 30.0, 0.0, 1.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, uCoverCol * (0.88 + 0.24 * n1), cv);
  roughnessFactor = mix(roughnessFactor, uCoverP.x, cv);
  normal = normalize(mix(normal, nonPerturbedNormal, cv * uCoverP.y));
}` : ''}`}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
float twPulse = (twL > 5.5 && twL < 6.5) ? (0.84 + 0.24 * sin(uTime * 2.6 + vTuv.x * 5.0)) : 1.0;
totalEmissiveRadiance += diffuseColor.rgb * vSurf.w * 6.0 * twPulse;
${water ? 'totalEmissiveRadiance += uWatB * wPulse * uWat.x * 0.8;' : ''}
${inst ? 'totalEmissiveRadiance += vec3(1.0, 0.85, 0.65) * vFlash * 0.7;' : ''}`)
      .replace('#include <opaque_fragment>', `${water ? 'outgoingLight += uSky * (0.4 + 3.6 * pow(1.0 - clamp(normal.z, 0.0, 1.0), 2.0));' : ''}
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
