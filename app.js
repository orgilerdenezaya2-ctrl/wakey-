/* Wakey: challenge alarm clock. Plain JS, no build step. */
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad2 = n => String(n).padStart(2, '0');
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clone = o => JSON.parse(JSON.stringify(o));
const uid = () => Math.random().toString(36).slice(2, 9);
const dkey = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const today = () => dkey(new Date());
const parseKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const DAYN = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const WEEK = [1, 2, 3, 4, 5, 6, 0];

const NATIVE = window.WakeyNative || null;
/* ---------- data ---------- */
const PALETTES = [
  { id: 'velvet', name: 'Velvet Rose', b1: '#0e080d', b2: '#4a1838', ac: '#f4b8cc', card: '#1b0f19', card2: '#2b1528' },
  { id: 'bordeaux', name: 'Bordeaux Night', b1: '#0e080c', b2: '#5a1a44', ac: '#e0b45c', card: '#1b0f18', card2: '#2b1526' },
  { id: 'cherry', name: 'Midnight Cherry', b1: '#0c070b', b2: '#6b1a3c', ac: '#c9ccd3', card: '#1a0d16', card2: '#2a1222' },
  { id: 'merlot', name: 'Merlot Ember', b1: '#0e090b', b2: '#521a36', ac: '#c8794a', card: '#1b0f15', card2: '#2b1521' },
  { id: 'plum', name: 'Plum Noir', b1: '#0c090d', b2: '#3e1840', ac: '#c3b1e1', card: '#180f19', card2: '#271628' },
  { id: 'golden', name: 'Golden Hour', b1: '#0e0a0b', b2: '#6b2150', ac: '#ffcf7a', card: '#1c1116', card2: '#2e1a24', unlock: 7 },
]
const FONTS = ['Fredoka', 'Nunito', 'Baloo 2', 'Quicksand', 'Comfortaa'];
const MASCOTS = (window.BlackCat ? window.BlackCat.LIST : []).map(c => [c.id, c.name]).concat((window.CatArt ? window.CatArt.LIST : []).map(c => [c.id, c.name]));
const IS_BLACK = id => !!window.BlackCat && window.BlackCat.LIST.some(c => c.id === id);
const OLD_CAT = { grey: 'mochi', black: 'luna', tabby: 'biscuit', white: 'snowball' };
const SOUNDS = [['smoke', 'Smoke alarm'], ['klaxon', 'Klaxon horn'], ['panic', 'Panic siren'], ['buzzer', 'Game-show buzzer'], ['chaos', 'Chaos beeps'], ['radar', 'Hard radar'], ['digital', 'Digital beep']];
/* Objects the offline detector (COCO-SSD) can recognise, bedroom-friendly only */
const OBJECTS = [['bottle', 'Water bottle', 1], ['cup', 'Cup or mug', 1], ['laptop', 'Laptop', 1], ['keyboard', 'Keyboard', 1], ['mouse', 'Computer mouse', 1], ['book', 'Book', 1], ['chair', 'Chair', 1], ['sports ball', 'Ball', 1], ['teddy bear', 'Teddy bear', 1], ['backpack', 'Backpack', 1], ['clock', 'Clock', 0], ['scissors', 'Scissors (hard)', 0], ['toothbrush', 'Toothbrush (hard)', 0], ['handbag', 'Bag (hard)', 0], ['tie', 'Tie (hard)', 0], ['hair drier', 'Hair dryer', 0], ['vase', 'Vase', 0], ['suitcase', 'Suitcase', 0], ['tennis racket', 'Racket', 0], ['wine glass', 'Drinking glass', 0], ['cell phone', 'Another phone', 0], ['dining table', 'Desk or table', 0]];
const TYPES = { math: 'Math', qr: 'QR / barcode', squats: 'Squats', poses: 'Poses' };
const TYPE_NAMES = { ...TYPES, photo: 'Photo hunt' };
const BUILTIN_TPL = [
  { id: 'b6', name: 'Math + QR', challenges: [{ type: 'math', n: 10, level: 3 }, { type: 'qr', codes: [] }] },
  { id: 'b7', name: 'Math + squats', challenges: [{ type: 'math', n: 10, level: 3 }, { type: 'squats', n: 5 }] },
  { id: 'b1', name: 'Gentle start', challenges: [{ type: 'math', n: 5, level: 1 }] },
  { id: 'b2', name: 'Brain + body', challenges: [{ type: 'math', n: 10, level: 3 }, { type: 'squats', n: 5 }] },
  { id: 'b3', name: 'Quiet bedroom', challenges: [{ type: 'math', n: 10, level: 4 }, { type: 'poses', n: 5 }, { type: 'qr', codes: [] }] },
  { id: 'b4', name: 'Full wake', challenges: [{ type: 'math', n: 15, level: 3 }, { type: 'qr', codes: [] }, { type: 'squats', n: 5 }, { type: 'poses', n: 6 }] },
  { id: 'b5', name: 'Hardcore', challenges: [{ type: 'math', n: 20, level: 5 }, { type: 'squats', n: 10 }, { type: 'poses', n: 10 }, { type: 'qr', codes: [] }] },
];
const LEVELS = ['', '1-digit + −', '2-digit + −', '× ÷ up to 10', 'Mixed (7×8−12)', '2-digit × 1-digit'];
const BADGES = [
  { id: 'first', name: 'First wake', test: (s, st) => st.wakes >= 1 },
  { id: 's3', name: '3-day streak', test: s => s.best >= 3 },
  { id: 's7', name: '7 days: new palette', test: s => s.best >= 7 },
  { id: 's14', name: '2 weeks', test: s => s.best >= 14 },
  { id: 's30', name: '30 days', test: s => s.best >= 30 },
  { id: 's100', name: '100 days', test: s => s.best >= 100 },
  { id: 'math', name: '100 problems', test: (s, st) => st.problems >= 100 },
  { id: 'squat', name: '50 squats', test: (s, st) => st.squats >= 50 },
  { id: 'pose', name: '50 poses', test: (s, st) => st.poses >= 50 },
  { id: 'scan', name: '20 scans', test: (s, st) => st.scans >= 20 },
  { id: 'early', name: 'Early bird', test: (s, st) => st.early >= 1 },
];

const DEF = {
  v: 1,
  settings: {
    palette: 'velvet', font: 'Fredoka', mascot: 'noir', keepAwake: false, escalate: true,
    sound: 'smoke', maxVol: 100, ramp: 30, vibrate: true, silence: 20, silenceExtend: true,
    snooze: false, snoozeMin: 1, order: 'random', leavePenalty: true, leaveType: 'random',
    camMode: 'auto', holdSec: 3, poseSet: 'upper', squatDepth: 'normal', recordWake: true, recordMax: '2', recordSound: 'mic',
    chalMode: 'light', chalLight: 85, sunrise: true, flash: true,
    checks: true, checkCount: 5, checkWindow: 15, checkAnswer: 60,
    celebrate: true, objects: Object.fromEntries(OBJECTS.map(o => [o[0], !!o[2]])),
  },
  alarms: [], templates: [], qr: [], history: {}, daily: {}, faults: {},
  stats: { problems: 0, squats: 0, poses: 0, photos: 0, scans: 0, wakes: 0, early: 0 },
  badges: {}, session: null, checks: null, fired: {},
};
let S;
function load() {
  try { S = JSON.parse(localStorage.getItem('wakey-v1')) || null; } catch (e) { S = null; }
  if (!S) S = clone(DEF);
  S.settings = Object.assign(clone(DEF.settings), S.settings);
  S.settings.objects = Object.assign(clone(DEF.settings.objects), S.settings.objects);
  for (const k of Object.keys(DEF)) if (S[k] === undefined) S[k] = clone(DEF[k]);
  S.stats = Object.assign(clone(DEF.stats), S.stats);
  if (OLD_CAT[S.settings.mascot]) S.settings.mascot = OLD_CAT[S.settings.mascot];
  if (!MASCOTS.some(m => m[0] === S.settings.mascot)) S.settings.mascot = 'noir';
  if ((S.v || 1) < 2) { S.v = 2; S.settings.silenceExtend = true; S.settings.silence = Math.max(S.settings.silence, 20); S.settings.maxVol = 100; }
  if (S.v < 3) { S.v = 3; S.settings.objects = clone(DEF.settings.objects); }
  if (S.v < 5) { S.v = 5; S.settings.palette = 'velvet'; }
  if (S.v < 6) { S.v = 6; S.settings.mascot = 'noir'; }
  // v7: the 1.8 Android app failed to open on 15 Dec (a file was missing). That morning counts as won.
  if (S.v < 7) { S.v = 7; S.faults['2026-12-15'] = true; if (S.history['2026-12-15'] !== 'win' && dkey(new Date()) >= '2026-12-15') S.history['2026-12-15'] = 'win'; if (S.checks && S.checks.date === '2026-12-15') S.checks.failed = false; }
  // v8: 17 Dec the ring screen stayed black (app problem) and the app was reinstalled, which can wipe history.
  // Restore 14-17 Dec as won so the streak continues.
  if (S.v < 8) { S.v = 8; const now = dkey(new Date()); for (const d of ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17']) if (d <= now) { S.faults[d] = true; S.history[d] = 'win'; } }
  // The emergency screen in index.html (shown when the app itself breaks) leaves a note: that day is safe.
  try { const f = JSON.parse(localStorage.getItem('wakey-fault') || 'null'); if (f && f.date) { S.faults[f.date] = true; if (f.won) S.history[f.date] = 'win'; localStorage.removeItem('wakey-fault'); } } catch (e) { }
  const okS = id => SOUNDS.some(x => x[0] === id);
  if (!okS(S.settings.sound)) S.settings.sound = 'smoke';
  S.alarms.forEach(a => { if (a.sound && !okS(a.sound)) a.sound = ''; });
  if (S.v < 4) { S.v = 4; S.alarms.forEach(a => { a.challenges = a.challenges.map(c => c.type === 'photo' ? { type: 'qr', codes: [] } : c); }); S.templates.forEach(t => { t.challenges = t.challenges.map(c => c.type === 'photo' ? { type: 'qr', codes: [] } : c); }); if (S.settings.leaveType === 'photo') S.settings.leaveType = 'random'; }
  if (S.session) S.session.steps = S.session.steps.map(st => st.type !== 'photo' ? st : S.qr.length ? { type: 'qr', total: Math.min(5, S.qr.length), codes: S.qr.slice(0, 5).map(q => q.id), done: 0 } : { type: 'math', total: 5, level: 3, done: 0 });
  if (!S.alarms.length && !S.seenIntro) {
    S.alarms.push({ id: uid(), time: '07:00', label: 'Morning', days: [1, 2, 3, 4, 5], enabled: true, sound: '', challenges: clone(BUILTIN_TPL.find(t => t.id === 'b3').challenges) });
    S.seenIntro = true;
  }
}
function save() { try { localStorage.setItem('wakey-v1', JSON.stringify(S)); } catch (e) { } if (NATIVE) { clearTimeout(save.t); save.t = setTimeout(syncNative, 150); } }
let lastSync = {};
function syncNative() {
  if (!NATIVE) return;
  try {
    const st = S.settings, out = {
      alarms: JSON.stringify(S.alarms.map(a => ({ id: a.id, time: a.time, days: a.days, enabled: a.enabled, sound: a.sound || '' }))),
      settings: JSON.stringify({ sound: st.sound, maxVol: st.maxVol, ramp: st.ramp, vibrate: st.vibrate }),
      checks: JSON.stringify(S.checks ? { times: S.checks.times.slice(S.checks.i), answer: st.checkAnswer } : {}),
      widget: JSON.stringify({ streak: streakInfo().count, line: moodLine(mood()), cat: S.settings.mascot, mood: mood() }),
      lock: String(!!S.session),
    };
    if (out.settings !== lastSync.settings) NATIVE.setSettings(out.settings);
    if (out.alarms !== lastSync.alarms) NATIVE.setAlarms(out.alarms);
    if (out.checks !== lastSync.checks) NATIVE.setChecks(out.checks);
    if (out.widget !== lastSync.widget) NATIVE.updateWidgets(out.widget);
    if (out.lock !== lastSync.lock) NATIVE.setLock(!!S.session);
    lastSync = out;
  } catch (e) { }
}
const set = () => S.settings;
function bump(k, n = 1) { S.stats[k] = (S.stats[k] || 0) + n; const d = S.daily[today()] ||= {}; d[k] = (d[k] || 0) + n; }

/* ---------- theme ---------- */
function applyTheme() {
  const p = PALETTES.find(x => x.id === set().palette) || PALETTES[0];
  const r = document.documentElement.style;
  r.setProperty('--b1', p.b1); r.setProperty('--b2', p.b2); r.setProperty('--ac', p.ac);
  r.setProperty('--card', p.card); r.setProperty('--card2', p.card2);
  r.setProperty('--font', `'${set().font}'`);
  const m = $('meta[name=theme-color]'); if (m) m.content = p.b1;
}

/* ---------- art ---------- */
function catSVG(v = set().mascot, mood = 'sleepy', cls = 'cat') { if (IS_BLACK(v)) return window.BlackCat.svg(v, mood, cls); if (window.CatArt) return window.CatArt.svg(v, mood, cls); return `<img class="${cls}" src="icons/icon.svg" alt="">`; }
function logoSVG(cls = 'logo') { return window.BlackCat ? window.BlackCat.logo('noir', cls) : `<img class="${cls}" src="icons/icon.svg" alt="Wakey">`; }
const IC = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M5 3L2 6M19 3l3 3"/></svg>',
  flame: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-4-1-6 1-9z"/></svg>',
  grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/></svg>',
  math: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 4v6M3 7h6M15 7h6M4 16l4 4M8 16l-4 4M15 16h6M15 20h6"/></svg>',
  photo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="4"/></svg>',
  squats: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="4" r="2"/><path d="M12 7v6l-5 2 2 6M12 13l5 2-2 6M6 10h12"/></svg>',
  poses: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="4" r="2"/><path d="M4 3l8 5 8-5M12 8v7l-4 7M12 15l4 7"/></svg>',
  qr: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM18 18h3v3M14 21h1"/></svg>',
  bolt: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z"/></svg>',
};
function badgeSVG(id) {
  const n = { first: '1', s3: '3', s7: '7', s14: '14', s30: '30', s100: '100', math: '+', squat: 'S', pose: 'P', photo: 'C', scan: 'Q', early: 'E' }[id] || '★';
  return `<svg viewBox="0 0 60 60"><path d="M30 3l7 6 9-1 3 9 7 6-4 8 2 9-9 3-4 8-9-2-8 4-6-7-9-2 1-9-5-8 6-6 1-9 9 0z" fill="var(--ac)"/><circle cx="30" cy="30" r="17" fill="var(--b2)"/><text x="30" y="36" text-anchor="middle" font-size="${n.length > 2 ? 13 : 17}" font-weight="700" fill="var(--ac)" font-family="inherit">${n}</text></svg>`;
}

/* ---------- sound ---------- */
const Snd = {
  ctx: null, master: null, mute: null, bus: null, timer: null, playing: false, next: 0, pat: null, vibT: null, muted: false,
  init() {
    try {
      if (!this.ctx) {
        const C = window.AudioContext || window.webkitAudioContext; this.ctx = new C();
        this.master = this.ctx.createGain(); this.master.gain.value = 0.0001; this.mute = this.ctx.createGain();
        this.mute.connect(this.master); this.master.connect(this.ctx.destination); this.bus = this.mute;
        const comp = this.ctx.createDynamicsCompressor(); comp.connect(this.ctx.destination);
        this.fx = this.ctx.createGain(); this.fx.gain.value = 0.6; this.fx.connect(comp);
      }
      if (this.ctx.state !== 'running') this.ctx.resume();
    } catch (e) { }
    return this.ready();
  },
  ready() { return !!NATIVE || (!!this.ctx && this.ctx.state === 'running'); },
  tone(t, f, d, type = 'sine', v = .5, out = this.bus, a = .005) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + Math.max(a, d - .02)); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + d + .05); return o;
  },
  mf: m => 440 * Math.pow(2, (m - 69) / 12),
  PAT: {
    smoke(t) { for (let i = 0; i < 4; i++) { const s = t + i * .26; Snd.tone(s, 3150, .18, 'square', .45); Snd.tone(s, 3290, .18, 'square', .3); } return 1.5; },
    klaxon(t) { for (let i = 0; i < 2; i++) { const s = t + i * .55; Snd.tone(s, 420, .42, 'sawtooth', .45); Snd.tone(s, 446, .42, 'sawtooth', .45); Snd.tone(s, 893, .42, 'square', .25); } return 1.15; },
    panic(t) { for (let i = 0; i < 10; i++) Snd.tone(t + i * .12, i % 2 ? 2400 : 1800, .11, 'square', .4); return 1.2; },
    buzzer(t) { Snd.tone(t, 150, .9, 'sawtooth', .55); Snd.tone(t, 157, .9, 'sawtooth', .55); for (let i = 0; i < 6; i++) Snd.tone(t + i * .15, 2500, .07, 'square', .3); return 1.15; },
    chaos(t) { for (let i = 0; i < 12; i++) Snd.tone(t + i * .085, 1100 + Math.random() * 2400, .07, Math.random() < .5 ? 'square' : 'sawtooth', .4); return 1.05; },
    radar(t) { for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) { const s = t + r * .55 + i * .11; Snd.tone(s, 1318, .08, 'square', .45); Snd.tone(s, 2637, .07, 'square', .3); } return 1.25; },
    digital(t) { for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) Snd.tone(t + r * .5 + i * .1, 2048, .06, 'square', .5); return 1.1; },
    harsh(t, out) { for (let i = 0; i < 6; i++) Snd.tone(t + i * .2, i % 2 ? 3600 : 2900, .1, 'square', .35, out); return 1.2; },
  },
  start(id, quick = false) {
    if (NATIVE) { this.init(); try { NATIVE.ringStart(id || '', !!quick); } catch (e) { } this.playing = true; this.muted = false; return true; }
    if (!this.init()) return false;
    this.stop(true);
    const st = set(), c = this.ctx, now = c.currentTime, vol = Math.max(.05, st.maxVol / 100), ramp = Math.max(1, st.ramp);
    this.master.gain.cancelScheduledValues(now);
    if (quick) this.master.gain.setValueAtTime(vol, now);
    else { const n = 64, curve = new Float32Array(n); for (let i = 0; i < n; i++) curve[i] = .003 + (vol - .003) * Math.pow(i / (n - 1), 2.2); this.master.gain.setValueCurveAtTime(curve, now, ramp); }
    this.mute.gain.setValueAtTime(1, now); this.muted = false;
    this.layer = c.createGain(); this.layer.gain.value = 0; this.layer.connect(this.mute);
    if (st.escalate) { const t0 = now + (quick ? 5 : ramp); this.layer.gain.setValueAtTime(0, t0); this.layer.gain.linearRampToValueAtTime(1, t0 + 20); }
    this.pat = this.PAT[id] || this.PAT.smoke; this.next = now + .05; this.nextL = now + (quick ? 5 : ramp); this.playing = true;
    const loop = () => {
      if (!this.playing) return; const h = this.ctx.currentTime + 1.8;
      while (this.next < h) this.next += this.pat(this.next);
      if (st.escalate) while (this.nextL < h) this.nextL += this.PAT.harsh(this.nextL + .6, this.layer);
    };
    loop(); this.timer = setInterval(loop, 250);
    if (st.vibrate && navigator.vibrate) { const vib = () => { if (!this.muted) try { navigator.vibrate([700, 300, 700]); } catch (e) { } }; vib(); this.vibT = setInterval(vib, 1800); }
    return true;
  },
  meow() {
    if (!this.init()) return; const c = this.ctx, t = c.currentTime, k = .85 + Math.random() * .35;
    const o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = 'sawtooth'; o2.type = 'triangle';
    [[o, 1], [o2, 2]].forEach(([x, m]) => { x.frequency.setValueAtTime(430 * k * m, t); x.frequency.linearRampToValueAtTime(760 * k * m, t + .16); x.frequency.linearRampToValueAtTime(520 * k * m, t + .6); });
    f.type = 'bandpass'; f.Q.value = 3; f.frequency.setValueAtTime(800, t); f.frequency.linearRampToValueAtTime(1900, t + .18); f.frequency.linearRampToValueAtTime(900, t + .6);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.9, t + .06); g.gain.setValueAtTime(.8, t + .4); g.gain.exponentialRampToValueAtTime(.0001, t + .65);
    o.connect(f); o2.connect(f); f.connect(g); g.connect(this.fx); o.start(t); o2.start(t); o.stop(t + .7); o2.stop(t + .7);
  },
  purr(d = 1.8) {
    if (!this.init()) return; const c = this.ctx, t = c.currentTime, n = c.sampleRate * d, buf = c.createBuffer(1, n, c.sampleRate), ch = buf.getChannelData(0);
    for (let i = 0; i < n; i++) ch[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(), lp = c.createBiquadFilter(), am = c.createGain(), lfo = c.createOscillator(), lg = c.createGain(), g = c.createGain();
    src.buffer = buf; lp.type = 'lowpass'; lp.frequency.value = 260; lfo.frequency.value = 24; lg.gain.value = .5; am.gain.value = .5;
    lfo.connect(lg); lg.connect(am.gain); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(2.2, t + .25); g.gain.setValueAtTime(2.2, t + d - .3); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    src.connect(lp); lp.connect(am); am.connect(g); g.connect(this.fx); src.start(t); lfo.start(t); src.stop(t + d); lfo.stop(t + d);
  },
  setMute(m) {
    if (NATIVE) { if (this.muted !== m) { this.muted = m; try { NATIVE.ringMute(m); } catch (e) { } } return; }
    if (!this.ctx || this.muted === m) return; this.muted = m;
    const t = this.ctx.currentTime; this.mute.gain.cancelScheduledValues(t); this.mute.gain.setTargetAtTime(m ? 0 : 1, t, .08);
    if (m) try { navigator.vibrate && navigator.vibrate(0); } catch (e) { }
  },
  stop(keep) {
    if (NATIVE) { this.playing = false; this.muted = false; if (!keep) try { NATIVE.ringStop(); } catch (e) { } return; }
    this.playing = false; clearInterval(this.timer); clearInterval(this.vibT);
    try { navigator.vibrate && navigator.vibrate(0); } catch (e) { }
    if (this.ctx && !keep) { const t = this.ctx.currentTime; this.master.gain.cancelScheduledValues(t); this.master.gain.setTargetAtTime(.0001, t, .05); }
  },
  preview(id) { if (!this.init()) return; const t = this.ctx.currentTime; const g = this.ctx.createGain(); g.gain.value = set().maxVol / 100 * .8; g.connect(this.ctx.destination); const ob = this.bus; this.bus = g; const P = this.PAT[id] || this.PAT.smoke; let x = t + .03; x += P(x); P(x); this.bus = ob; },
  cheer() { if (!this.init() || !set().celebrate) return; const t = this.ctx.currentTime; [72, 76, 79, 84, 88].forEach((m, i) => { this.tone(t + i * .08, this.mf(m), .4, 'triangle', .5, this.fx); }); this.tone(t + .45, this.mf(96), .6, 'sine', .3, this.fx); },
  ding() { if (!this.init()) return; const t = this.ctx.currentTime; this.tone(t, this.mf(84), .25, 'triangle', .4, this.fx); this.tone(t + .07, this.mf(91), .3, 'triangle', .35, this.fx); },
  buzz() { if (!this.init()) return; const t = this.ctx.currentTime; this.tone(t, 160, .2, 'square', .25, this.fx); try { navigator.vibrate && navigator.vibrate(120); } catch (e) { } },
  chime() { if (!this.init()) return; const t = this.ctx.currentTime; [79, 84, 79, 84].forEach((m, i) => this.tone(t + i * .25, this.mf(m), .5, 'sine', .5, this.fx)); try { navigator.vibrate && navigator.vibrate([300, 150, 300]); } catch (e) { } },
};

/* ---------- wake lock ---------- */
let wakeLock = null;
async function keepAwake() {
  if (!set().keepAwake && !S.session && !S.checks) { try { wakeLock && wakeLock.release(); } catch (e) { } wakeLock = null; return; }
  if (wakeLock || !navigator.wakeLock) return;
  try { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } catch (e) { }
}

/* ---------- streak ---------- */
function scheduledOn(d) { const w = d.getDay(); return S.alarms.some(a => a.enabled && (!a.days.length || a.days.includes(w))); }
function streakInfo() {
  const h = S.history, keys = Object.keys(h).sort(), marks = {};
  let count = 0, best = 0, miss = 0, last = null;
  if (keys.length) {
    const end = today();
    for (let d = parseKey(keys[0]); dkey(d) <= end; d.setDate(d.getDate() + 1)) {
      const k = dkey(d), r = h[k];
      if (k === end && r !== 'win' && r !== 'fail') break;
      if (!r && !scheduledOn(d)) continue;
      if (r === 'win') { count++; miss = 0; marks[k] = 'win'; }
      else { miss++; if (miss === 1 && count > 0) marks[k] = 'freeze'; else { count = 0; marks[k] = 'miss'; } }
      last = marks[k]; best = Math.max(best, count);
    }
  }
  return { count, best, marks, last, todayWin: h[today()] === 'win' };
}
function mood() {
  const s = streakInfo();
  if (s.last === 'miss' || s.last === 'freeze') return 'sad';
  if (s.count >= 7) return 'excited';
  if (s.todayWin) return 'happy';
  return 'sleepy';
}
function moodLine(m) { return { sad: 'I missed you this morning…', excited: 'We are on fire!', happy: 'Great morning! See you tomorrow.', sleepy: 'Zzz… wake me when it rings.' }[m]; }
function checkBadges() {
  const s = streakInfo(), got = [];
  for (const b of BADGES) if (!S.badges[b.id] && b.test(s, S.stats)) { S.badges[b.id] = today(); got.push(b); }
  if (got.length) save(); return got;
}
function markResult(date, ok) {
  if (!ok && S.faults && S.faults[date]) ok = true; // app problems never cost a streak
  if (ok) S.history[date] = 'win'; else if (S.history[date] !== 'win') S.history[date] = 'fail';
  save();
}

/* ---------- time helpers ---------- */
function nextFire(a, from = new Date()) {
  const [h, m] = a.time.split(':').map(Number);
  for (let i = 0; i < 8; i++) {
    const d = new Date(from); d.setDate(d.getDate() + i); d.setHours(h, m, 0, 0);
    if (d <= from) continue;
    if (!a.days.length || a.days.includes(d.getDay())) return d;
  }
  return null;
}
function nextAlarm() {
  let best = null;
  for (const a of S.alarms) if (a.enabled) { const d = nextFire(a); if (d && (!best || d < best.d)) best = { a, d }; }
  return best;
}
function untilText(d) {
  const ms = d - Date.now(), mins = Math.max(0, Math.ceil(ms / 60000)), h = Math.floor(mins / 60), m = mins % 60;
  return h ? `${h} h ${m} min` : `${m} min`;
}
function daysText(days) {
  if (!days.length) return 'Once';
  if (days.length === 7) return 'Every day';
  const s = [...days].sort().join();
  if (s === '1,2,3,4,5') return 'Weekdays';
  if (s === '0,6') return 'Weekend';
  return WEEK.filter(d => days.includes(d)).map(d => DAYN[d]).join(' ');
}

/* ---------- views ---------- */
let TAB = 'home';
function render() {
  applyTheme();
  const app = $('#app');
  const s = streakInfo();
  const view = { home: viewHome, streak: viewStreak, widgets: viewWidgets, settings: viewSettings }[TAB]();
  app.innerHTML = `<header class="top">${logoSVG()}<h1>Wakey</h1><button class="pill" data-a="tab" data-v="streak">${IC.flame}${s.count}</button><button class="pet" id="pet" data-a="pet" aria-label="Pet the cat">${catSVG(set().mascot, petMood(), 'petcat')}<span class="bubble" id="bubble"></span></button></header>${view}
<nav>${[['home', 'Alarms', IC.home], ['streak', 'Streak', IC.flame], ['widgets', 'Widgets', IC.grid], ['settings', 'Settings', IC.gear]].map(([k, n, i]) => `<button data-a="tab" data-v="${k}" class="${TAB === k ? 'on' : ''}">${i}${n}</button>`).join('')}</nav>
`;
  armBanner();
}
function nextHTML() {
  const nx = nextAlarm();
  return nx ? `${IC.bolt.replace('<svg', '<svg width="20" height="20" style="color:var(--ac);flex:none"')}<span>Next alarm rings in <b>${untilText(nx.d)}</b></span>` : `<span>No alarm on</span>`;
}
function viewHome() {
  const st = set(), n = new Date(), nx = nextAlarm();
  const alarms = [...S.alarms].sort((a, b) => a.time.localeCompare(b.time));
  return `${updBannerHTML()}<div class="nextline" id="nxt">${nextHTML()}</div>
<div class="row" style="padding:6px 2px"><div class="lb">Keep screen on<small>Alarms only ring while Wakey is open. Leave it open and charging.</small></div><label class="sw"><input type="checkbox" data-s="keepAwake" ${st.keepAwake ? 'checked' : ''}><span></span></label></div>
<div class="sec"><h2>Your alarms</h2><button class="btn sm ac" data-a="new">+ New alarm</button></div>
${alarms.length ? alarms.map(a => `<div class="card alarm ${a.enabled ? '' : 'off'}">
<button style="text-align:left;display:flex;gap:12px;align-items:center;flex:1" data-a="edit" data-v="${a.id}"><span class="t">${a.time}</span><span class="meta"><b>${esc(a.label || 'Alarm')}</b>${daysText(a.days)}<span class="chips">${a.challenges.map(c => `<span class="chip">${chalShort(c)}</span>`).join('')}</span></span></button>
<label class="sw"><input type="checkbox" data-a2="toggle" data-v="${a.id}" ${a.enabled ? 'checked' : ''} aria-label="Alarm on"><span></span></label></div>`).join('')
      : `<div class="empty">${catSVG(st.mascot, 'sleepy')}<p>No alarms yet. Tap + to make one.</p></div>`}`;
}
function chalShort(c) {
  if (c.type === 'math') return `${c.n} math L${c.level}`;
  if (c.type === 'qr') return `${(c.codes || []).length} scans`;
  return `${c.n} ${TYPES[c.type].toLowerCase()}`;
}
function viewStreak() {
  const s = streakInfo(), m = mood(), n = new Date();
  const first = new Date(n.getFullYear(), n.getMonth(), 1), off = (first.getDay() + 6) % 7, dim = new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate();
  let cal = WEEK.map(d => `<div class="h">${DAYN[d]}</div>`).join('') + '<div class="d blank"></div>'.repeat(off);
  for (let i = 1; i <= dim; i++) { const k = dkey(new Date(n.getFullYear(), n.getMonth(), i)); cal += `<div class="d ${s.marks[k] || ''} ${k === today() ? 'today' : ''}">${i}</div>`; }
  const gold = PALETTES.find(p => p.unlock);
  return `<section class="streakhero"><div><div class="n">${s.count}</div><div>day streak</div><div style="color:var(--mut);font-size:14px">Best: ${s.best} · ${s.last === 'freeze' ? 'Freeze used! Win tomorrow or it resets.' : 'Win = no snooze + all awake checks'}</div></div>${catSVG(set().mascot, m)}</section>
<p class="note" style="text-align:center">${moodLine(m)}</p>
<div class="sec"><h2>${n.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</h2></div>
<div class="card"><div class="cal">${cal}</div><div class="legend"><span><i style="background:var(--ac)"></i>Win</span><span><i style="background:#3c5a8a"></i>Freeze (1 miss)</span><span><i style="background:#3b1016"></i>Reset</span></div></div>
<div class="tip">${IC.shield.replace('<svg', '<svg width="28" height="28" style="color:#7fa6e0;flex:none"')}<span>Miss <b>one</b> day and your streak freezes. Miss <b>two in a row</b> and it goes back to 0.</span></div>
<div class="sec"><h2>Badges</h2><span style="color:var(--mut);font-size:14px">${Object.keys(S.badges).length}/${BADGES.length}</span></div>
<div class="badges">${BADGES.map(b => `<div class="badge ${S.badges[b.id] ? 'got' : ''}">${badgeSVG(b.id)}${b.name}</div>`).join('')}</div>
<div class="sec"><h2>Totals</h2></div>
<div class="card">${[['wakes', 'Alarms beaten'], ['problems', 'Math problems'], ['squats', 'Squats'], ['poses', 'Poses held'], ['scans', 'Codes scanned']].map(([k, l]) => `<div class="row"><span class="lb">${l}</span><b>${S.stats[k] || 0}</b></div>`).join('')}</div>
<p class="note">${gold.name} palette ${s.best >= 7 ? 'is unlocked! Find it in Settings.' : `unlocks at a 7-day streak (${s.best}/7).`}</p>`;
}
function weekMarks() {
  const s = streakInfo(), n = new Date(), mon = new Date(n); mon.setDate(n.getDate() - (n.getDay() + 6) % 7);
  return WEEK.map((_, i) => { const d = new Date(mon); d.setDate(mon.getDate() + i); return { l: DAYN[d.getDay()], c: s.marks[dkey(d)] || '' }; });
}
function viewWidgets() {
  const s = streakInfo(), nx = nextAlarm(), n = new Date(), d = S.daily[today()] || {}, m = mood();
  const wk = weekMarks().map(x => `<span><i class="${x.c}"></i>${x.l}</span>`).join('');
  return `<p class="note">These are the home-screen widgets. On the web you see them here. In the Android app you can put them on your real home screen.</p>
<div class="phone">
<div class="wg w4"><div class="lbl">Big clock</div><div class="v" style="font-size:56px">${pad2(n.getHours())}:${pad2(n.getMinutes())}</div><div class="lbl">${n.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })}</div></div>
<div class="wg w2"><div class="lbl">Next alarm</div><div class="v ac">${nx ? nx.a.time : '--:--'}</div><div class="lbl">${nx ? 'in ' + untilText(nx.d) : 'no alarm on'}</div></div>
<div class="wg"><div class="lbl">Streak</div><div style="color:var(--ac);width:30px">${IC.flame}</div><div class="v">${s.count}</div></div>
<div class="wg" style="display:flex;flex-direction:column;justify-content:space-between"><div class="lbl">Quick toggle</div>${nx || S.alarms.length ? `<label class="sw" style="transform:scale(.9)"><input type="checkbox" data-a2="quick" ${S.alarms.some(a => a.enabled) ? 'checked' : ''}><span></span></label><div class="lbl">${S.alarms.some(a => a.enabled) ? 'Alarms on' : 'Alarms off'}</div>` : '<div class="lbl">No alarms</div>'}</div>
<div class="wg w2 h2" style="text-align:center">${catSVG(set().mascot, m)}<div class="lbl">${moodLine(m)}</div></div>
<div class="wg w2"><div class="lbl">Today</div><div style="font-size:14px;line-height:1.6">${d.problems || 0} problems<br>${d.squats || 0} squats · ${d.poses || 0} poses<br>${S.history[today()] === 'win' ? 'Morning won' : 'Not won yet'}</div></div>
<div class="wg w4"><div class="lbl">This week</div><div class="wk">${wk}</div></div>
</div>`;
}
const seg = (k, opts) => `<div class="seg">${opts.map(([v, l]) => `<button data-a="set" data-k="${k}" data-v="${v}" class="${String(set()[k]) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
const sw = (k, l, sub = '') => `<div class="row"><div class="lb">${l}${sub ? `<small>${sub}</small>` : ''}</div><label class="sw"><input type="checkbox" data-s="${k}" ${set()[k] ? 'checked' : ''}><span></span></label></div>`;
const range = (k, l, min, max, step, unit, sub = '') => `<div class="row" style="flex-wrap:wrap"><div class="lb">${l}${sub ? `<small>${sub}</small>` : ''}</div><b id="v-${k}">${set()[k]}${unit}</b><input type="range" data-s="${k}" data-u="${unit}" min="${min}" max="${max}" step="${step}" value="${set()[k]}"></div>`;
function phoneSetupHTML() {
  let st = {}; try { st = JSON.parse(NATIVE.setupStatus()); } catch (e) { }
  const row = (k, l, sub) => `<div class="row"><div class="lb">${l}<small>${sub}</small></div>${st[k] ? '<b style="color:var(--ac)">OK</b>' : `<button class="btn sm ac" data-a="setup" data-v="${k}">Fix</button>`}</div>`;
  return `<div class="sec"><h2>Phone setup</h2><button class="btn sm ghost" data-a="tab" data-v="settings">Refresh</button></div><div class="card">
${row('notifications', 'Notifications', 'Needed to ring when Wakey is closed')}
${row('exact', 'Exact alarms', 'Rings at the exact minute')}
${row('fullscreen', 'Full-screen alarm', 'Opens Wakey over the lock screen')}
${row('battery', 'Battery: unrestricted', 'Stops Samsung from killing Wakey at night')}
${row('guard', 'Block power off', st.guardInstalled ? 'Tap Fix > Installed apps > Wakey Guard > On. Greyed out? Wakey Guard App info > ⋮ > Allow restricted settings.' : 'Needs the small Wakey Guard add-on. Tap Fix to download it and install it.')}
<p class="note">While an alarm rings, the volume buttons and Back are blocked, and Wakey keeps the alarm volume at your max.</p></div>`;
}
function viewSettings() {
  const st = set(), s = streakInfo();
  return `<div class="sec"><h2>Look</h2></div>
<div class="card"><div class="lb" style="margin-bottom:8px">Palette</div><div class="pal">${PALETTES.map(p => `<button data-a="${p.unlock && s.best < p.unlock ? 'locked' : 'set'}" data-k="palette" data-v="${p.id}" class="${st.palette === p.id ? 'on' : ''}"><div class="bars"><i style="flex:45;background:${p.b1}"></i><i style="flex:45;background:${p.b2}"></i><i style="flex:10;background:${p.ac}"></i></div>${p.name}${p.unlock && s.best < p.unlock ? `<span class="lock">Unlocks at a ${p.unlock}-day streak</span>` : ''}</button>`).join('')}</div>
<div class="row"><div class="lb">Font</div><select data-s="font">${FONTS.map(f => `<option ${st.font === f ? 'selected' : ''} style="font-family:'${f}'">${f}</option>`).join('')}</select></div>
<div class="lb" style="margin:10px 0 8px">Mascot</div><div class="cats">${MASCOTS.map(([v, l]) => `<button data-a="set" data-k="mascot" data-v="${v}" class="${st.mascot === v ? 'on' : ''}">${catSVG(v, 'happy', '')}${l}</button>`).join('')}</div>
</div>

<div class="sec"><h2>Sound</h2></div>
<div class="card"><div class="row" style="flex-wrap:wrap"><div class="lb">Default sound<small>Tap play to hear it</small></div><select data-s="sound">${SOUNDS.map(([v, l]) => `<option value="${v}" ${st.sound === v ? 'selected' : ''}>${l}</option>`).join('')}</select><button class="btn sm ghost" data-a="preview">Play</button></div>
${range('maxVol', 'Max volume', 50, 100, 5, '%', 'Also turn your phone media volume up')}
${range('ramp', 'Volume ramp', 0, 60, 5, ' s', 'Starts almost silent, then gets loud fast. Turn phone media volume to max.')}
${sw('vibrate', 'Vibration')}
${range('silence', 'Quiet time while solving', 5, 20, 1, ' s', 'Then the sound comes back, solving or not')}
${sw('silenceExtend', 'Each correct answer adds more quiet time', 'Every right answer gives you another quiet period (max 60 s saved up)')}
${sw('escalate', 'Gets harsher after the ramp', 'Adds an extra screeching layer once it is at full volume')}
${sw('celebrate', 'Celebration sounds and confetti')}</div>

<div class="sec"><h2>Snooze and escape</h2></div>
<div class="card">${sw('snooze', 'Allow snooze', 'Using snooze means no streak win that day')}
${st.snooze ? range('snoozeMin', 'Snooze length', 1, 10, 1, ' min') : ''}
${sw('leavePenalty', 'Leaving the app adds a challenge')}
<div class="row" style="flex-wrap:wrap"><div class="lb">Extra challenge type</div>${seg('leaveType', [['random', 'Random'], ['math', 'Math'], ['qr', 'QR'], ['squats', 'Squats'], ['poses', 'Pose']])}</div>
<div class="row" style="flex-wrap:wrap"><div class="lb">Challenge order</div>${seg('order', [['random', 'Random'], ['fixed', 'As set']])}</div></div>

<div class="sec"><h2>Challenge screen light</h2></div>
<div class="card"><p class="note" style="margin-top:0">Bright light helps your body stop making sleep hormone (melatonin), so you wake up faster.</p>
<div class="row"><div class="lb">Challenge theme</div>${seg('chalMode', [['light', 'Light'], ['dark', 'Dark']])}</div>
${range('chalLight', 'Light intensity', 10, 100, 5, '%', 'How bright the challenge screen is')}
${sw('flash', 'Flash the screen while ringing', 'Bright white and burgundy flashes until you press Start')}
${sw('sunrise', 'Sunrise fade', 'Screen slowly gets brighter while ringing (when flash is off)')}
<div class="row"><button class="btn sm ghost" data-a="lightpreview">Preview for 3 s</button></div>
<p class="note">A web page can't change your phone's real brightness. The Android app can. For now, set your phone brightness high.</p></div>

<div class="sec"><h2>Awake checks</h2></div>
<div class="card">${sw('checks', 'Check I am really awake', 'Quick math questions after you turn the alarm off')}
${range('checkCount', 'Number of checks', 1, 8, 1, '')}
${range('checkWindow', 'Within', 5, 30, 1, ' min')}
${range('checkAnswer', 'Time to answer', 20, 120, 10, ' s', 'If time runs out the alarm rings again')}
<div class="row"><button class="btn sm ghost" data-a="testcheck">Try a check now</button></div></div>

<div class="sec"><h2>Camera challenges</h2></div>
<div class="card"><div class="row" style="flex-wrap:wrap"><div class="lb">Camera mode<small>Live is best. Take-photo mode works everywhere.</small></div>${seg('camMode', [['auto', 'Auto'], ['live', 'Live'], ['photo', 'Take photo']])}</div>
<div class="row" style="flex-wrap:wrap"><div class="lb">Pose type<small>Upper body = only face, shoulders and hands need to be seen. Quiet, no bending.</small></div>${seg('poseSet', [['upper', 'Upper body'], ['all', 'Plus full body']])}</div>
${range('holdSec', 'Hold each pose', 2, 6, 1, ' s')}
${sw('recordWake', 'Record my wake-up video', NATIVE ? 'Films you during squats and poses. Saved in DCIM/Wakey on your phone.' : 'Works in the Android app only.')}
${NATIVE ? '<div class="row"><button class="btn sm ghost" data-a="testvideo">Test video (5 s)</button></div>' : ''}
<div class="row" style="flex-wrap:wrap"><div class="lb">Video sound<small>The mic hears you and the alarm song.</small></div>${seg('recordSound', [['mic', 'Sound on'], ['off', 'No sound']])}</div>
<div class="row" style="flex-wrap:wrap"><div class="lb">Video length<small>Recording stops when the camera challenges end or at this limit.</small></div>${seg('recordMax', [['1', '1 min'], ['2', '2 min'], ['3', '3 min'], ['5', '5 min']])}</div>
<div class="row" style="flex-wrap:wrap"><div class="lb">Squat depth</div>${seg('squatDepth', [['easy', 'Easy'], ['normal', 'Normal'], ['deep', 'Deep']])}</div>
</div>

<div class="sec"><h2>QR and barcodes</h2><button class="btn sm" data-a="addqr">Add code</button></div>
<div class="card">${S.qr.length ? S.qr.map(q => `<div class="row"><div class="lb">${esc(q.name)}<small>${esc(q.value.slice(0, 30))}</small></div><button class="btn sm danger" data-a="delqr" data-v="${q.id}">Remove</button></div>`).join('') : '<p class="note">Scan 2 to 5 of your own products (shampoo, toothpaste box, book). Put them in other places, like the bathroom, so you have to walk.</p>'}</div>

<div class="sec"><h2>Templates</h2></div>
<div class="card">${[...BUILTIN_TPL, ...S.templates].map(t => `<div class="row"><div class="lb">${esc(t.name)}<small>${t.challenges.map(chalShort).join(' · ')}</small></div>${t.id[0] === 'b' ? '<span class="chip">Built in</span>' : `<button class="btn sm danger" data-a="deltpl" data-v="${t.id}">Delete</button>`}</div>`).join('')}<p class="note">Save your own from the alarm editor.</p></div>

${NATIVE ? phoneSetupHTML() : ''}<div class="sec"><h2>Install</h2></div>
<div class="card"><p class="note" style="margin-top:0">In Chrome: menu (⋮) → <b>Add to Home screen</b> → Install. Wakey then opens like an app.</p>
<button class="btn sm danger" data-a="reset">Erase all data</button></div>
${NATIVE ? `<div class="sec"><h2>Updates</h2></div><div class="card"><div class="row"><div class="lb">Wakey ${esc(appVer().name || '')}<small>Screens build ${appVer().web || '?'}. Small updates install by themselves when you open Wakey.</small></div><button class="btn sm ghost" data-a="checkupd">Check now</button></div></div>` : ''}
<p class="note" style="text-align:center">Wakey ${NATIVE ? 'Android' : 'web'} version 2.8</p>`;
}

/* ---------- alarm editor ---------- */
let ED = null;
function openEditor(id) {
  const a = S.alarms.find(x => x.id === id);
  const n = new Date(); n.setMinutes(n.getMinutes() + 2);
  ED = a ? clone(a) : { id: uid(), time: `${pad2(n.getHours())}:${pad2(n.getMinutes())}`, label: '', days: [], enabled: true, sound: '', challenges: clone(BUILTIN_TPL.find(t => t.id === 'b1').challenges), isNew: true };
  renderEditor();
}
function stepEditor(c, i) {
  let body = '';
  if (c.type === 'math') body = `<b>Math · ${c.n} problems</b><input type="range" min="5" max="20" value="${c.n}" data-ed="n" data-i="${i}"><div class="seg">${[1, 2, 3, 4, 5].map(l => `<button data-a="edlvl" data-i="${i}" data-v="${l}" class="${c.level === l ? 'on' : ''}">L${l}</button>`).join('')}</div><small style="color:var(--mut)">${LEVELS[c.level]}</small>`;
  else if (c.type === 'photo') body = `<b>Photo hunt · ${c.n} object${c.n > 1 ? 's' : ''}</b><input type="range" min="1" max="5" value="${c.n}" data-ed="n" data-i="${i}"><small style="color:var(--mut)">Wakey names a random object from your list</small>`;
  else if (c.type === 'squats') body = `<b>Squats · ${c.n}</b><input type="range" min="3" max="20" value="${c.n}" data-ed="n" data-i="${i}">`;
  else if (c.type === 'poses') body = `<b>Poses · ${c.n} in a row</b><input type="range" min="3" max="10" value="${c.n}" data-ed="n" data-i="${i}"><small style="color:var(--mut)">${set().poseSet === 'all' ? 'Upper-body and full-body poses' : 'Easy upper-body poses, fine sitting on your bed'}</small>`;
  else if (c.type === 'qr') {
    c.codes = (c.codes || []).filter(id => S.qr.some(q => q.id === id));
    body = `<b>Scan in order · ${c.codes.length} code${c.codes.length === 1 ? '' : 's'}</b><button class="btn sm ac" style="margin:6px 0" data-a="addqr" data-i="${i}">+ Scan a new code</button><br>${S.qr.length ? S.qr.map(q => { const k = c.codes.indexOf(q.id); return `<button class="chip" style="margin:3px;padding:6px 10px;${k >= 0 ? 'background:var(--ac);color:var(--b1)' : ''}" data-a="edqr" data-i="${i}" data-v="${q.id}">${k >= 0 ? (k + 1) + '. ' : ''}${esc(q.name)}</button>`; }).join('') : ''}
<label style="display:flex;gap:8px;align-items:center;margin-top:6px;font-size:14px"><input type="checkbox" data-edq="${i}" ${c.random ? 'checked' : ''}> Random order each time</label>`;
  }
  return `<div class="step"><div class="ic">${IC[c.type]}</div><div class="body">${body}</div><button class="x" data-a="eddel" data-i="${i}" aria-label="Remove">✕</button></div>`;
}
function renderEditor() {
  const [h, m] = ED.time.split(':');
  $('#layer').innerHTML = `<div class="sheet-bg"><div class="sheet">
<div style="display:flex;justify-content:space-between;align-items:center"><h2>${ED.isNew ? 'New alarm' : 'Edit alarm'}</h2><button class="btn sm ghost" data-a="edclose">Cancel</button></div>
<div class="timepick"><div class="col"><button data-a="edt" data-v="h1">▲</button><div class="num">${h}</div><button data-a="edt" data-v="h-1">▼</button></div><span class="colon">:</span><div class="col"><button data-a="edt" data-v="m1">▲</button><div class="num">${m}</div><button data-a="edt" data-v="m-1">▼</button></div></div>
<div style="display:flex;gap:6px;justify-content:center;margin-bottom:12px">${[-10, -5, 5, 10].map(x => `<button class="btn sm ghost" data-a="edt" data-v="m${x}">${x > 0 ? '+' : ''}${x} min</button>`).join('')}</div>
<input type="text" placeholder="Label (Morning, School…)" value="${esc(ED.label)}" data-edl style="width:100%;margin-bottom:10px">
<div class="days">${WEEK.map(d => `<button data-a="edday" data-v="${d}" class="${ED.days.includes(d) ? 'on' : ''}">${DAYN[d]}</button>`).join('')}</div>
<div style="display:flex;gap:6px;margin:8px 0 4px;flex-wrap:wrap">${[['Once', []], ['Weekdays', [1, 2, 3, 4, 5]], ['Weekend', [0, 6]], ['Every day', [0, 1, 2, 3, 4, 5, 6]]].map(([l, d]) => `<button class="btn sm ghost" data-a="eddays" data-v="${d.join(',')}">${l}</button>`).join('')}</div>
<div class="row"><div class="lb">Sound</div><select data-eds><option value="">Default (${SOUNDS.find(s => s[0] === set().sound)[1]})</option>${SOUNDS.map(([v, l]) => `<option value="${v}" ${ED.sound === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
<div class="sec"><h2>Challenges</h2><span style="color:var(--mut);font-size:13px">${set().order === 'random' ? 'Random order' : 'In this order'}</span></div>
<div class="tpls">${[...BUILTIN_TPL, ...S.templates].map(t => `<button class="btn sm ghost" data-a="edtpl" data-v="${t.id}">${esc(t.name)}</button>`).join('')}</div>
<div style="margin-top:10px">${ED.challenges.map(stepEditor).join('') || '<p class="note">Add at least one challenge.</p>'}</div>
<div class="addrow">${Object.keys(TYPES).map(t => `<button data-a="edadd" data-v="${t}">${IC[t]}${TYPES[t].split(' ')[0]}</button>`).join('')}</div>
<div style="display:flex;gap:8px;margin-top:14px"><button class="btn ghost" style="flex:1" data-a="edsavetpl">Save as template</button><button class="btn ghost" style="flex:1" data-a="edtest">Test now</button></div>
<button class="btn ac wide" style="margin-top:10px" data-a="edsave">Save alarm</button>
${ED.isNew ? '' : '<button class="btn danger wide" style="margin-top:10px" data-a="eddelete">Delete alarm</button>'}
</div></div>`;
}
function edTime(v) {
  let [h, m] = ED.time.split(':').map(Number);
  if (v[0] === 'h') h = (h + Number(v.slice(1)) + 24) % 24;
  else { let t = h * 60 + m + Number(v.slice(1)); t = (t + 1440) % 1440; h = Math.floor(t / 60); m = t % 60; }
  ED.time = `${pad2(h)}:${pad2(m)}`;
}
function newChal(t) {
  return { math: { type: 'math', n: 10, level: 3 }, photo: { type: 'photo', n: 1 }, squats: { type: 'squats', n: 5 }, poses: { type: 'poses', n: 5 }, qr: { type: 'qr', codes: S.qr.slice(0, 3).map(q => q.id), random: false } }[t];
}
function closeLayer() { $('#layer').innerHTML = ''; ED = null; }

/* small in-page dialog */
function ask(title, body, buttons) {
  return new Promise(res => {
    const el = document.createElement('div'); el.className = 'sheet-bg'; el.style.zIndex = 70;
    el.innerHTML = `<div class="sheet"><h2>${title}</h2><div>${body}</div><div style="display:flex;gap:8px;margin-top:14px">${buttons.map((b, i) => `<button class="btn ${i === buttons.length - 1 ? 'ac' : 'ghost'}" style="flex:1" data-i="${i}">${b}</button>`).join('')}</div></div>`;
    el.addEventListener('click', e => { const b = e.target.closest('button[data-i]'); if (b) { const inp = el.querySelector('input'); el.remove(); res({ i: +b.dataset.i, v: inp ? inp.value : '' }); } });
    document.body.appendChild(el); const inp = el.querySelector('input'); if (inp) setTimeout(() => inp.focus(), 50);
  });
}
function toast(t, ms = 2200) { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), ms); }

/* ---------- math ---------- */
function mathQ(level) {
  let a, b, c, q, ans;
  switch (+level) {
    case 1: a = rnd(1, 9); b = rnd(1, 9); if (Math.random() < .5) { q = `${a} + ${b}`; ans = a + b; } else { if (a < b) [a, b] = [b, a]; q = `${a} − ${b}`; ans = a - b; } break;
    case 2: a = rnd(10, 99); b = rnd(10, 99); if (Math.random() < .5) { q = `${a} + ${b}`; ans = a + b; } else { if (a < b) [a, b] = [b, a]; q = `${a} − ${b}`; ans = a - b; } break;
    case 3: a = rnd(2, 10); b = rnd(2, 10); if (Math.random() < .5) { q = `${a} × ${b}`; ans = a * b; } else { q = `${a * b} ÷ ${a}`; ans = b; } break;
    case 4: a = rnd(2, 9); b = rnd(2, 9); c = rnd(1, 20); if (Math.random() < .5 && a * b >= c) { q = `${a} × ${b} − ${c}`; ans = a * b - c; } else { q = `${a} × ${b} + ${c}`; ans = a * b + c; } break;
    default: a = rnd(11, 99); b = rnd(2, 9); q = `${a} × ${b}`; ans = a * b;
  }
  return { q, ans };
}

/* ---------- session (ringing + challenges) ---------- */
let SESSION_UI = null; // cleanup fn for camera steps
function buildSteps(chals) {
  let steps = chals.map(c => {
    if (c.type === 'qr') {
      let codes = (c.codes || []).filter(id => S.qr.some(q => q.id === id));
      if (!codes.length) codes = S.qr.slice(0, 5).map(q => q.id);
      if (!codes.length) return { type: 'math', total: 5, level: 3, done: 0 };
      if (c.random) codes = shuffle(codes);
      return { type: 'qr', total: codes.length, codes, done: 0 };
    }
    if (c.type === 'math') return { type: 'math', total: c.n, level: c.level, done: 0 };
    return { type: c.type, total: c.n, done: 0 };
  });
  if (set().order === 'random') steps = shuffle(steps);
  return steps;
}
function startSession(alarm, opt = {}) {
  if (S.session) return;
  S.session = { id: uid(), alarmId: alarm.id, label: alarm.label || 'Alarm', time: alarm.time, sound: alarm.sound || set().sound, test: !!opt.test, rescue: !!opt.rescue, date: today(), start: Date.now(), phase: 'ring', steps: buildSteps(alarm.challenges), si: 0, snoozed: false, extras: 0, quietUntil: 0 };
  save(); closeLayer(); keepAwake();
  if (!Snd.start(S.session.sound, opt.rescue)) { renderTapToResume(); return; }
  renderSession();
}
function renderTapToResume() {
  $('#layer').innerHTML = `<div class="arm" data-a="resume">${catSVG(set().mascot, 'excited')}<h1 style="font-size:34px">Wake up!</h1><p>Tap anywhere to start the alarm</p></div>`;
  try { navigator.vibrate && navigator.vibrate([800, 300, 800, 300, 800]); } catch (e) { }
}
function chalBg(prog = 1) {
  const st = set(), L = st.chalLight / 100, p = PALETTES.find(x => x.id === st.palette) || PALETTES[0];
  if (st.chalMode === 'light') { const l = 55 + 45 * L * prog; return `hsl(325 ${Math.round(40 - 30 * L)}% ${Math.round(Math.max(8, l * prog + (1 - prog) * 6))}%)`; }
  const l = 3 + 17 * L; return `color-mix(in srgb, ${p.b2} ${Math.round(L * 40)}%, hsl(320 30% ${l.toFixed(1)}%))`;
}
function ovStart(cls = '') {
  const st = set(), s = S.session;
  let prog = 1;
  if (s && s.phase === 'ring' && st.sunrise) prog = Math.min(1, .15 + (Date.now() - s.start) / 1000 / Math.max(5, st.ramp));
  const mode = st.chalMode === 'light' && prog > .5 ? 'light' : 'dark';
  return `<div class="ov ${mode} ${cls}" style="--cbg:${chalBg(prog)}">`;
}
function renderSession() {
  if (SESSION_UI) { try { SESSION_UI(); } catch (e) { } SESSION_UI = null; }
  const s = S.session; if (!s) { $('#layer').innerHTML = ''; return; }
  const L = $('#layer');
  if (s.phase === 'ring') {
    L.innerHTML = `${ovStart(set().flash ? 'flash' : '')}<div class="head"><span>${s.test ? 'Test alarm' : s.rescue ? 'You missed a check!' : esc(s.label)}</span><span>${s.steps.length} challenge${s.steps.length > 1 ? 's' : ''}</span></div>
<div class="ring"><div class="big" id="rclk">${pad2(new Date().getHours())}:${pad2(new Date().getMinutes())}</div>${catSVG(set().mascot, 'excited')}<h2 style="font-size:26px">${s.rescue ? 'Back up! Solve to stop it.' : 'Good morning! Time to wake up.'}</h2>
<button class="btn ac wide" style="min-height:64px;font-size:22px" data-a="sstart">I'm up! Start</button>
${set().snooze && !s.rescue ? `<button class="btn ghost wide" data-a="snooze">Snooze ${set().snoozeMin} min (no streak today)</button>` : ''}</div></div>`;
    return;
  }
  if (s.phase === 'snooze') {
    L.innerHTML = `${ovStart()}<div class="ring">${catSVG(set().mascot, 'sleepy')}<h2>Snoozing…</h2><p class="mut">Rings again at <b>${new Date(s.snoozeUntil).toTimeString().slice(0, 5)}</b></p></div></div>`;
    return;
  }
  if (s.phase === 'done') return renderDone();
  const st = s.steps[s.si], total = s.steps.length;
  const head = `<div class="head"><span>Challenge ${s.si + 1} of ${total} · ${TYPES[st.type]}</span><span class="quiet" id="quiet" style="margin:0"></span></div>
<div class="ptxt" style="margin-top:10px"><span id="ptxt">${st.done} of ${st.total}</span><span class="mut" id="ppct">${Math.round(st.done / st.total * 100)}%</span></div><div class="prog"><i id="pbar" style="width:${st.done / st.total * 100}%"></i></div>`;
  if (st.type === 'math') {
    L.innerHTML = `${ovStart()}${head}<div class="prob" id="prob"></div><div class="ans" id="ans"></div><div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-a="key" data-v="${n}">${n}</button>`).join('')}<button data-a="key" data-v="del">⌫</button><button data-a="key" data-v="0">0</button><button class="ok" data-a="key" data-v="ok">OK</button></div></div>`;
    MATH = { cur: mathQ(st.level), inp: '' }; $('#prob').textContent = MATH.cur.q + ' = ?';
  } else {
    L.innerHTML = `${ovStart()}${head}<div id="camhost" style="flex:1;display:flex;flex-direction:column"></div></div>`;
    if (!window.CamUI) { setTimeout(() => camToMath(s, 'Camera part did not load. Math instead!'), 50); return; }
    SESSION_UI = CamUI.mount($('#camhost'), st, { record: recorderFor(s, st), progress: stepProgress, settings: set(), qr: S.qr, objects: OBJECTS.filter(o => set().objects[o[0]]), toast, sound: Snd, bump, fallback: () => camToMath(s, 'Camera challenge not available here. Math instead!') });
    camWatch(s);
  }
  updateQuiet();
}
let MATH = null, CAMWD = 0;
/* Wake-up video: squats and poses are filmed and saved to DCIM/Wakey (Android app). One video per camera step;
   the total per alarm is limited by the "Video length" setting. */
function recorderFor(s, st) {
  if (!NATIVE || !NATIVE.videoBegin || !set().recordWake || (st.type !== 'squats' && st.type !== 'poses')) return null;
  if (set().camMode === 'photo') { setTimeout(() => toast('No video: camera mode is "Take photo". Switch it to Auto or Live.', 5000), 800); return null; }
  const left = Number(set().recordMax || 2) * 60000 - (s.recMs || 0);
  if (left < 3000) return null;
  return {
    maxMs: left, sound: set().recordSound !== 'off',
    begin(mime) { const d = new Date(), ext = /mp4/.test(mime) ? 'mp4' : 'webm'; return NATIVE.videoBegin(`Wakey_${dkey(d)}_${pad2(d.getHours())}${pad2(d.getMinutes())}${pad2(d.getSeconds())}.${ext}`, mime.split(';')[0]); },
    chunk(b64) { NATIVE.videoChunk(b64); },
    fail(why) { toast('Video not saved: ' + why, 5000); },
    end(ms) { s.recMs = (s.recMs || 0) + ms; save(); const where = NATIVE.videoEnd(); if (where && !/^ERR/.test(where)) toast('Wake-up video saved to ' + where, 3500); else toast('Video not saved: ' + (where ? where.slice(4) : 'unknown problem'), 5000); },
  };
}
/* Swap a stuck camera step for math. The app failed, not you, so this day cannot be lost. */
function camToMath(s, msg) {
  const s2 = S.session; if (!s2 || s2 !== s || s2.phase === 'done') return;
  clearTimeout(CAMWD);
  s2.steps[s2.si] = { type: 'math', total: 10, level: 3, done: 0 };
  if (!s2.test) S.faults[s2.date] = true;
  save(); toast(msg, 3500); renderSession();
}
/* Watchdog: if a camera step is still loading after 10 s, offer math; after 25 s switch by itself. */
function camWatch(s) {
  clearTimeout(CAMWD);
  const si = s.si, stuck = () => { const h = $('#camhost'), s2 = S.session; return s2 === s && s2.si === si && h && /Loading|Starting camera/i.test(h.textContent) && !(h.querySelector('video') && h.querySelector('video').readyState >= 2); };
  CAMWD = setTimeout(() => {
    if (!stuck()) return;
    const h = $('#camhost'); if (h && !h.querySelector('.stuckbtn')) { const b = document.createElement('button'); b.className = 'btn wide stuckbtn'; b.style.marginTop = '12px'; b.textContent = 'Stuck loading? Do math instead'; b.onclick = () => camToMath(s, 'Math instead!'); h.appendChild(b); }
    CAMWD = setTimeout(() => { if (stuck()) camToMath(s, 'Camera took too long. Math instead!'); }, 15000);
  }, 10000);
}
function mathKey(v) {
  const s = S.session; if (!s || !MATH) return;
  const a = $('#ans');
  if (v === 'del') MATH.inp = MATH.inp.slice(0, -1);
  else if (v === 'ok') {
    if (!MATH.inp) return;
    if (Number(MATH.inp) === MATH.cur.ans) {
      a.classList.add('good'); Snd.ding(); bump('problems');
      MATH.inp = ''; MATH.cur = mathQ(s.steps[s.si].level);
      setTimeout(() => { if (!$('#ans')) return; a.classList.remove('good'); $('#prob').textContent = MATH.cur.q + ' = ?'; a.textContent = ''; }, 250);
      stepProgress(1); return;
    } else { a.classList.remove('bad'); void a.offsetWidth; a.classList.add('bad'); Snd.buzz(); MATH.inp = ''; }
  } else if (MATH.inp.length < 5) MATH.inp += v;
  a.textContent = MATH.inp;
}
function stepProgress(n = 1) {
  const s = S.session; if (!s) return; const st = s.steps[s.si];
  st.done = Math.min(st.total, st.done + n);
  if (set().silenceExtend) addQuiet();
  save();
  const pb = $('#pbar'); if (pb) { pb.style.width = st.done / st.total * 100 + '%'; $('#ptxt').textContent = `${st.done} of ${st.total}`; const pc = $('#ppct'); if (pc) pc.textContent = Math.round(st.done / st.total * 100) + '%'; }
  if (st.done >= st.total) {
    if (set().celebrate) confetti(40);
    s.si++; save();
    if (s.si >= s.steps.length) finishSession();
    else setTimeout(() => { if (S.session === s) { toast(`Nice! Next: ${TYPES[s.steps[s.si].type]}`); renderSession(); } }, 600);
  }
}
function addQuiet() { const s = S.session; if (!s) return; const now = Date.now(), sil = set().silence * 1000; s.quietUntil = Math.min(Math.max(now, s.quietUntil) + sil, now + Math.max(60000, sil * 3)); Snd.setMute(true); save(); updateQuiet(); }
function quiet() { const s = S.session; if (!s) return; s.quietUntil = Date.now() + set().silence * 1000; Snd.setMute(true); save(); updateQuiet(); }
function updateQuiet() {
  const s = S.session, el = $('#quiet'); if (!s) return;
  const left = Math.ceil((s.quietUntil - Date.now()) / 1000);
  if (left > 0) { Snd.setMute(true); if (el) el.textContent = `Quiet ${left} s`; }
  else { if (s.phase === 'chal' || s.phase === 'ring') Snd.setMute(false); if (el) el.textContent = s.phase === 'chal' ? 'Ringing' : ''; }
}
function finishSession() {
  const s = S.session; Snd.stop(); s.phase = 'done';
  const hr = new Date().getHours();
  if (!s.test && !s.rescue) {
    bump('wakes'); if (hr < 6) bump('early');
    const st = set();
    if (st.checks) {
      const n = st.checkCount, win = st.checkWindow * 60000, slot = win / n, t0 = Date.now();
      S.checks = { date: s.date, snoozed: s.snoozed, failed: false, i: 0, open: null, times: [...Array(n)].map((_, i) => Math.round(t0 + Math.max(60000, slot * i + Math.random() * slot * .8 + slot * .1))) };
    } else markResult(s.date, !s.snoozed);
  }
  save(); Snd.cheer(); if (set().celebrate) confetti(160);
  renderDone();
}
function renderDone() {
  const s = S.session, inf = streakInfo(), got = checkBadges();
  const checks = S.checks && !s.test && !s.rescue;
  $('#layer').innerHTML = `${ovStart()}<div class="celebrate">${catSVG(set().mascot, 'excited', 'cat cjump')}<h1>${s.rescue ? 'Phew, awake again!' : 'You did it!'}</h1>
${s.test ? '<p class="mut">Test finished. Tests do not change your streak.</p>' : checks ? `<p>Now stay awake. <b>${S.checks.times.length - S.checks.i} awake checks</b> will pop up in the next ${set().checkWindow} min. Answer each within ${set().checkAnswer} s.</p>` : `<div class="flame">${IC.flame.replace('<svg', '<svg width="56" height="56" style="vertical-align:-8px"')} ${inf.count}</div><p>day streak</p>`}
${got.map(b => `<div class="badge-pop">${badgeSVG(b.id).replace('<svg', '<svg width="48" height="48" style="vertical-align:middle"')} New badge: <b>${b.name}</b></div>`).join('')}
<button class="btn ac wide" data-a="sdone" style="min-height:60px;font-size:20px">Done</button></div></div>`;
}
function snooze() {
  const s = S.session; s.snoozed = true; s.phase = 'snooze'; s.snoozeUntil = Date.now() + set().snoozeMin * 60000; Snd.stop(); save(); renderSession();
}
function addExtra() {
  const s = S.session; if (!s || s.extras >= 10) return;
  let t = set().leaveType; if (t === 'random') t = pick(['math', 'math', 'qr', 'squats', 'poses']); if (t === 'qr' && !S.qr.length) t = 'math';
  const step = t === 'math' ? { type: 'math', total: 5, level: 3, done: 0 } : t === 'qr' ? { type: 'qr', total: 1, codes: [pick(S.qr).id], done: 0 } : t === 'squats' ? { type: 'squats', total: 5, done: 0 } : { type: 'poses', total: 3, done: 0 };
  s.steps.push(step); s.extras++; save();
  toast(`You left the app! +1 ${TYPES[t].toLowerCase()} challenge`, 3500);
  if (s.phase === 'chal' || s.phase === 'ring') { const head = $('.head span'); if (head && s.phase === 'chal') head.textContent = `Challenge ${s.si + 1} of ${s.steps.length} · ${TYPES[s.steps[s.si].type]}`; }
}

/* ---------- awake checks ---------- */
function openCheck(test) {
  const lv = Math.random() < .5 ? 1 : 2, q = mathQ(lv);
  const opts = new Set([q.ans]); while (opts.size < 4) opts.add(Math.max(0, q.ans + pick([-10, -2, -1, 1, 2, 3, 10, 5, -5])));
  const c = { start: Date.now(), q: q.q, ans: q.ans, opts: shuffle([...opts]), test: !!test };
  if (test) CHECK_TEST = c; else { S.checks.open = c; save(); }
  Snd.chime(); renderCheck(c);
}
let CHECK_TEST = null;
function renderCheck(c) {
  const st = set(), left = Math.max(0, st.checkAnswer - Math.floor((Date.now() - c.start) / 1000));
  const n = c.test ? '' : `Check ${S.checks.i + 1} of ${S.checks.times.length}`;
  $('#layer').innerHTML = `${ovStart()}<div class="head"><span>${n || 'Practice check'}</span><span class="timer" id="ctime">${left} s</span></div>
<div class="ring" style="justify-content:flex-start;padding-top:10px">${catSVG(st.mascot, 'happy')}<h2 style="font-size:30px">Are you awake?</h2><div class="prob" style="margin:4px 0">${esc(c.q)} = ?</div>
<div class="choices" style="width:100%">${c.opts.map(o => `<button data-a="cans" data-v="${o}">${o}</button>`).join('')}</div></div></div>`;
}
function checkAnswer(v, btn) {
  const test = !!CHECK_TEST, c = test ? CHECK_TEST : S.checks && S.checks.open; if (!c) return;
  if (Number(v) !== c.ans) { btn.style.background = 'rgba(220,40,60,.35)'; Snd.buzz(); return; }
  Snd.ding(); if (set().celebrate) confetti(30);
  if (test) { CHECK_TEST = null; $('#layer').innerHTML = ''; toast('Correct! That is how checks work.'); return; }
  S.checks.open = null; S.checks.i++;
  if (S.checks.i >= S.checks.times.length) {
    const ok = !S.checks.failed && !S.checks.snoozed, d = S.checks.date; S.checks = null; markResult(d, ok); save();
    const inf = streakInfo(), got = checkBadges(); Snd.cheer(); confetti(160);
    $('#layer').innerHTML = `${ovStart()}<div class="celebrate">${catSVG(set().mascot, ok ? 'excited' : 'sad')}<h1>${ok ? 'Morning won!' : 'Checks done'}</h1>
${ok ? `<div class="flame">${IC.flame.replace('<svg', '<svg width="56" height="56" style="vertical-align:-8px"')} ${inf.count}</div><p>day streak</p>` : '<p>You missed a check or used snooze, so no streak win today. Tomorrow is a new try!</p>'}
${got.map(b => `<div class="badge-pop">New badge: <b>${b.name}</b></div>`).join('')}<button class="btn ac wide" data-a="closeall">Yay</button></div></div>`;
  } else { save(); $('#layer').innerHTML = ''; toast(`Correct! ${S.checks.times.length - S.checks.i} checks left`); render(); }
}
function checkTick() {
  const st = set();
  if (CHECK_TEST) { const left = st.checkAnswer - Math.floor((Date.now() - CHECK_TEST.start) / 1000); const el = $('#ctime'); if (el) el.textContent = Math.max(0, left) + ' s'; if (left <= 0) { CHECK_TEST = null; $('#layer').innerHTML = ''; toast('Time is up! In a real check the alarm would ring now.', 3500); } return; }
  const C = S.checks; if (!C || S.session) return;
  if (C.open) {
    const left = st.checkAnswer - Math.floor((Date.now() - C.open.start) / 1000);
    const el = $('#ctime'); if (el) el.textContent = Math.max(0, left) + ' s'; else renderCheck(C.open);
    if (left <= 0) {
      C.open = null; C.failed = true; C.i++; if (C.i >= C.times.length) { markResult(C.date, false); S.checks = null; }
      save();
      const al = S.alarms.find(a => a.id === S.session?.alarmId) || {};
      startSession({ id: 'rescue', label: 'Awake check missed', time: '', sound: al.sound, challenges: [{ type: 'math', n: 5, level: 2 }] }, { rescue: true });
    }
  } else if (Date.now() >= C.times[C.i] + st.checkAnswer * 1000) {
    C.failed = true; C.i++; if (C.i >= C.times.length) { markResult(C.date, false); S.checks = null; }
    save(); startSession({ id: 'rescue', label: 'Awake check missed', time: '', sound: '', challenges: [{ type: 'math', n: 5, level: 2 }] }, { rescue: true });
  } else if (Date.now() >= C.times[C.i]) openCheck(false);
}

/* ---------- confetti ---------- */
let CF = [];
function confetti(n) {
  const cv = $('#confetti'), ctx = cv.getContext('2d'); cv.width = innerWidth; cv.height = innerHeight;
  const cols = [getComputedStyle(document.documentElement).getPropertyValue('--ac'), '#ffffff', '#ff8fa3', '#f2b8c6', '#7a0d1c'];
  for (let i = 0; i < n; i++) CF.push({ x: innerWidth / 2 + (Math.random() - .5) * 80, y: innerHeight * .45, vx: (Math.random() - .5) * 14, vy: -Math.random() * 16 - 4, r: Math.random() * 6 + 4, c: pick(cols), a: Math.random() * 6, va: (Math.random() - .5) * .4, life: 120 + Math.random() * 60 });
  if (CF.length === n) requestAnimationFrame(function f() {
    ctx.clearRect(0, 0, cv.width, cv.height);
    CF = CF.filter(p => p.life-- > 0 && p.y < cv.height + 20);
    for (const p of CF) { p.vy += .45; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.a += p.va; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c; ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); ctx.restore(); }
    if (CF.length) requestAnimationFrame(f); else ctx.clearRect(0, 0, cv.width, cv.height);
  });
}

/* ---------- arming ---------- */
function armBanner() {
  if (Snd.ready() || S.session) return;
  if (!$('#armtip')) $('#app').insertAdjacentHTML('afterbegin', `<div class="tip" id="armtip" data-a="arm" style="cursor:pointer">${IC.bolt.replace('<svg', '<svg width="26" height="26" style="color:var(--ac);flex:none"')}<span><b>Tap here to arm alarms.</b> Your phone needs one tap before Wakey can play sound.</span></div>`);
}

/* ---------- pet the cat ---------- */
const PET = { mood: null, t: 0, taps: 0, last: Date.now(), asleep: false };
function petMood() { return PET.mood || (PET.asleep ? 'sleepy' : (mood() === 'sleepy' ? 'happy' : mood())); }
function petRefresh() { const s2 = $('#pet svg'); if (s2) s2.outerHTML = catSVG(set().mascot, petMood(), 'petcat'); }
function petNotice() { PET.last = Date.now(); if (PET.asleep) { PET.asleep = false; petRefresh(); } }
document.addEventListener('pointermove', e => {
  petNotice(); const el = $('#pet'); if (!el || PET.mood) return; const r = el.getBoundingClientRect();
  const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2), d = Math.hypot(dx, dy) || 1;
  const sv = el.querySelector('svg'); if (sv) sv.style.transform = `translate(${(dx / d * Math.min(8, d / 30)).toFixed(1)}px, ${(dy / d * Math.min(5, d / 40)).toFixed(1)}px) rotate(${(dx / d * Math.min(12, d / 25)).toFixed(1)}deg)`;
}, { passive: true });
document.addEventListener('pointerdown', petNotice, { passive: true });
setInterval(() => { if (!PET.asleep && !PET.mood && Date.now() - PET.last > 20000) { PET.asleep = true; petRefresh(); const b = $('#bubble'); if (b) { b.textContent = 'Zzz…'; b.classList.add('show'); setTimeout(() => b.classList.remove('show'), 2500); } } }, 2000);
function petCat() {
  const el = $('#pet'), bub = $('#bubble'); if (!el) return;
  const asleep = PET.asleep || (!PET.mood && mood() === 'sleepy'); PET.asleep = false; PET.last = Date.now();
  const acts = [
    ['excited', 'Meow!', 'hop', () => Snd.meow()],
    ['happy', 'Purrrr…', 'wiggle', () => Snd.purr()],
    ['excited', '*big stretch*', 'stretch', () => Snd.meow()],
    ['happy', 'I love you!', 'hearts', () => Snd.purr(1.2)],
    ['excited', 'Mrrp?', 'hop', () => Snd.meow()],
    ['happy', 'Pet me more…', 'wiggle', () => Snd.purr()],
  ];
  let a = asleep ? ['excited', 'Huh? I am up!', 'stretch', () => Snd.meow()] : acts[PET.taps++ % acts.length];
  if (Math.random() < .3 && !asleep) a = acts[Math.floor(Math.random() * acts.length)];
  PET.mood = a[0]; a[3]();
  el.querySelector('svg').outerHTML = catSVG(set().mascot, a[0], 'petcat');
  el.classList.remove('hop', 'wiggle', 'stretch', 'hearts'); void el.offsetWidth; el.classList.add(a[2]);
  bub.textContent = a[1]; bub.classList.add('show');
  if (a[2] === 'hearts') for (let i = 0; i < 5; i++) { const h = document.createElement('i'); h.className = 'heart'; h.textContent = '♥'; h.style.left = (20 + Math.random() * 50) + 'px'; h.style.animationDelay = (i * .12) + 's'; el.appendChild(h); setTimeout(() => h.remove(), 1600); }
  try { navigator.vibrate && navigator.vibrate(30); } catch (e) { }
  clearTimeout(PET.t); PET.t = setTimeout(() => { PET.mood = null; bub.classList.remove('show'); const s2 = $('#pet svg'); if (s2) s2.outerHTML = catSVG(set().mascot, petMood(), 'petcat'); el.classList.remove('hop', 'wiggle', 'stretch', 'hearts'); }, 3500);
}

/* ---------- events ---------- */
const ACT = {
  tab: v => { TAB = v; render(); scrollTo(0, 0); },
  arm: () => { Snd.init(); setTimeout(() => { if (Snd.ready()) { $('#armtip')?.remove(); toast('Alarms armed'); Snd.ding(); } }, 100); },
  pet: () => petCat(),
  new: () => openEditor(null),
  edit: v => openEditor(v),
  set: (v, b) => { const k = b.dataset.k; set()[k] = isNaN(v) || v === '' ? v : Number(v); save(); render(); },
  locked: () => toast('Keep a 7-day streak to unlock this palette'),
  preview: () => Snd.preview(set().sound),
  lightpreview: () => { $('#layer').innerHTML = `${ovStart()}<div class="ring"><h1>Wake-up light</h1><p class="mut">${set().chalMode} · ${set().chalLight}%</p></div></div>`; setTimeout(() => { if (!S.session) $('#layer').innerHTML = ''; }, 3000); },
  testcheck: () => openCheck(true),
  checkupd: () => { if (!NATIVE || !NATIVE.checkUpdate) return; UPD.manual = true; toast('Checking for updates…', 2500); NATIVE.checkUpdate(true); },
  installapk: () => { if (!NATIVE || !NATIVE.installApk) return; UPD.dl = 'Starting download…'; render(); NATIVE.installApk(); },
  testvideo: () => {
    if (!window.CamUI || !NATIVE || !NATIVE.videoBegin) return toast('Test video works in the Android app only.', 3500);
    const L = $('#layer'); L.innerHTML = `${ovStart()}<div id="camhost" style="flex:1;display:flex;flex-direction:column"></div></div>`;
    const fake = { recMs: 0 }, rec = recorderFor(fake, { type: 'squats' }) || { sound: set().recordSound !== 'off', begin: m => NATIVE.videoBegin('Wakey_test.' + (/mp4/.test(m) ? 'mp4' : 'webm'), m.split(';')[0]), chunk: b => NATIVE.videoChunk(b), end: () => { const w = NATIVE.videoEnd(); toast(w && !/^ERR/.test(w) ? 'Saved to ' + w : 'Video not saved: ' + (w ? w.slice(4) : 'unknown problem'), 5000); }, fail: why => toast('Video not saved: ' + why, 5000) };
    CamUI.testVideo($('#camhost'), rec, () => { L.innerHTML = ''; });
  },
  addqr: (v, b) => { const ei = b && b.dataset.i; if (window.CamUI) CamUI.scanNew(async val => { const dup = S.qr.find(q => q.value === val); if (dup) { toast(`Already saved as "${dup.name}"`); if (ED && ei !== undefined) { const c = ED.challenges[ei]; if (!c.codes.includes(dup.id) && c.codes.length < 5) c.codes.push(dup.id); renderEditor(); } return; } const r = await ask('Name this code', `<p class="note">Got it! Give it a name so you know what to find.</p><input type="text" placeholder="Shampoo, toothpaste box…" style="width:100%">`, ['Cancel', 'Save']); if (r.i === 1) { const q = { id: uid(), name: r.v.trim() || 'Code ' + (S.qr.length + 1), value: val }; S.qr.push(q); save(); render(); toast('Code saved'); if (ED && ei !== undefined) { const c = ED.challenges[ei]; if (c.codes.length < 5) c.codes.push(q.id); renderEditor(); } } }); },
  delqr: v => { S.qr = S.qr.filter(q => q.id !== v); save(); render(); },
  deltpl: v => { S.templates = S.templates.filter(t => t.id !== v); save(); render(); },
  setup: v => { try { NATIVE.openSetup(v); } catch (e) { } },
  reset: async () => { const r = await ask('Erase everything?', '<p>Alarms, streak, badges and settings will be deleted.</p>', ['Keep', 'Erase']); if (r.i === 1) { try { localStorage.removeItem('wakey-v1'); } catch (e) { } location.reload(); } },
  edclose: closeLayer,
  edt: v => { edTime(v); renderEditor(); },
  edday: v => { v = +v; ED.days = ED.days.includes(v) ? ED.days.filter(d => d !== v) : [...ED.days, v]; renderEditor(); },
  eddays: v => { ED.days = v ? v.split(',').map(Number) : []; renderEditor(); },
  edlvl: (v, b) => { ED.challenges[b.dataset.i].level = +v; renderEditor(); },
  eddel: (v, b) => { ED.challenges.splice(+b.dataset.i, 1); renderEditor(); },
  edadd: v => { ED.challenges.push(newChal(v)); renderEditor(); },
  edqr: (v, b) => { const c = ED.challenges[b.dataset.i]; c.codes = c.codes.includes(v) ? c.codes.filter(x => x !== v) : c.codes.length >= 5 ? c.codes : [...c.codes, v]; renderEditor(); },
  edtpl: v => { const t = [...BUILTIN_TPL, ...S.templates].find(x => x.id === v); if (t) { ED.challenges = clone(t.challenges); renderEditor(); toast(`Applied "${t.name}"`); } },
  edsavetpl: async () => { if (!ED.challenges.length) return; const keep = ED; const r = await ask('Template name', '<input type="text" placeholder="My mornings" style="width:100%">', ['Cancel', 'Save']); ED = keep; if (r.i === 1) { S.templates.push({ id: 'u' + uid(), name: r.v.trim() || 'My template', challenges: clone(ED.challenges) }); save(); renderEditor(); toast('Template saved'); } },
  edtest: () => { if (!ED.challenges.length) return toast('Add a challenge first'); Snd.init(); const a = clone(ED); startSession(a, { test: true }); },
  edsave: () => {
    if (!ED.challenges.length) return toast('Add at least one challenge');
    if (ED.challenges.some(c => c.type === 'qr' && !c.codes.length)) return toast('Scan at least 1 code for the QR challenge');
    delete ED.isNew; const i = S.alarms.findIndex(a => a.id === ED.id); ED.enabled = true;
    if (i >= 0) S.alarms[i] = ED; else S.alarms.push(ED);
    const nf = nextFire(ED); save(); closeLayer(); render(); Snd.init();
    if (nf) toast(`Rings in ${untilText(nf)}`);
  },
  eddelete: () => { S.alarms = S.alarms.filter(a => a.id !== ED.id); save(); closeLayer(); render(); },
  resume: () => { Snd.init(); const s = S.session; if (s) { if (s.phase === 'ring' || s.phase === 'chal') Snd.start(s.sound, s.phase === 'chal' || s.rescue); renderSession(); } else $('#layer').innerHTML = ''; },
  sstart: () => { const s = S.session; s.phase = 'chal'; save(); quiet(); renderSession(); },
  snooze: () => snooze(),
  key: v => mathKey(v),
  sdone: () => { S.session = null; save(); $('#layer').innerHTML = ''; keepAwake(); render(); },
  cans: (v, b) => checkAnswer(v, b),
  closeall: () => { $('#layer').innerHTML = ''; render(); },
};
document.addEventListener('click', e => {
  if (!Snd.ready()) { Snd.init(); setTimeout(() => { if (Snd.ready()) $('#armtip')?.remove(); }, 150); }
  const b = e.target.closest('[data-a]'); if (b && ACT[b.dataset.a]) ACT[b.dataset.a](b.dataset.v, b, e);
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.a2 === 'toggle') { const a = S.alarms.find(x => x.id === t.dataset.v); a.enabled = t.checked; save(); render(); if (a.enabled) { const nf = nextFire(a); nf && toast(`Rings in ${untilText(nf)}`); } return; }
  if (t.dataset.a2 === 'quick') { const on = t.checked; S.alarms.forEach(a => a.enabled = on); save(); render(); return; }
  if (t.dataset.obj) { set().objects[t.dataset.obj] = t.checked; save(); return; }
  if (t.dataset.edq !== undefined) { ED.challenges[t.dataset.edq].random = t.checked; return; }
  if (t.dataset.eds !== undefined) { ED.sound = t.value; return; }
  if (t.dataset.s) {
    const k = t.dataset.s; set()[k] = t.type === 'checkbox' ? t.checked : t.type === 'range' ? Number(t.value) : t.value; save();
    if (k === 'keepAwake') keepAwake();
    if (['font', 'snooze', 'checks'].includes(k) || t.type === 'checkbox') render();
    if (k === 'sound') Snd.preview(t.value);
    applyTheme();
  }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.s && t.type === 'range') { set()[t.dataset.s] = Number(t.value); const v = $('#v-' + t.dataset.s); if (v) v.textContent = t.value + (t.dataset.u || ''); save(); }
  if (t.dataset.ed) { const c = ED.challenges[t.dataset.i]; c[t.dataset.ed] = Number(t.value); const b = t.parentElement.querySelector('b'); if (b) b.textContent = b.textContent.replace(/\d+/, t.value); }
  if (t.dataset.edl !== undefined) ED.label = t.value;
});
document.addEventListener('visibilitychange', () => {
  const s = S.session;
  if (document.hidden) { if (s && (s.phase === 'ring' || s.phase === 'chal') && set().leavePenalty && !(window.CamUI && CamUI.picking)) s.left = true; }
  else { if (s && s.left) { s.left = false; addExtra(); } keepAwake(); if (s && !Snd.ready()) renderTapToResume(); }
});

/* ---------- turning the phone off does not help ---------- */
// The phone was restarted, or the power menu was opened, during an alarm: the alarm is back, plus one extra challenge.
function escapeTick() {
  if (!NATIVE || !NATIVE.takeEscape) return;
  const why = NATIVE.takeEscape(); if (!why || !S.session || S.session.phase === 'done') return;
  if (set().leavePenalty) addExtra();
  toast(why === 'reboot' ? 'Turning the phone off does not stop Wakey! +1 extra challenge' : 'No turning off! +1 extra challenge', 4500);
}
if (NATIVE) setInterval(escapeTick, 2500);

/* ---------- self-update (Android app) ---------- */
// Small updates (screens, cats, challenges) download by themselves and apply when no alarm is running.
// Bigger updates (phone side) show a banner with an Install button.
var UPD = { st: null, dl: '', manual: false, lastTouch: 0 }; // var: home screen may render before this line runs
function appVer() { try { return JSON.parse(NATIVE.appVersion()); } catch (e) { return {}; } }
function updBannerHTML() {
  if (!UPD || !UPD.st || !UPD.st.apkNeeded) return '';
  return `<div class="card" style="margin-bottom:10px;border:2px solid var(--ac)"><div class="row"><div class="lb">New Wakey app (1.0.${UPD.st.latest}) is ready<small>${UPD.dl ? esc(UPD.dl) : 'This one changes the phone side, so it needs a quick install.'}</small></div><button class="btn sm ac" data-a="installapk">Install</button></div></div>`;
}
window.wakeyUpdate = st => {
  UPD.st = st;
  if (UPD.manual) { UPD.manual = false; toast(st.error ? 'Could not check: ' + st.error : st.webReady ? 'Update downloaded! Applying…' : st.apkNeeded ? 'A new app version is ready. See the banner on Alarms.' : 'Wakey is up to date.', 3500); }
  if (st.apkNeeded && TAB === 'home' && !S.session) render();
};
window.wakeyApk = m => {
  if (m === 'allow') { UPD.dl = ''; toast('Allow "Install unknown apps" for Wakey, then come back and tap Install again.', 6000); }
  else if (m === 'install') { UPD.dl = 'Opening the installer…'; }
  else if (/^error:/.test(m)) { UPD.dl = ''; toast('Download failed: ' + m.slice(6), 5000); }
  else UPD.dl = 'Downloading ' + m + '%';
  if (TAB === 'home' && !S.session) render();
};
function updTick() {
  if (!UPD.st || !UPD.st.webReady || S.session || S.checks?.open) return;
  if ($('#layer').innerHTML.trim() || Date.now() - UPD.lastTouch < 15000) return;
  UPD.st.webReady = false; toast('Updating Wakey…', 1500); setTimeout(() => NATIVE.reloadApp(), 900);
}
document.addEventListener('pointerdown', () => { UPD.lastTouch = Date.now(); }, { passive: true });
if (NATIVE && NATIVE.checkUpdate) {
  document.addEventListener('visibilitychange', () => { if (!document.hidden) NATIVE.checkUpdate(false); });
  setTimeout(() => NATIVE.checkUpdate(false), 3000);
  setInterval(updTick, 2000);
}

/* ---------- main tick ---------- */
let lastMin = '';
function tick() {
  const n = new Date(), mk = `${dkey(n)} ${pad2(n.getHours())}:${pad2(n.getMinutes())}`;
  const rc = $('#rclk'); if (rc) rc.textContent = `${pad2(n.getHours())}:${pad2(n.getMinutes())}`;
  if (mk !== lastMin) { lastMin = mk; const nx = $('#nxt'); if (nx) nx.innerHTML = nextHTML(); }
  const s = S.session;
  if (s) {
    updateQuiet();
    if (s.phase === 'ring' && set().sunrise && !set().flash && Date.now() - s.start < set().ramp * 1000 + 3000) { const ov = $('.ov'); if (ov) { const t = document.createElement('div'); t.innerHTML = ovStart() + '</div>'; const nv = t.firstChild; ov.className = nv.className; ov.style.cssText = nv.style.cssText; } }
    if (s.phase === 'snooze' && Date.now() >= s.snoozeUntil) { s.phase = 'ring'; s.start = Date.now(); save(); Snd.start(s.sound) ? renderSession() : renderTapToResume(); }
  } else {
    for (const a of S.alarms) {
      if (!a.enabled) continue;
      const hm = `${pad2(n.getHours())}:${pad2(n.getMinutes())}`;
      if (a.time === hm && (!a.days.length || a.days.includes(n.getDay())) && S.fired[a.id] !== mk) {
        S.fired[a.id] = mk; if (!a.days.length) a.enabled = false; save();
        startSession(a); break;
      }
    }
  }
  checkTick();
}

/* ---------- boot ---------- */
load(); applyTheme(); render();
if (S.session) { if (S.session.phase === 'done') renderDone(); else if (NATIVE) renderSession(); else renderTapToResume(); }
setInterval(tick, 1000); tick(); keepAwake();
if (!NATIVE && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => { });
window.WAKEY_VERSION = '2.8';
if ('serviceWorker' in navigator) { let rl = false; navigator.serviceWorker.addEventListener('controllerchange', () => { if (rl || !navigator.serviceWorker.controller) return; rl = true; if (!S.session) location.reload(); }); }
window.Wakey = { S: () => S, startSession, save, render, renderSession };
window.WAKEY_OK = true;
window.wakeyNativeRing = () => {
  if (!NATIVE) return; const id = NATIVE.takeLaunchAlarm(); if (!id) return;
  if (S.session) { if (S.session.phase === 'ring' || S.session.phase === 'chal') renderSession(); return; }
  if (id === 'check') { checkTick(); return; }
  if (id === 'resume') { try { NATIVE.ringStop(); NATIVE.setLock(false); } catch (e) { } return; } // nothing left to resume
  const a = S.alarms.find(x => x.id === id); if (!a) return;
  const n = new Date(); S.fired[a.id] = `${dkey(n)} ${pad2(n.getHours())}:${pad2(n.getMinutes())}`; if (!a.days.length) a.enabled = false;
  startSession(a);
};
if (NATIVE) { syncNative(); window.wakeyNativeRing(); if (S.session && S.session.phase !== 'done' && !NATIVE.isRinging() && S.session.phase !== 'snooze') Snd.start(S.session.sound, true); }
// Tell the Android app the first screen (ring screen if an alarm is on) is drawn, so it removes its instant splash.
if (NATIVE && NATIVE.ready) requestAnimationFrame(() => { try { NATIVE.ready(); } catch (e) { } });
