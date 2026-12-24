// The script. Five reels, one ending that depends on you.
import { FW, FH, GROUND, clamp, lerp, smooth, hash, TAU } from './const.js'
import { SOULS } from './world.js'
import { drawLensView } from './sets.js'
import { CAST } from './puppets.js'
import { creditRows } from './souvenir.js'

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const LIFTED = {                                              // what they say when the ground goes away for the first time
  tilly: 'Higher.', baker: 'I can see my own roof from here. It needs work.', widow: 'At my age!',
  constable: 'You are under arrest. Put me down, and you are under arrest.', mayor: 'I demand to be put down with ceremony.', professor: 'Fascinating. It has fingerprints.',
  fiddler: 'Play something, they said. See the world, they said.', lamplighter: 'Sixty years I needed a ladder for this.', cat: '...',
}

// what the clock says on your side of the light
function roomTime(now = new Date()) {
  const h = now.getHours(), m = now.getMinutes(), N = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'], q = Math.round(m / 15), H = N[(h + (q > 2 ? 1 : 0)) % 12], t = q === 0 ? H + ' o\u2019clock' : q === 1 ? 'a quarter past ' + H : q === 2 ? 'half past ' + H : q === 3 ? 'a quarter to ' + H : H + ' o\u2019clock'
  const mo = now.getMonth(), da = now.getDate(), day = mo === 11 && da === 24 ? 'It is Christmas Eve, about ' + t + '.' : mo === 11 && (da === 25 || da === 26) ? 'It is Christmas, about ' + t + '.' : mo === 11 && da === 31 || !mo && da === 1 ? 'The year is changing in there. It is about ' + t + '.' : 'It is about ' + t + ' in there.'
  return day + ' ' + (h < 5 ? 'Somebody should be asleep.' : h < 11 ? 'A film in the morning. I like this person.' : h < 18 ? 'Outside it is day. Somebody chose the dark.' : 'A whole evening, and somebody gave it to us.')
}

function * intro(d) {
  d.to.house = .12; d.to.zoom = 1.3; d.rate.zoom = .35; d.sound.mood('overture', 1); d.sound.event('gong'); yield 1.2
  d.sound.event('curtain'); d.to.curtain = 1; yield 2.6
  d.sound.event('start'); d.sound.loop('projector', .8); d.to.lamp = 1; d.black = true; yield 1.4
  d.to.house = 0; d.prepare('square')
  yield * d.card('title', 'KLEINLICHT', { sub: 'a quiet picture in five reels' })
  if (d.shows && d.seated.length) yield * d.card('narr', 'Some members of the audience may recognise themselves. They are asked not to wave.')
  else if (d.shows) yield * d.card('narr', 'Nothing happens in it. You have seen it before. So has the picture.')
  else yield * d.card('narr', 'Nothing happens in it. The critics were very kind about that.')
}

// ------------------------------------------------------------------ REEL ONE
function * reel1(d) {
  const { w, sound, hand } = d; d.reel = 1
  yield * d.card('title', 'IN WHICH NOTHING HAPPENS', { sub: 'REEL ONE' })
  const s = d.scene('square', { grade: 'amber', mood: 'morning' }), A = s.anchors
  const kx = A.tower.x, cx = clamp(kx, 700, 1700); w.cut(cx)
  const baker = w.add('baker', cx + 330, -1), widow = w.add('widow', cx - 390, 1), con = w.add('constable', cx + 120, 1), cat = w.add('cat', cx - 210, 1), tilly = w.add('tilly', cx - 640, 1)
  widow.hold = null; widow.p.hold = 'umbrella'; baker.p.hold = 'loaf'; tilly.p.hold = null; w.minX = cx - 560; w.maxX = cx + 560
  for (const a of [baker, widow, con, cat]) a.free = [cx - 460, cx + 460]
  const kite = w.put('kite', tilly.x + 70, GROUND - 330, { fixed: true, grab: false, back: true, r: 44, cy: 0 })
  let stuck = false
  yield * d.irisIn(600, 520)
  tilly.scripted = true
  d.bg((function * () {
    tilly.walk(cx - 40, { run: true })
    const t0 = d.time; kite.think = () => { if (stuck || kite.state === 'held') return; kite.x = tilly.x + 60 + Math.sin(d.time * 2) * 12; kite.y = GROUND - 330 + Math.sin(d.time * 3.1) * 16; kite.rot = Math.sin(d.time * 2.4) * .18 }
    yield () => !tilly.busy || d.time - t0 > 7
    const from = { x: kite.x, y: kite.y }, t1 = d.time; kite.think = null; sound.event('kite')
    yield () => { const q = smooth(0, 1.1, d.time - t1); kite.x = lerp(from.x, A.tower.x + 14, q); kite.y = lerp(from.y, A.tower.y + 10, q) - Math.sin(q * 3.14) * 60; kite.rot = q * 2.2; return q >= 1 }
    stuck = true; kite.grab = true; sound.event('creak'); tilly.act('lookup', 99); tilly.emote('storm', 2)
  })())
  const early = yield * d.until(() => d.handIn() && d.time > 0 && hand.sdf(600, 620) < 420 && d.sceneAge > 5, 9)
  if (!early) {
    yield () => stuck; yield 1.4
    yield * d.card('narr', 'The kite was stuck. In the script, Tilly goes home and is sad for forty minutes.')
    d.whisper('Psst. You are sitting in front of the projector. Move the mouse and raise your hand.'); d.task = { id: 'raise', kind: 'move', at: () => ({ x: 760, y: 430 }) }
    yield * d.until(() => d.handIn(), 60)
  }
  // ---- they notice
  d.task = null; d.whisper(null); d.flags.noticed = true
  sound.mood('silence', .15); sound.event('notice'); for (const a of w.actors) { a.scripted = true; a.act('lookup', 99); a.emote('!', 1.8); a.seen = true }
  d.photo('notice', .7); yield 1.9
  yield () => stuck
  yield * d.card('speech', d.shows ? 'Mother. It has come back.' : 'Mother. The sky has fingers.', { who: 'tilly' })
  yield * d.card('speech', d.shows ? 'Set another place at the table. A large one.' : 'Nobody move. Perhaps it only wants bread.', { who: 'baker' })
  for (const a of w.actors) a.act('cower', 3); baker.walk(cx + 470, { run: true }); widow.walk(cx - 470, { run: true }); con.walk(cx + 390, { run: true }); cat.walk(cx - 400, { run: true }); tilly.act('lookup', 99)
  sound.mood('curious', 1); yield 1.2
  // ---- the kite
  d.whisper('The kite is stuck on the tower. Go there and HOLD the mouse button to pinch it.')
  d.mark = () => kite.state === 'held' ? null : w.toFilm(kite.x, kite.y); d.task = { id: 'kite', kind: 'grab', at: () => w.toFilm(kite.x, kite.y) }
  yield * d.until(() => kite.state === 'held', 90)
  if (kite.state === 'held') { sound.event('kite'); tilly.act('cheer', 99); tilly.emote('!') }
  d.whisper('Keep holding. Carry it down to Tilly, then let go.')
  const spot = () => w.toFilm(tilly.x + 30, tilly.y - 120); d.mark = spot; d.task = { id: 'give', kind: 'drop', at: spot }
  yield * d.until(() => (kite.state !== 'held' && Math.abs(kite.x - tilly.x) < 170 && kite.y > GROUND - 380) || (kite.state !== 'held' && kite.y > GROUND - 60), 60)
  d.mark = null; d.task = null; d.whisper(null)
  if (w.held === kite) w.release(); tilly.walk(kite.x, { run: true }); yield * d.until(() => !tilly.busy, 2.5)
  kite.live = false; tilly.p.hold = 'kite'; tilly.act('cheer', 3); tilly.trust = 1; tilly.ever = true; tilly.emote('heart', 2.4); sound.event('save'); sound.theme('tilly'); yield 1.6
  yield * d.card('speech', 'Thank you, Hand.', { who: 'tilly' })
  // ---- free play
  for (const a of w.actors) { a.scripted = false; a.relax(); a.free = [cx - 430, cx + 430] } sound.mood('morning', 2)
  d.whisper('They are curious now. Pick somebody up. Gently.'); d.task = { id: 'lift', kind: 'lift', at: () => { const b = baker.state === 'held' ? null : baker.body(); return b && w.toFilm(b.x, b.y) } }
  const said = d.said ||= {}; let lifted = null
  w.on.grab = b => { if (b.id) { lifted = b; d.stats.lifted++ } }
  yield * d.until(() => lifted && lifted.id !== 'tilly' && lifted.liftedFrom - lifted.y > 90, 26)
  if (lifted?.state === 'held') { said[lifted.id] = 1; d.photo('lift'); yield .12; yield * d.card('speech', LIFTED[lifted.id], { who: lifted.id }) }
  d.whisper('Now put them down. Low, so that nobody falls.'); d.task = { id: 'putdown', kind: 'putdown' }
  yield * d.until(() => !w.held, 14); yield 1.2
  if (lifted) { if (lifted.mode === 'land' && lifted.fear > .4) yield * d.card('narr', 'There is no stuntman in this picture.'); else { lifted.like(.35); yield 1 } }
  d.whisper(null); d.task = null
  yield * d.card('angry', 'THE AUDIENCE IS KINDLY REQUESTED TO REMOVE ITS HAND FROM THE PICTURE.')
  // ---- night at nine in the morning
  yield .8; d.learn('near'); d.whisper('Your hand grows when it gets close to the lamp. Scroll, or hold W.'); d.task = { id: 'near', kind: 'near' }
  const big = yield * d.held(() => hand.scale > 2.2 && w.dark > .2, .8, 45)
  if (big) {
    d.whisper(null); d.photo('night', 1.7); d.env('night', 1, 1.5); d.env('lampsLit', 1, 2); d.tone('night', 1.5); sound.mood('lullaby', 1); for (const a of w.actors) { a.scripted = true; a.act('lookup', 99) } yield 1.6
    for (const a of w.actors) { a.act('sleep', 99); a.emote('z', 6); yield .35 } yield 1
    yield * d.card('narr', 'Night fell at a quarter past nine in the morning.')
    d.whisper('Scroll the other way, or hold S, to bring the morning back.'); d.task = { id: 'far', kind: 'far' }
    yield * d.held(() => hand.scale < 1.5 || w.dark < .1, .4, 40); d.whisper(null); d.task = null
    d.env('night', 0, 1.4); d.env('lampsLit', 0, 1.5); d.tone('amber', 1.5); sound.event('bell'); sound.mood('morning', .5); for (const a of w.actors) { a.act('cheer', 1.2); yield .2 } yield 1
    yield * d.card('narr', 'Everybody agreed that it had been a short one.')
  } else { d.whisper(null); d.task = null }
  for (const a of w.actors) { a.scripted = false; a.relax() } tilly.scripted = true; tilly.act('wave', 99); yield 1.4
  yield * d.irisOut(tilly); w.remember()
}

// ------------------------------------------------------------------ REEL TWO
function * reel2(d) {
  const { w, sound, hand } = d; d.reel = 2; d.black = true
  yield * d.card('title', 'IN WHICH IT RAINS', { sub: 'REEL TWO' })
  const s = d.scene('river', { grade: 'storm', mood: 'storm', x: 1145 }), L = s.anchors.bankL, R = s.anchors.bankR, mid = (L.x + R.x) / 2; w.cut(mid)
  w.env.rain = .35; w.env.wind = -.3; w.env.lampsLit = 1; sound.loop('rain', .4); sound.loop('river', .5); sound.loop('wind', .3)
  const ids = ['tilly', 'lamplighter', 'widow', 'baker', 'fiddler'], P = ids.map((id, i) => { const a = w.add(id, L.x - 110 - i * 92, 1); a.scripted = true; a.act('shiver', 99); return a })
  const [tilly, wick, widow, baker, fid] = P; widow.p.hold = 'umbrella'; wick.p.hold = 'lantern'; fid.p.hold = 'violin'; w.minX = mid - 560; w.maxX = mid + 575
  yield * d.irisIn(600, 500); d.env('rain', 1, 4); sound.loop('rain', .8); yield 1.5; sound.event('thunder'); yield 1
  yield * d.card('narr', 'The bridge had been broken since spring. Supper was on the other side.')
  yield * d.card('speech', 'We shall wait here and drown politely, one after the other.', { who: 'lamplighter' })
  // falling into the river is wet, not deadly
  let wet = 0
  w.on.fell = a => { a.x = L.x - 150 - hash(a.x) * 120; a.y = s.ground(a.x) ?? GROUND; a.palm = null; a.order = null; a.wet = 1; a.like(-.2); a.act('shiver', 3); wet++; d.stats.dropped++ }
  const over = a => a.x > R.x + 40 && a.state === 'ground' && !a.palm
  d.learn('flat'); d.whisper('Press 2. A flat hand is a bridge. Lay it across the gap.'); d.mark = () => over(tilly) || d.flatSpan() ? null : w.toFilm(mid, L.y - 8)
  d.task = { id: 'bridge', kind: 'bridge', at: () => w.toFilm(mid, L.y) }
  d.magnet = () => { const q = d.flatSpan(); if (!q) return null; const ex = mid - (q.x0 + q.x1) / 2, ey = L.y - q.y; return Math.abs(ex) < 130 && Math.abs(ey) < 90 ? { x: ex, y: ey } : null }
  const bridged = () => { const q = d.flatSpan(); return q && q.x0 < L.x + 16 && q.x1 > R.x - 16 && Math.abs(q.y - L.y) < 42 }
  // dry under the hand
  d.bg((function * () { while (true) { yield .25; for (const a of P) { const f = w.toFilm(a.x, a.y - a.h), y = hand.solid && hand.present > .6 ? hand.floor(f.x) : null; if (y != null && y < f.y - 10 && !a.palm) { a.dry = (a.dry || 0) + .25; if (a.dry === 1.5) { a.like(.25); a.act('lookup', 2) } } } } })())
  yield * d.held(bridged, .7, 60); const first = bridged()
  if (first) { sound.event('creak'); tilly.emote('!'); yield .4 }
  // one after the other; everybody goes as soon as the way is there
  d.whisper('Hold still. They are walking over your fingers.'); d.mark = null
  const t0 = d.time; let told = false, scold = false, cheered = 0, lost = 0
  while (d.time - t0 < 75) {
    const b = bridged(); let i = 0
    if (b || P.some(a => a.palm)) { if (lost > 3) d.whisper('Hold still. They are walking over your fingers.'); lost = 0 } else if ((lost += .12) > 3 && lost - .12 <= 3) d.whisper('Press 2. Lay the flat hand back across the gap.'); d.mark = lost > 3 ? () => d.flatSpan() ? null : w.toFilm(mid, L.y - 8) : null
    for (const a of P) { if (over(a)) { if (!a.across) { a.across = 1; cheered++; a.like(.3); a.act(cheered % 2 ? 'cheer' : 'wave', 3); sound.event('step'); a.walk(R.x + 90 + cheered * 62, {}) } continue } if (a.state === 'ground' && a.mode !== 'land' && (a.palm || (b && !P.some(q => q !== a && !q.across && q.order && q.x < a.x + 95 && q.x > a.x)))) { if (!a.order || a.order.x < R.x) a.walk(R.x + 90 + i * 40) } else if (!b && !a.palm && a.order && !a.across && a.x < L.x - 60) { a.order = null; a.act('shiver', 9) } i++ }
    for (const a of P) if (a.order && !a.across) { let gap = 1e9; for (const q of P) if (q !== a && q.order && q.x > a.x) gap = Math.min(gap, q.x - a.x); a.order.slow = gap < 66 ? .15 : gap < 88 ? .7 : 1 }   // nobody walks inside somebody else
    if (wet && !told) { told = true; d.whisper(null); yield * d.card('narr', 'The river was made of paper. They got wet anyway.'); d.whisper('Lay the flat hand level with both banks and hold still.') }
    if (P.filter(a => a.palm).length >= 2 || (cheered && P.some(a => a.palm))) d.photo('bridge')
    if (cheered >= 2 && !scold) { scold = true; yield * d.card('angry', 'THE HAND IS NOT IN THE SCRIPT.'); }
    if (cheered >= P.length) break
    yield .12
  }
  d.magnet = null; d.whisper(null); d.task = null
  if (w.held) w.release(); for (const a of P) if (!a.across) { a.x = R.x + 120 + hash(a.x) * 260; a.y = s.ground(a.x) ?? GROUND; a.state = 'ground'; a.palm = null; a.act('shiver', 3) }
  yield 1; d.env('rain', .35, 3); sound.loop('rain', .35); w.look(R.x + 210, 1, 450, 1.2); w.maxX = R.x + 640
  if (cheered >= 1) yield * d.card('speech', 'It is warm. Nobody told us that it would be warm.', { who: 'baker' })
  else yield * d.card('narr', 'In the end they swam. It took until Thursday.')
  // a present for the hand
  baker.scripted = true; baker.act('wave', 99); d.whisper('The baker wants to give you something. Hold out your flat hand near him.'); d.task = { id: 'gift', kind: 'gift', at: () => { const f = w.toFilm(baker.x, baker.y - 330); return f } }
  const near = yield * d.held(() => hand.pose === 'flat' && hand.solid && Math.abs(w.toWorld(hand.palm.x, 0).x - baker.x) < 330 && hand.palm.y < 690, .4, 16)
  if (near) {
    const k = w.toWorld(hand.palm.x, hand.palm.y), T = .75, l = w.put('loaf', baker.x, baker.y - 130, { r: 26, s: 1.1 }); l.vx = (k.x - l.x) / T; l.vy = (k.y - 40 - l.y - .5 * 1500 * T * T) / T; l.state = 'free'; sound.event('hop'); baker.act('cheer', 2); baker.emote('heart', 2.2); yield 1.2
    d.whisper(null); yield * d.card('speech', 'One loaf. For the large customer.', { who: 'baker' }); sound.event('save'); baker.trust = 1; d.flags.loaf = true; yield 1.6
  }
  d.whisper(null); d.task = null; for (const a of P) a.act('wave', 99); sound.mood('curious', 1); yield 1.3; yield * d.irisOut(tilly); w.remember(); sound.loop('rain', 0); sound.loop('river', 0); sound.loop('wind', 0)
}

// ------------------------------------------------------------------ REEL THREE
function * reel3(d) {
  const { w, sound, hand } = d; d.reel = 3; d.black = true
  yield * d.card('title', 'IN WHICH THE MAYOR TAKES MEASURES', { sub: 'REEL THREE' })
  const s = d.scene('rampart', { grade: 'war', mood: 'war' }), C = s.anchors.cannon, cx = clamp(C.x - 330, 620, s.width - 620); w.cut(cx); w.minX = cx - 540; w.maxX = cx + 560
  const cannon = w.put('cannon', C.x, GROUND, { fixed: true, grab: false, r: 60, opt: { flip: -1, rot: 0 } })
  const mayor = w.add('mayor', C.x + 130, -1), con = w.add('constable', C.x + 60, -1), prof = w.add('professor', cx - 120, 1), baker = w.add('baker', cx - 250, 1), tilly = w.add('tilly', cx - 370, 1), fid = w.add('fiddler', cx - 460, 1)
  mayor.p.hold = 'cane'; con.p.hold = 'whistle'; const kind = baker.trust + prof.trust + fid.trust > .4
  const crowd = [prof, baker, tilly, fid]; for (const a of [...crowd, mayor, con]) a.scripted = true
  if (kind) { baker.p.hold = 'sign'; for (const a of crowd) a.act('cheer', 99) } else { baker.p.hold = 'fork'; fid.p.hold = 'fork'; for (const a of crowd) a.act('cower', 99) }
  yield * d.irisIn(700, 500); mayor.act('point', 99); con.act('push', 99); yield 1.2
  yield * d.card('speech', 'It has five fingers and no permit!', { who: 'mayor' })
  yield * d.card('narr', kind ? 'Some citizens liked the hand. This was written down and put in a drawer.' : 'The citizens were asked for their opinion. They had brought forks.')
  yield * d.card('angry', 'AT LAST! A CHARACTER WHO READS THE SCRIPT!')
  // ---- the war
  let bark = 0, hits = 0, war = true, shots = 0
  d.bg((function * () {
    while (war) {
      yield 1.1; if (!war) return; const k = d.handIn(60) ? w.toWorld(hand.palm.x, hand.palm.y) : { x: cx - 100, y: 380 }
      const mx = C.x - 78, my = GROUND - 92, T = .95, vx = (k.x - mx) / T, vy = (k.y - my - .5 * 1500 * .55 * T * T) / T
      cannon.opt.rot = clamp(Math.atan2(-vy, -vx), 0, 1.2) * .8; con.act('push', 1); yield .5; if (!war) return
      const b = w.put('cannonball', mx, my, { r: 26, s: 1, grav: .55, ghost: true }); b.state = 'free'; b.vx = vx; b.vy = vy; b.vr = 6; shots++; cannon.x += 14; sound.event('cannon', { pan: w.pan(mx) }); w.shake = 1; w.env.smoke = 1; d.env('smoke', 0, 2)
      b.think = () => { if (b.hit || b.state === 'held') return; const f = w.toFilm(b.x, b.y); if (hand.solid && hand.present > .6 && hand.sdf(f.x, f.y) < 4) { b.hit = 1; b.ghost = false; hits++; d.knock.x += clamp(b.vx * .11, -90, 90); d.knock.y += clamp(b.vy * .08, -60, 60); b.vx *= -.22; b.vy = -160; sound.event('drop', { gain: 1 }) } }
      b.onLost = () => {}; yield 1.6; cannon.x = C.x
    }
  })())
  yield 2.6; d.learn('wolf'); d.whisper('Press 3 for a wolf. Near the Mayor, click three times to bite.'); d.mark = () => hand.pose === 'wolf' && hand.grip > .5 ? null : w.toFilm(mayor.x - 300, mayor.y - 330); d.task = { id: 'wolf', kind: 'wolf', at: () => w.toFilm(mayor.x - 190, mayor.y - 260) }
  let was = 0; const bite = () => { const f = w.toFilm(mayor.x, mayor.y - 120), near = hand.pose === 'wolf' && hand.solid && dist(hand.palm, f) < 560; const g = hand.grip > .55; if (near && g && (!was || d.time - was > 1.1)) { was = d.time; bark++; d.photo('wolf', .15); sound.event(bark % 2 ? 'bark' : 'howl', { pan: w.pan(mayor.x) }); mayor.act('cower', 2); con.act('cower', 2); mayor.emote('!'); con.emote('!'); for (const a of crowd) a.act(a.id === 'tilly' ? 'cheer' : 'lookup', 2) } if (!g) was = 0; return bark >= 3 }
  const won = yield * d.until(bite, 60); war = false; d.mark = null; d.whisper(null); d.task = null
  if (won) { con.scripted = mayor.scripted = false; con.minds = mayor.minds = false; con.walk(cx + 540, { run: true }); mayor.walk(C.x + 60, { run: true }); sound.event('whistle'); yield 1.2; mayor.p.hold = 'flag'; mayor.act('kneel', 99); con.act('cower', 99) }
  sound.mood('curious', 1)
  yield * d.card('narr', won ? 'The war lasted four minutes. The cannon was returned to the museum.' : `The war ended when the Mayor ran out of cannonballs. There had been ${shots}.`)
  // ---- the shadow play
  d.tone('rose', 1); mayor.act('kneel', 99); const row = [...crowd, con]; row.forEach((a, i) => { a.minds = true; a.scripted = true; a.p.hold = null; a.walk(cx - 330 + i * 92, { face: 1 }) }); yield 1.4
  yield * d.card('speech', 'He is crying. Can you make something that is not a wolf?', { who: 'tilly' })
  mayor.minds = true; mayor.scripted = true; mayor.p.hold = null; mayor.fear = 0; mayor.walk(cx + 190, { face: -1, run: true }); yield * d.until(() => { mayor.fear = 0; return !mayor.busy }, 6); for (const a of [...row, mayor]) { a.act('sit', 99) }
  d.learn('bird', 'rabbit'); const shown = {}, SAY = { bird: ['speech', 'A dove!', 'tilly'], rabbit: ['speech', '...Ha.', 'mayor'] }
  for (let n = 0; n < 2; n++) {
    const want = shown.bird ? 'rabbit' : 'bird', first = n ? 'And one more. ' : ''; d.whisper(first + (want === 'bird' ? 'Press 4 for a bird. Hold the button to beat its wings.' : 'Press 5 for a rabbit. Hold the button to twitch its ears.')); d.task = { id: want, kind: 'figure', pose: want, at: () => ({ x: 640, y: 330 }) }
    let got = null; const ok = yield * d.held(() => { const q = hand.pose; if ((q === 'bird' || q === 'rabbit') && !shown[q] && d.handIn()) { if (hand.grip > .5) got = q; return got === q } return false }, 1.1, 40)
    if (!ok) break; shown[got] = 1; d.photo(got, .3); sound.event(got === 'bird' ? 'flap' : 'hop'); for (const a of [...row, mayor]) { a.act('cheer', 2.4); a.like(.12); yield .08 } sound.event(got === 'bird' ? 'applause' : 'laugh', { gain: .6 }); yield 1.5
    const q = SAY[got]; d.whisper(null); yield * d.card(q[0], q[1], { who: q[2], secs: 2.4 }); if (got === 'rabbit') { mayor.trust = Math.max(mayor.trust, .4); mayor.emote('heart', 2.2) } for (const a of [...row, mayor]) a.act('sit', 99)
  }
  d.task = null; d.whisper(null); d.flags.play = Object.keys(shown).length; d.flags.learned = shown.rabbit ? 'rabbit' : shown.bird ? 'bird' : 'wolf'
  if (shown.rabbit) yield * d.card('narr', 'The Mayor had not laughed since the elections. He had won them.')
  for (const a of [...row, mayor]) a.act('wave', 99); sound.mood('morning', 1); yield 1.8; yield * d.irisOut(mayor); w.remember()
}

// ------------------------------------------------------------------ REEL FOUR
function * reel4(d) {
  const { w, sound, hand } = d; d.reel = 4; d.black = true
  yield * d.card('title', 'IN WHICH THE PROFESSOR LOOKS UP', { sub: 'REEL FOUR' })
  const s = d.scene('roof', { grade: 'night', mood: 'night' }), M = s.anchors.moon, S = s.anchors.scope || { x: 700, y: GROUND }, cx = clamp((M.x + S.x) / 2, 620, s.width - 620); w.cut(cx); w.env.night = 1; w.env.lampsLit = 1; w.env.smoke = .5; w.env.haze = .5; w.minX = cx - 500; w.maxX = cx + 500; s.state.moonLit = 0
  const G4 = x => s.ground(x) ?? GROUND, scope = w.put('telescope', S.x, G4(S.x), { fixed: true, grab: false, opt: { rot: -.6 } }), prof = w.add('professor', S.x - 70, 1), tilly = w.add('tilly', S.x - 190, 1); prof.scripted = tilly.scripted = true; prof.act('lookup', 99); tilly.act('sit', 99)
  yield * d.irisIn(600, 480); yield 1.4
  yield * d.card('speech', 'Every night I look into the light. Tonight it looked back.', { who: 'professor' })
  // ---- what he sees
  d.lens = (ctx, t) => drawLensView(ctx, t, { hand: { pose: hand.pose, x: hand.palm.x, y: hand.palm.y, grip: hand.grip, present: hand.present }, audience: d.seated || [] }); d.iris(600, 450, 90, true); d.iris(600, 450, 1200); d.tone('moon', 9); sound.mood('elegy', .6); d.whisper('That is you.')
  yield 6.5; d.whisper(null); d.lens = 0; d.tone('night', 9)
  yield * d.card('speech', d.seated?.length ? 'There is a room behind the light. I know some of the hats.' : 'There is a room behind the light. Somebody is sitting in it.', { who: 'professor' })
  yield * d.card('speech', roomTime(), { who: 'professor' })
  prof.act('talk', 99); tilly.act('lookup', 99); sound.mood('night', 1); yield 1
  // ---- yes and no
  const ask = function * (q, yes, no) {
    yield * d.card('speech', q, { who: 'tilly' }); let ans = null; const a = hand.on('nod', () => ans ??= 'yes'), b = hand.on('shake', () => ans ??= 'no')
    d.whisper('Answer her. Move your hand up and down for YES, left and right for NO.'); d.task = { id: 'ask', kind: 'ask', at: () => ({ x: 640, y: 380 }) }; yield 1.6; ans = null
    yield * d.until(() => ans, 22); d.whisper(null); d.task = null; a?.(); b?.(); sound.theme('tilly', ans === 'yes' ? 'major' : 'soft')
    yield * d.card('speech', ans === 'yes' ? yes : ans === 'no' ? no : 'It is shy. That is all right.', { who: 'tilly' }); return ans
  }
  d.flags.alone = yield * ask('Are you all alone in there?', 'Then we will stay a little longer.', 'Good. Nobody should have to watch a film alone.')
  d.flags.real = yield * ask('Does it hurt, being real?', 'Here it only hurts where they cut the film.', 'I thought so. You have very calm fingers.')
  // ---- the moon
  yield .5; w.look(clamp((M.x + tilly.x) / 2, cx - 100, cx + 100), 1, 450, 1); yield * d.card('narr', 'The moon had been dark since they cut the budget. Nobody could reach the lamp.')
  prof.locked = true; d.whisper('Pinch Tilly, softly, and lift her up to the moon.'); tilly.act('cheer', 99); d.mark = () => tilly.state === 'held' || tilly.palm ? w.toFilm(M.x, M.y + 30) : w.toFilm(tilly.x, tilly.y - tilly.h - 40); d.task = { id: 'moon', kind: 'moon', at: () => tilly.state === 'held' ? w.toFilm(M.x, M.y + 60) : (b => w.toFilm(b.x, b.y))(tilly.body()) }
  yield * d.until(() => (tilly.state === 'held' || tilly.palm) && Math.hypot(tilly.x - M.x, tilly.y - tilly.h * .6 - M.y) < 165, 70)
  prof.locked = false; d.mark = null; d.task = null; d.whisper(null); w.on.drop = b => { if (b === tilly) tilly.fallFrom = tilly.y + 400 }; sound.event('moon'); const t0 = d.time; d.bg((function * () { yield () => (s.state.moonLit = smooth(0, 2.5, d.time - t0)) >= 1 })()); d.tone('moon', .8); d.photo('moon', 2); tilly.emote('heart', 3); sound.mood('lullaby', 1.5); yield 2.6
  yield * d.card('angry', 'THE MOON WAS SUPPOSED TO STAY DARK. I AM GOING HOME.')
  // ---- the dance
  const near = [['fiddler', -350], ['baker', -215], ['widow', -110], ['lamplighter', 345], ['cat', -455]].map(([id, dx]) => { const a = w.add(id, clamp(cx + dx, w.minX + 10, w.maxX - 10), dx < 0 ? 1 : -1); a.scripted = true; a.alpha = 1; a.act(id === 'fiddler' ? 'play' : id === 'cat' ? 'sit' : 'dance', 99); return a }); near[0].p.hold = 'violin'; prof.act('dance', 99); const waltz = [[near[1], near[1].x], [near[2], near[2].x], [near[3], near[3].x], [prof, prof.x]], w0 = d.time; d.bg((function * () { yield () => { for (const [a, x] of waltz) if (a.state === 'ground' && !a.palm && a.mode === 'dance') a.x = x + Math.sin((d.time - w0) * .9 + (a === near[1] || a === near[2] ? 0 : 2)) * 34; return d.reel !== 4 } })())
  // ---- somebody does want a seat: Tilly jumps onto the flat hand and asks her last question from there
  d.whisper('Press 2 and hold your flat hand low, beside Tilly. She wants a better seat.'); tilly.act('cheer', 99); d.task = { id: 'dance', kind: 'dance', at: () => { const f = w.toFilm(tilly.x, tilly.y); return { x: clamp(f.x + 90, 260, 940), y: 560 } } }
  let hops = 0; const seat = () => { const f = w.toFilm(tilly.x, tilly.y), y = hand.pose === 'flat' && hand.solid && hand.present > .6 ? hand.floor(hand.palm.x) : null; return y != null && Math.abs(hand.palm.x - f.x) < 330 && y < 740 && y > 380 ? w.toWorld(hand.palm.x, y) : null }
  const jump = () => { const k = seat(); if (tilly.palm) return true; if (!k || tilly.state !== 'ground') return false; const T = .85; tilly.act('fall', 1); tilly.p.facing = Math.sign(k.x - tilly.x) || 1; tilly.fallFrom = tilly.y; tilly.vx = (k.x - tilly.x) / T * 1.42; tilly.vy = (k.y - 14 - tilly.y - .5 * 1500 * T * T) / T; tilly.state = 'air'; hops++; sound.event('hop'); return false }
  const up = yield * d.until(jump, 24); d.whisper(null); d.task = null
  if (up) { tilly.like(.2); tilly.act('sit', 99); sound.theme('tilly'); d.whisper('Lift her a little, so that she can see over the roofs.'); yield 6; d.whisper(null) } else { tilly.act('sit', 99); yield 2 }
  yield * d.card('speech', 'Eighteen pictures every second. I have counted them. There are not many left.', { who: 'professor' })
  prof.act('kneel', 99); if (!tilly.palm) w.look(clamp(tilly.x, cx - 200, cx + 200), 1.5, 560, 1.4); sound.mood('silence', 1.5); yield 1.6
  yield * d.card('speech', 'What comes after the last picture?', { who: 'tilly' })
  tilly.act(tilly.palm ? 'sit' : 'lookup', 99); yield 3; w.remember(); if (w.held) w.release()
}

// ------------------------------------------------------------------ REEL FIVE
function * reel5(d) {
  const { w, sound, hand } = d; d.reel = 5; d.magnet = null
  // the title card itself catches fire
  sound.event('gong', { gain: .5 }); d.cardNow = { style: 'title', text: 'IN WHICH', sub: 'REEL FIVE', t: 0, seed: 9 }; d.prepare('square'); yield 2.2
  sound.event('jam'); sound.loop('projector', .25); d.look.slip = .22; d.to.slip = .06; yield .9; d.burn.clear(); d.burning = true; d.power = 1; d.fireRate = 1; d.burn.ignite(690, 520, 26); sound.loop('fire', .5); yield 3.4
  d.whisper('The film is stuck in the lamp.'); yield 2.6; d.whisper(null)
  // the town, frozen in the middle of a step
  const s = d.scene('square', { grade: 'nitrate' }), cx = clamp(s.anchors.fountain?.x ?? 1200, 660, s.width - 660); w.cut(cx); sound.mood('silence', .1); d.burn.clear(); w.env.monument = d.flags.play || d.flags.loaf ? 1 : 0; w.env.lampsLit = .4
  const gone = new Set(), P = [], MODES = { tilly: 'lookup', baker: 'carry', widow: 'walk', constable: 'point', mayor: 'talk', professor: 'lookup', fiddler: 'play', lamplighter: 'walk', cat: 'walk' }
  SOULS.forEach((id, i) => { const a = w.add(id, cx - 440 + ((i * 5) % 9) * 110, i % 2 ? 1 : -1); a.p.mode = MODES[id]; a.p.speed = 60; for (let k = 0; k < 9 + i * 3; k++) a.p.update(1 / 18); a.scripted = false; P.push(a) })
  const tilly = w.get('tilly'); tilly.ever = true; tilly.woke = true; w.get('fiddler').p.hold = 'violin'; w.get('widow').p.hold = 'umbrella'; w.get('lamplighter').p.hold = 'lantern'
  w.minX = cx - 575; w.maxX = cx + 575; w.frozenAll = true; for (const a of P) if (a.id !== 'tilly') a.ever0 = a.ever, a.ever = false
  d.cardNow = null; d.to.slip = .06; yield 1.6
  tilly.speak('Why has everybody stopped?', 3); yield 3.2
  for (const a of P) if (a.ever0) { a.ever = true; a.speak(a.id === 'professor' ? 'Everybody it touched can still move.' : '!', a.id === 'professor' ? 3.4 : 1.2) } yield .6
  d.burn.ignite(1010, 200, 24); sound.mood('nitrate', .4); sound.loop('fire', .7); sound.event('pop'); d.power = .55; w.on.saved = a => { d.stats.saved++; d.seated = [...new Set([...(d.seated || []), a.id])]; d.on?.saved?.(a.id) }; w.exits = true
  d.whisper('The lamp is burning the picture. Your shadow is cool: hold it over the fire.'); yield 4.5
  tilly.speak('Hand! Take us out of the picture!', 3.4)
  d.whisper('Carry them over the edge of the picture, left or right. Touch wakes the frozen ones.')
  d.mark = () => { const a = w.held; if (a) return { x: w.toFilm(a.x, 0).x < 600 ? 18 : 1182, y: 460, side: 1 }; const n = P.filter(p => p.live && !p.going && !p.locked).sort((p, q) => heat(q) - heat(p))[0]; return n && w.toFilm(n.x, n.y - n.h - 46) }
  const heat = p => { const f = w.toFilm(p.x, p.y - 80); return d.burn.heat(f.x, f.y) + d.burn.at(f.x, f.y) + d.burn.heat(f.x + 60, f.y) + d.burn.heat(f.x - 60, f.y) }
  d.task = { id: 'rescue', kind: 'rescue', people: () => P.filter(p => p.live && !p.going && !p.locked).map(p => ({ id: p.id, ...w.toFilm(p.x, p.y - p.h * .55), heat: heat(p) })) }
  w.on.saved = a => { d.stats.saved++; d.seated = [...new Set([...(d.seated || []), a.id])]; d.on?.saved?.(a.id) }
  w.on.unstuck = () => { if (d.burn.total > .02) d.photo('fire', .5) }
  const mayor = w.get('mayor'); let noble = false; w.on.grab = b => {   // the Mayor, who once fired nine cannonballs at you
    d.stats.lifted++
    if (b !== mayor || noble || P.filter(p => p.live && !p.going).length < 4) return; noble = true; sound.theme('mayor', 'down'); w.held = null; mayor.state = 'ground'; mayor.stuck = 0; mayor.locked = true; mayor.act('wave', 4); mayor.speak(d.flags.play ? 'Not me. The others first. That is an order.' : 'Me first! No. Wait. The child first.', 3.4)
  }
  w.on.losing = a => { sound.event('goodbye', { pan: w.pan(a.x) }) }
  const t0 = d.time, SITES = [[9, 1080, 700, 24], [19, 640, 120, 24], [30, 170, 650, 22], [42, 420, 420, 26], [54, 860, 560, 28], [66, 250, 180, 30]]; let next = 0, line = 0, told = 0
  const LINES = [[20, 'baker', 'The bread! No. Leave the bread.'], [33, 'mayor', 'This fire has no permit!'], [47, 'widow', 'I was in the first picture of this film. I may as well be in the last.'], [60, 'fiddler', 'If anybody asks, it was a comedy.'], [74, 'constable', 'Move along. Nothing to see. Nothing left to see.']]
  while (P.some(p => p.live)) {
    const t = d.time - t0; if (P.some(p => p !== tilly && p.live && !p.going)) tilly.cook = 0   // she waits until the others are safe
    d.power = .55 + smooth(0, 80, t) * .7; d.fireRate = .4 + smooth(15, 80, t) * .3; if (mayor.locked && (mayor.cook > 0 || heat(mayor) > .5 || P.filter(p => p.live && !p.going && p !== mayor).length < 3)) { mayor.locked = false; if (mayor.live && !mayor.going) mayor.speak('Now I would not say no.', 2.6) } sound.tension(clamp(d.burn.total * 1.6)); sound.loop('fire', clamp(.4 + d.burn.total)); d.to.exposure = 1 + d.burn.total * .15
    if (next < SITES.length && (t > SITES[next][0] || w.saved.length > next * 1.7 + 1.5)) { d.burn.ignite(...SITES[next].slice(1)); sound.event('pop'); next++ }
    if (line < LINES.length && t > LINES[line][0]) { const a = w.get(LINES[line][1]); if (a?.live && !a.frozen && !a.going) a.speak(LINES[line][2], 3.6); line++ }
    const tell = t < 13 ? 0 : t < 27 ? 1 : t < 40 ? 0 : t < 56 ? 2 : 3; if (tell !== told) { told = tell; d.whisper(tell === 3 || (tell && !P.some(p => p.live && !p.frozen && p.trust > .05)) ? null : ['Carry them over the edge of the picture, left or right. Touch wakes the frozen ones.', 'Press 6 and point at the way out. Whoever trusts you will run there.', 'A flat hand (2) on the ground is a lifeboat for everybody who trusts you.'][tell]); if (tell === 1) d.learn('point') }
    if (d.burn.total > .93 || t > 150) { for (const p of P) if (p.live && p !== w.held) w.lose(p); if (t > 153) break }
    if (t > 75 && next >= SITES.length && Math.floor(t) % 9 === 0 && d.lastSite !== Math.floor(t)) { d.lastSite = Math.floor(t); d.burn.ignite(120 + hash(t | 0) * 960, 120 + hash((t | 0) + 5) * 640, 30) }
    yield .1
  }
  d.mark = null; d.task = null; d.whisper(null); if (w.held) w.held = null
  yield 1; d.power = 2.2; d.fireRate = 1.6; sound.tension(1); yield 1.4; sound.event('tear'); sound.mood('silence', .1); sound.loop('fire', 0); sound.loop('projector', .12); d.look.slip = 1; d.to.slip = 1; d.rate.blank = 3; d.to.blank = 1; yield 1.2; d.burning = false; d.burn.clear(); w.frozenAll = false; d.black = true; d.look.slip = 0; d.to.slip = 0
}

// ------------------------------------------------------------------ AFTER THE FILM
function * after(d) {
  const { w, sound, hand } = d; d.reel = 6; d.cardNow = null; d.tone('card', 9); d.to.blank = 1; d.to.exposure = 1; d.rate.zoom = .28; d.to.zoom = 1; d.on?.finished?.()
  const saved = [...new Set([...(d.seated || []), ...w.saved])], tilly = saved.includes('tilly'); yield 5.5
  if (tilly) {
    sound.mood('elegy', 2); yield 2.5
    d.small = { on: true, t: 0, wave: 0 }; sound.event('hop', { gain: .3 }); yield 3.4                       // a small hand rises from row A
    d.small.wave = 1; sound.theme('tilly', 'violin soft major'); d.whisper('Wave back.'); d.task = { id: 'waveback', kind: 'waveback', at: () => d.small.at || { x: 420, y: 520 } }
    const near = () => d.small.at && dist(hand.palm, d.small.at) < 330; let shook = false; const off = hand.on('shake', () => shook = true)
    yield * d.held(() => near() || shook, .8, 25); off?.(); d.whisper(null); d.task = null; d.small.touch = 1; sound.event('moon'); sound.mood('finale', 1); d.flags.waved = true; d.photo('wave', 3.2); yield 6.5
    d.small.pose = d.flags.learned || 'rabbit'; sound.event('snap', { gain: .3 }); yield 3.4; if (saved.includes('mayor')) { sound.event('laugh', { gain: .3, pan: -.4 }); d.whisper('...Ha.') } yield 3.6; d.whisper(null); d.small.pose = 'open'; yield 1.2
  } else {                                                    // no small hand. But the kite was in no fire: it was in your hand first
    const left = SOULS.length - saved.length; sound.mood('elegy', 2); yield 2; d.whisper(saved.length ? (left > 1 ? left + ' seats in row A stay empty. One of them is a small one.' : 'One seat in row A stays empty. It is a small one.') : 'Nobody came out of the picture.'); yield 5; d.whisper(null)
    if (!w.set) w.use(d.prepare('square')); w.actors = []; w.things = []; w.on = {}; w.exits = false; w.cut(600); d.tone('card', 99); d.black = false; const kite = w.put('kite', 640, -90, { r: 70, s: 1.9, grav: .05, drag: 1.1, cy: 70 }); kite.think = () => { if (kite.state !== 'held' && kite.y < 640) { kite.x += Math.sin(d.time * 1.7) * 3.2; kite.rot = Math.sin(d.time * 1.7) * .3 } }
    d.lens = c => { c.fillStyle = '#fff'; c.fillRect(0, 0, FW, FH); kite.draw(c) }; d.rate.blank = 5; d.to.blank = 0; sound.event('kite'); yield 3.2
    d.task = { id: 'kite2', kind: 'grab', at: () => kite.body() }; const got = yield * d.until(() => kite.state === 'held', 16); d.task = null
    if (got) { sound.theme('tilly'); yield 1.6; d.whisper('Keep it. She will ask for it tomorrow.') } else d.whisper('It will still be here tomorrow.')
    sound.mood('finale', 1.5); yield 6.5; d.whisper(null); d.to.blank = 1; yield 1; kite.live = false; if (w.held) w.held = null; d.lens = 0; d.black = true
  }
  // credits, printed on the bare light
  const R = creditRows(d.stills), E = [{ head: 'KLEINLICHT' }, { gap: 40 }]
  for (const id of SOULS) E.push({ left: CAST[id].name, right: saved.includes(id) ? 'row A' : 'went into the light' })
  E.push({ gap: 40 }, { left: 'THE HAND', right: 'YOU' }, ...R.slice(0, 2), { gap: 30 }, { left: 'People carried', right: String(d.stats.lifted) }, { left: 'People dropped into the river', right: String(d.stats.dropped) }, { left: 'Wars', right: '1' }, { left: 'Moons lit', right: '1' }, ...R.slice(2), { gap: 30 }, { left: 'Directed by', right: 'he went home in reel four' }, { gap: 40 }, { head: saved.length === 9 ? 'EVERY SEAT IS TAKEN' : saved.length ? 'THE FILM RUNS AGAIN TOMORROW' : 'THE SEATS ARE STILL EMPTY' })
  d.skip = false; d.credits = { t: 0, entries: E, y: 0 }; sound.mood('credits', 2); if (saved.length) sound.event('applause', { gain: .8 }); d.to.house = .55
  yield () => d.credits.t * 78 > (d.credits.h || 1400) + 620 || d.skip && d.credits.t > 3
  d.small && (d.small.on = false); d.to.lamp = 0; sound.event('stop'); sound.loop('projector', 0); d.to.house = 1; d.to.curtain = 0; sound.event('curtain'); yield 4; sound.mood('silence', 3); d.credits = null; d.done = true
}

// ------------------------------------------------------------------ THE LATE SHOW: nobody left to give orders
function * late(d) {
  const { w, sound, hand } = d; d.reel = 7; d.learn('near', 'flat', 'wolf', 'bird', 'rabbit', 'point'); d.black = true
  yield * d.card('title', 'IN WHICH YOU DECIDE', { sub: 'THE LATE SHOW' })
  const PLACES = [['square', 'amber', 'morning'], ['river', 'rose', 'curious'], ['rampart', 'war', 'morning'], ['roof', 'moon', 'night']]; let at = 0
  d.keys = { KeyN: () => { at = (at + 1) % 4; d.go = true }, KeyR: () => { d.wet = !d.wet } }
  while (true) {
    d.go = false; d.wet = false; d.waltzing = false; d.stopBg(); const [id, tone, mood] = PLACES[at], s = d.scene(id, { grade: tone, mood }), cx = id === 'river' ? 700 : clamp(s.width / 2, 600, s.width - 600); w.cut(cx); w.minX = cx - 560; w.maxX = cx + 560
    if (id === 'roof') { s.state.moonLit = 1; w.env.night = .7; w.env.lampsLit = 1; w.env.haze = .5 } else w.env.haze = 0
    const P = SOULS.map((q, i) => { const a = w.add(q, cx - 470 + i * 117, i % 2 ? 1 : -1); a.free = [w.minX + 40, w.maxX - 40]; a.trust = Math.max(a.trust, .35); a.seen = true; return a }); w.get('fiddler').p.hold = 'violin'; w.get('widow').p.hold = 'umbrella'
    w.put('kite', cx + 60, 300, { r: 44, grav: .12, drag: 1.2 }); w.put('loaf', cx - 200, 500, { r: 26, s: 1.1 }); w.put('tophat', cx + 260, 420, { r: 30 })
    w.on.fell = a => { a.x = clamp(a.x - 260, w.minX + 30, w.maxX); a.y = s.ground(a.x) ?? GROUND; a.palm = null; a.act('shiver', 3) }; w.on.grab = b => { if (b.id) d.stats.lifted++ }; w.on.aboard = a => a.like(.06)
    yield * d.irisIn(600, 500); d.whisper(at ? null : 'No script tonight. Keys 1 to 6 are your figures, R makes rain, N turns to the next place.'); let night = 0, rain = 0, t0 = d.time, still = 0, show = '', since = 0
    while (!d.go) {
      yield .2; if (d.time - t0 > 9) d.whisper(null)
      const dark = hand.scale > 2.2 && w.dark > .2; if (dark !== !!night && id !== 'roof') { night = dark ? 1 : 0; d.env('night', night, 1.4); d.env('lampsLit', night, 1.4); d.tone(night ? 'night' : tone, 1.4); sound.mood(night ? 'lullaby' : mood, 1); for (const a of P) if (!a.palm && a.state === 'ground') { if (night) { a.scripted = true; a.act('sleep', 1e6); a.emote('z', 4) } else { a.scripted = false; a.relax() } } }
      if (d.wet !== !!rain) { rain = d.wet ? 1 : 0; d.env('rain', rain, 2); sound.loop('rain', rain * .7); if (rain) sound.event('thunder') }
      // a figure that is held up long enough gets its applause
      const fig = ['wolf', 'bird', 'rabbit'].includes(hand.pose) && hand.grip > .5 && d.handIn() ? hand.pose : ''; if (fig !== show) { show = fig; since = d.time } else if (fig && d.time - since > 1.6) { since = d.time + 9; if (fig !== 'wolf') { for (const a of P) if (!night && a.state === 'ground' && !a.palm) { a.act('cheer', 2); a.like(.05) } sound.event(fig === 'bird' ? 'applause' : 'laugh', { gain: .5 }) } else sound.event('howl') }
      // a quiet hand is an invitation to dance
      const v = Math.hypot(hand.vx, hand.vy); still = v < 14 && !w.held && !night && d.handIn() ? still + .2 : 0; if (still > 7 && !d.waltzing) { d.waltzing = true; sound.mood('finale', 1); for (const a of P) if (a.state === 'ground' && !a.palm) a.act(a.id === 'fiddler' ? 'play' : 'dance', 14) } if (still === 0 && v > 260 && d.waltzing) { d.waltzing = false; sound.mood(mood, 1) }
    }
    yield * d.irisOut(); sound.loop('rain', 0); d.black = true; yield .4
  }
}

export const REELS = { 1: reel1, 2: reel2, 3: reel3, 4: reel4, 5: reel5, 6: after }
const NEED = { 1: 'square', 2: 'river', 3: 'rampart', 4: 'roof' }                   // built while the title card is up
export function * film(d, from = 0) {
  if (!from) { yield * intro(d); from = 1 } else if (from === 7) { d.to.house = 0; d.to.lamp = 1; d.to.curtain = 1; d.to.zoom = 1.3; d.sound.event('curtain'); d.sound.loop('projector', .8); d.prepare('square'); yield 2.2; yield * late(d) } else { d.to.house = 0; d.theatre.house = 0; d.to.curtain = 1; d.theatre.curtain = 1; d.to.zoom = 1.3; d.theatre.zoom = 1.3; d.to.lamp = 1; d.look.lamp = 1; d.sound.loop('projector', .8) }
  for (let r = from; r <= 6; r++) { d.stopBg(); d.magnet = null; d.w.env.haze = 0; d.hand.setPose('open'); d.bg((function * () { yield .9; if (NEED[r]) d.prepare(NEED[r]) })()); d.checkpoint?.(r); yield * REELS[r](d) }
}
