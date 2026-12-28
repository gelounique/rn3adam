/* rn3adam · Hero: Logo aus 3D-Partikeln vor dem Studiofoto (Look wie die Logos auf setup.uniquebaby.de).
   Jeder Buchstabe hängt an einer Spur und bewegt sich zum Song. Stumm = die Partikel fallen zur Flatline. */
import * as THREE from 'three';
import { LETTERS, BARS } from './logo-data.js';
import { player } from './engine.js';

const U = 1 / 100, CX = 1919, CY = 1080;
const STEM = ['drums', 'bass', 'vox', 'keys', 'hats', 'pad', 'm'];
const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

/* Punkte aus den Logo-Flächen ziehen: ein Teil sitzt auf der Kante, damit die Form scharf bleibt */
function sample(total) {
  const S = .5, W = Math.ceil(2920 * S), H = Math.ceil(590 * S), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true });
  const parts = LETTERS.map(([, d], i) => ({ i, bar: -1, path: new Path2D(d) }));
  BARS.forEach((b, i) => { const p = new Path2D(), r = (b[1] - b[0]) / 2; p.arc(b[0] + r, b[2] + r, r, Math.PI, 0); p.arc(b[0] + r, b[3] - r, r, 0, Math.PI); p.closePath(); parts.push({ i: 6, bar: i, path: p, y0: b[2], y1: b[3] }); });
  let sum = 0; const box = Array.from({ length: 7 }, () => [1e9, -1e9, 1e9, -1e9]);
  parts.forEach(p => {
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H); x.setTransform(S, 0, 0, S, -462 * S, -786 * S); x.fillStyle = '#fff'; x.fill(p.path, 'evenodd');
    const d = x.getImageData(0, 0, W, H).data, on = (a, b) => a >= 0 && b >= 0 && a < W && b < H && d[(b * W + a) * 4 + 3] > 127; p.f = []; p.e = [];
    for (let b = 0; b < H; b++) for (let a = 0; a < W; a++) if (on(a, b)) { p.f.push(a, b); if (!on(a - 1, b) || !on(a + 1, b) || !on(a, b - 1) || !on(a, b + 1)) p.e.push(a, b); const q = box[p.i], X = a / S + 462, Y = b / S + 786; q[0] = Math.min(q[0], X); q[1] = Math.max(q[1], X); q[2] = Math.min(q[2], Y); q[3] = Math.max(q[3], Y); }
    sum += p.f.length;
  });
  const pos = [], inf = [], R = Math.random;
  parts.forEach(p => {
    const n = Math.round(total * p.f.length / sum * (p.bar >= 0 ? 1.35 : .94)); for (let k = 0; k < n; k++) {
      const br = p.bar >= 0, edge = R() < (br ? .5 : .42), a = edge ? p.e : p.f, j = (R() * (a.length / 2) | 0) * 2, X = (a[j] + R()) / S + 462, Y = (a[j + 1] + R()) / S + 786, z = edge ? (R() < .7 ? 1 : -1) * (br ? .18 : .42) + (R() - .5) * .14 : (R() - .5) * (br ? .4 : .95);
      pos.push((X - CX) * U, -(Y - CY) * U, z); inf.push(p.i, p.bar, p.bar < 0 ? 0 : 1 - (Y - p.y0) / (p.y1 - p.y0));
    }
  });
  return { pos, inf, box: box.map(b => ({ x: ((b[0] + b[1]) / 2 - CX) * U, y: -((b[2] + b[3]) / 2 - CY) * U, w: (b[1] - b[0]) * U, h: (b[3] - b[2]) * U })) };
}

const VS = `
attribute vec3 aR; attribute vec3 aI;
uniform float uL[8],uM[8],uX[8],uB[15]; uniform vec2 uO[8],uC[8]; uniform vec4 uP; uniform float uT,uIn,uK,uW,uS,uPx,uA,uMo;
varying float vA; varying vec3 vC;
vec3 stud(float k){vec3 a=vec3(1.,.72,.34),b=vec3(1.,.42,.18),c=vec3(.93,.24,.5),d=vec3(.58,.36,1.);return k<.36?mix(a,b,k/.36):k<.7?mix(b,c,(k-.36)/.34):mix(c,d,(k-.7)/.3);}
void main(){
  int li=int(aI.x+.5); float l=uL[li],mu=uM[li],bx=uX[li],f=0.,w=0.,hot=l; vec3 p=position; vec2 c=uC[li],o=uO[li]; float sz=.62+aR.y*.95;
  float tw=.4+.6*fract(aR.x*7.31);
  if(li==7){ p+=vec3(sin(uT*.21+aR.x*40.),cos(uT*.17+aR.y*31.),sin(uT*.15+aR.z*23.))*.5; p.z+=uK*2.*aR.x; sz*=.8; tw*=.42; hot=uK*.6; }
  else {
    float k=(p.x+14.55)/29.1;
    p+=.035*uMo*vec3(sin(uT*1.3+aR.x*40.),cos(uT*1.1+aR.y*30.),sin(uT*.9+aR.z*20.));
    p.z+=uMo*(sin(p.x*.5-uT*.9)*.28);
    vec2 r=p.xy-c;
    /* jede Spur hat ihre eigene Bewegung */
    if(li==0){ p.xy+=r*l*l*.34*aR.x; p.z+=l*l*(aR.z-.2)*4.6; }
    else if(li==1){ p.y+=sin(p.x*1.5+uT*6.)*l*.42; p.z+=cos(p.x*1.2+uT*6.)*l*1.5; }
    else if(li==2){ p.x+=sin(p.y*2.3+uT*7.)*l*.3; p.z+=sin(p.y*1.7-uT*5.)*l*1.5; p.xy+=(aR.xy-.5)*l*.35; }
    else if(li==3){ float d=length(r); p.z+=sin(d*3.6-uT*9.)*l*1.5; p.y+=sin(d*3.6-uT*9.)*l*.13; }
    else if(li==4){ p.xy+=(aR.yz-.5)*l*1.15*step(.45,aR.x); p.z+=(aR.x-.5)*l*4.; sz*=1.+l*2.2*step(.8,fract(aR.z*13.+uT*3.)); }
    else if(li==5){ p.xy+=r*l*.2; p.z+=sin(uT*1.6+aR.x*6.28)*l*1.3; }
    else { sz*=.78; float b=uB[int(aI.y+.5)]; p.y+=(aI.z-.35)*b*1.9; p.z+=b*(aR.x-.25)*2.6; hot=max(l*.4,b); }
    /* Kick: Druckwelle läuft durchs ganze Logo */
    vec2 q=(p.xy+o)*vec2(1.,1.4); w=exp(-pow(length(q)-uW*30.,2.)*.35)*uK; p.z+=w*2.4*(.4+aR.y); p.xy+=normalize(q+.001)*w*.22;
    p.xy+=o;
    vec2 d2=p.xy-uP.xy; f=exp(-dot(d2,d2)/uP.w)*uP.z; p.xy+=normalize(d2+.001)*f*(.35+aR.x*1.25); p.z+=f*(aR.y-.15)*4.;
    p+=(aR-.5)*vec3(6.,5.,12.)*bx;
    float m=smoothstep(0.,1.,clamp(mu*1.5-aR.x*.5,0.,1.)); vec3 fl=vec3(p.x,-.62+o.y+(aR.y-.5)*.1+sin(p.x*4.+uT*2.4)*.035,(aR.z-.5)*.5); p=mix(p,fl,m); p.y+=sin(m*3.1416)*(aR.y-.5)*3.; tw*=mix(1.,.5,m); hot*=1.-m;
    vC=mix(vec3(.97,.965,.98),stud(k),clamp(hot*1.05+f*.55+w*.5,0.,.92));
  }
  if(li==7) vC=mix(vec3(.95,.9,.88),vec3(1.,.55,.25),hot);
  /* Einflug aus dem Raum */
  float e=clamp((uIn-aR.x*.42)/.58,0.,1.); e=1.-pow(1.-e,3.4); vec3 s=vec3((aR.y-.5)*66.,(aR.z-.5)*34.,(aR.x-.5)*46.+8.); float an=(1.-e)*(1.6+aR.z*1.4); s.xy=mat2(cos(an),-sin(an),sin(an),cos(an))*s.xy; p=mix(s,p,e);
  p+=(aR-.5)*vec3(24.,20.,60.)*uS*uS; p.y+=uS*uS*6.*aR.y;
  vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
  gl_PointSize=max(1.2,sz*uPx*(1.+w*.9+f*.7+hot*.35)*(64./max(8.,-mv.z)));
  vA=tw*uA*(1.-uS*.75)*(1.+w*.6+f*.5);
}`;
const FS = `varying float vA; varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.12,d)*min(1.,vA); gl_FragColor=vec4(vC*a,a); }`;

export function initHero({ canvas, slot, hero, onLetter, onPluck, reduce }) {
  const mobile = matchMedia('(max-width:760px)').matches; let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'high-performance' }); } catch (e) { return null; }
  renderer.setClearColor(0, 0); const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 1, 400), root = new THREE.Group(), spin = new THREE.Group(); root.add(spin); scene.add(root);
  const N = mobile ? 22000 : 48000, DN = mobile ? 260 : 620, S = sample(N), n = S.pos.length / 3;
  const all = S.box.map((b, i) => ({ i, stem: STEM[i], ...b, dx: 0, dy: 0, lv: 0, mu: 0, ex: 0, vx: 0 })), letters = all.slice(0, 6);
  for (let i = 0; i < DN; i++) { S.pos.push((Math.random() - .5) * 46, (Math.random() - .5) * 26, (Math.random() - .5) * 34); S.inf.push(7, 0, 0); }
  const tot = S.pos.length / 3, rnd = new Float32Array(tot * 3); for (let i = 0; i < rnd.length; i++) rnd[i] = Math.random();
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(S.pos, 3)); geo.setAttribute('aI', new THREE.Float32BufferAttribute(S.inf, 3)); geo.setAttribute('aR', new THREE.BufferAttribute(rnd, 3));
  const V2 = () => new THREE.Vector2(), u = { uL: { value: new Float32Array(8) }, uM: { value: new Float32Array(8) }, uX: { value: new Float32Array(8) }, uB: { value: new Float32Array(15) }, uO: { value: Array.from({ length: 8 }, V2) }, uC: { value: Array.from({ length: 8 }, V2) }, uP: { value: new THREE.Vector4(0, 0, 0, 1.6) }, uT: { value: 0 }, uIn: { value: 0 }, uK: { value: 0 }, uW: { value: 0 }, uS: { value: 0 }, uPx: { value: 3 }, uA: { value: 1 }, uMo: { value: reduce ? 0 : 1 } };
  all.forEach((o, i) => u.uC.value[i].set(o.x, o.y));
  const pts = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: FS, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor })); pts.frustumCulled = false; spin.add(pts);

  /* ---------- Layout: DOM gibt den Platz vor ---------- */
  let W = 1, H = 1, ppu = 1, ox = 0, oy = 0, fit = 1, two = false, q = 1, D = 64;
  function layout() {
    const r = hero.getBoundingClientRect(), s = slot.getBoundingClientRect(), pr = Math.min(devicePixelRatio || 1, mobile ? 2 : 1.75) * q; W = r.width; H = r.height; renderer.setPixelRatio(pr); renderer.setSize(W, H, false);
    cam.aspect = W / H; two = s.width / s.height < 3; ppu = H / (2 * D * Math.tan(cam.fov * Math.PI / 360)); cam.position.set(0, 0, D); cam.updateProjectionMatrix();
    ox = (s.left + s.width / 2 - r.left - W / 2) / ppu; oy = -(s.top + s.height / 2 - r.top - H / 2) / ppu; fit = s.width / ppu / (two ? 17.4 : 29.2); root.position.set(ox, oy, 0); root.scale.setScalar(fit);
    u.uPx.value = pr * clamp(fit * ppu * (two ? .082 : .055), 1.3, 3.1);
    all.forEach((o, i) => { const t = i < 3; o.dx = two ? (t ? 5.96 : -5.96) : 0; o.dy = two ? (t ? 2.95 : -2.95) : 0; u.uO.value[i].set(o.dx, o.dy); });
    api.onLayout && api.onLayout(letters.map(o => ({ stem: o.stem, x: W / 2 + (ox + (o.x + o.dx) * fit) * ppu, y: H / 2 - (oy + (o.y + o.dy - o.h / 2) * fit) * ppu })), two);
  }

  /* ---------- Eingaben ---------- */
  let cx = 0, cy = 0, inside = false, lastX = null, col = null, push = 0, drag = null, rx = 0, ry = 0, wx = 0, wy = 0, scroll = 0;
  const loc = e => { const r = canvas.getBoundingClientRect(); return [((e.clientX - r.left - W / 2) / ppu - ox) / fit, (-(e.clientY - r.top - H / 2) / ppu - oy) / fit]; };
  const at = (x, y) => all.find(o => Math.abs(x - o.x - o.dx) < o.w / 2 + .06 && Math.abs(y - o.y - o.dy) < o.h / 2 + .25) || null;
  hero.addEventListener('pointermove', e => {
    const [x, y] = loc(e); inside = true; const v = lastX === null ? 0 : Math.hypot(x - cx, y - cy); cx = x; cy = y; const o = at(x, y);
    if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.m += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY; if (drag.rot) { wy = dx * .0062; wx = dy * .004; ry += wy; rx = clamp(rx + wx, -.8, .8); } }
    if (!(drag && drag.rot)) { push = Math.min(1, push + v * .55); const c = o ? Math.round((x - o.dx) / .55) : null; if (c !== null && c !== col && v > .02) onPluck && onPluck(((x - o.dx) + 14.55) / 29.1, clamp(.2 + v * .5, 0, 1)); col = c; }
    lastX = x; if (e.pointerType !== 'touch') canvas.style.cursor = drag ? 'grabbing' : o ? 'pointer' : 'grab';
  }, { passive: true });
  hero.addEventListener('pointerleave', () => { inside = false; lastX = null; col = null; });
  canvas.addEventListener('pointerdown', e => { const [x, y] = loc(e), o = at(x, y), tch = e.pointerType === 'touch'; lastX = x; cx = x; cy = y; if (tch) push = .7; drag = { x: e.clientX, y: e.clientY, m: 0, o, rot: !tch || !o }; if (!tch) try { canvas.setPointerCapture(e.pointerId); } catch (z) {} });
  const up = e => { const d = drag; drag = null; if (e.pointerType === 'touch') { lastX = null; inside = false; } if (d && e.type === 'pointerup' && d.m < 9 && d.o) { boom(d.o); if (d.o.stem !== 'm') onLetter && onLetter(d.o.stem); } };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  function boom(o, k = 6.5) { o.vx += k; onPluck && onPluck((o.x + 14.55) / 29.1, .7); }

  /* ---------- Bild ---------- */
  let tt = 0, last = 0, raf = 0, vis = true, intro = reduce ? 9 : -99, started = false, slow = 0, kick = 0, pk = 0, wave = 1;
  function frame(now) { raf = requestAnimationFrame(frame); const ms = now - last; last = now; step(Math.min(.05, ms / 1000 || .016)); if (tt > 3 && ms < 200) { slow = ms > 30 ? slow + 1 : Math.max(0, slow - .5); if (slow > 45 && q > .55) { q = Math.max(.55, q * .82); slow = 0; layout(); } } }
  function step(dt, dry) {
    tt += dt; intro += dt; const L = player.read(), on = player.on, dr = L.drums || 0;
    kick *= Math.exp(-dt * 5.5); wave += dt; if (on && !player.muted.drums && dr > pk + .07 && dr > .2) { if (kick < .5) wave = 0; kick = Math.min(1, dr * 1.7); } pk = dr; api.kick = kick;
    if (!drag || !drag.rot) { ry += wy; rx += wx; wy *= Math.exp(-dt * 3.4); wx *= Math.exp(-dt * 6); ry += (Math.round(ry / (Math.PI * 2)) * Math.PI * 2 - ry) * Math.min(1, dt * 1.7); rx *= Math.exp(-dt * 2.4); } else { wy *= .8; wx *= .8; }
    const mv = reduce ? 0 : 1; spin.rotation.y = damp(spin.rotation.y, ry - .1 + Math.sin(tt * .34) * .2 * mv + (inside ? clamp(cx / 15, -1, 1) * .12 : 0), drag ? 26 : 4, dt); spin.rotation.x = damp(spin.rotation.x, rx + .06 + Math.sin(tt * .27 + 1) * .06 * mv - (inside ? clamp(cy / 8, -1, 1) * .06 : 0), drag ? 26 : 4, dt); root.position.y = oy;
    push *= Math.exp(-dt * 1.9); u.uP.value.x = damp(u.uP.value.x, cx, 18, dt); u.uP.value.y = damp(u.uP.value.y, cy, 18, dt); u.uP.value.z = damp(u.uP.value.z, inside || push > .02 ? .22 * (inside ? 1 : 0) + push * .95 : 0, 9, dt);
    all.forEach((o, i) => { const muted = on && o.stem !== 'm' && player.muted[o.stem] ? 1 : 0, lv = on && !muted ? (o.stem === 'm' ? player.level * 1.2 : Math.min(1, (L[o.stem] || 0) * 1.15)) : 0; o.lv = damp(o.lv, lv, lv > o.lv ? 34 : 11, dt); o.mu = damp(o.mu, muted, 4.2, dt); o.vx += (-o.ex * 42 - o.vx * 6.4) * dt; o.ex += o.vx * dt; u.uL.value[i] = o.lv; u.uM.value[i] = o.mu; u.uX.value[i] = Math.max(-.12, o.ex); });
    const sp = on ? player.spectrum() : null; for (let i = 0; i < 15; i++) { let g = Math.max(0, Math.sin(tt * 1.7 + i * .72)) * .05 * mv; if (sp) { const f0 = Math.floor(2 * Math.pow(1.36, i)), f1 = Math.max(f0 + 1, Math.floor(2 * Math.pow(1.36, i + 1))); g = 0; for (let j = f0; j < f1; j++) g += sp[Math.min(1023, j)]; g = Math.max(0, g / (f1 - f0) / 255 * (1 + i * .02) - .3) * 1.5; } const b = u.uB.value; b[i] = damp(b[i], g, g > b[i] ? 30 : 9, dt); }
    u.uT.value = tt; u.uIn.value = clamp(intro / 2.3, 0, 1); u.uK.value = reduce ? 0 : kick; u.uW.value = wave; u.uS.value = scroll;
    if (dry) return; renderer.render(scene, cam); if (!started) { started = true; api.onFirst && api.onFirst(); }
  }
  const api = {
    kick: 0, count: n, onLayout: null, onFirst: null, layout, step, dbg: { set ry(v) { ry = v; }, move(x, y, p) { inside = true; cx = x; cy = y; push = p || 0; } },
    pop(stem) { const o = letters.find(l => l.stem === stem); if (o) boom(o); }, wave() { all.forEach((o, i) => setTimeout(() => boom(o, 5), i * 60)); },
    intro() { if (intro < 0) intro = 0; }, scroll(v) { scroll = reduce ? 0 : clamp(v, 0, 1); },
    run(v) { if (v === vis && raf) return; vis = v; cancelAnimationFrame(raf); raf = 0; if (v) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  };
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); hero.classList.remove('gl'); }); canvas.addEventListener('webglcontextrestored', () => location.reload());
  return api;
}
