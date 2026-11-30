const CAM = { yaw: PI / 4, tyaw: PI / 4, elev: 40 * PI / 180, dist: 96, x: 0, y: 0, z: 0, tx: 0, tz: 0, zoom: 1, tzoom: 1, base: 30, aspect: 1.6 };
const _cr = new THREE.Vector3(), _cu = new THREE.Vector3(), _cd = new THREE.Vector3(), _ct = new THREE.Vector3();

function applyCamera() {
  const e = CAM.elev, sy = Math.sin(CAM.yaw), cy = Math.cos(CAM.yaw);
  _cd.set(Math.cos(e) * sy, Math.sin(e), Math.cos(e) * cy);
  _cr.set(cy, 0, -sy);
  _cu.set(-Math.sin(e) * sy, Math.cos(e), -Math.sin(e) * cy);
  const aspect = R.dw / R.dh;
  const base = Math.max(R.viewH, lerp(R.fitTall, R.fitW, smooth(0.65, 1.2, aspect)) / aspect);
  const vh = base / CAM.zoom;
  CAM.base = base; CAM.aspect = aspect;
  R.px = vh / R.ih; R.viewW = vh * aspect; R.dofScale = base / R.viewH / CAM.zoom;

  _ct.set(CAM.x, CAM.y, CAM.z).addScaledVector(_cr, FX.shakeX).addScaledVector(_cu, FX.shakeY);
  if (R.hdMode && R.perspCam) {
    R.cam = R.perspCam;
    R.sub.set(0, 0); R.ditherOfs.set(0, 0);
    const fov = 32;
    const perspDist = (vh * 0.5) / Math.tan((fov * 0.5) * PI / 180);
    R.perspCam.fov = fov; R.perspCam.aspect = aspect; R.perspCam.near = 2; R.perspCam.far = 340;
    R.perspCam.position.copy(_ct).addScaledVector(_cd, perspDist);
    R.perspCam.up.set(0, 1, 0); R.perspCam.lookAt(_ct);
    R.perspCam.updateProjectionMatrix(); R.perspCam.updateMatrixWorld(true);
    R.focusZ = perspDist;
  } else {
    const cam = R.cam = R.orthoCam || R.cam;
    // Texel-snapped orthographic camera stabilization (Retro diorama pixel mode)
    const u = _ct.dot(_cr), v = _ct.dot(_cu), us = Math.round(u / R.px) * R.px, vs = Math.round(v / R.px) * R.px;
    R.sub.set((u - us) / R.px, (v - vs) / R.px);
    R.ditherOfs.set(((Math.round(us / R.px) % 8) + 8) % 8, ((Math.round(vs / R.px) % 8) + 8) % 8);
    _ct.addScaledVector(_cr, us - u).addScaledVector(_cu, vs - v);
    cam.left = -vh * aspect / 2; cam.right = vh * aspect / 2;
    cam.top = vh / 2; cam.bottom = -vh / 2; cam.near = 1; cam.far = 240;
    cam.position.copy(_ct).addScaledVector(_cd, CAM.dist);
    cam.up.set(0, 1, 0); cam.lookAt(_ct);
    cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    R.focusZ = CAM.dist;
  }
  if (G.M && G.M.horizonMesh) {
    G.M.horizonMesh.visible = R.hdMode && G.phase !== 'crumble' && G.phase !== 'rise';
  }
}

function camPan(dx, dy) {
  if (G.phase === 'crumble' || G.phase === 'rise') return;
  const upp = CAM.base * CAM.aspect / CAM.tzoom / R.dw;
  const se = Math.sin(CAM.elev), sy = Math.sin(CAM.yaw), cy = Math.cos(CAM.yaw);
  const du = dx * upp, dv = -dy * upp;
  CAM.tx = clamp(CAM.tx - cy * du + sy * dv / se, -MAP_H + 3, MAP_H - 3);
  CAM.tz = clamp(CAM.tz + sy * du + cy * dv / se, -MAP_H + 3, MAP_H - 3);
}

function camZoomAt(f, px, py) {
  if (G.phase === 'crumble' || G.phase === 'rise') return;
  const z0 = CAM.tzoom, z1 = clamp(z0 * f, 0.62, 2.35), k = 1 - z0 / z1;
  const upp = CAM.base * CAM.aspect / z0 / R.dw;
  const a = (px - R.dw / 2) * upp * k, b = -(py - R.dh / 2) * upp * k / Math.sin(CAM.elev);
  const sy = Math.sin(CAM.yaw), cy = Math.cos(CAM.yaw);
  CAM.tx = clamp(CAM.tx + cy * a - sy * b, -MAP_H + 3, MAP_H - 3);
  CAM.tz = clamp(CAM.tz - sy * a - cy * b, -MAP_H + 3, MAP_H - 3);
  CAM.tzoom = z1;
}

function sfx(name, x, z, gain = 1) {
  if (!AU.ready) return;
  const dx = x - CAM.x, dz = z - CAM.z, u = dx * Math.cos(CAM.yaw) - dz * Math.sin(CAM.yaw);
  const p = clamp(u / ((R.viewW || 40) * 0.5), -1, 1) * 0.72;
  const distGain = clamp(1.15 - Math.hypot(dx, dz) / 48, 0.32, 1.0);
  AU.play(name, p, gain * distGain);
}

function step(dt) {
  G.t += dt; SH.uTime.value = G.t;
  beginParts();
  updateFX(dt, G.t);
  if (G.phase === 'play' || G.phase === 'title') {
    if (!NET.isGuest) {
      updateTiberium(dt);
      for (const tm of G.teams) updateProduction(tm, dt);
      updateBuildings(dt);
      updateGarrisons(dt);
      updateUnits(dt);
      updateProjectiles(dt);
      updateStrikes(dt);
      updateSpikes(dt);
      for (const tm of G.teams) {
        if (G.phase === 'title' || !tm.isPlayer) updateEnemyAI(dt, tm.id);
      }
      if (typeof TUT !== 'undefined' && TUT.active) TUT.update(dt);
      NET.tickHost(dt);
      if (typeof CAMP !== 'undefined' && CAMP.active) CAMP.tick(dt);
    } else {
      for (const tm of G.teams) tm.creditsShown = damp(tm.creditsShown, tm.credits, 9, dt);
    }
    updateFog(dt);
  }
  updatePhase(dt);
  drawDynamicModels();
  updateLights(dt, G.t);
  collectMistLights();
  endParts(); endFX();
  AU.update(dt);
}

let _last = 0, _acc = 0, _frames = 0, _slow = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - _last) / 1000, rdt = Math.min(0.05, Math.max(0.001, raw)); _last = now;
  if (G.phase === 'title' || UI.cinema) CAM.tyaw += rdt * (G.phase === 'title' ? 0.13 : 0.16);
  CAM.x = damp(CAM.x, CAM.tx, 10, rdt); CAM.z = damp(CAM.z, CAM.tz, 10, rdt);
  CAM.zoom = damp(CAM.zoom, CAM.tzoom, 12, rdt);
  CAM.yaw = angDamp(CAM.yaw, CAM.tyaw, 8, rdt);
  updateUI(rdt);
  if (!G.paused) { for (let i = 0; i < G.speed; i++) step(rdt); }
  else { beginParts(); drawDynamicModels(); endParts(); }
  R.fade = Math.min(1, R.fade + rdt * 1.8);
  applyCamera(); renderFrame(); drawUI();

  if (document.hidden || raw > 0.25) { _acc = 0; _frames = 0; return; }
  _acc += raw; _frames++;
  if (_acc >= 2) {
    const ms = _acc / _frames * 1000;
    R.fpsText = (1000 / ms).toFixed(0) + ' fps  ' + R.iw + 'x' + R.ih + '  calls ' + R.renderer.info.render.calls + '  units ' + G.units.length;
    if (ms > 24 && !HASH.noscale && R.quality > 0.6) { _slow++; if (_slow >= 2) { R.quality = Math.max(0.6, R.quality - 0.15); resizeRenderer(); _slow = 0; } }
    else _slow = 0;
    _acc = 0; _frames = 0;
  }
}

function boot() {
  if (window.matchMedia && matchMedia('(pointer: coarse)').matches && !HASH.noscale) R.quality = 0.85;
  initRenderer(); initMaterials();
  if (HASH.retro === '1') setVisualMode(false);
  else resizeRenderer();
  initLights(); initFX(); initKits(); initUI();

  const zIdx = HASH.zone !== undefined ? (ZONES.findIndex(z => z.key === HASH.zone) >= 0 ? ZONES.findIndex(z => z.key === HASH.zone) : (+HASH.zone || 0)) : 0;
  const fac = HASH.faction === 'nod' ? 'nod' : (HASH.faction === 'scrin' ? 'scrin' : 'gdi');
  if (HASH.seed) G.seed = +HASH.seed;
  if (HASH.mode === '2v2') G.matchMode = '2v2';
  else if (HASH.mode === '1v1v1' || HASH.mode === 'ffa') G.matchMode = '1v1v1';
  if (HASH.fog === '0') G.fogEnabled = false;
  if (HASH.ai) G.aiStyle = HASH.ai;
  const directPlay = !!(HASH.play || HASH.ff || HASH.preset);
  const startPreset = HASH.preset === 'epic' ? 'epic' : (directPlay ? 'classic' : 'demo');
  if (HASH.tutorial === '1') {
    TUT.start();
  } else if (HASH.mission && typeof CAMP !== 'undefined') {
    CAMP.start(Math.max(0, (+HASH.mission || 1) - 1));
  } else {
    setupSkirmish(zIdx, fac, HASH.diff || 'normal', startPreset, directPlay ? 'play' : 'title');
  }
  initPortraits();
  if (typeof initGLBDropZone === 'function') initGLBDropZone();
  if (typeof loadModelManifest === 'function') loadModelManifest();
  if (HASH.ff) { const n = Math.round(+HASH.ff * 20); for (let i = 0; i < n; i++) step(1 / 20); R.fade = 1; }
  else if (!directPlay && HASH.tutorial !== '1' && !HASH.mission) {
    for (let i = 0; i < 65; i++) step(1 / 20);
    R.fade = 0.25;
  }
  if (HASH.cam) { const c = HASH.cam.split(',').map(Number); CAM.x = CAM.tx = c[0]; CAM.z = CAM.tz = c[1]; if (c[2]) CAM.zoom = CAM.tzoom = c[2]; }

  window.addEventListener('resize', resizeRenderer);
  window.addEventListener('orientationchange', () => setTimeout(resizeRenderer, 120));
  document.addEventListener('visibilitychange', () => { AU.setPaused(document.hidden); if (!document.hidden) _last = performance.now(); });

  window.__tw = {
    G, R, CAM, UI, NET, TUT, CAMP, ZONES, BDEF, UDEF, UPGDEF, POWDEF, PORTRAITS, GLB_UNITS, GLB_BUILDINGS, step, setupSkirmish, startSectorTransition,
    createBuilding, spawnUnit, queueBuilding, placeReadyBuilding, queueUnit, queueUpgrade, useSupportPower,
    fireSuperweapon, issueMove, setPrimaryBuilding, deployUnit, packConstructionYard, jumpUnits,
    mindControlUnit, triggerRedeemerRage, blinkUnit, spawnTacticalPing, pushBattleChat,
    garrisonUnits, evacuateGarrison, triggerShockwave, fxLightning, fxPopup, createSpike,
    setVisualMode, registerCustomModel, applyCustomGLB, loadModelManifest, ensureFactionModels, initPortraits, setLang, T,
  };
  const ld = document.getElementById('load'); if (ld) ld.remove();
  NET.checkUrlInvite();
  _last = performance.now();
  requestAnimationFrame(frame);
}

try { boot(); }
catch (e) {
  const ld = document.getElementById('load');
  if (ld) ld.innerHTML = 'TIBERIUM WATCH FAILED TO START<br><small>' + (e && e.message ? e.message : 'WebGL 2 required') + '</small>';
  throw e;
}
