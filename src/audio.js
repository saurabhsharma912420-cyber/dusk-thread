// Short tones from WebAudio. Nothing is loaded from the network.
// Output stays silent while YouTube reports audio off, and while the game is paused.

let ctx = null;
let enabled = true;
let paused = false;

export function setAudioEnabled(on) {
  enabled = !!on;
  if (!ctx) return;
  if (!enabled || paused) {
    if (ctx.state === "running") ctx.suspend();
  }
}

export function setAudioPaused(on) {
  paused = !!on;
  if (!ctx) return;
  if (paused || !enabled) {
    if (ctx.state === "running") ctx.suspend();
    return;
  }
  if (enabled && ctx.state === "suspended") ctx.resume();
}

function context() {
  if (!enabled || paused) return null;
  try {
    if (!ctx) ctx = new AudioContext();
    if (ctx.state === "suspended") ctx.resume();
    if (ctx.state !== "running") return null;
    return ctx;
  } catch {
    return null;
  }
}

export function unlockAudio() {
  context();
}

function tone(freq, dur, type, gainValue) {
  const audio = context();
  if (!audio) return;
  const t = audio.currentTime;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(gainValue, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(t);
  osc.stop(t + dur);
}

export function playThread() {
  tone(660, 0.08, "triangle", 0.08);
  tone(880, 0.1, "sine", 0.05);
}

export function playSnap() {
  tone(140, 0.18, "sawtooth", 0.04);
}

export function playOver() {
  tone(392, 0.16, "triangle", 0.06);
  tone(262, 0.28, "sine", 0.05);
}
