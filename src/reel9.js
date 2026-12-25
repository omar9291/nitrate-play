// REEL NINE. He always shows it backwards. Somebody has to turn the film round.
// The can, five pieces of film and one lit window, and at the end the whole strip on the hand of the player. All film mechanics live in strip.js.
import { SOULS } from './world.js'
import { DE, tr } from './lang.js'
import { GROUND, clamp, lerp, smooth } from './const.js'
import { OldHand } from './oldhand.js'
import { drawProp } from './puppets.js'
import { labelWords } from './puppets2.js'
import { Strip, warm, GATE, H } from './strip.js'

const NOT = tr('NOT'), LONG = DE ? 1.42 : 1, LABEL = tr('REEL FIVE,\nTHE REST.\nDO NOT SHOW.'), CAN = { x: 268, r: 60, s: 2.25 }, TAG = { size: 34, w: 330, string: 0, thin: true }
const HOME = { fiddler: [46, 1], baker: [142, 1], widow: [424, 1], tilly: [508, 1], lamplighter: [716, -1], constable: [796, -1], mayor: [866, 1], professor: [1082, -1] }
const ANIMAL = ['wolf', 'bird', 'rabbit']

export function * reel9(d) {
  const { w, sound, hand } = d; d.enter(9); d.figures = ['open']; yield * d.preparing('lighttable'); yield * warm(); yield .2
  const set = d.scene('lighttable', { grade: 'glass', mood: 'silence' }), st = set.state; Object.assign(st, { gate: 0, table: .25, run: 0, full: 1 }); w.gather = 52
  const S = d.tools.strip = new Strip(d), P = {}, R = new OldHand(d), L = new OldHand(d), who = id => P[id]
  const all = fn => SOULS.forEach((id, i) => P[id] && fn(P[id], i)), look = p => all(a => { a.lookAt = p; if (p && a.state === 'ground' && !a.order && a.id !== 'cat') a.p.facing = p.x < a.x ? -1 : 1 })
  const tells = function * (txt, secs) { d.whisper(txt); yield secs; d.whisper(null); yield .35 }
  const move = (o, k, to, secs) => d.bg((function * () { const a = o[k], t0 = d.time; yield () => { const q = clamp((d.time - t0) / secs); o[k] = lerp(a, to, q * q * (3 - 2 * q)); return q >= 1 } })())
  const say = (id, txt, at) => { const a = P[id]; if (a.state === 'ground' && !a.order && !a.palm) a.act('talk', 1.6); return d.says(id, txt, { at }) }
  const wait = fn => d.until(fn, 6)
  // whoever is lifted off his place walks back to it
  const place = {}; const go = (id, x, face, o = {}) => { const a = P[id]; place[id] = { x, face }; if (a.state !== 'ground' || a.palm) return; a.walk(x, { face, ...o }) }
  w.on.land = a => { const p = place[a.id]; if (p && a.id !== 'cat') d.bg((function * () { yield 1.1; if (a.state === 'ground' && !a.palm) a.walk(p.x, { face: p.face }) })()) }

  // ------------------------------------------------------------ 9.1 the can
  const START = { fiddler: 60, baker: 420, widow: 520, tilly: 600, constable: 690, mayor: 790, lamplighter: 880, professor: 975, cat: 1080 }
  for (const id of SOULS) { const a = P[id] = w.add(id, START[id], id === 'fiddler' ? 1 : -1); a.scripted = true; place[id] = { x: START[id], face: -1 } } P.lamplighter.p.hold = 'lantern'; P.cat.locked = true
  const can = w.put('can', CAN.x, -260, { grab: false, fixed: true, grav: 0, s: CAN.s, cy: CAN.r * CAN.s - 14, gone: [], tip: 0, draw() {} }); w.layers.push({ z: 'mid', draw: ctx => can.live && drawCan(ctx, can) })
  R.show({ x: CAN.x, y: -330, over: true, secs: .05, size: 1.4 }); look({ x: 600, y: 300 }); yield * d.irisIn(600, 560); move(st, 'table', 1, 1.6); sound.event('creak', { gain: .4 }); yield 1.1
  R.take(can); can.step = canStep; look({ x: CAN.x, y: 200 }); yield * R.carry(CAN.x, GROUND - CAN.r * CAN.s * 2 + 14, 1.9)
  R.drop(true); can.y = GROUND - CAN.r * CAN.s; can.state = 'rest'; can.by = null; can.fixed = true; can.step = () => {}; sound.event('drop', { gain: 1, pan: -.4 }); w.shake = .5; for (const id of ['baker', 'widow', 'tilly', 'constable', 'mayor']) P[id].act('land', .4); yield .5; d.bg(R.hide(1.5))
  look({ x: CAN.x, y: 690 }); go('tilly', 446, -1); go('constable', 520, -1); go('baker', 590, -1); go('widow', 660, -1); go('mayor', 750, -1); go('lamplighter', 830, -1); go('professor', 920, -1); go('fiddler', 78, 1); yield 1.6
  // the word that is in the way
  const word = labelWords(LABEL, TAG).find(q => q.word.includes(NOT)), at = () => ({ x: CAN.x + word.x, y: can.y + tagY() + word.y }), n0 = at()
  const not = w.put('not', n0.x, n0.y, { r: 34, grav: .16, drag: 2.4, fixed: true, home: true, draw(ctx) { drawNot(ctx, this) } }); can.not = not; let pulled = false
  const old = w.on.grab; w.on.grab = b => { if (b === not && !pulled) { pulled = true; can.gone = [NOT]; not.home = false; sound.event('tear', { gain: .55, pan: -.4 }); all(a => a.id !== 'cat' && a.emote('!', 1)) } old(b) }
  let sits = false; const cat = P.cat; const sit = function * () { cat.walk(CAN.x + word.x - 2, { face: 1, run: true }); yield * d.until(() => !cat.order || pulled, 9); if (pulled) return; cat.z = 3; cat.act('sit', 1e6); can.gone = [NOT]; not.live = false; sits = true; sound.theme('cat') }
  const did = yield * d.attempt({ id: 'not', kind: 'strike', at: () => pulled ? { x: not.x, y: not.y } : at(), secs: 7.5, fn: () => pulled && w.held !== not, alone: sit, ghost: null })
  if (pulled) { yield * d.until(() => w.held !== not, 3); if (w.held === not) w.held = null; yield * seize(); look({ x: CAN.x, y: 640 }); yield .9 } else if (sits) { cat.scale = 1.12; yield 1; P.constable.p.facing = -1; yield * d.says('constable', 'Do. Cat. Show.'); yield .5 }
  // the word sails down beside the can, and the Constable takes it into custody
  function * seize() {
    not.grab = false; not.state = 'rest'; not.fixed = true; const x0 = not.x, y0 = not.y, t0 = d.time, T = clamp((742 - y0) / 170, .5, 1.9); look({ x: 484, y: 720 }); yield () => { const q = clamp((d.time - t0) / T); not.x = lerp(x0, 488, q * (2 - q)) + Math.sin(q * 11) * 26 * (1 - q); not.y = lerp(y0, 742, q); not.rot = Math.sin(q * 11) * .3 * (1 - q) - .06; return q >= 1 }
    sound.event('piece', { gain: .4, pan: -.2 }); yield .5; const c = P.constable; c.walk(534, { face: -1 }); yield * d.until(() => !c.order, 3); c.act('cower', .5); yield .35; sound.event('grab', { gain: .4 }); { const t1 = d.time; yield () => { const q = clamp((d.time - t1) / .5); not.x = lerp(488, 502, q); not.y = lerp(742, 668, q * (2 - q)); not.rot = .08; return q >= 1 } } yield .75
    { const t1 = d.time; yield () => { const q = clamp((d.time - t1) / .35); not.x = lerp(502, 530, q); not.k = 1 - q; return q >= 1 } } not.live = false; sound.event('peg', { gain: .5 }); yield .2
  }
  // whatever is on the card has happened. The film goes up to the reel by itself
  sound.event('gong', { gain: .3 }); can.shake = 1; yield .7; sound.event('start', { gain: .7 }); S.feed = 0; const ribbon = { z: 'mid', k: 0, draw(ctx) { drawRibbon(ctx, this.k, d.time) } }; w.layers.push(ribbon); move(ribbon, 'k', 1, 1.3); look({ x: 600, y: 300 }); yield 1.1; st.run = -1.1; can.shake = 0
  S.u = 1; S.look('run'); S.jit = 1.5; move(st, 'gate', 1, .5); sound.event('gate'); sound.loop('gate', .7); sound.mood('backwards', .6); d.bg((function * () { yield .8; go('tilly', 500, 1); yield .6; go('constable', 700, -1); go('baker', 776, -1); go('widow', 850, -1); go('mayor', 930, -1); go('lamplighter', 1000, -1); go('professor', 1070, -1); go('fiddler', 110, 1); yield () => !P.tilly.order; look({ x: 600, y: 300 }) })())
  if (sits) d.bg((function * () { yield 2.5; cat.relax(); cat.z = 0; cat.scale = 1; go('cat', 400, 1); yield () => !cat.order; cat.act('sit', 1e6); cat.lookAt = { x: 600, y: 300 } })()); else go('cat', 400, 1)
  { const t0 = d.time, T = 12.5; yield () => { const q = clamp((d.time - t0) / T); S.u = 1 - (q < .9 ? q / .9 * .97 : .97 + smooth(.9, 1, q) * .03); return q >= 1 } }
  st.run = 0; sound.loop('gate', 0); sound.event('stop', { gain: .5 }); move(ribbon, 'k', 0, .8); yield .9; P.tilly.act('lookup', 9); yield 1.1
  yield * tells('I always show it like this.', 3.1); P.tilly.act('idle', .1); yield .25; yield * d.says('tilly', 'It is the wrong way round.'); yield 1.1

  // ------------------------------------------------------------ 9.2 the right way round
  sound.mood('silence', .3); st.run = -.4; sound.event('jam', { gain: .8 }); S.stut = true; yield .75; S.stut = false; st.run = 0; sound.event('snap', { gain: 1 }); sound.event('tear', { gain: .8 }); S.show = null; w.shake = .8; w.layers = w.layers.filter(l => l !== ribbon); S.line = 1
  all(a => a.id !== 'cat' && a.act('cower', 1.3)); tipCan(can, d, sound)
  const HOMES = { 1: { x: 430, y: GROUND - H / 2 - 1 }, 2: { x: 170, y: 397, peg: true }, 3: { x: 262, y: GROUND - 53 - H / 2 }, 4: { x: 974, y: GROUND - H / 2 - 1 }, 5: { x: 1030, y: 404 } }
  for (const [i, n] of [4, 2, 3, 5, 1].entries()) d.bg((function * () { yield i * .16; const b = S.piece(n, HOMES[n], GATE); b.dim = n === 5; S.fly(b, { ...HOMES[n], spin: n % 2 ? 1 : -1 }, 1.25, () => { b.at = 'home'; b.rest = HOMES[n].y; sound.event(n === 2 ? 'peg' : 'piece', { pan: w.pan(b.x), gain: .7 }) }, n === 5 ? 60 : 150); sound.event('letterfall', { gain: .4 }) })())
  yield .5; R.show({ x: 1030, y: 330, over: true, secs: 1.2, size: 1.35 }); for (const id of Object.keys(HOME)) if (id !== 'tilly') go(id, HOME[id][0], HOME[id][1]); go('cat', 330, 1); yield 1.3
  const five = S.pieces[5]; five.cy = 74; R.take(five); R.clench(); w.on.tug = b => tugged(b); d.bg((function * () { yield () => !P.widow.order; P.widow.act('sit', 1e6); P.widow.lookAt = GATE })()); P.baker.p.hold = 'gluepot'; look(GATE)
  // he shows the job without a word, and needs two tries
  const one = S.pieces[1]; one.grab = false; one.cy = 74; L.h.setFlip(1); yield * L.show({ x: 430, y: 470, over: true, secs: .9, size: 1.3, flip: 1 }); yield * L.pick(one, .8); one.grab = false; L.shake(.95, .3); yield * L.moveTo(476, 196, 1.3); sound.event('drop', { gain: .7, pan: -.1 }); w.shake = .35; st.gate = .82; P.tilly.act('cower', .5); yield .25; st.gate = 1; yield * L.moveTo(424, 250, .55); yield .55; L.shake(.4, .6); yield .5
  yield * L.moveTo(600, 226, 1.4); S.open = true; L.drop(true); one.state = 'rest'; S.offer(one); yield .3; d.bg(L.hide(1.1)); yield () => S.placed.includes(1)
  // Jasper plays when it runs
  const music = on => { if (on) { P.fiddler.p.hold = 'violin'; P.fiddler.act('play', 1e6); sound.mood('table', 1) } else { P.fiddler.relax(); } }; music(true); all(a => a.id !== 'widow' && a.id !== 'fiddler' && a.id !== 'cat' && a.act('lookup', 7)); yield 2.7; yield * tells('It was a Sunday. The hall was full.', 4.2)
  d.bg(glue())
  P.mayor.walk(840, { face: -1 }); yield .55; P.constable.act('point', 2); yield * d.says('constable', 'One picture after the other.', { still: true, at: { x: 716, y: 588 } }); P.mayor.walk(HOME.mayor[0], { face: 1 })
  function * glue() { const a = P.baker; a.walk(566, { face: 1, run: true }); yield * d.until(() => !a.order, 4); a.act('push', 1.2); sound.event('patch', { gain: .25 }); yield 1.1; go('baker', HOME.baker[0], 1) }

  // one piece after the other
  let early = 0, slips = 0; const WRONG = { 3: 'Not yet. She is not that tall yet.', 4: 'That is the end. I always start there.' }
  S.on.wrong = n => d.bg((function * () { yield .35; if (WRONG[n]) yield * tells(WRONG[n], 3.1); if (++early > 1 && S.pieces[S.next]) S.pieces[S.next].wave = true })())
  S.on.slip = () => { slips++; sound.event('hop', { gain: .5, pan: -.5 }); cat.p.facing *= -1; if (!d.whisperNow || d.whisperNow.end) P.tilly.emote('!', .8) }; S.on.placed = () => { sound.event('grab', { gain: .4 }) }
  function tugged(b) { if (b !== five) return; sound.event('creak', { gain: .6, pan: .5 }); if (S.next !== 5) d.bg((function * () { yield 1.1; if (w.tug === b) { w.tug = null; sound.event('snap', { gain: .5, pan: .5 }) } })()) }
  function * fetch(n, { say, before = null, limit = 11.5 } = {}) {
    const b = S.pieces[n]; if (!b) return true; S.open = true; S.loose = true; S.idle = S.age; let still = 0, hold = 0, last = d.time, lazy = false; const g = () => ({ x: GATE.x, y: GATE.y + 96 }), pos = () => ({ x: b.x, y: b.y + (b.by ? -60 : 0) })
    const ok = yield * d.attempt({ id: 'piece' + n, kind: 'grab', at: () => w.held === b ? g() : pos(), say, secs: 1e9, ghost: () => b.cat ? { pose: 'rabbit', path: [[470, 470], [400, 420], [470, 440]], secs: 2.4 } : { path: [[b.x, b.y + 40], [b.x, b.y + 40, 1], [GATE.x, GATE.y + 96, 1], [GATE.x, GATE.y + 96]], secs: 2.8 },
      alone: function * () {}, fn: () => { const dt = d.time - last, H1 = hand; last = d.time; if (d.task) d.task.kind = w.held === b ? 'drop' : 'grab'; if (w.held?.reel) { if ((hold += dt) > 13) { const q = w.held; hold = 0; if (q.n === n) S.auto(n); else { w.held = null; S.dropped(q) } } } else hold = 0; const busy = w.held?.reel || w.tug || S.wait || S.back_ || b.fly; still = busy ? 0 : still + dt * (d.handIn() && Math.hypot(H1.vx, H1.vy) > 40 ? .4 : 1); if (still > 11) b.wave = true; if (!S.placed.includes(n) && before) before(dt); lazy = still > limit; return lazy || S.placed.includes(n) } })
    S.loose = false; if (S.placed.includes(n)) return true; yield * layIt(n); return false
  }
  // nobody did anything: he takes it himself
  function * layIt(n) {
    const b = S.pieces[n]; if (!b) return; const low = n === 4, top = n === 5; S.open = true; if (top) { b.dim = false; R.calm(1); yield * R.moveTo(600, 226, 2.2); R.openFingers(1.2); yield () => R.has !== b; b.state = 'rest'; S.offer(b); yield () => S.placed.includes(n); return }
    b.cy = low ? -70 : 74; yield * L.show({ x: b.x, y: low ? 820 : b.y - 190, over: !low, secs: .9, size: 1.3, flip: low ? -1 : 1 }); if (w.held !== b && S.pieces[n]) yield * L.pick(b, .8); if (L.has === b) { yield * L.moveTo(600, low ? 378 : 226, 1.7); if (L.has === b) { L.drop(true); b.state = 'rest'; S.offer(b) } } d.bg(L.hide(1.1)); yield * d.until(() => S.placed.includes(n), 2.5); if (!S.placed.includes(n)) { if (w.held === b) yield * d.until(() => S.placed.includes(n), 12); if (!S.placed.includes(n)) S.auto(n) } yield () => S.placed.includes(n)
  }
  const watch = () => all(a => { if (a.id !== 'widow' && a.id !== 'fiddler' && a.id !== 'cat' && a.state === 'ground' && !a.order) { a.lookAt = GATE; a.act('lookup', 6) } })

  // 2. the card
  yield * fetch(2, { say: { mouse: 'Pinch the next one. Bring it to the window.', touch: 'Pull the next one to the window.', now: true } }); d.bg(climb(d, cat, S.pieces[3])); watch(); yield 1.6; P.tilly.act('idle', .1); P.tilly.lookAt = null; yield 1.5; yield * tells('I said it once. She was very well behaved.', 4.3); yield .3; P.baker.walk(548, { face: 1, run: true }); yield * d.until(() => !P.baker.order, 4); P.baker.act('push', 1.2); sound.event('patch', { gain: .25 }); yield * d.says('baker', 'Flour and water. It holds everything.', { still: true }); d.bg((function * () { yield .4; go('baker', HOME.baker[0], 1) })())

  // 3. the cat sits on it. Afterwards the empty can is hers
  function * bed(a) { a.on = null; a.can = true; hopTo(a, 300, GROUND - 53, d); yield () => a.state === 'ground'; a.z = 1; a.act('sit', 1e6); a.p.facing = 1; a.lookAt = GATE }
  function a_can() { cat.on = null; if (cat.state === 'ground' && !cat.can) d.bg((function * () { yield 2; cat.relax(); cat.walk(420, { face: -1 }); yield () => !cat.order; yield * bed(cat) })()) }
  { const b = S.pieces[3]; let seen = 0, t = 0, up = false; const rise = () => { if (up) return; up = true; const sat = b.cat; b.cat = null; d.figures = ['open']; if (!sat) { a_can(); return } d.bg((function * () { const a = cat, pose = ANIMAL.includes(hand.pose) && d.handIn() ? hand.pose : ''; a.on = null; a.emote('!', .8); sound.event('notice', { gain: .7, pan: -.5 }); sound.event('hop', { gain: .6, pan: -.5 }); a.act('cheer', .5); yield .45; const x = pose === 'wolf' ? 40 : pose ? clamp(hand.palm.x, 380, 480) : 440; a.state = 'air'; a.vy = -330; a.vx = (x - a.x) * 1.5; a.fallFrom = a.y; yield () => a.state === 'ground'; a.z = 1; a.walk(x, { run: !!pose, face: 1 }); yield () => !a.order; a.act(pose && pose !== 'wolf' ? 'cheer' : 'sit', pose ? 2 : 1e6); yield 2.4; a.relax(); a.walk(420, { face: -1 }); yield () => !a.order; yield * bed(a) })()) }
    if (b) { d.figures = ['open', 'wolf', 'bird', 'rabbit']; yield * fetch(3, { limit: 14, before: dt => { if (up) return; t += dt; seen = ANIMAL.includes(hand.pose) && d.handIn() ? seen + dt : 0; if (seen > .35 || slips > 2 || t > 11.5) rise() } }); rise() } d.figures = ['open'] }
  d.bg(glue()); watch(); d.bg((function * () { yield 2.2; P.tilly.act('idle', .1) })()); yield 1.9; yield * tells('I was building her a town. I said, in a minute.', 4.8); yield 1

  // 4. a bridge in spring
  yield * fetch(4); P.mayor.act('idle', .1); P.professor.act('wave', .9); d.bg((function * () { yield 1.4; P.professor.p.hold = 'telescope'; go('professor', 1000, -1); yield () => !P.professor.order; P.professor.p.facing = -1; yield 6; P.professor.p.facing = 1 })()); d.bg(glue()); watch(); yield 4.5; P.tilly.act('wave', 1.6); yield * tells('As one does.', 2.6); yield 1.6; P.lamplighter.act('idle', .1)

  // 5. he does not let go
  look({ x: 1030, y: 380 }); music(false); sound.mood('silence', 1.6); five.dim = false; yield .9
  { S.open = true; S.loose = true; S.idle = S.age; const tug = yield * d.attempt({ id: 'tug', kind: 'tug', at: () => ({ x: five.x, y: five.y }), secs: 13, hold: 1.2, fn: () => w.tug === five, alone: function * () {}, ghost: () => ({ path: [[five.x - 60, five.y + 60], [five.x - 60, five.y + 40, 1], [five.x - 130, five.y + 70, 1]], secs: 2 }) })
    if (tug) { R.shake(1, .3); yield .35; sound.event('creak', { gain: .7, pan: .5 }); R.openFingers(1.9); yield () => R.has !== five; R.firm = false; R.shake(.35, 1.4); if (w.held !== five) { five.state = 'rest'; five.at = 'free'; five.vy = 0 } d.bg(R.moveTo(1066, 214, 2)); five.grab = true; yield * fetch(5, { limit: 10 }) } else yield * layIt(5) }
  S.loose = false; d.bg((function * () { yield .15; yield * R.hide(1.2) })()); watch(); sound.mood('elegy', 1.4); yield 3.7; yield * tells('That evening I cut the bridge. The paper one stayed.', 5); d.bg(glue()); yield 2.2

  // ------------------------------------------------------------ 9.3 the strip
  sound.mood('silence', .8); sound.event('start', { gain: .5 }); st.run = .8; S.jit = 1.6; S.u = 0; S.out(); const h = S.hang; h.want = 0; go('tilly', 512, 1); go('lamplighter', 744, -1); go('baker', HOME.baker[0], 1); P.widow.lookAt = GATE; cat.lookAt = GATE
  // his hand holds the loop and gives it away
  h.x = 660; h.y = 560; L.h.setFlip(-1); d.bg((function * () { yield * L.show({ x: 690, y: 560, secs: 1.1, size: 1.3, flip: -1, grip: true }) })()); h.by = () => L.on ? L.pinch : null; yield 1.7
  const mine = () => d.handIn() && hand.present > .7 && hand.pinch.y < 850; let have = false, x0 = 0, u0 = 0, lazy = 0, px = 0, used = 0, idle = 0, T = 0, last = d.time, free = true; const show = { t: 0 }
  S.on.turn = (i, back, v) => { sound.note('lullaby', i % 24, { back, gain: clamp(.45 + Math.abs(v), .4, .8), pan: (S.u - .5) * .6 }) }
  const follow = () => {
    const dt = d.time - last; last = d.time; T += dt; const m = mine(); lazy = m && Math.abs(hand.pinch.x - px) > 5 ? 0 : lazy + dt; if (lazy === 0) px = hand.pinch.x
    if (m && !have && (Math.hypot(hand.pinch.x - h.x, hand.pinch.y - h.y) < 230 || T > 1.4)) { have = true; h.by = () => mine() ? { x: hand.pinch.x, y: Math.min(hand.pinch.y, 690) } : { x: 600, y: 560 }; x0 = hand.pinch.x; u0 = S.u; sound.event('grab', { gain: .6 }); if (L.on) d.bg(L.hide(1.3)) }
    if (have && m && lazy < 2.6) { idle = 0; let q = u0 + (hand.pinch.x - x0) / 600; if (q < 0 || q > 1) { q = clamp(q); u0 = q; x0 = hand.pinch.x } if (free) h.want = q; show.on = false; used += dt * (Math.abs(h.vu) > .04 ? 1 : .35) } else { idle += dt; if (free && (idle > 1 || !have || lazy > 2.6)) { if (!show.on) { show.on = true; show.t = Math.acos(clamp(1 - 2 * S.u, -1, 1)) / .56 } show.t += dt; h.want = .5 - .5 * Math.cos(show.t * .56); x0 = hand.pinch.x; u0 = S.u } }
  }
  d.bg((function * () { yield () => { follow(); return !S.hang } })()); d.bg(seasons())
  const mood = (id, m) => { const a = P[id]; if (a.state === 'ground' && !a.order && !a.palm) a.act(m, 1.5) }
  function * seasons() { let was = ''; while (S.hang) { const u = S.u, s = u > .33 && u < .47 || u > .79 && u < .87 ? 'snow' : u > .55 && u < .64 || u > .9 ? 'spring' : ''; if (s !== was) { was = s; if (s === 'snow') { P.widow.p.hold = 'umbrella'; mood('lamplighter', 'shiver'); mood('professor', 'shiver') } else { P.widow.p.hold = null; if (s === 'spring') { mood('baker', 'lookup'); mood('mayor', 'lookup') } } } yield .25 } }
  yield * d.attempt({ id: 'strip', kind: 'move', at: () => ({ x: 600 + Math.sin(d.time * .9) * 280, y: 560 }), secs: 13, fn: () => { if (used > 5) d.photo('strip'); return used > 10 }, alone: function * () { d.photo('strip') }, ghost: () => ({ path: [[420, 600], [820, 600], [420, 600]], secs: 3.4 }) }); d.photo('strip')
  yield .3; yield * tells('I turn it back every evening. It always comes out the same.', 5.2); yield * d.says('tilly', 'And then?')
  // to the end, and over it
  free = false; h.rate = 1.7; h.want = 1.12; yield * wait(() => S.u > 1.01); S.look('blank'); S.jit = 1; sound.event('gate', { gain: .8 }); h.to = 0; if (L.on) d.bg(L.hide(1)); st.run = 1.4; yield .5; d.bg((function * () { yield 1.2; st.run = 0; S.hang = null; st.full = 0; S.jit = 0 })()); yield .8
  yield * tells('That was the last picture.', 3.1); yield .9; P.tilly.walk(528, { face: 1 }); yield .4; yield * say('tilly', 'Then cut a new one.', { x: 452, y: 648 }); yield 1.2
  L.trem = 1; L.show({ x: 968, y: 380, secs: 2, size: 1.3, flip: -1 }); yield 2.2; look({ x: 940, y: 380 }); yield * tells('My hands shake.', 3); yield .7
  const eye = () => d.handIn() ? w.toWorld(hand.palm.x, hand.palm.y) : { x: 600, y: 300 }; P.tilly.lookAt = { x: 872, y: 372 }; P.tilly.p.facing = 1; yield .8; { const q = eye(); P.tilly.lookAt = q; P.tilly.p.facing = q.x < P.tilly.x ? -1 : 1 } yield .5; yield * say('tilly', 'There are two of you.', { x: 440, y: 648 }); look(eye()); sound.mood('lullaby', 2); L.calm(2.2); yield 3
  yield * d.irisOut(GATE); L.hide(.4); sound.loop('gate', 0); d.black = true; w.remember(); yield .5
}

/* ------------------------------------------------------------------ the can and its label */
const tagY = () => -36
function canStep(dt) { if (this.by) { const p = this.by.h.pinch; this.x = p.x; this.y = p.y + this.cy } }
function drawCan(ctx, c) {
  const q = c.shake ? Math.sin(c.w.time * 60) * 1.6 : 0; if (c.flat) { drawProp(ctx, 'can', c.x, GROUND, CAN.s, { flat: true }); return }
  if (c.tip > 0) { ctx.save(); ctx.translate(c.x, GROUND); ctx.scale(1, 1 - c.tip * .8); drawProp(ctx, 'can', 0, -CAN.r * CAN.s, CAN.s, {}); ctx.restore(); return }
  drawProp(ctx, 'can', c.x + q, c.y, CAN.s, { rot: q * .004 }); drawProp(ctx, 'label', c.x + q, c.y + tagY(), 1, { text: LABEL, ...TAG, light: '#f2f2f2', gone: c.not ? [NOT] : [], lean: -.012 })
}
function tipCan(c, d, sound) { c.not = null; d.bg((function * () { yield .35; const t0 = d.time; yield () => (c.tip = Math.min(1, ((d.time - t0) / .5) ** 2)) >= 1; c.flat = true; sound.event('drop', { gain: .8, pan: -.4 }) })()) }
function drawNot(ctx, b) { if (!b.live) return; ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.rot); ctx.scale(b.k ?? 1, b.k ?? 1); ctx.fillStyle = '#f2f2f2'; if (!b.home) { ctx.beginPath(); for (const [i, [x, y]] of [[-40, -24], [-12, -27], [16, -23], [41, -26], [37, -6], [42, 21], [12, 25], [-14, 21], [-38, 25], [-43, 2]].entries()) i ? ctx.lineTo(x * LONG, y) : ctx.moveTo(x * LONG, y); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#000'; ctx.lineWidth = 1.2; ctx.stroke() } ctx.fillStyle = '#000'; const o = { text: NOT, size: TAG.size, w: 300, string: 0, thin: true, thread: false }; const q = labelWords(NOT, o)[0]; ctx.beginPath(); ctx.rect(-36 * LONG, -21, 72 * LONG, 42); ctx.clip(); drawProp(ctx, 'label', -q.x, -q.y, 1, { ...o, light: '#f2f2f2' }); ctx.restore() }
// the film climbs out of the can and up to the reel
function drawRibbon(ctx, k, t) {
  if (k <= .01) return; const N = 26, P = []; for (let i = 0; i <= N * k; i++) { const q = i / N, s = 1 - q; P.push([s * s * CAN.x + 2 * s * q * 360 + q * q * 262 + Math.sin(q * 9 - t * 5) * 7 * s * q * 4, s * s * 500 + 2 * s * q * 390 + q * q * 190]) } if (P.length < 2) return
  ctx.lineCap = 'butt'; ctx.lineJoin = 'round'; for (const [c, l, dash] of [['#000', 24, null], ['#fff', 3, [4, 7]]]) { for (const y of c === '#000' ? [0] : [-9, 9]) { ctx.strokeStyle = c; ctx.lineWidth = l; ctx.setLineDash(dash || []); ctx.lineDashOffset = -t * 90; ctx.beginPath(); P.forEach(([a, b], i) => i ? ctx.lineTo(a + y, b) : ctx.moveTo(a + y, b)); ctx.stroke() } } ctx.setLineDash([]); ctx.strokeStyle = '#000'
}
// up on the piece, by way of the can
function * climb(d, cat, b) {
  yield 1.2; const free = () => b?.live && d.w.held !== b && b.state === 'rest' && !b.fly && b.at !== 'wait'; if (!b) return; yield * d.until(free, 6); if (!free()) return; cat.relax(); cat.walk(b.x + (b.x > 200 ? -60 : 60), { face: b.x > 200 ? 1 : -1 }); yield * d.until(() => !cat.order, 6); if (!free() || Math.abs(cat.x - b.x) > 130) return
  b.at = 'home'; b.home.x = b.x; b.home.y = b.rest = b.y; cat.on = b; cat.z = 2; hopTo(cat, b.x + 14, b.y - H / 2, d); yield * d.until(() => cat.state === 'ground', 3); if (b.live && d.w.held !== b) { b.cat = cat; b.home.x = b.x; b.rest = b.y; cat.act('sit', 1e6); cat.lookAt = null; d.sound.theme('cat') }
}
function hopTo(a, x, y, d) { const g = 1500, up = a.y - y + 46, v = Math.sqrt(2 * g * up), T = v / g + Math.sqrt(2 * 46 / g); a.state = 'air'; a.fallFrom = a.y - 200; a.vy = -v; a.vx = (x - a.x) / T; d.sound.event('hop', { gain: .6, pan: -.5 }) }
