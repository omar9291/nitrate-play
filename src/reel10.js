// REEL TEN. Reel five, the rest: a title that never got its second half, the river in spring, a bridge out of two hands, and a kite.
import { FW, FH, GROUND, clamp, damp, hash, lerp, smooth } from './const.js'
import { DE } from './lang.js'
import { Hand } from './hand.js'
import { OldHand } from './oldhand.js'
import { plankOf, plankRow, tillyAt, warmAges } from './puppets2.js'
import { drawProp } from './puppets.js'
import { burntSlots, drawCard, drawSlots } from './titles.js'

const CREST = 1124, X0 = 1564 - CREST                           // where the camera stands over the gorge, and there the palm of the man upstairs when his hand lies across
const clock = d => { let t = d.time; return () => { const q = clamp(d.time - t, 0, .1); t = d.time; return q } }   // seconds since the last call, also on a slow computer
const run = (d, fn) => d.bg((function * () { yield * fn() })())
const len = (x, y) => Math.hypot(x, y)
// one thing to do. If nobody sits there with a hand, or the hand only lies there like a forgotten mouse, the people do not wait the whole time
function * task(d, o) {
  const H = d.hand; let gone = 0, last = d.time, left = false, x = 0, y = 0, pose = ''; const wait = o.wait ?? 14
  const did = yield * d.attempt({ ...o, fn: () => {
    const dt = d.time - last, here = d.handIn(); last = d.time; if (here && (len(H.palm.x - x, H.palm.y - y) > 16 || H.pose !== pose || H.grip > .5)) { x = H.palm.x; y = H.palm.y; pose = H.pose; gone = 0 } else gone += dt
    return (left = gone > wait + (here ? 9 : 0)) || o.fn()
  } })
  if (did && left) { yield * o.alone(); return false } return did
}
// somebody goes somewhere and the scene waits for it, but never for ever
function * go(d, a, x, { fast = false, slow = 1, face, secs = 9 } = {}) { a.walk(x, { run: fast, face }); if (a.order) a.order.slow = slow; const o = a.order; yield * d.until(() => a.order !== o || !a.live, secs); if (a.order === o && o) { a.order = null; if (face) a.p.facing = face } }

/* ------------------------------------------------------------------ 10.1 the title */
const EDGE = 868                                                // they walk along the lower edge of the card
// who brings what, from which side, and when it is up. Tilly has the last one
const CREW = DE ? [['baker', 0, 2, -1, 2], ['professor', 7, 2, 1, 2.7], ['widow', 2, 1, -1, 3.6], ['lamplighter', 10, 2, 1, 4.3], ['constable', 3, 2, -1, 4.9], ['fiddler', 9, 1, 1, 5.5], ['mayor', 5, 2, -1, 6.6]] : [['baker', 0, 2, -1, 2], ['professor', 9, 2, 1, 2.7], ['widow', 2, 2, -1, 3.6], ['lamplighter', 13, 2, 1, 4.3], ['constable', 4, 2, -1, 4.9], ['fiddler', 11, 2, 1, 5.5], ['mayor', 6, 3, -1, 6.6]]

function * title(d) {
  const { w, sound, hand } = d, slots = burntSlots('SOMETHING HAPPENS'), up = slots.map(() => 0), last = slots.at(-1); d.figures = ['open']
  sound.mood('silence', .8); d.tone('card', 99); yield .6; sound.event('gong', { gain: .8 })
  const plate = Object.assign(document.createElement('canvas'), { width: FW * 1.2, height: FH * 1.2 }), pg = plate.getContext('2d'); pg.scale(1.2, 1.2); drawCard(pg, { style: 'burnt', text: 'IN WHICH', sub: 'REEL FIVE', seed: 9, t: 9 })
  d.whisper(null); yield * d.card('burnt', 'IN WHICH', { sub: 'REEL FIVE', seed: 9, loose: false, keep: true, secs: 3.6 }); yield * d.preparing('spring')
  const set = d.scene('spring', { grade: 'card', x: 600 }); warmAges(); d.cardNow = null; d.lower = false; w.minX = -200; w.maxX = FW + 200
  const ground = { floor: (x, y, u, who) => who && who === w.get('tilly') ? EDGE - rise : EDGE }; let rise = 0, fall = 0, quake = 0; w.layers.push(ground); const tiles = []
  // a piece of the title, in the hands or on its way up
  const tile = (n0, n, who) => { const L = slots.slice(n0, n0 + n), x0 = Math.min(...L.map(s => s.x - s.w / 2)), x1 = Math.max(...L.map(s => s.x + s.w / 2)), t = { L, n0, cx: (x0 + x1) / 2, cy: last.y - 36, w: x1 - x0 + 22, who, x: -400, y: 0, rot: 0, k: 0, on: true }; tiles.push(t); return t }
  const drawTile = (c, t) => { const h = 47, W = t.w / 2, j = i => (hash(t.n0 * 9 + i) - .5) * 8; c.save(); c.translate(t.x, t.y); c.rotate(t.rot); c.globalAlpha = 1 - t.k; c.beginPath(); c.moveTo(-W + j(1), -h + j(2)); c.lineTo(W + j(3), -h + j(4)); c.lineTo(W + j(5), h + j(6)); c.lineTo(-W + j(7), h + j(8)); c.closePath(); c.lineWidth = 4; c.strokeStyle = 'rgba(255,255,255,.75)'; c.stroke(); c.fillStyle = '#000'; c.fill(); c.globalAlpha = 1; c.translate(-t.cx, -t.cy); t.L.forEach((s, i) => drawSlots(c, [s], 1, { seed: t.n0 + i + 2 })); c.restore() }
  const held = (t, a) => { const n = a.p.handAt('N'), f = a.p.handAt('F'); t.x = (n.x + f.x) / 2; t.y = (n.y + f.y) / 2 - 44; t.rot = Math.atan2(n.y - f.y, Math.max(20, Math.abs(n.x - f.x))) * .3 + Math.sin(d.time * 7 + t.n0) * .03 }
  d.lens = (c, t) => {
    if (fall) w.draw(c, t); c.save()
    if (fall) { const q = Math.cos(fall * fall * Math.PI / 2); if (q < .004) { c.restore(); return } c.translate(600, FH); c.transform(1 + (1 - q) * .12, 0, 0, q, 0, 0); c.translate(-600, -FH) } else if (quake) { c.translate(600, 800); c.rotate(Math.sin(d.time * 31) * .004 * quake); c.translate(-600, -800) }
    c.fillStyle = '#fff'; c.fillRect(0, 0, FW, FH); c.drawImage(plate, 0, 0, FW, FH); slots.forEach((s, i) => { if (up[i]) drawSlots(c, [s], clamp((d.time - up[i]) / .16), { seed: i + 2 }) }); c.restore()
    if (fall) return; for (const a of [...w.actors].sort((a, b) => a.z - b.z)) if (a.live) a.draw(c); for (const o of tiles) if (o.on) drawTile(c, o); for (const b of w.things) b.draw(c)
    for (const a of w.actors) if (a.emo && a.live) w.drawEmo?.(c, a)
  }
  d.bg((function * () { yield () => { for (const t of tiles) if (t.a && !t.up) held(t, t.a); return d.lens === 0 } })())
  const press = t => { t.on = false; t.L.forEach((s, i) => { up[t.n0 + i] = d.time + i * .05 }); sound.event('stamp', { gain: .8, pan: clamp((t.cx - 600) / 700, -1, 1) }) }
  let n = 0; const here = []
  for (const [id, n0, k, side, at] of CREW) {
    const t = tile(n0, k, id), x = t.cx - 5, a = w.add(id, side < 0 ? -90 : FW + 90, -side, { y: EDGE }); a.scripted = a.locked = true; a.p.hold = 'letterblock'; a.p.letter = ' '; a.p.bare = true; a.z = hash(n0 + 3); t.a = a; here.push(a)
    run(d, function * () {
      const far = Math.abs(x - a.x), v = Math.min(a.n.run, id === 'mayor' ? 105 : a.n.run)
      yield Math.max(0, at - far / v); a.walk(x, { run: id !== 'mayor', face: 1 }); if (a.order) a.order.slow = v / (id === 'mayor' ? a.n.walk : a.n.run); a.order.leap = true
      yield * d.until(() => !a.order, 8); yield .22; t.up = true; a.act('cheer', .5); const p = { x: t.x, y: t.y, r: t.rot }, s0 = d.time
      yield () => { const q = clamp((d.time - s0) / .2); t.x = lerp(p.x, t.cx, q); t.y = lerp(p.y, t.cy, q); t.rot = lerp(p.r, 0, q); t.k = q; return q >= 1 }
      press(t); sound.note('tilly', n++, { gain: .6, pan: clamp((t.cx - 600) / 700, -1, 1) }); a.p.hold = null; yield .5; a.p.facing = x < 600 ? 1 : -1; a.act('lookup', 60)
    })
  }
  const cat = w.add('cat', -80, 1, { y: EDGE }); cat.scripted = cat.locked = true; cat.z = 2; here.push(cat); run(d, function * () { yield 4.4; yield * go(d, cat, 640, { slow: 1.25 }); cat.act('sit', 60) })
  // Tilly brings the last one. She is too small for it
  const t = w.add('tilly', FW + 90, -1, { y: EDGE }), tx = last.x + 26; t.scripted = t.locked = true; t.p.hold = 'letterblock'; t.p.letter = ' '; t.p.bare = true; t.z = 3; here.push(t)
  const S = tile(slots.length - 1, 1, 'tilly'), T = w.put('last letter', FW + 90, 700, { r: 46, cy: 42, fixed: true, grab: false, real: true, bounce: .2 }); S.on = false; let hers = true, set1 = false, lost = 0
  const swing = clock(d); T.draw = c => { if (set1) return; S.x = T.x; S.y = T.y - 42; S.rot = hers ? S.rot : damp(S.rot, T.rot * .6, 9, swing()); drawTile(c, S) }
  T.ghost = true; T.think = () => {                                // it falls down to the edge of the card, not to the ground of the river behind it
    if (hers) { held(S, t); T.x = S.x; T.y = S.y + 42; T.rot = S.rot } else if (T.state === 'free' && T.y >= EDGE && T.vy >= 0) { if (T.vy > 160) sound.event('drop', { gain: .5, pan: w.pan(T.x) }); T.y = EDGE; T.vy = T.vy > 160 ? -T.vy * .25 : 0; T.vx *= .5; T.vr = 0; T.rot = damp(T.rot, 0, 20, .05); T.x = clamp(T.x, 50, FW - 50) }
  }
  const gap = () => len(T.x - last.x, T.y - 42 - (last.y - 36)), hang = () => { set1 = true; hers = false; if (w.held === T) w.held = null; T.live = false; press(S); sound.note('tilly', n++, { gain: .8 }); d.magnet = null }
  yield 5.6; yield * go(d, t, tx, { fast: true, slow: .8, face: -1 }); yield * d.until(() => here.every(a => a === t || a === cat || !a.p.hold), 6); yield .5
  for (let i = 0; i < 2; i++) { t.act('cheer', .75); sound.event('hop', { gain: .5 }); yield .95 } t.act('lookup', 99); t.lookAt = { x: 560, y: 300 }; T.grab = true; yield .4
  d.magnet = () => w.held === T && gap() < 150 ? { x: last.x - T.x, y: last.y - 36 - (T.y - 42) } : null
  // whatever falls down is fetched again by her
  run(d, function * () { while (!set1) { const dt = clock(d); yield () => { const q = dt(); return set1 || !hers && w.held !== T && T.y > EDGE - 4 && (lost += q) > .9 }; lost = 0; if (set1) return; T.vx = 0; t.lookAt = null; yield * go(d, t, clamp(T.x, 60, 1140), { fast: true, secs: 6 }); if (set1 || w.held === T || T.y < EDGE - 8) continue; t.act('kneel', .3); yield .3; if (w.held === T) continue; hers = true; T.fixed = true; T.state = 'rest'; t.p.hold = 'letterblock'; yield * go(d, t, tx, { fast: true, face: -1 }); t.act('lookup', 99) } })
  w.on.grab = b => { if (b === T) { if (hers) { t.p.hold = null; t.act('cheer', 1.2) } hers = false; T.fixed = false } }
  yield * task(d, { id: 'last', kind: 'carry', secs: 26, wait: 7, at: () => w.held === T ? { x: last.x, y: last.y - 36 + (hand.pinch.y - (T.y - 42)) } : { x: T.x, y: T.y - 42 }, mark: true, more: { grip: () => w.held === T, pose2: 'open' },
    fn: () => { if (set1) return true; const g = gap(); if (w.held === T ? g < 34 : !hers && g < 120) hang(); return set1 }, ghost: () => ({ pose: 'open', path: [[T.x + 40, T.y + 60], [T.x, T.y - 42], [T.x, T.y - 42, 1], [last.x, last.y - 36, 1], [last.x, last.y - 36]], secs: 2.2 }),
    alone: function * () {                                       // somebody has to lift her. It is the baker
      if (set1) return; const b = w.get('baker'); d.magnet = null; T.grab = false; yield * d.until(() => hers && !t.order, 7); if (!hers) { hers = true; T.fixed = true; t.p.hold = 'letterblock' } b.relax(); yield * go(d, b, tx - 34, { fast: true, slow: 1.7, face: 1, secs: 5 }); b.act('carry', 99); sound.event('creak', { gain: .5 }); t.act('idle', .1); const t0 = d.time
      yield () => (rise = 112 * smooth(0, 1.1, d.time - t0)) >= 112; yield .35; const x = T.x, y = T.y, s0 = d.time; hers = false; T.fixed = true; yield () => { const q = clamp((d.time - s0) / .22); T.x = lerp(x, last.x, q); T.y = lerp(y, last.y + 6, q); return q >= 1 }; hang(); t.p.hold = null; t.act('cheer', .8); yield .8; const t1 = d.time; yield () => (rise = 112 * (1 - smooth(0, .7, d.time - t1))) <= 0; b.relax()
    } })
  d.magnet = null; t.p.hold = null; t.lookAt = null; for (const a of here) if (a.state === 'ground') { a.relax(); a.act(a === cat ? 'sit' : 'lookup', 60) } yield 2.1
  // it was only leaning. They know this town
  sound.event('creak', { gain: .8 }); quake = 1; cat.emote('!'); for (const a of here) { a.lookAt = null; a.relax() } yield .55; sound.event('gasp', { gain: .6 }); for (const a of here) { a.walk(a.x < (a.id === 'cat' ? 0 : 600) ? -160 : FW + 160, { run: true }); a.order.leap = true; a.order.slow = 1.9 } quake = 2.4; yield 1.55
  w.actors = []; w.things = []; w.layers = []; w.on = {}; w.minX = 50; w.maxX = 1950; const P = people(d); d.tone('spring', 1.6); d.magnet = null
  const t0 = d.time; yield () => (fall = Math.max(.01, clamp((d.time - t0) / .95))) >= 1; d.lens = 0; w.shake = .5; sound.event('drop', { gain: 1 }); sound.event('paperfall', { gain: .8 }); return { P, set }
}

/* ------------------------------------------------------------------ 10.2 the bank */
// the kite hangs on a string from the hand of the man upstairs, else his big shadow hides it. Whoever pulls on it gets it a little out of place, not more
const TOP = 26, LINE = 112                                       // where fingers take it, below the middle of the kite. How far it hangs below his
function kiteOn(d, K, old) {
  const { w, hand } = d; let px = 0, py = 0, last = d.time; K.cy = TOP; K.ox = 0; K.out = 0; K.body = () => ({ x: K.x + K.ox, y: K.y - TOP })
  K.draw = c => {
    const dt = clamp(d.time - last, 0, .1), p = w.toWorld(hand.pinch.x, hand.pinch.y), x = p.x - K.x - K.ox, y = p.y - K.y + TOP, l = len(x, y) || 1, n = w.tug === K ? 46 * (1 - Math.exp(-l / 80)) : 0; last = d.time
    px = damp(px, x / l * n, 10, dt); py = damp(py, y / l * n, 10, dt); K.ox = damp(K.ox, K.by ? K.out * (1 + Math.sin(d.time * 1.3) * .09) : 0, K.by ? 2.4 : 9, dt); const X = K.x + K.ox, Y = K.y
    let to = K.opt.to; if (K.by) { const q = w.toWorld(old.pinch.x, old.pinch.y); to = { x: q.x - px, y: q.y - py } } c.save(); c.translate(px, py); drawProp(c, 'kite', X, Y, K.s, { ...K.opt, rot: K.rot + px * .006 - (K.by ? K.ox * .002 : 0), t: K.t, to, slack: K.by ? 12 - n * .2 : K.opt.slack }); c.restore()
  }
}
function people(d) {
  const { w } = d, P = {}, put = (id, x, f, hold) => { const a = P[id] = w.add(id, x, f); a.scripted = true; if (hold !== undefined) a.p.hold = hold; return a }
  put('fiddler', 118, 1, 'violin').act('play', 60); put('widow', 214, 1); put('mayor', 306, 1); put('cat', 384, -1).act('sleep', 1e5); put('tilly', 428, 1, 'suitcase'); put('baker', 654, -1, 'loaf'); put('lamplighter', 738, 1); put('constable', 797, 1, null); put('professor', 848, 1)
  P.tilly.p.caseS = 1.6; P.tilly.p.also = 'kite'; P.tilly.locked = P.baker.locked = true
  // after such an evening nobody is afraid of the hand any more. Whoever has nothing to say looks up at it and waves
  for (const a of Object.values(P)) { a.trust = Math.max(a.trust, .6); a.fear = 0; a.seen = true } for (const id of ['fiddler', 'widow', 'mayor', 'cat']) P[id].scripted = false
  // whoever falls into the river comes out again on this side
  w.on.fell = a => { a.x = 560 + hash(a.x | 0) * 200; a.y = GROUND; a.state = 'ground'; a.vy = 0; a.palm = null; a.act('shiver', 2.5) }; w.on.grab = b => { if (b.id && b.p) d.stats.lifted++ }
  return P
}
function * bank(d, P, set) {
  const { w, sound, hand } = d, t = P.tilly, st = set.state, n = Math.max(1, set.stars?.length || 5); d.figures = ['open', 'flat']; w.cut(600); sound.mood('spring', 1.6); sound.loop('river', .3); yield 1.9
  // Old Wick puts out what is still burning up there
  const wick = P.lamplighter, each = Math.min(.85, 6 / n); run(d, function * () {
    let tune = 0; wick.act('lookup', 60); for (let i = n; i > 0; i--) { const t0 = d.time; if (n < 9 || i % 3 === 0) { wick.act('cheer', .3); sound.note('lullaby', tune++, { gain: .4, low: false }) } yield () => { const q = clamp((d.time - t0) / (each * .7)); st.stars = (i - q) / n; return q >= 1 }; wick.act('lookup', 60); yield each * .3 } wick.relax()
  })
  yield 1.5; t.p.facing = 1; yield * go(d, t, 452, { slow: .5 }); t.act('idle', .1); sound.event('creak', { gain: .3 }); yield .9
  yield * go(d, P.baker, 640, { face: -1 }); yield .3; yield * d.says('baker', 'Supper?'); yield .35; yield * d.says('tilly', 'No.'); yield 1.1
  // he does not argue
  const o0 = d.time; sound.event('drawer', { gain: .5 }); yield () => (t.p.caseOpen = smooth(0, .35, d.time - o0)) >= 1; yield .3; P.baker.act('kneel', .8); yield .45; P.baker.p.hold = null; t.p.loaf = true; sound.event('drop', { gain: .35 }); yield .8
  yield * d.says('baker', 'One loaf. For the small customer.'); const o1 = d.time; yield () => (t.p.caseOpen = 1 - smooth(0, .25, d.time - o1)) <= 0; sound.event('land', { gain: .45 }); yield .8
  // the river has become wide
  w.look(930, 1, 450, .85); P.professor.lookAt = { x: 1400, y: 760 }; yield 2.2; yield * d.says('professor', 'It has grown.'); yield .3
  P.constable.act('kneel', 60); P.constable.lookAt = { x: 900, y: 790 }; yield .9; yield * d.says('constable', 'Cut again. The edge is fresh.', { still: true }); yield .4; P.constable.relax(); P.constable.lookAt = null
  // nobody says who did it
  const all = ['professor', 'constable', 'lamplighter', 'baker', 'mayor']; for (const id of all) { const a = P[id]; if (!a.live || a.state !== 'ground') continue; a.lookAt = d.handIn() ? w.toWorld(hand.palm.x, hand.palm.y) : { x: 1180, y: 60 }; a.act('lookup', 60); yield .28 } yield 1.5
  sound.event('cough', { gain: .5 }); for (const id of all) { P[id].lookAt = null; P[id].relax() } P.constable.p.facing = -1; yield .5

  // everybody comes closer. She pushes with one hand, the other one has the kite
  w.look(CREST, 1, 450, 1); P.professor.z = P.constable.z = P.baker.z = P.mayor.z = -1; P.fiddler.relax(); P.professor.walk(806, { face: 1 }); P.constable.walk(848, { face: 1 }); P.lamplighter.walk(566, { face: 1 }); P.mayor.walk(664, { face: 1 }); P.baker.walk(612, { face: 1 }); P.widow.walk(520, { face: 1 }); P.fiddler.walk(460, { face: 1 }); P.cat.relax()
  yield * go(d, t, 560, { slow: .85 }); sound.event('creak', { gain: .4 }); t.act('shiver', .7); yield .8; yield * go(d, t, 694, { slow: .85 }); P.cat.walk(742, { face: 1 }); t.act('push', .6); sound.event('creak', { gain: .5 }); yield 1
  // the hand of the man upstairs
  const kite = { t: null }, old = new OldHand(d); sound.mood('elegy', 1.2); sound.event('notice', { gain: .5 }); old.show({ x: 300, y: 215, over: true, pose: 'open', secs: 2.8 }); yield 1.1
  for (const a of Object.values(P)) if (a.live && a.state === 'ground') { a.act(a === P.cat ? 'sit' : 'lookup', 60); if (a !== t) a.emote?.('!', .8) } P.mayor.p.hatOff = 1; yield 2.2
  const at = () => { const f = t.p.handAt('F'), q = -.4 + Math.sin(t.p.t * 1.3) * .1; return { x: f.x + Math.sin(q) * 92 * t.p.facing, y: f.y - Math.cos(q) * 92 } }
  t.act('idle', .1); t.lookAt = w.toWorld(300, 215); yield .9; t.p.look = null; yield * old.moveTo(w.toFilm(at().x, 0).x, w.toFilm(0, at().y - 26).y, 1.7); old.h.setGrip(true); yield .22
  const k0 = at(), K = kite.t = w.put('kite', k0.x, k0.y, { r: 34, s: .66, cy: 26, grab: false, real: true }); kiteOn(d, K, old); t.p.also = null; old.take(K); t.lookAt = null; t.act('idle', .1); yield .3; old.moveTo(290, 190, 1.8); const g0 = d.time; yield () => { const q = smooth(0, 1.5, d.time - g0); K.s = lerp(.66, 1, q); K.cy = lerp(TOP, LINE, q); K.out = 104 * q; return q >= 1 }; sound.theme('tilly', 'soft'); yield .7
  // two hands
  P.mayor.relax(); P.mayor.p.hatOff = 0; P.mayor.lookAt = w.toWorld(290, 260); yield .9; if (d.handIn()) P.mayor.lookAt = w.toWorld(hand.palm.x, hand.palm.y); yield .9; yield * d.says('mayor', 'Ten fingers. And a permit.'); P.mayor.lookAt = null; yield .9
  for (const a of Object.values(P)) if (a !== t && a.state === 'ground') a.relax()
  t.lookAt = w.toWorld(330, 330); yield .5; yield * d.says('tilly', 'What if something happens to me?', { still: true }); yield .5; d.whisper('Something will.'); yield 2.6; d.whisper(null); t.lookAt = null; yield .5
  old.moveTo(150, -560, 2.4); yield 1.7; return { old, K }
}

/* ------------------------------------------------------------------ 10.3 the bridge */
const shifted = (o, x, y) => { const q = JSON.parse(JSON.stringify(o)); for (let i = 0; i < q.n * 8; i += 8) { q.c[i] += x; q.c[i + 1] += y; q.c[i + 3] += x; q.c[i + 4] += y } q.p = q.p.map((v, i) => v + (i % 2 ? y : x)); if (q.t) q.t = [q.t[0] + x, q.t[1] + x, q.t[2] + y]; return q }
// the light keeps what holds still: the shadow of the player's hand stays, and people can walk on it. Under every step it gives a little
class Kept {
  constructor(d, data) { this.d = d; const h = this.h = Hand.thaw(data); h.owner = this; h.darkness = .72; this.base = h.caps.slice(); this.k = 0; this.go = 0; d.hands.push(this); d.w.hands.push(h) }
  update(dt) {
    const h = this.h, w = this.d.w, on = w.actors.find(a => a.live && a.palm?.h === h), x = on ? w.toFilm(on.x + 26 * on.p.facing, 0).x : this.x; this.x = x; this.k = damp(this.k, on ? 1 : 0, 6, dt)
    if (x != null) { const step = 4 + 2.4 * Math.abs(Math.sin((on?.p.phase || 0) * Math.PI * 2)), dip = u => step * this.k * Math.exp(-(((u - x) / 74) ** 2)); for (let i = 0; i < h.count * 8; i += 8) { h.caps[i + 1] = this.base[i + 1] + dip(this.base[i]); h.caps[i + 4] = this.base[i + 4] + dip(this.base[i + 3]) } }
    if (this.go) { h.darkness = Math.max(0, h.darkness - dt / 1.4); if (h.darkness <= 0) this._out() } else h.darkness = Math.min(.97, h.darkness + dt / 1.2)
  }
  leave() { this.go = 1; const H = this.d.w.hands, i = H.indexOf(this.h); if (i >= 0) H.splice(i, 1) }
  _out() { this.leave(); this.h.present = 0; const D = this.d.hands, i = D.indexOf(this); if (i >= 0) D.splice(i, 1) }
}

function * bridge(d, P) {
  const { w, sound, hand } = d, t = P.tilly, H = new OldHand(d), Y = w.toFilm(0, GROUND).y; let X = X0, bridge = null; for (const a of Object.values(P)) { a.locked = true; a.minds = false; if (w.held === a) w.release() } t.minds = false; let near = true; d.bg((function * () { yield () => { for (const a of Object.values(P)) if (a !== t && !a.lying && !a.across && a.state === 'ground' && a.x < 878) { a.palm = null; a.y = GROUND } return !near } })())   // whoever stands on his wrist does not travel with it
  sound.mood('spring', 2); H.show({ x: 530, y: 560, pose: 'open', secs: 2.6 }); yield 2.9; for (const a of [P.professor, P.constable, P.mayor]) a.act('lookup', 3); yield * H.lieFlat(X, Y, 3.4); H.shake(.85, .8); yield 1.6
  P.professor.act('point', 1.6); yield .9
  // tip to tip. His hand comes as far as it can, the light does the rest
  const tip = () => H.tray ? H.tray.x1 : X + 290, reach = () => { const q = hand.tray; return hand.pose === 'flat' && hand.solid && hand.present > .8 && q && hand.palm.x > 520 && Math.abs(q.y - Y) < 150 * d.ease ? q : null }
  H.follow(() => { const q = reach(); X = clamp(q ? X0 + (q.x0 + 12 - (tip() - (H.at.x - X0))) : X0, X0 - 28, X0 + 58); return { x: X, y: Y } })
  const tall = () => d.touch || d.by === 'real' ? 60 : 34, meets = () => { const q = reach(); if (!q) return false; const g = q.x0 - tip(); return g > -90 && g < 60 && Math.abs(q.y - Y) < tall() }
  d.magnet = () => { const q = reach(); if (!q) return null; const g = q.x0 + 12 - tip(); return { x: Math.abs(g) < 230 ? -g : 0, y: Y - q.y } }
  let said = false; const did = yield * task(d, { id: 'meet', kind: 'bridge', hold: .5, secs: 38, wait: 17, at: () => ({ x: tip() + 148, y: Y - 4 }), say: { mouse: 'Press 2. Lay your flat hand against mine.', real: 'Lay your flat hand against mine.', touch: 'Tap the flat hand. Lay it against mine.' }, more: { now: true, pose2: 'flat' }, fn: () => { if (reach() && !said) { said = true; sound.event('notice', { gain: .35 }); H.shake(.45, .5) } else if (!reach() && said) { said = false; H.shake(.85, .5) } return meets() },
    ghost: () => ({ pose: 'flat', path: [[1010, 560], [tip() + 214, Y]], secs: 2.4 }), alone: function * () {} })
  if (did) {
    // it touches. The trembling stops, and after one second the light keeps it
    sound.event('calm', { pitch: 1.2 }); H.calm(.9); let keep = hand.freeze(); const t0 = d.time; d.whisper(null); yield () => { if (meets()) keep = hand.freeze(); sound.event('calm', { pitch: 1.2 + .8 * clamp(d.time - t0) }); return d.time - t0 > 1 }
    const q = keep.t || [tip() - 10, tip() + 310, Y]; bridge = new Kept(d, shifted(keep, clamp(tip() - 12 - q[0], -70, 70), clamp(Y - q[2], -70, 70))); d.magnet = null; w.noFloor = true; H.fn = null; hand.setPose('open'); d.figures = ['open']; sound.event('snap', { gain: 1 }); w.shake = .3
    d.photo('bridge10', 3.4); yield 1.1; P.professor.p.facing = 1; P.professor.act('point', 1.2); yield .5; yield * d.says('professor', 'It holds. You may rest your arm.'); yield .4
  } else { d.magnet = null; d.whisper(null); w.noFloor = true; H.shake(.5, 1); yield * row(d, P, H) }

  // she walks, and every few steps she is a year older
  sound.mood('together', 1.6); d.figures = ['open']; const old1 = bridge ? tip() : X0 + 256, mid = w.toWorld(old1 - 26, 0).x; let age = 7, seen = 0
  const grow = () => { const a = 7 + clamp(Math.floor((t.x - 884) / 50), 0, 12); if (a > age) { age = a; t.become(tillyAt(age)); t.p.caseS = lerp(1.6, 1, (age - 7) / 12); if (t.order) t.order.slow = 60 / t.n.walk; sound.event('ageing'); sound.event('snap', { gain: .18, pitch: 1.4 }) } if (bridge && meets() && t.x > mid && Math.floor(t.x / 40) !== seen) { seen = Math.floor(t.x / 40); sound.note('tilly', seen % 28, { gain: .3 }) } }
  const step = function * (x, v = 60) { t.walk(x); if (!t.order) return; t.order.slow = v / t.n.walk; t.order.leap = true; const o = t.order; yield * d.until(() => { grow(); if (t.order) t.order.leap = true; return t.order !== o }, 26) }
  if (!bridge) run(d, function * () { yield () => t.x > P.mayor.x + 40 || !P.mayor.lying; if (P.mayor.lying) yield * d.says('mayor', 'Mind the hat.', { still: true }) })
  yield * step(mid - 6); t.act('idle', .1); yield .7; t.p.facing = -1; for (const id of ['mayor', 'baker', 'professor', 'constable']) if (!P[id].lying) P[id].relax(); yield 1.7

  // the last angry card
  sound.mood('silence', .25); sound.loop('river', 0); sound.loop('projector', .25); yield .25
  for (const a of Object.values(P)) { a.hush = a.mode; if (!a.lying && a !== t) a.act('idle', .1) }
  yield * d.strike('STAY', 'STAY', { over: true, x: 600, y: 262, size: 214, say: null, secs: 3.2, pause: .9, keep: true, stuck: { word: 'STAY', say: 'Not that one. That one is mine.' },
    alone: function * () { const L = d.cardNow?.sheet; if (!L) return; d.cardNow.auto = true; if (d.whisperNow && !d.whisperNow.end) yield 1.3; L.fallAll({ every: .85, shake: .6, last: 1.7 }); yield * d.until(() => L.gone, 12) } })
  d.cardNow = null; d.whisper(null); yield .8; t.p.facing = 1; yield .6; sound.loop('river', .3); sound.loop('projector', .8); sound.mood('together', 1.8); yield .5
  d.photo('ageing', 2.4); yield * step(1566); while (age < 19) { age++; t.become(tillyAt(age)); sound.event('ageing'); yield .12 } t.p.caseS = 1; t.act('idle', .1); yield 1.1; t.p.facing = -1; yield .9
  // nobody waves. Then somebody does
  if (!P.widow.lying) { P.cat.act('sit', 20); P.mayor.p.hatOff = 1 } yield 1.3; P.mayor.p.hatOff = 0; t.act('wave', 1.6); yield 1.8
  if (bridge) bridge.leave(); else run(d, () => up(d, P)); yield .4; yield * H.hide(2); near = false; w.noFloor = false; t.p.facing = 1; return
}

// Nothing done: the whole town lies down in a row and holds each other's feet
const ROW = ['widow', 'lamplighter', 'baker', 'fiddler', 'professor', 'mayor', 'constable']
function * row(d, P, H) {
  const { w, sound } = d, t = P.tilly, R = plankRow(ROW, 0, 1), L = R.at(-1).x + R.at(-1).len, x0 = 1506 - L; for (const r of R) { r.x += x0; r.a = P[r.id]; r.p = r.a.p }
  const over = R.map(r => ({ ...r, top: null })), floor = { floor: (x, y, u, who) => { if (who?.lying || who?.across) return GROUND; let best = null; for (const r of R) if (r.a.lying && x >= r.x - 4 && x <= r.x + r.len) best = Math.min(best ?? 1e9, GROUND - plankTop(r, x - r.x)); return best } }; w.layers.push(floor); d.rowFloor = floor; d.bg((function * () { yield () => { for (const r of R) if (r.a.lying) { r.a.x = r.x; r.a.y = GROUND; r.a.palm = null } return !w.layers.includes(floor) } })())
  P.constable.emote('!', 1); P.constable.p.facing = -1; P.constable.act('wave', 1.2); sound.event('whistle', { gain: .5 }); yield 1.2; t.act('idle', .1)
  const lie = function * (r, fast = true) { const a = r.a; a.relax(); a.lookAt = null; a.p.hold = null; a.across = true; a.z = -2; a.walk(r.x, { run: fast, face: 1 }); if (a.order) { a.order.leap = true; a.order.slow = 1.45 } const o = a.order; yield * d.until(() => a.order !== o, 6); a.order = null; a.x = r.x; a.p.facing = 1; a.across = false; a.lying = true; a.act('plank', 1e6); sound.event('land', { gain: .5, pan: w.pan(a.x) }) }
  // over the gorge one after the other, each across the backs of the others. The slow ones hold the feet of the first
  run(d, function * () { yield .5; for (const i of [2, 1, 0]) { yield * lie(R[i], false); yield .1 } }); for (const i of [3, 4, 5, 6]) { yield * lie(R[i]); yield .15 } yield 1.2; P.cat.act('sit', 60)
}
const plankTop = (r, dx) => { r.f ||= []; const i = Math.round(dx / 9); return r.f[i] ??= PLANK(r.id, i * 9) }
const TOPS = {}, PLANK = (id, dx) => (TOPS[id] ||= plankOf(id)).top(dx)
// she is over. They come back the way they went
function * up(d, P) { for (const id of [...ROW].reverse()) { const a = P[id]; if (!a.lying) continue; a.across = true; a.lying = false; a.relax(); a.z = -1; a.walk({ constable: 846, mayor: 664, professor: 806, fiddler: 460, baker: 612, lamplighter: 566, widow: 520 }[id], { run: true, face: 1 }); if (a.order) { a.order.leap = true; a.order.slow = 1.7 } yield .4 } yield * d.until(() => ROW.every(id => !P[id].order), 6); for (const id of ROW) P[id].across = false; const i = d.w.layers.indexOf(d.rowFloor); if (i >= 0) d.w.layers.splice(i, 1) }

/* ------------------------------------------------------------------ 10.4 the kite */
const SIDE = 132, RISE = 196                                    // where the kite stands from her hand
function * letGo(d, P, { old, K }) {
  const { w, sound, hand } = d, t = P.tilly; sound.mood('elegy', 2.5); w.look(1300, 1, 450, 1); yield 1.4
  // it is still in his hand
  old.trem = old.h.tremble = .18; K.grab = false; K.cy = 150; yield * old.moveTo(470, 190, 2.6); old.clench(); t.lookAt = K; t.act('lookup', 99); yield .7; K.grab = true
  const pin = () => w.toFilm(K.x + K.ox, K.y - TOP), her = () => { const f = t.p.handAt('F'); return w.toFilm(f.x, f.y) }; let mine = false, blown = false; w.on.grab = b => { if (b === K) { K.cy = TOP; K.opt.to = null } }
  // the wind takes it across
  const wind = function * () { if (blown) return; blown = true; if (w.held === K) w.held = null; if (w.tug === K) w.tug = null; K.by?.let?.(K); K.grab = false; K.x += K.ox; K.ox = 0; K.fixed = true; K.state = 'rest'; t.act('idle', .1); t.lookAt = K; t.p.also = 'string'; sound.event('kite', { gain: .9 }); sound.loop('wind', .16); const x = K.x, y = K.y, t0 = d.time, S = clamp(len(x - t.x, y - 560) / 210, 1, 3); yield () => { const q = smooth(0, 1, (d.time - t0) / S), f = t.p.handAt('F'); K.x = lerp(x, f.x + SIDE, q) + Math.sin(d.time * 3) * 9 * (1 - q); K.y = lerp(y, f.y - RISE, q) - Math.sin(q * Math.PI) * 60; K.rot = Math.sin(d.time * 2.6) * .2 * (1 - q) + .2 * q; if (q > .8) K.opt.to = f; return q >= 1 } }
  const idle = function * () { d.mark = null; if (old.has === K) { old.openFingers(3); old.onFinger = n => sound.note('waltz', n, { gain: .55 }); yield * d.until(() => old.has !== K, 5) } yield * wind() }
  const got = yield * task(d, { id: 'kite', kind: 'carry', secs: 32, wait: 9, mark: true, say: 'The kite. She will want it.', more: { now: true, grip: () => w.tug === K, pose2: 'open' }, at: pin, fn: () => w.tug === K || w.held === K, ghost: () => ({ pose: 'open', path: [[pin().x + 120, 640], [pin().x, pin().y], [pin().x, pin().y, 1]], secs: 2 }), alone: idle })
  if (got) {
    // it does not come. His fingers are closed
    sound.event('creak', { gain: .5 }); const pulled = yield * task(d, { id: 'hold', kind: 'carry', hold: 3, secs: 30, wait: 12, say: 'Keep holding. Carry it down to Tilly.', more: { now: true, grip: () => true, pose2: 'open' }, at: () => w.tug === K ? { x: pin().x + 150, y: pin().y + 130 } : pin(), fn: () => w.tug === K, alone: idle })
    if (pulled) {
      sound.mood('silence', 1.6); old.onFinger = n => sound.note('waltz', n, { gain: .7 }); d.whisper('Keep holding. Carry it down to Tilly.'); yield * old.openFingers(3.2); mine = w.held === K; d.whisper(null); old.calm(1)
      if (mine) { t.p.also = 'string'; t.act('idle', .1); run(d, function * () { yield * d.until(() => blown || w.held !== K || len(pin().x - her().x, pin().y - her().y) < 250, 3.4); if (!blown && w.held === K) d.whisper('Then let go.') })
        yield * d.attempt({ id: 'give', kind: 'carry', secs: 20, at: () => ({ x: her().x - 20, y: her().y - 96 }), more: { grip: () => len(pin().x - her().x + 20, pin().y - her().y + 96) > 60, pose2: 'open' }, fn: () => w.held !== K, alone: function * () {} }) }
      yield * wind(); d.whisper(null)
    }
  }
  if (!blown) yield * wind(); old.hide(3); sound.event('save', { gain: .35 }); yield .5; K.think = k => { const f = t.p.handAt('F'); k.opt.to = f; if (!k.high) { k.x = f.x + SIDE + Math.sin(d.time * 1.7) * 6; k.y = f.y - RISE + Math.sin(d.time * 2.3) * 5; k.rot = .2 + Math.sin(d.time * 1.9) * .1 } }
  // she looks up at the player. It is all she says
  t.p.facing = -1; t.lookAt = d.handIn() ? w.toWorld(hand.palm.x, Math.min(hand.palm.y, 420)) : { x: t.x - 170, y: 260 }; t.act('lookup', 99); yield 1.3; yield * d.says('tilly', 'Thank you, Hand.', { min: 2.6, still: true }); yield 1.5
  t.lookAt = null; t.relax(); t.p.facing = 1; sound.mood('spring', 2); yield .7; const h0 = d.time, y0 = K.y, x0 = K.x; K.opt.slack = 40
  K.think = k => { const f = t.p.handAt('F'), q = smooth(0, 6, d.time - h0); k.opt.to = f; k.x = lerp(x0, f.x + 128, q) + Math.sin(d.time * 1.1) * 14 * q; k.y = lerp(y0, 176, q) + Math.sin(d.time * 1.7) * 9; k.rot = lerp(.2, .3, q) + Math.sin(d.time * 1.9) * .08 }
  sound.event('kite', { gain: .7 }); yield 2.4; w.leave(t, 1); if (t.order) t.order.slow = .92; let gone = false; w.on.left = a => { if (a === t) gone = true }; yield * d.until(() => gone || !t.live, 14); K.fixed = true; const kx = K.x; K.think = k => { k.x += 1.2; k.opt.to = { x: k.x - 60, y: 700 } }; sound.loop('wind', 0)
}

/* ------------------------------------------------------------------ the reel */
export function * reel10(d) {
  const { w, sound } = d; d.setOpts.spring = { trees: d.flags.stamps || [], stars: d.flags.stars || [] }; d.enter(10); d.learn('flat')
  const { P, set } = yield * title(d), k = yield * bank(d, P, set); yield * bridge(d, P); yield * letGo(d, P, k)
  // everybody is still looking
  w.look(900, 1, 450, .55); for (const a of Object.values(P)) if (a.live) { a.relax(); a.p.facing = 1; a.lookAt = null } P.cat.walk(820, { face: 1 }); yield 3; sound.mood('silence', 2.6); yield 1.6; yield * d.says('professor', 'What comes after the last picture?'); yield 3.2
  // the way out has been there the whole time
  d.quiet = true; d.rate.zoom = .5; d.to.zoom = 1; d.to.pan = 1; sound.event('sign', { gain: 1, pan: .8 }); d.to.sign = 1; yield 1.6; for (const id of ['cat', 'professor', 'constable', 'mayor', 'baker', 'lamplighter', 'widow', 'fiddler']) { const a = P[id]; if (!a.live) continue; a.lookAt = { x: 2400, y: 500 }; if (id !== 'cat') a.act('lookup', 60); yield .16 } yield 2.6
  sound.loop('river', 0); w.remember()
}
