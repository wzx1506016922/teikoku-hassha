import { T } from './tuning.js';
import { clamp } from './defs.js';

export function createInput(canvas, onFirstGesture) {
  const keys = new Set();

  let pointerX = T.WORLD_W * 0.65;
  let pointerY = T.WORLD_H * 0.52;
  let pointerMoved = false;

  // LMB: short press = light 3-hit combo, hold >= CHARGE_MIN_SEC = charged heavy push
  let attackHeld = false;
  let attackDownMs = 0;
  let attackPressedCount = 0;
  let attackReleasedEvents = [];

  let parryPressed = false;
  let dashPressed = false;
  let ultPressed = false;
  let debugActions = [];
  let uiClicks = [];
  let uiKeys = [];
  let gestureUnlocked = false;

  // Virtual touch controls state (Pointer Events with pointerId isolation + pointercancel safety)
  let touchMoveX = 0;
  let touchMoveY = 0;
  let touchAimActive = false;
  let touchAimDirX = 1;
  let touchAimDirY = 0;
  let stickPointerId = null;
  let stickOriginX = 0;
  let stickOriginY = 0;
  let attackPointerId = null;
  let mouseAttackHeld = false;
  let kbAttackHeld = false;
  let touchDeckEl = null;
  let softLandscape = false;
  let customBinds = {
    attack: 'KeyJ',
    parry: 'KeyK',
    dash: 'Space',
    ult: 'KeyE',
  };

  function setKeybinds(binds) {
    if (!binds) return;
    customBinds = {
      attack: binds.attack || 'KeyJ',
      parry: binds.parry || 'KeyK',
      dash: binds.dash || 'Space',
      ult: binds.ult || 'KeyE',
    };
  }

  function isTouchDeckVisible() {
    if (!touchDeckEl) return false;
    return window.getComputedStyle(touchDeckEl).display !== 'none';
  }

  function isDomUiTarget(target) {
    if (!target || typeof target.closest !== 'function') return false;
    return Boolean(
      target.closest(
        'button, a, input, textarea, select, label, #devlog-drawer, #pause-overlay, #difficulty-overlay, #settings-overlay, #wardrobe-overlay, #codex-overlay, #breakdown-overlay, #touch-deck, #rotate-overlay, #png-modal'
      )
    );
  }

  function notifyGesture() {
    if (!gestureUnlocked) {
      gestureUnlocked = true;
      if (onFirstGesture) onFirstGesture();
    }
  }

  function screenToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return { x: pointerX, y: pointerY, inside: false };
    }
    let normX;
    let normY;
    if (softLandscape) {
      // .stage-shell is rotated +90deg clockwise: portrait +Y -> game +X, portrait -X -> game +Y
      normX = (clientY - rect.top) / rect.height;
      normY = (rect.right - clientX) / rect.width;
    } else {
      normX = (clientX - rect.left) / rect.width;
      normY = (clientY - rect.top) / rect.height;
    }
    const inside = normX >= 0 && normX <= 1 && normY >= 0 && normY <= 1;
    return {
      x: clamp(normX * T.WORLD_W, 0, T.WORLD_W),
      y: clamp(normY * T.WORLD_H, 0, T.WORLD_H),
      inside,
    };
  }

  function updatePointer(e) {
    const pos = screenToWorld(e.clientX, e.clientY);
    pointerX = pos.x;
    pointerY = pos.y;
    pointerMoved = true;
    return pos;
  }

  function onContextMenu(e) {
    // Block browser right-click menu across the whole play viewport (including PC black sidebars!),
    // while keeping native right-click / long-press save inside PNG preview modal & DOM overlays.
    if (isDomUiTarget(e.target)) return;
    e.preventDefault();
  }

  function onPointerMove(e) {
    if (e.pointerType === 'touch') return;
    updatePointer(e);
    // Guard against laptop touchpads dropping pointerup while dragging/tapping!
    if (mouseAttackHeld && e.buttons === 0) {
      mouseAttackHeld = false;
      if (attackHeld && attackPointerId === null && !kbAttackHeld) {
        const wallHoldSec = Math.max(0, (performance.now() - attackDownMs) / 1000);
        attackHeld = false;
        attackReleasedEvents.push({ wallHoldSec });
      }
    }
  }

  function onPointerDown(e) {
    // Let DOM buttons, drawers, pause/pact overlays, touch-deck controls, and PNG modal handle clicks natively
    if (isDomUiTarget(e.target)) return;

    notifyGesture();
    const pos = updatePointer(e);

    // On mobile phones where the touch deck is visible, canvas taps ONLY click UI
    // (on desktop 2-in-1 touchscreen laptops, allow normal attacks!).
    if (e.pointerType === 'touch' && isTouchDeckVisible()) {
      e.preventDefault();
      if (pos.inside) {
        uiClicks.push({ x: pointerX, y: pointerY });
      }
      return;
    }

    if (e.button === 0 || e.pointerType === 'touch') {
      e.preventDefault();
      if (pos.inside) {
        uiClicks.push({ x: pointerX, y: pointerY });
      }
      // Recover if a prior mouseAttackHeld ever leaked across focus loss
      if (mouseAttackHeld && performance.now() - attackDownMs > 2800) {
        mouseAttackHeld = false;
        attackHeld = false;
      }
      if (!attackHeld) {
        attackHeld = true;
        mouseAttackHeld = true;
        attackDownMs = performance.now();
        attackPressedCount += 1;
      }
    } else if (e.button === 2) {
      e.preventDefault();
      parryPressed = true;
    }
  }

  function onPointerUp(e) {
    // Only release mouse-initiated attacks here (touch A-button releases via its own pointerId!)
    if ((e.pointerType !== 'touch' || !isTouchDeckVisible()) && (e.button === 0 || e.pointerType === 'touch') && mouseAttackHeld) {
      updatePointer(e);
      mouseAttackHeld = false;
      if (attackHeld && attackPointerId === null && !kbAttackHeld) {
        const wallHoldSec = Math.max(0, (performance.now() - attackDownMs) / 1000);
        attackHeld = false;
        attackReleasedEvents.push({ wallHoldSec });
      }
    }
  }

  function onPointerCancel() {
    clearTransient();
  }

  function resolveKeyCode(e) {
    if (e.code && e.code !== 'Unidentified') return e.code;
    const k = (e.key || '').toLowerCase();
    if (k === 'w') return 'KeyW';
    if (k === 'a') return 'KeyA';
    if (k === 's') return 'KeyS';
    if (k === 'd') return 'KeyD';
    if (k === 'j') return 'KeyJ';
    if (k === 'k') return 'KeyK';
    if (k === 'l') return 'KeyL';
    if (k === 'e') return 'KeyE';
    if (k === 'q') return 'KeyQ';
    if (k === 'r') return 'KeyR';
    if (k === 'z') return 'KeyZ';
    if (k === 'x') return 'KeyX';
    if (k === 'c') return 'KeyC';
    if (k === 'f') return 'KeyF';
    if (k === 'h') return 'KeyH';
    if (k === ';' || k === '；') return 'Semicolon';
    if (k === "'" || k === '‘' || k === '’' || k === ':' || k === '：') return 'Quote';
    if (k === ',' || k === '，') return 'Comma';
    if (k === '.' || k === '。') return 'Period';
    if (k === '/' || k === '、' || k === '？') return 'Slash';
    if (k === ' ') return 'Space';
    return '';
  }

  function onKeyDown(e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) {
      return;
    }
    notifyGesture();
    const code = resolveKeyCode(e);
    const rawKey = e.key || '';
    if (!code && !rawKey) return;

    // Prevent browser scroll AND stop Chinese/Japanese IME from hijacking WASD/JKL & custom bound keys!
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'KeyW' ||
      code === 'KeyA' ||
      code === 'KeyS' ||
      code === 'KeyD' ||
      code === customBinds.attack ||
      code === customBinds.parry ||
      code === customBinds.dash ||
      code === customBinds.ult ||
      code === 'KeyJ' ||
      code === 'KeyK' ||
      code === 'KeyL' ||
      code === 'KeyE' ||
      code === 'KeyQ' ||
      code === 'KeyZ' ||
      code === 'KeyX' ||
      code === 'KeyC' ||
      code === 'KeyF' ||
      code === 'KeyH' ||
      code === 'Semicolon' ||
      code === 'Quote' ||
      code === 'Comma' ||
      code === 'Period' ||
      code === 'Slash'
    ) {
      e.preventDefault();
    }

    if (e.repeat) return;

    keys.add(code);
    uiKeys.push(code);

    const isDashKey = code === customBinds.dash || (customBinds.dash === 'Space' && code === 'KeyL');
    const isAttackKey = code === customBinds.attack;
    const isParryKey = code === customBinds.parry;
    const isUltKey = code === customBinds.ult || (customBinds.ult === 'KeyE' && code === 'KeyQ');

    if (isDashKey) {
      dashPressed = true;
    } else if (isAttackKey) {
      // Pure-keyboard primary attack (holdable for Charged Heavy!) — lifesaver on laptop touchpads!
      if (!attackHeld) {
        attackHeld = true;
        kbAttackHeld = true;
        attackDownMs = performance.now();
        attackPressedCount += 1;
      }
    } else if (isParryKey) {
      // Pure-keyboard Parry / Grab!
      parryPressed = true;
    } else if (isUltKey) {
      ultPressed = true;
    } else if (code === 'KeyR') {
      debugActions.push('restart');
    } else if (code === 'KeyP') {
      debugActions.push('toggle_debug');
    } else if (code === 'Digit1') {
      debugActions.push('spawn_phone');
    } else if (code === 'Digit2') {
      debugActions.push('spawn_rusher');
    } else if (code === 'Digit3') {
      debugActions.push('spawn_crate');
    } else if (code === 'Digit4') {
      debugActions.push('spawn_spinner');
    } else if (code === 'Digit5') {
      debugActions.push('spawn_blocker');
    } else if (code === 'Digit6') {
      debugActions.push('spawn_vending');
    } else if (code === 'Digit7') {
      debugActions.push('spawn_glass');
    } else if (code === 'Digit8') {
      debugActions.push('spawn_boss');
    } else if (code === 'Digit9') {
      debugActions.push('spawn_midboss');
    } else if (code === 'Minus') {
      debugActions.push('spawn_umbrella');
    } else if (code === 'Equal') {
      debugActions.push('spawn_tosser');
    } else if (code === 'BracketLeft') {
      debugActions.push('spawn_megaphone');
    } else if (code === 'BracketRight') {
      debugActions.push('spawn_extinguisher');
    } else if (code === 'Semicolon' || code === 'KeyZ' || rawKey === ';' || rawKey === '；') {
      debugActions.push('spawn_linked');
    } else if (code === 'Quote' || code === 'KeyX' || rawKey === "'" || rawKey === '‘' || rawKey === '’' || rawKey === ':' || rawKey === '：') {
      debugActions.push('spawn_streamer');
    } else if (code === 'Comma' || code === 'KeyC' || rawKey === ',' || rawKey === '，') {
      debugActions.push('spawn_ojisan');
    } else if (code === 'Period' || code === 'KeyF' || rawKey === '.' || rawKey === '。') {
      debugActions.push('spawn_checker');
    } else if (code === 'Slash' || code === 'KeyH' || rawKey === '/' || rawKey === '、') {
      debugActions.push('spawn_champagne');
    } else if (code === 'Digit0') {
      debugActions.push('cycle_anomaly');
    } else if (code === 'KeyT') {
      debugActions.push('test_train_car');
    } else if (code === 'KeyU') {
      debugActions.push('fill_ult');
    } else if (code === 'KeyG') {
      debugActions.push('toggle_god');
    } else if (code === 'KeyM') {
      debugActions.push('toggle_mute');
    }
  }

  function onKeyUp(e) {
    const code = resolveKeyCode(e);
    if (code) keys.delete(code);
    if (code === customBinds.attack && kbAttackHeld) {
      kbAttackHeld = false;
      if (attackHeld && !mouseAttackHeld && attackPointerId === null) {
        const wallHoldSec = Math.max(0, (performance.now() - attackDownMs) / 1000);
        attackHeld = false;
        attackReleasedEvents.push({ wallHoldSec });
      }
    }
  }

  function clearTransient() {
    keys.clear();
    attackHeld = false;
    attackPressedCount = 0;
    attackReleasedEvents = [];
    parryPressed = false;
    dashPressed = false;
    ultPressed = false;
    touchMoveX = 0;
    touchMoveY = 0;
    stickPointerId = null;
    attackPointerId = null;
    mouseAttackHeld = false;
    kbAttackHeld = false;
  }

  function bindTouchDeck(els) {
    if (!els) return;
    touchDeckEl = document.getElementById('touch-deck');
    const { stickZone, stickBase, stickKnob, btnAttack, btnParry, btnDash, btnUlt } = els;
    const maxR = 44;

    const resetStickVisual = () => {
      stickPointerId = null;
      touchMoveX = 0;
      touchMoveY = 0;
      if (stickBase) {
        stickBase.classList.remove('active');
        stickBase.style.left = '50%';
        stickBase.style.top = '50%';
      }
      if (stickKnob) {
        stickKnob.style.transform = 'translate(-50%, -50%)';
      }
    };

    if (stickZone) {
      stickZone.addEventListener('pointerdown', (e) => {
        notifyGesture();
        e.preventDefault();
        if (stickPointerId !== null) return;
        stickPointerId = e.pointerId;
        const rect = stickZone.getBoundingClientRect();
        stickOriginX = e.clientX;
        stickOriginY = e.clientY;
        if (stickBase) {
          stickBase.classList.add('active');
          const localX = softLandscape ? e.clientY - rect.top : e.clientX - rect.left;
          const localY = softLandscape ? rect.right - e.clientX : e.clientY - rect.top;
          stickBase.style.left = `${localX}px`;
          stickBase.style.top = `${localY}px`;
        }
        try {
          stickZone.setPointerCapture(e.pointerId);
        } catch {
          // ignore capture failure on legacy webviews
        }
      });

      stickZone.addEventListener('pointermove', (e) => {
        if (e.pointerId !== stickPointerId) return;
        e.preventDefault();
        const rawDx = e.clientX - stickOriginX;
        const rawDy = e.clientY - stickOriginY;
        const dx = softLandscape ? rawDy : rawDx;
        const dy = softLandscape ? -rawDx : rawDy;
        const dist = Math.hypot(dx, dy);
        const clamped = Math.min(maxR, dist);
        const nx = dist > 6 ? dx / dist : 0;
        const ny = dist > 6 ? dy / dist : 0;
        touchMoveX = nx * (clamped / maxR);
        touchMoveY = ny * (clamped / maxR);
        if (dist > 10) {
          touchAimActive = true;
          touchAimDirX = nx;
          touchAimDirY = ny;
        }
        if (stickKnob) {
          stickKnob.style.transform = `translate(calc(-50% + ${nx * clamped}px), calc(-50% + ${ny * clamped}px))`;
        }
      });

      const endStick = (e) => {
        if (e.pointerId !== stickPointerId) return;
        resetStickVisual();
      };
      stickZone.addEventListener('pointerup', endStick);
      stickZone.addEventListener('pointercancel', endStick);
    }

    if (btnAttack) {
      btnAttack.addEventListener('pointerdown', (e) => {
        notifyGesture();
        e.preventDefault();
        if (attackPointerId !== null) return;
        attackPointerId = e.pointerId;
        btnAttack.classList.add('pressed');
        if (!attackHeld) {
          attackHeld = true;
          attackDownMs = performance.now();
          attackPressedCount += 1;
        }
        try {
          btnAttack.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      });
      const endAtk = (e) => {
        if (e.pointerId !== attackPointerId) return;
        attackPointerId = null;
        btnAttack.classList.remove('pressed');
        if (attackHeld) {
          const wallHoldSec = Math.max(0, (performance.now() - attackDownMs) / 1000);
          attackHeld = false;
          attackReleasedEvents.push({ wallHoldSec });
        }
      };
      btnAttack.addEventListener('pointerup', endAtk);
      btnAttack.addEventListener('pointercancel', () => {
        attackPointerId = null;
        btnAttack.classList.remove('pressed');
        attackHeld = false;
      });
    }

    const bindTapBtn = (btn, onPress) => {
      if (!btn) return;
      btn.addEventListener('pointerdown', (e) => {
        notifyGesture();
        e.preventDefault();
        btn.classList.add('pressed');
        onPress();
      });
      const clearBtn = () => btn.classList.remove('pressed');
      btn.addEventListener('pointerup', clearBtn);
      btn.addEventListener('pointercancel', clearBtn);
    };

    bindTapBtn(btnParry, () => {
      parryPressed = true;
    });
    bindTapBtn(btnDash, () => {
      dashPressed = true;
    });
    bindTapBtn(btnUlt, () => {
      ultPressed = true;
    });

    // Block native mobile browser scroll / pull-to-refresh / edge gestures on the touch deck
    const blockTouchScroll = (e) => {
      if (e.target && typeof e.target.closest === 'function' && e.target.closest('.tutil-btn')) {
        return;
      }
      e.preventDefault();
    };
    if (touchDeckEl) {
      touchDeckEl.addEventListener('touchmove', blockTouchScroll, { passive: false });
    }
    if (stickZone) {
      stickZone.addEventListener('touchmove', blockTouchScroll, { passive: false });
    }
  }

  function blockCanvasTouchMove(e) {
    e.preventDefault();
  }

  window.addEventListener('contextmenu', onContextMenu);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('touchmove', blockCanvasTouchMove, { passive: false });
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerCancel);
  window.addEventListener('blur', clearTransient);
  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp);

  return {
    screenToWorld,
    bindTouchDeck,

    setSoftLandscape(enabled) {
      softLandscape = Boolean(enabled);
      touchMoveX = 0;
      touchMoveY = 0;
      stickPointerId = null;
    },

    getPointer() {
      return { x: pointerX, y: pointerY, moved: pointerMoved };
    },

    getTouchAim() {
      return { active: touchAimActive, x: touchAimDirX, y: touchAimDirY };
    },

    consumeDebugActions() {
      if (debugActions.length === 0) return [];
      const out = debugActions;
      debugActions = [];
      return out;
    },

    consumeUiEvents() {
      const clicks = uiClicks;
      const keyCodes = uiKeys;
      uiClicks = [];
      uiKeys = [];
      return { clicks, keyCodes };
    },

    consumeSimSnapshot() {
      let moveX = touchMoveX;
      let moveY = touchMoveY;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) moveX -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) moveX += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) moveY -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) moveY += 1;
      moveX = clamp(moveX, -1, 1);
      moveY = clamp(moveY, -1, 1);

      const snap = {
        moveX,
        moveY,
        pointerX,
        pointerY,
        attackHeld,
        attackPressedCount,
        attackReleasedEvents,
        parryPressed,
        dashPressed,
        ultPressed,
      };

      attackPressedCount = 0;
      attackReleasedEvents = [];
      parryPressed = false;
      dashPressed = false;
      ultPressed = false;

      return snap;
    },

    setKeybinds,

    resetBuffers() {
      attackHeld = false;
      mouseAttackHeld = false;
      kbAttackHeld = false;
      attackPointerId = null;
      attackPressedCount = 0;
      attackReleasedEvents = [];
      parryPressed = false;
      dashPressed = false;
      ultPressed = false;
      uiClicks = [];
      uiKeys = [];
    },

    destroy() {
      window.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('touchmove', blockCanvasTouchMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('blur', clearTransient);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    },
  };
}
