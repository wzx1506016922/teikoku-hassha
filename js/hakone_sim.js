import { T } from './tuning.js';
import { clamp, distSq, normalize } from './defs.js';

export function spawnBlackEgg(state, x, y, vx, vy, blue = false) {
  if (!state.blackEggs) state.blackEggs = [];
  state.blackEggs.push({
    id: state.nextId++,
    x,
    y,
    z: 26,
    vz: blue ? 140 : 230,
    vx,
    vy,
    r: 14,
    blue: Boolean(blue),
    landed: false,
    fuseTimer: blue ? 1.8 : 1.5,
    maxFuse: 1.5,
  });
}

export function slapOrParryBlackEggs(state, cx, cy, radius, dirX, dirY, events, h) {
  if (!state.blackEggs || state.blackEggs.length === 0) return false;
  let flippedAny = false;
  for (let i = 0; i < state.blackEggs.length; i++) {
    const egg = state.blackEggs[i];
    if (egg.blue) continue;
    if (distSq(cx, cy, egg.x, egg.y) <= (radius + egg.r + 14) * (radius + egg.r + 14)) {
      egg.blue = true;
      egg.landed = false;
      egg.z = Math.max(egg.z, 18);
      egg.vz = 155;
      egg.fuseTimer = 1.6;
      // Auto-home slightly toward nearest alive enemy for ultra-satisfying counter-grenade!
      let tx = dirX;
      let ty = dirY;
      let bestD2 = Infinity;
      for (let j = 0; j < state.enemies.length; j++) {
        const en = state.enemies[j];
        if (!en.alive || en.grabbed) continue;
        const d2 = distSq(egg.x, egg.y, en.x, en.y);
        if (d2 < bestD2) {
          bestD2 = d2;
          const n = normalize(en.x - egg.x, en.y - egg.y, dirX, dirY);
          tx = n.x;
          ty = n.y;
        }
      }
      egg.vx = tx * 720;
      egg.vy = ty * 720;
      flippedAny = true;
      events.push({ type: 'weather_callout', x: egg.x, y: egg.y, text: '🔵 黑蛋反拍!!', color: '#00D1FF' });
    }
  }
  return flippedAny;
}

function detonateBlackEgg(state, egg, events, h) {
  const blastR = egg.blue ? 84 : 74;
  const p = state.player;
  if (!egg.blue && p.iframeTimer <= 0 && distSq(p.x, p.y, egg.x, egg.y) <= (blastR + p.r * 0.6) * (blastR + p.r * 0.6)) {
    h.hurtPlayerFromThreat(state, egg.x, egg.y, -1, 0, events);
  }
  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (!e.alive || e.grabbed) continue;
    if (distSq(e.x, e.y, egg.x, egg.y) <= (blastR + e.r) * (blastR + e.r)) {
      const out = normalize(e.x - egg.x, e.y - egg.y, state.doorSide || -1, 0);
      if (e.isBoss) {
        h.applyBossDamage(state, e, egg.blue ? 4 : 2, egg.blue ? 3 : 1, out.x, out.y, 460, events);
      } else {
        h.breakEnemyShield(e, out.x, out.y, events);
        if (!e.dying) e.hp -= egg.blue ? 3 : 1;
        e.vx = out.x * (egg.blue ? 640 : 420);
        e.vy = out.y * (egg.blue ? 640 : 420);
        e.vz = 170;
        e.launched = true;
        e.brawlMergeEligible = egg.blue;
        e.stunTimer = Math.max(e.stunTimer, egg.blue ? 1.25 : 0.75);
        e.aiState = 'stun';
        e.aiTimer = e.stunTimer;
        e.hitFlashTimer = 0.16;
        if (egg.blue) h.addCombo(state, 1);
        if (!e.dying && e.hp <= 0) {
          h.handleLethalHit(state, e, out.x, out.y, events);
        }
      }
    }
  }
  if (egg.blue) {
    state.repairBillYen += 120000;
  }
  events.push({
    type: 'crate_explode',
    x: egg.x,
    y: egg.y,
    radius: blastR,
    dirX: 0,
    dirY: -1,
    billYen: egg.blue ? 120000 : 0,
  });
}

export function updateBlackEggs(state, dt, events, h) {
  if (!state.blackEggs || state.blackEggs.length === 0) return;
  const arena = h.getArenaRect(state);
  for (let i = state.blackEggs.length - 1; i >= 0; i--) {
    const egg = state.blackEggs[i];
    if (!egg.landed) {
      egg.x += egg.vx * dt;
      egg.y += egg.vy * dt;
      egg.z += egg.vz * dt;
      egg.vz -= 760 * dt;
      egg.x = clamp(egg.x, arena.minX + 12, arena.maxX - 12);
      egg.y = clamp(egg.y, arena.minY + 12, arena.maxY - 12);

      // Blue flipped eggs detonate immediately upon smacking any enemy!
      if (egg.blue) {
        let hitEnemy = false;
        for (let j = 0; j < state.enemies.length; j++) {
          const e = state.enemies[j];
          if (!e.alive || e.grabbed) continue;
          if (distSq(egg.x, egg.y, e.x, e.y) <= (egg.r + e.r + 8) * (egg.r + e.r + 8)) {
            hitEnemy = true;
            break;
          }
        }
        if (hitEnemy) {
          state.blackEggs.splice(i, 1);
          detonateBlackEgg(state, egg, events, h);
          continue;
        }
      }

      if (egg.z <= 0) {
        egg.z = 0;
        egg.vz = 0;
        egg.vx *= 0.25;
        egg.vy *= 0.25;
        egg.landed = true;
        if (egg.blue) {
          state.blackEggs.splice(i, 1);
          detonateBlackEgg(state, egg, events, h);
          continue;
        }
      }
    } else {
      egg.vx *= Math.max(0, 1 - 7 * dt);
      egg.vy *= Math.max(0, 1 - 7 * dt);
      egg.x = clamp(egg.x + egg.vx * dt, arena.minX + 12, arena.maxX - 12);
      egg.y = clamp(egg.y + egg.vy * dt, arena.minY + 12, arena.maxY - 12);
      egg.fuseTimer -= dt;
      if (egg.fuseTimer <= 0) {
        state.blackEggs.splice(i, 1);
        detonateBlackEgg(state, egg, events, h);
      }
    }
  }
}

export function isInHakoneFootbath(state, x, y) {
  return Boolean(
    state.hakoneTerrain &&
      state.hakoneTerrain.hasFootbath &&
      x >= 295 &&
      x <= 665 &&
      y >= 225 &&
      y <= 470
  );
}

export function updateHakoneTerrain(state, dt, events, h) {
  const ht = state.hakoneTerrain;
  if (!ht) return;
  const arena = h.getArenaRect(state);
  const p = state.player;

  if (ht.fogClearedTimer > 0) {
    ht.fogClearedTimer = Math.max(0, ht.fogClearedTimer - dt);
  }

  // 1. ST-03W Switchback Gravity Tilt (alternating every 10s: Blue Left -1 <-> Red Right +1!)
  if (ht.hasSwitchback) {
    ht.switchbackTimer -= dt;
    if (ht.switchbackTimer <= 0) {
      ht.switchbackDir = ht.switchbackDir === -1 ? 1 : -1;
      ht.switchbackTimer = 10.0;
      events.push({
        type: 'weather_callout',
        x: T.WORLD_W * 0.5,
        y: 165,
        text: ht.switchbackDir === -1 ? '🔵 顺坡向左!! 爆灌左门!!' : '🔴 逆坡向右!! 弹反借力反杀!!',
        color: ht.switchbackDir === -1 ? '#00D1FF' : '#FF2E63',
      });
    }
    const pushAccel = ht.switchbackDir * 155;
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      if (!e.alive || e.grabbed) continue;
      e.vx += pushAccel * (e.isBoss ? 0.45 : 1.0) * dt;
    }
    if (p.action !== 'dash') {
      p.vx += ht.switchbackDir * 75 * dt;
    }
  }

  // 2. ST-04W & Okami Phase 2 Geothermal Steam Geysers (White -> Yellow -> Red Friendly-Fire Eruption!)
  if (ht.geysers && ht.geysers.length > 0) {
    for (let i = ht.geysers.length - 1; i >= 0; i--) {
      const g = ht.geysers[i];
      g.timer -= dt;
      if (g.phase === 'idle' && g.timer <= 0) {
        g.phase = 'yellow';
        g.timer = 1.05;
      } else if (g.phase === 'yellow' && g.timer <= 0) {
        g.phase = 'red';
        g.timer = 0.55;
      } else if (g.phase === 'red' && g.timer <= 0) {
        g.phase = 'erupt';
        g.timer = 0.48;
        // Friendly-fire eruption!
        if (p.iframeTimer <= 0 && distSq(p.x, p.y, g.x, g.y) <= (g.r + p.r * 0.65) * (g.r + p.r * 0.65)) {
          h.hurtPlayerFromThreat(state, g.x, g.y, -1, 0, events);
        }
        let hitAny = false;
        for (let j = 0; j < state.enemies.length; j++) {
          const e = state.enemies[j];
          if (!e.alive || e.grabbed) continue;
          if (distSq(e.x, e.y, g.x, g.y) <= (g.r + e.r) * (g.r + e.r)) {
            hitAny = true;
            const out = normalize(e.x - g.x, e.y - g.y, -1, 0);
            if (e.isBoss) {
              h.applyBossDamage(state, e, 3, 2, out.x, out.y, 460, events);
            } else {
              h.breakEnemyShield(e, out.x, out.y, events);
              if (!e.dying) e.hp -= 3;
              e.vx = (state.doorSide || -1) * 520 + out.x * 180;
              e.vy = out.y * 280;
              e.vz = 260;
              e.launched = true;
              e.stunTimer = Math.max(e.stunTimer, 1.3);
              e.aiState = 'stun';
              e.aiTimer = e.stunTimer;
              e.hitFlashTimer = 0.18;
              h.addCombo(state, 1);
              if (!e.dying && e.hp <= 0) h.handleLethalHit(state, e, out.x, out.y, events);
            }
          }
        }
        if (hitAny) {
          state.repairBillYen += 120000;
          events.push({ type: 'weather_callout', x: g.x, y: g.y, text: '♨ 间歇泉破甲 +¥12万!!', color: '#FFD21E' });
        }
        events.push({ type: 'mini_fizz', x: g.x, y: g.y, radius: g.r + 18 });
      } else if (g.phase === 'erupt' && g.timer <= 0) {
        if (g.oneShot) {
          ht.geysers.splice(i, 1);
        } else {
          g.phase = 'idle';
          g.timer = 2.6 + (g.id % 3) * 0.65;
        }
      }
    }
  }

  // 3. ST-05W Boiling Right Rim (compresses right edge periodically with scalding steam!)
  if (ht.hasBoilingRim) {
    if (ht.boilingSteamActive > 0) {
      ht.boilingSteamActive = Math.max(0, ht.boilingSteamActive - dt);
      if (p.iframeTimer <= 0 && p.x > arena.maxX - 74) {
        h.hurtPlayerFromThreat(state, arena.maxX, p.y, -1, 0, events);
      }
    } else {
      ht.boilingRimTimer -= dt;
      if (ht.boilingRimTimer <= 0) {
        ht.boilingSteamActive = 1.65;
        ht.boilingRimTimer = 4.6;
      }
    }
  }

  // 4. Exclusive Hakone Anomaly: Sulfur Vent Alert & Maple Festival barrel drops
  if (state.anomalyId === 'sulfur_alert') {
    state.lightningTimer -= dt;
    if (state.lightningTimer <= 0) {
      state.lightningTimer = h.isHardMode(state) ? 3.2 : 4.0;
      const gx = clamp(240 + ((state.nextId * 83) % 520), arena.minX + 70, arena.maxX - 70);
      const gy = clamp(185 + ((state.nextId * 61) % 320), arena.minY + 60, arena.maxY - 60);
      ht.geysers.push({ id: state.nextId++, x: gx, y: gy, r: 54, phase: 'yellow', timer: 0.9, oneShot: true });
    }
  } else if (state.anomalyId === 'maple_festival') {
    state.beerDeliveryTimer -= dt;
    if (state.beerDeliveryTimer <= 0 && state.crates.length < 4) {
      state.beerDeliveryTimer = 5.2;
      h.queuePropDrop(state, 'crate', null, null, false);
    }
  }

  // 5. Okami Phase 2 Signature Move: Onsen Tsunami Wave (sweeping right-to-left with tubs & rubber ducks!)
  if (ht.onsenWave) {
    const w = ht.onsenWave;
    w.x -= w.speed * dt;
    // Push all non-boss enemies leftward toward the LEFT train doors!
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      if (!e.alive || e.isBoss || e.grabbed) continue;
      if (Math.abs(e.x - w.x) <= w.halfW + e.r) {
        e.vx = Math.min(e.vx, -560);
        e.launched = true;
      }
    }
    // Player interaction: Parry wave crest = 「破浪弹反!!」 flash-counter straight to Okami!
    if (!w.hitPlayer && Math.abs(p.x - w.x) <= w.halfW + p.r) {
      const isParrying =
        (p.action === 'parry' && p.phase === 'active') ||
        (p.action === 'dash' && h.hasPerk(state, 'fusion_phantom_ram') && p.phaseTimer <= T.DASH_DURATION_SEC * 0.58);
      if (isParrying) {
        w.hitPlayer = true;
        p.iframeTimer = Math.max(p.iframeTimer, 0.72);
        h.addUltCharge(state, 26);
        h.addCombo(state, 4);
        state.parryCount += 1;
        const okami = state.enemies.find((en) => en.alive && en.isOkamiBoss);
        if (okami) {
          p.shunpoActive = true;
          p.shunpoTargetId = okami.id;
          p.shunpoElapsed = 0.22; // Instant golden Shunpo ready!
          p.shunpoChainCount = 0;
        }
        events.push({ type: 'weather_callout', x: p.x, y: p.y - 22, text: '🌊 破浪弹反!! 绝闪就绪!!', color: '#00D1FF' });
        events.push({ type: 'parry_success', x: p.x, y: p.y, dirX: 1, dirY: 0, targetX: p.x + 80, targetY: p.y });
      } else if (p.iframeTimer <= 0) {
        w.hitPlayer = true;
        h.hurtPlayerFromThreat(state, w.x + 20, p.y, -1, 0, events);
      }
    }
    if (w.x < arena.minX - 60) {
      ht.onsenWave = null;
    }
  }
}

export function updateHakoneEnemyAI(state, e, dt, events, h) {
  const p = state.player;
  const arena = h.getArenaRect(state);
  const hard = h.isHardMode(state);
  const isFogFast = state.anomalyId === 'hakone_fog' && (state.hakoneTerrain?.fogClearedTimer || 0) <= 0 && e.x > 460;
  const speedMult =
    (e.ralliedTimer > 0 ? 1.36 : 1.0) *
    (e.steamSlowTimer > 0 ? 0.52 : 1.0) *
    (isFogFast ? 1.2 : 1.0) *
    (hard ? 1.12 : 1.0);

  if (e.ralliedTimer > 0) e.ralliedTimer = Math.max(0, e.ralliedTimer - dt);
  if (e.steamSlowTimer > 0) e.steamSlowTimer = Math.max(0, e.steamSlowTimer - dt);

  // BLUE CURLER PROJECTILE STATE (Yukata Curler flipped by Parry or Full Heavy!)
  if (e.kind === 'yukata_curler' && e.curlerBlue) {
    e.launched = true;
    e.brawlMergeEligible = true;
    e.spinAngle = (e.spinAngle || 0) + dt * 16;
    const spd = Math.hypot(e.vx, e.vy);
    if (spd < 240) {
      e.curlerBlue = false;
    } else {
      // Wall bounces up to 3 times!
      let bounced = false;
      if (e.y - e.r <= arena.minY + 4 && e.vy < 0) {
        e.vy = Math.abs(e.vy) * 1.04;
        bounced = true;
      } else if (e.y + e.r >= arena.maxY - 4 && e.vy > 0) {
        e.vy = -Math.abs(e.vy) * 1.04;
        bounced = true;
      } else if (state.doorSide === -1 && e.x + e.r >= arena.maxX - 4 && e.vx > 0) {
        e.vx = -Math.abs(e.vx) * 1.04;
        bounced = true;
      }
      if (bounced) {
        e.curlerBounces = Math.max(0, (e.curlerBounces || 0) - 1);
        if (e.curlerBounces <= 0) e.curlerBlue = false;
      }
      // Smash through shields and bowl enemies!
      for (let j = 0; j < state.enemies.length; j++) {
        const other = state.enemies[j];
        if (!other.alive || other.id === e.id || other.grabbed) continue;
        if (distSq(e.x, e.y, other.x, other.y) <= (e.r + other.r + 12) * (e.r + other.r + 12)) {
          const out = normalize(other.x - e.x, other.y - e.y, e.vx, e.vy);
          if (other.isBoss) {
            h.applyBossDamage(state, other, 3, 2, out.x, out.y, 540, events);
            e.curlerBlue = false;
            e.vx *= -0.45;
            e.vy *= -0.45;
            events.push({ type: 'weather_callout', x: other.x, y: other.y, text: '🎳 冰壶全中 STRIKE!!', color: '#00D1FF' });
            break;
          }
          h.breakEnemyShield(other, out.x, out.y, events);
          if (!other.dying) other.hp -= 2;
          other.vx = out.x * 760;
          other.vy = out.y * 760;
          other.vz = 150;
          other.launched = true;
          other.brawlMergeEligible = true;
          other.stunTimer = Math.max(other.stunTimer, 1.1);
          other.aiState = 'stun';
          other.aiTimer = other.stunTimer;
          other.hitFlashTimer = 0.15;
          h.addCombo(state, 2);
          events.push({ type: 'weather_callout', x: other.x, y: other.y, text: '🎳 STRIKE!!', color: '#00D1FF' });
          if (!other.dying && other.hp <= 0) h.handleLethalHit(state, other, out.x, out.y, events);
        }
      }
      return true;
    }
  }

  // Standard stun/launched/dying handling is performed by sim.js before calling updateHakoneEnemyAI,
  // so here e is alive, not grabbed, not dying, not stunned.
  const toP = normalize(p.x - e.x, p.y - e.y, -1, 0);
  const dist = toP.len;
  e.facingX = toP.x >= 0 ? 1 : -1;

  if (e.kind === 'ekiden_pacer') {
    // Runs toward Boss Ekiden Captain!
    const cap = state.enemies.find((en) => en.alive && en.isEkidenBoss);
    if (cap) {
      const toCap = normalize(cap.x - e.x, cap.y - e.y, 1, 0);
      e.vx += (toCap.x * 135 - e.vx) * Math.min(1, dt * 8);
      e.vy += (toCap.y * 135 - e.vy) * Math.min(1, dt * 8);
      e.facingX = toCap.x >= 0 ? 1 : -1;
    } else {
      e.vx += (toP.x * 110 - e.vx) * Math.min(1, dt * 6);
      e.vy += (toP.y * 110 - e.vy) * Math.min(1, dt * 6);
    }
    return true;
  }

  if (e.aiState === 'chase') {
    if (e.attackCooldown > 0) e.attackCooldown -= dt;
    if (e.kind === 'onsen_monkey') {
      // Agile mid-range kiter!
      const desired = dist < 170 ? -1 : dist > 290 ? 1 : 0;
      const strafe = Math.sin(state.time * 3.5 + e.id) * 0.7;
      const mv = normalize(toP.x * desired - toP.y * strafe, toP.y * desired + toP.x * strafe, -1, 0);
      e.vx += (mv.x * 145 * speedMult - e.vx) * Math.min(1, dt * 8);
      e.vy += (mv.y * 145 * speedMult - e.vy) * Math.min(1, dt * 8);
      if (e.attackCooldown <= 0 && dist <= 380) {
        e.aiState = 'windup';
        e.aiTimer = 0.52;
        e.attackDirX = toP.x;
        e.attackDirY = toP.y;
        e.attackHitPlayer = false;
      }
    } else if (e.kind === 'tour_guide') {
      // Check if any non-boss allies are nearby to rally; if alone, close in aggressively to joust!
      let nearbyAllies = 0;
      for (let j = 0; j < state.enemies.length; j++) {
        const ally = state.enemies[j];
        if (!ally.alive || ally.id === e.id || ally.isBoss || ally.grabbed || ally.dying) continue;
        if (distSq(e.x, e.y, ally.x, ally.y) <= 320 * 320) nearbyAllies += 1;
      }
      if (nearbyAllies > 0) {
        // Active strafe while keeping support spacing (never stands frozen!)
        const desired = dist < 175 ? -0.65 : dist > 270 ? 0.85 : 0;
        const strafe = Math.sin(state.time * 3.0 + e.id) * 0.72;
        const mv = normalize(toP.x * desired - toP.y * strafe, toP.y * desired + toP.x * strafe, -1, 0);
        e.vx += (mv.x * 112 * speedMult - e.vx) * Math.min(1, dt * 6);
        e.vy += (mv.y * 112 * speedMult - e.vy) * Math.min(1, dt * 6);
      } else {
        // Solo mode: march straight in to land a parryable Flagpole Jousting Thrust!
        e.vx += (toP.x * 124 * speedMult - e.vx) * Math.min(1, dt * 6);
        e.vy += (toP.y * 124 * speedMult - e.vy) * Math.min(1, dt * 6);
      }
      if (e.attackCooldown <= 0) {
        const canRally = nearbyAllies > 0 && dist > 135;
        if (canRally || dist <= 220) {
          e.tourAttackKind = canRally ? 'rally' : 'flag_poke';
          e.aiState = 'windup';
          e.aiTimer = (canRally ? 0.5 : 0.44) * (hard ? 0.86 : 1.0);
          e.attackDirX = toP.x;
          e.attackDirY = toP.y;
          e.attackHitPlayer = false;
          e.vx *= 0.25;
          e.vy *= 0.25;
        }
      }
    } else {
      const baseSpd = e.kind === 'tripod_railfan' ? 78 : e.kind === 'yukata_curler' ? 112 : 114;
      e.vx += (toP.x * baseSpd * speedMult - e.vx) * Math.min(1, dt * 6);
      e.vy += (toP.y * baseSpd * speedMult - e.vy) * Math.min(1, dt * 6);
      const triggerR = e.kind === 'yukata_curler' ? 275 : e.kind === 'tripod_railfan' ? 175 : 122;
      if (e.attackCooldown <= 0 && dist <= triggerR) {
        e.aiState = 'windup';
        e.aiTimer = (e.kind === 'yukata_curler' ? 0.44 : e.kind === 'tripod_railfan' ? 0.56 : 0.46) * (hard ? 0.85 : 1.0);
        e.attackDirX = toP.x;
        e.attackDirY = toP.y;
        e.attackHitPlayer = false;
        e.vx *= 0.25;
        e.vy *= 0.25;
      }
    }
  } else if (e.aiState === 'windup') {
    e.vx *= Math.max(0, 1 - 10 * dt);
    e.vy *= Math.max(0, 1 - 10 * dt);
    e.aiTimer -= dt;
    if (e.aiTimer <= 0) {
      e.aiState = 'attack';
      e.attackHitPlayer = false;
      if (e.kind === 'onsen_monkey') {
        const tx = p.x + (Math.random() - 0.5) * 40;
        const ty = p.y + (Math.random() - 0.5) * 40;
        const flight = 0.62;
        spawnBlackEgg(state, e.x, e.y, (tx - e.x) / flight, (ty - e.y) / flight, false);
        // Agile recoil hop sideways/back after tossing so monkeys spread out naturally instead of stacking!
        const sideSign = e.id % 2 === 0 ? 1 : -1;
        e.vx = -e.attackDirX * 165 + -e.attackDirY * 145 * sideSign;
        e.vy = -e.attackDirY * 165 + e.attackDirX * 145 * sideSign;
        e.aiTimer = 0.22;
      } else if (e.kind === 'tour_guide') {
        if (e.tourAttackKind === 'flag_poke') {
          // Solo / Close-range Flagpole Jousting Thrust (parryable!)
          e.vx = e.attackDirX * 540;
          e.vy = e.attackDirY * 540;
          e.aiTimer = 0.26;
          events.push({ type: 'weather_callout', x: e.x, y: e.y - 16, text: '🚩 导游旗突刺!!', color: '#FF2E63' });
        } else {
          // Whistle rally nearby tourists into an aggressive charge!
          let rallied = 0;
          for (let j = 0; j < state.enemies.length; j++) {
            const ally = state.enemies[j];
            if (!ally.alive || ally.id === e.id || ally.isBoss || ally.grabbed || ally.dying) continue;
            if (distSq(e.x, e.y, ally.x, ally.y) <= 320 * 320) {
              ally.ralliedTimer = 3.8;
              ally.attackCooldown = Math.min(ally.attackCooldown || 0, 0.25);
              rallied += 1;
            }
          }
          if (rallied > 0) {
            events.push({ type: 'weather_callout', x: e.x, y: e.y - 16, text: `🚩 观光团集合冲锋 ×${rallied}!!`, color: '#FFD21E' });
          }
          e.aiTimer = 0.26;
        }
      } else if (e.kind === 'yukata_curler') {
        const slipBoost = isInHakoneFootbath(state, e.x, e.y) || state.anomalyId === 'hydrangea_rain' ? 1.32 : 1.0;
        e.vx = e.attackDirX * 740 * slipBoost;
        e.vy = e.attackDirY * 740 * slipBoost;
        e.aiTimer = 0.46;
      } else if (e.kind === 'tripod_railfan') {
        // Red viewfinder shutter flash cone (175px) — parryable!
        e.aiTimer = 0.18;
        const coneDist = Math.hypot(p.x - e.x, p.y - e.y);
        const dot = coneDist > 1 ? ((p.x - e.x) * e.attackDirX + (p.y - e.y) * e.attackDirY) / coneDist : 1;
        if (coneDist <= 178 && dot >= 0.48) {
          const isParry =
            (p.action === 'parry' && p.phase === 'active') ||
            (p.action === 'dash' && h.hasPerk(state, 'fusion_phantom_ram') && p.phaseTimer <= T.DASH_DURATION_SEC * 0.58);
          if (isParry) {
            h.breakEnemyShield(e, -e.attackDirX, -e.attackDirY, events);
            e.stunTimer = 2.0;
            e.aiState = 'stun';
            e.aiTimer = 2.0;
            state.parryCount += 1;
            p.iframeTimer = Math.max(p.iframeTimer, T.PARRY_SUCCESS_IFRAME_SEC);
            h.emitShockwave(state, e.x, e.y, 130, 1, 420, 1.1, -1, events, 1);
            events.push({ type: 'parry_success', x: p.x, y: p.y, dirX: -e.attackDirX, dirY: -e.attackDirY, targetX: e.x, targetY: e.y });
            events.push({ type: 'weather_callout', x: e.x, y: e.y, text: '📸 拍爆镜头!!', color: '#00D1FF' });
          } else if (p.iframeTimer <= 0) {
            h.hurtPlayerFromThreat(state, e.x, e.y, e.attackDirX, e.attackDirY, events);
          }
        }
      } else {
        // Selfie Tourist long-reach sweep!
        e.vx = e.attackDirX * 320;
        e.vy = e.attackDirY * 320;
        e.aiTimer = 0.24;
      }
    }
  } else if (e.aiState === 'attack') {
    e.aiTimer -= dt;
    if (e.kind === 'selfie_tourist' && !e.attackHitPlayer && !e.stickBroken) {
      const reach = 102;
      const toPl = normalize(p.x - e.x, p.y - e.y, e.attackDirX, e.attackDirY);
      if (toPl.len <= reach && toPl.x * e.attackDirX + toPl.y * e.attackDirY >= 0.35) {
        const isParry =
          (p.action === 'parry' && p.phase === 'active') ||
          (p.action === 'dash' && h.hasPerk(state, 'fusion_phantom_ram') && p.phaseTimer <= T.DASH_DURATION_SEC * 0.58);
        if (isParry) {
          e.attackHitPlayer = true;
          e.stickBroken = true;
          e.stunTimer = 2.2;
          e.aiState = 'stun';
          e.aiTimer = 2.2;
          state.parryCount += 1;
          p.iframeTimer = Math.max(p.iframeTimer, T.PARRY_SUCCESS_IFRAME_SEC);
          p.shunpoActive = true;
          p.shunpoTargetId = e.id;
          p.shunpoElapsed = 0;
          events.push({ type: 'parry_success', x: p.x, y: p.y, dirX: -e.attackDirX, dirY: -e.attackDirY, targetX: e.x, targetY: e.y });
          events.push({ type: 'weather_callout', x: e.x, y: e.y, text: '🤳 拍断自拍杆!!', color: '#00D1FF' });
        } else if (p.iframeTimer <= 0) {
          e.attackHitPlayer = true;
          h.hurtPlayerFromThreat(state, e.x, e.y, e.attackDirX, e.attackDirY, events);
        }
      }
    }
    if (e.aiTimer <= 0) {
      e.aiState = 'recovery';
      e.aiTimer = 0.42;
      e.vx *= 0.35;
      e.vy *= 0.35;
    }
  } else if (e.aiState === 'recovery') {
    e.vx *= Math.max(0, 1 - 8 * dt);
    e.vy *= Math.max(0, 1 - 8 * dt);
    e.aiTimer -= dt;
    if (e.aiTimer <= 0) {
      e.aiState = 'chase';
      e.attackCooldown =
        e.kind === 'tour_guide'
          ? e.tourAttackKind === 'flag_poke'
            ? 1.35
            : 2.6
          : e.kind === 'onsen_monkey'
          ? 2.0
          : 1.25;
    }
  }
  return true;
}

export function updateEkidenBossAI(state, boss, dt, events, h) {
  const p = state.player;
  const arena = h.getArenaRect(state);
  const hard = h.isHardMode(state);
  if (boss.bossDoorClampCooldown > 0) boss.bossDoorClampCooldown = Math.max(0, boss.bossDoorClampCooldown - dt);
  if (boss.hitFlashTimer > 0) boss.hitFlashTimer = Math.max(0, boss.hitFlashTimer - dt);
  boss.squashX += (1 - boss.squashX) * Math.min(1, dt * 12);
  boss.squashY += (1 - boss.squashY) * Math.min(1, dt * 12);

  const p2Threshold = hard ? 0.65 : 0.55;
  if (boss.bossPhase === 1 && boss.hp <= boss.maxHp * p2Threshold) {
    boss.bossPhase = 2;
    boss.aiState = 'chase';
    boss.attackCooldown = 0.4;
    state.bossPhase2BannerTimer = 2.6;
    state.bossPhase2BannerText = '最终区 · 往路冲线!! 拦下驿传接棒员!!';
    events.push({ type: 'boss_phase2', bossKind: 'boss_ekiden_captain', x: boss.x, y: boss.y });
  }

  if (boss.stunTimer > 0) {
    boss.stunTimer = Math.max(0, boss.stunTimer - dt);
    boss.vx *= Math.max(0, 1 - 6 * dt);
    boss.vy *= Math.max(0, 1 - 6 * dt);
    if (boss.stunTimer <= 0) {
      boss.aiState = 'chase';
      boss.attackCooldown = 0.45;
    }
    return;
  }

  const toP = normalize(p.x - boss.x, p.y - boss.y, -1, 0);
  boss.facingX = toP.x >= 0 ? 1 : -1;

  // Phase 2 Relay Handoff check: if Boss touches an alive ekiden_pacer -> 3-chain super sprint!
  if (boss.bossPhase === 2 && boss.aiState === 'chase') {
    const pacer = state.enemies.find((en) => en.alive && en.isPacer && !en.grabbed);
    if (pacer && distSq(boss.x, boss.y, pacer.x, pacer.y) <= (boss.r + pacer.r + 16) * (boss.r + pacer.r + 16)) {
      pacer.alive = false;
      boss.bossAttackKind = 'sprint_lane';
      boss.bossChargeChainLeft = 3;
      boss.aiState = 'windup';
      boss.aiTimer = 0.34;
      boss.attackDirX = toP.x;
      boss.attackDirY = toP.y;
      events.push({ type: 'weather_callout', x: boss.x, y: boss.y - 24, text: '🎽 交接襷带!! 三连超速冲刺!!', color: '#FF2E63' });
      return;
    }
  }

  if (boss.aiState === 'chase') {
    boss.attackCooldown -= dt;
    const targetPacer = boss.bossPhase === 2 ? state.enemies.find((en) => en.alive && en.isPacer && !en.grabbed) : null;
    const moveDir = targetPacer ? normalize(targetPacer.x - boss.x, targetPacer.y - boss.y, toP.x, toP.y) : toP;
    const spd = (boss.bossPhase === 2 ? 168 : 138) * (hard ? 1.12 : 1.0);
    boss.vx += (moveDir.x * spd - boss.vx) * Math.min(1, dt * 7);
    boss.vy += (moveDir.y * spd - boss.vy) * Math.min(1, dt * 7);

    if (boss.attackCooldown <= 0) {
      boss.bossAttackCounter = (boss.bossAttackCounter || 0) + 1;
      const mod = boss.bossAttackCounter % 3;
      if (boss.bossPhase === 2 && !targetPacer && mod === 0) {
        // Summon Relay Pacer!
        const px = boss.x > 500 ? 280 : 720;
        const py = clamp(p.y + (Math.random() > 0.5 ? 110 : -110), arena.minY + 60, arena.maxY - 60);
        h.spawnEnemy(state, 'ekiden_pacer', px, py);
        boss.hadPacerAlive = true;
        events.push({ type: 'weather_callout', x: px, y: py - 18, text: '🎽 接棒员登场!! 快塞飞他!!', color: '#FFD21E' });
        boss.attackCooldown = 1.1;
        return;
      }
      if (boss.hadPacerAlive && !targetPacer && boss.bossPhase === 2) {
        // Player intercepted/dunked the Pacer before handoff -> Boss whiffs and collapses dizzy!
        boss.hadPacerAlive = false;
        boss.stunTimer = 2.5;
        boss.aiState = 'stun';
        boss.aiTimer = 2.5;
        events.push({ type: 'weather_callout', x: boss.x, y: boss.y - 26, text: '🎽 没人接棒啊!! 扑街大硬直!!', color: '#00D1FF' });
        return;
      }
      boss.bossAttackKind = mod === 1 ? 'sprint_lane' : mod === 2 ? 'cup_rain' : 'switchback_cut';
      boss.bossChargeChainLeft = boss.bossAttackKind === 'sprint_lane' ? (boss.bossPhase === 2 ? 2 : 1) : 1;
      boss.aiState = 'windup';
      boss.aiTimer = (boss.bossPhase === 2 ? 0.38 : 0.48) * (hard ? 0.86 : 1.0);
      boss.attackDirX = boss.bossAttackKind === 'sprint_lane' ? (p.x >= boss.x ? 1 : -1) : toP.x;
      boss.attackDirY = boss.bossAttackKind === 'sprint_lane' ? 0 : toP.y;
      boss.attackHitPlayer = false;
      boss.vx *= 0.2;
      boss.vy *= 0.2;
    }
  } else if (boss.aiState === 'windup') {
    boss.vx *= Math.max(0, 1 - 12 * dt);
    boss.vy *= Math.max(0, 1 - 12 * dt);
    boss.aiTimer -= dt;
    if (boss.aiTimer <= 0) {
      boss.aiState = 'attack';
      boss.attackHitPlayer = false;
      if (boss.bossAttackKind === 'cup_rain') {
        boss.aiTimer = 0.36;
        for (let k = -1; k <= 2; k++) {
          const ang = Math.atan2(toP.y, toP.x) + (k - 0.5) * 0.24;
          state.projectiles.push({
            id: state.nextId++,
            kind: 'enemy_can',
            hostile: true,
            x: boss.x,
            y: boss.y,
            vx: Math.cos(ang) * 430,
            vy: Math.sin(ang) * 430,
            r: 10,
            damage: 1,
            kb: 380,
            life: 2.2,
            hitIds: new Set(),
          });
        }
      } else {
        const dashSpd = (boss.bossPhase === 2 ? 960 : 840) * (hard ? 1.08 : 1.0);
        boss.vx = boss.attackDirX * dashSpd;
        boss.vy = boss.attackDirY * dashSpd;
        boss.aiTimer = 0.44;
      }
    }
  } else if (boss.aiState === 'attack') {
    boss.aiTimer -= dt;
    // Trip mechanic: crashing into an active beer crate trips the Captain face-first!
    if (boss.bossAttackKind !== 'cup_rain') {
      for (let j = 0; j < state.crates.length; j++) {
        const c = state.crates[j];
        if (!c.alive || c.grabbed) continue;
        if (distSq(boss.x, boss.y, c.x, c.y) <= (boss.r + c.r) * (boss.r + c.r)) {
          boss.stunTimer = 1.9;
          boss.aiState = 'stun';
          boss.aiTimer = 1.9;
          boss.vx *= -0.35;
          boss.vy *= -0.35;
          events.push({ type: 'weather_callout', x: boss.x, y: boss.y - 24, text: '💥 绊倒团长!!', color: '#FFD21E' });
          return;
        }
      }
    }
    if (boss.aiTimer <= 0) {
      boss.bossChargeChainLeft = Math.max(0, (boss.bossChargeChainLeft || 1) - 1);
      if (boss.bossChargeChainLeft > 0) {
        const nextDir = normalize(p.x - boss.x, p.y - boss.y, -1, 0);
        boss.attackDirX = nextDir.x;
        boss.attackDirY = nextDir.y;
        boss.aiState = 'windup';
        boss.aiTimer = 0.28;
      } else {
        boss.aiState = 'recovery';
        boss.aiTimer = 0.42;
      }
    }
  } else if (boss.aiState === 'recovery') {
    boss.vx *= Math.max(0, 1 - 10 * dt);
    boss.vy *= Math.max(0, 1 - 10 * dt);
    boss.aiTimer -= dt;
    if (boss.aiTimer <= 0) {
      boss.aiState = 'chase';
      boss.attackCooldown = (boss.bossPhase === 2 ? 0.36 : 0.56) * (hard ? 0.84 : 1.0);
    }
  }
}

export function updateOkamiBossAI(state, boss, dt, events, h) {
  const p = state.player;
  const arena = h.getArenaRect(state);
  const hard = h.isHardMode(state);
  if (boss.bossDoorClampCooldown > 0) boss.bossDoorClampCooldown = Math.max(0, boss.bossDoorClampCooldown - dt);
  if (boss.hitFlashTimer > 0) boss.hitFlashTimer = Math.max(0, boss.hitFlashTimer - dt);
  boss.squashX += (1 - boss.squashX) * Math.min(1, dt * 12);
  boss.squashY += (1 - boss.squashY) * Math.min(1, dt * 12);

  const p2Threshold = hard ? 0.66 : 0.56;
  if (boss.bossPhase === 1 && boss.hp <= boss.maxHp * p2Threshold) {
    boss.bossPhase = 2;
    boss.armor = Math.max(boss.armor, 8);
    boss.maxArmor = Math.max(boss.maxArmor, 10);
    boss.aiState = 'chase';
    boss.attackCooldown = 0.28;
    state.bossPhase2BannerTimer = 2.8;
    state.bossPhase2BannerText = '甩掉羽织 · 浮世绘怒涛全开!! 秘汤番长暴走!!';
    events.push({ type: 'boss_phase2', bossKind: 'boss_onsen_okami', x: boss.x, y: boss.y });
  }

  if (boss.bossStaggerTimer > 0) {
    boss.bossStaggerTimer = Math.max(0, boss.bossStaggerTimer - dt);
    boss.stunTimer = boss.bossStaggerTimer;
    boss.vx *= Math.max(0, 1 - 6 * dt);
    boss.vy *= Math.max(0, 1 - 6 * dt);
    if (boss.bossStaggerTimer <= 0) {
      boss.armor = boss.bossPhase === 2 ? 8 : 6;
      boss.aiState = 'chase';
      boss.attackCooldown = 0.34;
    }
    return;
  }

  // Wall-bonk / knockback stun recovery (fixes permanent freeze when Okami hits top/side walls!)
  if (boss.stunTimer > 0 || boss.aiState === 'stun') {
    boss.stunTimer = Math.max(0, boss.stunTimer - dt);
    boss.vx *= Math.max(0, 1 - 7 * dt);
    boss.vy *= Math.max(0, 1 - 7 * dt);
    if (boss.stunTimer <= 0) {
      boss.aiState = 'chase';
      boss.attackCooldown = 0.28;
    }
    return;
  }

  const toP = normalize(p.x - boss.x, p.y - boss.y, -1, 0);
  boss.facingX = toP.x >= 0 ? 1 : -1;

  if (boss.aiState === 'chase') {
    boss.attackCooldown -= dt;
    const spd = (boss.bossPhase === 2 ? 152 : 124) * (hard ? 1.12 : 1.0);
    boss.vx += (toP.x * spd - boss.vx) * Math.min(1, dt * 7);
    boss.vy += (toP.y * spd - boss.vy) * Math.min(1, dt * 7);

    if (boss.attackCooldown <= 0) {
      boss.bossAttackCounter = (boss.bossAttackCounter || 0) + 1;
      const mod = boss.bossAttackCounter % 4;
      if (boss.bossPhase === 2) {
        boss.bossAttackKind =
          mod === 0 ? 'onsen_tsunami' : mod === 1 ? 'geyser_wave' : mod === 2 ? 'towel_whip' : 'tub_slam';
      } else {
        boss.bossAttackKind = mod === 0 ? 'egg_kaiseki' : mod === 1 ? 'tub_slam' : 'towel_whip';
      }
      boss.bossChargeChainLeft = boss.bossAttackKind === 'towel_whip' ? 2 : 1;
      boss.aiState = 'windup';
      boss.aiTimer = (boss.bossAttackKind === 'onsen_tsunami' ? 0.64 : 0.44) * (hard ? 0.86 : 1.0);
      boss.attackDirX = toP.x;
      boss.attackDirY = toP.y;
      boss.attackHitPlayer = false;
      boss.vx *= 0.2;
      boss.vy *= 0.2;
      if (boss.bossAttackKind === 'onsen_tsunami') {
        events.push({ type: 'weather_callout', x: boss.x, y: boss.y - 34, text: '🌊 秘汤海啸!! 右键破浪弹反!!', color: '#00D1FF' });
      }
    }
  } else if (boss.aiState === 'windup') {
    boss.vx *= Math.max(0, 1 - 12 * dt);
    boss.vy *= Math.max(0, 1 - 12 * dt);
    boss.aiTimer -= dt;
    if (boss.aiTimer <= 0) {
      boss.aiState = 'attack';
      boss.attackHitPlayer = false;
      if (boss.bossAttackKind === 'tub_slam') {
        // Giant cedar bath tub smash (148px AoE + P2 6-way radial scalding steam bolts!)
        boss.aiTimer = 0.24;
        const slamR = 148;
        const dP = Math.hypot(p.x - boss.x, p.y - boss.y);
        if (dP <= slamR + p.r) {
          const isParry =
            (p.action === 'parry' && p.phase === 'active') ||
            (p.action === 'dash' && h.hasPerk(state, 'fusion_phantom_ram') && p.phaseTimer <= T.DASH_DURATION_SEC * 0.58);
          if (isParry) {
            h.applyBossDamage(state, boss, 2, 2, -toP.x, -toP.y, 440, events);
            state.parryCount += 1;
            p.iframeTimer = Math.max(p.iframeTimer, T.PARRY_SUCCESS_IFRAME_SEC);
            p.shunpoActive = true;
            p.shunpoTargetId = boss.id;
            p.shunpoElapsed = 0;
            events.push({ type: 'parry_success', x: p.x, y: p.y, dirX: -toP.x, dirY: -toP.y, targetX: boss.x, targetY: boss.y });
          } else if (p.iframeTimer <= 0) {
            h.hurtPlayerFromThreat(state, boss.x, boss.y, -1, 0, events);
          }
        }
        if (boss.bossPhase === 2) {
          for (let k = 0; k < 6; k++) {
            const ang = (k / 6) * Math.PI * 2 + 0.25;
            state.projectiles.push({
              id: state.nextId++,
              kind: 'enemy_can',
              hostile: true,
              x: boss.x,
              y: boss.y,
              vx: Math.cos(ang) * 440,
              vy: Math.sin(ang) * 440,
              r: 11,
              damage: 1,
              kb: 400,
              life: 2.1,
              hitIds: new Set(),
            });
          }
        }
        const tubX = clamp(boss.x + boss.attackDirX * 62, arena.minX + 60, arena.maxX - 60);
        const tubY = clamp(boss.y + boss.attackDirY * 62, arena.minY + 60, arena.maxY - 60);
        const tub = h.spawnCrate(state, tubX, tubY);
        if (tub) tub.isOnsenTub = true;
        events.push({ type: 'boss_slam', x: boss.x, y: boss.y, radius: slamR });
      } else if (boss.bossAttackKind === 'towel_whip') {
        const dashSpd = (boss.bossPhase === 2 ? 820 : 740) * (hard ? 1.08 : 1.0);
        boss.vx = boss.attackDirX * dashSpd;
        boss.vy = boss.attackDirY * dashSpd;
        boss.aiTimer = 0.3;
        if (boss.bossPhase === 2) {
          // Toss 2 scalding side eggs during Phase 2 whip rush!
          const baseA = Math.atan2(boss.attackDirY, boss.attackDirX);
          spawnBlackEgg(state, boss.x, boss.y, Math.cos(baseA + 0.48) * 320, Math.sin(baseA + 0.48) * 320, false);
          spawnBlackEgg(state, boss.x, boss.y, Math.cos(baseA - 0.48) * 320, Math.sin(baseA - 0.48) * 320, false);
        }
      } else if (boss.bossAttackKind === 'egg_kaiseki') {
        boss.aiTimer = 0.24;
        for (let k = -2; k <= 2; k++) {
          const ang = Math.atan2(toP.y, toP.x) + k * 0.22;
          spawnBlackEgg(state, boss.x, boss.y, Math.cos(ang) * 390, Math.sin(ang) * 390, false);
        }
        // Lead-predicted kettle egg toward player's stride!
        const leadX = clamp(p.x + p.vx * 0.35, arena.minX + 50, arena.maxX - 50);
        const leadY = clamp(p.y + p.vy * 0.35, arena.minY + 50, arena.maxY - 50);
        spawnBlackEgg(state, boss.x, boss.y, (leadX - boss.x) / 0.52, (leadY - boss.y) / 0.52, false);
      } else if (boss.bossAttackKind === 'geyser_wave') {
        boss.aiTimer = 0.24;
        if (!state.hakoneTerrain.geysers) state.hakoneTerrain.geysers = [];
        // 5 targeted volcanic geysers bracketing player's live arena zone!
        const offsets = [
          [0, 0],
          [-135, -75],
          [-135, 75],
          [120, -68],
          [120, 68],
        ];
        for (let k = 0; k < offsets.length; k++) {
          state.hakoneTerrain.geysers.push({
            id: state.nextId++,
            x: clamp(p.x + offsets[k][0], arena.minX + 70, arena.maxX - 70),
            y: clamp(p.y + offsets[k][1], arena.minY + 65, arena.maxY - 65),
            r: 56,
            phase: 'yellow',
            timer: 0.68 + k * 0.14,
            oneShot: true,
          });
        }
        // Immediately follow up geyser field with a whip lunge!
        boss.bossAttackKind = 'towel_whip';
        boss.bossChargeChainLeft = 1;
        boss.aiState = 'windup';
        boss.aiTimer = 0.38;
        boss.attackDirX = toP.x;
        boss.attackDirY = toP.y;
        return;
      } else if (boss.bossAttackKind === 'onsen_tsunami') {
        boss.aiTimer = 0.34;
        state.hakoneTerrain.onsenWave = {
          x: arena.maxX - 24,
          halfW: 38,
          speed: hard ? 520 : 460,
          hitPlayer: false,
        };
        if (!state.hakoneTerrain.geysers) state.hakoneTerrain.geysers = [];
        state.hakoneTerrain.geysers.push({
          id: state.nextId++,
          x: clamp(p.x - 95, arena.minX + 80, arena.maxX - 90),
          y: clamp(p.y - 80, arena.minY + 65, arena.maxY - 65),
          r: 52,
          phase: 'yellow',
          timer: 0.78,
          oneShot: true,
        });
        state.hakoneTerrain.geysers.push({
          id: state.nextId++,
          x: clamp(p.x - 95, arena.minX + 80, arena.maxX - 90),
          y: clamp(p.y + 80, arena.minY + 65, arena.maxY - 65),
          r: 52,
          phase: 'yellow',
          timer: 0.96,
          oneShot: true,
        });
      }
    }
  } else if (boss.aiState === 'attack') {
    boss.aiTimer -= dt;
    if (boss.aiTimer <= 0) {
      boss.bossChargeChainLeft = Math.max(0, (boss.bossChargeChainLeft || 1) - 1);
      if (boss.bossAttackKind === 'towel_whip' && boss.bossChargeChainLeft > 0) {
        const nextDir = normalize(p.x - boss.x, p.y - boss.y, -1, 0);
        boss.attackDirX = nextDir.x;
        boss.attackDirY = nextDir.y;
        boss.aiState = 'windup';
        boss.aiTimer = hard ? 0.24 : 0.3;
        boss.attackHitPlayer = false;
      } else {
        boss.aiState = 'recovery';
        boss.aiTimer = boss.bossPhase === 2 ? 0.24 : 0.32;
      }
    }
  } else if (boss.aiState === 'recovery') {
    boss.vx *= Math.max(0, 1 - 10 * dt);
    boss.vy *= Math.max(0, 1 - 10 * dt);
    boss.aiTimer -= dt;
    if (boss.aiTimer <= 0) {
      boss.aiState = 'chase';
      boss.attackCooldown = (boss.bossPhase === 2 ? 0.26 : 0.42) * (hard ? 0.84 : 1.0);
    }
  }
}
