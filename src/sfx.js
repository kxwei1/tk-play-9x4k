// Lightweight WebAudio Procedural SFX Suite (Zero external audio files required, master compressor prevents clipping)
let ctx = null;
let masterDest = null;
let muted = false;

export function setSfxMuted(v) {
  muted = !!v;
}

export function isSfxMuted() {
  return muted;
}

function getCtx() {
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      ctx = new AudioCtx();
      try {
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.setValueAtTime(-12, ctx.currentTime);
        comp.knee.setValueAtTime(16, ctx.currentTime);
        comp.ratio.setValueAtTime(4, ctx.currentTime);
        comp.attack.setValueAtTime(0.004, ctx.currentTime);
        comp.release.setValueAtTime(0.12, ctx.currentTime);
        comp.connect(ctx.destination);
        masterDest = comp;
      } catch (_) {
        masterDest = ctx.destination;
      }
    }
  }
  if (ctx && (ctx.state === 'suspended' || ctx.state === 'interrupted')) {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

function getOut(ac) {
  return masterDest || ac.destination;
}

// iOS Safari / Standalone PWA audio unlock & resume (recovers from initial gesture lock AND iOS 'interrupted' background state!)
let iosUnlocked = false;
function unlockAudioFromGesture() {
  if (muted) return;
  try {
    const ac = getCtx();
    if (!ac) return;
    if (ac.state === 'suspended' || ac.state === 'interrupted') {
      ac.resume().catch(() => {});
    }
    if (!iosUnlocked && ac.state !== 'closed') {
      iosUnlocked = true;
      const buf = ac.createBuffer(1, 1, ac.sampleRate || 22050);
      const src = ac.createBufferSource();
      src.buffer = buf;
      src.connect(ac.destination);
      src.start(0);
    }
  } catch (_) {}
}

if (typeof document !== 'undefined') {
  document.addEventListener('touchstart', unlockAudioFromGesture, { capture: true, passive: true });
  document.addEventListener('pointerdown', unlockAudioFromGesture, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    try {
      if (document.visibilityState === 'hidden') {
        if (ctx.state === 'running') ctx.suspend().catch(() => {});
      } else if (!muted && (ctx.state === 'suspended' || ctx.state === 'interrupted')) {
        ctx.resume().catch(() => {});
      }
    } catch (_) {}
  });
}
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    if (ctx && ctx.state === 'running') {
      try {
        ctx.suspend().catch(() => {});
      } catch (_) {}
    }
  });
}

function playTone(ac, freqStart, freqEnd, startTime, duration, type = 'sine', peakGain = 0.16) {
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, startTime);
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + duration);
  }
  g.gain.setValueAtTime(peakGain, startTime);
  g.gain.exponentialRampToValueAtTime(0.006, startTime + duration);
  osc.connect(g).connect(getOut(ac));
  osc.start(startTime);
  osc.stop(startTime + duration + 0.01);
}

function playNoiseBurst(ac, startTime, duration, centerFreq = 1100, peakGain = 0.2, q = 1.2) {
  const bufSize = Math.max(64, Math.floor(ac.sampleRate * duration));
  const buf = ac.createBuffer(1, bufSize, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < bufSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.42));
  }
  const noise = ac.createBufferSource();
  noise.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(centerFreq, startTime);
  filter.Q.setValueAtTime(q, startTime);
  const gain = ac.createGain();
  gain.gain.setValueAtTime(peakGain, startTime);
  gain.gain.exponentialRampToValueAtTime(0.008, startTime + duration);
  noise.connect(filter).connect(gain).connect(getOut(ac));
  noise.start(startTime);
}

export function playSfx(type) {
  if (muted) return;
  try {
    const ac = getCtx();
    if (!ac) return;
    const now = ac.currentTime;

    if (type === 'click') {
      playTone(ac, 540, 660, now, 0.045, 'sine', 0.09);
    } else if (type === 'error') {
      playTone(ac, 185, 130, now, 0.08, 'triangle', 0.16);
      playTone(ac, 155, 108, now + 0.09, 0.10, 'triangle', 0.16);
    } else if (type === 'home_arrive') {
      // Warm courtyard latch + cozy arrival two-note chime (distinct from cash coin!)
      playTone(ac, 260, 185, now, 0.075, 'triangle', 0.16);
      playTone(ac, 440, 440, now + 0.055, 0.14, 'sine', 0.13);
      playTone(ac, 587.3, 587.3, now + 0.12, 0.18, 'sine', 0.13);
    } else if (type === 'trash_drop') {
      // Soft muffled drop into plastic courtyard bin (non-punishing clean action!)
      playNoiseBurst(ac, now, 0.065, 580, 0.14, 1.0);
      playTone(ac, 220, 128, now + 0.015, 0.085, 'triangle', 0.16);
    } else if (type === 'dig_rustle') {
      // Two-burst rummaging through bags/cardboard ("沙沙—哗啦")
      playNoiseBurst(ac, now, 0.13, 980, 0.21, 1.0);
      playNoiseBurst(ac, now + 0.14, 0.15, 1420, 0.23, 1.1);
      playTone(ac, 210, 145, now + 0.05, 0.09, 'triangle', 0.08);
    } else if (type === 'rare_land') {
      // Sparkling warm chord when rare item or high-tier box lands on mat
      [784, 988, 1175, 1568].forEach((f, idx) => {
        playTone(ac, f, f, now + idx * 0.045, 0.22, 'sine', 0.15);
      });
    } else if (type === 'place_paper') {
      playTone(ac, 210, 95, now, 0.09, 'triangle', 0.24);
      playNoiseBurst(ac, now, 0.06, 650, 0.12, 0.9);
    } else if (type === 'place_plastic') {
      playTone(ac, 460, 760, now, 0.065, 'sine', 0.17);
      playTone(ac, 920, 640, now + 0.02, 0.05, 'triangle', 0.08);
    } else if (type === 'place_metal') {
      playTone(ac, 940, 880, now, 0.14, 'triangle', 0.16);
      playTone(ac, 1480, 1410, now + 0.015, 0.16, 'sine', 0.14);
    } else if (type === 'place_elec') {
      playTone(ac, 175, 76, now, 0.11, 'triangle', 0.26);
      playTone(ac, 640, 860, now + 0.03, 0.07, 'sine', 0.13);
    } else if (type === 'place_ceramic') {
      playTone(ac, 1568, 1520, now, 0.14, 'sine', 0.14);
      playTone(ac, 2349, 2300, now + 0.012, 0.12, 'sine', 0.10);
    } else if (type === 'place_toy') {
      playTone(ac, 360, 680, now, 0.075, 'sine', 0.16);
      playTone(ac, 720, 920, now + 0.04, 0.055, 'sine', 0.10);
    } else if (type === 'place_wood') {
      playTone(ac, 310, 195, now, 0.085, 'triangle', 0.22);
      playTone(ac, 620, 480, now + 0.01, 0.055, 'sine', 0.11);
    } else if (type === 'place' || type === 'rotate') {
      playTone(ac, type === 'rotate' ? 520 : 420, type === 'rotate' ? 690 : 570, now, 0.075, 'sine', 0.15);
    } else if (type === 'coin') {
      [660, 880].forEach((f, idx) => {
        playTone(ac, f, f, now + idx * 0.065, 0.18, 'sine', 0.18);
      });
    } else if (type === 'cash_cascade') {
      [659, 784, 880, 1046, 1175, 1318].forEach((f, idx) => {
        playTone(ac, f, f, now + idx * 0.055, 0.17, 'sine', 0.16);
      });
    } else if (type === 'bike_bell') {
      [0, 0.055, 0.11, 0.24, 0.295, 0.35].forEach((dt) => {
        playTone(ac, 1760, 1720, now + dt, 0.09, 'sine', 0.13);
        playTone(ac, 2637, 2600, now + dt + 0.01, 0.08, 'triangle', 0.07);
      });
    } else if (type === 'upgrade_shine') {
      playTone(ac, 440, 880, now, 0.16, 'sine', 0.16);
      playTone(ac, 880, 1175, now + 0.09, 0.20, 'sine', 0.17);
    } else if (type === 'fanfare_car' || type === 'jackpot') {
      const notes = type === 'fanfare_car' ? [523, 659, 784, 1046, 1318] : [587, 740, 880, 1175];
      notes.forEach((f, idx) => {
        playTone(ac, f, f, now + idx * 0.07, 0.24, 'triangle', 0.19);
      });
    } else if (type === 'tape_slice') {
      playNoiseBurst(ac, now, 0.065, 2450, 0.16, 1.8);
      playTone(ac, 920, 1380, now, 0.04, 'triangle', 0.06);
    } else if (type === 'box_pop') {
      playNoiseBurst(ac, now, 0.08, 1950, 0.22, 1.4);
      playTone(ac, 190, 440, now + 0.04, 0.11, 'sine', 0.24);
      playTone(ac, 520, 780, now + 0.09, 0.09, 'triangle', 0.14);
    } else if (type === 'dawn_breeze') {
      playTone(ac, 392, 330, now, 0.36, 'sine', 0.08);
      playTone(ac, 523.25, 523.25, now + 0.92, 0.38, 'sine', 0.09);
      playTone(ac, 659.25, 659.25, now + 1.04, 0.40, 'sine', 0.09);
      playTone(ac, 783.99, 783.99, now + 1.16, 0.44, 'sine', 0.10);
      playTone(ac, 1046.5, 1046.5, now + 1.28, 0.50, 'sine', 0.08);
    } else if (type === 'foil_scrape') {
      const jitter = 0.84 + Math.random() * 0.32;
      playNoiseBurst(ac, now, 0.058, 2580 * jitter, 0.145, 1.85);
      playNoiseBurst(ac, now, 0.048, 960 * jitter, 0.085, 1.15);
    } else if (type === 'zone_ding') {
      playTone(ac, 1046.5, 1046.5, now, 0.13, 'sine', 0.13);
      playTone(ac, 1568.0, 1568.0, now + 0.04, 0.17, 'sine', 0.12);
    } else if (type === 'zone_miss') {
      playNoiseBurst(ac, now, 0.055, 1350, 0.08, 1.1);
    } else if (type === 'dud') {
      playTone(ac, 240, 135, now, 0.22, 'sawtooth', 0.12);
    } else if (type === 'cat_purr') {
      // Gentle cozy purring trill + soft warm chime when petting a cat
      [0, 0.08, 0.16, 0.24].forEach((dt) => {
        playTone(ac, 148, 128, now + dt, 0.068, 'triangle', 0.075);
      });
      playTone(ac, 587.3, 659.25, now + 0.05, 0.16, 'sine', 0.085);
      playTone(ac, 783.99, 880, now + 0.15, 0.18, 'sine', 0.07);
    } else if (type === 'cat_meow_happy') {
      // Adorable rising happy cat chirp-meow + tiny crisp dried-fish crunch!
      playNoiseBurst(ac, now, 0.045, 2100, 0.09, 1.4);
      playTone(ac, 560, 880, now + 0.05, 0.12, 'sine', 0.12);
      playTone(ac, 880, 720, now + 0.16, 0.13, 'sine', 0.10);
      playTone(ac, 1120, 1320, now + 0.06, 0.11, 'triangle', 0.04);
    } else if (type === 'cat_gift') {
      // Heartwarming music-box arpeggio when receiving a cat's courtyard gift / keepsake!
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, idx) => {
        playTone(ac, f, f, now + idx * 0.065, 0.28, 'sine', 0.12);
      });
    }
  } catch (_) {
    // Ignore audio context restrictions
  }
}

export function playMaterialPlaceSfx(category) {
  if (category === 'metal') playSfx('place_metal');
  else if (category === 'paper') playSfx('place_paper');
  else if (category === 'elec') playSfx('place_elec');
  else if (category === 'ceramic') playSfx('place_ceramic');
  else if (category === 'toy') playSfx('place_toy');
  else if (category === 'wood') playSfx('place_wood');
  else playSfx('place_plastic');
}
