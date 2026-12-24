// audio.js — every sound is synthesized with WebAudio: pickup chimes, quest
// fanfares, footsteps, a puttering buggy engine, sail wind and birdsong.
// Nothing loads; the context wakes on the first key press or click.

let ctx = null, master = null, engine = null, engineGain = null;

export function wakeAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    // Buggy engine: a low sawtooth through a muffling filter, gain by speed.
    engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 52;
    const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(filt).connect(engineGain).connect(master);
    engine.start();
  } catch { ctx = null; }
}

function tone(freq, dur, type = 'sine', vol = 0.25, delay = 0, slideTo = null) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + dur + 0.05);
}

export const sfx = {
  pickup() { tone(880, 0.16, 'sine', 0.22); tone(1318, 0.22, 'sine', 0.2, 0.07); },
  coin() { tone(1568, 0.1, 'square', 0.08); tone(2093, 0.18, 'square', 0.07, 0.06); },
  chest() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, 'triangle', 0.22, i * 0.09)); },
  quest() { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.42, 'triangle', 0.26, i * 0.13)); tone(1046, 0.7, 'sine', 0.2, 0.55); },
  talk() { tone(660, 0.09, 'triangle', 0.14); tone(770, 0.1, 'triangle', 0.12, 0.08); },
  splash() { tone(300, 0.35, 'sine', 0.12, 0, 120); },
  bump() { tone(110, 0.14, 'sine', 0.25, 0, 60); },
  step() { tone(180 + Math.random() * 60, 0.05, 'sine', 0.045, 0, 110); },
  bird() {
    const f = 2200 + Math.random() * 900;
    tone(f, 0.09, 'sine', 0.05); tone(f * 1.18, 0.11, 'sine', 0.045, 0.11);
  },
  engine(speedRatio, driving) {
    if (!ctx || !engine) return;
    const t = ctx.currentTime;
    engineGain.gain.setTargetAtTime(driving ? 0.05 + Math.abs(speedRatio) * 0.09 : 0, t, 0.12);
    engine.frequency.setTargetAtTime(52 + Math.abs(speedRatio) * 96, t, 0.12);
  },
};
