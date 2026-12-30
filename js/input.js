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

  function notifyGesture() {
    if (!gestureUnlocked) {
      gestureUnlocked = true;
      if (onFirstGesture) onFirstGesture();
    }
  }

  function screenToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return { x: pointerX, y: pointerY };
    }
    const x = ((clientX - rect.left) / rect.width) * T.WORLD_W;
    const y = ((clientY - rect.top) / rect.height) * T.WORLD_H;
    return {
      x: clamp(x, 0, T.WORLD_W),
      y: clamp(y, 0, T.WORLD_H),
    };
  }

  function updatePointer(e) {
    const pos = screenToWorld(e.clientX, e.clientY);
    pointerX = pos.x;
    pointerY = pos.y;
    pointerMoved = true;
  }

  function onContextMenu(e) {
    e.preventDefault();
  }

  function onPointerMove(e) {
    if (e.pointerType === 'touch') return;
    updatePointer(e);
  }

  function onPointerDown(e) {
    notifyGesture();
    updatePointer(e);

    // On touch devices, canvas taps ONLY click UI (Title portals / Draft cards / Result buttons)
    // so multi-touch thumbsticks & A-button charge never collide with canvas taps!
    if (e.pointerType === 'touch') {
      e.preventDefault();
      uiClicks.push({ x: pointerX, y: pointerY });
      return;
    }

    if (e.button === 0) {
      e.preventDefault();
      uiClicks.push({ x: pointerX, y: pointerY });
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
    if (e.pointerType !== 'touch' && e.button === 0 && mouseAttackHeld) {
      updatePointer(e);
      mouseAttackHeld = false;
      if (attackHeld && attackPointerId === null) {
        const wallHoldSec = Math.max(0, (performance.now() - attackDownMs) / 1000);
        attackHeld = false;
        attackReleasedEvents.push({ wallHoldSec });
      }
    }
  }

  function onPointerCancel() {
    clearTransient();
  }

  function onKeyDown(e) {
    notifyGesture();

    if (
      e.code === 'Space' ||
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    if (e.repeat) return;

    keys.add(e.code);
    uiKeys.push(e.code);

    if (e.code === 'Space') {
      dashPressed = true;
    } else if (e.code === 'KeyE' || e.code === 'KeyQ') {
      ultPressed = true;
    } else if (e.code === 'KeyR') {
      debugActions.push('restart');
    } else if (e.code === 'KeyP') {
      debugActions.push('toggle_debug');
    } else if (e.code === 'Digit1') {
      debugActions.push('spawn_phone');
    } else if (e.code === 'Digit2') {
      debugActions.push('spawn_rusher');
    } else if (e.code === 'Digit3') {
      debugActions.push('spawn_crate');
    } else if (e.code === 'Digit4') {
      debugActions.push('spawn_spinner');
    } else if (e.code === 'Digit5') {
      debugActions.push('spawn_blocker');
    } else if (e.code === 'Digit6') {
      debugActions.push('spawn_vending');
    } else if (e.code === 'Digit7') {
      debugActions.push('spawn_glass');
    } else if (e.code === 'Digit8') {
      debugActions.push('spawn_boss');
    } else if (e.code === 'Digit9') {
      debugActions.push('spawn_midboss');
    } else if (e.code === 'KeyK' || e.code === 'Minus') {
      debugActions.push('spawn_umbrella');
    } else if (e.code === 'KeyJ' || e.code === 'Equal') {
      debugActions.push('spawn_tosser');
    } else if (e.code === 'Digit0') {
      debugActions.push('cycle_anomaly');
    } else if (e.code === 'KeyT') {
      debugActions.push('test_train_car');
    } else if (e.code === 'KeyU') {
      debugActions.push('fill_ult');
    } else if (e.code === 'KeyG') {
      debugActions.push('toggle_god');
    } else if (e.code === 'KeyM') {
      debugActions.push('toggle_mute');
    }
  }

  function onKeyUp(e) {
    keys.delete(e.code);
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
  }

  function bindTouchDeck(els) {
    if (!els) return;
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
          stickBase.style.left = `${e.clientX - rect.left}px`;
          stickBase.style.top = `${e.clientY - rect.top}px`;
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
        const dx = e.clientX - stickOriginX;
        const dy = e.clientY - stickOriginY;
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
  }

  canvas.addEventListener('contextmenu', onContextMenu);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerCancel);
  window.addEventListener('blur', clearTransient);
  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp);

  return {
    screenToWorld,
    bindTouchDeck,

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

    resetBuffers() {
      attackHeld = false;
      mouseAttackHeld = false;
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
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('blur', clearTransient);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    },
  };
}
