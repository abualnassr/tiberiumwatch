class PartBatch {
  constructor(build, cap, o = {}) {
    const S = new Soup(); build(S); const geo = S.build();
    this.cap = cap; this.n = 0;
    const m = this.mesh = new THREE.InstancedMesh(geo, MAT.inst, cap);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.flash = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1);
    this.flash.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aFlash', this.flash);
    m.frustumCulled = false; m.castShadow = o.shadow !== false; m.receiveShadow = true; m.count = 0;
    R.scene.add(m); PartBatch.all.push(this);
  }
  put(mat, flash = 0, tint = null) {
    if (this.n >= this.cap) return;
    const i = this.n++;
    mat.toArray(this.mesh.instanceMatrix.array, i * 16);
    const c = this.mesh.instanceColor.array;
    if (tint) { c[i * 3] = tint[0]; c[i * 3 + 1] = tint[1]; c[i * 3 + 2] = tint[2]; }
    else { c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = 1; }
    this.flash.array[i] = flash;
  }
  end() {
    const m = this.mesh; m.count = this.n; m.visible = this.n > 0;
    if (this.n) {
      for (const a of [m.instanceMatrix, m.instanceColor, this.flash]) {
        a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true;
      }
    }
  }
}
PartBatch.all = [];
function beginParts() { for (const b of PartBatch.all) b.n = 0; }
function endParts() { for (const b of PartBatch.all) b.end(); }

const KIT = {};
function initKits() {
  // Glowing Tiberium Crystal Clusters (Green & Blue)
  KIT.tibG = new PartBatch(S => {
    S.shard(0.16, 0.92, 0, 0.42, 0, COL.tibG, { emis: 0.55, r: [0.06, 0.2, -0.05] });
    S.shard(0.12, 0.68, 0.16, 0.30, 0.11, COL.tibG, { emis: 0.48, r: [0.24, 1.1, -0.22] });
    S.shard(0.11, 0.62, -0.15, 0.27, 0.08, COL.tibGD, { emis: 0.42, r: [-0.22, 2.3, 0.26] });
    S.shard(0.10, 0.52, 0.04, 0.22, -0.17, COL.tibG, { emis: 0.5, r: [-0.3, 0.7, -0.12] });
  }, 160, { shadow: false });

  KIT.tibB = new PartBatch(S => {
    S.shard(0.17, 1.12, 0, 0.52, 0, COL.tibB, { emis: 0.68, r: [-0.04, 0.4, 0.06] });
    S.shard(0.12, 0.78, 0.17, 0.35, -0.08, COL.tibB, { emis: 0.58, r: [0.22, 1.4, -0.24] });
    S.shard(0.11, 0.70, -0.15, 0.32, 0.12, COL.tibBD, { emis: 0.48, r: [-0.26, 2.6, 0.18] });
    S.shard(0.09, 0.55, -0.04, 0.24, -0.18, COL.tibB, { emis: 0.6, r: [-0.32, 0.2, -0.1] });
  }, 120, { shadow: false });

  // Helper for detailed tracked vehicle hulls with armored side skirts & roadwheels
  const tracks = (S, w, h, l, c = COL.steelD, skirt = null) => {
    for (const s of [-1, 1]) {
      S.box(w * 0.26, h, l, s * w * 0.42, h * 0.5, 0, c, { l: L_STEEL, rough: 0.72 });
      for (const z of [-l * 0.36, -l * 0.12, l * 0.12, l * 0.36]) S.cyl(h * 0.44, w * 0.28, s * w * 0.42, h * 0.44, z, COL.black, { n: 8, r: [0, 0, HPI] });
      if (skirt) S.box(w * 0.08, h * 0.62, l * 0.96, s * (w * 0.54), h * 0.64, 0, skirt, { l: L_STEEL, rough: 0.48 });
    }
  };

  // --- GDI UNITS ---
  KIT.gdi_harv = new PartBatch(S => {
    tracks(S, 1.18, 0.34, 1.62, COL.steelD, COL.gdiB);
    S.box(0.88, 0.44, 1.32, 0, 0.48, -0.10, COL.gdiA, { l: L_STEEL, rough: 0.45 });
    S.box(0.78, 0.36, 0.50, 0, 0.76, 0.40, COL.gdiB, { l: L_STEEL, rough: 0.42 });
    S.box(0.64, 0.16, 0.09, 0, 0.80, 0.66, COL.gdiGlow, { l: L_PLAIN, emis: 0.75, jit: 0 });
    S.box(0.96, 0.20, 0.32, 0, 0.24, 0.88, COL.hazard, { l: L_HAZARD, jit: 0 });
    for (const sx of [-0.36, 0.36]) S.box(0.10, 0.08, 0.08, sx, 0.52, 0.70, COL.gdiWarm, { emis: 1.0, jit: 0 });
    S.box(0.74, 0.30, 0.76, 0, 0.76, -0.34, COL.tibG, { l: L_CRYSTAL, emis: 0.55, jit: 0 });
    for (const sx of [-0.40, 0.40]) S.cyl(0.06, 0.48, sx, 0.86, -0.72, COL.steelL, { n: 6, l: L_STEEL });
  }, 24);

  KIT.gdi_rifle = new PartBatch(S => {
    for (const sx of [-0.06, 0.06]) S.box(0.08, 0.26, 0.11, sx, 0.13, 0, COL.gdiB, { l: L_PLAIN });
    S.box(0.24, 0.28, 0.16, 0, 0.40, 0, COL.gdiA, { l: L_STEEL });
    for (const sx of [-0.15, 0.15]) S.box(0.08, 0.14, 0.12, sx, 0.46, 0, COL.gdiTrim, { l: L_STEEL });
    S.box(0.16, 0.22, 0.10, 0, 0.42, -0.12, COL.steelD, { l: L_STEEL });
    S.sph(0.10, 0, 0.63, 0, COL.gdiTrim, { w: 8, h: 6, smooth: false });
    S.box(0.11, 0.055, 0.06, 0, 0.63, 0.08, COL.gdiGlow, { emis: 0.75, jit: 0 });
    S.box(0.05, 0.065, 0.40, 0.13, 0.42, 0.20, COL.steelL, { l: L_STEEL });
  }, 140, { shadow: false });

  KIT.gdi_missile = new PartBatch(S => {
    for (const sx of [-0.06, 0.06]) S.box(0.085, 0.26, 0.11, sx, 0.13, 0, COL.gdiB, { l: L_PLAIN });
    S.box(0.26, 0.30, 0.18, 0, 0.42, 0, COL.gdiA, { l: L_STEEL });
    S.box(0.18, 0.24, 0.12, 0, 0.44, -0.14, COL.gdiB, { l: L_STEEL });
    S.sph(0.10, 0, 0.65, 0, COL.steelL, { w: 8, h: 6, smooth: false });
    S.box(0.11, 0.05, 0.06, 0, 0.65, 0.08, COL.gdiGlow, { emis: 0.7, jit: 0 });
    S.cyl(0.065, 0.64, 0.17, 0.55, 0.10, COL.gdiTrim, { n: 7, r: [HPI, 0, 0], l: L_STEEL });
    S.cyl(0.08, 0.08, 0.17, 0.55, 0.42, COL.steelD, { n: 7, r: [HPI, 0, 0], l: L_STEEL });
  }, 100, { shadow: false });

  KIT.gdi_pitbull_hull = new PartBatch(S => {
    S.box(0.72, 0.28, 1.12, 0, 0.32, 0, COL.gdiA, { l: L_STEEL, rough: 0.45 });
    S.box(0.62, 0.14, 0.34, 0, 0.36, 0.54, COL.gdiB, { l: L_STEEL, r: [0.32, 0, 0] });
    S.box(0.56, 0.24, 0.48, 0, 0.52, 0.08, COL.gdiB, { l: L_STEEL });
    S.box(0.48, 0.12, 0.07, 0, 0.54, 0.34, COL.gdiGlow, { emis: 0.8, jit: 0 });
    for (const sx of [-0.26, 0.26]) S.box(0.09, 0.07, 0.06, sx, 0.34, 0.62, COL.gdiWarm, { emis: 1.0, jit: 0 });
    S.cyl(0.018, 0.52, -0.28, 0.72, -0.42, COL.steelL, { n: 5 });
    for (const sx of [-0.40, 0.40]) for (const sz of [-0.36, 0.36]) S.cyl(0.18, 0.14, sx, 0.18, sz, COL.black, { n: 9, r: [0, 0, HPI] });
  }, 40);
  KIT.gdi_pitbull_tur = new PartBatch(S => {
    S.box(0.40, 0.22, 0.40, 0, 0.12, -0.05, COL.steel, { l: L_STEEL });
    S.box(0.24, 0.08, 0.14, 0, 0.25, -0.08, COL.gdiGlow, { emis: 0.8, jit: 0 });
    for (const sx of [-0.11, 0.11]) S.cyl(0.048, 0.44, sx, 0.14, 0.18, COL.gdiTrim, { n: 7, r: [HPI, 0, 0], l: L_STEEL });
  }, 40, { shadow: false });

  KIT.gdi_pred_hull = new PartBatch(S => {
    tracks(S, 1.12, 0.32, 1.50, COL.steelD, COL.gdiB);
    S.box(0.80, 0.34, 1.32, 0, 0.38, 0, COL.gdiA, { l: L_STEEL, rough: 0.44 });
    // Sloped front glacis + reactive armor + dual headlights!
    S.box(0.74, 0.18, 0.38, 0, 0.40, 0.68, COL.gdiB, { l: L_STEEL, r: [0.38, 0, 0] });
    for (const sx of [-0.30, 0.30]) S.box(0.10, 0.07, 0.07, sx, 0.46, 0.74, COL.gdiWarm, { emis: 1.0, jit: 0 });
    S.box(0.62, 0.12, 0.32, 0, 0.56, -0.46, COL.steelD, { l: L_STEEL });
    for (const sx of [-0.22, 0.22]) S.cyl(0.055, 0.28, sx, 0.52, -0.66, COL.steelL, { n: 6, r: [HPI, 0, 0], l: L_STEEL });
  }, 50);
  KIT.gdi_pred_tur = new PartBatch(S => {
    S.box(0.62, 0.28, 0.72, 0, 0.15, -0.04, COL.gdiA, { l: L_STEEL, rough: 0.40 });
    S.box(0.46, 0.12, 0.42, 0, 0.32, -0.10, COL.gdiTrim, { l: L_STEEL });
    S.box(0.28, 0.12, 0.16, 0, 0.18, 0.36, COL.gdiB, { l: L_STEEL });
    S.cyl(0.06, 1.04, 0, 0.17, 0.76, COL.steelL, { n: 8, r: [HPI, 0, 0], l: L_STEEL });
    S.cyl(0.088, 0.16, 0, 0.17, 1.24, COL.steelD, { n: 8, r: [HPI, 0, 0], l: L_STEEL });
    S.cyl(0.015, 0.55, -0.26, 0.52, -0.28, COL.steelL, { n: 5 });
  }, 50, { shadow: false });

  KIT.gdi_mam_hull = new PartBatch(S => {
    // Iconic Quad heavy armored treads + side skirts!
    for (const sx of [-0.74, 0.74]) for (const sz of [-0.54, 0.54]) {
      S.box(0.40, 0.40, 0.80, sx, 0.21, sz, COL.steelD, { l: L_STEEL });
      S.box(0.44, 0.10, 0.84, sx, 0.44, sz, COL.gdiB, { l: L_STEEL });
      S.box(0.08, 0.24, 0.76, sx + (sx > 0 ? 0.22 : -0.22), 0.28, sz, COL.gdiA, { l: L_STEEL });
    }
    S.box(1.22, 0.46, 1.72, 0, 0.50, 0, COL.gdiA, { l: L_STEEL, rough: 0.42 });
    S.box(1.02, 0.24, 0.46, 0, 0.44, 0.94, COL.hazard, { l: L_HAZARD, r: [0.32, 0, 0], jit: 0 });
    for (const sx of [-0.42, 0.42]) S.box(0.14, 0.09, 0.08, sx, 0.56, 0.96, COL.gdiWarm, { emis: 1.0, jit: 0 });
    S.box(0.92, 0.16, 0.44, 0, 0.74, -0.62, COL.steelD, { l: L_STEEL });
  }, 24);
  KIT.gdi_mam_tur = new PartBatch(S => {
    S.box(1.02, 0.38, 1.12, 0, 0.19, -0.06, COL.gdiA, { l: L_STEEL, rough: 0.38 });
    S.box(0.72, 0.16, 0.68, 0, 0.42, -0.14, COL.gdiTrim, { l: L_STEEL });
    S.box(0.28, 0.10, 0.10, 0, 0.44, 0.24, COL.gdiGlow, { emis: 0.85, jit: 0 });
    for (const sx of [-0.24, 0.24]) {
      S.cyl(0.075, 1.38, sx, 0.21, 1.04, COL.steelL, { n: 8, r: [HPI, 0, 0], l: L_STEEL });
      S.cyl(0.105, 0.18, sx, 0.21, 1.68, COL.steelD, { n: 8, r: [HPI, 0, 0], l: L_STEEL });
    }
    for (const sx of [-0.66, 0.66]) {
      S.box(0.32, 0.32, 0.56, sx, 0.28, -0.08, COL.gdiB, { l: L_STEEL });
      S.box(0.22, 0.20, 0.07, sx, 0.28, 0.22, COL.gdiWarm, { emis: 0.75, jit: 0 });
    }
    S.cyl(0.018, 0.68, -0.38, 0.68, -0.42, COL.steelL, { n: 5 });
  }, 24, { shadow: false });

  KIT.gdi_orca = new PartBatch(S => {
    S.box(0.48, 0.34, 1.46, 0, 0, 0, COL.gdiA, { l: L_STEEL, rough: 0.38 });
    S.box(0.40, 0.24, 0.54, 0, 0.08, 0.62, COL.gdiGlow, { emis: 0.8, jit: 0 });
    S.box(1.48, 0.09, 0.40, 0, 0.06, -0.10, COL.gdiB, { l: L_STEEL });
    for (const sx of [-0.68, 0.68]) {
      S.cyl(0.26, 0.38, sx, 0, -0.08, COL.steelD, { n: 10, l: L_STEEL });
      S.cyl(0.18, 0.08, sx, -0.18, -0.08, COL.gdiGlow, { n: 10, emis: 1.05, jit: 0 });
      S.box(0.14, 0.14, 0.44, sx * 0.56, -0.14, 0.24, COL.gdiTrim, { l: L_STEEL });
    }
    S.box(0.11, 0.40, 0.48, 0, 0.18, -0.70, COL.gdiTrim, { l: L_STEEL });
  }, 28);

  // --- NEW GDI UNITS (Zone Troopers, Engineer, Juggernaut Walker, Surveyor, MCV) ---
  KIT.gdi_zone = new PartBatch(S => {
    // Bulky GDI Exo-Armor + Jumpjet Pack + Rail Rifle!
    for (const sx of [-0.08, 0.08]) S.box(0.10, 0.28, 0.14, sx, 0.14, 0, COL.gdiB, { l: L_STEEL });
    S.box(0.32, 0.34, 0.22, 0, 0.44, 0, COL.gdiA, { l: L_STEEL });
    S.box(0.24, 0.26, 0.14, 0, 0.48, -0.15, COL.steelD, { l: L_STEEL });
    for (const sx of [-0.08, 0.08]) S.cyl(0.045, 0.18, sx, 0.36, -0.18, COL.gdiGlow, { n: 6, emis: 0.9, jit: 0 });
    S.sph(0.11, 0, 0.68, 0, COL.gdiTrim, { w: 6, h: 4, smooth: false });
    S.box(0.13, 0.06, 0.08, 0, 0.68, 0.08, COL.gdiGlow, { emis: 0.95, jit: 0 });
    S.box(0.07, 0.08, 0.48, 0.16, 0.46, 0.22, COL.steelL, { l: L_STEEL });
    S.box(0.05, 0.04, 0.26, 0.16, 0.48, 0.34, COL.gdiGlow, { emis: 0.85, jit: 0 });
  }, 80, { shadow: false });

  KIT.gdi_eng = new PartBatch(S => {
    S.box(0.16, 0.25, 0.12, 0, 0.13, 0, COL.steelD, { l: L_PLAIN });
    S.box(0.24, 0.26, 0.16, 0, 0.38, 0, COL.white, { l: L_PLAIN });
    S.box(0.16, 0.20, 0.12, 0, 0.40, -0.12, COL.hazard, { l: L_HAZARD, jit: 0 });
    S.sph(0.10, 0, 0.60, 0, COL.hazard, { w: 6, h: 4, smooth: false });
    S.box(0.10, 0.05, 0.06, 0, 0.60, 0.08, COL.gdiGlow, { emis: 0.6, jit: 0 });
  }, 40, { shadow: false });

  KIT.gdi_jugg_hull = new PartBatch(S => {
    // Towering bipedal Juggernaut artillery walker legs!
    for (const sx of [-0.52, 0.52]) {
      S.box(0.32, 0.16, 0.56, sx, 0.08, 0.08, COL.steelD, { l: L_STEEL });
      S.box(0.20, 0.68, 0.22, sx, 0.46, -0.12, COL.gdiB, { l: L_STEEL, r: [0.28, 0, 0] });
      S.box(0.22, 0.66, 0.24, sx, 0.96, 0.04, COL.gdiA, { l: L_STEEL, r: [-0.26, 0, 0] });
    }
    S.box(0.92, 0.26, 0.54, 0, 1.24, 0, COL.steelD, { l: L_STEEL });
  }, 24);
  KIT.gdi_jugg_tur = new PartBatch(S => {
    S.box(0.96, 0.58, 1.05, 0, 0.30, -0.05, COL.gdiA, { l: L_STEEL, rough: 0.48 });
    S.box(0.62, 0.20, 0.44, 0, 0.32, 0.48, COL.gdiGlow, { emis: 0.75, jit: 0 });
    // Iconic TRIPLE heavy artillery cannons!
    for (const sx of [-0.26, 0, 0.26]) {
      S.cyl(0.068, 1.55, sx, 0.50, 0.85, COL.steelL, { n: 6, r: [HPI - 0.18, 0, 0], l: L_STEEL });
    }
    S.box(0.76, 0.24, 0.36, 0, 0.64, -0.24, COL.gdiTrim, { l: L_STEEL });
  }, 24, { shadow: false });

  KIT.gdi_surveyor = new PartBatch(S => {
    for (const sx of [-0.46, 0.46]) for (const sz of [-0.46, 0, 0.46]) S.cyl(0.18, 0.14, sx, 0.18, sz, COL.black, { n: 7, r: [0, 0, HPI] });
    S.box(0.84, 0.36, 1.28, 0, 0.40, 0, COL.gdiA, { l: L_STEEL });
    S.box(0.66, 0.26, 0.52, 0, 0.68, 0.28, COL.gdiB, { l: L_STEEL });
    S.box(0.54, 0.12, 0.08, 0, 0.70, 0.56, COL.gdiGlow, { emis: 0.75, jit: 0 });
    S.cyl(0.08, 0.85, 0, 0.96, -0.32, COL.hazard, { n: 6, l: L_HAZARD });
    S.sph(0.14, 0, 1.42, -0.32, COL.gdiGlow, { emis: 1.0, jit: 0 });
  }, 16);

  KIT.gdi_mcv = new PartBatch(S => {
    tracks(S, 1.42, 0.38, 2.05, COL.steelD);
    S.box(1.16, 0.58, 1.82, 0, 0.60, 0, COL.gdiA, { l: L_STEEL });
    S.box(0.92, 0.36, 0.62, 0, 0.98, 0.48, COL.gdiB, { l: L_STEEL });
    S.box(0.78, 0.16, 0.10, 0, 1.02, 0.82, COL.gdiGlow, { emis: 0.85, jit: 0 });
    S.box(0.96, 0.28, 0.88, 0, 0.96, -0.40, COL.hazard, { l: L_HAZARD, jit: 0 });
  }, 12);

  // --- NOD UNITS ---
  KIT.nod_harv = new PartBatch(S => {
    tracks(S, 1.14, 0.34, 1.56, COL.black, COL.nodB);
    S.box(0.86, 0.42, 1.28, 0, 0.46, -0.10, COL.nodA, { l: L_STEEL, rough: 0.42 });
    S.box(0.76, 0.30, 0.50, 0, 0.72, 0.38, COL.nodB, { l: L_STEEL });
    S.box(0.60, 0.13, 0.09, 0, 0.74, 0.64, COL.nodGlow, { emis: 0.9, jit: 0 });
    S.box(0.92, 0.18, 0.28, 0, 0.24, 0.84, COL.nodTrim, { l: L_STEEL });
    for (const sx of [-0.34, 0.34]) S.box(0.09, 0.08, 0.07, sx, 0.48, 0.68, COL.nodGlow, { emis: 1.0, jit: 0 });
    S.box(0.72, 0.30, 0.72, 0, 0.72, -0.34, COL.tibG, { l: L_CRYSTAL, emis: 0.55, jit: 0 });
    for (const sx of [-0.38, 0.38]) S.cyl(0.055, 0.44, sx, 0.82, -0.68, COL.steelL, { n: 6, l: L_STEEL });
  }, 24);

  KIT.nod_militant = new PartBatch(S => {
    for (const sx of [-0.055, 0.055]) S.box(0.075, 0.26, 0.10, sx, 0.13, 0, COL.nodB, { l: L_PLAIN });
    S.box(0.24, 0.28, 0.16, 0, 0.40, 0, COL.nodA, { l: L_STEEL });
    for (const sx of [-0.14, 0.14]) S.box(0.075, 0.13, 0.11, sx, 0.45, 0, COL.nodTrim, { l: L_STEEL });
    S.box(0.14, 0.20, 0.09, 0, 0.40, -0.11, COL.black, { l: L_STEEL });
    S.sph(0.10, 0, 0.62, 0, COL.nodB, { w: 8, h: 6, smooth: false });
    S.box(0.12, 0.05, 0.06, 0, 0.62, 0.08, COL.nodGlow, { emis: 0.95, jit: 0 });
    S.box(0.05, 0.06, 0.38, 0.12, 0.41, 0.19, COL.steelL, { l: L_STEEL });
  }, 160, { shadow: false });

  KIT.nod_rocket = new PartBatch(S => {
    for (const sx of [-0.055, 0.055]) S.box(0.08, 0.26, 0.10, sx, 0.13, 0, COL.nodB, { l: L_PLAIN });
    S.box(0.25, 0.30, 0.17, 0, 0.41, 0, COL.nodA, { l: L_STEEL });
    S.box(0.16, 0.22, 0.11, 0, 0.42, -0.12, COL.nodB, { l: L_STEEL });
    S.sph(0.10, 0, 0.63, 0, COL.nodTrim, { w: 8, h: 6, smooth: false });
    S.box(0.11, 0.045, 0.06, 0, 0.63, 0.08, COL.nodGlow, { emis: 0.9, jit: 0 });
    S.cyl(0.06, 0.60, 0.16, 0.53, 0.09, COL.nodTrim, { n: 7, r: [HPI, 0, 0], l: L_STEEL });
    S.cyl(0.075, 0.08, 0.16, 0.53, 0.39, COL.black, { n: 7, r: [HPI, 0, 0], l: L_STEEL });
  }, 100, { shadow: false });

  KIT.nod_blackhand = new PartBatch(S => {
    // Heavy Black Hand elite pyro troopers!
    for (const sx of [-0.075, 0.075]) S.box(0.105, 0.28, 0.14, sx, 0.14, 0, COL.nodB, { l: L_STEEL });
    S.box(0.32, 0.36, 0.22, 0, 0.45, 0, COL.nodA, { l: L_STEEL });
    for (const sx of [-0.19, 0.19]) S.box(0.10, 0.16, 0.15, sx, 0.54, 0, COL.nodTrim, { l: L_STEEL });
    S.cyl(0.11, 0.34, 0, 0.47, -0.17, COL.nodTrim, { n: 8, l: L_STEEL });
    S.sph(0.11, 0, 0.70, 0, COL.nodB, { w: 8, h: 6, smooth: false });
    S.box(0.13, 0.055, 0.07, 0, 0.70, 0.09, COL.ember, { emis: 1.05, jit: 0 });
    S.cyl(0.055, 0.52, 0.16, 0.45, 0.24, COL.steelL, { n: 7, r: [HPI, 0, 0], l: L_STEEL });
    S.box(0.08, 0.08, 0.08, 0.16, 0.45, 0.52, COL.ember, { emis: 1.2, jit: 0 });
  }, 80, { shadow: false });

  KIT.nod_eng = new PartBatch(S => {
    for (const sx of [-0.055, 0.055]) S.box(0.075, 0.25, 0.10, sx, 0.13, 0, COL.black, { l: L_PLAIN });
    S.box(0.23, 0.27, 0.16, 0, 0.39, 0, COL.nodA, { l: L_STEEL });
    S.box(0.16, 0.22, 0.12, 0, 0.41, -0.12, COL.nodTrim, { l: L_STEEL });
    S.sph(0.098, 0, 0.61, 0, COL.nodB, { w: 8, h: 6, smooth: false });
    S.box(0.11, 0.045, 0.06, 0, 0.61, 0.08, COL.nodGlow, { emis: 0.95, jit: 0 });
  }, 40, { shadow: false });

  KIT.nod_bike = new PartBatch(S => {
    S.box(0.28, 0.30, 1.02, 0, 0.33, 0, COL.nodA, { l: L_STEEL, rough: 0.38 });
    S.box(0.24, 0.14, 0.42, 0, 0.48, 0.24, COL.nodTrim, { l: L_STEEL, r: [0.22, 0, 0] });
    S.box(0.18, 0.09, 0.08, 0, 0.46, 0.50, COL.nodGlow, { emis: 1.0, jit: 0 });
    for (const sz of [-0.38, 0.38]) {
      S.cyl(0.23, 0.15, 0, 0.23, sz, COL.black, { n: 10, r: [0, 0, HPI] });
      S.cyl(0.11, 0.17, 0, 0.23, sz, COL.steelL, { n: 8, r: [0, 0, HPI], l: L_STEEL });
    }
    for (const sx of [-0.24, 0.24]) S.cyl(0.06, 0.46, sx, 0.39, 0.08, COL.nodTrim, { n: 7, r: [HPI, 0, 0], l: L_STEEL });
  }, 48);

  KIT.nod_scorp_hull = new PartBatch(S => {
    tracks(S, 1.06, 0.28, 1.44, COL.black, COL.nodB);
    S.box(0.72, 0.30, 1.24, 0, 0.34, 0, COL.nodA, { l: L_STEEL, rough: 0.38 });
    S.box(0.60, 0.14, 0.36, 0, 0.34, 0.62, COL.nodB, { l: L_STEEL, r: [0.36, 0, 0] });
    // Iconic Scorpion front mandibles + red sensor eyes!
    for (const sx of [-0.38, 0.38]) {
      S.box(0.20, 0.22, 0.50, sx, 0.34, 0.72, COL.nodTrim, { l: L_STEEL });
      S.box(0.09, 0.07, 0.07, sx * 0.72, 0.44, 0.74, COL.nodGlow, { emis: 1.0, jit: 0 });
    }
    // Curved Scorpion tail sting & engine exhaust
    S.box(0.28, 0.30, 0.48, 0, 0.52, -0.46, COL.nodB, { l: L_STEEL, r: [0.42, 0, 0] });
    S.box(0.18, 0.12, 0.18, 0, 0.68, -0.58, COL.nodGlow, { emis: 0.85, jit: 0 });
  }, 50);
  KIT.nod_scorp_tur = new PartBatch(S => {
    S.box(0.50, 0.24, 0.68, 0, 0.15, -0.02, COL.nodA, { l: L_STEEL, rough: 0.36 });
    S.box(0.36, 0.10, 0.36, 0, 0.30, -0.08, COL.nodTrim, { l: L_STEEL });
    S.box(0.24, 0.08, 0.14, 0, 0.32, 0.14, COL.nodGlow, { emis: 0.95, jit: 0 });
    S.cyl(0.052, 0.96, 0, 0.16, 0.70, COL.steelL, { n: 8, r: [HPI, 0, 0], l: L_STEEL });
    S.cyl(0.076, 0.14, 0, 0.16, 1.16, COL.nodB, { n: 8, r: [HPI, 0, 0], l: L_STEEL });
  }, 50, { shadow: false });

  KIT.nod_stealth = new PartBatch(S => {
    // Sleek faceted Nod Stealth Tank with armored side missile pods!
    tracks(S, 1.00, 0.26, 1.40, COL.black, COL.nodB);
    S.cyl(0.72, 0.36, 0, 0.42, 0, COL.nodB, { n: 3, rt: 0.44, l: L_STEEL, rough: 0.32 });
    S.box(0.46, 0.14, 0.72, 0, 0.60, -0.06, COL.nodA, { l: L_STEEL, rough: 0.34 });
    S.box(0.28, 0.08, 0.14, 0, 0.60, 0.30, COL.nodGlow, { emis: 1.05, jit: 0 });
    for (const sx of [-0.46, 0.46]) {
      S.box(0.20, 0.22, 0.56, sx, 0.48, -0.14, COL.nodTrim, { l: L_STEEL });
      S.box(0.14, 0.12, 0.06, sx, 0.48, 0.16, COL.nodGlow, { emis: 0.85, jit: 0 });
    }
    S.box(0.32, 0.10, 0.14, 0, 0.44, -0.66, COL.nodGlow, { emis: 0.75, jit: 0 });
  }, 36);

  KIT.nod_flame_hull = new PartBatch(S => {
    tracks(S, 1.22, 0.36, 1.56, COL.black, COL.nodB);
    S.box(0.90, 0.40, 1.38, 0, 0.44, 0, COL.nodA, { l: L_STEEL, rough: 0.40 });
    S.box(0.76, 0.20, 0.34, 0, 0.38, 0.72, COL.nodTrim, { l: L_STEEL, r: [0.32, 0, 0] });
    for (const sx of [-0.48, 0.48]) {
      S.cyl(0.22, 0.88, sx, 0.66, -0.26, COL.nodTrim, { n: 10, r: [HPI, 0, 0], l: L_STEEL });
      S.cyl(0.24, 0.10, sx, 0.66, -0.02, COL.steelD, { n: 10, r: [HPI, 0, 0], l: L_STEEL });
      S.cyl(0.24, 0.10, sx, 0.66, -0.50, COL.steelD, { n: 10, r: [HPI, 0, 0], l: L_STEEL });
    }
    for (const sx of [-0.30, 0.30]) S.box(0.09, 0.08, 0.06, sx, 0.44, 0.84, COL.ember, { emis: 1.0, jit: 0 });
  }, 30);
  KIT.nod_flame_tur = new PartBatch(S => {
    S.box(0.68, 0.30, 0.68, 0, 0.16, 0, COL.nodB, { l: L_STEEL, rough: 0.38 });
    S.box(0.42, 0.12, 0.36, 0, 0.34, -0.06, COL.nodTrim, { l: L_STEEL });
    for (const sx of [-0.22, 0.22]) {
      S.cyl(0.08, 0.82, sx, 0.17, 0.58, COL.steelL, { n: 8, r: [HPI, 0, 0], l: L_STEEL });
      S.box(0.12, 0.12, 0.10, sx, 0.17, 1.00, COL.ember, { emis: 1.15, jit: 0 });
    }
  }, 30, { shadow: false });

  KIT.nod_avatar_hull = new PartBatch(S => {
    // Colossal Nod Avatar Warmech armored legs, knee guards & hydraulic pelvis!
    for (const sx of [-0.46, 0.46]) {
      S.box(0.34, 0.20, 0.62, sx, 0.10, 0.08, COL.black, { l: L_STEEL });
      S.box(0.18, 0.14, 0.28, sx, 0.12, 0.36, COL.nodTrim, { l: L_STEEL });
      S.box(0.24, 0.80, 0.26, sx, 0.56, -0.06, COL.nodA, { l: L_STEEL, r: [0.18, 0, 0] });
      S.box(0.30, 0.26, 0.30, sx, 0.88, 0.08, COL.nodTrim, { l: L_STEEL });
      S.box(0.28, 0.74, 0.30, sx, 1.16, 0.02, COL.nodB, { l: L_STEEL, r: [-0.14, 0, 0] });
    }
    S.box(0.94, 0.32, 0.56, 0, 1.48, 0, COL.nodTrim, { l: L_STEEL });
    S.box(0.32, 0.18, 0.24, 0, 1.44, 0.26, COL.nodGlow, { emis: 0.9, jit: 0 });
  }, 20);
  KIT.nod_avatar_tur = new PartBatch(S => {
    // Avatar torso, glowing crimson reactor core, menacing horned crest & twin laser arms!
    S.box(1.04, 0.80, 0.74, 0, 0.44, 0, COL.nodA, { l: L_STEEL, rough: 0.36 });
    S.box(0.84, 0.42, 0.28, 0, 0.52, -0.44, COL.nodB, { l: L_STEEL });
    S.sph(0.22, 0, 0.46, 0.36, COL.nodGlow, { emis: 1.3, jit: 0 });
    S.box(0.46, 0.38, 0.48, 0, 1.00, 0.06, COL.nodB, { l: L_STEEL });
    for (const sx of [-0.22, 0.22]) S.box(0.08, 0.26, 0.14, sx, 1.24, 0.04, COL.nodTrim, { l: L_STEEL, r: [0, 0, sx > 0 ? -0.25 : 0.25] });
    S.box(0.34, 0.11, 0.09, 0, 1.02, 0.31, COL.nodGlow, { emis: 1.3, jit: 0 });
    for (const sx of [-0.70, 0.70]) {
      S.box(0.36, 0.42, 0.54, sx, 0.68, 0, COL.nodTrim, { l: L_STEEL });
      S.cyl(0.09, 1.32, sx, 0.48, 0.60, COL.nodB, { n: 8, r: [HPI, 0, 0], l: L_STEEL });
      S.box(0.14, 0.14, 0.14, sx, 0.48, 1.26, COL.nodGlow, { emis: 1.35, jit: 0 });
    }
  }, 20, { shadow: false });

  KIT.nod_venom = new PartBatch(S => {
    S.box(0.44, 0.30, 1.34, 0, 0, 0, COL.nodA, { l: L_STEEL, rough: 0.36 });
    S.box(0.34, 0.18, 0.48, 0, 0.09, 0.48, COL.nodGlow, { emis: 0.95, jit: 0 });
    for (const sx of [-0.62, 0.62]) {
      S.box(0.62, 0.07, 0.52, sx, 0.04, -0.14, COL.nodTrim, { l: L_STEEL, r: [0, 0, sx > 0 ? -0.35 : 0.35] });
      S.cyl(0.045, 0.52, sx * 0.75, -0.06, 0.22, COL.steelL, { n: 6, r: [HPI, 0, 0], l: L_STEEL });
    }
    S.cyl(0.22, 0.18, 0, -0.13, -0.18, COL.nodGlow, { n: 10, emis: 0.95, jit: 0 });
    S.box(0.10, 0.30, 0.34, 0, 0.18, -0.56, COL.nodB, { l: L_STEEL });
  }, 28);

  KIT.nod_emissary = new PartBatch(S => {
    tracks(S, 1.02, 0.30, 1.42, COL.black, COL.nodB);
    S.box(0.84, 0.36, 1.26, 0, 0.42, 0, COL.nodA, { l: L_STEEL });
    S.cyl(0.38, 0.60, 0, 0.80, -0.12, COL.nodB, { n: 4, rt: 0.4, l: L_STEEL });
    S.sph(0.18, 0, 1.20, -0.12, COL.nodGlow, { emis: 1.15, jit: 0 });
  }, 16);

  KIT.nod_mcv = new PartBatch(S => {
    tracks(S, 1.44, 0.38, 2.08, COL.black, COL.nodB);
    S.box(1.16, 0.54, 1.84, 0, 0.58, 0, COL.nodA, { l: L_STEEL });
    S.cyl(0.72, 0.60, 0, 1.10, -0.15, COL.nodB, { n: 4, rt: 0.48, r: [0, PI / 4, 0], l: L_STEEL });
    S.box(0.80, 0.18, 0.11, 0, 0.88, 0.84, COL.nodGlow, { emis: 1.05, jit: 0 });
  }, 12);

  // --- SCRIN ALIEN UNITS ---
  KIT.scrin_harv = new PartBatch(S => {
    // Floating alien biomechanical Tiberium Harvester with glowing plasma ring!
    S.cyl(0.66, 0.38, 0, 0.50, 0.08, COL.scrinA, { n: 8, rt: 0.70, l: L_STEEL, rough: 0.32 });
    S.box(0.60, 0.26, 1.24, 0, 0.48, 0, COL.scrinB, { l: L_STEEL });
    for (const sx of [-0.56, 0.56]) {
      S.box(0.26, 0.16, 0.98, sx, 0.40, 0.18, COL.scrinTrim, { l: L_STEEL });
      S.box(0.10, 0.08, 0.42, sx, 0.44, 0.64, COL.scrinPlasma, { emis: 1.0, jit: 0 });
    }
    S.sph(0.38, 0, 0.72, -0.26, COL.tibG, { emis: 0.85, jit: 0 });
    S.cyl(0.42, 0.09, 0, 0.22, 0, COL.scrinPlasma, { n: 10, emis: 1.0, jit: 0 });
  }, 24);

  KIT.scrin_buzzer = new PartBatch(S => {
    // Swirling razor-blade alien swarm!
    S.cyl(0.26, 0.06, 0, 0.42, 0, COL.scrinTrim, { n: 6, l: L_STEEL });
    S.box(0.50, 0.045, 0.08, 0, 0.44, 0, COL.scrinPlasma, { emis: 1.1, jit: 0 });
    S.box(0.08, 0.045, 0.50, 0, 0.44, 0, COL.scrinGlow, { emis: 1.1, jit: 0 });
  }, 160, { shadow: false });

  KIT.scrin_disint = new PartBatch(S => {
    // Quad-leg alien Disintegrator cutting trooper
    for (const sx of [-0.11, 0.11]) S.box(0.075, 0.28, 0.11, sx, 0.14, 0, COL.scrinB, { l: L_STEEL });
    S.box(0.26, 0.30, 0.24, 0, 0.42, 0, COL.scrinA, { l: L_STEEL });
    S.sph(0.12, 0, 0.62, 0.05, COL.scrinPlasma, { emis: 1.1, jit: 0 });
    S.cyl(0.05, 0.46, 0.11, 0.45, 0.24, COL.scrinTrim, { n: 6, r: [HPI, 0, 0], l: L_STEEL });
  }, 110, { shadow: false });

  KIT.scrin_shock = new PartBatch(S => {
    // Heavy alien Shock Trooper with twin plasma arcs
    for (const sx of [-0.10, 0.10]) S.box(0.115, 0.28, 0.15, sx, 0.14, 0, COL.scrinB, { l: L_STEEL });
    S.box(0.34, 0.38, 0.26, 0, 0.47, 0, COL.scrinA, { l: L_STEEL });
    S.shard(0.14, 0.38, 0, 0.76, -0.06, COL.scrinGlow, { emis: 1.2, jit: 0 });
    for (const sx of [-0.20, 0.20]) S.cyl(0.055, 0.46, sx, 0.47, 0.22, COL.scrinPlasma, { n: 7, r: [HPI, 0, 0], emis: 1.0, jit: 0 });
  }, 80, { shadow: false });

  KIT.scrin_eng = new PartBatch(S => {
    // Assimilator floating alien probe
    S.sph(0.20, 0, 0.44, 0, COL.scrinA, { w: 8, h: 6 });
    S.cyl(0.26, 0.07, 0, 0.44, 0, COL.scrinPlasma, { n: 10, emis: 1.1, jit: 0 });
    S.shard(0.09, 0.32, 0, 0.72, 0, COL.scrinGlow, { emis: 1.2, jit: 0 });
  }, 40, { shadow: false });

  KIT.scrin_seeker = new PartBatch(S => {
    // Sleek alien hover-crescent Seeker tank with plasma mandibles!
    S.cyl(0.60, 0.26, 0, 0.44, -0.04, COL.scrinA, { n: 8, rt: 0.64, l: L_STEEL, rough: 0.32 });
    for (const sx of [-0.46, 0.46]) {
      S.box(0.22, 0.20, 0.96, sx, 0.42, 0.26, COL.scrinTrim, { l: L_STEEL });
      S.box(0.10, 0.10, 0.26, sx, 0.42, 0.74, COL.scrinPlasma, { emis: 1.1, jit: 0 });
    }
    S.sph(0.24, 0, 0.58, 0.04, COL.scrinPlasma, { emis: 1.15, jit: 0 });
    S.shard(0.14, 0.36, 0, 0.74, -0.26, COL.scrinGlow, { emis: 1.05, jit: 0 });
    S.cyl(0.38, 0.07, 0, 0.20, 0, COL.scrinGlow, { n: 10, emis: 1.0, jit: 0 });
  }, 48);

  KIT.scrin_devourer_hull = new PartBatch(S => {
    // Heavy hovering alien Devourer tank with bio-carapace mandibles
    S.cyl(0.82, 0.36, 0, 0.46, 0, COL.scrinB, { n: 8, rt: 0.76, l: L_STEEL, rough: 0.34 });
    for (const sx of [-0.60, 0.60]) {
      S.box(0.28, 0.26, 1.34, sx, 0.46, 0.12, COL.scrinA, { l: L_STEEL });
      S.box(0.12, 0.12, 0.38, sx, 0.52, 0.76, COL.scrinGlow, { emis: 1.05, jit: 0 });
    }
    S.cyl(0.52, 0.09, 0, 0.20, 0, COL.scrinPlasma, { n: 10, emis: 1.0, jit: 0 });
  }, 40);
  KIT.scrin_devourer_tur = new PartBatch(S => {
    S.box(0.68, 0.32, 0.88, 0, 0.19, -0.05, COL.scrinA, { l: L_STEEL, rough: 0.32 });
    S.shard(0.20, 0.54, 0, 0.48, -0.18, COL.scrinGlow, { emis: 1.2, jit: 0 });
    S.cyl(0.09, 1.12, 0, 0.23, 0.72, COL.scrinPlasma, { n: 8, r: [HPI, 0, 0], emis: 1.0, jit: 0 });
    S.sph(0.14, 0, 0.23, 1.26, COL.scrinGlow, { emis: 1.25, jit: 0 });
  }, 40, { shadow: false });

  KIT.scrin_tripod_hull = new PartBatch(S => {
    // Iconic 3-legged towering ANNIHILATOR TRIPOD with armored knee plates!
    for (let k = 0; k < 3; k++) {
      const a = k * TAU / 3 + PI / 6;
      const cx = Math.cos(a), cz = Math.sin(a);
      S.box(0.26, 0.18, 0.38, cx * 0.86, 0.09, cz * 0.86, COL.scrinB, { r: [0, -a, 0], l: L_STEEL });
      S.cyl(0.10, 1.54, cx * 0.58, 0.82, cz * 0.58, COL.scrinA, { n: 8, r: [cz * 0.36, 0, -cx * 0.36], l: L_STEEL });
      S.box(0.20, 0.32, 0.22, cx * 0.54, 1.08, cz * 0.54, COL.scrinTrim, { r: [0, -a, 0], l: L_STEEL });
      S.sph(0.16, cx * 0.48, 1.10, cz * 0.48, COL.scrinGlow, { emis: 1.05, jit: 0 });
    }
    S.cyl(0.58, 0.38, 0, 1.48, 0, COL.scrinB, { n: 8, l: L_STEEL });
  }, 20);
  KIT.scrin_tripod_tur = new PartBatch(S => {
    S.sph(0.62, 0, 0.36, 0, COL.scrinA, { w: 12, h: 8 });
    S.sph(0.34, 0, 0.50, 0.38, COL.scrinPlasma, { emis: 1.35, jit: 0 });
    S.shard(0.24, 0.78, 0, 1.02, -0.10, COL.scrinGlow, { emis: 1.25, jit: 0 });
    for (const sx of [-0.52, 0.52]) S.box(0.18, 0.38, 0.56, sx, 0.46, -0.06, COL.scrinTrim, { l: L_STEEL });
    // Three signature Tripod plasma tendrils!
    for (const sx of [-0.48, 0, 0.48]) {
      S.cyl(0.072, 1.12, sx, 0.24, 0.72, COL.scrinTrim, { n: 8, r: [HPI, 0, 0], l: L_STEEL });
      S.sph(0.115, sx, 0.24, 1.28, COL.scrinPlasma, { emis: 1.35, jit: 0 });
    }
  }, 20, { shadow: false });

  KIT.scrin_stormrider = new PartBatch(S => {
    // Sleek swept-wing alien Stormrider fighter with plasma wingtips!
    S.box(0.40, 0.24, 1.44, 0, 0, 0, COL.scrinA, { l: L_STEEL, rough: 0.32 });
    S.box(0.30, 0.16, 0.52, 0, 0.09, 0.46, COL.scrinPlasma, { emis: 1.1, jit: 0 });
    for (const sx of [-0.70, 0.70]) {
      S.box(0.76, 0.07, 0.58, sx, 0.02, -0.12, COL.scrinTrim, { l: L_STEEL, r: [0, sx > 0 ? -0.35 : 0.35, 0] });
      S.box(0.14, 0.07, 0.36, sx * 1.38, 0.02, -0.26, COL.scrinPlasma, { emis: 1.1, jit: 0 });
    }
    S.sph(0.22, 0, -0.06, -0.62, COL.scrinGlow, { emis: 1.2, jit: 0 });
  }, 28);

  KIT.scrin_explorer = new PartBatch(S => {
    S.cyl(0.62, 0.32, 0, 0.46, 0, COL.scrinA, { n: 8, l: L_STEEL });
    S.shard(0.24, 0.98, 0, 1.06, 0, COL.scrinGlow, { emis: 1.2, jit: 0 });
    S.cyl(0.44, 0.09, 0, 0.22, 0, COL.scrinPlasma, { n: 10, emis: 1.0, jit: 0 });
  }, 16);

  KIT.scrin_mcv = new PartBatch(S => {
    S.cyl(1.10, 0.50, 0, 0.70, 0, COL.scrinA, { n: 8, rt: 0.72, l: L_STEEL });
    S.sph(0.58, 0, 1.08, 0, COL.scrinGlow, { emis: 1.2, jit: 0 });
    for (let k = 0; k < 3; k++) {
      const a = k * TAU / 3;
      S.box(0.38, 0.28, 1.00, Math.cos(a) * 0.88, 0.64, Math.sin(a) * 0.88, COL.scrinTrim, { r: [0, -a, 0], l: L_STEEL });
    }
    S.cyl(0.72, 0.11, 0, 0.28, 0, COL.scrinPlasma, { n: 10, emis: 1.0, jit: 0 });
  }, 12);

  // Repair Drone (orbits damaged friendly vehicles near War Factories!)
  KIT.drone = new PartBatch(S => {
    S.cyl(0.20, 0.08, 0, 0, 0, COL.steelL, { n: 8, l: L_STEEL });
    S.sph(0.11, 0, 0.06, 0, COL.gdiGlow, { emis: 1.2, jit: 0 });
  }, 32, { shadow: false });

  // Projectiles & Debris chunks
  KIT.shell = new PartBatch(S => { S.box(0.10, 0.10, 0.34, 0, 0, 0, COL.gdiWarm, { emis: 1.0, jit: 0 }); }, 160, { shadow: false });
  KIT.rocket = new PartBatch(S => {
    S.cyl(0.05, 0.34, 0, 0, 0, COL.white, { n: 5, r: [HPI, 0, 0] });
    S.box(0.08, 0.08, 0.10, 0, 0, -0.20, COL.ember, { emis: 1.0, jit: 0 });
  }, 140, { shadow: false });
  KIT.chunk = new PartBatch(S => { S.box(0.28, 0.20, 0.32, 0, 0, 0, COL.steelD, { l: L_STEEL }); }, 160, { shadow: false });
}

// Procedural Building Models (Returns { group, turret, dish })
function buildStructureModel(faction, type) {
  const gdi = faction === 'gdi', scrin = faction === 'scrin';
  const main = gdi ? COL.gdiA : scrin ? COL.scrinA : COL.nodA;
  const dark = gdi ? COL.gdiB : scrin ? COL.scrinB : COL.nodB;
  const trim = gdi ? COL.gdiTrim : scrin ? COL.scrinTrim : COL.nodTrim;
  const glow = gdi ? COL.gdiGlow : scrin ? COL.scrinGlow : COL.nodGlow;
  const warm = gdi ? COL.gdiWarm : scrin ? COL.scrinPlasma : COL.nodGlow;

  const group = new THREE.Group();
  const S = new Soup();
  let turret = null, dish = null;

  // Foundation slab + corner lights helper
  const basePad = (w, d) => {
    if (scrin) {
      S.cyl(Math.max(w, d) * 0.52, 0.24, 0, 0.12, 0, COL.scrinB, { n: 6, l: L_STEEL });
      S.cyl(Math.max(w, d) * 0.44, 0.08, 0, 0.26, 0, COL.scrinA, { n: 6, l: L_STEEL });
      for (let k = 0; k < 6; k++) {
        const a = k * TAU / 6;
        S.box(0.16, 0.16, 0.16, Math.cos(a) * w * 0.45, 0.30, Math.sin(a) * d * 0.45, warm, { emis: 0.9, jit: 0 });
      }
      return;
    }
    S.box(w, 0.24, d, 0, 0.12, 0, COL.concD, { l: L_CONC });
    S.box(w - 0.25, 0.06, d - 0.25, 0, 0.26, 0, COL.conc, { l: L_CONC });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      S.box(0.18, 0.14, 0.18, sx * (w * 0.45), 0.30, sz * (d * 0.45), warm, { emis: 0.75, jit: 0 });
    }
  };

  if (type === 'cyard') {
    basePad(4.2, 4.2);
    if (gdi) {
      S.box(3.2, 1.15, 2.8, 0, 0.85, -0.15, main, { l: L_STEEL });
      S.box(2.0, 0.72, 1.8, -0.4, 1.72, -0.25, dark, { l: L_STEEL });
      S.box(1.5, 0.22, 0.20, -0.4, 1.82, 0.68, glow, { emis: 0.9, jit: 0 });
      S.box(0.45, 2.1, 0.45, 1.05, 1.35, -0.65, COL.hazard, { l: L_HAZARD, jit: 0 });
      S.box(1.75, 0.26, 0.30, 0.35, 2.35, -0.65, COL.hazard, { l: L_HAZARD, jit: 0 });
      S.box(2.4, 0.12, 0.7, 0, 0.30, 1.55, COL.hazard, { l: L_HAZARD, jit: 0 });
    } else if (scrin) {
      // Scrin Drone Platform (floating crystal bio-spire!)
      S.cyl(1.75, 0.95, 0, 0.82, 0, main, { n: 6, rt: 0.65, l: L_STEEL });
      S.shard(0.68, 2.45, 0, 2.15, 0, glow, { emis: 1.15, jit: 0 });
      for (let k = 0; k < 3; k++) {
        const a = k * TAU / 3;
        S.box(0.32, 1.85, 0.56, Math.cos(a) * 1.35, 1.35, Math.sin(a) * 1.35, trim, { r: [0, -a, 0.22], l: L_STEEL });
      }
      S.sph(0.46, 0, 1.65, 0, warm, { emis: 1.25, jit: 0 });
    } else {
      S.cyl(2.1, 1.25, 0, 0.88, 0, main, { n: 4, rt: 0.58, r: [0, PI / 4, 0], l: L_STEEL });
      S.cyl(1.15, 0.95, 0, 1.92, 0, dark, { n: 4, rt: 0.35, r: [0, PI / 4, 0], l: L_STEEL });
      for (let k = 0; k < 4; k++) {
        const a = k * HPI;
        S.box(0.16, 1.6, 0.16, Math.cos(a) * 1.15, 1.25, Math.sin(a) * 1.15, glow, { emis: 0.9, jit: 0 });
      }
      S.sph(0.32, 0, 2.55, 0, glow, { emis: 1.1, jit: 0 });
    }
  } else if (type === 'outpost') {
    // Expansion Outpost (Surveyor / Emissary / Explorer deployed hub!)
    basePad(2.6, 2.6);
    S.cyl(0.88, 0.85, 0, 0.68, 0, main, { n: scrin ? 6 : 8, rt: 0.72, l: L_STEEL });
    S.cyl(0.16, 1.85, 0, 1.65, 0, trim, { n: 6, l: L_STEEL });
    S.sph(0.28, 0, 2.68, 0, warm, { emis: 1.25, jit: 0 });
    for (let k = 0; k < 4; k++) {
      const a = k * HPI;
      S.box(0.16, 0.65, 0.42, Math.cos(a) * 0.76, 0.75, Math.sin(a) * 0.76, dark, { r: [0, -a, 0], l: L_STEEL });
    }
  } else if (type === 'power') {
    basePad(3.0, 2.8);
    if (gdi) {
      S.box(2.3, 0.75, 1.9, 0, 0.62, 0, main, { l: L_STEEL });
      for (const sx of [-0.62, 0.62]) {
        S.cyl(0.52, 1.45, sx, 1.35, -0.1, COL.concL, { n: 10, rt: 0.72, l: L_CONC });
        S.cyl(0.34, 0.12, sx, 2.10, -0.1, glow, { n: 10, emis: 0.95, jit: 0 });
      }
      S.box(1.4, 0.28, 0.36, 0, 0.68, 0.92, trim, { l: L_STEEL });
    } else if (scrin) {
      S.cyl(1.1, 0.65, 0, 0.58, 0, dark, { n: 6, l: L_STEEL });
      S.sph(0.58, 0, 1.48, 0, warm, { emis: 1.2, jit: 0 });
      for (let k = 0; k < 3; k++) {
        const a = k * TAU / 3;
        S.box(0.20, 1.75, 0.34, Math.cos(a) * 0.82, 1.35, Math.sin(a) * 0.82, trim, { r: [0, -a, 0.25], l: L_STEEL });
      }
    } else {
      S.box(2.2, 0.68, 2.0, 0, 0.58, 0, main, { l: L_STEEL });
      S.cyl(0.76, 1.35, 0, 1.32, 0, dark, { n: 6, rt: 0.78, l: L_STEEL });
      S.cyl(0.46, 1.48, 0, 1.38, 0, glow, { n: 6, emis: 0.95, jit: 0 });
      for (let k = 0; k < 3; k++) {
        const a = k * TAU / 3;
        S.box(0.22, 1.5, 0.42, Math.cos(a) * 0.72, 1.3, Math.sin(a) * 0.72, trim, { r: [0, -a, 0], l: L_STEEL });
      }
    }
  } else if (type === 'refinery') {
    basePad(4.4, 3.8);
    if (scrin) {
      S.cyl(1.65, 1.15, 0, 0.86, -0.45, main, { n: 6, rt: 0.72, l: L_STEEL });
      for (const sx of [-0.75, 0.75]) S.shard(0.32, 1.65, sx, 1.65, -0.45, COL.tibG, { emis: 0.95, jit: 0 });
      S.cyl(0.95, 0.14, 0, 0.32, 0.92, warm, { n: 6, emis: 0.85, jit: 0 });
    } else {
      S.box(3.4, 1.25, 1.75, 0, 0.88, -0.78, main, { l: L_STEEL });
      S.box(1.3, 0.75, 1.1, -0.95, 1.75, -0.82, dark, { l: L_STEEL });
      for (const sx of [0.55, 1.22]) {
        S.cyl(0.34, 1.55, sx, 1.15, -0.78, COL.steel, { n: 8, l: L_STEEL });
        S.cyl(0.24, 0.52, sx, 1.42, -0.78, COL.tibG, { n: 8, l: L_CRYSTAL, emis: 0.85, jit: 0 });
      }
      S.box(2.1, 0.14, 1.55, 0, 0.30, 0.88, COL.hazard, { l: L_HAZARD, jit: 0 });
      for (const sx of [-1.25, 1.25]) S.box(0.32, 0.75, 1.45, sx, 0.62, 0.88, trim, { l: L_STEEL });
    }
  } else if (type === 'barracks') {
    basePad(3.2, 3.0);
    if (gdi) {
      S.box(2.5, 1.0, 2.1, 0, 0.75, -0.1, main, { l: L_CONC });
      S.box(1.6, 0.55, 1.2, 0, 1.52, -0.2, dark, { l: L_STEEL });
      S.box(0.95, 0.78, 0.25, 0, 0.64, 0.96, COL.black, { jit: 0 });
      S.box(1.2, 0.14, 0.14, 0, 1.14, 0.98, glow, { emis: 0.9, jit: 0 });
    } else if (scrin) {
      // Scrin Portal: shimmering alien warp gate!
      for (const sx of [-0.95, 0.95]) S.box(0.36, 2.1, 0.48, sx, 1.32, 0, main, { l: L_STEEL });
      S.box(2.2, 0.38, 0.52, 0, 2.42, 0, trim, { l: L_STEEL });
      S.box(1.48, 1.85, 0.12, 0, 1.30, 0, warm, { emis: 1.25, jit: 0 });
    } else {
      S.box(2.4, 0.85, 2.2, 0, 0.66, 0, main, { l: L_STEEL });
      S.box(1.2, 1.35, 0.82, 0, 1.65, -0.15, dark, { l: L_STEEL });
      for (let f = -1.5; f <= 1.5; f += 1) {
        S.box(0.22, 0.95 + (1.5 - Math.abs(f)) * 0.22, 0.26, f * 0.28, 2.55, -0.18, main, { l: L_STEEL });
      }
      S.sph(0.32, 0, 2.35, 0.18, glow, { emis: 1.2, jit: 0 });
      S.box(0.92, 0.72, 0.24, 0, 0.60, 1.06, COL.black, { jit: 0 });
    }
  } else if (type === 'factory') {
    basePad(4.4, 3.8);
    if (scrin) {
      // Scrin Warp Sphere!
      S.cyl(1.65, 0.55, 0, 0.56, 0, dark, { n: 8, l: L_STEEL });
      S.sph(1.12, 0, 1.85, 0, glow, { emis: 1.15, jit: 0 });
      for (let k = 0; k < 4; k++) {
        const a = k * HPI + PI / 4;
        S.box(0.28, 2.1, 0.36, Math.cos(a) * 1.28, 1.48, Math.sin(a) * 1.28, trim, { r: [0, -a, 0.28], l: L_STEEL });
      }
    } else {
      S.box(3.5, 1.35, 2.2, 0, 0.92, -0.45, main, { l: L_STEEL });
      S.box(2.9, 0.42, 1.7, 0, 1.78, -0.45, dark, { l: L_STEEL });
      S.box(1.9, 1.05, 0.35, 0, 0.76, 0.68, COL.black, { jit: 0 });
      S.box(2.2, 0.14, 1.15, 0, 0.30, 1.22, COL.hazard, { l: L_HAZARD, jit: 0 });
      for (const sx of [-1.45, 1.45]) S.box(0.34, 1.25, 0.34, sx, 1.45, 0.48, trim, { l: L_STEEL });
      S.box(2.0, 0.14, 0.14, 0, 1.42, 0.72, warm, { emis: 0.9, jit: 0 });
    }
  } else if (type === 'tech') {
    basePad(3.4, 3.2);
    S.box(2.5, 1.25, 2.2, 0, 0.88, 0, main, { l: L_STEEL });
    S.box(1.5, 0.68, 1.4, 0, 1.82, 0, dark, { l: L_STEEL });
    S.box(1.1, 0.16, 1.5, 0, 1.92, 0, glow, { emis: 0.95, jit: 0 });
    const DS = new Soup();
    if (scrin) {
      DS.sph(0.42, 0, 0.62, 0, warm, { emis: 1.25, jit: 0 });
      for (let k = 0; k < 3; k++) { const a = k * TAU / 3; DS.shard(0.14, 0.85, Math.cos(a) * 0.65, 0.62, Math.sin(a) * 0.65, glow, { emis: 1.0, jit: 0 }); }
    } else {
      DS.cyl(0.14, 0.65, 0, 0.32, 0, COL.steelL, { n: 6, l: L_STEEL });
      DS.add(gDome(10, 4), { s: [0.85, 0.36, 0.85], p: [0, 0.78, 0.14], r: [0.75, 0, 0], c: COL.concL, l: L_STEEL });
      DS.cyl(0.05, 0.52, 0, 0.88, 0.38, glow, { n: 5, r: [0.75, 0, 0], emis: 0.9, jit: 0 });
    }
    dish = new THREE.Mesh(DS.build(), MAT.world);
    dish.position.set(0, 2.15, 0); dish.castShadow = true;
    group.add(dish);
  } else if (type === 'turret1') {
    basePad(2.0, 2.0);
    S.cyl(0.68, 1.15, 0, 0.82, 0, dark, { n: scrin ? 6 : 8, rt: 0.78, l: L_CONC });
    const TS = new Soup();
    if (scrin) {
      TS.sph(0.45, 0, 0.32, 0, main, { w: 8, h: 5 });
      TS.cyl(0.56, 0.10, 0, 0.32, 0, warm, { n: 6, emis: 1.1, jit: 0 });
    } else {
      TS.box(0.68, 0.42, 0.74, 0, 0.22, 0, main, { l: L_STEEL });
      for (const sx of [-0.18, 0.18]) TS.cyl(0.05, 0.82, sx, 0.22, 0.66, COL.steelL, { n: 6, r: [HPI, 0, 0], l: L_STEEL });
      TS.box(0.26, 0.12, 0.22, 0, 0.48, -0.05, warm, { emis: 0.85, jit: 0 });
    }
    turret = new THREE.Mesh(TS.build(), MAT.world);
    turret.position.set(0, 1.38, 0); turret.castShadow = true;
    group.add(turret);
  } else if (type === 'turret2') {
    basePad(2.2, 2.2);
    S.cyl(0.84, 0.82, 0, 0.65, 0, dark, { n: scrin ? 6 : 8, rt: 0.82, l: L_CONC });
    const TS = new Soup();
    TS.box(0.82, 0.46, 0.86, 0, 0.24, -0.04, main, { l: L_STEEL });
    TS.cyl(0.08, 1.18, 0, 0.26, 0.84, gdi ? COL.steelL : trim, { n: 7, r: [HPI, 0, 0], l: L_STEEL });
    TS.box(0.24, 0.16, 0.18, 0, 0.26, gdi ? 0.48 : 1.42, warm, { emis: 1.0, jit: 0 });
    turret = new THREE.Mesh(TS.build(), MAT.world);
    turret.position.set(0, 1.08, 0); turret.castShadow = true;
    group.add(turret);
  } else if (type === 'obelisk' || type === 'sonic') {
    basePad(2.4, 2.4);
    if (scrin) {
      // SCRIN STORM COLUMN (lightning spire!)
      S.cyl(0.95, 0.68, 0, 0.56, 0, dark, { n: 6, rt: 0.72, l: L_STEEL });
      S.cyl(0.56, 3.0, 0, 2.28, 0, main, { n: 6, rt: 0.35, l: L_STEEL });
      S.sph(0.46, 0, 4.10, 0, warm, { emis: 1.4, jit: 0 });
      for (let k = 0; k < 3; k++) {
        const a = k * TAU / 3;
        S.shard(0.16, 1.25, Math.cos(a) * 0.58, 3.55, Math.sin(a) * 0.58, glow, { emis: 1.2, jit: 0 });
      }
    } else if (!gdi) {
      S.cyl(0.95, 0.65, 0, 0.56, 0, dark, { n: 6, rt: 0.72, l: L_STEEL });
      S.cyl(0.62, 3.1, 0, 2.38, 0, main, { n: 4, rt: 0.28, r: [0, PI / 4, 0], l: L_STEEL });
      for (const s of [-1, 1]) S.box(0.10, 2.7, 0.10, s * 0.26, 2.2, 0, glow, { emis: 0.85, jit: 0 });
      S.shard(0.32, 0.92, 0, 4.15, 0, glow, { emis: 1.35, jit: 0 });
    } else {
      S.cyl(0.92, 0.95, 0, 0.72, 0, dark, { n: 8, rt: 0.78, l: L_CONC });
      const TS = new Soup();
      TS.box(0.92, 0.62, 0.78, 0, 0.34, -0.1, main, { l: L_STEEL });
      TS.add(gDome(10, 4), { s: [0.68, 0.35, 0.68], p: [0, 0.38, 0.42], r: [HPI, 0, 0], c: COL.steelL, l: L_STEEL });
      TS.sph(0.24, 0, 0.38, 0.62, glow, { emis: 1.25, jit: 0 });
      turret = new THREE.Mesh(TS.build(), MAT.world);
      turret.position.set(0, 1.22, 0); turret.castShadow = true;
      group.add(turret);
    }
  } else if (type === 'super') {
    basePad(4.4, 4.2);
    if (gdi) {
      S.box(3.4, 1.1, 3.0, 0, 0.80, 0, main, { l: L_STEEL });
      S.cyl(1.15, 1.0, 0, 1.82, 0, dark, { n: 8, rt: 0.8, l: L_STEEL });
      S.cyl(0.62, 0.24, 0, 2.42, 0, glow, { n: 8, emis: 1.3, jit: 0 });
      for (const sx of [-1.2, 1.2]) S.box(0.36, 1.65, 0.36, sx, 1.65, -0.8, trim, { l: L_STEEL });
      const DS = new Soup();
      DS.add(gDome(12, 5), { s: [1.35, 0.55, 1.35], p: [0, 0.2, 0], r: [0.35, 0, 0], c: COL.concL, l: L_STEEL });
      DS.cyl(0.08, 0.9, 0, 0.65, 0.25, glow, { n: 6, r: [0.35, 0, 0], emis: 1.2, jit: 0 });
      dish = new THREE.Mesh(DS.build(), MAT.world);
      dish.position.set(0, 2.45, 0); dish.castShadow = true;
      group.add(dish);
    } else if (scrin) {
      // SCRIN RIFT GENERATOR!
      S.cyl(1.85, 0.95, 0, 0.72, 0, dark, { n: 6, rt: 0.72, l: L_STEEL });
      for (let k = 0; k < 4; k++) {
        const a = k * HPI;
        S.box(0.32, 2.45, 0.52, Math.cos(a) * 1.28, 1.72, Math.sin(a) * 1.28, main, { r: [0, -a, 0.24], l: L_STEEL });
      }
      S.sph(0.74, 0, 2.55, 0, glow, { emis: 1.5, jit: 0 });
      const DS = new Soup();
      DS.cyl(1.18, 0.14, 0, 0, 0, warm, { n: 12, emis: 1.3, jit: 0 });
      dish = new THREE.Mesh(DS.build(), MAT.world);
      dish.position.set(0, 2.55, 0);
      group.add(dish);
    } else {
      S.cyl(2.25, 1.1, 0, 0.80, 0, main, { n: 4, rt: 0.65, r: [0, PI / 4, 0], l: L_STEEL });
      S.cyl(1.45, 1.2, 0, 1.92, 0, dark, { n: 4, rt: 0.45, r: [0, PI / 4, 0], l: L_STEEL });
      S.cyl(0.55, 0.32, 0, 2.65, 0, glow, { n: 8, emis: 1.35, jit: 0 });
      S.cone(0.34, 1.2, 0, 3.18, 0, COL.tibG, { n: 8, emis: 0.85, jit: 0 });
      for (const sx of [-1.15, 1.15]) S.box(0.28, 2.1, 0.48, sx, 1.45, 0.85, trim, { l: L_STEEL, r: [-0.25, 0, 0] });
    }
  }

  const mesh = new THREE.Mesh(S.build(), MAT.world);
  mesh.castShadow = true; mesh.receiveShadow = true;
  group.add(mesh);
  return { group, turret, dish };
}

// Neutral Capturable Tiberium Spike (Tech Derrick)
function buildSpikeModel() {
  const group = new THREE.Group();
  const S = new Soup();
  S.box(2.3, 0.28, 2.3, 0, 0.14, 0, COL.concD, { l: L_CONC });
  for (const sx of [-0.95, 0.95]) for (const sz of [-0.95, 0.95]) {
    S.box(0.24, 0.22, 0.24, sx, 0.32, sz, COL.steelD, { l: L_STEEL });
  }
  for (const [sx, sz] of [[-0.65, -0.65], [0.65, -0.65], [0.65, 0.65], [-0.65, 0.65]]) {
    S.cyl(0.08, 2.5, sx * 0.72, 1.4, sz * 0.72, COL.steelL, { n: 6, r: [sz * 0.22, 0, -sx * 0.22], l: L_STEEL });
  }
  S.cyl(0.55, 0.45, 0, 0.52, 0, COL.steelD, { n: 8, l: L_STEEL });
  S.cyl(0.28, 2.3, 0, 1.85, 0, COL.tibG, { n: 8, emis: 0.78, l: L_CRYSTAL, jit: 0 });
  S.box(0.86, 0.24, 0.86, 0, 2.55, 0, COL.hazard, { l: L_HAZARD, jit: 0 });
  S.shard(0.24, 0.95, 0, 3.25, 0, COL.tibG, { emis: 1.25, jit: 0 });
  const mesh = new THREE.Mesh(S.build(), MAT.world);
  mesh.castShadow = true; mesh.receiveShadow = true;
  group.add(mesh);
  const RS = new Soup();
  for (let i = 0; i < 4; i++) {
    const a = i * HPI;
    RS.box(0.18, 0.16, 0.52, Math.cos(a) * 0.52, 0, Math.sin(a) * 0.52, COL.steelL, { r: [0, -a, 0], l: L_STEEL });
  }
  const rotor = new THREE.Mesh(RS.build(), MAT.world);
  rotor.position.set(0, 1.65, 0);
  group.add(rotor);
  return { group, rotor };
}

// Garrisonable Neutral Civilian Building / Concrete Bunker
function buildGarrisonModel(urban = false) {
  const group = new THREE.Group();
  const S = new Soup();
  S.box(2.6, 0.22, 2.6, 0, 0.11, 0, COL.concD, { l: L_CONC });
  if (urban) {
    S.box(2.1, 2.15, 2.1, 0, 1.28, 0, COL.concL, { l: L_CONC });
    S.box(2.26, 0.18, 2.26, 0, 2.40, 0, COL.concD, { l: L_CONC });
    for (const fy of [0.85, 1.65]) for (const ox of [-0.55, 0.55]) {
      S.box(0.36, 0.28, 2.16, ox, fy, 0, COL.black, { jit: 0 });
      S.box(2.16, 0.28, 0.36, 0, fy, ox, COL.black, { jit: 0 });
    }
  } else {
    S.box(2.2, 1.15, 2.2, 0, 0.78, 0, COL.conc, { l: L_CONC });
    S.box(1.6, 0.42, 1.6, 0, 1.54, 0, COL.concD, { l: L_CONC });
    S.box(1.5, 0.24, 2.26, 0, 0.92, 0, COL.black, { jit: 0 });
    S.box(2.26, 0.24, 1.5, 0, 0.92, 0, COL.black, { jit: 0 });
  }
  const mesh = new THREE.Mesh(S.build(), MAT.world);
  mesh.castShadow = true; mesh.receiveShadow = true;
  group.add(mesh);
  return { group };
}

