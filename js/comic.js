import { T } from './tuning.js';
import { COLORS, clamp } from './defs.js';

export const COMIC_EPISODES = Object.freeze({
  opening_prelude: {
    id: 'opening_prelude',
    title: 'Vol.01 序幕 · 23:58 末班地狱',
    palette: { bg: '#0D1018', paper: '#F4EFE1', ink: '#090A0D', accent: '#FFD21E', pop: '#FF2E63', cool: '#00D1FF' },
    pages: [
      {
        header: 'NO.01 // 湘南线 · 23:58 末班车危机',
        panels: [
          {
            speaker: '站长',
            voice: 'chief',
            art: 'clock_panic',
            text: '完了完了！23:58 了，这帮醉鬼把车门全堵死了！！',
            poly: [
              [34, 72],
              [482, 62],
              [456, 294],
              [26, 306],
            ],
            shake: 1,
          },
          {
            speaker: '站台乘客',
            voice: 'crowd',
            art: 'crowd_jam',
            text: '「挤不动了!!」「我 28 寸行李箱卡门里了!!」',
            poly: [
              [500, 60],
              [930, 74],
              [924, 306],
              [476, 292],
            ],
            shake: 0.6,
          },
          {
            speaker: '站长',
            voice: 'chief',
            art: 'chief_sweat',
            text: '全线晚点咱俩全得写检讨啊！！没办法了……',
            poly: [
              [28, 326],
              [474, 314],
              [494, 570],
              [36, 560],
            ],
            shake: 0.8,
          },
          {
            speaker: '站长',
            voice: 'chief',
            art: 'red_button',
            text: '只能把传说中「从未晚点过 1 秒」的那个男人叫出来了!!',
            poly: [
              [492, 314],
              [926, 324],
              [934, 566],
              [512, 572],
            ],
            shake: 1.4,
          },
        ],
      },
      {
        header: 'NO.02 // 传说站务员 · 白手套出山',
        panels: [
          {
            speaker: '主角',
            voice: 'hero',
            art: 'hero_glove',
            text: '夜班实习站务员，报到。（啪! 扯紧白手套）',
            poly: [
              [32, 68],
              [490, 78],
              [468, 298],
              [28, 288],
            ],
            shake: 0.9,
          },
          {
            speaker: '站长',
            voice: 'chief',
            art: 'chief_warn',
            text: '记住两条死命令：第一必须准点，第二……绝对不准破坏站台公物!!',
            poly: [
              [508, 76],
              [932, 64],
              [926, 294],
              [486, 302],
            ],
            shake: 1.0,
          },
          {
            speaker: '主角',
            voice: 'hero',
            art: 'hero_crate',
            text: '明白。站长你把发车铃按住就行。',
            poly: [
              [30, 310],
              [464, 322],
              [484, 568],
              [36, 562],
            ],
            shake: 0.7,
          },
          {
            speaker: '站长',
            voice: 'chief',
            art: 'chief_pale',
            text: '等等!! 你眼神怎么锁死在自动贩卖机上了?! 修那个很贵的啊——!!',
            poly: [
              [482, 320],
              [928, 312],
              [934, 566],
              [502, 572],
            ],
            shake: 1.5,
          },
        ],
      },
    ],
  },

  mainline_launch: {
    id: 'mainline_launch',
    title: 'Vol.01 发车 · 破格发车!!',
    palette: { bg: '#0D1018', paper: '#F4EFE1', ink: '#090A0D', accent: '#FFD21E', pop: '#FF2E63', cool: '#00D1FF' },
    pages: [
      {
        header: '23:58:55 // 最终发车倒计时!!',
        panels: [
          {
            speaker: '站长',
            voice: 'chief',
            art: 'chief_shout',
            text: '管不了了!! 赔偿账单明天再算，给我准点发车——!!',
            poly: [
              [34, 72],
              [550, 62],
              [512, 270],
              [28, 286],
            ],
            shake: 1.4,
          },
          {
            speaker: '主角',
            voice: 'hero',
            art: 'hero_shades',
            text: '23:59 · 全员上车。',
            poly: [
              [568, 62],
              [930, 74],
              [922, 286],
              [530, 272],
            ],
            shake: 0.9,
          },
          {
            speaker: '定刻発車!!',
            voice: 'hero',
            art: 'hero_breakout',
            text: '一拳砸碎漫画边框 — 准点发车 START!!',
            poly: [
              [36, 304],
              [928, 296],
              [918, 568],
              [44, 574],
            ],
            shake: 1.8,
            breakout: true,
          },
        ],
      },
    ],
  },

  shinjuku_intro: {
    id: 'shinjuku_intro',
    title: 'Vol.02 番外 · 新宿底片夜战',
    palette: { bg: '#090A0D', paper: '#151822', ink: '#FAF8F2', accent: '#FFD21E', pop: '#FF2E63', cool: '#00D1FF' },
    pages: [
      {
        header: '🔀 湘南新宿线强制改道 // 底片反色夜战!!',
        panels: [
          {
            speaker: '站长',
            voice: 'chief',
            art: 'chief_panic_noir',
            text: '喂!! 你把横滨道岔砸歪了，末班车拐去新宿歌舞伎町了!!',
            poly: [
              [34, 70],
              [484, 62],
              [460, 294],
              [28, 304],
            ],
            shake: 1.2,
          },
          {
            speaker: '广播',
            voice: 'crowd',
            art: 'shibuya_x',
            text: '「下一站：涩谷全向十字路口 — 左侧双倍急行门同步开启!!」',
            poly: [
              [502, 62],
              [930, 74],
              [922, 304],
              [478, 292],
            ],
            shake: 0.8,
          },
          {
            speaker: '香槟塔夜王',
            voice: 'boss',
            art: 'champagne_glint',
            text: '呵，穿着白手套闯进我的不夜城？先砸碎我的黄金香槟塔吧！',
            poly: [
              [30, 322],
              [512, 312],
              [532, 570],
              [36, 562],
            ],
            shake: 1.1,
          },
          {
            speaker: '主角',
            voice: 'hero',
            art: 'hero_noir',
            text: '不夜城也得遵守 23:59 时刻表。',
            poly: [
              [530, 314],
              [926, 322],
              [932, 568],
              [550, 572],
            ],
            shake: 1.5,
            breakout: true,
          },
        ],
      },
    ],
  },

  hakone_intro: {
    id: 'hakone_intro',
    title: 'Vol.03 番外 · 箱根秘汤西行篇',
    palette: { bg: '#1D1410', paper: '#F3E9D6', ink: '#090A0D', accent: '#FFD21E', pop: '#C8372D', cool: '#00B8EA' },
    pages: [
      {
        header: '♨ 西行下行改道 // 箱根秘汤篇 · 开汤!!',
        panels: [
          {
            speaker: '站长',
            voice: 'chief',
            art: 'chief_sweat',
            text: '喂喂喂!! 那是往西去箱根的登山车！你把一车社畜拉去温泉乡干嘛?!',
            poly: [
              [34, 70],
              [490, 62],
              [466, 294],
              [28, 304],
            ],
            shake: 1.3,
          },
          {
            speaker: '主角',
            voice: 'hero',
            art: 'hero_towel',
            text: '加班太累了，全员公费泡汤。（帽顶已稳稳叠好白毛巾）',
            poly: [
              [508, 62],
              [930, 74],
              [922, 304],
              [484, 292],
            ],
            shake: 0.7,
          },
          {
            speaker: '登山广播',
            voice: 'crowd',
            art: 'hakone_left_train',
            text: '「注意！箱根西行线车门全在左侧 ◀，顺坡逆坡请小心脚下湿滑！」',
            poly: [
              [30, 322],
              [512, 312],
              [532, 570],
              [36, 562],
            ],
            shake: 0.9,
          },
          {
            speaker: '秘汤大女将',
            voice: 'boss',
            art: 'okami_glint',
            text: '想在我大涌谷秘汤撒野？连人带木桶一起煮熟了吧！',
            poly: [
              [530, 314],
              [926, 322],
              [932, 568],
              [550, 572],
            ],
            shake: 1.5,
            breakout: true,
          },
        ],
      },
    ],
  },
});

export const COMIC_SHELF_ORDER = ['opening_prelude', 'mainline_launch', 'shinjuku_intro', 'hakone_intro'];

export function createComicPlayer() {
  return {
    active: false,
    episodeId: null,
    pageIndex: 0,
    panelIndex: 0,
    panelTimer: 0,
    charsShown: 0,
    typeAcc: 0,
    pageFlipTimer: 0,
    shatterTimer: 0,
    shards: [],
    onDone: null,
  };
}

export function startComicEpisode(cp, episodeId, onDone) {
  const ep = COMIC_EPISODES[episodeId];
  if (!ep) {
    if (onDone) onDone();
    return;
  }
  cp.active = true;
  cp.episodeId = episodeId;
  cp.pageIndex = 0;
  cp.panelIndex = 0;
  cp.panelTimer = 0;
  cp.charsShown = 0;
  cp.typeAcc = 0;
  cp.pageFlipTimer = 0.22;
  cp.shatterTimer = 0;
  cp.shards = [];
  cp.onDone = onDone || null;
}

export function skipComic(cp) {
  if (!cp.active) return;
  const done = cp.onDone;
  cp.active = false;
  cp.episodeId = null;
  cp.onDone = null;
  if (done) done();
}

function triggerComicShatter(cp, audio) {
  cp.shatterTimer = 0.4;
  cp.shards = [];
  for (let i = 0; i < 20; i++) {
    const ang = (i / 20) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
    const spd = 420 + Math.random() * 520;
    cp.shards.push({
      x: T.WORLD_W * 0.5 + (Math.random() - 0.5) * 280,
      y: T.WORLD_H * 0.5 + (Math.random() - 0.5) * 180,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 90,
      w: 44 + Math.random() * 76,
      h: 28 + Math.random() * 54,
      rot: (Math.random() - 0.5) * 0.5,
      spin: (Math.random() - 0.5) * 11,
      col: i % 3 === 0 ? '#FFD21E' : i % 3 === 1 ? '#FF2E63' : '#F4EFE1',
    });
  }
  if (audio && audio.playHeavyHit) audio.playHeavyHit();
  if (audio && audio.playGlassShatter) audio.playGlassShatter();
}

export function advanceComic(cp, audio) {
  if (!cp.active || cp.shatterTimer > 0) return;
  const ep = COMIC_EPISODES[cp.episodeId];
  if (!ep) return;
  const page = ep.pages[cp.pageIndex];
  const panel = page.panels[cp.panelIndex];

  // If current text is still typing, complete it immediately!
  if (cp.charsShown < panel.text.length) {
    cp.charsShown = panel.text.length;
    cp.panelTimer = Math.max(cp.panelTimer, 0.35);
    return;
  }

  // Otherwise advance panel -> next page -> shatter finish!
  if (cp.panelIndex + 1 < page.panels.length) {
    cp.panelIndex += 1;
    cp.panelTimer = 0;
    cp.charsShown = 0;
    cp.typeAcc = 0;
    if (audio && audio.playDash) audio.playDash();
  } else if (cp.pageIndex + 1 < ep.pages.length) {
    cp.pageIndex += 1;
    cp.panelIndex = 0;
    cp.panelTimer = 0;
    cp.charsShown = 0;
    cp.typeAcc = 0;
    cp.pageFlipTimer = 0.28;
    if (audio && audio.playLightSwing) audio.playLightSwing(2);
  } else {
    triggerComicShatter(cp, audio);
  }
}

export function updateComic(cp, dt, audio) {
  if (!cp.active) return;
  if (cp.shatterTimer > 0) {
    cp.shatterTimer -= dt;
    for (let i = 0; i < cp.shards.length; i++) {
      const s = cp.shards[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 680 * dt;
      s.rot += s.spin * dt;
    }
    if (cp.shatterTimer <= 0) {
      const done = cp.onDone;
      cp.active = false;
      cp.episodeId = null;
      cp.onDone = null;
      if (done) done();
    }
    return;
  }

  if (cp.pageFlipTimer > 0) {
    cp.pageFlipTimer = Math.max(0, cp.pageFlipTimer - dt);
  }

  const ep = COMIC_EPISODES[cp.episodeId];
  if (!ep) return;
  const page = ep.pages[cp.pageIndex];
  const panel = page.panels[cp.panelIndex];

  cp.panelTimer += dt;
  if (cp.charsShown < panel.text.length) {
    cp.typeAcc += dt * 36;
    while (cp.typeAcc >= 1 && cp.charsShown < panel.text.length) {
      cp.typeAcc -= 1;
      cp.charsShown += 1;
      if (cp.charsShown % 3 === 0 && audio && audio.playRadioBlip) {
        audio.playRadioBlip();
      }
    }
  } else if (cp.panelTimer >= 2.85) {
    // Gentle hands-free auto-advance if player simply sits back and watches!
    advanceComic(cp, audio);
  }
}

export function getComicSkipBox() {
  // Bottom-right corner cleanly avoids top-right EYE/LOG DOM pills and stays thumb-reachable on mobile!
  return { x: T.WORLD_W - 166, y: T.WORLD_H - 42, w: 146, h: 30 };
}

function drawPanelArt(ctx, art, cx, cy, t, pal) {
  ctx.save();
  ctx.translate(cx, cy);
  const bob = Math.sin(t * 5) * 3;

  // Dynamic manga halftone speedlines backdrop
  ctx.strokeStyle = pal.paper === '#151822' ? 'rgba(255,210,30,0.14)' : 'rgba(9,10,13,0.10)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + t * 0.25;
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * 45, Math.sin(ang) * 30);
    ctx.lineTo(Math.cos(ang) * 210, Math.sin(ang) * 140);
    ctx.stroke();
  }

  if (art === 'clock_panic') {
    ctx.fillStyle = '#090A0D';
    ctx.beginPath();
    ctx.arc(0, -14, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FAF8F2';
    ctx.beginPath();
    ctx.arc(0, -14, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.pop;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(-10, -48);
    ctx.moveTo(0, -14);
    ctx.lineTo(28, -22 + Math.sin(t * 14) * 3);
    ctx.stroke();
    ctx.fillStyle = pal.pop;
    ctx.font = '900 18px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('23:58!!', 0, 52);
  } else if (art === 'crowd_jam') {
    ctx.fillStyle = '#252B3B';
    ctx.fillRect(-100, -56, 200, 96);
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 3;
    ctx.strokeRect(-100, -56, 200, 96);
    for (let k = -2; k <= 2; k++) {
      ctx.fillStyle = k % 2 === 0 ? '#FAF8F2' : '#FFD21E';
      ctx.beginPath();
      ctx.arc(k * 34 + Math.sin(t * 14 + k) * 3, -12, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (art === 'chief_sweat' || art === 'chief_warn' || art === 'chief_pale' || art === 'chief_shout' || art === 'chief_panic_noir') {
    // Expressive Trigger-style panicked Stationmaster silhouette!
    ctx.translate(0, bob);
    ctx.fillStyle = art === 'chief_pale' ? '#DDE4EE' : '#26304A';
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 3;
    ctx.fillRect(-34, -14, 68, 56);
    ctx.strokeRect(-34, -14, 68, 56);
    ctx.fillStyle = art === 'chief_pale' ? '#EDF2F7' : '#FFE4CC';
    ctx.beginPath();
    ctx.arc(0, -34, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Stationmaster cap
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(-28, -58, 56, 16);
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(-8, -54, 16, 8);
    // Sweat drop!
    ctx.fillStyle = COLORS.cyan;
    ctx.beginPath();
    ctx.arc(32, -36 + ((t * 28) % 18), 5.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (art === 'red_button') {
    ctx.fillStyle = '#181E2E';
    ctx.fillRect(-58, -10, 116, 52);
    ctx.fillStyle = COLORS.magenta;
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(0, -14 + Math.sin(t * 14) * 3, 40, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('紧急呼叫!', 0, -10);
  } else if (art === 'hero_glove' || art === 'hero_crate' || art === 'hero_shades' || art === 'hero_breakout' || art === 'hero_noir' || art === 'hero_towel') {
    // Protagonist cool silhouette + white glove + cyan shades glint!
    ctx.translate(0, bob * 0.6);
    ctx.fillStyle = art === 'hero_noir' ? '#FAF8F2' : '#0B0E14';
    ctx.strokeStyle = art === 'hero_noir' ? '#090A0D' : pal.ink;
    ctx.lineWidth = 3.5;
    ctx.fillRect(-38, -12, 76, 62);
    ctx.strokeRect(-38, -12, 76, 62);
    // Cyan tie
    ctx.fillStyle = COLORS.cyan;
    ctx.fillRect(-6, -10, 12, 42);
    // Head + crisp white cap
    ctx.fillStyle = '#FFE8D6';
    ctx.fillRect(-22, -46, 44, 34);
    ctx.strokeRect(-22, -46, 44, 34);
    ctx.fillStyle = '#FAF8F2';
    ctx.fillRect(-28, -64, 56, 20);
    ctx.strokeRect(-28, -64, 56, 20);
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(-7, -60, 14, 9);
    // Hakone folded white onsen towel on top of cap!
    if (art === 'hero_towel') {
      ctx.fillStyle = '#FAF8F2';
      ctx.fillRect(-16, -74, 32, 10);
      ctx.strokeRect(-16, -74, 32, 10);
      ctx.fillStyle = '#C8372D';
      ctx.fillRect(-16, -70, 32, 3);
    }
    // Blazing cyan shades glint!
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(-20, -38, 40, 12);
    ctx.fillStyle = COLORS.cyan;
    ctx.fillRect(-16 + ((t * 48) % 24), -36, 10, 8);
    // Crisp white glove fist!
    const fx = art === 'hero_breakout' ? 56 : 44;
    ctx.fillStyle = '#FAF8F2';
    ctx.beginPath();
    ctx.arc(fx, 4, art === 'hero_breakout' ? 28 : 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (art === 'hero_breakout') {
      ctx.fillStyle = COLORS.yellow;
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 5;
      ctx.font = '900 42px sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeText('定刻発車!!', -20, 10);
      ctx.fillText('定刻発車!!', -20, 10);
    }
  } else if (art === 'shibuya_x' || art === 'hakone_left_train') {
    ctx.fillStyle = art === 'hakone_left_train' ? '#C8372D' : '#11141C';
    ctx.fillRect(-108, -50, 216, 92);
    ctx.strokeStyle = COLORS.yellow;
    ctx.lineWidth = 3.5;
    ctx.strokeRect(-108, -50, 216, 92);
    ctx.fillStyle = COLORS.yellow;
    ctx.font = '900 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(art === 'hakone_left_train' ? '◀ 箱根登山 · 左门塞人!!' : '✕ 涩谷全向十字路口', 0, 4);
  } else if (art === 'champagne_glint' || art === 'okami_glint') {
    ctx.fillStyle = art === 'okami_glint' ? '#8B1E2D' : '#FAF8F2';
    ctx.strokeStyle = '#090A0D';
    ctx.lineWidth = 3.5;
    ctx.fillRect(-36, -12, 72, 60);
    ctx.strokeRect(-36, -12, 72, 60);
    ctx.fillStyle = COLORS.yellow;
    ctx.beginPath();
    ctx.arc(0, -34, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(-18, -40, 36, 10);
    ctx.fillStyle = art === 'okami_glint' ? COLORS.cyan : COLORS.magenta;
    ctx.font = '900 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(art === 'okami_glint' ? '♨ 秘汤大女将' : '🥂 香槟塔夜王', 0, 56);
  }

  ctx.restore();
}

export function renderComicOverlay(ctx, cp, time) {
  if (!cp || !cp.active) return;

  // Shatter explosion revealing the live Title or ST-01 platform right underneath!
  if (cp.shatterTimer > 0) {
    ctx.save();
    for (let i = 0; i < cp.shards.length; i++) {
      const s = cp.shards[i];
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.globalAlpha = clamp(cp.shatterTimer / 0.35, 0, 1);
      ctx.fillStyle = s.col;
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = 3;
      ctx.fillRect(-s.w * 0.5, -s.h * 0.5, s.w, s.h);
      ctx.strokeRect(-s.w * 0.5, -s.h * 0.5, s.w, s.h);
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  const ep = COMIC_EPISODES[cp.episodeId];
  if (!ep) return;
  const page = ep.pages[cp.pageIndex];
  const pal = ep.palette;

  ctx.save();
  // Bold manga backdrop
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, T.WORLD_W, T.WORLD_H);

  // Page-flip subtle slide-in
  if (cp.pageFlipTimer > 0) {
    const f = cp.pageFlipTimer / 0.28;
    ctx.translate(f * 120, 0);
  }

  // Top chapter banner
  ctx.fillStyle = pal.accent;
  ctx.fillRect(24, 14, 520, 34);
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 14, 520, 34);
  ctx.fillStyle = '#090A0D';
  ctx.font = '900 15px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${page.header}  (第 ${cp.pageIndex + 1}/${ep.pages.length} 页)`, 38, 36);

  // Draw all revealed panels up to panelIndex!
  for (let i = 0; i <= cp.panelIndex; i++) {
    const pan = page.panels[i];
    const isCurrent = i === cp.panelIndex;
    const enterProg = isCurrent ? clamp(cp.panelTimer / 0.16, 0, 1) : 1;
    const overshoot = enterProg < 1 ? 1 + Math.sin(enterProg * Math.PI) * 0.05 : 1;
    const shakeAmt = isCurrent && cp.panelTimer < 0.22 ? (pan.shake || 0.8) * 5 * (1 - cp.panelTimer / 0.22) : 0;
    const sx = (Math.random() - 0.5) * shakeAmt;
    const sy = (Math.random() - 0.5) * shakeAmt;

    // Polygon centroid
    let cx = 0;
    let cy = 0;
    for (let k = 0; k < pan.poly.length; k++) {
      cx += pan.poly[k][0];
      cy += pan.poly[k][1];
    }
    cx /= pan.poly.length;
    cy /= pan.poly.length;

    ctx.save();
    ctx.translate(cx + sx, cy + sy);
    ctx.scale(overshoot, overshoot);
    ctx.translate(-cx, -cy);

    // Hard ink shadow behind polygon
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    for (let k = 0; k < pan.poly.length; k++) {
      const pt = pan.poly[k];
      if (k === 0) ctx.moveTo(pt[0] + 6, pt[1] + 6);
      else ctx.lineTo(pt[0] + 6, pt[1] + 6);
    }
    ctx.closePath();
    ctx.fill();

    // Clipped panel interior
    ctx.save();
    ctx.beginPath();
    for (let k = 0; k < pan.poly.length; k++) {
      const pt = pan.poly[k];
      if (k === 0) ctx.moveTo(pt[0], pt[1]);
      else ctx.lineTo(pt[0], pt[1]);
    }
    ctx.closePath();
    ctx.fillStyle = pal.paper;
    ctx.fill();
    ctx.clip();

    drawPanelArt(ctx, pan.art, cx, cy - 22, time, pal);

    // Dim non-active previous panels slightly so focus snaps 100% to active speaker!
    if (!isCurrent) {
      ctx.fillStyle = 'rgba(9, 10, 13, 0.34)';
      ctx.fillRect(0, 0, T.WORLD_W, T.WORLD_H);
    }
    ctx.restore();

    // Thick hand-inked slanted panel border
    ctx.strokeStyle = isCurrent ? pal.accent : pal.ink;
    ctx.lineWidth = isCurrent ? 5 : 3.5;
    ctx.beginPath();
    for (let k = 0; k < pan.poly.length; k++) {
      const pt = pan.poly[k];
      if (k === 0) ctx.moveTo(pt[0], pt[1]);
      else ctx.lineTo(pt[0], pt[1]);
    }
    ctx.closePath();
    ctx.stroke();

    // Comic dialogue box anchored along bottom of panel!
    const textShown = isCurrent ? pan.text.slice(0, cp.charsShown) : pan.text;
    const minX = Math.min(...pan.poly.map((p) => p[0])) + 14;
    const maxX = Math.max(...pan.poly.map((p) => p[0])) - 14;
    const maxY = Math.max(...pan.poly.map((p) => p[1])) - 12;
    const boxW = maxX - minX;
    const boxH = 54;
    const boxY = maxY - boxH;

    ctx.fillStyle = '#090A0D';
    ctx.fillRect(minX, boxY, boxW, boxH);
    ctx.strokeStyle = isCurrent ? pal.pop : '#5A657D';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(minX, boxY, boxW, boxH);

    // Speaker pill
    ctx.fillStyle = pan.speaker === '主角' ? pal.cool : pan.speaker === '站长' ? pal.accent : pal.pop;
    ctx.fillRect(minX + 6, boxY - 12, 76, 18);
    ctx.fillStyle = '#090A0D';
    ctx.font = '900 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(pan.speaker, minX + 44, boxY + 1);

    // Dialogue text (auto-fit width)
    ctx.fillStyle = '#FAF8F2';
    ctx.font = '900 14px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(textShown, minX + 12, boxY + 32, boxW - 24);
    ctx.restore();
  }

  // Bottom-right Skip button & Bottom-left click-to-continue prompt
  const skipBox = getComicSkipBox();
  ctx.fillStyle = '#090A0D';
  ctx.fillRect(skipBox.x, skipBox.y, skipBox.w, skipBox.h);
  ctx.strokeStyle = pal.pop;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(skipBox.x, skipBox.y, skipBox.w, skipBox.h);
  ctx.fillStyle = '#FAF8F2';
  ctx.font = '900 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('跳过漫画 [ESC] >>', skipBox.x + skipBox.w * 0.5, skipBox.y + 19);

  ctx.fillStyle = pal.accent;
  ctx.font = '800 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('点击画面 / 按 [Space / Enter] 继续下一格  ·  右键或 [ESC] 跳过', 28, T.WORLD_H - 20);
  ctx.restore();
}
