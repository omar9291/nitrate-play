// The last reel he ever ran, in five pieces, and the one lit window they belong into.
// Every piece is a small film of its own. They are painted in a picture of 800 x 600 (the window is 320 x 240, so one unit is .4 of the big picture: nothing thin here, everything has to be read at a glance).
// run(g, u) is the whole strip in one take: u 0 = a child with her hand in the light, u 1 = a grown woman on a bridge. Backwards it is another film.
import { FILM_FPS, GROUND, TAU, clamp, lerp, smooth, damp, hash, rnd } from './const.js'
import { SKIT } from './sets.js'
import { Puppet, drawBust, drawProp } from './puppets.js'
import { tillyAt } from './puppets2.js'
import { Hand } from './hand.js'
import { drawCaps } from './souvenir.js'
import { text, measure } from './titles.js'

const PW = 800, PH = 600, RES = .6, FLOOR = 508, PI = Math.PI
export const GATE = { x: 600, y: 300, w: 320, h: 240 }
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.ceil(w), height: Math.ceil(h) })

/* ------------------------------------------------------------------ paper and scissors, the same as in the big sets */
function sheet(seed, w = PW, h = PH, tex = .16, res = RES) {
  const L = Object.create(SKIT.Plane.prototype); Object.assign(L, { x0: 0, x1: w, y0: 0, y1: h, res, p: 1, tex, r: rnd(seed * 31 + 7) }); L.S = { cx: w / 2, planes: [], windows: [], lamps: [], birds: [], main: null }
  L.c = canvas(w * res, h * res); L.g = L.c.getContext('2d'); L.g.scale(res, res); L.g.fillStyle = '#000'; return L
}
const box = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]
const ink = (g, pts, a = 1, c = '#000') => { g.globalAlpha = clamp(a); g.fillStyle = c; SKIT.poly(g, pts); g.fill(); g.globalAlpha = 1; g.fillStyle = '#000' }
const band = (g, pts, w0, w1 = w0, a = 1, c = '#000') => ink(g, SKIT.ribbon(pts, w0, w1), a, c)
const limb = (g, pts, w0, w1, c = '#000', a = 1) => { band(g, pts, w0, w1, a, c); g.globalAlpha = a; g.fillStyle = c; g.beginPath(); for (let i = 1; i < pts.length; i++) { const r = lerp(w0, w1, i / (pts.length - 1)) / 2; g.moveTo(pts[i][0] + r, pts[i][1]); g.arc(pts[i][0], pts[i][1], r, 0, TAU) } g.fill(); g.globalAlpha = 1; g.fillStyle = '#000' }
const shift = (P, x, y, s = 1, f = 1) => P.map(([a, b]) => [x + a * s * f, y + b * s])
const put = (g, L) => g.drawImage(L.c, 0, 0, L.x1, L.y1)
const lay = []                                                   // painted sheets, thrown away with the reel
const once = fn => { let v = null; const f = () => v ||= fn(); f.drop = () => v = null; lay.push(f); return f }

// a hand out of the bones of the real one, small, upright: x, y = where the palm is, s = size (1 = the hand of the player)
const childHand = once(() => { const h = new Hand(); h.size = 1; h.setPose('open'); h.raise(); h.setTarget(600, 420); h.settle(); return h })
function handAt(g, x, y, s, rot = 0, flip = 1, fat = 0, sleeve = true) {
  const h = childHand(), c = h.caps, n = h.count, P = h.palm; g.save(); g.translate(x, y); g.rotate(rot); g.scale(s * flip, s); g.translate(-P.x, -P.y)
  if (fat) { const q = c.slice(0, n * 8); for (let i = 0; i < n; i++) { q[i * 8 + 2] += fat; q[i * 8 + 5] += fat } drawCaps(g, q, n) } else drawCaps(g, c, n)
  g.restore()
}
// people of these little films. They step in film pictures and remember where they were
const cast = new Map()
function person(key, id, set, dt = 1 / FILM_FPS) { let p = cast.get(key); if (!p) { cast.set(key, p = new Puppet(id, key.length * 3 + 1)); p.update(.1) } if (p.id !== id) p.become(id); Object.assign(p, set); p.update(dt); return p }

/* ------------------------------------------------------------------ 1. a hand in the light, and the hall turns round */
const HALL = { x: 176, y: 46, w: 380, h: 268 }
const hallBack = once(() => {
  const L = sheet(11), { x, y, w, h } = HALL; L.sheet(box(-5, -5, 810, 610), .62, .5)
  for (let i = 0; i < 9; i++) { L.sheet([[-10 + i * 12, -10], [14 + i * 12, -10], [6 + i * 9, 420], [-14 + i * 9, 420]], .12 + (i % 2) * .1); L.sheet([[640 + i * 22, -10], [656 + i * 22, -10], [664 + i * 22, 420], [650 + i * 22, 420]], .1 + (i % 2) * .1) }
  L.sheet([[x - 34, y - 34], [x + w + 34, y - 34], [x + w + 30, y + h + 26], [x - 30, y + h + 26]], .6); for (let i = 0; i < 13; i++) L.sheet(SKIT.arc(x - 20 + i * (w + 40) / 12, y - 34, 19, 26, 0, PI, 8), .55)
  L.cut([[x, y], [x + w, y + 3], [x + w - 2, y + h], [x + 2, y + h - 2]], 1, .4)
  L.sheet([[x, y + h - 46], [x + 60, y + h - 70], [x + 130, y + h - 50], [x + 210, y + h - 84], [x + 300, y + h - 56], [x + w, y + h - 76], [x + w, y + h], [x, y + h]], .14); for (const [u, k] of [[40, 1], [82, .8], [300, 1.1], [342, .8]]) L.sheet([[x + u, y + h], [x + u, y + h - 50 * k], [x + u + 18, y + h - 78 * k], [x + u + 36, y + h - 50 * k], [x + u + 36, y + h]], .26)
  return L.done()
})
const ROW2 = [['widow', 96], ['constable', 226], ['professor', 356], ['mayor', 700]], ROW1 = [['baker', 92, 1.95], ['fiddler', 268, 1.9], ['lamplighter', 730, 1.95]]
function hall(g, t) {
  const { x, y, w, h } = HALL, up = smooth(.7, 1.7, t), sway = Math.sin(t * 1.7) * .07 * up, hx = 566, hy = lerp(640, 330, up), wag = t > 3.4 && t < 5.4 ? Math.sin((t - 3.4) * 7) * .16 : 0
  put(g, hallBack()); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip()                                  // what the little hand does to the big picture
  if (up > .02) { g.globalAlpha = .9; g.fillStyle = '#000'; handAt(g, 372 + wag * 60, lerp(560, 226, up), .78, sway + wag, 1, 2); g.globalAlpha = 1 } g.restore()
  g.save(); g.globalCompositeOperation = 'lighter'; const q = g.createLinearGradient(850, 460, 420, 170); q.addColorStop(0, 'rgba(255,255,255,.62)'); q.addColorStop(1, 'rgba(255,255,255,.05)'); g.fillStyle = q; SKIT.poly(g, [[840, 436], [840, 492], [x + w - 2, y + h], [x + 4, y + h], [x, y + 2], [x + w, y + 2]]); g.fill(); g.restore()
  if (up > .3) { const a = .5 * smooth(.3, .9, up); g.save(); const s = g.createLinearGradient(566, 330, 380, 210); s.addColorStop(0, `rgba(0,0,0,${a})`); s.addColorStop(1, `rgba(0,0,0,${a * .25})`); g.fillStyle = s; SKIT.poly(g, [[566, 282], [610, 340], [540, 372], [420, 300], [330, 170], [400, 130]]); g.fill(); g.restore() }
  const look = (X, i) => { const t0 = 1.75 + ((i * 7) % 5) * .24; return smooth(t0, t0 + .3, t) * (X < 560 ? 1 : -1) }
  ROW2.forEach(([id, X], i) => drawBust(g, id, X, 512, 1.36, { t: t + i, turn: look(X, i) }))
  for (const [a, b, c] of [[-10, 470, 506], [610, 820, 506]]) { ink(g, [[a, c], [b, c - 4], [b, 610], [a, 610]], 1); band(g, [[a + 14, c + 5], [b - 14, c + 1]], 3, 3, .5, '#fff') }
  // she is the smallest one in the hall, and the only one who does not look round
  g.fillStyle = '#000'; if (up > .01) { limb(g, [[548, 604], [560, 520], [hx + sway * 40, hy + 60]], 34, 22); g.globalAlpha = 1; handAt(g, hx + (sway + wag) * 60, hy, .42, sway + wag) }
  drawBust(g, 'tilly', 530, 612, 1.75, { t, lean: .12 + sway })
  ROW1.forEach(([id, X, s], i) => drawBust(g, id, X, 640, s, { t: t + i * 2, turn: look(X, i + 4) }))
}

/* ------------------------------------------------------------------ 2. the card */
const cardBack = once(() => {
  const L = sheet(12, PW, PH, .07); L.sheet(box(-5, -5, 810, 610), .93, .4); L.slit([[34, 34], [766, 30], [770, 566], [30, 570], [34, 34]], 6, 6, .9); L.slit([[50, 50], [750, 47], [753, 550], [47, 554], [50, 50]], 2.6, 2.6, .7); L.done()
  const T = [['TAKE YOUR', 168], ['HAND OUT OF', 292], ['THE PICTURE', 416]], s = Math.min(...T.map(([k]) => 640 / measure(k, 100, { weight: 9 }) * 100)); for (const [k, y] of T) text(L.c.getContext('2d'), k, 400, y, s, { align: 'center', color: '#fff', weight: 9, wobble: 1.4, seed: 5 }); return L
})
function card(g, t) {
  put(g, cardBack()); const sink = smooth(1.7, 3.5, t) * .8 + smooth(4.1, 4.9, t) * .2, y = lerp(330, 720, sink), r = Math.sin(t * 2.1) * .05 - sink * .1, head = smooth(4.4, 5.4, t) * 34
  for (const [c, f, a] of [['#fff', 7, .62], ['#000', 0, 1]]) { g.save(); g.fillStyle = c; g.globalAlpha = a; handAt(g, 566, y, .8, r, 1, f); g.restore() }
  g.save(); g.translate(400, 640 + head); g.scale(1.045, 1.035); drawBust(g, 'tilly', 0, 0, 2.05, { t, ink: '#fff', alpha: .62, lean: -.1 }); g.restore(); drawBust(g, 'tilly', 400, 640 + head, 2.05, { t, lean: -.1 })
}

/* ------------------------------------------------------------------ 3 and 5. his room: a table, a lamp, a door */
const TOP = 372                                                  // the table top
function room(L, night) {
  const g = L.g, wall = night ? .7 : .3; L.sheet(box(-60, -60, 940, 740), wall, .5); for (let i = 0; i < 20; i++) L.sheet(box(-40 + i * 44, -60, 18, 580), night ? .14 : .07)
  // lamp and its light
  const q = g.createLinearGradient(0, 96, 0, 420); q.addColorStop(0, `rgba(0,0,0,${night ? .95 : .3})`); q.addColorStop(1, `rgba(0,0,0,${night ? .8 : .12})`); g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = q; SKIT.poly(g, [[150, 100], [236, 100], [night ? 420 : 370, TOP], [night ? -40 : 20, TOP]]); g.fill(); g.restore()
  L.strip([[193, -60], [193, 60]], 5, 5, 1); L.sheet([[180, 50], [206, 50], [254, 104], [132, 104]], 1); L.cut([[150, 104], [236, 104], [222, 114], [164, 114]], 1)
  // the door stands open
  L.sheet([[556, 112], [752, 112], [752, FLOOR + 4], [556, FLOOR + 4]], .9); L.cut(box(576, 134, 156, FLOOR - 132), 1, .3); if (night) L.sheet(box(576, 134, 156, FLOOR - 132), .84, .3)
  L.sheet([[732, 134], [800, 110], [800, FLOOR + 44], [732, FLOOR]], .82); L.cut([[746, 150], [786, 136], [786, 290], [746, 292]], .35); L.cut([[746, 318], [786, 318], [786, 480], [746, 468]], .35); L.cut(SKIT.arc(748, 330, 5), 1)
  L.sheet(box(-60, FLOOR, 940, 180), .93, .4); for (const y of [528, 556]) L.slit([[-60, y], [880, y]], 3, 3, .4); if (!night) L.cut([[580, FLOOR + 2], [730, FLOOR + 2], [700, 600], [470, 600]], .42)
  // the table, and what he was building: a town
  L.sheet(box(18, TOP, 366, 20), 1, .5); for (const x of [40, 344]) L.sheet([[x, TOP + 18], [x + 22, TOP + 18], [x + 17, FLOOR + 6], [x + 5, FLOOR + 6]], 1); L.sheet(box(52, TOP + 20, 300, 26), .8); L.slit([[178, TOP + 34], [222, TOP + 34]], 6, 6, .7)
}
const HOUSES = [[36, 44, 60, 40], [84, 38, 84, 34], [126, 46, 54, 52], [176, 34, 70, 30]]
function town(L, x0 = 0, n = 4) { HOUSES.slice(0, n).forEach(([x, w, h, r], i) => { x += x0; L.sheet([[x, TOP + 1], [x, TOP - h], [x - 5, TOP - h], [x + w / 2, TOP - h - r], [x + w + 5, TOP - h], [x + w, TOP - h], [x + w, TOP + 1]], 1, .5); for (let k = 0; k < (h > 65 ? 2 : 1); k++) for (const u of [.18, .58]) L.cut(box(x + w * u, TOP - h + 12 + k * 28, w * .25, 15), 1, .3); if (i !== 1) L.cut(SKIT.arc(x + w * .5, TOP - 1, 6, 15, PI, TAU, 6), 1) }); if (n > 3) { L.sheet([[x0 + 226, TOP + 1], [x0 + 230, TOP - 112], [x0 + 241, TOP - 150], [x0 + 252, TOP - 112], [x0 + 256, TOP + 1]], 1); L.cut(SKIT.arc(x0 + 241, TOP - 92, 8), 1) } }
const dayRoom = once(() => { const L = sheet(13); room(L, false); town(L); L.done(); return L })
const tail = (g, x, y, t, s = 1) => { const P = []; for (let i = 0; i <= 8; i++) P.push([x + i * 7 * s, y + i * 11 * s + Math.sin(t * 2 + i * .9) * 4 * s]); band(g, P, 3, 3); for (let i = 2; i < 9; i += 2) { const [a, b] = P[i]; ink(g, [[a - 9 * s, b - 6 * s], [a, b], [a - 8 * s, b + 7 * s]]); ink(g, [[a + 9 * s, b - 6 * s], [a, b], [a + 9 * s, b + 6 * s]]) } }
function kiteIn(g, x, y, s, rot, t) { g.save(); g.translate(x, y); g.rotate(rot); ink(g, [[0, -44 * s], [31 * s, -6 * s], [0, 46 * s], [-31 * s, -6 * s]]); band(g, [[0, -34 * s], [0, 38 * s]], 4, 4, .9, '#fff'); band(g, [[-24 * s, -6 * s], [24 * s, -6 * s]], 4, 4, .9, '#fff'); g.restore(); tail(g, x + Math.sin(-rot) * 46 * s, y + Math.cos(rot) * 46 * s, t, s * .8) }
// the man. We never see more of him than this: a back, a bent head, two hands that are busy
function man(g, x, y, t, finger, snip) {
  const T = P => shift(P, x, y), o = Math.max(0, Math.sin(snip * TAU)) * .42, nod = Math.sin(snip * TAU) * 1.5
  ink(g, T([[-52, 0], [46, -2], [44, 12], [-50, 14]])); for (const [a, b] of [[-38, -48], [32, 44]]) limb(g, T([[a, 8], [b, 78]]), 9, 7)
  if (finger > .01) { const e = [lerp(20, 72, finger), lerp(-92, -98, finger)], h = [lerp(-30, 92, finger), lerp(-96, -172, finger)]; limb(g, T([[26, -128], e, h]), 26, 17); limb(g, T([[h[0] - 2, h[1] + 2], [h[0] + 4, h[1] - 40]]), 10, 8); for (const [u, v] of [[-9, -10], [12, -11], [16, -3]]) limb(g, T([[h[0], h[1]], [h[0] + u, h[1] + v]]), 12, 11) }
  else limb(g, T([[4, -122], [-46, -84], [-104, -104]]), 26, 15)                                             // this hand holds the paper
  ink(g, T([[36, 6], [54, -30], [58, -84], [44, -132], [18, -152], [-10, -146], [-22, -112], [-20, -40], [-26, 4]]))                 // back
  limb(g, T([[20, -14], [-56, -12], [-52, 74]]), 38, 22); ink(g, T([[-62, 66], [-40, 64], [-40, 80], [-88, 80], [-86, 72]]))                      // leg and shoe
  const H = P => T(P.map(([a, b]) => [a - 4, b + nod])); ink(g, H([[16, -144], [26, -166], [31, -186], [27, -207], [10, -221], [-14, -223], [-33, -213], [-40, -199], [-40, -188], [-62, -168], [-60, -162], [-46, -160], [-48, -150], [-43, -142], [-30, -136], [-12, -136]]))
  for (const [a, b, c, d] of [[24, -200, 42, -196], [28, -188, 45, -178], [27, -176, 40, -162], [6, -218, 22, -230], [-10, -220, 2, -232]]) band(g, H([[a, b], [(a + c) / 2, (b + d) / 2 - 2], [c, d]]), 11, 2)      // hair that nobody combs
  band(g, H([[-40, -188], [-18, -190], [10, -184]]), 3.4, 3.4, .95, '#fff'); band(g, H(SKIT.arc(-31, -182, 9, 9, 0, TAU, 10)), 3.4, 3.4, .95, '#fff'); band(g, H([[-54, -156], [-40, -160], [-26, -154]]), 3, 3, .7, '#fff')
  band(g, T([[22, -146], [6, -136], [-14, -138]]), 4, 3, .95, '#fff'); band(g, T([[40, -120], [30, -84], [34, -20]]), 3, 3, .5, '#fff'); band(g, T([[2, -122], [-2, -60], [2, -10]]), 3, 3, .6, '#fff')   // collar, braces
  const S = [-86, -112 + nod], v = snip * 9 % 30; ink(g, T([[-214, -116], [-118 - v, -122], [-114 - v, -112], [-120, -98], [-206, -90]]), 1); ink(g, T([[-207, -111], [-122 - v, -117], [-119 - v, -111], [-126, -102], [-201, -95]]), 1, '#fff')             // the sheet he is cutting
  limb(g, T([[14, -126], [-30, -76], S]), 30, 18); band(g, T([[-18, -86], [-30, -70], [-46, -82]]), 3, 3, .7, '#fff')
  for (const k of [-1, 1]) { const a = PI - .04 + k * (o * .62 + .09), c = Math.cos(a), q = Math.sin(a), X0 = S[0] - 10, Y0 = S[1] - 6; for (const [f, col] of [[17, '#fff'], [10, '#000']]) band(g, T([[X0 - c * 8, Y0 - q * 8], [X0 + c * 78, Y0 + q * 78]]), f, f === 17 ? 8 : 2, 1, col) } limb(g, T([[S[0] + 2, S[1]], [S[0] - 8, S[1] - 4]]), 20, 18)      // scissors, larger than they need to be
}
function wait(g, t) {
  put(g, dayRoom()); const eve = smooth(2.4, 7.6, t), sun = lerp(230, 470, eve); g.save(); g.beginPath(); g.rect(577, 135, 154, FLOOR - 134); g.clip()          // outside the day goes by
  ink(g, box(570, 130, 170, 400), eve * .5); ink(g, SKIT.arc(612, sun, 27, 27, 0, TAU, 18), .9, '#fff'); band(g, SKIT.arc(612, sun, 28, 28, 0, TAU, 18), 5, 5, .6); ink(g, [[570, 410], [630, 376], [690, 398], [740, 370], [740, 520], [570, 520]], 1, `rgb(${lerp(168, 66, eve) | 0},${lerp(168, 66, eve) | 0},${lerp(168, 66, eve) | 0})`); g.restore()
  const f = smooth(2.1, 2.4, t) * (1 - smooth(4.1, 4.5, t)), ask = smooth(.9, 1.3, t) * (1 - smooth(4.2, 5.0, t)), p = person('wait', 'tilly12', { mode: ask > .5 ? 'talk' : t > 5 ? 'idle' : 'lookup', facing: -1, look: t > 5.2 ? { x: 560, y: 640 } : { x: 420, y: 260 } })
  man(g, 420, 430, t, f, t * 1.5); g.fillStyle = '#000'; const X = 668 - ask * 14, k = 1.58; p.draw(g, X, FLOOR + 3, k); limb(g, [[X + 4, 366], [X - 32, 398 - ask * 30], [X - 46, 404 - ask * 66]], 13, 9)
  kiteIn(g, X - 48, lerp(424, 336, ask) + 4, 1.12, .2 - ask * .3 + Math.sin(t * 1.9) * .04, t)
  ink(g, box(0, 0, PW, PH), eve * .22)
}

/* ------------------------------------------------------------------ 4. a bridge in spring, from behind */
const FAR = { x: 424, y: 300 }                                    // where the bridge ends
const springBack = once(() => {
  const L = sheet(14); L.sheet(box(-5, -5, 810, 310), .05); for (let i = 0; i < 15; i++) { const a = PI + .12 + i / 14 * (PI - .24); L.sheet([[FAR.x + Math.cos(a) * 90, FAR.y - 40 + Math.sin(a) * 70], [FAR.x + Math.cos(a - .05) * 900, FAR.y - 40 + Math.sin(a - .05) * 900], [FAR.x + Math.cos(a + .05) * 900, FAR.y - 40 + Math.sin(a + .05) * 900]], .07) }
  L.sheet([[-5, 262], [120, 214], [240, 250], [330, 236], [430, 268], [540, 226], [660, 252], [805, 200], [805, 330], [-5, 330]], .2); L.sheet([[-5, 296], [160, 268], [330, 296], [520, 290], [660, 272], [805, 286], [805, 330], [-5, 330]], .26)
  L.sheet(box(-5, 318, 810, 290), .4); for (let i = 0; i < 34; i++) { const y = 332 + i * i * .23, x = L.r() * 800, w = 20 + i * 3; L.slit([[x, y], [x + w, y + 1]], 3, 2, .7) }                              // water
  L.strip(SKIT.bez([FAR.x, 316], [FAR.x + 30, 300], [FAR.x - 30, 288], [FAR.x + 6, 268], 8), 16, 4, .0001); L.slit(SKIT.bez([FAR.x, 316], [FAR.x + 34, 302], [FAR.x - 26, 288], [FAR.x + 10, 262], 8), 20, 4, .9)            // the road goes on
  const B = [[FAR.x - 34, 312], [FAR.x + 34, 312], [650, 610], [150, 610]]; L.cut(B, 1); L.sheet(B, .16); for (let i = 0; i < 15; i++) { const k = (i / 15) ** 2.1, y = lerp(314, 606, k), l = lerp(B[0][0], B[3][0], (y - 312) / 298), r = lerp(B[1][0], B[2][0], (y - 312) / 298); L.strip([[l, y], [r, y]], 2 + k * 5, 2 + k * 5, .6) }
  for (const s of [-1, 1]) { const at = k => { const y = lerp(312, 610, k), x = s < 0 ? lerp(B[0][0], B[3][0], k) : lerp(B[1][0], B[2][0], k); return [x, y, 26 + k * 150] }, rail = []; for (let i = 0; i <= 7; i++) { const k = (i / 7) ** 1.9, [x, y, h] = at(k); L.strip([[x, y + 3], [x, y - h]], 4 + k * 13, 4 + k * 13, 1); L.sheet(SKIT.arc(x, y - h - 3 - k * 5, 4 + k * 10, 4 + k * 10, 0, TAU, 10), 1); rail.push([x, y - h * .86]) } for (const q of [0, 1]) L.strip(rail.map(([x, y], i) => [x, y + (at((i / 7) ** 1.9)[2]) * .4 * q]), 3, 13, 1) }
  // two trees in blossom that lean towards each other
  for (const [x, y, h, lean, d] of [[-14, 470, 500, .34, 1], [812, 450, 450, -.3, -1]]) { const tips = SKIT.tree(L, x, y, h, .95, { lean, bare: 1, depth: 3 }); for (const [a, b] of tips) for (let i = 0; i < 9; i++) { const u = a + (L.r() - .5) * 90, v = b + (L.r() - .5) * 76, R = 6 + L.r() * 7; L.cut(SKIT.star(u, v, R + 3, R * .7, 5, L.r() * 3), 1, .1); L.lace([SKIT.star(u, v, R, R * .5, 5, L.r() * 3), SKIT.arc(u, v, 2.4, 2.4, 0, TAU, 5)], .92, .1) } for (let i = 0; i < 16; i++) SKIT.tuft(L, x + d * (10 + i * 13), 470 + i * 6, 34, .9, 5) }
  return L.done()
})
// she, from behind. 185 high, feet at 0,0
function fromBehind(g, x, y, s, step, o = {}) {
  const W = (P, w = 3, a = .9) => band(g, P, w / s * 1.2, w / s * 1.2, a, '#fff'), c = Math.sin(step * TAU), b = Math.abs(Math.cos(step * TAU)) * 2.4, sw = c * 2.2; g.save(); g.translate(x, y - b * s); g.scale(s, s)
  for (const k of [-1, 1]) { const u = Math.max(0, k * c) * 9; ink(g, [[k * 9 - 6, -40], [k * 9 + 6, -40], [k * 9 + 6, -3 + b - u], [k * 9 + 8, b - u], [k * 9 - 8, b - u], [k * 9 - 6, -3 + b - u]]) }
  ink(g, [[-13, -100], [13, -100], [24, -62], [33 + sw, -24], [24 + sw, -20], [15 + sw, -25], [5 + sw, -19], [-6 + sw, -25], [-16 + sw, -19], [-32 + sw, -25], [-24, -62]]); W([[0, -96], [-3 + sw * .5, -60], [-5 + sw, -28]]); W([[11, -92], [16 + sw * .5, -58], [17 + sw, -30]], 2.4, .6); W([[-11, -92], [-17 + sw * .5, -58], [-18 + sw, -28]], 2.4, .6)   // skirt
  limb(g, [[17, -124], [24, -98], [25, -76]], 10, 7); const v = c * 5; limb(g, [[-17, -124], [-24, -100], [-25 - v * .5, -78 + v * .4]], 10, 7)
  g.save(); g.translate(26, -74); g.rotate(c * .05); ink(g, [[-17, 6], [17, 6], [18, 40], [-18, 40]]); band(g, [[-7, 7], [-6, 0], [6, 0], [7, 7]], 3.4, 3.4); band(g, [[-11, 8], [-11, 39]], 2.6, 2.6, .9, '#fff'); band(g, [[11, 8], [11, 39]], 2.6, 2.6, .9, '#fff'); g.restore()                                   // the suitcase
  ink(g, [[-9, -141], [9, -141], [22, -124], [31, -99], [22, -103], [12, -97], [1, -102], [-10, -97], [-21, -103], [-31, -98], [-22, -124]]); W([[-22, -110], [-8, -106], [8, -106], [22, -110]], 2.6)                            // cape
  g.save(); g.translate(0, -140); g.rotate((o.turn || 0) * -.1 + c * .02); const k = o.turn || 0; ink(g, [[-4, 4], [-4, -8], [-13, -14], [-14, -28], [-6, -36], [6, -36], [14, -28], [13, -14], [4, -8], [4, 4]]); if (k > .05) ink(g, [[-10, -26], [-14 - 7 * k, -19], [-10, -12]]); ink(g, SKIT.arc(1 + k * 4, -13, 9, 8, 0, TAU, 12)); band(g, SKIT.arc(1 + k * 4, -13, 8, 7, .3, 2.9, 9), 2.2 / s * 1.2, 2.2 / s * 1.2, .8, '#fff')   // knot of hair
  ink(g, [[-26, -31], [-24, -35], [-13, -37], [-12, -50], [12, -50], [13, -37], [24, -35], [26, -31], [10, -28], [-10, -28]]); W([[-12, -39], [12, -39]], 3); g.restore(); g.restore()
}
function petals(g, t, n, a = 1, w = PW, x0 = 0) { g.fillStyle = '#000'; g.globalAlpha = a; g.beginPath(); for (let i = 0; i < n; i++) { const k = hash(i * 3 + 1), y = (hash(i) * 700 + t * (34 + 40 * k)) % 660 - 30, x = x0 + (hash(i + 40) * w + t * 26 * k + Math.sin(t * 1.3 + i) * 26 + 40) % w, r = t * 2 + i, c = Math.cos(r) * 7, s = Math.sin(r) * 4; g.moveTo(x - c, y - s); g.lineTo(x + s, y - c * .5); g.lineTo(x + c, y + s); g.lineTo(x - s, y + c * .5); g.closePath() } g.fill(); g.globalAlpha = 1 }
function spring(g, t) {
  put(g, springBack()); const go = clamp(t / 7.6), stop = smooth(4.3, 4.7, t) * (1 - smooth(5.9, 6.3, t)), q = (t < 4.5 ? t : t < 6.1 ? 4.5 : t - 1.6) / 6.6, k = clamp(q), z = 1 / (1 + k * 3.4), y = lerp(FAR.y + 10, 578, (z - .227) / .773), s = 2.05 * z
  const a = 1 - smooth(.94, 1, k); if (a > 0) { g.globalAlpha = a; fromBehind(g, lerp(FAR.x, 404, (z - .227) / .773), y, s, stop > .5 ? .25 : t * 1.05, { turn: stop }) } petals(g, t + 9, 26)
}

/* ------------------------------------------------------------------ 5. the same table, that evening */
const nightRoom = once(() => { const L = sheet(15), g = L.g; g.save(); g.translate(400, 372); g.scale(1.5, 1.5); g.translate(-222, -TOP + 44); room(L, true); L.sheet(box(380, TOP, 58, 20), 1, .5); g.restore(); kiteIn(g, 706, 520, 1.25, .34, 0); return L.done() })
const NX = u => 400 + (u - 222) * 1.5, NY = v => 372 + (v - TOP + 44) * 1.5
function arch(g, x0, x1, y, drop, side) {                          // half of a paper bridge, hangs on its bank
  const d = side < 0 ? 1 : -1, w = x1 - x0; g.save(); g.translate(side < 0 ? x0 : x1, y); g.rotate(drop * d * .5); const P = [[0, 0], [d * w, -14], [d * w, 0]]; for (let i = 0; i <= 8; i++) { const a = i / 8 * PI / 2; P.push([d * (w - Math.sin(a) * w * .86), 34 - Math.cos(a) * 26]) } P.push([0, 44]); ink(g, P); band(g, [[d * 4, -30], [d * w, -46]], 6, 6); for (let i = 0; i < 4; i++) { const u = d * (8 + i * (w - 12) / 3), v = -14 * Math.abs(u) / w; limb(g, [[u, v], [u, v - 32]], 6, 6) } band(g, [[d * 10, 9], [d * (w - 6), -3]], 3.4, 3.4, .9, '#fff'); g.restore()
}
function evening(g, t) {
  put(g, nightRoom()); const y = NY(TOP), cut = smooth(3.0, 3.25, t), a0 = 206, a1 = 482, mid = 344, near = smooth(1.2, 2.3, t) * (1 - smooth(4.6, 6.0, t)), fl = .06 * Math.sin(t * 13) * Math.sin(t * 5.1)
  // two banks out of houses, and between them the bridge
  for (const [x, w, h, r] of [[112, 56, 96, 46], [50, 60, 74, 40], [482, 58, 84, 48]]) { ink(g, [[x, y], [x, y - h], [x - 6, y - h], [x + w / 2, y - h - r], [x + w + 6, y - h], [x + w, y - h], [x + w, y]]); for (const u of [.16, .58]) ink(g, box(x + w * u, y - h + 14, w * .26, 18), 1, '#fff') }
  ink(g, [[168, y], [168, y - 50], [a0, y - 50], [a0, y]]); ink(g, [[a1, y], [a1, y - 50], [500, y - 50], [500, y]]); const fall = cut * (1 + .1 * Math.sin((t - 3) * 16) * Math.exp(-Math.max(0, t - 3) * 3)); arch(g, a0, mid, y - 50, fall, -1); arch(g, mid, a1, y - 50, fall, 1)
  const p = person('stay', 'tilly', { mode: t > 3.1 && t < 4.4 ? 'cower' : t > 5.2 ? 'lookup' : 'idle', facing: 1, look: { x: 420, y: y - 140 } }); g.fillStyle = '#000'; p.draw(g, 186, y - 50, .86)                 // the paper one stays
  // the scissors come over the bridge and go away again. We see a sleeve, nothing else
  const sx = lerp(646, mid + 4, near), sy = lerp(y - 12, y - 118, near), rot = lerp(PI, PI / 2, near), open = near > .05 ? lerp(.1, .5, smooth(1.9, 2.6, t) * (1 - smooth(2.9, 3.05, t))) : .34
  if (near > .02) { const e = [sx + lerp(120, 26, near), sy - lerp(60, 90, near)]; limb(g, [[sx + lerp(300, 330, near), sy - 330], [sx + lerp(230, 176, near), sy - 210], e], 74, 40); limb(g, [e, [sx, sy - 44]], 38, 26); band(g, [[e[0] + 6, e[1] - 34], [e[0] + 36, e[1] + 4]], 6, 6, .9, '#fff') }
  g.save(); g.translate(sx, sy); g.rotate(rot); for (const k of [-1, 1]) { g.save(); g.rotate(k * open * .5); ink(g, [[-6, -k * 7], [6, k * 8], [96, k * 1], [98, -k * 1], [10, -k * 5]]); limb(g, [[0, 0], [-34, k * 9]], 9, 8); g.lineWidth = 9; g.strokeStyle = '#000'; g.beginPath(); g.ellipse(-52, k * 16, 20, 14, 0, 0, TAU); g.stroke(); g.restore() } ink(g, SKIT.arc(0, 0, 4, 4, 0, TAU, 8), 1, '#fff'); g.restore()
  ink(g, box(0, 0, PW, PH), .05 + fl)
}

/* ------------------------------------------------------------------ the whole strip in one take */
const RUN = { w: 3300, a: 372, b: 3010 }                          // where she stands as a child, and as a woman
const runBack = once(() => {
  const L = sheet(16, RUN.w, PH, .14, .5), S = L.S, y = FLOOR; S.main = null
  const snow = (x0, x1) => { const P = [[x0, y + 6]]; for (let x = x0; x <= x1; x += 26) P.push([x, y - 9 - Math.sin(x * .021) * 7 - L.r() * 4]); P.push([x1, y + 6]); L.cut(P, 1) }
  // the cinema at the far left, cut open
  L.sheet(box(-5, -5, 720, FLOOR + 5), .6, .3); L.sheet(box(18, 84, 214, 318), .8); L.cut(box(34, 100, 182, 284), 1); for (let i = 0; i < 6; i++) L.sheet(SKIT.arc(36 + i * 36, 84, 18, 24, 0, PI, 7), .9)
  { const q = L.g.createLinearGradient(610, 0, 216, 0); q.addColorStop(0, 'rgba(0,0,0,1)'); q.addColorStop(1, 'rgba(0,0,0,.42)'); L.g.save(); L.g.globalCompositeOperation = 'destination-out'; L.g.fillStyle = q; SKIT.poly(L.g, [[604, 250], [604, 264], [216, 384], [216, 100]]); L.g.fill(); L.g.restore() }
  L.sheet([[600, 226], [654, 220], [660, 292], [600, 288]], 1); L.sheet([[588, 244], [602, 240], [602, 274], [588, 270]], 1); for (const [u, v] of [[622, 196], [658, 208]]) { L.lace([SKIT.arc(u, v, 26, 26, 0, TAU, 18), SKIT.arc(u - 9, v, 7, 7, 0, TAU, 8), SKIT.arc(u + 9, v, 7, 7, 0, TAU, 8)], 1) } for (const u of [604, 632, 656]) L.strip([[632, 290], [u, y]], 8, 6, 1)
  L.sheet([[700, -5], [752, -5], [752, y], [700, y]], .95); L.cut(SKIT.arc(726, y - 30, 14, 60, PI, TAU, 8).concat([[740, y], [712, y]]), .8)
  // autumn, winter, spring, summer, winter: one street
  { const q = L.g.createLinearGradient(752, 0, 2700, 0); for (const [x, k] of [[752, .22], [1110, .22], [1230, .4], [1590, .4], [1700, .08], [2060, .03], [2380, .03], [2470, .34], [2640, .34], [2700, .06]]) q.addColorStop((x - 752) / 1948, `rgba(0,0,0,${k})`); L.g.fillStyle = q; L.g.fillRect(752, -5, 1948, FLOOR + 5); L.g.fillStyle = '#000' }
  const H = (x, w, h, o = {}) => SKIT.house(L, S, { x, w, h, base: y + 2, a: .56, roof: 'gable', rh: w * .62, eave: 16, tiled: 1, wins: [[.28, h * .48, 40, 54, { kind: 'cross' }], [.72, h * .48, 40, 54, { kind: 'cross' }]], ...o })
  H(772, 176, 210, { lean: -8 }); H(1290, 170, 236, { lean: 8 }); H(1720, 180, 196, { roof: 'step', rh: 120 }); H(2140, 168, 220, { lean: -6 }); H(2480, 150, 190, { lean: 6 })
  for (const [x, w, h] of [[1290, 170, 236], [2480, 150, 190]]) L.cut([[x - 24, y - h + 8], [x + w / 2, y - h - w * .62 - 16], [x + w + 26, y - h + 8], [x + w + 8, y - h - 6], [x + w / 2, y - h - w * .62 + 14], [x - 4, y - h - 6]], 1)
  { const t = SKIT.tree(L, 1070, y, 380, .9, { bare: 1 }); for (const [a, b] of t) for (let i = 0; i < 2; i++) L.sheet(SKIT.drop(a + (L.r() - .5) * 40, b + (L.r() - .5) * 40, L.r() * 6, 22, 11), .9) }
  { const t = SKIT.tree(L, 1540, y, 360, .9, { bare: 1 }); for (const [a, b] of t) L.cut(SKIT.arc(a, b - 10, 20, 9, PI, TAU, 7), 1) } snow(1200, 1640)
  { const x = 1230; for (const [v, r] of [[-26, 34], [-78, 26], [-118, 18]]) { L.cut(SKIT.arc(x, y + v, r + 4, r + 4), 1); L.lace([SKIT.arc(x, y + v, r + 4, r + 4), SKIT.arc(x, y + v, r, r)], .8) } L.sheet(shift(SKIT.FIG.hat[0], x, y - 132, 1.5), 1); L.strip([[x + 4, y - 118], [x + 34, y - 112]], 8, 2, 1); for (const s of [-1, 1]) L.strip([[x + s * 22, y - 82], [x + s * 62, y - 104]], 4, 2, 1) }
  { const t = SKIT.tree(L, 1960, y, 380, .9, { bare: 1 }); for (const [a, b] of t) for (let i = 0; i < 6; i++) { const u = a + (L.r() - .5) * 76, v = b + (L.r() - .5) * 66, R = 8 + L.r() * 6; L.cut(SKIT.star(u, v, R + 3, R * .7, 5, i), 1, .1); L.lace([SKIT.star(u, v, R, R * .5, 5, i), SKIT.arc(u, v, 2.6, 2.6, 0, TAU, 5)], .9, .1) } }
  SKIT.tree(L, 2380, y, 390, .8); L.cut(SKIT.arc(2090, 96, 46, 46, 0, TAU, 24), 1); L.lace([SKIT.arc(2090, 96, 46, 46, 0, TAU, 24), SKIT.arc(2090, 96, 41, 41, 0, TAU, 24)], .5); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; L.strip([[2090 + Math.cos(a) * 58, 96 + Math.sin(a) * 58], [2090 + Math.cos(a) * 78, 96 + Math.sin(a) * 78]], 6, 2, .5) } snow(2430, 2660)
  for (const x of [980, 1680, 2660]) SKIT.lamppost(L, S, x, y, 220, 1)
  // the ground, and where it ends
  L.sheet([[-5, y], [2720, y], [2712, y + 40], [2726, 610], [-5, 610]], .96, .4); for (let x = 760; x < 2700; x += 62) L.slit(SKIT.arc(x, y + 22, 24, 9, PI * 1.05, PI * 1.95, 6), 3.4, 1.4, .5); L.sheet(box(2700, y + 60, 620, 60), .5); for (let i = 0; i < 9; i++) L.slit([[2730 + i * 62, y + 74 + (i % 3) * 9], [2780 + i * 62, y + 74 + (i % 3) * 9]], 3, 3, .8)
  L.sheet(box(2700, -5, 620, 520), .06); L.sheet([[2700, 420], [2840, 350], [2980, 390], [3140, 330], [3310, 380], [3310, 520], [2700, 520]], .2)
  { const P = [], n = 24; for (let i = 0; i <= n; i++) P.push([2696 + i * 640 / n, y + 2]); L.sheet([[2690, y - 1], [3310, y - 1], [3310, y + 16], [2690, y + 16]], 1); for (let k = 0; k < 3; k++) { const x = 2716 + k * 206; L.lace([[[x, y + 14], [x + 206, y + 14], [x + 206, y + 96], [x + 190, y + 96], ...SKIT.arc(x + 103, y + 96, 86, 62, 0, -PI, 14), [x + 0, y + 96]]], 1) } for (let i = 0; i < 13; i++) L.strip([[2706 + i * 50, y], [2706 + i * 50, y - 66]], 6, 6, 1); L.strip([[2696, y - 64], [3310, y - 64]], 7, 7, 1); L.strip([[2696, y - 34], [3310, y - 34]], 4, 4, 1) }
  { const t = SKIT.tree(L, 3270, y + 4, 420, .92, { bare: 1, lean: -.16 }); for (const [a, b] of t) for (let i = 0; i < 6; i++) { const u = a + (L.r() - .5) * 80, v = b + (L.r() - .5) * 70, R = 8 + L.r() * 6; L.cut(SKIT.star(u, v, R + 3, R * .7, 5, i), 1, .1); L.lace([SKIT.star(u, v, R, R * .5, 5, i), SKIT.arc(u, v, 2.6, 2.6, 0, TAU, 5)], .9, .1) } }
  return L.done()
})
export const ageAt = u => 7 + Math.round(12 * smooth(.1, .8, u))
// key: every picture on the film has its own walker, so that none of them stumbles
export function run(g, u, t = 0, key = 'run') {
  u = clamp(u); const X = lerp(RUN.a, RUN.b, smooth(0, .02, u) * .02 + u * .98), cam = clamp(X + 30, 400, RUN.w - 400), B = runBack(), age = ageAt(u), k = 1.72, home = u < .025
  g.drawImage(B.c, (cam - 400) * B.res, 0, PW * B.res, PH * B.res, 0, 0, PW, PH); g.save(); g.translate(400 - cam, 0); g.fillStyle = '#000'
  // the weather of the years
  const fall = (x0, x1, fn) => { if (cam + 400 < x0 || cam - 400 > x1) return; g.save(); g.beginPath(); g.rect(x0, -5, x1 - x0, FLOOR); g.clip(); fn(); g.restore(); g.globalAlpha = 1; g.fillStyle = '#000' }
  const flakes = (x0, x1) => fall(x0, x1, () => { g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 46; i++) { const x = x0 + (hash(i * 5) * (x1 - x0) + Math.sin(t + i) * 22 + t * 9) % (x1 - x0), y = (hash(i * 5 + 2) * 540 + t * (50 + 46 * hash(i))) % 540, r = 3.4 + hash(i + 9) * 4; g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU) } g.fill() })
  flakes(1180, 1640); flakes(2420, 2700); fall(752, 1180, () => { for (let i = 0; i < 9; i++) { const x = 800 + hash(i) * 360 - (t * 30 + i * 40) % 90, y = (hash(i + 3) * 520 + t * (60 + 30 * hash(i))) % 520; ink(g, SKIT.drop(x, y, t * 2 + i, 22, 11), .9) } }); if (cam + 400 > 2720) fall(2720, 3300, () => petals(g, t, 22, 1, 560, 2720)); if (cam + 400 > 1660 && cam < 2500) fall(1820, 2100, () => petals(g, t, 9, 1, 280, 1820))
  if (home) { const w = Math.sin(t * 2.2) * .05; g.save(); g.beginPath(); g.rect(34, 100, 182, 284); g.clip(); g.globalAlpha = .92; handAt(g, 122 + w * 80, 262, .56, w, 1, 3); g.globalAlpha = 1; g.restore(); g.globalAlpha = .4; ink(g, [[X + 14, 232], [X + 14, 296], [216, 350], [216, 170]], .34) }
  const p = person(key, tillyAt(age), { mode: home ? 'lookup' : 'walk', facing: home ? -1 : 1, speed: home ? 0 : 60, hold: age > 17 ? 'suitcase' : null, look: home ? { x: 100, y: 200 } : null }, 1e-4); p.phase = ((X / (p._st || 60) / k) % 1 + 1) % 1; p.update(1 / FILM_FPS * .5); g.fillStyle = '#000'
  if (home) { limb(g, [[X - 4, 366], [X + 16, 322], [X + 12, 288]], 16, 11); g.save(); g.beginPath(); g.rect(X - 60, 160, 140, 134); g.clip(); handAt(g, X + 10, 262, .3, Math.sin(t * 2.2) * .05); g.restore() } p.draw(g, X, FLOOR + 3, k); g.restore()
}

export const FILMS = { 1: hall, 2: card, 3: wait, 4: spring, 5: evening }
export const LONG = { 1: 7.4, 2: 6.6, 3: 8.4, 4: 8, 5: 8 }           // seconds until everything in it has happened
// everything that is painted once, in pieces, so that nothing jerks under a title card
export function * warm() { for (const f of [hallBack, cardBack, dayRoom, springBack, nightRoom, runBack]) { f(); yield } const c = canvas(8, 8).getContext('2d'); for (const n in FILMS) { FILMS[n](c, 1); yield } for (let a = 0; a <= 1; a += 1 / 12) { run(c, a); yield } }
export function forget() { for (const f of lay) f.drop(); cast.clear() }

/* ------------------------------------------------------------------ a piece of film: 200 x 164, torn on both sides, and the neighbour has the same tear */
export const W = 200, H = 164, FW = 172, FH_ = 129, FULL = GATE.w / FW
const edge = k => { const o = []; for (let i = 0; i <= 8; i++) o.push([(i % 2 ? 1 : -1) * (3 + 6 * hash(k * 17 + i)), -H / 2 + i * H / 8]); return o }
const outline = once(() => [0, 1, 2, 3, 4, 5].map(n => { const q = new Path2D(), l = edge(n - 1), r = edge(n), P = [...l.map(([a, b]) => [a - W / 2 + 6, b]), ...r.reverse().map(([a, b]) => [a + W / 2 - 6, b])]; P.forEach(([a, b], i) => i ? q.lineTo(a, b) : q.moveTo(a, b)); q.closePath(); for (const y of [-1, 1]) for (let i = -4; i <= 4; i++) q.rect(i * 21 - 5, y * 73.5 - 4.5, 10, 9); return q }))
const hole = new Path2D(); { const { x, y, w, h } = GATE, l = x - w / 2, r = x + w / 2, t = y - h / 2, b = y + h / 2; for (const [i, p] of [[l + 9, t], [r - 9, t], [r, t + 9], [r, b - 9], [r - 9, b], [l + 9, b], [l, b - 9], [l, t + 9]].entries()) i ? hole.lineTo(...p) : hole.moveTo(...p); hole.closePath() }

// The machine, its window, the pieces, and at the end the loop of film on the hand of the player. Everything moves in tick(), the reel only says what comes next.
export class Strip {
  constructor(d) {
    const w = d.w; this.d = d; this.w = w; this.x = GATE.x; this.y = GATE.y; this.placed = []; this.next = 1; this.open = false; this.on = { placed: null, wrong: null, slip: null, early: null, turn: null }; this.pieces = {}; this.acc = 0; this.n = 0
    this.show = null; this.c = canvas(PW * RES, PH * RES); this.g = this.c.getContext('2d'); this.jit = 0; this.u = 1; this.hang = null; this.bits = []; this.feed = 0; this.line = 0; this.tries = 0; this.wait = null; this.touch = 0; this.age = 0
    w.layers.push(this.back = { z: 'back', live: false, tick: (dt, film) => this.tick(dt, film), draw: ctx => this.drawBack(ctx), floor: (x, y, up, who) => this.floor(x, who) }, this.front = { z: 'front', draw: ctx => this.drawFront(ctx), dispose: forget })
    w.on.grab = b => { if (b.reel) this.taken(b) }; w.on.drop = b => { if (b.reel) this.dropped(b) }
  }
  // ---- the window. what: 'run' (the strip in one take, at u), 'film' (piece n), 'blank', or null = dark
  look(what, n = 0) { this.show = what ? { what, n, t: 0 } : null; this.paint(0) }
  paint(dt) {
    const S = this.show, g = this.g; if (!S) return; S.t += dt; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = '#fff'; g.fillRect(0, 0, this.c.width, this.c.height); if (S.what === 'blank') return
    g.setTransform(RES, 0, 0, RES, 0, 0); g.fillStyle = '#000'; if (S.what === 'run') run(g, this.u, S.t, 'gate'); else FILMS[S.n](g, S.t); g.globalAlpha = 1
  }
  drawBack(ctx) {
    const S = this.show; if (this.line > .01) this.drawLine(ctx); if (!S) return; const { x, y, w, h } = GATE, k = clamp(this.w.set.state.gate), j = this.jit; ctx.save(); ctx.clip(hole); ctx.globalAlpha = 1; ctx.fillStyle = '#1c1c1c'; ctx.fillRect(x - w / 2, y - h / 2, w, h); ctx.globalAlpha = k
    const oy = j ? Math.sin(this.n * 2.7) * 9 * j : 0, ox = j ? (hash(this.n) - .5) * 5 * j : 0; ctx.drawImage(this.c, x - w / 2 + ox, y - h / 2 + oy, w, h); if (j > .05) { ctx.globalAlpha = 1; ctx.fillStyle = '#000'; const b = y + (oy > 0 ? -h / 2 + oy - 10 : h / 2 + oy); ctx.fillRect(x - w / 2, b, w, 10) } ctx.restore(); ctx.globalAlpha = 1; ctx.fillStyle = '#000'
  }
  // a thread with two pegs, left of the machine
  drawLine(ctx) { ctx.save(); ctx.globalAlpha = .92 * this.line; ctx.strokeStyle = ctx.fillStyle = '#000'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-20, 296); ctx.quadraticCurveTo(170, 336, 352, 300); ctx.stroke(); ctx.restore() }

  // ---- the pieces
  piece(n, home, from = null) {
    const S = this, c = canvas(FW * 2, FH_ * 2), q = c.getContext('2d'), b = this.w.put('piece', from?.x ?? home.x, from?.y ?? home.y, { n, reel: true, r: 92, grav: 0, home, k: 1, alpha: 1, lit: .66, c, q, clock: n * 1.7, fly: null, slip: 0, cat: null, step(dt) { S.stepPiece(this, dt) }, draw(ctx) { S.drawPiece(ctx, this) } })
    b.at = 'home'; this.pieces[n] = b; this.paintPiece(b, 0); return b
  }
  paintPiece(b, dt) { b.clock += dt; const g = b.q, t = b.wave ? 1.2 + (b.clock % 3) : b.clock % (LONG[b.n] + 1.5); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = '#fff'; g.fillRect(0, 0, b.c.width, b.c.height); const k = b.c.width / PW; g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = '#000'; FILMS[b.n](g, t); g.globalAlpha = 1 }
  drawPiece(ctx, b) {
    if (!b.live || b.alpha <= 0) return; ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.rot); ctx.scale(b.k, b.k); ctx.globalAlpha = b.alpha; ctx.fillStyle = '#d8d8d8'; ctx.fillRect(-W / 2 + 8, -H / 2 + 3, W - 16, H - 6); ctx.fillStyle = '#000'; ctx.fill(outline()[b.n], 'evenodd'); ctx.fillRect(-FW / 2 - 1, -FH_ / 2 - 1, FW + 2, FH_ + 2)
    ctx.globalAlpha = b.alpha * b.lit; ctx.drawImage(b.c, -FW / 2, -FH_ / 2, FW, FH_); ctx.restore(); ctx.globalAlpha = 1
    if (b.at === 'home' && b.home.peg && b.state !== 'held' && b.state !== 'carried') for (const u of [-62, 62]) drawProp(ctx, 'peg', b.x + u, b.y - H / 2 + 4, 1.9, { rot: u * .0006 })
  }
  fly(b, to, secs = .6, then = null, arc = 40) { b.fly = { x0: b.x, y0: b.y, r0: b.rot, k0: b.k, to, t: 0, secs, then, arc, spin: to.spin || 0 }; b.state = 'rest'; b.grab = false }
  stepPiece(b, dt) {
    const w = this.w, G = GATE; b.t += dt; if (b.fly) {
      const f = b.fly; f.t += dt; const q = clamp(f.t / f.secs), e = q * q * (3 - 2 * q); b.x = lerp(f.x0, f.to.x, e); b.y = lerp(f.y0, f.to.y, e) - Math.sin(q * PI) * f.arc; b.rot = lerp(f.r0, (f.to.rot || 0) + f.spin * TAU, e); b.k = lerp(f.k0, f.to.k ?? 1, e); if (q >= 1) { b.rot = f.to.rot || 0; b.fly = null; b.grab = true; f.then?.(b) } return
    }
    if (b.state === 'held' || b.state === 'carried') {
      const P = b.by ? b.by.h.pinch : w.hand.pinch, up = b.by ? b.by.h.over : false, z = b.by ? 1.12 : 1.34, k = w.toWorld(P.x, P.y); b.k = damp(b.k, z, 7, dt); b.lit = damp(b.lit, b.dim ? .4 : 1, 5, dt); b.cy = damp(b.cy || 0, (up ? 1 : -1) * (H / 2 - 12) * b.k, 12, dt)
      let x = k.x, y = k.y + b.cy; const dist = Math.hypot(x - G.x, y - G.y); this.over = dist; if (!b.by && this.open) { const m = .62 * smooth(320, 90, dist); x = lerp(x, G.x, m); y = lerp(y, G.y, m) }
      if (b.slip > 0) { b.slip -= dt; const a = b.slip < .3 ? b.slip / .3 : 1, vx = clamp((k.x - b.hx) * .1, -14, 14) * a, vy = clamp((k.y - b.hy) * .1, -9, 5) * a; b.x = b.home.x + vx + Math.sin(b.t * 60) * 1.4 * a; b.y = b.rest + vy; b.k = 1; b.cy = 0; if (b.slip <= 0) { if (w.held === b) w.held = null; b.state = 'rest'; b.x = b.home.x; b.y = b.rest; this.on.slip?.(b) } return }
      const ox = b.x, sh = b.by && b.by.firm && w.tug === b ? 2.6 : 0; b.x = damp(b.x, x, 26, dt); b.y = damp(b.y, y, 26, dt); b.vx = lerp(b.vx, (b.x - ox) / dt, .3); b.rot = damp(b.rot, clamp(-b.vx * .0004, -.3, .3) + (up ? Math.sin(b.t * 1.4) * .02 : 0), 9, dt) + (sh ? Math.sin(b.t * 71) * .006 : 0); if (sh) b.x += Math.sin(b.t * 63) * sh; return
    }
    b.k = damp(b.k, 1, 6, dt); b.lit = damp(b.lit, b.dim ? .4 : .7, 3, dt); b.cy = 0
    if (b.at === 'home') { b.rot = damp(b.rot, b.home.rot || 0, 5, dt); if (b.home.peg) b.rot += Math.sin(b.t * 1.1 + b.n) * .0009; return }
    // somebody let go of it: it sails down and stands on the table
    const end = GROUND - H / 2 - 1; if (b.y < end) { b.vy = Math.min(420, (b.vy || 0) + 900 * dt); b.vx = damp(b.vx || 0, 0, 2.2, dt); b.y = Math.min(end, b.y + b.vy * dt); b.x = clamp(b.x + b.vx * dt * .5 + Math.sin(b.t * 5) * 34 * dt, 100, 1100); b.rot = Math.sin(b.t * 5) * .07; if (b.y >= end) { b.vy = b.vx = 0; w.sound?.event('piece', { pan: w.pan(b.x), gain: .5 }) } } else b.rot = damp(b.rot, 0, 10, dt)
    if (Math.abs(b.x - G.x) < 150) b.x = damp(b.x, G.x + (b.x < G.x ? -150 : 150), 5, dt); b.rest = b.y
  }
  top(b) { return b.y - H / 2 * b.k }
  floor(x, who) { if (who?.id === 'cat' && who.can && Math.abs(x - 268) < 118) return GROUND - 53; const b = who?.id === 'cat' && who.on; return b && b.live && (b.state === 'rest' || b.slip > 0) && !b.fly && Math.abs(x - (b.slip > 0 ? b.home.x : b.x)) < W / 2 - 4 ? (b.slip > 0 ? b.rest : b.y) - H / 2 : null }
  taken(b) { this.tries++; b.loose = false; this.touch = 0; b.rest ??= b.y; const k = this.w.toWorld(this.w.hand.pinch.x, this.w.hand.pinch.y); if (b.cat) { b.slip = .75; b.hx = k.x; b.hy = k.y; this.on.early?.(b) } else { if (b.at === 'home' && b.home.peg) this.w.sound?.event('peg', { pan: -.5 }); b.at = 'free'; b.vx = b.vy = 0 } }
  reachOf() { return (this.d.by === 'mouse' ? 200 : 260) * (this.d.ease || 1) }
  near(b) { const p = this.w.hand.pinch, a = Math.hypot(b.x - GATE.x, b.y - GATE.y), c = Math.hypot(p.x - GATE.x, p.y - GATE.y); return Math.min(a, c) < this.reachOf() }
  dropped(b) { b.loose = false; if (b.slip > 0) { b.slip = 0; b.state = 'rest'; b.x = b.home.x; b.y = b.rest; this.on.slip?.(b); return } b.state = 'rest'; b.vy = 0; if (this.near(b)) this.offer(b) }
  // into the window. While he is still telling the last one it waits under it
  offer(b) { if (!this.open) { this.wait = b; b.at = 'wait'; this.fly(b, { x: GATE.x, y: 520, k: .8 }, .4, () => { b.at = 'wait' }, 0); return } this.wait = null; const right = b.n === this.next; this.open = false; this.w.sound?.event('piece', { gain: .8 }); this.fly(b, { x: GATE.x, y: GATE.y, k: FULL }, .42, () => right ? this.set(b) : this.wrong(b), 0) }
  set(b) { b.live = false; delete this.pieces[b.n]; this.placed.push(b.n); this.next = b.n + 1; this.look('film', b.n); this.jit = 1; this.w.set.state.run = .5; this.w.sound?.event('snap', { gain: .7 }); this.w.sound?.event('gate', { gain: .9 }); this.on.placed?.(b.n) }
  wrong(b) { const old = this.show; b.alpha = 0; this.look('film', b.n); this.show.t = b.n === 4 ? .4 : .2; this.jit = 1.4; this.stut = true; this.w.sound?.event('jam', { gain: .5 }); this.back_ = { b, t: 1.15, old }; this.on.wrong?.(b.n) }
  auto(n) { const b = this.pieces[n]; if (!b) return; if (b.by) b.by.drop(true); if (this.w.held === b) this.w.held = null; b.state = 'rest'; this.open = true; this.offer(b) }

  // ---- the loop. hang = {k 0..1 how far it is out, x, y = where it is held}
  out() { const L = []; for (let i = 0; i < 24; i++) L.push(null); this.hang = { k: 0, x: 600, y: 500, thumbs: canvas(24 * 108, 81), done: 0, to: 1, vu: 0, by: null, turned: 0, last: -1 }; this.look('run'); this.w.sound?.event('piece') }
  // u follows whoever holds it: 600 px of the hand are the whole film
  tick(dt, film) {
    this.age += dt; const w = this.w, H1 = w.hand, st = w.set.state; for (const b of Object.values(this.pieces)) if (!b.live) delete this.pieces[b.n]
    // a hand that only touches: the camera has a piece after .4 s, a mouse after ten seconds without a pinch
    const d = this.d, may = this.loose && (d.by === 'real' || this.age - (this.idle ?? this.age) > 10); if (may && !w.held && !w.tug && H1.solid && H1.present > .8 && ['open', 'flat', 'point'].includes(H1.pose)) { let q = null, bd = 74; for (const b of Object.values(this.pieces)) if (b.grab && !b.fly && b.at !== 'wait') { const m = Math.min(Math.hypot(H1.pinch.x - b.x, H1.pinch.y - b.y), Math.hypot(H1.tip.x - b.x, H1.tip.y - b.y)); if (m < bd) { bd = m; q = b } }
      this.touch = q && q === this.tq ? this.touch + dt : 0; this.tq = q; if (q && this.touch > (q.cool > 0 ? 1.4 : .4)) { this.touch = 0; if (q.by?.firm) { q.loose = true; w.tug = q; w.on.tug?.(q) } else { w.held = q; q.state = 'held'; w.sound?.event('grab', { pan: w.pan(q.x) }); this.taken(q); q.loose = true } } }
    for (const b of Object.values(this.pieces)) b.cool = Math.max(0, (b.cool || 0) - dt)
    const b = w.held; if (b?.reel && (b.loose || d.by === 'real' && H1.grip < .25)) { if (H1.present < .4 || !H1.solid) { w.held = null; this.dropped(b) } else if (b.slip <= 0 && Math.hypot(b.x - GATE.x, b.y - GATE.y) < this.reachOf() * .62) { b.cool = 2; w.held = null; this.dropped(b) } }
    if (this.wait && this.open && !this.wait.fly) { const q = this.wait; this.offer(q) }
    const B = this.back_; if (B && (B.t -= dt) <= 0) { this.back_ = null; this.stut = false; this.show = B.old; this.paint(0); w.sound?.event('letterfall', { gain: .8 }); B.b.alpha = 1; B.b.x = GATE.x; B.b.y = GATE.y; B.b.k = FULL; const h = B.b.home, side = h.x < 600 ? -1 : 1; this.fly(B.b, { x: h.peg ? h.x : h.x, y: h.y, rot: h.rot || 0, spin: side }, .8, () => { B.b.at = 'home'; B.b.rest = h.y; w.sound?.event(h.peg ? 'peg' : 'piece', { pan: w.pan(h.x), gain: .5 }) }, 60); this.open = true }
    this.jit = damp(this.jit, this.stut ? 1.2 : 0, 5, dt); if (!film) return
    if (this.hang) this.tickLoop(film); for (const o of this.bits) { o.t += film; o.x += (o.vx + Math.sin(o.t * 3 + o.p) * 34) * film; o.y += o.vy * film } this.bits = this.bits.filter(o => o.t < o.life)
    this.acc += film; let n = 0; while (this.acc >= 1 / FILM_FPS) { this.acc -= 1 / FILM_FPS; n++ } if (!n) return; this.n++
    const s = Math.min(n, 3) / FILM_FPS; if (this.show && (this.show.what !== 'blank')) this.paint(s); const P = Object.values(this.pieces).filter(o => o.alpha > 0); if (P.length) { const o = w.held?.reel ? w.held : P[this.n % P.length]; this.paintPiece(o, o === w.held ? s : s * P.length) }
  }
  tickLoop(dt) {
    const h = this.hang, p = h.by?.(); h.k = clamp(h.k + dt * (h.to > h.k ? 1.1 : -1.4) * (Math.abs(h.to - h.k) > .001 ? 1 : 0)); if (p) { h.x = damp(h.x, p.x, 16, dt); h.y = damp(h.y, p.y, 16, dt) }
    if (h.done < 24) { const g = h.thumbs.getContext('2d'), i = h.done++; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#fff'; g.fillRect(i * 108, 0, 108, 81); g.save(); g.beginPath(); g.rect(i * 108, 0, 108, 81); g.clip(); g.translate(i * 108, 0); g.scale(108 / PW, 108 / PW); g.fillStyle = '#000'; run(g, i / 23, 2, 'thumb'); g.restore() }
    const u0 = this.u; if (h.want != null) this.u = damp(this.u, h.want, h.rate ?? 7, dt); const v = (this.u - u0) / dt; h.vu = lerp(h.vu, v, .3); h.turned += Math.abs(this.u - u0); this.w.set.state.run = clamp(v * 3, -1.6, 1.6); this.jit = Math.max(this.jit, clamp(Math.abs(v) * .5, 0, .22))
    const i = Math.round(clamp(this.u) * 40); if (i !== h.last && Math.abs(v) > .012) { if (h.last >= 0 && this.u <= 1) this.on.turn?.(i, v < 0, v); h.last = i }
    // what falls in the picture falls out of the window as well
    const a = clamp(this.u) * (RUN.b - RUN.a) + RUN.a, kind = a > 1230 && a < 1640 || a > 2440 && a < 2690 ? 'snow' : a > 1820 && a < 2080 || a > 2760 ? 'petal' : a > 800 && a < 1160 ? 'leaf' : null; if (kind && this.show?.what === 'run' && this.bits.length < 70 && hash(this.n * 7 + this.bits.length) < .55) this.bits.push({ kind, x: GATE.x + (hash(this.n * 3 + 1) - .5) * 300, y: GATE.y + 70 + hash(this.n) * 60, vx: (hash(this.n * 5) - .5) * 210, vy: 74 + 60 * hash(this.n * 11), t: 0, life: 5.2, p: hash(this.n * 13) * 6, r: 3 + 3 * hash(this.n * 17) })
  }
  path() {                                                    // from the left roller to the hand and up to the right roller
    const h = this.hang, k = smooth(0, 1, h.k), X = lerp(600, h.x, k), Y = lerp(470, h.y, k), A = [354, 344], B = [846, 344], P = []; const side = (a, b, n) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), len = Math.max(330, l * 1.09) * lerp(.7, 1, k), sag = .62 * Math.sqrt(Math.max(400, len * len - l * l)); const c = [(a[0] + b[0]) / 2 + (a[0] < b[0] ? -26 : 26) * k, (a[1] + b[1]) / 2 + sag]; for (let i = 0; i < n; i++) { const t = i / n, s = 1 - t; P.push([s * s * a[0] + 2 * s * t * c[0] + t * t * b[0], s * s * a[1] + 2 * s * t * c[1] + t * t * b[1]]) } }
    side(A, [X, Y], 22); const q = []; const m = P.length; side(B, [X, Y], 22); const R = P.splice(m).reverse(); P.push([X, Y], ...R); for (let r = 0; r < 3; r++) for (let i = 1; i < P.length - 1; i++) { P[i] = [(P[i - 1][0] + P[i][0] * 2 + P[i + 1][0]) / 4, (P[i - 1][1] + P[i][1] * 2 + P[i + 1][1]) / 4] } return P
  }
  drawFront(ctx) {
    for (const o of this.bits) { const a = smooth(0, .4, o.t) * (1 - smooth(o.life - 1, o.life, o.t)); ctx.globalAlpha = a; ctx.fillStyle = o.kind === 'snow' ? '#fff' : '#000'; ctx.beginPath(); if (o.kind === 'snow') ctx.arc(o.x, o.y, o.r * .9, 0, TAU); else { const c = Math.cos(o.t * 3 + o.p) * (o.kind === 'leaf' ? 11 : 6), s = Math.sin(o.t * 3 + o.p) * (o.kind === 'leaf' ? 7 : 4); ctx.moveTo(o.x - c, o.y - s); ctx.lineTo(o.x + s, o.y - c * .5); ctx.lineTo(o.x + c, o.y + s); ctx.lineTo(o.x - s, o.y + c * .5) } ctx.fill() } ctx.globalAlpha = 1; ctx.fillStyle = '#000'
    const h = this.hang; if (!h || h.k <= .01) return; const P = this.path(), T = 76, D = 96, wd = T + 4; ctx.save(); ctx.globalAlpha = smooth(0, .25, h.k); ctx.fillStyle = '#000'; SKIT.poly(ctx, SKIT.ribbon(P, wd, wd)); ctx.fill()
    ctx.clip(); let len = 0; const S = [0]; for (let i = 1; i < P.length; i++) S.push(len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const at = s => { let i = 1; while (i < S.length - 1 && S[i] < s) i++; const q = (s - S[i - 1]) / (S[i] - S[i - 1] || 1), a = P[i - 1], b = P[i]; return [lerp(a[0], b[0], q), lerp(a[1], b[1], q), Math.atan2(b[1] - a[1], b[0] - a[0])] }
    // the picture that lies on the hand is the one in the window. Before the first and after the last there is only light
    const f = this.u * 23, s0 = S[22]; ctx.fillStyle = '#fff'
    for (let n = Math.floor(f - (len - s0) / D) - 1; n <= f + s0 / D + 1; n++) { const s = s0 + (f - n) * D; if (s < -50 || s > len + 50) continue
      const [x, y, a] = at(s), c = Math.cos(a), q = Math.sin(a); ctx.save(); ctx.transform(c, q, -q, c, x, y); ctx.fillRect(-42, -27, 78, 54); if (n >= 0 && n < 24) ctx.drawImage(h.thumbs, n * 108, 0, 108, 81, -42, -29, 78, 58); ctx.restore()
      for (let j = 0; j < 6; j++) { const v = s + (j - 2.5) * D / 6; if (v < -4 || v > len + 4) continue; const [x, y, a] = at(v), c = Math.cos(a), q = Math.sin(a); ctx.save(); ctx.transform(c, q, -q, c, x, y); ctx.fillRect(-3.4, -T / 2 + .6, 6.8, 5.4); ctx.fillRect(-3.4, T / 2 - 6, 6.8, 5.4); ctx.restore() } }
    ctx.restore(); ctx.globalAlpha = 1; ctx.fillStyle = '#000'
  }
}
