// 竹琴聲：走幾步響一聲，五聲音階的小旋律，全部即時合成
const SCALE = [262, 294, 330, 392, 440, 523, 587, 659, 784], TUNE = [4, 5, 7, 5, 4, 3, 4, 2, 3, 4, 5, 3, 2, 0, 1, 2, 3, 2, 4, 5, 7, 8, 7, 5, 4, 3, 2, 3];
let ctx, out, air, hiss, on = false, i = 0;
function boot() {
  ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.gain.value = 0; out.connect(ctx.destination);
  const n = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), d = n.getChannelData(0); let v = 0; for (let k = 0; k < d.length; k++) { v = v * .985 + (Math.random() * 2 - 1) * .015; d[k] = v * Math.min(1, k / 8000, (d.length - k) / 8000); }
  const w = ctx.createBufferSource(); w.buffer = n; w.loop = true; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = .5; air = ctx.createGain(); air.gain.value = on ? .5 : 0; w.connect(f).connect(air).connect(out); w.start();
  hiss = ctx.createBuffer(1, ctx.sampleRate * .5, ctx.sampleRate); const h = hiss.getChannelData(0); for (let k = 0; k < h.length; k++) h[k] = Math.random() * 2 - 1;
}
const wake = () => { if (on) return true; try { if (!ctx) boot(); ctx.resume(); out.gain.cancelScheduledValues(0); out.gain.value = .8; return true; } catch { return false } };
const puffOf = (t, f0, q, a, len) => { const b = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); b.buffer = hiss; f.type = 'bandpass'; f.frequency.value = f0; f.Q.value = q; g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(.0004, t + len); b.connect(f).connect(g).connect(out); b.start(t, Math.random() * .3, len + .02); };
const tone = (t, f, a, len, drop = 1) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(f * drop, t); o.frequency.exponentialRampToValueAtTime(f, t + .06); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + .005); g.gain.exponentialRampToValueAtTime(.0004, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + .02); };
export const bamboo = {
  // 四種竹樂器：竹琴清脆、拍筒琴低而短、竹鼓厚、搖琴一串抖音
  band(kind, n) {
    if (kind === 'kin') return this.play(n, true); if (!wake()) return; const t = ctx.currentTime + .01;
    if (kind === 'pipe') { const f = SCALE[n] / 2; tone(t, f, .34, .42, 1.25); tone(t, f * 2, .1, .16); puffOf(t, 700, .8, .2, .05); }
    else if (kind === 'drum') { tone(t, 82, .55, .55, 1.9); puffOf(t, 320, .7, .28, .09); }
    else for (let k = 0; k < 9; k++) { const u = t + k * .085, a = .085 * Math.sin(Math.PI * (k + 1) / 10); tone(u, SCALE[n], a, .2); tone(u, SCALE[n] * 2, a * .7, .14); }
  },
  clap() { if (!wake()) return; const t = ctx.currentTime; for (let k = 0; k < 150; k++) { const u = Math.random() * 3.2, e = Math.min(1, u * 5) * Math.min(1, (3.3 - u) / 1.6); puffOf(t + u, 900 + Math.random() * 1500, 1.4, .1 * e + .001, .035 + Math.random() * .03); } },
  toggle() { try { if (!ctx) boot(); on = !on; ctx.resume(); air.gain.setTargetAtTime(on ? .5 : 0, ctx.currentTime, .15); out.gain.setTargetAtTime(on ? .8 : 0, ctx.currentTime, .15); if (on) this.next() } catch { on = false } return on },
  next() { if (on) this.play(TUNE[i++ % TUNE.length]) },
  play(n, tap) {
    if (tap && !on) { try { if (!ctx) boot(); ctx.resume(); out.gain.value = .8; } catch { return } }
    if (!ctx || (!on && !tap)) return; const t = ctx.currentTime + .01, f = SCALE[n % 9];
    for (const [m, a, len] of [[1, .32, .9], [2.76, .09, .22], [5.4, .04, .08]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + .004); g.gain.exponentialRampToValueAtTime(.0004, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + .02); }
  }
};
