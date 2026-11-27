const G = {
  M: null, t: 0, phase: 'play', phaseT: 0, winner: null, paused: false, speed: 1,
  playerFaction: 'gdi', enemyFaction: 'nod', diff: 'normal', zoneIdx: 0, seed: 42,
  preset: 'classic', nextPhase: 'play', nextPreset: 'classic',
  teams: [], buildings: [], units: [], projs: [], strikes: [], spikes: [],
  nextId: 1,
  // Player interaction state
  sel: [], // selected unit/building ids
  placing: null, // building type ready to place
  mode: null, // null | 'move' | 'attackMove' | 'rally' | 'repair' | 'sell' | 'super'
  groups: {}, // control groups 1..5
  alerts: [], // EVA banner queue
};

// Building Catalog (shared IDs with faction-specific names & stats)
const BDEF = {
  cyard:    { tab: -1, rad: 2.3, hp: 2200, cost: 2500, time: 18, pow: 8,   req: null,      gdi: { name: 'Construction Yard' }, nod: { name: 'Construction Yard' } },
  power:    { tab: 0,  rad: 1.7, hp: 750,  cost: 500,  time: 6,  pow: 22,  req: 'cyard',   gdi: { name: 'Power Plant' },       nod: { name: 'Power Plant' } },
  refinery: { tab: 0,  rad: 2.3, hp: 1350, cost: 1600, time: 12, pow: -8,  req: 'power',   gdi: { name: 'Tiberium Refinery' }, nod: { name: 'Tiberium Refinery' } },
  barracks: { tab: 0,  rad: 1.8, hp: 900,  cost: 600,  time: 7,  pow: -5,  req: 'power',   gdi: { name: 'Barracks' },          nod: { name: 'Hand of Nod' } },
  factory:  { tab: 0,  rad: 2.3, hp: 1450, cost: 1500, time: 11, pow: -8,  req: 'refinery',gdi: { name: 'War Factory' },       nod: { name: 'War Factory' } },
  tech:     { tab: 0,  rad: 1.9, hp: 1100, cost: 1800, time: 13, pow: -12, req: 'factory', gdi: { name: 'Command Post' },      nod: { name: 'Operations Center' } },
  super:    { tab: 1,  rad: 2.3, hp: 1600, cost: 3200, time: 18, pow: -18, req: 'tech',    gdi: { name: 'Ion Cannon Ctrl' },   nod: { name: 'Temple of Nod' }, limit: 1 },
  turret1:  { tab: 1,  rad: 1.3, hp: 620,  cost: 550,  time: 6,  pow: -5,  req: 'barracks',gdi: { name: 'Watchtower', dmg: 16, rate: 0.42, range: 8.8, wpn: 'bullet', air: false },
                                                                                           nod: { name: 'Shredder Turret', dmg: 15, rate: 0.36, range: 8.6, wpn: 'bullet', air: false } },
  turret2:  { tab: 1,  rad: 1.4, hp: 820,  cost: 900,  time: 8,  pow: -8,  req: 'factory', gdi: { name: 'Guardian Cannon', dmg: 52, rate: 1.55, range: 10.2, wpn: 'cannon', air: false },
                                                                                           nod: { name: 'Laser Turret', dmg: 44, rate: 1.15, range: 10.0, wpn: 'laser', air: true, needsPow: true } },
  obelisk:  { tab: 1,  rad: 1.5, hp: 1150, cost: 1600, time: 12, pow: -14, req: 'tech',    gdi: { name: 'Sonic Emitter', dmg: 125, rate: 2.2, range: 11.4, wpn: 'sonic', air: false, needsPow: true },
                                                                                           nod: { name: 'Obelisk of Light', dmg: 165, rate: 2.6, range: 11.8, wpn: 'obelisk', air: false, needsPow: true } },
};
const BUILD_ORDER = ['power', 'refinery', 'barracks', 'factory', 'tech', 'turret1', 'turret2', 'obelisk', 'super'];

// Unit Catalog
const UDEF = {
  // GDI
  gdi_rifle:   { faction: 'gdi', tab: 2, prod: 'barracks', req: 'barracks', name: 'Rifle Squad',   cost: 300,  time: 4.5, hp: 150, spd: 2.9, rad: 0.45, range: 6.2, dmg: 13, rate: 0.55, wpn: 'bullet',  armor: 'inf',  squad: 3, air: false, vsAir: false },
  gdi_missile: { faction: 'gdi', tab: 2, prod: 'barracks', req: 'barracks', name: 'Missile Squad', cost: 450,  time: 5.5, hp: 145, spd: 2.6, rad: 0.45, range: 8.4, dmg: 32, rate: 1.65, wpn: 'rocket',  armor: 'inf',  squad: 2, air: false, vsAir: true },
  gdi_harv:    { faction: 'gdi', tab: 3, prod: 'factory',  req: 'refinery', name: 'Harvester',     cost: 1100, time: 9.0, hp: 620, spd: 2.8, rad: 0.85, range: 0,   dmg: 0,  rate: 1,    wpn: null,      armor: 'heavy',harv: true, cap: 700, air: false },
  gdi_pitbull: { faction: 'gdi', tab: 3, prod: 'factory',  req: 'factory',  name: 'Pitbull',       cost: 650,  time: 6.0, hp: 260, spd: 4.9, rad: 0.65, range: 7.8, dmg: 26, rate: 1.25, wpn: 'rocket',  armor: 'light',turret: true, air: false, vsAir: true },
  gdi_predator:{ faction: 'gdi', tab: 3, prod: 'factory',  req: 'factory',  name: 'Predator Tank', cost: 1000, time: 8.0, hp: 560, spd: 3.1, rad: 0.82, range: 8.4, dmg: 56, rate: 1.7,  wpn: 'cannon',  armor: 'heavy',turret: true, air: false, vsAir: false },
  gdi_mammoth: { faction: 'gdi', tab: 3, prod: 'factory',  req: 'tech',     name: 'Mammoth Tank',  cost: 2200, time: 13,  hp: 1350,spd: 2.2, rad: 1.12, range: 9.4, dmg: 92, rate: 1.85, wpn: 'mammoth', armor: 'heavy',turret: true, crush: true, air: false, vsAir: true },
  gdi_orca:    { faction: 'gdi', tab: 3, prod: 'factory',  req: 'tech',     name: 'Orca Gunship',  cost: 1200, time: 9.0, hp: 310, spd: 5.8, rad: 0.75, range: 8.2, dmg: 48, rate: 1.45, wpn: 'rocket',  armor: 'light',air: true, vsAir: true },
  // Nod
  nod_militant:{ faction: 'nod', tab: 2, prod: 'barracks', req: 'barracks', name: 'Militant Squad',cost: 250,  time: 4.0, hp: 140, spd: 3.1, rad: 0.45, range: 6.0, dmg: 12, rate: 0.50, wpn: 'bullet',  armor: 'inf',  squad: 4, air: false, vsAir: false },
  nod_rocket:  { faction: 'nod', tab: 2, prod: 'barracks', req: 'barracks', name: 'Rocket Squad',  cost: 420,  time: 5.2, hp: 135, spd: 2.7, rad: 0.45, range: 8.4, dmg: 31, rate: 1.60, wpn: 'rocket',  armor: 'inf',  squad: 2, air: false, vsAir: true },
  nod_harv:    { faction: 'nod', tab: 3, prod: 'factory',  req: 'refinery', name: 'Nod Harvester', cost: 1100, time: 9.0, hp: 580, spd: 3.0, rad: 0.85, range: 0,   dmg: 0,  rate: 1,    wpn: null,      armor: 'heavy',harv: true, cap: 700, air: false },
  nod_bike:    { faction: 'nod', tab: 3, prod: 'factory',  req: 'factory',  name: 'Attack Bike',   cost: 580,  time: 5.5, hp: 200, spd: 5.7, rad: 0.55, range: 8.0, dmg: 30, rate: 1.35, wpn: 'rocket',  armor: 'light',air: false, vsAir: true },
  nod_scorpion:{ faction: 'nod', tab: 3, prod: 'factory',  req: 'factory',  name: 'Scorpion Tank', cost: 850,  time: 7.2, hp: 460, spd: 3.6, rad: 0.78, range: 8.2, dmg: 48, rate: 1.50, wpn: 'cannon',  armor: 'heavy',turret: true, air: false, vsAir: false },
  nod_flame:   { faction: 'nod', tab: 3, prod: 'factory',  req: 'tech',     name: 'Flame Tank',    cost: 1350, time: 9.5, hp: 680, spd: 3.0, rad: 0.88, range: 6.4, dmg: 42, rate: 0.55, wpn: 'flame',   armor: 'heavy',turret: true, crush: true, air: false, vsAir: false },
  nod_venom:   { faction: 'nod', tab: 3, prod: 'factory',  req: 'tech',     name: 'Venom Craft',   cost: 950,  time: 7.5, hp: 260, spd: 6.2, rad: 0.70, range: 7.6, dmg: 22, rate: 0.65, wpn: 'laser',   armor: 'light',air: true, vsAir: true },
};

// Rock-paper-scissors damage multiplier matrix
function dmgMult(wpn, armor) {
  if (wpn === 'bullet')  return armor === 'inf' ? 1.45 : (armor === 'light' ? 0.75 : (armor === 'heavy' ? 0.35 : 0.3));
  if (wpn === 'cannon')  return armor === 'heavy' ? 1.25 : (armor === 'bldg' ? 1.05 : (armor === 'light' ? 0.95 : 0.45));
  if (wpn === 'rocket')  return armor === 'heavy' ? 1.15 : (armor === 'light' ? 1.25 : (armor === 'bldg' ? 0.95 : 0.5));
  if (wpn === 'mammoth') return armor === 'heavy' ? 1.3 : (armor === 'bldg' ? 1.2 : 1.0);
  if (wpn === 'laser')   return armor === 'heavy' ? 1.15 : (armor === 'light' ? 1.1 : 0.85);
  if (wpn === 'obelisk') return armor === 'heavy' ? 1.4 : (armor === 'bldg' ? 1.25 : 1.3);
  if (wpn === 'sonic')   return armor === 'inf' ? 1.5 : (armor === 'bldg' ? 1.3 : 1.1);
  if (wpn === 'flame')   return armor === 'inf' ? 1.9 : (armor === 'bldg' ? 1.45 : 0.65);
  return 1;
}

function makeTeam(id, faction, isPlayer) {
  return {
    id, faction, isPlayer,
    credits: 3000, creditsShown: 3000,
    powGen: 0, powUse: 0, lowPow: false, hasRadar: false,
    // Separate C&C production queues: building, defense, infantry, vehicle
    qBldg: null, // { type, paid, cost, prog, ready }
    qDef: null,
    qInf: [],    // array of { type, paid, cost, prog }
    qVeh: [],
    superCharge: 0, superMax: 65, superReady: false,
    aiT: 1.5, aiWaveT: 26, aiWaveN: 0,
    stats: { kills: 0, built: 0, harvested: 0 },
  };
}

function hasBuilding(teamId, type) {
  return G.buildings.some(b => !b.dead && b.team === teamId && b.type === type && b.unfold >= 0.95);
}
function countBuilding(teamId, type) {
  let n = 0; for (const b of G.buildings) if (!b.dead && b.team === teamId && b.type === type) n++; return n;
}
function canBuildStructure(team, type) {
  const d = BDEF[type]; if (!d || d.tab < 0) return false;
  if (d.req && !hasBuilding(team.id, d.req)) return false;
  if (d.limit && countBuilding(team.id, type) >= d.limit) return false;
  return true;
}
function canTrainUnit(team, type) {
  const d = UDEF[type]; if (!d || d.faction !== team.faction) return false;
  if (!hasBuilding(team.id, d.prod)) return false;
  if (d.req && !hasBuilding(team.id, d.req)) return false;
  return true;
}

function evaAlert(msg, col = '#56f088', snd = 'eva', voice = null) {
  if (G.phase === 'title') return;
  G.alerts.unshift({ msg, col, t: 3.6 });
  if (G.alerts.length > 4) G.alerts.pop();
  if (snd) sfx(snd, CAM.x, CAM.z, 0.85);
  if (voice) AU.speak(voice);
}

function recalcPower(team) {
  let gen = 0, use = 0, radar = false;
  for (const b of G.buildings) {
    if (b.dead || b.team !== team.id) continue;
    const p = BDEF[b.type].pow;
    if (p > 0) gen += p; else use += -p;
    if (b.type === 'tech' && b.unfold >= 0.95) radar = true;
  }
  const wasLow = team.lowPow;
  team.powGen = gen; team.powUse = use; team.lowPow = use > gen;
  team.hasRadar = radar && !team.lowPow;
  if (team.isPlayer && team.lowPow && !wasLow && G.t > 2) evaAlert('LOW POWER · Build Power Plant', '#ff5444', 'alert', 'Low power.');
  for (const b of G.buildings) if (b.team === team.id) b.lowPow = team.lowPow;
}

function createBuilding(teamId, type, x, z, instant = false) {
  const team = G.teams[teamId], def = BDEF[type];
  const fdef = def[team.faction];
  const y = G.M.heightAt(x, z);
  const { group, turret, dish } = buildStructureModel(team.faction, type);
  group.position.set(x, y, z);
  // Orient towards center of map
  group.rotation.y = teamId === 0 ? Math.atan2(1, -1) : Math.atan2(-1, 1);
  if (!instant) group.scale.set(1, 0.05, 1);
  R.scene.add(group);
  G.M.markBuilding(x, z, def.rad, true);
  const b = {
    id: G.nextId++, isBldg: true, team: teamId, faction: team.faction, type, name: fdef.name,
    x, y, z, rad: def.rad, hp: def.hp, maxHp: def.hp, armor: 'bldg',
    group, turret, dish, turYaw: group.rotation.y,
    unfold: instant ? 1 : 0, cd: 0, charge: 0, repair: false, lowPow: false, dead: false,
    rallyX: x + (teamId === 0 ? 3.2 : -3.2), rallyZ: z + (teamId === 0 ? -3.2 : 3.2),
    wpn: fdef.wpn || null, dmg: fdef.dmg || 0, rate: fdef.rate || 1, range: fdef.range || 0, air: !!fdef.air, needsPow: !!fdef.needsPow,
  };
  G.buildings.push(b);
  recalcPower(team);
  team.stats.built++;
  if (!instant) {
    sfx('deploy', x, z, 0.9);
    fxTimed(x, y + 0.15, z, def.rad * 1.4, def.rad * 2.8, team.faction === 'gdi' ? 1.5 : 1.8, team.faction === 'gdi' ? 1.2 : 0.3, 0.25, 0.8, 0.45, 1, 1);
  }
  // Refinery spawns a free Harvester automatically!
  if (type === 'refinery') {
    const hType = team.faction === 'gdi' ? 'gdi_harv' : 'nod_harv';
    const hx = x + (teamId === 0 ? 2.6 : -2.6), hz = z + (teamId === 0 ? -2.6 : 2.6);
    const harv = spawnUnit(teamId, hType, hx, hz);
    if (harv) harv.harvState = 'seek';
  }
  return b;
}

function createSpike(x, z) {
  const y = G.M.heightAt(x, z);
  const { group, rotor } = buildSpikeModel();
  group.position.set(x, y, z);
  R.scene.add(group);
  G.M.markBuilding(x, z, 1.35, true);
  const sp = { id: G.nextId++, x, y, z, rad: 1.4, owner: -1, capTeam: -1, cap: 0, payT: 0, group, rotor };
  G.spikes.push(sp);
  return sp;
}

function spawnUnit(teamId, type, x, z) {
  const team = G.teams[teamId], def = UDEF[type]; if (!def) return null;
  const y = def.air ? G.M.heightAt(x, z) + 3.2 : G.M.heightAt(x, z);
  const u = {
    id: G.nextId++, isUnit: true, team: teamId, faction: team.faction, type, def,
    x, y, z, vx: 0, vz: 0, yaw: teamId === 0 ? Math.atan2(1, -1) : Math.atan2(-1, 1), turYaw: 0,
    hp: def.hp, maxHp: def.hp, rad: def.rad, armor: def.armor,
    kills: 0, vet: 0,
    path: [], order: 'idle', targetId: null, moveX: x, moveZ: z,
    cd: rr(0, 0.25), flash: 0, ph: rr(0, TAU), dead: false,
    // Harvester fields
    cargo: 0, cargoBlue: false, harvState: def.harv ? 'seek' : null, harvNode: null, harvRef: null, unloadSum: 0,
  };
  u.turYaw = u.yaw;
  G.units.push(u);
  team.stats.built++;
  return u;
}

function queueBuilding(team, type) {
  if (!canBuildStructure(team, type)) return false;
  const def = BDEF[type];
  const slot = def.tab === 1 ? 'qDef' : 'qBldg';
  if (team[slot]) {
    if (team[slot].type === type && team[slot].ready && team.isPlayer) { G.placing = type; G.mode = null; return true; }
    return false;
  }
  team[slot] = { type, cost: def.cost, paid: 0, time: def.time, prog: 0, ready: false };
  if (team.isPlayer) sfx('click', CAM.x, CAM.z, 0.7);
  return true;
}

function cancelBuilding(team, slot) {
  const q = team[slot]; if (!q) return;
  team.credits += Math.round(q.paid);
  if (team.isPlayer && G.placing === q.type) G.placing = null;
  team[slot] = null;
  if (team.isPlayer) sfx('cancel', CAM.x, CAM.z, 0.7);
}

function queueUnit(team, type) {
  if (!canTrainUnit(team, type)) return false;
  const def = UDEF[type];
  const q = def.tab === 2 ? team.qInf : team.qVeh;
  if (q.length >= 6) return false;
  q.push({ type, cost: def.cost, paid: 0, time: def.time, prog: 0 });
  if (team.isPlayer) sfx('click', CAM.x, CAM.z, 0.7);
  return true;
}

function cancelUnit(team, type) {
  const def = UDEF[type]; if (!def) return;
  const q = def.tab === 2 ? team.qInf : team.qVeh;
  for (let i = q.length - 1; i >= 0; i--) {
    if (q[i].type === type) {
      team.credits += Math.round(q[i].paid);
      q.splice(i, 1);
      if (team.isPlayer) sfx('cancel', CAM.x, CAM.z, 0.7);
      return;
    }
  }
}

function placeReadyBuilding(team, type, x, z) {
  const def = BDEF[type], slot = def.tab === 1 ? 'qDef' : 'qBldg';
  const q = team[slot];
  if (!q || q.type !== type || !q.ready) return false;
  if (!G.M.canPlace(x, z, def.rad, team.id, G.buildings)) return false;
  team[slot] = null;
  createBuilding(team.id, type, x, z, false);
  if (team.isPlayer) { G.placing = null; evaAlert(def[team.faction].name + ' deployed', '#56f088', null); }
  return true;
}

function sellBuilding(b) {
  if (!b || b.dead) return;
  const team = G.teams[b.team], def = BDEF[b.type];
  const refund = Math.round(def.cost * 0.5 * (0.4 + 0.6 * (b.hp / b.maxHp)));
  team.credits += refund;
  // Classic C&C touch: selling spawns 1-2 riflemen!
  const inf = team.faction === 'gdi' ? 'gdi_rifle' : 'nod_militant';
  spawnUnit(b.team, inf, b.x + rr(-1, 1), b.z + rr(-1, 1));
  fxPopup(b.x, b.y + 1.8, b.z, '+$' + refund, '#f0c450');
  destroyBuilding(b, true);
  if (team.isPlayer) evaAlert('Sold +' + refund + ' cr', '#f0c450', 'coin');
}

function destroyBuilding(b, sold = false) {
  if (b.dead) return;
  b.dead = true;
  G.M.markBuilding(b.x, b.z, b.rad, false);
  R.scene.remove(b.group);
  b.group.traverse(o => { if (o.geometry) o.geometry.dispose(); });
  recalcPower(G.teams[b.team]);
  if (!sold) {
    fxExplosion(b.x, b.y + 0.5, b.z, b.rad * 0.85);
    sfx('boomBig', b.x, b.z, 1.0);
    for (let i = 0; i < 12; i++) addDebris(KIT.chunk, b.x + rr(-1, 1), b.y + 0.8, b.z + rr(-1, 1), rr(-4, 4), rr(4, 9), rr(-4, 4), rr(0.8, 1.5), b.faction === 'gdi' ? COL.gdiA : COL.nodA);
    if (b.team === 0) evaAlert(b.name + ' lost!', '#ff4848', 'alert');
  }
  const si = G.sel.indexOf(b.id); if (si >= 0) G.sel.splice(si, 1);
}

function promoteUnit(u) {
  if (!u || u.dead || !u.isUnit) return;
  u.kills++;
  const nv = u.kills >= 5 ? 3 : u.kills >= 3 ? 2 : u.kills >= 1 ? 1 : 0;
  if (nv > u.vet) {
    u.vet = nv;
    u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.35);
    fxTimed(u.x, u.y + 0.2, u.z, 0.5, 2.6, 2.8, 2.1, 0.4, 0.95, 0.65, 1, 1, 0.14);
    if (u.team === 0 && G.phase === 'play') {
      const lbl = nv === 3 ? '★★★ HEROIC!' : nv === 2 ? '★★ ELITE!' : '★ VETERAN!';
      fxPopup(u.x, u.y + 1.5, u.z, lbl, '#ffd84a');
      sfx('promote', u.x, u.z, 0.75);
    }
  }
}

function damageEntity(target, rawDmg, wpn, attackerTeam, attackerId = 0) {
  if (!target || target.dead) return;
  const dmg = rawDmg * dmgMult(wpn, target.armor);
  target.hp -= dmg;
  if (target.isUnit) target.flash = 1;
  if (target.team === 0 && (!G._lastAtkAlert || G.t - G._lastAtkAlert > 14)) {
    G._lastAtkAlert = G.t;
    evaAlert(target.isBldg ? 'Base under attack!' : 'Units under attack!', '#ff6248', 'alert', target.isBldg ? 'Base under attack.' : 'Our units are under attack.');
  }
  if (target.hp <= 0) {
    if (attackerTeam !== undefined && G.teams[attackerTeam]) G.teams[attackerTeam].stats.kills++;
    if (attackerId) {
      const att = findEntityById(attackerId);
      if (att && att.isUnit) promoteUnit(att);
    }
    if (target.isBldg) destroyBuilding(target, false);
    else killUnit(target);
  }
}

function killUnit(u) {
  if (u.dead) return;
  u.dead = true;
  const big = u.def.armor === 'heavy';
  fxExplosion(u.x, u.y + 0.25, u.z, big ? 0.95 : (u.def.armor === 'inf' ? 0.35 : 0.65));
  sfx(big ? 'boom' : (u.def.armor === 'inf' ? 'infDie' : 'boomSmall'), u.x, u.z, big ? 0.85 : 0.55);
  if (u.def.armor !== 'inf') {
    const tint = u.faction === 'gdi' ? COL.gdiA : COL.nodA;
    for (let i = 0; i < (big ? 7 : 4); i++) addDebris(KIT.chunk, u.x, u.y + 0.4, u.z, rr(-3.5, 3.5), rr(3.5, 8), rr(-3.5, 3.5), big ? 1.0 : 0.7, tint);
  }
  const si = G.sel.indexOf(u.id); if (si >= 0) G.sel.splice(si, 1);
}

function fireWeapon(src, target, wpn, dmg, sx, sy, sz) {
  const tx = target.x, ty = target.y + (target.isBldg ? 0.8 : (target.def && target.def.air ? 0 : 0.4)), tz = target.z;
  const vet = src.isUnit ? (src.vet || 0) : 0;
  const vDmg = dmg * (1 + vet * 0.15);
  const attId = src.isUnit ? src.id : 0;
  const heroic = vet >= 3;
  if (wpn === 'bullet') {
    fxBeam(sx, sy, sz, tx + rr(-0.2, 0.2), ty + rr(-0.15, 0.15), tz + rr(-0.2, 0.2), heroic ? 0.06 : 0.04, heroic ? 0xff5a28 : 0xffd87a, 0.09, heroic);
    fxTimed(sx, sy, sz, 0.12, 0.35, 2.2, heroic ? 0.9 : 1.7, heroic ? 0.25 : 0.6, 0.9, 0.09);
    damageEntity(target, vDmg, wpn, src.team, attId);
    sfx('rifle', sx, sz, 0.35);
  } else if (wpn === 'laser') {
    fxBeam(sx, sy, sz, tx, ty, tz, heroic ? 0.11 : 0.085, 0xff2838, 0.22, true);
    lightFlash(tx, ty + 0.3, tz, 0xff2838, 120, 0.18, 10);
    damageEntity(target, vDmg, wpn, src.team, attId);
    sfx('laser', sx, sz, 0.55);
  } else if (wpn === 'obelisk') {
    // Iconic searing Obelisk of Light crimson laser!
    fxBeam(sx, sy, sz, tx, ty, tz, 0.22, 0xff1e2c, 0.46, true);
    lightFlash(sx, sy, sz, 0xff2030, 320, 0.4, 18);
    lightFlash(tx, ty + 0.4, tz, 0xff2030, 380, 0.45, 18);
    fxTimed(tx, ty + 0.2, tz, 0.4, 2.2, 2.8, 0.3, 0.3, 1.0, 0.32);
    damageEntity(target, vDmg, wpn, src.team, attId);
    sfx('obelisk', sx, sz, 0.95);
  } else if (wpn === 'sonic') {
    // Piercing cyan Sonic Emitter wave!
    fxBeam(sx, sy, sz, tx, ty, tz, 0.28, 0x48d8ff, 0.38, true);
    fxTimed(tx, ty + 0.2, tz, 0.5, 3.2, 0.4, 1.9, 2.8, 0.9, 0.36, 1, 1);
    lightFlash(tx, ty + 0.4, tz, 0x48d8ff, 340, 0.35, 18);
    // Splash along impact
    for (const u of G.units) if (!u.dead && u.team !== src.team && !u.def.air && dist2(u.x, u.z, tx, tz) < 5.5) damageEntity(u, vDmg * 0.8, wpn, src.team, attId);
    damageEntity(target, vDmg * 0.4, wpn, src.team, attId);
    sfx('sonic', sx, sz, 0.85);
  } else if (wpn === 'flame') {
    // Volumetric flame stream from Flame Tank!
    const dx = tx - sx, dz = tz - sz, d = Math.hypot(dx, dz) || 1;
    for (let k = 0; k < 5; k++) {
      const sp = rr(6, 10.5);
      fxPart(sx, sy, sz, (dx / d) * sp + rr(-1.1, 1.1), rr(0.3, 1.6), (dz / d) * sp + rr(-1.1, 1.1), rr(0.35, 0.65), rr(0.38, 0.72), 2.8, rr(0.8, 1.5), 0.15, { grav: -1.2, drag: 1.4 });
    }
    lightFlash(tx, ty + 0.5, tz, 0xff6a1c, 180, 0.25, 12);
    for (const u of G.units) if (!u.dead && u.team !== src.team && !u.def.air && dist2(u.x, u.z, tx, tz) < 4.5) damageEntity(u, vDmg * 0.65, wpn, src.team, attId);
    damageEntity(target, vDmg * 0.5, wpn, src.team, attId);
    sfx('flame', sx, sz, 0.5);
  } else {
    // Ballistic shell / rocket / mammoth twin volley (heroic Mammoth fires glowing railgun beam!)
    if (heroic && wpn === 'mammoth') {
      fxBeam(sx, sy, sz, tx, ty, tz, 0.14, 0x70e4ff, 0.24, true);
    }
    const isRocket = wpn === 'rocket';
    const isMam = wpn === 'mammoth';
    const spd = isRocket ? 13.5 : 18.5;
    G.projs.push({
      x: sx, y: sy, z: sz, tx, ty, tz, targetId: target.id, team: src.team, attackerId: attId, wpn, dmg: vDmg,
      spd, isRocket: isRocket || (isMam && target.def && target.def.air), splash: isMam ? 1.8 : (wpn === 'cannon' ? 0.9 : 0.6), heroic,
    });
    lightFlash(sx, sy + 0.2, sz, heroic ? 0xff6830 : 0xffb048, isMam ? 180 : 110, 0.14, 10);
    fxTimed(sx, sy, sz, 0.22, 0.68, 2.5, heroic ? 0.9 : 1.6, 0.4, 0.95, 0.12);
    sfx(isRocket ? 'rocket' : 'cannon', sx, sz, isMam ? 0.8 : 0.55);
  }
}

// Superweapon Strike: Ion Cannon (GDI) or Nuclear Missile (Nod)
function fireSuperweapon(team, x, z) {
  if (!team.superReady) return false;
  team.superReady = false; team.superCharge = 0;
  const y = G.M.heightAt(x, z);
  const isIon = team.faction === 'gdi';
  G.strikes.push({ team: team.id, isIon, x, y, z, t: 0, det: false });
  evaAlert(isIon ? 'ION CANNON ACTIVATED!' : 'NUCLEAR MISSILE LAUNCHED!', isIon ? '#68d8ff' : '#64ff74', 'super', isIon ? 'Ion Cannon activated.' : 'Nuclear missile launched.');
  return true;
}

function updateStrikes(dt) {
  for (let i = G.strikes.length - 1; i >= 0; i--) {
    const s = G.strikes[i]; s.t += dt;
    if (s.isIon) {
      // Converging orbital beams spiral inward over 2.2s, then massive orbital discharge!
      if (s.t < 2.2) {
        const u = s.t / 2.2, rad = lerp(6.8, 0.25, easeInOut(u));
        for (let k = 0; k < 6; k++) {
          const a = k * TAU / 6 + s.t * 2.4;
          const bx = s.x + Math.cos(a) * rad, bz = s.z + Math.sin(a) * rad;
          fxBeam(bx, s.y + 30, bz, bx, s.y + 0.1, bz, 0.12, 0x58d4ff, 0.06, true);
        }
        fxRing(s.x, s.y, s.z, rad * 2.2, 0.4, 1.8, 2.8, 0.85, 0.08, 1);
        lightFlash(s.x, s.y + 2, s.z, 0x58d4ff, 220 + 400 * u, 0.1, 22);
      } else if (!s.det) {
        s.det = true;
        fxBeam(s.x, s.y + 38, s.z, s.x, s.y, s.z, 2.35, 0x62dcff, 1.35, true);
        lightFlash(s.x, s.y + 4, s.z, 0x80e8ff, 2800, 1.5, 55);
        FX.shake = 2.1;
        triggerShockwave(s.x, s.y, s.z, 1.4, 1.15, 0.95);
        fxScar(s.x, s.z, 9.5, [0.4, 2.0, 2.9], 55);
        fxTimed(s.x, s.y + 0.2, s.z, 1.0, 16.0, 0.5, 2.0, 3.0, 1.0, 1.1, 1, 1, 0.16);
        sfx('ionBlast', s.x, s.z, 1.3);
        const R2 = 9.0 * 9.0;
        for (const u of G.units) if (!u.dead && dist2(u.x, u.z, s.x, s.z) < R2) damageEntity(u, 1100, 'sonic', s.team);
        for (const b of G.buildings) if (!b.dead && dist2(b.x, b.z, s.x, s.z) < R2) damageEntity(b, 1450, 'sonic', s.team);
      }
      if (s.t > 3.8) swapRemove(G.strikes, i);
    } else {
      // Nuclear Missile incoming descent -> blinding mushroom detonation!
      if (s.t < 2.1) {
        const u = s.t / 2.1, my = lerp(34, s.y + 0.4, u * u);
        fxBeam(s.x, my + 2.2, s.z, s.x, my, s.z, 0.22, 0x60ff70, 0.06, true);
        fxSmoke(s.x, my + 1.8, s.z, rr(-0.4, 0.4), 0.6, rr(-0.4, 0.4), 0.7, 0.4, 1.4, 0.2, 0.35, 0.2, 0.55);
        fxRing(s.x, s.y, s.z, lerp(11, 2.5, u), 0.4, 2.4, 0.6, 0.9, 0.08, 1);
      } else if (!s.det) {
        s.det = true;
        fxExplosion(s.x, s.y, s.z, 2.8, true);
        fxTimed(s.x, s.y + 0.2, s.z, 1.0, 18.0, 0.6, 2.8, 0.7, 1.0, 1.3, 1, 1, 0.18);
        // Rising nuclear mushroom stem & cap
        for (let k = 0; k < 18; k++) {
          fxSmoke(s.x + rr(-1.4, 1.4), s.y + 0.8 + k * 0.45, s.z + rr(-1.4, 1.4), rr(-0.5, 0.5), rr(2.2, 4.2), rr(-0.5, 0.5), rr(2.5, 4.0), 1.2, 4.2, 0.16, 0.28, 0.14, 0.75);
        }
        sfx('nukeBlast', s.x, s.z, 1.3);
        const R2 = 9.8 * 9.8;
        for (const u of G.units) if (!u.dead && dist2(u.x, u.z, s.x, s.z) < R2) damageEntity(u, 1200, 'flame', s.team);
        for (const b of G.buildings) if (!b.dead && dist2(b.x, b.z, s.x, s.z) < R2) damageEntity(b, 1550, 'flame', s.team);
      }
      if (s.t > 4.2) swapRemove(G.strikes, i);
    }
  }
}

function findEntityById(id) {
  if (!id) return null;
  for (const u of G.units) if (u.id === id && !u.dead) return u;
  for (const b of G.buildings) if (b.id === id && !b.dead) return b;
  return null;
}

function issueMove(units, tx, tz, attackMove = false) {
  const n = units.length; if (!n) return;
  const cols = Math.ceil(Math.sqrt(n));
  for (let i = 0; i < n; i++) {
    const u = units[i];
    const ox = ((i % cols) - (cols - 1) * 0.5) * (u.rad * 2.4);
    const oz = (Math.floor(i / cols) - Math.floor((n - 1) / cols) * 0.5) * (u.rad * 2.4);
    const gx = clamp(tx + ox, -MAP_H + 2, MAP_H - 2), gz = clamp(tz + oz, -MAP_H + 2, MAP_H - 2);
    u.order = attackMove ? 'attackMove' : 'move';
    u.targetId = null; u.moveX = gx; u.moveZ = gz;
    u.path = u.def.air ? [[gx, gz]] : G.M.findPath(u.x, u.z, gx, gz);
    if (u.def.harv) u.harvState = 'hold';
  }
}

function issueAttack(units, target) {
  for (const u of units) {
    if (u.def.harv) continue;
    if (target.def && target.def.air && !u.def.vsAir) continue;
    u.order = 'attack'; u.targetId = target.id;
    u.path = u.def.air ? [[target.x, target.z]] : G.M.findPath(u.x, u.z, target.x, target.z);
  }
}

function issueHarvest(units, tibNode) {
  for (const u of units) {
    if (!u.def.harv) continue;
    u.order = 'idle'; u.harvNode = tibNode; u.harvState = 'toNode';
    u.path = G.M.findPath(u.x, u.z, tibNode.x, tibNode.z);
  }
}

function updateProduction(team, dt) {
  const spd = team.lowPow ? 0.5 : 1.0;
  // Building & Defense slots
  for (const slot of ['qBldg', 'qDef']) {
    const q = team[slot]; if (!q || q.ready) continue;
    const stepProg = (dt * spd) / q.time;
    const needCost = q.cost * stepProg;
    if (team.credits >= needCost || q.paid >= q.cost - 1) {
      const pay = Math.min(q.cost - q.paid, needCost);
      team.credits = Math.max(0, team.credits - pay);
      q.paid += pay;
      q.prog = sat(q.prog + stepProg);
      if (q.prog >= 1) {
        q.ready = true;
        if (team.isPlayer) {
          evaAlert(BDEF[q.type][team.faction].name + ' ready — place in base', '#56f088', 'ready', 'Construction complete.');
        }
      }
    }
  }
  // Infantry & Vehicle queues
  for (const [qName, prodType] of [['qInf', 'barracks'], ['qVeh', 'factory']]) {
    const q = team[qName]; if (!q.length) continue;
    const item = q[0];
    const prod = G.buildings.find(b => !b.dead && b.team === team.id && b.type === prodType && b.unfold >= 0.95);
    if (!prod) continue;
    const stepProg = (dt * spd) / item.time;
    const needCost = item.cost * stepProg;
    if (team.credits >= needCost || item.paid >= item.cost - 1) {
      const pay = Math.min(item.cost - item.paid, needCost);
      team.credits = Math.max(0, team.credits - pay);
      item.paid += pay;
      item.prog = sat(item.prog + stepProg);
      if (item.prog >= 1) {
        q.shift();
        const sx = prod.x + (team.id === 0 ? 2.5 : -2.5) + rr(-0.6, 0.6);
        const sz = prod.z + (team.id === 0 ? -2.5 : 2.5) + rr(-0.6, 0.6);
        const u = spawnUnit(team.id, item.type, sx, sz);
        if (u && !u.def.harv) issueMove([u], prod.rallyX + rr(-1.4, 1.4), prod.rallyZ + rr(-1.4, 1.4), true);
        if (team.isPlayer) evaAlert(UDEF[item.type].name + ' ready', '#74e0ff', 'ready', 'Unit ready.');
      }
    }
  }
  // Superweapon charging
  const hasSuper = hasBuilding(team.id, 'super');
  if (hasSuper && !team.lowPow && !team.superReady) {
    team.superCharge += dt;
    if (team.superCharge >= team.superMax) {
      team.superCharge = team.superMax; team.superReady = true;
      if (team.isPlayer) evaAlert(team.faction === 'gdi' ? 'ION CANNON READY!' : 'NUCLEAR MISSILE READY!', '#68e8ff', 'super', team.faction === 'gdi' ? 'Ion Cannon ready.' : 'Nuclear missile ready.');
    }
  }
  team.creditsShown = damp(team.creditsShown, team.credits, 9, dt);
}

function updateBuildings(dt) {
  for (const b of G.buildings) {
    if (b.dead) continue;
    const team = G.teams[b.team];
    // Unfold construction animation
    if (b.unfold < 1) {
      b.unfold = Math.min(1, b.unfold + dt * 1.45);
      const sy = easeOut(b.unfold);
      b.group.scale.set(0.82 + 0.18 * sy, 0.08 + 0.92 * sy, 0.82 + 0.18 * sy);
      if (rnd() < dt * 12) fxPart(b.x + rr(-1.2, 1.2), b.y + 0.4, b.z + rr(-1.2, 1.2), rr(-1, 1), rr(1.5, 3.5), rr(-1, 1), 0.35, 0.12, 2.2, 1.6, 0.5);
      if (b.unfold >= 1) recalcPower(team);
      continue;
    }
    // Spin radar dish when powered
    if (b.dish && !b.lowPow) b.dish.rotation.y += dt * 1.1;
    // Active repair toggle
    if (b.repair) {
      if (b.hp >= b.maxHp) b.repair = false;
      else if (team.credits > 1) {
        const heal = 75 * dt, cost = heal * 0.25;
        team.credits = Math.max(0, team.credits - cost);
        b.hp = Math.min(b.maxHp, b.hp + heal);
        if (rnd() < dt * 8) fxPart(b.x + rr(-1, 1), b.y + 1.0, b.z + rr(-1, 1), rr(-0.8, 0.8), rr(1, 2.5), rr(-0.8, 0.8), 0.3, 0.12, 0.4, 2.0, 2.6);
      }
    }
    // War Factory auto-repairs nearby friendly vehicles!
    if (b.type === 'factory' && !b.lowPow) {
      for (const u of G.units) {
        if (!u.dead && u.team === b.team && u.def.armor !== 'inf' && u.hp < u.maxHp && dist2(u.x, u.z, b.x, b.z) < 28) {
          u.hp = Math.min(u.maxHp, u.hp + 28 * dt);
          if (rnd() < dt * 4) fxPart(u.x, u.y + 0.6, u.z, rr(-0.5, 0.5), 1.5, rr(-0.5, 0.5), 0.3, 0.11, 0.4, 2.2, 0.8);
        }
      }
    }
    // Low-health smoke
    if (b.hp < b.maxHp * 0.45 && rnd() < dt * 4) {
      fxSmoke(b.x + rr(-0.9, 0.9), b.y + 1.1, b.z + rr(-0.9, 0.9), rr(-0.3, 0.3), rr(1.2, 2.2), rr(-0.3, 0.3), 1.4, 0.4, 1.3, 0.12, 0.12, 0.12, 0.55);
    }
    // Defensive Turret / Obelisk AI
    if (b.wpn && (!b.needsPow || !b.lowPow)) {
      b.cd = Math.max(0, b.cd - dt);
      let best = null, bd = b.range * b.range;
      for (const u of G.units) {
        if (u.dead || u.team === b.team) continue;
        if (u.def.air && !b.air) continue;
        const d = dist2(b.x, b.z, u.x, u.z);
        if (d < bd) { bd = d; best = u; }
      }
      if (best) {
        const want = Math.atan2(best.x - b.x, best.z - b.z);
        b.turYaw = angDamp(b.turYaw, want, 8, dt);
        if (b.turret) b.turret.rotation.y = b.turYaw - b.group.rotation.y;
        // Obelisk dramatic charge-up glow before zapping!
        if (b.wpn === 'obelisk' && b.cd < 0.85 && b.cd > 0) {
          const p = 1 - b.cd / 0.85;
          fxTimed(b.x, b.y + 4.2, b.z, 0.25 + p * 0.6, 0.5 + p * 0.8, 2.8, 0.25, 0.3, 0.9, 0.08);
          if (b.charge === 0) { b.charge = 1; sfx('obeliskCharge', b.x, b.z, 0.65); }
        }
        if (b.cd <= 0) {
          b.cd = b.rate; b.charge = 0;
          const sy = b.wpn === 'obelisk' ? b.y + 4.2 : b.y + 1.55;
          fireWeapon(b, best, b.wpn, b.dmg, b.x, sy, b.z);
        }
      } else { b.charge = 0; }
    }
  }
}

function updateHarvester(u, dt) {
  const team = G.teams[u.team];
  const findRef = () => {
    let best = null, bd = 1e9;
    for (const b of G.buildings) if (!b.dead && b.team === u.team && b.type === 'refinery' && b.unfold >= 0.95) {
      const d = dist2(u.x, u.z, b.x, b.z); if (d < bd) { bd = d; best = b; }
    }
    return best;
  };
  const findTib = () => {
    let best = null, bd = 1e9;
    for (const n of G.M.tib) if (n.amount > 15) {
      const d = dist2(u.x, u.z, n.x, n.z) * (n.blue ? 0.72 : 1.0);
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  };

  if (u.harvState === 'seek' || (!u.harvState && u.order === 'idle')) {
    if (u.cargo >= u.def.cap * 0.85) {
      const ref = findRef();
      if (ref) { u.harvRef = ref; u.harvState = 'toRef'; u.path = G.M.findPath(u.x, u.z, ref.x + (u.team === 0 ? 2.1 : -2.1), ref.z + (u.team === 0 ? -2.1 : 2.1)); }
    } else {
      const node = findTib();
      if (node) { u.harvNode = node; u.harvState = 'toNode'; u.path = G.M.findPath(u.x, u.z, node.x, node.z); }
    }
  } else if (u.harvState === 'toNode') {
    if (!u.harvNode || u.harvNode.amount <= 5) { u.harvState = 'seek'; return; }
    if (dist2(u.x, u.z, u.harvNode.x, u.harvNode.z) < 4.2) { u.harvState = 'mining'; u.path.length = 0; }
    else if (!u.path.length) u.path = G.M.findPath(u.x, u.z, u.harvNode.x, u.harvNode.z);
  } else if (u.harvState === 'mining') {
    const n = u.harvNode;
    if (!n || n.amount <= 1 || u.cargo >= u.def.cap) { u.harvState = 'seek'; return; }
    u.yaw = angDamp(u.yaw, Math.atan2(n.x - u.x, n.z - u.z), 6, dt);
    const take = Math.min(n.amount, (n.blue ? 155 : 115) * dt, u.def.cap - u.cargo);
    n.amount -= take; u.cargo += take; u.cargoBlue = n.blue;
    if (rnd() < dt * 10) {
      fxBeam(u.x + Math.sin(u.yaw) * 0.8, u.y + 0.45, u.z + Math.cos(u.yaw) * 0.8, n.x, n.y + 0.35, n.z, 0.06, n.blue ? 0x38d0ff : 0x38ff6c, 0.14, false);
      fxPart(n.x, n.y + 0.3, n.z, rr(-1, 1), rr(1.2, 2.8), rr(-1, 1), 0.35, 0.12, n.blue ? 0.3 : 0.4, n.blue ? 1.8 : 2.6, n.blue ? 2.8 : 0.6);
    }
  } else if (u.harvState === 'toRef') {
    if (!u.harvRef || u.harvRef.dead) { u.harvState = 'seek'; return; }
    const rx = u.harvRef.x + (u.team === 0 ? 1.8 : -1.8), rz = u.harvRef.z + (u.team === 0 ? -1.8 : 1.8);
    if (dist2(u.x, u.z, u.harvRef.x, u.harvRef.z) < 13.5) { u.harvState = 'unload'; u.path.length = 0; }
    else if (!u.path.length) u.path = G.M.findPath(u.x, u.z, rx, rz);
  } else if (u.harvState === 'unload') {
    if (!u.harvRef || u.harvRef.dead || u.cargo <= 0.5) {
      if (u.unloadSum >= 40 && u.team === 0 && G.phase === 'play') {
        fxPopup(u.x, u.y + 1.5, u.z, '+$' + Math.round(u.unloadSum), u.cargoBlue ? '#48dcff' : '#56ff88');
        sfx('coin', u.x, u.z, 0.45);
      }
      u.unloadSum = 0; u.cargo = 0; u.harvState = 'seek'; return;
    }
    const dump = Math.min(u.cargo, 380 * dt);
    const val = dump * (u.cargoBlue ? 1.65 : 1.0);
    u.cargo -= dump; u.unloadSum = (u.unloadSum || 0) + val;
    team.credits += val; team.stats.harvested += val;
    if (rnd() < dt * 6) fxPart(u.x, u.y + 0.8, u.z, rr(-0.4, 0.4), rr(1.5, 2.8), rr(-0.4, 0.4), 0.4, 0.13, 0.5, 2.6, 0.8);
  }
}

function updateUnits(dt) {
  for (const u of G.units) {
    if (u.dead) continue;
    u.flash = Math.max(0, u.flash - dt * 5);
    u.cd = Math.max(0, u.cd - dt);

    // Elite & Heroic veteran units self-repair in the field!
    if (u.vet >= 2 && u.hp < u.maxHp) {
      u.hp = Math.min(u.maxHp, u.hp + (u.vet >= 3 ? 14 : 6) * dt);
      if (rnd() < dt * 3) fxPart(u.x + rr(-0.3, 0.3), u.y + 0.6, u.z + rr(-0.3, 0.3), 0, 1.4, 0, 0.35, 0.11, 2.6, 2.0, 0.4, { grav: -1 });
    }

    if (u.def.harv) updateHarvester(u, dt);

    // Acquire target if combat unit
    let target = u.targetId ? findEntityById(u.targetId) : null;
    if (target && target.team === u.team) { target = null; u.targetId = null; }
    if (!u.def.harv && !target && (u.order === 'idle' || u.order === 'attackMove' || u.order === 'attack')) {
      let best = null, bd = (u.def.range + 4.5) * (u.def.range + 4.5);
      for (const o of G.units) {
        if (o.dead || o.team === u.team) continue;
        if (o.def.air && !u.def.vsAir) continue;
        const d = dist2(u.x, u.z, o.x, o.z);
        if (d < bd) { bd = d; best = o; }
      }
      if (!best) {
        for (const b of G.buildings) {
          if (b.dead || b.team === u.team) continue;
          const d = dist2(u.x, u.z, b.x, b.z);
          if (d < bd) { bd = d; best = b; }
        }
      }
      if (best) target = best;
    }

    // Combat check
    let inRange = false;
    if (target && !u.def.harv) {
      const effR = u.def.range + (target.isBldg ? target.rad * 0.8 : target.rad * 0.5);
      const d2 = dist2(u.x, u.z, target.x, target.z);
      if (d2 <= effR * effR) {
        inRange = true;
        const want = Math.atan2(target.x - u.x, target.z - u.z);
        if (u.def.turret) u.turYaw = angDamp(u.turYaw, want, 9, dt);
        else u.yaw = u.turYaw = angDamp(u.yaw, want, 10, dt);
        if (u.cd <= 0) {
          const vetRate = 1 - (u.vet || 0) * 0.14;
          u.cd = u.def.rate * vetRate * rr(0.92, 1.08);
          fireWeapon(u, target, u.def.wpn, u.def.dmg, u.x + Math.sin(u.turYaw) * u.rad, u.y + (u.def.air ? -0.15 : 0.65), u.z + Math.cos(u.turYaw) * u.rad);
        }
      } else if (u.order === 'attack' && (!u.path.length || rnd() < dt * 1.2)) {
        u.path = u.def.air ? [[target.x, target.z]] : G.M.findPath(u.x, u.z, target.x, target.z);
      }
    }

    // Movement along waypoints (pause if firing & not explicitly moving)
    const shouldMove = u.path.length > 0 && !(inRange && u.order !== 'move');
    let mx = 0, mz = 0;
    if (shouldMove) {
      const wp = u.path[0];
      const dx = wp[0] - u.x, dz = wp[1] - u.z, d = Math.hypot(dx, dz);
      if (d < (u.path.length > 1 ? 0.95 : 0.55)) {
        u.path.shift();
        if (!u.path.length && (u.order === 'move' || u.order === 'attackMove')) u.order = 'idle';
      } else {
        mx = (dx / d) * u.def.spd; mz = (dz / d) * u.def.spd;
        u.yaw = angDamp(u.yaw, Math.atan2(dx, dz), 9, dt);
        if (!inRange) u.turYaw = angDamp(u.turYaw, u.yaw, 6, dt);
        u.ph += dt * u.def.spd * 2.8;
        // Tread dust puffs behind moving vehicles & jet thruster trails behind aircraft
        if (!u.def.air && u.def.armor !== 'inf' && rnd() < dt * 5.5) {
          const bx = u.x - Math.sin(u.yaw) * u.rad * 0.85, bz = u.z - Math.cos(u.yaw) * u.rad * 0.85;
          const dc = G.M ? G.M.zone.dustCol : [0.6, 0.5, 0.4];
          fxSmoke(bx + rr(-0.2, 0.2), u.y + 0.14, bz + rr(-0.2, 0.2), rr(-0.2, 0.2), rr(0.35, 0.75), rr(-0.2, 0.2), rr(0.45, 0.75), 0.24, 0.72, dc[0] * 0.55, dc[1] * 0.52, dc[2] * 0.48, 0.28);
        }
      }
    } else if (!inRange) {
      u.turYaw = angDamp(u.turYaw, u.yaw, 4, dt);
    }
    if (u.def.air && rnd() < dt * 9) {
      const isGdi = u.faction === 'gdi';
      fxPart(u.x - Math.sin(u.yaw) * 0.45 + rr(-0.25, 0.25), u.y - 0.15, u.z - Math.cos(u.yaw) * 0.45 + rr(-0.25, 0.25),
        rr(-0.3, 0.3), -1.8, rr(-0.3, 0.3), 0.24, 0.15, isGdi ? 0.5 : 2.6, isGdi ? 1.8 : 0.4, isGdi ? 2.8 : 0.4, { grav: 0 });
    }

    // Local separation steering + Mammoth/Flame Tank infantry crushing!
    let sx = 0, sz = 0;
    for (const o of G.units) {
      if (o === u || o.dead || o.def.air !== u.def.air) continue;
      const dx = u.x - o.x, dz = u.z - o.z, d2 = dx * dx + dz * dz;
      const minD = u.rad + o.rad + 0.16;
      if (d2 < minD * minD && d2 > 1e-5) {
        if (u.def.crush && o.team !== u.team && o.def.armor === 'inf' && d2 < (u.rad * 1.1) * (u.rad * 1.1)) {
          damageEntity(o, 999, 'cannon', u.team, u.id);
          continue;
        }
        const d = Math.sqrt(d2), push = (minD - d) * 3.8;
        sx += (dx / d) * push; sz += (dz / d) * push;
      }
    }

    const nx = clamp(u.x + (mx + sx) * dt, -MAP_H + 1.2, MAP_H - 1.2);
    const nz = clamp(u.z + (mz + sz) * dt, -MAP_H + 1.2, MAP_H - 1.2);
    if (u.def.air || !G.M.isBlocked(...G.M.toCell(nx, nz))) { u.x = nx; u.z = nz; }
    else if (!G.M.isBlocked(...G.M.toCell(nx, u.z))) u.x = nx;
    else if (!G.M.isBlocked(...G.M.toCell(u.x, nz))) u.z = nz;
    u.y = u.def.air ? (G.M.heightAt(u.x, u.z) + 3.2 + Math.sin(G.t * 3 + u.ph) * 0.18) : G.M.heightAt(u.x, u.z);
  }
  for (let i = G.units.length - 1; i >= 0; i--) if (G.units[i].dead) swapRemove(G.units, i);
}

function updateProjectiles(dt) {
  for (let i = G.projs.length - 1; i >= 0; i--) {
    const p = G.projs[i];
    if (p.isRocket && p.targetId) {
      const t = findEntityById(p.targetId);
      if (t) { p.tx = t.x; p.ty = t.y + (t.isBldg ? 0.8 : 0.4); p.tz = t.z; }
    }
    const dx = p.tx - p.x, dy = p.ty - p.y, dz = p.tz - p.z, d = Math.hypot(dx, dy, dz);
    const step = p.spd * dt;
    if (p.isRocket && rnd() < 0.75) fxSmoke(p.x, p.y, p.z, 0, 0.3, 0, 0.35, 0.16, 0.45, 0.5, 0.5, 0.52, 0.35);
    if (p.heroic && rnd() < 0.85) fxPart(p.x, p.y, p.z, 0, 0.2, 0, 0.18, 0.16, 2.8, 1.3, 0.3, { grav: 0 });
    if (d <= step + 0.18) {
      const t = findEntityById(p.targetId);
      if (t && dist2(t.x, t.z, p.tx, p.tz) < (p.splash + t.rad + 1.0) * (p.splash + t.rad + 1.0)) damageEntity(t, p.dmg, p.wpn, p.team, p.attackerId);
      if (p.splash > 0.8) {
        for (const u of G.units) if (!u.dead && u.team !== p.team && u !== t && !u.def.air && dist2(u.x, u.z, p.tx, p.tz) < p.splash * p.splash) damageEntity(u, p.dmg * 0.45, p.wpn, p.team, p.attackerId);
      }
      fxExplosion(p.tx, p.ty, p.tz, p.wpn === 'mammoth' ? 0.78 : 0.45);
      swapRemove(G.projs, i);
    } else {
      p.x += (dx / d) * step; p.y += (dy / d) * step; p.z += (dz / d) * step;
      p.yaw = Math.atan2(dx, dz); p.pitch = -Math.atan2(dy, Math.hypot(dx, dz));
    }
  }
}

// Neutral Capturable Tiberium Spikes (Passive +$18/sec income when captured!)
function updateSpikes(dt) {
  for (const sp of G.spikes) {
    if (sp.rotor) sp.rotor.rotation.y += dt * (sp.owner >= 0 ? 2.4 : 0.5);
    let n0 = 0, n1 = 0;
    for (const u of G.units) {
      if (u.dead || u.def.air || u.def.harv) continue;
      if (dist2(u.x, u.z, sp.x, sp.z) < 4.8 * 4.8) { if (u.team === 0) n0++; else n1++; }
    }
    const want = (n0 > 0 && n1 === 0) ? 0 : (n1 > 0 && n0 === 0) ? 1 : -1;
    if (want >= 0 && want !== sp.owner) {
      if (sp.capTeam !== want) { sp.capTeam = want; sp.cap = 0; }
      sp.cap = Math.min(1, sp.cap + dt / 2.6);
      if (sp.cap >= 1) {
        sp.owner = want; sp.cap = 0; sp.capTeam = -1; sp.payT = 0;
        const fac = G.teams[want].faction;
        const isG = fac === 'gdi';
        fxTimed(sp.x, sp.y + 0.3, sp.z, 0.8, 5.2, isG ? 2.4 : 2.6, isG ? 1.8 : 0.35, 0.35, 0.95, 0.65, 1, 1, 0.15);
        lightFlash(sp.x, sp.y + 2.5, sp.z, isG ? 0xf0b844 : 0xff3a44, 320, 0.5, 16);
        if (G.phase === 'play') {
          fxPopup(sp.x, sp.y + 3.2, sp.z, want === 0 ? 'SPIKE CAPTURED!' : 'SPIKE LOST!', want === 0 ? '#56ff88' : '#ff5448');
          evaAlert(want === 0 ? 'Tiberium Spike captured · +$18/s' : 'Enemy captured a Tiberium Spike!', want === 0 ? '#56ff88' : '#ff6248', want === 0 ? 'coin' : 'alert', want === 0 ? 'Tiberium Spike captured.' : null);
        }
      }
    } else if (sp.cap > 0) {
      sp.cap = Math.max(0, sp.cap - dt * 0.45);
    }
    if (sp.owner >= 0 && G.teams[sp.owner]) {
      const tm = G.teams[sp.owner];
      tm.credits += 18 * dt; tm.stats.harvested += 18 * dt;
      sp.payT += dt;
      if (sp.payT >= 5) {
        sp.payT -= 5;
        fxTimed(sp.x, sp.y + 3.2, sp.z, 0.3, 1.8, 0.35, 2.6, 0.8, 0.85, 0.55, 0, 0);
        if (sp.owner === 0 && G.phase === 'play') fxPopup(sp.x, sp.y + 3.3, sp.z, '+$90', '#56ff88');
      }
    }
  }
}

// =========================================================================
// Skirmish AI (Builds real base, harvests, captures spikes, defends & attacks!)
// =========================================================================
function updateEnemyAI(dt, teamId = 1) {
  const ai = G.teams[teamId]; if (!ai) return;
  const foe = teamId === 1 ? 0 : 1;
  const mul = G.phase === 'title' ? 1.25 : (G.diff === 'easy' ? 0.65 : (G.diff === 'hard' ? 1.38 : 1.0));
  if (G.diff === 'hard' || G.phase === 'title') ai.credits += 14 * dt;

  ai.aiT -= dt;
  if (ai.aiT <= 0) {
    ai.aiT = 1.6 / mul;
    const cy = G.buildings.find(b => !b.dead && b.team === teamId && b.type === 'cyard');
    if (cy) {
      const dirX = teamId === 1 ? -1 : 1, dirZ = teamId === 1 ? 1 : -1;
      // Place any ready AI building near its Construction Yard
      for (const slot of ['qBldg', 'qDef']) {
        const q = ai[slot];
        if (q && q.ready) {
          for (let tries = 0; tries < 24; tries++) {
            const ang = rr(0, TAU), dist = q.type.startsWith('turret') || q.type === 'obelisk' ? rr(7.5, 13.5) : rr(4.5, 10.5);
            const isDef = q.type.startsWith('turret') || q.type === 'obelisk';
            const px = cy.x + (isDef ? dirX * Math.abs(Math.cos(ang)) * dist : Math.cos(ang) * dist);
            const pz = cy.z + (isDef ? dirZ * Math.abs(Math.sin(ang)) * dist : Math.sin(ang) * dist);
            if (placeReadyBuilding(ai, q.type, px, pz)) break;
          }
        }
      }
      // Decide next structure
      if (!ai.qBldg) {
        if (ai.powUse >= ai.powGen - 4) queueBuilding(ai, 'power');
        else if (!countBuilding(teamId, 'refinery')) queueBuilding(ai, 'refinery');
        else if (!countBuilding(teamId, 'barracks')) queueBuilding(ai, 'barracks');
        else if (!countBuilding(teamId, 'factory')) queueBuilding(ai, 'factory');
        else if (countBuilding(teamId, 'refinery') < 2 && G.t > 55) queueBuilding(ai, 'refinery');
        else if (!countBuilding(teamId, 'tech') && G.t > 75) queueBuilding(ai, 'tech');
      }
      if (!ai.qDef && ai.credits > 700) {
        if (countBuilding(teamId, 'turret1') < 1 && canBuildStructure(ai, 'turret1')) queueBuilding(ai, 'turret1');
        else if (countBuilding(teamId, 'turret2') < 2 && canBuildStructure(ai, 'turret2') && G.t > 45) queueBuilding(ai, 'turret2');
        else if (countBuilding(teamId, 'obelisk') < 1 && canBuildStructure(ai, 'obelisk') && G.t > 105) queueBuilding(ai, 'obelisk');
        else if (countBuilding(teamId, 'super') < 1 && canBuildStructure(ai, 'super') && G.t > 165 && G.diff !== 'easy') queueBuilding(ai, 'super');
      }
    }
    // Train Harvesters + Mixed Army
    const f = ai.faction;
    const harvs = G.units.filter(u => !u.dead && u.team === teamId && u.def.harv).length;
    if (harvs < 2 && ai.qVeh.length === 0 && canTrainUnit(ai, f + '_harv') && ai.credits > 900) queueUnit(ai, f + '_harv');
    const army = G.units.filter(u => !u.dead && u.team === teamId && !u.def.harv);
    if (army.length < Math.round(14 * mul)) {
      if (ai.qInf.length < 2 && ai.credits > 350) {
        const pick = rnd() < 0.55 ? (f === 'gdi' ? 'gdi_rifle' : 'nod_militant') : (f === 'gdi' ? 'gdi_missile' : 'nod_rocket');
        queueUnit(ai, pick);
      }
      if (ai.qVeh.length < 2 && ai.credits > 650) {
        const pool = f === 'gdi' ? ['gdi_pitbull', 'gdi_predator', 'gdi_predator', 'gdi_mammoth', 'gdi_orca']
                                 : ['nod_bike', 'nod_scorpion', 'nod_scorpion', 'nod_flame', 'nod_venom'];
        const avail = pool.filter(t => canTrainUnit(ai, t));
        if (avail.length) queueUnit(ai, avail[Math.floor(rnd() * avail.length)]);
      }
    }
    // Fire AI Superweapon if ready!
    if (ai.superReady) {
      const pB = G.buildings.find(b => !b.dead && b.team === foe && (b.type === 'factory' || b.type === 'cyard' || b.type === 'refinery'));
      if (pB) fireSuperweapon(ai, pB.x, pB.z);
    }
  }

  // Launch coordinated attack waves
  ai.aiWaveT -= dt * mul;
  if (ai.aiWaveT <= 0) {
    ai.aiWaveN++;
    ai.aiWaveT = G.phase === 'title' ? rr(11, 17) : clamp(32 - ai.aiWaveN * 1.4, 18, 32);
    const idleArmy = G.units.filter(u => !u.dead && u.team === teamId && !u.def.harv && u.order === 'idle');
    const minWave = G.phase === 'title' ? 2 : Math.min(3 + ai.aiWaveN, 8);
    if (idleArmy.length >= minWave) {
      const unownedSpike = G.spikes.find(s => s.owner !== teamId);
      const targetB = G.buildings.find(b => !b.dead && b.team === foe);
      if (unownedSpike && ai.aiWaveN % 3 === 1) {
        issueMove(idleArmy, unownedSpike.x, unownedSpike.z, true);
      } else if (targetB) {
        const lane = ai.aiWaveN % 3;
        const tx = lane === 1 ? -14 : (lane === 2 ? 12 : targetB.x);
        const tz = lane === 1 ? -12 : (lane === 2 ? 14 : targetB.z);
        issueMove(idleArmy, lane === 0 ? targetB.x : tx, lane === 0 ? targetB.z : tz, true);
      }
    }
  }
}

// Regrow Tiberium crystals very slowly around Fissures
function updateTiberium(dt) {
  for (const n of G.M.tib) {
    if (n.amount < n.max && n.amount > 0) n.amount = Math.min(n.max, n.amount + (n.blue ? 2.4 : 3.2) * dt);
    else if (n.amount <= 0 && rnd() < dt * 0.03) n.amount = 25;
  }
}

// Render all Instanced Models (Tiberium, Units, Projectiles, Tactical Rings)
const _um = new THREE.Matrix4(), _uq = new THREE.Quaternion(), _ue = new THREE.Euler(), _uv = new THREE.Vector3(), _us = new THREE.Vector3(1, 1, 1);
function drawDynamicModels() {
  if (G.M && (G.phase === 'play' || G.phase === 'over' || G.phase === 'title')) {
    for (const n of G.M.tib) {
      if (n.amount < 8) continue;
      const sc = n.baseScale * (0.28 + 0.72 * Math.sqrt(n.amount / n.max));
      _uq.setFromEuler(_ue.set(n.tilt, n.rot, n.tilt * 0.5));
      _um.compose(_uv.set(n.x, n.y, n.z), _uq, _us.set(sc, sc, sc));
      (n.blue ? KIT.tibB : KIT.tibG).put(_um, 0, null);
    }
    // Tiberium Spike capture/ownership beacon rings
    for (const sp of G.spikes) {
      const ownFac = sp.owner >= 0 && G.teams[sp.owner] ? G.teams[sp.owner].faction : null;
      const rc = ownFac === 'gdi' ? [2.4, 1.8, 0.4] : ownFac === 'nod' ? [2.6, 0.35, 0.4] : [0.55, 2.3, 1.1];
      fxRing(sp.x, sp.y, sp.z, 4.4, rc[0], rc[1], rc[2], ownFac ? 0.55 : 0.42, 0.05, ownFac ? 0 : 1);
      if (sp.cap > 0.02) {
        const capFac = G.teams[sp.capTeam] ? G.teams[sp.capTeam].faction : 'gdi';
        fxRing(sp.x, sp.y + 0.05, sp.z, lerp(4.4, 1.8, sp.cap), capFac === 'gdi' ? 2.5 : 2.8, capFac === 'gdi' ? 2.0 : 0.3, 0.4, 0.9, 0.12, 0);
      }
    }
  }
  for (const u of G.units) {
    if (u.dead) continue;
    const d = u.def;
    if (d.squad) {
      const batch = KIT[u.type];
      for (let k = 0; k < d.squad; k++) {
        const a = k * TAU / d.squad + u.yaw;
        const ox = Math.cos(a) * 0.34, oz = Math.sin(a) * 0.34;
        const bob = Math.abs(Math.sin(u.ph + k * 1.7)) * 0.06;
        _uq.setFromEuler(_ue.set(0, u.yaw, 0));
        _um.compose(_uv.set(u.x + ox, u.y + bob, u.z + oz), _uq, _us.set(1, 1, 1));
        batch.put(_um, u.flash, null);
      }
    } else if (d.turret) {
      const hBatch = KIT[u.type === 'gdi_predator' ? 'gdi_pred_hull' : u.type === 'gdi_mammoth' ? 'gdi_mam_hull' : u.type === 'gdi_pitbull' ? 'gdi_pitbull_hull' : u.type === 'nod_scorpion' ? 'nod_scorp_hull' : 'nod_flame_hull'];
      const tBatch = KIT[u.type === 'gdi_predator' ? 'gdi_pred_tur' : u.type === 'gdi_mammoth' ? 'gdi_mam_tur' : u.type === 'gdi_pitbull' ? 'gdi_pitbull_tur' : u.type === 'nod_scorpion' ? 'nod_scorp_tur' : 'nod_flame_tur'];
      const ty = u.type === 'gdi_mammoth' ? 0.68 : (u.type === 'nod_flame' ? 0.58 : (u.type === 'gdi_pitbull' ? 0.54 : 0.48));
      _uq.setFromEuler(_ue.set(0, u.yaw, 0));
      _um.compose(_uv.set(u.x, u.y, u.z), _uq, _us.set(1, 1, 1));
      hBatch.put(_um, u.flash, null);
      _uq.setFromEuler(_ue.set(0, u.turYaw, 0));
      _um.compose(_uv.set(u.x, u.y + ty, u.z), _uq, _us.set(1, 1, 1));
      tBatch.put(_um, u.flash, null);
    } else {
      const batch = KIT[u.type];
      _uq.setFromEuler(_ue.set(d.air ? 0.12 : 0, u.yaw, 0));
      _um.compose(_uv.set(u.x, u.y, u.z), _uq, _us.set(1, 1, 1));
      batch.put(_um, u.flash, null);
    }
    // Ground selection ring for selected units
    if (G.sel.includes(u.id)) {
      const fr = u.team === 0;
      fxRing(u.x, G.M.heightAt(u.x, u.z), u.z, u.rad * 2.7, fr ? 0.35 : 2.6, fr ? 2.4 : 0.35, fr ? 0.9 : 0.3, 0.95, 0.10, 0);
    }
  }
  for (const b of G.buildings) {
    if (b.dead) continue;
    if (G.sel.includes(b.id)) {
      const fr = b.team === 0;
      fxRing(b.x, b.y, b.z, b.rad * 2.35, fr ? 0.4 : 2.6, fr ? 2.3 : 0.35, fr ? 1.0 : 0.3, 0.9, 0.08, 0);
      if (fr && (b.type === 'barracks' || b.type === 'factory')) {
        fxRing(b.rallyX, G.M.heightAt(b.rallyX, b.rallyZ), b.rallyZ, 1.3, 0.4, 1.8, 2.6, 0.75, 0.12, 1);
      }
      // Show glowing firing range ring when selecting defensive turrets / Obelisk / Sonic Emitter
      if (b.range > 0) {
        fxRing(b.x, b.y, b.z, b.range * 2, fr ? 2.4 : 2.8, fr ? 1.6 : 0.3, 0.35, 0.32, 0.025, 1);
      }
    }
    // Build radius preview while placing a structure
    if (G.placing && b.team === 0) {
      const br = b.type === 'cyard' ? 14.5 : (b.type === 'refinery' || b.type === 'tech' ? 9.0 : 6.5);
      fxRing(b.x, b.y, b.z, br * 2, 0.3, 1.6, 0.7, 0.25, 0.02, 1);
    }
  }
  for (const p of G.projs) {
    _uq.setFromEuler(_ue.set(p.pitch || 0, p.yaw || 0, 0));
    _um.compose(_uv.set(p.x, p.y, p.z), _uq, _us.set(1, 1, 1));
    (p.isRocket ? KIT.rocket : KIT.shell).put(_um, 0, null);
  }
}

// =========================================================================
// Skirmish Lifecycle, Epic Clash Preset & Diorama Crumble / Rise Transitions
// =========================================================================
function clearMatchEntities() {
  for (const b of G.buildings) {
    if (!b.dead) { R.scene.remove(b.group); b.group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  }
  for (const sp of G.spikes) {
    R.scene.remove(sp.group); sp.group.traverse(o => { if (o.geometry) o.geometry.dispose(); });
  }
  G.buildings.length = 0; G.units.length = 0; G.projs.length = 0; G.strikes.length = 0; G.spikes.length = 0;
  G.sel.length = 0; G.placing = null; G.mode = null; G.groups = {}; G.alerts.length = 0;
  clearFX();
}

function setupSkirmish(zoneIdx, playerFaction, diff, preset = 'classic', phase = 'play') {
  clearMatchEntities();
  if (G.M) disposeMap(G.M);
  G.zoneIdx = zoneIdx; G.playerFaction = playerFaction || G.playerFaction;
  G.enemyFaction = G.playerFaction === 'gdi' ? 'nod' : 'gdi';
  if (diff) G.diff = diff;
  G.preset = preset || 'classic';
  G.seed++;
  const M = G.M = buildMap(G.seed, G.zoneIdx);
  R.scene.add(M.group);
  applyZoneLook(M.zone);

  G.teams = [makeTeam(0, G.playerFaction, phase !== 'title'), makeTeam(1, G.enemyFaction, false)];
  G.t = 0; G.winner = null; G.phase = phase; G.phaseT = 0; G._lastAtkAlert = -20;

  // Two symmetrical contestable neutral Tiberium Spikes on the flanks!
  createSpike(-6.5, -13.0);
  createSpike(6.5, 13.0);

  const pb = M.pBase, eb = M.eBase;
  const isEpic = preset === 'epic' || preset === 'demo';
  const buildSide = (tid, base, fac, sx, sz) => {
    createBuilding(tid, 'cyard', base.x, base.z, true);
    createBuilding(tid, 'power', base.x - sx * 4.2, base.z + sz * 2.4, true);
    createBuilding(tid, 'refinery', base.x - sx * 1.2, base.z - sz * 5.2, true);
    const inf = fac === 'gdi' ? 'gdi_rifle' : 'nod_militant';
    const mis = fac === 'gdi' ? 'gdi_missile' : 'nod_rocket';
    const med = fac === 'gdi' ? 'gdi_predator' : 'nod_scorpion';
    const hvy = fac === 'gdi' ? 'gdi_mammoth' : 'nod_flame';
    const air = fac === 'gdi' ? 'gdi_orca' : 'nod_venom';
    if (!isEpic) {
      spawnUnit(tid, inf, base.x + sx * 4.5, base.z - sz * 3.5);
      if (tid === 0) spawnUnit(tid, inf, base.x + sx * 5.8, base.z - sz * 4.8);
      spawnUnit(tid, med, base.x + sx * 4.2, base.z - sz * 5.6);
      return [];
    }
    // EPIC CLASH / LIVE DEMO: Full tech base + Superweapon + Heavy Strike Force!
    G.teams[tid].credits = 4500;
    G.teams[tid].creditsShown = 4500;
    createBuilding(tid, 'power', base.x - sx * 4.2, base.z - sz * 2.2, true);
    createBuilding(tid, 'power', base.x + sx * 0.4, base.z + sz * 4.2, true);
    createBuilding(tid, 'barracks', base.x + sx * 4.4, base.z + sz * 2.0, true);
    createBuilding(tid, 'factory', base.x + sx * 3.8, base.z - sz * 4.4, true);
    createBuilding(tid, 'tech', base.x - sx * 4.6, base.z - sz * 6.0, true);
    createBuilding(tid, 'turret1', base.x + sx * 8.2, base.z - sz * 2.4, true);
    createBuilding(tid, 'obelisk', base.x + sx * 7.8, base.z - sz * 7.8, true);
    createBuilding(tid, 'super', base.x - sx * 5.2, base.z + sz * 6.4, true);
    G.teams[tid].superCharge = G.teams[tid].superMax * (preset === 'demo' ? 0.72 : 0.62);

    const force = [
      spawnUnit(tid, inf, base.x + sx * 8.6, base.z - sz * 5.5),
      spawnUnit(tid, inf, base.x + sx * 9.8, base.z - sz * 6.6),
      spawnUnit(tid, mis, base.x + sx * 8.2, base.z - sz * 8.8),
      spawnUnit(tid, med, base.x + sx * 10.6, base.z - sz * 8.4),
      spawnUnit(tid, med, base.x + sx * 9.4, base.z - sz * 10.2),
      spawnUnit(tid, hvy, base.x + sx * 11.4, base.z - sz * 9.8),
      spawnUnit(tid, air, base.x + sx * 8.8, base.z - sz * 9.2),
    ].filter(Boolean);
    return force;
  };

  const pForce = buildSide(0, pb, G.playerFaction, 1, 1);
  const eForce = buildSide(1, eb, G.enemyFaction, -1, -1);

  if (preset === 'demo' || phase === 'title') {
    // Immediate explosive mid-map clash on the central bridge for the Live Title Diorama!
    issueMove(pForce, -1.5, 1.5, true);
    issueMove(eForce, 1.5, -1.5, true);
    CAM.x = CAM.tx = 0; CAM.z = CAM.tz = 0; CAM.zoom = CAM.tzoom = 1.02;
    G.teams[0].aiWaveT = 10; G.teams[1].aiWaveT = 10;
  } else if (preset === 'epic') {
    // Forward patrol clash while player commands full Epic strike force!
    issueMove(eForce.slice(0, 4), 2.5, -2.5, true);
    CAM.x = CAM.tx = pb.x + 6.5; CAM.z = CAM.tz = pb.z - 6.5; CAM.zoom = CAM.tzoom = 0.96;
    evaAlert(M.zone.name + ' · EPIC CLASH ONLINE', '#ffd84a', 'eva', 'Battle control online.');
  } else {
    CAM.x = CAM.tx = pb.x + 3.5; CAM.z = CAM.tz = pb.z - 3.5; CAM.zoom = CAM.tzoom = 1.05;
    evaAlert(M.zone.name + ' · Battle Control Online', '#56f088', 'eva', 'Battle control online.');
  }
}

function startSectorTransition(nextZoneIdx, nextPhase = 'play', nextPreset = null) {
  G.nextZoneIdx = nextZoneIdx;
  G.nextPhase = nextPhase;
  G.nextPreset = nextPreset || (nextPhase === 'title' ? 'demo' : G.preset);
  G.phase = 'crumble'; G.phaseT = 0;
  for (const b of G.buildings) {
    if (b.dead) continue;
    let best = null, bd = 1e9;
    for (const p of G.M.pieces) if (p.kind === 'chunk') { const d = dist2(p.cx, p.cz, b.x, b.z); if (d < bd) { bd = d; best = p; } }
    if (best) best.mesh.attach(b.group);
  }
  for (const sp of G.spikes) {
    let best = null, bd = 1e9;
    for (const p of G.M.pieces) if (p.kind === 'chunk') { const d = dist2(p.cx, p.cz, sp.x, sp.z); if (d < bd) { bd = d; best = p; } }
    if (best) best.mesh.attach(sp.group);
  }
  for (const p of G.M.pieces) p.delay = 0.15 + rnd() * 0.7 + sat((30 - (p.cx + p.cz)) / 60) * 0.9;
  G.units.length = 0; G.projs.length = 0; G.strikes.length = 0; G.sel.length = 0;
  sfx('crumble', 0, 0, 1.1); FX.shake = 1.4;
}

function updatePhase(dt) {
  G.phaseT += dt;
  if (G.phase === 'play') {
    const pAlive = G.buildings.some(b => !b.dead && b.team === 0);
    const eAlive = G.buildings.some(b => !b.dead && b.team === 1);
    if (!eAlive) { G.phase = 'over'; G.winner = 0; evaAlert('VICTORY · Enemy Forces Eliminated', '#56f088', 'victory', 'Victory.'); }
    else if (!pAlive) { G.phase = 'over'; G.winner = 1; evaAlert('DEFEAT · Base Destroyed', '#ff4848', 'alert', 'Defeat.'); }
  } else if (G.phase === 'title') {
    // Restart title battle seamlessly if one side ever wipes the other out
    const pAlive = G.buildings.some(b => !b.dead && b.team === 0);
    const eAlive = G.buildings.some(b => !b.dead && b.team === 1);
    if (!pAlive || !eAlive) startSectorTransition((G.zoneIdx + 1) % ZONES.length, 'title', 'demo');
  } else if (G.phase === 'crumble') {
    CAM.tx = 0; CAM.tz = 0; CAM.tzoom = 0.68;
    for (const p of G.M.pieces) {
      const u = G.phaseT - p.delay;
      if (u < 0) continue;
      p.mesh.position.set(p.cx, -10 * u * u - u * 1.4, p.cz);
      p.mesh.rotation.set(p.spin.x * u * 0.5, p.spin.y * u * 0.25, p.spin.z * u * 0.5);
    }
    if (G.phaseT > 2.6) {
      setupSkirmish(G.nextZoneIdx, G.playerFaction, G.diff, G.nextPreset, G.nextPhase);
      G.phase = 'rise'; G.phaseT = 0;
      for (const p of G.M.pieces) { p.delay = sat((p.cx + p.cz + 30) / 60) * 0.9 + rnd() * 0.25; p.mesh.visible = false; }
      for (const b of G.buildings) b.group.visible = false;
      for (const sp of G.spikes) sp.group.visible = false;
      sfx('rise', 0, 0, 1.0);
    }
  } else if (G.phase === 'rise') {
    let done = true;
    for (const p of G.M.pieces) {
      const u = (G.phaseT - p.delay) / 0.85;
      if (u < 0) { done = false; continue; }
      p.mesh.visible = true;
      if (u >= 1) { p.mesh.position.set(p.cx, 0, p.cz); p.mesh.rotation.set(0, 0, 0); }
      else {
        done = false; const k = 1 - easeOut(u);
        p.mesh.position.set(p.cx, -26 * k, p.cz);
        p.mesh.rotation.set(p.spin.x * k * 0.6, p.spin.y * k * 0.4, p.spin.z * k * 0.6);
      }
    }
    if (done || G.phaseT > 2.2) {
      for (const b of G.buildings) b.group.visible = true;
      for (const sp of G.spikes) sp.group.visible = true;
      G.phase = G.nextPhase || 'play'; G.phaseT = 0;
      if (G.phase === 'title') {
        CAM.tx = 0; CAM.tz = 0; CAM.tzoom = 1.02;
      } else {
        const off = G.preset === 'epic' ? 6.5 : 3.5;
        CAM.tx = G.M.pBase.x + off; CAM.tz = G.M.pBase.z - off; CAM.tzoom = G.preset === 'epic' ? 0.96 : 1.05;
      }
    }
  }
}
