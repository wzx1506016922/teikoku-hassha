import { T } from './tuning.js';
import {
  ANOMALY_BY_ID,
  ARCHETYPES,
  BADGE_BY_ID,
  BADGE_CHARMS,
  COLORS,
  CROSS_SYNERGIES,
  DOJO_PRESETS,
  ENEMY_DEFS,
  HARD_PACT_BY_ID,
  PERK_BY_ID,
  PLAYER_SKINS,
  SKIN_BY_ID,
  STATIONS,
  TRAIN_CAR_EVENT_BY_ID,
  evaluateAchievements,
  getActiveStation,
  getComboRank,
  getDifficultyMeta,
  getRouteStationCount,
  clamp,
} from './defs.js';
import {
  drawBlackEggs,
  drawHakoneEnemyBody,
  drawHakoneFloorAndTerrain,
  drawHakoneLeftTrain,
  drawHakoneOverlays,
  drawSkinAccentsOnPlayer,
  drawSt01HakoneGate,
  isHakoneStage,
} from './hakone_render.js';

export function getUiHitboxes(state) {
  if (state.screen === 'title') {
    // Clean 4-Portal Manga Cover + Unified Right-Bottom Training Lab + Full-Width JR Station Utility Bar!
    return [
      { id: 'start_mainline', x: 42, y: 268, w: 336, h: 174 },
      { id: 'start_blitz', x: 572, y: 84, w: 318, h: 132 },
      { id: 'start_sandbox', x: 584, y: 482, w: 294, h: 34 },
      { id: 'start_tutorial', x: 584, y: 404, w: 294, h: 34 },
      { id: 'open_difficulty', x: 42, y: 458, w: 336, h: 66 },
      { id: 'start_boss_rush', x: 582, y: 232, w: 308, h: 118 },
      { id: 'open_wardrobe', x: 56, y: 551, w: 196, h: 34 },
      { id: 'open_codex', x: 264, y: 551, w: 196, h: 34 },
      { id: 'open_comic_replay', x: 472, y: 551, w: 196, h: 34 },
      { id: 'start_dojo', x: 584, y: 443, w: 294, h: 34 },
      { id: 'open_settings', x: 680, y: 551, w: 196, h: 34 },
    ];
  }
  if (state.screen === 'tutorial_done') {
    return [
      { id: 'tut_go_mainline', x: 146, y: 416, w: 224, h: 56 },
      { id: 'tut_go_blitz', x: 388, y: 416, w: 204, h: 56 },
      { id: 'tut_go_title', x: 610, y: 416, w: 204, h: 56 },
    ];
  }
  if (state.screen === 'draft') {
    const cards = [];
    const cardW = 264;
    const cardH = 314;
    const gap = 24;
    const totalW = state.draftChoices.length * cardW + Math.max(0, state.draftChoices.length - 1) * gap;
    const startX = (T.WORLD_W - totalW) * 0.5;
    for (let i = 0; i < state.draftChoices.length; i++) {
      cards.push({ id: `pick_${i}`, index: i, x: startX + i * (cardW + gap), y: 196, w: cardW, h: cardH });
    }
    cards.push({ id: 'draft_reroll', x: T.WORLD_W * 0.5 - 126, y: 520, w: 252, h: 34 });
    return cards;
  }
  if (state.screen === 'result') {
    return [
      { id: 'save_png', x: 92, y: 534, w: 184, h: 52 },
      { id: 'open_breakdown', x: 290, y: 534, w: 180, h: 52 },
      { id: 'retry_run', x: 484, y: 534, w: 174, h: 52 },
      { id: 'back_title', x: 672, y: 534, w: 184, h: 52 },
    ];
  }
  return [];
}

let platformCache = null;

// Preload all 5 unified Trigger/P5 flat-graphic newspaper front-page illustrations
const SCOOP_ART_URLS = Object.freeze({
  bulldoze: './assets/scoops/scoop-bulldoze.svg',
  parry: './assets/scoops/scoop-parry.svg',
  demo: './assets/scoops/scoop-demo.svg',
  hybrid: './assets/scoops/scoop-hybrid.svg',
  hakone: './assets/scoops/scoop-hakone.svg',
  defeat: './assets/scoops/scoop-defeat.svg',
});

const SCOOP_IMAGES = {};
const CUTIN_ART_URLS = Object.freeze({
  ult: './assets/cutins/cutin-ult.svg',
  umbrella: './assets/cutins/cutin-umbrella.svg',
  chief: './assets/cutins/cutin-chief.svg',
  giant: './assets/cutins/cutin-giant.svg',
  champagne: './assets/cutins/cutin-champagne.svg',
  ekiden: './assets/cutins/cutin-ekiden.svg',
  okami: './assets/cutins/cutin-okami.svg',
});
const CUTIN_IMAGES = {};

const RADIO_ART_URLS = Object.freeze({
  gruff: './assets/radio/radio-gruff.svg',
  panic: './assets/radio/radio-panic.svg',
});
const RADIO_IMAGES = {};

if (typeof Image !== 'undefined') {
  for (const [key, src] of Object.entries(SCOOP_ART_URLS)) {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    SCOOP_IMAGES[key] = img;
  }
  for (const [key, src] of Object.entries(CUTIN_ART_URLS)) {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    CUTIN_IMAGES[key] = img;
  }
  for (const [key, src] of Object.entries(RADIO_ART_URLS)) {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    RADIO_IMAGES[key] = img;
  }
}

function drawCoverImage(ctx, img, dx, dy, dw, dh) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return false;
  const scale = Math.max(dw / iw, dh / ih);
  const sw = dw / scale;
  const sh = dh / scale;
  const sx = (iw - sw) * 0.5;
  const sy = (ih - sh) * 0.5;
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
  return true;
}

function ensurePlatformCache() {
  if (platformCache) return platformCache;
  const off = document.createElement('canvas');
  off.width = T.WORLD_W;
  off.height = T.WORLD_H;
  const c = off.getContext('2d');

  const x0 = T.WALL_PAD;
  const y0 = T.TOP_HUD_H;
  const w = T.DOOR_ZONE_X - x0;
  const h = T.WORLD_H - T.WALL_PAD - y0;
  const wallH = 44;

  // 1. SHONEN JUMP CHIAROSCURO MANGA PAPER BASE (Jujutsu Kaisen Shibuya Station contrast!)
  // Right train-door apron glows pure crisp manga white (#FAF8F2), platform interior slightly warmer newsprint (#F0ECE1)
  c.fillStyle = '#F0ECE1';
  c.fillRect(x0, y0, w, h);
  c.fillStyle = '#FAF8F2';
  c.fillRect(T.DOOR_ZONE_X - 245, y0 + wallH, 245, h - wallH);

  // Subtle architectural concrete expansion slabs (NOT a cheap checkerboard!)
  c.strokeStyle = 'rgba(9, 10, 13, 0.22)';
  c.lineWidth = 1.1;
  c.beginPath();
  for (let x = x0 + 64; x < x0 + w - 30; x += 64) {
    c.moveTo(x, y0 + wallH);
    c.lineTo(x, y0 + h);
  }
  for (let y = y0 + wallH + 64; y < y0 + h; y += 64) {
    c.moveTo(x0, y);
    c.lineTo(x0 + w - 30, y);
  }
  c.stroke();

  // Heavy inked concrete structural expansion seams
  c.strokeStyle = 'rgba(9, 10, 13, 0.48)';
  c.lineWidth = 2.0;
  c.beginPath();
  for (let x = x0 + 192; x < x0 + w - 40; x += 192) {
    c.moveTo(x, y0 + wallH);
    c.lineTo(x, y0 + h);
  }
  c.stroke();

  // Deterministic manga newsprint ink grain & concrete grit (baked once, zero runtime cost!)
  let seed = 20261230;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  c.fillStyle = 'rgba(9, 10, 13, 0.11)';
  for (let i = 0; i < 820; i++) {
    const px = x0 + nextRand() * (w - 32);
    const py = y0 + wallH + nextRand() * (h - wallH - 4);
    const sz = nextRand() > 0.78 ? 2.0 : 1.15;
    c.fillRect(px, py, sz, sz);
  }

  // 2. DRAMATIC DIAGONAL OVERHEAD STEEL-GIRDER CAST SHADOWS & COARSE MANGA SCREENTONE (网点纸 + ベタ阴影!)
  c.save();
  c.beginPath();
  c.rect(x0, y0 + wallH, w - 32, h - wallH);
  c.clip();

  // Deep dramatic pitch-black triangular corner cast shadow on far upper-left & lower-left concourse
  c.fillStyle = 'rgba(9, 10, 13, 0.12)';
  c.beginPath();
  c.moveTo(x0, y0 + wallH);
  c.lineTo(x0 + 235, y0 + wallH);
  c.lineTo(x0, y0 + wallH + 250);
  c.closePath();
  c.fill();

  // Coarse Japanese manga halftone screentone bands cast by overhead station canopy beams!
  const shadowBands = [
    { xStart: x0 - 20, width: 150, dotR: 1.75 },
    { xStart: x0 + 250, width: 96, dotR: 1.45 },
    { xStart: x0 + 505, width: 112, dotR: 1.3 },
  ];
  c.fillStyle = 'rgba(9, 10, 13, 0.24)';
  for (let y = y0 + wallH + 2; y < y0 + h; y += 6.5) {
    const shift = (y - (y0 + wallH)) * 0.48;
    const rowOff = (Math.floor(y / 6.5) % 2) * 3.2;
    for (let b = 0; b < shadowBands.length; b++) {
      const band = shadowBands[b];
      const bx0 = band.xStart - shift;
      const bx1 = bx0 + band.width;
      const sx = Math.max(x0, Math.floor((bx0 - x0) / 6.5) * 6.5 + x0 + rowOff);
      const ex = Math.min(T.DOOR_ZONE_X - 36, bx1);
      for (let x = sx; x < ex; x += 6.5) {
        c.beginPath();
        c.arc(x, y, band.dotR, 0, Math.PI * 2);
        c.fill();
      }
    }
  }

  // Heavy inked drop-shadow cast directly beneath the 2.5D upper station wall + left concourse wall
  c.fillStyle = 'rgba(9, 10, 13, 0.34)';
  for (let y = y0 + wallH; y < y0 + wallH + 42; y += 6) {
    const rad = y < y0 + wallH + 14 ? 2.2 : y < y0 + wallH + 28 ? 1.5 : 0.9;
    for (let x = x0 + 4; x < T.DOOR_ZONE_X - 32; x += 7.5) {
      c.beginPath();
      c.arc(x, y, rad, 0, Math.PI * 2);
      c.fill();
    }
  }
  for (let y = y0 + wallH; y < y0 + h; y += 7) {
    for (let x = x0 + 4; x < x0 + 46; x += 7) {
      const rad = x < x0 + 18 ? 2.2 : x < x0 + 32 ? 1.45 : 0.85;
      c.beginPath();
      c.arc(x, y, rad, 0, Math.PI * 2);
      c.fill();
    }
  }
  c.restore();

  // 3. REALISTIC SHIBUYA-STYLE FLOOR STORYTELLING: Steel Manholes, Drainage Grates, Scuffed Queue Stencils!
  // Left concourse metal drainage grates
  for (let gy = y0 + 82; gy < y0 + h - 46; gy += 154) {
    c.fillStyle = '#D5D0C3';
    c.strokeStyle = '#090A0D';
    c.lineWidth = 2.2;
    c.fillRect(x0 + 8, gy, 20, 66);
    c.strokeRect(x0 + 8, gy, 20, 66);
    c.beginPath();
    for (let ly = gy + 6; ly < gy + 64; ly += 6) {
      c.moveTo(x0 + 10, ly);
      c.lineTo(x0 + 26, ly);
    }
    c.stroke();
  }

  // Inked Japanese steel floor inspection hatches (diamond-plate hatching!)
  const hatches = [
    { x: x0 + 132, y: y0 + 148, s: 44 },
    { x: x0 + 382, y: y0 + h - 106, s: 48 },
  ];
  for (let i = 0; i < hatches.length; i++) {
    const ht = hatches[i];
    c.fillStyle = '#DFDAD0';
    c.strokeStyle = '#090A0D';
    c.lineWidth = 2.4;
    c.fillRect(ht.x, ht.y, ht.s, ht.s);
    c.strokeRect(ht.x, ht.y, ht.s, ht.s);
    c.strokeRect(ht.x + 4, ht.y + 4, ht.s - 8, ht.s - 8);
    // Diamond-plate cross-hatch
    c.strokeStyle = 'rgba(9, 10, 13, 0.35)';
    c.lineWidth = 1.1;
    c.beginPath();
    for (let d = 8; d < ht.s - 4; d += 8) {
      c.moveTo(ht.x + d, ht.y + 5);
      c.lineTo(ht.x + 5, ht.y + d);
      c.moveTo(ht.x + ht.s - 5, ht.y + d);
      c.lineTo(ht.x + d, ht.y + ht.s - 5);
    }
    c.stroke();
    c.fillStyle = '#090A0D';
    c.fillRect(ht.x + ht.s * 0.5 - 5, ht.y + ht.s * 0.5 - 2, 10, 4);
  }

  // Bold pre-existing concrete battle cracks baked into edges
  const baseCracks = [
    [
      [x0 + 82, y0 + 116],
      [x0 + 108, y0 + 128],
      [x0 + 124, y0 + 119],
      [x0 + 148, y0 + 134],
    ],
    [
      [x0 + 305, y0 + h - 78],
      [x0 + 332, y0 + h - 62],
      [x0 + 358, y0 + h - 72],
    ],
    [
      [x0 + 218, y0 + 320],
      [x0 + 240, y0 + 334],
      [x0 + 252, y0 + 356],
    ],
  ];
  c.strokeStyle = 'rgba(9, 10, 13, 0.45)';
  c.lineWidth = 1.7;
  for (let i = 0; i < baseCracks.length; i++) {
    const pts = baseCracks[i];
    c.beginPath();
    c.moveTo(pts[0][0], pts[0][1]);
    for (let j = 1; j < pts.length; j++) c.lineTo(pts[j][0], pts[j][1]);
    c.stroke();
  }

  // Crisp Japanese Railway Floor Boarding Lanes ("01~03 整列乗車 / 2列待機 / 足元注意")
  c.save();
  for (let i = 0; i < 3; i++) {
    const by = y0 + 34 + i * 176;
    const lx = T.DOOR_ZONE_X - 182;
    const ly = by + 22;
    const lw = 128;
    const lh = 98;
    c.strokeStyle = '#090A0D';
    c.lineWidth = 2.6;
    c.strokeRect(lx, ly, lw, lh);
    c.fillStyle = '#090A0D';
    c.fillRect(lx, ly, 28, 20);
    c.fillStyle = '#FFFFFF';
    c.font = '900 11.5px monospace';
    c.textAlign = 'center';
    c.fillText(`0${i + 1}`, lx + 14, ly + 14);
    c.fillStyle = 'rgba(9, 10, 13, 0.1)';
    c.fillRect(lx + 28, ly, lw - 28, 20);
    c.fillStyle = '#090A0D';
    c.font = '900 10.5px sans-serif';
    c.fillText('整列乘车 · 2列', lx + 78, ly + 14);
    // Bold directional floor queue arrow painted onto concrete
    c.fillStyle = 'rgba(9, 10, 13, 0.14)';
    c.beginPath();
    c.moveTo(lx + 20, ly + 46);
    c.lineTo(lx + 86, ly + 46);
    c.lineTo(lx + 86, ly + 36);
    c.lineTo(lx + 114, ly + 56);
    c.lineTo(lx + 86, ly + 76);
    c.lineTo(lx + 86, ly + 66);
    c.lineTo(lx + 20, ly + 66);
    c.closePath();
    c.fill();
    c.fillStyle = 'rgba(9, 10, 13, 0.55)';
    c.font = '900 10px sans-serif';
    c.fillText('足元注意 ▶', lx + 64, ly + 60);
    c.setLineDash([7, 5]);
    c.strokeStyle = 'rgba(9, 10, 13, 0.42)';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(lx + 6, ly + 86);
    c.lineTo(lx + lw - 6, ly + 86);
    c.stroke();
    c.setLineDash([]);
  }
  c.restore();

  // 4. HIGH-DETAIL 2.5D SHIBUYA/JR STATION ARCHITECTURAL BACK-WALL (44px deep — Lockers, Signboard, Posters, Columns!)
  c.fillStyle = '#14171E';
  c.fillRect(x0, y0, w, wallH);

  // Crisp ceramic Japanese underground station tile grid
  c.strokeStyle = 'rgba(250, 248, 242, 0.17)';
  c.lineWidth = 1;
  c.beginPath();
  for (let tx = x0; tx < x0 + w; tx += 16) {
    c.moveTo(tx, y0);
    c.lineTo(tx, y0 + wallH - 6);
  }
  for (let ty = y0 + 12; ty < y0 + wallH - 6; ty += 12) {
    c.moveTo(x0, ty);
    c.lineTo(x0 + w, ty);
  }
  c.stroke();

  // Heavy pitch-black baseboard & top concrete cornice beam
  c.fillStyle = '#090A0D';
  c.fillRect(x0, y0, w, 5);
  c.fillRect(x0, y0 + wallH - 6, w, 6);

  // Bank of Japanese Coin Lockers (コインロッカー) on left back wall!
  const lockerX = x0 + 26;
  const lockerY = y0 + 6;
  c.fillStyle = '#E5E1D6';
  c.strokeStyle = '#090A0D';
  c.lineWidth = 2.2;
  c.fillRect(lockerX, lockerY, 102, 33);
  c.strokeRect(lockerX, lockerY, 102, 33);
  for (let col = 0; col < 6; col++) {
    const lx = lockerX + col * 17;
    c.strokeRect(lx, lockerY, 17, 16.5);
    c.strokeRect(lx, lockerY + 16.5, 17, 16.5);
    // Tiny lock cylinder + vent slits
    c.fillStyle = '#090A0D';
    c.fillRect(lx + 12, lockerY + 7, 2.5, 4);
    c.fillRect(lx + 12, lockerY + 23, 2.5, 4);
    c.fillRect(lx + 3, lockerY + 3, 7, 1.5);
    c.fillRect(lx + 3, lockerY + 19.5, 7, 1.5);
  }

  // 3 Bold Hand-Inked Shonen-Manga Railway Advertising Posters (with diagonal ink slashes!)
  const posters = [
    { x: x0 + 382, w: 72, tag: '終電厳守', sub: '23:59', accent: COLORS.magenta },
    { x: x0 + 464, w: 68, tag: '生ビール', sub: '満員', accent: COLORS.yellow },
    { x: x0 + 622, w: 72, tag: '湘南特急', sub: 'JR', accent: COLORS.cyan },
  ];
  for (let i = 0; i < posters.length; i++) {
    const p = posters[i];
    c.fillStyle = '#FAF8F2';
    c.fillRect(p.x, y0 + 7, p.w, 30);
    c.strokeStyle = '#090A0D';
    c.lineWidth = 2.4;
    c.strokeRect(p.x, y0 + 7, p.w, 30);
    c.fillStyle = p.accent;
    c.fillRect(p.x + 2, y0 + 9, 13, 26);
    c.fillStyle = '#090A0D';
    c.fillRect(p.x + 15, y0 + 9, 2, 26);
    c.font = '900 10.5px sans-serif';
    c.textAlign = 'center';
    c.fillText(p.tag, p.x + 44, y0 + 22);
    c.fillStyle = '#090A0D';
    c.fillRect(p.x + 21, y0 + 26, p.w - 26, 8);
    c.fillStyle = '#FFFFFF';
    c.font = '900 7.5px monospace';
    c.fillText(p.sub, p.x + 44, y0 + 32.5);
  }

  // Red Emergency Stop / Fire Hydrant Cabinet (`非常`)
  c.fillStyle = COLORS.magenta;
  c.strokeStyle = '#090A0D';
  c.lineWidth = 2.2;
  c.fillRect(x0 + 544, y0 + 9, 26, 28);
  c.strokeRect(x0 + 544, y0 + 9, 26, 28);
  c.fillStyle = '#FFFFFF';
  c.fillRect(x0 + 548, y0 + 13, 18, 12);
  c.fillStyle = '#090A0D';
  c.font = '900 8.5px sans-serif';
  c.textAlign = 'center';
  c.fillText('非常', x0 + 557, y0 + 22);

  // 4 Heavy Concrete Structural Station Pillars with pitch-black BETA faces & crisp G-pen hatching!
  const pillarXs = [x0 + 144, x0 + 344, x0 + 584, x0 + 710];
  for (let i = 0; i < pillarXs.length; i++) {
    const px = pillarXs[i];
    c.fillStyle = '#E6E2D6';
    c.fillRect(px, y0, 26, wallH + 5);
    c.fillStyle = '#090A0D';
    c.fillRect(px + 17, y0, 9, wallH + 5);
    c.strokeStyle = '#090A0D';
    c.lineWidth = 2.6;
    c.strokeRect(px, y0, 26, wallH + 5);
    // Horizontal G-pen concrete shadow hatching
    c.lineWidth = 1.25;
    c.beginPath();
    for (let hy = y0 + 5; hy < y0 + wallH + 2; hy += 5) {
      c.moveTo(px + 3, hy);
      c.lineTo(px + 14, hy);
    }
    c.stroke();
    // Yellow/black pillar caution band near base
    c.fillStyle = COLORS.yellow;
    c.fillRect(px + 1, y0 + wallH - 9, 15, 8);
    c.fillStyle = '#090A0D';
    c.fillRect(px + 5, y0 + wallH - 9, 4, 8);
    c.fillRect(px + 12, y0 + wallH - 9, 4, 8);
  }

  // Hanging Illuminated Double-Sided JR Station Signboard (◀ 茅崎 | 平冢 | 大矶 ▶) suspended by twin steel rods!
  const sbX = x0 + 182;
  const sbW = 152;
  c.fillStyle = '#090A0D';
  c.fillRect(sbX + 18, y0, 4, 8);
  c.fillRect(sbX + sbW - 22, y0, 4, 8);
  c.fillRect(sbX + 4, y0 + 10, sbW, 28); // hard offset drop ink shadow
  c.fillStyle = '#FFFFFF';
  c.strokeStyle = '#090A0D';
  c.lineWidth = 2.8;
  c.fillRect(sbX, y0 + 7, sbW, 27);
  c.strokeRect(sbX, y0 + 7, sbW, 27);
  // Iconic JR green-black-yellow direction ribbon inside signboard
  c.fillStyle = '#090A0D';
  c.fillRect(sbX + 2, y0 + 24, sbW - 4, 8);
  c.fillStyle = COLORS.yellow;
  c.fillRect(sbX + 44, y0 + 25.5, 64, 5);
  c.fillStyle = '#090A0D';
  c.font = '900 12.5px sans-serif';
  c.textAlign = 'center';
  c.fillText('平 冢 站', sbX + sbW * 0.5, y0 + 21);
  c.font = '900 8.5px sans-serif';
  c.fillStyle = '#FFFFFF';
  c.textAlign = 'left';
  c.fillText('◀ 茅崎', sbX + 6, y0 + 31);
  c.textAlign = 'right';
  c.fillText('大矶 ▶', sbX + sbW - 6, y0 + 31);

  // Digital Hanging Station Clock (23:59)
  c.fillStyle = '#090A0D';
  c.fillRect(x0 + 744, y0 + 9, 54, 22);
  c.strokeStyle = '#FFFFFF';
  c.lineWidth = 1.6;
  c.strokeRect(x0 + 746, y0 + 11, 50, 18);
  c.fillStyle = COLORS.yellow;
  c.font = '900 11.5px monospace';
  c.textAlign = 'center';
  c.fillText('23:59', x0 + 771, y0 + 24);

  // 5. JUMP SPOT-COLOR SAFETY-YELLOW TACTILE STRIP (点字ブロック) + HEAVY BLACK INK BORDERS!
  const stripW = 24;
  const stripX = T.DOOR_ZONE_X - stripW - 8;
  c.fillStyle = COLORS.yellow;
  c.fillRect(stripX, y0, stripW, h);

  c.fillStyle = '#090A0D';
  c.fillRect(stripX - 3.5, y0, 3.5, h);
  c.fillRect(T.DOOR_ZONE_X - 8, y0, 8, h);

  c.strokeStyle = 'rgba(9, 10, 13, 0.38)';
  c.lineWidth = 1.3;
  c.beginPath();
  for (let y = y0 + 24; y < y0 + h; y += 24) {
    c.moveTo(stripX, y);
    c.lineTo(stripX + stripW, y);
  }
  c.stroke();
  for (let y = y0 + 8; y < y0 + h - 8; y += 18) {
    c.fillStyle = '#090A0D';
    c.fillRect(stripX + 4, y + 1.5, 5, 5);
    c.fillRect(stripX + 14, y + 1.5, 5, 5);
    c.fillStyle = '#FFF7BF';
    c.fillRect(stripX + 4, y, 4, 4);
    c.fillRect(stripX + 14, y, 4, 4);
  }

  platformCache = off;
  return platformCache;
}

export function renderFrame(
  ctx,
  state,
  vfx,
  pointer,
  debugEnabled,
  audioMuted,
  fps,
  bgmMuted = false,
  contrastMode = 'standard'
) {
  if (state.screen === 'title') {
    drawTitleScreen(ctx, state, pointer, vfx);
    return;
  }

  ctx.save();

  // Hard-edge rendering (no shadowBlur anywhere)
  ctx.fillStyle = '#0B0E14';
  ctx.fillRect(0, 0, T.WORLD_W, T.WORLD_H);

  // Apply Sakuga camera Zoom Punch + directional impact shake
  if (vfx.zoomPunch > 0.0005) {
    const zScale = 1 + vfx.zoomPunch;
    const fx = T.WORLD_W * 0.5 + (vfx.zoomFocusX - T.WORLD_W * 0.5) * 0.35;
    const fy = T.WORLD_H * 0.5 + (vfx.zoomFocusY - T.WORLD_H * 0.5) * 0.35;
    ctx.translate(fx, fy);
    ctx.scale(zScale, zScale);
    ctx.translate(-fx, -fy);
  }
  ctx.translate(Math.round(vfx.shakeOffsetX), Math.round(vfx.shakeOffsetY));

  if (state.stageType === 'train_car') {
    drawTrainCarEnvironment(ctx, state);
    drawFloorZones(ctx, state.floorZones);
    drawFloorDecals(ctx, vfx.decals);
  } else if (isHakoneStage(state)) {
    drawHakoneFloorAndTerrain(ctx, state);
    drawFloorZones(ctx, state.floorZones);
    drawFloorDecals(ctx, vfx.decals);
    drawHardWalls(ctx, vfx.borderCracks);
    drawHakoneLeftTrain(ctx, state);
    drawStationAtmosphere(ctx, state, false);
  } else {
    drawPlatformFloor(ctx, state);
    drawStationLandmarks(ctx, state);
    drawEscalators(ctx, state);
    drawTrainDoorZone(ctx, state, vfx);
    drawBossHazardZone(ctx, state);
    drawHazardLanes(ctx, state);
    drawFloorZones(ctx, state.floorZones);
    drawFloorDecals(ctx, vfx.decals);
    drawHardWalls(ctx, vfx.borderCracks);
    drawLeftExpressTrain(ctx, state);
    drawSt01HakoneGate(ctx, state);
    drawTrackSwitch(ctx, state);
    drawStationAtmosphere(ctx, state, false);
  }
  drawBlackEggs(ctx, state);

  // Enemy telegraphs, incoming drop rings & grab aim drawn on floor below entities
  drawPendingDrops(ctx, state.pendingDrops);
  drawEnemyTelegraphs(ctx, state);
  drawGrabThrowAim(ctx, state);

  // Dash afterimages, geometric floor dust puffs, bespoke skin motifs & ground-level blast rings (STRICT Z-ORDER: never block actors!)
  const cleanVfxMode = Boolean(state.settings && state.settings.cleanVfx);
  if (!cleanVfxMode) {
    drawDustPuffs(ctx, vfx.dustPuffs);
    drawSkinParticles(ctx, vfx.skinParticles);
    drawAfterimages(ctx, vfx.afterimages);
    drawRings(ctx, vfx.rings);
    drawPolyBursts(ctx, vfx.polyBursts);
  } else {
    // Clean VFX esports mode: keep subtle tactical rings only, hide all heavy floor clutter!
    ctx.save();
    ctx.globalAlpha = 0.48;
    drawRings(ctx, vfx.rings);
    ctx.restore();
  }
  drawPickups(ctx, state.pickups, state.time);

  // Depth-sorted entities (props, train grab-poles, enemies, player) by ground y
  const drawList = [];
  if (state.stageType === 'train_car' && state.trainCarPoles) {
    for (let i = 0; i < state.trainCarPoles.length; i++) {
      drawList.push({ y: state.trainCarPoles[i].y, kind: 'pole', ref: state.trainCarPoles[i] });
    }
  }
  for (let i = 0; i < state.crates.length; i++) {
    drawList.push({ y: state.crates[i].y, kind: 'crate', ref: state.crates[i] });
  }
  for (let i = 0; i < state.vendingMachines.length; i++) {
    drawList.push({ y: state.vendingMachines[i].y, kind: 'vending', ref: state.vendingMachines[i] });
  }
  for (let i = 0; i < state.glassGates.length; i++) {
    drawList.push({ y: state.glassGates[i].y, kind: 'glass', ref: state.glassGates[i] });
  }
  if (state.extinguishers) {
    for (let i = 0; i < state.extinguishers.length; i++) {
      if (state.extinguishers[i].alive) {
        drawList.push({ y: state.extinguishers[i].y, kind: 'extinguisher', ref: state.extinguishers[i] });
      }
    }
  }
  for (let i = 0; i < state.enemies.length; i++) {
    drawList.push({ y: state.enemies[i].y, kind: 'enemy', ref: state.enemies[i] });
  }
  drawList.push({ y: state.player.y, kind: 'player', ref: state.player });
  drawList.sort((a, b) => a.y - b.y);

  const nightMode = isNightBranch(state);
  renderNightNegative = nightMode;
  try {
    for (let i = 0; i < drawList.length; i++) {
      const item = drawList[i];
      if (nightMode && (item.kind === 'crate' || item.kind === 'vending' || item.kind === 'glass' || item.kind === 'extinguisher')) {
        const ref = item.ref;
        const rx = item.kind === 'glass' ? ref.hw + 6 : (ref.r || 20) + 5;
        const ry = item.kind === 'glass' ? ref.hh * 0.5 : (ref.r || 20) * 0.44;
        ctx.save();
        ctx.strokeStyle = 'rgba(250, 248, 242, 0.55)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(ref.x, ref.y + 3, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      if (item.kind === 'pole') {
        drawTrainGrabPole(ctx, item.ref, state);
      } else if (item.kind === 'crate') {
        drawBeerCrate(
          ctx,
          item.ref,
          state.time,
          state.grabPreviewKind === 'crate' && state.grabPreviewId === item.ref.id
        );
      } else if (item.kind === 'vending') {
        drawVendingMachine(ctx, item.ref, state.time);
      } else if (item.kind === 'glass') {
        drawGlassGate(ctx, item.ref);
      } else if (item.kind === 'extinguisher') {
        drawExtinguisher(ctx, item.ref, state.time);
      } else if (item.kind === 'enemy') {
        drawEnemy(
          ctx,
          item.ref,
          state.time,
          state.grabPreviewKind === 'enemy' && state.grabPreviewId === item.ref.id,
          vfx,
          nightMode
        );
      } else {
        drawPlayer(ctx, item.ref, state.time, state, vfx);
      }
    }
  } finally {
    renderNightNegative = false;
  }

  // Tumbling Slow-Mo Boss KO Ghost flying across platform during Finisher!
  if (vfx.bossKoGhost) {
    const g = vfx.bossKoGhost;
    const alpha = clamp(g.life / 0.35, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    vfx.tumbleAngles.set(-999, g.rot);
    drawEnemy(
      ctx,
      {
        id: -999,
        kind: g.kind,
        x: g.x,
        y: g.y,
        z: g.z,
        vx: g.vx,
        vy: g.vy,
        r: g.isOkamiBoss ? 34 : g.isEkidenBoss ? 30 : g.isChampagneBoss ? 34 : g.isMidBoss ? 28 : 42,
        facingX: g.vx >= 0 ? -1 : 1,
        facingY: 0,
        squashX: 1.15,
        squashY: 0.88,
        hp: 0,
        maxHp: 1,
        armor: 0,
        maxArmor: 0,
        bossPhase: 2,
        aiState: 'stun',
        stunTimer: 1,
        hitFlashTimer: Math.floor(vfx.uiTime * 28) % 2 === 0 ? 0.1 : 0,
        alive: true,
        dying: true,
        grabbed: false,
        launched: true,
        parried: false,
        isBoss: true,
        isMidBoss: g.isMidBoss,
        isUmbrellaBoss: g.isUmbrellaBoss,
        isChampagneBoss: Boolean(g.isChampagneBoss),
        isEkidenBoss: Boolean(g.isEkidenBoss),
        isOkamiBoss: Boolean(g.isOkamiBoss),
        umbrellaGuardActive: false,
        isAmbient: true,
      },
      vfx.uiTime,
      false,
      vfx
    );
    ctx.restore();
  }

  // Flying projectiles (soda cans / glass shards)
  drawProjectiles(ctx, state.projectiles);

  // Overdrive departure sweeping wind wall
  if (state.ultSweep && state.ultSweep.active) {
    drawUltSweepWave(ctx, state.ultSweep);
  }

  // Crisp foreground VFX (Bleach drybrush ink arcs + JJK Black Flash lightning + Shunpo trail + Speech Bubbles!)
  // NOTE: Blast rings & poly bursts were moved UNDER entities for 50ms combat clarity; glints punch ON TOP!
  if (!cleanVfxMode) {
    drawShunpoTrails(ctx, vfx.shunpoTrails);
    drawSlashArcs(ctx, vfx.slashArcs);
    drawBlackFlashes(ctx, vfx.blackFlashes);
    drawStarbursts(ctx, vfx.starbursts);
    drawParticles(ctx, vfx.particles, false);
  } else {
    // Clean VFX esports mode: sleek translucent slashes/shunpo trails, zero screen-cluttering lightning/starbursts!
    ctx.save();
    ctx.globalAlpha = 0.45;
    drawShunpoTrails(ctx, vfx.shunpoTrails);
    drawSlashArcs(ctx, vfx.slashArcs);
    ctx.restore();
    drawParticles(ctx, vfx.particles, true);
  }
  drawArmorShards(ctx, vfx.armorShards);
  drawHighPriorityGlints(ctx, state);
  drawStationAtmosphere(ctx, state, true);
  drawHakoneOverlays(ctx, state);
  drawSpeechBubbles(ctx, vfx.speechBubbles);
  drawShunpoPrompt(ctx, state, pointer);

  // Dynamic Shonen Jump outer-edge action speedlines (ベタフラッシュ) during Dash / Charge / High Combo!
  if (!cleanVfxMode) {
    drawActionSpeedlines(ctx, state);
  }

  // Foreground swaying commuter handstraps inside the speeding Train Car!
  if (state.stageType === 'train_car') {
    drawTrainCarForeground(ctx, state);
  }

  // Promare Color Clash frame speedlines & banner when 200% train dispatch triggers!
  if (state.colorRushTimer > 0) {
    if (!cleanVfxMode) {
      drawColorRushOverlay(ctx, state);
    } else {
      // Clean VFX mode: minimal razor-thin top-border indicator only (zero radial glare!)
      ctx.save();
      ctx.fillStyle = COLORS.cyan;
      ctx.fillRect(0, T.TOP_HUD_H, T.WORLD_W, 4);
      ctx.fillStyle = '#090A0D';
      ctx.fillRect(T.WORLD_W * 0.5 - 88, T.TOP_HUD_H + 4, 176, 20);
      ctx.strokeStyle = COLORS.yellow;
      ctx.lineWidth = 2;
      ctx.strokeRect(T.WORLD_W * 0.5 - 88, T.TOP_HUD_H + 4, 176, 20);
      ctx.fillStyle = COLORS.yellow;
      ctx.font = '900 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`★ 彩页爆发 ${state.colorRushTimer.toFixed(1)}s`, T.WORLD_W * 0.5, T.TOP_HUD_H + 18);
      ctx.restore();
    }
  }

  // Oversized manga SFX break past the panel borders (破框拟声词 — trimmed in Clean VFX mode!)
  if (!cleanVfxMode) {
    drawComicTexts(ctx, vfx.comicTexts);
  }

  // Dynamic railway-manga aim reticle
  drawReticle(ctx, pointer, state);

  if (debugEnabled) {
    drawDebugOverlay(ctx, state, vfx, fps);
  }

  ctx.restore();

  // Live non-blocking Shonen Jump combat cut-in manga panel (suppressed in Clean VFX mode!)
  if (
    !cleanVfxMode &&
    vfx.mangaPanel &&
    vfx.mangaPanel.timer > 0 &&
    vfx.ultCutinTimer <= 0 &&
    !(vfx.bossCutin && vfx.bossCutin.timer > 0)
  ) {
    drawMangaCutinPanel(ctx, vfx);
  }

  // PLAYABLE MANGA PAGE PANELS: Top-Right Live Car-Cram Panel + Bottom-Left Stationmaster Radio Reaction Panel!
  if (state.screen === 'playing' && vfx.ultCutinTimer <= 0 && !(vfx.bossCutin && vfx.bossCutin.timer > 0)) {
    if (state.stageType === 'platform') {
      drawLiveCarCramPanel(ctx, state, vfx);
    }
    if (vfx.radioPanel && vfx.radioPanel.timer > 0) {
      drawStationmasterRadioPanel(ctx, vfx);
    }
  }

  const cleanVfx = Boolean(state.settings && state.settings.cleanVfx);
  // Full-screen hard-edge flashes & Trigger-style cut-ins (outside camera shake)
  if (vfx.ultCutinTimer > 0) {
    drawUltCutin(ctx, vfx.ultCutinTimer);
  } else if (vfx.bossCutin && vfx.bossCutin.timer > 0) {
    drawBossCutin(ctx, vfx.bossCutin);
  } else if (vfx.invertFrames > 0 && !cleanVfx) {
    if (contrastMode === 'standard') {
      ctx.save();
      ctx.globalCompositeOperation = 'difference';
      ctx.fillStyle = COLORS.white;
      ctx.fillRect(0, 0, T.WORLD_W, T.WORLD_H);
      ctx.restore();
    } else if (contrastMode === 'soft') {
      ctx.save();
      ctx.fillStyle = 'rgba(0, 209, 255, 0.16)';
      ctx.fillRect(0, 0, T.WORLD_W, T.WORLD_H);
      ctx.restore();
    }
  } else if (vfx.flashAlpha > 0.01 && vfx.flashColor && !cleanVfx) {
    const flashMult = contrastMode === 'night' ? 0.3 : contrastMode === 'soft' ? 0.5 : 1;
    ctx.save();
    ctx.globalAlpha = vfx.flashAlpha * flashMult;
    ctx.fillStyle = vfx.flashColor;
    ctx.fillRect(0, 0, T.WORLD_W, T.WORLD_H);
    ctx.restore();
  }

  // Anti-Glare Crisp 4-Corner Crimson Danger Frame Pulse on Player Hurt (zero center obstruction!)
  if (vfx.hurtVignetteTimer > 0 && state.screen === 'playing') {
    const ht = clamp(vfx.hurtVignetteTimer / 0.28, 0, 1);
    const barW = Math.round(14 + ht * 10);
    ctx.save();
    ctx.globalAlpha = 0.25 + ht * 0.65;
    ctx.fillStyle = COLORS.magenta;
    // Crisp outer perimeter frame only (strictly outside center playfield!)
    ctx.fillRect(0, T.TOP_HUD_H, T.WORLD_W, barW * 0.65);
    ctx.fillRect(0, T.WORLD_H - barW * 0.65, T.WORLD_W, barW * 0.65);
    ctx.fillRect(0, T.TOP_HUD_H, barW, T.WORLD_H - T.TOP_HUD_H);
    ctx.fillRect(T.WORLD_W - barW, T.TOP_HUD_H, barW, T.WORLD_H - T.TOP_HUD_H);
    // Crisp corner L-brackets with black manga ink accent
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 3;
    ctx.strokeRect(barW, T.TOP_HUD_H + barW * 0.65, T.WORLD_W - barW * 2, T.WORLD_H - T.TOP_HUD_H - barW * 1.3);
    ctx.restore();
  }

  // Stylish Cyan Bullet-Time Manga Speed-Frame Border during 《擦身极意》 Just-Dodge!
  if (state.player && (state.player.justDodgeSlowTimer || 0) > 0 && state.screen === 'playing') {
    const jt = clamp(state.player.justDodgeSlowTimer / T.JUST_DODGE_SLOW_SEC, 0, 1);
    ctx.save();
    ctx.strokeStyle = `rgba(0, 209, 255, ${(0.45 + jt * 0.45).toFixed(3)})`;
    ctx.lineWidth = 10;
    ctx.strokeRect(5, T.TOP_HUD_H + 5, T.WORLD_W - 10, T.WORLD_H - T.TOP_HUD_H - 10);
    ctx.fillStyle = `rgba(0, 209, 255, ${(jt * 0.1).toFixed(3)})`;
    ctx.fillRect(0, T.TOP_HUD_H, T.WORLD_W, T.WORLD_H - T.TOP_HUD_H);
    ctx.restore();
  }

  // Brief stylish manga camera-flash blind overlay when hit by Flash Streamer!
  if (state.player && (state.player.blindTimer || 0) > 0 && state.screen === 'playing') {
    const ba = clamp(state.player.blindTimer / T.FLASH_BLIND_SEC, 0, 1);
    const mult = contrastMode === 'night' ? 0.25 : contrastMode === 'soft' ? 0.4 : 0.58;
    ctx.save();
    ctx.fillStyle = `rgba(255, 250, 224, ${(ba * mult).toFixed(3)})`;
    ctx.fillRect(0, T.TOP_HUD_H, T.WORLD_W, T.WORLD_H - T.TOP_HUD_H);
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(T.WORLD_W * 0.5 - 110, T.TOP_HUD_H + 54, 220, 28);
    ctx.strokeStyle = COLORS.yellow;
    ctx.lineWidth = 2.4;
    ctx.strokeRect(T.WORLD_W * 0.5 - 110, T.TOP_HUD_H + 54, 220, 28);
    ctx.fillStyle = COLORS.yellow;
    ctx.font = '900 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('📸 闪光目眩! 移速降低', T.WORLD_W * 0.5, T.TOP_HUD_H + 73);
    ctx.restore();
  }

  drawHud(ctx, state, audioMuted, debugEnabled, bgmMuted, vfx);
  drawBossHud(ctx, state);

  if (state.screen === 'playing') {
    if (!vfx.finisherBanner) {
      drawStationBanners(ctx, state);
    }
    if (state.mode === 'tutorial') {
      drawTutorialHudCard(ctx, state);
    }
    drawDojoAndTimingOverlay(ctx, state);
  } else if (state.screen === 'tutorial_done') {
    drawTutorialDoneOverlay(ctx, state, pointer);
  } else if (state.screen === 'draft') {
    drawDraftOverlay(ctx, state, pointer);
  } else if (state.screen === 'result') {
    drawResultOverlay(ctx, state, pointer);
  }

  // Unobstructed Dramatic Boss Slow-Mo Finisher Overlay (rendered ABOVE station banners!)
  if (vfx.finisherBanner && vfx.finisherBanner.timer > 0) {
    drawBossFinisherOverlay(ctx, vfx);
  }

  // 0.88s Shonen Jump Train-Door Slam Wipe Transition (rendered above everything for seamless cinematic cut!)
  if (vfx.stageTransition && vfx.stageTransition.timer > 0) {
    drawStageTransition(ctx, vfx.stageTransition);
  }
}

let renderNightNegative = false;

function isDarkHexColor(col) {
  if (typeof col !== 'string' || col[0] !== '#' || col.length !== 7) return false;
  const r = parseInt(col.slice(1, 3), 16);
  const g = parseInt(col.slice(3, 5), 16);
  const b = parseInt(col.slice(5, 7), 16);
  // Relative luminance < 95 => dark/muted suit/hair/trousers that should film-negative invert cleanly!
  return 0.299 * r + 0.587 * g + 0.114 * b < 95;
}

function isNightBranch(state) {
  return Boolean(
    state &&
      state.mode === 'mainline' &&
      state.route === 'shinjuku' &&
      (state.stationIndex || 0) >= 4
  );
}

function drawPlatformFloor(ctx, state) {
  ctx.drawImage(ensurePlatformCache(), 0, 0);

  const stIdx = clamp(state.stationIndex || 0, 0, 5);
  const nightMode = isNightBranch(state);
  const x0 = T.WALL_PAD;
  const y0 = T.TOP_HUD_H + 44;
  const w = T.DOOR_ZONE_X - x0;
  const h = T.WORLD_H - T.WALL_PAD - y0;
  const t = state.time || 0;

  // DESIGN A+C:
  // - Mainline ST-01..ST-06: Strict High-Value Bright Manga Paper (80-88% L) with distinct architectural tile paving!
  // - Shinjuku Branch ST-05B/ST-06B: Inverted Sin-City Midnight Noir Manga (clean monochrome dark ground + white linework, ZERO semantic red/gold floor clutter!)
  if (state.mode === 'mainline') {
    ctx.save();
    if (stIdx === 1) {
      // ST-02 茅崎暴雨: Cool storm-blue wet paper wash + crisp rainwater specular sheen
      ctx.fillStyle = 'rgba(20, 62, 108, 0.14)';
      ctx.fillRect(x0, y0, w, h);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(x0 + 60 + i * 190, y0);
        ctx.lineTo(x0 + 130 + i * 190, y0);
        ctx.lineTo(x0 + 25 + i * 190, y0 + h);
        ctx.lineTo(x0 - 45 + i * 190, y0 + h);
        ctx.closePath();
        ctx.fill();
      }
    } else if (stIdx === 2) {
      // ST-03 藤泽换乘: Coastal Enoden bright jade-cream deck trim + subtle horizontal wooden plank seams
      ctx.fillStyle = 'rgba(28, 124, 84, 0.08)';
      ctx.fillRect(x0, y0, w, h);
      ctx.strokeStyle = 'rgba(28, 124, 84, 0.16)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let py = y0 + 28; py < y0 + h; py += 28) {
        ctx.moveTo(x0, py);
        ctx.lineTo(x0 + w - 34, py);
      }
      ctx.stroke();
      ctx.fillStyle = '#1C7C54';
      ctx.fillRect(x0, y0, w - 34, 7);
      ctx.fillRect(x0, y0 + h - 7, w - 34, 7);
      ctx.fillStyle = 'rgba(28, 124, 84, 0.18)';
      ctx.font = '900 40px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('江ノ電 乗換 // FUJISAWA', x0 + w * 0.48, y0 + h * 0.53);
    } else if (stIdx === 3) {
      // ST-04 横滨居酒屋: Warm vintage ivory-paper wash + classic Yokohama brick-joint masonry band (stays high-value!)
      ctx.fillStyle = 'rgba(180, 110, 48, 0.08)';
      ctx.fillRect(x0, y0, w, h);
      ctx.strokeStyle = 'rgba(143, 49, 40, 0.22)';
      ctx.lineWidth = 1.5;
      const bandY = y0 + h * 0.5 - 38;
      ctx.strokeRect(x0 + 8, bandY, w - 48, 76);
      ctx.beginPath();
      ctx.moveTo(x0 + 8, bandY + 38);
      ctx.lineTo(x0 + w - 40, bandY + 38);
      for (let bx = x0 + 38; bx < x0 + w - 48; bx += 44) {
        ctx.moveTo(bx, bandY);
        ctx.lineTo(bx, bandY + 38);
        ctx.moveTo(bx + 22, bandY + 38);
        ctx.lineTo(bx + 22, bandY + 76);
      }
      ctx.stroke();
      ctx.fillStyle = 'rgba(143, 49, 40, 0.17)';
      ctx.font = '900 36px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('YOKOHAMA // 横浜分岐枢纽', x0 + w * 0.48, y0 + h * 0.5 + 12);
    } else if (stIdx === 4 && nightMode) {
      // ST-05B 涩谷十字换乘 (FULL-ARENA SHIBUYA SCRAMBLE CROSSING — 4 edge crosswalks + full screen corner-to-corner "X"!):
      ctx.fillStyle = '#141721';
      ctx.fillRect(x0, y0, w, h);

      const cx = x0 + w * 0.49;
      const cy = y0 + h * 0.5;
      const padX = 56;
      const padY = 46;
      const leftEdge = x0 + padX;
      const rightEdge = x0 + w - padX;
      const topEdge = y0 + padY;
      const botEdge = y0 + h - padY;

      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, y0, w, h);
      ctx.clip();

      // 1. 4 Corner Sidewalk Aprons tucked tightly into the 4 outer corners of the arena!
      const cw = 82;
      const ch = 64;
      const corners = [
        [x0, y0, cw, ch],
        [x0 + w - cw, y0, cw, ch],
        [x0, y0 + h - ch, cw, ch],
        [x0 + w - cw, y0 + h - ch, cw, ch],
      ];
      for (let i = 0; i < corners.length; i++) {
        const [rx, ry, rw, rh] = corners[i];
        ctx.fillStyle = '#202636';
        ctx.fillRect(rx, ry, rw, rh);
        ctx.strokeStyle = 'rgba(250, 248, 242, 0.36)';
        ctx.lineWidth = 2.6;
        ctx.strokeRect(rx, ry, rw, rh);
      }

      // 2. 4 Full-Span Perimeter Zebra Crosswalks framing all 4 edges of the entire arena!
      ctx.fillStyle = 'rgba(250, 248, 242, 0.28)';
      // North & South full-width crosswalk bars
      for (let bx = x0 + cw + 14; bx <= x0 + w - cw - 26; bx += 30) {
        ctx.fillRect(bx, y0 + 10, 16, padY - 12);
        ctx.fillRect(bx, botEdge + 2, 16, padY - 12);
      }
      // West & East full-height crosswalk bars
      for (let by = y0 + ch + 12; by <= y0 + h - ch - 24; by += 28) {
        ctx.fillRect(x0 + 12, by, padX - 14, 15);
        ctx.fillRect(rightEdge + 2, by, padX - 14, 15);
      }
      // Crisp white intersection perimeter frame lines
      ctx.strokeStyle = 'rgba(250, 248, 242, 0.22)';
      ctx.lineWidth = 2;
      ctx.strokeRect(leftEdge, topEdge, rightEdge - leftEdge, botEdge - topEdge);

      // 3. FULL-SCREEN CORNER-TO-CORNER SHIBUYA SCRAMBLE GIANT DIAGONAL "X" CROSSWALKS!!
      const diagLen = Math.hypot(w, h) * 0.52;
      const diagAng = Math.atan2(h, w);
      const drawDiagWalk = (ang) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);
        ctx.strokeStyle = 'rgba(250, 248, 242, 0.22)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-diagLen, -28);
        ctx.lineTo(diagLen, -28);
        ctx.moveTo(-diagLen, 28);
        ctx.lineTo(diagLen, 28);
        ctx.stroke();
        ctx.fillStyle = 'rgba(250, 248, 242, 0.30)';
        for (let sx = -diagLen + 12; sx <= diagLen - 20; sx += 30) {
          ctx.fillRect(sx, -21, 16, 42);
        }
        ctx.restore();
      };
      drawDiagWalk(diagAng);
      drawDiagWalk(-diagAng);

      // Clean center street stencil
      ctx.fillStyle = 'rgba(250, 248, 242, 0.16)';
      ctx.font = '900 18px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('SHIBUYA SCRAMBLE // 05B', cx, topEdge + 24);
      ctx.restore();
    } else if (stIdx === 4) {
      // ST-05 品川新干线: Bright silver-white Shinkansen seamless concourse + crisp twin N700S cobalt stripes!
      ctx.fillStyle = 'rgba(242, 249, 255, 0.52)';
      ctx.fillRect(x0, y0, w, h);
      ctx.fillStyle = 'rgba(0, 145, 224, 0.24)';
      ctx.fillRect(x0, y0 + 24, w - 34, 10);
      ctx.fillRect(x0, y0 + 38, w - 34, 4);
      ctx.fillRect(x0, y0 + h - 34, w - 34, 10);
      ctx.fillStyle = 'rgba(0, 115, 200, 0.18)';
      ctx.font = '900 38px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('SHINKANSEN // 14番線 NOZOMI', x0 + w * 0.48, y0 + h * 0.53);
    } else if (stIdx === 5 && nightMode) {
      // ST-06B 新宿歌舞伎町终电 (SIN CITY INVERTED NOIR STAGE): Deep Obsidian Ink + Crisp White Art-Deco Diamonds + Silver Stage Spotlights!
      ctx.fillStyle = '#0D0B14';
      ctx.fillRect(x0, y0, w, h);

      // Crisp Art-Deco diagonal diamond floor geometry in pure monochrome silver-white
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, y0, w, h);
      ctx.clip();
      ctx.strokeStyle = 'rgba(250, 248, 242, 0.085)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let d = -h; d < w + h; d += 72) {
        ctx.moveTo(x0 + d, y0);
        ctx.lineTo(x0 + d + h, y0 + h);
        ctx.moveTo(x0 + d + h, y0);
        ctx.lineTo(x0 + d, y0 + h);
      }
      ctx.stroke();

      // Monochrome Noir VIP Runway (pure white double ink-lines & diamond studs — ZERO red/gold floor noise so telegraphs pop 200%!)
      const carpY = y0 + h * 0.5 - 78;
      const carpH = 156;
      ctx.fillStyle = 'rgba(250, 248, 242, 0.05)';
      ctx.fillRect(x0 + 18, carpY, w - 58, carpH);
      ctx.strokeStyle = 'rgba(250, 248, 242, 0.46)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(x0 + 18, carpY);
      ctx.lineTo(x0 + w - 40, carpY);
      ctx.moveTo(x0 + 18, carpY + carpH);
      ctx.lineTo(x0 + w - 40, carpY + carpH);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(250, 248, 242, 0.22)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x0 + 18, carpY + 9);
      ctx.lineTo(x0 + w - 40, carpY + 9);
      ctx.moveTo(x0 + 18, carpY + carpH - 9);
      ctx.lineTo(x0 + w - 40, carpY + carpH - 9);
      ctx.stroke();
      // Crisp white Art-Deco diamond studs along runway
      ctx.fillStyle = 'rgba(250, 248, 242, 0.34)';
      for (let dx = x0 + 48; dx < x0 + w - 54; dx += 52) {
        ctx.beginPath();
        ctx.moveTo(dx, carpY + 15);
        ctx.lineTo(dx + 5, carpY + 20);
        ctx.lineTo(dx, carpY + 25);
        ctx.lineTo(dx - 5, carpY + 20);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(dx, carpY + carpH - 25);
        ctx.lineTo(dx + 5, carpY + carpH - 20);
        ctx.lineTo(dx, carpY + carpH - 15);
        ctx.lineTo(dx - 5, carpY + carpH - 20);
        ctx.closePath();
        ctx.fill();
      }

      // Cool pure-white stage chase spotlight cones (noir theatrical contrast, never clashes with Magenta/Yellow signals!)
      const swayA = Math.sin(t * 1.05) * 140;
      const swayB = Math.cos(t * 0.85) * 150;
      ctx.fillStyle = 'rgba(250, 248, 242, 0.065)';
      ctx.beginPath();
      ctx.moveTo(x0 + 170, y0);
      ctx.lineTo(x0 + 100 + swayA, y0 + h);
      ctx.lineTo(x0 + 260 + swayA, y0 + h);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x0 + w - 190, y0);
      ctx.lineTo(x0 + w - 260 + swayB, y0 + h);
      ctx.lineTo(x0 + w - 100 + swayB, y0 + h);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = 'rgba(250, 248, 242, 0.20)';
      ctx.font = '900 38px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('歌舞伎町 // KABUKICHO 23:59', x0 + w * 0.48, y0 + h * 0.5 + 14);
    } else if (stIdx === 5) {
      // ST-06 东京丸之内终电: Bright ivory marble diagonal inlay grid + Marunouchi red-brick double border!
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, y0, w, h);
      ctx.clip();
      ctx.strokeStyle = 'rgba(9, 10, 13, 0.09)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let d = -h; d < w + h; d += 84) {
        ctx.moveTo(x0 + d, y0);
        ctx.lineTo(x0 + d + h, y0 + h);
        ctx.moveTo(x0 + d + h, y0);
        ctx.lineTo(x0 + d, y0 + h);
      }
      ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = 'rgba(143, 49, 40, 0.48)';
      ctx.lineWidth = 5;
      ctx.strokeRect(x0 + 14, y0 + 14, w - 62, h - 28);
      ctx.strokeStyle = 'rgba(9, 10, 13, 0.32)';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(x0 + 22, y0 + 22, w - 78, h - 44);
      ctx.fillStyle = 'rgba(143, 49, 40, 0.16)';
      ctx.font = '900 40px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('TOKYO TERMINAL // 东京终电', x0 + w * 0.48, y0 + h * 0.53);
    }
    ctx.restore();
  }

  const chevronY0 = T.TOP_HUD_H + 22;
  const chevronH = T.WORLD_H - T.WALL_PAD - chevronY0;
  const stripX = T.DOOR_ZONE_X - 30;

  // Crisp beckoning chevrons toward the right train doors
  const hasReadyTarget =
    state.trainSwapTimer <= 0 &&
    (state.player.action === 'grab_hold' || state.enemies.some((e) => e.alive && e.stunTimer > 0));
  const pulseOffset = (state.time * (hasReadyTarget ? 48 : 16)) % 22;
  ctx.save();
  ctx.fillStyle = hasReadyTarget
    ? COLORS.magenta
    : nightMode
    ? 'rgba(250, 248, 242, 0.44)'
    : 'rgba(12, 14, 18, 0.24)';
  ctx.font = '900 16px sans-serif';
  ctx.textAlign = 'center';
  for (let i = 0; i < 3; i++) {
    const cy = chevronY0 + (chevronH / 3) * (i + 0.5);
    ctx.fillText('▶ ▶', stripX - 38 + pulseOffset * 0.45, cy + 6);
  }
  ctx.restore();
}

// 6-STATION DISTINCT PLATFORM LANDMARKS & DYNAMIC JR SIGNBOARDS (平冢 / 茅崎 / 藤泽 / 横滨 / 品川 / 东京丸之内红砖终电!)
function drawStationLandmarks(ctx, state) {
  if (!state || state.mode === 'tutorial') return;
  const stIdx = clamp(state.stationIndex || 0, 0, 5);
  const x0 = T.WALL_PAD;
  const y0 = T.TOP_HUD_H;
  const wallH = 44;
  const w = T.DOOR_ZONE_X - x0;
  const t = state.time || 0;

  ctx.save();

  // 1. Station-specific floor / wall architectural landmarks
  if (stIdx === 0) {
    // ST-01 平冢: Shonan coastal cyan wave-stripe along top station baseboard
    ctx.fillStyle = '#009E60';
    ctx.fillRect(x0, y0 + wallH - 9, w - 32, 3.5);
    ctx.fillStyle = '#FF7A00';
    ctx.fillRect(x0, y0 + wallH - 5.5, w - 32, 2.5);
  } else if (stIdx === 1) {
    // ST-02 茅崎暴雨: Glistening manga rainwater reflection puddles on platform concrete!
    const puddles = [
      { x: x0 + 215, y: y0 + 185, rx: 56, ry: 22 },
      { x: x0 + 485, y: y0 + 365, rx: 68, ry: 25 },
      { x: x0 + 280, y: y0 + 485, rx: 48, ry: 18 },
    ];
    for (let i = 0; i < puddles.length; i++) {
      const pd = puddles[i];
      ctx.fillStyle = 'rgba(0, 175, 235, 0.14)';
      ctx.strokeStyle = 'rgba(9, 10, 13, 0.34)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(pd.x, pd.y, pd.rx, pd.ry, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Raindrop ripple ring
      const rip = ((t * 1.4 + i * 0.37) % 1);
      ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - rip) * 0.65})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(pd.x + (i - 1) * 14, pd.y, 4 + rip * 22, 2 + rip * 9, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (stIdx === 2) {
    // ST-03 藤泽: Iconic retro Enoden Green & Cream transfer ribbon + 江ノ電 signboard!
    ctx.fillStyle = '#1C7C54';
    ctx.fillRect(x0, y0 + wallH - 10, w - 32, 6);
    ctx.fillStyle = '#F7E8A4';
    ctx.fillRect(x0, y0 + wallH - 4, w - 32, 3);
    // Retro Enoden transfer plaque replacing right wall poster
    const ex = x0 + 610;
    ctx.fillStyle = '#1C7C54';
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2.6;
    ctx.fillRect(ex, y0 + 6, 94, 32);
    ctx.strokeRect(ex, y0 + 6, 94, 32);
    ctx.fillStyle = '#F7E8A4';
    ctx.fillRect(ex + 3, y0 + 22, 88, 13);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('江ノ電 乗換', ex + 47, y0 + 18);
    ctx.fillStyle = '#090A0D';
    ctx.font = '900 9px sans-serif';
    ctx.fillText('鎌倉 · 江之岛 ▶', ex + 47, y0 + 32);
  } else if (stIdx === 3) {
    // ST-04 横滨居酒屋: Festive crimson/gold swaying Izakaya paper lanterns strung across top eaves!
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x0 + 10, y0 + 6);
    ctx.quadraticCurveTo(x0 + w * 0.45, y0 + 16, x0 + w - 42, y0 + 6);
    ctx.stroke();

    const lanternXs = [x0 + 68, x0 + 128, x0 + 388, x0 + 448, x0 + 508, x0 + 634, x0 + 690];
    const chars = ['酒', '呑', '焼', '酔', '終', '呑', '酒'];
    for (let i = 0; i < lanternXs.length; i++) {
      const lx = lanternXs[i];
      const sway = Math.sin(t * 3.1 + i * 1.1) * 0.08;
      ctx.save();
      ctx.translate(lx, y0 + 9);
      ctx.rotate(sway);
      // Warm glow halo (flat graphic circle, no shadowBlur!)
      ctx.fillStyle = 'rgba(255, 68, 92, 0.22)';
      ctx.beginPath();
      ctx.arc(0, 15, 19, 0, Math.PI * 2);
      ctx.fill();
      // Paper lantern body
      ctx.fillStyle = i % 2 === 0 ? '#E63946' : '#FFD21E';
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 15, 10, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Top & bottom black rims
      ctx.fillStyle = '#090A0D';
      ctx.fillRect(-6, 1, 12, 3.5);
      ctx.fillRect(-6, 26, 12, 3.5);
      ctx.fillStyle = i % 2 === 0 ? '#FAF8F2' : '#090A0D';
      ctx.font = '900 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(chars[i], 0, 19);
      ctx.restore();
    }
  } else if (stIdx === 4 && state.route === 'shinjuku') {
    // ST-05B 涩谷十字换乘: Dark top eaves + bold 109 / SHIBUYA neon billboard (floor crosswalk rendered cleanly in drawPlatformFloor!)
    ctx.fillStyle = '#0D1018';
    ctx.fillRect(x0, y0 + 4, w - 34, wallH - 8);
    // Neon magenta-cyan Shibuya 109 top wall marquee
    const sx = x0 + 372;
    ctx.fillStyle = '#120C1C';
    ctx.strokeStyle = COLORS.magenta;
    ctx.lineWidth = 2.6;
    ctx.fillRect(sx, y0 + 6, 174, 31);
    ctx.strokeRect(sx, y0 + 6, 174, 31);
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(sx + 4, y0 + 9, 44, 25);
    ctx.fillStyle = '#090A0D';
    ctx.font = '900 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('109', sx + 26, y0 + 27);
    ctx.fillStyle = COLORS.cyan;
    ctx.font = '900 10px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('SHIBUYA SCRAMBLE', sx + 54, y0 + 19);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 9.5px sans-serif';
    ctx.fillText('山手线 · 扶梯双门换乘 ▶', sx + 54, y0 + 32);
  } else if (stIdx === 4) {
    // ST-05 品川新干线: Sleek Shinkansen N700S cyan-white high-speed ribbon + departure board!
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x0, y0 + wallH - 11, w - 32, 8);
    ctx.fillStyle = '#0099E5';
    ctx.fillRect(x0, y0 + wallH - 9, w - 32, 2.5);
    ctx.fillRect(x0, y0 + wallH - 5, w - 32, 1.8);
    // Shinkansen sleek LED banner
    const sx = x0 + 374;
    ctx.fillStyle = '#0B1324';
    ctx.strokeStyle = '#00D1FF';
    ctx.lineWidth = 2.2;
    ctx.fillRect(sx, y0 + 7, 166, 29);
    ctx.strokeRect(sx, y0 + 7, 166, 29);
    ctx.fillStyle = '#00D1FF';
    ctx.font = '900 10px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('SHINKANSEN · 14番線', sx + 8, y0 + 19);
    ctx.fillStyle = COLORS.yellow;
    ctx.font = '900 9.5px sans-serif';
    ctx.fillText('のぞみ 最终 · 强风注意 ▶', sx + 8, y0 + 31);
  } else if (stIdx === 5 && state.route === 'shinjuku') {
    // ST-06B 新宿歌舞伎町终电: Iconic blazing crimson-gold KABUKICHO ICHIBANGAI NEON ARCH + midnight disco beams!
    ctx.fillStyle = '#140B16';
    ctx.fillRect(x0, y0 + 4, w - 34, wallH - 8);
    // Glowing neon crimson & gold vertical strip signs along back wall
    const neonCols = [COLORS.magenta, COLORS.yellow, COLORS.cyan, COLORS.magenta, COLORS.yellow];
    for (let i = 0; i < 5; i++) {
      const nx = x0 + 48 + i * 155;
      ctx.fillStyle = '#090A0D';
      ctx.strokeStyle = neonCols[i];
      ctx.lineWidth = 2.2;
      ctx.fillRect(nx, y0 + 7, 46, 30);
      ctx.strokeRect(nx, y0 + 7, 46, 30);
      ctx.fillStyle = neonCols[i];
      ctx.font = '900 9.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(['不夜', '香槟', '一番', '终电', 'VIP'][i], nx + 23, y0 + 26);
    }
    // Centerpiece blazing red-gold "歌舞伎町 一番街" Neon Arch Sign!
    const kx = x0 + 370;
    const pulse = Math.floor(t * 6) % 2 === 0;
    ctx.fillStyle = COLORS.magenta;
    ctx.strokeStyle = COLORS.yellow;
    ctx.lineWidth = 3;
    ctx.fillRect(kx, y0 + 5, 198, 33);
    ctx.strokeRect(kx, y0 + 5, 198, 33);
    ctx.fillStyle = pulse ? COLORS.yellow : '#FFFFFF';
    ctx.font = '900 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('歌舞伎町 一番街', kx + 99, y0 + 27);
  } else if (stIdx === 5) {
    // ST-06 东京终电: Iconic Tokyo Station Marunouchi Red-Brick Arches + Giant 23:59 Analog Wall Clock!
    ctx.fillStyle = '#8F3128';
    ctx.fillRect(x0, y0 + 4, w - 34, wallH - 8);
    // Crisp white limestone mortar bands & brick joints
    ctx.fillStyle = '#EFE9DC';
    ctx.fillRect(x0, y0 + 12, w - 34, 3);
    ctx.fillRect(x0, y0 + 29, w - 34, 3);
    ctx.strokeStyle = 'rgba(9, 10, 13, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let bx = x0 + 18; bx < x0 + w - 34; bx += 22) {
      ctx.moveTo(bx, y0 + 5);
      ctx.lineTo(bx, y0 + 12);
      ctx.moveTo(bx + 11, y0 + 15);
      ctx.lineTo(bx + 11, y0 + 29);
      ctx.moveTo(bx, y0 + 32);
      ctx.lineTo(bx, y0 + wallH - 4);
    }
    ctx.stroke();

    // Classic Marunouchi arched windows with limestone keystones
    const archXs = [x0 + 66, x0 + 120, x0 + 408, x0 + 468, x0 + 528, x0 + 648];
    for (let i = 0; i < archXs.length; i++) {
      const ax = archXs[i];
      ctx.fillStyle = '#182235';
      ctx.strokeStyle = '#EFE9DC';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(ax, y0 + 22, 14, Math.PI, 0);
      ctx.lineTo(ax + 14, y0 + 39);
      ctx.lineTo(ax - 14, y0 + 39);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      // Warm interior window sheen
      ctx.fillStyle = 'rgba(255, 224, 122, 0.28)';
      ctx.fillRect(ax - 9, y0 + 20, 6, 15);
    }

    // Giant Iconic Tokyo Station 23:59 Golden-Rimmed Analog Clock on right eaves!
    const clkX = x0 + 754;
    const clkY = y0 + 22;
    ctx.fillStyle = '#090A0D';
    ctx.beginPath();
    ctx.arc(clkX + 2, clkY + 2, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FAF8F2';
    ctx.strokeStyle = COLORS.yellow;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(clkX, clkY, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Hour & minute hands locked at 23:59!
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(clkX, clkY);
    ctx.lineTo(clkX - 1.5, clkY - 10);
    ctx.moveTo(clkX, clkY);
    ctx.lineTo(clkX - 3, clkY - 14);
    ctx.stroke();
    // Sweeping urgent red second-hand
    const secAng = -Math.PI * 0.5 + (t % 60) * ((Math.PI * 2) / 60);
    ctx.strokeStyle = COLORS.magenta;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(clkX, clkY);
    ctx.lineTo(clkX + Math.cos(secAng) * 14, clkY + Math.sin(secAng) * 14);
    ctx.stroke();
    ctx.fillStyle = '#090A0D';
    ctx.beginPath();
    ctx.arc(clkX, clkY, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Dynamic Illuminated JR Station Signboard overriding static 平冢 sign for stations 2..6!
  if (stIdx > 0) {
    const signs = [
      { main: '平 冢 站', left: '◀ 茅崎', right: '大矶 ▶', bar: COLORS.yellow },
      { main: '茅 崎 站', left: '◀ 藤泽', right: '平冢 ▶', bar: COLORS.cyan },
      { main: '藤 泽 站', left: '◀ 横滨', right: '江ノ電 ▶', bar: '#1C7C54' },
      { main: '横 滨 站', left: '◀ 品川/新宿', right: '藤泽 ▶', bar: COLORS.magenta },
      state.route === 'shinjuku'
        ? { main: '涩 谷 换 乘', left: '◀ 新宿', right: '山手线 ▶', bar: COLORS.magenta }
        : { main: '品 川 站', left: '◀ 东京', right: '新干线 ▶', bar: '#0099E5' },
      state.route === 'shinjuku'
        ? { main: '新 宿 终 电', left: '◀ 歌舞伎町', right: '不夜城 ▶', bar: COLORS.yellow }
        : { main: '东 京 终 电', left: '◀ 终着', right: '丸之内 ▶', bar: COLORS.magenta },
    ];
    const sg = signs[stIdx];
    const sbX = x0 + 182;
    const sbW = 152;
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(sbX + 18, y0, 4, 8);
    ctx.fillRect(sbX + sbW - 22, y0, 4, 8);
    ctx.fillRect(sbX + 4, y0 + 10, sbW, 28);
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2.8;
    ctx.fillRect(sbX, y0 + 7, sbW, 27);
    ctx.strokeRect(sbX, y0 + 7, sbW, 27);
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(sbX + 2, y0 + 24, sbW - 4, 8);
    ctx.fillStyle = sg.bar;
    ctx.fillRect(sbX + 44, y0 + 25.5, 64, 5);
    ctx.fillStyle = '#090A0D';
    ctx.font = '900 12.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(sg.main, sbX + sbW * 0.5, y0 + 21);
    ctx.font = '900 8.5px sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.fillText(sg.left, sbX + 6, y0 + 31);
    ctx.textAlign = 'right';
    ctx.fillText(sg.right, sbX + sbW - 6, y0 + 31);
  }

  ctx.restore();
}

// v1.3 TERRAIN 1: Bidirectional Escalator Belts (ST-03 Fujisawa & ST-05B Shibuya!)
function drawEscalators(ctx, state) {
  if (!state.escalators || state.escalators.length === 0) return;
  const t = state.time || 0;
  ctx.save();
  for (let i = 0; i < state.escalators.length; i++) {
    const esc = state.escalators[i];
    const isPush = esc.dir > 0;
    const accent = isPush ? '#22D98A' : COLORS.magenta;

    // Metallic conveyor trough
    ctx.fillStyle = '#252B38';
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 3;
    ctx.fillRect(esc.x, esc.y, esc.w, esc.h);
    ctx.strokeRect(esc.x, esc.y, esc.w, esc.h);

    // Moving metallic ribbed escalator steps
    ctx.save();
    ctx.beginPath();
    ctx.rect(esc.x + 2, esc.y + 5, esc.w - 4, esc.h - 10);
    ctx.clip();
    const stepSpacing = 22;
    const offset = ((t * esc.speed * 0.45 * esc.dir) % stepSpacing + stepSpacing) % stepSpacing;
    ctx.fillStyle = '#363E52';
    for (let sx = esc.x - stepSpacing + offset; sx < esc.x + esc.w + stepSpacing; sx += stepSpacing) {
      ctx.fillRect(sx, esc.y + 6, 12, esc.h - 12);
    }
    // Scrolling glowing directional chevrons
    const chevOff = ((t * esc.speed * 0.65 * esc.dir) % 88 + 88) % 88;
    ctx.fillStyle = isPush ? 'rgba(34, 217, 138, 0.55)' : 'rgba(255, 46, 99, 0.52)';
    ctx.font = '900 18px sans-serif';
    ctx.textAlign = 'center';
    for (let cx = esc.x - 44 + chevOff; cx < esc.x + esc.w + 44; cx += 88) {
      ctx.fillText(isPush ? '▶ ▶' : '◀ ◀', cx, esc.y + esc.h * 0.5 + 6);
    }
    ctx.restore();

    // Top & bottom yellow safety trim rails
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(esc.x, esc.y, esc.w, 5);
    ctx.fillRect(esc.x, esc.y + esc.h - 5, esc.w, 5);
    ctx.strokeRect(esc.x, esc.y, esc.w, esc.h);

    // Crisp side label badge
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(esc.x + 8, esc.y + 8, 92, 18);
    ctx.fillStyle = accent;
    ctx.font = '900 10px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(isPush ? '⚡ 顺行扶梯 ▶' : '◀ 逆行扶梯 ⚡', esc.x + 13, esc.y + 20);
  }
  ctx.restore();
}

// v1.3 TERRAIN 2: Left Island Express Periodic 8.5s Stopping Train (UNMISSABLE Golden Floodlights + Tactile Bay!)
function drawLeftExpressTrain(ctx, state) {
  const le = state.leftExpress;
  if (!le || !le.enabled) return;
  const y0 = T.TOP_HUD_H + 46;
  const h = T.WORLD_H - T.WALL_PAD - y0 - 6;
  const t = state.time || 0;

  ctx.save();

  // 1. PERMANENT UNMISSABLE LEFT PLATFORM TACTILE SAFETY LINE + BOARDING ZONE (matches right side!)
  ctx.fillStyle = le.state === 'docked' ? COLORS.yellow : '#E5B81A';
  ctx.fillRect(T.WALL_PAD, y0, 12, h);
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 2;
  ctx.strokeRect(T.WALL_PAD, y0, 12, h);
  // Tactile braille bumps down the yellow line
  ctx.fillStyle = '#090A0D';
  for (let by = y0 + 10; by < y0 + h - 8; by += 18) {
    ctx.fillRect(T.WALL_PAD + 3, by, 6, 4);
  }

  // Painted left track edge stencil when train is away (reminds player the left track is live!)
  if (le.state === 'none') {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 210, 30, 0.14)';
    ctx.fillRect(T.WALL_PAD + 12, y0, 34, h);
    ctx.fillStyle = 'rgba(255, 210, 30, 0.72)';
    ctx.font = '900 11px sans-serif';
    ctx.textAlign = 'center';
    for (let b = 0; b < 3; b++) {
      const cy = y0 + (h / 3) * (b + 0.5);
      ctx.fillText('◀ 急行', T.WALL_PAD + 34, cy - 4);
      ctx.fillText('双倍轨', T.WALL_PAD + 34, cy + 11);
    }
    ctx.restore();
  }

  // 2. DRAMATIC FULL-HEIGHT WARN STRIP WHEN LEFT EXPRESS IS APPROACHING!
  if (le.state === 'warn') {
    const flash = Math.floor(t * 14) % 2 === 0;
    ctx.fillStyle = flash ? 'rgba(255, 46, 99, 0.34)' : 'rgba(255, 210, 30, 0.24)';
    ctx.fillRect(T.WALL_PAD + 12, y0, 72, h);
    ctx.strokeStyle = flash ? COLORS.yellow : COLORS.magenta;
    ctx.lineWidth = 3.5;
    ctx.strokeRect(T.WALL_PAD + 12, y0, 72, h);

    // Scrolling warning chevrons pointing left
    ctx.fillStyle = flash ? COLORS.yellow : '#FFFFFF';
    ctx.font = '900 18px sans-serif';
    ctx.textAlign = 'center';
    for (let b = 0; b < 3; b++) {
      const cy = y0 + (h / 3) * (b + 0.5);
      ctx.fillText('◀ ◀', T.WALL_PAD + 48, cy + 6);
    }

    // Loud floating warning plaque
    ctx.fillStyle = flash ? COLORS.magenta : '#090A0D';
    ctx.strokeStyle = COLORS.yellow;
    ctx.lineWidth = 3;
    ctx.fillRect(T.WALL_PAD + 20, y0 + h * 0.5 - 28, 178, 56);
    ctx.strokeRect(T.WALL_PAD + 20, y0 + h * 0.5 - 28, 178, 56);
    ctx.fillStyle = COLORS.yellow;
    ctx.font = '900 13px sans-serif';
    ctx.fillText('⚠ 左侧急行进站!!', T.WALL_PAD + 109, y0 + h * 0.5 - 6);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 10.5px sans-serif';
    ctx.fillText('准备左推 · 塞门享 ×2 进度!!', T.WALL_PAD + 109, y0 + h * 0.5 + 14);
  } else if (le.state === 'docked' || le.state === 'departing') {
    const slideY = le.state === 'departing' ? -(1 - le.timer / 0.9) * 620 : 0;
    ctx.translate(0, slideY);

    // 3. BLAZING GOLDEN-WHITE FLOODLIGHT TRAPEZOIDS POURING 108px ONTO THE FLOOR FROM ALL 3 OPEN DOORS!!
    if (le.state === 'docked') {
      const glowPulse = 0.24 + Math.sin(t * 10) * 0.06;
      for (let b = 0; b < 3; b++) {
        const by = y0 + 18 + b * ((h - 28) / 3);
        const bh = (h - 68) / 3;
        ctx.fillStyle = `rgba(255, 224, 96, ${glowPulse})`;
        ctx.beginPath();
        ctx.moveTo(T.WALL_PAD + 10, by);
        ctx.lineTo(T.WALL_PAD + 116, by - 14);
        ctx.lineTo(T.WALL_PAD + 116, by + bh + 14);
        ctx.lineTo(T.WALL_PAD + 10, by + bh);
        ctx.closePath();
        ctx.fill();

        // Bright animated left-pointing dunk arrows inside each glowing floodlight bay!
        const arrowShift = ((t * 54) % 24);
        ctx.fillStyle = COLORS.magenta;
        ctx.strokeStyle = '#090A0D';
        ctx.lineWidth = 3;
        ctx.font = '900 17px sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeText('◀ ◀', T.WALL_PAD + 68 - arrowShift * 0.5, by + bh * 0.5 + 6);
        ctx.fillText('◀ ◀', T.WALL_PAD + 68 - arrowShift * 0.5, by + bh * 0.5 + 6);
      }

      // Mid-field peripheral sightline badge so center/right-focused players immediately notice Left Express x2 rewards!
      const badgeX = 248 + Math.sin(t * 7) * 5;
      const badgeY = T.TOP_HUD_H + 58;
      ctx.save();
      ctx.fillStyle = '#090A0D';
      ctx.fillRect(badgeX - 110, badgeY - 14, 224, 30);
      ctx.strokeStyle = COLORS.yellow;
      ctx.lineWidth = 2.6;
      ctx.strokeRect(badgeX - 110, badgeY - 14, 224, 30);
      ctx.fillStyle = COLORS.magenta;
      ctx.fillRect(badgeX - 110, badgeY - 14, 8, 30);
      ctx.textAlign = 'center';
      ctx.fillStyle = COLORS.yellow;
      ctx.font = '900 12px sans-serif';
      ctx.fillText(`◀ 左侧急行开门 · 账单×2 大招×2 (${Math.ceil(le.timer)}s)`, badgeX + 4, badgeY + 5);
      ctx.restore();
    }

    // 4. CHUNKY HIGH-CONTRAST CRIMSON-GOLD LIMITED EXPRESS CAR FUSELAGE ALONG LEFT EDGE!
    ctx.fillStyle = '#181C28';
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 3.5;
    ctx.fillRect(0, y0 - 4, T.WALL_PAD + 12, h + 8);
    ctx.strokeRect(0, y0 - 4, T.WALL_PAD + 12, h + 8);
    // Blazing Magenta + Gold Limited Express racing livery stripes
    ctx.fillStyle = COLORS.magenta;
    ctx.fillRect(3, y0, 11, h);
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(14, y0, 5, h);

    // 3 brightly-lit glowing open express doors jutting cleanly into the left edge
    for (let b = 0; b < 3; b++) {
      const by = y0 + 18 + b * ((h - 28) / 3);
      const bh = (h - 68) / 3;
      ctx.fillStyle = '#FFF7D4';
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 3;
      ctx.fillRect(T.WALL_PAD - 11, by, 24, bh);
      ctx.strokeRect(T.WALL_PAD - 11, by, 24, bh);
      // Inner golden threshold highlight
      ctx.fillStyle = COLORS.yellow;
      ctx.fillRect(T.WALL_PAD + 6, by + 3, 5, bh - 6);
      // Vertical "活门×2" tag inside doorway
      ctx.fillStyle = '#090A0D';
      ctx.font = '900 10.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('活', T.WALL_PAD - 2, by + bh * 0.5 - 10);
      ctx.fillText('门', T.WALL_PAD - 2, by + bh * 0.5 + 3);
      ctx.fillStyle = COLORS.magenta;
      ctx.fillText('×2', T.WALL_PAD - 2, by + bh * 0.5 + 17);
    }

    // 5. UNMISSABLE BOUNCING SIGNBOARD + LIVE COUNTDOWN BAR BESIDE THE OPEN EXPRESS!
    if (le.state === 'docked') {
      const bob = Math.sin(t * 8) * 5;
      const bx = T.WALL_PAD + 22 + bob;
      const by = y0 + h * 0.5 - 29;
      const bw = 152;
      const bh = 58;
      ctx.fillStyle = '#090A0D';
      ctx.fillRect(bx + 4, by + 4, bw, bh);
      ctx.fillStyle = '#141824';
      ctx.strokeStyle = COLORS.yellow;
      ctx.lineWidth = 3;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);
      ctx.fillStyle = COLORS.magenta;
      ctx.fillRect(bx, by, 8, bh);

      ctx.fillStyle = COLORS.yellow;
      ctx.font = '900 13px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`◀ 急行活门 ${le.timer.toFixed(1)}s`, bx + 15, by + 21);
      ctx.fillStyle = COLORS.cyan;
      ctx.font = '900 10.5px sans-serif';
      ctx.fillText('推入左门 ×2进度+双倍账单!', bx + 15, by + 38);
      // Live golden countdown progress bar
      const ratio = clamp(le.timer / T.LEFT_EXPRESS_DOCK_SEC, 0, 1);
      ctx.fillStyle = '#2B3245';
      ctx.fillRect(bx + 15, by + 45, bw - 24, 6);
      ctx.fillStyle = ratio < 0.3 ? COLORS.magenta : COLORS.yellow;
      ctx.fillRect(bx + 15, by + 45, (bw - 24) * ratio, 6);
    }
  }
  ctx.restore();
}

// v1.3 TERRAIN 3: Yokohama ST-04 Smashable Shinjuku Track Switch (🔀 湘南新宿线道岔!)
function drawTrackSwitch(ctx, state) {
  const sw = state.trackSwitch;
  if (!sw) return;
  const t = state.time || 0;
  ctx.save();
  ctx.translate(sw.x, sw.y);

  // Ground caution pad
  ctx.fillStyle = sw.broken ? 'rgba(255, 46, 99, 0.22)' : 'rgba(255, 210, 30, 0.24)';
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 2;
  ctx.fillRect(-34, -22, 68, 44);
  ctx.strokeRect(-34, -22, 68, 44);

  if (sw.broken) {
    // Smashed sparking bent railway switch!
    ctx.fillStyle = '#242834';
    ctx.fillRect(-20, -14, 40, 24);
    ctx.strokeRect(-20, -14, 40, 24);
    ctx.strokeStyle = COLORS.magenta;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(22, -32);
    ctx.stroke();
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(-52, 24, 104, 18);
    ctx.fillStyle = COLORS.magenta;
    ctx.font = '900 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🔀 已改道·新宿线!', 0, 36);
  } else {
    // Intact glowing yellow-black railway track-switch lever box (`新宿道岔 · 勿砸!`)
    const blink = Math.floor(t * 7) % 2 === 0;
    ctx.fillStyle = sw.hitFlashTimer > 0 ? '#FFFFFF' : COLORS.yellow;
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 3;
    ctx.fillRect(-20, -24, 40, 34);
    ctx.strokeRect(-20, -24, 40, 34);
    // Hazard stripes & lever arm
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(-20, -10, 40, 8);
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(-14, -44);
    ctx.stroke();
    ctx.fillStyle = blink ? COLORS.magenta : COLORS.yellow;
    ctx.beginPath();
    ctx.arc(-14, -44, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Tempting "🔀 新宿道岔 · 勿砸!" badge
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(-50, 14, 100, 18);
    ctx.strokeStyle = blink ? COLORS.magenta : COLORS.yellow;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-50, 14, 100, 18);
    ctx.fillStyle = blink ? COLORS.yellow : '#FFFFFF';
    ctx.font = '900 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🔀 新宿道岔 · 勿砸!', 0, 26);
  }
  ctx.restore();
}


function drawTrainDoorZone(ctx, state, vfx) {
  const x0 = T.DOOR_ZONE_X;
  const y0 = T.TOP_HUD_H;
  const w = T.WORLD_W - x0;
  const h = T.WORLD_H - T.WALL_PAD - y0;

  const bayCount = 3;
  const cabH = 74;
  const bodyY0 = y0 + cabH;
  const bodyH = h - cabH;
  const bayGap = 20;
  const bayH = (bodyH - bayGap * (bayCount + 1)) / bayCount;
  const roofX = T.WORLD_W - 28;
  const roofW = T.WORLD_W - roofX;
  const sideW = roofX - x0;
  const trainY = (vfx && vfx.trainOffsetY) || 0;
  const isSwapping = Boolean(state && state.trainSwapTimer > 0);
  const isMoving = Math.abs(trainY) > 6;
  const slamProgress =
    (vfx && vfx.trainState === 'departing') || isSwapping
      ? 1
      : vfx && vfx.doorSlamTimer > 0
      ? clamp(vfx.doorSlamTimer / 0.38, 0, 1)
      : isMoving
      ? 0.9
      : 0;
  const openRatio = clamp(1 - slamProgress * 1.15, 0, 1);
  const beckon =
    !isMoving &&
    !isSwapping &&
    state.player &&
    (state.player.action === 'grab_hold' || state.enemies.some((e) => e.alive && e.stunTimer > 0));
  const beckonFlash = beckon && Math.floor(state.time * 8) % 2 === 0;
  const squished = (vfx && vfx.squishedPassengers) || [];
  const loadCount = state && typeof state.trainLoadCount === 'number' ? state.trainLoadCount : 0;
  const loadPct = isSwapping && trainY < -4 ? 200 : 100 + loadCount * 25;

  ctx.save();
  ctx.beginPath();
  ctx.rect(x0 - 150, y0, w + 150, h);
  ctx.clip();

  // First-boarding crystal-clear platform hint ("把乘客推进电车 ▶") until player scores their first Door KO!
  if (
    state &&
    state.screen === 'playing' &&
    state.stageType !== 'train_car' &&
    (state.doorKoCount || 0) === 0 &&
    !isSwapping &&
    !isMoving
  ) {
    const bob = Math.sin((state.time || 0) * 6) * 5;
    const midY = bodyY0 + bodyH * 0.5;
    ctx.save();
    ctx.translate(x0 - 34 + bob, midY);
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(-108, -15, 96, 30);
    ctx.strokeStyle = '#009E60';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-108, -15, 96, 30);
    // Arrowhead pointing right into the lit open train car!
    ctx.fillStyle = '#009E60';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-14, -12);
    ctx.lineTo(-14, 12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = COLORS.yellow;
    ctx.font = '900 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('推进电车上车', -60, 4);
    ctx.restore();
  }

  // Inked railway ballast & steel rails visible ONLY while train swaps!
  ctx.fillStyle = '#14161C';
  ctx.fillRect(x0, y0, w, h);
  ctx.fillStyle = '#2B2E38';
  for (let ty = y0 + 8; ty < y0 + h; ty += 18) {
    ctx.fillRect(x0 + 8, ty, w - 20, 6);
  }
  ctx.fillStyle = '#EAE6DC';
  ctx.fillRect(x0 + 18, y0, 3, h);
  ctx.fillRect(T.WORLD_W - 26, y0, 3, h);

  // Roaring vertical B&W manga speedlines inside track chute when train blasts off or rushes in!
  if (isMoving) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const sOff = (state.time * 900) % 70;
    for (let sx = x0 + 10; sx < T.WORLD_W - 8; sx += 14) {
      for (let sy = y0 - 70 + sOff; sy < y0 + h; sy += 70) {
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx, sy + 42);
      }
    }
    ctx.stroke();
  }

  // Yellow-black temporary safety barrier on platform edge during 1.15s train swap
  if (isSwapping) {
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(x0 - 8, y0, 8, h);
    ctx.fillStyle = '#090A0D';
    for (let by = y0; by < y0 + h; by += 24) {
      ctx.fillRect(x0 - 8, by, 8, 12);
    }
  }

  // Live arriving/departing train vertical transform
  ctx.translate(0, Math.round(trainY));

  // === 1. TOP 2.5D 3/4 FRONT CAB FACE (JR E231 Shonan Line Train Nose + Windshield + Twin Headlights!!) ===
  // Twin warm headlight cones projecting upward when train glides in/out or idles!
  ctx.save();
  ctx.fillStyle = isMoving ? 'rgba(255, 232, 110, 0.34)' : 'rgba(255, 232, 110, 0.16)';
  ctx.beginPath();
  ctx.moveTo(x0 + 14, y0 + 12);
  ctx.lineTo(x0 + 2, y0 - 14);
  ctx.lineTo(x0 + 34, y0 - 14);
  ctx.lineTo(x0 + 24, y0 + 12);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x0 + 50, y0 + 12);
  ctx.lineTo(x0 + 42, y0 - 14);
  ctx.lineTo(x0 + 78, y0 - 14);
  ctx.lineTo(x0 + 62, y0 + 12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Heavy steel front coupler sticking out the top center of the train nose
  ctx.fillStyle = '#2A2F3A';
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 2;
  ctx.fillRect(x0 + 33, y0 + 1, 14, 9);
  ctx.strokeRect(x0 + 33, y0 + 1, 14, 9);

  // Slanted 2.5D stainless-steel front cab housing (beveled corners!)
  ctx.fillStyle = '#EAE7DF';
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(x0 + 8, y0 + 8);
  ctx.lineTo(T.WORLD_W - 6, y0 + 8);
  ctx.lineTo(T.WORLD_W, y0 + 22);
  ctx.lineTo(T.WORLD_W, bodyY0);
  ctx.lineTo(x0, bodyY0);
  ctx.lineTo(x0, y0 + 20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Iconic JR Shonan Line front bumper stripe (Green + Orange across the front nose!)
  ctx.fillStyle = '#009E60';
  ctx.fillRect(x0 + 4, y0 + 13, w - 10, 6);
  ctx.fillStyle = '#FF7A00';
  ctx.fillRect(x0 + 3, y0 + 19, w - 8, 5);
  ctx.fillStyle = '#090A0D';
  ctx.fillRect(x0 + 2, y0 + 24, w - 6, 2);

  // Twin bright glowing yellow round headlights + tiny red tail-light dots!
  ctx.fillStyle = '#FFE44D';
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x0 + 18, y0 + 17, 5, 0, Math.PI * 2);
  ctx.arc(x0 + 58, y0 + 17, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(x0 + 16, y0 + 15, 2.5, 2.5);
  ctx.fillRect(x0 + 56, y0 + 15, 2.5, 2.5);

  // Panoramic dark-tinted 2.5D driver's front windshield + diagonal manga glass shine!
  ctx.fillStyle = '#182235';
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 2.6;
  ctx.fillRect(x0 + 5, y0 + 28, w - 12, 26);
  ctx.strokeRect(x0 + 5, y0 + 28, w - 12, 26);
  // Subtle conductor cap silhouette inside cab windshield!
  ctx.fillStyle = '#2F3E58';
  ctx.fillRect(x0 + 13, y0 + 40, 12, 12);
  ctx.fillStyle = '#FAF8F2';
  ctx.fillRect(x0 + 12, y0 + 36, 14, 5);
  // Diagonal crisp white manga windshield shine streaks
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(x0 + 34, y0 + 51);
  ctx.lineTo(x0 + 48, y0 + 31);
  ctx.moveTo(x0 + 46, y0 + 51);
  ctx.lineTo(x0 + 56, y0 + 36);
  ctx.stroke();

  // Glowing JR Destination LED Banner right behind windshield ("23:59 終電")
  ctx.fillStyle = '#090A0D';
  ctx.fillRect(x0 + 5, y0 + 56, w - 12, 15);
  ctx.fillStyle = '#FF9F1C';
  ctx.font = '900 9.5px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('JR 終電 4号車', x0 + 5 + (w - 12) * 0.5, y0 + 67);

  // === 2. 2.5D 3/4 OBLIQUE COMMUTER CAR BODY (Standing Left Side-Wall + Elevated Silver Roof!) ===
  // Stainless-steel oblique left side wall
  ctx.fillStyle = '#EAE7DF';
  ctx.fillRect(x0, bodyY0, sideW, bodyH);
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 3.2;
  ctx.strokeRect(x0, bodyY0, sideW, bodyH);

  // Iconic JR Shonan Line Green & Orange livery stripe running along the steel side wall pillars!
  ctx.fillStyle = '#009E60';
  ctx.fillRect(x0 + 3, bodyY0 + 1, 7, bodyH - 2);
  ctx.fillStyle = '#FF7A00';
  ctx.fillRect(x0 + 10, bodyY0 + 1, 5, bodyH - 2);
  ctx.fillStyle = '#090A0D';
  ctx.fillRect(x0 + 15, bodyY0 + 1, 2, bodyH - 2);

  // Tinted passenger windows nestled on the pillars between open doorways!
  for (let pIdx = 0; pIdx <= bayCount; pIdx++) {
    const py = bodyY0 + pIdx * (bayH + bayGap) + 3;
    const ph = bayGap - 6;
    if (ph >= 10) {
      ctx.fillStyle = '#25334C';
      ctx.fillRect(x0 + 20, py, sideW - 26, ph);
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(x0 + 20, py, sideW - 26, ph);
      ctx.fillStyle = 'rgba(255, 245, 200, 0.45)';
      ctx.fillRect(x0 + 24, py + 2, sideW - 34, ph - 4);
    }
  }

  // Elevated 2.5D curved silver train roof on far right + drop shadow onto side wall!
  ctx.fillStyle = 'rgba(9, 10, 13, 0.28)';
  ctx.fillRect(roofX - 5, bodyY0, 5, bodyH);
  ctx.fillStyle = '#C9CFD9';
  ctx.fillRect(roofX, bodyY0, roofW, bodyH);
  ctx.fillStyle = '#E5E9F0';
  ctx.fillRect(roofX + 2, bodyY0, 6, bodyH);
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(roofX, bodyY0);
  ctx.lineTo(roofX, bodyY0 + bodyH);
  ctx.stroke();

  // 2 white 3D rooftop HVAC air-conditioner units + silver diamond pantograph (集电弓)!
  const acYs = [bodyY0 + 48, bodyY0 + bodyH - 110];
  for (let a = 0; a < acYs.length; a++) {
    const vy = acYs[a];
    ctx.fillStyle = '#F2F4F8';
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 1.8;
    ctx.fillRect(roofX + 6, vy, 16, 56);
    ctx.strokeRect(roofX + 6, vy, 16, 56);
    ctx.fillStyle = '#7E8696';
    for (let ly = vy + 8; ly < vy + 48; ly += 8) {
      ctx.fillRect(roofX + 9, ly, 10, 3);
    }
  }
  // Diamond silver roof pantograph (集电弓) right in the center of the roof!
  const pantoY = bodyY0 + bodyH * 0.5;
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(roofX + 14, pantoY - 22);
  ctx.lineTo(roofX + 6, pantoY);
  ctx.lineTo(roofX + 14, pantoY + 22);
  ctx.lineTo(roofX + 22, pantoY);
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = '#525B6B';
  ctx.fillRect(roofX + 5, pantoY - 2, 18, 4);

  // === 3. THREE 2.5D OBLIQUE BRIGHT WARM-LIT OPEN TRAIN DOORWAYS (with Blue Bench Seats & Hanging Straps!) ===
  for (let i = 0; i < bayCount; i++) {
    const bx = x0 + 2;
    const by = bodyY0 + bayGap + i * (bayH + bayGap);
    const bw = sideW - 4;

    // Warm fluorescent cabin glow spilling onto the platform threshold so it NEVER reads like a dark pit!
    if (slamProgress <= 0.15 && !isSwapping) {
      ctx.fillStyle = beckonFlash ? 'rgba(255, 224, 102, 0.34)' : 'rgba(255, 245, 200, 0.24)';
      ctx.fillRect(x0 - 22, by + 6, 22, bayH - 12);
    }

    // Bright warm-cream fluorescent commuter train cabin floor!
    ctx.fillStyle = beckonFlash ? '#FFF2B2' : '#FAF1D6';
    ctx.fillRect(bx, by, bw, bayH);

    // 2.5D oblique doorway depth bevel at top/bottom jambs (creates crisp 3D recession into the car!)
    ctx.fillStyle = '#D5CCB4';
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + bw, by);
    ctx.lineTo(bx + bw, by + 9);
    ctx.lineTo(bx + 7, by + 9);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(bx, by + bayH);
    ctx.lineTo(bx + bw, by + bayH);
    ctx.lineTo(bx + bw, by + bayH - 9);
    ctx.lineTo(bx + 7, by + bayH - 9);
    ctx.closePath();
    ctx.fill();

    // Warm interior cabin floor grid tiles
    ctx.strokeStyle = 'rgba(130, 118, 92, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let gy = by + 18; gy < by + bayH - 8; gy += 18) {
      ctx.moveTo(bx + 5, gy);
      ctx.lineTo(bx + bw - 14, gy);
    }
    ctx.stroke();

    // Classic Japanese commuter train padded BLUE bench seats along the far-right interior cabin wall!
    ctx.fillStyle = '#2B6CB0';
    ctx.fillRect(bx + bw - 14, by + 10, 13, bayH - 20);
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(bx + bw - 14, by + 10, 13, bayH - 20);
    ctx.fillStyle = '#5390D9';
    ctx.fillRect(bx + bw - 13, by + 12, 4, bayH - 24);
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 1.1;
    for (let sy = by + 34; sy < by + bayH - 18; sy += 26) {
      ctx.beginPath();
      ctx.moveTo(bx + bw - 14, sy);
      ctx.lineTo(bx + bw - 1, sy);
      ctx.stroke();
    }

    // Overhead stainless handrail pole + hanging white commuter straps (つり革)!
    ctx.strokeStyle = '#6B7280';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx + bw - 20, by + 8);
    ctx.lineTo(bx + bw - 20, by + bayH - 8);
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 1.5;
    for (let s = 0; s < 3; s++) {
      const sy = by + 26 + s * 36;
      const sx = bx + bw - 20;
      ctx.beginPath();
      ctx.arc(sx, sy, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Crisp metallic doorway threshold step plate
    ctx.fillStyle = '#D6D2C6';
    ctx.fillRect(bx, by, 5, bayH);
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(bx + 5, by, 1.5, bayH);

    // Squished B&W Manga Passenger Faces & Flat Palms pressed against the train doorway!
    let bayCountDrawn = 0;
    for (let s = 0; s < squished.length; s++) {
      const sq = squished[s];
      if (sq.bayIndex !== i) continue;
      bayCountDrawn += 1;
      const sx = bx + 18 + ((sq.slot * 7) % 16);
      const sy = by + 24 + ((bayCountDrawn * 28) % Math.max(22, bayH - 42));
      const pop = 1 + (sq.popTimer > 0 ? (sq.popTimer / 0.3) * 0.48 : 0);

      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(pop, pop);
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-10, 5, 4.2, 0, Math.PI * 2);
      ctx.arc(10, 5, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, 9.8, 8.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (sq.isMidBoss) {
        ctx.fillStyle = COLORS.yellow;
        ctx.fillRect(-9, -7, 18, 4);
      } else if (sq.kind === 'door_rusher') {
        ctx.fillStyle = COLORS.magenta;
        ctx.fillRect(-2, 7, 4, 5);
      } else if (sq.kind === 'phone_walker') {
        ctx.fillStyle = COLORS.cyan;
        ctx.fillRect(6, 2, 5, 7);
      }
      ctx.fillStyle = '#090A0D';
      ctx.fillRect(-4.5, -2, 2.8, 2.2);
      ctx.fillRect(2, -2, 2.8, 2.2);
      ctx.beginPath();
      ctx.arc(0, 3, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2.5D Sliding steel train doors (half-closing warning during final 5s bell, glass pane visible!)
    const bellNarrow = state && state.bellWarnTriggered && !isSwapping ? 0.16 : 0;
    const isFaulty = state && state.anomalyId === 'faulty_doors' && state.faultyBayIndex === i;
    const leafH = bayH * (0.12 + Math.max(slamProgress * 0.38, bellNarrow));
    ctx.fillStyle = slamProgress > 0.1 ? 'rgba(218, 224, 232, 0.86)' : '#CFD5DF';
    ctx.fillRect(bx + 2, by, bw - 2, leafH);
    ctx.fillRect(bx + 2, by + bayH - leafH, bw - 2, leafH);

    // Crisp white diagonal manga glass shine streaks on door leaves
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(bx + 10, by + Math.min(leafH - 5, 14));
    ctx.lineTo(bx + 22, by + 4);
    ctx.moveTo(bx + 10, by + bayH - 4);
    ctx.lineTo(bx + 22, by + bayH - Math.min(leafH - 4, 14));
    ctx.stroke();

    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(bx + 2, by + leafH - 3.5, bw - 2, 3.5);
    ctx.fillRect(bx + 2, by + bayH - leafH, bw - 2, 3.5);

    ctx.strokeStyle = isFaulty
      ? COLORS.yellow
      : state && state.bellWarnTriggered && Math.floor(state.time * 12) % 2 === 0
      ? COLORS.magenta
      : beckon && slamProgress <= 0.05
      ? '#009E60'
      : '#090A0D';
    ctx.lineWidth = isFaulty || beckon ? 3.5 : 2.8;
    ctx.strokeRect(bx, by, bw, bayH);

    if (isFaulty) {
      // Yellow-black diagonal maintenance tape X sealing this door into a pinball bumper!
      ctx.save();
      ctx.fillStyle = 'rgba(9, 10, 13, 0.65)';
      ctx.fillRect(bx, by, bw, bayH);
      ctx.strokeStyle = COLORS.yellow;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(bx + 4, by + 10);
      ctx.lineTo(bx + bw - 4, by + bayH - 10);
      ctx.moveTo(bx + bw - 4, by + 10);
      ctx.lineTo(bx + 4, by + bayH - 10);
      ctx.stroke();
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 8]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#090A0D';
      ctx.fillRect(bx + 4, by + bayH * 0.5 - 12, bw - 8, 24);
      ctx.fillStyle = COLORS.yellow;
      ctx.font = '900 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('点検封锁', bx + bw * 0.5, by + bayH * 0.5 + 4);
      ctx.restore();
    } else if (slamProgress <= 0.05) {
      // High-contrast boarding pill inside bright lit train doorway ("上车▶" / "电车门")
      ctx.fillStyle = beckonFlash ? '#009E60' : '#090A0D';
      ctx.fillRect(bx + 5, by + bayH * 0.5 - 11, bw - 21, 22);
      ctx.fillStyle = beckonFlash ? COLORS.yellow : '#FFFFFF';
      ctx.font = '900 10.5px sans-serif';
      ctx.textAlign = 'center';
      const doorLbl = state && state.anomalyId === 'faulty_doors' ? '活门×2▶' : beckon ? '上车▶' : '电车门';
      ctx.fillText(doorLbl, bx + 5 + (bw - 21) * 0.5, by + bayH * 0.5 + 4);
    }
  }

  // Live Train Load Meter ("满员 100% -> 200% 发车!") synced cleanly to state.trainLoadCount!
  ctx.save();
  ctx.translate(T.WORLD_W - 9, y0 + h * 0.5);
  ctx.rotate(-Math.PI * 0.5);
  const fullFlash = loadPct >= 175;
  ctx.fillStyle = fullFlash ? COLORS.magenta : '#090A0D';
  ctx.fillRect(-56, -8, 112, 16);
  ctx.fillStyle = fullFlash ? COLORS.yellow : '#FFFFFF';
  ctx.font = '900 10.5px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(loadPct >= 200 ? '★ 200% 发车!! ★' : `满员率 ${loadPct}% (${loadCount}/4)`, 0, 4);
  ctx.restore();

  ctx.restore();

  // EXPRESS TRAIN PASS-THROUGH (特急通過) warning flash & roaring pitch-black manga bullet train overlay!
  if (state && state.expressState === 'warn') {
    const flash = Math.floor(state.time * 14) % 2 === 0;
    ctx.save();
    ctx.fillStyle = flash ? 'rgba(255, 46, 99, 0.34)' : 'rgba(255, 210, 30, 0.28)';
    ctx.fillRect(x0 - 12, y0, w + 12, h);
    ctx.translate(x0 + w * 0.45, y0 + h * 0.5);
    ctx.rotate(-Math.PI * 0.5);
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(-130, -16, 260, 32);
    ctx.fillStyle = flash ? COLORS.yellow : COLORS.magenta;
    ctx.font = '900 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ 特急通過 · 注意强吸风!! ⚠', 0, 6);
    ctx.restore();
  } else if (state && state.expressState === 'passing') {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0 - 8, y0, w + 8, h);
    ctx.clip();
    // Roaring pitch-black Shinkansen / Express train tearing UP the right track!
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(x0 - 4, y0, w + 4, h);
    const streakOff = (state.time * 1900) % 120;
    ctx.fillStyle = COLORS.cyan;
    ctx.fillRect(x0 + 6, y0, 6, h);
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(x0 + 14, y0, 3, h);
    ctx.fillStyle = '#FFFFFF';
    for (let sy = y0 - 120 + streakOff; sy < y0 + h + 120; sy += 120) {
      ctx.fillRect(x0 + 24, sy, 32, 68);
    }
    ctx.restore();
  }
}

function drawTrainCarEnvironment(ctx, state) {
  // 12s HIGH-SPEED BRAKING TRAIN CAR STAGE (疾驰车厢急刹突围战: Midnight Tokyo streaking past windows!)
  const t = state.time;
  const minX = T.TRAIN_CAR_MIN_X;
  const maxX = T.TRAIN_CAR_MAX_X;
  const minY = T.TRAIN_CAR_MIN_Y;
  const maxY = T.TRAIN_CAR_MAX_Y;
  const carW = maxX - minX;
  const carH = maxY - minY;
  const braking = state.trainCarBrakeState === 'braking';
  const warn = state.trainCarBrakeState === 'warn';
  const scrollSpd = braking ? 520 : 1480;

  ctx.save();
  // 1. Exterior Midnight Tokyo Streaking Past Top & Bottom Windows!
  ctx.fillStyle = '#090A0D';
  ctx.fillRect(0, T.TOP_HUD_H, T.WORLD_W, T.WORLD_H - T.TOP_HUD_H);

  // Blurred passing midnight Tokyo skyline & flashing neon storefront streaks outside top/bottom windows!
  const cityOff = (t * scrollSpd * 0.45) % 240;
  ctx.fillStyle = '#191D26';
  for (let x = -cityOff; x < T.WORLD_W + 240; x += 240) {
    ctx.fillRect(x, T.TOP_HUD_H + 10, 74, 88);
    ctx.fillRect(x + 90, T.TOP_HUD_H + 24, 110, 74);
    ctx.fillRect(x + 30, maxY + 14, 92, 74);
    ctx.fillRect(x + 145, maxY + 8, 70, 82);
  }
  // Passing midnight Tokyo neon sign streaks (crimson izakaya / cyan konbini / amber signs!)
  const neonOff = (t * scrollSpd * 0.9) % 480;
  const neonColors = ['rgba(255, 46, 99, 0.55)', 'rgba(0, 209, 255, 0.5)', 'rgba(255, 210, 30, 0.5)'];
  for (let i = 0; i < 3; i++) {
    const nx = ((i * 170 - neonOff) % (T.WORLD_W + 480) + (T.WORLD_W + 480)) % (T.WORLD_W + 480) - 180;
    ctx.fillStyle = neonColors[i];
    ctx.fillRect(nx, T.TOP_HUD_H + 34 + (i % 2) * 26, 130, 12);
    ctx.fillRect(T.WORLD_W - nx, maxY + 26 + (i % 2) * 24, 120, 10);
  }
  // Blazing white/cyan manga horizontal speedlines whipping outside windows!
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  const sOff = (t * scrollSpd) % 180;
  for (let i = 0; i < 10; i++) {
    const wy = i < 5 ? T.TOP_HUD_H + 16 + i * 18 : maxY + 16 + (i - 5) * 18;
    for (let wx = -sOff + (i % 2) * 70; wx < T.WORLD_W + 180; wx += 180) {
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + 95, wy);
    }
  }
  ctx.stroke();

  // Heavy passing steel catenary poles flashing past
  const poleOff = (t * scrollSpd * 1.15) % 420;
  ctx.fillStyle = '#2E3442';
  for (let px = -poleOff; px < T.WORLD_W + 420; px += 420) {
    ctx.fillRect(px, T.TOP_HUD_H, 14, minY - T.TOP_HUD_H);
    ctx.fillRect(px, maxY, 14, T.WORLD_H - maxY);
  }

  // 2. Train Car Steel Roof Frame, Windows & Iconic Japanese Long Bench Seats (ロングシート!)
  ctx.fillStyle = '#E8E4D8';
  ctx.fillRect(minX - 20, minY - 36, carW + 64, carH + 72);
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 4.5;
  ctx.strokeRect(minX - 20, minY - 36, carW + 64, carH + 72);

  // Top & Bottom Long Bench Seats (priority seats in crisp blue/yellow + standard B&W hatched upholstery!)
  for (let side = 0; side < 2; side++) {
    const sy = side === 0 ? minY - 26 : maxY + 2;
    ctx.fillStyle = '#2A2E3A';
    ctx.fillRect(minX + 12, sy, carW - 24, 24);
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2.6;
    ctx.strokeRect(minX + 12, sy, carW - 24, 24);
    // Priority seat section (優先席) near right end
    ctx.fillStyle = COLORS.cyan;
    ctx.fillRect(maxX - 165, sy + 2, 130, 20);
    ctx.strokeRect(maxX - 165, sy + 2, 130, 20);
    // Seat cushion seam ticks
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let sx = minX + 54; sx < maxX - 30; sx += 44) {
      ctx.moveTo(sx, sy + 2);
      ctx.lineTo(sx, sy + 22);
    }
    ctx.stroke();
  }

  // 3. Crisp Manga Linoleum Train Car Floor + Center Aisle Runner!
  ctx.fillStyle = '#F6F3EA';
  ctx.fillRect(minX, minY, carW, carH);
  ctx.fillStyle = '#E8E3D6';
  ctx.fillRect(minX, minY + carH * 0.28, carW, carH * 0.44);

  // Floor seam ribs & diagonal moving window light shafts racing backward across linoleum!
  ctx.save();
  ctx.beginPath();
  ctx.rect(minX, minY, carW, carH);
  ctx.clip();
  const shaftSpd = braking ? 380 : 1280;
  const shaftOff = (t * shaftSpd) % 260;
  const shaftW = braking ? 135 : 88;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
  for (let sx = -shaftOff; sx < maxX + 260; sx += 260) {
    ctx.beginPath();
    ctx.moveTo(sx, minY);
    ctx.lineTo(sx + shaftW, minY);
    ctx.lineTo(sx + shaftW - 76, maxY);
    ctx.lineTo(sx - 76, maxY);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  ctx.strokeStyle = 'rgba(9, 10, 13, 0.22)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  for (let x = minX + 64; x < maxX; x += 64) {
    ctx.moveTo(x, minY);
    ctx.lineTo(x, maxY);
  }
  ctx.stroke();

  // Left closed bulkhead & Right Open Gangway Execution Door (贯通门 · y: 256..428!)
  ctx.fillStyle = '#181B22';
  ctx.fillRect(minX - 18, minY, 18, carH);
  ctx.fillRect(maxX, minY, 44, 256 - minY);
  ctx.fillRect(maxX, 428, 44, maxY - 428);

  // Open roaring gangway doorway (y: 256..428)
  const gwFlash = Math.floor(t * 10) % 2 === 0;
  ctx.fillStyle = '#090A0D';
  ctx.fillRect(maxX, 256, 44, 172);
  ctx.fillStyle = COLORS.yellow;
  ctx.fillRect(maxX - 5, 256, 5, 172);
  ctx.strokeStyle = gwFlash ? COLORS.cyan : COLORS.yellow;
  ctx.lineWidth = 3.5;
  ctx.strokeRect(maxX, 256, 42, 172);
  ctx.save();
  ctx.translate(maxX + 22, 342);
  ctx.rotate(-Math.PI * 0.5);
  ctx.fillStyle = gwFlash ? COLORS.yellow : COLORS.cyan;
  ctx.font = '900 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('▶ 贯通门 · 踹飞下节 ▶', 0, 5);
  ctx.restore();

  // 4. Emergency Braking Warning Arrows (bidirectional!) & Metallic Wheel Sparks!
  if (warn || braking) {
    const pulse = Math.floor(t * 16) % 2 === 0;
    const bDir = state.trainCarBrakeDir || 1;
    ctx.fillStyle = braking
      ? bDir < 0
        ? 'rgba(34, 217, 138, 0.22)'
        : 'rgba(255, 210, 30, 0.24)'
      : 'rgba(255, 46, 99, 0.16)';
    ctx.fillRect(minX, minY, carW, carH);
    const arrowShift = ((t * (braking ? 680 : 240) * bDir) % 90 + 90) % 90;
    ctx.fillStyle = braking ? (pulse ? (bDir < 0 ? '#22D98A' : COLORS.yellow) : COLORS.magenta) : COLORS.magenta;
    ctx.font = '900 32px sans-serif';
    ctx.textAlign = 'center';
    for (let ax = minX + 40 + arrowShift; ax < maxX - 30; ax += 140) {
      ctx.fillText(bDir < 0 ? '◀◀' : '▶▶', ax, minY + carH * 0.5 + 12);
    }
    if (braking) {
      ctx.strokeStyle = bDir < 0 ? '#22D98A' : COLORS.yellow;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < 14; i++) {
        const sx = minX + ((i * 79 + t * 920) % carW);
        ctx.moveTo(sx, minY - 36);
        ctx.lineTo(sx - 28 * bDir, minY - 50);
        ctx.moveTo(sx, maxY + 36);
        ctx.lineTo(sx - 28 * bDir, maxY + 50);
      }
      ctx.stroke();
    }
  }

  // 5. Shattered Carriage Window Spiderweb Cracks (+¥40,000 per slammed window!)
  if (state.trainCarWindowCracks && state.trainCarWindowCracks.length > 0) {
    ctx.save();
    for (let i = 0; i < state.trainCarWindowCracks.length; i++) {
      const cr = state.trainCarWindowCracks[i];
      const cy = cr.side === 'top' ? minY - 14 : maxY + 14;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let r = 0; r < 6; r++) {
        const a = (r / 6) * Math.PI * 2 + i * 0.4;
        ctx.moveTo(cr.x, cy);
        ctx.lineTo(cr.x + Math.cos(a) * 18, cy + Math.sin(a) * 12);
      }
      ctx.stroke();
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.restore();
  }

  // 6. Active Train Car Theme Event Ribbon across top eaves!
  const carMeta = TRAIN_CAR_EVENT_BY_ID[state.trainCarEvent];
  if (carMeta) {
    ctx.save();
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(minX + 12, minY - 62, carW - 24, 24);
    ctx.fillStyle = carMeta.color;
    ctx.fillRect(minX + 12, minY - 62, 8, 24);
    ctx.strokeStyle = carMeta.color;
    ctx.lineWidth = 2;
    ctx.strokeRect(minX + 12, minY - 62, carW - 24, 24);
    ctx.fillStyle = carMeta.color;
    ctx.font = '900 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(carMeta.name, minX + 26, minY - 46);
    ctx.fillStyle = '#FAF8F2';
    ctx.font = '700 10.5px sans-serif';
    ctx.fillText(carMeta.sub, minX + 188, minY - 46, carW - 210);
    ctx.restore();
  }

  // Thick manga frame border around interior car
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 4;
  ctx.strokeRect(minX, minY, carW, carH);
  ctx.restore();
}

function drawTrainCarForeground(ctx, state) {
  // EVENT C: Tunnel Blackout Spotlight & Passing Tunnel Lamp Flashes!
  if (state.trainCarEvent === 'tunnel_blackout' && (state.trainCarLightTimer || 0) <= 0) {
    const p = state.player;
    const lampPulse = Math.sin(state.time * 4.5);
    const darkAlpha = lampPulse > 0.72 ? 0.34 : 0.76;
    ctx.save();
    ctx.fillStyle = `rgba(6, 8, 14, ${darkAlpha})`;
    ctx.beginPath();
    ctx.rect(T.TRAIN_CAR_MIN_X, T.TRAIN_CAR_MIN_Y, T.TRAIN_CAR_MAX_X - T.TRAIN_CAR_MIN_X, T.TRAIN_CAR_MAX_Y - T.TRAIN_CAR_MIN_Y);
    // Cut out player flashlight beam circle around attendant!
    ctx.arc(p.x + p.aimX * 48, p.y + p.aimY * 48, 142, 0, Math.PI * 2, true);
    ctx.fill('evenodd');
    ctx.strokeStyle = 'rgba(0, 209, 255, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x + p.aimX * 48, p.y + p.aimY * 48, 142, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Cinematic foreground silhouette rail & swaying commuter handstraps (つり革) along upper car edge!
  const braking = state.trainCarBrakeState === 'braking';
  const bDir = state.trainCarBrakeDir || 1;
  const railY = T.TRAIN_CAR_MIN_Y - 12;
  ctx.save();
  ctx.globalAlpha = 0.72;
  ctx.fillStyle = '#090A0D';
  ctx.fillRect(T.TRAIN_CAR_MIN_X, railY, T.TRAIN_CAR_MAX_X - T.TRAIN_CAR_MIN_X, 4);

  for (let i = 0; i < 6; i++) {
    const hx = T.TRAIN_CAR_MIN_X + 75 + i * 135;
    const swing = braking
      ? 0.68 * bDir + Math.sin(state.time * 32 + i) * 0.14
      : Math.sin(state.time * 5.2 + i * 0.9) * 0.16;
    ctx.save();
    ctx.translate(hx, railY + 2);
    ctx.rotate(swing);
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 22);
    ctx.stroke();
    ctx.fillStyle = '#FAF8F2';
    ctx.beginPath();
    ctx.arc(0, 31, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawTrainGrabPole(ctx, pole, state) {
  ctx.save();
  const isPinball = Boolean(pole.pinball);
  const flash = (pole.hitFlash || 0) > 0;
  // Ground cast shadow
  ctx.fillStyle = 'rgba(9, 10, 13, 0.34)';
  ctx.beginPath();
  ctx.ellipse(pole.x + 4, pole.y + 4, pole.r * 1.1, pole.r * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();

  // Floor steel flange base (glowing emerald-gold bumper ring in Pinball Brake mode!)
  ctx.fillStyle = isPinball ? (flash ? '#FFFFFF' : '#22D98A') : '#090A0D';
  ctx.beginPath();
  ctx.ellipse(pole.x, pole.y, pole.r + (isPinball ? 5 : 0), (pole.r + (isPinball ? 5 : 0)) * 0.58, 0, 0, Math.PI * 2);
  ctx.fill();
  if (isPinball) {
    ctx.strokeStyle = COLORS.yellow;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.fillStyle = '#E8E4D8';
  ctx.beginPath();
  ctx.ellipse(pole.x, pole.y - 2, pole.r * 0.68, pole.r * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tall chrome vertical handrail stanchion pole rising upward
  ctx.fillStyle = isPinball ? (flash ? COLORS.yellow : '#22D98A') : '#FFFFFF';
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 3;
  ctx.fillRect(pole.x - 6, pole.y - 78, 12, 78);
  ctx.strokeRect(pole.x - 6, pole.y - 78, 12, 78);
  ctx.fillStyle = '#090A0D';
  ctx.fillRect(pole.x + 1, pole.y - 76, 3.5, 74);

  // Swinging commuter handstrap (つり革) tilting wildly during Emergency Braking!
  const swing =
    state.trainCarBrakeState === 'braking'
      ? 0.62 * (state.trainCarBrakeDir || 1) + Math.sin(state.time * 28) * 0.14
      : Math.sin(state.time * 5 + pole.x) * 0.14;
  ctx.translate(pole.x, pole.y - 76);
  ctx.rotate(swing);
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 16);
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(0, 23, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawHardWalls(ctx, borderCracks = null) {
  // Pure Shonen Jump Manga Page Panel Gutters (thick jet-black ink margins + crisp white trim!)
  ctx.fillStyle = '#090A0D';
  ctx.fillRect(0, 0, T.WORLD_W, T.TOP_HUD_H);
  ctx.fillRect(0, T.TOP_HUD_H, T.WALL_PAD, T.WORLD_H - T.TOP_HUD_H);
  ctx.fillRect(0, T.WORLD_H - T.WALL_PAD, T.WORLD_W, T.WALL_PAD);

  // Hand-inked white manga cross-hatching inside left & bottom panel borders
  ctx.strokeStyle = 'rgba(243, 239, 230, 0.2)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let y = T.TOP_HUD_H + 8; y < T.WORLD_H - T.WALL_PAD; y += 16) {
    ctx.moveTo(6, y);
    ctx.lineTo(T.WALL_PAD - 6, y + 10);
  }
  for (let x = T.WALL_PAD + 8; x < T.WORLD_W - 8; x += 20) {
    ctx.moveTo(x, T.WORLD_H - T.WALL_PAD + 6);
    ctx.lineTo(x + 12, T.WORLD_H - 6);
  }
  ctx.stroke();

  // Crisp double-line Shonen Jump manga panel frame around playable stage
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  ctx.strokeRect(
    T.WALL_PAD - 3,
    T.TOP_HUD_H - 3,
    T.WORLD_W - T.WALL_PAD + 1,
    T.WORLD_H - T.WALL_PAD - T.TOP_HUD_H + 6
  );
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 4;
  ctx.strokeRect(
    T.WALL_PAD,
    T.TOP_HUD_H,
    T.DOOR_ZONE_X - T.WALL_PAD,
    T.WORLD_H - T.WALL_PAD - T.TOP_HUD_H
  );

  // PHYSICAL PANEL-BORDER FRACTURES (破框裂痕!): Wall-splats physically shatter the black comic gutter!
  if (borderCracks && borderCracks.length > 0) {
    ctx.save();
    for (let i = 0; i < borderCracks.length; i++) {
      const bc = borderCracks[i];
      const sz = bc.size;
      ctx.save();
      if (bc.side === 'left') {
        ctx.translate(T.WALL_PAD, bc.pos);
        ctx.rotate(Math.PI);
      } else if (bc.side === 'bottom') {
        ctx.translate(bc.pos, T.WORLD_H - T.WALL_PAD);
        ctx.rotate(Math.PI * 0.5);
      } else {
        ctx.translate(bc.pos, T.TOP_HUD_H);
        ctx.rotate(-Math.PI * 0.5);
      }
      // Jagged pure-white torn manga border bite + flying black chips
      ctx.fillStyle = '#FAF8F2';
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-2, -sz * 0.72);
      ctx.lineTo(sz * 0.55, -sz * 0.22);
      ctx.lineTo(sz * 0.95, 0);
      ctx.lineTo(sz * 0.45, sz * 0.34);
      ctx.lineTo(-2, sz * 0.68);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sz * 0.5, 0);
      ctx.lineTo(sz * 1.15, -sz * 0.28);
      ctx.moveTo(sz * 0.6, 0);
      ctx.lineTo(sz * 1.08, sz * 0.36);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
}

function drawFloorZones(ctx, zones) {
  for (let i = 0; i < zones.length; i++) {
    const z = zones[i];
    ctx.save();
    if (z.kind === 'foam') {
      ctx.fillStyle = 'rgba(255, 245, 184, 0.55)';
      ctx.strokeStyle = 'rgba(217, 167, 0, 0.7)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (z.kind === 'cans') {
      ctx.fillStyle = 'rgba(0, 209, 255, 0.16)';
      ctx.strokeStyle = COLORS.cyan;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (z.kind === 'glass') {
      ctx.fillStyle = 'rgba(0, 209, 255, 0.14)';
      ctx.strokeStyle = COLORS.magenta;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawFloorDecals(ctx, decals) {
  for (let i = 0; i < decals.length; i++) {
    const d = decals[i];
    ctx.save();
    ctx.translate(d.x, d.y);
    if (d.kind === 'foam') {
      // Hard-edge yellow-white beer foam splat + broken amber shards
      ctx.fillStyle = COLORS.foam;
      ctx.strokeStyle = COLORS.black;
      ctx.lineWidth = 2;
      ctx.beginPath();
      const lobes = 7;
      for (let k = 0; k < lobes; k++) {
        const a = (k / lobes) * Math.PI * 2 + d.seed;
        const rr = d.r * (0.55 + ((k * 37) % 10) * 0.045);
        ctx.moveTo(Math.cos(a) * rr * 0.45 + rr * 0.42, Math.sin(a) * rr * 0.45);
        ctx.arc(Math.cos(a) * rr * 0.45, Math.sin(a) * rr * 0.45, rr * 0.42, 0, Math.PI * 2);
      }
      ctx.fill();

      ctx.fillStyle = COLORS.crateBody;
      for (let k = 0; k < 5; k++) {
        const a = d.seed + k * 1.25;
        ctx.fillRect(Math.cos(a) * d.r * 0.55, Math.sin(a) * d.r * 0.55, 8, 5);
      }
    } else if (d.kind === 'vending_wreck') {
      ctx.rotate(d.angle || 0);
      ctx.fillStyle = '#8F9BB0';
      ctx.strokeStyle = COLORS.black;
      ctx.lineWidth = 2.5;
      ctx.fillRect(-34, -22, 68, 44);
      ctx.strokeRect(-34, -22, 68, 44);
      ctx.fillStyle = COLORS.cyan;
      ctx.fillRect(-26, -16, 32, 32);
      ctx.strokeRect(-26, -16, 32, 32);
      // Cracked glass cross
      ctx.beginPath();
      ctx.moveTo(-26, -16);
      ctx.lineTo(6, 16);
      ctx.moveTo(6, -16);
      ctx.lineTo(-26, 16);
      ctx.stroke();
    } else if (d.kind === 'can_lane') {
      ctx.rotate(d.angle || 0);
      const canColors = [COLORS.cyan, COLORS.magenta, COLORS.yellow, COLORS.white];
      for (let k = 0; k < 10; k++) {
        const cx = -45 + k * 11 + Math.sin(d.seed + k * 2.1) * 5;
        const cy = Math.cos(d.seed + k * 3.7) * 26;
        ctx.fillStyle = canColors[k % canColors.length];
        ctx.strokeStyle = COLORS.black;
        ctx.lineWidth = 1.5;
        ctx.fillRect(cx - 5, cy - 3, 10, 6);
        ctx.strokeRect(cx - 5, cy - 3, 10, 6);
      }
    } else if (d.kind === 'glass_shards') {
      for (let k = 0; k < 12; k++) {
        const a = d.seed + k * 1.15;
        const dist = (0.2 + ((k * 29) % 10) * 0.075) * d.r;
        const sx = Math.cos(a) * dist;
        const sy = Math.sin(a) * dist;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(a);
        ctx.fillStyle = k % 2 === 0 ? COLORS.cyan : COLORS.white;
        ctx.strokeStyle = COLORS.black;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(9, 0);
        ctx.lineTo(-5, -4);
        ctx.lineTo(-3, 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else if (d.kind === 'crack') {
      // Dramatic Naruto / JJK radiating concrete impact crater + tilted rubble wedges + ink debris!
      // Dark inner crater pit
      ctx.fillStyle = 'rgba(9, 10, 13, 0.22)';
      ctx.beginPath();
      ctx.arc(0, 0, d.r * 0.34, 0, Math.PI * 2);
      ctx.fill();

      // Jagged main radiating pure-black G-pen fissures + secondary forks
      const rays = 8;
      for (let k = 0; k < rays; k++) {
        const a = (k / rays) * Math.PI * 2 + (d.seed || 0) + (k % 2) * 0.19;
        const len = d.r * (0.78 + ((k * 37) % 10) * 0.055);
        const mx = Math.cos(a + 0.16) * len * 0.48;
        const my = Math.sin(a + 0.16) * len * 0.48;
        const ex = Math.cos(a) * len;
        const ey = Math.sin(a) * len;

        // Tapered thick ink wedge at crater center tapering to razor crack tip
        ctx.strokeStyle = '#090A0D';
        ctx.lineWidth = k % 2 === 0 ? 3.4 : 2.1;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(mx, my);
        ctx.stroke();

        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        if (k % 2 === 0) {
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(mx, my);
          ctx.lineTo(mx + Math.cos(a - 0.58) * len * 0.42, my + Math.sin(a - 0.58) * len * 0.42);
          ctx.stroke();
        }
      }

      // Tilted popped concrete rubble chunks (white top face + pitch-black outline!)
      for (let k = 0; k < 6; k++) {
        const a = (d.seed || 0) + k * 1.08;
        const dist = d.r * (0.35 + (k % 3) * 0.22);
        const rx = Math.cos(a) * dist;
        const ry = Math.sin(a) * dist;
        const sz = 4.5 + (k % 3) * 2.2;
        ctx.save();
        ctx.translate(rx, ry);
        ctx.rotate(a);
        ctx.fillStyle = k % 2 === 0 ? '#FAF8F2' : '#090A0D';
        ctx.strokeStyle = '#090A0D';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-sz, -sz * 0.5);
        ctx.lineTo(sz, -sz * 0.2);
        ctx.lineTo(sz * 0.4, sz * 0.7);
        ctx.lineTo(-sz * 0.8, sz * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else if (d.kind === 'ink_splat') {
      // Bleach-style organic black sumi-ink splash & directional droplets on white manga paper!
      ctx.rotate(d.angle || 0);
      ctx.fillStyle = '#090A0D';
      ctx.beginPath();
      ctx.ellipse(0, 0, d.r * 0.45, d.r * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
      for (let k = 0; k < 7; k++) {
        const a = (d.seed || 0) + (k - 3) * 0.38;
        const dist = d.r * (0.42 + ((k * 23) % 10) * 0.085);
        const rx = Math.cos(a) * dist;
        const ry = Math.sin(a) * dist * 0.6;
        ctx.beginPath();
        ctx.ellipse(rx, ry, 2.2 + (k % 3) * 1.4, 1.3 + (k % 2) * 0.8, a, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (d.kind === 'scuff') {
      ctx.rotate(d.angle || 0);
      ctx.fillStyle = 'rgba(20, 27, 45, 0.22)';
      ctx.fillRect(-d.r, -d.r * 0.35, d.r * 2, d.r * 0.7);
    }
    ctx.restore();
  }
}

function drawPendingDrops(ctx, drops) {
  for (let i = 0; i < drops.length; i++) {
    const d = drops[i];
    const progress = 1 - clamp(d.timer / d.duration, 0, 1);
    const isProp = d.category === 'prop';
    const r = isProp ? 26 : 24;

    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.strokeStyle = isProp ? COLORS.yellow : COLORS.magenta;
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = isProp ? 'rgba(255, 210, 30, 0.25)' : 'rgba(255, 46, 99, 0.22)';
    ctx.beginPath();
    ctx.arc(0, 0, r * progress, 0, Math.PI * 2);
    ctx.fill();

    // Falling silhouette indicator above target
    const fallY = -90 * (1 - progress);
    ctx.fillStyle = isProp ? COLORS.yellow : COLORS.magenta;
    ctx.strokeStyle = COLORS.black;
    ctx.lineWidth = 2;
    ctx.fillRect(-7, fallY - 7, 14, 14);
    ctx.strokeRect(-7, fallY - 7, 14, 14);
    ctx.restore();
  }
}

function drawProjectiles(ctx, projectiles) {
  for (let i = 0; i < projectiles.length; i++) {
    const pr = projectiles[i];
    const ang = Math.atan2(pr.vy, pr.vx);
    ctx.save();
    ctx.translate(pr.x, pr.y);
    ctx.rotate(ang);
    ctx.strokeStyle = COLORS.black;
    ctx.lineWidth = 2;
    if (pr.kind === 'can') {
      ctx.fillStyle = COLORS.yellow;
      ctx.fillRect(-7, -4.5, 14, 9);
      ctx.strokeRect(-7, -4.5, 14, 9);
      ctx.fillStyle = COLORS.magenta;
      ctx.fillRect(-2, -4.5, 4, 9);
    } else if (pr.kind === 'enemy_can') {
      // Spinning 9% Strong Zero tallboy can (magenta/silver when hostile, golden-yellow when parried back!)
      ctx.rotate(pr.life * 18);
      ctx.fillStyle = pr.hostile ? '#E8ECF4' : COLORS.yellow;
      ctx.fillRect(-9, -5.5, 18, 11);
      ctx.strokeRect(-9, -5.5, 18, 11);
      ctx.fillStyle = pr.hostile ? COLORS.magenta : COLORS.cyan;
      ctx.fillRect(-4, -5.5, 8, 11);
      ctx.fillStyle = '#090A0D';
      ctx.fillRect(6, -4, 2, 8);
    } else if (pr.kind === 'briefcase') {
      // Spinning boomerang salaryman leather briefcase (cyan glow when parried back!)
      ctx.rotate(pr.life * 16);
      ctx.fillStyle = pr.hostile ? '#7A4322' : COLORS.cyan;
      ctx.fillRect(-13, -9, 26, 18);
      ctx.strokeRect(-13, -9, 26, 18);
      // Top handle
      ctx.strokeStyle = COLORS.black;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-5, -13, 10, 4);
      // Brass/yellow clasps
      ctx.fillStyle = pr.hostile ? COLORS.yellow : COLORS.white;
      ctx.fillRect(-8, -3, 4, 5);
      ctx.fillRect(4, -3, 4, 5);
    } else if (pr.kind === 'boss_case') {
      // Rolling hostile/reflected golden-week suitcase projectile
      ctx.fillStyle = pr.hostile ? COLORS.magenta : COLORS.cyan;
      ctx.fillRect(-11, -8, 22, 16);
      ctx.strokeRect(-11, -8, 22, 16);
      ctx.fillStyle = COLORS.yellow;
      ctx.fillRect(-4, -8, 8, 16);
    } else if (pr.kind === 'champagne_cork') {
      // Sparkling golden spinning champagne cork projectile (flips cyan-gold when parried back!)
      ctx.rotate(pr.life * 22);
      ctx.fillStyle = pr.hostile ? COLORS.yellow : COLORS.cyan;
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(4, 0, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#D99B38';
      ctx.fillRect(-10, -4.5, 11, 9);
      ctx.strokeRect(-10, -4.5, 11, 9);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(2, -3, 3, 3);
    } else if (pr.kind === 'bill_talisman') {
      // Flying Golden-Magenta ¥500,000 Invoice Talisman Slip!
      ctx.rotate(pr.life * 20);
      ctx.fillStyle = COLORS.yellow;
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 2.4;
      ctx.fillRect(-11, -7, 22, 14);
      ctx.strokeRect(-11, -7, 22, 14);
      ctx.fillStyle = COLORS.magenta;
      ctx.fillRect(-11, -7, 6, 14);
      ctx.fillStyle = '#090A0D';
      ctx.font = '900 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('¥', 3, 4);
    } else if (pr.kind === 'water_blade') {
      // Razor crescent water-slash wave from Umbrella Ronin (flips golden-yellow when parried!)
      ctx.fillStyle = pr.hostile ? COLORS.cyan : COLORS.yellow;
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(15, 0);
      ctx.quadraticCurveTo(4, -15, -11, -13);
      ctx.quadraticCurveTo(-1, -4, -3, 0);
      ctx.quadraticCurveTo(-1, 4, -11, 13);
      ctx.quadraticCurveTo(4, 15, 15, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Razor pure-white inner water crest
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.quadraticCurveTo(2, -9, -5, -7);
      ctx.quadraticCurveTo(2, 0, -5, 7);
      ctx.quadraticCurveTo(2, 9, 11, 0);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = COLORS.cyan;
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(-6, -5);
      ctx.lineTo(-4, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawEnemyTelegraphs(ctx, state) {
  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (!e.alive || e.aiState !== 'windup') continue;

    const def = ENEMY_DEFS[e.kind];
    const progress = clamp(1 - e.aiTimer / def.windupSec, 0, 1);

    ctx.save();
    if (e.isEkidenBoss) {
      if (e.bossAttackKind === 'cup_rain') {
        // 4-way water-cup fan telegraph matching actual projectile angles!
        const pFan = clamp(1 - e.aiTimer / 0.48, 0, 1);
        const angle = Math.atan2(e.attackDirY, e.attackDirX);
        ctx.translate(e.x, e.y);
        ctx.rotate(angle);
        ctx.fillStyle = 'rgba(0, 209, 255, 0.22)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 265 * pFan, -0.44, 0.44);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = pFan > 0.7 ? COLORS.yellow : COLORS.cyan;
        ctx.lineWidth = 2.8;
        for (let k = -1; k <= 2; k++) {
          const a = (k - 0.5) * 0.24;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * 265, Math.sin(a) * 265);
          ctx.stroke();
        }
        ctx.strokeStyle = '#090A0D';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, 265, -0.44, 0.44);
        ctx.stroke();
      } else {
        // Rotated sprint_lane / switchback_cut dash corridor matching exact dash velocity * 0.44s!
        const pDash = clamp(1 - e.aiTimer / 0.48, 0, 1);
        const dashSpd = e.bossPhase === 2 ? 960 : 840;
        const len = Math.min(460, dashSpd * 0.44);
        const angle = Math.atan2(e.attackDirY, e.attackDirX);
        ctx.translate(e.x, e.y);
        ctx.rotate(angle);
        ctx.fillStyle = 'rgba(230, 57, 70, 0.2)';
        ctx.fillRect(0, -e.r * 0.92, len, e.r * 1.84);
        ctx.fillStyle = 'rgba(255, 46, 99, 0.46)';
        ctx.fillRect(0, -e.r * 0.92, len * pDash, e.r * 1.84);
        ctx.strokeStyle = pDash > 0.7 ? COLORS.yellow : COLORS.magenta;
        ctx.lineWidth = 3.5;
        ctx.strokeRect(0, -e.r * 0.92, len, e.r * 1.84);
        // Track-lane center stripe + chevrons
        ctx.strokeStyle = '#FAF8F2';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([16, 10]);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(len, 0);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    } else if (e.isOkamiBoss) {
      if (e.bossAttackKind === 'tub_slam') {
        // Exact 148px Cedar Bath Tub Slam AoE (+ 6-ray P2 scalding bolt markers!)
        const pSlam = clamp(1 - e.aiTimer / 0.46, 0, 1);
        const slamR = 148;
        ctx.fillStyle = 'rgba(200, 55, 45, 0.18)';
        ctx.beginPath();
        ctx.arc(e.x, e.y, slamR, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 46, 99, 0.38)';
        ctx.beginPath();
        ctx.arc(e.x, e.y, slamR * pSlam, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = pSlam > 0.7 ? COLORS.yellow : COLORS.magenta;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(e.x, e.y, slamR, 0, Math.PI * 2);
        ctx.stroke();
        if (e.bossPhase === 2) {
          ctx.strokeStyle = COLORS.yellow;
          ctx.lineWidth = 2.6;
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2 + 0.25;
            ctx.beginPath();
            ctx.moveTo(e.x + Math.cos(a) * (e.r + 8), e.y + Math.sin(a) * (e.r + 8));
            ctx.lineTo(e.x + Math.cos(a) * (slamR + 48 * pSlam), e.y + Math.sin(a) * (slamR + 48 * pSlam));
            ctx.stroke();
          }
        }
      } else if (e.bossAttackKind === 'egg_kaiseki') {
        // 5-way Volcanic Black Egg fan telegraph
        const pFan = clamp(1 - e.aiTimer / 0.46, 0, 1);
        const angle = Math.atan2(e.attackDirY, e.attackDirX);
        ctx.translate(e.x, e.y);
        ctx.rotate(angle);
        ctx.fillStyle = 'rgba(224, 64, 251, 0.22)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 250 * pFan, -0.52, 0.52);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = pFan > 0.7 ? COLORS.yellow : '#E040FB';
        ctx.lineWidth = 2.8;
        for (let k = -2; k <= 2; k++) {
          const a = k * 0.22;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * 250, Math.sin(a) * 250);
          ctx.stroke();
        }
        ctx.strokeStyle = '#090A0D';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 250, -0.52, 0.52);
        ctx.stroke();
      } else if (e.bossAttackKind === 'onsen_tsunami') {
        // Full-height right-wall Tsunami Wave sweep warning!
        const pWave = clamp(1 - e.aiTimer / 0.64, 0, 1);
        const y0 = T.TOP_HUD_H + 34;
        const h = T.WORLD_H - T.WALL_PAD - y0;
        const rx = T.WORLD_W - T.WALL_PAD - 96;
        ctx.fillStyle = `rgba(0, 184, 234, ${0.18 + pWave * 0.28})`;
        ctx.fillRect(rx, y0, 96, h);
        ctx.strokeStyle = pWave > 0.7 ? COLORS.yellow : COLORS.cyan;
        ctx.lineWidth = 4;
        ctx.strokeRect(rx, y0, 96, h);
        ctx.fillStyle = '#090A0D';
        ctx.fillRect(rx - 140, y0 + h * 0.5 - 18, 132, 34);
        ctx.strokeStyle = COLORS.cyan;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(rx - 140, y0 + h * 0.5 - 18, 132, 34);
        ctx.fillStyle = COLORS.cyan;
        ctx.font = '900 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('◀ 🌊 海啸来袭!!', rx - 74, y0 + h * 0.5 + 4);
      } else if (e.bossAttackKind === 'geyser_wave') {
        // Volcanic tremor summon aura around Okami
        const pSum = clamp(1 - e.aiTimer / 0.44, 0, 1);
        ctx.strokeStyle = '#E040FB';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r + 18 + pSum * 64, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        // towel_whip 2-hit lunging snap lane matching exact lunge distance!
        const pWhip = clamp(1 - e.aiTimer / 0.44, 0, 1);
        const dashSpd = e.bossPhase === 2 ? 820 : 740;
        const len = dashSpd * 0.3;
        const angle = Math.atan2(e.attackDirY, e.attackDirX);
        ctx.translate(e.x, e.y);
        ctx.rotate(angle);
        ctx.fillStyle = 'rgba(200, 55, 45, 0.2)';
        ctx.fillRect(0, -e.r * 0.9, len, e.r * 1.8);
        ctx.fillStyle = 'rgba(255, 46, 99, 0.46)';
        ctx.fillRect(0, -e.r * 0.9, len * pWhip, e.r * 1.8);
        ctx.strokeStyle = pWhip > 0.7 ? COLORS.yellow : COLORS.magenta;
        ctx.lineWidth = 3.5;
        ctx.strokeRect(0, -e.r * 0.9, len, e.r * 1.8);
      }
    } else if (e.isUmbrellaBoss) {
      if (e.bossAttackKind === 'water_fan') {
        const pFan = clamp(1 - e.aiTimer / T.UMBRELLA_WATER_WINDUP, 0, 1);
        const angle = Math.atan2(e.attackDirY, e.attackDirX);
        ctx.translate(e.x, e.y);
        ctx.rotate(angle);
        ctx.fillStyle = 'rgba(0, 209, 255, 0.2)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 255 * pFan, -0.58, 0.58);
        ctx.closePath();
        ctx.fill();
        // 5 razor telegraph rays matching the 5 water blades!
        ctx.strokeStyle = pFan > 0.72 ? COLORS.yellow : COLORS.cyan;
        ctx.lineWidth = 2.6;
        for (let k = -2; k <= 2; k++) {
          const a = k * 0.26;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * 255, Math.sin(a) * 255);
          ctx.stroke();
        }
        ctx.strokeStyle = '#090A0D';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 255, -0.58, 0.58);
        ctx.stroke();
      } else {
        // Long sharp Iaido Umbrella-Thrust lane!
        const pIaido = clamp(1 - e.aiTimer / T.UMBRELLA_IAIDO_WINDUP, 0, 1);
        const len = T.UMBRELLA_IAIDO_SPEED * T.UMBRELLA_IAIDO_SEC;
        const angle = Math.atan2(e.attackDirY, e.attackDirX);
        ctx.translate(e.x, e.y);
        ctx.rotate(angle);
        ctx.fillStyle = 'rgba(0, 209, 255, 0.18)';
        ctx.fillRect(0, -e.r * 0.8, len, e.r * 1.6);
        ctx.fillStyle = 'rgba(255, 46, 99, 0.44)';
        ctx.fillRect(0, -e.r * 0.8, len * pIaido, e.r * 1.6);
        ctx.strokeStyle = pIaido > 0.72 ? COLORS.yellow : COLORS.magenta;
        ctx.lineWidth = 3.5;
        ctx.strokeRect(0, -e.r * 0.8, len, e.r * 1.6);
        // Razor center flash line
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(len, 0);
        ctx.stroke();
      }
    } else if (e.isMidBoss) {
      if (e.bossAttackKind === 'beer_stomp') {
        const pStomp = clamp(1 - e.aiTimer / T.MIDBOSS_STOMP_WINDUP, 0, 1);
        const stompR = T.MIDBOSS_STOMP_RADIUS;
        ctx.fillStyle = 'rgba(255, 210, 30, 0.2)';
        ctx.beginPath();
        ctx.arc(e.x, e.y, stompR, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 46, 99, 0.34)';
        ctx.beginPath();
        ctx.arc(e.x, e.y, stompR * pStomp, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = pStomp > 0.72 ? COLORS.yellow : COLORS.magenta;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(e.x, e.y, stompR, 0, Math.PI * 2);
        ctx.stroke();
      } else if (e.bossAttackKind === 'briefcase') {
        const pThrow = clamp(1 - e.aiTimer / T.MIDBOSS_BRIEFCASE_WINDUP, 0, 1);
        const angle = Math.atan2(e.attackDirY, e.attackDirX);
        const len = 340;
        ctx.translate(e.x, e.y);
        ctx.rotate(angle);
        ctx.fillStyle = 'rgba(255, 210, 30, 0.2)';
        ctx.fillRect(0, -14, len, 28);
        ctx.fillStyle = 'rgba(255, 210, 30, 0.45)';
        ctx.fillRect(0, -14, len * pThrow, 28);
        ctx.strokeStyle = COLORS.yellow;
        ctx.lineWidth = 3;
        ctx.strokeRect(0, -14, len, 28);
      } else {
        // Drunken zigzag 3-dash lunge lane
        const pZig = clamp(1 - e.aiTimer / T.MIDBOSS_ZIGZAG_WINDUP, 0, 1);
        const len = T.MIDBOSS_ZIGZAG_SPEED * T.MIDBOSS_ZIGZAG_SEC;
        const angle = Math.atan2(e.attackDirY, e.attackDirX);
        ctx.translate(e.x, e.y);
        ctx.rotate(angle);
        ctx.fillStyle = 'rgba(255, 46, 99, 0.2)';
        ctx.fillRect(0, -e.r * 0.9, len, e.r * 1.8);
        ctx.fillStyle = 'rgba(255, 46, 99, 0.45)';
        ctx.fillRect(0, -e.r * 0.9, len * pZig, e.r * 1.8);
        ctx.strokeStyle = pZig > 0.7 ? COLORS.yellow : COLORS.magenta;
        ctx.lineWidth = 3.5;
        ctx.strokeRect(0, -e.r * 0.9, len, e.r * 1.8);
      }
    } else if (e.isChampagneBoss) {
      if (e.bossAttackKind === 'cork_volley') {
        const pCork = clamp(1 - e.aiTimer / T.CHAMPAGNE_CORK_WINDUP, 0, 1);
        const angle = Math.atan2(e.attackDirY, e.attackDirX);
        ctx.translate(e.x, e.y);
        ctx.rotate(angle);
        ctx.fillStyle = 'rgba(255, 210, 30, 0.22)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 240 * pCork, -0.58, 0.58);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = COLORS.yellow;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 240, -0.58, 0.58);
        ctx.stroke();
      } else if (e.bossAttackKind === 'tower_geyser') {
        // 360-degree Champagne Tower Geyser slam + 8-way radial cork telegraph!
        const pGey = clamp(1 - e.aiTimer / T.CHAMPAGNE_GEYSER_WINDUP, 0, 1);
        const gR = T.CHAMPAGNE_GEYSER_RADIUS;
        ctx.fillStyle = 'rgba(255, 210, 30, 0.16)';
        ctx.beginPath();
        ctx.arc(e.x, e.y, gR, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 46, 99, 0.34)';
        ctx.beginPath();
        ctx.arc(e.x, e.y, gR * pGey, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = pGey > 0.7 ? COLORS.yellow : COLORS.magenta;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(e.x, e.y, gR, 0, Math.PI * 2);
        ctx.stroke();
        // 8 golden radial cork streaks
        ctx.strokeStyle = COLORS.yellow;
        ctx.lineWidth = 2.4;
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2 + state.time * 2;
          ctx.beginPath();
          ctx.moveTo(e.x + Math.cos(a) * (e.r + 6), e.y + Math.sin(a) * (e.r + 6));
          ctx.lineTo(e.x + Math.cos(a) * (gR + 36 * pGey), e.y + Math.sin(a) * (gR + 36 * pGey));
          ctx.stroke();
        }
      } else {
        const pDrift = clamp(1 - e.aiTimer / T.CHAMPAGNE_DRIFT_WINDUP, 0, 1);
        const len = T.CHAMPAGNE_DRIFT_SPEED * T.CHAMPAGNE_DRIFT_SEC * 0.82;
        const angle = Math.atan2(e.attackDirY, e.attackDirX);
        ctx.translate(e.x, e.y);
        ctx.rotate(angle);
        ctx.fillStyle = 'rgba(255, 46, 99, 0.2)';
        ctx.fillRect(0, -e.r, len, e.r * 2);
        ctx.fillStyle = 'rgba(255, 210, 30, 0.42)';
        ctx.fillRect(0, -e.r, len * pDrift, e.r * 2);
        ctx.strokeStyle = pDrift > 0.7 ? COLORS.yellow : COLORS.magenta;
        ctx.lineWidth = 3.6;
        ctx.strokeRect(0, -e.r, len, e.r * 2);
      }
    } else if (e.isBoss) {
      if (e.bossAttackKind === 'slam') {
        const pSlam = clamp(1 - e.aiTimer / T.BOSS_SLAM_WINDUP_SEC, 0, 1);
        const slamR = T.BOSS_SLAM_RADIUS;
        ctx.fillStyle = 'rgba(255, 46, 99, 0.18)';
        ctx.beginPath();
        ctx.arc(e.x, e.y, slamR, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 46, 99, 0.36)';
        ctx.beginPath();
        ctx.arc(e.x, e.y, slamR * pSlam, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = pSlam > 0.72 ? COLORS.yellow : COLORS.magenta;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(e.x, e.y, slamR, 0, Math.PI * 2);
        ctx.stroke();
      } else if (e.bossAttackKind === 'cart_lanes') {
        const pWhistle = clamp(1 - e.aiTimer / 0.45, 0, 1);
        ctx.strokeStyle = COLORS.yellow;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r + 12 + pWhistle * 54, 0, Math.PI * 2);
        ctx.stroke();
      } else if (e.bossAttackKind === 'spiral') {
        const pSpiral = clamp(1 - e.aiTimer / T.BOSS_SPIRAL_WINDUP_SEC, 0, 1);
        const rSpiral = 112;
        ctx.fillStyle = 'rgba(255, 46, 99, 0.2)';
        ctx.beginPath();
        ctx.arc(e.x, e.y, rSpiral * pSpiral, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = pSpiral > 0.65 ? COLORS.yellow : COLORS.magenta;
        ctx.lineWidth = 4;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.arc(e.x, e.y, rSpiral, state.time * 8, state.time * 8 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (e.bossAttackKind === 'barrage') {
        // Fan telegraph for double suitcase barrage
        const pBar = clamp(1 - e.aiTimer / T.BOSS_BARRAGE_WINDUP_SEC, 0, 1);
        const angle = Math.atan2(e.attackDirY, e.attackDirX);
        ctx.translate(e.x, e.y);
        ctx.rotate(angle);
        ctx.fillStyle = 'rgba(255, 210, 30, 0.22)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 210 * pBar, -0.65, 0.65);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = COLORS.yellow;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 210, -0.65, 0.65);
        ctx.stroke();
      } else {
        const chSpd = e.bossPhase === 2 ? T.BOSS_CHARGE_SPEED_P2 : T.BOSS_CHARGE_SPEED_P1;
        const len = chSpd * T.BOSS_CHARGE_SEC;
        const angle = Math.atan2(e.attackDirY, e.attackDirX);
        ctx.translate(e.x, e.y);
        ctx.rotate(angle);
        ctx.fillStyle = 'rgba(255, 46, 99, 0.22)';
        ctx.fillRect(0, -e.r, len, e.r * 2);
        ctx.fillStyle = 'rgba(255, 46, 99, 0.45)';
        ctx.fillRect(0, -e.r, len * progress, e.r * 2);
        ctx.strokeStyle = progress > 0.7 ? COLORS.yellow : COLORS.magenta;
        ctx.lineWidth = 4;
        ctx.strokeRect(0, -e.r, len, e.r * 2);
      }
    } else if (e.kind === 'tour_guide') {
      if (e.tourAttackKind === 'flag_poke') {
        // Solo / close-range Flagpole Jousting Thrust corridor
        const len = 160;
        const angle = Math.atan2(e.attackDirY, e.attackDirX);
        ctx.translate(e.x, e.y);
        ctx.rotate(angle);
        ctx.fillStyle = 'rgba(255, 46, 99, 0.2)';
        ctx.fillRect(0, -14, len, 28);
        ctx.fillStyle = 'rgba(255, 46, 99, 0.44)';
        ctx.fillRect(0, -14, len * progress, 28);
        ctx.strokeStyle = progress > 0.7 ? COLORS.yellow : COLORS.magenta;
        ctx.lineWidth = 3;
        ctx.strokeRect(0, -14, len, 28);
      } else {
        // Expanding golden whistle-rally ring!
        ctx.strokeStyle = COLORS.yellow;
        ctx.lineWidth = 3.2;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.arc(e.x, e.y, 32 + progress * 140, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    } else if (e.kind === 'door_rusher') {
      // Long crimson laser charge lane
      const len = def.dashSpeed * def.dashSec;
      const angle = Math.atan2(e.attackDirY, e.attackDirX);
      ctx.translate(e.x, e.y);
      ctx.rotate(angle);

      ctx.fillStyle = 'rgba(255, 46, 99, 0.18)';
      ctx.fillRect(0, -e.r, len, e.r * 2);

      // Filling progress bar inside lane
      ctx.fillStyle = 'rgba(255, 46, 99, 0.42)';
      ctx.fillRect(0, -e.r, len * progress, e.r * 2);

      ctx.strokeStyle = COLORS.magenta;
      ctx.lineWidth = 3;
      ctx.strokeRect(0, -e.r, len, e.r * 2);

      // Center sharp danger line
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(len, 0);
      ctx.strokeStyle = progress > 0.72 ? COLORS.yellow : COLORS.magenta;
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (e.kind === 'can_tosser') {
      // Crisp dashed magenta sniper trajectory line for ranged 9% can tosser!
      const angle = Math.atan2(e.attackDirY, e.attackDirX);
      const len = 360;
      ctx.translate(e.x, e.y - 12);
      ctx.rotate(angle);
      ctx.strokeStyle = progress > 0.72 ? COLORS.yellow : COLORS.magenta;
      ctx.lineWidth = progress > 0.72 ? 3.5 : 2.2;
      ctx.setLineDash([10, 7]);
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(len * (0.35 + progress * 0.65), 0);
      ctx.stroke();
      ctx.setLineDash([]);
      // Target crosshair diamond at tip
      const tipX = len * (0.35 + progress * 0.65);
      ctx.fillStyle = progress > 0.72 ? COLORS.yellow : COLORS.magenta;
      ctx.beginPath();
      ctx.moveTo(tipX + 7, 0);
      ctx.lineTo(tipX, -5);
      ctx.lineTo(tipX - 7, 0);
      ctx.lineTo(tipX, 5);
      ctx.closePath();
      ctx.fill();
    } else if (e.kind === 'flash_streamer') {
      // Bright cyan-yellow camera flash cone (parryable at shutter pop!)
      const angle = Math.atan2(e.attackDirY, e.attackDirX);
      const rCone = T.FLASH_CONE_RANGE;
      const halfA = T.FLASH_CONE_HALF_ANGLE;
      ctx.translate(e.x, e.y);
      ctx.rotate(angle);
      ctx.fillStyle = progress > 0.72 ? 'rgba(255, 245, 160, 0.42)' : 'rgba(0, 209, 255, 0.18)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, rCone, -halfA, halfA);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 210, 30, 0.34)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, rCone * progress, -halfA, halfA);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = progress > 0.72 ? COLORS.yellow : COLORS.cyan;
      ctx.lineWidth = progress > 0.72 ? 4 : 2.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, rCone, -halfA, halfA);
      ctx.closePath();
      ctx.stroke();
    } else if (e.kind === 'megaphone_caller') {
      // Expanding golden acoustic rally aura for Megaphone Caller (245px radius!)
      const rMax = T.MEGAPHONE_RALLY_RADIUS;
      ctx.fillStyle = 'rgba(255, 210, 30, 0.12)';
      ctx.beginPath();
      ctx.arc(e.x, e.y, rMax, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = progress > 0.7 ? COLORS.magenta : COLORS.yellow;
      ctx.lineWidth = 3.2;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(e.x, e.y, rMax, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = COLORS.yellow;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(e.x, e.y, Math.max(18, rMax * progress), 0, Math.PI * 2);
      ctx.stroke();
    } else if (e.kind === 'backpack_spinner') {
      // Expanding circular 360-degree backpack spin danger ring
      const spinR = def.spinRadius;
      ctx.fillStyle = 'rgba(255, 46, 99, 0.16)';
      ctx.beginPath();
      ctx.arc(e.x, e.y, spinR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 46, 99, 0.32)';
      ctx.beginPath();
      ctx.arc(e.x, e.y, spinR * progress, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = progress > 0.75 ? COLORS.yellow : COLORS.magenta;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(e.x, e.y, spinR, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // Short red lunge indicator for phone_walker / luggage_blocker
      const len = def.dashSpeed * def.dashSec;
      const angle = Math.atan2(e.attackDirY, e.attackDirX);
      ctx.translate(e.x, e.y);
      ctx.rotate(angle);

      ctx.fillStyle = 'rgba(255, 46, 99, 0.24)';
      ctx.fillRect(0, -e.r * 0.85, len * progress, e.r * 1.7);

      ctx.strokeStyle = COLORS.magenta;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(0, -e.r * 0.85, len, e.r * 1.7);
    }
    ctx.restore();
  }
}

function drawGrabThrowAim(ctx, state) {
  const p = state.player;
  if (p.action !== 'grab_hold') return;
  const held =
    p.grabbedEnemyId !== null
      ? state.enemies.find((e) => e.id === p.grabbedEnemyId && e.alive)
      : p.grabbedCrateId !== null
      ? state.crates.find((c) => c.id === p.grabbedCrateId && c.alive)
      : null;
  if (!held) return;

  const angle = Math.atan2(p.aimY, p.aimX);
  const ratio = clamp(p.grabHoldTimer / T.GRAB_HOLD_MAX_SEC, 0, 1);
  const arrowLen = 235;

  ctx.save();
  ctx.translate(held.x, held.y);
  ctx.rotate(angle);

  // Hard-edge throw lane band
  ctx.fillStyle = 'rgba(255, 210, 30, 0.16)';
  ctx.fillRect(0, -14, arrowLen, 28);

  // Dashed trajectory guide
  ctx.strokeStyle = COLORS.black;
  ctx.lineWidth = 7;
  ctx.setLineDash([16, 10]);
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(arrowLen - 16, 0);
  ctx.stroke();

  ctx.strokeStyle = ratio < 0.25 ? COLORS.magenta : COLORS.yellow;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(arrowLen - 16, 0);
  ctx.stroke();
  ctx.setLineDash([]);

  // Sharp arrowhead
  ctx.fillStyle = ratio < 0.25 ? COLORS.magenta : COLORS.yellow;
  ctx.strokeStyle = COLORS.black;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(arrowLen + 6, 0);
  ctx.lineTo(arrowLen - 20, -15);
  ctx.lineTo(arrowLen - 14, 0);
  ctx.lineTo(arrowLen - 20, 15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}


function drawBeerCrate(ctx, c, time, isGrabPreview) {
  // Ground contact shadow stays anchored at (x, y)
  ctx.fillStyle = 'rgba(7, 9, 14, 0.48)';
  ctx.beginPath();
  ctx.ellipse(c.x, c.y + 6, c.r * 1.05, c.r * 0.46, 0, 0, Math.PI * 2);
  ctx.fill();

  const drawY = c.y - c.z;
  const blink = (c.triggered || c.flying) && Math.floor(time * 45) % 2 === 0;
  const scale = c.triggered || c.flying ? 1.12 : 1.0;

  // Lock bracket when player has 随手拎筐 and is in RMB grab range
  if (isGrabPreview && !c.grabbed && !c.flying) {
    const pad = c.r + 12 + Math.sin(time * 18) * 2;
    ctx.save();
    ctx.translate(c.x, drawY - 12);
    ctx.strokeStyle = COLORS.black;
    ctx.lineWidth = 5;
    drawLockCorners(ctx, pad, 9);
    ctx.strokeStyle = COLORS.yellow;
    ctx.lineWidth = 2.6;
    drawLockCorners(ctx, pad, 9);
    ctx.fillStyle = COLORS.yellow;
    ctx.font = '900 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeText('▶ 右键拎筐 ◀', 0, -pad - 6);
    ctx.fillText('▶ 右键拎筐 ◀', 0, -pad - 6);
    ctx.restore();
  }

  // True 3/4 Extruded Izakaya Yellow Plastic Beer Crate + Protruding Glass Bottle Necks!
  ctx.save();
  ctx.translate(c.x, drawY);
  ctx.scale(scale, scale);
  if (c.flying) {
    ctx.translate(0, -12);
    ctx.rotate(time * 16);
    ctx.translate(0, 12);
  }

  const w = 36;
  const frontH = 22;
  const topH = 11;

  // 3/4 Front slatted plastic crate face
  ctx.fillStyle = blink ? COLORS.magenta : '#D49217';
  ctx.strokeStyle = COLORS.black;
  ctx.lineWidth = 2.6;
  ctx.fillRect(-w * 0.5, -frontH, w, frontH);
  ctx.strokeRect(-w * 0.5, -frontH, w, frontH);
  // Slatted crate vent cutouts + carry handle hole
  ctx.fillStyle = blink ? '#70122A' : '#80520B';
  ctx.fillRect(-13, -frontH + 5, 8, 12);
  ctx.fillRect(-4, -frontH + 5, 8, 4);
  ctx.fillRect(5, -frontH + 5, 8, 12);

  // 3/4 Top rim face
  ctx.fillStyle = blink ? '#FF6B93' : '#F2BD2E';
  ctx.fillRect(-w * 0.5, -frontH - topH, w, topH);
  ctx.strokeRect(-w * 0.5, -frontH - topH, w, topH);

  // 6 Protruding Amber/Green Glass Beer Bottle Necks + Crisp Caps!
  const cols = [-11, 0, 11];
  const rows = [-frontH - topH - 2, -frontH - 4];
  for (let r = 0; r < rows.length; r++) {
    for (let col = 0; col < cols.length; col++) {
      const bx = cols[col];
      const by = rows[r];
      // Amber glass neck
      ctx.fillStyle = blink ? COLORS.white : (col + r) % 2 === 0 ? '#6E3B16' : '#266B44';
      ctx.fillRect(bx - 3.5, by - 6, 7, 9);
      ctx.strokeStyle = COLORS.black;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(bx - 3.5, by - 6, 7, 9);
      // Shiny white/gold cap
      ctx.fillStyle = blink ? COLORS.yellow : '#FFF4D6';
      ctx.fillRect(bx - 3, by - 8, 6, 3);
    }
  }

  // Warm right-side rim highlight facing glowing train doors
  ctx.fillStyle = 'rgba(255, 245, 214, 0.45)';
  ctx.fillRect(w * 0.5 - 3, -frontH - topH + 1, 2, frontH + topH - 2);

  if (c.triggered) {
    ctx.fillStyle = COLORS.yellow;
    ctx.strokeStyle = COLORS.black;
    ctx.lineWidth = 3;
    ctx.font = '900 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeText('!', 0, -frontH - topH - 12);
    ctx.fillText('!', 0, -frontH - topH - 12);
  }

  ctx.restore();
}

function drawVendingMachine(ctx, vm, time) {
  const jitter = vm.shakeTimer > 0 ? Math.sin(time * 90) * 3 : 0;
  const flash = vm.hitFlashTimer > 0;

  // Crisp manga cast ink shadow on concrete floor
  ctx.fillStyle = 'rgba(9, 10, 13, 0.32)';
  ctx.beginPath();
  ctx.ellipse(vm.x + 5, vm.y + 7, vm.r * 1.18, vm.r * 0.44, 0, 0, Math.PI * 2);
  ctx.fill();

  // True 3/4 Tall Upright Glowing Japanese Drink Vending Machine (自動販売機)
  ctx.save();
  ctx.translate(vm.x + jitter, vm.y);

  const w = 48;
  const bodyH = 66;
  const roofH = 10;

  // Extruded dark slate top roof cap (Warm Crimson-Orange cap for Hot-Drink First-Aid Kiosk!)
  ctx.fillStyle = vm.isHotDrink ? '#E63946' : '#3B455C';
  ctx.strokeStyle = COLORS.black;
  ctx.lineWidth = 2.8;
  ctx.fillRect(-w * 0.5, -bodyH - roofH, w, roofH);
  ctx.strokeRect(-w * 0.5, -bodyH - roofH, w, roofH);

  // Main upright cabinet body
  ctx.fillStyle = flash ? COLORS.yellow : vm.isHotDrink ? '#FFF5E6' : '#E9EEF5';
  ctx.fillRect(-w * 0.5, -bodyH, w, bodyH);
  ctx.strokeRect(-w * 0.5, -bodyH, w, bodyH);

  if (vm.isHotDrink) {
    // Crisp Red-Cross + Steaming Coffee Thermos First-Aid Kiosk!
    ctx.fillStyle = '#FF6B35';
    ctx.fillRect(-w * 0.5 + 4, -bodyH + 4, w - 8, 22);
    ctx.strokeRect(-w * 0.5 + 4, -bodyH + 4, w - 8, 22);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-4, -bodyH + 8, 8, 14);
    ctx.fillRect(-7, -bodyH + 11, 14, 8);
    ctx.fillStyle = '#090A0D';
    ctx.font = '900 9.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('热饮救急', 0, -bodyH + 38);
    ctx.fillStyle = '#FF2E63';
    ctx.font = '900 8.5px sans-serif';
    ctx.fillText('☕回血/盾', 0, -bodyH + 49);
    ctx.fillStyle = '#141B2D';
    ctx.fillRect(-w * 0.5 + 6, -15, w - 12, 11);
    ctx.strokeRect(-w * 0.5 + 6, -15, w - 12, 11);
  } else {
    // Left subtle cool shadow bevel + right warm rim highlight
    if (!flash) {
      ctx.fillStyle = '#C4CEDE';
      ctx.fillRect(-w * 0.5 + 2, -bodyH + 2, 5, bodyH - 4);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(w * 0.5 - 4, -bodyH + 2, 2.5, bodyH - 4);
    }

    // Brightly Backlit Cream-White Drink Showcase Window (glows at midnight!)
    ctx.fillStyle = flash ? COLORS.white : '#FFF9E6';
    ctx.fillRect(-w * 0.5 + 5, -bodyH + 5, w - 10, 32);
    ctx.strokeRect(-w * 0.5 + 5, -bodyH + 5, w - 10, 32);

    // 2 rows of tiny crisp Japanese drink cans + blue 'つめたい' / red 'あったか〜い' strips!
    const row1 = ['#00A8E8', '#E63946', '#2A9D8F', '#F4A261'];
    const row2 = ['#264653', '#FFD21E', '#00D1FF', '#E76F51'];
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = row1[i];
      ctx.fillRect(-16 + i * 9, -bodyH + 8, 6, 9);
      ctx.fillStyle = row2[i];
      ctx.fillRect(-16 + i * 9, -bodyH + 23, 6, 9);
    }
    ctx.fillStyle = COLORS.cyan;
    ctx.fillRect(-17, -bodyH + 18.5, 34, 2.5);
    ctx.fillStyle = COLORS.magenta;
    ctx.fillRect(-17, -bodyH + 33.5, 16, 2.5);
    ctx.fillStyle = COLORS.cyan;
    ctx.fillRect(1, -bodyH + 33.5, 16, 2.5);

    // Coin slot + digital price LED + dark recessed pickup flap
    ctx.fillStyle = '#192030';
    ctx.fillRect(8, -bodyH + 40, 10, 8);
    ctx.fillStyle = '#FF9F1C';
    ctx.fillRect(10, -bodyH + 42, 6, 2.5);

    ctx.fillStyle = '#141B2D';
    ctx.fillRect(-w * 0.5 + 6, -18, w - 12, 13);
    ctx.strokeRect(-w * 0.5 + 6, -18, w - 12, 13);
  }

  // Sharp dent crack when already hit once
  if (vm.hp < vm.maxHp) {
    ctx.strokeStyle = COLORS.magenta;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-14, -bodyH + 10);
    ctx.lineTo(2, -bodyH + 26);
    ctx.lineTo(-4, -bodyH + 38);
    ctx.lineTo(14, -bodyH + 48);
    ctx.stroke();
  }

  ctx.restore();
}

function drawPickups(ctx, pickups, time) {
  if (!pickups || pickups.length === 0) return;
  for (let i = 0; i < pickups.length; i++) {
    const pk = pickups[i];
    const bob = Math.sin(pk.bobPhase || time * 6) * 4;
    const blink = pk.life < 3.0 && Math.floor(time * 12) % 2 === 0;
    if (blink) continue;
    ctx.save();
    ctx.translate(pk.x, pk.y);
    // Warm pulsing aura ring on floor
    ctx.strokeStyle = '#FF9F1C';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 4, 18 + Math.sin(time * 8) * 2.5, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Steaming Japanese hot canned coffee!
    ctx.translate(0, -10 + bob);
    ctx.fillStyle = '#FF6B35';
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2.4;
    ctx.fillRect(-8, -11, 16, 22);
    ctx.strokeRect(-8, -11, 16, 22);
    ctx.fillStyle = '#FFF5E6';
    ctx.fillRect(-6, -4, 12, 9);
    ctx.fillStyle = '#E63946';
    ctx.fillRect(-2, -3, 4, 7);
    ctx.fillRect(-3.5, -1.5, 7, 4);
    // Steam wisps
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-3, -14);
    ctx.quadraticCurveTo(-6, -19, -2, -23);
    ctx.moveTo(3, -14);
    ctx.quadraticCurveTo(6, -19, 2, -23);
    ctx.stroke();
    ctx.fillStyle = COLORS.yellow;
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2.5;
    ctx.font = '900 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeText('☕热饮', 0, -26);
    ctx.fillText('☕热饮', 0, -26);
    ctx.restore();
  }
}

function drawHighPriorityGlints(ctx, state) {
  // Always draw high-contrast red/yellow attack glints ON TOP of explosion sparks so Boss/Enemy windups stay 100% readable!
  if (!state.enemies) return;
  const t = state.time || 0;
  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (!e.alive || e.grabbed || e.dying) continue;
    if (e.aiState !== 'windup' && !(e.isBoss && e.aiState === 'attack' && e.bossAttackKind)) continue;
    const gx = e.x;
    const gy = e.y - (e.z || 0) - (e.isBoss ? 56 : 36);
    const pulse = 0.85 + Math.sin(t * 28) * 0.22;
    const isRed = e.isBoss || e.kind === 'door_rusher' || e.kind === 'shoulder_checker' || e.kind === 'yukata_curler';
    const col = isRed ? COLORS.magenta : COLORS.yellow;
    const r = (e.isBoss ? 15 : 10.5) * pulse;
    ctx.save();
    ctx.translate(gx, gy);
    ctx.fillStyle = '#090A0D';
    ctx.beginPath();
    ctx.moveTo(0, -r - 3);
    ctx.lineTo(r * 0.34 + 2, -r * 0.34 - 2);
    ctx.lineTo(r + 3, 0);
    ctx.lineTo(r * 0.34 + 2, r * 0.34 + 2);
    ctx.lineTo(0, r + 3);
    ctx.lineTo(-r * 0.34 - 2, r * 0.34 + 2);
    ctx.lineTo(-r - 3, 0);
    ctx.lineTo(-r * 0.34 - 2, -r * 0.34 - 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.3, -r * 0.3);
    ctx.lineTo(r, 0);
    ctx.lineTo(r * 0.3, r * 0.3);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.3, r * 0.3);
    ctx.lineTo(-r, 0);
    ctx.lineTo(-r * 0.3, -r * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawGlassGate(ctx, g) {
  // Ground cast shadow
  ctx.fillStyle = 'rgba(7, 9, 14, 0.42)';
  ctx.fillRect(g.x - g.hw + 5, g.y - g.hh + 8, g.hw * 2, g.hh * 2);

  // True 3/4 Upright JR Ticket-Gate Glass Barrier + Glowing Green Suica IC Card Readers!
  ctx.save();
  ctx.translate(g.x, g.y);

  const glassLift = 16;
  // Translucent cyan safety glass standing upright
  ctx.fillStyle = 'rgba(76, 209, 255, 0.36)';
  ctx.strokeStyle = COLORS.black;
  ctx.lineWidth = 2.6;
  ctx.fillRect(-g.hw, -g.hh - glassLift, g.hw * 2, g.hh * 2);
  ctx.strokeRect(-g.hw, -g.hh - glassLift, g.hw * 2, g.hh * 2);

  // Crisp top glass rim + diagonal specular sheen lines
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.fillRect(-g.hw + 2, -g.hh - glassLift + 2, g.hw * 2 - 4, 3);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-g.hw + 3, -g.hh - glassLift + 22);
  ctx.lineTo(g.hw - 3, -g.hh - glassLift + 8);
  ctx.moveTo(-g.hw + 3, 8 - glassLift);
  ctx.lineTo(g.hw - 3, -6 - glassLift);
  ctx.stroke();

  // Top & bottom brushed-silver JR stanchion pillars with glowing emerald Suica IC reader pads!
  const posts = [-g.hh, g.hh];
  for (let i = 0; i < posts.length; i++) {
    const py = posts[i];
    // Upright metallic stanchion body
    ctx.fillStyle = '#8F9BB0';
    ctx.strokeStyle = COLORS.black;
    ctx.lineWidth = 2.4;
    ctx.fillRect(-g.hw - 3, py - glassLift - 6, g.hw * 2 + 6, glassLift + 12);
    ctx.strokeRect(-g.hw - 3, py - glassLift - 6, g.hw * 2 + 6, glassLift + 12);
    // Glowing cyan/green Suica IC reader pad on top
    ctx.fillStyle = '#22D98A';
    ctx.fillRect(-g.hw + 1, py - glassLift - 4, g.hw * 2 - 2, 6);
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(-g.hw - 2, py - 4, g.hw * 2 + 4, 4);
  }

  ctx.restore();
}

function drawExtinguisher(ctx, ext, time) {
  // Ground cast shadow
  ctx.fillStyle = 'rgba(7, 9, 14, 0.42)';
  ctx.beginPath();
  ctx.ellipse(ext.x + 3, ext.y + 7, ext.rocketing ? 18 : 13, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(ext.x, ext.y);

  if (ext.rocketing) {
    const ang = Math.atan2(ext.vy, ext.vx);
    ctx.rotate(ang);

    // Roaring white-cyan dry-powder jet plume shooting backward out of the nozzle!
    const flicker = Math.sin(time * 55) * 6;
    ctx.fillStyle = 'rgba(250, 248, 242, 0.92)';
    ctx.strokeStyle = COLORS.black;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(-54 - flicker, -14);
    ctx.lineTo(-42 - flicker * 0.5, 0);
    ctx.lineTo(-54 - flicker, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = COLORS.cyan;
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(-34 - flicker * 0.4, -7);
    ctx.lineTo(-34 - flicker * 0.4, 7);
    ctx.closePath();
    ctx.fill();

    // Horizontal red rocket canister body!
    ctx.fillStyle = '#E63946';
    ctx.strokeStyle = COLORS.black;
    ctx.lineWidth = 2.8;
    ctx.fillRect(-13, -9, 28, 18);
    ctx.strokeRect(-13, -9, 28, 18);
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(-4, -9, 9, 18);
    ctx.strokeRect(-4, -9, 9, 18);
    // Brass valve & nose cap
    ctx.fillStyle = '#181C24';
    ctx.fillRect(-19, -5, 6, 10);
    ctx.strokeRect(-19, -5, 6, 10);
    // Pure-white anime speed highlight
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-10, -6.5, 22, 3);
  } else {
    // Upright iconic Japanese railway red fire extinguisher canister (`消火器`)!
    const wobble = ext.hitFlashTimer > 0 ? Math.sin(time * 60) * 0.14 : 0;
    ctx.rotate(wobble);

    // Tall red steel cylinder
    ctx.fillStyle = ext.hitFlashTimer > 0 ? COLORS.yellow : '#E63946';
    ctx.strokeStyle = COLORS.black;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-9.5, 2);
    ctx.lineTo(-9.5, -24);
    ctx.quadraticCurveTo(-9.5, -31, 0, -31);
    ctx.quadraticCurveTo(9.5, -31, 9.5, -24);
    ctx.lineTo(9.5, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crisp white specular highlight on right flank
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.fillRect(4, -24, 3, 22);

    // Yellow-white railway inspection label band (`消火`)
    ctx.fillStyle = '#FAF8F2';
    ctx.fillRect(-9.5, -18, 19, 11);
    ctx.strokeRect(-9.5, -18, 19, 11);
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(-8.5, -17, 17, 3.5);
    ctx.fillStyle = '#090A0D';
    ctx.font = '900 7.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('消火', 0, -8.5);

    // Top black trigger valve + squeeze lever + curved black hose
    ctx.fillStyle = '#181C24';
    ctx.fillRect(-4, -36, 8, 6);
    ctx.strokeRect(-4, -36, 8, 6);
    ctx.beginPath();
    ctx.moveTo(2, -35);
    ctx.lineTo(13, -39);
    ctx.lineTo(12, -34);
    ctx.lineTo(3, -32);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Side rubber hose & nozzle horn
    ctx.strokeStyle = COLORS.black;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-4, -34);
    ctx.quadraticCurveTo(-15, -31, -13, -12);
    ctx.stroke();
    ctx.fillStyle = '#181C24';
    ctx.fillRect(-16, -13, 6, 7);
    ctx.strokeRect(-16, -13, 6, 7);
  }

  ctx.restore();
}

function drawUltSweepWave(ctx, sweep) {
  // ANIME PHANTOM EXPRESS SHOCKWAVE WALL (鬼神终电冲击波: 弯月飞白气刃 + 幻影电车车头 + 纵贯绝闪雷电!)
  const y0 = T.TOP_HUD_H;
  const h = T.WORLD_H - T.WALL_PAD - y0;
  const midY = y0 + h * 0.5;
  const leadX = sweep.x;
  const wakeW = 148;
  const t = sweep.timer * 32;

  ctx.save();
  ctx.beginPath();
  ctx.rect(T.WALL_PAD, y0, T.DOOR_ZONE_X - T.WALL_PAD + 20, h);
  ctx.clip();

  // 1. Dark inked turbulent wake behind the concave shockwave bow
  ctx.fillStyle = 'rgba(9, 10, 13, 0.24)';
  ctx.beginPath();
  ctx.moveTo(leadX - wakeW, y0);
  ctx.lineTo(leadX - 18, y0);
  ctx.quadraticCurveTo(leadX + 46, midY, leadX - 18, y0 + h);
  ctx.lineTo(leadX - wakeW, y0 + h);
  ctx.closePath();
  ctx.fill();

  // 2. Translucent Jet-Black Phantom JR Express Train Silhouette roaring inside the wake!
  ctx.save();
  ctx.globalAlpha = 0.72;
  ctx.translate(leadX - 54, midY);
  ctx.fillStyle = '#090A0D';
  ctx.strokeStyle = COLORS.cyan;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-90, -118);
  ctx.lineTo(30, -104);
  ctx.lineTo(66, -42);
  ctx.lineTo(66, 42);
  ctx.lineTo(30, 104);
  ctx.lineTo(-90, 118);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Blazing twin phantom train headlights & windshield visor
  ctx.fillStyle = COLORS.yellow;
  ctx.fillRect(26, -74, 24, 18);
  ctx.fillRect(26, 56, 24, 18);
  ctx.fillStyle = COLORS.cyan;
  ctx.fillRect(-18, -56, 36, 112);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 18px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('23:59', -48, 6);
  ctx.restore();

  // 3. Concave Razor-Sharp Bleach Crescent Bow (pure pitch-black outer + blazing cyan/yellow + white cutting edge!)
  ctx.beginPath();
  ctx.moveTo(leadX - 24, y0);
  ctx.quadraticCurveTo(leadX + 48, midY, leadX - 24, y0 + h);
  ctx.lineTo(leadX - 56, y0 + h);
  ctx.quadraticCurveTo(leadX + 4, midY, leadX - 56, y0);
  ctx.closePath();
  ctx.fillStyle = '#090A0D';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(leadX - 18, y0);
  ctx.quadraticCurveTo(leadX + 44, midY, leadX - 18, y0 + h);
  ctx.lineTo(leadX - 36, y0 + h);
  ctx.quadraticCurveTo(leadX + 20, midY, leadX - 36, y0);
  ctx.closePath();
  ctx.fillStyle = COLORS.cyan;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(leadX - 12, y0);
  ctx.quadraticCurveTo(leadX + 46, midY, leadX - 12, y0 + h);
  ctx.lineTo(leadX - 22, y0 + h);
  ctx.quadraticCurveTo(leadX + 34, midY, leadX - 22, y0);
  ctx.closePath();
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  // 4. Vertical Jagged Black-Flash Spatial Lightning crackling down the entire shockwave bow!
  ctx.lineJoin = 'miter';
  ctx.beginPath();
  const segs = 12;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const py = y0 + u * h;
    const bowCurve = Math.sin(u * Math.PI) * 44;
    const jit = Math.sin(t + i * 3.7) * 18;
    const px = leadX - 14 + bowCurve + jit;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 9;
  ctx.stroke();
  ctx.strokeStyle = COLORS.magenta;
  ctx.lineWidth = 3.6;
  ctx.stroke();
  ctx.strokeStyle = COLORS.yellow;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // 5. Roaring horizontal drybrush ink streaks & torn commuter tickets whipping behind wave!
  for (let y = y0 + 22; y < y0 + h - 14; y += 34) {
    const u = (y - y0) / h;
    const bx = leadX - 18 + Math.sin(u * Math.PI) * 32;
    const len = 68 + ((y * 17) % 64);
    ctx.strokeStyle = y % 68 === 0 ? COLORS.yellow : '#FFFFFF';
    ctx.lineWidth = y % 68 === 0 ? 3.5 : 2.2;
    ctx.beginPath();
    ctx.moveTo(bx, y);
    ctx.lineTo(bx - len, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawUltCutin(ctx, timer) {
  // PERSONA 5 / STUDIO TRIGGER SAKUGA OVERDRIVE CUT-IN (multi-stage shatter + scrolling JR ticker + 破框 portrait!)
  const progress = 1 - clamp(timer / T.ULT_CUTIN_SEC, 0, 1);
  const cx = T.WORLD_W * 0.5;
  const cy = T.WORLD_H * 0.5;
  const enterT = clamp(progress / 0.16, 0, 1);
  const exitT = progress > 0.84 ? (progress - 0.84) / 0.16 : 0;
  const easeOut = 1 - Math.pow(1 - enterT, 3);
  const slideX = (1 - easeOut) * 420 - exitT * exitT * 520;

  ctx.save();
  // Stage 1: Crisp cinema letterbox backdrop with stark B&W radial burst!
  ctx.fillStyle = progress < 0.08 ? '#FAF8F2' : 'rgba(9, 10, 13, 0.90)';
  ctx.fillRect(0, 0, T.WORLD_W, T.WORLD_H);

  // Rotating high-contrast manga concentration lines
  const lineCount = 46;
  ctx.fillStyle = progress < 0.08 ? '#090A0D' : 'rgba(255, 255, 255, 0.16)';
  for (let i = 0; i < lineCount; i++) {
    const a = (i / lineCount) * Math.PI * 2 + progress * 0.45;
    const sp = 0.022 + (i % 3) * 0.01;
    const innerR = 150 + (i % 4) * 28;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * innerR, cy + Math.sin(a) * innerR);
    ctx.lineTo(cx + Math.cos(a - sp) * 760, cy + Math.sin(a - sp) * 760);
    ctx.lineTo(cx + Math.cos(a + sp) * 760, cy + Math.sin(a + sp) * 760);
    ctx.closePath();
    ctx.fill();
  }

  // Opposite-scrolling JR Emergency Caution Ticker Bands above & below!
  const scrollPx = (progress * 520) % 260;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.068);
  for (let band = -1; band <= 1; band += 2) {
    const by = band < 0 ? -136 : 112;
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(-640, by, 1280, 26);
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(-640, by + (band < 0 ? 0 : 22), 1280, 4);
    ctx.font = '900 13px monospace';
    ctx.fillStyle = band < 0 ? COLORS.yellow : COLORS.cyan;
    ctx.textAlign = 'left';
    const dir = band < 0 ? -scrollPx : scrollPx - 260;
    for (let tx = -640 + dir; tx < 680; tx += 260) {
      ctx.fillText('★ 23:59 終電厳守 // OVERDRIVE // ', tx, by + 18);
    }
  }

  // Main Jagged Trigger / Persona 5 Split Ribbon
  ctx.translate(slideX, 0);
  ctx.fillStyle = '#090A0D';
  ctx.fillRect(-640, -104, 1280, 208);
  ctx.fillStyle = COLORS.magenta;
  ctx.beginPath();
  ctx.moveTo(-640, -94);
  ctx.lineTo(640, -94);
  ctx.lineTo(640, 94);
  ctx.lineTo(-640, 94);
  ctx.closePath();
  ctx.fill();
  // Promare jagged cyan speed wedge slicing behind text
  ctx.fillStyle = '#090A0D';
  ctx.beginPath();
  ctx.moveTo(-170, -94);
  ctx.lineTo(640, -94);
  ctx.lineTo(640, 94);
  ctx.lineTo(-220, 94);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.cyan;
  ctx.beginPath();
  ctx.moveTo(-155, -94);
  ctx.lineTo(-132, -94);
  ctx.lineTo(-182, 94);
  ctx.lineTo(-205, 94);
  ctx.closePath();
  ctx.fill();

  // Giant Oversized 破框 (Border-Breaking!) Hero Portrait Frame on Left with Zoom Drift!
  const zoom = 1.0 + progress * 0.1;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-476, -124);
  ctx.lineTo(-154, -124);
  ctx.lineTo(-208, 124);
  ctx.lineTo(-530, 124);
  ctx.closePath();
  ctx.fillStyle = '#090A0D';
  ctx.fill();
  ctx.save();
  ctx.clip();

  const ultImg = CUTIN_IMAGES.ult;
  if (ultImg && ultImg.complete && ultImg.naturalWidth > 0) {
    ctx.save();
    ctx.translate(-342, 0);
    ctx.scale(zoom, zoom);
    drawCoverImage(ctx, ultImg, -196, -132, 392, 264);
    ctx.restore();
  } else {
    // High-energy graphic fallback: blazing departure bell + sharp Trigger white cap & cyan eyes!
    ctx.fillStyle = '#141720';
    ctx.fillRect(-540, -130, 400, 260);
    ctx.save();
    ctx.translate(-338, 6);
    ctx.scale(zoom * 1.25, zoom * 1.25);
    // Glowing red departure bell ring
    ctx.strokeStyle = COLORS.magenta;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(46, 26, 44 + Math.sin(progress * 28) * 4, 0, Math.PI * 2);
    ctx.stroke();
    // Crisp white peaked cap + deep brim shadow + blazing twin cyan eyes
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(-88, -62);
    ctx.lineTo(54, -80);
    ctx.lineTo(78, -28);
    ctx.lineTo(-76, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(-74, -24, 146, 8);
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(-80, -16, 160, 38);
    ctx.fillStyle = COLORS.cyan;
    ctx.beginPath();
    ctx.moveTo(-42, -2);
    ctx.lineTo(-4, -8);
    ctx.lineTo(-10, 10);
    ctx.lineTo(-38, 8);
    ctx.closePath();
    ctx.moveTo(14, -9);
    ctx.lineTo(54, -14);
    ctx.lineTo(44, 8);
    ctx.lineTo(16, 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-24, -2, 8, 6);
    ctx.fillRect(30, -5, 8, 6);
    // Foreshortened giant white glove slamming forward!
    drawAnimeGlove(ctx, 56, 38, 0.15, '#FFFFFF', '#090A0D', 4, 2.2);
    ctx.restore();
  }
  ctx.restore(); // end portrait clip

  // Bold Trigger Yellow + White frame slash around portrait!
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.strokeStyle = COLORS.yellow;
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.restore();

  // Giant faded kanji watermark behind title
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.font = '900 176px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('発車', 460, 68);

  // Staggered Slamming Typography (overshoot scale 1.55 -> 1.0 + chromatic cyan/magenta registration!)
  const titleT = clamp((progress - 0.1) / 0.18, 0, 1);
  const titleScale = 1 + Math.pow(1 - titleT, 2) * 0.55;
  ctx.save();
  ctx.translate(-128, 12);
  ctx.scale(titleScale, titleScale);
  ctx.textAlign = 'left';

  ctx.fillStyle = COLORS.yellow;
  ctx.font = '900 15px monospace';
  ctx.fillText('★ OVERDRIVE SPECIAL // 23:59 LAST TRAIN', 2, -46);

  ctx.font = '900 54px sans-serif';
  ctx.fillStyle = COLORS.cyan;
  ctx.fillText('准点 · 超载发车!!', -5, 6);
  ctx.fillStyle = COLORS.magenta;
  ctx.fillText('准点 · 超载发车!!', 5, 12);
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 10;
  ctx.strokeText('准点 · 超载发车!!', 0, 9);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('准点 · 超载发车!!', 0, 9);

  // Bottom sub-pill
  ctx.fillStyle = COLORS.magenta;
  ctx.fillRect(0, 26, 376, 28);
  ctx.fillStyle = COLORS.yellow;
  ctx.font = '900 14.5px sans-serif';
  ctx.fillText('鬼神终电横扫 — 全站台强制塞门清场!!', 12, 45);
  ctx.restore();

  // Slamming Crimson Hanko Stamp "発車" at progress >= 0.34!
  if (progress > 0.34) {
    const stT = clamp((progress - 0.34) / 0.12, 0, 1);
    const stScale = 1 + Math.pow(1 - stT, 2) * 1.1;
    ctx.save();
    ctx.translate(396, -34);
    ctx.scale(stScale, stScale);
    drawHankoStamp(ctx, 0, 0, 34, '発車', -0.22, COLORS.yellow);
    ctx.restore();
  }

  ctx.restore();
  ctx.restore();
}


// Layer 5 helper: crisp black-outlined tapered Trigger/Promare ribbon
function drawSoftRibbon(ctx, points, fillColor, tipColor, baseWidth = 6) {
  if (!points || points.length < 2) return;
  ctx.save();
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';

  // Crisp black outer outline
  ctx.strokeStyle = COLORS.black;
  ctx.lineWidth = baseWidth + 4;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.stroke();

  // Inner bright ribbon fill
  ctx.strokeStyle = fillColor;
  ctx.lineWidth = baseWidth;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.stroke();

  // Sharp accent stripe at ribbon tail tip
  if (tipColor && points.length >= 3) {
    const pA = points[points.length - 2];
    const pB = points[points.length - 1];
    ctx.strokeStyle = tipColor;
    ctx.lineWidth = Math.max(2, baseWidth * 0.6);
    ctx.beginPath();
    ctx.moveTo(pA.x, pA.y);
    ctx.lineTo(pB.x, pB.y);
    ctx.stroke();
  }
  ctx.restore();
}

// Layer 3 helper: chamfered Promare octagon torso with diagonal cel-highlight slab
function drawChamferedTorso(ctx, w, h, cut, baseColor, highlightColor) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  ctx.fillStyle = baseColor;
  ctx.strokeStyle = COLORS.black;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-hw + cut, -hh);
  ctx.lineTo(hw - cut, -hh);
  ctx.lineTo(hw, -hh + cut);
  ctx.lineTo(hw, hh - cut);
  ctx.lineTo(hw - cut, hh);
  ctx.lineTo(-hw + cut, hh);
  ctx.lineTo(-hw, hh - cut);
  ctx.lineTo(-hw, -hh + cut);
  ctx.closePath();
  ctx.fill();

  if (highlightColor) {
    ctx.fillStyle = highlightColor;
    ctx.beginPath();
    ctx.moveTo(-hw + cut, -hh);
    ctx.lineTo(hw - cut, -hh);
    ctx.lineTo(hw, -hh + cut);
    ctx.lineTo(hw * 0.25, hh);
    ctx.lineTo(-hw + cut, hh);
    ctx.lineTo(-hw, hh - cut);
    ctx.lineTo(-hw, -hh + cut);
    ctx.closePath();
    ctx.fill();
  }

  ctx.beginPath();
  ctx.moveTo(-hw + cut, -hh);
  ctx.lineTo(hw - cut, -hh);
  ctx.lineTo(hw, -hh + cut);
  ctx.lineTo(hw, hh - cut);
  ctx.lineTo(hw - cut, hh);
  ctx.lineTo(-hw + cut, hh);
  ctx.lineTo(-hw, hh - cut);
  ctx.lineTo(-hw, -hh + cut);
  ctx.closePath();
  ctx.stroke();
}

// Sharp V-tapered Bleach / JJK Shonen Manga Jacket: HEAVY outer G-pen ink contour (3.6px) + razor white fold cuts!
function drawTaperedJacket(ctx, shoulderW, waistW, height, baseColor, highlightColor, rimColor = '#FFFFFF') {
  const sw = shoulderW * 0.5;
  const ww = waistW * 0.5;
  const hh = height * 0.5;

  // FILM-NEGATIVE SUIT INVERSION ON SHINJUKU NIGHT BRANCH (real inverted white/silver suit instead of ghostly rim arch!)
  const invertDark = renderNightNegative && isDarkHexColor(baseColor);
  const actualBase = invertDark ? '#F2EFE6' : baseColor;
  const actualHighlight = invertDark ? '#FFFFFF' : highlightColor;
  const actualRim = invertDark ? '#090A0D' : rimColor;
  const contourCol = renderNightNegative ? (invertDark ? '#090A0D' : '#FAF8F2') : '#090A0D';

  ctx.fillStyle = actualBase;
  ctx.beginPath();
  ctx.moveTo(-sw, -hh + 3);
  ctx.lineTo(-sw + 4, -hh);
  ctx.lineTo(sw - 4, -hh);
  ctx.lineTo(sw, -hh + 3);
  ctx.lineTo(ww + 2, hh);
  ctx.lineTo(-ww - 2, hh);
  ctx.closePath();
  ctx.fill();

  if (actualHighlight) {
    ctx.fillStyle = actualHighlight;
    ctx.beginPath();
    ctx.moveTo(1, -hh);
    ctx.lineTo(sw - 4, -hh);
    ctx.lineTo(sw, -hh + 3);
    ctx.lineTo(ww + 2, hh);
    ctx.lineTo(-3, hh);
    ctx.closePath();
    ctx.fill();
  }

  // Sharp manga shadow-edge ink wedge on left side (adds depth & hand-inked beta contrast!)
  ctx.fillStyle = invertDark ? 'rgba(9, 10, 13, 0.22)' : 'rgba(9, 10, 13, 0.28)';
  ctx.beginPath();
  ctx.moveTo(-sw, -hh + 3);
  ctx.lineTo(-sw + 6, -hh);
  ctx.lineTo(-ww + 3, hh);
  ctx.lineTo(-ww - 2, hh);
  ctx.closePath();
  ctx.fill();

  // Razor-sharp manga rim cut along sunlit right shoulder/side!
  if (actualRim) {
    ctx.strokeStyle = actualRim;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(sw - 4, -hh + 1.5);
    ctx.lineTo(sw - 1.5, -hh + 4.5);
    ctx.lineTo(ww + 0.5, hh - 1.5);
    ctx.stroke();
  }

  // HEAVY 3.6px Outer G-Pen Manga Silhouette Contour (outer thick, inner fine!)
  ctx.strokeStyle = contourCol;
  ctx.lineWidth = 3.6;
  ctx.lineJoin = 'miter';
  ctx.beginPath();
  ctx.moveTo(-sw, -hh + 3);
  ctx.lineTo(-sw + 4, -hh);
  ctx.lineTo(sw - 4, -hh);
  ctx.lineTo(sw, -hh + 3);
  ctx.lineTo(ww + 2, hh);
  ctx.lineTo(-ww - 2, hh);
  ctx.closePath();
  ctx.stroke();
}

// Sharp angular Shonen Jump anime jaw/head with heavy 3.2px G-pen silhouette & white hair highlight slash!
function drawAnimeHead(ctx, cx, cy, r, skinColor, hairColor, rimColor = '#FFFFFF') {
  ctx.save();
  ctx.translate(cx, cy);
  const invertHair = renderNightNegative && isDarkHexColor(hairColor);
  const actualHair = invertHair ? '#EAE6DC' : hairColor;
  const actualRim = invertHair ? '#090A0D' : rimColor;
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 3.1;
  ctx.lineJoin = 'miter';

  // Angular jaw/chin silhouette
  ctx.fillStyle = skinColor;
  ctx.beginPath();
  ctx.moveTo(-r * 0.85, -r * 0.45);
  ctx.lineTo(r * 0.9, -r * 0.45);
  ctx.lineTo(r * 0.82, r * 0.42);
  ctx.lineTo(r * 0.25, r * 0.98);
  ctx.lineTo(-r * 0.58, r * 0.65);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sharp spiky Shonen Jump hair silhouette (flips to crisp silver-white negative hair on night branch!)
  if (actualHair) {
    ctx.fillStyle = actualHair;
    ctx.beginPath();
    ctx.moveTo(-r * 1.12, -r * 0.08);
    ctx.lineTo(-r * 0.95, -r * 1.02);
    ctx.lineTo(r * 0.18, -r * 1.18);
    ctx.lineTo(r * 1.14, -r * 0.66);
    ctx.lineTo(r * 0.96, -r * 0.16);
    ctx.lineTo(r * 0.25, -r * 0.46);
    ctx.lineTo(-r * 0.35, -r * 0.08);
    ctx.closePath();
    ctx.fill();
    if (actualRim) {
      ctx.strokeStyle = actualRim;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-r * 0.3, -r * 0.86);
      ctx.lineTo(r * 0.32, -r * 0.96);
      ctx.lineTo(r * 0.88, -r * 0.56);
      ctx.stroke();
    }
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 3.0;
    ctx.stroke();
  }
  ctx.restore();
}

// Layer 2 helper: Tapered anime trousers & angled boots (flips cleanly to film-negative white trousers on night branch!)
function drawUprightLegs(ctx, phase, speedRatio, pantsColor = '#182136', shoeColor = '#0A0D14', scale = 1) {
  const amp = Math.min(1, speedRatio) * 7.5 * scale;
  const s = Math.sin(phase) * amp;
  const liftL = Math.max(0, Math.cos(phase)) * Math.min(1, speedRatio) * 4 * scale;
  const liftR = Math.max(0, -Math.cos(phase)) * Math.min(1, speedRatio) * 4 * scale;
  const actualPants = renderNightNegative && isDarkHexColor(pantsColor) ? '#E6E4DC' : pantsColor;
  const actualShoe = renderNightNegative && isDarkHexColor(shoeColor) ? '#B9C0D2' : shoeColor;

  function drawOneLeg(hipX, footX, lift) {
    ctx.strokeStyle = COLORS.black;
    ctx.lineWidth = 2.2;
    ctx.fillStyle = actualPants;
    ctx.beginPath();
    ctx.moveTo(hipX - 4 * scale, -13 * scale);
    ctx.lineTo(hipX + 4 * scale, -13 * scale);
    ctx.lineTo(footX + 2.8 * scale, -3 * scale - lift);
    ctx.lineTo(footX - 3.2 * scale, -3 * scale - lift);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pointed angled boot
    ctx.fillStyle = actualShoe;
    ctx.beginPath();
    ctx.moveTo(footX - 3.4 * scale, -4 * scale - lift);
    ctx.lineTo(footX + 4.5 * scale, -4 * scale - lift);
    ctx.lineTo(footX + 7.2 * scale, 0.5 * scale - lift);
    ctx.lineTo(footX - 3.4 * scale, 0.5 * scale - lift);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  drawOneLeg(-3 * scale, -4 * scale - s, liftL);
  drawOneLeg(3.5 * scale, 4 * scale + s, liftR);
}

// Helper: Blocky stylized anime white pusher glove with cuff & thumb (NO round floating balls!)
function drawAnimeGlove(ctx, x, y, aimAngle, fillColor, strokeColor, lineWidth = 2.4, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(aimAngle);
  ctx.scale(scale, scale);

  // Crisp blocky fist/palm polygon + wrist cuff
  ctx.fillStyle = fillColor;
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.moveTo(-8, -5.5);
  ctx.lineTo(6, -7.5);
  ctx.lineTo(10.5, -3.5);
  ctx.lineTo(10.5, 4.5);
  ctx.lineTo(5.5, 7.5);
  ctx.lineTo(-8, 5.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sharp knuckle crease + cuff band
  ctx.strokeStyle = COLORS.black;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-5, -5);
  ctx.lineTo(-5, 5);
  ctx.moveTo(4, -5);
  ctx.lineTo(4, 5);
  ctx.stroke();
  ctx.restore();
}

// G-pen parallel manga hatching helper for coats, shadows & luggage
function drawInkHatching(ctx, x, y, w, h, step = 4.5, color = 'rgba(9, 10, 13, 0.55)', lw = 1.15) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.beginPath();
  for (let hx = x - h; hx < x + w + h; hx += step) {
    ctx.moveTo(hx, y + h);
    ctx.lineTo(hx + h * 0.85, y);
  }
  ctx.stroke();
  ctx.restore();
}

// Helper: 3/4 Upright Shonen Jump B&W Manga Paper-Doll Enemy Renderer (NO egg oval!)
function drawEnemy(ctx, e, time, isGrabPreview, vfx, nightMode = false) {
  const drawY = e.y - e.z;
  const stridePhase = (vfx && vfx.stridePhases.get(e.id)) || 0;
  const speedRatio = clamp(Math.hypot(e.vx, e.vy) / 110, 0, 1.25);
  const tumble = (vfx && vfx.tumbleAngles.get(e.id)) || 0;
  const faceX = e.facingX < -0.05 ? -1 : 1;
  const bob = e.launched || e.grabbed ? 0 : Math.abs(Math.sin(stridePhase)) * Math.min(1, speedRatio) * 4.2;

  // Layer 1: Ground shadow (Daylight: sharp ink cast shadow; Sin City Night Branch: razor-sharp White/Magenta Noir Ground Ring!)
  const shadowScale = clamp(1 - e.z / 260, 0.48, 1);
  if (nightMode) {
    const ringCol =
      e.aiState === 'windup' || e.aiState === 'attack'
        ? COLORS.magenta
        : e.stunTimer > 0
        ? COLORS.cyan
        : 'rgba(250, 248, 242, 0.88)';
    ctx.save();
    ctx.fillStyle = 'rgba(250, 248, 242, 0.08)';
    ctx.strokeStyle = ringCol;
    ctx.lineWidth = e.isBoss ? 3.2 : 2.3;
    ctx.beginPath();
    ctx.ellipse(e.x, e.y + 3, e.r * 1.12 * shadowScale, e.r * 0.46 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else {
    ctx.fillStyle = 'rgba(9, 10, 13, 0.30)';
    ctx.beginPath();
    ctx.ellipse(e.x + 4, e.y + 4, e.r * 1.08 * shadowScale, e.r * 0.4 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Grabbable highlight ring on ground when stunned
  if (e.stunTimer > 0 && !e.grabbed) {
    ctx.save();
    ctx.strokeStyle = isGrabPreview ? COLORS.cyan : COLORS.yellow;
    ctx.lineWidth = isGrabPreview ? 3.5 : 2.2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.ellipse(e.x, e.y + 2, e.r + (isGrabPreview ? 10 : 6), (e.r + 4) * 0.55, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Crisp corner-bracket lock frame around upright silhouette when grabbable
  if (isGrabPreview && !e.grabbed) {
    const pad = e.r + 12 + Math.sin(time * 18) * 2;
    ctx.save();
    ctx.translate(e.x, drawY - 22);
    ctx.strokeStyle = COLORS.black;
    ctx.lineWidth = 5;
    drawLockCorners(ctx, pad, 10);
    ctx.strokeStyle = COLORS.yellow;
    ctx.lineWidth = 2.6;
    drawLockCorners(ctx, pad, 10);
    ctx.restore();
  }

  // v1.4 Hakone 5 weird passengers & 2 deep Bosses use dedicated Ukiyo-e × Trigger bodies!
  const isHakoneCustomBody =
    e.kind === 'tripod_railfan' ||
    e.kind === 'yukata_curler' ||
    e.kind === 'selfie_tourist' ||
    e.kind === 'onsen_monkey' ||
    e.kind === 'tour_guide' ||
    e.kind === 'ekiden_pacer' ||
    e.isEkidenBoss ||
    e.isOkamiBoss;

  if (isHakoneCustomBody) {
    drawHakoneEnemyBody(ctx, e, drawY - bob, time);
  } else {
    // Layer 5: World-space soft-physics yellow hachimaki headband tails for Drunk Chief Mid-Boss only
    if (e.kind === 'boss_drunk_chief' && vfx) {
      drawSoftRibbon(ctx, vfx.midBossHeadband, COLORS.yellow, COLORS.white, 5.5);
    }
  }

  ctx.save();
  ctx.translate(e.x, drawY - bob);
  // Mid-air ragdoll tumble around upright center when launched/dying!
  if (Math.abs(tumble) > 0.01) {
    ctx.translate(0, -24);
    ctx.rotate(tumble);
    ctx.translate(0, 24);
  }
  const figScale = e.isBoss ? 1.0 : 1.14;
  if (isHakoneCustomBody) {
    ctx.restore();
    // Skip standard office-suit body while preserving HP pips / Boss callouts below!
    if (e.isBoss) {
      if (e.isOkamiBoss && e.armor <= 0) {
        ctx.fillStyle = COLORS.cyan;
        ctx.strokeStyle = COLORS.black;
        ctx.lineWidth = 3;
        ctx.font = '900 13.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeText('◀ 破防虚弱!! 狠推进左侧登山车!!', e.x, drawY - 102);
        ctx.fillText('◀ 破防虚弱!! 狠推进左侧登山车!!', e.x, drawY - 102);
      } else if (e.isEkidenBoss && e.stunTimer > 0) {
        ctx.fillStyle = COLORS.cyan;
        ctx.strokeStyle = COLORS.black;
        ctx.lineWidth = 3;
        ctx.font = '900 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeText('◀ 团长晕眩!! 快推进左侧登山车!!', e.x, drawY - 94);
        ctx.fillText('◀ 团长晕眩!! 快推进左侧登山车!!', e.x, drawY - 94);
      }
      return;
    }
    const pipW = 9;
    const pipGap = 2.5;
    const totalW = e.maxHp * pipW + (e.maxHp - 1) * pipGap;
    const startX = e.x - totalW * 0.5;
    const pipY = drawY - 62;
    for (let i = 0; i < e.maxHp; i++) {
      ctx.fillStyle = i < e.hp ? COLORS.magenta : '#181E2E';
      ctx.fillRect(startX + i * (pipW + pipGap), pipY, pipW, 4.5);
      ctx.strokeStyle = COLORS.black;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(startX + i * (pipW + pipGap), pipY, pipW, 4.5);
    }
    if (e.grabbed) {
      ctx.fillStyle = COLORS.cyan;
      ctx.strokeStyle = COLORS.black;
      ctx.lineWidth = 3;
      ctx.font = '900 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeText('拎起·肉盾! [左/右键 甩飞]', e.x, pipY - 6);
      ctx.fillText('拎起·肉盾! [左/右键 甩飞]', e.x, pipY - 6);
    } else if (isGrabPreview) {
      ctx.fillStyle = COLORS.yellow;
      ctx.strokeStyle = COLORS.black;
      ctx.lineWidth = 3;
      ctx.font = '900 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeText('[右键 拎!]', e.x, pipY - 6);
      ctx.fillText('[右键 拎!]', e.x, pipY - 6);
    }
    return;
  }
  ctx.scale(e.squashX * figScale, e.squashY * figScale);

  const flash = e.hitFlashTimer > 0 || e.dying;
  ctx.strokeStyle = COLORS.black;
  ctx.lineWidth = 2.5;

  let headTopY = -52;

  // MANGA BRAWL-BALL (人肉乱斗球 / ケンカ玉) RENDERER when 2..4 commuters are rolled into one giant spinning ball!
  if ((e.ballCount || 1) >= 2 && !e.isBoss) {
    const count = e.ballCount;
    const br = e.r;
    const spin = time * (10 + count * 3) * (e.vx < 0 ? -1 : 1);
    const jitterX = Math.sin(time * 52 + e.id) * 2.2;
    const jitterY = Math.cos(time * 47 + e.id) * 2.0;
    headTopY = -br * 1.9 - 10;

    ctx.save();
    ctx.translate(jitterX, -br * 0.85 + jitterY);

    // Outer spinning G-pen manga motion blur arcs around the brawl cloud
    ctx.save();
    ctx.rotate(spin * 0.65);
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 3.2;
    for (let k = 0; k < 3; k++) {
      const a0 = (k * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(0, 0, br + 7, a0, a0 + 1.15);
      ctx.stroke();
    }
    ctx.restore();

    // Poking-out chaotic commuter props spinning with the brawl ball (shoes, briefcase, yellow backpack, cyan phone, red tie!)
    ctx.save();
    ctx.rotate(spin);
    const memberKinds = [e.kind, ...(e.ballMembers || []).map((m) => m.kind)];
    for (let m = 0; m < memberKinds.length; m++) {
      const a = (m / memberKinds.length) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      // Flailing leg / black shoe kicking out of cloud
      ctx.fillStyle = '#090A0D';
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 2.4;
      ctx.fillRect(br * 0.72, -5, 13, 8);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(br * 0.72, -3, 5, 4);
      // Signature prop sticking out of opposite side
      const mk = memberKinds[m];
      if (mk === 'backpack_spinner') {
        ctx.fillStyle = COLORS.yellow;
        ctx.fillRect(-br - 9, -8, 14, 16);
        ctx.strokeRect(-br - 9, -8, 14, 16);
      } else if (mk === 'door_rusher') {
        ctx.fillStyle = COLORS.magenta;
        ctx.beginPath();
        ctx.moveTo(-br * 0.85, 0);
        ctx.lineTo(-br - 15, -5);
        ctx.lineTo(-br - 12, 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (mk === 'luggage_blocker') {
        ctx.fillStyle = COLORS.cyan;
        ctx.fillRect(-br - 8, -9, 12, 18);
        ctx.strokeRect(-br - 8, -9, 12, 18);
      } else {
        ctx.fillStyle = COLORS.cyan;
        ctx.fillRect(-br - 7, -5, 8, 11);
        ctx.strokeRect(-br - 7, -5, 8, 11);
      }
      ctx.restore();
    }
    ctx.restore();

    // Multi-lobed classic Shonen Jump white cartoon brawl-dust cloud with heavy 3.8px G-pen black outline!
    ctx.fillStyle = flash ? COLORS.yellow : '#FAF8F2';
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 3.8;
    const lobes = 7 + count;
    ctx.beginPath();
    for (let k = 0; k < lobes; k++) {
      const a = (k / lobes) * Math.PI * 2 + spin * 0.35;
      const lr = br * (0.56 + (k % 2) * 0.14);
      const lx = Math.cos(a) * (br * 0.44);
      const ly = Math.sin(a) * (br * 0.42);
      if (k === 0) ctx.moveTo(lx + lr, ly);
      ctx.arc(lx, ly, lr, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();

    // Clean inner white fill + manga anger cross (💢) & dizzy swirl lines inside cloud!
    ctx.fillStyle = flash ? COLORS.yellow : '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, br * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(-4, -2, br * 0.35, spin, spin + 2.4);
    ctx.moveTo(br * 0.2, br * 0.2);
    ctx.arc(4, 3, br * 0.28, -spin, -spin + 2.2);
    ctx.stroke();
    // Classic red manga anger/impact cross!
    ctx.strokeStyle = COLORS.magenta;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-8, -8);
    ctx.lineTo(-2, -2);
    ctx.moveTo(8, -8);
    ctx.lineTo(2, -2);
    ctx.moveTo(-8, 8);
    ctx.lineTo(-2, 2);
    ctx.moveTo(8, 8);
    ctx.lineTo(2, 2);
    ctx.stroke();

    ctx.restore();
    ctx.restore();

    // Bold skewed Shonen Jump Stack Counter badge above the rolling Brawl-Ball!
    const badgeY = drawY - br * 1.95 - 12;
    ctx.save();
    ctx.translate(e.x, badgeY);
    ctx.transform(1, 0, -0.18, 1, 0, 0);
    const label = count >= 4 ? `×${count} 满员巨球!!` : `×${count} 乱斗球!`;
    ctx.font = '900 15px sans-serif';
    const bw = ctx.measureText(label).width + 18;
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(-bw * 0.5 + 3, -15 + 3, bw, 22);
    ctx.fillStyle = count >= 4 ? COLORS.yellow : count === 3 ? COLORS.magenta : COLORS.cyan;
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2.8;
    ctx.fillRect(-bw * 0.5, -15, bw, 22);
    ctx.strokeRect(-bw * 0.5, -15, bw, 22);
    ctx.fillStyle = count >= 4 ? '#090A0D' : '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.fillText(label, 0, 1);
    ctx.restore();

    ctx.fillStyle = COLORS.yellow;
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 3;
    ctx.font = '900 11.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeText('重推/拎起 灌进右侧车门 ▶', e.x, badgeY - 19);
    ctx.fillText('重推/拎起 灌进右侧车门 ▶', e.x, badgeY - 19);
    return;
  }

  if (e.isUmbrellaBoss) {
    // BOSS 1 (暴雨 · 透明巨伞剑豪): Billowing Pitch-Black Manga Trenchcoat + Sleek Sunglasses + Oversized Vinyl Umbrella!
    headTopY = -74;
    const guardOn = Boolean(e.umbrellaGuardActive);
    const iaidoThrust = e.aiState === 'attack' && e.bossAttackKind === 'iaido_lunge';
    const lean = iaidoThrust ? faceX * 0.32 : e.aiState === 'windup' ? -faceX * 0.14 : faceX * 0.06;

    // Phase 2 Storm Enrage Aura Ring under feet
    if (e.bossPhase === 2) {
      const pulse = Math.sin(time * 18) * 4;
      ctx.save();
      ctx.strokeStyle = COLORS.magenta;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 4, e.r + 14 + pulse, (e.r + 14 + pulse) * 0.46, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = COLORS.cyan;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 4, e.r + 8 - pulse * 0.5, (e.r + 8 - pulse * 0.5) * 0.46, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.rotate(lean);
    ctx.save();
    ctx.scale(faceX, 1);

    // Sweeping dramatic jet-black trenchcoat tail billowing in the storm
    const capeWave = Math.sin(time * 18 + stridePhase) * 6;
    ctx.fillStyle = flash ? COLORS.white : '#0A0B0F';
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-10, -34);
    ctx.lineTo(-34, -2 + capeWave * 0.6);
    ctx.lineTo(-14, -7 + capeWave * 0.3);
    ctx.lineTo(-24, 2);
    ctx.lineTo(12, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Razor pure-white storm highlight cuts along coat hem
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(-14, -24);
    ctx.lineTo(-27, -4 + capeWave * 0.45);
    ctx.stroke();

    drawUprightLegs(ctx, stridePhase, speedRatio + 0.15, '#13161E', '#08090C', 1.24);

    // Sharp belted samurai-cut black raincoat torso with high popped collar
    ctx.save();
    ctx.translate(0, -31);
    drawTaperedJacket(
      ctx,
      40,
      24,
      34,
      flash ? COLORS.white : '#0C0E14',
      flash ? null : '#1F2432',
      COLORS.cyan
    );
    // White folded coat lapel slash + belt buckle
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-12, -14);
    ctx.lineTo(8, 12);
    ctx.moveTo(10, -14);
    ctx.lineTo(-4, 4);
    ctx.stroke();
    ctx.fillStyle = COLORS.cyan;
    ctx.fillRect(-12, 8, 24, 4);
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(-3, 7, 7, 6);
    ctx.restore();

    // Cool anime head with windswept spiky black hair & razor sunglasses!
    drawAnimeHead(ctx, 2, -55, 13.2, flash ? COLORS.white : '#FAF7EE', '#090A0D', COLORS.cyan);
    // Sharp angular dark sunglasses + crisp white shine streak
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(0, -58, 14, 5.5);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(2, -57);
    ctx.lineTo(6, -54);
    ctx.moveTo(9, -57);
    ctx.lineTo(13, -54);
    ctx.stroke();
    // Stern ronin smirk
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(3, -48);
    ctx.lineTo(9, -49);
    ctx.stroke();
    ctx.restore(); // end flipX so oversized vinyl umbrella aims smoothly in 360°!

    // SIGNATURE WEAPON: 2x OVERSIZED TRANSPARENT JAPANESE VINYL UMBRELLA (ビニール傘)!
    const uAng = Math.atan2(e.facingY || 0, e.facingX || 1);
    ctx.save();
    ctx.translate(0, -28);
    ctx.rotate(uAng);

    if (iaidoThrust) {
      // Folded lethal katana-umbrella thrusting forward with roaring cyan water streak!
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(68, 0);
      ctx.stroke();
      ctx.strokeStyle = COLORS.cyan;
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(74, 0);
      ctx.lineTo(44, -10);
      ctx.lineTo(52, 0);
      ctx.lineTo(44, 10);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    } else {
      // Open oversized transparent Japanese vinyl umbrella!
      const openFwd = guardOn ? 24 : 10;
      const canopyR = guardOn ? 46 : 38;
      ctx.save();
      ctx.translate(openFwd, 0);

      // J-hook black handle & silver metal shaft
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(-26, 0);
      ctx.lineTo(24, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-28, 4, 4.5, Math.PI * 0.5, Math.PI * 1.5);
      ctx.stroke();

      // Translucent pale-cyan vinyl umbrella dome (semi-circle facing forward!)
      ctx.fillStyle = guardOn ? 'rgba(0, 209, 255, 0.42)' : 'rgba(180, 240, 255, 0.34)';
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.arc(-4, 0, canopyR, -Math.PI * 0.52, Math.PI * 0.52);
      ctx.lineTo(10, canopyR * 0.96);
      ctx.quadraticCurveTo(4, 0, 10, -canopyR * 0.96);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Bold black umbrella ribs radiating from tip
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(canopyR - 4, 0);
      ctx.lineTo(4, -canopyR * 0.88);
      ctx.moveTo(canopyR - 4, 0);
      ctx.lineTo(10, -canopyR * 0.46);
      ctx.moveTo(canopyR - 4, 0);
      ctx.lineTo(10, canopyR * 0.46);
      ctx.moveTo(canopyR - 4, 0);
      ctx.lineTo(4, canopyR * 0.88);
      ctx.stroke();

      // Crisp pure-white glossy vinyl specular streaks!
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.arc(-4, 0, canopyR - 7, -0.82, -0.18);
      ctx.stroke();
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(-4, 0, canopyR - 14, 0.25, 0.72);
      ctx.stroke();

      // Gleaming cyan-white frontal barrier wave when Umbrella Guard is active!
      if (guardOn) {
        const pulse = Math.sin(time * 22) * 3;
        ctx.strokeStyle = COLORS.cyan;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(-2, 0, canopyR + 8 + pulse, -1.05, 1.05);
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(-2, 0, canopyR + 12 + pulse, -0.85, 0.85);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
    ctx.restore();
  } else if (e.isMidBoss) {
    // MID-BOSS (宿醉课长): Pinstriped Shonen Manga Suit + Ink Blush Hatching + Flying Sweat + Yellow Hachimaki!
    headTopY = -72;
    const sway = Math.sin(time * 8) * 0.14 + (e.aiState === 'attack' ? faceX * 0.24 : 0);

    // Phase 2 Drunk Frenzy Aura Ring under feet
    if (e.bossPhase === 2) {
      const pulse = Math.sin(time * 20) * 4;
      ctx.save();
      ctx.strokeStyle = COLORS.magenta;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.ellipse(0, 4, e.r + 14 + pulse, (e.r + 14 + pulse) * 0.46, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = COLORS.yellow;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 4, e.r + 8 - pulse * 0.5, (e.r + 8 - pulse * 0.5) * 0.46, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.rotate(sway);
    ctx.scale(faceX, 1);

    drawUprightLegs(ctx, stridePhase, speedRatio + 0.3, '#262932', '#090A0D', 1.28);

    // Broad pinstriped salaryman suit jacket with lapels & G-pen hatching
    ctx.save();
    ctx.translate(0, -30);
    drawTaperedJacket(
      ctx,
      46,
      30,
      35,
      flash ? COLORS.white : '#C6CBD4',
      flash ? null : '#ECEFF4',
      '#FFFFFF'
    );
    if (!flash) {
      drawInkHatching(ctx, -20, -14, 15, 30, 4.5, 'rgba(9, 10, 13, 0.35)', 1.1);
      // Crisp suit pinstripes & jacket lapels
      ctx.strokeStyle = 'rgba(9, 10, 13, 0.45)';
      ctx.lineWidth = 1.1;
      for (let px = -14; px <= 14; px += 6) {
        ctx.beginPath();
        ctx.moveTo(px, -14);
        ctx.lineTo(px * 0.78, 15);
        ctx.stroke();
      }
    }
    // Crisp shirt V-collar + lapels
    ctx.fillStyle = flash ? COLORS.yellow : '#FFFFFF';
    ctx.strokeStyle = COLORS.black;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-8, -17);
    ctx.lineTo(12, -17);
    ctx.lineTo(3, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Jacket button + pocket square
    ctx.fillStyle = COLORS.black;
    ctx.fillRect(0, 7, 3.5, 3.5);
    ctx.fillStyle = COLORS.magenta;
    ctx.fillRect(8, -6, 6, 3.5);
    ctx.restore();

    // Swinging heavy leather briefcase with fluttering overtime papers!
    const swing = Math.sin(stridePhase) * 6.5;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = COLORS.black;
    ctx.lineWidth = 1.6;
    ctx.fillRect(14 + swing, -29, 12, 8);
    ctx.strokeRect(14 + swing, -29, 12, 8);
    ctx.fillStyle = '#1D2028';
    ctx.lineWidth = 2.4;
    ctx.fillRect(11 + swing, -24, 27, 18);
    ctx.strokeRect(11 + swing, -24, 27, 18);
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(19 + swing, -18, 9, 4.5);

    // Expressive manga drunk face: dizzy squint, blush hatching (///), shouting mouth & sweat drop!
    drawAnimeHead(ctx, 2, -53, 14.5, flash ? COLORS.white : '#FAF7EE', '#111318');
    // Classic manga blush diagonal slashes (///)
    ctx.strokeStyle = COLORS.magenta;
    ctx.lineWidth = 1.8;
    for (let b = 0; b < 3; b++) {
      ctx.beginPath();
      ctx.moveTo(5 + b * 2.5, -47);
      ctx.lineTo(3 + b * 2.5, -43);
      ctx.moveTo(-4 + b * 2.5, -47);
      ctx.lineTo(-6 + b * 2.5, -43);
      ctx.stroke();
    }
    // Dizzy squinting brow (> <) + shouting mouth
    ctx.strokeStyle = COLORS.black;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(4, -55);
    ctx.lineTo(10, -53);
    ctx.lineTo(4, -51);
    ctx.stroke();
    ctx.fillStyle = '#090A0D';
    ctx.beginPath();
    ctx.ellipse(6, -44, 4.2, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    // Flying manga sweat drop!
    ctx.fillStyle = COLORS.cyan;
    ctx.beginPath();
    ctx.moveTo(-12, -62);
    ctx.lineTo(-16, -54);
    ctx.lineTo(-9, -54);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crooked yellow Japanese salaryman Hachimaki headband
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(-13, -63, 30, 7.5);
    ctx.strokeRect(-13, -63, 30, 7.5);
    ctx.restore();
  } else if (e.isChampagneBoss) {
    // SHINJUKU FINALE BOSS 4 (歌舞伎町 · 香槟塔夜王): White-Gold Tuxedo + Towering Pompadour + Physical 1..4 Tier Champagne Tower!
    headTopY = -80;
    const sway = Math.sin(time * 9) * 0.08;
    if (e.bossPhase === 2) {
      const pulse = Math.sin(time * 22) * 5;
      ctx.save();
      ctx.strokeStyle = COLORS.magenta;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(0, 5, e.r + 16 + pulse, (e.r + 16 + pulse) * 0.44, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = COLORS.yellow;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, 5, e.r + 10 - pulse * 0.5, (e.r + 10 - pulse * 0.5) * 0.44, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.rotate(sway);
    ctx.scale(faceX, 1);
    drawUprightLegs(ctx, stridePhase, speedRatio, '#FAF8F2', '#090A0D', 1.25);

    ctx.save();
    ctx.translate(-6, -34);
    drawTaperedJacket(
      ctx,
      44,
      28,
      36,
      flash ? COLORS.yellow : '#FAF8F2',
      flash ? null : '#FFFFFF',
      COLORS.yellow
    );
    ctx.fillStyle = '#090A0D';
    ctx.beginPath();
    ctx.moveTo(-10, -17);
    ctx.lineTo(10, -17);
    ctx.lineTo(0, 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(-13, -17, 5, 22);
    ctx.fillRect(8, -17, 5, 22);
    ctx.fillStyle = COLORS.magenta;
    ctx.beginPath();
    ctx.arc(-11, -5, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    drawAnimeHead(ctx, -4, -60, 13.5, flash ? COLORS.white : '#FAF7EE', '#090A0D', COLORS.yellow);
    ctx.fillStyle = '#090A0D';
    ctx.strokeStyle = COLORS.yellow;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-18, -64);
    ctx.quadraticCurveTo(-14, -84, 14, -78);
    ctx.quadraticCurveTo(22, -68, 10, -61);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = COLORS.cyan;
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2.2;
    ctx.fillRect(-2, -63, 15, 6);
    ctx.strokeRect(-2, -63, 15, 6);

    // PHYSICAL DESTRUCTIBLE CHAMPAGNE TOWER TROLLEY IN FRONT (each visual tier = 3 armor points!)
    const tiers = Math.min(4, Math.max(0, Math.ceil((e.armor || 0) / 3)));
    ctx.save();
    ctx.translate(22, -6);
    ctx.fillStyle = '#090A0D';
    ctx.strokeStyle = COLORS.yellow;
    ctx.lineWidth = 2.4;
    ctx.fillRect(-16, -6, 32, 8);
    ctx.strokeRect(-16, -6, 32, 8);
    for (let row = 0; row < tiers; row++) {
      const glasses = tiers - row;
      const gy = -14 - row * 11;
      for (let g = 0; g < glasses; g++) {
        const gx = (g - (glasses - 1) * 0.5) * 10;
        ctx.fillStyle = flash ? '#FFFFFF' : COLORS.yellow;
        ctx.strokeStyle = '#090A0D';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(gx - 4.5, gy - 5);
        ctx.lineTo(gx + 4.5, gy - 5);
        ctx.lineTo(gx + 2.5, gy + 3);
        ctx.lineTo(gx - 2.5, gy + 3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
    if (tiers > 0) {
      const sparkY = -20 - tiers * 11 + Math.sin(time * 18) * 2;
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = COLORS.magenta;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, sparkY - 6);
      ctx.lineTo(2, sparkY - 2);
      ctx.lineTo(6, sparkY);
      ctx.lineTo(2, sparkY + 2);
      ctx.lineTo(0, sparkY + 6);
      ctx.lineTo(-2, sparkY + 2);
      ctx.lineTo(-6, sparkY);
      ctx.lineTo(-2, sparkY - 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
  } else if (e.isBoss) {
    // FINALE BOSS REDESIGN (暴走 · 黄金周返乡巨汉): Grounded Baki/JJK Shonen Manga Powerhouse Hauling an Absurd Luggage Mountain!
    headTopY = -114;
    const r = e.r;
    const armored = e.armor > 0;
    const p2 = e.bossPhase === 2;
    const rumble = Math.sin(time * 24) * (speedRatio > 0.15 ? 2.2 : 0.7);
    const isSlamWindup = e.aiState === 'windup' && e.bossAttackKind === 'slam';
    const isSpiral = e.aiState === 'attack' && e.bossAttackKind === 'spiral';
    const isCharge = e.aiState === 'attack' && e.bossAttackKind === 'charge';

    ctx.save();
    ctx.translate(0, rumble);

    // 1. TOWERING GOLDEN-WEEK LUGGAGE MOUNTAIN STRAPPED TO HIS BACK (behind shoulders like a wild shrine!)
    ctx.save();
    ctx.translate(0, -64);
    const packSway = Math.sin(stridePhase) * 0.055;
    ctx.rotate(packSway);
    // Protruding golf club / umbrella & ski-pole silhouettes poking out top-left!
    ctx.fillStyle = '#181B22';
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-26, -12);
    ctx.lineTo(-42, -52);
    ctx.lineTo(-30, -56);
    ctx.lineTo(-14, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(-43, -55, 13, 7);
    ctx.strokeRect(-43, -55, 13, 7);

    // Giant overloaded cross-hatched travel trunk lashed across his back
    ctx.fillStyle = flash ? COLORS.white : p2 ? '#3A1525' : '#232733';
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 3.6;
    ctx.fillRect(-44, -36, 88, 44);
    ctx.strokeRect(-44, -36, 88, 44);
    if (!flash) {
      drawInkHatching(ctx, -40, -32, 34, 36, 4.5, 'rgba(255, 255, 255, 0.22)', 1.2);
      // Travel stickers & airport 'HND / 危' tags slapped on back trunk
      ctx.fillStyle = COLORS.magenta;
      ctx.fillRect(-36, -28, 18, 12);
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(-36, -28, 18, 12);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('危', -27, -19);
      ctx.fillStyle = '#FAF8F2';
      ctx.fillRect(16, -26, 20, 11);
      ctx.strokeRect(16, -26, 20, 11);
      ctx.fillStyle = '#090A0D';
      ctx.font = '900 8px monospace';
      ctx.fillText('HND', 26, -18);
    }

    // Stacked Japanese '土産' (Omiyage souvenir) paper gift bag perched lopsided on top-right!
    ctx.save();
    ctx.translate(22, -46);
    ctx.rotate(0.14);
    ctx.fillStyle = flash ? COLORS.white : COLORS.yellow;
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 3.0;
    ctx.fillRect(-16, -14, 32, 26);
    ctx.strokeRect(-16, -14, 32, 26);
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, -14, 7, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#090A0D';
    ctx.font = '900 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('土産', 0, 2);
    ctx.restore();
    ctx.restore();

    // 2. MASSIVE HUMAN POWERHOUSE BODY (Heavy Cargo Shorts + Chunky Sneakers + Open Aloha Tourist Shirt!)
    ctx.save();
    ctx.scale(faceX, 1);
    drawUprightLegs(ctx, stridePhase, speedRatio + 0.2, '#242834', '#090A0D', 1.54);

    // Broad muscular V-tapered Golden-Week Aloha shirt torso (Baki / JJK giant proportions!)
    ctx.save();
    ctx.translate(0, -40);
    drawTaperedJacket(
      ctx,
      68,
      44,
      46,
      flash ? COLORS.white : p2 ? '#3B1828' : '#E8E3D5',
      flash ? null : p2 ? '#5E1E38' : '#FAF8F2',
      '#FFFFFF'
    );
    if (!flash) {
      // Bold B&W manga Hawaiian Aloha palm-leaf ink silhouettes on shirt!
      ctx.fillStyle = p2 ? 'rgba(255, 46, 99, 0.35)' : 'rgba(9, 10, 13, 0.24)';
      ctx.beginPath();
      ctx.moveTo(-26, -12);
      ctx.lineTo(-10, -18);
      ctx.lineTo(-16, -4);
      ctx.closePath();
      ctx.moveTo(12, 2);
      ctx.lineTo(28, -4);
      ctx.lineTo(22, 12);
      ctx.closePath();
      ctx.moveTo(-20, 10);
      ctx.lineTo(-6, 6);
      ctx.lineTo(-12, 18);
      ctx.closePath();
      ctx.fill();
      drawInkHatching(ctx, -30, -20, 18, 40, 4.5, 'rgba(9, 10, 13, 0.3)', 1.1);
    }
    // Open shirt V showing muscular white tank-top chest & ink pectoral line!
    ctx.fillStyle = flash ? COLORS.yellow : '#FFFFFF';
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-12, -23);
    ctx.lineTo(14, -23);
    ctx.lineTo(8, 22);
    ctx.lineTo(-8, 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-8, -4);
    ctx.lineTo(0, -1);
    ctx.lineTo(8, -4);
    ctx.stroke();

    // Heavy Safety-Yellow Luggage Ratchet X-Straps (intact = armored; snapped & flapping = staggered!)
    if (armored) {
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(-28, -22);
      ctx.lineTo(24, 20);
      ctx.moveTo(28, -22);
      ctx.lineTo(-24, 20);
      ctx.stroke();
      ctx.strokeStyle = COLORS.yellow;
      ctx.lineWidth = 4.8;
      ctx.stroke();
      // Heavy iron chest buckle locking the luggage harness
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 2.4;
      ctx.fillRect(-9, -8, 18, 16);
      ctx.strokeRect(-9, -8, 18, 16);
      ctx.fillStyle = COLORS.magenta;
      ctx.fillRect(-4, -3, 8, 6);
    } else {
      // Snapped yellow straps whipping loose + cyan stagger vulnerability frame!
      const flap = Math.sin(time * 24) * 5;
      ctx.strokeStyle = COLORS.yellow;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(-28, -20);
      ctx.lineTo(-14, -4 + flap);
      ctx.moveTo(28, -20);
      ctx.lineTo(14, -4 - flap);
      ctx.stroke();
      ctx.strokeStyle = COLORS.cyan;
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 5]);
      ctx.strokeRect(-36, -26, 72, 52);
      ctx.setLineDash([]);
    }
    ctx.restore();

    // Iconic Inflatable U-Shaped Travel Neck Pillow (U型颈枕) around his thick neck!
    ctx.fillStyle = flash ? COLORS.white : COLORS.cyan;
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(2, -62, 20, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(2, -63, 13, 0.3, 1.4);
    ctx.stroke();

    // Fierce Baki/JJK Giant Head: Spiky Pompadour Hair, Cracked Tourist Sunglasses, Roaring Gritted Jaw & Anger Vein (💢)!
    drawAnimeHead(ctx, 2, -78, 17.5, flash ? COLORS.white : '#FAF7EE', '#090A0D', p2 ? COLORS.magenta : '#FFFFFF');
    if (p2) {
      // Phase 2: Sunglasses blown off — blazing crimson-yellow anime fury eyes & steaming forehead anger veins!
      ctx.fillStyle = '#090A0D';
      ctx.fillRect(0, -83, 15, 7);
      ctx.fillStyle = COLORS.yellow;
      ctx.beginPath();
      ctx.moveTo(3, -81);
      ctx.lineTo(13, -79);
      ctx.lineTo(5, -77);
      ctx.closePath();
      ctx.fill();
      // Classic manga crimson anger vein (💢) pulsing on temple!
      ctx.strokeStyle = COLORS.magenta;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-11, -86);
      ctx.lineTo(-7, -82);
      ctx.moveTo(-7, -86);
      ctx.lineTo(-11, -82);
      ctx.stroke();
      // Furious manga steam puffs shooting off his shoulders/head
      const puff = (time * 3.5) % 1;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-16 - puff * 14, -84 - puff * 14, (1 - puff) * 6.5 + 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Phase 1: Thick jet-black tourist sunglasses with sharp white specular slash (cracks when armor === 0!)
      ctx.fillStyle = '#090A0D';
      ctx.fillRect(-1, -83, 17, 7);
      ctx.strokeStyle = armored ? '#FFFFFF' : COLORS.cyan;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(2, -82);
      ctx.lineTo(7, -77);
      if (!armored) {
        ctx.moveTo(10, -82);
        ctx.lineTo(14, -77);
      }
      ctx.stroke();
    }
    // Roaring gritted-teeth manga battle jaw!
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2.2;
    ctx.fillRect(0, -72, 13, 7);
    ctx.strokeRect(0, -72, 13, 7);
    ctx.beginPath();
    ctx.moveTo(4, -72);
    ctx.lineTo(4, -65);
    ctx.moveTo(9, -72);
    ctx.lineTo(9, -65);
    ctx.moveTo(0, -68.5);
    ctx.lineTo(13, -68.5);
    ctx.stroke();
    ctx.restore(); // end flipX so dual suitcases swing dynamically on both sides!

    // 3. TWIN HEAVY ALUMINUM HARDSHELL SUITCASES SWUNG LIKE DUAL BATTERING RAMS!
    for (let side = -1; side <= 1; side += 2) {
      const armLift = isSlamWindup
        ? -44
        : isSpiral
        ? Math.sin(time * 24 + side) * 14
        : isCharge
        ? 6
        : Math.sin(stridePhase + (side > 0 ? Math.PI : 0)) * 8;
      const shX = side * 32;
      const shY = -56;
      const handX =
        side * (46 + (isSpiral ? 18 : 0)) + (isCharge ? faceX * 16 : 0);
      const handY = -30 + armLift;

      // Muscular inked human forearm gripping the suitcase handle
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(shX, shY);
      ctx.lineTo(handX, handY);
      ctx.stroke();
      ctx.strokeStyle = flash ? COLORS.white : '#FAF7EE';
      ctx.lineWidth = 5.5;
      ctx.stroke();

      // Massive Aluminum Hardshell Suitcase gripped in hand!
      ctx.save();
      ctx.translate(handX, handY + 12);
      ctx.rotate(side * (isSlamWindup ? -0.35 : 0.12) + (isSpiral ? time * 11 * side : 0));
      // Handle loop
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 3.2;
      ctx.strokeRect(-7, -20, 14, 7);
      // Heavy ribbed suitcase body
      ctx.fillStyle = flash ? COLORS.white : side < 0 ? '#E8E4D8' : p2 ? COLORS.magenta : COLORS.yellow;
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 3.2;
      ctx.fillRect(-15, -14, 30, 34);
      ctx.strokeRect(-15, -14, 30, 34);
      // Vertical hardcase ribs & corner bumper guards
      ctx.fillStyle = 'rgba(9, 10, 13, 0.35)';
      ctx.fillRect(-9, -10, 3.5, 26);
      ctx.fillRect(-1.5, -10, 3.5, 26);
      ctx.fillRect(6, -10, 3.5, 26);
      ctx.fillStyle = '#090A0D';
      ctx.fillRect(-15, -14, 6, 6);
      ctx.fillRect(9, -14, 6, 6);
      ctx.fillRect(-15, 14, 6, 6);
      ctx.fillRect(9, 14, 6, 6);
      // Travel sticker
      ctx.fillStyle = COLORS.cyan;
      ctx.fillRect(-10, 2, 10, 7);
      ctx.restore();
    }

    ctx.restore();
  } else if (e.kind === 'door_rusher') {
    // DOOR RUSHER (压线冲门党): Frantic Shonen Manga Salaryman — Spiky Hair, Gritted Teeth, Sweat Drops, Creased Shirt & Crimson Tie!
    headTopY = -54;
    const sprintLean = e.aiState === 'attack' ? 0.44 : e.aiState === 'windup' ? 0.25 : 0.14;
    ctx.save();
    ctx.scale(faceX, 1);
    drawUprightLegs(ctx, stridePhase, speedRatio + (e.aiState === 'attack' ? 0.65 : 0), '#1B1D24', '#08090C', 0.98);

    ctx.rotate(sprintLean);
    // Whipping Jump Crimson Tie streaming behind collar!
    const tieWave = Math.sin(time * 22 + e.id) * 5;
    ctx.fillStyle = COLORS.magenta;
    ctx.beginPath();
    ctx.moveTo(-2, -30);
    ctx.lineTo(-29, -32 + tieWave);
    ctx.lineTo(-23, -22 + tieWave);
    ctx.lineTo(-2, -23);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Creased pure-white dress shirt + dark inked waistcoat & crisp G-pen fold lines!
    ctx.save();
    ctx.translate(0, -22);
    drawTaperedJacket(
      ctx,
      27,
      17,
      24,
      e.dying ? COLORS.cyan : flash ? COLORS.white : '#EFECE3',
      flash || e.dying ? null : '#FFFFFF',
      '#FFFFFF'
    );
    if (!flash && !e.dying) {
      drawInkHatching(ctx, -12, -9, 10, 20, 4, 'rgba(9, 10, 13, 0.34)', 1.0);
      // Ink crease lines & belt buckle
      ctx.strokeStyle = COLORS.black;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-8, 4);
      ctx.lineTo(6, 1);
      ctx.stroke();
      ctx.fillStyle = '#090A0D';
      ctx.fillRect(-9, 9, 18, 3.5);
    }
    ctx.fillStyle = COLORS.magenta;
    ctx.fillRect(2, -10, 4.5, 17);
    ctx.restore();

    // Latched black leather briefcase with metallic clasps
    ctx.fillStyle = '#181A20';
    ctx.fillRect(7, -17, 17, 12);
    ctx.strokeRect(7, -17, 17, 12);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(10, -14, 3, 2.5);
    ctx.fillRect(18, -14, 3, 2.5);

    // Wild spiky hair + frantic gritted teeth + manga sweat drop!
    drawAnimeHead(ctx, 4, -37, 10, flash ? COLORS.white : '#FAF7EE', '#111318');
    // Sharp panic brow & eye
    ctx.strokeStyle = COLORS.black;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(6, -39);
    ctx.lineTo(12, -37);
    ctx.stroke();
    ctx.fillStyle = COLORS.black;
    ctx.fillRect(8.5, -36, 2.5, 2.5);
    // Gritted white anime teeth bar!
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(6, -32, 6, 3.5);
    ctx.strokeStyle = COLORS.black;
    ctx.lineWidth = 1.3;
    ctx.strokeRect(6, -32, 6, 3.5);
    // Flying panic sweat drop
    if (e.aiState === 'windup' || e.aiState === 'attack') {
      ctx.fillStyle = COLORS.cyan;
      ctx.beginPath();
      ctx.moveTo(-6, -45);
      ctx.lineTo(-10, -39);
      ctx.lineTo(-4, -39);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  } else if (e.kind === 'backpack_spinner') {
    // BACKPACK SPINNER (双肩包不摘党): Detailed Zippered Giant Safety-Yellow Backpack + G-Pen Spin Whirlwind!
    headTopY = -62;
    ctx.save();
    if (e.aiState === 'attack') {
      // Crisp B&W Manga Ink Whirlwind Motion Arcs (replaces plain thin oval!)
      ctx.save();
      const spinAng = time * 16;
      ctx.strokeStyle = COLORS.black;
      ctx.lineWidth = 3.5;
      for (let k = 0; k < 3; k++) {
        const a0 = spinAng + (k * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.ellipse(0, -10, T.BACKPACK_SPINNER_SPIN_RADIUS * 0.86, T.BACKPACK_SPINNER_SPIN_RADIUS * 0.56, 0, a0, a0 + 1.15);
        ctx.stroke();
      }
      ctx.strokeStyle = COLORS.yellow;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(0, 2, T.BACKPACK_SPINNER_SPIN_RADIUS * 0.88, T.BACKPACK_SPINNER_SPIN_RADIUS * 0.62, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const spinFlip = e.aiState === 'attack' ? (Math.floor(time * 24) % 2 === 0 ? 1 : -1) : faceX;
    ctx.scale(spinFlip, 1);
    drawUprightLegs(ctx, stridePhase, speedRatio, '#242730', '#090A0D', 1.0);

    // Towering Detailed Multi-Pocket Safety-Yellow Mountaineering Backpack + Bedroll + Straps!
    ctx.fillStyle = flash ? COLORS.white : COLORS.yellow;
    ctx.fillRect(-29, -49, 23, 38);
    ctx.strokeRect(-29, -49, 23, 38);
    if (!flash) {
      drawInkHatching(ctx, -28, -28, 21, 16, 4.5, 'rgba(9, 10, 13, 0.30)', 1.0);
    }
    // Exterior zippered pocket + black compression straps + metallic buckles
    ctx.fillStyle = flash ? COLORS.white : '#F5B800';
    ctx.fillRect(-27, -30, 16, 14);
    ctx.strokeRect(-27, -30, 16, 14);
    ctx.fillStyle = COLORS.black;
    ctx.fillRect(-29, -38, 23, 5);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-21, -37.5, 5, 4);
    // Strapped magenta sleeping roll on top
    ctx.fillStyle = COLORS.magenta;
    ctx.fillRect(-31, -57, 27, 9);
    ctx.strokeRect(-31, -57, 27, 9);
    ctx.fillStyle = COLORS.black;
    ctx.fillRect(-24, -57, 3, 9);
    ctx.fillRect(-13, -57, 3, 9);

    // Hatched manga windbreaker jacket
    ctx.save();
    ctx.translate(2, -22);
    drawTaperedJacket(
      ctx,
      26,
      19,
      24,
      e.dying ? COLORS.cyan : flash ? COLORS.white : '#A6ACB8',
      flash || e.dying ? null : '#D9DCE3',
      '#FFFFFF'
    );
    if (!flash && !e.dying) {
      // Backpack chest shoulder strap + collar zipper
      ctx.fillStyle = COLORS.black;
      ctx.fillRect(-4, -12, 4, 22);
      ctx.fillStyle = COLORS.yellow;
      ctx.fillRect(-4, -3, 4, 3);
    }
    ctx.restore();

    drawAnimeHead(ctx, 4, -39, 9.8, flash ? COLORS.white : '#FAF7EE', '#111318');
    // Squinting determined manga brow
    ctx.strokeStyle = COLORS.black;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(6, -39);
    ctx.lineTo(12, -39);
    ctx.stroke();
    // Visor cap
    ctx.fillStyle = '#181B22';
    ctx.fillRect(-5, -48, 19, 5.5);
    ctx.strokeRect(-5, -48, 19, 5.5);
    ctx.fillStyle = COLORS.black;
    ctx.fillRect(8, -44, 10, 2.5);
    ctx.restore();
  } else if (e.kind === 'luggage_blocker') {
    // LUGGAGE BLOCKER (大件行李占道客): Belted Manga Trenchcoat w/ Lapels + Detailed Riveted Hardcase Shield!
    headTopY = -58;
    ctx.save();
    ctx.scale(faceX, 1);
    drawUprightLegs(ctx, stridePhase, speedRatio, '#262933', '#090A0D', 1.08);

    // Long belted manga trenchcoat with lapels, belt buckle & G-pen cross-hatching
    ctx.save();
    ctx.translate(-3, -24);
    drawTaperedJacket(
      ctx,
      31,
      26,
      29,
      e.dying ? COLORS.cyan : flash ? COLORS.white : '#CFCBC0',
      flash || e.dying ? null : '#F1EDE2',
      '#FFFFFF'
    );
    if (!flash && !e.dying) {
      drawInkHatching(ctx, -14, -10, 12, 24, 4.5, 'rgba(9, 10, 13, 0.34)', 1.0);
      // Trenchcoat collar lapels + waist belt + buckle
      ctx.strokeStyle = COLORS.black;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-6, -14);
      ctx.lineTo(2, -5);
      ctx.lineTo(8, -14);
      ctx.stroke();
      ctx.fillStyle = '#15171E';
      ctx.fillRect(-13, 3, 26, 4.5);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(1, 3.5, 5, 3.5);
    }
    ctx.restore();

    // Stern thick-browed face
    drawAnimeHead(ctx, -2, -44, 10.5, flash ? COLORS.white : '#FAF7EE', '#111318');
    ctx.fillStyle = COLORS.black;
    ctx.fillRect(1, -46, 7, 2.6);
    ctx.fillRect(3, -42, 3, 2.2);

    if (!e.shieldBroken) {
      // Telescopic metallic suitcase handle
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 4;
      ctx.strokeRect(13, -46, 8, 13);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(13, -46, 8, 13);

      // Detailed Riveted Electric-Cyan Hardcase Shield + Travel Stickers + Comic Specular Slash!
      ctx.strokeStyle = COLORS.black;
      ctx.lineWidth = 2.6;
      ctx.fillStyle = flash ? COLORS.white : COLORS.cyan;
      ctx.fillRect(8, -35, 20, 37);
      ctx.strokeRect(8, -35, 20, 37);
      // Vertical hardcase ribs & dark corner bumpers
      ctx.fillStyle = '#0E1420';
      ctx.fillRect(12, -29, 2.8, 25);
      ctx.fillRect(21, -29, 2.8, 25);
      ctx.fillRect(8, -35, 5, 5);
      ctx.fillRect(23, -35, 5, 5);
      ctx.fillRect(8, -3, 5, 5);
      ctx.fillRect(23, -3, 5, 5);
      // Travel sticker + crisp white diagonal reflection slash
      ctx.fillStyle = COLORS.yellow;
      ctx.fillRect(10, -31, 8, 6);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(10, -10);
      ctx.lineTo(25, -24);
      ctx.stroke();
    } else {
      ctx.fillStyle = COLORS.magenta;
      ctx.fillRect(10, -24, 6, 12);
    }
    ctx.restore();
  } else if (e.kind === 'can_tosser') {
    // CAN TOSSER (醉醺醺扔罐党): Rumpled Suit + Crooked Magenta Tie + Flushed Cheeks + Oversized 9% Tallboy Can!
    headTopY = -56;
    ctx.save();
    ctx.scale(faceX, 1);
    drawUprightLegs(ctx, stridePhase, speedRatio, '#252630', '#090A0D', 0.96);

    // Leaning-back drunken salaryman jacket + crooked fluttering magenta tie
    ctx.save();
    ctx.translate(0, -22);
    ctx.rotate(-0.1);
    drawTaperedJacket(
      ctx,
      25,
      20,
      23,
      e.dying ? COLORS.cyan : flash ? COLORS.white : '#3A2838',
      flash || e.dying ? null : '#583A52',
      '#FFFFFF'
    );
    if (!flash && !e.dying) {
      // Crooked magenta necktie + white collar V
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(-4, -10);
      ctx.lineTo(5, -10);
      ctx.lineTo(1, -2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = COLORS.magenta;
      ctx.strokeStyle = COLORS.black;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(7, 3);
      ctx.lineTo(2, 6);
      ctx.lineTo(-2, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // Head with crooked tie-headband + flushed pink drunk cheeks + raised 1.35x 9% Strong Zero tallboy can!
    drawAnimeHead(ctx, -1, -38, 9.6, flash ? COLORS.white : '#FAF7EE', '#18141E');
    if (!flash && !e.dying) {
      ctx.fillStyle = 'rgba(255, 46, 99, 0.55)';
      ctx.fillRect(1, -35, 5, 3);
      ctx.fillStyle = COLORS.magenta;
      ctx.fillRect(-10, -44, 19, 3.5);
    }
    // Raised pitching hand holding oversized 9% silver/magenta tallboy can!
    const cockBack = e.aiState === 'windup' ? -7 : 3;
    const raiseY = e.aiState === 'windup' ? -50 : -34;
    ctx.save();
    ctx.translate(10 + cockBack, raiseY);
    ctx.rotate(e.aiState === 'windup' ? -0.45 : 0.2);
    ctx.fillStyle = '#E8ECF4';
    ctx.strokeStyle = COLORS.black;
    ctx.lineWidth = 2.4;
    ctx.fillRect(-5, -10, 11, 20);
    ctx.strokeRect(-5, -10, 11, 20);
    ctx.fillStyle = COLORS.magenta;
    ctx.fillRect(-5, -4, 11, 8);
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(-3, -2, 7, 3);
    ctx.restore();
    ctx.restore();
  } else if (e.kind === 'megaphone_caller') {
    // MEGAPHONE CALLER (大喇叭催车党): High-Priority Backline Support w/ Red-White Hachimaki + Oversized Yellow Megaphone!
    headTopY = -58;
    ctx.save();
    ctx.scale(faceX, 1);
    drawUprightLegs(ctx, stridePhase, speedRatio, '#1C2230', '#090A0D', 0.96);

    // Sharp navy-gold salaryman blazer leaning slightly back as he shouts!
    ctx.save();
    ctx.translate(-1, -22);
    ctx.rotate(e.aiState === 'windup' ? -0.14 : 0.04);
    drawTaperedJacket(
      ctx,
      26,
      20,
      23,
      e.dying ? COLORS.cyan : flash ? COLORS.white : '#1E2A42',
      flash || e.dying ? null : '#314468',
      COLORS.yellow
    );
    if (!flash && !e.dying) {
      // Bright yellow shirt tie & white collar
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(-4, -11);
      ctx.lineTo(5, -11);
      ctx.lineTo(1, -2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = COLORS.yellow;
      ctx.fillRect(-1.5, -8, 4, 15);
    }
    ctx.restore();

    // Head + iconic white-red Japanese rally headband (`鉢巻`) with fluttering tails!
    drawAnimeHead(ctx, 0, -39, 9.8, flash ? COLORS.white : '#FAF7EE', '#111318');
    if (!flash && !e.dying) {
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = COLORS.black;
      ctx.lineWidth = 1.6;
      ctx.fillRect(-10, -45, 20, 4.5);
      ctx.strokeRect(-10, -45, 20, 4.5);
      ctx.fillStyle = COLORS.magenta;
      ctx.fillRect(-2, -45, 6, 4.5);
      // Fluttering headband tails behind head
      const tailWave = Math.sin(time * 18) * 3;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(-10, -44);
      ctx.lineTo(-22, -47 + tailWave);
      ctx.lineTo(-20, -41 + tailWave);
      ctx.lineTo(-10, -41);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // SIGNATURE PROP: Oversized 1.35x Yellow-Black Railway Megaphone (`メガホン`) held forward!
    const shoutLift = e.aiState === 'windup' ? -4 : 0;
    const shoutScale = e.aiState === 'windup' ? 1.12 + Math.sin(time * 36) * 0.08 : 1;
    ctx.save();
    ctx.translate(10, -34 + shoutLift);
    ctx.scale(shoutScale, shoutScale);
    ctx.fillStyle = flash ? COLORS.white : COLORS.yellow;
    ctx.strokeStyle = COLORS.black;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-2, -4);
    ctx.lineTo(19, -12);
    ctx.lineTo(19, 10);
    ctx.lineTo(-2, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Red rim & pistol grip handle
    ctx.fillStyle = COLORS.magenta;
    ctx.fillRect(15, -12, 4, 22);
    ctx.strokeRect(15, -12, 4, 22);
    ctx.fillStyle = '#181C24';
    ctx.fillRect(0, 3, 5, 9);
    ctx.strokeRect(0, 3, 5, 9);

    // Animated comic soundwave arcs blasting out of megaphone during windup!
    if (e.aiState === 'windup') {
      ctx.strokeStyle = COLORS.yellow;
      ctx.lineWidth = 2.6;
      for (let k = 0; k < 2; k++) {
        const rr = 9 + k * 7 + ((time * 45) % 6);
        ctx.beginPath();
        ctx.arc(20, -1, rr, -0.65, 0.65);
        ctx.stroke();
      }
    }
    ctx.restore();
    ctx.restore();
  } else if (e.kind === 'linked_drunks') {
    // LINKED DRUNKS (醉酒勾肩双人组): Twin arm-locked drunken salarymen dealing 2x damage -> Heavy turns into x2 Brawl-Ball!
    headTopY = -56;
    ctx.save();
    ctx.scale(faceX, 1);
    const sway = Math.sin(time * 7 + e.id) * 0.1;
    ctx.rotate(sway);
    const offsets = [-10, 10];
    for (let k = 0; k < 2; k++) {
      const ox = offsets[k];
      ctx.save();
      ctx.translate(ox, 0);
      drawUprightLegs(ctx, stridePhase + k * 1.4, speedRatio, '#222634', '#090A0D', 0.88);
      ctx.save();
      ctx.translate(0, -21);
      drawTaperedJacket(
        ctx,
        22,
        17,
        22,
        e.dying ? COLORS.cyan : flash ? COLORS.white : k === 0 ? '#313748' : '#4A3042',
        null,
        COLORS.magenta
      );
      ctx.fillStyle = k === 0 ? COLORS.magenta : COLORS.yellow;
      ctx.fillRect(-2, -9, 4, 14);
      ctx.restore();
      drawAnimeHead(ctx, 0, -37, 8.8, flash ? COLORS.white : '#FAF7EE', '#111318');
      if (!flash && !e.dying) {
        ctx.fillStyle = 'rgba(255, 46, 99, 0.58)';
        ctx.fillRect(-4, -35, 8, 3);
      }
      ctx.restore();
    }
    ctx.fillStyle = COLORS.magenta;
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2.4;
    ctx.fillRect(-13, -30, 26, 6);
    ctx.strokeRect(-13, -30, 26, 6);
    ctx.restore();
  } else if (e.kind === 'flash_streamer') {
    // FLASH STREAMER (站台打卡闪光党): Streetwear Hoodie + Tall Selfie Stick + Glowing Cyan Ring-Light!
    headTopY = -62;
    ctx.save();
    ctx.scale(faceX, 1);
    drawUprightLegs(ctx, stridePhase, speedRatio, '#1A1E2B', '#090A0D', 0.94);
    ctx.save();
    ctx.translate(0, -22);
    drawTaperedJacket(
      ctx,
      25,
      19,
      23,
      e.dying ? COLORS.cyan : flash ? COLORS.white : '#1E2538',
      flash || e.dying ? null : '#2E3B59',
      COLORS.cyan
    );
    ctx.fillStyle = COLORS.magenta;
    ctx.fillRect(-8, -5, 16, 4);
    ctx.restore();
    drawAnimeHead(ctx, 1, -38, 9.5, flash ? COLORS.white : '#FAF7EE', '#111318', COLORS.cyan);
    const lift = e.aiState === 'windup' ? -5 : 0;
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(6, -24);
    ctx.lineTo(22, -46 + lift);
    ctx.stroke();
    ctx.fillStyle = e.aiState === 'windup' ? COLORS.yellow : '#FFFFFF';
    ctx.strokeStyle = e.aiState === 'windup' ? COLORS.magenta : COLORS.cyan;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(23, -49 + lift, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(20, -52 + lift, 6, 7);
    ctx.restore();
  } else if (e.kind === 'grumpy_ojisan') {
    // GRUMPY OJISAN (红温怒鸣老登): Balding Crown + Throbbing Crimson Anger Vein 💢 + Raised Cane + Red-Hot Steam!
    headTopY = -58;
    ctx.save();
    ctx.scale(faceX, 1);
    drawUprightLegs(ctx, stridePhase, speedRatio, '#2E2A26', '#090A0D', 1.0);
    if (e.ojisanEnraged) {
      const pulse = Math.sin(time * 28) * 3;
      ctx.strokeStyle = COLORS.magenta;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(0, 2, e.r + 9 + pulse, (e.r + 9 + pulse) * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(0, -23);
    drawTaperedJacket(
      ctx,
      30,
      25,
      25,
      e.dying ? COLORS.cyan : flash ? COLORS.white : e.ojisanEnraged ? '#8A2034' : '#574B40',
      null,
      e.ojisanEnraged ? COLORS.yellow : '#FFFFFF'
    );
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-4, -12, 8, 10);
    ctx.fillStyle = COLORS.magenta;
    ctx.fillRect(-2, -10, 4, 15);
    ctx.restore();
    drawAnimeHead(ctx, 1, -40, 10.6, e.ojisanEnraged ? '#FF9EB0' : flash ? COLORS.white : '#FAF7EE', null);
    ctx.fillStyle = '#2B2D34';
    ctx.fillRect(-10, -43, 4, 6);
    ctx.fillRect(8, -43, 4, 6);
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -43);
    ctx.lineTo(9, -40);
    ctx.stroke();
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(3, -35, 6, 4);
    ctx.strokeStyle = COLORS.magenta;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-4, -49);
    ctx.lineTo(-1, -46);
    ctx.lineTo(-4, -43);
    ctx.moveTo(3, -49);
    ctx.lineTo(0, -46);
    ctx.lineTo(3, -43);
    ctx.stroke();
    ctx.save();
    ctx.translate(11, -30);
    ctx.rotate(e.aiState === 'windup' || e.ojisanEnraged ? -0.9 : 0.25);
    ctx.fillStyle = e.ojisanEnraged ? COLORS.yellow : '#C88D48';
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2.4;
    ctx.fillRect(-3, -24, 6, 28);
    ctx.strokeRect(-3, -24, 6, 28);
    ctx.restore();
    ctx.restore();
  } else if (e.kind === 'shoulder_checker') {
    // SHOULDER CHECKER (恶意撞肩怪人 · ぶつかり男): Dark Hunched Trenchcoat + Shady Cap + Sharp Yellow Shoulder-Ram Aura!
    headTopY = -56;
    ctx.save();
    ctx.scale(faceX, 1);
    drawUprightLegs(ctx, stridePhase * 1.2, speedRatio, '#141720', '#090A0D', 0.98);
    ctx.save();
    ctx.translate(2, -23);
    ctx.rotate(e.aiState === 'attack' ? 0.34 : 0.16);
    drawTaperedJacket(
      ctx,
      29,
      22,
      26,
      e.dying ? COLORS.cyan : flash ? COLORS.white : '#181C28',
      flash || e.dying ? null : '#2B3247',
      COLORS.yellow
    );
    ctx.fillStyle = COLORS.yellow;
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(8, -14);
    ctx.lineTo(19, -7);
    ctx.lineTo(10, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    drawAnimeHead(ctx, 4, -39, 9.6, flash ? COLORS.white : '#EDE8DC', '#090A0D', COLORS.yellow);
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(-7, -48, 22, 6);
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(6, -42, 6, 2.5);
    ctx.restore();
  } else if (e.kind === 'golden_dodger') {
    // GOLDEN FARE-DODGER (终电黄金逃票客): Glittering Gold Suit + Panic Sweat + Floating Golden Ticket Crown!
    headTopY = -62;
    ctx.save();
    // Glittering golden beacon aura under feet
    ctx.strokeStyle = COLORS.yellow;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 4, e.r + 7 + Math.sin(time * 20) * 3, (e.r + 7) * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.scale(faceX, 1);
    drawUprightLegs(ctx, stridePhase * 1.4, speedRatio + 0.5, '#E8B800', '#090A0D', 1.0);
    ctx.save();
    ctx.translate(0, -22);
    ctx.rotate(0.22);
    drawTaperedJacket(ctx, 26, 18, 24, flash ? '#FFFFFF' : COLORS.yellow, '#FFF4A3', '#FFFFFF');
    ctx.fillStyle = COLORS.magenta;
    ctx.fillRect(1, -10, 4, 16);
    ctx.restore();
    drawAnimeHead(ctx, 3, -38, 10, '#FFFDF2', '#FFD21E', '#FFFFFF');
    // Floating bobbing golden ticket icon above head
    const tkY = -58 + Math.sin(time * 14) * 3;
    ctx.fillStyle = COLORS.yellow;
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2.2;
    ctx.fillRect(-10, tkY, 20, 11);
    ctx.strokeRect(-10, tkY, 20, 11);
    ctx.fillStyle = COLORS.magenta;
    ctx.fillRect(-10, tkY, 5, 11);
    ctx.restore();
  } else {
    // PHONE WALKER (低头刷手机党): Slouched Manga Hoodie + Gloom Lines (|||) + Reflecting Glasses + Cyan Screen!
    headTopY = -52;
    ctx.save();
    ctx.scale(faceX, 1);
    drawUprightLegs(ctx, stridePhase, speedRatio, '#252832', '#090A0D', 0.96);

    // Slouched oversized manga hoodie with hood fold, drawstrings & G-pen hatching
    ctx.save();
    ctx.translate(0, -21);
    ctx.rotate(0.16);
    drawTaperedJacket(
      ctx,
      26,
      20,
      23,
      e.dying ? COLORS.cyan : flash ? COLORS.white : '#B8BDC8',
      flash || e.dying ? null : '#E2E5EC',
      '#FFFFFF'
    );
    if (!flash && !e.dying) {
      drawInkHatching(ctx, -12, -9, 11, 20, 4.2, 'rgba(9, 10, 13, 0.35)', 1.0);
      // Draped hood ridge behind neck + dangling hood strings
      ctx.fillStyle = '#9EA4B2';
      ctx.strokeStyle = COLORS.black;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(-6, -11, 7, 4.5, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(4, -9);
      ctx.lineTo(5, 0);
      ctx.moveTo(7, -9);
      ctx.lineTo(8, -1);
      ctx.stroke();
    }
    ctx.restore();

    // Tilted head + classic manga vertical gloom lines (|||) + square smartphone-lit glasses!
    drawAnimeHead(ctx, 5, -36, 9.8, flash ? COLORS.white : '#FAF7EE', '#111318');
    // Manga gloom lines (|||) over forehead
    ctx.strokeStyle = COLORS.black;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(1, -43);
    ctx.lineTo(1, -37);
    ctx.moveTo(4, -43);
    ctx.lineTo(4, -37);
    ctx.moveTo(7, -43);
    ctx.lineTo(7, -37);
    ctx.stroke();
    // Square glasses glowing cyan from screen reflection
    ctx.fillStyle = flash ? COLORS.white : COLORS.cyan;
    ctx.fillRect(6, -37, 6, 4.2);
    ctx.strokeStyle = COLORS.black;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(6, -37, 6, 4.2);

    if (!flash && !e.dying) {
      ctx.fillStyle = 'rgba(0, 209, 255, 0.38)';
      ctx.beginPath();
      ctx.moveTo(15, -25);
      ctx.lineTo(15, -16);
      ctx.lineTo(2, -29);
      ctx.lineTo(9, -41);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = flash ? COLORS.white : COLORS.cyan;
    ctx.fillRect(12, -27, 8, 14);
    ctx.strokeRect(12, -27, 8, 14);
    ctx.fillStyle = COLORS.white;
    ctx.fillRect(14, -25, 3.8, 5.5);
    ctx.restore();
  }

  // Megaphone Caller Rally Buff visual indicator (flashing crimson-gold speed aura!)
  if ((e.rallyBuffTimer || 0) > 0 && !e.dying) {
    const pulse = Math.sin(time * 22) * 3;
    ctx.strokeStyle = COLORS.yellow;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(0, 2, e.r + 7 + pulse * 0.5, (e.r + 7 + pulse * 0.5) * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = COLORS.yellow;
    ctx.strokeStyle = COLORS.black;
    ctx.lineWidth = 2;
    ctx.font = '900 10px sans-serif';
    ctx.textAlign = 'center';
    const chevY = -44 + ((time * 28) % 10) * -1;
    ctx.strokeText('▲', e.r + 6, chevY);
    ctx.fillText('▲', e.r + 6, chevY);
  }

  // Super Parry Bowling Ball glowing aura
  if (e.parried && e.launched) {
    ctx.strokeStyle = COLORS.yellow;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, -18, e.r + T.PARRY_BOWLING_EXTRA_R * 0.62, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Danger flash border during attack
  if (e.aiState === 'attack' && !e.isBoss) {
    ctx.strokeStyle = COLORS.magenta;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -18, e.r + 5, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();

  // Layer 5 foreground soft-physics red tie for Drunk Chief Mid-Boss only
  if (e.kind === 'boss_drunk_chief' && vfx) {
    drawSoftRibbon(ctx, vfx.midBossTie, COLORS.magenta, COLORS.yellow, 5);
  }

  // Boss callouts or regular enemy HP pips above upright head (skip on ambient Title Screen actors!)
  if (e.isAmbient) return;
  if (e.isBoss) {
    if (e.isUmbrellaBoss) {
      if (e.stunTimer > 0) {
        ctx.fillStyle = COLORS.cyan;
        ctx.strokeStyle = COLORS.black;
        ctx.lineWidth = 3;
        ctx.font = '900 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeText('☂ 破伞晕眩!! 快推进右侧车门 ▶', e.x, drawY + headTopY - 12);
        ctx.fillText('☂ 破伞晕眩!! 快推进右侧车门 ▶', e.x, drawY + headTopY - 12);
      } else if (e.umbrellaGuardActive) {
        ctx.fillStyle = COLORS.yellow;
        ctx.strokeStyle = COLORS.black;
        ctx.lineWidth = 3;
        ctx.font = '900 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeText('☂ 伞盾格挡 · 绕背或蓄力重推破防!', e.x, drawY + headTopY - 12);
        ctx.fillText('☂ 伞盾格挡 · 绕背或蓄力重推破防!', e.x, drawY + headTopY - 12);
      }
    } else if (e.isChampagneBoss) {
      if (e.armor <= 0) {
        ctx.fillStyle = COLORS.cyan;
        ctx.strokeStyle = COLORS.black;
        ctx.lineWidth = 3;
        ctx.font = '900 13.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeText('★ 香槟塔碎裂!! 推进左/右车门 ◀▶', e.x, drawY + headTopY - 14);
        ctx.fillText('★ 香槟塔碎裂!! 推进左/右车门 ◀▶', e.x, drawY + headTopY - 14);
      } else {
        ctx.fillStyle = COLORS.yellow;
        ctx.strokeStyle = COLORS.black;
        ctx.lineWidth = 3;
        ctx.font = '900 12px sans-serif';
        ctx.textAlign = 'center';
        const tierCnt = Math.ceil(e.armor / 3);
        ctx.strokeText(`★ 香槟塔 ${tierCnt}层 (${e.armor}) · 重推/弹反破甲!`, e.x, drawY + headTopY - 12);
        ctx.fillText(`★ 香槟塔 ${tierCnt}层 (${e.armor}) · 重推/弹反破甲!`, e.x, drawY + headTopY - 12);
      }
    } else if (e.isMidBoss) {
      if (e.stunTimer > 0) {
        ctx.fillStyle = COLORS.cyan;
        ctx.strokeStyle = COLORS.black;
        ctx.lineWidth = 3;
        ctx.font = '900 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeText('醉醒晕眩!! 快推进右侧车门 ▶', e.x, drawY + headTopY - 12);
        ctx.fillText('醉醒晕眩!! 快推进右侧车门 ▶', e.x, drawY + headTopY - 12);
      }
    } else if (e.armor <= 0) {
      ctx.fillStyle = COLORS.cyan;
      ctx.strokeStyle = COLORS.black;
      ctx.lineWidth = 3;
      ctx.font = '900 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeText('破甲虚弱!! 狠推进右侧车门 ▶', e.x, drawY + headTopY - 14);
      ctx.fillText('破甲虚弱!! 狠推进右侧车门 ▶', e.x, drawY + headTopY - 14);
    }
    return;
  }

  const pipW = 9;
  const pipGap = 2.5;
  const totalW = e.maxHp * pipW + (e.maxHp - 1) * pipGap;
  const startX = e.x - totalW * 0.5;
  const pipY = drawY + headTopY - 11;
  for (let i = 0; i < e.maxHp; i++) {
    ctx.fillStyle = i < e.hp ? COLORS.magenta : nightMode ? '#2B3146' : '#181E2E';
    ctx.fillRect(startX + i * (pipW + pipGap), pipY, pipW, 4.5);
    ctx.strokeStyle = nightMode ? '#FAF8F2' : COLORS.black;
    ctx.lineWidth = nightMode ? 1.5 : 1.4;
    ctx.strokeRect(startX + i * (pipW + pipGap), pipY, pipW, 4.5);
  }

  // Hilarious manga charred-afro puff after blocking a hit as Live Human Shield!
  if ((e.charredTimer || 0) > 0) {
    ctx.save();
    ctx.fillStyle = '#15171D';
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2;
    for (let k = 0; k < 5; k++) {
      const ang = (k / 5) * Math.PI * 2 + time * 8;
      ctx.beginPath();
      ctx.arc(e.x + Math.cos(ang) * 9, drawY + headTopY + 6 + Math.sin(ang) * 7, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(e.x - 5, drawY + headTopY + 5, 3, 3);
    ctx.fillRect(e.x + 2, drawY + headTopY + 5, 3, 3);
    ctx.restore();
  }

  if (e.grabbed) {
    ctx.fillStyle = COLORS.cyan;
    ctx.strokeStyle = COLORS.black;
    ctx.lineWidth = 3;
    ctx.font = '900 12.5px sans-serif';
    ctx.textAlign = 'center';
    const ballTag = (e.ballCount || 1) >= 3 ? `×${e.ballCount}巨球! 放我下来!! [甩飞暴扣]` : '拎起·肉盾! [左/右键 甩飞]';
    ctx.strokeText(ballTag, e.x, pipY - 6);
    ctx.fillText(ballTag, e.x, pipY - 6);
  } else if (isGrabPreview) {
    ctx.fillStyle = COLORS.yellow;
    ctx.strokeStyle = COLORS.black;
    ctx.lineWidth = 3;
    ctx.font = '900 12.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeText('▶ 右键拎起 ◀', e.x, pipY - 6);
    ctx.fillText('▶ 右键拎起 ◀', e.x, pipY - 6);
  } else if (e.stunTimer > 0) {
    ctx.fillStyle = COLORS.yellow;
    ctx.strokeStyle = COLORS.black;
    ctx.lineWidth = 2.5;
    ctx.font = '900 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeText('晕眩', e.x, pipY - 5);
    ctx.fillText('晕眩', e.x, pipY - 5);
  }
}

function drawLockCorners(ctx, pad, arm) {
  ctx.beginPath();
  ctx.moveTo(-pad, -pad + arm);
  ctx.lineTo(-pad, -pad);
  ctx.lineTo(-pad + arm, -pad);
  ctx.moveTo(pad - arm, -pad);
  ctx.lineTo(pad, -pad);
  ctx.lineTo(pad, -pad + arm);
  ctx.moveTo(pad, pad - arm);
  ctx.lineTo(pad, pad);
  ctx.lineTo(pad - arm, pad);
  ctx.moveTo(-pad + arm, pad);
  ctx.lineTo(-pad, pad);
  ctx.lineTo(-pad, pad - arm);
  ctx.stroke();
}

// Helper: Upright 3/4 Shonen Jump Manga Protagonist (Station Attendant — NO egg oval, crisp flowing coat & fierce anime eyes!)
function drawStationAttendantStandee(ctx, p, time, state, vfx) {
  const drawY = p.y - p.z;
  const stridePhase = (vfx && vfx.stridePhases.get('player')) || 0;
  const speedRatio = clamp(Math.hypot(p.vx, p.vy) / 220, 0, 1.3);
  const faceX = p.aimX < -0.05 ? -1 : 1;
  const bob = Math.abs(Math.sin(stridePhase)) * Math.min(1, speedRatio) * 4.5;
  const hurt = p.hurtFlashTimer > 0;
  const fizzOn = p.demoOverdriveTimer > 0;
  const colorRush = Boolean(state && state.colorRushTimer > 0);
  const nightMode = isNightBranch(state);
  const skinId = (state && state.equippedSkin) || 'default';
  const isUmbrellaSkin = skinId === 'umbrella_coat';
  const isNightKingSkin = skinId === 'night_king';
  const isOnsenSkin = skinId === 'onsen_haori';
  const isGodExSkin = skinId === 'god_ex_gloves';

  // Layer 1: Ground shadow (Daylight: cast ink shadow; Night Branch: clean subtle Cyan grounding ring!)
  if (nightMode) {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 209, 255, 0.12)';
    ctx.strokeStyle = 'rgba(0, 209, 255, 0.78)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 3, p.r * 1.18, p.r * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else {
    ctx.fillStyle = 'rgba(9, 10, 13, 0.36)';
    ctx.beginPath();
    ctx.ellipse(p.x + 4, p.y + 4, p.r * 1.16, p.r * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Blazing Promare neon ground energy ring ONLY during 200% Color Clash!
  if (colorRush) {
    ctx.save();
    ctx.strokeStyle = Math.floor(time * 24) % 2 === 0 ? COLORS.cyan : COLORS.magenta;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 2, p.r + 9 + Math.sin(time * 22) * 2.5, (p.r + 5) * 0.48, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Layer 5: 4-point soft-physics lanyard / sash tail tailored to the equipped bespoke outfit!
  if (vfx && vfx.playerRibbon.length > 1) {
    const ribMain = colorRush
      ? COLORS.cyan
      : isUmbrellaSkin
      ? '#0E4C6E'
      : isNightKingSkin
      ? '#FAF8F2'
      : isOnsenSkin
      ? '#C8372D'
      : isGodExSkin
      ? '#C81D45'
      : nightMode
      ? '#FAF8F2'
      : '#090A0D';
    const ribTrim = colorRush
      ? COLORS.magenta
      : isUmbrellaSkin
      ? '#00D1FF'
      : isNightKingSkin
      ? COLORS.yellow
      : isOnsenSkin
      ? COLORS.yellow
      : isGodExSkin
      ? COLORS.yellow
      : nightMode
      ? COLORS.cyan
      : COLORS.yellow;
    drawSoftRibbon(ctx, vfx.playerRibbon, ribMain, ribTrim, colorRush ? 7.5 : isGodExSkin ? 7 : 6);
  }

  ctx.save();
  ctx.translate(p.x, drawY - bob);
  ctx.scale(p.squashX * 1.14, p.squashY * 1.14);

  // Subtle forward combat lean when dashing or lunging
  const lean =
    p.action === 'dash'
      ? faceX * 0.24
      : p.action === 'light' || p.action === 'heavy'
      ? p.phase === 'active'
        ? faceX * 0.18
        : -faceX * 0.1
      : p.isChargingVisual
      ? -faceX * 0.14
      : faceX * Math.min(0.1, speedRatio * 0.08);
  ctx.rotate(lean);

  // Upright body flipped left/right cleanly
  ctx.save();
  ctx.scale(faceX, 1);

  // Dynamic fluttering coat tail / rain cape / tuxedo tails / haori hem / crimson dress cape!
  // (Keep bespoke skin colors 100% intact during 200% Color Clash — only energize the outline!)
  const coatFlap = Math.sin(time * 16 + stridePhase) * (3 + speedRatio * 4.5);
  const tailFill = hurt
    ? COLORS.magenta
    : isUmbrellaSkin
    ? '#0F4D6E'
    : isNightKingSkin
    ? '#FAF8F2'
    : isOnsenSkin
    ? '#96222E'
    : isGodExSkin
    ? '#B8163C'
    : colorRush
    ? '#121D3A'
    : nightMode
    ? '#F2EFE6'
    : '#111319';
  ctx.fillStyle = tailFill;
  ctx.strokeStyle = colorRush ? COLORS.cyan : COLORS.black;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  if (isUmbrellaSkin || isGodExSkin) {
    // Sweeping full rain-trench / crimson dress cape flowing far behind!
    ctx.moveTo(-6, -24);
    ctx.lineTo(-24 - speedRatio * 6, -1 + coatFlap * 0.6);
    ctx.lineTo(-10, 3 + coatFlap * 0.35);
    ctx.lineTo(4, -7);
  } else if (isNightKingSkin) {
    // Sharp split white-gold tuxedo swallowtails!
    ctx.moveTo(-7, -18);
    ctx.lineTo(-22 - speedRatio * 5, 1 + coatFlap * 0.5);
    ctx.lineTo(-11, -6 + coatFlap * 0.25);
    ctx.lineTo(-16 - speedRatio * 4, 4 + coatFlap * 0.4);
    ctx.lineTo(3, -8);
  } else if (isOnsenSkin) {
    // Flared traditional Haori kimono back hem!
    ctx.moveTo(-8, -22);
    ctx.lineTo(-21 - speedRatio * 4, -3 + coatFlap * 0.45);
    ctx.lineTo(-4, -1 + coatFlap * 0.2);
    ctx.lineTo(5, -9);
  } else {
    ctx.moveTo(-7, -18);
    ctx.lineTo(-19 - speedRatio * 5, -2 + coatFlap * 0.5);
    ctx.lineTo(-7, -5 + coatFlap * 0.25);
    ctx.lineTo(-12 - speedRatio * 3, 2);
    ctx.lineTo(3, -8);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Bespoke fold/trim highlight line on coat tail
  ctx.strokeStyle = colorRush
    ? COLORS.yellow
    : isUmbrellaSkin
    ? '#00D1FF'
    : isNightKingSkin || isGodExSkin || isOnsenSkin
    ? COLORS.yellow
    : nightMode
    ? 'rgba(9, 10, 13, 0.55)'
    : 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = isNightKingSkin || isGodExSkin ? 2.2 : 1.6;
  ctx.beginPath();
  ctx.moveTo(-9, -15);
  ctx.lineTo(-16 - speedRatio * 3, -2 + coatFlap * 0.35);
  ctx.stroke();

  // Layer 2: Bespoke Trousers & Footwear per Outfit!
  const pantsCol = isUmbrellaSkin
    ? '#0D2638'
    : isNightKingSkin
    ? '#14151D'
    : isOnsenSkin
    ? '#1B2D48'
    : isGodExSkin
    ? '#121218'
    : '#171920';
  const shoeCol = isUmbrellaSkin
    ? '#00A8D6'
    : isNightKingSkin
    ? '#FAF8F2'
    : isOnsenSkin
    ? '#C98A4B'
    : isGodExSkin
    ? '#C81D45'
    : '#07080B';
  drawUprightLegs(ctx, stridePhase, speedRatio, pantsCol, shoeCol, 1.06);

  // Layer 3: FULL BESPOKE OUTFIT TORSO (real clothing swap — NOT a sticker on default!)
  ctx.save();
  ctx.translate(0, -23);
  if (isUmbrellaSkin) {
    // 1. 晴天 · 巨伞青衣: Deep Teal Waterproof Trench Coat + Layered Rain Cape Shoulders + Cyan Trim!
    drawTaperedJacket(
      ctx,
      33,
      23,
      28,
      hurt ? COLORS.magenta : '#0E425E',
      hurt ? null : colorRush ? '#29A8D6' : '#1B688C',
      colorRush ? COLORS.yellow : '#00D1FF'
    );
    // Double-layered rain-cape shoulder mantle
    ctx.fillStyle = '#092B3E';
    ctx.strokeStyle = COLORS.black;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-17, -13);
    ctx.lineTo(17, -13);
    ctx.lineTo(20, -2);
    ctx.lineTo(0, 2);
    ctx.lineTo(-20, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Waterproof high zip collar + glowing cyan storm stripes
    ctx.strokeStyle = '#00D1FF';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-18, -3);
    ctx.lineTo(0, 1);
    ctx.lineTo(18, -3);
    ctx.moveTo(0, -12);
    ctx.lineTo(0, 13);
    ctx.stroke();
    // Trench belt + silver buckle
    ctx.fillStyle = '#071B26';
    ctx.fillRect(-12, 7, 24, 4.5);
    ctx.fillStyle = '#7CF3FF';
    ctx.fillRect(-3, 7.5, 6, 3.5);
  } else if (isNightKingSkin) {
    // 2. 歌舞伎 · 夜王黑金装: Crisp Pure-White Tuxedo + Wide Gold Silk Lapels + Black Shirt + Crimson Rose Pin!
    drawTaperedJacket(
      ctx,
      32,
      20,
      27,
      hurt ? COLORS.magenta : '#FAF8F2',
      hurt ? null : colorRush ? '#FFF4C2' : '#E4E0D4',
      colorRush ? COLORS.yellow : '#090A0D'
    );
    // Jet-black inner V-shirt + dazzling gold shawl lapels
    ctx.fillStyle = '#0B0E14';
    ctx.beginPath();
    ctx.moveTo(-9, -13);
    ctx.lineTo(9, -13);
    ctx.lineTo(0, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.yellow;
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-13, -13);
    ctx.lineTo(-6, -13);
    ctx.lineTo(0, 7);
    ctx.lineTo(-6, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(13, -13);
    ctx.lineTo(6, -13);
    ctx.lineTo(0, 7);
    ctx.lineTo(6, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Gold chain & crimson Kabukicho rose lapel pin!
    ctx.strokeStyle = COLORS.yellow;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-5, -5);
    ctx.quadraticCurveTo(0, 1, 5, -5);
    ctx.stroke();
    ctx.fillStyle = COLORS.magenta;
    ctx.beginPath();
    ctx.arc(-9, -4, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  } else if (isOnsenSkin) {
    // 3. 秘汤 · 温泉羽织: Vermilion-Crimson Traditional Haori Kimono + White Cross-Collar + Gold Obi + Wave Hem!
    ctx.fillStyle = hurt ? COLORS.magenta : '#9E2330';
    ctx.strokeStyle = colorRush ? COLORS.yellow : '#090A0D';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-16, -13);
    ctx.lineTo(16, -13);
    ctx.lineTo(19, 14);
    ctx.lineTo(-19, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Crisp snow-white inner yukata cross-collar (V-wrap)
    ctx.fillStyle = '#FAF8F2';
    ctx.beginPath();
    ctx.moveTo(-10, -13);
    ctx.lineTo(10, -13);
    ctx.lineTo(1, 3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-8, -13);
    ctx.lineTo(2, 1);
    ctx.moveTo(8, -13);
    ctx.lineTo(-2, -1);
    ctx.stroke();
    // Wide Gold-and-Black Traditional Obi Sash!
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(-17, 2, 34, 8);
    ctx.strokeRect(-17, 2, 34, 8);
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(-5, 3, 10, 6);
    // Subtle white ukiyo-e wave crest accent along lower hem
    ctx.strokeStyle = '#FAF8F2';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(-8, 13, 5, Math.PI, 0);
    ctx.arc(4, 13, 5, Math.PI, 0);
    ctx.stroke();
  } else if (isGodExSkin) {
    // 4. 神罚 · 赤金特级礼服: Obsidian-Black Imperial Dress Uniform + Wide Gold Tassel Epaulets + Crimson Sash & Double Gold Buttons!
    drawTaperedJacket(
      ctx,
      33,
      20,
      28,
      hurt ? COLORS.magenta : '#0A0A10',
      hurt ? null : colorRush ? '#4A1628' : '#22121A',
      colorRush ? COLORS.magenta : COLORS.yellow
    );
    // Diagonal Crimson-Gold Ceremonial Sash across chest
    ctx.strokeStyle = COLORS.magenta;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-13, -12);
    ctx.lineTo(11, 12);
    ctx.stroke();
    // Wide Imperial Gold Epaulets + Double-Breasted Gold Dress Buttons
    ctx.fillStyle = COLORS.yellow;
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 1.6;
    ctx.fillRect(-17, -14, 9, 4.5);
    ctx.strokeRect(-17, -14, 9, 4.5);
    ctx.fillRect(8, -14, 9, 4.5);
    ctx.strokeRect(8, -14, 9, 4.5);
    ctx.fillStyle = '#FAF8F2';
    ctx.beginPath();
    ctx.moveTo(-6, -13);
    ctx.lineTo(8, -13);
    ctx.lineTo(1, 1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.magenta;
    ctx.fillRect(-0.5, -11, 4, 17);
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(-10, 8, 20, 4.5);
    ctx.fillRect(-8, -6, 3.2, 3.2);
    ctx.fillRect(-8, 1, 3.2, 3.2);
    ctx.fillRect(6, -6, 3.2, 3.2);
    ctx.fillRect(6, 1, 3.2, 3.2);
  } else {
    // Default: Classic Railway Attendant Uniform (auto-flips to Film-Negative Snow-White on Shinjuku Night Branch!)
    drawTaperedJacket(
      ctx,
      31,
      19,
      27,
      hurt ? COLORS.magenta : colorRush ? '#10214A' : '#090A0D',
      hurt ? null : colorRush ? '#204999' : '#181B22',
      colorRush ? COLORS.cyan : '#FFFFFF'
    );
    ctx.strokeStyle = colorRush ? COLORS.yellow : nightMode ? '#090A0D' : '#FFFFFF';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-12, -8);
    ctx.lineTo(-5, 6);
    ctx.lineTo(-9, 8);
    ctx.moveTo(11, -6);
    ctx.lineTo(6, 7);
    ctx.stroke();
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(-14, -13, 6, 3);
    ctx.fillRect(8, -13, 6, 3);
    ctx.fillStyle = nightMode && !colorRush ? '#090A0D' : '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(-6, -13);
    ctx.lineTo(9, -13);
    ctx.lineTo(2, 1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = colorRush ? COLORS.magenta : COLORS.cyan;
    ctx.fillRect(0, -11, 4.2, 17);
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(-10, 9, 20, 4);
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(-2, 9.5, 5, 3);
    ctx.fillRect(-7, -6, 3, 3);
    ctx.fillRect(-7, 1, 3, 3);
    ctx.fillRect(6, -6, 3, 3);
    ctx.fillRect(6, 1, 3, 3);
  }
  ctx.restore();

  // Sharp angular manga jawline & fierce gleaming eyes peeking under pitch-black cap shadow!
  drawAnimeHead(ctx, 1, -39, 10.2, hurt ? COLORS.magenta : '#FAF7EE', null);
  ctx.fillStyle = '#0A0B0F';
  ctx.beginPath();
  ctx.moveTo(-9, -44);
  ctx.lineTo(11, -44);
  ctx.lineTo(9, -37.5);
  ctx.lineTo(-8, -38.5);
  ctx.closePath();
  ctx.fill();
  // Bespoke eye glint color (restrained, zero screen glare!)
  ctx.fillStyle = colorRush ? COLORS.yellow : isGodExSkin ? COLORS.magenta : '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(2, -40.5);
  ctx.lineTo(9, -41.5);
  ctx.lineTo(7.5, -38.5);
  ctx.lineTo(2.5, -39);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = colorRush
    ? COLORS.magenta
    : isGodExSkin
    ? COLORS.yellow
    : isNightKingSkin
    ? COLORS.yellow
    : COLORS.cyan;
  ctx.fillRect(5.2, -40.8, 2.2, 2);

  // Bespoke Headwear per Outfit!
  ctx.strokeStyle = COLORS.black;
  ctx.lineWidth = 2.5;
  const capTopFill = hurt
    ? COLORS.magenta
    : isUmbrellaSkin
    ? '#0F4D6E'
    : isNightKingSkin
    ? '#111319'
    : isGodExSkin
    ? '#141219'
    : '#FFFFFF';
  const capBandFill = isUmbrellaSkin
    ? '#071E2B'
    : isNightKingSkin
    ? '#24180A'
    : isGodExSkin
    ? '#B8163C'
    : '#111319';
  const capRimFill = isUmbrellaSkin ? COLORS.cyan : COLORS.yellow;

  ctx.fillStyle = capTopFill;
  ctx.beginPath();
  ctx.moveTo(-13, -44);
  ctx.lineTo(-10, -55);
  ctx.lineTo(15, -52);
  ctx.lineTo(13, -44);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = isNightKingSkin || isGodExSkin ? 'rgba(255, 210, 30, 0.45)' : 'rgba(9, 10, 13, 0.35)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-7, -51);
  ctx.lineTo(10, -49);
  ctx.stroke();

  ctx.fillStyle = capBandFill;
  ctx.fillRect(-12, -47, 25, 4.2);
  ctx.fillStyle = capRimFill;
  ctx.fillRect(-12, -44.2, 25, 2.5);
  ctx.fillStyle = COLORS.black;
  ctx.beginPath();
  ctx.moveTo(3, -43);
  ctx.lineTo(21, -39.5);
  ctx.lineTo(11, -37);
  ctx.lineTo(-3, -40.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = isUmbrellaSkin ? COLORS.cyan : '#FFFFFF';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(8, -41.5);
  ctx.lineTo(15, -40);
  ctx.stroke();
  ctx.fillStyle = isUmbrellaSkin ? COLORS.cyan : COLORS.yellow;
  ctx.fillRect(4, -52, 5.5, 5);
  ctx.strokeStyle = COLORS.black;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(4, -52, 5.5, 5);

  // Onsen Haori iconic neatly folded white hot-spring towel balanced right on top of the white cap!
  if (isOnsenSkin) {
    ctx.fillStyle = '#FAF8F2';
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2;
    ctx.fillRect(-7, -59, 16, 6);
    ctx.strokeRect(-7, -59, 16, 6);
    ctx.fillStyle = '#C8372D';
    ctx.fillRect(-7, -56.5, 16, 2);
  }

  ctx.restore(); // end flipX so blocky white pusher gloves aim freely in full 360 degrees!

  // Layer 4: Iconic 1.4x Blocky Anime White Station Pusher Gloves aiming along 360° cursor vector!
  const aimX = p.aimX;
  const aimY = p.aimY;
  const aimAng = Math.atan2(aimY, aimX);
  const perpX = -aimY;
  const perpY = aimX;

  let leftFwd = 14;
  let rightFwd = 14;
  let spread = 13;
  let liftY = -21;

  if (p.action === 'grab_hold') {
    leftFwd = 16;
    rightFwd = 16;
    spread = 16;
    liftY = -31;
  } else if (p.action === 'parry' && p.phase === 'active') {
    leftFwd = 19;
    rightFwd = 19;
    spread = 5;
  } else if (p.action === 'light') {
    if (p.phase === 'active') {
      if (p.comboStep === 0) {
        rightFwd = 30;
        leftFwd = 3;
      } else if (p.comboStep === 1) {
        leftFwd = 30;
        rightFwd = 3;
      } else {
        leftFwd = 32;
        rightFwd = 32;
      }
    } else {
      leftFwd = 2;
      rightFwd = 2;
    }
  } else if (p.action === 'heavy') {
    leftFwd = p.phase === 'active' ? 35 : 1;
    rightFwd = p.phase === 'active' ? 35 : 1;
  } else if (p.isChargingVisual) {
    leftFwd = 0;
    rightFwd = 0;
    spread = 17;
  } else {
    const sw = Math.sin(stridePhase) * Math.min(1, speedRatio) * 5.5;
    leftFwd = 13 + sw;
    rightFwd = 13 - sw;
  }

  const gloveFill = colorRush
    ? Math.floor(time * 22) % 2 === 0
      ? COLORS.yellow
      : COLORS.cyan
    : fizzOn && Math.floor(time * 18) % 2 === 0
    ? COLORS.yellow
    : '#FFFFFF';
  const gloveStroke = colorRush
    ? COLORS.magenta
    : fizzOn
    ? COLORS.magenta
    : isGodExSkin
    ? COLORS.yellow
    : isUmbrellaSkin
    ? '#00A8D6'
    : COLORS.black;
  const gloveLW = colorRush ? 3.2 : fizzOn ? 3.0 : isGodExSkin ? 3.0 : 2.5;

  const lx = aimX * leftFwd - perpX * spread;
  const ly = liftY + aimY * leftFwd * 0.72 - perpY * spread * 0.72;
  const rx = aimX * rightFwd + perpX * spread;
  const ry = liftY + aimY * rightFwd * 0.72 + perpY * spread * 0.72;

  // Bespoke sleeves connecting shoulders to cuffed pusher gloves (preserve skin color in Color Clash!)
  const sleeveFill = hurt
    ? COLORS.magenta
    : isUmbrellaSkin
    ? '#0F4D6E'
    : isNightKingSkin
    ? '#FAF8F2'
    : isOnsenSkin
    ? '#9E2330'
    : isGodExSkin
    ? '#161118'
    : colorRush
    ? COLORS.cyan
    : '#1C2029';
  ctx.strokeStyle = COLORS.black;
  ctx.lineWidth = isOnsenSkin ? 10 : 7.5;
  ctx.beginPath();
  ctx.moveTo(-perpX * 9, -23);
  ctx.lineTo(lx, ly);
  ctx.moveTo(perpX * 9, -23);
  ctx.lineTo(rx, ry);
  ctx.stroke();
  ctx.strokeStyle = sleeveFill;
  ctx.lineWidth = isOnsenSkin ? 6.2 : 4;
  ctx.stroke();

  drawAnimeGlove(ctx, lx, ly, aimAng, gloveFill, gloveStroke, gloveLW, 1.0);
  drawAnimeGlove(ctx, rx, ry, aimAng, gloveFill, gloveStroke, gloveLW, 1.0);

  ctx.restore();
}

function drawPlayer(ctx, p, time, state, vfx) {
  const drawY = p.y - p.z;

  // Charge feedback arc on ground around player (respects rapid_charge perk!)
  if (p.isChargingVisual) {
    const rapid = state && state.perks.has('rapid_charge');
    const cMin = rapid ? T.RAPID_CHARGE_MIN_SEC : T.CHARGE_MIN_SEC;
    const cFull = rapid ? T.RAPID_CHARGE_FULL_SEC : T.CHARGE_FULL_SEC;
    const ratio = clamp(p.chargeHoldTimer / cFull, 0, 1);
    const ready = p.chargeHoldTimer >= cMin;
    const full = p.chargeHoldTimer >= cFull;
    const angle = Math.atan2(p.aimY, p.aimX);

    ctx.save();
    ctx.translate(p.x, drawY - 16);
    ctx.strokeStyle = full ? COLORS.yellow : ready ? COLORS.cyan : COLORS.white;
    ctx.lineWidth = full ? 5.5 : 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, p.r + 14, angle - Math.PI * ratio, angle + Math.PI * ratio);
    ctx.stroke();

    ctx.rotate(angle);
    ctx.fillStyle = full ? COLORS.yellow : ready ? COLORS.cyan : COLORS.white;
    ctx.beginPath();
    ctx.moveTo(p.r + 25, 0);
    ctx.lineTo(p.r + 14, -8);
    ctx.lineTo(p.r + 14, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Active parry octagon/circle shield (respects white_gloves radius!)
  if (p.action === 'parry' && p.phase === 'active') {
    const parryR = state && state.perks.has('white_gloves') ? T.PARRY_RADIUS + 22 : T.PARRY_RADIUS;
    ctx.save();
    ctx.translate(p.x, drawY - 16);
    ctx.strokeStyle = p.parrySuccessFlag ? COLORS.yellow : COLORS.cyan;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, parryR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = p.parrySuccessFlag ? 'rgba(255, 210, 30, 0.22)' : 'rgba(0, 209, 255, 0.16)';
    ctx.beginPath();
    ctx.arc(0, 0, parryR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Invulnerability blink
  const blinkSkip = p.iframeTimer > 0 && p.action !== 'dash' && Math.floor(time * 28) % 2 === 0;
  if (blinkSkip) return;

  drawStationAttendantStandee(ctx, p, time, state, vfx);

  // Perk visual: 铁道铁肩撞 hyper-armor ramming chevron ahead of player during Dash!
  if (p.action === 'dash' && state.perks.has('iron_collar')) {
    const ang = Math.atan2(p.actionDirY, p.actionDirX);
    ctx.save();
    ctx.translate(p.x, drawY - 14);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(40, 0);
    ctx.lineTo(12, -26);
    ctx.lineTo(20, 0);
    ctx.lineTo(12, 26);
    ctx.closePath();
    ctx.fillStyle = COLORS.yellow;
    ctx.fill();
    ctx.strokeStyle = COLORS.black;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  // Show loaded 拆迁过载 Fizz-Glove charge badge above player head when charges > 0!
  if ((p.demoOverdriveCharges || 0) > 0) {
    ctx.save();
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(p.x - 24, drawY - 76, 48, 17);
    ctx.strokeStyle = COLORS.yellow;
    ctx.lineWidth = 1.8;
    ctx.strokeRect(p.x - 24, drawY - 76, 48, 17);
    ctx.fillStyle = COLORS.yellow;
    ctx.font = '900 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`爆×${p.demoOverdriveCharges}`, p.x, drawY - 64);
    ctx.restore();
  }

  // Subtle clean cyan ring & mini badge when player holds a ☕ Caffeine Shield!
  if ((p.shieldCharges || 0) > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 209, 255, 0.72)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 3, 24, 13, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(p.x + 18, drawY - 56, 32, 14);
    ctx.strokeStyle = COLORS.cyan;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(p.x + 18, drawY - 56, 32, 14);
    ctx.fillStyle = COLORS.cyan;
    ctx.font = '900 9.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`🛡×${p.shieldCharges}`, p.x + 34, drawY - 46);
    ctx.restore();
  }

  // Diegetic micro segmented HP bar right beneath player feet whenever damaged (eyes never leave combat!)
  if (p.hp < p.maxHp || p.hurtFlashTimer > 0) {
    const segW = 6;
    const segGap = 1.5;
    const totalW = p.maxHp * segW + (p.maxHp - 1) * segGap;
    const sx0 = p.x - totalW * 0.5;
    const sy0 = p.y + 13;
    const lowDanger = p.hp <= 2 && Math.floor(time * 12) % 2 === 0;
    const fillCol =
      p.hp <= 2 ? (lowDanger ? '#FFFFFF' : COLORS.magenta) : p.hp === 3 ? COLORS.yellow : '#2EE58D';
    ctx.save();
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(sx0 - 2, sy0 - 2, totalW + 4, 9);
    for (let i = 0; i < p.maxHp; i++) {
      ctx.fillStyle = i < p.hp ? fillCol : '#252B38';
      ctx.fillRect(sx0 + i * (segW + segGap), sy0, segW, 5);
    }
    ctx.restore();
  }

  // Hold remaining timer bar under player while carrying a passenger
  if (p.action === 'grab_hold') {
    const ratio = clamp(p.grabHoldTimer / T.GRAB_HOLD_MAX_SEC, 0, 1);
    const bw = 44;
    ctx.save();
    ctx.fillStyle = COLORS.black;
    ctx.fillRect(p.x - bw * 0.5 - 1, p.y + 12, bw + 2, 6);
    ctx.fillStyle = ratio < 0.25 ? COLORS.magenta : COLORS.yellow;
    ctx.fillRect(p.x - bw * 0.5, p.y + 13, bw * ratio, 4);
    ctx.restore();
  }
}

function drawSkinParticles(ctx, list) {
  if (!list || list.length === 0) return;
  for (let i = 0; i < list.length; i++) {
    const sp = list[i];
    const ratio = clamp(sp.life / sp.maxLife, 0, 1);
    const sz = sp.size * (0.45 + ratio * 0.65);
    ctx.save();
    ctx.globalAlpha = clamp(ratio * 1.15, 0, 0.92);
    ctx.translate(sp.x, sp.y);
    ctx.rotate(sp.rot || 0);
    ctx.fillStyle = sp.color;
    ctx.strokeStyle = sp.stroke || '#090A0D';
    ctx.lineWidth = 1.6;

    if (sp.shape === 'raindrop') {
      // Crisp Trigger raindrop teardrop
      ctx.beginPath();
      ctx.moveTo(0, -sz * 1.3);
      ctx.quadraticCurveTo(sz * 0.8, sz * 0.2, 0, sz);
      ctx.quadraticCurveTo(-sz * 0.8, sz * 0.2, 0, -sz * 1.3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (sp.shape === 'crescent') {
      // Razor-thin cyan water-blade arc sliver
      ctx.beginPath();
      ctx.arc(0, 0, sz, -0.9, 0.9);
      ctx.quadraticCurveTo(sz * 0.35, 0, Math.cos(-0.9) * sz, Math.sin(-0.9) * sz);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (sp.shape === 'sparkle') {
      // 4-point luxury gold champagne glint star
      ctx.beginPath();
      ctx.moveTo(0, -sz * 1.35);
      ctx.lineTo(sz * 0.35, -sz * 0.35);
      ctx.lineTo(sz * 1.35, 0);
      ctx.lineTo(sz * 0.35, sz * 0.35);
      ctx.lineTo(0, sz * 1.35);
      ctx.lineTo(-sz * 0.35, sz * 0.35);
      ctx.lineTo(-sz * 1.35, 0);
      ctx.lineTo(-sz * 0.35, -sz * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (sp.shape === 'petal') {
      // Fluttering crimson Kabukicho rose petal
      ctx.beginPath();
      ctx.ellipse(0, 0, sz * 1.1, sz * 0.58, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (sp.shape === 'bubble') {
      // Effervescent golden champagne bubble
      ctx.beginPath();
      ctx.arc(0, 0, sz * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-sz * 0.25, -sz * 0.35, sz * 0.24, sz * 0.24);
    } else if (sp.shape === 'maple') {
      // Stylized Hakone autumn maple leaf diamond
      ctx.beginPath();
      ctx.moveTo(0, -sz * 1.25);
      ctx.lineTo(sz * 0.85, -sz * 0.2);
      ctx.lineTo(sz * 0.35, sz * 0.9);
      ctx.lineTo(0, sz * 0.5);
      ctx.lineTo(-sz * 0.35, sz * 0.9);
      ctx.lineTo(-sz * 0.85, -sz * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (sp.shape === 'steam') {
      // Delicate hollow rising hot-spring steam ring
      ctx.globalAlpha = clamp(ratio * 0.72, 0, 0.72);
      ctx.fillStyle = '#FAF8F2';
      ctx.beginPath();
      ctx.arc(0, 0, sz, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(200, 55, 45, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    } else if (sp.shape === 'bolt') {
      // Razor-sharp crimson-gold God-EX jagged micro-lightning
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(-sz, -sz * 0.5);
      ctx.lineTo(-sz * 0.1, 0);
      ctx.lineTo(-sz * 0.4, sz * 0.35);
      ctx.lineTo(sz, sz * 0.65);
      ctx.stroke();
      ctx.strokeStyle = sp.color;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    } else {
      // Crisp crimson-gold diamond ember shard
      ctx.beginPath();
      ctx.moveTo(0, -sz * 1.15);
      ctx.lineTo(sz * 0.68, 0);
      ctx.lineTo(0, sz * 1.15);
      ctx.lineTo(-sz * 0.68, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawDustPuffs(ctx, list) {
  if (!list || list.length === 0) return;
  for (let i = 0; i < list.length; i++) {
    const dp = list[i];
    const t = clamp(dp.life / dp.maxLife, 0, 1);
    const sz = dp.size * (0.4 + t * 0.85);
    ctx.save();
    ctx.translate(dp.x, dp.y);
    ctx.rotate(dp.rot);
    ctx.globalAlpha = t * 0.75;
    ctx.fillStyle = dp.color;
    ctx.strokeStyle = COLORS.black;
    ctx.lineWidth = 1.6;
    // Hard-edge diamond/pentagon anime floor dust puff
    ctx.beginPath();
    ctx.moveTo(sz, 0);
    ctx.lineTo(sz * 0.25, -sz * 0.8);
    ctx.lineTo(-sz * 0.85, -sz * 0.45);
    ctx.lineTo(-sz * 0.65, sz * 0.65);
    ctx.lineTo(sz * 0.45, sz * 0.75);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawAfterimages(ctx, list) {
  // Upright angular cyan anime silhouette ghosts during dash!
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    const alpha = clamp(a.life / a.maxLife, 0, 1) * 0.52;
    const fx = a.faceX || 1;
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.scale(fx, 1);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = a.color;
    // Tapered silhouette of station attendant cap + shoulders + legs
    ctx.beginPath();
    ctx.moveTo(-10, -50);
    ctx.lineTo(14, -48);
    ctx.lineTo(18, -39);
    ctx.lineTo(10, -35);
    ctx.lineTo(15, -28);
    ctx.lineTo(11, -10);
    ctx.lineTo(13, 0);
    ctx.lineTo(-10, 0);
    ctx.lineTo(-11, -12);
    ctx.lineTo(-14, -30);
    ctx.lineTo(-7, -38);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawSlashArcs(ctx, arcs) {
  // BLEACH-STYLE WILD SUMI-INK DRYBRUSH SLASH ARCS (泼墨飞白斩击 + 甩飞墨滴 + 普罗米亚彩页爆发!)
  for (let i = 0; i < arcs.length; i++) {
    const s = arcs[i];
    const t = clamp(s.life / s.maxLife, 0, 1);
    const outerR = s.radius + (s.heavy ? 18 : 10) * (1 - t);
    const thickness = (s.heavy ? 30 : 20) * t;
    const halfSpan = s.arcSpan * 0.5;
    const steps = 14;

    ctx.save();
    ctx.translate(s.x, s.y - 16);
    ctx.rotate(s.angle);
    ctx.scale(1, s.flip);

    // 1. Main wild brush crescent with jagged drybrush teeth (飛白) on trailing inner edge!
    ctx.beginPath();
    for (let k = 0; k <= steps; k++) {
      const u = k / steps;
      const a = -halfSpan + u * s.arcSpan;
      const spike = k % 3 === 1 && u > 0.2 && u < 0.85 ? (s.heavy ? 7 : 4) * t : 0;
      const px = Math.cos(a) * (outerR + spike);
      const py = Math.sin(a) * (outerR + spike);
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    for (let k = steps; k >= 0; k--) {
      const u = k / steps;
      const a = -halfSpan + u * s.arcSpan;
      const taper = Math.sin(u * Math.PI) * (0.68 + u * 0.58);
      const bristle = (k % 2 === 0 ? 1 : 0.72) * taper;
      const innerR = Math.max(8, outerR - thickness * bristle);
      ctx.lineTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
    }
    ctx.closePath();

    ctx.fillStyle = s.color;
    ctx.fill();
    ctx.strokeStyle = s.colorRush ? COLORS.magenta : '#090A0D';
    ctx.lineWidth = s.colorRush ? 3.5 : 3.0;
    ctx.stroke();

    // 2. Razor-sharp pure-white (or yellow in Color Clash) cutting core splitting the black ink!
    ctx.beginPath();
    for (let k = 2; k <= steps; k++) {
      const u = k / steps;
      const a = -halfSpan + u * s.arcSpan;
      const px = Math.cos(a) * (outerR - 1.5);
      const py = Math.sin(a) * (outerR - 1.5);
      if (k === 2) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    for (let k = steps; k >= 2; k--) {
      const u = k / steps;
      const a = -halfSpan + u * s.arcSpan;
      const taper = Math.sin(u * Math.PI) * 0.44;
      const innerR = Math.max(10, outerR - thickness * taper);
      ctx.lineTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
    }
    ctx.closePath();
    ctx.fillStyle = s.coreColor || '#FFFFFF';
    ctx.fill();

    // 3. Detached flying ink speed-streaks & flung ink droplets whipping off the outer arc!
    ctx.strokeStyle = s.colorRush ? COLORS.cyan : '#090A0D';
    ctx.lineWidth = s.heavy ? 3.0 : 2.1;
    ctx.beginPath();
    ctx.arc(0, 0, outerR + 7, -halfSpan * 0.72, halfSpan * 0.78);
    ctx.stroke();
    ctx.fillStyle = s.colorRush ? COLORS.yellow : '#090A0D';
    for (let d = 0; d < 4; d++) {
      const da = -halfSpan * 0.4 + d * (s.arcSpan * 0.34);
      const dr = outerR + 10 + (d % 2) * 8;
      ctx.beginPath();
      ctx.ellipse(Math.cos(da) * dr, Math.sin(da) * dr, 5.5 * t, 2.2 * t, da + Math.PI * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Extra Promare neon outer spike flame during 6.5s Color Clash!
    if (s.colorRush) {
      ctx.fillStyle = COLORS.cyan;
      ctx.strokeStyle = COLORS.black;
      ctx.lineWidth = 2.2;
      const tipA = halfSpan * 0.48;
      ctx.beginPath();
      ctx.moveTo(Math.cos(tipA) * (outerR + 24), Math.sin(tipA) * (outerR + 24));
      ctx.lineTo(Math.cos(tipA - 0.25) * (outerR - 4), Math.sin(tipA - 0.25) * (outerR - 4));
      ctx.lineTo(Math.cos(tipA + 0.14) * (outerR - 2), Math.sin(tipA + 0.14) * (outerR - 2));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }
}

function drawShunpoTrails(ctx, list) {
  if (!list || list.length === 0) return;
  for (let i = 0; i < list.length; i++) {
    const tr = list[i];
    const t = clamp(tr.life / tr.maxLife, 0, 1);
    const dx = tr.toX - tr.fromX;
    const dy = tr.toY - tr.fromY;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;

    ctx.save();
    // Thick jagged black-ink Shunpo tear connecting origin -> flash-step strike!
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 14 * t;
    ctx.beginPath();
    ctx.moveTo(tr.fromX, tr.fromY);
    ctx.lineTo(tr.fromX + dx * 0.35 + nx * 12, tr.fromY + dy * 0.35 + ny * 12);
    ctx.lineTo(tr.fromX + dx * 0.68 - nx * 10, tr.fromY + dy * 0.68 - ny * 10);
    ctx.lineTo(tr.toX, tr.toY);
    ctx.stroke();

    ctx.strokeStyle = COLORS.cyan;
    ctx.lineWidth = 5 * t;
    ctx.stroke();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2 * t;
    ctx.stroke();
    ctx.restore();
  }
}

function drawShunpoPrompt(ctx, state, pointer) {
  const p = state.player;
  if (!p || !p.shunpoActive || p.shunpoTargetId === null) return;
  const target = state.enemies.find((en) => en.id === p.shunpoTargetId && en.alive && !en.grabbed);
  if (!target) return;

  const ty = target.y - target.z - 22;
  const elapsed = p.shunpoElapsed;
  let jStart = state.perks && state.perks.has('shunpo_chain') ? T.SHUNPO_CHAIN_START : T.SHUNPO_JUST_START;
  let jEnd = state.perks && state.perks.has('shunpo_chain') ? T.SHUNPO_CHAIN_END : T.SHUNPO_JUST_END;
  if (
    state.hardMode &&
    state.mode !== 'tutorial' &&
    state.mode !== 'sandbox' &&
    state.hardPacts &&
    state.hardPacts.has('narrow_window')
  ) {
    const mid = (jStart + jEnd) * 0.5;
    const half = (jEnd - jStart) * 0.375;
    jStart = mid - half;
    jEnd = mid + half;
  }
  const inSweetSpot = elapsed >= jStart && elapsed <= jEnd;
  const ratio = clamp(elapsed / jEnd, 0, 1);

  // Outer contracting manga diamond shrinks down onto inner target diamond during 0.0 -> jEnd!
  const innerR = target.r + 12;
  const outerR = innerR + (1 - clamp(elapsed / jStart, 0, 1)) * 46 + (inSweetSpot ? Math.sin(state.time * 42) * 3 : 0);

  ctx.save();

  // Live manual dunk aim line from target -> cursor so player flick-aims straight into the train door or crate!
  const adx = pointer.x - target.x;
  const ady = pointer.y - target.y;
  const alen = Math.hypot(adx, ady);
  if (alen > 16) {
    const ux = adx / alen;
    const uy = ady / alen;
    const lineLen = Math.min(185, alen);
    const ex = target.x + ux * lineLen;
    const ey = target.y + uy * lineLen;
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 6;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.moveTo(target.x, target.y - 6);
    ctx.lineTo(ex, ey - 6);
    ctx.stroke();
    ctx.strokeStyle = inSweetSpot ? COLORS.yellow : COLORS.cyan;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.setLineDash([]);

    // Arrowhead at dunk direction
    const ang = Math.atan2(uy, ux);
    ctx.save();
    ctx.translate(ex, ey - 6);
    ctx.rotate(ang);
    ctx.fillStyle = inSweetSpot ? COLORS.yellow : COLORS.cyan;
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-7, -8);
    ctx.lineTo(-7, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Inner fixed target diamond
  ctx.translate(target.x, ty);
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, -innerR);
  ctx.lineTo(innerR, 0);
  ctx.lineTo(0, innerR);
  ctx.lineTo(-innerR, 0);
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = inSweetSpot ? COLORS.yellow : '#FFFFFF';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Contracting outer diamond
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = inSweetSpot ? 7 : 5;
  ctx.beginPath();
  ctx.moveTo(0, -outerR);
  ctx.lineTo(outerR, 0);
  ctx.lineTo(0, outerR);
  ctx.lineTo(-outerR, 0);
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = inSweetSpot ? COLORS.cyan : COLORS.magenta;
  ctx.lineWidth = inSweetSpot ? 3.8 : 2.5;
  ctx.stroke();

  // Timing callout
  ctx.font = inSweetSpot ? '900 14px sans-serif' : '900 11.5px sans-serif';
  ctx.textAlign = 'center';
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 4;
  const promptTxt = inSweetSpot ? '★ 左键/A · 绝闪瞬步!! ★' : ratio < 1 ? '收圈中...' : '';
  if (promptTxt) {
    ctx.strokeText(promptTxt, 0, -innerR - 14);
    ctx.fillStyle = inSweetSpot ? COLORS.yellow : '#FFFFFF';
    ctx.fillText(promptTxt, 0, -innerR - 14);
  }
  ctx.restore();
}

function drawBlackFlashes(ctx, list) {
  // High-impact jagged black-and-crimson spatial lightning cracks (绝闪特效)!
  if (!list || list.length === 0) return;
  for (let i = 0; i < list.length; i++) {
    const bf = list[i];
    const t = clamp(bf.life / bf.maxLife, 0, 1);
    const pts = bf.pts;
    if (!pts || pts.length < 2) continue;

    ctx.save();
    ctx.lineCap = 'miter';
    ctx.lineJoin = 'miter';

    // Thick pitch-black outer spatial tear
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = bf.width * (0.45 + t * 0.85);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k].x, pts[k].y);
    ctx.stroke();

    // Jagged crimson/cyan/yellow inner plasma bolt
    ctx.strokeStyle = bf.innerColor || COLORS.magenta;
    ctx.lineWidth = Math.max(1.8, bf.width * 0.38 * t);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k].x, pts[k].y);
    ctx.stroke();

    // Blazing white core flicker on first frames
    if (t > 0.55) {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawActionSpeedlines(ctx, state) {
  // Dynamic Shonen Jump outer-edge black ink speedlines (ベタフラッシュ) when intensity peaks!
  const p = state.player;
  const highCombo = state.comboCount >= 10;
  const dashing = p.action === 'dash';
  const charging = p.isChargingVisual && p.chargeHoldTimer >= T.CHARGE_MIN_SEC;
  if (!highCombo && !dashing && !charging) return;

  const intensity = dashing ? 1.0 : charging ? 0.85 : clamp((state.comboCount - 8) / 14, 0.35, 1.0);
  const cx = T.WORLD_W * 0.5;
  const cy = T.WORLD_H * 0.5;
  const count = 34;

  ctx.save();
  ctx.fillStyle = '#090A0D';
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.sin(state.time * 28 + i * 1.7) * 0.025;
    const innerR = 470 - intensity * 46 + (i % 3) * 26;
    const outerR = 640;
    const sp = 0.012 + (i % 3) * 0.006 * intensity;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * innerR, cy + Math.sin(a) * innerR);
    ctx.lineTo(cx + Math.cos(a - sp) * outerR, cy + Math.sin(a - sp) * outerR);
    ctx.lineTo(cx + Math.cos(a + sp) * outerR, cy + Math.sin(a + sp) * outerR);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawMangaCutinPanel(ctx, vfx) {
  // LIVE NON-BLOCKING SHONEN JUMP MANGA CUT-IN PANEL (火影/死神/咒术 瞬闪分镜特写!)
  const mp = vfx.mangaPanel;
  const progress = 1 - clamp(mp.timer / mp.duration, 0, 1);
  const slideIn = progress < 0.16 ? progress / 0.16 : progress > 0.82 ? (1 - progress) / 0.18 : 1;
  const px = 44 - (1 - slideIn) * 320;
  const py = 74;
  const pw = 282;
  const ph = 92;
  const skew = 22;

  ctx.save();
  // Hard black drop-slab shadow behind manga panel
  ctx.fillStyle = '#090A0D';
  ctx.beginPath();
  ctx.moveTo(px + skew + 6, py + 6);
  ctx.lineTo(px + pw + 6, py + 6);
  ctx.lineTo(px + pw - skew + 6, py + ph + 6);
  ctx.lineTo(px + 6, py + ph + 6);
  ctx.closePath();
  ctx.fill();

  // Skewed manga panel polygon path
  ctx.beginPath();
  ctx.moveTo(px + skew, py);
  ctx.lineTo(px + pw, py);
  ctx.lineTo(px + pw - skew, py + ph);
  ctx.lineTo(px, py + ph);
  ctx.closePath();
  ctx.save();
  ctx.clip();

  // Panel backdrop: Pure Stark Black or White with radiating Jump concentration lines!
  const isLightBg = mp.kind === 'door_clamp';
  ctx.fillStyle = isLightBg ? '#FAF8F2' : '#090A0D';
  ctx.fillRect(px, py, pw, ph);

  const fcx = px + 88;
  const fcy = py + ph * 0.5;
  ctx.fillStyle = isLightBg ? '#090A0D' : mp.kind === 'color_clash' ? COLORS.magenta : '#FFFFFF';
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + progress * 0.35;
    const sp = 0.036;
    ctx.beginPath();
    ctx.moveTo(fcx + Math.cos(a) * 44, fcy + Math.sin(a) * 44);
    ctx.lineTo(fcx + Math.cos(a - sp) * 260, fcy + Math.sin(a - sp) * 260);
    ctx.lineTo(fcx + Math.cos(a + sp) * 260, fcy + Math.sin(a + sp) * 260);
    ctx.closePath();
    ctx.fill();
  }

  // Bespoke hand-inked close-up artwork inside panel!
  if (mp.kind === 'parry_eye' || mp.kind === 'color_clash' || mp.kind === 'shunpo_eye') {
    // Iconic Shonen Jump Protagonist Eye Close-up under Pitch-Black Peaked Station Cap Brim!
    const isClash = mp.kind === 'color_clash' || mp.kind === 'shunpo_eye';
    // White face band slicing diagonally
    ctx.fillStyle = '#FAF8F2';
    ctx.beginPath();
    ctx.moveTo(px, py + 24);
    ctx.lineTo(px + 168, py + 12);
    ctx.lineTo(px + 150, py + 78);
    ctx.lineTo(px, py + 82);
    ctx.closePath();
    ctx.fill();
    // Diagonal pitch-black cap brim slashing across top
    ctx.fillStyle = '#090A0D';
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + 185, py);
    ctx.lineTo(px + 162, py + 38);
    ctx.lineTo(px, py + 46);
    ctx.closePath();
    ctx.fill();
    // Yellow cap rim stripe
    ctx.fillStyle = isClash ? COLORS.cyan : COLORS.yellow;
    ctx.beginPath();
    ctx.moveTo(px, py + 39);
    ctx.lineTo(px + 165, py + 31);
    ctx.lineTo(px + 162, py + 37);
    ctx.lineTo(px, py + 45);
    ctx.closePath();
    ctx.fill();
    // Intense blazing anime eye close-up!
    ctx.fillStyle = '#090A0D';
    ctx.beginPath();
    ctx.moveTo(px + 34, py + 52);
    ctx.lineTo(px + 114, py + 42);
    ctx.lineTo(px + 100, py + 66);
    ctx.lineTo(px + 42, py + 66);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(px + 44, py + 53);
    ctx.lineTo(px + 104, py + 46);
    ctx.lineTo(px + 94, py + 62);
    ctx.lineTo(px + 48, py + 62);
    ctx.closePath();
    ctx.fill();
    // Sharp blazing iris + starburst pupil flash
    ctx.fillStyle = isClash ? COLORS.magenta : COLORS.cyan;
    ctx.beginPath();
    ctx.ellipse(px + 76, py + 54, 11, 7.5, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#090A0D';
    ctx.beginPath();
    ctx.arc(px + 76, py + 54, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(px + 72, py + 50, 4, 4);
    // Razor white speed glint slashing across eye!
    ctx.strokeStyle = isClash ? COLORS.yellow : '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px + 20, py + 58);
    ctx.lineTo(px + 136, py + 44);
    ctx.stroke();
  } else if (mp.kind === 'door_clamp') {
    // Hilarious manga squished passenger face & palms pressed flat against closing train glass!
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(px + 84, py + 48, 34, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Splayed flat hands on both sides of glass
    ctx.beginPath();
    ctx.arc(px + 38, py + 56, 13, 0, Math.PI * 2);
    ctx.arc(px + 130, py + 56, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Comedic panic X-eyes & screaming O-mouth
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(px + 66, py + 38);
    ctx.lineTo(px + 78, py + 48);
    ctx.moveTo(px + 78, py + 38);
    ctx.lineTo(px + 66, py + 48);
    ctx.moveTo(px + 92, py + 38);
    ctx.lineTo(px + 104, py + 48);
    ctx.moveTo(px + 104, py + 38);
    ctx.lineTo(px + 92, py + 48);
    ctx.stroke();
    ctx.fillStyle = '#090A0D';
    ctx.beginPath();
    ctx.ellipse(px + 85, py + 61, 10, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    // Closing yellow-trimmed train doors clamping from top & bottom
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(px, py, 160, 14);
    ctx.fillRect(px, py + ph - 14, 160, 14);
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(px, py + 12, 160, 4);
    ctx.fillRect(px, py + ph - 16, 160, 4);
  } else {
    // Wall Splat impact starburst close-up
    ctx.fillStyle = COLORS.magenta;
    ctx.beginPath();
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const rr = k % 2 === 0 ? 52 : 20;
      const sx = px + 80 + Math.cos(a) * rr;
      const sy = py + 46 + Math.sin(a) * rr;
      if (k === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  // Right-side bold Japanese manga callout text inside panel!
  ctx.fillStyle = '#090A0D';
  ctx.fillRect(px + 144, py + 14, 134, 64);
  ctx.fillStyle = mp.accent;
  ctx.fillRect(px + 144, py + 14, 5, 64);

  ctx.textAlign = 'left';
  ctx.font = '900 22px sans-serif';
  ctx.fillStyle = mp.accent;
  ctx.fillText(mp.title, px + 156, py + 47);
  ctx.font = '900 11.5px sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(mp.sub, px + 156, py + 68);

  ctx.restore(); // end clip

  // Crisp double Shonen Jump manga panel gutter frame (thick 5px black + razor white inner trim!)
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 7.5;
  ctx.stroke();
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 4.2;
  ctx.stroke();

  ctx.restore();
}

function drawLiveCarCramPanel(ctx, state, vfx) {
  // PLAYABLE MANGA PAGE: Top-Right Live Car-Cram Monitor Panel (车厢实时挤爆漫画分镜格!)
  const load = state.trainSwapTimer > 0 ? 4 : state.trainLoadCount || 0;
  const isExpress = state.expressState === 'passing';
  const shakeX = load >= 3 || isExpress ? Math.sin(state.time * 58) * (load >= 4 ? 2.5 : 1.2) : 0;
  const px = 702 + shakeX;
  const py = 74;
  const pw = 156;
  const ph = 66;
  const skew = 14;

  ctx.save();
  // Hard black drop shadow
  ctx.fillStyle = '#090A0D';
  ctx.beginPath();
  ctx.moveTo(px + skew + 4, py + 4);
  ctx.lineTo(px + pw + 4, py + 4);
  ctx.lineTo(px + pw - skew + 4, py + ph + 4);
  ctx.lineTo(px + 4, py + ph + 4);
  ctx.closePath();
  ctx.fill();

  // Skewed panel polygon
  ctx.beginPath();
  ctx.moveTo(px + skew, py);
  ctx.lineTo(px + pw, py);
  ctx.lineTo(px + pw - skew, py + ph);
  ctx.lineTo(px, py + ph);
  ctx.closePath();
  ctx.save();
  ctx.clip();

  // Interior backdrop (white -> warning yellow -> blazing crimson when 4/4 bursting!)
  ctx.fillStyle = isExpress ? '#090A0D' : load >= 4 ? COLORS.magenta : load === 3 ? '#FFF3C4' : '#FAF8F2';
  ctx.fillRect(px, py, pw, ph);

  if (isExpress) {
    // Sleek roaring black Express train speedlines inside panel
    ctx.strokeStyle = COLORS.cyan;
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(px, py + 10 + i * 10);
      ctx.lineTo(px + pw, py + 10 + i * 10);
      ctx.stroke();
    }
    ctx.fillStyle = COLORS.yellow;
    ctx.font = '900 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ 特急高速通過!!', px + pw * 0.5, py + 38);
  } else {
    // Overhead silver grab rail & dangling つり革 handstraps inside car cutaway
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, py + 12);
    ctx.lineTo(px + pw, py + 12);
    ctx.stroke();
    for (let s = 0; s < 4; s++) {
      const sx = px + 28 + s * 32;
      ctx.beginPath();
      ctx.moveTo(sx, py + 12);
      ctx.lineTo(sx, py + 19);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(sx, py + 22, 3.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Draw 0..4 increasingly squished manga commuters jammed against the window!
    if (load === 0) {
      ctx.fillStyle = 'rgba(9, 10, 13, 0.36)';
      ctx.font = '900 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('车厢空席 · 等待塞入', px + pw * 0.5, py + 43);
    } else {
      const spacing = load === 1 ? 0 : load === 2 ? 32 : load === 3 ? 25 : 21;
      const startX = px + pw * 0.5 - ((load - 1) * spacing) * 0.5;
      for (let i = 0; i < load; i++) {
        const fx = startX + i * spacing;
        const fy = py + 40 + (i % 2) * 3;
        const squeezeX = load >= 4 ? 0.72 : load === 3 ? 0.84 : 1.0;
        ctx.save();
        ctx.translate(fx, fy);
        ctx.scale(squeezeX, 1.05);
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#090A0D';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(0, 0, 14, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Panicked comic eyes & mouth
        ctx.fillStyle = '#090A0D';
        if (load >= 3) {
          ctx.beginPath();
          ctx.moveTo(-6, -4);
          ctx.lineTo(-2, -1);
          ctx.lineTo(-6, 1);
          ctx.moveTo(6, -4);
          ctx.lineTo(2, -1);
          ctx.lineTo(6, 1);
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(0, 6, 4, 3.5, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-5, -3, 3, 3);
          ctx.fillRect(2, -3, 3, 3);
          ctx.fillRect(-3, 4, 6, 2);
        }
        ctx.restore();
      }
    }

    // Bottom crisp black status caption strip
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(px, py + ph - 16, pw, 16);
    ctx.fillStyle = load >= 4 ? COLORS.yellow : load === 3 ? COLORS.magenta : '#FFFFFF';
    ctx.font = '900 10px sans-serif';
    ctx.textAlign = 'center';
    const cap =
      load >= 4 ? '★ 200% 车厢爆满发车!! ★' : `车厢实况 · 满员 ${100 + load * 25}% (${load}/4)`;
    ctx.fillText(cap, px + pw * 0.5 - 3, py + ph - 4);
  }

  ctx.restore(); // end clip

  // Outer crisp white/black double manga gutter frame (+ jagged fracture cracks when 4/4 bursting!)
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.strokeStyle = load >= 4 ? COLORS.yellow : '#090A0D';
  ctx.lineWidth = 3.4;
  ctx.stroke();

  if (load >= 4) {
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(px + 20, py);
    ctx.lineTo(px + 12, py - 10);
    ctx.moveTo(px + pw - 22, py + ph);
    ctx.lineTo(px + pw - 14, py + ph + 10);
    ctx.stroke();
  }
  ctx.restore();
}

function drawStationmasterRadioPanel(ctx, vfx) {
  // PLAYABLE MANGA PAGE: Bottom-Left Pop-in Stationmaster Radio Reaction Panel (站长无线电吐槽浮格!)
  const rp = vfx.radioPanel;
  const progress = 1 - clamp(rp.timer / rp.duration, 0, 1);
  const slide = progress < 0.12 ? progress / 0.12 : progress > 0.86 ? (1 - progress) / 0.14 : 1;
  const px = 42 - (1 - slide) * 320;
  const py = 514;
  const pw = 316;
  const ph = 78;
  const skew = 16;

  ctx.save();
  ctx.fillStyle = '#090A0D';
  ctx.beginPath();
  ctx.moveTo(px + skew + 5, py + 5);
  ctx.lineTo(px + pw + 5, py + 5);
  ctx.lineTo(px + pw - skew + 5, py + ph + 5);
  ctx.lineTo(px + 5, py + ph + 5);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(px + skew, py);
  ctx.lineTo(px + pw, py);
  ctx.lineTo(px + pw - skew, py + ph);
  ctx.lineTo(px, py + ph);
  ctx.closePath();
  ctx.save();
  ctx.clip();

  ctx.fillStyle = '#FAF8F2';
  ctx.fillRect(px, py, pw, ph);

  // Left dark portrait box featuring hand-inked Mustachioed Stationmaster on Radio!
  const accent =
    rp.mood === 'hype'
      ? COLORS.cyan
      : rp.mood === 'warn'
      ? COLORS.yellow
      : COLORS.magenta;
  ctx.fillStyle = '#141720';
  ctx.fillRect(px, py, 82, ph);
  ctx.fillStyle = accent;
  ctx.fillRect(px + 78, py, 5, ph);

  // Hand-inked Stationmaster portrait (uses Nano Banana manga portrait when loaded!)
  const radioKey = rp.mood === 'panic' || rp.mood === 'shock' || rp.mood === 'warn' ? 'panic' : 'gruff';
  const radioImg = RADIO_IMAGES[radioKey];
  const vib = rp.mood === 'panic' || rp.mood === 'warn' ? Math.sin(vfx.uiTime * 48) * 1.6 : 0;
  if (radioImg && radioImg.complete && radioImg.naturalWidth > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(px, py, 78, ph);
    ctx.clip();
    drawCoverImage(ctx, radioImg, px + vib, py, 78, ph);
    ctx.restore();
  } else {
    const mx = px + 44;
    const my = py + 44;
    ctx.save();
    ctx.translate(mx + vib, my);
    // Uniform shoulders
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(-22, 12, 44, 24);
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(-18, 14, 8, 3);
    ctx.fillRect(10, 14, 8, 3);
    // Head
    ctx.fillStyle = '#FAF7EE';
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Stationmaster peaked cap
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-16, -21, 32, 10);
    ctx.strokeRect(-16, -21, 32, 10);
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(-16, -13, 32, 3);
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(-14, -10, 28, 4);
    // Mustache + expressive eyes & mouth by mood
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(-9, 4, 18, 3.5);
    if (rp.mood === 'panic' || rp.mood === 'shock') {
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-5, -3, 3.5, 0, Math.PI * 2);
      ctx.arc(5, -3, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#090A0D';
      ctx.fillRect(-6, -4, 2, 2);
      ctx.fillRect(4, -4, 2, 2);
      ctx.beginPath();
      ctx.ellipse(0, 10, 5, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      // Flying sweat drop
      ctx.fillStyle = COLORS.cyan;
      ctx.beginPath();
      ctx.moveTo(16, -14);
      ctx.lineTo(13, -7);
      ctx.lineTo(19, -7);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-8, -5);
      ctx.lineTo(-2, -2);
      ctx.moveTo(8, -5);
      ctx.lineTo(2, -2);
      ctx.stroke();
      ctx.fillStyle = '#090A0D';
      ctx.fillRect(-5, 8, 10, 3);
    }
    ctx.restore();
  }

  // Radio header pill & crisp manga dialogue text
  ctx.fillStyle = '#090A0D';
  ctx.fillRect(px + 90, py + 10, 198, 17);
  ctx.fillStyle = accent;
  ctx.font = '900 10px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`📻 ${rp.sub}`, px + 96, py + 22);

  ctx.fillStyle = '#090A0D';
  ctx.font = '900 13.5px sans-serif';
  ctx.fillText(rp.line, px + 90, py + 52);

  ctx.restore(); // end clip

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 3.6;
  ctx.stroke();
  ctx.restore();
}

function drawSpeechBubbles(ctx, list) {
  if (!list || list.length === 0) return;
  for (let i = 0; i < list.length; i++) {
    const sb = list[i];
    const alpha = clamp(sb.life / 0.2, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(sb.x, sb.y);
    ctx.font = '900 13px sans-serif';
    const tw = Math.max(54, ctx.measureText(sb.text).width + 20);
    const th = 26;

    // Hard offset black shadow + crisp white manga speech balloon with sharp tail
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(-tw * 0.5 + 3, -th + 3, tw, th);
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-tw * 0.5, -th);
    ctx.lineTo(tw * 0.5, -th);
    ctx.lineTo(tw * 0.5, 0);
    ctx.lineTo(4, 0);
    ctx.lineTo(-4, 10);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-tw * 0.5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = sb.accent || '#090A0D';
    ctx.textAlign = 'center';
    ctx.fillText(sb.text, 0, -8);
    ctx.restore();
  }
}

function drawColorRushOverlay(ctx, state) {
  // Dramatic Promare Neon × B&W Manga Corner Speedlines + Active Timer Strip during 6.5s Color Clash!
  const ratio = clamp(state.colorRushTimer / 6.5, 0, 1);
  const pulse = Math.floor(state.time * 16) % 2 === 0;
  const cx = T.WORLD_W * 0.5;
  const cy = T.WORLD_H * 0.5;

  ctx.save();
  // Diagonal Promare neon-ink corner speedlines framing the white manga page!
  const colors = [COLORS.cyan, COLORS.magenta, COLORS.yellow, '#090A0D'];
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2 + Math.sin(state.time * 24 + i) * 0.03;
    const innerR = 440 + (i % 3) * 28;
    const outerR = 620;
    const sp = 0.022;
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * innerR, cy + Math.sin(a) * innerR);
    ctx.lineTo(cx + Math.cos(a - sp) * outerR, cy + Math.sin(a - sp) * outerR);
    ctx.lineTo(cx + Math.cos(a + sp) * outerR, cy + Math.sin(a + sp) * outerR);
    ctx.closePath();
    ctx.fill();
  }

  // Sleek skewed Promare Color Clash countdown bar right below top HUD
  const bw = 270;
  const bx = (T.DOOR_ZONE_X + T.WALL_PAD) * 0.5 - bw * 0.5;
  const by = T.TOP_HUD_H + 8;
  ctx.fillStyle = '#090A0D';
  ctx.fillRect(bx - 4, by - 2, bw + 8, 22);
  ctx.fillStyle = pulse ? COLORS.magenta : COLORS.cyan;
  ctx.fillRect(bx, by, bw * ratio, 18);
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 3;
  ctx.font = '900 11.5px sans-serif';
  ctx.textAlign = 'center';
  const txt = `★ 彩页爆发 COLOR CLASH ${state.colorRushTimer.toFixed(1)}s ★`;
  ctx.strokeText(txt, bx + bw * 0.5, by + 13);
  ctx.fillText(txt, bx + bw * 0.5, by + 13);
  ctx.restore();
}

function drawRings(ctx, rings) {
  // Promare hard-edge chamfered octagon shockwaves instead of generic circles
  for (let i = 0; i < rings.length; i++) {
    const r = rings[i];
    const t = 1 - clamp(r.life / r.maxLife, 0, 1);
    const curR = r.r + (r.maxR - r.r) * t;
    const sides = 8;
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.rotate(t * 0.45);
    ctx.globalAlpha = 1 - t;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = Math.max(1.5, r.lineWidth * (1 - t * 0.55));
    ctx.beginPath();
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const px = Math.cos(a) * curR;
      const py = Math.sin(a) * curR;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
}

function drawPolyBursts(ctx, bursts) {
  // Signature Trigger / Promare sharp triangular & diamond polygonal explosions!
  if (!bursts || bursts.length === 0) return;
  for (let i = 0; i < bursts.length; i++) {
    const pb = bursts[i];
    const t = clamp(pb.life / pb.maxLife, 0, 1);
    const sz = pb.size * (0.35 + t * 0.85);
    ctx.save();
    ctx.translate(pb.x, pb.y);
    ctx.rotate(pb.rot);
    ctx.fillStyle = pb.color;
    ctx.strokeStyle = COLORS.black;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    if (pb.shape === 'diamond') {
      ctx.moveTo(sz * 1.15, 0);
      ctx.lineTo(0, -sz * 0.55);
      ctx.lineTo(-sz * 1.15, 0);
      ctx.lineTo(0, sz * 0.55);
    } else {
      ctx.moveTo(sz * 1.1, 0);
      ctx.lineTo(-sz * 0.72, -sz * 0.68);
      ctx.lineTo(-sz * 0.45, sz * 0.74);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawStationAtmosphere(ctx, state, foreground) {
  const x0 = T.WALL_PAD;
  const y0 = T.TOP_HUD_H + 20;
  const w = T.DOOR_ZONE_X - x0;
  const h = T.WORLD_H - T.WALL_PAD - y0;
  const stIdx = state.mode === 'mainline' ? state.stationIndex : state.mode === 'blitz' ? 3 : 0;

  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, y0, w, h);
  ctx.clip();

  if (!foreground) {
    // Floor-level environmental graphic lighting per station (6 balanced stations!)
    if (stIdx === 0 || stIdx === 2) {
      // ST-01 & ST-03: Crisp late-night fluorescent overhead light shafts
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      for (let i = 0; i < 3; i++) {
        const bx = x0 + 90 + i * 250;
        ctx.beginPath();
        ctx.moveTo(bx, y0);
        ctx.lineTo(bx + 110, y0);
        ctx.lineTo(bx + 40, y0 + h);
        ctx.lineTo(bx - 70, y0 + h);
        ctx.closePath();
        ctx.fill();
      }
    } else if (stIdx === 1) {
      // ST-02: Storm Transfer (Boss 1 Umbrella Ronin) — wet cool cyan reflection bands
      ctx.fillStyle = 'rgba(0, 209, 255, 0.08)';
      ctx.fillRect(x0, y0, w, h);
      ctx.fillStyle = 'rgba(0, 209, 255, 0.13)';
      for (let i = 0; i < 4; i++) {
        const bx = x0 + 40 + i * 210;
        ctx.beginPath();
        ctx.moveTo(bx, y0);
        ctx.lineTo(bx + 64, y0);
        ctx.lineTo(bx - 40, y0 + h);
        ctx.lineTo(bx - 104, y0 + h);
        ctx.closePath();
        ctx.fill();
      }
    } else if (stIdx === 3) {
      // ST-04: Drunk Express (Boss 2 Drunk Chief) — warm amber & magenta izakaya neon spill
      ctx.fillStyle = 'rgba(255, 168, 30, 0.09)';
      ctx.beginPath();
      ctx.moveTo(x0, y0 + 20);
      ctx.lineTo(x0 + 360, y0 + 80);
      ctx.lineTo(x0 + 260, y0 + h);
      ctx.lineTo(x0, y0 + h);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 46, 99, 0.08)';
      ctx.beginPath();
      ctx.moveTo(x0, y0 + 180);
      ctx.lineTo(x0 + 290, y0 + 220);
      ctx.lineTo(x0 + 210, y0 + h);
      ctx.lineTo(x0, y0 + h);
      ctx.closePath();
      ctx.fill();
    } else if (stIdx === 4) {
      // ST-05: Rush-hour high-alert magenta edge tint
      const pulse = 0.05 + Math.abs(Math.sin(state.time * 4)) * 0.06;
      ctx.fillStyle = `rgba(255, 46, 99, ${pulse.toFixed(3)})`;
      ctx.fillRect(x0, y0, 44, h);
      ctx.fillRect(x0, y0, w, 24);
      ctx.fillRect(x0, y0 + h - 24, w, 24);
    } else {
      // ST-06: Midnight Finale (Boss 3 Luggage Mecha) — deep dramatic contrast + sweeping yellow spotlights
      ctx.fillStyle = 'rgba(11, 14, 20, 0.16)';
      ctx.fillRect(x0, y0, w, h);
      const sweep = Math.sin(state.time * 1.4) * 140;
      ctx.fillStyle = 'rgba(255, 210, 30, 0.09)';
      ctx.beginPath();
      ctx.moveTo(x0 + 260 + sweep, y0);
      ctx.lineTo(x0 + 400 + sweep, y0);
      ctx.lineTo(x0 + 240 - sweep * 0.5, y0 + h);
      ctx.lineTo(x0 + 100 - sweep * 0.5, y0 + h);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    // Foreground anomaly effects: Rain Slick ink rain, Blackout Surge high-contrast vignette, Express suction wind!
    if (stIdx === 1 || state.anomalyId === 'rain_slick') {
      ctx.strokeStyle = state.anomalyId === 'rain_slick' ? 'rgba(9, 10, 13, 0.42)' : 'rgba(9, 10, 13, 0.32)';
      ctx.lineWidth = state.anomalyId === 'rain_slick' ? 2.0 : 1.6;
      ctx.beginPath();
      const t = state.time * 580;
      const drops = state.anomalyId === 'rain_slick' ? 54 : 38;
      for (let i = 0; i < drops; i++) {
        const rx = x0 + ((i * 97 + t * 0.38) % (w + 120)) - 60;
        const ry = y0 + ((i * 73 + t) % (h + 80)) - 40;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 14, ry + 34);
      }
      ctx.stroke();
    }
    // Live telegraphed Rain Slick lightning strike zones on the platform!
    if (state.lightningStrikes && state.lightningStrikes.length > 0) {
      for (let i = 0; i < state.lightningStrikes.length; i++) {
        const ls = state.lightningStrikes[i];
        const prog = 1 - clamp(ls.timer / ls.duration, 0, 1);
        ctx.save();
        ctx.fillStyle = prog > 0.72 ? 'rgba(0, 209, 255, 0.34)' : 'rgba(0, 209, 255, 0.16)';
        ctx.beginPath();
        ctx.arc(ls.x, ls.y, ls.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = prog > 0.72 ? COLORS.yellow : COLORS.cyan;
        ctx.lineWidth = prog > 0.72 ? 4 : 2.5;
        ctx.beginPath();
        ctx.arc(ls.x, ls.y, ls.r, 0, Math.PI * 2);
        ctx.stroke();
        // Contracting inner charge circle
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ls.x, ls.y, Math.max(6, ls.r * (1 - prog)), 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = prog > 0.72 ? COLORS.yellow : COLORS.cyan;
        ctx.font = '900 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('⚡ 落雷', ls.x, ls.y + 5);
        ctx.restore();
      }
    }
    if (state.anomalyId === 'blackout_surge') {
      if (state.blackoutTimer > 0) {
        // Dramatic station blackout! Darken platform with radial flashlight spotlight around player + glowing red eyes on winding-up enemies!
        const p = state.player;
        const grad = ctx.createRadialGradient(p.x, p.y - 12, 45, p.x, p.y - 12, 210);
        grad.addColorStop(0, 'rgba(9, 10, 13, 0.04)');
        grad.addColorStop(0.6, 'rgba(9, 10, 13, 0.52)');
        grad.addColorStop(1, 'rgba(9, 10, 13, 0.76)');
        ctx.fillStyle = grad;
        ctx.fillRect(x0, y0, w, h);

        // Glowing crimson alert rings on attacking/winding-up enemies so Parry timing stays crystal-clear in the dark!
        for (let i = 0; i < state.enemies.length; i++) {
          const en = state.enemies[i];
          if (!en.alive || (en.aiState !== 'windup' && en.aiState !== 'attack')) continue;
          ctx.strokeStyle = en.aiState === 'attack' ? COLORS.yellow : COLORS.magenta;
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(en.x, en.y - 14, en.r + 10, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else {
        const flicker = Math.sin(state.time * 28) > 0.78 ? 0.16 : 0.06;
        ctx.fillStyle = `rgba(9, 10, 13, ${flicker.toFixed(3)})`;
        ctx.fillRect(x0, y0, w, h);
      }
    }
    if (state.expressState === 'passing') {
      // Dramatic horizontal suction wind ink streaks blowing toward the rushing Express train!
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      const wt = state.time * 1250;
      for (let i = 0; i < 24; i++) {
        const wx = x0 + ((i * 113 + wt) % (w + 140)) - 70;
        const wy = y0 + 20 + ((i * 59) % Math.max(40, h - 40));
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + 78, wy - 16);
      }
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawStageTransition(ctx, tr) {
  // 0.88s Persona-5 / Shonen Jump Twin Steel Commuter Train Door Slam Wipe!
  const p = 1 - clamp(tr.timer / tr.duration, 0, 1);
  // 0.00 -> 0.24: slam shut; 0.24 -> 0.66: hold shut w/ speeding train title card; 0.66 -> 1.0: blast open!
  let closedRatio = 1;
  if (p < 0.24) {
    const t = p / 0.24;
    closedRatio = t * t;
  } else if (p > 0.66) {
    const t = (p - 0.66) / 0.34;
    closedRatio = 1 - t * t;
  }

  const halfW = T.WORLD_W * 0.5;
  const leafW = Math.ceil(halfW * closedRatio);
  const accent = tr.kind === 'to_train' ? COLORS.yellow : COLORS.cyan;

  ctx.save();
  // Left & Right heavy inked commuter train steel door leaves
  for (let side = 0; side < 2; side++) {
    const dx = side === 0 ? 0 : T.WORLD_W - leafW;
    ctx.fillStyle = '#EAE6DC';
    ctx.fillRect(dx, 0, leafW, T.WORLD_H);

    // Commuter car horizontal stripe & recessed manga glass window pane
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(dx, T.WORLD_H * 0.68, leafW, 20);
    ctx.fillStyle = accent;
    ctx.fillRect(dx, T.WORLD_H * 0.68 + 20, leafW, 7);

    // Door glass window with diagonal white manga reflections
    const winX = side === 0 ? leafW - 260 : dx + 44;
    const winW = 216;
    if (leafW > 90) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(dx, 0, leafW, T.WORLD_H);
      ctx.clip();
      ctx.fillStyle = '#141720';
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 5;
      ctx.fillRect(winX, 118, winW, 240);
      ctx.strokeRect(winX, 118, winW, 240);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(winX + 26, 330);
      ctx.lineTo(winX + 120, 140);
      ctx.moveTo(winX + 86, 330);
      ctx.lineTo(winX + 168, 165);
      ctx.stroke();
      ctx.restore();
    }

    // Thick yellow-black rubber door edge seal
    const sealX = side === 0 ? leafW - 14 : dx;
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(sealX, 0, 14, T.WORLD_H);
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(side === 0 ? leafW - 18 : dx + 14, 0, 4, T.WORLD_H);
  }

  // Dramatic manga title slash stamped across the shut steel doors (0.20 -> 0.72)
  if (p >= 0.18 && p <= 0.74) {
    const cardAlpha = p < 0.26 ? (p - 0.18) / 0.08 : p > 0.64 ? (0.74 - p) / 0.1 : 1;
    ctx.save();
    ctx.globalAlpha = clamp(cardAlpha, 0, 1);
    ctx.translate(T.WORLD_W * 0.5, T.WORLD_H * 0.5);
    ctx.rotate(-0.045);

    ctx.fillStyle = '#090A0D';
    ctx.fillRect(-580, -68, 1160, 136);
    ctx.fillStyle = accent;
    ctx.fillRect(-580, -76, 1160, 9);
    ctx.fillRect(-580, 67, 1160, 9);

    // Roaring horizontal manga speedlines cutting through banner
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    const sShift = (p * 1200) % 160;
    for (let i = -3; i <= 3; i++) {
      ctx.moveTo(-540 + sShift, i * 18);
      ctx.lineTo(-340 + sShift, i * 18);
      ctx.moveTo(220 + sShift, i * 18);
      ctx.lineTo(480 + sShift, i * 18);
    }
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = '900 44px sans-serif';
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 8;
    ctx.strokeText(tr.title, 0, 8);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(tr.title, 0, 8);

    ctx.font = '900 14px sans-serif';
    ctx.fillStyle = accent;
    ctx.fillText(tr.sub, 0, 42);
    ctx.restore();
  }

  ctx.restore();
}

function drawBossCutin(ctx, cutin) {
  // GUILTY GEAR / PERSONA 5 / YAKUZA SAKUGA BOSS INTRO CARD (cinema bars + scrolling caution tape + 破框 portrait!)
  const progress = 1 - clamp(cutin.timer / cutin.duration, 0, 1);
  const accent = cutin.isEkidenBoss
    ? '#E63946'
    : cutin.isOkamiBoss
    ? '#C8372D'
    : cutin.isUmbrellaBoss
    ? COLORS.cyan
    : cutin.isChampagneBoss
    ? COLORS.yellow
    : cutin.isMidBoss
    ? COLORS.yellow
    : COLORS.magenta;
  const subAccent = cutin.isEkidenBoss
    ? COLORS.yellow
    : cutin.isOkamiBoss
    ? COLORS.yellow
    : cutin.isUmbrellaBoss
    ? COLORS.yellow
    : cutin.isChampagneBoss
    ? COLORS.magenta
    : cutin.isMidBoss
    ? COLORS.magenta
    : COLORS.cyan;
  const kanjiBg = cutin.isEkidenBoss
    ? '走'
    : cutin.isOkamiBoss
    ? '湯'
    : cutin.isUmbrellaBoss
    ? '傘'
    : cutin.isChampagneBoss
    ? '酒'
    : cutin.isMidBoss
    ? '酔'
    : '荷';
  const stampText = cutin.isEkidenBoss
    ? '駅伝'
    : cutin.isOkamiBoss
    ? '秘湯'
    : cutin.isUmbrellaBoss
    ? '居合'
    : cutin.isChampagneBoss
    ? '一番'
    : cutin.isMidBoss
    ? '泥酔'
    : '特級';

  const enterT = clamp(progress / 0.16, 0, 1);
  const exitT = progress > 0.85 ? (progress - 0.85) / 0.15 : 0;
  const easeOut = 1 - Math.pow(1 - enterT, 3);
  const barH = Math.round(74 * easeOut * (1 - exitT));

  ctx.save();
  // Darkened dramatic manga backdrop + cinema letterbox bars slamming from top & bottom
  ctx.fillStyle = `rgba(9, 10, 13, ${(0.82 * (1 - exitT)).toFixed(3)})`;
  ctx.fillRect(0, 0, T.WORLD_W, T.WORLD_H);
  ctx.fillStyle = '#090A0D';
  ctx.fillRect(0, 0, T.WORLD_W, barH);
  ctx.fillRect(0, T.WORLD_H - barH, T.WORLD_W, barH);
  ctx.fillStyle = accent;
  ctx.fillRect(0, barH - 4, T.WORLD_W, 4);
  ctx.fillRect(0, T.WORLD_H - barH, T.WORLD_W, 4);

  const cx = T.WORLD_W * 0.5;
  const cy = T.WORLD_H * 0.5;
  const slideX = (1 - easeOut) * 380 - exitT * exitT * 460;

  // Opposite-scrolling diagonal caution ticker ribbons
  const scroll = (progress * 440) % 240;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.055);
  for (let side = -1; side <= 1; side += 2) {
    const ty = side < 0 ? -136 : 112;
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(-640, ty, 1280, 24);
    ctx.fillStyle = accent;
    ctx.fillRect(-640, ty + (side < 0 ? 0 : 20), 1280, 4);
    ctx.font = '900 12.5px monospace';
    ctx.fillStyle = side < 0 ? accent : '#FFFFFF';
    ctx.textAlign = 'left';
    const off = side < 0 ? -scroll : scroll - 240;
    for (let x = -640 + off; x < 680; x += 240) {
      ctx.fillText('⚠ WARNING // 終電妨害 Boss // ', x, ty + 16);
    }
  }

  // Main Boss Banner Slab
  ctx.translate(slideX, 0);
  ctx.fillStyle = '#090A0D';
  ctx.fillRect(-640, -104, 1280, 208);
  ctx.fillStyle = accent;
  ctx.fillRect(-640, -108, 1280, 8);
  ctx.fillRect(-640, 100, 1280, 8);

  // Subtle diagonal white speedlines racing behind right title
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  for (let i = 0; i < 6; i++) {
    const lx = -140 + ((progress * 900 + i * 150) % 720);
    ctx.fillRect(lx, -86 + i * 30, 120, 4);
  }
  // Towering faded Kanji watermark behind Boss title
  ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.font = '900 186px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(kanjiBg, 468, 72);

  // OVERSIZED 破框 (Border-Breaking!) Boss Portrait Frame on Left with Sakuga Zoom Drift!
  const zoom = 1.0 + progress * 0.09;
  const bossArtKey = cutin.isEkidenBoss
    ? 'ekiden'
    : cutin.isOkamiBoss
    ? 'okami'
    : cutin.isUmbrellaBoss
    ? 'umbrella'
    : cutin.isChampagneBoss
    ? 'champagne'
    : cutin.isMidBoss
    ? 'chief'
    : 'giant';
  const bossArt = CUTIN_IMAGES[bossArtKey];
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-452, -128);
  ctx.lineTo(-176, -128);
  ctx.lineTo(-226, 128);
  ctx.lineTo(-502, 128);
  ctx.closePath();
  ctx.fillStyle = accent;
  ctx.fill();
  if (bossArt && bossArt.complete && bossArt.naturalWidth > 0) {
    ctx.save();
    ctx.clip();
    ctx.translate(-339, 0);
    ctx.scale(zoom, zoom);
    drawCoverImage(ctx, bossArt, -172, -134, 344, 268);
    ctx.restore();
  } else {
    ctx.save();
    ctx.clip();
    // Stylized Trigger geometric boss bust fallback inside enlarged 破框 frame!
    ctx.fillStyle = '#141720';
    ctx.fillRect(-510, -134, 340, 268);
    // Bold accent half-burst behind bust
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(-510, -134);
    ctx.lineTo(-260, -134);
    ctx.lineTo(-340, 134);
    ctx.lineTo(-510, 134);
    ctx.closePath();
    ctx.fill();
    ctx.translate(-338, 12);
    ctx.scale(zoom * 1.42, zoom * 1.42);
    if (cutin.isUmbrellaBoss) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 12, 54, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -48);
      ctx.lineTo(0, 44);
      ctx.moveTo(0, -42);
      ctx.lineTo(-32, 12);
      ctx.moveTo(0, -42);
      ctx.lineTo(32, 12);
      ctx.stroke();
      ctx.fillStyle = '#090A0D';
      ctx.fillRect(-34, 18, 28, 13);
      ctx.fillRect(6, 18, 28, 13);
      ctx.fillRect(-6, 21, 12, 4);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-28, 21);
      ctx.lineTo(-18, 28);
      ctx.moveTo(12, 21);
      ctx.lineTo(22, 28);
      ctx.stroke();
    } else if (cutin.isChampagneBoss) {
      // Fallback Trigger-style vector portrait for Shinjuku Champagne Tower King!
      ctx.fillStyle = '#FAF8F2';
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 4;
      ctx.fillRect(-38, -24, 76, 66);
      ctx.strokeRect(-38, -24, 76, 66);
      ctx.fillStyle = '#090A0D';
      ctx.beginPath();
      ctx.moveTo(-18, -24);
      ctx.lineTo(18, -24);
      ctx.lineTo(0, 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = COLORS.yellow;
      ctx.fillRect(-24, -24, 8, 36);
      ctx.fillRect(16, -24, 8, 36);
      ctx.fillStyle = '#090A0D';
      ctx.beginPath();
      ctx.moveTo(-30, -32);
      ctx.quadraticCurveTo(-18, -68, 28, -56);
      ctx.quadraticCurveTo(38, -36, 16, -28);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = COLORS.yellow;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = COLORS.cyan;
      ctx.fillRect(-6, -34, 28, 11);
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-6, -34, 28, 11);
    } else if (cutin.isMidBoss) {
      ctx.fillStyle = '#1B202C';
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 4;
      ctx.fillRect(-38, -28, 76, 68);
      ctx.strokeRect(-38, -28, 76, 68);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(-22, -28);
      ctx.lineTo(0, 8);
      ctx.lineTo(22, -28);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = COLORS.magenta;
      ctx.beginPath();
      ctx.moveTo(-6, -12);
      ctx.lineTo(14, 38);
      ctx.lineTo(-8, 38);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = COLORS.yellow;
      ctx.fillRect(-44, -44, 88, 16);
      ctx.strokeRect(-44, -44, 88, 16);
    } else {
      ctx.fillStyle = '#232733';
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 4;
      ctx.fillRect(-48, -42, 96, 42);
      ctx.strokeRect(-48, -42, 96, 42);
      ctx.fillStyle = COLORS.yellow;
      ctx.fillRect(14, -56, 30, 22);
      ctx.strokeRect(14, -56, 30, 22);
      ctx.fillStyle = '#FAF8F2';
      ctx.fillRect(-44, 16, 88, 30);
      ctx.strokeRect(-44, 16, 88, 30);
      ctx.fillStyle = COLORS.cyan;
      ctx.beginPath();
      ctx.ellipse(0, 18, 34, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FAF7EE';
      ctx.beginPath();
      ctx.arc(0, -6, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#090A0D';
      ctx.fillRect(-26, -32, 52, 14);
      ctx.fillRect(-22, -16, 19, 10);
      ctx.fillRect(3, -16, 19, 10);
      ctx.fillRect(-4, -14, 8, 4);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-13, 2, 26, 10);
      ctx.strokeRect(-13, 2, 26, 10);
    }
    ctx.restore();
  }
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.restore();

  // Staggered Slamming Boss Name + Chromatic Registration Offset + Tactical Counter Pill!
  const nameT = clamp((progress - 0.1) / 0.18, 0, 1);
  const nameScale = 1 + Math.pow(1 - nameT, 2) * 0.45;
  ctx.save();
  ctx.translate(-156, 8);
  ctx.scale(nameScale, nameScale);
  ctx.textAlign = 'left';

  // Blinking warning kicker pill
  ctx.fillStyle = accent;
  ctx.fillRect(0, -66, 290, 24);
  ctx.fillStyle = '#090A0D';
  ctx.font = '900 13.5px monospace';
  ctx.fillText(`⚠ ${cutin.sub}`, 10, -49);

  // Oversized Boss Name with Trigger offset shadow
  ctx.font = '900 46px sans-serif';
  ctx.fillStyle = subAccent;
  ctx.fillText(cutin.title, 4, 15);
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 9;
  ctx.strokeText(cutin.title, 0, 12);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(cutin.title, 0, 12);

  // Tactical counter-play strip
  ctx.fillStyle = '#1C212E';
  ctx.fillRect(0, 30, 488, 28);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 30, 6, 28);
  ctx.font = '900 13.5px sans-serif';
  ctx.fillText(
    cutin.isEkidenBoss
      ? '破局提示：右键弹反高速冲刺或拉木箱绊倒 / 二阶段拦下接棒员 → 爆灌左侧车门!!'
      : cutin.isOkamiBoss
      ? '破局提示：反踹温泉木桶破甲 / 右键「破浪弹反」秘汤海啸触发绝闪 → 塞进左侧车门!!'
      : cutin.isUmbrellaBoss
      ? '破局提示：绕背或蓄力重推破伞盾 / 弹反暴雨居合与扇形水刃 → 塞门重创!!'
      : cutin.isChampagneBoss
      ? '破局提示：击碎黄金香槟塔层层索赔 / 弹反 5 连瓶塞与飘移推车 → 塞进左右双轨!!'
      : cutin.isMidBoss
      ? '破局提示：右键弹反三连醉步与回旋公文包 → 狠推进右侧电车门!!'
      : '破局提示：破甲弹反 / 跨轨躲避失控行李车 → 全力塞门重创!!',
    14,
    49
  );
  ctx.restore();

  // Slamming Boss Classification Stamp at progress >= 0.36
  if (progress > 0.36) {
    const stT = clamp((progress - 0.36) / 0.12, 0, 1);
    const stScale = 1 + Math.pow(1 - stT, 2) * 1.1;
    ctx.save();
    ctx.translate(402, -44);
    ctx.scale(stScale, stScale);
    drawHankoStamp(ctx, 0, 0, 32, stampText, -0.2, accent);
    ctx.restore();
  }

  ctx.restore();
  ctx.restore();
}

function drawBossFinisherOverlay(ctx, vfx) {
  const fb = vfx.finisherBanner;
  if (!fb) return;
  const p = 1 - clamp(fb.timer / fb.duration, 0, 1);
  const alpha = p < 0.1 ? p / 0.1 : p > 0.78 ? (1 - p) / 0.22 : 1;
  const slamScale = 1 + Math.pow(1 - clamp(p / 0.16, 0, 1), 2) * 0.75;
  const cx = T.WORLD_W * 0.5;
  const cy = T.WORLD_H * 0.5;

  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);

  // Cinema Letterbox Bars slamming top & bottom during Slow-Mo Boss Finisher!
  const barH = Math.round(52 * clamp(p < 0.12 ? p / 0.12 : p > 0.8 ? (1 - p) / 0.2 : 1, 0, 1));
  ctx.fillStyle = '#090A0D';
  ctx.fillRect(0, 0, T.WORLD_W, barH);
  ctx.fillRect(0, T.WORLD_H - barH, T.WORLD_W, barH);
  ctx.fillStyle = fb.accent;
  ctx.fillRect(0, barH - 4, T.WORLD_W, 4);
  ctx.fillRect(0, T.WORLD_H - barH, T.WORLD_W, 4);

  // High-contrast outer-edge B&W manga concentration lines during Slow-Mo!
  if (vfx.slowMoTimer > 0) {
    ctx.fillStyle = 'rgba(9, 10, 13, 0.78)';
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2 + p * 0.35;
      const innerR = 320 + (i % 3) * 28;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * innerR, cy + Math.sin(a) * innerR);
      ctx.lineTo(cx + Math.cos(a - 0.026) * 660, cy + Math.sin(a - 0.026) * 660);
      ctx.lineTo(cx + Math.cos(a + 0.026) * 660, cy + Math.sin(a + 0.026) * 660);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Skewed Dramatic Anime Finisher Slash Banner across center-top!
  ctx.translate(cx, 252);
  ctx.rotate(-0.05);
  ctx.scale(slamScale, slamScale);

  ctx.fillStyle = '#090A0D';
  ctx.fillRect(-420, -56, 840, 112);
  ctx.fillStyle = fb.accent;
  ctx.fillRect(-420, -64, 840, 10);
  ctx.fillRect(-420, 54, 840, 10);

  ctx.textAlign = 'center';
  ctx.font = '900 58px sans-serif';
  ctx.fillStyle = COLORS.cyan;
  ctx.fillText(fb.title, -5, 16);
  ctx.fillStyle = COLORS.magenta;
  ctx.fillText(fb.title, 5, 22);
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 10;
  ctx.strokeText(fb.title, 0, 19);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(fb.title, 0, 19);

  ctx.font = '900 16px sans-serif';
  ctx.fillStyle = fb.accent;
  ctx.fillText(fb.sub, 0, 44);

  ctx.restore();
}

function drawStarbursts(ctx, bursts) {
  for (let i = 0; i < bursts.length; i++) {
    const b = bursts[i];
    const t = clamp(b.life / b.maxLife, 0, 1);
    const r = b.radius * (1.15 - t * 0.35);

    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.fillStyle = b.color;
    ctx.strokeStyle = COLORS.black;
    ctx.lineWidth = 3;

    // Sharp 4-point cross starburst
    ctx.beginPath();
    const inner = r * 0.16 * t;
    ctx.moveTo(0, -r);
    ctx.lineTo(inner, -inner);
    ctx.lineTo(r, 0);
    ctx.lineTo(inner, inner);
    ctx.lineTo(0, r);
    ctx.lineTo(-inner, inner);
    ctx.lineTo(-r, 0);
    ctx.lineTo(-inner, -inner);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawDojoAndTimingOverlay(ctx, state) {
  // 1. Precision Millisecond Parry Timing Ruler (shown in Dojo OR whenever Settings "实战时序条" is ON!)
  const tf = state.timingFeedback;
  if (tf && tf.timer > 0) {
    const alpha = clamp(tf.timer / 0.35, 0, 1);
    const cx = T.WORLD_W * 0.5;
    const by = T.TOP_HUD_H + 14;
    const barW = 296;
    const barH = 12;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(9, 10, 13, 0.88)';
    ctx.strokeStyle =
      tf.status === 'perfect' || tf.status === 'shunpo'
        ? COLORS.cyan
        : tf.status === 'early'
        ? COLORS.yellow
        : COLORS.magenta;
    ctx.lineWidth = 2.4;
    ctx.fillRect(cx - 178, by, 356, 46);
    ctx.strokeRect(cx - 178, by, 356, 46);

    // Ruler track
    const rx = cx - barW * 0.5;
    const ry = by + 26;
    ctx.fillStyle = '#1B2232';
    ctx.fillRect(rx, ry, barW, barH);
    // Center green/cyan perfect zone
    ctx.fillStyle = 'rgba(0, 209, 255, 0.45)';
    ctx.fillRect(cx - 22, ry, 44, barH);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(cx - 1.5, ry - 2, 3, barH + 4);

    // Marker tick positioned by deltaMs (-240..+240)
    const norm = clamp((tf.deltaMs || 0) / 240, -1, 1);
    const mx = cx + norm * (barW * 0.5 - 6);
    ctx.fillStyle =
      tf.status === 'perfect' || tf.status === 'shunpo'
        ? '#22D98A'
        : tf.status === 'early'
        ? COLORS.yellow
        : COLORS.magenta;
    ctx.fillRect(mx - 4, ry - 3, 8, barH + 6);
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(mx - 4, ry - 3, 8, barH + 6);

    ctx.textAlign = 'center';
    ctx.font = '900 12px sans-serif';
    ctx.fillStyle =
      tf.status === 'perfect' || tf.status === 'shunpo'
        ? COLORS.cyan
        : tf.status === 'early'
        ? COLORS.yellow
        : COLORS.magenta;
    ctx.fillText(tf.label, cx, by + 18, 344);
    ctx.restore();
  }

  // 2. Compact Bottom-Left Dojo Drill Switcher Strip ([1]~[5] keys, zero gameplay clutter!)
  if (state.mode !== 'dojo' || !state.dojo) return;
  const activeIdx = state.dojo.presetIndex || 0;
  const preset = DOJO_PRESETS[activeIdx] || DOJO_PRESETS[0];
  ctx.save();
  const sx = 16;
  const hasBossInDojo = state.enemies.some((e) => e.alive && e.isBoss);
  const sy = hasBossInDojo ? T.WORLD_H - 122 : T.WORLD_H - 64;
  ctx.fillStyle = 'rgba(11, 14, 22, 0.9)';
  ctx.strokeStyle = COLORS.cyan;
  ctx.lineWidth = 2.4;
  ctx.fillRect(sx, sy, 562, 50);
  ctx.strokeRect(sx, sy, 562, 50);

  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.yellow;
  ctx.font = '900 11.5px sans-serif';
  ctx.fillText(
    `🥋 试车道场 · ${preset.sub}   (连胜 ${state.dojo.parryStreak || 0} / 最高 ${state.dojo.bestParryStreak || 0})`,
    sx + 10,
    sy + 18,
    542
  );

  for (let i = 0; i < DOJO_PRESETS.length; i++) {
    const dp = DOJO_PRESETS[i];
    const px = sx + 10 + i * 109;
    const py = sy + 24;
    const on = i === activeIdx;
    ctx.fillStyle = on ? COLORS.yellow : '#1A2131';
    ctx.fillRect(px, py, 104, 20);
    ctx.strokeStyle = on ? '#090A0D' : '#3C4A68';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(px, py, 104, 20);
    ctx.fillStyle = on ? '#090A0D' : '#DCE4F4';
    ctx.font = '900 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`[${dp.key}] ${dp.name}`, px + 52, py + 14, 100);
  }
  ctx.restore();
}

function drawArmorShards(ctx, shards) {
  if (!shards || shards.length === 0) return;
  ctx.save();
  ctx.strokeStyle = '#0B0E14';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < shards.length; i++) {
    const sh = shards[i];
    const t = clamp(sh.life / sh.maxLife, 0, 1);
    ctx.save();
    ctx.globalAlpha = Math.min(1, t * 1.6);
    ctx.translate(sh.x, sh.y);
    ctx.rotate(sh.rot);
    const s = sh.size * (0.65 + t * 0.45);
    ctx.fillStyle = sh.color;
    ctx.beginPath();
    ctx.moveTo(-s, -s * 0.45);
    ctx.lineTo(s * 0.9, -s * 0.75);
    ctx.lineTo(s * 0.55, s * 0.7);
    ctx.lineTo(-s * 0.75, s * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawParticles(ctx, particles, cleanVfx = false) {
  if (cleanVfx && particles.length > 0) {
    // Crisp anti-glare reduced density mode (render 1/4 of sparks cleanly)
    for (let i = 0; i < particles.length; i += 4) {
      const pt = particles[i];
      const t = pt.life / pt.maxLife;
      ctx.save();
      ctx.globalAlpha = 0.72;
      ctx.translate(pt.x, pt.y);
      ctx.fillStyle = pt.color;
      const sz = Math.max(2, pt.size * t * 0.8);
      ctx.fillRect(-sz * 0.5, -sz * 0.5, sz, sz);
      ctx.restore();
    }
    return;
  }
  for (let i = 0; i < particles.length; i++) {
    const pt = particles[i];
    const t = clamp(pt.life / pt.maxLife, 0, 1);
    const sz = pt.size * (0.4 + t * 0.7);
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.rot);
    ctx.fillStyle = pt.color;
    ctx.strokeStyle = COLORS.black;
    ctx.lineWidth = 1.5;

    if (pt.shape === 'paper') {
      // Fluttering overtime report document sheet (Drunk Chief Easter Egg!)
      const pw = sz * 1.15;
      const ph = sz * 1.45;
      ctx.globalAlpha = Math.min(1, t * 2.2);
      ctx.fillRect(-pw * 0.5, -ph * 0.5, pw, ph);
      ctx.strokeRect(-pw * 0.5, -ph * 0.5, pw, ph);
      ctx.strokeStyle = 'rgba(9, 10, 13, 0.55)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-pw * 0.3, -ph * 0.18);
      ctx.lineTo(pw * 0.3, -ph * 0.18);
      ctx.moveTo(-pw * 0.3, ph * 0.08);
      ctx.lineTo(pw * 0.22, ph * 0.08);
      ctx.stroke();
    } else if (pt.shape === 'shard') {
      ctx.beginPath();
      ctx.moveTo(sz * 1.4, 0);
      ctx.lineTo(-sz * 0.8, -sz * 0.6);
      ctx.lineTo(-sz * 0.8, sz * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillRect(-sz * 0.5, -sz * 0.5, sz, sz);
      ctx.strokeRect(-sz * 0.5, -sz * 0.5, sz, sz);
    }
    ctx.restore();
  }
}

function drawComicTexts(ctx, list) {
  // Crisp skewed Shonen Jump manga SFX lettering (compact so Black Flash & ink arcs stay 100% unobstructed!)
  for (let i = 0; i < list.length; i++) {
    const ct = list[i];
    const t = clamp(ct.life / ct.maxLife, 0, 1);
    const pop = t > 0.8 ? 1.16 : 1.0;

    ctx.save();
    ctx.translate(ct.x, ct.y - 10);
    ctx.rotate(ct.rot);
    ctx.transform(1, 0, -0.2, 1, 0, 0);
    ctx.scale(ct.scale * pop, ct.scale * pop);
    ctx.globalAlpha = Math.min(1, t * 2.4);

    ctx.font = '900 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.lineJoin = 'miter';

    // Hard offset black ink drop shadow
    ctx.fillStyle = '#090A0D';
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 6.5;
    ctx.strokeText(ct.text, 3, 3);
    ctx.fillText(ct.text, 3, 3);

    // Thin crisp white pop rim + bold inner ink contour
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 5.5;
    ctx.strokeText(ct.text, 0, 0);

    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 3.2;
    ctx.strokeText(ct.text, 0, 0);
    ctx.fillStyle = ct.color;
    ctx.fillText(ct.text, 0, 0);
    ctx.restore();
  }
}

function drawReticle(ctx, pointer, state = null) {
  // Dynamic Railway-Manga 4-Bracket Aim Reticle (contracts on charge, locks on grab, ignites in Color Clash!)
  const p = state && state.player;
  const charging = Boolean(p && p.isChargingVisual);
  const grabbing = Boolean(p && p.action === 'grab_hold');
  const colorRush = Boolean(state && state.colorRushTimer > 0);

  let chargeRatio = 0;
  let chargeFull = false;
  if (charging) {
    const rapid = state.perks && state.perks.has('rapid_charge');
    const cFull = rapid ? T.RAPID_CHARGE_FULL_SEC : T.CHARGE_FULL_SEC;
    chargeRatio = clamp(p.chargeHoldTimer / cFull, 0, 1);
    chargeFull = chargeRatio >= 0.99;
  }

  const gap = charging ? 16 - chargeRatio * 8 : grabbing ? 15 : 11;
  const arm = charging ? 7 : 6;
  const mainColor = chargeFull
    ? COLORS.yellow
    : charging
    ? COLORS.magenta
    : colorRush
    ? COLORS.cyan
    : grabbing
    ? COLORS.yellow
    : COLORS.yellow;

  ctx.save();
  ctx.translate(pointer.x, pointer.y);
  if (colorRush || chargeFull) {
    ctx.rotate((state ? state.time : 0) * 5);
  }

  // Heavy black ink backing for 100% visibility over BOTH white manga paper AND black ink!
  const drawBrackets = (stroke, lw) => {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.beginPath();
    // 4 sharp manga corner brackets
    ctx.moveTo(-gap, -gap + arm);
    ctx.lineTo(-gap, -gap);
    ctx.lineTo(-gap + arm, -gap);
    ctx.moveTo(gap - arm, -gap);
    ctx.lineTo(gap, -gap);
    ctx.lineTo(gap, -gap + arm);
    ctx.moveTo(gap, gap - arm);
    ctx.lineTo(gap, gap);
    ctx.lineTo(gap - arm, gap);
    ctx.moveTo(-gap + arm, gap);
    ctx.lineTo(-gap, gap);
    ctx.lineTo(-gap, gap - arm);
    ctx.stroke();
  };
  drawBrackets('#090A0D', 5.2);
  drawBrackets(mainColor, 2.5);

  // Center pinpoint dot
  ctx.fillStyle = '#090A0D';
  ctx.beginPath();
  ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = colorRush ? COLORS.magenta : '#FFFFFF';
  ctx.beginPath();
  ctx.arc(0, 0, 2.0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}


function drawBossHazardZone(ctx, state) {
  if (state.bossHazardLeftX <= T.WALL_PAD + 1) return;
  const x0 = T.WALL_PAD;
  const y0 = T.TOP_HUD_H;
  const w = state.bossHazardLeftX - x0;
  const h = T.WORLD_H - T.WALL_PAD - y0;

  ctx.save();
  ctx.fillStyle = 'rgba(255, 46, 99, 0.26)';
  ctx.fillRect(x0, y0, w, h);

  // Diagonal hazard caution stripes
  ctx.strokeStyle = 'rgba(255, 210, 30, 0.55)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  for (let y = y0 - w; y < y0 + h + w; y += 34) {
    ctx.moveTo(x0, y);
    ctx.lineTo(x0 + w, y + w);
  }
  ctx.stroke();

  // Sharp closing laser edge
  ctx.fillStyle = COLORS.magenta;
  ctx.fillRect(state.bossHazardLeftX - 5, y0, 6, h);
  ctx.fillStyle = COLORS.yellow;
  ctx.fillRect(state.bossHazardLeftX - 2, y0, 2, h);

  ctx.save();
  ctx.translate(x0 + w * 0.5, y0 + h * 0.5);
  ctx.rotate(-Math.PI * 0.5);
  ctx.fillStyle = COLORS.yellow;
  ctx.strokeStyle = COLORS.black;
  ctx.lineWidth = 4;
  ctx.font = '900 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.strokeText('⚠ 封锁危险区 · 禁止入内 ⚠', 0, 6);
  ctx.fillText('⚠ 封锁危险区 · 禁止入内 ⚠', 0, 6);
  ctx.restore();
  ctx.restore();
}

function drawHazardLanes(ctx, state) {
  if (!state.hazardLanes || state.hazardLanes.length === 0) return;
  const x0 = T.WALL_PAD;
  const x1 = T.DOOR_ZONE_X;
  const laneW = x1 - x0;

  for (let i = 0; i < state.hazardLanes.length; i++) {
    const lane = state.hazardLanes[i];
    const topY = lane.y - lane.halfH;
    const h = lane.halfH * 2;

    ctx.save();
    if (!lane.active) {
      const progress = clamp(1 - lane.telegraphTimer / lane.duration, 0, 1);
      const flash = Math.floor(state.time * 16) % 2 === 0;

      // Full-width crimson danger lane
      ctx.fillStyle = 'rgba(255, 46, 99, 0.16)';
      ctx.fillRect(x0, topY, laneW, h);

      // Left-to-right filling countdown bar
      ctx.fillStyle = flash ? 'rgba(255, 210, 30, 0.34)' : 'rgba(255, 46, 99, 0.36)';
      ctx.fillRect(x0, topY, laneW * progress, h);

      // Crisp yellow/magenta rail borders
      ctx.strokeStyle = progress > 0.72 ? COLORS.yellow : COLORS.magenta;
      ctx.lineWidth = 3;
      ctx.strokeRect(x0, topY, laneW, h);

      // Warning chevrons & text
      ctx.fillStyle = flash ? COLORS.yellow : COLORS.white;
      ctx.strokeStyle = COLORS.black;
      ctx.lineWidth = 4;
      ctx.font = '900 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeText('⚠ 失控行李车高速通过 ▶ ▶ ▶', x0 + laneW * 0.5, lane.y + 5);
      ctx.fillText('⚠ 失控行李车高速通过 ▶ ▶ ▶', x0 + laneW * 0.5, lane.y + 5);
    } else {
      // Faint rail track while cart barrels left -> right
      ctx.fillStyle = 'rgba(255, 46, 99, 0.14)';
      ctx.fillRect(x0, topY, laneW, h);

      // Speeding silver/yellow station luggage cart
      const cx = lane.cartX;
      const cy = lane.y;
      ctx.translate(cx, cy);

      // Speed streaks trailing behind cart
      ctx.strokeStyle = COLORS.yellow;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-36, -12);
      ctx.lineTo(-96, -12);
      ctx.moveTo(-36, 0);
      ctx.lineTo(-114, 0);
      ctx.moveTo(-36, 12);
      ctx.lineTo(-88, 12);
      ctx.stroke();

      // Cart chassis
      ctx.fillStyle = COLORS.trainSilver;
      ctx.strokeStyle = COLORS.black;
      ctx.lineWidth = 3.5;
      ctx.fillRect(-34, -22, 68, 44);
      ctx.strokeRect(-34, -22, 68, 44);

      // Stacked luggage boxes on cart
      ctx.fillStyle = COLORS.magenta;
      ctx.fillRect(-26, -16, 24, 32);
      ctx.strokeRect(-26, -16, 24, 32);
      ctx.fillStyle = COLORS.yellow;
      ctx.fillRect(2, -16, 24, 32);
      ctx.strokeRect(2, -16, 24, 32);

      // Front bumper chevron
      ctx.fillStyle = COLORS.cyan;
      ctx.fillRect(30, -18, 6, 36);
      ctx.strokeRect(30, -18, 6, 36);
    }
    ctx.restore();
  }
}

function drawBossHud(ctx, state) {
  const boss = state.enemies.find((e) => e.alive && e.isBoss);
  if (!boss) return;

  // Flush onto bottom wall border so 0 pixels hide enemies fighting on the arena floor!
  // Also auto-fades cleanly if player or any enemy moves near the bottom edge.
  const bw = 580;
  const bx = T.WORLD_W * 0.5 - bw * 0.5;
  const by = T.WORLD_H - 34;
  const borderCol =
    boss.bossPhase === 2
      ? COLORS.magenta
      : boss.isUmbrellaBoss
      ? COLORS.cyan
      : COLORS.yellow;

  let actorNearBottom = state.player && state.player.y > T.WORLD_H - 118;
  if (!actorNearBottom) {
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      if (e.alive && !e.grabbed && e.y > T.WORLD_H - 118) {
        actorNearBottom = true;
        break;
      }
    }
  }

  ctx.save();
  ctx.globalAlpha = actorNearBottom ? 0.34 : 0.94;
  ctx.fillStyle = 'rgba(11, 14, 20, 0.92)';
  ctx.fillRect(bx - 12, by - 22, bw + 24, 52);
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = 2.6;
  ctx.strokeRect(bx - 12, by - 22, bw + 24, 52);

  // Boss Name & Phase badge
  ctx.textAlign = 'left';
  ctx.fillStyle = borderCol;
  ctx.font = '900 14px sans-serif';
  if (boss.isEkidenBoss) {
    ctx.fillText(
      `箱根中 Boss  箱根驿传 · 铁脚团长  ${
        boss.bossPhase === 2 ? '[ 二阶段：往路冲线 · 拦截接棒员! ]' : '[ 弹反冲刺 / 木箱绊倒 ]'
      }`,
      bx,
      by - 6
    );
  } else if (boss.isOkamiBoss) {
    ctx.fillText(
      `箱根终极 Boss  大涌谷秘汤 · 浮世绘番长  ${
        boss.bossPhase === 2 ? '[ 二阶段：脱衣怒涛海啸 · 右键破浪弹反! ]' : '[ 反踹桧木澡盆破防! ]'
      }`,
      bx,
      by - 6
    );
  } else if (boss.isUmbrellaBoss) {
    ctx.fillText(
      `中 Boss 1  暴雨 · 透明巨伞剑豪  ${boss.bossPhase === 2 ? '[ 二阶段：集中豪雨! ]' : '[ 绕背/重推破伞 · 弹反水刃 ]'}`,
      bx,
      by - 6
    );
  } else if (boss.isEkidenBoss) {
    if (boss.stunTimer > 0) {
      const stunRatio = clamp(boss.stunTimer / 1.9, 0, 1);
      ctx.fillStyle = COLORS.cyan;
      ctx.fillRect(bx, by + 20, bw * stunRatio, 9);
    } else {
      ctx.fillStyle = '#E63946';
      ctx.fillRect(bx, by + 20, bw * 0.25, 9);
      ctx.fillStyle = '#9BA8BF';
      ctx.font = '700 10px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('无霸体护甲 · 右键弹反高速冲刺或拉木箱绊倒 · 二阶段拦截接棒员!', bx + bw * 0.27, by + 28);
    }
  } else if (boss.isMidBoss) {
    ctx.fillText(
      `中 Boss 2  暴走 · 末班醉酒课长  ${boss.bossPhase === 2 ? '[ 二阶段：酒疯暴走! ]' : '[ 弹反折返 / 塞门重创 ]'}`,
      bx,
      by - 6
    );
  } else if (boss.isChampagneBoss) {
    ctx.fillText(
      `新宿终极 Boss 歌舞伎町·香槟塔夜王 ${
        boss.bossPhase === 2
          ? '[ 二阶段：ALL CALL 特大香槟塔! ]'
          : `[ 香槟塔 ${boss.armor}/${boss.maxArmor} · 破一层+¥50万 ]`
      }`,
      bx,
      by - 6
    );
  } else {
    ctx.fillText(
      `终极 Boss  暴走 · 黄金周返乡巨汉  ${boss.bossPhase === 2 ? '[ 二阶段：车门即将关闭! ]' : '[ 一阶段 ]'}`,
      bx,
      by - 6
    );
  }

  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.white;
  ctx.font = '900 13px monospace';
  ctx.fillText(`HP ${Math.max(0, Math.ceil(boss.hp))} / ${boss.maxHp}`, bx + bw, by - 6);

  // HP Bar
  const hpRatio = clamp(boss.hp / boss.maxHp, 0, 1);
  ctx.fillStyle = COLORS.indigoLight;
  ctx.fillRect(bx, by + 2, bw, 14);
  ctx.fillStyle = boss.isUmbrellaBoss
    ? boss.stunTimer > 0
      ? COLORS.yellow
      : COLORS.cyan
    : boss.isChampagneBoss
    ? boss.armor <= 0
      ? COLORS.cyan
      : COLORS.yellow
    : boss.isMidBoss
    ? boss.stunTimer > 0
      ? COLORS.cyan
      : COLORS.yellow
    : boss.armor <= 0
    ? COLORS.cyan
    : COLORS.magenta;
  ctx.fillRect(bx, by + 2, bw * hpRatio, 14);
  // Phase 2 threshold notch (50% Normal, 65% Hard Mode; hidden once already in Phase 2)
  if (boss.bossPhase < 2) {
    const p2Frac =
      state.hardMode && state.mode !== 'tutorial' && state.mode !== 'sandbox' ? 0.65 : 0.5;
    ctx.fillStyle = COLORS.black;
    ctx.fillRect(bx + bw * p2Frac - 1, by + 2, 3, 14);
  }

  // Secondary bar: Umbrella Guard / Stun / Finale Armor
  ctx.fillStyle = COLORS.indigo;
  ctx.fillRect(bx, by + 20, bw, 9);
  if (boss.isUmbrellaBoss) {
    if (boss.stunTimer > 0) {
      const stunRatio = clamp(boss.stunTimer / 1.5, 0, 1);
      ctx.fillStyle = COLORS.yellow;
      ctx.fillRect(bx, by + 20, bw * stunRatio, 9);
    } else if (boss.umbrellaGuardActive) {
      const guardRatio = clamp(boss.aiTimer / T.UMBRELLA_GUARD_SEC, 0, 1);
      ctx.fillStyle = COLORS.cyan;
      ctx.fillRect(bx, by + 20, bw * guardRatio, 9);
    } else {
      ctx.fillStyle = COLORS.cyan;
      ctx.fillRect(bx, by + 20, bw * 0.22, 9);
      ctx.fillStyle = '#9BA8BF';
      ctx.font = '700 10px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('正面撑伞时绕背攻击或蓄力重推破防 · 右键可弹反暴雨居合与 5 发水刃', bx + bw * 0.24, by + 28);
    }
  } else if (boss.isEkidenBoss) {
    if (boss.stunTimer > 0) {
      const stunRatio = clamp(boss.stunTimer / 1.9, 0, 1);
      ctx.fillStyle = COLORS.cyan;
      ctx.fillRect(bx, by + 20, bw * stunRatio, 9);
    } else {
      ctx.fillStyle = '#E63946';
      ctx.fillRect(bx, by + 20, bw * 0.25, 9);
      ctx.fillStyle = '#9BA8BF';
      ctx.font = '700 10px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('无霸体护甲 · 右键弹反高速冲刺或拉木箱绊倒 · 二阶段拦截接棒员!', bx + bw * 0.27, by + 28);
    }
  } else if (boss.isMidBoss) {
    if (boss.stunTimer > 0) {
      const stunRatio = clamp(boss.stunTimer / 1.4, 0, 1);
      ctx.fillStyle = COLORS.cyan;
      ctx.fillRect(bx, by + 20, bw * stunRatio, 9);
    } else {
      ctx.fillStyle = '#FF2E63';
      ctx.fillRect(bx, by + 20, bw * 0.25, 9);
      ctx.fillStyle = '#8F9BB0';
      ctx.font = '700 10px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('无霸体护甲 · 右键弹反三连醉步或回旋公文包可瞬晕', bx + bw * 0.27, by + 28);
    }
  } else if (boss.armor > 0) {
    const segW = (bw - (boss.maxArmor - 1) * 4) / boss.maxArmor;
    for (let i = 0; i < boss.maxArmor; i++) {
      ctx.fillStyle = i < boss.armor ? COLORS.yellow : '#2B3654';
      ctx.fillRect(bx + i * (segW + 4), by + 20, segW, 9);
    }
  } else {
    const stagRatio = clamp(boss.bossStaggerTimer / T.BOSS_STAGGER_SEC, 0, 1);
    ctx.fillStyle = COLORS.cyan;
    ctx.fillRect(bx, by + 20, bw * stagRatio, 9);
  }

  // Phase 2 dramatic top alert banner (customized per Boss!)
  if (state.bossPhase2BannerTimer > 0) {
    const a = clamp(state.bossPhase2BannerTimer / 0.5, 0, 1);
    ctx.globalAlpha = a;
    ctx.fillStyle = COLORS.magenta;
    ctx.fillRect(0, 86, T.WORLD_W, 44);
    ctx.fillStyle = COLORS.yellow;
    ctx.font = '900 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      state.bossPhase2BannerText || '⚠ 车门即将关闭!! 左侧站台收窄 · 全力破甲推进右侧车门 ⚠',
      T.WORLD_W * 0.5,
      116
    );
  }

  ctx.restore();
}

function drawHud(ctx, state, audioMuted, debugEnabled, bgmMuted = false, vfx = null) {
  const p = state.player;

  // SHONEN JUMP × JR HANGING LED DEPARTURE BOARD HEADER (replaces flat web bar!)
  ctx.save();
  ctx.fillStyle = '#090A0D';
  ctx.fillRect(0, 0, T.WORLD_W, T.TOP_HUD_H);
  // Subtle railway steel ceiling rivets & crisp white manga gutter line at bottom
  ctx.fillStyle = '#191D26';
  ctx.fillRect(0, 0, T.WORLD_W, 4);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, T.TOP_HUD_H - 2, T.WORLD_W, 2);

  // LEFT: Skewed JR Line Emblem + 6 Sharp Angular Manga HP Cells + Sleek Dash Arrow Meter
  const isShinjukuStage = state.mode === 'mainline' && state.route === 'shinjuku' && state.stationIndex >= 4;
  const codeText =
    state.stageType === 'train_car'
      ? '急行'
      : state.mode === 'tutorial'
      ? '研修'
      : state.mode === 'mainline'
      ? isShinjukuStage
        ? `0${state.stationIndex + 1}B`
        : `ST0${state.stationIndex + 1}`
      : state.mode === 'blitz'
      ? '60s'
      : 'LAB';
  ctx.save();
  ctx.fillStyle =
    state.stageType === 'train_car'
      ? COLORS.yellow
      : state.mode === 'blitz' || isShinjukuStage
      ? COLORS.magenta
      : '#1E8A58';
  ctx.beginPath();
  ctx.moveTo(16, 12);
  ctx.lineTo(58, 12);
  ctx.lineTo(52, 52);
  ctx.lineTo(10, 52);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = state.stageType === 'train_car' ? '#090A0D' : COLORS.white;
  ctx.font = '900 12px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(codeText, 34, 36);
  ctx.restore();

  // High-contrast HP Heart Badge + 6 Vivid Color-Coded Shonen-Manga HP Cells + Numeric Readout!
  const lowHp = p.hp <= 2;
  const lowHpFlash = lowHp && Math.floor(state.time * 10) % 2 === 0;
  const hpFillCol = state.godMode
    ? COLORS.yellow
    : lowHp
    ? lowHpFlash
      ? '#FFFFFF'
      : COLORS.magenta
    : p.hp === 3
    ? COLORS.yellow
    : '#2EE58D';

  // Crisp ♥ HP label pill
  ctx.fillStyle = lowHp ? COLORS.magenta : '#1C2230';
  ctx.fillRect(64, 11, 24, 17);
  ctx.strokeStyle = lowHp ? COLORS.yellow : '#FFFFFF';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(64, 11, 24, 17);
  ctx.fillStyle = lowHp ? COLORS.yellow : COLORS.magenta;
  ctx.font = '900 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HP', 76, 23);

  for (let i = 0; i < p.maxHp; i++) {
    const bx = 91 + i * 17;
    const filled = i < p.hp;
    ctx.beginPath();
    ctx.moveTo(bx + 3, 11);
    ctx.lineTo(bx + 16, 11);
    ctx.lineTo(bx + 13, 28);
    ctx.lineTo(bx, 28);
    ctx.closePath();
    ctx.fillStyle = filled ? hpFillCol : '#1B202C';
    ctx.fill();
    ctx.strokeStyle = filled ? '#FFFFFF' : '#323B50';
    ctx.lineWidth = filled ? 1.5 : 1.1;
    ctx.stroke();
  }

  // Numeric HP counter right beside cells ("6/6" or pulsing "!1/6"), cleanly left of ux=232
  ctx.textAlign = 'left';
  ctx.fillStyle = lowHp ? (lowHpFlash ? COLORS.yellow : COLORS.magenta) : '#FAF8F2';
  ctx.font = '900 12px monospace';
  ctx.fillText(lowHp ? `!${p.hp}/${p.maxHp}` : `${p.hp}/${p.maxHp}`, 196, 24);

  // Subtle pulsing crimson danger edge vignette when player is at <= 2 HP!
  if (lowHp && state.screen === 'playing' && !state.godMode) {
    const edgeAlpha = 0.14 + Math.abs(Math.sin(state.time * 6.5)) * 0.2;
    ctx.save();
    ctx.strokeStyle = `rgba(255, 46, 99, ${edgeAlpha.toFixed(3)})`;
    ctx.lineWidth = 14;
    ctx.strokeRect(7, T.TOP_HUD_H + 7, T.WORLD_W - 14, T.WORLD_H - T.TOP_HUD_H - 14);
    ctx.restore();
  }

  // Sleek pointed Dash cooldown bar right under HP cells
  const dm =
    state.mode !== 'tutorial' && state.mode !== 'sandbox'
      ? getDifficultyMeta(state.hardMode, state.hardPacts)
      : getDifficultyMeta(false, null);
  const narrowDash = dm.enabled && state.hardPacts && state.hardPacts.has('narrow_window');
  const maxDashCd =
    (state.perks.has('express_transfer') ? T.DASH_COOLDOWN_SEC * 0.65 : T.DASH_COOLDOWN_SEC) *
    (narrowDash ? 1.35 : 1.0);
  const dashReadyRatio = 1 - clamp(p.dashCooldown / maxDashCd, 0, 1);
  ctx.fillStyle = '#1A1F2B';
  ctx.fillRect(64, 34, 152, 6);
  ctx.fillStyle = p.dashBoostTimer > 0 ? COLORS.magenta : dashReadyRatio >= 1 ? COLORS.yellow : COLORS.cyan;
  ctx.fillRect(64, 34, 152 * dashReadyRatio, 6);

  const noHealOn = dm.enabled && state.hardPacts && state.hardPacts.has('no_heal');
  const healEvery =
    dm.enabled && state.hardPacts && state.hardPacts.has('thin_uniform')
      ? T.DOOR_KO_HEAL_EVERY + 1
      : T.DOOR_KO_HEAL_EVERY;

  ctx.fillStyle = noHealOn ? COLORS.magenta : '#9BA5B8';
  ctx.font = '800 10px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(
    (noHealOn ? '🚫禁疗' : `塞门${state.doorHealProgress}/${healEvery}`) +
      (state.perkOrder.length > 0 ? ` · 词×${state.perkOrder.length}` : '') +
      (state.delayCount > 0 ? ` · 延+${state.delayCount}` : '') +
      (dm.enabled ? ` · 🔥${dm.shortBadge}` : ''),
    66,
    53,
    162
  );

  // CENTER: Authentic JR Hanging LED Departure Signboard (案内表示器) + Glowing Push-Bell Overdrive Gauge!
  const ultRatio = clamp(p.ultCharge / T.ULT_MAX_CHARGE, 0, 1);
  const ultReady = ultRatio >= 1;
  const ultPulse = ultReady && Math.floor(state.time * 12) % 2 === 0;
  const ux = 232;
  const uw = 382;

  // Riveted metallic LED signboard housing
  ctx.fillStyle = '#141820';
  ctx.strokeStyle =
    state.bellWarnTriggered && Math.floor(state.time * 10) % 2 === 0
      ? COLORS.magenta
      : dm.enabled
      ? COLORS.magenta
      : '#363E50';
  ctx.lineWidth = dm.enabled ? 2.6 : 2.2;
  ctx.fillRect(ux, 7, uw, 52);
  ctx.strokeRect(ux, 7, uw, 52);

  // Left green "終電" (or crimson "噩梦") lamp block inside LED housing
  ctx.fillStyle = state.stageType === 'train_car' ? COLORS.magenta : dm.enabled ? COLORS.magenta : '#1EA866';
  ctx.fillRect(ux + 5, 11, 40, 20);
  ctx.fillStyle = dm.enabled ? COLORS.yellow : '#FFFFFF';
  ctx.font = '900 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.stageType === 'train_car' ? '疾驰' : dm.enabled ? '噩梦' : '終電', ux + 25, 25);

  // Glowing Amber/Cyan LED Timetable Text
  const activeAnom = state.anomalyId ? ANOMALY_BY_ID[state.anomalyId] : null;
  const showDwell =
    state.stageType !== 'train_car' &&
    (state.mode === 'mainline' ||
      state.mode === 'blitz' ||
      state.anomalyId === 'overtime_rush' ||
      state.anomalyId === 'express_wind');
  const dwellStr = showDwell
    ? state.expressState !== 'none'
      ? ' | ⚠ 特急通過'
      : state.bellWarnTriggered
      ? ` | 🔔 压哨 ${state.trainDwellTimer.toFixed(1)}s!`
      : ` | 発車 ${state.trainDwellTimer.toFixed(1)}s`
    : '';

  ctx.font = '900 12px monospace';
  ctx.textAlign = 'left';
  if (state.stageType === 'train_car') {
    const carEv = TRAIN_CAR_EVENT_BY_ID[state.trainCarEvent];
    ctx.fillStyle = state.trainCarBrakeState !== 'none' ? COLORS.yellow : (carEv ? carEv.color : COLORS.cyan);
    const monkeyGoal = state.trainCarEvent === 'monkey_heist';
    const killText = monkeyGoal ? `击退 ${state.trainCarKills}/10` : `已清${state.trainCarKills}`;
    const goalTag = state.trainCarDodgerCaught
      ? monkeyGoal
        ? ' [🐒达标·白嫖批条!]'
        : ' [🎫已捕获!]'
      : '';
    ctx.fillText(
      `${carEv ? carEv.name : '车厢急刹突围'} 剩${state.trainCarTimer.toFixed(1)}s | ${killText}${goalTag}`,
      ux + 52,
      25,
      uw - 60
    );
  } else if (state.mode === 'mainline') {
    const st = getActiveStation(state);
    ctx.fillStyle = state.bellWarnTriggered && Math.floor(state.time * 10) % 2 === 0 ? COLORS.magenta : '#FFB830';
    ctx.fillText(
      `${st.name} 波${state.waveIndex + 1}/${st.waves.length}${dwellStr}` +
        (activeAnom ? ` ${activeAnom.short}` : ''),
      ux + 52,
      25,
      uw - 60
    );
  } else if (state.mode === 'tutorial') {
    const stepNum = state.tutorial ? Math.min(4, state.tutorial.step + 1) : 1;
    ctx.fillStyle = '#34E89E';
    ctx.fillText(`新人研修实战引导 ${stepNum}/4 · 无失败教学 [ESC 退出]`, ux + 52, 25, uw - 60);
  } else if (state.mode === 'dojo') {
    const preset = DOJO_PRESETS[(state.dojo && state.dojo.presetIndex) || 0] || DOJO_PRESETS[0];
    const streak = (state.dojo && state.dojo.parryStreak) || 0;
    ctx.fillStyle = COLORS.cyan;
    ctx.fillText(
      `🥋 站台试车 · [${preset.key}] ${preset.name} | 弹反连胜 ${streak} [1~5切项目]`,
      ux + 52,
      25,
      uw - 60
    );
  } else if (state.mode === 'blitz') {
    ctx.fillStyle = state.blitzTimer <= 10 || state.bellWarnTriggered ? COLORS.yellow : '#FFB830';
    ctx.fillText(
      `60s试炼 剩${state.blitzTimer.toFixed(1)}s${dwellStr}` +
        (activeAnom ? ` ${activeAnom.short}` : ''),
      ux + 52,
      25,
      uw - 60
    );
  } else {
    ctx.fillStyle = activeAnom ? activeAnom.color : '#8CE99A';
    ctx.fillText(
      activeAnom
        ? `沙盒 [${activeAnom.short}]${dwellStr} [ZXCFH新怪]`
        : '沙盒 [1~9旧怪 Z X C F H新怪与Boss4 0异象 T车厢 U满气]',
      ux + 52,
      25,
      uw - 60
    );
  }

  // Overdrive Departure Gauge + 3D Bouncing Red Push-Bell Icon when Ready!
  const gx = ux + 6;
  const gw = uw - 42;
  ctx.fillStyle = '#0B0E14';
  ctx.fillRect(gx, 36, gw, 17);
  ctx.fillStyle = ultPulse ? COLORS.yellow : ultReady ? COLORS.magenta : '#D9264E';
  ctx.fillRect(gx, 36, gw * ultRatio, 17);
  ctx.strokeStyle = ultReady ? COLORS.yellow : '#2E3545';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(gx, 36, gw, 17);

  ctx.fillStyle = ultPulse ? '#090A0D' : '#FFFFFF';
  ctx.font = '900 10.5px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    ultReady ? '★ 按 [E / Q] 拍下超载发车铃!! ★' : `超载发车铃充能 ${Math.floor(p.ultCharge)}%`,
    gx + gw * 0.5,
    48
  );

  // Physical Red Departure Push-Bell Button on right end of LED board
  const bellX = ux + uw - 18;
  const bellY = 44 + (ultReady ? Math.sin(state.time * 24) * 1.6 : 0);
  ctx.fillStyle = ultReady ? (ultPulse ? COLORS.yellow : COLORS.magenta) : '#38222B';
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(bellX, bellY, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = ultReady && ultPulse ? '#090A0D' : '#FFFFFF';
  ctx.font = '900 9px monospace';
  ctx.fillText('E', bellX, bellY + 3.5);

  // RIGHT: Popping Skewed Combo Rank Stamp + Mechanical Flip-Digit Taxi-Meter Repair Bill!
  const rx = 622;
  const rank = getComboRank(state.comboCount);
  const popScale = vfx && vfx.comboPopTimer > 0 ? 1 + (vfx.comboPopTimer / 0.22) * 0.28 : 1;
  ctx.save();
  ctx.translate(rx + 28, 34);
  ctx.scale(popScale, popScale);
  ctx.translate(-(rx + 28), -34);
  ctx.fillStyle = rank.color;
  ctx.beginPath();
  ctx.moveTo(rx + 6, 12);
  ctx.lineTo(rx + 54, 12);
  ctx.lineTo(rx + 46, 54);
  ctx.lineTo(rx, 54);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = COLORS.black;
  ctx.font = '900 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(rank.label, rx + 27, 40);
  ctx.restore();

  ctx.fillStyle = '#E2E7F0';
  ctx.font = '800 10px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${state.comboCount}连 · 门${state.doorKoCount} · 车${state.dispatchedTrains}`, rx + 58, 24);

  // Mechanical flip-digit repair bill meter box (leaves x > 812 clear for Contrast + Log buttons!)
  const shownYen = Math.round(vfx ? vfx.displayBillYen : state.repairBillYen);
  ctx.fillStyle = '#151922';
  ctx.strokeStyle = '#E8A838';
  ctx.lineWidth = 1.6;
  ctx.fillRect(rx + 56, 31, 126, 23);
  ctx.strokeRect(rx + 56, 31, 126, 23);
  ctx.fillStyle = '#FFB830';
  ctx.font = '900 12px monospace';
  ctx.fillText(`赔 ¥${shownYen.toLocaleString('en-US')}`, rx + 62, 47);

  // Quiet status badges bottom-right
  const badges = [];
  if (state.godMode) badges.push('GOD');
  if (audioMuted) badges.push('MUTED');
  else if (bgmMuted) badges.push('BGM OFF');
  if (debugEnabled) badges.push('DEBUG');
  if (badges.length > 0) {
    ctx.fillStyle = 'rgba(11, 14, 20, 0.78)';
    const text = badges.join('  ·  ');
    ctx.font = '800 10.5px monospace';
    const tw = ctx.measureText(text).width + 14;
    ctx.fillRect(T.WORLD_W - tw - 12, T.WORLD_H - 26, tw, 18);
    ctx.fillStyle = '#CBD3E1';
    ctx.textAlign = 'right';
    ctx.fillText(text, T.WORLD_W - 19, T.WORLD_H - 13);
  }

  ctx.restore();
}


function drawDebugOverlay(ctx, state, vfx, fps) {
  const p = state.player;
  ctx.save();

  // Right-side Door KO line highlight
  ctx.strokeStyle = COLORS.cyan;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(T.DOOR_ZONE_X, T.TOP_HUD_H);
  ctx.lineTo(T.DOOR_ZONE_X, T.WORLD_H - T.WALL_PAD);
  ctx.stroke();
  ctx.setLineDash([]);

  // Player collision circle, parry radius, grab range
  ctx.strokeStyle = '#00FF88';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(0, 209, 255, 0.55)';
  ctx.beginPath();
  ctx.arc(p.x, p.y, T.PARRY_RADIUS, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 210, 30, 0.5)';
  ctx.beginPath();
  ctx.arc(p.x, p.y, T.GRAB_RANGE, 0, Math.PI * 2);
  ctx.stroke();

  // Player velocity vector
  drawVelVector(ctx, p.x, p.y, p.vx, p.vy, '#00FF88');

  // Active attack hitbox
  if (state.activeHitbox) {
    const h = state.activeHitbox;
    ctx.fillStyle = 'rgba(255, 46, 99, 0.25)';
    ctx.strokeStyle = COLORS.magenta;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Enemies collision circles & velocity vectors
  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    ctx.strokeStyle = e.launched ? COLORS.yellow : COLORS.magenta;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
    ctx.stroke();
    drawVelVector(ctx, e.x, e.y, e.vx, e.vy, COLORS.yellow);

    ctx.fillStyle = COLORS.white;
    ctx.font = '10px monospace';
    ctx.fillText(`${e.aiState} ${Math.round(Math.hypot(e.vx, e.vy))}`, e.x - 24, e.y + e.r + 12);
  }

  // Crates explosion radius preview
  for (let i = 0; i < state.crates.length; i++) {
    const c = state.crates[i];
    ctx.strokeStyle = c.triggered ? COLORS.magenta : 'rgba(255, 210, 30, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(c.x, c.y, T.CRATE_EXPLODE_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Vending machines & glass gates debug shapes
  for (let i = 0; i < state.vendingMachines.length; i++) {
    const vm = state.vendingMachines[i];
    ctx.strokeStyle = COLORS.cyan;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(vm.x, vm.y, vm.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < state.glassGates.length; i++) {
    const g = state.glassGates[i];
    ctx.strokeStyle = COLORS.cyan;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(g.x - g.hw, g.y - g.hh, g.hw * 2, g.hh * 2);
  }

  // Debug telemetry box
  ctx.fillStyle = 'rgba(11, 14, 20, 0.82)';
  ctx.fillRect(14, T.WORLD_H - 92, 350, 78);
  ctx.fillStyle = '#00FF88';
  ctx.font = '11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`FPS: ${fps} | ACT: ${p.action}/${p.phase} | ULT: ${Math.floor(p.ultCharge)}%`, 22, T.WORLD_H - 74);
  ctx.fillText(`HOLD: ${p.chargeHoldTimer.toFixed(2)}s | BUF: ${p.bufferedAction || '-'} | IFR: ${p.iframeTimer.toFixed(2)}`, 22, T.WORLD_H - 58);
  ctx.fillText(`EN:${state.enemies.length} CR:${state.crates.length} VM:${state.vendingMachines.length} GL:${state.glassGates.length} ZN:${state.floorZones.length}`, 22, T.WORLD_H - 42);
  ctx.fillText(`HITSTOP: ${(vfx.hitstopTimer * 1000).toFixed(0)}ms | PEND_EXP: ${state.pendingExplosions.length}`, 22, T.WORLD_H - 26);

  ctx.restore();
}


function drawVelVector(ctx, x, y, vx, vy, color) {
  const spd = Math.hypot(vx, vy);
  if (spd < 8) return;
  const scale = 0.14;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + vx * scale, y + vy * scale);
  ctx.stroke();
}

function isHovered(box, pointer) {
  return (
    pointer &&
    pointer.x >= box.x &&
    pointer.x <= box.x + box.w &&
    pointer.y >= box.y &&
    pointer.y <= box.y + box.h
  );
}

function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight) {
  let line = '';
  let cy = y;
  for (let i = 0; i < text.length; i++) {
    const test = line + text[i];
    if (ctx.measureText(test).width > maxWidth && line.length > 0) {
      ctx.fillText(line, x, cy);
      line = text[i];
      cy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cy);
}

// Helper: Japanese circular crimson Hanko stamp
function drawHankoStamp(ctx, x, y, radius, text, rot = -0.22, color = COLORS.magenta) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, radius - 4, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  if (text.length === 4) {
    ctx.font = `900 ${Math.round(radius * 0.44)}px sans-serif`;
    ctx.fillText(text.slice(0, 2), 0, -2);
    ctx.fillText(text.slice(2, 4), 0, radius * 0.46);
  } else {
    ctx.font = `900 ${Math.round(radius * 0.56)}px sans-serif`;
    ctx.fillText(text, 0, radius * 0.2);
  }
  ctx.restore();
}

// Helper: Authentic notched Japanese JR hard-paper commuter ticket (硬券切符)
function drawJrTicketPath(ctx, x, y, w, h, notchR = 9) {
  const cy = y + h * 0.5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, cy - notchR);
  ctx.arc(x + w, cy, notchR, -Math.PI * 0.5, Math.PI * 0.5, true);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, cy + notchR);
  ctx.arc(x, cy, notchR, Math.PI * 0.5, -Math.PI * 0.5, true);
  ctx.closePath();
}

function drawTitleScreen(ctx, state, pointer, vfx) {
  const t = vfx ? vfx.uiTime : 0;
  ctx.save();

  // LIVE ANIMATED MIDNIGHT STATION WORLD (Zero resume brochure, pure game atmosphere!)
  ctx.fillStyle = '#0B0E14';
  ctx.fillRect(0, 0, T.WORLD_W, T.WORLD_H);

  // Render the live white-paper Shonen Jump manga station & B&W inked commuter train!
  ctx.drawImage(ensurePlatformCache(), 0, 0);
  drawTrainDoorZone(
    ctx,
    { time: t, player: { action: 'idle' }, enemies: [], trainSwapTimer: 0, trainLoadCount: 0 },
    { doorSlamTimer: 0, trainOffsetY: 0, squishedPassengers: [] }
  );
  drawHardWalls(ctx);

  // Live ambient commuters walking across the midnight platform behind the playable cover hero!
  const ambientActors = [
    {
      y: 235,
      kind: 'phone',
      x: 495 + Math.sin(t * 0.55) * 44,
      facing: Math.cos(t * 0.55) >= 0 ? 1 : -1,
      phase: t * 4.5,
    },
    {
      y: 486,
      kind: 'rusher',
      x: 410 + ((t * 58) % 340),
      facing: 1,
      phase: t * 11,
    },
    {
      y: 538,
      kind: 'phone',
      x: 735 - Math.sin(t * 0.4 + 1.2) * 36,
      facing: -1,
      phase: t * 3.8,
    },
  ];
  ambientActors.sort((a, b) => a.y - b.y);

  for (let i = 0; i < ambientActors.length; i++) {
    const a = ambientActors[i];
    if (a.kind === 'player') {
      // Gentle midnight breeze swaying attendant's lanyard ribbon
      const titleRibbon = [
        { x: a.x - 5, y: a.y - 22 },
        { x: a.x - 14, y: a.y - 23 + Math.sin(t * 5) * 2 },
        { x: a.x - 23, y: a.y - 21 + Math.sin(t * 5 - 0.9) * 3.5 },
        { x: a.x - 32, y: a.y - 19 + Math.sin(t * 5 - 1.7) * 5 },
      ];
      drawStationAttendantStandee(
        ctx,
        {
          x: a.x,
          y: a.y,
          z: 0,
          vx: 0,
          vy: 0,
          r: T.PLAYER_RADIUS,
          aimX: 1,
          aimY: 0,
          squashX: 1,
          squashY: 1,
          action: 'idle',
          phase: 'none',
          comboStep: 0,
          hurtFlashTimer: 0,
          demoOverdriveTimer: 0,
          isChargingVisual: false,
        },
        t,
        null,
        { playerRibbon: titleRibbon, stridePhases: new Map() }
      );
    } else if (a.kind === 'rusher') {
      drawEnemy(
        ctx,
        {
          id: -10 - i,
          kind: 'door_rusher',
          x: a.x,
          y: a.y,
          z: 0,
          vx: 65,
          vy: 0,
          r: 20,
          facingX: 1,
          facingY: 0,
          squashX: 1,
          squashY: 1,
          hp: 4,
          maxHp: 4,
          aiState: 'chase',
          stunTimer: 0,
          hitFlashTimer: 0,
          alive: true,
          dying: false,
          grabbed: false,
          launched: false,
          parried: false,
          isBoss: false,
          isMidBoss: false,
          isAmbient: true,
        },
        t,
        false,
        { stridePhases: new Map([[-10 - i, a.phase]]), tumbleAngles: new Map() }
      );
    } else {
      drawEnemy(
        ctx,
        {
          id: -20 - i,
          kind: 'phone_walker',
          x: a.x,
          y: a.y,
          z: 0,
          vx: 30 * a.facing,
          vy: 0,
          r: 20,
          facingX: a.facing,
          facingY: 0,
          squashX: 1,
          squashY: 1,
          hp: 4,
          maxHp: 4,
          aiState: 'chase',
          stunTimer: 0,
          hitFlashTimer: 0,
          alive: true,
          dying: false,
          grabbed: false,
          launched: false,
          parried: false,
          isBoss: false,
          isMidBoss: false,
          isAmbient: true,
        },
        t,
        false,
        { stridePhases: new Map([[-20 - i, a.phase]]), tumbleAngles: new Map() }
      );
    }
  }

  // Crisp black-ink diagonal manga rain lines + wild Jump radial corner speedlines!
  ctx.strokeStyle = 'rgba(9, 10, 13, 0.2)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  const rainT = t * 380;
  for (let i = 0; i < 22; i++) {
    const rx = T.WALL_PAD + ((i * 113 + rainT * 0.28) % (T.DOOR_ZONE_X - T.WALL_PAD));
    const ry = T.TOP_HUD_H + ((i * 79 + rainT) % (T.WORLD_H - T.TOP_HUD_H - T.WALL_PAD));
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 8, ry + 22);
  }
  ctx.stroke();

  // Subtle corner radial ink speedlines framing the whole playable cover spread!
  ctx.save();
  ctx.fillStyle = 'rgba(9, 10, 13, 0.14)';
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(480 + Math.cos(a) * 430, 320 + Math.sin(a) * 430);
    ctx.lineTo(480 + Math.cos(a - 0.018) * 620, 320 + Math.sin(a - 0.018) * 620);
    ctx.lineTo(480 + Math.cos(a + 0.018) * 620, 320 + Math.sin(a + 0.018) * 620);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // TOP-LEFT SHONEN JUMP MASTHEAD SLASH (zero dull gray curtain blocking the platform!)
  ctx.save();
  ctx.translate(46, 78);
  ctx.rotate(-0.03);
  ctx.fillStyle = '#090A0D';
  ctx.fillRect(6, 6, 446, 152);
  ctx.fillStyle = '#FAF8F2';
  ctx.fillRect(0, 0, 446, 152);
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 4.5;
  ctx.strokeRect(0, 0, 446, 152);

  // Diagonal crimson-yellow caution slash across top of title panel
  const secTick = 50 + (Math.floor(t) % 10);
  ctx.fillStyle = '#090A0D';
  ctx.fillRect(0, 0, 446, 26);
  ctx.fillStyle = COLORS.yellow;
  ctx.fillRect(0, 0, 146, 26);
  ctx.fillStyle = '#090A0D';
  ctx.font = '900 11.5px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('周刊终电特大号 · NO.01', 10, 17);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(`平冢站 04号月台  23:59:${secTick}`, 158, 17);

  // Towering hand-inked brush logo: 定刻発車
  ctx.font = '900 84px sans-serif';
  ctx.fillStyle = COLORS.yellow;
  ctx.fillText('定刻発車', 20, 114);
  ctx.fillStyle = COLORS.magenta;
  ctx.fillText('定刻発車', 16, 110);
  ctx.fillStyle = '#090A0D';
  ctx.fillText('定刻発車', 13, 107);

  ctx.fillStyle = '#090A0D';
  ctx.font = '900 12px sans-serif';
  ctx.fillText('白手套站台推手 × 乱斗球灌门 × 200% 彩页爆发', 16, 138);
  ctx.restore();

  // WILD 1 + 3 + 4 ASYMMETRIC COMIC-PANEL & TORN-STICKER PORTALS (clickable OR punchable!)
  const boxes = getUiHitboxes(state);
  const th = state.titleHero;
  const sh = state.titleShatter;

  // --- PORTAL 1 (Bottom-Left): Large Skewed Jump Manga Panel + Yellow-Black '終電厳守' Caution Tape ---
  if (!sh || sh.boxId !== boxes[0].id) {
    const b = boxes[0];
    const hov =
      isHovered(b, pointer) ||
      (th && Math.hypot(th.x - (b.x + b.w * 0.5), th.y - (b.y + b.h * 0.5)) < 140);
    const cx = b.x + b.w * 0.5;
    const cy = b.y + b.h * 0.5;
    const hw = b.w * 0.5;
    const hh = b.h * 0.5;

    ctx.save();
    ctx.translate(cx, cy + (hov ? -6 : 0));
    ctx.rotate(hov ? -0.02 : -0.068);

    // Hard offset black drop-slab
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(-hw + 8, -hh + 8, b.w, b.h);

    // Panel body flips from Stark B&W Manga -> Blazing Yellow-Magenta Color Clash on hover!
    ctx.fillStyle = hov ? COLORS.yellow : '#FAF8F2';
    ctx.fillRect(-hw, -hh, b.w, b.h);

    ctx.save();
    ctx.beginPath();
    ctx.rect(-hw, -hh, b.w, b.h);
    ctx.clip();

    // Radiating Jump speedlines inside panel
    ctx.fillStyle = hov ? 'rgba(255, 46, 99, 0.28)' : 'rgba(9, 10, 13, 0.1)';
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2 + (hov ? t * 2 : 0);
      ctx.beginPath();
      ctx.moveTo(hw * 0.45, 0);
      ctx.lineTo(hw * 0.45 + Math.cos(a) * 260, Math.sin(a) * 260);
      ctx.lineTo(hw * 0.45 + Math.cos(a + 0.08) * 260, Math.sin(a + 0.08) * 260);
      ctx.closePath();
      ctx.fill();
    }

    // Roaring Manga Commuter Train Nose bursting forward from right side of panel!
    const lunge = hov ? -18 + Math.sin(t * 28) * 3 : 0;
    ctx.save();
    ctx.translate(hw - 68 + lunge, 10);
    ctx.fillStyle = '#181B22';
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-54, -42);
    ctx.lineTo(74, -46);
    ctx.lineTo(74, 46);
    ctx.lineTo(-42, 42);
    ctx.lineTo(-64, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Windshield & blazing twin headlights
    ctx.fillStyle = hov ? COLORS.cyan : '#FAF8F2';
    ctx.fillRect(-44, -30, 54, 28);
    ctx.strokeRect(-44, -30, 54, 28);
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(-52, 8, 16, 10);
    ctx.fillRect(-26, 8, 16, 10);
    ctx.fillStyle = COLORS.magenta;
    ctx.fillRect(-46, 26, 110, 8);
    ctx.restore();

    // Top yellow-black caution tape strip "終電厳守 · MAINLINE 01"
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(-hw, -hh, b.w, 26);
    ctx.fillStyle = hov ? COLORS.magenta : COLORS.yellow;
    ctx.fillRect(-hw, -hh, 112, 26);
    ctx.fillStyle = hov ? '#FFFFFF' : '#090A0D';
    ctx.font = '900 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('終電厳守 · 01', -hw + 10, -hh + 17);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'right';
    ctx.fillText('[ 点击 / ENTER / 一拳砸入 ]', hw - 10, -hh + 17);

    // Bold comic title & punchy description
    const titleDm = getDifficultyMeta(state.hardMode, state.hardPacts);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#090A0D';
    ctx.font = '900 25px sans-serif';
    ctx.fillText(titleDm.enabled ? '终电 6 站 · 噩梦' : '终电 6 站主线', -hw + 14, -14, 186);
    ctx.font = '800 12px sans-serif';
    ctx.fillText(
      titleDm.enabled
        ? `已启用：${titleDm.badge}（×${titleDm.billMult.toFixed(2)}）`
        : '随机异象 · 12s 急刹车厢战',
      -hw + 14,
      14,
      180
    );
    ctx.fillText('湘南×新宿×箱根 3 线分歧', -hw + 14, 34, 180);

    // Bottom CTA tag
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(-hw + 14, hh - 36, 152, 26);
    ctx.fillStyle = COLORS.yellow;
    ctx.font = '900 13px sans-serif';
    ctx.fillText('▶ 准点发车 START!', -hw + 24, hh - 19);
    ctx.restore();

    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = hov ? 5.5 : 4;
    ctx.strokeRect(-hw, -hh, b.w, b.h);
    ctx.restore();
  }

  // --- PORTAL 2 (Right-Center): Torn Crimson '遅延号外' Sticker Panel (+5 deg!) ---
  if (!sh || sh.boxId !== boxes[1].id) {
    const b = boxes[1];
    const hov =
      isHovered(b, pointer) ||
      (th && Math.hypot(th.x - (b.x + b.w * 0.5), th.y - (b.y + b.h * 0.5)) < 130);
    const cx = b.x + b.w * 0.5;
    const cy = b.y + b.h * 0.5;
    const hw = b.w * 0.5;
    const hh = b.h * 0.5;
    const vib = hov ? Math.sin(t * 48) * 2.5 : 0;

    ctx.save();
    ctx.translate(cx + vib, cy + (hov ? -6 : 0));
    ctx.rotate(hov ? 0.02 : 0.072);

    ctx.fillStyle = '#090A0D';
    ctx.fillRect(-hw + 7, -hh + 7, b.w, b.h);
    ctx.fillStyle = hov ? COLORS.magenta : '#FAF8F2';
    ctx.fillRect(-hw, -hh, b.w, b.h);

    ctx.save();
    ctx.beginPath();
    ctx.rect(-hw, -hh, b.w, b.h);
    ctx.clip();

    // Jagged Crimson Alert Header
    ctx.fillStyle = hov ? '#090A0D' : COLORS.magenta;
    ctx.fillRect(-hw, -hh, b.w, 28);
    ctx.fillStyle = COLORS.yellow;
    ctx.font = '900 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('⚠ 遅延号外 · 02  [ 速玩入口 ]', -hw + 12, -hh + 19);

    // Big Shaking Red Departure Bell Illustration on Right!
    ctx.save();
    ctx.translate(hw - 50, 12);
    ctx.rotate(Math.sin(t * (hov ? 30 : 8)) * 0.14);
    ctx.fillStyle = '#090A0D';
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hov ? COLORS.yellow : COLORS.magenta;
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = hov ? '#090A0D' : '#FFFFFF';
    ctx.font = '900 16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('60s', 0, 6);
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.fillStyle = hov ? '#FFFFFF' : '#090A0D';
    ctx.font = '900 24px sans-serif';
    ctx.fillText('晚点危机 60秒', -hw + 14, -8);
    ctx.font = '800 12px sans-serif';
    ctx.fillText('开局选词条 · 30s 切车厢急刹战', -hw + 14, 18);
    ctx.fillText('高密度狂暴限时 · 按 [2] 秒开', -hw + 14, 38);

    drawHankoStamp(ctx, -hw + 195, hh - 26, 19, '号外', -0.22, hov ? COLORS.yellow : COLORS.magenta);
    ctx.restore();

    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = hov ? 5 : 3.8;
    ctx.strokeRect(-hw, -hh, b.w, b.h);
    ctx.restore();
  }

  // --- PORTAL 3 (Mid-Right): Full Dramatic Purple-Gold 'BOSS RUSH' Tournament Panel (boxes[5])! ---
  if (boxes[5] && (!sh || sh.boxId !== boxes[5].id)) {
    const b = boxes[5];
    const hov =
      isHovered(b, pointer) ||
      (th && Math.hypot(th.x - (b.x + b.w * 0.5), th.y - (b.y + b.h * 0.5)) < 110);
    const cx = b.x + b.w * 0.5;
    const cy = b.y + b.h * 0.5;
    const hw = b.w * 0.5;
    const hh = b.h * 0.5;
    ctx.save();
    ctx.translate(cx, cy + (hov ? -5 : 0));
    ctx.rotate(hov ? 0.008 : -0.022);
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(-hw + 7, -hh + 7, b.w, b.h);
    ctx.fillStyle = hov ? COLORS.yellow : '#211229';
    ctx.fillRect(-hw, -hh, b.w, b.h);
    // Bold purple-magenta header ribbon
    ctx.fillStyle = hov ? '#090A0D' : '#A832D8';
    ctx.fillRect(-hw, -hh, b.w, 26);
    ctx.fillStyle = COLORS.yellow;
    ctx.font = '900 11.5px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('🏆 全国终电大会 · 03  [ 按 5 ]', -hw + 12, -hh + 18);

    ctx.fillStyle = hov ? '#090A0D' : COLORS.yellow;
    ctx.font = '900 22px sans-serif';
    ctx.fillText('6大Boss连战 · BOSS RUSH', -hw + 14, 0);
    ctx.fillStyle = hov ? '#1A1F2B' : '#F2D6FF';
    ctx.font = '800 11.5px sans-serif';
    ctx.fillText('开局3连抽神装 · 东京×新宿×箱根全Boss竞速!', -hw + 14, 24);
    ctx.fillStyle = hov ? '#090A0D' : COLORS.cyan;
    ctx.font = '800 10.5px sans-serif';
    ctx.fillText('每轮回血+双护卫 · 逐轮升压挑战极限操作', -hw + 14, 43);

    ctx.strokeStyle = hov ? '#090A0D' : '#D966FF';
    ctx.lineWidth = hov ? 5 : 3.5;
    ctx.strokeRect(-hw, -hh, b.w, b.h);
    ctx.restore();
  }

  // --- PORTAL 4 (Bottom-Right): Unified '試運転 · 研修站台' Lab Panel holding Tutorial / Dojo / Sandbox tickets! ---
  {
    const labX = 572;
    const labY = 368;
    const labW = 318;
    const labH = 156;
    ctx.save();
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(labX + 6, labY + 6, labW, labH);
    ctx.fillStyle = '#F4EEE0';
    ctx.fillRect(labX, labY, labW, labH);
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(labX, labY, labW, 28);
    ctx.fillStyle = COLORS.cyan;
    ctx.font = '900 12px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('試運転 LAB // 研修与练手站台', labX + 12, labY + 19);
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(labX, labY, labW, labH);

    const labItems = [
      { box: boxes[3], accent: '#1EA866', tag: '按4', title: '🔰 新人研修 · 1分钟教学' },
      { box: boxes[9], accent: COLORS.magenta, tag: '按6', title: '🥋 试车道场 · 毫秒弹反练手' },
      { box: boxes[2], accent: COLORS.cyan, tag: '按3', title: '🧪 自由沙盒 · 全怪道具测试' },
    ];
    for (let i = 0; i < labItems.length; i++) {
      const it = labItems[i];
      const b = it.box;
      if (!b || (sh && sh.boxId === b.id)) continue;
      const hov =
        isHovered(b, pointer) ||
        (th && Math.hypot(th.x - (b.x + b.w * 0.5), th.y - (b.y + b.h * 0.5)) < 46);
      ctx.save();
      ctx.fillStyle = hov ? COLORS.yellow : '#141822';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = it.accent;
      ctx.fillRect(b.x, b.y, 10, b.h);
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = hov ? 3 : 2.2;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = hov ? '#090A0D' : '#FAF8F2';
      ctx.font = '900 12.5px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(it.title, b.x + 18, b.y + 21);
      ctx.fillStyle = hov ? '#090A0D' : COLORS.yellow;
      ctx.font = '900 10.5px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`[${it.tag}] ▶`, b.x + b.w - 10, b.y + 21);
      ctx.restore();
    }
    ctx.restore();
  }

  // --- PORTAL 5 (Bottom-Left under Mainline): Hard Mode (Base A + Optional B Pacts) Overtime Protocol Stamp ---
  if (boxes[4] && !sh) {
    const b = boxes[4];
    const dm = getDifficultyMeta(state.hardMode, state.hardPacts);
    const hov =
      isHovered(b, pointer) ||
      (th && Math.hypot(th.x - (b.x + b.w * 0.5), th.y - (b.y + b.h * 0.5)) < 96);
    const cx = b.x + b.w * 0.5;
    const cy = b.y + b.h * 0.5;
    const hw = b.w * 0.5;
    const hh = b.h * 0.5;

    ctx.save();
    ctx.translate(cx, cy + (hov ? -3 : 0));
    ctx.rotate(hov ? -0.008 : -0.022);

    ctx.fillStyle = '#090A0D';
    ctx.fillRect(-hw + 5, -hh + 5, b.w, b.h);
    ctx.fillStyle = dm.enabled ? (hov ? COLORS.yellow : '#1E111A') : hov ? COLORS.yellow : '#141822';
    ctx.fillRect(-hw, -hh, b.w, b.h);

    // Left hazard stripe badge
    ctx.fillStyle = dm.enabled ? COLORS.magenta : COLORS.yellow;
    ctx.fillRect(-hw, -hh, 56, b.h);
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(-hw, -hh, 56, b.h);
    ctx.fillStyle = dm.enabled ? COLORS.yellow : '#090A0D';
    ctx.font = '900 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(dm.enabled ? '噩梦' : '难度', -hw + 28, -2);
    ctx.font = '900 11px monospace';
    ctx.fillText(dm.enabled ? `×${dm.billMult.toFixed(2)}` : 'A+B', -hw + 28, 16);

    ctx.textAlign = 'left';
    ctx.fillStyle = hov ? '#090A0D' : dm.enabled ? COLORS.yellow : '#FAF8F2';
    ctx.font = '900 15.5px sans-serif';
    ctx.fillText(
      dm.enabled ? `🔥 ${dm.badge}` : '⚡ 深夜残業协议 · 终电噩梦',
      -hw + 66,
      -5
    );
    ctx.font = '800 11px sans-serif';
    ctx.fillStyle = hov ? '#181C24' : '#B7C2D6';
    ctx.fillText(
      dm.enabled
        ? `已挂 ${dm.pactCount}/${dm.totalPacts} 条加压条约 · 点击或按 [H] 调整`
        : '基础高难 (A) + 8条加压/神罚条约 (B) [按 H]',
      -hw + 66,
      16
    );

    ctx.strokeStyle = dm.enabled ? COLORS.magenta : hov ? '#090A0D' : COLORS.yellow;
    ctx.lineWidth = hov ? 4.2 : 3.0;
    ctx.strokeRect(-hw, -hh, b.w, b.h);
    ctx.restore();
  }

  // --- BOTTOM FULL-WIDTH JR STATION UTILITY BAR (Wardrobe/Badges · Codex · Comics · Settings) ---
  if (!sh) {
    const dockX = 42;
    const dockY = 544;
    const dockW = 848;
    const dockH = 48;
    ctx.save();
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(dockX + 5, dockY + 5, dockW, dockH);
    ctx.fillStyle = '#121620';
    ctx.fillRect(dockX, dockY, dockW, dockH);
    ctx.strokeStyle = COLORS.yellow;
    ctx.lineWidth = 2.8;
    ctx.strokeRect(dockX, dockY, dockW, dockH);

    const badge = BADGE_BY_ID[state.equippedBadge] || BADGE_CHARMS[0];
    const skCnt = state.unlockedSkins ? state.unlockedSkins.size : 1;
    const dockTabs = [
      { box: boxes[6], accent: COLORS.yellow, label: `${badge.icon} 工牌 · 换装 (${skCnt}/${PLAYER_SKINS.length})` },
      { box: boxes[7], accent: '#22D98A', label: '📖 乘客图鉴 · 融合表' },
      { box: boxes[8], accent: COLORS.cyan, label: '📚 末班车漫画刊' },
      { box: boxes[10], accent: COLORS.magenta, label: '⚙ 设置 · 存档码 [O]' },
    ];
    for (let i = 0; i < dockTabs.length; i++) {
      const dt = dockTabs[i];
      const b = dt.box;
      if (!b) continue;
      const hov = isHovered(b, pointer);
      ctx.save();
      ctx.translate(b.x + b.w * 0.5, b.y + b.h * 0.5);
      ctx.transform(1, 0, -0.1, 1, 0, 0);
      ctx.fillStyle = hov ? dt.accent : '#1A202E';
      ctx.fillRect(-b.w * 0.5, -b.h * 0.5, b.w, b.h);
      ctx.strokeStyle = hov ? '#090A0D' : dt.accent;
      ctx.lineWidth = hov ? 3 : 2.2;
      ctx.strokeRect(-b.w * 0.5, -b.h * 0.5, b.w, b.h);
      ctx.transform(1, 0, 0.1, 1, 0, 0);
      ctx.fillStyle = hov ? '#090A0D' : '#FAF8F2';
      ctx.font = '900 12.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(dt.label, 0, 5, b.w - 14);
      ctx.restore();
    }
    ctx.restore();
  }

  // PLAYABLE COVER PROTAGONIST (4 — Move with WASD right on the Title Spread & Dash-Punch any Portal to Start!!)
  if (th) {
    const td = state.titleDash;
    if (td) {
      // Shunpo dash speed-streak connecting origin -> dashing hero!
      ctx.save();
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(td.fromX, td.fromY - 22);
      ctx.lineTo(th.x, th.y - 22);
      ctx.stroke();
      ctx.strokeStyle = COLORS.cyan;
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();

      // Upright cyan dash afterimage silhouettes trailing behind hero!
      if (td.ghosts && td.ghosts.length > 0) {
        drawAfterimages(
          ctx,
          td.ghosts.map((g) => ({
            x: g.x,
            y: g.y,
            faceX: g.faceX,
            life: g.life,
            maxLife: g.maxLife,
            color: COLORS.cyan,
          }))
        );
      }
    }

    if (vfx && vfx.skinParticles && vfx.skinParticles.length > 0) {
      drawSkinParticles(ctx, vfx.skinParticles);
    }
    const face = th.aimX < 0 ? -1 : 1;
    const coverRibbon = [
      { x: th.x - face * 5, y: th.y - 22 },
      { x: th.x - face * 14, y: th.y - 23 + Math.sin(t * 6) * 2 },
      { x: th.x - face * 23, y: th.y - 21 + Math.sin(t * 6 - 0.9) * 3.5 },
      { x: th.x - face * 32, y: th.y - 19 + Math.sin(t * 6 - 1.7) * 5 },
    ];
    drawStationAttendantStandee(
      ctx,
      {
        x: th.x,
        y: th.y,
        z: 0,
        vx: th.vx,
        vy: th.vy,
        r: T.PLAYER_RADIUS,
        aimX: th.aimX,
        aimY: th.aimY,
        squashX: td ? 1.26 : th.punchTimer > 0.1 ? 1.24 : 1,
        squashY: td ? 0.8 : th.punchTimer > 0.1 ? 0.8 : 1,
        action: td ? 'dash' : th.punchTimer > 0 ? 'heavy' : 'idle',
        phase: td ? 'active' : th.punchTimer > 0.08 ? 'active' : 'none',
        comboStep: 2,
        hurtFlashTimer: 0,
        demoOverdriveTimer: 0,
        isChargingVisual: false,
      },
      t,
      { equippedSkin: state.equippedSkin || 'default' },
      { playerRibbon: coverRibbon, stridePhases: new Map([['player', th.stride]]) }
    );

    // Floating crisp manga speech hint right over the playable cover hero (hide during dash/smash!)
    if (!td && !sh) {
      ctx.save();
      ctx.translate(th.x, th.y - 72);
      ctx.fillStyle = '#090A0D';
      ctx.fillRect(-74, -22, 148, 22);
      ctx.fillStyle = COLORS.yellow;
      ctx.font = '900 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('WASD 走动 · 一拳砸开入口!', 0, -7);
      ctx.restore();
    }
  }

  // TITLE PORTAL PUNCH-SHATTER ANIMATION (flying manga shards + Black Flash bolts + invert hitstop!)
  if (sh) {
    const sp = 1 - clamp(sh.timer / sh.duration, 0, 1);

    // 2-frame hard invert flash on smash impact!
    if (sp < 0.1) {
      ctx.save();
      ctx.globalCompositeOperation = 'difference';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, T.WORLD_W, T.WORLD_H);
      ctx.restore();
    }

    // Impact ring expanding out from smashed portal
    ctx.save();
    ctx.strokeStyle = sh.accent;
    ctx.lineWidth = Math.max(2, 10 * (1 - sp));
    ctx.beginPath();
    ctx.arc(sh.cx, sh.cy, 24 + sp * 220, 0, Math.PI * 2);
    ctx.stroke();

    // Jagged Black Flash lightning bolts crackling across shattered portal!
    if (sp < 0.65) {
      for (let i = 0; i < sh.bolts.length; i++) {
        const b = sh.bolts[i];
        ctx.beginPath();
        ctx.moveTo(b.pts[0].x, b.pts[0].y);
        for (let k = 1; k < b.pts.length; k++) ctx.lineTo(b.pts[k].x, b.pts[k].y);
        ctx.strokeStyle = '#090A0D';
        ctx.lineWidth = 8 * (1 - sp);
        ctx.stroke();
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 3 * (1 - sp);
        ctx.stroke();
      }
    }

    // 18 spinning jagged manga panel shards blasting outward!
    for (let i = 0; i < sh.shards.length; i++) {
      const s = sh.shards[i];
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.fillStyle = s.color;
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(-s.w * 0.5, -s.h * 0.4);
      ctx.lineTo(s.w * 0.55, -s.h * 0.25);
      ctx.lineTo(s.w * 0.35, s.h * 0.5);
      ctx.lineTo(-s.w * 0.4, s.h * 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Skewed impact smash SFX!
    ctx.save();
    ctx.translate(sh.cx, sh.cy - sp * 35);
    ctx.transform(1, 0, -0.22, 1, 0, 0);
    ctx.font = '900 40px sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 9;
    ctx.strokeText('ガシャン!! 発車!!', 0, 0);
    ctx.fillStyle = sh.accent;
    ctx.fillText('ガシャン!! 発車!!', 0, 0);
    ctx.restore();
    ctx.restore();
  }

  // JR Arcade Personal Best Ticker Bar along bottom edge of Title Screen (when any record exists!)
  const rec = state.records;
  if (rec && (rec.clears > 0 || rec.bestCombo > 0 || rec.bestBillYen > 0)) {
    ctx.save();
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(0, T.WORLD_H - 30, T.WORLD_W, 30);
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(0, T.WORLD_H - 30, T.WORLD_W, 2);
    const bestTimeStr = rec.bestMainlineSec !== null ? `${rec.bestMainlineSec.toFixed(1)}s` : '--';
    const hardStr =
      rec.bestHardLevel > 0
        ? `  ·  最高难度 ${rec.bestHardLevel >= 9 ? '神罚EX' : rec.bestHardLevel >= 5 ? `炼狱★${rec.bestHardLevel - 1}` : `噩梦Lv.${rec.bestHardLevel}`}`
        : '';
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.yellow;
    ctx.font = '900 12.5px monospace';
    ctx.fillText(
      `★ 湘南线站务纪录  //  6站通关 ${rec.clears} 次  ·  最速 ${bestTimeStr}  ·  最高连击 ${rec.bestCombo}  ·  最高账单 ¥${rec.bestBillYen.toLocaleString('en-US')}${hardStr}`,
      T.WORLD_W * 0.5,
      T.WORLD_H - 10
    );
    ctx.restore();
  } else {
    // Clean bottom ticker whisper when player has no records yet (never overlaps bottom JR dock!)
    ctx.save();
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(0, T.WORLD_H - 28, T.WORLD_W, 28);
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(0, T.WORLD_H - 28, T.WORLD_W, 2);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FAF8F2';
    ctx.font = '800 11.5px sans-serif';
    ctx.fillText('直接点击任意漫画分镜 · 或操控站务员一拳轰碎发车 · 右上角切换护眼/设置/日志', T.WORLD_W * 0.5, T.WORLD_H - 10);
    ctx.restore();
  }

  drawReticle(ctx, pointer, null);
  ctx.restore();
}

function drawStationBanners(ctx, state) {
  if (state.stageType === 'train_car') {
    const elapsed = T.TRAIN_CAR_DURATION_SEC - state.trainCarTimer;
    if (elapsed < 1.35) {
      const alpha = clamp(1.35 - elapsed, 0, 1);
      const carEv = TRAIN_CAR_EVENT_BY_ID[state.trainCarEvent];
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(T.WORLD_W * 0.5, 134);
      ctx.rotate(-0.016);
      ctx.fillStyle = '#090A0D';
      ctx.fillRect(-314, -34, 636, 76);
      ctx.fillStyle = carEv ? carEv.color : COLORS.yellow;
      ctx.fillRect(-320, -40, 636, 76);
      ctx.fillStyle = '#090A0D';
      ctx.fillRect(-320, -40, 18, 76);
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 3.5;
      ctx.strokeRect(-320, -40, 636, 76);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#090A0D';
      ctx.font = '900 24px sans-serif';
      ctx.fillText(carEv ? `${carEv.name} · 12秒突围!!` : '🚄 疾驰车厢 · 12秒急刹突围战!!', 6, -8, 590);
      ctx.font = '800 12.5px sans-serif';
      ctx.fillText(
        carEv ? carEv.sub : '顺着「紧急制动」惯性把乘客踹穿右侧贯通门 ▶ 清满 5 人到站回血！',
        6,
        20,
        595
      );
      ctx.restore();
    }
    return;
  }
  if (state.mode !== 'mainline' && state.mode !== 'boss_rush') return;
  const st = getActiveStation(state);

  if (state.stationClearTimer > 0) {
    ctx.save();
    ctx.translate(T.WORLD_W * 0.5, T.WORLD_H * 0.5);
    ctx.rotate(-0.04);
    ctx.fillStyle = COLORS.black;
    ctx.fillRect(-560, -56, 1120, 112);
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(-560, -62, 1120, 8);
    ctx.fillRect(-560, 54, 1120, 8);

    ctx.textAlign = 'center';
    ctx.font = '900 44px sans-serif';
    ctx.fillStyle = COLORS.cyan;
    ctx.fillText('准点发车!! 本站清空', 0, 8);
    ctx.font = '800 15px sans-serif';
    ctx.fillStyle = COLORS.yellow;
    ctx.fillText(
      state.stationIndex + 1 < getRouteStationCount(state)
        ? state.mode === 'boss_rush'
          ? '击破成功!! 进入赛间抽牌直奔下一位 Boss ▶'
          : '全速发车!! 驶向下一站 ▶'
        : '终电准点运行完毕！',
      0,
      38
    );
    ctx.restore();
  } else if (state.stationIntroTimer > 0) {
    const alpha = clamp(state.stationIntroTimer / 0.45, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(T.WORLD_W * 0.5, 130);
    ctx.rotate(-0.018);
    ctx.fillStyle = COLORS.black;
    ctx.fillRect(-294, -34, 596, 76);
    ctx.fillStyle = '#181A20';
    ctx.fillRect(-300, -40, 596, 76);
    ctx.fillStyle = COLORS.trainStripe;
    ctx.fillRect(-300, -40, 14, 76);
    ctx.strokeStyle = COLORS.yellow;
    ctx.lineWidth = 3;
    ctx.strokeRect(-300, -40, 596, 76);

    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.yellow;
    ctx.font = '900 24px sans-serif';
    ctx.fillText(st.name, 4, -8);
    ctx.fillStyle = COLORS.white;
    ctx.font = '700 13.5px sans-serif';
    const curAnom = state.anomalyId ? ANOMALY_BY_ID[state.anomalyId] : null;
    ctx.fillText(
      curAnom ? `${curAnom.icon} ${curAnom.name}：${curAnom.desc}` : st.subtitle,
      4,
      20,
      570
    );
    ctx.restore();
  }
}

function drawTutorialHudCard(ctx, state) {
  const tut = state.tutorial;
  if (!tut) return;

  const drills = [
    {
      badge: '新人研修 1 / 4 · 三段轻推 + 滑步取消',
      tip: '连点 [左键 / 手机A] 打出三段连推收尾；出招时按 [Space / 手机C] 滑步取消后摇！',
      checks: [
        { label: '打出三段轻推收尾', done: tut.lightComboDone },
        { label: '滑步取消 (Space / C)', done: tut.dashDone },
      ],
    },
    {
      badge: '新人研修 2 / 4 · 满蓄破防重推 + 塞门处决',
      tip: '长按 [左键 / 手机A] 蓄满金光打出「满蓄重推」轰碎行李盾，把敌人推进右侧电车门！',
      checks: [
        { label: '打出蓄力重推 (长按左键 / A)', done: tut.heavyDone },
        { label: '推进右侧电车门处决', done: tut.doorKoDone },
      ],
    },
    {
      badge: '新人研修 3 / 4 · 当身弹反 + 绝闪瞬步押込',
      tip: '红线冲来瞬间按 [右键 / 手机B] 弹反！等敌人身上菱形缩圈亮金时，立刻按 [左键 / A] 触发「绝闪瞬步」！',
      checks: [
        { label: '成功当身弹反 (右键 / B)', done: tut.parryDone },
        { label: '亮金拍点按左键/A 触发「绝闪」', done: tut.shunpoDone },
      ],
    },
    {
      badge: '新人研修 4 / 4 · 结业考核：乱斗球 & 拎起甩飞',
      tip: '自由组合三板斧（或靠近晕眩怪按 [右键 / B] 拎起甩飞），累计塞门 2 人即可合格上岗！',
      checks: [
        { label: `实战塞门处决进度 (${Math.min(2, tut.finalDoors)} / 2)`, done: tut.finalDoors >= 2 },
      ],
    },
  ];

  const cur = drills[Math.min(tut.step, drills.length - 1)];
  const cw = 610;
  const ch = 84;
  const cx = (T.DOOR_ZONE_X + T.WALL_PAD) * 0.5 - cw * 0.5;
  const cy = T.TOP_HUD_H + 10;

  ctx.save();
  ctx.fillStyle = '#090A0D';
  ctx.fillRect(cx + 5, cy + 5, cw, ch);
  ctx.fillStyle = 'rgba(20, 24, 34, 0.94)';
  ctx.fillRect(cx, cy, cw, ch);
  ctx.strokeStyle = tut.stepBannerTimer > 0 ? '#34E89E' : COLORS.yellow;
  ctx.lineWidth = 3;
  ctx.strokeRect(cx, cy, cw, ch);

  // Top emerald badge bar
  ctx.fillStyle = tut.stepBannerTimer > 0 ? '#34E89E' : COLORS.yellow;
  ctx.fillRect(cx, cy, cw, 24);
  ctx.fillStyle = '#090A0D';
  ctx.font = '900 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(
    tut.stepBannerTimer > 0 ? '★ 本项研修合格!! 准备进入下一关 ▶' : `🔰 ${cur.badge}`,
    cx + 12,
    cy + 16.5
  );

  // Clear control tip line
  ctx.fillStyle = '#FAF8F2';
  ctx.font = '800 12.5px sans-serif';
  ctx.fillText(cur.tip, cx + 12, cy + 44);

  // Interactive Checkmarks Row
  let ox = cx + 14;
  for (let i = 0; i < cur.checks.length; i++) {
    const ck = cur.checks[i];
    const txt = `${ck.done ? '✓' : '○'} ${ck.label}`;
    ctx.font = '900 12.5px sans-serif';
    const tw = ctx.measureText(txt).width + 20;
    ctx.fillStyle = ck.done ? '#1E8A58' : '#23293A';
    ctx.fillRect(ox, cy + 54, tw, 22);
    ctx.strokeStyle = ck.done ? '#34E89E' : '#4C5874';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(ox, cy + 54, tw, 22);
    ctx.fillStyle = ck.done ? '#FFFFFF' : '#CBD3E1';
    ctx.fillText(txt, ox + 10, cy + 69);
    ox += tw + 12;
  }

  ctx.restore();
}

function drawTutorialDoneOverlay(ctx, state, pointer) {
  ctx.save();
  ctx.fillStyle = 'rgba(9, 10, 13, 0.88)';
  ctx.fillRect(0, 0, T.WORLD_W, T.WORLD_H);

  const px = 128;
  const py = 126;
  const pw = T.WORLD_W - 256;
  const ph = 264;

  ctx.fillStyle = '#090A0D';
  ctx.fillRect(px + 9, py + 9, pw, ph);
  ctx.fillStyle = '#F5F0E2';
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 4.5;
  ctx.strokeRect(px, py, pw, ph);

  ctx.fillStyle = '#1EA866';
  ctx.fillRect(px, py, pw, 48);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🔰 湘南线新人站务员 · 研修合格证书', T.WORLD_W * 0.5, py + 32);

  ctx.fillStyle = '#090A0D';
  ctx.font = '900 32px sans-serif';
  ctx.fillText('全部核心动作已掌握 · 准点上岗!!', T.WORLD_W * 0.5, py + 112);

  ctx.fillStyle = '#3C4454';
  ctx.font = '800 14.5px sans-serif';
  ctx.fillText('三段连推滑步取消  ·  满蓄重推破盾  ·  当身弹反接「绝闪瞬步」  ·  塞门处决', T.WORLD_W * 0.5, py + 154);
  ctx.fillStyle = '#090A0D';
  ctx.font = '800 14px sans-serif';
  ctx.fillText('提示：攒满右上角红铃按 [E / 発車] 可放超载大招；按 [V] 随时切换护眼对比度。', T.WORLD_W * 0.5, py + 194);

  drawHankoStamp(ctx, px + pw - 58, py + 114, 34, '合格', -0.22, COLORS.magenta);

  const boxes = getUiHitboxes(state);
  const labels = ['[ 1 ] 开启 6 站主线', '[ 2 ] 60秒晚点危机', '[ ESC ] 返回标题'];
  const colors = [COLORS.yellow, COLORS.magenta, COLORS.cyan];
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    const hov = isHovered(b, pointer);
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(b.x + 6, b.y + 6, b.w, b.h);
    ctx.fillStyle = hov ? colors[i] : '#141720';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = colors[i];
    ctx.lineWidth = 3;
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = hov ? '#090A0D' : colors[i];
    ctx.font = '900 17px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(labels[i], b.x + b.w * 0.5, b.y + 34);
  }

  drawReticle(ctx, pointer, null);
  ctx.restore();
}

function drawDraftOverlay(ctx, state, pointer) {
  ctx.save();
  ctx.fillStyle = 'rgba(11, 14, 20, 0.86)';
  ctx.fillRect(0, 0, T.WORLD_W, T.WORLD_H);

  // Diagonal caution-striped railway bulletin header
  ctx.save();
  ctx.translate(T.WORLD_W * 0.5, 74);
  ctx.rotate(-0.012);
  ctx.fillStyle = COLORS.black;
  ctx.fillRect(-362, -28, 740, 74);
  ctx.fillStyle = COLORS.yellow;
  ctx.fillRect(-370, -36, 740, 74);
  ctx.strokeStyle = COLORS.black;
  ctx.lineWidth = 4;
  ctx.strokeRect(-370, -36, 740, 74);
  ctx.fillStyle = COLORS.black;
  ctx.fillRect(-370, -36, 22, 74);

  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.black;
  ctx.font = '900 26px sans-serif';
  ctx.fillText(
    state.draftContext === 'boss_rush_open'
      ? `【🏆 Boss Rush 赛前武装】连续 3 选 1 (还剩 ${state.bossRushDraftsLeft || 1} 次)`
      : state.draftContext === 'bonus_draft' || state.draftContext === 'bonus_blitz_mid'
      ? '【🎫 逃票客悬赏特批】额外免费词条 3 选 1!!'
      : '【站长临时通告】站台战术词条 3 选 1',
    8,
    -2
  );

  ctx.font = '800 12.5px sans-serif';
  const subText =
    state.draftContext === 'boss_rush_open'
      ? '15 秒凑出毕业神装直面 6 大双阶段 Boss — [1] [2] [3] 盖章 / [R] 刷新'
      : state.draftContext === 'bonus_draft' || state.draftContext === 'bonus_blitz_mid'
      ? '抓获黄金逃票客/野猴奖励！先白嫖 1 张批条，选完立刻再领常规站台批条 — [1] [2] [3] / [R] 刷新'
      : state.draftContext === 'blitz_start'
      ? '60 秒晚点危机开局起手强化 — 点击卡片或按 [1] [2] [3] / [R] 刷新'
      : state.draftContext === 'blitz_mid'
      ? '过半加码强化 — 点击卡片或按 [1] [2] [3] / [R] 刷新'
      : `下一站：${getActiveStation(state, Math.min(state.stationIndex + 1, getRouteStationCount(state) - 1)).name}${
          state.route === 'shinjuku' && state.stationIndex >= 3
            ? '（🔀新宿支线!!）'
            : state.route === 'hakone'
            ? '（♨箱根西行线 · 往左塞门!!）'
            : ''
        } — [1] [2] [3] 盖章 / [R] 重新排班`;
  ctx.fillText(subText, 8, 22);
  ctx.restore();

  // v1.4 Purple-Gold Cross-Archetype Fusion Progress / Unlock Hint Pill!
  {
    const coreCounts = { bulldoze: 0, parry: 0, demo: 0 };
    if (state.perkOrder) {
      for (let i = 0; i < state.perkOrder.length; i++) {
        const pk = PERK_BY_ID[state.perkOrder[i]];
        if (pk && coreCounts[pk.archetype] !== undefined) coreCounts[pk.archetype] += 1;
      }
    }
    const unlockedFusions = [];
    if (coreCounts.bulldoze >= 1 && coreCounts.demo >= 1) unlockedFusions.push('活体炸弹筐');
    if (coreCounts.bulldoze >= 1 && coreCounts.parry >= 1) unlockedFusions.push('幻影绝闪冲');
    if (coreCounts.parry >= 1 && coreCounts.demo >= 1) unlockedFusions.push('破产反击风暴');
    const hintText =
      unlockedFusions.length > 0
        ? `✨ 已激活紫金跨系融合池：${unlockedFusions.join(' / ')}`
        : '💡 融合提示：混搭任意两系（推手/当身/拆迁）各≥1张，即可解锁「紫金跨系融合特批」！';
    ctx.save();
    ctx.fillStyle = unlockedFusions.length > 0 ? '#2C143D' : '#141926';
    ctx.strokeStyle = unlockedFusions.length > 0 ? '#D966FF' : '#4E5B78';
    ctx.lineWidth = 2;
    ctx.fillRect(110, 108, T.WORLD_W - 220, 18);
    ctx.strokeRect(110, 108, T.WORLD_W - 220, 18);
    ctx.textAlign = 'center';
    ctx.fillStyle = unlockedFusions.length > 0 ? '#F7D0FF' : '#B9C4DA';
    ctx.font = '800 10.5px sans-serif';
    ctx.fillText(hintText, T.WORLD_W * 0.5, 120.5);
    ctx.restore();
  }

  // UPCOMING RANDOM PLATFORM ANOMALY FORECAST BAR (lets player counter-draft!)
  const nextAnom = state.nextAnomalyId ? ANOMALY_BY_ID[state.nextAnomalyId] : null;
  if (nextAnom) {
    const ax = 110;
    const ay = 128;
    const aw = T.WORLD_W - 220;
    const ah = 46;
    ctx.save();
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(ax + 4, ay + 4, aw, ah);
    ctx.fillStyle = '#191C24';
    ctx.fillRect(ax, ay, aw, ah);
    ctx.fillStyle = nextAnom.color;
    ctx.fillRect(ax, ay, 10, ah);
    ctx.strokeStyle = nextAnom.color;
    ctx.lineWidth = 2.6;
    ctx.strokeRect(ax, ay, aw, ah);

    ctx.textAlign = 'left';
    ctx.fillStyle = nextAnom.color;
    ctx.font = '900 13.5px sans-serif';
    ctx.fillText(`⚠ 下一站实时异象预警：${nextAnom.icon} ${nextAnom.name}`, ax + 20, ay + 19);
    ctx.fillStyle = '#E8E4D8';
    ctx.font = '700 12px sans-serif';
    ctx.fillText(nextAnom.desc, ax + 20, ay + 37);
    ctx.restore();
  }

  const watermarkByArch = { bulldoze: '推', parry: '返', demo: '爆', tech: '技', fusion: '合' };
  const stampByArch = { bulldoze: '推手', parry: '当身', demo: '拆迁', tech: '科技', fusion: '融合' };
  const tilts = [-0.032, 0.008, 0.032];

  const boxes = getUiHitboxes(state);
  let rerollBox = null;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (b.id === 'draft_reroll') {
      rerollBox = b;
      continue;
    }
    const perk = state.draftChoices[b.index];
    if (!perk) continue;
    const arch = ARCHETYPES[perk.archetype] || ARCHETYPES.bulldoze;
    const hov = isHovered(b, pointer);
    const cx = b.x + b.w * 0.5;
    const cy = b.y + b.h * 0.5;

    ctx.save();
    ctx.translate(cx, cy + (hov ? -10 : 0));
    ctx.rotate(hov ? 0 : tilts[b.index % tilts.length]);

    const hw = b.w * 0.5;
    const hh = b.h * 0.5;
    const isWaiver = perk.archetype === 'demo';
    const isFusion = perk.archetype === 'fusion';
    const isTech = perk.archetype === 'tech';

    // OFFICIAL JAPANESE RAILWAY EMERGENCY SLIP / LIABILITY WAIVER / PURPLE-GOLD FUSION ORDER!
    ctx.fillStyle = COLORS.black;
    ctx.fillRect(-hw + 8, -hh + 8, b.w, b.h);

    ctx.fillStyle = isFusion ? (hov ? '#231636' : '#19102A') : hov ? '#FFFDF7' : '#F4EEE0';
    ctx.fillRect(-hw, -hh, b.w, b.h);
    ctx.strokeStyle = isFusion ? COLORS.yellow : hov ? arch.color : '#090A0D';
    ctx.lineWidth = isFusion || hov ? 5 : 3.5;
    ctx.strokeRect(-hw, -hh, b.w, b.h);

    // Subtle paper binder punch holes on left edge
    ctx.fillStyle = isFusion ? COLORS.yellow : '#141720';
    ctx.beginPath();
    ctx.arc(-hw + 11, -hh + 72, 4, 0, Math.PI * 2);
    ctx.arc(-hw + 11, hh - 72, 4, 0, Math.PI * 2);
    ctx.fill();

    // Big faded kanji watermark inside document
    ctx.save();
    ctx.beginPath();
    ctx.rect(-hw, -hh, b.w, b.h);
    ctx.clip();
    ctx.fillStyle = isFusion ? 'rgba(255, 210, 30, 0.09)' : 'rgba(9, 10, 13, 0.06)';
    ctx.font = '900 164px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(watermarkByArch[perk.archetype] || '铁', 36, 92);
    ctx.restore();

    // Top document header bar: Official Duty vs Liability Waiver vs Tech vs Purple-Gold Fusion!
    ctx.fillStyle = isFusion ? '#C45BFF' : isWaiver ? COLORS.magenta : isTech ? '#0F3D2E' : '#090A0D';
    ctx.fillRect(-hw, -hh, b.w, 38);
    ctx.fillStyle = isFusion ? COLORS.yellow : isWaiver ? '#FFFFFF' : arch.color;
    ctx.font = '900 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(
      isFusion
        ? `★ 紫金跨系融合 · ${perk.tag}`
        : isWaiver
        ? `⚠ 违规免责特批 · ${perk.tag}`
        : isTech
        ? `⚡ 站务黑科技 · ${perk.tag}`
        : `📋 正规执勤批条 · ${perk.tag}`,
      -hw + 14,
      -hh + 24
    );

    // Highlight Golden Synergy Ribbon if picking this card completes a Cross-Synergy!
    const completedSyn = CROSS_SYNERGIES.find(
      (syn) =>
        Array.isArray(syn.requires) &&
        syn.requires.includes(perk.id) &&
        syn.requires.every((pid) => pid === perk.id || (state.perks && state.perks.has(pid)))
    );
    if (completedSyn) {
      ctx.save();
      ctx.fillStyle = COLORS.yellow;
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 2.6;
      ctx.fillRect(-hw + 10, -hh - 22, b.w - 20, 22);
      ctx.strokeRect(-hw + 10, -hh - 22, b.w - 20, 22);
      ctx.fillStyle = '#090A0D';
      ctx.font = '900 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`⚡ 可激活融合：【${completedSyn.name}】`, 0, -hh - 7, b.w - 28);
      ctx.restore();
    }

    // Official Hanko approval stamp!
    drawHankoStamp(
      ctx,
      hw - 32,
      -hh + 68,
      22,
      isWaiver ? '免责' : stampByArch[perk.archetype] || '批准',
      -0.25,
      isFusion ? COLORS.yellow : isTech ? '#22D98A' : COLORS.magenta
    );

    ctx.fillStyle = isFusion ? COLORS.yellow : '#090A0D';
    ctx.font = '900 24px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(perk.name, -hw + 22, -hh + 92);

    ctx.fillStyle = isFusion ? COLORS.yellow : isWaiver ? COLORS.magenta : isTech ? '#22D98A' : '#090A0D';
    ctx.fillRect(-hw + 22, -hh + 104, b.w - 44, 3);

    // Liability / Archetype micro-tag
    ctx.fillStyle = isFusion ? '#E2B8FF' : isWaiver ? '#B8133E' : isTech ? '#167A56' : '#3A4354';
    ctx.font = '800 11px sans-serif';
    ctx.fillText(
      isFusion
        ? '稀有双流派融合解锁 · 改变底层战斗规则!'
        : isWaiver
        ? '风险：拆迁赔偿费大幅飙升（站长血压警告）'
        : isTech
        ? '通用黑科技 · 任意流派皆可自由变轨'
        : `流派：${arch.label} · 规范执勤零额外罚单`,
      -hw + 22,
      -hh + 124
    );

    const perkDesc =
      perk.id === 'zero_delay' &&
      state.hardMode &&
      state.mode !== 'tutorial' &&
      state.mode !== 'sandbox' &&
      state.hardPacts &&
      state.hardPacts.has('no_heal')
        ? '弹反立刻刷新滑步 CD；【禁疗转化】回血变为 1.2s 护体金身无敌 + 22% 超载发车充能（每站限 2 次）！'
        : perk.desc;
    ctx.fillStyle = isFusion ? '#FAF8F2' : '#181B24';
    ctx.font = '700 14.2px sans-serif';
    drawWrappedText(ctx, perkDesc, -hw + 22, -hh + 150, b.w - 42, 23);

    // Bottom stamp sign-off button
    ctx.fillStyle = hov ? (isFusion ? COLORS.yellow : arch.color) : isFusion ? '#C45BFF' : '#090A0D';
    ctx.fillRect(-hw + 20, hh - 52, b.w - 40, 36);
    ctx.strokeStyle = isFusion ? COLORS.yellow : '#090A0D';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-hw + 20, hh - 52, b.w - 40, 36);
    ctx.fillStyle = hov ? '#090A0D' : '#FFFFFF';
    ctx.font = '900 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      isFusion
        ? `[ ${b.index + 1} ] 签署紫金特批`
        : isWaiver
        ? `[ ${b.index + 1} ] 签字免责 · 选用`
        : `[ ${b.index + 1} ] 盖章领取`,
      0,
      hh - 29
    );

    ctx.restore();
  }

  // Clickable Draft Reroll Button ([R] 重新排班)
  if (rerollBox) {
    const left = state.draftRerollsLeft || 0;
    const canRoll = left > 0;
    const hovR = canRoll && isHovered(rerollBox, pointer);
    ctx.save();
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(rerollBox.x + 4, rerollBox.y + 4, rerollBox.w, rerollBox.h);
    ctx.fillStyle = !canRoll ? '#1D212B' : hovR ? COLORS.cyan : '#141926';
    ctx.strokeStyle = !canRoll ? '#495266' : hovR ? '#FFFFFF' : COLORS.cyan;
    ctx.lineWidth = 2.5;
    ctx.fillRect(rerollBox.x, rerollBox.y, rerollBox.w, rerollBox.h);
    ctx.strokeRect(rerollBox.x, rerollBox.y, rerollBox.w, rerollBox.h);
    ctx.fillStyle = !canRoll ? '#6E788E' : hovR ? '#090A0D' : COLORS.cyan;
    ctx.font = '900 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      canRoll ? `↻ [R] 重新排班 · 刷新批条（剩 ${left} 次）` : '↻ 重新排班次数已用完',
      rerollBox.x + rerollBox.w * 0.5,
      rerollBox.y + 22
    );
    ctx.restore();
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#9DA7B8';
  ctx.font = '700 12.5px sans-serif';
  const ownedText =
    state.perkOrder.length > 0
      ? '已签署批条：' + state.perkOrder.map((id) => PERK_BY_ID[id]?.name || id).join('  /  ')
      : '当前尚未签署站长批条';
  ctx.fillText(ownedText, T.WORLD_W * 0.5, 574, T.WORLD_W - 80);

  drawReticle(ctx, pointer, null);
  ctx.restore();
}

function getNewspaperReport(state) {
  const billStr = `¥${state.repairBillYen.toLocaleString('en-US')}`;
  if (!state.victory) {
    return {
      headline: '速报！平冢站台失守，末班电车被迫紧急停运',
      sub: `现场遗留推定復旧费 ${billStr} · 站务本部已拉响全线警报`,
      quote: '「喂喂喂还活着吗？！明天早班前必须把站台抢修出来啊！！」',
      artKind: 'defeat',
      styleTag: '号外版式 · 雨夜停运篇',
    };
  }

  // Tally dominant build archetype from perks -> 5 distinct front-page manga styles!
  const counts = { bulldoze: 0, parry: 0, demo: 0 };
  let techCount = 0;
  let fusionCount = 0;
  for (let i = 0; i < state.perkOrder.length; i++) {
    const p = PERK_BY_ID[state.perkOrder[i]];
    if (!p) continue;
    if (counts[p.archetype] !== undefined) counts[p.archetype] += 1;
    else if (p.archetype === 'tech') techCount += 1;
    else if (p.archetype === 'fusion') fusionCount += 1;
  }
  const activeTypes = Object.keys(counts).filter((k) => counts[k] > 0);
  const totalPerks = state.perkOrder.length;
  const maxCount = Math.max(counts.bulldoze, counts.parry, counts.demo);

  // EXCLUSIVE BOSS RUSH & HAKONE & SHINJUKU VICTORY NEWSPAPER HEADLINES!
  const skinLabel =
    state.equippedSkin && state.equippedSkin !== 'default' && SKIN_BY_ID[state.equippedSkin]
      ? ` · 身着【${SKIN_BY_ID[state.equippedSkin].name}】`
      : '';
  if (state.mode === 'boss_rush') {
    return {
      headline: `全国终电格斗制霸！白手套 ${state.runTimeSec.toFixed(2)}s 速通 6 大怪人 Boss!!`,
      sub: `累计当身 ${state.parryCount} 次 · 最高 ${state.maxCombo} 连击 · 推定復旧费 ${billStr}${skinLabel}`,
      quote: '「东京、新宿、箱根的六大刺头全让你一口气收拾服了……明天直接升你当总调度长!!」',
      artKind: 'hybrid',
      styleTag: '全国号外 · 6大Boss速通特刊',
    };
  }
  if (state.route === 'hakone' && state.mode === 'mainline') {
    return {
      headline: `箱根温泉观光号外！神秘白手套强行西行，带着一整车社畜公费泡汤准点抵达!!`,
      sub: `破浪击退大涌谷浮世绘番长 · 累计左门塞人 ${state.doorKoCount} 名 · 账单 ${billStr}${skinLabel}`,
      quote: '「好小子，居然把一车加班狗反向拐去箱根泡温泉了……顺手给我带盒大涌谷黑鸡蛋回来!!」',
      artKind: 'hakone',
      styleTag: '箱根号外 · 秘汤温泉特刊',
    };
  }
  if (state.route === 'shinjuku' && state.mode === 'mainline') {
    return {
      headline: `新宿终电大暴走！神秘站务员强行改道，击碎 ${billStr} 歌舞伎町香槟塔！`,
      sub: `累计塞门 ${state.doorKoCount} 人 · 当身 ${state.parryCount} 次 · 湘南新宿线奇迹准点${skinLabel}`,
      quote: '「把横滨道岔砸歪冲进歌舞伎町还能准点下班……你明年直接来当新宿站长吧!!」',
      artKind: counts.demo === maxCount && counts.demo > 0 ? 'demo' : counts.parry === maxCount && counts.parry > 0 ? 'parry' : 'bulldoze',
      styleTag: '新宿号外 · 歌舞伎町篇',
    };
  }

  // 5TH STYLE — HYBRID / TECH / FUSION / MIXED-BUILD ALL-ROUNDER POSTER!
  if (
    totalPerks === 0 ||
    fusionCount > 0 ||
    (activeTypes.length === 0 && techCount > 0) ||
    (activeTypes.length >= 2 && maxCount <= totalPerks - maxCount)
  ) {
    const nameMap = { bulldoze: '推手', parry: '当身', demo: '拆迁' };
    const comboTag =
      fusionCount > 0
        ? '紫金跨系融合特批'
        : activeTypes.length === 0 && techCount > 0
        ? '站务黑科技诡道'
        : activeTypes.length === 0
        ? '零批条裸装制霸'
        : activeTypes.map((k) => nameMap[k]).join(' × ') + ' 跨流派混搭';
    return {
      headline:
        fusionCount > 0
          ? `紫金特批降临！神秘站务员祭出【${comboTag}】，硬核轰穿平冢终电！`
          : activeTypes.length >= 3
          ? '全能站神降临！推手·当身·拆迁三栖混搭，硬核轰穿平冢终电！'
          : `跨流派奇兵！【${comboTag}】打法打破常理，强行守住 23:59 终电！`,
      sub: `累计塞门 ${state.doorKoCount} 人 · 当身 ${state.parryCount} 次 · 推定復旧费 ${billStr}`,
      quote: '「既能硬推又能弹反还会玩黑科技……总部已经不知道该给你发奖金还是罚单了!!」',
      artKind: 'hybrid',
      styleTag: fusionCount > 0 ? '号外版式 · 紫金融合篇' : '号外版式 · 全能混搭篇',
    };
  }

  // 1. Demolition / Ruins Style (涉谷废墟拆迁账单流)
  if (counts.demo === maxCount && counts.demo > 0) {
    return {
      headline: `震惊！神秘白手套拆毁 ${billStr} 站台设施，仍强行准点发车！`,
      sub: '「哪怕把平冢站拆成废墟，23:59 也必须发车」—— 财务科长当场晕厥',
      quote: '「准点是准点了……可财务科长已经提着算盘来找我拼命了啊!!」',
      artKind: 'demo',
      styleTag: '号外版式 · 拆迁废墟篇',
    };
  }

  // 2. Parry / Bleach High-Contrast Silhouette Style (死神黑页当身流)
  if (counts.parry === maxCount && counts.parry > 0) {
    return {
      headline:
        state.damageTakenCount === 0
          ? '铁道神话！传奇白手套全程无伤，瞬步当身守住 23:59 终电！'
          : `电光火石！站务员 ${state.parryCount} 次当身弹反 + ${state.shunpoCount || 0} 次绝闪瞬步震惊全线！`,
      sub: `累计发车 ${state.dispatchedTrains} 列 · 推定復旧费 ${billStr} · 站台刀光剑影`,
      quote: '「这就是湘南线最强站务员吗……明天给你涨 50 日元时薪!!」',
      artKind: 'parry',
      styleTag: '号外版式 · 当身绝闪篇',
    };
  }

  // 3. Bulldoze / Brawl-Ball Giant Glove Door-Smash Style (铁道推手乱斗巨球流)
  if ((state.maxBrawlBall || 1) >= 4) {
    return {
      headline: '奇观！四名乘客被揉成漫画巨球，一击塞爆 200% 末班车！',
      sub: `今夜累计发车 ${state.dispatchedTrains} 列 · 目击者称「像保龄球一样滑进了车门」`,
      quote: '「把四个活人打包一发灌门……虽然违规但效率高得离谱!!」',
      artKind: 'bulldoze',
      styleTag: '号外版式 · 乱斗灌门篇',
    };
  }
  if ((state.clutchDispatchCount || 0) >= 1) {
    return {
      headline: `心跳停止！铁道推手压哨 0 秒误差强行关门发车 ${state.clutchDispatchCount} 次！`,
      sub: `全程耗时 ${state.runTimeSec.toFixed(1)} 秒 · 推定復旧费 ${billStr}`,
      quote: '「每次都在最后 5 秒发车铃响才塞满，我心脏都要停了!!」',
      artKind: 'bulldoze',
      styleTag: '号外版式 · 乱斗灌门篇',
    };
  }
  return {
    headline:
      state.mode === 'blitz'
        ? `60秒狂飙制霸！平冢站台创下 ${state.doorKoCount} 人塞门新纪录！`
        : `湘南终电 6 站全线准点完结！累计强行发车 ${state.dispatchedTrains} 列！`,
    sub: `最高 ${state.maxCombo} 连击 · 推定设施復旧费 ${billStr}`,
    quote: '「辛苦了！下班去吃碗拉面吧——对了，赔偿检讨书明早交上来！」',
    artKind: 'bulldoze',
    styleTag: '号外版式 · 乱斗灌门篇',
  };
}

function getClearGrade(state, dm) {
  if (!state.victory) {
    return { text: 'KO', sub: '终电停运', color: COLORS.magenta, accent: '#FFFFFF', foil: false };
  }
  if (dm.enabled && (dm.pactCount >= dm.totalPacts || state.damageTakenCount === 0)) {
    return { text: 'EX', sub: '终电神罚', color: COLORS.yellow, accent: COLORS.magenta, foil: true };
  }
  if ((dm.enabled && dm.pactCount >= 4) || state.damageTakenCount === 0 || (dm.enabled && state.delayCount === 0 && state.maxCombo >= 120)) {
    return { text: 'SSS', sub: '传说站务', color: COLORS.cyan, accent: COLORS.yellow, foil: true };
  }
  if (dm.enabled || state.maxCombo >= 90 || state.parryCount >= 12) {
    return { text: 'SS', sub: '鬼神推手', color: COLORS.yellow, accent: COLORS.magenta, foil: false };
  }
  if (state.maxCombo >= 45 || state.doorKoCount >= 22) {
    return { text: 'S', sub: '王牌推手', color: COLORS.yellow, accent: COLORS.cyan, foil: false };
  }
  return { text: 'A', sub: '准点执勤', color: COLORS.cyan, accent: COLORS.yellow, foil: false };
}

function drawClearGradeBurst(ctx, cx, cy, grade, t) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.14);

  // Jagged 14-point Shonen Jump starburst behind grade!
  const spikes = grade.foil ? 14 : 10;
  const outerR = grade.foil ? 43 : 37;
  const innerR = grade.foil ? 27 : 24;
  const rotAnim = grade.foil ? Math.sin(t * 2.4) * 0.08 : 0;

  // Hard black offset shadow starburst
  ctx.save();
  ctx.translate(4, 5);
  ctx.rotate(rotAnim);
  ctx.fillStyle = '#090A0D';
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2;
    const rad = i % 2 === 0 ? outerR : innerR;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Main starburst fill + heavy ink outline
  ctx.save();
  ctx.rotate(rotAnim);
  ctx.fillStyle = grade.foil ? '#090A0D' : '#141822';
  ctx.strokeStyle = grade.color;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2;
    const rad = i % 2 === 0 ? outerR : innerR;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (grade.foil) {
    ctx.strokeStyle = grade.accent;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, innerR - 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Giant bold skewed arcade grade text ("EX" / "SSS" / "SS" / "S" / "A" / "KO")
  const fontSz = grade.text.length >= 3 ? 24 : 30;
  ctx.save();
  ctx.transform(1, 0, -0.18, 1, 0, 0);
  ctx.font = `900 ${fontSz}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 6.5;
  ctx.strokeText(grade.text, 0, 7);
  ctx.fillStyle = grade.accent;
  ctx.fillText(grade.text, 2.2, 9.2);
  ctx.fillStyle = grade.color;
  ctx.fillText(grade.text, 0, 7);
  ctx.restore();

  // Crisp tilted ribbon subtitle below rank
  ctx.fillStyle = grade.color;
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 2;
  ctx.fillRect(-32, 16, 64, 14);
  ctx.strokeRect(-32, 16, 64, 14);
  ctx.fillStyle = '#090A0D';
  ctx.font = '900 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(grade.sub, 0, 26);

  ctx.restore();
}

function drawResultOverlay(ctx, state, pointer) {
  // DYNAMIC 3-TIER "SHONAN MIDNIGHT MORNING PAPER" COLLECTOR FRONT PAGE (通常 / 绯红炼狱 / 黑金神罚EX!)
  ctx.save();
  const t = state.time || 0;
  const resultDm =
    state.mode !== 'sandbox' && state.mode !== 'tutorial'
      ? getDifficultyMeta(state.hardMode, state.hardPacts)
      : getDifficultyMeta(false, null);
  const isGodEdition = Boolean(state.victory && resultDm.enabled && resultDm.pactCount >= resultDm.totalPacts);
  const isHellEdition = Boolean(state.victory && resultDm.enabled && !isGodEdition);
  const grade = getClearGrade(state, resultDm);

  // 1. Dynamic Backdrop + Shonen Jump Radial Speedlines & Celebration Foil Shards!
  ctx.fillStyle = isGodEdition
    ? 'rgba(8, 7, 12, 0.96)'
    : isHellEdition
    ? 'rgba(18, 8, 14, 0.94)'
    : 'rgba(11, 14, 20, 0.92)';
  ctx.fillRect(0, 0, T.WORLD_W, T.WORLD_H);

  // Radiating outer manga impact speedlines behind the Newspaper!
  ctx.save();
  const rcx = T.WORLD_W * 0.5;
  const rcy = T.WORLD_H * 0.45;
  const rayCount = isGodEdition ? 44 : isHellEdition ? 34 : 24;
  for (let i = 0; i < rayCount; i++) {
    const a = (i / rayCount) * Math.PI * 2 + (isGodEdition ? t * 0.14 : isHellEdition ? t * 0.08 : 0);
    const spread = isGodEdition ? 0.026 : 0.02;
    ctx.fillStyle = isGodEdition
      ? i % 2 === 0
        ? 'rgba(255, 210, 30, 0.13)'
        : 'rgba(255, 46, 99, 0.11)'
      : isHellEdition
      ? i % 2 === 0
        ? 'rgba(255, 46, 99, 0.12)'
        : 'rgba(255, 210, 30, 0.08)'
      : 'rgba(250, 248, 242, 0.04)';
    ctx.beginPath();
    ctx.moveTo(rcx + Math.cos(a) * 180, rcy + Math.sin(a) * 180);
    ctx.lineTo(rcx + Math.cos(a - spread) * 680, rcy + Math.sin(a - spread) * 680);
    ctx.lineTo(rcx + Math.cos(a + spread) * 680, rcy + Math.sin(a + spread) * 680);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Floating geometric gold/crimson foil confetti around edges on Hard/EX Victory!
  if (isGodEdition || isHellEdition) {
    const shardCount = isGodEdition ? 26 : 14;
    for (let i = 0; i < shardCount; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const sx = side > 0 ? 22 + ((i * 19) % 34) : T.WORLD_W - 22 - ((i * 19) % 34);
      const sy = ((i * 47 + t * (28 + (i % 4) * 12)) % (T.WORLD_H + 40)) - 20;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(t * (1.8 + (i % 3)) * side + i);
      ctx.fillStyle = i % 3 === 0 ? COLORS.yellow : i % 3 === 1 ? COLORS.magenta : COLORS.cyan;
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(6, 5);
      ctx.lineTo(-6, 3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  const px = 64;
  const py = 24;
  const pw = T.WORLD_W - 128;
  const ph = 496;
  const report = getNewspaperReport(state);

  // 2. Collector Edition Sheet Frame & Hard Offset Comic Slab Shadow!
  if (isGodEdition) {
    ctx.fillStyle = COLORS.magenta;
    ctx.fillRect(px + 12, py + 12, pw, ph);
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(px + 6, py + 6, pw, ph);
    ctx.fillStyle = '#0E111A';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = COLORS.yellow;
    ctx.lineWidth = 4.5;
    ctx.strokeRect(px, py, pw, ph);
    ctx.strokeStyle = COLORS.magenta;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(px + 6, py + 6, pw - 12, ph - 12);
  } else if (isHellEdition) {
    ctx.fillStyle = COLORS.magenta;
    ctx.fillRect(px + 11, py + 11, pw, ph);
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(px + 5, py + 5, pw, ph);
    ctx.fillStyle = '#F6F0E1';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 4.5;
    ctx.strokeRect(px, py, pw, ph);
    ctx.strokeStyle = COLORS.magenta;
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 6, py + 6, pw - 12, ph - 12);
  } else {
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(px + 9, py + 9, pw, ph);
    ctx.fillStyle = '#F5F0E2';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 4;
    ctx.strokeRect(px, py, pw, ph);
  }

  // Top Yellow-Black Hazard Caution Tape across Collector Hard/EX Newspapers!
  if (isGodEdition || isHellEdition) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(px + 2, py + 2, pw - 4, 8);
    ctx.clip();
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(px + 2, py + 2, pw - 4, 8);
    ctx.fillStyle = '#090A0D';
    for (let tx = px - 12; tx < px + pw + 12; tx += 22) {
      ctx.beginPath();
      ctx.moveTo(tx, py + 10);
      ctx.lineTo(tx + 10, py + 10);
      ctx.lineTo(tx + 18, py + 2);
      ctx.lineTo(tx + 8, py + 2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Giant Subtle Manga Watermark Kanji inside Hard/EX Sheet
  if (isGodEdition || isHellEdition) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(px + 8, py + 10, pw - 16, ph - 18);
    ctx.clip();
    ctx.translate(px + pw * 0.72, py + ph * 0.64);
    ctx.rotate(-0.18);
    ctx.fillStyle = isGodEdition ? 'rgba(255, 210, 30, 0.055)' : 'rgba(255, 46, 99, 0.055)';
    ctx.font = '900 186px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(isGodEdition ? '神罚' : resultDm.pactCount >= 4 ? '炼狱' : '噩梦', 0, 56);
    ctx.restore();
  }

  // Newspaper Masthead Bar: 湘南深夜早报 · 终电号外 (upgrades to Foil Edition!)
  const mastY = py + (isGodEdition || isHellEdition ? 15 : 12);
  ctx.fillStyle = isGodEdition ? '#191D2B' : '#090A0D';
  ctx.fillRect(px + 14, mastY, pw - 28, 42);
  if (isGodEdition) {
    ctx.strokeStyle = COLORS.yellow;
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 14, mastY, pw - 28, 42);
  }
  ctx.fillStyle = isGodEdition ? COLORS.yellow : COLORS.magenta;
  ctx.fillRect(px + 14, mastY, 102, 42);
  ctx.fillStyle = isGodEdition ? '#090A0D' : '#FFFFFF';
  ctx.font = isGodEdition ? '900 18px sans-serif' : '900 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(isGodEdition ? '神罚特刊' : isHellEdition ? '紧急号外' : '号 外', px + 65, mastY + 28);

  ctx.textAlign = 'left';
  ctx.fillStyle = isGodEdition ? COLORS.yellow : '#FAF8F2';
  ctx.font = '900 23px sans-serif';
  const paperName =
    state.route === 'shinjuku' && state.victory
      ? isGodEdition
        ? '新 宿 深 夜 号 外 · 传 说'
        : '新 宿 深 夜 号 外'
      : isGodEdition
      ? '湘 南 深 夜 早 报 · 传 说'
      : '湘 南 深 夜 早 报';
  ctx.fillText(paperName, px + 128, mastY + 29);

  ctx.textAlign = 'right';
  ctx.fillStyle = isGodEdition ? COLORS.cyan : resultDm.enabled ? COLORS.yellow : COLORS.yellow;
  ctx.font = '900 11.5px monospace';
  ctx.fillText(
    `23:59 终电特刊 · ${state.mode === 'blitz' ? '60s试炼' : '主线6站'}${
      resultDm.enabled ? ` · 🔥${resultDm.shortBadge} ×${resultDm.billMult.toFixed(2)}` : ''
    } · ${report.styleTag}`,
    px + pw - 24,
    mastY + 26,
    pw - 360
  );

  // Giant Dynamic Tabloid Headline (clamped cleanly left of the oversized Clear Grade Starburst!)
  ctx.textAlign = 'left';
  ctx.fillStyle = isGodEdition ? '#FAF8F2' : '#090A0D';
  ctx.font = '900 21.5px sans-serif';
  ctx.fillText(report.headline, px + 18, py + 86, pw - 142);
  ctx.fillStyle = isGodEdition ? COLORS.yellow : '#3C4454';
  ctx.font = '800 12.2px sans-serif';
  ctx.fillText(report.sub, px + 18, py + 106, pw - 142);

  ctx.fillStyle = isGodEdition ? COLORS.yellow : '#090A0D';
  ctx.fillRect(px + 16, py + 116, pw - 32, 3);

  // LEFT COLUMN: 5 DISTINCT HIGH-CRAFT SHONEN JUMP MANGA FRONT-PAGE ILLUSTRATIONS!
  const imgX = px + 18;
  const imgY = py + 128;
  const imgW = 304;
  const imgH = 228;
  ctx.save();
  ctx.beginPath();
  ctx.rect(imgX, imgY, imgW, imgH);
  ctx.clip();

  const scoopImg = SCOOP_IMAGES[report.artKind];
  const drewScoopAsset =
    scoopImg &&
    scoopImg.complete &&
    scoopImg.naturalWidth > 0 &&
    drawCoverImage(ctx, scoopImg, imgX, imgY, imgW, imgH - 26);

  if (drewScoopAsset) {
    // Crisp high-res manga scoop illustration rendered cleanly from assets/scoops/!
  } else if (report.artKind === 'hybrid') {
    // STYLE 5 — SHONEN JUMP 3-PANEL DIAGONAL MONTAGE SPREAD (全能混搭 · 三格斜切漫画特刊!)
    // Right Tall Hero Panel Base: White paper + blasting Promare tricolor diagonal slash + radial black speedlines
    ctx.fillStyle = '#FAF8F2';
    ctx.fillRect(imgX, imgY, imgW, imgH);

    // Bold Promare Cyan / Magenta / Yellow tricolor diagonal speed ribbons behind right hero!
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(imgX + 124, imgY);
    ctx.lineTo(imgX + imgW, imgY);
    ctx.lineTo(imgX + imgW, imgY + imgH - 26);
    ctx.lineTo(imgX + 86, imgY + imgH - 26);
    ctx.closePath();
    ctx.clip();

    // Radial black Jump speedlines centered on the hero
    const hcx = imgX + 204;
    const hcy = imgY + 104;
    ctx.fillStyle = 'rgba(9, 10, 13, 0.14)';
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(hcx + Math.cos(a) * 34, hcy + Math.sin(a) * 34);
      ctx.lineTo(hcx + Math.cos(a - 0.036) * 190, hcy + Math.sin(a - 0.036) * 190);
      ctx.lineTo(hcx + Math.cos(a + 0.036) * 190, hcy + Math.sin(a + 0.036) * 190);
      ctx.closePath();
      ctx.fill();
    }
    // Tricolor diagonal clash bands (Yellow / Cyan / Magenta) symbolizing all 3 styles combined!
    ctx.fillStyle = COLORS.yellow;
    ctx.beginPath();
    ctx.moveTo(imgX + 114, imgY + 168);
    ctx.lineTo(imgX + imgW, imgY + 40);
    ctx.lineTo(imgX + imgW, imgY + 62);
    ctx.lineTo(imgX + 114, imgY + 190);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.cyan;
    ctx.beginPath();
    ctx.moveTo(imgX + 114, imgY + 190);
    ctx.lineTo(imgX + imgW, imgY + 62);
    ctx.lineTo(imgX + imgW, imgY + 78);
    ctx.lineTo(imgX + 114, imgY + 206);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.magenta;
    ctx.beginPath();
    ctx.moveTo(imgX + 114, imgY + 154);
    ctx.lineTo(imgX + imgW, imgY + 26);
    ctx.lineTo(imgX + imgW, imgY + 40);
    ctx.lineTo(imgX + 114, imgY + 168);
    ctx.closePath();
    ctx.fill();

    // Dynamic full-body Shonen Jump Hero mid-lunge punching forward!
    ctx.save();
    ctx.translate(imgX + 204, imgY + 178);
    ctx.scale(1.88, 1.88);
    const hybridRibbon = [
      { x: -5, y: -22 },
      { x: -20, y: -28 },
      { x: -34, y: -22 },
      { x: -48, y: -30 },
    ];
    drawStationAttendantStandee(
      ctx,
      {
        x: 0,
        y: 0,
        z: 0,
        vx: 160,
        vy: 0,
        r: T.PLAYER_RADIUS,
        aimX: 0.94,
        aimY: -0.34,
        squashX: 1.08,
        squashY: 0.94,
        action: 'heavy',
        phase: 'active',
        comboStep: 2,
        hurtFlashTimer: 0,
        demoOverdriveTimer: 0,
        isChargingVisual: false,
      },
      0.4,
      { colorRushTimer: 4.0 },
      { playerRibbon: hybridRibbon, stridePhases: new Map([['player', 1.2]]) }
    );
    ctx.restore();
    ctx.restore();

    // Panel A (Top-Left Diagonal Cut): Parry Flash Cut (当身 · 返)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(imgX, imgY);
    ctx.lineTo(imgX + 132, imgY);
    ctx.lineTo(imgX + 108, imgY + 102);
    ctx.lineTo(imgX, imgY + 118);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(imgX, imgY, 140, 122);
    // Gleaming Cyan Parry Starburst + deflected crimson streak + white glove
    ctx.strokeStyle = COLORS.cyan;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(imgX + 64, imgY + 54, 32, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = COLORS.magenta;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(imgX + 8, imgY + 18);
    ctx.lineTo(imgX + 58, imgY + 50);
    ctx.lineTo(imgX + 26, imgY + 96);
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(imgX + 64, imgY + 18);
    ctx.lineTo(imgX + 68, imgY + 50);
    ctx.lineTo(imgX + 100, imgY + 54);
    ctx.lineTo(imgX + 68, imgY + 58);
    ctx.lineTo(imgX + 64, imgY + 90);
    ctx.lineTo(imgX + 60, imgY + 58);
    ctx.lineTo(imgX + 28, imgY + 54);
    ctx.lineTo(imgX + 60, imgY + 50);
    ctx.closePath();
    ctx.fill();
    drawAnimeGlove(ctx, imgX + 76, imgY + 62, -2.5, '#FFFFFF', '#090A0D', 2.4, 1.05);
    ctx.restore();

    // Panel B (Bottom-Left Diagonal Cut): Demolition Blast Cut (拆迁 · 爆)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(imgX, imgY + 118);
    ctx.lineTo(imgX + 108, imgY + 102);
    ctx.lineTo(imgX + 86, imgY + imgH - 26);
    ctx.lineTo(imgX, imgY + imgH - 26);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = '#EFEADF';
    ctx.fillRect(imgX, imgY + 98, 120, 120);
    // Jagged yellow explosion star + tilted beer crate + flying soda cans!
    ctx.fillStyle = COLORS.yellow;
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(imgX + 54, imgY + 110);
    ctx.lineTo(imgX + 68, imgY + 134);
    ctx.lineTo(imgX + 102, imgY + 128);
    ctx.lineTo(imgX + 76, imgY + 152);
    ctx.lineTo(imgX + 94, imgY + 186);
    ctx.lineTo(imgX + 56, imgY + 168);
    ctx.lineTo(imgX + 24, imgY + 190);
    ctx.lineTo(imgX + 36, imgY + 154);
    ctx.lineTo(imgX + 6, imgY + 136);
    ctx.lineTo(imgX + 40, imgY + 134);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.translate(imgX + 54, imgY + 154);
    ctx.rotate(-0.28);
    ctx.fillStyle = COLORS.magenta;
    ctx.fillRect(-16, -12, 32, 24);
    ctx.strokeRect(-16, -12, 32, 24);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-10, -6, 6, 12);
    ctx.fillRect(4, -6, 6, 12);
    ctx.restore();
    ctx.restore();

    // Thick White + Pitch-Black Diagonal Shonen Jump Manga Panel Gutters!
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.moveTo(imgX + 132, imgY);
    ctx.lineTo(imgX + 86, imgY + imgH - 26);
    ctx.moveTo(imgX, imgY + 118);
    ctx.lineTo(imgX + 108, imgY + 102);
    ctx.stroke();

    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(imgX + 132, imgY);
    ctx.lineTo(imgX + 86, imgY + imgH - 26);
    ctx.moveTo(imgX, imgY + 118);
    ctx.lineTo(imgX + 108, imgY + 102);
    ctx.stroke();

    // Popping Center Intersection Badge: 「全能 · 混搭」!
    ctx.save();
    ctx.translate(imgX + 108, imgY + 102);
    ctx.rotate(-0.14);
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(-42, -14, 88, 30);
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(-44, -16, 88, 30);
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2.8;
    ctx.strokeRect(-44, -16, 88, 30);
    ctx.fillStyle = '#090A0D';
    ctx.font = '900 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('推·返·爆 全能', 0, 4);
    ctx.restore();
  } else if (report.artKind === 'parry') {
    // STYLE 2 — BLEACH HIGH-CONTRAST PITCH-BLACK BETA CLOSE-UP + BLACK FLASH SLASH!
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(imgX, imgY, imgW, imgH);

    // Stark pure-white diagonal moonlight slash splitting the pitch-black panel!
    ctx.fillStyle = '#FAF8F2';
    ctx.beginPath();
    ctx.moveTo(imgX + 164, imgY);
    ctx.lineTo(imgX + imgW, imgY);
    ctx.lineTo(imgX + imgW, imgY + imgH - 26);
    ctx.lineTo(imgX + 114, imgY + imgH - 26);
    ctx.closePath();
    ctx.fill();

    // Halftone screentone shading on right white half
    ctx.fillStyle = 'rgba(9, 10, 13, 0.16)';
    for (let sy = imgY + 8; sy < imgY + imgH - 30; sy += 7) {
      for (let sx = imgX + 170; sx < imgX + imgW - 6; sx += 7) {
        ctx.beginPath();
        ctx.arc(sx, sy, 1.35, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Frozen panicked charging rusher silhouette sliced in half on right side
    ctx.save();
    ctx.translate(imgX + 228, imgY + 112);
    ctx.rotate(0.24);
    ctx.fillStyle = '#141720';
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 3;
    ctx.fillRect(-18, -16, 36, 52);
    ctx.fillStyle = '#FAF7EE';
    ctx.beginPath();
    ctx.arc(0, -30, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = COLORS.magenta;
    ctx.beginPath();
    ctx.moveTo(6, -12);
    ctx.lineTo(36, -24);
    ctx.lineTo(32, -10);
    ctx.closePath();
    ctx.fill();
    // Shocked X eyes
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-8, -33);
    ctx.lineTo(-2, -27);
    ctx.moveTo(-2, -33);
    ctx.lineTo(-8, -27);
    ctx.stroke();
    ctx.restore();

    // Left dramatic hero close-up: Tilted White Peaked Station Cap + Pitch-Black Brim Shadow + Gleaming Cyan Eye!
    ctx.save();
    ctx.translate(imgX + 82, imgY + 108);
    // Razor white shoulder fold cuts against pitch-black coat
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-72, 92);
    ctx.lineTo(-34, 18);
    ctx.lineTo(14, 24);
    ctx.lineTo(38, 92);
    ctx.stroke();
    // Crisp White Peaked Station Cap slanted aggressively
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-66, -42);
    ctx.lineTo(44, -68);
    ctx.lineTo(66, -22);
    ctx.lineTo(-56, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(-54, -18, 114, 7);
    ctx.fillStyle = '#090A0D';
    ctx.beginPath();
    ctx.moveTo(-64, -10);
    ctx.lineTo(74, -22);
    ctx.lineTo(60, 14);
    ctx.lineTo(-56, 22);
    ctx.closePath();
    ctx.fill();
    // Gleaming cyan anime eye + sharp 4-point Bleach starburst!
    ctx.fillStyle = COLORS.cyan;
    ctx.beginPath();
    ctx.moveTo(-6, -2);
    ctx.lineTo(32, -8);
    ctx.lineTo(24, 9);
    ctx.lineTo(-4, 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(14, -26);
    ctx.lineTo(17, -4);
    ctx.lineTo(40, -1);
    ctx.lineTo(17, 2);
    ctx.lineTo(14, 24);
    ctx.lineTo(11, 2);
    ctx.lineTo(-12, -1);
    ctx.lineTo(11, -4);
    ctx.closePath();
    ctx.fill();
    // Upraised white gloved hand snapping parry pose
    drawAnimeGlove(ctx, 32, 46, -0.55, '#FFFFFF', '#090A0D', 3.0, 1.45);
    ctx.restore();

    // Jagged Crimson-Black Flash Lightning ripping diagonally across the entire scoop!
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(imgX + 18, imgY + 182);
    ctx.lineTo(imgX + 94, imgY + 132);
    ctx.lineTo(imgX + 118, imgY + 146);
    ctx.lineTo(imgX + 196, imgY + 72);
    ctx.lineTo(imgX + 216, imgY + 86);
    ctx.lineTo(imgX + 276, imgY + 18);
    ctx.stroke();
    ctx.strokeStyle = COLORS.magenta;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (report.artKind === 'defeat') {
    // STYLE 4 — MIDNIGHT RAIN DEFEAT: Empty Wet Platform, Receding Red Train Tail Lights & Abandoned Cap!
    ctx.fillStyle = '#141720';
    ctx.fillRect(imgX, imgY, imgW, imgH);
    // Dark receding railway tunnel perspective
    ctx.fillStyle = '#090A0D';
    ctx.beginPath();
    ctx.moveTo(imgX + 110, imgY + 16);
    ctx.lineTo(imgX + imgW, imgY + 16);
    ctx.lineTo(imgX + imgW, imgY + 146);
    ctx.lineTo(imgX + 110, imgY + 146);
    ctx.closePath();
    ctx.fill();
    // Wet concrete platform foreground with halftone shadows
    ctx.fillStyle = '#CFCBC0';
    ctx.beginPath();
    ctx.moveTo(imgX, imgY + 122);
    ctx.lineTo(imgX + 170, imgY + 122);
    ctx.lineTo(imgX + imgW, imgY + 168);
    ctx.lineTo(imgX + imgW, imgY + imgH);
    ctx.lineTo(imgX, imgY + imgH);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.yellow;
    ctx.beginPath();
    ctx.moveTo(imgX + 144, imgY + 122);
    ctx.lineTo(imgX + 164, imgY + 122);
    ctx.lineTo(imgX + imgW, imgY + 162);
    ctx.lineTo(imgX + imgW, imgY + 172);
    ctx.closePath();
    ctx.fill();

    // Receding Last Train silhouette + twin glowing crimson tail lights disappearing into darkness!
    ctx.fillStyle = '#242938';
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 3;
    ctx.fillRect(imgX + 162, imgY + 42, 92, 82);
    ctx.strokeRect(imgX + 162, imgY + 42, 92, 82);
    ctx.fillStyle = '#11141C';
    ctx.fillRect(imgX + 174, imgY + 54, 68, 34);
    ctx.fillStyle = COLORS.magenta;
    ctx.fillRect(imgX + 172, imgY + 102, 16, 10);
    ctx.fillRect(imgX + 228, imgY + 102, 16, 10);
    // Red tail-light reflection streaks on wet rails
    ctx.fillStyle = 'rgba(255, 46, 99, 0.32)';
    ctx.fillRect(imgX + 174, imgY + 124, 12, 26);
    ctx.fillRect(imgX + 230, imgY + 124, 12, 26);

    // Lone abandoned white peaked station cap lying in a puddle on the left!
    ctx.fillStyle = 'rgba(9, 10, 13, 0.38)';
    ctx.beginPath();
    ctx.ellipse(imgX + 88, imgY + 174, 46, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(imgX + 84, imgY + 162);
    ctx.rotate(-0.18);
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-28, 2);
    ctx.lineTo(-22, -20);
    ctx.lineTo(28, -14);
    ctx.lineTo(24, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(-26, -3, 52, 5);
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(-10, 2, 42, 8);
    ctx.restore();

    // Heavy slanting white & black midnight rain streaks across entire panel!
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let r = 0; r < 34; r++) {
      const rx = imgX + ((r * 23) % (imgW + 40)) - 10;
      const ry = imgY + ((r * 37) % (imgH - 40));
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 14, ry + 32);
    }
    ctx.stroke();
  } else if (report.artKind === 'demo') {
    // STYLE 3 — SHIBUYA RUINS DEMOLITION BILL: Cracked Platform, Broken Sign, Flying Crates & Fluttering ¥ Bills!
    ctx.fillStyle = '#FAF8F2';
    ctx.fillRect(imgX, imgY, imgW, imgH);
    // Halftone smokey sky
    ctx.fillStyle = 'rgba(9, 10, 13, 0.16)';
    for (let sy = imgY + 6; sy < imgY + 118; sy += 7) {
      const r = sy < imgY + 52 ? 1.6 : 1.05;
      for (let sx = imgX + 6; sx < imgX + imgW - 6; sx += 7) {
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Cracked concrete floor & radiating impact crater
    ctx.fillStyle = '#E4DEC9';
    ctx.fillRect(imgX, imgY + 126, imgW, 84);
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(imgX, imgY + 126);
    ctx.lineTo(imgX + imgW, imgY + 126);
    ctx.stroke();
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(imgX + 158, imgY + 170);
    ctx.lineTo(imgX + 94, imgY + 150);
    ctx.moveTo(imgX + 158, imgY + 170);
    ctx.lineTo(imgX + 226, imgY + 156);
    ctx.moveTo(imgX + 158, imgY + 170);
    ctx.lineTo(imgX + 120, imgY + 194);
    ctx.moveTo(imgX + 158, imgY + 170);
    ctx.lineTo(imgX + 206, imgY + 192);
    ctx.stroke();

    // Crooked dangling "平冢站" station sign hanging by one snapped chain!
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(imgX + 38, imgY);
    ctx.lineTo(imgX + 38, imgY + 28);
    ctx.stroke();
    ctx.save();
    ctx.translate(imgX + 74, imgY + 38);
    ctx.rotate(0.24);
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2.8;
    ctx.fillRect(-46, -14, 92, 28);
    ctx.strokeRect(-46, -14, 92, 28);
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(-46, 6, 92, 7);
    ctx.font = '900 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('平 冢 站', 0, 2);
    ctx.restore();

    // Smashed vending machine spraying cans on left
    ctx.save();
    ctx.translate(imgX + 58, imgY + 128);
    ctx.rotate(-0.34);
    ctx.fillStyle = '#DCE2EC';
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 3.2;
    ctx.fillRect(-46, -24, 92, 48);
    ctx.strokeRect(-46, -24, 92, 48);
    ctx.fillStyle = COLORS.cyan;
    ctx.fillRect(-36, -16, 42, 32);
    ctx.strokeRect(-36, -16, 42, 32);
    ctx.beginPath();
    ctx.moveTo(-36, -16);
    ctx.lineTo(6, 16);
    ctx.moveTo(6, -16);
    ctx.lineTo(-36, 16);
    ctx.stroke();
    ctx.restore();

    // Exploding yellow beer crate + fluttering ¥ banknotes in the air!
    ctx.save();
    ctx.translate(imgX + 236, imgY + 104);
    ctx.rotate(0.36);
    ctx.fillStyle = COLORS.yellow;
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 3;
    ctx.fillRect(-24, -18, 48, 36);
    ctx.strokeRect(-24, -18, 48, 36);
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(-16, -10, 10, 20);
    ctx.fillRect(6, -10, 10, 20);
    ctx.restore();

    const bills = [
      { x: 126, y: 54, rot: -0.4 },
      { x: 204, y: 42, rot: 0.35 },
      { x: 248, y: 152, rot: -0.25 },
      { x: 96, y: 84, rot: 0.5 },
    ];
    for (let i = 0; i < bills.length; i++) {
      const bl = bills[i];
      ctx.save();
      ctx.translate(imgX + bl.x, imgY + bl.y);
      ctx.rotate(bl.rot);
      ctx.fillStyle = '#FAF8F2';
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 2;
      ctx.fillRect(-14, -7, 28, 14);
      ctx.strokeRect(-14, -7, 28, 14);
      ctx.fillStyle = COLORS.magenta;
      ctx.font = '900 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('¥', 0, 3.5);
      ctx.restore();
    }

    // Lone heroic coat-billowing attendant standing inside the crater!
    ctx.save();
    ctx.translate(imgX + 158, imgY + 170);
    ctx.scale(1.62, 1.62);
    const heroRibbon = [
      { x: -5, y: -22 },
      { x: -18, y: -25 },
      { x: -32, y: -20 },
      { x: -46, y: -26 },
    ];
    drawStationAttendantStandee(
      ctx,
      {
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        r: T.PLAYER_RADIUS,
        aimX: 1,
        aimY: -0.1,
        squashX: 1,
        squashY: 1,
        action: 'idle',
        phase: 'none',
        comboStep: 0,
        hurtFlashTimer: 0,
        demoOverdriveTimer: 0,
        isChargingVisual: false,
      },
      0,
      null,
      { playerRibbon: heroRibbon, stridePhases: new Map() }
    );
    ctx.restore();
  } else {
    // STYLE 1 — BULLDOZE / BRAWL-BALL 200% DOOR SMASH: Giant Foreshortened White Glove + 4-Commuter Squished Window!
    ctx.fillStyle = '#FAF8F2';
    ctx.fillRect(imgX, imgY, imgW, imgH);
    ctx.fillStyle = 'rgba(9, 10, 13, 0.16)';
    for (let sy = imgY + 6; sy < imgY + 106; sy += 7) {
      const r = sy < imgY + 46 ? 1.55 : 1.0;
      for (let sx = imgX + 6; sx < imgX + imgW - 6; sx += 7) {
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Radial black manga impact speedlines!
    const icx = imgX + imgW * 0.44;
    const icy = imgY + imgH * 0.46;
    ctx.fillStyle = 'rgba(9, 10, 13, 0.16)';
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(icx + Math.cos(a) * 58, icy + Math.sin(a) * 58);
      ctx.lineTo(icx + Math.cos(a - 0.032) * 210, icy + Math.sin(a - 0.032) * 210);
      ctx.lineTo(icx + Math.cos(a + 0.032) * 210, icy + Math.sin(a + 0.032) * 210);
      ctx.closePath();
      ctx.fill();
    }

    ctx.save();
    ctx.translate(imgX + 12, imgY + 14);
    ctx.rotate(-0.025);
    ctx.fillStyle = '#E4E0D4';
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 3.5;
    ctx.fillRect(0, 0, 232, 180);
    ctx.strokeRect(0, 0, 232, 180);
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(0, 146, 232, 16);
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(0, 162, 232, 7);

    // Dark bulging car window packed solid with 4 screaming manga commuters!
    ctx.fillStyle = '#141720';
    ctx.fillRect(14, 16, 204, 122);
    ctx.strokeRect(14, 16, 204, 122);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1.6;
    for (let s = 0; s < 4; s++) {
      const sx = 42 + s * 48;
      ctx.beginPath();
      ctx.moveTo(sx, 16);
      ctx.lineTo(sx, 28);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(sx, 33, 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    const faces = [
      { x: 46, y: 82, tie: COLORS.magenta, glasses: false, hat: false },
      { x: 96, y: 74, tie: null, glasses: true, hat: false },
      { x: 146, y: 86, tie: null, glasses: false, hat: true },
      { x: 190, y: 76, tie: COLORS.yellow, glasses: false, hat: false },
    ];
    for (let k = 0; k < faces.length; k++) {
      const f = faces[k];
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(f.x - 16, f.y + 24, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = k % 2 === 0 ? '#262A34' : '#C8CCD6';
      ctx.fillRect(f.x - 20, f.y + 18, 40, 34);
      ctx.strokeRect(f.x - 20, f.y + 18, 40, 34);
      if (f.tie) {
        ctx.fillStyle = f.tie;
        ctx.fillRect(f.x - 3, f.y + 22, 7, 24);
      }
      ctx.fillStyle = '#FAF7EE';
      ctx.beginPath();
      ctx.ellipse(f.x, f.y, 20, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#090A0D';
      ctx.beginPath();
      ctx.moveTo(f.x - 21, f.y - 6);
      ctx.lineTo(f.x - 14, f.y - 26);
      ctx.lineTo(f.x + 2, f.y - 28);
      ctx.lineTo(f.x + 18, f.y - 22);
      ctx.lineTo(f.x + 21, f.y - 6);
      ctx.lineTo(f.x + 6, f.y - 13);
      ctx.lineTo(f.x - 8, f.y - 10);
      ctx.closePath();
      ctx.fill();
      if (f.hat) {
        ctx.fillStyle = COLORS.yellow;
        ctx.fillRect(f.x - 19, f.y - 24, 38, 7);
        ctx.strokeRect(f.x - 19, f.y - 24, 38, 7);
      }
      if (f.glasses) {
        ctx.fillStyle = COLORS.cyan;
        ctx.fillRect(f.x - 12, f.y - 4, 10, 7);
        ctx.fillRect(f.x + 2, f.y - 4, 10, 7);
        ctx.strokeRect(f.x - 12, f.y - 4, 10, 7);
        ctx.strokeRect(f.x + 2, f.y - 4, 10, 7);
      } else {
        ctx.strokeStyle = '#090A0D';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(f.x - 10, f.y - 5);
        ctx.lineTo(f.x - 3, f.y - 1);
        ctx.lineTo(f.x - 10, f.y + 2);
        ctx.moveTo(f.x + 10, f.y - 5);
        ctx.lineTo(f.x + 3, f.y - 1);
        ctx.lineTo(f.x + 10, f.y + 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#090A0D';
      ctx.beginPath();
      ctx.ellipse(f.x, f.y + 11, 5.5, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(28, 126);
    ctx.lineTo(84, 24);
    ctx.moveTo(154, 126);
    ctx.lineTo(202, 34);
    ctx.stroke();
    ctx.restore();

    // Extreme foreground hero silhouette slamming the door with a giant foreshortened white pusher glove!
    ctx.save();
    ctx.translate(imgX + 236, imgY + 152);
    ctx.fillStyle = '#090A0D';
    ctx.beginPath();
    ctx.moveTo(-42, 60);
    ctx.lineTo(-22, -24);
    ctx.lineTo(44, -18);
    ctx.lineTo(54, 60);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-24, -44);
    ctx.lineTo(30, -52);
    ctx.lineTo(36, -24);
    ctx.lineTo(-22, -20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(-21, -28, 56, 5);
    drawAnimeGlove(ctx, -40, -8, Math.PI, '#FFFFFF', '#090A0D', 3.4, 1.65);
    ctx.restore();
  }

  // Camera viewfinder corner crop marks & "特派记者 深夜现场" caption bar
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(imgX + 8, imgY + 20);
  ctx.lineTo(imgX + 8, imgY + 8);
  ctx.lineTo(imgX + 20, imgY + 8);
  ctx.moveTo(imgX + imgW - 20, imgY + 8);
  ctx.lineTo(imgX + imgW - 8, imgY + 8);
  ctx.lineTo(imgX + imgW - 8, imgY + 20);
  ctx.stroke();

  ctx.fillStyle = '#090A0D';
  ctx.fillRect(imgX, imgY + imgH - 26, imgW, 26);
  ctx.fillStyle = COLORS.yellow;
  ctx.font = '900 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    state.mode === 'boss_rush'
      ? '▲ 现场直击：全国终电格斗锦标赛 6大Boss 总决赛实拍'
      : state.route === 'hakone' && state.mode === 'mainline'
      ? '▲ 现场直击：箱根大涌谷秘汤站西行月台实拍'
      : state.route === 'shinjuku' && state.mode === 'mainline'
      ? '▲ 现场直击：新宿歌舞伎町站台深夜实拍'
      : '▲ 现场直击：平冢站 04 号月台深夜实拍',
    imgX + imgW * 0.5,
    imgY + imgH - 9
  );
  ctx.restore();
  ctx.strokeStyle = isGodEdition ? COLORS.yellow : '#090A0D';
  ctx.lineWidth = 3.5;
  ctx.strokeRect(imgX, imgY, imgW, imgH);

  drawHankoStamp(
    ctx,
    imgX + imgW - 34,
    imgY + 36,
    resultDm.enabled && state.victory ? 32 : 28,
    state.victory ? (resultDm.enabled ? resultDm.stamp : '准点') : '停运',
    -0.24,
    isGodEdition ? COLORS.yellow : COLORS.magenta
  );

  // ★ NEW RECORD!! yellow-ink stamp when player breaks any personal best!
  if (state.newRecords && state.newRecords.length > 0) {
    ctx.save();
    ctx.translate(imgX + 12, imgY + 14);
    ctx.rotate(-0.08);
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(3, 3, 146, 26);
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(0, 0, 146, 26);
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 2.6;
    ctx.strokeRect(0, 0, 146, 26);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#090A0D';
    ctx.font = '900 12.5px sans-serif';
    ctx.fillText(`★ 新纪录: ${state.newRecords[0]}!`, 73, 17);
    ctx.restore();
  }

  // RIGHT COLUMN: Structured Run Stats Ledger + Stationmaster Handwritten Quote!
  const rx = imgX + imgW + 18;
  const rw = px + pw - rx - 18;
  const stats = [
    [
      '运行耗时 / 进度',
      `${state.runTimeSec.toFixed(1)}s · ${
        state.mode === 'blitz'
          ? '60秒试炼'
          : state.mode === 'boss_rush'
          ? `第${state.stationIndex + 1}/${getRouteStationCount(state)}战`
          : `第${state.stationIndex + 1}/${getRouteStationCount(state)}站`
      }`,
    ],
    ['塞门处决 / 发车列数', `${state.doorKoCount} 人 / ${state.dispatchedTrains} 列 (压哨 ${state.clutchDispatchCount || 0})`],
    ['当身弹反 / 瞬步押込', `${state.parryCount} 次 / ${state.shunpoCount || 0} 次`],
    ['最高连击 / 最大乱斗球', `${state.maxCombo} 连击 / ×${state.maxBrawlBall || 1} 人球`],
    ['晚点次数 / 受击次数', `遅延 ${state.delayCount || 0} 次 / 受击 ${state.damageTakenCount} 次`],
    [
      resultDm.enabled ? `推定设施復旧费（含${resultDm.shortBadge} ×${resultDm.billMult.toFixed(2)}）` : '推定设施復旧费（账单）',
      `¥${state.repairBillYen.toLocaleString('en-US')}`,
    ],
  ];

  for (let i = 0; i < stats.length; i++) {
    const sy = imgY + i * 33;
    const isBill = i === 5;
    ctx.fillStyle = isBill
      ? isGodEdition
        ? COLORS.magenta
        : '#090A0D'
      : isGodEdition
      ? i % 2 === 0
        ? '#1A2030'
        : '#141926'
      : i % 2 === 0
      ? '#EBE4D2'
      : '#F5F0E2';
    ctx.fillRect(rx, sy, rw, 28);
    ctx.strokeStyle = isBill
      ? isGodEdition
        ? COLORS.yellow
        : COLORS.magenta
      : isGodEdition
      ? '#2F3A52'
      : '#C2B9A3';
    ctx.lineWidth = isBill ? 2.6 : 1.2;
    ctx.strokeRect(rx, sy, rw, 28);

    ctx.textAlign = 'left';
    ctx.fillStyle = isBill ? COLORS.yellow : isGodEdition ? '#C9D3E6' : '#3D4657';
    ctx.font = '800 12px sans-serif';
    ctx.fillText(stats[i][0], rx + 10, sy + 18, rw * 0.62);

    ctx.textAlign = 'right';
    ctx.fillStyle = isBill ? (isGodEdition ? '#FFFFFF' : COLORS.yellow) : isGodEdition ? COLORS.yellow : '#090A0D';
    ctx.font = isBill ? '900 14.5px monospace' : '900 13.5px monospace';
    ctx.fillText(stats[i][1], rx + rw - 10, sy + 18);
  }

  // Stationmaster Handwritten Quote Box below stats
  const qy = imgY + 200;
  ctx.fillStyle = isGodEdition ? '#1A1320' : '#090A0D';
  ctx.fillRect(rx, qy, rw, 34);
  if (isGodEdition) {
    ctx.strokeStyle = COLORS.yellow;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(rx, qy, rw, 34);
  }
  ctx.fillStyle = isGodEdition ? COLORS.magenta : COLORS.yellow;
  ctx.fillRect(rx, qy, 6, 34);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FAF8F2';
  ctx.font = '800 11.5px sans-serif';
  ctx.fillText(`📻 站长评语：${report.quote}`, rx + 14, qy + 21, rw - 24);

  // BOTTOM FULL-WIDTH STRIP: Earned Badges + Build & Pact Summary
  const by = imgY + imgH + 13;
  ctx.fillStyle = isGodEdition ? COLORS.yellow : '#090A0D';
  ctx.fillRect(px + 18, by, pw - 36, 2);

  const badges = evaluateAchievements(state);
  ctx.textAlign = 'left';
  ctx.fillStyle = isGodEdition ? COLORS.yellow : '#090A0D';
  ctx.font = '900 12.5px sans-serif';
  ctx.fillText('【本局站务表彰】', px + 18, by + 22);

  if (badges.length === 0) {
    ctx.fillStyle = isGodEdition ? '#98A4BC' : '#5B6478';
    ctx.font = '700 12px sans-serif';
    ctx.fillText('暂未解锁特殊勋章（试试全员塞门、5 次弹反或拆毁百万设施！）', px + 132, by + 22);
  } else {
    let bx = px + 132;
    for (let i = 0; i < Math.min(badges.length, 4); i++) {
      const bd = badges[i];
      ctx.fillStyle = isGodEdition ? '#1A2030' : '#090A0D';
      ctx.fillRect(bx, by + 6, 156, 24);
      if (isGodEdition) {
        ctx.strokeStyle = bd.color;
        ctx.lineWidth = 1.4;
        ctx.strokeRect(bx, by + 6, 156, 24);
      }
      ctx.fillStyle = bd.color;
      ctx.fillRect(bx, by + 6, 5, 24);
      ctx.fillStyle = bd.color;
      ctx.font = '900 11.5px sans-serif';
      ctx.fillText(`★ ${bd.title}`, bx + 11, by + 22, 140);
      bx += 164;
    }
  }

  ctx.fillStyle = isGodEdition ? '#171C2A' : '#EBE4D2';
  ctx.fillRect(px + 18, by + 36, pw - 36, 36);
  ctx.strokeStyle = isGodEdition ? COLORS.yellow : '#C2B9A3';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(px + 18, by + 36, pw - 36, 36);

  const perkLine =
    '【签署批条构筑】 ' +
    (state.perkOrder.length > 0
      ? state.perkOrder.map((id) => PERK_BY_ID[id]?.name || id).join(' + ')
      : '无');
  if (resultDm.enabled) {
    const pactLine =
      resultDm.activeIds.length > 0
        ? `【残業协议 · ${resultDm.badge}】 ` +
          resultDm.activeIds.map((id) => HARD_PACT_BY_ID[id]?.name.split(' · ')[0] || id).join(' + ')
        : `【残業协议 · ${resultDm.badge}】 基础高难 A（未挂额外条约）`;
    ctx.fillStyle = isGodEdition ? '#FAF8F2' : '#090A0D';
    ctx.font = '900 11px sans-serif';
    ctx.fillText(perkLine, px + 28, by + 51, pw - 56);
    ctx.fillStyle = isGodEdition ? COLORS.yellow : '#B8133E';
    ctx.font = '900 10.5px sans-serif';
    ctx.fillText(pactLine, px + 28, by + 66, pw - 56);
  } else {
    ctx.fillStyle = '#090A0D';
    ctx.font = '900 12px sans-serif';
    ctx.fillText(perkLine, px + 28, by + 58, pw - 56);
  }

  // OVERSIZED SLANTED MANGA CLEAR GRADE STARBURST ("EX" / "SSS" / "SS" / "S" / "A" / "KO")!
  drawClearGradeBurst(ctx, px + pw - 60, py + 86, grade, t);

  // 4 Skewed Persona/Trigger-Style Comic Action Buttons: Save PNG + Battle Breakdown + Retry + Back to Title
  const boxes = getUiHitboxes(state);
  const labels = ['📸 保存头版 PNG', '📊 战报复盘', '[ R ] 再来一局', '[ ESC ] 返回标题'];
  const colors = [COLORS.magenta, '#22D98A', COLORS.yellow, COLORS.cyan];
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    const hov = isHovered(b, pointer);
    const ox = hov ? -3 : 0;
    const oy = hov ? -3 : 0;
    const cx = b.x + b.w * 0.5;
    const cy = b.y + b.h * 0.5;
    ctx.save();
    ctx.translate(cx + ox, cy + oy);
    ctx.transform(1, 0, -0.14, 1, 0, 0);
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(-b.w * 0.5 + 6, -b.h * 0.5 + 6, b.w, b.h);
    ctx.fillStyle = hov ? colors[i] : isGodEdition && i === 0 ? COLORS.magenta : '#141720';
    ctx.fillRect(-b.w * 0.5, -b.h * 0.5, b.w, b.h);
    ctx.strokeStyle = isGodEdition && i === 0 ? COLORS.yellow : colors[i];
    ctx.lineWidth = 3.2;
    ctx.strokeRect(-b.w * 0.5, -b.h * 0.5, b.w, b.h);
    ctx.transform(1, 0, 0.14, 1, 0, 0);
    ctx.textAlign = 'center';
    ctx.fillStyle = hov ? '#090A0D' : isGodEdition && i === 0 ? COLORS.yellow : colors[i];
    ctx.font = '900 15.5px sans-serif';
    ctx.fillText(labels[i], 0, 6);
    ctx.restore();
  }

  drawReticle(ctx, pointer, null);
  ctx.restore();
}

