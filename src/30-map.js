const MAP_N = 56, MAP_H = 28;

function buildMap(seed, zoneIdx) {
  const rng = makeRng(seed * 7919 + 137);
  const zone = ZONES[((zoneIdx % ZONES.length) + ZONES.length) % ZONES.length];
  const group = new THREE.Group();
  const pieces = [];

  const cEarth = C(zone.earth), cEarthD = C(zone.earthD), cRock = C(zone.rock), cRockD = C(zone.rockD), cRoad = C(zone.road);
  const cConc = COL.conc, cConcD = COL.concD;

  // Height function: symmetrical skirmish plateaus + central river/trench + mesas
  const pBase = { x: -17, z: 17 }, eBase = { x: 17, z: -17 };

  // Road distance: main diagonal highway from SW base to NE base + cross lanes
  function roadFactor(x, z) {
    // Diagonal x + z = 0 runs from (-20,20) to (20,-20)
    const dMain = Math.abs(x + z) * 0.7071;
    const along = (x - z) * 0.7071;
    let r = smooth(2.9, 1.4, dMain) * smooth(24, 17, Math.abs(along));
    // Two flanking roads arcing around central mesas
    const dFlank1 = Math.abs(Math.hypot(x + 14, z + 14) - 18);
    const dFlank2 = Math.abs(Math.hypot(x - 14, z - 14) - 18);
    r = Math.max(r, smooth(2.1, 1.0, Math.min(dFlank1, dFlank2)) * smooth(25, 21, Math.max(Math.abs(x), Math.abs(z))));
    return sat(r);
  }

  // Water/trench channel running NW to SE through center (with bridges!)
  function riverFactor(x, z) {
    const dCenter = Math.abs(x - z) * 0.7071;
    const bridgeMain = smooth(3.6, 2.2, Math.abs(x + z) * 0.7071);
    const bridgeNW = smooth(3.2, 1.8, Math.hypot(x + 15, z + 15));
    const bridgeSE = smooth(3.2, 1.8, Math.hypot(x - 15, z - 15));
    const bridge = Math.max(bridgeMain, bridgeNW, bridgeSE);
    const channel = smooth(2.3, 1.1, dCenter) * (1 - bridge);
    return sat(channel);
  }

  // Rock mesas (impassable tactical cover in mid-map & far corners)
  const mesas = [
    { x: -7.5, z: -6.5, rx: 3.8, rz: 3.2, h: 2.5 },
    { x: 7.5, z: 6.5, rx: 3.8, rz: 3.2, h: 2.5 },
    { x: -24.5, z: -23.5, rx: 4.5, rz: 4.5, h: 3.2 },
    { x: 24.5, z: 23.5, rx: 4.5, rz: 4.5, h: 3.2 },
  ];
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
    // Keep both base plateaus very flat for crisp building placement
    const dP = Math.hypot(x - pBase.x, z - pBase.z);
    const dE = Math.hypot(x - eBase.x, z - eBase.z);
    const flatBase = Math.max(smooth(13, 8, dP), smooth(13, 8, dE));
    const rf = roadFactor(x, z);
    const rv = riverFactor(x, z);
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
    const res = 14, du = STEP / res;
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
      const dP = Math.hypot(wx - pBase.x, wz - pBase.z), dE = Math.hypot(wx - eBase.x, wz - eBase.z);
      const onPad = Math.max(smooth(8.2, 6.2, dP), smooth(8.2, 6.2, dE));
      let col = mixC(cEarthD, cEarth, sat(0.45 + fbm(wx * 0.16, wz * 0.16, 17, 2) * 0.7));
      let layer = L_DIRT, rough = 0.94;
      if (mh > 0.65) { col = mixC(cRockD, cRock, sat((mh - 0.5) * 0.5)); layer = L_ROCK; rough = 0.9; }
      else if (rf > 0.45) { col = mixC(cRoad, cConcD, 0.2); layer = L_ASPHALT; rough = 0.82; }
      else if (onPad > 0.5) { col = mixC(col, cConcD, onPad * 0.45); layer = L_CONC; rough = 0.88; }
      if (hm < -0.4) { col = mulC(cEarthD, 0.75); rough = 0.6; }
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

    // Subtle props baked into chunk for rich miniature diorama feel
    // Highway dashed markings & concrete guardrails along center road
    for (let j = 0; j < res; j += 2) for (let i = 0; i < res; i += 2) {
      const wx = x0 + (i + 0.5) * du, wz = z0 + (j + 0.5) * du;
      const lx = wx - cx, lz = wz - cz;
      const dMain = Math.abs(wx + wz) * 0.7071, along = (wx - wz) * 0.7071;
      const hy = heightAt(wx, wz);
      if (dMain < 0.45 && Math.abs(along) < 17 && ((Math.floor(along + 30) % 2) === 0)) {
        S.box(0.8, 0.04, 0.16, lx, hy + 0.03, lz, COL.hazard, { l: L_PLAIN, r: [0, -PI / 4, 0], jit: 0.04 });
      }
      // Bridge side barriers across river
      if (Math.abs(wx - wz) < 3.4 && Math.abs(dMain - 2.3) < 0.5 && Math.abs(along) < 4.5) {
        S.box(0.95, 0.55, 0.28, lx, hy + 0.26, lz, cConc, { l: L_CONC, r: [0, -PI / 4, 0] });
      }
    }

    // Scattered rocks & industrial ruins on mesas and map rim
    for (let k = 0; k < 14; k++) {
      const lx = (rng() - 0.5) * (STEP - 1.5), lz = (rng() - 0.5) * (STEP - 1.5);
      const wx = cx + lx, wz = cz + lz;
      const dP = Math.hypot(wx - pBase.x, wz - pBase.z), dE = Math.hypot(wx - eBase.x, wz - eBase.z);
      if (dP < 11.5 || dE < 11.5 || roadFactor(wx, wz) > 0.2 || riverFactor(wx, wz) > 0.2) continue;
      const hy = heightAt(wx, wz);
      const mh = mesaHeight(wx, wz);
      if (mh > 0.8 || Math.max(Math.abs(wx), Math.abs(wz)) > 23.5) {
        const sc = rng.range(0.35, 1.05);
        S.rock(sc, lx, hy + sc * 0.2, lz, mixC(cRockD, cRock, rng()), { sq: rng.range(0.55, 0.9) });
        // Occasional ruined concrete wall or rusted girder on mesas
        if (rng.chance(0.28)) {
          const ang = rng() * PI;
          S.box(rng.range(1.1, 2.2), rng.range(0.8, 1.8), 0.34, lx, hy + 0.65, lz, cConcD, { l: L_CONC, r: [0, ang, 0] });
          if (rng.chance(0.5)) S.box(0.12, 1.3, 0.12, lx + 0.4, hy + 1.3, lz, COL.rust, { l: L_STEEL, r: [0.2, ang, 0.15] });
        }
      } else if (rng.chance(0.3)) {
        // Small rubble stones on wasteland floor (purely visual, walkable)
        S.rock(rng.range(0.14, 0.28), lx, hy + 0.05, lz, cRockD, { sq: 0.5 });
      }
    }

    const mesh = new THREE.Mesh(S.build(), MAT.world);
    mesh.position.set(cx, 0, cz);
    mesh.castShadow = true; mesh.receiveShadow = true;
    group.add(mesh);
    pieces.push({ kind: 'chunk', mesh, cx, cy: 0, cz, spin: new THREE.Vector3((rng() - 0.5) * 1.4, (rng() - 0.5) * 0.7, (rng() - 0.5) * 1.4), delay: 0 });
  }

  // Toxic river / canal water plane
  {
    const WS = new Soup();
    const wx = 26, wz = 26;
    WS.quad([-wx, -0.58, -wz], [-wx, -0.58, wz], [wx, -0.58, wz], [wx, -0.58, -wz], [1, 1, 1], L_PLAIN, 0.15, { uvs: 0.35 });
    const wMesh = new THREE.Mesh(WS.build(), MAT.water);
    wMesh.receiveShadow = true;
    group.add(wMesh);
    pieces.push({ kind: 'water', mesh: wMesh, cx: 0, cy: 0, cz: 0, spin: new THREE.Vector3(0.2, 0.1, 0.2), delay: 0 });
  }

  // Streetlamps & ruined tactical beacons along central highway (for warm ambient pools of light!)
  const envLights = [];
  const lampSpots = [[-9, 11], [9, -11], [-3.8, -0.8], [3.8, 0.8]];
  {
    const LS = new Soup();
    for (const [lx, lz] of lampSpots) {
      const ly = heightAt(lx, lz);
      LS.cyl(0.09, 2.5, lx, ly + 1.25, lz, COL.steelD, { l: L_STEEL, n: 6 });
      LS.box(0.7, 0.12, 0.16, lx + 0.28, ly + 2.45, lz, COL.steelD, { l: L_STEEL });
      LS.box(0.28, 0.12, 0.22, lx + 0.52, ly + 2.38, lz, COL.gdiWarm, { l: L_PLAIN, emis: 1.0, jit: 0 });
      envLights.push({ x: lx + 0.52, y: ly + 2.2, z: lz, c: 0xffaa48, I: 42, d: 11, flick: true });
    }
    const lMesh = new THREE.Mesh(LS.build(), MAT.world);
    lMesh.castShadow = true; lMesh.receiveShadow = true;
    group.add(lMesh);
    pieces.push({ kind: 'prop', mesh: lMesh, cx: 0, cy: 0, cz: 0, spin: new THREE.Vector3(0.5, 0.2, 0.5), delay: 0 });
  }

  // Tiberium Fields: 2 Home Green Fields + 2 Contested Blue/Green Expansion Fields!
  const fields = [
    { x: -19, z: 3.5, blue: false, r: 4.6, count: 24 },  // Player home Green Tiberium
    { x: 19, z: -3.5, blue: false, r: 4.6, count: 24 },  // Enemy home Green Tiberium
    { x: -14.5, z: -15.5, blue: true, r: 4.4, count: 20 }, // NW Expansion Blue Tiberium
    { x: 14.5, z: 15.5, blue: true, r: 4.4, count: 20 },   // SE Expansion Blue Tiberium
  ];
  const tib = [];
  const fissures = [];
  {
    const FS = new Soup();
    for (const f of fields) {
      const fy = heightAt(f.x, f.z);
      fissures.push({ x: f.x, y: fy, z: f.z, blue: f.blue, r: f.r });
      // Central rocky Tiberium Fissure vent
      FS.cyl(0.95, 0.35, f.x, fy + 0.12, f.z, cRockD, { l: L_ROCK, n: 7, rt: 0.65 });
      FS.cyl(0.45, 0.22, f.x, fy + 0.26, f.z, f.blue ? COL.tibB : COL.tibG, { l: L_CRYSTAL, n: 6, emis: 0.9, jit: 0 });
      // Generate crystal clusters around fissure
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

  function canPlace(x, z, rad, team, buildings) {
    if (Math.abs(x) > MAP_H - rad - 1.5 || Math.abs(z) > MAP_H - rad - 1.5) return false;
    // Must be within build radius of a friendly Construction Yard (or friendly Refinery/Command Post)
    let inRadius = false;
    for (const b of buildings) {
      if (b.dead || b.team !== team) continue;
      const br = b.type === 'cyard' ? 14.5 : (b.type === 'refinery' || b.type === 'tech' ? 9.0 : 6.5);
      if (dist2(x, z, b.x, b.z) <= br * br) { inRadius = true; break; }
    }
    if (!inRadius) return false;
    // Check terrain flatness, no cliffs/water, no Tiberium overlap, no building overlap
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

  function findPath(sx, sz, tx, tz) {
    let [gx0, gz0] = toCell(sx, sz), [gx1, gz1] = toCell(tx, tz);
    // If target cell is blocked (e.g. clicking a building), spiral outward to nearest free cell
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
    if (gx0 === gx1 && gz0 === gz1) return [[tx, tz]];
    if (lineClear(sx, sz, tx, tz)) return [[tx, tz]];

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
        // Prevent diagonal corner cutting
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
    if (!raw.length) return [[tx, tz]];
    if (bestIdx === goalIdx) raw[raw.length - 1] = [tx, tz];

    // String-pull smoothing
    const out = [];
    let ax = sx, az = sz, idx = 0;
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
    zone, zoneIdx, seed, group, pieces, pBase, eBase,
    heightAt, roadFactor, riverFactor, tib, fissures, envLights,
    navW, navH, staticBlock, dynBlock, isBlocked, markBuilding, canPlace, findPath, toCell,
  };
}

function disposeMap(M) {
  if (!M || !M.group) return;
  R.scene.remove(M.group);
  M.group.traverse(o => { if (o.geometry) o.geometry.dispose(); });
}
