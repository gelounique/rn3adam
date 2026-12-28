/* rn3adam · Hero: Der ganze Name ist eine Wellenform aus Lamellen.
   Von vorne Logo, von der Seite Klang. Stumm = Flatline. Eine hängende Glühbirne macht das Licht. */
import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { LETTERS, BARS } from './logo-data.js';
import { player } from './engine.js';

const U = 1 / 100, CX = 1919, CY = 1080, MID = -.62, PITCH = 39.33 / 3 * U, RF = 4.25 * U, RM = 13.17 * U, DEEP = 1.7;
const MAP = { r: 'drums', n: 'bass', drei: 'vox', 'a-1': 'keys', d: 'hats', 'a-2': 'pad' };
const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

/* Buchstabe in senkrechte Streifen schneiden (even-odd) */
function slice(d) {
  const p = new SVGLoader().parse('<svg xmlns="http://www.w3.org/2000/svg"><path d="' + d + '"/></svg>').paths[0], polys = p.subPaths.map(s => s.getPoints(10));
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; polys.forEach(q => q.forEach(v => { x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }));
  const w = x1 - x0, n = Math.max(1, Math.round((w * U - 2 * RF) / PITCH)), st = (w - 2 * RF / U) / n, out = [];
  for (let i = 0; i <= n; i++) {
    const x = clamp(x0 + RF / U + i * st, x0 + .5, x1 - .5), ys = [];
    polys.forEach(q => { for (let j = 0, k = q.length - 1; j < q.length; k = j++) { const a = q[k], b = q[j]; if ((a.x > x) !== (b.x > x)) ys.push(a.y + (x - a.x) / (b.x - a.x) * (b.y - a.y)); } }); ys.sort((a, b) => a - b);
    for (let j = 0; j + 1 < ys.length; j += 2) if (ys[j + 1] - ys[j] > 7) out.push([(x - CX) * U, -(ys[j + 1] - CY) * U, -(ys[j] - CY) * U]);
  }
  return { fins: out, x: ((x0 + x1) / 2 - CX) * U, y: -((y0 + y1) / 2 - CY) * U, w: w * U, h: (y1 - y0) * U };
}

export function initHero({ canvas, slot, hero, onLetter, onPluck, reduce }) {
  const mobile = matchMedia('(max-width:760px)').matches; let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' }); } catch (e) { return null; }
  renderer.setClearColor(0, 0); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = !mobile; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 1, 400), root = new THREE.Group(), spin = new THREE.Group(); root.add(spin); scene.add(root);

  /* ---------- Lamellen ---------- */
  const letters = [], fins = [];
  LETTERS.forEach(([id, d], i) => { const s = slice(d), o = { id, i, stem: MAP[id], x: s.x, y: s.y, w: s.w, h: s.h, dx: 0, dy: 0, amp: 0, va: 0, lv: 0, hov: 0, mu: 0 }; letters.push(o); s.fins.forEach(f => fins.push({ o, x: f[0], b: f[1], t: f[2], R: RF })); });
  const mx0 = (BARS[0][0] + BARS[14][1]) / 2, mO = { id: 'm', i: 6, stem: 'm', x: (mx0 - CX) * U, y: 0, w: (BARS[14][1] - BARS[0][0]) * U, h: 5.3, dx: 0, dy: 0, amp: 0, va: 0, lv: 0, hov: 0, mu: 0 };
  BARS.forEach((b, i) => fins.push({ o: mO, bar: i, x: ((b[0] + b[1]) / 2 - CX) * U, b: -(b[3] - CY) * U, t: -(b[2] - CY) * U, R: RM }));
  const all = letters.concat(mO), N = fins.length;
  fins.forEach((f, i) => { f.z = 0; f.vz = 0; f.vib = 0; f.ph = i * 2.4; f.s = 0; f.vs = 0; f.col = clamp((f.x + 14.55) / 29.1, 0, 1); f.r = Math.sin(i * 91.7) * .5 + .5; });
  const base = (() => {
    const s = new THREE.Shape(); s.absarc(0, 1, 1, 0, Math.PI, false); s.absarc(0, -1, 1, Math.PI, Math.PI * 2, false);
    const g = new THREE.ExtrudeGeometry(s, { depth: DEEP - .1, bevelEnabled: true, bevelThickness: .05, bevelSize: .3, bevelOffset: -.3, bevelSegments: 2, curveSegments: mobile ? 6 : 9 }); g.translate(0, 0, -(DEEP - .1) / 2); g.deleteAttribute('uv');
    const p = g.attributes.position, sd = new Float32Array(p.count); for (let i = 0; i < p.count; i++) { sd[i] = p.getY(i) > 0 ? 1 : -1; p.setY(i, p.getY(i) - sd[i]); } g.setAttribute('side', new THREE.BufferAttribute(sd, 1)); return g;
  })();
  const geo = new THREE.InstancedBufferGeometry(); for (const k in base.attributes) geo.setAttribute(k, base.attributes[k]); geo.index = base.index; geo.instanceCount = N;
  const A = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), B = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); A.setUsage(THREE.DynamicDrawUsage); B.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('iA', A); geo.setAttribute('iB', B);
  const HEAD = 'attribute float side;attribute vec4 iA;attribute vec4 iB;varying vec4 vF;varying float vZ;\n', BEG = 'vec3 transformed=vec3(position.x*iB.y+iA.x,position.y*iB.y+(side>0.?iA.z:iA.y),position.z+iB.x);vF=vec4(iB.z,iB.w,iA.w,transformed.y);vZ=position.z;';
  const patch = sh => { sh.vertexShader = HEAD + sh.vertexShader.replace('#include <begin_vertex>', BEG); };
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xf1ece6, roughness: .46, metalness: 0, clearcoat: .35, clearcoatRoughness: .35 });
  mat.onBeforeCompile = sh => {
    patch(sh);
    sh.fragmentShader = 'varying vec4 vF;varying float vZ;\nvec3 stud(float k){vec3 a=vec3(1.,.47,.1),b=vec3(1.,.17,.05),c=vec3(.75,.045,.2),d=vec3(.24,.06,.78);return k<.36?mix(a,b,k/.36):k<.7?mix(b,c,(k-.36)/.34):mix(c,d,(k-.7)/.3);}\n' + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat bk=smoothstep(-.9,.86,vZ);diffuseColor.rgb*=mix(.12,1.,bk)*mix(1.,.16,vF.y);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=stud(vF.z)*(vF.x*(1.5-.95*bk)+.75*(1.-bk)*(1.-bk))*(1.-vF.y);');
  };
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true;
  const dm = new THREE.MeshDistanceMaterial(); dm.onBeforeCompile = sh => { sh.vertexShader = 'varying vec4 vF;varying float vZ;attribute float side;attribute vec4 iA;attribute vec4 iB;\n' + sh.vertexShader.replace('#include <begin_vertex>', BEG); }; mesh.customDistanceMaterial = dm;
  spin.add(mesh);

  /* ---------- Licht: Glühbirne am Kabel, dazu das Violett aus dem Raum ---------- */
  scene.add(new THREE.HemisphereLight('#ffe9d6', '#4a1a90', .62));
  const front = new THREE.DirectionalLight('#fff3ea', .62); front.position.set(-2, 3, 9); scene.add(front);
  const side = new THREE.DirectionalLight('#b03cff', 1.25); side.position.set(9, -1.5, 2.4); scene.add(side);
  const bulbL = new THREE.PointLight('#ffa550', 60, 0, 1.55); if (!mobile) { bulbL.castShadow = true; bulbL.shadow.mapSize.set(1024, 1024); bulbL.shadow.camera.near = .3; bulbL.shadow.camera.far = 40; bulbL.shadow.bias = -.004; bulbL.shadow.normalBias = .03; bulbL.shadow.radius = 3; } scene.add(bulbL);
  const bulb = new THREE.Group(); scene.add(bulb);
  const prof = [[0, -1.02], [.2, -1], [.42, -.88], [.58, -.66], [.64, -.4], [.6, -.12], [.47, .2], [.33, .46], [.25, .66], [.24, .8]].map(p => new THREE.Vector2(p[0], p[1]));
  const glass = new THREE.Mesh(new THREE.LatheGeometry(new THREE.SplineCurve(prof).getPoints(40), 40), new THREE.MeshPhysicalMaterial({ color: '#ffcf8f', transparent: true, opacity: .3, roughness: .06, metalness: 0, emissive: '#ff9a3c', emissiveIntensity: .32, side: THREE.DoubleSide, depthWrite: false }));
  const sock = new THREE.Mesh(new THREE.CylinderGeometry(.27, .25, .5, 28), new THREE.MeshStandardMaterial({ color: '#141216', roughness: .4, metalness: .5 })); sock.position.y = 1.02;
  const filPts = []; for (let i = 0; i <= 60; i++) { const k = i / 60, a = k * Math.PI * 2 * 3; filPts.push(new THREE.Vector3(Math.sin(a) * .15, .42 - Math.abs(Math.cos(a * .5)) * .95, Math.cos(a) * .15)); }
  const filM = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.9, 1.1), toneMapped: true }), fil = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(filPts), 120, .017, 6), filM);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 1, 8), new THREE.MeshStandardMaterial({ color: '#0c0b0d', roughness: .8 })); scene.add(cord); bulb.add(glass, sock, fil);
  const hc = document.createElement('canvas'); hc.width = hc.height = 256; { const c = hc.getContext('2d'), g = c.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(255,214,150,1)'); g.addColorStop(.09, 'rgba(255,176,90,.62)'); g.addColorStop(.28, 'rgba(255,130,46,.2)'); g.addColorStop(.6, 'rgba(255,90,30,.05)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); }
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(hc), depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })); halo.renderOrder = 5; scene.add(halo);

  /* ---------- Layout: DOM gibt den Platz vor ---------- */
  let W = 1, H = 1, ppu = 1, ox = 0, oy = 0, fit = 1, two = false, q = 1, D = 64, topY = 10;
  function layout() {
    const r = hero.getBoundingClientRect(), s = slot.getBoundingClientRect(); W = r.width; H = r.height;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 2 : 1.75) * q); renderer.setSize(W, H, false);
    cam.aspect = W / H; two = s.width / s.height < 3; ppu = H / (2 * D * Math.tan(cam.fov * Math.PI / 360)); cam.position.set(0, 0, D); cam.updateProjectionMatrix();
    ox = (s.left + s.width / 2 - r.left - W / 2) / ppu; oy = -(s.top + s.height / 2 - r.top - H / 2) / ppu; topY = H / 2 / ppu;
    fit = s.width / ppu / (two ? 17.4 : 29.2); root.position.set(ox, oy, 0); root.scale.setScalar(fit); bulb.scale.setScalar(fit * (two ? 1.35 : 1.12));
    all.forEach(o => { const t = o.i < 3; o.dx = two ? (t ? 5.96 : -5.96) : 0; o.dy = two ? (t ? 2.95 : -2.95) : 0; });
    api.onLayout && api.onLayout(letters.map(o => ({ stem: o.stem, x: W / 2 + (ox + (o.x + o.dx) * fit) * ppu, y: H / 2 - (oy + (o.y + o.dy - o.h / 2) * fit) * ppu })), two);
  }

  /* ---------- Eingaben ---------- */
  let cx = 0, cy = 0, inside = false, lastX = null, lastY = 0, speed = 0, drag = null, rx = 0, ry = 0, wx = 0, wy = 0, hovO = null, scroll = 0, touchT = 0;
  const loc = e => { const r = canvas.getBoundingClientRect(); return [((e.clientX - r.left - W / 2) / ppu - ox) / fit, (-(e.clientY - r.top - H / 2) / ppu - oy) / fit]; };
  const at = (x, y) => all.find(o => Math.abs(x - o.x - o.dx) < o.w / 2 + .06 && Math.abs(y - o.y - o.dy) < o.h / 2 + .25) || null;
  function strum(x0, x1, y, sp) {
    const a = Math.min(x0, x1), b = Math.max(x0, x1), hit = new Set();
    for (const f of fins) { const x = f.x + f.o.dx; if (x < a || x > b || y < f.b + f.o.dy - .35 || y > f.t + f.o.dy + .35) continue; f.vib = Math.min(1, f.vib + .35 + sp * .5); f.vz -= 9 + sp * 16; hit.add(Math.round(f.x / (PITCH * 4))); }
    if (hit.size && onPluck) { const k = [...hit]; onPluck((k[k.length - 1] * PITCH * 4 + 14.55) / 29.1, clamp(.25 + sp * .6, 0, 1)); }
  }
  hero.addEventListener('pointermove', e => {
    const [x, y] = loc(e); inside = true; cx = x; cy = y;
    if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.m += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY; if (drag.rot) { wy = dx * .0062; wx = dy * .004; ry += wy; rx = clamp(rx + wx, -.7, .7); } }
    if (lastX !== null && !(drag && drag.rot)) { speed = clamp(Math.abs(x - lastX) * .7, 0, 1); strum(lastX, x, (y + lastY) / 2, speed); }
    lastX = x; lastY = y; if (e.pointerType !== 'touch') { hovO = at(x, y); canvas.style.cursor = drag ? 'grabbing' : hovO ? 'pointer' : 'grab'; }
  }, { passive: true });
  hero.addEventListener('pointerleave', () => { inside = false; lastX = null; hovO = null; });
  canvas.addEventListener('pointerdown', e => { const [x, y] = loc(e), o = at(x, y), tch = e.pointerType === 'touch'; lastX = x; lastY = y; cx = x; cy = y; touchT = tch ? 1 : 0; drag = { x: e.clientX, y: e.clientY, m: 0, o, rot: !tch || !o }; if (!tch) try { canvas.setPointerCapture(e.pointerId); } catch (z) {} });
  const up = e => { const d = drag; drag = null; if (e.pointerType === 'touch') { lastX = null; inside = false; } if (d && e.type === 'pointerup' && d.m < 9 && d.o) { pop(d.o); if (d.o.stem !== 'm') onLetter && onLetter(d.o.stem); } };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  function pop(o) { fins.forEach(f => { if (f.o === o) { f.vz -= 26 + f.r * 16; f.vib = 1; f.vs -= 5; } }); onPluck && onPluck((o.x + 14.55) / 29.1, .7); }

  /* ---------- Bild ---------- */
  let tt = 0, last = 0, raf = 0, vis = true, intro = reduce ? 9 : -99, started = false, slow = 0, kick = 0, pk = 0, bxp = 0, byp = 9, bvx = 0, bvy = 0, tilt = 0, light = 0;
  function frame(now) { raf = requestAnimationFrame(frame); const ms = now - last; last = now; const dt = Math.min(.05, ms / 1000 || .016); step(dt); if (tt > 3 && ms < 200) { slow = ms > 30 ? slow + 1 : Math.max(0, slow - .5); if (slow > 45 && q > .6) { q = Math.max(.6, q * .82); slow = 0; if (renderer.shadowMap.enabled && q < .7) { bulbL.castShadow = false; } layout(); } } }
  function step(dt, dry) {
    tt += dt; intro += dt; const L = player.read(), on = player.on, mv = reduce ? 0 : 1, dr = L.drums || 0;
    kick = Math.max(kick * Math.exp(-dt * 8), dr > pk + .07 ? Math.min(1, dr * 1.8) : 0); pk = dr; api.kick = kick;
    if (!drag || !drag.rot) { ry += wy; rx += wx; wy *= Math.exp(-dt * 3.4); wx *= Math.exp(-dt * 6); ry += (Math.round(ry / (Math.PI * 2)) * Math.PI * 2 - ry) * Math.min(1, dt * 1.7); rx *= Math.exp(-dt * 2.4); } else { wy *= .8; wx *= .8; }
    spin.rotation.y = damp(spin.rotation.y, ry + Math.sin(tt * .42) * .2 * mv + (inside ? clamp(cx / 15, -1, 1) * .1 : 0), drag ? 26 : 5, dt);
    spin.rotation.x = damp(spin.rotation.x, rx + .05 + Math.sin(tt * .31 + 1) * .045 * mv - scroll * .5, drag ? 26 : 5, dt);
    root.position.y = oy + scroll * 5;

    /* Birne: hängt über dem Logo, läuft der Maus hinterher und pendelt */
    const hw = two ? 7.5 : 13.5, top = (two ? 6.1 : 3.4), tx = inside || touchT ? clamp(cx, -hw, hw) : Math.sin(tt * .5) * hw * .62 * (reduce ? 0 : 1) + (reduce ? -4 : 0), ty = inside ? clamp(cy + 2.2, top - 1.6, top + 3.6) : top + .35 + Math.sin(tt * .7) * .25 * mv;
    const drop = clamp((intro - .15) / 1.1, 0, 1), wty = lerp(topY / fit - oy / fit + 4, ty, 1 - Math.pow(1 - drop, 3));
    bvx += ((tx - bxp) * 26 - bvx * 5.4) * dt; bvy += ((wty - byp) * 60 - bvy * 11) * dt; bxp += bvx * dt; byp += bvy * dt; if (intro < 0) { byp = topY / fit + 6; bvy = 0; }
    tilt = damp(tilt, clamp(-bvx * .035, -.6, .6), 9, dt);
    const wxb = ox + bxp * fit, wyb = root.position.y + byp * fit; bulb.position.set(wxb, wyb, 3.1 * fit); bulb.rotation.z = -tilt;
    const flick = 1 + (Math.sin(tt * 13) * .012 + (Math.sin(tt * 1.7) > .985 ? -.35 : 0)) * mv; light = damp(light, intro > .5 ? 1 : 0, 5, dt); const pw = light * flick * (1 + kick * .75);
    bulbL.position.set(wxb, wyb - .35 * fit, 3.1 * fit); bulbL.intensity = 150 * pw * Math.pow(fit, 1.55); halo.position.copy(bulbL.position); halo.scale.setScalar(fit * (6.4 + kick * 2.6)); halo.material.opacity = .85 * pw; filM.color.setRGB(5 * pw + .1, 2.9 * pw + .05, 1.1 * pw + .02); glass.material.emissiveIntensity = .34 * pw;
    const sc = bulb.scale.x, cx1 = wxb + Math.sin(tilt) * 1.2 * sc, cy1 = wyb + Math.cos(tilt) * 1.2 * sc, ax = wxb + Math.sin(tilt) * 7, ay = Math.max(topY + 1, cy1 + 1), len = Math.hypot(ax - cx1, ay - cy1); cord.position.set((ax + cx1) / 2, (ay + cy1) / 2, 3.1 * fit); cord.scale.set(fit, len, fit); cord.rotation.z = -Math.atan2(ax - cx1, ay - cy1);
    api.lx = W / 2 + wxb * ppu; api.ly = H / 2 - wyb * ppu; api.pw = pw;

    /* Buchstaben */
    const sp = on ? player.spectrum() : null, a = A.array, b = B.array;
    all.forEach(o => { const muted = on && o.stem !== 'm' && player.muted[o.stem] ? 1 : 0, live = clamp((intro - .55 - o.i * .11) * 2, 0, 1); o.mu = damp(o.mu, muted, 7, dt); const tgt = live ? (muted ? 0 : 1) : 0; o.va += ((tgt - o.amp) * 90 - o.va * 9.5) * dt; o.amp += o.va * dt; o.lv = damp(o.lv, on && !muted ? (o.stem === 'm' ? player.level * 1.3 : L[o.stem] || 0) : 0, 26, dt); o.hov = damp(o.hov, hovO === o ? 1 : 0, 10, dt); });
    for (let i = 0; i < N; i++) {
      const f = fins[i], o = f.o; let g = 0;
      if (sp && f.bar !== undefined) { const f0 = Math.floor(2 * Math.pow(1.36, f.bar)), f1 = Math.max(f0 + 1, Math.floor(2 * Math.pow(1.36, f.bar + 1))); for (let j = f0; j < f1; j++) g += sp[Math.min(1023, j)]; g = Math.max(0, g / (f1 - f0) / 255 * (1 + f.bar * .02) - .28) * 1.35; }
      const X = f.x + o.dx, wave = (Math.sin(X * .62 - tt * 1.15) * .62 + Math.sin(X * .23 + tt * .53) * .5) * (mv || .6), beat = o.lv * (1.1 + 1.9 * Math.sin(X * 2.1 + tt * 7) * f.r);
      const near = inside ? Math.exp(-Math.pow((cx - X) / 1.5, 2)) * Math.exp(-Math.pow((cy - o.dy) / 3.4, 2)) : 0;
      const tz = wave + beat + near * .8 + g * 1.4 - o.mu * 1.2 + scroll * Math.sin(X * 1.7 + i) * 6;
      f.vz += ((tz - f.z) * 120 - f.vz * 8.5) * dt; f.z = clamp(f.z + f.vz * dt, -6, 6);
      const st = f.bar !== undefined ? (on ? (g - .4) * .5 : Math.sin(tt * 1.7 + f.bar * .72) * .03 * mv) + near * .16 : o.lv * .2 * Math.sin(X * 3.3 + tt * 9) + near * .05;
      f.vs += ((st - f.s) * 170 - f.vs * 13) * dt; f.s += f.vs * dt; f.vib *= Math.exp(-dt * 3.2);
      const am = Math.max(0, o.amp) * (1 - scroll * .85) * (1 + clamp(f.s, -.6, .8)), m = MID; let y0 = lerp(m, f.b, am), y1 = lerp(m, f.t, am); if (y1 - y0 < 2 * f.R) y0 = y1 = (y0 + y1) / 2; else { y0 += f.R; y1 -= f.R; }
      const k = i * 4; a[k] = X + Math.sin(tt * 62 + f.ph) * f.vib * .055; a[k + 1] = y0 + o.dy; a[k + 2] = y1 + o.dy; a[k + 3] = f.col; b[k] = f.z; b[k + 1] = f.R; b[k + 2] = clamp(o.lv * .85 + g * .5 + f.vib * .75 + o.hov * .12 + o.mu * .5, 0, 1.4); b[k + 3] = o.mu * .5;
    }
    A.needsUpdate = B.needsUpdate = true; touchT = Math.max(0, touchT - dt * .25);
    if (dry) return; renderer.render(scene, cam); if (!started) { started = true; api.onFirst && api.onFirst(); }
  }
  const api = {
    kick: 0, lx: 0, ly: 0, pw: 0, onLayout: null, onFirst: null, layout, step, fins: N, dbg: { get spin() { return spin; }, set ry(v) { ry = v; }, move(x, y) { inside = true; cx = x; cy = y; } },
    pop(stem) { const o = letters.find(l => l.stem === stem); if (o) pop(o); }, wave() { fins.forEach((f, i) => { f.vz -= 20 * f.r + 8; f.vib = .8; }); },
    intro() { if (intro < 0) intro = 0; }, scroll(v) { scroll = reduce ? 0 : v; },
    run(v) { if (v === vis && raf) return; vis = v; cancelAnimationFrame(raf); raf = 0; if (v) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  };
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); hero.classList.remove('gl'); }); canvas.addEventListener('webglcontextrestored', () => location.reload());
  return api;
}
