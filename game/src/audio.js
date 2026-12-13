// Procedural WebAudio sounds — no audio files. A tiny synth: bow twang,
// sword clang, ember whoosh, mend chime, victory horn.
let ctx = null;
let muted = false;

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted || !ensure()) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(dur, gain = 0.08, delay = 0) {
  if (muted || !ensure()) return;
  const t = ctx.currentTime + delay;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(g).connect(ctx.destination);
  src.start(t);
}

export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.06),
  move: () => { noise(0.12, 0.04); tone(220, 0.1, 'triangle', 0.04, 180); },
  sword: () => { noise(0.15, 0.1); tone(1400, 0.18, 'square', 0.03, 500); },
  bow: () => tone(900, 0.16, 'sawtooth', 0.05, 240),
  ember: () => { noise(0.3, 0.1); tone(160, 0.3, 'sawtooth', 0.06, 60); },
  mend: () => { tone(523, 0.18, 'sine', 0.09); tone(784, 0.24, 'sine', 0.09, null, 0.12); },
  hurt: () => tone(180, 0.14, 'square', 0.07, 90),
  miss: () => tone(1200, 0.12, 'sine', 0.05, 700),
  fall: () => { tone(320, 0.4, 'triangle', 0.1, 70); noise(0.25, 0.06, 0.05); },
  horn: () => { tone(392, 0.35, 'sawtooth', 0.07); tone(523, 0.5, 'sawtooth', 0.07, null, 0.18); },
  defeat: () => { tone(330, 0.4, 'triangle', 0.09); tone(262, 0.6, 'triangle', 0.09, null, 0.3); },
  rally: () => { tone(440, 0.15, 'triangle', 0.08); tone(660, 0.2, 'triangle', 0.08, null, 0.1); },
};
