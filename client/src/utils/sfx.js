// Zero-dependency Web Audio API engine: tactile mechanical SFX + 122 BPM D-minor synth soundtrack

let audioCtx = null;
let noiseBuffer = null;
let sfxEnabled = true;
let bgmEnabled = true;

let musicMasterGain = null;
let seqTimerId = null;
let isMusicRunning = false;
let nextNoteTime = 0;
let currentStep = 0;
let lastHoverClickAt = 0;

const BPM = 122;
const STEP_SEC = 60 / BPM / 4; // 16th note
const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD_SEC = 0.12;
const BGM_VOLUME = 0.16;

// 2-bar (32-step) driving D-minor arpeggio ("End of Line" / Tron-inspired)
const ARP_NOTES = [
  146.83, 220.0, 293.66, 349.23, 220.0, 293.66, 392.0, 349.23,
  146.83, 220.0, 293.66, 349.23, 261.63, 293.66, 349.23, 440.0,
  116.54, 174.61, 233.08, 293.66, 174.61, 233.08, 349.23, 293.66,
  130.81, 196.0, 261.63, 329.63, 220.0, 261.63, 329.63, 392.0,
];

// Pulsing octave sub-bass across 32 steps
const BASS_NOTES = [
  73.42, 146.83, 73.42, 73.42, 73.42, 146.83, 73.42, 110.0,
  73.42, 146.83, 73.42, 73.42, 87.31, 146.83, 82.41, 110.0,
  58.27, 116.54, 58.27, 58.27, 58.27, 116.54, 58.27, 87.31,
  65.41, 130.81, 65.41, 65.41, 55.0, 110.0, 65.41, 110.0,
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
 * Crisp mechanical keyboard switch click (~22ms filtered transient + dual bandpass 2400Hz & 4800Hz)
 */
export function playKeyClick({ soft = false } = {}) {
  if (!sfxEnabled) return;
  const ctx = getContext();
  if (!ctx || ctx.state === "suspended") return;

  const now = ctx.currentTime;
  const vol = soft ? 0.055 : 0.14;

  // Filtered noise transient through 2400Hz and 4800Hz high-Q bandpass filters
  const src1 = ctx.createBufferSource();
  src1.buffer = getNoiseBuffer(ctx);
  const bp1 = ctx.createBiquadFilter();
  bp1.type = "bandpass";
  bp1.frequency.setValueAtTime(2400 + Math.random() * 180, now);
  bp1.Q.setValueAtTime(6.5, now);

  const g1 = ctx.createGain();
  g1.gain.setValueAtTime(vol, now);
  g1.gain.exponentialRampToValueAtTime(0.0008, now + 0.022);

  src1.connect(bp1);
  bp1.connect(g1);
  g1.connect(ctx.destination);
  src1.start(now);
  src1.stop(now + 0.024);

  const src2 = ctx.createBufferSource();
  src2.buffer = getNoiseBuffer(ctx);
  const bp2 = ctx.createBiquadFilter();
  bp2.type = "bandpass";
  bp2.frequency.setValueAtTime(4800 + Math.random() * 260, now);
  bp2.Q.setValueAtTime(8, now);

  const g2 = ctx.createGain();
  g2.gain.setValueAtTime(vol * 0.7, now);
  g2.gain.exponentialRampToValueAtTime(0.0008, now + 0.016);

  src2.connect(bp2);
  bp2.connect(g2);
  g2.connect(ctx.destination);
  src2.start(now);
  src2.stop(now + 0.018);

  // Subtle mechanical bottom-out thock
  const thock = ctx.createOscillator();
  thock.type = "triangle";
  thock.frequency.setValueAtTime(210, now);
  thock.frequency.exponentialRampToValueAtTime(82, now + 0.018);
  const tg = ctx.createGain();
  tg.gain.setValueAtTime(vol * 0.45, now);
  tg.gain.exponentialRampToValueAtTime(0.0008, now + 0.02);
  thock.connect(tg);
  tg.connect(ctx.destination);
  thock.start(now);
  thock.stop(now + 0.022);
}

export function playHoverClick() {
  const nowMs = performance.now();
  if (nowMs - lastHoverClickAt < 75) return;
  lastHoverClickAt = nowMs;
  playKeyClick({ soft: true });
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
    gain.gain.linearRampToValueAtTime(0.14, start + 0.01);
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
  osc.frequency.setValueAtTime(1480, now);
  osc.frequency.exponentialRampToValueAtTime(920, now + 0.028);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.075, now);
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

  [116, 123].forEach((startFreq) => {
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.34);

    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(720, now);
    lp.frequency.exponentialRampToValueAtTime(160, now + 0.34);
    lp.Q.setValueAtTime(5.5, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    osc.connect(lp);
    lp.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.38);
  });

  // Short glitch static burst
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.setValueAtTime(950, now);
  bp.Q.setValueAtTime(2.5, now);
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.09, now);
  ng.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
  noise.connect(bp);
  bp.connect(ng);
  ng.connect(ctx.destination);
  noise.start(now);
  noise.stop(now + 0.15);
}

// --- Procedural 122 BPM Synth Sequencer ---

function scheduleStep(ctx, step, time) {
  if (!musicMasterGain) return;

  // 1. Driving D-minor sawtooth arpeggio with slow LFO filter sweep
  const arpFreq = ARP_NOTES[step % ARP_NOTES.length];
  const arpOsc = ctx.createOscillator();
  arpOsc.type = "sawtooth";
  arpOsc.frequency.setValueAtTime(arpFreq, time);

  const lfoPhase = Math.sin(time * 0.18 * Math.PI * 2);
  const cutoff = 620 + (lfoPhase * 0.5 + 0.5) * 1450;

  const arpFilter = ctx.createBiquadFilter();
  arpFilter.type = "lowpass";
  arpFilter.frequency.setValueAtTime(cutoff, time);
  arpFilter.frequency.exponentialRampToValueAtTime(Math.max(260, cutoff * 0.45), time + STEP_SEC * 0.9);
  arpFilter.Q.setValueAtTime(4.8, time);

  const arpGain = ctx.createGain();
  arpGain.gain.setValueAtTime(0.001, time);
  arpGain.gain.linearRampToValueAtTime(0.28, time + 0.008);
  arpGain.gain.exponentialRampToValueAtTime(0.001, time + STEP_SEC * 0.92);

  arpOsc.connect(arpFilter);
  arpFilter.connect(arpGain);
  arpGain.connect(musicMasterGain);
  arpOsc.start(time);
  arpOsc.stop(time + STEP_SEC);

  // 2. Pulsing octave sub-bass
  const bassFreq = BASS_NOTES[step % BASS_NOTES.length];
  const bassOsc = ctx.createOscillator();
  bassOsc.type = "sawtooth";
  bassOsc.frequency.setValueAtTime(bassFreq, time);

  const bassFilter = ctx.createBiquadFilter();
  bassFilter.type = "lowpass";
  bassFilter.frequency.setValueAtTime(280, time);
  bassFilter.Q.setValueAtTime(2.2, time);

  const bassGain = ctx.createGain();
  const isAccent = step % 4 === 0 || step % 4 === 2;
  bassGain.gain.setValueAtTime(0.001, time);
  bassGain.gain.linearRampToValueAtTime(isAccent ? 0.36 : 0.2, time + 0.008);
  bassGain.gain.exponentialRampToValueAtTime(0.001, time + STEP_SEC * 0.85);

  bassOsc.connect(bassFilter);
  bassFilter.connect(bassGain);
  bassGain.connect(musicMasterGain);
  bassOsc.start(time);
  bassOsc.stop(time + STEP_SEC);

  // 3. Punchy 4-on-the-floor kick drum (steps 0, 4, 8, 12)
  if (step % 4 === 0) {
    const kick = ctx.createOscillator();
    kick.type = "sine";
    kick.frequency.setValueAtTime(142, time);
    kick.frequency.exponentialRampToValueAtTime(42, time + 0.095);

    const kg = ctx.createGain();
    kg.gain.setValueAtTime(0.85, time);
    kg.gain.exponentialRampToValueAtTime(0.001, time + 0.14);

    kick.connect(kg);
    kg.connect(musicMasterGain);
    kick.start(time);
    kick.stop(time + 0.15);
  }

  // 4. Tight filtered noise hi-hats on off-beats (+ subtle ghost 16ths)
  const isOffbeatHat = step % 4 === 2;
  const isGhostHat = step % 8 === 7;
  if (isOffbeatHat || isGhostHat) {
    const hat = ctx.createBufferSource();
    hat.buffer = getNoiseBuffer(ctx);

    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.setValueAtTime(7600, time);

    const hg = ctx.createGain();
    hg.gain.setValueAtTime(isOffbeatHat ? 0.22 : 0.09, time);
    hg.gain.exponentialRampToValueAtTime(0.001, time + (isOffbeatHat ? 0.055 : 0.028));

    hat.connect(hp);
    hp.connect(hg);
    hg.connect(musicMasterGain);
    hat.start(time);
    hat.stop(time + 0.065);
  }
}

export function startMusic() {
  if (!bgmEnabled || isMusicRunning) return;
  const ctx = getContext();
  if (!ctx) return;
  unlockAudio();

  if (!musicMasterGain) {
    musicMasterGain = ctx.createGain();
    musicMasterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    musicMasterGain.connect(ctx.destination);
  }

  const now = ctx.currentTime;
  musicMasterGain.gain.cancelScheduledValues(now);
  musicMasterGain.gain.setTargetAtTime(BGM_VOLUME, now, 0.12);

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
