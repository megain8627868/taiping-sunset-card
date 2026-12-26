import * as T from './vendor/three.module.min.js';
export const CRAYONS = [{ n: '紅', c: '#cf3b2a' }, { n: '橘', c: '#f0802f' }, { n: '黃', c: '#f3bd2e' }, { n: '綠', c: '#4f9444' }, { n: '藍', c: '#3f86c9' }, { n: '粉紅', c: '#ec86a0' }, { n: '深藍', c: '#24416b' }];
const W = 1024, H = 512, pats = {};
let grain;
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c };
// 蠟筆紋：紙的凹處不上色
function crayon(img, color) {
  if (pats[color]) return pats[color];
  if (!grain) { const c = cv(256, 256), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 256, 256); grain = x.getImageData(0, 0, 256, 256).data; }
  const c = cv(256, 256), x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, 256, 256); const d = x.getImageData(0, 0, 256, 256);
  for (let i = 0; i < d.data.length; i += 4) { const v = grain[i]; d.data[i + 3] = v < 92 ? 40 : v < 118 ? 175 : 245; } x.putImageData(d, 0, 0);
  return pats[color] = x.createPattern(c, 'repeat');
}
const shape = [[0, -.5], [.2, -.5], [.24, -.47], [.36, -.38], [.44, -.24], [.475, -.08], [.475, .08], [.44, .24], [.36, .38], [.24, .47], [.2, .5]].map(p => new T.Vector2(p[0] || .001, p[1]));
let G;
const geo = () => G ||= (() => {
  const paper = new T.LatheGeometry(new T.SplineCurve(shape.slice(2, 9 + 1)).getPoints(30), 64), cap = new T.CylinderGeometry(.235, .235, .07, 24), string = new T.CylinderGeometry(.008, .008, 1.5, 5), knot = new T.SphereGeometry(.045, 10, 8), tail = new T.CylinderGeometry(.018, .055, .26, 10);
  // 燈身的竹骨
  const p = paper.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + .012 * Math.cos(p.getY(i) * 60); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  const join = L => { const p = [], n = []; for (const [g, y] of L) { const a = g.toNonIndexed().attributes; for (let i = 0; i < a.position.count; i++) { p.push(a.position.getX(i), a.position.getY(i) + y, a.position.getZ(i)); n.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i)); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); return g };
  return { paper, red: join([[cap, .49], [cap, -.49], [tail, -.72]]), gold: join([[string, 1.26], [knot, -.57]]) };
})();
let halo;
export class Lantern {
  constructor(img, scale = 1) {
    this.img = img; this.k = scale; this.strokes = []; this.text = '';
    this.c = cv(W * scale, H * scale); this.x = this.c.getContext('2d'); this.ink = cv(W * scale, H * scale); this.ix = this.ink.getContext('2d'); this.x.scale(scale, scale); this.ix.scale(scale, scale);
    this.tex = new T.CanvasTexture(this.c); this.tex.wrapS = T.RepeatWrapping; this.tex.anisotropy = 8; this.tex.colorSpace = T.SRGBColorSpace;
    this.mat = new T.MeshLambertMaterial({ map: this.tex, emissiveMap: this.tex, emissive: 0xffffff, emissiveIntensity: .25, side: T.DoubleSide });
    const g = this.group = new T.Group(), q = geo(), red = new T.MeshLambertMaterial({ color: 0xb8402c }), gold = new T.MeshLambertMaterial({ color: 0xe2a83a });
    const add = (ge, m, y) => { const o = new T.Mesh(ge, m); o.position.y = y; o.castShadow = true; g.add(o); return o };
    this.paper = add(q.paper, this.mat, 0); add(q.red, red, 0); add(q.gold, gold, 0);
    if (!halo) { const h = cv(128, 128), x = h.getContext('2d'), r = x.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,190,90,.75)'); r.addColorStop(.4, 'rgba(255,150,70,.28)'); r.addColorStop(1, 'rgba(255,120,60,0)'); x.fillStyle = r; x.fillRect(0, 0, 128, 128); halo = new T.CanvasTexture(h); halo.colorSpace = T.SRGBColorSpace; }
    this.hm = new T.SpriteMaterial({ map: halo, blending: T.AdditiveBlending, depthWrite: false, opacity: 0 }); const sp = new T.Sprite(this.hm); sp.scale.setScalar(2.9); sp.renderOrder = 6; g.add(sp);
    this.draw();
  }
  glow(k) { this.mat.color.setScalar(.8 - k * .3); this.mat.emissive.setRGB(1, 1 - k * .36, .92 - k * .68); this.mat.emissiveIntensity = .12 + k * 1.05; this.hm.opacity = k * .55; }
  empty() { return !this.strokes.length && !this.text }
  line(x, st, from = 0) {
    x.strokeStyle = x.fillStyle = crayon(this.img, st.c); x.lineCap = x.lineJoin = 'round'; x.lineWidth = st.w; const p = st.p;
    if (p.length === 1) { x.beginPath(); x.ellipse(p[0][0], p[0][1], st.w / 2, st.w / 2, 0, 0, 7); x.fill(); return }
    for (let i = Math.max(1, from); i < p.length; i++) { const a = p[i - 1]; let b = p[i], dx = b[0] - a[0]; if (dx > W / 2) dx -= W; if (dx < -W / 2) dx += W; for (const o of a[0] + dx < 0 ? [0, W] : a[0] + dx > W ? [0, -W] : [0]) { x.beginPath(); x.moveTo(a[0] + o, a[1]); x.lineTo(a[0] + dx + o, b[1]); x.stroke(); } }
  }
  draw() {
    const x = this.x; x.fillStyle = '#fff3dc'; x.fillRect(0, 0, W, H); x.globalAlpha = .12; x.fillStyle = crayon(this.img, '#e7a765'); x.fillRect(0, 0, W, H); x.globalAlpha = 1;
    x.fillStyle = 'rgba(190,120,60,.16)'; for (let i = 1; i < 10; i++) x.fillRect(0, i * H / 10 - 1.5, W, 3);
    x.drawImage(this.ink, 0, 0, W, H);
    if (this.text) {                                                    // 直書，由右至左
      const t = [...this.text], per = t.length > 4 ? Math.ceil(t.length / 2) : t.length, cols = Math.ceil(t.length / per), z = Math.min(118, 370 / per); x.fillStyle = crayon(this.img, '#24416b'); x.font = `${z}px Huninn,"PingFang TC",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
      t.forEach((c, i) => { const co = Math.floor(i / per), r = i % per; x.fillText(c, W / 2 + ((cols - 1) / 2 - co) * z * 1.12, H / 2 + (r - (per - 1) / 2) * z * 1.04); });
    }
    this.tex.needsUpdate = true;
  }
  begin(c, w, uv) { this.cur = { c, w, p: [[Math.round(uv.x * W), Math.round((1 - uv.y) * H)]] }; this.strokes.push(this.cur); this.line(this.ix, this.cur); this.draw(); return this.cur }
  extend(uv) { const p = this.cur.p, q = [Math.round(((uv.x % 1) + 1) % 1 * W), Math.round((1 - uv.y) * H)], l = p[p.length - 1]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) < 3) return; p.push(q); this.line(this.ix, this.cur, p.length - 1); this.draw(); }
  end() { this.cur = null }
  redo() { this.ix.clearRect(0, 0, W, H); for (const s of this.strokes) this.line(this.ix, s); this.draw() }
  undo() { this.strokes.pop(); this.redo() }
  clear() { this.strokes = []; this.text = ''; this.redo() }
  write(t) { this.text = t.trim(); this.draw() }
  data() { return { s: this.strokes, t: this.text } }
  load(d) { if (Array.isArray(d?.s)) this.strokes = d.s.filter(s => Array.isArray(s?.p) && s.p.length); this.text = String(d?.t || '').slice(0, 8); this.redo() }
}
export function drawMotif(l, kind) {
  const S = (c, w, p) => l.strokes.push({ c, w, p }), C = CRAYONS.reduce((o, k) => (o[k.n] = k.c, o), {});
  const arc = (cx, cy, r, a, b, n = 18, ry = r) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [cx + Math.cos(t) * r, cy + Math.sin(t) * ry] });
  for (const cx of [512, 1010]) {
    if (kind === 'sun') { S(C.橘, 56, arc(cx, 265, 34, 0, 6.3)); S(C.橘, 50, [[cx, 265]]); for (let i = 0; i < 9; i++) { const a = i * .698; S(C.紅, 15, [[cx + Math.cos(a) * 92, 265 + Math.sin(a) * 92], [cx + Math.cos(a) * 128, 265 + Math.sin(a) * 128]]); } }
    if (kind === 'cloud') { S(C.藍, 20, [...arc(cx - 70, 280, 42, 2.2, 4.9), ...arc(cx, 235, 62, 3.6, 6.1), ...arc(cx + 78, 280, 40, 4.8, 7.6), [cx - 90, 318]]); S(C.粉紅, 13, [[cx - 80, 366], [cx + 70, 366]]); }
    if (kind === 'leaf') { for (const [a, o] of [[-1, 0], [1, 8]]) { S(C.綠, 34, [[cx, 330], [cx + a * 40, 260 + o], [cx + a * 88, 205 + o]]); S(C.綠, 22, [[cx + a * 20, 290], [cx + a * 66, 262 + o], [cx + a * 92, 210 + o]]); } S(C.綠, 12, [[cx, 395], [cx, 300]]); }
    if (kind === 'hill') { S(C.藍, 22, [[cx - 130, 340], [cx - 60, 230], [cx - 25, 270], [cx + 45, 175], [cx + 130, 340]]); S(C.綠, 22, [[cx - 130, 372], [cx + 130, 372]]); S(C.紅, 48, [[cx - 95, 175]]); }
    if (kind === 'bamboo') { for (const dx of [-54, 0, 54]) { for (let i = 0; i < 4; i++) S(C.綠, 24, [[cx + dx, 150 + i * 62 + dx * .2], [cx + dx, 194 + i * 62 + dx * .2]]); } }
  }
  if (kind === 'fu') { l.redo(); const x = l.x; x.fillStyle = crayon(l.img, C.紅); x.font = '250px Huninn,"PingFang TC",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (const cx of [0, 512, 1024]) x.fillText('福', cx, 262); l.tex.needsUpdate = true; return }
  l.redo();
}
