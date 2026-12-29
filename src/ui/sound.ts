/** Leise Naturgeräusche, vollständig im Browser erzeugt: Wellen, Vögel, abends Grillen. */
const KEY = 'hexenhain.ton.v1';
let on = true;
try { on = localStorage.getItem(KEY) !== 'aus'; } catch { /* ohne Speicher */ }
let ctx: AudioContext | null = null, master: GainNode, evening = 0, timer = 0;

function start() {
  if (ctx || !on) return;
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = 0;
  master.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 1.2);
  master.connect(ctx.destination);

  const noise = ctx.createBuffer(1, ctx.sampleRate * 6, ctx.sampleRate), data = noise.getChannelData(0);
  let low = 0;
  for (let i = 0; i < data.length; i++) { low = low * 0.9 + (Math.random() * 2 - 1) * 0.1; data[i] = low * 2.6; }
  const waves = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true });
  const filter = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 1500 });
  const swell = new GainNode(ctx, { gain: 0.3 });
  const lfo = new OscillatorNode(ctx, { frequency: 0.11 }), depth = new GainNode(ctx, { gain: 0.17 });
  lfo.connect(depth).connect(swell.gain);
  waves.connect(filter).connect(swell).connect(master);
  waves.start(); lfo.start();
  voices();
}

function note(from: number, to: number, at: number, length: number, volume: number, type: OscillatorType = 'sine') {
  if (!ctx) return;
  const t = ctx.currentTime + at, osc = new OscillatorNode(ctx, { type, frequency: from }), gain = new GainNode(ctx, { gain: 0 });
  osc.frequency.exponentialRampToValueAtTime(to, t + length);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(volume, t + length * 0.25);
  gain.gain.linearRampToValueAtTime(0, t + length);
  osc.connect(gain).connect(master);
  osc.start(t); osc.stop(t + length + 0.02);
}

function bird(delay = 0) {
  const f = 2300 + Math.random() * 1300;
  for (let i = 0; i < 2 + Math.random() * 3; i++) note(f * (1 + Math.random() * 0.2), f * 1.35, delay + i * 0.16, 0.11, 0.09);
}

function voices() {
  timer = window.setTimeout(() => {
    if (!document.hidden) {
      if (Math.random() < evening) for (let i = 0; i < 6; i++) note(4300, 4250, i * 0.07, 0.045, 0.045, 'triangle');
      else bird();
    }
    voices();
  }, 2500 + Math.random() * 6000);
}

addEventListener('pointerup', () => { if (!ctx) start(); else if (ctx.state !== 'running' && on && !document.hidden) void ctx.resume(); });
document.addEventListener('visibilitychange', () => { if (ctx) void (document.hidden || !on ? ctx.suspend() : ctx.resume()); });

export const soundOn = () => on;
export function setSound(value: boolean) {
  on = value;
  try { localStorage.setItem(KEY, value ? 'an' : 'aus'); } catch { /* ohne Speicher */ }
  if (value) { start(); void ctx?.resume(); bird(0.7); } else { clearTimeout(timer); if (ctx) { void ctx.close(); ctx = null; } }
}
export const setEvening = (v: number) => { evening = v > 0.7 ? 1 : 0; };
export const playPlace = () => note(520, 300, 0, 0.13, 0.14);
export const playFanfare = () => [[392, 0, 0.18], [523, 0.17, 0.18], [659, 0.34, 0.18], [784, 0.51, 0.75], [523, 0.51, 0.75], [659, 0.51, 0.75]].forEach(([f, at, len]) => note(f, f * 1.003, at, len, 0.075, 'triangle'));
export const playSettle = () => [523, 659, 784].forEach((f, i) => note(f, f * 1.005, i * 0.09, 0.32, 0.075));
