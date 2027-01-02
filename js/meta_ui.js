import {
  BADGE_BY_ID,
  BADGE_CHARMS,
  CODEX_DOSSIERS,
  CROSS_SYNERGIES,
  DEFAULT_SETTINGS,
  ENEMY_DEFS,
  PERK_BY_ID,
  PLAYER_SKINS,
  SKIN_BY_ID,
} from './defs.js';

const SAVE_CODE_PREFIX = 'TEIKOKU-V1:';
const RECORDS_KEY = 'teikoku_arcade_records_v1';

const KEY_LABELS = {
  Space: 'Space',
  ShiftLeft: 'L-Shift',
  ShiftRight: 'R-Shift',
  ControlLeft: 'L-Ctrl',
  Enter: 'Enter',
};

export function formatKeyCode(code) {
  if (!code) return '?';
  if (KEY_LABELS[code]) return KEY_LABELS[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return code;
}

export function evaluateBadgeUnlocks(state) {
  if (!state.unlockedBadges) state.unlockedBadges = new Set(['none']);
  const rec = state.records || {};
  const codex = state.codex || {};
  const newlyUnlocked = [];

  const grant = (id) => {
    if (!state.unlockedBadges.has(id)) {
      state.unlockedBadges.add(id);
      newlyUnlocked.push(id);
    }
  };

  const anyClear =
    (rec.clears || 0) > 0 ||
    (rec.hardClears || 0) > 0 ||
    (rec.bossRushClears || 0) > 0 ||
    (codex.clearedRoutes && codex.clearedRoutes.length > 0);
  if (anyClear) grant('onsen_wood_tag');

  if ((codex.totalDoorKOs || 0) >= 30 || (state.doorKoCount || 0) >= 15) {
    grant('white_gloves_pro');
  }

  if (
    (rec.hardClears || 0) > 0 ||
    (rec.exClears || 0) > 0 ||
    (codex.clearedRoutes && codex.clearedRoutes.includes('hard'))
  ) {
    grant('cracked_pocket_watch');
  }

  if (
    state.route === 'shinjuku' ||
    (rec.bestBillYen || 0) >= 3000000 ||
    (state.repairBillYen || 0) >= 3000000 ||
    (codex.clearedRoutes && codex.clearedRoutes.includes('shinjuku')) ||
    (codex.seen && (codex.seen.boss_champagne_king || 0) > 0)
  ) {
    grant('neon_vip_pass');
  }

  if (
    (rec.bossRushClears || 0) > 0 ||
    (codex.clearedRoutes &&
      (codex.clearedRoutes.includes('hakone') || codex.clearedRoutes.includes('boss_rush'))) ||
    (state.unlockedSkins && state.unlockedSkins.has('onsen_haori'))
  ) {
    grant('hakone_omamori');
  }

  return newlyUnlocked;
}

export function exportSaveCode(state) {
  let rawRecords = null;
  try {
    rawRecords = JSON.parse(localStorage.getItem(RECORDS_KEY) || 'null');
  } catch {
    rawRecords = state.records || null;
  }
  const payload = {
    v: 1,
    comicSeen: Array.from(state.comicSeen || []),
    unlockedSkins: Array.from(state.unlockedSkins || ['default']),
    equippedSkin: state.equippedSkin || 'default',
    unlockedBadges: Array.from(state.unlockedBadges || ['none']),
    equippedBadge: state.equippedBadge || 'none',
    settings: state.settings || DEFAULT_SETTINGS,
    codex: state.codex || {},
    records: rawRecords || state.records || null,
  };
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return SAVE_CODE_PREFIX + btoa(bin);
}

export function importSaveCode(state, codeStr, onSaveAll) {
  const trimmed = String(codeStr || '').trim();
  if (!trimmed.startsWith(SAVE_CODE_PREFIX)) {
    return { ok: false, msg: '存档码格式错误（需以 TEIKOKU-V1: 开头）' };
  }
  try {
    const b64 = trimmed.slice(SAVE_CODE_PREFIX.length);
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    if (!parsed || parsed.v !== 1) {
      return { ok: false, msg: '存档码版本不受支持' };
    }
    if (Array.isArray(parsed.comicSeen)) {
      state.comicSeen = new Set([...(state.comicSeen || []), ...parsed.comicSeen]);
    }
    if (Array.isArray(parsed.unlockedSkins)) {
      state.unlockedSkins = new Set(['default', ...(state.unlockedSkins || []), ...parsed.unlockedSkins]);
    }
    if (typeof parsed.equippedSkin === 'string' && state.unlockedSkins.has(parsed.equippedSkin)) {
      state.equippedSkin = parsed.equippedSkin;
    }
    if (Array.isArray(parsed.unlockedBadges)) {
      state.unlockedBadges = new Set(['none', ...(state.unlockedBadges || []), ...parsed.unlockedBadges]);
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
      const c = state.codex;
      for (const [k, v] of Object.entries(parsed.codex.seen || {})) {
        c.seen[k] = Math.max(c.seen[k] || 0, Number(v) || 0);
      }
      for (const [k, v] of Object.entries(parsed.codex.ko || {})) {
        c.ko[k] = Math.max(c.ko[k] || 0, Number(v) || 0);
      }
      for (const [k, v] of Object.entries(parsed.codex.hurtBy || {})) {
        c.hurtBy[k] = Math.max(c.hurtBy[k] || 0, Number(v) || 0);
      }
      c.totalDoorKOs = Math.max(c.totalDoorKOs || 0, Number(parsed.codex.totalDoorKOs) || 0);
      c.synergies = Array.from(new Set([...(c.synergies || []), ...(parsed.codex.synergies || [])]));
      c.clearedRoutes = Array.from(
        new Set([...(c.clearedRoutes || []), ...(parsed.codex.clearedRoutes || [])])
      );
    }
    if (parsed.records && typeof parsed.records === 'object') {
      const cur = state.records || {};
      const merged = {
        ...cur,
        ...parsed.records,
        clears: Math.max(cur.clears || 0, parsed.records.clears || 0),
        hardClears: Math.max(cur.hardClears || 0, parsed.records.hardClears || 0),
        exClears: Math.max(cur.exClears || 0, parsed.records.exClears || 0),
        bossRushClears: Math.max(cur.bossRushClears || 0, parsed.records.bossRushClears || 0),
        bestBillYen: Math.max(cur.bestBillYen || 0, parsed.records.bestBillYen || 0),
        bestCombo: Math.max(cur.bestCombo || 0, parsed.records.bestCombo || 0),
      };
      state.records = merged;
      try {
        localStorage.setItem(RECORDS_KEY, JSON.stringify(merged));
      } catch {
        // ignore storage errors
      }
    }
    evaluateBadgeUnlocks(state);
    if (onSaveAll) onSaveAll();
    return { ok: true, msg: '✅ 工牌档案已合并同步!!' };
  } catch {
    return { ok: false, msg: '存档码解析失败，请确认完整复制无缺失' };
  }
}

export function createMetaUi({ state, input, audio, onSaveMeta, onSettingsChanged }) {
  const settingsOverlay = document.getElementById('settings-overlay');
  const wardrobeOverlay = document.getElementById('wardrobe-overlay');
  const codexOverlay = document.getElementById('codex-overlay');
  const breakdownOverlay = document.getElementById('breakdown-overlay');

  let activeModal = null; // 'settings' | 'wardrobe' | 'codex' | 'breakdown' | null
  let rebindingAction = null;
  let settingsTab = 'visual'; // 'visual' | 'keys' | 'save'
  let codexTab = 'passengers';
  let saveMsg = '';

  function closeAll() {
    activeModal = null;
    rebindingAction = null;
    for (const el of [settingsOverlay, wardrobeOverlay, codexOverlay, breakdownOverlay]) {
      if (el) {
        el.classList.remove('open');
        el.setAttribute('aria-hidden', 'true');
      }
    }
    input.resetBuffers();
  }

  function openModal(name) {
    closeAll();
    activeModal = name;
    saveMsg = '';
    const map = {
      settings: settingsOverlay,
      wardrobe: wardrobeOverlay,
      codex: codexOverlay,
      breakdown: breakdownOverlay,
    };
    const el = map[name];
    if (!el) return;
    el.classList.add('open');
    el.setAttribute('aria-hidden', 'false');
    input.resetBuffers();
    if (name === 'settings') renderSettings();
    if (name === 'wardrobe') renderWardrobe();
    if (name === 'codex') renderCodex();
    if (name === 'breakdown') renderBreakdown();
  }

  function renderSettings() {
    const body = document.getElementById('settings-body');
    if (!body) return;
    const s = state.settings;
    const kb = s.keybinds || DEFAULT_SETTINGS.keybinds;
    const shakeOpts = [
      { label: '100% 爽快', val: 1 },
      { label: '50% 柔和', val: 0.5 },
      { label: '关闭震动', val: 0 },
    ];
    const bindRows = [
      { id: 'attack', label: '轻推 / 蓄力重推（键盘辅助）' },
      { id: 'parry', label: '当身弹反 / 拎起甩飞（键盘辅助）' },
      { id: 'dash', label: '滑步冲刺' },
      { id: 'ult', label: '超载发车大招' },
    ];

    let tabHtml = '';
    if (settingsTab === 'visual') {
      tabHtml = `
        <div class="meta-section">
          <div class="meta-sec-title">01 // 画面可读性与防光污染设置</div>
          <div class="meta-row">
            <div>
              <div class="meta-row-main">屏幕震动强度</div>
              <div class="meta-row-sub">调整重推、破甲与爆破时的镜头冲击感</div>
            </div>
            <div class="meta-seg">
              ${shakeOpts
                .map(
                  (o) =>
                    `<button type="button" class="meta-pill ${s.shakeScale === o.val ? 'active' : ''}" data-shake="${o.val}">${o.label}</button>`
                )
                .join('')}
            </div>
          </div>
          <div class="meta-row">
            <div>
              <div class="meta-row-main">特效简洁档（电竞抗光污染模式）</div>
              <div class="meta-row-sub">关闭彩页爆发全屏光效、残影、星芒、多边形爆破、破框拟声词与闪白，仅保留清晰预警！</div>
            </div>
            <button type="button" class="meta-stamp-btn ${s.cleanVfx ? 'active' : ''}" data-toggle="cleanVfx">${s.cleanVfx ? '✓ 押印 · 已开启' : '标准特效'}</button>
          </div>
          <div class="meta-row">
            <div>
              <div class="meta-row-main">实战显示弹反毫秒时序条</div>
              <div class="meta-row-sub">在普通/高难模式中也开启道场同款「偏早/完美/偏晚 ms」精准刻度尺</div>
            </div>
            <button type="button" class="meta-stamp-btn ${s.showTimingBar ? 'active' : ''}" data-toggle="showTimingBar">${s.showTimingBar ? '✓ 押印 · 已开启' : '仅道场显示'}</button>
          </div>
        </div>
      `;
    } else if (settingsTab === 'keys') {
      tabHtml = `
        <div class="meta-section">
          <div class="meta-sec-title">02 // 键盘自定义改键（鼠标左/右键始终有效）</div>
          <div class="meta-bind-grid">
            ${bindRows
              .map(
                (r) => `
              <div class="meta-bind-item">
                <span>${r.label}</span>
                <button type="button" class="meta-key-btn ${rebindingAction === r.id ? 'listening' : ''}" data-rebind="${r.id}">
                  ${rebindingAction === r.id ? '请按任意键...' : formatKeyCode(kb[r.id])}
                </button>
              </div>`
              )
              .join('')}
          </div>
          <div class="meta-row" style="margin-top:6px;">
            <span class="meta-hint">移动键固定为 WASD / 方向键 · 改键时按 ESC 可取消</span>
            <button type="button" class="meta-pill" data-reset-keys="1">↺ 恢复默认键位</button>
          </div>
        </div>
      `;
    } else {
      tabHtml = `
        <div class="meta-section">
          <div class="meta-sec-title">03 // 工牌云存档码（跨设备 / 换浏览器一键同步）</div>
          <div class="meta-row-sub">可将皮肤、工牌挂件、奇葩乘客图鉴、漫画解锁与神罚通关记录导出为一段纯文本码。</div>
          <textarea id="save-code-input" class="meta-textarea" rows="4" placeholder="点击「生成并复制」导出存档码，或将旧设备存档码粘贴到此点击「导入合并」..."></textarea>
          <div class="meta-save-actions">
            <button type="button" class="meta-btn meta-btn-main" id="btn-export-save">📋 生成并复制存档码</button>
            <button type="button" class="meta-btn meta-btn-sub" id="btn-import-save">📥 导入并合并存档</button>
          </div>
          <div id="save-code-status" class="meta-status">${saveMsg}</div>
        </div>
      `;
    }

    body.innerHTML = `
      <div class="meta-tabs">
        <button type="button" class="meta-tab ${settingsTab === 'visual' ? 'active' : ''}" data-stab="visual"><span>01 画面与手感</span></button>
        <button type="button" class="meta-tab ${settingsTab === 'keys' ? 'active' : ''}" data-stab="keys"><span>02 键盘改键</span></button>
        <button type="button" class="meta-tab ${settingsTab === 'save' ? 'active' : ''}" data-stab="save"><span>03 工牌存档码</span></button>
      </div>
      ${tabHtml}
    `;

    body.querySelectorAll('[data-stab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playDraftPick();
        settingsTab = btn.dataset.stab;
        rebindingAction = null;
        renderSettings();
      });
    });

    body.querySelectorAll('[data-shake]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playDraftPick();
        state.settings.shakeScale = Number(btn.dataset.shake);
        onSaveMeta();
        if (onSettingsChanged) onSettingsChanged();
        renderSettings();
      });
    });

    body.querySelectorAll('[data-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playDraftPick();
        const k = btn.dataset.toggle;
        state.settings[k] = !state.settings[k];
        onSaveMeta();
        if (onSettingsChanged) onSettingsChanged();
        renderSettings();
      });
    });

    body.querySelectorAll('[data-rebind]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playDraftPick();
        rebindingAction = btn.dataset.rebind;
        renderSettings();
      });
    });

    const resetBtn = body.querySelector('[data-reset-keys]');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        audio.playDraftPick();
        state.settings.keybinds = { ...DEFAULT_SETTINGS.keybinds };
        rebindingAction = null;
        onSaveMeta();
        if (onSettingsChanged) onSettingsChanged();
        renderSettings();
      });
    }

    const expBtn = document.getElementById('btn-export-save');
    const impBtn = document.getElementById('btn-import-save');
    const area = document.getElementById('save-code-input');
    const stEl = document.getElementById('save-code-status');
    if (expBtn && area) {
      expBtn.addEventListener('click', async () => {
        audio.playDraftPick();
        const code = exportSaveCode(state);
        area.value = code;
        area.select();
        let copied = false;
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(code);
            copied = true;
          }
        } catch {
          copied = false;
        }
        saveMsg = copied ? '✅ 存档码已复制到剪贴板！' : '✅ 已生成存档码，请手动全选复制';
        if (stEl) stEl.textContent = saveMsg;
      });
    }
    if (impBtn && area) {
      impBtn.addEventListener('click', () => {
        audio.playDraftPick();
        const res = importSaveCode(state, area.value, () => {
          onSaveMeta();
          if (onSettingsChanged) onSettingsChanged();
        });
        saveMsg = res.msg;
        if (stEl) stEl.textContent = saveMsg;
      });
    }
  }

  function renderWardrobe() {
    const body = document.getElementById('wardrobe-body');
    if (!body) return;
    evaluateBadgeUnlocks(state);
    const ownedSkins = state.unlockedSkins || new Set(['default']);
    const ownedBadges = state.unlockedBadges || new Set(['none']);

    body.innerHTML = `
      <div class="meta-section">
        <div class="meta-sec-title">🏅 站务员胸章 / 工牌挂件（每局装备 1 个，轻量改变开局风味）</div>
        <div class="meta-card-grid">
          ${BADGE_CHARMS.map((b) => {
            const unlocked = ownedBadges.has(b.id);
            const equipped = state.equippedBadge === b.id;
            return `
              <button type="button" class="meta-item-card ${equipped ? 'equipped' : ''} ${unlocked ? '' : 'locked'}" style="${unlocked ? `border-left:6px solid ${b.accent}` : ''}" data-badge="${b.id}" ${unlocked ? '' : 'disabled'}>
                <div class="meta-item-top">
                  <span class="meta-item-name" style="${equipped ? `color:${b.accent}` : ''}">${b.icon} ${b.name}</span>
                  <span class="meta-tag">${equipped ? '已佩戴' : unlocked ? '点击佩戴' : '未解锁'}</span>
                </div>
                <div class="meta-item-desc">${unlocked ? b.effect : '🔒 ' + b.unlockHint}</div>
              </button>`;
          }).join('')}
        </div>
      </div>

      <div class="meta-section">
        <div class="meta-sec-title">👔 高难 Boss 专属站务制服（同步穿进早报头版 & 200% 彩页粒子）</div>
        <div class="meta-card-grid">
          ${PLAYER_SKINS.map((sk) => {
            const unlocked = ownedSkins.has(sk.id);
            const equipped = state.equippedSkin === sk.id;
            return `
              <button type="button" class="meta-item-card ${equipped ? 'equipped' : ''} ${unlocked ? '' : 'locked'}" data-skin="${sk.id}" ${unlocked ? '' : 'disabled'}>
                <div class="meta-item-top">
                  <span class="meta-item-name">
                    <i class="meta-swatch" style="background:${sk.jacket};border-color:${sk.accent}"></i>
                    ${sk.name}
                  </span>
                  <span class="meta-tag">${equipped ? '穿着中' : unlocked ? '点击换装' : '未解锁'}</span>
                </div>
                <div class="meta-item-desc">${unlocked ? '已解锁 · 专属服装剪影与彩页爆发粒子' : '🔒 ' + sk.unlockHint}</div>
              </button>`;
          }).join('')}
        </div>
      </div>
    `;

    body.querySelectorAll('[data-badge]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.badge;
        if (!ownedBadges.has(id)) return;
        audio.playDraftPick();
        state.equippedBadge = id;
        onSaveMeta();
        renderWardrobe();
      });
    });

    body.querySelectorAll('[data-skin]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.skin;
        if (!ownedSkins.has(id)) return;
        audio.playDraftPick();
        state.equippedSkin = id;
        onSaveMeta();
        renderWardrobe();
      });
    });
  }

  function renderCodex() {
    const body = document.getElementById('codex-body');
    if (!body) return;
    const codex = state.codex || { seen: {}, ko: {}, hurtBy: {}, synergies: [] };
    const seenCount = CODEX_DOSSIERS.filter((d) => (codex.seen[d.kind] || 0) > 0 || (codex.ko[d.kind] || 0) > 0).length;

    // Find nemesis (enemy who hurt player the most!)
    let nemesisKind = null;
    let nemesisHits = 0;
    for (const [k, v] of Object.entries(codex.hurtBy || {})) {
      if (v > nemesisHits) {
        nemesisHits = v;
        nemesisKind = k;
      }
    }
    const nemesisLabel = nemesisKind && ENEMY_DEFS[nemesisKind] ? ENEMY_DEFS[nemesisKind].label : '暂无（零伤战神）';

    let contentHtml = '';
    if (codexTab === 'passengers') {
      contentHtml = `
        <div class="codex-summary">
          <span>已遭遇档案：<b>${seenCount} / ${CODEX_DOSSIERS.length}</b></span>
          <span>累计塞门处决：<b>${codex.totalDoorKOs || 0} 人</b></span>
          <span>头号宿敌：<b>${nemesisLabel}${nemesisHits > 0 ? `（挨打 ${nemesisHits} 次）` : ''}</b></span>
        </div>
        <div class="meta-card-grid">
          ${CODEX_DOSSIERS.map((d) => {
            const def = ENEMY_DEFS[d.kind];
            const seen = (codex.seen[d.kind] || 0) > 0 || (codex.ko[d.kind] || 0) > 0;
            const ko = codex.ko[d.kind] || 0;
            const hurt = codex.hurtBy[d.kind] || 0;
            return `
              <div class="meta-item-card ${seen ? '' : 'locked'} ${d.isBoss ? 'boss-card' : ''}">
                <div class="meta-item-top">
                  <span class="meta-item-name">${seen ? (def ? def.label : d.kind) : '???（未遭遇）'}</span>
                  <span class="meta-tag">${d.route}</span>
                </div>
                <div class="meta-item-desc">${seen ? d.bio : `出没区域：${d.route} 线，实战遭遇后解锁档案。`}</div>
                ${
                  seen
                    ? `<div class="codex-stats">击退 ${ko} 次 · 挨打 ${hurt} 次</div>`
                    : ''
                }
              </div>`;
          }).join('')}
        </div>
      `;
    } else {
      const unlockedSyn = new Set(codex.synergies || []);
      contentHtml = `
        <div class="codex-summary">
          <span>跨流派融合词条图鉴 · 选牌时若已持有前置流派，卡片会自动贴出 <b>⚡ 可激活融合</b> 提示！</span>
        </div>
        <div class="meta-card-grid">
          ${CROSS_SYNERGIES.map((syn) => {
            const reqNames = (syn.requires || [])
              .map((pid) => (PERK_BY_ID[pid] ? PERK_BY_ID[pid].name : pid))
              .join(' + ');
            const active = unlockedSyn.has(syn.id) || (syn.requires || []).every((pid) => state.perks && state.perks.has(pid));
            return `
              <div class="meta-item-card ${active ? 'equipped' : ''}" style="border-left:6px solid ${syn.color || '#FF2E63'}">
                <div class="meta-item-top">
                  <span class="meta-item-name" style="${active ? `color:${syn.color || '#FFD21E'}` : ''}">⚡ ${syn.name}</span>
                  <span class="meta-tag">${active ? '已触发过' : '配方'}</span>
                </div>
                <div class="meta-item-desc"><b>组合：</b>${reqNames}<br/>${syn.desc || syn.short || ''}</div>
              </div>`;
          }).join('')}
        </div>
      `;
    }

    body.innerHTML = `
      <div class="meta-tabs">
        <button type="button" class="meta-tab ${codexTab === 'passengers' ? 'active' : ''}" data-ctab="passengers"><span>📖 奇葩乘客档案 (${seenCount}/${CODEX_DOSSIERS.length})</span></button>
        <button type="button" class="meta-tab ${codexTab === 'synergies' ? 'active' : ''}" data-ctab="synergies"><span>⚡ 跨流派融合配方 (${CROSS_SYNERGIES.length})</span></button>
      </div>
      ${contentHtml}
    `;

    body.querySelectorAll('[data-ctab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playDraftPick();
        codexTab = btn.dataset.ctab;
        renderCodex();
      });
    });
  }

  function renderBreakdown() {
    const body = document.getElementById('breakdown-body');
    if (!body) return;
    const rs = state.runStats || {};
    const rows = [
      { label: '当身弹反 / 绝闪瞬步', val: rs.koByParry || 0, color: '#00D1FF' },
      { label: '重推撞墙 / 人肉乱斗球', val: rs.koByHeavy || 0, color: '#FFD21E' },
      { label: '拎人甩飞 / 暴扣处决', val: rs.koByGrab || 0, color: '#22D98A' },
      { label: '啤酒筐 / 灭火器 / 地形杀', val: rs.koByProp || 0, color: '#FF7A00' },
      { label: '三段轻推清场', val: rs.koByLight || 0, color: '#FF2E63' },
    ];
    const total = Math.max(1, rows.reduce((acc, r) => acc + r.val, 0));
    const parryRate =
      (rs.parryAttempts || 0) > 0
        ? Math.round(((rs.parrySuccess || 0) / rs.parryAttempts) * 100)
        : 0;
    const badge = BADGE_BY_ID[state.equippedBadge] || BADGE_CHARMS[0];
    const skin = SKIN_BY_ID[state.equippedSkin] || PLAYER_SKINS[0];
    const stations = rs.stationDurations || [];

    body.innerHTML = `
      <div class="codex-summary">
        <span>总击退：<b>${state.koCount || 0}</b>（塞门 <b>${state.doorKoCount || 0}</b>）</span>
        <span>弹反成功率：<b>${parryRate}%</b> (${rs.parrySuccess || 0}/${rs.parryAttempts || 0})</span>
        <span>绝闪：<b>${state.shunpoCount || 0}</b> · 抓取：<b>${rs.grabCount || 0}</b></span>
      </div>
      <div class="meta-section">
        <div class="meta-sec-title">击退来源构成（构筑流派复盘）</div>
        <div class="bd-bars">
          ${rows
            .map((r) => {
              const pct = Math.round((r.val / total) * 100);
              return `
                <div class="bd-row">
                  <div class="bd-head"><span>${r.label}</span><b>${r.val} 人 (${pct}%)</b></div>
                  <div class="bd-track"><div class="bd-fill" style="width:${pct}%;background:${r.color}"></div></div>
                </div>`;
            })
            .join('')}
        </div>
      </div>
      ${
        stations.length > 0
          ? `
        <div class="meta-section">
          <div class="meta-sec-title">各站通关耗时节奏</div>
          <div class="bd-stations">
            ${stations.map((s) => `<span class="bd-chip">${s.name} · <b>${s.sec}s</b></span>`).join('')}
          </div>
        </div>`
          : ''
      }
      <div class="meta-hint">出勤配置：${skin.name} ｜ ${badge.icon} ${badge.name}</div>
    `;
  }

  // Bind close buttons & backdrop clicks
  const closePairs = [
    ['settings-close', settingsOverlay],
    ['wardrobe-close', wardrobeOverlay],
    ['codex-close', codexOverlay],
    ['breakdown-close', breakdownOverlay],
  ];
  for (const [btnId, overlay] of closePairs) {
    const btn = document.getElementById(btnId);
    if (btn) btn.addEventListener('click', closeAll);
    if (overlay) {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) closeAll();
      });
    }
  }

  // Capture keydown when listening for a custom keybind OR Escape to close modal
  window.addEventListener(
    'keydown',
    (e) => {
      if (!activeModal) return;
      if (rebindingAction) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.code === 'Escape') {
          rebindingAction = null;
          renderSettings();
          return;
        }
        if (e.code && !['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) {
          state.settings.keybinds[rebindingAction] = e.code;
          rebindingAction = null;
          audio.playDraftPick();
          onSaveMeta();
          if (onSettingsChanged) onSettingsChanged();
          renderSettings();
        }
        return;
      }
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        closeAll();
      }
    },
    true
  );

  return {
    openSettings: () => openModal('settings'),
    openWardrobe: () => openModal('wardrobe'),
    openCodex: () => openModal('codex'),
    openBreakdown: () => openModal('breakdown'),
    closeAll,
    isOpen: () => activeModal !== null,
  };
}
