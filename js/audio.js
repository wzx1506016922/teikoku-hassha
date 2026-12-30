// Zero-dependency Web Audio API procedural SFX & adaptive seamless BGM synthesizer
export function createAudio() {
  let ctx = null;
  let muted = false;
  let bgmMuted = false;
  let noiseBuffer = null;

  // Seamless lookahead step-sequencer state (driven by rAF, zero setInterval!)
  let bgmNextTime = 0;
  let bgmStep = 0;
  let bgmLastMode = 'idle';

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      noiseBuffer = buildNoiseBuffer(ctx);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function unlock() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!ctx) {
      ctx = new AudioCtx();
      noiseBuffer = buildNoiseBuffer(ctx);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  function buildNoiseBuffer(audioCtx) {
    const length = Math.floor(audioCtx.sampleRate * 0.45);
    const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  function tone(freqStart, freqEnd, duration, type = 'triangle', gainPeak = 0.16, delay = 0) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(24, freqStart), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, freqEnd), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function scheduleBgmStep(c, when, step, mode) {
    const isBoss = mode === 'boss';
    const isClash = mode === 'clash';
    const isTrain = mode === 'train_car';
    const isTitle = mode === 'title';
    const idx = step % 16;
    const bar = Math.floor(step / 16) % 4;
    const pitchUp = isClash ? 1.12246 : 1.0; // +2 semitones hype key shift during 200% Color Clash!

    // 4-bar Shibuya-Kei / Persona 5 slap-funk basslines (Em -> Am -> C -> B7; Boss F#m -> Bm -> D -> C#7)
    const normalRoots = [82.41, 110.0, 65.41, 61.74];
    const bossRoots = [92.5, 123.47, 73.42, 69.3];
    const root = (isBoss ? bossRoots[bar] : normalRoots[bar]) * pitchUp;
    const bassPattern = isBoss
      ? [1, 1, 2, 0, 1.189, 1, 1.335, 1.498, 1, 0, 2, 1.782, 1.498, 1.335, 1.189, 0.891]
      : [1, 0, 1, 1.189, 1.335, 0, 1.498, 0, 1, 0, 2, 0, 1.498, 1.335, 1.189, 0.891];

    // 1. Driving Funk Kick (with syncopation on boss/clash & steel rail "ka-chunk" on train_car!)
    const hitKick =
      !isTitle &&
      (idx % 4 === 0 ||
        ((isBoss || isClash) && (idx === 10 || idx === 14)) ||
        (isTrain && idx % 4 === 2));
    if (hitKick) {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(isBoss || isClash ? 156 : 138, when);
      osc.frequency.exponentialRampToValueAtTime(36, when + 0.095);
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(isBoss || isClash ? 0.13 : 0.105, when + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 0.115);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(when);
      osc.stop(when + 0.125);
    }

    // 2. Crisp Funk Snare + Ghost Notes + Open/Closed Hi-Hat Shuffle (or Train Rail Clack!)
    if (noiseBuffer) {
      const isSnare = !isTitle && (idx === 4 || idx === 12);
      const isGhost = !isTitle && (idx === 7 || idx === 15);
      const isOpenHat = !isTitle && (idx === 2 || idx === 10);
      const isClosedHat = isBoss || isClash || isTrain || idx % 2 === 1 || (isTitle && idx % 4 === 2);

      if (isSnare || isGhost) {
        const src = c.createBufferSource();
        src.buffer = noiseBuffer;
        const flt = c.createBiquadFilter();
        flt.type = 'bandpass';
        flt.frequency.setValueAtTime(isSnare ? 1850 : 2400, when);
        flt.Q.setValueAtTime(0.9, when);
        const g = c.createGain();
        const peak = isSnare ? (isBoss || isClash ? 0.075 : 0.058) : 0.022;
        const dur = isSnare ? 0.095 : 0.035;
        g.gain.setValueAtTime(0.0001, when);
        g.gain.linearRampToValueAtTime(peak, when + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
        src.connect(flt);
        flt.connect(g);
        g.connect(c.destination);
        src.start(when);
        src.stop(when + dur + 0.01);
        // Snare body snap
        if (isSnare) {
          const bo = c.createOscillator();
          const bg = c.createGain();
          bo.type = 'triangle';
          bo.frequency.setValueAtTime(210, when);
          bo.frequency.exponentialRampToValueAtTime(110, when + 0.055);
          bg.gain.setValueAtTime(0.045, when);
          bg.gain.exponentialRampToValueAtTime(0.0001, when + 0.06);
          bo.connect(bg);
          bg.connect(c.destination);
          bo.start(when);
          bo.stop(when + 0.065);
        }
      } else if (isOpenHat || isClosedHat) {
        const src = c.createBufferSource();
        src.buffer = noiseBuffer;
        const flt = c.createBiquadFilter();
        flt.type = 'highpass';
        flt.frequency.setValueAtTime(isOpenHat ? 5400 : 7200, when);
        const g = c.createGain();
        const peak = isTitle ? 0.014 : isOpenHat ? 0.032 : 0.02;
        const dur = isOpenHat ? 0.065 : 0.026;
        g.gain.setValueAtTime(0.0001, when);
        g.gain.linearRampToValueAtTime(peak, when + 0.002);
        g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
        src.connect(flt);
        flt.connect(g);
        g.connect(c.destination);
        src.start(when);
        src.stop(when + dur + 0.01);
      }
    }

    // 3. Resonant Slap-Funk Bassline with snappy filter-envelope pluck!
    const bMult = bassPattern[idx];
    if (bMult > 0 && (!isTitle || idx === 0 || idx === 6 || idx === 10)) {
      const bFreq = root * bMult;
      const osc = c.createOscillator();
      const flt = c.createBiquadFilter();
      const g = c.createGain();
      osc.type = isBoss || isClash ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(bFreq, when);
      flt.type = 'lowpass';
      flt.Q.setValueAtTime(isBoss || isClash ? 4.2 : 2.6, when);
      flt.frequency.setValueAtTime(isBoss || isClash ? 1250 : 900, when);
      flt.frequency.exponentialRampToValueAtTime(240, when + 0.11);
      const dur = isTitle ? 0.2 : 0.115;
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(isTitle ? 0.05 : isBoss || isClash ? 0.08 : 0.072, when + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      osc.connect(flt);
      flt.connect(g);
      g.connect(c.destination);
      osc.start(when);
      osc.stop(when + dur + 0.015);
    }

    // 4. Electric-Piano / Shibuya Jazz-Funk Chord Stabs on offbeat hits!
    const hitChord = isTitle
      ? idx === 0 || idx === 8
      : idx === 2 || idx === 6 || idx === 11 || (isClash && idx === 14);
    if (hitChord) {
      const ratios = bar === 3 ? [4, 5, 5.946] : [4, 4.757, 5.993]; // Minor7 / Dom7 jazz voicings!
      for (let k = 0; k < ratios.length; k++) {
        const osc = c.createOscillator();
        const flt = c.createBiquadFilter();
        const g = c.createGain();
        osc.type = isClash ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(root * ratios[k], when);
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(isTitle ? 1100 : isClash ? 2600 : 1800, when);
        const dur = isTitle ? 0.26 : 0.095;
        g.gain.setValueAtTime(0.0001, when);
        g.gain.linearRampToValueAtTime(isTitle ? 0.016 : isClash ? 0.022 : 0.018, when + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
        osc.connect(flt);
        flt.connect(g);
        g.connect(c.destination);
        osc.start(when);
        osc.stop(when + dur + 0.015);
      }
    }

    // 5. Soaring Promare / JR Synth Lead Hook (active in Boss, 200% Color Clash, Train Car, and normal bars 2-3!)
    const leadMults = isClash
      ? [8, 0, 9.514, 11.986, 10.679, 0, 9.514, 8, 11.986, 0, 14.254, 11.986, 10.679, 9.514, 8, 9.514]
      : isBoss
      ? [4, 0, 4.757, 5.339, 5.993, 0, 5.339, 4.757, 4, 5.993, 0, 7.127, 6.35, 5.993, 5.339, 4.757]
      : [4, 0, 4.757, 0, 5.339, 0, 5.993, 4.757, 0, 4, 3.564, 0, 4, 0, 5.993, 7.127];
    if (!isTitle && (isBoss || isClash || isTrain || bar >= 2)) {
      const lm = leadMults[idx];
      if (lm > 0) {
        const osc = c.createOscillator();
        const flt = c.createBiquadFilter();
        const g = c.createGain();
        osc.type = isClash ? 'sawtooth' : isBoss ? 'square' : 'triangle';
        osc.frequency.setValueAtTime(root * lm, when);
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(isClash ? 3200 : 2100, when);
        const dur = isClash ? 0.08 : 0.095;
        g.gain.setValueAtTime(0.0001, when);
        g.gain.linearRampToValueAtTime(isClash ? 0.036 : isBoss ? 0.03 : 0.032, when + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
        osc.connect(flt);
        flt.connect(g);
        g.connect(c.destination);
        osc.start(when);
        osc.stop(when + dur + 0.015);
      }
    }
  }

  function noise(duration, filterFreq, q = 1.0, filterType = 'bandpass', gainPeak = 0.14, delay = 0) {
    const c = ensureContext();
    if (!c || !noiseBuffer) return;
    const now = c.currentTime + delay;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer;

    const filter = c.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(q, now);

    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  return {
    unlock,
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isBgmMuted() {
      return bgmMuted;
    },
    toggleBgm() {
      bgmMuted = !bgmMuted;
      return bgmMuted;
    },
    tickBgm(mode) {
      if (muted || bgmMuted || !ctx || ctx.state !== 'running' || mode === 'paused') {
        bgmNextTime = 0;
        return;
      }
      const bpm =
        mode === 'clash'
          ? 152
          : mode === 'boss'
          ? 144
          : mode === 'train_car'
          ? 148
          : mode === 'title'
          ? 106
          : 132;
      const stepSec = 60 / bpm / 4; // 16th-note resolution
      const now = ctx.currentTime;
      if (bgmNextTime <= now - 0.1 || bgmNextTime === 0 || mode !== bgmLastMode) {
        bgmNextTime = now + 0.04;
        bgmLastMode = mode;
      }
      while (bgmNextTime < now + 0.14) {
        scheduleBgmStep(ctx, bgmNextTime, bgmStep, mode);
        bgmStep += 1;
        bgmNextTime += stepSec;
      }
    },

    playLightSwing(step) {
      const base = 620 + step * 160;
      noise(0.075, base, 1.4, 'bandpass', 0.11);
      tone(220 + step * 55, 110, 0.06, 'triangle', 0.07);
    },

    playLightHit(step, combo = 1) {
      const pitchMult = 1 + Math.min(combo, 16) * 0.03;
      tone((190 + step * 45) * pitchMult, 65, 0.095, 'square', 0.15);
      tone((480 + step * 90) * pitchMult, 240, 0.055, 'triangle', 0.11);
      noise(0.05, 1600, 1.2, 'highpass', 0.12);
    },

    playChargeTick(isFull) {
      if (isFull) {
        tone(660, 1320, 0.09, 'square', 0.11);
        tone(990, 1480, 0.11, 'triangle', 0.1, 0.03);
      } else {
        tone(440, 620, 0.06, 'triangle', 0.08);
      }
    },

    playHeavyHit() {
      tone(150, 38, 0.19, 'sawtooth', 0.24);
      tone(520, 140, 0.12, 'square', 0.14);
      noise(0.11, 1100, 0.9, 'bandpass', 0.2);
    },

    playDash() {
      noise(0.11, 1800, 0.8, 'highpass', 0.12);
      tone(340, 160, 0.09, 'sine', 0.08);
    },

    playParryStance() {
      tone(740, 520, 0.055, 'triangle', 0.08);
    },

    playParrySuccess() {
      // Metallic JR bell clang + punchy sub hit
      tone(1280, 1760, 0.16, 'square', 0.18);
      tone(1920, 1440, 0.24, 'triangle', 0.16, 0.015);
      tone(140, 42, 0.18, 'sawtooth', 0.22);
      noise(0.08, 2800, 2.0, 'bandpass', 0.16);
    },

    playGrabPickup() {
      tone(210, 420, 0.065, 'square', 0.11);
      noise(0.055, 1100, 1.4, 'bandpass', 0.12);
    },

    playGrabThrow() {
      tone(260, 680, 0.1, 'sawtooth', 0.15);
      noise(0.11, 1600, 1.0, 'bandpass', 0.16);
    },

    playWallSplat() {
      tone(125, 42, 0.14, 'square', 0.2);
      noise(0.09, 750, 0.8, 'lowpass', 0.18);
    },

    playChainHit(combo = 1) {
      const m = 1 + Math.min(combo, 14) * 0.035;
      tone(340 * m, 150, 0.08, 'triangle', 0.16);
      tone(780 * m, 420, 0.06, 'square', 0.1);
    },

    playCrateFuse() {
      tone(880, 1180, 0.05, 'square', 0.08);
    },

    playCrateExplode() {
      tone(110, 32, 0.26, 'sawtooth', 0.26);
      noise(0.24, 900, 0.6, 'lowpass', 0.24);
      noise(0.15, 2600, 1.2, 'highpass', 0.18, 0.02);
    },

    playDoorKO() {
      // Heavy train door slam + bright 2-note station chime
      tone(100, 34, 0.2, 'square', 0.24);
      noise(0.14, 680, 0.7, 'lowpass', 0.22);
      tone(784, 784, 0.11, 'triangle', 0.14, 0.04);
      tone(1046, 1046, 0.18, 'triangle', 0.16, 0.11);
    },

    playPlayerHurt() {
      tone(180, 62, 0.2, 'sawtooth', 0.22);
      noise(0.14, 520, 1.0, 'bandpass', 0.18);
    },

    playShieldBlock() {
      tone(520, 310, 0.075, 'square', 0.14);
      tone(980, 720, 0.055, 'triangle', 0.11);
      noise(0.04, 2200, 2.0, 'bandpass', 0.1);
    },

    playShieldBreak() {
      tone(320, 74, 0.18, 'sawtooth', 0.22);
      tone(960, 340, 0.14, 'square', 0.16);
      noise(0.13, 1800, 1.1, 'highpass', 0.2);
    },

    playBackpackSpin() {
      noise(0.18, 950, 1.5, 'bandpass', 0.13);
      tone(280, 420, 0.14, 'triangle', 0.09);
    },

    playVendingDent() {
      tone(240, 115, 0.1, 'square', 0.16);
      noise(0.07, 1300, 1.4, 'bandpass', 0.13);
    },

    playVendingCrush() {
      tone(115, 30, 0.28, 'sawtooth', 0.27);
      noise(0.22, 720, 0.7, 'lowpass', 0.24);
      // Clattering aluminum cans
      tone(1420, 1180, 0.07, 'triangle', 0.12, 0.05);
      tone(1740, 1360, 0.07, 'triangle', 0.11, 0.1);
      tone(1280, 1020, 0.08, 'triangle', 0.1, 0.15);
    },

    playGlassShatter() {
      noise(0.19, 3200, 0.9, 'highpass', 0.22);
      tone(1980, 1240, 0.09, 'square', 0.11);
      tone(2480, 1620, 0.11, 'triangle', 0.11, 0.03);
      tone(1620, 920, 0.1, 'triangle', 0.09, 0.06);
    },

    playGlassStep() {
      noise(0.06, 3600, 1.4, 'highpass', 0.12);
      tone(1320, 880, 0.045, 'triangle', 0.08);
    },

    playUltCutin() {
      // Iconic JR departure bell cadence + deep bass drop
      tone(988, 988, 0.11, 'triangle', 0.17, 0);
      tone(1319, 1319, 0.13, 'triangle', 0.18, 0.08);
      tone(1568, 1568, 0.22, 'square', 0.15, 0.16);
      tone(130, 38, 0.34, 'sawtooth', 0.24, 0.02);
    },

    playUltSweep() {
      noise(0.38, 1200, 0.6, 'bandpass', 0.22);
      tone(180, 420, 0.32, 'sawtooth', 0.16);
    },

    playHeal() {
      tone(587, 880, 0.1, 'triangle', 0.14);
      tone(880, 1175, 0.14, 'triangle', 0.14, 0.06);
    },

    playStationClear() {
      tone(659, 659, 0.1, 'triangle', 0.14, 0);
      tone(784, 784, 0.1, 'triangle', 0.14, 0.09);
      tone(1046, 1046, 0.2, 'square', 0.13, 0.18);
    },

    playDraftPick() {
      tone(523, 784, 0.08, 'square', 0.13);
      tone(1046, 1318, 0.12, 'triangle', 0.14, 0.05);
    },

    playProjectileHit() {
      tone(1100, 680, 0.05, 'triangle', 0.09);
      noise(0.035, 2400, 1.5, 'bandpass', 0.08);
    },

    playBossSlam() {
      tone(92, 28, 0.34, 'sawtooth', 0.28);
      noise(0.24, 520, 0.65, 'lowpass', 0.25);
    },

    playBossPhase2() {
      // Dramatic JR "Doors Closing" alert double-bell + bass alarm
      tone(880, 880, 0.12, 'square', 0.16, 0);
      tone(660, 660, 0.14, 'square', 0.16, 0.13);
      tone(880, 880, 0.14, 'square', 0.16, 0.27);
      tone(110, 40, 0.42, 'sawtooth', 0.24, 0.02);
    },

    playBossDoorClamp() {
      tone(90, 26, 0.3, 'sawtooth', 0.28);
      noise(0.22, 620, 0.7, 'lowpass', 0.26);
      tone(784, 784, 0.12, 'triangle', 0.16, 0.05);
      tone(1046, 1046, 0.22, 'square', 0.15, 0.14);
    },

    playBrawlMerge(count = 2) {
      const pitch = 260 + (count - 2) * 110;
      tone(pitch, pitch * 1.7, 0.14, 'sawtooth', 0.16);
      tone(pitch * 1.5, pitch * 2.25, 0.15, 'triangle', 0.18, 0.03);
      noise(0.11, 1500, 1.1, 'bandpass', 0.16);
    },

    playShunpoStrike() {
      // Razor anime Shunpo zing + Black Flash sub-bass crack!
      tone(1520, 340, 0.14, 'sawtooth', 0.18);
      tone(980, 2180, 0.11, 'square', 0.15, 0.02);
      tone(142, 34, 0.24, 'sine', 0.28, 0.03);
      noise(0.16, 2600, 0.9, 'bandpass', 0.22);
    },

    playDepartureBell() {
      // Iconic Japanese JR Hassha Melody (発車メロディ) 6-note rising station chime!
      const notes = [523.25, 659.25, 783.99, 987.77, 1046.5, 783.99];
      for (let i = 0; i < notes.length; i++) {
        tone(notes[i], notes[i], 0.14, 'triangle', 0.14, i * 0.095);
      }
    },

    playExpressWhistle() {
      // Shinkansen / Express train twin-tone horn alert!
      tone(622.25, 622.25, 0.28, 'sawtooth', 0.13, 0);
      tone(783.99, 783.99, 0.28, 'sawtooth', 0.11, 0);
      tone(622.25, 587.33, 0.32, 'sawtooth', 0.12, 0.34);
    },

    playExpressWhoosh() {
      // Roaring high-speed Express pass-through air blast!
      noise(0.65, 950, 0.45, 'bandpass', 0.24);
      tone(190, 62, 0.55, 'sawtooth', 0.18);
    },

    playDelayBuzzer() {
      // Low metallic late-departure buzzer
      tone(220, 185, 0.22, 'square', 0.14, 0);
      tone(195, 155, 0.28, 'square', 0.15, 0.24);
    },

    playBrakeScreech() {
      // Screaming steel-on-rail emergency braking screech + heavy track rumble!
      tone(1680, 1120, 0.48, 'sawtooth', 0.11, 0);
      tone(2240, 1480, 0.42, 'triangle', 0.09, 0.04);
      noise(0.55, 1800, 1.4, 'bandpass', 0.2);
      tone(95, 42, 0.5, 'sine', 0.24, 0);
    },

    playRadioBlip() {
      // Short crisp Japanese railway radio squelch chirp for Stationmaster panel!
      tone(1320, 1760, 0.045, 'square', 0.08, 0);
      noise(0.035, 3200, 2.0, 'bandpass', 0.07, 0.02);
    },

    playUmbrellaBlock() {
      // Hollow vinyl umbrella snap + springy steel rib twang!
      tone(680, 380, 0.09, 'triangle', 0.16);
      tone(1420, 960, 0.07, 'sine', 0.12, 0.01);
      noise(0.06, 2600, 1.8, 'bandpass', 0.14);
    },

    playUmbrellaBreak() {
      // Dramatic vinyl tear + metal umbrella frame shatter!
      noise(0.22, 2200, 0.9, 'highpass', 0.24);
      tone(880, 220, 0.18, 'sawtooth', 0.2);
      tone(1320, 480, 0.14, 'square', 0.15, 0.03);
    },

    playWaterFan() {
      // High-pressure liquid blade fan swoosh!
      noise(0.24, 1900, 0.85, 'bandpass', 0.2);
      tone(760, 1860, 0.16, 'triangle', 0.13);
      tone(1140, 520, 0.18, 'sine', 0.1, 0.04);
    },

    playBriefcaseSpin() {
      // Leather briefcase whoosh + rustling overtime papers!
      noise(0.18, 1450, 1.1, 'bandpass', 0.16);
      tone(320, 540, 0.12, 'triangle', 0.12);
      noise(0.12, 3400, 1.5, 'highpass', 0.09, 0.05);
    },

    playBossFinisher() {
      // Monumental Slow-Mo Boss KO anime sub-bass drop + triumphant JR final departure chord!
      tone(125, 26, 0.56, 'sawtooth', 0.3, 0);
      noise(0.32, 720, 0.55, 'lowpass', 0.26, 0);
      tone(523.25, 523.25, 0.26, 'triangle', 0.16, 0.08);
      tone(659.25, 659.25, 0.28, 'triangle', 0.16, 0.14);
      tone(783.99, 783.99, 0.34, 'triangle', 0.17, 0.2);
      tone(1046.5, 1046.5, 0.48, 'square', 0.14, 0.26);
    },
  };
}
