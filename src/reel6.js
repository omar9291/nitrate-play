// REEL SIX. The film has burned and the lamp is still on. After the film comes: a hand, a kite, the credits, and somebody who does not want them.
// Then the bare white. The light keeps what holds still, and people who have nothing left move into the shadows of a hand.
import { FW, FH, TAU, FILM_FPS, clamp, lerp, smooth, damp, hash } from './const.js'
import { tr } from './lang.js'
import { SOULS } from './world.js'
import { CAST } from './puppets.js'
import { Hand, drawHand2D } from './hand.js'
import { OldHand } from './oldhand.js'
import { drawCredits, measure, wrap } from './titles.js'
import { dist } from './script.js'
import { creditRows, drawCreditStills } from './souvenir.js'
import { credits, lines } from './ending.js'
import { Stamps, outlined } from './stamps.js'
import { SCRIBBLE } from './director.js'

const PHYSICS = 'In a silent picture, whatever is on the card has happened. That is physics.'
// whoever went into the light has been here since the fire. One sentence each
const LOST = { baker: 'Plenty of light. No oven.', widow: 'They told me it would be brighter.', constable: 'I have been guarding this. I do not know what it is.', mayor: 'I have been in office here since the fire. Nobody voted.', professor: 'I have counted everything. There is one.', fiddler: 'Good acoustics. No audience.', lamplighter: 'Nothing here for me to light.', cat: '...' }
export const PALE = { baker: [905, 700], widow: [140, 330], constable: [1085, 420], mayor: [960, 425], professor: [300, 420], fiddler: [165, 700], lamplighter: [745, 350], cat: [470, 250] }   // the feet. Above every head there is room for a sentence

// how long the hand of the player has done nothing. Whoever only watches does not have to wait for his own help
const REST = { t: 0, x: 0, y: 0 }, rest = d => d.time - REST.t
function * watching(d) { REST.t = d.time; yield () => { const p = d.hand.palm; if (d.handIn() && Math.hypot(p.x - REST.x, p.y - REST.y) > 24) { REST.x = p.x; REST.y = p.y; REST.t = d.time } return false } }

export function * reel6(d) {
  const { w } = d, saved = [...new Set([...(d.seated || []), ...w.saved])], tilly = saved.includes('tilly'); d.enter(6, { blank: 1 }); d.lower = false; d.quiet = d.bare = true; d.tone('card', 9); d.rate.zoom = .28; d.to.zoom = 1; d.on?.burned?.(); d.bg(watching(d)); yield 5.5
  const kite = yield * afterTheFilm(d, saved, tilly); yield * notYet(d, saved, tilly, kite)
  yield * noReelSix(d, saved); const t = yield * theFirstOne(d, saved); yield * town(d, t); yield * whoMadeThat(d, t); yield * blackPaper(d, t)
  w.remember()
}

// ---------------------------------------------------------------- 6.1 the hall after the film. A small hand waves, or the kite comes back
function * afterTheFilm(d, saved, tilly) {
  const { w, sound, hand } = d
  if (tilly) {
    sound.mood('elegy', 2); yield 2.5
    d.small = { on: true, t: 0, wave: 0 }; sound.event('hop', { gain: .3 }); yield 3.4                       // a small hand rises from row A
    d.small.wave = 1; sound.theme('tilly', 'violin soft major'); d.whisper('Wave back.'); d.task = { id: 'waveback', kind: 'waveback', at: () => d.small.at || { x: 420, y: 520 } }
    const near = () => d.small.at && dist(hand.palm, d.small.at) < 330; let shook = false; const off = hand.on('shake', () => shook = true)
    yield * d.held(() => near() || shook, .8, 25); off?.(); d.whisper(null); d.task = null; d.small.touch = 1; sound.event('moon'); sound.mood('finale', 1); d.flags.waved = true; d.photo('wave', 3.2); yield 6.5
    d.small.pose = d.flags.learned || 'rabbit'; sound.event('snap', { gain: .3 }); yield 3.4; if (saved.includes('mayor')) { sound.event('laugh', { gain: .3, pan: -.4 }); d.tell('mayor', '...Ha.', 3.2) } yield 3.6; d.whisper(null); d.small.pose = 'open'; yield 1.2; return null
  }
  // no small hand. But the kite was in no fire: it was in your hand first
  const left = SOULS.length - saved.length; sound.mood('elegy', 2); yield 2; d.whisper(saved.length ? (left > 1 ? left + ' seats in row A stay empty. One of them is a small one.' : 'One seat in row A stays empty. It is a small one.') : 'Nobody came out of the picture.'); yield 5; d.whisper(null)
  w.use(d.prepare('white')); w.grav = 0; w.cut(600); d.tone('card', 99); d.black = false; const kite = w.put('kite', 640, -90, { r: 70, s: 1.9, cy: 70 })
  kite.think = (k, dt) => { const y = kite.rest || 470; kite.vy = damp(kite.vy, clamp((y - kite.y) * .8, -90, 78), 2, dt); kite.vx = damp(kite.vx, Math.sin(d.time * 1.7) * 62 + (clamp(kite.x, 200, 1000) - kite.x) * .6, 2, dt); kite.rot = damp(kite.rot, Math.sin(d.time * 1.7) * .3, 3, dt) }
  d.lens = c => { c.fillStyle = '#fff'; c.fillRect(0, 0, FW, FH); kite.draw(c) }; d.rate.blank = 5; d.to.blank = 0; sound.event('kite'); yield 3.2
  d.task = { id: 'kite2', kind: 'grab', at: () => kite.body() }; const got = yield * d.until(() => kite.state === 'held', 16); d.task = null
  if (got) { sound.theme('tilly'); yield 1.6; d.whisper('Keep it. She will want it back.') } else { kite.rest = 1400; d.whisper('It will still be here tomorrow.') }
  sound.mood('finale', 1.5); yield 6.5; d.whisper(null); if (!got) { kite.live = false; return null } return kite
}

// ---------------------------------------------------------------- the credits, printed on the bare light. They get as far as the names
function * notYet(d, saved, tilly, kite) {
  const { sound } = d, R = creditRows(d.stills), E = [{ head: 'KLEINLICHT' }, { gap: 40 }]
  for (const id of SOULS) E.push({ left: CAST[id].name, right: saved.includes(id) ? 'row A' : 'went into the light' })
  E.push({ gap: 40 }, { left: 'THE HAND', right: 'YOU' }, ...R.slice(0, 2), { gap: 30 }, { left: 'People carried', right: String(d.stats.lifted) }, { left: 'People dropped into the river', right: String(d.stats.dropped) }, { left: 'Wars', right: '1' }, { left: 'Moons lit', right: '1' }, ...R.slice(2), { gap: 30 }, { left: 'Directed by', right: 'he went home in reel four' }, { gap: 40 }, { head: saved.length === 9 ? 'EVERY SEAT IS TAKEN' : saved.length ? 'THE FILM RUNS AGAIN TOMORROW' : 'THE SEATS ARE STILL EMPTY' })
  sound.mood('credits', 2); if (saved.length) sound.event('applause', { gain: .8 }); d.to.house = .55
  if (tilly) yield * credits(d, E, { stop: { after: 7, hand: true, line: 2 } }); else yield * fromBehindHerName(d, E, kite)
  d.to.house = 0; sound.mood('silence', .3); yield .6; if (tilly) { yield * d.says('tilly', 'Not yet.'); yield .8 }
}
// Nobody saved her. The roll stops by itself at TILLY ... went into the light, the line sags, and she climbs out from behind it
function * fromBehindHerName(d, E, kite) {
  const { w, sound } = d, me = 2, X = 452, c = { entries: E, y: 0, v: 78 }, e = E[me]; if (!w.set || w.set.id !== 'white') { w.use(d.prepare('white')); w.grav = 0 } w.cut(600); d.tone('card', 99); d.black = false; d.rate.blank = 5; d.to.blank = 0
  const line = () => lines(c).find(l => l.i === me).y, a = w.add('tilly', X, 1, { y: 2000 }), S = { up: 0, front: false, mode: 'climb', sag: 0, to: 0, v: 0, hang: false }; Object.assign(a, { scripted: true, locked: true, ever: true, minds: false, pale: 0 }); a.z = 5
  a.step = dt => { a.p.mode = S.mode; a.p.speed = 0; a.p.vel = { x: 0, y: S.hang ? 200 : 0 }; a.p.look = S.look || null }
  let last = d.time, on = true; d.bg((function * () { yield () => { const dt = Math.min(.05, d.time - last); last = d.time; c.y = Math.max(0, c.y + c.v * dt); S.v += ((S.to - S.sag) * 130 - S.v * 9) * dt; S.sag += S.v * dt; for (let i = me; i < E.length; i++) { E[i].sag = Math.max(0, S.sag - (i - me) * 27); E[i].sagX = X } const y = line() + e.sag - 13; a.x = X; a.y = S.hang ? y + a.h * .97 : y + (1 - S.up) * (a.h + 26); return !on } })())
  d.lens = g => {
    g.fillStyle = '#000'; g.fillRect(0, 0, FW, FH); drawCredits(g, c.y, E); g.globalCompositeOperation = 'difference'; g.fillStyle = '#fff'; g.fillRect(0, 0, FW, FH); g.globalCompositeOperation = 'source-over'; drawCreditStills(g, c.y, E, d.stills)
    if (a.y < 1600) { if (S.front) { outlined(g, a, 3.4); a.draw(g) } else { g.save(); g.beginPath(); g.rect(0, 0, FW, line() + e.sag - 14); g.clip(); a.draw(g); g.restore() } } if (kite?.live) kite.draw(g); if (a.emo) a.emo = null
  }
  yield 6.6; let t0 = d.time; const from = c.y, end = c.y + (line() - 455); yield () => { const q = clamp((d.time - t0) / 2.4), s = 1 - (1 - q) * (1 - q); c.v = 0; c.y = lerp(from, end, s); return q >= 1 }                                            // it runs out of breath
  sound.mood('silence', .5); yield .9; S.to = 34; sound.event('creak', { gain: .5 }); yield .9; S.to = 48; sound.event('creak', { gain: .4, pitch: 1.2 }); yield .5
  const rise = function * (to, secs) { const u = S.up, t = d.time; yield () => { const q = clamp((d.time - t) / secs); S.up = lerp(u, to, smooth(0, 1, q)); return q >= 1 } }
  S.mode = 'climb'; yield * rise(.32, .5); S.mode = 'lookup'; yield .5; a.p.facing = -1; yield .6; a.p.facing = 1; yield .45                                                       // bow and eyes first
  S.mode = 'climb'; S.to = 58; sound.event('creak', { gain: .3 }); yield * rise(1, .8); S.front = true; S.to = 50; S.mode = 'idle'; sound.event('land', { gain: .4 }); sound.theme('tilly', 'soft'); yield .7; S.mode = 'sit'; yield .5
  yield * d.says('tilly', 'I did. It is quite roomy.', { at: { x: X + 268, y: line() + 2 } }); yield .7
  if (kite?.live) {                                             // hers first, then the work
    a.p.facing = kite.x < a.x ? -1 : 1; S.mode = 'lookup'; S.look = kite; yield .7; if (w.held === kite) { w.held = null; sound.event('snap', { gain: .5 }) } kite.state = 'free'; kite.grab = false; kite.fixed = true; kite.think = null; const k0 = { x: kite.x, y: kite.y }; t0 = d.time; S.mode = 'cheer'; sound.event('kite')
    yield () => { const q = clamp((d.time - t0) / .9), s = smooth(0, 1, q); kite.x = lerp(k0.x, a.x + 26 * a.p.facing, s); kite.y = lerp(k0.y, a.y - 150, s) - Math.sin(q * Math.PI) * 50; kite.s = lerp(1.9, .8, s); kite.rot = Math.sin(q * 9) * .25 * (1 - q); return q >= 1 }
    kite.live = false; a.p.also = 'kite'; S.mode = 'idle'; yield 1
  }
  S.mode = 'lookup'; S.look = { x: X, y: 900 }; yield .7; S.look = null; S.hang = true; S.mode = 'climb'; S.to = 96; sound.event('grab', { gain: .6 }); sound.event('creak', { gain: .7 }); yield .9   // now with her whole weight
  for (const [k, p] of [[132, 1], [150, 1.15]]) { S.to = 70; yield .28; S.to = k; sound.event('creak', { gain: .7, pitch: p }); yield .5 }
  t0 = d.time; yield () => { const t = d.time - t0; c.v = -200 * smooth(0, .4, t) - 520 * smooth(.6, 1.7, t); S.to = 110; return c.y <= 0 || a.y > 1160 }
  c.y = 0; yield .05; on = false; w.actors = []; d.rate.blank = 9; d.look.blank = d.to.blank = 1; d.lens = 0; d.black = true; sound.event('snap', { gain: 1 }); sound.event('drop', { gain: .8 })
}

// ---------------------------------------------------------------- 6.2 there is no reel six
export function * noReelSix(d, seated) {
  const { w, sound } = d, hall = [...new Set([...seated, 'tilly'])]; d.scene('white', { grade: 'bare' }); w.grav = 0; d.rate.blank = 5; d.to.blank = 0; d.to.zoom = 1.3; d.rate.zoom = .5; d.hall = hall; d.quiet = d.bare = true
  for (const id of SOULS) if (!hall.includes(id)) { const [x, y] = PALE[id], a = w.add(id, x, x < 600 ? 1 : -1, { y }); a.scripted = true; a.minds = false; a.ever = false; a.pale = 1; a.wasPale = true; a.wish = { x, y, free: true } }
  yield 1; let on = true, glue = false; const t0 = d.time; sound.event('drop', { gain: 1 })
  d.bg((function * () { yield 1.9; if (!on) return; if (hall.includes('professor')) d.tell('professor', PHYSICS, 5.4); else fromTheWhite(d, 'professor', PHYSICS, 5.4); yield 5.5; if (!on) return; d.tell('tilly', 'Then take a word off.', 3); yield 1.7; if (on) d.whisper({ mouse: 'Pinch the word NO and pull it off.', real: 'Pinch the word NO and pull it off.', touch: 'Put your finger on the word NO and pull it off.' }); yield () => !on || d.time - t0 > 14 && rest(d) > 5 && !d.cardNow?.word; if (!on) return; glue = true; d.whisper(null); yield * d.peel('NO') })())
  yield * d.strike('THERE IS NO REEL SIX.', 'NO', { size: 122, y: 410, keep: true, say: null, secs: 26, alone: function * () { on = false; glue = true; d.whisper(null); yield * d.peel('NO') } }); on = false; d.whisper(null)
  if (glue) { d.tell('tilly', 'Old glue.', 2.2); yield 2.1 } sound.event('gong', { gain: .6 }); yield .7; d.bare = d.quiet = false; yield * d.dropCard(.8); d.whisper(null)
}
// he is in no seat. He is behind the card, and so pale that he can be read on black
function fromTheWhite(d, id, txt, secs) {
  const c = d.cardNow, L = c?.sheet, a = d.w.get(id); if (!L || !a) return d.tell('tilly', txt, secs); const draw = L.draw, t0 = d.time, C = Object.assign(document.createElement('canvas'), { width: 400, height: 520 }), g = C.getContext('2d'); let n = -1; const cut = ['In a silent picture, whatever is on the', 'card has happened. That is physics.']
  L.draw = ctx => {
    draw.call(L, ctx); const t = d.time - t0, k = smooth(0, .5, t) * (1 - smooth(secs - .4, secs, t)); if (k <= 0) return; const f = Math.floor(t * FILM_FPS); if (f !== n) { n = f; a.p.mode = 'talk'; a.p.facing = 1; a.p.update(1 / FILM_FPS); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, 400, 520); a.p.draw(g, 200, 500, 1.35); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#d9d2c2'; g.fillRect(0, 0, 400, 520); g.globalCompositeOperation = 'source-over' }
    ctx.save(); ctx.globalAlpha = k * .8; ctx.beginPath(); ctx.rect(0, 0, FW, 846); ctx.clip(); ctx.drawImage(C, 60, 480 + (1 - k) * 60); ctx.restore(); ctx.save(); ctx.globalAlpha = k; cut.forEach((l, i) => SCRIBBLE(ctx, l, 720, 748 + i * 42, i, 34)); ctx.restore()
  }
}

// ---------------------------------------------------------------- the people of the white. They float, they run on nothing, they move in
const BIZ = { tilly: 'idle', baker: 'idle', widow: 'idle', constable: 'lookup', mayor: 'talk', professor: 'lookup', fiddler: 'play', lamplighter: 'lookup', cat: 'sleep' }
class Town {
  constructor(d, P) {
    this.d = d; this.w = d.w; this.P = P; this.n = 0; this.made = 0; this.t0 = null; this.tLast = d.time; this.q = []; this.did = new Set(); this.found = new Set(); this.on = true; this.open = false; this.last = d.time; this.look = null; this.lookT = 0; this.points = null; this.jobs = []
    const w = this.w; for (const a of w.actors) { this.tame(a); if (a.wasPale && a.ever) later(this, .5, () => this.find(a)) } w.on.touched = a => this.find(a); w.on.grab = b => { if (b.p) { this.leave(b); d.stats.lifted++ } }; w.on.drop = b => { if (b.p) this.dropped(b) }
    P.on.stamp = p => { d.handRest = d.time + 14; this.stays(p) }; P.on.moved = (p, dx, dy) => { for (const a of w.actors) if (a.spot?.piece === p && a.state === 'ground') { a.x += dx; a.y += dy } }; P.on.gone = (p, why) => this.gone(p, why)
    d.bg((function * (T) { yield () => { const dt = Math.min(.06, d.time - T.last); T.last = d.time; if (T.on) T.tick(dt); return !T.on } })(this))
  }
  // somebody of the white: hands do not frighten him any more, and he walks on nothing when he has somewhere to go
  tame(a) {
    if (a.tame) return a; a.tame = true; a.wasPale ??= a.pale > 0; a.minds = false; a.scripted = true; const base = a.float
    a.float = dt => {
      const to = a.wish, s = a.spot, l = to ? Math.hypot(to.x - a.x, to.y - a.y) : 0; base.call(a, dt); if (a.state !== 'float' || !to) return
      if (a.haste && l > 26) { const y = s?.land && Math.abs(to.x - a.x) > 30 ? Math.min(to.y - 40, a.y + 400) : to.y, m = Math.hypot(to.x - a.x, y - a.y) || 1, v = clamp(m * 2.1, 60, a.haste); a.vx = damp(a.vx, (to.x - a.x) / m * v, 5, dt); a.vy = damp(a.vy, (y - a.y) / m * v, 5, dt); if (Math.abs(a.vx) > 46 && a.id !== 'fiddler' || Math.abs(a.vx) > 90) { a.p.mode = v > 170 ? 'run' : 'walk'; a.p.speed = Math.max(70, Math.abs(a.vx)); a.rot *= .8 } return }
      if (l < 60) { a.haste = 0; if (a.biz) { a.p.mode = a.biz; a.p.speed = 0 } if (a.face) a.p.facing = a.face } a.p.look = this.lookT > 0 && this.look ? this.look : a.lookAt || null
    }; return a
  }
  get people() { return this.w.actors.filter(a => a.live) }
  black(id) { const a = this.w.get(id); return a?.live && a.ever && a.pale < .3 ? a : null }
  // a little scene beside the others. Its own list, because this is asked for from inside other scenes too
  go(gen) { const j = { stack: [gen], wait: 0, cond: null }; this.jobs.push(j); return j }
  // a sentence never lies on a face: it looks for the emptiest place above the one who speaks
  lay(a, again) {   // again: somebody has moved under the line since. It slides aside if that helps
    const { w, d } = this, s = a.say, z = s.loud ? 1.3 : 1, L = tr(s.text).split('\n').flatMap(t => wrap(t, 38 * z, 620, { font: 'hand' })), W = Math.max(...L.map(l => measure(l, 38 * z, { font: 'hand' }))) + 34, h = L.length * 44 * z, f = w.toFilm(a.x, a.y - a.h), y0 = Math.max(48 + h, f.y - 24), B = []
    for (const o of this.people) for (const q of o.haste > 20 && o.wish ? [o, o.wish] : [o]) { const p = w.toFilm(q.x, q.y), r = o.id === 'cat' ? 40 : o.h * .2 + 8; if (p.x > -80 && p.x < FW + 80) B.push([p.x - r, p.y - o.h - 6, p.x + r, p.y - o.h * .55, 5], [p.x - r, p.y - o.h * .55, p.x + r, p.y, 1.6]) }
    const H = d.hand; if (H.present > .4 && H.solid && H.count) B.push([...H.box, .35]); for (const p of this.P.list) if (p.kind !== 'bird') { const q = w.toFilm(p.x + p.ox, p.y + p.oy); B.push([q.x, q.y, q.x + p.W, q.y + p.H, .06]) }
    const cost = (x, y) => { let m = 0; for (const [l, t, r, b, k] of B) { const u = Math.min(x + W / 2, r) - Math.max(x - W / 2, l), v = Math.min(y + 12, b) - Math.max(y - h, t); if (u > 0 && v > 0) m += u * v * k } return m }
    if (again && cost(...s.to) < 1700) return; let best = null, bd = 1e12; const Y = [], feet = w.toFilm(a.x, a.y).y + 26 + h; for (let y = y0; y > 40 + h && y > y0 - 230; y -= 16) Y.push([y, (y0 - y) * 26]); for (let y = feet; y < Math.min(800, feet + 90); y += 16) Y.push([y, 1500 + (y - feet) * 26])   // above the head, or else below the feet
    for (const [y, far] of Y) for (let i = -9; i <= 9; i++) { const x = clamp(f.x + i * W * .07, 36 + W / 2, Math.max(36 + W / 2, FW - 36 - W / 2)); const m = Math.abs(x - f.x) * 7 + far + cost(x, y); if (m < bd) { bd = m; best = [x, y] } }
    best ||= [clamp(f.x, 36 + W / 2, FW - 36 - W / 2), y0]; if (again) { const now = cost(...s.to), then = cost(...best); if (then < now * .4 && now - then > 1400) { s.to = best; s.moved = (s.moved || 0) + 1 } return }
    s.L = L; s.w = W - 34; s.at = [best[0], 0]; s.top = best[1]; s.to = best; s.laid = d.time
  }
  // ---- places
  leave(a) { if (a.spot) { a.spot.who = null; a.spot = null } a.ledge = null }
  put(a, s, biz = 'idle', face) { if (!s) { this.home(a, 160); return a } this.leave(a); a.spot = s; s.who = a; a.biz = biz; a.face = face ?? s.face; a.haste = 260; if (a.state === 'ground') { const p = s.piece; if (s.land && Math.abs(a.x - p.x - s.x) < 30 && Math.abs(a.y - p.y - s.y) < 40) { a.act(biz); return a } a.state = 'float'; a.vy = -160; a.palm = null } this.aim(a); return a }
  aim(a) { const s = a.spot; if (!s) return; const x = s.piece.x + s.x, y = s.piece.y + s.y; a.wish = { x, y: y + (s.land ? 8 : 0), free: !s.land || Math.abs(x - a.x) > 24 } }
  home(a, haste = 0) {                                          // the emptiest place in the white
    this.leave(a); let best = null, bd = -1; for (let i = 0; i < 60; i++) { const x = 90 + hash(i * 3 + a.x + this.n * 7 | 0) * 1020, y = lerp(Math.min(a.h + 170, 440), 730, hash(i * 5 + a.y | 0)); let m = Math.min(260, 40 + Math.hypot(x - a.x, y - a.y) * -.18 + 200); for (const o of this.people) if (o !== a) { const q = o.wish || o; m = Math.min(m, Math.hypot((q.x - x) * 1.15, (q.y - y) * .8)) } for (const p of this.P.list) { const c = Math.max(Math.abs(p.x - x) - 130 * p.s, Math.abs(p.y + 40 - y + a.h / 2) - 230 * p.s); m = Math.min(m, Math.max(0, c + 60)) } for (const o of this.people) if (o.say?.at && Math.abs(o.say.at[0] - x) < o.say.w / 2 + 50 && y > o.say.top - 110 && y - a.h < o.say.top + 20) m -= 90; if (m > bd) { bd = m; best = { x, y, free: true } } }
    a.wish = best; a.biz = BIZ[a.soul]; a.face = 0; a.haste = haste; if (a.state === 'ground') { a.state = 'float'; a.vy = -120; a.palm = null }
  }
  spot(p, name, land) { return p.spots.find(s => !s.who && p.y + s.y > 140 && (name ? s.name === name : land == null || s.land === land)) }
  dropped(a) {                                                  // where you let somebody go, there he looks for a seat
    let best = null, bd = 190; for (const p of this.P.list) for (const s of p.spots) { if (s.who || p.y + s.y < 140) continue; const l = Math.hypot(p.x + s.x - a.x, p.y + s.y - a.y) - (s.land ? 50 : 0); if (l < bd) { bd = l; best = s } }
    if (best) later(this, .15, () => a.live && a !== this.w.held && this.put(a, best, best.land ? 'sit' : BIZ[a.soul])); else { a.wish = { x: clamp(a.x, 80, 1120), y: clamp(a.y, 230, 760), free: true }; a.biz = BIZ[a.soul] }
  }
  // ---- over the lower edge: hands and hat, a look, and up
  climb(id) {
    const { d, w } = this, was = w.get(id); if (was?.live) return was; const x = clamp(d.seatAt(id).x, 90, 1110); d.hall = (d.hall || []).filter(q => q !== id); if (d.seatSay?.id === id) d.seatSay = null; const a = this.tame(w.add(id, x, x < 600 ? 1 : -1, { y: 1300 })), H = a.h, T = this
    Object.assign(a, { ever: true, locked: true, pale: 0, state: 'ground', arriving: true, haste: 0 }); this.found.add(id); a.y = a.ledge = FH + H + 14; a.act('climb'); d.sound.event('hop', { gain: .28, pan: w.pan(x) })
    const to = function * (y, secs) { const y0 = a.ledge, t0 = d.time; yield () => { const q = clamp((d.time - t0) / secs); a.ledge = lerp(y0, y, smooth(0, 1, q)); a.y = a.ledge; return q >= 1 } }
    this.go((function * () { yield * to(FH + H * .66, .42); a.act('lookup'); yield .5 + hash(H) * .4; a.act('climb'); yield * to(FH + H * .3, .5); d.sound.event('hop', { gain: .3, pan: w.pan(x) }); yield .12; a.ledge = null; a.arriving = a.locked = false; a.relax(); a.state = 'float'; a.vy = -300; a.acc = 0; if (a.spot) T.aim(a); else if (!a.wish) T.home(a, 180) })()); return a
  }
  bring(id) { const a = this.w.get(id); return a?.live ? a : this.climb(id) }
  // ---- a touch of the shadow, of the living one or of a kept one, makes them black
  find(a) { a.ever = true; if (this.found.has(a.soul)) return; this.found.add(a.soul); a.emote('!', 1.1); this.d.sound?.event('notice', { gain: .5, pan: this.w.pan(a.x) }); if (LOST[a.soul]) this.queue(2, 'lost ' + a.soul, function * (T) { yield .35; yield * T.d.says(a.soul, LOST[a.soul], { pause: T.q.length > 2 ? .1 : .45, min: 1.7 }) }) }
  queue(prio, key, gen) { if (this.did.has(key)) return false; this.did.add(key); this.q.push({ prio, key, gen, t: this.d.time }); this.q.sort((a, b) => a.prio - b.prio || a.t - b.t); return true }
  // whoever has not said yet what it was like in the light says that first
  * hello(a) { const k = 'lost ' + a.soul, i = this.q.findIndex(j => j.key === k); if (!LOST[a.soul] || !a.wasPale || i < 0 && this.did.has(k)) return; if (i >= 0) this.q.splice(i, 1); this.did.add(k); this.found.add(a.soul); a.ever = true; yield .3; yield * this.d.says(a.soul, LOST[a.soul], { min: 1.7, pause: .5 }) }
  // a hand holds still. The drawn bird beats its wings all the time, so for him only the wrist counts. And a click is as good as holding still
  still(dt) {
    const { d } = this, H = d.hand, a = H.at || H.palm, B = this.wrist ||= { x: 0, y: 0, t: 0 }; if (d.calm - (this.calm0 ?? 1) > .3) this.sure = .75; this.calm0 = d.calm; this.sure = Math.max(0, (this.sure || 0) - dt)
    if (H.pose !== 'bird' || !d.canPrint() || Math.hypot(a.x - d.off.x - d.knock.x - B.x, a.y - d.off.y - d.knock.y - B.y) > 10) { B.x = a.x - d.off.x - d.knock.x; B.y = a.y - d.off.y - d.knock.y; B.t = 0 } else B.t += dt
    this.calm = !d.canPrint() ? 0 : this.sure > 0 ? 1 : H.pose === 'bird' && d.by !== 'real' ? Math.min(1, B.t / .9) : d.calm
  }
  // ---- something stays
  stays(p) {
    const { d, w, P } = this; this.made++; this.tLast = d.time; this.t0 ??= d.time; d.sound.event('snap', { gain: .9, pan: w.pan(p.x) }); if (p.kind !== 'mountain') d.sound.event('stamp', { gain: .6, pan: w.pan(p.x) }); d.sound.note('tilly', this.n++, { pan: w.pan(p.x) }); d.knock.y += 5
    this.look = { x: p.x, y: p.y }; this.lookT = 1.6; for (const a of this.people) if (!a.spot) a.p.facing = a.x < p.x ? 1 : -1
    let holes = 0; if (p.kind !== 'mountain') for (const a of this.people) {                                                          // whoever stood there steps out of it, and leaves his own hole
      if (a === w.held || a.arriving || !p.inside(a.x, a.y - a.h * .5, 2)) continue; if (!a.ever) this.find(a); if (a.spot && a.spot.piece !== p && a.state === 'ground') { continue } if (p.by === 'you' && p.kind !== 'bird' && [.1, .3, .7, .92].every(v => p.inside(a.x, a.y - a.h * v, 0)) && holes++ < 2) P.hole(p, a); a.emote('!'); const s = this.spot(p, null, false); if (s) { this.put(a, s, BIZ[a.soul]); a.haste = 150 } else this.home(a, 200)
    }
    if (this.open) { this.claim(p); const wait = (d.hall || []).filter(id => id !== 'tilly' && CAST[id]); for (const id of wait.slice(0, Math.max(0, 2 - (this.brought || 0)))) this.climb(id); this.brought = 0 }
  }
  gone(p, why) { for (const a of this.people) if (a.spot?.piece === p) { a.emote('!'); this.home(a, 160); a.vy = -90 } if (why === 'thrown') { this.tLast = this.d.time; this.look = p; this.lookT = 2.2; this.thrown = (this.thrown || 0) + 1 } }
  take(id) { const was = this.w.get(id)?.live, a = this.bring(id); if (!was) this.brought = (this.brought || 0) + 1; if (!a.ever && !this.found.has(a.soul)) a.lured = true; return a }
  // who takes what. The business starts at once, the sentence waits for its turn
  claim(p) {
    const T = this, { d, w, P } = this, S = d.sound, fresh = k => !this.did.has(k), near = ids => ids.map(id => this.w.get(id)).filter(a => a?.live && !a.spot && a !== w.held && a.ever).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0], there = (a, secs = 5) => d.until(() => !a.live || a.state === 'ground' && !a.arriving || a.state === 'float' && a.wish && Math.hypot(a.wish.x - a.x, a.wish.y - a.y) < 74 || a === w.held || p.dead || p.hill, secs), alive = () => !p.dead && !p.hill && p.state !== 'thrown'
    const some = (land, biz) => { const a = near(SOULS.filter(i => i !== 'tilly' || land)); const s = T.spot(p, null, land); if (a && s) T.put(a, s, biz || (land ? 'sit' : BIZ[a.soul])) }
    if (p.kind === 'open') {
      if (fresh('tree')) {
        const tilly = w.get('tilly'); [1, 3, 2].forEach((i, k) => P.land(p, i, .5 + k * .7)); const baker = T.take('baker'); T.put(baker, T.spot(p, 'right') || T.spot(p), 'lookup')
        T.queue(1, 'tree', function * () { if (tilly?.live) yield * d.says('tilly', 'A tree.') })
        T.queue(1, 'house', function * () { yield * there(baker, 4); yield * T.hello(baker); yield .5; if (!alive()) return; const cut = function * () { yield .3; baker.act?.('push', .8); for (const f of ['door', 'window']) { if (!alive()) return; S.event('snip', { gain: .8, speed: 900, pan: w.pan(p.x) }); yield .2; S.event('snip', { gain: .7, speed: 600, pan: w.pan(p.x) }); P[f](p); p.dust.push({ x: 0, y: 60, a: 1, l: 12, t: 0, w: 2 }); yield .75 } if (!alive()) return; P.smoke(p); for (const b of P.birds) if (b.p === p && !b.away) { b.away = b.x < p.x ? -1 : 1; b.fly = true; b.vy = -190 } S.event('flap', { gain: .7, pan: w.pan(p.x) }) }; T.go(cut()); yield * d.says('baker', 'A house. It has five chimneys. I will take it.') })
      } else { const c = T.spot(p, 'crook'), tilly = w.get('tilly'); [3, 1].forEach((i, k) => P.land(p, i, .8 + k * .9)); if (c && tilly?.live && tilly !== w.held && !T.crook) { T.crook = 1; T.put(tilly, c, 'sit') } else some(true); some(false) }
      if (T.houses = (T.houses || 0) + 1, T.houses === 2) this.lamp = p
    } else if (p.kind === 'flat') {
      if (fresh('bench')) { const a = T.take('widow'), s = p.spots.filter(q => !q.who).sort((x, y) => Math.abs(y.x - (w.get('tilly')?.x ?? 0) + p.x) - Math.abs(x.x - (w.get('tilly')?.x ?? 0) + p.x))[0]; if (s) T.put(a, s, 'sit'); T.queue(1, 'bench', function * () { yield * there(a, 7); yield * T.hello(a); yield .35; yield * d.says('widow', 'At last, a bench.') }) }
      else if (fresh('place')) { const a = T.take('mayor'), n = p.spots.filter(q => !q.who), s = n[n.length >> 1]; if (s) T.put(a, s, 'idle'); T.queue(1, 'place', function * () { yield * there(a, 7); yield * T.hello(a); yield .3; if (a.state === 'ground') a.act('cheer', .9); yield .4; yield * d.says('mayor', 'I declare this place a place.') }) }
      else { some(true, 'sit'); some(true, 'sit') }
    } else if (p.kind === 'wolf') { if (fresh('wolf')) { const a = T.take('constable'), front = p.tips.length ? p.tips[0].x < 0 : true, s = T.spot(p, front ? 'left' : 'right') || T.spot(p); if (s) T.put(a, s, 'idle', front ? 1 : -1); T.queue(1, 'wolf', function * () { yield * there(a, 6); yield * T.hello(a); yield .5; yield * d.says('constable', 'It has not moved. I am watching it.') }) } else some(false, 'cower')
    } else if (p.kind === 'rabbit') {
      if (fresh('rabbit')) { const cat = T.take('cat'), mayor = T.take('mayor'), s = T.spot(p, 'left') || T.spot(p); if (s) T.put(cat, s, 'tiptoe'); cat.haste = 90; T.queue(1, 'rabbit', function * () { yield * there(cat, 4); cat.biz = 'cower'; yield .7; const top = T.spot(p, 'top'); if (top && alive()) { T.put(cat, top, 'sit'); cat.vy = -330; S.event('hop', { gain: .5 }) } yield 1; S.event('laugh', { gain: .3, pan: w.pan(mayor.x) }); yield * d.says('mayor', '...Ha.') }) } else some(true, 'sit')
    } else if (p.kind === 'bird') T.queue(1, 'bird', function * () { yield 1.5; if (w.get('tilly')?.live) yield * d.says('tilly', 'That one did not want to stay.') })
    else if (p.kind === 'point') { const t = p.tips.slice().sort((a, b) => Math.abs(b.x) - Math.abs(a.x))[0] || { x: -1 }; T.points = { dir: Math.sign(t.x) || 1, t: 0 }; const a = T.take('widow'); T.queue(1, 'point', function * () { yield 1.2; yield * d.says('widow', 'It seems very sure.') }); a.haste = 200 }
    else if (p.kind === 'mountain') { const a = T.take('professor'); T.queue(1, 'mountain', function * () { yield 1.5; if (a.live) { a.p.facing = a.x < p.x ? 1 : -1; if (a.arriving) yield * there(a, 3) } yield * d.says('professor', 'We had no mountain this morning.') }) }
    else if (p.kind === 'hat') { if (fresh('hat')) { const a = T.take('mayor'), s = T.spot(p, 'left') || T.spot(p); if (s) T.put(a, s, 'idle'); T.queue(1, 'hat', function * () { yield * there(a, 6); yield * T.hello(a); yield .5; if (!alive()) return; P.hat(p, a.p.short); a.p.hatOff = 1; S.event('peg', { gain: .6, pan: w.pan(p.x) }); yield .3; yield * d.says('mayor', 'At last. A hat stand.') }) } else some(false) }
    else some(null)
  }
  // ---- every picture
  tick(dt) {
    const { d, w, P } = this, H = d.hand; this.lookT -= dt; this.still(dt); for (const j of [...this.jobs]) if (!d.constructor.run(j, dt)) this.jobs.splice(this.jobs.indexOf(j), 1); d.handDark = lerp(.72, .5, P.dim)
    if (P.armed && P.k >= 1 && d.canPrint()) { P.stamp(H); d.printed(); P.k = P.k0 = 0 }
    for (const a of w.actors) {
      if (a.live && a.say) { const s = a.say; if (s.laid == null) this.lay(a); else if (s.to) { if ((s.moved || 0) < 3 && d.time - s.laid > .3) { const n = s.moved; s.laid = d.time; this.lay(a, true); if (s.moved !== n) s.laid += .6 } s.at[0] = damp(s.at[0], s.to[0], 7, dt); s.top = damp(s.top, s.to[1], 7, dt) } } if (!a.live) continue; if (a.spot && !a.arriving && a.spot.piece.y + a.spot.y < 110) this.home(a, 160); if (a.spot && a.state === 'float') this.aim(a); if (a.spot && a.state === 'ground' && !a.arriving && a.mode === 'idle' && a.biz && a.biz !== 'idle') a.act(a.biz); if (a.state === 'ground' && !a.spot && !a.palm && !a.arriving && a.ledge == null) { a.state = 'float' }
      if (a.state === 'ground' && a.face && a.spot && a.mode !== 'walk') a.p.facing = a.face; if (a.state === 'ground') a.lookAt = this.lookT > 0 ? this.look : null
      if (!a.ever && a !== w.held && (a.lured || this.d.time - this.tLast > 0)) { const b = a.y - a.h * .5; if (a.state === 'ground' || P.list.some(p => p.kind !== 'bird' && p.inside(a.x, b, 6))) this.find(a) }
      if (a.pale > 0 && a.pale < 1 && !a.ever) a.pale = 1
      if (a.ever && !a.spot && !a.haste && a.state === 'float' && a !== w.held && !(a.wait > d.time) && P.list.some(p => p.kind !== 'bird' && p.inside(a.x, a.y - a.h * .5, 8))) { a.wait = d.time + 2.5; this.home(a, 120) }     // nobody hangs about in front of somebody else's house
    }
    const q = this.points; if (q) { q.t += dt; for (const a of this.people) if (!a.spot && a !== w.held && !a.arriving && a.ever) { if (q.t < 3.4) { a.wish = { x: clamp(a.x + q.dir * 260, 80, 1120), y: a.y, free: true }; a.haste = 130; a.lookAt = null } else this.home(a) } if (q.t >= 3.4) this.points = null }
  }
}
// something small a little later, on the clock of the film
function later(T, secs, fn) { T.go((function * () { yield secs; fn() })()) }

// for tests: the town with the first hand already there and Tilly on it
export function fresh(d) { const { w } = d, P = new Stamps(w), T = new Town(d, P); w.layers.push(P); const p = P.canned('flat', 520, 430, 1, { quiet: true }), a = T.tame(w.add('tilly', p.x + p.spots[1].x, 1, { y: p.y + p.spots[1].y - 2 })); a.ever = true; T.found.add('tilly'); T.put(a, p.spots[1], 'idle'); return T }

// ---------------------------------------------------------------- 6.3 the first one
export function * theFirstOne(d, seated) {
  const { w, sound, hand } = d; d.quiet = d.bare = false; d.learn('flat'); d.figures = ['open', 'flat']; d.handDark = .72; w.noFloor = false
  const P = new Stamps(w), T = new Town(d, P); w.layers.push(P); sound.mood('white', 2); T.P = P; yield 1.3
  if (d.by === 'real' && !d.flags.elbow) { d.flags.elbow = 1; d.whisper('Put your elbow on the table. This takes a while.'); yield 3.6; d.whisper(null); yield .5 }
  const a = T.tame(yield * aboard(d)); T.found.add('tilly'); a.ever = true; sound.theme('tilly', 'soft'); a.haste = 0; a.biz = 'lookup'
  let ride = true; d.bg((function * () { yield () => { if (a.state === 'float' && !a.spot) { const t = hand.pose === 'flat' && hand.solid && hand.present > .7 && hand.tray, q = t && w.toWorld(clamp(600, t.x0 + 50, t.x1 - 50), t.y); a.wish = q && q.y < 860 ? { x: q.x, y: q.y + 6, free: Math.abs(q.x - a.x) > 40 } : { x: 600, y: 520, free: true }; a.haste = q ? 240 : 0 } return !ride } })())
  yield * d.until(() => a.y < 660, 5); yield .5; yield * d.says('baker', 'This is what burned us.'); yield * d.says('professor', 'It burned the film. We are not on the film any more.'); yield .3
  a.lookAt = { x: a.x + 30, y: a.y + 400 }; if (a.state === 'ground') a.act('lookup', 1); yield .9; yield * d.says('tilly', 'There is no floor.'); yield * d.says('baker', 'Nobody has cut one.'); a.lookAt = null; yield .3
  // the light keeps what holds still
  const ok = () => hand.pose === 'flat' && a.palm?.h === hand && a.state === 'ground'; let p = null; const was = P.on.stamp; P.on.stamp = q => { p = q; was(q) }; P.calm = () => ok() ? T.calm || 0 : 0; P.k = 0; P.secs = 1.7; P.armed = true
  if (ok() || rest(d) < 4) { let off = 0; if (ok()) d.whisper('Quite still.')
    const t0 = d.time; yield * d.attempt({ id: 'still', kind: 'still', at: () => ({ x: 600, y: 430 }), secs: 17, fn: () => { if (ok()) { off = d.time; if (d.time - t0 > .2) d.whisper('Quite still.') } else if (d.time - Math.max(off, t0) > 1.6) d.whisper(FLAT); return p || !ok() && rest(d) > 7 }, alone: function * () { yield * stay(d, P, T, a) } }) } d.whisper(null); if (!p) yield * stay(d, P, T, a); P.armed = false; P.secs = .5; P.on.stamp = was; P.calm = () => T.calm || 0; ride = false; if (!p) p = P.list.at(-1)
  const mine = p.by === 'you'; w.noFloor = true; w.hands.length = 0; a.palm = null; a.state = 'ground'; T.leave(a); const s = { name: 'here', x: clamp(a.x - p.x, p.span.x0 + 14, p.span.x1 - 14), y: p.height(clamp(a.x, p.x + p.span.x0 + 14, p.x + p.span.x1 - 14)) - p.y, land: true, face: 1, piece: p, who: a }; a.x = p.x + s.x; a.spot = s; a.biz = 'idle'; for (const q of p.spots) if (Math.abs(q.x - s.x) < 58) q.who = a
  a.act('cower', .5); d.seatsLook = 0; sound.mood('silence', .2); for (const o of T.people) if (o !== a) { o.lookAt = a; o.p.facing = o.x < p.x ? 1 : -1 } yield mine ? 1 : .6
  if (mine) { d.whisper('Now take your hand away.'); yield * d.until(() => !d.handIn() || hand.pose !== 'flat' || dist(hand.palm, w.toFilm(p.x, p.y)) > 190 || d.touch && d.by !== 'real' && !d.down, 9); d.whisper(null); if (d.touch && d.by !== 'real' && !d.down) { hand.lower(); d.bg((function * () { const t0 = d.time; yield () => d.down || d.time - t0 > 7; hand.raise() })()) } }
  a.act('idle'); yield .6; sound.mood('white', 1.5); a.act('cheer', 1.4); yield * d.says('tilly', 'It stays!'); d.seatsLook = null; yield * d.says('professor', 'The light keeps what holds still. I should have written that down.'); for (const o of T.people) o.lookAt = null; return T
}
const FLAT = { mouse: 'Press 2. Hold your flat hand low, beside Tilly.', real: 'Hold your hand flat and low, beside Tilly.', touch: 'Tap the flat hand. Hold it low, beside Tilly.', now: true }
// d.board, but whoever only watches sees her climb after a few seconds, and whoever tries has all the time he needs
function * aboard(d) {
  const { w, sound, hand: H } = d, s = d.seatAt('tilly'), X = clamp(s.x, 200, 1000), t0 = d.time; let lazy = false
  const near = () => H.pose === 'flat' && H.solid && H.present > .8 && H.tray && X > H.tray.x0 - 90 * d.ease && X < H.tray.x1 + 90 * d.ease && H.tray.y > 640 - 90 * (d.ease - 1)
  const did = (yield * d.attempt({ id: 'board', kind: 'board', at: () => ({ x: X, y: 850 }), say: FLAT, secs: 30, hold: .35, ghost: () => ({ pose: 'flat', path: [[600, 560], [X, 830]], secs: 2 }), fn: () => near() || (lazy = d.time - t0 > 9 && rest(d) > 8), alone: function * () {} })) && !lazy
  d.hall = (d.hall || []).filter(q => q !== 'tilly'); const f = did ? { x: clamp(X, H.tray.x0 + 40, H.tray.x1 - 40), y: H.tray.y } : { x: clamp(s.x, 120, 1080), y: 1010 }, p = w.toWorld(f.x, f.y), a = w.add('tilly', p.x, 1, { y: p.y }); sound.event('hop', { gain: .5 }); a.scripted = true
  if (did) { a.state = 'ground'; a.palm = { x: H.palm.x, y: H.palm.y, h: H }; a.ever = true; a.act('land', .4) } else { a.state = 'float'; a.vy = -240; a.wish = { x: p.x, y: 620 } } return a
}
// nothing done, or a hand that never rests: she stamps her foot
function * stay(d, P, T, a) {
  const { w, sound, hand } = d; let h = hand, o = null; const mine = hand.pose === 'flat' && a.palm?.h === hand && a.state === 'ground' && d.handIn()
  if (!mine) { o = new OldHand(d, { ghost: true }); a.wish = { x: 600, y: 470, free: true }; d.bg(o.show({ x: 520, y: 900, pose: 'flat', flip: 1, size: 1, secs: .1, from: { x: 520, y: 1150 } })); yield .15; const y = 520; o.lieFlat(520, y, 2.2); yield 1.2; const t0 = d.time; h = o.h; yield () => { const t = h.tray; if (t && a.state === 'float') { const q = w.toWorld(lerp(t.x0, t.x1, .5), t.y); a.wish = { x: q.x, y: q.y + 8, free: Math.abs(q.x - a.x) > 30 }; a.haste = 200 } return a.state === 'ground' && a.palm || d.time - t0 > 7 }; yield .8 }
  for (let i = 0; i < 2; i++) { a.act('land', .16); sound.event('step', { gain: 1 }); sound.event('land', { gain: .35 }); yield .3 } d.bg(d.says('tilly', 'Stay!', { loud: true, still: true })); P.other = { hand: h, k: 0 }; const t0 = d.time; yield () => { P.other.k = clamp((d.time - t0) / 1.1); return P.other.k >= 1 }; P.other = null
  P.stamp(h, 'flat', { by: mine ? 'you' : 'him' }); if (mine) d.printed(); if (o) { w.hands.length = 0; o.vanish() }
}

// ---------------------------------------------------------------- 6.4 and 6.5 a town
export function * town(d, T) {
  const { w, sound, hand } = d, P = T.P; d.learn('open', 'flat', 'wolf', 'bird', 'rabbit', 'point'); d.figures = ['open', 'flat', 'wolf', 'bird', 'rabbit', 'point']; T.open = true; P.armed = true; P.calm = () => T.calm || 0; T.t0 = T.tLast = d.time; const start = d.time, first = P.list.find(p => p.kind === 'flat'); if (first) T.claim(first); d.printed()
  const out = (d.hall || []).filter(q => q !== 'tilly'); if (out.length && out[0]) T.climb(out[0]); T.brought = 0
  // the help: a whisper, then the pale hand puts something down itself. Whoever builds is left alone
  let busy = false; const idle = () => rest(d)
  const ORDER = ['open', 'flat', 'open', 'flat']; let turn = 0, told = false
  d.bg((function * () { while (T.open) { yield .25; const rest = d.time - T.tLast; if (!T.open) break
    if (!told && rest > 6 && d.handIn() && idle() < 5) { told = true; d.whisper('Quite still.'); later(T, 3, () => d.whisper(null)) }
    const lazy = idle() > 13, n = T.q.length; if (!busy && solid(P) < 4 && rest > (lazy ? n ? 11 : 6 : 17) && !T.q.some(q => q.prio === 1) && (lazy || !n)) { busy = true; if (yield * paleHand(d, T, ORDER[turn % 4], () => lazy && idle() < .4)) turn++; else T.tLast = d.time - 4; busy = false } } })())
  // pale people do not wait for ever: they come to the shadow themselves
  d.bg((function * () { yield idle() > 8 ? 6 : 14; while (T.open) { const a = T.people.filter(a => !a.ever && !a.lured && !a.spot && a !== w.held); if (!a.length) { yield 1; continue } const p = P.list.filter(p => p.kind !== 'bird' && p.state === 'rest')[0]; if (p) { const b = a.sort((x, y) => Math.abs(x.x - p.x) - Math.abs(y.x - p.x))[0]; b.lured = true; const s = T.spot(p); if (s) T.put(b, s, s.land ? 'sit' : BIZ[b.soul]); else b.wish = { x: p.x + p.foot.x, y: p.y + p.foot.y, free: true }; b.haste = 150 } yield 4.2 } })())
  const between = [['lamplighter', 'Sixty years I lit lamps. Now this.', 2], ['fiddler', 'Which way is the audience?', 3]]
  for (;;) {
    const j = T.q.shift(); if (j) { if (j.prio > 1 || d.time - j.t < 14) yield * j.gen(T); yield .12; continue }
    const t = d.time - start, rest = d.time - T.tLast, all = !(d.hall || []).some(q => q !== 'tilly') && T.people.every(a => a.ever), n = T.made
    const b = between.find(([id, , k]) => n >= k && !T.did.has(id) && T.black(id) && (T.found.has(id)) && !T.black(id).arriving); if (b && rest > 1.4 && !busy) { T.did.add(b[0]); if (b[0] === 'lamplighter') lantern(T); else T.black('fiddler').p.facing *= -1; yield * d.says(b[0], b[1]); yield .5; continue }
    if (!busy && (t > 90 || t > 24 && all && n >= 5 && rest > 5.5 || all && t > 24 && n >= 3 && rest > 12)) break
    if ((n >= 4 && rest > 3 || t > 40) && !busy && (d.hall || []).some(q => q !== 'tilly')) { T.climb((d.hall || []).find(q => q !== 'tilly')); yield 1.1; continue }
    yield .15
  }
  T.open = false; P.armed = false; P.rim = null; d.whisper(null); while (solid(P) < 3) yield * paleHand(d, T, solid(P) < 2 ? 'open' : 'flat')
  for (const id of (d.hall || []).filter(q => q !== 'tilly')) T.climb(id); for (const a of T.people) if (!a.ever || a.wasPale && !T.found.has(a.soul)) T.find(a); yield * d.until(() => !w.held, 6); if (w.held?.piece) w.release(); P.fast = true      // from here on everything stands where it stands
  while (T.q.length) { const j = T.q.shift(); yield * j.gen(T) }
  // and once, all together: the tune goes through the town from piece to piece
  yield .5; sound.theme('tilly', 'violin soft major'); const L = P.list.filter(p => p.state === 'rest').sort((a, b) => a.x - b.x); for (const a of T.people) if (a !== w.held && a.id !== 'fiddler') { if (a.state === 'ground') a.act('dance', 5.4); else a.biz = 'dance' } else a.biz = 'play'
  d.photo('forest', 2.2); for (let i = 0; i < 9; i++) { const p = L[i % Math.max(1, L.length)]; if (p && !p.dead) P.nodAll(p); yield .56 } for (const a of T.people) { a.biz = BIZ[a.soul]; if (a.state === 'ground') { a.relax(); if (a.spot && a.soul !== 'baker') a.biz = 'sit' } } yield .7; d.flags.stamps = P.save()
}
const solid = P => P.list.filter(p => p.kind === 'open' || p.kind === 'flat').length
function lantern(T) { const p = T.lamp && !T.lamp.dead && !T.lamp.hill ? T.lamp : T.P.list.find(p => p.kind === 'open'), a = T.w.get('lamplighter'); if (!p || !a) return; const s = T.spot(p, null, false); if (s) T.put(a, s, 'lookup') }
// a pale hand puts down what is missing. You can do it better
function * paleHand(d, T, kind, stop = () => false) {
  const { P, w } = T, [L, t, W, H] = kind === 'flat' ? [250, 40, 420, 200] : [150, 230, 310, 470]; let best = null, bd = 1e12
  for (let x = kind === 'flat' ? 310 : 250; x <= (kind === 'flat' ? 890 : 950); x += 40) for (let y = kind === 'flat' ? 330 : 390; y <= (kind === 'flat' ? 620 : 520); y += 30) {                              // where it covers least, and rather high than low
    const X = x < 600 ? x - L : x - W + L; let m = Math.abs(x - 600) * 14 + y * 6; for (const p of P.list) if (p.kind !== 'bird') { const q = 34, ax = Math.min(X + W, p.x + p.ox + p.W + q) - Math.max(X, p.x + p.ox - q), ay = Math.min(y - t + H, p.y + p.oy + p.H + q) - Math.max(y - t, p.y + p.oy - q); if (ax > 0 && ay > 0) m += ax * ay } for (const a of T.people) if (a.spot && a.x > X && a.x < X + W && a.y > y - t && a.y - a.h < y - t + H) m += 5000; if (m < bd) { bd = m; best = [x, y] } }
  const flip = best[0] < 600 ? 1 : -1, at = where(kind, flip), x = best[0] - at.x, y = best[1] - at.y, o = new OldHand(d, { ghost: true }); yield * o.show({ x, y, from: { x: x + 30, y: y + 320 }, pose: kind, flip, size: 1, secs: 1.5 }); if (stop()) { o.vanish(); return false } yield .15
  P.other = { hand: o.h, k: 0 }; const t0 = d.time; let yours = false; yield () => { P.other.k = clamp((d.time - t0) / 1.2); yours = P.armed && d.handIn() && T.calm > .3; return P.other.k >= 1 || yours }; P.other = null; if (yours) { P.k = P.k0 = 0; P.rim = null; o.vanish(); return false } P.stamp(o.h, kind, { by: 'him' }); o.vanish(); yield .5; return true
}
const WHERE = {}; function where(kind, flip) { return WHERE[kind + flip] ||= (() => { const h = new Hand(); h.old = true; h.size = 1; h.setPose(kind); h.setFlip(flip); h.setDepth(.06); h.setTarget(600, 450); h.raise(); h.settle(); return { x: h.palm.x - 600, y: h.palm.y - 450 } })() }

// ---------------------------------------------------------------- 6.6 far back at the edge stands a hand that nobody made
class Strange {
  constructor(d) { this.d = d; this.z = 'back'; this.live = true; const h = this.h = new Hand(); h.old = true; h.size = .82; h.setPose('open'); h.setFlip(-1); h.setDepth(.06); h.setTarget(0, 0); h.raise(); h.fingers = null; h.settle(); this.a = 0; this.to = .2; this.on = false; this.x = 1262; this.y = 335; this.t = 0; this.move = 0; this.C = document.createElement('canvas'); this.C.width = 620; this.C.height = 1000; this.n = -1 }
  tick(dt) { if (this.on) this.t += dt }
  // the fingers, one after the other, and not one of them hurries. m = 0..1
  pose() {
    const g = this.C.getContext('2d'), h = this.h, m = this.move, F = [0, 1, 2, 3, 4], k = F.map(i => Math.sin(clamp(m * 2.4 - (4 - i) * .3) * Math.PI)); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 620, 1000); g.translate(300 - h.palm.x, 430 - h.palm.y); g.fillStyle = '#000'
    const keep = h.caps.slice(0, h.count * 8), c = h.caps; for (let i = 0; i < h.count; i++) { const o = i * 8, f = c[o + 7]; if (f < 1 || f > 5) continue; let r = null; for (let j = 0; j < h.count; j++) if (c[j * 8 + 7] === f) { r = [keep[j * 8], keep[j * 8 + 1]]; break } const a = (f === 4 ? .5 : 0) + k[f - 1] * (f === 5 ? -.34 : .3) * (f % 2 ? 1 : .8); if (!r || !a) continue; const C = Math.cos(a), S = Math.sin(a), q = (x, y) => [r[0] + (x - r[0]) * C - (y - r[1]) * S, r[1] + (x - r[0]) * S + (y - r[1]) * C]; [c[o], c[o + 1]] = q(keep[o], keep[o + 1]); [c[o + 3], c[o + 4]] = q(keep[o + 3], keep[o + 4]) }
    drawHand2D(g, h, 4); c.set(keep)
  }
  draw(ctx, w) { if (!this.on || this.a <= 0) return; const n = Math.round(this.move * 200); if (n !== this.n) { this.n = n; this.pose() } const x = this.x + (w.cam.x - 600) * .35; ctx.save(); ctx.globalAlpha = this.a; ctx.drawImage(this.C, x - 300, this.y - 430); ctx.restore() }
  dispose() { this.C.width = 0 }
}
export function * whoMadeThat(d, T) {
  const { w, sound } = d, S = new Strange(d); d.figures = ['open', 'flat']; w.set.width = 1640; w.maxX = 1590; w.layers.unshift(S); S.on = true; S.a = .2; T.points = null
  const baker = w.get('baker'), con = w.get('constable'); for (const [a, x, y] of [[con, 1060, 560], [baker, 930, 640]]) if (a && a !== w.held) { T.leave(a); if (a.state === 'ground') { a.state = 'float'; a.vy = -60 } a.wish = { x, y, free: true }; a.haste = 170; a.biz = 'lookup'; a.face = 1 }
  { const free = [[1180, 430], [790, 330], [1190, 690], [800, 720], [700, 300]]; for (const o of T.people) if (o !== con && o !== baker && o !== w.held && !(o.state === 'ground' && o.spot)) { const q = o.wish || o; if (q.x < 720) continue; T.leave(o); const f = free.sort((a, b) => Math.hypot(a[0] - q.x, a[1] - q.y) - Math.hypot(b[0] - q.x, b[1] - q.y)).shift(); if (f) { o.wish = { x: f[0], y: f[1], free: true }; o.haste = 150 } } }
  w.look(1000, 1, 450, 1.1); yield 1.5; con?.emote('!', 1.2); sound.mood('silence', .15); d.look.scratch = 0; yield 1.1; for (const a of T.people) { a.lookAt = { x: S.x, y: 420 }; a.p.facing = 1; if (a.biz !== 'sit') a.biz = 'lookup'; if (a.state === 'ground') a.act(a.biz === 'sit' ? 'sit' : 'lookup'); a.face = 1; T.look = { x: S.x, y: 420 }; T.lookT = 60 } yield .5
  yield * d.says('baker', 'Who made that one?'); yield * d.says('constable', 'It has been here longer than we have.'); yield 1.1
  const t0 = d.time; let c = 0; yield () => { const t = d.time - t0; S.move = Math.floor(clamp(t / 2.6) * 2.6 * FILM_FPS) / (2.6 * FILM_FPS); S.a = lerp(.2, .3, S.move); if (t > c * .36 && c < 5) { sound.event('creak', { gain: .2 + c * .03, pitch: .72 - c * .03, pan: .75 }); c++ } return t > 2.7 }
  for (const a of T.people) { a.biz = 'cower'; if (a.state === 'ground') a.act('cower') } yield .55; S.on = false; S.a = 0; yield 1.5                                                                                                                              // one picture later it is not there any more
}

// ---------------------------------------------------------------- and somebody upstairs has read the card as well
export function * blackPaper(d, T) {
  const { w, sound } = d; sound.event('drop', { gain: 1 }); d.lower = true; yield * d.card('angry', 'WHO SAID THERE IS A REEL SIX?', { loose: false, secs: 3.4 }); d.lower = false
  const a = w.get('tilly'); w.cut(clamp(a?.x ?? 600, 600, 1040), 1, 450); for (const o of T.people) { o.lookAt = { x: o.x, y: 0 }; T.look = { x: 800, y: -300 }; o.biz = 'lookup'; if (o.state === 'ground') o.act('lookup') } yield .5; if (a?.live && a.state === 'ground') a.act('point', 1.6); yield * d.says('tilly', 'You did. It is on the card.', { still: true }); yield .9
  const L = { z: 'front', live: true, k: 0, draw: g => slap(g, L.k), tick() {} }; w.layers.push(L); sound.event('patch', { gain: 1 }); for (L.k = 1; L.k <= 3; L.k++) yield 1 / FILM_FPS * (L.k === 1 ? 1 : 2); T.on = false; d.black = true; d.whisper(null); d.seatsLook = null; yield .5
}
// a sheet of wet black paper in three pictures: a corner, nearly all of it, everything
function slap(g, k) {
  if (!k) return; g.fillStyle = '#000'; if (k >= 3) { g.fillRect(0, 0, FW, FH); return } g.save(); g.translate(600, 450); g.rotate(k === 1 ? -.42 : -.07); const W = k === 1 ? 520 : 690, H = k === 1 ? 380 : 480, y = k === 1 ? -330 : -20, x = k === 1 ? 250 : 20; g.beginPath(); for (let i = 0; i < 44; i++) { const u = i / 44 * 4, s = Math.floor(u), f = u - s, r = (hash(i * 7 + k) - .5) * 22, p = s === 0 ? [lerp(-W, W, f), -H + r] : s === 1 ? [W + r, lerp(-H, H, f)] : s === 2 ? [lerp(W, -W, f), H + r] : [-W + r, lerp(H, -H, f)]; i ? g.lineTo(p[0] + x, p[1] + y) : g.moveTo(p[0] + x, p[1] + y) } g.closePath(); g.fill()
  g.strokeStyle = '#fff'; g.globalAlpha = .5; g.lineWidth = 3; for (let i = 0; i < 5; i++) { const q = hash(i + k * 5); g.beginPath(); g.moveTo(x - W * .8 + q * W * 1.5, y - H * .7 + i * H * .3); g.quadraticCurveTo(x + q * 90, y + i * 30 - 80, x + W * .2 + q * W * .5, y - H * .6 + i * H * .28); g.stroke() } g.restore()
}
