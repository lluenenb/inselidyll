import bach from '../sounds/bach.mp3';
import eule from '../sounds/eule.mp3';
import karte from '../sounds/karte.mp3';
import musik from '../sounds/musik.mp3';
import stein from '../sounds/stein.mp3';
import voegel from '../sounds/voegel.mp3';
import wind from '../sounds/wind.mp3';
import ziel from '../sounds/ziel.mp3';

/** Klänge des Spiels. Sie werden erst nach der ersten Berührung geladen, vorher erlaubt der Browser keinen Ton. */
const FILES = { bach, eule, karte, musik, stein, voegel, wind, ziel };
type Clip = keyof typeof FILES;

/** Drei Gruppen, die sich einzeln abschalten lassen. */
export const CHANNELS = [{ id: 'effects', name: 'Spielgeräusche' }, { id: 'nature', name: 'Natur' }, { id: 'music', name: 'Musik' }] as const;
export type Channel = (typeof CHANNELS)[number]['id'];
const KEY = 'inselidyll.ton.v2', OLD_KEY = 'hexenhain.ton.v1';

const on: Record<Channel, boolean> = { effects: true, nature: true, music: true };
try {
  const saved = localStorage.getItem(KEY);
  if (saved) Object.assign(on, JSON.parse(saved));
  else if (localStorage.getItem(OLD_KEY) === 'aus') on.effects = on.nature = on.music = false;
} catch { /* ohne Speicher */ }

let ctx: AudioContext | null = null, evening = false;
const outs = {} as Record<Channel, GainNode>;
const clips: Partial<Record<Clip, AudioBuffer>> = {};
const anyOn = () => on.effects || on.nature || on.music;

function start() {
  if (ctx || !anyOn()) return;
  ctx = new AudioContext();
  for (const { id } of CHANNELS) {
    outs[id] = new GainNode(ctx, { gain: on[id] ? 1 : 0 });
    outs[id].connect(ctx.destination);
  }
  const c = ctx;
  for (const [name, url] of Object.entries(FILES) as [Clip, string][]) {
    // Fehlt ein Klang, spielt das Spiel ohne ihn weiter.
    void fetch(url).then((r) => r.arrayBuffer()).then((b) => c.decodeAudioData(b)).then((b) => { clips[name] = b; }, () => {});
  }
  setInterval(tick, 500);
}

interface Play { at?: number; volume?: number; rate?: number; fade?: number }
/** Spielt einen Klang; `false`, wenn er (noch) nicht geladen ist. */
function play(name: Clip, channel: Channel, { at = 0, volume = 1, rate = 1, fade = 0 }: Play = {}): boolean {
  const buffer = clips[name];
  if (!ctx || !buffer || !on[channel] || ctx.state !== 'running') return false;
  const t = ctx.currentTime + at, end = t + buffer.duration / rate;
  const source = new AudioBufferSourceNode(ctx, { buffer, playbackRate: rate }), gain = new GainNode(ctx, { gain: volume });
  if (fade) {
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + fade);
    gain.gain.setValueAtTime(volume, end - fade);
    gain.gain.linearRampToValueAtTime(0, end);
  }
  source.connect(gain).connect(outs[channel]);
  source.start(t);
  return true;
}

function note(from: number, to: number, at: number, length: number, volume: number, channel: Channel, type: OscillatorType = 'sine') {
  if (!ctx || !on[channel]) return;
  const t = ctx.currentTime + at, osc = new OscillatorNode(ctx, { type, frequency: from }), gain = new GainNode(ctx, { gain: 0 });
  osc.frequency.exponentialRampToValueAtTime(to, t + length);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(volume, t + length * 0.25);
  gain.gain.linearRampToValueAtTime(0, t + length);
  osc.connect(gain).connect(outs[channel]);
  osc.start(t); osc.stop(t + length + 0.02);
}

/** Wann der nächste Einsatz fällig ist, in Sekunden der Audio-Uhr. Bach und Wind überlappen sich selbst, so hört man keine Naht. */
const due = { bach: 0, wind: 0, voices: 3, musik: 6 };
const OVERLAP = 1.6;
const between = (min: number, max: number) => min + Math.random() * (max - min);

function tick() {
  if (!ctx || ctx.state !== 'running') return;
  const now = ctx.currentTime;
  if (on.nature) {
    for (const [name, volume] of [['bach', 0.24], ['wind', 0.2]] as const) {
      if (now >= due[name] && play(name, 'nature', { volume, fade: OVERLAP })) due[name] = now + clips[name]!.duration - OVERLAP;
    }
    if (now >= due.voices) {
      if (!evening) { if (play('voegel', 'nature', { volume: between(0.22, 0.38), rate: between(0.94, 1.06) })) due.voices = now + between(12, 24); }
      else if (Math.random() < 0.45) { if (play('eule', 'nature', { volume: between(0.14, 0.24), rate: between(0.95, 1.03) })) due.voices = now + between(9, 18); }
      else { for (let i = 0; i < 6; i++) note(4300, 4250, i * 0.07, 0.045, 0.03, 'nature', 'triangle'); due.voices = now + between(4, 9); }
    }
  }
  // Die Melodie ist kurz; mit langen Pausen bleibt sie ein leiser Gast.
  if (on.music && now >= due.musik && play('musik', 'music', { volume: 0.3 })) due.musik = now + clips.musik!.duration + between(22, 45);
}

addEventListener('pointerup', () => { if (!ctx) start(); else if (ctx.state !== 'running' && anyOn() && !document.hidden) void ctx.resume(); });
document.addEventListener('visibilitychange', () => { if (ctx) void (document.hidden || !anyOn() ? ctx.suspend() : ctx.resume()); });

export const soundOn = (id: Channel) => on[id];
export function setSound(id: Channel, value: boolean) {
  on[id] = value;
  try { localStorage.setItem(KEY, JSON.stringify(on)); } catch { /* gilt dann bis zum Neuladen */ }
  start();
  if (!ctx) return;
  outs[id].gain.setTargetAtTime(value ? 1 : 0, ctx.currentTime, 0.12);
  void (anyOn() ? ctx.resume() : ctx.suspend());
  // Beim Einschalten gleich etwas hören lassen.
  if (!value) return;
  if (id === 'effects') setTimeout(() => playPlace(), 150);
  else if (id === 'nature') due.voices = 0;
  else due.musik = 0;
}
export const setEvening = (v: number) => { evening = v > 0.7; };

/** Stein auf Stein; jeder klingt ein wenig anders. */
export const playPlace = (volume = 0.7) => { if (!play('stein', 'effects', { volume, rate: between(0.9, 1.1) })) note(520, 300, 0, 0.13, 0.14 * volume, 'effects'); };
/** Stein wieder aufnehmen: derselbe Klang, tiefer und leiser. */
export const playLift = () => { play('stein', 'effects', { volume: 0.35, rate: 0.75 }); };
export const playCard = () => { play('karte', 'effects', { volume: 0.55, rate: between(0.96, 1.05) }); };
/** Ein Tier zieht ein. */
export const playSettle = () => { if (!play('ziel', 'effects', { volume: 0.5 })) playTurn(); };
/** Kleines Zeichen: Du bist dran, oder die letzte Runde beginnt. */
export const playTurn = () => [523, 659, 784].forEach((f, i) => note(f, f * 1.005, i * 0.09, 0.32, 0.075, 'effects'));
export const playFanfare = () => {
  [[392, 0, 0.18], [523, 0.17, 0.18], [659, 0.34, 0.18], [784, 0.51, 0.75], [523, 0.51, 0.75], [659, 0.51, 0.75]].forEach(([f, at, len]) => note(f, f * 1.003, at, len, 0.075, 'effects', 'triangle'));
  // Danach die Melodie zur Siegerehrung.
  if (ctx) due.musik = ctx.currentTime + 1.8;
};
/** Leises Ticken in den letzten Sekunden. */
export const playTick = () => note(1150, 900, 0, 0.05, 0.09, 'effects', 'triangle');
export const playTimeUp = () => [440, 349].forEach((f, i) => note(f, f * 0.995, i * 0.14, 0.24, 0.09, 'effects'));
