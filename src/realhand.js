// NITRATE, the eye: the player's REAL hand becomes the shadow. Strictly opt-in.
// Two eyes can deliver the 21 points per hand: webeye.js (every newer browser, the normal way) or, with ?eye=mac and npm start,
// the little program tools/eye/eye.swift (Apple's hand tracking, numbers only, no picture ever reaches the browser). This class turns the points into the same capsules that the rig in hand.js writes, so that people
// can stand on the shadow, hide under it and be lifted by it without knowing the difference.
//   const real = new RealHand(hand); await real.start(); every frame: hand.update(dt); real.apply(dt, offX, offY)
import { FH, TAU, clamp, lerp, smooth } from './const.js'
import { MAX_CAPS } from './hand.js'
import { WebEye } from './webeye.js'

const HOLE = 63, SLAB = 40, S_MIN = .9, S_MAX = 3.4, SOLID = 1.45, PALM = 165 // PALM = wrist to middle knuckle in film units at scale 1
// thickness, the same numbers as the rig
const FR = [[19.4, 17.4, 17.8, 15.4, 15.6, 12.6], [19.8, 17.8, 18.2, 15.7, 15.9, 12.8], [19, 17, 17.4, 15, 15.2, 12.2], [16.8, 15, 15.3, 13.2, 13.4, 10.8]]
const TR = [26, 20, 20, 17.4, 19, 13], KNR = [20, 20, 19, 17]
const WRIST = 0, TH = 1, FI = f => 5 + f * 4 // point numbers: thumb 1..4, index 5..8, middle 9..12, ring 13..16, little 17..20
const HOLD = .3, TAKE = .25 // seconds a lost hand keeps its shape, seconds a fresh hand needs to come in

export const REAL_TEXT = {
  off: '', starting: 'The projectionist is opening his eyes.', asking: 'Your Mac asks whether NITRATE may use the camera. Nothing is recorded.',
  building: 'The projectionist is putting on his glasses. This takes a few seconds, only once.', searching: 'Raise your real hand in front of the camera.', tracking: 'That is your own hand.',
  askingWeb: 'Your browser asks whether NITRATE may use the camera. Nothing is recorded.', loading: 'The projectionist is putting on his glasses.',
  deniedWeb: 'The camera is not allowed. The sign next to the web address changes that. The mouse still works.', nocamera: 'No camera found. The mouse still works.', busy: 'Another program is using the camera. Close it and try again. The mouse still works.',
  nolib: 'The eye did not load. Check the internet and try again. The mouse still works.',
  file: 'The camera needs the little server: start the film with npm start.',
  denied: 'The camera is not allowed. You can change that in System Settings, Privacy and Security, Camera. The mouse still works.', unavailable: 'No camera eye on this computer. The mouse still works.',
}

// the usher's hints for people who play with their own hand
export const realWords = s => s && String(s)
  .replace(/Keys 1 to 6 are your figures,/, 'Your own hand makes the figures,')
  .replace(/Move the mouse and raise your hand/i, 'Raise your own hand in front of the camera').replace(/(Go there and )?hold the (mouse )?button to pinch it/i, 'Go there and pinch it with thumb and finger')
  .replace(/Scroll( up)?, or hold W\b/i, 'Reach towards the camera').replace(/Scroll (down|the other way), or hold S,? (to|and)/i, 'Pull your hand back $2').replace(/click three times to bite/i, 'close its jaws three times').replace(/Press 6 and point/i, 'Point')
  .replace(/Press 2\. A flat hand is a bridge/i, 'Lay your hand level, fingers to the side. A flat hand is a bridge').replace(/Press 2 and hold/i, 'Hold').replace(/Press 2\b/i, 'Lay your hand level')
  .replace(/Press 3 for a wolf/i, 'Make a wolf: four fingers to the side are the snout, the thumb up is the ear').replace(/hold the button to open its jaws/i, 'open and close its jaws')
  .replace(/Press 4 for a bird/i, 'Make a bird with both hands: thumbs together, fingers spread').replace(/hold the button to beat its wings/i, 'Beat its wings')
  .replace(/Press 5 for a rabbit/i, 'Make a rabbit: two fingers up, the others folded').replace(/hold the button to twitch its ears/i, 'Twitch its ears')

// ---------------------------------------------------------------- one-euro filter for a bundle of numbers: calm when still, quick when fast
class Euro {
  constructor(n, cut, beta) { this.x = new Float64Array(n); this.v = new Float64Array(n); this.n = n; this.cut = cut; this.beta = beta }
  set(i, x) { this.x[i] = x; this.v[i] = 0 }
  put(i, x, dt, trust = 1) {
    const k = 1 / (1 + 1 / (TAU * 5 * dt)), old = this.x[i]; let v = this.v[i]; const f = this.cut + this.beta * Math.abs(v + k * ((x - old) / dt - v)), a = trust / (1 + 1 / (TAU * f * dt))
    this.x[i] = old + a * (x - old); this.v[i] = v + k * trust * ((this.x[i] - old) / dt - v)
  }
}

// ---------------------------------------------------------------- one hand in camera space. Lengths are picture heights
class Track {
  constructor() { this.pos = new Euro(2, 1.7, 9); this.rel = new Euro(42, 2.4, 1.1); this.ep = new Float64Array(2); this.er = new Float64Array(42); this.P = new Float64Array(2); this.R = new Float64Array(42); this.raw = new Float64Array(42); this.size = .2; this.at = -9; this.born = -9; this.live = false; this.odd = 0; this.even = 0; this.left = false }
  // reads one hand from a camera line; null when it cannot be a hand
  static read(h, aspect) {
    const p = h.p; if (!p || p.length < 21) return null
    const x = new Float64Array(42), c = new Float64Array(21); let sum = 0
    for (let i = 0; i < 21; i++) { const q = p[i]; x[i * 2] = q[0] * aspect; x[i * 2 + 1] = q[1]; c[i] = q[2] > .04 ? q[2] : 0; sum += c[i] }
    let core = 0; for (const i of [0, 5, 9, 13, 17]) core += c[i] > 0 ? 1 : 0
    if (core < 3 || sum / 21 < .16) return null
    return { x, c, left: h.chir === 'left' }
  }
  // fills holes from the last known shape, then measures palm centre and palm length
  static measure(d, old) {
    const x = d.x, c = d.c
    if (old && old.live) { if (c.reduce((n, q) => n + (q < .25), 0) < 8) for (let i = 0; i < 21; i++) if (c[i] < .25) c[i] = 0 // a doubtful point among good ones is worse than none
      let n = 0, ox = 0, oy = 0; for (const i of [0, 5, 9, 13, 17]) if (c[i]) { ox += x[i * 2] - old.rel.x[i * 2] * old.size; oy += x[i * 2 + 1] - old.rel.x[i * 2 + 1] * old.size; n++ } ox /= n || 1; oy /= n || 1; if (!n) return null; for (let i = 0; i < 21; i++) if (!c[i]) { x[i * 2] = ox + old.rel.x[i * 2] * old.size; x[i * 2 + 1] = oy + old.rel.x[i * 2 + 1] * old.size } }
    else {
      const K = [5, 9, 13, 17].filter(i => c[i]); let mx = 0, my = 0; for (const i of K) { mx += x[i * 2] / K.length; my += x[i * 2 + 1] / K.length }
      if (!c[0]) { x[0] = mx; x[1] = my + .2 } for (const i of [5, 9, 13, 17]) if (!c[i]) { x[i * 2] = mx; x[i * 2 + 1] = my }
      for (let i = 1; i < 21; i++) if (!c[i] && (i - 1) % 4) { x[i * 2] = x[i * 2 - 2]; x[i * 2 + 1] = x[i * 2 - 1] } else if (!c[i] && i === 1) { x[2] = lerp(x[0], x[10], .25); x[3] = lerp(x[1], x[11], .25) }
    }
    const mx = (x[10] + x[18] + x[26]) / 3, my = (x[11] + x[19] + x[27]) / 3, len = Math.hypot(mx - x[0], my - x[1]), wide = Math.hypot(x[10] - x[34], x[11] - x[35])
    d.size = Math.max(len / 160, wide / 112) * PALM; const ky = (x[11] + x[19] + x[27] + x[35]) / 4, kx = (x[10] + x[18] + x[26] + x[34]) / 4
    d.ax = x[0] * .38 + kx * .62; d.ay = x[1] * .38 + ky * .62; return d.size > .045 && d.size < .95 ? d : null
  }
  dist(d) { return Math.hypot(d.ax - this.pos.x[0], d.ay - this.pos.x[1]) / Math.max(this.size, .08) }
  take(d, t, now, lag) {
    const fresh = !this.live || now - this.at > .7
    if (!fresh && now - this.at < .2 && (this.dist(d) > 1.3 || Math.abs(Math.log(d.size / this.size)) > .75) && ++this.odd < 4) return // one crazy picture is no movement
    this.odd = 0
    if (fresh) { this.live = true; this.born = now; this.size = d.size; this.pos.set(0, d.ax); this.pos.set(1, d.ay); this.rx = d.ax; this.ry = d.ay; this.even = 0; for (let i = 0; i < 42; i++) this.rel.set(i, (d.x[i] - (i & 1 ? d.ay : d.ax)) / d.size); this.ep.fill(0); this.er.fill(0); this.t = t; this.sent = now - lag; this.at = now; this.left = d.left; this.now(now); return }
    this.now(now); const px = this.P[0], py = this.P[1], r = this.R.slice(), dt = clamp(t - this.t, .008, .15); this.t = t; this.at = now; this.sent = now - lag
    // look ahead only while the movement is even. In a jerk or a sudden stop the future is not known
    const vx = (d.ax - this.rx) / dt, vy = (d.ay - this.ry) / dt, off = Math.hypot(vx - this.pos.v[0], vy - this.pos.v[1]), even = clamp(1.25 - off / (.3 * Math.hypot(this.pos.v[0], this.pos.v[1]) + .3)); this.even += (even - this.even) * (even < this.even ? .85 : .3); this.rx = d.ax; this.ry = d.ay
    this.size += (d.size - this.size) * (1 - Math.exp(-dt * (d.size > this.size ? 9 : 2.6))) // a tilted palm looks short for a moment: shrink slowly
    this.pos.put(0, d.ax, dt); this.pos.put(1, d.ay, dt); if (off > .8) { const q = clamp((off - .8) / 2.5) * .7; this.pos.v[0] += (vx - this.pos.v[0]) * q; this.pos.v[1] += (vy - this.pos.v[1]) * q }
    for (let i = 0; i < 21; i++) { const w = d.c[i] ? smooth(0, .35, d.c[i]) * .85 + .15 : 0; this.rel.put(i * 2, (d.x[i * 2] - d.ax) / this.size, dt, w); this.rel.put(i * 2 + 1, (d.x[i * 2 + 1] - d.ay) / this.size, dt, w) }
    // the shown hand never jumps: what the new picture corrects is handed over within a few frames
    this.ep.fill(0); this.er.fill(0); this.now(now); this.ep[0] = px - this.P[0]; this.ep[1] = py - this.P[1]; for (let i = 0; i < 42; i++) this.er[i] = r[i] - this.R[i]; this.now(now)
  }
  // where the hand is NOW, a little ahead of the last picture
  now(now) {
    const age = clamp(now - this.sent, 0, .11), rest = now - this.at > .09 ? Math.exp(-(now - this.at - .09) * 14) : 1, a = (age + .06) * rest * this.even, b = Math.min(age, .05) * .55 * rest
    for (let i = 0; i < 2; i++) { const o = this.pos.v[i] * a; this.P[i] = this.pos.x[i] + o / (1 + Math.abs(o)) + this.ep[i] }
    for (let i = 0; i < 42; i++) this.R[i] = this.rel.x[i] + this.rel.v[i] * b + this.er[i]
  }
  settle(dt) { const k = Math.exp(-dt * 19); this.ep[0] *= k; this.ep[1] *= k; for (let i = 0; i < 42; i++) this.er[i] *= k }
}

// ---------------------------------------------------------------- strokes for nod and shake
class Strokes {
  constructor() { this.n = 0; this.dir = 0; this.ext = 0; this.t = -9; this.turn = 0; this.way = 0; this.last = null }
  put(v, t, step) {
    if (this.last === null) this.last = this.ext = v
    this.way += Math.abs(v - this.last); this.last = v
    if (t - this.t > .55 || this.dir && t - this.turn > .6) { // each stroke has to be quick, a slow sweep is no answer
      this.n = 0; this.dir = 0; this.ext = v; this.way = 0; this.t = t }
    const d = v - this.ext
    if (!this.dir) { if (Math.abs(d) > step) { this.dir = Math.sign(d); this.n = 1; this.ext = v; this.t = this.turn = t } }
    else if (d * this.dir > 0) { this.ext = v; if (Math.abs(d) > step * .05) this.t = t }
    else if (Math.abs(d) > step) { this.dir = -this.dir; this.n++; this.ext = v; this.t = this.turn = t }
    return this.n
  }
  clear() { this.n = 0; this.dir = 0; this.way = 0; this.last = null }
}

const ang = (ax, ay, bx, by) => Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by)) * 360 / TAU
const near = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt))

export class RealHand {
  constructor(hand, opt = {}) {
    this.hand = hand; this.active = false; this.status = 'off'; this.detail = ''; this.seen = Infinity; this.url = opt.url || '/eye'; this.web = !!opt.web; this.share = 0; this.clock = opt.clock || (() => performance.now() / 1000)
    this._ev = {}; this._es = null; this._run = 0; this._a = new Float32Array(MAX_CAPS * 8); this._q = new Float64Array(42); this._q2 = new Float64Array(42); this._reset()
  }
  _reset() {
    this.main = new Track(); this.other = new Track(); this.home = .21; this._sizes = []; this._sizeT = 0; this.vis = 0; this.gripOn = false; this.gripV = 0; this._gripWait = 0; this.pose = 'open'; this._want = 'open'; this._wantT = 0
    this.E = new Float64Array(4); this.up = [true, true, true, true]; this._S = 1; this._flat = 0; this._two = 0; this._eye = 0; this._lag = null; this._ly = null; this._topIdx = true; this._rot = 0; this._sx = new Strokes(); this._sy = new Strokes(); this._cool = 0
    this._act = 0; this._actHold = 0; this._since = 0; this._past = []; this._glide = null; this._px = null; this._mouse = -9; this._mh = 1; this._applied = this.clock(); this.kind = 'side'; this.T = 0; this._vf = false
  }
  // 'grip' (true|false), 'pose' (name), 'status' (name)
  on(type, fn) { (this._ev[type] ||= []).push(fn); return this }
  _emit(type, x) { for (const f of this._ev[type] || []) f(x) }
  _status(s, detail = '') { this.detail = detail; if (s === this.status) return; this.status = s; this._since0 = this.clock(); this._emit('status', s) }
  // is there a hand in front of the camera right now? Also true on the poster, where nobody calls apply()
  get sees() { return this.active && this.main.live && this.clock() - this.main.at < .7 }
  // what to show right now ('' = nothing). Good and bad news leave by themselves
  get text() { const t = this.clock() - (this._since0 || 0), s = this.status; if (s === 'tracking' ? t > 2.5 : s === 'searching' ? t < .8 : s === 'denied' || s === 'unavailable' ? t > 9 : false) return ''; return this.detail === 'loading' && this.share > 0 ? `The projectionist is putting on his glasses, ${Math.round(this.share * 100)} percent. Only the first time.` : REAL_TEXT[this.detail] || REAL_TEXT[s] || '' }

  // somebody moves the mouse. While no real hand is in sight the mouse hand may play
  mouseMoved() { this._mouse = this.clock() }
  // ------------------------------------------------------------ the wire. true = the camera program is running
  async start() {
    if (this.active || this.status === 'starting') return true
    const run = ++this._run; this._reset(); if (this.web) return this._startWeb(); this._status('starting')
    let ok = null; try { const r = await fetch(this.url + '/status', { cache: 'no-store' }); ok = r.ok ? await r.json() : null } catch {}
    if (run !== this._run) return false
    if (!ok || !ok.available) { this._status('unavailable', location.protocol === 'file:' ? 'file' : ''); this.reason = ok ? ok.reason : 'no bridge'; return false }
    return new Promise(done => {
      const es = this._es = new EventSource(this.url + '/stream'), mm = e => { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 2) this.mouseMoved() }; addEventListener('pointermove', mm); this._off = () => removeEventListener('pointermove', mm)
      const end = (s, why) => { if (this._es !== es) return; this._close(); this._status(s, ''); this.reason = why; done(false) }
      this._done = () => done(false)
      es.onmessage = e => {
        if (this._es !== es) return; let m; try { m = JSON.parse(e.data) } catch { return }
        if (m.error) return end(m.error === 'denied' || m.error === 'restricted' ? 'denied' : 'unavailable', m.text || m.error)
        if (m.state) { if (m.state !== 'on') this._status('starting', m.state); return }
        if (!this.active) { this.active = true; this._applied = this.clock(); this._status('searching'); done(true) }
        if (this.clock() - this._applied > 60) { this.stop(); return } // nobody is watching the film: camera off
        this.feed(m)
      }
      es.onerror = () => end('unavailable', 'the connection broke off')
    })
  }
  _startWeb() {
    this._status('starting', 'askingWeb'); this.share = 0
    return new Promise(done => {
      const mm = e => { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 2) this.mouseMoved() }; addEventListener('pointermove', mm)
      const eye = this._es = new WebEye({
        line: m => { if (this._es === eye) this.feed(m) },
        state: (s, share = 0) => { if (this._es !== eye) return; this.share = share; if (s === 'on') { this.active = true; this._applied = this.clock(); this._status('searching'); done(true) } else this._status('starting', s === 'asking' ? 'askingWeb' : s) },
        fail: (kind, why) => { if (this._es !== eye) return; this._close(); this._status(kind === 'denied' ? 'denied' : 'unavailable', kind === 'denied' ? 'deniedWeb' : kind); this.reason = why; console.info('camera hand: ' + kind + ', ' + why); done(false) },
      })
      const watch = setInterval(() => { if (this.active && this.clock() - this._applied > 60) this.stop() }, 5000) // nobody is watching the film: camera off
      this._off = () => { removeEventListener('pointermove', mm); clearInterval(watch) }; this._done = () => done(false); eye.open()
    })
  }
  _close() { const es = this._es; this._es = null; if (es) es.close(); this._off?.(); this._off = null; if (this.active) this._letGo(); this.active = false }
  stop() { this._run++; const d = this._done; this._done = null; this._close(); this._status('off'); d?.() }
  _letGo() { // give the rig back to the mouse
    const h = this.hand; if (this.gripOn) { this.gripOn = false; this._emit('grip', false) } if (h.pose !== 'open') { this._emit('pose', 'open'); h.setPose('open') }
    h.setGrip(false); h.vx = h.vy = 0; h.tray = null; this.vis = 0; this.pose = 'open'
  }

  // ------------------------------------------------------------ one camera line comes in
  feed(m) {
    const now = this.clock(), t = m.t / 1000, asp = m.a || 4 / 3, D = []
    // the quickest line shows how long the way is; the others were only held up
    const lag = now - t; this._lag = this._lag === null || lag < this._lag || lag > this._lag + 1 ? lag : this._lag + (lag - this._lag) * .004
    const late = clamp(lag - this._lag, 0, .1), M = this.main, O = this.other; this._asp = asp
    for (const h of m.hands || []) { const d = Track.read(h, asp); if (!d) continue; D.push(d) }
    const alive = k => k.live && now - k.at < .6
    if (!alive(M) && alive(O) && D.length) { this.main = O; this.other = M; return this.feed(m) }
    const rough = (k, d) => Math.hypot(d.x[18] - (k.pos.x[0] + k.rel.x[18] * k.size), d.x[19] - (k.pos.x[1] + k.rel.x[19] * k.size)) / k.size
    let a = null, b = null
    if (D.length > 1 && Math.hypot(D[0].x[18] - D[1].x[18], D[0].x[19] - D[1].x[19]) < .06) D.length = 1 // the same hand twice
    if (alive(M)) {
      if (D.length === 1) { if (alive(O) && rough(O, D[0]) < rough(M, D[0])) b = D[0]; else a = D[0] }
      else if (D.length > 1) { const one = rough(M, D[0]) + (alive(O) ? rough(O, D[1]) : 0), two = rough(M, D[1]) + (alive(O) ? rough(O, D[0]) : 0);[a, b] = one <= two ? D : [D[1], D[0]] }
    } else if (D.length) { D.forEach(d => d.score = Math.hypot(d.x[18] - d.x[0], d.x[19] - d.x[1]) - d.x[1] * .15); D.sort((p, q) => q.score - p.score);[a, b = null] = D }
    a = a && Track.measure(a, alive(M) ? M : null); b = b && Track.measure(b, alive(O) ? O : null)
    if (a) { if (!alive(M)) { M.live = false; this._past.length = 0; if (this.vis < .05) { this._px = null; this._ly = null } this._sx.clear(); this._sy.clear() } M.take(a, t, now, late); this._calibrate(M, now) }
    if (b) { if (!alive(O)) O.live = false; O.take(b, t, now, late) }
    if (a) this._read(now, clamp(t - (this._rt ?? t), .008, .1)); this._rt = t
  }
  // the first second tells how big this hand is in this camera when its owner sits comfortably
  _calibrate(M, now) {
    const s = clamp(M.size, .1, .3), n = this._sizes
    if (n.length < 32) { if (now - M.born > .12) n.push(s); if (n.length > 5) { const q = n.slice().sort((a, b) => a - b); this.home = lerp(this.home, q[q.length >> 1], .25) } return }
    const r = M.size / this.home; if (r < .72) this.home += (Math.max(M.size, .1) - this.home) * .004; else if (r > 1.05 && r < 1.25) this.home += (Math.min(M.size, .3) - this.home) * .0015
  }

  // ------------------------------------------------------------ what is the hand doing? Pure geometry, lengths in palms
  _read(now, dt) {
    const M = this.main, r = M.rel.x, E = this.E, X = i => r[i * 2], Y = i => r[i * 2 + 1], d = (a, b) => Math.hypot(X(a) - X(b), Y(a) - Y(b))
    for (let f = 0; f < 4; f++) {
      const b = FI(f), chain = d(b, b + 1) + d(b + 1, b + 2) + d(b + 2, b + 3), reach = d(b + 3, 0) / Math.max(d(b + 1, 0), .05), e = clamp((reach - 1.02) / .2) * clamp((d(b + 3, b) / Math.max(chain, .02) - .72) / .2)
      E[f] = near(E[f], e, 22, dt); this.up[f] = this.up[f] ? E[f] > .3 : E[f] > .6
    }
    const u = this.up, n = u[0] + u[1] + u[2] + u[3], P = this.pose
    // direction of the long fingers, screen coordinates
    let fx = 0, fy = 0; for (let f = 0; f < 4; f++) { const b = FI(f), w = .15 + E[f]; fx += (X(b + 3) - X(b)) * w + (X(b) - X(0)) * .3; fy += (Y(b + 3) - Y(b)) * w + (Y(b) - Y(0)) * .3 }
    const tilt = Math.atan2(Math.abs(fy), Math.abs(fx)) * 360 / TAU, upright = -fy / Math.max(Math.hypot(fx, fy), 1e-6)
    const pd = d(4, 8), fist = E[0] < .3 && E[1] < .3 && E[2] < .3 && E[3] < .3, thumbA = ang(X(4) - X(1), Y(4) - Y(1), fx, fy), thumbH = Y(5) - Y(4) // thumbH > 0: thumb tip above the index knuckle
    const snout = Math.min(Math.hypot(X(4) - (X(12) + X(16)) / 2, Y(4) - (Y(12) + Y(16)) / 2), d(4, 12) + .06)
    const O = this.other, pair = O.live && now - O.at < (P === 'bird' ? .7 : .2), gap = pair ? Math.hypot(O.pos.x[0] - M.pos.x[0], O.pos.x[1] - M.pos.x[1]) / ((O.size + M.size) / 2) : 9
    let wing = 0; if (pair) for (let f = 0; f < 4; f++) { const b = FI(f), q = O.rel.x; wing += Math.hypot(q[b * 2 + 6], q[b * 2 + 7]) > Math.hypot(q[b * 2 + 2], q[b * 2 + 3]) ? 1 : 0 }
    // candidates, wider doors for the pose that is already there
    const is = p => P === p, long = u[1] + u[2] + u[3]
    const bird = pair && gap < (is('bird') ? 3.4 : 2.7) && (is('bird') ? n + wing >= 3 : n >= 3 && wing >= 3)
    const fox = u[0] && u[3] && !u[1] && !u[2] && (is('wolf') || snout < .34) && upright > -.2
    const side = long >= (is('wolf') && this.kind === 'side' ? 2 : 3) && tilt < (is('wolf') ? 48 : 36) && thumbA > (is('wolf') ? 48 : 61) && thumbH > (is('wolf') ? .3 : .46)
    const ears = pd > .27 && (is('rabbit') ? (E[0] > .1 || E[1] > .1) && !u[2] && !u[3] && upright > .2 : u[0] && u[1] && !u[2] && !u[3] && upright > .5)
    const flat = n >= (is('flat') ? 2 : 3) && u[1] && tilt < (is('flat') ? 42 : 27) && pd > .26
    let want = bird ? 'bird' : fox || side ? 'wolf' : ears ? 'rabbit' : flat ? 'flat' : 'open'; if (this.gripOn && P === 'open' && want !== 'bird') want = 'open' // never lose somebody because a finger moved
    if (want === 'wolf' && fox !== (this.kind === 'fox')) this.kind = fox ? 'fox' : 'side'
    if (want !== this._want) { this._want = want; this._wantT = now }
    const patience = want === 'open' ? ((P === 'rabbit' || P === 'bird') && this.gripOn ? .3 : .15) : .11
    if (want !== P && now - this._wantT >= patience) { this.pose = want; this._newPose = true; if (this.gripOn) { this.gripOn = false; this._newGrip = true } this._past.length = 0; this._actHold = 0; this._since = now }
    // the act of each figure
    // how far did ears or wings travel within the last half second? (travel, not speed: trembling pictures are fast, but they go nowhere)
    const w1 = Math.atan2(fx, -fy), w2 = pair ? Math.atan2(O.rel.x[24] - O.rel.x[0], O.rel.x[1] - O.rel.x[25]) : 0, H = this._past, unroll = (a, b) => b === undefined ? a : b + Math.atan2(Math.sin(a - b), Math.cos(a - b)), L = H[H.length - 1]
    H.push([now, d(5, 8), d(9, 12), d(8, 12) * .8, unroll(w1, L?.[4]), pair ? unroll(w2, L?.[5]) : L?.[5] ?? 0, M.pos.x[1] / M.size]); while (H[0][0] < Math.max(now - .5, this._since + .32)) { H.shift(); if (!H.length) break } // coming into the figure is not its act yet
    const span = k => { let a = 1e9, b = -1e9; for (const q of H) { if (q[k] < a) a = q[k]; if (q[k] > b) b = q[k] } return H.length > 2 ? b - a : 0 }, p = this.pose
    this._act = p === 'rabbit' ? Math.max(span(1), span(2), span(3)) / .2 : p === 'bird' ? Math.max(span(4) / .3, span(5) / .3, span(6) / .55) : 0
    let on = this.gripOn
    if (p === 'open') on = on ? pd < .43 || fist : pd < .27 || (fist && pd < .6)
    else if (p === 'wolf') { if (this.kind === 'fox') on = on ? snout > .3 : snout > .4; else { const a = f => { const b = FI(f); return [X(b + 3) - X(b), Y(b + 3) - Y(b)] }, m = a(1), q = a(2), l = a(3), open = Math.max(ang(...m, ...q), ang(...q, ...l)); on = on ? open > 17 : open > 26 } }
    else if (p === 'rabbit' || p === 'bird') { if (this._act > 1) this._actHold = now + .2; on = now < this._actHold }
    else on = false
    if (on === this.gripOn) this._gripWait = now; else if (now - this._gripWait >= (on ? .028 : p === 'open' ? .075 : .05)) { this.gripOn = on; this._newGrip = true; this._gripWait = now }
  }

  // ------------------------------------------------------------ every frame, right after hand.update(dt)
  apply(dt, offX = 0, offY = 0) {
    if (!this.active) return; const h = this.hand, now = this.clock(), M = this.main, O = this.other; this._applied = now; this.T += dt
    if (!(dt > 0)) return
    this.seen = M.live ? now - M.at : Infinity; const here = this.seen < HOLD
    this._status(this.seen < .6 ? 'tracking' : 'searching')
    const from = here && this.vis <= .002 && h.present > .5 && h.count ? [h.palm.x, h.palm.y, h.scale] : null // the mouse hand is up: it turns into the real one and glides over
    this.vis = from ? .98 : clamp(this.vis + (here ? dt / TAKE : -dt / .45))
    if (!here && this.gripOn && this.seen > HOLD + .1) { this.gripOn = false; this._newGrip = true }
    if (this.vis <= .002) { // nobody there. A moving mouse may play meanwhile, otherwise the beam is empty
      if (this._newGrip) { this._newGrip = false; this._emit('grip', false) } if (this.pose !== 'open') { this.pose = 'open'; this._emit('pose', 'open'); h.setPose('open') } this._newPose = false; this._px = null; this._ly = null; this._flat = this._two = this._eye = 0
      this._mh = clamp(this._mh + (now - this._mouse < 4 ? dt / .3 : -dt / .5)); if (this._mh < 1) { h.present = Math.min(h.present, this._mh); h._rebuild(1); if (h.present <= .002) { h.vx = h.vy = 0 } }
      return
    }
    M.settle(dt); M.now(now); const pose = this.pose
    this._flat = clamp(this._flat + (pose === 'flat' ? dt / .22 : -dt / .2)); this._two = clamp(this._two + (pose === 'bird' ? dt / .3 : -dt / .25)); this._eye = clamp(this._eye + (pose === 'wolf' || pose === 'rabbit' ? dt / .3 : -dt / .12))
    const F = smooth(0, 1, this._flat), B = smooth(0, 1, this._two); if (B > 0) { O.settle(dt); O.now(now) }
    // depth: a wide zone where the hand is itself, then it grows towards the lamp
    const ratio = M.size / this.home, far0 = 1.3, far1 = clamp(.52 / this.home, 1.65, 2.05), q = clamp(Math.log(ratio / far0) / Math.log(far1 / far0)), goal = ratio <= far0 ? lerp(.94, 1.06, smooth(.6, far0, ratio)) : 1.06 * Math.pow(S_MAX / 1.06, q)
    this._S = this.vis < .04 ? goal : near(from ? from[2] : this._S, goal, 9, dt); const S = this._S, U = PALM * S
    // the camera picture to the film picture: the comfortable range reaches 150 units over every edge
    const asp = this._asp || 4 / 3, s0 = this.home, mx = clamp(.1 + .38 * s0, .14, .24), y0 = clamp(.04 + .6 * s0, .1, .26), y1 = 1 - clamp(.04 + .65 * s0, .12, .26)
    const toX = x => -150 + (x / asp - mx) / (1 - 2 * mx) * 1500, toY = y => -150 + (y - y0) / (y1 - y0) * 1200
    let cx = M.P[0], cy = M.P[1]; this._mh = 0; if (B > 0) { cx = lerp(cx, (cx + O.P[0]) / 2, B); cy = lerp(cy, (cy + O.P[1]) / 2, B) }
    let ax = toX(cx), ay = toY(cy); ay += (1 - smooth(0, 1, this.vis)) ** 2 * (FH + 300 * S - Math.min(ay, FH)) // a lost hand is lowered, like the mouse hand
    if (from) this._glide = [from[0] - offX - ax, from[1] - offY - ay, 0]; const gl = this._glide; if (gl) { gl[2] += dt; const e = 1 - smooth(0, .38, gl[2]); ax += gl[0] * e; ay += gl[1] * e; if (e <= 0) this._glide = null }
    const Q = this._q, k = U, ox = (M.P[0] - cx) / M.size * k, oy = (M.P[1] - cy) / M.size * k
    // a still tray: the slower the palm moves, the calmer it lies
    if (F > 0) { if (!this._ly) this._ly = [ax, ay]; const e = Math.hypot(ax - this._ly[0], ay - this._ly[1]), rate = 1.6 + 16 * smooth(7, 46, e); this._ly[0] = near(this._ly[0], ax, rate * 1.4, dt); this._ly[1] = near(this._ly[1], ay, rate, dt); ax = lerp(ax, this._ly[0], F); ay = lerp(ay, this._ly[1], F) } else this._ly = null
    ax += offX; ay += offY
    for (let i = 0; i < 21; i++) { Q[i * 2] = ax + ox + M.R[i * 2] * k; Q[i * 2 + 1] = ay + oy + M.R[i * 2 + 1] * k }
    const level = F > 0 ? this._level(Q, ax, ay, S, F, dt) : null
    this._n = 0; const far = clamp((S - S_MIN) / (S_MAX - S_MIN)), wide = B > .02
    if (wide) { const Z = this._q2, down = (1 - B) * 700 * S, hx = (O.P[0] - cx) / O.size * k, hy = (O.P[1] - cy) / O.size * k; for (let i = 0; i < 21; i++) { Z[i * 2] = ax + hx + O.R[i * 2] * k; Z[i * 2 + 1] = ay + hy + O.R[i * 2 + 1] * k + down } this._palm(Q, S, null, 0, false); this._palm(Z, S, null, 0, true); this._fingers(Q, S, null, 0, 1, false); this._fingers(Z, S, null, 0, 6, true) }
    else { this._palm(Q, S, level, F, false); this._fingers(Q, S, level, F, 1, false); if (level) this._cap(level.x0, level.y + 11 * S, 11 * S * F, level.x1 - level.dir * 5 * S, level.y + 11 * S, 11 * S * F, 3, 12); this._eyes(Q, S, far) }
    this._publish(S, far)
    // the fields that everybody reads
    const P = (o, x, y) => { o.x = x; o.y = y }; P(h.tip, Q[16], Q[17]); P(h.palm, ax, ay); P(h.pinch, (Q[16] + Q[8]) / 2, (Q[17] + Q[9]) / 2)
    if (B > .5) P(h.pinch, ax, ay)
    const px = h.pinch.x - offX, py = h.pinch.y - offY; if (this._px) { h.vx = this._vx = near(this._vx, (px - this._px[0]) / dt, 20, dt); h.vy = this._vy = near(this._vy, (py - this._px[1]) / dt, 20, dt) } else h.vx = h.vy = this._vx = this._vy = 0; this._px = [px, py]
    h.present = smooth(0, 1, this.vis); h.angle = Math.atan2(Q[18] - Q[0], -(Q[19] - Q[1]))
    this.gripV = clamp(this.gripV + (this.gripOn || h._gripT ? dt / .13 : -dt / .17)); h.grip = this.gripV
    if (level && F > .8 && h.solid) { h._tray.x0 = Math.min(level.x0, level.x1); h._tray.x1 = Math.max(level.x0, level.x1); h._tray.y = level.y; h.tray = h._tray } else h.tray = null
    // now tell the others, in this order: figure first, then the hand closes
    if (this._newPose) { this._newPose = false; if (this._newGrip && !this.gripOn) { this._newGrip = false; this._emit('grip', false) } this._emit('pose', pose); h.setPose(pose) }
    if (this._newGrip) { this._newGrip = false; this._emit('grip', this.gripOn) }
    this._cool -= dt; if (this._cool > 0) { this._sx.clear(); this._sy.clear() } else if (here && this.vis > .8) { const gx = ax - offX + M.R[24] * k * .5, gy = ay - offY + M.R[25] * k * .5, a = this._sy.put(gy, this.T, 42), b = this._sx.put(gx, this.T, 42)
      if (a >= 4 && this._sx.way < this._sy.way * .62) this._sign('nod'); else if (b >= 4 && this._sy.way < this._sx.way * .62) this._sign('shake') }
  }
  _sign(name) { this._cool = 1.3; this._sx.clear(); this._sy.clear(); this.hand._emit(name) }

  // turn, straighten and stretch a flat hand so that people can walk on it
  _level(Q, ax, ay, S, F, dt) {
    const X = i => Q[i * 2], Y = i => Q[i * 2 + 1], dir = X(12) + X(16) - 2 * X(0) < 0 ? -1 : 1
    const a = clamp(Math.atan2(((Y(8) + Y(12) + Y(16)) / 3 - Y(0)) * dir, Math.abs((X(8) + X(12) + X(16)) / 3 - X(0))), -.8, .8); this._rot = F < .05 ? a : near(this._rot, a, 5, dt)
    const w = -this._rot * dir * F, c = Math.cos(w), s = Math.sin(w); for (let i = 0; i < 21; i++) { const x = X(i) - ax, y = Y(i) - ay; Q[i * 2] = ax + x * c - y * s; Q[i * 2 + 1] = ay + x * s + y * c }
    const span = Math.max(...[8, 12, 16].map(i => (X(i) - X(0)) * dir)), st = 1 + F * (clamp(338 * S / Math.max(span, 1), 1, 1.45) - 1); for (let i = 0; i < 21; i++) Q[i * 2] = ax + (X(i) - ax) * st
    // the upper finger carries: the index or, with the hand turned over, the little one
    const mean = f => (Y(FI(f)) + Y(FI(f) + 1) + Y(FI(f) + 2)) / 3, di = mean(0) - mean(3); if (this._topIdx ? di > 14 * S : di < -14 * S) this._topIdx = !this._topIdx
    const top = ((mean(0) + mean(3)) / 2 - Math.abs(di) / 2 - ay) / S - 19; this._top = F < .05 || this._top == null ? top : near(this._top, top, 2.2, dt)
    const y = ay + this._top * S, tipX = Math.max(...[8, 12, 16].map(i => X(i) * dir)) * dir
    { const b = this._topIdx ? 5 : 17, m = X(b), l = (X(b + 3) - m) * dir, g = 1 + F * (clamp((tipX - m) * dir / Math.max(l, 1), 1, 1.8) - 1); for (let j = 1; j < 4; j++) Q[(b + j) * 2] = m + (X(b + j) - m) * g } // the carrying finger reaches as far as the longest
    return { y, dir, top: this._topIdx ? 0 : 3, x0: X(0) + dir * 9 * S, x1: tipX, w: F }
  }
  _cap(ax, ay, ra, bx, by, rb, k, g) { if (this._n >= MAX_CAPS) return; const o = this._n++ * 8, a = this._a; a[o] = ax; a[o + 1] = ay; a[o + 2] = ra; a[o + 3] = bx; a[o + 4] = by; a[o + 5] = rb; a[o + 6] = k; a[o + 7] = g }
  // everything of a flat hand stays under the line
  _low(y, r, S, L, F, deep = 8) { return L ? lerp(y, Math.max(y, L.y + r + deep * S), F) : y }
  _palm(Q, S, L, F, second) {
    const X = i => Q[i * 2], Y = i => Q[i * 2 + 1], wx = X(0), wy = Y(0), C = (x0, y0, r0, x1, y1, r1, k) => this._cap(x0, this._low(y0, r0, S, L, F, 15), r0, x1, this._low(y1, r1, S, L, F, 15), r1, k, 0) // deep enough that the soft union does not make a hump
    let hx = (X(9) + X(13)) / 2 - wx, hy = (Y(9) + Y(13)) / 2 - wy; const hl = Math.max(Math.hypot(hx, hy), 1); hx /= hl; hy /= hl
    const wide = Math.abs((X(17) - X(5)) * -hy + (Y(17) - Y(5)) * hx) / S, facing = smooth(20, 92, wide) // 0 = edge of the hand, 1 = whole palm
    for (let f = 0; f < 4; f++) { const b = FI(f), s = (f - 1.5) * 13 * S * facing, sg = ((X(17) - X(5)) * -hy + (Y(17) - Y(5)) * hx) < 0 ? -1 : 1; C(lerp(wx, X(b), .16) - hy * s * sg, lerp(wy, Y(b), .16) + hx * s * sg, 23 * S, X(b), Y(b), KNR[f] * S, 20) }
    const kx = (X(5) + X(9) + X(13) + X(17)) / 4, ky = (Y(5) + Y(9) + Y(13) + Y(17)) / 4, rc = lerp(23, 49, facing) * S; C(lerp(wx, kx, .4), lerp(wy, ky, .4), rc, lerp(wx, kx, .76), lerp(wy, ky, .76), rc, 20)
    if (!second) { const lx = X(17) - kx, ly = Y(17) - ky; C(lerp(wx, X(17), .32) + lx * .22, lerp(wy, Y(17), .32) + ly * .22, 23 * S, lerp(wx, X(17), .76) + lx * .1, lerp(wy, Y(17), .76) + ly * .1, 19 * S, 20) // ball of the little finger
      C(lerp(wx, X(5), .6), lerp(wy, Y(5), .6), 15 * S, lerp(X(1), X(2), .8), lerp(Y(1), Y(2), .8), 11 * S, 26) } // skin between thumb and index
    // forearm: down and out of the picture, half in line with the hand
    const ex = 600 + (wx - 600) * .74, ey = Math.max(1240, wy + 430 * S), el = Math.hypot(ex - wx, ey - wy); let ux = (ex - wx) / el - hx * .62, uy = Math.max((ey - wy) / el - hy * .62, .42); const ul = Math.hypot(ux, uy); ux /= ul; uy /= ul
    const wr = lerp(36, 46, facing) * S; C(wx - ux * 4 * S, wy - uy * 4 * S, wr, wx + ux * 215 * S, wy + uy * 215 * S, 54 * S, 26); if (second) this._arm2 = [ux, uy]; else this._arm = [ux, uy]
  }
  _fingers(Q, S, L, F, g, second) {
    const X = i => Q[i * 2], Y = i => Q[i * 2 + 1], T = L ? L.top : -1
    for (let f = 0; f < 4; f++) { const b = FI(f), r = FR[f]; let x0 = X(b), y0 = Y(b); for (let j = 0; j < 3; j++) { let x1 = X(b + j + 1), y1 = Y(b + j + 1); const r0 = r[j * 2] * S, r1 = r[j * 2 + 1] * S
      if (j === 2) { const l = Math.max(Math.hypot(x1 - x0, y1 - y0), 1), c = Math.min(6 * S / l, .4); x1 = lerp(x1, x0, c); y1 = lerp(y1, y0, c) } // the point sits on the nail, the bone ends before it
      let a = y0, c = y1; if (L) { if (f === T) { a = lerp(y0, L.y + r0 + 2 * S, F); c = lerp(y1, L.y + r1 + 2 * S, F) } else { a = this._low(y0, r0, S, L, F); c = this._low(y1, r1, S, L, F) } }
      this._cap(x0, a, r0, x1, c, r1, 22, g + f); x0 = X(b + j + 1); y0 = Y(b + j + 1) } }
    for (let j = 0; j < 3; j++) { const r0 = TR[j * 2] * S, r1 = TR[j * 2 + 1] * S; this._cap(X(1 + j), this._low(Y(1 + j), r0, S, L, F), r0, X(2 + j), this._low(Y(2 + j), r1, S, L, F), r1, 30, g + 4) }
    // shirt cuff and coat sleeve with cut edges
    const [ux, uy] = second ? this._arm2 : this._arm, wx = X(0), wy = L ? this._low(Y(0), 36 * S, S, L, F) : Y(0), cu = 210 * S, vx = ux - uy * .06, vy = uy + ux * .06, end = Math.max(1500, 900 * S)
    if (!second) this._cap(wx + ux * cu, wy + uy * cu, 61 * S, wx + ux * cu + vx * 70 * S, wy + uy * cu + vy * 70 * S, 63 * S, 4, g + SLAB)
    this._cap(wx + ux * (cu + 36 * S), wy + uy * (cu + 36 * S), 76 * S, wx + ux * end, wy + uy * end, lerp(76, 132, clamp(end / (900 * S))) * S, 4, g + SLAB + 1)
  }
  // light falls through as soon as the film recognises an animal
  _eyes(Q, S, far) {
    if (this._eye < .02) return; const X = i => Q[i * 2], Y = i => Q[i * 2 + 1], T = this.T, blink = Math.pow(Math.max(0, Math.sin(T * .77) * Math.sin(T * .31 + 2)), 40), blur = 3 + 87 * Math.pow(far, 1.7)
    const wide = Math.hypot(X(17) - X(5), Y(17) - Y(5)) / S, r = this._eye * (1 - blink) * 6.2 * S - blur * .12; if (r < .4) return
    const eye = (f, down, slant) => { const b = FI(f), x = lerp(X(b), X(0), down), y = lerp(Y(b), Y(0), down), mx = (X(5) + X(17)) / 2 - X(b), my = (Y(5) + Y(17)) / 2 - Y(b), l = Math.max(Math.hypot(mx, my), 1); this._cap(x + mx * .22, y + my * .22, r, x + mx * .22 + (mx / l * 9 + (X(0) - X(b)) * .03) * S * slant, y + my * .22 + (my / l * 9 + (Y(0) - Y(b)) * .03) * S * slant, r * .72, 0, HOLE) }
    if (this._eyeKind !== 'none' && this.pose !== 'open' && this.pose !== 'flat') this._eyeKind = this.pose === 'rabbit' ? 'rabbit' : this.kind
    if (this._eyeKind === 'side') { const x = X(5) * .62 + X(9) * .38, y = Y(5) * .62 + Y(9) * .38; this._cap(lerp(X(0), x, .74), lerp(Y(0), y, .74), r * 1.1, lerp(X(0), x, .88), lerp(Y(0), y, .88), r * .7, 0, HOLE) }
    else if (wide > 56) { if (this._eyeKind === 'rabbit') { eye(0, .3, .1); eye(2, .3, .1) } else { eye(0, .26, 1); eye(3, .22, 1) } }
  }
  // same bookkeeping as Hand._rebuild, so that sdf(), shade(), floor() and the shader work unchanged
  _publish(S, far) {
    const h = this.hand, a = this._a, c = h.caps, n = h.count = this._n, bb = h._bb; h.scale = S; h.blur = 3 + 87 * Math.pow(far, 1.7); h.solid = S < SOLID
    const wide = Math.max(h.blur - 8, 0); h.darkness = lerp(.97, .8, smooth(0, 1, far)); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9
    for (let i = 0; i < n; i++) {
      const o = i * 8, g = a[o + 7]; for (let j = 0; j < 6; j++) c[o + j] = a[o + j]
      c[o + 6] = a[o + 6] * S + (g === 0 ? 1.1 : .8) * wide; c[o + 7] = g; const j = i * 4, ra = c[o + 2], rb = c[o + 5]
      bb[j] = Math.min(c[o] - ra, c[o + 3] - rb); bb[j + 1] = Math.min(c[o + 1] - ra, c[o + 4] - rb); bb[j + 2] = Math.max(c[o] + ra, c[o + 3] + rb); bb[j + 3] = Math.max(c[o + 1] + ra, c[o + 4] + rb)
      if (g !== HOLE) { x0 = Math.min(x0, bb[j]); y0 = Math.min(y0, bb[j + 1]); x1 = Math.max(x1, bb[j + 2]); y1 = Math.max(y1, bb[j + 3]) }
    }
    const m = 8 * S + wide * .6; h.box[0] = x0 - m; h.box[1] = y0 - m; h.box[2] = x1 + m; h.box[3] = y1 + m; h._kx = 5 + wide * .55; h._soft = wide * wide * .09
  }
}
