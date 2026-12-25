// The round light with which he searches the table. It writes look.iris, whoever it sees long enough gets on.caught.
// All places are in the picture (film space, 1200 x 900). Movements start at once, what they give back can be waited for: yield * eye.look(..)
// The reel has to call update(dt) once per picture, or let watch() do it: d.bg(eye.watch()).
import { FW, FH, clamp, lerp, smooth, damp } from './const.js'

const NEED = { mouse: .6, real: 1, touch: .8 }                  // so many seconds in the light, then he has seen you
function * until(fn) { yield fn }
export class EyeLight {
  constructor(d, { r = 150, out = .2 } = {}) {
    this.d = d; this.r = this.size = r; this.out = out; this.x = 600; this.y = 450; this.on = { caught: null, dark: null }
    this.k = 0; this.want = 0; this.rate = 1; this.way = null; this.fn = null; this.hunts = false; this.lid = 1; this.soft = 34; this.glow = 1.3; this.rub = 0; this.lights = out; this.t = 0; this.black = 0; this.heat = 0; this.dead = false
  }
  get isOpen() { return this.want > 0 }
  // the room goes dim and only the round light is left. from = where it waits
  open(secs = 1.5, from) { if (from) { this.x = from.x; this.y = from.y } this.want = 1; this.rate = 1 / Math.max(.05, secs); return until(() => this.k >= 1) }
  shut(secs = 1.5) { this.want = 0; this.rate = 1 / Math.max(.05, secs); this.hunts = false; return until(() => this.k <= 0) }
  // ---- moving
  // along the points at one speed. x can be a function. A third number = so many seconds it stays there, or a function that is asked how long
  path(points, speed = 170) { const w = this.way = { P: points.map(p => [...p]), i: 0, v: 0, speed: Math.min(260, speed), stay: 0, done: false }; this.fn = null; return until(() => w.done || this.way !== w) }
  look(x, y, secs = 1) { const w = this.way = { a: { x: this.x, y: this.y }, b: { x, y }, t: 0, secs: Math.max(.05, secs), done: false }; this.fn = null; return until(() => w.done || this.way !== w) }
  follow(fn, late = .4) { this.fn = fn; this.late = late; this.way = null; return this }
  hold(secs = 0) { this.way = this.fn = null; return (function * () { yield secs })() }
  zoom(r) { this.size = r; return this }
  // he blinks: the lid comes down n times
  * blink(n = 1, secs = .2) { for (let i = 0; i < n; i++) { const t0 = this.t; yield () => (this.lid = Math.abs(Math.cos(clamp((this.t - t0) / secs) * Math.PI))) > .99 && this.t - t0 > secs * .6; this.lid = 1; this.d.sound?.event('snap', { gain: .18, pitch: .6 }); if (i < n - 1) yield .16 } }
  // and he wipes the glass: small circles, the edge goes soft and comes back sharp
  * wipe(secs = 1.7) { const t0 = this.t; let n = 0; yield () => { const q = clamp((this.t - t0) / secs); this.rub = Math.sin(q * Math.PI); if (q * 3 > n) { n++; this.d.sound?.event('wipe', { gain: .7, pitch: 1 + n * .06, pan: clamp((this.x - 600) / 700, -1, 1) }) } return q >= 1 }; this.rub = 0 }

  // ---- what it sees
  lit(x, y) { return this.k > .5 && Math.hypot(x - this.x, y - this.y) < this.r * this.lid - 12 && !(this.d.hand.present > .4 && this.d.hand.shade(x, y) >= .5) }
  covered(a) { return (this.d.w.set?.cover?.() || []).some(c => a.x > c.x0 + 6 && a.x < c.x1 - 6) }
  sees(a) {                                                     // two of head, chest and feet are lit
    if (!a.live || a.state === 'held' || a.state === 'carried' || this.covered(a)) return false; const w = this.d.w; let n = 0
    for (const k of a.id === 'cat' ? [.8, .4, .1] : [.88, .55, .12]) { const f = w.toFilm(a.x, a.y - a.h * k); if (this.lit(f.x, f.y)) n++ } return n > 1
  }
  // how much of the round light is dark because a hand is in front of it, 0..1
  shaded() { const H = this.d.hand; if (H.present < .5) return 0; let n = 0, m = 0; for (const [q, c] of [[0, 1], [.38, 6], [.72, 8]]) for (let i = 0; i < c; i++) { const a = i / c * 6.283 + q, x = this.x + Math.cos(a) * this.r * q, y = this.y + Math.sin(a) * this.r * q; if (x < 0 || x > FW || y > 775 || y < 0) continue; m++; if (H.shade(x, y) > .5) n++ } return m ? n / m : 0 }

  * watch() { let t = this.d.time; yield () => { const dt = this.d.time - t; t = this.d.time; this.update(dt); return this.dead } }
  update(dt) {
    if (!(dt > 0)) return; const d = this.d, L = d.look
    if (d.cardNow && !d.cardNow.over) { if (this.k > 0) { d.iris(600, 450, 1200, true); L.iris.out = 0; L.iris.soft = 40; L.exposure = 1; this.off = true } return }   // a card is read with all the light there is
    this.t += dt; const was = this.k; this.k = clamp(this.k + clamp(this.want - this.k, -dt * this.rate, dt * this.rate))
    const W = this.way; if (W && !W.done) {
      if (W.P) {                                                // from point to point, soft at the start and at every stop
        const p = W.P[W.i]; if (W.stay > 0) { W.stay -= dt; W.v = 0; if (W.stay <= 0) W.i++ }
        else if (!p) W.done = true
        else { const tx = typeof p[0] === 'function' ? p[0]() : p[0], x = tx - this.x, y = p[1] - this.y, l = Math.hypot(x, y), rest = p[2] ? Math.max(24, l * 2.2) : 1e9; W.v = Math.min(W.speed, W.v + dt * 340, rest); const s = W.v * dt; if (l <= s + .5) { this.x = tx; this.y = p[1]; const q = typeof p[2] === 'function' ? p[2]() : p[2]; if (q > 0) W.stay = q; else W.i++ } else { this.x += x / l * s; this.y += y / l * s } }
        if (W.i >= W.P.length) W.done = true
      } else { W.t += dt; const q = smooth(0, 1, W.t / W.secs); this.x = lerp(W.a.x, W.b.x, q); this.y = lerp(W.a.y, W.b.y, q); if (q >= 1) W.done = true }
    } else if (this.fn) { const p = this.fn(); if (p) { const k = 1 / this.late, ox = this.x, oy = this.y; this.x = damp(this.x, p.x, k, dt); this.y = damp(this.y, p.y, k, dt); const l = Math.hypot(this.x - ox, this.y - oy), m = (p.speed || 620) * dt; if (l > m) { this.x = ox + (this.x - ox) * m / l; this.y = oy + (this.y - oy) * m / l } } }
    this.r = damp(this.r, this.size, 4, dt)
    if (this.k <= 0) { if (was > 0) { d.iris(600, 450, 1200, true); L.iris.out = 0; L.iris.soft = 40; L.exposure = 1 } return }
    // somebody speaks: the table must be readable, so a little more light falls outside
    this.lights = damp(this.lights, d.voice && d.time < d.voice.end ? Math.max(.7, this.out) : this.out, 5, dt)
    const T = this.t, ox = Math.sin(T * 1.1) * 3 + Math.sin(T * 2.7) * 1.6 + Math.sin(T * 13) * 24 * this.rub, oy = Math.cos(T * .9) * 3 + Math.cos(T * 13) * 15 * this.rub
    d.iris(this.x + ox, this.y + oy, Math.max(1, this.r * this.lid), true); L.iris.soft = this.soft + this.rub * 60; L.exposure = lerp(1, this.glow, this.k); L.iris.out = lerp(1, this.lights * (.35 + .65 * this.lid), smooth(0, 1, this.k)); this.off = false
    if (this.hunts) this.hunt(dt); else this.heat = damp(this.heat, 0, 2, dt)
  }
  hunt(dt) {
    const d = this.d, need = NEED[d.touch ? 'touch' : d.by || 'mouse'] ?? .6; let top = 0
    for (const a of d.w.actors) {
      if (!a.live || a.safe || a.cool > d.time) { a.seen01 = 0; continue }
      const s = this.sees(a), b = a.seen01 || 0; a.seen01 = clamp(b + (s ? dt / need : -2 * dt / need))
      if (s && b < .12 && a.seen01 >= .12 && !(a.warned > d.time)) { a.warned = d.time + 2.5; a.emote('!', 1.3); d.sound?.event('notice', { gain: .5, pan: d.w.pan(a.x) }) }
      top = Math.max(top, a.seen01); if (a.seen01 >= 1) { a.seen01 = 0; this.on.caught?.(a) }
    }
    this.heat = damp(this.heat, top, 6, dt); const q = this.shaded(); this.black = q > .78 && !(this.sure > this.t) ? this.black + dt : Math.max(0, this.black - dt * 2); if (this.black > .55) { this.black = 0; this.on.dark?.() }
  }
}
