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
    tracks(S, 1.14, 0.34, 1.54, COL.steelD, COL.gdiB);
    S.bevel(0.82, 0.34, 1.24, 0, 0.38, -0.06, COL.gdiA, { l: L_STEEL, rough: 0.40 });
    // Sculpted sloped wedge front glacis + reactive armor + dual headlights!
    S.wedge(0.78, 0.28, 0.46, 0, 0.36, 0.72, COL.gdiB, { l: L_STEEL, rough: 0.42 });
    S.box(0.84, 0.08, 0.12, 0, 0.24, 0.90, COL.steelD, { l: L_STEEL });
    for (const sx of [-0.30, 0.30]) S.box(0.10, 0.07, 0.06, sx, 0.44, 0.72, COL.gdiWarm, { emis: 1.0, jit: 0 });
    S.bevel(0.64, 0.14, 0.38, 0, 0.56, -0.46, COL.steelD, { l: L_STEEL });
    for (const sx of [-0.22, 0.22]) S.cyl(0.055, 0.28, sx, 0.52, -0.68, COL.steelL, { n: 8, r: [HPI, 0, 0], l: L_STEEL });
  }, 50);
  KIT.gdi_pred_tur = new PartBatch(S => {
    S.bevel(0.66, 0.28, 0.76, 0, 0.15, -0.04, COL.gdiA, { l: L_STEEL, rough: 0.36 });
    S.wedge(0.56, 0.20, 0.26, 0, 0.17, 0.44, COL.gdiB, { l: L_STEEL });
    S.cyl(0.18, 0.09, -0.12, 0.32, -0.14, COL.gdiTrim, { n: 10, l: L_STEEL });
    S.box(0.16, 0.08, 0.10, 0.14, 0.32, 0.08, COL.gdiGlow, { emis: 0.9, jit: 0 });
    S.cyl(0.062, 1.08, 0, 0.17, 0.78, COL.steelL, { n: 10, r: [HPI, 0, 0], l: L_STEEL });
    S.cyl(0.082, 0.22, 0, 0.17, 0.86, COL.gdiB, { n: 10, r: [HPI, 0, 0], l: L_STEEL });
    S.cyl(0.09, 0.16, 0, 0.17, 1.28, COL.steelD, { n: 10, r: [HPI, 0, 0], l: L_STEEL });
    S.cyl(0.015, 0.58, -0.26, 0.52, -0.30, COL.steelL, { n: 5 });
  }, 50, { shadow: false });

  KIT.gdi_mam_hull = new PartBatch(S => {
    // Iconic Mammoth Mk.III Quad independent beveled armored track pods!
    for (const sx of [-0.76, 0.76]) for (const sz of [-0.56, 0.56]) {
      S.bevel(0.42, 0.40, 0.84, sx, 0.21, sz, COL.steelD, { l: L_STEEL, ch: 0.18 });
      S.bevel(0.46, 0.12, 0.88, sx, 0.44, sz, COL.gdiB, { l: L_STEEL });
      S.bevel(0.09, 0.26, 0.76, sx + (sx > 0 ? 0.22 : -0.22), 0.28, sz, COL.gdiA, { l: L_STEEL });
    }
    S.bevel(1.24, 0.48, 1.66, 0, 0.50, -0.04, COL.gdiA, { l: L_STEEL, rough: 0.38 });
    S.wedge(1.06, 0.36, 0.54, 0, 0.44, 0.96, COL.hazard, { l: L_HAZARD, jit: 0 });
    S.bevel(1.16, 0.14, 0.18, 0, 0.28, 1.18, COL.steelD, { l: L_STEEL });
    for (const sx of [-0.42, 0.42]) S.box(0.15, 0.09, 0.08, sx, 0.56, 0.96, COL.gdiWarm, { emis: 1.05, jit: 0 });
    S.bevel(0.96, 0.18, 0.48, 0, 0.74, -0.62, COL.steelD, { l: L_STEEL });
  }, 24);
  KIT.gdi_mam_tur = new PartBatch(S => {
    S.bevel(1.06, 0.40, 1.18, 0, 0.20, -0.06, COL.gdiA, { l: L_STEEL, rough: 0.35 });
    S.wedge(0.84, 0.26, 0.30, 0, 0.24, 0.62, COL.gdiB, { l: L_STEEL });
    S.bevel(0.74, 0.16, 0.68, 0, 0.44, -0.14, COL.gdiTrim, { l: L_STEEL });
    S.cyl(0.20, 0.10, -0.22, 0.54, -0.22, COL.steelD, { n: 10, l: L_STEEL });
    S.box(0.32, 0.10, 0.10, 0.10, 0.46, 0.22, COL.gdiGlow, { emis: 0.95, jit: 0 });
    for (const sx of [-0.25, 0.25]) {
      S.cyl(0.078, 1.44, sx, 0.21, 1.06, COL.steelL, { n: 10, r: [HPI, 0, 0], l: L_STEEL });
      S.cyl(0.102, 0.26, sx, 0.21, 1.16, COL.gdiB, { n: 10, r: [HPI, 0, 0], l: L_STEEL });
      S.cyl(0.11, 0.20, sx, 0.21, 1.72, COL.steelD, { n: 10, r: [HPI, 0, 0], l: L_STEEL });
    }
    // Iconic Side-Mounted 6-Tube Tusk Missile Pods!
    for (const sx of [-0.70, 0.70]) {
      S.bevel(0.36, 0.36, 0.62, sx, 0.30, -0.08, COL.gdiB, { l: L_STEEL });
      for (const mx of [-0.09, 0, 0.09]) for (const my of [-0.07, 0.07]) {
        S.cyl(0.036, 0.12, sx + mx, 0.30 + my, 0.24, COL.gdiWarm, { n: 6, r: [HPI, 0, 0], emis: 0.85, jit: 0 });
      }
    }
    S.cyl(0.018, 0.72, -0.38, 0.70, -0.44, COL.steelL, { n: 5 });
    S.cyl(0.015, 0.56, 0.36, 0.62, -0.44, COL.steelL, { n: 5 });
  }, 24, { shadow: false });

  KIT.gdi_orca = new PartBatch(S => {
    // Sleek sculpted GDI Orca VTOL Gunship with hollow ducted fan rings!
    S.bevel(0.50, 0.34, 1.28, 0, 0, -0.06, COL.gdiA, { l: L_STEEL, rough: 0.34 });
    S.wedge(0.46, 0.28, 0.62, 0, -0.01, 0.74, COL.gdiA, { l: L_STEEL, rough: 0.34 });
    S.wedge(0.38, 0.22, 0.54, 0, 0.12, 0.60, COL.gdiGlow, { emis: 0.9, jit: 0 });
    S.bevel(1.56, 0.09, 0.38, 0, 0.06, -0.10, COL.gdiB, { l: L_STEEL });
    for (const sx of [-0.72, 0.72]) {
      // True hollow VTOL ducted fan shrouds with glowing turbine ring!
      S.ring(0.28, 0.075, sx, 0.02, -0.08, COL.steelD, { n: 16, l: L_STEEL });
      S.cyl(0.25, 0.24, sx, 0.02, -0.08, COL.gdiB, { n: 14, open: true, l: L_STEEL });
      S.cyl(0.18, 0.06, sx, -0.08, -0.08, COL.gdiGlow, { n: 12, emis: 1.1, jit: 0 });
      S.bevel(0.14, 0.14, 0.48, sx * 0.55, -0.15, 0.22, COL.gdiTrim, { l: L_STEEL });
    }
    for (const sx of [-0.14, 0.14]) S.wedge(0.09, 0.42, 0.48, sx, 0.22, -0.68, COL.gdiTrim, { l: L_STEEL, r: [0, 0, sx > 0 ? -0.18 : 0.18] });
  }, 28);

  // --- NEW GDI UNITS (Zone Troopers, Engineer, Juggernaut Walker, Surveyor, MCV) ---
  KIT.gdi_zone = new PartBatch(S => {
    // Bulky GDI Exo-Armor + Jumpjet Thruster Pack + Heavy Railgun!
    for (const sx of [-0.085, 0.085]) S.bevel(0.11, 0.29, 0.14, sx, 0.145, 0, COL.gdiB, { l: L_STEEL });
    S.bevel(0.34, 0.36, 0.24, 0, 0.45, 0, COL.gdiA, { l: L_STEEL });
    for (const sx of [-0.20, 0.20]) S.bevel(0.11, 0.16, 0.16, sx, 0.54, 0, COL.gdiTrim, { l: L_STEEL });
    S.bevel(0.24, 0.26, 0.15, 0, 0.48, -0.16, COL.steelD, { l: L_STEEL });
    for (const sx of [-0.08, 0.08]) S.cyl(0.048, 0.20, sx, 0.36, -0.19, COL.gdiGlow, { n: 8, emis: 1.0, jit: 0 });
    S.sph(0.115, 0, 0.70, 0, COL.gdiTrim, { w: 10, h: 7 });
    S.box(0.14, 0.06, 0.08, 0, 0.70, 0.09, COL.gdiGlow, { emis: 1.0, jit: 0 });
    S.bevel(0.075, 0.085, 0.52, 0.17, 0.47, 0.24, COL.steelL, { l: L_STEEL });
    S.box(0.05, 0.04, 0.28, 0.17, 0.49, 0.36, COL.gdiGlow, { emis: 0.95, jit: 0 });
  }, 80, { shadow: false });

  KIT.gdi_eng = new PartBatch(S => {
    for (const sx of [-0.055, 0.055]) S.box(0.075, 0.25, 0.10, sx, 0.13, 0, COL.steelD, { l: L_PLAIN });
    S.bevel(0.24, 0.27, 0.16, 0, 0.39, 0, COL.white, { l: L_PLAIN });
    S.bevel(0.16, 0.22, 0.12, 0, 0.41, -0.12, COL.hazard, { l: L_HAZARD, jit: 0 });
    S.sph(0.10, 0, 0.62, 0, COL.hazard, { w: 8, h: 6 });
    S.box(0.11, 0.05, 0.06, 0, 0.62, 0.08, COL.gdiGlow, { emis: 0.75, jit: 0 });
  }, 40, { shadow: false });

  KIT.gdi_jugg_hull = new PartBatch(S => {
    // Towering bipedal Juggernaut reverse-jointed artillery walker legs!
    for (const sx of [-0.54, 0.54]) {
      S.bevel(0.36, 0.18, 0.62, sx, 0.09, 0.10, COL.steelD, { l: L_STEEL });
      S.wedge(0.20, 0.14, 0.28, sx, 0.11, 0.44, COL.gdiB, { l: L_STEEL });
      S.bevel(0.22, 0.72, 0.24, sx, 0.48, -0.12, COL.gdiB, { l: L_STEEL, r: [0.28, 0, 0] });
      S.cyl(0.15, 0.28, sx, 0.78, -0.22, COL.steelL, { n: 10, r: [0, 0, HPI], l: L_STEEL });
      S.bevel(0.25, 0.68, 0.26, sx, 1.00, 0.04, COL.gdiA, { l: L_STEEL, r: [-0.26, 0, 0] });
    }
    S.bevel(0.96, 0.28, 0.58, 0, 1.28, 0, COL.steelD, { l: L_STEEL });
  }, 24);
  KIT.gdi_jugg_tur = new PartBatch(S => {
    S.bevel(1.02, 0.62, 1.12, 0, 0.32, -0.05, COL.gdiA, { l: L_STEEL, rough: 0.42 });
    S.wedge(0.86, 0.42, 0.46, 0, 0.24, 0.62, COL.gdiB, { l: L_STEEL });
    S.box(0.62, 0.18, 0.18, 0, 0.34, 0.64, COL.gdiGlow, { emis: 0.95, jit: 0 });
    // Iconic TRIPLE elevated long-barrel artillery cannons with recoil shrouds!
    for (const sx of [-0.28, 0, 0.28]) {
      S.cyl(0.072, 1.65, sx, 0.52, 0.88, COL.steelL, { n: 10, r: [HPI - 0.18, 0, 0], l: L_STEEL });
      S.cyl(0.098, 0.36, sx, 0.44, 0.46, COL.gdiB, { n: 10, r: [HPI - 0.18, 0, 0], l: L_STEEL });
      S.cyl(0.095, 0.14, sx, 0.66, 1.66, COL.steelD, { n: 10, r: [HPI - 0.18, 0, 0], l: L_STEEL });
    }
    S.bevel(0.80, 0.26, 0.40, 0, 0.68, -0.26, COL.gdiTrim, { l: L_STEEL });
  }, 24, { shadow: false });

  KIT.gdi_surveyor = new PartBatch(S => {
    for (const sx of [-0.48, 0.48]) for (const sz of [-0.48, 0, 0.48]) S.cyl(0.19, 0.15, sx, 0.19, sz, COL.black, { n: 10, r: [0, 0, HPI] });
    S.bevel(0.88, 0.38, 1.32, 0, 0.42, 0, COL.gdiA, { l: L_STEEL });
    S.bevel(0.70, 0.28, 0.54, 0, 0.70, 0.28, COL.gdiB, { l: L_STEEL });
    S.box(0.56, 0.13, 0.08, 0, 0.72, 0.56, COL.gdiGlow, { emis: 0.85, jit: 0 });
    S.cyl(0.085, 0.88, 0, 0.98, -0.32, COL.hazard, { n: 8, l: L_HAZARD });
    S.sph(0.15, 0, 1.46, -0.32, COL.gdiGlow, { emis: 1.05, jit: 0 });
  }, 16);

  KIT.gdi_mcv = new PartBatch(S => {
    tracks(S, 1.46, 0.40, 2.12, COL.steelD, COL.gdiB);
    S.bevel(1.20, 0.60, 1.88, 0, 0.62, 0, COL.gdiA, { l: L_STEEL });
    S.bevel(0.96, 0.38, 0.64, 0, 1.00, 0.48, COL.gdiB, { l: L_STEEL });
    S.box(0.80, 0.17, 0.10, 0, 1.04, 0.82, COL.gdiGlow, { emis: 0.9, jit: 0 });
    S.bevel(1.00, 0.30, 0.92, 0, 0.98, -0.40, COL.hazard, { l: L_HAZARD, jit: 0 });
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
    S.bevel(0.74, 0.30, 1.18, 0, 0.34, -0.04, COL.nodA, { l: L_STEEL, rough: 0.36 });
    S.wedge(0.62, 0.24, 0.44, 0, 0.32, 0.68, COL.nodB, { l: L_STEEL });
    // Iconic Scorpion curved front mandibles + crimson optics!
    for (const sx of [-0.40, 0.40]) {
      S.wedge(0.20, 0.24, 0.56, sx, 0.34, 0.74, COL.nodTrim, { l: L_STEEL });
      S.box(0.09, 0.07, 0.07, sx * 0.72, 0.44, 0.74, COL.nodGlow, { emis: 1.05, jit: 0 });
    }
    // Curved Scorpion tail sting & reactor vent
    S.bevel(0.30, 0.32, 0.50, 0, 0.52, -0.46, COL.nodB, { l: L_STEEL, r: [0.42, 0, 0] });
    S.box(0.18, 0.12, 0.18, 0, 0.68, -0.58, COL.nodGlow, { emis: 0.95, jit: 0 });
  }, 50);
  KIT.nod_scorp_tur = new PartBatch(S => {
    S.bevel(0.52, 0.24, 0.66, 0, 0.15, -0.04, COL.nodA, { l: L_STEEL, rough: 0.34 });
    S.wedge(0.46, 0.18, 0.26, 0, 0.16, 0.38, COL.nodTrim, { l: L_STEEL });
    S.bevel(0.34, 0.10, 0.36, 0, 0.30, -0.10, COL.nodTrim, { l: L_STEEL });
    S.box(0.24, 0.08, 0.12, 0, 0.32, 0.14, COL.nodGlow, { emis: 1.0, jit: 0 });
    S.cyl(0.054, 1.00, 0, 0.16, 0.72, COL.steelL, { n: 10, r: [HPI, 0, 0], l: L_STEEL });
    S.cyl(0.078, 0.14, 0, 0.16, 1.18, COL.nodB, { n: 10, r: [HPI, 0, 0], l: L_STEEL });
  }, 50, { shadow: false });

  KIT.nod_stealth = new PartBatch(S => {
    // Razor-sharp faceted Nod Stealth Tank with armored side missile pods!
    tracks(S, 1.02, 0.26, 1.42, COL.black, COL.nodB);
    S.cyl(0.74, 0.36, 0, 0.42, -0.02, COL.nodB, { n: 3, rt: 0.40, l: L_STEEL, rough: 0.28 });
    S.wedge(0.68, 0.26, 0.68, 0, 0.44, 0.50, COL.nodA, { l: L_STEEL, rough: 0.28 });
    S.bevel(0.48, 0.14, 0.72, 0, 0.60, -0.08, COL.nodA, { l: L_STEEL, rough: 0.30 });
    S.box(0.28, 0.08, 0.14, 0, 0.60, 0.30, COL.nodGlow, { emis: 1.1, jit: 0 });
    for (const sx of [-0.48, 0.48]) {
      S.bevel(0.22, 0.24, 0.58, sx, 0.48, -0.14, COL.nodTrim, { l: L_STEEL });
      S.box(0.14, 0.12, 0.06, sx, 0.48, 0.17, COL.nodGlow, { emis: 0.9, jit: 0 });
    }
    S.box(0.34, 0.10, 0.14, 0, 0.44, -0.68, COL.nodGlow, { emis: 0.85, jit: 0 });
  }, 36);

  KIT.nod_flame_hull = new PartBatch(S => {
    tracks(S, 1.24, 0.36, 1.58, COL.black, COL.nodB);
    S.bevel(0.92, 0.40, 1.38, 0, 0.44, 0, COL.nodA, { l: L_STEEL, rough: 0.38 });
    S.wedge(0.80, 0.26, 0.42, 0, 0.36, 0.78, COL.nodTrim, { l: L_STEEL });
    for (const sx of [-0.50, 0.50]) {
      S.cyl(0.22, 0.90, sx, 0.66, -0.26, COL.nodTrim, { n: 12, r: [HPI, 0, 0], l: L_STEEL });
      S.ring(0.23, 0.035, sx, 0.66, -0.02, COL.steelD, { n: 14, r: [HPI, 0, 0], l: L_STEEL });
      S.ring(0.23, 0.035, sx, 0.66, -0.50, COL.steelD, { n: 14, r: [HPI, 0, 0], l: L_STEEL });
    }
    for (const sx of [-0.30, 0.30]) S.box(0.09, 0.08, 0.06, sx, 0.44, 0.84, COL.ember, { emis: 1.05, jit: 0 });
  }, 30);
  KIT.nod_flame_tur = new PartBatch(S => {
    S.bevel(0.70, 0.30, 0.70, 0, 0.16, 0, COL.nodB, { l: L_STEEL, rough: 0.36 });
    S.bevel(0.44, 0.12, 0.38, 0, 0.34, -0.06, COL.nodTrim, { l: L_STEEL });
    for (const sx of [-0.22, 0.22]) {
      S.cyl(0.082, 0.84, sx, 0.17, 0.58, COL.steelL, { n: 10, r: [HPI, 0, 0], l: L_STEEL });
      S.box(0.12, 0.12, 0.10, sx, 0.17, 1.02, COL.ember, { emis: 1.2, jit: 0 });
    }
  }, 30, { shadow: false });

  KIT.nod_avatar_hull = new PartBatch(S => {
    // Colossal Nod Avatar Warmech sculpted legs, knee armor & hydraulic pelvis!
    for (const sx of [-0.46, 0.46]) {
      S.bevel(0.36, 0.20, 0.64, sx, 0.10, 0.08, COL.black, { l: L_STEEL });
      S.wedge(0.20, 0.16, 0.30, sx, 0.12, 0.42, COL.nodTrim, { l: L_STEEL });
      S.bevel(0.24, 0.80, 0.26, sx, 0.56, -0.06, COL.nodA, { l: L_STEEL, r: [0.18, 0, 0] });
      S.bevel(0.32, 0.28, 0.32, sx, 0.88, 0.08, COL.nodTrim, { l: L_STEEL });
      S.bevel(0.28, 0.74, 0.30, sx, 1.16, 0.02, COL.nodB, { l: L_STEEL, r: [-0.14, 0, 0] });
    }
    S.bevel(0.96, 0.34, 0.58, 0, 1.48, 0, COL.nodTrim, { l: L_STEEL });
    S.box(0.32, 0.18, 0.24, 0, 1.44, 0.26, COL.nodGlow, { emis: 0.95, jit: 0 });
  }, 20);
  KIT.nod_avatar_tur = new PartBatch(S => {
    // Avatar torso, glowing crimson reactor core, menacing horned crest & twin laser arms!
    S.bevel(1.06, 0.82, 0.76, 0, 0.44, 0, COL.nodA, { l: L_STEEL, rough: 0.34 });
    S.bevel(0.86, 0.44, 0.30, 0, 0.52, -0.44, COL.nodB, { l: L_STEEL });
    S.ring(0.26, 0.055, 0, 0.46, 0.36, COL.nodTrim, { n: 14, r: [HPI, 0, 0], l: L_STEEL });
    S.sph(0.22, 0, 0.46, 0.36, COL.nodGlow, { emis: 1.35, jit: 0 });
    S.bevel(0.48, 0.40, 0.50, 0, 1.00, 0.06, COL.nodB, { l: L_STEEL });
    for (const sx of [-0.22, 0.22]) S.wedge(0.10, 0.32, 0.16, sx, 1.26, 0.04, COL.nodTrim, { l: L_STEEL, r: [0, 0, sx > 0 ? -0.25 : 0.25] });
    S.box(0.34, 0.11, 0.09, 0, 1.02, 0.31, COL.nodGlow, { emis: 1.35, jit: 0 });
    for (const sx of [-0.72, 0.72]) {
      S.bevel(0.38, 0.44, 0.56, sx, 0.68, 0, COL.nodTrim, { l: L_STEEL });
      S.cyl(0.095, 1.34, sx, 0.48, 0.60, COL.nodB, { n: 10, r: [HPI, 0, 0], l: L_STEEL });
      S.box(0.14, 0.14, 0.14, sx, 0.48, 1.28, COL.nodGlow, { emis: 1.4, jit: 0 });
    }
  }, 20, { shadow: false });

  KIT.nod_venom = new PartBatch(S => {
    S.bevel(0.44, 0.30, 1.18, 0, 0, -0.06, COL.nodA, { l: L_STEEL, rough: 0.34 });
    S.wedge(0.40, 0.26, 0.54, 0, 0, 0.64, COL.nodA, { l: L_STEEL });
    S.wedge(0.32, 0.18, 0.48, 0, 0.11, 0.52, COL.nodGlow, { emis: 1.0, jit: 0 });
    for (const sx of [-0.64, 0.64]) {
      S.bevel(0.64, 0.07, 0.52, sx, 0.04, -0.14, COL.nodTrim, { l: L_STEEL, r: [0, 0, sx > 0 ? -0.35 : 0.35] });
      S.cyl(0.045, 0.54, sx * 0.74, -0.06, 0.22, COL.steelL, { n: 8, r: [HPI, 0, 0], l: L_STEEL });
    }
    S.ring(0.28, 0.055, 0, -0.12, -0.18, COL.nodB, { n: 16, l: L_STEEL });
    S.cyl(0.20, 0.10, 0, -0.12, -0.18, COL.nodGlow, { n: 12, emis: 1.05, jit: 0 });
    S.wedge(0.10, 0.34, 0.38, 0, 0.20, -0.56, COL.nodB, { l: L_STEEL });
  }, 28);

  KIT.nod_emissary = new PartBatch(S => {
    tracks(S, 1.02, 0.30, 1.42, COL.black, COL.nodB);
    S.bevel(0.84, 0.36, 1.26, 0, 0.42, 0, COL.nodA, { l: L_STEEL });
    S.cyl(0.38, 0.60, 0, 0.80, -0.12, COL.nodB, { n: 4, rt: 0.4, l: L_STEEL });
    S.sph(0.18, 0, 1.20, -0.12, COL.nodGlow, { emis: 1.15, jit: 0 });
  }, 16);

  KIT.nod_mcv = new PartBatch(S => {
    tracks(S, 1.46, 0.38, 2.10, COL.black, COL.nodB);
    S.bevel(1.18, 0.54, 1.86, 0, 0.58, 0, COL.nodA, { l: L_STEEL });
    S.cyl(0.74, 0.62, 0, 1.10, -0.15, COL.nodB, { n: 4, rt: 0.48, r: [0, PI / 4, 0], l: L_STEEL });
    S.box(0.80, 0.18, 0.11, 0, 0.88, 0.84, COL.nodGlow, { emis: 1.05, jit: 0 });
  }, 12);

  // --- SCRIN ALIEN UNITS ---
  KIT.scrin_harv = new PartBatch(S => {
    // Floating alien biomechanical Tiberium Harvester with glowing plasma halo!
    S.cyl(0.68, 0.38, 0, 0.50, 0.08, COL.scrinA, { n: 10, rt: 0.68, l: L_STEEL, rough: 0.30 });
    S.bevel(0.62, 0.26, 1.24, 0, 0.48, 0, COL.scrinB, { l: L_STEEL });
    for (const sx of [-0.56, 0.56]) {
      S.wedge(0.26, 0.18, 1.00, sx, 0.40, 0.18, COL.scrinTrim, { l: L_STEEL });
      S.box(0.10, 0.08, 0.42, sx, 0.44, 0.64, COL.scrinPlasma, { emis: 1.05, jit: 0 });
    }
    S.sph(0.38, 0, 0.72, -0.26, COL.tibG, { emis: 0.85, jit: 0 });
    S.ring(0.46, 0.055, 0, 0.22, 0, COL.scrinPlasma, { n: 16, emis: 1.1, jit: 0 });
  }, 24);

  KIT.scrin_buzzer = new PartBatch(S => {
    // Swirling razor-blade alien swarm!
    S.ring(0.26, 0.045, 0, 0.42, 0, COL.scrinTrim, { n: 12, l: L_STEEL });
    S.box(0.52, 0.045, 0.08, 0, 0.44, 0, COL.scrinPlasma, { emis: 1.15, jit: 0 });
    S.box(0.08, 0.045, 0.52, 0, 0.44, 0, COL.scrinGlow, { emis: 1.15, jit: 0 });
  }, 160, { shadow: false });

  KIT.scrin_disint = new PartBatch(S => {
    for (const sx of [-0.11, 0.11]) S.box(0.075, 0.28, 0.11, sx, 0.14, 0, COL.scrinB, { l: L_STEEL });
    S.bevel(0.26, 0.30, 0.24, 0, 0.42, 0, COL.scrinA, { l: L_STEEL });
    S.sph(0.12, 0, 0.62, 0.05, COL.scrinPlasma, { emis: 1.1, jit: 0 });
    S.cyl(0.05, 0.46, 0.11, 0.45, 0.24, COL.scrinTrim, { n: 8, r: [HPI, 0, 0], l: L_STEEL });
  }, 110, { shadow: false });

  KIT.scrin_shock = new PartBatch(S => {
    for (const sx of [-0.10, 0.10]) S.bevel(0.115, 0.28, 0.15, sx, 0.14, 0, COL.scrinB, { l: L_STEEL });
    S.bevel(0.34, 0.38, 0.26, 0, 0.47, 0, COL.scrinA, { l: L_STEEL });
    S.shard(0.14, 0.38, 0, 0.76, -0.06, COL.scrinGlow, { emis: 1.2, jit: 0 });
    for (const sx of [-0.20, 0.20]) S.cyl(0.055, 0.46, sx, 0.47, 0.22, COL.scrinPlasma, { n: 8, r: [HPI, 0, 0], emis: 1.0, jit: 0 });
  }, 80, { shadow: false });

  KIT.scrin_eng = new PartBatch(S => {
    S.sph(0.20, 0, 0.44, 0, COL.scrinA, { w: 10, h: 7 });
    S.ring(0.28, 0.04, 0, 0.44, 0, COL.scrinPlasma, { n: 14, emis: 1.15, jit: 0 });
    S.shard(0.09, 0.32, 0, 0.72, 0, COL.scrinGlow, { emis: 1.2, jit: 0 });
  }, 40, { shadow: false });

  KIT.scrin_seeker = new PartBatch(S => {
    // Sleek alien hover-crescent Seeker tank with plasma mandibles & ring thruster!
    S.cyl(0.62, 0.26, 0, 0.44, -0.04, COL.scrinA, { n: 10, rt: 0.62, l: L_STEEL, rough: 0.28 });
    for (const sx of [-0.46, 0.46]) {
      S.wedge(0.22, 0.22, 1.00, sx, 0.42, 0.28, COL.scrinTrim, { l: L_STEEL });
      S.box(0.10, 0.10, 0.26, sx, 0.42, 0.76, COL.scrinPlasma, { emis: 1.15, jit: 0 });
    }
    S.sph(0.25, 0, 0.58, 0.04, COL.scrinPlasma, { emis: 1.2, jit: 0 });
    S.shard(0.15, 0.38, 0, 0.76, -0.26, COL.scrinGlow, { emis: 1.1, jit: 0 });
    S.ring(0.42, 0.05, 0, 0.20, 0, COL.scrinGlow, { n: 16, emis: 1.05, jit: 0 });
  }, 48);

  KIT.scrin_devourer_hull = new PartBatch(S => {
    // Heavy hovering alien Devourer tank with bio-carapace mandibles & plasma ring
    S.cyl(0.84, 0.36, 0, 0.46, 0, COL.scrinB, { n: 10, rt: 0.74, l: L_STEEL, rough: 0.30 });
    for (const sx of [-0.62, 0.62]) {
      S.wedge(0.28, 0.28, 1.38, sx, 0.46, 0.14, COL.scrinA, { l: L_STEEL });
      S.box(0.12, 0.12, 0.38, sx, 0.52, 0.78, COL.scrinGlow, { emis: 1.1, jit: 0 });
    }
    S.ring(0.56, 0.06, 0, 0.20, 0, COL.scrinPlasma, { n: 18, emis: 1.05, jit: 0 });
  }, 40);
  KIT.scrin_devourer_tur = new PartBatch(S => {
    S.bevel(0.70, 0.32, 0.90, 0, 0.19, -0.05, COL.scrinA, { l: L_STEEL, rough: 0.30 });
    S.shard(0.22, 0.58, 0, 0.48, -0.18, COL.scrinGlow, { emis: 1.25, jit: 0 });
    S.cyl(0.095, 1.15, 0, 0.23, 0.72, COL.scrinPlasma, { n: 10, r: [HPI, 0, 0], emis: 1.05, jit: 0 });
    S.ring(0.18, 0.04, 0, 0.23, 1.02, COL.scrinTrim, { n: 12, r: [HPI, 0, 0], l: L_STEEL });
    S.sph(0.14, 0, 0.23, 1.28, COL.scrinGlow, { emis: 1.3, jit: 0 });
  }, 40, { shadow: false });

  KIT.scrin_tripod_hull = new PartBatch(S => {
    // Iconic 3-legged towering ANNIHILATOR TRIPOD with curved articulated biomechanical legs!
    for (let k = 0; k < 3; k++) {
      const a = k * TAU / 3 + PI / 6;
      const cx = Math.cos(a), cz = Math.sin(a);
      S.bevel(0.28, 0.18, 0.40, cx * 0.92, 0.09, cz * 0.92, COL.scrinB, { r: [0, -a, 0], l: L_STEEL });
      S.seg([cx * 0.90, 0.16, cz * 0.90], [cx * 0.64, 1.12, cz * 0.64], 0.11, 0.095, COL.scrinA, { n: 8, l: L_STEEL });
      S.seg([cx * 0.64, 1.12, cz * 0.64], [cx * 0.28, 1.48, cz * 0.28], 0.12, 0.11, COL.scrinTrim, { n: 8, l: L_STEEL });
      S.sph(0.17, cx * 0.64, 1.12, cz * 0.64, COL.scrinGlow, { emis: 1.1, jit: 0 });
    }
    S.cyl(0.60, 0.38, 0, 1.50, 0, COL.scrinB, { n: 10, l: L_STEEL });
    S.ring(0.56, 0.055, 0, 1.38, 0, COL.scrinPlasma, { n: 16, emis: 1.0, jit: 0 });
  }, 20);
  KIT.scrin_tripod_tur = new PartBatch(S => {
    S.sph(0.66, 0, 0.38, 0, COL.scrinA, { w: 14, h: 10 });
    S.ring(0.58, 0.05, 0, 0.36, 0, COL.scrinTrim, { n: 16, l: L_STEEL });
    S.sph(0.34, 0, 0.50, 0.42, COL.scrinPlasma, { emis: 1.4, jit: 0 });
    S.shard(0.24, 0.82, 0, 1.06, -0.10, COL.scrinGlow, { emis: 1.3, jit: 0 });
    for (const sx of [-0.56, 0.56]) S.bevel(0.20, 0.40, 0.58, sx, 0.48, -0.06, COL.scrinTrim, { l: L_STEEL });
    // Three signature Tripod plasma tendrils!
    for (const sx of [-0.48, 0, 0.48]) {
      S.cyl(0.075, 1.16, sx, 0.24, 0.74, COL.scrinTrim, { n: 10, r: [HPI, 0, 0], l: L_STEEL });
      S.sph(0.12, sx, 0.24, 1.32, COL.scrinPlasma, { emis: 1.4, jit: 0 });
    }
  }, 20, { shadow: false });

  KIT.scrin_stormrider = new PartBatch(S => {
    // Sleek swept-wing alien Stormrider interceptor with plasma wing-blades!
    S.bevel(0.42, 0.24, 1.46, 0, 0, 0, COL.scrinA, { l: L_STEEL, rough: 0.28 });
    S.wedge(0.32, 0.18, 0.56, 0, 0.11, 0.48, COL.scrinPlasma, { emis: 1.15, jit: 0 });
    for (const sx of [-0.72, 0.72]) {
      S.wedge(0.80, 0.08, 0.62, sx, 0.02, -0.12, COL.scrinTrim, { l: L_STEEL, r: [0, sx > 0 ? -0.35 : 0.35, 0] });
      S.box(0.14, 0.07, 0.40, sx * 1.42, 0.02, -0.26, COL.scrinPlasma, { emis: 1.15, jit: 0 });
    }
    S.ring(0.26, 0.045, 0, -0.04, -0.62, COL.scrinGlow, { n: 14, r: [HPI, 0, 0], emis: 1.2, jit: 0 });
  }, 28);

  KIT.scrin_explorer = new PartBatch(S => {
    S.cyl(0.64, 0.32, 0, 0.46, 0, COL.scrinA, { n: 10, l: L_STEEL });
    S.shard(0.24, 1.00, 0, 1.08, 0, COL.scrinGlow, { emis: 1.25, jit: 0 });
    S.ring(0.48, 0.05, 0, 0.22, 0, COL.scrinPlasma, { n: 16, emis: 1.05, jit: 0 });
  }, 16);

  KIT.scrin_mcv = new PartBatch(S => {
    S.cyl(1.12, 0.50, 0, 0.70, 0, COL.scrinA, { n: 10, rt: 0.72, l: L_STEEL });
    S.sph(0.58, 0, 1.08, 0, COL.scrinGlow, { emis: 1.2, jit: 0 });
    for (let k = 0; k < 3; k++) {
      const a = k * TAU / 3;
      S.bevel(0.38, 0.28, 1.04, Math.cos(a) * 0.90, 0.64, Math.sin(a) * 0.90, COL.scrinTrim, { r: [0, -a, 0], l: L_STEEL });
    }
    S.ring(0.76, 0.07, 0, 0.28, 0, COL.scrinPlasma, { n: 18, emis: 1.05, jit: 0 });
  }, 12);

  // =========================================================================
  // ICONIC FACTION COMMANDOS & KANE'S WRATH EPIC UNITS!
  // =========================================================================
  KIT.gdi_commando = new PartBatch(S => {
    // Heroic GDI Commando: taller heavy spec-ops frame, gold pauldrons, jumpjet pack, C4 belt & rail-carbine!
    for (const sx of [-0.09, 0.09]) S.bevel(0.115, 0.36, 0.14, sx, 0.18, 0, COL.gdiB, { l: L_STEEL });
    S.bevel(0.36, 0.42, 0.24, 0, 0.54, 0, COL.gdiA, { l: L_STEEL, rough: 0.35 });
    for (const sx of [-0.22, 0.22]) S.bevel(0.13, 0.18, 0.18, sx, 0.66, 0, COL.hazard, { l: L_HAZARD, jit: 0 });
    // Jumpjet pack + glowing blue thrusters
    S.bevel(0.28, 0.32, 0.16, 0, 0.56, -0.18, COL.steelD, { l: L_STEEL });
    for (const sx of [-0.10, 0.10]) S.cyl(0.055, 0.24, sx, 0.42, -0.22, COL.gdiGlow, { n: 8, emis: 1.15, jit: 0 });
    S.sph(0.125, 0, 0.85, 0, COL.gdiTrim, { w: 10, h: 7 });
    S.box(0.16, 0.065, 0.09, 0, 0.85, 0.10, COL.gdiGlow, { emis: 1.15, jit: 0 });
    // Rapid rail-carbine + glowing C4 charge on left hip
    S.bevel(0.08, 0.10, 0.62, 0.20, 0.56, 0.28, COL.steelL, { l: L_STEEL });
    S.box(0.055, 0.045, 0.36, 0.20, 0.58, 0.44, COL.gdiGlow, { emis: 1.1, jit: 0 });
    S.box(0.10, 0.10, 0.12, -0.20, 0.42, 0.08, COL.ember, { emis: 1.1, jit: 0 });
  }, 16, { shadow: false });

  KIT.nod_commando = new PartBatch(S => {
    // Sleek Nod Stealth Commando: obsidian-crimson assassin armor, tactical cape & dual crimson laser carbines!
    for (const sx of [-0.085, 0.085]) S.bevel(0.105, 0.36, 0.13, sx, 0.18, 0, COL.black, { l: L_STEEL });
    S.bevel(0.32, 0.42, 0.22, 0, 0.54, 0, COL.nodA, { l: L_STEEL, rough: 0.28 });
    for (const sx of [-0.20, 0.20]) S.wedge(0.12, 0.18, 0.18, sx, 0.66, 0, COL.nodTrim, { l: L_STEEL });
    S.wedge(0.34, 0.52, 0.12, 0, 0.46, -0.18, COL.nodB, { l: L_STEEL, r: [0.22, 0, 0] });
    S.sph(0.12, 0, 0.84, 0, COL.black, { w: 10, h: 7 });
    S.box(0.16, 0.055, 0.09, 0, 0.84, 0.10, COL.nodGlow, { emis: 1.35, jit: 0 });
    // Dual glowing crimson laser pistols!
    for (const sx of [-0.20, 0.20]) {
      S.cyl(0.045, 0.48, sx, 0.54, 0.28, COL.steelL, { n: 7, r: [HPI, 0, 0], l: L_STEEL });
      S.box(0.06, 0.06, 0.10, sx, 0.54, 0.52, COL.nodGlow, { emis: 1.3, jit: 0 });
    }
  }, 16, { shadow: false });

  KIT.scrin_mastermind = new PartBatch(S => {
    // Floating Alien Psychic Mastermind: crystalline cranium, hovering psychic ring & psionic orb staff!
    S.ring(0.36, 0.045, 0, 0.24, 0, COL.scrinPlasma, { n: 16, emis: 1.2, jit: 0 });
    S.cyl(0.24, 0.48, 0, 0.52, 0, COL.scrinB, { n: 8, rt: 0.55, l: L_STEEL });
    S.bevel(0.36, 0.34, 0.26, 0, 0.66, 0, COL.scrinA, { l: L_STEEL });
    S.sph(0.22, 0, 0.96, 0.02, COL.scrinGlow, { w: 12, h: 9, emis: 1.35, jit: 0 });
    S.ring(0.30, 0.038, 0, 0.98, 0, COL.scrinPlasma, { n: 16, r: [0.25, 0, 0.2], emis: 1.25, jit: 0 });
    S.shard(0.12, 0.36, 0, 1.22, -0.04, COL.scrinPlasma, { emis: 1.3, jit: 0 });
    // Psionic staff
    S.cyl(0.035, 0.96, 0.24, 0.64, 0.16, COL.scrinTrim, { n: 6, l: L_STEEL });
    S.sph(0.12, 0.24, 1.14, 0.16, COL.scrinPlasma, { emis: 1.45, jit: 0 });
  }, 16, { shadow: false });

  // --- GDI MARV (Mammoth Armed Reclamation Vehicle — Colossal Triple-Sonic Fortress!) ---
  KIT.gdi_marv_hull = new PartBatch(S => {
    // 4 Giant independent heavy quad-track pods
    for (const sx of [-1.10, 1.10]) for (const sz of [-0.82, 0.82]) {
      S.bevel(0.58, 0.54, 1.18, sx, 0.28, sz, COL.steelD, { l: L_STEEL, ch: 0.18 });
      S.bevel(0.64, 0.16, 1.24, sx, 0.58, sz, COL.gdiB, { l: L_STEEL });
      S.bevel(0.12, 0.34, 1.08, sx + (sx > 0 ? 0.30 : -0.30), 0.36, sz, COL.gdiA, { l: L_STEEL });
    }
    // Massive central fortress hull
    S.bevel(1.76, 0.68, 2.38, 0, 0.68, -0.06, COL.gdiA, { l: L_STEEL, rough: 0.36 });
    S.bevel(1.54, 0.24, 1.92, 0, 1.08, -0.10, COL.gdiB, { l: L_STEEL });
    // Giant hazard-striped front Tiberium Reclamation Plow/Scoop!
    S.wedge(1.72, 0.48, 0.72, 0, 0.44, 1.46, COL.hazard, { l: L_HAZARD, jit: 0 });
    S.bevel(1.88, 0.18, 0.24, 0, 0.24, 1.76, COL.steelL, { l: L_STEEL });
    for (const sx of [-0.62, 0, 0.62]) S.box(0.22, 0.12, 0.10, sx, 0.72, 1.38, COL.gdiWarm, { emis: 1.15, jit: 0 });
    // Glowing rear Tiberium refinery processing hopper!
    S.bevel(1.30, 0.42, 0.78, 0, 1.10, -0.96, COL.steelD, { l: L_STEEL });
    S.box(1.06, 0.28, 0.58, 0, 1.26, -0.96, COL.tibG, { l: L_CRYSTAL, emis: 0.95, jit: 0 });
  }, 8);
  KIT.gdi_marv_tur = new PartBatch(S => {
    // Towering MARV Triple-Barrel Heavy Sonic-Rail Turret + Twin Side Rocket Bays!
    S.bevel(1.42, 0.52, 1.56, 0, 0.28, -0.08, COL.gdiA, { l: L_STEEL, rough: 0.34 });
    S.wedge(1.18, 0.36, 0.42, 0, 0.32, 0.84, COL.gdiB, { l: L_STEEL });
    S.bevel(0.96, 0.22, 0.86, 0, 0.60, -0.18, COL.gdiTrim, { l: L_STEEL });
    S.box(0.56, 0.14, 0.14, 0, 0.62, 0.30, COL.gdiGlow, { emis: 1.2, jit: 0 });
    // Iconic TRIPLE Heavy Sonic-Rail Cannons!
    for (const sx of [-0.36, 0, 0.36]) {
      S.cyl(0.095, 2.02, sx, 0.30, 1.38, COL.steelL, { n: 10, r: [HPI, 0, 0], l: L_STEEL });
      S.cyl(0.128, 0.36, sx, 0.30, 1.48, COL.gdiB, { n: 10, r: [HPI, 0, 0], l: L_STEEL });
      S.box(0.06, 0.06, 1.20, sx, 0.38, 1.62, COL.gdiGlow, { emis: 1.05, jit: 0 });
      S.cyl(0.135, 0.22, sx, 0.30, 2.34, COL.steelD, { n: 10, r: [HPI, 0, 0], l: L_STEEL });
    }
    for (const sx of [-0.94, 0.94]) {
      S.bevel(0.42, 0.44, 0.80, sx, 0.38, -0.10, COL.gdiB, { l: L_STEEL });
      S.box(0.24, 0.24, 0.08, sx, 0.38, 0.32, COL.gdiWarm, { emis: 1.0, jit: 0 });
    }
  }, 8, { shadow: false });

  // --- NOD REDEEMER (Kane's Wrath 4-Legged Demonic Colossus w/ Rage Generator!) ---
  KIT.nod_redeemer_hull = new PartBatch(S => {
    // 4 Massive articulated obsidian-crimson demonic walker legs!
    for (let k = 0; k < 4; k++) {
      const a = k * HPI + PI / 4;
      const cx = Math.cos(a), cz = Math.sin(a);
      S.bevel(0.42, 0.24, 0.64, cx * 1.18, 0.12, cz * 1.18, COL.black, { r: [0, -a, 0], l: L_STEEL });
      S.seg([cx * 1.14, 0.20, cz * 1.14], [cx * 0.86, 1.18, cz * 0.86], 0.16, 0.13, COL.nodA, { n: 8, l: L_STEEL });
      S.seg([cx * 0.86, 1.18, cz * 0.86], [cx * 0.38, 1.68, cz * 0.38], 0.17, 0.14, COL.nodTrim, { n: 8, l: L_STEEL });
      S.sph(0.22, cx * 0.86, 1.18, cz * 0.86, COL.nodGlow, { emis: 1.15, jit: 0 });
    }
    S.bevel(1.36, 0.44, 1.12, 0, 1.72, 0, COL.nodB, { l: L_STEEL });
    S.box(0.48, 0.22, 0.34, 0, 1.70, 0.48, COL.nodGlow, { emis: 1.1, jit: 0 });
  }, 8);
  KIT.nod_redeemer_tur = new PartBatch(S => {
    // Towering horned demonic torso, crimson heart core, dorsal Rage Generator obelisk & tri-beam arms!
    S.bevel(1.48, 1.12, 1.04, 0, 0.58, 0, COL.nodA, { l: L_STEEL, rough: 0.30 });
    S.bevel(1.16, 0.62, 0.44, 0, 0.72, -0.58, COL.nodB, { l: L_STEEL });
    // Central glowing Crimson Heart Furnace
    S.ring(0.38, 0.08, 0, 0.62, 0.52, COL.nodTrim, { n: 16, r: [HPI, 0, 0], l: L_STEEL });
    S.sph(0.32, 0, 0.62, 0.52, COL.nodGlow, { emis: 1.5, jit: 0 });
    // Crowned demonic head + sweeping horns
    S.bevel(0.68, 0.52, 0.68, 0, 1.36, 0.10, COL.nodB, { l: L_STEEL });
    for (const sx of [-0.34, 0.34]) S.wedge(0.15, 0.52, 0.24, sx, 1.72, 0.08, COL.nodTrim, { l: L_STEEL, r: [0, 0, sx > 0 ? -0.32 : 0.32] });
    S.box(0.48, 0.14, 0.12, 0, 1.38, 0.44, COL.nodGlow, { emis: 1.5, jit: 0 });
    // Dorsal Rage Generator Ruby Prism!
    S.shard(0.24, 0.88, 0, 1.66, -0.52, COL.nodGlow, { emis: 1.45, jit: 0 });
    // Colossal Tri-Beam Obelisk Cannon Arms!
    for (const sx of [-1.02, 1.02]) {
      S.bevel(0.54, 0.62, 0.76, sx, 0.88, 0, COL.nodTrim, { l: L_STEEL });
      for (const ox of [-0.14, 0.14]) {
        S.cyl(0.088, 1.78, sx + ox, 0.64, 0.82, COL.nodB, { n: 10, r: [HPI, 0, 0], l: L_STEEL });
      }
      S.sph(0.20, sx, 0.64, 1.72, COL.nodGlow, { emis: 1.55, jit: 0 });
    }
  }, 8, { shadow: false });

  // --- SCRIN ERADICATOR HEXAPOD (Colossal 6-Legged Alien Titan w/ Phase Blink!) ---
  KIT.scrin_hexapod_hull = new PartBatch(S => {
    // 6 Articulated glowing biomechanical spider-legs radiating around a massive alien hub!
    for (let k = 0; k < 6; k++) {
      const a = k * TAU / 6 + PI / 6;
      const cx = Math.cos(a), cz = Math.sin(a);
      S.bevel(0.32, 0.20, 0.46, cx * 1.42, 0.10, cz * 1.42, COL.scrinB, { r: [0, -a, 0], l: L_STEEL });
      S.seg([cx * 1.38, 0.16, cz * 1.38], [cx * 1.02, 1.24, cz * 1.02], 0.13, 0.11, COL.scrinA, { n: 8, l: L_STEEL });
      S.seg([cx * 1.02, 1.24, cz * 1.02], [cx * 0.44, 1.62, cz * 0.44], 0.14, 0.12, COL.scrinTrim, { n: 8, l: L_STEEL });
      S.sph(0.19, cx * 1.02, 1.24, cz * 1.02, COL.scrinGlow, { emis: 1.2, jit: 0 });
    }
    S.cyl(0.92, 0.48, 0, 1.66, 0, COL.scrinB, { n: 12, l: L_STEEL });
    S.ring(0.98, 0.08, 0, 1.52, 0, COL.scrinPlasma, { n: 20, emis: 1.25, jit: 0 });
  }, 8);
  KIT.scrin_hexapod_tur = new PartBatch(S => {
    // Giant alien bio-carapace dome, crystalline spire crown, outer energy ring & 4 plasma mandibles!
    S.sph(0.96, 0, 0.50, 0, COL.scrinA, { w: 16, h: 12 });
    S.ring(0.92, 0.075, 0, 0.48, 0, COL.scrinTrim, { n: 20, l: L_STEEL });
    S.sph(0.48, 0, 0.64, 0.62, COL.scrinPlasma, { emis: 1.55, jit: 0 });
    S.shard(0.36, 1.28, 0, 1.50, -0.14, COL.scrinGlow, { emis: 1.45, jit: 0 });
    for (const sx of [-0.78, 0.78]) {
      S.bevel(0.32, 0.58, 0.88, sx, 0.64, -0.08, COL.scrinTrim, { l: L_STEEL });
      S.shard(0.16, 0.76, sx, 1.12, -0.22, COL.scrinPlasma, { emis: 1.35, jit: 0 });
    }
    // Quad heavy plasma emitter cannons
    for (const sx of [-0.66, -0.24, 0.24, 0.66]) {
      S.cyl(0.088, 1.58, sx, 0.34, 1.04, COL.scrinTrim, { n: 10, r: [HPI, 0, 0], l: L_STEEL });
      S.sph(0.15, sx, 0.34, 1.84, COL.scrinPlasma, { emis: 1.55, jit: 0 });
    }
  }, 8, { shadow: false });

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
  const bKey = faction + ':' + type;
  if (typeof GLB_BUILDINGS !== 'undefined' && GLB_BUILDINGS[bKey] && typeof makeBuildingGLBGroup === 'function') {
    return { group: makeBuildingGLBGroup(bKey), turret: null, dish: null };
  }
  const gdi = faction === 'gdi', scrin = faction === 'scrin';
  const main = gdi ? COL.gdiA : scrin ? COL.scrinA : COL.nodA;
  const dark = gdi ? COL.gdiB : scrin ? COL.scrinB : COL.nodB;
  const trim = gdi ? COL.gdiTrim : scrin ? COL.scrinTrim : COL.nodTrim;
  const glow = gdi ? COL.gdiGlow : scrin ? COL.scrinGlow : COL.nodGlow;
  const warm = gdi ? COL.gdiWarm : scrin ? COL.scrinPlasma : COL.nodGlow;

  const group = new THREE.Group();
  const S = new Soup();
  let turret = null, dish = null;

  // Sculpted foundation slab + perimeter bollards + corner tactical beacons
  const basePad = (w, d) => {
    if (scrin) {
      S.cyl(Math.max(w, d) * 0.53, 0.24, 0, 0.12, 0, COL.scrinB, { n: 6, l: L_STEEL });
      S.cyl(Math.max(w, d) * 0.46, 0.09, 0, 0.27, 0, COL.scrinA, { n: 6, l: L_STEEL });
      S.ring(Math.max(w, d) * 0.44, 0.04, 0, 0.30, 0, warm, { n: 18, emis: 0.85, jit: 0 });
      for (let k = 0; k < 6; k++) {
        const a = k * TAU / 6;
        S.bevel(0.22, 0.20, 0.22, Math.cos(a) * w * 0.45, 0.32, Math.sin(a) * d * 0.45, warm, { emis: 0.95, jit: 0 });
      }
      return;
    }
    S.bevel(w, 0.24, d, 0, 0.12, 0, COL.concD, { l: L_CONC, ch: 0.06 });
    S.bevel(w - 0.24, 0.07, d - 0.24, 0, 0.27, 0, COL.conc, { l: L_CONC, ch: 0.05 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      S.bevel(0.22, 0.18, 0.22, sx * (w * 0.44), 0.32, sz * (d * 0.44), COL.steelD, { l: L_STEEL });
      S.box(0.14, 0.08, 0.14, sx * (w * 0.44), 0.42, sz * (d * 0.44), warm, { emis: 0.9, jit: 0 });
    }
  };

  if (type === 'cyard') {
    basePad(4.4, 4.4);
    if (gdi) {
      // Sculpted GDI Construction Yard + Armored Command Bridge + Rotating Gantry Crane!
      S.bevel(3.3, 1.18, 2.85, 0, 0.86, -0.15, main, { l: L_STEEL, rough: 0.44 });
      for (const sx of [-1.55, 1.55]) S.wedge(0.32, 1.0, 2.4, sx, 0.80, -0.15, dark, { l: L_STEEL, r: [0, sx > 0 ? HPI : -HPI, 0] });
      S.bevel(2.05, 0.78, 1.85, -0.45, 1.76, -0.25, dark, { l: L_STEEL, rough: 0.40 });
      S.box(1.60, 0.24, 0.18, -0.45, 1.86, 0.68, glow, { emis: 1.0, jit: 0 });
      S.bevel(0.75, 0.26, 0.65, -0.75, 2.26, -0.40, COL.steelL, { l: L_STEEL });
      S.cyl(0.05, 1.1, -1.10, 2.65, -0.65, COL.steelL, { n: 6 });
      S.sph(0.10, -1.10, 3.22, -0.65, glow, { emis: 1.2, jit: 0 });
      // Crane pedestal
      S.cyl(0.34, 1.55, 1.08, 1.50, -0.60, COL.hazard, { n: 8, l: L_HAZARD, jit: 0 });
      S.bevel(2.5, 0.12, 0.82, 0, 0.32, 1.58, COL.hazard, { l: L_HAZARD, jit: 0 });
      // Animated Overhead Gantry Crane Boom (spins smoothly!)
      const CS = new Soup();
      CS.bevel(0.46, 0.40, 0.56, 0, 0.16, 0, COL.steelD, { l: L_STEEL });
      CS.bevel(0.28, 0.24, 2.35, 0, 0.34, 0.72, COL.hazard, { l: L_HAZARD, jit: 0 });
      CS.bevel(0.42, 0.30, 0.55, 0, 0.28, -0.58, COL.gdiB, { l: L_STEEL });
      CS.cyl(0.035, 0.68, 0, -0.05, 1.68, COL.steelL, { n: 5 });
      CS.box(0.24, 0.18, 0.24, 0, -0.42, 1.68, COL.steelD, { l: L_STEEL });
      dish = new THREE.Mesh(CS.build(), MAT.world);
      dish.position.set(1.08, 2.25, -0.60); dish.castShadow = true;
      group.add(dish);
    } else if (scrin) {
      // Scrin Drone Platform: bio-crystal spire + orbiting gyro-ring!
      S.cyl(1.80, 0.96, 0, 0.82, 0, main, { n: 6, rt: 0.64, l: L_STEEL, rough: 0.32 });
      S.shard(0.72, 2.55, 0, 2.18, 0, glow, { emis: 1.15, jit: 0 });
      for (let k = 0; k < 3; k++) {
        const a = k * TAU / 3;
        S.wedge(0.36, 1.95, 0.68, Math.cos(a) * 1.38, 1.38, Math.sin(a) * 1.38, trim, { r: [0, -a, 0.22], l: L_STEEL });
      }
      const DS = new Soup();
      DS.ring(1.22, 0.08, 0, 0, 0, warm, { n: 20, emis: 1.15, jit: 0 });
      for (let k = 0; k < 3; k++) { const a = k * TAU / 3; DS.sph(0.18, Math.cos(a) * 1.22, 0, Math.sin(a) * 1.22, glow, { emis: 1.3, jit: 0 }); }
      dish = new THREE.Mesh(DS.build(), MAT.world);
      dish.position.set(0, 1.95, 0);
      group.add(dish);
    } else {
      // Nod Construction Yard: Stepped obsidian ziggurat + sweeping red buttresses!
      S.cyl(2.18, 1.28, 0, 0.88, 0, main, { n: 4, rt: 0.56, r: [0, PI / 4, 0], l: L_STEEL, rough: 0.34 });
      S.cyl(1.20, 0.98, 0, 1.94, 0, dark, { n: 4, rt: 0.34, r: [0, PI / 4, 0], l: L_STEEL, rough: 0.34 });
      for (let k = 0; k < 4; k++) {
        const a = k * HPI;
        S.wedge(0.28, 1.75, 0.62, Math.cos(a) * 1.35, 1.16, Math.sin(a) * 1.35, trim, { r: [0, -a + HPI, 0], l: L_STEEL });
        S.box(0.14, 1.65, 0.14, Math.cos(a) * 1.12, 1.28, Math.sin(a) * 1.12, glow, { emis: 1.0, jit: 0 });
      }
      S.ring(0.62, 0.06, 0, 2.48, 0, trim, { n: 16, l: L_STEEL });
      S.sph(0.34, 0, 2.62, 0, glow, { emis: 1.2, jit: 0 });
    }
  } else if (type === 'outpost') {
    basePad(2.6, 2.6);
    S.cyl(0.92, 0.88, 0, 0.68, 0, main, { n: scrin ? 6 : 8, rt: 0.72, l: L_STEEL });
    S.cyl(0.16, 1.92, 0, 1.68, 0, trim, { n: 8, l: L_STEEL });
    S.ring(0.55, 0.05, 0, 2.15, 0, warm, { n: 16, emis: 1.0, jit: 0 });
    S.sph(0.28, 0, 2.74, 0, warm, { emis: 1.25, jit: 0 });
    for (let k = 0; k < 4; k++) {
      const a = k * HPI;
      S.wedge(0.22, 0.72, 0.48, Math.cos(a) * 0.80, 0.76, Math.sin(a) * 0.80, dark, { r: [0, -a + HPI, 0], l: L_STEEL });
    }
  } else if (type === 'power') {
    basePad(3.1, 2.9);
    if (gdi) {
      // Iconic GDI Twin Hyperbolic Cooling Towers + Turbine Manifold!
      S.bevel(2.38, 0.76, 1.96, 0, 0.62, 0, main, { l: L_STEEL });
      for (const sx of [-0.64, 0.64]) {
        S.cyl(0.56, 0.78, sx, 1.15, -0.08, COL.concL, { n: 14, rt: 0.74, l: L_CONC });
        S.cyl(0.42, 0.74, sx, 1.88, -0.08, COL.concL, { n: 14, rt: 1.10, l: L_CONC });
        S.ring(0.46, 0.055, sx, 2.24, -0.08, COL.steelD, { n: 16, l: L_STEEL });
        S.cyl(0.32, 0.14, sx, 2.16, -0.08, glow, { n: 12, emis: 0.95, jit: 0 });
      }
      S.bevel(1.52, 0.30, 0.40, 0, 0.68, 0.94, trim, { l: L_STEEL });
      S.cyl(0.14, 1.32, 0, 0.92, 0.76, COL.steelL, { n: 8, r: [0, 0, HPI], l: L_STEEL });
    } else if (scrin) {
      S.cyl(1.15, 0.68, 0, 0.58, 0, dark, { n: 6, l: L_STEEL });
      S.sph(0.52, 0, 1.52, 0, warm, { emis: 1.05, jit: 0 });
      S.ring(0.76, 0.055, 0, 1.52, 0, glow, { n: 18, emis: 1.0, jit: 0 });
      for (let k = 0; k < 3; k++) {
        const a = k * TAU / 3;
        S.wedge(0.24, 1.80, 0.42, Math.cos(a) * 0.86, 1.38, Math.sin(a) * 0.86, trim, { r: [0, -a, 0.25], l: L_STEEL });
      }
    } else {
      // Nod Power Plant: Obsidian reactor core with glowing turbine rings!
      S.bevel(2.28, 0.70, 2.08, 0, 0.58, 0, main, { l: L_STEEL });
      S.cyl(0.80, 1.40, 0, 1.34, 0, dark, { n: 8, rt: 0.76, l: L_STEEL });
      S.cyl(0.46, 1.52, 0, 1.40, 0, glow, { n: 10, emis: 0.95, jit: 0 });
      S.ring(0.68, 0.06, 0, 1.55, 0, trim, { n: 16, l: L_STEEL });
      for (let k = 0; k < 3; k++) {
        const a = k * TAU / 3;
        S.wedge(0.24, 1.56, 0.48, Math.cos(a) * 0.78, 1.32, Math.sin(a) * 0.78, trim, { r: [0, -a + HPI, 0], l: L_STEEL });
      }
    }
  } else if (type === 'refinery') {
    basePad(4.5, 3.9);
    if (scrin) {
      S.cyl(1.72, 1.18, 0, 0.86, -0.45, main, { n: 6, rt: 0.70, l: L_STEEL });
      for (const sx of [-0.78, 0.78]) S.shard(0.34, 1.72, sx, 1.68, -0.45, COL.tibG, { emis: 0.95, jit: 0 });
      S.ring(0.96, 0.07, 0, 0.34, 0.92, warm, { n: 18, emis: 0.95, jit: 0 });
    } else {
      S.bevel(3.48, 1.28, 1.80, 0, 0.90, -0.78, main, { l: L_STEEL });
      S.bevel(1.36, 0.80, 1.16, -0.96, 1.78, -0.82, dark, { l: L_STEEL });
      S.box(0.88, 0.16, 0.12, -0.96, 1.92, -0.22, glow, { emis: 0.95, jit: 0 });
      for (const sx of [0.54, 1.24]) {
        S.cyl(0.36, 1.62, sx, 1.18, -0.78, COL.steelL, { n: 12, l: L_STEEL });
        S.cyl(0.28, 0.62, sx, 1.44, -0.78, COL.tibG, { n: 12, l: L_CRYSTAL, emis: 0.92, jit: 0 });
        S.ring(0.38, 0.04, sx, 1.96, -0.78, COL.steelD, { n: 14, l: L_STEEL });
      }
      S.bevel(2.18, 0.14, 1.60, 0, 0.31, 0.88, COL.hazard, { l: L_HAZARD, jit: 0 });
      for (const sx of [-1.28, 1.28]) S.bevel(0.34, 0.82, 1.50, sx, 0.66, 0.88, trim, { l: L_STEEL });
      S.bevel(2.90, 0.18, 0.24, 0, 1.28, 0.92, COL.steelD, { l: L_STEEL });
    }
  } else if (type === 'barracks') {
    basePad(3.3, 3.1);
    if (gdi) {
      S.bevel(2.58, 1.04, 2.16, 0, 0.76, -0.10, main, { l: L_CONC });
      S.wedge(2.52, 0.36, 0.70, 0, 1.40, 0.60, dark, { l: L_STEEL });
      S.bevel(1.66, 0.56, 1.24, 0, 1.54, -0.24, dark, { l: L_STEEL });
      S.box(0.98, 0.80, 0.26, 0, 0.65, 0.98, COL.black, { jit: 0 });
      S.box(1.26, 0.15, 0.14, 0, 1.16, 1.00, glow, { emis: 0.95, jit: 0 });
      S.cyl(0.045, 1.1, 0.92, 2.12, -0.52, COL.steelL, { n: 6 });
    } else if (scrin) {
      // Scrin Portal: Sculpted alien warp archway + shimmering plasma veil!
      for (const sx of [-1.00, 1.00]) S.bevel(0.38, 2.18, 0.52, sx, 1.35, 0, main, { l: L_STEEL });
      S.bevel(2.38, 0.42, 0.56, 0, 2.48, 0, trim, { l: L_STEEL });
      S.ring(0.88, 0.06, 0, 1.36, 0, glow, { n: 18, r: [HPI, 0, 0], emis: 1.05, jit: 0 });
      S.box(1.52, 1.88, 0.10, 0, 1.32, 0, warm, { emis: 1.15, jit: 0 });
    } else {
      // Iconic HAND OF NOD: Armored 5-Fingered Fist cradling a crimson plasma orb!
      S.bevel(2.48, 0.88, 2.26, 0, 0.68, 0, main, { l: L_STEEL });
      S.bevel(1.30, 1.36, 0.86, 0, 1.66, -0.15, dark, { l: L_STEEL });
      for (let f = -1.5; f <= 1.5; f += 1) {
        S.bevel(0.24, 1.02 + (1.5 - Math.abs(f)) * 0.24, 0.28, f * 0.30, 2.58, -0.18, main, { l: L_STEEL, r: [0.14, 0, 0] });
      }
      S.bevel(0.24, 0.72, 0.26, 0.68, 2.08, 0.14, trim, { l: L_STEEL, r: [0.22, 0, -0.45] });
      S.sph(0.34, 0, 2.38, 0.22, glow, { emis: 1.25, jit: 0 });
      S.box(0.96, 0.74, 0.24, 0, 0.62, 1.08, COL.black, { jit: 0 });
    }
  } else if (type === 'factory') {
    basePad(4.5, 3.9);
    if (scrin) {
      // Scrin Warp Sphere + Counter-Rotating Gyroscopic Plasma Ring!
      S.cyl(1.72, 0.58, 0, 0.56, 0, dark, { n: 8, l: L_STEEL });
      S.sph(1.04, 0, 1.88, 0, glow, { emis: 1.05, jit: 0, w: 14, h: 10 });
      for (let k = 0; k < 4; k++) {
        const a = k * HPI + PI / 4;
        S.wedge(0.32, 2.18, 0.44, Math.cos(a) * 1.32, 1.50, Math.sin(a) * 1.32, trim, { r: [0, -a, 0.28], l: L_STEEL });
      }
      const DS = new Soup();
      DS.ring(1.38, 0.08, 0, 0, 0, warm, { n: 22, emis: 1.15, jit: 0 });
      dish = new THREE.Mesh(DS.build(), MAT.world);
      dish.position.set(0, 1.88, 0);
      group.add(dish);
    } else {
      // Sculpted War Factory with pitched hangar roof, twin exhausts & rotating radar!
      S.bevel(3.60, 1.38, 2.28, 0, 0.94, -0.45, main, { l: L_STEEL });
      S.bevel(3.04, 0.46, 1.78, 0, 1.82, -0.45, dark, { l: L_STEEL });
      for (const sx of [-1.25, 1.25]) S.cyl(0.16, 0.85, sx, 2.15, -1.05, COL.steelD, { n: 8, l: L_STEEL });
      S.box(1.98, 1.08, 0.36, 0, 0.78, 0.70, COL.black, { jit: 0 });
      S.bevel(2.30, 0.14, 1.22, 0, 0.31, 1.24, COL.hazard, { l: L_HAZARD, jit: 0 });
      for (const sx of [-1.50, 1.50]) S.bevel(0.36, 1.30, 0.38, sx, 1.48, 0.48, trim, { l: L_STEEL });
      S.box(2.08, 0.15, 0.14, 0, 1.44, 0.74, warm, { emis: 0.95, jit: 0 });
      const DS = new Soup();
      DS.cyl(0.08, 0.32, 0, 0.16, 0, COL.steelL, { n: 6, l: L_STEEL });
      DS.bevel(0.85, 0.14, 0.10, 0, 0.34, 0, trim, { l: L_STEEL });
      dish = new THREE.Mesh(DS.build(), MAT.world);
      dish.position.set(0.95, 2.05, -0.45); dish.castShadow = true;
      group.add(dish);
    }
  } else if (type === 'tech') {
    basePad(3.5, 3.3);
    S.bevel(2.58, 1.28, 2.26, 0, 0.90, 0, main, { l: L_STEEL });
    S.bevel(1.58, 0.72, 1.48, 0, 1.86, 0, dark, { l: L_STEEL });
    S.box(1.16, 0.18, 1.54, 0, 1.94, 0, glow, { emis: 1.0, jit: 0 });
    const DS = new Soup();
    if (scrin) {
      DS.sph(0.42, 0, 0.64, 0, warm, { emis: 1.2, jit: 0 });
      DS.ring(0.76, 0.05, 0, 0.64, 0, glow, { n: 18, emis: 1.1, jit: 0 });
      for (let k = 0; k < 3; k++) { const a = k * TAU / 3; DS.shard(0.14, 0.88, Math.cos(a) * 0.68, 0.64, Math.sin(a) * 0.68, glow, { emis: 1.05, jit: 0 }); }
    } else {
      DS.cyl(0.15, 0.68, 0, 0.34, 0, COL.steelL, { n: 8, l: L_STEEL });
      DS.add(gDome(14, 5), { s: [0.92, 0.40, 0.92], p: [0, 0.80, 0.14], r: [0.75, 0, 0], c: COL.concL, l: L_STEEL, smooth: true });
      DS.cyl(0.055, 0.56, 0, 0.90, 0.40, glow, { n: 6, r: [0.75, 0, 0], emis: 0.95, jit: 0 });
    }
    dish = new THREE.Mesh(DS.build(), MAT.world);
    dish.position.set(0, 2.20, 0); dish.castShadow = true;
    group.add(dish);
  } else if (type === 'turret1') {
    basePad(2.0, 2.0);
    S.cyl(0.72, 1.18, 0, 0.82, 0, dark, { n: scrin ? 6 : 10, rt: 0.78, l: L_CONC });
    const TS = new Soup();
    if (scrin) {
      TS.sph(0.46, 0, 0.32, 0, main, { w: 10, h: 7 });
      TS.ring(0.58, 0.055, 0, 0.32, 0, warm, { n: 16, emis: 1.1, jit: 0 });
    } else {
      TS.bevel(0.72, 0.44, 0.78, 0, 0.22, 0, main, { l: L_STEEL });
      for (const sx of [-0.19, 0.19]) TS.cyl(0.055, 0.86, sx, 0.22, 0.68, COL.steelL, { n: 8, r: [HPI, 0, 0], l: L_STEEL });
      TS.box(0.28, 0.12, 0.22, 0, 0.48, -0.05, warm, { emis: 0.9, jit: 0 });
    }
    turret = new THREE.Mesh(TS.build(), MAT.world);
    turret.position.set(0, 1.40, 0); turret.castShadow = true;
    group.add(turret);
  } else if (type === 'turret2') {
    basePad(2.2, 2.2);
    S.cyl(0.86, 0.84, 0, 0.66, 0, dark, { n: scrin ? 6 : 10, rt: 0.82, l: L_CONC });
    const TS = new Soup();
    TS.bevel(0.86, 0.48, 0.90, 0, 0.24, -0.04, main, { l: L_STEEL });
    TS.cyl(0.085, 1.24, 0, 0.26, 0.86, gdi ? COL.steelL : trim, { n: 10, r: [HPI, 0, 0], l: L_STEEL });
    TS.box(0.26, 0.16, 0.18, 0, 0.26, gdi ? 0.50 : 1.46, warm, { emis: 1.05, jit: 0 });
    turret = new THREE.Mesh(TS.build(), MAT.world);
    turret.position.set(0, 1.10, 0); turret.castShadow = true;
    group.add(turret);
  } else if (type === 'obelisk' || type === 'sonic') {
    basePad(2.5, 2.5);
    if (scrin) {
      // SCRIN STORM COLUMN: Sculpted alien lightning monolith + glowing plasma halo!
      S.cyl(0.98, 0.70, 0, 0.56, 0, dark, { n: 6, rt: 0.72, l: L_STEEL });
      S.cyl(0.58, 3.08, 0, 2.32, 0, main, { n: 6, rt: 0.34, l: L_STEEL });
      S.ring(0.76, 0.06, 0, 3.35, 0, warm, { n: 18, emis: 1.15, jit: 0 });
      S.sph(0.42, 0, 4.12, 0, warm, { emis: 1.35, jit: 0 });
      for (let k = 0; k < 3; k++) {
        const a = k * TAU / 3;
        S.shard(0.17, 1.32, Math.cos(a) * 0.60, 3.58, Math.sin(a) * 0.60, glow, { emis: 1.2, jit: 0 });
      }
    } else if (!gdi) {
      // Iconic NOD OBELISK OF LIGHT!
      S.cyl(0.98, 0.68, 0, 0.56, 0, dark, { n: 6, rt: 0.72, l: L_STEEL });
      S.cyl(0.64, 3.18, 0, 2.42, 0, main, { n: 4, rt: 0.26, r: [0, PI / 4, 0], l: L_STEEL, rough: 0.30 });
      for (const s of [-1, 1]) {
        S.wedge(0.18, 2.3, 0.42, s * 0.44, 1.85, 0, trim, { l: L_STEEL, r: [0, s > 0 ? HPI : -HPI, 0] });
        S.box(0.11, 2.8, 0.11, s * 0.26, 2.25, 0, glow, { emis: 0.95, jit: 0 });
      }
      S.shard(0.34, 0.96, 0, 4.22, 0, glow, { emis: 1.35, jit: 0 });
    } else {
      // Iconic GDI SONIC EMITTER!
      S.cyl(0.94, 0.98, 0, 0.74, 0, dark, { n: 10, rt: 0.78, l: L_CONC });
      const TS = new Soup();
      TS.bevel(0.96, 0.66, 0.82, 0, 0.35, -0.1, main, { l: L_STEEL });
      TS.add(gDome(14, 5), { s: [0.72, 0.38, 0.72], p: [0, 0.38, 0.44], r: [HPI, 0, 0], c: COL.steelL, l: L_STEEL, smooth: true });
      TS.ring(0.58, 0.05, 0, 0.38, 0.48, glow, { n: 16, r: [HPI, 0, 0], emis: 1.15, jit: 0 });
      TS.sph(0.24, 0, 0.38, 0.66, glow, { emis: 1.25, jit: 0 });
      turret = new THREE.Mesh(TS.build(), MAT.world);
      turret.position.set(0, 1.24, 0); turret.castShadow = true;
      group.add(turret);
    }
  } else if (type === 'super') {
    basePad(4.5, 4.3);
    if (gdi) {
      // GDI ION CANNON CONTROL CENTER
      S.bevel(3.48, 1.14, 3.08, 0, 0.82, 0, main, { l: L_STEEL });
      S.cyl(1.18, 1.04, 0, 1.86, 0, dark, { n: 12, rt: 0.8, l: L_STEEL });
      S.ring(1.06, 0.07, 0, 2.34, 0, glow, { n: 20, emis: 1.1, jit: 0 });
      S.cyl(0.64, 0.24, 0, 2.44, 0, glow, { n: 12, emis: 1.25, jit: 0 });
      for (const sx of [-1.25, 1.25]) S.bevel(0.38, 1.72, 0.38, sx, 1.68, -0.82, trim, { l: L_STEEL });
      const DS = new Soup();
      DS.add(gDome(16, 6), { s: [1.42, 0.58, 1.42], p: [0, 0.2, 0], r: [0.35, 0, 0], c: COL.concL, l: L_STEEL, smooth: true });
      DS.cyl(0.085, 0.94, 0, 0.68, 0.26, glow, { n: 8, r: [0.35, 0, 0], emis: 1.25, jit: 0 });
      dish = new THREE.Mesh(DS.build(), MAT.world);
      dish.position.set(0, 2.48, 0); dish.castShadow = true;
      group.add(dish);
    } else if (scrin) {
      // SCRIN RIFT GENERATOR with dual counter-tilted plasma rings!
      S.cyl(1.88, 0.98, 0, 0.72, 0, dark, { n: 6, rt: 0.72, l: L_STEEL });
      for (let k = 0; k < 4; k++) {
        const a = k * HPI;
        S.wedge(0.36, 2.52, 0.56, Math.cos(a) * 1.32, 1.76, Math.sin(a) * 1.32, main, { r: [0, -a, 0.24], l: L_STEEL });
      }
      S.sph(0.68, 0, 2.60, 0, glow, { emis: 1.25, jit: 0, w: 14, h: 10 });
      const DS = new Soup();
      DS.ring(1.24, 0.085, 0, 0, 0, warm, { n: 22, emis: 1.2, jit: 0 });
      DS.ring(1.04, 0.06, 0, 0, 0, glow, { n: 20, r: [0.65, 0, 0], emis: 1.1, jit: 0 });
      dish = new THREE.Mesh(DS.build(), MAT.world);
      dish.position.set(0, 2.60, 0);
      group.add(dish);
    } else {
      // TEMPLE OF NOD: Iconic Obsidian Pyramid + Twin Swept Horns + Tiberium Nuke Silo!
      S.cyl(2.32, 1.14, 0, 0.82, 0, main, { n: 4, rt: 0.64, r: [0, PI / 4, 0], l: L_STEEL, rough: 0.32 });
      S.cyl(1.50, 1.24, 0, 1.96, 0, dark, { n: 4, rt: 0.44, r: [0, PI / 4, 0], l: L_STEEL, rough: 0.32 });
      S.ring(0.72, 0.065, 0, 2.58, 0, glow, { n: 18, emis: 1.15, jit: 0 });
      S.cyl(0.56, 0.34, 0, 2.68, 0, glow, { n: 10, emis: 1.25, jit: 0 });
      S.cone(0.36, 1.26, 0, 3.24, 0, COL.tibG, { n: 10, emis: 0.9, jit: 0 });
      for (const sx of [-1.20, 1.20]) S.wedge(0.32, 2.20, 0.56, sx, 1.50, 0.88, trim, { l: L_STEEL, r: [-0.25, 0, 0] });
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
  S.bevel(2.35, 0.28, 2.35, 0, 0.14, 0, COL.concD, { l: L_CONC, ch: 0.06 });
  for (const sx of [-0.95, 0.95]) for (const sz of [-0.95, 0.95]) {
    S.bevel(0.26, 0.24, 0.26, sx, 0.32, sz, COL.steelD, { l: L_STEEL });
  }
  for (const [sx, sz] of [[-0.65, -0.65], [0.65, -0.65], [0.65, 0.65], [-0.65, 0.65]]) {
    S.cyl(0.085, 2.55, sx * 0.72, 1.42, sz * 0.72, COL.steelL, { n: 8, r: [sz * 0.22, 0, -sx * 0.22], l: L_STEEL });
  }
  S.cyl(0.58, 0.48, 0, 0.54, 0, COL.steelD, { n: 10, l: L_STEEL });
  S.cyl(0.28, 2.35, 0, 1.88, 0, COL.tibG, { n: 10, emis: 0.82, l: L_CRYSTAL, jit: 0 });
  S.bevel(0.90, 0.26, 0.90, 0, 2.58, 0, COL.hazard, { l: L_HAZARD, jit: 0 });
  S.shard(0.25, 0.98, 0, 3.28, 0, COL.tibG, { emis: 1.25, jit: 0 });
  const mesh = new THREE.Mesh(S.build(), MAT.world);
  mesh.castShadow = true; mesh.receiveShadow = true;
  group.add(mesh);
  const RS = new Soup();
  RS.ring(0.58, 0.055, 0, 0, 0, COL.steelL, { n: 16, l: L_STEEL });
  for (let i = 0; i < 4; i++) {
    const a = i * HPI;
    RS.bevel(0.20, 0.16, 0.54, Math.cos(a) * 0.54, 0, Math.sin(a) * 0.54, COL.steelL, { r: [0, -a, 0], l: L_STEEL });
  }
  const rotor = new THREE.Mesh(RS.build(), MAT.world);
  rotor.position.set(0, 1.65, 0);
  group.add(rotor);
  return { group, rotor };
}

// Garrisonable Neutral Civilian Building (Multi-Story Urban Tower) / Reinforced Military Bunker
function buildGarrisonModel(urban = false) {
  const group = new THREE.Group();
  const S = new Soup();
  S.bevel(2.70, 0.22, 2.70, 0, 0.11, 0, COL.concD, { l: L_CONC, ch: 0.06 });
  if (urban) {
    // Detailed 3-story urban office building with recessed glass windows, cornice & rooftop HVAC!
    S.bevel(2.20, 2.35, 2.20, 0, 1.38, 0, COL.concL, { l: L_CONC, ch: 0.05 });
    S.bevel(2.38, 0.18, 2.38, 0, 2.58, 0, COL.concD, { l: L_CONC, ch: 0.06 });
    S.box(2.32, 0.12, 2.32, 0, 1.44, 0, COL.concD, { l: L_CONC });
    // Rooftop HVAC unit, access hatch & antenna
    S.bevel(0.68, 0.34, 0.56, -0.42, 2.82, -0.35, COL.steel, { l: L_STEEL });
    S.cyl(0.18, 0.12, 0.48, 2.72, 0.36, COL.steelD, { n: 10, l: L_STEEL });
    S.cyl(0.03, 0.85, 0.65, 3.08, -0.58, COL.steelL, { n: 5 });
    for (const fy of [0.80, 1.88]) for (const ox of [-0.58, 0, 0.58]) {
      S.box(0.32, 0.34, 2.26, ox, fy, 0, COL.black, { jit: 0 });
      S.box(2.26, 0.34, 0.32, 0, fy, ox, COL.black, { jit: 0 });
    }
  } else {
    // Reinforced concrete military pillbox bunker with sloped armor roof & firing slits!
    S.bevel(2.30, 1.15, 2.30, 0, 0.78, 0, COL.conc, { l: L_CONC, ch: 0.08 });
    S.bevel(1.72, 0.44, 1.72, 0, 1.54, 0, COL.concD, { l: L_CONC, ch: 0.12 });
    S.box(1.56, 0.24, 2.36, 0, 0.94, 0, COL.black, { jit: 0 });
    S.box(2.36, 0.24, 1.56, 0, 0.94, 0, COL.black, { jit: 0 });
    for (const sx of [-1.05, 1.05]) for (const sz of [-1.05, 1.05]) {
      S.bevel(0.28, 1.24, 0.28, sx, 0.82, sz, COL.steelD, { l: L_STEEL });
    }
    S.cyl(0.035, 0.78, 0.58, 2.08, -0.58, COL.steelL, { n: 5 });
  }
  const mesh = new THREE.Mesh(S.build(), MAT.world);
  mesh.castShadow = true; mesh.receiveShadow = true;
  group.add(mesh);
  return { group };
}

