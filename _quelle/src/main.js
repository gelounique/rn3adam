import { player, onPlayer, STEMS, BPM } from './engine.js';
import { initHero } from './hero.js';
import { BARS } from './logo-data.js';
import PEAKS from '../audio/peaks.json';

const $ = i => document.getElementById(i), $$ = (s, r = document) => [...r.querySelectorAll(s)], root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TO = 'rn3adam@gmail.com', API = 'https://uniquebaby.de/api/rn3adam.php';
const en = () => window.UBLang ? UBLang.get() === 'en' : /ub_lang=en/.test(document.cookie);
const t = (d, e) => en() ? e : d;

/* ---------- Loader ---------- */
const wv = BARS.map(b => '<i style="--a:' + ((b[2] - 811) / 527 * 100).toFixed(1) + '%;--b:' + ((1338 - b[3]) / 527 * 100).toFixed(1) + '%"></i>').join('');
$('ldw').innerHTML = wv; $('endw').innerHTML = wv;
let ldV = 0, ldDone = 0; const ldB = $$('#ldw i');
(function ld() { ldV += ((ldDone ? 100 : 88) - ldV) * (ldDone ? .16 : .035); if (ldDone && ldV > 99.3) ldV = 100; const n = ldV / 100 * 15; ldB.forEach((b, i) => b.style.setProperty('--f', clamp(n - i, 0, 1).toFixed(2))); $('ldn').textContent = Math.round(ldV) + '%'; if (ldV < 100) requestAnimationFrame(ld); else setTimeout(open, 160); })();
function ready() { ldDone = 1; setTimeout(open, 1600); }
let opened = false, H = null; function open() { if (opened) return; opened = true; $('ld').classList.add('out'); if (H) H.intro(); }

/* ---------- Hero ---------- */
const hero = $('hero'), lab = $('lab');
const NM = { drums: 'Drums', bass: 'Bass', vox: 'Vocals', keys: 'Keys', hats: 'Hats', pad: 'Pad' }, ORDER = ['drums', 'bass', 'vox', 'keys', 'hats', 'pad'];
const lbs = {}; ORDER.forEach((s, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'lb-b'; b.style.setProperty('--i', i); b.setAttribute('aria-pressed', 'false'); b.innerHTML = '<i aria-hidden="true"></i><span>' + NM[s] + '</span>'; b.setAttribute('aria-label', NM[s] + ' stumm'); b.onclick = () => { toggleStem(s); H && H.pop(s); }; lab.appendChild(b); lbs[s] = b; });
function toggleStem(s) { if (player.on) player.setMute(s, !player.muted[s]); }
function boot() {
  try { H = initHero({ canvas: $('gl'), slot: $('slot'), hero, reduce, onLetter: toggleStem, onPluck: (x, v) => player.pluck(clamp(x, 0, 1), v) }); } catch (e) { console.warn('3D aus:', e); H = null; }
  if (!H) { ready(); return; }
  H.onLayout = (l, two) => { const o = lab.getBoundingClientRect(), h = hero.getBoundingClientRect(); const pr = lab.offsetParent && getComputedStyle(lab).position === 'static' ? lab.offsetParent.getBoundingClientRect() : o; l.forEach(x => { const b = lbs[x.stem]; b.style.left = (x.x + h.left - pr.left).toFixed(1) + 'px'; b.style.top = two ? (x.y + h.top - pr.top + 6).toFixed(1) + 'px' : ''; }); };
  hero.classList.add('gl'); H.onFirst = ready; H.layout(); H.run(true); window.__H = H;
  let w = innerWidth, h0 = innerHeight; addEventListener('resize', () => { if (innerWidth !== w || Math.abs(innerHeight - h0) > 120) { w = innerWidth; h0 = innerHeight; } H.layout(); tvFit(); });
  document.fonts && document.fonts.ready.then(() => { H.layout(); });
  new IntersectionObserver(e => H.run(e[0].isIntersecting && !document.hidden)).observe(hero);
  document.addEventListener('visibilitychange', () => H.run(!document.hidden && scrollY < hero.offsetHeight));
}

/* Fernseher im Foto: zeigt beim Abspielen das echte Spektrum */
const tv = $('tv'), tc = tv.getContext('2d'), QUAD = [[643, 450], [1298, 476], [1277, 836], [624, 851]].map(p => [p[0] / 2212, p[1] / 1659]);
function tvFit() {
  const b = tv.parentNode, W = b.offsetWidth, h = b.offsetHeight, w0 = 640, h0 = 372, [p0, p1, p2, p3] = QUAD.map(p => [p[0] * W, p[1] * h]);
  const dx1 = p1[0] - p2[0], dx2 = p3[0] - p2[0], dx3 = p0[0] - p1[0] + p2[0] - p3[0], dy1 = p1[1] - p2[1], dy2 = p3[1] - p2[1], dy3 = p0[1] - p1[1] + p2[1] - p3[1], den = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / den, i = (dx1 * dy3 - dx3 * dy1) / den, a = p1[0] - p0[0] + g * p1[0], c = p3[0] - p0[0] + i * p3[0], d = p1[1] - p0[1] + g * p1[1], e = p3[1] - p0[1] + i * p3[1];
  tv.style.transform = 'matrix3d(' + [a / w0, d / w0, 0, g / w0, c / h0, e / h0, 0, i / h0, 0, 0, 1, 0, p0[0], p0[1], 0, 1].join(',') + ')';
}
function tvDraw() {
  const s = player.spectrum(); tc.fillStyle = '#0a0f18'; tc.fillRect(0, 0, 640, 372); const g = tc.createLinearGradient(0, 330, 0, 60); g.addColorStop(0, '#7a35d9'); g.addColorStop(.4, '#d92f74'); g.addColorStop(.75, '#ff6a2b'); g.addColorStop(1, '#ffb347'); tc.fillStyle = g;
  for (let i = 0; i < 34; i++) { const f = Math.floor(2 * Math.pow(1.17, i)), v = Math.max(0, s[Math.min(1000, f)] / 255 * (1 + i * .012) - .18) * 1.2, h = Math.max(4, v * 280); tc.fillRect(38 + i * 16.7, 336 - h, 10, h); }
}

/* ---------- Player-Oberfläche ---------- */
const TXT = {
  raw: ['Alle Spuren einfach übereinander. Vocals lost, Hats zu laut, und alle stehen in der Mitte wie bei der Hausparty in der Küche.', 'Every track just stacked up. Vocals lost, hats too loud, everyone crammed in the middle like the kitchen at a house party.'],
  mix: ['Jede Spur kriegt ihren Platz: EQ, Kompression, Panorama, Raum. Die Vocals haben jetzt Main-Character-Energy.', 'Every track gets its own spot: EQ, compression, panning, space. The vocals now have main character energy.'],
  master: ['Der ganze Song auf einmal: dichter, heller, deutlich lauter. Bereit für den Autotest.', 'The whole song at once: denser, brighter, a lot louder. Ready for the car test.']
};
let lufs = PEAKS.master.l; const fmt = v => v.toFixed(1).replace('-', '−').replace('.', en() ? '.' : ',');
onPlayer(p => {
  root.classList.toggle('playing', p.on); const T = p.loading ? t('Lädt …', 'Loading …') : p.on ? t('Loop aus', 'Loop off') : t('Loop an', 'Loop on');
  $('play').setAttribute('aria-pressed', p.on); const pt = $('play').querySelector('.pl-t'); pt.dataset.noI18n = ''; if (pt.textContent !== T) pt.textContent = T;
  $('play2').classList.toggle('wait', p.loading); $('play2').setAttribute('aria-label', T);
  $$('.dk-seg button').forEach((b, i) => { const on = b.dataset.m === p.mode; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; if (on) b.parentNode.style.setProperty('--s', i); });
  ORDER.forEach(s => lbs[s].setAttribute('aria-pressed', !!p.muted[s])); modeText();
});
function modeText() { const e = $('mtxt'); e.dataset.noI18n = ''; const x = TXT[player.mode][en() ? 1 : 0]; if (e.textContent !== x) e.textContent = x; }
const tryPlay = () => { const r = player.toggle(); if (r && r.catch) r.catch(e => { console.warn(e); $('hint').textContent = t('Der Loop lädt gerade nicht. Buchen geht trotzdem.', 'The loop won’t load right now. Booking still works.'); }); };
$('play').onclick = $('play2').onclick = tryPlay;
$$('.dk-seg button').forEach((b, i, a) => { b.onclick = () => player.setMode(b.dataset.m); b.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); const n = a[(i + d + 3) % 3]; n.focus(); n.click(); } }; });

/* Wellenform: echte Messwerte der drei Fassungen */
const wc = $('wave'), wx = wc.getContext('2d'), NB = 240, cur = PEAKS.master.p.map(v => v), curR = PEAKS.master.r.map(v => v);
function fitC(c) { const r = c.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); const w = Math.round(r.width * d), h = Math.round(r.height * d); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return [w, h, d]; }
function waveDraw() {
  const [w, h, d] = fitC(wc), P = PEAKS[player.mode], ps = player.pos(); wx.clearRect(0, 0, w, h);
  const n = w / d < 520 ? 80 : 160, st = w / n, bw = Math.max(1.5 * d, st * .56), gr = wx.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#ffb347'); gr.addColorStop(.35, '#ff6a2b'); gr.addColorStop(.68, '#d92f74'); gr.addColorStop(1, '#7a35d9');
  let mv = false; for (let i = 0; i < NB; i++) { const a = P.p[i] - cur[i], b = P.r[i] - curR[i]; if (Math.abs(a) > .002) mv = true; cur[i] += a * .14; curR[i] += b * .14; }
  for (let i = 0; i < n; i++) {
    const j = Math.floor(i / n * NB), x = i * st, on = player.on && i / n <= ps, hp = Math.max(2 * d, cur[j] * h * .94), hr = Math.max(2 * d, curR[j] * h * .94);
    wx.fillStyle = on ? gr : 'rgba(244,244,246,.26)'; wx.globalAlpha = on ? .5 : 1; rr(x, (h - hp) / 2, bw, hp); wx.fillStyle = on ? gr : 'rgba(244,244,246,.5)'; wx.globalAlpha = 1; rr(x, (h - hr) / 2, bw, hr);
  }
  if (player.on) { wx.fillStyle = '#fff'; wx.fillRect(ps * w - d, 0, 2 * d, h); }
  const g = PEAKS[player.mode].l; if (Math.abs(g - lufs) > .04) { lufs += (g - lufs) * .16; mv = true; } else lufs = g; const s = fmt(lufs); if ($('lufs').textContent !== s) $('lufs').textContent = s; return mv;
}
function rr(x, y, w, h) { wx.beginPath(); if (wx.roundRect) wx.roundRect(x, y, w, h, Math.min(w, h) / 2); else wx.rect(x, y, w, h); wx.fill(); }

/* ---------- Mischpult ---------- */
const CH = [
  { id: 'vocal', n: 'Vocal-Mix', d: ['Beat steht, Vocals stehen daneben. Adam bringt die zwei zusammen.', 'Beat’s done, vocals are just standing next to it. Adam gets them together.'], src: ['vox'] },
  { id: 'mix', n: 'Song-Mix', d: ['47 Spuren rein, ein Song raus.', '47 tracks in, one song out.'], src: ['drums', 'keys', 'vox', 'hats'] },
  { id: 'stem', n: 'Stem-Mastering', d: ['Master aus Gruppen. Falls du beim Bass noch unsicher bist.', 'A master from groups. In case you’re still unsure about the bass.'], src: ['bass', 'pad'] },
  { id: 'master', n: 'Mastering', d: ['Mix ist fertig? Wirklich? Dann hier.', 'Mix is done? Really? Then this one.'], src: ['drums', 'bass'] }
];
const val = { vocal: 0, mix: 0, stem: 0, master: 0 }, MAX = 10, el = {};
const songs = v => v === 0 ? t('aus', 'off') : v >= MAX ? '10+ Songs' : v + (v === 1 ? ' Song' : ' Songs');
CH.forEach((c, i) => {
  const d = document.createElement('div'); d.className = 'ch'; d.dataset.noI18n = '';
  d.innerHTML = '<div class="ch-h"><b>' + c.n + '</b><span></span></div><div class="ch-f"><div class="ch-m" aria-hidden="true"><i></i></div><div class="tr"><ol aria-hidden="true">' + Array.from({ length: 11 }, (_, k) => '<li' + (k % 5 ? '' : ' class="m"') + ' style="bottom:' + k * 10 + '%"></li>').join('') + '</ol><button type="button" class="cap" role="slider" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="10" aria-label="' + c.n + '"></button></div></div><div class="ch-v"><button type="button" class="st" data-d="-1">−</button><output></output><button type="button" class="st" data-d="1">+</button></div>';
  $('chs').appendChild(d); const tr = d.querySelector('.tr'), cap = d.querySelector('.cap'); el[c.id] = { d, cap, out: d.querySelector('output'), m: d.querySelector('.ch-m'), v: 0, txt: d.querySelector('.ch-h span'), c };
  const from = e => { const r = tr.getBoundingClientRect(); return clamp((r.bottom - 18 - e.clientY) / (r.height - 36), 0, 1); };
  cap.addEventListener('pointerdown', e => { e.preventDefault(); cap.focus({ preventScroll: true }); cap.setPointerCapture(e.pointerId); cap.classList.add('drag'); });
  cap.addEventListener('pointermove', e => { if (!cap.classList.contains('drag')) return; const p = from(e); d.style.setProperty('--p', p.toFixed(3)); set(c.id, Math.round(p * MAX), true); });
  const end = () => { if (cap.classList.contains('drag')) { cap.classList.remove('drag'); set(c.id, val[c.id]); } }; cap.addEventListener('pointerup', end); cap.addEventListener('pointercancel', end); cap.addEventListener('lostpointercapture', end);
  tr.addEventListener('click', e => { if (e.target !== cap) set(c.id, Math.round(from(e) * MAX)); });
  cap.addEventListener('keydown', e => { const k = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 3, PageDown: -3 }[e.key]; if (k) { e.preventDefault(); set(c.id, val[c.id] + k); } else if (e.key === 'Home') { e.preventDefault(); set(c.id, 0); } else if (e.key === 'End') { e.preventDefault(); set(c.id, MAX); } });
  $$('.st', d).forEach(b => b.onclick = () => set(c.id, val[c.id] + +b.dataset.d));
});
function set(id, v, dragging) {
  v = clamp(v, 0, MAX); const ch = v !== val[id]; val[id] = v; const o = el[id]; if (!dragging) o.d.style.setProperty('--p', v / MAX); o.d.classList.toggle('on', v > 0); o.out.textContent = songs(v); o.cap.setAttribute('aria-valuenow', v); o.cap.setAttribute('aria-valuetext', songs(v));
  if (ch) { o.v = 1; if (dragging && navigator.vibrate) try { navigator.vibrate(6); } catch (e) {} if (v) err(''); sheet(id); }
}
function chText() { CH.forEach(c => { const o = el[c.id]; o.txt.textContent = c.d[en() ? 1 : 0]; o.out.textContent = songs(val[c.id]); o.d.querySelector('[data-d="-1"]').setAttribute('aria-label', c.n + t(': ein Song weniger', ': one song less')); o.d.querySelector('[data-d="1"]').setAttribute('aria-label', c.n + t(': ein Song mehr', ': one song more')); }); }
$$('.pre button').forEach(b => b.onclick = () => { const p = b.dataset.p, S = { vocal: { vocal: 1 }, both: { mix: 1, master: 1 }, master: { master: 1 }, 0: {} }[p]; CH.forEach((c, i) => setTimeout(() => set(c.id, S[c.id] || 0), i * 70)); });

/* ---------- Vibe-Pad ---------- */
const pad = $('pad'), pc = $('padc'), px = pc.getContext('2d'); let vx = 0, vy = 0, vTouched = false, trail = [];
const vibeWord = (E = en()) => { const a = Math.abs(vx) < .22 ? '' : vx < 0 ? (E ? 'warm' : 'warm') : (E ? 'clear' : 'klar'), b = Math.abs(vy) < .22 ? '' : vy < 0 ? (E ? 'raw' : 'roh') : (E ? 'polished' : 'poliert'); const f = [a, b].filter(Boolean).join(E ? ' and ' : ' und '); const s = Math.hypot(vx, vy) > .82 ? (E ? 'very ' : 'sehr ') : ''; return f ? s + f : (E ? 'balanced' : 'ausgewogen'); };
function vibe(x, y, T = true) { vx = clamp(x, -1, 1); vy = clamp(y, -1, 1); if (T) vTouched = true; pad.style.setProperty('--px', vx.toFixed(3)); pad.style.setProperty('--py', vy.toFixed(3)); player.setVibe(vx, vy); const w = vibeWord(); $('vbw').textContent = w; pad.setAttribute('aria-valuenow', Math.round(vx * 100)); pad.setAttribute('aria-valuetext', w); if (T) sheet(); }
function padAt(e) { const r = pad.getBoundingClientRect(); vibe(((e.clientX - r.left) / r.width - .5) / .42, -((e.clientY - r.top) / r.height - .5) / .38); trail.push([(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, 1]); if (trail.length > 60) trail.shift(); }
let pd = false; pad.addEventListener('pointerdown', e => { pd = true; pad.setPointerCapture(e.pointerId); padAt(e); }); pad.addEventListener('pointermove', e => pd && padAt(e)); ['pointerup', 'pointercancel'].forEach(k => pad.addEventListener(k, () => pd = false));
pad.addEventListener('keydown', e => { const k = { ArrowLeft: [-.1, 0], ArrowRight: [.1, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1] }[e.key]; if (k) { e.preventDefault(); vibe(vx + k[0], vy + k[1]); } });
function padDraw(tt) {
  const [w, h, d] = fitC(pc); px.clearRect(0, 0, w, h); const nx = w / d < 300 ? 13 : 19, ny = 11, cx = (.5 + vx * .42) * w, cy = (.5 - vy * .38) * h, L = player.on ? player.level : 0;
  px.fillStyle = '#fff'; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { let x = (i + .5) / nx * w, y = (j + .5) / ny * h; const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy) + 1, k = Math.exp(-r / (70 * d)); const wob = Math.sin(r / (16 * d) - tt * .006) * k * (3 + L * 22) * d; x += dx / r * wob; y += dy / r * wob; px.globalAlpha = .16 + k * .7; const s = (1 + k * 1.6) * d; px.beginPath(); px.arc(x, y, s, 0, 6.29); px.fill(); }
  px.globalAlpha = 1; trail = trail.filter(p => (p[2] -= .035) > 0);
}

/* ---------- Tempo tippen ---------- */
let taps = []; const tap = $('tap');
function bpmShow(v) { $('bpm').textContent = v || '–'; }
tap.addEventListener('pointerdown', e => { hitTap(); }); tap.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); hitTap(); } });
function hitTap() {
  const n = performance.now(); if (taps.length && n - taps[taps.length - 1] > 2200) taps = []; taps.push(n); if (taps.length > 9) taps.shift(); tap.classList.add('hit'); setTimeout(() => tap.classList.remove('hit'), 60);
  const s = tap.querySelector('span'); s.dataset.noI18n = ''; if (taps.length < 3) { s.textContent = t('Bleib im Takt …', 'Stay on beat …'); return; }
  let b = 60000 / ((taps[taps.length - 1] - taps[0]) / (taps.length - 1)); b = clamp(Math.round(b), 40, 240); $('bpmi').value = b; bpmShow(b); s.textContent = 'BPM'; sheet('bpm');
}
$('bpmi').addEventListener('input', () => { const v = $('bpmi').value; bpmShow(v); sheet('bpm'); });
$$('#ex button').forEach(b => b.onclick = () => { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); sheet('ex'); });
$('date').min = new Date(Date.now() + 864e5).toISOString().slice(0, 10);

/* ---------- Session-Zettel ---------- */
const V = i => $(i).value.trim(), extras = () => $$('#ex button[aria-pressed=true]').map(b => b.dataset.x);
const dstr = (E = en()) => { const v = V('date'); return v ? new Date(v + 'T12:00').toLocaleDateString(E ? 'en-GB' : 'de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : ''; };
const EX = { 'Vocal-Tuning': 'Vocal tuning', Instrumental: 'Instrumental', Acapella: 'Acapella', 'Es eilt': 'It’s urgent' };
function rows(E = en()) {
  const r = []; CH.forEach(c => { if (val[c.id]) r.push([c.id, c.n, val[c.id] >= MAX ? '10+ Songs' : val[c.id] + (val[c.id] === 1 ? ' Song' : ' Songs')]); });
  if (vTouched) r.push(['vibe', E ? 'Sound' : 'Klang', vibeWord(E)]);
  const bk = [V('bpmi') && V('bpmi') + ' BPM', V('key')].filter(Boolean).join(', '); if (bk) r.push(['bpm', 'Tempo', bk]);
  if (V('title')) r.push(['title', 'Song', V('title')]); if (V('genre')) r.push(['genre', 'Genre', V('genre')]); const x = extras(); if (x.length) r.push(['ex', E ? 'Extras' : 'Dazu', x.map(k => E ? EX[k] : k).join(', ')]); if (dstr(E)) r.push(['date', E ? 'Needed by' : 'Bis', dstr(E)]);
  return r;
}
function sheet(hl) {
  const n = CH.reduce((a, c) => a + (val[c.id] ? 1 : 0), 0), r = rows(); $('shT').textContent = n ? (V('name') || t('Deine Session', 'Your session')) : t('Noch ganz still hier.', 'Pretty quiet in here.');
  const L = $('shL'); L.innerHTML = ''; if (!r.length) { const li = document.createElement('li'); li.innerHTML = '<span></span>'; li.firstChild.textContent = t('Zieh einen Fader hoch. Stille mastern kann nicht mal Adam.', 'Push a fader up. Not even Adam can master silence.'); li.firstChild.style.flex = '1'; L.appendChild(li); }
  r.forEach(([id, a, b]) => { const li = document.createElement('li'), x = document.createElement('span'), y = document.createElement('span'); x.textContent = a; y.textContent = b; li.append(x, y); if (id === hl) li.className = 'new'; L.appendChild(li); });
}
['title', 'genre', 'key', 'date', 'name'].forEach(i => $(i).addEventListener('input', () => sheet()));
function err(m, f) { const e = $('err'); e.dataset.noI18n = ''; e.hidden = !m; e.textContent = m; if (f) { $(f).setAttribute('aria-invalid', 'true'); $(f).focus(); } }
['name', 'mail'].forEach(i => $(i).addEventListener('input', () => { $(i).removeAttribute('aria-invalid'); err(''); }));

/* ---------- Absenden = Bounce ---------- */
function mailText() {
  const o = ['LEISTUNGEN']; CH.forEach(c => { if (val[c.id]) o.push('- ' + c.n + ': ' + (val[c.id] >= MAX ? '10+ Songs' : val[c.id] + (val[c.id] === 1 ? ' Song' : ' Songs'))); });
  o.push('', 'SONG'); const add = (k, v) => v && o.push(k + ': ' + v); add('Titel', V('title')); add('Genre', V('genre')); add('BPM', V('bpmi')); add('Tonart', V('key')); add('Klang', vTouched ? vibeWord(false) : ''); add('Referenz', V('ref')); add('Spuren', V('link')); add('Dazu gewünscht', extras().join(', ')); add('Gebraucht bis', dstr(false));
  if (V('msg')) o.push('', 'NACHRICHT', V('msg')); o.push('', 'KONTAKT', 'Name: ' + V('name'), 'E-Mail: ' + V('mail')); add('Instagram', V('insta')); return o.join('\n');
}
const view = v => ['shf', 'shb', 'shd', 'shx'].forEach(i => $(i).hidden = i !== v);
const bc = $('bnc'), bx = bc.getContext('2d');
function bounce(p) { const [w, h, d] = fitC(bc), n = 46, st = w / n; bx.clearRect(0, 0, w, h); for (let i = 0; i < n; i++) { const v = PEAKS.master.p[(i * 5) % NB], on = i / n < p, hh = Math.max(3 * d, v * h * (on ? 1 : .28)); bx.fillStyle = on ? ['#ffb347', '#ff6a2b', '#d92f74', '#7a35d9'][Math.floor(i / n * 4)] : '#2a2a31'; bx.fillRect(i * st, (h - hh) / 2, st * .55, hh); } $('bncn').textContent = Math.round(p * 100) + ' %'; }
let busy = false;
$('form').addEventListener('submit', async e => {
  e.preventDefault(); if (busy) return;
  if (!CH.some(c => val[c.id])) { err(t('Zieh mindestens einen Fader hoch. Gedanken lesen kann Adam noch nicht.', 'Push at least one fader up. Adam can’t read minds yet.')); $('con').scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }); el.vocal.cap.focus({ preventScroll: true }); return; }
  if (!V('name')) return err(t('Dein Name fehlt noch. Artist-Name zählt.', 'Your name is missing. Artist name counts.'), 'name'); if (!/^\S+@\S+\.\S{2,}$/.test(V('mail'))) return err(t('Die E-Mail sieht noch off aus.', 'That email looks a bit off.'), 'mail');
  if (V('link') && !/^https?:\/\//i.test(V('link'))) $('link').value = 'https://' + V('link');
  err(''); busy = true; view('shb'); let done = 0, ok = false, p = 0; const t0 = performance.now(), min = reduce ? 300 : 1900;
  const body = { name: V('name'), email: V('mail'), services: CH.filter(c => val[c.id]).map(c => c.n).join(', '), message: mailText(), website: V('website') };
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 20000);
  fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal }).then(r => r.json()).then(j => { ok = !!(j && j.ok); }).catch(() => {}).finally(() => { clearTimeout(to); done = 1; });
  (function tick() {
    const el2 = performance.now() - t0; const g = done ? Math.min(1, el2 / min) : Math.min(.9, el2 / min * .9); p += (g - p) * .2; if (g === 1 && p > .992) p = 1; bounce(p); if (p < 1) return requestAnimationFrame(tick);
    setTimeout(() => { busy = false; if (ok) { $('dT').textContent = 'Session ist raus.'; $('dP').textContent = t('Stark, ' + V('name').replace(/[.!?]+$/, '') + '. Adam schaut drüber und schickt dir ein Angebot an ' + V('mail') + '. Bis dahin: Finger weg vom Limiter.', 'Nice, ' + V('name').replace(/[.!?]+$/, '') + '. Adam will take a look and send a quote to ' + V('mail') + '. Until then: hands off the limiter.'); view('shd'); $('shd').focus({ preventScroll: true }); H && H.wave(); } else { $('mto').href = 'mailto:' + TO + '?subject=' + encodeURIComponent('Session-Anfrage: ' + V('name')) + '&body=' + encodeURIComponent(mailText()); view('shx'); $('shx').focus({ preventScroll: true }); } $('sheet').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 260);
  })();
});
$('again').onclick = () => { CH.forEach(c => set(c.id, 0)); ['title', 'genre', 'link', 'ref', 'msg', 'bpmi', 'key', 'date'].forEach(i => $(i).value = ''); $$('#ex button').forEach(b => b.setAttribute('aria-pressed', 'false')); bpmShow(''); vibe(0, 0, false); vTouched = false; sheet(); view('shf'); $('con').scrollIntoView({ block: 'center', behavior: 'smooth' }); };
$('bk').onclick = () => view('shf');
$('cpy').onclick = async () => { try { await navigator.clipboard.writeText(t('An: ', 'To: ') + TO + '\n\n' + mailText()); $('cpy').textContent = t('Kopiert', 'Copied'); } catch (e) { $('cpy').textContent = t('Kopieren geht hier nicht', 'Copying isn’t possible here'); } };

/* ---------- Menü, Reveals, Bild-Schleife ---------- */
const gh = $('gh'), mb = gh.querySelector('.gh-menu'); mb.onclick = () => mb.setAttribute('aria-expanded', gh.classList.toggle('open')); $$('.gh-nav a').forEach(a => a.addEventListener('click', () => { gh.classList.remove('open'); mb.setAttribute('aria-expanded', 'false'); }));
if (!reduce && 'IntersectionObserver' in window) { const R = $$('.hear-h>*,.dk,.sess-h>*,.about h2,.ab-t p,.faq-h,.faq details,.end-c'); const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' }); R.forEach(r => { r.classList.add('rv'); io.observe(r); }); }
const see = {}; [['wave', wc], ['pad', pad], ['con', $('con')], ['ab', $('adam')], ['hero', hero]].forEach(([k, n]) => new IntersectionObserver(e => { see[k] = e[0].isIntersecting; }, { rootMargin: '80px' }).observe(n));
const hb = $('hbg').firstElementChild; let bxp = 0, byp = 0, tmx = 0, tmy = 0, wake = 2; addEventListener('pointermove', e => { tmx = e.clientX / innerWidth - .5; tmy = e.clientY / innerHeight - .5; }, { passive: true });
function loop(tt) {
  requestAnimationFrame(loop); if (document.hidden) return; const sy = scrollY;
  if (!H || !see.hero) player.read();
  if (see.hero) { bxp += (-tmx * 22 - bxp) * .06; byp += (-tmy * 14 + sy * .22 - byp) * .12; if (!reduce) { hb.style.setProperty('--bx', bxp.toFixed(1) + 'px'); hb.style.setProperty('--by', byp.toFixed(1) + 'px'); } if (H) H.scroll(clamp(sy / hero.offsetHeight, 0, 1.1)); if (player.on) tvDraw(); if (H) { const st = hero.style; st.setProperty('--lx', H.lx.toFixed(0) + 'px'); st.setProperty('--ly', H.ly.toFixed(0) + 'px'); st.setProperty('--lp', H.pw.toFixed(2)); } }
  const k = H && see.hero ? H.kick : Math.min(1, (player.lv.drums || 0) * 1.7); root.style.setProperty('--kick', player.on ? k.toFixed(2) : 0);
  if (player.on && see.hero) ORDER.forEach(s => lbs[s].style.setProperty('--v', (player.lv[s] || 0).toFixed(2)));
  if (see.wave && (player.on || wake > 0)) { const m = waveDraw(); wake = m ? 20 : wake - 1; }
  if (see.pad) padDraw(tt);
  if (see.con) CH.forEach((c, i) => { const o = el[c.id], base = val[c.id] / MAX; let g = 0; if (val[c.id]) { const a = player.on ? c.src.reduce((s, k) => Math.max(s, player.lv[k] || 0), 0) : .5 + .5 * Math.abs(Math.sin(tt * .0051 + i * 1.7) * Math.sin(tt * .0083 + i)); g = (.3 + base * .7) * (.45 + a * .6); } o.v += (Math.min(1, g) - o.v) * (g > o.v ? .35 : .1); o.m.style.setProperty('--v', o.v.toFixed(3)); });
  if (see.ab && !reduce) { const r = $('adam').getBoundingClientRect(); $('abph').style.setProperty('--ay', (innerWidth > 760 ? clamp(r.top / innerHeight, -1, 1) * -.055 * r.height - .055 * r.height : 0).toFixed(1) + 'px'); }
}
onPlayer(() => { wake = 40; });
addEventListener('resize', () => { wake = 10; });
function lang() { chText(); modeText(); $('vbw').textContent = vibeWord(); sheet(); wake = 10; const p = $('play').querySelector('.pl-t'); p.textContent = player.on ? t('Loop aus', 'Loop off') : t('Loop an', 'Loop on'); }
addEventListener('ub-lang', lang);
CH.forEach(c => set(c.id, 0)); vibe(0, 0, false); lang(); tvFit(); requestAnimationFrame(loop);
addEventListener('load', tvFit); setTimeout(ready, 6500);
if (document.readyState === 'complete') boot(); else setTimeout(boot, 30);
