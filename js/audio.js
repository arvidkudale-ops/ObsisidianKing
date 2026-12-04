/* ==========================================================================
   audio.js — music manager + sound effects.

   MUSIC: the two provided tracks are streamed with <audio> elements. Only one
   track is ever audible: the current one fades out completely before the
   next one starts. Requesting the track that is already playing is a no-op.

   SFX: every effect is listed in Audio.SFX. Each entry has a `synth` function
   (a small WebAudio placeholder) and an optional `file`. To replace a
   placeholder with a real recording, just set `file`, e.g.
       G.Audio.SFX.swing.file = 'assets/audio/sfx/swing.wav';
   ========================================================================== */
(function () {
  'use strict';
  const G = window.G;

  const A = (G.Audio = {
    TRACKS: {
      jungle: 'assets/audio/v3.mp3',
      boss: 'assets/audio/BeepBox-Villain.mp3',
    },
    musicVol: 0.6,
    sfxVol: 0.7,
    muted: false,
    els: {},
    cur: null,     // track currently owning the speakers
    want: null,    // track we want to hear
    level: 0,      // fade level of `cur`
    mix: 1,        // per-area loudness (e.g. quieter inside the castle)
    mixTarget: 1,
    unlocked: false,
    ctx: null,
  });

  A.init = function () {
    for (const id in A.TRACKS) {
      const el = new Audio();
      el.src = A.TRACKS[id];
      el.loop = true;
      el.preload = 'auto';
      el.volume = 0;
      A.els[id] = el;
    }
    try {
      const s = JSON.parse(localStorage.getItem('obsidianKingAudio') || '{}');
      if (typeof s.m === 'number') A.musicVol = s.m;
      if (typeof s.s === 'number') A.sfxVol = s.s;
      if (typeof s.x === 'boolean') A.muted = s.x;
    } catch (e) { /* ignore */ }
  };
  A.save = function () {
    try { localStorage.setItem('obsidianKingAudio', JSON.stringify({ m: A.musicVol, s: A.sfxVol, x: A.muted })); } catch (e) { /* ignore */ }
  };

  /* Called on the first key press / click (browser autoplay policy). */
  A.unlock = function () {
    A.unlocked = true;
    if (!A.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        A.ctx = new AC();
        A.out = A.ctx.createGain();
        A.out.connect(A.ctx.destination);
        // shared noise buffer
        const len = A.ctx.sampleRate;
        A.noiseBuf = A.ctx.createBuffer(1, len, A.ctx.sampleRate);
        const d = A.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      }
    }
    if (A.ctx && A.ctx.state === 'suspended') A.ctx.resume();
    if (A.cur) A._play(A.cur);
  };

  A._play = function (id) {
    const el = A.els[id];
    if (!el || !A.unlocked) return;
    const p = el.play();
    if (p && p.catch) p.catch(function () { /* will retry on next gesture */ });
  };

  /* Request a music track (or null for silence). mix = relative loudness. */
  A.music = function (id, mix) {
    A.want = id;
    if (mix !== undefined) A.mixTarget = mix;
  };

  A.update = function (dt) {
    A.mix += G.clamp(A.mixTarget - A.mix, -dt * 0.6, dt * 0.6);
    if (A.cur !== A.want) {
      A.level -= dt * 1.4; // fade the old track fully out first
      if (A.level <= 0) {
        A.level = 0;
        if (A.cur) { const old = A.els[A.cur]; old.pause(); old.currentTime = 0; }
        A.cur = A.want;
        if (A.cur) A._play(A.cur);
      }
    } else if (A.cur) {
      A.level = Math.min(1, A.level + dt * 0.9);
      const el = A.els[A.cur];
      if (el.paused && A.unlocked) A._play(A.cur);
    }
    for (const id in A.els) {
      const v = id === A.cur ? A.level * A.level * A.musicVol * A.mix * (A.muted ? 0 : 1) : 0;
      const el = A.els[id];
      if (Math.abs(el.volume - v) > 0.004) el.volume = G.clamp(v, 0, 1);
    }
  };

  /* ---------- synth helpers ---------- */
  let sv = 1; // per-call volume multiplier
  function tone(type, f0, f1, dur, vol, delay) {
    const c = A.ctx, t = c.currentTime + (delay || 0);
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol * sv, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(A.out);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, type, f0, f1, delay, q) {
    const c = A.ctx, t = c.currentTime + (delay || 0);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = A.noiseBuf; s.loop = true;
    f.type = type; f.Q.value = q || 1;
    f.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol * sv, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(A.out);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }
  const seq = (type, notes, step, dur, vol) => notes.forEach((n, i) => n && tone(type, n, n, dur, vol, i * step));

  /* ---------- the effect table (placeholders; set .file to replace) ---------- */
  A.SFX = {
    swing:      { file: null, synth() { noise(0.13, 0.22, 'bandpass', 1500, 380, 0, 1.4); tone('triangle', 520, 190, 0.1, 0.05); } },
    hit:        { file: null, synth() { noise(0.09, 0.3, 'lowpass', 2400, 500); tone('square', 230, 85, 0.1, 0.12); } },
    enemyDie:   { file: null, synth() { tone('square', 330, 55, 0.28, 0.14); noise(0.24, 0.2, 'lowpass', 1400, 200, 0.02); } },
    hurt:       { file: null, synth() { tone('sawtooth', 210, 70, 0.26, 0.2); noise(0.14, 0.25, 'lowpass', 1100, 300); } },
    step:       { file: null, synth() { noise(0.05, 0.07, 'lowpass', 520, 260); } },
    stepStone:  { file: null, synth() { noise(0.04, 0.07, 'bandpass', 1500, 900, 0, 2); } },
    roll:       { file: null, synth() { noise(0.2, 0.14, 'highpass', 700, 2600); } },
    door:       { file: null, synth() { noise(1.1, 0.4, 'lowpass', 240, 70); tone('square', 62, 44, 1.0, 0.12); tone('square', 90, 90, 0.08, 0.14, 1.0); } },
    gate:       { file: null, synth() { noise(2.2, 0.4, 'lowpass', 200, 90); for (let i = 0; i < 12; i++) tone('square', 95 + (i % 3) * 14, 70, 0.05, 0.1, i * 0.17); tone('sine', 60, 38, 0.5, 0.4, 2.1); } },
    gear:       { file: null, synth() { for (let i = 0; i < 6; i++) tone('square', 140 + i * 22, 100, 0.05, 0.1, i * 0.09); tone('triangle', 440, 880, 0.3, 0.08, 0.55); } },
    puzzle:     { file: null, synth() { seq('triangle', [660, 990], 0.07, 0.16, 0.14); } },
    puzzleOk:   { file: null, synth() { seq('triangle', [523, 659, 784, 1047, 1319], 0.09, 0.3, 0.14); } },
    error:      { file: null, synth() { seq('square', [160, 120], 0.12, 0.14, 0.1); } },
    crystal:    { file: null, synth() { tone('sine', 1320, 1320, 0.5, 0.14); tone('sine', 1980, 1975, 0.4, 0.07); tone('triangle', 660, 660, 0.3, 0.05); } },
    crystalOff: { file: null, synth() { tone('sine', 620, 440, 0.3, 0.1); } },
    pickup:     { file: null, synth() { seq('square', [880, 1320], 0.07, 0.1, 0.08); } },
    potion:     { file: null, synth() { tone('sine', 380, 900, 0.3, 0.16); tone('sine', 570, 1350, 0.3, 0.07, 0.05); } },
    chest:      { file: null, synth() { noise(0.12, 0.2, 'lowpass', 600, 200); seq('triangle', [523, 659, 784], 0.08, 0.18, 0.12); } },
    blip:       { file: null, synth(p) { tone('square', p || 440, p || 440, 0.03, 0.035); } },
    ui:         { file: null, synth() { tone('triangle', 720, 720, 0.06, 0.1); } },
    uiOk:       { file: null, synth() { seq('triangle', [660, 990], 0.05, 0.1, 0.1); } },
    bossSwing:  { file: null, synth() { noise(0.34, 0.4, 'bandpass', 700, 130, 0, 1.2); tone('sawtooth', 150, 48, 0.3, 0.14); } },
    bossSlam:   { file: null, synth() { tone('sine', 95, 28, 0.55, 0.6); noise(0.45, 0.45, 'lowpass', 420, 60); } },
    bossMagic:  { file: null, synth() { tone('sine', 980, 300, 0.32, 0.12); tone('triangle', 1470, 450, 0.32, 0.06); noise(0.2, 0.08, 'highpass', 3000, 1200); } },
    bossCharge: { file: null, synth() { tone('sawtooth', 70, 420, 1.3, 0.12); tone('sine', 140, 840, 1.3, 0.08); noise(1.3, 0.12, 'bandpass', 300, 2400, 0, 3); } },
    bossRoar:   { file: null, synth() { tone('sawtooth', 120, 52, 0.9, 0.25); tone('square', 61, 40, 0.9, 0.14); noise(0.8, 0.3, 'lowpass', 900, 150); } },
    erupt:      { file: null, synth() { noise(0.4, 0.35, 'lowpass', 1200, 90); tone('sine', 180, 50, 0.3, 0.3); } },
    orb:        { file: null, synth() { tone('sine', 700, 420, 0.16, 0.08); } },
    guardian:   { file: null, synth() { tone('sine', 80, 32, 0.5, 0.55); noise(0.5, 0.4, 'lowpass', 500, 80); } },
    rumble:     { file: null, synth() { noise(1.6, 0.35, 'lowpass', 160, 60); } },
    heal:       { file: null, synth() { seq('sine', [523, 784, 1047], 0.07, 0.2, 0.1); } },
    gameover:   { file: null, synth() { seq('triangle', [392, 349, 311, 262, 196], 0.26, 0.5, 0.16); tone('sine', 98, 60, 1.6, 0.25, 1.1); } },
    victory:    { file: null, synth() {
      seq('square', [523, 523, 523, 659, 784, 0, 659, 784, 1047], 0.13, 0.2, 0.09);
      seq('triangle', [262, 0, 0, 330, 392, 0, 330, 392, 523], 0.13, 0.26, 0.12);
      [523, 659, 784, 1047].forEach((n) => tone('triangle', n, n, 1.6, 0.08, 1.25));
    } },
  };

  const fileCache = {};
  A.sfx = function (name, arg, vol) {
    if (A.muted || !A.unlocked) return;
    const def = A.SFX[name];
    if (!def) return;
    const v = A.sfxVol * (vol === undefined ? 1 : vol);
    if (v <= 0.001) return;
    if (def.file) {
      const base = fileCache[name] || (fileCache[name] = new Audio(def.file));
      const el = base.cloneNode();
      el.volume = G.clamp(v, 0, 1);
      el.play().catch(function () {});
      return;
    }
    if (!A.ctx) return;
    try {
      A.out.gain.value = A.sfxVol;
      sv = vol === undefined ? 1 : vol;
      def.synth(arg);
    } catch (e) { /* audio hiccups must never break the game */ }
  };
})();
