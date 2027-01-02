// Pure game logic simulation (ZERO DOM / ZERO timers)
import { T } from './tuning.js';
import {
  ENEMY_DEFS,
  STATIONS,
  clamp,
  normalize,
  distSq,
  getDifficultyMeta,
  getActiveStation,
  getRouteStationCount,
} from './defs.js';
import {
  isInHakoneFootbath,
  slapOrParryBlackEggs,
  spawnBlackEgg,
  updateBlackEggs,
  updateEkidenBossAI,
  updateHakoneEnemyAI,
  updateHakoneTerrain,
  updateOkamiBossAI,
} from './hakone_sim.js';
import {
  addFloorZone,
  getArenaRect,
  hasHardPact,
  hasPerk,
  isHardMode,
  openDraft,
  queuePropDrop,
  queueWaveDrops,
  setupDojoPreset,
  setupTutorialStep,
  spawnCrate,
  spawnEnemy,
  spawnExtinguisher,
  spawnGlassGate,
  spawnVendingMachine,
  startRun,
  startTrainCarStage,
} from './state.js';

function recordRunKoTelemetry(state, enemy, isDoorKo) {
  const count = enemy.ballCount || 1;
  const ballKinds = [enemy.kind, ...(enemy.ballMembers || []).map((m) => m.kind)];
  if (state.codex && state.mode !== 'sandbox' && state.mode !== 'dojo' && state.mode !== 'tutorial') {
    for (let i = 0; i < ballKinds.length; i++) {
      const k = ballKinds[i];
      state.codex.ko[k] = (state.codex.ko[k] || 0) + 1;
    }
    if (isDoorKo) {
      state.codex.totalDoorKOs = (state.codex.totalDoorKOs || 0) + count;
    }
  }
  if (state.runStats) {
    if (enemy.thrown) {
      state.runStats.koByGrab += count;
    } else if (enemy.parried) {
      state.runStats.koByParry += count;
    } else if (enemy.killedByProp) {
      state.runStats.koByProp += count;
    } else if (enemy.launched || count >= 2) {
      state.runStats.koByHeavy += count;
    } else {
      state.runStats.koByLight += count;
    }
  }
}

function recordNearestHurtCodex(state, srcX, srcY) {
  if (!state.codex || state.mode === 'sandbox' || state.mode === 'dojo' || state.mode === 'tutorial') return;
  let best = null;
  let bestD2 = 240 * 240;
  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (!e.alive) continue;
    const d2 = distSq(e.x, e.y, srcX, srcY);
    if (d2 < bestD2) {
      bestD2 = d2;
      best = e;
    }
  }
  if (best) {
    state.codex.hurtBy[best.kind] = (state.codex.hurtBy[best.kind] || 0) + 1;
  }
}

function recordParryAttemptTiming(state) {
  if (state.runStats) state.runStats.parryAttempts += 1;
  const showBar = state.mode === 'dojo' || Boolean(state.settings && state.settings.showTimingBar);
  if (!showBar) return;
  const p = state.player;
  let bestDeltaMs = null;
  let bestAbs = Infinity;
  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (!e.alive || e.grabbed || e.dying) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d > 260 + e.r) continue;
    if (e.aiState === 'windup') {
      const earlyMs = -Math.round(Math.max(10, (e.aiTimer || 0.05) * 1000));
      if (Math.abs(earlyMs) < bestAbs) {
        bestAbs = Math.abs(earlyMs);
        bestDeltaMs = earlyMs;
      }
    } else if (e.aiState === 'attack') {
      const lateMs = e.attackHitPlayer
        ? Math.round(Math.max(45, (0.34 - (e.aiTimer || 0)) * 650))
        : Math.round(Math.max(15, (0.28 - (e.aiTimer || 0)) * 600));
      if (Math.abs(lateMs) < bestAbs) {
        bestAbs = Math.abs(lateMs);
        bestDeltaMs = lateMs;
      }
    }
  }
  if (bestDeltaMs !== null) {
    const clamped = clamp(bestDeltaMs, -240, 240);
    state.timingFeedback = {
      status: clamped < 0 ? 'early' : 'late',
      deltaMs: clamped,
      label:
        clamped < 0
          ? `偏早 ${Math.abs(clamped)}ms · 等红光闪起再按!`
          : `偏晚 +${clamped}ms · 已吃招/慢半拍，需提前弹反!`,
      timer: 1.55,
      maxTimer: 1.55,
    };
  }
}

function finalizeRunBill(state) {
  if (state.finalBillApplied) return;
  state.finalBillApplied = true;
  if (isHardMode(state)) {
    const dm = getDifficultyMeta(state.hardMode, state.hardPacts);
    state.repairBillYen = Math.round(state.repairBillYen * dm.billMult);
  }
}

function pairKey(aId, bId) {
  return aId < bId ? `${aId}_${bId}` : `${bId}_${aId}`;
}

function addCombo(state, amount = 1) {
  state.comboCount += amount;
  if (state.comboCount > state.maxCombo) {
    state.maxCombo = state.comboCount;
  }
  state.comboDecayTimer = T.COMBO_TIMER_SEC;
}

function addUltCharge(state, amount) {
  if (state.ultGainLockTimer > 0) return;
  const p = state.player;
  p.ultCharge = clamp(p.ultCharge + amount, 0, T.ULT_MAX_CHARGE);
}

function healPlayer(state, amount, events) {
  if (hasHardPact(state, 'no_heal')) return false;
  const p = state.player;
  if (p.hp >= p.maxHp) return false;
  p.hp = Math.min(p.maxHp, p.hp + amount);
  events.push({ type: 'player_heal', x: p.x, y: p.y, amount });
  return true;
}

function triggerZeroDelayBonus(state, events) {
  const p = state.player;
  p.dashCooldown = 0;
  if (state.parryHealUsedThisStation >= 2) return;
  if (hasHardPact(state, 'no_heal')) {
    state.parryHealUsedThisStation += 1;
    p.iframeTimer = Math.max(p.iframeTimer, 1.2);
    addUltCharge(state, 22);
    events.push({ type: 'zero_delay_overdrive', x: p.x, y: p.y });
  } else if (healPlayer(state, 1, events)) {
    state.parryHealUsedThisStation += 1;
  }
}

function noteEnemyDefeatedForPerks(state) {
  if (hasPerk(state, 'restock_drop')) {
    state.restockKillCounter += 1;
    if (state.restockKillCounter >= T.RESTOCK_KILL_EVERY) {
      state.restockKillCounter = 0;
      const pendingCrates = state.pendingDrops.filter(
        (d) => d.category === 'prop' && d.kind === 'crate'
      ).length;
      if (state.crates.length + pendingCrates < T.CRATE_MAX_RESTOCK) {
        queuePropDrop(state, 'crate', null, null, true);
      }
    }
  }
  if (hasPerk(state, 'foam_rocketeer')) {
    state.foamRocketKillCounter = (state.foamRocketKillCounter || 0) + 1;
    if (state.foamRocketKillCounter >= 4) {
      state.foamRocketKillCounter = 0;
      const pendingExt = state.pendingDrops.filter(
        (d) => d.category === 'prop' && d.kind === 'extinguisher'
      ).length;
      if (state.extinguishers.length + pendingExt < 3) {
        queuePropDrop(state, 'extinguisher', null, null, true);
      }
    }
  }
}

function spawnBillTalismans(state, originX, originY, dirX, dirY, events) {
  if (!hasPerk(state, 'bill_bounty') || (state.billTalismanCooldown || 0) > 0) return;
  state.billTalismanCooldown = 0.55;
  const count = clamp(Math.floor(state.repairBillYen / T.BILL_TALISMAN_STEP_YEN), 1, 4);
  const baseAng = Math.atan2(dirY, dirX);
  for (let i = 0; i < count; i++) {
    const spread = (i - (count - 1) * 0.5) * 0.28;
    const a = baseAng + spread;
    state.projectiles.push({
      id: state.nextId++,
      kind: 'bill_talisman',
      hostile: false,
      homing: true,
      x: originX + Math.cos(a) * 18,
      y: originY + Math.sin(a) * 18,
      vx: Math.cos(a) * T.BILL_TALISMAN_SPEED,
      vy: Math.sin(a) * T.BILL_TALISMAN_SPEED,
      r: 10,
      damage: 2,
      armorDmg: 1,
      kb: 440,
      life: 1.25,
      hitIds: new Set(),
    });
  }
  events.push({ type: 'bill_talisman_cast', x: originX, y: originY, count });
}

function triggerParryCrossPerks(state, x, y, dirX, dirY, events) {
  const p = state.player;
  if (hasPerk(state, 'fusion_phantom_ram')) {
    p.dashBoostTimer = Math.max(p.dashBoostTimer, 0.65);
    const waveX = p.x + dirX * 72;
    const waveY = p.y + dirY * 72;
    emitShockwave(state, waveX, waveY, 108, 2, 620, 0.95, -1, events, 2);
    events.push({ type: 'palm_wave', x: p.x + dirX * 20, y: p.y + dirY * 20, dirX, dirY, heavy: true });
  }
  if (hasPerk(state, 'fusion_shatter_counter')) {
    state.repairBillYen += 150000;
    triggerNearbyDebrisChain(state, x, y, events);
    spawnRadialShards(state, x, y, 4);
    emitShockwave(state, x, y, 130, 1, 440, 0.85, -1, events, 2);
    events.push({ type: 'shard_burst', x, y });
  }
}

function onPropDestroyedPerks(state, x, y, events) {
  if (hasPerk(state, 'sulfur_egg_pop')) {
    let tx = state.player.aimX || 1;
    let ty = state.player.aimY || 0;
    let bestD2 = Infinity;
    for (let i = 0; i < state.enemies.length; i++) {
      const en = state.enemies[i];
      if (!en.alive || en.grabbed) continue;
      const d2 = distSq(x, y, en.x, en.y);
      if (d2 < bestD2) {
        bestD2 = d2;
        const n = normalize(en.x - x, en.y - y, tx, ty);
        tx = n.x;
        ty = n.y;
      }
    }
    spawnBlackEgg(state, x, y, tx * 640, ty * 640, true);
  }
  if (!hasPerk(state, 'shard_charge')) return;
  const p = state.player;
  addUltCharge(state, T.SHARD_CHARGE_ULT_GAIN);
  p.demoOverdriveCharges = Math.min(
    T.DEMO_OVERDRIVE_MAX_CHARGES,
    (p.demoOverdriveCharges || 0) + T.DEMO_OVERDRIVE_GAIN_CHARGES
  );
  p.demoOverdriveTimer = p.demoOverdriveCharges > 0 ? 1.0 : 0;
  // 1.0s ICD keeps single prop breaks punchy while preventing multi-prop chain shard storms!
  if ((p.shardBurstCooldown || 0) <= 0) {
    p.shardBurstCooldown = T.SHARD_BURST_ICD_SEC;
    spawnRadialShards(state, x, y, 4);
    events.push({ type: 'shard_burst', x, y });
  }
}

function triggerNearbyDebrisChain(state, x, y, events) {
  if (!hasPerk(state, 'debris_chain')) return;
  let fired = 0;
  for (let i = 0; i < state.floorZones.length; i++) {
    const z = state.floorZones[i];
    if ((z.chainCd || 0) > 0) continue;
    const maxD = T.DEBRIS_CHAIN_RADIUS + z.r * 0.5;
    if (distSq(x, y, z.x, z.y) <= maxD * maxD) {
      z.chainCd = T.DEBRIS_CHAIN_COOLDOWN_SEC;
      state.repairBillYen += 12000;
      // Debris blast clears mobs & chips Boss armor (no reverse crate ignition ping-pong!)
      emitShockwave(state, z.x, z.y, z.r + 34, 1, 460, 0.65, -1, events, 1);
      events.push({ type: 'mini_fizz', x: z.x, y: z.y, radius: z.r + 34 });
      fired += 1;
      if (fired >= 2) break;
    }
  }
}

function tryScoopDebrisBarrage(state, x, y, dirX, dirY, events) {
  if (!hasPerk(state, 'can_barrage')) return;
  let foundZone = null;
  for (let i = 0; i < state.floorZones.length; i++) {
    const z = state.floorZones[i];
    const sumR = z.r + 58;
    if (distSq(x, y, z.x, z.y) <= sumR * sumR) {
      foundZone = z;
      break;
    }
  }
  if (!foundZone) return;

  const baseAng = Math.atan2(dirY, dirX);
  const spread = [-0.22, 0, 0.22];
  const projKind = foundZone.kind === 'glass' ? 'shard' : 'can';
  for (let i = 0; i < spread.length; i++) {
    const a = baseAng + spread[i];
    state.projectiles.push({
      id: state.nextId++,
      kind: projKind,
      x: x + Math.cos(a) * 16,
      y: y + Math.sin(a) * 16,
      vx: Math.cos(a) * 650,
      vy: Math.sin(a) * 650,
      r: projKind === 'can' ? 9 : 7,
      damage: 1,
      kb: projKind === 'can' ? 380 : 280,
      life: 0.65,
      hitIds: new Set(),
    });
  }
  events.push({ type: 'debris_scoop', x, y, dirX, dirY });
}

function launchCrateProjectile(state, crate, dirX, dirY, speed, events) {
  if (!crate || !crate.alive) return;
  const dir = normalize(dirX, dirY, 1, 0);
  crate.grabbed = false;
  crate.flying = true;
  crate.triggered = true;
  crate.byPlayer = true;
  crate.vx = dir.x * speed;
  crate.vy = dir.y * speed;
  crate.z = 16;
  crate.vz = 95;
  crate.flyTimer = 0.56;
  events.push({ type: 'crate_launch', x: crate.x, y: crate.y, dirX: dir.x, dirY: dir.y });
}

function computeParryReflectDir(state, p, parriedEnemy) {
  const away = normalize(parriedEnemy.x - p.x, parriedEnemy.y - p.y, 1, 0);
  let base = Math.hypot(p.aimX, p.aimY) > 0.5 ? { x: p.aimX, y: p.aimY } : away;

  // Smart auto-aim assist inside forward +-36 deg cone onto nearest enemy or crate
  let bestDir = null;
  let bestScore = Infinity;

  for (let i = 0; i < state.enemies.length; i++) {
    const other = state.enemies[i];
    if (!other.alive || other.grabbed || other.id === parriedEnemy.id) continue;
    const toT = normalize(other.x - parriedEnemy.x, other.y - parriedEnemy.y, base.x, base.y);
    if (toT.len > 10 && toT.len <= 440 && toT.x * base.x + toT.y * base.y >= T.PARRY_ASSIST_COS) {
      const score = toT.len;
      if (score < bestScore) {
        bestScore = score;
        bestDir = { x: toT.x, y: toT.y };
      }
    }
  }

  for (let i = 0; i < state.crates.length; i++) {
    const c = state.crates[i];
    if (!c.alive || c.triggered || c.grabbed) continue;
    const toC = normalize(c.x - parriedEnemy.x, c.y - parriedEnemy.y, base.x, base.y);
    if (toC.len > 10 && toC.len <= 400 && toC.x * base.x + toC.y * base.y >= T.PARRY_ASSIST_COS) {
      const score = toC.len + 45; // slight priority to direct enemy bowling
      if (score < bestScore) {
        bestScore = score;
        bestDir = { x: toC.x, y: toC.y };
      }
    }
  }

  if (bestDir) return bestDir;

  // If aiming generally rightward, gently straighten toward the right-side commuter train doors
  if (base.x >= 0.25) {
    return normalize(base.x * 0.72 + 0.28, base.y * 0.72, 1, 0);
  }
  return base;
}

function spawnCanBarrage(state, x, y, dirX, dirY) {
  const baseAng = Math.atan2(dirY, dirX);
  const spread = [-0.36, -0.12, 0.12, 0.36];
  for (let i = 0; i < spread.length; i++) {
    const a = baseAng + spread[i];
    state.projectiles.push({
      id: state.nextId++,
      kind: 'can',
      x,
      y,
      vx: Math.cos(a) * 640,
      vy: Math.sin(a) * 640,
      r: 9,
      damage: 1,
      kb: 380,
      life: 0.72,
      hitIds: new Set(),
    });
  }
}

function spawnRadialShards(state, x, y, count = 6) {
  const offset = (state.nextId % 6) * 0.2;
  for (let i = 0; i < count; i++) {
    const a = offset + (i / count) * Math.PI * 2;
    state.projectiles.push({
      id: state.nextId++,
      kind: 'shard',
      x,
      y,
      vx: Math.cos(a) * 580,
      vy: Math.sin(a) * 580,
      r: 7,
      damage: 1,
      kb: 240,
      life: 0.42,
      hitIds: new Set(),
    });
  }
}

function checkBossPhase2(state, boss, events) {
  if (!boss.isBoss || !boss.alive || boss.bossPhase >= 2) return;
  if (boss.isEkidenBoss || boss.isOkamiBoss) return;
  const p2Threshold = isHardMode(state) || state.mode === 'boss_rush' ? 0.65 : 0.5;
  if (boss.hp > boss.maxHp * p2Threshold) return;

  boss.bossPhase = 2;
  boss.bossStaggerTimer = 0;
  boss.stunTimer = 0;
  boss.bossHyperTimer = 1.4;
  boss.launched = false;
  boss.aiState = 'chase';
  boss.attackCooldown = 0.25;
  state.bossPhase2BannerTimer = 2.1;

  if (boss.isUmbrellaBoss) {
    state.bossPhase2BannerText = '⚠ 暴雨升级 · 集中豪雨!! 二段折返闪斩 + 双波交错水刃 ⚠';
    events.push({ type: 'boss_phase2', x: boss.x, y: boss.y, kind: boss.kind });
    return;
  }

  if (boss.isMidBoss) {
    state.bossPhase2BannerText = '⚠ 酒疯暴走 · 终电应酬!! 4连醉拳冲锋 + 加班小弟增援 ⚠';
    addFloorZone(state, { kind: 'foam', x: clamp(boss.x - 70, 90, 760), y: clamp(boss.y - 50, 150, 560), r: T.FOAM_ZONE_RADIUS });
    addFloorZone(state, { kind: 'foam', x: clamp(boss.x + 50, 90, 760), y: clamp(boss.y + 55, 150, 560), r: T.FOAM_ZONE_RADIUS });
    queueWaveDrops(state, ['phone_walker', 'phone_walker'], true);
    events.push({ type: 'boss_phase2', x: boss.x, y: boss.y, kind: boss.kind });
    return;
  }

  if (boss.isChampagneBoss) {
    const p2Armor = T.CHAMPAGNE_BOSS_ARMOR_P2 + (hasHardPact(state, 'heavy_armor') ? 3 : 0);
    boss.maxArmor = p2Armor;
    boss.armor = p2Armor;
    state.bossPhase2BannerText = '⚠ 歌舞伎町 ALL CALL!! 4层特大黄金香槟塔重装登场 · 喷泉弹幕全开 ⚠';
    queueWaveDrops(state, ['flash_streamer', 'linked_drunks'], true);
    queuePropDrop(state, 'extinguisher', 460, 345, false);
    events.push({ type: 'boss_phase2', x: boss.x, y: boss.y, kind: boss.kind });
    return;
  }

  // Station 6 Finale Boss: Luggage Giant Phase 2
  const p2Armor = T.BOSS_P2_ARMOR + (hasHardPact(state, 'heavy_armor') ? 2 : 0);
  boss.maxArmor = p2Armor;
  boss.armor = p2Armor;
  state.bossHazardTargetX = T.WALL_PAD + T.BOSS_P2_HAZARD_WIDTH;
  state.bossPhase2BannerText = '⚠ 车门即将关闭!! 左侧站台收窄 · 3轨失控行李车来袭 ⚠';
  queuePropDrop(state, 'crate', 470, 240, false);
  queuePropDrop(state, 'crate', 560, 475, false);
  queuePropDrop(state, 'vending', 385, 350, false);
  events.push({ type: 'boss_phase2', x: boss.x, y: boss.y, kind: boss.kind });
}

function killBoss(state, boss, viaDoor, dirX, dirY, events, leftSide = false) {
  if (!boss.alive) return;
  boss.alive = false;
  state.koCount += 1;
  if (viaDoor) {
    state.doorKoCount += 1;
  } else {
    state.floorKoCount += 1;
  }
  state.repairBillYen += boss.isUmbrellaBoss
    ? T.UMBRELLA_BILL_YEN
    : boss.isMidBoss
    ? T.MIDBOSS_BILL_YEN
    : boss.isChampagneBoss
    ? T.CHAMPAGNE_BILL_YEN
    : T.BOSS_BILL_YEN;
  // Clear hostile boss projectiles & cart lanes on defeat
  state.projectiles = state.projectiles.filter((pr) => !pr.hostile);
  if (!boss.isMidBoss) {
    state.hazardLanes = [];
    state.bossHazardTargetX = T.WALL_PAD;
  }

  const arenaKill = getArenaRect(state);
  events.push({
    type: viaDoor ? 'door_ko' : 'boss_defeat',
    x: viaDoor ? (leftSide ? (state.doorSide === -1 ? arenaKill.doorX : T.WALL_PAD) : T.DOOR_ZONE_X) : boss.x,
    y: boss.y,
    dirX,
    dirY,
    leftSide: Boolean(viaDoor && leftSide),
    isBoss: true,
    isMidBoss: boss.isMidBoss,
    kind: boss.kind,
  });
}

function applyBossDamage(state, boss, hpDamage, armorDamage, dirX, dirY, kbSpeed, events) {
  if (!boss.alive) return;

  // Umbrella Ronin frontal vinyl-umbrella guard: light frontal pokes trigger an INSTANT Counter-Iaido slash!
  if (boss.isUmbrellaBoss && boss.umbrellaGuardActive) {
    const frontal = -dirX * boss.facingX + -dirY * boss.facingY >= 0.12;
    if (frontal && armorDamage < 2) {
      boss.umbrellaGuardActive = false;
      boss.bossAttackKind = 'iaido_lunge';
      boss.bossChargeChainLeft = boss.bossPhase === 2 ? 2 : 1;
      boss.aiState = 'windup';
      boss.aiTimer = 0.24;
      const toP = normalize(state.player.x - boss.x, state.player.y - boss.y, boss.facingX, boss.facingY);
      boss.attackDirX = toP.x;
      boss.attackDirY = toP.y;
      boss.facingX = toP.x;
      boss.facingY = toP.y;
      boss.bossHyperTimer = Math.max(boss.bossHyperTimer || 0, 0.45);
      boss.vx *= 0.2;
      boss.vy *= 0.2;
      boss.hitFlashTimer = 0.08;
      events.push({ type: 'umbrella_block', x: boss.x, y: boss.y, dirX, dirY });
      events.push({ type: 'enemy_windup', kind: boss.kind, x: boss.x, y: boss.y });
      return;
    }
    boss.umbrellaGuardActive = false;
    boss.stunTimer = Math.max(boss.stunTimer, 1.25);
    boss.aiState = 'stun';
    boss.aiTimer = boss.stunTimer;
    events.push({ type: 'umbrella_break', x: boss.x, y: boss.y, dirX, dirY });
  }

  if (boss.armor > 0) {
    if (armorDamage > 0) {
      const prevArmor = boss.armor;
      boss.armor = Math.max(0, boss.armor - armorDamage);
      boss.hitFlashTimer = 0.14;
      boss.squashX = 1.15;
      boss.squashY = 0.88;
      const push = Math.min(130, kbSpeed * 0.16);
      boss.vx += dirX * push;
      boss.vy += dirY * push;

      // Champagne Tower King: every 3 armor broken shatters a physical ¥500,000 golden champagne tier & spills foam!
      if (boss.isChampagneBoss && boss.armor < prevArmor) {
        const prevTier = Math.ceil(prevArmor / 3);
        const nextTier = Math.ceil(boss.armor / 3);
        if (nextTier < prevTier) {
          const lostTiers = prevTier - nextTier;
          const tierBill =
            boss.armor === 0 && boss.bossPhase === 2
              ? T.CHAMPAGNE_TOWER_P2_BILL
              : T.CHAMPAGNE_TOWER_TIER_BILL * lostTiers;
          state.repairBillYen += tierBill;
          addFloorZone(state, { kind: 'foam', x: boss.x, y: boss.y, r: T.FOAM_ZONE_RADIUS * 1.15 });
          events.push({
            type: 'champagne_tier_break',
            x: boss.x,
            y: boss.y,
            remaining: nextTier,
            bill: tierBill,
          });
        }
      }

      if (boss.armor === 0) {
        // ARMOR SHATTERED -> STAGGERED & PUSHABLE INTO RIGHT (OR LEFT EXPRESS) TRAIN DOORS!
        boss.bossStaggerTimer = T.BOSS_STAGGER_SEC;
        boss.stunTimer = T.BOSS_STAGGER_SEC;
        boss.aiState = 'stun';
        boss.aiTimer = T.BOSS_STAGGER_SEC;
        boss.hp -= Math.max(1, hpDamage);
        boss.vx = dirX * kbSpeed * 0.72;
        boss.vy = dirY * kbSpeed * 0.72;
        boss.vz = 150;
        boss.launched = true;
        // BOSS 3 SIGNATURE EASTER EGG: Breaking the Golden Week Giant's harness shakes loose a LIVE Beer Crate weapon!
        if (!boss.isMidBoss && !boss.isChampagneBoss && !boss.isOkamiBoss && state.crates.length < 4) {
          const dropX = clamp(boss.x - dirX * 72, T.WALL_PAD + 56, T.DOOR_ZONE_X - 72);
          const dropY = clamp(boss.y - dirY * 54, T.TOP_HUD_H + 86, T.WORLD_H - T.WALL_PAD - 56);
          const dropped = spawnCrate(state, dropX, dropY);
          dropped.z = 34;
          dropped.vz = 170;
          events.push({ type: 'giant_drop_crate', x: dropX, y: dropY });
        }
        events.push({ type: 'boss_armor_break', x: boss.x, y: boss.y, dirX, dirY });
        if (boss.hp <= 0) {
          killBoss(state, boss, false, dirX, dirY, events);
          return;
        }
        checkBossPhase2(state, boss, events);
      } else {
        events.push({ type: 'boss_armor_hit', x: boss.x, y: boss.y, dirX, dirY });
      }
    } else {
      boss.hitFlashTimer = 0.06;
      events.push({ type: 'shield_block', x: boss.x, y: boss.y, dirX, dirY });
    }
    return;
  }

  // Armor is broken (or unarmored agile Mid-Boss)
  const dmg = boss.isMidBoss ? Math.max(1, hpDamage) : Math.max(1, Math.ceil(hpDamage * 1.5));
  boss.hp -= dmg;

  // Boss Hyper-Armor during committed windup/attack/guard or post-door-clamp recovery:
  // Light pokes deal damage but CANNOT stunlock-juggle or cancel boss attacks!
  const inCommittedAction =
    boss.aiState === 'windup' ||
    boss.aiState === 'attack' ||
    boss.aiState === 'guard' ||
    (boss.bossHyperTimer || 0) > 0;
  const canBreakHyper = armorDamage >= 2 || kbSpeed >= 760;

  if (inCommittedAction && !canBreakHyper) {
    boss.vx += dirX * kbSpeed * 0.12;
    boss.vy += dirY * kbSpeed * 0.12;
    boss.hitFlashTimer = 0.09;
    boss.squashX = 1.1;
    boss.squashY = 0.92;
  } else {
    const kbMult = boss.isMidBoss ? 0.72 : 0.68;
    boss.vx = dirX * kbSpeed * kbMult;
    boss.vy = dirY * kbSpeed * kbMult;
    boss.vz = Math.max(boss.vz, 110);
    boss.launched = true;
    boss.hitFlashTimer = 0.14;
    boss.squashX = 1.24;
    boss.squashY = 0.78;
  }

  if (boss.hp <= 0) {
    killBoss(state, boss, false, dirX, dirY, events);
    return;
  }
  checkBossPhase2(state, boss, events);
}

function triggerBossDoorClamp(state, boss, events, leftSide = false) {
  if (!boss.alive || boss.bossDoorClampCooldown > 0) return;
  boss.bossDoorClampCooldown = 1.3;
  const clampDmg = boss.isMidBoss
    ? T.MIDBOSS_DOOR_CLAMP_DAMAGE
    : boss.isChampagneBoss
    ? T.CHAMPAGNE_DOOR_CLAMP_DAMAGE + (leftSide ? 2 : 0)
    : T.BOSS_DOOR_CLAMP_DAMAGE + (leftSide ? 2 : 0);
  boss.hp -= clampDmg;
  addCombo(state, 4);
  const ultGain = hasPerk(state, 'emergency_bell') ? 45 : 30;
  addUltCharge(state, ultGain);
  if (leftSide) {
    state.repairBillYen += T.LEFT_EXPRESS_BILL_YEN * 2;
  }

  if (boss.hp <= 0) {
    killBoss(state, boss, true, leftSide ? -1 : 1, 0, events, leftSide);
    return;
  }

  // Bounce boss back into platform with brief Hyper-Armor roar (prevents infinite door-pin cheese!)
  const clampArena = getArenaRect(state);
  boss.x = leftSide ? clampArena.minX + boss.r + 78 : clampArena.maxX - boss.r - 78;
  boss.vx = leftSide ? 420 : -420;
  boss.vy = 0;
  boss.vz = 155;
  boss.bossStaggerTimer = 0;
  boss.stunTimer = 0.22;
  boss.bossHyperTimer = 1.35;
  boss.aiState = 'chase';
  boss.attackCooldown = 0.25;
  if (!boss.isMidBoss) {
    boss.armor = boss.maxArmor;
  }
  boss.hitFlashTimer = 0.22;
  boss.squashX = 0.62;
  boss.squashY = 1.42;

  // Non-damaging defensive pushback if player is hugging the train door
  const p = state.player;
  const away = normalize(p.x - boss.x, p.y - boss.y, leftSide ? 1 : -1, 0);
  if (away.len < 130) {
    p.vx = away.x * 360;
    p.vy = away.y * 360;
  }

  events.push({
    type: 'boss_door_clamp',
    x: leftSide ? T.WALL_PAD : T.DOOR_ZONE_X,
    y: boss.y,
    damage: clampDmg,
    leftSide,
    kind: boss.kind,
    isMidBoss: boss.isMidBoss,
  });
  recordTrainBoarding(state, boss.y, events);
  checkBossPhase2(state, boss, events);
}

// SHINJUKU BRANCH FINALE BOSS 4: KABUKICHO CHAMPAGNE TOWER KING (歌舞伎町 · 香槟塔夜王!)
function spawnChampagneCorks(state, boss, count, speedMult = 1.0, angleOffset = 0) {
  const p = state.player;
  const baseAng = Math.atan2(p.y - boss.y, p.x - boss.x) + angleOffset;
  const step = 0.24;
  const start = -((count - 1) * step) * 0.5;
  const spd = T.CHAMPAGNE_CORK_SPEED * speedMult;
  for (let i = 0; i < count; i++) {
    const a = baseAng + start + i * step;
    state.projectiles.push({
      id: state.nextId++,
      kind: 'champagne_cork',
      hostile: true,
      ownerId: boss.id,
      x: boss.x + Math.cos(a) * (boss.r + 12),
      y: boss.y + Math.sin(a) * (boss.r + 12),
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      r: 11,
      damage: 1,
      kb: 320,
      life: 2.1,
      hitIds: new Set(),
    });
  }
}

function updateChampagneBossAI(state, boss, dt, events) {
  const p = state.player;
  const dragFactor = Math.exp(-T.KNOCKBACK_DRAG * 1.15 * dt);

  if (boss.hitFlashTimer > 0) boss.hitFlashTimer = Math.max(0, boss.hitFlashTimer - dt);
  if (boss.wallSplatCooldown > 0) boss.wallSplatCooldown = Math.max(0, boss.wallSplatCooldown - dt);
  if (boss.bossDoorClampCooldown > 0) boss.bossDoorClampCooldown = Math.max(0, boss.bossDoorClampCooldown - dt);
  if (boss.bossHyperTimer > 0) boss.bossHyperTimer = Math.max(0, boss.bossHyperTimer - dt);
  if (boss.attackCooldown > 0) boss.attackCooldown = Math.max(0, boss.attackCooldown - dt);
  if (boss.bossSecondWaveTimer > 0) {
    boss.bossSecondWaveTimer -= dt;
    if (boss.bossSecondWaveTimer <= 0) {
      spawnChampagneCorks(state, boss, 6, 1.14, 0.13);
      events.push({ type: 'champagne_cork_pop', x: boss.x, y: boss.y });
    }
  }
  boss.squashX += (1 - boss.squashX) * Math.min(1, dt * 12);
  boss.squashY += (1 - boss.squashY) * Math.min(1, dt * 12);

  boss.bossSummonTimer -= dt;
  if (boss.bossSummonTimer <= 0) {
    boss.bossSummonTimer = boss.bossPhase === 2 ? 5.6 : 7.2;
    const minions = state.enemies.filter((en) => en.alive && !en.isBoss).length;
    if (minions < (boss.bossPhase === 2 ? 3 : 2)) {
      queueWaveDrops(
        state,
        boss.bossPhase === 2
          ? ['flash_streamer', 'linked_drunks', 'grumpy_ojisan']
          : ['flash_streamer', 'shoulder_checker'],
        true
      );
    }
  }

  if (boss.bossStaggerTimer > 0) {
    boss.bossStaggerTimer = Math.max(0, boss.bossStaggerTimer - dt);
    boss.stunTimer = boss.bossStaggerTimer;
    boss.vx *= dragFactor;
    boss.vy *= dragFactor;
    if (boss.bossStaggerTimer === 0) {
      const recArmor =
        (boss.bossPhase === 2 ? T.CHAMPAGNE_BOSS_ARMOR_P2 : T.CHAMPAGNE_BOSS_ARMOR_P1) +
        (hasHardPact(state, 'heavy_armor') ? 3 : 0);
      boss.maxArmor = recArmor;
      boss.armor = recArmor;
      boss.aiState = 'chase';
      boss.attackCooldown = 0.36;
      events.push({ type: 'boss_armor_recover', x: boss.x, y: boss.y });
    }
    return;
  }

  if (boss.stunTimer > 0) {
    boss.stunTimer = Math.max(0, boss.stunTimer - dt);
    boss.vx *= dragFactor;
    boss.vy *= dragFactor;
    if (boss.stunTimer === 0) {
      boss.aiState = 'chase';
      boss.attackCooldown = 0.28;
    }
    return;
  }

  if (boss.launched) {
    boss.vx *= dragFactor;
    boss.vy *= dragFactor;
    if (Math.hypot(boss.vx, boss.vy) < 95) boss.launched = false;
    return;
  }

  const toPlayer = normalize(p.x - boss.x, p.y - boss.y, boss.facingX, boss.facingY);
  const moveSpd = boss.bossPhase === 2 ? T.CHAMPAGNE_BOSS_P2_SPEED : T.CHAMPAGNE_BOSS_SPEED;

  if (boss.aiState === 'chase') {
    boss.facingX = toPlayer.x;
    boss.facingY = toPlayer.y;
    boss.vx = toPlayer.x * moveSpd;
    boss.vy = toPlayer.y * moveSpd;

    if (boss.attackCooldown <= 0 && toPlayer.len <= 470) {
      boss.bossAttackCounter += 1;
      const roll = boss.bossAttackCounter % 3;
      boss.attackDirX = toPlayer.x;
      boss.attackDirY = toPlayer.y;
      boss.attackHitPlayer = false;
      boss.vx *= 0.2;
      boss.vy *= 0.2;

      if (roll === 1) {
        boss.bossAttackKind = 'cork_volley';
        boss.aiState = 'windup';
        boss.aiTimer = T.CHAMPAGNE_CORK_WINDUP * (boss.bossPhase === 2 ? 0.84 : 1.0);
      } else if (roll === 2) {
        boss.bossAttackKind = 'trolley_drift';
        boss.bossChargeChainLeft = boss.bossPhase === 2 ? 3 : 2;
        boss.aiState = 'windup';
        boss.aiTimer = T.CHAMPAGNE_DRIFT_WINDUP * (boss.bossPhase === 2 ? 0.84 : 1.0);
      } else {
        boss.bossAttackKind = 'tower_geyser';
        boss.aiState = 'windup';
        boss.aiTimer = T.CHAMPAGNE_GEYSER_WINDUP * (boss.bossPhase === 2 ? 0.85 : 1.0);
      }
      events.push({ type: 'enemy_windup', kind: boss.kind, x: boss.x, y: boss.y });
    }
  } else if (boss.aiState === 'windup') {
    boss.vx *= Math.max(0, 1 - 12 * dt);
    boss.vy *= Math.max(0, 1 - 12 * dt);
    boss.attackDirX = toPlayer.x;
    boss.attackDirY = toPlayer.y;
    boss.facingX = toPlayer.x;
    boss.facingY = toPlayer.y;
    boss.aiTimer -= dt;
    if (boss.aiTimer <= 0) {
      if (boss.bossAttackKind === 'cork_volley') {
        spawnChampagneCorks(state, boss, 5, boss.bossPhase === 2 ? 1.14 : 1.02, 0);
        if (boss.bossPhase === 2) {
          boss.bossSecondWaveTimer = 0.26;
        }
        events.push({ type: 'champagne_cork_pop', x: boss.x, y: boss.y });
        boss.aiState = 'recovery';
        boss.aiTimer = boss.bossPhase === 2 ? 0.28 : 0.38;
      } else if (boss.bossAttackKind === 'tower_geyser') {
        // 360-degree Champagne Tower Geyser slam + 8-way parryable cork ring + wide slippery foam pool!
        const slamR = T.CHAMPAGNE_GEYSER_RADIUS;
        addFloorZone(state, { kind: 'foam', x: boss.x, y: boss.y, r: T.FOAM_ZONE_RADIUS * 1.3 });
        if (p.iframeTimer <= 0 && distSq(p.x, p.y, boss.x, boss.y) <= (slamR + p.r) * (slamR + p.r)) {
          hurtPlayerFromThreat(state, boss.x, boss.y, toPlayer.x, toPlayer.y, events);
        }
        const ringCount = boss.bossPhase === 2 ? 10 : 8;
        const baseA = Math.atan2(p.y - boss.y, p.x - boss.x);
        const spd = T.CHAMPAGNE_CORK_SPEED * (boss.bossPhase === 2 ? 0.96 : 0.88);
        for (let k = 0; k < ringCount; k++) {
          const a = baseA + (k / ringCount) * Math.PI * 2;
          state.projectiles.push({
            id: state.nextId++,
            kind: 'champagne_cork',
            hostile: true,
            ownerId: boss.id,
            x: boss.x + Math.cos(a) * (boss.r + 12),
            y: boss.y + Math.sin(a) * (boss.r + 12),
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            r: 11,
            damage: 1,
            kb: 320,
            life: 2.1,
            hitIds: new Set(),
          });
        }
        events.push({ type: 'boss_slam', x: boss.x, y: boss.y, radius: slamR });
        events.push({ type: 'champagne_cork_pop', x: boss.x, y: boss.y });
        boss.squashX = 1.36;
        boss.squashY = 0.68;
        if (boss.bossPhase === 2) {
          // P2 immediately chains into a fast trolley drift!
          boss.bossAttackKind = 'trolley_drift';
          boss.bossChargeChainLeft = 1;
          boss.aiState = 'windup';
          boss.aiTimer = 0.34;
          events.push({ type: 'enemy_windup', kind: boss.kind, x: boss.x, y: boss.y });
        } else {
          boss.aiState = 'recovery';
          boss.aiTimer = 0.42;
        }
      } else {
        boss.aiState = 'attack';
        boss.aiTimer = T.CHAMPAGNE_DRIFT_SEC;
        boss.attackHitPlayer = false;
        const dSpd = T.CHAMPAGNE_DRIFT_SPEED * (boss.bossPhase === 2 ? 1.14 : 1.0);
        boss.vx = boss.attackDirX * dSpd;
        boss.vy = boss.attackDirY * dSpd;
        addFloorZone(state, { kind: 'foam', x: boss.x, y: boss.y, r: 54 });
        boss.squashX = 1.25;
        boss.squashY = 0.78;
      }
    }
  } else if (boss.aiState === 'attack') {
    const perpX = -boss.attackDirY;
    const perpY = boss.attackDirX;
    const curve = Math.sin(boss.aiTimer * 7) * 155;
    const dSpd = T.CHAMPAGNE_DRIFT_SPEED * (boss.bossPhase === 2 ? 1.14 : 1.0);
    boss.vx = boss.attackDirX * dSpd + perpX * curve;
    boss.vy = boss.attackDirY * dSpd + perpY * curve;
    boss.aiTimer -= dt;
    if (boss.aiTimer <= 0) {
      addFloorZone(state, { kind: 'foam', x: boss.x, y: boss.y, r: 52 });
      if (boss.bossChargeChainLeft > 1) {
        boss.bossChargeChainLeft -= 1;
        boss.aiState = 'windup';
        boss.aiTimer = 0.24;
        boss.attackDirX = toPlayer.x;
        boss.attackDirY = toPlayer.y;
        boss.vx *= 0.2;
        boss.vy *= 0.2;
        events.push({ type: 'enemy_windup', kind: boss.kind, x: boss.x, y: boss.y });
      } else {
        boss.aiState = 'recovery';
        boss.aiTimer = boss.bossPhase === 2 ? 0.26 : 0.36;
        boss.vx *= 0.25;
        boss.vy *= 0.25;
      }
    }
  } else if (boss.aiState === 'recovery') {
    boss.vx *= Math.max(0, 1 - 10 * dt);
    boss.vy *= Math.max(0, 1 - 10 * dt);
    boss.aiTimer -= dt;
    if (boss.aiTimer <= 0) {
      boss.aiState = 'chase';
      boss.attackCooldown = (boss.bossPhase === 2 ? 0.28 : 0.42) * (isHardMode(state) ? 0.78 : 1.0);
    }
  }
}

function damageTrackSwitch(state, amount, dirX, dirY, events) {
  const sw = state.trackSwitch;
  if (!sw || sw.broken) return;
  sw.hp = Math.max(0, sw.hp - amount);
  sw.hitFlashTimer = 0.22;
  if (sw.hp <= 0) {
    sw.broken = true;
    state.route = 'shinjuku';
    state.repairBillYen += 250000;
    addCombo(state, 3);
    events.push({ type: 'track_switch_smashed', x: sw.x, y: sw.y, dirX, dirY });
  } else {
    events.push({ type: 'track_switch_hit', x: sw.x, y: sw.y, dirX, dirY });
  }
}

function damageHakoneGate(state, amount, dirX, dirY, events) {
  const hg = state.hakoneGate;
  if (!hg || hg.broken) return;
  hg.hp = Math.max(0, hg.hp - amount);
  hg.hitFlashTimer = 0.22;
  if (hg.hp <= 0) {
    hg.broken = true;
    state.repairBillYen += 180000;
    addCombo(state, 2);
    events.push({
      type: 'weather_callout',
      x: hg.x + 120,
      y: hg.y - 30,
      text: '⛩ 封锁栏砸碎!! 塞1个怪进左门改道箱根!!',
      color: '#FF7A00',
    });
    events.push({ type: 'track_switch_hit', x: hg.x, y: hg.y, dirX, dirY });
  } else {
    events.push({ type: 'track_switch_hit', x: hg.x, y: hg.y, dirX, dirY });
  }
}

function getHakoneHelpers() {
  return {
    hurtPlayerFromThreat,
    applyBossDamage,
    breakEnemyShield,
    handleLethalHit,
    emitShockwave,
    addCombo,
    addUltCharge,
    isHardMode,
    hasHardPact,
    hasPerk,
    spawnCrate,
    spawnEnemy,
    getArenaRect,
    addFloorZone,
    queuePropDrop,
  };
}

function triggerLeftExpressKO(state, enemy, events) {
  if (!enemy.alive) return;
  const count = enemy.ballCount || 1;
  const ballKinds = [enemy.kind, ...(enemy.ballMembers || []).map((m) => m.kind)];
  enemy.alive = false;
  state.koCount += count;
  state.doorKoCount += count;
  state.repairBillYen += T.LEFT_EXPRESS_BILL_YEN * count;
  addCombo(state, count * 4);
  if (!enemy.ultSwept) {
    const baseUltGain = hasPerk(state, 'emergency_bell') ? 36 : 24;
    addUltCharge(state, baseUltGain * count);
  }

  const healEvery = hasHardPact(state, 'thin_uniform') ? T.DOOR_KO_HEAL_EVERY + 1 : T.DOOR_KO_HEAL_EVERY;
  state.doorHealProgress += count * 2 + (count >= 2 && hasPerk(state, 'brawl_magnet') ? 1 : 0);
  while (state.doorHealProgress >= healEvery) {
    state.doorHealProgress -= healEvery;
    healPlayer(state, 1, events);
  }
  if (state.anomalyId === 'overtime_rush' && state.bellWarnTriggered) {
    state.repairBillYen += 80000 * count;
    state.colorRushTimer = Math.min(9.5, Math.max(state.colorRushTimer, 2.5) + 1.5);
  }
  for (let k = 0; k < count; k++) noteEnemyDefeatedForPerks(state);

  if (hasPerk(state, 'can_barrage')) {
    spawnCanBarrage(state, T.WALL_PAD + 18, enemy.y, 1, 0);
  }
  if (ballKinds.includes('tour_guide')) {
    const popX = doorEdgeX + inwardDir * 24;
    let lostCount = 0;
    for (let i = 0; i < state.enemies.length; i++) {
      const en = state.enemies[i];
      if (!en.alive || en.isBoss || en.grabbed || en.dying) continue;
      if (en.ralliedTimer > 0 && distSq(popX, enemy.y, en.x, en.y) <= 420 * 420) {
        en.ralliedTimer = 0;
        en.stunTimer = Math.max(en.stunTimer, 1.6);
        en.aiState = 'stun';
        en.aiTimer = en.stunTimer;
        lostCount += 1;
      }
    }
    if (lostCount > 0) {
      events.push({ type: 'weather_callout', x: popX, y: enemy.y - 20, text: `🚩 领队塞门!! 全团迷路眩晕 ×${lostCount}!`, color: '#00D1FF' });
    }
  }
  if (ballKinds.includes('megaphone_caller')) {
    for (let i = 0; i < state.enemies.length; i++) {
      const en = state.enemies[i];
      if (en.alive && distSq(T.WALL_PAD + 24, enemy.y, en.x, en.y) <= 280 * 280) {
        en.rallyBuffTimer = 0;
      }
    }
    emitShockwave(state, T.WALL_PAD + 24, enemy.y, T.MEGAPHONE_DEATH_BLAST_RADIUS, 1, 420, 1.25, enemy.id, events, 1);
    events.push({ type: 'megaphone_pop', x: T.WALL_PAD + 24, y: enemy.y });
  }
  triggerNearbyDebrisChain(state, T.WALL_PAD + 24, enemy.y, events);

  events.push({
    type: 'left_door_ko',
    x: T.WALL_PAD,
    y: enemy.y,
    kind: enemy.kind,
    ballCount: count,
    ballKinds,
    combo: state.comboCount,
  });

  state.leftExpress.loadCount += count;
  for (let k = 0; k < count * 2; k++) {
    recordTrainBoarding(state, enemy.y, events);
  }
}

function updateTerrainFeatures(state, dt, events) {
  if (state.stageType !== 'platform') return;

  if (state.trackSwitch) {
    const sw = state.trackSwitch;
    if (sw.hitFlashTimer > 0) sw.hitFlashTimer = Math.max(0, sw.hitFlashTimer - dt);
    if (!sw.broken && !sw.hinted && state.time > 1.8) {
      sw.hinted = true;
      events.push({ type: 'track_switch_hint', x: sw.x, y: sw.y });
    }
  }

  if (state.escalators && state.escalators.length > 0) {
    const applyBelt = (ent, weight = 1.0, isBall = false) => {
      for (let i = 0; i < state.escalators.length; i++) {
        const esc = state.escalators[i];
        if (ent.x >= esc.x && ent.x <= esc.x + esc.w && ent.y >= esc.y && ent.y <= esc.y + esc.h) {
          ent.x += esc.dir * esc.speed * weight * dt;
          if (isBall && esc.dir > 0 && ent.vx > 80) {
            ent.vx = Math.max(ent.vx, esc.speed * 1.45);
          }
          break;
        }
      }
    };
    const p = state.player;
    if (p.action !== 'dash') applyBelt(p, 0.72, false);
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      if (!e.alive || e.grabbed) continue;
      applyBelt(e, e.isBoss ? 0.32 : 1.0, e.launched || (e.ballCount || 1) >= 2);
    }
    for (let i = 0; i < state.crates.length; i++) {
      const c = state.crates[i];
      if (!c.alive || c.grabbed || c.flying) continue;
      applyBelt(c, 0.85, false);
    }
  }

  const le = state.leftExpress;
  if (le && le.enabled && state.stationClearTimer <= 0) {
    if (le.state === 'none') {
      le.cooldown -= dt;
      if (le.cooldown <= 0) {
        le.state = 'warn';
        le.timer = T.LEFT_EXPRESS_WARN_SEC;
        events.push({ type: 'left_express_warn' });
      }
    } else if (le.state === 'warn') {
      le.timer -= dt;
      if (le.timer <= 0) {
        le.state = 'docked';
        le.timer = T.LEFT_EXPRESS_DOCK_SEC;
        le.loadCount = 0;
        events.push({ type: 'left_express_dock' });
      }
    } else if (le.state === 'docked') {
      le.timer -= dt;
      if (le.timer <= 0 || le.loadCount >= 3) {
        le.state = 'departing';
        le.timer = 0.9;
        events.push({ type: 'left_express_depart', loaded: le.loadCount });
      }
    } else if (le.state === 'departing') {
      le.timer -= dt;
      if (le.timer <= 0) {
        le.state = 'none';
        le.cooldown = T.LEFT_EXPRESS_INTERVAL_SEC;
      }
    }
  }
}

function spawnCartLanes(state, targetY, count = 2) {
  const minY = T.TOP_HUD_H + 54;
  const maxY = T.WORLD_H - T.WALL_PAD - 54;
  const y1 = clamp(targetY, minY, maxY);
  const y2 = y1 > (minY + maxY) * 0.5 ? clamp(y1 - 165, minY, maxY) : clamp(y1 + 165, minY, maxY);

  const ys = count >= 3 ? [y1, y2, clamp((minY + maxY) * 0.5 + (y1 < 350 ? 175 : -175), minY, maxY)] : [y1, y2];
  for (let i = 0; i < ys.length; i++) {
    state.hazardLanes.push({
      id: state.nextId++,
      y: ys[i],
      halfH: T.BOSS_CART_HALF_H,
      telegraphTimer: T.BOSS_CART_TELEGRAPH_SEC + i * 0.14,
      duration: T.BOSS_CART_TELEGRAPH_SEC + i * 0.14,
      active: false,
      cartX: T.WALL_PAD - 36,
      hitPlayer: false,
    });
  }
}

function updateHazardLanes(state, dt, events) {
  if (state.hazardLanes.length === 0) return;
  const p = state.player;

  for (let i = state.hazardLanes.length - 1; i >= 0; i--) {
    const lane = state.hazardLanes[i];
    if (!lane.active) {
      lane.telegraphTimer -= dt;
      if (lane.telegraphTimer <= 0) {
        lane.active = true;
        lane.cartX = T.WALL_PAD - 36;
        events.push({ type: 'cart_launch', x: T.WALL_PAD, y: lane.y });
      }
      continue;
    }

    lane.cartX += T.BOSS_CART_SPEED * dt;

    // Hit player if in cart path
    if (
      !lane.hitPlayer &&
      p.iframeTimer <= 0 &&
      Math.abs(p.y - lane.y) <= lane.halfH + p.r * 0.75 &&
      Math.abs(p.x - lane.cartX) <= 34 + p.r
    ) {
      lane.hitPlayer = true;
      hurtPlayerFromThreat(state, lane.cartX - 20, lane.y, 1, 0, events);
    }

    // Cart triggers crates, shatters glass, and bowls non-boss minions rightward!
    for (let j = 0; j < state.crates.length; j++) {
      const c = state.crates[j];
      if (!c.alive || c.triggered || c.grabbed) continue;
      if (Math.abs(c.y - lane.y) <= lane.halfH + c.r && Math.abs(c.x - lane.cartX) <= 36 + c.r) {
        triggerCrate(state, c, 1, 0, events, true);
      }
    }
    for (let j = 0; j < state.glassGates.length; j++) {
      const g = state.glassGates[j];
      if (!g.alive) continue;
      if (Math.abs(g.y - lane.y) <= lane.halfH + g.hh && Math.abs(g.x - lane.cartX) <= 36 + g.hw) {
        shatterGlassGate(state, g, 1, 0, events, true);
      }
    }
    for (let j = 0; j < state.enemies.length; j++) {
      const e = state.enemies[j];
      if (!e.alive || e.isBoss || e.grabbed) continue;
      if (Math.abs(e.y - lane.y) <= lane.halfH + e.r && Math.abs(e.x - lane.cartX) <= 34 + e.r) {
        e.vx = 780;
        e.vy = (e.y - lane.y) * 2.5;
        e.vz = 140;
        e.launched = true;
        e.stunTimer = Math.max(e.stunTimer, 0.7);
        e.aiState = 'stun';
        e.aiTimer = e.stunTimer;
      }
    }

    if (lane.cartX > T.DOOR_ZONE_X + 42) {
      state.hazardLanes.splice(i, 1);
    }
  }
}

function updateUmbrellaBossAI(state, boss, dt, events) {
  const p = state.player;
  const dragFactor = Math.exp(-T.KNOCKBACK_DRAG * 1.15 * dt);

  if (boss.hitFlashTimer > 0) boss.hitFlashTimer = Math.max(0, boss.hitFlashTimer - dt);
  if (boss.wallSplatCooldown > 0) boss.wallSplatCooldown = Math.max(0, boss.wallSplatCooldown - dt);
  if (boss.bossDoorClampCooldown > 0) boss.bossDoorClampCooldown = Math.max(0, boss.bossDoorClampCooldown - dt);
  if (boss.bossHyperTimer > 0) boss.bossHyperTimer = Math.max(0, boss.bossHyperTimer - dt);
  if (boss.attackCooldown > 0) boss.attackCooldown = Math.max(0, boss.attackCooldown - dt);

  // Phase 2 staggered 2nd interleaved water-blade wave (zero setTimeout!)
  if (boss.bossSecondWaveTimer > 0) {
    boss.bossSecondWaveTimer -= dt;
    if (boss.bossSecondWaveTimer <= 0) {
      const baseA = boss.bossSecondWaveAng || Math.atan2(boss.facingY, boss.facingX);
      for (let k = -1.5; k <= 1.5; k += 1) {
        const a = baseA + k * 0.25;
        state.projectiles.push({
          id: state.nextId++,
          kind: 'water_blade',
          hostile: true,
          x: boss.x + Math.cos(a) * (boss.r + 8),
          y: boss.y + Math.sin(a) * (boss.r + 8),
          vx: Math.cos(a) * T.UMBRELLA_WATER_SPEED * 1.06,
          vy: Math.sin(a) * T.UMBRELLA_WATER_SPEED * 1.06,
          r: 12,
          damage: 1,
          kb: 240,
          life: 1.5,
          hitIds: new Set(),
        });
      }
      events.push({ type: 'water_fan', x: boss.x, y: boss.y });
    }
  }
  boss.squashX += (1 - boss.squashX) * Math.min(1, dt * 13);
  boss.squashY += (1 - boss.squashY) * Math.min(1, dt * 13);

  const spd = Math.hypot(boss.vx, boss.vy);
  if (boss.launched && spd < 140) {
    boss.launched = false;
  }

  if (boss.stunTimer > 0) {
    boss.umbrellaGuardActive = false;
    boss.stunTimer = Math.max(0, boss.stunTimer - dt);
    boss.aiState = 'stun';
    boss.aiTimer = boss.stunTimer;
    boss.vx *= dragFactor;
    boss.vy *= dragFactor;
    if (boss.stunTimer === 0) {
      boss.aiState = 'chase';
      boss.attackCooldown = 0.5;
    }
    return;
  }

  if (boss.launched) {
    boss.umbrellaGuardActive = false;
    boss.vx *= dragFactor;
    boss.vy *= dragFactor;
    return;
  }

  const toPlayer = normalize(p.x - boss.x, p.y - boss.y, -1, 0);

  if (boss.aiState === 'chase') {
    boss.umbrellaGuardActive = false;
    boss.facingX = toPlayer.x;
    boss.facingY = toPlayer.y;
    boss.vx += (toPlayer.x * T.UMBRELLA_BOSS_SPEED - boss.vx) * Math.min(1, dt * 8);
    boss.vy += (toPlayer.y * T.UMBRELLA_BOSS_SPEED - boss.vy) * Math.min(1, dt * 8);

    if (boss.attackCooldown <= 0) {
      boss.bossAttackCounter += 1;
      const cycle = boss.bossAttackCounter % 3;
      if (cycle === 1) {
        boss.bossAttackKind = 'iaido_lunge';
        boss.bossChargeChainLeft = boss.bossPhase === 2 ? 2 : 1;
        boss.aiState = 'windup';
        boss.aiTimer = boss.bossPhase === 2 ? T.UMBRELLA_IAIDO_WINDUP * 0.85 : T.UMBRELLA_IAIDO_WINDUP;
        events.push({ type: 'enemy_windup', kind: boss.kind, x: boss.x, y: boss.y });
      } else if (cycle === 2) {
        boss.bossAttackKind = 'umbrella_guard';
        boss.bossChargeChainLeft = boss.bossPhase === 2 ? 2 : 1;
        boss.aiState = 'guard';
        boss.umbrellaGuardActive = true;
        boss.aiTimer = boss.bossPhase === 2 ? T.UMBRELLA_GUARD_SEC * 0.85 : T.UMBRELLA_GUARD_SEC;
      } else {
        boss.bossAttackKind = 'water_fan';
        boss.bossChargeChainLeft = 0;
        boss.aiState = 'windup';
        boss.aiTimer = T.UMBRELLA_WATER_WINDUP;
        events.push({ type: 'enemy_windup', kind: boss.kind, x: boss.x, y: boss.y });
      }
      boss.attackDirX = toPlayer.x;
      boss.attackDirY = toPlayer.y;
      boss.attackHitPlayer = false;
      boss.vx *= 0.2;
      boss.vy *= 0.2;
    }
  } else if (boss.aiState === 'guard') {
    // Slowly pivot umbrella toward player so Dash-behind or Charged Heavy counters it cleanly!
    const curAng = Math.atan2(boss.facingY, boss.facingX);
    const tgtAng = Math.atan2(toPlayer.y, toPlayer.x);
    let diff = tgtAng - curAng;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const nextAng = curAng + clamp(diff, -2.0 * dt, 2.0 * dt);
    boss.facingX = Math.cos(nextAng);
    boss.facingY = Math.sin(nextAng);
    boss.vx *= Math.max(0, 1 - 10 * dt);
    boss.vy *= Math.max(0, 1 - 10 * dt);

    boss.aiTimer -= dt;
    if (boss.aiTimer <= 0) {
      boss.umbrellaGuardActive = false;
      // Follow guard directly into snappy Iaido slash!
      boss.bossAttackKind = 'iaido_lunge';
      boss.aiState = 'windup';
      boss.aiTimer = T.UMBRELLA_IAIDO_WINDUP * 0.85;
      boss.attackDirX = boss.facingX;
      boss.attackDirY = boss.facingY;
    }
  } else if (boss.aiState === 'windup') {
    boss.vx *= Math.max(0, 1 - 12 * dt);
    boss.vy *= Math.max(0, 1 - 12 * dt);
    if (boss.aiTimer > 0.18) {
      boss.attackDirX = toPlayer.x;
      boss.attackDirY = toPlayer.y;
      boss.facingX = toPlayer.x;
      boss.facingY = toPlayer.y;
    }
    boss.aiTimer -= dt;
    if (boss.aiTimer <= 0) {
      boss.attackHitPlayer = false;
      if (boss.bossAttackKind === 'water_fan') {
        const baseA = Math.atan2(boss.attackDirY, boss.attackDirX);
        for (let k = -2; k <= 2; k++) {
          const a = baseA + k * 0.25;
          state.projectiles.push({
            id: state.nextId++,
            kind: 'water_blade',
            hostile: true,
            x: boss.x + Math.cos(a) * (boss.r + 8),
            y: boss.y + Math.sin(a) * (boss.r + 8),
            vx: Math.cos(a) * T.UMBRELLA_WATER_SPEED,
            vy: Math.sin(a) * T.UMBRELLA_WATER_SPEED,
            r: 12,
            damage: 1,
            kb: 240,
            life: 1.5,
            hitIds: new Set(),
          });
        }
        if (boss.bossPhase === 2) {
          boss.bossSecondWaveTimer = 0.28;
          boss.bossSecondWaveAng = baseA;
        }
        events.push({ type: 'water_fan', x: boss.x, y: boss.y });
        boss.aiState = 'recovery';
        boss.aiTimer = boss.bossPhase === 2 ? 0.34 : 0.44;
        boss.squashX = 1.24;
        boss.squashY = 0.82;
      } else {
        boss.aiState = 'attack';
        boss.aiTimer = T.UMBRELLA_IAIDO_SEC;
        boss.bossChargeChainLeft = Math.max(0, boss.bossChargeChainLeft - 1);
        const spdMult = boss.bossPhase === 2 ? 1.08 : 1.0;
        boss.vx = boss.attackDirX * T.UMBRELLA_IAIDO_SPEED * spdMult;
        boss.vy = boss.attackDirY * T.UMBRELLA_IAIDO_SPEED * spdMult;
        boss.squashX = 1.38;
        boss.squashY = 0.68;
      }
    }
  } else if (boss.aiState === 'attack') {
    const spdMult = boss.bossPhase === 2 ? 1.08 : 1.0;
    boss.vx = boss.attackDirX * T.UMBRELLA_IAIDO_SPEED * spdMult;
    boss.vy = boss.attackDirY * T.UMBRELLA_IAIDO_SPEED * spdMult;
    boss.aiTimer -= dt;
    if (boss.aiTimer <= 0) {
      if (boss.bossChargeChainLeft > 0) {
        boss.aiState = 'windup';
        boss.aiTimer = 0.22;
        boss.attackDirX = toPlayer.x;
        boss.attackDirY = toPlayer.y;
        boss.facingX = toPlayer.x;
        boss.facingY = toPlayer.y;
        boss.vx *= 0.2;
        boss.vy *= 0.2;
        events.push({ type: 'enemy_windup', kind: boss.kind, x: boss.x, y: boss.y });
      } else {
        boss.aiState = 'recovery';
        boss.aiTimer = boss.bossPhase === 2 ? 0.30 : 0.38;
        boss.vx *= 0.22;
        boss.vy *= 0.22;
      }
    }
  } else if (boss.aiState === 'recovery') {
    boss.vx *= Math.max(0, 1 - 10 * dt);
    boss.vy *= Math.max(0, 1 - 10 * dt);
    boss.aiTimer -= dt;
    if (boss.aiTimer <= 0) {
      boss.aiState = 'chase';
      boss.attackCooldown = (boss.bossPhase === 2 ? 0.40 : 0.56) * (isHardMode(state) ? 0.78 : 1.0);
    }
  }
}

function updateMidBossAI(state, boss, dt, events) {
  const p = state.player;
  const dragFactor = Math.exp(-T.KNOCKBACK_DRAG * 1.15 * dt);

  if (boss.hitFlashTimer > 0) boss.hitFlashTimer = Math.max(0, boss.hitFlashTimer - dt);
  if (boss.wallSplatCooldown > 0) boss.wallSplatCooldown = Math.max(0, boss.wallSplatCooldown - dt);
  if (boss.bossDoorClampCooldown > 0) boss.bossDoorClampCooldown = Math.max(0, boss.bossDoorClampCooldown - dt);
  if (boss.bossHyperTimer > 0) boss.bossHyperTimer = Math.max(0, boss.bossHyperTimer - dt);
  if (boss.attackCooldown > 0) boss.attackCooldown = Math.max(0, boss.attackCooldown - dt);
  boss.squashX += (1 - boss.squashX) * Math.min(1, dt * 13);
  boss.squashY += (1 - boss.squashY) * Math.min(1, dt * 13);

  const spd = Math.hypot(boss.vx, boss.vy);
  if (boss.launched && spd < 140) {
    boss.launched = false;
  }

  if (boss.stunTimer > 0) {
    boss.stunTimer = Math.max(0, boss.stunTimer - dt);
    boss.aiState = 'stun';
    boss.aiTimer = boss.stunTimer;
    boss.vx *= dragFactor;
    boss.vy *= dragFactor;
    if (boss.stunTimer === 0) {
      boss.aiState = 'chase';
      boss.attackCooldown = 0.45;
    }
    return;
  }

  if (boss.launched) {
    boss.vx *= dragFactor;
    boss.vy *= dragFactor;
    return;
  }

  const toPlayer = normalize(p.x - boss.x, p.y - boss.y, -1, 0);

  if (boss.aiState === 'chase') {
    boss.facingX = toPlayer.x;
    boss.facingY = toPlayer.y;
    boss.vx += (toPlayer.x * T.MIDBOSS_SPEED - boss.vx) * Math.min(1, dt * 8);
    boss.vy += (toPlayer.y * T.MIDBOSS_SPEED - boss.vy) * Math.min(1, dt * 8);

    if (boss.attackCooldown <= 0) {
      boss.bossAttackCounter += 1;
      const cycle = boss.bossAttackCounter % 3;
      if (cycle === 1) {
        boss.bossAttackKind = 'zigzag';
        boss.bossChargeChainLeft = boss.bossPhase === 2 ? 4 : 3;
        boss.aiTimer = boss.bossPhase === 2 ? T.MIDBOSS_ZIGZAG_WINDUP * 0.85 : T.MIDBOSS_ZIGZAG_WINDUP;
      } else if (cycle === 2) {
        boss.bossAttackKind = 'briefcase';
        boss.bossChargeChainLeft = 0;
        boss.aiTimer = T.MIDBOSS_BRIEFCASE_WINDUP;
      } else {
        boss.bossAttackKind = 'beer_stomp';
        boss.bossChargeChainLeft = 0;
        boss.aiTimer = T.MIDBOSS_STOMP_WINDUP;
      }
      boss.aiState = 'windup';
      boss.attackDirX = toPlayer.x;
      boss.attackDirY = toPlayer.y;
      boss.attackHitPlayer = false;
      boss.vx *= 0.2;
      boss.vy *= 0.2;
      events.push({ type: 'enemy_windup', kind: boss.kind, x: boss.x, y: boss.y });
    }
  } else if (boss.aiState === 'windup') {
    boss.vx *= Math.max(0, 1 - 11 * dt);
    boss.vy *= Math.max(0, 1 - 11 * dt);
    if (boss.aiTimer > 0.16) {
      boss.attackDirX = toPlayer.x;
      boss.attackDirY = toPlayer.y;
      boss.facingX = toPlayer.x;
      boss.facingY = toPlayer.y;
    }
    boss.aiTimer -= dt;
    if (boss.aiTimer <= 0) {
      boss.attackHitPlayer = false;
      if (boss.bossAttackKind === 'briefcase') {
        // Spinning boomerang leather briefcase!
        state.projectiles.push({
          id: state.nextId++,
          kind: 'briefcase',
          hostile: true,
          ownerId: boss.id,
          returning: false,
          returnTimer: 0.56,
          x: boss.x + boss.attackDirX * (boss.r + 8),
          y: boss.y + boss.attackDirY * (boss.r + 8),
          vx: boss.attackDirX * T.MIDBOSS_BRIEFCASE_SPEED,
          vy: boss.attackDirY * T.MIDBOSS_BRIEFCASE_SPEED,
          r: 14,
          damage: 1,
          kb: 260,
          life: 1.9,
          hitIds: new Set(),
        });
        events.push({ type: 'briefcase_throw', x: boss.x, y: boss.y, dirX: boss.attackDirX, dirY: boss.attackDirY });
        // Pincer pressure: brief recovery so Chief immediately rushes in as boomerang briefcase flies back!
        boss.aiState = 'recovery';
        boss.aiTimer = 0.16;
        boss.squashX = 1.25;
        boss.squashY = 0.8;
      } else if (boss.bossAttackKind === 'beer_stomp') {
        const stompR = T.MIDBOSS_STOMP_RADIUS;
        if (p.iframeTimer <= 0 && distSq(p.x, p.y, boss.x, boss.y) <= (stompR + p.r) * (stompR + p.r)) {
          hurtPlayerFromThreat(state, boss.x, boss.y, toPlayer.x, toPlayer.y, events);
        }
        addFloorZone(state, { kind: 'foam', x: boss.x, y: boss.y, r: T.FOAM_ZONE_RADIUS });
        if (boss.bossPhase === 2) {
          addFloorZone(state, {
            kind: 'foam',
            x: clamp(boss.x + (state.nextId % 2 === 0 ? 75 : -75), 90, 760),
            y: clamp(boss.y + (state.nextId % 2 === 0 ? -55 : 55), 150, 560),
            r: T.FOAM_ZONE_RADIUS,
          });
          const liveMinions =
            state.enemies.filter((en) => en.alive && !en.isBoss).length +
            state.pendingDrops.filter((d) => d.category === 'enemy').length;
          if (liveMinions < 4) {
            queueWaveDrops(state, ['phone_walker', 'phone_walker']);
          }
        }
        if (state.crates.length < 4) {
          queuePropDrop(state, 'crate', boss.x - 65, boss.y + ((state.nextId % 2 === 0) ? 55 : -55), false);
        }
        events.push({ type: 'boss_slam', x: boss.x, y: boss.y, radius: stompR });
        boss.aiState = 'recovery';
        boss.aiTimer = boss.bossPhase === 2 ? 0.30 : 0.38;
        boss.squashX = 1.38;
        boss.squashY = 0.66;
      } else {
        // Zig-zag drunken lunge (faster & 4-chain in Phase 2!)
        const weaveSign = boss.bossChargeChainLeft % 2 === 0 ? 1 : -1;
        const baseAng = Math.atan2(boss.attackDirY, boss.attackDirX) + weaveSign * 0.14;
        const zSpd = T.MIDBOSS_ZIGZAG_SPEED * (boss.bossPhase === 2 ? 1.12 : 1.0);
        boss.attackDirX = Math.cos(baseAng);
        boss.attackDirY = Math.sin(baseAng);
        boss.aiState = 'attack';
        boss.aiTimer = T.MIDBOSS_ZIGZAG_SEC;
        boss.bossChargeChainLeft = Math.max(0, boss.bossChargeChainLeft - 1);
        boss.vx = boss.attackDirX * zSpd;
        boss.vy = boss.attackDirY * zSpd;
        boss.squashX = 1.32;
        boss.squashY = 0.72;
      }
    }
  } else if (boss.aiState === 'attack') {
    const zSpd = T.MIDBOSS_ZIGZAG_SPEED * (boss.bossPhase === 2 ? 1.12 : 1.0);
    boss.vx = boss.attackDirX * zSpd;
    boss.vy = boss.attackDirY * zSpd;
    boss.aiTimer -= dt;
    if (boss.aiTimer <= 0) {
      if (boss.bossChargeChainLeft > 0) {
        boss.aiState = 'windup';
        boss.aiTimer = T.MIDBOSS_ZIGZAG_RECHAIN;
        boss.attackDirX = toPlayer.x;
        boss.attackDirY = toPlayer.y;
        boss.vx *= 0.2;
        boss.vy *= 0.2;
      } else {
        boss.aiState = 'recovery';
        boss.aiTimer = boss.bossPhase === 2 ? 0.28 : 0.36;
        boss.vx *= 0.25;
        boss.vy *= 0.25;
      }
    }
  } else if (boss.aiState === 'recovery') {
    boss.vx *= Math.max(0, 1 - 11 * dt);
    boss.vy *= Math.max(0, 1 - 11 * dt);
    boss.aiTimer -= dt;
    if (boss.aiTimer <= 0) {
      boss.aiState = 'chase';
      boss.attackCooldown =
        (boss.bossAttackKind === 'briefcase' ? 0.18 : boss.bossPhase === 2 ? 0.38 : 0.52) *
        (isHardMode(state) ? 0.78 : 1.0);
    }
  }
}

function spawnBossSuitcases(state, boss, count, speedMult = 1.0, angleOffset = 0) {
  const p = state.player;
  const baseAng = Math.atan2(p.y - boss.y, p.x - boss.x) + angleOffset;
  const step = count >= 5 ? 0.30 : 0.42;
  const start = -((count - 1) * step) * 0.5;
  const spd = T.BOSS_CASE_SPEED * speedMult;
  for (let i = 0; i < count; i++) {
    const a = baseAng + start + i * step;
    state.projectiles.push({
      id: state.nextId++,
      kind: 'boss_case',
      hostile: true,
      x: boss.x + Math.cos(a) * (boss.r + 6),
      y: boss.y + Math.sin(a) * (boss.r + 6),
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      r: 13,
      damage: 1,
      kb: 240,
      life: 2.2,
      hitIds: new Set(),
    });
  }
}

function updateBossAI(state, boss, dt, events) {
  const p = state.player;
  const dragFactor = Math.exp(-T.KNOCKBACK_DRAG * 1.1 * dt);

  if (boss.hitFlashTimer > 0) boss.hitFlashTimer = Math.max(0, boss.hitFlashTimer - dt);
  if (boss.wallSplatCooldown > 0) boss.wallSplatCooldown = Math.max(0, boss.wallSplatCooldown - dt);
  if (boss.bossDoorClampCooldown > 0) boss.bossDoorClampCooldown = Math.max(0, boss.bossDoorClampCooldown - dt);
  if (boss.bossHyperTimer > 0) boss.bossHyperTimer = Math.max(0, boss.bossHyperTimer - dt);
  if (boss.attackCooldown > 0) boss.attackCooldown = Math.max(0, boss.attackCooldown - dt);
  boss.squashX += (1 - boss.squashX) * Math.min(1, dt * 12);
  boss.squashY += (1 - boss.squashY) * Math.min(1, dt * 12);

  // Periodic minion + demolition prop drops so all 3 builds stay fueled during Boss fight
  boss.bossSummonTimer -= dt;
  if (boss.bossSummonTimer <= 0) {
    boss.bossSummonTimer = boss.bossPhase === 2 ? 5.5 : 7.2;
    const minions =
      state.enemies.filter((en) => en.alive && !en.isBoss).length +
      state.pendingDrops.filter((d) => d.category === 'enemy').length;
    if (minions < (boss.bossPhase === 2 ? 3 : 2)) {
      queueWaveDrops(
        state,
        boss.bossPhase === 2
          ? ['door_rusher', state.nextId % 2 === 0 ? 'backpack_spinner' : 'luggage_blocker']
          : ['phone_walker', 'door_rusher']
      );
    }
    const propCount =
      state.crates.length +
      state.vendingMachines.length +
      state.glassGates.length +
      state.pendingDrops.filter((d) => d.category === 'prop').length;
    if (propCount < 3) {
      const safeMinX = Math.max(300, state.bossHazardTargetX + 55);
      const rx = clamp(safeMinX + ((state.nextId * 79) % 340), safeMinX, T.DOOR_ZONE_X - 80);
      const ry = clamp(150 + ((state.nextId * 97) % 370), T.TOP_HUD_H + 50, T.WORLD_H - T.WALL_PAD - 50);
      queuePropDrop(state, 'crate', rx, ry, false);
      if (propCount < 2) {
        queuePropDrop(state, state.nextId % 2 === 0 ? 'vending' : 'glass', rx - 70, 340, false);
      }
    }
  }

  const spd = Math.hypot(boss.vx, boss.vy);
  if (boss.launched && spd < 120) {
    boss.launched = false;
  }

  // Armor-broken stagger state
  if (boss.bossStaggerTimer > 0) {
    boss.bossStaggerTimer = Math.max(0, boss.bossStaggerTimer - dt);
    boss.stunTimer = boss.bossStaggerTimer;
    boss.aiState = 'stun';
    boss.aiTimer = boss.bossStaggerTimer;
    boss.vx *= dragFactor;
    boss.vy *= dragFactor;
    if (boss.bossStaggerTimer === 0) {
      boss.armor = boss.maxArmor;
      boss.aiState = 'chase';
      boss.attackCooldown = 0.45;
      boss.squashX = 1.2;
      boss.squashY = 0.85;
      events.push({ type: 'boss_rearmor', x: boss.x, y: boss.y });
    }
    return;
  }

  // Brief self-bonk stun (when charging into a wall)
  if (boss.stunTimer > 0) {
    boss.stunTimer = Math.max(0, boss.stunTimer - dt);
    boss.aiState = 'stun';
    boss.aiTimer = boss.stunTimer;
    boss.vx *= dragFactor;
    boss.vy *= dragFactor;
    if (boss.stunTimer === 0) {
      boss.aiState = 'chase';
      boss.attackCooldown = 0.42;
    }
    return;
  }

  const toPlayer = normalize(p.x - boss.x, p.y - boss.y, -1, 0);
  const moveSpd = boss.bossPhase === 2 ? T.BOSS_P2_SPEED : T.BOSS_SPEED;

  if (boss.aiState === 'chase') {
    boss.facingX = toPlayer.x;
    boss.facingY = toPlayer.y;
    boss.vx += (toPlayer.x * moveSpd - boss.vx) * Math.min(1, dt * 7);
    boss.vy += (toPlayer.y * moveSpd - boss.vy) * Math.min(1, dt * 7);

    if (boss.attackCooldown <= 0) {
      // Rich 4-move (P1) / 5-move (P2) rotation: charge, cart_lanes, slam, barrage, P2 spiral!
      boss.bossAttackCounter += 1;
      const p2 = boss.bossPhase === 2;
      const slot = boss.bossAttackCounter % (p2 ? 5 : 4);
      if (slot === 1) {
        boss.bossAttackKind = 'charge';
        boss.bossChargeChainLeft = p2 ? 3 : 1;
        boss.aiTimer = p2 ? T.BOSS_CHARGE_WINDUP_P2 : T.BOSS_CHARGE_WINDUP_P1;
      } else if (slot === 2) {
        boss.bossAttackKind = 'cart_lanes';
        boss.bossChargeChainLeft = 0;
        boss.aiTimer = 0.45;
      } else if (slot === 3) {
        boss.bossAttackKind = toPlayer.len <= 200 ? 'slam' : 'barrage';
        boss.bossChargeChainLeft = 0;
        boss.aiTimer = boss.bossAttackKind === 'slam' ? T.BOSS_SLAM_WINDUP_SEC : T.BOSS_BARRAGE_WINDUP_SEC;
      } else if (slot === 4) {
        boss.bossAttackKind = 'spiral';
        boss.bossChargeChainLeft = 0;
        boss.bossSpiralShotTimer = 0;
        boss.aiTimer = T.BOSS_SPIRAL_WINDUP_SEC;
      } else {
        boss.bossAttackKind = 'barrage';
        boss.bossChargeChainLeft = 0;
        boss.aiTimer = T.BOSS_BARRAGE_WINDUP_SEC;
      }
      boss.aiState = 'windup';
      boss.attackDirX = toPlayer.x;
      boss.attackDirY = toPlayer.y;
      boss.attackHitPlayer = false;
      boss.vx *= 0.2;
      boss.vy *= 0.2;
      events.push({ type: 'enemy_windup', kind: boss.kind, x: boss.x, y: boss.y });
    }
  } else if (boss.aiState === 'windup') {
    boss.vx *= Math.max(0, 1 - 10 * dt);
    boss.vy *= Math.max(0, 1 - 10 * dt);
    if (boss.bossAttackKind === 'charge' && boss.aiTimer > 0.28) {
      boss.attackDirX = toPlayer.x;
      boss.attackDirY = toPlayer.y;
      boss.facingX = toPlayer.x;
      boss.facingY = toPlayer.y;
    }
    boss.aiTimer -= dt;
    if (boss.aiTimer <= 0) {
      boss.attackHitPlayer = false;
      if (boss.bossAttackKind === 'slam') {
        const slamR = T.BOSS_SLAM_RADIUS;
        if (p.iframeTimer <= 0 && distSq(p.x, p.y, boss.x, boss.y) <= (slamR + p.r) * (slamR + p.r)) {
          hurtPlayerFromThreat(state, boss.x, boss.y, toPlayer.x, toPlayer.y, events);
        }
        spawnBossSuitcases(state, boss, boss.bossPhase === 2 ? 6 : 4, 1.0);
        events.push({ type: 'boss_slam', x: boss.x, y: boss.y, radius: slamR });
        boss.aiState = 'recovery';
        boss.aiTimer = boss.bossPhase === 2 ? 0.36 : 0.48;
        boss.squashX = 1.38;
        boss.squashY = 0.66;
      } else if (boss.bossAttackKind === 'cart_lanes') {
        // Summon 2 (P1) / 3 (P2) horizontal runaway luggage carts sweeping left -> right!
        spawnCartLanes(state, p.y, boss.bossPhase === 2 ? 3 : 2);
        events.push({ type: 'boss_cart_whistle', x: boss.x, y: boss.y });
        boss.aiState = 'recovery';
        boss.aiTimer = boss.bossPhase === 2 ? 0.30 : 0.38;
        boss.squashX = 1.25;
        boss.squashY = 0.82;
      } else if (boss.bossAttackKind === 'spiral') {
        // Phase 2 360-degree rotating suitcase explosion (breaks back-hugging!)
        boss.aiState = 'attack';
        boss.aiTimer = T.BOSS_SPIRAL_SEC;
        boss.bossSpiralShotTimer = 0;
        boss.spinAngle = 0;
        if (p.iframeTimer <= 0 && distSq(p.x, p.y, boss.x, boss.y) <= (92 + p.r) * (92 + p.r)) {
          hurtPlayerFromThreat(state, boss.x, boss.y, toPlayer.x, toPlayer.y, events);
        }
        events.push({ type: 'boss_slam', x: boss.x, y: boss.y, radius: 96 });
      } else if (boss.bossAttackKind === 'barrage') {
        spawnBossSuitcases(state, boss, boss.bossPhase === 2 ? 5 : 4, 1.15, 0);
        spawnBossSuitcases(state, boss, boss.bossPhase === 2 ? 4 : 3, 0.85, 0.16);
        events.push({ type: 'boss_slam', x: boss.x, y: boss.y, radius: 78 });
        boss.aiState = 'recovery';
        boss.aiTimer = boss.bossPhase === 2 ? 0.32 : 0.44;
        boss.squashX = 1.25;
        boss.squashY = 0.8;
      } else {
        const chSpd = boss.bossPhase === 2 ? T.BOSS_CHARGE_SPEED_P2 : T.BOSS_CHARGE_SPEED_P1;
        boss.aiState = 'attack';
        boss.aiTimer = T.BOSS_CHARGE_SEC;
        boss.bossChargeChainLeft = Math.max(0, boss.bossChargeChainLeft - 1);
        boss.vx = boss.attackDirX * chSpd;
        boss.vy = boss.attackDirY * chSpd;
        boss.squashX = 1.32;
        boss.squashY = 0.74;
      }
    }
  } else if (boss.aiState === 'attack') {
    if (boss.bossAttackKind === 'spiral') {
      boss.vx *= Math.max(0, 1 - 12 * dt);
      boss.vy *= Math.max(0, 1 - 12 * dt);
      boss.spinAngle += 11 * dt;
      boss.bossSpiralShotTimer -= dt;
      if (boss.bossSpiralShotTimer <= 0) {
        boss.bossSpiralShotTimer = 0.11;
        const a = boss.spinAngle;
        state.projectiles.push({
          id: state.nextId++,
          kind: 'boss_case',
          hostile: true,
          x: boss.x + Math.cos(a) * (boss.r + 6),
          y: boss.y + Math.sin(a) * (boss.r + 6),
          vx: Math.cos(a) * T.BOSS_CASE_SPEED * 0.92,
          vy: Math.sin(a) * T.BOSS_CASE_SPEED * 0.92,
          r: 13,
          damage: 1,
          kb: 240,
          life: 2.0,
          hitIds: new Set(),
        });
      }
      boss.aiTimer -= dt;
      if (boss.aiTimer <= 0) {
        boss.aiState = 'recovery';
        boss.aiTimer = 0.4;
      }
    } else {
      const chSpd = boss.bossPhase === 2 ? T.BOSS_CHARGE_SPEED_P2 : T.BOSS_CHARGE_SPEED_P1;
      boss.vx = boss.attackDirX * chSpd;
      boss.vy = boss.attackDirY * chSpd;
      boss.aiTimer -= dt;
      if (boss.aiTimer <= 0) {
        if (boss.bossChargeChainLeft > 0) {
          boss.aiState = 'windup';
          boss.aiTimer = T.BOSS_CHARGE_RECHAIN_SEC;
          boss.attackDirX = toPlayer.x;
          boss.attackDirY = toPlayer.y;
          boss.facingX = toPlayer.x;
          boss.facingY = toPlayer.y;
          boss.vx *= 0.25;
          boss.vy *= 0.25;
        } else {
          // Phase 2 charge chain ends with an automatic ground-slam shockwave!
          if (boss.bossPhase === 2) {
            const slamR = 126;
            if (p.iframeTimer <= 0 && distSq(p.x, p.y, boss.x, boss.y) <= (slamR + p.r) * (slamR + p.r)) {
              hurtPlayerFromThreat(state, boss.x, boss.y, toPlayer.x, toPlayer.y, events);
            }
            events.push({ type: 'boss_slam', x: boss.x, y: boss.y, radius: slamR });
          }
          boss.aiState = 'recovery';
          boss.aiTimer = boss.bossPhase === 2 ? 0.30 : 0.40;
          boss.vx *= 0.25;
          boss.vy *= 0.25;
        }
      }
    }
  } else if (boss.aiState === 'recovery') {
    boss.vx *= Math.max(0, 1 - 10 * dt);
    boss.vy *= Math.max(0, 1 - 10 * dt);
    boss.aiTimer -= dt;
    if (boss.aiTimer <= 0) {
      boss.aiState = 'chase';
      boss.attackCooldown = (boss.bossPhase === 2 ? 0.36 : 0.56) * (isHardMode(state) ? 0.78 : 1.0);
    }
  }
}

function tryAbsorbHitWithShieldOrHuman(state, srcX, srcY, fallbackX, fallbackY, events) {
  const p = state.player;
  // 1. Live Human Shield (活体肉盾 · 代客吃弹!!): Held enemy eats 1 hit & rockets forward charred!
  if (p.action === 'grab_hold' && p.grabbedEnemyId !== null) {
    const held = getGrabbedEnemy(state);
    if (held) {
      const out = normalize(srcX - p.x, srcY - p.y, p.aimX || fallbackX || 1, p.aimY || fallbackY || 0);
      held.grabbed = false;
      held.x = p.x + out.x * (p.r + held.r + 6);
      held.y = p.y + out.y * (p.r + held.r + 6);
      held.vx = out.x * 820;
      held.vy = out.y * 820;
      held.vz = 175;
      held.launched = true;
      held.thrown = true;
      held.brawlMergeEligible = true;
      held.charredTimer = 0.65;
      held.stunTimer = Math.max(held.stunTimer, 1.35);
      held.aiState = 'stun';
      held.aiTimer = held.stunTimer;
      held.hitFlashTimer = 0.22;
      p.grabbedEnemyId = null;
      p.grabHoldTimer = 0;
      p.action = 'idle';
      p.phase = 'none';
      p.iframeTimer = Math.max(p.iframeTimer, 0.56);
      p.squashX = 1.24;
      p.squashY = 0.8;
      events.push({ type: 'human_shield_block', x: held.x, y: held.y, dirX: out.x, dirY: out.y });
      return true;
    }
  }
  // 2. ☕ Hot-Drink Caffeine Shield (咖啡因护盾 — works even under no_heal Hard Pact!)
  if ((p.shieldCharges || 0) > 0) {
    p.shieldCharges -= 1;
    p.iframeTimer = Math.max(p.iframeTimer, 0.65);
    p.squashX = 1.22;
    p.squashY = 0.82;
    emitShockwave(state, p.x, p.y, 112, 0, 420, 0.65, -1, events, 0);
    events.push({ type: 'caffeine_shield_block', x: p.x, y: p.y });
    return true;
  }
  return false;
}

function hurtPlayerFromThreat(state, srcX, srcY, fallbackX, fallbackY, events) {
  const p = state.player;
  if (p.iframeTimer > 0) return;
  if (tryAbsorbHitWithShieldOrHuman(state, srcX, srcY, fallbackX, fallbackY, events)) return;
  p.iframeTimer = T.PLAYER_HURT_IFRAME_SEC;
  p.hurtFlashTimer = 0.16;
  const knock = normalize(p.x - srcX, p.y - srcY, fallbackX, fallbackY);
  p.vx = knock.x * 260;
  p.vy = knock.y * 260;
  p.squashX = 0.75;
  p.squashY = 1.28;
  clearCharge(p);
  if (p.grabbedEnemyId !== null || p.grabbedCrateId !== null) {
    dropGrabbedEnemy(state);
    p.action = 'idle';
    p.phase = 'none';
  }
  if (!state.godMode) {
    const minHp =
      state.stageType === 'train_car' || state.mode === 'tutorial' || state.mode === 'dojo' ? 1 : 0;
    const dmg = T.ENEMY_DAMAGE * (hasHardPact(state, 'double_dmg') ? 2 : 1);
    p.hp = Math.max(minHp, p.hp - dmg);
    state.damageTakenCount += 1;
    recordNearestHurtCodex(state, srcX, srcY);
  }
  state.comboCount = 0;
  state.comboDecayTimer = 0;

  events.push({ type: 'player_hurt', x: p.x, y: p.y, dirX: knock.x, dirY: knock.y });

  if (p.hp <= 0) {
    state.gameOver = true;
    state.victory = false;
    finalizeRunBill(state);
    state.screen = 'result';
    events.push({ type: 'game_over', x: p.x, y: p.y });
  }
}

function emitShockwave(state, x, y, radius, damage, kb, stunSec, excludeId, events, bossArmorDmg = 1) {
  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (!e.alive || e.grabbed || e.id === excludeId) continue;
    const sumR = radius + e.r;
    if (distSq(x, y, e.x, e.y) <= sumR * sumR) {
      const out = normalize(e.x - x, e.y - y, 1, 0);
      if (e.isBoss) {
        if (damage > 0) {
          applyBossDamage(state, e, damage, bossArmorDmg, out.x, out.y, kb, events);
        }
        continue;
      }
      breakEnemyShield(e, out.x, out.y, events);
      if (damage > 0 && !e.dying) {
        e.hp -= damage;
      }
      if (kb > 0) {
        e.vx = out.x * kb;
        e.vy = out.y * kb;
        e.vz = Math.max(e.vz, 115);
        e.launched = true;
      }
      e.stunTimer = Math.max(e.stunTimer, stunSec);
      e.aiState = 'stun';
      e.aiTimer = e.stunTimer;
      e.hitFlashTimer = 0.12;

      if (!e.dying && e.hp <= 0) {
        handleLethalHit(state, e, out.x, out.y, events);
      }
    }
  }
  events.push({ type: 'shockwave', x, y, radius });
}

function isBlockedByShield(enemy, attackOriginX, attackOriginY) {
  if (enemy.kind !== 'luggage_blocker' || enemy.shieldBroken || enemy.stunTimer > 0 || enemy.dying) {
    return false;
  }
  const fromEnemy = normalize(attackOriginX - enemy.x, attackOriginY - enemy.y, enemy.facingX, enemy.facingY);
  return fromEnemy.x * enemy.facingX + fromEnemy.y * enemy.facingY >= T.LUGGAGE_BLOCKER_SHIELD_COS;
}

function breakEnemyShield(enemy, dirX, dirY, events) {
  if (enemy.kind === 'luggage_blocker' && !enemy.shieldBroken) {
    enemy.shieldBroken = true;
    events.push({
      type: 'shield_break',
      x: enemy.x,
      y: enemy.y,
      dirX,
      dirY,
    });
  }
}

function finalizeFloorKO(state, enemy, dirX, dirY, events) {
  if (!enemy.alive) return;
  const count = enemy.ballCount || 1;
  recordRunKoTelemetry(state, enemy, false);
  enemy.alive = false;
  state.koCount += count;
  state.floorKoCount += count;
  if (state.stageType === 'train_car') {
    state.trainCarKills += count;
    state.repairBillYen += 35000 * count;
    const ballKinds = [enemy.kind, ...(enemy.ballMembers || []).map((m) => m.kind)];
    if (!state.trainCarDodgerCaught && (enemy.kind === 'golden_dodger' || ballKinds.includes('golden_dodger'))) {
      state.trainCarDodgerCaught = true;
      state.repairBillYen += 200000;
      addUltCharge(state, 100);
      events.push({ type: 'golden_dodger_caught', x: enemy.x, y: enemy.y });
    }
  }
  if (!enemy.ultSwept) {
    addUltCharge(state, T.ULT_GAIN_FLOOR_KO * count);
  }
  if (enemy.thrown && count >= 3) {
    events.push({ type: 'slam_dunk_door', x: enemy.x, y: enemy.y, dirX: state.doorSide || 1, count });
  }
  for (let k = 0; k < count; k++) {
    noteEnemyDefeatedForPerks(state);
  }
  if (enemy.kind === 'can_tosser') {
    addFloorZone(state, { kind: 'foam', x: enemy.x, y: enemy.y, r: 44 });
  } else if (enemy.kind === 'tour_guide') {
    // Priority kill payoff: knocking out the Tour Guide confuses & stuns all nearby rallied tourists!
    let lostCount = 0;
    for (let i = 0; i < state.enemies.length; i++) {
      const en = state.enemies[i];
      if (!en.alive || en.isBoss || en.grabbed || en.dying) continue;
      if (en.ralliedTimer > 0 && distSq(enemy.x, enemy.y, en.x, en.y) <= 380 * 380) {
        en.ralliedTimer = 0;
        en.stunTimer = Math.max(en.stunTimer, 1.6);
        en.aiState = 'stun';
        en.aiTimer = en.stunTimer;
        lostCount += 1;
      }
    }
    if (lostCount > 0) {
      events.push({ type: 'weather_callout', x: enemy.x, y: enemy.y - 20, text: `🚩 领队飞了!! 全团迷路眩晕 ×${lostCount}!`, color: '#00D1FF' });
    }
  } else if (enemy.kind === 'megaphone_caller') {
    // High-reward priority kill: exploding megaphone stuns nearby enemies & strips their rage buff!
    for (let i = 0; i < state.enemies.length; i++) {
      const en = state.enemies[i];
      if (en.alive && distSq(enemy.x, enemy.y, en.x, en.y) <= 260 * 260) {
        en.rallyBuffTimer = 0;
      }
    }
    emitShockwave(state, enemy.x, enemy.y, T.MEGAPHONE_DEATH_BLAST_RADIUS, 1, 420, 1.25, enemy.id, events, 1);
    events.push({ type: 'megaphone_pop', x: enemy.x, y: enemy.y });
  }
  events.push({
    type: 'enemy_ko',
    x: enemy.x,
    y: enemy.y,
    dirX,
    dirY,
    kind: enemy.kind,
    ballCount: count,
  });
}

function splitBrawlBall(state, leader) {
  if (!leader.ballMembers || leader.ballMembers.length === 0) return;
  const members = leader.ballMembers.slice();
  leader.ballMembers = [];
  leader.ballCount = 1;
  const leaderDef = ENEMY_DEFS[leader.kind] || ENEMY_DEFS.phone_walker;
  leader.r = leaderDef.r;
  leader.hp = clamp(leader.hp, 1, leaderDef.hp);
  leader.brawlMergeEligible = false;

  for (let i = 0; i < members.length; i++) {
    const m = members[i];
    if (m.linkedBuddy) continue; // Synthetic twin of linked_drunks untangles back into the duo without cloning!
    const ang = (i / members.length) * Math.PI * 2 + 0.5;
    const spawned = spawnEnemy(
      state,
      m.kind,
      leader.x + Math.cos(ang) * 28,
      leader.y + Math.sin(ang) * 28
    );
    spawned.hp = clamp(m.hp || 1, 1, spawned.maxHp);
    spawned.vx = Math.cos(ang) * 190;
    spawned.vy = Math.sin(ang) * 190;
    spawned.vz = 95;
    spawned.aiState = 'recovery';
    spawned.aiTimer = 0.42;
    spawned.attackCooldown = 0.85;
  }
}

// Overkill launch: high-knockback lethal hits turn the enemy into a 0.5s flying bowling projectile
// that can still chain into enemies, trigger props, and enter the right-side train door for 押込完了!
function handleLethalHit(state, enemy, dirX, dirY, events) {
  if (!enemy.alive) return;
  const spd = Math.hypot(enemy.vx, enemy.vy);
  if (!enemy.dying && spd >= T.OVERKILL_MIN_SPEED) {
    enemy.hp = 0;
    enemy.dying = true;
    enemy.dyingTimer = T.OVERKILL_FLIGHT_SEC;
    enemy.launched = true;
    enemy.aiState = 'stun';
    enemy.stunTimer = Math.max(enemy.stunTimer, T.OVERKILL_FLIGHT_SEC + 0.1);
    enemy.aiTimer = enemy.stunTimer;
    return;
  }
  finalizeFloorKO(state, enemy, dirX, dirY, events);
}

function recordTrainBoarding(state, y, events) {
  if (state.trainSwapTimer > 0) return;
  // Faulty Doors anomaly: active open doors grant DOUBLE boarding charge (2 Door KOs = instant 200% dispatch!)
  const inc = state.anomalyId === 'faulty_doors' ? 2 : 1;
  state.trainLoadCount += inc;
  if (state.trainLoadCount >= 4) {
    // 200% FULL CRAMMED TRAIN -> IMMEDIATE LIVE DISPATCH + PROMARE COLOR CLASH!
    const clutch = state.bellWarnTriggered;
    const overtime = state.anomalyId === 'overtime_rush';
    state.trainLoadCount = 0;
    state.dispatchedTrains += 1;
    state.trainSwapTimer = 1.15;
    state.trainDwellTimer = state.trainDwellMax;
    state.bellWarnTriggered = false;

    const baseRush = clutch ? (overtime ? 9.0 : 8.0) : 6.5;
    const rushSec = hasPerk(state, 'clash_dynamo') ? Math.max(baseRush, T.CLASH_DYNAMO_SEC) : baseRush;
    state.colorRushTimer = Math.max(state.colorRushTimer, rushSec);
    state.repairBillYen += clutch ? (overtime ? 200000 : 130000) : 80000;
    addUltCharge(state, clutch ? 40 : 30);

    if (clutch) {
      state.clutchDispatchCount += 1;
      state.player.dashCooldown = 0; // Instant dash reset reward for clutch last-5s dispatch!
      if (hasPerk(state, 'last_train_gambler')) {
        addUltCharge(state, 50);
        if (hasHardPact(state, 'no_heal')) {
          state.player.iframeTimer = Math.max(state.player.iframeTimer, 1.35);
          events.push({ type: 'zero_delay_overdrive', x: state.player.x, y: state.player.y });
        } else {
          healPlayer(state, 1, events);
        }
        queuePropDrop(state, 'crate', null, null, false);
        queuePropDrop(state, 'crate', null, null, false);
      }
    }

    // Rotate sealed maintenance door on every dispatch under faulty_doors anomaly!
    if (state.anomalyId === 'faulty_doors') {
      state.faultyBayIndex = (state.faultyBayIndex + 1 + (state.nextId % 2)) % 3;
    }

    // Door slam blast pushes nearby platform enemies away from the closing track barrier (respects doorSide!)
    for (let i = 0; i < state.enemies.length; i++) {
      const en = state.enemies[i];
      if (!en.alive || en.grabbed) continue;
      if (state.doorSide === -1) {
        if (en.x < T.WORLD_W - T.DOOR_ZONE_X + 110) {
          en.vx = Math.max(en.vx, 360);
          en.vz = Math.max(en.vz, 110);
          en.launched = true;
        }
      } else if (en.x > T.DOOR_ZONE_X - 110) {
        en.vx = Math.min(en.vx, -360);
        en.vz = Math.max(en.vz, 110);
        en.launched = true;
      }
    }

    // Drop 1 free bonus beer crate onto the platform to celebrate the dispatch!
    if (state.crates.length < (state.anomalyId === 'beer_delivery' ? 6 : 4)) {
      queuePropDrop(state, 'crate', null, null, false);
    }

    events.push({
      type: 'train_dispatch',
      x: state.doorSide === -1 ? T.WORLD_W - T.DOOR_ZONE_X : T.DOOR_ZONE_X,
      y: y || T.WORLD_H * 0.5,
      count: state.dispatchedTrains,
      clutch,
      rushSec,
    });
  }
}

function triggerDoorKO(state, enemy, events) {
  if (!enemy.alive) return;
  const count = enemy.ballCount || 1;
  const ballKinds = [enemy.kind, ...(enemy.ballMembers || []).map((m) => m.kind)];
  enemy.alive = false;
  state.koCount += count;
  state.doorKoCount += count;
  addCombo(state, count * 3);

  if (!enemy.ultSwept) {
    const baseUltGain = hasPerk(state, 'emergency_bell')
      ? T.ULT_GAIN_DOOR_KO * 1.5
      : T.ULT_GAIN_DOOR_KO;
    addUltCharge(state, baseUltGain * (1 + (count - 1) * 0.55));
  }

  // Every 5 (or 6 under thin_uniform pact) Door KOs restores 1 HP (+1 extra progress for Brawl-Balls with 连环滚球手)
  const healEvery = hasHardPact(state, 'thin_uniform') ? T.DOOR_KO_HEAL_EVERY + 1 : T.DOOR_KO_HEAL_EVERY;
  state.doorHealProgress += count + (count >= 2 && hasPerk(state, 'brawl_magnet') ? 1 : 0);
  while (state.doorHealProgress >= healEvery) {
    state.doorHealProgress -= healEvery;
    healPlayer(state, 1, events);
  }
  // Maple Festival (Hakone): Final-5s boarding pays 250% Onsen bonus bill & extra ult!
  if (state.anomalyId === 'maple_festival' && state.bellWarnTriggered) {
    state.repairBillYen += 120000 * count;
    addUltCharge(state, 18 * count);
    events.push({ type: 'weather_callout', x: enemy.x, y: enemy.y, text: '🍁 秘汤特快 250%!!', color: '#E63946' });
  }

  // Overtime Rush anomaly: boarding during closing bell pays +¥80,000 bonus & extends Color Clash!
  if (state.anomalyId === 'overtime_rush' && state.bellWarnTriggered) {
    state.repairBillYen += 80000 * count;
    state.colorRushTimer = Math.min(9.5, Math.max(state.colorRushTimer, 2.5) + 1.5);
  }

  if (enemy.thrown && count >= 3) {
    events.push({ type: 'slam_dunk_door', x: enemy.x, y: enemy.y, dirX: state.doorSide || 1, count });
  }
  for (let k = 0; k < count; k++) {
    noteEnemyDefeatedForPerks(state);
  }

  const doorEdgeX = state.doorSide === -1 ? T.WORLD_W - T.DOOR_ZONE_X : T.DOOR_ZONE_X;
  const inwardDir = state.doorSide === -1 ? 1 : -1;
  if (hasPerk(state, 'can_barrage')) {
    spawnCanBarrage(state, doorEdgeX + inwardDir * 18, enemy.y, inwardDir, 0);
  }
  if (ballKinds.includes('tour_guide')) {
    const popX = doorEdgeX + inwardDir * 24;
    let lostCount = 0;
    for (let i = 0; i < state.enemies.length; i++) {
      const en = state.enemies[i];
      if (!en.alive || en.isBoss || en.grabbed || en.dying) continue;
      if (en.ralliedTimer > 0 && distSq(popX, enemy.y, en.x, en.y) <= 420 * 420) {
        en.ralliedTimer = 0;
        en.stunTimer = Math.max(en.stunTimer, 1.6);
        en.aiState = 'stun';
        en.aiTimer = en.stunTimer;
        lostCount += 1;
      }
    }
    if (lostCount > 0) {
      events.push({ type: 'weather_callout', x: popX, y: enemy.y - 20, text: `🚩 领队塞门!! 全团迷路眩晕 ×${lostCount}!`, color: '#00D1FF' });
    }
  }
  if (ballKinds.includes('megaphone_caller')) {
    const popX = doorEdgeX + inwardDir * 24;
    for (let i = 0; i < state.enemies.length; i++) {
      const en = state.enemies[i];
      if (en.alive && distSq(popX, enemy.y, en.x, en.y) <= 280 * 280) {
        en.rallyBuffTimer = 0;
      }
    }
    emitShockwave(state, popX, enemy.y, T.MEGAPHONE_DEATH_BLAST_RADIUS, 1, 420, 1.25, enemy.id, events, 1);
    events.push({ type: 'megaphone_pop', x: popX, y: enemy.y });
  }
  triggerNearbyDebrisChain(state, doorEdgeX + inwardDir * 24, enemy.y, events);

  if (state.stageType === 'train_car') {
    state.trainCarKills += count;
    state.repairBillYen += 55000 * count;
    if (enemy.kind === 'golden_dodger' || ballKinds.includes('golden_dodger')) {
      state.trainCarDodgerCaught = true;
      state.repairBillYen += 300000;
      addUltCharge(state, 100);
      events.push({ type: 'golden_dodger_caught', x: T.TRAIN_CAR_MAX_X, y: enemy.y });
    }
    events.push({
      type: 'gangway_ko',
      x: T.TRAIN_CAR_MAX_X,
      y: enemy.y,
      kind: enemy.kind,
      ballCount: count,
      combo: state.comboCount,
    });
    return;
  }

  events.push({
    type: 'door_ko',
    x: doorEdgeX,
    y: enemy.y,
    leftSide: state.doorSide === -1,
    kind: enemy.kind,
    ballCount: count,
    ballKinds,
    combo: state.comboCount,
  });
  recordRunKoTelemetry(state, enemy, true);

  // Dunking a ×2/×3/×4 Brawl-Ball boards ALL absorbed passengers at once (×4 = instant 200% dispatch!!)
  for (let k = 0; k < count; k++) {
    recordTrainBoarding(state, enemy.y, events);
  }
}

function circleIntersectsAABB(cx, cy, r, bx, by, hw, hh) {
  const closestX = clamp(cx, bx - hw, bx + hw);
  const closestY = clamp(cy, by - hh, by + hh);
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy <= r * r;
}

function separateCircleFromAABB(ent, bx, by, hw, hh) {
  const closestX = clamp(ent.x, bx - hw, bx + hw);
  const closestY = clamp(ent.y, by - hh, by + hh);
  const dx = ent.x - closestX;
  const dy = ent.y - closestY;
  const d2 = dx * dx + dy * dy;
  if (d2 >= ent.r * ent.r) return false;

  if (d2 > 1e-6) {
    const d = Math.sqrt(d2);
    const push = ent.r - d;
    ent.x += (dx / d) * push;
    ent.y += (dy / d) * push;
  } else {
    const ox = hw + ent.r - Math.abs(ent.x - bx);
    const oy = hh + ent.r - Math.abs(ent.y - by);
    if (ox < oy) {
      ent.x += ent.x < bx ? -ox : ox;
    } else {
      ent.y += ent.y < by ? -oy : oy;
    }
  }
  return true;
}

function triggerCrate(state, crate, dirX, dirY, events, byPlayer = true) {
  if (!crate.alive || crate.triggered) return;
  crate.triggered = true;
  crate.fuseTimer = T.CRATE_CHAIN_DELAY_SEC;
  state.pendingExplosions.push({
    crateId: crate.id,
    timer: T.CRATE_CHAIN_DELAY_SEC,
    dirX,
    dirY,
    byPlayer,
  });
  events.push({ type: 'crate_fuse', x: crate.x, y: crate.y });
}

function damageOrToppleVending(state, vm, dirX, dirY, forceTopple, events) {
  if (!vm.alive) return;
  const dir = normalize(dirX, dirY, 1, 0);

  if (!forceTopple && vm.hp > 1) {
    vm.hp -= 1;
    vm.hitFlashTimer = 0.12;
    vm.shakeTimer = 0.16;
    events.push({
      type: 'vending_dent',
      x: vm.x,
      y: vm.y,
      dirX: dir.x,
      dirY: dir.y,
    });
    return;
  }

  vm.alive = false;
  state.repairBillYen += T.VENDING_BILL_YEN;
  addUltCharge(state, T.ULT_GAIN_PROP);
  onPropDestroyedPerks(state, vm.x, vm.y, events);
  triggerNearbyDebrisChain(state, vm.x, vm.y, events);

  if (vm.isHotDrink && state.pickups) {
    state.pickups.push({
      id: state.nextId++,
      kind: 'hot_coffee',
      x: vm.x,
      y: vm.y,
      r: 18,
      life: 16.0,
      bobPhase: 0,
    });
  }

  if (hasPerk(state, 'can_barrage')) {
    spawnCanBarrage(state, vm.x + dir.x * 24, vm.y + dir.y * 24, dir.x, dir.y);
  }

  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (!e.alive || e.grabbed) continue;
    const vx = e.x - vm.x;
    const vy = e.y - vm.y;
    const proj = vx * dir.x + vy * dir.y;
    const perp = Math.abs(vx * -dir.y + vy * dir.x);
    if (proj >= -16 && proj <= T.VENDING_CRUSH_LENGTH + e.r && perp <= T.VENDING_CRUSH_HALF_W + e.r) {
      if (e.isBoss) {
        applyBossDamage(state, e, T.VENDING_CRUSH_DAMAGE, 4, dir.x, dir.y, T.VENDING_CRUSH_KNOCKBACK, events);
        addCombo(state, 2);
        continue;
      }
      breakEnemyShield(e, dir.x, dir.y, events);
      if (!e.dying) e.hp -= T.VENDING_CRUSH_DAMAGE;
      e.vx = dir.x * T.VENDING_CRUSH_KNOCKBACK;
      e.vy = dir.y * T.VENDING_CRUSH_KNOCKBACK;
      e.vz = 125;
      e.launched = true;
      e.thrown = false;
      e.stunTimer = Math.max(e.stunTimer, T.VENDING_CRUSH_STUN_SEC);
      e.aiState = 'stun';
      e.aiTimer = e.stunTimer;
      e.hitFlashTimer = 0.16;
      e.squashX = 1.48;
      e.squashY = 0.56;
      addCombo(state, 1);

      if (!e.dying && e.hp <= 0) {
        handleLethalHit(state, e, dir.x, dir.y, events);
      }
    }
  }

  for (let i = 0; i < state.crates.length; i++) {
    const c = state.crates[i];
    if (!c.alive || c.triggered) continue;
    const vx = c.x - vm.x;
    const vy = c.y - vm.y;
    const proj = vx * dir.x + vy * dir.y;
    const perp = Math.abs(vx * -dir.y + vy * dir.x);
    if (proj >= -10 && proj <= T.VENDING_CRUSH_LENGTH + c.r && perp <= T.VENDING_CRUSH_HALF_W + c.r) {
      triggerCrate(state, c, dir.x, dir.y, events);
    }
  }
  for (let i = 0; i < state.glassGates.length; i++) {
    const g = state.glassGates[i];
    if (!g.alive) continue;
    const vx = g.x - vm.x;
    const vy = g.y - vm.y;
    const proj = vx * dir.x + vy * dir.y;
    const perp = Math.abs(vx * -dir.y + vy * dir.x);
    if (proj >= -10 && proj <= T.VENDING_CRUSH_LENGTH + g.hh && perp <= T.VENDING_CRUSH_HALF_W + g.hh) {
      shatterGlassGate(state, g, dir.x, dir.y, events);
    }
  }

  const laneSteps = [68, 132];
  for (let k = 0; k < laneSteps.length; k++) {
    const lx = clamp(vm.x + dir.x * laneSteps[k], T.WALL_PAD + 34, T.DOOR_ZONE_X - 34);
    const ly = clamp(vm.y + dir.y * laneSteps[k], T.TOP_HUD_H + 34, T.WORLD_H - T.WALL_PAD - 34);
    addFloorZone(state, {
      kind: 'cans',
      x: lx,
      y: ly,
      r: T.VENDING_CAN_RADIUS,
      dirX: dir.x,
      dirY: dir.y,
    });
  }

  events.push({
    type: 'vending_topple',
    x: vm.x,
    y: vm.y,
    dirX: dir.x,
    dirY: dir.y,
  });
}

function shatterGlassGate(state, gate, dirX, dirY, events, byPlayer = true) {
  if (!gate.alive) return;
  const dir = normalize(dirX, dirY, 1, 0);

  gate.alive = false;
  state.repairBillYen += T.GLASS_BILL_YEN;
  if (byPlayer) {
    addUltCharge(state, T.ULT_GAIN_PROP);
    onPropDestroyedPerks(state, gate.x, gate.y, events);
    triggerNearbyDebrisChain(state, gate.x, gate.y, events);
  }

  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (!e.alive || e.grabbed) continue;
    const toE = normalize(e.x - gate.x, e.y - gate.y, dir.x, dir.y);
    const inCone =
      toE.len <= (byPlayer ? T.GLASS_FAN_RANGE : 54) + e.r &&
      (toE.len <= 44 || toE.x * dir.x + toE.y * dir.y >= T.GLASS_FAN_COS);
    if (inCone) {
      if (e.isBoss) {
        if (byPlayer) {
          applyBossDamage(state, e, T.GLASS_FAN_DAMAGE, 2, toE.x, toE.y, T.GLASS_FAN_KNOCKBACK, events);
          addCombo(state, 1);
        }
        continue;
      }
      if (byPlayer) breakEnemyShield(e, toE.x, toE.y, events);
      if (!e.dying) e.hp -= byPlayer ? T.GLASS_FAN_DAMAGE : 1;
      e.vx = toE.x * (byPlayer ? T.GLASS_FAN_KNOCKBACK : 180);
      e.vy = toE.y * (byPlayer ? T.GLASS_FAN_KNOCKBACK : 180);
      e.vz = byPlayer ? 95 : 40;
      if (byPlayer) e.launched = true;
      e.thrown = false;
      e.stunTimer = Math.max(e.stunTimer, byPlayer ? T.GLASS_FAN_STUN_SEC : 0.45);
      e.aiState = 'stun';
      e.aiTimer = e.stunTimer;
      e.hitFlashTimer = 0.14;
      e.squashX = 1.24;
      e.squashY = 0.78;
      if (byPlayer) addCombo(state, 1);

      if (!e.dying && e.hp <= 0) {
        handleLethalHit(state, e, toE.x, toE.y, events);
      }
    }
  }

  if (byPlayer) {
    for (let i = 0; i < state.crates.length; i++) {
      const c = state.crates[i];
      if (!c.alive || c.triggered) continue;
      const toC = normalize(c.x - gate.x, c.y - gate.y, dir.x, dir.y);
      if (toC.len <= T.GLASS_FAN_RANGE + c.r && toC.x * dir.x + toC.y * dir.y >= T.GLASS_FAN_COS) {
        triggerCrate(state, c, toC.x, toC.y, events, true);
      }
    }
  }

  const gx = clamp(gate.x + dir.x * 36, T.WALL_PAD + 40, T.DOOR_ZONE_X - 40);
  const gy = clamp(gate.y + dir.y * 36, T.TOP_HUD_H + 40, T.WORLD_H - T.WALL_PAD - 40);
  addFloorZone(state, {
    kind: 'glass',
    x: gx,
    y: gy,
    r: T.GLASS_HAZARD_RADIUS,
    dirX: dir.x,
    dirY: dir.y,
  });

  events.push({
    type: 'glass_shatter',
    x: gate.x,
    y: gate.y,
    dirX: dir.x,
    dirY: dir.y,
  });
}

function startUltOverdrive(state, events) {
  const p = state.player;
  if (p.ultCharge < T.ULT_MAX_CHARGE || state.ultSweep) return;

  if (p.grabbedEnemyId !== null || p.grabbedCrateId !== null) {
    dropGrabbedEnemy(state);
  }
  clearCharge(p);

  p.ultCharge = hasPerk(state, 'emergency_bell') ? 25 : 0;
  state.ultGainLockTimer = 1.7; // Prevent Ult sweep kills/door-KOs/props from self-refueling infinite Ult!
  p.action = 'idle';
  p.phase = 'none';
  p.phaseTimer = 0;
  p.bufferedAction = null;
  p.bufferTimer = 0;
  p.iframeTimer = Math.max(p.iframeTimer, T.ULT_IFRAME_SEC);
  p.squashX = 1.3;
  p.squashY = 0.72;
  state.colorRushTimer = Math.max(state.colorRushTimer, 5.5);

  const sweepDir = state.stageType === 'platform' && state.doorSide === -1 ? -1 : 1;
  const startX = sweepDir === -1 ? T.WORLD_W - T.WALL_PAD + 10 : T.WALL_PAD - 10;
  state.ultSweep = {
    active: true,
    dir: sweepDir,
    x: startX,
    prevX: startX,
    timer: 0,
    duration: T.ULT_SWEEP_SEC,
    hitIds: new Set(),
  };

  events.push({
    type: 'ult_activate',
    x: p.x,
    y: p.y,
  });
}

function updateUltSweep(state, dt, events) {
  const sweep = state.ultSweep;
  if (!sweep || !sweep.active) return;

  sweep.timer += dt;
  const progress = clamp(sweep.timer / sweep.duration, 0, 1);
  const sweepDir = sweep.dir || 1;
  const arena = getArenaRect(state);
  const startX = sweepDir === -1 ? arena.maxX + 10 : arena.minX - 10;
  const endX = sweepDir === -1 ? arena.doorX - 16 : arena.doorX + 16;

  sweep.prevX = sweep.x;
  sweep.x = startX + (endX - startX) * progress;

  const bandLeft = Math.min(sweep.x, sweep.prevX) - 28;
  const bandRight = Math.max(sweep.x, sweep.prevX) + 28;

  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (!e.alive || sweep.hitIds.has(e.id)) continue;
    if (e.x >= bandLeft && e.x <= bandRight) {
      sweep.hitIds.add(e.id);
      if (e.isBoss) {
        const armBreak = Math.max(1, e.armor);
        applyBossDamage(state, e, T.ULT_DAMAGE + 2, armBreak, sweepDir, 0, T.ULT_LAUNCH_SPEED, events);
        addCombo(state, 2);
        events.push({ type: 'ult_hit', x: e.x, y: e.y });
        continue;
      }
      if (e.grabbed) dropGrabbedEnemy(state);
      breakEnemyShield(e, sweepDir, 0, events);

      e.hp = Math.max(1, e.hp - T.ULT_DAMAGE);
      const midY = T.TOP_HUD_H + (T.WORLD_H - T.WALL_PAD - T.TOP_HUD_H) * 0.5;
      const centerBiasY = clamp((midY - e.y) * 0.3, -140, 140);
      e.vx = sweepDir * T.ULT_LAUNCH_SPEED;
      e.vy = centerBiasY;
      e.vz = 230;
      e.launched = true;
      e.thrown = true;
      e.ultSwept = true;
      e.stunTimer = Math.max(e.stunTimer, 1.3);
      e.aiState = 'stun';
      e.aiTimer = e.stunTimer;
      e.hitFlashTimer = 0.16;
      e.squashX = 1.38;
      e.squashY = 0.72;
      addCombo(state, 1);

      events.push({ type: 'ult_hit', x: e.x, y: e.y });
    }
  }

  for (let i = 0; i < state.crates.length; i++) {
    const c = state.crates[i];
    if (!c.alive || c.triggered || sweep.hitIds.has(c.id)) continue;
    if (c.x >= bandLeft && c.x <= bandRight) {
      sweep.hitIds.add(c.id);
      triggerCrate(state, c, 1, 0, events);
    }
  }
  for (let i = 0; i < state.vendingMachines.length; i++) {
    const vm = state.vendingMachines[i];
    if (!vm.alive || sweep.hitIds.has(vm.id)) continue;
    if (vm.x >= bandLeft && vm.x <= bandRight) {
      sweep.hitIds.add(vm.id);
      damageOrToppleVending(state, vm, 1, 0, true, events);
    }
  }
  for (let i = 0; i < state.glassGates.length; i++) {
    const g = state.glassGates[i];
    if (!g.alive || sweep.hitIds.has(g.id)) continue;
    if (g.x >= bandLeft && g.x <= bandRight) {
      sweep.hitIds.add(g.id);
      shatterGlassGate(state, g, 1, 0, events);
    }
  }

  if (sweep.timer >= sweep.duration) {
    state.ultSweep = null;
  }
}

function isPointNearRay(px, py, ox, oy, dx, dy, maxLen, halfWidth) {
  const vx = px - ox;
  const vy = py - oy;
  const proj = vx * dx + vy * dy;
  if (proj < -16 || proj > maxLen) return false;
  const perp = Math.abs(vx * -dy + vy * dx);
  return perp <= halfWidth;
}

function hasImminentEnemyThreat(state) {
  const p = state.player;
  // Incoming hostile boss projectiles (suitcases / boomerang briefcase) always prioritize Parry!
  const projR = hasPerk(state, 'barehand_catch') ? 205 : 155;
  for (let i = 0; i < state.projectiles.length; i++) {
    const pr = state.projectiles[i];
    if (!pr.hostile) continue;
    if (distSq(p.x, p.y, pr.x, pr.y) <= projR * projR) {
      return true;
    }
  }
  if (state.hakoneTerrain && state.hakoneTerrain.onsenWave) {
    const w = state.hakoneTerrain.onsenWave;
    if (Math.abs(p.x - w.x) <= w.halfW + p.r + 120) return true;
  }
  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (!e.alive || e.dying) continue;
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const d = Math.hypot(dx, dy);

    if (e.aiState === 'attack') {
      const threatExtra = e.kind === 'backpack_spinner' ? T.BACKPACK_SPINNER_SPIN_RADIUS : e.r;
      if (d <= T.PARRY_THREAT_RADIUS + threatExtra) return true;
      if (
        (e.kind === 'door_rusher' ||
          e.kind === 'shoulder_checker' ||
          e.kind === 'yukata_curler' ||
          (e.kind === 'tour_guide' && e.tourAttackKind === 'flag_poke') ||
          e.isEkidenBoss ||
          (e.isOkamiBoss && e.bossAttackKind === 'towel_whip') ||
          (e.isMidBoss && (e.bossAttackKind === 'zigzag' || e.bossAttackKind === 'iaido_lunge')) ||
          (e.isChampagneBoss && e.bossAttackKind === 'trolley_drift') ||
          (e.isBoss && !e.isMidBoss && !e.isChampagneBoss && !e.isOkamiBoss && e.bossAttackKind === 'charge')) &&
        isPointNearRay(p.x, p.y, e.x, e.y, e.attackDirX, e.attackDirY, 360, p.r + e.r + 36)
      ) {
        return true;
      }
    } else if (e.aiState === 'windup' && e.aiTimer <= T.PARRY_THREAT_TIME_SEC) {
      if ((e.kind === 'phone_walker' || e.kind === 'linked_drunks' || e.kind === 'grumpy_ojisan' || e.kind === 'selfie_tourist') && d <= 175) return true;
      if (e.kind === 'luggage_blocker' && d <= 155) return true;
      if ((e.kind === 'flash_streamer' || e.kind === 'tripod_railfan') && d <= T.FLASH_CONE_RANGE + 26) return true;
      if (e.kind === 'backpack_spinner' && d <= T.BACKPACK_SPINNER_SPIN_RADIUS + p.r + 34) return true;
      if (e.isOkamiBoss && e.bossAttackKind === 'tub_slam' && d <= 176) return true;
      if (
        (e.kind === 'door_rusher' ||
          e.kind === 'shoulder_checker' ||
          e.kind === 'yukata_curler' ||
          (e.kind === 'tour_guide' && e.tourAttackKind === 'flag_poke') ||
          e.isEkidenBoss ||
          (e.isOkamiBoss && e.bossAttackKind === 'towel_whip') ||
          (e.isMidBoss && (e.bossAttackKind === 'zigzag' || e.bossAttackKind === 'iaido_lunge')) ||
          (e.isChampagneBoss && e.bossAttackKind === 'trolley_drift') ||
          (e.isBoss && !e.isMidBoss && !e.isChampagneBoss && !e.isOkamiBoss && e.bossAttackKind === 'charge')) &&
        isPointNearRay(p.x, p.y, e.x, e.y, e.attackDirX, e.attackDirY, 440, p.r + e.r + 36)
      ) {
        return true;
      }
    }
  }
  return false;
}

function hasCloseGrabInterruptThreat(state) {
  const p = state.player;
  // Tight close-range check for Grab-vs-Parry priority so distant windups never steal Right-Click
  // when the player is standing right on top of a Brawl Ball or stunned enemy!
  for (let i = 0; i < state.projectiles.length; i++) {
    const pr = state.projectiles[i];
    if (!pr.hostile) continue;
    if (distSq(p.x, p.y, pr.x, pr.y) <= 116 * 116) return true;
  }
  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (!e.alive || e.dying || e.grabbed) continue;
    const d = Math.hypot(p.x - e.x, p.y - e.y);
    if (e.aiState === 'attack' && !e.attackHitPlayer) {
      const threatExtra = e.kind === 'backpack_spinner' ? T.BACKPACK_SPINNER_SPIN_RADIUS : e.r;
      if (d <= 96 + threatExtra) return true;
    } else if (e.aiState === 'windup' && e.aiTimer <= 0.16 && d <= 104 + e.r) {
      return true;
    }
  }
  return false;
}

function findGrabbableTarget(state) {
  const p = state.player;
  const badgeRangeMult = state.equippedBadge === 'white_gloves_pro' ? 1.25 : 1.0;
  const range = (hasPerk(state, 'iron_collar') ? T.GRAB_RANGE + 34 : T.GRAB_RANGE + 8) * badgeRangeMult;
  let bestEnemy = null;
  let bestScore = Infinity;
  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (!e.alive || e.isBoss || e.grabbed) continue;
    const isBrawlBall = (e.ballCount || 1) >= 2;
    // Allow grabbing stunned non-dying enemies OR any rolling/dying Brawl Ball (x2..x4) for Slam Dunk!
    if (!isBrawlBall && (e.dying || e.stunTimer <= 0)) continue;
    const maxR = range + e.r + (isBrawlBall ? 18 : 0);
    const d2 = distSq(p.x, p.y, e.x, e.y);
    if (d2 <= maxR * maxR) {
      // Strongly prefer Brawl Balls when overlapping with single stunned enemies
      const score = isBrawlBall ? d2 * 0.35 : d2;
      if (score < bestScore) {
        bestScore = score;
        bestEnemy = e;
      }
    }
  }
  if (bestEnemy) {
    return { kind: 'enemy', entity: bestEnemy };
  }

  // Perk: 随手拎筐 (Right-click can hoist nearby beer crates as grenades!)
  if (hasPerk(state, 'restock_drop')) {
    let bestCrate = null;
    let bestCrateD2 = Infinity;
    const crateRange = range + 14;
    for (let i = 0; i < state.crates.length; i++) {
      const c = state.crates[i];
      if (!c.alive || c.triggered || c.flying || c.grabbed) continue;
      const maxR = crateRange + c.r;
      const d2 = distSq(p.x, p.y, c.x, c.y);
      if (d2 <= maxR * maxR && d2 < bestCrateD2) {
        bestCrateD2 = d2;
        bestCrate = c;
      }
    }
    if (bestCrate) {
      return { kind: 'crate', entity: bestCrate };
    }
  }

  return null;
}

function setBuffer(player, actionName) {
  player.bufferedAction = actionName;
  player.bufferTimer = T.INPUT_BUFFER_SEC;
}

function clearCharge(player) {
  player.chargeHoldTimer = 0;
  player.isChargingVisual = false;
  player.chargeMinNotified = false;
  player.chargeFullNotified = false;
}

function startLightAttack(state, events) {
  const p = state.player;
  if (p.comboWindowTimer > 0) {
    p.comboStep = (p.comboStep + 1) % 3;
  } else {
    p.comboStep = 0;
  }
  p.comboWindowTimer = 0;
  clearCharge(p);

  let dirX = p.aimX;
  let dirY = p.aimY;
  let bestD = T.LIGHT_ASSIST_DIST;
  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (!e.alive || e.dying) continue;
    const toE = normalize(e.x - p.x, e.y - p.y, dirX, dirY);
    if (toE.len <= bestD && toE.x * p.aimX + toE.y * p.aimY >= T.LIGHT_ASSIST_COS) {
      bestD = toE.len;
      dirX = toE.x;
      dirY = toE.y;
    }
  }

  p.action = 'light';
  p.phase = 'startup';
  p.phaseTimer = 0;
  p.actionDirX = dirX;
  p.actionDirY = dirY;
  p.lungeApplied = false;
  p.palmWaveFired = false;
  p.demoBlastFired = false;
  p.attackHitIds.clear();
  p.squashX = 0.88;
  p.squashY = 1.14;

  events.push({
    type: 'light_swing',
    step: p.comboStep,
    boosted: p.dashBoostTimer > 0,
    x: p.x,
    y: p.y,
    dirX,
    dirY,
  });
}

function startHeavyAttack(state, events) {
  const p = state.player;
  p.comboStep = 0;
  p.comboWindowTimer = 0;
  clearCharge(p);

  p.action = 'heavy';
  p.phase = 'startup';
  p.phaseTimer = 0;
  p.actionDirX = p.aimX;
  p.actionDirY = p.aimY;
  p.lungeApplied = false;
  p.palmWaveFired = false;
  p.demoBlastFired = false;
  p.attackHitIds.clear();
  p.squashX = 1.24;
  p.squashY = 0.8;

  events.push({
    type: 'heavy_swing',
    full: p.heavyChargeRatio >= 0.99,
    x: p.x,
    y: p.y,
    dirX: p.actionDirX,
    dirY: p.actionDirY,
  });
}

function getGrabbedEnemy(state) {
  const id = state.player.grabbedEnemyId;
  if (id === null) return null;
  return state.enemies.find((en) => en.id === id && en.alive) || null;
}

function getGrabbedCrate(state) {
  const id = state.player.grabbedCrateId;
  if (id === null) return null;
  return state.crates.find((c) => c.id === id && c.alive) || null;
}

function dropGrabbedEnemy(state) {
  const p = state.player;
  const held = getGrabbedEnemy(state);
  if (held) {
    held.grabbed = false;
    held.vz = Math.max(held.vz, 60);
    held.stunTimer = Math.max(held.stunTimer, 0.55);
    held.aiState = 'stun';
    held.aiTimer = held.stunTimer;
  }
  const heldCrate = getGrabbedCrate(state);
  if (heldCrate) {
    heldCrate.grabbed = false;
    heldCrate.z = 0;
    heldCrate.vz = 0;
  }
  p.grabbedEnemyId = null;
  p.grabbedCrateId = null;
  p.grabHoldTimer = 0;
}

function releaseGrabThrow(state, events) {
  const p = state.player;
  const heldEnemy = getGrabbedEnemy(state);
  const heldCrate = getGrabbedCrate(state);
  p.grabbedEnemyId = null;
  p.grabbedCrateId = null;
  p.grabHoldTimer = 0;

  if (!heldEnemy && !heldCrate) {
    p.action = 'idle';
    p.phase = 'none';
    p.phaseTimer = 0;
    return;
  }

  const dirX = p.aimX;
  const dirY = p.aimY;

  if (heldCrate) {
    heldCrate.x = clamp(p.x + dirX * T.GRAB_HOLD_DIST, T.WALL_PAD + heldCrate.r, T.DOOR_ZONE_X - heldCrate.r - 2);
    heldCrate.y = clamp(p.y + dirY * T.GRAB_HOLD_DIST, T.TOP_HUD_H + heldCrate.r, T.WORLD_H - T.WALL_PAD - heldCrate.r);
    heldCrate.thrownByGrab = true;
    const crateThrowSpd = hasPerk(state, 'iron_collar') ? T.CRATE_THROW_SPEED * 1.25 : T.CRATE_THROW_SPEED;
    launchCrateProjectile(state, heldCrate, dirX, dirY, crateThrowSpd, events);

    p.action = 'grab_throw';
    p.phase = 'recovery';
    p.phaseTimer = 0;
    p.actionDirX = dirX;
    p.actionDirY = dirY;
    p.vx = dirX * 140;
    p.vy = dirY * 140;
    p.squashX = 1.26;
    p.squashY = 0.78;
    addCombo(state, 1);
    return;
  }

  const isYukataCurler = heldEnemy.kind === 'yukata_curler';
  const badgeGrabBoost = state.equippedBadge === 'white_gloves_pro' ? 1.2 : 1.0;
  const throwSpeed =
    (hasPerk(state, 'iron_collar') ? T.GRAB_THROW_SPEED * 1.25 : T.GRAB_THROW_SPEED) *
    (isYukataCurler ? 1.22 : 1.0) *
    badgeGrabBoost;

  heldEnemy.grabbed = false;
  const arena = getArenaRect(state);
  heldEnemy.x = clamp(p.x + dirX * T.GRAB_HOLD_DIST, arena.minX + heldEnemy.r, arena.maxX - heldEnemy.r - 2);
  heldEnemy.y = clamp(p.y + dirY * T.GRAB_HOLD_DIST, arena.minY + heldEnemy.r, arena.maxY - heldEnemy.r);
  heldEnemy.vx = dirX * throwSpeed;
  heldEnemy.vy = dirY * throwSpeed;
  heldEnemy.vz = 175;
  heldEnemy.launched = true;
  heldEnemy.thrown = true;
  heldEnemy.brawlMergeEligible =
    isYukataCurler || (heldEnemy.ballCount || 1) >= 2 || hasPerk(state, 'brawl_magnet');
  if (isYukataCurler) {
    heldEnemy.curlerBlue = true;
    events.push({ type: 'weather_callout', x: heldEnemy.x, y: heldEnemy.y - 24, text: '🥌 人肉冰壶连撞!!', color: '#00D1FF' });
  } else if (heldEnemy.kind === 'onsen_monkey') {
    heldEnemy.grabSpecial = 'monkey_splash';
  } else if (heldEnemy.kind === 'flash_streamer' || heldEnemy.kind === 'can_tosser') {
    heldEnemy.grabSpecial = 'flash_pop';
  }
  heldEnemy.parried = false;
  heldEnemy.stunTimer = Math.max(heldEnemy.stunTimer, T.GRAB_THROW_STUN_SEC);
  heldEnemy.aiState = 'stun';
  heldEnemy.aiTimer = heldEnemy.stunTimer;
  heldEnemy.hitFlashTimer = 0.1;
  heldEnemy.squashX = 1.32;
  heldEnemy.squashY = 0.72;

  p.action = 'grab_throw';
  p.phase = 'recovery';
  p.phaseTimer = 0;
  p.actionDirX = dirX;
  p.actionDirY = dirY;
  p.vx = dirX * 150;
  p.vy = dirY * 150;
  p.squashX = 1.26;
  p.squashY = 0.78;

  addCombo(state, 1);
  events.push({
    type: 'grab_throw',
    x: heldEnemy.x,
    y: heldEnemy.y,
    dirX,
    dirY,
  });
}

function startDash(state, moveX, moveY, events) {
  const p = state.player;
  clearCharge(p);
  if (p.grabbedEnemyId !== null || p.grabbedCrateId !== null) {
    dropGrabbedEnemy(state);
  }

  const dir =
    moveX !== 0 || moveY !== 0
      ? normalize(moveX, moveY, p.aimX, p.aimY)
      : { x: p.aimX, y: p.aimY };

  const narrow = hasHardPact(state, 'narrow_window');
  const cdMult = (hasPerk(state, 'express_transfer') ? 0.65 : 1.0) * (narrow ? 1.35 : 1.0);

  p.action = 'dash';
  p.phase = 'active';
  p.phaseTimer = 0;
  p.dashHitIds.clear();
  if (hasPerk(state, 'fusion_phantom_ram')) {
    p.parryHitIds.clear();
    p.parryPulseDone = false;
  }
  p.actionDirX = dir.x;
  p.actionDirY = dir.y;
  const omamoriDashMult = state.equippedBadge === 'hakone_omamori' ? 0.85 : 1.0;
  p.dashCooldown = T.DASH_COOLDOWN_SEC * cdMult * omamoriDashMult;
  p.iframeTimer = Math.max(p.iframeTimer, T.DASH_IFRAME_SEC * (narrow ? 0.7 : 1.0));
  if (hasPerk(state, 'express_transfer')) {
    p.dashBoostTimer = 0.45;
  }
  let dashSpd = state.anomalyId === 'rain_slick' || state.anomalyId === 'hydrangea_rain' ? T.DASH_SPEED * 1.28 : T.DASH_SPEED;
  if (isInHakoneFootbath(state, p.x, p.y)) {
    dashSpd *= 1.38;
  }
  if (hasPerk(state, 'geta_glide')) {
    dashSpd *= 1.28;
    addFloorZone(state, { kind: 'foam', x: p.x, y: p.y, r: 54 });
  }
  p.vx = dir.x * dashSpd;
  p.vy = dir.y * dashSpd;
  p.squashX = 1.3;
  p.squashY = 0.74;

  tryScoopDebrisBarrage(state, p.x, p.y, dir.x, dir.y, events);

  // Perk: 擦身极意 (Just-Dodge near an active attack or hostile projectile -> 0.55s bullet-time + Shunpo lock!)
  if (hasPerk(state, 'just_dodge')) {
    let grazeTarget = null;
    const gR2 = T.JUST_DODGE_RADIUS * T.JUST_DODGE_RADIUS;
    for (let i = 0; i < state.enemies.length; i++) {
      const en = state.enemies[i];
      if (!en.alive || en.grabbed || en.dying) continue;
      const threatening = en.aiState === 'attack' || (en.aiState === 'windup' && en.aiTimer <= 0.28);
      if (threatening && distSq(p.x, p.y, en.x, en.y) <= (T.JUST_DODGE_RADIUS + en.r) * (T.JUST_DODGE_RADIUS + en.r)) {
        grazeTarget = en;
        break;
      }
    }
    if (!grazeTarget) {
      for (let i = 0; i < state.projectiles.length; i++) {
        const pr = state.projectiles[i];
        if (!pr.hostile) continue;
        if (distSq(p.x, p.y, pr.x, pr.y) <= gR2) {
          grazeTarget =
            (pr.ownerId ? state.enemies.find((en) => en.id === pr.ownerId && en.alive) : null) ||
            state.enemies.find((en) => en.alive && !en.grabbed);
          break;
        }
      }
    }
    if (grazeTarget) {
      p.justDodgeSlowTimer = T.JUST_DODGE_SLOW_SEC;
      p.iframeTimer = Math.max(p.iframeTimer, 0.45);
      p.shunpoActive = true;
      p.shunpoTargetId = grazeTarget.id;
      p.shunpoElapsed = 0;
      p.shunpoChainCount = 0;
      addCombo(state, 2);
      addUltCharge(state, state.equippedBadge === 'hakone_omamori' ? 27 : 15);
      state.colorRushTimer = Math.max(
        state.colorRushTimer,
        hasPerk(state, 'clash_dynamo') ? T.CLASH_DYNAMO_SEC : 1.6
      );
      triggerParryCrossPerks(state, p.x, p.y, dir.x, dir.y, events);
      events.push({
        type: 'just_dodge',
        x: p.x,
        y: p.y,
        targetX: grazeTarget.x,
        targetY: grazeTarget.y,
      });
    }
  }

  events.push({
    type: 'dash',
    x: p.x,
    y: p.y,
    dirX: dir.x,
    dirY: dir.y,
  });
}

function startBAction(state, events) {
  const p = state.player;
  clearCharge(p);

  const threat = hasCloseGrabInterruptThreat(state);
  if (!threat) {
    const grab = findGrabbableTarget(state);
    if (grab && grab.kind === 'enemy') {
      const target = grab.entity;
      target.grabbed = true;
      // If scooping up a freshly-rolling dying Brawl Ball, keep it intact in hand for Slam Dunk!
      if (target.dying) {
        target.dying = false;
        target.hp = Math.max(1, target.hp);
      }
      target.vx = 0;
      target.vy = 0;
      target.z = T.GRAB_HOLD_Z;
      target.vz = 0;
      target.launched = false;
      target.thrown = false;
      target.stunTimer = Math.max(target.stunTimer, T.GRAB_HOLD_MAX_SEC + 0.25);
      target.aiState = 'stun';
      target.aiTimer = target.stunTimer;
      target.hitFlashTimer = 0.08;
      target.squashX = 0.84;
      target.squashY = 1.22;

      p.action = 'grab_hold';
      p.phase = 'active';
      p.phaseTimer = 0;
      p.grabbedEnemyId = target.id;
      p.grabbedCrateId = null;
      p.grabHoldTimer = T.GRAB_HOLD_MAX_SEC;
      p.actionDirX = p.aimX;
      p.actionDirY = p.aimY;
      p.squashX = 0.86;
      p.squashY = 1.18;

      if (state.runStats) state.runStats.grabCount += 1;
      events.push({ type: 'grab_pickup', x: target.x, y: target.y });
      return;
    } else if (grab && grab.kind === 'crate') {
      const crate = grab.entity;
      crate.grabbed = true;
      crate.z = T.GRAB_HOLD_Z;
      crate.vz = 0;

      p.action = 'grab_hold';
      p.phase = 'active';
      p.phaseTimer = 0;
      p.grabbedEnemyId = null;
      p.grabbedCrateId = crate.id;
      p.grabHoldTimer = T.GRAB_HOLD_MAX_SEC;
      p.actionDirX = p.aimX;
      p.actionDirY = p.aimY;
      p.squashX = 0.86;
      p.squashY = 1.18;

      if (state.runStats) state.runStats.grabCount += 1;
      events.push({ type: 'grab_pickup', x: crate.x, y: crate.y });
      return;
    }
  }

  p.action = 'parry';
  p.phase = 'active';
  p.phaseTimer = 0;
  p.parrySuccessFlag = false;
  p.parryPulseDone = false;
  p.parryHitIds.clear();
  p.actionDirX = p.aimX;
  p.actionDirY = p.aimY;
  p.vx *= 0.35;
  p.vy *= 0.35;
  p.squashX = 0.85;
  p.squashY = 1.18;
  recordParryAttemptTiming(state);

  events.push({
    type: 'parry_stance',
    x: p.x,
    y: p.y,
    dirX: p.aimX,
    dirY: p.aimY,
    radius: hasPerk(state, 'white_gloves') ? T.PARRY_RADIUS + 22 : T.PARRY_RADIUS,
  });
}

function canConsumeBuffered(player) {
  const act = player.bufferedAction;
  if (!act) return false;

  if (act === 'dash' && player.dashCooldown > 0) return false;
  if (player.action === 'idle') return true;

  if (player.action === 'light') {
    const activeDur = T.LIGHT_ACTIVE[player.comboStep];
    const pastCancel =
      player.phase === 'recovery' ||
      (player.phase === 'active' && player.phaseTimer >= activeDur * T.CANCEL_RATIO);
    if (!pastCancel) return false;

    if (act === 'dash') return true;
    if (act === 'b') return player.phase === 'recovery';
    if (act === 'light') {
      if (player.comboStep < 2) return true;
      return player.phase === 'recovery' && player.phaseTimer >= T.LIGHT_RECOVERY[2] * 0.45;
    }
    if (act === 'heavy') return player.phase === 'recovery';
    return false;
  }

  if (player.action === 'heavy') {
    const pastCancel =
      player.phase === 'recovery' ||
      (player.phase === 'active' && player.phaseTimer >= T.HEAVY_ACTIVE * T.CANCEL_RATIO);
    if (!pastCancel) return false;
    if (act === 'dash') return true;
    return player.phase === 'recovery' && player.phaseTimer >= T.HEAVY_RECOVERY * 0.5;
  }

  if (player.action === 'parry') {
    return player.parrySuccessFlag && player.phaseTimer >= 0.04;
  }

  if (player.action === 'grab_hold') {
    return act === 'dash';
  }

  if (player.action === 'grab_throw') {
    return act === 'dash' && player.phaseTimer >= T.GRAB_THROW_RECOVERY_SEC * 0.45;
  }

  return false;
}

function consumeBufferedAction(state, moveX, moveY, events) {
  const p = state.player;
  if (!canConsumeBuffered(p)) return;

  const act = p.bufferedAction;
  p.bufferedAction = null;
  p.bufferTimer = 0;

  if (act === 'dash') {
    startDash(state, moveX, moveY, events);
  } else if (act === 'b') {
    startBAction(state, events);
  } else if (act === 'heavy') {
    startHeavyAttack(state, events);
  } else if (act === 'light') {
    if (p.action === 'light' && p.comboStep < 2) {
      p.comboWindowTimer = T.COMBO_RESET_SEC;
    }
    startLightAttack(state, events);
  }
}

function performShunpoStrike(state, target, input, events) {
  const p = state.player;
  const fromX = p.x;
  const fromY = p.y;

  // Player controls dunk direction 100% manually via cursor vector from target -> pointer!
  const aimFromTarget = normalize(input.pointerX - target.x, input.pointerY - target.y, 1, 0);
  const dirX = aimFromTarget.len > 14 ? aimFromTarget.x : p.aimX;
  const dirY = aimFromTarget.len > 14 ? aimFromTarget.y : p.aimY;

  // Flash-step behind target opposite to launch vector
  const standDist = target.r + p.r + 6;
  const arena = getArenaRect(state);
  p.x = clamp(target.x - dirX * standDist, arena.minX + p.r, arena.maxX - p.r - 4);
  p.y = clamp(target.y - dirY * standDist, arena.minY + p.r, arena.maxY - p.r);
  p.aimX = dirX;
  p.aimY = dirY;
  p.vx = dirX * 220;
  p.vy = dirY * 220;
  p.action = 'heavy';
  p.phase = 'recovery';
  p.phaseTimer = 0.04;
  p.actionDirX = dirX;
  p.actionDirY = dirY;
  p.iframeTimer = Math.max(p.iframeTimer, T.SHUNPO_IFRAME_SEC);
  p.squashX = 1.38;
  p.squashY = 0.68;
  // Gentle zero-damage landing pushback so Shunpo teleport never clips you inside a crowd!
  for (let i = 0; i < state.enemies.length; i++) {
    const other = state.enemies[i];
    if (!other.alive || other.id === target.id || other.isBoss || other.grabbed) continue;
    const nd = normalize(other.x - p.x, other.y - p.y, -dirX, -dirY);
    if (nd.len < 78) {
      other.vx += nd.x * 220;
      other.vy += nd.y * 220;
    }
  }
  p.shunpoActive = false;
  p.shunpoTargetId = null;
  p.shunpoElapsed = 0;
  p.suppressNextAttackRelease = true;
  clearCharge(p);

  const steamBonus = p.steamShunpoBoost ? 2 : 0;
  p.steamShunpoBoost = false;
  const watchActive = state.equippedBadge === 'cracked_pocket_watch';
  const watchMult = watchActive ? 1.35 : 1.0;
  const kb = T.SHUNPO_KNOCKBACK * (state.colorRushTimer > 0 ? 1.12 : 1.0) * watchMult;
  const shunpoDmg = Math.round(T.SHUNPO_DAMAGE * watchMult);
  if (target.isBoss) {
    applyBossDamage(state, target, shunpoDmg + 1 + steamBonus, watchActive ? 4 : 3, dirX, dirY, kb * 0.85, events);
    // Perk: 反震加压 (detonates compressed blast directly on Boss during Shunpo instead of being dead in Boss fights!)
    if (hasPerk(state, 'parry_blast') && target.alive) {
      applyBossDamage(state, target, 2, 1, dirX, dirY, 420, events);
      emitShockwave(state, target.x, target.y, 124, 1, 480, 0.85, target.id, events, 0);
    }
  } else {
    breakEnemyShield(target, dirX, dirY, events);
    if (!target.dying) target.hp -= T.SHUNPO_DAMAGE;
    target.vx = dirX * kb;
    target.vy = dirY * kb;
    target.vz = 215;
    target.launched = true;
    target.thrown = true;
    target.parried = true;
    target.brawlMergeEligible = true;
    target.fullMomentumBowling = true;
    if (target.kind === 'linked_drunks' && (target.ballCount || 1) < 2) {
      target.ballCount = 2;
      target.ballMembers = [{ kind: 'phone_walker', hp: 2, maxHp: 2, linkedBuddy: true }];
      if (state.maxBrawlBall < 2) state.maxBrawlBall = 2;
    }
    target.stunTimer = Math.max(target.stunTimer, target.ballCount >= 2 ? T.BRAWL_BALL_STUN_SEC : 1.35);
    target.aiState = 'stun';
    target.aiTimer = target.stunTimer;
    target.hitFlashTimer = 0.18;
    target.squashX = 1.42;
    target.squashY = 0.62;
    if (!target.dying && target.hp <= 0) {
      handleLethalHit(state, target, dirX, dirY, events);
    }
  }

  state.shunpoCount += 1;
  const surgeBonus = state.anomalyId === 'blackout_surge';
  const baseShunpoRush = surgeBonus ? 2.6 : 2.2;
  state.colorRushTimer = Math.max(
    state.colorRushTimer,
    hasPerk(state, 'clash_dynamo') ? T.CLASH_DYNAMO_SEC : baseShunpoRush
  );
  addCombo(state, 3);
  addUltCharge(state, (surgeBonus ? 30 : 18) + (watchActive ? 15 : 0));
  spawnBillTalismans(state, p.x, p.y, dirX, dirY, events);
  if (hasPerk(state, 'fusion_shatter_counter')) {
    triggerParryCrossPerks(state, target.x, target.y, dirX, dirY, events);
  }

  // Perk: 连环绝闪 (Lightning shockwave detonates crates + arms parry_blast + auto-locks 2nd Chain Shunpo!)
  if (hasPerk(state, 'shunpo_chain')) {
    const boltX = target.isBoss ? target.x : target.x + dirX * 56;
    const boltY = target.isBoss ? target.y : target.y + dirY * 56;
    emitShockwave(state, boltX, boltY, 118, 1, 500, 0.95, target.isBoss ? -1 : target.id, events, 1);
    if (hasPerk(state, 'parry_blast') && !target.isBoss) {
      target.parryBlastArmed = true;
    }
    for (let i = 0; i < state.crates.length; i++) {
      const c = state.crates[i];
      if (!c.alive || c.triggered || c.grabbed) continue;
      if (distSq(boltX, boltY, c.x, c.y) <= (128 + c.r) * (128 + c.r)) {
        if (hasPerk(state, 'double_fizz')) {
          launchCrateProjectile(state, c, dirX, dirY, T.CRATE_LAUNCH_SPEED, events);
        } else {
          triggerCrate(state, c, dirX, dirY, events, true);
        }
      }
    }
    // Auto-lock nearest surviving enemy within 340px for a 2nd Chain Shunpo!
    if ((p.shunpoChainCount || 0) < 1) {
      let nextTarget = null;
      let bestScore = Infinity;
      for (let i = 0; i < state.enemies.length; i++) {
        const en = state.enemies[i];
        if (!en.alive || en.grabbed || en.id === target.id) continue;
        const d2 = distSq(p.x, p.y, en.x, en.y);
        if (d2 <= 340 * 340) {
          const score = d2 * (en.stunTimer > 0 || en.launched ? 0.55 : 1.0);
          if (score < bestScore) {
            bestScore = score;
            nextTarget = en;
          }
        }
      }
      if (nextTarget) {
        p.shunpoActive = true;
        p.shunpoTargetId = nextTarget.id;
        p.shunpoElapsed = 0;
        p.shunpoChainCount = 1;
      }
    }
  }

  events.push({
    type: 'shunpo_strike',
    fromX,
    fromY,
    toX: p.x,
    toY: p.y,
    targetX: target.x,
    targetY: target.y,
    dirX,
    dirY,
  });
}

function updatePlayer(state, input, dt, events) {
  const p = state.player;

  const aim = normalize(input.pointerX - p.x, input.pointerY - p.y, p.aimX, p.aimY);
  if (aim.len > 4) {
    p.aimX = aim.x;
    p.aimY = aim.y;
  }

  // Just-Frame Shunpo prompt timer & skill-checked trigger!
  if (p.shunpoActive) {
    p.shunpoElapsed += dt;
    const target = state.enemies.find((en) => en.id === p.shunpoTargetId && en.alive && !en.grabbed);
    if (!target || p.shunpoElapsed > T.SHUNPO_WINDOW_SEC) {
      p.shunpoActive = false;
      p.shunpoTargetId = null;
      p.shunpoElapsed = 0;
    } else if (input.attackPressedCount > 0 && p.action !== 'grab_hold') {
      let sStart = hasPerk(state, 'shunpo_chain') ? T.SHUNPO_CHAIN_START : T.SHUNPO_JUST_START;
      let sEnd = hasPerk(state, 'shunpo_chain') ? T.SHUNPO_CHAIN_END : T.SHUNPO_JUST_END;
      if (hasHardPact(state, 'narrow_window')) {
        const mid = (sStart + sEnd) * 0.5;
        const half = (sEnd - sStart) * 0.375;
        sStart = mid - half;
        sEnd = mid + half;
      }
      if (p.shunpoElapsed >= sStart && p.shunpoElapsed <= sEnd) {
        performShunpoStrike(state, target, input, events);
        return;
      } else {
        // Distinguish early vs late Shunpo click accurately!
        const wasLate = p.shunpoElapsed > sEnd;
        p.shunpoActive = false;
        p.shunpoTargetId = null;
        p.shunpoElapsed = 0;
        events.push({ type: 'shunpo_miss', x: target.x, y: target.y, late: wasLate });
      }
    }
  }

  if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  if (p.dashBoostTimer > 0) p.dashBoostTimer = Math.max(0, p.dashBoostTimer - dt);
  if (p.shardBurstCooldown > 0) p.shardBurstCooldown = Math.max(0, p.shardBurstCooldown - dt);
  p.demoOverdriveTimer = (p.demoOverdriveCharges || 0) > 0 ? 1.0 : 0;
  if (p.iframeTimer > 0) p.iframeTimer = Math.max(0, p.iframeTimer - dt);
  if (p.hurtFlashTimer > 0) p.hurtFlashTimer = Math.max(0, p.hurtFlashTimer - dt);
  if (p.blindTimer > 0) p.blindTimer = Math.max(0, p.blindTimer - dt);
  if (p.comboWindowTimer > 0) p.comboWindowTimer = Math.max(0, p.comboWindowTimer - dt);
  if (p.bufferTimer > 0) {
    p.bufferTimer = Math.max(0, p.bufferTimer - dt);
    if (p.bufferTimer === 0) p.bufferedAction = null;
  }

  p.squashX += (1 - p.squashX) * Math.min(1, dt * 16);
  p.squashY += (1 - p.squashY) * Math.min(1, dt * 16);

  if (input.ultPressed && p.ultCharge >= T.ULT_MAX_CHARGE && !state.ultSweep) {
    startUltOverdrive(state, events);
    return;
  }

  if (p.action === 'grab_hold') {
    if (input.dashPressed) {
      setBuffer(p, 'dash');
    }
    consumeBufferedAction(state, input.moveX, input.moveY, events);
  }

  if (p.action !== 'grab_hold') {
    const rapid = hasPerk(state, 'rapid_charge');
    const chargeVis = rapid ? 0.05 : T.CHARGE_VISUAL_SEC;
    const chargeMin = rapid ? T.RAPID_CHARGE_MIN_SEC : T.CHARGE_MIN_SEC;
    const chargeFull = rapid ? T.RAPID_CHARGE_FULL_SEC : T.CHARGE_FULL_SEC;

    for (let i = 0; i < input.attackReleasedEvents.length; i++) {
      const rel = input.attackReleasedEvents[i];
      if (p.suppressNextAttackRelease) {
        p.suppressNextAttackRelease = false;
        clearCharge(p);
        continue;
      }
      const effectiveHold = Math.max(p.chargeHoldTimer, p.action === 'idle' ? rel.wallHoldSec : 0);
      if (effectiveHold >= chargeMin && p.action === 'idle') {
        p.heavyChargeRatio = clamp((effectiveHold - chargeMin) / (chargeFull - chargeMin), 0, 1);
        setBuffer(p, 'heavy');
      } else if (rel.wallHoldSec < chargeMin) {
        setBuffer(p, 'light');
      }
      clearCharge(p);
    }

    if (input.attackHeld && p.action === 'idle') {
      p.chargeHoldTimer += dt;
      if (p.chargeHoldTimer >= chargeVis) {
        p.isChargingVisual = true;
        p.squashX = 1.14;
        p.squashY = 0.86;
      }
      if (!p.chargeMinNotified && p.chargeHoldTimer >= chargeMin) {
        p.chargeMinNotified = true;
        events.push({ type: 'charge_tick', full: false, x: p.x, y: p.y });
      }
      if (!p.chargeFullNotified && p.chargeHoldTimer >= chargeFull) {
        p.chargeFullNotified = true;
        events.push({ type: 'charge_tick', full: true, x: p.x, y: p.y });
      }
    } else if (!input.attackHeld && p.chargeHoldTimer > 0) {
      clearCharge(p);
    }

    if (input.parryPressed) {
      if (input.attackHeld) p.suppressNextAttackRelease = true;
      setBuffer(p, 'b');
    }
    if (input.dashPressed) {
      if (input.attackHeld) p.suppressNextAttackRelease = true;
      setBuffer(p, 'dash');
    }

    consumeBufferedAction(state, input.moveX, input.moveY, events);
  }

  state.activeHitbox = null;

  if (p.action === 'idle') {
    const moveDir = normalize(input.moveX, input.moveY, 0, 0);
    const rushMult =
      state.colorRushTimer > 0
        ? state.equippedBadge === 'onsen_wood_tag'
          ? 1.12 * 1.15
          : 1.12
        : 1.0;
    const blindMult = (p.blindTimer || 0) > 0 ? 0.62 : 1.0;
    const speedLimit =
      (p.isChargingVisual ? T.MOVE_SPEED * T.CHARGE_MOVE_MULT : T.MOVE_SPEED) * rushMult * blindMult;
    if (moveDir.len > 0) {
      p.vx += moveDir.x * T.MOVE_ACCEL * dt;
      p.vy += moveDir.y * T.MOVE_ACCEL * dt;
      const spd = Math.hypot(p.vx, p.vy);
      if (spd > speedLimit) {
        p.vx = (p.vx / spd) * speedLimit;
        p.vy = (p.vy / spd) * speedLimit;
      }
    } else {
      const spd = Math.hypot(p.vx, p.vy);
      const drop = T.MOVE_FRICTION * dt;
      if (spd <= drop) {
        p.vx = 0;
        p.vy = 0;
      } else {
        p.vx -= (p.vx / spd) * drop;
        p.vy -= (p.vy / spd) * drop;
      }
    }
  } else if (p.action === 'dash') {
    p.phaseTimer += dt;
    const dashSpd = state.anomalyId === 'rain_slick' ? T.DASH_SPEED * 1.28 : T.DASH_SPEED;
    p.vx = p.actionDirX * dashSpd;
    p.vy = p.actionDirY * dashSpd;

    // Perk: 铁道铁肩撞 (Dash transforms into a Hyper-Armor shield-breaking shoulder ram!)
    if (hasPerk(state, 'iron_collar')) {
      p.iframeTimer = Math.max(p.iframeTimer, 0.06);
      const ramR = p.r + 18;
      const ramCx = p.x + p.actionDirX * 14;
      const ramCy = p.y + p.actionDirY * 14;
      for (let i = 0; i < state.enemies.length; i++) {
        const e = state.enemies[i];
        if (!e.alive || e.grabbed || p.dashHitIds.has(e.id)) continue;
        const sumR = ramR + e.r;
        if (distSq(ramCx, ramCy, e.x, e.y) <= sumR * sumR) {
          p.dashHitIds.add(e.id);
          const toE = normalize(e.x - p.x, e.y - p.y, p.actionDirX, p.actionDirY);
          const kbDir = normalize(
            p.actionDirX * 0.78 + toE.x * 0.22,
            p.actionDirY * 0.78 + toE.y * 0.22,
            p.actionDirX,
            p.actionDirY
          );
          if (e.isBoss) {
            applyBossDamage(state, e, 1, 2, kbDir.x, kbDir.y, 720, events);
            addCombo(state, 1);
            addUltCharge(state, T.ULT_GAIN_LIGHT);
            events.push({
              type: 'hit_heavy',
              step: 2,
              fullCharge: false,
              pierce: true,
              x: (ramCx + e.x) * 0.5,
              y: (ramCy + e.y) * 0.5,
              dirX: kbDir.x,
              dirY: kbDir.y,
              combo: state.comboCount,
            });
            continue;
          }
          breakEnemyShield(e, kbDir.x, kbDir.y, events);
          if (!e.dying) e.hp -= 1;
          e.vx = kbDir.x * 740;
          e.vy = kbDir.y * 740;
          e.vz = 155;
          e.launched = true;
          e.thrown = false;
          if (hasPerk(state, 'brawl_magnet') || e.kind === 'linked_drunks') {
            e.brawlMergeEligible = true;
            if (e.kind === 'linked_drunks' && (e.ballCount || 1) < 2) {
              e.ballCount = 2;
              e.ballMembers = [{ kind: 'phone_walker', hp: 2, maxHp: 2, linkedBuddy: true }];
              if (state.maxBrawlBall < 2) state.maxBrawlBall = 2;
            }
          }
          e.stunTimer = Math.max(e.stunTimer, 0.75);
          e.aiState = 'stun';
          e.aiTimer = e.stunTimer;
          e.hitFlashTimer = 0.14;
          e.squashX = 1.32;
          e.squashY = 0.7;
          addCombo(state, 1);
          addUltCharge(state, T.ULT_GAIN_LIGHT);
          events.push({
            type: 'hit_heavy',
            step: 2,
            fullCharge: false,
            pierce: true,
            x: (ramCx + e.x) * 0.5,
            y: (ramCy + e.y) * 0.5,
            dirX: kbDir.x,
            dirY: kbDir.y,
            combo: state.comboCount,
          });
          if (!e.dying && e.hp <= 0) {
            handleLethalHit(state, e, kbDir.x, kbDir.y, events);
          }
        }
      }
      for (let i = 0; i < state.crates.length; i++) {
        const c = state.crates[i];
        if (!c.alive || c.triggered || c.grabbed || c.flying || p.dashHitIds.has(c.id)) continue;
        const sumR = ramR + c.r;
        if (distSq(ramCx, ramCy, c.x, c.y) <= sumR * sumR) {
          p.dashHitIds.add(c.id);
          if (hasPerk(state, 'double_fizz')) {
            launchCrateProjectile(state, c, p.actionDirX, p.actionDirY, T.CRATE_LAUNCH_SPEED, events);
          } else {
            triggerCrate(state, c, p.actionDirX, p.actionDirY, events, true);
          }
          addCombo(state, 1);
        }
      }
      for (let i = 0; i < state.extinguishers.length; i++) {
        const ext = state.extinguishers[i];
        if (!ext.alive || ext.rocketing || p.dashHitIds.has(ext.id)) continue;
        const sumR = ramR + ext.r;
        if (distSq(ramCx, ramCy, ext.x, ext.y) <= sumR * sumR) {
          p.dashHitIds.add(ext.id);
          igniteExtinguisher(state, ext, p.actionDirX, p.actionDirY, events);
          addCombo(state, 1);
        }
      }
      if (state.trackSwitch && !state.trackSwitch.broken && !p.dashHitIds.has(state.trackSwitch.id)) {
        const sw = state.trackSwitch;
        if (distSq(ramCx, ramCy, sw.x, sw.y) <= (ramR + sw.r) * (ramR + sw.r)) {
          p.dashHitIds.add(sw.id);
          damageTrackSwitch(state, 2, p.actionDirX, p.actionDirY, events);
        }
      }
      if (state.hakoneGate && !state.hakoneGate.broken && !p.dashHitIds.has(state.hakoneGate.id)) {
        const hg = state.hakoneGate;
        if (circleIntersectsAABB(ramCx, ramCy, ramR + 6, hg.x, hg.y, hg.hw, hg.hh)) {
          p.dashHitIds.add(hg.id);
          damageHakoneGate(state, 2, p.actionDirX, p.actionDirY, events);
        }
      }
    }

    if (p.phaseTimer >= T.DASH_DURATION_SEC) {
      p.action = 'idle';
      p.phase = 'none';
      p.phaseTimer = 0;
      p.vx *= 0.45;
      p.vy *= 0.45;
    }
  } else if (p.action === 'light') {
    const step = p.comboStep;
    const startup = T.LIGHT_STARTUP[step];
    const active = T.LIGHT_ACTIVE[step];
    const recovery = T.LIGHT_RECOVERY[step];
    p.phaseTimer += dt;

    if (p.phase === 'startup') {
      p.vx *= Math.max(0, 1 - 12 * dt);
      p.vy *= Math.max(0, 1 - 12 * dt);
      if (p.phaseTimer >= startup) {
        p.phase = 'active';
        p.phaseTimer = 0;
      }
    }

    if (p.phase === 'active') {
      if (!p.lungeApplied) {
        p.lungeApplied = true;
        const lunge = T.LIGHT_LUNGE[step];
        p.vx = p.actionDirX * lunge;
        p.vy = p.actionDirY * lunge;
        p.squashX = 1.22;
        p.squashY = 0.82;
        if (step === 2) {
          tryScoopDebrisBarrage(state, p.x, p.y, p.actionDirX, p.actionDirY, events);
        }
      } else {
        p.vx *= Math.max(0, 1 - 9 * dt);
        p.vy *= Math.max(0, 1 - 9 * dt);
      }

      runPlayerAttackHitbox(state, false, events);

      if (p.phaseTimer >= active) {
        p.phase = 'recovery';
        p.phaseTimer = 0;
        p.dashBoostTimer = 0;
      }
    } else if (p.phase === 'recovery') {
      p.vx *= Math.max(0, 1 - 14 * dt);
      p.vy *= Math.max(0, 1 - 14 * dt);
      if (p.phaseTimer >= recovery) {
        p.action = 'idle';
        p.phase = 'none';
        p.phaseTimer = 0;
        p.comboWindowTimer = step < 2 ? T.COMBO_RESET_SEC : 0;
      }
    }

    consumeBufferedAction(state, input.moveX, input.moveY, events);
  } else if (p.action === 'heavy') {
    p.phaseTimer += dt;

    if (p.phase === 'startup') {
      p.vx *= Math.max(0, 1 - 12 * dt);
      p.vy *= Math.max(0, 1 - 12 * dt);
      if (p.phaseTimer >= T.HEAVY_STARTUP) {
        p.phase = 'active';
        p.phaseTimer = 0;
      }
    }

    if (p.phase === 'active') {
      if (!p.lungeApplied) {
        p.lungeApplied = true;
        p.vx = p.actionDirX * T.HEAVY_LUNGE;
        p.vy = p.actionDirY * T.HEAVY_LUNGE;
        p.squashX = 1.32;
        p.squashY = 0.72;
        tryScoopDebrisBarrage(state, p.x, p.y, p.actionDirX, p.actionDirY, events);
      } else {
        p.vx *= Math.max(0, 1 - 9 * dt);
        p.vy *= Math.max(0, 1 - 9 * dt);
      }

      runPlayerAttackHitbox(state, true, events);

      if (p.phaseTimer >= T.HEAVY_ACTIVE) {
        p.phase = 'recovery';
        p.phaseTimer = 0;
      }
    } else if (p.phase === 'recovery') {
      p.vx *= Math.max(0, 1 - 14 * dt);
      p.vy *= Math.max(0, 1 - 14 * dt);
      if (p.phaseTimer >= T.HEAVY_RECOVERY) {
        p.action = 'idle';
        p.phase = 'none';
        p.phaseTimer = 0;
      }
    }

    consumeBufferedAction(state, input.moveX, input.moveY, events);
  } else if (p.action === 'parry') {
    p.phaseTimer += dt;
    p.vx *= Math.max(0, 1 - 14 * dt);
    p.vy *= Math.max(0, 1 - 14 * dt);

    const parryWin =
      (state.anomalyId === 'blackout_surge' ? T.PARRY_WINDOW_SEC + 0.06 : T.PARRY_WINDOW_SEC) *
      (hasHardPact(state, 'narrow_window') ? 0.65 : 1.0) *
      (state.equippedBadge === 'cracked_pocket_watch' ? 0.85 : 1.0);
    if (p.phase === 'active') {
      if (p.phaseTimer >= parryWin) {
        p.phase = 'recovery';
        p.phaseTimer = 0;
      }
    } else if (p.phase === 'recovery') {
      const recDur = p.parrySuccessFlag ? 0.1 : T.PARRY_RECOVERY_SEC;
      if (p.phaseTimer >= recDur) {
        p.action = 'idle';
        p.phase = 'none';
        p.phaseTimer = 0;
        p.parrySuccessFlag = false;
      }
    }
  } else if (p.action === 'grab_hold') {
    const held = getGrabbedEnemy(state) || getGrabbedCrate(state);
    if (!held) {
      p.grabbedEnemyId = null;
      p.grabbedCrateId = null;
      p.grabHoldTimer = 0;
      p.action = 'idle';
      p.phase = 'none';
      p.phaseTimer = 0;
    } else {
      p.phaseTimer += dt;
      p.grabHoldTimer = Math.max(0, p.grabHoldTimer - dt);
      p.actionDirX = p.aimX;
      p.actionDirY = p.aimY;

      const moveDir = normalize(input.moveX, input.moveY, 0, 0);
      const speedMult = hasPerk(state, 'iron_collar') || hasPerk(state, 'human_billiard') ? 1.0 : T.GRAB_MOVE_MULT;
      const speedLimit = T.MOVE_SPEED * speedMult;
      if (moveDir.len > 0) {
        p.vx += moveDir.x * T.MOVE_ACCEL * dt;
        p.vy += moveDir.y * T.MOVE_ACCEL * dt;
        const spd = Math.hypot(p.vx, p.vy);
        if (spd > speedLimit) {
          p.vx = (p.vx / spd) * speedLimit;
          p.vy = (p.vy / spd) * speedLimit;
        }
      } else {
        const spd = Math.hypot(p.vx, p.vy);
        const drop = T.MOVE_FRICTION * dt;
        if (spd <= drop) {
          p.vx = 0;
          p.vy = 0;
        } else {
          p.vx -= (p.vx / spd) * drop;
          p.vy -= (p.vy / spd) * drop;
        }
      }

      // Perk: 人肉台球 (Running while holding an enemy rams nearby commuters out of the way!)
      if (hasPerk(state, 'human_billiard') && p.grabbedEnemyId !== null && Math.hypot(p.vx, p.vy) >= 115) {
        const held = getGrabbedEnemy(state);
        if (held) {
          const ramX = p.x + p.aimX * T.GRAB_HOLD_DIST;
          const ramY = p.y + p.aimY * T.GRAB_HOLD_DIST;
          for (let i = 0; i < state.enemies.length; i++) {
            const en = state.enemies[i];
            if (!en.alive || en.grabbed || en.isBoss || en.id === held.id) continue;
            const pk = pairKey(held.id, en.id);
            if (state.pairCooldowns.has(pk)) continue;
            if (distSq(ramX, ramY, en.x, en.y) <= (held.r + en.r + 8) * (held.r + en.r + 8)) {
              state.pairCooldowns.set(pk, 0.3);
              const out = normalize(en.x - ramX, en.y - ramY, p.aimX, p.aimY);
              breakEnemyShield(en, out.x, out.y, events);
              if (!en.dying) en.hp -= 1;
              en.vx = out.x * 540;
              en.vy = out.y * 540;
              en.vz = 135;
              en.launched = true;
              en.stunTimer = Math.max(en.stunTimer, 0.75);
              en.aiState = 'stun';
              en.aiTimer = en.stunTimer;
              en.hitFlashTimer = 0.12;
              addCombo(state, 1);
              events.push({ type: 'chain_hit', x: (ramX + en.x) * 0.5, y: (ramY + en.y) * 0.5, dirX: out.x, dirY: out.y, combo: state.comboCount });
              if (!en.dying && en.hp <= 0) handleLethalHit(state, en, out.x, out.y, events);
            }
          }
        }
      }

      const lmbThrow = p.phaseTimer >= T.GRAB_PICKUP_LOCK_SEC && input.attackPressedCount > 0;
      const rmbThrow = p.phaseTimer >= T.GRAB_PICKUP_LOCK_SEC && input.parryPressed;
      if (p.grabHoldTimer <= 0 || lmbThrow || rmbThrow) {
        if (lmbThrow) {
          p.suppressNextAttackRelease = true;
        }
        releaseGrabThrow(state, events);
      }
    }
  } else if (p.action === 'grab_throw') {
    p.phaseTimer += dt;
    p.vx *= Math.max(0, 1 - 14 * dt);
    p.vy *= Math.max(0, 1 - 14 * dt);
    if (p.phaseTimer >= T.GRAB_THROW_RECOVERY_SEC) {
      p.action = 'idle';
      p.phase = 'none';
      p.phaseTimer = 0;
    }
  }
}

function runPlayerAttackHitbox(state, isHeavy, events) {
  const p = state.player;
  const step = p.comboStep;
  const dashBoosted = !isHeavy && p.dashBoostTimer > 0;
  const armorBreak = isHeavy || dashBoosted;

  const range = isHeavy ? T.HEAVY_RANGE : T.LIGHT_RANGE[step];
  const colorRush = state.colorRushTimer > 0;
  const r = (isHeavy ? T.HEAVY_R : T.LIGHT_R[step]) + (colorRush ? 10 : 0);
  const dmg = isHeavy ? T.HEAVY_DAMAGE : T.LIGHT_DAMAGE[step];
  const fullCharge = isHeavy && p.heavyChargeRatio >= 0.99;
  const kbBase = isHeavy
    ? T.HEAVY_KNOCKBACK * (fullCharge ? T.HEAVY_FULL_KNOCKBACK_MULT : 1)
    : T.LIGHT_KNOCKBACK[step] + (dashBoosted ? 260 : 0);
  const kb = kbBase * (colorRush ? 1.15 : 1.0);

  const cx = p.x + p.actionDirX * range;
  const cy = p.y + p.actionDirY * range;

  state.activeHitbox = {
    x: cx,
    y: cy,
    r,
    kind: isHeavy ? 'heavy' : `light_${step + 1}`,
  };

  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (!e.alive || e.grabbed || p.attackHitIds.has(e.id)) continue;
    const sumR = r + e.r;
    if (distSq(cx, cy, e.x, e.y) <= sumR * sumR) {
      p.attackHitIds.add(e.id);

      const toEnemy = normalize(e.x - p.x, e.y - p.y, p.actionDirX, p.actionDirY);
      const kbDir = normalize(
        p.actionDirX * 0.72 + toEnemy.x * 0.28,
        p.actionDirY * 0.72 + toEnemy.y * 0.28,
        p.actionDirX,
        p.actionDirY
      );

      if (e.isBoss) {
        const armorDmg = isHeavy ? (fullCharge ? 3 : 2) : dashBoosted ? 2 : step === 2 ? 1 : 0;
        applyBossDamage(state, e, dmg, armorDmg, kbDir.x, kbDir.y, kb, events);
        if (armorDmg > 0 || e.armor <= 0) {
          addCombo(state, 1);
          addUltCharge(state, isHeavy ? T.ULT_GAIN_HEAVY : T.ULT_GAIN_LIGHT);
          events.push({
            type: isHeavy || dashBoosted ? 'hit_heavy' : 'hit_light',
            step,
            fullCharge,
            pierce: armorBreak,
            x: (cx + e.x) * 0.5,
            y: (cy + e.y) * 0.5,
            dirX: kbDir.x,
            dirY: kbDir.y,
            combo: state.comboCount,
          });
        }
        // Perk: 拆迁过载 (consume 1 fizz-enchanted glove charge on Heavy or Light 3!)
        if ((p.demoOverdriveCharges || 0) > 0 && !p.demoBlastFired && (isHeavy || step === 2)) {
          p.demoBlastFired = true;
          p.demoOverdriveCharges -= 1;
          p.demoOverdriveTimer = p.demoOverdriveCharges > 0 ? 1.0 : 0;
          emitShockwave(state, e.x, e.y, 84, 1, 500, 0.55, -1, events);
          events.push({ type: 'mini_fizz', x: e.x, y: e.y, radius: 84 });
        }
        continue;
      }

      const shielded = isBlockedByShield(e, p.x, p.y);
      if (shielded && !armorBreak) {
        e.vx = kbDir.x * 145;
        e.vy = kbDir.y * 145;
        e.hitFlashTimer = 0.08;
        e.squashX = 0.86;
        e.squashY = 1.15;
        events.push({
          type: 'shield_block',
          x: (cx + e.x) * 0.5,
          y: (cy + e.y) * 0.5,
          dirX: kbDir.x,
          dirY: kbDir.y,
        });
        continue;
      }

      if (shielded && armorBreak) {
        breakEnemyShield(e, kbDir.x, kbDir.y, events);
      }

      // Grumpy Ojisan (红温怒鸣老登): Light pokes trigger instant red-hot hyper-armor counter swing (bait -> Parry!)
      if (
        e.kind === 'grumpy_ojisan' &&
        !armorBreak &&
        step < 2 &&
        !e.dying &&
        e.aiState !== 'stun' &&
        (e.ojisanCounterCooldown || 0) <= 0
      ) {
        e.hp -= Math.max(1, dmg);
        e.ojisanEnraged = true;
        e.ojisanCounterCooldown = 2.4;
        e.aiState = 'windup';
        e.aiTimer = T.GRUMPY_COUNTER_WINDUP_SEC;
        e.attackDirX = -kbDir.x;
        e.attackDirY = -kbDir.y;
        e.facingX = -kbDir.x;
        e.facingY = -kbDir.y;
        e.attackHitPlayer = false;
        e.vx = kbDir.x * 95;
        e.vy = kbDir.y * 95;
        e.hitFlashTimer = 0.12;
        e.squashX = 1.24;
        e.squashY = 0.8;
        addCombo(state, 1);
        events.push({ type: 'ojisan_enrage', x: e.x, y: e.y });
        events.push({ type: 'enemy_windup', kind: e.kind, x: e.x, y: e.y });
        if (e.hp <= 0) handleLethalHit(state, e, kbDir.x, kbDir.y, events);
        continue;
      }

      if (!e.dying) e.hp -= dmg;
      const windMult = state.expressState === 'passing' && kbDir.x > 0.2 ? 1.45 : 1.0;
      const linkedResist = e.kind === 'linked_drunks' && !armorBreak && step < 2 ? 0.42 : 1.0;
      e.vx = kbDir.x * kb * windMult * linkedResist;
      e.vy = kbDir.y * kb * windMult * linkedResist;
      e.vz = isHeavy || dashBoosted ? 185 : step === 2 ? 145 : 75 * linkedResist;
      e.launched = linkedResist >= 0.9;
      e.thrown = false;
      // Linked Drunks hit by Heavy / Dash-Boost / Light3 immediately clump into a ready-made x2 Brawl-Ball!
      if (e.kind === 'linked_drunks' && (armorBreak || step === 2)) {
        e.brawlMergeEligible = true;
        if ((e.ballCount || 1) < 2) {
          e.ballCount = 2;
          e.ballMembers = [{ kind: 'phone_walker', hp: 2, maxHp: 2, linkedBuddy: true }];
          if (state.maxBrawlBall < 2) state.maxBrawlBall = 2;
        }
      }
      // FULL-charged Heavy, re-launching a Brawl-Ball, or Light 3 with 连环滚球手 initiates a Brawl-Ball merge!
      if (
        fullCharge ||
        (isHeavy && (e.ballCount || 1) >= 2) ||
        (step === 2 && hasPerk(state, 'brawl_magnet'))
      ) {
        e.brawlMergeEligible = true;
      }
      if (isHeavy && hasPerk(state, 'rapid_charge')) {
        e.fullMomentumBowling = true;
      }
      if (state.colorRushTimer > 0 && state.equippedBadge === 'onsen_wood_tag') {
        e.steamSlowTimer = Math.max(e.steamSlowTimer || 0, 2.0);
      }
      e.hitFlashTimer = 0.12;
      e.squashX = 1.3;
      e.squashY = 0.72;

      if (armorBreak || step === 2 || e.ballCount >= 2 || e.aiState !== 'attack') {
        e.aiState = 'stun';
        const minStun = e.ballCount >= 2 ? T.BRAWL_BALL_STUN_SEC * 0.8 : armorBreak ? 0.95 : step === 2 ? 0.48 : 0.24;
        e.stunTimer = Math.max(e.stunTimer, minStun);
        e.aiTimer = e.stunTimer;
      }

      addCombo(state, 1);
      addUltCharge(state, isHeavy ? T.ULT_GAIN_HEAVY : T.ULT_GAIN_LIGHT);

      events.push({
        type: isHeavy || dashBoosted ? 'hit_heavy' : 'hit_light',
        step,
        fullCharge,
        pierce: armorBreak,
        x: (cx + e.x) * 0.5,
        y: (cy + e.y) * 0.5,
        dirX: kbDir.x,
        dirY: kbDir.y,
        combo: state.comboCount,
      });

      // Perk: 拆迁过载 (consumable fizz-enchanted white glove charges -> Light 3 & Heavy detonate 1 charge!)
      if ((p.demoOverdriveCharges || 0) > 0 && !p.demoBlastFired && (isHeavy || step === 2)) {
        p.demoBlastFired = true;
        p.demoOverdriveCharges -= 1;
        p.demoOverdriveTimer = p.demoOverdriveCharges > 0 ? 1.0 : 0;
        emitShockwave(state, e.x, e.y, 84, 1, 500, 0.55, -1, events);
        events.push({ type: 'mini_fizz', x: e.x, y: e.y, radius: 84 });
      }

      if (!e.dying && e.hp <= 0) {
        handleLethalHit(state, e, kbDir.x, kbDir.y, events);
      }
    }
  }

  // Perk: 白手套气浪 (Light 3 & Heavy fire a 145px penetrating shockwave cone forward)
  if (hasPerk(state, 'palm_wave') && !p.palmWaveFired && (isHeavy || step === 2)) {
    p.palmWaveFired = true;
    const waveRange = 148;
    const waveKb = isHeavy ? 780 : 540;
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      if (!e.alive || e.grabbed || p.attackHitIds.has(e.id)) continue;
      const toE = normalize(e.x - p.x, e.y - p.y, p.actionDirX, p.actionDirY);
      if (toE.len <= waveRange + e.r && toE.x * p.actionDirX + toE.y * p.actionDirY >= 0.6) {
        p.attackHitIds.add(e.id);
        if (e.isBoss) {
          applyBossDamage(state, e, 1, isHeavy ? 1 : 0, p.actionDirX, p.actionDirY, waveKb, events);
          continue;
        }
        if (isHeavy) breakEnemyShield(e, toE.x, toE.y, events);
        if (!e.dying) e.hp -= 1;
        e.vx = p.actionDirX * waveKb;
        e.vy = p.actionDirY * waveKb;
        e.vz = 135;
        e.launched = true;
        e.thrown = false;
        if (hasPerk(state, 'brawl_magnet') || e.kind === 'linked_drunks') {
          e.brawlMergeEligible = true;
          if (e.kind === 'linked_drunks' && (e.ballCount || 1) < 2) {
            e.ballCount = 2;
            e.ballMembers = [{ kind: 'phone_walker', hp: 2, maxHp: 2, linkedBuddy: true }];
            if (state.maxBrawlBall < 2) state.maxBrawlBall = 2;
          }
        }
        if (isHeavy && hasPerk(state, 'rapid_charge')) {
          e.fullMomentumBowling = true;
        }
        e.stunTimer = Math.max(e.stunTimer, 0.65);
        e.aiState = 'stun';
        e.aiTimer = e.stunTimer;
        if (state.colorRushTimer > 0 && state.equippedBadge === 'onsen_wood_tag') {
          e.steamSlowTimer = Math.max(e.steamSlowTimer || 0, 2.0);
        }
        e.hitFlashTimer = 0.12;
        addCombo(state, 1);
        if (!e.dying && e.hp <= 0) {
          handleLethalHit(state, e, p.actionDirX, p.actionDirY, events);
        }
      }
    }
    for (let i = 0; i < state.crates.length; i++) {
      const c = state.crates[i];
      if (!c.alive || c.triggered || p.attackHitIds.has(c.id)) continue;
      const toC = normalize(c.x - p.x, c.y - p.y, p.actionDirX, p.actionDirY);
      if (toC.len <= waveRange + c.r && toC.x * p.actionDirX + toC.y * p.actionDirY >= 0.6) {
        p.attackHitIds.add(c.id);
        if (hasPerk(state, 'double_fizz')) {
          launchCrateProjectile(state, c, p.actionDirX, p.actionDirY, T.CRATE_LAUNCH_SPEED, events);
        } else {
          triggerCrate(state, c, p.actionDirX, p.actionDirY, events, true);
        }
      }
    }
    for (let i = 0; i < state.extinguishers.length; i++) {
      const ext = state.extinguishers[i];
      if (!ext.alive || ext.rocketing || p.attackHitIds.has(ext.id)) continue;
      const toExt = normalize(ext.x - p.x, ext.y - p.y, p.actionDirX, p.actionDirY);
      if (toExt.len <= waveRange + ext.r && toExt.x * p.actionDirX + toExt.y * p.actionDirY >= 0.6) {
        p.attackHitIds.add(ext.id);
        igniteExtinguisher(state, ext, p.actionDirX, p.actionDirY, events);
      }
    }
    if (state.trackSwitch && !state.trackSwitch.broken && !p.attackHitIds.has(state.trackSwitch.id)) {
      const sw = state.trackSwitch;
      const toSw = normalize(sw.x - p.x, sw.y - p.y, p.actionDirX, p.actionDirY);
      if (toSw.len <= waveRange + sw.r && toSw.x * p.actionDirX + toSw.y * p.actionDirY >= 0.6) {
        p.attackHitIds.add(sw.id);
        damageTrackSwitch(state, isHeavy ? 2 : 1, p.actionDirX, p.actionDirY, events);
      }
    }
    events.push({
      type: 'palm_wave',
      x: p.x + p.actionDirX * 22,
      y: p.y + p.actionDirY * 22,
      dirX: p.actionDirX,
      dirY: p.actionDirY,
      heavy: isHeavy,
    });
  }

  if (isHeavy) {
    spawnBillTalismans(state, p.x, p.y, p.actionDirX, p.actionDirY, events);
  }

  for (let i = 0; i < state.crates.length; i++) {
    const c = state.crates[i];
    if (!c.alive || c.triggered || c.grabbed || c.flying || p.attackHitIds.has(c.id)) continue;
    const sumR = r + c.r;
    if (distSq(cx, cy, c.x, c.y) <= sumR * sumR) {
      p.attackHitIds.add(c.id);
      if (hasPerk(state, 'double_fizz')) {
        // Perk: 重炮推筐 (Left-click launches burning beer crate like a cannonball!)
        launchCrateProjectile(state, c, p.actionDirX, p.actionDirY, T.CRATE_LAUNCH_SPEED, events);
      } else {
        triggerCrate(state, c, p.actionDirX, p.actionDirY, events, true);
      }
      addCombo(state, 1);
      addUltCharge(state, T.ULT_GAIN_LIGHT);
      events.push({
        type: isHeavy ? 'hit_heavy' : 'hit_light',
        step,
        fullCharge,
        x: c.x,
        y: c.y,
        dirX: p.actionDirX,
        dirY: p.actionDirY,
        combo: state.comboCount,
      });
    }
  }

  for (let i = 0; i < state.vendingMachines.length; i++) {
    const vm = state.vendingMachines[i];
    if (!vm.alive || p.attackHitIds.has(vm.id)) continue;
    const sumR = r + vm.r;
    if (distSq(cx, cy, vm.x, vm.y) <= sumR * sumR) {
      p.attackHitIds.add(vm.id);
      damageOrToppleVending(state, vm, p.actionDirX, p.actionDirY, armorBreak || step === 2, events);
      addCombo(state, 1);
    }
  }

  for (let i = 0; i < state.glassGates.length; i++) {
    const g = state.glassGates[i];
    if (!g.alive || p.attackHitIds.has(g.id)) continue;
    if (circleIntersectsAABB(cx, cy, r, g.x, g.y, g.hw, g.hh)) {
      p.attackHitIds.add(g.id);
      shatterGlassGate(state, g, p.actionDirX, p.actionDirY, events);
      addCombo(state, 1);
    }
  }

  for (let i = 0; i < state.extinguishers.length; i++) {
    const ext = state.extinguishers[i];
    if (!ext.alive || ext.rocketing || p.attackHitIds.has(ext.id)) continue;
    const sumR = r + ext.r;
    if (distSq(cx, cy, ext.x, ext.y) <= sumR * sumR) {
      p.attackHitIds.add(ext.id);
      igniteExtinguisher(state, ext, p.actionDirX, p.actionDirY, events);
      addCombo(state, 1);
    }
  }

  if (state.trackSwitch && !state.trackSwitch.broken && !p.attackHitIds.has(state.trackSwitch.id)) {
    const sw = state.trackSwitch;
    if (distSq(cx, cy, sw.x, sw.y) <= (r + sw.r) * (r + sw.r)) {
      p.attackHitIds.add(sw.id);
      damageTrackSwitch(state, armorBreak || step === 2 ? 2 : 1, p.actionDirX, p.actionDirY, events);
    }
  }
  if (state.hakoneGate && !state.hakoneGate.broken && !p.attackHitIds.has(state.hakoneGate.id)) {
    const hg = state.hakoneGate;
    if (circleIntersectsAABB(cx, cy, r + 10, hg.x, hg.y, hg.hw, hg.hh)) {
      p.attackHitIds.add(hg.id);
      damageHakoneGate(state, armorBreak || step === 2 ? 2 : 1, p.actionDirX, p.actionDirY, events);
    }
  }
  slapOrParryBlackEggs(state, cx, cy, r + 12, p.actionDirX, p.actionDirY, events, getHakoneHelpers());
}

function igniteExtinguisher(state, ext, dirX, dirY, events) {
  if (!ext || !ext.alive || ext.rocketing) return;
  const dir = normalize(dirX, dirY, 1, 0);
  const rocketeer = hasPerk(state, 'foam_rocketeer');
  ext.rocketing = true;
  ext.rocketTimer = T.EXTINGUISHER_DURATION_SEC + (rocketeer ? 1.65 : 0);
  ext.foamTick = 0.08;
  const spd = T.EXTINGUISHER_SPEED * (rocketeer ? 1.18 : 1.0);
  ext.vx = dir.x * spd;
  ext.vy = dir.y * spd;
  ext.z = 12;
  ext.vz = 70;
  ext.hitIds.clear();
  state.repairBillYen += T.EXTINGUISHER_BILL_YEN;
  addUltCharge(state, T.ULT_GAIN_PROP);
  onPropDestroyedPerks(state, ext.x, ext.y, events);
  triggerNearbyDebrisChain(state, ext.x, ext.y, events);
  events.push({ type: 'extinguisher_launch', x: ext.x, y: ext.y, dirX: dir.x, dirY: dir.y });
}

function updateExtinguishers(state, dt, events) {
  if (!state.extinguishers || state.extinguishers.length === 0) return;
  const arena = getArenaRect(state);
  for (let i = 0; i < state.extinguishers.length; i++) {
    const ext = state.extinguishers[i];
    if (!ext.alive || !ext.rocketing) continue;

    ext.rocketTimer -= dt;
    ext.spinAngle += 18 * dt;
    ext.x += ext.vx * dt;
    ext.y += ext.vy * dt;
    ext.z = 10 + Math.abs(Math.sin(ext.spinAngle * 0.5)) * 10;

    // Bounce off platform walls like an out-of-control pressurized rocket!
    if (ext.x - ext.r < arena.minX) {
      ext.x = arena.minX + ext.r;
      ext.vx = Math.abs(ext.vx);
      ext.hitIds.clear();
    } else if (ext.x + ext.r > arena.doorX - 4) {
      ext.x = arena.doorX - ext.r - 4;
      ext.vx = -Math.abs(ext.vx);
      ext.hitIds.clear();
    }
    if (ext.y - ext.r < arena.minY) {
      ext.y = arena.minY + ext.r;
      ext.vy = Math.abs(ext.vy);
      ext.hitIds.clear();
    } else if (ext.y + ext.r > arena.maxY) {
      ext.y = arena.maxY - ext.r;
      ext.vy = -Math.abs(ext.vy);
      ext.hitIds.clear();
    }

    // Leave white dry-powder smoke slip patches along flight path
    ext.foamTick -= dt;
    if (ext.foamTick <= 0) {
      ext.foamTick = hasPerk(state, 'foam_rocketeer') ? 0.2 : 0.28;
      addFloorZone(state, { kind: 'foam', x: ext.x, y: ext.y, r: hasPerk(state, 'foam_rocketeer') ? 68 : 46 });
      events.push({ type: 'extinguisher_puff', x: ext.x, y: ext.y, dirX: -ext.vx, dirY: -ext.vy });
    }

    // Plough through enemies, bosses, crates, and glass gates!
    const dir = normalize(ext.vx, ext.vy, 1, 0);
    for (let j = 0; j < state.enemies.length; j++) {
      const e = state.enemies[j];
      if (!e.alive || e.grabbed || ext.hitIds.has(e.id)) continue;
      const sumR = ext.r + e.r + 8;
      if (distSq(ext.x, ext.y, e.x, e.y) <= sumR * sumR) {
        ext.hitIds.add(e.id);
        if (e.isBoss) {
          applyBossDamage(state, e, T.EXTINGUISHER_DAMAGE, 2, dir.x, dir.y, T.EXTINGUISHER_KNOCKBACK, events);
          addCombo(state, 1);
          continue;
        }
        breakEnemyShield(e, dir.x, dir.y, events);
        if (!e.dying) e.hp -= T.EXTINGUISHER_DAMAGE;
        e.vx = dir.x * T.EXTINGUISHER_KNOCKBACK;
        e.vy = dir.y * T.EXTINGUISHER_KNOCKBACK;
        e.vz = 150;
        e.launched = true;
        e.stunTimer = Math.max(e.stunTimer, T.EXTINGUISHER_STUN_SEC);
        e.aiState = 'stun';
        e.aiTimer = e.stunTimer;
        e.hitFlashTimer = 0.14;
        addCombo(state, 1);
        events.push({ type: 'hit_heavy', step: 2, fullCharge: false, pierce: true, x: e.x, y: e.y, dirX: dir.x, dirY: dir.y, combo: state.comboCount });
        if (!e.dying && e.hp <= 0) {
          handleLethalHit(state, e, dir.x, dir.y, events);
        }
      }
    }
    for (let j = 0; j < state.crates.length; j++) {
      const c = state.crates[j];
      if (!c.alive || c.triggered || c.grabbed) continue;
      if (distSq(ext.x, ext.y, c.x, c.y) <= (ext.r + c.r + 6) * (ext.r + c.r + 6)) {
        triggerCrate(state, c, dir.x, dir.y, events, true);
      }
    }
    for (let j = 0; j < state.glassGates.length; j++) {
      const g = state.glassGates[j];
      if (!g.alive) continue;
      if (circleIntersectsAABB(ext.x, ext.y, ext.r + 6, g.x, g.y, g.hw, g.hh)) {
        shatterGlassGate(state, g, dir.x, dir.y, events, true);
      }
    }

    if (ext.rocketTimer <= 0) {
      ext.alive = false;
      emitShockwave(state, ext.x, ext.y, 105, 1, 460, 0.9, -1, events, 1);
      events.push({ type: 'mini_fizz', x: ext.x, y: ext.y, radius: 105 });
    }
  }
}

function getFloorZoneModifiers(state, e) {
  let onFoam = false;
  let onCans = false;
  let onGlass = false;
  for (let i = 0; i < state.floorZones.length; i++) {
    const z = state.floorZones[i];
    const sumR = z.r + e.r * 0.5;
    if (distSq(e.x, e.y, z.x, z.y) <= sumR * sumR) {
      if (z.kind === 'cans') onCans = true;
      else if (z.kind === 'foam') onFoam = true;
      else if (z.kind === 'glass') onGlass = true;
    }
  }
  return { onFoam, onCans, onGlass };
}

function updateEnemiesAI(state, dt, events) {
  const p = state.player;

  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (!e.alive) continue;

    if (e.isBoss) {
      if (e.isEkidenBoss) {
        updateEkidenBossAI(state, e, dt, events, getHakoneHelpers());
      } else if (e.isOkamiBoss) {
        updateOkamiBossAI(state, e, dt, events, getHakoneHelpers());
      } else if (e.isUmbrellaBoss) {
        updateUmbrellaBossAI(state, e, dt, events);
      } else if (e.isMidBoss) {
        updateMidBossAI(state, e, dt, events);
      } else if (e.isChampagneBoss) {
        updateChampagneBossAI(state, e, dt, events);
      } else {
        updateBossAI(state, e, dt, events);
      }
      continue;
    }

    if (e.grabbed) {
      if (e.hitFlashTimer > 0) e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
      e.squashX += (1 - e.squashX) * Math.min(1, dt * 14);
      e.squashY += (1 - e.squashY) * Math.min(1, dt * 14);
      e.vx = 0;
      e.vy = 0;
      e.z = T.GRAB_HOLD_Z;
      e.vz = 0;
      continue;
    }

    const def = ENEMY_DEFS[e.kind];
    const zones = getFloorZoneModifiers(state, e);

    let dragMult = 1.0;
    if (zones.onCans) dragMult = T.VENDING_CAN_DRAG_MULT;
    else if (zones.onFoam) dragMult = T.FOAM_DRAG_MULT;
    // Rain Slick anomaly: waterlogged concrete turns platform into a curling rink!
    if (state.anomalyId === 'rain_slick') dragMult *= 0.42;
    // Perk: 连环滚球手 halves Brawl-Ball friction so merged katamaris glide all the way to the train door!
    if ((e.ballCount || 1) >= 2 && hasPerk(state, 'brawl_magnet')) dragMult *= 0.55;
    const dragFactor = Math.exp(-T.KNOCKBACK_DRAG * dragMult * dt);

    if (e.hitFlashTimer > 0) e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
    if (e.rallyBuffTimer > 0) e.rallyBuffTimer = Math.max(0, e.rallyBuffTimer - dt);
    if ((e.ojisanCounterCooldown || 0) > 0) e.ojisanCounterCooldown = Math.max(0, e.ojisanCounterCooldown - dt);
    if (e.wallSplatCooldown > 0) e.wallSplatCooldown = Math.max(0, e.wallSplatCooldown - dt);
    if (e.glassCutCooldown > 0) e.glassCutCooldown = Math.max(0, e.glassCutCooldown - dt);
    e.squashX += (1 - e.squashX) * Math.min(1, dt * 14);
    e.squashY += (1 - e.squashY) * Math.min(1, dt * 14);

    // During final 5s Closing Bell, Overtime Rush, Megaphone Rage, or Power Blackout, commuters attack faster!
    const cdTick =
      state.blackoutTimer > 0
        ? dt * 1.5
        : (e.rallyBuffTimer || 0) > 0
        ? dt * 1.4
        : state.anomalyId === 'overtime_rush'
        ? dt * 1.35
        : state.bellWarnTriggered
        ? dt * 1.35
        : dt;
    if (e.attackCooldown > 0) e.attackCooldown = Math.max(0, e.attackCooldown - cdTick);

    const spd = Math.hypot(e.vx, e.vy);

    // Overkill dying-flight projectile expires cleanly if it stops before reaching the train door
    if (e.dying) {
      e.dyingTimer -= dt;
      e.vx *= dragFactor;
      e.vy *= dragFactor;
      if (e.dyingTimer <= 0 || spd < 115) {
        finalizeFloorKO(state, e, e.vx, e.vy, events);
      }
      continue;
    }

    if (zones.onCans && e.launched && !e.canBoosted && spd >= 160) {
      e.vx *= T.VENDING_CAN_BOOST;
      e.vy *= T.VENDING_CAN_BOOST;
      e.canBoosted = true;
    } else if (!zones.onCans) {
      e.canBoosted = false;
    }

    if (zones.onGlass && e.glassCutCooldown <= 0 && (e.launched || e.thrown || spd >= 135)) {
      e.glassCutCooldown = T.GLASS_STEP_COOLDOWN_SEC;
      e.hp -= T.GLASS_STEP_DAMAGE;
      e.hitFlashTimer = 0.1;
      addCombo(state, 1);
      events.push({ type: 'glass_step', x: e.x, y: e.y });
      if (e.hp <= 0) {
        handleLethalHit(state, e, e.vx, e.vy, events);
        continue;
      }
    }

    if (e.launched && spd < T.DOOR_KO_MIN_SPEED * 0.78) {
      e.launched = false;
      e.thrown = false;
      e.parried = false;
      e.parryBlastArmed = false;
      e.fullMomentumBowling = false;
      e.brawlMergeEligible = false;
    }

    if (e.kind === 'yukata_curler' && e.curlerBlue) {
      updateHakoneEnemyAI(state, e, dt, events, getHakoneHelpers());
      continue;
    }

    if (e.stunTimer > 0) {
      e.stunTimer = Math.max(0, e.stunTimer - dt);
      e.aiState = 'stun';
      e.aiTimer = e.stunTimer;
      e.ojisanEnraged = false;
      e.vx *= dragFactor;
      e.vy *= dragFactor;
      if (e.stunTimer === 0) {
        if (e.ballMembers && e.ballMembers.length > 0) {
          splitBrawlBall(state, e);
        }
        e.aiState = 'chase';
        e.attackCooldown = Math.max(e.attackCooldown, 0.45);
      }
      continue;
    }

    if (e.launched) {
      e.vx *= dragFactor;
      e.vy *= dragFactor;
      continue;
    }

    // Dispatch v1.4 Hakone 5 weird passengers + Ekiden Pacer cleanly to hakone_sim.js!
    if (
      e.kind === 'tripod_railfan' ||
      e.kind === 'yukata_curler' ||
      e.kind === 'selfie_tourist' ||
      e.kind === 'onsen_monkey' ||
      e.kind === 'tour_guide' ||
      e.kind === 'ekiden_pacer'
    ) {
      updateHakoneEnemyAI(state, e, dt, events, getHakoneHelpers());
      continue;
    }

    const toPlayer = normalize(p.x - e.x, p.y - e.y, e.facingX, e.facingY);

    if (e.aiState === 'chase') {
      if (e.kind === 'luggage_blocker' && !e.shieldBroken) {
        const curAng = Math.atan2(e.facingY, e.facingX);
        const tgtAng = Math.atan2(toPlayer.y, toPlayer.x);
        let diff = tgtAng - curAng;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const maxTurn = def.turnSpeed * dt;
        const nextAng = curAng + clamp(diff, -maxTurn, maxTurn);
        e.facingX = Math.cos(nextAng);
        e.facingY = Math.sin(nextAng);
      } else {
        e.facingX = toPlayer.x;
        e.facingY = toPlayer.y;
      }

      const spdMult =
        (state.anomalyId === 'overtime_rush'
          ? 1.22
          : state.anomalyId === 'beer_delivery'
          ? 1.15
          : 1.0) *
        ((e.rallyBuffTimer || 0) > 0 ? 1.32 : 1.0) *
        (hasHardPact(state, 'chaos_dispatch') ? 1.15 : 1.0);
      let moveDirX = toPlayer.x;
      let moveDirY = toPlayer.y;
      if (e.kind === 'can_tosser' || e.kind === 'megaphone_caller' || e.kind === 'flash_streamer') {
        const minKeep =
          e.kind === 'megaphone_caller'
            ? T.MEGAPHONE_KEEP_MIN_DIST
            : e.kind === 'flash_streamer'
            ? T.FLASH_KEEP_MIN_DIST
            : T.CAN_TOSSER_KEEP_MIN_DIST;
        const maxKeep =
          e.kind === 'megaphone_caller'
            ? T.MEGAPHONE_KEEP_MAX_DIST
            : e.kind === 'flash_streamer'
            ? T.FLASH_KEEP_MAX_DIST
            : T.CAN_TOSSER_KEEP_MAX_DIST;
        if (toPlayer.len < minKeep) {
          // Back away from player to maintain backline distance!
          moveDirX = -toPlayer.x;
          moveDirY = -toPlayer.y;
        } else if (toPlayer.len <= maxKeep) {
          // Strafe gently perpendicular while waiting for skill cooldown
          const strafeSign = e.id % 2 === 0 ? 1 : -1;
          moveDirX = -toPlayer.y * 0.65 * strafeSign;
          moveDirY = toPlayer.x * 0.65 * strafeSign;
        }
      } else if (e.kind === 'golden_dodger') {
        // Golden Fare-Dodger panics & sprints away from player weaving across the train car aisle!
        const awayX = -toPlayer.x;
        const awayY = -toPlayer.y + Math.sin(state.time * 9 + e.id) * 0.85;
        const steer = normalize(
          awayX + (e.x > 760 ? -0.9 : e.x < 180 ? 0.9 : 0),
          awayY + (e.y < 230 ? 0.9 : e.y > 450 ? -0.9 : 0),
          -1,
          0
        );
        moveDirX = steer.x;
        moveDirY = steer.y;
        e.facingX = moveDirX;
        e.facingY = moveDirY;
      } else if (e.kind === 'shoulder_checker') {
        // Erratic S-curve drifting gait (ぶつかり男)!
        const sway = Math.sin(state.time * 8 + (e.zigzagPhase || 0)) * 0.72;
        const drift = normalize(toPlayer.x - toPlayer.y * sway, toPlayer.y + toPlayer.x * sway, toPlayer.x, toPlayer.y);
        moveDirX = drift.x;
        moveDirY = drift.y;
      }
      const targetVx = moveDirX * def.speed * spdMult;
      const targetVy = moveDirY * def.speed * spdMult;
      if (zones.onFoam || zones.onCans || state.anomalyId === 'rain_slick') {
        const blend = Math.min(1, dt * 3.2);
        e.vx += (targetVx - e.vx) * blend;
        e.vy += (targetVy - e.vy) * blend;
      } else {
        e.vx = targetVx;
        e.vy = targetVy;
      }

      const alignedForBlocker =
        e.kind !== 'luggage_blocker' || e.facingX * toPlayer.x + e.facingY * toPlayer.y >= 0.4;
      if (e.kind !== 'golden_dodger' && e.attackCooldown <= 0 && toPlayer.len <= def.triggerDist && alignedForBlocker) {
        const windupMult =
          (state.anomalyId === 'overtime_rush'
            ? 0.82
            : state.anomalyId === 'blackout_surge'
            ? 0.85
            : state.bellWarnTriggered
            ? 0.9
            : 1.0) * (isHardMode(state) ? 0.88 : 1.0);
        e.aiState = 'windup';
        e.aiTimer = def.windupSec * windupMult;
        e.attackDirX = e.kind === 'luggage_blocker' ? e.facingX : toPlayer.x;
        e.attackDirY = e.kind === 'luggage_blocker' ? e.facingY : toPlayer.y;
        e.attackHitPlayer = false;
        e.vx *= 0.25;
        e.vy *= 0.25;
        events.push({ type: 'enemy_windup', kind: e.kind, x: e.x, y: e.y });
      }
    } else if (e.aiState === 'windup') {
      e.vx *= Math.max(0, 1 - 12 * dt);
      e.vy *= Math.max(0, 1 - 12 * dt);

      if (
        e.kind === 'phone_walker' ||
        e.kind === 'door_rusher' ||
        e.kind === 'can_tosser' ||
        e.kind === 'flash_streamer' ||
        e.kind === 'shoulder_checker' ||
        e.kind === 'linked_drunks'
      ) {
        const trackRatio =
          e.kind === 'door_rusher'
            ? 0.65
            : e.kind === 'can_tosser' || e.kind === 'flash_streamer'
            ? 0.26
            : e.kind === 'shoulder_checker'
            ? 0.35
            : 0.45;
        if (e.aiTimer > def.windupSec * trackRatio) {
          e.attackDirX = toPlayer.x;
          e.attackDirY = toPlayer.y;
          e.facingX = toPlayer.x;
          e.facingY = toPlayer.y;
        }
      }

      e.aiTimer -= dt;
      if (e.aiTimer <= 0) {
        if (e.kind === 'flash_streamer') {
          // Cone camera flash! Parrying (or Phantom Ram Dashing!) at shutter moment reflects blinding flash back!
          const toP = normalize(p.x - e.x, p.y - e.y, e.attackDirX, e.attackDirY);
          const phantomDashParry =
            hasPerk(state, 'fusion_phantom_ram') &&
            p.action === 'dash' &&
            p.phaseTimer <= T.DASH_DURATION_SEC * 0.58;
          const isParrying = (p.action === 'parry' && p.phase === 'active') || phantomDashParry;
          const parryBonusR = isParrying && hasPerk(state, 'white_gloves') ? 22 : 0;
          const inCone =
            toP.len <= T.FLASH_CONE_RANGE + p.r + parryBonusR &&
            toP.x * e.attackDirX + toP.y * e.attackDirY >= Math.cos(T.FLASH_CONE_HALF_ANGLE);
          if (inCone && isParrying) {
            p.iframeTimer = Math.max(p.iframeTimer, T.PARRY_SUCCESS_IFRAME_SEC);
            p.parrySuccessFlag = true;
            state.parryCount += 1;
            const surgeBonus = state.anomalyId === 'blackout_surge';
            if (surgeBonus && state.blackoutTimer > 0) {
              state.blackoutTimer = 0;
              state.blackoutCooldown = 5.4;
              emitShockwave(state, p.x, p.y, 220, 1, 520, 1.35, -1, events, 1);
              events.push({ type: 'blackout_restore', x: p.x, y: p.y });
            }
            if (state.stageType === 'train_car' && state.trainCarEvent === 'tunnel_blackout') {
              state.trainCarLightTimer = 4.8;
              for (let k = 0; k < state.enemies.length; k++) {
                const en = state.enemies[k];
                if (en.alive && !en.grabbed) {
                  en.stunTimer = Math.max(en.stunTimer, 1.8);
                  en.aiState = 'stun';
                  en.aiTimer = en.stunTimer;
                }
              }
              events.push({ type: 'blackout_restore', x: p.x, y: p.y });
            }
            state.colorRushTimer = Math.max(
              state.colorRushTimer,
              hasPerk(state, 'clash_dynamo') ? T.CLASH_DYNAMO_SEC : surgeBonus ? 2.2 : 1.35
            );
            triggerParryCrossPerks(state, p.x, p.y, p.aimX, p.aimY, events);
            addCombo(state, 3);
            const flashUlt =
              (hasPerk(state, 'emergency_bell') ? 30 : 20) + (surgeBonus ? 25 : 0);
            addUltCharge(state, flashUlt);
            if (!p.parryPulseDone) {
              p.parryPulseDone = true;
              if (hasPerk(state, 'zero_delay')) triggerZeroDelayBonus(state, events);
              const pulseR = hasPerk(state, 'white_gloves') ? 140 : T.PARRY_GUARD_PULSE_RADIUS;
              const pulseStun = hasPerk(state, 'white_gloves') ? 1.05 : 0.55;
              const pulseKb = hasPerk(state, 'white_gloves') ? 300 : 230;
              emitShockwave(state, p.x, p.y, pulseR, 0, pulseKb, pulseStun, e.id, events);
            }
            p.shunpoActive = true;
            p.shunpoTargetId = e.id;
            p.shunpoElapsed = 0;
            p.shunpoChainCount = 0;
            // Reflect blinding strobe cone back at enemies in p.aim direction!
            for (let k = 0; k < state.enemies.length; k++) {
              const tgt = state.enemies[k];
              if (!tgt.alive || tgt.grabbed) continue;
              const toT = normalize(tgt.x - p.x, tgt.y - p.y, p.aimX, p.aimY);
              if (
                tgt.id === e.id ||
                (toT.len <= 240 + tgt.r && toT.x * p.aimX + toT.y * p.aimY >= 0.45)
              ) {
                if (!tgt.isBoss) {
                  tgt.stunTimer = Math.max(tgt.stunTimer, T.FLASH_REFLECT_STUN_SEC);
                  tgt.aiState = 'stun';
                  tgt.aiTimer = tgt.stunTimer;
                  tgt.hitFlashTimer = 0.25;
                } else {
                  applyBossDamage(state, tgt, 2, 1, p.aimX, p.aimY, 320, events);
                }
              }
            }
            events.push({ type: 'parry_success', x: p.x, y: p.y, dirX: p.aimX, dirY: p.aimY, combo: state.comboCount });
            events.push({ type: 'flash_reflect', x: p.x, y: p.y, dirX: p.aimX, dirY: p.aimY });
          } else {
            if (inCone && p.iframeTimer <= 0) {
              p.blindTimer = T.FLASH_BLIND_SEC;
              events.push({ type: 'player_blinded', x: p.x, y: p.y });
            }
            events.push({ type: 'camera_flash', x: e.x, y: e.y, dirX: e.attackDirX, dirY: e.attackDirY });
          }
          e.aiState = 'recovery';
          e.aiTimer = def.recoverySec;
          e.squashX = 1.24;
          e.squashY = 0.8;
          continue;
        }
        if (e.kind === 'megaphone_caller') {
          // Rally shout buffs all nearby non-boss commuters with +32% speed & +40% attack cadence!
          const r2 = T.MEGAPHONE_RALLY_RADIUS * T.MEGAPHONE_RALLY_RADIUS;
          const rallyDur = hasHardPact(state, 'chaos_dispatch') ? 6.0 : T.MEGAPHONE_BUFF_SEC;
          for (let k = 0; k < state.enemies.length; k++) {
            const ally = state.enemies[k];
            if (!ally.alive || ally.isBoss || ally.id === e.id) continue;
            if (distSq(e.x, e.y, ally.x, ally.y) <= r2) {
              ally.rallyBuffTimer = Math.max(ally.rallyBuffTimer || 0, rallyDur);
            }
          }
          events.push({ type: 'megaphone_rally', x: e.x, y: e.y, radius: T.MEGAPHONE_RALLY_RADIUS });
          e.aiState = 'recovery';
          e.aiTimer = def.recoverySec;
          e.squashX = 1.28;
          e.squashY = 0.78;
          continue;
        }
        if (e.kind === 'can_tosser') {
          state.projectiles.push({
            id: state.nextId++,
            kind: 'enemy_can',
            hostile: true,
            ownerId: e.id,
            x: e.x + e.attackDirX * (e.r + 8),
            y: e.y + e.attackDirY * (e.r + 8),
            vx: e.attackDirX * T.CAN_TOSSER_CAN_SPEED,
            vy: e.attackDirY * T.CAN_TOSSER_CAN_SPEED,
            r: 10,
            damage: 1,
            kb: 240,
            life: 1.85,
            hitIds: new Set(),
          });
          events.push({ type: 'can_toss', x: e.x, y: e.y, dirX: e.attackDirX, dirY: e.attackDirY });
          e.aiState = 'recovery';
          e.aiTimer = def.recoverySec;
          e.squashX = 1.24;
          e.squashY = 0.8;
          continue;
        }
        e.aiState = 'attack';
        e.aiTimer = def.dashSec;
        e.attackHitPlayer = false;
        if (e.kind === 'backpack_spinner') {
          e.vx = toPlayer.x * def.dashSpeed;
          e.vy = toPlayer.y * def.dashSpeed;
          events.push({ type: 'backpack_spin', x: e.x, y: e.y });
        } else {
          e.vx = e.attackDirX * def.dashSpeed;
          e.vy = e.attackDirY * def.dashSpeed;
        }
        e.squashX = 1.28;
        e.squashY = 0.76;
      }
    } else if (e.aiState === 'attack') {
      if (e.kind === 'backpack_spinner') {
        e.spinAngle += 18 * dt;
        e.facingX = Math.cos(e.spinAngle);
        e.facingY = Math.sin(e.spinAngle);
        e.vx = toPlayer.x * def.dashSpeed;
        e.vy = toPlayer.y * def.dashSpeed;
      } else {
        e.vx = e.attackDirX * def.dashSpeed;
        e.vy = e.attackDirY * def.dashSpeed;
      }
      e.aiTimer -= dt;
      if (e.aiTimer <= 0) {
        e.aiState = 'recovery';
        e.aiTimer = def.recoverySec;
        e.ojisanEnraged = false;
        e.vx *= 0.3;
        e.vy *= 0.3;
      }
    } else if (e.aiState === 'recovery') {
      e.vx *= Math.max(0, 1 - 10 * dt);
      e.vy *= Math.max(0, 1 - 10 * dt);
      e.aiTimer -= dt;
      if (e.aiTimer <= 0) {
        e.aiState = 'chase';
        e.attackCooldown = def.cooldownSec * (isHardMode(state) ? 0.82 : 1.0);
      }
    }
  }
}

function checkParryAndEnemyHits(state, events) {
  const p = state.player;
  const phantomDashParry =
    hasPerk(state, 'fusion_phantom_ram') &&
    p.action === 'dash' &&
    p.phaseTimer <= T.DASH_DURATION_SEC * 0.58;
  const isParryActive = (p.action === 'parry' && p.phase === 'active') || phantomDashParry;
  const parryR = hasPerk(state, 'white_gloves') ? T.PARRY_RADIUS + 22 : T.PARRY_RADIUS;

  if (isParryActive) {
    slapOrParryBlackEggs(state, p.x, p.y, parryR + 24, p.aimX, p.aimY, events, getHakoneHelpers());
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      if (
        !e.alive ||
        e.grabbed ||
        e.dying ||
        e.aiState !== 'attack' ||
        e.attackHitPlayer ||
        p.parryHitIds.has(e.id)
      ) {
        continue;
      }
      const atkR = e.kind === 'backpack_spinner' ? T.BACKPACK_SPINNER_SPIN_RADIUS - 6 : e.r;
      const sumR = parryR + atkR;
      if (distSq(p.x, p.y, e.x, e.y) <= sumR * sumR) {
        p.parryHitIds.add(e.id);
        const reflectDir = computeParryReflectDir(state, p, e);
        const dirX = reflectDir.x;
        const dirY = reflectDir.y;

        const reflectSpd = hasPerk(state, 'parry_blast')
          ? T.PARRY_REFLECT_SPEED * 1.2
          : T.PARRY_REFLECT_SPEED;

        if (e.isBoss) {
          e.attackHitPlayer = true;
          e.bossChargeChainLeft = 0;
          if (e.isMidBoss) {
            e.aiState = 'stun';
            e.stunTimer = 1.65;
            e.aiTimer = 1.65;
            applyBossDamage(state, e, 2, 2, dirX, dirY, reflectSpd * 0.9, events);
          } else {
            e.aiState = 'recovery';
            e.aiTimer = 0.45;
            applyBossDamage(state, e, 2, 4, dirX, dirY, reflectSpd * 0.78, events);
          }
        } else {
          breakEnemyShield(e, dirX, dirY, events);
          e.hp -= T.PARRY_DAMAGE;
          const uphillCounter =
            state.hakoneTerrain && state.hakoneTerrain.hasSwitchback && state.hakoneTerrain.switchbackDir === 1;
          if (e.kind === 'yukata_curler') {
            e.curlerBlue = true;
            e.curlerBounces = 3;
            e.vx = dirX * 1040;
            e.vy = dirY * 1040;
            events.push({ type: 'weather_callout', x: e.x, y: e.y, text: '🔵 冰壶截胡!!', color: '#00D1FF' });
          } else if (uphillCounter) {
            e.vx = -1080;
            e.vy = dirY * 260;
            events.push({ type: 'weather_callout', x: e.x, y: e.y, text: '🔵 反坡超重击飞!!', color: '#00D1FF' });
          } else {
            e.vx = dirX * reflectSpd;
            e.vy = dirY * reflectSpd;
          }
          e.vz = 190;
          e.launched = true;
          e.parried = true;
          e.brawlMergeEligible = true;
          if (e.kind === 'linked_drunks' && (e.ballCount || 1) < 2) {
            e.ballCount = 2;
            e.ballMembers = [{ kind: 'phone_walker', hp: 2, maxHp: 2, linkedBuddy: true }];
            if (state.maxBrawlBall < 2) state.maxBrawlBall = 2;
          }
          e.parryBlastArmed = hasPerk(state, 'parry_blast');
          e.thrown = false;
          e.stunTimer = T.PARRY_STUN_SEC;
          e.aiState = 'stun';
          e.aiTimer = T.PARRY_STUN_SEC;
          e.attackHitPlayer = true;
          e.hitFlashTimer = 0.16;
          e.squashX = 1.36;
          e.squashY = 0.68;
        }

        // Keep parry active for the full 0.26s window (multi-parry!), while allowing early cancel
        p.iframeTimer = Math.max(p.iframeTimer, T.PARRY_SUCCESS_IFRAME_SEC);
        p.parrySuccessFlag = true;
        p.shunpoActive = true;
        p.shunpoTargetId = e.id;
        p.shunpoElapsed = 0;
        p.shunpoChainCount = 0;
        p.squashX = 1.25;
        p.squashY = 0.78;

        state.parryCount += 1;
        const surgeBonus = state.anomalyId === 'blackout_surge';
        // Blackout Surge anomaly: Parrying during a blackout INSTANTLY restores lights & blasts a 220px electric shockwave!
        if (surgeBonus && state.blackoutTimer > 0) {
          state.blackoutTimer = 0;
          state.blackoutCooldown = 5.4;
          emitShockwave(state, p.x, p.y, 220, 1, 520, 1.35, e.id, events, 1);
          events.push({ type: 'blackout_restore', x: p.x, y: p.y });
          events.push({ type: 'weather_callout', x: p.x, y: p.y - 26, text: '⚡ 通电震爆!!', color: '#FFD21E' });
        }
        if (state.anomalyId === 'hakone_fog') {
          state.hakoneTerrain.fogClearedTimer = 4.2;
          emitShockwave(state, p.x, p.y, 175, 2, 480, 1.15, e.id, events, 1);
          events.push({ type: 'weather_callout', x: p.x, y: p.y - 24, text: '🌫 破雾弹反!! 暴击震散!!', color: '#00D1FF' });
        }
        if (hasPerk(state, 'steam_parry_mist')) {
          p.steamShunpoBoost = true;
          for (let k = 0; k < state.enemies.length; k++) {
            const ne = state.enemies[k];
            if (!ne.alive || ne.id === e.id) continue;
            if (distSq(p.x, p.y, ne.x, ne.y) <= 145 * 145) {
              ne.steamSlowTimer = 1.65;
            }
          }
        }
        state.colorRushTimer = Math.max(
          state.colorRushTimer,
          hasPerk(state, 'clash_dynamo') ? T.CLASH_DYNAMO_SEC : surgeBonus ? 2.2 : 1.35
        );
        addCombo(state, 2);
        const ultGain =
          (hasPerk(state, 'emergency_bell') ? T.ULT_GAIN_PARRY * 1.5 : T.ULT_GAIN_PARRY) +
          (surgeBonus ? 25 : 0);
        addUltCharge(state, ultGain);
        triggerParryCrossPerks(state, (p.x + e.x) * 0.5, (p.y + e.y) * 0.5, dirX, dirY, events);

        // Built-in anti-gank guard pulse once per parry stance (expanded by white_gloves perk)
        if (!p.parryPulseDone) {
          p.parryPulseDone = true;
          if (hasPerk(state, 'zero_delay')) {
            triggerZeroDelayBonus(state, events);
          }
          const pulseR = hasPerk(state, 'white_gloves') ? 140 : T.PARRY_GUARD_PULSE_RADIUS;
          const pulseStun = hasPerk(state, 'white_gloves') ? 1.05 : 0.55;
          const pulseKb = hasPerk(state, 'white_gloves') ? 300 : 230;
          emitShockwave(state, p.x, p.y, pulseR, 0, pulseKb, pulseStun, e.id, events);
        }

        events.push({
          type: 'parry_success',
          x: (p.x + e.x) * 0.5,
          y: (p.y + e.y) * 0.5,
          dirX,
          dirY,
          combo: state.comboCount,
        });

        if (!e.isBoss && e.hp <= 0) {
          handleLethalHit(state, e, dirX, dirY, events);
        }
      }
    }
  }

  if (p.iframeTimer > 0) return;
  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (!e.alive || e.grabbed || e.dying || e.aiState !== 'attack' || e.attackHitPlayer) continue;
    const atkR = e.kind === 'backpack_spinner' ? T.BACKPACK_SPINNER_SPIN_RADIUS : e.r;
    const sumR = p.r + atkR;
    if (distSq(p.x, p.y, e.x, e.y) <= sumR * sumR) {
      e.attackHitPlayer = true;
      if (tryAbsorbHitWithShieldOrHuman(state, e.x, e.y, e.attackDirX, e.attackDirY, events)) {
        break;
      }
      p.iframeTimer = T.PLAYER_HURT_IFRAME_SEC;
      p.hurtFlashTimer = 0.16;
      const knock = normalize(p.x - e.x, p.y - e.y, e.attackDirX, e.attackDirY);
      const knockSpd = e.kind === 'shoulder_checker' ? 450 : 260;
      p.vx = knock.x * knockSpd;
      p.vy = knock.y * knockSpd;
      p.squashX = 0.75;
      p.squashY = 1.28;
      clearCharge(p);
      if (p.grabbedEnemyId !== null || p.grabbedCrateId !== null) {
        dropGrabbedEnemy(state);
        p.action = 'idle';
        p.phase = 'none';
      }

      if (!state.godMode) {
        const minHp =
          state.stageType === 'train_car' || state.mode === 'tutorial' || state.mode === 'dojo' ? 1 : 0;
        const baseDmg = e.kind === 'linked_drunks' ? 2 : T.ENEMY_DAMAGE;
        const dmg = hasHardPact(state, 'double_dmg')
          ? e.kind === 'linked_drunks'
            ? 3
            : baseDmg * 2
          : baseDmg;
        p.hp = Math.max(minHp, p.hp - dmg);
        state.damageTakenCount += 1;
        recordNearestHurtCodex(state, e.x, e.y);
      }
      state.comboCount = 0;
      state.comboDecayTimer = 0;

      events.push({
        type: 'player_hurt',
        x: p.x,
        y: p.y,
        dirX: knock.x,
        dirY: knock.y,
      });

      if (p.hp <= 0) {
        state.gameOver = true;
        state.victory = false;
        finalizeRunBill(state);
        state.screen = 'result';
        events.push({ type: 'game_over', x: p.x, y: p.y });
      }
      break;
    }
  }
}

function handleEnemyWallSplat(state, e, normalX, normalY, impactSpeed, hitX, hitY, events) {
  if (e.aiState === 'attack' && (e.kind === 'door_rusher' || e.isBoss)) {
    if (normalX !== 0) e.vx = normalX * Math.abs(e.vx) * 0.32;
    if (normalY !== 0) e.vy = normalY * Math.abs(e.vy) * 0.32;
    e.aiState = 'stun';
    e.stunTimer = e.isBoss ? 0.7 : T.DOOR_RUSHER_WALL_STUN_SEC;
    e.aiTimer = e.stunTimer;
    e.hitFlashTimer = 0.1;
    e.squashX = normalX !== 0 ? 0.68 : 1.3;
    e.squashY = normalY !== 0 ? 0.68 : 1.3;
    events.push({ type: 'wall_bonk', x: hitX, y: hitY, nx: normalX, ny: normalY });
    return;
  }

  if (e.launched && impactSpeed >= T.WALL_SPLAT_MIN_SPEED && e.wallSplatCooldown <= 0) {
    const billiard = hasPerk(state, 'human_billiard') && (e.thrown || (e.ballCount || 1) >= 2);
    const bounceMult = billiard ? 1.15 : T.WALL_BOUNCE_RESTITUTION;
    if (normalX !== 0) {
      e.vx = normalX * Math.min(1080, impactSpeed * bounceMult);
      e.vy *= billiard ? 0.96 : 0.85;
    } else if (normalY !== 0) {
      e.vy = normalY * Math.min(1080, impactSpeed * bounceMult);
      e.vx *= billiard ? 0.96 : 0.85;
    }
    if (billiard) {
      e.launched = true;
      e.thrown = true;
    }
    e.vz = Math.max(e.vz, 110);
    e.wallSplatCooldown = T.WALL_SPLAT_COOLDOWN_SEC;
    const wallDmg = hasPerk(state, 'wall_slammer') ? T.WALL_SPLAT_DAMAGE * 2 : T.WALL_SPLAT_DAMAGE;
    if (!e.dying) e.hp -= wallDmg;
    e.stunTimer = Math.max(e.stunTimer, T.WALL_SPLAT_STUN_SEC);
    e.aiState = 'stun';
    e.aiTimer = e.stunTimer;
    e.hitFlashTimer = 0.14;
    e.squashX = normalX !== 0 ? 0.62 : 1.36;
    e.squashY = normalY !== 0 ? 0.62 : 1.36;

    addCombo(state, 1);
    addUltCharge(state, T.ULT_GAIN_WALL);
    events.push({
      type: 'wall_splat',
      x: hitX,
      y: hitY,
      nx: normalX,
      ny: normalY,
      combo: state.comboCount,
    });
    triggerNearbyDebrisChain(state, hitX, hitY, events);

    // Train Car shattering window cracks (+¥40,000 bill per slammed window!)
    if (state.stageType === 'train_car' && normalY !== 0 && state.trainCarWindowCracks) {
      if (state.trainCarWindowCracks.length < 10) {
        state.trainCarWindowCracks.push({ x: hitX, y: hitY, side: normalY > 0 ? 'top' : 'bot' });
      }
      state.repairBillYen += T.TRAIN_CAR_WINDOW_BILL_YEN;
      events.push({ type: 'car_window_crack', x: hitX, y: hitY });
    }

    // Perk: 霸王壁咚 (Wall shockwave blasts surrounding enemies on every wall splat!)
    if (hasPerk(state, 'wall_slammer')) {
      emitShockwave(state, hitX, hitY, 125, 1, 520, 0.9, e.id, events, 1);
      events.push({ type: 'wall_slam_wave', x: hitX, y: hitY });
    }

    // Fusion Perk: 活体炸弹筐 (Thrown enemies & Brawl-Balls explode on wall impact!)
    if (hasPerk(state, 'fusion_live_bomb') && (e.thrown || (e.ballCount || 1) >= 2)) {
      emitShockwave(state, hitX, hitY, 118, 2, 620, 0.95, e.id, events, 2);
      events.push({ type: 'mini_fizz', x: hitX, y: hitY, radius: 118 });
    }

    // Thrown Passenger Tactical Special Impact (Onsen Monkey splash / Flash Streamer pop!)
    if (e.grabSpecial) {
      triggerThrownSpecialImpact(state, e, hitX, hitY, events);
    }

    if (e.parryBlastArmed) {
      e.parryBlastArmed = false;
      emitShockwave(state, hitX, hitY, 115, 1, 480, 0.85, e.id, events);
    }

    if (!e.dying && e.hp <= 0) {
      handleLethalHit(state, e, normalX, normalY, events);
    }
    return;
  }

  if (normalX !== 0) e.vx = e.launched ? normalX * Math.abs(e.vx) * 0.35 : 0;
  if (normalY !== 0) e.vy = e.launched ? normalY * Math.abs(e.vy) * 0.35 : 0;
}

function stepPhysicsSubsteps(state, dt, events) {
  const p = state.player;
  let maxSpeed = Math.hypot(p.vx, p.vy);
  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (!e.alive) continue;
    const s = Math.hypot(e.vx, e.vy);
    if (s > maxSpeed) maxSpeed = s;
  }

  const substeps = clamp(Math.ceil((maxSpeed * dt) / T.SUBSTEP_MAX_DISP), 1, T.MAX_SUBSTEPS);
  const subDt = dt / substeps;
  const arena = getArenaRect(state);
  const isTrainCar = state.stageType === 'train_car';

  for (let step = 0; step < substeps; step++) {
    p.x += p.vx * subDt;
    p.y += p.vy * subDt;
    p.x = clamp(p.x, arena.minX + p.r, arena.maxX - p.r);
    p.y = clamp(p.y, arena.minY + p.r, arena.maxY - p.r);

    // Steel grab-poles inside the speeding train car aisle!
    if (isTrainCar && state.trainCarPoles.length > 0) {
      for (let k = 0; k < state.trainCarPoles.length; k++) {
        const pole = state.trainCarPoles[k];
        const pdx = p.x - pole.x;
        const pdy = p.y - pole.y;
        const pMin = p.r + pole.r;
        if (pdx * pdx + pdy * pdy < pMin * pMin) {
          const n = normalize(pdx, pdy, 1, 0);
          p.x = pole.x + n.x * pMin;
          p.y = pole.y + n.y * pMin;
        }
      }
    }

    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      if (!e.alive || e.grabbed) continue;

      e.x += e.vx * subDt;
      e.y += e.vy * subDt;

      // Train car steel grab-pole collisions (launched commuters splat right off the chrome poles!)
      if (isTrainCar && state.trainCarPoles.length > 0) {
        for (let k = 0; k < state.trainCarPoles.length; k++) {
          const pole = state.trainCarPoles[k];
          const edx = e.x - pole.x;
          const edy = e.y - pole.y;
          const eMin = e.r + pole.r;
          if (edx * edx + edy * edy < eMin * eMin) {
            const n = normalize(edx, edy, 1, 0);
            e.x = pole.x + n.x * eMin;
            e.y = pole.y + n.y * eMin;
            const spd = Math.hypot(e.vx, e.vy);
            if (e.launched && spd >= T.WALL_SPLAT_MIN_SPEED * 0.85) {
              if (pole.pinball) {
                const pSpd = Math.min(1120, Math.max(580, spd * 1.35));
                e.vx = n.x * pSpd;
                e.vy = n.y * pSpd;
                e.vz = 150;
                e.launched = true;
                if (!e.dying) e.hp -= 1;
                e.stunTimer = Math.max(e.stunTimer, 0.9);
                e.aiState = 'stun';
                e.aiTimer = e.stunTimer;
                pole.hitFlash = 0.3;
                addCombo(state, 2);
                addUltCharge(state, 6);
                events.push({ type: 'pinball_pole_hit', x: pole.x, y: pole.y });
                if (!e.dying && e.hp <= 0) handleLethalHit(state, e, n.x, n.y, events);
                if (!e.alive) break;
              } else {
                handleEnemyWallSplat(state, e, n.x, n.y, spd, pole.x + n.x * pole.r, pole.y + n.y * pole.r, events);
                if (!e.alive) break;
              }
            }
          }
        }
        if (!e.alive) continue;
      }

      // Perk: 车门强磁吸 (works symmetrically for BOTH Eastbound right door & Westbound Hakone left door!)
      if (
        hasPerk(state, 'door_magnet') &&
        !e.isBoss &&
        (e.stunTimer > 0 || e.launched || e.dying)
      ) {
        const doorOpen = isTrainCar || (state.trainSwapTimer <= 0 && state.expressState !== 'passing');
        if (state.doorSide === -1 && !isTrainCar) {
          if (doorOpen && e.x - arena.doorX <= T.DOOR_MAGNET_RANGE) {
            e.vx -= T.DOOR_MAGNET_ACCEL * subDt;
          }
        } else {
          if (doorOpen && arena.doorX - e.x <= T.DOOR_MAGNET_RANGE) {
            e.vx += T.DOOR_MAGNET_ACCEL * subDt;
            if (isTrainCar) {
              e.vy += clamp((342 - e.y) * 3.2, -320, 320) * subDt;
            }
          }
        }
        const le = state.leftExpress;
        if (!isTrainCar && le && le.enabled && le.state === 'docked' && e.x - arena.minX <= T.DOOR_MAGNET_RANGE) {
          e.vx -= T.DOOR_MAGNET_ACCEL * subDt;
        }
      }

      if (!isTrainCar && state.doorSide === -1) {
        if (e.x - e.r <= arena.doorX && e.y >= arena.minY && e.y <= arena.maxY) {
          if (state.trainSwapTimer > 0 || state.expressState === 'passing') {
            e.x = arena.doorX + e.r + 2;
            handleEnemyWallSplat(state, e, 1, 0, Math.max(0, -e.vx), arena.doorX, e.y, events);
            if (!e.alive) continue;
          } else if (e.isBoss) {
            if (e.armor <= 0 && (e.launched || e.vx <= -110) && e.bossDoorClampCooldown <= 0) {
              triggerBossDoorClamp(state, e, events, true);
            } else {
              e.x = arena.doorX + e.r + (e.aiState === 'attack' ? 10 : 0);
              handleEnemyWallSplat(state, e, 1, 0, Math.max(0, -e.vx), arena.doorX, e.y, events);
            }
            continue;
          } else {
            const spd = Math.hypot(e.vx, e.vy);
            const doorEligible =
              e.dying ||
              (e.aiState !== 'attack' &&
                ((e.launched && (spd >= T.DOOR_KO_MIN_SPEED || e.vx <= -140)) ||
                  e.stunTimer > 0 ||
                  e.thrown));
            if (doorEligible) {
              triggerDoorKO(state, e, events);
              continue;
            } else {
              e.x = arena.doorX + e.r + (e.aiState === 'attack' ? 12 : 0);
              handleEnemyWallSplat(state, e, 1, 0, Math.max(0, -e.vx), arena.doorX, e.y, events);
              if (!e.alive) continue;
            }
          }
        }
        if (e.x + e.r >= arena.maxX) {
          const impact = Math.max(0, e.vx);
          e.x = arena.maxX - e.r;
          if (state.hakoneTerrain && state.hakoneTerrain.hasBoilingRim && impact >= 240 && !e.isBoss) {
            e.vx = -Math.max(460, impact * 1.1);
            e.launched = true;
            if (!e.dying) e.hp -= 1;
            events.push({ type: 'weather_callout', x: arena.maxX - 40, y: e.y, text: '♨ 烫汤反弹!!', color: '#FF7A00' });
            if (!e.dying && e.hp <= 0) handleLethalHit(state, e, -1, 0, events);
          } else {
            handleEnemyWallSplat(state, e, -1, 0, impact, arena.maxX, e.y, events);
          }
          if (!e.alive) continue;
        }
      } else {
        // Right-side execution zone: Platform train doors OR Train Car central gangway doorway (y: 256..428)!
        if (e.x + e.r >= arena.doorX && e.y >= arena.minY && e.y <= arena.maxY) {
          if (isTrainCar) {
            const inGangway = e.y >= 256 && e.y <= 428;
            const spd = Math.hypot(e.vx, e.vy);
            const doorEligible =
              inGangway &&
              (e.dying ||
                (e.aiState !== 'attack' &&
                  ((e.launched && (spd >= T.DOOR_KO_MIN_SPEED || e.vx >= 140)) ||
                    e.stunTimer > 0 ||
                    e.thrown)));
            if (doorEligible) {
              triggerDoorKO(state, e, events);
              continue;
            } else {
              e.x = arena.doorX - e.r - 2;
              handleEnemyWallSplat(state, e, -1, 0, Math.max(0, e.vx), arena.doorX, e.y, events);
              if (!e.alive) continue;
            }
          } else {
            const trackH = arena.maxY - arena.minY;
            const bayIdx = clamp(Math.floor(((e.y - arena.minY) / trackH) * 3), 0, 2);
            const bayFaulty = state.anomalyId === 'faulty_doors' && bayIdx === state.faultyBayIndex;

            if (state.trainSwapTimer > 0 || state.expressState === 'passing') {
              e.x = arena.doorX - e.r - 2;
              handleEnemyWallSplat(state, e, -1, 0, Math.max(0, e.vx), arena.doorX, e.y, events);
              if (!e.alive) continue;
            } else if (bayFaulty) {
              e.x = arena.doorX - e.r - 4;
              const impactSpd = Math.max(540, Math.abs(e.vx) * 1.2);
              if (!e.dying && !e.isBoss) e.hp -= 1;
              handleEnemyWallSplat(state, e, -1, 0, impactSpd, arena.doorX, e.y, events);
              if (e.alive && !e.isBoss) {
                const targetBay = bayIdx === 1 ? (e.y < (arena.minY + arena.maxY) * 0.5 ? 0 : 2) : 1;
                const targetY = arena.minY + (targetBay + 0.5) * (trackH / 3);
                const ny = targetY > e.y ? 1 : -1;
                e.vy = ny * 380;
              }
              events.push({ type: 'faulty_door_bounce', x: arena.doorX - 18, y: e.y });
              events.push({ type: 'weather_callout', x: arena.doorX - 48, y: e.y, text: '🎱 台球折返!!', color: '#FF7A00' });
              if (!e.alive) continue;
            } else if (e.isBoss) {
              if (e.armor <= 0 && (e.launched || e.vx >= 110) && e.bossDoorClampCooldown <= 0) {
                triggerBossDoorClamp(state, e, events);
              } else {
                e.x = arena.doorX - e.r - (e.aiState === 'attack' ? 10 : 0);
                handleEnemyWallSplat(state, e, -1, 0, Math.max(0, e.vx), arena.doorX, e.y, events);
              }
              continue;
            } else {
              const spd = Math.hypot(e.vx, e.vy);
              const doorEligible =
                e.dying ||
                (e.aiState !== 'attack' &&
                  ((e.launched && (spd >= T.DOOR_KO_MIN_SPEED || e.vx >= 140)) ||
                    e.stunTimer > 0 ||
                    e.thrown));

              if (doorEligible) {
                if (state.anomalyId === 'express_wind' && state.expressState === 'passing') {
                  events.push({ type: 'weather_callout', x: arena.doorX - 60, y: e.y, text: '💨 顺风风推!!', color: '#00D1FF' });
                }
                triggerDoorKO(state, e, events);
                continue;
              } else {
                e.x = arena.doorX - e.r - (e.aiState === 'attack' ? 12 : 0);
                handleEnemyWallSplat(state, e, -1, 0, Math.max(0, e.vx), arena.doorX, e.y, events);
                if (!e.alive) continue;
              }
            }
          }
        }

        if (e.x - e.r < arena.minX) {
          const hg = state.hakoneGate;
          if (!isTrainCar && hg && hg.broken && !hg.boarded && !e.isBoss && e.y >= 210 && e.y <= 490) {
            const spd = Math.hypot(e.vx, e.vy);
            const canBoardHakone =
              e.dying || (e.aiState !== 'attack' && (e.launched || e.stunTimer > 0 || e.thrown || spd >= 140));
            if (canBoardHakone) {
              hg.boarded = true;
              state.route = 'hakone';
              triggerDoorKO(state, e, events);
              events.push({ type: 'hakone_route_unlocked', x: arena.minX + 60, y: e.y });
              continue;
            }
          }
          const le = state.leftExpress;
          const leftDocked = !isTrainCar && le && le.enabled && le.state === 'docked' && e.y >= arena.minY + 30 && e.y <= arena.maxY - 30;
          if (leftDocked && e.isBoss && e.armor <= 0 && (e.launched || e.vx <= -110) && e.bossDoorClampCooldown <= 0) {
            triggerBossDoorClamp(state, e, events, true);
            continue;
          } else if (leftDocked && !e.isBoss) {
            const spd = Math.hypot(e.vx, e.vy);
            const leftEligible =
              e.dying ||
              (e.aiState !== 'attack' &&
                ((e.launched && (spd >= T.DOOR_KO_MIN_SPEED || e.vx <= -140)) ||
                  e.stunTimer > 0 ||
                  e.thrown));
            if (leftEligible) {
              triggerLeftExpressKO(state, e, events);
              continue;
            }
          }
          const impact = -e.vx;
          e.x = arena.minX + e.r;
          handleEnemyWallSplat(state, e, 1, 0, impact, arena.minX, e.y, events);
          if (!e.alive) continue;
        }
      }

      if (e.y - e.r < arena.minY) {
        const impact = -e.vy;
        e.y = arena.minY + e.r;
        handleEnemyWallSplat(state, e, 0, 1, impact, e.x, arena.minY, events);
        if (!e.alive) continue;
      }

      // Only intentionally THROWN enemies slamming into Yokohama Track Switch damage it (no stray misfires!)
      if (state.trackSwitch && !state.trackSwitch.broken && e.thrown) {
        const sw = state.trackSwitch;
        if (distSq(e.x, e.y, sw.x, sw.y) <= (e.r + sw.r + 6) * (e.r + sw.r + 6)) {
          const vDir = normalize(e.vx, e.vy, -1, 0);
          damageTrackSwitch(state, 2, vDir.x, vDir.y, events);
        }
      }

      if (e.y + e.r > arena.maxY) {
        const impact = e.vy;
        e.y = arena.maxY - e.r;
        handleEnemyWallSplat(state, e, 0, -1, impact, e.x, arena.maxY, events);
      }
    }

    // Enemy-enemy bowling transfer (parried enemies get wide +16px bowling radius!)
    for (let i = 0; i < state.enemies.length; i++) {
      const a = state.enemies[i];
      if (!a.alive || a.grabbed) continue;
      for (let j = i + 1; j < state.enemies.length; j++) {
        const b = state.enemies[j];
        if (!b.alive || b.grabbed) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDist = a.r + b.r;
        const parryExtra = a.parried || b.parried ? T.PARRY_BOWLING_EXTRA_R : 0;
        const hitDist = minDist + parryExtra;
        const d2 = dx * dx + dy * dy;
        if (d2 >= hitDist * hitDist) continue;

        const norm = normalize(dx, dy, 1, 0);
        if (d2 < minDist * minDist) {
          const overlap = minDist - norm.len;
          const half = overlap * 0.5 + 0.01;
          a.x -= norm.x * half;
          a.y -= norm.y * half;
          b.x += norm.x * half;
          b.y += norm.y * half;
        }

        const key = pairKey(a.id, b.id);
        if (state.pairCooldowns.has(key)) continue;

        const spdA = Math.hypot(a.vx, a.vy);
        const spdB = Math.hypot(b.vx, b.vy);
        const aCanChain = a.launched && spdA >= T.CHAIN_MIN_SPEED;
        const bCanChain = b.launched && spdB >= T.CHAIN_MIN_SPEED;

        if (aCanChain && (!bCanChain || spdA >= spdB)) {
          transferBowlingMomentum(state, a, b, norm.x, norm.y, spdA, key, events);
        } else if (bCanChain) {
          transferBowlingMomentum(state, b, a, -norm.x, -norm.y, spdB, key, events);
        }
      }
    }

    // Crates (stationary solid crates + flying launched/thrown cannonball crates!)
    for (let i = 0; i < state.crates.length; i++) {
      const c = state.crates[i];
      if (!c.alive || c.grabbed) continue;

      if (c.flying) {
        c.x += c.vx * subDt;
        c.y += c.vy * subDt;
        c.flyTimer -= subDt;

        const crateArena = getArenaRect(state);
        let impact =
          c.flyTimer <= 0 ||
          c.x - c.r <= crateArena.minX ||
          c.x + c.r >= crateArena.maxX ||
          c.y - c.r <= crateArena.minY ||
          c.y + c.r >= crateArena.maxY;

        if (!impact) {
          for (let j = 0; j < state.enemies.length; j++) {
            const e = state.enemies[j];
            if (!e.alive || e.grabbed) continue;
            const sumR = c.r + e.r + 8;
            if (distSq(c.x, c.y, e.x, e.y) <= sumR * sumR) {
              impact = true;
              break;
            }
          }
        }
        if (!impact) {
          for (let j = 0; j < state.vendingMachines.length; j++) {
            const vm = state.vendingMachines[j];
            if (!vm.alive) continue;
            if (distSq(c.x, c.y, vm.x, vm.y) <= (c.r + vm.r) * (c.r + vm.r)) {
              impact = true;
              break;
            }
          }
        }
        if (!impact) {
          for (let j = 0; j < state.glassGates.length; j++) {
            const g = state.glassGates[j];
            if (!g.alive) continue;
            if (circleIntersectsAABB(c.x, c.y, c.r, g.x, g.y, g.hw, g.hh)) {
              impact = true;
              break;
            }
          }
        }

        if (impact) {
          c.flying = false;
          c.x = clamp(c.x, crateArena.minX + c.r, crateArena.maxX - c.r);
          c.y = clamp(c.y, crateArena.minY + c.r, crateArena.maxY - c.r);
          const vDir = normalize(c.vx, c.vy, 1, 0);
          detonateCrateNow(state, c, vDir.x, vDir.y, true, events);
        }
        continue;
      }

      const pdx = p.x - c.x;
      const pdy = p.y - c.y;
      const pMin = p.r + c.r;
      if (pdx * pdx + pdy * pdy < pMin * pMin) {
        const n = normalize(pdx, pdy, 1, 0);
        p.x = c.x + n.x * pMin;
        p.y = c.y + n.y * pMin;
      }

      for (let j = 0; j < state.enemies.length; j++) {
        const e = state.enemies[j];
        if (!e.alive || e.grabbed) continue;
        const edx = e.x - c.x;
        const edy = e.y - c.y;
        const eMin = e.r + c.r;
        if (edx * edx + edy * edy < eMin * eMin) {
          const n = normalize(edx, edy, 1, 0);
          e.x = c.x + n.x * eMin;
          e.y = c.y + n.y * eMin;

          const spd = Math.hypot(e.vx, e.vy);
          const fromPlayer = e.launched || e.thrown || e.parried || e.dying;
          if (!c.triggered && (fromPlayer || e.aiState === 'attack') && spd >= T.CRATE_TRIGGER_SPEED) {
            const vDir = normalize(e.vx, e.vy, -n.x, -n.y);
            // Enemy self-crash still pops the fragile crate, but without player demolition perk chains
            triggerCrate(state, c, vDir.x, vDir.y, events, fromPlayer);
          }
        }
      }
    }

    // Vending machines (heavy metal cabinet: enemies cannot topple it on their own!)
    for (let i = 0; i < state.vendingMachines.length; i++) {
      const vm = state.vendingMachines[i];
      if (!vm.alive) continue;

      const pdx = p.x - vm.x;
      const pdy = p.y - vm.y;
      const pMin = p.r + vm.r;
      if (pdx * pdx + pdy * pdy < pMin * pMin) {
        const n = normalize(pdx, pdy, 1, 0);
        p.x = vm.x + n.x * pMin;
        p.y = vm.y + n.y * pMin;
      }

      for (let j = 0; j < state.enemies.length; j++) {
        const e = state.enemies[j];
        if (!e.alive || e.grabbed) continue;
        const edx = e.x - vm.x;
        const edy = e.y - vm.y;
        const eMin = e.r + vm.r;
        if (edx * edx + edy * edy < eMin * eMin) {
          const n = normalize(edx, edy, 1, 0);
          e.x = vm.x + n.x * eMin;
          e.y = vm.y + n.y * eMin;

          const spd = Math.hypot(e.vx, e.vy);
          const fromPlayer = e.launched || e.thrown || e.parried || e.dying;
          if (fromPlayer && spd >= T.VENDING_TRIGGER_SPEED) {
            const vDir = normalize(e.vx, e.vy, -n.x, -n.y);
            damageOrToppleVending(state, vm, vDir.x, vDir.y, true, events);
            break;
          } else if (e.aiState === 'attack' && e.kind === 'door_rusher') {
            // Heavy vending machine acts as solid cover that bonks charging rushers into stun!
            e.vx = n.x * Math.max(120, spd * 0.28);
            e.vy = n.y * Math.max(120, spd * 0.28);
            e.aiState = 'stun';
            e.stunTimer = T.DOOR_RUSHER_WALL_STUN_SEC;
            e.aiTimer = e.stunTimer;
            e.hitFlashTimer = 0.1;
            vm.shakeTimer = 0.12;
            events.push({ type: 'wall_bonk', x: vm.x + n.x * vm.r, y: vm.y + n.y * vm.r, nx: n.x, ny: n.y });
          }
        }
      }
    }

    // Glass gates (blocks walkers; rushers self-shatter without player ult/perk chains; player launch shatters fully)
    for (let i = 0; i < state.glassGates.length; i++) {
      const g = state.glassGates[i];
      if (!g.alive) continue;

      separateCircleFromAABB(p, g.x, g.y, g.hw, g.hh);

      for (let j = 0; j < state.enemies.length; j++) {
        const e = state.enemies[j];
        if (!e.alive || e.grabbed) continue;
        if (circleIntersectsAABB(e.x, e.y, e.r, g.x, g.y, g.hw, g.hh)) {
          const spd = Math.hypot(e.vx, e.vy);
          const fromPlayer = e.launched || e.thrown || e.parried || e.dying;
          if (fromPlayer && spd >= T.GLASS_TRIGGER_SPEED) {
            const vDir = normalize(e.vx, e.vy, 1, 0);
            shatterGlassGate(state, g, vDir.x, vDir.y, events, true);
            break;
          } else if (e.aiState === 'attack' && e.kind === 'door_rusher' && spd >= 420) {
            const vDir = normalize(e.vx, e.vy, 1, 0);
            shatterGlassGate(state, g, vDir.x, vDir.y, events, false);
            break;
          } else {
            separateCircleFromAABB(e, g.x, g.y, g.hw, g.hh);
          }
        }
      }
    }

    checkParryAndEnemyHits(state, events);
    if (state.gameOver) break;
  }
}

function triggerThrownSpecialImpact(state, striker, ix, iy, events) {
  const sp = striker.grabSpecial;
  if (!sp) return;
  striker.grabSpecial = null;
  if (sp === 'monkey_splash') {
    addFloorZone(state, { kind: 'foam', x: ix, y: iy, r: 96 });
    for (let i = 0; i < state.enemies.length; i++) {
      const en = state.enemies[i];
      if (!en.alive || en.grabbed || en.id === striker.id) continue;
      if (distSq(en.x, en.y, ix, iy) <= (118 + en.r) * (118 + en.r)) {
        en.steamSlowTimer = Math.max(en.steamSlowTimer || 0, 2.8);
        if (!en.isBoss) {
          en.stunTimer = Math.max(en.stunTimer, 0.75);
          en.aiState = 'stun';
          en.aiTimer = en.stunTimer;
        }
      }
    }
    state.repairBillYen += 140000;
    events.push({ type: 'mini_fizz', x: ix, y: iy, radius: 112 });
    events.push({ type: 'weather_callout', x: ix, y: iy - 24, text: '🐒 泼汤减速!!', color: '#00D1FF' });
  } else if (sp === 'flash_pop') {
    emitShockwave(state, ix, iy, 114, 1, 480, 1.05, striker.id, events, 2);
    state.repairBillYen += 160000;
    events.push({ type: 'weather_callout', x: ix, y: iy - 24, text: '📸 闪光震晕!!', color: '#FFD21E' });
  }
}

function transferBowlingMomentum(state, striker, victim, nx, ny, strikerSpeed, key, events) {
  if (striker.grabSpecial) {
    triggerThrownSpecialImpact(state, striker, victim.x, victim.y, events);
  }
  const sDir = normalize(striker.vx, striker.vy, nx, ny);
  const outDir = normalize(nx * 0.62 + sDir.x * 0.38, ny * 0.62 + sDir.y * 0.38, nx, ny);
  const fullPierce = Boolean(striker.fullMomentumBowling);
  const isParryBall = Boolean(striker.parried);
  const strikerCount = striker.ballCount || 1;
  const victimCount = victim.ballCount || 1;
  const transferRatio = fullPierce ? 1.0 : isParryBall ? 0.95 : T.CHAIN_TRANSFER_RATIO;
  const chainDmg = fullPierce ? T.CHAIN_DAMAGE + 1 : T.CHAIN_DAMAGE;
  const transferSpeed = Math.max(T.CHAIN_MIN_SPEED, strikerSpeed * transferRatio);

  if (victim.isBoss) {
    const bonusDmg = strikerCount >= 2 ? strikerCount * 2 : 1;
    const isThrownHuman = Boolean(striker.thrown);
    const bonusArmor = isThrownHuman
      ? Math.max(3, strikerCount + 2)
      : strikerCount >= 2
      ? strikerCount + 1
      : 2;
    applyBossDamage(state, victim, chainDmg + bonusDmg, bonusArmor, outDir.x, outDir.y, transferSpeed * 0.75, events);
    if (isThrownHuman) {
      state.repairBillYen += 300000;
      events.push({ type: 'human_armor_break', x: victim.x, y: victim.y, dirX: outDir.x, dirY: outDir.y });
    }
    striker.vx *= -0.45;
    striker.vy *= -0.45;
    state.pairCooldowns.set(key, T.PAIR_COOLDOWN_SEC);
    addCombo(state, strikerCount);
    return;
  }

  // Thrown Human Bowling Ball force-shatters regular enemy shields (luggage blockers & Hakone railfans)!
  if (striker.thrown && victim.hasShield && !victim.shieldBroken) {
    breakEnemyShield(victim, outDir.x, outDir.y, events);
    state.repairBillYen += 180000;
    events.push({ type: 'human_armor_break', x: victim.x, y: victim.y, dirX: outDir.x, dirY: outDir.y });
  }

  // MANGA BRAWL-BALL STACKING (人肉乱斗球串烧!):
  // Earned only from high-skill high-speed launches (Full Charge / Parry / Shunpo / rolling existing ball),
  // OR slamming a thrown enemy into an ALREADY-stunned victim!
  const canMerge =
    !striker.isBoss &&
    !victim.isBoss &&
    strikerSpeed >= T.BRAWL_BALL_MERGE_SPEED &&
    (striker.brawlMergeEligible || strikerCount >= 2 || isParryBall || (striker.thrown && victim.stunTimer > 0)) &&
    strikerCount + victimCount <= T.BRAWL_BALL_MAX_SIZE;

  if (canMerge) {
    breakEnemyShield(victim, outDir.x, outDir.y, events);
    if (!striker.ballMembers) striker.ballMembers = [];
    striker.ballMembers.push({ kind: victim.kind, hp: Math.max(1, victim.hp), maxHp: victim.maxHp });
    if (victim.ballMembers && victim.ballMembers.length > 0) {
      for (let m = 0; m < victim.ballMembers.length; m++) {
        striker.ballMembers.push(victim.ballMembers[m]);
      }
      victim.ballMembers = [];
    }
    victim.alive = false;

    // Keep Shunpo lock seamlessly tracking the merged Brawl-Ball!
    if (state.player.shunpoTargetId === victim.id) {
      state.player.shunpoTargetId = striker.id;
    }

    striker.ballCount = 1 + striker.ballMembers.length;
    striker.r = 20 + (striker.ballCount - 1) * 7;
    striker.dying = false;
    striker.dyingTimer = 0;
    striker.hp = Math.max(striker.hp, 2) + Math.max(1, victim.hp);
    striker.maxHp = Math.max(striker.maxHp, striker.hp);

    const nextSpd = Math.min(1140, strikerSpeed * T.BRAWL_BALL_KEEP_SPEED + T.BRAWL_BALL_SPEED_BOOST);
    striker.vx = outDir.x * nextSpd;
    striker.vy = outDir.y * nextSpd;
    striker.vz = Math.max(striker.vz, 145);
    striker.launched = true;
    striker.brawlMergeEligible = true;
    striker.stunTimer = Math.max(striker.stunTimer, T.BRAWL_BALL_STUN_SEC);
    striker.aiState = 'stun';
    striker.aiTimer = striker.stunTimer;
    striker.hitFlashTimer = 0.14;
    striker.squashX = 1.32;
    striker.squashY = 0.72;

    if (striker.ballCount > state.maxBrawlBall) {
      state.maxBrawlBall = striker.ballCount;
    }

    state.pairCooldowns.set(key, T.PAIR_COOLDOWN_SEC);
    addCombo(state, striker.ballCount);
    addUltCharge(state, T.ULT_GAIN_CHAIN + striker.ballCount * 2);

    if (striker.parryBlastArmed) {
      striker.parryBlastArmed = false;
      emitShockwave(state, striker.x, striker.y, 120, 1, 480, 0.85, striker.id, events);
    }

    events.push({
      type: 'brawl_merge',
      x: striker.x,
      y: striker.y,
      count: striker.ballCount,
      dirX: outDir.x,
      dirY: outDir.y,
      combo: state.comboCount,
    });
    return;
  }

  breakEnemyShield(victim, outDir.x, outDir.y, events);
  victim.vx = outDir.x * transferSpeed;
  victim.vy = outDir.y * transferSpeed;
  victim.vz = 125;
  victim.launched = true;
  victim.thrown = false;
  victim.fullMomentumBowling = fullPierce;
  if (!victim.dying) victim.hp -= chainDmg;
  victim.stunTimer = Math.max(victim.stunTimer, 0.55);
  victim.aiState = 'stun';
  victim.aiTimer = victim.stunTimer;
  victim.hitFlashTimer = 0.12;
  victim.squashX = 1.28;
  victim.squashY = 0.74;

  // Parried bowling balls retain 78% speed so they plow through multiple enemies into the right door!
  const keepMult = isParryBall ? T.PARRY_BOWLING_KEEP : fullPierce ? 0.65 : T.CHAIN_ATTACKER_KEEP;
  striker.vx *= keepMult;
  striker.vy *= keepMult;

  state.pairCooldowns.set(key, T.PAIR_COOLDOWN_SEC);
  addCombo(state, 1);
  addUltCharge(state, T.ULT_GAIN_CHAIN);

  const midX = (striker.x + victim.x) * 0.5;
  const midY = (striker.y + victim.y) * 0.5;

  if (striker.parryBlastArmed) {
    striker.parryBlastArmed = false;
    emitShockwave(state, midX, midY, 115, 1, 480, 0.85, striker.id, events);
  }
  if (hasPerk(state, 'fusion_live_bomb') && (striker.thrown || strikerCount >= 2)) {
    emitShockwave(state, midX, midY, 118, 2, 620, 0.95, striker.id, events, 2);
    events.push({ type: 'mini_fizz', x: midX, y: midY, radius: 118 });
  }

  events.push({
    type: 'chain_hit',
    x: midX,
    y: midY,
    dirX: outDir.x,
    dirY: outDir.y,
    combo: state.comboCount,
  });

  if (!victim.dying && victim.hp <= 0) {
    handleLethalHit(state, victim, outDir.x, outDir.y, events);
  }
}

function detonateCrateNow(state, crate, dirX, dirY, byPlayer, events) {
  if (!crate || !crate.alive) return;

  const blastRadius =
    byPlayer && hasPerk(state, 'double_fizz')
      ? T.CRATE_EXPLODE_RADIUS * T.DOUBLE_FIZZ_RADIUS_MULT
      : T.CRATE_EXPLODE_RADIUS;
  const crateDmg = byPlayer ? T.CRATE_DAMAGE : T.CRATE_ENEMY_SELF_DAMAGE;
  const crateKb = byPlayer ? T.CRATE_KNOCKBACK : T.CRATE_ENEMY_SELF_KNOCKBACK;

  crate.alive = false;
  crate.flying = false;
  crate.grabbed = false;
  state.repairBillYen += Math.round(
    T.CRATE_BILL_YEN * (state.equippedBadge === 'neon_vip_pass' ? 1.35 : 1.0)
  );
  if (byPlayer) {
    addUltCharge(state, T.ULT_GAIN_PROP);
    onPropDestroyedPerks(state, crate.x, crate.y, events);
    triggerNearbyDebrisChain(state, crate.x, crate.y, events);
  }

  addFloorZone(state, {
    kind: 'foam',
    x: crate.x,
    y: crate.y,
    r: T.FOAM_ZONE_RADIUS,
  });

  const hasDoubleFizz = byPlayer && hasPerk(state, 'double_fizz');
  if (hasDoubleFizz) {
    addUltCharge(state, 5);
    state.pendingBlasts.push({
      x: crate.x + (Math.random() - 0.5) * 26,
      y: crate.y + (Math.random() - 0.5) * 26,
      radius: 96,
      damage: 1,
      kb: 640,
      timer: 0.24,
    });
  }

  for (let j = 0; j < state.enemies.length; j++) {
    const e = state.enemies[j];
    if (!e.alive || e.grabbed) continue;
    const sumR = blastRadius + e.r;
    if (distSq(crate.x, crate.y, e.x, e.y) <= sumR * sumR) {
      const rawOut = normalize(e.x - crate.x, e.y - crate.y, dirX, dirY);
      const out = hasDoubleFizz
        ? normalize(rawOut.x * 0.68 + 0.42, rawOut.y * 0.85, 1, 0)
        : rawOut;
      if (e.isBoss) {
        const isGrabThrownCrate = Boolean(crate.thrownByGrab);
        const armorBreak = byPlayer ? (isGrabThrownCrate ? 5 : 3) : 1;
        applyBossDamage(state, e, crateDmg + (isGrabThrownCrate ? 1 : 0), armorBreak, out.x, out.y, crateKb * 0.72, events);
        if (isGrabThrownCrate && e.aiState === 'windup') {
          e.aiState = 'stun';
          e.aiTimer = 0.65;
          e.bossStaggerTimer = Math.max(e.bossStaggerTimer || 0, 0.65);
          e.vx *= 0.2;
          e.vy *= 0.2;
          state.repairBillYen += 220000;
          events.push({ type: 'human_armor_break', x: e.x, y: e.y, dirX: out.x, dirY: out.y });
          events.push({ type: 'weather_callout', x: e.x, y: e.y - 46, text: '💥 砸筐断招!!', color: '#FFD21E' });
        }
        if (byPlayer) addCombo(state, 1);
        continue;
      }
      if (byPlayer) breakEnemyShield(e, out.x, out.y, events);
      e.vx = out.x * crateKb;
      e.vy = out.y * crateKb;
      e.vz = byPlayer ? 210 : 120;
      e.launched = true;
      e.thrown = false;
      e.killedByProp = true;
      if (!e.dying) e.hp -= crateDmg;
      e.stunTimer = Math.max(e.stunTimer, byPlayer ? 0.75 : 0.65);
      e.aiState = 'stun';
      e.aiTimer = e.stunTimer;
      e.hitFlashTimer = 0.16;
      e.squashX = 1.35;
      e.squashY = 0.68;

      if (byPlayer) addCombo(state, 1);

      if (!e.dying && e.hp <= 0) {
        handleLethalHit(state, e, out.x, out.y, events);
      }
    }
  }

  for (let j = 0; j < state.crates.length; j++) {
    const other = state.crates[j];
    if (!other.alive || other.triggered || other.grabbed || other.flying) continue;
    const sumR = blastRadius + other.r;
    if (distSq(crate.x, crate.y, other.x, other.y) <= sumR * sumR) {
      const out = normalize(other.x - crate.x, other.y - crate.y, 1, 0);
      triggerCrate(state, other, out.x, out.y, events, byPlayer);
    }
  }
  for (let j = 0; j < state.extinguishers.length; j++) {
    const ext = state.extinguishers[j];
    if (!ext.alive || ext.rocketing) continue;
    const sumR = blastRadius + ext.r;
    if (distSq(crate.x, crate.y, ext.x, ext.y) <= sumR * sumR) {
      const out = normalize(ext.x - crate.x, ext.y - crate.y, 1, 0);
      igniteExtinguisher(state, ext, out.x, out.y, events);
    }
  }
  if (byPlayer) {
    for (let j = 0; j < state.vendingMachines.length; j++) {
      const vm = state.vendingMachines[j];
      if (!vm.alive) continue;
      const sumR = blastRadius + vm.r;
      if (distSq(crate.x, crate.y, vm.x, vm.y) <= sumR * sumR) {
        const out = normalize(vm.x - crate.x, vm.y - crate.y, 1, 0);
        damageOrToppleVending(state, vm, out.x, out.y, true, events);
      }
    }
    for (let j = 0; j < state.glassGates.length; j++) {
      const g = state.glassGates[j];
      if (!g.alive) continue;
      if (circleIntersectsAABB(crate.x, crate.y, blastRadius, g.x, g.y, g.hw, g.hh)) {
        const out = normalize(g.x - crate.x, g.y - crate.y, 1, 0);
        shatterGlassGate(state, g, out.x, out.y, events, true);
      }
    }
  }

  events.push({
    type: 'crate_explode',
    x: crate.x,
    y: crate.y,
    radius: blastRadius,
    dirX,
    dirY,
  });
}

function updatePendingExplosions(state, dt, events) {
  if (state.pendingExplosions.length === 0) return;

  const ready = [];
  const remaining = [];
  for (let i = 0; i < state.pendingExplosions.length; i++) {
    const item = state.pendingExplosions[i];
    item.timer -= dt;
    if (item.timer <= 0) ready.push(item);
    else remaining.push(item);
  }
  state.pendingExplosions = remaining;

  for (let i = 0; i < state.crates.length; i++) {
    const c = state.crates[i];
    if (c.alive && c.triggered && c.fuseTimer > 0) {
      c.fuseTimer = Math.max(0, c.fuseTimer - dt);
    }
  }

  for (let i = 0; i < ready.length; i++) {
    const item = ready[i];
    const crate = state.crates.find((c) => c.id === item.crateId);
    if (!crate || !crate.alive) continue;
    detonateCrateNow(state, crate, item.dirX, item.dirY, item.byPlayer !== false, events);
  }
}

function updatePendingBlasts(state, dt, events) {
  if (state.pendingBlasts.length === 0) return;
  const ready = [];
  const keep = [];
  for (let i = 0; i < state.pendingBlasts.length; i++) {
    const b = state.pendingBlasts[i];
    b.timer -= dt;
    if (b.timer <= 0) ready.push(b);
    else keep.push(b);
  }
  state.pendingBlasts = keep;

  for (let i = 0; i < ready.length; i++) {
    const b = ready[i];
    emitShockwave(state, b.x, b.y, b.radius, b.damage, b.kb, 0.7, -1, events);
    events.push({ type: 'mini_fizz', x: b.x, y: b.y, radius: b.radius });
  }
}

function updatePendingDrops(state, dt, events) {
  if (state.pendingDrops.length === 0) return;
  const landed = [];
  const keep = [];
  for (let i = 0; i < state.pendingDrops.length; i++) {
    const d = state.pendingDrops[i];
    d.timer -= dt;
    if (d.timer <= 0) landed.push(d);
    else keep.push(d);
  }
  state.pendingDrops = keep;

  for (let i = 0; i < landed.length; i++) {
    const d = landed[i];
    if (d.category === 'enemy') {
      const en = spawnEnemy(state, d.kind, d.x, d.y);
      en.z = 50;
      en.vz = -120;
      if (d.kind === 'onsen_monkey') {
        en.attackCooldown = 0.35 + ((en.id * 37) % 100) * 0.011;
      }
      if (d.alpha) {
        en.monkeyAlpha = true;
        en.hp = 4;
        en.maxHp = 4;
        en.r = 20;
      }
    } else if (d.category === 'prop') {
      if (d.kind === 'crate') spawnCrate(state, d.x, d.y);
      else if (d.kind === 'vending') spawnVendingMachine(state, d.x, d.y);
      else if (d.kind === 'glass') spawnGlassGate(state, d.x, d.y);
      else if (d.kind === 'extinguisher') spawnExtinguisher(state, d.x, d.y);
      if (d.shockwaveOnLand) {
        emitShockwave(state, d.x, d.y, 95, 0, 220, 0.75, -1, events);
      }
      events.push({ type: 'prop_drop_land', x: d.x, y: d.y });
    }
  }
}

function updateProjectiles(state, dt, events) {
  if (state.projectiles.length === 0) return;
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const pr = state.projectiles[i];
    pr.life -= dt;
    if (pr.homing && !pr.hostile) {
      let best = null;
      let bestD2 = 340 * 340;
      for (let k = 0; k < state.enemies.length; k++) {
        const en = state.enemies[k];
        if (!en.alive || en.grabbed || pr.hitIds.has(en.id)) continue;
        const d2 = distSq(pr.x, pr.y, en.x, en.y);
        if (d2 < bestD2) {
          bestD2 = d2;
          best = en;
        }
      }
      if (best) {
        const spd = Math.hypot(pr.vx, pr.vy) || 680;
        const cur = normalize(pr.vx, pr.vy, 1, 0);
        const toT = normalize(best.x - pr.x, best.y - pr.y, cur.x, cur.y);
        const blend = Math.min(1, dt * 6.5);
        const steered = normalize(cur.x + (toT.x - cur.x) * blend, cur.y + (toT.y - cur.y) * blend, cur.x, cur.y);
        pr.vx = steered.x * spd;
        pr.vy = steered.y * spd;
      }
    }
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;

    const projArena = getArenaRect(state);
    if (
      pr.life <= 0 ||
      pr.x < projArena.minX ||
      pr.x > projArena.maxX ||
      pr.y < projArena.minY ||
      pr.y > projArena.maxY
    ) {
      state.projectiles.splice(i, 1);
      continue;
    }

    let consumed = false;

    // Boomerang briefcase returns to drunk chief after outbound flight!
    if (pr.kind === 'briefcase' && pr.hostile) {
      if (!pr.returning) {
        pr.returnTimer -= dt;
        if (pr.returnTimer <= 0) {
          pr.returning = true;
          const owner = state.enemies.find((en) => en.id === pr.ownerId && en.alive);
          if (owner) {
            const back = normalize(owner.x - pr.x, owner.y - pr.y, -pr.vx, -pr.vy);
            pr.vx = back.x * T.MIDBOSS_BRIEFCASE_SPEED * 1.1;
            pr.vy = back.y * T.MIDBOSS_BRIEFCASE_SPEED * 1.1;
          } else {
            pr.vx = -pr.vx;
            pr.vy = -pr.vy;
          }
        }
      } else {
        const owner = state.enemies.find((en) => en.id === pr.ownerId && en.alive);
        if (owner && distSq(pr.x, pr.y, owner.x, owner.y) <= (owner.r + pr.r) * (owner.r + pr.r)) {
          state.projectiles.splice(i, 1);
          continue;
        }
      }
    }

    // Hostile boss suitcases, briefcase, water blades & ranged sniper cans: parryable right back!
    if (pr.hostile) {
      const p = state.player;
      const catchPerk = hasPerk(state, 'barehand_catch');
      const parryR =
        (hasPerk(state, 'white_gloves') ? T.PARRY_RADIUS + 22 : T.PARRY_RADIUS) +
        (catchPerk ? 34 : 0);
      const phantomDashParry =
        hasPerk(state, 'fusion_phantom_ram') &&
        p.action === 'dash' &&
        p.phaseTimer <= T.DASH_DURATION_SEC * 0.58;
      if (
        ((p.action === 'parry' && p.phase === 'active') || phantomDashParry) &&
        distSq(pr.x, pr.y, p.x, p.y) <= (parryR + pr.r) * (parryR + pr.r)
      ) {
        pr.hostile = false;
        const reflectSpd = catchPerk ? 880 : pr.kind === 'enemy_can' ? 820 : 740;
        pr.vx = p.aimX * reflectSpd;
        pr.vy = p.aimY * reflectSpd;
        pr.life = 1.25;
        pr.damage = catchPerk ? 4 : pr.kind === 'briefcase' || pr.kind === 'enemy_can' ? 3 : 2;
        if (catchPerk) {
          pr.armorDmg = 3;
          pr.kb = 740;
          pr.homing = true;
        } else if (pr.kind === 'enemy_can') {
          pr.kb = 620;
        }
        if (hasPerk(state, 'triple_deflect') && !pr.splitChild) {
          pr.homing = true;
          const baseA = Math.atan2(p.aimY, p.aimX);
          const offsets = [-0.24, 0.24];
          for (let s = 0; s < offsets.length; s++) {
            const a = baseA + offsets[s];
            state.projectiles.push({
              id: state.nextId++,
              kind: pr.kind,
              hostile: false,
              homing: true,
              splitChild: true,
              ownerId: pr.ownerId,
              x: pr.x,
              y: pr.y,
              vx: Math.cos(a) * reflectSpd,
              vy: Math.sin(a) * reflectSpd,
              r: pr.r,
              damage: Math.max(2, pr.damage - 1),
              armorDmg: pr.armorDmg || 2,
              kb: pr.kb || 420,
              life: 1.15,
              hitIds: new Set(),
            });
          }
        }
        p.iframeTimer = Math.max(p.iframeTimer, T.PARRY_SUCCESS_IFRAME_SEC);
        p.parrySuccessFlag = true;
        addCombo(state, 1);

        if (!p.parryHitIds.has('proj_fx')) {
          p.parryHitIds.add('proj_fx');
          state.parryCount += 1;
          addUltCharge(state, hasPerk(state, 'emergency_bell') ? 18 : 12);
          if (hasPerk(state, 'zero_delay')) {
            triggerZeroDelayBonus(state, events);
          }
          if (state.anomalyId === 'blackout_surge' && state.blackoutTimer > 0) {
            state.blackoutTimer = 0;
            state.blackoutCooldown = 5.4;
            emitShockwave(state, p.x, p.y, 220, 1, 520, 1.35, -1, events, 1);
            events.push({ type: 'blackout_restore', x: p.x, y: p.y });
          }
          triggerParryCrossPerks(state, pr.x, pr.y, p.aimX, p.aimY, events);
          const shooter =
            (pr.ownerId
              ? state.enemies.find((en) => en.id === pr.ownerId && en.alive && !en.grabbed)
              : null) ||
            state.enemies.find((en) => en.alive && en.isBoss);
          if (shooter) {
            p.shunpoActive = true;
            p.shunpoTargetId = shooter.id;
            p.shunpoElapsed = 0;
            p.shunpoChainCount = 0;
          }
          events.push({
            type: catchPerk ? 'barehand_catch' : 'parry_success',
            x: pr.x,
            y: pr.y,
            dirX: p.aimX,
            dirY: p.aimY,
            combo: state.comboCount,
          });
        } else {
          addUltCharge(state, 3);
          events.push({ type: 'projectile_parry', x: pr.x, y: pr.y, dirX: p.aimX, dirY: p.aimY, combo: state.comboCount });
        }
        continue;
      }
      // Hostile thrown cans can also detonate beer crates on impact!
      if (pr.kind === 'enemy_can') {
        let hitCrate = false;
        for (let j = 0; j < state.crates.length; j++) {
          const c = state.crates[j];
          if (!c.alive || c.triggered || c.grabbed) continue;
          const sumR = pr.r + c.r;
          if (distSq(pr.x, pr.y, c.x, c.y) <= sumR * sumR) {
            const dir = normalize(pr.vx, pr.vy, 1, 0);
            triggerCrate(state, c, dir.x, dir.y, events, false);
            hitCrate = true;
            break;
          }
        }
        if (hitCrate) {
          state.projectiles.splice(i, 1);
          continue;
        }
      }
      if (p.iframeTimer <= 0 && distSq(pr.x, pr.y, p.x, p.y) <= (p.r + pr.r) * (p.r + pr.r)) {
        hurtPlayerFromThreat(state, pr.x, pr.y, pr.vx, pr.vy, events);
        state.projectiles.splice(i, 1);
      }
      continue;
    }

    for (let j = 0; j < state.enemies.length; j++) {
      const e = state.enemies[j];
      if (!e.alive || e.grabbed || pr.hitIds.has(e.id)) continue;
      const sumR = pr.r + e.r;
      if (distSq(pr.x, pr.y, e.x, e.y) <= sumR * sumR) {
        pr.hitIds.add(e.id);
        const dir = normalize(pr.vx, pr.vy, 1, 0);
        if (e.isBoss) {
          applyBossDamage(
            state,
            e,
            pr.damage,
            pr.armorDmg ||
              (pr.kind === 'boss_case' ||
              pr.kind === 'briefcase' ||
              pr.kind === 'water_blade' ||
              pr.kind === 'champagne_cork' ||
              pr.kind === 'bill_talisman'
                ? 2
                : 1),
            dir.x,
            dir.y,
            pr.kb,
            events
          );
          if (e.isMidBoss && (pr.kind === 'briefcase' || pr.kind === 'water_blade')) {
            e.stunTimer = Math.max(e.stunTimer, 1.15);
            e.aiState = 'stun';
            e.aiTimer = e.stunTimer;
            // BOSS 2 SIGNATURE EASTER EGG: Reflected briefcase bursts Drunk Chief's overtime papers everywhere!
            if (pr.kind === 'briefcase') {
              events.push({ type: 'chief_papers_burst', x: e.x, y: e.y });
            }
          }
          addCombo(state, 1);
          events.push({ type: 'projectile_hit', kind: pr.kind, x: pr.x, y: pr.y, dirX: dir.x, dirY: dir.y });
          consumed = true;
          break;
        }
        if (!e.dying) e.hp -= pr.damage;
        e.vx += dir.x * pr.kb;
        e.vy += dir.y * pr.kb;
        e.launched = true;
        e.hitFlashTimer = 0.09;
        if (e.aiState === 'windup') {
          e.aiState = 'stun';
          e.stunTimer = Math.max(e.stunTimer, 0.45);
          e.aiTimer = e.stunTimer;
        }
        addCombo(state, 1);
        events.push({ type: 'projectile_hit', kind: pr.kind, x: pr.x, y: pr.y, dirX: dir.x, dirY: dir.y });
        if (!e.dying && e.hp <= 0) {
          handleLethalHit(state, e, dir.x, dir.y, events);
        }
        consumed = true;
        break;
      }
    }

    // BOSS 1 & SNIPER EASTER EGG: Reflected water blades / cans detonate beer crates on their way back!
    if (!consumed && (pr.kind === 'can' || pr.kind === 'enemy_can' || pr.kind === 'water_blade')) {
      for (let j = 0; j < state.crates.length; j++) {
        const c = state.crates[j];
        if (!c.alive || c.triggered) continue;
        const sumR = pr.r + c.r;
        if (distSq(pr.x, pr.y, c.x, c.y) <= sumR * sumR) {
          const dir = normalize(pr.vx, pr.vy, 1, 0);
          triggerCrate(state, c, dir.x, dir.y, events);
          consumed = pr.kind === 'can' || pr.kind === 'enemy_can';
          break;
        }
      }
    }
    if (!consumed && pr.kind === 'water_blade') {
      for (let j = 0; j < state.glassGates.length; j++) {
        const g = state.glassGates[j];
        if (!g.alive) continue;
        if (Math.abs(pr.x - g.x) <= g.hw + pr.r && Math.abs(pr.y - g.y) <= g.hh + pr.r) {
          const dir = normalize(pr.vx, pr.vy, 1, 0);
          shatterGlassGate(state, g, dir.x, dir.y, events);
          break;
        }
      }
    }

    if (consumed) {
      state.projectiles.splice(i, 1);
    }
  }
}

function updateZAxis(state, dt) {
  const p = state.player;
  if (p.z > 0 || p.vz !== 0) {
    p.z += p.vz * dt;
    p.vz -= T.GRAVITY_Z * dt;
    if (p.z <= 0) {
      p.z = 0;
      p.vz = 0;
    }
  }
  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (!e.alive || e.grabbed) continue;
    if (e.z > 0 || e.vz !== 0) {
      e.z += e.vz * dt;
      e.vz -= T.GRAVITY_Z * dt;
      if (e.z <= 0) {
        e.z = 0;
        e.vz = 0;
      }
    }
  }
}

function updateRunProgression(state, dt, events) {
  if (state.mode === 'sandbox' || state.gameOver) return;

  state.runTimeSec += dt;
  if (state.stationIntroTimer > 0) {
    state.stationIntroTimer = Math.max(0, state.stationIntroTimer - dt);
  }

  if (state.mode === 'tutorial') {
    updateTutorialProgression(state, dt, events);
    return;
  }

  if (state.mode === 'dojo') {
    updateDojoProgression(state, dt, events);
    return;
  }

  if (state.mode === 'mainline' || state.mode === 'boss_rush') {
    const st = getActiveStation(state);
    const totalStations = getRouteStationCount(state);
    const hasPendingEnemies = state.pendingDrops.some((d) => d.category === 'enemy');
    const waveClear =
      state.enemies.length === 0 && !hasPendingEnemies && state.pendingExplosions.length === 0;

    if (waveClear) {
      if (state.waveIndex + 1 < st.waves.length) {
        state.waveIndex += 1;
        queueWaveDrops(state, st.waves[state.waveIndex]);

        const propCount = state.crates.length + state.vendingMachines.length + state.glassGates.length;
        if (propCount <= 2 && st.restockProps) {
          for (let i = 0; i < st.restockProps.length; i++) {
            queuePropDrop(state, st.restockProps[i].kind, null, null, false);
          }
        }
      } else {
        if (state.stationClearTimer <= 0) {
          state.stationClearTimer = T.STATION_CLEAR_BANNER_SEC;
          if (state.runStats) {
            const elapsed = Math.max(0.1, (state.runTimeSec || 0) - (state.runStats.stationStartTime || 0));
            state.runStats.stationDurations.push({ name: st.name, sec: Number(elapsed.toFixed(1)) });
          }
          events.push({ type: 'station_clear', stationIndex: state.stationIndex });
        } else {
          state.stationClearTimer -= dt;
          if (state.stationClearTimer <= 0) {
            state.stationClearTimer = 0;
            if (state.stationIndex + 1 < totalStations) {
              if (state.mode === 'boss_rush') {
                openDraft(state, 'station_next');
              } else if (
                (state.route === 'hakone' && state.stationIndex === 2) ||
                (state.route !== 'hakone' && (state.stationIndex === 1 || state.stationIndex === 3))
              ) {
                startTrainCarStage(state, 'draft');
                events.push({ type: 'train_car_start', eventId: state.trainCarEvent });
              } else {
                openDraft(state, 'station_next');
              }
            } else {
              state.victory = true;
              finalizeRunBill(state);
              state.screen = 'result';
              events.push({ type: 'run_victory' });
            }
          }
        }
      }
    }
  } else if (state.mode === 'blitz') {
    state.blitzTimer = Math.max(0, state.blitzTimer - dt);

    if (!state.blitzMidDraftDone && state.blitzTimer <= T.BLITZ_MID_DRAFT_AT_SEC) {
      state.blitzMidDraftDone = true;
      startTrainCarStage(state, 'blitz_mid');
      events.push({ type: 'train_car_start' });
      return;
    }

    if (!state.blitzBossSpawned && state.blitzTimer <= 24) {
      state.blitzBossSpawned = true;
      const b = spawnEnemy(state, 'boss_drunk_chief', 655, 345);
      if (b) {
        b.hp = 26;
        b.maxHp = 26;
      }
      events.push({ type: 'weather_callout', x: 520, y: 210, text: '🔥 压轴醉酒课长空降!!', color: '#FF2E63' });
    }

    if (state.blitzTimer <= 0) {
      state.victory = true;
      finalizeRunBill(state);
      state.screen = 'result';
      events.push({ type: 'run_victory' });
      return;
    }

    // Keep action intense in 60s Blitz
    state.blitzSpawnTimer -= dt;
    const activeEnemyCount =
      state.enemies.length + state.pendingDrops.filter((d) => d.category === 'enemy').length;
    if (state.blitzSpawnTimer <= 0 && activeEnemyCount < 6) {
      const pool = [
        'phone_walker',
        'door_rusher',
        'backpack_spinner',
        'luggage_blocker',
        'can_tosser',
        'megaphone_caller',
        'linked_drunks',
        'flash_streamer',
        'grumpy_ojisan',
        'shoulder_checker',
      ];
      const batch = activeEnemyCount <= 2 ? 3 : 2;
      const kinds = [];
      for (let i = 0; i < batch; i++) {
        kinds.push(pool[(state.nextId + i * 3 + Math.floor(state.runTimeSec)) % pool.length]);
      }
      queueWaveDrops(state, kinds);
      state.blitzSpawnTimer = 3.2;
    }

    // Dynamic prop refill
    state.blitzPropTimer -= dt;
    const propCount = state.crates.length + state.vendingMachines.length + state.glassGates.length;
    if (state.blitzPropTimer <= 0 && propCount < 4) {
      const pPool = ['crate', 'crate', 'glass', 'vending', 'extinguisher'];
      queuePropDrop(state, pPool[state.nextId % pPool.length], null, null, false);
      state.blitzPropTimer = 6.2;
    }
  }
}

function updateTutorialProgression(state, dt, events) {
  const tut = state.tutorial;
  if (!tut || tut.completed) return;

  // Keep player healthy in zero-fail onboarding tutorial
  if (state.player.hp < state.player.maxHp && state.player.hurtFlashTimer <= 0) {
    state.player.hp = state.player.maxHp;
  }

  // Transition pause between drills after completing objectives
  if (tut.stepBannerTimer > 0) {
    tut.stepBannerTimer = Math.max(0, tut.stepBannerTimer - dt);
    if (tut.stepBannerTimer === 0) {
      tut.step += 1;
      if (tut.step >= 4) {
        tut.completed = true;
        state.screen = 'tutorial_done';
      } else {
        setupTutorialStep(state, tut.step);
      }
    }
    return;
  }

  // Check combat events emitted during this fixed step
  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    if (tut.step === 0) {
      if (ev.type === 'light_swing' && ev.step === 2) tut.lightComboDone = true;
      if (ev.type === 'dash') tut.dashDone = true;
    } else if (tut.step === 1) {
      if (ev.type === 'heavy_swing') tut.heavyDone = true;
      if (ev.type === 'door_ko') tut.doorKoDone = true;
    } else if (tut.step === 2) {
      if (ev.type === 'parry_success') tut.parryDone = true;
      if (ev.type === 'shunpo_strike') tut.shunpoDone = true;
    } else if (tut.step === 3) {
      if (ev.type === 'door_ko') tut.finalDoors += 1;
    }
  }

  // Step 2 convenience: keep door_rusher eager so player practices parry + 绝闪 rapidly!
  if (tut.step === 2) {
    for (let i = 0; i < state.enemies.length; i++) {
      const en = state.enemies[i];
      if (en.kind === 'door_rusher' && en.attackCooldown > 1.05) {
        en.attackCooldown = 1.05;
      }
    }
  }

  const stepDone =
    (tut.step === 0 && tut.lightComboDone && tut.dashDone) ||
    (tut.step === 1 && tut.heavyDone && tut.doorKoDone) ||
    (tut.step === 2 && tut.parryDone && tut.shunpoDone) ||
    (tut.step === 3 && tut.finalDoors >= 2);

  if (stepDone) {
    tut.stepBannerTimer = 1.0;
    events.push({ type: 'tutorial_step_clear', step: tut.step });
    return;
  }

  // Auto-respawn training dummies if arena empties before objectives are checked off!
  if (state.enemies.length === 0 && state.pendingDrops.length === 0) {
    tut.respawnTimer += dt;
    if (tut.respawnTimer >= 0.65) {
      tut.respawnTimer = 0;
      if (tut.step === 0) {
        const a = spawnEnemy(state, 'phone_walker', 540, 340);
        a.hp = 6;
        a.maxHp = 6;
      } else if (tut.step === 1) {
        spawnEnemy(state, 'luggage_blocker', 525, 345);
        spawnEnemy(state, 'phone_walker', 650, 360);
      } else if (tut.step === 2) {
        const r = spawnEnemy(state, 'door_rusher', 630, 355);
        r.hp = 8;
        r.maxHp = 8;
        r.attackCooldown = 0.5;
      } else {
        spawnEnemy(state, 'phone_walker', 530, 330);
        spawnEnemy(state, 'phone_walker', 610, 375);
        if (state.crates.length === 0) spawnCrate(state, 465, 435);
      }
    }
  } else {
    tut.respawnTimer = 0;
  }
}

function updateTimetableAndAnomalies(state, dt, events) {
  const runTimetable =
    state.mode === 'mainline' ||
    state.mode === 'blitz' ||
    state.anomalyId === 'overtime_rush' ||
    state.anomalyId === 'express_wind';

  // 1. Live JR Train Dwell Countdown + Last-5s Hassha Melody + Late Departure Express Pass!
  if (runTimetable && state.stationClearTimer <= 0 && state.trainSwapTimer <= 0 && state.expressState === 'none') {
    state.trainDwellTimer -= dt;
    if (!state.bellWarnTriggered && state.trainDwellTimer <= T.TRAIN_BELL_WARN_SEC) {
      state.bellWarnTriggered = true;
      events.push({ type: 'departure_bell' });
    }
    if (state.trainDwellTimer <= 0) {
      // Train departed under-loaded -> Delay +1m & brief Express pass-through!
      state.delayCount += 1;
      state.trainLoadCount = 0;
      state.trainSwapTimer = 1.15;
      state.trainDwellTimer = state.trainDwellMax;
      state.bellWarnTriggered = false;
      state.expressState = 'warn';
      state.expressTimer = T.EXPRESS_TELEGRAPH_SEC;
      if (hasHardPact(state, 'tight_schedule')) {
        queueWaveDrops(state, ['megaphone_caller'], true);
      }
      events.push({ type: 'train_delay', count: state.delayCount });
      events.push({ type: 'express_warn' });
    }
  }

  // 2. Express Train Pass-Through (特急通過) & Lateral Suction Wind Physics!
  if (state.anomalyId === 'express_wind' && state.expressState === 'none' && state.trainSwapTimer <= 0) {
    state.expressCooldown -= dt;
    if (state.expressCooldown <= 0) {
      state.expressCooldown = T.EXPRESS_ANOMALY_INTERVAL_SEC * (isHardMode(state) ? 0.8 : 1.0);
      state.expressState = 'warn';
      state.expressTimer = T.EXPRESS_TELEGRAPH_SEC;
      events.push({ type: 'express_warn' });
    }
  }

  if (state.expressState === 'warn') {
    state.expressTimer -= dt;
    if (state.expressTimer <= 0) {
      state.expressState = 'passing';
      state.expressTimer = T.EXPRESS_PASS_SEC;
      events.push({ type: 'express_pass' });
    }
  } else if (state.expressState === 'passing') {
    state.expressTimer -= dt;
    // Strong lateral/upward wind suction pulls both player & enemies toward track!
    const p = state.player;
    if (p.action !== 'dash') {
      p.vx += T.EXPRESS_WIND_ACCEL * 0.42 * dt;
      p.vy -= 95 * dt;
    }
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      if (!e.alive || e.grabbed) continue;
      const windScale = e.isBoss ? 0.35 : 0.92;
      e.vx += T.EXPRESS_WIND_ACCEL * windScale * dt;
      e.vy -= 130 * windScale * dt;
    }
    if (state.expressTimer <= 0) {
      state.expressState = 'none';
      state.expressTimer = 0;
    }
  }

  // 3. Rain Slick REAL telegraphed platform lightning strikes (shove enemies into the bolt for 3 dmg + crate blast!)
  if (state.anomalyId === 'rain_slick') {
    state.lightningTimer -= dt;
    if (state.lightningTimer <= 0) {
      state.lightningTimer = 3.8 * (isHardMode(state) ? 0.78 : 1.0);
      // Pick a strike spot biased near an active enemy or mid-platform so players can weaponize it!
      const live = state.enemies.filter((en) => en.alive && !en.grabbed);
      let lx = 260 + ((state.nextId * 97) % 440);
      let ly = 190 + ((state.nextId * 67) % 320);
      if (live.length > 0) {
        const pick = live[state.nextId % live.length];
        lx = clamp(pick.x + (Math.random() - 0.5) * 90, T.WALL_PAD + 80, T.DOOR_ZONE_X - 80);
        ly = clamp(pick.y + (Math.random() - 0.5) * 70, T.TOP_HUD_H + 80, T.WORLD_H - T.WALL_PAD - 80);
      }
      state.lightningStrikes.push({
        id: state.nextId++,
        x: lx,
        y: ly,
        r: 68,
        timer: 0.9,
        duration: 0.9,
      });
    }
  }

  for (let i = state.lightningStrikes.length - 1; i >= 0; i--) {
    const ls = state.lightningStrikes[i];
    ls.timer -= dt;
    if (ls.timer <= 0) {
      state.lightningStrikes.splice(i, 1);
      const p = state.player;
      if (p.iframeTimer <= 0 && distSq(p.x, p.y, ls.x, ls.y) <= (ls.r + p.r * 0.7) * (ls.r + p.r * 0.7)) {
        hurtPlayerFromThreat(state, ls.x, ls.y, -1, 0, events);
      }
      let struckAnyEnemy = false;
      for (let j = 0; j < state.enemies.length; j++) {
        const e = state.enemies[j];
        if (!e.alive || e.grabbed) continue;
        if (distSq(e.x, e.y, ls.x, ls.y) <= (ls.r + e.r) * (ls.r + e.r)) {
          struckAnyEnemy = true;
          const out = normalize(e.x - ls.x, e.y - ls.y, 1, 0);
          if (e.isBoss) {
            applyBossDamage(state, e, 3, 2, out.x, out.y, 520, events);
          } else {
            breakEnemyShield(e, out.x, out.y, events);
            if (!e.dying) e.hp -= 3;
            e.vx = out.x * 580;
            e.vy = out.y * 580;
            e.vz = 180;
            e.launched = true;
            e.stunTimer = Math.max(e.stunTimer, 1.15);
            e.aiState = 'stun';
            e.aiTimer = e.stunTimer;
            e.hitFlashTimer = 0.18;
            addCombo(state, 1);
            if (!e.dying && e.hp <= 0) {
              handleLethalHit(state, e, out.x, out.y, events);
            }
          }
        }
      }
      if (struckAnyEnemy) {
        state.repairBillYen += 200000;
        events.push({ type: 'weather_callout', x: ls.x, y: ls.y, text: '⚡ 天雷劈怪 +¥20万!!', color: '#FFD21E' });
      }
      for (let j = 0; j < state.crates.length; j++) {
        const c = state.crates[j];
        if (!c.alive || c.triggered || c.grabbed) continue;
        if (distSq(c.x, c.y, ls.x, ls.y) <= (ls.r + c.r) * (ls.r + c.r)) {
          triggerCrate(state, c, 1, 0, events, true);
        }
      }
      events.push({ type: 'lightning_strike', x: ls.x, y: ls.y, r: ls.r });
    }
  }

  // 4. Blackout Surge periodic 2.2s Station Power Blackout (parry to instantly restore power + shockwave!)
  if (state.anomalyId === 'blackout_surge') {
    if (state.blackoutTimer > 0) {
      state.blackoutTimer = Math.max(0, state.blackoutTimer - dt);
    } else {
      state.blackoutCooldown -= dt;
      if (state.blackoutCooldown <= 0) {
        state.blackoutTimer = 2.2;
        state.blackoutCooldown = 5.2 * (isHardMode(state) ? 0.82 : 1.0);
        events.push({ type: 'blackout_start' });
      }
    }
  } else {
    state.blackoutTimer = 0;
  }

  // 5. Beer Delivery periodic crate rain!
  if (state.anomalyId === 'beer_delivery') {
    state.beerDeliveryTimer -= dt;
    if (state.beerDeliveryTimer <= 0) {
      state.beerDeliveryTimer = 4.5;
      if (state.crates.length < 6) {
        queuePropDrop(state, 'crate', null, null, false);
      }
    }
  }
}

function updateTrainCarStage(state, dt, events) {
  state.trainCarTimer = Math.max(0, state.trainCarTimer - dt);
  const evId = state.trainCarEvent || 'pinball_brake';

  for (let i = 0; i < state.trainCarPoles.length; i++) {
    if (state.trainCarPoles[i].hitFlash > 0) {
      state.trainCarPoles[i].hitFlash = Math.max(0, state.trainCarPoles[i].hitFlash - dt);
    }
  }

  if (evId === 'tunnel_blackout' && state.trainCarLightTimer > 0) {
    state.trainCarLightTimer = Math.max(0, state.trainCarLightTimer - dt);
  }

  if (state.trainCarBrakeState === 'none') {
    const triggerA = state.trainCarBrakesTriggered === 0 && state.trainCarTimer <= 9.2;
    const triggerB = state.trainCarBrakesTriggered === 1 && state.trainCarTimer <= 5.2;
    const triggerC = evId === 'pinball_brake' && state.trainCarBrakesTriggered === 2 && state.trainCarTimer <= 2.3;
    if (triggerA || triggerB || triggerC) {
      state.trainCarBrakesTriggered += 1;
      state.trainCarBrakeDir = evId === 'pinball_brake' && state.trainCarBrakesTriggered === 2 ? -1 : 1;
      state.trainCarBrakeState = 'warn';
      state.trainCarBrakeTimer = T.TRAIN_CAR_BRAKE_WARN_SEC;
      events.push({ type: 'train_brake_warn', dir: state.trainCarBrakeDir });
    }
  } else if (state.trainCarBrakeState === 'warn') {
    state.trainCarBrakeTimer -= dt;
    if (state.trainCarBrakeTimer <= 0) {
      state.trainCarBrakeState = 'braking';
      state.trainCarBrakeTimer = T.TRAIN_CAR_BRAKE_SEC;
      if (state.crates.length < (evId === 'drunk_party' ? 7 : 3)) {
        queuePropDrop(state, 'crate', 320 + ((state.nextId * 71) % 340), 235 + ((state.nextId * 53) % 210), false);
        events.push({ type: 'luggage_rack_drop' });
      }
      events.push({ type: 'train_brake_active', dir: state.trainCarBrakeDir });
    }
  } else if (state.trainCarBrakeState === 'braking') {
    state.trainCarBrakeTimer -= dt;
    const dir = state.trainCarBrakeDir || 1;
    const p = state.player;
    if (p.action !== 'dash') {
      p.vx += dir * T.TRAIN_CAR_BRAKE_ACCEL * 0.42 * dt;
    }
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      if (!e.alive || e.grabbed) continue;
      e.vx += dir * T.TRAIN_CAR_BRAKE_ACCEL * dt;
      if (Math.abs(e.vx) >= 240) {
        e.launched = true;
      }
    }
    if (evId === 'drunk_party') {
      for (let i = 0; i < state.crates.length; i++) {
        const c = state.crates[i];
        if (!c.alive || c.grabbed || c.triggered) continue;
        c.x = clamp(c.x + dir * 210 * dt, T.TRAIN_CAR_MIN_X + c.r, T.TRAIN_CAR_MAX_X - c.r);
      }
    }
    if (state.trainCarBrakeTimer <= 0) {
      state.trainCarBrakeState = 'none';
      state.trainCarBrakeTimer = 0;
    }
  }

  if (evId === 'monkey_heist' && !state.trainCarDodgerCaught) {
    if (state.trainCarKills >= 10) {
      state.trainCarDodgerCaught = true;
      state.repairBillYen += 250000;
      addUltCharge(state, 100);
      events.push({ type: 'golden_dodger_caught', x: 500, y: 320 });
      events.push({ type: 'weather_callout', x: 480, y: 260, text: '🐒 猴群溃逃!! 10 击退达标 · 白嫖免费批条!!', color: '#FFD21E' });
    }
  }

  const activeCount =
    state.enemies.length + state.pendingDrops.filter((d) => d.category === 'enemy').length;
  if (evId === 'monkey_heist') {
    // Keep pouring monkeys + occasional escorts into the carriage throughout the entire 12s!
    if (activeCount < 4 && state.trainCarTimer > 1.8) {
      const hasAlpha =
        state.enemies.some((en) => en.alive && en.monkeyAlpha) ||
        state.pendingDrops.some((d) => d.category === 'enemy' && d.alpha);
      const waveBatch =
        state.trainCarKills % 4 >= 2
          ? ['onsen_monkey', 'onsen_monkey', 'yukata_curler']
          : ['onsen_monkey', 'onsen_monkey', 'selfie_tourist'];
      const beforeLen = state.pendingDrops.length;
      queueWaveDrops(state, waveBatch, true);
      if (!hasAlpha && state.pendingDrops.length > beforeLen) {
        state.pendingDrops[beforeLen].alpha = true;
      }
      if (state.crates.length < 2) {
        queuePropDrop(state, 'crate', 380 + ((state.nextId * 67) % 280), 255 + ((state.nextId * 43) % 170), false);
      }
    }
  } else if (activeCount < 2 && state.trainCarTimer > 3.2) {
    const refill =
      evId === 'drunk_party'
        ? ['linked_drunks', 'phone_walker', 'door_rusher']
        : evId === 'hakone_slope'
        ? ['yukata_curler', 'selfie_tourist', 'onsen_monkey']
        : evId === 'tunnel_blackout'
        ? ['flash_streamer', 'shoulder_checker']
        : ['phone_walker', 'door_rusher', 'shoulder_checker'];
    queueWaveDrops(state, refill, true);
    if (state.crates.length < 2) {
      queuePropDrop(state, 'crate', 440, 342, false);
    }
  }

  if (state.trainCarTimer <= 0) {
    let healed = false;
    if (state.trainCarKills >= 5) {
      if (hasHardPact(state, 'no_heal')) {
        addUltCharge(state, 25);
      } else {
        healed = healPlayer(state, 1, events);
      }
    }
    events.push({
      type: 'train_car_arrive',
      kills: state.trainCarKills,
      healed,
      dodgerCaught: state.trainCarDodgerCaught,
    });
    const ret = state.trainCarReturnMode;
    const bonusDraft = state.trainCarDodgerCaught && ret === 'draft';
    const bonusBlitz = state.trainCarDodgerCaught && ret === 'blitz_mid';
    state.stageType = 'platform';
    state.trainCarBrakeState = 'none';
    state.trainCarPoles = [];
    if (ret === 'sandbox') {
      startRun(state, 'sandbox');
    } else if (bonusBlitz) {
      openDraft(state, 'bonus_blitz_mid');
    } else if (ret === 'blitz_mid') {
      openDraft(state, 'blitz_mid');
    } else if (bonusDraft) {
      openDraft(state, 'bonus_draft');
    } else {
      openDraft(state, 'station_next');
    }
  }
}

export function stepSim(state, input, dt) {
  const events = [];
  if (state.screen !== 'playing' || state.gameOver) return events;

  state.time += dt;

  if (state.billTalismanCooldown > 0) {
    state.billTalismanCooldown = Math.max(0, state.billTalismanCooldown - dt);
  }
  if ((state.player.justDodgeSlowTimer || 0) > 0) {
    state.player.justDodgeSlowTimer = Math.max(0, state.player.justDodgeSlowTimer - dt);
  }
  if ((state.player.clashTrailTimer || 0) > 0) {
    state.player.clashTrailTimer = Math.max(0, state.player.clashTrailTimer - dt);
  }
  if (
    hasPerk(state, 'clash_dynamo') &&
    state.colorRushTimer > 0 &&
    (state.player.clashTrailTimer || 0) <= 0 &&
    Math.hypot(state.player.vx, state.player.vy) >= 135
  ) {
    state.player.clashTrailTimer = 0.24;
    emitShockwave(state, state.player.x, state.player.y, 102, 1, 290, 0.45, -1, events, 0);
    events.push({ type: 'clash_dynamo_arc', x: state.player.x, y: state.player.y });
  }

  if (state.trainSwapTimer > 0) {
    state.trainSwapTimer = Math.max(0, state.trainSwapTimer - dt);
  }
  if (state.colorRushTimer > 0) {
    state.colorRushTimer = Math.max(0, state.colorRushTimer - dt);
  }
  if (state.ultGainLockTimer > 0) {
    state.ultGainLockTimer = Math.max(0, state.ultGainLockTimer - dt);
  }

  if (state.stageType === 'train_car') {
    updateTrainCarStage(state, dt, events);
    if (state.screen !== 'playing') return events;
  } else {
    updateTimetableAndAnomalies(state, dt, events);
  }

  for (const [key, rem] of state.pairCooldowns.entries()) {
    const next = rem - dt;
    if (next <= 0) state.pairCooldowns.delete(key);
    else state.pairCooldowns.set(key, next);
  }

  if (state.comboDecayTimer > 0) {
    state.comboDecayTimer = Math.max(0, state.comboDecayTimer - dt);
    if (state.comboDecayTimer === 0) state.comboCount = 0;
  }

  for (let i = 0; i < state.floorZones.length; i++) {
    const z = state.floorZones[i];
    if ((z.chainCd || 0) > 0) z.chainCd = Math.max(0, z.chainCd - dt);
  }

  for (let i = 0; i < state.vendingMachines.length; i++) {
    const vm = state.vendingMachines[i];
    if (vm.hitFlashTimer > 0) vm.hitFlashTimer = Math.max(0, vm.hitFlashTimer - dt);
    if (vm.shakeTimer > 0) vm.shakeTimer = Math.max(0, vm.shakeTimer - dt);
  }

  const worldDt = (state.player.justDodgeSlowTimer || 0) > 0 ? dt * 0.34 : dt;
  updatePlayer(state, input, dt, events);
  updateTerrainFeatures(state, worldDt, events);
  updateHakoneTerrain(state, worldDt, events, getHakoneHelpers());
  updateBlackEggs(state, worldDt, events, getHakoneHelpers());
  if (state.hakoneGate && state.hakoneGate.hitFlashTimer > 0) {
    state.hakoneGate.hitFlashTimer = Math.max(0, state.hakoneGate.hitFlashTimer - dt);
  }
  updateUltSweep(state, dt, events);
  updateEnemiesAI(state, worldDt, events);
  stepPhysicsSubsteps(state, dt, events);
  updatePendingExplosions(state, worldDt, events);
  updatePendingBlasts(state, worldDt, events);
  updatePendingDrops(state, worldDt, events);
  updateExtinguishers(state, dt, events);
  updateProjectiles(state, worldDt, events);
  updateHazardLanes(state, worldDt, events);
  updateZAxis(state, dt);

  const held = getGrabbedEnemy(state);
  const heldCrate = getGrabbedCrate(state);
  const holdArena = getArenaRect(state);
  if (held) {
    const p = state.player;
    held.x = clamp(p.x + p.aimX * T.GRAB_HOLD_DIST, holdArena.minX + held.r, holdArena.maxX - held.r - 4);
    held.y = clamp(p.y + p.aimY * T.GRAB_HOLD_DIST, holdArena.minY + held.r, holdArena.maxY - held.r);
    held.z = T.GRAB_HOLD_Z;
    held.facingX = p.aimX;
    held.facingY = p.aimY;
  } else if (heldCrate) {
    const p = state.player;
    heldCrate.x = clamp(p.x + p.aimX * T.GRAB_HOLD_DIST, holdArena.minX + heldCrate.r, holdArena.maxX - heldCrate.r - 4);
    heldCrate.y = clamp(p.y + p.aimY * T.GRAB_HOLD_DIST, holdArena.minY + heldCrate.r, holdArena.maxY - heldCrate.r);
    heldCrate.z = T.GRAB_HOLD_Z;
  }

  if (state.player.grabbedEnemyId === null && state.player.grabbedCrateId === null && !hasCloseGrabInterruptThreat(state)) {
    const cand = findGrabbableTarget(state);
    state.grabPreviewId = cand ? cand.entity.id : null;
    state.grabPreviewKind = cand ? cand.kind : null;
  } else {
    state.grabPreviewId = null;
    state.grabPreviewKind = null;
  }

  // Tick charredTimer on human-shielded enemies & collect Hot-Drink coffee pickups!
  for (let i = 0; i < state.enemies.length; i++) {
    const en = state.enemies[i];
    if (en.charredTimer > 0) en.charredTimer = Math.max(0, en.charredTimer - dt);
  }
  if (state.pickups && state.pickups.length > 0) {
    const pl = state.player;
    for (let i = state.pickups.length - 1; i >= 0; i--) {
      const pk = state.pickups[i];
      pk.life -= dt;
      pk.bobPhase = (pk.bobPhase || 0) + dt * 6;
      if (pk.life <= 0) {
        state.pickups.splice(i, 1);
        continue;
      }
      if (distSq(pl.x, pl.y, pk.x, pk.y) <= (pl.r + pk.r + 14) * (pl.r + pk.r + 14)) {
        state.pickups.splice(i, 1);
        if (pk.kind === 'hot_coffee') {
          if (!hasHardPact(state, 'no_heal') && pl.hp < pl.maxHp) {
            pl.hp = Math.min(pl.maxHp, pl.hp + 1);
            events.push({ type: 'coffee_heal', x: pl.x, y: pl.y });
          } else {
            pl.shieldCharges = Math.min(2, (pl.shieldCharges || 0) + 1);
            events.push({ type: 'coffee_shield', x: pl.x, y: pl.y });
          }
        }
      }
    }
  }

  if (state.enemies.some((e) => !e.alive)) {
    state.enemies = state.enemies.filter((e) => e.alive);
  }
  if (state.crates.some((c) => !c.alive)) {
    state.crates = state.crates.filter((c) => c.alive);
  }
  if (state.vendingMachines.some((v) => !v.alive)) {
    state.vendingMachines = state.vendingMachines.filter((v) => v.alive);
  }
  if (state.glassGates.some((g) => !g.alive)) {
    state.glassGates = state.glassGates.filter((g) => g.alive);
  }
  if (state.extinguishers.some((ex) => !ex.alive)) {
    state.extinguishers = state.extinguishers.filter((ex) => ex.alive);
  }

  // Phase 2 Boss left-side shrinking hazard strip ("ドアが閉まります!!")
  if (state.bossPhase2BannerTimer > 0) {
    state.bossPhase2BannerTimer = Math.max(0, state.bossPhase2BannerTimer - dt);
  }
  if (state.bossHazardLeftX < state.bossHazardTargetX) {
    state.bossHazardLeftX = Math.min(state.bossHazardTargetX, state.bossHazardLeftX + 110 * dt);
  } else if (state.bossHazardLeftX > state.bossHazardTargetX) {
    state.bossHazardLeftX = Math.max(state.bossHazardTargetX, state.bossHazardLeftX - 180 * dt);
  }
  if (state.bossHazardLeftX > T.WALL_PAD + 4) {
    const p = state.player;
    if (p.x - p.r < state.bossHazardLeftX) {
      p.x = state.bossHazardLeftX + p.r;
      p.vx = Math.max(p.vx, 220);
      hurtPlayerFromThreat(state, state.bossHazardLeftX - 20, p.y, 1, 0, events);
    }
  }

  if (state.stageType !== 'train_car') {
    updateRunProgression(state, dt, events);
  }

  // Update Parry Success telemetry & Dojo/Settings Precision Timing Bar!
  if (state.timingFeedback) {
    state.timingFeedback.timer = Math.max(0, state.timingFeedback.timer - dt);
    if (state.timingFeedback.timer <= 0) state.timingFeedback = null;
  }
  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    if (ev.type === 'parry_success' || ev.type === 'barehand_catch') {
      if (state.runStats) state.runStats.parrySuccess += 1;
      if (state.dojo) {
        state.dojo.parryStreak = (state.dojo.parryStreak || 0) + 1;
        state.dojo.bestParryStreak = Math.max(state.dojo.bestParryStreak || 0, state.dojo.parryStreak);
      }
      if (state.mode === 'dojo' || (state.settings && state.settings.showTimingBar)) {
        state.timingFeedback = {
          status: 'perfect',
          deltaMs: 0,
          label: '✅ 完美弹反!! 0ms 黄金拍点 (快按左键绝闪!)',
          timer: 1.55,
          maxTimer: 1.55,
        };
      }
    } else if (ev.type === 'shunpo_strike') {
      if (state.mode === 'dojo' || (state.settings && state.settings.showTimingBar)) {
        state.timingFeedback = {
          status: 'shunpo',
          deltaMs: 0,
          label: '⚡ 绝闪 · 瞬步押込 完美命中!!',
          timer: 1.55,
          maxTimer: 1.55,
        };
      }
    } else if (ev.type === 'player_hurt' && state.dojo) {
      state.dojo.parryStreak = 0;
    }
  }

  return events;
}

function updateDojoProgression(state, dt, events) {
  state.trainDwellTimer = 999;
  const p = state.player;
  if (p.hp < p.maxHp) {
    p.hp = p.maxHp;
  }
  if (!state.dojo) return;
  const aliveEnemies = state.enemies.filter((e) => e.alive).length;
  if (aliveEnemies === 0) {
    state.dojo.respawnTimer += dt;
    if (state.dojo.respawnTimer >= 0.72) {
      setupDojoPreset(state, state.dojo.presetIndex);
      events.push({ type: 'weather_callout', x: 560, y: 240, text: '🥋 陪练木桩已自动重置!', color: '#00D1FF' });
    }
  } else {
    state.dojo.respawnTimer = 0;
  }
}
