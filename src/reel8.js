// REEL EIGHT. The other side of the light: his table, his washing line, his drawers, his hand. And who has been whispering all the time.
import { FW, FH, clamp, lerp, smooth, damp, hash, GROUND } from './const.js'
import { tr } from './lang.js'
import { SOULS, SOLID_POSES } from './world.js'
import { CAST } from './puppets.js'
import { warmAges, warmDolls, dropDolls } from './puppets2.js'
import { label, text, measure } from './titles.js'
import { dist } from './script.js'
import { OldHand } from './oldhand.js'
import { EyeLight } from './eye.js'

const ANIMAL = new Set(['wolf', 'bird', 'rabbit']), TOUCH = { mouse: 90, real: 140, touch: 110 }
const YEARS = 'seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ')
const TAGS = { constable: 'BOLT. SEE UNDER C.', baker: 'KRUME, BAKER, ONE.', widow: 'AMSEL, WIDOW, WITH OPINIONS.', mayor: 'MAYOR. SEE ALSO: HATS.', professor: 'QUILL. HAS BEEN COUNTED.', fiddler: 'JASPER. NOT TO BE PLAYED.', lamplighter: 'WICK. KEEP DARK.', cat: 'CAT. DID NOT AGREE.', tilly: 'T. FULL.' }
const CAM = 1530, STAGE = 1660, SPOOL = 1010                    // the picture of the hunt, where Tilly stands in the light, where the big reel of thread ends up

// what all scenes of this reel share: the people, the light, the drawers and the labels
class Table {
  constructor(d) {
    this.d = d; this.w = d.w; this.sound = d.sound; this.S = d.w.set; this.st = this.S.state; this.A = this.S.anchors; this.eye = new EyeLight(d, { r: 150, out: .3 }); this.old = new OldHand(d)
    this.to = {}; this.peek = {}; this.filed = new Set(); this.list = []; this.tag = null; this.sheet = null; this.told = false; this.active = 0; this.acc = 0; this.tight = 40; this.dolls = []; this.paper = null; this.catCame = 0
    const T = this; d.w.layers.push({ z: 'front', live: false, tick: (dt, film) => T.tick(dt, film), draw: g => T.draw(g) }); d.bg(this.eye.watch())
  }
  get(id) { return this.w.get(id) }
  film(a, k = .55) { return this.w.toFilm(a.x, a.y - a.h * k) }
  here(but = []) { return SOULS.concat('amsel').map(id => this.get(id)).filter(a => a?.live && !but.includes(a.id)) }
  idle() { return this.active < 1.5 }                           // nobody has shown a hand since the light came
  * tween(o, key, to, secs, ease = q => smooth(0, 1, q)) { const a = o[key], t0 = this.d.time; yield () => { const q = clamp((this.d.time - t0) / secs); o[key] = lerp(a, to, ease(q)); return q >= 1 } }

  // ---- the crowd: everybody runs to where it is dark, and where there is no shadow they stay at home
  // the dark stretch of the shadow at the height of the people, in the picture
  dark() {
    const H = this.d.hand; if (H.present < .55 || !H.count) return null; let best = null, a = null; const x1 = Math.min(FW, H.box[2] + 20)
    for (let x = Math.max(0, H.box[0] - 20); x <= x1 + 16; x += 16) { const on = x <= x1 && H.shade(x, 700) > .5 && H.shade(x, 625) > .5; if (on && a === null) a = x; if (!on && a !== null) { if (!best || x - a > best.w) best = { a, w: x - a }; a = null } }
    return best && best.w > 44 ? { mid: best.a + best.w / 2 - 8, w: best.w } : null
  }
  go(a, x, { run = true, v } = {}) {                            // goes on running when the goal moves
    if (a.state !== 'ground' || a.palm || a.leaving != null) return false; const near = Math.abs(a.x - x) < (a.order ? 5 : 13); if (near) { a.order = null; return true }
    if (a.order) { a.order.x = x; a.order.run = run } else a.walk(x, { run }); a.order.slow = v ? v / (run ? a.n.run : a.n.walk) : 1; return false
  }
  crowd() {
    const { w, eye } = this, k = this.dark(), G = [], L = { x: w.toWorld(eye.x, 0).x, y: w.toWorld(0, eye.y).y }
    for (const a of this.list) { if (!a.live || a.busyWith || a.state !== 'ground') continue; const f = w.toFilm(a.x, 0).x; if (k && !(a.safe && this.nested) && Math.abs(k.mid - f) < 420 + k.w / 2) G.push(a); else if (a.home != null) { if (this.go(a, a.home, { run: !this.slow, v: this.slow })) this.fear(a, f) } else this.fear(a, f) }
    if (G.length) { G.sort((a, b) => a.x - b.x); const n = G.length, g = n < 2 ? 0 : clamp((k.w - 30) / (n - 1), this.tight, w.gather); G.forEach((a, i) => { const x = clamp(w.toWorld(k.mid + (i - (n - 1) / 2) * g, 0).x, w.minX, w.maxX); if (this.go(a, x)) this.fear(a, w.toFilm(a.x, 0).x) }) }
    for (const a of this.list) a.lookAt = eye.isOpen ? L : null  // all heads turn with the light
  }
  fear(a, f) { const d = Math.abs(f - this.eye.x), m = !this.eye.isOpen || d > 460 ? 'idle' : d > 230 ? 'idle' : 'shiver'; if (a.mode !== m && !(a.modeT > 0 && a.mode !== 'shiver' && a.mode !== 'idle')) m === 'idle' ? a.relax() : a.act(m) }

  tick(dt, film) {
    const { d, st } = this; if (d.handIn()) this.active += dt; if (this.tag) this.tag.t += film
    for (const id in this.to) { const o = st.open[id] || 0; st.open[id] = o + clamp(this.to[id] - o, -dt * 3.2, dt * 3.2) }
    this.acc += film; if (this.acc >= 1 / 18) { const q = Math.min(.12, this.acc); this.acc = 0; for (const id of this.filed) { const p = st.filed[id]; if (p) { const f = this.drawer(id), low = (this.peek[id] ?? .12) < .2, up = low && hash(Math.floor(d.time / 1.6 + hash(f.x + f.y * 3) * 7) * 31 + (f.x + f.y | 0)) > .55 && !(this.eye.isOpen && Math.hypot(f.x - this.eye.x, f.y - this.eye.y) < this.eye.r + 40); p.peek = damp(p.peek ?? 1, up ? .8 : this.peek[id] ?? .12, 6, q); p.update(q) } } if (this.list.length) this.crowd() }
    if (this.eye.isOpen) this.sound.tension(this.calm ? 0 : clamp(.18 + this.eye.heat * .8))
    // a drawer opens at a touch
    const H = d.hand; if (this.filed.size && d.filmRuns && !this.shutDrawers && H.present > .8 && H.solid) for (const id of [...this.filed]) { if (this.fresh === id) continue; const q = this.A.drawers[id], c = this.w.toFilm(q.x, q.y + 18); if ([H.pinch, H.tip].some(p => Math.abs(p.x - c.x) < 58 && Math.abs(p.y - c.y) < 62)) this.free(id) }
  }
  draw(g) {
    const T = this.tag; if (!T) return; const on = smooth(0, .22, T.t), off = T.off ? 1 - smooth(0, .3, T.t - T.off) : 1, al = on * off; if (al <= .01) { if (T.off) this.tag = null; return }
    label(g, T.x, T.y, T.text, { size: 27, maxW: 290, seed: 5, string: [T.sx, T.sy], rot: Math.sin(T.t * 7.5) * .34 * Math.exp(-T.t * 2.6) + .02, alpha: al })
  }

  // ---- filed
  drawer(id) { const q = this.A.drawers[id]; return this.w.toFilm(q.x, q.y) }
  show(id) { const p = this.drawer(id), x = clamp(p.x, 170, 1030), y = p.y + 116; this.tag = { text: TAGS[id], x, y, sx: p.x - x, sy: p.y + 44 - y, t: 0 }; this.sound.event('label', { gain: .8, pan: .6 }); return { x: (x * 2 + p.x) / 3, y: p.y + 118 } }
  untag() { if (this.tag && !this.tag.off) this.tag.off = this.tag.t }
  // he has seen somebody: '!', the hand, the collar, the drawer. False = he did not get him
  * file(a, { quick } = {}) {
    const { d, w, eye, old, sound, st } = this, pan = w.pan(a.x); a.busyWith = true; a.order = null; a.p.gait = null; eye.hunts = false; eye.zoom(132); a.p.facing = eye.x > w.toFilm(a.x, 0).x ? 1 : -1; a.act('cower'); if (!a.emo) a.emote('!', 1.2); if (!quick) sound.event('gasp', { gain: .5, pan })
    const f = this.film(a); eye.look(f.x, f.y, .3); yield quick ? .12 : .45
    old.show({ x: clamp(f.x, 60, 1140), y: Math.max(150, f.y - a.h * .5 - 170), over: true, size: 1.2, secs: quick ? .5 : .85 }); let hid = 0, last = d.time
    const lost = () => { const q = this.film(a), dt = d.time - last; last = d.time; hid = d.hand.present > .5 && d.hand.shade(q.x, q.y) > .5 ? hid + dt : 0; return hid > .4 || a.state !== 'ground' }
    if (yield * d.until(lost, quick ? .5 : .95)) { yield * this.missed(a); return false }
    const got = old.pick(a, quick ? .35 : .5); yield * got; if (old.has !== a) { yield * this.missed(a); return false }
    this.to[a.id] = 1; sound.event('drawer', { gain: .8, pan: .6 }); const p = this.drawer(a.id); eye.follow(() => ({ x: old.palm.x, y: old.palm.y + 150 }), .18); yield * old.carry(p.x, p.y + 62, quick ? .7 : 1.15)
    if (old.has !== a) { this.to[a.id] = 0; sound.event('drawer', { gain: .5, pan: .6 }); yield * this.missed(a); return false }   // somebody pulled him out of his fingers
    old.let(a); this.put(a); this.fresh = a.id; const c = this.show(a.id); eye.zoom(188); eye.look(c.x, c.y, .35); yield .35; sound.event('drop', { gain: .4, pan: .6 }); old.hide(.7)
    if (a.id === 'cat') { yield .9; this.fresh = null; this.free('cat'); yield .7 } else { yield quick ? .75 : 1.9; this.to[a.id] = .46; this.peek[a.id] = .12; sound.event('drawer', { gain: .4, pan: .6 }); if (!quick) yield .3 }
    this.untag(); this.fresh = null; return true
  }
  put(a) { a.state = 'gone'; a.by = null; a.busyWith = false; this.st.filed[a.id] = a.p; a.p.mode = 'drawer'; a.p.speed = 0; a.p.look = null; a.p.facing = -1; a.p.peek = 1; this.peek[a.id] = 1; this.filed.add(a.id); (this.d.flags.filed ||= []).includes(a.id) || this.d.flags.filed.push(a.id) }
  * missed(a) { const { old, eye } = this; a.busyWith = false; a.cool = this.d.time + 5; eye.zoom(150); if (a.state === 'ground') a.relax(); if (old.on) { old.shake(.8, .2); old.h.setGrip(true); yield .22; old.h.setGrip(false); yield .3; old.shake(.5, .3); old.hide(.8); yield .5 } }   // the fingers close on nothing
  // out of the drawer again. The first one has found something in there
  free(id, quiet) {
    if (!this.filed.has(id)) return null; const a = this.get(id), q = this.A.drawers[id], S = this.sound; this.filed.delete(id); delete this.st.filed[id]; this.to[id] = 1; S.event('drawer', { gain: .7, pan: .6 }); if (!quiet) S.event('hop', { gain: .5, pan: .6 })
    Object.assign(a, { state: 'air', x: q.x - 26, y: q.y + 34, vx: -130 - hash(q.x) * 70, vy: -330, fallFrom: 620, calm: 4, fear: 0, rot: 0, palm: null, by: null, ever: true, busyWith: false, cool: this.d.time + 6 }); a.order = null
    if (!this.sheet && !this.told && id !== 'cat') { this.sheet = a; a.p.hold = 'sheet' }
    if (this.nested && this.off?.[id] !== undefined) { a.home = this.st.spool + this.off[id]; a.safe = true; if (!this.list.includes(a)) this.list.push(a) }   // whoever climbs out runs behind the reel of thread and stays there
    this.d.bg((function * (T) { yield .9; if (!T.filed.has(id)) { T.to[id] = 0; S.event('drawer', { gain: .3, pan: .6 }) } })(this)); return a
  }
  * petition() {                                                // what was in the drawer
    const a = this.sheet; if (!a || this.told || !a.live) return; this.told = true; yield * this.d.until(() => a.state === 'ground', 3); a.order = null; a.busyWith = true; a.act('read'); a.p.facing = -1; a.p.aloud = true; yield .5
    yield * this.say(a.id, 'Some citizens liked the hand. Signed. It was in the drawer.', { still: true, pause: .5 }); a.p.aloud = false; a.p.hold = CAST[a.id].hold; a.busyWith = false; a.relax()
  }
  // whoever sits in a drawer speaks from there
  * say(id, txt, o = {}) {
    if (!this.filed.has(id)) return yield * this.d.says(id, txt, o)
    const p = this.drawer(id), a = this.peek[id], b = this.to[id]; this.peek[id] = .9; this.to[id] = .8; yield .25; yield * this.d.says(id, txt, { ...o, at: { x: p.x, y: p.y - 60 } }); if (this.filed.has(id)) { this.peek[id] = a; this.to[id] = b }
  }
  // the light goes its way. Whoever it sees is filed, but not more than `max`
  * sweep(points, { speed = 170, max = 2, secs = 22, quick } = {}) {
    const { eye, d } = this, t0 = d.time; let n = 0, got = null, i = 0; eye.on.caught = a => { got ||= a }; this.blind = false; eye.on.dark = () => { this.blind = true }
    while (i < points.length && !this.blind) {
      eye.zoom(150); const way = eye.path(points.slice(i), speed), W = eye.way; eye.hunts = true; yield () => got || this.blind || W.done || d.time - t0 > secs; void way
      const cut = W.i; if (got && !this.blind) { const a = got; got = null; if (yield * this.file(a, { quick })) n++; got = null; i += Math.max(0, cut); if (n >= max) break; continue } break
    }
    eye.hunts = false; eye.on.caught = eye.on.dark = null; return n
  }
}

// ---------------------------------------------------------------- 8.1 the table
function * table(d, T) {
  const { w, sound } = d, { st, A } = T, Y = x => T.S.lineY(x), pin = { fixed: true, grab: false, back: true }; w.cut(600, 1, 450); st.lamp = 0; st.spool = 1236
  // everything that was ever cut out
  const swing = (t, dt) => { const H = d.hand, f = w.toFilm(t.x, t.y + (t.len || 60) * .6), n = H.present > .6 && H.solid ? smooth(70, 0, H.sdf(f.x, f.y)) : 0; t.sv = (t.sv || 0) + (-22 * (t.sw || 0) - 1.7 * (t.sv || 0) - (n ? clamp(H.vx, -900, 900) * .02 * n : 0) + (t.gust || 0)) * dt; t.sw = clamp((t.sw || 0) + t.sv * dt, -.9, .9); t.opt.swing = t.sw + Math.sin(d.time * 1.25 + t.x) * .035; if (n && Math.abs(H.vx) > 160 && !(t.rang > d.time)) { t.rang = d.time + .5; sound.event('paperfall', { gain: .18, pan: w.pan(t.x) }) } }
  const X = A.pegs[0].x, arm = w.put('coat arm', X, Y(X) + 9, { ...pin, len: 70, s: 1.45, opt: { id: 'baker', bend: .34 }, think: (t, dt) => { swing(t, dt); t.rot = t.opt.swing; t.opt.bend = .34 + (t.wave ? Math.max(0, Math.sin((d.time - t.wave) * 9)) * 1.1 * clamp(1.9 - (d.time - t.wave)) : 0) } }); w.put('peg', X, Y(X), pin)
  w.put('label', X - 6, Y(X) + 106, { ...pin, opt: { text: 'BAKER,\nLEFT ARM,\nSECOND TAKE.', size: 14, w: 170, string: 16 } })
  const P = A.pegs[1], doll = T.doll = w.put('doll', P.x, P.y, { fixed: true, back: true, r: 62, cy: -86, len: 170, opt: { id: 'amsel', peg: false }, think: swing }), peg = w.put('peg', P.x, P.y, pin)
  const tag = w.put('label', P.x + 2, P.y + 188, { ...pin, drag: 2.2, grav: .16, opt: { text: 'HERR AMSEL.\nELEVEN PICTURES.\nCUT FOR TIME.', size: 14, w: 190, string: 12 } })
  A.pegs.slice(2).forEach((p, i) => T.dolls.push(w.put('doll', p.x, p.y, { ...pin, len: 130, opt: { id: p.what, turn: 0, text: 'Kleinlicht, ' + YEARS[i] }, think: (t, dt) => { swing(t, dt); if (t.go) t.opt.turn = smooth(0, 1, (d.time - t.go) / .62) } })))
  const c = A.cans[0], L = ['MAYOR, SPEECH,', 'FORTY MINUTES.'], z = Math.min(20, 170 / Math.max(...L.map(l => measure(l, 1, { font: 'hand' })))); w.layers.push({ z: 'back', draw: g => { g.save(); g.translate(c.x + 2, 656); g.rotate(-.02); L.forEach((l, i) => text(g, l, 0, -5 + i * 24, z, { align: 'center', color: '#000', font: 'hand', seed: 3 + i })); g.restore() } })
  d.black = false; yield .9

  // he switches the lamp on, and there they come over the edge
  sound.event('step', { gain: .3, pitch: .6 }); yield .7; sound.event('snap', { gain: .8, pitch: .5 }); for (const k of [.5, .1, .7, 1]) { st.lamp = k; yield .07 } sound.mood('table', 1.2); yield 1.1
  const come = (id, x, face, run) => { const a = w.add(id, -70 - (CAST[id].h > 180 ? 20 : 0), 1); a.scripted = true; a.walk(x, { run, face }); return a }
  const tilly = come('tilly', 1040, 1, true); yield 1.5; come('cat', 985, 1); yield .4; const bolt = come('constable', 556, 1); yield .7; const baker = come('baker', 640, 1); yield 1; come('professor', 890, 1); yield 1.1; const wick = come('lamplighter', 1150, 1); wick.order.slow = 1.3; wick.order.then = a => { a.act('lookup', 30); a.emote('heart', 2) }; yield .9; const jasper = come('fiddler', 432, 1), widow = come('widow', 300, 1); widow.p.open = 0
  yield * d.until(() => !tilly.busy, 5); tilly.act('lookup', 3); w.look(620, 1.22, 470, .7); yield * d.until(() => !baker.busy, 14)
  baker.lookAt = { x: X, y: 300 }; baker.act('lookup'); bolt.lookAt = baker.lookAt; yield 1
  const by = half => () => { const f = w.toFilm(baker.x, baker.y - baker.h); return { x: Math.min(f.x, w.toFilm(P.x - 98, 0).x - half), y: f.y - 16 } }   // never over the label next to it
  yield * d.says('baker', 'That is my arm.', { still: true, at: by(170) }); bolt.lookAt = { x: baker.x, y: 640 }; yield * d.says('constable', 'You have both.'); baker.lookAt = { x: baker.x + 40, y: 700 }; yield .8; baker.lookAt = { x: X, y: 300 }; yield * d.says('baker', 'The other one\nwas better.', { still: true, pause: .2, at: by(156) })
  arm.wave = d.time; sound.event('paperfall', { gain: .2 }); baker.act('wave', 1.6); yield 1.9; baker.lookAt = bolt.lookAt = null; baker.relax()
  // somebody important, and his speech
  jasper.walk(520); widow.walk(560); const mayor = come('mayor', 336, -1); w.look(450, 1.36, 520, .9); yield * d.until(() => !mayor.busy, 9); mayor.lookAt = { x: 200, y: 660 }; yield 1.7
  yield * d.says('mayor', 'It was forty-five.', { still: true }); mayor.lookAt = null; yield .5; mayor.walk(430, { face: 1 })

  // Herr Amsel
  baker.walk(560, { face: 1 }); bolt.walk(478, { face: 1 }); w.look(742, 1.45, 480, .8); widow.walk(694, { face: 1 }); yield 1.4; tilly.walk(930, { face: -1 }); w.get('professor').walk(1000, { face: -1 })
  yield * d.until(() => !widow.busy, 9); widow.lookAt = { x: P.x, y: P.y + 30 }; sound.mood('silence', 2.4); for (const a of T.here(['widow'])) { if (a.id !== 'cat') a.relax(); a.lookAt = { x: widow.x, y: 640 } } yield 3.4
  yield * d.says('widow', 'That is my husband.', { still: true, pause: 1 })
  let amsel = null, down = false; const stand = (x, y) => { const s = doll.opt.swing || 0; doll.live = false; peg.think = t => { t.opt.open = Math.max(0, 1 - (d.time - t.o) * 3) }; peg.o = d.time; tag.fixed = false; tag.vy = 20; tag.think = t => { t.rot = Math.sin(d.time * 3) * .3 * (t.y < GROUND - 70 ? 1 : 0); if (t.y > GROUND - 62) { t.fixed = true; t.alpha = Math.max(0, t.alpha - .03); if (!t.alpha) t.live = false } }; sound.event('peg', { gain: .9 }); amsel = w.add('amsel', x, -1, { y }); amsel.rot = s; amsel.scripted = true; amsel.minds = false; amsel.ever = true; amsel.p.open = 0; return amsel }
  w.on.grab = b => { if (b === doll) { const p = w.toWorld(d.hand.pinch.x, d.hand.pinch.y); stand(p.x, p.y + 150); w.held = amsel; amsel.state = 'held' } }
  const paper = { z: 'back', draw() {}, tick() { if (amsel?.state === 'air') { amsel.vy = Math.min(amsel.vy, 190); amsel.vx = clamp(amsel.vx, -160, 160); amsel.fallFrom = amsel.y - 60 } if (amsel?.state === 'ground' && !amsel.palm) down = true } }; w.layers.push(paper)
  const at = () => w.toFilm(P.x, P.y + 40), spot = () => w.toFilm(widow.x + 100, 660)
  yield * d.attempt({ id: 'amsel', kind: 'grab', at, say: { now: true, mouse: 'Take him down. Gently.' }, fn: () => amsel, secs: 24, ghost: () => { const a = at(), b = spot(); return { pose: 'open', path: [[a.x + 60, a.y + 190], [a.x, a.y], [a.x, a.y, 1], [b.x, b.y - 130, 1]], secs: 2.8 } },
    alone: function * () { let t0 = d.time; peg.opt.open = 1; sound.event('peg', { gain: .9 }); doll.grab = false; doll.think = null; doll.fixed = false; doll.ghost = true; doll.grav = .05; doll.drag = .6; const x0 = doll.x; doll.think = t => { const q = d.time - t0; t.x = x0 + Math.sin(q * 2.3) * 26 * smooth(0, 1, q); t.opt.swing = Math.cos(q * 2.3) * .2 * smooth(0, 1, q); t.vy = Math.min(t.vy, 150) }; yield * d.until(() => doll.y + 176 >= GROUND, 6); if (!amsel) stand(doll.x, GROUND) } })
  if (!down) yield * d.attempt({ id: 'amsel', kind: 'drop', at: spot, say: null, fn: () => down, secs: 16, alone: function * () { if (w.held === amsel) w.release(); yield * d.until(() => down, 5); if (!down) { amsel.palm = null; amsel.y = GROUND; amsel.state = 'ground' } } })
  w.on.grab = null; amsel.locked = widow.locked = true; amsel.order = null; amsel.relax(); amsel.walk(widow.x + 96, { face: -1 }); yield * d.until(() => !amsel.busy, 12); amsel.p.facing = -1; widow.p.facing = 1; amsel.lookAt = { x: widow.x, y: 640 }; widow.lookAt = { x: amsel.x, y: 610 }
  w.look(738, 1.75, 545, .5); yield 2.2; jasper.walk(596, { face: 1 }); yield * d.until(() => !jasper.busy, 6); jasper.p.hold = 'hat'; jasper.lookAt = { x: amsel.x, y: 620 }; yield 1.2
  yield * d.says('fiddler', 'I was only keeping his place.', { still: true, pause: 1.6, at: () => { const f = w.toFilm(jasper.x, jasper.y - jasper.h); return { x: f.x + 92, y: f.y } } })
  // they say nothing
  widow.p.hold = 'umbrella'; sound.event('umbrella', { gain: .8 }); d.bg(T.tween(widow.p, 'open', 1, 1.1)); yield 1.15; sound.event('umbrella', { gain: .8, pitch: .92 }); d.bg(T.tween(amsel.p, 'open', 1, 1.1)); yield .5; sound.theme('widow', 'soft'); sound.theme('amsel', 'soft'); d.photo('amsel', 1.4); yield 4.6
  w.layers = w.layers.filter(l => l !== paper); widow.locked = amsel.locked = false; jasper.p.hold = 'violin'; jasper.lookAt = null
}

// ---------------------------------------------------------------- 8.2 the line goes on
function * thirteen(d, T) {
  const { w, sound } = d, D = T.dolls, id = q => w.get(q), tilly = id('tilly'), prof = id('professor'), baker = id('baker'); for (const a of T.here()) a.lookAt = null
  tilly.walk(906, { face: 1 }); prof.walk(850, { face: 1 }); baker.walk(790, { face: 1 }); w.look(1010, 1.84, 458, .8); yield * d.until(() => !tilly.busy, 4); tilly.lookAt = { x: D[0].x, y: D[0].y + 40 }; tilly.act('lookup', 9); yield 1.1; tilly.emote('!', 1.4); yield 1.5
  // and again, a little taller, and again. Every one of them has a note
  tilly.lookAt = null; for (let i = 0; i < 13; i++) { if (i) { tilly.walk(D[i].x - 8); yield * d.until(() => !tilly.busy, 1.4) } D[i].gust = .8; sound.note('tilly', i, { gain: .8, pan: w.pan(D[i].x) }); w.look(clamp(D[i].x + 40, 1010, 1440), 1.84 - i * .008, 458, 1.3); if (i === 1) { id('constable').walk(1050, { face: 1 }); id('mayor').walk(1112, { face: 1 }); id('cat').walk(1450, { face: 1 }) } if (i === 4) { id('lamplighter').walk(1384, { face: -1 }); id('fiddler').walk(1350, { face: 1 }) } yield i < 3 ? .5 : .16; D[i].gust = 0 }
  tilly.walk(1536, { face: 1 }); tilly.lookAt = { x: D[12].x, y: D[12].y + 40 }; yield 1.4
  // the wind turns them round
  w.look(996, 1.98, 446, 1.5); prof.walk(D[0].x - 26, { face: 1 }); sound.loop('wind', .42); yield 1.2; D.forEach((t, i) => { t.go = d.time + i * .16; d.bg((function * () { yield i * .16; t.gust = 4; sound.event('paperfall', { gain: .3, pan: w.pan(t.x) }); yield .22; t.gust = 0 })()) }); yield 2; sound.loop('wind', .12)
  prof.lookAt = { x: D[0].x + 10, y: D[0].y + 90 }; yield .6
  for (let i = 0; i < 3; i++) { if (i) { prof.walk(D[i].x - 26, { face: 1 }); yield * d.until(() => !prof.busy, 2) } prof.lookAt = { x: D[i].x + 10, y: D[i].y + 95 }; prof.p.aloud = true; yield * d.says('professor', `Kleinlicht, ${YEARS[i]}.`, { still: true, min: 1.5, pause: .1 }) }
  yield .5; baker.walk(D[1].x - 74, { face: 1 }); yield * d.until(() => !baker.busy, 4); baker.lookAt = { x: D[1].x, y: D[1].y + 90 }; yield * d.says('baker', 'That is the town.', { still: true, pause: .5 }); prof.p.facing = -1; prof.lookAt = null; yield .7; yield * d.says('professor', 'The town does not have birthdays.', { still: true, pause: .3 })
  // nobody says anything
  sound.loop('wind', .2); prof.p.facing = 1; prof.lookAt = { x: 1400, y: 300 }; w.look(1500, 1.72, 468, .42); yield 5.4; tilly.lookAt = { x: D[12].x, y: D[12].y + 36 }; tilly.act('lookup', 99); sound.note('tilly', 13, { gain: .9 }); yield 2.2; tilly.relax(); tilly.p.gait = 'tiptoe'; yield 1.9; tilly.p.gait = null; tilly.act('lookup', 9); yield 1.6; sound.loop('wind', 0)
}

// ---------------------------------------------------------------- 8.3 the round light
function * hunted(d, T) {
  const { w, sound, hand } = d, { st, eye, old } = T, id = q => w.get(q), tilly = id('tilly'), amsel = id('amsel'), X = f => w.toWorld(f, 0).x
  // steps. A chair
  for (let i = 0; i < 6; i++) { sound.event('step', { gain: .22 + i * .13, pitch: .52, pan: .7 - i * .05 }); if (i === 1) { sound.mood('silence', .5); for (const a of T.here()) { a.order = null; a.relax(); a.lookAt = { x: 2300, y: 200 }; a.p.facing = 1; if (a.p.open > .1) d.bg(T.tween(a.p, 'open', 0, .4)) } sound.event('umbrella', { gain: .3, pitch: .8 }); w.look(CAM, 1, 450, 1.1) } yield .62 }
  sound.event('creak', { gain: 1, pitch: .7, pan: .4 }); d.bg(T.tween(st, 'chair', 1, 1)); yield 1.5; w.cut(CAM, 1, 450)
  T.active = 0; d.bg(T.tween(st, 'lamp', .5, 1.6)); eye.open(1.6, { x: 1400, y: 330 }); sound.mood('search', .8); const all = T.here(); for (const a of all) { a.minds = false; a.z = hash(a.x) * .5 } yield 1.2
  eye.path([[1150, 330], [1010, 500, .3], [1110, 420]], 150); sound.event('eye', { gain: .8, pan: .5 }); yield 1.5
  const row = { tilly: 1560, cat: 1500, lamplighter: 1330, fiddler: 1256, constable: 1424, mayor: 1180, baker: 1096, professor: 1376, widow: 1010, amsel: 1106 }; for (const a of all) if (a.id !== 'widow' && a.id !== 'amsel') a.walk(row[a.id], { face: 1, run: Math.abs(a.x - row[a.id]) > 220 })
  yield * d.says('tilly', 'The round light. It closes on me.'); yield * d.says('mayor', 'Reel three was mine.', { pause: .5 })
  const C = T.drawer('constable'); eye.look(C.x + 10, C.y + 30, .8); yield .7; T.to.constable = 1; sound.event('drawer', { gain: 1, pan: .6 }); yield 1.2
  yield * d.card('angry', 'IN A DRAWER NOTHING HAPPENS TO ANYBODY.', { loose: false }); yield .4

  // the law steps forward, everybody else runs
  const bolt = id('constable'), baker = id('baker'), wick = id('lamplighter'), off = { tilly: 84, mayor: 8, professor: -30, fiddler: 40, cat: 66, widow: -66 }, behind = (q = Object.keys(off)) => q.map(id).filter(a => a?.live)
  const nest = (at = st.spool) => { for (const a of T.list) if (off[a.id] !== undefined) a.home = at + off[a.id] }; off.constable = -48; off.baker = -12; off.lamplighter = 58; T.off = off
  bolt.walk(1690, { face: 1 }); bolt.order.slow = 1.5; bolt.lookAt = null; T.calm = false; T.nested = true; yield .5; T.list = behind(['tilly', 'mayor', 'professor', 'fiddler', 'cat', 'widow']); T.list.push(baker, wick); nest(); baker.home = 1452; wick.home = 1512; if (amsel) { amsel.p.open = 0; amsel.walk(1402, { face: 1 }); amsel.order.slow = 2; amsel.safe = true }
  for (const a of T.list) a.safe = true; eye.path([[1000, 560], [760, 630]], 190); yield * d.until(() => !bolt.busy, 7); bolt.act('wave', 9); bolt.safe = false; bolt.cool = 0
  yield * T.sweep([[752, 640, 1.4], [700, 640, 1], [752, 640, 4]], { speed: 120, max: 1, secs: 9 }); if (!T.filed.has('constable')) { bolt.home = st.spool + off.constable; T.list.push(bolt); bolt.safe = true } T.to.constable = T.filed.has('constable') ? .46 : 0
  eye.zoom(150); eye.path([[1090, 420], [1010, 330], [1090, 400], [1010, 380]], 70)
  yield * d.says('tilly', 'Hand. Make it dark. Get them under it.', { loud: true, pause: .1 })

  // round one: two people, one pass
  const two = [baker, wick]; for (const a of two) { a.safe = false; a.cool = 0 } const mid = L => { const q = L.filter(a => a.live && !T.filed.has(a.id)); return { x: q.length ? q.reduce((s, a) => s + w.toFilm(a.x, 0).x, 0) / q.length : 560, y: 620 } }
  const pass = function * (gen) { let done = false; d.bg((function * () { yield * gen; done = true })()); return () => done }
  const one = yield * pass((function * () { yield * d.until(() => hand.present > .6 && T.dark() && two.every(a => !a.order), 3.6); yield .5; const m = () => clamp(mid(two).x + 10, 200, 1040); yield * T.sweep([[900, 600], [m, 640, () => two.some(a => a.live && !T.filed.has(a.id)) ? 1.7 : .2], [330, 630, .7], [230, 470]], { speed: 165, max: 2 }) })())
  yield * d.attempt({ id: 'hide', kind: 'hide', at: () => mid(two), say: null, fn: one, secs: 40, alone: function * () { yield * d.until(one, 15) }, more: { scale: 1, n: 2 } })
  yield * T.relief(two.filter(a => a.live)); for (const a of two) { a.safe = true; a.home = st.spool + off[a.id] }
  eye.path([[700, 300], [1080, 280], [1400, 240]], 230); T.calm = true; yield 1.8
  if (T.filed.size || T.sheet && !T.told) { const q = [...T.filed]; yield * d.until(() => T.sheet, 2.4); if (!T.sheet && q.length) T.free(q[0]); yield * T.petition(); for (const n of [...T.filed]) { if (T.idle()) break; T.free(n); yield .7 } } T.sheet && T.list.push(T.sheet); T.join(off); nest(); yield 1.6

  // round two: he moves the furniture
  const roll = function * (to, secs, ease) { d.bg((function * () { for (let i = 0; i < secs / .5; i++) { sound.event('creak', { gain: .16, pitch: .8 + (i % 2) * .1, pan: w.pan(st.spool) }); yield .5 } })()); yield * T.tween(st, 'spool', to, secs, ease) }
  T.calm = false; eye.path([[1150, 300], [900, 330]], 170); yield * old.show({ x: w.toFilm(st.spool, 0).x + 20, y: 400, over: true, size: 1.35, secs: 1.3 }); old.follow(() => ({ x: w.toFilm(st.spool, 0).x + 20, y: 396 })); yield .3
  T.slow = 88; for (const a of T.list) a.p.gait = 'tiptoe'; const keep = d.bg((function * () { yield () => { nest(); return false } })()); eye.follow(() => ({ x: w.toFilm(st.spool, 0).x + 40, y: 470 }), .6); yield * roll(1600, 4.8); yield 1.1
  d.bgs = d.bgs.filter(b => b !== keep); T.slow = 0; T.list.forEach(a => { a.home = clamp(a.x, 1500, 1720) }); { const q = T.list.filter(a => a.live).sort((a, b) => a.x - b.x); q.forEach((a, i) => { a.home = 1610 + (i - (q.length - 1) / 2) * 30 }) }
  sound.event('whistle', { gain: .2, pitch: .7 }); old.hide(1); yield * roll(SPOOL, 1.25, q => q * q * (2.2 - 1.2 * q)); sound.event('drop', { gain: .8, pan: -.8 }); for (const a of T.list) { a.p.gait = null; a.order = null; a.act('cower', 1.4) } yield 1.3
  const G = T.list.filter(a => a.live && a !== tilly); T.nested = false; for (const a of G) { a.safe = false; a.cool = d.time + (T.idle() ? 1 : 4.2) } tilly.safe = false; tilly.cool = d.time + 60; w.gather = 44; T.tight = 40; eye.zoom(116); eye.look(700, 610, 1); yield .9; for (const a of G) a.emote('!', 1.3); sound.event('gasp', { gain: .6 }); T.list.forEach((a, i) => { a.home = 1600 + (i - (T.list.length - 1) / 2) * 44 }); yield .5
  const more = yield * pass((function * () { d.bg((function * () { yield 8; T.tight = 27 })()); const c = () => clamp(mid(G).x, 200, 1000), R = []; eye.sure = eye.t + 5; for (let i = 0; i < 6; i++) R.push([() => clamp(c() + (i % 2 ? -230 : 230), 80, 1120), 640, .3], [c, 630, .9]); yield * T.sweep(R, { speed: 150, max: 2, secs: 17 }) })())
  d.bg((function * () { yield * d.says('tilly', 'Bigger!', { loud: true }); yield 5.5; if (!T.blind && !more() && hand.scale < 1.9 && !T.idle()) yield * d.says('tilly', 'Bigger!', { loud: true }) })())
  yield * d.attempt({ id: 'near', kind: 'hide', at: () => mid(G), say: null, fn: more, secs: 45, alone: function * () { yield * d.until(more, 20) }, more: { scale: 2.6, n: G.length } })
  if (T.blind) {                                                // he sees only darkness. So it must be the glass
    eye.hold(); yield .15; yield * eye.blink(2, .26); const far = hand.palm.x > 600 ? 230 : 960; eye.zoom(165); yield .2; yield * eye.look(far, 330, 1.1); yield .3; yield * eye.blink(1, .26); yield .3; yield * eye.wipe(2.1); yield .3; yield * eye.blink(2, .22); yield .7 }
  eye.zoom(150); eye.path([[1060, 330], [1400, 250]], 210); yield * T.relief(G.filter(a => a.live), T.blind); d.on?.depth?.(.06); T.calm = true
  if (!T.idle()) for (const n of [...T.filed]) { T.free(n); yield .6 } if (T.sheet) yield * T.petition(); T.join(off); T.list.forEach((a, i) => { a.home = 1610 + (i - (T.list.length - 1) / 2) * 46; a.safe = false }); yield 2.6

  // round three: he never shouted at the rabbit
  d.learn('wolf', 'bird', 'rabbit'); d.figures = ['open', 'wolf', 'bird', 'rabbit']; const prof = id('professor'); prof.act?.('talk', 1.5)
  yield * T.say('professor', 'He never shouted at the rabbit.', { pause: .2 }); yield * T.across(off)
}
Object.assign(Table.prototype, {
  // they come nearer, one after the other, and stand in a row behind Tilly
  row: ['baker', 'cat', 'constable', 'mayor', 'professor', 'fiddler', 'widow', 'amsel', 'lamplighter'],
  * gather() { const t0 = this.d.time; for (;;) { let n = 0; this.row.map(id => this.get(id)).filter(a => a?.live).forEach((a, i) => { const x = STAGE - 134 - i * 50; if (Math.abs(a.x - x) < 8) return; n++; if (a.state === 'ground' && !a.busy && !a.palm && this.d.time - t0 > i * .3) { a.p.gait = null; a.relax(); a.walk(x, { face: 1 }); a.order.slow = 1.3 } }); if (!n || this.d.time - t0 > 24) return; yield .4 } },
  join(off) { for (const a of this.here(['amsel'])) if (off[a.id] !== undefined && !this.list.includes(a)) { a.safe = true; this.list.push(a) } this.list = [...new Set(this.list)].filter(a => a.live) },
  // the light has gone by. They breathe out, and one of them laughs
  * relief(L, loud) { this.calm = true; yield .5; for (const a of L) { a.relax(); a.like(.04) } if (L.length) { this.sound.event('laugh', { gain: loud ? .5 : .28, pan: this.w.pan(L[0].x) }); L[0].act('cheer', .9); yield .5; if (loud) for (const a of L.slice(1)) { a.act('cheer', 1); yield .07 } } },
  // an animal on the wall, and he forgets everybody. Behind his back they tiptoe over the table
  * across(off) {
    const T = this, { d, w, eye, sound, old } = T, H = d.hand, fig = () => H.present > .7 && H.scale < 2.4 && ANIMAL.has(H.pose), L = T.list.filter(a => a.live), hen = T.get('amsel'); if (hen?.live) { hen.safe = true; L.push(hen) } T.list = []; T.calm = false
    L.sort((a, b) => a.x - b.x).forEach((a, i) => { a.goal = SPOOL - 74 + i * 17; a.at0 = i * .45; a.cool = d.time + 7 }); let seen = 0, none = 0, last = d.time, gone = 0, free = 0, back = null; const over = () => L.every(a => !a.live || Math.abs(a.x - a.goal) < 30)
    eye.path([[1120, 300], [930, 330, .4], [1080, 430], [960, 250, .4], [1120, 360], [900, 300, .5], [1090, 420], [980, 280]], 105)
    const step = () => {
      const dt = d.time - last; last = d.time; if (d.cardNow) return false; const on = fig()
      if (on) { if (!seen) { sound.event('eye', { gain: 1 }); eye.zoom(205); d.photo('eye', 2.2); sound.mood('curious', 1) } if (back !== false) { back = false; eye.hunts = false; eye.follow(() => ({ x: H.palm.x + (H.pose === 'bird' ? Math.sin(d.time * 7) * 26 : 0), y: H.palm.y - 20 + (H.pose === 'bird' ? Math.cos(d.time * 5) * 18 : 0) }), .4) } seen += dt; none = 0; gone += dt; T.calm = true; eye.zoom(seen < .7 ? 205 : Math.hypot(H.vx, H.vy) > 260 ? 172 : 138) }
      else { none += dt; if (seen && none > .9 && back === false) { back = true; T.calm = false; const m = L.find(a => a.live && Math.abs(a.x - a.goal) > 60), f = m ? w.toFilm(m.x, 0).x : 500; eye.path([[eye.x, eye.y - 40, .5], [clamp(f + 260, 200, 1100), 480, .8], [f, 620]], 130) } }
      const far = eye.isOpen, go = on || seen && none < 2.4
      for (const a of L) { if (!a.live || a.busyWith || a.state !== 'ground') continue; const f = w.toFilm(a.x, 0).x, lit = far && Math.hypot(f - eye.x, 660 - eye.y) < eye.r + 26; a.lookAt = null
        if (lit || !go || gone < a.at0) { if (a.order) { a.order = null; a.p.gait = null; a.act(lit ? 'idle' : 'shiver', 1) } continue }   // whoever stands in the light is a cut out figure and has always been standing there
        a.p.gait = 'tiptoe'; if (T.go(a, a.goal, { run: false, v: Math.max(74, a.n.walk * .95) })) { a.p.gait = null; a.p.facing = 1 } }
      free += dt; return over() || none > (T.idle() ? 5 : 15) || free > 44
    }
    const did = yield * d.attempt({ id: 'figure', kind: 'figure', at: () => ({ x: 620, y: 330 }), say: null, fn: step, secs: 60, alone: function * () {}, more: { pose: 'bird' } }); void did
    for (const a of L) { a.p.gait = null; a.order = null }
    if (!over() && T.idle()) yield * T.everybody(L)
    else if (!over()) {                                         // he finds one or two, and while he looks for the drawer the others get away
      for (const a of L) if (a.live && Math.abs(a.x - a.goal) > 40 && a.id !== 'amsel' && a.id !== 'tilly') a.cool = 0; else a.cool = d.time + 99; const m = L.filter(a => a.live && !(a.cool > d.time)); const x = m.length ? w.toFilm(m[0].x, 0).x : 500; d.bg((function * () { yield 1.5; yield () => { for (const a of L) if (a.live && !a.busyWith && !eye.hunts) T.go(a, a.goal, { run: true }); return over() } })()); yield * T.sweep([[x + 120, 600], [x, 630, 2], [x + 160, 630]], { max: 1, secs: 9 }); yield * d.until(over, 6)
    }
    if (over() && fig()) { sound.event('laugh', { gain: .3, pan: -.7 }); const t0 = d.time; yield () => { if (fig()) eye.follow(() => ({ x: H.palm.x, y: H.palm.y - 20 }), .4); return d.time - t0 > 2.6 } }   // a little longer, because it is so nice
    d.figures = ['open']; T.list = []; eye.hunts = false; sound.mood('search', 1.5); T.calm = true; yield .3; void old
  },
  // nobody holds a hand over them: he files them one after the other, all but one
  * everybody(L) {
    const { d, w, eye, sound, old } = this; this.shutDrawers = true; let n = 0; for (const a of L.filter(a => a.live && a.id !== 'tilly' && a.id !== 'amsel').sort((a, b) => (a.id === 'cat') - (b.id === 'cat') || b.x - a.x)) { yield * this.file(a, { quick: true }); n++ }
    const hen = this.get('amsel'); if (hen?.live) { hen.order = null; hen.relax(); hen.p.gait = null; const q = this.film(hen); eye.zoom(150); yield * eye.look(q.x, q.y, .9); yield 1.3 }   // he hangs around here since eleven pictures, he belongs to the table
    const t = this.get('tilly'); t.p.gait = null; t.relax(); t.p.facing = 1; const f = this.film(t); eye.zoom(150); yield * eye.look(f.x, f.y, 1.2); t.emote('!'); old.show({ x: f.x + 30, y: 330, over: true, size: 1.2, secs: 1 }); yield 1.3
    this.to.tilly = 1; sound.event('drawer', { gain: 1, pan: .7 }); const c = this.show('tilly'); eye.zoom(188); yield * eye.look(c.x, c.y, 1.1); yield 2.6; this.untag(); this.to.tilly = 0; sound.event('drawer', { gain: .5, pan: .7 }); old.hide(1.4); eye.zoom(150); yield .8; void w; void d; void n
  },
})

// ---------------------------------------------------------------- 8.4 let him look
function * look(d, T) {
  const { w, sound, hand } = d, { st, eye, old } = T, t = w.get('tilly'), at = k => T.film(t, k); T.calm = true; T.list = []; t.locked = true; t.safe = true; t.lookAt = null; t.p.gait = null; t.minds = false; T.shutDrawers = false
  eye.zoom(150); eye.path([[600, 560], [820, 600, .5], [560, 640, .5], [w.toFilm(STAGE, 0).x, 655]], 130); const rest = T.here(['tilly']); for (const a of rest) { a.minds = false; a.lookAt = null; a.relax() } yield 1.7
  // she goes by herself
  sound.mood('silence', 2.5); if (t.x < STAGE - 200) t.walk(STAGE - 190); let k = 0, last = d.time, said = false; const amsel = w.get('amsel')
  let times = 0; const covered = () => { const dt = d.time - last; last = d.time; const f = at(.55); if (t.x < SPOOL + 170) return false; k = hand.present > .6 && hand.shade(f.x, f.y) > .5 ? k + dt : Math.max(0, k - dt); return k > .35 }
  const away = () => { const f = at(.5), x = hand.palm.x - d.off.x; return hand.present > .4 && Math.abs(x - f.x) < 330 ? { x: (Math.sign(x - f.x) || 1) * 48, y: 0 } : null }
  const aside = function * () { k = 0; t.order = null; if (++times > 2) d.handDark = .3; const s = Math.sign(hand.palm.x - at().x) || 1; t.p.facing = s; if (!said) { said = true; t.act('push', 1.7); yield .5; d.magnet = away; sound.event('creak', { gain: .5, pan: w.pan(t.x) }); yield 1.1; t.relax(); yield * d.says('tilly', 'No. Let him look.', { still: true }) } else { t.lookAt = w.toWorld(hand.palm.x, hand.palm.y); d.magnet = away; for (let i = 0; i < 4; i++) { t.p.facing *= -1; yield .17 } t.lookAt = null; yield .4 } t.p.facing = 1 }
  const walk = function * (x) { for (;;) { if (Math.abs(t.x - x) > 6) t.walk(x, { face: 1 }); last = d.time; yield () => !t.busy || covered(); if (!t.busy) return; yield * aside() } }
  d.bg((function * () { yield 1.2; for (let i = 0; i < 26 && t.busy; i++) { sound.event('step', { gain: .13, pitch: 1.25, pan: w.pan(t.x) }); yield .42 } })())
  if (amsel?.live) { amsel.p.gait = null; amsel.walk(STAGE - 250, { run: Math.abs(amsel.x - STAGE + 250) > 160, face: 1 }) }
  yield * walk(STAGE - 190); if (!said) {                       // nobody covers her, so Herr Amsel does. He knows this light, and he has an umbrella
    said = true; if (amsel?.live) { yield * d.until(() => !amsel.busy, 5); sound.event('umbrella', { gain: .6, pan: w.pan(amsel.x) }); d.bg(T.tween(amsel.p, 'open', 1, .7)); yield 1.2 }
    t.p.facing = -1; yield .4; if (amsel?.live) { t.act('push', 1); yield .45; sound.event('umbrella', { gain: .4, pitch: .85, pan: w.pan(amsel.x) }); d.bg(T.tween(amsel.p, 'open', 0, .6)); yield .6; t.relax() } yield * d.says('tilly', 'No. Let him look.', { still: true }); if (amsel?.live) amsel.walk(STAGE - 330, { face: 1 }) } t.p.facing = 1; yield .3; yield * walk(STAGE); eye.look(w.toFilm(STAGE, 0).x, 655, .8); eye.zoom(182); if (!d.magnet) d.magnet = away; d.bg((function * () { let q = 0; for (let i = 0; i < 60 && !d.cardNow; i++) { const f = at(.55); q = hand.present > .6 && hand.shade(f.x, f.y) > .5 ? q + 1 : 0; if (q > 2) d.handDark = .3; yield .25 } })())   // whoever goes on covering her gets a pale hand: the scissors have to be seen
  const watchAll = p => { for (const a of T.here(['tilly'])) a.lookAt = p }; watchAll({ x: STAGE, y: 660 }); yield 2
  // the scissors stand up. They open above her. They stay open
  st.at = STAGE; st.side = 1; for (const a of T.here(['tilly'])) a.act(a.id === 'mayor' || a.id === 'widow' ? 'shiver' : 'cower'); sound.event('scissorsup', { gain: 1 }); watchAll({ x: STAGE, y: 200 }); t.lookAt = { x: STAGE + 60, y: 300 }; yield * T.tween(st, 'scissors', 1 / 3, 3.2); sound.event('creak', { gain: .6, pitch: 1.3 }); yield * T.tween(st, 'scissors', 2 / 3, 2.1); t.act('lookup', 9); yield 3.6
  // and then they are laid down beside her, very carefully
  d.bg((function * () { yield 3; sound.event('scissorsdown', { gain: .8, pan: .4 }) })()); yield * T.tween(st, 'scissors', 1, 3.7); for (const a of T.here(['tilly'])) { a.relax(); a.lookAt = { x: STAGE, y: 660 } } t.relax(); t.lookAt = null; yield 1.5
  // I AM NOT HERE
  d.magnet = null; d.handDark = 1; if (d.by !== 'real' && hand.pose !== 'open') hand.setPose('open');   // an animal cannot pinch, and nobody would tell him
  const F = w.toFilm(STAGE, 0).x; eye.zoom(238); eye.look(F, 610, 1.4); let wait = true
  d.bg((function * () { yield 1.2; const L = d.cardNow?.sheet; const word = () => { const p = L?.at('NOT'); return p && w.toWorld(p.x, p.y) }; t.lookAt = word(); yield 3.6; while (wait && L && !L.gone) { const h = w.toWorld(hand.palm.x, hand.palm.y); t.lookAt = hand.present > .4 ? h : { x: STAGE - 200, y: 900 }; t.p.facing = t.lookAt.x < t.x ? -1 : 1; yield 1.5; if (!wait) break; const q = word(); t.lookAt = q; if (q) t.p.facing = q.x < t.x - 4 ? -1 : 1; t.act('point', 1.3); yield 2.3 } })())
  yield * d.strike('I AM NOT HERE.', 'NOT', { over: true, small: true, x: F, y: 588, size: 46, say: null, ghost: () => null, secs: T.idle() ? 14 : 21, keep: true, gain: .3, pause: .6, alone: function * () {   // she can just reach it
    wait = false; const c = d.cardNow, L = c.sheet, p = L.at('NOT'); if (!p) return; const q = w.toWorld(p.x, p.y); t.lookAt = q; t.walk(q.x - 12, { face: 1 }); yield * d.until(() => !t.busy, 2); for (let i = 0; i < 2; i++) { t.act('cheer', .5); sound.event('hop', { gain: .3 }); yield .75 } t.act('cheer', 1.6); yield .25; c.auto = true; L.grab(p.x, p.y + 6); const t0 = d.time; yield () => { const u = clamp((d.time - t0) / 1.1); L.drag(p.x + 14 * u, p.y + 6 + 150 * u * u); return L.gone || L.off > 0 || u >= 1 }; if (!L.off) L.fall('NOT'); L.drop(); t.act('land', .4); yield * d.until(() => L.gone, 4); c.auto = false } })
  wait = false; t.relax(); t.lookAt = null; sound.theme('tilly', 'soft'); yield 1.5
  for (const n of [...T.filed]) { const a = T.free(n, true); if (a) { a.p.hold = CAST[n].hold; a.minds = false } yield .32 } T.sheet && (T.sheet.p.hold = CAST[T.sheet.id].hold); d.bg(T.gather())   // whoever is still filed comes out by himself, and they all come nearer
  // a hand comes down out of the dark
  yield 1.6; const c = d.cardNow; if (c?.sheet) { const L = c.sheet, paint = L.draw.bind(L); let al = 1; const t1 = d.time; L.draw = g => { al = 1 - clamp((d.time - t1) / 1.1); if (al <= 0) return; g.save(); g.globalAlpha = al; paint(g); g.restore() }; yield 1.2; if (d.cardNow === c) d.cardNow = null }
  sound.mood('silence', 1); eye.zoom(400); eye.look(F, 520, 3); eye.out = .34; old.shake(.75, .1); const his = old.show({ x: F - 66, y: 268, over: true, size: 1.35, pose: 'open', flip: 1, secs: 3.6 }); yield 1.2; const P = () => w.toWorld(old.palm.x, old.palm.y + 60); for (const a of T.here(['tilly'])) { a.lookAt = P(); if (!a.busy) a.act('lookup', 9) } yield * his; yield .6; t.p.facing = 1; t.lookAt = P(); t.act('lookup', 30); yield 1.5
  yield * d.says('tilly', 'Papa. The sky has fingers.', { still: true, min: 2.8, pause: 1.3 }); yield * T.say('baker', 'I always thought she meant me.', { still: true, pause: 1.4 })
}

// ---------------------------------------------------------------- 8.5 one voice
const PACE = 10                                                 // letters per second, on the card and below it
function * voice(d, T) {
  const { w, sound, hand } = d, { st, eye, old } = T, t = w.get('tilly'), F = w.toFilm(STAGE, 0).x, L = T.here(['tilly']); L.forEach(a => { a.z = 0 })
  // his pencil. It writes where the whispers stand: `n` letters are there, and the hand waits at the end of the line
  const pen = { on: false, k: 0, x: 0, txt: '', t0: -9 }, span = q => measure(q, 42, { font: 'hand' }), write = txt => { txt = tr(txt); pen.txt = txt; pen.t0 = d.time; d.whisper(txt, { reveal: PACE }) }
  const hear = function * (txt, stay = 1.6) { write(txt); yield tr(txt).length / PACE + stay; d.whisper(null); yield .55 }
  const spot = () => { const n = clamp((d.time - pen.t0) * PACE, 0, pen.txt.length), busy = n < pen.txt.length, x = Math.max(792, 612 - span(pen.txt) / 2 + span(pen.txt.slice(0, Math.floor(n)))), T0 = d.time; pen.x = damp(pen.x || x, x, 9, 1 / 60); return { x: pen.x + (busy ? Math.sin(T0 * 31) * 5 : 0), y: 846 + (busy ? Math.sin(T0 * 23) * 6 : pen.up || 0) } }
  w.layers.push({ z: 'front', draw: g => { if (!pen.on || !old.on) return; const p = old.pinch; g.save(); g.translate(p.x, p.y); g.rotate(.3); g.fillStyle = '#d9c493'; g.beginPath(); g.moveTo(-6, -124); g.lineTo(6, -124); g.lineTo(7, 32); g.lineTo(0, 52); g.lineTo(-7, 32); g.closePath(); g.fill(); g.fillStyle = '#000'; g.fillRect(-7, -108, 14, 5); g.beginPath(); g.moveTo(-3, 43); g.lineTo(3, 43); g.lineTo(0, 52); g.closePath(); g.fill(); g.restore() } })
  // finger to finger. His hand does the way
  const reach = () => TOUCH[d.touch ? 'touch' : d.by || 'mouse'] || 90, g = { x: old.at.x, y: old.at.y }, home = { x: F + 20, y: 262 }, his = () => old.tip, mine = () => hand.tip, gap = () => dist(his(), mine()); let last = d.time, near = 0
  const ready = () => d.handIn() && hand.present > .7 && hand.scale < 2.2; old.point(home.x, home.y, .8); yield .9
  old.follow(() => { const dt = d.time - last; last = d.time; let x = home.x, y = home.y + 70 * Math.pow(Math.max(0, Math.sin(d.time * 1.3)), 3), v = 120; if (ready()) { x = clamp(mine().x, 180, 1080) + (old.at.x - his().x); y = clamp(mine().y - 10, 210, 640) + (old.at.y - his().y); if (gap() < 190) v = 210 } const l = Math.hypot(x - g.x, y - g.y); if (l > 1) { const s = Math.min(l, v * dt); g.x += (x - g.x) / l * s; g.y += (y - g.y) / l * s } return g })
  d.magnet = () => { const p = gap(); return ready() && p < reach() + 90 ? { x: clamp(his().x - mine().x, -60, 60) * .5, y: clamp(his().y + 8 - mine().y, -60, 60) * .5 } : null }
  const met = yield * d.attempt({ id: 'meet', kind: 'meet', at: () => ({ x: his().x, y: his().y + 20 }), say: { now: true, mouse: 'Hold out your hand.' }, fn: () => ready() && gap() < reach(), hold: .25, secs: T.idle() ? 13 : 25, ghost: () => ({ pose: 'point', path: [[his().x - 60, 860], [his().x, his().y + 230]], secs: 2.2 }), alone: function * () {
    // nobody is there. So he lays it down with the palm up, and she puts her hand on his finger
    d.magnet = null; old.h.setPose('flat'); yield * old.moveTo(F + 200, 690, 2.6); yield 1; t.lookAt = null; t.relax(); const x = w.toWorld(Math.max(F + 14, (old.tray?.x0 ?? F + 60) - 26), 0).x; t.walk(x, { face: 1 }); yield * d.until(() => !t.busy, 5); t.act('push', 6); t.lookAt = w.toWorld(old.tip.x, old.tip.y); yield .5 } })
  // both keep still
  sound.event('moon', { gain: .25 }); if (sound.ready && sound._violin) { sound._pianoAlone?.(); sound._violin(74, sound.ctx.currentTime + .06, 4.6, .5) } if (met) d.photo('touch', .6); old.calm(2.4); eye.shut(3); d.bg(T.tween(st, 'lamp', 1, 3)); near = d.time; for (const a of L) a.lookAt = w.toWorld(his().x, his().y); yield 4.2; d.magnet = null; void near
  // the old sentence, once more. It does not get to its end
  const SAY = tr('THE AUDIENCE IS KINDLY REQUESTED TO'); old.hide(1.4); d.lower = false; yield .5; yield * d.card('angry', SAY, { reveal: PACE, loose: false, keep: true, secs: SAY.length / PACE + 1.5 }); const c = d.cardNow; if (c) { c.told = true; c.sheet.fallAll({ every: .1, shake: .34, last: .5 }); yield * d.until(() => c.sheet.gone, 9) } yield 1.5
  const REST = tr('leave its hand where it is.'); write(REST); yield .9; old.trem = .3; old.h.setGrip(true); pen.on = true; old.show({ x: spot().x, y: 846, over: true, pose: 'open', flip: 1, grip: true, size: 1.2, secs: .9 }); yield .95; old.follow(spot); yield REST.length / PACE - .75
  // the plate falls, and there they stand, and there is a hand with a pencil at the end of the line. Tilly is the first who ever looked down there
  t.relax(); t.lookAt = null; t.x = STAGE; t.p.facing = 1; for (const a of L) { a.lookAt = null; a.relax(); a.p.facing = 1 }
  yield * d.dropCard(1); d.lower = true; yield 1.7; const low = { x: 1590, y: 1010 }; t.p.facing = -1; yield .4; t.lookAt = low; w.look(1548, 1.5, 592, .75); yield .4; t.walk(STAGE - 24, { face: -1 }); yield 1.7; for (const a of [...L].sort((a, b) => b.x - a.x)) { a.lookAt = low; yield .2 } yield 1.7
  const mayor = w.get('mayor'), bolt = w.get('constable'); mayor.act('point', 2.2); yield * d.says('mayor', 'Constable. Arrest them both.', { still: true, pause: .5 }); bolt.lookAt = P(old); yield .8; bolt.lookAt = low; yield .9; yield * d.says('constable', 'It is only one, sir.', { still: true, pause: 1.1 })
  d.whisper(null); pen.up = -16; yield 1; t.lookAt = null; t.p.facing = 1; t.lookAt = P(old); yield .6
  yield * d.says('tilly', 'You said you were going home.', { at: () => { const f = w.toFilm(t.x, t.y - t.h); return { x: f.x - 170, y: f.y - 34 } }, still: true, pause: .7 }); yield * hear('I live upstairs.', 1.7)
  bolt.lookAt = P(old); yield * d.says('constable', 'Then who was at the lamp?', { still: true, pause: .2 }); bolt.lookAt = low; yield 2.4; old.shake(.55, .5); yield * hear('Nobody. I was on the stairs.', 2.2); old.shake(.25, 1); yield .5
  const prof = w.get('professor'); prof.lookAt = low; yield * d.says('professor', 'And the letters?', { still: true, pause: .4 }); yield * hear('I have four left.', 1.5)
  // four blocks stand on the cabinet with their backs to us
  const B = { x: 1984, y: 156 }; yield * d.says('professor', 'Which ones?', { still: true, pause: .4 }); pen.txt = ''; pen.up = 6; yield 1.5; pen.up = -20; yield 1.1; w.look(CAM, 1, 450, 1.1); old.hide(2); yield 1; prof.lookAt = B; for (const a of [t, ...L]) { a.lookAt = B; a.p.facing = 1 } yield 1.6
  { const f = w.toFilm(B.x, B.y); d.iris(f.x, f.y, 112) } yield 3.2; d.iris(null, null, 0); yield 1; d.black = true; d.iris(600, 450, 1200, true)
}
const P = o => o.d.w.toWorld(o.palm.x, o.palm.y + 60)

export function * reel8(d) {
  const { w } = d; d.enter(8); yield * d.preparing('cutting'); warmAges(); yield .05; for (let a = 0; a < 13; a++) { warmDolls([a ? 'tilly' + (7 + a) : 'tilly']); yield .02 } warmDolls(['amsel']); yield .1
  d.scene('cutting', { grade: 'lamp', x: 600 }); w.gather = 52; d.figures = ['open']; const T = new Table(d); d.eye = T.eye; d.table = T
  yield * table(d, T); yield * thirteen(d, T); yield * hunted(d, T); yield * look(d, T); yield * voice(d, T)
  T.eye.dead = true; d.sound.tension(0); d.magnet = null; dropDolls(); w.remember()
}
export const SCENES = { Table, table, thirteen, hunted, look, voice }   // single scenes, for looking at them
