// Synthesised sound only: dripping water, a lantern's tick, a gate's groan.
let ctx = null;
let muted = false;

export function ensureAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === "suspended") ctx.resume();
  return ctx;
}
export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }

function tone(freq, dur, type, gain, slideTo) {
  if (muted || !ensureAudio()) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

export const sfx = {
  step() { tone(190 + Math.random() * 40, 0.05, "sine", 0.012); },
  chalk() { tone(880, 0.07, "triangle", 0.03, 620); },
  gem() { tone(1245, 0.16, "sine", 0.05); setTimeout(() => tone(1865, 0.22, "sine", 0.04), 70); },
  key() { tone(659, 0.14, "triangle", 0.06); setTimeout(() => tone(988, 0.26, "triangle", 0.06), 110); },
  gate() { tone(98, 0.7, "sawtooth", 0.05, 65); tone(147, 0.7, "triangle", 0.04, 98); },
  caught() { tone(392, 0.3, "square", 0.045, 196); },
  bump() { tone(120, 0.06, "sine", 0.025, 90); },
  win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.4, "triangle", 0.06), i * 140)); },
  drip() { tone(1560, 0.09, "sine", 0.014, 740); },
};
