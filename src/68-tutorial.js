// =========================================================================
// Interactive Guided Boot-Camp Tutorial (Bilingual EN / AR)
// Walks new commanders step-by-step through Economy, Building, Training,
// Movement, Tanks & Combat with live UI highlights + 3D world beacons!
// =========================================================================
const TUT = {
  active: false,
  step: 0,
  done: false,
  camMoved: false,
  initInfCount: 0,
  initTankCount: 0,
  initKills: 0,
  wpX: -8.5,
  wpZ: 8.5,
  celebrateT: 0,

  steps: [
    {
      id: 'welcome',
      enTitle: '1/7 · WELCOME COMMANDER',
      arTitle: '1/7 · أهلاً بك أيها القائد',
      enBody: 'Your Harvester automatically mines green Tiberium for $ credits. Try zooming (scroll) or orbiting (Q/E), then click NEXT.',
      arBody: 'الحصّادة تجمع التايبيريوم الأخضر تلقائياً لزيادة رصيدك ($). جرّب تحريك الكاميرا أو التقريب، ثم اضغط التالي.',
      needNext: true,
    },
    {
      id: 'power',
      enTitle: '2/7 · BUILD A POWER PLANT',
      arTitle: '2/7 · ابنِ محطة طاقة',
      enBody: 'Open the BLDG tab on the right and click Power Plant. When it shows PLACE, click it and tap flat ground near your base!',
      arBody: 'افتح تبويب "مباني" يميناً واضغط "محطة طاقة". عند ظهور "ضع المبنى" اضغطها ثم اضغط أرضاً مسطحة قرب قاعدتك!',
      hiTab: 0,
      hiItem: 'power',
    },
    {
      id: 'barracks',
      enTitle: '3/7 · BUILD A BARRACKS',
      arTitle: '3/7 · ابنِ ثكنة مشاة',
      enBody: 'To train soldiers you need a Barracks! Click Barracks in the BLDG tab, wait for it to finish, then place it in your base.',
      arBody: 'لتدريب الجنود تحتاج إلى ثكنة! اضغط "ثكنة مشاة" في تبويب "مباني"، وعند اكتمالها ضعها داخل قاعدتك.',
      hiTab: 0,
      hiItem: 'barracks',
    },
    {
      id: 'train_inf',
      enTitle: '4/7 · TRAIN SOLDIERS',
      arTitle: '4/7 · درّب جنود المشاة',
      enBody: 'Click the INF tab in the sidebar, then click Rifle Squad to train soldiers! They march straight out to the Barracks rally point.',
      arBody: 'اضغط تبويب "مشاة" في القائمة اليمنى، ثم اضغط "فرقة مشاة" لتدريب الجنود! سيخرجون تلقائياً إلى نقطة التجمع.',
      hiTab: 2,
      hiItem: 'gdi_rifle',
    },
    {
      id: 'move',
      enTitle: '5/7 · COMMAND YOUR ARMY',
      arTitle: '5/7 · حرّك جيشك إلى الموقع',
      enBody: 'Select your troops (drag a box or click ARMY bottom-left), then Right-Click (or tap) inside the glowing GREEN RING!',
      arBody: 'حدّد جنودك (بالسحب أو بزر "الجيش" أسفل اليسار)، ثم اضغط بالزر الأيمن (أو انقر) داخل الحلقة الخضراء المضيئة!',
      beacon: 'wp',
    },
    {
      id: 'tank',
      enTitle: '6/7 · WAR FACTORY & TANK',
      arTitle: '6/7 · مصنع المدرعات والدبابة',
      enBody: 'Build a War Factory (BLDG tab), then switch to VEH and train a Predator Tank! Tip: 2 Factories build 2 tanks at once!',
      arBody: 'ابنِ "مصنع مدرعات" من تبويب "مباني"، ثم افتح تبويب "مدرعات" وأنتج "دبابة بريداتور"! نصيحة: مصنعان ينتجان معاً!',
      dynamicHi: true,
    },
    {
      id: 'combat',
      enTitle: '7/7 · CAPTURE SPIKE OR ATTACK!',
      arTitle: '7/7 · سيطر على البرج أو هاجم العدو!',
      enBody: 'Send your army to the glowing GOLD BEACON to capture the Tiberium Spike (+$18/s) or defeat the enemy patrol ahead!',
      arBody: 'وجّه جيشك نحو الحلقة الذهبية للسيطرة على برج التايبيريوم (+$18/ث) أو دمّر دورية العدو المتقدمة!',
      beacon: 'spike',
    },
    {
      id: 'complete',
      enTitle: 'BOOT CAMP COMPLETE ★',
      arTitle: 'اكتمل التدريب بنجاح ★',
      enBody: 'Commander certified! You know Economy, Base Building, Infantry, Tanks, and Combat. Ready for a real battle!',
      arBody: 'أصبحت قائداً جاهزاً! أتقنت الاقتصاد، البناء، المشاة، الدبابات، والقتال. انطلق الآن لمعركة حقيقية!',
      isFinal: true,
    },
  ],

  start() {
    G.matchMode = '1v1';
    G.fogEnabled = false;
    G.aiStyle = 'balanced';
    setupSkirmish(0, 'gdi', 'easy', 'classic', 'play', { enemyFaction: 'nod', seed: 101 });
    // Generous training credits so beginners never stall waiting for money
    const tm = G.teams[0];
    if (tm) { tm.credits = 5600; tm.creditsShown = 5600; }
    UI.sidebarOpen = true;
    UI.tab = 0;
    UI.menuOpen = false;
    this.active = true;
    this.step = 0;
    this.done = false;
    this.celebrateT = 0;
    this.initInfCount = G.units.filter(u => !u.dead && u.team === 0 && u.def.armor === 'inf').length;
    this.initTankCount = G.units.filter(u => !u.dead && u.team === 0 && u.def.armor !== 'inf' && !u.def.harv).length;
    this.initKills = tm ? tm.stats.kills : 0;
    evaAlert(isAr() ? 'بدء التدريب التفاعلي · أهلاً أيها القائد!' : 'BOOT CAMP ONLINE · Welcome Commander!', '#56ff88', 'eva', 'Battle control online.');
  },

  stop() {
    this.active = false;
    this.done = false;
  },

  current() {
    return this.steps[clamp(this.step, 0, this.steps.length - 1)];
  },

  advance() {
    if (!this.active || this.step >= this.steps.length - 1) return;
    this.step++;
    this.celebrateT = 1.6;
    sfx('upgrade', CAM.x, CAM.z, 0.75);
    const cur = this.current();
    if (cur.id === 'train_inf') UI.tab = 2;
    else if (cur.id === 'power' || cur.id === 'barracks') UI.tab = 0;
    else if (cur.id === 'combat') {
      // Spawn a small friendly-scaled enemy patrol near the center bridge for an exciting finale!
      const s1 = spawnUnit(1, 'nod_militant', -2.5, 1.5);
      const s2 = spawnUnit(1, 'nod_bike', -1.0, 0.0);
      if (s1) issueMove([s1], -5.5, 4.5, true);
      if (s2) issueMove([s2], -4.5, 3.5, true);
    } else if (cur.isFinal) {
      this.done = true;
      sfx('victory', CAM.x, CAM.z, 0.9);
    }
  },

  getHighlight() {
    if (!this.active) return null;
    const s = this.current();
    if (s.dynamicHi) {
      if (!hasBuilding(0, 'factory')) return { tab: 0, item: 'factory' };
      return { tab: 3, item: 'gdi_predator' };
    }
    if (s.hiTab !== undefined) return { tab: s.hiTab, item: s.hiItem || null };
    return null;
  },

  update(dt) {
    if (!this.active || G.phase !== 'play') return;
    if (this.celebrateT > 0) this.celebrateT = Math.max(0, this.celebrateT - dt);
    const s = this.current();
    const tm = G.teams[0];
    if (!tm) return;

    // Draw helpful 3D tactical rings in the world for Move & Combat steps
    if (s.beacon === 'wp' && G.M) {
      const y = G.M.heightAt(this.wpX, this.wpZ);
      const pulse = 3.2 + Math.sin(G.t * 4.5) * 0.45;
      fxRing(this.wpX, y + 0.06, this.wpZ, pulse, 0.3, 2.8, 0.85, 0.95, 0.16, 0);
      fxRing(this.wpX, y + 0.08, this.wpZ, pulse * 0.55, 0.5, 2.8, 1.0, 0.85, 0.10, 1);
    } else if (s.beacon === 'spike' && G.M) {
      const sp = G.spikes.find(x => x.owner !== 0) || G.spikes[0];
      if (sp) {
        const pulse = 5.4 + Math.sin(G.t * 4.0) * 0.55;
        fxRing(sp.x, sp.y + 0.08, sp.z, pulse, 2.8, 2.1, 0.35, 0.95, 0.14, 0);
      }
    }

    // Auto-check step completion conditions!
    if (s.id === 'power') {
      if (countBuilding(0, 'power') >= 2) this.advance();
    } else if (s.id === 'barracks') {
      if (countBuilding(0, 'barracks') >= 1) this.advance();
    } else if (s.id === 'train_inf') {
      const infNow = G.units.filter(u => !u.dead && u.team === 0 && u.def.armor === 'inf').length;
      if (infNow > this.initInfCount) this.advance();
    } else if (s.id === 'move') {
      const reached = G.units.some(u => !u.dead && u.team === 0 && !u.def.harv && dist2(u.x, u.z, this.wpX, this.wpZ) < 4.5 * 4.5);
      if (reached) this.advance();
    } else if (s.id === 'tank') {
      const tankNow = G.units.filter(u => !u.dead && u.team === 0 && u.def.armor !== 'inf' && !u.def.harv).length;
      if (hasBuilding(0, 'factory') && tankNow > this.initTankCount) this.advance();
    } else if (s.id === 'combat') {
      const gotSpike = G.spikes.some(sp => sp.owner === 0);
      const gotKills = (tm.stats.kills - this.initKills) >= 2;
      if (gotSpike || gotKills) this.advance();
    }
  },
};
