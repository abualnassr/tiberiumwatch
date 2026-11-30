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
  const readAcc = idx => {
    const acc = json.accessors[idx], bv = json.bufferViews[acc.bufferView];
    const cnt = acc.count, nc = typeCount[acc.type] || 1, cs = compSize[acc.componentType] || 4;
    const stride = bv.byteStride || (nc * cs);
    const base = bin.byteOffset + (bv.byteOffset || 0) + (acc.byteOffset || 0);
    const out = new Float32Array(cnt * nc);
    for (let i = 0; i < cnt; i++) {
      const p = base + i * stride;
      for (let j = 0; j < nc; j++) {
        const q = p + j * cs;
        let v = 0;
        if (acc.componentType === 5126) v = dv.getFloat32(q, true);
        else if (acc.componentType === 5123) v = dv.getUint16(q, true);
        else if (acc.componentType === 5125) v = dv.getUint32(q, true);
        else if (acc.componentType === 5121) v = dv.getUint8(q);
        else if (acc.componentType === 5122) v = dv.getInt16(q, true);
        if (acc.normalized) v /= (acc.componentType === 5121 ? 255 : 65535);
        out[i * nc + j] = v;
      }
    }
    return { data: out, count: cnt, nc };
  };

  // Decode glTF PBR materials with embedded textures
  const texCache = {};
  const getTex = async (idx, srgb) => {
    if (idx === undefined) return null;
    const ck = idx + '_' + (srgb ? 's' : 'l');
    if (texCache[ck] === undefined) texCache[ck] = await decodeGLBTexture(bin, json, idx, srgb);
    return texCache[ck];
  };
  const matCache = {};
  const getMat = async mi => {
    const key = mi === undefined ? -1 : mi;
    if (matCache[key]) return matCache[key];
    const mt = (mi !== undefined && json.materials) ? json.materials[mi] : null;
    const pbr = (mt && mt.pbrMetallicRoughness) || {};
    const bc = pbr.baseColorFactor || [1, 1, 1, 1];
    const map = pbr.baseColorTexture ? await getTex(pbr.baseColorTexture.index, true) : null;
    const mrTex = pbr.metallicRoughnessTexture ? await getTex(pbr.metallicRoughnessTexture.index, false) : null;
    const nrmTex = mt && mt.normalTexture ? await getTex(mt.normalTexture.index, false) : null;
    const emTex = mt && mt.emissiveTexture ? await getTex(mt.emissiveTexture.index, true) : null;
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

  // Group primitives by material index (zero per-triangle allocations!)
  const buckets = new Map();
  const mat4 = new THREE.Matrix4(), nMat = new THREE.Matrix3();
  const p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), p2 = new THREE.Vector3();
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), fn = new THREE.Vector3(), n3 = new THREE.Vector3();
  const pts = [p0, p1, p2];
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
        if (!buckets.has(mi)) buckets.set(mi, { P: [], N: [], U: [] });
        const bk = buckets.get(mi);
        const pos = readAcc(prim.attributes.POSITION);
        const nrm = prim.attributes.NORMAL !== undefined ? readAcc(prim.attributes.NORMAL) : null;
        const uv = prim.attributes.TEXCOORD_0 !== undefined ? readAcc(prim.attributes.TEXCOORD_0) : null;
        const ind = prim.indices !== undefined ? readAcc(prim.indices) : null;
        const triCount = ind ? Math.floor(ind.count / 3) : Math.floor(pos.count / 3);
        for (let t = 0; t < triCount; t++) {
          const i0 = ind ? ind.data[t * 3] : t * 3;
          const i1 = ind ? ind.data[t * 3 + 1] : t * 3 + 1;
          const i2 = ind ? ind.data[t * 3 + 2] : t * 3 + 2;
          p0.set(pos.data[i0 * 3], pos.data[i0 * 3 + 1], pos.data[i0 * 3 + 2]).applyMatrix4(wm);
          p1.set(pos.data[i1 * 3], pos.data[i1 * 3 + 1], pos.data[i1 * 3 + 2]).applyMatrix4(wm);
          p2.set(pos.data[i2 * 3], pos.data[i2 * 3 + 1], pos.data[i2 * 3 + 2]).applyMatrix4(wm);
          if (!nrm) { e1.subVectors(p1, p0); e2.subVectors(p2, p0); fn.crossVectors(e1, e2).normalize(); }
          const idxList = [i0, i1, i2];
          for (let j = 0; j < 3; j++) {
            const ix = idxList[j], p = pts[j];
            bk.P.push(p.x, p.y, p.z);
            if (nrm) { n3.set(nrm.data[ix * 3], nrm.data[ix * 3 + 1], nrm.data[ix * 3 + 2]).applyMatrix3(nMat).normalize(); bk.N.push(n3.x, n3.y, n3.z); }
            else bk.N.push(fn.x, fn.y, fn.z);
            if (uv) bk.U.push(uv.data[ix * 2], uv.data[ix * 2 + 1]);
            else bk.U.push(0, 0);
          }
        }
      }
    }
    if (nd.children) for (const c of nd.children) walkNode(c, wm);
  };

  const scene = json.scenes && json.scenes[json.scene || 0];
  const roots = scene && scene.nodes ? scene.nodes : json.nodes.map((_, i) => i);
  for (const r of roots) walkNode(r, mat4.identity());

  // Compute global bounding box across all buckets for unified centering + scaling
  const gbb = new THREE.Box3();
  const pt = new THREE.Vector3();
  for (const bk of buckets.values()) {
    for (let i = 0; i < bk.P.length; i += 3) gbb.expandByPoint(pt.set(bk.P[i], bk.P[i + 1], bk.P[i + 2]));
  }
  const sz = new THREE.Vector3(), ctr = new THREE.Vector3();
  gbb.getSize(sz); gbb.getCenter(ctr);
  const span = Math.max(sz.x, sz.y, sz.z, 0.001);
  const sc = targetSpan / span;

  const parts = [];
  for (const [mi, bk] of buckets.entries()) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(bk.P), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(bk.N), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(bk.U), 2));
    g.translate(-ctr.x, -gbb.min.y, -ctr.z);
    g.scale(sc, sc, sc);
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

let _manifestPromise = null;
function loadModelManifest() {
  if (_manifestPromise) return _manifestPromise;
  _manifestPromise = (async () => {
    if (location.protocol === 'file:' && !HASH.models) return;
    try {
      const res = await fetch('assets/models/manifest.json', { cache: 'no-cache' });
      if (!res.ok) return;
      const man = await res.json();
      const unitEntries = Object.entries(man.units || {});
      const bldgEntries = Object.entries(man.buildings || {});
      await Promise.all([
        ...unitEntries.map(async ([key, cfg]) => {
          if (GLB_UNITS[key]) return;
          try {
            const url = typeof cfg === 'string' ? cfg : cfg.file;
            const r = await fetch('assets/models/' + url);
            if (!r.ok) return;
            const buf = await r.arrayBuffer();
            await applyCustomGLB(key, buf, typeof cfg === 'object' ? cfg : {});
          } catch (e) {}
        }),
        ...bldgEntries.map(async ([key, cfg]) => {
          if (GLB_BUILDINGS[key]) return;
          try {
            const url = typeof cfg === 'string' ? cfg : cfg.file;
            const r = await fetch('assets/models/' + url);
            if (!r.ok) return;
            const buf = await r.arrayBuffer();
            await applyCustomBuildingGLB(key, buf, typeof cfg === 'object' ? cfg : {});
          } catch (e) {}
        }),
      ]);
    } catch (e) {}
  })();
  return _manifestPromise;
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
