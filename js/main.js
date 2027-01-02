import { T } from './tuning.js';
import {
  BADGE_BY_ID,
  CROSS_SYNERGIES,
  DEFAULT_SETTINGS,
  HARD_PACTS,
  HARD_PACT_BY_ID,
  PERK_BY_ID,
  PLAYER_SKINS,
  getDifficultyMeta,
} from './defs.js';
import {
  applyPerkChoice,
  createInitialState,
  cycleSandboxAnomaly,
  loadStation,
  rerollDraft,
  resetState,
  setupDojoPreset,
  spawnCrate,
  spawnEnemy,
  spawnExtinguisher,
  spawnGlassGate,
  spawnVendingMachine,
  startRun,
  startTrainCarStage,
} from './state.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { stepSim } from './sim.js';
import { createVfx, resetVfx, consumeSimEvents, updateVfx, triggerStageTransition } from './vfx.js';
import { getUiHitboxes, renderFrame } from './render.js';
import { createMetaUi, evaluateBadgeUnlocks } from './meta_ui.js';
import {
  COMIC_SHELF_ORDER,
  advanceComic,
  createComicPlayer,
  getComicChapterBoxes,
  getComicSkipBox,
  renderComicOverlay,
  skipComic,
  startComicEpisode,
  updateComic,
} from './comic.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const stageShell = document.querySelector('.stage-shell');
const canvasFrame = document.querySelector('.canvas-frame');
const devlogToggle = document.getElementById('devlog-toggle');
const settingsToggle = document.getElementById('settings-toggle');
const devlogDrawer = document.getElementById('devlog-drawer');
const devlogClose = document.getElementById('devlog-close');
const pauseOverlay = document.getElementById('pause-overlay');
const pauseBuildBox = document.getElementById('pause-build-box');
const pauseBtnResume = document.getElementById('pause-btn-resume');
const pauseBtnRestart = document.getElementById('pause-btn-restart');
const pauseBtnTitle = document.getElementById('pause-btn-title');
const difficultyOverlay = document.getElementById('difficulty-overlay');
const pactCloseX = document.getElementById('pact-close-x');
const pactMasterBtn = document.getElementById('pact-master-btn');
const pactMasterState = document.getElementById('pact-master-state');
const pactGrid = document.getElementById('pact-grid');
const pactSummary = document.getElementById('pact-summary');
const pactBtnLaunch = document.getElementById('pact-btn-launch');
const pactBtnClose = document.getElementById('pact-btn-close');
const pactBtnReset = document.getElementById('pact-btn-reset');
const contrastToggle = document.getElementById('contrast-toggle');
const contrastLabel = document.getElementById('contrast-label');
const touchBtnUlt = document.getElementById('touch-btn-ult');
const touchBtnFs = document.getElementById('touch-btn-fs');
const touchBtnMute = document.getElementById('touch-btn-mute');
const touchBtnRestart = document.getElementById('touch-btn-restart');
const touchBtnTitle = document.getElementById('touch-btn-title');
const btnForceLandscape = document.getElementById('btn-force-landscape');
const btnAllowPortrait = document.getElementById('btn-allow-portrait');
const pngModal = document.getElementById('png-modal');
const pngModalImg = document.getElementById('png-modal-img');
const pngModalClose = document.getElementById('png-modal-close');

// Crisp 2x HiDPI retina backing store so enlarged PC monitors & phones look razor-sharp!
let canvasDpr = 1;
function syncCanvasDpr() {
  const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
  const targetW = Math.round(T.WORLD_W * nextDpr);
  const targetH = Math.round(T.WORLD_H * nextDpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  canvasDpr = nextDpr;
}
syncCanvasDpr();

const audio = createAudio();
const state = createInitialState();
const vfx = createVfx();
const comicPlayer = createComicPlayer();
const input = createInput(canvas, () => audio.unlock());

const META_STORAGE_KEY = 'teikoku_v14_meta_v1';
let uiInputLockTimer = 0;

function loadV14Meta() {
  try {
    const raw = localStorage.getItem(META_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.comicSeen)) {
        state.comicSeen = new Set(parsed.comicSeen);
      }
      if (Array.isArray(parsed.unlockedSkins)) {
        state.unlockedSkins = new Set(['default', ...parsed.unlockedSkins]);
      }
      if (typeof parsed.equippedSkin === 'string' && state.unlockedSkins.has(parsed.equippedSkin)) {
        state.equippedSkin = parsed.equippedSkin;
      }
      if (Array.isArray(parsed.unlockedBadges)) {
        state.unlockedBadges = new Set(['none', ...parsed.unlockedBadges]);
      }
      if (typeof parsed.equippedBadge === 'string' && state.unlockedBadges.has(parsed.equippedBadge)) {
        state.equippedBadge = parsed.equippedBadge;
      }
      if (parsed.settings && typeof parsed.settings === 'object') {
        state.settings = {
          shakeScale:
            typeof parsed.settings.shakeScale === 'number'
              ? parsed.settings.shakeScale
              : DEFAULT_SETTINGS.shakeScale,
          cleanVfx: Boolean(parsed.settings.cleanVfx),
          showTimingBar: Boolean(parsed.settings.showTimingBar),
          keybinds: {
            ...DEFAULT_SETTINGS.keybinds,
            ...(parsed.settings.keybinds || {}),
          },
        };
      }
      if (parsed.codex && typeof parsed.codex === 'object') {
        state.codex = {
          seen: parsed.codex.seen || {},
          ko: parsed.codex.ko || {},
          hurtBy: parsed.codex.hurtBy || {},
          synergies: Array.isArray(parsed.codex.synergies) ? parsed.codex.synergies : [],
          totalDoorKOs: Number(parsed.codex.totalDoorKOs) || 0,
          clearedRoutes: Array.isArray(parsed.codex.clearedRoutes) ? parsed.codex.clearedRoutes : [],
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  input.setKeybinds(state.settings.keybinds);
}

function saveV14Meta() {
  try {
    localStorage.setItem(
      META_STORAGE_KEY,
      JSON.stringify({
        comicSeen: Array.from(state.comicSeen || []),
        unlockedSkins: Array.from(state.unlockedSkins || ['default']),
        equippedSkin: state.equippedSkin || 'default',
        unlockedBadges: Array.from(state.unlockedBadges || ['none']),
        equippedBadge: state.equippedBadge || 'none',
        settings: state.settings || DEFAULT_SETTINGS,
        codex: state.codex || {},
      })
    );
  } catch {
    // ignore storage errors
  }
}

const metaUi = createMetaUi({
  state,
  input,
  audio,
  onSaveMeta: saveV14Meta,
  onSettingsChanged: () => {
    input.setKeybinds(state.settings.keybinds);
  },
});

if (settingsToggle) {
  settingsToggle.addEventListener('click', () => {
    audio.unlock();
    if (metaUi.isOpen()) metaUi.closeAll();
    else metaUi.openSettings();
  });
}

function unlockSkin(skinId) {
  if (!state.unlockedSkins) state.unlockedSkins = new Set(['default']);
  if (!state.unlockedSkins.has(skinId)) {
    state.unlockedSkins.add(skinId);
    saveV14Meta();
    return true;
  }
  return false;
}

function openComic(episodeId, onDone, options = {}) {
  input.resetBuffers();
  uiInputLockTimer = Math.max(uiInputLockTimer, 0.2);
  startComicEpisode(
    comicPlayer,
    episodeId,
    () => {
      input.resetBuffers();
      uiInputLockTimer = Math.max(uiInputLockTimer, 0.24);
      if (onDone) onDone();
    },
    options
  );
}

loadV14Meta();
// Startup 2-Page Motion Comic Prelude before Title Screen on very first visit!
if (!state.comicSeen.has('opening_prelude')) {
  openComic('opening_prelude', () => {
    state.comicSeen.add('opening_prelude');
    saveV14Meta();
  });
}
input.bindTouchDeck({
  stickZone: document.getElementById('touch-stick-zone'),
  stickBase: document.getElementById('touch-stick-base'),
  stickKnob: document.getElementById('touch-stick-knob'),
  btnAttack: document.getElementById('touch-btn-attack'),
  btnParry: document.getElementById('touch-btn-parry'),
  btnDash: document.getElementById('touch-btn-dash'),
  btnUlt: touchBtnUlt,
});

const VIDEO_FS_RISK_TOKENS = [
  'quark',
  'ucbrowser',
  'mqqbrowser',
  'qqbrowser',
  'miuibrowser',
  'heytapbrowser',
  'vivobrowser',
  'huaweibrowser',
  'baiduboxapp',
  'micromessenger',
  'qq/',
];

function isVideoFullscreenRiskBrowser() {
  const ua = (navigator.userAgent || '').toLowerCase();
  return VIDEO_FS_RISK_TOKENS.some((tok) => ua.includes(tok));
}

function getViewportSize() {
  const vv = window.visualViewport;
  const vw = Math.round((vv && vv.width > 0 ? vv.width : window.innerWidth) || document.documentElement.clientWidth || 960);
  const vh = Math.round((vv && vv.height > 0 ? vv.height : window.innerHeight) || document.documentElement.clientHeight || 640);
  return { vw, vh };
}

let viewportResyncFrames = 0;

function setSoftLandscapeMode(enabled) {
  const on = Boolean(enabled);
  document.body.classList.toggle('soft-landscape', on);
  if (on) {
    document.body.classList.add('portrait-allowed');
  }
  input.setSoftLandscape(on);
  scheduleViewportSync();
}

function syncViewportLayout() {
  const { vw, vh } = getViewportSize();
  document.documentElement.style.setProperty('--app-w', `${vw}px`);
  document.documentElement.style.setProperty('--app-h', `${vh}px`);

  // If the user physically rotated into real OS landscape, seamlessly exit soft 90-deg mode!
  if (document.body.classList.contains('soft-landscape') && vw > vh) {
    document.body.classList.remove('soft-landscape');
    input.setSoftLandscape(false);
  }

  const isSoftLandscape = document.body.classList.contains('soft-landscape');
  const isTouchMobile = Boolean(
    window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches
  );
  const isMobileLandscape = !isSoftLandscape && vw > vh && isTouchMobile;
  const isMobilePortrait = !isSoftLandscape && vw <= vh && isTouchMobile;

  let padL = 0;
  let padR = 0;
  let padT = 0;
  let padB = 0;
  if (stageShell) {
    const cs = window.getComputedStyle(stageShell);
    padL = parseFloat(cs.paddingLeft) || 0;
    padR = parseFloat(cs.paddingRight) || 0;
    padT = parseFloat(cs.paddingTop) || 0;
    padB = parseFloat(cs.paddingBottom) || 0;
  }

  if (canvasFrame) {
    let frameW;
    let frameH;
    if (isSoftLandscape) {
      const availW = Math.max(240, vh - padL - padR - 4);
      const availH = Math.max(160, vw - padT - padB - 4);
      frameW = Math.floor(Math.min(availW, availH * 1.5));
      frameH = Math.floor(frameW / 1.5);
    } else if (isMobileLandscape) {
      const availW = Math.max(240, vw - padL - padR - 4);
      const availH = Math.max(160, vh - padT - padB - 4);
      frameW = Math.floor(Math.min(availW, availH * 1.5));
      frameH = Math.floor(frameW / 1.5);
    } else if (isMobilePortrait) {
      const availW = Math.max(240, vw);
      const maxH = Math.max(160, Math.floor(vh * 0.56));
      frameW = Math.floor(Math.min(availW, maxH * 1.5));
      frameH = Math.floor(frameW / 1.5);
    } else {
      const availW = Math.max(320, vw - 24);
      const availH = Math.max(220, vh - 46);
      frameW = Math.floor(Math.min(1320, availW, availH * 1.5));
      frameH = Math.floor(frameW / 1.5);
    }
    canvasFrame.style.width = `${frameW}px`;
    canvasFrame.style.height = `${frameH}px`;
  }

  if (touchBtnFs) {
    if (isSoftLandscape) {
      touchBtnFs.style.display = '';
      touchBtnFs.textContent = '↺ 切回竖屏';
    } else if (isMobilePortrait) {
      touchBtnFs.style.display = '';
      touchBtnFs.textContent = '↻ 旋转横屏';
    } else {
      const canSafeFs =
        !isVideoFullscreenRiskBrowser() &&
        Boolean(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
      if (!canSafeFs) {
        touchBtnFs.style.display = 'none';
      } else {
        touchBtnFs.style.display = '';
        touchBtnFs.textContent = document.fullscreenElement || document.webkitFullscreenElement ? '⛶ 退出' : '⛶ 全屏';
      }
    }
  }

  syncCanvasDpr();
}

function scheduleViewportSync() {
  syncViewportLayout();
  viewportResyncFrames = 24;
}

syncViewportLayout();
window.addEventListener('resize', scheduleViewportSync);
window.addEventListener('orientationchange', scheduleViewportSync);
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', syncViewportLayout);
  window.visualViewport.addEventListener('scroll', syncViewportLayout);
}

let debugEnabled = false;
let devlogOpen = false;
let pauseOpen = false;
let difficultyOpen = false;
let accumulator = 0;

const HARD_CFG_STORAGE_KEY = 'teikoku_hard_cfg_v1';
function loadHardConfig() {
  try {
    const raw = localStorage.getItem(HARD_CFG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const hardMode = Boolean(parsed.hardMode);
      const validIds = Array.isArray(parsed.pacts)
        ? parsed.pacts.filter((id) => Boolean(HARD_PACT_BY_ID[id]))
        : [];
      return { hardMode, pacts: new Set(hardMode ? validIds : []) };
    }
  } catch {
    // Ignore storage errors
  }
  return { hardMode: false, pacts: new Set() };
}

function saveHardConfig() {
  try {
    localStorage.setItem(
      HARD_CFG_STORAGE_KEY,
      JSON.stringify({
        hardMode: Boolean(state.hardMode),
        pacts: Array.from(state.hardPacts || []),
      })
    );
  } catch {
    // Ignore storage errors
  }
}

const initHardCfg = loadHardConfig();
state.hardMode = initHardCfg.hardMode;
state.hardPacts = initHardCfg.pacts;

const RECORDS_STORAGE_KEY = 'teikoku_records_v1';
function loadArcadeRecords() {
  try {
    const raw = localStorage.getItem(RECORDS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        bestMainlineSec: typeof parsed.bestMainlineSec === 'number' ? parsed.bestMainlineSec : null,
        bestCombo: Number(parsed.bestCombo) || 0,
        bestBillYen: Number(parsed.bestBillYen) || 0,
        clears: Number(parsed.clears) || 0,
        bestHardLevel: Number(parsed.bestHardLevel) || 0,
      };
    }
  } catch {
    // Ignore restricted storage contexts
  }
  return { bestMainlineSec: null, bestCombo: 0, bestBillYen: 0, clears: 0, bestHardLevel: 0 };
}

let recordsCommittedForRun = false;

function commitArcadeRecords(st) {
  if (recordsCommittedForRun) return;
  recordsCommittedForRun = true;
  st.newRecords = [];
  if (st.mode === 'sandbox' || st.mode === 'tutorial' || st.mode === 'dojo') return;
  const rec = st.records || loadArcadeRecords();
  const broken = [];
  if (st.codex) {
    for (let i = 0; i < CROSS_SYNERGIES.length; i++) {
      const syn = CROSS_SYNERGIES[i];
      if (
        Array.isArray(syn.requires) &&
        syn.requires.every((pid) => st.perks && st.perks.has(pid)) &&
        !st.codex.synergies.includes(syn.id)
      ) {
        st.codex.synergies.push(syn.id);
      }
    }
  }
  if ((st.mode === 'mainline' || st.mode === 'boss_rush') && st.victory) {
    if (st.mode === 'mainline') {
      rec.clears = (rec.clears || 0) + 1;
      if (st.codex && !st.codex.clearedRoutes.includes(st.route)) {
        st.codex.clearedRoutes.push(st.route);
      }
      if (rec.bestMainlineSec === null || st.runTimeSec < rec.bestMainlineSec) {
        rec.bestMainlineSec = Number(st.runTimeSec.toFixed(1));
        broken.push('最速通关');
      }
    } else {
      rec.bossRushClears = (rec.bossRushClears || 0) + 1;
      if (st.codex && !st.codex.clearedRoutes.includes('boss_rush')) {
        st.codex.clearedRoutes.push('boss_rush');
      }
      broken.push('Boss Rush 制霸');
    }
    if (st.hardMode) {
      rec.hardClears = (rec.hardClears || 0) + 1;
      if (st.codex && !st.codex.clearedRoutes.includes('hard')) {
        st.codex.clearedRoutes.push('hard');
      }
      const dm = getDifficultyMeta(st.hardMode, st.hardPacts);
      if (dm.level > (rec.bestHardLevel || 0)) {
        rec.bestHardLevel = dm.level;
        broken.push(dm.shortBadge);
      }
      if (dm.pactCount >= HARD_PACTS.length && unlockSkin('god_ex_gloves')) {
        broken.push('解锁神罚EX皮肤');
      }
    }
  }
  if (st.maxCombo > rec.bestCombo && st.maxCombo >= 5) {
    rec.bestCombo = st.maxCombo;
    broken.push('最高连击');
  }
  if (st.repairBillYen > rec.bestBillYen && st.repairBillYen >= 100000) {
    rec.bestBillYen = st.repairBillYen;
    broken.push('最高账单');
  }
  st.records = rec;
  const newBadges = evaluateBadgeUnlocks(st);
  for (let i = 0; i < newBadges.length; i++) {
    const b = BADGE_BY_ID[newBadges[i]];
    if (b) broken.push(`解锁工牌:${b.name}`);
  }
  st.newRecords = broken;
  try {
    localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(rec));
  } catch {
    // Ignore storage write failure
  }
  saveV14Meta();
}

state.records = loadArcadeRecords();
evaluateBadgeUnlocks(state);
state.newRecords = [];
let lastTimeMs = performance.now();
let fpsSmooth = 60;
let lastRenderedStation = 0;
let prevScreen = state.screen;

const CONTRAST_MODES = [
  { id: 'standard', label: '标准', cls: '' },
  { id: 'soft', label: '柔纸', cls: 'contrast-soft' },
  { id: 'night', label: '暗夜', cls: 'contrast-night' },
];
let contrastIdx = 0;
try {
  const saved = localStorage.getItem('teikoku_contrast_mode');
  const found = CONTRAST_MODES.findIndex((m) => m.id === saved);
  if (found >= 0) contrastIdx = found;
} catch {
  // ignore storage errors
}

function applyContrastMode() {
  const cur = CONTRAST_MODES[contrastIdx] || CONTRAST_MODES[0];
  canvas.classList.remove('contrast-soft', 'contrast-night');
  if (cur.cls) canvas.classList.add(cur.cls);
  if (contrastLabel) contrastLabel.textContent = cur.label;
  if (contrastToggle) contrastToggle.classList.toggle('active-comfort', cur.id !== 'standard');
  try {
    localStorage.setItem('teikoku_contrast_mode', cur.id);
  } catch {
    // ignore storage errors
  }
}
applyContrastMode();

function cycleContrastMode() {
  contrastIdx = (contrastIdx + 1) % CONTRAST_MODES.length;
  applyContrastMode();
}

if (contrastToggle) {
  contrastToggle.addEventListener('click', () => {
    audio.unlock();
    cycleContrastMode();
  });
}

async function enterSafeNativeFullscreen() {
  if (isVideoFullscreenRiskBrowser()) return false;
  try {
    const el = document.documentElement;
    if (!document.fullscreenElement && el.requestFullscreen) {
      await el.requestFullscreen();
      return true;
    } else if (!document.webkitFullscreenElement && el.webkitRequestFullscreen) {
      el.webkitRequestFullscreen();
      return true;
    }
  } catch {
    // ignore fullscreen denial in restricted webviews
  }
  return false;
}

if (btnForceLandscape) {
  btnForceLandscape.addEventListener('click', () => {
    audio.unlock();
    // Always use safe in-page 90-degree landscape rotation so WeChat / iOS / portrait-locked phones
    // instantly turn landscape WITHOUT triggering Chinese browsers' video-fullscreen brightness/volume hijack!
    setSoftLandscapeMode(true);
  });
}
if (btnAllowPortrait) {
  btnAllowPortrait.addEventListener('click', () => {
    audio.unlock();
    document.body.classList.add('portrait-allowed');
    syncViewportLayout();
  });
}
if (touchBtnFs) {
  touchBtnFs.addEventListener('click', async () => {
    audio.unlock();
    if (document.body.classList.contains('soft-landscape')) {
      setSoftLandscapeMode(false);
      return;
    }
    const { vw, vh } = getViewportSize();
    if (vw <= vh) {
      setSoftLandscapeMode(true);
      return;
    }
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        // ignore
      }
    } else {
      await enterSafeNativeFullscreen();
    }
    scheduleViewportSync();
  });
  document.addEventListener('fullscreenchange', scheduleViewportSync);
  document.addEventListener('webkitfullscreenchange', scheduleViewportSync);
}

if (touchBtnMute) {
  touchBtnMute.addEventListener('click', () => {
    audio.unlock();
    audio.toggleMute();
    touchBtnMute.textContent = audio.isMuted() ? '🔇 静音' : '🔊 声音';
  });
}
if (touchBtnRestart) {
  touchBtnRestart.addEventListener('click', () => {
    audio.unlock();
    if (state.screen !== 'title') restartGame();
  });
}
if (touchBtnTitle) {
  touchBtnTitle.addEventListener('click', () => {
    audio.unlock();
    if (state.screen !== 'title') goToTitle();
  });
}
if (pngModalClose && pngModal) {
  pngModalClose.addEventListener('click', () => {
    pngModal.classList.remove('open');
    pngModal.setAttribute('aria-hidden', 'true');
  });
  pngModal.addEventListener('click', (e) => {
    if (e.target === pngModal) {
      pngModal.classList.remove('open');
      pngModal.setAttribute('aria-hidden', 'true');
    }
  });
}

function setDevlogOpen(open) {
  devlogOpen = Boolean(open);
  if (devlogDrawer) {
    devlogDrawer.classList.toggle('open', devlogOpen);
    devlogDrawer.setAttribute('aria-hidden', devlogOpen ? 'false' : 'true');
  }
  if (devlogToggle) {
    devlogToggle.setAttribute('aria-expanded', devlogOpen ? 'true' : 'false');
  }
  if (devlogOpen) {
    input.resetBuffers();
  }
}

function renderPauseBuildBox() {
  if (!pauseBuildBox) return;
  const dm =
    state.mode !== 'sandbox' && state.mode !== 'tutorial'
      ? getDifficultyMeta(state.hardMode, state.hardPacts)
      : getDifficultyMeta(false, null);
  const diffHtml = dm.enabled
    ? `<div class="pause-diff-strip">🔥 ${dm.badge} · 账单 ×${dm.billMult.toFixed(2)}${
        dm.activeIds.length > 0
          ? ' · ' + dm.activeIds.map((id) => HARD_PACT_BY_ID[id]?.name.split(' · ')[0] || id).join(' + ')
          : ''
      }</div>`
    : '';
  const owned = state.perkOrder || [];
  if (owned.length === 0) {
    pauseBuildBox.innerHTML =
      diffHtml +
      '<div class="pause-build-title">【本局已签署批条与跨流派联动】</div>' +
      '<div class="pause-syn-empty">尚未签署词条——通关本站后可在「站长临时通告」3 选 1 构筑！</div>';
    return;
  }
  const pillsHtml = owned
    .map((id) => {
      const pk = PERK_BY_ID[id];
      if (!pk) return '';
      return `<span class="pause-perk-pill arch-${pk.archetype}">${pk.name}</span>`;
    })
    .join('');
  const activeSyns = CROSS_SYNERGIES.filter((syn) => syn.req.every((id) => state.perks.has(id)));
  const synHtml =
    activeSyns.length > 0
      ? activeSyns
          .map((s) => `<div class="pause-syn-item">⚡ 联动激活 · ${s.name}：${s.desc}</div>`)
          .join('')
      : '<div class="pause-syn-empty">提示：混搭不同流派可解锁【紫金跨系融合特批】，搭配多词条激活强力联动！</div>';
  pauseBuildBox.innerHTML =
    diffHtml +
    `<div class="pause-build-title">【本局已签署批条（${owned.length}）与跨流派联动】</div>` +
    `<div class="pause-perk-pills">${pillsHtml}</div>` +
    synHtml;
}

function renderDifficultyPanel() {
  const dm = getDifficultyMeta(state.hardMode, state.hardPacts);
  if (pactMasterBtn) {
    pactMasterBtn.classList.toggle('active', dm.enabled);
  }
  if (pactMasterState) {
    pactMasterState.textContent = dm.enabled ? '已押印 · A' : '未押印';
  }
  if (pactGrid) {
    pactGrid.innerHTML = HARD_PACTS.map((p) => {
      const on = state.hardMode && state.hardPacts.has(p.id);
      const isEx = p.tier === 'ex';
      return (
        `<button class="pact-item${isEx ? ' pact-ex' : ''}${on ? ' active' : ''}" type="button" data-pact-id="${p.id}">` +
        `<div class="pact-item-head">` +
        `<span class="pact-item-name">${on ? '☑ ' : '☐ '}${isEx ? '☠ ' : ''}${p.name}</span>` +
        `<span class="pact-item-bonus">+${p.billBonus.toFixed(2)}×</span>` +
        `</div>` +
        `<div class="pact-item-desc">${p.desc}</div>` +
        `</button>`
      );
    }).join('');
  }
  if (pactSummary) {
    const rec = state.records || loadArcadeRecords();
    const bestTxt =
      rec.bestHardLevel > 0
        ? `历史最高制霸：${
            rec.bestHardLevel >= 9
              ? '终电神罚 EX'
              : rec.bestHardLevel >= 5
              ? `终电炼狱 ★${rec.bestHardLevel - 1}`
              : `噩梦 Lv.${rec.bestHardLevel}`
          }`
        : '历史最高制霸：尚未通关噩梦';
    pactSummary.innerHTML =
      `<span class="sum-rank">当前等级：${dm.badge}（${dm.pactCount}/${dm.totalPacts}条约）</span>` +
      `<span class="sum-mult">结账账单 ×${dm.billMult.toFixed(2)}</span>` +
      `<span class="sum-best">${bestTxt}</span>`;
  }
}

function setDifficultyOpen(open) {
  difficultyOpen = Boolean(open);
  if (difficultyOpen) {
    renderDifficultyPanel();
  }
  if (difficultyOverlay) {
    difficultyOverlay.classList.toggle('open', difficultyOpen);
    difficultyOverlay.setAttribute('aria-hidden', difficultyOpen ? 'false' : 'true');
  }
  if (difficultyOpen) {
    input.resetBuffers();
  }
}

if (pactMasterBtn) {
  pactMasterBtn.addEventListener('click', () => {
    audio.unlock();
    audio.playDraftPick();
    state.hardMode = !state.hardMode;
    if (!state.hardMode) {
      state.hardPacts.clear();
    }
    saveHardConfig();
    renderDifficultyPanel();
  });
}
if (pactGrid) {
  pactGrid.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-pact-id]');
    if (!btn) return;
    const id = btn.getAttribute('data-pact-id');
    if (!HARD_PACT_BY_ID[id]) return;
    audio.unlock();
    audio.playDraftPick();
    if (!state.hardMode) {
      state.hardMode = true;
      state.hardPacts.add(id);
    } else if (state.hardPacts.has(id)) {
      state.hardPacts.delete(id);
    } else {
      state.hardPacts.add(id);
    }
    saveHardConfig();
    renderDifficultyPanel();
  });
}
if (pactBtnLaunch) {
  pactBtnLaunch.addEventListener('click', () => {
    audio.unlock();
    setDifficultyOpen(false);
    const boxes = getUiHitboxes(state);
    if (state.screen === 'title' && boxes[0]) {
      triggerTitlePortalSmash('mainline', boxes[0]);
    } else {
      beginMode('mainline');
    }
  });
}
if (pactBtnClose) {
  pactBtnClose.addEventListener('click', () => {
    audio.unlock();
    setDifficultyOpen(false);
  });
}
if (pactCloseX) {
  pactCloseX.addEventListener('click', () => {
    audio.unlock();
    setDifficultyOpen(false);
  });
}
if (pactBtnReset) {
  pactBtnReset.addEventListener('click', () => {
    audio.unlock();
    audio.playDraftPick();
    state.hardMode = false;
    state.hardPacts.clear();
    saveHardConfig();
    renderDifficultyPanel();
  });
}

function setPauseOpen(open) {
  pauseOpen = Boolean(open);
  if (pauseOpen) {
    renderPauseBuildBox();
  }
  if (pauseOverlay) {
    pauseOverlay.classList.toggle('open', pauseOpen);
    pauseOverlay.setAttribute('aria-hidden', pauseOpen ? 'false' : 'true');
  }
  if (pauseOpen) {
    input.resetBuffers();
  }
}

if (pauseBtnResume) {
  pauseBtnResume.addEventListener('click', () => {
    audio.unlock();
    setPauseOpen(false);
  });
}
if (pauseBtnRestart) {
  pauseBtnRestart.addEventListener('click', () => {
    audio.unlock();
    setPauseOpen(false);
    restartGame();
  });
}
if (pauseBtnTitle) {
  pauseBtnTitle.addEventListener('click', () => {
    audio.unlock();
    setPauseOpen(false);
    goToTitle();
  });
}

if (devlogToggle) {
  devlogToggle.addEventListener('click', () => {
    audio.unlock();
    setDevlogOpen(!devlogOpen);
  });
}
if (devlogClose) {
  devlogClose.addEventListener('click', () => {
    setDevlogOpen(false);
  });
}
window.addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  if (metaUi.isOpen()) return;
  if (e.code === 'KeyO' && !e.repeat) {
    e.preventDefault();
    audio.unlock();
    metaUi.openSettings();
  } else if (e.code === 'KeyN' && !e.repeat) {
    e.preventDefault();
    audio.unlock();
    setDevlogOpen(!devlogOpen);
  } else if (e.code === 'KeyB' && !e.repeat) {
    e.preventDefault();
    audio.unlock();
    audio.toggleBgm();
  } else if (e.code === 'KeyV' && !e.repeat) {
    e.preventDefault();
    audio.unlock();
    cycleContrastMode();
  } else if (e.code === 'KeyH' && !e.repeat && state.screen === 'title' && !devlogOpen && !comicPlayer.active) {
    e.preventDefault();
    audio.unlock();
    setDifficultyOpen(!difficultyOpen);
  } else if (e.code === 'Escape' && !e.repeat) {
    if (difficultyOpen) {
      e.preventDefault();
      setDifficultyOpen(false);
    } else if (devlogOpen) {
      e.preventDefault();
      setDevlogOpen(false);
    } else if (pauseOpen) {
      e.preventDefault();
      setPauseOpen(false);
    } else if (state.screen === 'playing' && !comicPlayer.active) {
      e.preventDefault();
      setPauseOpen(true);
    }
  } else if (pauseOpen && !e.repeat) {
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      setPauseOpen(false);
    } else if (e.code === 'KeyR') {
      e.preventDefault();
      setPauseOpen(false);
      restartGame();
    } else if (e.code === 'KeyQ') {
      e.preventDefault();
      setPauseOpen(false);
      goToTitle();
    }
  }
});

function restartGame() {
  setPauseOpen(false);
  recordsCommittedForRun = false;
  state.records = loadArcadeRecords();
  state.newRecords = [];
  resetState(state);
  resetVfx(vfx);
  input.resetBuffers();
  accumulator = 0;
  lastRenderedStation = state.stationIndex;
  prevScreen = state.screen;
  uiInputLockTimer = state.screen === 'draft' ? 0.35 : 0;
}

function goToTitle() {
  setPauseOpen(false);
  debugEnabled = false;
  state.godMode = false;
  state.screen = 'title';
  state.records = loadArcadeRecords();
  state.titleDash = null;
  state.titleShatter = null;
  resetVfx(vfx);
  input.resetBuffers();
  accumulator = 0;
  prevScreen = 'title';
  uiInputLockTimer = 0;
}

function launchModeNow(mode) {
  setPauseOpen(false);
  recordsCommittedForRun = false;
  if (mode !== 'sandbox') {
    debugEnabled = false;
    state.godMode = false;
  }
  state.titleDash = null;
  state.titleShatter = null;
  state.records = loadArcadeRecords();
  state.newRecords = [];
  startRun(state, mode);
  resetVfx(vfx);
  input.resetBuffers();
  accumulator = 0;
  lastRenderedStation = state.stationIndex;
  prevScreen = state.screen;
  uiInputLockTimer = state.screen === 'draft' ? 0.35 : 0;
  audio.playDraftPick();
}

function beginMode(mode) {
  if (mode === 'mainline' && !state.comicSeen.has('mainline_launch')) {
    setPauseOpen(false);
    state.titleDash = null;
    state.titleShatter = null;
    openComic('mainline_launch', () => {
      state.comicSeen.add('mainline_launch');
      saveV14Meta();
      launchModeNow('mainline');
    });
    return;
  }
  launchModeNow(mode);
}

function getSpawnPoint() {
  const ptr = input.getPointer();
  if (ptr.moved) {
    return { x: ptr.x, y: ptr.y };
  }
  const offsetX = ((state.nextId * 73) % 420) - 210;
  const offsetY = ((state.nextId * 41) % 240) - 120;
  return {
    x: 480 + offsetX,
    y: 340 + offsetY,
  };
}

function downloadNewspaperPng() {
  try {
    const dataUrl = canvas.toDataURL('image/png');
    const isMobileOrWeChat =
      /MicroMessenger|Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') ||
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

    if (isMobileOrWeChat && pngModal && pngModalImg) {
      // WeChat / mobile webviews ignore <a download>; show long-press saveable <img> modal!
      pngModalImg.src = dataUrl;
      pngModal.classList.add('open');
      pngModal.setAttribute('aria-hidden', 'false');
      return;
    }

    const link = document.createElement('a');
    link.download = `teikoku-hassha-scoop-${Date.now()}.png`;
    link.href = dataUrl;
    link.click();
  } catch {
    // ignore if browser blocks programmatic download
  }
}

function hitTestBox(click, box, pad = 0) {
  return (
    click.x >= box.x - pad &&
    click.x <= box.x + box.w + pad &&
    click.y >= box.y - pad &&
    click.y <= box.y + box.h + pad
  );
}

function executeTitlePortalSmash(mode, box) {
  if (state.titleShatter) return;
  const cx = box.x + box.w * 0.5;
  const cy = box.y + box.h * 0.5;
  const accent =
    mode === 'mainline'
      ? '#FFD21E'
      : mode === 'blitz'
      ? '#FF2E63'
      : mode === 'tutorial'
      ? '#1EA866'
      : '#00D1FF';

  // Lunge title hero through the smashed portal in dramatic follow-through punch pose!
  const th = state.titleHero;
  if (th) {
    const dx = cx - th.x;
    const dy = cy - th.y;
    const len = Math.hypot(dx, dy) || 1;
    th.aimX = dx / len;
    th.aimY = dy / len;
    th.punchTimer = 0.48;
    th.vx = th.aimX * 320;
    th.vy = th.aimY * 320;
  }

  // Spawn 18 flying jagged manga comic-panel shards!
  const shards = [];
  const palette = ['#FAF8F2', '#090A0D', accent, '#FFFFFF'];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
    const spd = 280 + Math.random() * 520;
    shards.push({
      x: cx + (Math.random() - 0.5) * box.w * 0.72,
      y: cy + (Math.random() - 0.5) * box.h * 0.72,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 90,
      w: 18 + Math.random() * 34,
      h: 12 + Math.random() * 24,
      rot: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 16,
      color: palette[i % palette.length],
    });
  }

  // Spawn 6 Black Flash spatial lightning bolts across the shattered panel!
  const bolts = [];
  for (let i = 0; i < 6; i++) {
    const baseA = (i / 6) * Math.PI * 2 + Math.random() * 0.4;
    const pts = [{ x: cx, y: cy }];
    let px = cx;
    let py = cy;
    for (let s = 0; s < 4; s++) {
      const a = baseA + (Math.random() - 0.5) * 0.85;
      px += Math.cos(a) * (32 + Math.random() * 26);
      py += Math.sin(a) * (32 + Math.random() * 26);
      pts.push({ x: px, y: py });
    }
    bolts.push({ pts, color: i % 2 === 0 ? accent : '#FF2E63' });
  }

  state.titleShatter = {
    mode,
    boxId: box.id,
    cx,
    cy,
    accent,
    timer: 0.46,
    duration: 0.46,
    shards,
    bolts,
  };

  audio.playHeavyHit();
  audio.playGlassShatter();
}

function triggerTitlePortalSmash(mode, box) {
  if (state.titleShatter || state.titleDash) return;
  const th = state.titleHero;

  // If hero is already at/inside the portal, smash it immediately; otherwise dash-punch straight into it!
  if (!th || hitTestBox({ x: th.x, y: th.y }, box, 28)) {
    executeTitlePortalSmash(mode, box);
    return;
  }

  const cx = box.x + box.w * 0.5;
  const cy = box.y + box.h * 0.5;
  const dx = cx - th.x;
  const dy = cy - th.y;
  const dist = Math.hypot(dx, dy) || 1;
  const dirX = dx / dist;
  const dirY = dy / dist;

  // Aim landing point right inside the near edge of the portal so the fist physically slams into it!
  const stopDist = Math.max(0, dist - Math.min(box.w, box.h) * 0.34);
  const toX = th.x + dirX * stopDist;
  const toY = th.y + dirY * stopDist;
  const duration = Math.max(0.14, Math.min(0.24, stopDist / 1450));

  th.aimX = dirX;
  th.aimY = dirY;
  th.vx = dirX * 780;
  th.vy = dirY * 780;
  th.punchTimer = 0;

  state.titleDash = {
    mode,
    box,
    fromX: th.x,
    fromY: th.y,
    toX,
    toY,
    timer: duration,
    duration,
    ghostAcc: 0,
    ghosts: [],
  };

  audio.playDash();
}

function updateTitlePlayableHero(rawDt) {
  const th = state.titleHero;
  if (state.titleDash) {
    const d = state.titleDash;
    d.timer = Math.max(0, d.timer - rawDt);
    d.ghostAcc += rawDt;
    const p = 1 - d.timer / d.duration;
    // Accelerating anime Shunpo lunge into the portal!
    const ease = p * p * (2 - p);
    if (th) {
      th.x = d.fromX + (d.toX - d.fromX) * ease;
      th.y = d.fromY + (d.toY - d.fromY) * ease;
      th.stride += rawDt * 26;
      if (d.ghostAcc >= 0.028) {
        d.ghostAcc = 0;
        d.ghosts.push({
          x: th.x,
          y: th.y,
          faceX: th.aimX < 0 ? -1 : 1,
          life: 0.18,
          maxLife: 0.18,
        });
      }
    }
    for (let i = d.ghosts.length - 1; i >= 0; i--) {
      d.ghosts[i].life -= rawDt;
      if (d.ghosts[i].life <= 0) d.ghosts.splice(i, 1);
    }
    if (d.timer <= 0) {
      const targetMode = d.mode;
      const targetBox = d.box;
      if (th) {
        th.x = d.toX;
        th.y = d.toY;
      }
      state.titleDash = null;
      executeTitlePortalSmash(targetMode, targetBox);
    }
    return;
  }

  if (state.titleShatter) {
    const sh = state.titleShatter;
    sh.timer -= rawDt;
    for (let i = 0; i < sh.shards.length; i++) {
      const s = sh.shards[i];
      s.x += s.vx * rawDt;
      s.y += s.vy * rawDt;
      s.vy += 620 * rawDt;
      s.rot += s.spin * rawDt;
    }
    if (th) {
      th.x = Math.max(66, Math.min(840, th.x + th.vx * rawDt));
      th.y = Math.max(125, Math.min(586, th.y + th.vy * rawDt));
      th.vx *= Math.max(0, 1 - 9 * rawDt);
      th.vy *= Math.max(0, 1 - 9 * rawDt);
    }
    if (sh.timer <= 0) {
      const chosenMode = sh.mode;
      state.titleShatter = null;
      beginMode(chosenMode);
    }
    return;
  }

  if (!th) return;
  const snap = input.consumeSimSnapshot();
  const tAim = input.getTouchAim();
  if (tAim.active) {
    th.aimX = tAim.x;
    th.aimY = tAim.y;
  } else {
    const ptr = input.getPointer();
    const dx = ptr.x - th.x;
    const dy = ptr.y - th.y;
    const dLen = Math.hypot(dx, dy);
    if (dLen > 6) {
      th.aimX = dx / dLen;
      th.aimY = dy / dLen;
    }
  }

  const mLen = Math.hypot(snap.moveX, snap.moveY);
  const spd = 285;
  if (mLen > 0.01) {
    th.vx = (snap.moveX / mLen) * spd;
    th.vy = (snap.moveY / mLen) * spd;
    th.stride += rawDt * 14;
  } else {
    th.vx *= Math.max(0, 1 - 12 * rawDt);
    th.vy *= Math.max(0, 1 - 12 * rawDt);
  }
  th.x = Math.max(66, Math.min(840, th.x + th.vx * rawDt));
  th.y = Math.max(125, Math.min(586, th.y + th.vy * rawDt));

  if (th.punchTimer > 0) {
    th.punchTimer = Math.max(0, th.punchTimer - rawDt);
  }

  // Punch or Dash on title cover -> if near any of the 3 wild comic portals, SHATTER straight into that mode!
  if (snap.attackPressedCount > 0 || snap.dashPressed) {
    th.punchTimer = 0.22;
    th.vx += th.aimX * 260;
    th.vy += th.aimY * 260;
    audio.playLightSwing(2);

    const punchPt = { x: th.x + th.aimX * 44, y: th.y + th.aimY * 44 };
    const boxes = getUiHitboxes(state);
    for (let i = 0; i < boxes.length; i++) {
      if (hitTestBox(punchPt, boxes[i], 20) || hitTestBox({ x: th.x, y: th.y }, boxes[i], 12)) {
        if (boxes[i].id === 'open_difficulty') {
          setDifficultyOpen(true);
          return;
        }
        if (boxes[i].id === 'open_wardrobe') {
          audio.playDraftPick();
          metaUi.openWardrobe();
          return;
        }
        if (boxes[i].id === 'open_codex') {
          audio.playDraftPick();
          metaUi.openCodex();
          return;
        }
        if (boxes[i].id === 'open_comic_replay') {
          const epId = COMIC_SHELF_ORDER[0];
          openComic(epId, null, { fromShelf: true });
          return;
        }
        if (boxes[i].id === 'open_settings') {
          audio.playDraftPick();
          metaUi.openSettings();
          return;
        }
        const mode =
          boxes[i].id === 'start_mainline'
            ? 'mainline'
            : boxes[i].id === 'start_blitz'
            ? 'blitz'
            : boxes[i].id === 'start_boss_rush'
            ? 'boss_rush'
            : boxes[i].id === 'start_tutorial'
            ? 'tutorial'
            : boxes[i].id === 'start_dojo'
            ? 'dojo'
            : 'sandbox';
        triggerTitlePortalSmash(mode, boxes[i]);
        return;
      }
    }
  }
}

function handleMenuAndDraftInput() {
  const { clicks, keyCodes } = input.consumeUiEvents();

  // Escape returns to title from Draft/Result/Tutorial-Done screens (playing uses Pause Overlay!)
  if (keyCodes.includes('Escape') && state.screen !== 'title' && state.screen !== 'playing') {
    setPauseOpen(false);
    goToTitle();
    return true;
  }

  if (state.screen === 'title') {
    if (state.titleShatter || state.titleDash) {
      input.consumeDebugActions();
      return true;
    }
    const boxes = getUiHitboxes(state);
    for (let i = 0; i < clicks.length; i++) {
      for (let j = 0; j < boxes.length; j++) {
        if (hitTestBox(clicks[i], boxes[j])) {
          if (boxes[j].id === 'open_difficulty') {
            audio.playDraftPick();
            setDifficultyOpen(true);
            return true;
          }
          if (boxes[j].id === 'open_wardrobe') {
            audio.playDraftPick();
            metaUi.openWardrobe();
            return true;
          }
          if (boxes[j].id === 'open_codex') {
            audio.playDraftPick();
            metaUi.openCodex();
            return true;
          }
          if (boxes[j].id === 'open_comic_replay') {
            audio.playDraftPick();
            const epId = COMIC_SHELF_ORDER[0];
            openComic(epId, null, { fromShelf: true });
            return true;
          }
          if (boxes[j].id === 'open_settings') {
            audio.playDraftPick();
            metaUi.openSettings();
            return true;
          }
          const mode =
            boxes[j].id === 'start_mainline'
              ? 'mainline'
              : boxes[j].id === 'start_blitz'
              ? 'blitz'
              : boxes[j].id === 'start_boss_rush'
              ? 'boss_rush'
              : boxes[j].id === 'start_tutorial'
              ? 'tutorial'
              : boxes[j].id === 'start_dojo'
              ? 'dojo'
              : 'sandbox';
          triggerTitlePortalSmash(mode, boxes[j]);
          return true;
        }
      }
    }
    for (let i = 0; i < keyCodes.length; i++) {
      const code = keyCodes[i];
      if (code === 'Digit1' || code === 'Enter') {
        triggerTitlePortalSmash('mainline', boxes[0]);
        return true;
      }
      if (code === 'Digit2') {
        triggerTitlePortalSmash('blitz', boxes[1]);
        return true;
      }
      if (code === 'Digit3') {
        triggerTitlePortalSmash('sandbox', boxes[2]);
        return true;
      }
      if (code === 'Digit4' && boxes[3]) {
        triggerTitlePortalSmash('tutorial', boxes[3]);
        return true;
      }
      if (code === 'Digit5' && boxes[5]) {
        triggerTitlePortalSmash('boss_rush', boxes[5]);
        return true;
      }
      if (code === 'Digit6' && boxes[9]) {
        triggerTitlePortalSmash('dojo', boxes[9]);
        return true;
      }
    }
    // Discard queued debug actions while on title
    input.consumeDebugActions();
    return true;
  }

  const transitionCovering = Boolean(vfx.stageTransition && vfx.stageTransition.timer > 0.08);
  const uiLocked = transitionCovering || uiInputLockTimer > 0;

  if (state.screen === 'draft') {
    if (uiLocked) {
      input.consumeDebugActions();
      return true;
    }
    const boxes = getUiHitboxes(state);
    for (let i = 0; i < clicks.length; i++) {
      for (let j = 0; j < boxes.length; j++) {
        if (hitTestBox(clicks[i], boxes[j])) {
          if (boxes[j].id === 'draft_reroll') {
            if (rerollDraft(state)) {
              audio.playDraftPick();
              input.resetBuffers();
            }
            return true;
          }
          if (applyPerkChoice(state, boxes[j].index)) {
            audio.playDraftPick();
            input.resetBuffers();
            prevScreen = state.screen;
            if (state.stationIndex !== lastRenderedStation) {
              resetVfx(vfx);
              lastRenderedStation = state.stationIndex;
            }
            return true;
          }
        }
      }
    }
    for (let i = 0; i < keyCodes.length; i++) {
      const code = keyCodes[i];
      if (code === 'KeyR') {
        if (rerollDraft(state)) {
          audio.playDraftPick();
          input.resetBuffers();
        }
        return true;
      }
      const idx = code === 'Digit1' ? 0 : code === 'Digit2' ? 1 : code === 'Digit3' ? 2 : -1;
      if (idx >= 0 && applyPerkChoice(state, idx)) {
        audio.playDraftPick();
        input.resetBuffers();
        prevScreen = state.screen;
        if (state.stationIndex !== lastRenderedStation) {
          resetVfx(vfx);
          lastRenderedStation = state.stationIndex;
        }
        return true;
      }
    }
    input.consumeDebugActions();
    return true;
  }

  if (state.screen === 'tutorial_done') {
    if (uiLocked) {
      input.consumeDebugActions();
      return true;
    }
    const boxes = getUiHitboxes(state);
    for (let i = 0; i < clicks.length; i++) {
      for (let j = 0; j < boxes.length; j++) {
        if (hitTestBox(clicks[i], boxes[j])) {
          if (boxes[j].id === 'tut_go_mainline') {
            beginMode('mainline');
          } else if (boxes[j].id === 'tut_go_blitz') {
            beginMode('blitz');
          } else {
            goToTitle();
          }
          return true;
        }
      }
    }
    for (let i = 0; i < keyCodes.length; i++) {
      if (keyCodes[i] === 'Digit1' || keyCodes[i] === 'Enter') {
        beginMode('mainline');
        return true;
      }
      if (keyCodes[i] === 'Digit2') {
        beginMode('blitz');
        return true;
      }
    }
    input.consumeDebugActions();
    return true;
  }

  if (state.screen === 'result') {
    if (uiLocked) {
      input.consumeDebugActions();
      return true;
    }
    const boxes = getUiHitboxes(state);
    for (let i = 0; i < clicks.length; i++) {
      for (let j = 0; j < boxes.length; j++) {
        if (hitTestBox(clicks[i], boxes[j])) {
          if (boxes[j].id === 'save_png') {
            audio.playDraftPick();
            downloadNewspaperPng();
          } else if (boxes[j].id === 'open_breakdown') {
            audio.playDraftPick();
            metaUi.openBreakdown();
          } else if (boxes[j].id === 'retry_run') {
            restartGame();
          } else if (boxes[j].id === 'back_title') {
            goToTitle();
          }
          return true;
        }
      }
    }
    for (let i = 0; i < keyCodes.length; i++) {
      if (keyCodes[i] === 'KeyR' || keyCodes[i] === 'Enter') {
        restartGame();
        return true;
      }
    }
    input.consumeDebugActions();
    return true;
  }

  if (state.screen === 'playing' && state.mode === 'dojo' && clicks.length > 0) {
    const hasBossInDojo = state.enemies.some((e) => e.alive && e.isBoss);
    const barTop = hasBossInDojo ? T.WORLD_H - 122 : T.WORLD_H - 64;
    for (let i = 0; i < clicks.length; i++) {
      const c = clicks[i];
      if (c.y >= barTop + 20 && c.y <= barTop + 48) {
        for (let idx = 0; idx < 5; idx++) {
          const px = 26 + idx * 109;
          if (c.x >= px && c.x <= px + 104) {
            audio.playDraftPick();
            setupDojoPreset(state, idx);
            resetVfx(vfx);
            input.resetBuffers();
            return true;
          }
        }
      }
    }
  }

  return false;
}

function handleDebugActions() {
  const actions = input.consumeDebugActions();
  for (let i = 0; i < actions.length; i++) {
    const act = actions[i];
    if (act === 'restart') {
      restartGame();
      return;
    } else if (act === 'toggle_mute') {
      audio.toggleMute();
    } else if (state.mode === 'dojo') {
      const dojoMap = {
        spawn_phone: 0,
        spawn_rusher: 1,
        spawn_crate: 2,
        spawn_spinner: 3,
        spawn_blocker: 4,
      };
      if (Object.prototype.hasOwnProperty.call(dojoMap, act)) {
        audio.playDraftPick();
        setupDojoPreset(state, dojoMap[act]);
        resetVfx(vfx);
        return;
      }
    } else if (state.mode === 'sandbox') {
      if (act === 'toggle_debug') {
        debugEnabled = !debugEnabled;
      } else if (act === 'toggle_god') {
        state.godMode = !state.godMode;
      } else if (act === 'fill_ult') {
        state.player.ultCharge = T.ULT_MAX_CHARGE;
      } else if (act === 'spawn_phone') {
        const pt = getSpawnPoint();
        spawnEnemy(state, 'phone_walker', pt.x, pt.y);
      } else if (act === 'spawn_rusher') {
        const pt = getSpawnPoint();
        spawnEnemy(state, 'door_rusher', pt.x, pt.y);
      } else if (act === 'spawn_crate') {
        const pt = getSpawnPoint();
        spawnCrate(state, pt.x, pt.y);
      } else if (act === 'spawn_spinner') {
        const pt = getSpawnPoint();
        spawnEnemy(state, 'backpack_spinner', pt.x, pt.y);
      } else if (act === 'spawn_blocker') {
        const pt = getSpawnPoint();
        spawnEnemy(state, 'luggage_blocker', pt.x, pt.y);
      } else if (act === 'spawn_vending') {
        const pt = getSpawnPoint();
        spawnVendingMachine(state, pt.x, pt.y);
      } else if (act === 'spawn_glass') {
        const pt = getSpawnPoint();
        spawnGlassGate(state, pt.x, pt.y);
      } else if (act === 'spawn_boss') {
        const pt = getSpawnPoint();
        spawnEnemy(state, 'boss_luggage_tower', pt.x, pt.y);
      } else if (act === 'spawn_midboss') {
        const pt = getSpawnPoint();
        spawnEnemy(state, 'boss_drunk_chief', pt.x, pt.y);
      } else if (act === 'spawn_umbrella') {
        const pt = getSpawnPoint();
        spawnEnemy(state, 'boss_umbrella_ronin', pt.x, pt.y);
      } else if (act === 'spawn_tosser') {
        const pt = getSpawnPoint();
        spawnEnemy(state, 'can_tosser', pt.x, pt.y);
      } else if (act === 'spawn_megaphone') {
        const pt = getSpawnPoint();
        spawnEnemy(state, 'megaphone_caller', pt.x, pt.y);
      } else if (act === 'spawn_extinguisher') {
        const pt = getSpawnPoint();
        spawnExtinguisher(state, pt.x, pt.y);
      } else if (act === 'spawn_linked') {
        const pt = getSpawnPoint();
        spawnEnemy(state, 'linked_drunks', pt.x, pt.y);
      } else if (act === 'spawn_streamer') {
        const pt = getSpawnPoint();
        spawnEnemy(state, 'flash_streamer', pt.x, pt.y);
      } else if (act === 'spawn_ojisan') {
        const pt = getSpawnPoint();
        spawnEnemy(state, 'grumpy_ojisan', pt.x, pt.y);
      } else if (act === 'spawn_checker') {
        const pt = getSpawnPoint();
        spawnEnemy(state, 'shoulder_checker', pt.x, pt.y);
      } else if (act === 'spawn_champagne') {
        const pt = getSpawnPoint();
        spawnEnemy(state, 'boss_champagne_king', pt.x, pt.y);
      } else if (act === 'cycle_anomaly') {
        cycleSandboxAnomaly(state);
        audio.playDraftPick();
      } else if (act === 'test_train_car') {
        startTrainCarStage(state, 'sandbox');
        resetVfx(vfx);
        triggerStageTransition(vfx, 'to_train');
        audio.playUltCutin();
      }
    }
  }
}

function loop(nowMs) {
  requestAnimationFrame(loop);
  const rawDt = Math.min(T.MAX_FRAME_DT, Math.max(0, (nowMs - lastTimeMs) / 1000));
  lastTimeMs = nowMs;

  if (viewportResyncFrames > 0) {
    viewportResyncFrames -= 1;
    if (viewportResyncFrames === 22 || viewportResyncFrames === 12 || viewportResyncFrames === 0) {
      syncViewportLayout();
    }
  }

  if (rawDt > 0) {
    const instFps = 1 / rawDt;
    fpsSmooth = fpsSmooth * 0.9 + instFps * 0.1;
  }

  if (devlogOpen || pauseOpen || difficultyOpen || metaUi.isOpen()) {
    // Discard buffered combat inputs while developer notes, pause or difficulty protocol overlay is open
    input.consumeUiEvents();
    input.consumeDebugActions();
    audio.tickBgm('paused');
    document.body.dataset.screen = state.screen;
    if (touchBtnUlt) {
      touchBtnUlt.classList.toggle('ready', state.player.ultCharge >= T.ULT_MAX_CHARGE);
    }

    ctx.setTransform(canvasDpr, 0, 0, canvasDpr, 0, 0);
    renderFrame(
      ctx,
      state,
      vfx,
      input.getPointer(),
      debugEnabled,
      audio.isMuted(),
      Math.round(fpsSmooth),
      audio.isBgmMuted(),
      CONTRAST_MODES[contrastIdx].id
    );
    if (comicPlayer.active) {
      renderComicOverlay(ctx, comicPlayer, performance.now() / 1000, input.getPointer());
    }
    return;
  }

  // Guard against accidental clicks bleeding from combat/train-car into Draft or Result screens!
  if (state.screen !== prevScreen) {
    if (state.screen === 'result') {
      commitArcadeRecords(state);
    }
    if (state.screen === 'draft' || state.screen === 'result' || state.screen === 'tutorial_done') {
      input.resetBuffers();
      uiInputLockTimer = Math.max(uiInputLockTimer, 0.42);
    }
    prevScreen = state.screen;
  }
  if (vfx.stageTransition && vfx.stageTransition.timer > 0.08) {
    uiInputLockTimer = Math.max(uiInputLockTimer, 0.36);
  } else if (uiInputLockTimer > 0) {
    uiInputLockTimer = Math.max(0, uiInputLockTimer - rawDt);
  }

  // v1.4 Branch transition comic launcher (Shinjuku / Hakone interlude right before entering new route!)
  if (state.screen === 'comic' && state.pendingComicId && !comicPlayer.active) {
    const epId = state.pendingComicId;
    const nextAction = state.pendingComicNext;
    state.pendingComicId = null;
    state.pendingComicNext = null;
    openComic(epId, () => {
      state.comicSeen.add(epId);
      saveV14Meta();
      if (nextAction && nextAction.type === 'load_station') {
        loadStation(state, nextAction.index);
        resetVfx(vfx);
        lastRenderedStation = state.stationIndex;
      }
    });
  }

  // Handle interactive Motion Comic playback cleanly before gameplay loop!
  if (comicPlayer.active) {
    document.body.dataset.screen = 'comic';
    const { clicks, keyCodes } = input.consumeUiEvents();
    const snapC = input.consumeSimSnapshot();
    input.consumeDebugActions();
    const skipBox = getComicSkipBox();
    const chapterBoxes = comicPlayer.fromShelf ? getComicChapterBoxes() : [];
    const wantSkip =
      keyCodes.includes('Escape') ||
      clicks.some((c) => hitTestBox(c, skipBox));

    let switchedChapter = false;
    if (!wantSkip && chapterBoxes.length > 0 && clicks.length > 0) {
      for (let ci = 0; ci < chapterBoxes.length; ci++) {
        if (clicks.some((c) => hitTestBox(c, chapterBoxes[ci]))) {
          audio.playDraftPick();
          openComic(chapterBoxes[ci].episodeId, null, { fromShelf: true });
          switchedChapter = true;
          break;
        }
      }
    }

    if (wantSkip) {
      skipComic(comicPlayer);
    } else if (
      !switchedChapter &&
      comicPlayer.inputCooldown <= 0 &&
      (clicks.length > 0 ||
        keyCodes.includes('Space') ||
        keyCodes.includes('Enter') ||
        keyCodes.includes('KeyJ'))
    ) {
      advanceComic(comicPlayer, audio);
    }
    updateComic(comicPlayer, rawDt, audio);
    audio.tickBgm('title');
    ctx.setTransform(canvasDpr, 0, 0, canvasDpr, 0, 0);
    renderFrame(
      ctx,
      state,
      vfx,
      input.getPointer(),
      debugEnabled,
      audio.isMuted(),
      Math.round(fpsSmooth),
      audio.isBgmMuted(),
      CONTRAST_MODES[contrastIdx].id
    );
    renderComicOverlay(ctx, comicPlayer, performance.now() / 1000, input.getPointer());
    return;
  }

  const blockedByUi = handleMenuAndDraftInput();
  if (comicPlayer.active) {
    // Comic was just launched by a Title Screen click -> render immediately without letting title hero double-punch!
    document.body.dataset.screen = 'comic';
    ctx.setTransform(canvasDpr, 0, 0, canvasDpr, 0, 0);
    renderFrame(
      ctx,
      state,
      vfx,
      input.getPointer(),
      debugEnabled,
      audio.isMuted(),
      Math.round(fpsSmooth),
      audio.isBgmMuted(),
      CONTRAST_MODES[contrastIdx].id
    );
    renderComicOverlay(ctx, comicPlayer, performance.now() / 1000, input.getPointer());
    return;
  }
  if (state.screen === 'title') {
    updateTitlePlayableHero(rawDt);
  } else if (!blockedByUi) {
    handleDebugActions();
  }

  updateVfx(vfx, rawDt, state);
  if (vfx.ultCutinJustEnded) {
    audio.playUltSweep();
  }
  if (vfx.bossCutinJustTriggered) {
    audio.playBossPhase2();
  }

  // Adaptive zero-asset BGM tick (title / normal / boss / train_car / 200% Color Clash!)
  if (state.screen === 'title' || state.screen === 'result' || state.screen === 'tutorial_done') {
    audio.tickBgm('title');
  } else if (state.screen === 'draft') {
    audio.tickBgm('title');
  } else if (state.colorRushTimer > 0) {
    audio.tickBgm('clash');
  } else if (state.stageType === 'train_car') {
    audio.tickBgm('train_car');
  } else {
    const hasBoss = state.enemies.some((e) => e.alive && e.isBoss);
    audio.tickBgm(hasBoss ? 'boss' : 'normal');
  }

  const pausedByCutin =
    vfx.hitstopTimer > 0 ||
    vfx.ultCutinTimer > 0 ||
    (vfx.bossCutin && vfx.bossCutin.timer > 0) ||
    (vfx.stageTransition && vfx.stageTransition.timer > 0.3);

  if (state.screen !== 'playing' || pausedByCutin) {
    accumulator = 0;
  } else {
    const simScale = vfx.slowMoTimer > 0 ? 0.18 : 1.0;
    accumulator += rawDt * simScale;
    let steps = 0;
    while (accumulator >= T.FIXED_DT && steps < 4) {
      const snap = input.consumeSimSnapshot();
      const tAim = input.getTouchAim();
      if (tAim.active) {
        snap.pointerX = state.player.x + tAim.x * 165;
        snap.pointerY = state.player.y + tAim.y * 165;
      }
      const events = stepSim(state, snap, T.FIXED_DT);
      if (events.length > 0) {
        if (state.hardMode && state.mode !== 'sandbox' && state.mode !== 'tutorial') {
          for (let ei = 0; ei < events.length; ei++) {
            const ev = events[ei];
            if (ev.type === 'boss_defeat' || (ev.type === 'door_ko' && ev.isBoss)) {
              const bk = ev.bossKind || ev.kind || '';
              let unlockedName = null;
              if (bk === 'boss_umbrella_ronin' && unlockSkin('umbrella_coat')) unlockedName = '晴天·巨伞青衣';
              else if (bk === 'boss_champagne_king' && unlockSkin('night_king')) unlockedName = '歌舞伎·夜王黑金装';
              else if (bk === 'boss_onsen_okami' && unlockSkin('onsen_haori')) unlockedName = '秘汤·温泉羽织';
              if (unlockedName) {
                events.push({
                  type: 'weather_callout',
                  x: T.WORLD_W * 0.5,
                  y: 190,
                  text: `👔 解锁高难皮肤：【${unlockedName}】!!`,
                  color: '#FFD21E',
                });
              }
            }
          }
        }
        consumeSimEvents(vfx, events, audio, state);
      }
      accumulator -= T.FIXED_DT;
      steps += 1;

      if (
        state.screen !== 'playing' ||
        vfx.hitstopTimer > 0 ||
        vfx.ultCutinTimer > 0 ||
        (vfx.bossCutin && vfx.bossCutin.timer > 0)
      ) {
        if (state.screen === 'draft' || state.screen === 'result' || state.screen === 'tutorial_done') {
          if (state.screen === 'result') {
            commitArcadeRecords(state);
          }
          input.resetBuffers();
          uiInputLockTimer = Math.max(uiInputLockTimer, 0.42);
          prevScreen = state.screen;
        }
        accumulator = 0;
        break;
      }
    }
  }

  document.body.dataset.screen = state.screen;
  if (touchBtnUlt) {
    touchBtnUlt.classList.toggle('ready', state.player.ultCharge >= T.ULT_MAX_CHARGE);
  }

  ctx.setTransform(canvasDpr, 0, 0, canvasDpr, 0, 0);
  renderFrame(
    ctx,
    state,
    vfx,
    input.getPointer(),
    debugEnabled,
    audio.isMuted(),
    Math.round(fpsSmooth),
    audio.isBgmMuted(),
    CONTRAST_MODES[contrastIdx].id
  );
}

requestAnimationFrame(loop);
