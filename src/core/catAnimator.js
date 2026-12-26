// Live2D-Lite Living Cat Animator for 《垃圾大王》 (v1.6.13)
// Renders all 20 hand-painted watercolor cats at 60fps with:
// 1. Pinned-paw asymmetric organic chest breathing (zero floating/sliding)
// 2. Continuous seam-free 16x16 WebGL mesh deformation (tail wag, elastic ear flick, head tilt, paw-lick bob)
// 3. Pixel-tracked hand-painted eye blinking, dreamy loaf dozing, and joyful ^ ^ squinting on feed/pet
// 4. Smooth in-place happy eating (ZERO jarring stand-up pose teleport!) & smooth cross-dissolve belly rolls
// 5. Automatic Canvas 2D strip-breathing fallback if WebGL is unavailable, plus zero-CPU pause when hidden/empty

import { CAT_RIG_DATA } from './catRigData.js?v=180';

const GRID_N = 14; // 14x14 smooth vertex mesh (196 verts, 392 tris -> ~0.05ms GPU!)
const PAD_X_CSS = 12; // Invisible animation headroom around tight visual box (zero clipping on tail wag!)
const PAD_TOP_CSS = 10;
const PAD_BOT_CSS = 4;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0 || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Shared image cache so poses decode once and crossfade instantaneously
const imageCache = new Map();
function getLoadedSprite(url) {
  if (!url) return null;
  let rec = imageCache.get(url);
  if (!rec) {
    const img = new Image();
    img.decoding = 'async';
    rec = { img, loaded: false, tex: null };
    img.onload = () => {
      rec.loaded = img.naturalWidth > 0 && img.naturalHeight > 0;
      ensureLoopRunning();
    };
    img.src = url;
    imageCache.set(url, rec);
  }
  if (!rec.loaded && rec.img.complete && rec.img.naturalWidth > 0) {
    rec.loaded = true;
  }
  return rec;
}

// ============================================================================
// Single Shared Offscreen WebGL1 Mesh Warper (1 context total -> 0 limit issues!)
// ============================================================================
let glState = null;
let glDisabled = false;

function initSharedWebGL() {
  if (glDisabled) return null;
  if (glState && !glState.gl.isContextLost()) return glState;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const gl =
      canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true, preserveDrawingBuffer: true }) ||
      canvas.getContext('experimental-webgl', { alpha: true, premultipliedAlpha: true, antialias: true, preserveDrawingBuffer: true });
    if (!gl) {
      glDisabled = true;
      return null;
    }

    const vsSrc = `
      attribute vec2 a_pos;
      attribute vec2 a_uv;
      varying vec2 v_uv;
      void main() {
        gl_Position = vec4(a_pos, 0.0, 1.0);
        v_uv = a_uv;
      }
    `;
    const fsSrc = `
      precision mediump float;
      uniform sampler2D u_tex;
      uniform float u_alpha;
      varying vec2 v_uv;
      void main() {
        vec4 c = texture2D(u_tex, v_uv);
        gl_FragColor = vec4(c.rgb * c.a * u_alpha, c.a * u_alpha);
      }
    `;

    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };
    const vs = compile(gl.VERTEX_SHADER, vsSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) {
      glDisabled = true;
      return null;
    }
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      glDisabled = true;
      return null;
    }

    // Build static UV + index arrays for GRID_N x GRID_N quad mesh
    const cols = GRID_N + 1;
    const rows = GRID_N + 1;
    const vertCount = cols * rows;
    const uvs = new Float32Array(vertCount * 2);
    const positions = new Float32Array(vertCount * 2);
    let p = 0;
    for (let r = 0; r < rows; r++) {
      const v = r / GRID_N;
      for (let c = 0; c < cols; c++) {
        const u = c / GRID_N;
        uvs[p++] = u;
        uvs[p++] = v;
      }
    }
    const indices = new Uint16Array(GRID_N * GRID_N * 6);
    let idx = 0;
    for (let r = 0; r < GRID_N; r++) {
      for (let c = 0; c < GRID_N; c++) {
        const i0 = r * cols + c;
        const i1 = i0 + 1;
        const i2 = i0 + cols;
        const i3 = i2 + 1;
        indices[idx++] = i0;
        indices[idx++] = i1;
        indices[idx++] = i2;
        indices[idx++] = i1;
        indices[idx++] = i3;
        indices[idx++] = i2;
      }
    }

    const posBuf = gl.createBuffer();
    const uvBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, uvs, gl.STATIC_DRAW);

    const idxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      glState = null;
      for (const rec of imageCache.values()) rec.tex = null;
    });

    glState = {
      canvas,
      gl,
      prog,
      aPos: gl.getAttribLocation(prog, 'a_pos'),
      aUv: gl.getAttribLocation(prog, 'a_uv'),
      uTex: gl.getUniformLocation(prog, 'u_tex'),
      uAlpha: gl.getUniformLocation(prog, 'u_alpha'),
      posBuf,
      uvBuf,
      idxBuf,
      positions,
      indexCount: indices.length,
    };
    return glState;
  } catch (_) {
    glDisabled = true;
    return null;
  }
}

function ensureGlTexture(gl, rec) {
  if (!rec || !rec.loaded) return null;
  if (rec.tex && gl.isTexture(rec.tex)) return rec.tex;
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, rec.img);
  rec.tex = tex;
  return tex;
}

// ============================================================================
// Continuous Anatomical Rig Evaluation (Shared by Mesh Vertices & Eye Tracking!)
// ============================================================================
function evaluateRigDisplacement(u, v, rig, pose, fx, aspect) {
  if (!rig) return [0, 0];
  let du = 0;
  let dv = 0;

  // 1. Pinned-paw organic chest breathing (bottom contact 100% locked!)
  const isHorizontal = pose === 'idle2' || pose === 'belly';
  const floorLock = pose === 'belly' ? smoothstep(0.96, 0.72, v) : smoothstep(0.93, 0.65, v);
  const chestCenterY = isHorizontal ? 0.56 : 0.50;
  const chestBell = Math.exp(-Math.pow((v - chestCenterY) / 0.27, 2));
  const breath = fx.breath;
  dv -= (isHorizontal ? 0.036 : 0.026) * breath * floorLock;
  du += (u - 0.5) * (isHorizontal ? 0.034 : 0.038) * breath * chestBell * floorLock;

  // Subtle purr micro-thrum in chest when petted!
  if (fx.purrAmp > 0.001) {
    const purr = Math.sin(fx.t * 30.0) * fx.purrAmp * chestBell * floorLock;
    du += (u - 0.5) * purr * 0.026;
    dv -= purr * 0.014;
  }

  // 2. Head tilt, curious look, paw-licking bob & joyful in-place eating munch!
  const hcx = rig.hc[0];
  const hcy = rig.hc[1];
  const dxH = (u - hcx) * aspect;
  const dyH = v - hcy;
  const distH = Math.hypot(dxH, dyH);
  const headRadius = isHorizontal ? 0.30 : 0.27;
  const wHead = Math.exp(-(distH * distH) / (2 * headRadius * headRadius)) * floorLock;

  if (wHead > 0.005) {
    // Rotate head smoothly around neck pivot slightly below head center
    const pivX = hcx;
    const pivY = Math.min(0.84, hcy + (isHorizontal ? 0.14 : 0.13));
    const rx = (u - pivX) * aspect;
    const ry = v - pivY;
    const ang = fx.headTilt * wHead;
    if (Math.abs(ang) > 0.0005) {
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      du += (rx * ca - ry * sa - rx) / aspect;
      dv += rx * sa + ry * ca - ry;
    }
    dv += fx.headBobY * wHead;
    du += fx.headShiftX * wHead;
  }

  // 3. Independent curving tail wag / swish (smoothly shielded from head & front paws!)
  const tRx = rig.tR[0];
  const tRy = rig.tR[1];
  const tTx = rig.tT[0];
  const tTy = rig.tT[1];
  const segX = tTx - tRx;
  const segY = tTy - tRy;
  const segLenSq = segX * segX + segY * segY;
  if (segLenSq > 0.002 && Math.abs(fx.tailWag) > 0.0005) {
    const segLen = Math.sqrt(segLenSq);
    const dirX = segX / segLen;
    const dirY = segY / segLen;
    // Perpendicular sway direction
    const normX = -dirY;
    const normY = dirX;
    const relX = u - tRx;
    const relY = v - tRy;
    const proj = (relX * dirX + relY * dirY) / segLen;
    if (proj > -0.15 && proj < 1.55) {
      const clampedProj = clamp(proj, 0, 1.15);
      const closestX = tRx + dirX * clampedProj * segLen;
      const closestY = tRy + dirY * clampedProj * segLen;
      const dSeg = Math.hypot((u - closestX) * aspect, v - closestY);
      const tailRad = rig.tr || 0.2;
      const radMask = Math.exp(-(dSeg * dSeg) / (2 * Math.pow(tailRad * 0.62, 2)));
      const alongMask = smoothstep(0.02, 0.92, proj);
      // Protect face/head so tail motion NEVER distorts eyes or muzzle!
      const headProtect = 1.0 - smoothstep(0.32, 0.16, distH);
      const wTail = radMask * alongMask * headProtect;
      if (wTail > 0.005) {
        // Traveling wave along tail length makes tip whip gracefully behind root!
        const wave = Math.sin(fx.tailPhase - clampedProj * 1.45) * fx.tailAmp;
        const ampScale = pose === 'walk' ? 1.35 : pose === 'belly' ? 1.05 : 0.85;
        const sway = wave * ampScale * wTail;
        du += normX * sway;
        dv += normY * sway;
        // Slight subtle curl-lift at tip on sit/loaf
        if (pose === 'sit' || pose === 'idle2') {
          dv -= Math.abs(sway) * 0.45;
        }
      }
    }
  }

  // 4. Crisp elastic ear twitch (tight localized impulse strictly above eye line!)
  if (Math.abs(fx.earFlickL) > 0.002 || Math.abs(fx.earFlickR) > 0.002) {
    const eyeCeiling = Math.min(rig.yL[1], rig.yR[1]) - 0.015;
    const aboveEyes = smoothstep(eyeCeiling + 0.025, eyeCeiling - 0.03, v);
    if (aboveEyes > 0.01) {
      if (Math.abs(fx.earFlickL) > 0.002) {
        const dL = Math.hypot((u - rig.eL[0]) * aspect, v - rig.eL[1]);
        const wEL = Math.exp(-(dL * dL) / (2 * 0.085 * 0.085)) * aboveEyes;
        du -= 0.052 * fx.earFlickL * wEL;
        dv += 0.036 * Math.abs(fx.earFlickL) * wEL;
      }
      if (Math.abs(fx.earFlickR) > 0.002) {
        const dR = Math.hypot((u - rig.eR[0]) * aspect, v - rig.eR[1]);
        const wER = Math.exp(-(dR * dR) / (2 * 0.085 * 0.085)) * aboveEyes;
        du += 0.052 * fx.earFlickR * wER;
        dv += 0.036 * Math.abs(fx.earFlickR) * wER;
      }
    }
  }

  // 5. Playful gentle body wiggle during belly rub & happy feed hop!
  if (Math.abs(fx.bodyLiftY) > 0.0005) {
    dv += fx.bodyLiftY * smoothstep(1.02, 0.80, v);
  }
  if (Math.abs(fx.bellyWiggle) > 0.0005) {
    const midBell = Math.sin(v * Math.PI);
    du += fx.bellyWiggle * 0.032 * midBell;
    dv += Math.abs(fx.bellyWiggle) * 0.018 * (0.5 - Math.abs(u - 0.5));
  }

  return [du, dv];
}

// ============================================================================
// Persistent Per-Cat Autonomous Living Brain (Survives DOM re-renders seamlessly!)
// ============================================================================
const catBrains = new Map();

function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

function getOrCreateBrain(catId, idlePose) {
  let b = catBrains.get(catId);
  if (!b) {
    const s = hashSeed(catId);
    const now = performance.now() / 1000;
    b = {
      catId,
      seed: s * 62.8,
      breathFreq: 1.55 + s * 0.42, // Natural ~3.3s..4.0s breath cycle
      tailFreq: 2.1 + (1 - s) * 0.65,
      // Eye blink scheduler
      nextBlinkAt: now + 1.2 + s * 2.8,
      blinkStart: -10,
      blinkDur: 0.16,
      pendingDoubleBlink: false,
      // Ear twitch scheduler
      nextEarAt: now + 2.0 + ((s * 7.3) % 4.0),
      earStart: -10,
      earSide: 0, // 0=left, 1=right
      // Idle mini-behavior scheduler ('calm' | 'curious' | 'doze' | 'lick')
      idleMood: 'calm',
      moodStart: now,
      moodEnd: now + 3.5 + s * 4.0,
      moodDir: s > 0.5 ? 1 : -1,
      // Interaction choreography & smooth pose crossfade
      curPose: idlePose || 'sit',
      prevPose: null,
      blendStart: -10,
      blendDur: 0.28,
      reaction: null, // { kind: 'eat'|'pet'|'belly'|'curious_tap', start, dur, returnPose }
      // Ambient micro-particles (munch crumbs / soft Zzz / purr notes)
      particles: [],
      nextParticleAt: 0,
    };
    catBrains.set(catId, b);
  }
  return b;
}

export function triggerCatLivingReaction(catId, kind, opts = {}) {
  const b = getOrCreateBrain(catId, opts.idlePose || 'sit');
  const now = performance.now() / 1000;
  const dur = opts.durationSec || (kind === 'belly' ? 3.2 : kind === 'eat' ? 2.3 : 2.1);

  if (kind === 'belly' && b.curPose !== 'belly') {
    b.prevPose = b.curPose;
    b.curPose = 'belly';
    b.blendStart = now;
    b.blendDur = 0.28;
  } else if (kind === 'tap_curious') {
    // Quick cute curious head-tilt + ear perk when user taps cat to open micro-bubble!
    b.earStart = now;
    b.earSide = Math.random() < 0.5 ? 0 : 1;
    b.idleMood = 'curious';
    b.moodStart = now;
    b.moodEnd = now + 2.2;
    b.moodDir = Math.random() < 0.5 ? 1 : -1;
    return;
  }

  b.reaction = {
    kind, // 'eat' | 'pet' | 'belly'
    start: now,
    dur,
    returnPose: opts.idlePose || b.prevPose || b.curPose || 'sit',
  };
  // Instant happy ear perk!
  b.earStart = now;
  b.earSide = Math.random() < 0.5 ? 0 : 1;
  b.nextParticleAt = now + 0.18;
}

export function clearAllCatAnimReactions() {
  for (const b of catBrains.values()) {
    if (b.reaction) {
      b.curPose = b.reaction.returnPose || b.curPose;
      b.prevPose = null;
      b.reaction = null;
    }
    b.particles.length = 0;
  }
}

function stepBrainEffects(b, now, pose, rig) {
  // 1. Resolve active interaction reaction & smooth crossfade return
  let reactKind = null;
  let reactP = 0;
  if (b.reaction) {
    reactP = (now - b.reaction.start) / b.reaction.dur;
    if (reactP >= 1) {
      if (b.curPose !== b.reaction.returnPose) {
        b.prevPose = b.curPose;
        b.curPose = b.reaction.returnPose;
        b.blendStart = now;
        b.blendDur = 0.30;
      }
      b.reaction = null;
      reactP = 0;
    } else {
      reactKind = b.reaction.kind;
    }
  }

  // 2. Autonomous idle mini-behavior scheduler (when not reacting)
  if (!reactKind && now >= b.moodEnd) {
    const r = Math.random();
    if (rig?.lk && r < 0.42) {
      b.idleMood = 'lick';
      b.moodStart = now;
      b.moodEnd = now + 2.5;
    } else if (pose === 'idle2' && !rig?.cl && r < 0.34) {
      b.idleMood = 'doze';
      b.moodStart = now;
      b.moodEnd = now + 3.8 + Math.random() * 2.2;
    } else if (r < 0.65) {
      b.idleMood = 'curious';
      b.moodStart = now;
      b.moodEnd = now + 2.4 + Math.random() * 1.4;
      b.moodDir = Math.random() < 0.5 ? 1 : -1;
    } else {
      b.idleMood = 'calm';
      b.moodStart = now;
      b.moodEnd = now + 3.2 + Math.random() * 3.5;
    }
  }

  // 3. Natural eye blink scheduler
  if (now >= b.nextBlinkAt) {
    b.blinkStart = now;
    b.blinkDur = 0.15 + Math.random() * 0.04;
    if (b.pendingDoubleBlink) {
      b.pendingDoubleBlink = false;
      b.nextBlinkAt = now + 2.6 + Math.random() * 3.2;
    } else if (Math.random() < 0.24) {
      b.pendingDoubleBlink = true;
      b.nextBlinkAt = now + 0.26; // Adorable quick double-blink!
    } else {
      b.nextBlinkAt = now + 2.5 + Math.random() * 3.4;
    }
  }
  let blinkAmt = 0;
  if (now >= b.blinkStart && now < b.blinkStart + b.blinkDur) {
    const bp = (now - b.blinkStart) / b.blinkDur;
    blinkAmt = Math.sin(bp * Math.PI);
  }

  // 4. Periodic crisp ear twitch scheduler
  if (now >= b.nextEarAt) {
    b.earStart = now;
    b.earSide = Math.random() < 0.5 ? 0 : 1;
    b.nextEarAt = now + 3.4 + Math.random() * 4.8;
  }
  let earFlickL = 0;
  let earFlickR = 0;
  const earDur = 0.23;
  if (now >= b.earStart && now < b.earStart + earDur) {
    const ep = (now - b.earStart) / earDur;
    const flick = Math.sin(ep * Math.PI * 2.5) * Math.pow(1 - ep, 1.35);
    if (b.earSide === 0) earFlickL = flick;
    else earFlickR = flick;
  }

  // 5. Compute continuous breathing, tail wag, head tilt, paw-lick & reaction kinematics
  const isDozing = !reactKind && b.idleMood === 'doze';
  const breathSpeed = isDozing ? b.breathFreq * 0.72 : b.breathFreq;
  const rawB = 0.5 - 0.5 * Math.cos(now * breathSpeed + b.seed);
  let breath = Math.pow(rawB, 1.32) * (isDozing ? 1.45 : 1.0);

  let tailPhase = now * b.tailFreq + b.seed;
  let tailAmp = pose === 'walk' ? 0.072 : 0.044;
  // Gentle intermittent sway modulation in idle so tail pauses & flicks organically instead of metronome
  const idleTailEnv = 0.45 + 0.55 * Math.max(0, Math.sin(now * 0.65 + b.seed * 0.3));
  tailAmp *= idleTailEnv;

  let headTilt = Math.sin(now * 0.75 + b.seed) * 0.022;
  let headBobY = 0;
  let headShiftX = 0;
  let bodyLiftY = 0;
  let bellyWiggle = 0;
  let purrAmp = 0;
  let eyeMode = 'open'; // 'open' | 'doze' | 'happy'
  let eyeCloseAmt = blinkAmt;

  if (!reactKind) {
    const mp = clamp((now - b.moodStart) / Math.max(0.2, b.moodEnd - b.moodStart), 0, 1);
    const mEnv = Math.sin(mp * Math.PI);
    if (b.idleMood === 'curious') {
      headTilt += b.moodDir * 0.088 * mEnv;
      headBobY -= 0.012 * mEnv;
    } else if (b.idleMood === 'doze') {
      eyeMode = 'doze';
      eyeCloseAmt = Math.max(blinkAmt, 0.78 * smoothstep(0, 0.18, mp) * smoothstep(1, 0.82, mp));
      headBobY += 0.012 * mEnv;
      tailAmp *= 0.45;
    } else if (b.idleMood === 'lick') {
      // Rhythmic 3-stroke paw-licking head dip!
      const lickWave = Math.sin(mp * Math.PI * 6);
      const lickDip = Math.max(0, lickWave) * smoothstep(0, 0.12, mp) * smoothstep(1, 0.88, mp);
      headBobY += 0.036 * lickDip;
      headTilt += 0.095 * lickDip;
      eyeMode = 'happy';
      eyeCloseAmt = Math.max(blinkAmt, 0.88 * smoothstep(0, 0.15, mp) * smoothstep(1, 0.85, mp));
    }
  } else if (reactKind === 'eat') {
    // JOYFUL IN-PLACE EATING CHOREOGRAPHY (ZERO jarring stand-up teleport!)
    // Phase A (0..0.14): eager perk-up! Phase B (0.14..0.76): 3 cute munch-nods! Phase C (0.76..1.0): happy smile settle!
    const env = smoothstep(0, 0.08, reactP) * smoothstep(1.0, 0.84, reactP);
    eyeMode = 'happy';
    eyeCloseAmt = smoothstep(0.05, 0.15, reactP) * smoothstep(1.0, 0.82, reactP);
    tailPhase = now * 6.2 + b.seed;
    tailAmp = 0.095 * env;
    if (reactP < 0.16) {
      const p0 = reactP / 0.16;
      const hop = Math.sin(p0 * Math.PI);
      bodyLiftY = -0.045 * hop;
      headBobY = -0.025 * hop;
    } else if (reactP < 0.78) {
      const mP = (reactP - 0.16) / 0.62;
      const munch = Math.sin(mP * Math.PI * 6); // 3 crisp cute munch bobs!
      headBobY = 0.040 * Math.max(0, munch) - 0.014 * Math.max(0, -munch);
      headTilt = Math.sin(mP * Math.PI * 3) * 0.068;
      breath = Math.max(breath, 0.55 + 0.35 * Math.abs(munch));
    } else {
      const sP = (reactP - 0.78) / 0.22;
      headTilt = 0.055 * (1 - sP);
      purrAmp = 0.5 * (1 - sP);
    }
  } else if (reactKind === 'pet') {
    // BLISSFUL GROUNDED NUZZLE + PURR (works cleanly on walls, corners & ground!)
    const env = smoothstep(0, 0.10, reactP) * smoothstep(1.0, 0.82, reactP);
    eyeMode = 'happy';
    eyeCloseAmt = env;
    purrAmp = 0.9 * env;
    tailPhase = now * 4.5 + b.seed;
    tailAmp = 0.075 * env;
    headTilt = Math.sin(reactP * Math.PI * 2.5) * 0.105 * env;
    headBobY = -0.026 * Math.sin(reactP * Math.PI * 2) * env;
    headShiftX = Math.sin(reactP * Math.PI * 2) * 0.024 * env;
  } else if (reactKind === 'belly') {
    // PLAYFUL BELLY-UP SQUIRM + HAPPY SQUINT (smoothly cross-dissolved!)
    const env = smoothstep(0, 0.10, reactP) * smoothstep(1.0, 0.84, reactP);
    eyeMode = 'happy';
    eyeCloseAmt = env;
    purrAmp = 0.75 * env;
    tailPhase = now * 4.8 + b.seed;
    tailAmp = 0.095 * env;
    bellyWiggle = Math.sin(reactP * Math.PI * 5) * env;
    headTilt = Math.sin(reactP * Math.PI * 3) * 0.08 * env;
  }

  return {
    t: now,
    breath,
    tailWag: tailAmp,
    tailPhase,
    tailAmp,
    earFlickL,
    earFlickR,
    headTilt,
    headBobY,
    headShiftX,
    bodyLiftY,
    bellyWiggle,
    purrAmp,
    eyeMode,
    eyeCloseAmt,
    reactKind,
    reactP,
  };
}

// ============================================================================
// Drawing Helpers (WebGL 14x14 Mesh + Canvas 2D Strip Fallback + Crisp Vector Eyelids)
// ============================================================================
function drawWarpedSpriteToCtx(ctx, imgRec, rig, pose, fx, dx, dy, dw, dh, flipX, alpha, dpr) {
  if (!imgRec || !imgRec.loaded || alpha <= 0.01) return;
  const aspect = imgRec.img.naturalWidth / Math.max(1, imgRec.img.naturalHeight);
  const gls = initSharedWebGL();

  if (gls) {
    const tex = ensureGlTexture(gls.gl, imgRec);
    if (tex) {
      const gl = gls.gl;
      const outW = Math.min(256, Math.max(64, Math.ceil((dw + PAD_X_CSS * 2) * dpr)));
      const outH = Math.min(256, Math.max(64, Math.ceil((dh + PAD_TOP_CSS + PAD_BOT_CSS) * dpr)));
      if (gls.canvas.width !== outW || gls.canvas.height !== outH) {
        gls.canvas.width = outW;
        gls.canvas.height = outH;
      }

      const fullW = dw + PAD_X_CSS * 2;
      const fullH = dh + PAD_TOP_CSS + PAD_BOT_CSS;
      const cols = GRID_N + 1;
      const pos = gls.positions;
      let pi = 0;
      for (let r = 0; r <= GRID_N; r++) {
        const v = r / GRID_N;
        for (let c = 0; c <= GRID_N; c++) {
          const u = c / GRID_N;
          const [du, dv] = evaluateRigDisplacement(u, v, rig, pose, fx, aspect);
          const uFinal = flipX ? 1 - (u + du) : u + du;
          const vFinal = v + dv;
          const px = PAD_X_CSS + uFinal * dw;
          const py = PAD_TOP_CSS + vFinal * dh;
          // Convert CSS box coords to WebGL clip space [-1, 1]
          pos[pi++] = (px / fullW) * 2 - 1;
          pos[pi++] = 1 - (py / fullH) * 2;
        }
      }

      gl.viewport(0, 0, outW, outH);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      gl.useProgram(gls.prog);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(gls.uTex, 0);
      gl.uniform1f(gls.uAlpha, alpha);

      gl.bindBuffer(gl.ARRAY_BUFFER, gls.posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, pos, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(gls.aPos);
      gl.vertexAttribPointer(gls.aPos, 2, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, gls.uvBuf);
      gl.enableVertexAttribArray(gls.aUv);
      gl.vertexAttribPointer(gls.aUv, 2, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gls.idxBuf);
      gl.drawElements(gl.TRIANGLES, gls.indexCount, gl.UNSIGNED_SHORT, 0);

      ctx.drawImage(gls.canvas, 0, 0, outW, outH, dx - PAD_X_CSS, dy - PAD_TOP_CSS, fullW, fullH);
      return;
    }
  }

  // Graceful Canvas 2D horizontal strip fallback (still breathes & tilts cleanly if WebGL unavailable!)
  ctx.save();
  ctx.globalAlpha *= alpha;
  const strips = 16;
  const sw = imgRec.img.naturalWidth;
  const sh = imgRec.img.naturalHeight;
  for (let i = 0; i < strips; i++) {
    const v0 = i / strips;
    const v1 = (i + 1) / strips;
    const vm = (v0 + v1) * 0.5;
    const [duL, dvM] = evaluateRigDisplacement(0.25, vm, rig, pose, fx, aspect);
    const [duR] = evaluateRigDisplacement(0.75, vm, rig, pose, fx, aspect);
    const sxScale = 1 + (duR - duL) * 2;
    const shiftX = ((duL + duR) * 0.5) * dw * (flipX ? -1 : 1);
    const stripW = dw * sxScale;
    const stripH = (dh / strips) + 0.8;
    const drawY = dy + v0 * dh + dvM * dh;
    const drawX = dx + (dw - stripW) * 0.5 + shiftX;
    ctx.save();
    if (flipX) {
      ctx.translate(drawX + stripW, drawY);
      ctx.scale(-1, 1);
      ctx.drawImage(imgRec.img, 0, v0 * sh, sw, (v1 - v0) * sh, 0, 0, stripW, stripH);
    } else {
      ctx.drawImage(imgRec.img, 0, v0 * sh, sw, (v1 - v0) * sh, drawX, drawY, stripW, stripH);
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawTrackedEyelids(ctx, rig, pose, fx, dx, dy, dw, dh, flipX, alpha, aspect) {
  if (!rig || rig.cl || fx.eyeCloseAmt <= 0.04 || alpha <= 0.05) return;

  const projectPt = (u, v) => {
    const [du, dv] = evaluateRigDisplacement(u, v, rig, pose, fx, aspect);
    const uf = flipX ? 1 - (u + du) : u + du;
    const vf = v + dv;
    return [dx + uf * dw, dy + vf * dh];
  };

  const pL = projectPt(rig.yL[0], rig.yL[1]);
  const pR = projectPt(rig.yR[0], rig.yR[1]);
  // Eye baseline angle (follows tilted belly faces & live head tilt automatically!)
  const leftMost = pL[0] <= pR[0] ? pL : pR;
  const rightMost = pL[0] <= pR[0] ? pR : pL;
  const eyeAng = Math.atan2(rightMost[1] - leftMost[1], Math.max(1, rightMost[0] - leftMost[0]));

  const rBase = Math.max(2.3, rig.yr * Math.max(dw, dh) * 1.18);
  const close = clamp(fx.eyeCloseAmt, 0, 1);

  const eyes = [
    { pt: pL, fur: rig.fL || [210, 185, 155] },
    { pt: pR, fur: rig.fR || [210, 185, 155] },
  ];

  ctx.save();
  ctx.globalAlpha = alpha;
  for (const eye of eyes) {
    const [ex, ey] = eye.pt;
    const [fr, fg, fb] = eye.fur;
    const isDarkFur = fr * 0.299 + fg * 0.587 + fb * 0.114 < 85;
    const inkColor = isDarkFur ? 'rgba(214, 198, 174, 0.88)' : 'rgba(66, 44, 28, 0.90)';

    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(eyeAng);

    if (fx.eyeMode === 'doze') {
      // Soft upper eyelid drooping down partway!
      const dropH = rBase * 1.15 * close;
      ctx.fillStyle = `rgba(${fr},${fg},${fb},0.94)`;
      ctx.beginPath();
      ctx.ellipse(0, -rBase * 0.6 + dropH * 0.45, rBase * 1.15, Math.max(1.2, dropH * 0.65), 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = inkColor;
      ctx.lineWidth = Math.max(1.05, rBase * 0.34);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-rBase * 0.85, -rBase * 0.15 + dropH * 0.3);
      ctx.quadraticCurveTo(0, rBase * 0.22 + dropH * 0.2, rBase * 0.85, -rBase * 0.15 + dropH * 0.3);
      ctx.stroke();
    } else if (fx.eyeMode === 'happy') {
      // Full feathered eyelid patch + adorable upward-curved happy crescent (^ ^)
      const grad = ctx.createRadialGradient(0, 0, rBase * 0.55, 0, 0, rBase * 1.28);
      grad.addColorStop(0, `rgba(${fr},${fg},${fb},${(0.98 * close).toFixed(2)})`);
      grad.addColorStop(0.76, `rgba(${fr},${fg},${fb},${(0.92 * close).toFixed(2)})`);
      grad.addColorStop(1, `rgba(${fr},${fg},${fb},0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, rBase * 1.28, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = inkColor;
      ctx.lineWidth = Math.max(1.2, rBase * 0.38);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-rBase * 0.78, rBase * 0.18);
      ctx.quadraticCurveTo(0, -rBase * 0.62 * close, rBase * 0.78, rBase * 0.18);
      ctx.stroke();
    } else {
      // Natural cozy blink: soft feathered fur patch + gentle downward closed lash arc
      const grad = ctx.createRadialGradient(0, 0, rBase * 0.52, 0, 0, rBase * 1.24);
      grad.addColorStop(0, `rgba(${fr},${fg},${fb},${(0.97 * close).toFixed(2)})`);
      grad.addColorStop(0.75, `rgba(${fr},${fg},${fb},${(0.90 * close).toFixed(2)})`);
      grad.addColorStop(1, `rgba(${fr},${fg},${fb},0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, rBase * 1.24, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = inkColor;
      ctx.lineWidth = Math.max(1.1, rBase * 0.34);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-rBase * 0.78, -rBase * 0.08);
      ctx.quadraticCurveTo(0, rBase * 0.42 * close, rBase * 0.78, -rBase * 0.08);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawMicroParticles(ctx, b, now, rig, dx, dy, dw, dh, flipX, fx) {
  // Emit delicate tiny golden sparkle glints flanking the cheeks while happily munching (never covering the ^ ^ eyes!)
  if (fx.reactKind === 'eat' && fx.reactP > 0.18 && fx.reactP < 0.74 && now >= b.nextParticleAt) {
    b.nextParticleAt = now + 0.24;
    const mx = dx + (flipX ? 1 - rig.hc[0] : rig.hc[0]) * dw;
    const my = dy + Math.max(0.04, rig.hc[1] - 0.14) * dh;
    const side = Math.random() < 0.5 ? -1 : 1;
    b.particles.push({
      kind: 'spark',
      x: mx + side * (dw * 0.24 + Math.random() * 5),
      y: my + (Math.random() - 0.5) * 6,
      vx: side * (8 + Math.random() * 10),
      vy: -14 - Math.random() * 10,
      birth: now,
      life: 0.52,
      size: 2.2 + Math.random() * 1.1,
    });
  }
  if (!b.particles.length) return;
  for (let i = b.particles.length - 1; i >= 0; i--) {
    const p = b.particles[i];
    const age = now - p.birth;
    if (age >= p.life) {
      b.particles.splice(i, 1);
      continue;
    }
    const t = age / p.life;
    const px = p.x + p.vx * age;
    const py = p.y + p.vy * age;
    const r = p.size * (1 - t * 0.45);
    ctx.save();
    ctx.globalAlpha = Math.sin(t * Math.PI) * 0.92;
    ctx.translate(px, py);
    ctx.fillStyle = '#f5be4a';
    // Crisp tiny 4-point storybook star glint
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(0, 0, r, 0);
    ctx.quadraticCurveTo(0, 0, 0, r);
    ctx.quadraticCurveTo(0, 0, -r, 0);
    ctx.quadraticCurveTo(0, 0, 0, -r);
    ctx.fill();
    ctx.restore();
  }
}

// ============================================================================
// Active Instance Registry & Single Shared 60fps rAF Loop
// ============================================================================
const activeInstances = new Set();
let rafId = 0;

/**
 * Pre-warms the single shared WebGL context & preloads/decodes cat sprite textures during idle or Map screen,
 * guaranteeing ZERO shader-compile hitch and ZERO delayed pop-in when entering any scene!
 */
export function prewarmCatAnimator(catDefs = []) {
  try {
    const gls = initSharedWebGL();
    if (!Array.isArray(catDefs) || !catDefs.length) return;
    for (const c of catDefs) {
      if (!c?.sprites) continue;
      for (const pKey of ['sit', 'idle2', 'walk']) {
        const url = c.sprites[pKey];
        if (!url) continue;
        const rec = getLoadedSprite(url);
        if (rec?.loaded && gls) {
          ensureGlTexture(gls.gl, rec);
        } else if (rec && !rec.prewarmBound) {
          rec.prewarmBound = true;
          rec.img.addEventListener(
            'load',
            () => {
              rec.loaded = rec.img.naturalWidth > 0 && rec.img.naturalHeight > 0;
              if (rec.loaded && glState && !glState.gl.isContextLost()) {
                try {
                  ensureGlTexture(glState.gl, rec);
                } catch (_) {}
              }
            },
            { once: true }
          );
        }
      }
    }
  } catch (_) {}
}

function renderInstance(inst, now, allowPrune = true) {
  if (!inst.canvas) {
    activeInstances.delete(inst);
    return;
  }
  if (allowPrune && !inst.canvas.isConnected) {
    if (now - inst.createdAt > 0.12) {
      activeInstances.delete(inst);
    }
    return;
  }
  const b = inst.brain;
  const pose = b.curPose || inst.idlePose || 'sit';
  const catRigSet = CAT_RIG_DATA[inst.catDef.id] || {};
  const rig = catRigSet[pose] || catRigSet.sit;
  const imgRec = getLoadedSprite(inst.catDef.sprites[pose] || inst.catDef.sprites.sit);
  if (!imgRec || !imgRec.loaded) return;

  // Hide static fallback img cleanly once live canvas draws first frame!
  if (inst.fallbackImg && inst.fallbackImg.style.display !== 'none') {
    inst.fallbackImg.style.display = 'none';
  }

  // Compute exact unified visual box for current pose (or smooth interpolated box during crossfade!)
  const resolveDims = (pKey, rec) => {
    const h = inst.getPoseHeightPx ? inst.getPoseHeightPx(pKey) : inst.baseHeightPx;
    const ar = rec?.loaded ? rec.img.naturalWidth / Math.max(1, rec.img.naturalHeight) : 1;
    return { w: Math.round(h * ar), h: Math.round(h), ar };
  };

  let blendT = 1;
  let prevRec = null;
  let prevRig = null;
  if (b.prevPose && b.prevPose !== pose) {
    blendT = clamp((now - b.blendStart) / Math.max(0.08, b.blendDur), 0, 1);
    if (blendT >= 1) {
      b.prevPose = null;
    } else {
      prevRec = getLoadedSprite(inst.catDef.sprites[b.prevPose]);
      prevRig = catRigSet[b.prevPose] || rig;
    }
  }

  const curDims = resolveDims(pose, imgRec);
  const prevDims = prevRec ? resolveDims(b.prevPose, prevRec) : curDims;
  const boxW = Math.max(curDims.w, prevDims.w);
  const boxH = Math.max(curDims.h, prevDims.h);

  // Keep tight visual wrapper box synced with active pose height & width (so head-centered orbs & QA measure exact pixels!)
  if (inst.boxEl && (inst.lastBoxW !== curDims.w || inst.lastBoxH !== curDims.h)) {
    inst.lastBoxW = curDims.w;
    inst.lastBoxH = curDims.h;
    inst.boxEl.style.width = `${curDims.w}px`;
    inst.boxEl.style.height = `${curDims.h}px`;
    if (inst.wrapEl) {
      inst.wrapEl.dataset.curHeight = String(curDims.h);
      inst.wrapEl.dataset.curWidth = String(curDims.w);
    }
  }

  const fullW = boxW + PAD_X_CSS * 2;
  const fullH = boxH + PAD_TOP_CSS + PAD_BOT_CSS;
  const dpr = Math.min(2.5, window.devicePixelRatio || 2);
  const pxW = Math.ceil(fullW * dpr);
  const pxH = Math.ceil(fullH * dpr);

  if (inst.canvas.width !== pxW || inst.canvas.height !== pxH) {
    inst.canvas.width = pxW;
    inst.canvas.height = pxH;
    inst.canvas.style.width = `${fullW}px`;
    inst.canvas.style.height = `${fullH}px`;
  }
  // Anchor canvas so sprite bottom aligns pixel-for-pixel with boxEl bottom and centered horizontally!
  const leftOff = Math.round((curDims.w - fullW) / 2);
  const topOff = Math.round(curDims.h - (boxH + PAD_TOP_CSS));
  if (inst.lastLeftOff !== leftOff || inst.lastTopOff !== topOff) {
    inst.lastLeftOff = leftOff;
    inst.lastTopOff = topOff;
    inst.canvas.style.left = `${leftOff}px`;
    inst.canvas.style.top = `${topOff}px`;
  }

  const ctx = inst.ctx;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, fullW, fullH);

  const fx = stepBrainEffects(b, now, pose, rig);
  const curFlip = pose === 'walk' ? inst.cx > 220 : inst.idleFlip;

  // Draw smoothly fading previous pose underneath during belly crossfade!
  if (prevRec && prevRec.loaded && blendT < 1) {
    const easeOut = 1 - smoothstep(0, 1, blendT);
    const pDx = PAD_X_CSS + (boxW - prevDims.w) * 0.5;
    const pDy = PAD_TOP_CSS + (boxH - prevDims.h);
    const prevFlip = b.prevPose === 'walk' ? inst.cx > 220 : inst.idleFlip;
    drawWarpedSpriteToCtx(ctx, prevRec, prevRig, b.prevPose, fx, pDx, pDy, prevDims.w, prevDims.h, prevFlip, easeOut, dpr);
  }

  const curAlpha = blendT < 1 ? smoothstep(0, 1, blendT) : 1;
  const cDx = PAD_X_CSS + (boxW - curDims.w) * 0.5;
  const cDy = PAD_TOP_CSS + (boxH - curDims.h);
  drawWarpedSpriteToCtx(ctx, imgRec, rig, pose, fx, cDx, cDy, curDims.w, curDims.h, curFlip, curAlpha, dpr);
  drawTrackedEyelids(ctx, rig, pose, fx, cDx, cDy, curDims.w, curDims.h, curFlip, curAlpha, curDims.ar);
  drawMicroParticles(ctx, b, now, rig, cDx, cDy, curDims.w, curDims.h, curFlip, fx);

  // Sync semantic pose class & exact live flip onto wrapEl when pose changes!
  if (inst.wrapEl && (inst.lastSyncedPose !== pose || inst.lastSyncedFlip !== curFlip)) {
    inst.lastSyncedPose = pose;
    inst.lastSyncedFlip = curFlip;
    inst.wrapEl.dataset.curPose = pose;
    inst.wrapEl.dataset.curFlip = curFlip ? '1' : '0';
    inst.wrapEl.classList.remove('pose-sit', 'pose-idle2', 'pose-walk', 'pose-belly');
    inst.wrapEl.classList.add(`pose-${pose}`);
  }
}

function tickAllCats() {
  rafId = 0;
  if (typeof document !== 'undefined' && document.hidden) return;
  if (activeInstances.size === 0) return;
  const now = performance.now() / 1000;
  for (const inst of [...activeInstances]) {
    renderInstance(inst, now);
  }
  if (activeInstances.size > 0) {
    rafId = requestAnimationFrame(tickAllCats);
  }
}

function ensureLoopRunning() {
  if (!rafId && activeInstances.size > 0) {
    rafId = requestAnimationFrame(tickAllCats);
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && activeInstances.size > 0) {
      ensureLoopRunning();
    }
  });
}

/**
 * Attaches the live 60fps procedural cat animator to a mounted `.scene-cat-wrap` element.
 */
export function mountLivingCatCanvas({
  wrapEl,
  boxEl,
  fallbackImg,
  catDef,
  idlePose,
  idleFlip,
  hasGift = false,
  cx,
  baseHeightPx,
  getPoseHeightPx,
}) {
  if (!wrapEl || !boxEl || !catDef) return null;
  // Prune any disconnected previous instances or duplicate catId
  for (const old of [...activeInstances]) {
    if (old.catDef.id === catDef.id || (!old.canvas?.isConnected && performance.now() / 1000 - old.createdAt > 0.08)) {
      activeInstances.delete(old);
    }
  }

  const effectiveIdlePose = hasGift ? 'sit' : idlePose || 'sit';
  const brain = getOrCreateBrain(catDef.id, effectiveIdlePose);
  // If carrying a courtyard gift or no active reaction is playing, lock pose cleanly to scene's effectiveIdlePose
  if (hasGift || !brain.reaction) {
    if (hasGift) brain.reaction = null;
    brain.curPose = effectiveIdlePose;
    brain.prevPose = null;
  }

  // Preload all 4 poses quietly so belly roll crossfade never stalls
  getLoadedSprite(catDef.sprites[effectiveIdlePose]);
  getLoadedSprite(catDef.sprites.belly);

  const canvas = document.createElement('canvas');
  canvas.className = 'scene-cat-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  boxEl.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const inst = {
    wrapEl,
    boxEl,
    fallbackImg,
    canvas,
    ctx,
    catDef,
    brain,
    idlePose: effectiveIdlePose,
    idleFlip: !!idleFlip,
    cx: Number(cx || 207),
    baseHeightPx: Number(baseHeightPx || 50),
    getPoseHeightPx,
    createdAt: performance.now() / 1000,
    lastBoxW: 0,
    lastBoxH: 0,
    lastLeftOff: null,
    lastTopOff: null,
    lastSyncedPose: brain.curPose,
  };

  activeInstances.add(inst);
  // Paint frame 0 synchronously if already connected & decoded; otherwise first rAF paints immediately!
  renderInstance(inst, inst.createdAt, false);
  ensureLoopRunning();
  return inst;
}
