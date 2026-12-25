// The end: the bare light, the hall, two hands and one more. And the credits, which reel six borrows for a moment.
import { FH, FW, clamp, damp, smooth } from './const.js'
import { SOULS } from './world.js'
import { CAST } from './puppets.js'
import { END, closingTime } from './script.js'
import { OldHand } from './oldhand.js'
import { lastCredits } from './souvenir.js'
import { creditHeight } from './titles.js'

// where the lines of the roll stand right now: [{y, i, e}], the same steps as drawCredits
export function lines(c) { let y = FH - c.y; const out = []; c.entries.forEach((e, i) => { const h = creditHeight(e, c.left); if (!e.gap) out.push({ y: y + (e.head !== undefined ? 96 : e.hand ? h - 24 : 56), i, e }); y += h }); return out }

// The roll. Without stop it runs to its end (a click ends it). stop = {after, hand, line, hold}: after so many seconds it is held at one line and pulled back down until the light is empty.
// hand = the small hand from row A comes and does it, else it stops by itself. line = number of the entry, hold = a scene between stopping and pulling: function * (c, at) with at() = {x, y} of the line
export function * credits(d, entries, { stop } = {}) {
  d.skip = false; const c = d.credits = { entries, y: 0, v: 78, t: 0, h: 0 }
  if (!stop) { yield () => c.y > (c.h || 1400) + 620 || d.skip && c.t > 3; return }
  yield stop.after ?? 7; const L = lines(c), n = stop.line ?? (L.find(l => l.y > 420 && l.e.left) || L[L.length - 1]).i, at = () => ({ x: stop.x ?? 470, y: lines(c).find(l => l.i === n).y + 12 }); let s = null
  if (stop.hand) { s = d.small = { on: true, t: 0, wave: 0, get to() { return at() } }; d.sound.event('hop', { gain: .3 }); yield * d.until(() => s.t > 1.5 && s.pinch && Math.hypot(s.pinch.x - at().x, s.pinch.y - at().y) < 26, 5); s.grip = true; d.sound.event('grab', { gain: .7 }) }
  let t0 = d.time; yield () => { const q = clamp((d.time - t0) / .5); c.v = 78 * (1 - q); return q >= 1 }; d.sound.event('creak', { gain: .5 })
  if (stop.hold) yield * stop.hold(c, at); else yield .7
  t0 = d.time; yield () => { c.v = -240 * smooth(0, .5, d.time - t0) - 420 * smooth(.8, 2, d.time - t0); return c.y <= 0 }
  d.credits = null; d.rate.blank = 9; d.to.blank = 1; d.sound.event('snap', { gain: 1 }); d.sound.event('drop', { gain: .8 }); if (s) s.on = false
}

// Has the player taken the hand down? Everybody does it in his own way: the mouse goes out at the bottom or rests, the real hand leaves the light, the finger is lifted. Counts from the moment it is made
const taken = d => {
  const h = d.hand; let out = 0, still = 0, x = h._t.x, y = h._t.y, last = d.time
  return () => {
    const dt = d.time - last, by = d.by || 'mouse', t = h._t; last = d.time
    if (by === 'real') out = h.present < .5 || h.palm.y > 880 ? out + dt : 0
    else if (by === 'touch') out = d.down ? 0 : out + dt
    else { if (Math.hypot(t.x - x, t.y - y) > 14) { x = t.x; y = t.y; still = 0 } else still += dt; out = t.y > 880 ? out + dt * 2 : 0; if (still > 6) return true }
    return out > 1.2
  }
}
// whoever comes back into the light is welcome, for the rest of the evening
function * welcome(d, up) {
  const h = d.hand; for (;;) {
    if (!up) { const x = h._t.x, y = h._t.y; yield () => d.by !== 'real' && (d.touch ? d.down : Math.hypot(h._t.x - x, h._t.y - y) > 60 && h._t.y < 840); h.raise() }
    up = false; const gone = taken(d); yield gone; h.lower()
  }
}

export function * ending(d) {
  const { sound, hand } = d, T = d.theatre, seen = d.reel === END - 1 ? T.sign : 1; d.enter(END, { blank: 1, black: false })
  T.sign = Math.max(seen, .6); d.to.sign = 1; d.to.pan = 1; d.tone('bare', 9); d.lower = false; d.quiet = d.bare = d.hush = true; d.hall = SOULS.filter(q => q !== 'tilly'); d.seatsLook = 0; d.rate.zoom = .32; d.to.zoom = 1; d.to.lamp = 1; d.to.house = .12; d.to.curtain = 1
  // the film has run out. The lamp is still on
  sound.mood('silence', .4); sound.loop('river', 0); sound.loop('wind', 0); sound.loop('projector', .7); sound.event('flap', { gain: 1 }); d.whisper(null); yield 2.4; sound.loop('projector', .45)
  // his hand, and yours if it is there. It keeps to the side where there is room
  const old = new OldHand(d), P = { x: 420, y: 470 }; let side = hand.palm.x < 520 ? 1 : -1, near = true; const with_ = () => { const y = d.handIn(); if (y) { if (hand.palm.x < 430) side = 1; else if (hand.palm.x > 640) side = -1 } return y ? { x: clamp(hand.palm.x + side * 300, 190, 930), y: clamp(hand.palm.y + 10, 430, 600) } : { x: 420, y: 470 } }
  Object.assign(P, with_()); old.show({ x: P.x, y: P.y, secs: 2.6 }); old.trem = .4; yield 2.9; old.shake(.22, 2); let last = d.time; old.follow(() => { const dt = d.time - last, g = with_(); last = d.time; if (near) { P.x = damp(P.x, g.x, 1.6, dt); P.y = damp(P.y, g.y, 1.6, dt) } return P })
  yield .8; d.whisper(closingTime()); yield 5.4; d.whisper(null); yield 1.6
  // somebody has come in late
  sound.event('doorhall', { gain: 1, pan: .8 }); d.to.drape = 1; yield .55; d.to.door = 1; sound.loop('foyer', .5); yield .5; d.seatsLook = 1; d.to.doorWho = 1; yield 2.2
  d.whisper('Somebody has come in late.'); yield 3.4; d.whisper(null); yield 1.7; d.whisper('It will be about the glove.'); yield 3.3; d.whisper(null); yield .9
  // she comes along the row. Her hand looks for room, goes back, comes again
  d.to.doorWho = 0; d.to.drape = .35; yield 1.5; d.to.door = .5; sound.loop('foyer', .28); d.seatsLook = 0; yield 1.1
  const she = new OldHand(d, { woman: true }), Q = { x: 1120, y: 660 }; sound.event('notice', { gain: .5, pan: .7 }); she.show({ x: 1120, y: 660, from: { x: 1290, y: 1420 }, secs: 1.7 }); yield 2.5; she.moveTo(1240, 960, 1.1); yield 2.1; she.moveTo(1085, 610, 1.5); yield 2.2
  let stays = false; const room = with_()
  if (d.handIn()) {
    d.whisper('You can take your hand down now.'); yield 1.1; const gone = taken(d), t0 = d.time; let said = false; yield () => { const g = gone(), t = d.time - t0; if (!said && t > 5) { said = true; d.whisper(null) } stays = t > 20 && !g; return g || stays }
    if (stays) { d.whisper('Or stay. There is room.'); yield 1.5 } else { hand.lower(); d.whisper(null); yield .9 }
  } else yield .4
  // one half of a bird, and the other
  const mid = { x: stays ? (hand.palm.x > 600 ? 330 : 850) : 600, y: 450 }, at = { ...P }, hers = { ...she.at }, s0 = [old.h.size, she.h.size]; near = false; const t1 = d.time; old.follow(() => at); she.follow(() => hers); old.calm(2.4); if (stays) d.bg((function * () { yield 2.4; d.whisper(null) })())
  let tick = d.time; const step = () => { const q = clamp(d.time - tick, 0, .1); tick = d.time; return q }, come = (h, x, y, k, dt) => { h.x = damp(h.x, x, k, dt); h.y = damp(h.y, y, k, dt) }
  yield () => { const dt = step(); come(hers, mid.x + 190, mid.y + 40, 1.7, dt); come(at, mid.x - 190, mid.y + 40, 1.5, dt); const q = smooth(0, 2.6, d.time - t1); old.h.size = s0[0] + (1 - s0[0]) * q; she.h.size = s0[1] + (1 - s0[1]) * q; return d.time - t1 > 2.8 }
  sound.event('calm', { gain: .8 }); d.bg(welcome(d, stays)); old.h.lockPose('bird', 1); she.h.lockPose('bird', 2); she.h.beat = old.h; yield .5; const t2 = d.time; step()
  yield () => { const dt = step(); come(hers, mid.x, mid.y, 2.6, dt); come(at, mid.x, mid.y, 2.6, dt); return d.time - t2 > 1.9 }
  // it flies
  const fly = { x: mid.x, y: mid.y, s: 1 }; sound.event('grab', { gain: .25 }); sound.mood('credits', 2.4); d.photo('bird11', 2.6); const t3 = d.time; let roll = 0
  d.bg((function * () { yield () => { const t = d.time - t3, a = smooth(0, 2.5, t), r = roll ? smooth(0, 5, d.time - roll) : 0, wide = (1 - r) * 200 * a, bx = mid.x + (985 - mid.x) * r, by = mid.y + (430 - mid.y) * r
    fly.x = bx + Math.sin(t * .55) * (wide * (stays ? .35 : 1) + 34 * r); fly.y = by - 46 * a * (1 - r) + Math.sin(t * 1.1) * (62 - 20 * r) * a; fly.s = 1 - .4 * r; at.x = hers.x = fly.x; at.y = hers.y = fly.y; old.h.size = she.h.size = fly.s; return false } })())
  yield 7.5; if (stays) d.whisper(null)
  // the last names go past it, and nobody claps
  const E = lastCredits({ names: SOULS.map(id => [id, CAST[id].name]), stills: d.stills, carried: d.stats.lifted, filed: d.flags.filed || 0, hat: !!d.flags.hat }); roll = d.time; yield 2.2
  const c = d.credits = { entries: E, y: 0, v: 78, t: 0, h: 0, left: true }, high = E.reduce((q, e) => q + creditHeight(e, true), 0), stop = high + 330; let fin = false
  yield () => { if (!fin && stop - c.y < 330) { fin = true; sound.finish() } c.v = Math.max(6, Math.min(78, (stop - c.y) * .8)); return c.y > stop - 4 }; c.v = 0
  // no music any more. It goes on for a while
  sound.mood('silence', 2); yield 5.5; old.follow(() => null); she.follow(() => null)
  // and then the lamp goes out
  d.rate.lamp = 9; d.to.lamp = 0; sound.event('stop'); sound.loop('projector', 0); sound.loop('foyer', .16); hand.lower(); d.stopBg(); yield 1.1; d.on?.lampOut?.(); yield .8; d.to.house = .5; d.to.drape = 1; yield 1.2; d.to.curtain = 0; sound.event('curtain'); yield * d.until(() => T.curtain < .004, 8); yield .9
  sound.loop('foyer', 0); d.credits = null; d.on?.finished?.(); d.done = true
}
