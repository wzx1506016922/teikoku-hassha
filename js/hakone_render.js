import { T } from './tuning.js';
import { COLORS, clamp } from './defs.js';

export function isHakoneStage(state) {
  if (!state || state.stageType === 'train_car') return false;
  return state.doorSide === -1;
}

export function drawHakoneFloorAndTerrain(ctx, state) {
  const t = state.time || 0;
  const ht = state.hakoneTerrain || {};

  // Warm Ukiyo-e Washi Paper Ground (84% bright warm paper so combat silhouettes stay razor-sharp!)
  ctx.fillStyle = '#F3E9D6';
  ctx.fillRect(0, T.TOP_HUD_H, T.WORLD_W, T.WORLD_H - T.TOP_HUD_H);

  // Subtle woodblock stone/timber platform grid
  ctx.strokeStyle = 'rgba(92, 68, 44, 0.14)';
  ctx.lineWidth = 1.5;
  for (let gx = 120; gx < T.WORLD_W - 24; gx += 64) {
    ctx.beginPath();
    ctx.moveTo(gx, T.TOP_HUD_H);
    ctx.lineTo(gx, T.WORLD_H - T.WALL_PAD);
    ctx.stroke();
  }
  for (let gy = T.TOP_HUD_H + 56; gy < T.WORLD_H - T.WALL_PAD; gy += 64) {
    ctx.beginPath();
    ctx.moveTo(112, gy);
    ctx.lineTo(T.WORLD_W - T.WALL_PAD, gy);
    ctx.stroke();
  }

  // Top Hakone station architectural frieze (Vermilion Torii / Timber Roof Eaves!)
  ctx.fillStyle = '#2B1F1A';
  ctx.fillRect(112, T.TOP_HUD_H, T.WORLD_W - 112 - T.WALL_PAD, 36);
  ctx.fillStyle = '#C8372D';
  ctx.fillRect(112, T.TOP_HUD_H + 28, T.WORLD_W - 112 - T.WALL_PAD, 8);
  // Decorative hanging paper lanterns along top eaves
  for (let lx = 180; lx < T.WORLD_W - 80; lx += 130) {
    ctx.fillStyle = '#FAF0DC';
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(lx, T.TOP_HUD_H + 20, 11, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#C8372D';
    ctx.fillRect(lx - 9, T.TOP_HUD_H + 17, 18, 5);
  }

  // 1. ST-02W: Footbath Slip Strip (投币足汤湿滑带 — 敌我冲刺与击飞 ×1.45!)
  if (ht.hasFootbath) {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 195, 224, 0.16)';
    ctx.fillRect(295, 225, 370, 245);
    ctx.strokeStyle = '#00A8C6';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 6]);
    ctx.strokeRect(295, 225, 370, 245);
    ctx.setLineDash([]);
    // Animated warm hot-spring ripples
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 2;
    for (let r = 0; r < 3; r++) {
      const rx = 355 + r * 125;
      const ry = 310 + (r % 2) * 75;
      const rr = 14 + ((t * 22 + r * 11) % 24);
      ctx.globalAlpha = clamp(1 - rr / 40, 0.1, 0.75);
      ctx.beginPath();
      ctx.ellipse(rx, ry, rr, rr * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#0E5B6E';
    ctx.font = '900 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('♨ 足汤湿滑石板带 · 敌我滑步与击飞 ×1.45!!', 480, 246);
    ctx.restore();
  }

  // 2. ST-03W: Switchback Gravity Slope Arrows (蓝顺坡向左 ↔ 红逆坡向右!)
  if (ht.hasSwitchback) {
    const isLeftBlue = ht.switchbackDir === -1;
    const col = isLeftBlue ? 'rgba(0, 185, 235, 0.18)' : 'rgba(255, 46, 99, 0.18)';
    const strokeCol = isLeftBlue ? '#00B8EA' : '#FF2E63';
    ctx.save();
    const shift = ((t * 70) % 72) * ht.switchbackDir;
    ctx.fillStyle = col;
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 2.5;
    for (let row = 0; row < 2; row++) {
      const cy = 235 + row * 220;
      for (let k = -1; k < 10; k++) {
        const cx = 180 + k * 76 + shift;
        if (cx < 140 || cx > T.WORLD_W - 60) continue;
        ctx.beginPath();
        if (isLeftBlue) {
          ctx.moveTo(cx + 18, cy - 22);
          ctx.lineTo(cx - 14, cy);
          ctx.lineTo(cx + 18, cy + 22);
          ctx.lineTo(cx + 4, cy + 22);
          ctx.lineTo(cx - 28, cy);
          ctx.lineTo(cx + 4, cy - 22);
        } else {
          ctx.moveTo(cx - 18, cy - 22);
          ctx.lineTo(cx + 14, cy);
          ctx.lineTo(cx - 18, cy + 22);
          ctx.lineTo(cx - 4, cy + 22);
          ctx.lineTo(cx + 28, cy);
          ctx.lineTo(cx - 4, cy - 22);
        }
        ctx.closePath();
        ctx.fill();
      }
    }
    // Live Switchback slope plaque
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(T.WORLD_W * 0.5 - 150, T.TOP_HUD_H + 42, 300, 26);
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 2.4;
    ctx.strokeRect(T.WORLD_W * 0.5 - 150, T.TOP_HUD_H + 42, 300, 26);
    ctx.fillStyle = isLeftBlue ? COLORS.cyan : COLORS.magenta;
    ctx.font = '900 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      isLeftBlue
        ? `◀ 蓝顺坡向左 · 爆灌左门 (${Math.ceil(ht.switchbackTimer)}s)`
        : `▶ 红逆坡向右 · 弹反触发反坡超击飞 (${Math.ceil(ht.switchbackTimer)}s)`,
      T.WORLD_W * 0.5,
      T.TOP_HUD_H + 59
    );
    ctx.restore();
  }

  // 3. ST-04W & Volcanic Sulfur Geysers (High-Contrast Obsidian Vent + Violet-Magenta Charge + Crimson Danger + Teal-White Steam Pillar!)
  if (ht.geysers && ht.geysers.length > 0) {
    for (let i = 0; i < ht.geysers.length; i++) {
      const g = ht.geysers[i];
      ctx.save();
      ctx.translate(g.x, g.y);

      // Dark obsidian volcanic stone crater (unmistakable against cream washi floor & yellow beer puddles!)
      ctx.fillStyle = '#241E2B';
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, 24, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Glowing volcanic fissure core
      ctx.fillStyle = g.phase === 'red' || g.phase === 'erupt' ? '#FF2E63' : '#C84BFF';
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      if (g.phase === 'yellow') {
        // Phase 1 Charging: HIGH-CONTRAST Electric Violet-Magenta Ring + Converging Target Circle (ZERO yellow-beer confusion!)
        const chargeProg = clamp(1 - g.timer / 1.05, 0, 1);
        ctx.fillStyle = 'rgba(138, 28, 212, 0.24)';
        ctx.beginPath();
        ctx.arc(0, 0, g.r, 0, Math.PI * 2);
        ctx.fill();

        // Thick black outer shadow + bright neon purple dashed perimeter
        ctx.strokeStyle = '#090A0D';
        ctx.lineWidth = 6;
        ctx.setLineDash([12, 7]);
        ctx.beginPath();
        ctx.arc(0, 0, g.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#E040FB';
        ctx.lineWidth = 3.2;
        ctx.stroke();
        ctx.setLineDash([]);

        // Expanding inner pressure ring racing outward toward rim!
        ctx.strokeStyle = '#FAF8F2';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 14 + (g.r - 14) * chargeProg, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#090A0D';
        ctx.fillRect(-30, -g.r - 22, 60, 16);
        ctx.strokeStyle = '#E040FB';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(-30, -g.r - 22, 60, 16);
        ctx.fillStyle = '#F5B8FF';
        ctx.font = '900 10.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('♨ 硫磺蓄压', 0, -g.r - 10);
      } else if (g.phase === 'red') {
        // Phase 2 Imminent Eruption: Flashing Crimson-Black Danger Zone!
        const blink = Math.floor(t * 22) % 2 === 0;
        ctx.fillStyle = blink ? 'rgba(255, 30, 80, 0.44)' : 'rgba(180, 14, 60, 0.36)';
        ctx.beginPath();
        ctx.arc(0, 0, g.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#090A0D';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(0, 0, g.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = blink ? '#FFFFFF' : '#FF2E63';
        ctx.lineWidth = 3.8;
        ctx.stroke();

        // Bold high-contrast pill warning
        ctx.fillStyle = '#090A0D';
        ctx.fillRect(-44, -g.r - 24, 88, 19);
        ctx.strokeStyle = '#FF2E63';
        ctx.lineWidth = 2;
        ctx.strokeRect(-44, -g.r - 24, 88, 19);
        ctx.fillStyle = blink ? '#FFFFFF' : '#FF2E63';
        ctx.font = '900 11.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('♨ 即将喷发!!', 0, -g.r - 11);
      } else if (g.phase === 'erupt') {
        // Towering black-outlined Volcanic Teal-White Steam Geyser + Crimson Base Shockwave!
        ctx.fillStyle = 'rgba(255, 46, 99, 0.36)';
        ctx.strokeStyle = '#090A0D';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, 0, g.r * 1.08, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(232, 252, 255, 0.92)';
        ctx.strokeStyle = '#090A0D';
        ctx.lineWidth = 4;
        ctx.fillRect(-g.r * 0.68, -220, g.r * 1.36, 224);
        ctx.strokeRect(-g.r * 0.68, -220, g.r * 1.36, 224);
        ctx.fillStyle = 'rgba(180, 46, 255, 0.32)';
        ctx.fillRect(-g.r * 0.32, -216, g.r * 0.64, 218);
      }
      ctx.restore();
    }
  }

  // 4. ST-05W Right-Edge Boiling Onsen Cliff Rim!
  if (ht.hasBoilingRim) {
    const rx = T.WORLD_W - T.WALL_PAD - 72;
    const active = (ht.boilingSteamActive || 0) > 0;
    const warn = !active && (ht.boilingRimTimer || 9) < 1.1;
    ctx.save();
    ctx.fillStyle = active
      ? 'rgba(255, 72, 32, 0.32)'
      : warn
      ? 'rgba(255, 210, 30, 0.24)'
      : 'rgba(255, 122, 0, 0.12)';
    ctx.fillRect(rx, T.TOP_HUD_H + 36, 72, T.WORLD_H - T.WALL_PAD - T.TOP_HUD_H - 36);
    ctx.strokeStyle = active ? COLORS.magenta : '#D95D39';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(rx, T.TOP_HUD_H + 36);
    ctx.lineTo(rx, T.WORLD_H - T.WALL_PAD);
    ctx.stroke();
    ctx.fillStyle = active ? COLORS.magenta : '#9E2A2B';
    ctx.font = '900 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(active ? '♨ 沸腾!!' : '♨ 汤池边', rx + 36, T.TOP_HUD_H + 56);
    ctx.restore();
  }
}

export function drawHakoneLeftTrain(ctx, state) {
  const doorX = T.WORLD_W - T.DOOR_ZONE_X; // 112px
  const y0 = T.TOP_HUD_H;
  const h = T.WORLD_H - T.WALL_PAD - y0;
  const t = state.time || 0;
  const swapping = state.trainSwapTimer > 0;

  ctx.save();
  // Yellow tactile boarding safety strip right beside the LEFT train doors!
  ctx.fillStyle = COLORS.yellow;
  ctx.fillRect(doorX, y0, 14, h);
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(doorX, y0, 14, h);
  ctx.fillStyle = '#090A0D';
  for (let by = y0 + 12; by < y0 + h - 8; by += 18) {
    ctx.fillRect(doorX + 4, by, 6, 4);
  }

  // Vintage Vermilion & Cream Hakone Tozan Mountain Train fuselage on LEFT edge (x: 0..112)!
  const slideY = swapping ? -(1 - clamp(state.trainSwapTimer / 0.85, 0, 1)) * 580 : 0;
  ctx.translate(0, slideY);

  ctx.fillStyle = '#C8372D'; // Signature Hakone Tozan Vermilion!
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 3.5;
  ctx.fillRect(0, y0, doorX, h);
  ctx.strokeRect(0, y0, doorX, h);

  // Cream heritage stripe + dark timber roof overhang
  ctx.fillStyle = '#F7EFE0';
  ctx.fillRect(10, y0 + 8, 22, h - 16);
  ctx.fillStyle = '#2B1F1A';
  ctx.fillRect(0, y0, 12, h);

  // 3 Glowing Open Boarding Bays on the RIGHT face of the left train!
  const bayH = (h - 40) / 3;
  for (let b = 0; b < 3; b++) {
    const by = y0 + 16 + b * bayH;
    const openH = bayH - 22;
    ctx.fillStyle = swapping ? '#2B1F1A' : '#FFF4D2';
    ctx.fillRect(doorX - 36, by, 36, openH);
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 3;
    ctx.strokeRect(doorX - 36, by, 36, openH);

    if (!swapping) {
      // Animated left-pointing dunk arrows!
      const shift = (t * 48) % 20;
      ctx.fillStyle = COLORS.magenta;
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 3;
      ctx.font = '900 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeText('◀ ◀', doorX + 44 - shift * 0.5, by + openH * 0.5 + 6);
      ctx.fillText('◀ ◀', doorX + 44 - shift * 0.5, by + openH * 0.5 + 6);
    }
  }

  // Vintage Hakone destination plaque ("箱根湯本行")
  ctx.fillStyle = '#090A0D';
  ctx.fillRect(12, y0 + 18, 60, 44);
  ctx.strokeStyle = COLORS.yellow;
  ctx.lineWidth = 2;
  ctx.strokeRect(12, y0 + 18, 60, 44);
  ctx.fillStyle = COLORS.yellow;
  ctx.font = '900 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('箱根登山', 42, y0 + 36);
  ctx.fillStyle = '#FAF8F2';
  ctx.font = '900 10px sans-serif';
  ctx.fillText('◀ 左门塞人', 42, y0 + 53);
  ctx.restore();
}

export function drawSt01HakoneGate(ctx, state) {
  const hg = state.hakoneGate;
  if (!hg) return;
  const t = state.time || 0;
  ctx.save();

  // Vintage vermilion Hakone Express peeking at left edge of ST-01!
  ctx.fillStyle = hg.boarded ? '#FF7A00' : '#C8372D';
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 3;
  ctx.fillRect(0, hg.y - hg.hh, T.WALL_PAD + 8, hg.hh * 2);
  ctx.strokeRect(0, hg.y - hg.hh, T.WALL_PAD + 8, hg.hh * 2);

  if (!hg.broken) {
    // Yellow-black hazard wooden barrier blocking the Hakone Express!
    const flash = hg.hitFlashTimer > 0;
    ctx.fillStyle = flash ? '#FFFFFF' : COLORS.yellow;
    ctx.fillRect(hg.x - hg.hw, hg.y - hg.hh, hg.hw * 2, hg.hh * 2);
    ctx.strokeRect(hg.x - hg.hw, hg.y - hg.hh, hg.hw * 2, hg.hh * 2);
    ctx.fillStyle = '#090A0D';
    for (let sy = hg.y - hg.hh + 10; sy < hg.y + hg.hh - 10; sy += 26) {
      ctx.fillRect(hg.x - hg.hw + 3, sy, hg.hw * 2 - 6, 10);
    }
    // Crisp unlock plaque
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(hg.x + 22, hg.y - 34, 152, 64);
    ctx.strokeStyle = COLORS.yellow;
    ctx.lineWidth = 2.4;
    ctx.strokeRect(hg.x + 22, hg.y - 34, 152, 64);
    ctx.fillStyle = COLORS.yellow;
    ctx.font = '900 11.5px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`⛩ 箱根行 · 下行封锁 (${hg.hp}/${hg.maxHp})`, hg.x + 30, hg.y - 14);
    ctx.fillStyle = '#FAF8F2';
    ctx.font = '800 10px sans-serif';
    ctx.fillText('砸碎木板 + 塞1怪进左门', hg.x + 30, hg.y + 4);
    ctx.fillStyle = '#FF9F1C';
    ctx.fillText('→ 开启西行「箱根秘汤篇」!', hg.x + 30, hg.y + 20);
  } else if (!hg.boarded) {
    // Open blazing vermilion doorway beckoning 1 passenger!
    const pulse = 0.25 + Math.sin(t * 10) * 0.08;
    ctx.fillStyle = `rgba(255, 122, 0, ${pulse})`;
    ctx.fillRect(T.WALL_PAD, hg.y - hg.hh, 88, hg.hh * 2);
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(hg.x + 20, hg.y - 22, 148, 44);
    ctx.strokeStyle = '#FF7A00';
    ctx.lineWidth = 2.6;
    ctx.strokeRect(hg.x + 20, hg.y - 22, 148, 44);
    ctx.fillStyle = COLORS.yellow;
    ctx.font = '900 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('◀ 塞1名乘客进左门!!', hg.x + 28, hg.y - 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 10px sans-serif';
    ctx.fillText('即可强制改道「箱根篇」!', hg.x + 28, hg.y + 14);
  } else {
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(hg.x + 18, hg.y - 16, 134, 30);
    ctx.strokeStyle = '#2EE58D';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(hg.x + 18, hg.y - 16, 134, 30);
    ctx.fillStyle = '#2EE58D';
    ctx.font = '900 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('♨ 已改道：箱根秘汤线!', hg.x + 26, hg.y + 3);
  }
  ctx.restore();
}

export function drawBlackEggs(ctx, state) {
  if (!state.blackEggs || state.blackEggs.length === 0) return;
  const t = state.time || 0;
  for (let i = 0; i < state.blackEggs.length; i++) {
    const egg = state.blackEggs[i];
    ctx.save();
    ctx.translate(egg.x, egg.y);
    // Floor danger ring (RED = hurts you! CYAN = friendly grenade!)
    if (egg.landed && !egg.blue) {
      const frac = 1 - clamp(egg.fuseTimer / egg.maxFuse, 0, 1);
      ctx.fillStyle = `rgba(255, 46, 99, ${0.14 + frac * 0.25})`;
      ctx.strokeStyle = COLORS.magenta;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 76, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = COLORS.yellow;
      ctx.beginPath();
      ctx.arc(0, 0, 76 * (1 - frac), 0, Math.PI * 2);
      ctx.stroke();
    }
    // Egg body (Owakudani obsidian black egg with red or cyan aura!)
    ctx.translate(0, -(egg.z || 0));
    ctx.fillStyle = egg.blue ? COLORS.cyan : '#14161D';
    ctx.strokeStyle = egg.blue ? '#FFFFFF' : COLORS.magenta;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(0, -8, 10, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (!egg.blue && egg.landed) {
      ctx.fillStyle = COLORS.yellow;
      ctx.font = '900 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(Math.floor(t * 14) % 2 === 0 ? '拍飞!!' : '黑蛋!', 0, -25);
    }
    ctx.restore();
  }
}

export function drawHakoneOverlays(ctx, state) {
  const t = state.time || 0;
  const ht = state.hakoneTerrain || {};

  // 1. Hakone Fog (translucent ink mist over right half when not cleared by Parry!)
  if (state.anomalyId === 'hakone_fog' && (ht.fogClearedTimer || 0) <= 0) {
    ctx.save();
    const grad = ctx.createLinearGradient(390, 0, T.WORLD_W, 0);
    grad.addColorStop(0, 'rgba(235, 240, 245, 0)');
    grad.addColorStop(0.35, 'rgba(225, 234, 242, 0.52)');
    grad.addColorStop(1, 'rgba(208, 220, 232, 0.72)');
    ctx.fillStyle = grad;
    ctx.fillRect(390, T.TOP_HUD_H, T.WORLD_W - 390, T.WORLD_H - T.TOP_HUD_H);
    ctx.restore();
  }

  // 2. Hydrangea Monsoon petals & rain
  if (state.anomalyId === 'hydrangea_rain') {
    ctx.save();
    ctx.strokeStyle = 'rgba(130, 100, 210, 0.32)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 24; i++) {
      const rx = ((i * 89 + t * 240) % (T.WORLD_W + 80)) - 40;
      const ry = ((i * 67 + t * 380) % (T.WORLD_H - T.TOP_HUD_H)) + T.TOP_HUD_H;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 10, ry + 22);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 3. Maple Festival drifting crimson maple leaves
  if (state.anomalyId === 'maple_festival') {
    ctx.save();
    ctx.fillStyle = '#D62828';
    for (let i = 0; i < 14; i++) {
      const mx = T.WORLD_W - ((i * 97 + t * 95) % (T.WORLD_W + 40));
      const my = T.TOP_HUD_H + ((i * 73 + t * 65 + Math.sin(t * 3 + i) * 18) % (T.WORLD_H - T.TOP_HUD_H - 30));
      ctx.beginPath();
      ctx.arc(mx, my, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 4. Okami Phase 2 Signature Move: UKIYO-E ONSEN TSUNAMI WAVE (with floating wooden tubs & yellow rubber ducks!!)
  if (ht.onsenWave) {
    const w = ht.onsenWave;
    const y0 = T.TOP_HUD_H + 34;
    const h = T.WORLD_H - T.WALL_PAD - y0;
    ctx.save();
    // Deep indigo-cyan Ukiyo-e Great Wave body
    ctx.fillStyle = 'rgba(0, 140, 198, 0.78)';
    ctx.fillRect(w.x - w.halfW, y0, w.halfW * 2, h);
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(w.x - w.halfW, y0, w.halfW * 2, h);
    // White cresting foam claws on leading left edge!
    ctx.fillStyle = '#FAF8F2';
    for (let fy = y0 + 18; fy < y0 + h - 10; fy += 38) {
      ctx.beginPath();
      ctx.arc(w.x - w.halfW + Math.sin(t * 14 + fy) * 4, fy, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // Floating yellow rubber ducks & mini tubs riding the wave!
    for (let d = 0; d < 3; d++) {
      const dy = y0 + 85 + d * 155 + Math.sin(t * 10 + d) * 8;
      ctx.fillStyle = COLORS.yellow;
      ctx.beginPath();
      ctx.arc(w.x + 4, dy, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FF7A00';
      ctx.fillRect(w.x - 9, dy - 2, 5, 4);
    }
    // Clear Parry Prompt right on crest!
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(w.x - 58, y0 + h * 0.5 - 16, 116, 30);
    ctx.strokeStyle = COLORS.cyan;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(w.x - 58, y0 + h * 0.5 - 16, 116, 30);
    ctx.fillStyle = COLORS.cyan;
    ctx.font = '900 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🌊 右键破浪弹反!!', w.x, y0 + h * 0.5 + 3);
    ctx.restore();
  }
}

function drawTriggerHead(ctx, y, r, dir, hairCol, faceCol = '#F5F0E2', shades = false, glassesCol = null) {
  // Angular Trigger jawline polygon (matches scoop/standee anime style!)
  ctx.fillStyle = faceCol;
  ctx.strokeStyle = '#0B0E14';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-r * 0.92, y - r * 0.55);
  ctx.lineTo(r * 0.96, y - r * 0.62);
  ctx.lineTo(r * 0.84, y + r * 0.58);
  ctx.lineTo(dir * r * 0.15, y + r * 1.02);
  ctx.lineTo(-r * 0.82, y + r * 0.58);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Spiky Trigger hair silhouette
  ctx.fillStyle = hairCol;
  ctx.beginPath();
  ctx.moveTo(-r * 1.05, y - r * 0.2);
  ctx.lineTo(-r * 0.85, y - r * 1.12);
  ctx.lineTo(-r * 0.1, y - r * 1.02);
  ctx.lineTo(r * 0.45, y - r * 1.2);
  ctx.lineTo(r * 1.05, y - r * 0.3);
  ctx.lineTo(r * 0.35, y - r * 0.58);
  ctx.lineTo(-r * 0.35, y - r * 0.44);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  if (shades) {
    ctx.fillStyle = '#0B0E14';
    ctx.fillRect(-r * 0.72, y - r * 0.28, r * 1.44, r * 0.44);
    ctx.fillStyle = glassesCol || COLORS.yellow;
    ctx.fillRect(-r * 0.56, y - r * 0.2, r * 0.46, r * 0.24);
    ctx.fillRect(r * 0.12, y - r * 0.2, r * 0.46, r * 0.24);
  } else {
    ctx.fillStyle = '#0B0E14';
    ctx.fillRect(dir * r * 0.08 - 4, y - r * 0.12, 3.5, 4.5);
    ctx.fillRect(dir * r * 0.45 - 2, y - r * 0.12, 3.5, 4.5);
  }
}

function drawStridingFeet(ctx, time, id, shoeCol = '#0B0E14', isGeta = false) {
  const step = Math.sin(time * 10 + (id || 0)) * 4.5;
  ctx.fillStyle = shoeCol;
  ctx.strokeStyle = '#0B0E14';
  ctx.lineWidth = 2.2;
  if (isGeta) {
    ctx.fillRect(-13, -5 + step * 0.5, 11, 6);
    ctx.strokeRect(-13, -5 + step * 0.5, 11, 6);
    ctx.fillRect(2, -5 - step * 0.5, 11, 6);
    ctx.strokeRect(2, -5 - step * 0.5, 11, 6);
  } else {
    ctx.beginPath();
    ctx.ellipse(-7, -2 + step * 0.4, 7, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(7, -2 - step * 0.4, 7, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawMuscularArm(ctx, sx, sy, ex, ey, hx, hy, armW, skinCol, tattooCol = null) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Thick black Trigger outer ink silhouette
  ctx.strokeStyle = '#0B0E14';
  ctx.lineWidth = armW + 5.5;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(ex, ey);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  // Muscular fill
  ctx.strokeStyle = skinCol;
  ctx.lineWidth = armW;
  ctx.stroke();
  // Optional Ukiyo-e upper-arm sleeve tattoo band!
  if (tattooCol) {
    ctx.strokeStyle = tattooCol;
    ctx.lineWidth = armW - 1;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + (ex - sx) * 0.72, sy + (ey - sy) * 0.72);
    ctx.stroke();
    if (tattooCol === '#164A72') {
      ctx.strokeStyle = '#FAF8F2';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx + (ex - sx) * 0.42, sy + (ey - sy) * 0.42, 3.2, Math.PI, 0);
      ctx.stroke();
    }
  }
  // Blocky clenched anime fist!
  ctx.fillStyle = skinCol;
  ctx.strokeStyle = '#0B0E14';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(hx, hy, armW * 0.68, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawGiantCedarTub(ctx, x, y, rot = 0, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);
  // Foaming turquoise hot-spring water rim inside top of tub
  ctx.fillStyle = '#32C8E8';
  ctx.strokeStyle = '#0B0E14';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, -16, 26, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Tapered massive hinoki cedar tub body
  ctx.fillStyle = '#C67D3B';
  ctx.strokeStyle = '#0B0E14';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-27, -16);
  ctx.lineTo(27, -16);
  ctx.lineTo(22, 18);
  ctx.lineTo(-22, 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Vertical cedar stave lines
  ctx.strokeStyle = '#7A441C';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-12, -14);
  ctx.lineTo(-10, 16);
  ctx.moveTo(0, -14);
  ctx.lineTo(0, 16);
  ctx.moveTo(12, -14);
  ctx.lineTo(10, 16);
  ctx.stroke();
  // Twin bold gold metal hoops
  ctx.fillStyle = COLORS.yellow;
  ctx.strokeStyle = '#0B0E14';
  ctx.lineWidth = 2;
  ctx.fillRect(-26, -6, 52, 5.5);
  ctx.strokeRect(-26, -6, 52, 5.5);
  ctx.fillRect(-24, 6, 48, 5.5);
  ctx.strokeRect(-24, 6, 48, 5.5);
  ctx.restore();
}

export function drawHakoneEnemyBody(ctx, e, drawY, time) {
  const dir = e.facingX >= 0 ? 1 : -1;
  const flash = e.hitFlashTimer > 0;

  ctx.save();
  ctx.translate(e.x, drawY);
  ctx.scale(e.squashX || 1, e.squashY || 1);

  if (e.kind === 'yukata_curler') {
    // STRICT 50ms RED-DANGER vs CYAN-WEAPON VISUAL DISTINCTION!
    const isBlue = Boolean(e.curlerBlue);
    if (isBlue) {
      ctx.strokeStyle = COLORS.cyan;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -22, 30, 0, Math.PI * 2);
      ctx.stroke();
    } else if (e.aiState === 'windup' || e.aiState === 'attack') {
      ctx.strokeStyle = COLORS.magenta;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo((e.attackDirX || dir) * 95, -8 + (e.attackDirY || 0) * 95);
      ctx.stroke();
    }
    drawStridingFeet(ctx, time, e.id, '#9C6635', true);
    // Tapered flared Yukata kimono standee + wide sleeves + diagonal collar!
    ctx.fillStyle = flash ? '#FFFFFF' : isBlue ? COLORS.cyan : '#D94E28';
    ctx.strokeStyle = '#0B0E14';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-18, -5);
    ctx.lineTo(-14, -38);
    ctx.lineTo(14, -38);
    ctx.lineTo(18, -5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // White kimono V-collar + Gold Obi Sash
    ctx.fillStyle = '#FAF8F2';
    ctx.beginPath();
    ctx.moveTo(-8, -38);
    ctx.lineTo(0, -26);
    ctx.lineTo(8, -38);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = isBlue ? '#FFFFFF' : COLORS.yellow;
    ctx.fillRect(-15, -22, 30, 7);
    ctx.strokeRect(-15, -22, 30, 7);
    drawTriggerHead(ctx, -47, 11, dir, '#0B0E14', '#F5F0E2', false);
    // White hachimaki twisted headband
    ctx.fillStyle = '#FAF8F2';
    ctx.fillRect(-11, -54, 22, 4);
    if (isBlue) {
      ctx.fillStyle = COLORS.cyan;
      ctx.strokeStyle = '#0B0E14';
      ctx.lineWidth = 3;
      ctx.font = '900 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeText('滑!!', 0, -64);
      ctx.fillText('滑!!', 0, -64);
    }
    ctx.restore();
    return true;
  }

  if (e.kind === 'tripod_railfan') {
    if (e.aiState === 'windup') {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 46, 99, 0.22)';
      ctx.strokeStyle = COLORS.magenta;
      ctx.lineWidth = 2.6;
      const ang = Math.atan2(e.attackDirY || 0, e.attackDirX || dir);
      ctx.beginPath();
      ctx.moveTo(0, -26);
      ctx.arc(0, -26, 165, ang - 0.52, ang + 0.52);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    drawStridingFeet(ctx, time, e.id, '#1F242D', false);
    // Bulky Photographer Utility Vest (tapered anime jacket)
    ctx.fillStyle = flash ? '#FFFFFF' : '#35453A';
    ctx.strokeStyle = '#0B0E14';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-19, -5);
    ctx.lineTo(-16, -40);
    ctx.lineTo(16, -40);
    ctx.lineTo(19, -5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#576B5C';
    ctx.fillRect(-13, -32, 10, 12);
    ctx.fillRect(3, -32, 10, 12);
    drawTriggerHead(ctx, -49, 11.5, dir, '#181C22', '#F5F0E2', true, '#00D1FF');
    if (!e.shieldBroken) {
      // Heavy Metallic Tripod + Huge White-Ring Telephoto Lens Shield!
      ctx.strokeStyle = COLORS.yellow;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(dir * 18, -34);
      ctx.lineTo(dir * 8, 0);
      ctx.moveTo(dir * 18, -34);
      ctx.lineTo(dir * 28, 0);
      ctx.stroke();
      ctx.fillStyle = '#0B0E14';
      ctx.fillRect(dir * 12, -43, 18, 14);
      ctx.strokeStyle = '#FAF8F2';
      ctx.lineWidth = 2;
      ctx.strokeRect(dir * 12, -43, 18, 14);
      ctx.fillStyle = COLORS.cyan;
      ctx.fillRect(dir * 26, -41, 4, 10);
    }
    ctx.restore();
    return true;
  }

  if (e.kind === 'selfie_tourist') {
    drawStridingFeet(ctx, time, e.id, '#FF2E63', false);
    ctx.fillStyle = flash ? '#FFFFFF' : '#7B3E7E';
    ctx.strokeStyle = '#0B0E14';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-14, -5);
    ctx.lineTo(-12, -37);
    ctx.lineTo(12, -37);
    ctx.lineTo(14, -5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Bright Duty-Free Shopping Bag on off-hand
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(-dir * 21, -24, 12, 16);
    ctx.strokeRect(-dir * 21, -24, 12, 16);
    drawTriggerHead(ctx, -46, 10.5, dir, '#3B1E3D', '#F5F0E2', true, '#FF2E63');
    if (!e.stickBroken) {
      ctx.strokeStyle = '#0B0E14';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(dir * 10, -26);
      ctx.lineTo(dir * 68, -40);
      ctx.stroke();
      ctx.strokeStyle = '#E6ECF5';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.fillStyle = COLORS.cyan;
      ctx.fillRect(dir * 62, -47, 9, 14);
      ctx.strokeStyle = '#0B0E14';
      ctx.lineWidth = 2;
      ctx.strokeRect(dir * 62, -47, 9, 14);
    }
    ctx.restore();
    return true;
  }

  if (e.kind === 'onsen_monkey') {
    const hop = Math.abs(Math.sin(time * 10 + e.id)) * 7;
    ctx.translate(0, -hop);
    if (e.monkeyAlpha) ctx.scale(1.24, 1.24);
    ctx.fillStyle = flash ? '#FFFFFF' : e.monkeyAlpha ? '#5A2E14' : '#7A4726';
    ctx.strokeStyle = '#0B0E14';
    ctx.lineWidth = 2.8;
    // Hunched agile macaque torso + tail curl
    ctx.beginPath();
    ctx.ellipse(0, -16, 15, 13, -0.2 * dir, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-dir * 12, -14);
    ctx.quadraticCurveTo(-dir * 26, -26, -dir * 22, -6);
    ctx.stroke();
    // Expressive red macaque face + fierce brows!
    ctx.fillStyle = '#E85D4A';
    ctx.beginPath();
    ctx.arc(dir * 4, -30, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0B0E14';
    ctx.fillRect(dir * 2, -33, 3, 3);
    ctx.fillRect(dir * 7, -33, 3, 3);
    // Cute folded white onsen towel on head (Alpha Leader wears a blazing Gold-Red Crown Towel!)
    ctx.fillStyle = e.monkeyAlpha ? COLORS.yellow : '#FAF8F2';
    ctx.fillRect(-7, -43, 16, 6);
    ctx.strokeRect(-7, -43, 16, 6);
    ctx.fillStyle = '#C8372D';
    ctx.fillRect(-7, -40, 16, 2);
    if (e.monkeyAlpha) {
      ctx.fillStyle = COLORS.yellow;
      ctx.beginPath();
      ctx.moveTo(-5, -43);
      ctx.lineTo(-2, -50);
      ctx.lineTo(1, -44);
      ctx.lineTo(4, -50);
      ctx.lineTo(7, -43);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
    return true;
  }

  if (e.kind === 'tour_guide') {
    drawStridingFeet(ctx, time, e.id, '#0B0E14', false);
    ctx.fillStyle = flash ? '#FFFFFF' : '#C8293B';
    ctx.strokeStyle = '#0B0E14';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-15, -5);
    ctx.lineTo(-12, -38);
    ctx.lineTo(12, -38);
    ctx.lineTo(15, -5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(-4, -36, 8, 16);
    drawTriggerHead(ctx, -47, 10.5, dir, '#0B0E14', '#F5F0E2', false);
    // Tour guide cap
    ctx.fillStyle = '#C8293B';
    ctx.fillRect(-10, -58, 20, 7);
    ctx.strokeRect(-10, -58, 20, 7);
    // Tall fluttering pennant flag!
    ctx.strokeStyle = '#0B0E14';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(dir * 12, -16);
    ctx.lineTo(dir * 12, -78);
    ctx.stroke();
    ctx.fillStyle = COLORS.yellow;
    ctx.beginPath();
    ctx.moveTo(dir * 12, -78);
    ctx.lineTo(dir * 46, -66 + Math.sin(time * 14) * 4);
    ctx.lineTo(dir * 12, -54);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return true;
  }

  if (e.kind === 'ekiden_pacer') {
    drawStridingFeet(ctx, time * 1.4, e.id, '#E63946', false);
    ctx.fillStyle = flash ? '#FFFFFF' : '#FAF8F2';
    ctx.strokeStyle = '#0B0E14';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-13, -5);
    ctx.lineTo(-11, -36);
    ctx.lineTo(11, -36);
    ctx.lineTo(13, -5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#E63946';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-10, -34);
    ctx.lineTo(10, -8);
    ctx.stroke();
    drawTriggerHead(ctx, -45, 10, dir, '#0B0E14', '#F5F0E2', false);
    ctx.fillStyle = COLORS.yellow;
    ctx.strokeStyle = '#0B0E14';
    ctx.lineWidth = 3;
    ctx.font = '900 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeText('🎽接棒员!', 0, -60);
    ctx.fillText('🎽接棒员!', 0, -60);
    ctx.restore();
    return true;
  }

  if (e.isEkidenBoss) {
    // MID BOSS: HAKONE EKIDEN CAPTAIN (Trigger Athletic Standee w/ Pumping Runner Arms!)
    const pump = Math.sin(time * 16 + e.id) * 10;
    const armSkin = flash ? '#FFFFFF' : '#F2D4B7';
    drawStridingFeet(ctx, time * 1.5, e.id, '#FFD21E', false);
    // Back pumping runner arm
    drawMuscularArm(ctx, -dir * 20, -52, -dir * 32, -36 - pump * 0.5, -dir * 18, -28 - pump, 7.5, armSkin);
    // Broad athletic tapered runner torso
    ctx.fillStyle = flash ? '#FFFFFF' : '#1E2A47';
    ctx.strokeStyle = '#0B0E14';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(-18, -6);
    ctx.lineTo(-24, -58);
    ctx.lineTo(24, -58);
    ctx.lineTo(18, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Bib number patch
    ctx.fillStyle = '#FAF8F2';
    ctx.fillRect(-10, -40, 20, 15);
    ctx.fillStyle = '#0B0E14';
    ctx.font = '900 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('01', 0, -29);
    // Blazing Vermilion Relay Sash (襷) + flowing animated tail!
    ctx.strokeStyle = '#E63946';
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.moveTo(-20, -56);
    ctx.lineTo(20, -14);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-dir * 18, -44);
    ctx.quadraticCurveTo(-dir * 46, -56 + Math.sin(time * 18) * 9, -dir * 66, -36);
    ctx.stroke();
    drawTriggerHead(ctx, -70, 15, dir, '#0B0E14', '#F5F0E2', false);
    // Crisp White Marathon Headband with rising sun dot!
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#0B0E14';
    ctx.lineWidth = 2;
    ctx.fillRect(-16, -79, 32, 7);
    ctx.strokeRect(-16, -79, 32, 7);
    ctx.fillStyle = '#E63946';
    ctx.beginPath();
    ctx.arc(0, -75.5, 3, 0, Math.PI * 2);
    ctx.fill();
    // Front pumping runner arm!
    drawMuscularArm(ctx, dir * 20, -52, dir * 34, -36 + pump * 0.5, dir * 24, -26 + pump, 8, armSkin);
    ctx.restore();
    return true;
  }

  if (e.isOkamiBoss) {
    // FINALE BOSS: 大涌谷秘汤 · 浮世绘番长 (Yakuza Bathhouse Boss w/ Sculpted Muscular Arms & Dynamic Giant Tub Posing!)
    const p2 = e.bossPhase === 2;
    const isWindup = e.aiState === 'windup';
    const isAttack = e.aiState === 'attack';
    const armSkin = flash ? '#FFFFFF' : '#F0C9A4';
    const armTattoo = flash ? null : p2 ? '#164A72' : '#8B1E2D';
    const swing = Math.sin(time * 8 + e.id) * 6;
    drawStridingFeet(ctx, time, e.id, '#B8743B', true);

    // Back muscular arm (raises overhead during windup, swings boldly in stride!)
    if (isWindup) {
      drawMuscularArm(ctx, -dir * 28, -68, -dir * 42, -96, -dir * 16, -118, 10.5, armSkin, armTattoo);
    } else if (isAttack) {
      drawMuscularArm(ctx, -dir * 28, -68, -dir * 44, -56, -dir * 38, -32, 10.5, armSkin, armTattoo);
    } else {
      drawMuscularArm(ctx, -dir * 28, -68, -dir * 42, -48 - swing * 0.4, -dir * 36, -26 - swing, 10.5, armSkin, armTattoo);
    }

    // Muscular bare calves above wooden geta
    ctx.fillStyle = flash ? '#FFFFFF' : '#EFC6A0';
    ctx.strokeStyle = '#0B0E14';
    ctx.lineWidth = 2.6;
    ctx.fillRect(-14, -18, 10, 14);
    ctx.strokeRect(-14, -18, 10, 14);
    ctx.fillRect(4, -18, 10, 14);
    ctx.strokeRect(4, -18, 10, 14);

    // Iconic Pure-White Red-Trimmed Waist Bath Towel wrapped tightly around hips!
    ctx.fillStyle = flash ? '#FFFFFF' : '#FAF8F2';
    ctx.strokeStyle = '#0B0E14';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-25, -14);
    ctx.lineTo(-22, -39);
    ctx.lineTo(22, -39);
    ctx.lineTo(25, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#C8372D';
    ctx.fillRect(-23, -24, 46, 5.5);
    ctx.fillStyle = '#FAF8F2';
    ctx.fillRect(dir * 16 - 5, -36, 10, 13);
    ctx.strokeRect(dir * 16 - 5, -36, 10, 13);

    // Broad Inverted-Triangle Muscular Bancho Upper Torso!
    ctx.fillStyle = flash ? '#FFFFFF' : '#F0C9A4';
    ctx.strokeStyle = '#0B0E14';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(-22, -39);
    ctx.lineTo(-32, -74);
    ctx.lineTo(32, -74);
    ctx.lineTo(22, -39);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // UKIYO-E FULL CHEST/SHOULDER TATTOOS (Indigo Hokusai Waves + Vermilion Koi!)
    if (!flash) {
      ctx.fillStyle = '#164A72';
      if (p2) {
        ctx.beginPath();
        ctx.moveTo(-29, -71);
        ctx.lineTo(-4, -71);
        ctx.lineTo(-4, -43);
        ctx.lineTo(-20, -43);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(29, -71);
        ctx.lineTo(4, -71);
        ctx.lineTo(4, -43);
        ctx.lineTo(20, -43);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#FAF8F2';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(-16, -58, 7, Math.PI, 0);
        ctx.arc(16, -58, 7, Math.PI, 0);
        ctx.stroke();
        ctx.fillStyle = '#E63946';
        ctx.beginPath();
        ctx.ellipse(dir * 14, -55, 7.5, 4.5, dir * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(250, 248, 242, 0.8)';
        ctx.lineWidth = 2.4;
        const steamOff = Math.sin(time * 8) * 3;
        ctx.beginPath();
        ctx.moveTo(-26, -74);
        ctx.quadraticCurveTo(-32 + steamOff, -86, -24, -96);
        ctx.moveTo(26, -74);
        ctx.quadraticCurveTo(32 - steamOff, -86, 24, -96);
        ctx.stroke();
      } else {
        ctx.fillRect(-10, -68, 20, 24);
        ctx.strokeStyle = '#FAF8F2';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, -56, 7, Math.PI, 0);
        ctx.stroke();
        ctx.fillStyle = '#8B1E2D';
        ctx.strokeStyle = '#0B0E14';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-34, -74);
        ctx.lineTo(-10, -74);
        ctx.lineTo(-13, -36);
        ctx.lineTo(-32, -32);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(34, -74);
        ctx.lineTo(10, -74);
        ctx.lineTo(13, -36);
        ctx.lineTo(32, -32);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = COLORS.yellow;
        ctx.fillRect(-13, -72, 4, 34);
        ctx.fillRect(9, -72, 4, 34);
      }
    }

    // Fierce Bancho Head + Neatly Folded White Onsen Towel on Top!
    drawTriggerHead(ctx, -87, 15.5, dir, '#0B0E14', '#F0C9A4', true, COLORS.yellow);
    ctx.fillStyle = '#FAF8F2';
    ctx.strokeStyle = '#0B0E14';
    ctx.lineWidth = 2.4;
    ctx.fillRect(-13, -109, 26, 8);
    ctx.strokeRect(-13, -109, 26, 8);
    ctx.fillStyle = '#C8372D';
    ctx.fillRect(-12, -106, 24, 2.8);

    // DYNAMIC GIANT CEDAR BATH TUB + SCULPTED MUSCULAR FRONT ARM GRIPPING IT!
    if (isWindup) {
      // Overhead trembling heave before giant smash!
      const jitter = Math.sin(time * 55) * 2.5;
      drawGiantCedarTub(ctx, dir * 4 + jitter, -128, -dir * 0.14, 1.15);
      drawMuscularArm(ctx, dir * 28, -68, dir * 44, -96, dir * 22, -118, 11, armSkin, armTattoo);
    } else if (isAttack) {
      // Full violent forward smash follow-through with manga motion arc!
      drawGiantCedarTub(ctx, dir * 48, -36, dir * 0.42, 1.18);
      drawMuscularArm(ctx, dir * 28, -68, dir * 46, -54, dir * 36, -34, 11, armSkin, armTattoo);
      ctx.strokeStyle = COLORS.yellow;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(dir * 18, -58, 52, dir > 0 ? -1.1 : Math.PI - 0.5, dir > 0 ? 0.5 : Math.PI + 1.1);
      ctx.stroke();
    } else {
      // Imposing Yakuza shoulder-hoist stride — giant bath tub perched high on his muscular shoulder!
      drawGiantCedarTub(ctx, dir * 34, -92 + swing * 0.25, -dir * 0.22, 1.1);
      drawMuscularArm(ctx, dir * 28, -68, dir * 48, -60, dir * 38, -80 + swing * 0.25, 11, armSkin, armTattoo);
    }
    ctx.restore();
    return true;
  }

  ctx.restore();
  return false;
}

export function drawSkinAccentsOnPlayer(ctx, skin, x, drawY, facingX, time) {
  if (!skin || skin.id === 'default') return;
  const dir = facingX >= 0 ? 1 : -1;
  ctx.save();
  ctx.translate(x, drawY);

  // 1. Onsen Haori: iconic neatly folded white hot-spring towel balanced on top of cap! (Zero glare!)
  if (skin.hasHeadTowel) {
    ctx.fillStyle = '#FAF8F2';
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2;
    ctx.fillRect(-9, -62, 18, 6);
    ctx.strokeRect(-9, -62, 18, 6);
    ctx.fillStyle = '#C8372D';
    ctx.fillRect(-9, -59, 18, 2);
  }
  // 2. Umbrella Coat: crisp translucent cyan rain-cape collar!
  if (skin.hasRainCollar) {
    ctx.fillStyle = 'rgba(0, 209, 255, 0.45)';
    ctx.strokeStyle = '#00D1FF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-14, -36);
    ctx.lineTo(14, -36);
    ctx.lineTo(18, -22);
    ctx.lineTo(-18, -22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // 3. Night King: sleek gold lapel trim!
  if (skin.goldTrim) {
    ctx.strokeStyle = COLORS.yellow;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-10, -35);
    ctx.lineTo(0, -18);
    ctx.lineTo(10, -35);
    ctx.stroke();
  }
  // 4. God EX Gloves: crisp crimson visor glint (restrained, zero screen glare!)
  if (skin.crimsonVisor) {
    ctx.fillStyle = COLORS.magenta;
    ctx.fillRect(dir * 2 - 6, -47, 12, 3.5);
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(dir * 12, -23, 5, 5);
  }
  ctx.restore();
}
