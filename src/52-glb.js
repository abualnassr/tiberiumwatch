// =========================================================================
// Native Zero-Dependency Binary GLB (glTF 2.0) Custom Model Loader
// Supports drag-and-drop hot-swapping of custom .glb models (e.g. gdi_mammoth.glb)
// =========================================================================
function parseGLBToSoupGeometry(buf, targetHeight = 1.4) {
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

  const P = [], N = [], K = [], U = [], S = [];
  const mat4 = new THREE.Matrix4(), v3 = new THREE.Vector3(), n3 = new THREE.Vector3();
  const nMat = new THREE.Matrix3();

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
        const pos = readAcc(prim.attributes.POSITION);
        const nrm = prim.attributes.NORMAL !== undefined ? readAcc(prim.attributes.NORMAL) : null;
        const uv = prim.attributes.TEXCOORD_0 !== undefined ? readAcc(prim.attributes.TEXCOORD_0) : null;
        const col = prim.attributes.COLOR_0 !== undefined ? readAcc(prim.attributes.COLOR_0) : null;
        const ind = prim.indices !== undefined ? readAcc(prim.indices) : null;
        const mt = (prim.material !== undefined && json.materials) ? json.materials[prim.material] : null;
        const pbr = mt && mt.pbrMetallicRoughness ? mt.pbrMetallicRoughness : {};
        const bc = pbr.baseColorFactor || [0.85, 0.85, 0.85, 1];
        const em = mt && mt.emissiveFactor ? Math.max(mt.emissiveFactor[0], mt.emissiveFactor[1], mt.emissiveFactor[2]) : 0;
        const rough = pbr.roughnessFactor !== undefined ? pbr.roughnessFactor : 0.48;
        const layer = (pbr.metallicFactor === undefined || pbr.metallicFactor > 0.25) ? L_STEEL : L_PLAIN;

        const triCount = ind ? Math.floor(ind.count / 3) : Math.floor(pos.count / 3);
        for (let t = 0; t < triCount; t++) {
          const i0 = ind ? ind.data[t * 3] : t * 3;
          const i1 = ind ? ind.data[t * 3 + 1] : t * 3 + 1;
          const i2 = ind ? ind.data[t * 3 + 2] : t * 3 + 2;
          const pts = [i0, i1, i2].map(ix => v3.set(pos.data[ix * 3], pos.data[ix * 3 + 1], pos.data[ix * 3 + 2]).applyMatrix4(wm).clone());
          const fn = new THREE.Vector3().subVectors(pts[1], pts[0]).cross(new THREE.Vector3().subVectors(pts[2], pts[0])).normalize();
          const idxList = [i0, i1, i2];
          for (let j = 0; j < 3; j++) {
            const ix = idxList[j], p = pts[j];
            P.push(p.x, p.y, p.z);
            if (nrm) { n3.set(nrm.data[ix * 3], nrm.data[ix * 3 + 1], nrm.data[ix * 3 + 2]).applyMatrix3(nMat).normalize(); N.push(n3.x, n3.y, n3.z); }
            else N.push(fn.x, fn.y, fn.z);
            if (col) K.push(col.data[ix * col.nc] * bc[0], col.data[ix * col.nc + 1] * bc[1], col.data[ix * col.nc + 2] * bc[2]);
            else K.push(bc[0], bc[1], bc[2]);
            if (uv) U.push(uv.data[ix * 2], uv.data[ix * 2 + 1]);
            else U.push(p.x * 0.35, p.z * 0.35);
            S.push(layer, rough, 0, em);
          }
        }
      }
    }
    if (nd.children) for (const c of nd.children) walkNode(c, wm);
  };

  const scene = json.scenes && json.scenes[json.scene || 0];
  const roots = scene && scene.nodes ? scene.nodes : json.nodes.map((_, i) => i);
  for (const r of roots) walkNode(r, mat4.identity());

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(K), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(U), 2));
  g.setAttribute('aSurf', new THREE.BufferAttribute(new Float32Array(S), 4));
  g.computeBoundingBox();
  const bb = g.boundingBox, sz = new THREE.Vector3(), ctr = new THREE.Vector3();
  bb.getSize(sz); bb.getCenter(ctr);
  const scale = targetHeight / Math.max(sz.x, sz.y, sz.z, 0.001);
  g.translate(-ctr.x, -bb.min.y, -ctr.z);
  g.scale(scale, scale, scale);
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}

function applyCustomGLB(key, arrayBuffer) {
  const batch = KIT[key];
  const targetH = key.includes('mam') || key.includes('avatar') || key.includes('tripod') || key.includes('mcv') ? 2.2 : 1.4;
  const geom = parseGLBToSoupGeometry(arrayBuffer, targetH);
  MODEL_OVERRIDES[key] = geom;
  if (batch && batch.mesh) {
    batch.mesh.geometry.dispose();
    batch.mesh.geometry = geom;
  }
  if (typeof refreshPortrait === 'function') refreshPortrait(key);
  return true;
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
        applyCustomGLB(key, buf);
        evaAlert('Custom 3D model loaded: ' + key, '#56ff88', 'upgrade');
      } catch (err) {
        evaAlert('GLB error (' + f.name + '): ' + err.message, '#ff6248', 'alert');
      }
    }
  });
}
