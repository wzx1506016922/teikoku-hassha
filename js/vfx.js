import { T } from './tuning.js';
import { COLORS, clamp } from './defs.js';

export function createVfx() {
  return {
    hitstopTimer: 0,
    slowMoTimer: 0,
    finisherBanner: null,
    bossKoGhost: null,
    ultCutinTimer: 0,
    ultCutinJustEnded: false,
    invertFrames: 0,
    flashColor: null,
    flashAlpha: 0,
    hurtVignetteTimer: 0,
    armorShards: [],

    // Directional screen shake & Sakuga camera zoom punch
    shakeTimer: 0,
    shakeDuration: T.SHAKE_DECAY_SEC,
    shakeMag: 0,
    shakeDirX: 0,
    shakeDirY: 0,
    shakeOffsetX: 0,
    shakeOffsetY: 0,
    zoomPunch: 0,
    zoomFocusX: T.WORLD_W * 0.5,
    zoomFocusY: T.WORLD_H * 0.5,

    // Train door slam pulse
    doorSlamTimer: 0,
    doorSlamX: T.WORLD_W * 0.5,

    // Active ephemeral VFX lists
    slashArcs: [],
    rings: [],
    polyBursts: [],
    blackFlashes: [],
    shunpoTrails: [],
    dustPuffs: [],
    skinParticles: [],
    skinParticleTimer: 0,
    prevColorRush: false,
    particles: [],
    afterimages: [],
    comicTexts: [],
    speechBubbles: [],
    starbursts: [],

    // Live non-blocking Shonen Jump combat cut-in manga panel (parry eye / door clamp / wall splat / color clash!)
    mangaPanel: null,
    mangaPanelCooldown: 0,

    // Live Stationmaster Radio Reaction Manga Panel (bottom-left pop-in) & Physical Panel-Border Cracks (破框裂痕!)
    radioPanel: null,
    radioCooldown: 0,
    lastRadioLine: '',
    billMilestoneTier: 0,
    comboMilestoneTier: 0,
    lowHpRadioShown: false,
    stationRadioKey: '',
    borderCracks: [],

    // 0.85s Train-Door Slam Manga Wipe Transition (站台 <-> 疾驰车厢无缝过场!)
    stageTransition: null, // { kind: 'to_train' | 'to_station', title, sub, timer, duration }

    // Persistent floor decals (foam stains, scorch marks, wall splat scuffs)
    decals: [],

    // Visual-only 4-point soft-physics ribbons & upright 3/4 tumble angles
    playerRibbon: [],
    midBossTie: [],
    midBossHeadband: [],
    stridePhases: new Map(),
    tumbleAngles: new Map(),

    // Graphic-design polish state: Boss Intro Cut-In, Taxi-Meter Bill, Combo Pop & Live Train Car
    bossCutin: null,
    bossCutinJustTriggered: false,
    seenBossIds: new Set(),
    displayBillYen: 0,
    comboPopTimer: 0,
    lastComboCount: 0,
    uiTime: 0,
    squishedPassengers: [],
    stationDoorKOs: 0,
    trainOffsetY: 0,
    trainState: 'parked',
    lastTrackedStation: -1,
  };
}

export function resetVfx(vfx) {
  vfx.hitstopTimer = 0;
  vfx.slowMoTimer = 0;
  vfx.finisherBanner = null;
  vfx.bossKoGhost = null;
  vfx.ultCutinTimer = 0;
  vfx.ultCutinJustEnded = false;
  vfx.invertFrames = 0;
  vfx.flashColor = null;
  vfx.flashAlpha = 0;
  vfx.hurtVignetteTimer = 0;
  vfx.armorShards.length = 0;

  vfx.shakeTimer = 0;
  vfx.shakeMag = 0;
  vfx.shakeOffsetX = 0;
  vfx.shakeOffsetY = 0;
  vfx.zoomPunch = 0;

  vfx.doorSlamTimer = 0;
  vfx.slashArcs.length = 0;
  vfx.rings.length = 0;
  vfx.polyBursts.length = 0;
  vfx.blackFlashes.length = 0;
  vfx.shunpoTrails.length = 0;
  vfx.dustPuffs.length = 0;
  vfx.skinParticles.length = 0;
  vfx.skinParticleTimer = 0;
  vfx.prevColorRush = false;
  vfx.particles.length = 0;
  vfx.afterimages.length = 0;
  vfx.comicTexts.length = 0;
  vfx.speechBubbles.length = 0;
  vfx.starbursts.length = 0;
  vfx.mangaPanel = null;
  vfx.mangaPanelCooldown = 0;
  vfx.radioPanel = null;
  vfx.radioCooldown = 0;
  vfx.lastRadioLine = '';
  vfx.billMilestoneTier = 0;
  vfx.comboMilestoneTier = 0;
  vfx.lowHpRadioShown = false;
  vfx.stationRadioKey = '';
  vfx.borderCracks.length = 0;
  vfx.stageTransition = null;
  vfx.decals.length = 0;
  vfx.playerRibbon.length = 0;
  vfx.midBossTie.length = 0;
  vfx.midBossHeadband.length = 0;
  vfx.stridePhases.clear();
  vfx.tumbleAngles.clear();
  vfx.bossCutin = null;
  vfx.bossCutinJustTriggered = false;
  vfx.seenBossIds.clear();
  vfx.displayBillYen = 0;
  vfx.comboPopTimer = 0;
  vfx.lastComboCount = 0;
  vfx.squishedPassengers.length = 0;
  vfx.stationDoorKOs = 0;
  vfx.trainOffsetY = 520;
  vfx.trainState = 'arriving';
  vfx.lastTrackedStation = -1;
}

function spawnBlackFlash(vfx, x, y, innerColor = COLORS.magenta, count = 5, radius = 92) {
  // Jujutsu Kaisen "Black Flash" style jagged black-ink spatial lightning cracks!
  for (let i = 0; i < count; i++) {
    const baseA = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.55;
    const segs = 4 + (i % 2);
    const pts = [{ x, y }];
    let cx = x;
    let cy = y;
    const stepLen = (radius * (0.72 + Math.random() * 0.5)) / segs;
    for (let s = 0; s < segs; s++) {
      const jitterA = baseA + (Math.random() - 0.5) * 0.95;
      cx += Math.cos(jitterA) * stepLen;
      cy += Math.sin(jitterA) * stepLen;
      pts.push({ x: cx, y: cy });
    }
    vfx.blackFlashes.push({
      pts,
      innerColor,
      width: 6.5 + Math.random() * 3,
      life: 0.2 + Math.random() * 0.08,
      maxLife: 0.28,
    });
  }
}

function triggerMangaPanel(vfx, kind, title, sub, accent = COLORS.yellow, force = false) {
  if (!force && vfx.mangaPanelCooldown > 0) return;
  vfx.mangaPanel = {
    kind,
    title,
    sub,
    accent,
    timer: 0.52,
    duration: 0.52,
  };
  vfx.mangaPanelCooldown = force ? 0.32 : 0.72;
}

function pickRadioLine(vfx, lines) {
  if (!lines || lines.length === 0) return '';
  if (lines.length === 1) return lines[0];
  const pool = lines.filter((l) => l !== vfx.lastRadioLine);
  const src = pool.length > 0 ? pool : lines;
  return src[Math.floor(Math.random() * src.length)];
}

function triggerRadioPanel(vfx, audio, mood, lineOrLines, sub, force = false) {
  if (!force && vfx.radioCooldown > 0) return;
  const line = Array.isArray(lineOrLines) ? pickRadioLine(vfx, lineOrLines) : lineOrLines;
  if (!line) return;
  vfx.lastRadioLine = line;
  if (audio && audio.playRadioBlip) audio.playRadioBlip();
  vfx.radioPanel = {
    mood, // 'panic' | 'shock' | 'hype' | 'warn' | 'gruff'
    line,
    sub: sub || '站长无线电',
    timer: 2.35,
    duration: 2.35,
  };
  vfx.radioCooldown = force ? 1.5 : 6.0;
}

export function triggerStageTransition(vfx, kind = 'to_train') {
  vfx.stageTransition = {
    kind,
    title: kind === 'to_train' ? '全速発車 · 车厢突围!!' : 'まもなく到着 · 靠站开门!!',
    sub:
      kind === 'to_train'
        ? 'ドアが閉まります // 12秒高速疾驰 · 借急刹惯性把怪踹出贯通门 ▶'
        : '列车减速进站 // 即将接收站长紧急批条与下一站异象预警',
    timer: 0.88,
    duration: 0.88,
  };
}

function addBorderCrack(vfx, x, y) {
  let side = null;
  let pos = 0;
  if (x <= T.WALL_PAD + 14) {
    side = 'left';
    pos = y;
  } else if (y >= T.WORLD_H - T.WALL_PAD - 14) {
    side = 'bottom';
    pos = x;
  } else if (y <= T.TOP_HUD_H + 14) {
    side = 'top';
    pos = x;
  }
  if (!side) return;
  vfx.borderCracks.push({
    side,
    pos,
    size: 16 + Math.random() * 12,
    seed: Math.random() * 10,
  });
  if (vfx.borderCracks.length > 16) {
    vfx.borderCracks.shift();
  }
}

function spawnPolyBurst(vfx, x, y, radius, colors, count = 6) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
    const dist = radius * (0.12 + Math.random() * 0.35);
    const size = radius * (0.28 + Math.random() * 0.28);
    const spd = 90 + Math.random() * 210;
    vfx.polyBursts.push({
      x: x + Math.cos(angle) * dist,
      y: y + Math.sin(angle) * dist,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      size,
      rot: angle,
      spin: (Math.random() - 0.5) * 9,
      color: colors[i % colors.length],
      shape: i % 3 === 0 ? 'diamond' : 'tri',
      life: 0.18 + Math.random() * 0.12,
      maxLife: 0.3,
    });
  }
}

function spawnDustPuffs(vfx, x, y, dirX = 0, dirY = 0, count = 4, color = '#D6D1C2') {
  for (let i = 0; i < count; i++) {
    const spread = (Math.random() - 0.5) * 1.4;
    const baseA = Math.atan2(dirY, dirX);
    const a = dirX === 0 && dirY === 0 ? (i / count) * Math.PI * 2 + Math.random() * 0.5 : baseA + spread;
    const spd = 45 + Math.random() * 95;
    vfx.dustPuffs.push({
      x: x + (Math.random() - 0.5) * 10,
      y: y + (Math.random() - 0.5) * 6,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 14,
      size: 7 + Math.random() * 7,
      rot: Math.random() * Math.PI,
      color,
      life: 0.22 + Math.random() * 0.14,
      maxLife: 0.36,
    });
  }
}

function updateRibbonChain(points, anchorX, anchorY, segLen, windX, windY, dt) {
  const count = 4;
  if (points.length !== count) {
    points.length = 0;
    for (let i = 0; i < count; i++) {
      points.push({ x: anchorX - i * segLen, y: anchorY });
    }
    return;
  }
  points[0].x = anchorX;
  points[0].y = anchorY;
  for (let i = 1; i < count; i++) {
    const prev = points[i - 1];
    const cur = points[i];
    // Gentle breeze + flutter perpendicular to movement
    cur.x += windX * dt * (0.4 + i * 0.25);
    cur.y += windY * dt * (0.4 + i * 0.25);
    const dx = cur.x - prev.x;
    const dy = cur.y - prev.y;
    const dist = Math.hypot(dx, dy) || 0.001;
    if (dist > segLen) {
      cur.x = prev.x + (dx / dist) * segLen;
      cur.y = prev.y + (dy / dist) * segLen;
    }
  }
}

function triggerHitstop(vfx, ms) {
  const sec = ms / 1000;
  if (sec > vfx.hitstopTimer) {
    vfx.hitstopTimer = sec;
  }
}

function triggerZoomPunch(vfx, amount, x, y) {
  if (amount >= vfx.zoomPunch) {
    vfx.zoomPunch = amount;
    vfx.zoomFocusX = x;
    vfx.zoomFocusY = y;
  }
}

function triggerShake(vfx, px, dirX = 0, dirY = 0) {
  if (px >= vfx.shakeMag || vfx.shakeTimer <= 0) {
    vfx.shakeMag = px;
    vfx.shakeDuration = T.SHAKE_DECAY_SEC;
    vfx.shakeTimer = T.SHAKE_DECAY_SEC;
    const len = Math.hypot(dirX, dirY);
    if (len > 0.01) {
      vfx.shakeDirX = dirX / len;
      vfx.shakeDirY = dirY / len;
    } else {
      vfx.shakeDirX = 0;
      vfx.shakeDirY = 1;
    }
  }
}

function spawnSparks(vfx, x, y, count, color, dirX = 0, dirY = 0, spread = Math.PI * 2, speedMin = 120, speedMax = 380) {
  const baseAngle = Math.atan2(dirY, dirX);
  for (let i = 0; i < count; i++) {
    const angle =
      spread >= Math.PI * 2
        ? Math.random() * Math.PI * 2
        : baseAngle + (Math.random() - 0.5) * spread;
    const spd = speedMin + Math.random() * (speedMax - speedMin);
    vfx.particles.push({
      x,
      y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      size: 4 + Math.random() * 6,
      color,
      life: 0.16 + Math.random() * 0.18,
      maxLife: 0.34,
      shape: i % 2 === 0 ? 'shard' : 'square',
      rot: angle,
    });
  }
}

function spawnComicText(vfx, text, x, y, color, scale = 1) {
  // Soft cap at 3 concurrent comic callouts to prevent mid/late-game text clutter!
  while (vfx.comicTexts.length >= 3) {
    vfx.comicTexts.shift();
  }
  vfx.comicTexts.push({
    text,
    x,
    y,
    vy: -42,
    color,
    scale,
    rot: (Math.random() - 0.5) * 0.24,
    life: 0.52,
    maxLife: 0.52,
  });
}

function spawnSpeechBubble(vfx, text, x, y, accent = COLORS.black) {
  if (vfx.speechBubbles.length >= 2) {
    vfx.speechBubbles.shift();
  }
  vfx.speechBubbles.push({
    text,
    x,
    y,
    accent,
    life: 0.95,
    maxLife: 0.95,
  });
}

function addFloorDecal(vfx, decal) {
  vfx.decals.push(decal);
  if (vfx.decals.length > 90) {
    vfx.decals.shift();
  }
}

export function consumeSimEvents(vfx, events, audio, state) {
  const colorRush = Boolean(state && state.colorRushTimer > 0);
  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    switch (ev.type) {
      case 'light_swing': {
        audio.playLightSwing(ev.step);
        const angle = Math.atan2(ev.dirY, ev.dirX);
        const rushColors = [COLORS.cyan, COLORS.magenta, COLORS.yellow];
        vfx.slashArcs.push({
          x: ev.x + ev.dirX * 14,
          y: ev.y + ev.dirY * 14,
          angle,
          radius: T.LIGHT_R[ev.step] + (colorRush ? 16 : 8),
          arcSpan: ev.step === 2 ? 2.15 : 1.6,
          color: colorRush ? rushColors[ev.step % 3] : '#090A0D',
          coreColor: colorRush ? COLORS.yellow : '#FFFFFF',
          colorRush,
          life: 0.15,
          maxLife: 0.15,
          flip: ev.step === 1 ? -1 : 1,
          heavy: ev.step === 2,
        });
        break;
      }

      case 'heavy_swing': {
        const angle = Math.atan2(ev.dirY, ev.dirX);
        vfx.slashArcs.push({
          x: ev.x + ev.dirX * 18,
          y: ev.y + ev.dirY * 18,
          angle,
          radius: T.HEAVY_R + (colorRush ? 22 : 14),
          arcSpan: 2.4,
          color: colorRush ? (ev.full ? COLORS.magenta : COLORS.cyan) : '#090A0D',
          coreColor: colorRush ? COLORS.yellow : '#FFFFFF',
          colorRush,
          life: 0.21,
          maxLife: 0.21,
          flip: 1,
          heavy: true,
        });
        break;
      }

      case 'charge_tick': {
        audio.playChargeTick(ev.full);
        vfx.rings.push({
          x: ev.x,
          y: ev.y,
          r: 16,
          maxR: ev.full ? 62 : 44,
          color: colorRush || ev.full ? COLORS.magenta : '#090A0D',
          lineWidth: ev.full ? 5 : 3,
          life: 0.18,
          maxLife: 0.18,
        });
        break;
      }

      case 'hit_light': {
        audio.playLightHit(ev.step, ev.combo);
        triggerHitstop(vfx, T.HITSTOP_LIGHT_MS);
        triggerShake(vfx, T.SHAKE_LIGHT_PX, ev.dirX, ev.dirY);
        if (colorRush) {
          spawnSparks(vfx, ev.x, ev.y, 9, ev.step === 2 ? COLORS.yellow : COLORS.cyan, ev.dirX, ev.dirY, 1.4, 170, 420);
          spawnPolyBurst(vfx, ev.x, ev.y - 14, 44, [COLORS.cyan, COLORS.magenta, COLORS.yellow], 4);
        } else {
          spawnSparks(vfx, ev.x, ev.y, 7, ev.step === 2 ? '#090A0D' : '#FFFFFF', ev.dirX, ev.dirY, 1.4, 150, 360);
        }
        if (ev.step === 2) {
          spawnComicText(vfx, 'ドッ!', ev.x, ev.y - 22, colorRush ? COLORS.magenta : '#FFFFFF', 1.0);
        }
        break;
      }

      case 'hit_heavy': {
        audio.playHeavyHit();
        triggerHitstop(vfx, T.HITSTOP_HEAVY_MS);
        triggerShake(vfx, T.SHAKE_HEAVY_PX, ev.dirX, ev.dirY);
        triggerZoomPunch(vfx, 0.038, ev.x, ev.y);
        spawnBlackFlash(vfx, ev.x, ev.y - 16, colorRush ? COLORS.cyan : COLORS.magenta, 5, 98);
        addFloorDecal(vfx, {
          kind: 'ink_splat',
          x: ev.x + ev.dirX * 16,
          y: ev.y + ev.dirY * 10,
          r: 26 + Math.random() * 14,
          angle: Math.atan2(ev.dirY || 0, ev.dirX || 1),
          seed: Math.random() * 10,
        });
        if (colorRush) {
          spawnSparks(vfx, ev.x, ev.y, 16, COLORS.yellow, ev.dirX, ev.dirY, 1.3, 240, 560);
          spawnSparks(vfx, ev.x, ev.y, 10, COLORS.magenta, ev.dirX, ev.dirY, 1.8, 180, 440);
          spawnPolyBurst(vfx, ev.x, ev.y - 14, 72, [COLORS.cyan, COLORS.magenta, COLORS.yellow, COLORS.white], 7);
        } else {
          spawnSparks(vfx, ev.x, ev.y, 14, '#090A0D', ev.dirX, ev.dirY, 1.3, 220, 520);
          spawnSparks(vfx, ev.x, ev.y, 8, '#FFFFFF', ev.dirX, ev.dirY, 1.8, 160, 380);
          spawnPolyBurst(vfx, ev.x, ev.y - 14, 60, ['#090A0D', '#FFFFFF', COLORS.magenta], 6);
        }
        vfx.rings.push({
          x: ev.x,
          y: ev.y,
          r: 14,
          maxR: 84,
          color: colorRush ? COLORS.cyan : '#090A0D',
          lineWidth: 6.5,
          life: 0.2,
          maxLife: 0.2,
        });
        spawnComicText(vfx, 'ズドンッ!!', ev.x, ev.y - 28, colorRush ? COLORS.cyan : COLORS.yellow, 1.34);
        break;
      }

      case 'dash': {
        audio.playDash();
        const faceX = ev.dirX < -0.05 ? -1 : 1;
        const cmy = [COLORS.cyan, COLORS.magenta, COLORS.yellow];
        for (let k = 0; k < 3; k++) {
          vfx.afterimages.push({
            x: ev.x - ev.dirX * k * 14,
            y: ev.y - ev.dirY * k * 14,
            faceX,
            r: T.PLAYER_RADIUS,
            color: colorRush ? cmy[k % 3] : '#090A0D',
            life: 0.22 - k * 0.035,
            maxLife: 0.22,
          });
        }
        spawnDustPuffs(vfx, ev.x, ev.y + 4, -ev.dirX, -ev.dirY, 5, colorRush ? COLORS.yellow : '#E8E3D5');
        spawnSparks(vfx, ev.x, ev.y - 12, 5, colorRush ? COLORS.cyan : '#090A0D', -ev.dirX, -ev.dirY, 0.9, 80, 180);
        break;
      }

      case 'enemy_windup': {
        // Punchy B&W manga speech bubbles on select attacks!
        if (Math.random() < 0.36) {
          if (ev.kind === 'door_rusher') spawnSpeechBubble(vfx, '让开!!', ev.x, ev.y - 54, COLORS.magenta);
          else if (ev.kind === 'luggage_blocker') spawnSpeechBubble(vfx, '别挤!!', ev.x, ev.y - 58, '#090A0D');
          else if (ev.kind === 'can_tosser') spawnSpeechBubble(vfx, '喝一杯啊!!', ev.x, ev.y - 56, COLORS.magenta);
          else if (ev.kind === 'megaphone_caller') spawnSpeechBubble(vfx, '快上车!! 挤进去!!', ev.x, ev.y - 60, COLORS.yellow);
          else if (ev.kind === 'linked_drunks') spawnSpeechBubble(vfx, '哥俩好!! 别挤!!', ev.x, ev.y - 60, COLORS.magenta);
          else if (ev.kind === 'flash_streamer') spawnSpeechBubble(vfx, '茄子~ 打卡!!', ev.x, ev.y - 62, COLORS.cyan);
          else if (ev.kind === 'grumpy_ojisan') spawnSpeechBubble(vfx, '邪魔だ!!', ev.x, ev.y - 60, COLORS.magenta);
          else if (ev.kind === 'shoulder_checker') spawnSpeechBubble(vfx, '让开点!!', ev.x, ev.y - 58, COLORS.yellow);
          else if (ev.kind === 'boss_umbrella_ronin') spawnSpeechBubble(vfx, '暴雨居合!!', ev.x, ev.y - 76, COLORS.cyan);
          else if (ev.kind === 'boss_drunk_chief') spawnSpeechBubble(vfx, '再来一杯!!', ev.x, ev.y - 76, COLORS.magenta);
          else if (ev.kind === 'boss_champagne_king') spawnSpeechBubble(vfx, '今晚终电我包场!!', ev.x, ev.y - 84, COLORS.yellow);
          else if (ev.kind === 'boss_luggage_tower') spawnSpeechBubble(vfx, '别挡路!!', ev.x, ev.y - 106, COLORS.magenta);
        }
        break;
      }

      case 'parry_stance': {
        audio.playParryStance();
        vfx.rings.push({
          x: ev.x,
          y: ev.y,
          r: T.PLAYER_RADIUS + 4,
          maxR: T.PARRY_RADIUS,
          color: COLORS.cyan,
          lineWidth: 4,
          life: 0.14,
          maxLife: 0.14,
        });
        break;
      }

      case 'parry_success': {
        audio.playParrySuccess();
        triggerHitstop(vfx, T.HITSTOP_PARRY_MS);
        triggerShake(vfx, T.SHAKE_PARRY_PX, ev.dirX, ev.dirY);
        triggerZoomPunch(vfx, 0.058, ev.x, ev.y);
        vfx.invertFrames = 2; // 2-frame hard invert flash!
        spawnBlackFlash(vfx, ev.x, ev.y - 18, COLORS.cyan, 6, 124);
        triggerMangaPanel(vfx, 'parry_eye', '見切った!!', '完美当身 · 看穿破绽!!', COLORS.yellow, true);
        addFloorDecal(vfx, {
          kind: 'ink_splat',
          x: ev.x,
          y: ev.y,
          r: 34,
          angle: Math.atan2(ev.dirY || 0, ev.dirX || 1),
          seed: Math.random() * 10,
        });
        vfx.starbursts.push({
          x: ev.x,
          y: ev.y,
          radius: 108,
          life: 0.24,
          maxLife: 0.24,
          color: COLORS.yellow,
        });
        vfx.rings.push({
          x: ev.x,
          y: ev.y,
          r: 18,
          maxR: 118,
          color: COLORS.yellow,
          lineWidth: 7.5,
          life: 0.22,
          maxLife: 0.22,
        });
        spawnSparks(vfx, ev.x, ev.y, 18, COLORS.yellow, ev.dirX, ev.dirY, Math.PI * 2, 220, 560);
        spawnPolyBurst(vfx, ev.x, ev.y, 92, [COLORS.yellow, COLORS.cyan, COLORS.magenta], 7);
        spawnComicText(vfx, 'カキンッ!!', ev.x, ev.y - 30, COLORS.yellow, 1.5);
        break;
      }

      case 'grab_pickup': {
        audio.playGrabPickup();
        vfx.rings.push({
          x: ev.x,
          y: ev.y,
          r: 12,
          maxR: 46,
          color: COLORS.yellow,
          lineWidth: 4,
          life: 0.16,
          maxLife: 0.16,
        });
        spawnSparks(vfx, ev.x, ev.y, 7, COLORS.yellow, 0, -1, Math.PI * 2, 100, 240);
        spawnComicText(vfx, 'ガシッ!', ev.x, ev.y - 24, COLORS.yellow, 1.0);
        break;
      }

      case 'grab_throw': {
        audio.playGrabThrow();
        triggerHitstop(vfx, 35);
        triggerShake(vfx, T.SHAKE_LIGHT_PX + 2, ev.dirX, ev.dirY);
        spawnSparks(vfx, ev.x, ev.y, 12, COLORS.white, ev.dirX, ev.dirY, 1.0, 220, 460);
        spawnComicText(vfx, 'オリャッ!!', ev.x, ev.y - 22, COLORS.cyan, 1.15);
        break;
      }

      case 'wall_splat': {
        audio.playWallSplat();
        triggerShake(vfx, T.SHAKE_WALL_PX, -ev.nx, -ev.ny);
        spawnDustPuffs(vfx, ev.x, ev.y, ev.nx, ev.ny, 7);
        spawnSparks(vfx, ev.x, ev.y, 14, COLORS.magenta, ev.nx, ev.ny, 1.5, 160, 420);
        spawnBlackFlash(vfx, ev.x, ev.y - 12, COLORS.magenta, 4, 86);
        triggerMangaPanel(vfx, 'wall_impact', 'ドゴォッ!!', '壁咚撞墙 · 晕眩!!', COLORS.magenta, false);
        vfx.rings.push({
          x: ev.x,
          y: ev.y,
          r: 10,
          maxR: 64,
          color: COLORS.magenta,
          lineWidth: 5.5,
          life: 0.18,
          maxLife: 0.18,
        });
        addFloorDecal(vfx, {
          kind: 'crack',
          x: ev.x + ev.nx * 10,
          y: ev.y + ev.ny * 10,
          r: 44 + Math.random() * 14,
          angle: Math.atan2(ev.ny, ev.nx),
          seed: Math.random() * 10,
        });
        addFloorDecal(vfx, {
          kind: 'ink_splat',
          x: ev.x + ev.nx * 18,
          y: ev.y + ev.ny * 14,
          r: 30,
          angle: Math.atan2(ev.ny, ev.nx),
          seed: Math.random() * 10,
        });
        addBorderCrack(vfx, ev.x, ev.y);
        spawnComicText(vfx, 'ドゴォッ!!', ev.x + ev.nx * 24, ev.y + ev.ny * 18, COLORS.magenta, 1.32);
        break;
      }

      case 'wall_bonk': {
        audio.playWallSplat();
        triggerShake(vfx, 3, -ev.nx, -ev.ny);
        spawnSparks(vfx, ev.x, ev.y, 6, COLORS.yellow, ev.nx, ev.ny, 1.4, 100, 220);
        spawnComicText(vfx, 'ゴンッ', ev.x + ev.nx * 16, ev.y + ev.ny * 16, COLORS.yellow, 0.88);
        break;
      }

      case 'brawl_merge': {
        audio.playBrawlMerge(ev.count);
        triggerHitstop(vfx, 44 + ev.count * 12);
        triggerShake(vfx, 6 + ev.count * 1.8, ev.dirX, ev.dirY);
        triggerZoomPunch(vfx, 0.025 + ev.count * 0.008, ev.x, ev.y);
        spawnDustPuffs(vfx, ev.x, ev.y, ev.dirX, ev.dirY, 7 + ev.count * 2, '#FAF8F2');
        spawnSparks(vfx, ev.x, ev.y, 10 + ev.count * 4, ev.count >= 4 ? COLORS.yellow : '#090A0D', ev.dirX, ev.dirY, Math.PI * 2, 160, 440);
        if (ev.count >= 3) {
          spawnBlackFlash(vfx, ev.x, ev.y - 16, ev.count >= 4 ? COLORS.yellow : COLORS.magenta, 5, 96);
        }
        vfx.rings.push({
          x: ev.x,
          y: ev.y,
          r: 18,
          maxR: 62 + ev.count * 14,
          color: ev.count >= 4 ? COLORS.yellow : COLORS.magenta,
          lineWidth: 6,
          life: 0.2,
          maxLife: 0.2,
        });
        const label = ev.count >= 4 ? '×4 满员球!!' : ev.count === 3 ? '×3 滚球!' : '×2 串烧!';
        spawnComicText(vfx, label, ev.x, ev.y - 46, ev.count >= 4 ? COLORS.yellow : COLORS.cyan, 0.96 + ev.count * 0.06);
        if (ev.count >= 3) {
          triggerRadioPanel(
            vfx,
            audio,
            'shock',
            [
              `「${ev.count} 个人揉成一团了啊喂!!」`,
              `「快快快，趁没散架赶紧塞进去!!」`,
            ],
            '站长无线电',
            ev.count >= 4
          );
        }
        break;
      }

      case 'shunpo_strike': {
        audio.playShunpoStrike();
        triggerHitstop(vfx, 98);
        triggerShake(vfx, 13, ev.dirX, ev.dirY);
        triggerZoomPunch(vfx, 0.06, ev.targetX, ev.targetY);
        vfx.invertFrames = 2;
        spawnBlackFlash(vfx, ev.targetX, ev.targetY - 18, COLORS.cyan, 7, 140);
        spawnBlackFlash(vfx, ev.targetX, ev.targetY - 18, COLORS.magenta, 4, 110);
        triggerMangaPanel(vfx, 'shunpo_eye', '瞬步押込!!', '绝闪拍点 · 背后绝杀!!', COLORS.cyan, true);

        vfx.shunpoTrails.push({
          fromX: ev.fromX,
          fromY: ev.fromY - 22,
          toX: ev.toX,
          toY: ev.toY - 22,
          life: 0.28,
          maxLife: 0.28,
        });
        const faceX = ev.dirX < -0.05 ? -1 : 1;
        for (let k = 0; k < 3; k++) {
          const frac = (k + 0.5) / 3;
          vfx.afterimages.push({
            x: ev.fromX + (ev.toX - ev.fromX) * frac,
            y: ev.fromY + (ev.toY - ev.fromY) * frac,
            faceX,
            r: T.PLAYER_RADIUS,
            color: k === 1 ? COLORS.cyan : '#090A0D',
            life: 0.24,
            maxLife: 0.24,
          });
        }
        vfx.slashArcs.push({
          x: ev.targetX,
          y: ev.targetY,
          angle: Math.atan2(ev.dirY, ev.dirX),
          radius: 96,
          arcSpan: 2.5,
          color: '#090A0D',
          coreColor: COLORS.cyan,
          colorRush: true,
          life: 0.24,
          maxLife: 0.24,
          flip: 1,
          heavy: true,
        });
        addFloorDecal(vfx, {
          kind: 'crack',
          x: ev.targetX,
          y: ev.targetY,
          r: 48,
          angle: Math.atan2(ev.dirY, ev.dirX),
          seed: Math.random() * 10,
        });
        spawnPolyBurst(vfx, ev.targetX, ev.targetY - 16, 105, [COLORS.cyan, COLORS.magenta, COLORS.yellow, '#090A0D'], 9);
        break;
      }

      case 'shunpo_miss': {
        spawnComicText(
          vfx,
          ev.late ? '过晚!' : '过早!',
          ev.x,
          ev.y - 34,
          ev.late ? '#FF8B5E' : '#D6D9E2',
          0.88
        );
        break;
      }

      case 'human_shield_block': {
        audio.playHeavyHit();
        triggerHitstop(vfx, 58);
        triggerShake(vfx, 7, ev.dirX || 1, ev.dirY || 0);
        spawnSparks(vfx, ev.x, ev.y, 12, '#090A0D', ev.dirX || 1, ev.dirY || 0, 1.8, 160, 420);
        spawnSparks(vfx, ev.x, ev.y, 8, COLORS.yellow, ev.dirX || 1, ev.dirY || 0, 1.5, 180, 460);
        spawnComicText(vfx, '肉盾代吃!!', ev.x, ev.y - 34, COLORS.yellow, 1.15);
        spawnSpeechBubble(vfx, '救命!!焦了!!', ev.x, ev.y - 54, COLORS.magenta);
        break;
      }

      case 'caffeine_shield_block': {
        audio.playParrySuccess();
        triggerHitstop(vfx, 52);
        triggerShake(vfx, 6, 0, -1);
        vfx.rings.push({
          x: ev.x,
          y: ev.y,
          r: 18,
          maxR: 84,
          color: COLORS.cyan,
          lineWidth: 6,
          life: 0.22,
          maxLife: 0.22,
        });
        spawnComicText(vfx, '☕ 咖啡因护盾!!', ev.x, ev.y - 36, COLORS.cyan, 1.08);
        break;
      }

      case 'human_armor_break': {
        audio.playHeavyHit();
        triggerHitstop(vfx, 56);
        triggerShake(vfx, 8, ev.dirX || 1, ev.dirY || 0);
        spawnArmorShards(vfx, ev.x, ev.y, 7, COLORS.yellow, COLORS.cyan);
        spawnSparks(vfx, ev.x, ev.y, 14, COLORS.cyan, ev.dirX || 1, ev.dirY || 0, 1.7, 200, 520);
        spawnComicText(vfx, '人肉破甲!! +¥30万', ev.x, ev.y - 38, COLORS.cyan, 1.15);
        break;
      }

      case 'slam_dunk_door': {
        audio.playDoorKO();
        triggerHitstop(vfx, 115);
        triggerShake(vfx, 12, ev.dirX || 1, 0);
        vfx.flashColor = COLORS.yellow;
        vfx.flashAlpha = 0.22;
        spawnComicText(vfx, '暴扣!! 200% SLAM DUNK!!', ev.x - (ev.dirX > 0 ? 110 : -110), ev.y - 30, COLORS.yellow, 1.32);
        break;
      }

      case 'coffee_heal': {
        audio.playDraftPick();
        spawnSparks(vfx, ev.x, ev.y, 8, '#2EE58D', 0, -1, 1.4, 90, 220);
        spawnComicText(vfx, '☕ 热饮续命 +1HP', ev.x, ev.y - 34, '#2EE58D', 1.02);
        break;
      }

      case 'coffee_shield': {
        audio.playDraftPick();
        spawnSparks(vfx, ev.x, ev.y, 8, COLORS.cyan, 0, -1, 1.4, 90, 220);
        spawnComicText(vfx, '🛡 咖啡因护盾 +1', ev.x, ev.y - 34, COLORS.cyan, 1.04);
        break;
      }

      case 'weather_callout': {
        spawnComicText(vfx, ev.text || '天气触发!!', ev.x, ev.y - 32, ev.color || COLORS.yellow, 1.04);
        break;
      }

      case 'hakone_route_unlocked': {
        audio.playUltCutin();
        triggerHitstop(vfx, 90);
        triggerShake(vfx, 11, -1, 0);
        vfx.flashColor = '#FF7A00';
        vfx.flashAlpha = 0.28;
        spawnComicText(vfx, '♨ 强行西行!! 改道箱根秘汤篇!!', 460, 250, '#FFD21E', 1.32);
        triggerRadioPanel(
          vfx,
          'panic',
          '喂!! 那是去箱根的下行车!!',
          '你居然把一车社畜往温泉乡塞啊?!',
          audio
        );
        break;
      }

      case 'chain_hit': {
        audio.playChainHit(ev.combo);
        triggerHitstop(vfx, 28);
        triggerShake(vfx, 5, ev.dirX, ev.dirY);
        spawnSparks(vfx, ev.x, ev.y, 10, COLORS.yellow, ev.dirX, ev.dirY, 1.6, 180, 420);
        spawnComicText(vfx, 'ガツン!', ev.x, ev.y - 18, COLORS.yellow, 0.95);
        break;
      }

      case 'crate_fuse': {
        audio.playCrateFuse();
        break;
      }

      case 'crate_explode': {
        audio.playCrateExplode();
        triggerHitstop(vfx, T.HITSTOP_CRATE_MS);
        triggerShake(vfx, T.SHAKE_CRATE_PX, ev.dirX || 0, ev.dirY || -1);
        vfx.flashColor = COLORS.yellow;
        vfx.flashAlpha = 0.22;

        // Cross + radial blast shards
        vfx.rings.push({
          x: ev.x,
          y: ev.y,
          r: 22,
          maxR: ev.radius,
          color: COLORS.yellow,
          lineWidth: 9,
          life: 0.24,
          maxLife: 0.24,
        });
        vfx.starbursts.push({
          x: ev.x,
          y: ev.y,
          radius: ev.radius * 0.92,
          life: 0.22,
          maxLife: 0.22,
          color: COLORS.magenta,
        });
        spawnSparks(vfx, ev.x, ev.y, 20, COLORS.yellow, 0, 0, Math.PI * 2, 180, 520);
        spawnSparks(vfx, ev.x, ev.y, 14, COLORS.white, 0, 0, Math.PI * 2, 120, 360);
        spawnPolyBurst(vfx, ev.x, ev.y, ev.radius * 0.85, [COLORS.magenta, COLORS.yellow, COLORS.cyan, COLORS.white], 9);

        // Permanent battle-damaged manga crater + yellow-white beer foam & crate shards decal
        spawnBlackFlash(vfx, ev.x, ev.y, COLORS.yellow, 5, ev.radius * 0.92);
        addFloorDecal(vfx, {
          kind: 'crack',
          x: ev.x,
          y: ev.y,
          r: 56 + Math.random() * 14,
          angle: Math.random() * Math.PI * 2,
          seed: Math.random() * 10,
        });
        addFloorDecal(vfx, {
          kind: 'foam',
          x: ev.x,
          y: ev.y,
          r: 56 + Math.random() * 14,
          seed: Math.random() * 10,
        });

        spawnComicText(vfx, 'ガシャン!!', ev.x, ev.y - 24, COLORS.yellow, 1.48);
        break;
      }

      case 'door_ko': {
        audio.playDoorKO();
        triggerHitstop(vfx, T.HITSTOP_DOOR_KO_MS);
        triggerShake(vfx, T.SHAKE_DOOR_KO_PX, 1, 0);
        triggerZoomPunch(vfx, 0.048, ev.x - 40, ev.y);
        vfx.doorSlamTimer = 0.38;
        vfx.doorSlamY = ev.y;
        vfx.flashColor = COLORS.cyan;
        vfx.flashAlpha = 0.14;
        spawnBlackFlash(vfx, ev.x - 12, ev.y, COLORS.cyan, 5, 108);
        triggerMangaPanel(vfx, 'door_clamp', '押込完了!!', '强行塞门 · 关门夹杀!!', COLORS.cyan, false);

        // Add squished manga passenger face(s) pressed against the train window!
        const bayIdx = ev.y < 260 ? 0 : ev.y < 430 ? 1 : 2;
        const kinds = ev.ballKinds && ev.ballKinds.length > 0 ? ev.ballKinds : [ev.kind || 'phone_walker'];
        for (let k = 0; k < kinds.length; k++) {
          vfx.squishedPassengers.push({
            bayIndex: (bayIdx + k) % 3,
            slot: (vfx.squishedPassengers.length * 37) % 100,
            isMidBoss: Boolean(ev.isMidBoss),
            isBoss: Boolean(ev.isBoss),
            kind: kinds[k],
            popTimer: 0.34,
          });
        }
        while (vfx.squishedPassengers.length > 12) {
          vfx.squishedPassengers.shift();
        }

        const bCount = ev.ballCount || 1;
        if (bCount >= 2) {
          triggerMangaPanel(vfx, 'door_clamp', `${bCount}連押込!!`, '人肉巨球 · 一击灌门!!', COLORS.yellow, true);
        }
        const leftSide = Boolean(ev.leftSide);
        const sparkDir = leftSide ? 1 : -1;
        const textX = leftSide ? ev.x + 115 : ev.x - 94;
        const sfxX = leftSide ? ev.x + 74 : ev.x - 64;
        spawnSparks(vfx, ev.x + sparkDir * 6, ev.y, 14 + bCount * 4, COLORS.cyan, sparkDir, 0, 2.2, 180, 460);
        spawnSparks(vfx, ev.x + sparkDir * 6, ev.y, 10 + bCount * 3, COLORS.yellow, sparkDir, 0, 2.2, 140, 380);
        spawnPolyBurst(vfx, ev.x + sparkDir * 16, ev.y, 76 + bCount * 16, [COLORS.cyan, COLORS.yellow, COLORS.magenta], 7 + bCount);
        spawnComicText(
          vfx,
          bCount >= 2 ? `一撃満員・${bCount}連押込!!` : '塞门成功!!',
          textX,
          ev.y - 14,
          bCount >= 2 ? COLORS.yellow : COLORS.cyan,
          bCount >= 2 ? 1.54 : 1.32
        );
        spawnComicText(vfx, 'バタン!', sfxX, ev.y + 20, COLORS.yellow, 0.96);
        if (ev.isBoss) {
          audio.playBossFinisher();
          triggerHitstop(vfx, 130);
          vfx.slowMoTimer = 0.85;
          triggerZoomPunch(vfx, 0.14, leftSide ? ev.x + 60 : ev.x - 60, ev.y);
          vfx.invertFrames = 3;
          vfx.bossKoGhost = {
            x: leftSide ? ev.x + 18 : ev.x - 18,
            y: ev.y,
            z: 24,
            vx: leftSide ? -140 : 140,
            vy: -40,
            vz: 160,
            rot: 0,
            spin: leftSide ? -7.5 : 7.5,
            kind: ev.kind || 'boss_luggage_tower',
            isUmbrellaBoss: ev.kind === 'boss_umbrella_ronin',
            isChampagneBoss: ev.kind === 'boss_champagne_king',
            isEkidenBoss: ev.kind === 'boss_ekiden_captain',
            isOkamiBoss: ev.kind === 'boss_onsen_okami',
            isMidBoss: Boolean(ev.isMidBoss),
            life: 1.05,
            maxLife: 1.05,
          };
          vfx.finisherBanner = {
            title: '押込完封!!',
            sub:
              ev.kind === 'boss_umbrella_ronin'
                ? '暴雨巨伞剑豪 · 强制关门塞入!!'
                : ev.kind === 'boss_drunk_chief'
                ? '末班醉酒课长 · 强制关门塞入!!'
                : ev.kind === 'boss_champagne_king'
                ? '歌舞伎町香槟塔夜王 · 强行塞进终电!!'
                : ev.kind === 'boss_ekiden_captain'
                ? '箱根驿传铁脚团长 · 强行塞进左门!!'
                : ev.kind === 'boss_onsen_okami'
                ? '大涌谷秘汤浮世绘番长 · 连人带澡盆塞入终电!!'
                : '黄金周返乡巨汉 · 终电完封!!',
            timer: 1.25,
            duration: 1.25,
            accent: COLORS.cyan,
          };
        }
        break;
      }

      case 'train_dispatch': {
        // 200% FULL CRAMMED TRAIN DISPATCH -> SHATTER INTO PROMARE COLOR CLASH!!
        audio.playUltCutin();
        triggerHitstop(vfx, ev.clutch ? 120 : 105);
        triggerShake(vfx, ev.clutch ? 16 : 14, 0, -1);
        triggerZoomPunch(vfx, ev.clutch ? 0.075 : 0.068, T.DOOR_ZONE_X - 80, T.WORLD_H * 0.5);
        vfx.invertFrames = 2;
        vfx.doorSlamTimer = 0.7;
        vfx.flashColor = ev.clutch ? COLORS.yellow : COLORS.magenta;
        vfx.flashAlpha = 0.24;
        spawnBlackFlash(vfx, T.DOOR_ZONE_X - 42, T.WORLD_H * 0.5, ev.clutch ? COLORS.yellow : COLORS.magenta, 7, 175);
        triggerMangaPanel(
          vfx,
          'color_clash',
          ev.clutch ? '压哨准点!!' : '200% 発車!!',
          ev.clutch ? `定刻ギリギリ · ${(ev.rushSec || 8).toFixed(0)}s 超爆发!!` : '彩页爆发 · COLOR CLASH!!',
          ev.clutch ? COLORS.yellow : COLORS.magenta,
          true
        );

        spawnPolyBurst(vfx, T.DOOR_ZONE_X - 45, T.WORLD_H * 0.5, 130, [COLORS.cyan, COLORS.magenta, COLORS.yellow, COLORS.white], 12);
        spawnSparks(vfx, T.DOOR_ZONE_X - 24, T.WORLD_H * 0.5, 28, COLORS.yellow, -1, 0, 2.5, 200, 620);
        spawnComicText(
          vfx,
          ev.clutch ? `★ 压哨准点 · 第${ev.count}列发车!! ★` : `满员200% · 第${ev.count}列准点发车!!`,
          T.WORLD_W * 0.5,
          180,
          COLORS.yellow,
          1.34
        );
        spawnComicText(
          vfx,
          `★ 彩页爆发 ${(ev.rushSec || 6.5).toFixed(1)}s!! ★`,
          T.WORLD_W * 0.5,
          218,
          COLORS.magenta,
          1.22
        );
        if (ev.clutch) {
          triggerRadioPanel(
            vfx,
            audio,
            'hype',
            [
              '「压哨准点!! 明儿给你加五十块时薪!!」',
              '「门合上了!! 零秒误差，干得漂亮!!」',
            ],
            '站长无线电 · 准点发车',
            true
          );
        }
        break;
      }

      case 'departure_bell': {
        audio.playDepartureBell();
        spawnComicText(vfx, '♪ 発車铃响 · 最后5秒压哨!!', T.DOOR_ZONE_X - 180, 126, COLORS.yellow, 1.05);
        break;
      }

      case 'train_delay': {
        audio.playDelayBuzzer();
        triggerShake(vfx, 8, -1, 0);
        vfx.flashColor = COLORS.magenta;
        vfx.flashAlpha = 0.2;
        spawnComicText(vfx, `遅延 +${ev.count}分!! 列车晚点驶离`, T.WORLD_W * 0.5, 185, COLORS.magenta, 1.24);
        triggerRadioPanel(
          vfx,
          audio,
          'panic',
          [
            '「晚点了!! 本部电话响个没完啊!!」',
            '「延迟加一分……明天又要写检讨了。」',
          ],
          '站长无线电 · 晚点警报',
          true
        );
        break;
      }

      case 'train_car_start': {
        audio.playUltCutin();
        vfx.decals.length = 0;
        vfx.borderCracks.length = 0;
        triggerStageTransition(vfx, 'to_train');
        const subMap = {
          fare_dodger: '「抓到那个逃票的，多给你批一张条!!」',
          drunk_party: '「这帮忘年会醉鬼把过道全堵死了!!」',
          tunnel_blackout: '「进隧道停电了，留神暗处!!」',
          pinball_brake: '「抓稳扶手，这趟车刹车不太灵!!」',
        };
        triggerRadioPanel(
          vfx,
          audio,
          'warn',
          subMap[ev.eventId] || '「发车了!! 抓稳扶手准备急刹!!」',
          '乘务无线电 · 车厢突围',
          true
        );
        break;
      }

      case 'train_brake_warn': {
        audio.playExpressWhistle();
        const rev = (ev.dir || 1) < 0;
        triggerRadioPanel(
          vfx,
          audio,
          'warn',
          rev ? '「⚠ 急加速反冲!! 站稳!!」' : '「⚠ 急刹车!! 顺势往右踹!!」',
          '乘务广播',
          true
        );
        break;
      }

      case 'train_brake_active': {
        audio.playBrakeScreech();
        const dir = ev.dir || 1;
        triggerShake(vfx, 12, dir, 0);
        spawnDustPuffs(vfx, dir > 0 ? 260 : 680, 342, dir, 0, 10, COLORS.yellow);
        spawnSparks(vfx, 220, 184, 14, COLORS.yellow, dir, 0.2, 0.8, 260, 620);
        spawnSparks(vfx, 220, 500, 14, COLORS.yellow, dir, -0.2, 0.8, 260, 620);
        spawnComicText(
          vfx,
          dir < 0 ? 'ギュゥゥッ!! 反向急加速!!' : 'キィィィッ!! 急ブレーキ!!',
          T.WORLD_W * 0.5,
          215,
          dir < 0 ? '#22D98A' : COLORS.yellow,
          1.28
        );
        break;
      }

      case 'luggage_rack_drop': {
        audio.playShieldBlock();
        spawnComicText(vfx, '行李架震落!!', T.WORLD_W * 0.5, 250, COLORS.yellow, 0.95);
        break;
      }

      case 'car_window_crack': {
        audio.playGlassShatter();
        spawnSparks(vfx, ev.x, ev.y, 12, COLORS.cyan, 0, 0, Math.PI * 2, 120, 320);
        spawnComicText(vfx, 'パリン! 车窗+¥4万', ev.x, ev.y - 16, COLORS.cyan, 0.95);
        break;
      }

      case 'pinball_pole_hit': {
        audio.playParrySuccess();
        triggerShake(vfx, 7, 1, 0);
        vfx.rings.push({
          x: ev.x,
          y: ev.y,
          r: 14,
          maxR: 72,
          color: '#22D98A',
          lineWidth: 6,
          life: 0.2,
          maxLife: 0.2,
        });
        spawnSparks(vfx, ev.x, ev.y - 20, 16, COLORS.yellow, 0, 0, Math.PI * 2, 180, 440);
        spawnComicText(vfx, 'DING!! ×1.35', ev.x, ev.y - 46, '#22D98A', 1.12);
        break;
      }

      case 'golden_dodger_caught': {
        audio.playBossFinisher();
        triggerHitstop(vfx, 120);
        triggerShake(vfx, 12, 1, 0);
        vfx.flashColor = COLORS.yellow;
        vfx.flashAlpha = 0.32;
        spawnPolyBurst(vfx, ev.x - 24, ev.y, 120, [COLORS.yellow, '#FFFFFF', COLORS.cyan], 12);
        spawnComicText(vfx, '🎫 捕获逃票客!! 免费批条+满气!!', T.WORLD_W * 0.5, 235, COLORS.yellow, 1.38);
        triggerRadioPanel(
          vfx,
          audio,
          'hype',
          [
            '「抓到逃票的了!! 多给你批一张条!!」',
            '「总算逮住这小子了!! 额外赏你一张批条!!」',
          ],
          '站长无线电',
          true
        );
        break;
      }

      case 'just_dodge': {
        audio.playParrySuccess();
        triggerHitstop(vfx, 55);
        vfx.flashColor = COLORS.cyan;
        vfx.flashAlpha = 0.16;
        vfx.rings.push({
          x: ev.x,
          y: ev.y,
          r: 18,
          maxR: 135,
          color: COLORS.cyan,
          lineWidth: 7,
          life: 0.26,
          maxLife: 0.26,
        });
        spawnSparks(vfx, ev.x, ev.y - 14, 16, COLORS.cyan, 0, 0, Math.PI * 2, 160, 380);
        spawnComicText(vfx, '擦身極意!!', ev.x, ev.y - 42, COLORS.cyan, 1.25);
        break;
      }

      case 'barehand_catch': {
        audio.playParrySuccess();
        triggerHitstop(vfx, 75);
        triggerShake(vfx, 9, ev.dirX || 1, ev.dirY || 0);
        spawnPolyBurst(vfx, ev.x, ev.y, 76, ['#22D98A', COLORS.yellow, COLORS.cyan], 7);
        spawnComicText(vfx, '空手接白刃!!', ev.x, ev.y - 36, '#22D98A', 1.22);
        triggerRadioPanel(
          vfx,
          audio,
          'shock',
          '「空手接住砸回去了?! 你小子以前练过吧!!」',
          '站长无线电',
          false
        );
        break;
      }

      case 'wall_slam_wave': {
        audio.playHeavyHit();
        vfx.rings.push({
          x: ev.x,
          y: ev.y,
          r: 18,
          maxR: 125,
          color: COLORS.yellow,
          lineWidth: 6,
          life: 0.22,
          maxLife: 0.22,
        });
        spawnComicText(vfx, '霸王壁咚!!', ev.x, ev.y - 34, COLORS.yellow, 1.15);
        break;
      }

      case 'bill_talisman_cast': {
        audio.playGlassShatter();
        spawnSparks(vfx, ev.x, ev.y - 16, 10, COLORS.yellow, 0, 0, Math.PI * 2, 120, 280);
        spawnComicText(vfx, `索赔符 ×${ev.count || 1}!`, ev.x, ev.y - 46, COLORS.yellow, 0.96);
        break;
      }

      case 'shard_burst': {
        audio.playGlassShatter();
        spawnSparks(vfx, ev.x, ev.y - 10, 14, COLORS.cyan, 0, 0, Math.PI * 2, 160, 420);
        vfx.rings.push({
          x: ev.x,
          y: ev.y,
          r: 12,
          maxR: 84,
          color: COLORS.cyan,
          lineWidth: 4.5,
          life: 0.18,
          maxLife: 0.18,
        });
        break;
      }

      case 'clash_dynamo_arc': {
        vfx.rings.push({
          x: ev.x,
          y: ev.y,
          r: 14,
          maxR: 96,
          color: COLORS.cyan,
          lineWidth: 4,
          life: 0.16,
          maxLife: 0.16,
        });
        spawnSparks(vfx, ev.x, ev.y - 12, 8, COLORS.magenta, 0, 0, Math.PI * 2, 140, 320);
        break;
      }

      case 'gangway_ko': {
        audio.playDoorKO();
        triggerHitstop(vfx, 85);
        triggerShake(vfx, 10, 1, 0);
        triggerZoomPunch(vfx, 0.045, ev.x - 40, ev.y);
        spawnBlackFlash(vfx, ev.x - 16, ev.y, COLORS.cyan, 5, 110);
        spawnPolyBurst(vfx, ev.x - 16, ev.y, 82, [COLORS.cyan, COLORS.yellow, COLORS.magenta], 7);
        const bc = ev.ballCount || 1;
        spawnComicText(
          vfx,
          bc >= 2 ? `贯通门 · ${bc}连踹飞!!` : '踹飞下节车厢!!',
          ev.x - 110,
          ev.y - 12,
          COLORS.cyan,
          bc >= 2 ? 1.35 : 1.15
        );
        break;
      }

      case 'train_car_arrive': {
        audio.playStationClear();
        triggerStageTransition(vfx, 'to_station');
        break;
      }

      case 'express_warn': {
        audio.playExpressWhistle();
        spawnComicText(vfx, '⚠ 特急列车高速通过 · 注意吸风!!', T.DOOR_ZONE_X - 210, 152, COLORS.yellow, 1.1);
        break;
      }

      case 'express_pass': {
        audio.playExpressWhoosh();
        triggerShake(vfx, 10, 1, -0.3);
        spawnDustPuffs(vfx, T.DOOR_ZONE_X - 60, T.WORLD_H * 0.5, 1, -0.5, 10, '#FAF8F2');
        break;
      }

      case 'lightning_flash': {
        vfx.invertFrames = 2;
        vfx.flashColor = COLORS.white;
        vfx.flashAlpha = 0.24;
        break;
      }

      case 'lightning_strike': {
        audio.playCrateExplode();
        triggerShake(vfx, 9, 0, 1);
        vfx.flashColor = COLORS.cyan;
        vfx.flashAlpha = 0.26;
        spawnBlackFlash(vfx, ev.x, ev.y - 16, COLORS.cyan, 6, ev.r + 36);
        vfx.rings.push({
          x: ev.x,
          y: ev.y,
          r: 14,
          maxR: ev.r + 18,
          color: COLORS.cyan,
          lineWidth: 7,
          life: 0.24,
          maxLife: 0.24,
        });
        spawnSparks(vfx, ev.x, ev.y, 18, COLORS.cyan, 0, -1, Math.PI * 2, 180, 440);
        spawnComicText(vfx, '⚡ 落雷!!', ev.x, ev.y - 36, COLORS.cyan, 1.3);
        break;
      }

      case 'blackout_start': {
        audio.playBossPhase2();
        spawnComicText(vfx, '⚡ 站台跳闸 · 弹反通电!!', T.WORLD_W * 0.48, 178, COLORS.yellow, 1.15);
        break;
      }

      case 'blackout_restore': {
        audio.playShunpoStrike();
        triggerShake(vfx, 10, 1, 0);
        vfx.flashColor = COLORS.yellow;
        vfx.flashAlpha = 0.3;
        vfx.rings.push({
          x: ev.x,
          y: ev.y,
          r: 22,
          maxR: 220,
          color: COLORS.cyan,
          lineWidth: 8,
          life: 0.3,
          maxLife: 0.3,
        });
        spawnSparks(vfx, ev.x, ev.y, 24, COLORS.yellow, 0, 0, Math.PI * 2, 220, 520);
        spawnComicText(vfx, '⚡ 弹反通电!!', ev.x, ev.y - 46, COLORS.yellow, 1.4);
        break;
      }

      case 'faulty_door_bounce': {
        spawnComicText(vfx, '点検中 · 弹回!', ev.x - 54, ev.y - 12, COLORS.yellow, 0.95);
        break;
      }

      case 'enemy_ko': {
        spawnSparks(vfx, ev.x, ev.y, 16, '#090A0D', ev.dirX, ev.dirY, Math.PI * 2, 160, 420);
        addFloorDecal(vfx, {
          kind: 'crack',
          x: ev.x,
          y: ev.y,
          r: 36 + Math.random() * 12,
          angle: Math.atan2(ev.dirY || 0, ev.dirX || 1),
          seed: Math.random() * 10,
        });
        addFloorDecal(vfx, {
          kind: 'ink_splat',
          x: ev.x,
          y: ev.y,
          r: 26,
          angle: Math.atan2(ev.dirY || 0, ev.dirX || 1),
          seed: Math.random() * 10,
        });
        break;
      }

      case 'player_hurt': {
        audio.playPlayerHurt();
        triggerHitstop(vfx, 55);
        triggerShake(vfx, T.SHAKE_HURT_PX, ev.dirX, ev.dirY);
        vfx.hurtVignetteTimer = 0.28;
        vfx.flashColor = COLORS.magenta;
        vfx.flashAlpha = 0.06;
        spawnSparks(vfx, ev.x, ev.y, 10, COLORS.magenta, ev.dirX, ev.dirY, Math.PI * 2, 160, 360);
        break;
      }

      case 'shield_block': {
        audio.playShieldBlock();
        triggerHitstop(vfx, 28);
        triggerShake(vfx, 3, ev.dirX, ev.dirY);
        spawnSparks(vfx, ev.x, ev.y, 9, COLORS.cyan, -ev.dirX, -ev.dirY, 1.8, 130, 310);
        spawnComicText(vfx, 'ガキン!', ev.x, ev.y - 20, COLORS.cyan, 0.92);
        break;
      }

      case 'shield_break': {
        audio.playShieldBreak();
        triggerHitstop(vfx, 70);
        triggerShake(vfx, 9, ev.dirX, ev.dirY);
        spawnArmorShards(vfx, ev.x, ev.y, 6, COLORS.cyan, COLORS.yellow);
        vfx.rings.push({
          x: ev.x,
          y: ev.y,
          r: 14,
          maxR: 82,
          color: COLORS.yellow,
          lineWidth: 6,
          life: 0.22,
          maxLife: 0.22,
        });
        spawnSparks(vfx, ev.x, ev.y, 18, COLORS.cyan, ev.dirX, ev.dirY, Math.PI * 2, 180, 480);
        spawnComicText(vfx, '破防!!', ev.x, ev.y - 26, COLORS.yellow, 1.25);
        break;
      }

      case 'backpack_spin': {
        audio.playBackpackSpin();
        vfx.rings.push({
          x: ev.x,
          y: ev.y,
          r: 20,
          maxR: T.BACKPACK_SPINNER_SPIN_RADIUS,
          color: COLORS.magenta,
          lineWidth: 4,
          life: 0.16,
          maxLife: 0.16,
        });
        break;
      }

      case 'vending_dent': {
        audio.playVendingDent();
        triggerHitstop(vfx, 32);
        triggerShake(vfx, 4, ev.dirX, ev.dirY);
        spawnSparks(vfx, ev.x, ev.y, 8, COLORS.white, -ev.dirX, -ev.dirY, 1.6, 120, 280);
        spawnComicText(vfx, 'ベコッ!', ev.x, ev.y - 24, COLORS.white, 0.92);
        break;
      }

      case 'vending_topple': {
        audio.playVendingCrush();
        triggerHitstop(vfx, T.HITSTOP_VENDING_MS);
        triggerShake(vfx, T.SHAKE_VENDING_PX, ev.dirX, ev.dirY);
        vfx.flashColor = COLORS.cyan;
        vfx.flashAlpha = 0.2;

        // Toppled machine wreckage + scattered colorful cans decals
        addFloorDecal(vfx, {
          kind: 'vending_wreck',
          x: ev.x + ev.dirX * 36,
          y: ev.y + ev.dirY * 36,
          angle: Math.atan2(ev.dirY, ev.dirX),
        });
        addFloorDecal(vfx, {
          kind: 'can_lane',
          x: ev.x + ev.dirX * 96,
          y: ev.y + ev.dirY * 96,
          angle: Math.atan2(ev.dirY, ev.dirX),
          seed: Math.random() * 10,
        });

        spawnSparks(vfx, ev.x + ev.dirX * 30, ev.y + ev.dirY * 30, 18, COLORS.cyan, ev.dirX, ev.dirY, 1.4, 180, 500);
        spawnSparks(vfx, ev.x + ev.dirX * 30, ev.y + ev.dirY * 30, 12, COLORS.yellow, ev.dirX, ev.dirY, 1.2, 220, 540);
        spawnComicText(vfx, 'ドッゴォン!!', ev.x + ev.dirX * 42, ev.y + ev.dirY * 42 - 18, COLORS.cyan, 1.3);
        triggerRadioPanel(
          vfx,
          audio,
          'panic',
          [
            '「喂!! 那台贩卖机才刚回本啊!!」',
            '「满地易拉罐待会儿谁来扫啊!!」',
          ],
          '站长无线电',
          false
        );
        break;
      }

      case 'glass_shatter': {
        audio.playGlassShatter();
        triggerHitstop(vfx, T.HITSTOP_GLASS_MS);
        triggerShake(vfx, T.SHAKE_GLASS_PX, ev.dirX, ev.dirY);

        addFloorDecal(vfx, {
          kind: 'glass_shards',
          x: ev.x + ev.dirX * 36,
          y: ev.y + ev.dirY * 36,
          r: T.GLASS_HAZARD_RADIUS,
          seed: Math.random() * 10,
        });

        spawnSparks(vfx, ev.x, ev.y, 20, COLORS.cyan, ev.dirX, ev.dirY, 1.15, 220, 560);
        spawnSparks(vfx, ev.x, ev.y, 12, COLORS.white, ev.dirX, ev.dirY, 1.25, 180, 480);
        spawnComicText(vfx, 'パリンッ!!', ev.x, ev.y - 20, COLORS.white, 1.2);
        break;
      }

      case 'glass_step': {
        audio.playGlassStep();
        spawnSparks(vfx, ev.x, ev.y, 6, COLORS.cyan, 0, -1, Math.PI * 2, 90, 220);
        break;
      }

      case 'ult_activate': {
        audio.playUltCutin();
        vfx.ultCutinTimer = T.ULT_CUTIN_SEC;
        vfx.ultCutinJustEnded = false;
        triggerShake(vfx, T.SHAKE_ULT_PX, 1, 0);
        break;
      }

      case 'ult_hit': {
        spawnSparks(vfx, ev.x, ev.y, 12, COLORS.yellow, 1, 0, 1.2, 240, 560);
        spawnBlackFlash(vfx, ev.x, ev.y - 16, COLORS.cyan, 3, 86);
        addFloorDecal(vfx, {
          kind: 'ink_splat',
          x: ev.x + 14,
          y: ev.y,
          r: 28,
          angle: 0,
          seed: Math.random() * 10,
        });
        break;
      }

      case 'player_heal': {
        audio.playHeal();
        vfx.rings.push({
          x: ev.x,
          y: ev.y,
          r: 14,
          maxR: 64,
          color: '#34E89E',
          lineWidth: 5,
          life: 0.24,
          maxLife: 0.24,
        });
        spawnComicText(vfx, '+1 HP!', ev.x, ev.y - 28, '#34E89E', 1.15);
        break;
      }

      case 'shockwave': {
        vfx.rings.push({
          x: ev.x,
          y: ev.y,
          r: 16,
          maxR: ev.radius,
          color: COLORS.yellow,
          lineWidth: 6,
          life: 0.22,
          maxLife: 0.22,
        });
        spawnSparks(vfx, ev.x, ev.y, 10, COLORS.yellow, 0, 0, Math.PI * 2, 160, 420);
        break;
      }

      case 'mini_fizz': {
        audio.playCrateExplode();
        triggerShake(vfx, 6, 1, 0);
        vfx.rings.push({
          x: ev.x,
          y: ev.y,
          r: 12,
          maxR: ev.radius,
          color: COLORS.foam,
          lineWidth: 6,
          life: 0.2,
          maxLife: 0.2,
        });
        spawnSparks(vfx, ev.x, ev.y, 14, COLORS.yellow, 0, 0, Math.PI * 2, 140, 380);
        spawnComicText(vfx, 'シュワッ!', ev.x, ev.y - 18, COLORS.yellow, 1.0);
        break;
      }

      case 'prop_drop_land': {
        audio.playWallSplat();
        spawnSparks(vfx, ev.x, ev.y, 8, COLORS.yellow, 0, -1, Math.PI * 2, 110, 260);
        break;
      }

      case 'can_toss': {
        audio.playDash();
        spawnSparks(vfx, ev.x, ev.y - 16, 6, COLORS.magenta, ev.dirX, ev.dirY, 0.9, 140, 290);
        break;
      }

      case 'megaphone_rally': {
        audio.playBossPhase2();
        vfx.rings.push({
          x: ev.x,
          y: ev.y,
          r: 18,
          maxR: ev.radius || 245,
          color: COLORS.yellow,
          lineWidth: 6,
          life: 0.34,
          maxLife: 0.34,
        });
        spawnComicText(vfx, '📣 全员加速!!', ev.x, ev.y - 46, COLORS.yellow, 1.15);
        break;
      }

      case 'megaphone_pop': {
        audio.playGlassShatter();
        triggerShake(vfx, 7, 1, 0);
        vfx.rings.push({
          x: ev.x,
          y: ev.y,
          r: 16,
          maxR: 170,
          color: COLORS.cyan,
          lineWidth: 7,
          life: 0.28,
          maxLife: 0.28,
        });
        spawnSparks(vfx, ev.x, ev.y - 14, 16, COLORS.yellow, 0, 0, Math.PI * 2, 160, 420);
        spawnComicText(vfx, '📣 啸叫震晕!!', ev.x, ev.y - 40, COLORS.cyan, 1.25);
        break;
      }

      case 'extinguisher_launch': {
        audio.playCrateExplode();
        triggerShake(vfx, 7, ev.dirX, ev.dirY);
        spawnDustPuffs(vfx, ev.x, ev.y, -ev.dirX, -ev.dirY, 8, '#FFFFFF');
        spawnComicText(vfx, 'シューッ!! 喷射!!', ev.x, ev.y - 34, '#FFFFFF', 1.2);
        break;
      }

      case 'extinguisher_puff': {
        spawnDustPuffs(vfx, ev.x, ev.y, ev.dirX || 0, ev.dirY || 0, 4, '#FAF8F2');
        break;
      }

      case 'zero_delay_overdrive': {
        audio.playDraftPick();
        vfx.rings.push({
          x: ev.x,
          y: ev.y,
          r: 14,
          maxR: 96,
          color: COLORS.yellow,
          lineWidth: 6,
          life: 0.34,
          maxLife: 0.34,
        });
        spawnSparks(vfx, ev.x, ev.y - 18, 12, COLORS.yellow, 0, -1, Math.PI, 120, 290);
        spawnComicText(vfx, '金身过载 1.2s +22%气!!', ev.x, ev.y - 54, COLORS.yellow, 1.15);
        break;
      }

      case 'ojisan_enrage': {
        audio.playBossPhase2();
        vfx.rings.push({
          x: ev.x,
          y: ev.y,
          r: 12,
          maxR: 78,
          color: COLORS.magenta,
          lineWidth: 5,
          life: 0.28,
          maxLife: 0.28,
        });
        spawnComicText(vfx, '💢 红温反击!!', ev.x, ev.y - 54, COLORS.magenta, 1.22);
        break;
      }

      case 'camera_flash': {
        audio.playGlassShatter();
        spawnSparks(vfx, ev.x, ev.y - 24, 10, COLORS.yellow, ev.dirX, ev.dirY, 0.7, 180, 420);
        spawnComicText(vfx, 'パシャッ!!', ev.x, ev.y - 54, COLORS.cyan, 1.05);
        break;
      }

      case 'flash_reflect': {
        audio.playParrySuccess();
        triggerHitstop(vfx, 75);
        triggerShake(vfx, 9, ev.dirX, ev.dirY);
        vfx.rings.push({
          x: ev.x,
          y: ev.y,
          r: 18,
          maxR: 220,
          color: COLORS.yellow,
          lineWidth: 7,
          life: 0.32,
          maxLife: 0.32,
        });
        spawnComicText(vfx, '📸 强光反闪!! 群体致盲!!', ev.x, ev.y - 58, COLORS.yellow, 1.32);
        break;
      }

      case 'player_blinded': {
        audio.playPlayerHurt();
        triggerShake(vfx, 6, 0, -1);
        spawnComicText(vfx, '目眩!!', ev.x, ev.y - 54, COLORS.yellow, 1.15);
        break;
      }

      case 'champagne_cork_pop': {
        audio.playCrateExplode();
        spawnSparks(vfx, ev.x, ev.y - 24, 12, COLORS.yellow, 1, 0, Math.PI, 150, 380);
        spawnComicText(vfx, 'ポンッ!! 开瓶!!', ev.x, ev.y - 68, COLORS.yellow, 1.15);
        break;
      }

      case 'champagne_tier_break': {
        audio.playGlassShatter();
        triggerHitstop(vfx, 80);
        triggerShake(vfx, 11, 1, 0);
        spawnPolyBurst(vfx, ev.x, ev.y - 20, 76, [COLORS.yellow, COLORS.magenta, '#FFFFFF'], 9);
        spawnComicText(
          vfx,
          `★ 碎塔 +¥${(ev.bill || 500000).toLocaleString('en-US')}!!`,
          ev.x,
          ev.y - 74,
          COLORS.yellow,
          1.36
        );
        triggerRadioPanel(
          vfx,
          audio,
          'panic',
          [
            '「五十万一层啊!! 轻点砸行不行!!」',
            '「财务科长刚才直接昏过去了!!」',
            '「算了，这账单我干到退休都还不完……」',
          ],
          '站长无线电',
          true
        );
        break;
      }

      case 'track_switch_hint': {
        triggerRadioPanel(
          vfx,
          audio,
          'gruff',
          '「别碰左上角那个老道岔啊，砸歪了真要开去新宿的。」',
          '站长无线电',
          false
        );
        break;
      }

      case 'track_switch_hit': {
        audio.playShieldBlock();
        triggerShake(vfx, 6, ev.dirX, ev.dirY);
        spawnSparks(vfx, ev.x, ev.y, 10, COLORS.yellow, -ev.dirX, -ev.dirY, 1.2, 160, 360);
        spawnComicText(vfx, 'ガキン!! 道岔松动!', ev.x + 28, ev.y - 34, COLORS.yellow, 1.1);
        triggerRadioPanel(
          vfx,
          audio,
          'warn',
          '「喂!! 冒火花了!! 别真给砸歪了!!」',
          '站长无线电',
          true
        );
        break;
      }

      case 'boss_armor_recover': {
        audio.playBossPhase2();
        vfx.rings.push({
          x: ev.x,
          y: ev.y,
          r: 18,
          maxR: 92,
          color: COLORS.yellow,
          lineWidth: 5,
          life: 0.3,
          maxLife: 0.3,
        });
        spawnComicText(vfx, '护甲重装!!', ev.x, ev.y - 68, COLORS.yellow, 1.18);
        break;
      }

      case 'track_switch_smashed': {
        audio.playUltCutin();
        triggerHitstop(vfx, 110);
        triggerShake(vfx, 14, 1, 0);
        vfx.invertFrames = 2;
        spawnPolyBurst(vfx, ev.x, ev.y, 92, [COLORS.magenta, COLORS.yellow, COLORS.cyan], 10);
        spawnComicText(vfx, '🔀 道岔砸歪!! 改道新宿线!!', ev.x + 90, ev.y - 34, COLORS.magenta, 1.45);
        triggerMangaPanel(vfx, 'color_clash', '強制転線!!', '改道湘南新宿线 · 直冲歌舞伎町!!', COLORS.magenta, true);
        triggerRadioPanel(
          vfx,
          audio,
          'panic',
          '「完了!! 道岔砸歪了，直奔新宿歌舞伎町去了啊!!」',
          '站长无线电 · 强制改道',
          true
        );
        break;
      }

      case 'left_express_warn': {
        audio.playExpressWhistle();
        spawnComicText(vfx, '⚠ 左侧特急进站 · 塞左门双倍!!', 210, 148, COLORS.yellow, 1.12);
        break;
      }

      case 'left_express_dock': {
        audio.playStationClear();
        spawnComicText(vfx, '◀ 左侧特急停靠! 快塞人!!', 210, 180, COLORS.cyan, 1.22);
        break;
      }

      case 'left_express_depart': {
        audio.playExpressWhoosh();
        break;
      }

      case 'left_door_ko': {
        audio.playDoorKO();
        triggerHitstop(vfx, T.HITSTOP_DOOR_KO_MS);
        triggerShake(vfx, 10, -1, 0);
        vfx.flashColor = COLORS.yellow;
        vfx.flashAlpha = 0.16;
        spawnBlackFlash(vfx, ev.x + 18, ev.y, COLORS.yellow, 5, 110);
        spawnPolyBurst(vfx, ev.x + 24, ev.y, 84, [COLORS.yellow, COLORS.magenta, COLORS.cyan], 8);
        spawnComicText(vfx, `◀ 特急×2 押込完了!!`, ev.x + 115, ev.y - 14, COLORS.yellow, 1.42);
        triggerMangaPanel(vfx, 'door_clamp', '特急×2!!', '左门快车 · 双倍上车账单!!', COLORS.yellow, true);
        triggerRadioPanel(
          vfx,
          audio,
          'hype',
          [
            '「左门也塞进去了?! 特急司机在麦里骂人呢!!」',
            '「管他坐没坐错车，准点就行!!」',
          ],
          '站长无线电',
          false
        );
        break;
      }

      case 'projectile_parry': {
        audio.playChainHit(ev.combo || 1);
        spawnSparks(vfx, ev.x, ev.y, 8, COLORS.yellow, ev.dirX, ev.dirY, 1.8, 160, 380);
        break;
      }

      case 'projectile_hit': {
        audio.playProjectileHit();
        spawnSparks(vfx, ev.x, ev.y, 6, ev.kind === 'can' ? COLORS.yellow : COLORS.cyan, ev.dirX, ev.dirY, 1.4, 120, 280);
        break;
      }

      case 'palm_wave': {
        const angle = Math.atan2(ev.dirY, ev.dirX);
        vfx.slashArcs.push({
          x: ev.x + ev.dirX * 30,
          y: ev.y + ev.dirY * 30,
          angle,
          radius: ev.heavy ? 120 : 102,
          arcSpan: 1.55,
          color: ev.heavy ? COLORS.yellow : COLORS.cyan,
          life: 0.2,
          maxLife: 0.2,
          flip: 1,
          heavy: true,
        });
        spawnSparks(vfx, ev.x + ev.dirX * 36, ev.y + ev.dirY * 36, 10, COLORS.yellow, ev.dirX, ev.dirY, 1.1, 240, 520);
        break;
      }

      case 'crate_launch': {
        audio.playGrabThrow();
        triggerShake(vfx, 5, ev.dirX, ev.dirY);
        spawnSparks(vfx, ev.x, ev.y, 10, COLORS.yellow, ev.dirX, ev.dirY, 1.1, 220, 480);
        spawnComicText(vfx, '発射!!', ev.x, ev.y - 24, COLORS.yellow, 1.1);
        break;
      }

      case 'debris_scoop': {
        audio.playProjectileHit();
        spawnSparks(vfx, ev.x, ev.y, 8, COLORS.cyan, ev.dirX, ev.dirY, 1.0, 200, 420);
        break;
      }

      case 'boss_armor_hit': {
        audio.playShieldBlock();
        triggerShake(vfx, 5, ev.dirX, ev.dirY);
        spawnSparks(vfx, ev.x, ev.y, 12, COLORS.yellow, -ev.dirX, -ev.dirY, 1.6, 160, 380);
        spawnComicText(vfx, '装甲削り!', ev.x, ev.y - 44, COLORS.yellow, 0.95);
        break;
      }

      case 'boss_armor_break': {
        audio.playShieldBreak();
        triggerHitstop(vfx, 95);
        triggerShake(vfx, 12, ev.dirX, ev.dirY);
        triggerZoomPunch(vfx, 0.06, ev.x, ev.y);
        vfx.invertFrames = 2;
        spawnArmorShards(vfx, ev.x, ev.y, 10, COLORS.yellow, COLORS.cyan);
        vfx.rings.push({
          x: ev.x,
          y: ev.y,
          r: 26,
          maxR: 132,
          color: COLORS.yellow,
          lineWidth: 7,
          life: 0.26,
          maxLife: 0.26,
        });
        spawnSparks(vfx, ev.x, ev.y, 20, COLORS.yellow, 0, 0, Math.PI * 2, 200, 520);
        spawnPolyBurst(vfx, ev.x, ev.y, 108, [COLORS.yellow, COLORS.cyan, COLORS.magenta], 7);
        spawnComicText(vfx, '破甲!! 塞门良机!!', ev.x, ev.y - 52, COLORS.cyan, 1.35);
        break;
      }

      case 'boss_rearmor': {
        audio.playShieldBlock();
        vfx.rings.push({
          x: ev.x,
          y: ev.y,
          r: 82,
          maxR: 36,
          color: COLORS.yellow,
          lineWidth: 5,
          life: 0.22,
          maxLife: 0.22,
        });
        spawnComicText(vfx, '护甲重装!', ev.x, ev.y - 52, COLORS.yellow, 1.0);
        break;
      }

      case 'boss_slam': {
        audio.playBossSlam();
        triggerShake(vfx, 11, 0, 1);
        vfx.rings.push({
          x: ev.x,
          y: ev.y,
          r: 24,
          maxR: ev.radius,
          color: COLORS.magenta,
          lineWidth: 9,
          life: 0.26,
          maxLife: 0.26,
        });
        spawnSparks(vfx, ev.x, ev.y, 20, COLORS.magenta, 0, 0, Math.PI * 2, 160, 440);
        spawnComicText(vfx, 'ドズゥン!!', ev.x, ev.y - 44, COLORS.magenta, 1.3);
        break;
      }

      case 'boss_phase2': {
        audio.playBossPhase2();
        triggerHitstop(vfx, 120);
        triggerShake(vfx, 12, 1, 0);
        vfx.flashColor = COLORS.magenta;
        vfx.flashAlpha = 0.32;
        const p2Word =
          ev.kind === 'boss_umbrella_ronin'
            ? '集中豪雨!!'
            : ev.kind === 'boss_drunk_chief'
            ? '酒疯暴走!!'
            : ev.kind === 'boss_champagne_king'
            ? 'ALL CALL!! 黄金香槟塔!!'
            : '车门即将关闭!!';
        spawnComicText(vfx, p2Word, T.WORLD_W * 0.5, 220, COLORS.yellow, 1.5);
        break;
      }

      case 'boss_cart_whistle': {
        audio.playBossPhase2();
        triggerShake(vfx, 6, 1, 0);
        vfx.rings.push({
          x: ev.x,
          y: ev.y,
          r: 22,
          maxR: 118,
          color: COLORS.yellow,
          lineWidth: 6,
          life: 0.24,
          maxLife: 0.24,
        });
        spawnComicText(vfx, '失控行李车!!', ev.x, ev.y - 46, COLORS.yellow, 1.3);
        break;
      }

      case 'cart_launch': {
        audio.playDash();
        triggerShake(vfx, 5, 1, 0);
        spawnSparks(vfx, ev.x + 12, ev.y, 12, COLORS.yellow, 1, 0, 0.9, 260, 560);
        spawnComicText(vfx, 'ゴゴゴッ!!', ev.x + 70, ev.y - 14, COLORS.magenta, 1.05);
        break;
      }

      case 'boss_door_clamp': {
        audio.playBossDoorClamp();
        const leftClamp = Boolean(ev.leftSide);
        const cDir = leftClamp ? 1 : -1;
        triggerHitstop(vfx, 120);
        triggerShake(vfx, 13, -cDir, 0);
        triggerZoomPunch(vfx, 0.062, ev.x + cDir * 40, ev.y);
        vfx.doorSlamTimer = 0.5;
        vfx.flashColor = leftClamp ? COLORS.yellow : COLORS.cyan;
        vfx.flashAlpha = 0.28;
        vfx.stationDoorKOs += 1;
        if (!leftClamp) {
          vfx.squishedPassengers.push({
            bayIndex: ev.y < 260 ? 0 : ev.y < 430 ? 1 : 2,
            slot: 50,
            isMidBoss: Boolean(ev.isMidBoss),
            isBoss: true,
            kind: ev.kind || 'boss_drunk_chief',
            popTimer: 0.35,
          });
        }
        spawnSparks(vfx, ev.x + cDir * 10, ev.y, 24, COLORS.cyan, cDir, 0, 2.2, 220, 560);
        spawnSparks(vfx, ev.x + cDir * 10, ev.y, 16, COLORS.yellow, cDir, 0, 2.2, 180, 480);
        const dmgVal = ev.damage || T.BOSS_DOOR_CLAMP_DAMAGE;
        spawnComicText(
          vfx,
          leftClamp ? `急行夹门!! -${dmgVal}` : `夹门重创!! -${dmgVal}`,
          leftClamp ? ev.x + 115 : ev.x - 115,
          ev.y - 18,
          COLORS.yellow,
          1.45
        );
        break;
      }

      case 'umbrella_block': {
        audio.playUmbrellaBlock();
        triggerShake(vfx, 4, -ev.dirX, -ev.dirY);
        spawnSparks(vfx, ev.x, ev.y - 18, 12, COLORS.cyan, -ev.dirX, -ev.dirY, 1.8, 150, 360);
        spawnComicText(vfx, '☂ 伞盾弹开!', ev.x, ev.y - 44, COLORS.cyan, 0.95);
        break;
      }

      case 'umbrella_break': {
        audio.playUmbrellaBreak();
        triggerHitstop(vfx, 85);
        triggerShake(vfx, 10, ev.dirX, ev.dirY);
        vfx.rings.push({
          x: ev.x,
          y: ev.y,
          r: 18,
          maxR: 112,
          color: COLORS.cyan,
          lineWidth: 7,
          life: 0.24,
          maxLife: 0.24,
        });
        spawnSparks(vfx, ev.x, ev.y - 16, 22, COLORS.cyan, ev.dirX, ev.dirY, 2.2, 180, 480);
        spawnSparks(vfx, ev.x, ev.y - 16, 12, '#FFFFFF', 0, 0, Math.PI * 2, 140, 380);
        spawnComicText(vfx, '☂ 破伞!!', ev.x, ev.y - 48, COLORS.yellow, 1.3);
        break;
      }

      case 'water_fan': {
        audio.playWaterFan();
        spawnSparks(vfx, ev.x, ev.y - 14, 16, COLORS.cyan, 0, 0, Math.PI * 2, 180, 440);
        break;
      }

      case 'briefcase_throw': {
        audio.playBriefcaseSpin();
        spawnSparks(vfx, ev.x, ev.y - 14, 8, '#FFFFFF', ev.dirX, ev.dirY, 1.1, 140, 320);
        break;
      }

      case 'chief_papers_burst': {
        audio.playBriefcaseSpin();
        triggerShake(vfx, 7, 0, -1);
        // 22 fluttering white rectangular overtime report sheets tumbling across the platform!
        for (let k = 0; k < 22; k++) {
          const a = Math.random() * Math.PI * 2;
          const spd = 90 + Math.random() * 270;
          vfx.particles.push({
            x: ev.x + (Math.random() - 0.5) * 18,
            y: ev.y - 24 + (Math.random() - 0.5) * 16,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd - 65,
            size: 11 + Math.random() * 5,
            rot: Math.random() * Math.PI * 2,
            spin: (Math.random() - 0.5) * 14,
            color: k % 5 === 0 ? COLORS.yellow : '#FAF8F2',
            shape: 'paper',
            life: 0.72 + Math.random() * 0.45,
            maxLife: 1.15,
          });
        }
        spawnComicText(vfx, '残業書類爆発!!', ev.x, ev.y - 52, COLORS.yellow, 1.24);
        triggerRadioPanel(vfx, audio, 'panic', '「满地都是没签字的加班表啊!!」', '站长无线电 · 崩溃吐槽', false);
        break;
      }

      case 'giant_drop_crate': {
        audio.playCrateFuse();
        vfx.rings.push({
          x: ev.x,
          y: ev.y,
          r: 12,
          maxR: 62,
          color: COLORS.yellow,
          lineWidth: 5,
          life: 0.24,
          maxLife: 0.24,
        });
        spawnComicText(vfx, '行李震落!! 借刀杀怪!', ev.x, ev.y - 36, COLORS.yellow, 1.05);
        break;
      }

      case 'boss_defeat': {
        audio.playBossFinisher();
        triggerHitstop(vfx, 145);
        vfx.slowMoTimer = 0.85;
        triggerShake(vfx, 15, ev.dirX || 1, ev.dirY || 0);
        triggerZoomPunch(vfx, 0.14, ev.x, ev.y);
        vfx.invertFrames = 3;
        spawnSparks(vfx, ev.x, ev.y, 40, COLORS.yellow, 0, 0, Math.PI * 2, 200, 620);
        spawnPolyBurst(vfx, ev.x, ev.y, 142, [COLORS.yellow, COLORS.cyan, COLORS.magenta], 12);
        spawnBlackFlash(vfx, ev.x, ev.y - 24, COLORS.magenta, 7, 170);
        vfx.bossKoGhost = {
          x: ev.x,
          y: ev.y,
          z: 18,
          vx: (ev.dirX || 1) * 280,
          vy: (ev.dirY || -0.2) * 180,
          vz: 220,
          rot: 0,
          spin: (ev.dirX || 1) >= 0 ? 8.5 : -8.5,
          kind: ev.kind || 'boss_luggage_tower',
          isUmbrellaBoss: ev.kind === 'boss_umbrella_ronin',
          isChampagneBoss: ev.kind === 'boss_champagne_king',
          isEkidenBoss: ev.kind === 'boss_ekiden_captain',
          isOkamiBoss: ev.kind === 'boss_onsen_okami',
          isMidBoss: Boolean(ev.isMidBoss),
          life: 1.05,
          maxLife: 1.05,
        };
        vfx.finisherBanner = {
          title: '終電撃破!!',
          sub:
            ev.kind === 'boss_umbrella_ronin'
              ? '暴雨 · 透明巨伞剑豪 击破!!'
              : ev.kind === 'boss_drunk_chief'
              ? '暴走 · 末班醉酒课长 击退!!'
              : ev.kind === 'boss_champagne_king'
              ? '歌舞伎町 · 香槟塔夜王 破产击破!!'
              : ev.kind === 'boss_ekiden_captain'
              ? '箱根驿传 · 铁脚团长 冲线击破!!'
              : ev.kind === 'boss_onsen_okami'
              ? '大涌谷秘汤 · 浮世绘番长 破浪击破!!'
              : '暴走 · 黄金周返乡巨汉 击破!!',
          timer: 1.25,
          duration: 1.25,
          accent: COLORS.yellow,
        };
        break;
      }

      case 'tutorial_step_clear': {
        audio.playStationClear();
        triggerShake(vfx, 6, 1, 0);
        spawnComicText(vfx, '研修通过!!', T.WORLD_W * 0.5, 220, COLORS.yellow, 1.35);
        break;
      }

      case 'station_clear':
      case 'run_victory': {
        audio.playStationClear();
        vfx.flashColor = COLORS.cyan;
        vfx.flashAlpha = 0.2;
        break;
      }

      default:
        break;
    }
  }

  // Emit continuous upright dash afterimage while dashing (Black ink on daylight, Pure White in Sin City Night Branch, CMY tricolor in Color Clash!)
  if (state && state.player.action === 'dash' && Math.random() < 0.65) {
    const cmy = [COLORS.cyan, COLORS.magenta, COLORS.yellow];
    const nightBranch =
      state.mode === 'mainline' && state.route === 'shinjuku' && (state.stationIndex || 0) >= 4;
    vfx.afterimages.push({
      x: state.player.x,
      y: state.player.y,
      faceX: state.player.aimX < -0.05 ? -1 : 1,
      r: state.player.r,
      color: colorRush ? cmy[Math.floor(state.time * 40) % 3] : nightBranch ? '#FAF8F2' : '#090A0D',
      life: 0.18,
      maxLife: 0.18,
    });
  }
}

export function updateVfx(vfx, rawDt, state = null) {
  vfx.uiTime += rawDt;
  vfx.ultCutinJustEnded = false;
  vfx.bossCutinJustTriggered = false;

  if (vfx.slowMoTimer > 0) {
    vfx.slowMoTimer = Math.max(0, vfx.slowMoTimer - rawDt);
  }
  if (vfx.bossKoGhost) {
    const g = vfx.bossKoGhost;
    const gDt = vfx.slowMoTimer > 0 ? rawDt * 0.24 : rawDt;
    g.life -= rawDt;
    g.x += g.vx * gDt;
    g.y += g.vy * gDt;
    g.z = Math.max(0, g.z + g.vz * gDt);
    g.vz -= 420 * gDt;
    g.rot += g.spin * gDt;
    if (g.life <= 0) {
      vfx.bossKoGhost = null;
    }
  }
  if (vfx.finisherBanner && vfx.finisherBanner.timer > 0) {
    vfx.finisherBanner.timer = Math.max(0, vfx.finisherBanner.timer - rawDt);
    if (vfx.finisherBanner.timer === 0) {
      vfx.finisherBanner = null;
    }
  }

  if (vfx.ultCutinTimer > 0) {
    vfx.ultCutinTimer = Math.max(0, vfx.ultCutinTimer - rawDt);
    if (vfx.ultCutinTimer === 0) {
      vfx.ultCutinJustEnded = true;
    }
  }

  if (vfx.bossCutin && vfx.bossCutin.timer > 0) {
    vfx.bossCutin.timer = Math.max(0, vfx.bossCutin.timer - rawDt);
    if (vfx.bossCutin.timer === 0) {
      vfx.bossCutin = null;
    }
  }

  // Detect newly arrived Bosses & fire Trigger-style split-screen intro cut-in
  if (state && state.screen === 'playing' && !vfx.bossCutin && vfx.ultCutinTimer <= 0) {
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      if (!e.alive || !e.isBoss || vfx.seenBossIds.has(e.id)) continue;
      vfx.seenBossIds.add(e.id);
      vfx.bossCutin = {
        timer: 0.95,
        duration: 0.95,
        isMidBoss: e.isMidBoss,
        isUmbrellaBoss: Boolean(e.isUmbrellaBoss),
        isChampagneBoss: Boolean(e.isChampagneBoss),
        isEkidenBoss: Boolean(e.isEkidenBoss),
        isOkamiBoss: Boolean(e.isOkamiBoss),
        title: e.isEkidenBoss
          ? '箱根驿传 · 铁脚团长'
          : e.isOkamiBoss
          ? '大涌谷秘汤 · 浮世绘番长'
          : e.isUmbrellaBoss
          ? '暴雨 · 透明巨伞剑豪'
          : e.isChampagneBoss
          ? '歌舞伎町 · 香槟塔夜王'
          : e.isMidBoss
          ? '暴走 · 末班醉酒课长'
          : '暴走 · 黄金周返乡巨汉',
        sub: e.isEkidenBoss
          ? '箱根中 Boss // 山登り 5区 · 往路冲线'
          : e.isOkamiBoss
          ? '箱根终极 Boss // 浴巾纹身 · 极道开汤'
          : e.isUmbrellaBoss
          ? '中 Boss 1 // 透明巨伞居合'
          : e.isChampagneBoss
          ? '新宿终极 Boss // 300万黄金香槟塔'
          : e.isMidBoss
          ? '中 Boss 2 // 醉汉拦路'
          : '终极 Boss // 黄金周行李修罗',
      };
      vfx.bossCutinJustTriggered = true;
      triggerShake(vfx, 9, 1, 0);
      break;
    }
  }

  // Live Train Car Arrival / 200% Dispatch Swap / Station Departure Physics Animation!
  if (state && state.screen === 'playing') {
    if (state.stationIndex !== vfx.lastTrackedStation) {
      vfx.lastTrackedStation = state.stationIndex;
      vfx.squishedPassengers.length = 0;
      vfx.stationDoorKOs = 0;
      vfx.trainOffsetY = 540;
      vfx.trainState = 'arriving';
    }
    if (state.trainSwapTimer > 0) {
      // 1.15 -> 0.96: doors slam shut; 0.96 -> 0.52: crammed train rockets UP off-screen;
      // 0.52 -> 0.0: brand new empty train rockets IN from below!
      if (state.trainSwapTimer > 0.96) {
        vfx.trainState = 'departing';
        vfx.trainOffsetY = Math.sin(state.time * 80) * 2;
      } else if (state.trainSwapTimer > 0.52) {
        vfx.trainState = 'departing';
        const depT = clamp((0.96 - state.trainSwapTimer) / 0.44, 0, 1);
        vfx.trainOffsetY = -depT * depT * 680;
      } else {
        if (vfx.trainState !== 'arriving_swap') {
          vfx.trainState = 'arriving_swap';
          vfx.squishedPassengers.length = 0; // Fresh empty train car!
        }
        const arrT = clamp(state.trainSwapTimer / 0.52, 0, 1);
        vfx.trainOffsetY = arrT * arrT * 640;
      }
    } else if (state.mode === 'mainline' && state.stationClearTimer > 0) {
      if (vfx.trainState !== 'departing') {
        vfx.trainState = 'departing';
        vfx.doorSlamTimer = 0.9;
      }
      if (state.stationClearTimer < 1.15) {
        const depT = clamp((1.15 - state.stationClearTimer) / 0.95, 0, 1);
        vfx.trainOffsetY = -depT * depT * 680;
      }
    } else if (vfx.trainState === 'arriving' || vfx.trainState === 'arriving_swap') {
      vfx.trainOffsetY *= Math.exp(-8.5 * rawDt);
      if (Math.abs(vfx.trainOffsetY) < 1.5) {
        vfx.trainOffsetY = 0;
        vfx.trainState = 'parked';
      }
    } else {
      vfx.trainOffsetY = 0;
      vfx.trainState = 'parked';
    }
  }
  for (let i = 0; i < vfx.squishedPassengers.length; i++) {
    if (vfx.squishedPassengers[i].popTimer > 0) {
      vfx.squishedPassengers[i].popTimer = Math.max(0, vfx.squishedPassengers[i].popTimer - rawDt);
    }
  }
  tickList(vfx.speechBubbles, rawDt);

  // Smooth arcade taxi-meter rolling repair bill & combo pop scale
  if (state) {
    const diff = state.repairBillYen - vfx.displayBillYen;
    if (Math.abs(diff) < 120) {
      vfx.displayBillYen = state.repairBillYen;
    } else {
      vfx.displayBillYen += diff * Math.min(1, rawDt * 12);
    }
    if (state.comboCount > vfx.lastComboCount) {
      vfx.comboPopTimer = 0.22;
    }
    vfx.lastComboCount = state.comboCount;
    if (vfx.comboPopTimer > 0) {
      vfx.comboPopTimer = Math.max(0, vfx.comboPopTimer - rawDt);
    }
  }

  const inHitstop =
    vfx.hitstopTimer > 0 || vfx.ultCutinTimer > 0 || (vfx.bossCutin && vfx.bossCutin.timer > 0);
  if (vfx.hitstopTimer > 0 && vfx.ultCutinTimer <= 0) {
    vfx.hitstopTimer = Math.max(0, vfx.hitstopTimer - rawDt);
  }

  if (vfx.invertFrames > 0) {
    vfx.invertFrames -= 1;
  }

  if (vfx.flashAlpha > 0) {
    vfx.flashAlpha = Math.max(0, vfx.flashAlpha - rawDt * 1.9);
  }
  if (vfx.hurtVignetteTimer > 0) {
    vfx.hurtVignetteTimer = Math.max(0, vfx.hurtVignetteTimer - rawDt);
  }

  if (vfx.doorSlamTimer > 0) {
    vfx.doorSlamTimer = Math.max(0, vfx.doorSlamTimer - rawDt);
  }

  if (vfx.zoomPunch > 0.0005) {
    vfx.zoomPunch *= Math.exp(-16 * rawDt);
  } else {
    vfx.zoomPunch = 0;
  }

  // Shake updates even during hitstop (respects user Shake Scale setting!)
  const shakeScale =
    state && state.settings && typeof state.settings.shakeScale === 'number'
      ? state.settings.shakeScale
      : 1;
  if (vfx.shakeTimer > 0) {
    vfx.shakeTimer = Math.max(0, vfx.shakeTimer - rawDt);
    const ratio = vfx.shakeTimer / vfx.shakeDuration;
    const sign = Math.sin(vfx.shakeTimer * 155) >= 0 ? 1 : -1;
    const perpX = -vfx.shakeDirY;
    const perpY = vfx.shakeDirX;
    const jitter = (Math.random() - 0.5) * 0.45;
    vfx.shakeOffsetX = (vfx.shakeDirX * sign + perpX * jitter) * vfx.shakeMag * ratio * shakeScale;
    vfx.shakeOffsetY = (vfx.shakeDirY * sign + perpY * jitter) * vfx.shakeMag * ratio * shakeScale;
  } else {
    vfx.shakeOffsetX = 0;
    vfx.shakeOffsetY = 0;
    vfx.shakeMag = 0;
  }

  if (vfx.stageTransition) {
    vfx.stageTransition.timer = Math.max(0, vfx.stageTransition.timer - rawDt);
    if (vfx.stageTransition.timer <= 0) {
      vfx.stageTransition = null;
    }
  }
  if (vfx.mangaPanelCooldown > 0) {
    vfx.mangaPanelCooldown = Math.max(0, vfx.mangaPanelCooldown - rawDt);
  }
  if (vfx.mangaPanel) {
    vfx.mangaPanel.timer = Math.max(0, vfx.mangaPanel.timer - rawDt);
    if (vfx.mangaPanel.timer <= 0) {
      vfx.mangaPanel = null;
    }
  }
  if (vfx.radioCooldown > 0) {
    vfx.radioCooldown = Math.max(0, vfx.radioCooldown - rawDt);
  }
  if (vfx.radioPanel) {
    vfx.radioPanel.timer = Math.max(0, vfx.radioPanel.timer - rawDt);
    if (vfx.radioPanel.timer <= 0) {
      vfx.radioPanel = null;
    }
  }
  // Escalating Bill Panic, High-Combo, Secret Shinjuku Arrival & Low-HP Stationmaster Commentary (quiet early, punchy late!)
  if (state && state.screen === 'playing') {
    const billTiers = [
      { yen: 500000, line: '「赔偿单破五十万了，手下留点情啊!!」', sub: '站长无线电' },
      { yen: 1500000, line: '「一百五十万?! 财务正提着算盘往月台跑呢!!」', sub: '站长无线电' },
      { yen: 3500000, line: '「三百五十万……辞职信写好了，你随便拆吧。」', sub: '站长无线电' },
    ];
    for (let t = vfx.billMilestoneTier || 0; t < billTiers.length; t++) {
      if (state.repairBillYen >= billTiers[t].yen) {
        vfx.billMilestoneTier = t + 1;
        triggerRadioPanel(vfx, null, 'panic', billTiers[t].line, billTiers[t].sub, false);
        break;
      }
    }

    const comboTiers = [
      { c: 60, line: '「六十连?! 你小子真只拿时薪吗?!」', sub: '站长无线电' },
      { c: 100, line: '「破百连了……我这站长位子让给你得了!!」', sub: '站长无线电' },
    ];
    for (let t = vfx.comboMilestoneTier || 0; t < comboTiers.length; t++) {
      if (state.comboCount >= comboTiers[t].c) {
        vfx.comboMilestoneTier = t + 1;
        triggerRadioPanel(vfx, null, 'hype', comboTiers[t].line, comboTiers[t].sub, false);
        break;
      }
    }

    // Only react to arrival when smashing into the Secret Shinjuku Branch (keeps early stations quiet & crisp!)
    if (state.mode === 'mainline' && state.stageType === 'platform' && state.stationIntroTimer <= 0.1) {
      const stKey = `${state.route}_${state.stationIndex}`;
      if (vfx.stationRadioKey !== stKey) {
        vfx.stationRadioKey = stKey;
        vfx.lowHpRadioShown = false;
        const stLines = {
          shinjuku_4: ['「开到涩谷十字路口来了?! 趁绿灯把人全推上车!!」', '站长无线电', 'shock'],
          shinjuku_5: ['「真冲进歌舞伎町了……那捧香槟塔的家伙冲上来了!!」', '站长无线电', 'panic'],
        };
        const entry = stLines[stKey];
        if (entry) {
          triggerRadioPanel(vfx, null, entry[2], entry[0], entry[1], false);
        }
      }
    }

    // Low-HP Stationmaster Concern (fires once per station when player drops to <= 2 HP)
    if (!vfx.lowHpRadioShown && state.player && state.player.hp <= 2 && state.player.hp > 0 && !state.godMode) {
      vfx.lowHpRadioShown = true;
      const noHeal = Boolean(state.hardMode && state.hardPacts && state.hardPacts.has('no_heal'));
      triggerRadioPanel(
        vfx,
        null,
        'warn',
        noHeal
          ? '「没医保回不了血，架好手套稳住!!」'
          : '「制服都烂了，快塞五个人回口气!!」',
        '站长无线电',
        false
      );
    }
  }

  // During hitstop, freeze particles/slashes slightly so impact frame pops
  const vfxDt = inHitstop ? rawDt * 0.18 : rawDt;

  tickList(vfx.slashArcs, vfxDt);
  tickList(vfx.rings, vfxDt);
  tickList(vfx.blackFlashes, vfxDt);
  tickList(vfx.shunpoTrails, vfxDt);
  tickList(vfx.afterimages, vfxDt);
  tickList(vfx.starbursts, vfxDt);

  for (let i = vfx.polyBursts.length - 1; i >= 0; i--) {
    const pb = vfx.polyBursts[i];
    pb.life -= vfxDt;
    if (pb.life <= 0) {
      vfx.polyBursts.splice(i, 1);
      continue;
    }
    pb.x += pb.vx * vfxDt;
    pb.y += pb.vy * vfxDt;
    pb.vx *= Math.max(0, 1 - 7 * vfxDt);
    pb.vy *= Math.max(0, 1 - 7 * vfxDt);
    pb.rot += pb.spin * vfxDt;
  }

  for (let i = vfx.dustPuffs.length - 1; i >= 0; i--) {
    const dp = vfx.dustPuffs[i];
    dp.life -= vfxDt;
    if (dp.life <= 0) {
      vfx.dustPuffs.splice(i, 1);
      continue;
    }
    dp.x += dp.vx * vfxDt;
    dp.y += dp.vy * vfxDt;
    dp.vx *= Math.max(0, 1 - 6 * vfxDt);
    dp.vy *= Math.max(0, 1 - 6 * vfxDt);
  }

  // Bespoke anti-glare skin signature particles (ambient stride + elevated 200% Color Clash motif!)
  for (let i = vfx.skinParticles.length - 1; i >= 0; i--) {
    const sp = vfx.skinParticles[i];
    sp.life -= vfxDt;
    if (sp.life <= 0) {
      vfx.skinParticles.splice(i, 1);
      continue;
    }
    sp.x += sp.vx * vfxDt;
    sp.y += sp.vy * vfxDt;
    sp.vx *= Math.max(0, 1 - sp.drag * vfxDt);
    sp.vy += sp.ay * vfxDt;
    sp.rot += sp.spin * vfxDt;
  }

  if (state && (state.screen === 'playing' || state.screen === 'title')) {
    const skinId = state.equippedSkin || 'default';
    if (skinId !== 'default') {
      const actor = state.screen === 'playing' ? state.player : state.titleHero;
      const colorRushNow = Boolean(state.screen === 'playing' && state.colorRushTimer > 0);
      const justStartedRush = colorRushNow && !vfx.prevColorRush;
      vfx.prevColorRush = colorRushNow;

      const emitOneSkinParticle = (burst = false) => {
        if (!actor || vfx.skinParticles.length >= 32) return;
        const ax = actor.x + (Math.random() - 0.5) * (burst ? 26 : 22);
        const ay = actor.y - (actor.z || 0) - 8 - Math.random() * 34;
        const ang = burst
          ? Math.random() * Math.PI * 2
          : Math.atan2(-(actor.vy || 0), -(actor.vx || 1)) + (Math.random() - 0.5) * 1.4;
        const spd = burst ? 95 + Math.random() * 115 : colorRushNow ? 36 + Math.random() * 68 : 16 + Math.random() * 36;

        if (skinId === 'umbrella_coat') {
          const isCrescent = colorRushNow && Math.random() < 0.42;
          vfx.skinParticles.push({
            shape: isCrescent ? 'crescent' : 'raindrop',
            x: ax,
            y: ay,
            vx: Math.cos(ang) * spd - (isCrescent ? 0 : 28),
            vy: isCrescent ? Math.sin(ang) * spd : 45 + Math.random() * 55,
            ay: isCrescent ? 0 : 120,
            drag: isCrescent ? 3.5 : 1.2,
            size: isCrescent ? 8 + Math.random() * 5 : 4.5 + Math.random() * 3,
            rot: isCrescent ? Math.random() * Math.PI * 2 : 0.35,
            spin: isCrescent ? (Math.random() - 0.5) * 10 : 0,
            color: Math.random() < 0.5 ? '#00D1FF' : '#9CF7FF',
            stroke: '#090A0D',
            life: isCrescent ? 0.38 : 0.52,
            maxLife: isCrescent ? 0.38 : 0.52,
          });
        } else if (skinId === 'night_king') {
          const isSparkle = colorRushNow && Math.random() < 0.52;
          const isPetal = !isSparkle && Math.random() < 0.55;
          vfx.skinParticles.push({
            shape: isSparkle ? 'sparkle' : isPetal ? 'petal' : 'bubble',
            x: ax,
            y: ay,
            vx: Math.cos(ang) * spd + (isPetal ? (Math.random() - 0.5) * 40 : 0),
            vy: isPetal ? -15 + Math.random() * 35 : -35 - Math.random() * 45,
            ay: isPetal ? 36 : -28,
            drag: 2.2,
            size: isSparkle ? 7 + Math.random() * 4 : isPetal ? 5.5 + Math.random() * 3 : 4 + Math.random() * 3,
            rot: Math.random() * Math.PI * 2,
            spin: isPetal ? (Math.random() - 0.5) * 8 : (Math.random() - 0.5) * 4,
            color: isPetal ? '#FF2E63' : '#FFD21E',
            stroke: '#090A0D',
            life: isSparkle ? 0.44 : 0.72,
            maxLife: isSparkle ? 0.44 : 0.72,
          });
        } else if (skinId === 'onsen_haori') {
          const isMaple = colorRushNow ? Math.random() < 0.58 : Math.random() < 0.42;
          vfx.skinParticles.push({
            shape: isMaple ? 'maple' : 'steam',
            x: ax,
            y: ay,
            vx: Math.cos(ang) * spd * 0.75 + (Math.random() - 0.5) * 28,
            vy: isMaple ? -18 + Math.random() * 26 : -42 - Math.random() * 38,
            ay: isMaple ? 28 : -16,
            drag: 2.0,
            size: isMaple ? 5.5 + Math.random() * 3 : 6.5 + Math.random() * 4.5,
            rot: Math.random() * Math.PI * 2,
            spin: isMaple ? (Math.random() - 0.5) * 7 : 0,
            color: isMaple ? (Math.random() < 0.65 ? '#D62828' : '#FF7A00') : '#FAF8F2',
            stroke: isMaple ? '#090A0D' : '#C8372D',
            life: isMaple ? 0.78 : 0.62,
            maxLife: isMaple ? 0.78 : 0.62,
          });
        } else if (skinId === 'god_ex_gloves') {
          const isBolt = colorRushNow && Math.random() < 0.46;
          vfx.skinParticles.push({
            shape: isBolt ? 'bolt' : 'shard',
            x: ax,
            y: ay,
            vx: Math.cos(ang) * (spd * 1.15),
            vy: Math.sin(ang) * (spd * 1.15) - 18,
            ay: -12,
            drag: 3.4,
            size: isBolt ? 9 + Math.random() * 5 : 5 + Math.random() * 3.5,
            rot: Math.random() * Math.PI * 2,
            spin: (Math.random() - 0.5) * 11,
            color: Math.random() < 0.55 ? '#FFD21E' : '#FF2E63',
            stroke: '#090A0D',
            life: isBolt ? 0.32 : 0.46,
            maxLife: isBolt ? 0.32 : 0.46,
          });
        }
      };

      if (justStartedRush) {
        for (let b = 0; b < 9; b++) emitOneSkinParticle(true);
      }

      if (actor) {
        const moveSpd = Math.hypot(actor.vx || 0, actor.vy || 0);
        const activeMove = colorRushNow || moveSpd > 38;
        vfx.skinParticleTimer -= vfxDt;
        if (activeMove && vfx.skinParticleTimer <= 0) {
          emitOneSkinParticle(false);
          vfx.skinParticleTimer = colorRushNow ? 0.055 : 0.19;
        }
      }
    } else {
      vfx.prevColorRush = Boolean(state.screen === 'playing' && state.colorRushTimer > 0);
    }
  }

  for (let i = vfx.armorShards.length - 1; i >= 0; i--) {
    const sh = vfx.armorShards[i];
    sh.life -= vfxDt;
    if (sh.life <= 0) {
      vfx.armorShards.splice(i, 1);
      continue;
    }
    sh.x += sh.vx * vfxDt;
    sh.y += sh.vy * vfxDt;
    sh.vy += 680 * vfxDt;
    sh.rot += sh.vrot * vfxDt;
  }

  for (let i = vfx.particles.length - 1; i >= 0; i--) {
    const pt = vfx.particles[i];
    pt.life -= vfxDt;
    if (pt.life <= 0) {
      vfx.particles.splice(i, 1);
      continue;
    }
    pt.x += pt.vx * vfxDt;
    pt.y += pt.vy * vfxDt;
    pt.vx *= Math.max(0, 1 - 6.5 * vfxDt);
    pt.vy *= Math.max(0, 1 - 6.5 * vfxDt);
  }

  for (let i = vfx.comicTexts.length - 1; i >= 0; i--) {
    const ct = vfx.comicTexts[i];
    ct.life -= rawDt * (inHitstop ? 0.35 : 1);
    if (ct.life <= 0) {
      vfx.comicTexts.splice(i, 1);
      continue;
    }
    ct.y += ct.vy * vfxDt;
    ct.vy *= Math.max(0, 1 - 4 * vfxDt);
  }

  // Update visual-only stride phases & 4-point soft-physics ribbons
  if (state && state.screen === 'playing') {
    const p = state.player;
    const pSpd = Math.hypot(p.vx, p.vy);
    const prevP = vfx.stridePhases.get('player') || 0;
    vfx.stridePhases.set('player', prevP + (pSpd > 22 ? Math.min(20, pSpd * 0.055) : 0) * vfxDt);

    // Player cyan/yellow station scarf/lanyard anchored at upright collar behind shoulders
    const faceSign = p.aimX < 0 ? -1 : 1;
    const pAnchorX = p.x - faceSign * 5;
    const pAnchorY = p.y - p.z - 22;
    const pWindX = -faceSign * 58 - p.vx * 0.22 + Math.sin(state.time * 13) * 16;
    const pWindY = -8 - p.vy * 0.16 + Math.cos(state.time * 11) * 14;
    updateRibbonChain(vfx.playerRibbon, pAnchorX, pAnchorY, 8.5, pWindX, pWindY, vfxDt);

    let activeMidBoss = null;
    const liveIds = new Set(['player']);
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      if (!e.alive) continue;
      liveIds.add(e.id);
      const eSpd = Math.hypot(e.vx, e.vy);
      const prevE = vfx.stridePhases.get(e.id) || (e.id * 1.3);
      vfx.stridePhases.set(e.id, prevE + (eSpd > 16 ? Math.min(22, eSpd * 0.065) : 0) * vfxDt);
      if (e.launched || e.dying) {
        const spinSign = e.vx >= 0 ? 1 : -1;
        const curRot = vfx.tumbleAngles.get(e.id) || 0;
        vfx.tumbleAngles.set(e.id, curRot + spinSign * Math.min(18, 6 + eSpd * 0.015) * vfxDt);
      } else {
        vfx.tumbleAngles.set(e.id, 0);
      }
      if (e.kind === 'boss_drunk_chief') activeMidBoss = e;
    }

    if (activeMidBoss) {
      const mb = activeMidBoss;
      const drawY = mb.y - mb.z;
      const mbSign = mb.facingX < 0 ? -1 : 1;
      const sway = Math.sin(state.time * 14) * 24;
      updateRibbonChain(
        vfx.midBossHeadband,
        mb.x - mbSign * 10,
        drawY - 46,
        8.5,
        -mbSign * 65 - mb.vx * 0.2 + sway,
        -6 - mb.vy * 0.15 + Math.cos(state.time * 12) * 18,
        vfxDt
      );
      updateRibbonChain(
        vfx.midBossTie,
        mb.x + mbSign * 4,
        drawY - 26,
        6.5,
        mbSign * 30 - mb.vx * 0.18 + Math.cos(state.time * 16) * 26,
        28 - mb.vy * 0.12 + Math.abs(sway) * 0.3,
        vfxDt
      );
    } else {
      vfx.midBossHeadband.length = 0;
      vfx.midBossTie.length = 0;
    }

    if (vfx.stridePhases.size > 48) {
      for (const key of vfx.stridePhases.keys()) {
        if (!liveIds.has(key)) {
          vfx.stridePhases.delete(key);
          vfx.tumbleAngles.delete(key);
        }
      }
    }
  }
}

function spawnArmorShards(vfx, x, y, count = 8, primaryCol = COLORS.yellow, altCol = COLORS.cyan) {
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
    const spd = 190 + Math.random() * 260;
    vfx.armorShards.push({
      x: x + (Math.random() - 0.5) * 14,
      y: y - 16 + (Math.random() - 0.5) * 14,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 160,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 10),
      size: 7 + Math.random() * 6,
      color: i % 3 === 0 ? altCol : primaryCol,
      life: 0.42 + Math.random() * 0.2,
      maxLife: 0.62,
    });
  }
  if (vfx.armorShards.length > 28) {
    vfx.armorShards.splice(0, vfx.armorShards.length - 28);
  }
}

function tickList(list, dt) {
  for (let i = list.length - 1; i >= 0; i--) {
    list[i].life -= dt;
    if (list[i].life <= 0) {
      list.splice(i, 1);
    }
  }
}
