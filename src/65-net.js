// =========================================================================
// Zero-Server WebRTC P2P Multiplayer (1v1 VS Brother & 2v2 Co-op!)
// Host-Authoritative Command Stream + Compact Snapshot Sync
// =========================================================================
const NET = (() => {
  const api = {
    active: false, isHost: false, isGuest: false, coop: false, guestTeam: 1,
    status: 'OFFLINE', pc: null, dc: null, _syncT: 0,
    openModal, closeModal, sendCmd, sendNet, tickHost, disconnect, checkUrlInvite,
  };

  let modal = null;

  function toB64Url(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function fromB64Url(s) {
    let b = s.replace(/-/g, '+').replace(/_/g, '/');
    while (b.length % 4) b += '=';
    const bin = atob(b), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }
  async function encodeSignal(obj) {
    const raw = JSON.stringify(obj);
    try {
      if (typeof CompressionStream !== 'undefined') {
        const cs = new CompressionStream('deflate-raw');
        const w = cs.writable.getWriter();
        w.write(new TextEncoder().encode(raw));
        w.close();
        const buf = await new Response(cs.readable).arrayBuffer();
        return 'z1_' + toB64Url(new Uint8Array(buf));
      }
    } catch (e) {}
    return btoa(unescape(encodeURIComponent(raw)));
  }
  async function decodeSignal(str) {
    let s = String(str || '').trim();
    const m = s.match(/#(?:p2p|p2pans)=([A-Za-z0-9_\-+=]+)/);
    if (m) s = m[1];
    if (s.startsWith('z1_') && typeof DecompressionStream !== 'undefined') {
      const ds = new DecompressionStream('deflate-raw');
      const w = ds.writable.getWriter();
      w.write(fromB64Url(s.slice(3)));
      w.close();
      const buf = await new Response(ds.readable).arrayBuffer();
      return JSON.parse(new TextDecoder().decode(buf));
    }
    return JSON.parse(decodeURIComponent(escape(atob(s))));
  }
  function makeInviteUrl(param, code) {
    const base = location.href.split('#')[0];
    return base + '#' + param + '=' + encodeURIComponent(code);
  }

  function makePC() {
    const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        if (api.active) {
          evaAlert('P2P Link Lost · Switching to local control', '#ff5448', 'alert');
          disconnect();
        }
      }
    };
    return pc;
  }

  function waitIce(pc) {
    return new Promise(resolve => {
      if (pc.iceGatheringState === 'complete') return resolve();
      const done = () => { if (pc.iceGatheringState === 'complete') { pc.removeEventListener('icegatheringstatechange', done); resolve(); } };
      pc.addEventListener('icegatheringstatechange', done);
      setTimeout(resolve, 2600);
    });
  }

  function wireChannel(dc) {
    api.dc = dc;
    dc.onopen = () => {
      api.active = true;
      api.status = api.isHost ? 'HOST LINKED' : 'GUEST LINKED';
      closeModal();
      if (api.isHost) {
        G.myTeam = 0;
        api.guestTeam = api.coop ? 2 : 1;
        const cfg = {
          k: 'init', zoneIdx: G.zoneIdx, seed: G.seed, preset: G.preset === 'epic' ? 'epic' : 'classic',
          matchMode: api.coop ? '2v2' : '1v1', coop: api.coop,
          hostFaction: G.playerFaction, guestFaction: G.enemyFaction, diff: G.diff, aiStyle: G.aiStyle,
        };
        G.matchMode = cfg.matchMode;
        setupSkirmish(cfg.zoneIdx, cfg.hostFaction, cfg.diff, cfg.preset, 'play', {
          matchMode: cfg.matchMode, seed: cfg.seed, enemyFaction: cfg.guestFaction, myTeam: 0,
        });
        dc.send(JSON.stringify(cfg));
        evaAlert('BROTHER CONNECTED · ' + (api.coop ? '2v2 CO-OP LIVE!' : '1v1 MATCH LIVE!'), '#56ff88', 'eva', 'Battle control online.');
      }
    };
    dc.onmessage = ev => {
      try {
        const msg = JSON.parse(ev.data);
        if (api.isHost && msg.k === 'cmd') applyGuestCmd(msg);
        else if (api.isGuest && msg.k === 'init') applyHostInit(msg);
        else if (api.isGuest && msg.k === 'snap') applyHostSnapshot(msg);
        else if (msg.k === 'ping' && isAlly(msg.team, G.myTeam)) spawnTacticalPing(msg.x, msg.z, msg.team, msg.kind || 'ping', true);
        else if (msg.k === 'chat') pushBattleChat(msg.text, msg.team, msg.quickId || null, true);
      } catch (e) {}
    };
  }

  function sendNet(obj) {
    if (!api.active || !api.dc || api.dc.readyState !== 'open') return false;
    try { api.dc.send(JSON.stringify(obj)); return true; } catch (e) { return false; }
  }

  function sendCmd(cmd) {
    if (!api.isGuest || !api.dc || api.dc.readyState !== 'open') return false;
    api.dc.send(JSON.stringify(Object.assign({ k: 'cmd' }, cmd)));
    return true;
  }

  function applyHostInit(cfg) {
    api.coop = !!cfg.coop;
    api.guestTeam = api.coop ? 2 : 1;
    G.myTeam = api.guestTeam;
    G.matchMode = cfg.matchMode;
    G.playerFaction = cfg.guestFaction;
    setupSkirmish(cfg.zoneIdx, cfg.hostFaction, cfg.diff, cfg.preset, 'play', {
      matchMode: cfg.matchMode, seed: cfg.seed, enemyFaction: cfg.guestFaction, myTeam: api.guestTeam,
    });
    evaAlert('CONNECTED TO HOST · ' + (api.coop ? '2v2 CO-OP!' : '1v1 BATTLE!'), '#56ff88', 'eva', 'Battle control online.');
  }

  // Host executes Guest's tactical commands on api.guestTeam
  function applyGuestCmd(c) {
    const tid = api.guestTeam, team = G.teams[tid]; if (!team) return;
    const pickU = ids => (ids || []).map(id => G.units.find(u => u.id === id && !u.dead && u.team === tid)).filter(Boolean);
    if (c.a === 'move') issueMove(pickU(c.ids), c.x, c.z, !!c.atk, !!c.rev);
    else if (c.a === 'attack') { const t = findEntityById(c.tid); if (t) issueAttack(pickU(c.ids), t); }
    else if (c.a === 'harvest') { const n = G.M.tib[c.ni]; if (n) issueHarvest(pickU(c.ids), n); }
    else if (c.a === 'stop') { for (const u of pickU(c.ids)) { u.path.length = 0; u.order = 'idle'; u.targetId = null; } }
    else if (c.a === 'jump') jumpUnits(pickU(c.ids), c.x, c.z);
    else if (c.a === 'mindctrl') { const mm = pickU([c.id])[0], tg = findEntityById(c.tid); if (mm && tg) mindControlUnit(mm, tg); }
    else if (c.a === 'rage') { const r = pickU([c.id])[0]; if (r) triggerRedeemerRage(r); }
    else if (c.a === 'blink') { const h = pickU([c.id])[0]; if (h) blinkUnit(h, c.x, c.z); }
    else if (c.a === 'deploy') { const u = pickU([c.id])[0]; if (u) deployUnit(u); }
    else if (c.a === 'garrison') { const g = G.garrisons.find(x => x.id === c.gid); if (g) garrisonUnits(pickU(c.ids), g); }
    else if (c.a === 'evac') { const g = G.garrisons.find(x => x.id === c.gid && x.owner === tid); if (g) evacuateGarrison(g); }
    else if (c.a === 'qBldg') queueBuilding(team, c.type);
    else if (c.a === 'cBldg') cancelBuilding(team, c.slot);
    else if (c.a === 'place') placeReadyBuilding(team, c.type, c.x, c.z);
    else if (c.a === 'qUnit') queueUnit(team, c.type);
    else if (c.a === 'cUnit') cancelUnit(team, c.type);
    else if (c.a === 'qUpg') queueUpgrade(team, c.id);
    else if (c.a === 'cUpg') cancelUpgrade(team);
    else if (c.a === 'power') useSupportPower(team, c.id, c.x, c.z);
    else if (c.a === 'super') fireSuperweapon(team, c.x, c.z);
    else if (c.a === 'sell') { const b = G.buildings.find(x => x.id === c.id && x.team === tid); if (b) sellBuilding(b); }
    else if (c.a === 'repair') { const b = G.buildings.find(x => x.id === c.id && x.team === tid); if (b) b.repair = !b.repair; }
    else if (c.a === 'primary') { const b = G.buildings.find(x => x.id === c.id && x.team === tid); if (b) setPrimaryBuilding(team, b); }
    else if (c.a === 'pack') { const b = G.buildings.find(x => x.id === c.id && x.team === tid); if (b) packConstructionYard(b); }
    else if (c.a === 'rally') { const b = G.buildings.find(x => x.id === c.id && x.team === tid); if (b) { b.rallyX = c.x; b.rallyZ = c.z; } }
  }

  // Host broadcasts lightweight 10Hz world snapshot to Guest
  function tickHost(dt) {
    if (!api.isHost || !api.active || !api.dc || api.dc.readyState !== 'open') return;
    api._syncT -= dt;
    if (api._syncT > 0) return;
    api._syncT = 0.1;
    const snap = {
      k: 'snap', t: +G.t.toFixed(2), ph: G.phase, w: G.winner,
      tm: G.teams.map(t => ({
        cr: Math.round(t.credits), pg: t.powGen, pu: t.powUse, lp: t.lowPow ? 1 : 0, r: t.hasRadar ? 1 : 0,
        sc: +t.superCharge.toFixed(1), sr: t.superReady ? 1 : 0,
        qb: t.qBldg ? [t.qBldg.type, +t.qBldg.prog.toFixed(2), t.qBldg.ready ? 1 : 0] : null,
        qd: t.qDef ? [t.qDef.type, +t.qDef.prog.toFixed(2), t.qDef.ready ? 1 : 0] : null,
        qu: t.qUpg ? [t.qUpg.id, +t.qUpg.prog.toFixed(2)] : null,
        qi: t.qInf.map(q => [q.type, +q.prog.toFixed(2)]),
        qv: t.qVeh.map(q => [q.type, +q.prog.toFixed(2)]),
        up: t.upgrades, pc: t.powCd, pri: t.primaryBldg,
      })),
      b: G.buildings.filter(b => !b.dead).map(b => [b.id, b.team, b.type, +b.x.toFixed(1), +b.z.toFixed(1), Math.round(b.hp), +b.unfold.toFixed(2), +b.rallyX.toFixed(1), +b.rallyZ.toFixed(1)]),
      u: G.units.filter(u => !u.dead).map(u => [u.id, u.team, u.type, +u.x.toFixed(1), +u.y.toFixed(1), +u.z.toFixed(1), +u.yaw.toFixed(2), +u.turYaw.toFixed(2), Math.round(u.hp), u.vet, u.cloaked ? 1 : 0, u.phaseT > 0 ? 1 : 0]),
      sp: G.spikes.map(s => [s.owner, +s.cap.toFixed(2), s.capTeam]),
      ga: G.garrisons.map(g => [g.dead ? 1 : 0, g.owner, Math.round(g.hp), g.squads.length]),
    };
    try { api.dc.send(JSON.stringify(snap)); } catch (e) {}
  }

  function applyHostSnapshot(s) {
    G.t = s.t;
    if (s.ph === 'over' && G.phase !== 'over') { G.phase = 'over'; G.winner = isAlly(G.myTeam, s.w === 0 ? 0 : 1) ? 0 : 1; }
    // Sync team economy & queues
    for (let i = 0; i < s.tm.length && i < G.teams.length; i++) {
      const src = s.tm[i], dst = G.teams[i];
      dst.credits = src.cr; dst.powGen = src.pg; dst.powUse = src.pu; dst.lowPow = !!src.lp; dst.hasRadar = !!src.r;
      dst.superCharge = src.sc; dst.superReady = !!src.sr;
      dst.qBldg = src.qb ? { type: src.qb[0], prog: src.qb[1], ready: !!src.qb[2] } : null;
      dst.qDef = src.qd ? { type: src.qd[0], prog: src.qd[1], ready: !!src.qd[2] } : null;
      dst.qUpg = src.qu ? { id: src.qu[0], prog: src.qu[1] } : null;
      dst.qInf = src.qi.map(q => ({ type: q[0], prog: q[1] }));
      dst.qVeh = src.qv.map(q => ({ type: q[0], prog: q[1] }));
      dst.upgrades = src.up || {}; dst.powCd = src.pc || {}; dst.primaryBldg = src.pri || dst.primaryBldg;
    }
    // Sync buildings by ID
    const bIds = new Set(s.b.map(x => x[0]));
    for (const b of G.buildings) if (!b.dead && !bIds.has(b.id)) destroyBuilding(b, false);
    for (const row of s.b) {
      let b = G.buildings.find(x => x.id === row[0] && !x.dead);
      if (!b) {
        b = createBuilding(row[1], row[2], row[3], row[4], true);
        b.id = row[0];
      }
      b.team = row[1]; b.hp = row[5]; b.unfold = row[6]; b.rallyX = row[7]; b.rallyZ = row[8];
    }
    // Sync units by ID
    const uIds = new Set(s.u.map(x => x[0]));
    for (let i = G.units.length - 1; i >= 0; i--) {
      if (!uIds.has(G.units[i].id)) { G.units[i].dead = true; swapRemove(G.units, i); }
    }
    for (const row of s.u) {
      let u = G.units.find(x => x.id === row[0]);
      if (!u) {
        u = spawnUnit(row[1], row[2], row[3], row[5]);
        if (u) u.id = row[0];
      }
      if (u) {
        u.x = lerp(u.x, row[3], 0.55); u.y = row[4]; u.z = lerp(u.z, row[5], 0.55);
        u.yaw = row[6]; u.turYaw = row[7]; u.hp = row[8]; u.vet = row[9];
        u.cloaked = !!row[10]; u.phaseT = row[11] ? 1 : 0;
      }
    }
    for (let i = 0; i < s.sp.length && i < G.spikes.length; i++) {
      G.spikes[i].owner = s.sp[i][0]; G.spikes[i].cap = s.sp[i][1]; G.spikes[i].capTeam = s.sp[i][2];
    }
    for (let i = 0; i < s.ga.length && i < G.garrisons.length; i++) {
      const g = G.garrisons[i];
      g.owner = s.ga[i][1]; g.hp = s.ga[i][2];
      while (g.squads.length < s.ga[i][3]) g.squads.push({ type: 'gdi_rifle', team: g.owner, hp: 100, vet: 0, kills: 0 });
      g.squads.length = s.ga[i][3];
    }
  }

  function disconnect() {
    api.active = false; api.isHost = false; api.isGuest = false; api.status = 'OFFLINE';
    if (api.dc) { try { api.dc.close(); } catch (e) {} api.dc = null; }
    if (api.pc) { try { api.pc.close(); } catch (e) {} api.pc = null; }
    G.myTeam = 0;
  }

  function openModal(autoOffer = null) {
    closeModal();
    const ar = (typeof isAr === 'function') && isAr();
    const L = ar ? {
      title: 'لعب مباشر مع أخوك · P2P',
      sub: 'بدون خادم (WebRTC مباشر). انسخ رابط الدعوة المضغوط بضغطة واحدة وأرسله لأخوك!',
      m1v1: '1 ضد 1 مع أخوك',
      mCoop: '2 ضد 2 حلفاء ضد AI',
      hostBtn: '1. إنشاء غرفة (مضيف)',
      joinBtn: '2. انضمام لغرفة (ضيف)',
      choose: 'اختر <b>إنشاء غرفة</b> أو <b>انضمام لغرفة</b> بالأعلى.',
      genIce: 'جاري إنشاء رابط الدعوة المضغوط (ICE)...',
      stepAH: 'الخطوة أ: أرسل رابط الدعوة أو الرمز إلى أخوك:',
      copyLink: 'نسخ رابط الدعوة',
      copyH: 'نسخ الرمز',
      share: 'مشاركة',
      copied: 'تم النسخ ✓',
      stepBH: 'الخطوة ب: الصق رمز الرد (أو رابط الرد) من أخوك واضغط اتصال:',
      phReply: 'الصق رمز الرد أو الرابط هنا...',
      connect: 'اتصال وبدء المعركة',
      connecting: 'جاري الاتصال...',
      badReply: 'رمز الرد غير صالح — تأكد من نسخ النص بالكامل.',
      stepAJ: 'الخطوة أ: الصق رابط الدعوة أو رمز المضيف من أخوك هنا:',
      phHost: 'الصق رمز المضيف أو الرابط هنا...',
      genReply: 'توليد رمز الرد',
      stepBJ: 'الخطوة ب: أرسل رمز الرد هذا لأخوك (تبدأ المعركة تلقائياً عند اتصاله!):',
      copyR: 'نسخ رمز الرد',
      copyRLink: 'نسخ رابط الرد',
      copiedWait: 'تم النسخ ✓ بانتظار المضيف...',
      badHost: 'رمز المضيف غير صالح — تأكد من نسخ النص بالكامل.',
    } : {
      title: 'PLAY WITH BROTHER · DIRECT P2P',
      sub: 'Zero server required (WebRTC). Copy a compressed 1-click Invite Link &amp; send it to your brother!',
      m1v1: '1v1 VS BROTHER',
      mCoop: '2v2 CO-OP VS AI',
      hostBtn: '1. HOST MATCH',
      joinBtn: '2. JOIN MATCH',
      choose: 'Choose <b>HOST</b> or <b>JOIN</b> above.',
      genIce: 'Generating compressed Invite Link (ICE)...',
      stepAH: 'Step A: Send this 1-Click Invite Link (or code) to your brother:',
      copyLink: 'COPY INVITE LINK',
      copyH: 'COPY CODE',
      share: 'SHARE',
      copied: 'COPIED!',
      stepBH: 'Step B: Paste his REPLY CODE (or reply link) here &amp; connect:',
      phReply: 'Paste reply code or link here...',
      connect: 'CONNECT &amp; LAUNCH MATCH',
      connecting: 'CONNECTING...',
      badReply: 'Invalid reply code — make sure you pasted the full text.',
      stepAJ: "Step A: Paste your brother's Invite Link or HOST CODE here:",
      phHost: 'Paste host code or invite link here...',
      genReply: 'GENERATE REPLY CODE',
      stepBJ: 'Step B: Send this REPLY CODE back to your brother (game starts automatically when he connects!):',
      copyR: 'COPY REPLY CODE',
      copyRLink: 'COPY REPLY LINK',
      copiedWait: 'COPIED! Waiting for Host...',
      badHost: 'Invalid host code — make sure you pasted the full text.',
    };
    const copyStr = (val, btn, lbl) => {
      try { navigator.clipboard.writeText(val); } catch (e) {
        const tmp = document.createElement('textarea'); tmp.value = val; document.body.appendChild(tmp);
        tmp.select(); document.execCommand('copy'); tmp.remove();
      }
      if (btn) btn.textContent = lbl;
    };
    const el = modal = document.createElement('div');
    el.id = 'mpModal';
    el.dir = ar ? 'rtl' : 'ltr';
    el.style.cssText = 'position:fixed;inset:0;z-index:999;background:rgba(3,7,11,0.82);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);display:flex;align-items:center;justify-content:center;padding:18px;font:600 clamp(13px,1.05vw,15px)/1.5 ' + (ar ? "'Tahoma','Segoe UI','Noto Sans Arabic','Arial',sans-serif" : "'Segoe UI','Inter','Roboto',system-ui,sans-serif") + ';color:#edf8f2;user-select:text;-webkit-user-select:text;';
    el.innerHTML = `
      <div style="width:min(580px,95vw);max-height:92vh;overflow:auto;background:linear-gradient(180deg,rgba(10,20,24,0.97),rgba(6,11,14,0.98));border:2px solid #56f088;border-radius:8px;padding:22px 24px;box-shadow:0 20px 60px rgba(0,0,0,0.85),0 0 28px rgba(86,240,136,0.18);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <div style="font-size:clamp(17px,1.4vw,21px);font-weight:800;color:#62ff96;letter-spacing:${ar ? '0' : '.06em'};text-shadow:0 0 14px rgba(86,240,136,0.45);">${L.title}</div>
          <button id="mpClose" style="background:rgba(28,42,48,0.9);color:#e4f4ec;border:1.5px solid #4e6c72;border-radius:5px;padding:6px 13px;cursor:pointer;font:inherit;">✕</button>
        </div>
        <div style="font-size:clamp(12.5px,0.95vw,14px);color:#a8c6bc;margin-bottom:16px;">${L.sub}</div>
        <div style="display:flex;gap:10px;margin-bottom:12px;">
          <button id="mpMode1v1" style="flex:1;padding:11px;background:rgba(86,240,136,0.22);color:#fff;border:1.5px solid #56f088;border-radius:5px;cursor:pointer;font:inherit;font-weight:700;">${L.m1v1}</button>
          <button id="mpModeCoop" style="flex:1;padding:11px;background:#10191e;color:#a0bab0;border:1.5px solid #3c5056;border-radius:5px;cursor:pointer;font:inherit;font-weight:700;">${L.mCoop}</button>
        </div>
        <div style="display:flex;gap:10px;margin-bottom:16px;">
          <button id="mpHostBtn" style="flex:1;padding:13px;background:linear-gradient(180deg,#257a44,#18522d);color:#fff;border:1.5px solid #64ff98;border-radius:5px;cursor:pointer;font:inherit;font-weight:800;">${L.hostBtn}</button>
          <button id="mpJoinBtn" style="flex:1;padding:13px;background:linear-gradient(180deg,#224b72,#15314d);color:#fff;border:1.5px solid #5cd4ff;border-radius:5px;cursor:pointer;font:inherit;font-weight:800;">${L.joinBtn}</button>
        </div>
        <div id="mpBody" style="font-size:clamp(12.5px,0.95vw,14px);color:#c8e0d6;">${L.choose}</div>
      </div>`;
    document.body.appendChild(el);

    const b1 = el.querySelector('#mpMode1v1'), b2 = el.querySelector('#mpModeCoop'), body = el.querySelector('#mpBody');
    const syncModeBtns = () => {
      b1.style.borderColor = !api.coop ? '#56f088' : '#3c4e44';
      b1.style.background = !api.coop ? 'rgba(86,240,136,0.22)' : '#101916';
      b1.style.color = !api.coop ? '#fff' : '#9ab2a4';
      b2.style.borderColor = api.coop ? '#56f088' : '#3c4e44';
      b2.style.background = api.coop ? 'rgba(86,240,136,0.22)' : '#101916';
      b2.style.color = api.coop ? '#fff' : '#9ab2a4';
    };
    b1.onclick = () => { api.coop = false; syncModeBtns(); };
    b2.onclick = () => { api.coop = true; syncModeBtns(); };
    el.querySelector('#mpClose').onclick = closeModal;

    el.querySelector('#mpHostBtn').onclick = async () => {
      disconnect();
      api.isHost = true;
      body.innerHTML = L.genIce;
      const pc = api.pc = makePC();
      const dc = pc.createDataChannel('tw');
      wireChannel(dc);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await waitIce(pc);
      const code = await encodeSignal(pc.localDescription);
      const url = makeInviteUrl('p2p', code);
      const canShare = !!(navigator && navigator.share);
      body.innerHTML = `
        <div style="margin-bottom:6px;color:#56ff88;">${L.stepAH}</div>
        <textarea id="mpOut" dir="ltr" readonly style="width:100%;height:56px;background:#050a08;color:#88f0b0;border:1px solid #3c5448;padding:6px;font:10px ui-monospace,monospace;box-sizing:border-box;">${url}</textarea>
        <div style="display:flex;gap:6px;margin:6px 0 10px;flex-wrap:wrap;">
          <button id="mpCopyLink" style="flex:1;padding:7px 10px;background:#1f5838;color:#fff;border:1.5px solid #56ff88;cursor:pointer;font:inherit;">${L.copyLink}</button>
          <button id="mpCopy" style="padding:7px 10px;background:#142820;color:#88f0b0;border:1px solid #488060;cursor:pointer;font:inherit;">${L.copyH}</button>
          ${canShare ? `<button id="mpShare" style="padding:7px 10px;background:#1e3650;color:#74e0ff;border:1px solid #58c8ff;cursor:pointer;font:inherit;">${L.share}</button>` : ''}
        </div>
        <div style="margin-bottom:6px;color:#74e0ff;">${L.stepBH}</div>
        <textarea id="mpIn" dir="ltr" placeholder="${L.phReply}" style="width:100%;height:54px;background:#050a08;color:#fff;border:1px solid #486472;padding:6px;font:10px ui-monospace,monospace;box-sizing:border-box;"></textarea>
        <button id="mpLink" style="margin-top:6px;width:100%;padding:9px;background:#267844;color:#fff;border:1.5px solid #56ff88;cursor:pointer;font:inherit;">${L.connect}</button>`;
      body.querySelector('#mpCopyLink').onclick = () => copyStr(url, body.querySelector('#mpCopyLink'), L.copied);
      body.querySelector('#mpCopy').onclick = () => copyStr(code, body.querySelector('#mpCopy'), L.copied);
      if (canShare) body.querySelector('#mpShare').onclick = () => navigator.share({ title: 'Tiberium Watch P2P', url }).catch(() => {});
      body.querySelector('#mpLink').onclick = async () => {
        try {
          const ans = await decodeSignal(body.querySelector('#mpIn').value);
          await pc.setRemoteDescription(ans);
          body.querySelector('#mpLink').textContent = L.connecting;
        } catch (e) { alert(L.badReply); }
      };
    };

    const startJoinUI = (prefill = null) => {
      disconnect();
      api.isGuest = true;
      body.innerHTML = `
        <div style="margin-bottom:6px;color:#74e0ff;">${L.stepAJ}</div>
        <textarea id="mpIn" dir="ltr" placeholder="${L.phHost}" style="width:100%;height:56px;background:#050a08;color:#fff;border:1px solid #486472;padding:6px;font:10px ui-monospace,monospace;box-sizing:border-box;">${prefill || ''}</textarea>
        <button id="mpGen" style="margin:6px 0 10px;width:100%;padding:9px;background:#1e4d6c;color:#fff;border:1.5px solid #58c8ff;cursor:pointer;font:inherit;">${L.genReply}</button>
        <div id="mpAnsWrap"></div>`;
      const doGen = async () => {
        try {
          const offer = await decodeSignal(body.querySelector('#mpIn').value);
          const pc = api.pc = makePC();
          pc.ondatachannel = ev => wireChannel(ev.channel);
          await pc.setRemoteDescription(offer);
          const ans = await pc.createAnswer();
          await pc.setLocalDescription(ans);
          await waitIce(pc);
          const code = await encodeSignal(pc.localDescription);
          const rUrl = makeInviteUrl('p2pans', code);
          const wrap = body.querySelector('#mpAnsWrap');
          wrap.innerHTML = `
            <div style="margin-bottom:6px;color:#56ff88;">${L.stepBJ}</div>
            <textarea id="mpOut" dir="ltr" readonly style="width:100%;height:56px;background:#050a08;color:#88f0b0;border:1px solid #3c5448;padding:6px;font:10px ui-monospace,monospace;box-sizing:border-box;">${code}</textarea>
            <div style="display:flex;gap:6px;margin-top:6px;">
              <button id="mpCopy" style="flex:1;padding:7px 10px;background:#1a3628;color:#56ff88;border:1.5px solid #56ff88;cursor:pointer;font:inherit;">${L.copyR}</button>
              <button id="mpCopyL" style="padding:7px 10px;background:#142834;color:#74e0ff;border:1px solid #58c8ff;cursor:pointer;font:inherit;">${L.copyRLink}</button>
            </div>`;
          wrap.querySelector('#mpCopy').onclick = () => copyStr(code, wrap.querySelector('#mpCopy'), L.copiedWait);
          wrap.querySelector('#mpCopyL').onclick = () => copyStr(rUrl, wrap.querySelector('#mpCopyL'), L.copiedWait);
        } catch (e) { alert(L.badHost); }
      };
      body.querySelector('#mpGen').onclick = doGen;
      if (prefill) doGen();
    };
    el.querySelector('#mpJoinBtn').onclick = () => startJoinUI(null);
    if (autoOffer) startJoinUI(autoOffer);
  }

  function checkUrlInvite() {
    if (typeof HASH !== 'undefined' && HASH.p2p) {
      openModal(decodeURIComponent(HASH.p2p));
      return true;
    }
    return false;
  }

  function closeModal() {
    if (modal) { modal.remove(); modal = null; }
  }

  return api;
})();
