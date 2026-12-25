// 音效由程式即時合成，配樂是事先合成好的檔案；族語錄音放進 public/audio/<代號>/ 並把 audioReady 改成 true 就會播放。
import langs from '../config/languages.json';
import { song } from './assets.js';
let ctx, master, muted = false, voice;

export function unlock() {
  if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ctx.destination); }
  if (ctx.state === 'suspended') ctx.resume();
}
export function sleep(on) { if (ctx) on ? ctx.suspend() : ctx.resume(); }
export const isMuted = () => muted;
export function setMuted(v) { muted = v; if (master) master.gain.value = v ? 0 : 0.5; if (voice) voice.muted = v; }

function tone(type, from, to, at, dur, vol) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = Math.max(ctx.currentTime, at || ctx.currentTime);
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}
let noiseBuf;
function noise(at, dur, vol, freq) {
  if (!ctx) return;
  if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = Math.max(ctx.currentTime, at || ctx.currentTime);
  s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master); s.start(t, Math.random() * 0.5, dur + 0.02);
}
let last = {};
const limit = (k, gap) => { const n = performance.now(); if (n - (last[k] || 0) < gap) return false; last[k] = n; return true; };
export const sfx = {
  hit: () => limit('hit', 70) && noise(0, 0.07, 0.35, 900 + Math.random() * 500),
  smash: () => { if (limit('smash', 120)) { noise(0, 0.13, 0.5, 520); tone('sine', 170, 60, 0, 0.16, 0.4); } },
  wood: () => limit('wood', 90) && (noise(0, 0.05, 0.26, 1500), tone('triangle', 260 + Math.random() * 60, 150, 0, 0.07, 0.14)),
  shoot: () => limit('shoot', 80) && noise(0, 0.12, 0.2, 2600),
  build: () => { tone('square', 180, 90, 0, 0.08, 0.16); if (ctx) tone('square', 200, 90, ctx.currentTime + 0.14, 0.08, 0.16); },
  sheep: () => limit('sheep', 400) && tone('sawtooth', 460, 330, 0, 0.35, 0.06),
  train: () => tone('triangle', 330, 520, 0, 0.16, 0.2),
  no: () => limit('no', 200) && tone('square', 140, 110, 0, 0.14, 0.12),
  cry: () => { tone('sawtooth', 160, 330, 0, 0.55, 0.28); tone('sawtooth', 242, 495, 0, 0.55, 0.16); noise(0, 0.4, 0.2, 700); tone('sine', 110, 42, 0, 0.5, 0.5); },
  fall: () => { noise(0, 0.7, 0.6, 260); tone('sine', 120, 40, 0, 0.6, 0.5); },
  alarm: () => { if (ctx) for (const i of [0, 1, 2]) tone('triangle', 520, 430, ctx.currentTime + i * 0.16, 0.12, 0.3); },
  order: () => tone('sine', 620, 760, 0, 0.09, 0.14)
};
// 配樂：每段的檔案比循環長一點，尾音和下一輪重疊，所以接縫聽不出來
const LOOP = { title: 50.526, day: 42.857, dusk: 43.636, night: 57.931 }, VOL = { title: 0.75, day: 0.55, dusk: 0.6, night: 0.75 };
const buffers = {}; let current = null, want = null;
async function buffer(n) {
  if (!buffers[n]) buffers[n] = (async () => {
    const u = song(n); let bytes;
    if (u.startsWith('data:')) { const s = atob(u.slice(u.indexOf(',') + 1)); bytes = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i); bytes = bytes.buffer; } else bytes = await (await fetch(u)).arrayBuffer();
    return new Promise((ok, no) => ctx.decodeAudioData(bytes, ok, no));
  })();
  return buffers[n];
}
export async function music(n) {
  want = n; if (!ctx || current?.n === n) return;
  const buf = n && await buffer(n).catch(() => null); if (want !== n || current?.n === n) return;
  if (current) { const c = current; clearInterval(c.timer); c.g.gain.cancelScheduledValues(ctx.currentTime); c.g.gain.setValueAtTime(c.g.gain.value, ctx.currentTime); c.g.gain.linearRampToValueAtTime(0, ctx.currentTime + 1.8); setTimeout(() => c.list.forEach(s => { try { s.stop(); } catch {} }), 2000); }
  current = null; if (!buf) return;
  const g = ctx.createGain(), c = { n, g, list: [], next: ctx.currentTime + 0.1 }; g.gain.setValueAtTime(0, ctx.currentTime); g.gain.linearRampToValueAtTime(VOL[n], ctx.currentTime + 1.4); g.connect(master);
  const plan = () => { while (c.next < ctx.currentTime + 4) { const s = ctx.createBufferSource(); s.buffer = buf; s.connect(g); s.start(c.next); c.list.push(s); if (c.list.length > 3) c.list.shift(); c.next += LOOP[n]; } };
  plan(); c.timer = setInterval(plan, 1000); current = c;
}
export const setMood = m => { music(['day', 'dusk', 'night'][m]); };
export function duck(on) { if (current) current.g.gain.linearRampToValueAtTime(VOL[current.n] * (on ? 0.3 : 1), ctx.currentTime + 0.4); }
export function say(lang, key) {
  if (!langs.audioReady) return;
  voice?.pause(); voice = new Audio(`./audio/${lang.code}/${langs.ids[key]}.mp3`); voice.muted = muted; voice.play().catch(() => {});
}
