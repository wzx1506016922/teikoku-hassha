import { T } from './tuning.js';
import {
  BOSS_RUSH_ROUNDS,
  DEFAULT_SETTINGS,
  DOJO_PRESETS,
  ENEMY_DEFS,
  HAKONE_ANOMALIES,
  PERKS,
  PERK_BY_ID,
  STATIONS,
  STATION_ANOMALIES,
  TRAIN_CAR_EVENTS,
  clamp,
  getActiveStation,
  getRouteStationCount,
} from './defs.js';

export function createEmptyRunStats() {
  return {
    koByLight: 0,
    koByHeavy: 0,
    koByParry: 0,
    koByGrab: 0,
    koByProp: 0,
    parryAttempts: 0,
    parrySuccess: 0,
    grabCount: 0,
    stationStartTime: 0,
    stationDurations: [],
  };
}

export function createEmptyCodex() {
  return {
    seen: {},
    ko: {},
    hurtBy: {},
    synergies: [],
    totalDoorKOs: 0,
    clearedRoutes: [],
  };
}

export function getArenaRect(state) {
  if (state && state.stageType === 'train_car') {
    return {
      minX: T.TRAIN_CAR_MIN_X,
      maxX: T.TRAIN_CAR_MAX_X,
      minY: T.TRAIN_CAR_MIN_Y,
      maxY: T.TRAIN_CAR_MAX_Y,
      doorX: T.TRAIN_CAR_MAX_X,
      doorSide: 1,
    };
  }
  if (state && state.doorSide === -1) {
    const leftDoorX = T.WORLD_W - T.DOOR_ZONE_X; // 112px (mirrored left train bay!)
    return {
      minX: leftDoorX,
      maxX: T.WORLD_W - T.WALL_PAD,
      minY: T.TOP_HUD_H,
      maxY: T.WORLD_H - T.WALL_PAD,
      doorX: leftDoorX,
      doorSide: -1,
    };
  }
  return {
    minX: T.WALL_PAD,
    maxX: T.DOOR_ZONE_X,
    minY: T.TOP_HUD_H,
    maxY: T.WORLD_H - T.WALL_PAD,
    doorX: T.DOOR_ZONE_X,
    doorSide: 1,
  };
}

export function getPlayableBounds(radius = 0, state = null) {
  const rect = getArenaRect(state);
  return {
    minX: rect.minX + radius,
    maxX: rect.maxX - radius,
    minY: rect.minY + radius,
    maxY: rect.maxY - radius,
  };
}

export function hasPerk(state, perkId) {
  return state.perks.has(perkId);
}

export function isHardMode(state) {
  return Boolean(state && state.hardMode && state.mode !== 'tutorial' && state.mode !== 'sandbox');
}

export function hasHardPact(state, pactId) {
  return Boolean(isHardMode(state) && state.hardPacts && state.hardPacts.has(pactId));
}

function createPlayer(maxHp = T.PLAYER_HP) {
  return {
    id: 1,
    x: 220,
    y: T.TOP_HUD_H + (T.WORLD_H - T.WALL_PAD - T.TOP_HUD_H) * 0.5,
    vx: 0,
    vy: 0,
    z: 0,
    vz: 0,
    r: T.PLAYER_RADIUS,
    hp: maxHp,
    maxHp,
    aimX: 1,
    aimY: 0,

    // Action state machine: 'idle' | 'light' | 'heavy' | 'parry' | 'grab_hold' | 'grab_throw' | 'dash'
    action: 'idle',
    phase: 'none', // 'startup' | 'active' | 'recovery'
    phaseTimer: 0,
    actionTimer: 0,
    actionDirX: 1,
    actionDirY: 0,
    grabbedEnemyId: null,
    grabbedCrateId: null,
    grabHoldTimer: 0,
    suppressNextAttackRelease: false,

    // Combo & charge tracking
    comboStep: 0, // 0, 1, 2
    comboWindowTimer: 0,
    chargeHoldTimer: 0,
    isChargingVisual: false,
    chargeMinNotified: false,
    chargeFullNotified: false,
    heavyChargeRatio: 0,
    attackHitIds: new Set(),

    // Buffer, cooldowns & perk buff timers
    bufferedAction: null, // 'light' | 'heavy' | 'dash' | 'b' | 'ult' | null
    bufferTimer: 0,
    dashCooldown: 0,
    dashBoostTimer: 0, // express_transfer: post-dash armor-break light push
    justDodgeSlowTimer: 0, // just_dodge: 0.55s local bullet-time on graze dash!
    clashTrailTimer: 0, // clash_dynamo: neon arc pulse cooldown
    demoOverdriveTimer: 0, // visual glow flag while demoOverdriveCharges > 0
    demoOverdriveCharges: 0, // shard_charge: fizz-enchanted glove blasts (max 3)
    shardBurstCooldown: 0, // 1.0s ICD preventing multi-prop chain shard storms
    iframeTimer: 0,
    shieldCharges: 0, // ☕ Hot-Drink caffeine shield charges (absorbs 1 hit cleanly, works even under no_heal!)
    hurtFlashTimer: 0,
    blindTimer: 0, // flash_streamer camera flash blind-slow!
    parrySuccessFlag: false,
    parryPulseDone: false,
    parryHitIds: new Set(),
    dashHitIds: new Set(),
    shunpoActive: false,
    shunpoTargetId: null,
    shunpoElapsed: 0,
    shunpoChainCount: 0,
    palmWaveFired: false,
    demoBlastFired: false,
    lungeApplied: false,
    ultCharge: 0,

    // Visual squash/stretch helpers
    squashX: 1,
    squashY: 1,
  };
}

export function createInitialState() {
  const state = {
    nextId: 2,
    time: 0,
    screen: 'title', // 'title' | 'playing' | 'draft' | 'result'
    mode: 'mainline', // 'mainline' | 'blitz' | 'sandbox'
    victory: false,
    gameOver: false,
    godMode: false,

    // Hard Mode (Base A: 终电噩梦) + Optional B Pacts (追加残業条约) persisted across runs
    hardMode: false,
    hardPacts: new Set(),
    finalBillApplied: false,

    // v1.4 Interactive pickups, Hakone terrain, Boss Rush, Skins & Comic state
    pickups: [],
    blackEggs: [],
    doorSide: 1,
    hakoneGate: null,
    hakoneTerrain: {
      hasFootbath: false,
      hasSwitchback: false,
      switchbackDir: -1, // -1 = Blue downhill left (bonus!), +1 = Red uphill right (pressure!)
      switchbackTimer: 10.0,
      hasGeysers: false,
      geysers: [],
      hasBoilingRim: false,
      boilingRimTimer: 4.5,
      boilingSteamActive: 0,
      fogClearedTimer: 0,
      onsenWave: null,
    },
    bossRushDraftsLeft: 0,
    blitzBossSpawned: false,
    equippedSkin: 'default',
    unlockedSkins: new Set(['default']),
    equippedBadge: 'none',
    unlockedBadges: new Set(['none']),
    settings: {
      shakeScale: DEFAULT_SETTINGS.shakeScale,
      cleanVfx: DEFAULT_SETTINGS.cleanVfx,
      showTimingBar: DEFAULT_SETTINGS.showTimingBar,
      keybinds: { ...DEFAULT_SETTINGS.keybinds },
    },
    codex: createEmptyCodex(),
    runStats: createEmptyRunStats(),
    dojo: null,
    timingFeedback: null,
    pendingComicId: null,
    pendingComicNext: null,
    comicSeen: new Set(),

    // v1.3 Branch Routing ('tokyo' | 'shinjuku' | 'hakone') + Station Terrain Features
    route: 'tokyo',
    escalators: [], // { x, y, w, h, dir, speed }
    trackSwitch: null, // Yokohama ST-04 smashable Shinjuku track switch!
    leftExpress: {
      enabled: false,
      state: 'none', // 'none' | 'warn' | 'docked' | 'departing'
      timer: 0,
      cooldown: 3.0,
      loadCount: 0,
    },

    // Mainline 6-station, 12s Thematic Train Car & 60s Blitz progression
    stageType: 'platform', // 'platform' | 'train_car'
    trainCarEvent: 'pinball_brake', // 'fare_dodger' | 'drunk_party' | 'tunnel_blackout' | 'pinball_brake'
    trainCarHistory: [],
    trainCarTimer: 0,
    trainCarKills: 0,
    trainCarBrakeState: 'none', // 'none' | 'warn' | 'braking'
    trainCarBrakeTimer: 0,
    trainCarBrakeDir: 1, // 1 = rightward brake, -1 = leftward acceleration!
    trainCarBrakesTriggered: 0,
    trainCarLightTimer: 0,
    trainCarWindowCracks: [],
    trainCarDodgerCaught: false,
    trainCarReturnMode: 'draft', // 'draft' | 'sandbox'
    trainCarPoles: [],
    stationIndex: 0, // 0..5
    waveIndex: 0,
    stationClearTimer: 0,
    stationIntroTimer: 0,
    blitzTimer: T.BLITZ_DURATION_SEC,
    blitzSpawnTimer: 0,
    blitzPropTimer: 0,
    blitzMidDraftDone: false,
    runTimeSec: 0,

    // Roguelite perks, draft & reroll state
    perks: new Set(),
    perkOrder: [],
    draftChoices: [],
    draftContext: null, // 'station_next' | 'bonus_draft' | 'blitz_start' | 'blitz_mid'
    draftRerollsLeft: T.DRAFT_REROLLS_PER_RUN,
    parryHealUsedThisStation: 0,
    restockKillCounter: 0,
    foamRocketKillCounter: 0,
    billTalismanCooldown: 0,

    player: createPlayer(),
    enemies: [],
    crates: [],
    vendingMachines: [],
    glassGates: [],
    extinguishers: [], // rocket fire extinguishers (消火器)
    floorZones: [], // permanent physical zones: 'foam' | 'cans' | 'glass'
    projectiles: [], // flying soda cans / glass shards

    // Boss fight arena state (Phase 2 left-side closing hazard strip + runaway cart lanes)
    bossHazardLeftX: T.WALL_PAD,
    bossHazardTargetX: T.WALL_PAD,
    bossPhase2BannerTimer: 0,
    bossPhase2BannerText: '',
    hazardLanes: [], // { id, y, halfH, telegraphTimer, duration, active, cartX, hitPlayer }

    // Active ultimate train door sweep wave & self-refuel lockout
    ultSweep: null, // { active, x, prevX, timer, duration, hitIds: Set }
    ultGainLockTimer: 0,

    // Fixed-step delayed queues (zero setTimeout!)
    pendingExplosions: [],
    pendingBlasts: [], // secondary fizz explosions (double_fizz)
    pendingDrops: [], // telegraphed air-drops for enemies / props
    pairCooldowns: new Map(),

    // Playable Title Screen Hero & Portal Punch-Shatter animation state
    titleHero: {
      x: 468,
      y: 392,
      vx: 0,
      vy: 0,
      aimX: 1,
      aimY: 0,
      punchTimer: 0,
      stride: 0,
    },
    titleShatter: null,

    // Active hitbox snapshot for debug rendering & pre-grab highlight
    activeHitbox: null,
    grabPreviewId: null,
    grabPreviewKind: null, // 'enemy' | 'crate' | null

    // Stats / arcade feedback / achievements
    comboCount: 0,
    maxCombo: 0,
    comboDecayTimer: 0,
    koCount: 0,
    doorKoCount: 0,
    floorKoCount: 0,
    doorHealProgress: 0,
    parryCount: 0,
    shunpoCount: 0,
    maxBrawlBall: 1,
    damageTakenCount: 0,
    repairBillYen: 0,

    // Live 200% Train Dispatch, Timetable & Platform Anomaly state
    trainLoadCount: 0, // 0..4 (each Door KO = +25%, dispatches at 4 = 200%!)
    trainSwapTimer: 0, // 1.15s depart + fresh train arrival cycle
    dispatchedTrains: 0,
    clutchDispatchCount: 0,
    delayCount: 0,
    trainDwellMax: T.TRAIN_DWELL_SEC,
    trainDwellTimer: T.TRAIN_DWELL_SEC,
    bellWarnTriggered: false,
    expressState: 'none', // 'none' | 'warn' | 'passing'
    expressTimer: 0,
    expressCooldown: T.EXPRESS_ANOMALY_INTERVAL_SEC,
    anomalyId: null, // active STATION_ANOMALIES id or null
    nextAnomalyId: null, // pre-rolled anomaly previewed in Draft!
    faultyBayIndex: -1, // 0 | 1 | 2 when anomalyId === 'faulty_doors'
    lightningTimer: 2.8,
    lightningStrikes: [], // real telegraphed platform lightning bolts in rain_slick!
    blackoutTimer: 0, // active 2.2s blackout spotlight window in blackout_surge!
    blackoutCooldown: 3.6,
    beerDeliveryTimer: 4.5,
    colorRushTimer: 0, // 6.5s~9.0s Promare Neon Color Clash over B&W Manga page!
    tutorial: null, // Interactive zero-fail onboarding drill state
  };

  return state;
}

function clearArenaEntities(state, keepPlayerPos = false) {
  const prevHp = state.player.hp;
  const prevUlt = state.player.ultCharge;
  const prevX = state.player.x;
  const prevY = state.player.y;
  const maxHp = hasHardPact(state, 'thin_uniform')
    ? hasHardPact(state, 'double_dmg')
      ? 5
      : 4
    : T.PLAYER_HP;

  state.player = createPlayer(maxHp);
  if (keepPlayerPos) {
    state.player.hp = Math.min(maxHp, prevHp);
    state.player.ultCharge = prevUlt;
    state.player.x = prevX;
    state.player.y = prevY;
  }

  state.enemies = [];
  state.crates = [];
  state.vendingMachines = [];
  state.glassGates = [];
  state.extinguishers = [];
  state.pickups = [];
  state.blackEggs = [];
  state.floorZones = [];
  state.projectiles = [];
  state.bossHazardLeftX = T.WALL_PAD;
  state.bossHazardTargetX = T.WALL_PAD;
  state.bossPhase2BannerTimer = 0;
  state.bossPhase2BannerText = '';
  state.hazardLanes = [];
  state.lightningStrikes = [];
  state.blackoutTimer = 0;
  state.escalators = [];
  state.trackSwitch = null;
  state.hakoneGate = null;
  state.hakoneTerrain = {
    hasFootbath: false,
    hasSwitchback: false,
    switchbackDir: -1,
    switchbackTimer: 10.0,
    hasGeysers: false,
    geysers: [],
    hasBoilingRim: false,
    boilingRimTimer: 4.5,
    boilingSteamActive: 0,
    fogClearedTimer: 0,
    onsenWave: null,
  };
  state.leftExpress = {
    enabled: false,
    state: 'none',
    timer: 0,
    cooldown: 2.5,
    loadCount: 0,
  };
  state.ultSweep = null;
  state.ultGainLockTimer = 0;
  state.pendingExplosions = [];
  state.pendingBlasts = [];
  state.pendingDrops = [];
  state.pairCooldowns.clear();
  state.activeHitbox = null;
  state.grabPreviewId = null;
  state.grabPreviewKind = null;
}

export function startRun(state, mode = 'mainline') {
  const keepGod = state.godMode;
  state.nextId = 2;
  state.time = 0;
  state.mode = mode;
  state.victory = false;
  state.gameOver = false;
  state.godMode = keepGod;
  state.finalBillApplied = false;
  state.route = 'tokyo';

  state.stageType = 'platform';
  state.trainCarEvent = 'pinball_brake';
  state.trainCarHistory = [];
  state.trainCarTimer = 0;
  state.trainCarKills = 0;
  state.trainCarBrakeState = 'none';
  state.trainCarBrakeTimer = 0;
  state.trainCarBrakeDir = 1;
  state.trainCarBrakesTriggered = 0;
  state.trainCarLightTimer = 0;
  state.trainCarWindowCracks = [];
  state.trainCarDodgerCaught = false;
  state.trainCarPoles = [];
  state.stationIndex = 0;
  state.waveIndex = 0;
  state.stationClearTimer = 0;
  state.stationIntroTimer = 0;
  state.blitzTimer = T.BLITZ_DURATION_SEC;
  state.blitzSpawnTimer = 0.6;
  state.blitzPropTimer = 5.5;
  state.blitzMidDraftDone = false;
  state.blitzBossSpawned = false;
  state.bossRushDraftsLeft = 0;
  state.doorSide = 1;
  state.pendingComicId = null;
  state.pendingComicNext = null;
  state.runTimeSec = 0;

  state.perks = new Set();
  state.perkOrder = [];
  state.draftChoices = [];
  state.draftContext = null;
  state.draftRerollsLeft = T.DRAFT_REROLLS_PER_RUN;
  state.parryHealUsedThisStation = 0;
  state.restockKillCounter = 0;
  state.foamRocketKillCounter = 0;
  state.billTalismanCooldown = 0;

  state.comboCount = 0;
  state.maxCombo = 0;
  state.comboDecayTimer = 0;
  state.koCount = 0;
  state.doorKoCount = 0;
  state.floorKoCount = 0;
  state.doorHealProgress = 0;
  state.parryCount = 0;
  state.shunpoCount = 0;
  state.maxBrawlBall = 1;
  state.damageTakenCount = 0;
  state.repairBillYen = 0;
  state.trainLoadCount = 0;
  state.trainSwapTimer = 0;
  state.dispatchedTrains = 0;
  state.clutchDispatchCount = 0;
  state.delayCount = 0;
  state.trainDwellMax = T.TRAIN_DWELL_SEC;
  state.trainDwellTimer = T.TRAIN_DWELL_SEC;
  state.bellWarnTriggered = false;
  state.expressState = 'none';
  state.expressTimer = 0;
  state.expressCooldown = T.EXPRESS_ANOMALY_INTERVAL_SEC;
  state.anomalyId = null;
  state.nextAnomalyId = null;
  state.faultyBayIndex = -1;
  state.lightningTimer = 2.8;
  state.lightningStrikes = [];
  state.blackoutTimer = 0;
  state.blackoutCooldown = 3.6;
  state.beerDeliveryTimer = 4.5;
  state.colorRushTimer = 0;
  state.tutorial = null;
  state.dojo = null;
  state.timingFeedback = null;
  state.runStats = createEmptyRunStats();

  clearArenaEntities(state, false);

  if (mode === 'sandbox') {
    state.screen = 'playing';
    populateSandbox(state);
  } else if (mode === 'dojo') {
    state.screen = 'playing';
    state.trainDwellMax = 999;
    state.trainDwellTimer = 999;
    state.dojo = {
      presetIndex: 0,
      respawnTimer: 0,
      parryStreak: 0,
      bestParryStreak: 0,
    };
    setupDojoPreset(state, 0);
  } else if (mode === 'tutorial') {
    state.screen = 'playing';
    state.tutorial = {
      step: 0,
      lightComboDone: false,
      dashDone: false,
      heavyDone: false,
      doorKoDone: false,
      parryDone: false,
      shunpoDone: false,
      finalDoors: 0,
      stepBannerTimer: 0,
      respawnTimer: 0,
      completed: false,
    };
    setupTutorialStep(state, 0);
  } else if (mode === 'blitz') {
    populateBlitzStart(state);
    openDraft(state, 'blitz_start');
  } else if (mode === 'boss_rush') {
    // v1.4 BOSS RUSH: 3 consecutive opening perk drafts -> escalating 6-Boss Tournament!
    state.bossRushDraftsLeft = 3;
    state.draftRerollsLeft = T.DRAFT_REROLLS_PER_RUN + 1;
    openDraft(state, 'boss_rush_open');
  } else {
    state.screen = 'playing';
    loadStation(state, 0);
  }
}

export function setupTutorialStep(state, step) {
  clearArenaEntities(state, false);
  state.player.x = 240;
  state.player.y = 355;
  state.player.hp = state.player.maxHp;

  if (step === 0) {
    // Drill 1: 3-Hit Light Combo + Dash Cancel
    const a = spawnEnemy(state, 'phone_walker', 500, 310);
    const b = spawnEnemy(state, 'phone_walker', 560, 415);
    a.hp = 6;
    a.maxHp = 6;
    b.hp = 6;
    b.maxHp = 6;
  } else if (step === 1) {
    // Drill 2: Charged Heavy Armor-Break + Train Door KO
    spawnEnemy(state, 'luggage_blocker', 505, 345);
    spawnEnemy(state, 'phone_walker', 650, 360);
  } else if (step === 2) {
    // Drill 3: Parry + Just-Frame 绝闪瞬步 Follow-up
    const r = spawnEnemy(state, 'door_rusher', 630, 355);
    r.hp = 8;
    r.maxHp = 8;
    r.attackCooldown = 0.55;
  } else {
    // Drill 4: Free Mastery — Grab-Throw / Brawl-Ball / Beer Crate Door KO x2
    spawnEnemy(state, 'phone_walker', 515, 325);
    spawnEnemy(state, 'phone_walker', 585, 370);
    spawnEnemy(state, 'door_rusher', 640, 270);
    spawnCrate(state, 465, 435);
  }
}

export function setupDojoPreset(state, presetIdx = 0) {
  const idx = ((presetIdx % DOJO_PRESETS.length) + DOJO_PRESETS.length) % DOJO_PRESETS.length;
  if (!state.dojo) {
    state.dojo = { presetIndex: idx, respawnTimer: 0, parryStreak: 0, bestParryStreak: 0 };
  }
  state.dojo.presetIndex = idx;
  state.dojo.respawnTimer = 0;
  clearArenaEntities(state, false);
  state.doorSide = 1;
  state.trainDwellMax = 999;
  state.trainDwellTimer = 999;
  state.player.x = 240;
  state.player.y = 355;
  state.player.vx = 0;
  state.player.vy = 0;
  state.player.aimX = 1;
  state.player.aimY = 0;
  state.player.hp = state.player.maxHp;
  state.player.ultCharge = 100;

  if (idx === 0) {
    // 1: Parry + 绝闪瞬步 drill
    const r = spawnEnemy(state, 'door_rusher', 610, 355);
    r.hp = 12;
    r.maxHp = 12;
    r.attackCooldown = 0.7;
  } else if (idx === 1) {
    // 2: Red vs Blue Yukata Curler drill
    const y1 = spawnEnemy(state, 'yukata_curler', 610, 325);
    y1.hp = 10;
    y1.maxHp = 10;
    y1.attackCooldown = 0.75;
    const y2 = spawnEnemy(state, 'yukata_curler', 660, 415);
    y2.hp = 10;
    y2.maxHp = 10;
    y2.curlerBlue = true;
    y2.attackCooldown = 1.4;
  } else if (idx === 2) {
    // 3: Black Egg Deflect drill
    const m1 = spawnEnemy(state, 'onsen_monkey', 625, 300);
    m1.hp = 8;
    m1.maxHp = 8;
    m1.attackCooldown = 0.55;
    const m2 = spawnEnemy(state, 'onsen_monkey', 655, 420);
    m2.hp = 8;
    m2.maxHp = 8;
    m2.attackCooldown = 1.25;
  } else if (idx === 3) {
    // 4: Grab-Throw, Crate Boss-Interrupt & Brawl-Ball drill
    const p1 = spawnEnemy(state, 'phone_walker', 440, 355);
    p1.stunTimer = 2.6;
    p1.aiState = 'stun';
    p1.aiTimer = 2.6;
    spawnEnemy(state, 'phone_walker', 605, 325);
    spawnEnemy(state, 'luggage_blocker', 635, 405);
    spawnEnemy(state, 'onsen_monkey', 540, 250);
    spawnCrate(state, 390, 435);
    spawnCrate(state, 460, 255);
  } else {
    // 5: Boss Armor Break & Door Execute drill
    const b = spawnEnemy(state, 'boss_drunk_chief', 630, 355);
    b.attackCooldown = 0.9;
    spawnCrate(state, 420, 270);
    spawnCrate(state, 420, 445);
  }
}

export function resetState(state) {
  startRun(state, state.mode || 'mainline');
}

function pickRandomAnomalyId(excludeId = null, route = 'tokyo') {
  const src = route === 'hakone' ? HAKONE_ANOMALIES : STATION_ANOMALIES;
  const pool = src.filter((a) => a.id !== excludeId);
  const chosen = pool[Math.floor(Math.random() * pool.length)] || src[0];
  return chosen.id;
}

export function applyAnomalyToStation(state, anomalyId, spawnBonusProps = true) {
  const hard = isHardMode(state);
  state.anomalyId = anomalyId || null;
  let dwell =
    state.anomalyId === 'overtime_rush' ? T.TRAIN_DWELL_OVERTIME_SEC : T.TRAIN_DWELL_SEC;
  if (hasHardPact(state, 'tight_schedule')) {
    dwell = Math.max(8, dwell - 3.0);
  }
  if (hasPerk(state, 'last_train_gambler')) {
    dwell = Math.max(6.5, dwell - T.GAMBLER_DWELL_CUT_SEC);
  }
  state.trainDwellMax = dwell;
  state.trainDwellTimer = state.trainDwellMax;
  state.bellWarnTriggered = false;
  state.expressState = 'none';
  state.expressTimer = 0;
  state.expressCooldown =
    (state.anomalyId === 'express_wind' ? 3.0 : T.EXPRESS_ANOMALY_INTERVAL_SEC) * (hard ? 0.8 : 1.0);
  state.faultyBayIndex =
    state.anomalyId === 'faulty_doors' ? Math.floor(Math.random() * 3) : -1;
  state.lightningTimer = 2.8 * (hard ? 0.78 : 1.0);
  state.lightningStrikes = [];
  state.blackoutTimer = 0;
  state.blackoutCooldown = 3.4 * (hard ? 0.82 : 1.0);
  state.beerDeliveryTimer = 4.5;

  if (spawnBonusProps && state.anomalyId === 'beer_delivery') {
    spawnCrate(state, 390, 220);
    spawnCrate(state, 560, 460);
    spawnCrate(state, 680, 240);
  }
}

export function cycleSandboxAnomaly(state) {
  const ids = [null, ...STATION_ANOMALIES.map((a) => a.id), ...HAKONE_ANOMALIES.map((a) => a.id)];
  const curIdx = ids.indexOf(state.anomalyId);
  const nextId = ids[(curIdx + 1) % ids.length];
  applyAnomalyToStation(state, nextId, nextId === 'beer_delivery');
  return nextId;
}

export function startTrainCarStage(state, returnMode = 'draft', forcedEventId = null) {
  const prevHp = state.player.hp;
  const prevUlt = state.player.ultCharge;

  // Roll a fresh non-repeating Train Car Theme Event (Hakone uses Hakone events first!)
  let chosenEv = forcedEventId;
  if (!chosenEv) {
    if (returnMode === 'sandbox') {
      const ids = TRAIN_CAR_EVENTS.map((ev) => ev.id);
      const curIdx = ids.indexOf(state.trainCarEvent);
      chosenEv = ids[(curIdx + 1) % ids.length];
    } else {
      const validPool =
        state.route === 'hakone'
          ? TRAIN_CAR_EVENTS.filter((ev) => ev.branch === 'hakone')
          : TRAIN_CAR_EVENTS.filter((ev) => !ev.branch);
      const used = state.trainCarHistory || [];
      const unused = validPool.filter((ev) => !used.includes(ev.id));
      const pool = unused.length > 0 ? unused : validPool;
      chosenEv = pool[Math.floor(Math.random() * pool.length)].id;
    }
  }
  state.trainCarEvent = chosenEv;
  if (!state.trainCarHistory) state.trainCarHistory = [];
  if (!state.trainCarHistory.includes(chosenEv)) state.trainCarHistory.push(chosenEv);

  state.stageType = 'train_car';
  state.trainCarTimer = T.TRAIN_CAR_DURATION_SEC;
  state.trainCarKills = 0;
  state.trainCarBrakeState = 'none';
  state.trainCarBrakeTimer = 0;
  state.trainCarBrakeDir = 1;
  state.trainCarBrakesTriggered = 0;
  state.trainCarLightTimer = 0.85;
  state.trainCarWindowCracks = [];
  state.trainCarDodgerCaught = false;
  state.trainCarReturnMode = returnMode;
  state.trainCarPoles =
    chosenEv === 'pinball_brake'
      ? [
          { x: 300, y: 270, r: T.TRAIN_CAR_POLE_RADIUS + 4, pinball: true, hitFlash: 0 },
          { x: 495, y: 342, r: T.TRAIN_CAR_POLE_RADIUS + 4, pinball: true, hitFlash: 0 },
          { x: 690, y: 414, r: T.TRAIN_CAR_POLE_RADIUS + 4, pinball: true, hitFlash: 0 },
        ]
      : [
          { x: 324, y: 342, r: T.TRAIN_CAR_POLE_RADIUS, pinball: false, hitFlash: 0 },
          { x: 636, y: 342, r: T.TRAIN_CAR_POLE_RADIUS, pinball: false, hitFlash: 0 },
        ];
  state.trainSwapTimer = 0;
  state.expressState = 'none';
  state.expressTimer = 0;
  state.bellWarnTriggered = false;
  state.stationClearTimer = 0;

  clearArenaEntities(state, false);
  state.player.hp = prevHp;
  state.player.ultCharge = prevUlt;
  state.player.x = 170;
  state.player.y = 342;
  state.player.aimX = 1;
  state.player.aimY = 0;

  if (chosenEv === 'fare_dodger') {
    // EVENT A: Golden Fare-Dodger Chase! Catch & dunk him out right gangway for a BONUS FREE PERK DRAFT!
    spawnEnemy(state, 'golden_dodger', 555, 342);
    spawnEnemy(state, 'phone_walker', 405, 260);
    spawnEnemy(state, 'phone_walker', 430, 420);
    spawnEnemy(state, 'door_rusher', 715, 285);
    spawnCrate(state, 465, 342);
    spawnCrate(state, 650, 420);
  } else if (chosenEv === 'drunk_party') {
    // EVENT B: Izakaya Bonenkai Party Car! 6 Beer Crates + 2 Fire Extinguishers + Linked Drunks chain-boom frenzy!
    spawnCrate(state, 360, 240);
    spawnCrate(state, 460, 342);
    spawnCrate(state, 560, 240);
    spawnCrate(state, 380, 444);
    spawnCrate(state, 540, 444);
    spawnCrate(state, 690, 342);
    spawnExtinguisher(state, 285, 260);
    spawnExtinguisher(state, 285, 424);
    spawnEnemy(state, 'linked_drunks', 480, 275);
    spawnEnemy(state, 'linked_drunks', 625, 405);
    spawnEnemy(state, 'phone_walker', 580, 315);
    spawnEnemy(state, 'door_rusher', 745, 350);
  } else if (chosenEv === 'tunnel_blackout') {
    // EVENT C: Dark Tunnel Blackout Ambush! Passing tunnel lamps + Flash Streamers & Shoulder Checkers!
    spawnCrate(state, 480, 250);
    spawnCrate(state, 560, 434);
    spawnEnemy(state, 'flash_streamer', 655, 250);
    spawnEnemy(state, 'flash_streamer', 685, 430);
    spawnEnemy(state, 'shoulder_checker', 465, 342);
    spawnEnemy(state, 'shoulder_checker', 565, 285);
    spawnEnemy(state, 'door_rusher', 740, 342);
  } else if (chosenEv === 'hakone_slope') {
    // EVENT E (Hakone): Steep Mountain Switchback Tumbler! Yukata Curlers + barrels rolling back and forth!
    spawnCrate(state, 395, 250);
    spawnCrate(state, 585, 435);
    spawnExtinguisher(state, 495, 342);
    spawnEnemy(state, 'yukata_curler', 470, 260);
    spawnEnemy(state, 'yukata_curler', 640, 410);
    spawnEnemy(state, 'selfie_tourist', 555, 340);
    spawnEnemy(state, 'tripod_railfan', 720, 342);
  } else if (chosenEv === 'monkey_heist') {
    // EVENT F (Hakone): Escalating Thieving Monkey Wave! Staggered throwers + tough Alpha Monkey + close-pressure escort!
    spawnCrate(state, 430, 342);
    spawnCrate(state, 635, 342);
    const m1 = spawnEnemy(state, 'onsen_monkey', 395, 240);
    m1.attackCooldown = 0.25;
    const m2 = spawnEnemy(state, 'onsen_monkey', 575, 245);
    m2.attackCooldown = 0.78;
    const m3 = spawnEnemy(state, 'onsen_monkey', 435, 442);
    m3.attackCooldown = 1.28;
    const m4 = spawnEnemy(state, 'onsen_monkey', 705, 432);
    m4.attackCooldown = 1.75;
    // Tough Alpha Leader Monkey (4 HP, larger, survives a single egg splash!)
    const alpha = spawnEnemy(state, 'onsen_monkey', 740, 338);
    alpha.monkeyAlpha = true;
    alpha.hp = 4;
    alpha.maxHp = 4;
    alpha.r = 20;
    alpha.attackCooldown = 0.55;
    // Close-quarters rusher so player can't just stand still mashing right-click!
    const escort = spawnEnemy(state, 'yukata_curler', 540, 342);
    escort.attackCooldown = 0.65;
  } else {
    // EVENT D: Bidirectional Pinball Brake! High-elasticity grab poles + fast commuters!
    spawnCrate(state, 420, 240);
    spawnCrate(state, 590, 440);
    spawnEnemy(state, 'backpack_spinner', 540, 275);
    spawnEnemy(state, 'door_rusher', 690, 250);
    spawnEnemy(state, 'door_rusher', 715, 430);
    spawnEnemy(state, 'phone_walker', 420, 395);
    spawnEnemy(state, 'shoulder_checker', 610, 342);
  }
  state.screen = 'playing';
}

export function loadStation(state, stationIdx) {
  const prevHp = state.player.hp;
  const prevUlt = state.player.ultCharge;

  state.stageType = 'platform';
  state.trainCarTimer = 0;
  state.trainCarBrakeState = 'none';
  state.trainCarPoles = [];
  state.stationIndex = stationIdx;
  state.waveIndex = 0;
  state.stationClearTimer = 0;
  state.stationIntroTimer = 1.85;
  state.parryHealUsedThisStation = 0;
  state.trainLoadCount = 0;
  state.trainSwapTimer = 0;
  state.colorRushTimer = 0;

  clearArenaEntities(state, false);
  const st = getActiveStation(state, stationIdx);
  state.doorSide = st.doorSide || 1;
  state.player.x = state.doorSide === -1 ? 610 : 285;
  state.player.y = 355;
  state.player.aimX = state.doorSide;
  state.player.hp = Math.min(state.player.maxHp, prevHp);
  state.player.ultCharge = prevUlt;

  // Pre-finale breather heal entering Final Station (+2 HP) or between Boss Rush rounds (+1 HP)
  const totalStations = getRouteStationCount(state);
  if (
    ((state.mode === 'mainline' && stationIdx === totalStations - 1) ||
      (state.mode === 'boss_rush' && stationIdx > 0)) &&
    !hasHardPact(state, 'no_heal')
  ) {
    const healAmt = state.mode === 'boss_rush' ? 1 : 2;
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + healAmt);
  }

  for (let i = 0; i < st.props.length; i++) {
    const pr = st.props[i];
    if (pr.kind === 'crate') spawnCrate(state, pr.x, pr.y);
    else if (pr.kind === 'vending') spawnVendingMachine(state, pr.x, pr.y, false);
    else if (pr.kind === 'hot_drink') spawnVendingMachine(state, pr.x, pr.y, true);
    else if (pr.kind === 'glass') spawnGlassGate(state, pr.x, pr.y);
    else if (pr.kind === 'extinguisher') spawnExtinguisher(state, pr.x, pr.y);
  }
  // v1.4 Interactive Hot-Drink First-Aid Kiosk on Mid/Late stations (ST-03, ST-05, ST-05B, ST-04W)
  if (
    state.mode === 'mainline' &&
    (st.code === 'ST-03' || st.code === 'ST-05' || st.code === 'ST-05B' || st.code === 'ST-04W')
  ) {
    spawnVendingMachine(state, st.code === 'ST-04W' ? 680 : 250, 495, true);
  }

  // v1.4 ST-01 Hakone Westbound Unlock Gate (appears after clearing mainline or Boss Rush >= 1 time!)
  if (
    state.mode === 'mainline' &&
    stationIdx === 0 &&
    state.records &&
    ((state.records.clears || 0) >= 1 || (state.records.bossRushClears || 0) >= 1)
  ) {
    state.hakoneGate = {
      id: state.nextId++,
      x: T.WALL_PAD + 20,
      y: 350,
      hw: 18,
      hh: 126,
      hp: 3,
      maxHp: 3,
      broken: false,
      boarded: false,
      hitFlashTimer: 0,
    };
  }

  // v1.4 Hakone Double-Edged Station Terrains (Footbath, Switchback, Geysers, Boiling Rim!)
  if (st.hasFootbath) {
    state.hakoneTerrain.hasFootbath = true;
  }
  if (st.hasSwitchback) {
    state.hakoneTerrain.hasSwitchback = true;
    state.hakoneTerrain.switchbackDir = -1; // Start with Blue downhill left burst!
    state.hakoneTerrain.switchbackTimer = 10.0;
  }
  if (st.hasGeysers) {
    state.hakoneTerrain.hasGeysers = true;
    state.hakoneTerrain.geysers = [
      { id: 1, x: 310, y: 235, r: 46, phase: 'idle', timer: 1.8 },
      { id: 2, x: 525, y: 350, r: 48, phase: 'idle', timer: 3.1 },
      { id: 3, x: 715, y: 245, r: 46, phase: 'idle', timer: 4.4 },
      { id: 4, x: 375, y: 475, r: 46, phase: 'idle', timer: 2.5 },
    ];
  }
  if (st.hasBoilingRim) {
    state.hakoneTerrain.hasBoilingRim = true;
    state.hakoneTerrain.boilingRimTimer = 4.2;
    state.hakoneTerrain.boilingSteamActive = 0;
  }
  // v1.3 Station Terrain Features (Escalators, Left Island Express, Yokohama Track Switch!)
  if (st.hasEscalators) {
    state.escalators = [
      { x: 185, y: 184, w: 560, h: 72, dir: 1, speed: T.ESCALATOR_PUSH_SPEED },
      { x: 185, y: 452, w: 560, h: 72, dir: -1, speed: T.ESCALATOR_PULL_SPEED },
    ];
  }
  if (st.hasLeftExpress) {
    state.leftExpress = {
      enabled: true,
      state: 'none',
      timer: 0,
      cooldown: 2.0,
      loadCount: 0,
    };
  }
  if (st.hasTrackSwitch) {
    state.trackSwitch = {
      id: state.nextId++,
      x: T.SWITCH_BOX_X,
      y: T.SWITCH_BOX_Y,
      r: T.SWITCH_BOX_RADIUS,
      hp: T.SWITCH_BOX_HP,
      maxHp: T.SWITCH_BOX_HP,
      broken: state.route === 'shinjuku',
      hitFlashTimer: 0,
      hinted: false,
    };
  }
  // Badge Charm: ♨ 桧木温泉浴牌 grants 1 free Steam Shield at the start of every station!
  if (state.equippedBadge === 'onsen_wood_tag') {
    state.player.shieldCharges = Math.max(state.player.shieldCharges || 0, 1);
  }
  // Badge Charm: 🥂 歌舞伎町黑卡 drops 1 extra Beer Crate at the start of every station!
  if (state.equippedBadge === 'neon_vip_pass') {
    spawnCrate(state, state.doorSide === -1 ? 520 : 450, 275);
  }
  if (state.runStats) {
    state.runStats.stationStartTime = state.runTimeSec || 0;
  }
  // Perk: 随手拎筐 guarantees +1 fresh beer crate right at station start so early Demo never starves!
  if (hasPerk(state, 'restock_drop')) {
    spawnCrate(state, 420, 345);
  }
  // Perk: 高压灭火器 guarantees +1 fresh fire extinguisher right at station start!
  if (hasPerk(state, 'foam_rocketeer')) {
    spawnExtinguisher(state, 395, 425);
  }

  // Normal Station 1 & Boss Rush start clean; Hakone uses Hakone exclusive anomalies!
  const chosenAnomaly =
    state.mode === 'boss_rush' || (stationIdx === 0 && !isHardMode(state))
      ? null
      : state.nextAnomalyId || pickRandomAnomalyId(state.anomalyId, state.route);
  state.nextAnomalyId = null;
  applyAnomalyToStation(state, chosenAnomaly, true);

  queueWaveDrops(state, st.waves[0]);
  state.screen = 'playing';
}

export function queueWaveDrops(state, enemyKinds, skipHardEscalation = false) {
  let finalKinds = enemyKinds;
  if (!skipHardEscalation && isHardMode(state) && state.mode === 'mainline' && state.stageType === 'platform') {
    const list = enemyKinds.slice();
    const hasBoss = list.some(
      (k) =>
        k === 'boss_luggage_tower' ||
        k === 'boss_drunk_chief' ||
        k === 'boss_umbrella_ronin' ||
        k === 'boss_champagne_king' ||
        k === 'boss_ekiden_captain' ||
        k === 'boss_onsen_okami'
    );
    // Base A: Elite mix escalation (earlier ranged can_tosser & megaphone_caller, +1 threat without HP bloat!)
    if (state.stationIndex === 0) {
      list.push(state.waveIndex === 0 ? 'can_tosser' : 'door_rusher');
    } else if (!hasBoss) {
      if (!list.includes('megaphone_caller') && list.length >= 4) {
        list.push('megaphone_caller');
      } else {
        list.push(state.waveIndex === 0 ? 'can_tosser' : 'door_rusher');
      }
    } else {
      list.push('can_tosser');
    }
    // Pact B-04 (chaos_dispatch): Guaranteed extra Megaphone Caller on Wave 0 of every station!
    if (hasHardPact(state, 'chaos_dispatch') && state.waveIndex === 0) {
      list.push('megaphone_caller');
    }
    finalKinds = list;
  }

  const bounds = getPlayableBounds(36, state);
  const count = finalKinds.length;
  for (let i = 0; i < count; i++) {
    const kind = finalKinds[i];
    const laneY =
      bounds.minY + 38 + ((bounds.maxY - bounds.minY - 76) * (i + 0.5)) / Math.max(1, count);
    const isBossKind =
      kind === 'boss_luggage_tower' ||
      kind === 'boss_drunk_chief' ||
      kind === 'boss_umbrella_ronin' ||
      kind === 'boss_champagne_king' ||
      kind === 'boss_ekiden_captain' ||
      kind === 'boss_onsen_okami';
    const leftDoorPlatform = state.stageType !== 'train_car' && state.doorSide === -1;
    const rx = leftDoorPlatform
      ? isBossKind
        ? 275
        : 230 + ((i * 89 + state.nextId * 37) % 320)
      : isBossKind
      ? 665
      : kind === 'door_rusher'
      ? 640 + ((i * 53) % 130)
      : 430 + ((i * 89 + state.nextId * 37) % 280);
    const ry = isBossKind
      ? T.TOP_HUD_H + (T.WORLD_H - T.WALL_PAD - T.TOP_HUD_H) * 0.5
      : clamp(laneY + (((state.nextId + i * 29) % 50) - 25), bounds.minY + 26, bounds.maxY - 26);

    state.pendingDrops.push({
      id: state.nextId++,
      category: 'enemy',
      kind,
      x: leftDoorPlatform
        ? clamp(rx, bounds.minX + 36, Math.min(bounds.maxX - 90, 620))
        : clamp(rx, Math.max(bounds.minX + 120, 320), bounds.maxX - 36),
      y: ry,
      timer: T.SPAWN_TELEGRAPH_SEC + i * 0.08,
      duration: T.SPAWN_TELEGRAPH_SEC + i * 0.08,
      shockwaveOnLand: false,
    });
  }
}

export function queuePropDrop(state, kind, rawX = null, rawY = null, shockwaveOnLand = false) {
  const bounds = getPlayableBounds(44, state);
  const x =
    rawX !== null
      ? clamp(rawX, bounds.minX + 20, bounds.maxX - 40)
      : clamp(320 + ((state.nextId * 97 + Math.floor(state.time * 100)) % 410), bounds.minX + 20, bounds.maxX - 40);
  const y =
    rawY !== null
      ? clamp(rawY, bounds.minY + 24, bounds.maxY - 24)
      : clamp(bounds.minY + 34 + ((state.nextId * 61 + Math.floor(state.time * 73)) % Math.floor(bounds.maxY - bounds.minY - 68)), bounds.minY + 24, bounds.maxY - 24);

  state.pendingDrops.push({
    id: state.nextId++,
    category: 'prop',
    kind,
    x,
    y,
    timer: 0.45,
    duration: 0.45,
    shockwaveOnLand,
  });
}

function shuffleArr(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function getUnlockedFusionPerks(state) {
  const ownedArches = new Set();
  for (let i = 0; i < state.perkOrder.length; i++) {
    const pk = PERK_BY_ID[state.perkOrder[i]];
    if (pk && (pk.archetype === 'bulldoze' || pk.archetype === 'parry' || pk.archetype === 'demo')) {
      ownedArches.add(pk.archetype);
    }
  }
  return PERKS.filter(
    (pk) =>
      pk.archetype === 'fusion' &&
      !state.perks.has(pk.id) &&
      pk.reqArches &&
      pk.reqArches.every((a) => ownedArches.has(a))
  );
}

function buildDraftChoices(state, excludeIds = null) {
  const excl = excludeIds || new Set();
  const unlockedFusions = getUnlockedFusionPerks(state);
  const eligible = PERKS.filter((pk) => {
    if (state.perks.has(pk.id)) return false;
    if (pk.hakoneBonus && state.route !== 'hakone' && state.mode !== 'boss_rush') {
      return false;
    }
    if (pk.archetype === 'fusion') {
      return unlockedFusions.some((f) => f.id === pk.id);
    }
    return true;
  });

  if (eligible.length === 0) return [];

  // Prefer cards not in excludeIds (used on Reroll so player always sees fresh cards!)
  const freshEligible = eligible.filter((pk) => !excl.has(pk.id));
  const poolSource = freshEligible.length >= 3 ? freshEligible : eligible;

  const byArch = { bulldoze: [], parry: [], demo: [], tech: [], fusion: [] };
  for (let i = 0; i < poolSource.length; i++) {
    if (byArch[poolSource[i].archetype]) {
      byArch[poolSource[i].archetype].push(poolSource[i]);
    }
  }

  const picks = [];
  const takeFrom = (arch) => {
    const list = shuffleArr(byArch[arch]).filter((pk) => !picks.some((p) => p.id === pk.id));
    if (list.length > 0) {
      picks.push(list[0]);
      return true;
    }
    return false;
  };

  // 1. If a Purple-Gold Dual-Archetype Fusion perk is unlocked, showcase 1 slot (guaranteed on ST-03+ or 65%!)
  if (byArch.fusion.length > 0 && (state.stationIndex >= 2 || Math.random() < 0.65)) {
    takeFrom('fusion');
  }

  // 2. Wildcard Station Tech perks appear frequently (~55% chance per draft) to break rigid 3-way builds!
  if (picks.length < 3 && byArch.tech.length > 0 && Math.random() < 0.55) {
    takeFrom('tech');
  }

  // 3. Fill remaining slots from shuffled core archetypes (varied mixes instead of rigid fixed 1-1-1!)
  const coreOrder = shuffleArr(['bulldoze', 'parry', 'demo']);
  for (let i = 0; i < coreOrder.length && picks.length < 3; i++) {
    takeFrom(coreOrder[i]);
  }

  // 4. Fallback if still < 3
  if (picks.length < 3) {
    const rest = shuffleArr(eligible.filter((pk) => !picks.some((p) => p.id === pk.id)));
    while (picks.length < 3 && rest.length > 0) {
      picks.push(rest.shift());
    }
  }

  return picks;
}

export function openDraft(state, context) {
  // Pre-roll upcoming station/blitz anomaly so player can COUNTER-DRAFT their perk strategically!
  if (
    context === 'station_next' ||
    context === 'bonus_draft' ||
    context === 'bonus_blitz_mid' ||
    context === 'blitz_start' ||
    context === 'blitz_mid'
  ) {
    if (!state.nextAnomalyId) {
      state.nextAnomalyId = pickRandomAnomalyId(state.anomalyId, state.route);
    }
  }

  const picks = buildDraftChoices(state);
  if (picks.length === 0) {
    finishDraftFallback(state, context);
    return;
  }

  state.draftChoices = picks;
  state.draftContext = context;
  state.screen = 'draft';
}

export function rerollDraft(state) {
  if (state.screen !== 'draft' || (state.draftRerollsLeft || 0) <= 0) return false;
  const prevIds = new Set(state.draftChoices.map((pk) => pk.id));
  const nextPicks = buildDraftChoices(state, prevIds);
  if (nextPicks.length === 0) return false;
  state.draftRerollsLeft -= 1;
  state.draftChoices = nextPicks;
  return true;
}

function finishDraftFallback(state, context) {
  if (context === 'bonus_draft') {
    openDraft(state, 'station_next');
  } else if (context === 'bonus_blitz_mid') {
    openDraft(state, 'blitz_mid');
  } else if (context === 'station_next') {
    loadStation(state, state.stationIndex + 1);
  } else {
    state.screen = 'playing';
  }
}

export function applyPerkChoice(state, choiceIdx) {
  const perk = state.draftChoices[choiceIdx];
  if (!perk) return false;

  state.perks.add(perk.id);
  state.perkOrder.push(perk.id);
  const ctx = state.draftContext;
  state.draftChoices = [];
  state.draftContext = null;

  if (ctx === 'boss_rush_open') {
    state.bossRushDraftsLeft = Math.max(0, (state.bossRushDraftsLeft || 1) - 1);
    if (state.bossRushDraftsLeft > 0) {
      openDraft(state, 'boss_rush_open');
    } else {
      loadStation(state, 0);
    }
  } else if (ctx === 'bonus_draft') {
    // Free Bonus Perk earned from catching the Golden Fare-Dodger -> proceed straight into normal Station Draft!
    openDraft(state, 'station_next');
  } else if (ctx === 'bonus_blitz_mid') {
    openDraft(state, 'blitz_mid');
  } else if (ctx === 'station_next') {
    const nextIdx = state.stationIndex + 1;
    // Branch transition comic interludes right before entering ST-02W (Hakone) or ST-05B (Shinjuku)!
    if (state.mode === 'mainline' && state.route === 'hakone' && nextIdx === 1 && !state.comicSeen.has('hakone_intro')) {
      state.pendingComicId = 'hakone_intro';
      state.pendingComicNext = { type: 'load_station', index: nextIdx };
      state.screen = 'comic';
    } else if (state.mode === 'mainline' && state.route === 'shinjuku' && nextIdx === 4 && !state.comicSeen.has('shinjuku_intro')) {
      state.pendingComicId = 'shinjuku_intro';
      state.pendingComicNext = { type: 'load_station', index: nextIdx };
      state.screen = 'comic';
    } else {
      loadStation(state, nextIdx);
    }
  } else if (ctx === 'blitz_start') {
    const anom = state.nextAnomalyId;
    state.nextAnomalyId = null;
    applyAnomalyToStation(state, anom, true);
    state.screen = 'playing';
    queueWaveDrops(state, ['phone_walker', 'door_rusher', 'backpack_spinner', 'luggage_blocker']);
  } else {
    // blitz_mid returning from the 12s Braking Train Car onto fresh platform!
    state.stageType = 'platform';
    state.trainCarPoles = [];
    clearArenaEntities(state, true);
    populateBlitzStart(state);
    if (state.nextAnomalyId) {
      const anom = state.nextAnomalyId;
      state.nextAnomalyId = null;
      applyAnomalyToStation(state, anom, true);
    }
    queueWaveDrops(state, ['phone_walker', 'door_rusher', 'backpack_spinner', 'luggage_blocker']);
    state.screen = 'playing';
  }
  return true;
}

function populateBlitzStart(state) {
  spawnCrate(state, 520, 250);
  spawnCrate(state, 650, 465);
  spawnVendingMachine(state, 365, 225);
  spawnGlassGate(state, 610, 345);
}

function populateSandbox(state) {
  spawnEnemy(state, 'phone_walker', 475, 250);
  spawnEnemy(state, 'door_rusher', 715, 345);
  spawnEnemy(state, 'backpack_spinner', 575, 480);
  spawnEnemy(state, 'luggage_blocker', 425, 420);

  spawnCrate(state, 565, 295);
  spawnCrate(state, 665, 465);
  spawnVendingMachine(state, 355, 215, false);
  spawnVendingMachine(state, 265, 495, true);
  spawnGlassGate(state, 625, 345);
}

function findNonOverlappingPos(state, rawX, rawY, radius, rightPad = 14) {
  const bounds = getPlayableBounds(radius + 6, state);
  const maxX = bounds.maxX - rightPad;
  let x = clamp(rawX, bounds.minX, maxX);
  let y = clamp(rawY, bounds.minY, bounds.maxY);

  const blockers = [
    state.player,
    ...state.enemies,
    ...state.crates,
    ...state.vendingMachines,
    ...state.glassGates.map((g) => ({ x: g.x, y: g.y, r: Math.max(g.hw, g.hh) * 0.7, alive: g.alive })),
  ];
  const isClear = (cx, cy) => {
    for (let i = 0; i < blockers.length; i++) {
      const b = blockers[i];
      if (b.alive === false) continue;
      const minD = radius + b.r + 4;
      const dx = cx - b.x;
      const dy = cy - b.y;
      if (dx * dx + dy * dy < minD * minD) return false;
    }
    return true;
  };

  if (isClear(x, y)) return { x, y };

  const stepDist = radius * 2 + 6;
  for (let ring = 1; ring <= 3; ring++) {
    const samples = ring * 8;
    for (let i = 0; i < samples; i++) {
      const angle = (i / samples) * Math.PI * 2;
      const cx = clamp(x + Math.cos(angle) * stepDist * ring, bounds.minX, maxX);
      const cy = clamp(y + Math.sin(angle) * stepDist * ring, bounds.minY, bounds.maxY);
      if (isClear(cx, cy)) return { x: cx, y: cy };
    }
  }
  return { x, y };
}

export function spawnEnemy(state, kind, rawX, rawY) {
  const def = ENEMY_DEFS[kind] || ENEMY_DEFS.phone_walker;
  const { x, y } = findNonOverlappingPos(state, rawX, rawY, def.r, 16);

  const enragedStart = Boolean(def.isBoss && hasHardPact(state, 'boss_enraged'));
  const isBossRushBoss = Boolean(def.isBoss && state.mode === 'boss_rush');
  const bossRushHpMult = isBossRushBoss ? 1.32 + (state.stationIndex || 0) * 0.14 : 1.0;
  const scaledHp = Math.round(def.hp * bossRushHpMult);
  const bossArmorBonus =
    (def.isBoss && hasHardPact(state, 'heavy_armor')
      ? def.kind === 'boss_champagne_king'
        ? 3
        : 2
      : 0) + (isBossRushBoss && (def.armor || 0) > 0 ? 2 : 0);
  const baseArmor =
    (enragedStart && def.kind === 'boss_luggage_tower'
      ? T.BOSS_P2_ARMOR
      : enragedStart && def.kind === 'boss_champagne_king'
      ? T.CHAMPAGNE_BOSS_ARMOR_P2
      : def.armor || 0) + bossArmorBonus;
  if (enragedStart && def.kind === 'boss_luggage_tower') {
    state.bossHazardTargetX = T.WALL_PAD + T.BOSS_P2_HAZARD_WIDTH;
  }

  const enemy = {
    id: state.nextId++,
    kind: def.kind,
    isBoss: Boolean(def.isBoss),
    isMidBoss: Boolean(def.isMidBoss),
    isUmbrellaBoss: Boolean(def.isUmbrellaBoss),
    isChampagneBoss: Boolean(def.isChampagneBoss),
    isEkidenBoss: Boolean(def.isEkidenBoss),
    isOkamiBoss: Boolean(def.isOkamiBoss),
    hasShield: Boolean(def.hasShield),
    isPacer: def.kind === 'ekiden_pacer',
    curlerBlue: false,
    curlerBounces: 0,
    stickBroken: false,
    ralliedTimer: 0,
    steamSlowTimer: 0,
    charredTimer: 0,
    umbrellaGuardActive: false,
    x,
    y,
    vx: 0,
    vy: 0,
    z: 0,
    vz: 0,
    r: def.r,
    hp: scaledHp,
    maxHp: scaledHp,
    armor: baseArmor,
    maxArmor: baseArmor,
    bossPhase: enragedStart ? 2 : 1,
    bossAttackKind: 'charge', // tower: 'charge'|'slam'|'barrage'|'cart_lanes'|'spiral'; chief: 'zigzag'|'briefcase'|'beer_stomp'
    bossChargeChainLeft: 0,
    bossSpiralShotTimer: 0,
    bossAttackCounter: 0,
    bossStaggerTimer: 0,
    bossHyperTimer: 0,
    bossSecondWaveTimer: 0,
    bossSecondWaveAng: 0,
    bossSummonTimer: 6.0,
    bossDoorClampCooldown: 0,
    alive: true,

    facingX: -1,
    facingY: 0,

    // AI state: 'chase' | 'windup' | 'attack' | 'recovery' | 'stun'
    aiState: 'chase',
    aiTimer: 0,
    attackCooldown: 0.45 + (state.nextId % 3) * 0.2,
    attackDirX: -1,
    attackDirY: 0,
    attackHitPlayer: false,

    // Knockback / bowling / Brawl-Ball stacking / overkill-flight / execution flags
    launched: false,
    thrown: false,
    parried: false,
    parryBlastArmed: false,
    fullMomentumBowling: false,
    brawlMergeEligible: false,
    ballCount: 1,
    ballMembers: [], // absorbed commuters { kind, hp, maxHp }
    grabbed: false,
    dying: false,
    dyingTimer: 0,
    shieldBroken: false,
    spinAngle: 0,
    glassCutCooldown: 0,
    canBoosted: false,
    stunTimer: 0,
    rallyBuffTimer: 0, // megaphone_caller speed & attack frenzy buff!
    ojisanEnraged: false, // grumpy_ojisan enraged counter state!
    ojisanCounterCooldown: 0,
    zigzagPhase: (state.nextId * 1.7) % (Math.PI * 2),
    wallSplatCooldown: 0,
    hitFlashTimer: 0,
    squashX: 1,
    squashY: 1,
  };

  state.enemies.push(enemy);
  if (state.codex && state.mode !== 'sandbox' && state.mode !== 'dojo' && state.mode !== 'tutorial') {
    state.codex.seen[enemy.kind] = (state.codex.seen[enemy.kind] || 0) + 1;
  }
  return enemy;
}

export function spawnCrate(state, rawX, rawY) {
  const r = T.CRATE_RADIUS;
  const { x, y } = findNonOverlappingPos(state, rawX, rawY, r, 14);

  const crate = {
    id: state.nextId++,
    x,
    y,
    vx: 0,
    vy: 0,
    z: 0,
    vz: 0,
    r,
    alive: true,
    triggered: false,
    grabbed: false,
    flying: false,
    byPlayer: true,
    flyTimer: 0,
    fuseTimer: 0,
  };

  state.crates.push(crate);
  return crate;
}

export function spawnVendingMachine(state, rawX, rawY, isHotDrink = false) {
  const r = T.VENDING_RADIUS;
  const { x, y } = findNonOverlappingPos(state, rawX, rawY, r, 18);

  const vm = {
    id: state.nextId++,
    x,
    y,
    z: 0,
    vz: 0,
    r,
    hp: isHotDrink ? 2 : T.VENDING_HP,
    maxHp: isHotDrink ? 2 : T.VENDING_HP,
    isHotDrink: Boolean(isHotDrink),
    alive: true,
    hitFlashTimer: 0,
    shakeTimer: 0,
  };

  state.vendingMachines.push(vm);
  return vm;
}

export function spawnGlassGate(state, rawX, rawY) {
  const hw = T.GLASS_HALF_W;
  const hh = T.GLASS_HALF_H;
  const { x, y } = findNonOverlappingPos(state, rawX, rawY, Math.max(hw, hh) * 0.72, 24);

  const gate = {
    id: state.nextId++,
    x,
    y,
    z: 0,
    vz: 0,
    hw,
    hh,
    alive: true,
  };

  state.glassGates.push(gate);
  return gate;
}

export function spawnExtinguisher(state, rawX, rawY) {
  const r = T.EXTINGUISHER_RADIUS;
  const { x, y } = findNonOverlappingPos(state, rawX, rawY, r, 14);
  const ext = {
    id: state.nextId++,
    x,
    y,
    vx: 0,
    vy: 0,
    z: 0,
    vz: 0,
    r,
    alive: true,
    rocketing: false,
    rocketTimer: 0,
    foamTick: 0,
    spinAngle: 0,
    hitIds: new Set(),
  };
  state.extinguishers.push(ext);
  return ext;
}

export function addFloorZone(state, zone) {
  state.floorZones.push(zone);
  if (state.floorZones.length > 60) {
    state.floorZones.shift();
  }
}
