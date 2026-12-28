/* Demo-Loop in Spuren. Alles Weitere (EQ, Kompression, Hall, Master) passiert live im Browser. */
export const STEMS = ['drums', 'bass', 'vox', 'keys', 'hats', 'pad'];
export const BPM = 140, LEN = 32 * 60 / BPM, PRE = .25;
const V = '1';

function shaper(ctx, k, os = '4x') {
  const n = 2048, c = new Float32Array(n), norm = Math.tanh(k);
  for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(x * k) / norm; }
  const w = ctx.createWaveShaper(); w.curve = c; w.oversample = os; return w;
}
function eq(ctx, type, f, g = 0, q = .8) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.gain.value = g; b.Q.value = q; return b; }
function gain(ctx, v) { const g = ctx.createGain(); g.gain.value = v; return g; }
function chain(...n) { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; }
function pan(ctx, v) { if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = v; return p; } return gain(ctx, 1); }

function impulse(ctx) {
  const sr = ctx.sampleRate, n = Math.floor(sr * 2.1), b = ctx.createBuffer(2, n, sr);
  let s = 7; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647 * 2 - 1; };
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c); let lp = 0;
    for (let i = 0; i < n; i++) { const t = i / sr, a = .55 * Math.exp(-t * 1.9) + .04; lp += (r() - lp) * a; d[i] = lp * Math.exp(-t * 3.1) * Math.min(1, t / .012); }
  }
  return b;
}
/* Kick drückt Bass und Pad kurz weg: Steuerspur statt echtem Sidechain */
const KICKS = [[0, 1.75, 2.5], [0, .75, 2.5, 3.25], [0, 1.75, 2.5], [0, 1.5, 2.75, 3.5]];
function duckBuffer(ctx) {
  const sr = ctx.sampleRate, n = Math.round(LEN * sr), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0), beat = 60 / BPM;
  for (let bar = 0; bar < 8; bar++) for (const k of KICKS[bar % 4]) {
    const i0 = Math.round((bar * 4 + k) * beat * sr);
    for (let i = 0; i < sr * .3; i++) { const t = i / sr, v = -Math.min(1, t / .003) * Math.exp(-t * 15); const j = (i0 + i) % n; if (v < d[j]) d[j] = v; }
  }
  return b;
}

export function graph(ctx, bufs, dest) {
  const raw = gain(ctx, 0), mix = gain(ctx, 1), mixOut = gain(ctx, 0), mstIn = gain(ctx, 1), mstOut = gain(ctx, 0);
  const rev = ctx.createConvolver(); rev.buffer = impulse(ctx);
  const revIn = gain(ctx, 1), revHp = eq(ctx, 'highpass', 260), revOut = gain(ctx, .9);
  chain(revIn, revHp, rev, revOut, mix);
  const dly = ctx.createDelay(1.5); dly.delayTime.value = 60 / BPM * .75; const fb = gain(ctx, .34), dlp = eq(ctx, 'lowpass', 3200), dout = gain(ctx, .8);
  chain(dly, dlp, fb, dly); chain(dlp, pan(ctx, -.35), dout, mix); chain(dlp, gain(ctx, .4), revIn);

  const duck = ctx.createBufferSource(); duck.buffer = duckBuffer(ctx); duck.loop = true;
  const src = {}, mute = {}, tap = {};
  const RAW = { drums: .2, bass: .2, vox: .09, keys: .22, hats: .42, pad: .17 };
  const strip = {
    drums(i) { chain(i, eq(ctx, 'peaking', 320, -4, 1), eq(ctx, 'peaking', 3600, 2.5, .8), eq(ctx, 'highshelf', 8000, 2), gain(ctx, .62), mix); chain(i, eq(ctx, 'highpass', 900), gain(ctx, .05), revIn); },
    bass(i) { const g = gain(ctx, .3), d = gain(ctx, .2); duck.connect(d); d.connect(g.gain); chain(i, eq(ctx, 'highpass', 28), eq(ctx, 'peaking', 240, -2.5, 1), eq(ctx, 'peaking', 900, 2, .8), g, mix); },
    vox(i) {
      const c = ctx.createDynamicsCompressor(); c.threshold.value = -26; c.ratio.value = 3.5; c.attack.value = .004; c.release.value = .12; c.knee.value = 8;
      const o = chain(i, eq(ctx, 'highpass', 150), eq(ctx, 'peaking', 380, -3.5, 1.1), c, eq(ctx, 'peaking', 3000, 3.5, .9), eq(ctx, 'highshelf', 7500, 6), gain(ctx, .42));
      o.connect(mix); for (const [t, p] of [[.013, -.8], [.021, .8]]) { const d = ctx.createDelay(.1); d.delayTime.value = t; chain(o, d, pan(ctx, p), gain(ctx, .34), mix); }
      chain(o, gain(ctx, .42), revIn); chain(o, gain(ctx, .3), dly);
    },
    keys(i) { const o = chain(i, eq(ctx, 'highpass', 190), eq(ctx, 'peaking', 480, -3, 1), eq(ctx, 'highshelf', 4000, 5), gain(ctx, .21)); chain(o, pan(ctx, -.45), mix); const d = ctx.createDelay(.1); d.delayTime.value = .017; chain(o, d, pan(ctx, .6), gain(ctx, .8), mix); chain(o, gain(ctx, .5), revIn); },
    hats(i) { chain(i, eq(ctx, 'peaking', 7500, 2), gain(ctx, .4), pan(ctx, .22), mix); chain(i, gain(ctx, .03), revIn); },
    pad(i) { const g = gain(ctx, .14), d = gain(ctx, .1); duck.connect(d); d.connect(g.gain); const o = chain(i, eq(ctx, 'highpass', 230), eq(ctx, 'peaking', 700, -2, .8), g); chain(o, pan(ctx, -.7), mix); const e = ctx.createDelay(.1); e.delayTime.value = .023; chain(o, e, pan(ctx, .7), mix); chain(o, gain(ctx, .4), revIn); }
  };
  for (const s of STEMS) {
    const b = ctx.createBufferSource(); b.buffer = bufs[s]; b.loop = true; b.loopStart = PRE; b.loopEnd = PRE + LEN; src[s] = b;
    const m = mute[s] = gain(ctx, 1); b.connect(m); chain(m, gain(ctx, RAW[s]), raw); strip[s](m);
    if (ctx.createAnalyser && !(typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext)) { const a = tap[s] = ctx.createAnalyser(); a.fftSize = 512; a.smoothingTimeConstant = 0; m.connect(a); }
  }
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -15; comp.ratio.value = 2.4; comp.attack.value = .018; comp.release.value = .15; comp.knee.value = 10;
  const clip = shaper(ctx, 1.5);
  mix.connect(mixOut); mix.connect(mstIn);
  chain(mstIn, eq(ctx, 'highpass', 24), eq(ctx, 'lowshelf', 85, 1), eq(ctx, 'peaking', 340, -1, .8), eq(ctx, 'peaking', 3200, 2.5, .6), eq(ctx, 'highshelf', 8500, 3), comp, gain(ctx, 1.25), clip, gain(ctx, .8), mstOut);
  /* Vibe-Pad: warm/klar (Shelfs) und roh/poliert (Sättigung gegen Raum) */
  const lo = eq(ctx, 'lowshelf', 240), hi = eq(ctx, 'highshelf', 4200), sum = gain(ctx, 1), sat = gain(ctx, 0), vol = gain(ctx, 1), safe = shaper(ctx, 1.0, 'none');
  raw.connect(sum); mixOut.connect(sum); mstOut.connect(sum);
  chain(sum, lo, hi, vol); chain(sum, eq(ctx, 'highpass', 180), gain(ctx, 3.2), shaper(ctx, 4), sat, vol); chain(vol, dest);
  const out = tapOut(ctx, vol);
  return {
    src, mute, tap, out, vol,
    mode(m, t = ctx.currentTime, k = .03) { raw.gain.setTargetAtTime(m === 'raw' ? 1 : 0, t, k); mixOut.gain.setTargetAtTime(m === 'mix' ? 1 : 0, t, k); mstOut.gain.setTargetAtTime(m === 'master' ? 1 : 0, t, k); },
    init(m) { raw.gain.value = m === 'raw' ? 1 : 0; mixOut.gain.value = m === 'mix' ? 1 : 0; mstOut.gain.value = m === 'master' ? 1 : 0; },
    vibe(x, y) { const t = ctx.currentTime, k = .06; lo.gain.setTargetAtTime(-x * 4.5, t, k); hi.gain.setTargetAtTime(x * 5.5, t, k); sat.gain.setTargetAtTime(Math.max(0, -y) * .12, t, k); revOut.gain.setTargetAtTime(.9 + y * .75, t, k); },
    start(t = 0) { for (const s of STEMS) src[s].start(t, PRE); duck.start(t); }
  };
}
function tapOut(ctx, n) { if (typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext) return null; const a = ctx.createAnalyser(); a.fftSize = 2048; a.smoothingTimeConstant = .78; n.connect(a); return a; }

export async function load(ctx, base = 'assets/') {
  const o = {};
  await Promise.all(STEMS.map(async s => {
    const r = await fetch(base + 'stem-' + s + '.mp3?v=' + V); if (!r.ok) throw new Error('stem ' + s);
    const ab = await r.arrayBuffer(); o[s] = await new Promise((ok, no) => { setTimeout(() => no(new Error('Decodieren hängt: ' + s)), 9000); const p = ctx.decodeAudioData(ab, ok, no); if (p && p.then) p.then(ok, no); });
  }));
  return o;
}

/* ---------- Player (eine Instanz für die ganze Seite) ---------- */
export const player = {
  on: false, loading: false, mode: 'master', muted: {}, lv: {}, level: 0, kick: 0, vx: 0, vy: 0, t0: 0, ctx: null, g: null,
  _td: new Float32Array(512), _fd: new Uint8Array(1024),
  async play() {
    if (this.on || this.loading) return; this.loading = true; emit();
    try {
      if (!this.ctx) { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); }
      const run = this.ctx.resume(); if (!this.bufs) this.bufs = await load(this.ctx);
      await Promise.race([run, new Promise((_, no) => setTimeout(() => this.ctx.state === 'running' ? 0 : no(new Error('Audio blockiert')), 2500))]);
      const g = this.g = graph(this.ctx, this.bufs, this.ctx.destination);
      g.init(this.mode); g.vibe(this.vx, this.vy); for (const s of STEMS) g.mute[s].gain.value = this.muted[s] ? 0 : 1;
      g.vol.gain.value = 0; g.vol.gain.setTargetAtTime(.85, this.ctx.currentTime, .08);
      this.t0 = this.ctx.currentTime + .06; g.start(this.t0); this.on = true;
    } finally { this.loading = false; emit(); }
  },
  stop() {
    if (!this.on) return; this.on = false; const g = this.g; g.vol.gain.setTargetAtTime(0, this.ctx.currentTime, .05);
    setTimeout(() => { for (const s of STEMS) try { g.src[s].stop(); } catch (e) {} g.vol.disconnect(); if (!this.on) this.ctx.suspend(); }, 350); emit();
  },
  toggle() { return this.on ? this.stop() : this.play(); },
  setMode(m) { this.mode = m; if (this.on) this.g.mode(m); emit(); },
  setMute(s, v) { this.muted[s] = v; if (this.on) this.g.mute[s].gain.setTargetAtTime(v ? 0 : 1, this.ctx.currentTime, .012); emit(); },
  setVibe(x, y) { this.vx = x; this.vy = y; if (this.on) this.g.vibe(x, y); },
  pos() { return this.on ? (((this.ctx.currentTime - this.t0) % LEN) + LEN) % LEN / LEN : 0; },
  /* Pegel pro Spur 0..1, einmal pro Bild */
  read() {
    let sum = 0;
    for (const s of STEMS) {
      let v = 0; if (this.on) { this.g.tap[s].getFloatTimeDomainData(this._td); for (let i = 0; i < 512; i++) v += this._td[i] * this._td[i]; v = Math.min(1, Math.sqrt(v / 512) * 2.4); }
      const o = this.lv[s] || 0; this.lv[s] = v > o ? o + (v - o) * .6 : o * .87; sum += this.lv[s];
    }
    this.level = sum / 6; return this.lv;
  },
  /* Logo-Harfe: gezupfter Ton in f-Moll-Pentatonik, nur solange der Sound an ist */
  pluck(x, v) {
    if (!this.on) return; const c = this.ctx, t = c.currentTime; if (t - (this._lp || 0) < .045) return; this._lp = t;
    const S = [0, 3, 5, 7, 10], n = Math.round(x * 14), m = 65 + 12 * Math.floor(n / 5) + S[n % 5], f = 440 * Math.pow(2, (m - 69) / 12);
    const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), g2 = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : c.createGain();
    o.type = 'triangle'; o.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f * 3.003; g2.gain.setValueAtTime(.35, t); g2.gain.exponentialRampToValueAtTime(.001, t + .12); if (p.pan) p.pan.value = x * 1.4 - .7;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.05 + v * .08, t + .004); g.gain.exponentialRampToValueAtTime(.0008, t + .85); o.connect(g); o2.connect(g2); g2.connect(g); g.connect(p); p.connect(this.g.vol); o.start(t); o2.start(t); o.stop(t + .9); o2.stop(t + .9);
  },
  spectrum() { if (this.on) this.g.out.getByteFrequencyData(this._fd); return this._fd; }
};
const subs = new Set(); export function onPlayer(f) { subs.add(f); f(player); } function emit() { subs.forEach(f => f(player)); }
