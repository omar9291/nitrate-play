// The hand of the man upstairs. A second hand as an actor: it comes, reaches, takes people by the collar, lies down as a bridge, and it trembles.
// The same class plays the pale hand that shows the player a movement ({ ghost: true }) and the woman's hand at the end ({ woman: true }).
// All places are in the picture (film space, 1200 x 900). Every method starts at once. What it gives back can be waited for with `yield * old.moveTo(..)`, or be left alone.
import { FW, FH, clamp, lerp, smooth, damp } from './const.js'
import { Hand } from './hand.js'

function * until(fn) { yield fn }
const jerk = t => { t = clamp(t); return t * t * t * (10 + t * (6 * t - 15)) }
const reach = t => .93 * jerk(t / .76) + .07 * jerk((t - .68) / .32)   // an old arm stops a little too early, looks, and does the rest
export class OldHand {
  constructor(d, { ghost = false, woman = false } = {}) {
    this.d = d; this.ghost = ghost; this.woman = woman; const h = this.h = new Hand(); h.owner = this
    h.old = !woman; h.woman = woman; h.size = woman ? .85 : ghost ? 1.1 : 1.35; h.over = false; h.half = 0; h.setDepth(.06)
    this.trem = h.tremble = woman ? 0 : ghost ? .7 : .5; this._tr = null; this.dark = ghost ? d.bath === 'bare' || d.bath === 'paper' ? .35 : .5 : .97; this.soft = ghost ? 8 : 5; this.shade = ghost ? 0 : 1
    this.at = { x: 600, y: FH + 700 }; this.way = null; this.fn = null; this.job = null; this.pull = { x: 0, y: 0 }; this.has = null; this.firm = false; this.on = false; this.lies = false; this.onFinger = null
  }
  get tip() { return this.h.tip } get palm() { return this.h.palm } get pinch() { return this.h.pinch } get tray() { return this.h.tray }
  get here() { return this.on && !this.leaving }

  // ---- coming and going
  // from = where it starts, else it comes out of the edge its arm belongs to
  show({ x = 600, y = 450, over = false, size, pose = 'open', flip = -1, from, secs = 1.4, grip = false } = {}) {
    const h = this.h, D = this.d.hands; if (size) h.size = size; h.over = over; h.unlock?.(); h.fingers = null; h.setPose(pose); h.setFlip(flip); h.setGrip(grip)
    if (!this.on) { const s = from || { x: x + (x < 600 ? -60 : 60), y: over ? -520 : FH + 520 }; this.at.x = s.x; this.at.y = s.y; this.pull.x = this.pull.y = 0; h.raise(); h.setTarget(s.x, s.y); h.settle?.(false); if (this.ghost) this.shade = 0 }
    this.on = true; this.leaving = false; this.fade = 0; this.job = this.fn = null; this._lift(); if (!D.includes(this)) D.push(this)
    return this.moveTo(x, y, secs)
  }
  // it draws back the way it came. Whoever hangs on it is let go first
  hide(secs = 1) {
    if (!this.on) return until(() => true); if (this.has) this.drop(); this.job = this.fn = null; this._lift(); this.leaving = true
    const h = this.h, y = h.over ? Math.min(-520, this.at.y - 300) : FH + 520 * Math.max(1, (h.size || 1) * .8), m = this._go(() => ({ x: this.at.x, y }), secs, 0); m.end = () => this._out(); return until(() => !this.on)
  }
  _out() { this.on = this.leaving = false; this.way = this.fn = this.job = null; this.h.lower(); this._lift(); const D = this.d.hands, i = D.indexOf(this); if (i >= 0) D.splice(i, 1) }

  // ---- moving
  _go(to, secs, arc = .08) { const a = { ...this.at }; return this.way = { a, to: typeof to === 'function' ? to : () => to, t: 0, secs: Math.max(.05, secs), arc, done: false } }
  moveTo(x, y, secs = 1.6) { this.job = this.fn = null; const m = this._go({ x, y }, secs); return until(() => m.done || this.way !== m) }
  follow(fn) { this.way = this.job = null; this.fn = fn; return this }                    // fn() -> {x, y}, or null to stay where it is
  _do(gen) { this.fn = null; const b = this.job = { stack: [gen], wait: 0, cond: null, over: false }; return until(() => b.over || this.job !== b) }   // a little scene of its own, goes on even when nobody waits for it

  // ---- taking and carrying: b is somebody or something of the world
  _hold(b) { const w = this.d.w; if (!b.p) return w.toFilm(b.x, b.y - (b.cy || 0)); const s = b.scale, g = b.p.hang; return w.toFilm(b.x + (g?.x || 0) * s * b.p.facing, b.y + (g?.y ?? -b.h * .85) * s) }
  pick(b, secs) {
    const self = this; return this._do((function * () {
      const h = self.h, w = self.d.w, f0 = self._hold(b); self._lift(); h.fingers = null; h.setPose('open'); h.setGrip(false)
      const m = self._go(() => self._hold(b), secs ?? clamp(Math.hypot(f0.x - self.at.x, f0.y - self.at.y) / 420, .7, 1.9)); const off = () => b.p && (!b.live || b.leaving != null); yield () => m.done || off(); if (off()) return
      h.setGrip(true); yield .2; if (off()) return
      self.take(b); yield .12; const at = { ...self.at }; const up = self._go({ x: at.x, y: at.y + (h.over ? -70 : -46) }, .55); yield () => up.done
    })())
  }
  take(b) {                                                    // closes the fingers around it here and now
    const w = this.d.w; if (w.held === b) w.held = null; if (w.tug === b) w.tug = null; b.by?.let?.(b); this.h.fingers = null; this.h.setPose('open'); this.h.setGrip(true); this.has = b; b.by = this; b.state = 'carried'; b.order = null; b.palm = null; if (!b.p) b.fixed = false
    w.sound?.event('grab', { pan: w.pan(b.x), gain: .8 }); return b
  }
  // the feet of a person, or the middle of a thing, end at x, y
  carry(x, y, secs = 1.8) { const b = this.has, f = b && this._hold(b), g = b && this.d.w.toFilm(b.x, b.y - (b.cy || 0)), m = this._go({ x: x + (b?.p ? f.x - g.x : 0), y: y + (b?.p ? f.y - g.y : 0) }, secs, .12); this.job = this.fn = null; return until(() => m.done || this.way !== m) }
  drop(slow) {                                                 // lets go. Whoever pulls on it has it then
    const b = this.has, w = this.d.w; if (!slow) this.h.fingers = null; this.h.setGrip(false); if (!b) return null; this.let(b)
    if (w.tug === b) { w.tug = null; w.held = b; b.state = 'held'; b.ever = true; w.on.grab?.(b) }
    else if (b.p) { b.state = 'air'; b.fallFrom = b.y; b.vx = this.h.vx * .3; b.vy = clamp(this.h.vy * .3, -200, 200); b.calm = 1.5 } else { b.state = 'free'; b.vx = this.h.vx * .4; b.vy = this.h.vy * .4 }
    return b
  }
  let(b) { if (this.has === b) this.has = null; if (b.by === this) b.by = null; this.h.setGrip(false) }

  // ---- the bridge: y is the height of the walkable edge. It can carry people as soon as it lies
  lieFlat(x, y, secs = 3) {
    const self = this; return this._do((function * () {
      const h = self.h; if (self.has) self.drop(); h.fingers = null; h.setGrip(false); h.setPose('flat'); const a = self._go({ x, y: y - 64 }, secs * .62); yield () => a.done
      self.lies = true; const H = self.d.w.hands; if (!H.includes(h)) H.push(h); const b = self._go({ x, y }, secs * .38, 0); yield () => b.done
      self.d.sound?.event('creak', { gain: .35, pan: clamp((x - 600) / 700, -1, 1) })
    })())
  }
  _lift() { this.lies = false; const H = this.d.w.hands, i = H ? H.indexOf(this.h) : -1; if (i >= 0) H.splice(i, 1) }
  point(x, y, secs = 1.4) { this._lift(); this.h.setGrip(false); this.h.setPose('point'); return this.moveTo(x, y, secs) }

  // ---- the trembling
  shake(k = .5, secs = .4) { this._tr = { a: this.trem, b: k, t: 0, secs: Math.max(.01, secs) }; const q = this._tr; return until(() => this._tr !== q) }
  calm(secs = 1.5) { return this.shake(0, secs) }
  // closes the whole hand around what it holds
  clench() { this.h.fingers = 0; this.firm = true; return this }
  // the little finger first, the thumb last. What it held is free when the index finger has let go
  openFingers(secs = 3) {
    const self = this, h = this.h; return this._do((function * () {
      if (h.fingers == null) { h.fingers = 0; yield .4 } const t0 = self.d.time; let n = 0
      yield () => {
        const q = clamp((self.d.time - t0) / secs) * 5, k = Math.min(4, Math.floor(q)); h.fingers = k + smooth(0, .7, q - k)
        while (n <= k) { self.onFinger?.(n); self.d.sound?.event('creak', { gain: .16 + n * .03, pitch: 1.5 - n * .08, pan: clamp((h.palm.x - 600) / 700, -1, 1) }); n++ }
        if (h.fingers >= 3.95 && self.has) { self.firm = false; self.drop(true) } return q >= 5
      }
      h.setGrip(false); h.setPose('open'); yield .25; h.fingers = null; self.firm = false
    })())
  }

  // ---- the pale hand shows a movement once: { pose, path: [[x, y, grip, depth], ..], secs }
  demo({ pose = 'open', path, secs = 2.5, flip = 1 }) {
    const P = path.map(p => ({ x: p[0], y: p[1], g: p[2] || 0, d: p[3] })), L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.max(30, Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y)))
    const self = this, h = this.h, end = L[L.length - 1] || 1; this.show({ x: P[0].x, y: P[0].y, from: { x: P[0].x + 20, y: P[0].y + 90 }, pose, flip, secs: .7, grip: P[0].g > .5 }); h.setDepth(P[0].d ?? .06)
    return this._do((function * () {
      yield () => self.way?.done !== false; yield .25; const t0 = self.d.time; let i = 0
      if (P.length > 1) yield () => { const s = smooth(0, 1, (self.d.time - t0) / secs) * end; while (i < P.length - 2 && s > L[i + 1]) i++; const a = P[i], b = P[i + 1], q = clamp((s - L[i]) / (L[i + 1] - L[i])); self.at.x = lerp(a.x, b.x, q); self.at.y = lerp(a.y, b.y, q); h.setGrip((q > .9 ? b : a).g > .5); if (b.d != null) h.setDepth(lerp(a.d ?? .06, b.d, q)); return s >= end }
      yield .45; yield * self._fade()
    })())
  }
  * _fade() { this.fade = 1; yield () => this.shade <= .01; this._out() }
  vanish() { this.way = this.fn = null; return this._do(this._fade()) }                       // into the light, wherever it is

  update(dt) {
    if (!(dt > 0) || !this.on) return; const h = this.h, d = this.d
    const j = this.job; if (j && !d.constructor.run(j, dt)) { j.over = true; if (this.job === j) this.job = null }
    if (!this.on) return; const m = this.way
    if (m && !m.done) {
      m.t += dt; const b = m.to(), q = m.t / m.secs, e = reach(q), dx = b.x - m.a.x, dy = b.y - m.a.y, k = Math.sin(clamp(q) * Math.PI) * m.arc * (dx < 0 ? 1 : -1)
      this.at.x = m.a.x + dx * e - dy * k; this.at.y = m.a.y + dy * e + dx * k; if (q >= 1) { m.done = true; m.end?.() } if (!this.on) return
    } else if (this.fn) { const g = this.fn(); if (g) { this.at.x = damp(this.at.x, g.x, 6.5, dt); this.at.y = damp(this.at.y, g.y, 6.5, dt) } }
    if (this._tr) { const t = this._tr; t.t += dt; this.trem = lerp(t.a, t.b, smooth(0, 1, t.t / t.secs)); if (t.t >= t.secs) this._tr = null }
    this.shade = this.fade ? Math.max(0, this.shade - dt / .5) : Math.min(1, this.shade + dt / .5); if (this.shade <= 0) this.fade = 0
    // somebody pulls on what it holds: it gives way a little, not more
    const w = d.w, T = w.tug && w.tug === this.has ? w.tug : null; let px = 0, py = 0; if (T) { const p = d.hand.pinch, vx = p.x - this.at.x, vy = p.y - this.at.y, l = Math.hypot(vx, vy) || 1, n = 34 * (1 - Math.exp(-l / 90)); px = vx / l * n; py = vy / l * n }
    this.pull.x = damp(this.pull.x, px, 9, dt); this.pull.y = damp(this.pull.y, py, 9, dt); h.tremble = clamp(this.trem + (T ? .35 : 0))
    h.setTarget(this.at.x + this.pull.x, this.at.y + this.pull.y); h.update(dt)
    // nobody else sets these for it: main looks only after the hand of the player. Next to a huge soft hand it is soft too, so that both fit into the small picture of the shadows
    h.blur = d.hand.blur > 14 ? Math.max(this.soft, 15) : this.soft; h.darkness = this.dark * this.shade
  }
}
