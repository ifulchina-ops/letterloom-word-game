// Tiny synthesized sound effects. No audio files: every blip is an
// oscillator envelope, so the game stays fully offline.

let ctx = null;
let muted = false;

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, dur, type = "sine", gain = 0.08, when = 0) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur);
}

export function soundSelect() {
  tone(620, 0.07, "triangle", 0.05);
}

export function soundCast(crit) {
  tone(330, 0.12, "triangle", 0.09);
  tone(495, 0.14, "triangle", 0.09, 0.07);
  if (crit) {
    tone(880, 0.2, "sawtooth", 0.07, 0.14);
    tone(1320, 0.24, "triangle", 0.08, 0.2);
  }
}

export function soundFizzle() {
  tone(220, 0.18, "sawtooth", 0.06);
  tone(147, 0.24, "sawtooth", 0.05, 0.1);
}

export function soundHurt() {
  tone(196, 0.16, "square", 0.05);
}

export function soundEnd(win) {
  const notes = win ? [523, 659, 784, 1047] : [392, 330, 262, 196];
  notes.forEach((freq, i) => tone(freq, 0.22, "triangle", 0.09, i * 0.13));
}

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}
