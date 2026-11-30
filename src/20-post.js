const R = {
  renderer: null, scene: null, cam: null, canvas: null,
  dw: 2, dh: 2, iw: 2, ih: 2, dpr: 1, maxIH: 1080, maxPix: 2100000, quality: 1, cssW: 2, cssH: 2, safe: [0, 0, 0, 0], lite: 0,
  hdMode: true, // true = Native Full-HD PBR + FXAA, false = Retro Half-Res Bayer Diorama
  viewH: 30, fitW: 54, fitTall: 38, px: 0.04,
  sub: new THREE.Vector2(), ditherOfs: new THREE.Vector2(),
  focusZ: 85, fade: 0, exposure: 1.18,
  shock: { t: 0, dur: 1, x: 0.5, y: 0.5, str: 0 }, flash: 0, lightning: 0,
  rt: {}, mats: {}, fsScene: null, fsCam: null, fsMesh: null,
  NL: 14, lightPos: [], lightCol: [],
};

const FS_VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const GLSL_BAYER = `
float bayer2(vec2 a){ a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float bayer4(vec2 a){ return bayer2(0.5 * a) * 0.25 + bayer2(a); }
float bayer8(vec2 a){ return bayer4(0.5 * a) * 0.25 + bayer2(a); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
`;

function fsMat(frag, uniforms) {
  return new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
}

function setVisualMode(hd) {
  R.hdMode = !!hd;
  if (SH.uTexA.value) {
    SH.uTexA.value.magFilter = R.hdMode ? THREE.LinearFilter : THREE.NearestFilter;
    SH.uTexA.value.needsUpdate = true;
  }
  if (R.perspCam && R.orthoCam) R.cam = R.hdMode ? R.perspCam : R.orthoCam;
  if (R.mats.atmo) R.mats.atmo.uniforms.uHd.value = R.hdMode ? 1.0 : 0.0;
  if (R.mats.comp) {
    R.mats.comp.uniforms.uHd.value = R.hdMode ? 1.0 : 0.0;
    R.mats.comp.uniforms.uGrade.value.z = R.hdMode ? 0.18 : 0.44;
    R.mats.comp.uniforms.uBloom.value.set(R.hdMode ? 0.16 : 0.36, R.hdMode ? 0.22 : 0.52, 30);
  }
  if (R.mats.up) {
    R.mats.up.uniforms.uHd.value = R.hdMode ? 1.0 : 0.0;
    R.mats.up.uniforms.uGrain.value = R.hdMode ? 0.008 : 0.032;
  }
  resizeRenderer();
}

function initRenderer() {
  const canvas = R.canvas = document.getElementById('gl');
  const r = R.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
  r.setPixelRatio(1);
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.toneMapping = THREE.NoToneMapping;
  r.setClearColor(new THREE.Color(0.015, 0.02, 0.028), 1);
  r.info.autoReset = false;
  R.scene = new THREE.Scene();
  R.orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 260);
  R.perspCam = new THREE.PerspectiveCamera(32, 1.6, 2, 340);
  R.cam = R.hdMode ? R.perspCam : R.orthoCam;
  R.scene.add(R.orthoCam);
  R.scene.add(R.perspCam);
  for (let i = 0; i < R.NL; i++) { R.lightPos.push(new THREE.Vector3()); R.lightCol.push(new THREE.Vector3()); }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
  R.fsScene = new THREE.Scene(); R.fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  R.fsMesh = new THREE.Mesh(g, null); R.fsMesh.frustumCulled = false; R.fsScene.add(R.fsMesh);

  const M = R.mats;
  M.atmo = fsMat(`
precision highp float;
varying vec2 vUv;
uniform sampler2D tColor; uniform sampler2D tDepth;
uniform mat4 uInvVP; uniform vec3 uCamDir; uniform vec3 uCamPos; uniform vec2 uPx; uniform float uHd;
uniform vec3 uLightPos[${R.NL}]; uniform vec3 uLightCol[${R.NL}];
uniform vec3 uMistAmb; uniform vec4 uMist;
uniform vec3 uAO; uniform vec3 uBgTop; uniform vec3 uBgBot;
uniform vec2 uDither; uniform vec2 uWind;
${GLSL_BAYER}
vec3 wpos(vec2 uv, float d){ vec4 p = uInvVP * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), f.x), f.y); }
float fbm2(vec2 p){ return vn(p) * 0.55 + vn(p * 2.13 + 3.7) * 0.28 + vn(p * 4.41 - 1.9) * 0.17; }
void main(){
  vec3 col = texture2D(tColor, vUv).rgb;
  float d = texture2D(tDepth, vUv).x;
  vec3 horCol = mix(uBgBot * 1.45, uBgTop * 2.25 + uMistAmb * 0.85, 0.55);
  if (d < 0.9999) {
    vec3 P = wpos(vUv, d);
    float dr = texture2D(tDepth, vUv + vec2(uPx.x, 0.0)).x, dl = texture2D(tDepth, vUv - vec2(uPx.x, 0.0)).x;
    float du = texture2D(tDepth, vUv + vec2(0.0, uPx.y)).x, dd = texture2D(tDepth, vUv - vec2(0.0, uPx.y)).x;
    vec3 ddx = abs(dr - d) < abs(d - dl) ? wpos(vUv + vec2(uPx.x, 0.0), dr) - P : P - wpos(vUv - vec2(uPx.x, 0.0), dl);
    vec3 ddy = abs(du - d) < abs(d - dd) ? wpos(vUv + vec2(0.0, uPx.y), du) - P : P - wpos(vUv - vec2(0.0, uPx.y), dd);
    vec3 N = normalize(cross(ddx, ddy)); if (dot(N, uCamDir) > 0.0) N = -N;
    float occ = 0.0, ang = bayer4(gl_FragCoord.xy + uDither) * 6.2831853;
    for (int i = 0; i < 8; i++) {
      float fi = (float(i) + 0.5) / 8.0, a = ang + float(i) * 2.39996;
      vec2 suv = vUv + vec2(cos(a), sin(a)) * uAO.y * sqrt(fi) * uPx;
      vec3 V = wpos(suv, texture2D(tDepth, suv).x) - P;
      float vv = dot(V, V);
      occ += max(0.0, dot(V, N) - 0.04) / (vv + 0.04) * step(vv, uAO.z);
    }
    float ao = clamp(1.0 - occ * uAO.x * 0.11, 0.28, 1.0);
    col *= ao;
    float n = vn(P.xz * 0.14 + uWind) * 0.65 + vn(P.xz * 0.41 - uWind * 1.6) * 0.35;
    float tau = min(uMist.z * exp(-(max(P.y, -0.8) - uMist.x) / uMist.y), 1.05) * smoothstep(0.32, 0.88, n) * smoothstep(-2.8, -0.8, P.y);
    float f = (1.0 - exp(-tau)) * 0.68;
    vec3 L = uMistAmb; vec3 Pm = P + vec3(0.0, 0.4, 0.0);
    for (int i = 0; i < ${R.NL}; i++) { vec3 dv = uLightPos[i] - Pm; L += uLightCol[i] / (dot(dv, dv) + 3.0); }
    col = mix(col, L * uMist.w, f);
    if (uHd > 0.5) {
      float edgeDist = max(abs(P.x), abs(P.z));
      float camDist = length(P - uCamPos);
      float haze = smoothstep(32.0, 128.0, edgeDist) * 0.78 + smoothstep(78.0, 210.0, camDist) * 0.42;
      col = mix(col, horCol, clamp(haze, 0.0, 0.88));
    }
  } else {
    // Cinematic War-Sky Backdrop with Drifting Storm Clouds & Glowing Horizon
    float g = smoothstep(0.0, 1.0, vUv.y);
    float rad = 1.0 - smoothstep(0.12, 0.95, length(vUv - vec2(0.5, 0.36)));
    col = mix(horCol, uBgTop * 1.15, pow(g, 0.75)) + uMistAmb * rad * 0.42;
    if (uHd > 0.5) {
      float cl = fbm2(vec2(vUv.x * 4.5 + uWind.x * 0.35, vUv.y * 6.0 - uWind.y * 0.25));
      float clMask = smoothstep(0.38, 0.78, cl) * smoothstep(0.0, 0.45, vUv.y);
      col = mix(col, horCol * 1.38 + uMistAmb * 0.45, clMask * 0.42);
    }
  }
  gl_FragColor = vec4(col, 1.0);
}`, {
    tColor: { value: null }, tDepth: { value: null }, uInvVP: { value: new THREE.Matrix4() }, uCamDir: { value: new THREE.Vector3() }, uCamPos: { value: new THREE.Vector3() }, uPx: { value: new THREE.Vector2() }, uHd: { value: 1.0 },
    uLightPos: { value: R.lightPos }, uLightCol: { value: R.lightCol },
    uMistAmb: { value: new THREE.Vector3(0.14, 0.14, 0.12) }, uMist: { value: new THREE.Vector4(-0.1, 0.55, 0.55, 0.16) },
    uAO: { value: new THREE.Vector3(0.95, 16, 0.9) },
    uBgTop: { value: new THREE.Vector3(0.055, 0.068, 0.088) }, uBgBot: { value: new THREE.Vector3(0.018, 0.022, 0.028) },
    uDither: { value: R.ditherOfs }, uWind: { value: new THREE.Vector2() },
  });

  M.dof = fsMat(`
precision highp float;
varying vec2 vUv;
uniform sampler2D tColor; uniform sampler2D tDepth; uniform vec2 uPx;
uniform vec4 uDof; uniform vec4 uNear; uniform vec2 uDither;
${GLSL_BAYER}
float cocAt(float d){ float z = d - uDof.x; return z > 0.0 ? clamp((z - uDof.y) / uDof.z, 0.0, 1.0) * uDof.w : clamp((-z - uNear.x) / uNear.y, 0.0, 1.0) * uDof.w * uNear.z; }
void main(){
  float dc = texture2D(tDepth, vUv).x, cc = cocAt(dc);
  vec3 col = texture2D(tColor, vUv).rgb; float tot = 1.0;
  if (cc < 0.25) { gl_FragColor = vec4(col, 1.0); return; }
  float rad = 0.8, ang = bayer4(gl_FragCoord.xy + uDither) * 6.2831853;
  for (int i = 0; i < 28; i++) {
    ang += 2.39996323;
    vec2 tc = vUv + vec2(cos(ang), sin(ang)) * uPx * rad;
    float sd = texture2D(tDepth, tc).x, sc = cocAt(sd);
    if (sd > dc) sc = clamp(sc, 0.0, cc * 2.0);
    float m = smoothstep(rad - 0.5, rad + 0.5, sc);
    col += mix(col / tot, texture2D(tColor, tc).rgb, m); tot += 1.0;
    rad += 1.45 / rad; if (rad > uDof.w) break;
  }
  gl_FragColor = vec4(col / tot, 1.0);
}`, { tColor: { value: null }, tDepth: { value: null }, uPx: { value: new THREE.Vector2() }, uDof: { value: new THREE.Vector4(0.3, 0.04, 0.08, 7) }, uNear: { value: new THREE.Vector4(0.06, 0.05, 0.5, 0.25) }, uDither: { value: R.ditherOfs } });

  M.bright = fsMat(`
precision highp float; varying vec2 vUv; uniform sampler2D tColor; uniform vec2 uPx; uniform vec2 uThr;
void main(){
  vec3 c = texture2D(tColor, vUv + uPx * vec2(-0.5, -0.5)).rgb + texture2D(tColor, vUv + uPx * vec2(0.5, -0.5)).rgb
         + texture2D(tColor, vUv + uPx * vec2(-0.5, 0.5)).rgb + texture2D(tColor, vUv + uPx * vec2(0.5, 0.5)).rgb;
  c *= 0.25; float l = max(c.r, max(c.g, c.b));
  c *= smoothstep(uThr.x, uThr.x + uThr.y, l);
  gl_FragColor = vec4(min(c, vec3(24.0)), 1.0);
}`, { tColor: { value: null }, uPx: { value: new THREE.Vector2() }, uThr: { value: new THREE.Vector2(1.28, 1.45) } });

  M.blur = fsMat(`
precision highp float; varying vec2 vUv; uniform sampler2D tColor; uniform vec2 uDir;
void main(){
  vec3 c = texture2D(tColor, vUv).rgb * 0.227027;
  c += (texture2D(tColor, vUv + uDir * 1.3846).rgb + texture2D(tColor, vUv - uDir * 1.3846).rgb) * 0.316216;
  c += (texture2D(tColor, vUv + uDir * 3.2308).rgb + texture2D(tColor, vUv - uDir * 3.2308).rgb) * 0.070270;
  gl_FragColor = vec4(c, 1.0);
}`, { tColor: { value: null }, uDir: { value: new THREE.Vector2() } });

  M.comp = fsMat(`
precision highp float; varying vec2 vUv;
uniform sampler2D tColor; uniform sampler2D tBloomA; uniform sampler2D tBloomB;
uniform vec4 uGrade; uniform vec3 uBloom; uniform vec3 uLift; uniform vec2 uDither;
uniform vec4 uShock; uniform float uFlash; uniform float uHd;
${GLSL_BAYER}
vec3 filmic(vec3 x){ x = max(x, 0.0); return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main(){
  vec2 uv = vUv;
  float ca = 0.0;
  if (uShock.w > 0.001) {
    vec2 dv = uv - uShock.xy;
    float dist = length(dv) + 0.0001;
    float band = exp(-pow((dist - uShock.z) * 14.0, 2.0));
    vec2 dir = dv / dist;
    uv -= dir * band * uShock.w * 0.028;
    ca = band * uShock.w * 0.011;
  }
  vec3 c;
  if (ca > 0.0004) {
    vec2 cd = normalize(uv - uShock.xy + vec2(0.0001)) * ca;
    c.r = texture2D(tColor, uv + cd).r;
    c.g = texture2D(tColor, uv).g;
    c.b = texture2D(tColor, uv - cd).b;
  } else {
    c = texture2D(tColor, uv).rgb;
  }
  c += texture2D(tBloomA, uv).rgb * (uBloom.x + uFlash * 0.45) + texture2D(tBloomB, uv).rgb * (uBloom.y + uFlash * 0.65);
  c *= uGrade.x + uFlash * 0.55;
  vec2 q = (vUv - 0.5) * vec2(1.0, 0.92);
  float vig = smoothstep(0.98, 0.34, length(q) * 1.15);
  c *= mix(1.0 - uGrade.z, 1.0, vig);
  c = filmic(c);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, uGrade.y);
  c += uLift * (1.0 - smoothstep(0.0, 0.32, l)) * mix(0.6, 1.0, vig);
  c = pow(c, vec3(1.0 / 2.2)) * uGrade.w;
  if (uHd < 0.5) {
    float b = bayer8(gl_FragCoord.xy + uDither);
    c = floor(c * uBloom.z + b) / uBloom.z;
  }
  gl_FragColor = vec4(c, 1.0);
}`, {
    tColor: { value: null }, tBloomA: { value: null }, tBloomB: { value: null },
    uGrade: { value: new THREE.Vector4(1.18, 1.07, 0.22, 1.0) },
    uBloom: { value: new THREE.Vector3(0.18, 0.24, 30) },
    uLift: { value: new THREE.Vector3(0.012, 0.015, 0.018) },
    uDither: { value: R.ditherOfs },
    uShock: { value: new THREE.Vector4(0.5, 0.5, 0, 0) },
    uFlash: { value: 0 },
    uHd: { value: 1.0 },
  });

  // FXAA Edge Anti-Aliasing (HD Mode) OR Crisp Texel Upscale (Retro Mode)
  M.up = fsMat(`
precision highp float; varying vec2 vUv;
uniform sampler2D tColor; uniform vec2 uTex; uniform vec2 uOut; uniform vec2 uSub; uniform float uGrain; uniform float uSeed; uniform float uHd;
${GLSL_BAYER}
float lum(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
void main(){
  vec3 c;
  if (uHd > 0.5) {
    vec2 px = 1.0 / uTex;
    vec3 rgbM = texture2D(tColor, vUv).rgb;
    vec3 rgbNW = texture2D(tColor, vUv + vec2(-px.x, -px.y)).rgb;
    vec3 rgbNE = texture2D(tColor, vUv + vec2( px.x, -px.y)).rgb;
    vec3 rgbSW = texture2D(tColor, vUv + vec2(-px.x,  px.y)).rgb;
    vec3 rgbSE = texture2D(tColor, vUv + vec2( px.x,  px.y)).rgb;
    float lM = lum(rgbM), lNW = lum(rgbNW), lNE = lum(rgbNE), lSW = lum(rgbSW), lSE = lum(rgbSE);
    float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
    float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
    vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
    float dirRed = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125);
    float rcpMin = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirRed);
    dir = clamp(dir * rcpMin, vec2(-4.0), vec2(4.0)) * px;
    vec3 rgbA = 0.5 * (texture2D(tColor, vUv + dir * (1.0 / 3.0 - 0.5)).rgb + texture2D(tColor, vUv + dir * (2.0 / 3.0 - 0.5)).rgb);
    vec3 rgbB = rgbA * 0.5 + 0.25 * (texture2D(tColor, vUv + dir * -0.5).rgb + texture2D(tColor, vUv + dir * 0.5).rgb);
    float lB = lum(rgbB);
    c = (lB < lMin || lB > lMax) ? rgbA : rgbB;
    // Gentle unsharp contrast punch for razor-crisp HD edges
    vec3 avg = 0.25 * (rgbNW + rgbNE + rgbSW + rgbSE);
    c = clamp(c + (c - avg) * 0.14, 0.0, 1.0);
  } else {
    vec2 texel = vUv * uTex + uSub, scale = max(uOut / uTex, vec2(1.0));
    vec2 tf = floor(texel), f = texel - tf, region = 0.5 - 0.5 / scale, cen = f - 0.5;
    vec2 off = (cen - clamp(cen, -region, region)) * scale + 0.5;
    c = texture2D(tColor, (tf + off) / uTex).rgb;
  }
  float g = hash12(gl_FragCoord.xy + uSeed) - 0.5;
  c += g * uGrain * (0.35 + 0.65 * (1.0 - dot(c, vec3(0.333))));
  gl_FragColor = vec4(c, 1.0);
}`, { tColor: { value: null }, uTex: { value: new THREE.Vector2() }, uOut: { value: new THREE.Vector2() }, uSub: { value: R.sub }, uGrain: { value: 0.008 }, uSeed: { value: 0 }, uHd: { value: 1.0 } });
}

function resizeRenderer() {
  const dpr = Math.min(window.devicePixelRatio || 1, R.hdMode ? 2 : 3);
  const dw = Math.max(8, Math.floor(window.innerWidth * dpr)), dh = Math.max(8, Math.floor(window.innerHeight * dpr));
  R.dw = dw; R.dh = dh; R.dpr = dpr; R.cssW = dw / dpr; R.cssH = dh / dpr;
  {
    const el = document.getElementById('safe'), cs = el ? getComputedStyle(el) : null;
    const v = k => cs ? Math.round((parseFloat(cs[k]) || 0) * dpr) : 0;
    R.safe = [v('paddingLeft'), v('paddingTop'), v('paddingRight'), v('paddingBottom')];
  }
  R.renderer.setSize(dw, dh, false);
  let iw, ih;
  if (R.hdMode) {
    const texel = Math.max(1, Math.sqrt(dw * dh / R.maxPix), Math.min(dw, dh) / R.maxIH);
    ih = Math.max(Math.round(dh / texel * R.quality), Math.min(dh, 480));
    iw = Math.max(8, Math.round(dw * ih / dh));
    if (iw > 1920) { ih = Math.round(ih * 1920 / iw); iw = 1920; }
  } else {
    const texel = Math.max(2, Math.sqrt(dw * dh / 690000), Math.min(dw, dh) / 620);
    ih = Math.max(Math.round(dh / texel * R.quality), Math.min(dh, 240));
    iw = Math.max(8, Math.round(dw * ih / dh));
    if (iw > 1500) { ih = Math.round(ih * 1500 / iw); iw = 1500; }
  }
  R.iw = iw; R.ih = ih;
  for (const k in R.rt) { R.rt[k].dispose(); if (R.rt[k].depthTexture) R.rt[k].depthTexture.dispose(); }
  const mk = (w, h, type, filter, depth) => {
    const t = new THREE.WebGLRenderTarget(w, h, { type, format: THREE.RGBAFormat, minFilter: filter, magFilter: filter, depthBuffer: !!depth, stencilBuffer: false, generateMipmaps: false });
    if (depth) { t.depthTexture = new THREE.DepthTexture(w, h); t.depthTexture.type = THREE.UnsignedIntType; }
    return t;
  };
  const HF = THREE.HalfFloatType, NE = THREE.NearestFilter, LI = THREE.LinearFilter;
  R.rt.scene = mk(iw, ih, HF, R.hdMode ? LI : NE, true);
  R.rt.atmo = mk(iw, ih, HF, LI, false);
  R.rt.dof = mk(iw, ih, HF, LI, false);
  const bw = Math.max(4, iw >> 1), bh = Math.max(4, ih >> 1), cw = Math.max(2, iw >> 2), ch = Math.max(2, ih >> 2);
  R.rt.bA = mk(bw, bh, HF, LI, false); R.rt.bA2 = mk(bw, bh, HF, LI, false);
  R.rt.bB = mk(cw, ch, HF, LI, false); R.rt.bB2 = mk(cw, ch, HF, LI, false);
  R.rt.final = mk(iw, ih, THREE.UnsignedByteType, LI, false);
  const hud = document.getElementById('hud'); hud.width = dw; hud.height = dh;
}

function fsPass(mat, target) {
  R.fsMesh.material = mat; R.renderer.setRenderTarget(target); R.renderer.render(R.fsScene, R.fsCam);
}

const _ivp = new THREE.Matrix4();
function renderFrame() {
  const r = R.renderer, M = R.mats, T = R.rt, cam = R.cam;
  r.info.reset();
  scheduleShadows(G.phase === 'crumble' || G.phase === 'rise');
  r.setRenderTarget(T.scene); r.render(R.scene, cam);
  const px = M.atmo.uniforms.uPx.value.set(1 / R.iw, 1 / R.ih);
  let u = M.atmo.uniforms;
  u.tColor.value = T.scene.texture; u.tDepth.value = T.scene.depthTexture;
  _ivp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert(); u.uInvVP.value.copy(_ivp);
  cam.getWorldDirection(u.uCamDir.value);
  u.uCamPos.value.copy(cam.position);
  u.uAO.value.y = (R.hdMode ? 0.65 : 0.85) / R.px;
  u.uWind.value.set(SH.uTime.value * 0.045, SH.uTime.value * 0.02);
  fsPass(M.atmo, T.atmo);

  // In HD mode, keep the entire battlefield razor-sharp (skip muddy tilt-shift blur!)
  let srcTex = T.atmo.texture;
  if (!R.hdMode) {
    u = M.dof.uniforms; u.tColor.value = T.atmo.texture; u.tDepth.value = T.scene.depthTexture; u.uPx.value.copy(px);
    const zr = cam.far - cam.near, dsc = R.dofScale || 1;
    u.uDof.value.set((R.focusZ - cam.near) / zr, 6.0 * dsc / zr, 15.0 * dsc / zr, HASH.nodof || R.lite ? 0.5 : Math.max(1.8, Math.min(R.ih, R.iw * 1.5) * 0.0115));
    u.uNear.value.set(9.0 * dsc / zr, 14.0 * dsc / zr, 0.55, 0.25);
    fsPass(M.dof, T.dof);
    srcTex = T.dof.texture;
  }

  u = M.bright.uniforms; u.tColor.value = srcTex; u.uPx.value.copy(px); fsPass(M.bright, T.bA);
  u = M.blur.uniforms;
  u.tColor.value = T.bA.texture; u.uDir.value.set(1 / T.bA.width, 0); fsPass(M.blur, T.bA2);
  u.tColor.value = T.bA2.texture; u.uDir.value.set(0, 1 / T.bA.height); fsPass(M.blur, T.bA);
  u.tColor.value = T.bA.texture; u.uDir.value.set(1 / T.bB.width, 0); fsPass(M.blur, T.bB2);
  u.tColor.value = T.bB2.texture; u.uDir.value.set(0, 1 / T.bB.height); fsPass(M.blur, T.bB);
  u.tColor.value = T.bB.texture; u.uDir.value.set(1.6 / T.bB.width, 0); fsPass(M.blur, T.bB2);
  u.tColor.value = T.bB2.texture; u.uDir.value.set(0, 1.6 / T.bB.height); fsPass(M.blur, T.bB);

  u = M.comp.uniforms; u.tColor.value = srcTex; u.tBloomA.value = T.bA.texture; u.tBloomB.value = T.bB.texture;
  u.uGrade.value.x = R.exposure + R.lightning * 0.42; u.uGrade.value.w = R.fade;
  const shU = R.shock.str > 0.001 ? sat(R.shock.t / R.shock.dur) : 0;
  u.uShock.value.set(R.shock.x, R.shock.y, shU * 1.15, R.shock.str * (1 - shU));
  u.uFlash.value = R.flash;
  fsPass(M.comp, T.final);

  u = M.up.uniforms; u.tColor.value = T.final.texture; u.uTex.value.set(R.iw, R.ih); u.uOut.value.set(R.dw, R.dh);
  u.uSeed.value = (SH.uTime.value * 60 % 1000) * 7.13;
  fsPass(M.up, null);
}
