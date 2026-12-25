// REEL SEVEN. Somebody hangs up black paper, and two fingers are a pair of scissors.
// The paper itself (cuts, falling pieces, patches) is paper.js. Here are the people behind it, the eye, the stars and the door.
import { GROUND, FW, FH, FILM_FPS, clamp, lerp, smooth, damp, hash, TAU } from './const.js'
import { tr } from './lang.js'
import { SOULS } from './world.js'
import { Puppet, CAST, drawProp } from './puppets.js'
import { OldHand } from './oldhand.js'
import { BlackPaper } from './paper.js'
import { measure, wrap } from './titles.js'

const RING = { x: 600, y: 440, r: 135 }
// where everybody stands in the dark: the words come from there
const SPOT = { lamplighter: [190, 470], widow: [385, 560], constable: [590, 490], baker: [835, 560], professor: [1000, 450], mayor: [700, 420], fiddler: [930, 520], tilly: [300, 640], cat: [120, 700] }
const TALL = id => CAST[id].h

// one paper person behind a hole or in front of the paper. Eighteen pictures a second, like everybody in the film
class Fig {
  constructor(id, o = {}) { this.id = id; this.p = new Puppet(id, 7 + SOULS.indexOf(id)); Object.assign(this, { x: 600, y: GROUND, s: 1, mode: 'idle', dir: 1, look: null, rot: 0, alpha: 1, to: null, fast: 1, run: false, jaw: null, nod: 0, dy: 0, acc: hash(id.length * 9) / 18, t: 0 }); if ('hold' in o) this.p.hold = o.hold; Object.assign(this, o) }
  step(dt) {
    this.acc += dt; const q = 1 / FILM_FPS; if (this.acc < q) return; const n = Math.min(3, Math.floor(this.acc / q)); this.acc -= n * q
    for (let i = 0; i < n; i++) {
      this.t += q; this.think?.(q); const p = this.p, c = CAST[this.id]; let v = 0; if (this.to != null) { v = (this.run ? c.run : c.walk) * this.s * this.fast; const D = this.to - this.x; if (Math.abs(D) <= v * q) { this.x = this.to; this.to = null; v = 0; this.then?.() } else { this.x += Math.sign(D) * v * q; this.dir = Math.sign(D) } }
      p.facing = this.dir; p.look = this.look; p.speed = v / this.s; p.mode = v ? (this.run ? 'run' : 'walk') : this.mode; p.update(q); if (this.jaw != null) p.cur.jaw = this.jaw; if (this.nod) p.cur.hd += this.nod
    }
  }
  draw(ctx) { this.p.draw(ctx, this.x, this.y + this.dy, this.s, { alpha: this.alpha, rot: this.rot }) }
}
const crates = (ctx, x, y, s) => {                             // what people stand on who want to look out of a high window
  if (y > GROUND - 3) return; const w = 62 * s, h = 58 * s; ctx.save(); let i = 0; for (let a = y; a < GROUND; a += h, i++) { const o = (hash(i * 5 + 3) - .5) * 12 * s, H = Math.min(h, GROUND + 4 - a); ctx.fillStyle = '#000'; ctx.fillRect(x - w + o, a, w * 2, H - 1.5); ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1.6; ctx.beginPath(); for (const u of [.33, .67]) { ctx.moveTo(x - w + o + 5, a + h * u); ctx.lineTo(x + w + o - 5, a + h * u) } ctx.moveTo(x - w + o + 12 * s, a + 4); ctx.lineTo(x - w + o + 12 * s, a + H - 5); ctx.moveTo(x + w + o - 12 * s, a + 4); ctx.lineTo(x + w + o - 12 * s, a + H - 5); ctx.stroke() } ctx.restore()
}
// the rock in the shape of a wolf. Feet at x, y
const ROCK = [[0, 2], [6, -44], [20, -70], [16, -102], [28, -126], [40, -108], [52, -130], [62, -108], [84, -96], [104, -84], [100, -72], [78, -70], [74, -56], [92, -32], [100, 2]]
const rock = (ctx, x, y, s, dir) => { ctx.save(); ctx.translate(x, y); ctx.scale(s * dir, s); ctx.fillStyle = '#000'; ctx.beginPath(); ROCK.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1])); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(54, -96); ctx.lineTo(67, -94); ctx.lineTo(58, -89); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 1.7; ctx.beginPath(); for (const [a, b] of [[24, -38], [62, -24], [38, -16], [30, -60]]) { ctx.moveTo(a, b); ctx.lineTo(a + 12, b - 8); ctx.lineTo(a + 24, b - 4) } for (const u of [0, 1, 2, 3]) { ctx.moveTo(80 + u * 6, -84 + u * 1.5); ctx.lineTo(82 + u * 6, -78 + u * 1.5); ctx.lineTo(85 + u * 6, -83 + u * 1.5) } ctx.stroke(); ctx.restore() }

// ------------------------------------------------------------------ his eye, as big as the hole
class Eye {
  constructor(h) { this.h = h; this.k = 0; this.to = 0; this.rate = 9; this.v = 0; this.x = 0; this.y = 0; this.tx = 0; this.ty = 0; this.pupil = 1; this.pt = 1; this.sq = 0; this.sqt = 0; this.t = 0 }
  step(dt) { this.t += dt; const n = 4, q = dt / n; for (let i = 0; i < n; i++) { this.v += ((this.to - this.k) * this.rate * this.rate - this.v * this.rate * 1.5) * q; this.k = Math.max(0, this.k + this.v * q) } this.x = damp(this.x, this.tx + Math.sin(this.t * 23) * .008, 16, dt); this.y = damp(this.y, this.ty, 16, dt); this.pupil = damp(this.pupil, this.pt, 6, dt); this.sq = damp(this.sq, this.sqt, 8, dt) }
  draw(ctx) {
    const h = this.h, [x0, y0, x1, y1] = h.box, W = x1 - x0, H = y1 - y0, A = Math.max(W * .6, H * .5, 60), cx = (h.ix * 2 + (x0 + x1) / 2) / 3, cy = (h.iy * 2 + (y0 + y1) / 2) / 3, B = Math.min(A * .74, H * .62), k = this.k * (1 - this.sq * .52), up = -B * k * (1 - this.sq * .12), lo = B * .72 * Math.min(1, k * 1.05); ctx.save(); ctx.fillStyle = '#090908'; ctx.fillRect(x0 - 6, y0 - 6, W + 12, H + 12); ctx.translate(cx, cy)
    // the lids: old paper, folded many times
    const lid = (g, y, s) => { g.moveTo(-A * 1.04, A * .06); g.bezierCurveTo(-A * .55, A * .04 + y * 1.28 * s, A * .35, y * 1.34 * s, A * 1.04, -A * .03) }, seen = smooth(0, .12, this.k)
    ctx.strokeStyle = '#fff'; ctx.lineCap = 'round'; for (let i = 0; i < 6; i++) { ctx.globalAlpha = seen * (.34 - i * .045); ctx.lineWidth = 1.8 - i * .14; ctx.beginPath(); lid(ctx, up - A * (.13 + i * .085), 1); ctx.stroke(); if (i < 5) { ctx.beginPath(); lid(ctx, lo + A * (.1 + i * .08), 1); ctx.stroke() } }
    for (let i = 0; i < 7; i++) { const a = (i / 6 - .5) * .9; ctx.globalAlpha = seen * .3; ctx.beginPath(); ctx.moveTo(A * .98, -A * .02); ctx.lineTo(A * (1.1 + Math.cos(a) * .25), A * Math.sin(a) * .45); ctx.stroke() } ctx.globalAlpha = 1; if (this.k < .015) { ctx.restore(); return }
    ctx.save(); ctx.beginPath(); lid(ctx, up, 1); ctx.lineTo(A * 1.04, -A * .03); ctx.bezierCurveTo(A * .45, lo * 1.3, -A * .5, A * .05 + lo * 1.25, -A * 1.04, A * .06); ctx.closePath(); ctx.clip()
    let g = ctx.createRadialGradient(0, 0, A * .2, 0, 0, A * 1.05); g.addColorStop(0, '#fff'); g.addColorStop(.55, '#ececec'); g.addColorStop(1, '#6a6a6a'); ctx.fillStyle = g; ctx.fillRect(-A * 1.2, -A, A * 2.4, A * 2)
    ctx.strokeStyle = 'rgba(0,0,0,.34)'; ctx.lineWidth = Math.max(1, A * .008); ctx.beginPath(); for (let i = 0; i < 13; i++) { const s = i & 1 ? 1 : -1, y = (hash(i * 7) - .5) * A * .8; let x = s * A * 1.0, Y = y * .4; ctx.moveTo(x, Y); for (let j = 1; j < 5; j++) { x -= s * A * (.06 + hash(i * 5 + j) * .05); Y += (hash(i * 11 + j) - .5) * A * .1; ctx.lineTo(x, Y) } } ctx.stroke()
    const R = A * .47, X = this.x * A * .4, Y = this.y * A * .26 - A * .02, r = R * lerp(.26, .82, this.pupil); ctx.translate(X, Y); g = ctx.createRadialGradient(0, 0, r * .8, 0, 0, R); g.addColorStop(0, '#d8d8d8'); g.addColorStop(.5, '#8e8e8e'); g.addColorStop(.86, '#4c4c4c'); g.addColorStop(1, '#0c0c0c'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill()
    ctx.lineWidth = Math.max(1, R * .018); for (let i = 0; i < 60; i++) { const a = i / 60 * TAU + (hash(i) - .5) * .06, u = lerp(r, R, .08 + hash(i * 3) * .2), v = lerp(r, R, .5 + hash(i * 9) * .42); ctx.strokeStyle = i % 3 ? 'rgba(0,0,0,.42)' : 'rgba(255,255,255,.62)'; ctx.beginPath(); ctx.moveTo(Math.cos(a) * u, Math.sin(a) * u); ctx.lineTo(Math.cos(a) * v, Math.sin(a) * v); ctx.stroke() }
    ctx.strokeStyle = '#000'; ctx.lineWidth = R * .07; ctx.beginPath(); ctx.arc(0, 0, R * .975, 0, TAU); ctx.stroke(); ctx.fillStyle = '#000'; ctx.beginPath(); for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, q = r * (1 + (hash(i * 13) - .5) * .05); ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q) } ctx.fill()
    ctx.fillStyle = '#fff'; ctx.save(); ctx.translate(-R * .3, -R * .36); ctx.rotate(-.12); const b = R * .13; for (const [u, v] of [[-1, -1], [.06, -1], [-1, .06], [.06, .06]]) ctx.fillRect(u * b, v * b, b * .92, b * .92); ctx.restore(); ctx.translate(-X, -Y)   // the window of his room
    g = ctx.createLinearGradient(0, up * 1.05, 0, up * 1.05 + B * .85); g.addColorStop(0, 'rgba(0,0,0,.78)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(-A * 1.2, -A, A * 2.4, A * 2); ctx.restore()
    ctx.strokeStyle = '#000'; ctx.lineWidth = A * .035; ctx.beginPath(); lid(ctx, up, 1); ctx.stroke();
    ctx.restore()
  }
}
// two small eyes in the dark
const eyes = (ctx, x, y, r, t, cat, gx = 0) => { const n = t % 3.1, b = n < .12 ? Math.abs(n - .06) / .06 : 1; ctx.fillStyle = '#fff'; for (const s of cat ? [-1, 1] : [0]) { ctx.save(); ctx.translate(x + s * r * .62, y); ctx.scale(1, Math.max(.06, b)); ctx.beginPath(); ctx.ellipse(0, 0, r * (cat ? .44 : .8), r * (cat ? .4 : .5), cat ? s * .3 : 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#000'; ctx.beginPath(); cat ? ctx.ellipse(gx * r * .14, 0, r * .1, r * .34, 0, 0, TAU) : ctx.arc(gx * r * .3, 0, r * .3, 0, TAU); ctx.fill(); ctx.restore(); ctx.fillStyle = '#fff' } }

export function * reel7(d) {
  const { w, sound, hand } = d, menu = d.time < 14, LOOK = d.look
  d.enter(7); if (menu) { d.look.blank = d.to.blank = 1 } d.learn('scissors'); d.figures = ['scissors']; hand.lockPose('scissors'); sound.mood('silence', .3); yield * d.preparing('dark'); yield menu ? 1.3 : .5
  const set = d.scene('dark', { grade: 'paper' }), paper = new BlackPaper(w, d), st = set.state; w.gather = 52; LOOK.spill = 2; LOOK.beam = 1.4; LOOK.room = 1.5; d.tools.paper = paper
  // ---- the stage behind the paper
  const cast = [], N = { n: 0, acted: 0, alone: false }, Q = [], night = { k: 0, to: 0 }; let phase = 'dark', door = null, acting = null, pale = null, eye = null, lastAct = -9, gifts = 0, talking = 0
  const stage = { z: 'back', draw() {}, tick(dt, film) { night.k = damp(night.k, night.to, 11, dt); if (film) { for (const f of cast) f.step(film); eye?.step(film) } }, floor: (x, y, up, who) => who?.id === 'cat' && st.lift != null ? 700 + (st.swing || 0) : null }
  w.layers.push(stage, paper); if (menu) paper.fresh = { t: 0 }; if (menu) { d.rate.blank = 40; const under = c => { if (paper.fresh) { c.fillStyle = '#fff'; c.fillRect(0, 0, FW, FH) } }; paper.g.clearRect(0, 0, FW, FH); stage.z = 'mid'; stage.draw = under; d.to.blank = 0 }
  sound.mood('dark', 2.5); paper.sharp = true
  const now = () => paper.t, blade = () => pale?.on ? pale.h.cut : hand.present > .5 ? hand.cut : { x: 600, y: 300 }

  // things that go on beside the story. The list of the director forgets what is started from inside of it, this one does not
  const own = []; { let last = d.time; d.bg((function * () { yield () => { const dt = d.time - last; last = d.time; for (let i = 0; i < own.length; i++) if (!own[i].off && !d.constructor.run(own[i], dt)) own[i].off = true; for (let i = own.length - 1; i >= 0; i--) if (own[i].off) own.splice(i, 1); return false } })()) }
  const bg = gen => { own.push({ stack: [gen], wait: 0, cond: null }) }

  // one voice at a time. The same as d.says, but a cut does not skip the line (the button is the scissors here), and there is always a place for the words
  function spot(id, txt) {
    const [X, Y] = SPOT[id], T = wrap(txt, 38, 620, { font: 'hand' }), W = Math.max(...T.map(l => measure(l, 38, { font: 'hand' }))) + 34, H = T.length * 42, L = paper.holes.filter(h => !h.gone && !h.patched && h.r > 12).map(h => h.box); if (paper.pricks.some(p => p.out == null)) L.push([RING.x - RING.r - 8, RING.y - RING.r - 8, RING.x + RING.r + 8, RING.y + RING.r + 8]); if (hand.present > .4) L.push([hand.box[0] - 26, hand.box[1], hand.box[2] + 26, FH]); let best = null, b = 1e9
    for (let y = 130; y <= 760; y += 35) for (let x = 60 + W / 2; x <= FW - 60 - W / 2; x += 35) { let c = Math.hypot(x - X, (y - Y) * 1.3); for (const q of L) { const u = Math.min(x + W / 2 + 12, q[2]) - Math.max(x - W / 2 - 12, q[0]), v = Math.min(y - 14, q[3]) - Math.max(y - 26 - H, q[1]); if (u > 0 && v > 0) c += 900 + u * v * .05; const a = Math.min(x + 70, q[2]) - Math.max(x - 70, q[0]), e = Math.min(y + 140, q[3]) - Math.max(y, q[1]); if (a > 0 && e > 0) c += 90 } if (c < b) { b = c; best = { x, y } } } return best
  }
  function * say(id, txt, { from, pause = .35, min = 1.6, loud, till } = {}) {
    yield () => d.filmRuns && !(d.voice && d.time < d.voice.end); const secs = Math.max(min, .85 + .33 * tr(txt).split(/\s+/).length), v = d.voice = { id, end: d.time + secs + pause + .1 }, pos = from || spot(id, txt), o = d.tell(id, txt, secs + .25, { at: pos, loud }), t0 = d.time; d.skip = false; let was = d.down
    if (!from) paper.bulge(clamp(pos.x, 110, 1090), pos.y + 74, 66 + TALL(id) * .13, secs)
    yield () => { if (d.down && !was) d.skip = false; was = d.down; return d.time - t0 > secs || d.time - t0 > .6 && (d.skip || till?.()) }
    if (d.time - t0 <= secs) o.secs = Math.min(o.secs, o.t + .3); d.skip = false; yield pause; if (d.voice === v) d.voice = null
  }
  // the hand steps back a little while somebody plays, and is dark again as soon as it cuts
  bg((function * () { while (true) { const b = hand.box, h = acting?.h, over = h && hand.present > .4 && b[0] < h.box[2] + 10 && b[2] > h.box[0] - 10 && b[1] < h.box[3] && b[3] > h.box[1]; d.handDark = over && !paper.cutting && now() - paper.lastCut > .45 && now() > h.at ? .3 : 1; yield .05 } })())

  // the hall is nearly dark as long as the paper is whole. The first piece that falls out lets the light in
  LOOK.room = .45; d.to.exposure = d.look.exposure = .84
  bg((function * () { while (phase !== 'done') { const lit = paper.holes.some(h => !h.gone && !h.patched && h.area > 700 && now() > h.at && (h.lit ? phase !== 'stars' && (eye || door) : night.to < .5)), want = door ? 2.2 : eye ? 1.8 : lit ? 2.5 : .45; LOOK.room += (want - LOOK.room) * (want > LOOK.room ? .075 : .05); d.to.exposure = want > .5 ? 1 : .84; yield .016 } LOOK.room = 1.5 })())

  // ---- who stands behind which hole
  // so large that one sees a face: small holes show head and chest, large ones the whole person on a pile of boxes
  const fit = (h, H, W = 120, face = .56) => {
    const r = h.r, whole = r * 1.8 / H; let s, y; if (whole > .86) { s = Math.min(1.7, whole, r * 1.86 / W); y = h.iy + Math.min(r * .9, H * s * .5 + r * .05) } else { s = clamp(r * 1.74 / (H * face), .55, 1.5); s = Math.min(s, r * 2.1 / W); y = h.iy - r * .86 + H * s }
    if (h.box[3] > GROUND - 6 && (whole > .86 || y > GROUND - 50)) { y = GROUND; s = clamp((GROUND - h.box[1] - 30) / H, .6, 1.7) } if (y > GROUND && whole > .86) y = GROUND; return { s, x: h.ix, y }
  }
  const above = (g, id) => () => { const h = g.h, f = g.figs.find(f => f.id === id) || g.figs[0], top = f ? f.y - TALL(f.id) * f.s : h.iy, y = Math.max(h.box[1], top); return y < 122 ? { x: clamp(h.ix, 200, 1000), y: Math.min(h.box[3] + 82, 884) } : { x: h.ix, y: y - 2 } }
  const each = (g, fn) => g.figs.forEach(fn), seen = g => () => now() > g.h.at + .5
  const plain = g => c => { for (const f of g.figs) crates(c, f.x, f.y, f.s); for (const f of g.figs) f.draw(c) }

  const GAGS = {
    // 1. He was chewing in the dark all the time
    baker(g) {
      const b = new Fig('baker', { hold: 'loaf' }); let eat = 1; b.think = () => { const u = b.t * 9.5; b.jaw = eat * Math.max(0, Math.sin(u)) * .42; b.nod = eat * Math.sin(u) * .035 }; g.figs = [b]; g.fit = h => { Object.assign(b, fit(h, 176, 128)); b.dir = b.x < 600 ? 1 : -1 }; g.draw = plain(g)
      g.act = function * () { yield seen(g); yield 1.25; b.look = blade(); yield .55; eat = 0; yield .85; yield * say('baker', d.flags.loaf ? 'You had not touched it.' : 'Nobody wanted it.', { from: above(g), pause: .55 }); b.look = null; eat = 1; yield 1.3 }
    },
    // 2. The Mayor and the rabbit
    mayor(g) {
      const m = new Fig('mayor', { mode: 'talk' }); if (d.flags.hat) m.p.short = true; let hat = null; g.figs = [m]; g.fit = h => { Object.assign(m, fit(h, 236, 100, .5)); m.dir = blade().x > m.x ? 1 : -1; m.s = Math.min(m.s, 1.45) }
      g.draw = c => { plain(g)(c); if (hat) drawProp(c, 'hattop', hat.x, hat.y, m.s, { rot: hat.rot }) }
      g.act = function * () {
        yield seen(g); yield 1.7; m.look = blade(); yield .35; m.mode = 'lookup'; yield .75; m.dir = blade().x > m.x ? 1 : -1; m.mode = 'wave'; const n0 = hand.snips; yield * say('mayor', 'The rabbit!', { from: above(g), pause: .15, till: () => hand.snips > n0 }); m.mode = 'point'; m.think = () => { m.look = blade(); m.rot = damp(m.rot, m.dir * .13, 5, 1 / 18) }
        const t0 = d.time, L = pale?.on; if (L) { const f = { x: m.x + m.dir * 10, y: m.y - 196 * m.s }; yield * pale.moveTo(f.x, f.y, .9); pale.h.setGrip(false); yield .25; pale.h.setGrip(true); yield .16 } else yield () => hand.snips > n0 && d.time - t0 > .25 || d.time - t0 > 2.8
        sound.event('snip', { speed: 1100, pan: w.pan(m.x) }); yield .07; m.p.short = true; d.flags.hat = 1; w.short = true; hat = { x: m.x + m.dir * 14 * m.s, y: m.y - 200 * m.s, vx: m.dir * 34, vy: -150, rot: 0, v: m.dir * 2.6 }; const h0 = hat; stage.fall = h0; sound.event('hop', { gain: .5 })
        bg((function * () { let last = d.time; yield () => { const dt = Math.min(.05, d.time - last); last = d.time; h0.vy += 620 * dt; h0.x += h0.vx * dt; h0.y += h0.vy * dt; h0.rot += h0.v * dt; return h0.y > FH + 90 } })())
        m.think = () => { m.rot = damp(m.rot, 0, 9, 1 / 18) }; m.mode = 'idle'; if (L) pale.h.setGrip(false); yield .9; m.look = { x: m.x + m.dir * 40, y: m.y - 460 * m.s }; yield .9; m.look = blade(); yield .75
        yield * say('mayor', 'That is not the rabbit.', { from: above(g), pause: .5 }); m.look = null; m.dir *= -1; if (L) pale.vanish(); bg((function * () { yield .7; d.whisper('Careful. That is good paper.'); yield 3.4; if (d.whisperNow?.text === 'Careful. That is good paper.') d.whisper(null) })()); yield 1.1
      }
    },
    // 3. The Constable and the rock in the shape of a wolf
    constable(g) {
      const b = new Fig('constable', { mode: 'push' }); let R = { x: 0, y: 0, s: 1 }, sh = 0; g.figs = [b]; g.fit = h => { const f = fit(h, 200, 196, .72); b.s = f.s; b.y = f.y; b.dir = -1; b.x = h.ix + 34 * f.s; R = { x: h.ix + 22 * f.s, y: f.y, s: f.s * 1.05 } }
      g.draw = c => { crates(c, h_x(g), b.y, b.s * 1.5); rock(c, R.x + sh, R.y, R.s, -1); b.draw(c) }; const h_x = q => q.h.ix
      g.act = function * () { b.think = () => { sh = Math.sin(b.t * 31) * (b.mode === 'push' ? .7 : 0) }; yield seen(g); yield 1.2; b.look = blade(); b.dir = b.dir; yield .8; yield * say('constable', 'It has confessed.', { from: above(g), pause: .9 }); b.look = null; yield 1 }
    },
    // the gifts
    dance(g) {
      const a = new Fig('widow', { hold: null, mode: 'dance' }), b = new Fig('fiddler', { hold: null, mode: 'dance' }); g.figs = [b, a]; g.fit = h => { const f = fit(h, 196, 176, .74); Object.assign(a, f, { x: h.ix - 34 * f.s, dir: 1 }); Object.assign(b, f, { x: h.ix + 36 * f.s, dir: -1 }) }; g.draw = plain(g)
      let k = 0; const mid = () => g.h.ix; a.think = q => { if (a.mode !== 'dance') return; k += q; const u = Math.cos(k * 1.5); a.x = mid() - 34 * a.s * u; b.x = mid() + 36 * a.s * u; a.dir = u > 0 ? 1 : -1; b.dir = -a.dir }
      g.act = function * () { yield seen(g); sound.theme?.('widow', 'soft'); yield 3.6; a.look = b.look = blade(); a.mode = b.mode = 'idle'; a.dir = -1; b.dir = 1; a.x = mid() - 40 * a.s; b.x = mid() + 42 * a.s; sound.event('gasp', { gain: .35 }); yield 1.7; a.look = b.look = null; a.dir = 1; b.dir = -1; yield .8; a.mode = b.mode = 'dance'; k = 0; yield 1.6 }
    },
    cat(g) {
      const c = new Fig('cat', { mode: 'sit' }); let dark = 1; g.figs = [c]; g.fit = h => { const s = clamp(h.r * 1.5 / 52, 1, 3.4); Object.assign(c, { s, x: h.ix, y: Math.min(h.iy + 25 * s, GROUND), dir: h.ix < 600 ? 1 : -1 }) }
      g.draw = (q, t) => { plain(g)(q); if (dark > .01) { q.save(); q.globalAlpha *= dark; q.fillStyle = '#0a0a09'; q.fillRect(g.h.box[0] - 6, g.h.box[1] - 6, 9999, 9999); q.restore(); q.save(); q.globalAlpha *= smooth(.02, .5, dark); eyes(q, c.x + c.dir * 7 * c.s, c.y - 36 * c.s, 7.5 * c.s, t, true, clamp((blade().x - c.x) / 300, -1, 1)); q.restore() } }
      g.act = function * () { yield seen(g); yield 2.3; sound.event('pop', { gain: .3, pitch: .8 }); const t0 = d.time; yield () => (dark = 1 - clamp((d.time - t0) / .35)) <= 0; c.look = blade(); yield 1.5; c.look = null; c.mode = 'idle'; yield 1 }
    },
    three(g) {
      const A = ['professor', 'tilly', 'lamplighter'].map(id => new Fig(id, { hold: null, mode: 'cheer' })); g.figs = A; g.fit = h => { const f = fit(h, 190, 250, .8); A.forEach((a, i) => Object.assign(a, { s: f.s, y: f.y, x: h.ix + (i - 1) * 74 * f.s, dir: i ? -1 : 1 })) }; g.draw = plain(g)
      g.act = function * () { yield seen(g); yield .75; for (const a of A) { a.mode = 'idle'; a.look = blade() } sound.event('gasp', { gain: .3 }); yield 1.9; A[0].look = { x: A[1].x, y: A[1].y - 80 }; A[2].look = { x: A[1].x, y: A[1].y - 80 }; yield 1.1; A[1].look = { x: A[0].x, y: A[0].y - 190 }; yield .9; for (const a of A) a.look = blade(); yield 1; for (const a of A) { a.think = () => { a.dy += 7 * a.s }; yield .28 } yield 1.2 }
    },
    tilly(g) {
      const a = new Fig('tilly', { mode: 'wave' }); g.figs = [a]; g.fit = h => { Object.assign(a, fit(h, 130, 90, .7)); a.s = Math.min(a.s, 1.7); a.dir = blade().x > a.x ? 1 : -1 }; g.draw = plain(g)
      g.act = function * () { yield seen(g); a.look = blade(); sound.theme?.('tilly', 'soft'); yield 2.4; a.mode = 'cheer'; yield 1.6; a.mode = 'idle'; yield .6 }
    },
    // somebody walks past and does not look
    pass(g) {
      const L = ['professor', 'lamplighter', 'cat', 'fiddler', 'widow', 'tilly', 'baker'], id = L.map((_, i) => L[(i + gifts) % L.length]).find(q => !about(q)) || L[gifts % L.length], a = new Fig(id); g.figs = [a]; g.fit = h => { const f = fit(h, TALL(id) * 1.04, 100, .62); if (id === 'cat') { f.s = clamp(h.r * 1.4 / 52, 1, 3); f.y = Math.min(h.iy + 24 * f.s, GROUND) } Object.assign(a, f, { x: h.box[0] - 90 * f.s, to: h.box[2] + 100 * f.s, dir: 1, fast: 1.2 }) }; g.draw = c => { for (let x = g.h.box[0]; x < g.h.box[2] + 60; x += 118 * a.s) crates(c, x, a.y, a.s); a.draw(c) }
      g.act = function * () { yield * d.until(() => a.to == null || a.x > g.h.box[2], 6) }
    },
    // in the first minute: whoever was standing on her foot still does
    foot(g) {
      const a = new Fig('widow', { hold: null }), b = new Fig('constable'); g.figs = [a, b]; g.fit = h => { const f = fit(h, 204, 150, .7); Object.assign(a, f, { x: h.ix - 30 * f.s, dir: 1 }); Object.assign(b, f, { x: h.ix + 26 * f.s, y: f.y - 5 * f.s, dir: -1 }) }; g.draw = plain(g)
      g.act = function * () { yield seen(g); yield 1; a.look = b.look = blade(); yield 1.3; a.look = { x: b.x, y: b.y }; b.look = { x: a.x + 20, y: a.y }; yield 1.3; b.think = () => { if (b.dy < 5 * b.s) b.dy += 1.2; else b.x += 2.2 }; yield .9; b.think = null; b.look = blade(); yield .8; leave(a); leave(b); yield 1.2 }
    },
  }
  const cover = (ctx, h, a) => { ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = '#0a0a09'; ctx.fillRect(h.box[0] - 6, h.box[1] - 6, h.box[2] - h.box[0] + 12, h.box[3] - h.box[1] + 12); ctx.restore() }
  const show = (h, g) => { h.g = g; if (g) g.h = h; h.view = (ctx, t) => { const n = h.lit ? 0 : night.k; if (n < .99) g?.draw && (g.peek ? (cover(ctx, h, 1), eyes(ctx, h.ix, h.iy, h.r * .8, t, false, Math.sin(t * 2.4))) : g.draw(ctx, t)); if (n > .01) cover(ctx, h, n) } }
  const about = id => cast.find(f => f.id === id && f.g && f.g.h && !f.g.h.gone && !f.g.h.patched && f.alpha > 0 && !f.left)
  const leave = f => { const h = f.g.h, W = 90 * f.s; f.left = true; f.look = null; f.think = null; f.mode = 'idle'; f.run = false; f.fast = 1.6; f.to = f.x < h.ix ? h.box[0] - W : h.box[2] + W; f.then = () => { f.alpha = 0 } }
  function put(h, key) {
    const old = h.inner.map(o => o.g).find(g => g && !g.done); if (old) { old.peek = false; show(h, old); old.fit?.(h); return old }   // a larger hole around somebody who is still playing: he goes on playing
    const g = { key }; GAGS[key](g); for (const f of g.figs) { const o = about(f.id); if (o) leave(o) } show(h, g); g.fit(h); for (const f of g.figs) { f.g = g; f.alpha = 1 } cast.push(...g.figs); if (h.r < 58) g.peek = true; Q.push(g); return g
  }
  const STORY = ['baker', 'mayor', 'constable'], GIFTS = ['dance', 'cat', 'three', 'tilly']
  let carry = null   // somebody tears his own hole: he goes on with his scene in the new one, nobody else comes
  paper.on.hole = h => {
    if (carry) { const g = carry; carry = null; show(g.h, null); show(h, g); g.fit(h); return }
    for (const o of paper.holes) if (!o.view && o !== h && !o.gone && !o.patched) show(o, null)
    const near = paper.holes.some(o => o !== h && !o.gone && !o.patched && now() - o.born < 1.2 && h.box[0] < o.box[2] + 14 && h.box[2] > o.box[0] - 14 && h.box[1] < o.box[3] + 14 && h.box[3] > o.box[1] - 14)
    if (h.r < 9 || near && h.r < 30) { h.lit = phase === 'stars'; return show(h, null) }
    if (phase === 'eye' && !eye) return open(h); if (phase === 'door') return enter(h); if (phase === 'through') { h.lit = true; h.view = doorView; return } if (phase === 'off' || phase === 'eye') return show(h, null)
    const busy = h.inner.some(o => o.g && !o.g.done); if (busy) return put(h)
    if (phase === 'stars') { if (h.r < 36) { h.lit = true; show(h, null); d.flags.stars.push({ x: h.ix, y: Math.min(h.iy, 420), s: h.r / 13 }); N.star = d.time; return } h.lit = true; put(h, GIFTS[gifts++] || 'pass'); return }
    if (phase === 'dark') { phase = 'early'; put(h, 'foot'); return } if (N.n < 3) { N.n++; put(h, STORY[N.n - 1]) } else put(h, GIFTS[gifts++] || 'pass')
    if (N.n === 3) d.photo('holes', 2.2); d.rate.zoom = .55; d.to.zoom = N.n > 1 ? 1.2 : 1.1                      // the first light: we lean back and see it fall on the seats
  }
  // the scenes behind the holes play one after the other
  bg((function * () {
    while (true) {
      yield () => Q.length; const g = acting = Q.shift()
      if (g.peek) { const h = g.h; yield () => now() > h.at + 1.5 || !g.peek; if (g.peek && !g.h.gone) {
        let x = clamp(h.ix, 96, FW - 96), y = clamp(h.iy, 96, 700); if (paper.holes.some(o => o !== g.h && !o.gone && !o.patched && o.box[0] < x + 92 && o.box[2] > x - 92 && o.box[1] < y + 92 && o.box[3] > y - 92)) ({ x, y } = room(100))   // next to another hole there is no space: he takes a place of his own
        g.peek = false; carry = g; paper.circle(x, y, 88, { tear: true }); carry = null } }
      yield * g.act(); g.done = true; acting = null; lastAct = d.time; if (STORY.includes(g.key)) N.acted++
      if (paper.free > .46 && !Q.length && (phase === 'holes' || phase === 'early')) { yield 1.6; if (!Q.length) { paper.renew(); yield 1.2 } }
    }
  })())
  const still = () => !acting && !Q.length
  // a place for a ring where there is still paper
  const room = r => { let best = null, b = -1e9; for (let y = 200; y <= 600; y += 50) for (let x = 200; x <= 1000; x += 50) { let m = 1e9; for (const h of paper.holes) if (!h.gone && !h.patched) m = Math.min(m, Math.hypot(Math.max(h.box[0] - x, 0, x - h.box[2]), Math.max(h.box[1] - y, 0, y - h.box[3]))); m = Math.min(m, x, FW - x, y, 800 - y, 260) - Math.hypot(x - 600, y - 420) * .12; if (m > b) { b = m; best = { x, y } } } return { ...best, r } }
  const ringPath = q => [[q.x + q.r, q.y, 0], ...Array.from({ length: 19 }, (_, i) => [q.x + Math.cos(i / 18 * TAU) * q.r, q.y - Math.sin(i / 18 * TAU) * q.r, 1]), [q.x + q.r, q.y, 0]]
  const waits = function * (done) { const t0 = d.time; yield () => done() || !paper.cutting && now() - paper.lastCut > 2 || d.time - t0 > 12 }   // nobody cuts into the player's cut

  // ================================================================= 7.1 voices in the dark
  const feet = function * (n, x, gap = .16) { for (let i = 0; i < n; i++) { sound.event('step', { gain: .55 + .3 * hash(i * 3 + n), pan: w.pan(x + (hash(i) - .5) * 180) }); yield gap * (.7 + hash(i * 7 + n) * .7) } }
  // whoever cuts already now sees something and hears everything: the voices wait until the scene behind the hole is over
  const quiet = function * () { yield () => d.time - t7 > .05; if (still()) return; yield * d.until(still, 14); yield .7 }, dark = function * (...a) { yield * quiet(); yield * say(...a) }, t7 = d.time
  yield 1.5; yield * feet(3, 150, .3); yield .35; yield * dark('lamplighter', 'At last. Work.', { pause: .75 }); yield * feet(5, 480, .15); paper.bulge(430, 640, 74, .5); yield .45
  yield * dark('widow', 'Who is standing on my foot?', { pause: .6 }); yield * dark('constable', 'I am.', { min: 1.15, pause: .3 }); yield * dark('widow', 'Who is I?', { min: 1.5, pause: .25 }); yield * dark('constable', 'The Constable.', { min: 1.5, pause: .55 })
  yield * dark('widow', 'Then arrest yourself.', { min: 1.9, pause: 1.05 }); sound.event('creak', { gain: .4 }); paper.bulge(610, 560, 96, .3); yield .35; paper.bulge(520, 620, 88, .35, .9); sound.event('land', { gain: .4 }); yield .3; paper.bulge(640, 640, 80, .4); yield * feet(4, 590, .1); yield * dark('constable', 'I am resisting.', { min: 1.9, pause: .5 }); paper.bulge(560, 600, 90, .3); sound.event('land', { gain: .55 }); yield 1.1
  yield * dark('baker', 'Why does he not just put out the lamp?', { pause: .65 }); yield * dark('professor', 'Then we would go out with it.', { pause: 1.5 }); yield * quiet()
  const SAY = { mouse: 'You are holding scissors. Press the button and draw a ring.', real: 'Hold up two fingers. Where they go, the paper opens.', touch: 'Your finger is a pair of scissors. Draw a ring.' }
  if (N.n < 1) { d.whisper('Black paper. Somebody does not want to look.'); yield * d.until(() => N.n > 0, 3.6); d.whisper(null) }
  // somebody pushes a needle through from behind
  if (phase === 'dark') phase = 'holes'; else phase = N.n ? 'holes' : 'early'
  if (N.n < 1) { const n = 30; yield .3; for (let i = 0; i < n && N.n < 1; i++) { const a = -TAU / 4 + i / n * TAU, x = RING.x + Math.cos(a) * RING.r, y = RING.y + Math.sin(a) * RING.r; if (!paper.open(x, y)) { paper.bulge(x, y, 20, .1, .8); paper.prick(x, y) } yield i < 3 ? .34 : i > n - 3 ? .2 : .085 } if (N.n < 1) { yield .55; yield * say('professor', 'I have prepared the place.', { pause: .3 }) } }
  phase = 'holes'

  // ================================================================= 7.2 holes
  const go = n => N.n >= n, gone = () => { for (const p of paper.pricks) p.out ??= paper.t }
  if (N.n < 1) yield * d.attempt({ id: 'cut', kind: 'cut', at: () => RING, say: { ...SAY, now: true }, secs: 34, fn: () => go(1), ghost: () => ({ pose: 'scissors', path: ringPath(RING), secs: 3 }),
    // he has eaten his way through
    alone: function * () { yield * waits(() => go(1)); if (go(1)) return; N.alone = true; const n = 5; for (let i = 0; i < n; i++) { const a = -TAU / 4 + i / n * TAU; paper.bulge(RING.x + Math.cos(a) * RING.r * .8, RING.y + Math.sin(a) * RING.r * .8, 60, .22); sound.event('tear', { gain: .25, pitch: 1.3 }); yield .42 } if (!go(1)) paper.circle(RING.x, RING.y, RING.r, { tear: true }) } })
  yield () => N.acted >= 1 && still(); gone(); yield .7
  if (!go(2)) yield * d.attempt({ id: 'cut2', kind: 'cut', at: () => room(110), say: SAY, secs: N.alone ? 9 : 17, fn: () => go(2),
    alone: function * () {                                     // the pale hand shows it once more, and this time it really cuts
      yield * waits(() => go(2)); if (go(2)) return; const q = room(118), g = pale = new OldHand(d, { ghost: true }); let a = 0, last = d.time, on = false; paper.other = () => ({ x: g.h.cut.x, y: g.h.cut.y, on: on && g.on }); yield * g.show({ x: q.x + q.r, y: q.y, pose: 'scissors', secs: 1.3 }); if (go(2)) { paper.other = null; g.vanish(); return }
      g.h.setGrip(true); on = true; g.follow(() => ({ x: q.x + Math.cos(a) * q.r, y: q.y - Math.sin(a) * q.r })); yield () => { a += (d.time - last > .1 ? 0 : d.time - last) * 2.3; last = d.time; return go(2) || a > TAU * 1.3 }; if (!go(2)) paper.circle(q.x, q.y, q.r); on = false; paper.other = null; g.h.setGrip(false); g.moveTo(q.x + q.r + 60, q.y + 30, .8)
    } })
  yield () => N.acted >= 2 && still(); yield N.alone ? 1.6 : .8
  if (!go(3)) yield * d.attempt({ id: 'cut3', kind: 'cut', at: () => room(110), say: SAY, secs: N.alone ? 8 : 17, fn: () => go(3),
    alone: function * () { yield * waits(() => go(3)); if (go(3)) return; const q = room(120); for (let i = 0; i < 3; i++) { paper.bulge(q.x + (i - 1) * 40, q.y + 10, 92, .3); sound.event('land', { gain: .3 + i * .1, pan: w.pan(q.x) }); yield .5 } if (!go(3)) paper.circle(q.x, q.y, q.r, { tear: true }) } })
  yield () => N.acted >= 3 && still(); { const t0 = d.time; yield () => still() && (d.time - Math.max(lastAct, t0) > (N.alone && !paper.S.length ? 2.5 : 5.5) && now() - paper.lastCut > 6 || gifts > 4 || d.time - t0 > 30) }

  // ---- 4. he stands up. The lights behind the paper go out
  phase = 'off'; sound.mood('silence', 2.4); d.rate.zoom = .22; d.to.zoom = 1.5; yield .5; yield * say('professor', 'I am looking through the wrong end.', { pause: 1 }); yield * say('professor', 'There is somebody behind the lamp.', { pause: .9 }); for (const f of cast) { f.look = null; f.mode = f.id === 'cat' ? 'sit' : 'cower' } yield * say('professor', 'He is standing up.', { pause: .4 }); night.to = 1; sound.event('pop', { gain: .5, pitch: .6 }); yield 1.1; phase = 'eye'
  let eh = null
  function open(h) {
    eh = h; phase = 'off'; let all = [h]
    if (h.r < 74) {   // too small, or cut into another hole: the paper tears wider, and he looks through every hole there is in front of his eye
      const x = clamp(h.ix, 124, FW - 124), y = clamp(h.iy, 124, FH - 124), B = [x - 116, y - 116, x + 116, y + 116], n = paper.circle(x, y, 116, { tear: true }); eh = { ix: x, iy: y, r: 116, box: B, at: Math.max(h.at, n?.at || 0) }
      all = paper.holes.filter(o => !o.gone && !o.patched && o.box[0] < B[2] && o.box[2] > B[0] && o.box[1] < B[3] && o.box[3] > B[1])
    }
    eye = new Eye(eh); const see = c => { for (const o of all) cover(c, o, 1); eye?.draw(c) }; see.one = true; for (const o of all) { o.lit = true; o.view = see } paper.sharp = false
  }
  yield * d.attempt({ id: 'eye', kind: 'cut', at: () => room(120), secs: 13, fn: () => !!eye, ghost: null,
    alone: function * () { yield * waits(() => eye); if (eye) return; const H = paper.holes.filter(h => !h.gone && !h.patched && h.r > 70).sort((a, b) => Math.hypot(a.ix - 600, a.iy - 440) - Math.hypot(b.ix - 600, b.iy - 440))[0]; if (H) { H.at = now() - 9; open(H) } else paper.circle(600, 430, 140, { tear: true }) } })
  paper.sharp = false; yield () => now() > eh.at + .75; yield .7
  sound.event('eye', { gain: 1.2, pan: w.pan(eh.ix) }); sound.event('gasp', { gain: .7 }); eye.to = 1; eye.rate = 21; d.photo('eye', .8); w.shake = .5; yield .16; eye.pt = .06; yield 1.25
  eye.rate = 34; eye.to = 0; yield .15; sound.event('eye', { gain: 1, pan: w.pan(eh.ix) }); yield .07; eye.rate = 24; eye.to = 1; yield .75
  { const b = hand.present > .5 ? hand.cut : { x: 600, y: 900 }, dx = b.x - eh.ix, dy = b.y - eh.iy, D = Math.hypot(dx, dy) || 1; eye.tx = dx / D * Math.min(1, D / 160); eye.ty = dy / D * Math.min(1, D / 160) } yield .55; eye.sqt = 1; eye.pt = 0; yield .95
  { const q = paper.patch(eh, {}); yield () => q.done; } eye = null; yield 1.9
  yield * say('baker', 'Whose turn was that?', { pause: 1.15 }); yield * d.card('angry', 'THAT WAS GOOD PAPER.', { secs: 2.9 }); yield .7
  // the hand that sticks them trembles
  { const H = paper.holes.filter(h => !h.gone && !h.patched && h.r > 14).sort((a, b) => b.area - a.area), T = H.slice(0, 2).reverse(); while (T.length < 2) { const q = room(60); T.unshift({ box: [q.x - 70 - T.length * 40, q.y - 60, q.x + 70 - T.length * 40, q.y + 60], ix: q.x, iy: q.y, r: 60 }) } T.sort((a, b) => (b.box[2] - b.box[0]) - (a.box[2] - a.box[0]))
    const old = new OldHand(d); old.trem = .75; for (let i = 0; i < 2; i++) { const h = T[i], x = (h.box[0] + h.box[2]) / 2, y = (h.box[1] + h.box[3]) / 2, last = i === 1; if (last && !h.box) continue; const q = paper.patch(h, { crooked: last && !!h.path, lead: () => ({ x: old.palm.x, y: old.palm.y - 30, k: 1.1 }) }); q.x = x; q.y = -400; const y1 = Math.min(y, 640); if (old.on) yield * old.moveTo(x, y1 - 120, 1.05); else yield * old.show({ x, y: y1 - 120, over: true, pose: 'open', size: 1.15, secs: 1.25 }); yield .22; old.moveTo(x, y1 + 24, .16); yield .13; paper.press(q); yield () => q.done; yield last ? .55 : .3; if (last) { h.lit = true; const c = { x: h.ix, y: h.iy }; h.view = (ctx, t) => { cover(ctx, h, 1); eyes(ctx, c.x + 6, Math.min(c.y + h.r * .32, h.box[3] - 24), clamp(h.r * .2, 9, 22), t, true, 0) } } }
    yield .3; old.hide(.8); yield 1.7 }

  // ================================================================= 7.3 stars
  const sheet = function * () { if (paper.free > .4) { paper.renew(); yield 1.1 } }     // hardly any paper left: he hangs up a new one
  yield * sheet(); phase = 'stars'; d.rate.zoom = .4; d.to.zoom = 1.22; d.flags.stars = []; sound.mood('dark', 3); const lamp = paper.lamp = { x: 330, y: 560, k: 0, r: 210 }, sky = []; let wish = { x: 330, y: 560 }, glowTo = .8; paper.sharp = true; paper.armT = 0
  const star = p => { if (phase !== 'stars' || !p || p.y > 640) return; if (sky.some(q => Math.hypot(q.x - p.x, q.y - p.y) < 20)) return; const s = paper.star(p.x, p.y, .85 + hash(sky.length * 7 + 3) * .5); if (!s) return; sky.push(s); N.star = d.time; d.flags.stars.push({ x: Math.round(p.x), y: Math.round(Math.min(p.y, 420)), s: s.s }); if (d.flags.stars.length > 40) d.flags.stars.shift() }
  paper.on.tap = star
  bg((function * () { while (true) { lamp.k += (glowTo - lamp.k) * .05; const D = Math.hypot(wish.x - lamp.x, wish.y - lamp.y), v = Math.min(D, Math.max(9, D * .1)); if (D > 1) { lamp.x += (wish.x - lamp.x) / D * v; lamp.y += (wish.y - lamp.y) / D * v + Math.sin(d.time * 9) * .8 } yield .016 } })())
  bg((function * () { let n = 0, i = 0; while (true) { yield () => i < sky.length; const s = sky[i++]; wish = { x: s.x, y: s.y + 6 }; yield * d.until(() => Math.hypot(lamp.x - s.x, lamp.y - s.y) < 26, 1.6); s.to = 1; sound.event('calm', { pitch: 1 + Math.min(1, n * .1), gain: 1.4, pan: w.pan(s.x) }); sound.event('pop', { gain: .14, pitch: 1.6 }); n++; yield .12 } })())
  bg((function * () { while (phase === 'stars') { yield .05; if (d.by === 'real' && d.calm >= 1) { star({ ...hand.cut }); d.printed() } } })())   // the camera: hold still for a moment
  yield .6; wish = { x: 600, y: 210 }; yield * say('lamplighter', 'Three little snips up there. I will do the rest.', { pause: .4 })
  const trio = [[440, 190], [610, 130], [770, 215]], free = p => !paper.open(p[0], p[1])
  yield * d.attempt({ id: 'stars', kind: 'cut', stars: true, more: { stars: true }, at: () => ({ x: 600, y: 200, r: 60 }), secs: 19, fn: () => sky.length >= 3 || sky.length && d.time - N.star > 9,
    ghost: () => ({ pose: 'scissors', path: [[440, 190, 0], [440, 190, 1], [440, 190, 0], [610, 130, 0], [610, 130, 1], [610, 130, 0], [770, 215, 0], [770, 215, 1]], secs: 3.4 }),
    alone: function * () { const g = pale = new OldHand(d, { ghost: true }); for (const p of trio) { if (sky.length >= 3) break; if (g.on) yield * g.moveTo(p[0], p[1], .8); else yield * g.show({ x: p[0], y: p[1], pose: 'scissors', secs: 1.3 }); g.h.setGrip(true); yield .16; sound.event('snip', { speed: 500 }); star({ x: p[0], y: p[1] }); yield .15; g.h.setGrip(false); yield .45 } g.vanish() } })
  { const t0 = d.time; yield () => still() && (d.time - Math.max(N.star || 0, t0) > 5 || d.time - t0 > 38) } glowTo = 0; for (const [x, y] of trio) if (d.flags.stars.length < 3) d.flags.stars.push({ x, y, s: 1 })

  // ================================================================= 7.4 the door
  phase = 'off'; yield * sheet(); phase = 'door'; d.to.zoom = 1.4; paper.low = true; paper.armT = 0; paper.on.tap = null; const inside = [], front = [], SAYDOOR = () => say('tilly', 'Cut a door. Down to the floor. The Baker is coming too.', { pause: .2 })
  function doorView(ctx) { for (const f of inside) if (f.alpha > 0) f.draw(ctx) } doorView.one = true
  function opened(D) { D ||= { x: 600, x0: 505, x1: 695, w: 190, top: 474 }; door = D; phase = 'through'; night.k = night.to = 1; st.leg = 1; st.legX = clamp(D.x + 28, 300, 900); for (const h of paper.holes) if (!h.gone && !h.patched && h.box[0] < D.x && h.box[2] > D.x && h.box[3] > 700) { h.lit = true; h.view = doorView } }
  function enter(h) {
    let D = paper.doorway(610); if (D && D.w >= 40) { if (D.w < 118 || D.top > 545) { const x = D.x, W = Math.max(132, D.w), H = Math.max(250, GROUND - D.top); phase = 'off'; paper.door(clamp(x, 80, FW - 80), W, H, { tear: true }); D = paper.doorway(610) } return opened(D) }
    if (h.box[3] + (d.finger || 0) > 470 && h.area > 5000 && h.box[1] < 690) { phase = 'off'; const W = clamp((h.box[2] - h.box[0]) * .86, 132, 420); paper.door(clamp(h.ix, 90, FW - 90), W, Math.max(190, GROUND - h.iy + 8), { tear: true }); D = paper.doorway(610); if (D) return opened(D); phase = 'door' }   // it reached the floor by itself. Paper does that
    h.lit = true; put(h, GIFTS[gifts++] || 'pass')
  }
  yield .4; yield * SAYDOOR(); let law = null
  const place = () => { const r = room(90), ok = x => { for (let y = 480; y < 760; y += 40) for (const u of [-100, 0, 100]) if (paper.open(x + u, y)) return false; return true }; return [600, 460, 740, 330, 870].find(ok) || 600 }
  yield * d.attempt({ id: 'door', kind: 'cut', more: { door: true }, at: () => ({ x: place(), y: 600, r: 100 }), secs: 30, fn: () => !!door, ghost: () => { const x = place(); return { pose: 'scissors', path: [[x - 98, 758, 0], [x - 98, 758, 1], [x - 94, 470, 1], [x + 94, 466, 1], [x + 98, 756, 1], [x + 98, 756, 0]], secs: 3.4 } },
    alone: function * () {                                     // the spike of a helmet comes through from behind
      yield * waits(() => door); if (door) return; const x = place(), P = [[x - 96, 752], [x - 92, 476], [x + 90, 470], [x + 97, 756]], L = [0]; for (let i = 1; i < 4; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); let s = 0, on = false, a = Math.PI, stuck = 0, last = d.time, tr = -9; const pos = q => { let i = 0; while (i < 2 && q > L[i + 1]) i++; const u = clamp((q - L[i]) / (L[i + 1] - L[i])); return { x: lerp(P[i][0], P[i + 1][0], u), y: lerp(P[i][1], P[i + 1][1], u), a: Math.atan2(P[i + 1][1] - P[i][1], P[i + 1][0] - P[i][0]) } }, me = { k: 0 }
      const spike = c => { const p = pos(s); if (me.k <= 0) return; c.save(); c.translate(p.x, p.y); c.rotate(p.a * 0 + Math.sin(d.time * 26) * .05 * stuck); c.scale(me.k * 1.7, me.k * 1.7); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-15, 5); c.lineTo(-3, -5); c.lineTo(0, -52); c.lineTo(4, -5); c.lineTo(15, 5); c.closePath(); c.fill(); c.fillStyle = '#000'; c.beginPath(); c.moveTo(-9, 3); c.lineTo(-3.4, -8); c.lineTo(0, -47); c.lineTo(3.6, -8); c.lineTo(9, 3); c.closePath(); c.fill(); c.beginPath(); c.arc(0, -4, 6, 0, TAU); c.fill(); c.restore() }
      for (let i = 0; i < 2; i++) { paper.bulge(P[0][0], P[0][1] - 40, 60, .2); sound.event('land', { gain: .35, pan: w.pan(x) }); yield .55 } sound.event('prick', { gain: 1.4 }); paper.over.push(spike); const t0 = d.time; yield () => (me.k = clamp((d.time - t0) / .12)) >= 1; yield .8; stuck = 1; paper.other = () => { const p = pos(s); return { x: p.x, y: p.y, on } }; on = true; last = d.time
      yield () => { const dt = Math.min(.05, d.time - last); last = d.time; const c = L.some(l => Math.abs(l - s) < 16 && l > 1 && l < L[3]) ? 90 : 300; s = Math.min(L[3], s + c * dt); if (d.time - tr > .5) { tr = d.time; sound.event('tear', { gain: .3, pitch: 1.15, pan: w.pan(pos(s).x) }); sound.event('snip', { speed: 500 }) } return s >= L[3] || door }
      on = false; paper.other = null; paper.over = paper.over.filter(f => f !== spike); law = new Fig('constable', { x, y: 754, s: 1, dir: 1, mode: 'idle' }); inside.push(law); cast.push(law); if (!door) paper.door(x, 194, 286); if (!door) opened(paper.doorway(610) || { x, w: 190, x0: x - 95, x1: x + 95, top: 474 })
      yield 1.5; law.look = blade(); yield .7; yield * say('constable', 'I have found the exit.', { from: { x, y: 470 }, pause: .7 }); yield * say('constable', 'I have arrested it.', { from: { x, y: 470 }, pause: .8 })
    } })
  gone(); sound.mood('dark', 1); const X = door.x, side = -1, Z = X - door.w * .2; d.rate.zoom = .6; d.to.zoom = 1.5; let glow = 0
  const PL = { tilly: 474, mayor: 398, baker: 312, widow: 222, fiddler: 150, professor: 890, constable: 968, lamplighter: 1046, cat: 536 }, off = () => st.legX - 600   // where they stand on the other side
  // they have been standing there the whole time
  const ORDER = ['tilly', 'fiddler', 'widow', 'mayor', 'professor', 'lamplighter', 'constable', 'baker', 'cat'].filter(id => !(law && id === 'constable')), slots = []; for (let k = 0; slots.length < ORDER.length && k < 14; k++) for (const s of [-side, side]) { const x = X + s * (door.w / 2 + 84 + k * 100); if (x > 44 && x < FW - 44) slots.push(x) }
  // light falls through the door onto the paper around it. Painted once and kept until there is another hole: with twenty holes this alone took 100 ms per picture
  const shine = Object.assign(document.createElement('canvas'), { width: FW, height: FH }), sg = shine.getContext('2d'); let shone = ''
  paper.over.push(c => {
    if (glow < .01) return; const L = paper.holes.filter(h => h.view === doorView && !h.gone), key = glow.toFixed(2) + L.map(h => h.id).join()
    if (key !== shone) { shone = key; sg.globalCompositeOperation = 'source-over'; sg.clearRect(0, 0, FW, FH); for (const [y, R, a] of [[610, 760, .3], [800, 420, .16]]) { const g = sg.createRadialGradient(X, y, door.w * .3, X, y, R); g.addColorStop(0, `rgba(255,255,255,${a * glow})`); g.addColorStop(.45, `rgba(255,255,255,${a * .52 * glow})`); g.addColorStop(1, 'rgba(255,255,255,0)'); sg.fillStyle = g; sg.fillRect(0, 0, FW, FH) } sg.globalCompositeOperation = 'destination-out'; sg.fillStyle = '#000'; for (const h of L) sg.fill(h.path) }
    c.drawImage(shine, 0, 0) })
  ORDER.forEach((id, i) => { const f = new Fig(id, { x: slots[i] ?? (i % 2 ? 60 : 1140), y: 796 + (i % 3) * 9, s: 1.24, alpha: 0 }); f.dir = f.x < X ? 1 : -1; if (id === 'mayor') f.p.short = true; front.push(f); cast.push(f) }); const F = id => front.find(f => f.id === id)
  paper.over.push(c => { for (const f of front) if (!f.in && f.alpha > 0) f.draw(c) }); yield () => now() > paper.lastOpen + .5; { const t0 = d.time; yield () => { const q = clamp((d.time - t0) / 1.5); glow = smooth(0, .7, q); front.forEach((f, i) => { f.alpha = smooth(i * .05, .6 + i * .05, q) }); return q >= 1 } }
  for (const f of front) f.look = { x: X, y: 560 }; yield 1.5; for (const f of front) f.look = null
  if (law) { law.to = PL.constable + off(); law.fast = 1.4; law.y = GROUND; law.then = () => { law.dir = -1 } }
  // over the threshold: smaller with every step, and behind the edge of the paper
  function * pass(f, wait = 0, at = Z, S = f.s) { const x0 = f.x, s0 = f.s; f.run = f.id === 'tilly' || f.id === 'cat'; f.fast = f.run ? .8 : 1.75; f.to = at; yield () => { f.s = lerp(s0, S, clamp(Math.abs(f.x - x0) / (Math.abs(at - x0) || 1))); return f.to == null }; if (wait) return; yield * step(f) }
  function * step(f) {
    const t0 = d.time, y0 = f.y, s0 = f.s, cat = f.id === 'cat', to = PL[f.id] + off(); f.look = null; f.mode = 'idle'; f.fast = f.id === 'tilly' ? 1.5 : 1.25; f.run = false; f.to = to; f.then = () => { f.then = null; f.dir = PL[f.id] < 600 ? 1 : -1 }
    yield () => { const q = clamp((d.time - t0) / 1.1), e = smooth(0, 1, q); f.y = lerp(y0, GROUND, e); f.s = lerp(s0, 1, e); if (q > .22 && !f.in) { f.in = true; inside.push(f); sound.event('step', { gain: cat ? .2 : .5, pan: w.pan(X) }) } return q >= 1 }
    if (cat) { yield () => f.to == null; yield .5; const h0 = d.time; sound.event('hop', { gain: .5 }); yield () => { const q = clamp((d.time - h0) / .36); f.y = lerp(GROUND, 700, q) - Math.sin(q * Math.PI) * 46; return q >= 1 }; f.mode = 'sit'; sound.event('creak', { gain: .25 }) }
  }
  const send = f => bg(pass(f)); for (const id of ['tilly', 'fiddler', 'widow']) { send(F(id)); yield id === 'tilly' ? 1.7 : 1.15 }
  { const m = F('mayor'); yield .9; yield * pass(m, 1); m.dir = side; m.look = { x: X, y: 300 }; m.p.hatOff = 0; yield .8; yield * say('mayor', 'Now I fit through doors.', { from: { x: X, y: door.top > 124 ? door.top - 2 : 480 }, pause: .35 }); m.look = null; bg(step(m)); yield 1.2 }
  for (const id of ['professor', 'lamplighter', 'constable']) { const f = F(id); if (!f) continue; send(f); yield 1.25 }
  { const b = F('baker'), tight = door.w < 176; yield 1; yield * (tight ? pass(b, 1, X, clamp(door.w / 108, 1.24, 1.56)) : pass(b, 1)); b.dir = side
    if (tight) {
      let W0 = door.w, push = 0; b.y = 790; sound.event('land', { gain: .5 }); sound.event('creak', { gain: .6 }); b.think = () => { b.rot = Math.sin(b.t * 17) * .035 * (1 + push); b.x = X + Math.sin(b.t * 23) * 1.8 }; paper.bulge(X - W0 * .5 - 26, 660, 54, 99, .9); paper.bulge(X + W0 * .5 + 26, 660, 54, 99, .9); yield 1.3; b.look = blade(); yield .6; yield * say('baker', 'Wider.', { from: () => ({ x: X, y: Math.min(560, door.top - 2) }), pause: .3 }); paper.sharp = true
      const wide = () => (paper.doorway(610)?.w || W0) > W0 + 22 || paper.holes.some(h => h.born > t1 && !h.gone) || paper.S.some(q => q.end > t1 && q.len > 110 && q.P.some(o => Math.abs(o.x - X) < W0 / 2 + 150 && o.y > door.top - 90)), t1 = now(); yield * d.attempt({ id: 'wider', kind: 'cut', at: () => ({ x: X + W0 * .5 + 30, y: 640, r: 46 }), secs: 11, fn: wide, alone: function * () { push = 2; for (let i = 0; i < 2; i++) { sound.event('creak', { gain: .7 }); yield .5 } } })
      paper.door(X, Math.max(W0 + 62, paper.doorway(610)?.w || 0), GROUND - Math.min(door.top, 505) + 3, { tear: true }); for (const k of paper.bumps) k.end = 0; sound.event('pop', { gain: .9 }); b.think = null; b.look = null; b.rot = 0; b.mode = 'land'; for (const h of paper.holes) if (!h.gone && !h.patched && h.box[3] > 700) { h.lit = true; h.view = doorView } yield .9
    } b.mode = 'idle'; if (!tight) { b.look = { x: X + side * door.w * .5, y: 560 }; yield .8; b.look = null } { const c = F('cat'); c.run = false; c.fast = 2.1; c.to = Z } bg(step(b)); yield 1.5 }
  { const c = F('cat'); yield () => c.to == null; c.mode = 'sit'; c.look = blade(); yield 1.5; c.look = null; yield .3; c.dir = side; yield * step(c); yield 1 }

  // ---- after them, through the door
  paper.sharp = false; phase = 'done'; hand.unlock(); d.figures = ['open']; hand.setPose('open'); const x0 = st.legX; st.lift = 1; inside.length = 0
  for (const id of SOULS) { const a = w.add(id, PL[id] + off(), PL[id] < 600 ? 1 : -1, id === 'cat' ? { y: 700 } : undefined); a.scripted = true; a.minds = false; a.act('lookup', 99); if (id === 'cat') a.act('sit', 99); if (id === 'mayor') a.p.short = true }
  paper.through(X, 660, 2.6); { const t0 = d.time; yield () => { const e = smooth(0, 1, (d.time - t0) / 2.6); st.legX = lerp(x0, 600, e); for (const a of w.actors) a.x = PL[a.soul] + off(); return e >= 1 } } sound.mood('silence', 2.5); yield 1.1
  sound.event('creak', { gain: .45 }); { const t0 = d.time; w.get('cat').lookAt = { x: 474, y: 760 }; yield () => { const e = d.time - t0; st.swing = -Math.min(560, 26 * e * e); return e > 4.3 } } w.remember(); d.to.exposure = 0; yield 1.1; d.black = true; d.look.exposure = d.to.exposure = 1

  // ---- the pause card
  d.whisper('Lower your arm. It takes a moment to find the glasses.'); { const c0 = d.time; bg((function * () { yield 1; let was = d.down; yield () => { const hit = d.down && !was; was = d.down; return hit || d.time - c0 > 9 }; d.skip = true })()) } yield * d.card('angry', 'INTERMISSION. THE MANAGEMENT RECOMMENDS SITTING DOWN.', { secs: 9, loose: false }); d.whisper(null); LOOK.spill = 0; yield .4
}
