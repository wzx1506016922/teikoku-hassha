import { T } from './tuning.js';
import { ENEMY_DEFS, PERKS, STATIONS, STATION_ANOMALIES, clamp } from './defs.js';

export function getArenaRect(state) {
  if (state && state.stageType === 'train_car') {
    return {
      minX: T.TRAIN_CAR_MIN_X,
      maxX: T.TRAIN_CAR_MAX_X,
      minY: T.TRAIN_CAR_MIN_Y,
      maxY: T.TRAIN_CAR_MAX_Y,
      doorX: T.TRAIN_CAR_MAX_X,
    };
  }
  return {
    minX: T.WALL_PAD,
    maxX: T.DOOR_ZONE_X,
    minY: T.TOP_HUD_H,
    maxY: T.WORLD_H - T.WALL_PAD,
    doorX: T.DOOR_ZONE_X,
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
    demoOverdriveTimer: 0, // visual glow flag while demoOverdriveCharges > 0
    demoOverdriveCharges: 0, // shard_charge: fizz-enchanted glove blasts (max 3)
    shardBurstCooldown: 0, // 1.0s ICD preventing multi-prop chain shard storms
    iframeTimer: 0,
    hurtFlashTimer: 0,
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

    // Mainline 5-station, 12s Braking Train Car & 60s Blitz progression
    stageType: 'platform', // 'platform' | 'train_car'
    trainCarTimer: 0,
    trainCarKills: 0,
    trainCarBrakeState: 'none', // 'none' | 'warn' | 'braking'
    trainCarBrakeTimer: 0,
    trainCarBrakesTriggered: 0,
    trainCarReturnMode: 'draft', // 'draft' | 'sandbox'
    trainCarPoles: [],
    stationIndex: 0, // 0..4
    waveIndex: 0,
    stationClearTimer: 0,
    stationIntroTimer: 0,
    blitzTimer: T.BLITZ_DURATION_SEC,
    blitzSpawnTimer: 0,
    blitzPropTimer: 0,
    blitzMidDraftDone: false,
    runTimeSec: 0,

    // Roguelite perks & draft state
    perks: new Set(),
    perkOrder: [],
    draftChoices: [],
    draftContext: null, // 'station_next' | 'blitz_start' | 'blitz_mid'
    parryHealUsedThisStation: 0,
    restockKillCounter: 0,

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
  state.floorZones = [];
  state.projectiles = [];
  state.bossHazardLeftX = T.WALL_PAD;
  state.bossHazardTargetX = T.WALL_PAD;
  state.bossPhase2BannerTimer = 0;
  state.bossPhase2BannerText = '';
  state.hazardLanes = [];
  state.lightningStrikes = [];
  state.blackoutTimer = 0;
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

  state.stageType = 'platform';
  state.trainCarTimer = 0;
  state.trainCarKills = 0;
  state.trainCarBrakeState = 'none';
  state.trainCarBrakeTimer = 0;
  state.trainCarBrakesTriggered = 0;
  state.trainCarPoles = [];
  state.stationIndex = 0;
  state.waveIndex = 0;
  state.stationClearTimer = 0;
  state.stationIntroTimer = 0;
  state.blitzTimer = T.BLITZ_DURATION_SEC;
  state.blitzSpawnTimer = 0.6;
  state.blitzPropTimer = 5.5;
  state.blitzMidDraftDone = false;
  state.runTimeSec = 0;

  state.perks = new Set();
  state.perkOrder = [];
  state.draftChoices = [];
  state.draftContext = null;
  state.parryHealUsedThisStation = 0;
  state.restockKillCounter = 0;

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

  clearArenaEntities(state, false);

  if (mode === 'sandbox') {
    state.screen = 'playing';
    populateSandbox(state);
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

export function resetState(state) {
  startRun(state, state.mode || 'mainline');
}

function pickRandomAnomalyId(excludeId = null) {
  const pool = STATION_ANOMALIES.filter((a) => a.id !== excludeId);
  const chosen = pool[Math.floor(Math.random() * pool.length)] || STATION_ANOMALIES[0];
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
  const ids = [null, ...STATION_ANOMALIES.map((a) => a.id)];
  const curIdx = ids.indexOf(state.anomalyId);
  const nextId = ids[(curIdx + 1) % ids.length];
  applyAnomalyToStation(state, nextId, nextId === 'beer_delivery');
  return nextId;
}

export function startTrainCarStage(state, returnMode = 'draft') {
  const prevHp = state.player.hp;
  const prevUlt = state.player.ultCharge;

  state.stageType = 'train_car';
  state.trainCarTimer = T.TRAIN_CAR_DURATION_SEC;
  state.trainCarKills = 0;
  state.trainCarBrakeState = 'none';
  state.trainCarBrakeTimer = 0;
  state.trainCarBrakesTriggered = 0;
  state.trainCarReturnMode = returnMode;
  state.trainCarPoles = [
    { x: 324, y: 342, r: T.TRAIN_CAR_POLE_RADIUS },
    { x: 636, y: 342, r: T.TRAIN_CAR_POLE_RADIUS },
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

  // Crammed commuter aisle ambush + beer crates to smash during emergency braking!
  spawnCrate(state, 468, 250);
  spawnCrate(state, 520, 434);
  spawnEnemy(state, 'phone_walker', 420, 290);
  spawnEnemy(state, 'phone_walker', 450, 395);
  spawnEnemy(state, 'door_rusher', 690, 260);
  spawnEnemy(state, 'door_rusher', 720, 415);
  spawnEnemy(state, 'backpack_spinner', 575, 342);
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
  state.player.hp = Math.min(state.player.maxHp, prevHp);
  state.player.ultCharge = prevUlt;

  // Pre-finale breather heal entering Station 6 (disabled under B-05 no_heal!)
  if (stationIdx === STATIONS.length - 1 && !hasHardPact(state, 'no_heal')) {
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + 2);
  }

  const st = STATIONS[stationIdx];
  for (let i = 0; i < st.props.length; i++) {
    const pr = st.props[i];
    if (pr.kind === 'crate') spawnCrate(state, pr.x, pr.y);
    else if (pr.kind === 'vending') spawnVendingMachine(state, pr.x, pr.y);
    else if (pr.kind === 'glass') spawnGlassGate(state, pr.x, pr.y);
    else if (pr.kind === 'extinguisher') spawnExtinguisher(state, pr.x, pr.y);
  }
  // Perk: 随手拎筐 guarantees +1 fresh beer crate right at station start so early Demo never starves!
  if (hasPerk(state, 'restock_drop')) {
    spawnCrate(state, 420, 345);
  }

  // Normal Station 1 starts clean; Hard Mode (Base A) activates platform anomalies from Station 1!
  const chosenAnomaly =
    stationIdx === 0 && !isHardMode(state)
      ? null
      : state.nextAnomalyId || pickRandomAnomalyId(state.anomalyId);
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
      (k) => k === 'boss_luggage_tower' || k === 'boss_drunk_chief' || k === 'boss_umbrella_ronin'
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
      kind === 'boss_luggage_tower' || kind === 'boss_drunk_chief' || kind === 'boss_umbrella_ronin';
    const rx = isBossKind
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
      x: clamp(rx, Math.max(bounds.minX + 120, 320), bounds.maxX - 36),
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

export function openDraft(state, context) {
  // Pre-roll upcoming station/blitz anomaly so player can COUNTER-DRAFT their perk strategically!
  if (context === 'station_next' || context === 'blitz_start' || context === 'blitz_mid') {
    state.nextAnomalyId = pickRandomAnomalyId(state.anomalyId);
  }

  const unowned = PERKS.filter((pk) => !state.perks.has(pk.id));
  if (unowned.length === 0) {
    // Fallback if all 12 owned: continue directly
    finishDraftFallback(state, context);
    return;
  }

  // Prefer offering 1 from each archetype when available so player always sees 3 playstyles
  const byArch = { bulldoze: [], parry: [], demo: [] };
  for (let i = 0; i < unowned.length; i++) {
    byArch[unowned[i].archetype].push(unowned[i]);
  }
  const shuffle = (arr) => {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  };

  const picks = [];
  const arches = shuffle(['bulldoze', 'parry', 'demo']);
  for (let i = 0; i < arches.length && picks.length < 3; i++) {
    const pool = shuffle(byArch[arches[i]]);
    if (pool.length > 0) picks.push(pool[0]);
  }
  if (picks.length < 3) {
    const rest = shuffle(unowned.filter((pk) => !picks.some((p) => p.id === pk.id)));
    while (picks.length < 3 && rest.length > 0) {
      picks.push(rest.shift());
    }
  }

  state.draftChoices = picks;
  state.draftContext = context;
  state.screen = 'draft';
}

function finishDraftFallback(state, context) {
  if (context === 'station_next') {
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

  if (ctx === 'station_next') {
    loadStation(state, state.stationIndex + 1);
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
  spawnVendingMachine(state, 355, 215);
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
  const bossArmorBonus = def.isBoss && hasHardPact(state, 'heavy_armor') ? 2 : 0;
  const baseArmor =
    (enragedStart && def.kind === 'boss_luggage_tower' ? T.BOSS_P2_ARMOR : def.armor || 0) +
    bossArmorBonus;
  if (enragedStart && def.kind === 'boss_luggage_tower') {
    state.bossHazardTargetX = T.WALL_PAD + T.BOSS_P2_HAZARD_WIDTH;
  }

  const enemy = {
    id: state.nextId++,
    kind: def.kind,
    isBoss: Boolean(def.isBoss),
    isMidBoss: Boolean(def.isMidBoss),
    isUmbrellaBoss: Boolean(def.isUmbrellaBoss),
    umbrellaGuardActive: false,
    x,
    y,
    vx: 0,
    vy: 0,
    z: 0,
    vz: 0,
    r: def.r,
    hp: def.hp,
    maxHp: def.hp,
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
    wallSplatCooldown: 0,
    hitFlashTimer: 0,
    squashX: 1,
    squashY: 1,
  };

  state.enemies.push(enemy);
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

export function spawnVendingMachine(state, rawX, rawY) {
  const r = T.VENDING_RADIUS;
  const { x, y } = findNonOverlappingPos(state, rawX, rawY, r, 18);

  const vm = {
    id: state.nextId++,
    x,
    y,
    z: 0,
    vz: 0,
    r,
    hp: T.VENDING_HP,
    maxHp: T.VENDING_HP,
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
