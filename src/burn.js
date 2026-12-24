// Burning nitrate in a jammed gate. A small grid on the CPU, all the beauty lives in the shader (projector.js).
// data   RGBA8: R how far the film is gone (0.5 = the edge of the hole), G heat (softens, browns, bubbles), B glow of the edge, A cooled crust
// smokeData R8: smoke that rises from cooled and burning edges
import { FW, FH, clamp, hash } from './const.js'
const STEP = 1 / 60
export class Burn {
  constructor(w = 160, h = 120) {
    this.w = w; this.h = h; const n = w * h
    this.gone = new Float32Array(n); this.hot = new Float32Array(n); this.tmp = new Float32Array(n)
    this.glow = new Float32Array(n); this.char = new Float32Array(n); this.smoke = new Float32Array(n); this.smoke2 = new Float32Array(n)
    this.paper = new Float32Array(n) // uneven emulsion: some places catch early, some resist
    this.data = new Uint8Array(n * 4); this.smokeData = new Uint8Array(n)
    const v = (x, y, s) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), k = fy * fy * (3 - 2 * fy), H = (a, b) => hash(a * 157 + b * 7919 + s * 31337)
      return (H(xi, yi) * (1 - u) + H(xi + 1, yi) * u) * (1 - k) + (H(xi, yi + 1) * (1 - u) + H(xi + 1, yi + 1) * u) * k }
    this.vn = v
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const n = .5 * v(x / 15, y / 15, 1) + .33 * v(x / 6, y / 6, 2) + .17 * v(x / 2, y / 2, 3); this.paper[y * w + x] = clamp((n - .5) * 1.7 + .5) }
    this.sw = 40; this.sh = 30; this.sg = new Float32Array(41 * 31); this.sk = 0
    this.pulse = new Float32Array(21 * 16)
    this.sources = []; this.total = 0; this.coolness = 0; this.edge = 0; this.active = false; this.t = 0; this.acc = 0; this.version = 0
    this._pack()
  }
  clear() { for (const a of [this.gone, this.hot, this.glow, this.char, this.smoke, this.smoke2, this.sg]) a.fill(0); this.sources.length = 0; this.total = this.coolness = this.edge = this.acc = 0; this.active = false; this._pack() }
  // where the hand has cooled the edge it stays crusted (char) and wakes up again only some seconds after the light is back
  // a spot of the frame gets too hot: it browns first, boils, and after about a second the hole opens
  ignite(fx, fy, r = 40) { this.sources.push({ x: fx / FW * this.w, y: fy / FH * this.h, r: Math.max(1.6, r / FW * this.w), age: 0 }); this.active = true }
  _shade(shade) {
    // the hand is read on a coarse grid, a third of the rows per call, only where something is hot
    const W = this.sw, Hh = this.sh
    if (!shade) { this.sg.fill(0); return }
    const k = this.sk = (this.sk + 1) % 3
    for (let j = k; j <= Hh; j += 3) for (let i = 0; i <= W; i++) {
      const gx = Math.min(this.w - 1, i * this.w / W | 0), gy = Math.min(this.h - 1, j * this.h / Hh | 0), c = gy * this.w + gx
      this.sg[j * (W + 1) + i] = this.hot[c] > .012 || this.smoke[c] > .02 || this.sources.length ? clamp(shade(i * FW / W, j * FH / Hh)) : 0
    }
  }
  _sg(x, y) { const u = x * this.sw / this.w, v = y * this.sh / this.h, i = u | 0, j = v | 0, a = u - i, b = v - j, g = this.sg, o = j * (this.sw + 1) + i, q = this.sw + 1
    return (g[o] * (1 - a) + g[o + 1] * a) * (1 - b) + (g[o + q] * (1 - a) + g[o + q + 1] * a) * b }
  update(dt, { power = 1, shade = null } = {}) {
    if (!this.active) return
    dt = Math.min(dt, .1); this._shade(shade); this.acc += dt
    let n = 0; while (this.acc >= STEP && n++ < 6) { this.acc -= STEP; this._step(STEP, power) }
    if (n) this._pack()
  }
  _step(dt, power) {
    const { w, h, gone, hot, tmp, glow, char, smoke, paper } = this; this.t += dt
    // the fire eats in jumps: every region has its own nervous pulse
    const pw = 21; for (let j = 0; j < 16; j++) for (let i = 0; i < pw; i++) { const p = this.vn(i * .7 + this.t * .5, j * .7 + this.t * .3, 9); this.pulse[j * pw + i] = .16 + 3.2 * Math.pow(clamp((p - .42) / .4), 1.6) }
    for (const s of this.sources) { s.age += dt
      const R = Math.ceil(s.r * 1.8), warm = Math.min(1, power * 5) * dt * clamp(1.6 - s.age * .25) * 1.15
      for (let y = Math.max(1, s.y - R | 0); y < Math.min(h - 1, s.y + R); y++) for (let x = Math.max(1, s.x - R | 0); x < Math.min(w - 1, s.x + R); x++) { const d = Math.hypot(x - s.x, y - s.y) / s.r; if (d < 1.8) hot[y * w + x] = Math.min(1.1, hot[y * w + x] + warm * Math.exp(-d * d * 1.3) * (1 - this._sg(x, y))) } }
    this.sources = this.sources.filter(s => s.age < 5)
    const fuel = Math.min(1, power * 4), D = 13 * dt, dec = .36 * dt
    let sum = 0, edge = 0, cool = 0, any = this.sources.length
    for (let y = 0; y < h; y++) { const up = y ? -w : 0, dn = y < h - 1 ? w : 0
      for (let x = 0; x < w; x++) { const c = y * w + x, H = hot[c], g = gone[c]
        const l = x ? hot[c - 1] : H, r = x < w - 1 ? hot[c + 1] : H, lap = l + r + hot[c + up] + hot[c + dn] - 4 * H
        if (H < .0005 && lap < .0005 && g === 0 && glow[c] === 0) { tmp[c] = 0; continue }
        const s = this._sg(x, y), light = 1 - s, front = g > .06 && g < .96 ? 1 : 0
        let nh = H + D * lap - dec * H - H * s * 3.4 * dt
        if (front) { nh += 2.6 * dt * light * fuel * (1 - H * .7) * (1 - .92 * char[c]); if (light < .5) nh -= 1.6 * dt * (nh > 0 ? 1 : 0) }
        if (nh < 0) nh = 0; else if (nh > 1.15) nh = 1.15
        tmp[c] = nh; any += nh > .02 || front && glow[c] > .02 ? 1 : 0
        const px = x * 20 / w, py = y * 15 / h, pi = px | 0, pj = py | 0, pa = px - pi, pb = py - pj, o = pj * pw + pi
        const pu = (this.pulse[o] * (1 - pa) + this.pulse[o + 1] * pa) * (1 - pb) + (this.pulse[o + pw] * (1 - pa) + this.pulse[o + pw + 1] * pa) * pb
        const thr = .10 + .27 * paper[c] + .5 * char[c], lit = clamp((light - .35) * 1.6)
        let rate = nh > thr ? (nh - thr) * 3.3 * pu * power * lit * (.42 + 1.3 * g) : 0
        if (g > .5 && g < 1) rate = Math.max(rate, .55 * lit * power * (1 - char[c]))
        const ng = Math.min(1, g + rate * dt); gone[c] = ng; if (ng > .5) sum++
        // glow follows the living edge and dies slowly in the shade
        const want = front && ng < .97 ? clamp(.35 + rate * 1.4) * (1 - char[c]) * lit * Math.min(1, power * 2.5) : 0
        glow[c] += (want - glow[c]) * (want > glow[c] ? 9 : (s > .4 ? 2.2 : 3.4)) * dt; if (glow[c] < .002) glow[c] = 0
        if (front) { const dead = s > .4 ? s : 0; char[c] += (dead - char[c]) * (dead ? 2.2 : .16) * dt; edge++; cool += s }
        if (front && (glow[c] > .05 || s > .4 && nh > .04)) smoke[c] = Math.min(1, smoke[c] + dt * (s > .4 ? 5.5 * Math.min(1, nh * 4) : .22) * (.4 + paper[c]))
      } }
    this.hot = tmp; this.tmp = hot
    // smoke climbs, sways and thins out
    const S = this.smoke, N = this.smoke2, rise = 15 * dt, fade = Math.exp(-dt * .62)
    for (let y = 0; y < h; y++) { const sway = (Math.sin(y * .13 + this.t * 1.7) * 5 + Math.sin(y * .31 - this.t * 2.6) * 3) * dt, sy = Math.min(h - 1, y + rise), j = sy | 0, b = sy - j, j2 = Math.min(h - 1, j + 1)
      for (let x = 0; x < w; x++) { const sx = clamp(x - sway, 0, w - 1.001), i = sx | 0, a = sx - i, v = (S[j * w + i] * (1 - a) + S[j * w + i + 1] * a) * (1 - b) + (S[j2 * w + i] * (1 - a) + S[j2 * w + i + 1] * a) * b
        N[y * w + x] = v < .003 ? 0 : v * fade } }
    this.smoke = N; this.smoke2 = S
    this.total = sum / (w * h); this.edge = edge / (w + h); this.coolness += ((edge ? cool / edge : 0) - this.coolness) * Math.min(1, dt * 8)
  }
  _pack() { const { data, gone, hot, glow, char, smoke, smokeData } = this; for (let i = 0, j = 0; i < gone.length; i++, j += 4) { data[j] = gone[i] * 255; data[j + 1] = Math.min(255, hot[i] * 255); data[j + 2] = Math.min(255, glow[i] * 255); data[j + 3] = Math.min(255, char[i] * 255); smokeData[i] = Math.min(255, smoke[i] * 255) } this.version++ }
  _get(a, fx, fy) { const x = clamp(fx / FW * this.w - .5, 0, this.w - 1.001), y = clamp(fy / FH * this.h - .5, 0, this.h - 1.001), i = x | 0, j = y | 0, u = x - i, v = y - j, o = j * this.w + i, w = this.w; return (a[o] * (1 - u) + a[o + 1] * u) * (1 - v) + (a[o + w] * (1 - u) + a[o + w + 1] * u) * v }
  at(fx, fy) { return fx < 0 || fy < 0 || fx > FW || fy > FH ? 0 : this._get(this.gone, fx, fy) } // 0 whole .. 1 gone, the visible edge of the hole is at 0.5
  heat(fx, fy) { return fx < 0 || fy < 0 || fx > FW || fy > FH ? 0 : Math.min(1, this._get(this.hot, fx, fy)) }
}
