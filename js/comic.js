import { T } from './tuning.js';
import { clamp } from './defs.js';

// Dedicated irregular-aspect cinematic manga SVGs + 10 gutter-overlapping mini-insets
// (100% distinct from the square 420x420 settlement newspaper posters!)
const COMIC_ART_URLS = Object.freeze({
  clock_panic: './assets/comics/comic-clock-jam.svg',
  crowd_jam: './assets/comics/comic-door-jam.svg',
  chief_sweat: './assets/comics/comic-chief-desk.svg',
  red_button: './assets/comics/comic-red-button.svg',
  hero_glove: './assets/comics/comic-hero-glove.svg',
  chief_warn: './assets/comics/comic-chief-rules.svg',
  hero_crate: './assets/comics/comic-hero-crate.svg',
  chief_pale: './assets/comics/comic-chief-shock.svg',
  chief_shout: './assets/comics/comic-chief-whistle.svg',
  hero_shades: './assets/comics/comic-hero-visor.svg',
  hero_breakout: './assets/comics/comic-breakout-punch.svg',
  chief_panic_noir: './assets/comics/comic-switch-bent.svg',
  shibuya_x: './assets/comics/comic-shibuya-noir.svg',
  champagne_glint: './assets/comics/comic-champagne-tower.svg',
  hero_noir: './assets/comics/comic-hero-noir-walk.svg',
  hakone_switch: './assets/comics/comic-hakone-switch.svg',
  hero_towel: './assets/comics/comic-hakone-towel.svg',
  hakone_left_train: './assets/comics/comic-hakone-leftdoor.svg',
  okami_glint: './assets/comics/comic-okami-boss.svg',

  // 10 gutter-overlapping micro-inset panels (wordless / SFX manga punch!)
  inset_tick: './assets/comics/inset-tick.svg',
  inset_finger: './assets/comics/inset-finger.svg',
  inset_snap: './assets/comics/inset-snap.svg',
  inset_pricetag: './assets/comics/inset-pricetag.svg',
  inset_eye_slash: './assets/comics/inset-eye-slash.svg',
  inset_chief_cover: './assets/comics/inset-chief-cover.svg',
  inset_cork_pop: './assets/comics/inset-cork-pop.svg',
  inset_kabuki_sign: './assets/comics/inset-kabuki-sign.svg',
  inset_onsen_seal: './assets/comics/inset-onsen-seal.svg',
  inset_black_egg: './assets/comics/inset-black-egg.svg',
});

const COMIC_IMAGES = {};
if (typeof Image !== 'undefined') {
  for (const [key, src] of Object.entries(COMIC_ART_URLS)) {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    COMIC_IMAGES[key] = img;
  }
}

export const COMIC_EPISODES = Object.freeze({
  opening_prelude: {
    id: 'opening_prelude',
    shortLabel: '01 序幕',
    title: 'Vol.01 序幕 · 23:58 末班地狱',
    palette: { bg: '#0D1018', paper: '#F4EFE1', ink: '#090A0D', accent: '#FFD21E', pop: '#FF2E63', cool: '#00D1FF' },
    pages: [
      {
        // Asymmetric Layout 1: Wide top-left + TALL right door column + compact bottom-left + low punchy bottom-right!
        header: 'NO.01 // 湘南线 · 23:58 末班车危机',
        panels: [
          {
            speaker: '站长',
            voice: 'chief',
            art: 'clock_panic',
            text: '完了完了！23:58 了，这帮醉鬼把车门全堵死了！！',
            poly: [
              [26, 62],
              [548, 56],
              [520, 276],
              [22, 290],
            ],
            shake: 1,
          },
          {
            speaker: '站台乘客',
            voice: 'crowd',
            art: 'crowd_jam',
            text: '「挤不动了!!」「我 28 寸行李箱卡门里了!!」',
            poly: [
              [564, 58],
              [934, 68],
              [924, 376],
              [536, 356],
            ],
            shake: 0.7,
            insets: [
              { art: 'inset_tick', x: 466, y: 94, w: 138, h: 66, rot: -0.08, delay: 0.12, border: '#FF2E63' },
            ],
          },
          {
            speaker: '站长',
            voice: 'chief',
            art: 'chief_sweat',
            text: '全线晚点咱俩全得写检讨啊！！没办法了……',
            poly: [
              [24, 306],
              [516, 292],
              [496, 546],
              [30, 540],
            ],
            shake: 0.8,
          },
          {
            speaker: '站长',
            voice: 'chief',
            art: 'red_button',
            text: '只能把传说中「从未晚点过 1 秒」的那个男人叫出来了!!',
            poly: [
              [532, 370],
              [926, 390],
              [934, 548],
              [512, 548],
            ],
            shake: 1.4,
            insets: [
              { art: 'inset_finger', x: 448, y: 348, w: 126, h: 76, rot: 0.08, delay: 0.12, border: '#FFD21E' },
            ],
          },
        ],
      },
      {
        // Asymmetric Layout 2: TALL heroic left vertical + wide upper-right + stair-stepped center inset + tall bottom-right gag shock!
        header: 'NO.02 // 传说站务员 · 白手套出山',
        panels: [
          {
            speaker: '主角',
            voice: 'hero',
            art: 'hero_glove',
            text: '夜班实习站务员，报到。（啪! 扯紧白手套）',
            poly: [
              [24, 60],
              [356, 68],
              [334, 366],
              [22, 354],
            ],
            shake: 0.9,
            insets: [
              { art: 'inset_snap', x: 274, y: 90, w: 124, h: 70, rot: -0.07, delay: 0.14, border: '#00D1FF' },
            ],
          },
          {
            speaker: '站长',
            voice: 'chief',
            art: 'chief_warn',
            text: '记住两条死命令：第一必须准点，第二……绝对不准破坏站台公物!!',
            poly: [
              [374, 66],
              [934, 58],
              [926, 266],
              [356, 278],
            ],
            shake: 1.0,
          },
          {
            speaker: '主角',
            voice: 'hero',
            art: 'hero_crate',
            text: '明白。站长你把发车铃按住就行。',
            poly: [
              [24, 370],
              [492, 384],
              [472, 548],
              [28, 544],
            ],
            shake: 0.7,
            insets: [
              { art: 'inset_pricetag', x: 346, y: 284, w: 148, h: 80, rot: 0.05, delay: 0.12, border: '#FFD21E' },
            ],
          },
          {
            speaker: '站长',
            voice: 'chief',
            art: 'chief_pale',
            text: '等等!! 你眼神怎么锁死在自动贩卖机上了?! 修那个很贵的啊——!!',
            poly: [
              [508, 286],
              [928, 280],
              [934, 548],
              [490, 548],
            ],
            shake: 1.5,
          },
        ],
      },
    ],
  },

  mainline_launch: {
    id: 'mainline_launch',
    shortLabel: '02 发车',
    title: 'Vol.01 发车 · 破格发车!!',
    palette: { bg: '#0D1018', paper: '#F4EFE1', ink: '#090A0D', accent: '#FFD21E', pop: '#FF2E63', cool: '#00D1FF' },
    pages: [
      {
        // Asymmetric Layout 3: Razor diagonal split top + center eye-slit inset + giant panoramic breakout spread w/ reaction inset!
        header: '23:58:55 // 最终发车倒计时!!',
        panels: [
          {
            speaker: '站长',
            voice: 'chief',
            art: 'chief_shout',
            text: '管不了了!! 赔偿账单明天再算，给我准点发车——!!',
            poly: [
              [26, 66],
              [596, 56],
              [534, 266],
              [22, 284],
            ],
            shake: 1.4,
          },
          {
            speaker: '主角',
            voice: 'hero',
            art: 'hero_shades',
            text: '23:59 · 全员上车。',
            poly: [
              [614, 58],
              [934, 68],
              [924, 276],
              [552, 266],
            ],
            shake: 0.9,
            insets: [
              { art: 'inset_eye_slash', x: 462, y: 92, w: 184, h: 54, rot: -0.05, delay: 0.1, border: '#00D1FF' },
            ],
          },
          {
            speaker: '定刻発車!!',
            voice: 'hero',
            art: 'hero_breakout',
            text: '一拳砸碎漫画边框 — 准点发车 START!!',
            poly: [
              [32, 294],
              [930, 286],
              [920, 548],
              [40, 552],
            ],
            shake: 1.8,
            breakout: true,
            insets: [
              { art: 'inset_chief_cover', x: 48, y: 312, w: 148, h: 80, rot: -0.06, delay: 0.16, border: '#FF2E63' },
            ],
          },
        ],
      },
    ],
  },

  shinjuku_intro: {
    id: 'shinjuku_intro',
    shortLabel: '03 新宿',
    title: 'Vol.02 番外 · 新宿底片夜战',
    palette: { bg: '#090A0D', paper: '#151822', ink: '#FAF8F2', accent: '#FFD21E', pop: '#FF2E63', cool: '#00D1FF' },
    pages: [
      {
        // Asymmetric Layout 4: 3 stacked noir strips on left + TOWERING FULL-HEIGHT RIGHT VERTICAL CHAMPAGNE TOWER SHOWPIECE!
        header: '🔀 湘南新宿线强制改道 // 底片反色夜战!!',
        panels: [
          {
            speaker: '站长',
            voice: 'chief',
            art: 'chief_panic_noir',
            text: '喂!! 你把横滨道岔砸歪了，末班车拐去新宿歌舞伎町了!!',
            poly: [
              [24, 60],
              [562, 56],
              [544, 224],
              [22, 234],
            ],
            shake: 1.2,
          },
          {
            speaker: '广播',
            voice: 'crowd',
            art: 'shibuya_x',
            text: '「下一站：涩谷全向十字路口 — 左侧双倍急行门同步开启!!」',
            poly: [
              [22, 248],
              [542, 238],
              [556, 396],
              [26, 404],
            ],
            shake: 0.8,
          },
          {
            speaker: '香槟塔夜王',
            voice: 'boss',
            art: 'champagne_glint',
            text: '呵，穿着白手套闯进我的不夜城？先砸碎我的黄金香槟塔吧！',
            poly: [
              [578, 58],
              [934, 66],
              [924, 548],
              [570, 544],
            ],
            shake: 1.2,
            insets: [
              { art: 'inset_cork_pop', x: 490, y: 244, w: 124, h: 68, rot: -0.09, delay: 0.14, border: '#FFD21E' },
            ],
          },
          {
            speaker: '主角',
            voice: 'hero',
            art: 'hero_noir',
            text: '不夜城也得遵守 23:59 时刻表。',
            poly: [
              [26, 416],
              [556, 408],
              [554, 548],
              [30, 548],
            ],
            shake: 1.5,
            breakout: true,
            insets: [
              { art: 'inset_kabuki_sign', x: 488, y: 414, w: 144, h: 52, rot: 0.05, delay: 0.12, border: '#FF2E63' },
            ],
          },
        ],
      },
    ],
  },

  hakone_intro: {
    id: 'hakone_intro',
    shortLabel: '04 箱根',
    title: 'Vol.03 番外 · 箱根秘汤西行篇',
    palette: { bg: '#1D1410', paper: '#F3E9D6', ink: '#090A0D', accent: '#FFD21E', pop: '#C8372D', cool: '#00B8EA' },
    pages: [
      {
        // Asymmetric Layout 5: FULL-WIDTH PANORAMIC TOP SCROLL + tall calm left bathhouse portrait + stacked wide right strips!
        header: '♨ 西行下行改道 // 箱根秘汤篇 · 开汤!!',
        panels: [
          {
            speaker: '站长',
            voice: 'chief',
            art: 'hakone_switch',
            text: '喂喂喂!! 那是往西去箱根的登山车！你把一车社畜拉去温泉乡干嘛?!',
            poly: [
              [24, 60],
              [934, 56],
              [926, 224],
              [28, 236],
            ],
            shake: 1.3,
            insets: [
              { art: 'inset_onsen_seal', x: 786, y: 68, w: 130, h: 72, rot: 0.06, delay: 0.14, border: '#FFD21E' },
            ],
          },
          {
            speaker: '主角',
            voice: 'hero',
            art: 'hero_towel',
            text: '加班太累了，全员公费泡汤。（帽顶已稳稳叠好白毛巾）',
            poly: [
              [26, 250],
              [312, 242],
              [298, 546],
              [30, 542],
            ],
            shake: 0.7,
          },
          {
            speaker: '登山广播',
            voice: 'crowd',
            art: 'hakone_left_train',
            text: '「注意！箱根西行线车门全在左侧 ◀，顺坡逆坡请小心脚下湿滑！」',
            poly: [
              [328, 242],
              [928, 238],
              [932, 376],
              [316, 384],
            ],
            shake: 0.9,
          },
          {
            speaker: '浮世绘番长',
            voice: 'boss',
            art: 'okami_glint',
            text: '敢穿着制服闯进老子的露天秘汤？连人带澡盆一起煮熟了吧！',
            poly: [
              [314, 396],
              [932, 388],
              [926, 548],
              [310, 548],
            ],
            shake: 1.5,
            breakout: true,
            insets: [
              { art: 'inset_black_egg', x: 246, y: 378, w: 124, h: 74, rot: -0.07, delay: 0.14, border: '#FFD21E' },
            ],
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
    fromShelf: false,
    pageIndex: 0,
    panelIndex: 0,
    panelTimer: 0,
    charsShown: 0,
    typeAcc: 0,
    pageFlipTimer: 0,
    shatterTimer: 0,
    inputCooldown: 0,
    shards: [],
    onDone: null,
  };
}

export function startComicEpisode(cp, episodeId, onDone, options = {}) {
  const ep = COMIC_EPISODES[episodeId];
  if (!ep) {
    if (onDone) onDone();
    return;
  }
  cp.active = true;
  cp.episodeId = episodeId;
  cp.fromShelf = Boolean(options.fromShelf);
  cp.pageIndex = 0;
  cp.panelIndex = 0;
  cp.panelTimer = 0;
  cp.charsShown = 0;
  cp.typeAcc = 0;
  cp.pageFlipTimer = 0.2;
  cp.shatterTimer = 0;
  cp.inputCooldown = 0.22;
  cp.shards = [];
  cp.onDone = onDone || null;
}

export function skipComic(cp) {
  if (!cp.active) return;
  const done = cp.onDone;
  cp.active = false;
  cp.episodeId = null;
  cp.fromShelf = false;
  cp.shatterTimer = 0;
  cp.onDone = null;
  if (done) done();
}

function triggerComicShatter(cp, audio) {
  cp.shatterTimer = 0.36;
  cp.shards = [];
  for (let i = 0; i < 20; i++) {
    const ang = (i / 20) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
    const spd = 440 + Math.random() * 520;
    cp.shards.push({
      x: T.WORLD_W * 0.5 + (Math.random() - 0.5) * 280,
      y: T.WORLD_H * 0.5 + (Math.random() - 0.5) * 180,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 90,
      w: 44 + Math.random() * 74,
      h: 28 + Math.random() * 52,
      rot: (Math.random() - 0.5) * 0.5,
      spin: (Math.random() - 0.5) * 11,
      col: i % 3 === 0 ? '#FFD21E' : i % 3 === 1 ? '#FF2E63' : '#F4EFE1',
    });
  }
  if (audio && audio.playHeavyHit) audio.playHeavyHit();
  if (audio && audio.playGlassShatter) audio.playGlassShatter();
}

export function advanceComic(cp, audio) {
  if (!cp.active || cp.shatterTimer > 0 || cp.inputCooldown > 0) return;
  const ep = COMIC_EPISODES[cp.episodeId];
  if (!ep) return;
  const page = ep.pages[cp.pageIndex];
  const panel = page.panels[cp.panelIndex];

  // If current text is still typing, finish it cleanly on click (then wait for next click!)
  if (cp.charsShown < panel.text.length) {
    cp.charsShown = panel.text.length;
    cp.inputCooldown = 0.14;
    if (audio && audio.playRadioBlip) audio.playRadioBlip();
    return;
  }

  // Advance panel -> next page -> shatter finish!
  if (cp.panelIndex + 1 < page.panels.length) {
    cp.panelIndex += 1;
    cp.panelTimer = 0;
    cp.charsShown = 0;
    cp.typeAcc = 0;
    cp.inputCooldown = 0.15;
    if (audio && audio.playDash) audio.playDash();
  } else if (cp.pageIndex + 1 < ep.pages.length) {
    cp.pageIndex += 1;
    cp.panelIndex = 0;
    cp.panelTimer = 0;
    cp.charsShown = 0;
    cp.typeAcc = 0;
    cp.pageFlipTimer = 0.24;
    cp.inputCooldown = 0.22;
    if (audio && audio.playLightSwing) audio.playLightSwing(2);
  } else {
    triggerComicShatter(cp, audio);
  }
}

export function updateComic(cp, dt, audio) {
  if (!cp.active) return;
  if (cp.inputCooldown > 0) {
    cp.inputCooldown = Math.max(0, cp.inputCooldown - dt);
  }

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
      cp.fromShelf = false;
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
    cp.typeAcc += dt * 42;
    while (cp.typeAcc >= 1 && cp.charsShown < panel.text.length) {
      cp.typeAcc -= 1;
      cp.charsShown += 1;
      if (cp.charsShown % 3 === 0 && audio && audio.playRadioBlip) {
        audio.playRadioBlip();
      }
    }
  }
}

export function getComicSkipBox() {
  return { x: T.WORLD_W - 168, y: T.WORLD_H - 40, w: 146, h: 30 };
}

export function getComicChapterBoxes() {
  const out = [];
  const startX = 452;
  const w = 74;
  const gap = 6;
  for (let i = 0; i < COMIC_SHELF_ORDER.length; i++) {
    const epId = COMIC_SHELF_ORDER[i];
    const ep = COMIC_EPISODES[epId];
    out.push({
      episodeId: epId,
      label: ep ? ep.shortLabel : `0${i + 1}`,
      x: startX + i * (w + gap),
      y: 16,
      w,
      h: 30,
    });
  }
  return out;
}

function isPointerInside(pointer, box) {
  if (!pointer) return false;
  return (
    pointer.x >= box.x &&
    pointer.x <= box.x + box.w &&
    pointer.y >= box.y &&
    pointer.y <= box.y + box.h
  );
}

function drawWrappedText(ctx, text, x, y, maxW, lineH) {
  const lines = [];
  let cur = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = cur + ch;
    if (ctx.measureText(next).width > maxW && cur.length > 0) {
      lines.push(cur);
      cur = ch;
      if (lines.length >= 2) break;
    } else {
      cur = next;
    }
  }
  if (cur && lines.length < 2) {
    lines.push(cur);
  }
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], x, y + i * lineH, maxW);
  }
}

function drawPanelArt(ctx, art, minX, minY, boxW, boxH, t, pal, enterAge) {
  const img = COMIC_IMAGES[art];
  if (img && img.complete && img.naturalWidth > 0) {
    const settle = Math.max(0, 0.05 - enterAge * 0.22);
    const zoom = 1.03 + Math.sin(t * 1.2) * 0.012 + settle;
    const driftX = Math.sin(t * 0.9) * 3;
    const driftY = Math.cos(t * 0.8) * 2;
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const scale = Math.max(boxW / iw, boxH / ih) * zoom;
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = minX + (boxW - dw) * 0.5 + driftX;
    // Tall panels frame cleanly top-biased; wide panels center slightly upward above dialogue box
    const yBias = boxH > boxW * 1.05 ? 0.28 : 0.42;
    const dy = minY + (boxH - dh) * yBias + driftY;
    ctx.drawImage(img, dx, dy, dw, dh);
    return;
  }
  ctx.fillStyle = pal.paper;
  ctx.fillRect(minX, minY, boxW, boxH);
}

function drawComicInset(ctx, ins, isCurrent, panelTimer, pal) {
  const age = isCurrent ? panelTimer - (ins.delay || 0.12) : 1;
  if (age <= 0) return;

  const prog = clamp(age / 0.15, 0, 1);
  // Punchy manga "SNAP!" elastic pop-in scale: 0.25 -> 1.12 -> 1.0!
  const popScale = prog < 1 ? 0.25 + prog * 0.75 + Math.sin(prog * Math.PI) * 0.14 : 1;
  const cx = ins.x + ins.w * 0.5;
  const cy = ins.y + ins.h * 0.5;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(ins.rot || 0);
  ctx.scale(popScale, popScale);
  ctx.translate(-ins.w * 0.5, -ins.h * 0.5);

  // Hard manga offset drop shadow so the mini-inset floats dramatically above panel gutters!
  ctx.fillStyle = '#000000';
  ctx.fillRect(6, 6, ins.w, ins.h);

  // Clipped inset artwork
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, ins.w, ins.h);
  ctx.clip();
  ctx.fillStyle = '#090A0D';
  ctx.fillRect(0, 0, ins.w, ins.h);
  const img = COMIC_IMAGES[ins.art];
  if (img && img.complete && img.naturalWidth > 0) {
    const scale = Math.max(ins.w / img.naturalWidth, ins.h / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(img, (ins.w - dw) * 0.5, (ins.h - dh) * 0.5, dw, dh);
  }
  if (!isCurrent) {
    ctx.fillStyle = 'rgba(9, 10, 13, 0.22)';
    ctx.fillRect(0, 0, ins.w, ins.h);
  }
  ctx.restore();

  // Double-frame Trigger border: thick black outer + vibrant accent inner rim!
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 6.5;
  ctx.strokeRect(0, 0, ins.w, ins.h);
  ctx.strokeStyle = isCurrent ? ins.border || pal.accent : '#FAF8F2';
  ctx.lineWidth = 2.6;
  ctx.strokeRect(0, 0, ins.w, ins.h);
  ctx.restore();
}

export function renderComicOverlay(ctx, cp, time, pointer = null) {
  if (!cp || !cp.active) return;

  // Shatter explosion revealing the live Title or next stage right underneath!
  if (cp.shatterTimer > 0) {
    ctx.save();
    for (let i = 0; i < cp.shards.length; i++) {
      const s = cp.shards[i];
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.globalAlpha = clamp(cp.shatterTimer / 0.34, 0, 1);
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

  // Subtle horizontal slide on page flip (only applied to panels + insets, not fixed UI chrome!)
  const flipShiftX = cp.pageFlipTimer > 0 ? (cp.pageFlipTimer / 0.24) * 90 : 0;

  // Top chapter banner
  const headerW = cp.fromShelf ? 414 : 520;
  ctx.fillStyle = pal.accent;
  ctx.fillRect(24, 14, headerW, 34);
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 14, headerW, 34);
  ctx.fillStyle = '#090A0D';
  ctx.font = '900 14.5px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${page.header}  (第 ${cp.pageIndex + 1}/${ep.pages.length} 页)`, 36, 36, headerW - 22);

  // Optional 4-chapter selector pills when browsing from 📚 漫画刊!
  if (cp.fromShelf) {
    const chBoxes = getComicChapterBoxes();
    for (let i = 0; i < chBoxes.length; i++) {
      const cb = chBoxes[i];
      const active = cb.episodeId === cp.episodeId;
      const hov = isPointerInside(pointer, cb);
      ctx.fillStyle = active ? pal.pop : hov ? pal.accent : '#141926';
      ctx.fillRect(cb.x, cb.y, cb.w, cb.h);
      ctx.strokeStyle = active || hov ? '#FAF8F2' : '#58647A';
      ctx.lineWidth = active ? 2.5 : 1.8;
      ctx.strokeRect(cb.x, cb.y, cb.w, cb.h);
      ctx.fillStyle = active ? '#FAF8F2' : hov ? '#090A0D' : '#D4DCF0';
      ctx.font = '900 11.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(cb.label, cb.x + cb.w * 0.5, cb.y + 19);
    }
  }

  // Pass 1: Draw all revealed main asymmetric panels up to panelIndex!
  ctx.save();
  if (flipShiftX > 0) {
    ctx.translate(flipShiftX, 0);
  }
  for (let i = 0; i <= cp.panelIndex; i++) {
    const pan = page.panels[i];
    const isCurrent = i === cp.panelIndex;
    const enterProg = isCurrent ? clamp(cp.panelTimer / 0.16, 0, 1) : 1;
    const overshoot = enterProg < 1 ? 1 + Math.sin(enterProg * Math.PI) * 0.045 : 1;
    const shakeAmt = isCurrent && cp.panelTimer < 0.2 ? (pan.shake || 0.8) * 4.5 * (1 - cp.panelTimer / 0.2) : 0;
    const sx = shakeAmt > 0 ? Math.sin(time * 95 + i) * shakeAmt : 0;
    const sy = shakeAmt > 0 ? Math.cos(time * 83 + i) * shakeAmt : 0;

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

    const pMinX = Math.min(...pan.poly.map((p) => p[0]));
    const pMaxX = Math.max(...pan.poly.map((p) => p[0]));
    const pMinY = Math.min(...pan.poly.map((p) => p[1]));
    const pMaxY = Math.max(...pan.poly.map((p) => p[1]));
    const panelH = pMaxY - pMinY;
    drawPanelArt(ctx, pan.art, pMinX, pMinY, pMaxX - pMinX, panelH, time, pal, isCurrent ? cp.panelTimer : 1);

    if (!isCurrent) {
      ctx.fillStyle = 'rgba(9, 10, 13, 0.30)';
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

    // Adaptive dialogue box anchored along bottom of panel (sleek on short strips, full on tall panels!)
    const textShown = isCurrent ? pan.text.slice(0, cp.charsShown) : pan.text;
    const minX = pMinX + 12;
    const maxX = pMaxX - 12;
    const boxW = maxX - minX;
    const compact = panelH < 178;
    const boxH = compact ? 46 : 54;
    const boxY = pMaxY - 8 - boxH;

    ctx.fillStyle = 'rgba(9, 10, 13, 0.94)';
    ctx.fillRect(minX, boxY, boxW, boxH);
    ctx.strokeStyle = isCurrent ? pal.pop : '#5A657D';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(minX, boxY, boxW, boxH);

    // Speaker pill
    ctx.fillStyle = pan.speaker === '主角' ? pal.cool : pan.speaker === '站长' ? pal.accent : pal.pop;
    ctx.fillRect(minX + 6, boxY - 11, 76, 17);
    ctx.fillStyle = '#090A0D';
    ctx.font = '900 10.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(pan.speaker, minX + 44, boxY + 1);

    // Crisp 2-line wrapped dialogue text
    ctx.fillStyle = '#FAF8F2';
    ctx.font = compact ? '900 12.5px sans-serif' : '900 13.5px sans-serif';
    ctx.textAlign = 'left';
    drawWrappedText(ctx, textShown, minX + 11, boxY + (compact ? 19 : 22), boxW - 34, compact ? 16.5 : 18.5);

    // Bouncing ▼ continue indicator once current panel finishes typing!
    if (isCurrent && cp.charsShown >= pan.text.length) {
      const bob = Math.sin(time * 7.5) * 2.5;
      ctx.fillStyle = pal.accent;
      ctx.font = '900 13px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('▼', minX + boxW - 9, boxY + boxH - 8 + bob);
    }
    ctx.restore();
  }

  // Pass 2: Draw all gutter-overlapping Mini-Inset Cut-ins ON TOP of main panels!!
  for (let i = 0; i <= cp.panelIndex; i++) {
    const pan = page.panels[i];
    if (!pan.insets || pan.insets.length === 0) continue;
    const isCurrent = i === cp.panelIndex;
    for (let j = 0; j < pan.insets.length; j++) {
      drawComicInset(ctx, pan.insets[j], isCurrent, cp.panelTimer, pal);
    }
  }
  ctx.restore();

  // Bottom-right Skip button (with hover highlight) & Bottom-left manual advance hint
  const skipBox = getComicSkipBox();
  const skipHov = isPointerInside(pointer, skipBox);
  ctx.fillStyle = skipHov ? pal.pop : '#090A0D';
  ctx.fillRect(skipBox.x, skipBox.y, skipBox.w, skipBox.h);
  ctx.strokeStyle = skipHov ? '#FAF8F2' : pal.pop;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(skipBox.x, skipBox.y, skipBox.w, skipBox.h);
  ctx.fillStyle = '#FAF8F2';
  ctx.font = '900 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('跳过漫画 [ESC] >>', skipBox.x + skipBox.w * 0.5, skipBox.y + 19);

  const isLastPanelOfPage = cp.panelIndex + 1 >= page.panels.length;
  const isLastPage = cp.pageIndex + 1 >= ep.pages.length;
  const nextVerb =
    cp.charsShown < page.panels[cp.panelIndex].text.length
      ? '显示整句'
      : isLastPanelOfPage && isLastPage
      ? '破框开打!!'
      : isLastPanelOfPage
      ? '翻至下一页'
      : '下一格';

  ctx.fillStyle = pal.accent;
  ctx.font = '800 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(
    `点击画面 / [Space / Enter] ${nextVerb}  ·  [ESC] 或右下角跳过`,
    28,
    T.WORLD_H - 18
  );
  ctx.restore();
}
