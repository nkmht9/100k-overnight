// Zero-dependency Web Audio API engine: creamy mechanical "thock" SFX + 126 BPM heavy cyberpunk BGM

let audioCtx = null;
let noiseBuffer = null;
let warmCurve = null;
let sfxEnabled = true;
let bgmEnabled = true;

let musicMasterGain = null;
let musicCompressor = null;
let musicToneFilter = null;
let seqTimerId = null;
let isMusicRunning = false;
let nextNoteTime = 0;
let currentStep = 0;
let lastThockMs = 0;
let lastHoverClickAt = 0;

const BPM = 126;
const STEP_SEC = 60 / BPM / 4; // 16th note (~0.119s)
const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD_SEC = 0.12;
const BGM_VOLUME = 0.18;

// 2-bar (32-step) dark cyberpunk synth lead/arp in D minor (Dm -> Bb -> C -> A)
const CYBER_ARP = [
  146.83, 174.61, 220.0, 293.66, 261.63, 220.0, 174.61, 220.0,
  146.83, 174.61, 220.0, 349.23, 329.63, 293.66, 220.0, 174.61,
  116.54, 146.83, 174.61, 233.08, 220.0, 174.61, 146.83, 174.61,
  130.81, 164.81, 196.0, 261.63, 220.0, 277.18, 329.63, 220.0,
];

// Growling D-minor octave/fifth cyberpunk sub-bassline
const CYBER_BASS = [
  36.71, 73.42, 73.42, 36.71, 36.71, 73.42, 87.31, 73.42,
  36.71, 73.42, 73.42, 36.71, 43.65, 87.31, 41.2, 82.41,
  29.14, 58.27, 58.27, 29.14, 29.14, 58.27, 73.42, 58.27,
  32.7, 65.41, 65.41, 32.7, 27.5, 55.0, 69.3, 55.0,
];

function getContext() {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    audioCtx = new AudioCtor();
  }
  return audioCtx;
}

function getNoiseBuffer(ctx) {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer;
  const length = Math.floor(ctx.sampleRate * 0.25);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buffer;
  return buffer;
}

function getWarmCurve() {
  if (warmCurve) return warmCurve;
  const samples = 256;
  const curve = new Float32Array(samples);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = Math.tanh(x * 2.2);
  }
  warmCurve = curve;
  return curve;
}

export function unlockAudio() {
  const ctx = getContext();
  if (!ctx) return;
  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }
}

export function setSfxEnabled(enabled) {
  sfxEnabled = Boolean(enabled);
}

export function setBgmEnabled(enabled) {
  bgmEnabled = Boolean(enabled);
  const ctx = getContext();
  if (musicMasterGain && ctx) {
    const now = ctx.currentTime;
    musicMasterGain.gain.cancelScheduledValues(now);
    musicMasterGain.gain.setTargetAtTime(bgmEnabled ? BGM_VOLUME : 0.0001, now, 0.04);
  }
  if (bgmEnabled && !isMusicRunning) {
    startMusic();
  } else if (!bgmEnabled && isMusicRunning) {
    stopMusic();
  }
}

export function getAudioState() {
  return { sfxEnabled, bgmEnabled, isMusicRunning };
}

/**
 * Deep, creamy mechanical "thock" click:
 * - Sine/triangle body pitch drop 210Hz -> 68Hz over 40ms
 * - Short low-pass filtered noise transient around 850Hz for 16ms
 */
export function playThockClick({ soft = false, bypassGuard = false } = {}) {
  if (!sfxEnabled) return;
  const nowMs = performance.now();
  if (!bypassGuard && !soft && nowMs - lastThockMs < 55) return;
  if (!soft) lastThockMs = nowMs;

  const ctx = getContext();
  if (!ctx) return;
  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
    return;
  }

  const now = ctx.currentTime;
  const scale = soft ? 0.45 : 1.0;

  // 1. Warm low-mid keycap body thump (210Hz -> 68Hz over 40ms)
  const body = ctx.createOscillator();
  body.type = "triangle";
  body.frequency.setValueAtTime(210 + (Math.random() * 14 - 7), now);
  body.frequency.exponentialRampToValueAtTime(68, now + 0.04);

  const bodyLp = ctx.createBiquadFilter();
  bodyLp.type = "lowpass";
  bodyLp.frequency.setValueAtTime(620, now);

  const bodyGain = ctx.createGain();
  bodyGain.gain.setValueAtTime(0.001, now);
  bodyGain.gain.linearRampToValueAtTime(0.22 * scale, now + 0.003);
  bodyGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.044);

  body.connect(bodyLp);
  bodyLp.connect(bodyGain);
  bodyGain.connect(ctx.destination);
  body.start(now);
  body.stop(now + 0.046);

  // 2. Creamy low-pass switch transient around 850Hz (16ms)
  const transient = ctx.createBufferSource();
  transient.buffer = getNoiseBuffer(ctx);

  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(850 + (Math.random() * 90 - 45), now);
  lp.Q.setValueAtTime(1.8, now);

  const transGain = ctx.createGain();
  transGain.gain.setValueAtTime(0.15 * scale, now);
  transGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.016);

  transient.connect(lp);
  lp.connect(transGain);
  transGain.connect(ctx.destination);
  transient.start(now);
  transient.stop(now + 0.018);
}

// Keep playKeyClick routed to the creamy thock so typing & UI buttons match seamlessly
export function playKeyClick(opts = {}) {
  playThockClick(opts);
}

export function playHoverClick() {
  const nowMs = performance.now();
  if (nowMs - lastHoverClickAt < 85) return;
  lastHoverClickAt = nowMs;
  playThockClick({ soft: true, bypassGuard: true });
}

/**
 * Attach global pointerdown listener so every mouse click across the page triggers a crisp thock
 */
export function attachGlobalThockListener() {
  if (typeof window === "undefined") return () => {};
  const onPointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    unlockAudio();
    playThockClick();
  };
  window.addEventListener("pointerdown", onPointerDown, { passive: true });
  return () => window.removeEventListener("pointerdown", onPointerDown);
}

/**
 * Sharp dual-tone tactical dispatch alert when a new crisis spawns
 */
export function playCrisisPing() {
  if (!sfxEnabled) return;
  const ctx = getContext();
  if (!ctx || ctx.state === "suspended") return;

  const now = ctx.currentTime;
  const freqs = [880, 1318.51];
  freqs.forEach((freq, idx) => {
    const start = now + idx * 0.09;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, start);

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(freq * 1.15, start);
    filter.Q.setValueAtTime(2.5, start);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(0.13, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.14);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.15);
  });
}

/**
 * Crisp low-volume relay tick during final 5 seconds of crisis countdown
 */
export function playCountdownTick() {
  if (!sfxEnabled) return;
  const ctx = getContext();
  if (!ctx || ctx.state === "suspended") return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(1280, now);
  osc.frequency.exponentialRampToValueAtTime(760, now + 0.028);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.07, now);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.032);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.035);
}

/**
 * Satisfying ascending cyber-tech chime when a crisis is resolved
 */
export function playResolve() {
  if (!sfxEnabled) return;
  const ctx = getContext();
  if (!ctx || ctx.state === "suspended") return;

  const now = ctx.currentTime;
  const notes = [587.33, 739.99, 880.0, 1174.66]; // D5 F#5 A5 D6
  notes.forEach((freq, idx) => {
    const t = now + idx * 0.055;
    const osc = ctx.createOscillator();
    osc.type = idx % 2 === 0 ? "triangle" : "sine";
    osc.frequency.setValueAtTime(freq, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.11, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.25);
  });
}

/**
 * Gritty low-pass glitch buzz/alarm when a crisis times out
 */
export function playMiss() {
  if (!sfxEnabled) return;
  const ctx = getContext();
  if (!ctx || ctx.state === "suspended") return;

  const now = ctx.currentTime;

  [114, 121].forEach((startFreq) => {
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(54, now + 0.36);

    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(680, now);
    lp.frequency.exponentialRampToValueAtTime(150, now + 0.36);
    lp.Q.setValueAtTime(5.0, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    osc.connect(lp);
    lp.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
  });
}

/**
 * Crisp high-tech chirp when a 3.8s Flash QTE pops
 */
export function playQteAlert() {
  if (!sfxEnabled) return;
  const ctx = getContext();
  if (!ctx || ctx.state === "suspended") return;

  const now = ctx.currentTime;
  [1046.5, 1567.98].forEach((freq, idx) => {
    const t = now + idx * 0.045;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, t);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.11, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.095);

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.1);
  });
}

/**
 * Sleek rising synth sweep during the 1.2s time-skip fast-forward
 */
export function playFastForward() {
  if (!sfxEnabled) return;
  const ctx = getContext();
  if (!ctx || ctx.state === "suspended") return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(160, now);
  osc.frequency.exponentialRampToValueAtTime(640, now + 0.9);

  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(420, now);
  lp.frequency.exponentialRampToValueAtTime(2600, now + 0.85);
  lp.Q.setValueAtTime(3.2, now);

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.001, now);
  g.gain.linearRampToValueAtTime(0.09, now + 0.18);
  g.gain.exponentialRampToValueAtTime(0.001, now + 1.05);

  osc.connect(lp);
  lp.connect(g);
  g.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 1.08);
}

// --- Heavy 126 BPM Cyberpunk / Industrial Synthwave Sequencer ---

function ensureMusicChain(ctx) {
  if (musicMasterGain && musicToneFilter && musicCompressor) return;

  musicToneFilter = ctx.createBiquadFilter();
  musicToneFilter.type = "lowpass";
  musicToneFilter.frequency.setValueAtTime(3800, ctx.currentTime);
  musicToneFilter.Q.setValueAtTime(0.7, ctx.currentTime);

  musicCompressor = ctx.createDynamicsCompressor();
  musicCompressor.threshold.setValueAtTime(-16, ctx.currentTime);
  musicCompressor.knee.setValueAtTime(12, ctx.currentTime);
  musicCompressor.ratio.setValueAtTime(4.5, ctx.currentTime);
  musicCompressor.attack.setValueAtTime(0.005, ctx.currentTime);
  musicCompressor.release.setValueAtTime(0.14, ctx.currentTime);

  musicMasterGain = ctx.createGain();
  musicMasterGain.gain.setValueAtTime(0.0001, ctx.currentTime);

  musicToneFilter.connect(musicCompressor);
  musicCompressor.connect(musicMasterGain);
  musicMasterGain.connect(ctx.destination);
}

function scheduleStep(ctx, step, time) {
  if (!musicToneFilter) return;

  const isKickStep = step % 4 === 0 || step === 30;
  const isSnareStep = step % 8 === 4;

  // 1. Heavy punchy sub-kick (135Hz -> 38Hz with gentle waveshaper warmth)
  if (isKickStep) {
    const kick = ctx.createOscillator();
    kick.type = "sine";
    kick.frequency.setValueAtTime(135, time);
    kick.frequency.exponentialRampToValueAtTime(38, time + 0.11);

    const shaper = ctx.createWaveShaper();
    shaper.curve = getWarmCurve();

    const kg = ctx.createGain();
    const vel = step === 30 ? 0.6 : 0.95;
    kg.gain.setValueAtTime(vel, time);
    kg.gain.exponentialRampToValueAtTime(0.001, time + 0.17);

    kick.connect(shaper);
    shaper.connect(kg);
    kg.connect(musicToneFilter);
    kick.start(time);
    kick.stop(time + 0.18);
  }

  // 2. Crisp tight industrial snare/clap on beats 2 & 4
  if (isSnareStep) {
    const noise = ctx.createBufferSource();
    noise.buffer = getNoiseBuffer(ctx);

    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(1350, time);
    bp.Q.setValueAtTime(1.1, time);

    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.38, time);
    ng.gain.exponentialRampToValueAtTime(0.001, time + 0.12);

    noise.connect(bp);
    bp.connect(ng);
    ng.connect(musicToneFilter);
    noise.start(time);
    noise.stop(time + 0.13);

    const body = ctx.createOscillator();
    body.type = "triangle";
    body.frequency.setValueAtTime(195, time);
    body.frequency.exponentialRampToValueAtTime(98, time + 0.065);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.32, time);
    bg.gain.exponentialRampToValueAtTime(0.001, time + 0.075);
    body.connect(bg);
    bg.connect(musicToneFilter);
    body.start(time);
    body.stop(time + 0.08);
  }

  // 3. Pulsing 16th-note closed hi-hats (accented on off-beats)
  {
    const hat = ctx.createBufferSource();
    hat.buffer = getNoiseBuffer(ctx);

    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.setValueAtTime(6400, time);

    const isOffbeat = step % 4 === 2;
    const hatVel = isOffbeat ? 0.19 : step % 2 === 1 ? 0.075 : 0.045;
    const hatDecay = isOffbeat ? 0.052 : 0.026;

    const hg = ctx.createGain();
    hg.gain.setValueAtTime(hatVel, time);
    hg.gain.exponentialRampToValueAtTime(0.001, time + hatDecay);

    hat.connect(hp);
    hp.connect(hg);
    hg.connect(musicToneFilter);
    hat.start(time);
    hat.stop(time + hatDecay + 0.01);
  }

  // 4. Growling detuned sawtooth/square D-minor sub-bass with sidechain-style ducking
  {
    const bassFreq = CYBER_BASS[step % CYBER_BASS.length];
    const osc1 = ctx.createOscillator();
    osc1.type = "sawtooth";
    osc1.frequency.setValueAtTime(bassFreq, time);
    osc1.detune.setValueAtTime(-8, time);

    const osc2 = ctx.createOscillator();
    osc2.type = "square";
    osc2.frequency.setValueAtTime(bassFreq, time);
    osc2.detune.setValueAtTime(8, time);

    const bassLp = ctx.createBiquadFilter();
    bassLp.type = "lowpass";
    bassLp.frequency.setValueAtTime(isKickStep ? 210 : 390, time);
    bassLp.Q.setValueAtTime(3.2, time);

    // Sidechain pump: duck under kick, swell hard on off-steps
    const sidechainPeak = isKickStep ? 0.11 : step % 4 === 2 ? 0.46 : 0.36;
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.001, time);
    bg.gain.linearRampToValueAtTime(sidechainPeak, time + (isKickStep ? 0.035 : 0.01));
    bg.gain.exponentialRampToValueAtTime(0.001, time + STEP_SEC * 0.94);

    osc1.connect(bassLp);
    osc2.connect(bassLp);
    bassLp.connect(bg);
    bg.connect(musicToneFilter);
    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + STEP_SEC);
    osc2.stop(time + STEP_SEC);
  }

  // 5. High-energy resonant cyberpunk synth lead/arp with slow LFO filter sweep & sidechain
  {
    const arpFreq = CYBER_ARP[step % CYBER_ARP.length];
    const lead1 = ctx.createOscillator();
    lead1.type = "sawtooth";
    lead1.frequency.setValueAtTime(arpFreq, time);
    lead1.detune.setValueAtTime(-6, time);

    const lead2 = ctx.createOscillator();
    lead2.type = "sawtooth";
    lead2.frequency.setValueAtTime(arpFreq, time);
    lead2.detune.setValueAtTime(6, time);

    const lfo = Math.sin(time * 0.16 * Math.PI * 2) * 0.5 + 0.5;
    const cutoff = 540 + lfo * 1450;

    const arpLp = ctx.createBiquadFilter();
    arpLp.type = "lowpass";
    arpLp.frequency.setValueAtTime(cutoff, time);
    arpLp.frequency.exponentialRampToValueAtTime(Math.max(280, cutoff * 0.42), time + STEP_SEC * 0.92);
    arpLp.Q.setValueAtTime(3.8, time);

    const arpPeak = isKickStep ? 0.12 : 0.24;
    const ag = ctx.createGain();
    ag.gain.setValueAtTime(0.001, time);
    ag.gain.linearRampToValueAtTime(arpPeak, time + 0.01);
    ag.gain.exponentialRampToValueAtTime(0.001, time + STEP_SEC * 0.9);

    lead1.connect(arpLp);
    lead2.connect(arpLp);
    arpLp.connect(ag);
    ag.connect(musicToneFilter);
    lead1.start(time);
    lead2.start(time);
    lead1.stop(time + STEP_SEC);
    lead2.stop(time + STEP_SEC);
  }
}

export function startMusic() {
  if (!bgmEnabled || isMusicRunning) return;
  const ctx = getContext();
  if (!ctx) return;
  unlockAudio();
  ensureMusicChain(ctx);

  const now = ctx.currentTime;
  musicMasterGain.gain.cancelScheduledValues(now);
  musicMasterGain.gain.setTargetAtTime(BGM_VOLUME, now, 0.14);

  isMusicRunning = true;
  currentStep = 0;
  nextNoteTime = now + 0.05;

  seqTimerId = setInterval(() => {
    if (!isMusicRunning || !audioCtx || audioCtx.state === "suspended") return;
    while (nextNoteTime < audioCtx.currentTime + SCHEDULE_AHEAD_SEC) {
      scheduleStep(audioCtx, currentStep, nextNoteTime);
      nextNoteTime += STEP_SEC;
      currentStep = (currentStep + 1) % 32;
    }
  }, LOOKAHEAD_MS);
}

export function stopMusic() {
  if (seqTimerId) {
    clearInterval(seqTimerId);
    seqTimerId = null;
  }
  isMusicRunning = false;
  if (musicMasterGain && audioCtx) {
    const now = audioCtx.currentTime;
    musicMasterGain.gain.cancelScheduledValues(now);
    musicMasterGain.gain.setTargetAtTime(0.0001, now, 0.05);
  }
}
