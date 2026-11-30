const MAP_N = 56, MAP_H = 28;

function buildMap(seed, zoneIdx, matchMode = '1v1') {
  const mode = matchMode === true ? '2v2' : (matchMode || '1v1');
  const is2v2 = mode === '2v2';
  const isFFA = mode === '1v1v1';
  const rng = makeRng(seed * 7919 + 137);
  const zIdx = ((zoneIdx % ZONES.length) + ZONES.length) % ZONES.length;
  const zone = ZONES[zIdx];
  const group = new THREE.Group();
  const pieces = [];

  const cEarth = C(zone.earth), cEarthD = C(zone.earthD), cRock = C(zone.rock), cRockD = C(zone.rockD), cRoad = C(zone.road);
  const cConc = COL.conc, cConcD = COL.concD;

  // Tactical bases: 1v1 (2 corners), 1v1v1 FFA (equilateral triangle SW/SE/N), 2v2 (4 corners)
  const pBase = isFFA ? { x: -17, z: 16, sx: 1, sz: 1 } : { x: -17, z: 17, sx: 1, sz: 1 };
  const eBase = isFFA ? { x: 17, z: 16, sx: -1, sz: 1 } : { x: 17, z: -17, sx: -1, sz: -1 };
  const bases = isFFA ? [
    pBase,
    eBase,
    { x: 0, z: -18, sx: 1, sz: -1 },
  ] : [
    pBase,
    eBase,
    { x: 17, z: 17, sx: -1, sz: 1 },
    { x: -17, z: -17, sx: 1, sz: -1 },
  ];
  const activeBases = isFFA ? bases : is2v2 ? bases : [pBase, eBase];

  // Layout-specific road networks (0=Dustbowl, 1=Small Town, 2=Redzone, 3=Pipeline Problems, 4=Barstow Badlands)
  function roadFactor(x, z) {
    if (zIdx === 1) {
      // Small Town USA: orthogonal urban avenues + central square plaza
      const ax = smooth(2.2, 1.0, Math.abs(x)) * smooth(24, 19, Math.abs(z));
      const az = smooth(2.2, 1.0, Math.abs(z)) * smooth(24, 19, Math.abs(x));
      const sq = smooth(6.2, 4.2, Math.max(Math.abs(x), Math.abs(z)));
      const ring = smooth(1.8, 0.8, Math.abs(Math.max(Math.abs(x), Math.abs(z)) - 13.5)) * smooth(22, 17, Math.max(Math.abs(x), Math.abs(z)));
      return sat(Math.max(ax, az, sq * 0.85, ring * 0.75));
    }
    if (zIdx === 2) {
      // Redzone Rampage: crater ring highway + 4 radial spokes
      const rad = Math.hypot(x, z);
      const ring = smooth(2.3, 1.0, Math.abs(rad - 11.5));
      const d1 = smooth(2.3, 1.1, Math.abs(x + z) * 0.7071) * smooth(24, 17, Math.abs((x - z) * 0.7071));
      const d2 = smooth(2.1, 1.0, Math.abs(x - z) * 0.7071) * smooth(24, 17, Math.abs((x + z) * 0.7071));
      return sat(Math.max(ring, d1, d2 * ((is2v2 || isFFA) ? 1 : 0.75)));
    }
    if (zIdx === 3) {
      // Pipeline Problems: twin industrial service roads flanking the central pipeline + wide cross-bridges
      const dPipe = Math.abs(x - z) * 0.7071;
      const twin = smooth(2.1, 0.95, Math.abs(dPipe - 7.8)) * smooth(24, 18, Math.abs((x + z) * 0.7071));
      const cross = smooth(2.8, 1.3, Math.abs(x + z) * 0.7071) * smooth(24, 18, dPipe);
      const south = smooth(1.9, 0.9, Math.abs(z - 15.5)) * smooth(20, 15, Math.abs(x));
      return sat(Math.max(twin, cross, isFFA ? south : south * 0.45));
    }
    if (zIdx === 4) {
      // Barstow Badlands: winding Mojave canyon highway + flanking ridge tracks
      const dMain = Math.abs(x + z) * 0.7071;
      const curve = Math.abs((x + z) * 0.7071 - Math.sin((x - z) * 0.14) * 2.2);
      const mainHwy = smooth(2.7, 1.3, curve) * smooth(24, 17, Math.abs((x - z) * 0.7071));
      const ridgeS = smooth(2.0, 0.95, Math.abs(z - 15.5)) * smooth(21, 16, Math.abs(x));
      const ridgeN = smooth(1.9, 0.9, Math.abs(x)) * smooth(22, 16, Math.abs(z));
      return sat(Math.max(mainHwy, ridgeS * (isFFA ? 0.95 : 0.65), ridgeN * (isFFA ? 0.85 : 0.55), smooth(2.2, 1.0, dMain) * 0.35));
    }
    // Tournament Dustbowl: main diagonal highway + flanking arcs
    const dMain = Math.abs(x + z) * 0.7071;
    const along = (x - z) * 0.7071;
    let r = smooth(2.9, 1.4, dMain) * smooth(24, 17, Math.abs(along));
    const dFlank1 = Math.abs(Math.hypot(x + 14, z + 14) - 18);
    const dFlank2 = Math.abs(Math.hypot(x - 14, z - 14) - 18);
    r = Math.max(r, smooth(2.1, 1.0, Math.min(dFlank1, dFlank2)) * smooth(25, 21, Math.max(Math.abs(x), Math.abs(z))));
    if (isFFA) r = Math.max(r, smooth(2.1, 1.0, Math.abs(z - 15.5)) * smooth(20, 15, Math.abs(x)));
    return sat(r);
  }

  // Water/trench channel with wide tactical bridges
  function riverFactor(x, z) {
    if (zIdx === 1) {
      // Small Town USA: horizontal town canal with 3 bridges (W, Center, E)
      const dC = Math.abs(z);
      const br = Math.max(
        smooth(3.8, 2.2, Math.abs(x)),
        smooth(3.2, 1.8, Math.abs(x + 14)),
        smooth(3.2, 1.8, Math.abs(x - 14))
      );
      return sat(smooth(2.0, 0.95, dC) * (1 - br));
    }
    if (zIdx === 2) {
      // Redzone Rampage: glowing central ion crater pit (impassable liquid basin at center)
      const rad = Math.hypot(x, z);
      return sat(smooth(4.8, 2.9, rad));
    }
    if (zIdx === 3) {
      // Pipeline Problems: central industrial Tiberium coolant canal under the twin pipelines + 3 heavy bridges
      const dPipe = Math.abs(x - z) * 0.7071;
      const br = Math.max(
        smooth(4.0, 2.3, Math.abs(x + z) * 0.7071),
        smooth(3.4, 1.9, Math.hypot(x + 14.5, z + 14.5)),
        smooth(3.4, 1.9, Math.hypot(x - 14.5, z - 14.5))
      );
      return sat(smooth(2.1, 1.0, dPipe) * (1 - br));
    }
    if (zIdx === 4) {
      // Barstow Badlands: winding desert oasis arroyo with 3 wide canyon crossings
      const dWash = Math.abs(z - Math.sin(x * 0.16) * 3.2);
      const br = Math.max(
        smooth(4.0, 2.3, Math.abs(x)),
        smooth(3.5, 2.0, Math.abs(x + 14.5)),
        smooth(3.5, 2.0, Math.abs(x - 14.5))
      );
      return sat(smooth(2.0, 0.95, dWash) * (1 - br));
    }
    // Dustbowl: NW-SE river with 3 bridges
    const dCenter = Math.abs(x - z) * 0.7071;
    const bridgeMain = smooth(3.6, 2.2, Math.abs(x + z) * 0.7071);
    const bridgeNW = smooth(3.2, 1.8, Math.hypot(x + 15, z + 15));
    const bridgeSE = smooth(3.2, 1.8, Math.hypot(x - 15, z - 15));
    const bridge = Math.max(bridgeMain, bridgeNW, bridgeSE);
    return sat(smooth(2.3, 1.1, dCenter) * (1 - bridge));
  }

  // Rock mesas (tactical choke points; auto-filtered clear of all active bases in 1v1, 1v1v1 & 2v2!)
  const rawMesas = zIdx === 1 ? [
    { x: -7.5, z: -7.0, rx: 2.8, rz: 2.6, h: 2.0 },
    { x: 7.5, z: 7.0, rx: 2.8, rz: 2.6, h: 2.0 },
  ] : zIdx === 2 ? [
    { x: -8.5, z: 0, rx: 2.5, rz: 4.2, h: 2.6 },
    { x: 8.5, z: 0, rx: 2.5, rz: 4.2, h: 2.6 },
    { x: 0, z: -9.5, rx: 3.6, rz: 2.2, h: 2.3 },
    { x: 0, z: 9.5, rx: 3.6, rz: 2.2, h: 2.3 },
  ] : zIdx === 3 ? [
    { x: -11.5, z: -11.5, rx: 3.0, rz: 2.8, h: 2.2 },
    { x: 11.5, z: 11.5, rx: 3.0, rz: 2.8, h: 2.2 },
    { x: -24.0, z: -23.0, rx: 4.2, rz: 4.0, h: 2.8 },
    { x: 24.0, z: 23.0, rx: 4.2, rz: 4.0, h: 2.8 },
  ] : zIdx === 4 ? [
    { x: -8.5, z: -4.2, rx: 3.4, rz: 2.5, h: 2.9 },
    { x: 8.5, z: 4.2, rx: 3.4, rz: 2.5, h: 2.9 },
    { x: -23.5, z: -12.0, rx: 4.2, rz: 3.8, h: 3.6 },
    { x: 23.5, z: 12.0, rx: 4.2, rz: 3.8, h: 3.6 },
  ] : [
    { x: -7.5, z: -6.5, rx: 3.8, rz: 3.2, h: 2.5 },
    { x: 7.5, z: 6.5, rx: 3.8, rz: 3.2, h: 2.5 },
    { x: -24.5, z: -23.5, rx: 4.5, rz: 4.5, h: 3.2 },
    { x: 24.5, z: 23.5, rx: 4.5, rz: 4.5, h: 3.2 },
  ];
  const mesas = rawMesas.filter(m => activeBases.every(b => Math.hypot(m.x - b.x, m.z - b.z) >= 11.2));

  function mesaHeight(x, z) {
    let h = 0;
    for (const m of mesas) {
      const d = Math.hypot((x - m.x) / m.rx, (z - m.z) / m.rz);
      if (d < 1.35) {
        const n = fbm(x * 0.25 + seed, z * 0.25 + seed, 11, 3);
        h = Math.max(h, smooth(1.25, 0.55, d + (n - 0.5) * 0.35) * m.h);
      }
    }
    return h;
  }

  function heightAt(x, z) {
    if (Math.abs(x) > MAP_H + 1 || Math.abs(z) > MAP_H + 1) return -4;
    const n = fbm(x * 0.08 + seed * 1.7, z * 0.08 + seed * 1.3, 5, 3) - 0.5;
    let flatBase = 0;
    for (const b of activeBases) flatBase = Math.max(flatBase, smooth(13, 8, Math.hypot(x - b.x, z - b.z)));
    const rf = roadFactor(x, z);
    const rv = riverFactor(x, z) * (1 - flatBase);
    let h = n * 0.65 * (1 - flatBase * 0.9) * (1 - rf * 0.85);
    h += mesaHeight(x, z) * (1 - flatBase);
    h -= rv * 1.35;
    return h;
  }

  // Build 4x4 terrain chunks for diorama crumble & rise
  const CH = 4, STEP = MAP_N / CH;
  const strataCols = zone.strata.map(h => C(h));
  const slabDepth = 5.4;

  for (let cj = 0; cj < CH; cj++) for (let ci = 0; ci < CH; ci++) {
    const x0 = -MAP_H + ci * STEP, z0 = -MAP_H + cj * STEP;
    const cx = x0 + STEP * 0.5, cz = z0 + STEP * 0.5;
    const S = new Soup();
    const res = 20, du = STEP / res;
    const H = [];
    for (let j = 0; j <= res; j++) {
      H[j] = [];
      for (let i = 0; i <= res; i++) H[j][i] = heightAt(x0 + i * du, z0 + j * du);
    }

    for (let j = 0; j < res; j++) for (let i = 0; i < res; i++) {
      const lx0 = i * du - STEP * 0.5, lz0 = j * du - STEP * 0.5;
      const lx1 = lx0 + du, lz1 = lz0 + du;
      const wx = x0 + (i + 0.5) * du, wz = z0 + (j + 0.5) * du;
      const h00 = H[j][i], h10 = H[j][i + 1], h01 = H[j + 1][i], h11 = H[j + 1][i + 1];
      const hm = (h00 + h10 + h01 + h11) * 0.25;
      const rf = roadFactor(wx, wz), mh = mesaHeight(wx, wz);
      let onPad = 0;
      for (const b of activeBases) onPad = Math.max(onPad, smooth(8.6, 5.4, Math.hypot(wx - b.x, wz - b.z)));
      let col = mixC(cEarthD, cEarth, sat(0.45 + fbm(wx * 0.16, wz * 0.16, 17, 2) * 0.7));
      let layer = L_DIRT, rough = 0.94;
      if (mh > 0.62) { col = mixC(cRockD, cRock, sat((mh - 0.45) * 0.55)); layer = L_ROCK; rough = 0.90; }
      else if (rf > 0.48) { col = mixC(col, mixC(cRoad, cConcD, 0.2), smooth(0.42, 0.72, rf)); layer = L_ASPHALT; rough = 0.84; }
      else if (onPad > 0.52) { col = mixC(col, cConcD, smooth(0.45, 0.82, onPad) * 0.55); layer = L_CONC; rough = 0.88; }
      else if (rf > 0.22) { col = mixC(col, cRoad, smooth(0.22, 0.52, rf) * 0.48); }
      else if (onPad > 0.18) { col = mixC(col, cConcD, smooth(0.18, 0.58, onPad) * 0.26); }
      if (hm < -0.4) { col = mulC(cEarthD, 0.72); rough = 0.58; }
      const p00 = [lx0, h00, lz0], p10 = [lx1, h10, lz0], p01 = [lx0, h01, lz1], p11 = [lx1, h11, lz1];
      S.tri(p00, p01, p10, col, layer, rough, { uvs: 0.28 });
      S.tri(p10, p01, p11, col, layer, rough, { uvs: 0.28 });
    }

    // Stratified geological slab side walls on chunk perimeter
    const addWall = (pts, outDir) => {
      const layers = strataCols.length;
      for (let k = 0; k < pts.length - 1; k++) {
        const a = pts[k], b = pts[k + 1];
        for (let s = 0; s < layers; s++) {
          const yTop0 = s === 0 ? a[1] : lerp(a[1], -slabDepth, s / layers);
          const yBot0 = lerp(a[1], -slabDepth, (s + 1) / layers);
          const yTop1 = s === 0 ? b[1] : lerp(b[1], -slabDepth, s / layers);
          const yBot1 = lerp(b[1], -slabDepth, (s + 1) / layers);
          const sc = strataCols[s];
          const A = [a[0], yTop0, a[2]], B = [b[0], yTop1, b[2]], C0 = [b[0], yBot1, b[2]], D = [a[0], yBot0, a[2]];
          if (outDir > 0) S.quad(A, B, C0, D, sc, L_ROCK, 0.94, { uvs: 0.22 });
          else S.quad(A, D, C0, B, sc, L_ROCK, 0.94, { uvs: 0.22 });
        }
      }
    };
    const eTop = [], eBot = [], eLeft = [], eRight = [];
    for (let i = 0; i <= res; i++) {
      eTop.push([i * du - STEP * 0.5, H[0][i], -STEP * 0.5]);
      eBot.push([i * du - STEP * 0.5, H[res][i], STEP * 0.5]);
      eLeft.push([-STEP * 0.5, H[i][0], i * du - STEP * 0.5]);
      eRight.push([STEP * 0.5, H[i][res], i * du - STEP * 0.5]);
    }
    addWall(eTop, 1); addWall(eBot, -1); addWall(eLeft, -1); addWall(eRight, 1);

    // Rich zone-specific battlefield props baked cleanly into chunk (zero extra draw calls!)
    const colTree = zIdx === 1 ? C(0x3a6434) : zIdx === 4 ? C(0x6e6c38) : zIdx === 0 ? C(0x64623c) : C(0x2e4a38);
    const colTrunk = C(0x4a3828);
    const colCont1 = C(0x7c4832), colCont2 = C(0x3a586c), colCar = C(0x88949c), colPipe = C(0x5c6670);
    for (let j = 0; j < res; j += 2) for (let i = 0; i < res; i += 2) {
      const wx = x0 + (i + 0.5) * du, wz = z0 + (j + 0.5) * du;
      const lx = wx - cx, lz = wz - cz;
      const hy = heightAt(wx, wz);
      if (zIdx === 0) {
        const dMain = Math.abs(wx + wz) * 0.7071, along = (wx - wz) * 0.7071;
        if (dMain < 0.45 && Math.abs(along) < 18 && ((Math.floor(along + 30) % 2) === 0)) {
          S.box(0.85, 0.04, 0.16, lx, hy + 0.03, lz, COL.hazard, { l: L_PLAIN, r: [0, -PI / 4, 0], jit: 0.04 });
        }
        // Concrete bridge parapets & Jersey barriers along main highway bridge
        if (Math.abs(wx - wz) < 3.8 && Math.abs(dMain - 2.3) < 0.5 && Math.abs(along) < 5.0) {
          S.bevel(1.05, 0.58, 0.30, lx, hy + 0.28, lz, cConc, { l: L_CONC, r: [0, -PI / 4, 0] });
        }
      } else if (zIdx === 1) {
        if ((Math.abs(wx) < 0.4 && Math.abs(wz) < 21 && (Math.floor(wz + 30) % 3 === 0)) ||
            (Math.abs(wz) < 0.4 && Math.abs(wx) < 21 && (Math.floor(wx + 30) % 3 === 0))) {
          S.box(0.65, 0.04, 0.16, lx, hy + 0.03, lz, COL.hazard, { l: L_PLAIN, r: [0, Math.abs(wx) < 0.4 ? HPI : 0, 0], jit: 0.04 });
        }
        // Urban canal bridge guardrails
        if (Math.abs(wz) < 2.2 && (Math.abs(Math.abs(wx) - 2.4) < 0.45 || Math.abs(Math.abs(wx) - 12.2) < 0.45 || Math.abs(Math.abs(wx) - 15.8) < 0.45)) {
          S.bevel(0.28, 0.56, 1.15, lx, hy + 0.26, lz, COL.concL, { l: L_CONC });
        }
      } else if (zIdx === 3) {
        // Pipeline Problems: Elevated Industrial Tiberium Pipelines running NW-SE flanking the central canal!
        const dPipe = Math.abs(wx - wz) * 0.7071;
        const along = (wx + wz) * 0.7071;
        if (Math.abs(dPipe - 3.6) < 0.65 && Math.abs(along) < 24 && Math.abs(along) > 3.2 && Math.abs(Math.abs(along) - 20.5) > 2.6) {
          // Horizontal pressurized steel pipe segment + support pier + glowing Tiberium flow valve!
          S.cyl(0.38, 2.15, lx, hy + 1.05, lz, colPipe, { n: 8, l: L_STEEL, r: [HPI, 0, -PI / 4] });
          S.box(0.22, 1.1, 0.22, lx, hy + 0.52, lz, COL.steelD, { l: L_STEEL, r: [0, PI / 4, 0] });
          if ((Math.floor(along + 32) % 4) === 0) {
            S.cyl(0.46, 0.28, lx, hy + 1.05, lz, COL.tibG, { n: 8, l: L_CRYSTAL, emis: 0.85, r: [HPI, 0, -PI / 4], jit: 0 });
          }
        }
        // Hazard lane dashes on cross-catwalk
        if (Math.abs(along) < 0.45 && dPipe < 18 && ((Math.floor(dPipe + 30) % 2) === 0)) {
          S.box(0.8, 0.04, 0.16, lx, hy + 0.03, lz, COL.hazard, { l: L_PLAIN, r: [0, -PI / 4, 0], jit: 0.04 });
        }
      } else if (zIdx === 4) {
        // Barstow Badlands: Rusted desert highway barriers & canyon road dashes
        const curve = Math.abs((wx + wz) * 0.7071 - Math.sin((wx - wz) * 0.14) * 2.2);
        if (curve < 0.48 && Math.abs(wx - wz) < 24 && ((Math.floor(wx - wz + 40) % 3) === 0)) {
          S.box(0.75, 0.04, 0.15, lx, hy + 0.03, lz, COL.hazard, { l: L_PLAIN, r: [0, -PI / 4, 0], jit: 0.04 });
        }
        if (Math.abs(wz - Math.sin(wx * 0.16) * 3.2) < 2.2 && (Math.abs(Math.abs(wx) - 2.6) < 0.5 || Math.abs(Math.abs(wx) - 12.2) < 0.5)) {
          S.bevel(0.30, 0.52, 1.05, lx, hy + 0.24, lz, COL.rust, { l: L_STEEL });
        }
      }
    }

    // Scattered geological rocks, war-torn ruins, shipping containers, industrial silos, trees & crystal spires!
    for (let k = 0; k < 22; k++) {
      const lx = (rng() - 0.5) * (STEP - 1.5), lz = (rng() - 0.5) * (STEP - 1.5);
      const wx = cx + lx, wz = cz + lz;
      let nearB = false;
      for (const b of activeBases) if (Math.hypot(wx - b.x, wz - b.z) < 11.2) nearB = true;
      if (nearB || roadFactor(wx, wz) > 0.18 || riverFactor(wx, wz) > 0.18) continue;
      const hy = heightAt(wx, wz);
      if (hy < -0.25) continue;
      const mh = mesaHeight(wx, wz);
      const onRim = Math.max(Math.abs(wx), Math.abs(wz)) > 22.8;
      if (mh > 0.7 || onRim) {
        const sc = rng.range(0.38, 1.12);
        S.rock(sc, lx, hy + sc * 0.2, lz, mixC(cRockD, cRock, rng()), { sq: rng.range(0.55, 0.92) });
        if (zIdx === 2 && rng.chance(0.45)) {
          // Redzone Rampage: glowing jagged Tiberium fissures & obsidian spires!
          S.shard(rng.range(0.18, 0.36), rng.range(1.2, 2.6), lx + rng.range(-0.4, 0.4), hy + 0.95, lz + rng.range(-0.4, 0.4), rng.chance(0.35) ? COL.tibB : COL.tibG, { emis: 0.9, r: [rng.range(-0.25, 0.25), rng() * TAU, rng.range(-0.25, 0.25)] });
        } else if (zIdx === 3 && rng.chance(0.52)) {
          // Pipeline Problems: Cylindrical Tiberium storage silos & industrial exhaust stacks!
          if (rng.chance(0.55)) {
            S.cyl(0.68, 1.35, lx, hy + 0.68, lz, colPipe, { n: 10, l: L_STEEL });
            S.cyl(0.72, 0.16, lx, hy + 1.32, lz, COL.hazard, { n: 10, l: L_STEEL });
            S.cyl(0.52, 0.22, lx, hy + 1.48, lz, COL.steelD, { n: 8, l: L_STEEL });
          } else {
            S.bevel(rng.range(1.3, 1.9), rng.range(0.72, 0.95), 0.80, lx, hy + 0.42, lz, rng.chance(0.5) ? colCont1 : colCont2, { l: L_STEEL, r: [0, rng() * PI, 0] });
          }
        } else if (zIdx === 4 && rng.chance(0.44)) {
          // Barstow Badlands: Sculpted desert hoodoo sandstone spires & rusted radar relay towers!
          if (rng.chance(0.28)) {
            S.cyl(0.10, 2.4, lx, hy + 1.2, lz, COL.rust, { n: 6, l: L_STEEL });
            S.cyl(0.55, 0.12, lx + 0.15, hy + 2.2, lz, COL.concL, { n: 8, l: L_STEEL, r: [0.45, rng() * TAU, 0] });
            S.box(0.14, 0.14, 0.14, lx, hy + 2.45, lz, COL.nodGlow, { l: L_PLAIN, emis: 1.0, jit: 0 });
          } else {
            S.rock(rng.range(0.55, 1.05), lx, hy + 0.55, lz, cRock, { sq: 1.55 });
          }
        } else if (zIdx === 1 && rng.chance(0.55)) {
          // Small Town USA: lush leafy trees & park clusters!
          const th = rng.range(0.65, 1.15);
          S.cyl(0.11, th, lx, hy + th * 0.5, lz, colTrunk, { n: 6, l: L_DIRT });
          S.ico(rng.range(0.45, 0.78), lx, hy + th + 0.28, lz, colTree, { d: 1, sc: [1.0, 0.85, 1.0], sway: 0.35, l: L_PLAIN });
        } else if (rng.chance(0.38)) {
          // Yellow Zone / Rim: weathered shipping containers, ruined concrete walls & steel rebar!
          const ang = rng() * PI;
          if (rng.chance(0.48)) {
            S.bevel(rng.range(1.3, 2.0), rng.range(0.68, 0.88), 0.78, lx, hy + 0.40, lz, rng.chance(0.5) ? colCont1 : colCont2, { l: L_STEEL, r: [0, ang, 0] });
          } else {
            S.bevel(rng.range(1.2, 2.2), rng.range(0.85, 1.85), 0.36, lx, hy + 0.65, lz, cConcD, { l: L_CONC, r: [0, ang, 0] });
            if (rng.chance(0.6)) S.cyl(0.06, 1.35, lx + 0.35, hy + 1.32, lz, COL.rust, { n: 5, l: L_STEEL, r: [0.22, ang, 0.16] });
          }
        }
      } else if (zIdx === 1 && rng.chance(0.36)) {
        // Small Town USA roadside trees & occasional abandoned civilian car!
        if (rng.chance(0.24)) {
          const ang = rng.chance(0.5) ? 0 : HPI;
          S.bevel(0.52, 0.24, 1.05, lx, hy + 0.16, lz, colCar, { l: L_STEEL, r: [0, ang, 0] });
          S.bevel(0.44, 0.18, 0.52, lx, hy + 0.34, lz, COL.concL, { l: L_STEEL, r: [0, ang, 0] });
        } else {
          const th = rng.range(0.55, 0.92);
          S.cyl(0.09, th, lx, hy + th * 0.5, lz, colTrunk, { n: 6, l: L_DIRT });
          S.ico(rng.range(0.38, 0.62), lx, hy + th + 0.22, lz, colTree, { d: 1, sc: [1.0, 0.82, 1.0], sway: 0.3, l: L_PLAIN });
        }
      } else if (rng.chance(0.35)) {
        S.rock(rng.range(0.14, 0.32), lx, hy + 0.06, lz, cRockD, { sq: 0.52 });
        if ((zIdx === 0 || zIdx === 4) && rng.chance(0.35)) {
          S.ico(rng.range(0.16, 0.28), lx + 0.22, hy + 0.12, lz + 0.15, colTree, { d: 0, sc: [1.1, 0.6, 1.1], sway: 0.25, l: L_PLAIN });
        }
      }
    }

    const mesh = new THREE.Mesh(S.build(), MAT.world);
    mesh.position.set(cx, 0, cz);
    mesh.castShadow = true; mesh.receiveShadow = true;
    group.add(mesh);
    pieces.push({ kind: 'chunk', mesh, cx, cy: 0, cz, spin: new THREE.Vector3((rng() - 0.5) * 1.4, (rng() - 0.5) * 0.7, (rng() - 0.5) * 1.4), delay: 0 });
  }

  // Toxic river / canal / crater water plane
  {
    const WS = new Soup();
    const wx = 26, wz = 26;
    WS.quad([-wx, -0.58, -wz], [-wx, -0.58, wz], [wx, -0.58, wz], [wx, -0.58, -wz], [1, 1, 1], L_PLAIN, 0.15, { uvs: 0.35 });
    const wMesh = new THREE.Mesh(WS.build(), MAT.water);
    wMesh.receiveShadow = true;
    group.add(wMesh);
    pieces.push({ kind: 'water', mesh: wMesh, cx: 0, cy: 0, cz: 0, spin: new THREE.Vector3(0.2, 0.1, 0.2), delay: 0 });
  }

  // Streetlamps & tactical beacons
  const envLights = [];
  const lampSpots = zIdx === 1
    ? [[-4.5, -4.5], [4.5, 4.5], [-4.5, 4.5], [4.5, -4.5]]
    : zIdx === 3
    ? [[-5.5, -5.5], [5.5, 5.5], [-2.8, 2.8], [2.8, -2.8]]
    : [[-9, 11], [9, -11], [-3.8, -0.8], [3.8, 0.8]];
  {
    const LS = new Soup();
    for (const [lx, lz] of lampSpots) {
      const ly = heightAt(lx, lz);
      if (ly < -0.3) continue;
      LS.cyl(0.09, 2.5, lx, ly + 1.25, lz, COL.steelD, { l: L_STEEL, n: 6 });
      LS.box(0.7, 0.12, 0.16, lx + 0.28, ly + 2.45, lz, COL.steelD, { l: L_STEEL });
      LS.box(0.28, 0.12, 0.22, lx + 0.52, ly + 2.38, lz, zIdx === 1 ? COL.gdiGlow : zIdx === 3 ? COL.tibG : COL.gdiWarm, { l: L_PLAIN, emis: 1.0, jit: 0 });
      envLights.push({ x: lx + 0.52, y: ly + 2.2, z: lz, c: zIdx === 1 ? 0x80c8ff : zIdx === 3 ? 0x58ff92 : 0xffaa48, I: 42, d: 11, flick: true });
    }
    const lMesh = new THREE.Mesh(LS.build(), MAT.world);
    lMesh.castShadow = true; lMesh.receiveShadow = true;
    group.add(lMesh);
    pieces.push({ kind: 'prop', mesh: lMesh, cx: 0, cy: 0, cz: 0, spin: new THREE.Vector3(0.5, 0.2, 0.5), delay: 0 });
  }

  // Tiberium Fields (balanced for 1v1, 1v1v1 3-way FFA, and 2v2!)
  const fields = isFFA ? [
    { x: -19, z: 4.5, blue: false, r: 4.3, count: 22 },
    { x: 19, z: 4.5, blue: false, r: 4.3, count: 22 },
    { x: -10.5, z: -17.5, blue: false, r: 4.2, count: 22 },
    { x: 0, z: 15.0, blue: true, r: 4.1, count: 18 },
    { x: -15.0, z: -5.5, blue: true, r: 4.1, count: 18 },
    { x: 15.0, z: -5.5, blue: true, r: 4.1, count: 18 },
  ] : is2v2 ? [
    { x: -19, z: 4.5, blue: false, r: 4.3, count: 20 },
    { x: 19, z: -4.5, blue: false, r: 4.3, count: 20 },
    { x: 19, z: 4.5, blue: false, r: 4.3, count: 20 },
    { x: -19, z: -4.5, blue: false, r: 4.3, count: 20 },
    { x: 0, z: -18, blue: true, r: 4.2, count: 18 },
    { x: 0, z: 18, blue: true, r: 4.2, count: 18 },
  ] : zIdx === 2 ? [
    { x: -19, z: 3.5, blue: false, r: 4.6, count: 24 },
    { x: 19, z: -3.5, blue: false, r: 4.6, count: 24 },
    { x: -14.5, z: -15.5, blue: true, r: 4.6, count: 22 },
    { x: 14.5, z: 15.5, blue: true, r: 4.6, count: 22 },
    { x: -5.5, z: -5.5, blue: true, r: 3.0, count: 12 },
    { x: 5.5, z: 5.5, blue: true, r: 3.0, count: 12 },
  ] : zIdx === 3 ? [
    { x: -19, z: 3.5, blue: false, r: 4.6, count: 24 },
    { x: 19, z: -3.5, blue: false, r: 4.6, count: 24 },
    { x: -13.5, z: -14.5, blue: true, r: 4.5, count: 22 },
    { x: 13.5, z: 14.5, blue: true, r: 4.5, count: 22 },
    { x: -4.2, z: 4.2, blue: true, r: 2.8, count: 11 },
    { x: 4.2, z: -4.2, blue: true, r: 2.8, count: 11 },
  ] : zIdx === 4 ? [
    { x: -19, z: 4.0, blue: false, r: 4.6, count: 24 },
    { x: 19, z: -4.0, blue: false, r: 4.6, count: 24 },
    { x: -14.5, z: -15.5, blue: true, r: 4.4, count: 20 },
    { x: 14.5, z: 15.5, blue: true, r: 4.4, count: 20 },
    { x: 0, z: -6.5, blue: true, r: 3.2, count: 14 },
  ] : [
    { x: -19, z: 3.5, blue: false, r: 4.6, count: 24 },
    { x: 19, z: -3.5, blue: false, r: 4.6, count: 24 },
    { x: -14.5, z: -15.5, blue: true, r: 4.4, count: 20 },
    { x: 14.5, z: 15.5, blue: true, r: 4.4, count: 20 },
  ];

  // Garrisonable Civilian Structures / Bunkers & Neutral Tiberium Spikes per Map Layout
  const garrisonSpots = zIdx === 1 ? [
    { x: -4.2, z: 4.2, urban: true },
    { x: 4.2, z: -4.2, urban: true },
    { x: -10.5, z: 4.5, urban: true },
    { x: 10.5, z: -4.5, urban: true },
  ] : zIdx === 3 ? [
    { x: -6.2, z: 6.2, urban: false },
    { x: 6.2, z: -6.2, urban: false },
  ] : zIdx === 4 ? [
    { x: -5.8, z: 6.0, urban: false },
    { x: 5.8, z: -6.0, urban: false },
  ] : zIdx === 2 ? [
    { x: -5.8, z: 5.8, urban: false },
    { x: 5.8, z: -5.8, urban: false },
  ] : [
    { x: -5.2, z: 5.2, urban: false },
    { x: 5.2, z: -5.2, urban: false },
  ];
  const spikeSpots = isFFA
    ? [[-8.0, 6.5], [6.0, 10.0], [-2.5, -9.5]]
    : zIdx === 1
    ? [[-18, -5.5], [18, 5.5]]
    : zIdx === 3
    ? [[-7.5, -13.5], [7.5, 13.5], [0, 0]]
    : zIdx === 4
    ? [[-16.5, -6.5], [16.5, 6.5]]
    : [[-6.5, -13.0], [6.5, 13.0]];

  const tib = [];
  const fissures = [];
  {
    const FS = new Soup();
    for (const f of fields) {
      const fy = heightAt(f.x, f.z);
      fissures.push({ x: f.x, y: fy, z: f.z, blue: f.blue, r: f.r });
      FS.cyl(0.95, 0.35, f.x, fy + 0.12, f.z, cRockD, { l: L_ROCK, n: 7, rt: 0.65 });
      FS.cyl(0.45, 0.22, f.x, fy + 0.26, f.z, f.blue ? COL.tibB : COL.tibG, { l: L_CRYSTAL, n: 6, emis: 0.9, jit: 0 });
      for (let i = 0; i < f.count; i++) {
        const a = (i / f.count) * TAU + rng.range(-0.18, 0.18);
        const rad = Math.sqrt(rng.range(0.14, 1.0)) * f.r;
        const cx = f.x + Math.cos(a) * rad, cz = f.z + Math.sin(a) * rad;
        if (Math.abs(cx) > MAP_H - 2 || Math.abs(cz) > MAP_H - 2) continue;
        const cy = heightAt(cx, cz);
        if (cy < -0.35) continue;
        const maxAmt = f.blue ? 520 : 320;
        tib.push({
          x: cx, y: cy, z: cz, blue: f.blue,
          amount: maxAmt * rng.range(0.78, 1.0), max: maxAmt,
          rot: rng() * TAU, tilt: rng.range(0.06, 0.22), baseScale: rng.range(0.75, 1.25),
        });
      }
    }
    const fMesh = new THREE.Mesh(FS.build(), MAT.world);
    fMesh.castShadow = true; fMesh.receiveShadow = true;
    group.add(fMesh);
    pieces.push({ kind: 'prop', mesh: fMesh, cx: 0, cy: 0, cz: 0, spin: new THREE.Vector3(0.4, 0.2, 0.4), delay: 0 });
  }

  // Vast Seamless Horizon Terrain Skirt + Distant Ridges / Landmarks (HD Perspective Mode!)
  let horizonMesh = null;
  {
    const HS = new Soup();
    const rings = [MAP_H - 0.1, 38, 56, 84, 122, 168];
    const segs = 28;
    const hFar = (wx, wz) => {
      const ed = Math.max(Math.abs(wx), Math.abs(wz));
      const t = sat((ed - MAP_H) / 48);
      const baseH = heightAt(clamp(wx, -MAP_H, MAP_H), clamp(wz, -MAP_H, MAP_H));
      const ridge = (fbm(wx * 0.032 + 11, wz * 0.032 - 7, 91, 3) - 0.36) * 16.0 * t * t;
      const canyon = Math.max(0, fbm(wx * 0.055 - 4, wz * 0.055 + 9, 43, 2) - 0.56) * 26.0 * smooth(36, 90, ed);
      return baseH * (1 - t * 0.65) + ridge + canyon - 0.03 * smooth(MAP_H, MAP_H + 8, ed);
    };
    const ringPt = (r, idx) => {
      const side = Math.floor(idx / segs) % 4, u = (idx % segs) / segs * 2 - 1;
      let x = 0, z = 0;
      if (side === 0) { x = u * r; z = -r; }
      else if (side === 1) { x = r; z = u * r; }
      else if (side === 2) { x = -u * r; z = r; }
      else { x = -r; z = -u * r; }
      return [x, hFar(x, z), z];
    };
    const tot = segs * 4;
    for (let ri = 0; ri < rings.length - 1; ri++) {
      const r0 = rings[ri], r1 = rings[ri + 1];
      for (let i = 0; i < tot; i++) {
        const i1 = (i + 1) % tot;
        const p00 = ringPt(r0, i), p10 = ringPt(r0, i1);
        const p01 = ringPt(r1, i), p11 = ringPt(r1, i1);
        const ym = (p00[1] + p10[1] + p01[1] + p11[1]) * 0.25;
        const isRock = ym > 2.4;
        const col = isRock ? mixC(cRockD, cRock, 0.45) : mixC(cEarthD, cEarth, ri === 0 ? 0.56 : 0.42);
        HS.tri(p00, p10, p01, col, isRock ? L_ROCK : L_DIRT, 0.96, { uvs: 0.12 });
        HS.tri(p10, p11, p01, col, isRock ? L_ROCK : L_DIRT, 0.96, { uvs: 0.12 });
      }
    }
    // Distant Biome Horizon Silhouettes (Ruined Towers / Canyon Buttes / Redzone Crystal Spires)
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * TAU + rng.range(-0.08, 0.08);
      const rad = rng.range(52, 108);
      const dx = Math.cos(a) * rad, dz = Math.sin(a) * rad;
      const dy = hFar(dx, dz);
      if (zIdx === 1) {
        const th = rng.range(6, 16), tw = rng.range(3.5, 6.5);
        HS.box(tw, th, tw, dx, dy + th * 0.45, dz, mixC(cConcD, cRockD, 0.5), { l: L_CONC, rough: 0.88 });
      } else if (zIdx === 2) {
        HS.shard(rng.range(1.4, 2.8), rng.range(8, 17), dx, dy + 4, dz, i % 3 === 0 ? COL.tibB : COL.tibG, { l: L_CRYSTAL, emis: 0.45, r: [rng.range(-0.2, 0.2), a, rng.range(-0.2, 0.2)] });
      } else if (zIdx === 3) {
        const sh = rng.range(7, 15);
        HS.cyl(rng.range(1.8, 3.2), sh, dx, dy + sh * 0.45, dz, mixC(cRockD, C(0x525c64), 0.5), { n: 8, l: L_STEEL });
      } else {
        const mh = rng.range(6, 15), mr = rng.range(4.5, 9.5);
        HS.cyl(mr, mh, dx, dy + mh * 0.4, dz, mixC(cRockD, cRock, 0.35), { n: 7, rt: 0.58, l: L_ROCK });
      }
    }
    horizonMesh = new THREE.Mesh(HS.build(), MAT.world);
    horizonMesh.receiveShadow = false; horizonMesh.castShadow = false;
    horizonMesh.visible = R.hdMode;
    group.add(horizonMesh);
  }

  // 3D Terrain-Hugging Fog of War / Shroud Mesh (1 draw call, bilinear smoothed!)
  const fogData = new Uint8Array(MAP_N * MAP_N * 4);
  for (let i = 0; i < MAP_N * MAP_N; i++) {
    fogData[i * 4] = 4; fogData[i * 4 + 1] = 8; fogData[i * 4 + 2] = 10; fogData[i * 4 + 3] = 0;
  }
  const fogTex = new THREE.DataTexture(fogData, MAP_N, MAP_N, THREE.RGBAFormat);
  fogTex.magFilter = THREE.LinearFilter; fogTex.minFilter = THREE.LinearFilter;
  fogTex.wrapS = THREE.ClampToEdgeWrapping; fogTex.wrapT = THREE.ClampToEdgeWrapping;
  fogTex.needsUpdate = true;
  const fogGeo = new THREE.PlaneGeometry(MAP_N, MAP_N, 28, 28);
  fogGeo.rotateX(-HPI);
  const fp = fogGeo.attributes.position;
  for (let i = 0; i < fp.count; i++) {
    const fx = fp.getX(i), fz = fp.getZ(i);
    fp.setY(i, Math.max(-0.4, heightAt(fx, fz)) + 0.22);
  }
  fogGeo.computeVertexNormals();
  const fogMat = new THREE.MeshBasicMaterial({
    map: fogTex, transparent: true, depthWrite: false, opacity: 1.0,
  });
  const fogMesh = new THREE.Mesh(fogGeo, fogMat);
  fogMesh.renderOrder = 8;
  fogMesh.visible = false;
  group.add(fogMesh);

  // 2D Navigation Grid (56 x 56, 1 cell = 1 world unit)
  const navW = MAP_N, navH = MAP_N;
  const staticBlock = new Uint8Array(navW * navH);
  const dynBlock = new Uint8Array(navW * navH);
  const toCell = (x, z) => [clamp(Math.floor(x + MAP_H), 0, navW - 1), clamp(Math.floor(z + MAP_H), 0, navH - 1)];
  const cellCenter = (cx, cz) => [cx - MAP_H + 0.5, cz - MAP_H + 0.5];

  for (let gz = 0; gz < navH; gz++) for (let gx = 0; gx < navW; gx++) {
    const wx = gx - MAP_H + 0.5, wz = gz - MAP_H + 0.5;
    const h = heightAt(wx, wz);
    const rim = gx === 0 || gz === 0 || gx === navW - 1 || gz === navH - 1;
    const steep = Math.abs(heightAt(wx + 0.7, wz) - h) > 0.65 || Math.abs(heightAt(wx, wz + 0.7) - h) > 0.65;
    if (rim || h > 0.85 || h < -0.55 || steep) staticBlock[gz * navW + gx] = 1;
  }

  function isBlocked(gx, gz) {
    if (gx < 0 || gz < 0 || gx >= navW || gz >= navH) return true;
    const idx = gz * navW + gx;
    return staticBlock[idx] !== 0 || dynBlock[idx] !== 0;
  }

  function markBuilding(x, z, rad, add) {
    const r = Math.ceil(rad);
    const [cx, cz] = toCell(x, z);
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      const gx = cx + dx, gz = cz + dz;
      if (gx < 0 || gz < 0 || gx >= navW || gz >= navH) continue;
      if (dx * dx + dz * dz <= (rad + 0.35) * (rad + 0.35)) {
        const idx = gz * navW + gx;
        dynBlock[idx] = Math.max(0, dynBlock[idx] + (add ? 1 : -1));
      }
    }
  }

  function canPlace(x, z, rad, team, buildings, ignoreRadius = false) {
    if (Math.abs(x) > MAP_H - rad - 1.5 || Math.abs(z) > MAP_H - rad - 1.5) return false;
    if (!ignoreRadius) {
      let inRadius = false;
      for (const b of buildings) {
        if (b.dead || b.team !== team) continue;
        const br = b.type === 'cyard' ? 14.5 : (b.type === 'outpost' ? 11.5 : (b.type === 'refinery' || b.type === 'tech' ? 9.0 : 6.5));
        if (dist2(x, z, b.x, b.z) <= br * br) { inRadius = true; break; }
      }
      if (!inRadius) return false;
    }
    const r = Math.ceil(rad);
    const [cx, cz] = toCell(x, z);
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dz * dz > (rad + 0.45) * (rad + 0.45)) continue;
      if (isBlocked(cx + dx, cz + dz)) return false;
    }
    for (const f of fissures) if (dist2(x, z, f.x, f.z) < (rad + f.r * 0.68) * (rad + f.r * 0.68)) return false;
    for (const b of buildings) {
      if (b.dead) continue;
      const minD = rad + b.rad + 0.6;
      if (dist2(x, z, b.x, b.z) < minD * minD) return false;
    }
    return true;
  }

  // Fast A* Pathfinder with binary heap + line-of-sight smoothing
  const _gScore = new Float32Array(navW * navH);
  const _parent = new Int32Array(navW * navH);
  const _closed = new Uint16Array(navW * navH);
  let _stamp = 1;
  const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [-1, 1, 1.414], [1, -1, 1.414], [-1, -1, 1.414]];

  function lineClear(x0, z0, x1, z1) {
    const dx = x1 - x0, dz = z1 - z0, steps = Math.ceil(Math.hypot(dx, dz) * 2);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const [gx, gz] = toCell(x0 + dx * t, z0 + dz * t);
      if (isBlocked(gx, gz)) return false;
    }
    return true;
  }

  function findFreeSpot(prefX, prefZ, maxRad = 8, avoidUnits = null, unitRad = 0.8) {
    const px = clamp(prefX, -MAP_H + 1.5, MAP_H - 1.5);
    const pz = clamp(prefZ, -MAP_H + 1.5, MAP_H - 1.5);
    const crowded = (wx, wz) => {
      if (!avoidUnits) return 0;
      let pen = 0;
      for (let i = 0; i < avoidUnits.length; i++) {
        const o = avoidUnits[i];
        if (o.dead || o.def.air) continue;
        const minD = (o.rad || 0.7) + unitRad + 0.35;
        const d2 = dist2(wx, wz, o.x, o.z);
        if (d2 < minD * minD) pen += (minD - Math.sqrt(d2)) * 6.0 + 4.0;
      }
      return pen;
    };
    const [cx0, cz0] = toCell(px, pz);
    if (!isBlocked(cx0, cz0) && crowded(px, pz) === 0) return [px, pz];
    let bestX = px, bestZ = pz, bestScore = 1e9, foundAny = false;
    for (let rad = 0; rad <= maxRad; rad++) {
      for (let dz = -rad; dz <= rad; dz++) for (let dx = -rad; dx <= rad; dx++) {
        if (rad > 0 && Math.abs(dx) !== rad && Math.abs(dz) !== rad) continue;
        const gx = cx0 + dx, gz = cz0 + dz;
        if (isBlocked(gx, gz)) continue;
        const [wx, wz] = cellCenter(gx, gz);
        if (Math.abs(wx) > MAP_H - 1.4 || Math.abs(wz) > MAP_H - 1.4) continue;
        const sc = Math.hypot(wx - px, wz - pz) + crowded(wx, wz);
        if (sc < bestScore) { bestScore = sc; bestX = wx; bestZ = wz; foundAny = true; }
      }
      if (foundAny && bestScore < rad + 1.4) break;
    }
    return [bestX, bestZ];
  }

  function findPath(sx, sz, tx, tz) {
    let [gx0, gz0] = toCell(sx, sz), [gx1, gz1] = toCell(tx, tz);
    let startSnapped = false;
    if (isBlocked(gx0, gz0)) {
      let found = false;
      for (let rad = 1; rad <= 6 && !found; rad++) {
        for (let dz = -rad; dz <= rad && !found; dz++) for (let dx = -rad; dx <= rad && !found; dx++) {
          if (Math.abs(dx) !== rad && Math.abs(dz) !== rad) continue;
          if (!isBlocked(gx0 + dx, gz0 + dz)) { gx0 += dx; gz0 += dz; found = true; startSnapped = true; }
        }
      }
      if (!found) return [[tx, tz]];
    }
    if (isBlocked(gx1, gz1)) {
      let found = false;
      for (let rad = 1; rad <= 6 && !found; rad++) {
        for (let dz = -rad; dz <= rad && !found; dz++) for (let dx = -rad; dx <= rad && !found; dx++) {
          if (Math.abs(dx) !== rad && Math.abs(dz) !== rad) continue;
          if (!isBlocked(gx1 + dx, gz1 + dz)) { gx1 += dx; gz1 += dz; found = true; }
        }
      }
      if (!found) return [[tx, tz]];
    }
    const [esx, esz] = startSnapped ? cellCenter(gx0, gz0) : [sx, sz];
    if (gx0 === gx1 && gz0 === gz1) return startSnapped ? [[esx, esz], [tx, tz]] : [[tx, tz]];
    if (lineClear(esx, esz, tx, tz)) return startSnapped ? [[esx, esz], [tx, tz]] : [[tx, tz]];

    _stamp = (_stamp + 1) & 65535; if (!_stamp) { _closed.fill(0); _stamp = 1; }
    const startIdx = gz0 * navW + gx0, goalIdx = gz1 * navW + gx1;
    const heapIdx = [startIdx], heapF = [Math.hypot(gx1 - gx0, gz1 - gz0)];
    _gScore[startIdx] = 0; _parent[startIdx] = -1; _closed[startIdx] = _stamp;

    const push = (idx, f) => {
      heapIdx.push(idx); heapF.push(f);
      let i = heapIdx.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heapF[p] <= heapF[i]) break;
        [heapIdx[p], heapIdx[i]] = [heapIdx[i], heapIdx[p]];
        [heapF[p], heapF[i]] = [heapF[i], heapF[p]];
        i = p;
      }
    };
    const pop = () => {
      const top = heapIdx[0];
      const lastI = heapIdx.pop(), lastF = heapF.pop();
      if (heapIdx.length) {
        heapIdx[0] = lastI; heapF[0] = lastF;
        let i = 0, n = heapIdx.length;
        while (true) {
          let l = i * 2 + 1, r = l + 1, s = i;
          if (l < n && heapF[l] < heapF[s]) s = l;
          if (r < n && heapF[r] < heapF[s]) s = r;
          if (s === i) break;
          [heapIdx[s], heapIdx[i]] = [heapIdx[i], heapIdx[s]];
          [heapF[s], heapF[i]] = [heapF[i], heapF[s]];
          i = s;
        }
      }
      return top;
    };

    let bestIdx = startIdx, bestD = dist2(gx0, gz0, gx1, gz1), iter = 0;
    while (heapIdx.length && iter++ < 900) {
      const cur = pop();
      if (cur === goalIdx) { bestIdx = cur; break; }
      const cx = cur % navW, cz = (cur / navW) | 0;
      const dGoal = dist2(cx, cz, gx1, gz1);
      if (dGoal < bestD) { bestD = dGoal; bestIdx = cur; }
      const gCur = _gScore[cur];
      for (const [dx, dz, cost] of DIRS) {
        const nx = cx + dx, nz = cz + dz;
        if (isBlocked(nx, nz)) continue;
        if (dx && dz && (isBlocked(cx + dx, cz) || isBlocked(cx, cz + dz))) continue;
        const ni = nz * navW + nx, ng = gCur + cost;
        if (_closed[ni] !== _stamp || ng < _gScore[ni]) {
          _closed[ni] = _stamp; _gScore[ni] = ng; _parent[ni] = cur;
          push(ni, ng + Math.hypot(gx1 - nx, gz1 - nz) * 1.15);
        }
      }
    }

    const raw = [];
    let cur = bestIdx;
    while (cur !== -1 && cur !== startIdx) {
      raw.push(cellCenter(cur % navW, (cur / navW) | 0));
      cur = _parent[cur];
    }
    raw.reverse();
    if (!raw.length) return startSnapped ? [[esx, esz], [tx, tz]] : [[tx, tz]];
    if (bestIdx === goalIdx) raw[raw.length - 1] = [tx, tz];

    const out = startSnapped ? [[esx, esz]] : [];
    let ax = esx, az = esz, idx = 0;
    while (idx < raw.length) {
      let far = idx;
      for (let k = Math.min(raw.length - 1, idx + 8); k > idx; k--) {
        if (lineClear(ax, az, raw[k][0], raw[k][1])) { far = k; break; }
      }
      out.push(raw[far]);
      ax = raw[far][0]; az = raw[far][1];
      idx = far + 1;
    }
    return out;
  }

  return {
    zone, zoneIdx: zIdx, seed, is2v2, isFFA, matchMode: mode, group, pieces, horizonMesh, pBase, eBase, bases,
    garrisonSpots, spikeSpots, fogMesh, fogTex, fogData,
    heightAt, roadFactor, riverFactor, tib, fissures, envLights,
    navW, navH, staticBlock, dynBlock, isBlocked, markBuilding, canPlace, findPath, findFreeSpot, toCell,
  };
}

function disposeMap(M) {
  if (!M || !M.group) return;
  if (M.fogTex) M.fogTex.dispose();
  R.scene.remove(M.group);
  M.group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && o === M.fogMesh) o.material.dispose(); });
}
