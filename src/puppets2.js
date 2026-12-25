// The people and things of the second half, cut with the scissors of puppets.js: Tilly from eight to nineteen, Herr Amsel,
// and what is carried, hung up, pushed and read. puppets.js loads this file and calls partTwo() once, nothing is cut before somebody asks.
import { clamp, lerp, smooth, damp, hash, TAU } from './const.js'
import { tr } from './lang.js'

const { sin, cos, abs, max, min, PI, hypot, atan2, exp, round, floor, ceil } = Math
const EO = 'evenodd'
let K = null                                                    // the scissors (KIT in puppets.js)

/** Tilly in thirteen years, the living one first. */
export const AGES = ['tilly', 'tilly8', 'tilly9', 'tilly10', 'tilly11', 'tilly12', 'tilly13', 'tilly14', 'tilly15', 'tilly16', 'tilly17', 'tilly18', 'tilly19']
export const ageOf = id => id === 'tilly' ? 7 : id && id.startsWith('tilly') ? +id.slice(5) : 0
export const tillyAt = age => AGES[clamp(round(age), 7, 19) - 7]

/* ------------------------------------------------------------------ Tilly grows */
const P = str => str.trim().split(/\s+/).map(k => { const s = k.endsWith('s'), [x, y] = (s ? k.slice(0, -1) : k).split(',').map(Number); return [x, y, s] })
const mix = (a, b, u) => { const p = P(a), q = P(b); return p.map((k, i) => [lerp(k[0], q[i][0], u), lerp(k[1], q[i][1], u), k[2]]) }
// hip, thigh, shin, neck, shoulder, upper arm, forearm, head, hem below the hip, half width of the hem, stride, walk, run
const YEAR = {
  8:  [45, 20, 20, -35, -30, 16, 15, 1,    20, 25.5, 78, 75, 172],
  9:  [54, 24.5, 24.5, -36, -31, 17, 16, .98, 14, 24, 84, 75, 175],
  10: [56, 25.5, 25.5, -38, -33, 18, 17, .97, 23, 26, 86, 74, 176],
  11: [59, 27, 27, -40, -35, 19, 18, .96, 31, 28, 88, 73, 177],
  12: [63, 29, 29, -42, -36.5, 20, 19, .95, 30, 28, 90, 72, 178],
  13: [74, 34.5, 34.5, -44, -38.5, 22.5, 21, .93, 23, 26, 98, 71, 180],
  14: [77, 36, 36, -46, -40.5, 23.5, 22, .92, 29, 26, 98, 69, 180],
  15: [80, 37.5, 37.5, -48, -42, 24.5, 23, .91, 31, 26.5, 98, 68, 180],
  16: [83, 39, 39, -49.5, -43.5, 25, 24, .9, 33, 27, 98, 66, 180],
  17: [85, 40, 40, -50.5, -44, 25.5, 24.5, .89, 58, 30, 96, 65, 178],
  18: [87, 41, 41, -51.5, -45, 26, 25, .88, 56, 30, 96, 63, 178],
  19: [89, 42, 42, -52, -45.5, 26.5, 25.5, .88, 60, 31, 96, 62, 176],
}
const HEAD = ['-5,4 -5,-3 -11,-7s -16,-16s -14.6,-28s -6,-36.5s 4,-38.5s 13.4,-34 17.6,-25.6 13.6,-28 15.2,-23 13.6,-20.4 20.6,-19.6s 20.4,-16.2s 14.8,-14.8 17,-12s 13.6,-10.2 4,-7 5,4',
  '-4.8,10 -5,-2 -10,-7s -14.8,-16s -13.8,-28s -6,-36.4s 3.6,-38s 12.4,-33.4 16.8,-24 12.8,-26.6 14,-21.2 12.8,-18 20.8,-16.4s 20.6,-13.2s 14.2,-12 16.4,-9.2s 13.2,-7 4,-4 4.8,10']
const JAW = ['13.4,-10.4 16,-8.6s 12.4,-3s 4,-.6s -3,-5 -1,-12 6,-11', '13,-7.6 15.4,-5.8s 12.4,.4s 5,3s -2.4,-2 -1,-10 6,-9']

// the coat: narrow at the neck, wide at the hem, one row of buttons, one row of diamonds. She never gives those up.
function coat(k, top, hem, w, o) {
  const L = hem - top, n = 9, out = [[-5, top, 0], [-w * .43, top + L * .28, 1], [-w * .68, top + L * .58, 1], [-w, hem - 4, 0]]
  if (o.waist) { out.length = 0; out.push([-6.4, top, 0], [-w * .52, top + L * .3, 1], [-w * .8, top + L * .68, 1], [-w, hem - 4, 0]) }
  for (let i = 0; i < n; i++) { const u = (i + .6) / n; out.push([lerp(-w, w * .98, u) + (hash(k * 91 + i) - .5) * .9, hem - (i % 2 ? 3.1 : 0) + (hash(k * 57 + i) - .5) * .8, 0]) }
  out.push([w * .98, hem - 2.4, 0])
  if (o.waist) out.push([w * .72, top + L * .6, 1], [w * .46, top + L * .26, 1], [6.8, top, 0])
  else out.push([w * .66, top + L * .58, 1], [w * .38, top + L * .26, 1], [6, top, 0])
  const at = (u, y) => { const v = (y - top) / L; return lerp(-w * (o.waist ? .3 + .7 * v : .16 + .8 * v), w * (o.waist ? .3 + .68 * v : .22 + .74 * v), u) }
  const { row, dia, dot, slit, bar } = K, H = [], y1 = hem - 7.4, f = o.waist ? 12 : 13
  H.push(row(o.waist ? 3 : 4, 0, top + f, 0, hem - 20, (x, y) => dot(at(.86, y) - 1, y, 1.5)))
  H.push(row(o.waist ? 7 : 6, 0, y1, 1, y1, (x) => dia(at(.13 + x * .74, y1), y1, 1.75, 2.7)))
  H.push(row(o.waist ? 6 : 5, 0, y1 - 5.6, 1, y1 - 5.6, (x) => dot(at(.2 + x * .6, y1), y1 - 5.6, .85, 5)))
  if (o.two) H.push(row(5, 0, y1 - 11.4, 1, y1 - 11.4, (x) => dia(at(.17 + x * .66, y1 - 11), y1 - 11.4, 1.6, 2.4)))   // a second row
  if (o.letDown) H.push(bar(at(.05, hem - 13), hem - 13.4, at(.95, hem - 13), hem - 13.8, 1.1))                          // the old hem, let down
  if (!o.waist) H.push(slit(at(.3, top + L * .56), top + L * .52, at(.5, top + L * .56), top + L * .56, 1.6))
  else { H.push(slit(at(.2, top + L * .5), top + 5, at(.1, hem - 16), hem - 17, 1.3)); if (o.long) H.push(slit(at(.45, top + L * .5), top + 6, at(.42, hem - 18), hem - 19, 1.2)) }
  return K.card(out, H)
}
// one heavy braid, hanging: bulge, pinch, bulge, a knot and the brush she always had
function plait(k, len, w, n = 5) {
  const a = [], b = [], st = (len - 13) / n, cut = []
  for (let i = 0; i < n; i++) { const y = i * st, q = w * (1 - i * .055); a.push([-q * .6, y + .4, 0], [-q * (1.02 + hash(k + i) * .1), y + st * .52, 1]); b.unshift([q * .62, y + 1.2, 0]); b.unshift([q * (1 + hash(k + i + 9) * .1), y + st * .6, 1]); cut.push(K.slit(-q * .74, y + st * .3, q * .66, y + st * .86, 1.1)) }
  const e = len - 13; a.push([-1.9, e + .6, 0], [-6.6, e + 7, 0], [-2.6, e + 6, 0], [-3.4, len, 0], [.4, len - 4, 0], [3.8, len - .6, 0], [2.6, e + 5.4, 0], [6.4, e + 6.4, 0], [1.9, e, 0])
  // b was built from the bottom up and pairs came in turned: put every pinch above its bulge
  const right = []; for (let i = n - 1; i >= 0; i--) { const y = i * st, q = w * (1 - i * .055); right.push([q * (1 + hash(k + i + 9) * .1), y + st * .56, 1], [q * .62, y + .8, 0]) }
  return K.card([...a, ...right], cut)
}

function tilly(age) {
  const [hip, th, sh, neck, sho, up, fo, hs, hem, wide, S, , ] = YEAR[age], u = (age - 7) / 12, g = smooth(12, 16, age), { card, limb, row, dot, slit, bar, dia, HANDS, eyeAt } = K, young = age > 13
  const bt = sh - lerp(12.6, 19, g), T = {
    hip, th, sh, an: 5, hipX: 2.4, tor: -neck + 2, sho: [1.2, sho], up, fo, fist: young ? 8 : 7, S, duty: age > 16 ? .62 : .57, lift: lerp(9, 7, g), sp0: age > 16 ? -.035 : .015, hd0: age > 16 ? -.03 : 0, skip: age < 13 ? 1 - (age - 7) * .16 : 0,
    thigh: limb([[-4, 3.8, 3.8], [0, 4.8, 4.8], [th * .55, 4.1, 4.3], [th, 3.2, 3.4], [th + 3, 2, 2]]),
    shin: limb([[-3.4, 2, 2], [0, 3.5, 3.5], [min(8, bt * .4), 4.1, 3], [bt - 1, 2.7, 2.7, 1], [bt, 4.9, 4.2, 1], [bt + 2.2, 4.8, 4.2, 1], [sh - 4, 3.6, 3.5], [sh + 1, 4.2, 4.2]], [], row(age > 12 ? 4 : 3, 1.2, bt + 4, 1.4, sh - 2, (x, y) => slit(x - 1.4, y, x + 1.9, y - .4, 1))),
    foot: age > 16 ? card('-4.6,-4 3.6,-4 6,-1.2s 13,1s 17,4s 16,5.2 5,5.2 3,3.6 -.6,3.4 -1.2,5.2 -5,5.2 -5.4,0') : card('-5,-4 4,-4 6,-1s 12.4,.6s 14.6,3.6s 13.6,5 -5.6,5 -6,1'),
    upper: limb([[-4.4, 2.5, 2.5], [0, 4.9, 4.7], [up * .5, lerp(4.8, 4.2, u), lerp(4.8, 4.3, u)], [up, 3.8, 4], [up + 3, 2, 2]]),
    fore: young ? limb([[-3.5, 2.2, 2.2], [0, 3.8, 3.8], [fo * .55, 3.7, 3.7], [fo - 3, 4.6, 4.4, 1], [fo - 1.2, 4.6, 4.4, 1], [fo - 1, 2.3, 2.2, 1]], HANDS.long(fo - 1, .7), [bar(-3.4, fo - 4.4, 3.6, fo - 4.4, .8)]) : limb([[-3.5, 2.4, 2.4], [0, 4.1, 4.1], [fo * .57, 4.5, 4.5], [fo - 2, 5.1, 4.9, 1], [fo - 1.6, 2.9, 2.7, 1]], HANDS.mit(fo - 1.5, .74)),
    neck: [.6, neck],
    head: card(mix(...HEAD, u).map(q => [q[0] * hs, q[1] * hs, q[2]]), [eyeAt(8.1 * hs, lerp(-20, -17.8, u) * hs, 3.4 * hs, lerp(3.2, 2.8, u) * hs)], slit(-13 * hs, -21 * hs, 2 * hs, -33 * hs, 1.3), slit(-14 * hs, -17 * hs, -2 * hs, -27 * hs, 1)),
    jaw: card(mix(...JAW, u).map(q => [q[0] * hs, q[1] * hs, q[2]])), jawP: [1, -9 * hs], eye: [8.1 * hs, lerp(-20, -17.8, u) * hs, 1.55],
    hang: [-6, -(hip - neck + 3)], headY: hip - neck + 21, hatP: null, skK: 1, over: 1, bits: [], box: [125, 240, 50], habit: age > 12 ? habit : null, act: age > 12 ? act(age) : null,
  }
  // cloth
  if (age < 14) { // the triangle hangs from the neck and hides the body
    T.torso = card([[-5, 5, 0], [-8.6, -7, 1], [-8.6, neck + 14, 1], [-7, neck + 3, 1], [-5, neck - 2, 0], [-6, neck - 5, 0], [0, neck - 3, 1], [7, neck - 5, 0], [6, neck - 1, 0], [8.2, neck + 7, 1], [9.2, -12, 1], [8, 5, 0]])
    T.skirt = coat(age, neck + 10, 10 + hem, wide, { two: age === 11 || age === 12, letDown: age === 10 }); T.skP = [0, -10]
  } else {
    const w = -15, n = neck, long = age > 16
    T.torso = card([[-6.2, w + 4, 0], [-6.3, w, 0], [-7.6, w - 6, 1], [-9.8, (w + n) / 2 - 1, 1], [-9.2, n + 8, 1], [-5.8, n + 2, 1], [-5.8, n - 4, 0], [0, n - 1.6, 0], [6.2, n - 4.4, 0], [5, n + 2, 0], [9, n + 9, 1], [11, (w + n) / 2, 1], [8.4, w - 6, 1], [6.8, w, 0], [6.8, w + 4, 0]],
      row(4, 0, n + 9, 1, w - 5, (x, y) => dot(6.2 - x * 1.1, y, 1.2)), age === 19 ? row(4, 0, n + 9, 1, w - 5, (x, y) => dot(1.8 - x * .6, y, 1.2)) : [], [bar(-5.8, w + .2, 6.2, w - .2, 1.3)], slit(-6, n + 12, -7, w - 8, 1.2))
    T.skirt = coat(age, 2, hem - w, wide, { waist: true, long }); T.skP = [0, w]; T.skK = .8
  }
  // hair
  if (age < 12) {
    T.braid = card('0,-4.4 -6,-5.6s -10,-3 -15,-6s -20,-2.8 -25,-5.4s -29,-1.6 -35,-7.6 -34,-1 -42,-4.6 -39,1 -43,5 -34,2.6 -35.6,7.6 -29,2 -25,5s -20,2.4 -15,5.4s -10,2.6 -6,5s 0,3.6', slit(-8, -3.6, -4, 3, 1.1), slit(-17.4, -3.6, -13, 3.4, 1.1), slit(-26.6, -3, -22.6, 3, 1.1))
    if (age < 10) T.braids = [[-12.5 * hs, -20 * hs, age === 8 ? -.38 : -.2], [-9 * hs, -21 * hs, age === 8 ? .3 : .42]]
    else { const c = T.braid, k = age === 10 ? 1.02 : 1.12; delete T.braid; T.bits.push({ at: 'hair', c, p: [-10 * hs, -15 * hs], r: -.62, sp: 'bF', k: -.8, s: k * .96 }, { at: 'nape', c, p: [-13 * hs, -14 * hs], r: -1.08, sp: 'bN', k: -.8, s: k, pin: true }) }   // they have become heavy
  } else if (age < 16) T.bits.push({ at: 'nape', c: plait(age, lerp(50, 60, (age - 12) / 3), 6.6), p: [-13.4 * hs, -15 * hs], r: .3, sp: 'bN', k: -.8, pin: true })
  else { // pinned up: the same braid, wound round itself, the brush still sticks out
    const q = [[0, -9, 1], [6.4, -7, 1], [9, 0, 1], [6.6, 6.4, 1], [0, 8.8, 1], [-6.6, 6.6, 1], [-9.2, .4, 1], [-7.6, -5, 0], [-13.4, -10.4, 0], [-8.4, -9.2, 0], [-8.6, -15, 0], [-4.4, -8.6, 0]]
    T.bits.push({ at: 'hair', c: card(q, slit(-5.4, 3.6, 2.6, -5.6, 1.2), slit(-1.4, 6, 6, -1.6, 1.1), slit(-7.4, -1, -2.6, -6, 1)), p: [-14.6 * hs, -29 * hs], s: .98 })
  }
  // what the year brought
  if (age < 10) T.bits.push({ at: 'front', c: card('-24,1 -25,-19 -22,-22 -5,-21 -4,-1 -7,2', [bar(-24, -8.6, -5, -8, 1.2)], dot(-14.4, -7.2, 1.7), slit(-22, -18, -7, -17.4, 1)), p: [-1.6, neck + 25], r: .1, sp: 'bow', k: .12 })                                         // the satchel
  if (age === 13) T.bits.push(
    { at: 'back', c: card('1,-4 -12,-7s -24,-3s -37,-7 -34,-3 -41,-2 -35,1 -40,5 -33,4.4 -23,6s -11,3s 1,4', slit(-30, -4, -29, 3.4, 1.4), slit(-26, -4, -25, 4, 1)), p: [-5, neck + 3], sp: 'bow', k: .8, r: -.16 },
    { at: 'front', c: card('-9.4,-4 -3,-6s 5,-5.4s 9.6,-2 9.4,4.4 4,6.6s -4,7s -9.8,5', slit(-7, .4, 7, 1, 1.1)), p: [.6, neck + 3.4] })                                                                                                                                        // the scarf
  if (age === 15) T.bits.push(
    { at: 'front', c: card('-12,0 -11,-1.6 12,-2 12.6,0 13,16 10,18.6 -10,19 -13,16.4', [bar(-12, 9.4, 12.4, 9, 1.1)], dot(.4, 11.4, 1.7)), p: [-9, -12], sp: 'bow', k: .3 },
    { at: 'front', c: card([[7.4, neck + 5, 0], [9.4, neck + 7.6, 0], [-12, -9, 0], [-14.6, -11, 0]]), p: [0, 0] })                                                                                                                                                            // the bag
  if (age > 17) { T.hat = card('-17,2.4 -18.4,-1 -9.4,-1.8 -9,-11.4 -7,-12.6 9,-12.4 10.4,-11 10,-2 20,-1.4 21,1.6 2,3.2', [bar(-8.6, -4.2, 9.4, -4.2, 2.2)]); T.hatP = [1, -32.6 * hs, .08] }
  if (age === 19) T.bits.push({ at: 'top', c: card('-4.6,-7 -9,-1s -15,12s -20.4,24 -16,22.6 -12.4,26.4 -8,23.4 -4,27.4 0,24 4.4,27.6 8,24 12,26.4 14.6,22.4 18.6,23.6 13.6,11s 8.6,-1s 5,-7', row(5, -12.6, 18, 12, 18.6, (x, y) => dia(x, y, 1.5, 2.3)), dot(4.4, -1.4, 1.5), dot(6.6, 5, 1.5)), p: [0, neck + 5], sp: 'skirt', k: .35 })   // the cape has the shape her coat had when she was seven
  return T
}
// growing up: from thirteen on she stands still when she stands, and from seventeen on she walks like somebody who knows the way
const act = age => (p, o, m, br) => {
  const c = sin(p.phase * 2 * TAU), s = sin(p.phase * TAU + .5), calm = age > 16
  if (m === 'walk') { if (calm) { o.sp = -.03 + c * .012; o.hd = -.05 - c * .012; o.aN = -s * .3 + .03; o.aF = s * .3; o.eN = .2 + max(0, -s) * .16; o.eF = .2 + max(0, s) * .16 } else { o.sp = .02 + c * .025; o.hd = -.03 - c * .02; o.aN = -s * .52 + .04; o.aF = s * .52 } }
  if (m === 'idle') { const w = sin(p.t * .8 + p.seed); o.aN = .04 + br * .02 + w * .02; o.eN = calm ? .34 : .16; o.aF = calm ? .1 : -.16 - w * .03; o.eF = calm ? .5 : .2; o.hd -= calm ? .03 : 0 }
}
function habit(p, o, u, e, w) { if (!p.hold) { p._reach(o, 'N', p.id === 'tilly19' || p.id === 'tilly18' ? 15 : -7, p.id === 'tilly19' || p.id === 'tilly18' ? -25 : -20, e); o.hd -= .06 * e } } // a strand behind the ear, later a hand over the eyes

/* ------------------------------------------------------------------ Herr Amsel, cut for eleven pictures */
const amsel = () => { const { card, limb, row, dot, slit, bar, tri, star5, HANDS, eyeAt } = K; return {
  hip: 79, th: 36, sh: 37, an: 6, hipX: 2, tor: 50, sho: [-1, -40], up: 26, fo: 26, fist: 8, S: 66, duty: .64, lift: 7, sp0: .1, hd0: -.08, pics: 11, sw: .2, umb: -.3,
  thigh: limb([[-4, 3, 3], [0, 4.8, 4.8], [14, 4, 4], [30, 3.2, 3.2], [36, 3.2, 3.4], [39.5, 2, 2]]),
  shin: limb([[-4, 2.2, 2.2], [0, 3.4, 3.4], [12, 3.6, 2.8], [26, 2.5, 2.5, 1], [27, 3.8, 3.6, 1], [33, 4, 4], [38, 4.2, 4.4]], [], row(3, 1.6, 29.4, 1.8, 35, (x, y) => dot(x, y, .8, 5))),
  foot: card('-5,-4 3.6,-4 7,-1s 16,1.4s 20,4s 18.6,6 4,6 3,4.6 -1,4.8 -1.4,6 -5.6,6 -5.8,0'),
  torso: card('-6,7 -7.4,-7s -8.6,-22s -10.4,-34s -7,-44s -3.6,-47 -5.6,-54 0,-51 6,-54.6 5,-47 8.6,-41s 10,-28s 7.4,-13s 7,7',
    row(4, 6.6, -36, 5, -6, (x, y) => dot(x, y, 1.1)), star5(4.6, -40, 2.8, .4, 6), slit(1.4, -46, 3.4, -26, 1.4), slit(-6.6, -30, -4.8, -8, 1.2)),
  tail: card('6.4,-9 8,0 9.6,16s 10,31 5.6,29 2,32.6 -2,29.4 -5,33 -8,34s -16,47 -17,38 -23,44 -20,30s -13,8s -9,-10', slit(-4, 2, -8, 26, 1.3), row(4, -11.4, 27, 7, 24.6, (x, y) => tri(x, y + 2, 1.9, 4.6)), slit(5, 2, 6.2, 18, 1)), tailP: [0, -3], tailK: .7, tailFront: true, over: 1,
  upper: limb([[-4.4, 3, 3], [0, 5, 4.8], [9, 4, 4], [20, 3.3, 3.4], [26, 3.4, 3.4], [29.5, 2, 2]]),
  fore: limb([[-3.6, 2, 2], [0, 3.5, 3.5], [12, 3.2, 3.2], [20, 3.8, 3.8, 1], [21, 5, 5, 1], [24, 4.8, 4.8, 1], [24.4, 2.3, 2.3, 1]], HANDS.long(24.6, .86), [bar(-4, 22.4, 4, 22.4, .9)]),
  neck: [1.6, -45],
  head: card('-4.4,8 -4.6,-3 -9.6,-7s -11.4,-16s -9,-25s -1,-29.4s 6.6,-27s 10,-21.6 9.4,-18.4 17,-14.6s 25,-7.4s 26.4,-2.4 20,-5.8s 12.6,-8.6 11,-7.4 9.4,-6.4 3,-5 4.4,8', [eyeAt(5.4, -18, 2.7, 2.3)], slit(-8.6, -9, -5, -17, 1.3), slit(12.4, -13.4, 20.6, -7, .9)),
  jaw: card('9.6,-8.4 11.8,-6s 10.6,-1.4s 5,1s -3,-2 -3,-10 4,-10'), jawP: [-1, -8], eye: [5.4, -18, 1.35],
  beard: card('8,-9.6 14.4,-9.4s 17.6,-4s 18,5s 15.6,12 14.8,4s 12.4,-2s 9.6,-2.4 8.4,2s 8.6,9 5.2,3s 4.6,-4s', slit(14, -6.6, 16, 5, .9)), beardP: [10, -8],
  hat: card('-14.4,3 -16.6,-1 -9,-2 -9,-20 -11,-41.6 -1.6,-43.4 1.4,-42 11,-29.4 9.2,-3 16.8,-3.4 15,1.6 0,3.6s', [bar(-8, -7, 8.6, -7.4, 3)], slit(-6.6, -13, -8, -36, 1)), hatP: [-1, -24.4, -.06],   // one corner is missing, he was cut for time
  hang: [-7, -128], headY: 142, habit: (p, o, u, e) => { if (p.hold) p._tip = e * .5; else p._reach(o, 'N', 13, 0, e) },
} }

/* ------------------------------------------------------------------ how they move */
const sole = (S, f) => { let m = 0; for (const q of S.foot.pts) m = max(m, q[0] * sin(f) + q[1] * cos(f)); return m - S.an }   // how high the ankle stands when the foot is tipped
const shoulder = S => S.hip - S.sho[1], arm = S => S.up + S.fo + S.fist * .8

const MODE = {
  // on the tips of the toes, knees high, hands in front like a burglar in a farce
  tiptoe: { footed: true, pose(p, o, spread, br) {
    const S = p.S, go = abs(p.speed) > 4 || p.mode === 'tiptoe' && p.speed !== 0, v = abs(p.speed) || 40, st = S.S * .74 * clamp(v / 60, .6, 1.2), duty = .6, A = st * duty, L = S.hip - S.an, f0 = .52, up = sole(S, f0), ph = p.phase, crouch = S.hip * .1; p._st = st
    if (go) {
      let need = 0; for (let i = 0; i < 2; i++) { const q = (ph + i * .5) % 1; if (q < duty) { const x = A / 2 - A * q / duty; need = max(need, L - Math.sqrt(max(1, L * L * .99 - x * x))) } }
      o.py = need + crouch - up
      for (let i = 0; i < 2; i++) { const q = (ph + i * .5) % 1, side = i ? 'F' : 'N'
        if (q < duty) p._leg(o, side, A / 2 - A * q / duty, up, f0)
        else { const u = (q - duty) / (1 - duty), e = u < .55 ? smooth(0, .55, u) * .72 : lerp(.72, 1, smooth(.62, 1, u)); p._leg(o, side, -A / 2 + A * e, up + sin(PI * Math.pow(u, .8)) * S.hip * .24, f0 + sin(PI * u) * .35) } }
      o.hop = max(0, sin(ph * 2 * TAU - .6)) * 2
    } else { const w = sin(p.t * 2.2 + p.seed) * .8; o.px = w; o.py = crouch - up; p._leg(o, 'N', spread + 2, up, f0); p._leg(o, 'F', -spread, up, f0) }
    const c = sin(ph * 2 * TAU), s = go ? sin(ph * TAU) : 0; o.sp = max(.16, S.sp0 + .1) + c * .03 * (go ? 1 : 0); o.hd = -.2 + br * .02 + (go ? c * .05 : 0)
    if (!K.MORE.hold[p.hold]?.arms) { const h = p.hold && p.hold !== 'cane' && p.hold !== 'parasol'; if (!h) { o.aN = .98 + s * .24; o.eN = 1.32 + s * .1 } else { o.aN = .6; o.eN = 1.3 } o.aF = .82 - s * .24; o.eF = 1.5 }
    o.sk = -.04; o.lid = 0
  } },
  // face down, toes hooked in, hands round the ankles of the next one
  plank: { air: true, box: [330, 130, 66], rim: 290, cloth: p => p.id.startsWith('tilly') ? p.S.skP[1] === -10 ? .24 : .5 : 1, pose(p, o, spread, br) {
    const S = p.S, q = sin(p.t * 21 + p.seed * 3) * .008; o.rot = PI / 2; o.px = -AXIS; o.py = 0
    o.sp = -S.sp0 * 0 - .03 + br * .01; o.lN = .05 + q; o.kN = .03; o.lF = -.05 - q; o.kF = .02; o.fN = .1; o.fF = .16; o.hd = -1.3 + br * .03 + (S.hat ? .06 : 0)
    p._grab(o, 'N', 1.5 - AXIS + .5, -(S.hip - S.sho[1] + arm(S) * .985)); p._grab(o, 'F', -1.5 - AXIS, -(S.hip - S.sho[1] + arm(S) * .98)); o.jaw = .08 + max(0, sin(p.t * 1.7 + p.seed)) * .1; o.lid = sin(p.t * .9 + p.seed * 2) > .72 ? 1 : 0; o.shk = .35
  } },
  // in a drawer: x, y is the middle of its upper edge. p.peek 0 (only the eyes) .. 1 (head and shoulders)
  drawer: { pose(p, o, spread, br, glance) {
    const S = p.S, k = 1 - clamp(p.peek ?? 1), eye = S.sho[1] - S.neck[1] - S.eye[1]                 // the eyes reach the edge at peek .15
    o.py = S.hip - S.sho[1] - 13 + k * (eye + 7) / .85 + br * .8; o.px = -2; o.sp = S.sp0 * .4 + .03; o.hd = (S.hd0 || 0) - .05 + glance * .3 - k * .16
    o.lN = o.lF = 0; o.kN = o.kF = 0; if (K.MORE.hold[p.hold]?.arms) return
    p._grab(o, 'N', 25, -1.5, 1, 1); p._grab(o, 'F', -19, -1, 1, 1)                                  // elbows inside, only the fingers hold on to the edge
    if (p.id === 'constable' && !p.hold && k < .4) p._reach(o, 'N', 15, -21, smooth(.4, .1, k) * smooth(0, .25, p.mt - .3)) // he salutes, of course
  } },
  // hung up by a peg: nothing in him wants anything
  hung: { air: true, box: [150, 262, 62], pose(p, o) {
    const S = p.S, w = sin(p.t * 1.1 + p.seed * 2) * .03, r = p.swing || 0; o.lN = .07 + w; o.kN = .05; o.lF = -.06 - w * .6; o.kF = .1; o.fN = .5; o.fF = .62; o.aN = .1 + w - r * .3; o.eN = .12; o.aF = -.13 + w - r * .3; o.eF = .16; o.sp = S.sp0 * .3; o.hd = .1; o.lid = 1; o.py = 0
  } },
  read: { footed: true, brings: 'sheet', pose(p, o, spread, br) { if (!p.hold) K.MORE.hold.sheet.arms(p, o, 'read') } },
}
const AXIS = 21                                                 // height of the body line above the feet while lying in the row

/* ------------------------------------------------------------------ what they carry */
const QC = .86, CASE = { w: 84 * QC, h: 50 * QC, grip: 57 * QC }
const caseS = p => p.caseS ?? 1
const inHand = new Set(['idle', 'walk', 'run', 'carry', 'lookup', 'shiver', 'tiptoe', 'push'])
const HOLD = {
  /* The suitcase knows how big it is. p.caseS = scale (1 = right for nineteen). Too big: she pushes it. Big: both arms. Right: one hand. p.way = 'push' | 'lug' | 'carry' overrides that. */
  suitcase: { rim: 150, wide: p => 56 + CASE.w * caseS(p), arms(p, o, m) {
    const S = p.S, s = caseS(p), sh = shoulder(S), A = arm(S), g = CASE.grip * s, go = abs(p.speed) > 4 || m === 'walk' || m === 'run', air = m === 'dangle' || m === 'fall' || m === 'climb', c2 = sin(p.phase * 2 * TAU), s1 = sin(p.phase * TAU + .5)
    const way = p._way = p.way || (m === 'push' ? 'push' : g > sh * .72 ? 'push' : g + 5 > sh - A * .86 ? 'lug' : 'carry')
    p._down = !air && (way === 'push' || !inHand.has(m)) ? 1 : 0; if (p.caseOpen > 0 && !air) { p._down = 1; p._cx = CASE.w * s / 2 + S.hip * .34; p._cr = 0; if (m === 'idle' || m === 'kneel') { p._grab(o, 'N', p._cx - CASE.w * s * .2, -CASE.h * s - 3); p._grab(o, 'F', p._cx + CASE.w * s * .04, -CASE.h * s - 5); o.sp += .12; o.hd += .1 } return } if (air) { p._way = 'carry'; return }
    if (way === 'push') {
      if (go || m === 'push') { o.sp = max(o.sp, .3 + .1 * min(1, g / sh)); o.hd = -.3 - c2 * .03; if (!go) { o.px = -4; o.py = S.hip * .08; p._leg(o, 'N', 5, 0, 0); p._leg(o, 'F', -S.hip * .4, 2, .3) } }
      const c = cos(o.sp), n = sin(o.sp), sx = o.px + S.sho[0] * c - S.sho[1] * n, sy = -S.hip + o.py + S.sho[0] * n + S.sho[1] * c, back = sx + A * (go || m === 'push' ? .8 : .72), y = -min(CASE.h * s * .8, -sy + 4)
      p._cx = back + CASE.w * s / 2 - 1; if (inHand.has(m)) { p._grab(o, 'N', back, y); if (go || m === 'push') p._grab(o, 'F', back, y - 7) } p._cr = go ? c2 * .012 : 0
    } else if (inHand.has(m)) {
      const hx = way === 'lug' ? S.sho[0] + 15 : 3
      if (way === 'lug') { o.sp = min(o.sp, 0) - .13; o.hd += .07; const y = -min(g + 6 + (go ? abs(s1) * 2 : 0), sh * .8); p._grab(o, 'N', o.px + hx + 5, y); p._grab(o, 'F', o.px + hx - 5, y); p._cr = go ? s1 * .07 : 0 }
      else { o.aN = (go ? -s1 * .1 : 0) + .05; o.eN = .08; o.sp -= .015; p._cr = go ? s1 * .045 : sin(p.t * 1.3) * .01 }
    }
  }, step(p, dt) { p._dn = damp(p._dn ?? p._down ?? 0, p._down || 0, 16, dt); p._cgx = p._down ? damp(p._cgx ?? p._cx ?? 0, p._cx ?? 0, 22, dt) : p._cgx },
  paint(g, p, n, f, layer, sw, air) {
    const way = p._way || 'carry', d = p._dn || 0; if (layer !== 'mid') return
    const s = caseS(p), hx = way === 'lug' ? (n[0] + f[0]) / 2 : n[0], hy = way === 'lug' ? (n[1] + f[1]) / 2 : n[1], hop = p.cur.hop
    if (way !== 'push' && !p._down) { p._cx = hx; p._cgx = hx }
    const x = lerp(hx, p._cgx ?? hx, d), y = lerp(hy + CASE.grip * s, hop, d), r = (p._cr || 0) * (1 - d * .5) + (air ? sw * .5 : 0)
    g.save(); g.translate(x, y - (1 - d) * CASE.grip * s); g.rotate(r * (d > .5 ? .4 : 1)); g.translate(0, (1 - d) * CASE.grip * s); g.scale(s, s); paintCase(g, p.caseOpen || 0, p.loaf, 1.7 / s); g.restore()
  } },
  /* One big letter, held over the head. p.letter, p.letterS, p.bare (only the letter, without its block) */
  letterblock: { rim: 90, arms(p, o, m) {
    if (m === 'dangle' || m === 'fall' || m === 'climb' || m === 'sleep' || m === 'plank' || m === 'drawer' || m === 'cower' || m === 'hung') { p._up = 0; return } p._up = 1
    const S = p.S, c = cos(o.sp), n = sin(o.sp), go = abs(p.speed) > 4 || m === 'walk' || m === 'run' || m === 'carry' && p.speed, s = go ? sin(p.phase * 2 * TAU) : 0, k = arm(S) * .95, X = o.px + S.sho[0] * c - S.sho[1] * n + 5, Y = -S.hip + o.py + S.sho[0] * n + S.sho[1] * c
    o.sp = min(o.sp, S.sp0 * .5) - .03; const y = Y - k + s * 1.4; p._lx = X; p._ly = y; p._grab(o, 'N', X + 15, y + 2, 1, 1); p._grab(o, 'F', X - 13, y + 1, 1, -1); o.hd -= .12
  }, paint(g, p, n, f, layer, sw) {
    if (layer !== 'mid') return; const s = p.letterS || 1, up = p._up, x = up ? (n[0] + f[0]) / 2 : n[0], y = up ? (n[1] + f[1]) / 2 - 2 : n[1] + 30 * s, r = up ? atan2(n[1] - f[1], max(8, n[0] - f[0])) * .5 + sw * .16 : sw * .5
    g.save(); g.translate(x, y); g.rotate(r); g.scale(s, s); block(g, p.letter || 'S', { flip: p._f < 0, bare: p.bare, cut: true, seam: 1.8 / s }); g.restore()
  } },
  /* A sheet of paper with writing on it */
  sheet: { rim: 70, arms(p, o, m) {
    if (m === 'dangle' || m === 'fall' || m === 'climb' || m === 'plank' || m === 'hung' || m === 'sleep') { p._rd = 0; return } p._rd = 1
    const S = p.S, c = cos(o.sp), n = sin(o.sp), X = o.px + S.sho[0] * c - S.sho[1] * n, Y = -S.hip + o.py + S.sho[0] * n + S.sho[1] * c, A = arm(S), l = (p.t * .42) % 1, line = floor(p.t * .42) % 5
    const hx = X + max(A * .62, 26), hy = Y + A * .1 - 4; p._grab(o, 'N', hx - 2, hy + 9); p._grab(o, 'F', hx + 4, hy - 4); if (m !== 'cower') { o.hd = (S.hd0 || 0) * .5 + .14 + line * .018 + l * .03; o.sp += .02 } if (p.aloud) o.jaw = max(0, sin(p.t * 13) * .6 + sin(p.t * 8.1) * .5) * .4
  }, paint(g, p, n, f, layer, sw) {
    if (layer !== 'mid') return; const up = p._rd, C = THING.sheet(); g.save(); g.translate(up ? (n[0] + f[0]) / 2 + 5 : n[0], up ? (n[1] + f[1]) / 2 - 10 : n[1] + 16); g.rotate(up ? .16 + sin(p.t * 1.9) * .025 : sw); g.scale(up ? .94 : .8, 1); K.seam(g, C.line, 1.7); K.lay(g, C); g.restore()
  } },
  /* The baker's glue: flour and water */
  gluepot: { arms(p, o, m) { if (m === 'dangle' || m === 'fall' || m === 'cheer' || m === 'wave') return; const S = p.S; o.aN = .55 + sin(p.phase * TAU) * (abs(p.speed) > 4 ? .05 : 0); o.eN = .95 }, paint(g, p, n, f, layer, sw) {
    if (layer !== 'front') return; const s = .4, q = THING.glue(); g.save(); g.translate(n[0], n[1] + 1); g.rotate(sw * .8); g.lineWidth = 1.5; g.beginPath(); g.ellipse(0, 15, 11, 15, 0, PI, TAU); g.stroke(); g.translate(0, 15 + 70 * s); g.scale(s, s); K.seam(g, q.brush.line, 4); K.lay(g, q.brush); K.seam(g, q.pot.line, 4); K.lay(g, q.pot); say(g, 'GLUE', 0, -32.6, 11.5, { align: 'center', color: '#000', wobble: 1.2, weight: 7 }); g.restore()
  } },
  /* p.open 0..1: the umbrella is raised first, then the cloth jumps open. Without p.open it is open, as always. */
  umbrella: { arms(p, o, m) {
    if (p.S.pics && p.open !== undefined && !['dangle', 'fall', 'plank', 'hung', 'cheer', 'sleep', 'wave', 'drawer'].includes(m)) { // a tall hat wants the umbrella higher
      const u = smooth(0, .45, p._op ?? 0), S = p.S, c = cos(o.sp), n = sin(o.sp), sw = m === 'walk' ? sin(p.phase * TAU + .5) : 0; o.aN = .5 - S.sp0 - sw * .16; o.eN = .5
      if (u > 0) p._grab(o, 'N', o.px + S.sho[0] * c - S.sho[1] * n + 34, -S.hip + o.py + S.sho[0] * n + S.sho[1] * c - 1 - sw, u); return }
    if (p.open === undefined || p._op === 1 || p._op === undefined || m === 'dangle' || m === 'fall' || m === 'plank' || m === 'hung' || m === 'cheer') return
    const u = smooth(0, .45, p._op), sw = m === 'walk' || m === 'run' ? sin(p.phase * TAU + .5) : 0; o.aN = lerp(.62 - p.S.sp0 - sw * .2, .9 - p.S.sp0 * .5 + sw * .03, u); o.eN = lerp(.66, 1.2, u)
  }, paint(g, p, n, sw, air) {
    const u = smooth(0, .45, p._op ?? 1), k = p._cl ?? 1, slide = lerp(-44, 0, u), r = air ? lerp(PI, 0, u) - n[2] * .3 + sw * .5 : lerp(PI + .02, p.S.umb ?? -.15, u) + sw * .3 + p.cur.rot * -.6
    g.save(); g.translate(n[0], n[1]); g.rotate(r); g.translate(0, -slide); K.seam(g, K.held.umbrella().pole.line, 1.6); K.lay(g, K.held.umbrella().pole); cloth(g, k, 1.6); g.restore()
  }, prop(g, open) { g.fill(K.held.umbrella().pole.body, EO); cloth(g, clamp(open, 0, 1.2), 0) } },
}
function brolly(p, dt) {                                        // _op: raise and open, _cl: the cloth, on a spring
  const T = clamp(p.open); if (p._op === undefined) { p._op = T; p._cl = T; p._cv = 0; return } if (p._op === 1 && T === 1 && p._cl === 1) return
  p._op = clamp(p._op + clamp(T - p._op, -dt * 1.2, dt * 1.2)); const want = p._op > .5 ? 1 : 0, n = ceil(dt / .008), h = dt / n
  for (let i = 0; i < n; i++) { p._cv += ((want - p._cl) * 520 - p._cv * 19) * h; p._cl += p._cv * h } if (p._cl < 0) { p._cl = 0; p._cv *= -.2 }
  if (p._op === 1 && abs(p._cl - 1) < .012 && abs(p._cv) < .3) { p._cl = 1; p._cv = 0 } if (p._op < 1 || p._cl !== 1) { if (p._op === 1) p._op = .9999 } else p._op = 1
}
// the cloth of the umbrella between folded (0) and open (1); beyond 1 it blows up for a moment. Folded: a slim spindle with a strap
const FOLD = [[-1.6, -97], [-5.4, -78], [-5.8, -64], [-3.4, -47], [-1.2, -51], [.4, -45], [2, -50], [4, -46.4], [6, -63], [5.2, -79], [1.6, -97]]
const along = (L, u) => { let s = 0; const d = L.map((q, i) => i ? s += hypot(q[0] - L[i - 1][0], q[1] - L[i - 1][1]) : 0), w = u * s; let i = 1; while (i < L.length - 1 && d[i] < w) i++; const v = (w - d[i - 1]) / (d[i] - d[i - 1] || 1); return [lerp(L[i - 1][0], L[i][0], v), lerp(L[i - 1][1], L[i][1], v)] }
function cloth(g, k, sm) {
  const C = K.held.umbrella().can; if (k === 1) { if (sm) K.seam(g, C.line, sm); K.lay(g, C); return }
  const N = C.pts.length, tip = C.pts.reduce((b, q, i) => q[1] < C.pts[b][1] ? i : b, 0), L = [], ribs = new Path2D(), line = new Path2D()
  for (let i = 0; i <= N; i++) { const q = C.pts[(tip + i) % N], f = along([[0, -104], ...FOLD.slice(6).reverse(), ...FOLD.slice(0, 6).reverse(), [0, -104]], i / N); L.push([lerp(f[0], q[0], k), lerp(f[1], q[1], k)]) }
  L.forEach((q, i) => line[i ? 'lineTo' : 'moveTo'](q[0], q[1])); line.closePath()
  const cut = (x1, y1, x2, y2, w) => { const mx = (x1 + x2) / 2, my = (y1 + y2) / 2; ribs.moveTo(x1, y1); ribs.lineTo(mx + w, my); ribs.lineTo(x2, y2); ribs.lineTo(mx - w, my); ribs.closePath() }
  for (const [x, y, fx, fy] of [[-30, -72, -3.4, -56], [-13, -72, -1, -54], [13, -72, 2, -54], [30, -72, 4, -57]]) cut(lerp(fx * .3, x * .1, k), -95, lerp(fx, x, k), lerp(fy, y, k), .55 + .25 * k)
  if (k < .3) { ribs.moveTo(-8, -63.4); ribs.lineTo(8, -64.6); ribs.lineTo(8, -62.4); ribs.lineTo(-8, -61.2); ribs.closePath() }                              // the strap
  if (sm) { K.seam(g, line, sm); g.fill(line); g.save(); g.globalCompositeOperation = 'destination-out'; g.fill(ribs); g.restore() } else { const b = new Path2D(line); b.addPath(ribs); g.fill(b, EO) }
}
// the far hand: 'kite' = a kite on its string behind her, 'string' = only the raised arm (tie a kite thing to p.handAt('F'))
function also(p, o, m) { if (m === 'dangle' || m === 'fall' || m === 'plank' || m === 'cower' || m === 'sleep') return; const S = p.S, c = cos(o.sp), n = sin(o.sp), A = arm(S); p._grab(o, 'F', o.px + S.sho[0] * c - S.sho[1] * n + A * .5, -S.hip + o.py + S.sho[0] * n + S.sho[1] * c - A * .72 + sin(p.t * 2.1) * 1.5) }
function alsoPaint(g, p, f) { if (p.also !== 'kite') return; const L = p.kiteLine || 92, a = -.4 + sin(p.t * 1.3) * .1 - p.spr.prop.a * .4, x = f[0] + sin(a) * L, y = f[1] - cos(a) * L; g.lineWidth = .9; g.beginPath(); g.moveTo(f[0], f[1]); g.quadraticCurveTo(f[0] - 6, f[1] - L * .3, x, y + 8); g.stroke(); K.paintKite(g, x, y, .66, -.35 + sin(p.t * 1.7) * .12 + p.spr.prop.a * .3, p.t) }

/* ------------------------------------------------------------------ things */
const once = (seed, f) => { let v; return () => { if (!v) { K.seed(seed); v = f(K) } return v } }
const THING = {
  suitcase: once(21001, ({ card, bar, slit, dot, dia }) => ({
    body: card('-37,0 -41.4,-3 -42.6,-45s -39,-50 38.6,-50.6 42.4,-46s 41.6,-3.4 37,0', [bar(-41.6, -34.6, -28, -34.8, 1.4), bar(-16, -35, 16, -35.2, 1.4), bar(28, -35.2, 41.6, -35.2, 1.4)], [bar(-26.4, -49, -26.2, -1.6, 1.3), bar(-18, -49, -18, -1.6, 1.3), bar(18, -49.4, 18, -1.6, 1.3), bar(26.2, -49.2, 26.4, -1.6, 1.3)],
      [[-24, -38, 0], [-20.4, -38, 0], [-20.4, -32, 0], [-24, -32, 0]], [[20.4, -38.2, 0], [24, -38.2, 0], [24, -32.2, 0], [20.4, -32.2, 0]], [[0, -29, 0], [6.6, -20.6, 0], [0, -7.4, 0], [-6.6, -20.6, 0]], slit(-40, -10, -32, -1.6, 1.2), slit(40, -10, 32, -1.6, 1.2)),
    kite: card([[0, -27.6, 0], [.5, -21, 0], [5.4, -20.6, 0], [.5, -20, 0], [0, -9, 0], [-.5, -20, 0], [-5.4, -20.6, 0], [-.5, -21, 0]]),
    grip: card('-13,-49.4 -12.4,-54s -9,-59 8.6,-59.6 12.4,-54.6s 13,-49.6 9.4,-49.6 8.6,-54s 6.4,-56 -6.4,-55.6 -8.6,-53.4s -9.4,-49.4'),
    lid: card('-41,0 -42.6,-30s -38,-35 37.6,-35.6 42.4,-31s 41,0', [bar(-37, -30.6, 36.6, -31, 1.1)], K.row(7, -30, -20, 30, -20.4, (x, y) => dia(x, y, 1.7, 2.8)), K.row(6, -25, -11, 25, -11.4, (x, y) => dot(x, y, 1))),
  })),
  sheet: once(21101, ({ card, slit, bar, dot }) => card('-15,-21 14.4,-22 15,-10 15.6,21 -14,21.6 -15.4,3', [bar(-11, -16.6, 5, -17, 1.4)], [0, 1, 2, 3].map(i => slit(-11, -11 + i * 5, 11 - (i * 7) % 5, -11.4 + i * 5, 1.5)), [[-10, 11, 0], [-6, 8.4, 0], [-4, 12, 0], [-1, 8, 0], [1, 12.4, 0], [-1, 10, 0], [-4, 14, 0], [-6, 10.6, 0]], slit(4, 12, 11, 10.6, 1.5), slit(-10, 16.8, -1, 16, 1.4), slit(3, 17, 11.4, 16.6, 1.4))),
  peg: once(21201, ({ card, dot, bar }) => ({ l: card('-.7,9.6 -3.2,9 -4.6,1 -4,-5 -5.6,-17.6 -3,-19 -1.4,-6 -.5,-3 -1.6,.4 -.5,3', bar(-4.4, -7.4, -1.6, -7.6, .8)), r: card('.7,9.4 3.4,8.8 4.6,1 4,-5 6,-17.4 3.4,-19 1.4,-6 .5,-3 1.6,.4 .5,3', bar(1.6, -7.6, 4.4, -7.4, .8)), spring: card('-5.4,-6.4 -5.2,-2.6 5.2,-2.4 5.6,-6') })),
  glue: once(21301, ({ card, bar, slit, dot, heart }) => ({
    pot: card('-27,0 -31,-3 -33.6,-20s -34,-46s -29,-57s -24,-61 -30,-63 -31,-71 30,-72 31,-64 24.6,-61 30,-55s 34,-45s 33,-19s 30,-3 26,0', [bar(-25, -62.4, 25, -62.8, 1.7)], slit(-27, -14, -28, -42, 1.7), [[-19, -47, 0], [-19.6, -45, 0], [-20, -18, 0], [20, -17.4, 0], [20.4, -46, 0], [19, -48, 0]], ),
    drip: card('14,-73 32,-72 31,-60s 29.4,-44s 27,-36s 24,-44s 23.4,-56s 20.4,-59s 17.6,-52s 15,-57s'),
    brush: card('-2.6,-66 -4,-96 -6.4,-128s -9,-140s -5,-146s 1,-141s .6,-127s 3.4,-96 5,-66', dot(-4.6, -140, 1.4), [bar(-4.4, -90, 4, -90.6, 1.4), bar(-4.2, -85, 4, -85.6, 1.4)]),
  })),
  can: once(21401, ({ card, ring, dot, bar, slit }) => { const o = [], n = 34; for (let i = 0; i < n; i++) { const a = i / n * TAU; o.push([cos(a) * 60, sin(a) * 60, 0]) } const R = (r, q, a0, a1) => { const a = [], b = [], m = 12; for (let i = 0; i <= m; i++) { const w = lerp(a0, a1, i / m); a.push([cos(w) * (r + q * sin(PI * i / m)), sin(w) * (r + q * sin(PI * i / m)), 0]); b.unshift([cos(w) * r, sin(w) * r, 0]) } return [...a, ...b] }
    return { disc: card(o, [R(53, 1.7, .1, 1.2), R(53, 1.7, 1.35, 2.9), R(53, 1.7, 3.1, 4.4), R(53, 1.7, 4.6, 6.1)], [R(36, 1.4, .7, 2.44), R(36, 1.4, 3.84, 5.58)], [R(30, 1.1, .85, 2.3), R(30, 1.1, 3.98, 5.43)]), flat: card('-58,0 -60,-2 -60,-11 -62,-12 -62,-21 -59,-23 59,-23.6 62,-21 62,-12 60,-11 60,-2 58,0', [bar(-60, -11.4, 60, -11.6, 1.2)]) } }),
  block: once(21501, ({ card, dot }) => card('-25,0 -26,-29 -25.4,-58.4 0,-59 25,-58 26,-28 25.4,-.4 2,.6', dot(-22, -55, .9), dot(22, -55, .9), dot(-22, -3.6, .9), dot(22, -3.6, .9))),
  star5: once(21601, ({ card, star5 }) => card(star5(0, 0, 12, .44, 5, -PI / 2 + .1).map((q, i) => [q[0] * (1 + (hash(i * 3) - .5) * .12), q[1] * (1 + (hash(i * 5) - .5) * .12), 0]))),
}
const say = (g, str, x, y, size, o) => { const T = K.lettering.text; if (T) T(g, str, x, y + size * .5, size, o); else { g.save(); g.fillStyle = o.color; g.font = `${size * 1.4}px "Bradley Hand","Segoe Print",cursive`; g.textAlign = 'center'; g.fillText(str, x, y + size * .5); g.restore() } }
const long = (str, size, font) => { const M = K.lettering.measure; return M ? M(str, size, { font }) : str.length * size * .74 }
function paintCase(g, open, loaf, sm, light) {
  g.scale(QC, QC); const C = THING.suitcase(), put = (c, w = sm) => { if (w) K.seam(g, c.line, w); w ? K.lay(g, c) : g.fill(c.body, EO) }
  if (open > .02) { // the lid stands up behind, whoever puts something in is quick
    const q = sin(clamp(open) * PI / 2); g.save(); g.translate(0, -33); g.scale(1, q); put(C.lid); g.restore()
    if (loaf) { g.save(); g.beginPath(); g.rect(-60, -90, 120, 56); g.clip(); g.translate(-4, -36); g.rotate(-.12); const l = K.held.loaf(); if (!sm && light) { const c = g.fillStyle; g.strokeStyle = g.fillStyle = light; g.lineWidth = 3.4; g.lineJoin = 'round'; g.stroke(l.line); g.fill(l.line); g.fillStyle = g.strokeStyle = c } put(l, sm || 0); g.restore() }
    g.save(); g.beginPath(); g.rect(-60, -34.4, 120, 60); g.clip(); put(C.body); g.fill(C.kite.body); g.restore(); return
  }
  put(C.grip); put(C.body); g.fill(C.kite.body)
}
function block(g, ch, o = {}) {                                // origin: middle of the lower edge
  if (!o.bare) { const C = THING.block(); if (o.seam) K.seam(g, C.line, o.seam); o.cut ? K.lay(g, C) : g.fill(C.body, EO) }
  const T = K.lettering.text, size = o.bare ? 56 : 42, y = o.bare ? 0 : -8.6; g.save(); g.scale(o.flip ? -1 : 1, 1)
  if (o.cut && !o.bare) g.globalCompositeOperation = 'destination-out'
  const color = o.bare ? g.fillStyle : o.light || '#fff', q = { align: 'center', color, wobble: .6, weight: 5 }
  if (o.cut && o.bare) { g.globalCompositeOperation = 'destination-out'; if (T) T(g, ch, 0, y, size, { ...q, color: '#000', weight: 16 }); g.globalCompositeOperation = 'source-over' }
  if (T) T(g, ch, 0, y, size, q); else { g.fillStyle = color; g.font = `900 ${size * 1.35}px Futura,sans-serif`; g.textAlign = 'center'; g.fillText(ch, 0, y) } g.restore()
}

/* Labels. The writing is his: the handwriting of the whispers. */
const tags = new Map()
function layLabel(text, o = {}) { text = tr(text);                               // where the lines and the words go, in label space (0,0 = the hole)
  const size = o.size || 12, maxW = o.w || 172, key = [text, size, maxW, o.wide || '', !!K.lettering.measure].join('|'); let L = tags.get(key); if (L) return L
  const M = s => long(s, size, 'hand'), sp = M('n n') - M('nn'), lines = []
  for (const para of String(text).split('\n')) { const W = para.split(/\s+/).filter(Boolean), total = M(para), n = max(1, ceil(total / maxW - .02)), goal = total / n; let cur = []
    W.forEach((w, i) => { const t = [...cur, w].join(' '), left = n - lines.length; if (cur.length && (M(t) > maxW || lines.length < n - 1 && M(t) - M(w) * .45 > goal * 1.02)) { lines.push(cur); cur = [w] } else cur.push(w) }); if (cur.length) lines.push(cur) }
  const step = size * 1.42, wd = lines.map(l => M(l.join(' '))), W = max(o.wide || 0, ...wd) + size * 2.3, top = size * 1.5, Hh = top + lines.length * step + size * .5, words = []
  lines.forEach((l, i) => { let x = -wd[i] / 2; for (const w of l) { const ww = M(w); words.push({ word: w, x: x + ww / 2, y: top + (i + .45) * step, w: ww, h: size * 1.3, line: i }); x += ww + sp } })
  const x = W / 2, c = min(size * 1.25, W * .2); K.seed(23000 + text.length * 131 + round(hash(text.charCodeAt(0) * 7 + text.length) * 5000)); const j = i => (hash(text.length * 17 + i) - .5) * 1.8
  const body = K.card([[-x + c, -size * .55, 0], [x - c, -size * .62 + j(1), 0], [x + j(2) * .4, c * .9, 0], [x + j(3) * .5, Hh + j(4) * .5, 0], [j(5) * 4, Hh + j(6) * .4, 0], [-x + j(7) * .5, Hh + j(8) * .5, 0], [-x, c * .85, 0]], K.dot(0, size * .28, size * .27, 8))
  L = { size, W, H: Hh, words, body, step, top }; if (tags.size > 80) tags.delete(tags.keys().next().value); tags.set(key, L); return L
}
function label(g, o, t) {
  const text = o.text || '', L = layLabel(text, o), str = o.string === undefined ? 20 : o.string, ink = o.ink || '#000', thin = o.thin, w = sin(t * 1.5 + text.length) * .035 * (str ? 1 : 0)
  g.rotate(w + (o.lean || 0)); if (str) { g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-1.6, str * .5, 0, str + L.size * .2); g.stroke(); g.translate(0, str) } else if (o.mid) g.translate(0, -L.H / 2 + L.size * .3)
  if (thin && !o.thread) { g.fillStyle = o.light || '#e4e4e4'; g.fill(L.body.body, EO); g.strokeStyle = ink; g.lineWidth = 1.1; g.stroke(L.body.line) } else g.fill(L.body.body, EO)
  if (o.thread) return; const gone = o.gone ? [].concat(o.gone) : null
  g.save(); g.scale(o.back ? -1 : 1, 1); for (const q of L.words) { if (gone && gone.includes(q.word.replace(/[.,]/g, ''))) continue; const d = o.shift && o.shift[q.word]; say(g, q.word, q.x + (d ? d[0] : 0), q.y + (d ? d[1] : 0), L.size, { align: 'center', color: thin ? ink : o.light || '#fff', font: 'hand', wobble: 1, seed: 3 + q.line, weight: o.weight || 1.1 }) } g.restore()
}
/** Where every word of a label stands, relative to the point where the label hangs (scale 1): [{word, x, y, w, h}]. For a word that can be pulled off. */
export function labelWords(text, o = {}) { const L = layLabel(text, o), y = o.string === undefined ? 20 : o.string || (o.mid ? -L.H / 2 + L.size * .3 : 0); return Object.assign(L.words.map(q => ({ word: q.word, x: q.x, y: q.y + y, w: q.w, h: q.h })), { W: L.W, H: L.H, top: y }) }

const PROP = {
  suitcase: { rim: true, draw(g, o) { paintCase(g, o.open || 0, o.loaf, 0, o.thread ? null : o.light || '#fff') } },
  sheet: { draw(g, o, t) { g.rotate(sin(t * 1.7) * .02); g.fill(THING.sheet().body, EO) } },
  label: { draw(g, o, t) { label(g, o, t) } },
  // origin: the line it bites. opt.open 0..1
  peg: { draw(g, o) { const C = THING.peg(), a = (o.open || 0) * .2; for (const [c, k] of [[C.l, 1], [C.r, -1]]) { g.save(); g.translate(0, -5); g.rotate(a * k); g.translate(0, 5); g.fill(c.body, EO); g.restore() } g.fill(C.spring.body) } },
  // about 72 high without the brush, draw it as large as a house
  gluepot: { rim: true, draw(g, o) { const C = THING.glue(); if (!o.noBrush) { g.save(); g.translate(-4, -4); g.rotate(-.12); g.fill(C.brush.body, EO); g.restore() } g.fill(C.pot.body, EO); if (!o.thread) say(g, o.text || 'GLUE', 0, -32.6, 11.5, { align: 'center', color: o.ink || '#000', wobble: 1.2, weight: 6 }); g.fill(C.drip.body) } },
  // a film can. Standing: a disc of 60 round its middle, the label across it. opt.flat: lying, origin on the table, the label hangs over the rim
  can: { rim: true, draw(g, o, t) { const C = THING.can(); if (o.flat) { g.fill(C.flat.body, EO); if (o.text && !o.thread) { const sz = o.size || 9, w = min(112, long(o.text, sz, 'hand') + sz * 1.6), x = o.labelX || 0; g.fillStyle = o.light || '#fff'; g.beginPath(); g.moveTo(x - w / 2, -20.4); g.lineTo(x + w / 2 - 1, -20.8); g.lineTo(x + w / 2, -3); g.lineTo(x - w / 2 + 1, -2.4); g.closePath(); g.fill(); g.fillStyle = o.ink || '#000'; say(g, o.text, x, -11.4, sz, { align: 'center', color: o.ink || '#000', font: 'hand', wobble: 1, seed: 3, weight: 1.15 }) } return }
    g.fill(C.disc.body, EO); if (o.text !== undefined) { const L = layLabel(o.text, { size: o.size || 10.5, w: o.w || 92 }), w = L.W / 2 + 1, h = (L.H - L.top) / 2 + 3, y0 = -(L.top + (L.H - L.top) / 2 - 1); g.save(); g.rotate(-.035); g.fillStyle = o.light || '#fff'; g.beginPath(); g.moveTo(-w, -h - .6); g.lineTo(w - 1, -h); g.lineTo(w + .6, h - 1); g.lineTo(-w + 1, h); g.closePath(); if (!o.thread) g.fill(); g.fillStyle = o.ink || '#000'
      if (!o.thread) { const gone = o.gone ? [].concat(o.gone) : []; for (const q of L.words) if (!gone.includes(q.word.replace(/[.,]/g, ''))) say(g, q.word, q.x, q.y + y0, L.size, { align: 'center', color: o.ink || '#000', font: 'hand', wobble: 1, seed: 3 + q.line, weight: 1.15 }) } g.restore() } } },
  letterblock: { rim: true, draw(g, o) { if (o.thread) g.fill(THING.block().line); else block(g, o.text || 'S', { bare: o.bare, light: o.light }) } },
  // a sleeve with an arm in it, origin = where it was pinned to somebody. opt.id = whose, opt.bend
  coatarm: { draw(g, o, t) { const S = K.spec(o.id && o.id !== 'cat' ? o.id : 'baker'), w = sin(t * 1.2) * .05; g.rotate(w); g.fill(S.upper.body, EO); g.save(); g.translate(0, S.up); g.rotate(-(o.bend ?? .34) - w * 1.4); K.seam(g, S.fore.line, 0); g.fill(S.fore.body, EO); g.restore(); if (!o.thread) { pinHole(g, 0, 0, 2.2, o.light); pinHole(g, 0, S.up, 1.9, o.light) } } },
  // a star out of the black paper. opt.lit 0..1: with light behind it
  star5: { draw(g, o, t) { const C = THING.star5(), l = clamp(o.lit ?? 0); if (l < 1) g.fill(C.body); if (l > 0) { const a = g.globalAlpha; g.save(); g.fillStyle = o.light || '#fff'; const q = 1 + .06 * sin(t * 2.3 + (o.seed || 0)); g.scale(q, q); g.globalAlpha = a * l; g.fill(C.body); g.restore() } } },
  // opt.id, opt.turn 0..1 (1 = from behind), opt.text (pencil on the back), origin = the line
  doll: { draw(g, o, t) { doll(g, o.id || 'tilly', o, t) } },
}
PROP['coat arm'] = PROP.sleeve = PROP.coatarm
function pinHole(g, x, y, r, light = '#fff') { const c = g.fillStyle; g.fillStyle = light; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y, r * .52, 0, TAU); g.fill() }

/* ------------------------------------------------------------------ hung on the line: figures that never walked */
const dolls = new Map(), DQ = 1.6, DW = 170, DH = 262
function dollCanvas(id, back) {
  const key = id + (back ? ' back' : ''); let c = dolls.get(key); if (c) return c; const p = new K.Puppet(id, 5); p.mode = 'hung'; if (p.open !== undefined) p.open = 0; for (let i = 0; i < 20; i++) p.update(1 / 18)
  const top = topOf(id), cv = document.createElement('canvas'); cv.width = DW * DQ; cv.height = DH * DQ; const g = cv.getContext('2d'); g.setTransform(DQ, 0, 0, DQ, 0, 0); K.back(!!back); try { p.draw(g, DW / 2 - top.x, 12 - top.y, 1) } finally { K.back(false) } c = { cv, top }; dolls.set(key, c); return c
}
// highest point of the head (hat and bun included), from the feet
function topOf(id) { const S = K.spec(id); if (!S || !S.head) return { x: 0, y: -40 }; let y = 0, x = 0; for (const q of S.head.pts) if (q[1] < y) { y = q[1]; x = q[0] } if (S.hat) { let hy = 0; for (const q of S.hat.pts) hy = min(hy, q[1]); y = min(y, S.hatP[1] + hy); x = S.hatP[0] - 1 } return { x: S.neck[0] + x * .8 + 1, y: -S.hip + S.neck[1] + y } }
function doll(g, id, o, t) {
  const turn = clamp(o.turn || 0), D = dollCanvas(id, turn > .5), sw = (o.swing ?? sin(t * 1.25 + (o.seed || ageOf(id)) * 1.7) * .035), c = cos(turn * PI), kx = abs(c) < .07 ? .07 * (c < 0 ? -1 : 1) : c
  g.save(); g.rotate(sw); g.save(); g.scale(kx, 1); g.drawImage(D.cv, -DW / 2, -8, DW, DH); g.restore()
  if (turn > .5 && o.text) { // pencil, where the coat is widest
    const S = K.spec(id), Y = YEAR[ageOf(id)], low = Y ? S.hip * -1 + Y[8] : ageOf(id) ? -S.hip + 17 : -S.hip - 8, w = Y ? Y[9] : ageOf(id) ? 23 : 14, L = tr(String(o.text)).split(/\n|, ?/), fit = max(...L.map(l => long(l + ',', 1, 'hand'))), sz = o.size || min(8, w * 1.24 / fit)
    g.save(); g.scale(-kx, 1); g.translate(-(S.neck[0] - D.top.x) + (S.skirt ? 0 : 1), 4 - D.top.y + low - sz * 1.5); g.rotate(-.04); L.forEach((l, i) => say(g, l + (i < L.length - 1 ? ',' : ''), 0, (i - L.length + 1) * sz * 1.5, sz, { align: 'center', color: o.pencil || '#dcdcdc', font: 'hand', wobble: 1, seed: 5, weight: 1.15 })); g.restore() }
  if (o.peg !== false) PROP.peg.draw(g, { open: o.pegOpen || 0 }); g.restore()
}

/* ------------------------------------------------------------------ the row over the gorge */
/** Somebody lying in the row (mode 'plank'): len = from his feet to the feet of the next one, top(dx) = height of his back above his feet at distance dx. Scale 1. */
export function plankOf(id) {
  if (id === 'cat') return { len: 62, top: () => 30 }
  const S = K.spec(id), len = S.hip - S.sho[1] + arm(S) * .985 - S.an, back = []; for (const q of S.torso.pts) back.push([S.hip - q[1], AXIS - q[0]])
  return { len, top: dx => { let m = AXIS + 5; for (const [x, y] of back) if (abs(x - dx) < 9) m = max(m, y); return m } }
}
/** Feet of everybody in the row, starting at x: [{id, x, len}], dir 1 or -1. */
export function plankRow(ids, x = 0, dir = 1, scale = 1) { return ids.map(id => { const q = { id, x, len: plankOf(id).len * scale }; x += q.len * dir; return q }) }

/** The ages take a moment to cut. Call it under a title card, from = first age. Gives the time in ms. */
export function warmAges(from = 8, to = 19) { const t = performance.now(); for (let a = from; a <= to; a++) if (a > 7) K.spec('tilly' + a); return performance.now() - t }
/** Everything that hangs on the line, drawn once and kept (0.45 MB each side). */
export function warmDolls(ids = [...AGES, 'amsel']) { const t = performance.now(); for (const id of ids) { dollCanvas(id); dollCanvas(id, true) } return performance.now() - t }
export function dropDolls() { dolls.clear() }

/** Called once by puppets.js. */
export function partTwo(kit, { addCast, addMode, addHold, addProp }) {
  K = kit; K.MORE.brolly = brolly; K.MORE.also = also; K.MORE.alsoPaint = alsoPaint
  for (let a = 8; a < 20; a++) { const Y = YEAR[a], h = round(Y[0] - Y[3] + 38 * Y[7] + 11); addCast('tilly' + a, { name: 'TILLY', role: 'a girl with a kite', h, walk: Y[11], run: Y[12], hold: a === 19 ? 'suitcase' : null, kid: a < 13, age: a }, () => tilly(a)) }
  addCast('amsel', { name: 'HERR AMSEL', role: 'eleven pictures', h: 178, walk: 36, run: 84, hold: 'umbrella', open: 0 }, amsel)
  for (const k in MODE) addMode(k, MODE[k]); for (const k in HOLD) addHold(k, HOLD[k]); for (const k in PROP) addProp(k, PROP[k])
}
