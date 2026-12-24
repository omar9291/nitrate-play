// The director runs the script as coroutines. A reel is a generator: yield seconds, yield a condition, yield* another scene.
import { FW, FH, clamp, lerp, smooth, damp, hash, GROUND } from './const.js'
import { buildSet } from './sets.js'
import { drawCard, text, measure, wrap } from './titles.js'
import { Burn } from './burn.js'
import { LooseCard } from './letters.js'

// white letters on a torn strip of black paper: readable on every colour of the film
const SCRIBBLE = (ctx, l, x, y, k = 0) => {
  const w = measure(l, 36, { font: 'hand' }) / 2 + 17, r = n => (hash(l.length * 7 + k * 13 + n) - .5), a = [[-w - 4 * r(1), y - 32 + 5 * r(2)], [-w * .3, y - 33 + 5 * r(3)], [w * .4, y - 32 + 5 * r(4)], [w + 8 * r(5), y - 33 + 5 * r(6)], [w - 7 + 8 * r(7), y - 12], [w + 5 * r(8), y + 11], [w * .2, y + 12 + 4 * r(9)], [-w * .5, y + 11 + 4 * r(10)], [-w + 6 * r(11), y + 12], [-w + 7, y - 9]]
  ctx.fillStyle = '#000'; ctx.beginPath(); a.forEach((q, i) => i ? ctx.lineTo(x + q[0], q[1]) : ctx.moveTo(x + q[0], q[1])); ctx.closePath(); ctx.fill(); text(ctx, l, x, y, 36, { align: 'center', color: '#fff', font: 'hand', seed: 4 })
}

export const GRADES = {                                       // toning baths of the 1920s
  amber: { lo: [.055, .03, .015], hi: [1, .87, .63] }, storm: { lo: [.02, .035, .06], hi: [.70, .84, .95] },
  war: { lo: [.045, .045, .02], hi: [.95, .92, .66] }, night: { lo: [.015, .022, .06], hi: [.56, .69, .97] },
  rose: { lo: [.07, .02, .03], hi: [1, .79, .71] }, nitrate: { lo: [.085, .012, .0], hi: [1, .60, .36] },
  card: { lo: [.028, .024, .02], hi: [.97, .94, .85] }, moon: { lo: [.03, .025, .05], hi: [.93, .90, .84] },
}
const GEN = Object.getPrototypeOf(function* () {}).prototype

export class Director {
  constructor({ world, sound, hand }) {
    this.w = world; this.sound = sound; this.hand = hand; this.main = null; this.bgs = []; this.time = 0
    this.cardNow = null; this.whisperNow = null; this.mark = null; this.task = null; this.skip = false; this.learned = new Set(['open'])
    this.grade = structuredClone(GRADES.amber); this.gradeTo = GRADES.amber; this.gradeRate = 1.2
    this.look = { lo: [0, 0, 0], hi: [1, 1, 1], exposure: 1, grain: .5, scratch: .12, weave: 1, flicker: .4, vignette: .6, iris: { x: 600, y: 450, r: 1200, soft: 40 }, slip: 0, blank: 0, lamp: 0, blurOut: 0, flashSafe: true }
    this.theatre = { zoom: 1, house: 1, curtain: 0, seats: null, dust: 1 }; this.to = { zoom: 1, house: 1, curtain: 0, lamp: 0, blank: 0, slip: 0, irisR: 1200, exposure: 1 }; this.rate = { zoom: .8, house: .8, curtain: .55, lamp: 1.5, blank: 1.2, slip: 3, irisR: 2.6, exposure: 2 }
    this.burn = new Burn(); this.burning = false; this.power = .5; this.fireRate = 1; this.sets = {}; this.flags = {}; this.lens = 0; this.black = true; this.magnet = null; this.off = { x: 0, y: 0 }; this.knock = { x: 0, y: 0 }; this.reel = 0; this.credits = null; this.stills = {}; this.wantStill = null
    this.stats = { lifted: 0, dropped: 0, saved: 0 }
  }
  start(gen) { this.main = [gen]; this.wait = 0; this.cond = null; this.bgs = [] }
  bg(gen) { const b = { stack: [gen], wait: 0, cond: null }; this.bgs.push(b); return b }
  stopBg() { this.bgs = [] }
  static run(b, dt) {                                         // one coroutine: advance until it has to wait
    if (b.wait > 0) { b.wait -= dt; if (b.wait > 0) return true }
    if (b.cond) { if (!b.cond()) return true; b.cond = null }
    for (let i = 0; i < 50; i++) {
      const top = b.stack[b.stack.length - 1]; if (!top) return false
      const { value, done } = top.next(); if (done) { b.stack.pop(); if (!b.stack.length) return false; continue }
      if (typeof value === 'number') { b.wait = value; return true }
      if (typeof value === 'function') { b.cond = value; return true }
      if (value && typeof value.next === 'function') { b.stack.push(value); continue }
      return true
    }
    return true
  }
  // ---- words of the script ----
  * card(style, txt, o = {}) {
    const words = txt.split(/\s+/).length + (o.sub ? 2 : 0), secs = o.secs || Math.max(2.4, 1.5 + words * .38) + (style === 'title' ? .9 : 0)
    this.cardNow = { style, text: txt, t: 0, seed: (this.seed = (this.seed || 3) + 1), ...o }; this.skip = false; this.sound?.event(style === 'angry' ? 'gong' : 'card', { gain: style === 'angry' ? .7 : 1 })
    const c = this.cardNow; yield () => this.cardNow !== c || (c.t > secs && !(c.loose?.busy && c.t < secs + 9)) || (this.skip && c.t > .5)
    this.skip = false; const mess = c.loose?.share || 0, n = this.messes || 0; if (!o.keep) this.cardNow = null
    if (mess > .4 && n < 3) { this.messes = n + 1; yield .3; yield * this.card('angry', ['THOSE WERE THE GOOD LETTERS.', 'I HAVE FOUR LEFT. FOUR.', 'NO.'][n], { secs: 2.6 }) }
  }
  * until(fn, secs = 1e9) { const t0 = this.time; let ok = false; yield () => (ok = !!fn()) || this.time - t0 > secs; return ok }
  * held(fn, need, secs = 1e9) { let k = 0, last = this.time; return yield* this.until(() => { const dt = this.time - last; last = this.time; k = fn() ? k + dt : Math.max(0, k - dt * 2); return k >= need }, secs) }
  whisper(txt, o = {}) { if (!txt) { if (this.whisperNow) this.whisperNow.end ??= this.time; return } if (this.whisperNow?.text === txt && !this.whisperNow.end) return; this.whisperNow = { text: txt, t0: this.time, ...o } }
  photo(k, t = 0) { if (!this.stills[k]) this.wantStill = { k, t } }             // the projectionist keeps this picture
  learn(...p) { for (const k of p) this.learned.add(k) }
  prepare(id) { if (!this.sets[id]) { this.sets[id] = buildSet(id, 11); this.warmC ||= Object.assign(document.createElement('canvas'), { width: 1440, height: 1080 }).getContext('2d'); this.sets[id].warm?.(this.warmC) } return this.sets[id] }
  scene(id, { grade = 'amber', x, zoom = 1, y = 450, mood, fade = 1.5 } = {}) {
    const s = this.prepare(id); for (const k of Object.keys(this.sets)) if (k !== id) { this.sets[k] = null; delete this.sets[k] }
    this.sceneT = this.time; this.w.use(s); this.w.cut(x ?? s.width / 2, zoom, y); this.tone(grade, 99); Object.assign(this.w.env, { rain: 0, wind: 0, night: 0, lampsLit: 0, smoke: 0 }); this.black = false; this.lens = 0
    if (mood) this.sound?.mood(mood, fade); return s
  }
  tone(g, rate = 1.2) { this.gradeTo = GRADES[g]; this.gradeRate = rate; if (rate > 50) this.grade = structuredClone(GRADES[g]) }
  iris(x, y, r, now) { if (x != null) { this.look.iris.x = x; this.look.iris.y = y } this.to.irisR = r; if (now) this.look.iris.r = r }
  * irisOut(a) { const f = a ? this.w.toFilm(a.x, a.y - a.h * .6) : { x: 600, y: 450 }; this.iris(f.x, f.y, 95); yield 1.6; this.iris(null, null, 0); yield 1 }
  * irisIn(x = 600, y = 480) { this.iris(x, y, 0, true); this.iris(null, null, 1200); yield 1.1 }
  env(k, v, secs = 2) { const e = this.w.env, a = e[k], t0 = this.time; const self = this; this.bg((function* () { yield () => { const q = clamp((self.time - t0) / secs); e[k] = lerp(a, v, q); return q >= 1 } })()) }
  handIn(m = 0) { const h = this.hand, p = h.palm; return h.present > .6 && p.x > -m && p.x < FW + m && Math.min(p.y, h.tip.y) < FH + m - 40 && p.y > -m - 200 }

  // span of the level top edge of a flat hand, in world units
  flatSpan() {
    const h = this.hand; if (h.pose !== 'flat' || !h.solid || h.present < .7) return null
    const y0 = h.floor(h.palm.x); if (y0 == null) return null; let a = h.palm.x, b = a
    for (let x = a; x > h.palm.x - 460; x -= 12) { const y = h.floor(x); if (y == null || Math.abs(y - y0) > 26) break; a = x }
    for (let x = b; x < h.palm.x + 460; x += 12) { const y = h.floor(x); if (y == null || Math.abs(y - y0) > 26) break; b = x }
    const A = this.w.toWorld(a, y0), B = this.w.toWorld(b, y0); return { x0: A.x, x1: B.x, y: A.y }
  }
  update(dt) {
    this.time += dt
    if (this.main) { this.mainB ||= { stack: this.main, wait: 0, cond: null }; if (this.mainB.stack !== this.main) this.mainB = { stack: this.main, wait: 0, cond: null }; if (!Director.run(this.mainB, dt)) { this.main = null; this.mainB = null } }
    this.bgs = this.bgs.filter(b => Director.run(b, dt))
    if (this.cardNow) { const c = this.cardNow; c.t += dt; if (c.style === 'angry' && c.t > .46) { c.loose ||= new LooseCard(c); c.loose.step(dt, this.hand, this.sound); if (c.loose.share > .3) this.photo('letters') } }
    const L = this.look, T = this.theatre, k = this.to, r = this.rate
    T.zoom = damp(T.zoom, k.zoom, r.zoom, dt); T.house = damp(T.house, k.house, r.house, dt); T.curtain += clamp(k.curtain - T.curtain, -dt * .22, dt * .22)
    L.lamp = damp(L.lamp, k.lamp, r.lamp, dt); L.blank = damp(L.blank, k.blank, r.blank, dt); L.slip = damp(L.slip, k.slip, r.slip, dt); L.exposure = damp(L.exposure, k.exposure, r.exposure, dt)
    L.iris.r = k.irisR > L.iris.r ? Math.min(k.irisR, L.iris.r + dt * (500 + L.iris.r * 1.6)) : Math.max(k.irisR, L.iris.r - dt * (260 + L.iris.r * 1.5))
    const g = this.cardNow && !this.cardNow.over ? GRADES.card : this.grade
    for (let i = 0; i < 3; i++) { this.grade.lo[i] = damp(this.grade.lo[i], this.gradeTo.lo[i], this.gradeRate, dt); this.grade.hi[i] = damp(this.grade.hi[i], this.gradeTo.hi[i], this.gradeRate, dt); L.lo[i] = g.lo[i]; L.hi[i] = g.hi[i] }
    if (this.burning) this.burn.update(dt * this.fireRate, { power: this.power, shade: (x, y) => { const H = this.hand; if (H.present < .3) return 0; const b = H.box; if (x < b[0] - 60 || x > b[2] + 60 || y < b[1] - 60 || y > b[3] + 60) return 0; const s = H.shade(x, y); return Math.max(s, s > .95 ? 0 : 1 - smooth(8, 62, H.sdf(x, y))) * H.present } })
    // helping force for the bridge
    const m = this.magnet?.(); if (m) { this.off.x = clamp(this.off.x + m.x * dt * 4, -120, 120); this.off.y = clamp(this.off.y + m.y * dt * 4, -120, 120) } else { this.off.x = damp(this.off.x, 0, 4, dt); this.off.y = damp(this.off.y, 0, 4, dt) }
    this.knock.x = damp(this.knock.x, 0, 5, dt); this.knock.y = damp(this.knock.y, 0, 5, dt)
    this.w.burn = this.burning ? this.burn : null
  }
  get sceneAge() { return this.time - (this.sceneT ?? this.time) }
  get filmRuns() { return !this.cardNow || !!this.cardNow.over }
  draw(ctx, t) {                                              // the film picture, 1200 x 900
    ctx.globalAlpha = 1
    if (this.cardNow) { this.cardNow.loose ? this.cardNow.loose.draw(ctx) : drawCard(ctx, this.cardNow); return }
    if (this.black || !this.w.set) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, FW, FH); return }
    if (this.lens) { this.lens(ctx, t); return }
    this.w.draw(ctx, t)
    const busy = []; for (const a of this.w.actors) if (a.live && a.say) {       // scribbles straight onto the film, when no title card can run any more
      const s = a.say, f = this.w.toFilm(a.x, a.y - a.h), al = smooth(0, .25, s.t) * (1 - smooth(s.secs - .4, s.secs, s.t)), H = this.hand, y0 = Math.max(78, f.y - 34)
      if (!s.at) {   // the hand would lie on the words: write on its free side. The place stays, words do not jump
        const lay = room => { s.L = s.text.split('\n').flatMap(t => wrap(t, 38, room, { font: 'hand' })); s.w = Math.max(...s.L.map(l => measure(l, 38, { font: 'hand' }))) }; lay(620); let l = 40, r = FW - 40
        if (H.present > .4 && H.count && H.solid && H.box[1] < y0 + 20) { const a0 = H.box[0] - 24, a1 = H.box[2] + 24; if (f.x + s.w / 2 > a0 && f.x - s.w / 2 < a1) { if (f.x < (a0 + a1) / 2 ? a0 - 40 > 250 : FW - 40 - a1 < 250) r = a0; else l = a1; if (r - l > 200) lay(Math.min(620, r - l)); else { l = 40; r = FW - 40 } } }
        s.at = [clamp(f.x, Math.min(l + s.w / 2, FW / 2), Math.max(r - s.w / 2, FW / 2 - 1)), 0]; if (l + s.w / 2 <= r - s.w / 2) s.at[0] = clamp(f.x, l + s.w / 2, r - s.w / 2)
      }
      let y = Math.max(40 + s.L.length * 44, y0); for (const b of busy) if (Math.abs(b.x - s.at[0]) < (b.w + s.w) / 2 && y > b.y - b.h && y - s.L.length * 44 < b.y) y = Math.max(40 + s.L.length * 44, b.y - b.h - 8); busy.push({ x: s.at[0], w: s.w, y, h: s.L.length * 44 })
      ctx.save(); ctx.globalAlpha = al; s.L.forEach((q, k) => SCRIBBLE(ctx, q, s.at[0], y - (s.L.length - 1 - k) * 42, k)); ctx.restore()
    }
  }
}
