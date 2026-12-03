// =========================================================================
// Full Textured PBR glTF 2.0 (.glb) Loader + GPU Instanced Batch Renderer
// Supports embedded Albedo, Normal, Metallic/Roughness & Emissive Maps,
// Auto-Loading from assets/models/manifest.json & Drag-and-Drop Hot-Swapping
// =========================================================================
const GLB_UNITS = {};

const DEFAULT_GLB_SCALE = {
  gdi_predator: 2.35, gdi_mammoth: 3.15, gdi_marv: 4.55, gdi_harv: 2.45, gdi_jugg: 2.85, gdi_orca: 2.35, gdi_pitbull: 1.95, gdi_commando: 1.25,
  nod_scorpion: 2.25, nod_flame: 2.45, nod_stealth: 2.15, nod_avatar: 3.10, nod_redeemer: 4.65, nod_venom: 2.25, nod_commando: 1.25,
  scrin_seeker: 2.05, scrin_devourer: 2.55, scrin_tripod: 3.20, scrin_hexapod: 4.70, scrin_stormrider: 2.35, scrin_mastermind: 1.45,
};

class GLBBatch {
  constructor(parts, cap = 32, rotY = 0, yOff = 0) {
    this.parts = parts; // [{ geo, mat }]
    this.cap = cap;
    this.rotY = rotY;
    this.yOff = yOff;
    this.n = 0;
    this.meshes = [];
    this._adj = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
    this._adj.compose(new THREE.Vector3(0, yOff, 0), q, new THREE.Vector3(1, 1, 1));
    this._tmp = new THREE.Matrix4();
    for (const p of parts) {
      const m = new THREE.InstancedMesh(p.geo, p.mat, cap);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
      m.instanceColor.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      m.castShadow = true;
      m.receiveShadow = true;
      m.count = 0;
      R.scene.add(m);
      this.meshes.push(m);
    }
    PartBatch.all.push(this);
  }
  put(mat, flash = 0, tint = null) {
    if (this.n >= this.cap) return;
    const i = this.n++;
    this._tmp.multiplyMatrices(mat, this._adj);
    const r = tint ? tint[0] : (flash > 0.05 ? 1 + flash * 1.4 : 1);
    const g = tint ? tint[1] : (flash > 0.05 ? 1 + flash * 1.15 : 1);
    const b = tint ? tint[2] : (flash > 0.05 ? 1 + flash * 0.85 : 1);
    for (const m of this.meshes) {
      this._tmp.toArray(m.instanceMatrix.array, i * 16);
      const c = m.instanceColor.array;
      c[i * 3] = r; c[i * 3 + 1] = g; c[i * 3 + 2] = b;
    }
  }
  end() {
    for (const m of this.meshes) {
      m.count = this.n;
      m.visible = this.n > 0;
      if (this.n) {
        for (const a of [m.instanceMatrix, m.instanceColor]) {
          a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true;
        }
      }
    }
  }
  makePreviewGroup() {
    const g = new THREE.Group();
    for (const p of this.parts) {
      const m = new THREE.Mesh(p.geo, p.mat);
      m.rotation.y = this.rotY;
      m.position.y = this.yOff;
      g.add(m);
    }
    return g;
  }
  dispose() {
    const idx = PartBatch.all.indexOf(this);
    if (idx >= 0) PartBatch.all.splice(idx, 1);
    for (const m of this.meshes) R.scene.remove(m);
    for (const p of this.parts) {
      if (p.geo) p.geo.dispose();
      if (p.mat) {
        for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) {
          if (p.mat[k]) p.mat[k].dispose();
        }
        p.mat.dispose();
      }
    }
  }
}

async function decodeGLBTexture(bin, json, texIdx, isSRGB) {
  if (texIdx === undefined || !json.textures || !json.textures[texIdx]) return null;
  const tdef = json.textures[texIdx];
  const imgDef = json.images && json.images[tdef.source];
  if (!imgDef || imgDef.bufferView === undefined) return null;
  const bv = json.bufferViews[imgDef.bufferView];
  const off = bin.byteOffset + (bv.byteOffset || 0);
  const slice = new Uint8Array(bin.buffer, off, bv.byteLength);
  const blob = new Blob([slice], { type: imgDef.mimeType || 'image/png' });
  const img = await new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const el = new Image();
    el.onload = () => { URL.revokeObjectURL(url); resolve(el); };
    el.onerror = e => { URL.revokeObjectURL(url); reject(e); };
    el.src = url;
  });
  const tex = new THREE.Texture(img);
  tex.flipY = false;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

async function parseGLBToPBRParts(buf, targetSpan = 2.4) {
  const dv = new DataView(buf);
  if (dv.byteLength < 20 || dv.getUint32(0, true) !== 0x46546C67) throw new Error('Invalid GLB header');
  let off = 12, json = null, bin = null;
  while (off + 8 <= dv.byteLength) {
    const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true);
    off += 8;
    if (type === 0x4E4F534A) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, off, len)));
    else if (type === 0x004E4942) bin = new Uint8Array(buf, off, len);
    off += len;
  }
  if (!json || !bin || !json.meshes) throw new Error('GLB missing meshes');

  const compSize = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
  const typeCount = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
  const bvCache = {};
  const hasMeshopt = (json.bufferViews || []).some(bv => bv.extensions && bv.extensions.EXT_meshopt_compression);
  if (hasMeshopt && typeof MeshoptDecoder !== 'undefined' && MeshoptDecoder.ready) await MeshoptDecoder.ready;
  const getBV = bvIdx => {
    if (bvCache[bvIdx]) return bvCache[bvIdx];
    const bv = json.bufferViews[bvIdx];
    const ext = bv.extensions && bv.extensions.EXT_meshopt_compression;
    if (ext) {
      const src = new Uint8Array(bin.buffer, bin.byteOffset + (ext.byteOffset || 0), ext.byteLength);
      const dst = new Uint8Array(ext.count * ext.byteStride);
      MeshoptDecoder.decodeGltfBuffer(dst, ext.count, ext.byteStride, src, ext.mode, ext.filter || 'NONE');
      bvCache[bvIdx] = { dv: new DataView(dst.buffer, dst.byteOffset, dst.byteLength), base: 0 };
    } else {
      bvCache[bvIdx] = { dv, base: bin.byteOffset + (bv.byteOffset || 0) };
    }
    return bvCache[bvIdx];
  };
  const readAcc = idx => {
    const acc = json.accessors[idx], bv = json.bufferViews[acc.bufferView];
    const { dv: bdv, base: bvBase } = getBV(acc.bufferView);
    const cnt = acc.count, nc = typeCount[acc.type] || 1, cs = compSize[acc.componentType] || 4;
    const stride = bv.byteStride || (nc * cs);
    const base = bvBase + (acc.byteOffset || 0);
    const ct = acc.componentType, norm = !!acc.normalized;
    const nScale = norm ? (ct === 5120 ? 1 / 127 : ct === 5121 ? 1 / 255 : ct === 5122 ? 1 / 32767 : 1 / 65535) : 1;
    const out = new Float32Array(cnt * nc);
    for (let i = 0; i < cnt; i++) {
      const p = base + i * stride;
      for (let j = 0; j < nc; j++) {
        const q = p + j * cs;
        let v = 0;
        if (ct === 5126) v = bdv.getFloat32(q, true);
        else if (ct === 5123) v = bdv.getUint16(q, true);
        else if (ct === 5122) v = bdv.getInt16(q, true);
        else if (ct === 5120) v = bdv.getInt8(q);
        else if (ct === 5121) v = bdv.getUint8(q);
        else if (ct === 5125) v = bdv.getUint32(q, true);
        if (norm) v = ct === 5120 || ct === 5122 ? Math.max(-1, v * nScale) : v * nScale;
        out[i * nc + j] = v;
      }
    }
    return { data: out, count: cnt, nc };
  };
  const readIdx = idx => {
    const acc = json.accessors[idx], bv = json.bufferViews[acc.bufferView];
    const { dv: bdv, base: bvBase } = getBV(acc.bufferView);
    const cnt = acc.count, ct = acc.componentType, cs = compSize[ct] || 2;
    const stride = bv.byteStride || cs;
    const base = bvBase + (acc.byteOffset || 0);
    const out = new Uint32Array(cnt);
    for (let i = 0; i < cnt; i++) {
      const q = base + i * stride;
      out[i] = ct === 5123 ? bdv.getUint16(q, true) : ct === 5125 ? bdv.getUint32(q, true) : bdv.getUint8(q);
    }
    return out;
  };

  // Decode glTF PBR materials with embedded textures (WebP / JPEG / PNG + KHR_texture_transform)
  const texCache = {};
  const getTex = async (texInfo, srgb) => {
    if (!texInfo || texInfo.index === undefined) return null;
    const idx = texInfo.index;
    const tt = texInfo.extensions && texInfo.extensions.KHR_texture_transform;
    const ck = idx + '_' + (srgb ? 's' : 'l') + (tt ? ('_' + JSON.stringify(tt)) : '');
    if (texCache[ck] === undefined) {
      const tex = await decodeGLBTexture(bin, json, idx, srgb);
      if (tex && tt) {
        if (tt.offset) tex.offset.set(tt.offset[0], tt.offset[1]);
        if (tt.scale) tex.repeat.set(tt.scale[0], tt.scale[1]);
        if (tt.rotation) tex.rotation = -tt.rotation;
      }
      texCache[ck] = tex;
    }
    return texCache[ck];
  };
  const matCache = {};
  const getMat = async mi => {
    const key = mi === undefined ? -1 : mi;
    if (matCache[key]) return matCache[key];
    const mt = (mi !== undefined && json.materials) ? json.materials[mi] : null;
    const pbr = (mt && mt.pbrMetallicRoughness) || {};
    const bc = pbr.baseColorFactor || [1, 1, 1, 1];
    const map = pbr.baseColorTexture ? await getTex(pbr.baseColorTexture, true) : null;
    const mrTex = pbr.metallicRoughnessTexture ? await getTex(pbr.metallicRoughnessTexture, false) : null;
    const nrmTex = mt && mt.normalTexture ? await getTex(mt.normalTexture, false) : null;
    const emTex = mt && mt.emissiveTexture ? await getTex(mt.emissiveTexture, true) : null;
    const ef = (mt && mt.emissiveFactor) || (emTex ? [1, 1, 1] : [0, 0, 0]);
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(bc[0], bc[1], bc[2]),
      map,
      roughnessMap: mrTex,
      metalnessMap: mrTex,
      normalMap: nrmTex,
      emissiveMap: emTex,
      emissive: new THREE.Color(ef[0], ef[1], ef[2]),
      emissiveIntensity: emTex ? 2.1 : 1.0,
      roughness: pbr.roughnessFactor !== undefined ? pbr.roughnessFactor : 0.72,
      metalness: pbr.metallicFactor !== undefined ? pbr.metallicFactor : 0.35,
      envMapIntensity: 1.5,
      side: mt && mt.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
    });
    matCache[key] = mat;
    return mat;
  };

  // True indexed BufferGeometry builder grouped by material (zero triangle expansion, ~4x faster & ~50% less VRAM!)
  const buckets = new Map();
  const mat4 = new THREE.Matrix4(), nMat = new THREE.Matrix3();
  const v3 = new THREE.Vector3(), n3 = new THREE.Vector3();
  const gbb = new THREE.Box3();

  const walkNode = (ni, parentM) => {
    const nd = json.nodes[ni]; if (!nd) return;
    const lm = new THREE.Matrix4();
    if (nd.matrix) lm.fromArray(nd.matrix);
    else {
      const tr = nd.translation ? new THREE.Vector3(...nd.translation) : new THREE.Vector3();
      const rq = nd.rotation ? new THREE.Quaternion(...nd.rotation) : new THREE.Quaternion();
      const sc = nd.scale ? new THREE.Vector3(...nd.scale) : new THREE.Vector3(1, 1, 1);
      lm.compose(tr, rq, sc);
    }
    const wm = new THREE.Matrix4().multiplyMatrices(parentM, lm);
    nMat.getNormalMatrix(wm);
    if (nd.mesh !== undefined) {
      const mesh = json.meshes[nd.mesh];
      for (const prim of (mesh.primitives || [])) {
        if (prim.attributes.POSITION === undefined) continue;
        const mi = prim.material !== undefined ? prim.material : -1;
        if (!buckets.has(mi)) buckets.set(mi, { chunks: [], vTotal: 0, iTotal: 0 });
        const bk = buckets.get(mi);
        const pos = readAcc(prim.attributes.POSITION);
        const nrm = prim.attributes.NORMAL !== undefined ? readAcc(prim.attributes.NORMAL) : null;
        const uv = prim.attributes.TEXCOORD_0 !== undefined ? readAcc(prim.attributes.TEXCOORD_0) : null;
        const ind = prim.indices !== undefined ? readIdx(prim.indices) : null;
        const vc = pos.count;
        const P = new Float32Array(vc * 3);
        const N = nrm ? new Float32Array(vc * 3) : null;
        const U = new Float32Array(vc * 2);
        for (let i = 0; i < vc; i++) {
          v3.set(pos.data[i * 3], pos.data[i * 3 + 1], pos.data[i * 3 + 2]).applyMatrix4(wm);
          P[i * 3] = v3.x; P[i * 3 + 1] = v3.y; P[i * 3 + 2] = v3.z;
          gbb.expandByPoint(v3);
          if (nrm) {
            n3.set(nrm.data[i * 3], nrm.data[i * 3 + 1], nrm.data[i * 3 + 2]).applyMatrix3(nMat).normalize();
            N[i * 3] = n3.x; N[i * 3 + 1] = n3.y; N[i * 3 + 2] = n3.z;
          }
          if (uv) { U[i * 2] = uv.data[i * 2]; U[i * 2 + 1] = uv.data[i * 2 + 1]; }
        }
        const ic = ind ? ind.length : vc;
        bk.chunks.push({ P, N, U, ind, vc, ic });
        bk.vTotal += vc;
        bk.iTotal += ic;
      }
    }
    if (nd.children) for (const c of nd.children) walkNode(c, wm);
  };

  const scene = json.scenes && json.scenes[json.scene || 0];
  const roots = scene && scene.nodes ? scene.nodes : json.nodes.map((_, i) => i);
  for (const r of roots) walkNode(r, mat4.identity());

  const sz = new THREE.Vector3(), ctr = new THREE.Vector3();
  gbb.getSize(sz); gbb.getCenter(ctr);
  const span = Math.max(sz.x, sz.y, sz.z, 0.001);
  const sc = targetSpan / span;

  const parts = [];
  for (const [mi, bk] of buckets.entries()) {
    const P = new Float32Array(bk.vTotal * 3);
    const hasN = bk.chunks.every(c => c.N !== null);
    const N = hasN ? new Float32Array(bk.vTotal * 3) : null;
    const U = new Float32Array(bk.vTotal * 2);
    const use16 = bk.vTotal < 65536;
    const I = use16 ? new Uint16Array(bk.iTotal) : new Uint32Array(bk.iTotal);
    let vOff = 0, iOff = 0;
    for (const c of bk.chunks) {
      for (let i = 0; i < c.vc; i++) {
        const d3 = (vOff + i) * 3, s3 = i * 3;
        P[d3]     = (c.P[s3]     - ctr.x) * sc;
        P[d3 + 1] = (c.P[s3 + 1] - gbb.min.y) * sc;
        P[d3 + 2] = (c.P[s3 + 2] - ctr.z) * sc;
      }
      if (hasN) N.set(c.N, vOff * 3);
      U.set(c.U, vOff * 2);
      if (c.ind) {
        for (let i = 0; i < c.ic; i++) I[iOff + i] = c.ind[i] + vOff;
      } else {
        for (let i = 0; i < c.ic; i++) I[iOff + i] = vOff + i;
      }
      vOff += c.vc; iOff += c.ic;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    if (hasN) g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    g.setIndex(new THREE.BufferAttribute(I, 1));
    if (!hasN) g.computeVertexNormals();
    g.computeBoundingBox(); g.computeBoundingSphere();
    const mat = await getMat(mi === -1 ? undefined : mi);
    parts.push({ geo: g, mat });
  }
  return parts;
}

async function applyCustomGLB(key, arrayBuffer, opts = {}) {
  const span = opts.scale || DEFAULT_GLB_SCALE[key] || 2.2;
  const rotY = opts.rotY || 0;
  const yOff = opts.yOff || 0;
  const udef = (typeof UDEF !== 'undefined') ? UDEF[key] : null;
  const cap = (udef && udef.squad > 1) ? 140 : (udef && udef.limit === 1) ? 8 : 40;
  const parts = await parseGLBToPBRParts(arrayBuffer, span);
  if (GLB_UNITS[key]) GLB_UNITS[key].dispose();
  GLB_UNITS[key] = new GLBBatch(parts, cap, rotY, yOff);
  MODEL_OVERRIDES[key] = GLB_UNITS[key];
  if (typeof markPortraitDirty === 'function') markPortraitDirty(key);
  else if (typeof refreshUnitPortrait === 'function') refreshUnitPortrait(key);
  return true;
}

const GLB_BUILDINGS = {};

function makeBuildingGLBGroup(key) {
  const b = GLB_BUILDINGS[key];
  const g = new THREE.Group();
  if (!b) return g;
  for (const p of b.parts) {
    const m = new THREE.Mesh(p.geo, p.mat);
    m.rotation.y = b.rotY;
    m.position.y = b.yOff;
    m.castShadow = true;
    m.receiveShadow = true;
    m.userData.sharedGeo = true;
    g.add(m);
  }
  return g;
}

async function applyCustomBuildingGLB(key, arrayBuffer, opts = {}) {
  const span = opts.scale || 5.2;
  const rotY = opts.rotY || 0;
  const yOff = opts.yOff || 0;
  const parts = await parseGLBToPBRParts(arrayBuffer, span);
  if (GLB_BUILDINGS[key]) {
    for (const p of GLB_BUILDINGS[key].parts) {
      if (p.geo) p.geo.dispose();
      if (p.mat) {
        for (const tk of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) {
          if (p.mat[tk]) p.mat[tk].dispose();
        }
        p.mat.dispose();
      }
    }
  }
  GLB_BUILDINGS[key] = { parts, rotY, yOff };
  // Seamlessly hot-swap any already-placed matching buildings in the live match!
  if (typeof G !== 'undefined' && G.buildings && typeof R !== 'undefined' && R.scene) {
    for (const b of G.buildings) {
      if (b.dead || (b.faction + ':' + b.type) !== key) continue;
      const oldG = b.group;
      const ng = makeBuildingGLBGroup(key);
      ng.position.copy(oldG.position);
      ng.rotation.copy(oldG.rotation);
      ng.scale.copy(oldG.scale);
      ng.visible = oldG.visible;
      if (oldG.parent) oldG.parent.add(ng);
      else R.scene.add(ng);
      if (oldG.parent) oldG.parent.remove(oldG);
      oldG.traverse(o => { if (o.geometry && !o.userData.sharedGeo) o.geometry.dispose(); });
      b.group = ng; b.turret = null; b.dish = null;
    }
  }
  if (typeof markPortraitDirty === 'function') markPortraitDirty(key);
  return true;
}

// Persistent Browser Cache API + Faction-First Priority Wave Streaming
let _manifestMeta = null;
let _manifestMetaPromise = null;
let _modelCache = null;
const _inflightGLB = {};
const WAVE1_RE = /(cyard|harv|rifle|militant|buzzer|predator|scorpion|seeker|eng)$/;
const WAVE1_BLDG_RE = /:(cyard|power|refinery|barracks|factory)$/;

async function getManifestMeta() {
  if (_manifestMeta) return _manifestMeta;
  if (_manifestMetaPromise) return _manifestMetaPromise;
  _manifestMetaPromise = (async () => {
    if (location.protocol === 'file:' && !HASH.models) return null;
    try {
      const res = await fetch('assets/models/manifest.json', { cache: 'no-cache' });
      if (!res.ok) return null;
      _manifestMeta = await res.json();
      if (typeof caches !== 'undefined' && location.protocol.startsWith('http')) {
        const cname = 'tw-models-v' + (_manifestMeta.version || 1);
        try {
          _modelCache = await caches.open(cname);
          const allKeys = await caches.keys();
          for (const k of allKeys) if (k.startsWith('tw-models-v') && k !== cname) caches.delete(k);
        } catch (e) {}
      }
      return _manifestMeta;
    } catch (e) { return null; }
  })();
  return _manifestMetaPromise;
}

async function fetchGLBCached(relUrl) {
  const fullUrl = 'assets/models/' + relUrl;
  if (_modelCache) {
    try {
      const hit = await _modelCache.match(fullUrl);
      if (hit) return await hit.arrayBuffer();
    } catch (e) {}
  }
  const r = await fetch(fullUrl);
  if (!r.ok) return null;
  if (_modelCache) {
    try { await _modelCache.put(fullUrl, r.clone()); } catch (e) {}
  }
  return await r.arrayBuffer();
}

function loadOneEntry(kind, key, cfg) {
  const id = kind + ':' + key;
  if (kind === 'unit' && GLB_UNITS[key]) return Promise.resolve(true);
  if (kind === 'bldg' && GLB_BUILDINGS[key]) return Promise.resolve(true);
  if (_inflightGLB[id]) return _inflightGLB[id];
  _inflightGLB[id] = (async () => {
    try {
      const url = typeof cfg === 'string' ? cfg : cfg.file;
      const buf = await fetchGLBCached(url);
      if (!buf) return false;
      const opts = typeof cfg === 'object' ? cfg : {};
      if (kind === 'bldg') await applyCustomBuildingGLB(key, buf, opts);
      else await applyCustomGLB(key, buf, opts);
      return true;
    } catch (e) { return false; }
  })();
  return _inflightGLB[id];
}

function entryFaction(key) {
  if (key.startsWith('gdi')) return 'gdi';
  if (key.startsWith('nod')) return 'nod';
  if (key.startsWith('scrin')) return 'scrin';
  return '';
}

async function ensureFactionModels(factions = null) {
  const man = await getManifestMeta();
  if (!man) return;
  const active = new Set((factions && factions.length) ? factions : ['gdi', 'nod', 'scrin']);
  const wave1 = [], wave2 = [];
  for (const [k, cfg] of Object.entries(man.buildings || {})) {
    if (!active.has(entryFaction(k))) continue;
    if (WAVE1_BLDG_RE.test(k)) wave1.push(['bldg', k, cfg]);
    else wave2.push(['bldg', k, cfg]);
  }
  for (const [k, cfg] of Object.entries(man.units || {})) {
    if (!active.has(entryFaction(k))) continue;
    if (WAVE1_RE.test(k)) wave1.push(['unit', k, cfg]);
    else wave2.push(['unit', k, cfg]);
  }
  await Promise.all(wave1.map(([kind, k, cfg]) => loadOneEntry(kind, k, cfg)));
  await Promise.all(wave2.map(([kind, k, cfg]) => loadOneEntry(kind, k, cfg)));
}

function loadModelManifest(loadAll = false) {
  if (loadAll) return ensureFactionModels(['gdi', 'nod', 'scrin']);
  const facs = (typeof G !== 'undefined' && G.teams && G.teams.length)
    ? [...new Set(G.teams.map(t => t.faction))]
    : ['gdi', 'nod'];
  return ensureFactionModels(facs);
}

function initGLBDropZone() {
  window.addEventListener('dragover', e => { e.preventDefault(); });
  window.addEventListener('drop', async e => {
    e.preventDefault();
    const files = e.dataTransfer && e.dataTransfer.files;
    if (!files || !files.length) return;
    for (const f of files) {
      if (!f.name.toLowerCase().endsWith('.glb')) continue;
      const key = f.name.replace(/\.glb$/i, '').toLowerCase();
      try {
        const buf = await f.arrayBuffer();
        await applyCustomGLB(key, buf);
        evaAlert('Custom 3D model loaded: ' + key, '#56ff88', 'upgrade');
      } catch (err) {
        evaAlert('GLB error (' + f.name + '): ' + err.message, '#ff6248', 'alert');
      }
    }
  });
}
