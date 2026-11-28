// =========================================================================
// 3 Classic C&C 3 Story Mini-Campaign Missions (100% Bilingual EN + AR)
// =========================================================================
const CAMP = (() => {
  const STORAGE_KEY = 'tw_camp_done_v1';
  let doneMap = {};
  try { doneMap = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {}; } catch (e) {}

  const MISSIONS = [
    {
      id: 'm1_bridge',
      num: 1,
      zoneIdx: 1, // Small Town USA
      playerFaction: 'gdi',
      enemyFaction: 'nod',
      diff: 'normal',
      titleEn: 'MISSION 1: DEFEND THE BRIDGE',
      titleAr: 'المهمة 1: الدفاع عن الجسر',
      briefEn: 'Nod forces are crossing the river in Small Town USA. Hold the central bridgehead against 3 escalating assault waves until GDI Mammoth reinforcements arrive!',
      briefAr: 'قوات نود تعبر النهر نحو البلدة الصغيرة. دافع عن الجسر المركزي أمام 3 موجات هجومية متصاعدة حتى تصل تعزيزات دبابات الماموث!',
      objEn: () => api.wave >= 3
        ? ('Wave 3/3 · Crush remaining Nod forces (' + countFoes() + ' left)')
        : ('Hold the Bridge · Wave ' + api.wave + '/3 (' + Math.max(0, Math.ceil(api.nextWaveT)) + 's)'),
      objAr: () => api.wave >= 3
        ? ('الموجة 3/3 · اقضِ على فلول نود (' + countFoes() + ' متبقٍ)')
        : ('دافع عن الجسر · الموجة ' + api.wave + '/3 (' + Math.max(0, Math.ceil(api.nextWaveT)) + 'ث)'),
    },
    {
      id: 'm2_nodlab',
      num: 2,
      zoneIdx: 2, // Redzone Rampage
      playerFaction: 'gdi',
      enemyFaction: 'nod',
      diff: 'normal',
      titleEn: 'MISSION 2: DESTROY THE NOD LAB',
      titleAr: 'المهمة 2: تدمير مختبر نود',
      briefEn: 'Intelligence located a secret Nod Tiberium Operations Lab deep in the Red Zone. Deploy your GDI Commando & armor to breach their Obelisk defenses and destroy the Lab!',
      briefAr: 'رصدت الاستخبارات مختبر عمليات تايبيريوم سري لنود في المنطقة الحمراء. استخدم الكوماندو والمدرعات لاختراق دفاعات المسلة وتدمير المختبر!',
      objEn: () => 'Destroy the Nod Operations Lab (marked TARGET)',
      objAr: () => 'دمّر مركز عمليات نود (المحدد بـ الهدف)',
    },
    {
      id: 'm3_scrin',
      num: 3,
      zoneIdx: 4, // Barstow Badlands
      playerFaction: 'gdi',
      enemyFaction: 'scrin',
      diff: 'hard',
      titleEn: 'MISSION 3: FIRST CONTACT',
      titleAr: 'المهمة 3: الاتصال الأول — غزو السكرين',
      briefEn: 'An alien Scrin invasion fleet has established a Threshold Rift Generator in Barstow Badlands. Command your GDI MARV & Ion Cannon to destroy the Rift Generator before annihilation!',
      briefAr: 'أنشأ أسطول غزو السكرين مولد صدع فضائي في براري بارستو. قُد عملاق مارف ومدفع الأيون لتدمير مولد الصدع قبل فوات الأوان!',
      objEn: () => 'Destroy the Scrin Rift Generator (marked TARGET)',
      objAr: () => 'دمّر مولد الصدع الفضائي للسكرين (المحدد بـ الهدف)',
    },
  ];

  const api = {
    active: false,
    missionIdx: 0,
    wave: 0,
    nextWaveT: 15,
    reinforced: false,
    targetBldgId: null,
    MISSIONS,
    start,
    stop,
    tick,
    openModal,
    closeModal,
    isDone: id => !!doneMap[id],
    getObjectiveText,
    getTitleText,
  };

  let modal = null;

  function saveDone(id) {
    doneMap[id] = true;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(doneMap)); } catch (e) {}
  }

  function countFoes() {
    let n = 0;
    for (const u of G.units) if (!u.dead && isEnemy(u.team, G.myTeam)) n++;
    for (const b of G.buildings) if (!b.dead && isEnemy(b.team, G.myTeam)) n++;
    return n;
  }

  function stop() {
    api.active = false;
    api.targetBldgId = null;
  }

  function getTitleText() {
    const m = MISSIONS[api.missionIdx] || MISSIONS[0];
    return (typeof isAr === 'function' && isAr()) ? m.titleAr : m.titleEn;
  }

  function getObjectiveText() {
    const m = MISSIONS[api.missionIdx] || MISSIONS[0];
    return (typeof isAr === 'function' && isAr()) ? m.objAr() : m.objEn();
  }

  function start(idx = 0) {
    if (typeof TUT !== 'undefined' && TUT.active) TUT.stop();
    if (typeof NET !== 'undefined' && NET.active) NET.disconnect();
    closeModal();
    api.missionIdx = clamp(idx, 0, MISSIONS.length - 1);
    const m = MISSIONS[api.missionIdx];
    api.active = true;
    api.wave = 0;
    api.nextWaveT = 14;
    api.reinforced = false;
    api.targetBldgId = null;
    G.matchMode = '1v1';
    G.fogEnabled = true;

    const preset = m.num === 3 ? 'epic' : 'classic';
    setupSkirmish(m.zoneIdx, m.playerFaction, m.diff, preset, 'play', {
      matchMode: '1v1', enemyFaction: m.enemyFaction, myTeam: 0,
    });

    const pBase = G.M.pBase, eBase = G.M.eBase;
    if (m.num === 1) {
      // Mission 1: Defend the Bridge
      G.teams[0].credits = 3600; G.teams[0].creditsShown = 3600;
      createBuilding(0, 'turret1', pBase.x + pBase.sx * 6.5, pBase.z - pBase.sz * 3.5, true);
      spawnUnit(0, 'gdi_rifle', pBase.x + pBase.sx * 7.2, pBase.z - pBase.sz * 5.0);
      spawnUnit(0, 'gdi_missile', pBase.x + pBase.sx * 5.8, pBase.z - pBase.sz * 6.2);
      spawnUnit(0, 'gdi_pitbull', pBase.x + pBase.sx * 7.8, pBase.z - pBase.sz * 7.2);
      spawnUnit(0, 'gdi_predator', pBase.x + pBase.sx * 6.4, pBase.z - pBase.sz * 8.2);
      CAM.x = CAM.tx = pBase.x + pBase.sx * 5.0; CAM.z = CAM.tz = pBase.z - pBase.sz * 5.0;
    } else if (m.num === 2) {
      // Mission 2: Destroy the Nod Lab
      G.teams[0].credits = 4500; G.teams[0].creditsShown = 4500;
      createBuilding(0, 'power', pBase.x - pBase.sx * 4.5, pBase.z - pBase.sz * 2.5, true);
      createBuilding(0, 'barracks', pBase.x + pBase.sx * 4.0, pBase.z + pBase.sz * 2.0, true);
      createBuilding(0, 'factory', pBase.x + pBase.sx * 3.8, pBase.z - pBase.sz * 4.2, true);
      createBuilding(0, 'tech', pBase.x - pBase.sx * 4.4, pBase.z - pBase.sz * 5.8, true);
      spawnUnit(0, 'gdi_commando', pBase.x + pBase.sx * 7.5, pBase.z - pBase.sz * 5.0);
      spawnUnit(0, 'gdi_zone', pBase.x + pBase.sx * 8.5, pBase.z - pBase.sz * 6.0);
      spawnUnit(0, 'gdi_predator', pBase.x + pBase.sx * 9.0, pBase.z - pBase.sz * 7.2);
      spawnUnit(0, 'gdi_predator', pBase.x + pBase.sx * 7.8, pBase.z - pBase.sz * 8.4);

      const lab = createBuilding(1, 'tech', eBase.x - eBase.sx * 3.5, eBase.z - eBase.sz * 4.5, true);
      lab.maxHp = 1800; lab.hp = 1800; lab.isMissionTarget = true;
      api.targetBldgId = lab.id;
      createBuilding(1, 'obelisk', eBase.x + eBase.sx * 6.5, eBase.z - eBase.sz * 5.5, true);
      createBuilding(1, 'turret2', eBase.x + eBase.sx * 5.0, eBase.z - pBase.sz * 2.0, true);
      spawnUnit(1, 'nod_scorpion', eBase.x + eBase.sx * 5.5, eBase.z - eBase.sz * 6.5);
      spawnUnit(1, 'nod_flame', eBase.x + eBase.sx * 4.2, eBase.z - eBase.sz * 4.0);
      spawnUnit(1, 'nod_blackhand', eBase.x + eBase.sx * 6.2, eBase.z - eBase.sz * 3.2);
    } else if (m.num === 3) {
      // Mission 3: First Contact (Scrin Invasion)
      G.teams[0].credits = 6000; G.teams[0].creditsShown = 6000;
      spawnUnit(0, 'gdi_marv', pBase.x + pBase.sx * 7.8, pBase.z - pBase.sz * 6.8);
      spawnUnit(0, 'gdi_mammoth', pBase.x + pBase.sx * 9.5, pBase.z - pBase.sz * 8.2);
      spawnUnit(0, 'gdi_commando', pBase.x + pBase.sx * 6.8, pBase.z - pBase.sz * 5.2);

      let rift = G.buildings.find(b => !b.dead && b.team === 1 && b.type === 'super');
      if (!rift) rift = createBuilding(1, 'super', eBase.x - eBase.sx * 4.8, eBase.z + eBase.sz * 6.0, true);
      rift.maxHp = 2600; rift.hp = 2600; rift.isMissionTarget = true;
      api.targetBldgId = rift.id;
      spawnUnit(1, 'scrin_hexapod', eBase.x + eBase.sx * 6.5, eBase.z - eBase.sz * 6.0);
      spawnUnit(1, 'scrin_mastermind', eBase.x + eBase.sx * 4.5, eBase.z - eBase.sz * 4.5);
    }

    evaAlert(getTitleText(), '#ffd84a', 'eva', 'Battle control online.');
    updateFog(1);
  }

  function spawnWave(waveNum) {
    const eBase = G.M.eBase, pBase = G.M.pBase;
    const tx = pBase.x + pBase.sx * 6.0, tz = pBase.z - pBase.sz * 6.0;
    const sq = [];
    if (waveNum === 1) {
      sq.push(spawnUnit(1, 'nod_militant', eBase.x + eBase.sx * 6, eBase.z - eBase.sz * 5));
      sq.push(spawnUnit(1, 'nod_militant', eBase.x + eBase.sx * 7, eBase.z - eBase.sz * 6));
      sq.push(spawnUnit(1, 'nod_bike', eBase.x + eBase.sx * 8, eBase.z - eBase.sz * 5));
      sq.push(spawnUnit(1, 'nod_bike', eBase.x + eBase.sx * 7, eBase.z - eBase.sz * 7));
      evaAlert('Nod Wave 1/3 incoming across the bridge!', '#ff7848', 'alert');
    } else if (waveNum === 2) {
      sq.push(spawnUnit(1, 'nod_scorpion', eBase.x + eBase.sx * 6, eBase.z - eBase.sz * 5));
      sq.push(spawnUnit(1, 'nod_scorpion', eBase.x + eBase.sx * 7.5, eBase.z - eBase.sz * 6));
      sq.push(spawnUnit(1, 'nod_flame', eBase.x + eBase.sx * 8, eBase.z - eBase.sz * 7));
      sq.push(spawnUnit(1, 'nod_rocket', eBase.x + eBase.sx * 6.5, eBase.z - eBase.sz * 7.5));
      evaAlert('Nod Wave 2/3 · Armor & Flame Tanks!', '#ff5448', 'alert');
    } else {
      sq.push(spawnUnit(1, 'nod_avatar', eBase.x + eBase.sx * 6.5, eBase.z - eBase.sz * 6.0));
      sq.push(spawnUnit(1, 'nod_stealth', eBase.x + eBase.sx * 8.0, eBase.z - eBase.sz * 5.5));
      sq.push(spawnUnit(1, 'nod_scorpion', eBase.x + eBase.sx * 7.2, eBase.z - eBase.sz * 7.2));
      sq.push(spawnUnit(1, 'nod_blackhand', eBase.x + eBase.sx * 6.0, eBase.z - eBase.sz * 7.5));
      evaAlert('Nod Final Wave 3/3 · Avatar Mech detected!', '#ff3844', 'alert');
    }
    issueMove(sq.filter(Boolean), tx, tz, true);
  }

  function tick(dt) {
    if (!api.active || G.phase !== 'play') return;
    const m = MISSIONS[api.missionIdx]; if (!m) return;

    if (m.num === 1) {
      if (api.wave < 3) {
        api.nextWaveT -= dt;
        if (api.nextWaveT <= 0) {
          api.wave++;
          spawnWave(api.wave);
          api.nextWaveT = api.wave < 3 ? 30 : 18;
        }
      } else if (!api.reinforced) {
        api.nextWaveT -= dt;
        if (api.nextWaveT <= 0) {
          api.reinforced = true;
          const pBase = G.M.pBase;
          const rx = pBase.x + pBase.sx * 4.5, rz = pBase.z - pBase.sz * 4.5;
          spawnUnit(0, 'gdi_mammoth', rx, rz);
          spawnUnit(0, 'gdi_mammoth', rx + pBase.sx * 2.0, rz - pBase.sz * 1.5);
          spawnUnit(0, 'gdi_zone', rx + pBase.sx * 1.2, rz + pBase.sz * 1.2);
          fxTimed(rx, G.M.heightAt(rx, rz) + 0.3, rz, 1.0, 5.5, 0.4, 2.2, 2.8, 0.9, 0.85, 1, 1);
          evaAlert('GDI Mammoth Reinforcements arrived!', '#56ff88', 'eva');
        }
      }
      if (api.wave >= 3 && api.reinforced && countFoes() === 0) {
        winMission(m);
      }
    } else if (m.num === 2 || m.num === 3) {
      const target = api.targetBldgId ? G.buildings.find(b => b.id === api.targetBldgId) : null;
      if (!target || target.dead) {
        winMission(m);
      }
    }
  }

  function winMission(m) {
    if (G.phase === 'over') return;
    saveDone(m.id);
    G.phase = 'over';
    G.winner = 0;
    if (G.M && G.M.fogMesh) G.M.fogMesh.visible = false;
    sfx('victory', CAM.x, CAM.z, 1.0);
    AU.speak('Mission accomplished. Sector secured.', 'over', 1);
  }

  function openModal() {
    closeModal();
    const ar = (typeof isAr === 'function') && isAr();
    const el = modal = document.createElement('div');
    el.id = 'campModal';
    el.dir = ar ? 'rtl' : 'ltr';
    el.style.cssText = 'position:fixed;inset:0;z-index:999;background:rgba(3,7,11,0.84);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);display:flex;align-items:center;justify-content:center;padding:18px;font:600 clamp(13px,1.05vw,15px)/1.5 ' + (ar ? "'Tahoma','Segoe UI','Noto Sans Arabic','Arial',sans-serif" : "'Segoe UI','Inter','Roboto',system-ui,sans-serif") + ';color:#edf8f2;';
    const cards = MISSIONS.map((m, i) => {
      const done = api.isDone(m.id);
      const title = ar ? m.titleAr : m.titleEn;
      const brief = ar ? m.briefAr : m.briefEn;
      const badge = done ? (ar ? '✓ مكتمل' : '✓ COMPLETED') : (ar ? 'جاهز' : 'READY');
      const badgeCol = done ? '#56ff88' : '#ffe058';
      const btnLbl = ar ? 'ابدأ المهمة' : 'LAUNCH MISSION';
      return `
        <div style="background:linear-gradient(180deg,rgba(16,28,32,0.92),rgba(10,18,22,0.95));border:1.5px solid ${done ? '#56ff88' : '#4a6268'};border-radius:6px;padding:14px 16px;margin-bottom:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:10px;">
            <span style="color:#ffe058;font-size:clamp(14px,1.15vw,16.5px);font-weight:800;">${title}</span>
            <span style="color:${badgeCol};font-size:clamp(11.5px,0.9vw,13px);font-weight:700;padding:2px 8px;background:rgba(0,0,0,0.35);border-radius:4px;">${badge}</span>
          </div>
          <div style="color:#c2d8ce;font-size:clamp(12.5px,0.95vw,14px);margin-bottom:11px;">${brief}</div>
          <button data-m="${i}" style="width:100%;padding:11px;background:linear-gradient(180deg,#267e46,#18522d);color:#fff;border:1.5px solid #62ff96;border-radius:5px;cursor:pointer;font:inherit;font-weight:800;letter-spacing:${ar ? '0' : '.04em'};">${btnLbl}</button>
        </div>`;
    }).join('');
    el.innerHTML = `
      <div style="width:min(620px,95vw);max-height:92vh;overflow:auto;background:linear-gradient(180deg,rgba(10,18,22,0.97),rgba(6,11,14,0.98));border:2px solid #ffe058;border-radius:8px;padding:22px 24px;box-shadow:0 20px 60px rgba(0,0,0,0.88),0 0 32px rgba(255,216,74,0.18);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
          <div style="font-size:clamp(17px,1.45vw,22px);font-weight:800;color:#ffe058;text-shadow:0 0 14px rgba(255,216,74,0.4);">${ar ? 'حملة تايبيريوم ووتش · 3 مهام' : 'TIBERIUM WATCH · STORY CAMPAIGN'}</div>
          <button id="campClose" style="background:rgba(28,42,48,0.9);color:#e4f4ec;border:1.5px solid #4e6c72;border-radius:5px;padding:6px 13px;cursor:pointer;font:inherit;">✕</button>
        </div>
        ${cards}
      </div>`;
    document.body.appendChild(el);
    el.querySelector('#campClose').onclick = closeModal;
    el.querySelectorAll('button[data-m]').forEach(btn => {
      btn.onclick = () => {
        if (typeof AU !== 'undefined') AU.unlock();
        CAM.tyaw = PI / 4;
        start(+btn.getAttribute('data-m'));
        sfx('deploy', 0, 0, 0.9);
      };
    });
  }

  function closeModal() {
    if (modal) { modal.remove(); modal = null; }
  }

  return api;
})();
