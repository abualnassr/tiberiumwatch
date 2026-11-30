// =========================================================================
// Live 3D-Rendered Studio Portraits (Real Lit 3D C&C 3 Sidebar Cameos!)
// + Stage 2 Drop-in Custom Model Override Registry
// =========================================================================
const PORTRAITS = {};
const PORTRAIT_DIRTY = {};
const MODEL_OVERRIDES = {};

function markPortraitDirty(key) {
  PORTRAIT_DIRTY[key] = true;
}

function registerCustomModel(key, obj) {
  MODEL_OVERRIDES[key] = obj;
}

function initPortraits() {
  if (!R.renderer) return;
  const PW = 128, PH = 96;
  const rt = new THREE.WebGLRenderTarget(PW, PH, {
    type: THREE.UnsignedByteType, format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true,
  });
  const sc = new THREE.Scene();
  if (R.scene && R.scene.environment) sc.environment = R.scene.environment;
  const hemi = new THREE.HemisphereLight(0xdceaff, 0x483d30, 1.85); sc.add(hemi);
  const key = new THREE.DirectionalLight(0xfff4dc, 3.4); key.position.set(5, 8, 6); sc.add(key);
  const rim = new THREE.DirectionalLight(0x68d4ff, 2.0); rim.position.set(-6, 4, -5); sc.add(rim);
  const cam = new THREE.PerspectiveCamera(34, PW / PH, 0.1, 80);
  const px = new Uint8Array(PW * PH * 4);
  const box3 = new THREE.Box3(), ctr = new THREE.Vector3(), sz = new THREE.Vector3();

  const facRim = { gdi: 0x74d8ff, nod: 0xff4858, scrin: 0xc478ff };
  const facBg = {
    gdi:   ['#3a2e1a', '#10161c'],
    nod:   ['#3a141c', '#100e14'],
    scrin: ['#2c1c46', '#0e1022'],
  };

  function snap(cacheKey, obj, fac, yaw = 0.62) {
    rim.color.setHex(facRim[fac] || 0x74d8ff);
    obj.rotation.y = yaw;
    sc.add(obj);
    obj.updateMatrixWorld(true);
    box3.setFromObject(obj);
    box3.getCenter(ctr);
    box3.getSize(sz);
    const maxDim = Math.max(sz.x, sz.y * 1.12, sz.z, 0.45);
    const dist = maxDim * 1.68;
    cam.position.set(ctr.x + dist * 0.62, ctr.y + dist * 0.46, ctr.z + dist * 0.68);
    // Aim slightly below center so the 3D subject sits proudly in the upper 68% above the label!
    cam.lookAt(ctr.x, ctr.y - maxDim * 0.24, ctr.z);
    cam.updateProjectionMatrix();

    const oldTarget = R.renderer.getRenderTarget();
    const oldClear = new THREE.Color(); R.renderer.getClearColor(oldClear);
    const oldAlpha = R.renderer.getClearAlpha();
    R.renderer.setRenderTarget(rt);
    R.renderer.setClearColor(0x000000, 0);
    R.renderer.clear(true, true, false);
    R.renderer.render(sc, cam);
    R.renderer.readRenderTargetPixels(rt, 0, 0, PW, PH, px);
    R.renderer.setRenderTarget(oldTarget);
    R.renderer.setClearColor(oldClear, oldAlpha);
    sc.remove(obj);

    // Composite onto cached studio canvas with faction gradient backdrop!
    const cv = document.createElement('canvas'); cv.width = PW; cv.height = PH;
    const cx = cv.getContext('2d');
    const bg = facBg[fac] || facBg.gdi;
    const gr = cx.createRadialGradient(PW * 0.5, PH * 0.34, 4, PW * 0.5, PH * 0.48, PW * 0.72);
    gr.addColorStop(0, bg[0]); gr.addColorStop(1, bg[1]);
    cx.fillStyle = gr; cx.fillRect(0, 0, PW, PH);

    // Subtle tactical grid lines in studio background
    cx.strokeStyle = 'rgba(255,255,255,0.055)'; cx.lineWidth = 1;
    for (let y = 10; y < PH; y += 14) { cx.beginPath(); cx.moveTo(0, y); cx.lineTo(PW, y); cx.stroke(); }

    const img = cx.createImageData(PW, PH);
    for (let y = 0; y < PH; y++) {
      const sy = PH - 1 - y;
      for (let x = 0; x < PW; x++) {
        const si = (sy * PW + x) * 4, di = (y * PW + x) * 4;
        const a = px[si + 3];
        if (a > 4) {
          // Gentle gamma + studio punch for crisp miniature readability
          img.data[di]     = Math.min(255, Math.pow(px[si] / 255, 0.72) * 272);
          img.data[di + 1] = Math.min(255, Math.pow(px[si + 1] / 255, 0.72) * 272);
          img.data[di + 2] = Math.min(255, Math.pow(px[si + 2] / 255, 0.72) * 272);
          img.data[di + 3] = a;
        }
      }
    }
    const tmp = document.createElement('canvas'); tmp.width = PW; tmp.height = PH;
    tmp.getContext('2d').putImageData(img, 0, 0);
    cx.drawImage(tmp, 0, 0);
    PORTRAITS[cacheKey] = cv;
  }

  // 1. Render all structures for all 3 factions!
  function renderStructurePortrait(fac, bType) {
    const { group } = buildStructureModel(fac, bType);
    snap(fac + ':' + bType, group, fac, 0.58);
    group.traverse(o => { if (o.geometry && !o.userData.sharedGeo) o.geometry.dispose(); });
  }
  for (const fac of ['gdi', 'nod', 'scrin']) {
    for (const bType of BUILD_ORDER) renderStructurePortrait(fac, bType);
  }

  // 2. Render all units (uses full PBR GLB_UNITS when loaded, else procedural KIT!)
  function renderUnitPortrait(k) {
    if (k.indexOf(':') >= 0) {
      const sp = k.split(':');
      renderStructurePortrait(sp[0], sp[1]);
      return;
    }
    const d = UDEF[k];
    if (!d || d.tab < 0) return;
    let g = null;
    if (typeof GLB_UNITS !== 'undefined' && GLB_UNITS[k]) {
      g = GLB_UNITS[k].makePreviewGroup();
    } else {
      g = new THREE.Group();
      if (d.turret && TURRET_MAP[k]) {
        const [hk, tk, ty] = TURRET_MAP[k];
        if (KIT[hk] && KIT[tk]) {
          g.add(new THREE.Mesh(KIT[hk].mesh.geometry, MAT.world));
          const tm = new THREE.Mesh(KIT[tk].mesh.geometry, MAT.world);
          tm.position.y = ty; tm.rotation.y = 0.28;
          g.add(tm);
        }
      } else if (d.squad && KIT[k]) {
        const cnt = Math.min(3, d.squad);
        const offs = cnt === 1 ? [[0, 0]] : cnt === 2 ? [[-0.24, 0.08], [0.24, -0.08]] : [[0, 0.22], [-0.30, -0.14], [0.30, -0.14]];
        for (const [ox, oz] of offs) {
          const m = new THREE.Mesh(KIT[k].mesh.geometry, MAT.world);
          m.position.set(ox, 0, oz);
          g.add(m);
        }
      } else if (KIT[k]) {
        g.add(new THREE.Mesh(KIT[k].mesh.geometry, MAT.world));
      }
    }
    if (g && g.children.length) snap(k, g, d.faction, d.air ? 0.82 : 0.64);
  }
  for (const k in UDEF) renderUnitPortrait(k);

  initPortraits._snapUnit = renderUnitPortrait;
  initPortraits._rt = rt;
}

function refreshUnitPortrait(key) {
  if (initPortraits._snapUnit) initPortraits._snapUnit(key);
}
function refreshPortrait(key) {
  refreshUnitPortrait(key);
}
