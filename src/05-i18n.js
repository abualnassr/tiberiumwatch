// =========================================================================
// Bilingual Localization Engine (English Default + Full Arabic عربي Support)
// =========================================================================
let LANG = 'en';
try {
  const saved = localStorage.getItem('tw_lang');
  if (saved === 'ar' || saved === 'en') LANG = saved;
} catch (e) {}
if (typeof HASH !== 'undefined' && (HASH.lang === 'ar' || HASH.lang === 'en')) LANG = HASH.lang;

function isAr() { return LANG === 'ar'; }

function setLang(l) {
  LANG = l === 'ar' ? 'ar' : 'en';
  try { localStorage.setItem('tw_lang', LANG); } catch (e) {}
  if (document.documentElement) document.documentElement.lang = LANG;
}

const STR_AR = {
  // Title & Modes
  'TIBERIUM WATCH': 'تايبيريوم ووتش',
  'GDI · NOD · SCRIN  |  1v1 · 2v2 · DIRECT P2P': 'GDI · نود · سكرين  |  1 ضد 1 · 2 ضد 2 · لعب مباشر',
  'SPECTATE': 'مشاهدة',
  'SHOW MENU': 'إظهار القائمة',
  'HD PBR': 'دقة HD',
  'RETRO': 'كلاسيك',
  'GDI': 'GDI',
  'NOD': 'نود',
  'SCRIN': 'سكرين',
  'Rail · Ion': 'رايلجن · أيون',
  'Stealth · Nuke': 'تخفّي · نووي',
  'Tripod · Rift': 'ترايبود · صدع',
  'YELLOW': 'صفراء',
  'BLUE': 'زرقاء',
  'RED': 'حمراء',
  'Dustbowl': 'وادي الغبار',
  'Small Town': 'البلدة الصغيرة',
  'Rampage': 'المنطقة الحمراء',
  'EPIC CLASH': 'معركة شاملة',
  'Full Tech · Superweapons': 'تقنية كاملة · أسلحة خارقة',
  'CLASSIC 1v1': 'كلاسيكي 1 ضد 1',
  'Build Base · Fog of War': 'بناء قاعدة · ضباب الحرب',
  '2v2 ALLIED SKIRMISH': 'معركة حلفاء 2 ضد 2',
  'VS BROTHER · P2P': 'ضد أخوك · مباشر',
  'PLAY TUTORIAL': 'تدريب تفاعلي للمبتدئين',
  'Learn Controls · Build Base · Command Army': 'تعلّم التحكم · ابنِ قاعدتك · قُد جيشك خطوة بخطوة',
  'Auto-Parallel Factories · Tech Upgrades · Garrisons · Support Powers': 'مصانع متوازية · تطويرات تقنية · تحصين المباني · قدرات القيادة',
  'LIVE AI SKIRMISH · PINCH/TWIST OR Q/E TO ORBIT': 'معركة ذكاء اصطناعي مباشرة · Q/E لتدوير الكاميرا',

  // Top HUD & Utility
  'PWR': 'طاقة',
  'LOW': 'طاقة منخفضة',
  'SKIRMISH': 'إعدادات',
  'FOG:ON': 'ضباب:نعم',
  'FOG:OFF': 'ضباب:لا',
  'FOG': 'ضباب',
  'MAP': 'خريطة',
  'CAM': 'كاميرا',
  'PLAY': 'تشغيل',
  'MUTE': 'صامت',
  'SFX': 'صوت',
  'BUILD': 'بناء',
  'CLOSE': 'إغلاق',
  'MENU': 'قائمة',
  'EXIT CAM': 'خروج الكاميرا',
  'HD': 'HD',
  'RET': 'كلاسيك',

  // Sidebar & Tabs
  'GDI COMMAND': 'قيادة GDI',
  'NOD BROTHERHOOD': 'أخوية نود',
  'SCRIN OVERLORD': 'سيادة السكرين',
  'RADAR OFFLINE': 'الرادار متوقف',
  'LOW POWER': 'طاقة منخفضة!',
  'Build Power Plant': 'ابنِ محطة طاقة',
  'REPAIR': 'إصلاح',
  'SELL': 'بيع',
  'HQ': 'المقر',
  'BLDG': 'مباني',
  'DEF': 'دفاع',
  'INF': 'مشاة',
  'VEH': 'مدرعات',
  'UPG': 'تطوير',
  'PLACE': 'ضع المبنى',
  'RESEARCHED ✓': 'تم التطوير ✓',
  'FIRE ION CANNON!': 'أطلق مدفع الأيون!',
  'OPEN RIFT!': 'افتح الصدع الفضائي!',
  'LAUNCH NUKE!': 'أطلق النووي!',

  // Selection & Commands
  'ARMY': 'الجيش',
  'BOX': 'تحديد',
  'BOX:ON': 'تحديد:نعم',
  'MOVE': 'تحرك',
  'ATK-MOVE': 'هجوم',
  'STOP': 'توقف',
  'RETREAT': 'انسحاب',
  'REV': 'تراجع',
  'JUMP': 'قفز',
  'RALLY': 'تجمع',
  'DEPLOY': 'نشر',
  'CANCEL': 'إلغاء',
  'PACK MCV': 'طي المقر',
  'PRIMARY': 'رئيسي',
  '★ PRIMARY': '★ رئيسي',
  'EVACUATE': 'إخلاء',
  'CONFIRM SELL': 'تأكيد البيع',
  'REPAIRING': 'جاري الإصلاح',
  'STEALTH': 'متخفّي',
  'CAPTURING': 'جاري السيطرة',
  'GARRISONABLE': 'قابل للتحصين',
  'ENEMY SPIKE': 'برج العدو',
  'SPIKE +$18/s': 'برج +$18/ث',

  // Targeting Banners
  'MOVE · Tap destination on map': 'تحرك · اضغط الوجهة على الخريطة',
  'ATTACK-MOVE · Tap target or ground': 'هجوم · اضغط الهدف أو الأرض',
  'REVERSE MOVE · Back up facing enemy': 'تراجع تكتيكي · ارجع للخلف بدرعك الأمامي',
  'JUMPJETS · Tap landing zone': 'محركات القفز · اختر نقطة الهبوط',
  'RALLY POINT · Tap spawn destination': 'نقطة التجمع · اختر مكان تجمع الوحدات الجديدة',
  'REPAIR · Tap a friendly structure': 'إصلاح · اضغط على مبنى صديق لإصلاحه',
  'SELL · Tap a friendly structure': 'بيع · اضغط على مبنى صديق لبيعه',

  // Skirmish Setup & Debrief
  'SKIRMISH COMMAND SETUP': 'إعدادات المعركة',
  'MODE · PRESET · FOG OF WAR': 'النمط · البداية · ضباب الحرب',
  '2v2 ALLY': '2 ضد 2 حلفاء',
  '1v1 DUEL': '1 ضد 1 فردي',
  'EPIC TECH': 'تقنية كاملة',
  'CLASSIC': 'كلاسيكي',
  'FOG: ON': 'الضباب: مفعل',
  'FOG: OFF': 'الضباب: معطل',
  'FACTION': 'الفصيل',
  'MAP LAYOUT': 'خريطة المعركة',
  'DIFFICULTY & AI PERSONALITY': 'الصعوبة وأسلوب الذكاء الاصطناعي',
  'EASY': 'سهل',
  'NORMAL': 'متوسط',
  'HARD': 'صعب',
  'BALANCED': 'متوازن',
  'RUSHER': 'هجوم سريع',
  'TURTLE': 'دفاعي',
  'STEAM': 'زحف ثقيل',
  'GUERRILLA': 'حرب عصابات',
  'LAUNCH SKIRMISH': 'ابدأ المعركة',
  'VS BROTHER (P2P)': 'لعب مباشر مع أخوك',
  'TITLE': 'الرئيسية',
  'SECTOR SECURED · VICTORY': 'تم تأمين القطاع · انتصار!',
  'BASE LOST · DEFEAT': 'سقطت القاعدة · هزيمة',
  'DESTROYED': 'وحدات مدمرة',
  'HARVESTED': 'تايبيريوم محصود',
  'PEAK ARMY': 'أقصى جيش',
  'UPGRADES': 'تطويرات',
  'ARMY STRENGTH TIMELINE (YOU vs ENEMY)': 'تطور قوة الجيش (أنت ضد العدو)',
  'NEXT SECTOR': 'القطاع التالي',
  'SKIRMISH SETUP': 'إعداد معركة',
  'TUTORIAL': 'التدريب',

  // Map Names
  'Tournament Dustbowl': 'وادي الغبار',
  'Small Town USA': 'البلدة الصغيرة',
  'Redzone Rampage': 'المنطقة الحمراء',

  // Bottom hint
  'Right-click: Move/Attack · V: Reverse · J: Jumpjet · F: Fog · Q/E: Orbit': 'زر أيمن: تحرك/هجوم · V: تراجع · J: قفز · F: ضباب · Q/E: تدوير',
};

const BLDG_AR = {
  gdi: {
    cyard: 'مركز البناء', outpost: 'مركز توسّع', power: 'محطة طاقة', refinery: 'مصفاة تايبيريوم',
    barracks: 'ثكنة مشاة', factory: 'مصنع مدرعات', tech: 'مركز قيادة', turret1: 'برج رشاش',
    turret2: 'مدفع حارس', obelisk: 'مدفع صوتي', super: 'مدفع الأيون',
  },
  nod: {
    cyard: 'مركز البناء', outpost: 'مركز توسّع', power: 'محطة طاقة', refinery: 'مصفاة تايبيريوم',
    barracks: 'يد نود', factory: 'مصنع حرب', tech: 'مركز عمليات', turret1: 'برج رشاش',
    turret2: 'برج ليزر', obelisk: 'مسلة النور', super: 'معبد نود',
  },
  scrin: {
    cyard: 'منصة الدرون', outpost: 'بوابة توسّع', power: 'مفاعل طاقة', refinery: 'مستخلص',
    barracks: 'بوابة نقل', factory: 'كرة النقل', tech: 'مركز عصبي', turret1: 'برج طنين',
    turret2: 'برج فوتون', obelisk: 'عمود العاصفة', super: 'مولد الصدع',
  },
};

const UNIT_AR = {
  gdi_harv: 'حصّادة GDI', gdi_rifle: 'فرقة مشاة', gdi_missile: 'فرقة صواريخ', gdi_zone: 'جنود الزون',
  gdi_eng: 'مهندس', gdi_pitbull: 'مدرعة بيتبول', gdi_predator: 'دبابة بريداتور', gdi_jugg: 'مدفعية جاغرنوت',
  gdi_mammoth: 'دبابة ماموث', gdi_orca: 'مروحية أوركا', gdi_surveyor: 'عربة مسح', gdi_mcv: 'مقر متنقل MCV',
  nod_harv: 'حصّادة نود', nod_militant: 'مسلحو نود', nod_rocket: 'صواريخ نود', nod_blackhand: 'اليد السوداء',
  nod_eng: 'مخرّب نود', nod_bike: 'دراجة هجومية', nod_scorpion: 'دبابة العقرب', nod_stealth: 'دبابة التخفي',
  nod_flame: 'دبابة اللهب', nod_avatar: 'عملاق أفاتار', nod_venom: 'طائرة فينوم', nod_emissary: 'عربة توسّع', nod_mcv: 'مقر متنقل MCV',
  scrin_harv: 'حصّادة سكرين', scrin_buzzer: 'سرب طنان', scrin_disint: 'مفتّت سكرين', scrin_shock: 'جنود الصدمة',
  scrin_eng: 'مستوعب', scrin_seeker: 'دبابة باحث', scrin_devourer: 'دبابة ملتهم', scrin_tripod: 'عملاق ترايبود',
  scrin_stormrider: 'مقاتلة عاصفة', scrin_explorer: 'مستكشف', scrin_mcv: 'منصة متنقلة',
};

const UPG_AR = {
  gdi_railgun:   { name: 'مدافع الرايلجن', short: 'رايلجن', desc: '+35% ضرر وشعاع أزرق للـ بريداتور والماموث' },
  gdi_armor:     { name: 'درع مركّب', short: 'درع مركّب', desc: '+30% صحة للمشاة والبيتبول' },
  nod_laser:     { name: 'مكثّف الليزر', short: 'ليزر العقرب', desc: '+35% ضرر وشعاع ليزر للعقرب والفينوم' },
  nod_tibmiss:   { name: 'صواريخ تايبيريوم', short: 'صواريخ خضراء', desc: '+30% ضرر صواريخ وانفجار أخضر' },
  scrin_shield:  { name: 'دروع الطاقة', short: 'دروع طاقة', desc: '+35% صحة وشحن ذاتي للترايبود والملتهم' },
  scrin_plasma:  { name: 'أقراص البلازما', short: 'أقراص بلازما', desc: '+35% ضرر بلازما للباحث والمقاتلات' },
};

const POW_AR = {
  gdi_scan:     { name: 'مسح راداري', short: 'رادار' },
  gdi_droppods: { name: 'إنزال زون', short: 'إنزال' },
  nod_cloak:    { name: 'حقل التخفي', short: 'تخفي' },
  nod_catalyst: { name: 'صاروخ كاتاليست', short: 'كاتاليست' },
  scrin_storm:  { name: 'عاصفة أيونية', short: 'عاصفة' },
  scrin_phase:  { name: 'حقل الطور', short: 'طور' },
};

function T(s) {
  if (!isAr()) return s;
  return STR_AR[s] !== undefined ? STR_AR[s] : s;
}

function tBldgName(type, fac) {
  if (isAr() && BLDG_AR[fac] && BLDG_AR[fac][type]) return BLDG_AR[fac][type];
  const d = BDEF[type];
  return d ? (d[fac] || d.gdi).name : type;
}

function tUnitName(id) {
  if (isAr() && UNIT_AR[id]) return UNIT_AR[id];
  return UDEF[id] ? UDEF[id].name : id;
}

function tUpgShort(id) {
  if (isAr() && UPG_AR[id]) return UPG_AR[id].short;
  return UPGDEF[id] ? UPGDEF[id].short : id;
}

function tUpgDesc(id) {
  if (isAr() && UPG_AR[id]) return UPG_AR[id].desc;
  return UPGDEF[id] ? UPGDEF[id].desc : '';
}

function tPowShort(id) {
  if (isAr() && POW_AR[id]) return POW_AR[id].short;
  return POWDEF[id] ? POWDEF[id].short : id;
}

function tPowName(id) {
  if (isAr() && POW_AR[id]) return POW_AR[id].name;
  return POWDEF[id] ? POWDEF[id].name : id;
}

function tMapName(name) {
  return isAr() ? (STR_AR[name] || name) : name;
}
