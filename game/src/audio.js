// Letterloom sound: tiny synthesized WebAudio blips for selecting tiles,
// weaving a word, a mistake, and levelling up. No audio files, no network;
// everything is an oscillator the browser makes on the spot.

let context = null;
let muted = false;

function audioContext() {
  if (!context) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    context = new AC();
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

function tone(freq, start, duration, type = 'sine', gainValue = 0.08) {
  const ctx = audioContext();
  if (!ctx || muted) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(gainValue, ctx.currentTime + start);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(ctx.currentTime + start);
  osc.stop(ctx.currentTime + start + duration);
}

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

// Selecting a tile climbs a pentatonic ladder with the word's length, so a
// long word literally sounds like it is rising.
export function playSelect(length) {
  const scale = [262, 294, 330, 392, 440, 523, 587, 659];
  tone(scale[Math.min(length - 1, scale.length - 1)], 0, 0.12, 'triangle');
}

export function playWeave(chain) {
  tone(523, 0, 0.12, 'triangle');
  tone(659, 0.07, 0.12, 'triangle');
  tone(784, 0.14, 0.18, 'triangle');
  if (chain > 1) tone(1047, 0.21, 0.22, 'triangle');
}

export function playThread() {
  tone(880, 0, 0.1, 'sine');
  tone(1175, 0.08, 0.16, 'sine');
}

export function playError() {
  tone(196, 0, 0.16, 'sawtooth', 0.04);
}

export function playLevelUp() {
  [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.2, 'triangle'));
}

export function playTick() {
  tone(880, 0, 0.05, 'square', 0.02);
}
