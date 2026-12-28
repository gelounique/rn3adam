/* KEEPITCOMIN' (unique & Mbezza), 8 Takte Hook: alte Version gegen Adams Master, samplegenau übereinander
   und auf dieselbe Lautheit gebracht. Sechs Frequenzbänder lassen sich einzeln wegdrehen. */
export const BANDS = ['sub', 'bass', 'lowmid', 'mid', 'pres', 'air'];
export const LEN = 13.150680272108843, PRE = .25;
const EDGE = { sub: [28, 62], bass: [62, 180], lowmid: [180, 560], mid: [560, 1900], pres: [1900, 6000], air: [6000, 15000] };
const KILL = { sub: [['highpass', 80, 0, .8], ['highpass', 80, 0, .8], ['highpass', 80, 0, .8]], bass: [['peaking', 112, -34, .85]], lowmid: [['peaking', 320, -32, .75]], mid: [['peaking', 1030, -32, .7]], pres: [['peaking', 3400, -32, .7]], air: [['highshelf', 6800, -34, .7]] };
const FILES = { old: 'kic-vorher.mp3', new: 'kic-master.mp3' };

const subs = new Set(); export function onPlayer(f) { subs.add(f); f(player); } function emit() { subs.forEach(f => f(player)); }
const lerp = (a, b, k) => a + (b - a) * k;

export const player = {
  on: false, loading: false, mode: 'new', muted: {}, lv: {}, level: 0, hit: 0, vx: 0, vy: 0, t0: 0, ctx: null, g: null,
  _db: new Float32Array(1024), _fd: new Uint8Array(1024), _mx: {}, _pk: 0,
  async _load() {
    const o = {}, c = this.ctx;
    await Promise.all(Object.keys(FILES).map(async k => {
      const r = await fetch('assets/' + FILES[k] + '?v=1'); if (!r.ok) throw new Error(FILES[k]); const ab = await r.arrayBuffer();
      o[k] = await new Promise((ok, no) => { setTimeout(() => no(new Error('Decodieren hängt')), 9000); const p = c.decodeAudioData(ab, ok, no); if (p && p.then) p.then(ok, no); });
    })); return o;
  },
  _graph() {
    const c = this.ctx, G = v => { const g = c.createGain(); g.gain.value = v; return g; }, F = (t, f, g = 0, q = .8) => { const b = c.createBiquadFilter(); b.type = t; b.frequency.value = f; b.gain.value = g; b.Q.value = q; return b; };
    const src = {}, ab = {}, sum = G(1); for (const k in FILES) { const s = c.createBufferSource(); s.buffer = this.bufs[k]; s.loop = true; s.loopStart = PRE; s.loopEnd = PRE + LEN; src[k] = s; ab[k] = G(this.mode === k ? 1 : 0); s.connect(ab[k]); ab[k].connect(sum); }
    /* Kill-EQ: neutral, solange nichts stumm ist (Frequenz bzw. Gain wird nur beim Muten verstellt) */
    let n = sum; const kill = {}; for (const b of BANDS) kill[b] = KILL[b].map(([t, f, g, q]) => { const x = t === 'highpass' ? F('highpass', 10, 0, .7) : F(t, f, 0, q); n.connect(x); n = x; return [x, t, f, g]; });
    const lo = F('lowshelf', 240), hi = F('highshelf', 4200), box = F('peaking', 420, 0, .9), air = F('highshelf', 10000), vol = G(0), all = G(1);
    n.connect(lo); lo.connect(hi); hi.connect(box); box.connect(air); air.connect(all); all.connect(vol);
    const sh = c.createWaveShaper(), cu = new Float32Array(1024); for (let i = 0; i < 1024; i++) cu[i] = Math.tanh((i / 511.5 - 1) * 4); sh.curve = cu; const hp = F('highpass', 180), sat = G(0); n.connect(hp); hp.connect(sh); sh.connect(sat); sat.connect(all);
    vol.connect(c.destination); const an = c.createAnalyser(); an.fftSize = 2048; an.smoothingTimeConstant = 0; all.connect(an); const an2 = c.createAnalyser(); an2.fftSize = 2048; an2.smoothingTimeConstant = .72; all.connect(an2);
    return { src, ab, kill, lo, hi, box, air, sat, all, vol, an, an2 };
  },
  _applyMute(b, k = .015) { const t = this.ctx.currentTime, m = this.muted[b]; for (const [x, ty, f, g] of this.g.kill[b]) { if (ty === 'highpass') x.frequency.setTargetAtTime(m ? f : 10, t, k); else x.gain.setTargetAtTime(m ? g : 0, t, k); } this.g.all.gain.setTargetAtTime(BANDS.every(s => this.muted[s]) ? 0 : 1, t, k); },
  _applyVibe(k = .06) { const g = this.g, t = this.ctx.currentTime, x = this.vx, y = this.vy; g.lo.gain.setTargetAtTime(-x * 4, t, k); g.hi.gain.setTargetAtTime(x * 4, t, k); g.sat.gain.setTargetAtTime(Math.max(0, -y) * .14, t, k); g.box.gain.setTargetAtTime(Math.max(0, y) * -4, t, k); g.air.gain.setTargetAtTime(Math.max(0, y) * 4, t, k); },
  async play() {
    if (this.on || this.loading) return; this.loading = true; emit();
    try {
      if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      const run = this.ctx.resume(); if (!this.bufs) this.bufs = await this._load();
      await Promise.race([run, new Promise((_, no) => setTimeout(() => this.ctx.state === 'running' ? 0 : no(new Error('Audio blockiert')), 2500))]);
      const g = this.g = this._graph(); for (const b of BANDS) this._applyMute(b, .001); this._applyVibe(.001);
      this.t0 = this.ctx.currentTime + .06; for (const k in g.src) g.src[k].start(this.t0, PRE); g.vol.gain.setTargetAtTime(.92, this.ctx.currentTime, .06); this._mx = {}; this.on = true;
    } finally { this.loading = false; emit(); }
  },
  stop() {
    if (!this.on) return; this.on = false; const g = this.g; g.vol.gain.setTargetAtTime(0, this.ctx.currentTime, .05);
    setTimeout(() => { for (const k in g.src) try { g.src[k].stop(); } catch (e) {} g.vol.disconnect(); if (!this.on) this.ctx.suspend(); }, 350); emit();
  },
  toggle() { return this.on ? this.stop() : this.play(); },
  setMode(m) { this.mode = m; if (this.on) for (const k in this.g.ab) this.g.ab[k].gain.setTargetAtTime(k === m ? 1 : 0, this.ctx.currentTime, .012); emit(); },
  setMute(b, v) { this.muted[b] = v; if (this.on) this._applyMute(b); emit(); },
  setVibe(x, y) { this.vx = x; this.vy = y; if (this.on) this._applyVibe(); },
  pos() { return this.on ? (((this.ctx.currentTime - this.t0) % LEN) + LEN) % LEN / LEN : 0; },
  /* Pegel pro Band 0..1, einmal pro Bild. Jedes Band misst sich an seinem eigenen Maximum. */
  read() {
    let sum = 0; if (this.on) this.g.an.getFloatFrequencyData(this._db); const hz = this.on ? this.ctx.sampleRate / 2048 : 1;
    for (const b of BANDS) {
      let v = 0; if (this.on) { let p = 0; const i0 = Math.max(1, Math.round(EDGE[b][0] / hz)), i1 = Math.max(i0 + 1, Math.round(EDGE[b][1] / hz)); for (let i = i0; i < i1; i++) p += Math.pow(10, this._db[i] / 10); const d = 10 * Math.log10(p + 1e-12); const mx = this._mx[b] = Math.max(-62, d, (this._mx[b] === undefined ? d : this._mx[b]) - .01); v = Math.pow(Math.max(0, Math.min(1, (d - mx + 17) / 17)), 1.7); if (this.muted[b]) v = 0; }
      const o = this.lv[b] || 0; this.lv[b] = v > o ? lerp(o, v, .65) : o * .86; sum += this.lv[b];
    }
    const lows = Math.max(this.lv.sub, this.lv.bass * .8); const now = performance.now(), h = this.on && lows > this._pk + .09 && lows > .35 && now - (this._lh || 0) > 170; if (h) this._lh = now; this.hit = h ? Math.min(1, lows * 1.25) : 0; this._pk = lows; this.level = sum / 6; return this.lv;
  },
  spectrum() { if (this.on) this.g.an2.getByteFrequencyData(this._fd); return this._fd; },
  /* Logo-Harfe: Töne, die über den Song passen (As, B, Des, Es), nur solange der Sound an ist */
  pluck(x, v) {
    if (!this.on) return; const c = this.ctx, t = c.currentTime; if (t - (this._lp || 0) < .05) return; this._lp = t;
    const S = [0, 2, 5, 7], n = Math.round(x * 11), f = 440 * Math.pow(2, (68 + 12 * Math.floor(n / 4) + S[n % 4] - 69) / 12);
    const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), g2 = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : c.createGain();
    o.type = 'triangle'; o.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f * 3.003; g2.gain.setValueAtTime(.35, t); g2.gain.exponentialRampToValueAtTime(.001, t + .12); if (p.pan) p.pan.value = x * 1.4 - .7;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.05 + v * .07, t + .004); g.gain.exponentialRampToValueAtTime(.0008, t + .85); o.connect(g); o2.connect(g2); g2.connect(g); g.connect(p); p.connect(this.g.vol); o.start(t); o2.start(t); o.stop(t + .9); o2.stop(t + .9);
  }
};
