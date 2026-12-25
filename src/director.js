// The director runs the script as coroutines. A reel is a generator: yield seconds, yield a condition, yield* another scene.
import { FW, FH, clamp, lerp, smooth, damp, hash, GROUND } from './const.js'
import { tr } from './lang.js'
import { buildSet, setMaker } from './sets.js'
import { drawCard, text, measure, wrap } from './titles.js'
import { Burn } from './burn.js'
import { LooseCard } from './letters.js'
import { OldHand } from './oldhand.js'
import { LAST } from './script.js'

// white letters on a torn strip of black paper: readable on every colour of the film
export const SCRIBBLE = (ctx, l, x, y, k = 0, size = 36) => {
  if (size !== 36) { const q = size / 36; ctx.save(); ctx.translate(x, y); ctx.scale(q, q); SCRIBBLE(ctx, l, 0, 0, k); ctx.restore(); return }
  const w = measure(l, 36, { font: 'hand' }) / 2 + 17, r = n => (hash(l.length * 7 + k * 13 + n) - .5), a = [[-w - 4 * r(1), y - 32 + 5 * r(2)], [-w * .3, y - 33 + 5 * r(3)], [w * .4, y - 32 + 5 * r(4)], [w + 8 * r(5), y - 33 + 5 * r(6)], [w - 7 + 8 * r(7), y - 12], [w + 5 * r(8), y + 11], [w * .2, y + 12 + 4 * r(9)], [-w * .5, y + 11 + 4 * r(10)], [-w + 6 * r(11), y + 12], [-w + 7, y - 9]]
  ctx.fillStyle = '#000'; ctx.beginPath(); a.forEach((q, i) => i ? ctx.lineTo(x + q[0], q[1]) : ctx.moveTo(x + q[0], q[1])); ctx.closePath(); ctx.fill(); text(ctx, l, x, y, 36, { align: 'center', color: '#fff', font: 'hand', seed: 4 })
}

export const GRADES = {                                       // toning baths of the 1920s
  amber: { lo: [.055, .03, .015], hi: [1, .87, .63] }, storm: { lo: [.02, .035, .06], hi: [.70, .84, .95] },
  war: { lo: [.045, .045, .02], hi: [.95, .92, .66] }, night: { lo: [.015, .022, .06], hi: [.56, .69, .97] },
  rose: { lo: [.07, .02, .03], hi: [1, .79, .71] }, nitrate: { lo: [.085, .012, .0], hi: [1, .60, .36] },
  card: { lo: [.028, .024, .02], hi: [.97, .94, .85] }, moon: { lo: [.03, .025, .05], hi: [.93, .90, .84] },
  bare: { lo: [.03, .026, .02], hi: [1.008, .974, .909] }, paper: { lo: [.16, .137, .108], hi: [1, .93, .80] },        // the lamp without a film in it, and black paper that lets a little of it through
  lamp: { lo: [.03, .025, .045], hi: [1, .85, .55] }, glass: { lo: [.02, .03, .035], hi: [.90, .97, .93] }, spring: { lo: [.045, .05, .075], hi: [1, .90, .78] },   // his table, the light table, the last morning
}
const plate = ({ small, over, size, x, y, ink, edge }) => ({ small, over, size, x, y, ink, edge })   // what a card with loose words has to know about its place
const count = t => tr(t).trim().split(/\s+/).length
const GEN = Object.getPrototypeOf(function* () {}).prototype
const LIGHTS = ['door', 'sign', 'drape', 'doorWho'], SEAT = { tilly: 4, baker: 5, widow: 3, constable: 7, mayor: 1, professor: 6, fiddler: 2, lamplighter: 0, cat: 8 }

export class Director {
  constructor({ world, sound, hand }) {
    this.w = world; this.sound = sound; this.hand = hand; this.main = null; this.bgs = []; this.time = 0
    this.cardNow = null; this.whisperNow = null; this.mark = null; this.task = null; this.skip = false; this.learned = new Set(['open'])
    this.grade = structuredClone(GRADES.amber); this.gradeTo = GRADES.amber; this.gradeRate = 1.2
    this.look = { lo: [0, 0, 0], hi: [1, 1, 1], exposure: 1, grain: .5, scratch: .12, weave: 1, flicker: .4, vignette: .6, iris: { x: 600, y: 450, r: 1200, soft: 40 }, slip: 0, blank: 0, lamp: 0, blurOut: 0, flashSafe: true }
    this.theatre = { zoom: 1, house: 1, curtain: 0, seats: null, dust: 1 }; this.to = { zoom: 1, house: 1, curtain: 0, lamp: 0, blank: 0, slip: 0, irisR: 1200, exposure: 1 }; this.rate = { zoom: .8, house: .8, curtain: .55, lamp: 1.5, blank: 1.2, slip: 3, irisR: 2.6, exposure: 2 }
    this.burn = new Burn(); this.burning = false; this.power = .5; this.fireRate = 1; this.sets = {}; this.flags = {}; this.lens = 0; this.black = true; this.magnet = null; this.off = { x: 0, y: 0 }; this.knock = { x: 0, y: 0 }; this.reel = 0; this.credits = null; this.stills = {}; this.wantStill = null
    this.stats = { lifted: 0, dropped: 0, saved: 0 }
    this.hands = []; this.handDark = this.handK = 1; this.ease = 1; this.calm = 0; this.calmT = 0; this.print = null; this.tools = {}; this.setOpts = {}; this.air = []; this.voice = null; this.hall = null; this.seatSay = null; this.figures = null; this.lower = true; this.quiet = this.bare = this.late = this.strict = false
    this._c = new Float32Array(480); this._ci = 0; this._cn = 0; this._pose = { name: '', t: 0 }
  }
  // the clean start of a reel. film() does it before every reel, the reel does it once more with its own wishes: black = nothing in the picture yet, blank = the bare lamp (0..1)
  enter(r, { black = true, blank = 0 } = {}) {
    if (this.reel !== r || this.entered !== this.time) {
      const L = this.look, T = this.theatre, k = this.to; this.entered = this.time; this.reel = r; this.stopBg(); this.task = this.mark = this.magnet = this.keys = null; this.whisper(null); this.cardNow = null; this.credits = null; this.small = null
      this.hall = r > 6 && r <= LAST ? [] : null; this.seatSay = this.voice = this.figures = this.seatsLook = null; this.hush = false; this.air = []; this.quiet = this.bare = this.late = false; this.lower = true; this.lens = 0; this.skip = false; for (const o of [...this.hands]) o._out?.(); this.hands = []; this.w.home()
      this.iris(600, 450, 1200, true); L.iris.out = 0; L.iris.soft = 40; Object.assign(L, { slip: 0, spill: 0, vignette: .6, blank, exposure: 1, scratch: .12, grain: .5, room: undefined, beam: undefined, halation: undefined }); Object.assign(k, { slip: 0, blank, exposure: 1, door: 0, sign: 0, drape: 0, doorWho: 0, pan: 0 }); Object.assign(this.rate, { blank: 1.2, slip: 3, exposure: 2 }); T.door = T.sign = T.drape = T.doorWho = 0; this.w.short = !!this.flags.hat; if (r > 1) this.rate.zoom = .8; if (r > 1 && r <= LAST) { k.zoom = 1.3; k.house = 0 }
      this.hand.unlock?.(); this.hand.setPose('open'); this.handDark = this.ease = 1; this.calm = this.calmT = 0; this.print = null; this.off.x = this.off.y = this.knock.x = this.knock.y = 0; this.burning = false; this.burn.clear()
    }
    this.black = black; this.look.blank = this.to.blank = blank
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
  // o.reveal = letters per second, one after the other. o.loose = false: the hand cannot take the letters. o.door = seconds the card needs to fall away
  * card(style, txt, o = {}) {
    const said = tr(txt), words = said.split(/\s+/).length + (o.sub ? 2 : 0), secs = o.secs || Math.max(2.4, 1.5 + words * .38) + (style === 'title' ? .9 : 0) + (o.reveal && !o.secs ? said.length / o.reveal : 0)
    this.cardNow = { style, text: txt, t: 0, seed: (this.seed = (this.seed || 3) + 1), ...o }; this.skip = false; this.sound?.event(style === 'angry' ? 'gong' : 'card', { gain: style === 'angry' ? .7 : 1 })
    const c = this.cardNow; yield () => this.cardNow !== c || (c.t > secs && !(c.loose?.busy && c.t < secs + 9)) || (this.skip && c.t > .5)
    this.skip = false; const mess = o.loose === false ? 0 : c.loose?.share || 0, n = this.messes || 0; if (!o.keep) this.cardNow = null
    if (mess > .4 && n < 3) { this.messes = n + 1; yield .3; yield * this.card('angry', ['THOSE WERE THE GOOD LETTERS.', 'I HAVE FOUR LEFT. FOUR.', 'NO.'][n], { secs: 2.6 }) }
  }
  // a card whose words can be pulled off. Returns true if the player did it, when `word` is gone and the others have closed the gap. keep = the rest stays up, see dropCard
  // over = no plate: black letters over the running picture, x, y = their middle, size. c.sheet.fallAll({every, shake, last}) lets every letter fall for itself
  * strike(txt, word, { style = 'angry', small, stuck, alone, secs = 40, say, ghost, keep = false, pause = 1.1, over, size, x, y, ink, edge, gain } = {}) {
    yield () => !this.cardNow; const c = this.cardNow = { style, text: txt, small, over, size, x, y, ink, edge, t: 0, seed: (this.seed = (this.seed || 3) + 1), strike: word, stuck }; this.skip = false; this.sound?.event('gong', { gain: gain ?? (small ? .4 : .7) })
    const L = c.sheet = new LooseCard(txt, style, { words: true, word, stuck: stuck?.word, seed: c.seed, sound: this.sound, ...plate(c) }), P = q => String(q || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); let told = false; c.back = w => { if (!stuck || told || P(w) !== P(tr(stuck.word))) return; told = true; this.whisper(stuck.say) }
    const did = yield * this.attempt({ id: 'strike', kind: 'strike', at: () => L.at(word), secs, fn: () => L.gone, more: { word, card: c }, say: say === undefined ? { mouse: `Pinch the word ${word} and pull it off.`, real: `Pinch the word ${word} and pull it off.`, touch: `Put your finger on the word ${word} and pull it off.` } : say,
      ghost: ghost || (() => { const p = L.at(word); return p && { pose: 'open', path: [[p.x + 70, p.y + 170], [p.x, p.y], [p.x, p.y, 1], [p.x + 40, p.y + 230, 1]], secs: 2.6 } }), alone: alone || (() => this.peel(word)) })
    if (!L.gone) yield * this.until(() => L.gone, 4); if (did) { this.flags.pulled = [...new Set([...(this.flags.pulled || []), word])] }
    c.done = true; yield pause; if (!keep && this.cardNow === c) this.cardNow = null; return did
  }
  // old glue: the word comes off by itself
  * peel(word) {
    const c = this.cardNow, L = c?.sheet; if (!L || L.gone) return; c.auto = true; L.fall(word); yield * this.until(() => L.gone, 5); c.auto = false
  }
  // the card falls forward out of the picture like a door, or simply goes
  * dropCard(secs = .8) { const c = this.cardNow; if (!c) return; if (secs) { const t0 = this.time; yield () => (c.fall = clamp((this.time - t0) / secs)) >= 1; this.sound?.event('drop', { gain: 1 }) } if (this.cardNow === c) this.cardNow = null }
  // ---- people speak for themselves: a line scribbled above the head, above the seat, or anywhere in the dark
  // at = {x, y} in the picture or a function. loud = larger. Nothing waits here
  tell(id, txt, secs = 4.2, { at, loud } = {}) {
    const a = at ? null : this.w.get(id), sits = !at && !a?.live && (this.hall ?? this.seated ?? []).includes(id)
    if (a?.live) { a.speak(txt, secs); a.say.loud = loud; a.say.dark = true; return a.say }
    if (sits) return this.seatSay = { id, text: txt, t0: this.time, secs, loud }
    this.air = this.air.filter(o => o.id !== id); const o = { id, text: txt, t: 0, secs, loud, dark: true, pos: at || { x: 600, y: 330 } }; this.air.push(o); return o
  }
  // one voice after the other, never under a card. A click or a key goes on early
  * says(id, txt, { pause = .3, min = 1.8, loud, at, still } = {}) {
    yield () => this.filmRuns && !(this.voice && this.time < this.voice.end); const secs = Math.max(min, .9 + .33 * count(txt)), v = this.voice = { id, end: this.time + secs + pause }, o = this.tell(id, txt, secs + .25, { at, loud }), a = this.w.get(id), t0 = this.time; this.skip = false
    if (a?.live && !at && !still && a.state === 'ground' && !a.palm && !a.order && a.mode === 'idle') a.act('talk', Math.min(secs, 2.6))
    yield () => this.time - t0 > secs || this.skip && this.time - t0 > .6; if (this.time - t0 <= secs) { if (o.t0 != null) o.secs = this.time - o.t0 + .3; else o.secs = Math.min(o.secs, o.t + .3) } this.skip = false; yield pause; if (this.voice === v) this.voice = null
  }
  // ---- one task for the player, and nobody ever gets stuck in it. True = the player did it
  // The picture shows it at once, after 6 s the whisper says it, after 12 s a pale hand shows it, from 20 s on everything is easier, and after `secs` alone() does it.
  // say.now = the whisper comes at once. ghost = {pose, path: [[x, y, grip], ..], secs} or a function. mark = true: the arrow points at it
  * attempt({ id, kind, at, say, fn, hold = 0, secs = 35, alone, ghost, more = {}, mark }) {
    if (!alone) { const e = `attempt ${id} has no alone()`; if (this.strict) throw Error(e); console.error(e) }
    const task = this.task = { id, kind, at, ...more }, now = say?.now || more.now; let last = this.time, left = 0, seen = 0, k = 0, said = false, shown = false, ok = false, pale = null; this.calmT = 0; if (mark) this.mark = typeof mark === 'function' ? mark : at
    const tell = () => { said = this.whisper(say) || true }; if (say && now) tell()
    yield () => {
      const dt = this.time - last, c = this.cardNow, under = c && !c.over && !c.strike; last = this.time; if (under) return false
      left += dt; if (this.handIn()) seen += dt; if (say && !said && seen > 6) tell(); this.ease = 1 + .5 * smooth(20, 24, seen)
      if (ghost && !shown && seen > 12) { shown = true; const g = typeof ghost === 'function' ? ghost() : ghost; if (g?.path) { pale = this.pale = new OldHand(this, { ghost: true }); pale.demo(g) } }
      k = fn() ? k + dt : Math.max(0, k - dt * 2); ok = k > 0 && k >= hold; return ok || left > secs
    }
    if (this.task === task) this.task = null; if (mark) this.mark = null; if (said) this.whisper(null); this.ease = 1; if (pale?.on) pale.vanish()
    if (!ok && alone) yield * alone(); return ok
  }
  // somebody from row A climbs onto the flat hand that is held low beside the seat. Gives back the actor, who stands on the hand, or, if nobody came, has climbed over the edge alone
  * board(id, { say, secs = 22, ghost } = {}) {
    const H = this.hand, w = this.w, s = () => this.seatAt(id), leave = () => { this.hall = (this.hall ?? this.seated ?? []).filter(q => q !== id) }; let a = null
    const did = yield * this.attempt({ id: 'board', kind: 'board', at: () => ({ x: clamp(s().x, 200, 1000), y: 850 }), say, secs, hold: .4, ghost: ghost || (() => ({ pose: 'flat', path: [[600, 560], [clamp(s().x, 200, 1000), 830]], secs: 2 })),
      fn: () => H.pose === 'flat' && H.solid && H.present > .8 && H.tray && Math.abs(H.palm.x - s().x) < 160 * this.ease && H.palm.y > 760 - 60 * (this.ease - 1), alone: function * () {} })
    leave(); const f = did ? { x: clamp(s().x, H.tray.x0 + 40, H.tray.x1 - 40), y: H.tray.y } : { x: clamp(s().x, 120, 1080), y: 1010 }, p = w.toWorld(f.x, f.y); this.sound?.event('hop', { gain: .5 })
    a = w.add(id, p.x, 1, { y: p.y }); a.scripted = true; if (did) { a.state = 'ground'; a.palm = { x: H.palm.x, y: H.palm.y, h: H }; a.ever = true; a.act('land', .4) } else { a.state = 'float'; a.vy = -240; a.wish = { x: p.x, y: 620 } } return a
  }
  // where somebody sits in row A, seen from the picture. main.js knows the real seats and puts its own function here
  seatAt(id) { return { x: 130 + ((SEAT[id] ?? 4) * 117), y: 1010 } }
  * until(fn, secs = 1e9) { const t0 = this.time; let ok = false; yield () => (ok = !!fn()) || this.time - t0 > secs; return ok }
  * held(fn, need, secs = 1e9) { let k = 0, last = this.time; return yield* this.until(() => { const dt = this.time - last; last = this.time; k = fn() ? k + dt : Math.max(0, k - dt * 2); return k >= need }, secs) }
  // a string, or {mouse, real, touch}: one text for each kind of hand. The screen takes the right one
  whisper(txt, o = {}) {
    if (txt && typeof txt === 'object') { const { mouse, real, touch } = txt, m = mouse ?? real ?? touch; o = { ...o, by: { mouse: m, real: real ?? m, touch: touch ?? m } }; txt = m }
    if (!txt) { if (this.whisperNow) this.whisperNow.end ??= this.time; return } if (this.whisperNow?.text === txt && !this.whisperNow.end) return; this.whisperNow = { text: txt, t0: this.time, ...o } }
  photo(k, t = 0) { if (!this.stills[k]) this.wantStill = { k, t } }             // the projectionist keeps this picture
  learn(...p) { for (const k of p) this.learned.add(k) }
  prepare(id) { if (!this.sets[id]) { const m = this.making; this.sets[id] = m?.id === id ? m.finish() : buildSet(id, 11, this.setOpts[id]); this.making = null; this.warmC ||= Object.assign(document.createElement('canvas'), { width: 1440, height: 1080 }).getContext('2d'); this.sets[id].warm?.(this.warmC) } return this.sets[id] }
  // the same in small pieces of 4 ms, so that nothing jerks while a card is up
  // whoever asks for a set that is half built helps to finish it (one step per picture). The first builder may have been sent home by stopBg() or by the next reel
  * preparing(id) { if (this.sets[id]) return; const m = this.making?.id === id ? this.making : this.making = Object.assign(setMaker(id, 11, this.setOpts[id]), { id, at: -1 }); while (this.making === m && (m.at === this.time || (m.at = this.time, !m.step(4)))) yield .001; if (this.making === m) this.prepare(id) }
  scene(id, { grade = 'amber', x, zoom = 1, y = 450, mood, fade = 1.5 } = {}) {
    const s = this.prepare(id); for (const k of Object.keys(this.sets)) if (k !== id) { this.sets[k] = null; delete this.sets[k] }
    this.sceneT = this.time; this.w.short = !!this.flags.hat; this.w.use(s); this.w.cut(x ?? s.width / 2, zoom, y); this.tone(grade, 99); Object.assign(this.w.env, { rain: 0, wind: 0, night: 0, lampsLit: 0, smoke: 0 }); this.black = false; this.lens = 0
    if (mood) this.sound?.mood(mood, fade); return s
  }
  tone(g, rate = 1.2) { if (g === 'bare') { this.look.scratch = 0; this.look.grain = .15 } else if (this.bath === 'bare') Object.assign(this.look, { vignette: .6, scratch: .12, grain: .5 }); this.bath = g; this.gradeTo = GRADES[g]; this.gradeRate = rate; if (rate > 50) this.grade = structuredClone(GRADES[g]) }
  iris(x, y, r, now) { if (x != null) { this.look.iris.x = x; this.look.iris.y = y } this.to.irisR = r; if (now) this.look.iris.r = r }
  * irisOut(a) {                                            // it closes, and then it is only black: the next card needs the whole window
    const f = a ? this.w.toFilm(a.x, a.y - a.h * .6) : { x: 600, y: 450 }; this.iris(f.x, f.y, 95); yield 1.6; this.iris(null, null, 0); yield 1; this.black = true; this.iris(600, 450, 1200, true)
  }
  * irisIn(x = 600, y = 480) { this.iris(x, y, 0, true); this.iris(null, null, 1200); yield 1.1 }
  env(k, v, secs = 2) { const e = this.w.env, a = e[k], t0 = this.time; const self = this; this.bg((function* () { yield () => { const q = clamp((self.time - t0) / secs); e[k] = lerp(a, v, q); return q >= 1 } })()) }
  handIn(m = 0) { const h = this.hand, p = h.palm; return h.present > .6 && p.x > -m && p.x < FW + m && Math.min(p.y, h.tip.y) < FH + m - 40 && p.y > -m - 200 }

  // span of the level top edge of a flat hand, in world units
  flatSpan(h = this.hand) {
    if (h.pose !== 'flat' || !h.solid || h.present < .7) return null
    const y0 = h.floor(h.palm.x); if (y0 == null) return null; let a = h.palm.x, b = a
    for (let x = a; x > h.palm.x - 460; x -= 12) { const y = h.floor(x); if (y == null || Math.abs(y - y0) > 26) break; a = x }
    for (let x = b; x < h.palm.x + 460; x += 12) { const y = h.floor(x); if (y == null || Math.abs(y - y0) > 26) break; b = x }
    const A = this.w.toWorld(a, y0), B = this.w.toWorld(b, y0); return { x0: A.x, x1: B.x, y: A.y }
  }
  update(dt) {
    this.time += dt
    if (this.main) { this.mainB ||= { stack: this.main, wait: 0, cond: null }; if (this.mainB.stack !== this.main) this.mainB = { stack: this.main, wait: 0, cond: null }; if (!Director.run(this.mainB, dt)) { this.main = null; this.mainB = null } }
    { const L = this.bgs, N = this.bgs = [], keep = L.filter(b => this.bgs === N && Director.run(b, dt)); if (this.bgs === N) this.bgs = keep.concat(N) }   // whoever is started by a running one begins with the next picture, and stopBg() in here wins
    if (this.cardNow?.strike) this.pull(dt)
    else if (this.cardNow) { const c = this.cardNow; c.t += dt; if (c.reveal || c.over) { const L = c.sheet ||= new LooseCard(c.text, c.style, { words: true, seed: c.seed, sound: this.sound, ...plate(c) }); if (c.reveal && !c.told) L.reveal(c.t * c.reveal); L.step(dt) }
      else if (c.style === 'angry' && c.loose !== false && c.t > .46) { c.loose ||= new LooseCard(c); c.loose.step(dt, this.hand, this.sound); if (c.loose.share > .3) this.photo('letters') } }
    const L = this.look, T = this.theatre, k = this.to, r = this.rate
    T.zoom = damp(T.zoom, k.zoom, r.zoom, dt); T.house = damp(T.house, k.house, r.house, dt); T.curtain += clamp(k.curtain - T.curtain, -dt * .22, dt * .22)
    L.lamp = damp(L.lamp, k.lamp, r.lamp, dt); L.blank = damp(L.blank, k.blank, r.blank, dt); L.slip = damp(L.slip, k.slip, r.slip, dt); L.exposure = damp(L.exposure, k.exposure, r.exposure, dt)
    if (this.bath === 'bare') L.vignette = .39 / (1 - .35 * L.blank)                        // the empty picture and the bare lamp are the same light
    if (T.pan || k.pan) { T.pan = damp(T.pan || 0, k.pan || 0, 1.1, dt); if (T.pan < .001 && !k.pan) T.pan = 0 }
    for (const n of LIGHTS) T[n] = (T[n] || 0) + clamp((k[n] || 0) - (T[n] || 0), -dt / 2.5, dt / 2.5)
    this.handK = damp(this.handK, this.handDark, 3, dt); this.stillness(dt); for (let i = this.hands.length - 1; i >= 0; i--) this.hands[i]?.update(dt)
    if (this.air.length) { for (const o of this.air) o.t += dt; this.air = this.air.filter(o => o.t < o.secs) } if (this.seatSay && this.time - this.seatSay.t0 > this.seatSay.secs) this.seatSay = null
    L.iris.r = k.irisR > L.iris.r ? Math.min(k.irisR, L.iris.r + dt * (500 + L.iris.r * 1.6)) : Math.max(k.irisR, L.iris.r - dt * (260 + L.iris.r * 1.5))
    const g = this.cardNow && !this.cardNow.over ? GRADES.card : this.grade
    for (let i = 0; i < 3; i++) { this.grade.lo[i] = damp(this.grade.lo[i], this.gradeTo.lo[i], this.gradeRate, dt); this.grade.hi[i] = damp(this.grade.hi[i], this.gradeTo.hi[i], this.gradeRate, dt); L.lo[i] = g.lo[i]; L.hi[i] = g.hi[i] }
    if (this.credits) { const c = this.credits; c.v ??= 78; c.y = (c.y || 0) + c.v * dt; c.t = c.y / 78 }             // v = speed of the roll in the picture, 0 stops it, below 0 it is pulled back
    if (this.burning) this.burn.update(dt * this.fireRate, { power: this.power, shade: (x, y) => { const H = this.hand; if (H.present < .3) return 0; const b = H.box; if (x < b[0] - 60 || x > b[2] + 60 || y < b[1] - 60 || y > b[3] + 60) return 0; const s = H.shade(x, y); return Math.max(s, s > .95 ? 0 : 1 - smooth(8, 62, H.sdf(x, y))) * H.present } })
    // helping force for the bridge
    const m = this.magnet?.(); if (m) { this.off.x = clamp(this.off.x + m.x * dt * 4, -120, 120); this.off.y = clamp(this.off.y + m.y * dt * 4, -120, 120) } else { this.off.x = damp(this.off.x, 0, 4, dt); this.off.y = damp(this.off.y, 0, 4, dt) }
    this.knock.x = damp(this.knock.x, 0, 5, dt); this.knock.y = damp(this.knock.y, 0, 5, dt)
    this.w.burn = this.burning ? this.burn : null
  }
  // ---- the words of a strike card follow the pinch. On a phone the hand stands above the finger (finger = how far, from main.js), there the word under the finger counts
  pull(dt) {
    const c = this.cardNow, L = c.sheet; if (!L) return c.t += dt; const up = this.touch ? this.finger || 0 : 0, H = this.hand, p = H.pinch, g = H.grip > .5 && H.present > .6; c.t += dt
    if (!c.auto && !c.done) { if (g && c.word && c.stuck && (c.tug = (c.tug || 0) + dt) > .35) c.back(c.word); if (g && !c.grip) { c.tug = 0; c.word = L.grab(p.x, p.y + up) } else if (g && c.word) L.drag(p.x, p.y + up); else if (!g && c.grip) { const w = c.word; c.word = null; if (L.drop() === 'back') c.back(typeof w === 'string' ? w : w?.word ?? w?.text) } } c.grip = g; L.step(dt)
  }
  // ---- the calm meter: 1 = this hand has held still long enough to stay
  // by: 'mouse', 'real' (camera), 'touch'. printed() after a hand has stayed: the next one only somewhere else or with another figure
  printed() { const H = this.hand; this.print = { x: H.palm.x, y: H.palm.y, pose: H.pose }; this.calm = 0; this.calmT = 0; if (this._stay) this._stay.t = 0 }
  // a click that took nobody: with the mouse that is as good as holding still
  clicked(took) { if (!took && (this.by || 'mouse') === 'mouse' && !this.touch && this.canPrint()) this.calm = 1 }
  canPrint() { const H = this.hand, P = this.print, p = H.palm; return H.present > .9 && p.x > 0 && p.x < FW && p.y > 0 && p.y < 800 && this._pose.t > .5 && !this.w.held && !(P && P.pose === H.pose && Math.hypot(p.x - P.x, p.y - P.y) < 160) }
  stillness(dt) {
    const H = this.hand, C = this._c, N = 120, i = this._ci++ % N * 4, T = this.time; C[i] = T; C[i + 1] = H.palm.x - this.off.x - this.knock.x; C[i + 2] = H.palm.y - this.off.y - this.knock.y; C[i + 3] = H.scale || 1; this._cn = Math.min(N, this._cn + 1)
    const q = this._pose; if (q.name !== H.pose || H.present < .9) { q.name = H.pose; q.t = 0 } else q.t += dt
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, s0 = 1e9, s1 = 0; for (let k = 0; k < this._cn; k++) { const o = k * 4; if (T - C[o] > .8) continue; const x = C[o + 1], y = C[o + 2], s = C[o + 3]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (s < s0) s0 = s; if (s > s1) s1 = s }
    const E = this.moved = Math.hypot(x1 - x0, y1 - y0), by = this.touch ? 'touch' : this.by || 'mouse'; if (!this.canPrint()) { this.calm = Math.max(0, this.calm - dt / .5); return } this.calmT += dt; const late = this.calmT > 6 || this.ease > 1
    const [lo, hi, secs] = by === 'real' ? late ? [105, 145, 1.1] : [70, 110, 1.1] : by === 'touch' ? late ? [22, 22, .7] : [14, 14, .7] : [8, 8, .9]
    if (by !== 'real') {                                       // mouse and finger: how long has it stayed on this one spot? Counted from the moment it stopped
      const A = this._stay ||= { x: 0, y: 0, t: 0 }, x = H.palm.x - this.off.x - this.knock.x, y = H.palm.y - this.off.y - this.knock.y; if (Math.hypot(x - A.x, y - A.y) > lo || by === 'touch' && this.down === false || s1 > s0 * 1.12) { A.x = x; A.y = y; A.t = 0 } else A.t += dt
      const k = Math.min(1, A.t / secs); this.calm = this.calm < k ? k : Math.max(k, this.calm - dt / .5); return
    }
    if (s1 > s0 * 1.12 || E > hi) this.calm = Math.max(0, this.calm - dt / .5); else if (E < lo) this.calm = Math.min(1, this.calm + dt / secs)
  }
  get sceneAge() { return this.time - (this.sceneT ?? this.time) }
  get filmRuns() { return !this.cardNow || !!this.cardNow.over }
  draw(ctx, t) {                                              // the film picture, 1200 x 900
    ctx.globalAlpha = 1; const c = this.cardNow
    if (c && c.fall > 0) { this.picture(ctx, t); const q = Math.cos(c.fall * c.fall * Math.PI / 2); if (q > .004) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, FW, FH); ctx.clip(); ctx.translate(600, FH); ctx.transform(1 + (1 - q) * .12, 0, 0, q, 0, 0); ctx.translate(-600, -FH); this.paper(ctx, c); ctx.restore() } return }
    if (!c || c.over) this.picture(ctx, t); if (c) this.paper(ctx, c)
  }
  paper(ctx, c) { const L = c.sheet || c.loose; L ? L.draw(ctx) : drawCard(ctx, c) }
  picture(ctx, t) {
    const dark = this.black || !this.w.set; if (dark) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, FW, FH) } else if (this.lens) this.lens(ctx, t); else this.w.draw(ctx, t)
    this.lines(ctx, dark || !!this.lens)
  }
  lines(ctx, dark) {
    this.lit = []; const busy = [], ALL = this.w.actors, n = ALL.length + this.air.length; for (let i = 0; i < n; i++) { const a = ALL[i] || this.air[i - ALL.length]; if (a.pos ? 0 : !(a.live && a.say) || dark && !a.say.dark) continue       // scribbles straight onto the film, when no title card can run any more
      const o = a.pos && (typeof a.pos === 'function' ? a.pos() : a.pos), s = a.pos ? a : a.say, z = s.loud ? 1.3 : 1, lh = 44 * z, f = o || this.w.toFilm(a.x, a.y - a.h), al = smooth(0, .25, s.t) * (1 - smooth(s.secs - .4, s.secs, s.t)), H = this.hand, y0 = Math.max(78, f.y - 34)
      if (!s.at) {   // the hand would lie on the words: write on its free side. The place stays, words do not jump
        const lay = room => { s.L = tr(s.text).split('\n').flatMap(t => wrap(t, 38 * z, room, { font: 'hand' })); s.w = Math.max(...s.L.map(l => measure(l, 38 * z, { font: 'hand' }))) }; lay(620); let l = 40, r = FW - 40
        if (!o && H.present > .4 && H.count && H.solid && H.box[1] < y0 + 20) {   // a place that was chosen on purpose stays, a shadow on it lets the words through (main.js, shine)
          const a0 = H.box[0] - 24, a1 = H.box[2] + 24; if (f.x + s.w / 2 > a0 && f.x - s.w / 2 < a1) { if (f.x < (a0 + a1) / 2 ? a0 - 40 > 250 : FW - 40 - a1 < 250) r = a0; else l = a1; if (r - l > 200) lay(Math.min(620, r - l)); else { l = 40; r = FW - 40 } } }
        s.at = [clamp(f.x, Math.min(l + s.w / 2, FW / 2), Math.max(r - s.w / 2, FW / 2 - 1)), 0]; if (l + s.w / 2 <= r - s.w / 2) s.at[0] = clamp(f.x, l + s.w / 2, r - s.w / 2)
        if (s.dark && Math.abs(s.at[0] - f.x) > s.w / 2 + 60) { lay(620); if (H.box[1] - 20 - s.L.length * lh > 40) { s.top = H.box[1] - 20; s.at[0] = clamp(f.x, 40 + s.w / 2, FW - 40 - s.w / 2) } else lay(r - l > 200 ? Math.min(620, r - l) : 620) }   // too far from the one who speaks: above the hand instead
      }
      let y = Math.min(FH - 34, s.top || FH, Math.max(40 + s.L.length * lh, y0)); for (const b of busy) if (Math.abs(b.x - s.at[0]) < (b.w + s.w) / 2 && y > b.y - b.h && y - s.L.length * lh < b.y) y = Math.max(40 + s.L.length * lh, b.y - b.h - 8); busy.push({ x: s.at[0], w: s.w, y, h: s.L.length * lh }); this.lit.push({ L: s.L, x: s.at[0], y, w: s.w, z, al })
      ctx.save(); ctx.globalAlpha = al; s.L.forEach((q, k) => SCRIBBLE(ctx, q, s.at[0], y - (s.L.length - 1 - k) * 42 * z, k, 36 * z)); ctx.restore()
    }
  }
}
