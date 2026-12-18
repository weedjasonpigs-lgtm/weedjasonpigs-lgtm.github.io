/* ==========================================================================
   FLAPSCAPE 3D
   A juicy little 3D flappy experience. Built with three.js, no build step.
   ========================================================================== */
(function () {
  'use strict';

  /* ------------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------------ */
  const TAU = Math.PI * 2;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
  const rand = (a, b) => a + Math.random() * (b - a);
  const randSign = () => (Math.random() < 0.5 ? -1 : 1);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ------------------------------------------------------------------------
     DOM
     ------------------------------------------------------------------------ */
  const $ = (id) => document.getElementById(id);
  const dom = {
    body: document.body,
    canvas: $('game-canvas'),
    flash: $('flash'),
    loading: $('loading'),
    fatal: $('fatal'),
    fatalMsg: $('fatal-msg'),
    btnSound: $('btn-sound'),
    btnPause: $('btn-pause'),
    btnStart: $('btn-start'),
    btnRetry: $('btn-retry'),
    btnHome: $('btn-home'),
    btnResume: $('btn-resume'),
    btnQuit: $('btn-quit'),
    screenStart: $('screen-start'),
    screenPause: $('screen-pause'),
    screenOver: $('screen-over'),
    scoreboard: $('scoreboard'),
    scoreValue: $('score-value'),
    hudBest: $('hud-best'),
    featherMeter: $('feather-meter'),
    pips: Array.prototype.slice.call(document.querySelectorAll('#feather-meter .pips i')),
    startBest: $('start-best'),
    biomeBanner: $('biome-banner'),
    bannerKicker: $('banner-kicker'),
    bannerTitle: $('banner-title'),
    bannerSub: $('banner-sub'),
    callout: $('callout'),
    floatLayer: $('float-layer'),
    overKicker: $('over-kicker'),
    overTitle: $('over-title'),
    overSub: $('over-sub'),
    finalScore: $('final-score'),
    finalPipes: $('final-pipes'),
    finalFeathers: $('final-feathers'),
    finalBest: $('final-best'),
    newBest: $('new-best'),
    resultScore: document.querySelector('.result-score'),
    medal: $('medal'),
    medalName: $('medal-name'),
    btnCodeMenu: $('btn-code-menu'),
    btnCodePause: $('btn-code-pause'),
    btnCodeClose: $('btn-code-close'),
    btnCodeCancel: $('btn-code-cancel'),
    codeForm: $('code-form'),
    codeInput: $('code-input'),
    codeMessage: $('code-message'),
    btnContinueRun: $('btn-continue-run'),
    btnNewRun: $('btn-new-run'),
    btnAdminClose: $('btn-admin-close'),
    btnAdminDone: $('btn-admin-done'),
    btnResetOpen: $('btn-reset-open'),
    btnResetClose: $('btn-reset-close'),
    btnResetConfirm: $('btn-reset-confirm'),
    btnResetCancel: $('btn-reset-cancel'),
    screenResume: $('screen-resume'),
    screenCode: $('screen-code'),
    screenAdmin: $('screen-admin'),
    screenReset: $('screen-reset'),
    resetBest: $('reset-best'),
    resetSave: $('reset-save'),
    resetAdmin: $('reset-admin'),
    resumeSub: $('resume-sub'),
    resumeScore: $('resume-score'),
    resumePipes: $('resume-pipes'),
    resumeFeathers: $('resume-feathers'),
    pauseKicker: $('pause-kicker'),
    pauseTitle: $('pause-title'),
    pauseSub: $('pause-sub'),
    codeChips: Array.prototype.slice.call(document.querySelectorAll('.code-chip')),
    codeChipLabels: Array.prototype.slice.call(document.querySelectorAll('.code-chip-label')),
    hackInputs: {
      god: $('hack-god'),
      auto: $('hack-auto'),
      score: $('hack-score'),
      slow: $('hack-slow')
    }
  };

  /* ------------------------------------------------------------------------
     Local storage
     ------------------------------------------------------------------------ */
  const STORE_BEST = 'flapscape3d.best.v1';
  const STORE_MUTE = 'flapscape3d.muted.v1';
  const STORE_RUN = 'flapscape3d.run.v1';
  const STORE_ADMIN = 'flapscape3d.admin.v1';

  function loadBest() {
    try {
      const v = parseInt(window.localStorage.getItem(STORE_BEST), 10);
      return Number.isFinite(v) && v >= 0 ? v : 0;
    } catch (err) {
      return 0;
    }
  }
  function loadMuted() {
    try {
      return window.localStorage.getItem(STORE_MUTE) === '1';
    } catch (err) {
      return false;
    }
  }
  function saveBest(value) {
    try { window.localStorage.setItem(STORE_BEST, String(value)); } catch (err) { /* private mode */ }
  }
  function saveMuted(value) {
    try { window.localStorage.setItem(STORE_MUTE, value ? '1' : '0'); } catch (err) { /* private mode */ }
  }

  let bestScore = loadBest();
  let soundMuted = loadMuted();

  let adminUnlocked = false;
  const HACK_KEYS = ['god', 'auto', 'score', 'slow'];
  const hacks = { god: false, auto: false, score: false, slow: false };
  let pendingSavedRun = null;
  let activeOverlay = null;
  let overlayReturnFocus = null;

  function loadAdminState() {
    adminUnlocked = false;
    for (let i = 0; i < HACK_KEYS.length; i++) hacks[HACK_KEYS[i]] = false;
    try {
      const raw = JSON.parse(window.localStorage.getItem(STORE_ADMIN) || 'null');
      if (raw && typeof raw === 'object') {
        adminUnlocked = raw.unlocked === true;
        if (adminUnlocked) {
          for (let i = 0; i < HACK_KEYS.length; i++) hacks[HACK_KEYS[i]] = raw[HACK_KEYS[i]] === true;
        }
      }
    } catch (err) { /* private mode or corrupt data */ }
  }

  function saveAdminState() {
    try {
      window.localStorage.setItem(STORE_ADMIN, JSON.stringify({
        unlocked: adminUnlocked,
        god: hacks.god,
        auto: hacks.auto,
        score: hacks.score,
        slow: hacks.slow
      }));
    } catch (err) { /* private mode */ }
  }

  /* ------------------------------------------------------------------------
     Tuning
     ------------------------------------------------------------------------ */
  const GRAVITY = 27;
  const FLAP_VELOCITY = 8.1;
  const MAX_FALL_SPEED = 12.5;
  const BIRD_RADIUS = 0.4;
  const BIRD_START_Y = 1.35;
  const BIRD_VISUAL_SCALE = 1.15;
  const PIPE_COLLISION_HALF = 1.28;
  const PIPE_TOP = 22;
  const WATER_Y = -6.4;
  const WATER_KILL_Y = WATER_Y + 0.86;
  const FIRST_PIPE_X = 14.5;
  const SPAWN_AHEAD = 50;
  const BASE_SPEED = 5.2;
  const MAX_SPEED = 8.0;
  const BASE_GAP = 3.55;
  const MIN_GAP = 2.95;
  const MIN_GAP_VARIED = 2.85;
  const MAX_GAP_VARIED = 4.8;
  const SCORE_HACK_MULT = 5;
  const SLOWMO_SCALE = 0.55;
  const SAVE_INTERVAL = 1.5;
  const MIN_GAP_CENTER = -2.15;
  const MAX_GAP_CENTER = 5.35;
  const FEATHER_CHANCE = 0.6;
  const BIOME_EVERY = 8;
  const NEAR_MISS = 0.42;
  const MAX_DT = 0.05;
  const GAME_OVER_DELAY = 0.95;
  const CLOUD_SPAN = 190;
  const ISLAND_SPAN = 190;
  const SPIRE_SPAN = 190;

  const BIOME_ORDER = ['day', 'sunset', 'night'];

  function isFiniteNumber(v) {
    return typeof v === 'number' && Number.isFinite(v);
  }

  function clearSavedRun() {
    pendingSavedRun = null;
    try { window.localStorage.removeItem(STORE_RUN); } catch (err) { /* private mode */ }
  }

  function readSavedRun() {
    let data = null;
    try {
      data = JSON.parse(window.localStorage.getItem(STORE_RUN) || 'null');
    } catch (err) {
      data = null;
    }
    if (!data || data.v !== 1 || !data.bird || !Array.isArray(data.pipes)) {
      if (data !== null) clearSavedRun();
      return null;
    }
    const valid =
      isFiniteNumber(data.score) && data.score > 0 &&
      isFiniteNumber(data.pipesCleared) && isFiniteNumber(data.feathers) && isFiniteNumber(data.elapsed) &&
      isFiniteNumber(data.bird.x) && isFiniteNumber(data.bird.y) && isFiniteNumber(data.bird.vy) &&
      data.pipes.length <= 80 &&
      data.pipes.every(function (p) {
        return p && isFiniteNumber(p.x) && isFiniteNumber(p.gapY) && isFiniteNumber(p.gap) &&
          p.gap > 1.8 && p.gap < 7 && (!p.feather || isFiniteNumber(p.feather.baseY));
      }) &&
      isFiniteNumber(data.nextPipeX) && isFiniteNumber(data.lastGapY) &&
      isFiniteNumber(data.biomeIndex);
    if (!valid) {
      clearSavedRun();
      return null;
    }
    return data;
  }

  const PALETTE_DEFS = {
    day: {
      name: 'SUNNY ISLES',
      subtitle: 'Clear skies, steady wings.',
      skyTop: '#1673e2', horizon: '#8bd6ff', lower: '#c8f1ff', sun: '#ffe7a2', fog: '#8bd3f5',
      oceanDeep: '#075f96', oceanShallow: '#25c6d8', oceanFoam: '#e4feff',
      hemiSky: '#e3f6ff', hemiGround: '#48b7a6', light: '#fff1ca', cloud: '#ffffff', cloudGlow: '#ffffff',
      hemiIntensity: 1.28, lightIntensity: 2.85, stars: 0, night: 0, cloudGlowIntensity: 0.16,
      sunDir: [0.8, 0.2, -0.42]
    },
    sunset: {
      name: 'GOLDEN HOUR',
      subtitle: 'The horizon catches fire.',
      skyTop: '#463a9e', horizon: '#ff9a62', lower: '#ffc98f', sun: '#ffbe6a', fog: '#f0a077',
      oceanDeep: '#29336e', oceanShallow: '#f07a9f', oceanFoam: '#ffe2c2',
      hemiSky: '#ffc7a5', hemiGround: '#493a80', light: '#ffb27a', cloud: '#ffe2c8', cloudGlow: '#ffb48a',
      hemiIntensity: 1.32, lightIntensity: 2.35, stars: 0.3, night: 0.3, cloudGlowIntensity: 0.13,
      sunDir: [0.84, 0.09, -0.4]
    },
    night: {
      name: 'STARLIT SKY',
      subtitle: 'Follow the moonlit feathers.',
      skyTop: '#04092b', horizon: '#28377c', lower: '#0f1a44', sun: '#eef3ff', fog: '#1a2760',
      oceanDeep: '#061030', oceanShallow: '#1c4f8a', oceanFoam: '#a5ddff',
      hemiSky: '#6e82dd', hemiGround: '#12234f', light: '#9fbcff', cloud: '#8796d2', cloudGlow: '#243a8a',
      hemiIntensity: 1.3, lightIntensity: 2.0, stars: 1, night: 1, cloudGlowIntensity: 0.28,
      sunDir: [0.78, 0.21, -0.4]
    }
  };
  const COLOR_KEYS = ['skyTop', 'horizon', 'lower', 'sun', 'fog', 'oceanDeep', 'oceanShallow', 'oceanFoam', 'hemiSky', 'hemiGround', 'light', 'cloud', 'cloudGlow'];
  const SCALAR_KEYS = ['hemiIntensity', 'lightIntensity', 'stars', 'night', 'cloudGlowIntensity'];

  const RANKS = [
    { min: 30, key: 'legend', label: 'SKY LEGEND' },
    { min: 18, key: 'chaser', label: 'STORM CHASER' },
    { min: 10, key: 'rider', label: 'CLOUD RIDER' },
    { min: 5, key: 'scout', label: 'SKY SCOUT' },
    { min: 0, key: 'hatchling', label: 'HATCHLING' }
  ];

  const RANK_MESSAGES = {
    hatchling: ['Every legend starts with a wobbly first flap.', 'The sky is big. You are tiny. This is fine.'],
    scout: ['The breeze is starting to know your name.', 'Clean lines. Bright wings. Keep climbing.'],
    rider: ['You and the clouds are on speaking terms now.', 'That is real flying. The pillars noticed.'],
    chaser: ['The weather is getting dramatic. So are you.', 'A storm is nothing compared to those wings.'],
    legend: ['The sky tells stories about flights like that one.', 'Absolute legend behaviour. The moon approves.']
  };
  const DEATH_LINES = {
    pillar: ['Those jade pillars are tougher than they look.', 'A bold line. A painful stop.', 'So close. You will feel that gap next time.'],
    water: ['A brave dive. The sea wins this round.', 'Gravity: 1. Bird: 0.', 'Even legends need a little lift.']
  };
  const NEW_BEST_LINES = ['A new personal best. The sky is taking notes.', 'Higher. Further. Better. Keep going.', 'New best! The clouds are impressed.'];

  /* ------------------------------------------------------------------------
     Audio (Web Audio API, fully synthesized)
     ------------------------------------------------------------------------ */
  const Audio = (function () {
    const MASTER = 0.5;
    let ctx = null;
    let master = null;
    let enabled = true;
    let noiseBuffer = null;
    let windGain = null;
    let windFilter = null;
    let windLevel = -1;

    function ensure() {
      if (ctx) {
        if (ctx.state === 'suspended') ctx.resume().catch(function () {});
        return ctx;
      }
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      try {
        ctx = new Ctor();
      } catch (err) {
        ctx = null;
        return null;
      }
      master = ctx.createGain();
      master.gain.value = enabled ? MASTER : 0;
      master.connect(ctx.destination);

      const len = Math.floor(ctx.sampleRate * 1.6);
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.2;
      }

      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      src.loop = true;
      windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 420;
      windFilter.Q.value = 0.7;
      windGain = ctx.createGain();
      windGain.gain.value = 0;
      src.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(master);
      src.start(0);
      return ctx;
    }

    function unlock() {
      const c = ensure();
      if (c && c.state === 'suspended') c.resume().catch(function () {});
    }

    function setEnabled(on) {
      enabled = !!on;
      if (master && ctx) master.gain.setTargetAtTime(enabled ? MASTER : 0, ctx.currentTime, 0.03);
    }

    function setWind(level) {
      if (!ctx || !windGain) return;
      const target = enabled ? clamp(level, 0, 1) : 0;
      if (Math.abs(target - windLevel) < 0.015) return;
      windLevel = target;
      const now = ctx.currentTime;
      windGain.gain.setTargetAtTime(0.012 + target * 0.052, now, 0.45);
      windFilter.frequency.setTargetAtTime(360 + target * 560, now, 0.45);
    }

    function tone(freq, dur, opts) {
      if (!ctx) return;
      opts = opts || {};
      const type = opts.type || 'sine';
      const gain = opts.gain == null ? 0.1 : opts.gain;
      const delay = opts.delay || 0;
      const attack = opts.attack || 0.008;
      const t = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freq), t);
      if (opts.endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, attack + 0.02));
      osc.connect(g);
      g.connect(master);
      osc.start(t);
      osc.stop(t + dur + 0.06);
    }

    function hiss(dur, opts) {
      if (!ctx || !noiseBuffer) return;
      opts = opts || {};
      const gain = opts.gain == null ? 0.05 : opts.gain;
      const delay = opts.delay || 0;
      const t = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = opts.type || 'bandpass';
      f.frequency.setValueAtTime(opts.freq || 800, t);
      f.Q.value = opts.q == null ? 0.8 : opts.q;
      if (opts.endFreq) f.frequency.exponentialRampToValueAtTime(opts.endFreq, t + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f);
      f.connect(g);
      g.connect(master);
      src.start(t);
      src.stop(t + dur + 0.06);
    }

    function start() {
      tone(392, 0.16, { type: 'triangle', gain: 0.055 });
      tone(523.25, 0.16, { type: 'triangle', gain: 0.055, delay: 0.06 });
      tone(783.99, 0.22, { type: 'triangle', gain: 0.065, delay: 0.12 });
      hiss(0.35, { gain: 0.03, freq: 500, endFreq: 2100 });
    }
    function flap() {
      hiss(0.1, { gain: 0.04, freq: 700, endFreq: 1600 });
      tone(560, 0.09, { gain: 0.03, endFreq: 740 });
    }
    function score() {
      tone(880, 0.09, { type: 'triangle', gain: 0.05 });
      tone(1318.5, 0.13, { type: 'triangle', gain: 0.05, delay: 0.055 });
    }
    function near() {
      tone(659.3, 0.08, { gain: 0.03 });
    }
    function feather() {
      const notes = [987.8, 1318.5, 1568, 1975.5];
      for (let i = 0; i < notes.length; i++) tone(notes[i], 0.16, { type: 'triangle', gain: 0.05, delay: i * 0.045 });
      tone(1568, 0.38, { gain: 0.03, delay: 0.18 });
      hiss(0.25, { gain: 0.018, freq: 3000, endFreq: 5200 });
    }
    function shieldUp() {
      const notes = [523.25, 659.25, 784, 1046.5];
      for (let i = 0; i < notes.length; i++) tone(notes[i], 0.32, { gain: 0.05, delay: i * 0.045 });
      hiss(0.45, { gain: 0.022, freq: 1500, endFreq: 4500 });
    }
    function shieldBreak() {
      hiss(0.35, { gain: 0.08, freq: 1800, endFreq: 600 });
      tone(700, 0.38, { type: 'sawtooth', gain: 0.05, endFreq: 160 });
      tone(1046.5, 0.25, { type: 'triangle', gain: 0.055, delay: 0.02 });
      tone(1568, 0.3, { type: 'triangle', gain: 0.035, delay: 0.08 });
    }
    function hit() {
      hiss(0.28, { gain: 0.1, freq: 700, endFreq: 160, type: 'lowpass' });
      tone(200, 0.32, { type: 'sawtooth', gain: 0.07, endFreq: 55 });
      tone(96, 0.36, { gain: 0.11, endFreq: 45 });
    }
    function splash() {
      hiss(0.55, { gain: 0.09, freq: 1600, endFreq: 350, type: 'lowpass' });
      tone(320, 0.3, { gain: 0.03, endFreq: 140, delay: 0.04 });
      tone(520, 0.22, { gain: 0.026, delay: 0.15, endFreq: 900 });
    }
    function click() {
      tone(660, 0.045, { type: 'triangle', gain: 0.028 });
    }
    return {
      unlock: unlock, setEnabled: setEnabled, setWind: setWind,
      start: start, flap: flap, score: score, near: near, feather: feather,
      shieldUp: shieldUp, shieldBreak: shieldBreak, hit: hit, splash: splash,
      click: click
    };
  })();

  /* ------------------------------------------------------------------------
     Runtime state
     ------------------------------------------------------------------------ */
  const game = {
    state: 'menu',
    score: 0,
    pipesCleared: 0,
    feathers: 0,
    featherCharge: 0,
    shield: false,
    invulnerable: 0,
    elapsed: 0,
    speed: BASE_SPEED,
    biomeIndex: 0,
    menuBlend: 1,
    menuTarget: 1,
    followY: BIRD_START_Y,
    fov: 50,
    shake: 0,
    newBestThisRun: false,
    deathCause: 'pillar',
    deathTimer: 0,
    overAge: 0,
    hitstop: 0,
    splashed: false,
    nextPipeX: FIRST_PIPE_X,
    lastGapY: BIRD_START_Y,
    godCooldown: 0,
    saveTimer: SAVE_INTERVAL,
    trailTimer: 0,
    menuTrailTimer: 0,
    windTimer: 0,
    lastNear: -10,
    firstFrame: false,
    hasRendered: false,
    fontsReady: false,
    revealed: false
  };

  const bird = {
    x: 0,
    y: BIRD_START_Y,
    vy: 0,
    tilt: 0,
    yaw: -0.56,
    deathRoll: 0,
    deathRollVel: 0,
    wingPhase: 0,
    wingEnergy: 0,
    squash: 0,
    blinkClock: 2.6,
    blinkT: 1,
    shieldVis: 0,
    pitchOffset: 0
  };

  /* ------------------------------------------------------------------------
     Three.js world references
     ------------------------------------------------------------------------ */
  let THREE_OK = typeof window.THREE !== 'undefined';
  let renderer, scene, camera, layout, worldTime = 0;
  let sky, skyMat, stars, starMat, ocean, oceanMat;
  let hemi, sunLight, cloudMat;
  let currentPalette, targetPalette, palettes;
  let birdRoot, birdModel, wingL, wingR, bubble, shieldBubbleMat;
  let eyeGroups = [], pupils = [], feetParts = [], scarfSegments = [];
  let sparkles, splashRings = [];
  let pipes = [];
  let clouds = [], islands = [], spires = [];
  let FX = null;
  const SHARED = {};
  let debrisPool = [];
  let bannerTimer = 0;

  /* ------------------------------------------------------------------------
     Small DOM helpers
     ------------------------------------------------------------------------ */
  function setScreenActive(el, active) {
    if (!el) return;
    el.classList.toggle('is-active', active);
    el.setAttribute('aria-hidden', active ? 'false' : 'true');
  }

  function retriggerClass(el, className) {
    if (!el) return;
    el.classList.remove(className);
    void el.offsetWidth;
    el.classList.add(className);
  }

  function setState(next) {
    if (game.state === next) return;
    game.state = next;
    dom.body.dataset.state = next;
    const isMenu = next === 'menu';
    const isPaused = next === 'paused';
    const isOver = next === 'over';
    setScreenActive(dom.screenStart, isMenu);
    setScreenActive(dom.screenPause, isPaused);
    setScreenActive(dom.screenOver, isOver);
    const showScoreboard = next === 'playing' || next === 'paused' || next === 'dying';
    dom.scoreboard.setAttribute('aria-hidden', showScoreboard ? 'false' : 'true');
    game.menuTarget = isMenu ? 1 : (isOver ? 0.62 : 0);
    if (next === 'playing') {
      game.hitstop = 0;
    }
  }

  /* ------------------------------------------------------------------------
     Overlay flow: saved-run welcome, secret codes, OP Admin hacks
     ------------------------------------------------------------------------ */
  function overlayElement(name) {
    if (name === 'resume') return dom.screenResume;
    if (name === 'code') return dom.screenCode;
    if (name === 'admin') return dom.screenAdmin;
    if (name === 'reset') return dom.screenReset;
    return null;
  }

  function setUnderlyingScreensInert(inert) {
    [dom.screenStart, dom.screenPause, dom.screenOver].forEach(function (el) {
      if (el) el.inert = !!inert;
    });
  }

  function syncHackInputs() {
    for (let i = 0; i < HACK_KEYS.length; i++) {
      const key = HACK_KEYS[i];
      const input = dom.hackInputs[key];
      if (input) input.checked = !!hacks[key];
    }
  }

  function syncAdminUi() {
    dom.body.classList.toggle('admin-unlocked', !!adminUnlocked);
    for (let i = 0; i < dom.codeChips.length; i++) dom.codeChips[i].classList.toggle('is-unlocked', !!adminUnlocked);
    for (let i = 0; i < dom.codeChipLabels.length; i++) dom.codeChipLabels[i].textContent = adminUnlocked ? 'OP HACKS' : 'ENTER CODE';
    syncHackInputs();
  }

  function applyHackInputs() {
    for (let i = 0; i < HACK_KEYS.length; i++) {
      const key = HACK_KEYS[i];
      const input = dom.hackInputs[key];
      if (input) hacks[key] = !!input.checked;
    }
    saveAdminState();
  }

  function fillResumeOverlay() {
    if (!pendingSavedRun) return;
    const saved = pendingSavedRun;
    if (dom.resumeSub) dom.resumeSub.textContent = 'You left the sky at score ' + Math.round(saved.score) + '. Pick it up right where you left off.';
    if (dom.resumeScore) dom.resumeScore.textContent = String(Math.round(saved.score));
    if (dom.resumePipes) dom.resumePipes.textContent = String(Math.round(saved.pipesCleared || 0));
    if (dom.resumeFeathers) dom.resumeFeathers.textContent = String(Math.round(saved.feathers || 0));
  }

  function setCodeMessage(html, kind) {
    if (!dom.codeMessage) return;
    dom.codeMessage.innerHTML = html;
    dom.codeMessage.classList.toggle('error', kind === 'error');
    dom.codeMessage.classList.toggle('success', kind === 'success');
  }

  function resetCodeForm() {
    if (dom.codeInput) dom.codeInput.value = '';
    setCodeMessage('', '');
    const card = dom.codeForm ? dom.codeForm.closest('.card') : null;
    if (card) card.classList.remove('shake');
  }

  function openOverlay(name, shouldFocus) {
    const el = overlayElement(name);
    if (!el) return;
    if (!activeOverlay) overlayReturnFocus = document.activeElement;
    ['resume', 'code', 'admin', 'reset'].forEach(function (key) {
      const target = overlayElement(key);
      if (!target) return;
      const selected = target === el;
      target.classList.toggle('is-active', selected);
      target.setAttribute('aria-hidden', selected ? 'false' : 'true');
      target.inert = !selected;
    });
    activeOverlay = name;
    dom.body.classList.add('has-overlay');
    setUnderlyingScreensInert(true);
    if (name === 'resume') fillResumeOverlay();
    else if (name === 'code') resetCodeForm();
    else if (name === 'admin') syncHackInputs();
    else if (name === 'reset') fillResetOverlay();
    if (shouldFocus) {
      setTimeout(function () {
        if (activeOverlay !== name) return;
        let target = null;
        if (name === 'code') target = dom.codeInput;
        else if (name === 'resume') target = dom.btnContinueRun;
        else if (name === 'admin') target = dom.hackInputs.god || dom.btnAdminDone;
        else if (name === 'reset') target = dom.btnResetCancel;
        if (target && target.focus) target.focus({ preventScroll: true });
      }, 90);
    }
  }

  function closeOverlay(focusReturn) {
    if (!activeOverlay) return;
    ['resume', 'code', 'admin', 'reset'].forEach(function (key) {
      const target = overlayElement(key);
      if (!target) return;
      target.classList.remove('is-active');
      target.setAttribute('aria-hidden', 'true');
      target.inert = true;
    });
    activeOverlay = null;
    dom.body.classList.remove('has-overlay');
    setUnderlyingScreensInert(false);
    const target = overlayReturnFocus;
    overlayReturnFocus = null;
    if (focusReturn !== false) {
      setTimeout(function () {
        if (activeOverlay) return;
        let next = null;
        // Land on the obvious next action rather than the chip that opened the dialog,
        // so Space keeps meaning "start / resume" once the overlay is gone.
        if (game.state === 'menu') next = dom.btnStart;
        else if (game.state === 'paused') next = dom.btnResume;
        else if (game.state === 'over') next = dom.btnRetry;
        if (!next && target && target.isConnected && target.focus && target.offsetParent !== null) next = target;
        if (next && next.focus) {
          next.focus({ preventScroll: true });
        } else if (document.activeElement && document.activeElement.blur) {
          document.activeElement.blur();
        }
      }, 70);
    }
  }

  function resetAllOverlays() {
    ['resume', 'code', 'admin', 'reset'].forEach(function (key) {
      const el = overlayElement(key);
      if (!el) return;
      el.classList.remove('is-active');
      el.setAttribute('aria-hidden', 'true');
      el.inert = true;
    });
    setUnderlyingScreensInert(false);
    dom.body.classList.remove('has-overlay');
    activeOverlay = null;
    overlayReturnFocus = null;
  }

  function openCodeOrAdmin() {
    if (activeOverlay) return;
    if (!game.revealed) return;
    if (game.state !== 'menu' && game.state !== 'paused' && game.state !== 'over') return;
    if (adminUnlocked) openOverlay('admin', true);
    else openOverlay('code', true);
  }

  function fillResetOverlay() {
    if (dom.resetBest) dom.resetBest.textContent = String(bestScore);
    const hasSave = !!(pendingSavedRun || readSavedRun());
    if (dom.resetSave) dom.resetSave.textContent = hasSave ? 'YES' : 'NONE';
    if (dom.resetAdmin) dom.resetAdmin.textContent = adminUnlocked ? 'UNLOCKED' : 'LOCKED';
  }

  function openResetDialog() {
    if (activeOverlay || !game.revealed) return;
    if (game.state !== 'menu' && game.state !== 'paused' && game.state !== 'over') return;
    openOverlay('reset', true);
  }

  function eraseStoredProgress() {
    clearSavedRun();
    pendingSavedRun = null;
    bestScore = 0;
    adminUnlocked = false;
    for (let i = 0; i < HACK_KEYS.length; i++) hacks[HACK_KEYS[i]] = false;
    try {
      window.localStorage.removeItem(STORE_BEST);
      window.localStorage.removeItem(STORE_RUN);
      window.localStorage.removeItem(STORE_ADMIN);
    } catch (err) { /* private mode */ }
  }

  function confirmResetProgress() {
    if (activeOverlay !== 'reset') return;
    const stateBefore = game.state;
    Audio.unlock();
    Audio.click();
    closeOverlay(false);
    eraseStoredProgress();
    syncAdminUi();
    if (stateBefore === 'menu') {
      resetRun(true);
      setState('menu');
      game.menuBlend = 1;
      game.menuTarget = 1;
      setPauseCopy('normal');
      Audio.setWind(0);
    } else {
      goHome();
    }
    setScoreDisplay(false);
    updateMeter(-1);
    setTimeout(function () {
      if (activeOverlay) return;
      if (game.state === 'menu' && dom.btnStart) dom.btnStart.focus({ preventScroll: true });
    }, 80);
  }

  function setPauseCopy(mode) {
    if (!dom.pauseKicker) return;
    if (mode === 'restored') {
      dom.pauseKicker.textContent = 'RUN RESTORED';
      dom.pauseTitle.textContent = 'RIGHT WHERE YOU LEFT IT';
      dom.pauseSub.textContent = 'Your saved run is ready. Take a breath, then pick up the sky.';
    } else {
      dom.pauseKicker.textContent = 'FLIGHT PAUSED';
      dom.pauseTitle.textContent = 'TAKE A BREATHER';
      dom.pauseSub.textContent = 'Your wings will wait. The sky isn\'t going anywhere.';
    }
  }

  function handleCodeSubmit() {
    const raw = dom.codeInput ? dom.codeInput.value : '';
    const code = raw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    if (!code) {
      setCodeMessage('Type a code first — the sky is listening.', 'error');
      return;
    }
    const accepted = code === 'OPADMIN' || code === 'OPADMINHACKS' || code === 'ADMIN';
    if (!accepted) {
      setCodeMessage('That code isn\'t in the sky.', 'error');
      const card = dom.codeForm ? dom.codeForm.closest('.card') : null;
      if (card) retriggerClass(card, 'shake');
      if (dom.codeInput) { dom.codeInput.focus(); dom.codeInput.select(); }
      return;
    }
    adminUnlocked = true;
    for (let i = 0; i < HACK_KEYS.length; i++) hacks[HACK_KEYS[i]] = true;
    saveAdminState();
    syncAdminUi();
    if (dom.codeInput) dom.codeInput.value = '';
    Audio.unlock();
    Audio.shieldUp();
    flashScreen('rgba(255,212,110,0.38)', 0.35, 550);
    openOverlay('admin', true);
  }

  function flashScreen(color, peak, duration) {
    if (!dom.flash) return;
    const p = reduceMotion ? peak * 0.4 : peak;
    dom.flash.style.background = 'radial-gradient(ellipse at center, rgba(255,255,255,0) 22%, ' + color + ' 100%)';
    const old = dom.flash.getAnimations ? dom.flash.getAnimations() : [];
    for (let i = 0; i < old.length; i++) old[i].cancel();
    if (dom.flash.animate) {
      dom.flash.animate([{ opacity: p }, { opacity: 0 }], { duration: duration || 450, easing: 'ease-out' });
    }
  }

  function bangScore() {
    retriggerClass(dom.scoreValue, 'bump');
  }

  function setHudBest() {
    if (dom.hudBest) dom.hudBest.textContent = String(Math.max(bestScore, game.score));
    if (dom.startBest) dom.startBest.textContent = String(bestScore);
  }

  function setScoreDisplay(bump) {
    if (dom.scoreValue) dom.scoreValue.textContent = String(game.score);
    if (dom.scoreValue) dom.scoreValue.classList.toggle('is-record', game.newBestThisRun && game.score > 0);
    setHudBest();
    if (bump) bangScore();
  }

  function updateMeter(popIndex) {
    if (!dom.featherMeter) return;
    for (let i = 0; i < dom.pips.length; i++) {
      const on = i < game.featherCharge;
      dom.pips[i].classList.toggle('on', on);
      if (popIndex === i) retriggerClass(dom.pips[i], 'pop');
    }
    dom.featherMeter.classList.toggle('shield-on', game.shield);
    dom.featherMeter.setAttribute('aria-label', game.shield ? 'Shield active' : 'Feathers ' + game.featherCharge + ' of 3');
  }

  function showCallout(text, type) {
    if (!dom.callout) return;
    dom.callout.textContent = text;
    dom.callout.dataset.type = type || 'near';
    retriggerClass(dom.callout, 'show');
  }

  function showBiomeBanner(palette) {
    if (!dom.biomeBanner) return;
    dom.bannerKicker.textContent = 'NOW ENTERING';
    dom.bannerTitle.textContent = palette.name;
    dom.bannerSub.textContent = palette.subtitle;
    retriggerClass(dom.biomeBanner, 'show');
    if (bannerTimer) clearTimeout(bannerTimer);
    bannerTimer = setTimeout(function () {
      bannerTimer = 0;
      if (dom.biomeBanner) dom.biomeBanner.classList.remove('show');
    }, 3400);
  }

  function clearTransientUi() {
    if (dom.biomeBanner) dom.biomeBanner.classList.remove('show');
    if (dom.callout) dom.callout.classList.remove('show');
    if (dom.floatLayer) dom.floatLayer.replaceChildren ? dom.floatLayer.replaceChildren() : (dom.floatLayer.innerHTML = '');
  }

  function floatWorldText(x, y, z, text) {
    if (!dom.floatLayer) return;
    if (!camera) return;
    camera.updateMatrixWorld();
    const v = new THREE.Vector3(x, y, z).project(camera);
    if (v.z > 1) return;
    const el = document.createElement('div');
    el.className = 'float-score';
    el.textContent = text;
    el.style.left = ((v.x * 0.5 + 0.5) * window.innerWidth).toFixed(1) + 'px';
    el.style.top = ((-v.y * 0.5 + 0.5) * window.innerHeight).toFixed(1) + 'px';
    dom.floatLayer.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1100);
  }

  /* ------------------------------------------------------------------------
     Toast / screen labels
     ------------------------------------------------------------------------ */
  function syncSoundUi() {
    dom.body.classList.toggle('is-muted', soundMuted);
    if (dom.btnSound) {
      dom.btnSound.setAttribute('aria-pressed', soundMuted ? 'true' : 'false');
      dom.btnSound.setAttribute('aria-label', soundMuted ? 'Unmute sound' : 'Mute sound');
    }
  }

  function toggleSound() {
    soundMuted = !soundMuted;
    saveMuted(soundMuted);
    Audio.setEnabled(!soundMuted);
    syncSoundUi();
    if (!soundMuted) {
      Audio.unlock();
      Audio.click();
    }
  }

  /* ------------------------------------------------------------------------
     Renderer, lights, sky, sea, stars
     ------------------------------------------------------------------------ */
  function initRenderer() {
    if (!THREE_OK) throw new Error('Three.js failed to load');
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    renderer = new THREE.WebGLRenderer({
      canvas: dom.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      stencil: false
    });
    if (!renderer || !renderer.getContext()) throw new Error('WebGL unavailable');
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.75 : 2));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x9fd4ee, 1);

    scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x9fd4ee, 38, 155);

    camera = new THREE.PerspectiveCamera(50, window.innerWidth / Math.max(1, window.innerHeight), 0.1, 380);
    camera.position.set(-7, 2.75, 11.4);
    camera.lookAt(4.8, 1.15, 0);
    layout = computeLayout();
    game.fov = layout.play.fov;
    camera.fov = layout.play.fov;
    camera.updateProjectionMatrix();
  }

  function computeLayout() {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    if (aspect < 0.82) {
      return {
        name: 'portrait',
        play: { a: 9.2, b: 8.3, baseY: 3.0, lookX: 4.3, lookY: 1.2, fov: 68 },
        menu: { a: 5.9, b: 8.8, baseY: 2.4, lookX: 0.55, lookY: 1.0, fov: 64 }
      };
    }
    if (aspect < 1.15) {
      return {
        name: 'tall',
        play: { a: 8.0, b: 9.8, baseY: 2.85, lookX: 4.5, lookY: 1.15, fov: 58 },
        menu: { a: 5.2, b: 10.4, baseY: 2.35, lookX: 0.55, lookY: 1.0, fov: 58 }
      };
    }
    if (aspect > 1.9 && window.innerHeight < 500) {
      return {
        name: 'short',
        play: { a: 5.6, b: 8.9, baseY: 2.55, lookX: 4.2, lookY: 1.15, fov: 50 },
        menu: { a: 3.8, b: 9.8, baseY: 2.3, lookX: 0.5, lookY: 1.0, fov: 50 }
      };
    }
    return {
      name: 'wide',
      play: { a: 7.0, b: 11.4, baseY: 2.75, lookX: 4.8, lookY: 1.15, fov: 50 },
      menu: { a: 4.6, b: 12.25, baseY: 2.3, lookX: 0.55, lookY: 1.05, fov: 50 }
    };
  }

  function buildPalettes() {
    const out = {};
    for (let i = 0; i < BIOME_ORDER.length; i++) {
      const key = BIOME_ORDER[i];
      const d = PALETTE_DEFS[key];
      const p = {
        name: d.name,
        subtitle: d.subtitle,
        sunDir: new THREE.Vector3(d.sunDir[0], d.sunDir[1], d.sunDir[2]).normalize()
      };
      for (let c = 0; c < COLOR_KEYS.length; c++) p[COLOR_KEYS[c]] = new THREE.Color(d[COLOR_KEYS[c]]);
      for (let s = 0; s < SCALAR_KEYS.length; s++) p[SCALAR_KEYS[s]] = d[SCALAR_KEYS[s]];
      out[key] = p;
    }
    return out;
  }

  function initEnvironment() {
    palettes = buildPalettes();
    currentPalette = { name: palettes.day.name, subtitle: palettes.day.subtitle, sunDir: palettes.day.sunDir.clone() };
    for (let i = 0; i < COLOR_KEYS.length; i++) currentPalette[COLOR_KEYS[i]] = palettes.day[COLOR_KEYS[i]].clone();
    for (let i = 0; i < SCALAR_KEYS.length; i++) currentPalette[SCALAR_KEYS[i]] = palettes.day[SCALAR_KEYS[i]];
    targetPalette = palettes.day;

    // Lights
    hemi = new THREE.HemisphereLight(palettes.day.hemiSky, palettes.day.hemiGround, palettes.day.hemiIntensity);
    scene.add(hemi);

    sunLight = new THREE.DirectionalLight(palettes.day.light, palettes.day.lightIntensity);
    sunLight.position.set(9, 19, 10);
    sunLight.target.position.set(4, 1, 0);
    sunLight.castShadow = true;
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const mapSize = coarse ? 1024 : 2048;
    sunLight.shadow.mapSize.set(mapSize, mapSize);
    sunLight.shadow.camera.left = -19;
    sunLight.shadow.camera.right = 19;
    sunLight.shadow.camera.top = 20;
    sunLight.shadow.camera.bottom = -18;
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 60;
    sunLight.shadow.camera.updateProjectionMatrix();
    sunLight.shadow.bias = -0.0004;
    sunLight.shadow.normalBias = 0.035;
    scene.add(sunLight);
    scene.add(sunLight.target);

    // Sky dome
    skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTop: { value: currentPalette.skyTop },
        uHorizon: { value: currentPalette.horizon },
        uLower: { value: currentPalette.lower },
        uSun: { value: currentPalette.sun },
        uSunDir: { value: currentPalette.sunDir },
        uNight: { value: currentPalette.night }
      },
      vertexShader: [
        'varying vec3 vDir;',
        'void main() {',
        '  vDir = normalize(position);',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uLower; uniform vec3 uSun; uniform vec3 uSunDir; uniform float uNight;',
        'varying vec3 vDir;',
        'void main() {',
        '  vec3 d = normalize(vDir);',
        '  float h = d.y;',
        '  vec3 col = mix(uHorizon, uTop, pow(clamp(h, 0.0, 1.0), 0.42));',
        '  col = mix(col, uLower, smoothstep(0.0, -0.55, h));',
        '  vec3 sd = normalize(uSunDir);',
        '  float s = clamp(dot(d, sd), 0.0, 1.0);',
        '  float disc = smoothstep(0.9996, 0.99988, s);',
        '  float halo = pow(s, 220.0) * 0.32 + pow(s, 20.0) * 0.11;',
        '  col += uSun * (disc * 1.65 + halo) * (1.0 - uNight * 0.35);',
        '  float az = pow(max(dot(normalize(vec3(d.x, 0.001, d.z)), normalize(vec3(sd.x, 0.001, sd.z))), 0.0), 5.0);',
        '  col += uSun * az * exp(-abs(h) * 7.0) * 0.12;',
        '  gl_FragColor = vec4(col, 1.0);',
        '  #include <tonemapping_fragment>',
        '  #include <colorspace_fragment>',
        '}'
      ].join('\n')
    });
    sky = new THREE.Mesh(new THREE.SphereGeometry(185, 48, 24), skyMat);
    sky.frustumCulled = false;
    sky.renderOrder = -10;
    scene.add(sky);

    // Stars
    const starCount = 260;
    const starPos = new Float32Array(starCount * 3);
    const starCol = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const az = rand(0, TAU);
      const el = Math.asin(rand(0.04, 0.98));
      const r = 158;
      starPos[i * 3] = Math.cos(el) * Math.cos(az) * r;
      starPos[i * 3 + 1] = Math.sin(el) * r;
      starPos[i * 3 + 2] = Math.cos(el) * Math.sin(az) * r;
      const b = rand(0.55, 1);
      const warm = Math.random() < 0.18;
      starCol[i * 3] = b * (warm ? 1 : 0.82);
      starCol[i * 3 + 1] = b * (warm ? 0.9 : 0.92);
      starCol[i * 3 + 2] = b * (warm ? 0.72 : 1);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
    starMat = new THREE.PointsMaterial({
      size: 2.1, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false
    });
    stars = new THREE.Points(starGeo, starMat);
    stars.frustumCulled = false;
    stars.renderOrder = -9;
    stars.visible = false;
    scene.add(stars);

    // Ocean
    const oceanGeo = new THREE.PlaneGeometry(340, 340, 96, 96);
    oceanGeo.rotateX(-Math.PI / 2);
    oceanMat = new THREE.ShaderMaterial({
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uOffset: { value: 0 },
        uDeep: { value: currentPalette.oceanDeep },
        uShallow: { value: currentPalette.oceanShallow },
        uFoam: { value: currentPalette.oceanFoam },
        uHorizon: { value: currentPalette.horizon },
        uSunColor: { value: currentPalette.sun },
        uSunDir: { value: currentPalette.sunDir }
      },
      vertexShader: [
        'uniform float uTime; uniform float uOffset;',
        'varying vec3 vWorld; varying float vWave;',
        'void main() {',
        '  vec3 p = position;',
        '  float wx = p.x + uOffset;',
        '  float wave = sin(wx * 0.27 + uTime * 0.9) * 0.20 + sin(p.z * 0.43 - uTime * 0.75) * 0.14 + sin((wx + p.z) * 0.18 + uTime * 0.55) * 0.10;',
        '  p.y += wave;',
        '  vec4 world = modelMatrix * vec4(p, 1.0);',
        '  vWorld = world.xyz;',
        '  vWave = wave;',
        '  gl_Position = projectionMatrix * viewMatrix * world;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform float uTime; uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uFoam; uniform vec3 uHorizon; uniform vec3 uSunColor; uniform vec3 uSunDir;',
        'varying vec3 vWorld; varying float vWave;',
        'void main() {',
        '  vec3 V = normalize(cameraPosition - vWorld);',
        '  float fres = pow(1.0 - clamp(V.y, 0.0, 1.0), 2.2);',
        '  float r1 = sin(vWorld.x * 0.8 + uTime * 1.3 + vWave * 5.0) * 0.5 + 0.5;',
        '  float r2 = sin(vWorld.z * 0.95 - uTime * 1.05 - vWave * 4.0) * 0.5 + 0.5;',
        '  float ripples = r1 * r2;',
        '  vec3 base = mix(uDeep, uShallow, clamp(0.32 + (vWave + 0.36) * 0.45 + ripples * 0.22, 0.0, 1.0));',
        '  base += uFoam * pow(ripples, 4.0) * 0.18;',
        '  vec3 R = reflect(-V, vec3(0.0, 1.0, 0.0));',
        '  float spec = pow(max(dot(R, normalize(uSunDir)), 0.0), 80.0);',
        '  base += uSunColor * spec * 0.8;',
        '  vec3 col = mix(base, uHorizon, fres * 0.55);',
        '  float dist = length(vWorld.xz - cameraPosition.xz);',
        '  col = mix(col, uHorizon, smoothstep(95.0, 175.0, dist));',
        '  gl_FragColor = vec4(col, 1.0);',
        '  #include <tonemapping_fragment>',
        '  #include <colorspace_fragment>',
        '}'
      ].join('\n')
    });
    ocean = new THREE.Mesh(oceanGeo, oceanMat);
    ocean.position.set(20, WATER_Y, 0);
    ocean.frustumCulled = false;
    scene.add(ocean);

    applyPalette();
  }

  function applyPalette() {
    if (!currentPalette || !scene || !skyMat) return;
    skyMat.uniforms.uTop.value.copy(currentPalette.skyTop);
    skyMat.uniforms.uHorizon.value.copy(currentPalette.horizon);
    skyMat.uniforms.uLower.value.copy(currentPalette.lower);
    skyMat.uniforms.uSun.value.copy(currentPalette.sun);
    skyMat.uniforms.uSunDir.value.copy(currentPalette.sunDir);
    skyMat.uniforms.uNight.value = currentPalette.night;

    oceanMat.uniforms.uDeep.value.copy(currentPalette.oceanDeep);
    oceanMat.uniforms.uShallow.value.copy(currentPalette.oceanShallow);
    oceanMat.uniforms.uFoam.value.copy(currentPalette.oceanFoam);
    oceanMat.uniforms.uHorizon.value.copy(currentPalette.horizon);
    oceanMat.uniforms.uSunColor.value.copy(currentPalette.sun);
    oceanMat.uniforms.uSunDir.value.copy(currentPalette.sunDir);

    scene.fog.color.copy(currentPalette.fog);
    renderer.setClearColor(currentPalette.fog, 1);
    hemi.color.copy(currentPalette.hemiSky);
    hemi.groundColor.copy(currentPalette.hemiGround);
    hemi.intensity = currentPalette.hemiIntensity;
    sunLight.color.copy(currentPalette.light);
    sunLight.intensity = currentPalette.lightIntensity;
    if (cloudMat) {
      cloudMat.color.copy(currentPalette.cloud);
      cloudMat.emissive.copy(currentPalette.cloudGlow);
      cloudMat.emissiveIntensity = currentPalette.cloudGlowIntensity;
    }
    if (starMat) {
      const op = currentPalette.stars * (0.82 + 0.18 * Math.sin(worldTime * 1.7));
      starMat.opacity = op;
      stars.visible = op > 0.012;
    }
  }

  function snapPalette(key) {
    const p = palettes[key];
    for (let i = 0; i < COLOR_KEYS.length; i++) currentPalette[COLOR_KEYS[i]].copy(p[COLOR_KEYS[i]]);
    for (let i = 0; i < SCALAR_KEYS.length; i++) currentPalette[SCALAR_KEYS[i]] = p[SCALAR_KEYS[i]];
    currentPalette.sunDir.copy(p.sunDir);
    currentPalette.name = p.name;
    currentPalette.subtitle = p.subtitle;
    targetPalette = p;
    applyPalette();
  }

  function updatePalette(dt) {
    if (!targetPalette) return;
    const k = reduceMotion ? 1 : 1 - Math.exp(-dt * 0.85);
    for (let i = 0; i < COLOR_KEYS.length; i++) {
      const key = COLOR_KEYS[i];
      currentPalette[key].lerp(targetPalette[key], k);
    }
    for (let i = 0; i < SCALAR_KEYS.length; i++) {
      const key = SCALAR_KEYS[i];
      currentPalette[key] = lerp(currentPalette[key], targetPalette[key], k);
    }
    currentPalette.sunDir.lerp(targetPalette.sunDir, k).normalize();
    currentPalette.name = targetPalette.name;
    currentPalette.subtitle = targetPalette.subtitle;
    applyPalette();
  }

  function refreshBiome(announce) {
    const idx = Math.floor(game.score / BIOME_EVERY) % BIOME_ORDER.length;
    if (idx === game.biomeIndex) return;
    game.biomeIndex = idx;
    targetPalette = palettes[BIOME_ORDER[idx]];
    if (announce) showBiomeBanner(targetPalette);
  }

  /* ------------------------------------------------------------------------
     Particles: additive point sparkles
     ------------------------------------------------------------------------ */
  function createSparkles(max) {
    const pos = new Float32Array(max * 3);
    const col = new Float32Array(max * 3);
    const size = new Float32Array(max);
    const alpha = new Float32Array(max);
    const parts = [];
    for (let i = 0; i < max; i++) parts.push({ life: 0, maxLife: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s0: 0.1, s1: 0.02, gravity: 0, drag: 0, alpha: 1, r: 1, g: 1, b: 1 });

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 100000);

    const mat = new THREE.ShaderMaterial({
      uniforms: { uPixelScale: { value: 1200 } },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      vertexShader: [
        'attribute vec3 aColor; attribute float aSize; attribute float aAlpha; uniform float uPixelScale;',
        'varying vec3 vColor; varying float vAlpha;',
        'void main() {',
        '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
        '  gl_PointSize = clamp(aSize * uPixelScale / max(0.5, -mv.z), 1.0, 120.0);',
        '  gl_Position = projectionMatrix * mv;',
        '  vColor = aColor; vAlpha = aAlpha;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'varying vec3 vColor; varying float vAlpha;',
        'void main() {',
        '  vec2 c = gl_PointCoord - vec2(0.5);',
        '  float d = length(c);',
        '  if (d > 0.5) discard;',
        '  float core = smoothstep(0.5, 0.0, d);',
        '  float a = core * core;',
        '  gl_FragColor = vec4(vColor * (0.75 + a * 1.15), a * vAlpha);',
        '  #include <tonemapping_fragment>',
        '  #include <colorspace_fragment>',
        '}'
      ].join('\n')
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    points.renderOrder = 4;
    scene.add(points);

    let cursor = 0;

    function emit(x, y, z, vx, vy, vz, life, s0, s1, color, gravity, drag, alpha) {
      const p = parts[cursor];
      p.life = life;
      p.maxLife = life;
      p.x = x; p.y = y; p.z = z;
      p.vx = vx; p.vy = vy; p.vz = vz;
      p.s0 = s0; p.s1 = s1;
      p.gravity = gravity || 0;
      p.drag = drag || 0;
      p.alpha = alpha == null ? 1 : alpha;
      p.r = color.r; p.g = color.g; p.b = color.b;
      cursor = (cursor + 1) % max;
    }

    function burst(x, y, z, o) {
      const colors = o.colors;
      const count = o.count || 12;
      for (let i = 0; i < count; i++) {
        const a = rand(0, TAU);
        const sp = (o.speed || 2) * rand(0.25, 1);
        const c = pick(colors);
        emit(
          x + rand(-1, 1) * (o.spreadX || 0.1),
          y + rand(-1, 1) * (o.spreadY || 0.1),
          z + rand(-1, 1) * (o.spreadZ || 0.1),
          Math.cos(a) * sp + (o.biasX || 0),
          rand(0.2, 1.1) * (o.up == null ? 2.4 : o.up),
          Math.sin(a) * sp * 0.8 + (o.biasZ || 0),
          rand(0.55, 1.15) * (o.life || 0.7),
          rand(0.8, 1.25) * (o.size || 0.14),
          (o.sizeEnd == null ? 0.02 : o.sizeEnd),
          c,
          o.gravity == null ? 2 : o.gravity,
          o.drag == null ? 1.2 : o.drag,
          o.alpha == null ? 1 : o.alpha
        );
      }
    }

    function update(dt) {
      for (let i = 0; i < max; i++) {
        const p = parts[i];
        if (p.life > 0) {
          p.life -= dt;
          if (p.life > 0) {
            const dragMul = Math.exp(-p.drag * dt);
            p.vx *= dragMul; p.vz *= dragMul;
            p.vy -= p.gravity * dt;
            p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
            const t = clamp(p.life / p.maxLife, 0, 1);
            const fadeIn = Math.min(1, (1 - t) * 8 + 0.12);
            const sz = lerp(p.s1, p.s0, t);
            const a = p.alpha * Math.pow(t, 0.6) * fadeIn;
            pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
            col[i * 3] = p.r; col[i * 3 + 1] = p.g; col[i * 3 + 2] = p.b;
            size[i] = sz;
            alpha[i] = a;
          } else {
            alpha[i] = 0;
            size[i] = 0;
            p.life = 0;
          }
        } else if (alpha[i] !== 0) {
          alpha[i] = 0;
          size[i] = 0;
        }
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aColor.needsUpdate = true;
      geo.attributes.aSize.needsUpdate = true;
      geo.attributes.aAlpha.needsUpdate = true;
    }

    function reset() {
      for (let i = 0; i < max; i++) {
        parts[i].life = 0;
        alpha[i] = 0;
        size[i] = 0;
      }
      cursor = 0;
      geo.attributes.aAlpha.needsUpdate = true;
      geo.attributes.aSize.needsUpdate = true;
    }

    return {
      emit: emit,
      burst: burst,
      update: update,
      reset: reset,
      setPixelScale: function (v) { mat.uniforms.uPixelScale.value = v; }
    };
  }

  /* ------------------------------------------------------------------------
     Shared geometry + materials
     ------------------------------------------------------------------------ */
  function buildShared() {
    SHARED.sphereGeo = new THREE.SphereGeometry(1, 24, 18);
    SHARED.bodySphere = new THREE.SphereGeometry(1, 32, 24);
    SHARED.leafGeo = new THREE.SphereGeometry(0.26, 10, 8);
    SHARED.bandGeo = new THREE.CylinderGeometry(1.245, 1.245, 0.15, 26, 1);

    const capProfile = [
      new THREE.Vector2(1.19, -0.37),
      new THREE.Vector2(1.26, -0.34),
      new THREE.Vector2(1.42, -0.16),
      new THREE.Vector2(1.48, -0.02),
      new THREE.Vector2(1.48, 0.10),
      new THREE.Vector2(1.40, 0.28),
      new THREE.Vector2(1.27, 0.36),
      new THREE.Vector2(1.19, 0.39)
    ];
    SHARED.capGeo = new THREE.LatheGeometry(capProfile, 32);
    SHARED.rimGeo = new THREE.TorusGeometry(1.475, 0.075, 12, 44);

    SHARED.pipeBodyMat = new THREE.MeshStandardMaterial({ color: 0x27b89b, roughness: 0.36, metalness: 0.2, emissive: 0x042622, emissiveIntensity: 0.32 });
    SHARED.pipeCapMat = new THREE.MeshStandardMaterial({ color: 0x5ce8c6, roughness: 0.3, metalness: 0.22, emissive: 0x06453c, emissiveIntensity: 0.36 });
    SHARED.bandMat = new THREE.MeshStandardMaterial({ color: 0x128a7b, roughness: 0.45, metalness: 0.2, emissive: 0x031f1c, emissiveIntensity: 0.3 });
    SHARED.goldMat = new THREE.MeshStandardMaterial({ color: 0xffd873, roughness: 0.24, metalness: 0.68, emissive: 0x3a2500, emissiveIntensity: 0.32 });
    SHARED.leafMat = new THREE.MeshStandardMaterial({ color: 0x52d68f, roughness: 0.6, metalness: 0.0, flatShading: true, emissive: 0x052b17, emissiveIntensity: 0.25 });

    // Feather collectible
    SHARED.featherGeo = createFeatherGeometry();
    SHARED.featherMat = new THREE.MeshStandardMaterial({ color: 0xffd25e, roughness: 0.28, metalness: 0.38, emissive: 0xffa42e, emissiveIntensity: 0.42 });
    SHARED.quillGeo = new THREE.CylinderGeometry(0.022, 0.034, 1.32, 6);
    SHARED.quillMat = new THREE.MeshStandardMaterial({ color: 0xfff0c0, roughness: 0.4, metalness: 0.15, emissive: 0x6a4a10, emissiveIntensity: 0.3 });

    const glowTex = createGlowTexture();
    SHARED.haloMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  }

  function createFeatherGeometry() {
    const s = new THREE.Shape();
    s.moveTo(0, -0.58);
    s.bezierCurveTo(0.28, -0.42, 0.42, -0.02, 0.24, 0.32);
    s.bezierCurveTo(0.16, 0.48, 0.07, 0.58, 0.02, 0.67);
    s.bezierCurveTo(-0.07, 0.52, -0.35, 0.30, -0.36, 0.0);
    s.bezierCurveTo(-0.37, -0.28, -0.18, -0.46, 0, -0.58);
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 0.055, bevelEnabled: true, bevelSize: 0.016, bevelThickness: 0.016, bevelSegments: 2, curveSegments: 14
    });
    geo.center();
    geo.computeVertexNormals();
    return geo;
  }

  function createGlowTexture() {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,246,206,0.95)');
    g.addColorStop(0.24, 'rgba(255,214,128,0.72)');
    g.addColorStop(0.58, 'rgba(255,176,82,0.24)');
    g.addColorStop(1, 'rgba(255,160,60,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  /* ------------------------------------------------------------------------
     Bird
     ------------------------------------------------------------------------ */
  function buildBird() {
    const mat = {
      body: new THREE.MeshStandardMaterial({ color: 0xff8a3a, roughness: 0.42, metalness: 0.04, emissive: 0x431500, emissiveIntensity: 0.12 }),
      belly: new THREE.MeshStandardMaterial({ color: 0xfff0d2, roughness: 0.55, metalness: 0.0, emissive: 0x3a2a12, emissiveIntensity: 0.1 }),
      wing: new THREE.MeshStandardMaterial({ color: 0xe4572c, roughness: 0.44, metalness: 0.04, emissive: 0x3a0e04, emissiveIntensity: 0.2 }),
      wingTip: new THREE.MeshStandardMaterial({ color: 0xffb347, roughness: 0.42, metalness: 0.05, emissive: 0x4a2600, emissiveIntensity: 0.2 }),
      beak: new THREE.MeshStandardMaterial({ color: 0xffc93c, roughness: 0.34, metalness: 0.08, emissive: 0x4a2c00, emissiveIntensity: 0.18 }),
      beakDark: new THREE.MeshStandardMaterial({ color: 0xf29a1d, roughness: 0.38, metalness: 0.06, emissive: 0x3a1f00, emissiveIntensity: 0.15 }),
      eye: new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.3, metalness: 0.0, emissive: 0x2b2b2b, emissiveIntensity: 0.1 }),
      pupil: new THREE.MeshStandardMaterial({ color: 0x20140f, roughness: 0.22, metalness: 0.05 }),
      brow: new THREE.MeshStandardMaterial({ color: 0x7a2e17, roughness: 0.5 }),
      cheek: new THREE.MeshStandardMaterial({ color: 0xff6f61, roughness: 0.6, transparent: true, opacity: 0.78, emissive: 0x50100c, emissiveIntensity: 0.15, depthWrite: false }),
      crest: new THREE.MeshStandardMaterial({ color: 0xff6b35, roughness: 0.45, metalness: 0.04, emissive: 0x401400, emissiveIntensity: 0.16 }),
      tail: new THREE.MeshStandardMaterial({ color: 0xd94a2c, roughness: 0.46, metalness: 0.04, emissive: 0x340b02, emissiveIntensity: 0.18 }),
      scarf: new THREE.MeshStandardMaterial({ color: 0x1dc7d8, roughness: 0.6, metalness: 0.0, emissive: 0x075f6e, emissiveIntensity: 0.32 }),
      scarfLight: new THREE.MeshStandardMaterial({ color: 0x7fe8f2, roughness: 0.6, metalness: 0.0, emissive: 0x0a5864, emissiveIntensity: 0.25 }),
      feet: new THREE.MeshStandardMaterial({ color: 0xffae3f, roughness: 0.42, metalness: 0.04, emissive: 0x3a2000, emissiveIntensity: 0.15 })
    };
    SHARED.birdMats = mat;

    birdRoot = new THREE.Group();
    birdRoot.position.set(0, BIRD_START_Y, 0);
    birdRoot.rotation.order = 'YXZ';
    scene.add(birdRoot);

    birdModel = new THREE.Group();
    birdRoot.add(birdModel);

    const S = SHARED.bodySphere;

    // Body + belly
    const bodyMesh = new THREE.Mesh(S, mat.body);
    bodyMesh.scale.set(0.70, 0.58, 0.57);
    birdModel.add(bodyMesh);

    const belly = new THREE.Mesh(S, mat.belly);
    belly.scale.set(0.52, 0.34, 0.46);
    belly.position.set(0.10, -0.23, 0.14);
    birdModel.add(belly);

    // Beak
    const upperBeakGeo = new THREE.ConeGeometry(0.21, 0.5, 10);
    upperBeakGeo.rotateZ(-Math.PI / 2);
    const upperBeak = new THREE.Mesh(upperBeakGeo, mat.beak);
    upperBeak.position.set(0.84, 0.08, 0);
    upperBeak.scale.set(1, 0.72, 1);
    birdModel.add(upperBeak);

    const lowerBeakGeo = new THREE.ConeGeometry(0.16, 0.32, 10);
    lowerBeakGeo.rotateZ(-Math.PI / 2);
    const lowerBeak = new THREE.Mesh(lowerBeakGeo, mat.beakDark);
    lowerBeak.position.set(0.80, -0.06, 0);
    lowerBeak.scale.set(1, 0.65, 0.88);
    birdModel.add(lowerBeak);

    // Eyes
    eyeGroups = [];
    pupils = [];
    [-1, 1].forEach(function (side) {
      const eg = new THREE.Group();
      eg.position.set(0.38, 0.23, side * 0.35);
      const white = new THREE.Mesh(S, mat.eye);
      white.scale.set(0.155, 0.19, 0.13);
      eg.add(white);
      const pupil = new THREE.Mesh(S, mat.pupil);
      pupil.scale.set(0.072, 0.092, 0.05);
      pupil.position.set(0.062, 0.008, side * 0.107);
      pupil.userData.baseX = pupil.position.x;
      pupil.userData.baseY = pupil.position.y;
      pupil.userData.side = side;
      eg.add(pupil);
      const glint = new THREE.Mesh(S, mat.eye);
      glint.scale.set(0.023, 0.028, 0.018);
      glint.position.set(0.028, 0.04, side * 0.036);
      pupil.add(glint);
      pupils.push(pupil);
      eyeGroups.push(eg);
      birdModel.add(eg);

      // Eyebrows
      const browGeo = new THREE.CapsuleGeometry(0.026, 0.16, 3, 6);
      const brow = new THREE.Mesh(browGeo, mat.brow);
      brow.position.set(0.35, 0.46, side * 0.39);
      brow.rotation.z = Math.PI / 2 - 0.22;
      birdModel.add(brow);

      // Blush cheeks
      const cheek = new THREE.Mesh(S, mat.cheek);
      cheek.scale.set(0.085, 0.06, 0.04);
      cheek.position.set(0.46, -0.065, side * 0.405);
      cheek.castShadow = false;
      birdModel.add(cheek);
    });

    // Crest feathers
    const crestGeo = new THREE.ConeGeometry(0.075, 0.36, 7);
    const crest1 = new THREE.Mesh(crestGeo, mat.crest);
    crest1.position.set(-0.02, 0.57, 0.02);
    crest1.rotation.z = 0.55;
    birdModel.add(crest1);
    const crest2 = new THREE.Mesh(crestGeo, mat.crest);
    crest2.position.set(-0.15, 0.55, 0.09);
    crest2.rotation.z = 0.92;
    crest2.rotation.x = -0.2;
    crest2.scale.setScalar(0.9);
    birdModel.add(crest2);
    const crest3 = new THREE.Mesh(crestGeo, mat.crest);
    crest3.position.set(-0.14, 0.54, -0.09);
    crest3.rotation.z = 0.8;
    crest3.rotation.x = 0.25;
    crest3.scale.setScalar(0.82);
    birdModel.add(crest3);

    // Wings
    function buildWing(side) {
      const pivot = new THREE.Group();
      pivot.position.set(-0.02, 0.17, side * 0.44);
      const main = new THREE.Mesh(S, mat.wing);
      main.scale.set(0.45, 0.072, 0.29);
      main.position.set(-0.13, 0, side * 0.20);
      pivot.add(main);
      const tip1 = new THREE.Mesh(S, mat.wingTip);
      tip1.scale.set(0.20, 0.045, 0.14);
      tip1.position.set(-0.38, 0.0, side * 0.42);
      pivot.add(tip1);
      const tip2 = new THREE.Mesh(S, mat.wingTip);
      tip2.scale.set(0.16, 0.04, 0.11);
      tip2.position.set(-0.28, 0.02, side * 0.48);
      pivot.add(tip2);
      const tip3 = new THREE.Mesh(S, mat.wingTip);
      tip3.scale.set(0.15, 0.036, 0.105);
      tip3.position.set(-0.43, 0.015, side * 0.35);
      pivot.add(tip3);
      birdModel.add(pivot);
      return pivot;
    }
    wingL = buildWing(1);
    wingR = buildWing(-1);

    // Tail feathers
    const tailGeo = new THREE.ConeGeometry(0.105, 0.5, 6);
    tailGeo.rotateZ(Math.PI / 2);
    const tailPositions = [
      { x: -0.80, y: 0.13, z: 0.0, ry: 0 },
      { x: -0.78, y: 0.10, z: 0.14, ry: 0.26 },
      { x: -0.78, y: 0.10, z: -0.14, ry: -0.26 }
    ];
    tailPositions.forEach(function (tp) {
      const m = new THREE.Mesh(tailGeo, mat.tail);
      m.position.set(tp.x, tp.y, tp.z);
      m.rotation.y = tp.ry;
      birdModel.add(m);
    });

    // Feet
    feetParts = [];
    [-1, 1].forEach(function (side) {
      const foot = new THREE.Mesh(S, mat.feet);
      foot.scale.set(0.14, 0.055, 0.09);
      foot.position.set(0.16, -0.52, side * 0.17);
      foot.userData.baseY = foot.position.y;
      birdModel.add(foot);
      feetParts.push(foot);
    });

    // Scarf band
    const bandGeo = new THREE.TorusGeometry(0.555, 0.066, 10, 36);
    bandGeo.rotateY(Math.PI / 2);
    const band = new THREE.Mesh(bandGeo, mat.scarf);
    band.position.set(-0.27, 0.08, 0);
    birdModel.add(band);

    // Scarf tail
    scarfSegments = [];
    for (let i = 0; i < 6; i++) {
      const seg = new THREE.Mesh(S, i % 2 === 0 ? mat.scarf : mat.scarfLight);
      const bx = -0.30 - i * 0.135;
      const by = 0.27 - i * 0.015;
      const bz = 0.50 + i * 0.018;
      seg.position.set(bx, by, bz);
      seg.scale.set(0.15 - i * 0.008, 0.065 - i * 0.003, 0.09 - i * 0.006);
      seg.rotation.z = 0.15;
      seg.userData.baseX = bx;
      seg.userData.baseY = by;
      seg.userData.baseZ = bz;
      birdModel.add(seg);
      scarfSegments.push(seg);
    }

    // Shadows
    birdModel.traverse(function (o) {
      if (o.isMesh) {
        o.castShadow = true;
        if (o !== belly && o !== bodyMesh) o.receiveShadow = false;
      }
    });
    bodyMesh.receiveShadow = true;
    belly.receiveShadow = true;

    // Shield bubble
    shieldBubbleMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false,
      uniforms: { uColor: { value: new THREE.Color(0x54dcff) }, uOpacity: { value: 0 } },
      vertexShader: [
        'varying vec3 vN; varying vec3 vV;',
        'void main() {',
        '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
        '  vN = normalize(normalMatrix * normal);',
        '  vV = normalize(-mv.xyz);',
        '  gl_Position = projectionMatrix * mv;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 uColor; uniform float uOpacity;',
        'varying vec3 vN; varying vec3 vV;',
        'void main() {',
        '  float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);',
        '  gl_FragColor = vec4(uColor * (0.22 + f * 1.25), (0.025 + f * 0.34) * uOpacity);',
        '  #include <tonemapping_fragment>',
        '  #include <colorspace_fragment>',
        '}'
      ].join('\n')
    });
    bubble = new THREE.Mesh(new THREE.SphereGeometry(1.4, 30, 22), shieldBubbleMat);
    bubble.visible = false;
    bubble.renderOrder = 5;
    birdRoot.add(bubble);

    birdRoot.rotation.set(0, bird.yaw, 0, 'YXZ');
  }

  /* ------------------------------------------------------------------------
     Clouds, floating islands, sea stacks
     ------------------------------------------------------------------------ */
  function initDecor() {
    // Clouds
    cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, flatShading: true, emissive: 0x000000, emissiveIntensity: 0 });
    const puffGeo = new THREE.IcosahedronGeometry(1, 2);
    for (let i = 0; i < 15; i++) {
      const g = new THREE.Group();
      const n = 4 + Math.floor(rand(0, 3));
      for (let k = 0; k < n; k++) {
        const puff = new THREE.Mesh(puffGeo, cloudMat);
        const t = n === 1 ? 0.5 : k / (n - 1);
        puff.position.set((t - 0.5) * 3.8 + rand(-0.25, 0.25), rand(-0.25, 0.35) + (k === 0 || k === n - 1 ? -0.15 : 0.1), rand(-0.45, 0.45));
        const sc = rand(0.62, 1.05) * (0.8 + Math.sin(t * Math.PI) * 0.4);
        puff.scale.set(sc * 1.3, sc * 0.72, sc);
        puff.rotation.set(rand(0, TAU), rand(0, TAU), rand(0, TAU));
        g.add(puff);
      }
      g.userData = { kind: 'cloud', baseY: 8, phase: rand(0, TAU), bob: rand(0.08, 0.22), baseRot: rand(0, TAU) };
      g.traverse(function (o) { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
      scene.add(g);
      clouds.push(g);
    }

    // Shared island geometry + materials
    const rockGeo = new THREE.ConeGeometry(2.75, 4.2, 7, 3);
    rockGeo.rotateX(Math.PI);
    rockGeo.translate(0, -2.1, 0);
    const sideRockGeo = new THREE.ConeGeometry(1.4, 3.2, 6, 2);
    sideRockGeo.rotateX(Math.PI);
    sideRockGeo.translate(0, -1.6, 0);
    const grassGeo = new THREE.CylinderGeometry(2.82, 2.55, 0.5, 8, 1);
    grassGeo.translate(0, -0.25, 0);
    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.24, 1.4, 6);
    trunkGeo.translate(0, 0.7, 0);
    const crownGeo = new THREE.IcosahedronGeometry(1, 1);
    const crystalGeo = new THREE.OctahedronGeometry(0.36, 0);

    const rockMats = [
      new THREE.MeshStandardMaterial({ color: 0xa87568, roughness: 0.95, metalness: 0, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x8d728a, roughness: 0.95, metalness: 0, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x7f8d9e, roughness: 0.95, metalness: 0, flatShading: true })
    ];
    const grassMats = [
      new THREE.MeshStandardMaterial({ color: 0x57b878, roughness: 0.9, metalness: 0, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x4aa68d, roughness: 0.9, metalness: 0, flatShading: true })
    ];
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6a4634, roughness: 0.9, flatShading: true });
    const leafMats = [
      new THREE.MeshStandardMaterial({ color: 0x379c6c, roughness: 0.9, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x69c888, roughness: 0.9, flatShading: true })
    ];
    const crystalMats = [
      new THREE.MeshStandardMaterial({ color: 0x9cf3ff, roughness: 0.2, metalness: 0.15, emissive: 0x2bb8e0, emissiveIntensity: 0.9, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0xffc0e0, roughness: 0.2, metalness: 0.15, emissive: 0xd04a9a, emissiveIntensity: 0.65, flatShading: true })
    ];
    SHARED.islandMats = { rockMats: rockMats, grassMats: grassMats, trunkMat: trunkMat, leafMats: leafMats, crystalMats: crystalMats };
    SHARED.islandGeos = { rockGeo: rockGeo, sideRockGeo: sideRockGeo, grassGeo: grassGeo, trunkGeo: trunkGeo, crownGeo: crownGeo, crystalGeo: crystalGeo };

    for (let i = 0; i < 7; i++) {
      const g = makeIsland();
      scene.add(g);
      islands.push(g);
    }

    // Sea stacks
    const spireGeo = new THREE.CylinderGeometry(0.5, 2.4, 11, 7, 4);
    spireGeo.translate(0, 5.5, 0);
    const spireMats = [
      new THREE.MeshStandardMaterial({ color: 0x72799b, roughness: 0.95, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x697f92, roughness: 0.95, flatShading: true })
    ];
    for (let i = 0; i < 7; i++) {
      const m = new THREE.Mesh(spireGeo, pick(spireMats));
      m.userData = { kind: 'spire' };
      scene.add(m);
      spires.push(m);
    }
  }

  function makeIsland() {
    const geos = SHARED.islandGeos;
    const mats = SHARED.islandMats;
    const g = new THREE.Group();
    const rockMat = pick(mats.rockMats);
    const rock = new THREE.Mesh(geos.rockGeo, rockMat);
    g.add(rock);
    const grass = new THREE.Mesh(geos.grassGeo, pick(mats.grassMats));
    g.add(grass);
    const sides = 1 + Math.floor(rand(0, 2));
    for (let k = 0; k < sides; k++) {
      const s = new THREE.Mesh(geos.sideRockGeo, pick(mats.rockMats));
      s.position.set(rand(-2.4, 2.4), rand(-2.2, -1.0), rand(-1.6, 1.6));
      s.scale.setScalar(rand(0.35, 0.72));
      s.rotation.set(rand(-0.25, 0.25), rand(0, TAU), rand(-0.25, 0.25));
      g.add(s);
    }
    const trees = 2 + Math.floor(rand(0, 2));
    for (let t = 0; t < trees; t++) {
      const tree = new THREE.Group();
      tree.add(new THREE.Mesh(geos.trunkGeo, mats.trunkMat));
      const crown1 = new THREE.Mesh(geos.crownGeo, pick(mats.leafMats));
      crown1.position.y = 1.56;
      crown1.scale.set(rand(0.8, 1.1), rand(0.9, 1.25), rand(0.8, 1.1));
      crown1.rotation.y = rand(0, TAU);
      tree.add(crown1);
      const crown2 = new THREE.Mesh(geos.crownGeo, pick(mats.leafMats));
      crown2.position.set(rand(-0.25, 0.25), 2.18, rand(-0.25, 0.25));
      crown2.scale.setScalar(rand(0.5, 0.75));
      tree.add(crown2);
      tree.position.set(rand(-1.75, 1.75), 0, rand(-1.2, 1.2));
      tree.scale.setScalar(rand(0.75, 1.25));
      tree.rotation.y = rand(0, TAU);
      g.add(tree);
    }
    if (Math.random() < 0.6) {
      const mat = pick(mats.crystalMats);
      for (let c = 0; c < 3; c++) {
        const crystal = new THREE.Mesh(geos.crystalGeo, mat);
        crystal.position.set(rand(-1.3, 1.3), 0.35, rand(-0.9, 0.9));
        crystal.scale.set(rand(0.6, 1.0), rand(1.1, 2.1), rand(0.6, 1.0));
        crystal.rotation.set(rand(-0.3, 0.3), rand(0, TAU), rand(-0.3, 0.3));
        g.add(crystal);
      }
    }
    g.userData = { kind: 'island', baseY: 0, phase: rand(0, TAU), bob: rand(0.12, 0.3) };
    return g;
  }

  function placeCloud(c, x) {
    c.position.set(x, rand(5, 15), rand(-60, -26));
    c.scale.setScalar(rand(0.8, 1.85));
    c.rotation.y = rand(0, TAU);
    c.userData.baseY = c.position.y;
    c.userData.phase = rand(0, TAU);
    c.userData.bob = rand(0.08, 0.22);
    c.userData.baseRot = c.rotation.y;
  }

  function placeIsland(is, x) {
    is.position.set(x, rand(-3.0, 1.0), rand(-58, -30));
    is.scale.setScalar(rand(1.05, 2.25));
    is.rotation.y = rand(0, TAU);
    is.userData.baseY = is.position.y;
    is.userData.phase = rand(0, TAU);
    is.userData.bob = rand(0.12, 0.3);
  }

  function placeSpire(sp, x) {
    sp.position.set(x, WATER_Y - 2.2, rand(-88, -50));
    sp.scale.set(rand(0.9, 1.8), rand(0.75, 1.35), rand(0.9, 1.8));
    sp.rotation.y = rand(0, TAU);
  }

  function resetDecor() {
    for (let i = 0; i < clouds.length; i++) placeCloud(clouds[i], bird.x + rand(-45, 145));
    // Keep the islands out of the exact centre of the opening shot, then let them recycle freely.
    const islandOffsets = [-48, -29, 27, 50, 75, 101, 134];
    for (let i = 0; i < islands.length; i++) placeIsland(islands[i], bird.x + islandOffsets[i % islandOffsets.length] + rand(-3, 3));
    for (let i = 0; i < spires.length; i++) placeSpire(spires[i], bird.x + rand(-45, 145));
  }

  function updateDecor(dt) {
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      c.position.y = c.userData.baseY + Math.sin(worldTime * 0.18 + c.userData.phase) * c.userData.bob;
      c.rotation.y = c.userData.baseRot + Math.sin(worldTime * 0.05 + c.userData.phase) * 0.06;
      if (c.position.x < bird.x - 58) {
        placeCloud(c, c.position.x + CLOUD_SPAN);
      }
    }
    for (let i = 0; i < islands.length; i++) {
      const is = islands[i];
      is.position.y = is.userData.baseY + Math.sin(worldTime * 0.22 + is.userData.phase) * is.userData.bob;
      if (is.position.x < bird.x - 58) {
        placeIsland(is, is.position.x + ISLAND_SPAN);
      }
    }
    for (let i = 0; i < spires.length; i++) {
      const sp = spires[i];
      if (sp.position.x < bird.x - 65) {
        placeSpire(sp, sp.position.x + SPIRE_SPAN);
      }
    }
  }

  /* ------------------------------------------------------------------------
     Pipes + feathers
     ------------------------------------------------------------------------ */
  function currentSpeed() {
    return Math.min(MAX_SPEED, BASE_SPEED + game.pipesCleared * 0.055);
  }
  function currentGapBaseline() {
    return Math.max(MIN_GAP, BASE_GAP - Math.floor(game.pipesCleared / 6) * 0.09);
  }
  function rollGap() {
    const base = currentGapBaseline();
    const spread = Math.max(0.18, 0.5 - game.pipesCleared * 0.005);
    const roll = Math.random();
    let gap;
    if (roll < 0.28) {
      gap = base - spread * rand(0.55, 1.0);
    } else if (roll < 0.68) {
      gap = base + rand(-0.08, 0.2);
    } else {
      gap = base + spread * rand(0.85, 1.5);
    }
    if (game.pipesCleared < 3) gap = Math.max(gap, 3.15);
    return clamp(gap, MIN_GAP_VARIED, MAX_GAP_VARIED);
  }
  function currentSpacing() {
    return Math.max(8.0, 8.7 - game.pipesCleared * 0.007 + rand(-0.45, 0.55));
  }
  function rollFeatherY(gapY, gap, forceCenter) {
    if (!forceCenter && Math.random() >= FEATHER_CHANCE) return null;
    const maxOff = Math.max(0.1, Math.min(0.7, gap / 2 - 0.92));
    const off = (forceCenter || game.pipesCleared < 2) ? 0 : rand(-maxOff, maxOff);
    return gapY + off;
  }
  function currentMaxShift() {
    return Math.min(2.4, 1.45 + game.pipesCleared * 0.025);
  }

  function chooseGapY(prevY, maxShift) {
    const lo = Math.max(MIN_GAP_CENTER, prevY - maxShift);
    const hi = Math.min(MAX_GAP_CENTER, prevY + maxShift);
    let y = rand(lo, hi);
    if (Math.abs(y - prevY) < 0.38) {
      y = y >= prevY ? Math.min(hi, prevY + 0.55) : Math.max(lo, prevY - 0.55);
    }
    return clamp(y, MIN_GAP_CENTER, MAX_GAP_CENTER);
  }

  function createFeather(x, y) {
    const group = new THREE.Group();
    group.position.set(x, y, 0);
    const main = new THREE.Mesh(SHARED.featherGeo, SHARED.featherMat);
    main.castShadow = true;
    group.add(main);
    const quill = new THREE.Mesh(SHARED.quillGeo, SHARED.quillMat);
    quill.position.z = 0.01;
    quill.castShadow = true;
    quill.scale.y = 0.92;
    group.add(quill);
    const halo = new THREE.Sprite(SHARED.haloMat);
    halo.scale.set(1.7, 1.7, 1);
    halo.position.z = -0.07;
    group.add(halo);
    group.scale.setScalar(1.1);
    scene.add(group);
    return { group: group, halo: halo, baseY: y, phase: rand(0, TAU), spin: rand(1.8, 2.6) };
  }

  function createPipe(x, gapY, gap, featherY) {
    const group = new THREE.Group();
    const gapTop = gapY + gap / 2;
    const gapBottom = gapY - gap / 2;
    const capIntoGap = 0.385;
    const botH = Math.max(1.2, gapBottom + capIntoGap - WATER_Y);
    const topH = Math.max(1.2, PIPE_TOP - (gapTop - capIntoGap));
    const ownedGeos = [];

    function addMesh(mesh, cast, receive) {
      mesh.castShadow = cast !== false;
      mesh.receiveShadow = receive !== false;
      group.add(mesh);
      return mesh;
    }

    const botGeo = new THREE.CylinderGeometry(1.2, 1.2, botH, 26, 1);
    ownedGeos.push(botGeo);
    const bot = addMesh(new THREE.Mesh(botGeo, SHARED.pipeBodyMat));
    bot.position.y = WATER_Y + botH / 2;

    const topGeo = new THREE.CylinderGeometry(1.2, 1.2, topH, 26, 1);
    ownedGeos.push(topGeo);
    const top = addMesh(new THREE.Mesh(topGeo, SHARED.pipeBodyMat));
    top.position.y = (gapTop - capIntoGap) + topH / 2;

    const botCap = addMesh(new THREE.Mesh(SHARED.capGeo, SHARED.pipeCapMat));
    botCap.position.y = gapBottom;
    const topCap = addMesh(new THREE.Mesh(SHARED.capGeo, SHARED.pipeCapMat));
    topCap.position.y = gapTop;

    const botRim = addMesh(new THREE.Mesh(SHARED.rimGeo, SHARED.goldMat));
    botRim.rotation.x = Math.PI / 2;
    botRim.position.y = gapBottom + 0.045;
    const topRim = addMesh(new THREE.Mesh(SHARED.rimGeo, SHARED.goldMat));
    topRim.rotation.x = Math.PI / 2;
    topRim.position.y = gapTop - 0.045;

    [1.15, 2.65, 4.1].forEach(function (off) {
      if (gapBottom - off > WATER_Y + 0.6) {
        const band = addMesh(new THREE.Mesh(SHARED.bandGeo, SHARED.bandMat));
        band.position.y = gapBottom - off;
      }
      if (gapTop + off < PIPE_TOP - 0.5) {
        const band = addMesh(new THREE.Mesh(SHARED.bandGeo, SHARED.bandMat));
        band.position.y = gapTop + off;
      }
    });

    // Little leaves near the gap-side caps
    for (let i = 0; i < 2; i++) {
      const lb = new THREE.Mesh(SHARED.leafGeo, SHARED.leafMat);
      lb.position.set(rand(-0.7, 0.7), gapBottom - rand(0.52, 0.95), 1.06 + rand(-0.05, 0.08));
      lb.rotation.set(rand(-0.35, 0.35), rand(-0.7, 0.7), rand(-0.5, 0.5));
      lb.scale.set(rand(0.8, 1.2), rand(0.6, 1.0), rand(0.8, 1.15));
      addMesh(lb);

      const lt = new THREE.Mesh(SHARED.leafGeo, SHARED.leafMat);
      lt.position.set(rand(-0.7, 0.7), gapTop + rand(0.52, 0.95), 1.06 + rand(-0.05, 0.08));
      lt.rotation.set(rand(-0.35, 0.35), rand(-0.7, 0.7), rand(-0.5, 0.5));
      lt.scale.set(rand(0.8, 1.2), rand(0.6, 1.0), rand(0.8, 1.15));
      addMesh(lt);
    }

    group.position.x = x;
    scene.add(group);

    if (featherY === undefined) featherY = rollFeatherY(gapY, gap, false);
    const feather = featherY === null ? null : createFeather(x, featherY);

    return { x: x, gapY: gapY, gap: gap, group: group, feather: feather, destroyed: false, scored: false, minClearance: Infinity, ownedGeos: ownedGeos };
  }

  function removeFeather(p) {
    if (p.feather) {
      scene.remove(p.feather.group);
      p.feather = null;
    }
  }

  function removePipe(p) {
    removeFeather(p);
    if (p.group && p.group.parent) p.group.parent.remove(p.group);
    if (p.ownedGeos) {
      for (let i = 0; i < p.ownedGeos.length; i++) p.ownedGeos[i].dispose();
      p.ownedGeos.length = 0;
    }
  }

  function clearPipes() {
    for (let i = 0; i < pipes.length; i++) removePipe(pipes[i]);
    pipes.length = 0;
  }

  function spawnNextPipe() {
    const gap = rollGap();
    const gapY = chooseGapY(game.lastGapY, currentMaxShift());
    const featherY = rollFeatherY(gapY, gap, false);
    const p = createPipe(game.nextPipeX, gapY, gap, featherY);
    pipes.push(p);
    game.lastGapY = gapY;
    game.nextPipeX += currentSpacing();
  }

  function buildInitialPipes() {
    clearPipes();
    game.nextPipeX = FIRST_PIPE_X;
    game.lastGapY = BIRD_START_Y;
    let x = FIRST_PIPE_X;
    let prevY = BIRD_START_Y;
    for (let i = 0; i < 7; i++) {
      // The first opening is generous; after that every pillar gets its own size.
      const gap = i === 0 ? Math.min(MAX_GAP_VARIED, BASE_GAP + 0.35) : rollGap();
      const gapY = i === 0 ? BIRD_START_Y : chooseGapY(prevY, currentMaxShift());
      const featherY = rollFeatherY(gapY, gap, i < 2);
      const p = createPipe(x, gapY, gap, featherY);
      pipes.push(p);
      prevY = gapY;
      game.lastGapY = gapY;
      x += currentSpacing();
    }
    game.nextPipeX = x;
  }

  function updateFeatherVisuals(dt) {
    for (let i = 0; i < pipes.length; i++) {
      const f = pipes[i].feather;
      if (!f) continue;
      const g = f.group;
      g.position.y = f.baseY + Math.sin(worldTime * 3.0 + f.phase) * 0.11;
      if (camera) {
        g.quaternion.copy(camera.quaternion);
        g.rotateZ(Math.sin(worldTime * 1.35 + f.phase) * 0.22);
        g.rotateX(Math.sin(worldTime * 1.7 + f.phase) * 0.1);
      }
      if (f.halo) {
        const s = 1.7 + Math.sin(worldTime * 4.2 + f.phase) * 0.14;
        f.halo.scale.set(s, s, 1);
      }
    }
  }

  /* ------------------------------------------------------------------------
     Feather debris, splash rings, FX colors
     ------------------------------------------------------------------------ */
  function initEffects() {
    sparkles = createSparkles(320);

    FX = {
      trail: [new THREE.Color(0xfff3c4), new THREE.Color(0xffcf7a), new THREE.Color(0x9ef2ff)],
      gold: [new THREE.Color(0xfff2b0), new THREE.Color(0xffcf5c), new THREE.Color(0xff9f3f), new THREE.Color(0xffffff)],
      cyan: [new THREE.Color(0xbff8ff), new THREE.Color(0x8de9ff), new THREE.Color(0xffffff), new THREE.Color(0xffe28a)],
      crash: [new THREE.Color(0xff8a3d), new THREE.Color(0xffd166), new THREE.Color(0xfff1cf), new THREE.Color(0x24c9a6)],
      water: [new THREE.Color(0xd9fbff), new THREE.Color(0x9fe8ff), new THREE.Color(0xffffff)],
      jade: [new THREE.Color(0x5fe6c8), new THREE.Color(0xbff8ff), new THREE.Color(0xffffff)]
    };

    // Feather debris pool
    const debrisMats = [
      new THREE.MeshStandardMaterial({ color: 0xff8a3d, roughness: 0.5, metalness: 0.05, emissive: 0x3a1400, emissiveIntensity: 0.2 }),
      new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.4, metalness: 0.1, emissive: 0x3a2600, emissiveIntensity: 0.2 }),
      new THREE.MeshStandardMaterial({ color: 0xfff0d2, roughness: 0.6, metalness: 0.0 }),
      new THREE.MeshStandardMaterial({ color: 0x5fe6c8, roughness: 0.35, metalness: 0.15, emissive: 0x083a32, emissiveIntensity: 0.35 })
    ];
    for (let i = 0; i < 18; i++) {
      const mesh = new THREE.Mesh(SHARED.featherGeo, debrisMats[i % debrisMats.length]);
      mesh.visible = false;
      mesh.castShadow = false;
      scene.add(mesh);
      debrisPool.push({
        mesh: mesh, active: false, life: 0, maxLife: 1,
        vx: 0, vy: 0, vz: 0, spinX: 0, spinY: 0, spinZ: 0
      });
    }

    // Splash rings
    const ringGeo = new THREE.RingGeometry(0.45, 0.6, 40);
    ringGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xd9fbff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, fog: false });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.visible = false;
      mesh.position.y = WATER_Y + 0.05;
      mesh.renderOrder = 2;
      scene.add(mesh);
      splashRings.push({ mesh: mesh, mat: mat, active: false, life: 0, maxLife: 0.85 });
    }
  }

  function updateSparkles(dt) {
    if (sparkles) sparkles.update(dt);
    if (sparkles && camera) {
      const h = renderer.domElement.height;
      const scale = h / (2 * Math.tan((camera.fov * Math.PI / 180) / 2));
      sparkles.setPixelScale(scale);
    }
  }

  function resetEffects() {
    if (sparkles) sparkles.reset();
    for (let i = 0; i < debrisPool.length; i++) {
      debrisPool[i].active = false;
      debrisPool[i].mesh.visible = false;
    }
    for (let i = 0; i < splashRings.length; i++) {
      splashRings[i].active = false;
      splashRings[i].mesh.visible = false;
      splashRings[i].mat.opacity = 0;
    }
  }

  function emitTrailSpark(dt) {
    game.trailTimer -= dt;
    if (game.trailTimer > 0) return;
    game.trailTimer = game.trailTimer < -0.2 ? 0 : game.trailTimer + 0.055;
    const shield = game.shield;
    const count = shield ? 2 : 1;
    for (let i = 0; i < count; i++) {
      sparkles.emit(
        bird.x - 0.62 + rand(-0.25, 0.1), bird.y + rand(-0.2, 0.2), rand(-0.25, 0.45),
        rand(-1.2, -0.1), rand(-0.6, 0.3), rand(-0.3, 0.3),
        rand(0.35, 0.7), rand(0.07, 0.13), rand(0.01, 0.03),
        pick(shield ? FX.cyan : FX.trail), rand(0.2, 0.8), 1.2, 0.9
      );
    }
  }

  function emitMenuSpark(dt) {
    game.menuTrailTimer -= dt;
    if (game.menuTrailTimer > 0) return;
    game.menuTrailTimer = rand(0.16, 0.3);
    const y = bird.y + Math.sin(worldTime * 1.9) * 0.14;
    sparkles.emit(
      bird.x + rand(-0.7, 0.7), y + rand(-0.55, 0.6), rand(0.1, 0.8),
      rand(-0.2, 0.2), rand(0.15, 0.5), rand(-0.1, 0.2),
      rand(0.8, 1.5), rand(0.05, 0.1), rand(0.0, 0.02),
      pick(FX.gold), -0.2, 0.4, 0.65
    );
  }

  function emitFlapBurst(strength) {
    const n = reduceMotion ? 2 : 6;
    for (let i = 0; i < n; i++) {
      sparkles.emit(
        bird.x - 0.2 + rand(-0.35, 0.2), bird.y - 0.05 + rand(-0.25, 0.2), rand(-0.5, 0.9),
        rand(-1.8, -0.2), rand(-2.0, -0.3), rand(-0.6, 0.6),
        rand(0.28, 0.55), rand(0.08, 0.14) * (strength || 1), rand(0.02, 0.04),
        pick(FX.trail), 0.7, 1.4, 0.85
      );
    }
  }

  function emitFeatherBurst(x, y, z) {
    sparkles.burst(x, y, z, { count: reduceMotion ? 14 : 28, colors: FX.gold, speed: 2.7, up: 3.2, life: 0.72, size: 0.16, sizeEnd: 0.01, gravity: 2.2, drag: 1.3, spreadX: 0.2, spreadY: 0.3, spreadZ: 0.25 });
  }

  function emitShieldBurst(x, y, z, colors) {
    sparkles.burst(x, y, z, { count: reduceMotion ? 16 : 30, colors: colors || FX.cyan, speed: 3.0, up: 3.1, life: 0.8, size: 0.17, sizeEnd: 0.01, gravity: 1.4, drag: 1.4, spreadX: 0.35, spreadY: 0.35, spreadZ: 0.35 });
  }

  function emitCrashBurst(x, y, z) {
    sparkles.burst(x, y, z, { count: reduceMotion ? 20 : 42, colors: FX.crash, speed: 3.6, up: 3.8, life: 0.9, size: 0.18, sizeEnd: 0.01, gravity: 3.4, drag: 1.3, spreadX: 0.35, spreadY: 0.3, spreadZ: 0.35 });
  }

  function spawnDebris(x, y, z, count) {
    if (reduceMotion) count = Math.min(count, 4);
    let spawned = 0;
    for (let i = 0; i < debrisPool.length && spawned < count; i++) {
      const d = debrisPool[i];
      if (d.active) continue;
      d.active = true;
      d.life = rand(1.5, 2.6);
      d.maxLife = d.life;
      d.vx = rand(-2.2, 2.2);
      d.vy = rand(1.2, 4.2);
      d.vz = rand(-1.6, 1.6);
      d.spinX = rand(-5, 5);
      d.spinY = rand(-6, 6);
      d.spinZ = rand(-5, 5);
      const sc = rand(0.18, 0.34);
      d.mesh.scale.setScalar(sc);
      d.mesh.position.set(x + rand(-0.3, 0.3), y + rand(-0.3, 0.3), z + rand(-0.25, 0.25));
      d.mesh.rotation.set(rand(0, TAU), rand(0, TAU), rand(0, TAU));
      d.mesh.visible = true;
      spawned++;
    }
  }

  function updateDebris(dt) {
    for (let i = 0; i < debrisPool.length; i++) {
      const d = debrisPool[i];
      if (!d.active) continue;
      d.life -= dt;
      if (d.life <= 0) {
        d.active = false;
        d.mesh.visible = false;
        continue;
      }
      const drag = Math.exp(-0.8 * dt);
      d.vx *= drag;
      d.vz *= drag;
      d.vy -= 4.5 * dt;
      d.mesh.position.x += d.vx * dt;
      d.mesh.position.y += d.vy * dt;
      d.mesh.position.z += d.vz * dt;
      d.mesh.rotation.x += d.spinX * dt;
      d.mesh.rotation.y += d.spinY * dt;
      d.mesh.rotation.z += d.spinZ * dt;
      const t = clamp(d.life / 0.4, 0, 1);
      d.mesh.scale.multiplyScalar(1 - (1 - t) * 0.02);
    }
  }

  function triggerSplashFx(x) {
    const y = WATER_Y + 0.08;
    sparkles.burst(x, y, 0, { count: reduceMotion ? 18 : 38, colors: FX.water, speed: 3.6, up: 6.0, life: 0.9, size: 0.2, sizeEnd: 0.01, gravity: 9.2, drag: 0.9, spreadX: 0.35, spreadY: 0.05, spreadZ: 0.5 });
    for (let i = 0; i < splashRings.length; i++) {
      const r = splashRings[i];
      if (r.active) continue;
      r.active = true;
      r.life = r.maxLife;
      r.mesh.position.x = x;
      r.mesh.scale.setScalar(0.6);
      r.mesh.visible = true;
      r.mat.opacity = 0.85;
      break;
    }
  }

  function updateRings(dt) {
    for (let i = 0; i < splashRings.length; i++) {
      const r = splashRings[i];
      if (!r.active) continue;
      r.life -= dt;
      if (r.life <= 0) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const t = 1 - r.life / r.maxLife;
      r.mesh.scale.setScalar(0.6 + t * 6.5);
      r.mat.opacity = Math.pow(1 - t, 1.8) * 0.85;
    }
  }

  /* ------------------------------------------------------------------------
     Run lifecycle + physics
     ------------------------------------------------------------------------ */
  function clearFloatLayer() {
    if (dom.floatLayer) {
      if (dom.floatLayer.replaceChildren) dom.floatLayer.replaceChildren();
      else dom.floatLayer.innerHTML = '';
    }
  }

  function resetRun(recenterDecor) {
    game.score = 0;
    game.pipesCleared = 0;
    game.feathers = 0;
    game.featherCharge = 0;
    game.shield = false;
    game.invulnerable = 0;
    game.elapsed = 0;
    game.speed = BASE_SPEED;
    game.biomeIndex = 0;
    game.newBestThisRun = false;
    game.deathCause = 'pillar';
    game.deathTimer = 0;
    game.overAge = 0;
    game.hitstop = 0;
    game.splashed = false;
    game.trailTimer = 0;
    game.menuTrailTimer = 0;
    game.windTimer = 0;
    game.lastNear = -10;
    game.godCooldown = 0;
    game.saveTimer = SAVE_INTERVAL;
    game.followY = BIRD_START_Y;
    game.shake = 0;
    game.fov = layout.play.fov;

    bird.x = 0;
    bird.y = BIRD_START_Y;
    bird.vy = 0;
    bird.tilt = 0;
    bird.yaw = -0.56;
    bird.deathRoll = 0;
    bird.deathRollVel = 0;
    bird.wingEnergy = 0;
    bird.squash = 0;
    bird.blinkClock = rand(1.8, 3.4);
    bird.blinkT = 1;
    bird.shieldVis = 0;
    birdRoot.visible = true;
    birdRoot.position.set(0, BIRD_START_Y, 0);
    birdRoot.rotation.set(0, bird.yaw, 0, 'YXZ');
    birdModel.scale.setScalar(BIRD_VISUAL_SCALE);
    bubble.visible = false;
    bubble.scale.setScalar(1);

    clearTransientUi();
    clearFloatLayer();
    resetEffects();
    clearPipes();

    if (recenterDecor) resetDecor();

    // Start over in the morning.
    snapPalette('day');
    game.biomeIndex = 0;

    buildInitialPipes();

    game.speed = currentSpeed();
    setScoreDisplay(false);
    updateMeter(-1);
    if (dom.scoreValue) dom.scoreValue.classList.remove('bump', 'is-record');
  }

  function launchFlight() {
    bird.vy = FLAP_VELOCITY * 0.95;
    bird.squash = 0.9;
    bird.wingEnergy = 1;
    bird.wingPhase += 0.5;
    bird.blinkT = 1;
    game.trailTimer = 0;
    emitFlapBurst(1);
    Audio.start();
  }

  function saveRun() {
    if (game.state !== 'playing' && game.state !== 'paused') return;
    if (game.score <= 0) return;
    const data = {
      v: 1,
      savedAt: Date.now(),
      score: game.score,
      pipesCleared: game.pipesCleared,
      feathers: game.feathers,
      featherCharge: game.featherCharge,
      shield: !!game.shield,
      invulnerable: game.invulnerable,
      elapsed: game.elapsed,
      newBest: !!game.newBestThisRun,
      bird: { x: bird.x, y: bird.y, vy: bird.vy, tilt: bird.tilt, yaw: bird.yaw, deathRoll: bird.deathRoll },
      pipes: pipes.map(function (p) {
        return {
          x: p.x,
          gapY: p.gapY,
          gap: p.gap,
          scored: !!p.scored,
          destroyed: !!p.destroyed,
          feather: p.feather ? { baseY: p.feather.baseY, phase: p.feather.phase, spin: p.feather.spin } : null
        };
      }),
      nextPipeX: game.nextPipeX,
      lastGapY: game.lastGapY,
      biomeIndex: game.biomeIndex
    };
    try { window.localStorage.setItem(STORE_RUN, JSON.stringify(data)); } catch (err) { /* private mode */ }
  }

  function restoreRun(save) {
    if (!save) return false;
    try {
      resetRun(false);
      clearPipes();

      game.score = Math.max(0, Math.round(save.score));
      game.pipesCleared = Math.max(0, Math.round(save.pipesCleared || 0));
      game.feathers = Math.max(0, Math.round(save.feathers || 0));
      game.featherCharge = clamp(Math.round(save.featherCharge || 0), 0, 2);
      game.shield = !!save.shield;
      game.invulnerable = clamp(Number(save.invulnerable) || 0, 0, 2);
      game.elapsed = Math.max(0, Number(save.elapsed) || 0);
      game.newBestThisRun = !!save.newBest;
      game.hitstop = 0;
      game.splashed = false;
      game.godCooldown = 0;
      game.deathTimer = 0;
      game.overAge = 0;

      bird.x = Math.max(0, Number(save.bird.x) || 0);
      bird.y = clamp(Number(save.bird.y) || BIRD_START_Y, -20, 40);
      bird.vy = clamp(Number(save.bird.vy) || 0, -60, 60);
      bird.tilt = Number(save.bird.tilt) || 0;
      bird.yaw = Number(save.bird.yaw) || -0.32;
      bird.deathRoll = 0;
      bird.deathRollVel = 0;
      bird.wingEnergy = 0;
      bird.squash = 0;
      bird.blinkClock = rand(1.8, 3.4);
      bird.blinkT = 1;
      bird.shieldVis = game.shield ? 1 : 0;
      birdRoot.visible = true;
      birdRoot.position.set(bird.x, bird.y, 0);
      birdRoot.rotation.set(0, bird.yaw, bird.tilt, 'YXZ');
      bubble.visible = game.shield;
      bubble.scale.setScalar(1);

      for (let i = 0; i < save.pipes.length; i++) {
        const sp = save.pipes[i];
        const x = Number(sp.x);
        const gapY = clamp(Number(sp.gapY), -12, 16);
        const gap = clamp(Number(sp.gap), MIN_GAP_VARIED - 0.15, MAX_GAP_VARIED + 0.15);
        let featherY = null;
        if (sp.feather) featherY = clamp(Number(sp.feather.baseY), gapY - gap / 2, gapY + gap / 2);
        const p = createPipe(x, gapY, gap, featherY);
        if (sp.feather && p.feather) {
          p.feather.phase = isFiniteNumber(sp.feather.phase) ? sp.feather.phase : p.feather.phase;
          p.feather.spin = isFiniteNumber(sp.feather.spin) ? sp.feather.spin : p.feather.spin;
        }
        if (sp.scored) p.scored = true;
        if (sp.destroyed) {
          p.destroyed = true;
          p.group.visible = false;
          p.minClearance = 99;
        }
        pipes.push(p);
      }

      let nextX = Number(save.nextPipeX) || (bird.x + 20);
      if (pipes.length) nextX = Math.max(nextX, pipes[pipes.length - 1].x + 2);
      else nextX = Math.max(nextX, bird.x + FIRST_PIPE_X);
      game.nextPipeX = nextX;
      game.lastGapY = clamp(Number(save.lastGapY) || BIRD_START_Y, MIN_GAP_CENTER, MAX_GAP_CENTER);
      game.biomeIndex = clamp(Math.round(Number(save.biomeIndex) || 0), 0, BIOME_ORDER.length - 1);
      snapPalette(BIOME_ORDER[game.biomeIndex]);
      game.speed = currentSpeed();
      game.saveTimer = SAVE_INTERVAL;
      game.followY = clamp(bird.y, -4.6, 10.5);
      game.menuBlend = 0;
      game.menuTarget = 0;
      game.shake = 0;
      game.fov = layout.play.fov;
      resetDecor();

      setScoreDisplay(false);
      updateMeter(-1);
      setState('paused');
      setPauseCopy('restored');
      updateBirdVisual(0.016);
      updateCamera(0.016);
      Audio.setWind(0);
      return true;
    } catch (err) {
      console.error('Could not restore saved run', err);
      return false;
    }
  }

  function continueSavedRun() {
    const saved = pendingSavedRun || readSavedRun();
    if (!saved) {
      closeOverlay();
      return;
    }
    Audio.unlock();
    closeOverlay(false);
    if (restoreRun(saved)) {
      pendingSavedRun = null;
    } else {
      clearSavedRun();
    }
  }

  function startNewRunFromWelcome() {
    closeOverlay(false);
    startFromMenu();
  }

  function startFromMenu() {
    if (game.state !== 'menu' || activeOverlay) return;
    Audio.unlock();
    clearSavedRun();
    game.saveTimer = SAVE_INTERVAL;
    game.godCooldown = 0;
    setState('playing');
    game.elapsed = 0;
    game.score = 0;
    game.pipesCleared = 0;
    setScoreDisplay(false);
    updateMeter(-1);
    launchFlight();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }

  function restartRun() {
    if (game.state !== 'over' && game.state !== 'paused') return;
    if (activeOverlay) return;
    Audio.unlock();
    clearSavedRun();
    resetRun(true);
    setState('playing');
    launchFlight();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }

  function goHome() {
    if (game.state === 'playing' || game.state === 'dying' || game.state === 'menu') return;
    if (activeOverlay) return;
    clearSavedRun();
    resetRun(true);
    setState('menu');
    game.menuBlend = 1;
    game.menuTarget = 1;
    setPauseCopy('normal');
    Audio.setWind(0);
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }

  function pauseGame() {
    if (game.state !== 'playing') return;
    saveRun();
    setPauseCopy('normal');
    setState('paused');
    Audio.setWind(0);
    Audio.click();
  }

  function resumeGame() {
    if (game.state !== 'paused') return;
    if (activeOverlay) return;
    setState('playing');
    Audio.click();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }

  function flapBird(silent) {
    if (game.state !== 'playing') return;
    if (!silent) Audio.unlock();
    bird.vy = FLAP_VELOCITY;
    bird.squash = 1;
    bird.wingEnergy = 1;
    bird.wingPhase += 0.55;
    game.trailTimer = 0;
    if (!silent) Audio.flap();
    emitFlapBurst(1);
  }

  function primaryAction() {
    if (!game.revealed) return;
    if (activeOverlay) return;
    if (game.state === 'menu') {
      startFromMenu();
    } else if (game.state === 'playing') {
      flapBird();
    } else if (game.state === 'over' && game.overAge > 0.25) {
      restartRun();
    }
  }

  function addScore(amount, reason) {
    const gain = hacks.score ? amount * SCORE_HACK_MULT : amount;
    game.score += gain;
    if (game.score > bestScore) {
      bestScore = game.score;
      game.newBestThisRun = true;
      saveBest(bestScore);
    }
    setScoreDisplay(reason !== 'silent');
    refreshBiome(true);
  }

  function onPipePassed(p) {
    game.pipesCleared++;
    addScore(1, 'pipe');
    Audio.score();
    if (!p.destroyed && p.minClearance >= 0 && p.minClearance < NEAR_MISS && game.elapsed - game.lastNear > 1.9) {
      game.lastNear = game.elapsed;
      showCallout('CLOSE CALL!', 'near');
      Audio.near();
    }
  }

  function grantShield() {
    game.featherCharge = 0;
    game.shield = true;
    updateMeter(-1);
    emitShieldBurst(bird.x, bird.y, 0, FX.cyan);
    Audio.shieldUp();
    showCallout('SHIELD UP!', 'shield');
    flashScreen('rgba(120,236,255,0.45)', 0.32, 500);
  }

  function collectFeather(p, fx, fy) {
    if (!p.feather) return;
    removeFeather(p);
    game.feathers++;
    emitFeatherBurst(fx, fy, 0);
    floatWorldText(fx, fy + 0.55, 0, '+' + (hacks.score ? 2 * SCORE_HACK_MULT : 2));
    Audio.feather();
    addScore(2, 'feather');
    if (!game.shield) {
      game.featherCharge++;
      if (game.featherCharge >= 3) {
        grantShield();
      } else {
        updateMeter(game.featherCharge - 1);
      }
    } else {
      updateMeter(-1);
    }
  }

  function breakShield(p) {
    p.destroyed = true;
    p.minClearance = 99;
    p.group.visible = false;
    if (p.feather) {
      p.feather.baseY += 0.4;
    }
    game.shield = false;
    game.invulnerable = 1.15;
    game.shake = Math.max(game.shake, reduceMotion ? 0.15 : 0.5);
    updateMeter(-1);
    emitShieldBurst(bird.x + 0.6, bird.y, 0, FX.cyan);
    emitShieldBurst(p.x, bird.y, 0, FX.jade);
    spawnDebris(p.x, bird.y, 0, 6);
    Audio.shieldBreak();
    showCallout('SAVED!', 'save');
    flashScreen('rgba(127,233,255,0.55)', 0.55, 480);
  }

  function triggerDeath(cause, pipe) {
    if (game.state !== 'playing') return;
    if (pipe) {
      pipe.destroyed = true;
      pipe.group.visible = false;
    }
    game.deathCause = cause;
    game.deathTimer = 0;
    game.hitstop = reduceMotion ? 0.02 : 0.075;
    game.invulnerable = 0;
    game.shield = false;
    game.splashed = false;
    bird.deathRollVel = randSign() * rand(2.4, 4.2);
    bird.vy = cause === 'pillar' ? 3.0 : Math.min(bird.vy, -1);
    game.shake = reduceMotion ? 0.18 : (cause === 'water' ? 0.55 : 1.05);
    emitCrashBurst(bird.x, bird.y, 0);
    spawnDebris(bird.x - 0.2, bird.y, 0.2, 10);
    if (cause === 'water') {
      triggerSplashFx(bird.x);
      game.splashed = true;
      Audio.splash();
      flashScreen('rgba(180,240,255,0.5)', 0.4, 500);
    } else {
      Audio.hit();
      flashScreen('rgba(255,126,86,0.55)', 0.55, 450);
    }
    updateMeter(-1);
    setState('dying');
    Audio.setWind(0);
  }

  function autoPilotStep() {
    if (!hacks.auto || game.state !== 'playing') return;
    const b = bird;
    let next = null;
    for (let i = 0; i < pipes.length; i++) {
      const p = pipes[i];
      if (p.scored || p.destroyed) continue;
      if (p.x + PIPE_COLLISION_HALF + BIRD_RADIUS + 0.05 <= b.x) continue;
      if (!next || p.x < next.x) next = p;
    }
    if (!next) {
      if (b.y < BIRD_START_Y - 0.15 && b.vy < 1.0) flapBird(true);
      return;
    }
    let target = next.gapY;
    if (next.feather) {
      const margin = Math.max(0.1, Math.min(0.7, next.gap / 2 - BIRD_RADIUS - 0.5));
      target = clamp(next.feather.baseY, next.gapY - margin, next.gapY + margin);
    }
    if (b.y < target - 0.16 && b.vy < 1.0) flapBird(true);
  }

  function simulateFlight(dt) {
    game.elapsed += dt;
    game.speed = currentSpeed();

    autoPilotStep();

    bird.vy = Math.max(bird.vy - GRAVITY * dt, -MAX_FALL_SPEED);
    bird.y += bird.vy * dt;
    bird.x += game.speed * dt;

    while (game.nextPipeX < bird.x + SPAWN_AHEAD) spawnNextPipe();

    // Pipes: collide, score, collect feathers, clean up.
    for (let i = pipes.length - 1; i >= 0; i--) {
      const p = pipes[i];
      if (!p.scored) {
        const dx = bird.x - p.x;
        if (!p.destroyed) {
          if (Math.abs(dx) <= PIPE_COLLISION_HALF + BIRD_RADIUS) {
            const bottom = p.gapY - p.gap / 2;
            const top = p.gapY + p.gap / 2;
            const clearance = Math.min(bird.y - bottom, top - bird.y) - BIRD_RADIUS;
            if (clearance < p.minClearance) p.minClearance = clearance;
            if (clearance < 0) {
              if (hacks.god) {
                // God mode: fly straight through the pillars.
              } else if (game.invulnerable > 0) {
                // Ghosting through after a shield save.
              } else if (game.shield) {
                breakShield(p);
                if (game.state !== 'playing') break;
              } else {
                triggerDeath('pillar', p);
                break;
              }
            }
          }
        }
        if (dx > PIPE_COLLISION_HALF + BIRD_RADIUS + 0.05) {
          p.scored = true;
          onPipePassed(p);
        }
      }

      if (p.feather) {
        const fg = p.feather.group;
        if (Math.abs(fg.position.x - bird.x) < 0.84 && Math.abs(fg.position.y - bird.y) < 0.9) {
          collectFeather(p, fg.position.x, fg.position.y);
        }
      }

      if (p.x < bird.x - 18) {
        removePipe(p);
        pipes.splice(i, 1);
      }
    }

    if (game.state !== 'playing') return;

    if (bird.y < WATER_KILL_Y) {
      if (hacks.god) {
        if (game.godCooldown <= 0) {
          triggerSplashFx(bird.x);
          Audio.splash();
          game.godCooldown = 0.8;
          game.shake = Math.max(game.shake, reduceMotion ? 0.08 : 0.35);
        }
        bird.y = WATER_KILL_Y + 0.25;
        bird.vy = Math.max(bird.vy, 5.0);
      } else {
        triggerDeath('water');
        return;
      }
    }
    if (game.godCooldown > 0) game.godCooldown = Math.max(0, game.godCooldown - dt);

    emitTrailSpark(dt);

    if (game.invulnerable > 0) game.invulnerable = Math.max(0, game.invulnerable - dt);

    game.saveTimer -= dt;
    if (game.saveTimer <= 0) {
      game.saveTimer = SAVE_INTERVAL;
      saveRun();
    }
  }

  function simulateDeath(dt) {
    game.deathTimer += dt;
    if (game.hitstop > 0) {
      game.hitstop = Math.max(0, game.hitstop - dt);
    } else {
      bird.vy = Math.max(bird.vy - GRAVITY * 0.95 * dt, -MAX_FALL_SPEED * 1.1);
      bird.y += bird.vy * dt;
    }

    if (!game.splashed && bird.y < WATER_KILL_Y) {
      game.splashed = true;
      triggerSplashFx(bird.x);
      Audio.splash();
      game.shake = Math.max(game.shake, reduceMotion ? 0.08 : 0.35);
    }
    if (game.splashed) {
      bird.vy += 10 * dt;
      bird.vy *= Math.exp(-2.6 * dt);
    }
    if (bird.y < -9.6) bird.y = -9.6;

    if (game.state === 'dying' && game.deathTimer > GAME_OVER_DELAY) {
      enterGameOver();
    }
  }

  function updateGame(dt) {
    if (game.state === 'playing') {
      simulateFlight(dt);
    } else if (game.state === 'dying' || game.state === 'over') {
      simulateDeath(dt);
      if (game.state === 'over') game.overAge += dt;
    }
    updateFeatherVisuals(dt);
  }

  /* ------------------------------------------------------------------------
     Game over UI
     ------------------------------------------------------------------------ */
  function getRank(score) {
    for (let i = 0; i < RANKS.length; i++) if (score >= RANKS[i].min) return RANKS[i];
    return RANKS[RANKS.length - 1];
  }

  function countUp(el, to) {
    if (!el) return;
    if (reduceMotion) {
      el.textContent = String(to);
      return;
    }
    const start = performance.now();
    const dur = 680;
    function tick(now) {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = String(Math.round(to * eased));
      if (t < 1) requestAnimationFrame(tick);
    }
    tick(start);
  }

  function enterGameOver() {
    clearSavedRun();
    const rank = getRank(game.score);
    const isNewBest = game.newBestThisRun && game.score > 0;
    const isWater = game.deathCause === 'water';

    dom.overKicker.textContent = isNewBest ? 'A NEW PERSONAL BEST' : 'RUN COMPLETE';
    dom.overTitle.textContent = isWater ? 'SPLASH!' : 'WIPEOUT!';
    let line;
    if (isNewBest) line = pick(NEW_BEST_LINES);
    else line = pick(DEATH_LINES[isWater ? 'water' : 'pillar']);
    if (!isNewBest && Math.random() < 0.32) line = pick(RANK_MESSAGES[rank.key]);
    dom.overSub.textContent = line;

    dom.medal.dataset.rank = rank.key;
    dom.medalName.textContent = rank.label;
    dom.resultScore.classList.toggle('is-record', isNewBest);
    dom.newBest.classList.toggle('show', isNewBest);
    dom.finalPipes.textContent = String(game.pipesCleared);
    dom.finalFeathers.textContent = String(game.feathers);
    dom.finalBest.textContent = String(bestScore);
    setState('over');
    game.overAge = 0;
    game.deathTimer = 0;
    countUp(dom.finalScore, game.score);
    Audio.setWind(0);
  }

  /* ------------------------------------------------------------------------
     Bird visuals
     ------------------------------------------------------------------------ */
  function updateBirdVisual(dt) {
    const playing = game.state === 'playing';
    const paused = game.state === 'paused';
    const activePose = playing || paused;
    const menu = game.state === 'menu';
    const dead = game.state === 'dying' || game.state === 'over';

    // Position
    const rootY = menu ? bird.y + Math.sin(worldTime * 1.9) * 0.14 : bird.y;
    birdRoot.position.set(bird.x, rootY, 0);

    // Yaw: face the camera a little more in the menu.
    const yawTarget = -0.32 - game.menuBlend * 0.38;
    bird.yaw = damp(bird.yaw, yawTarget, 5, dt);

    // Tilt
    let tiltTarget;
    if (activePose) tiltTarget = clamp(bird.vy * 0.065, -0.85, 0.5);
    else if (menu) tiltTarget = 0.03 + Math.sin(worldTime * 1.8) * 0.045;
    else tiltTarget = -1.15;
    bird.tilt = damp(bird.tilt, tiltTarget, dead ? 3.4 : 9, dt);

    if (dead) {
      bird.deathRoll += bird.deathRollVel * dt;
    } else {
      bird.deathRoll = damp(bird.deathRoll, 0, 8, dt);
    }

    birdRoot.rotation.set(bird.deathRoll, bird.yaw, bird.tilt, 'YXZ');

    // Squash & stretch
    bird.squash = Math.max(0, bird.squash - dt * 5.5);
    const sq = bird.squash;
    const vScale = BIRD_VISUAL_SCALE * (1 + game.menuBlend * 0.16);
    birdModel.scale.set(vScale * (1 + 0.05 * sq), vScale * (1 - 0.07 * sq), vScale * (1 + 0.05 * sq));

    // Wings
    bird.wingEnergy = Math.max(0, bird.wingEnergy - dt * 3.2);
    let wingRate = 8.6;
    if (menu) wingRate = 8.2;
    else if (playing) wingRate = 9.5 + bird.wingEnergy * 28;
    else if (dead) wingRate = 6.5;
    bird.wingPhase += dt * wingRate;
    let wingAngle = 0.18 + Math.sin(bird.wingPhase) * (0.42 + bird.wingEnergy * 0.28);
    if (activePose) wingAngle += clamp(bird.vy * 0.018, -0.12, 0.16);
    if (dead) wingAngle = 0.3 + Math.sin(bird.wingPhase) * 0.25;
    wingL.rotation.x = -wingAngle;
    wingR.rotation.x = wingAngle;

    // Blink
    bird.blinkClock -= dt;
    if (bird.blinkClock <= 0) {
      bird.blinkClock = rand(2.2, 5.4);
      bird.blinkT = 0;
    }
    let blink = 0;
    if (bird.blinkT < 1) {
      bird.blinkT = Math.min(1, bird.blinkT + dt / 0.16);
      blink = Math.sin(Math.PI * bird.blinkT);
    }
    for (let i = 0; i < eyeGroups.length; i++) eyeGroups[i].scale.y = 1 - blink * 0.86;

    // Pupils follow the climb a little
    const look = activePose ? clamp(bird.vy * 0.006, -0.026, 0.026) : 0;
    for (let i = 0; i < pupils.length; i++) {
      const p = pupils[i];
      p.position.y = p.userData.baseY + look;
      p.position.x = p.userData.baseX + (activePose ? clamp(-bird.vy * 0.0015, -0.01, 0.01) : 0);
    }

    // Feet dangling
    for (let i = 0; i < feetParts.length; i++) {
      const f = feetParts[i];
      f.rotation.x = Math.sin(worldTime * 5 + i * 1.7) * 0.22;
      f.rotation.z = Math.sin(worldTime * 4 + i) * 0.12;
    }

    // Scarf flutter
    const energy = bird.wingEnergy;
    for (let i = 0; i < scarfSegments.length; i++) {
      const s = scarfSegments[i];
      const k = i / (scarfSegments.length - 1);
      const amp = 0.035 + k * 0.1 + energy * 0.06;
      const wave = Math.sin(worldTime * 7.4 - i * 0.78);
      s.position.y = s.userData.baseY + wave * amp + k * 0.05;
      s.position.z = s.userData.baseZ + Math.cos(worldTime * 5.8 - i * 0.82) * amp * 0.9;
      s.rotation.z = wave * 0.32;
      s.rotation.y = Math.sin(worldTime * 6.1 - i * 0.7) * 0.12;
    }

    // Shield bubble
    bird.shieldVis = damp(bird.shieldVis, game.shield ? 1 : 0, game.shield ? 9 : 12, dt);
    if (bird.shieldVis > 0.01) {
      bubble.visible = true;
      shieldBubbleMat.uniforms.uOpacity.value = bird.shieldVis;
      const bs = 1 + Math.sin(worldTime * 3.1) * 0.022;
      bubble.scale.setScalar(bs);
      bubble.rotation.y += dt * 0.4;
    } else {
      bubble.visible = false;
    }

    // Flicker while invulnerable
    if (game.state === 'playing' && game.invulnerable > 0) {
      birdRoot.visible = Math.floor(worldTime * 22) % 2 === 0;
    } else {
      birdRoot.visible = true;
    }
  }

  /* ------------------------------------------------------------------------
     Camera
     ------------------------------------------------------------------------ */
  function updateCamera(dt) {
    const menuTarget = game.menuTarget;
    const blendRate = game.state === 'menu' ? 3.0 : (game.state === 'over' ? 2.1 : 3.2);
    game.menuBlend = damp(game.menuBlend, menuTarget, blendRate, dt);
    const s = clamp(game.menuBlend, 0, 1);
    const sSmooth = s * s * (3 - 2 * s);

    const followTarget = clamp(bird.y, -4.6, 10.5);
    const followRate = game.state === 'playing' ? 9 : (game.state === 'dying' || game.state === 'over' ? 4.2 : 3);
    game.followY = damp(game.followY, followTarget, followRate, dt);

    const p = layout.play;
    const m = layout.menu;

    const posX = bird.x - lerp(p.a, m.a, sSmooth);
    const posZ = lerp(p.b, m.b, sSmooth);
    const playPosY = p.baseY + game.followY * 0.42;
    const playLookY = p.lookY + game.followY * 0.38;
    const posY = lerp(playPosY, m.baseY, sSmooth);
    const lookX = bird.x + lerp(p.lookX, m.lookX, sSmooth);
    const lookY = lerp(playLookY, m.lookY, sSmooth);

    // Shake
    game.shake = Math.max(0, game.shake - dt * (game.state === 'over' ? 1.2 : 2.4));
    const sh = reduceMotion ? game.shake * 0.3 : game.shake;
    let cx = posX, cy = posY, lx = lookX, ly = lookY;
    if (sh > 0.001) {
      const t = worldTime;
      cx += Math.sin(t * 71.3) * sh * 0.24;
      cy += Math.sin(t * 93.1 + 1.3) * sh * 0.2;
      lx += Math.sin(t * 83.7 + 2.1) * sh * 0.1;
      ly += Math.sin(t * 67.9 + 0.4) * sh * 0.1;
    }

    camera.position.set(cx, cy, posZ);
    camera.up.set(0, 1, 0);
    camera.lookAt(lx, ly, 0);

    // A gentle FOV kick as the pace picks up.
    const fovBase = lerp(p.fov, m.fov || p.fov, sSmooth);
    const fovTarget = fovBase + (game.state === 'playing' ? clamp((game.speed - BASE_SPEED) * 0.55, 0, 1.5) : 0) + game.shake * (reduceMotion ? 0.2 : 0.5);
    game.fov = damp(game.fov, fovTarget, 3.2, dt);
    camera.fov = game.fov;
    camera.updateProjectionMatrix();

    // Sky, stars, ocean, and sun shadow follow the action.
    sky.position.copy(camera.position);
    stars.position.copy(camera.position);
    const ox = Math.round((camera.position.x + 20) / 40) * 40;
    ocean.position.x = ox;
    oceanMat.uniforms.uOffset.value = ox;
    oceanMat.uniforms.uTime.value = worldTime;

    sunLight.target.position.set(bird.x + 4, 0.5, 0);
    sunLight.position.set(bird.x + 11, 19, 10);
  }

  /* ------------------------------------------------------------------------
     Input
     ------------------------------------------------------------------------ */
  function isUiTarget(target) {
    return !!(target && target.closest && target.closest('[data-ui]'));
  }

  function onPointerDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.isPrimary === false) return;
    if (isUiTarget(e.target)) return;
    if (activeOverlay) return;
    if (game.state === 'paused' || game.state === 'dying') return;
    if (game.state === 'over' && game.overAge <= 0.25) return;
    if (game.state === 'over' && e.target && e.target.closest && e.target.closest('.card')) return;
    primaryAction();
    if (e.cancelable && game.state === 'playing') e.preventDefault();
  }

  function isTextEntryTarget(target) {
    if (!target) return false;
    if (target.isContentEditable) return true;
    const tag = target.tagName;
    if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (tag !== 'INPUT') return false;
    const type = (target.type || 'text').toLowerCase();
    return type !== 'checkbox' && type !== 'radio' && type !== 'button' && type !== 'submit';
  }

  function onKeyDown(e) {
    if (e.repeat) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const target = e.target;
    const code = e.code;

    if (isTextEntryTarget(target)) {
      if (code === 'Escape' && activeOverlay) {
        e.preventDefault();
        closeOverlay();
      }
      return;
    }

    if (code === 'KeyM') {
      e.preventDefault();
      toggleSound();
      return;
    }

    if (activeOverlay) {
      if (code === 'Escape' || (code === 'KeyC' && activeOverlay !== 'resume')) {
        e.preventDefault();
        closeOverlay();
      }
      return;
    }

    const onButton = !!(target && target.closest && target.closest('button'));

    if (onButton && (code === 'Space' || code === 'Enter')) return;

    if (code === 'KeyC') {
      if (game.revealed && (game.state === 'menu' || game.state === 'paused' || game.state === 'over')) {
        e.preventDefault();
        openCodeOrAdmin();
      }
      return;
    }

    if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW' || code === 'Enter') {
      if (onButton) return;
      e.preventDefault();
      if (game.state === 'paused') return;
      if (game.state === 'over' && game.overAge <= 0.25) return;
      primaryAction();
      return;
    }
    if (code === 'KeyP' || code === 'Escape') {
      if (game.state === 'playing') {
        e.preventDefault();
        pauseGame();
      } else if (game.state === 'paused') {
        e.preventDefault();
        resumeGame();
      }
      return;
    }
    if (code === 'KeyR') {
      if (game.state === 'over' || game.state === 'paused') {
        e.preventDefault();
        restartRun();
      }
      return;
    }
    if (code === 'KeyH') {
      if (game.state === 'paused' || game.state === 'over') {
        e.preventDefault();
        goHome();
      }
    }
  }

  function blurAnd(fn) {
    return function (e) {
      if (e && e.currentTarget && e.currentTarget.blur) e.currentTarget.blur();
      fn(e);
    };
  }

  function bindInput() {
    window.addEventListener('pointerdown', onPointerDown, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('contextmenu', function (e) { if (e.target === dom.canvas) e.preventDefault(); });
    window.addEventListener('gesturestart', function (e) { e.preventDefault(); }, { passive: false });

    if (dom.btnStart) dom.btnStart.addEventListener('click', blurAnd(function () { startFromMenu(); }));
    if (dom.btnRetry) dom.btnRetry.addEventListener('click', blurAnd(function () { restartRun(); }));
    if (dom.btnResume) dom.btnResume.addEventListener('click', blurAnd(function () { resumeGame(); }));
    if (dom.btnQuit) dom.btnQuit.addEventListener('click', blurAnd(function () { goHome(); }));
    if (dom.btnHome) dom.btnHome.addEventListener('click', blurAnd(function () { goHome(); }));
    if (dom.btnPause) dom.btnPause.addEventListener('click', blurAnd(function () { pauseGame(); }));
    if (dom.btnSound) dom.btnSound.addEventListener('click', blurAnd(function () { toggleSound(); }));

    if (dom.btnCodeMenu) dom.btnCodeMenu.addEventListener('click', function () { openCodeOrAdmin(); });
    if (dom.btnCodePause) dom.btnCodePause.addEventListener('click', function () { openCodeOrAdmin(); });
    if (dom.btnCodeClose) dom.btnCodeClose.addEventListener('click', function () { closeOverlay(); });
    if (dom.btnCodeCancel) dom.btnCodeCancel.addEventListener('click', function () { closeOverlay(); });
    if (dom.codeForm) dom.codeForm.addEventListener('submit', function (e) { e.preventDefault(); handleCodeSubmit(); });
    if (dom.codeInput) {
      dom.codeInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleCodeSubmit();
        }
      });
      dom.codeInput.addEventListener('input', function () {
        if (dom.codeMessage && dom.codeMessage.classList.contains('error')) {
          setCodeMessage('', '');
        }
      });
    }
    if (dom.btnContinueRun) dom.btnContinueRun.addEventListener('click', function () { continueSavedRun(); });
    if (dom.btnNewRun) dom.btnNewRun.addEventListener('click', function () { startNewRunFromWelcome(); });
    if (dom.btnAdminClose) dom.btnAdminClose.addEventListener('click', function () { closeOverlay(); });
    if (dom.btnAdminDone) dom.btnAdminDone.addEventListener('click', function () { closeOverlay(); });
    if (dom.btnResetOpen) dom.btnResetOpen.addEventListener('click', function () { openResetDialog(); });
    if (dom.btnResetClose) dom.btnResetClose.addEventListener('click', function () { closeOverlay(); });
    if (dom.btnResetCancel) dom.btnResetCancel.addEventListener('click', function () { closeOverlay(); });
    if (dom.btnResetConfirm) dom.btnResetConfirm.addEventListener('click', function () { confirmResetProgress(); });
    for (let i = 0; i < HACK_KEYS.length; i++) {
      const key = HACK_KEYS[i];
      const input = dom.hackInputs[key];
      if (!input) continue;
      input.addEventListener('change', function () {
        applyHackInputs();
        Audio.unlock();
        Audio.click();
      });
    }

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        if (game.state === 'playing') pauseGame();
      } else {
        lastFrame = performance.now();
      }
    });
    window.addEventListener('blur', function () {
      if (game.state === 'playing') pauseGame();
    });
    window.addEventListener('pagehide', function () { saveRun(); });
    window.addEventListener('beforeunload', function () { saveRun(); });
  }

  function onResize() {
    if (!renderer || !camera) return;
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.75 : 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    layout = computeLayout();
    camera.updateProjectionMatrix();
    game.windTimer = 0;
  }

  /* ------------------------------------------------------------------------
     Main loop
     ------------------------------------------------------------------------ */
  let lastFrame = performance.now();

  function update(dt, nowSeconds) {
    worldTime += dt;
    updateGame(dt);
    updateBirdVisual(dt);
    updateDecor(dt);
    updateDebris(dt);
    updateRings(dt);
    if (sparkles) sparkles.update(dt);
    updatePalette(dt);
    updateCamera(dt);

    // Wind sound
    game.windTimer -= dt;
    if (game.windTimer <= 0) {
      game.windTimer = 0.2;
      let level = 0.04;
      if (game.state === 'playing') level = clamp((game.speed - 4.5) / 3.0, 0.1, 1);
      else if (game.state === 'dying' || game.state === 'over') level = 0;
      Audio.setWind(level);
    }

    if (sparkles) {
      const h = renderer.domElement.height;
      sparkles.setPixelScale(h / (2 * Math.tan((camera.fov * Math.PI / 180) / 2)));
    }
  }

  function maybeReveal() {
    if (game.revealed) return;
    if (!game.hasRendered) return;
    if (!game.fontsReady && document.fonts && document.fonts.ready) return;
    game.revealed = true;
    dom.body.classList.add('is-ready');
    if (activeOverlay === 'resume') {
      setTimeout(function () {
        if (activeOverlay === 'resume' && dom.btnContinueRun) dom.btnContinueRun.focus({ preventScroll: true });
      }, 80);
    }
  }

  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(Math.max((now - lastFrame) / 1000, 0), MAX_DT);
    lastFrame = now;

    if (game.state !== 'paused') {
      const simDt = (hacks.slow && game.state === 'playing') ? dt * SLOWMO_SCALE : dt;
      update(simDt, now / 1000);
      emitMenuSparkIfNeeded(dt);
    }

    if (renderer && scene && camera) renderer.render(scene, camera);

    if (!game.hasRendered) {
      game.hasRendered = true;
      maybeReveal();
    }
  }

  function emitMenuSparkIfNeeded(dt) {
    if (game.state === 'menu') emitMenuSpark(dt);
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  function fatal(message) {
    if (dom.fatal) {
      dom.fatal.hidden = false;
      if (message) dom.fatalMsg.textContent = message;
    }
    dom.body.classList.add('has-fatal');
  }

  function setupFonts() {
    if (!document.fonts || !document.fonts.ready) {
      game.fontsReady = true;
      return;
    }
    let settled = false;
    const done = function () {
      if (settled) return;
      settled = true;
      game.fontsReady = true;
      maybeReveal();
    };
    document.fonts.ready.then(done).catch(done);
    setTimeout(done, 1600);
  }

  function tryBoot() {
    try {
      if (!THREE_OK) {
        fatal('The 3D engine did not load. Make sure the vendor folder is next to index.html, then reload.');
        return;
      }
      loadAdminState();
      Audio.setEnabled(!soundMuted);
      syncSoundUi();
      syncAdminUi();
      initRenderer();
      initEnvironment();
      buildShared();
      buildBird();
      initDecor();
      initEffects();
      bindInput();
      resetRun(true);
      setState('menu');
      game.menuBlend = 1;
      game.fov = layout.play.fov;
      game.fontsReady = false;
      setupFonts();
      window.addEventListener('resize', onResize, { passive: true });
      window.addEventListener('orientationchange', function () { setTimeout(onResize, 180); }, { passive: true });
      onResize();
      requestAnimationFrame(function (t) {
        lastFrame = performance.now();
        loop(t);
      });

      // Saved-run welcome prompt (shown above the start screen).
      resetAllOverlays();
      pendingSavedRun = readSavedRun();
      if (pendingSavedRun) openOverlay('resume', false);

      exposeDebug();
    } catch (err) {
      console.error(err);
      fatal('FLAPSCAPE 3D could not start its 3D renderer. Try a recent version of Chrome, Safari, Firefox, or Edge with hardware acceleration turned on.');
    }
  }

  function exposeDebug() {
    const api = {
      get state() { return game.state; },
      get score() { return game.score; },
      get best() { return bestScore; },
      get shield() { return game.shield; },
      get featherCharge() { return game.featherCharge; },
      get bird() { return bird; },
      get pipes() { return pipes; },
      get layout() { return layout; },
      get menuBlend() { return game.menuBlend; },
      get admin() { return adminUnlocked; },
      get hacks() { return { god: hacks.god, auto: hacks.auto, score: hacks.score, slow: hacks.slow }; },
      get hasSavedRun() { return !!readSavedRun(); },
      flap: function () { flapBird(); },
      start: function () { primaryAction(); },
      pause: function () { pauseGame(); },
      resume: function () { resumeGame(); },
      home: function () { goHome(); }
    };
    window.FLAPSCAPE = api;

    if (new URLSearchParams(window.location.search).has('debug')) {
      window.FLAP_DEBUG = {
        game: game,
        bird: bird,
        api: api,
        addScore: function (n) { addScore(n, 'silent'); },
        grantFeather: function () { addScore(2, 'silent'); if (!game.shield) { game.featherCharge++; if (game.featherCharge >= 3) grantShield(); else updateMeter(game.featherCharge - 1); } updateMeter(-1); },
        kill: function (cause) { triggerDeath(cause || 'pillar'); },
        over: function () { triggerDeath('pillar'); game.deathTimer = 10; enterGameOver(); },
        saveNow: saveRun,
        readSave: readSavedRun,
        clearSave: clearSavedRun,
        unlockAdmin: function () {
          adminUnlocked = true;
          for (let i = 0; i < HACK_KEYS.length; i++) hacks[HACK_KEYS[i]] = true;
          saveAdminState();
          syncAdminUi();
        },
        setHack: function (key, value) {
          if (HACK_KEYS.indexOf(key) < 0) return;
          hacks[key] = !!value;
          saveAdminState();
          syncAdminUi();
        },
        openCode: function () { closeOverlay(false); openOverlay('code', true); },
        openAdmin: function () { closeOverlay(false); openOverlay('admin', true); },
        openResume: function (data) { pendingSavedRun = data || readSavedRun(); if (pendingSavedRun) openOverlay('resume', true); },
        continueRun: continueSavedRun,
        screenToWorld: function (sx, sy) {
          const v = new THREE.Vector3((sx / window.innerWidth) * 2 - 1, -(sy / window.innerHeight) * 2 + 1, 0.5);
          v.unproject(camera);
          return v;
        },
        camera: function () { return camera; },
        scene: function () { return scene; },
        renderer: function () { return renderer; }
      };
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', tryBoot);
  } else {
    tryBoot();
  }
})();
