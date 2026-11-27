const AU = (() => {
  const api = { ready: false, muted: false, voice: true, unlock, setMuted, setPaused, play, speak, bark, update };
  let ctx = null, nMaster = null, nMute = null, nSfx = null, nMus = null, nRev = null;
  let bufW = null, bufP = null, lastAt = {}, lastSpeak = {}, beatT = 0, stepN = 0, combatHeat = 0, evaVoice = null;

  function gn(dest, v = 0) { const g = ctx.createGain(); g.gain.value = v; if (dest) g.connect(dest); return g; }
  function flt(dest, type, f, q = 1) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (dest) b.connect(dest); return b; }
  function pan(dest, p) { if (!ctx.createStereoPanner) return dest; const n = ctx.createStereoPanner(); n.pan.value = clamp(p, -1, 1); n.connect(dest); return n; }

  function pickVoice() {
    if (evaVoice || typeof speechSynthesis === 'undefined') return;
    const vs = speechSynthesis.getVoices ? speechSynthesis.getVoices() : [];
    evaVoice = vs.find(v => /en[-_](US|GB)/i.test(v.lang) && /(Samantha|Karen|Google|Zira|Daniel|Alex)/i.test(v.name))
            || vs.find(v => /^en/i.test(v.lang)) || null;
  }

  function unlock() {
    pickVoice();
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    nMaster = gn(ctx.destination, 0.72);
    nMute = gn(nMaster, api.muted ? 0 : 1);
    nSfx = gn(nMute, 0.85);
    nMus = gn(nMute, 0.24);

    // Subtle stereo reverb impulse
    const sr = ctx.sampleRate, len = (sr * 1.8) | 0, imp = ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = imp.getChannelData(ch); let lp = 0;
      for (let i = 0; i < len; i++) { lp += ((Math.random() * 2 - 1) - lp) * 0.25; d[i] = lp * Math.exp(-i / (sr * 0.45)); }
    }
    nRev = ctx.createConvolver(); nRev.buffer = imp;
    const revG = gn(nMute, 0.22); nRev.connect(revG);

    // Noise buffers
    bufW = ctx.createBuffer(1, sr * 2, sr);
    bufP = ctx.createBuffer(1, sr * 2, sr);
    const dw = bufW.getChannelData(0), dp = bufP.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < dw.length; i++) {
      const w = Math.random() * 2 - 1; dw[i] = w;
      b0 = 0.997 * b0 + w * 0.029; b1 = 0.985 * b1 + w * 0.032; b2 = 0.95 * b2 + w * 0.048;
      dp[i] = (b0 + b1 + b2 + w * 0.12) * 1.4;
    }
    api.ready = true;
  }

  function setMuted(m) {
    api.muted = !!m;
    if (nMute && ctx) nMute.gain.setTargetAtTime(api.muted ? 0 : 1, ctx.currentTime, 0.04);
    if (api.muted && typeof speechSynthesis !== 'undefined') { try { speechSynthesis.cancel(); } catch (e) {} }
  }
  function setPaused(p) { if (!ctx) return; if (p) ctx.suspend(); else if (!api.muted) ctx.resume(); }

  function osc(type, f0, f1, dur, gain, dest, rev = 0) {
    const t = ctx.currentTime, o = ctx.createOscillator(), g = gn(dest, 0.0001);
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(18, f1), t + dur);
    g.gain.linearRampToValueAtTime(gain, t + Math.min(0.015, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); if (rev > 0) { const rg = gn(nRev, rev); g.connect(rg); }
    o.start(t); o.stop(t + dur + 0.04);
  }

  function noise(dur, f0, f1, type, q, gain, dest, pink = false, rev = 0) {
    const t = ctx.currentTime, s = ctx.createBufferSource();
    s.buffer = pink ? bufP : bufW; s.loop = true;
    const f = flt(null, type, f0, q), g = gn(dest, 0.0001);
    f.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
    g.gain.linearRampToValueAtTime(gain, t + Math.min(0.012, dur * 0.15));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g);
    if (rev > 0) { const rg = gn(nRev, rev); g.connect(rg); }
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.04);
  }

  // Spoken EVA Tactical Voice with radio squelch chirp & smart cooldown
  function speak(text, key = text, minGapSec = 4.0, opts = null) {
    if (!api.ready || api.muted || !api.voice || typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') return;
    if (G.phase === 'title') return;
    const now = performance.now() * 0.001;
    if (lastSpeak[key] && now - lastSpeak[key] < minGapSec) return;
    if (lastSpeak._any && now - lastSpeak._any < 1.35) return;
    lastSpeak[key] = now; lastSpeak._any = now;
    try {
      pickVoice();
      noise(0.045, 2400, 1200, 'bandpass', 2.4, 0.08, nSfx, false, 0.1);
      if (speechSynthesis.speaking) speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      if (evaVoice) u.voice = evaVoice;
      u.rate = (opts && opts.rate) || 1.08;
      u.pitch = (opts && opts.pitch) || 0.88;
      u.volume = (opts && opts.vol) || 0.72;
      speechSynthesis.speak(u);
    } catch (e) {}
  }

  // Faction-flavored C&C 3 Radio Voice Barks on select / move / attack / train!
  const BARKS = {
    gdi: {
      select: ['Commander.', 'Standing by.', 'Armor division ready.', 'Awaiting orders.'],
      move: ['Moving out.', 'Affirmative.', 'Rolling out.', 'Proceeding to coordinates.'],
      attack: ['Engaging hostile!', 'Opening fire!', 'Target acquired!', 'Weapons free!'],
      mammoth: ['Mammoth Tank assembled.', 'Roll over them.'],
      jugg: ['Juggernaut online.', 'Artillery standing by.'],
      zone: ['Zone Troopers ready!', 'Drop jets primed!'],
    },
    nod: {
      select: ['Peace through power.', 'For the Brotherhood.', 'Ready to strike.', 'In the name of Kane.'],
      move: ['Advancing.', 'Quietly now.', 'For Nod.', 'Moving in.'],
      attack: ['Destroy them!', 'Kane lives!', 'Burn them all!', 'Strike now!'],
      avatar: ['Avatar ready.', 'They will fall.'],
      stealth: ['Stealth systems engaged.', 'Unseen, unheard.'],
    },
    scrin: {
      select: ['Awaiting directive.', 'Swarm linked.', 'Threshold active.'],
      move: ['Relocating.', 'Phase vector locked.', 'Advancing harvest.'],
      attack: ['Assimilate.', 'Purge resistance.', 'Plasma discharge!'],
      tripod: ['Annihilator Tripod online.', 'Obliterate.'],
    },
  };
  function bark(faction, cat) {
    const f = BARKS[faction] || BARKS.gdi;
    const pool = f[cat] || f.select;
    if (!pool || !pool.length) return;
    const line = pool[Math.floor(Math.random() * pool.length)];
    const opts = faction === 'nod' ? { rate: 1.02, pitch: 0.72, vol: 0.65 }
               : faction === 'scrin' ? { rate: 0.94, pitch: 0.62, vol: 0.62 }
               : { rate: 1.10, pitch: 0.96, vol: 0.65 };
    speak(line, 'bark_' + cat, 3.8, opts);
  }

  function play(name, panVal = 0, vol = 1) {
    if (!api.ready || api.muted) return;
    const t = ctx.currentTime;
    const minGap = name === 'rifle' ? 0.06 : (name === 'flame' ? 0.1 : 0.035);
    if (lastAt[name] && t - lastAt[name] < minGap) return;
    lastAt[name] = t;
    const dst = pan(nSfx, panVal);
    const v = clamp(vol, 0.05, 1.5);

    if (name === 'click') { osc('triangle', 920, 620, 0.045, 0.14 * v, dst); }
    else if (name === 'cancel') { osc('sawtooth', 380, 190, 0.09, 0.12 * v, dst); }
    else if (name === 'eva' || name === 'ready') {
      osc('sine', 520, 520, 0.09, 0.12 * v, dst, 0.25);
      setTimeout(() => { if (api.ready) osc('sine', 780, 780, 0.16, 0.14 * v, nSfx, 0.3); }, 85);
    } else if (name === 'alert') {
      osc('sawtooth', 620, 440, 0.14, 0.14 * v, dst, 0.2);
      setTimeout(() => { if (api.ready) osc('sawtooth', 620, 440, 0.14, 0.14 * v, nSfx, 0.2); }, 160);
    } else if (name === 'deploy') {
      noise(0.28, 320, 110, 'lowpass', 1.5, 0.35 * v, dst, true, 0.3);
      osc('triangle', 140, 52, 0.25, 0.32 * v, dst, 0.2);
    } else if (name === 'coin') { osc('sine', 880, 1320, 0.12, 0.15 * v, dst, 0.2); }
    else if (name === 'capture' || name === 'upgrade') {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => { if (api.ready) osc('triangle', f, f, 0.2, 0.15 * v, nSfx, 0.35); }, i * 65));
    } else if (name === 'promote') {
      [587, 740, 880].forEach((f, i) => setTimeout(() => { if (api.ready) osc('triangle', f, f * 1.01, 0.22, 0.16 * v, nSfx, 0.35); }, i * 75));
    } else if (name === 'jumpjet') {
      noise(0.42, 1200, 360, 'bandpass', 1.2, 0.32 * v, dst, true, 0.3);
      osc('sawtooth', 260, 580, 0.32, 0.14 * v, dst, 0.25);
    } else if (name === 'cloak') {
      osc('sine', 960, 280, 0.35, 0.18 * v, dst, 0.45);
      noise(0.25, 2200, 600, 'bandpass', 2.0, 0.12 * v, dst, false, 0.35);
    } else if (name === 'thunder') {
      osc('sine', 88, 22, 1.15, 0.48 * v, dst, 0.75);
      noise(1.1, 480, 75, 'lowpass', 1.1, 0.42 * v, dst, true, 0.7);
    } else if (name === 'rifle') { noise(0.06, 2600, 900, 'bandpass', 2.2, 0.22 * v, dst); }
    else if (name === 'railgun') {
      osc('sawtooth', 2200, 140, 0.26, 0.36 * v, dst, 0.4);
      noise(0.18, 3600, 500, 'bandpass', 1.5, 0.28 * v, dst, false, 0.35);
    } else if (name === 'plasma') {
      osc('triangle', 920, 180, 0.24, 0.30 * v, dst, 0.4);
      osc('sine', 1680, 420, 0.16, 0.18 * v, dst, 0.3);
    } else if (name === 'cannon') {
      osc('sine', 135, 36, 0.24, 0.42 * v, dst, 0.35);
      noise(0.22, 900, 180, 'lowpass', 1.0, 0.32 * v, dst, true, 0.25);
    } else if (name === 'rocket') { noise(0.28, 1600, 480, 'bandpass', 1.4, 0.22 * v, dst, false, 0.2); }
    else if (name === 'laser') { osc('sawtooth', 1400, 320, 0.14, 0.2 * v, dst, 0.25); }
    else if (name === 'obeliskCharge') { osc('sawtooth', 140, 980, 0.82, 0.24 * v, dst, 0.4); }
    else if (name === 'obelisk') {
      osc('sawtooth', 1650, 110, 0.44, 0.42 * v, dst, 0.5);
      noise(0.35, 3200, 400, 'bandpass', 1.2, 0.32 * v, dst, false, 0.4);
    } else if (name === 'sonic') {
      osc('sine', 420, 90, 0.38, 0.36 * v, dst, 0.5);
      osc('triangle', 840, 220, 0.3, 0.22 * v, dst, 0.4);
    } else if (name === 'flame') { noise(0.28, 720, 240, 'bandpass', 1.1, 0.26 * v, dst, true, 0.2); }
    else if (name === 'infDie') { noise(0.1, 1100, 340, 'bandpass', 2, 0.15 * v, dst); }
    else if (name === 'boomSmall') {
      osc('sine', 110, 32, 0.26, 0.32 * v, dst, 0.3);
      noise(0.26, 650, 120, 'lowpass', 1, 0.28 * v, dst, true, 0.25);
    } else if (name === 'boom') {
      osc('sine', 95, 24, 0.46, 0.52 * v, dst, 0.5);
      noise(0.45, 520, 80, 'lowpass', 1.2, 0.42 * v, dst, true, 0.4);
    } else if (name === 'boomBig') {
      osc('sine', 78, 18, 0.85, 0.65 * v, dst, 0.7);
      noise(0.85, 420, 60, 'lowpass', 1.0, 0.52 * v, dst, true, 0.6);
    } else if (name === 'super') {
      osc('sawtooth', 220, 660, 0.7, 0.24 * v, dst, 0.6);
      osc('sine', 110, 55, 0.8, 0.3 * v, dst, 0.5);
    } else if (name === 'rift') {
      osc('sine', 180, 32, 1.8, 0.68 * v, dst, 0.85);
      osc('sawtooth', 880, 120, 1.5, 0.32 * v, dst, 0.85);
      noise(1.6, 1600, 180, 'bandpass', 1.8, 0.42 * v, dst, true, 0.8);
    } else if (name === 'ionBlast') {
      osc('sine', 240, 22, 1.6, 0.7 * v, dst, 0.8);
      osc('sawtooth', 1200, 95, 1.2, 0.35 * v, dst, 0.8);
      noise(1.5, 1800, 120, 'lowpass', 1.2, 0.55 * v, dst, true, 0.8);
    } else if (name === 'nukeBlast' || name === 'crumble' || name === 'rise') {
      osc('sine', 68, 16, 1.8, 0.72 * v, dst, 0.85);
      noise(1.7, 360, 50, 'lowpass', 1.0, 0.58 * v, dst, true, 0.8);
    } else if (name === 'victory') {
      [440, 554, 659, 880].forEach((f, i) => setTimeout(() => { if (api.ready) osc('triangle', f, f, 0.45, 0.2, nSfx, 0.5); }, i * 110));
    }
  }

  // Faction-Adaptive C&C Industrial Synth (GDI heavy march, Nod dark cyber, Scrin alien pulse!)
  const TRACKS = {
    gdi:   { bass: [55, 55, 65.4, 55, 73.4, 55, 61.7, 49], riff: [220, 0, 220, 261.6, 220, 0, 196, 174.6, 220, 0, 293.7, 261.6, 220, 196, 164.8, 0] },
    nod:   { bass: [49, 49, 51.9, 49, 65.4, 49, 58.3, 46.2], riff: [196, 0, 207.7, 196, 0, 185, 196, 0, 246.9, 233.1, 207.7, 0, 196, 155.6, 146.8, 0] },
    scrin: { bass: [61.7, 65.4, 61.7, 73.4, 58.3, 61.7, 55, 65.4], riff: [246.9, 293.7, 0, 329.6, 277.2, 0, 246.9, 220, 311.1, 0, 293.7, 246.9, 0, 220, 207.7, 0] },
  };
  function update(dt) {
    if (!api.ready || api.muted || G.paused) return;
    const fighting = (G.projs.length > 0 || FX.beams.length > 0 || G.strikes.length > 0) ? 1 : 0;
    combatHeat = damp(combatHeat, fighting, fighting ? 2.2 : 0.35, dt);
    beatT -= dt;
    if (beatT <= 0) {
      const tr = TRACKS[G.playerFaction] || TRACKS.gdi;
      beatT = lerp(0.24, 0.21, combatHeat);
      const f = tr.bass[stepN % tr.bass.length];
      const accent = (stepN % 4 === 0) ? 1.0 : 0.52;
      osc(G.playerFaction === 'scrin' ? 'triangle' : 'sawtooth', f, f * 0.99, 0.16, (0.13 + combatHeat * 0.06) * accent, nMus, 0.20);
      if (stepN % 4 === 0) osc('sine', 68, 26, 0.15, 0.16 + combatHeat * 0.14, nMus);
      if (combatHeat > 0.22) {
        if (stepN % 8 === 4) noise(0.11, 1400, 420, 'bandpass', 1.1, 0.16 * combatHeat, nMus, false, 0.25);
        if (stepN % 2 === 1) noise(0.04, 4800, 2400, 'highpass', 1.4, 0.07 * combatHeat, nMus);
        const rf = tr.riff[stepN % tr.riff.length];
        if (rf > 0 && combatHeat > 0.32) {
          osc('sawtooth', rf, rf * 0.995, 0.14, 0.08 * combatHeat, nMus, 0.28);
          osc('square', rf * 0.5, rf * 0.498, 0.12, 0.05 * combatHeat, nMus, 0.18);
        }
      } else if (stepN % 16 === 0) {
        osc('triangle', G.playerFaction === 'scrin' ? 123.5 : 110, G.playerFaction === 'scrin' ? 124 : 109.5, 1.4, 0.05, nMus, 0.45);
      }
      stepN++;
    }
  }

  return api;
})();

