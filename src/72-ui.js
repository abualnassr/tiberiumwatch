const UI = {
  tab: 0, // 0: Bldg, 1: Def, 2: Inf, 3: Veh
  touch: false, boxMode: false, sidebarOpen: true, menuOpen: false,
  hoverWorld: null, hoverValid: false, ghostPos: null,
  drag: null, // { mode: 'box'|'pan'|'map', x0, y0, x1, y1, moved }
  touches: new Map(), pinchD: 0, pinchA: 0,
  btns: [], // clickable HUD rects rebuilt every draw
  ctx: null,
  keys: {},
  lastTapT: 0, lastTapId: 0,
  cmdMarker: null, // { x, z, col, t }
  sellConfirmId: null, // two-tap sell confirmation for selected building
  cinema: false, titleHide: false,
};

function screenToWorld(sx, sy) {
  const ndcX = (sx / R.dw) * 2 - 1, ndcY = -(sy / R.dh) * 2 + 1;
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(ndcX, ndcY), R.cam);
  // Intersect y = 0.15 plane, then refine with terrain height
  const o = ray.ray.origin, d = ray.ray.direction;
  if (Math.abs(d.y) < 1e-5) return null;
  let t = (0.15 - o.y) / d.y;
  let x = o.x + d.x * t, z = o.z + d.z * t;
  if (G.M) {
    const h = G.M.heightAt(x, z);
    t = (h - o.y) / d.y; x = o.x + d.x * t; z = o.z + d.z * t;
  }
  return { x, y: G.M ? G.M.heightAt(x, z) : 0, z };
}

function worldToScreen(x, y, z) {
  const v = new THREE.Vector3(x, y, z).project(R.cam);
  return { x: (v.x * 0.5 + 0.5) * R.dw, y: (-v.y * 0.5 + 0.5) * R.dh };
}

function pickEntityAt(wx, wz, maxDist = 2.0, sx = null, sy = null) {
  let best = null, bd = maxDist * maxDist;
  // Screen-space pick for hovering air units first so tapping flying aircraft works reliably
  if (sx !== null && sy !== null) {
    let bestAir = null, bestAirD = (26 * R.dpr) * (26 * R.dpr);
    for (const u of G.units) {
      if (u.dead || !u.def.air) continue;
      const p = worldToScreen(u.x, u.y, u.z);
      const sd = dist2(sx, sy, p.x, p.y);
      if (sd < bestAirD) { bestAirD = sd; bestAir = u; }
    }
    if (bestAir) return bestAir;
  }
  for (const u of G.units) {
    if (u.dead) continue;
    const d = dist2(wx, wz, u.x, u.z);
    const r = Math.max(1.25, u.rad * 1.8);
    if (d < r * r && d < bd) { bd = d; best = u; }
  }
  if (best) return best;
  for (const b of G.buildings) {
    if (b.dead) continue;
    const d = dist2(wx, wz, b.x, b.z);
    if (d < (b.rad + 0.55) * (b.rad + 0.55)) return b;
  }
  return null;
}

function pickTibAt(wx, wz) {
  let best = null, bd = 3.2 * 3.2;
  for (const n of G.M.tib) if (n.amount > 10) {
    const d = dist2(wx, wz, n.x, n.z);
    if (d < bd) { bd = d; best = n; }
  }
  return best;
}

function selectedUnits() { return G.units.filter(u => !u.dead && u.team === 0 && G.sel.includes(u.id)); }
function selectedBuilding() { return G.buildings.find(b => !b.dead && b.team === 0 && G.sel.includes(b.id)) || null; }
function selectedEnemy() {
  for (const id of G.sel) {
    const e = findEntityById(id);
    if (e && e.team !== 0) return e;
  }
  return null;
}

function stopUnits(units) {
  for (const u of units) {
    u.path.length = 0; u.order = 'idle'; u.targetId = null;
    if (u.def.harv) u.harvState = 'hold';
  }
}

function sendHarvestersToMine(harvs) {
  for (const u of harvs) {
    if (!u.def.harv) continue;
    u.order = 'idle'; u.targetId = null; u.harvNode = null; u.harvState = 'seek'; u.path.length = 0;
  }
  if (harvs.length) evaAlert('Harvester mining Tiberium', '#56f088', 'click');
}

function sendHarvestersToRefinery(harvs) {
  let sent = false;
  for (const u of harvs) {
    if (!u.def.harv) continue;
    let best = null, bd = 1e9;
    for (const b of G.buildings) if (!b.dead && b.team === 0 && b.type === 'refinery' && b.unfold >= 0.95) {
      const d = dist2(u.x, u.z, b.x, b.z); if (d < bd) { bd = d; best = b; }
    }
    if (best) {
      u.order = 'idle'; u.targetId = null; u.harvRef = best; u.harvState = 'toRef';
      u.path = G.M.findPath(u.x, u.z, best.x + 2.1, best.z - 2.1);
      sent = true;
    }
  }
  if (sent) evaAlert('Returning to Refinery', '#58d8ff', 'click');
  else evaAlert('No active Refinery available', '#ff6248', 'alert');
}

function retreatUnitsToBase(units) {
  const cy = G.buildings.find(b => !b.dead && b.team === 0 && b.type === 'cyard') || G.buildings.find(b => !b.dead && b.team === 0);
  if (!cy || !units.length) return;
  const rx = clamp(cy.x + 4.2, -MAP_H + 2, MAP_H - 2), rz = clamp(cy.z - 4.2, -MAP_H + 2, MAP_H - 2);
  issueMove(units, rx, rz, false);
  UI.cmdMarker = { x: rx, z: rz, col: [0.4, 2.2, 1.4], t: 0.65 };
  evaAlert('Units falling back to base', '#74e0ff', 'click');
}

function commandSelectedAt(wx, wz, forceAttackMove = false, sx = null, sy = null) {
  const units = selectedUnits();
  if (!units.length) {
    // Set rally point if a friendly Barracks / War Factory is selected
    const b = G.buildings.find(x => !x.dead && x.team === 0 && G.sel.includes(x.id) && (x.type === 'barracks' || x.type === 'factory'));
    if (b) {
      b.rallyX = clamp(wx, -MAP_H + 2, MAP_H - 2); b.rallyZ = clamp(wz, -MAP_H + 2, MAP_H - 2);
      UI.cmdMarker = { x: b.rallyX, z: b.rallyZ, col: [0.3, 1.8, 2.6], t: 0.7 };
      sfx('click', wx, wz, 0.7);
      return true;
    }
    return false;
  }
  const ent = pickEntityAt(wx, wz, 2.2, sx, sy);
  if (ent && ent.team !== 0) {
    issueAttack(units, ent);
    UI.cmdMarker = { x: ent.x, z: ent.z, col: [2.6, 0.35, 0.3], t: 0.7 };
    sfx('click', ent.x, ent.z, 0.75);
    G.mode = null;
    return true;
  }
  const harvs = units.filter(u => u.def.harv);
  if (harvs.length) {
    const tib = pickTibAt(wx, wz);
    if (tib) {
      issueHarvest(harvs, tib);
      UI.cmdMarker = { x: tib.x, z: tib.z, col: [0.3, 2.6, 0.8], t: 0.7 };
      sfx('click', tib.x, tib.z, 0.75);
      G.mode = null;
      return true;
    }
  }
  issueMove(units, wx, wz, forceAttackMove || G.mode === 'attackMove');
  UI.cmdMarker = { x: wx, z: wz, col: (forceAttackMove || G.mode === 'attackMove') ? [2.6, 0.6, 0.2] : [0.4, 2.5, 0.9], t: 0.65 };
  sfx('click', wx, wz, 0.65);
  G.mode = null;
  return true;
}

function handleWorldClick(sx, sy, isRight = false) {
  const w = screenToWorld(sx, sy); if (!w) return;
  const team = G.teams[0];
  if (G.phase !== 'play') return;

  // Cancel modes on right-click
  if (isRight) {
    if (G.placing || G.mode) { G.placing = null; G.mode = null; UI.ghostPos = null; sfx('cancel', w.x, w.z, 0.6); return; }
    commandSelectedAt(w.x, w.z, false, sx, sy);
    return;
  }

  // Superweapon targeting!
  if (G.mode === 'super') {
    if (fireSuperweapon(team, clamp(w.x, -MAP_H + 3, MAP_H - 3), clamp(w.z, -MAP_H + 3, MAP_H - 3))) G.mode = null;
    return;
  }
  // Building placement!
  if (G.placing) {
    if (UI.touch) {
      UI.ghostPos = { x: w.x, z: w.z, valid: G.M.canPlace(w.x, w.z, BDEF[G.placing].rad, 0, G.buildings) };
      sfx('click', w.x, w.z, 0.5);
    } else {
      if (!placeReadyBuilding(team, G.placing, w.x, w.z)) evaAlert('Cannot deploy here · Needs flat base ground', '#ff6248', 'alert');
    }
    return;
  }
  // Repair or Sell mode
  if (G.mode === 'repair' || G.mode === 'sell') {
    const ent = pickEntityAt(w.x, w.z, 2.5, sx, sy);
    if (ent && ent.isBldg && ent.team === 0) {
      if (G.mode === 'repair') { ent.repair = !ent.repair; evaAlert(ent.repair ? 'Repairing ' + ent.name : 'Repair paused', '#58d8ff', 'click'); }
      else sellBuilding(ent);
    }
    G.mode = null;
    return;
  }
  // Rally-point targeting mode
  if (G.mode === 'rally') {
    const b = selectedBuilding();
    if (b && (b.type === 'barracks' || b.type === 'factory')) {
      b.rallyX = clamp(w.x, -MAP_H + 2, MAP_H - 2); b.rallyZ = clamp(w.z, -MAP_H + 2, MAP_H - 2);
      UI.cmdMarker = { x: b.rallyX, z: b.rallyZ, col: [0.3, 1.8, 2.6], t: 0.7 };
      evaAlert('Rally point set', '#58d8ff', 'click');
    }
    G.mode = null;
    return;
  }
  // Explicit Move or Attack-move mode
  if (G.mode === 'move') { commandSelectedAt(w.x, w.z, false, sx, sy); return; }
  if (G.mode === 'attackMove') { commandSelectedAt(w.x, w.z, true, sx, sy); return; }

  // Select entity or issue touch command
  const ent = pickEntityAt(w.x, w.z, 2.0, sx, sy);
  if (ent && ent.team === 0) {
    const now = performance.now();
    if (ent.isUnit && now - UI.lastTapT < 360 && UI.lastTapId === ent.id) {
      // Double-click / double-tap selects all units of same type!
      G.sel = G.units.filter(u => !u.dead && u.team === 0 && u.type === ent.type).map(u => u.id);
    } else if (UI.keys.Shift && ent.isUnit) {
      if (!G.sel.includes(ent.id)) G.sel.push(ent.id);
    } else {
      G.sel = [ent.id];
    }
    UI.sellConfirmId = null;
    if (R.dw < 760 * R.dpr && UI.sidebarOpen) UI.sidebarOpen = false;
    UI.lastTapT = now; UI.lastTapId = ent.id;
    sfx('click', ent.x, ent.z, 0.55);
    return;
  }
  // On touch, tapping empty ground or an enemy while units are selected commands them directly!
  if (UI.touch && selectedUnits().length) {
    commandSelectedAt(w.x, w.z, false, sx, sy);
    return;
  }
  // Clicking an enemy with units selected attacks even with left-click if user tapped enemy directly
  if (ent && ent.team !== 0 && selectedUnits().length) {
    commandSelectedAt(w.x, w.z, false, sx, sy);
    return;
  }
  // Tapping an enemy with no friendly units selected inspects enemy intel
  if (ent && ent.team !== 0) {
    G.sel = [ent.id];
    UI.sellConfirmId = null;
    if (R.dw < 760 * R.dpr && UI.sidebarOpen) UI.sidebarOpen = false;
    sfx('click', ent.x, ent.z, 0.45);
    return;
  }
  G.sel.length = 0;
  UI.sellConfirmId = null;
}

function hitButton(sx, sy, isRight = false) {
  for (let i = UI.btns.length - 1; i >= 0; i--) {
    const b = UI.btns[i];
    if (sx >= b.x && sx <= b.x + b.w && sy >= b.y && sy <= b.y + b.h) {
      if (isRight && b.onRight) { b.onRight(); return true; }
      if (!isRight && b.onClick) { b.onClick(sx, sy); return true; }
      return true;
    }
  }
  return false;
}

function initUI() {
  const hud = document.getElementById('hud');
  UI.ctx = hud.getContext('2d');
  UI.touch = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
  if (UI.touch && window.innerWidth < 760) UI.sidebarOpen = false;

  const gl = R.canvas;
  gl.addEventListener('contextmenu', e => e.preventDefault());

  const pt = e => [e.clientX * R.dpr, e.clientY * R.dpr];

  // Mouse Events
  gl.addEventListener('mousedown', e => {
    AU.unlock();
    const [sx, sy] = pt(e);
    if (e.button === 2) {
      if (hitButton(sx, sy, true)) return;
      handleWorldClick(sx, sy, true);
      return;
    }
    if (e.button === 1) {
      UI.drag = { mode: 'pan', x0: sx, y0: sy, lx: sx, ly: sy, moved: true };
      return;
    }
    if (e.button === 0) {
      // Check radar minimap drag first
      if (UI.mapRect && sx >= UI.mapRect.x && sx <= UI.mapRect.x + UI.mapRect.w && sy >= UI.mapRect.y && sy <= UI.mapRect.y + UI.mapRect.h) {
        UI.drag = { mode: 'map', x0: sx, y0: sy, moved: true };
        jumpCameraMinimap(sx, sy);
        return;
      }
      if (hitButton(sx, sy, false)) return;
      UI.drag = { mode: 'box', x0: sx, y0: sy, x1: sx, y1: sy, moved: false };
    }
  });

  window.addEventListener('mousemove', e => {
    const [sx, sy] = pt(e);
    const w = screenToWorld(sx, sy);
    UI.hoverWorld = w;
    if (G.placing && w && !UI.touch) UI.hoverValid = G.M.canPlace(w.x, w.z, BDEF[G.placing].rad, 0, G.buildings);
    if (!UI.drag) return;
    if (UI.drag.mode === 'pan') {
      camPan(sx - UI.drag.lx, sy - UI.drag.ly);
      UI.drag.lx = sx; UI.drag.ly = sy;
    } else if (UI.drag.mode === 'map') {
      jumpCameraMinimap(sx, sy);
    } else if (UI.drag.mode === 'box') {
      UI.drag.x1 = sx; UI.drag.y1 = sy;
      if (Math.hypot(sx - UI.drag.x0, sy - UI.drag.y0) > 10 * R.dpr) UI.drag.moved = true;
    }
  });

  window.addEventListener('mouseup', e => {
    if (!UI.drag) return;
    const d = UI.drag; UI.drag = null;
    const [sx, sy] = pt(e);
    if (d.mode === 'box') {
      if (d.moved && !G.placing && !G.mode) {
        const minX = Math.min(d.x0, d.x1), maxX = Math.max(d.x0, d.x1);
        const minY = Math.min(d.y0, d.y1), maxY = Math.max(d.y0, d.y1);
        const picked = [];
        for (const u of G.units) {
          if (u.dead || u.team !== 0) continue;
          const p = worldToScreen(u.x, u.y + 0.3, u.z);
          if (p.x >= minX && p.x <= maxX && p.y >= minY && p.y <= maxY) picked.push(u.id);
        }
        // Prefer combat units over harvesters if both are in box
        const combat = picked.filter(id => { const u = G.units.find(x => x.id === id); return u && !u.def.harv; });
        G.sel = combat.length ? combat : picked;
        if (G.sel.length) sfx('click', CAM.x, CAM.z, 0.55);
      } else {
        handleWorldClick(sx, sy, false);
      }
    }
  });

  gl.addEventListener('wheel', e => {
    e.preventDefault();
    const [sx, sy] = pt(e);
    const f = Math.exp(-e.deltaY * 0.0014);
    camZoomAt(f, sx, sy);
  }, { passive: false });

  // Touch Events (First-class pan, pinch-zoom, tap-select/command, box-select toggle!)
  gl.addEventListener('touchstart', e => {
    e.preventDefault(); AU.unlock(); UI.touch = true;
    for (const t of e.changedTouches) UI.touches.set(t.identifier, { x: t.clientX * R.dpr, y: t.clientY * R.dpr, x0: t.clientX * R.dpr, y0: t.clientY * R.dpr });
    if (UI.touches.size === 1) {
      const t = [...UI.touches.values()][0];
      if (UI.mapRect && t.x >= UI.mapRect.x && t.x <= UI.mapRect.x + UI.mapRect.w && t.y >= UI.mapRect.y && t.y <= UI.mapRect.y + UI.mapRect.h) {
        UI.drag = { mode: 'map', x0: t.x, y0: t.y, moved: true };
        jumpCameraMinimap(t.x, t.y);
        return;
      }
      if (hitButton(t.x, t.y, false)) { UI.drag = null; return; }
      UI.drag = { mode: UI.boxMode ? 'box' : 'tpan', x0: t.x, y0: t.y, lx: t.x, ly: t.y, x1: t.x, y1: t.y, moved: false };
    } else if (UI.touches.size === 2) {
      const [a, b] = [...UI.touches.values()];
      UI.pinchD = Math.hypot(a.x - b.x, a.y - b.y);
      UI.pinchA = Math.atan2(b.y - a.y, b.x - a.x);
      UI.drag = null;
    }
  }, { passive: false });

  gl.addEventListener('touchmove', e => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      const o = UI.touches.get(t.identifier);
      if (o) { o.x = t.clientX * R.dpr; o.y = t.clientY * R.dpr; }
    }
    if (UI.touches.size === 2) {
      const [a, b] = [...UI.touches.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      if (UI.pinchD > 10) camZoomAt(d / UI.pinchD, (a.x + b.x) * 0.5, (a.y + b.y) * 0.5);
      let da = ang - UI.pinchA;
      while (da > PI) da -= TAU;
      while (da < -PI) da += TAU;
      if (Math.abs(da) < 0.35 && G.phase !== 'crumble' && G.phase !== 'rise') CAM.tyaw -= da * 0.9;
      UI.pinchD = d; UI.pinchA = ang;
      return;
    }
    if (UI.touches.size === 1 && UI.drag) {
      const t = [...UI.touches.values()][0];
      if (UI.drag.mode === 'map') { jumpCameraMinimap(t.x, t.y); return; }
      if (Math.hypot(t.x - UI.drag.x0, t.y - UI.drag.y0) > 12 * R.dpr) UI.drag.moved = true;
      if (UI.drag.mode === 'tpan' && UI.drag.moved) {
        camPan(t.x - UI.drag.lx, t.y - UI.drag.ly);
        UI.drag.lx = t.x; UI.drag.ly = t.y;
      } else if (UI.drag.mode === 'box') {
        UI.drag.x1 = t.x; UI.drag.y1 = t.y;
      }
    }
  }, { passive: false });

  gl.addEventListener('touchend', e => {
    e.preventDefault();
    const last = e.changedTouches[0];
    const sx = last.clientX * R.dpr, sy = last.clientY * R.dpr;
    for (const t of e.changedTouches) UI.touches.delete(t.identifier);
    if (UI.touches.size === 0 && UI.drag) {
      const d = UI.drag; UI.drag = null;
      if (d.mode === 'box' && d.moved) {
        const minX = Math.min(d.x0, d.x1), maxX = Math.max(d.x0, d.x1);
        const minY = Math.min(d.y0, d.y1), maxY = Math.max(d.y0, d.y1);
        const picked = [];
        for (const u of G.units) {
          if (u.dead || u.team !== 0) continue;
          const p = worldToScreen(u.x, u.y + 0.3, u.z);
          if (p.x >= minX && p.x <= maxX && p.y >= minY && p.y <= maxY) picked.push(u.id);
        }
        G.sel = picked; UI.boxMode = false;
        if (picked.length) sfx('click', CAM.x, CAM.z, 0.6);
      } else if (!d.moved && d.mode !== 'map') {
        handleWorldClick(sx, sy, false);
      }
    }
  }, { passive: false });

  // Keyboard Shortcuts
  window.addEventListener('keydown', e => {
    AU.unlock();
    UI.keys[e.key] = true;
    const k = e.key.toLowerCase();
    if (k === 'escape') {
      if (UI.cinema) { UI.cinema = false; return; }
      G.placing = null; G.mode = null; UI.ghostPos = null; UI.menuOpen = false; UI.sellConfirmId = null; G.sel.length = 0;
    }
    else if (k === 'c' && G.phase === 'play') { UI.cinema = !UI.cinema; sfx('click', CAM.x, CAM.z, 0.5); }
    else if (k === 'p') G.paused = !G.paused;
    else if (k === 'm') AU.setMuted(!AU.muted);
    else if (k === 'h') centerOnHQ();
    else if (k === 'a' && selectedUnits().length) { G.mode = 'attackMove'; }
    else if (k === 's') { stopUnits(selectedUnits()); }
    else if (k === 'r') { G.mode = G.mode === 'repair' ? null : 'repair'; G.placing = null; }
    else if (k === 'x') { G.mode = G.mode === 'sell' ? null : 'sell'; G.placing = null; }
    else if (k === 'tab') { e.preventDefault(); G.speed = G.speed === 1 ? 2 : 1; }
    else if (k >= '1' && k <= '5') {
      if (e.ctrlKey || e.metaKey) { G.groups[k] = G.sel.slice(); evaAlert('Group ' + k + ' assigned', '#74e0ff', 'click'); }
      else if (G.groups[k]) { G.sel = G.groups[k].filter(id => findEntityById(id)); UI.sellConfirmId = null; }
    }
  });
  window.addEventListener('keyup', e => { UI.keys[e.key] = false; });
}

function centerOnHQ() {
  const cy = G.buildings.find(b => !b.dead && b.team === 0 && b.type === 'cyard') || G.buildings.find(b => !b.dead && b.team === 0);
  if (cy) { CAM.tx = cy.x + 2; CAM.tz = cy.z - 2; }
}

function jumpCameraMinimap(sx, sy) {
  const m = UI.mapRect; if (!m || !G.teams[0].hasRadar) return;
  const u = clamp((sx - m.x) / m.w, 0, 1), v = clamp((sy - m.y) / m.h, 0, 1);
  // Rotate minimap coords to match current camera yaw!
  const rx = (u - 0.5) * 2 * MAP_H * 1.15, ry = (v - 0.5) * 2 * MAP_H * 1.15;
  const syw = Math.sin(CAM.yaw), cyw = Math.cos(CAM.yaw);
  const wx = rx * cyw + ry * syw, wz = -rx * syw + ry * cyw;
  CAM.tx = clamp(wx, -MAP_H + 5, MAP_H - 5); CAM.tz = clamp(wz, -MAP_H + 5, MAP_H - 5);
}

function updateUI(dt) {
  // WASD / Arrow camera pan & Q/E 360-degree tabletop orbit
  const panSpd = 22 / CAM.zoom * dt;
  let dx = 0, dy = 0;
  if (UI.keys['ArrowLeft'] || UI.keys['a'] && !selectedUnits().length) dx += 1;
  if (UI.keys['ArrowRight'] || UI.keys['d']) dx -= 1;
  if (UI.keys['ArrowUp'] || UI.keys['w']) dy += 1;
  if (UI.keys['ArrowDown'] || UI.keys['s'] && !selectedUnits().length) dy -= 1;
  if (dx || dy) camPan(dx * panSpd * 34 * R.dpr, dy * panSpd * 34 * R.dpr);
  if (UI.keys['q'] || UI.keys['Q']) CAM.tyaw -= dt * 1.45;
  if (UI.keys['e'] || UI.keys['E']) CAM.tyaw += dt * 1.45;

  // Decay EVA alerts & command marker
  for (let i = G.alerts.length - 1; i >= 0; i--) { G.alerts[i].t -= dt; if (G.alerts[i].t <= 0) G.alerts.splice(i, 1); }
  if (UI.cmdMarker) {
    UI.cmdMarker.t -= dt;
    const m = UI.cmdMarker;
    fxRing(m.x, G.M ? G.M.heightAt(m.x, m.z) : 0, m.z, 1.2 + (0.7 - m.t) * 1.8, m.col[0], m.col[1], m.col[2], sat(m.t * 2), 0.14, 0);
    if (UI.cmdMarker.t <= 0) UI.cmdMarker = null;
  }
  // Draw 3D building placement ghost ring
  if (G.placing && G.M) {
    const pos = UI.touch ? UI.ghostPos : UI.hoverWorld;
    if (pos) {
      const def = BDEF[G.placing];
      const ok = G.M.canPlace(pos.x, pos.z, def.rad, 0, G.buildings);
      UI.hoverValid = ok;
      fxRing(pos.x, G.M.heightAt(pos.x, pos.z), pos.z, def.rad * 2.15, ok ? 0.3 : 2.8, ok ? 2.6 : 0.25, ok ? 0.8 : 0.25, 0.95, 0.14, 0);
    }
  }
  if (G.mode === 'super' && UI.hoverWorld && G.M) {
    const isIon = G.teams[0].faction === 'gdi';
    fxRing(UI.hoverWorld.x, G.M.heightAt(UI.hoverWorld.x, UI.hoverWorld.z), UI.hoverWorld.z, 15, isIon ? 0.4 : 0.4, isIon ? 2.0 : 2.6, isIon ? 2.8 : 0.6, 0.85, 0.06, 1);
  }
}

// =========================================================================
// Procedural Tactical Emblems & Unit/Structure Silhouette Icons
// =========================================================================
function drawFactionEmblem(ctx, x, y, r, faction, col) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.2, r * 0.12);
  if (faction === 'gdi') {
    // GDI Winged Eagle Shield
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.92); ctx.lineTo(r * 0.85, -r * 0.32); ctx.lineTo(r * 0.56, r * 0.72);
    ctx.lineTo(0, r * 0.96); ctx.lineTo(-r * 0.56, r * 0.72); ctx.lineTo(-r * 0.85, -r * 0.32);
    ctx.closePath(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-r * 0.62, -r * 0.12); ctx.lineTo(-r * 0.16, -r * 0.44); ctx.lineTo(0, -r * 0.18);
    ctx.lineTo(r * 0.16, -r * 0.44); ctx.lineTo(r * 0.62, -r * 0.12); ctx.lineTo(r * 0.36, r * 0.34);
    ctx.lineTo(0, r * 0.16); ctx.lineTo(-r * 0.36, r * 0.34); ctx.closePath(); ctx.fill();
  } else {
    // Brotherhood of Nod Scorpion Crest
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.95); ctx.lineTo(r * 0.86, r * 0.76); ctx.lineTo(-r * 0.86, r * 0.76);
    ctx.closePath(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-r * 0.32, r * 0.48); ctx.quadraticCurveTo(r * 0.48, r * 0.38, r * 0.24, -r * 0.12);
    ctx.quadraticCurveTo(0, -r * 0.42, -r * 0.18, -r * 0.24);
    ctx.lineTo(-r * 0.04, -r * 0.48); ctx.lineTo(r * 0.32, -r * 0.26);
    ctx.quadraticCurveTo(r * 0.62, r * 0.48, -r * 0.28, r * 0.60);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawItemIcon(ctx, cx, cy, sz, id, isGdi, col) {
  ctx.save();
  ctx.translate(cx, cy);
  const s = sz * 0.5;
  ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.2, sz * 0.075);
  if (id === 'power') {
    // Twin reactor cylinders + lightning bolt
    ctx.fillRect(-s * 0.72, -s * 0.25, s * 0.52, s * 0.9);
    ctx.fillRect(s * 0.2, -s * 0.45, s * 0.52, s * 1.1);
    ctx.beginPath(); ctx.moveTo(s * 0.04, -s * 0.82); ctx.lineTo(-s * 0.2, -s * 0.05); ctx.lineTo(s * 0.06, -s * 0.05); ctx.lineTo(-s * 0.08, s * 0.58); ctx.stroke();
  } else if (id === 'refinery') {
    // Silo + Tiberium crystal diamond
    ctx.fillRect(-s * 0.82, -s * 0.15, s * 0.92, s * 0.8);
    ctx.fillRect(-s * 0.72, -s * 0.58, s * 0.35, s * 0.45);
    ctx.fillStyle = '#48ff84';
    ctx.beginPath(); ctx.moveTo(s * 0.48, -s * 0.68); ctx.lineTo(s * 0.82, -s * 0.08); ctx.lineTo(s * 0.48, s * 0.52); ctx.lineTo(s * 0.14, -s * 0.08); ctx.closePath(); ctx.fill();
  } else if (id === 'barracks') {
    // Fortress + infantry chevron
    ctx.beginPath(); ctx.moveTo(-s * 0.82, s * 0.65); ctx.lineTo(-s * 0.82, -s * 0.25); ctx.lineTo(-s * 0.35, -s * 0.65); ctx.lineTo(s * 0.35, -s * 0.65); ctx.lineTo(s * 0.82, -s * 0.25); ctx.lineTo(s * 0.82, s * 0.65); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-s * 0.38, s * 0.18); ctx.lineTo(0, -s * 0.22); ctx.lineTo(s * 0.38, s * 0.18); ctx.stroke();
  } else if (id === 'factory') {
    // Hangar bay + heavy tread
    ctx.fillRect(-s * 0.82, -s * 0.48, s * 1.64, s * 0.36);
    ctx.strokeRect(-s * 0.72, -s * 0.12, s * 1.44, s * 0.75);
    ctx.fillRect(-s * 0.42, s * 0.18, s * 0.84, s * 0.28);
  } else if (id === 'tech') {
    // Radar dish + signal arcs
    ctx.beginPath(); ctx.arc(-s * 0.15, s * 0.15, s * 0.58, PI * 1.15, PI * 1.85); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-s * 0.15, s * 0.15); ctx.lineTo(s * 0.32, -s * 0.45); ctx.stroke();
    ctx.fillRect(-s * 0.55, s * 0.32, s * 0.8, s * 0.34);
    ctx.beginPath(); ctx.arc(s * 0.36, -s * 0.48, s * 0.24, -0.8, 0.8); ctx.stroke();
  } else if (id === 'turret1' || id === 'turret2') {
    // Turret bunker + twin/heavy barrel
    ctx.fillRect(-s * 0.65, s * 0.18, s * 1.3, s * 0.46);
    ctx.beginPath(); ctx.arc(0, s * 0.12, s * 0.42, PI, 0); ctx.fill();
    ctx.lineWidth = Math.max(1.8, sz * 0.11);
    ctx.beginPath(); ctx.moveTo(s * 0.1, -s * 0.15); ctx.lineTo(s * 0.82, -s * 0.52); ctx.stroke();
  } else if (id === 'obelisk') {
    if (isGdi) {
      // Sonic Emitter dish + rings
      ctx.fillRect(-s * 0.58, s * 0.2, s * 1.16, s * 0.44);
      ctx.beginPath(); ctx.arc(0, -s * 0.12, s * 0.42, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#58dcff'; ctx.beginPath(); ctx.arc(0, -s * 0.12, s * 0.18, 0, TAU); ctx.fill();
    } else {
      // Obelisk of Light spire + crimson crystal
      ctx.beginPath(); ctx.moveTo(-s * 0.46, s * 0.68); ctx.lineTo(-s * 0.18, -s * 0.52); ctx.lineTo(s * 0.18, -s * 0.52); ctx.lineTo(s * 0.46, s * 0.68); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ff4858'; ctx.beginPath(); ctx.moveTo(0, -s * 0.92); ctx.lineTo(s * 0.2, -s * 0.5); ctx.lineTo(-s * 0.2, -s * 0.5); ctx.closePath(); ctx.fill();
    }
  } else if (id === 'super') {
    // Superweapon orbital beam / nuke silo
    ctx.strokeRect(-s * 0.72, -s * 0.15, s * 1.44, s * 0.8);
    ctx.fillStyle = isGdi ? '#58dcff' : '#58ff74';
    ctx.fillRect(-s * 0.16, -s * 0.88, s * 0.32, s * 1.12);
    ctx.beginPath(); ctx.arc(0, -s * 0.2, s * 0.55, 0, TAU); ctx.stroke();
  } else if (id.includes('rifle') || id.includes('militant')) {
    // 3-trooper squad silhouette
    for (const ox of [-s * 0.48, 0, s * 0.48]) {
      const oy = ox === 0 ? -s * 0.14 : s * 0.04;
      ctx.beginPath(); ctx.arc(ox, oy - s * 0.32, s * 0.16, 0, TAU); ctx.fill();
      ctx.fillRect(ox - s * 0.14, oy - s * 0.12, s * 0.28, s * 0.54);
    }
  } else if (id.includes('missile') || id.includes('rocket')) {
    // Rocket trooper + diagonal launcher
    for (const ox of [-s * 0.3, s * 0.3]) {
      ctx.beginPath(); ctx.arc(ox, -s * 0.34, s * 0.16, 0, TAU); ctx.fill();
      ctx.fillRect(ox - s * 0.14, -s * 0.14, s * 0.28, s * 0.56);
    }
    ctx.lineWidth = Math.max(2, sz * 0.12);
    ctx.beginPath(); ctx.moveTo(-s * 0.65, s * 0.18); ctx.lineTo(s * 0.72, -s * 0.58); ctx.stroke();
  } else if (id.includes('harv')) {
    // Heavy Harvester with glowing green cargo hopper
    ctx.fillRect(-s * 0.82, s * 0.08, s * 1.64, s * 0.46);
    ctx.fillRect(s * 0.12, -s * 0.38, s * 0.58, s * 0.46);
    ctx.fillStyle = '#48ff84'; ctx.fillRect(-s * 0.72, -s * 0.36, s * 0.76, s * 0.42);
  } else if (id.includes('pitbull') || id.includes('bike')) {
    // Fast recon buggy / attack bike
    ctx.fillRect(-s * 0.72, -s * 0.12, s * 1.44, s * 0.38);
    ctx.beginPath(); ctx.arc(-s * 0.46, s * 0.38, s * 0.22, 0, TAU); ctx.arc(s * 0.46, s * 0.38, s * 0.22, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, -s * 0.12); ctx.lineTo(s * 0.62, -s * 0.54); ctx.stroke();
  } else if (id.includes('mammoth')) {
    // Mammoth Tank: quad hull + twin heavy cannons!
    ctx.fillRect(-s * 0.86, s * 0.06, s * 1.72, s * 0.48);
    ctx.fillRect(-s * 0.52, -s * 0.38, s * 0.96, s * 0.44);
    ctx.lineWidth = Math.max(1.8, sz * 0.09);
    ctx.beginPath(); ctx.moveTo(s * 0.32, -s * 0.26); ctx.lineTo(s * 0.94, -s * 0.26); ctx.moveTo(s * 0.32, -s * 0.06); ctx.lineTo(s * 0.94, -s * 0.06); ctx.stroke();
  } else if (id.includes('flame')) {
    // Flame Tank + flame burst
    ctx.fillRect(-s * 0.82, s * 0.08, s * 1.38, s * 0.44);
    ctx.fillRect(-s * 0.45, -s * 0.32, s * 0.75, s * 0.4);
    ctx.fillStyle = '#ff8028';
    ctx.beginPath(); ctx.moveTo(s * 0.3, -s * 0.12); ctx.lineTo(s * 0.95, -s * 0.42); ctx.lineTo(s * 0.88, s * 0.12); ctx.closePath(); ctx.fill();
  } else if (id.includes('orca') || id.includes('venom')) {
    // VTOL Gunship silhouette
    ctx.beginPath(); ctx.moveTo(0, -s * 0.78); ctx.lineTo(s * 0.24, -s * 0.1); ctx.lineTo(s * 0.88, s * 0.18); ctx.lineTo(s * 0.88, s * 0.42);
    ctx.lineTo(s * 0.2, s * 0.28); ctx.lineTo(0, s * 0.76); ctx.lineTo(-s * 0.2, s * 0.28); ctx.lineTo(-s * 0.88, s * 0.42); ctx.lineTo(-s * 0.88, s * 0.18); ctx.lineTo(-s * 0.24, -s * 0.1); ctx.closePath(); ctx.fill();
  } else {
    // Main Battle Tank (Predator / Scorpion)
    ctx.fillRect(-s * 0.8, s * 0.1, s * 1.6, s * 0.44);
    ctx.fillRect(-s * 0.42, -s * 0.3, s * 0.76, s * 0.4);
    ctx.lineWidth = Math.max(1.8, sz * 0.1);
    ctx.beginPath(); ctx.moveTo(s * 0.26, -s * 0.14); ctx.lineTo(s * 0.92, -s * 0.14); ctx.stroke();
  }
  ctx.restore();
}

// =========================================================================
// Crisp Tactical HUD Canvas Drawing
// =========================================================================
function drawUI() {
  const ctx = UI.ctx; if (!ctx || !G.teams.length) return;
  const W = R.dw, H = R.dh, d = R.dpr;
  const [sL, sT, sR, sB] = R.safe;
  const team = G.teams[0], isGdi = team.faction === 'gdi';
  const accent = isGdi ? '#f0b844' : '#ff3a44';
  const accentDim = isGdi ? 'rgba(240,184,68,0.22)' : 'rgba(255,58,68,0.22)';
  const panelBg = 'rgba(8,12,11,0.86)';
  const pad = 10 * d, topY = sT + pad, barH = 34 * d;
  const compact = W < 760 * d, narrow = W < 560 * d;

  ctx.clearRect(0, 0, W, H);
  UI.btns.length = 0; UI.mapRect = null;

  const box = (x, y, w, h, fill = panelBg, stroke = accent, lw = 1.2 * d) => {
    ctx.fillStyle = fill; ctx.fillRect(x, y, w, h);
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); }
  };
  const txt = (str, x, y, sz, col = '#e8f0ec', align = 'left', bold = true) => {
    ctx.font = (bold ? '700 ' : '500 ') + Math.round(sz * d) + 'px ui-monospace,Menlo,Consolas,monospace';
    ctx.fillStyle = col; ctx.textAlign = align; ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  };
  const addBtn = (x, y, w, h, onClick, onRight = null) => UI.btns.push({ x, y, w, h, onClick, onRight });

  // 0A. Cinema / Tabletop Photo Mode (clean unobstructed orbiting diorama!)
  if (UI.cinema && G.phase === 'play') {
    const bw = 92 * d, bh = 30 * d, bx = W - sR - pad - bw, by = topY;
    box(bx, by, bw, bh, 'rgba(6,10,9,0.72)', 'rgba(130,220,165,0.65)');
    txt('EXIT CAM', bx + bw * 0.5, by + bh * 0.5, 9.5, '#e8fff0', 'center');
    addBtn(bx, by, bw, bh, () => { UI.cinema = false; sfx('click', CAM.x, CAM.z, 0.5); });
    // Subtle showcase signature watermark
    txt('TIBERIUM WATCH · GOOGLE GEMINI', sL + pad + 2 * d, H - sB - pad - 8 * d, 9.5, 'rgba(210,245,225,0.62)', 'left', false);
    return;
  }

  // 0B. Live Diorama Title Screen (live orbiting AI-vs-AI battle in background!)
  if (G.phase === 'title') {
    const pf = G.playerFaction, pGdi = pf === 'gdi';
    const pAcc = pGdi ? '#f0b844' : '#ff3a44';
    // Subtle top & bottom gradient vignettes so the live 3D clash pops!
    const gTop = ctx.createLinearGradient(0, 0, 0, Math.min(H * 0.30, 220 * d));
    gTop.addColorStop(0, 'rgba(3,7,6,0.88)'); gTop.addColorStop(1, 'rgba(3,7,6,0)');
    ctx.fillStyle = gTop; ctx.fillRect(0, 0, W, Math.min(H * 0.30, 220 * d));
    const gBot = ctx.createLinearGradient(0, H - Math.min(H * 0.44, 340 * d), 0, H);
    gBot.addColorStop(0, 'rgba(3,7,6,0)'); gBot.addColorStop(0.55, 'rgba(3,7,6,0.78)'); gBot.addColorStop(1, 'rgba(3,7,6,0.94)');
    ctx.fillStyle = gBot; ctx.fillRect(0, H - Math.min(H * 0.44, 340 * d), W, Math.min(H * 0.44, 340 * d));

    // Top-right Watch Demo / Audio pills
    const spW = (UI.titleHide ? 96 : 82) * d, spX = W - sR - pad - spW;
    box(spX, topY, spW, 30 * d, 'rgba(8,14,12,0.78)', 'rgba(120,210,155,0.55)');
    txt(UI.titleHide ? 'SHOW MENU' : 'SPECTATE', spX + spW * 0.5, topY + 15 * d, 9.5, '#d8f4e2', 'center');
    addBtn(spX, topY, spW, 30 * d, () => { UI.titleHide = !UI.titleHide; sfx('click', CAM.x, CAM.z, 0.5); });

    // Top Title Header
    const titleY = sT + (narrow ? 60 : 54) * d;
    ctx.save();
    ctx.shadowColor = 'rgba(72,255,132,0.45)'; ctx.shadowBlur = 16 * d;
    txt('TIBERIUM WATCH', W * 0.5, titleY, narrow ? 24 : 34, '#eefcf2', 'center', true);
    ctx.restore();
    // Accent hairline under title
    const lineW = Math.min(W - 60 * d, (narrow ? 250 : 340) * d);
    const lg = ctx.createLinearGradient(W * 0.5 - lineW * 0.5, 0, W * 0.5 + lineW * 0.5, 0);
    lg.addColorStop(0, 'rgba(86,240,136,0)'); lg.addColorStop(0.5, '#56f088'); lg.addColorStop(1, 'rgba(86,240,136,0)');
    ctx.fillStyle = lg; ctx.fillRect(W * 0.5 - lineW * 0.5, titleY + (narrow ? 19 : 24) * d, lineW, 1.5 * d);
    txt('3D MINIATURE TACTICAL RTS · GOOGLE GEMINI', W * 0.5, titleY + (narrow ? 32 : 38) * d, narrow ? 9 : 10.5, '#8ee8b0', 'center', true);

    if (UI.titleHide) {
      txt('LIVE AI SKIRMISH · PINCH/TWIST OR Q/E TO ORBIT', W * 0.5, H - sB - pad - 14 * d, 9.5, 'rgba(200,235,215,0.72)', 'center', false);
      return;
    }

    // Bottom Floating Command Deck
    const deckW = Math.min(W - 24 * d, 430 * d);
    const deckH = (narrow ? 214 : 206) * d;
    const dx = (W - deckW) * 0.5, dy = H - sB - pad - deckH - 4 * d;
    box(dx, dy, deckW, deckH, 'rgba(6,11,9,0.88)', pAcc, 1.5 * d);
    addBtn(dx, dy, deckW, deckH, () => {});
    // Subtle corner accent ticks
    ctx.fillStyle = '#56f088'; ctx.fillRect(dx, dy, 28 * d, 2.5 * d); ctx.fillRect(dx + deckW - 28 * d, dy, 28 * d, 2.5 * d);

    // Row 1: Faction Cards (GDI vs NOD with custom vector emblems!)
    const fPad = 12 * d, fw = (deckW - fPad * 2 - 8 * d) * 0.5, fh = 42 * d, fy = dy + 12 * d;
    for (let i = 0; i < 2; i++) {
      const f = i === 0 ? 'gdi' : 'nod', on = pf === f;
      const fc = f === 'gdi' ? '#f0b844' : '#ff3a44';
      const fx = dx + fPad + i * (fw + 8 * d);
      box(fx, fy, fw, fh, on ? (f === 'gdi' ? 'rgba(240,184,68,0.24)' : 'rgba(255,58,68,0.24)') : 'rgba(14,20,18,0.85)', on ? fc : 'rgba(110,135,122,0.38)', on ? 1.6 * d : 1 * d);
      drawFactionEmblem(ctx, fx + 20 * d, fy + fh * 0.5, 11 * d, f, on ? fc : '#708478');
      txt(f === 'gdi' ? 'GDI' : 'NOD', fx + 38 * d, fy + 15 * d, 11.5, on ? '#ffffff' : '#9eb2a6', 'left');
      txt(f === 'gdi' ? 'Heavy Armor · Ion' : 'Laser · Flame · Nuke', fx + 38 * d, fy + 30 * d, narrow ? 7.8 : 8.5, on ? fc : '#62746a', 'left', false);
      addBtn(fx, fy, fw, fh, () => {
        if (G.playerFaction !== f) {
          G.playerFaction = f;
          setupSkirmish(G.zoneIdx, f, G.diff, 'demo', 'title');
          for (let k = 0; k < 50; k++) step(1 / 20);
        }
        sfx('click', CAM.x, CAM.z, 0.55);
      });
    }

    // Row 2: Live Zone Switcher (triggers real-time 3D crumble-and-rise!)
    const zy = fy + fh + 10 * d, zh = 36 * d, zw = (deckW - fPad * 2 - 12 * d) / 3;
    const zLabels = [['YELLOW', 'Dustbowl', '#e8c458'], ['BLUE', 'Dusk Metro', '#58b8ff'], ['RED', 'Ion Crater', '#48ff7c']];
    for (let i = 0; i < 3; i++) {
      const on = G.zoneIdx === i, zc = zLabels[i][2];
      const zx = dx + fPad + i * (zw + 6 * d);
      box(zx, zy, zw, zh, on ? 'rgba(32,56,42,0.82)' : 'rgba(12,18,16,0.82)', on ? zc : 'rgba(105,128,116,0.35)', on ? 1.5 * d : 1 * d);
      txt(zLabels[i][0], zx + zw * 0.5, zy + 13 * d, 9.5, on ? '#ffffff' : '#9ab0a4', 'center');
      txt(zLabels[i][1], zx + zw * 0.5, zy + 26 * d, 8, on ? zc : '#62766b', 'center', false);
      addBtn(zx, zy, zw, zh, () => {
        if (G.zoneIdx !== i) startSectorTransition(i, 'title', 'demo');
        sfx('click', CAM.x, CAM.z, 0.55);
      });
    }

    // Row 3: Primary Launch Buttons (EPIC CLASH vs CLASSIC SKIRMISH!)
    const py = zy + zh + 12 * d, ph = 46 * d, pw = (deckW - fPad * 2 - 8 * d) * 0.5;
    // EPIC CLASH (Featured Instant-Action CTA!)
    box(dx + fPad, py, pw, ph, 'rgba(32,118,62,0.92)', '#56ff88', 1.8 * d);
    txt('EPIC CLASH', dx + fPad + pw * 0.5, py + 17 * d, 12, '#ffffff', 'center');
    txt('Full Base · Superweapons', dx + fPad + pw * 0.5, py + 33 * d, 8.2, '#b8ffd0', 'center', false);
    addBtn(dx + fPad, py, pw, ph, () => {
      AU.unlock();
      CAM.tyaw = PI / 4;
      startSectorTransition(G.zoneIdx, 'play', 'epic');
      sfx('deploy', 0, 0, 0.9);
    });
    // CLASSIC SKIRMISH
    const sx2 = dx + fPad + pw + 8 * d;
    box(sx2, py, pw, ph, accentDim, pAcc, 1.5 * d);
    txt('CLASSIC SKIRMISH', sx2 + pw * 0.5, py + 17 * d, 11, '#ffffff', 'center');
    txt('Build Base from Scratch', sx2 + pw * 0.5, py + 33 * d, 8.2, '#e8d8b0', 'center', false);
    addBtn(sx2, py, pw, ph, () => {
      AU.unlock();
      CAM.tyaw = PI / 4;
      startSectorTransition(G.zoneIdx, 'play', 'classic');
      sfx('deploy', 0, 0, 0.9);
    });

    // Subtle footer hint
    txt('Live 3D AI battle · Tap a zone to crumble & rebuild terrain', W * 0.5, dy + deckH - 14 * d, 8.5, 'rgba(175,208,190,0.75)', 'center', false);
    return;
  }

  // 1. Projected 3D Tactical Paths, Rally Lines, Health/Cargo Bars, Veterancy Chevrons & Popups
  if (G.phase === 'play') {
    // 1A. Animated dashed move / attack / harvest paths for selected friendly units
    ctx.save();
    ctx.setLineDash([6 * d, 5 * d]);
    ctx.lineDashOffset = -(G.t * 28 * d);
    ctx.lineWidth = 1.6 * d;
    for (const u of G.units) {
      if (u.dead || u.team !== 0 || !G.sel.includes(u.id)) continue;
      if (u.path.length) {
        const col = u.order === 'attack' ? 'rgba(255,82,72,0.82)' : u.order === 'attackMove' ? 'rgba(255,156,64,0.82)' : u.def.harv ? 'rgba(64,240,120,0.75)' : 'rgba(84,240,156,0.78)';
        ctx.strokeStyle = col;
        ctx.beginPath();
        const p0 = worldToScreen(u.x, u.y + 0.15, u.z);
        ctx.moveTo(p0.x, p0.y);
        let last = p0;
        for (const wp of u.path) {
          const p = worldToScreen(wp[0], G.M ? G.M.heightAt(wp[0], wp[1]) + 0.12 : 0.12, wp[1]);
          ctx.lineTo(p.x, p.y); last = p;
        }
        ctx.stroke();
        // Destination diamond marker
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.moveTo(last.x, last.y - 4.5 * d); ctx.lineTo(last.x + 4.5 * d, last.y); ctx.lineTo(last.x, last.y + 4.5 * d); ctx.lineTo(last.x - 4.5 * d, last.y); ctx.closePath(); ctx.fill();
      }
    }
    // 1B. Animated dashed cyan rally line for selected Barracks / War Factory
    for (const b of G.buildings) {
      if (b.dead || b.team !== 0 || !G.sel.includes(b.id) || (b.type !== 'barracks' && b.type !== 'factory')) continue;
      const p0 = worldToScreen(b.x, b.y + 0.6, b.z);
      const p1 = worldToScreen(b.rallyX, G.M ? G.M.heightAt(b.rallyX, b.rallyZ) + 0.15 : 0.15, b.rallyZ);
      ctx.strokeStyle = 'rgba(88,216,255,0.82)';
      ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      txt('RALLY', p1.x, p1.y - 10 * d, 8.5, '#74e0ff', 'center');
    }
    ctx.restore();

    // 1C. Tiberium Spike capture progress & status badges
    for (const sp of G.spikes) {
      const p = worldToScreen(sp.x, sp.y + 3.7, sp.z);
      if (sp.cap > 0.02) {
        const bw = 44 * d, bh = 5 * d;
        ctx.fillStyle = 'rgba(0,0,0,0.8)'; ctx.fillRect(p.x - bw / 2, p.y - bh, bw, bh);
        ctx.fillStyle = sp.capTeam === 0 ? '#56ff88' : '#ff4448';
        ctx.fillRect(p.x - bw / 2 + 1, p.y - bh + 1, (bw - 2) * sp.cap, bh - 2);
        txt('CAPTURING', p.x, p.y - 10 * d, 8.5, sp.capTeam === 0 ? '#8affb0' : '#ff8080', 'center');
      } else if (sp.owner >= 0) {
        const oc = sp.owner === 0 ? '#56ff88' : '#ff4848';
        txt(sp.owner === 0 ? 'SPIKE +$18/s' : 'ENEMY SPIKE', p.x, p.y, 8, oc, 'center');
      }
    }

    // 1D. Unit Health, Cargo Bars & Golden Veterancy Chevrons!
    for (const u of G.units) {
      if (u.dead) continue;
      const sel = G.sel.includes(u.id);
      if (!sel && u.hp >= u.maxHp * 0.99 && !u.def.harv && !u.vet) continue;
      const p = worldToScreen(u.x, u.y + (u.def.air ? 0.9 : 1.35), u.z);
      const bw = (u.def.armor === 'heavy' ? 36 : 24) * d, bh = 4 * d;
      ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(p.x - bw / 2, p.y - bh, bw, bh);
      const pct = sat(u.hp / u.maxHp);
      ctx.fillStyle = u.team === 0 ? (pct > 0.5 ? '#48f084' : pct > 0.25 ? '#f0c440' : '#ff4040') : '#ff3844';
      ctx.fillRect(p.x - bw / 2 + 1, p.y - bh + 1, (bw - 2) * pct, bh - 2);
      if (u.def.harv && u.cargo > 5) {
        ctx.fillStyle = u.cargoBlue ? '#38ccff' : '#30f068';
        ctx.fillRect(p.x - bw / 2 + 1, p.y + 1, (bw - 2) * sat(u.cargo / u.def.cap), 2.5 * d);
      }
      if (u.vet > 0) {
        const chev = u.vet >= 3 ? '★★★' : u.vet === 2 ? '★★' : '★';
        txt(chev, p.x, p.y - 10 * d, 8.5, u.vet >= 3 ? '#ff9638' : '#ffd84a', 'center');
      }
    }
    for (const b of G.buildings) {
      if (b.dead) continue;
      const sel = G.sel.includes(b.id);
      if (!sel && b.hp >= b.maxHp * 0.99 && !b.repair) continue;
      const p = worldToScreen(b.x, b.y + 2.8, b.z);
      const bw = 48 * d, bh = 5 * d;
      ctx.fillStyle = 'rgba(0,0,0,0.8)'; ctx.fillRect(p.x - bw / 2, p.y - bh, bw, bh);
      const pct = sat(b.hp / b.maxHp);
      ctx.fillStyle = b.team === 0 ? (pct > 0.5 ? '#48f084' : pct > 0.25 ? '#f0c440' : '#ff4040') : '#ff3844';
      ctx.fillRect(p.x - bw / 2 + 1, p.y - bh + 1, (bw - 2) * pct, bh - 2);
      if (b.repair) txt('REPAIRING', p.x, p.y - 10 * d, 9, '#58d8ff', 'center');
    }

    // 1E. Floating World Popups (+$680, ★ VETERAN!, SPIKE CAPTURED!)
    for (const pop of FX.popups) {
      const p = worldToScreen(pop.x, pop.y, pop.z);
      const a = smooth(pop.life, pop.life - 0.55, pop.t) * smooth(0, 0.12, pop.t);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.shadowColor = 'rgba(0,0,0,0.85)'; ctx.shadowBlur = 4 * d;
      txt(pop.text, p.x, p.y, 10.5, pop.col, 'center');
      ctx.restore();
    }
  }

  // 2. Active Drag Selection Box
  if (UI.drag && UI.drag.mode === 'box' && UI.drag.moved) {
    const x = Math.min(UI.drag.x0, UI.drag.x1), y = Math.min(UI.drag.y0, UI.drag.y1);
    const w = Math.abs(UI.drag.x1 - UI.drag.x0), h = Math.abs(UI.drag.y1 - UI.drag.y0);
    ctx.fillStyle = 'rgba(64,240,120,0.12)'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#56f088'; ctx.lineWidth = 1.5 * d; ctx.strokeRect(x, y, w, h);
  }

  // 3. Top Tactical Status Bar
  // Credits & Power Plate (Top Left)
  const statW = narrow ? Math.min(W - pad * 2 - 122 * d, 212 * d) : 278 * d;
  box(sL + pad, topY, statW, barH, panelBg, accent);
  // Green crystal glyph
  ctx.fillStyle = '#36f06e';
  ctx.beginPath(); ctx.moveTo(sL + pad + 13 * d, topY + 7 * d); ctx.lineTo(sL + pad + 19 * d, topY + 17 * d);
  ctx.lineTo(sL + pad + 13 * d, topY + 27 * d); ctx.lineTo(sL + pad + 7 * d, topY + 17 * d); ctx.closePath(); ctx.fill();
  txt('$' + Math.round(team.creditsShown).toLocaleString(), sL + pad + 25 * d, topY + barH * 0.5, narrow ? 12.5 : 14, '#56f088', 'left');
  // Power Bar
  const pwX = sL + pad + (narrow ? 96 : 118) * d, pwW = (narrow ? 42 : 86) * d, pwH = 10 * d;
  ctx.fillStyle = '#18221e'; ctx.fillRect(pwX, topY + 12 * d, pwW, pwH);
  const pRat = team.powGen > 0 ? sat(team.powUse / team.powGen) : 1;
  ctx.fillStyle = team.lowPow ? (Math.sin(G.t * 10) > 0 ? '#ff3838' : '#881818') : (pRat > 0.85 ? '#f0b840' : '#48e878');
  ctx.fillRect(pwX + 1, topY + 13 * d, (pwW - 2) * sat(1 - Math.max(0, pRat - 0.15) * 0.5), pwH - 2);
  txt((team.lowPow ? 'LOW ' : (narrow ? '' : 'PWR ')) + team.powGen + '/' + team.powUse, pwX + pwW + 5 * d, topY + barH * 0.5, narrow ? 9 : 10, team.lowPow ? '#ff5444' : '#b8d0c0', 'left');

  // Top-Center Zone & Match Time (on wide screens)
  if (W > 780 * d) {
    const midW = 240 * d, midX = (W - midW) * 0.5 - (UI.sidebarOpen ? 90 * d : 0);
    box(midX, topY, midW, barH, panelBg, 'rgba(130,170,150,0.45)');
    const mm = String(Math.floor(G.t / 60)).padStart(2, '0'), ss = String(Math.floor(G.t % 60)).padStart(2, '0');
    txt((G.M ? G.M.zone.name : '') + ' · ' + mm + ':' + ss, midX + midW * 0.5, topY + barH * 0.5, 10.5, '#d2e2d8', 'center');
  }

  // Top-Right Quick Controls (Menu, Cam, Speed, Pause, Audio, Sidebar toggle)
  const sbW = compact ? Math.min(208 * d, W * 0.58) : 216 * d;
  const ctrlRight = (UI.sidebarOpen && !compact) ? (W - sR - sbW - pad * 1.5) : (W - sR - pad);
  if (narrow) {
    // Row 1 right: BUILD + MENU (clean, zero overlap!)
    const bW = 56 * d, mW = 54 * d;
    let rx = ctrlRight - bW;
    box(rx, topY, bW, barH, accentDim, accent);
    txt(UI.sidebarOpen ? 'CLOSE' : 'BUILD', rx + bW * 0.5, topY + barH * 0.5, 10, '#fff', 'center');
    addBtn(rx, topY, bW, barH, () => { UI.sidebarOpen = !UI.sidebarOpen; sfx('click', CAM.x, CAM.z, 0.5); });
    rx -= mW + 5 * d;
    box(rx, topY, mW, barH, panelBg, 'rgba(130,170,150,0.45)');
    txt('MENU', rx + mW * 0.5, topY + barH * 0.5, 10, '#dce8e0', 'center');
    addBtn(rx, topY, mW, barH, () => { UI.menuOpen = !UI.menuOpen; sfx('click', CAM.x, CAM.z, 0.5); });
    // Slim utility pills at bottom-right (Cam, Speed, Pause, Audio)
    const rBtns = [
      { label: AU.muted ? 'MUTE' : 'SFX', w: 40 * d, fn: () => { AU.setMuted(!AU.muted); } },
      { label: G.paused ? 'PLAY' : 'II', w: 32 * d, fn: () => { G.paused = !G.paused; sfx('click', CAM.x, CAM.z, 0.5); } },
      { label: G.speed + 'x', w: 30 * d, fn: () => { G.speed = G.speed === 1 ? 2 : 1; sfx('click', CAM.x, CAM.z, 0.5); } },
      { label: 'CAM', w: 36 * d, fn: () => { UI.cinema = true; UI.sidebarOpen = false; sfx('click', CAM.x, CAM.z, 0.5); } },
    ];
    let bx = W - sR - pad;
    const by = H - sB - pad - 34 * d;
    for (const rb of rBtns) {
      bx -= rb.w;
      box(bx, by, rb.w, 34 * d, panelBg, 'rgba(130,170,150,0.45)');
      txt(rb.label, bx + rb.w * 0.5, by + 17 * d, 9, '#dce8e0', 'center');
      addBtn(bx, by, rb.w, 34 * d, rb.fn);
      bx -= 4 * d;
    }
  } else {
    const qBtns = [
      { label: 'SKIRMISH', w: 72 * d, fn: () => { UI.menuOpen = !UI.menuOpen; sfx('click', CAM.x, CAM.z, 0.5); } },
      { label: 'CAM', w: 40 * d, fn: () => { UI.cinema = true; sfx('click', CAM.x, CAM.z, 0.5); } },
      { label: G.speed + 'x', w: 32 * d, fn: () => { G.speed = G.speed === 1 ? 2 : 1; sfx('click', CAM.x, CAM.z, 0.5); } },
      { label: G.paused ? 'PLAY' : 'II', w: 36 * d, fn: () => { G.paused = !G.paused; sfx('click', CAM.x, CAM.z, 0.5); } },
      { label: AU.muted ? 'MUTE' : 'SFX', w: 40 * d, fn: () => { AU.setMuted(!AU.muted); } },
    ];
    if (compact) qBtns.unshift({ label: UI.sidebarOpen ? 'CLOSE' : 'BUILD', w: 54 * d, hi: true, fn: () => { UI.sidebarOpen = !UI.sidebarOpen; sfx('click', CAM.x, CAM.z, 0.5); } });
    let qx = ctrlRight;
    for (const qb of qBtns) {
      qx -= qb.w;
      box(qx, topY, qb.w, barH, qb.hi ? accentDim : panelBg, qb.hi ? accent : 'rgba(130,170,150,0.45)');
      txt(qb.label, qx + qb.w * 0.5, topY + barH * 0.5, 10, qb.hi ? '#ffffff' : '#dce8e0', 'center');
      addBtn(qx, topY, qb.w, barH, qb.fn);
      qx -= 5 * d;
    }
  }

  // 4. EVA Tactical Alerts Feed
  let ay = topY + barH + 16 * d;
  for (const al of G.alerts) {
    const a = sat(al.t * 1.5);
    ctx.globalAlpha = a;
    const tw = Math.min(W - pad * 2, (al.msg.length * 7.2 + 24) * d);
    box(sL + pad, ay - 11 * d, tw, 22 * d, 'rgba(6,10,9,0.82)', al.col, 1 * d);
    txt(al.msg, sL + pad + 10 * d, ay, 10, al.col, 'left');
    ctx.globalAlpha = 1;
    ay += 26 * d;
  }

  // 5. Classic C&C3 Right Tactical Sidebar!
  if (UI.sidebarOpen) {
    const sx = W - sR - sbW - pad * 0.5, sy = topY + (compact ? barH + 6 * d : 0), sh = H - sy - sB - pad * 0.5;
    box(sx, sy, sbW, sh, 'rgba(7,11,10,0.92)', accent, 1.5 * d);
    // Block clicks passing through sidebar to world
    addBtn(sx, sy, sbW, sh, () => {});

    // Faction header strip with custom vector Emblem!
    const hdrH = 26 * d;
    ctx.fillStyle = accentDim; ctx.fillRect(sx + 2, sy + 2, sbW - 4, hdrH);
    drawFactionEmblem(ctx, sx + 16 * d, sy + hdrH * 0.5 + 2, 8.5 * d, team.faction, accent);
    txt(isGdi ? 'GDI COMMAND' : 'NOD BROTHERHOOD', sx + sbW * 0.5 + 6 * d, sy + hdrH * 0.5 + 2, 10.5, accent, 'center');

    // Radar Minimap (yaw-aligned + shows Tiberium Spikes!)
    const mapSize = Math.min(sbW - 18 * d, compact ? 108 * d : 144 * d);
    const mx = sx + (sbW - mapSize) * 0.5, my = sy + hdrH + 8 * d;
    UI.mapRect = { x: mx, y: my, w: mapSize, h: mapSize };
    box(mx, my, mapSize, mapSize, '#050a08', team.hasRadar ? '#38c86c' : '#4a5450', 1.2 * d);
    if (team.hasRadar && G.M) {
      const cyw = Math.cos(CAM.yaw), syw = Math.sin(CAM.yaw);
      const toMap = (wx, wz) => {
        const u = ((wx * cyw - wz * syw) / (MAP_H * 2.3) + 0.5);
        const v = ((wx * syw + wz * cyw) / (MAP_H * 2.3) + 0.5);
        return [mx + clamp(u, 0.03, 0.97) * mapSize, my + clamp(v, 0.03, 0.97) * mapSize];
      };
      for (const n of G.M.tib) if (n.amount > 15) {
        const [px, py] = toMap(n.x, n.z);
        ctx.fillStyle = n.blue ? '#30c8ff' : '#28e860';
        ctx.fillRect(px - 1.5 * d, py - 1.5 * d, 3 * d, 3 * d);
      }
      for (const sp of G.spikes) {
        const [px, py] = toMap(sp.x, sp.z);
        ctx.fillStyle = sp.owner === 0 ? '#56ff88' : sp.owner === 1 ? '#ff4448' : '#ffffff';
        ctx.beginPath(); ctx.moveTo(px, py - 3.5 * d); ctx.lineTo(px + 3.5 * d, py); ctx.lineTo(px, py + 3.5 * d); ctx.lineTo(px - 3.5 * d, py); ctx.closePath(); ctx.fill();
      }
      for (const b of G.buildings) if (!b.dead) {
        const [px, py] = toMap(b.x, b.z);
        ctx.fillStyle = b.team === 0 ? (isGdi ? '#f4c448' : '#ff4848') : (isGdi ? '#ff3844' : '#f4c448');
        ctx.fillRect(px - 3 * d, py - 3 * d, 6 * d, 6 * d);
      }
      for (const u of G.units) if (!u.dead) {
        const [px, py] = toMap(u.x, u.z);
        ctx.fillStyle = u.team === 0 ? '#62ff9a' : '#ff444c';
        ctx.fillRect(px - 1.6 * d, py - 1.6 * d, 3.2 * d, 3.2 * d);
      }
      // Subtle radar sweep line
      ctx.strokeStyle = 'rgba(72,240,128,0.16)'; ctx.lineWidth = 1 * d;
      const sweepY = my + ((G.t * 32) % mapSize);
      ctx.beginPath(); ctx.moveTo(mx + 1, sweepY); ctx.lineTo(mx + mapSize - 1, sweepY); ctx.stroke();
      // Camera viewport indicator
      const [cx, cy] = toMap(CAM.x, CAM.z);
      const cw = (26 / CAM.zoom) / MAP_N * mapSize, ch = cw * (H / W);
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1 * d;
      ctx.strokeRect(cx - cw * 0.5, cy - ch * 0.5, cw, ch);
    } else {
      // Static radar offline graphic
      ctx.fillStyle = 'rgba(60,120,80,0.08)';
      for (let i = 0; i < 16; i++) ctx.fillRect(mx + 2, my + ((G.t * 36 + i * 9) % (mapSize - 4)), mapSize - 4, 1.5 * d);
      txt(team.lowPow ? 'LOW POWER' : 'RADAR OFFLINE', mx + mapSize * 0.5, my + mapSize * 0.44, 10, '#8aa092', 'center');
      txt(team.lowPow ? 'Build Power Plant' : 'Build ' + BDEF.tech[team.faction].name, mx + mapSize * 0.5, my + mapSize * 0.58, 8.5, '#5a7264', 'center', false);
    }

    // Utility Row: Repair, Sell, HQ
    const utilY = my + mapSize + 7 * d, utilH = 24 * d, uw = (sbW - 22 * d) / 3;
    const tools = [
      { l: 'REPAIR', on: G.mode === 'repair', fn: () => { G.mode = G.mode === 'repair' ? null : 'repair'; G.placing = null; } },
      { l: 'SELL',   on: G.mode === 'sell',   fn: () => { G.mode = G.mode === 'sell' ? null : 'sell'; G.placing = null; } },
      { l: 'HQ',     on: false,               fn: () => centerOnHQ() },
    ];
    for (let i = 0; i < 3; i++) {
      const tx = sx + 7 * d + i * (uw + 4 * d);
      box(tx, utilY, uw, utilH, tools[i].on ? accentDim : 'rgba(20,28,25,0.85)', tools[i].on ? accent : 'rgba(130,170,150,0.35)');
      txt(tools[i].l, tx + uw * 0.5, utilY + utilH * 0.5, 9.5, tools[i].on ? '#fff' : '#c8dad0', 'center');
      addBtn(tx, utilY, uw, utilH, tools[i].fn);
    }

    // Superweapon Bar (if built)
    let curY = utilY + utilH + 6 * d;
    if (hasBuilding(0, 'super')) {
      const swH = 28 * d, swW = sbW - 14 * d;
      const pct = team.superCharge / team.superMax;
      const swCol = isGdi ? '#48d4ff' : '#48ff6c';
      box(sx + 7 * d, curY, swW, swH, team.superReady ? 'rgba(40,110,120,0.55)' : 'rgba(14,22,20,0.9)', swCol);
      ctx.fillStyle = isGdi ? 'rgba(72,212,255,0.28)' : 'rgba(72,255,108,0.28)';
      ctx.fillRect(sx + 7 * d + 1, curY + 1, (swW - 2) * pct, swH - 2);
      const rem = Math.ceil(team.superMax - team.superCharge);
      const label = team.superReady ? (isGdi ? 'FIRE ION CANNON!' : 'LAUNCH NUKE!') : ((isGdi ? 'ION CANNON ' : 'NUKE ') + rem + 's');
      txt(label, sx + sbW * 0.5, curY + swH * 0.5, 10, team.superReady ? '#ffffff' : swCol, 'center');
      if (team.superReady) addBtn(sx + 7 * d, curY, swW, swH, () => { G.mode = G.mode === 'super' ? null : 'super'; G.placing = null; sfx('click', CAM.x, CAM.z, 0.7); });
      curY += swH + 6 * d;
    }

    // 4 Production Tabs: BLDG | DEF | INF | VEH
    const tabY = curY, tabH = 24 * d, tw = (sbW - 14 * d) / 4;
    const tabs = ['BLDG', 'DEF', 'INF', 'VEH'];
    for (let i = 0; i < 4; i++) {
      const tx = sx + 7 * d + i * tw;
      const act = UI.tab === i;
      const readyDot = (i === 0 && team.qBldg && team.qBldg.ready) || (i === 1 && team.qDef && team.qDef.ready);
      box(tx, tabY, tw - 2 * d, tabH, act ? accentDim : 'rgba(15,20,18,0.85)', act ? accent : 'rgba(120,150,135,0.35)');
      txt(tabs[i], tx + (tw - 2 * d) * 0.5, tabY + tabH * 0.5, 9.5, act ? '#fff' : '#a8beb0', 'center');
      if (readyDot) { ctx.fillStyle = '#48ff78'; ctx.beginPath(); ctx.arc(tx + tw - 7 * d, tabY + 5 * d, 3 * d, 0, TAU); ctx.fill(); }
      addBtn(tx, tabY, tw - 2 * d, tabH, () => { UI.tab = i; sfx('click', CAM.x, CAM.z, 0.5); });
    }

    // Build / Unit Grid (2 columns with custom procedural tactical silhouette icons!)
    const gridY = tabY + tabH + 6 * d;
    const items = [];
    if (UI.tab <= 1) {
      for (const k of BUILD_ORDER) {
        if (BDEF[k].tab === UI.tab) items.push({ kind: 'bldg', id: k, name: BDEF[k][team.faction].name, cost: BDEF[k].cost, avail: canBuildStructure(team, k) });
      }
    } else {
      for (const k in UDEF) {
        if (UDEF[k].faction === team.faction && UDEF[k].tab === UI.tab) items.push({ kind: 'unit', id: k, name: UDEF[k].name, cost: UDEF[k].cost, avail: canTrainUnit(team, k) });
      }
    }
    const cols = 2, cellW = (sbW - 20 * d) / cols, cellH = compact ? 64 * d : 68 * d;
    for (let i = 0; i < items.length; i++) {
      const it = items[i], col = i % cols, row = Math.floor(i / cols);
      const cx = sx + 7 * d + col * (cellW + 6 * d), cy = gridY + row * (cellH + 5 * d);
      if (cy + cellH > sy + sh - 4 * d) break;
      let prog = 0, ready = false, count = 0;
      if (it.kind === 'bldg') {
        const slot = UI.tab === 1 ? 'qDef' : 'qBldg';
        const q = team[slot];
        if (q && q.type === it.id) { prog = q.prog; ready = q.ready; }
      } else {
        const q = UI.tab === 2 ? team.qInf : team.qVeh;
        for (let k = 0; k < q.length; k++) if (q[k].type === it.id) { count++; if (k === 0) prog = q[k].prog; }
      }
      const placingThis = G.placing === it.id;
      const border = placingThis ? '#48ff78' : ready ? '#48ff78' : (it.avail ? accent : 'rgba(90,105,98,0.3)');
      box(cx, cy, cellW, cellH, it.avail ? 'rgba(18,26,23,0.92)' : 'rgba(10,13,12,0.65)', border, (placingThis || ready) ? 2 * d : 1 * d);
      // Progress overlay sweep
      if (prog > 0 && !ready) {
        ctx.fillStyle = isGdi ? 'rgba(240,184,68,0.28)' : 'rgba(255,58,68,0.28)';
        ctx.fillRect(cx + 1, cy + cellH * (1 - prog), cellW - 2, cellH * prog - 1);
      }
      if (ready) {
        ctx.fillStyle = 'rgba(56,240,116,0.22)';
        ctx.fillRect(cx + 1, cy + 1, cellW - 2, cellH - 2);
      }
      // Procedural Tactical Silhouette Icon + Name + Cost
      drawItemIcon(ctx, cx + cellW * 0.5, cy + 20 * d, 22 * d, it.id, isGdi, it.avail ? (ready ? '#56ff88' : accent) : '#3e4c45');
      const shortName = it.name.replace('Tiberium ', '').replace('Control', 'Ctrl').replace('Turret', '').replace('Squad', '').trim();
      txt(shortName.slice(0, 14), cx + cellW * 0.5, cy + cellH - 22 * d, 8.6, it.avail ? '#eef6f0' : '#586860', 'center');
      txt(ready ? 'PLACE' : ('$' + it.cost), cx + cellW * 0.5, cy + cellH - 10 * d, 8.8, ready ? '#56ff88' : (it.avail ? '#96e8aa' : '#4a5850'), 'center');
      if (count > 0) {
        ctx.fillStyle = accent; ctx.fillRect(cx + cellW - 18 * d, cy + 2 * d, 16 * d, 14 * d);
        txt(String(count), cx + cellW - 10 * d, cy + 9 * d, 9, '#080c0a', 'center');
      }
      if (it.avail) {
        addBtn(cx, cy, cellW, cellH,
          () => {
            if (it.kind === 'bldg') {
              const slot = UI.tab === 1 ? 'qDef' : 'qBldg';
              if (team[slot] && team[slot].type === it.id && team[slot].ready) {
                G.placing = it.id; G.mode = null;
                if (UI.touch && compact) UI.sidebarOpen = false;
                sfx('click', CAM.x, CAM.z, 0.6);
              } else queueBuilding(team, it.id);
            } else queueUnit(team, it.id);
          },
          () => {
            if (it.kind === 'bldg') cancelBuilding(team, UI.tab === 1 ? 'qDef' : 'qBldg');
            else cancelUnit(team, it.id);
          }
        );
      }
    }
  }

  // 6. Bottom Utility Strip, Contextual Selection Menu & Active Mode Banner
  const botRowH = 34 * d;
  const botRowY = H - sB - pad - botRowH;
  const selU = selectedUnits();
  const selB = selU.length ? null : selectedBuilding();
  const selE = (selU.length || selB) ? null : selectedEnemy();
  const availW = (UI.sidebarOpen && !compact) ? (W - sL - sR - sbW - pad * 2.5) : (W - sL - sR - pad * 2);
  const cardW = Math.min(availW, (narrow ? 420 : 396) * d);
  const cardX = sL + pad;
  let stackTopY = botRowY;

  if (G.placing && UI.touch) {
    // Touch Confirm / Cancel Deployment Bar
    const bw = 104 * d, bh = 38 * d, bx = sL + pad, by = H - sB - pad - bh;
    const canDeploy = UI.ghostPos && UI.ghostPos.valid;
    box(bx, by, bw, bh, canDeploy ? 'rgba(32,120,64,0.92)' : 'rgba(40,46,44,0.85)', canDeploy ? '#56ff88' : '#708078', 1.5 * d);
    txt('DEPLOY', bx + bw * 0.5, by + bh * 0.5, 11, canDeploy ? '#fff' : '#8a9a90', 'center');
    addBtn(bx, by, bw, bh, () => {
      if (UI.ghostPos && placeReadyBuilding(team, G.placing, UI.ghostPos.x, UI.ghostPos.z)) UI.ghostPos = null;
      else evaAlert('Tap valid flat ground near your base first', '#ff8048', 'alert');
    });
    box(bx + bw + 8 * d, by, 84 * d, bh, panelBg, '#ff5448', 1.5 * d);
    txt('CANCEL', bx + bw + 50 * d, by + bh * 0.5, 11, '#ff7870', 'center');
    addBtn(bx + bw + 8 * d, by, 84 * d, bh, () => { G.placing = null; UI.ghostPos = null; });
    // Placement instruction pill above deploy buttons
    const ph = 28 * d, py = by - ph - 6 * d;
    box(cardX, py, cardW, ph, 'rgba(8,14,12,0.9)', '#56ff88', 1.2 * d);
    txt('DEPLOY ' + BDEF[G.placing][team.faction].name.toUpperCase() + ' · Tap flat base ground', cardX + 10 * d, py + ph * 0.5, 9.5, '#d8ffe4', 'left');
    stackTopY = py;
  } else {
    // Bottom-Left Quick Utility Buttons (never overlap bottom-right 1x/II/SFX on narrow screens!)
    const uCmds = [
      { l: UI.boxMode ? 'BOX:ON' : 'BOX', on: UI.boxMode, show: UI.touch, fn: () => { UI.boxMode = !UI.boxMode; sfx('click', CAM.x, CAM.z, 0.5); } },
      { l: 'ARMY', on: false, show: true, fn: () => {
        const army = G.units.filter(u => !u.dead && u.team === 0 && !u.def.harv).map(u => u.id);
        if (army.length) {
          G.sel = army; UI.sellConfirmId = null;
          if (compact && UI.sidebarOpen) UI.sidebarOpen = false;
          sfx('click', CAM.x, CAM.z, 0.55);
        } else {
          evaAlert('No combat units · Train from Barracks or War Factory', '#f0c450', 'alert');
        }
      } },
    ].filter(c => c.show);
    let cx = sL + pad;
    const cw = (narrow ? 58 : 64) * d;
    for (const c of uCmds) {
      box(cx, botRowY, cw, botRowH, c.on ? accentDim : panelBg, c.on ? accent : 'rgba(130,170,150,0.45)');
      txt(c.l, cx + cw * 0.5, botRowY + botRowH * 0.5, 9.5, c.on ? '#fff' : '#d2e2d8', 'center');
      addBtn(cx, botRowY, cw, botRowH, c.fn);
      cx += cw + 6 * d;
    }
    if (!UI.touch && !selU.length && !selB && !selE && G.t < 18) {
      txt('Click: Select · Drag: Box · Right-click: Move/Attack · WASD: Pan · Wheel: Zoom', cx + 6 * d, botRowY + botRowH * 0.5, 9.5, 'rgba(195,215,205,0.72)', 'left', false);
    }

    // Contextual Selection Command Card (for ANY selected Unit, Building, or Enemy!)
    if (G.phase === 'play' && !(compact && UI.sidebarOpen) && (selU.length || selB || selE)) {
      if (selE) {
        // Enemy Read-Only Intel Card
        const ch = 40 * d, cy = botRowY - ch - 8 * d;
        stackTopY = cy;
        box(cardX, cy, cardW, ch, 'rgba(14,8,9,0.92)', '#ff4448', 1.4 * d);
        ctx.fillStyle = '#ff4448'; ctx.fillRect(cardX + 1, cy + 1, 3.5 * d, ch - 2);
        addBtn(cardX, cy, cardW, ch, () => {});
        const eName = (selE.isBldg ? selE.name : selE.def.name).toUpperCase();
        txt('HOSTILE · ' + eName, cardX + 11 * d, cy + 14 * d, 10, '#ff8888', 'left');
        const pct = sat(selE.hp / selE.maxHp);
        const hbw = Math.min(130 * d, cardW * 0.42), hbh = 5 * d;
        ctx.fillStyle = '#261416'; ctx.fillRect(cardX + 11 * d, cy + 25 * d, hbw, hbh);
        ctx.fillStyle = '#ff4448'; ctx.fillRect(cardX + 11 * d, cy + 25 * d, hbw * pct, hbh);
        txt(Math.ceil(selE.hp) + '/' + selE.maxHp + ' HP', cardX + 17 * d + hbw, cy + 27.5 * d, 8.5, '#d8b4b4', 'left', false);
        const xb = cardX + cardW - 28 * d, yb = cy + 8 * d;
        box(xb, yb, 22 * d, 22 * d, 'rgba(40,18,20,0.85)', 'rgba(255,100,100,0.5)');
        txt('×', xb + 11 * d, yb + 11 * d, 12, '#ffb0b0', 'center');
        addBtn(xb, yb, 22 * d, 22 * d, () => { G.sel.length = 0; sfx('click', CAM.x, CAM.z, 0.45); });
      } else {
        // Friendly Building OR Unit(s) Action Menu Card
        const ch = 76 * d, cy = botRowY - ch - 8 * d;
        stackTopY = cy;
        box(cardX, cy, cardW, ch, 'rgba(7,12,10,0.92)', accent, 1.5 * d);
        ctx.fillStyle = accent; ctx.fillRect(cardX + 1, cy + 1, 3.5 * d, ch - 2);
        addBtn(cardX, cy, cardW, ch, () => {});

        // Header info + Close button
        let title = '', sub = '', subCol = '#a6c4b2', hpCur = 0, hpMax = 0, extraBar = null;
        const actions = [];

        if (selB) {
          const b = selB, def = BDEF[b.type];
          title = b.name.toUpperCase();
          hpCur = b.hp; hpMax = b.maxHp;
          if (b.repair) { sub = 'REPAIRING'; subCol = '#58d8ff'; }
          else if (b.lowPow && def.pow < 0) { sub = 'LOW PWR'; subCol = '#ff5444'; }
          else if (def.pow > 0) { sub = '+' + def.pow + ' PWR'; subCol = '#56f088'; }
          else if (def.pow < 0) { sub = def.pow + ' PWR'; subCol = '#9cb4a6'; }

          // Context-specific primary actions by structure type
          if (b.type === 'cyard') {
            actions.push({ l: 'BUILD', hi: true, fn: () => { UI.tab = 0; UI.sidebarOpen = true; sfx('click', CAM.x, CAM.z, 0.55); } });
            actions.push({ l: 'DEFENSE', fn: () => { UI.tab = 1; UI.sidebarOpen = true; sfx('click', CAM.x, CAM.z, 0.55); } });
          } else if (b.type === 'barracks') {
            actions.push({ l: 'TRAIN', hi: true, fn: () => { UI.tab = 2; UI.sidebarOpen = true; sfx('click', CAM.x, CAM.z, 0.55); } });
            actions.push({ l: 'RALLY', on: G.mode === 'rally', fn: () => { G.mode = G.mode === 'rally' ? null : 'rally'; G.placing = null; sfx('click', CAM.x, CAM.z, 0.5); } });
          } else if (b.type === 'factory') {
            actions.push({ l: 'TRAIN', hi: true, fn: () => { UI.tab = 3; UI.sidebarOpen = true; sfx('click', CAM.x, CAM.z, 0.55); } });
            actions.push({ l: 'RALLY', on: G.mode === 'rally', fn: () => { G.mode = G.mode === 'rally' ? null : 'rally'; G.placing = null; sfx('click', CAM.x, CAM.z, 0.5); } });
          } else if (b.type === 'refinery') {
            actions.push({ l: 'HARVESTER', hi: true, fn: () => {
              const harvs = G.units.filter(u => !u.dead && u.team === 0 && u.def.harv);
              if (harvs.length) {
                G.sel = harvs.map(u => u.id); UI.sellConfirmId = null;
                CAM.tx = harvs[0].x; CAM.tz = harvs[0].z;
                sfx('click', harvs[0].x, harvs[0].z, 0.55);
              } else if (hasBuilding(0, 'factory')) {
                UI.tab = 3; UI.sidebarOpen = true;
                evaAlert('No Harvester · Train one in War Factory', '#f0c450', 'click');
              } else {
                evaAlert('No Harvester · Build a War Factory first', '#ff6248', 'alert');
              }
            } });
          } else if (b.type === 'super') {
            const rem = Math.ceil(team.superMax - team.superCharge);
            actions.push({
              l: team.superReady ? (isGdi ? 'FIRE ION' : 'LAUNCH') : ('WAIT ' + rem + 's'),
              hi: team.superReady,
              on: G.mode === 'super',
              dis: !team.superReady,
              col: isGdi ? '#48d4ff' : '#48ff6c',
              fn: () => { if (team.superReady) { G.mode = G.mode === 'super' ? null : 'super'; G.placing = null; sfx('click', CAM.x, CAM.z, 0.7); } },
            });
          } else if (b.type === 'tech') {
            actions.push({ l: 'RADAR', hi: true, fn: () => { UI.sidebarOpen = true; sfx('click', CAM.x, CAM.z, 0.5); } });
          } else if (b.type === 'power') {
            actions.push({ l: 'BUILD', fn: () => { UI.tab = 0; UI.sidebarOpen = true; sfx('click', CAM.x, CAM.z, 0.5); } });
          } else {
            actions.push({ l: 'DEFENSE', fn: () => { UI.tab = 1; UI.sidebarOpen = true; sfx('click', CAM.x, CAM.z, 0.5); } });
          }

          // Universal Structure Actions: Repair & 2-Tap Sell
          const fullHp = b.hp >= b.maxHp - 0.5;
          actions.push({
            l: b.repair ? 'STOP REP' : 'REPAIR',
            on: b.repair,
            dis: fullHp && !b.repair,
            col: '#58d8ff',
            fn: () => {
              if (fullHp && !b.repair) { evaAlert(b.name + ' is at full health', '#8ab4a0', 'click'); return; }
              b.repair = !b.repair;
              evaAlert(b.repair ? 'Repairing ' + b.name : 'Repair paused', '#58d8ff', 'click');
            },
          });
          const refund = Math.round(def.cost * 0.5 * (0.4 + 0.6 * (b.hp / b.maxHp)));
          const confirming = UI.sellConfirmId === b.id;
          actions.push({
            l: confirming ? ('+$' + refund + '?') : 'SELL',
            danger: confirming,
            col: '#ff5448',
            fn: () => {
              if (confirming) { UI.sellConfirmId = null; sellBuilding(b); }
              else { UI.sellConfirmId = b.id; sfx('click', b.x, b.z, 0.5); }
            },
          });
        } else {
          // Friendly Unit(s) Selected
          const allHarv = selU.every(u => u.def.harv);
          for (const u of selU) { hpCur += u.hp; hpMax += u.maxHp; }
          if (selU.length === 1) {
            const u = selU[0];
            title = u.def.name.toUpperCase();
            if (u.def.harv) {
              const st = u.harvState === 'mining' ? 'MINING' : u.harvState === 'toRef' ? 'RETURNING' : u.harvState === 'unload' ? 'UNLOADING' : u.harvState === 'toNode' ? 'SEEKING' : u.order === 'move' ? 'MOVING' : 'HOLD';
              sub = st;
              subCol = u.harvState === 'mining' || u.harvState === 'unload' ? '#56f088' : (st === 'HOLD' ? '#f0c450' : '#74e0ff');
              extraBar = { pct: sat(u.cargo / u.def.cap), col: u.cargoBlue ? '#38ccff' : '#30f068', lbl: '$' + Math.round(u.cargo) };
            } else {
              sub = u.order === 'attack' ? 'ENGAGING' : u.order === 'attackMove' ? 'ATK-MOVE' : u.order === 'move' ? 'MOVING' : 'READY';
              subCol = u.order === 'attack' || u.order === 'attackMove' ? '#ff8854' : (u.order === 'move' ? '#74e0ff' : '#56f088');
            }
          } else {
            title = selU.length + ' UNITS SELECTED';
            const moving = selU.some(u => u.order === 'move' || u.order === 'attackMove' || u.order === 'attack');
            sub = moving ? 'ACTIVE' : 'READY';
            subCol = moving ? '#74e0ff' : '#56f088';
          }

          if (allHarv) {
            const mining = selU.some(u => u.harvState === 'mining' || u.harvState === 'toNode' || u.harvState === 'seek');
            const returning = selU.some(u => u.harvState === 'toRef' || u.harvState === 'unload');
            actions.push({ l: 'HARVEST', hi: !mining, on: mining, col: '#56f088', fn: () => { G.mode = null; sendHarvestersToMine(selU); } });
            actions.push({ l: 'RETURN', on: returning, col: '#58d8ff', fn: () => { G.mode = null; sendHarvestersToRefinery(selU); } });
            actions.push({ l: 'MOVE', on: G.mode === 'move', fn: () => { G.mode = G.mode === 'move' ? null : 'move'; G.placing = null; sfx('click', CAM.x, CAM.z, 0.5); } });
            actions.push({ l: 'STOP', fn: () => { G.mode = null; stopUnits(selU); sfx('click', CAM.x, CAM.z, 0.5); } });
          } else {
            actions.push({ l: 'MOVE', on: G.mode === 'move', fn: () => { G.mode = G.mode === 'move' ? null : 'move'; G.placing = null; sfx('click', CAM.x, CAM.z, 0.5); } });
            actions.push({ l: 'ATK-MV', on: G.mode === 'attackMove', col: '#ff9644', fn: () => { G.mode = G.mode === 'attackMove' ? null : 'attackMove'; G.placing = null; sfx('click', CAM.x, CAM.z, 0.5); } });
            actions.push({ l: 'STOP', fn: () => { G.mode = null; stopUnits(selU); sfx('click', CAM.x, CAM.z, 0.5); } });
            const singleType = selU.every(u => u.type === selU[0].type);
            const sameType = singleType ? G.units.filter(u => !u.dead && u.team === 0 && u.type === selU[0].type) : [];
            if (singleType && sameType.length > selU.length) {
              actions.push({ l: 'ALL x' + sameType.length, hi: true, fn: () => { G.sel = sameType.map(u => u.id); sfx('click', CAM.x, CAM.z, 0.55); } });
            } else {
              actions.push({ l: 'RETREAT', fn: () => { G.mode = null; retreatUnitsToBase(selU); } });
            }
          }
        }

        // Draw Card Header Row
        txt(title.slice(0, 22), cardX + 11 * d, cy + 13 * d, 10, '#f2faf4', 'left');
        // Inline HP Bar & Status below/beside title
        const pct = sat(hpCur / Math.max(1, hpMax));
        const hbw = Math.min(82 * d, cardW * 0.24), hbh = 5 * d, hby = cy + 23 * d;
        ctx.fillStyle = '#15201a'; ctx.fillRect(cardX + 11 * d, hby, hbw, hbh);
        ctx.fillStyle = pct > 0.5 ? '#48f084' : pct > 0.25 ? '#f0c440' : '#ff4040';
        ctx.fillRect(cardX + 11 * d, hby, hbw * pct, hbh);
        const hpLabel = selU.length > 1 ? (Math.round(pct * 100) + '% HP') : (Math.ceil(hpCur) + '/' + hpMax);
        txt(hpLabel, cardX + 16 * d + hbw, hby + hbh * 0.5, 8.5, '#b6cec0', 'left', false);
        if (extraBar) {
          const ebx = cardX + 74 * d + hbw, ebw = Math.min(46 * d, cardW * 0.14);
          ctx.fillStyle = '#14201a'; ctx.fillRect(ebx, hby, ebw, hbh);
          ctx.fillStyle = extraBar.col; ctx.fillRect(ebx, hby, ebw * extraBar.pct, hbh);
          txt(extraBar.lbl, ebx + ebw + 4 * d, hby + hbh * 0.5, 8.5, '#92f0b0', 'left', false);
        }
        if (sub) txt(sub, cardX + cardW - 34 * d, cy + 15 * d, 8.5, subCol, 'right');

        // Deselect [×] button
        const xb = cardX + cardW - 26 * d, yb = cy + 5 * d;
        box(xb, yb, 20 * d, 20 * d, 'rgba(20,28,25,0.9)', 'rgba(130,170,150,0.45)');
        txt('×', xb + 10 * d, yb + 10 * d, 12, '#c8dad0', 'center');
        addBtn(xb - 3 * d, yb - 3 * d, 26 * d, 26 * d, () => {
          G.sel.length = 0; G.mode = null; UI.sellConfirmId = null;
          sfx('click', CAM.x, CAM.z, 0.45);
        });

        // Draw Action Buttons Row
        const gap = 5 * d, padX = 8 * d, btnY = cy + 35 * d, btnH = 34 * d;
        const btnW = (cardW - padX * 2 - gap * (actions.length - 1)) / Math.max(1, actions.length);
        for (let i = 0; i < actions.length; i++) {
          const a = actions[i];
          const bx = cardX + padX + i * (btnW + gap);
          const stroke = a.danger ? '#ff5448' : a.on ? (a.col || accent) : a.hi ? (a.col || accent) : a.dis ? 'rgba(90,108,98,0.28)' : 'rgba(130,170,150,0.45)';
          const fill = a.danger ? 'rgba(130,24,24,0.88)' : a.on ? (a.col ? 'rgba(40,95,110,0.48)' : accentDim) : a.hi ? accentDim : a.dis ? 'rgba(12,16,14,0.65)' : 'rgba(18,26,23,0.92)';
          const tCol = a.danger ? '#fff' : a.on ? '#fff' : a.hi ? '#fff' : a.dis ? '#5a6b62' : '#dcebe2';
          box(bx, btnY, btnW, btnH, fill, stroke, (a.on || a.danger || a.hi) ? 1.4 * d : 1 * d);
          txt(a.l, bx + btnW * 0.5, btnY + btnH * 0.5, narrow ? 9 : 9.5, tCol, 'center');
          addBtn(bx, btnY, btnW, btnH, a.fn);
        }
      }
    }

    // Active Targeting Mode Prompt Banner (Move / Attack-Move / Rally / Repair / Sell / Superweapon)
    if (G.phase === 'play' && G.mode && !(compact && UI.sidebarOpen)) {
      const modeInfo = {
        move:       { msg: 'MOVE · Tap destination on map', col: '#56ff88' },
        attackMove: { msg: 'ATTACK-MOVE · Tap target or ground', col: '#ff9644' },
        rally:      { msg: 'RALLY POINT · Tap spawn destination', col: '#58d8ff' },
        repair:     { msg: 'REPAIR · Tap a friendly structure', col: '#58d8ff' },
        sell:       { msg: 'SELL · Tap a friendly structure', col: '#ff5448' },
        super:      { msg: (isGdi ? 'ION CANNON' : 'NUCLEAR STRIKE') + ' · Tap target zone', col: isGdi ? '#48d4ff' : '#48ff6c' },
      }[G.mode];
      if (modeInfo) {
        const bh = 30 * d, by = stackTopY - bh - 6 * d;
        box(cardX, by, cardW, bh, 'rgba(8,13,11,0.94)', modeInfo.col, 1.3 * d);
        addBtn(cardX, by, cardW, bh, () => {});
        txt(modeInfo.msg, cardX + 10 * d, by + bh * 0.5, 9.5, modeInfo.col, 'left');
        const cbW = 58 * d, cbX = cardX + cardW - cbW - 4 * d;
        box(cbX, by + 4 * d, cbW, bh - 8 * d, 'rgba(42,18,18,0.85)', '#ff6248');
        txt('CANCEL', cbX + cbW * 0.5, by + bh * 0.5, 8.5, '#ff9888', 'center');
        addBtn(cbX, by + 3 * d, cbW, bh - 6 * d, () => { G.mode = null; sfx('cancel', CAM.x, CAM.z, 0.5); });
      }
    }
  }

  // 7. New Skirmish Menu Modal OR Victory / Defeat Modal
  if (UI.menuOpen || G.phase === 'over') {
    ctx.fillStyle = 'rgba(2,5,4,0.68)'; ctx.fillRect(0, 0, W, H);
    const mw = Math.min(W - 28 * d, 390 * d), mh = G.phase === 'over' ? 276 * d : 352 * d;
    const mx = (W - mw) * 0.5, my = (H - mh) * 0.5;
    box(mx, my, mw, mh, 'rgba(8,13,11,0.96)', accent, 2 * d);
    addBtn(0, 0, W, H, () => { if (UI.menuOpen) UI.menuOpen = false; });
    addBtn(mx, my, mw, mh, () => {});

    if (G.phase === 'over') {
      const won = G.winner === 0;
      txt(won ? 'SECTOR SECURED · VICTORY' : 'BASE LOST · DEFEAT', mx + mw * 0.5, my + 34 * d, 16, won ? '#56ff88' : '#ff4848', 'center');
      txt('Sector: ' + G.M.zone.name, mx + mw * 0.5, my + 62 * d, 11, '#b8ccc0', 'center', false);
      txt('Enemy Units/Bldgs Destroyed: ' + team.stats.kills, mx + mw * 0.5, my + 98 * d, 11.5, '#e8f4ec', 'center');
      txt('Tiberium Harvested: $' + Math.round(team.stats.harvested).toLocaleString(), mx + mw * 0.5, my + 124 * d, 11.5, '#56f088', 'center');
      txt('Forces Deployed: ' + team.stats.built, mx + mw * 0.5, my + 150 * d, 11.5, '#dce8e0', 'center');
      const bw = (mw - 42 * d) * 0.5, bh = 38 * d, by = my + mh - 56 * d;
      box(mx + 14 * d, by, bw, bh, 'rgba(38,120,66,0.9)', '#56ff88', 1.5 * d);
      txt('NEXT SECTOR', mx + 14 * d + bw * 0.5, by + bh * 0.5, 11, '#fff', 'center');
      addBtn(mx + 14 * d, by, bw, bh, () => { UI.menuOpen = false; startSectorTransition((G.zoneIdx + 1) % ZONES.length, 'play', G.preset); });
      box(mx + 28 * d + bw, by, bw, bh, panelBg, accent, 1.5 * d);
      txt('SKIRMISH SETUP', mx + 28 * d + bw * 1.5, by + bh * 0.5, 11, accent, 'center');
      addBtn(mx + 28 * d + bw, by, bw, bh, () => { G.phase = 'play'; UI.menuOpen = true; });
    } else {
      txt('NEW SKIRMISH SETUP', mx + mw * 0.5, my + 26 * d, 14, accent, 'center');
      // Battle Preset row (Classic vs Epic Clash!)
      txt('BATTLE MODE', mx + 18 * d, my + 54 * d, 9.5, '#9ab2a4', 'left');
      const fw = (mw - 42 * d) * 0.5;
      const presets = [['epic', 'EPIC CLASH (Full Tech)'], ['classic', 'CLASSIC SKIRMISH']];
      for (let i = 0; i < 2; i++) {
        const [pk, pl] = presets[i], on = (G.preset === pk || (pk === 'classic' && G.preset === 'demo'));
        const bx = mx + 16 * d + i * (fw + 10 * d), by = my + 66 * d;
        box(bx, by, fw, 30 * d, on ? 'rgba(56,220,110,0.24)' : panelBg, on ? '#56f088' : '#46544c');
        txt(pl, bx + fw * 0.5, by + 15 * d, 9.2, on ? '#fff' : '#a8bab0', 'center');
        addBtn(bx, by, fw, 30 * d, () => { G.preset = pk; sfx('click', CAM.x, CAM.z, 0.5); });
      }
      // Faction row
      txt('FACTION', mx + 18 * d, my + 112 * d, 9.5, '#9ab2a4', 'left');
      for (let i = 0; i < 2; i++) {
        const f = i === 0 ? 'gdi' : 'nod', on = G.playerFaction === f;
        const bx = mx + 16 * d + i * (fw + 10 * d), by = my + 124 * d;
        box(bx, by, fw, 32 * d, on ? (f === 'gdi' ? 'rgba(240,184,68,0.28)' : 'rgba(255,58,68,0.28)') : panelBg, on ? (f === 'gdi' ? '#f0b844' : '#ff3a44') : '#46544c');
        txt(f === 'gdi' ? 'GDI (Heavy Armor)' : 'NOD (Laser & Flame)', bx + fw * 0.5, by + 16 * d, 9.5, on ? '#fff' : '#a8bab0', 'center');
        addBtn(bx, by, fw, 32 * d, () => { G.playerFaction = f; sfx('click', CAM.x, CAM.z, 0.5); });
      }
      // Zone row
      txt('TIBERIUM ZONE', mx + 18 * d, my + 172 * d, 9.5, '#9ab2a4', 'left');
      const zw = (mw - 48 * d) / 3;
      for (let i = 0; i < 3; i++) {
        const on = G.zoneIdx === i;
        const bx = mx + 16 * d + i * (zw + 8 * d), by = my + 184 * d;
        box(bx, by, zw, 30 * d, on ? 'rgba(56,220,110,0.24)' : panelBg, on ? '#56f088' : '#46544c');
        txt(['YELLOW', 'BLUE', 'RED'][i], bx + zw * 0.5, by + 15 * d, 10, on ? '#fff' : '#a8bab0', 'center');
        addBtn(bx, by, zw, 30 * d, () => { G.zoneIdx = i; sfx('click', CAM.x, CAM.z, 0.5); });
      }
      // Difficulty row
      txt('AI COMMANDER', mx + 18 * d, my + 230 * d, 9.5, '#9ab2a4', 'left');
      const diffs = ['easy', 'normal', 'hard'];
      for (let i = 0; i < 3; i++) {
        const on = G.diff === diffs[i];
        const bx = mx + 16 * d + i * (zw + 8 * d), by = my + 242 * d;
        box(bx, by, zw, 28 * d, on ? accentDim : panelBg, on ? accent : '#46544c');
        txt(diffs[i].toUpperCase(), bx + zw * 0.5, by + 14 * d, 10, on ? '#fff' : '#a8bab0', 'center');
        addBtn(bx, by, zw, 28 * d, () => { G.diff = diffs[i]; sfx('click', CAM.x, CAM.z, 0.5); });
      }
      // Deploy / Title / Resume buttons
      const by = my + mh - 50 * d, b1w = (mw - 48 * d) * 0.44, b2w = (mw - 48 * d) * 0.28;
      box(mx + 16 * d, by, b1w, 36 * d, 'rgba(38,120,66,0.9)', '#56ff88', 1.5 * d);
      txt('DEPLOY MATCH', mx + 16 * d + b1w * 0.5, by + 18 * d, 10.5, '#fff', 'center');
      addBtn(mx + 16 * d, by, b1w, 36 * d, () => { UI.menuOpen = false; CAM.tyaw = PI / 4; startSectorTransition(G.zoneIdx, 'play', G.preset === 'epic' ? 'epic' : 'classic'); });
      const x2 = mx + 24 * d + b1w;
      box(x2, by, b2w, 36 * d, panelBg, accent);
      txt('TITLE', x2 + b2w * 0.5, by + 18 * d, 10, accent, 'center');
      addBtn(x2, by, b2w, 36 * d, () => { UI.menuOpen = false; UI.titleHide = false; startSectorTransition(G.zoneIdx, 'title', 'demo'); });
      const x3 = x2 + b2w + 8 * d;
      box(x3, by, b2w, 36 * d, panelBg, '#708478');
      txt('RESUME', x3 + b2w * 0.5, by + 18 * d, 10, '#c8d8ce', 'center');
      addBtn(x3, by, b2w, 36 * d, () => { UI.menuOpen = false; });
    }
  }

  if (HASH.fps && R.fpsText) txt(R.fpsText, sL + pad, H - sB - 8 * d, 10, '#88f0a4', 'left', false);
}
