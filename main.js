import * as T from './vendor/three.module.min.js';
import {makeWorld, deckY, L} from './world.js';
import {Lantern, CRAYONS, drawMotif} from './lantern.js';
import {bamboo} from './sound.js';

const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const canvas = $('#gl'), ui = $('#ui'), walk = $('#walk'), letter = $('#letter');
const caps = $$('.cap');
const store = { get() { try { return JSON.parse(localStorage.getItem('taiping-lantern')) } catch { return null } }, set(v) { try { localStorage.setItem('taiping-lantern', JSON.stringify(v)) } catch { } } };

// ---- 沿途的位置：s = 0 封面 … 7 點燈 ----
const V = (x, y, z) => new T.Vector3(x, y, z);
const eye = (z, x = 0) => V(x, deckY(z) + 1.62, z);
const toward = (p, az, y, d = 60) => p.clone().add(V(Math.sin(az * Math.PI / 180) * d, y, -Math.cos(az * Math.PI / 180) * d));
const RHINO = V(-17.7, 0, -16.6), P0 = V(-62, 15, 33), P6 = eye(-240, .35), P7 = eye(-262, 0);
const KEYS = [
  { s: 0, p: P0, l: toward(P0, 46, -2.6) },
  { s: .13, p: V(-122, 40, -6), l: V(-34, -6, -20) },                    // 飛機視角：退到高處，下方廣場、長階梯、雲朵頂棚、雲梯一次看完
  { s: .24, p: V(-112, 17, -38), l: V(-40, -4, -13) },                  // 繞過圓形廣場與彩繪牆
  { s: .38, p: V(-55, 6.5, -21), l: V(-14, 6, -2) },                    // 沿著長階梯往上飛
  { s: .5, p: V(-14.5, 8.2, -4.5), l: V(-.6, 9.6, 17.5) },              // 越過頂棚，看彩繪塔柱的正立面
  { s: .74, p: V(-26.5, 8.6, -15.5), l: V(-11, 7, 2) },
  { s: 1, p: V(-26.6, 1.75, -25.4), l: V(-14.2, 4.5, -9.6) },           // 廣場：犀牛、頂棚、主塔
  { s: 1.07, p: V(-24.9, 1.7, -12.6), l: V(-16.4, 1.9, -7.2) }, { s: 1.13, p: V(-22.9, 1.66, -5.75), l: V(-15.6, 1.7, -5.7) }, { s: 1.21, p: V(-17.6, 1.66, -4.35), l: V(-8, 2.2, 1) }, { s: 1.29, p: V(-7.8, 1.7, 2.9), l: V(1.2, 2.5, 6.4) }, { s: 1.38, p: V(-3.2, 1.68, 6.0), l: V(.3, 2.9, 1.4) },   // 走到售票亭前，經過驗票桌和柵門，走過花牆，轉到主塔正面，看見拱門和招牌
  { s: 1.45, p: eye(6.7), l: V(0, 2.7, -40) },
  { s: 2, p: eye(-24.6, -.15), l: V(.24, deckY(-30) + 1.95, -31) },
  { s: 3, p: eye(-47.3, .35), l: V(-3.6, deckY(-53.3) + 1.42, -53.2) },
  { s: 4, p: eye(-71.4, -.35), l: V(4.75, deckY(-80) + 1.95, -80) },
  { s: 5, p: eye(-181.9, .35), l: V(-4.75, deckY(-191) + 1.95, -190.6) },
  { s: 6, p: P6, l: toward(P6, 53, 3) },
  { s: 7, p: P7, l: toward(P7, 169, -11) },
];
const TIMES = [840, 840, 870, 870, 910, 990, 1040, 1080];          // 分鐘
// 紅飛機：s、畫面位置 x y（-1..1）、桌機的 x、佔寬、轉向、傾斜、俯仰、模型比例、背影（0 面向賓客，1 飛在前面看到背後）
const PLANE = [
  [0, -.45, .17, .5, .85, 0, 0, 0, 1, 0], [.05, -.45, .17, .5, .85, 0, 0, 0, 1, 0],
  [.17, .02, .0, .3, .8, .62, .06, .24, 1, 1], [.25, .02, .08, .3, .72, .56, -.05, .2, 1, 1],
  [.36, -.1, .46, .3, .44, .5, -.4, .22, .7, 1], [.5, -.5, .72, .5, .34, .55, .1, .14, .5, .35], [.62, -.4, .72, .5, .34, .6, .1, .14, .5, .3],
  [.92, -.62, .64, .67, .36, .5, .06, .08, .5, 0], [1.08, -.62, .64, .67, .36, .5, .06, .08, .5, 0],
  [1.4, 0, .5, .1, .5, .55, .1, .3, .5, 1], [1.72, 0, .52, .1, .46, -.24, -.1, .3, .5, 1], [1.92, -.9, .66, -.06, .3, .6, -.06, .1, .5, 0], [2.1, -.9, .66, -.06, .3, .6, -.06, .1, .5, 0],
  [2.4, 0, .54, .1, .5, .55, .1, .3, .5, 1], [2.68, .04, .54, .1, .46, -.24, -.12, .3, .5, 1], [2.9, .6, .64, .61, .36, -.7, .1, .16, .5, 0], [3.1, .6, .64, .61, .36, -.7, .1, .16, .5, 0],
  [3.4, 0, .54, .1, .5, .55, .1, .3, .5, 1], [3.7, -.04, .54, .1, .46, .3, .12, .3, .5, 1], [3.92, -.6, .66, .11, .36, .62, .05, .1, .5, 0], [4.1, -.6, .66, .11, .36, .62, .05, .1, .5, 0],
  [4.4, 0, .54, .1, .5, .55, .1, .3, .5, 1], [4.7, .04, .54, .1, .46, -.24, -.12, .3, .5, 1], [4.92, .7, .66, .67, .36, -.5, .12, .2, .5, 0], [5.1, .7, .66, .67, .36, -.5, .12, .2, .5, 0],
  [5.45, .05, .46, .2, .54, .3, .08, .26, .5, 1], [5.85, -.14, .5, .45, .52, .38, .1, .24, .55, 1], [6.15, -.1, .52, .47, .5, .34, .06, .24, .55, 1],
  [6.7, -.7, .66, -.4, .36, .5, .08, .1, .6, 0], [7, -.92, .7, -.62, .38, .45, .06, .06, .6, 0],
];

let renderer;
try { renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch { }
// 不支援 3D 或載入失敗：保留封面與完整邀請內容
const flat = () => { document.body.classList.add('flat'); caps[0].style.cssText = 'opacity:1;visibility:visible'; $('#go').onclick = () => letter.scrollIntoView(); $('#go').firstChild.data = '看邀請內容'; $('#sound').hidden = true; };
addEventListener('scroll', () => { if (!document.body.classList.contains('ready')) ui.classList.toggle('gone', scrollY > (document.body.classList.contains('flat') ? innerHeight * .25 : walk.offsetHeight - innerHeight * .72)); }, { passive: true });
if (!renderer) {
  flat();
} else queueMicrotask(() => start().catch(e => { console.error(e); flat(); }));

// ---- 載入：圖在背景解碼、模型分段建，進度照實際下載與建模的量走 ----
const KB = { 'noise.webp': 75, 'land.json': 206, 'crew.json': 623, 'crew.webp': 279, 'scarf.webp': 15, 'trees.webp': 90, 'puffs.webp': 32, 'ground.webp': 32, 'leaf.webp': 4, 'pillar.webp': 43, 'sunbase.webp': 87, 'mirror.webp': 48, 'mural.webp': 27, 'sky_cover_m.webp': 44, 'uncle.json': 409, 'uncle.webp': 346 };
const meter = $('#load'), need = Object.values(KB).reduce((a, b) => a + b, 0); let got = 0, built = 0, shownP = 0;
const paintMeter = () => { const p = Math.min(1, got / need / 1024) * .7 + built * .3; shownP = Math.max(shownP, p); meter.style.setProperty('--p', shownP.toFixed(3)); const n = Math.round(shownP * 100); meter.setAttribute('aria-valuenow', n); meter.querySelector('b').textContent = n + '%'; };
const tick = () => new Promise(r => { let k = 0; const f = () => k++ || setTimeout(r, 0); requestAnimationFrame(f); setTimeout(f, 90); });
const pull = async u => {
  const r = await fetch('assets/' + u); if (!r.ok) throw Error(u); const count = u in KB; let n = 0;
  if (!count || !r.body?.getReader) { const b = await r.blob(); if (count) { got += KB[u] * 1024; paintMeter(); } return b; }
  const rd = r.body.getReader(), parts = []; for (; ;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; got += value.length; paintMeter(); }
  got += KB[u] * 1024 - n; return new Blob(parts, { type: r.headers.get('content-type') || '' });
};
const bin = async u => { const t = (await (await pull(u)).text()).trim().slice(1, -1); if (Uint8Array.fromBase64) return Uint8Array.fromBase64(t).buffer; const b = atob(t), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };
const picture = async b => { const im = new Image(), url = URL.createObjectURL(b); im.src = url; await im.decode(); URL.revokeObjectURL(url); return im; };
// 有些舊手機的背景解碼不會照設定翻面，先用兩個像素試一次
const canBitmap = (async () => { try { const c = document.createElement('canvas'); c.width = 1; c.height = 2; const x = c.getContext('2d'); x.fillStyle = '#f00'; x.fillRect(0, 0, 1, 1); const b = await new Promise(r => c.toBlob(r)), m = await createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); x.clearRect(0, 0, 1, 2); x.drawImage(m, 0, 0); return x.getImageData(0, 1, 1, 1).data[0] > 200; } catch { return false } })();
const load = async (u, srgb) => {
  const b = await pull(u), t = new T.Texture(); if (await canBitmap) { t.image = await createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); t.flipY = false; t.userData.flip = true; } else t.image = await picture(b);
  if (srgb) { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; } t.needsUpdate = true; return t;
};
const skyTex = async u => { const t = await load(u, true); t.wrapS = T.RepeatWrapping; t.generateMipmaps = false; t.minFilter = T.LinearFilter; t.anisotropy = 1; return t; };

async function start() {
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; paintMeter();
  caps[0].style.cssText = 'opacity:1;visibility:visible';
  const small = Math.min(screen.width, screen.height) < 700;
  // 先拿封面要用的，其餘等封面出來再在背景補
  const [noise, leaf, trees, puffs, ground, land, crew, crewT, scarfT, cover, pillar, sunbase, mirror, mural, uncle, uncleT] = await Promise.all([load('noise.webp'), load('leaf.webp', true), load('trees.webp'), load('puffs.webp'), load('ground.webp', true), bin('land.json'), bin('crew.json'), load('crew.webp', true), load('scarf.webp', true), skyTex('sky_cover_m.webp'), load('pillar.webp', true), load('sunbase.webp', true), load('mirror.webp', true), load('mural.webp', true), bin('uncle.json'), load('uncle.webp', true)]);
  mirror.wrapS = T.RepeatWrapping; crewT.flipY = crewT.flipY; const skies = { cover, noon: cover, gold: cover, sunset: cover, dusk: cover };
  let steps = 0; const step_ = async () => { built = Math.min(1, ++steps / 31); paintMeter(); await tick(); }; await step_();

  const cam = new T.PerspectiveCamera(60, 1, .12, 2600);
  const world = await makeWorld({ noise, leaf, trees, puffs, ground, land, crew, crewT, scarfT, skies, small, renderer, art: { pillar, sunbase, mirror, mural }, tick: step_ });
  world.addUncle(uncle, uncleT); world.addGuide(0); await step_();
  const { scene } = world;

  // ---- 福燈 ----
  const mine = new Lantern(noise.image), saved = store.get();
  if (saved) mine.load(saved);
  scene.add(mine.group);
  const HK = i => KEYS.find(k => k.s === (i ? 7 : 2)).p, SPOT = [V(1.02, deckY(-30.2) + 2.12, -30.2), V(.95, deckY(-257.2) + 1.75, -257.2)];
  await step_(); let spot = -1;
  const place = i => { if (spot === i) return; spot = i; mine.group.position.copy(SPOT[i]); const from = HK(i); mine.face = Math.atan2(from.x - SPOT[i].x, from.z - SPOT[i].z) + Math.PI; };
  place(0);
  const others = ['sun', 'fu', 'cloud', 'leaf', 'hill', 'bamboo'].map(k => { const l = new Lantern(noise.image, .5); drawMotif(l, k); return l; });
  const row = []; await step_();
  const hang = (k, x, z, r) => { const g = others[k % 6].group.clone(); g.position.set(x, deckY(z) + 2.3, z); g.rotation.y = r + Math.PI; g.userData = { r: r + Math.PI, f: k * 1.7 }; g.scale.setScalar(.72); scene.add(g); row.push(g); };
  hang(1, 1.3, -34.6, -.3); hang(0, 1.3, -37.3, -.3); hang(4, 1.3, -40, -.3);
  for (let i = 0; i < 9; i++) { hang(i, -1.28, -258 + i * 2.7, 2.8); hang(i + 3, 1.28, -253.4 + i * 2.7, -2.8); }

  // 手機記憶體不足時顯示卡會被收走：等四秒，拿不回來就改看完整邀請內容，不留黑畫面
  let dead = false, lostT = 0; canvas.addEventListener('webglcontextlost', () => { lostT = setTimeout(() => { dead = true; document.body.classList.remove('ready', 'paint', 'dusk'); $('#studio').hidden = true; for (const c of caps) c.style.cssText = ''; flat(); scrollTo(0, 0); ui.classList.remove('gone'); }, 4000); }); canvas.addEventListener('webglcontextrestored', () => { clearTimeout(lostT); world.refreshEnv(); world.shadow(); });

  // ---- 畫面尺寸 ----
  let W = 1, H = 1, wide = false, dpr = Math.min(devicePixelRatio || 1, small ? 1.75 : 2);
  const frame = () => {
    cam.aspect = W / H; cam.fov = wide ? 50 : 64;
    if (painting) cam.setViewOffset(W, H, wide ? W * .13 : 0, wide ? 0 : H * .15, W, H);
    else cam.setViewOffset(W, H, wide ? -W * .13 : 0, wide ? 0 : H * .13, W, H);
    cam.updateProjectionMatrix();
  };
  let painting = false;
  let sized = ''; const size = () => { W = innerWidth; H = canvas.clientHeight || innerHeight; wide = W >= 760 && W >= H; boxes = null; const k = [W, H, dpr].join(); if (k === sized) return; sized = k; renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); frame(); };
  addEventListener('resize', size);
  // 版面位置只在尺寸變動時量一次，不在每一格畫面裡量
  let boxes = null; const box = () => boxes ||= { date: $('.date').getBoundingClientRect(), go: $('#go').getBoundingClientRect(), mist: $('.mist').offsetTop }; document.fonts.ready.then(() => { boxes = null; });

  // ---- 相機 ----
  const X = V(0, 0, 0), P = V(0, 0, 0), Q = V(0, 0, 0), side = V(0, 0, 0);
  const AIR = KEYS.filter(k => k.s <= 1), WALK = KEYS.filter(k => k.s >= 1 && k.s <= 1.45), cr = (a, b, c, d, t, k, m, o) => { for (const q of ['x', 'y', 'z']) { const p0 = a[k][q], p1 = b[k][q], p2 = c[k][q], p3 = d[k][q], h = c.s - b.s, m1 = (p2 - p0) / (c.s - a.s || h) * h, m2 = (p3 - p1) / (d.s - b.s || h) * h, t2 = t * t, t3 = t2 * t; o[q] = (2 * t3 - 3 * t2 + 1) * p1 + (t3 - 2 * t2 + t) * m1 + (3 * t2 - 2 * t3) * p2 + (t3 - t2) * m2; } };
  const lift = s => .75 * Math.exp(-(((s - 6) / .4) ** 2)) + 1.15 * Math.exp(-(((s - 3) / .27) ** 2)) + .85 * Math.exp(-(((s - 4) / .27) ** 2)) + .7 * Math.exp(-(((s - 5) / .27) ** 2)), look = (x, y, z, l) => { const dx = l.x - x, dz = l.z - z; return [Math.atan2(dx, -dz), Math.atan2(l.y - y, Math.hypot(dx, dz))]; };
  const at = s => {
    const line = s < 1 ? AIR : s < 1.45 ? WALK : null; if (line) { let i = 0; while (i < line.length - 2 && line[i + 1].s <= s) i++; const a = line[Math.max(0, i - 1)], b = line[i], c = line[i + 1], d = line[Math.min(line.length - 1, i + 2)], t = (s - b.s) / (c.s - b.s); cr(a, b, c, d, t, 'p', 0, P); cr(a, b, c, d, t, 'l', 0, Q); return; }
    let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1].s <= s) i++;
    const a = KEYS[i], b = KEYS[i + 1], t = clamp((s - a.s) / (b.s - a.s)), deck = a.s >= 1.45, f = deck ? ease(clamp((t - .1) / .8)) : ease(t);
    P.lerpVectors(a.p, b.p, f);
    if (!deck) { Q.lerpVectors(a.l, b.l, f); return; }
    P.y = deckY(P.z) + 1.62 + lift(s); const A = look(a.p.x, a.p.y + lift(a.s), a.p.z, a.l), B = look(P.x, P.y, P.z, b.l), turn = (o, q, k) => { o[0] = mix(o[0], q[0], k); o[1] = mix(o[1], q[1], k); };
    if (a.s === 6) turn(A, B, f); else if (b.s === 6) turn(A, B, ease(clamp(f * 1.1)));
    else { X.set(0, deckY(P.z - 14) + 1.5, P.z - 14); turn(A, look(P.x, P.y, P.z, X), ease(clamp(f / .3))); turn(A, B, ease(clamp((f - .68) / .32))); }
    Q.set(P.x + Math.sin(A[0]) * Math.cos(A[1]) * 20, P.y + Math.sin(A[1]) * 20, P.z - Math.cos(A[0]) * Math.cos(A[1]) * 20);
    { const o = .6 * Math.exp(-(((s - 6.66) / .13) ** 2)); P.x -= o; Q.x -= o; } if (!calm) P.y += Math.abs(Math.sin(P.z * 2.1)) * .035;
  };

  let yaw = 0, yawT = 0, tx = 0, ty = 0, s = 0, sT = 0, now = 0, paintK = 0, spin = 0, spinT = 0, lit = 0;
  // 封面到橋頭這段要飛過整片設施，捲動距離放長，轉身才不會太急：[s, 捲動量]
  const ROLL = [[0, 0], [.5, 3], [1, 4.1], [1.45, 6], [7, 11.55]], REND = 11.55, lut = (v, a, b) => { let i = 0; while (i < ROLL.length - 2 && ROLL[i + 1][a] <= v) i++; const p = ROLL[i], q = ROLL[i + 1]; return p[b] + (q[b] - p[b]) * (v - p[a]) / (q[a] - p[a]); }, rOf = v => lut(v, 0, 1), sOf = r => lut(r, 1, 0), yOf = v => (walk.offsetHeight - innerHeight) * rOf(v) / REND;
  const readScroll = () => { if (dead) return; sT = sOf(clamp(scrollY / (walk.offsetHeight - innerHeight), 0, 1) * REND); ui.classList.toggle('gone', !painting && scrollY > walk.offsetHeight - innerHeight * .72); };
  addEventListener('scroll', readScroll, { passive: true });

  // ---- 文字、時鐘 ----
  const mist = $('.mist');
  const ridge = $('#ridge path'), rl = ridge.getTotalLength(), sunDot = $('#sun'), clock = $('#clock'), bar = $('#bar');
  let shown = '', lastCap = -1;
  const seen = new Map(), put = (k, v, f) => { if (seen.get(k) !== v) { seen.set(k, v); f(v); } };
  const captions = () => {
    let top = 0; caps.forEach((c, i) => { const o = painting ? 0 : Math.round((i ? clamp((.42 - Math.abs(s - i)) / .14) : clamp((.13 - s) / .07)) * 100) / 100; top = Math.max(top, o); put(c, o, o => { c.style.opacity = o; c.style.visibility = o > .02 ? 'visible' : 'hidden'; }); });
    const i = Math.min(6, Math.floor(s)), t = i < 1 ? 840 : mix(TIMES[i], TIMES[i + 1], clamp((s - i - .25) / .5)), m = Math.round(t), txt = `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
    if (txt !== shown) { clock.textContent = shown = txt; const q = ridge.getPointAtLength(clamp((t - 840) / 240) * rl); sunDot.setAttribute('cx', q.x); sunDot.setAttribute('cy', q.y - 7); }
    put('bar', s > .6, v => bar.classList.toggle('on', v)); put('mist', painting ? 1 : Math.round((.2 + .8 * top) * 50) / 50 * (s > .13 && s < .5 ? .5 : 1), v => { mist.style.opacity = v; });
    const dusk = clamp((s - 6.3) / .4), c = (a, b) => Math.round(mix(a, b, dusk));
    put('hue', `${c(252, 34)},${c(248, 34)},${c(246, 82)}`, v => ui.style.setProperty('--mist', v)); put('dusk', dusk > .5, v => document.body.classList.toggle('dusk', v));
  };

  // ---- 一張畫面 ----
  const rayDir = new T.Vector3(), CARD = [0, .62, .06, 0, .5, -.4, .05, .1, .6, 0], YUP = V(0, 1, 0);
  // ---- 導覽員：封面揮手，沿路指犀牛、指福燈、介紹竹樂團 ----
  const G = [null, { p: V(-23, 0, -20), a: .66, b: 1.1, z: 1.2 }, { p: V(-.1, deckY(-29.7), -29.7), a: 1.55, b: 2.24, z: 1.2 }, { p: world.band.group.localToWorld(V(-2.35, .12, .75)), a: 3.5, b: 4.42, z: .84 }, { p: world.hall.localToWorld(V(2.3, .14, .2)), a: 4.46, b: 5.55, z: .95 }], gv = V(0, 0, 0), TALL = 1.08;
  const guide = (time, s, card) => world.guides.forEach((o, i) => {
    if (!o) return; const d = o.userData, k = card ? 0 : i ? clamp((s - G[i].a) / .14) * clamp((G[i].b - s) / .1) * (1 - clamp(paintK * 3)) : painting ? 0 : 1 - ease(clamp((s - .02) / .08)); o.visible = k > .01; if (!i) put('peek', o.visible && !wide, v => mist.classList.toggle('peek', v)); if (!o.visible) return;
    d.ang.value = calm || i === 4 ? 0 : i ? Math.sin(time * 1.9 + i) * .045 : -.06 + Math.sin(time * 5.2) * .17 * (.55 + .45 * Math.sin(time * .9));
    { const [ty_, tz_] = d.tilt, c = calm ? 0 : 1; d.head.rotation.set(c * Math.sin(time * 1.6 + i) * .035, ty_ + c * Math.sin(time * .7 + i * 2) * .13, tz_ + c * Math.sin(time * 1.1 + i) * .03); }
    if (i) { o.position.copy(G[i].p); { const z = Math.max(.01, k * (G[i].z || 1) * (1 + .12 * Math.sin(k * Math.PI))); o.scale.set(z, z * TALL, z); } if (i === 4 && !calm) o.position.y += Math.sin(time * 1.3) * .02; o.rotation.y = Math.atan2(cam.position.x - o.position.x, cam.position.z - o.position.z) * .92 + (1 - k) * 1.1 + (calm ? 0 : Math.sin(time * .55 + i) * .16); return; }
    const r = box(), gh = wide ? H * .42 : Math.min(H * .19, W * .46), fx = wide ? Math.max(W * .47, r.go.right + gh * .42) : W - gh * .42 + (1 - k) * gh, fy = (wide ? H * .97 : r.date.top - 4), hN = 2 * Math.tan(cam.fov * Math.PI / 360), dist = d.h * H / (hN * gh), ox = wide ? -.13 : 0, oy = wide ? 0 : .13;
    gv.set((fx / W * 2 - 1 + ox * 2) * hN / 2 * W / H, (1 - fy / H * 2 - oy * 2) * hN / 2, -1).multiplyScalar(dist); o.position.copy(gv).applyMatrix4(cam.matrixWorld); o.quaternion.copy(cam.quaternion); o.rotateY((calm ? 0 : Math.sin(time * .8) * .24) - .06 + tx * .5); o.scale.set(1, TALL, 1);
    put('gx', Math.round(fx), v => mist.style.setProperty('--gx', v + 'px')); put('gy', Math.round(fy - gh * TALL * .5 - r.mist), v => mist.style.setProperty('--gy', v + 'px')); put('gh', Math.round(gh * TALL), v => mist.style.setProperty('--gh', v + 'px'));
  });
  const qG = new T.Quaternion(), qB = new T.Quaternion(), qN = new T.Quaternion(), I = new T.Quaternion(), E3 = new T.Euler(), basis = (x, y, z) => new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z));
  const { ax, up: aU, side: aN } = world.plane, TAIL = basis(aN, aU, ax.clone().negate()).invert(), face = (f, n) => { const z = ax.clone().multiplyScalar(f).addScaledVector(aN, n).normalize(); return basis(aU.clone().cross(z).normalize(), aU, z); }, AHEAD = face(1, .18), ASIDE = face(-.42, 1);
  const cam2 = new T.PerspectiveCamera();
  const pose = (s, time, card) => {
    at(s); side.set(0, 0, 0);
    cam.position.copy(P); cam.lookAt(Q);
    cam.rotateOnWorldAxis(YUP, yaw - tx * .05); cam.rotateX(-ty * .025);
    if (paintK > 0) {                                                // 靠近福燈
      const m = mine.group.position, n = V(Math.sin(mine.face - Math.PI), 0, Math.cos(mine.face - Math.PI)), d = wide ? 2.0 : Math.max(1.9, 1.3 / Math.min(1, W / H * 1.35));
      const p2 = m.clone().addScaledVector(n, d), q0 = cam.quaternion.clone(); cam.position.lerp(p2, ease(paintK)); cam.up.set(0, 1, 0);
      const c2 = cam2.copy(cam, false); c2.position.copy(p2); c2.lookAt(m); cam.quaternion.copy(q0).slerp(c2.quaternion, ease(paintK));
    }
    cam.updateMatrixWorld();
    guide(time, s, card);
    // 飛機：到站時側過身來打招呼，路上飛在前面，看得到機尾和兩位主角的背後
    let i = 0; while (i < PLANE.length - 2 && PLANE[i + 1][0] <= s) i++; const a = PLANE[i], b = PLANE[i + 1], f = ease(clamp((s - a[0]) / (b[0] - a[0]))), k = card ? CARD : a.map((v, j) => mix(v, b[j], f)), back = k[9];
    const span = wide ? H * .92 : W, wpx = k[4] * span * (wide && s < .1 ? .74 : 1), hNear = 2 * Math.tan(cam.fov * Math.PI / 360), dist = world.plane.w * k[8] / (hNear * wpx / H);
    const bob = calm ? 0 : Math.sin(time * 1.1) * .018;
    const px = wide ? k[3] : k[1] * (1 - k[4]) * .95, py = k[2] + bob + (wide ? -.02 : 0);
    // 把畫面座標換回世界座標（扣掉畫面偏移）
    const ox = wide ? -.13 : 0, oy = wide ? 0 : card ? -.01 : .13;
    rayDir.set((px + ox * 2) * hNear / 2 * W / H, (py - oy * 2) * hNear / 2, -1).multiplyScalar(dist);
    const pl = world.plane.group, lv = clamp(s * 3) * (1 - back * .6), sway = calm ? 0 : Math.sin(time * .6) * .16 * lv, roll = k[6] + (calm ? 0 : Math.sin(time * .9) * .035);
    qG.setFromEuler(E3.set(k[7] + ty * .2, k[5] * (wide ? .55 : 1) + sway + (tx * .35 + yaw), roll, 'YXZ'));
    qB.setFromEuler(E3.set(k[7] - ty * .1, k[5] + sway * .6 + tx * .2, roll, 'YXZ')).multiply(TAIL);
    pl.position.copy(rayDir).applyMatrix4(cam.matrixWorld); pl.quaternion.copy(cam.quaternion).multiply(qG.slerp(qB, back)); pl.scale.setScalar(k[8]);
    // 開飛機的雲寶往前看，豹狗回頭看你
    const nod = calm ? 0 : Math.sin(time * 1.7) * .05, [h1, h2] = world.plane.heads; h1.quaternion.slerpQuaternions(I, AHEAD, back * .8).multiply(qN.setFromEuler(E3.set(nod, 0, nod * .8))); h2.quaternion.slerpQuaternions(I, ASIDE, back).multiply(qN.setFromEuler(E3.set(-nod * .7, nod, -nod)));
    pl.visible = paintK < .5;
  };

  let last = performance.now(), slow = 0, noteAt = 0, scrolled = 0; addEventListener('scroll', () => { scrolled = performance.now(); }, { passive: true });
  const loop = t => {
    if (dead) return; requestAnimationFrame(loop);
    const raw = t - last, dt = Math.min(.05, raw / 1000); last = t;
    if (document.hidden || (ui.classList.contains('gone') && scrollY > walk.offsetHeight)) return;
    step(dt);
    // 手機跑不動就降解析度；等手指停下來才換，滑到一半不會頓一下
    if (raw > 24 && raw < 400) slow++; else slow = Math.max(0, slow - 1); if (slow > 40 && dpr > 1 && t - scrolled > 250) { dpr = Math.max(1, dpr * .8); slow = 0; size(); }
  };
  const step = (dt, draw = true) => {
    now += dt; const g = 1 - Math.exp(-dt * 7);
    s = Math.abs(sT - s) < .0005 ? sT : mix(s, sT, g);
    if (!drag) yawT *= Math.exp(-dt * 2.2); yaw = mix(yaw, yawT, g);
    paintK = clamp(paintK + (painting ? dt : -dt) * 1.4); spin = mix(spin, spinT, g);
    if (!painting) { const w = spot; place(s > 4.5 ? 1 : 0); if (w !== spot) world.shadow(); }
    captions(); lit = clamp((s - 5.5) / 1.1);
    pose(s, now); world.update(now, s, cam, calm, s < .8);
    const sw = calm ? 0 : Math.sin(now * 1.3) * .035 * (1 - paintK);
    mine.group.rotation.set(sw, mine.face + (paintK > 0 ? spin * paintK : Math.sin(now * .5) * .12 * !calm), sw * .8); mine.glow(Math.max(lit, .0)); mine.group.visible = s < 3.2 || s > 4.8;
    others.forEach(o => o.glow(lit)); for (const o of row) { o.rotation.y = o.userData.r + (calm ? 0 : Math.sin(now * .6 + o.userData.f) * .2); o.rotation.z = calm ? 0 : Math.sin(now * 1.2 + o.userData.f) * .04; o.visible = Math.abs(o.position.z - P.z) < 34 && !(painting && spot === 0); }
    if (world.band.jam && Math.abs(s - 4) > .55) world.band.stop();
    if (!world.band.jam && Math.abs(P.z - noteAt) > 3.2 && s > .5) { noteAt = P.z; bamboo.next(); }
    if (draw) renderer.render(scene, cam);
  };

  // ---- 手勢：左右看、點竹管、在燈上畫 ----
  const ray = new T.Raycaster(), nd = new T.Vector2(); let drag = null, stroke = null;
  const hit = (e, objs) => { const r = canvas.getBoundingClientRect(); nd.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(nd, cam); return ray.intersectObjects(objs, true)[0]; };
  canvas.addEventListener('pointerdown', e => {
    if (painting) {
      canvas.setPointerCapture(e.pointerId); const h = hit(e, [mine.paper]);
      if (h) { stroke = mine.begin(color, thick, h.uv); } else drag = { x: e.clientX, spin: spinT }; return;
    }
    drag = { x: e.clientX, y: e.clientY, yaw: yawT, t: performance.now() };
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse' && !drag && !stroke) { tx = e.clientX / W * 2 - 1; ty = e.clientY / H * 2 - 1; }
    if (stroke) { for (const c of (e.getCoalescedEvents?.() || []).concat(e)) { const h = hit(c, [mine.paper]); if (h) mine.extend(h.uv); } }
    else if (drag) { if (painting) spinT = drag.spin + (e.clientX - drag.x) * .012; else yawT = clamp(drag.yaw + (e.clientX - drag.x) * .0035, -.75, .75); }
  });
  const up = e => {
    if (stroke) { mine.end(); stroke = null; store.set(mine.data()); }
    else if (drag && !painting && e.type === 'pointerup' && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 9) { let c;
      const h = Math.abs(s - 4) < .5 && hit(e, world.band.hits); if (h) { let o = h.object; while (!o.userData.kind) o = o.parent; world.band.strike(o.userData.kind, o.userData.n); bandNote.textContent = SAY[o.userData.kind]; }
      else if (Math.abs(s - 5) < .4 && hit(e, [world.hall])) clap();
      else if (Math.abs(s - 3) < .4 && (c = hit(e, world.cups))) serve(c.object.parent);
      else if (hit(e, [mine.paper]) && Math.abs(s - (spot ? 7 : 2)) < .45) openStudio();
    } drag = null;
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);

  // ---- 茶會：點一杯，看祝福；喜歡就寫到福燈上 ----
  const teaNote = $('#teanote'), teaWish = $('#teawish'), TEA0 = teaNote.textContent; let sipped = '';
  const serve = c => { sipped = world.sip(c); bamboo.play(sipped ? 5 + c.userData.i % 4 : 2, true); teaNote.textContent = sipped ? `這杯是「${sipped}」。慢慢喝，不趕時間。` : TEA0; teaWish.hidden = !sipped; teaWish.disabled = false; teaWish.textContent = '寫到我的福燈上'; };
  teaWish.onclick = () => { mine.write(sipped); store.set(mine.data()); setWords(); teaWish.textContent = '寫好了，天黑時會亮起來'; teaWish.disabled = true; bamboo.play(7); };

  // ---- 竹樂團：點樂器，或聽一段合奏 ----
  const bandNote = $('#bandnote'), jamB = $('#jam'), BAND0 = bandNote.textContent, SAY = { kin: '竹琴：長短不同的竹管，聲音清亮。', pipe: '拍筒琴：拍大竹筒的管口，聲音又低又圓。', drum: '竹鼓：整節巨竹做成，咚一聲很厚實。', shake: '搖琴：竹筒輕輕一搖，聲音連成一串。' };
  world.band.sound = (k, n) => bamboo.band(k, n); world.band.turn = p => { bandNote.textContent = p < 0 ? BAND0 : ['先聽竹琴起個頭。', '拍筒琴跟上來了。', '竹鼓和搖琴也加入了。', '四種樂器一起合奏。'][p]; jamB.textContent = p < 0 ? '聽一段合奏' : '先停在這裡'; };
  jamB.onclick = () => world.band.jam ? world.band.stop() : world.band.start();

  // ---- 致詞：送上掌聲 ----
  const clap = () => { bamboo.clap(); world.cheer(); }; $('#clap').onclick = clap;

  // ---- 彩繪 ----
  let color = CRAYONS[0].c, thick = 26; const studio = $('#studio'), colors = $('.colors'), wish = $('#wish');
  for (const k of CRAYONS) { const b = document.createElement('button'); b.type = 'button'; b.style.setProperty('--c', k.c); b.setAttribute('role', 'radio'); b.setAttribute('aria-label', k.n); b.setAttribute('aria-checked', k.c === color); b.onclick = () => { color = k.c; for (const o of colors.children) o.setAttribute('aria-checked', o === b); }; colors.append(b); }
  const setWords = () => {
    const has = !mine.empty(); $('#lampline').textContent = has ? '你畫的福燈也亮了' : '雲梯上的燈亮了';
    $('#lampnote').textContent = has ? '它掛在這裡，陪大家送走 2026。12 月 31 日，現場見。' : '還有一盞是空白的，留給你畫。';
    for (const b of $$('.paint')) b.textContent = has ? '再畫幾筆' : '畫一盞我的福燈';
  };
  const openStudio = () => { painting = true; spin = spinT = 0; studio.hidden = false; wish.value = mine.text; document.body.classList.add('paint'); canvas.style.touchAction = 'none'; frame(); ui.classList.remove('gone'); };
  const closeStudio = () => { painting = false; studio.hidden = true; document.body.classList.remove('paint'); canvas.style.touchAction = ''; frame(); store.set(mine.data()); setWords(); };
  for (const b of $$('.paint')) b.onclick = openStudio;
  $('#hang').onclick = () => { closeStudio(); bamboo.play(4); bamboo.play(7); };
  $('#undo').onclick = () => { mine.undo(); store.set(mine.data()); };
  $('#wipe').onclick = () => { mine.clear(); wish.value = ''; store.set(mine.data()); };
  $('#size').onclick = e => { thick = thick === 26 ? 11 : 26; e.currentTarget.setAttribute('aria-pressed', thick === 11); e.currentTarget.textContent = thick === 11 ? '粗筆' : '細筆'; };
  wish.oninput = () => mine.write(wish.value); wish.onkeydown = e => e.key === 'Enter' && wish.blur();
  addEventListener('keydown', e => { if (e.key === 'Escape' && painting) closeStudio(); });
  setWords();

  // ---- 做成賀卡圖片 ----
  $('#keep').onclick = async () => {
    const cw = 1080, ch = 1440, keep = { W, H, wide, yaw, tx, ty, paintK, s };
    const title = new Image(); title.src = 'assets/title.webp'; await title.decode(); wantSky.hold = true;
    yaw = tx = ty = paintK = 0; W = cw; H = ch; wide = false; renderer.setPixelRatio(1); renderer.setSize(cw, ch, false);
    cam.aspect = cw / ch; cam.fov = 50; cam.setViewOffset(cw, ch, 0, -ch * .01, cw, ch); cam.updateProjectionMatrix();
    place(1); pose(7, 0, true); world.plane.group.visible = true; world.update(now, 6.75, cam, true); world.shadow(); mine.group.visible = true; mine.group.rotation.set(0, mine.face, 0); mine.glow(.75); others.forEach(o => o.glow(.7));
    renderer.render(scene, cam);
    const c = document.createElement('canvas'); c.width = cw; c.height = ch; const x = c.getContext('2d'); x.drawImage(canvas, 0, 0);
    let g = x.createLinearGradient(0, 0, 0, 420); g.addColorStop(0, 'rgba(255,246,236,.92)'); g.addColorStop(1, 'rgba(255,246,236,0)'); x.fillStyle = g; x.fillRect(0, 0, cw, 420);
    g = x.createLinearGradient(0, ch - 330, 0, ch); g.addColorStop(0, 'rgba(255,250,244,0)'); g.addColorStop(.55, 'rgba(255,250,244,.95)'); x.fillStyle = g; x.fillRect(0, ch - 330, cw, 330);
    x.drawImage(title, 90, 60, 900, 900 * title.naturalHeight / title.naturalWidth);
    x.fillStyle = '#1c3556'; x.textAlign = 'center'; x.font = '62px Huninn,sans-serif'; x.fillText('12.31（四）14:00–18:00', cw / 2, ch - 118); x.font = '40px Huninn,sans-serif'; x.fillText('太平雲梯 雲梯入口廣場', cw / 2, ch - 54);
    $('#cardimg').src = c.toDataURL('image/jpeg', .9);
    ({ yaw, tx, ty, paintK, s } = keep); wantSky.hold = false; world.shadow(); sized = ''; size(); $('#card').showModal();
  };
  $('#closecard').onclick = () => $('#card').close();

  // ---- 按鈕 ----
  let fly = 0; const stopFly = () => { cancelAnimationFrame(fly); fly = 0; }; for (const e of ['wheel', 'touchstart', 'keydown']) addEventListener(e, stopFly, { passive: true });
  $('#go').onclick = () => { if (calm) return scrollTo(0, yOf(1)); stopFly(); const a = scrollY, t0 = performance.now(); const go = t => { const k = clamp((t - t0) / 16000), m = k < .5 ? ease(k * 2) / 2 : .5 + ease(k * 2 - 1) / 2; scrollTo({ top: a + (yOf(1) - a) * mix(k, m, .55), behavior: 'instant' }); if (k < 1) fly = requestAnimationFrame(go); }; fly = requestAnimationFrame(go); };
  $('#sound').onclick = e => { const on = bamboo.toggle(); e.currentTarget.setAttribute('aria-pressed', on); e.currentTarget.textContent = '竹琴聲：' + (on ? '開' : '關'); };

  // ---- 開場前先暖機：編好所有材質、把模型送進顯示卡，開始滑之後就不必再等 ----
  size(); readScroll(); s = sT; step(0, false); await step_();
  const gl = renderer.getContext(), textures = new Set(); scene.traverse(o => { for (const m of [o.material].flat()) if (m) { for (const v of Object.values(m)) if (v?.isTexture) textures.add(v); for (const u of Object.values(m.uniforms || {})) if (u.value?.isTexture) textures.add(u.value); } });
  for (const t of textures) if (t.image?.width > 200) { renderer.initTexture(t); await tick(); }
  await step_(); { const done = new Set(); let k = 0; for (const o of [...scene.children]) { const ms = []; o.traverse(q => { if (q.material) ms.push(...[q.material].flat()); }); if (ms.every(m => done.has(m))) continue; ms.forEach(m => done.add(m)); renderer.compile(o, cam, scene); if (++k % 2 === 0) await tick(); } }   // 一次只編一兩種材質
  await renderer.compileAsync(scene, cam); await step_();
  renderer.setViewport(0, 0, 48, 48); const cull = []; scene.traverse(o => { if (o.frustumCulled) { cull.push(o); o.frustumCulled = false; } });
  world.update(0, s, cam, calm, true); renderer.render(scene, cam); cull.forEach(o => { o.frustumCulled = true; }); renderer.setViewport(0, 0, W, H); await step_();
  { const px = new Uint8Array(4), ms = []; for (let k = 0; k < 7; k++) { const t = performance.now(); step(0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); ms.push(performance.now() - t); await tick(); } const m = ms.sort((a, b) => a - b)[3]; if (small && m > 20 && dpr > 1.25) { dpr = Math.max(1.25, dpr * Math.sqrt(16 / m)); size(); step(0); } }   // 量這支手機畫一格要多久，太慢就先降解析度
  built = 1; got = need * 1024; paintMeter(); canvas.classList.add('on'); document.body.classList.add('ready');

  // ---- 封面出來之後，再把後面幾站的東西一樣一樣補進來 ----
  const idle = () => new Promise(r => { const f = () => performance.now() - scrolled > 160 ? r() : setTimeout(f, 60); (self.requestIdleCallback || setTimeout)(f, { timeout: 400 }); });
  const wantSky = { hold: false }, hi = new Set(), swapSky = async (n, u) => { const t = await skyTex(u); await idle(); renderer.initTexture(t); const old = skies[n]; skies[n] = t; if (old !== cover && old !== t) old.dispose(); return t; };
  const near = () => { const x = s < .4 ? 'cover' : s < 4.3 ? 'noon' : s < 5.5 ? 'gold' : s < 6.5 ? 'sunset' : 'dusk'; return x; };
  (async () => {
    const extra = async (u, ks) => { const [b, t] = await Promise.all([bin(u + '.json'), load(u + '.webp', true)]); await idle(); renderer.initTexture(t); await tick(); world.addUncle(b, t); for (const k of ks) { await idle(); world.addGuide(k); } };
    const jobs = [() => swapSky('noon', 'sky_noon_m.webp'), async () => { const b = await bin('rhino.json'); await idle(); world.setRhino(b); }, async () => { const b = await bin('cloud.json'); await idle(); world.setCloud(b); }, async () => { const [im] = await Promise.all([picture(await pull('title.webp')), document.fonts.load('46px Huninn', '雲朵茶會').catch(() => { })]); await idle(); world.setTitle(im); }, () => extra('uncle2', [1, 2, 3]), () => swapSky('gold', 'sky_gold_m.webp'), () => swapSky('sunset', 'sky_sunset_m.webp'), () => swapSky('dusk', 'sky_dusk_m.webp'), () => extra('suit', [4])];
    for (const j of jobs) { try { await j() } catch (e) { console.warn(e) } await tick(); }
    for (const n of ['noon', 'gold', 'sunset', 'dusk']) { await idle(); world.env(n); await tick(); } world.refreshEnv();
    // 天空的高解析版：停在哪一站就換哪一張，手機最多留兩張，免得記憶體不夠
    window.__full = 1; for (; ;) { await new Promise(r => setTimeout(r, 500)); if (wantSky.hold || document.hidden) continue; const n = near(); if (hi.has(n)) continue; try { await swapSky(n, `sky_${n}.webp`); } catch { continue } hi.add(n); if (small && hi.size > 2) { const o = [...hi].find(x => x !== n); hi.delete(o); await swapSky(o, `sky_${o}_m.webp`).catch(() => { }); } }
  })();
  if (new URLSearchParams(location.search).has('still')) window.__card = { renderer, scene, world, render: (a, b) => renderer.render(a, b), step, go(v) { scrollTo(0, yOf(v)); readScroll(); s = sT; yaw = yawT = 0; step(.016); world.shadow(); step(2); }, tick(n) { for (let i = 0; i < n; i++) step(.05) }, info: () => renderer.info.render, mine, openStudio, get cam() { return cam } };
  else requestAnimationFrame(loop);
}

// ---- 不靠 3D 也能用的部分 ----
$('#again').onclick = () => scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
$('#copy').onclick = async () => {
  const txt = `雲朵茶會・彩繪福燈｜歲末音樂會\n2026/12/31（四）14:00–18:00\n太平雲梯 雲梯入口廣場\n日落約 17:20\n活動免門票、自由入場（上雲梯需另購票）`;
  let ok = true; try { await navigator.clipboard.writeText(txt) } catch { ok = false }
  $('#said').textContent = ok ? '已複製，可以貼到 LINE 給朋友。' : '這個瀏覽器不能自動複製，請長按上方文字選取。';
};
