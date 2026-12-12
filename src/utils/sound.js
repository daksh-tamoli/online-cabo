// Lightweight Web Audio API sound effects (no external files required)

let audioCtx = null;
let muted = false;

export function setMuted(val) {
  muted = val;
}

export function isMuted() {
  return muted;
}

function getCtx() {
  if (muted || typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq, duration = 0.09, type = 'sine', gainVal = 0.07, delay = 0) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(gainVal, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration);
}

export function playCardFlip() {
  playTone(520, 0.06, 'triangle', 0.06);
  playTone(760, 0.06, 'triangle', 0.04, 0.03);
}

export function playYourTurn() {
  playTone(587.33, 0.1, 'sine', 0.06);
  playTone(880, 0.14, 'sine', 0.06, 0.09);
}

export function playPower() {
  playTone(659.25, 0.09, 'triangle', 0.06);
  playTone(987.77, 0.15, 'triangle', 0.06, 0.08);
}

export function playCabo() {
  playTone(440, 0.14, 'sawtooth', 0.06);
  playTone(554.37, 0.14, 'sawtooth', 0.06, 0.12);
  playTone(659.25, 0.28, 'sawtooth', 0.07, 0.24);
}

export function playPenalty() {
  playTone(220, 0.15, 'sawtooth', 0.06);
  playTone(175, 0.22, 'sawtooth', 0.06, 0.12);
}
