// Jointed black paper puppets for NITRATE. Everything here is card, scissors and pins:
// pieces are written as short point lists, cut into small irregular facets, joined at round pins.
// Origin of a puppet = its feet. x forward (to the right when facing is +1), y down.
import { clamp, lerp, smooth, hash, rnd, TAU } from './const.js'
import { tr } from './lang.js'
import { partTwo } from './puppets2.js'

const { sin, cos, abs, max, min, PI, hypot, atan2, acos, sqrt, exp, sign, floor, ceil, round } = Math

/* ------------------------------------------------------------------ scissors */
// Point list: 'x,y' = a sharp corner, 'x,ys' = the scissors go round a curve here.
let cutSeed = 1
const parse = str => str.trim().split(/\s+/).map(k => { const s = k.endsWith('s'); const [x, y] = (s ? k.slice(0, -1) : k).split(',').map(Number); return [x, y, s] })
function facets(pts, step = 5.5, rough = .22) {
  const out = [], n = pts.length
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i + n - 1) % n], a = pts[i], b = pts[(i + 1) % n], p3 = pts[(i + 2) % n]
    out.push([a[0], a[1]])
    const L = hypot(b[0] - a[0], b[1] - a[1])
    if (!a[2] && !b[2]) { // a long straight cut is never perfectly straight
      if (L > 26) { const u = .35 + .3 * hash(cutSeed++), o = (hash(cutSeed++) - .5) * rough * 2.4; out.push([lerp(a[0], b[0], u) - (b[1] - a[1]) / L * o, lerp(a[1], b[1], u) + (b[0] - a[0]) / L * o]) }
      continue
    }
    const ta = a[2] ? [(b[0] - p0[0]) * .5, (b[1] - p0[1]) * .5] : [b[0] - a[0], b[1] - a[1]]
    const tb = b[2] ? [(p3[0] - a[0]) * .5, (p3[1] - a[1]) * .5] : [b[0] - a[0], b[1] - a[1]]
    const m = max(2, min(9, round(L / step)))
    for (let j = 1; j < m; j++) {
      const u = (j + (hash(cutSeed++) - .5) * .5) / m, u2 = u * u, u3 = u2 * u
      const h0 = 2 * u3 - 3 * u2 + 1, h1 = u3 - 2 * u2 + u, h2 = -2 * u3 + 3 * u2, h3 = u3 - u2
      out.push([h0 * a[0] + h1 * ta[0] + h2 * b[0] + h3 * tb[0] + (hash(cutSeed++) - .5) * rough, h0 * a[1] + h1 * ta[1] + h2 * b[1] + h3 * tb[1] + (hash(cutSeed++) - .5) * rough])
    }
  }
  return out
}
const trace = (path, pts) => { path.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) path.lineTo(pts[i][0], pts[i][1]); path.closePath() }
const toPts = s => typeof s === 'string' ? parse(s) : s
// holes may be nested lists; a single hole is a string or a list of points
const eachHole = h => typeof h === 'string' ? [h] : !h.length || typeof h[0] === 'number' ? [] : typeof h[0] !== 'string' && typeof h[0][0] === 'number' ? [h] : h.flatMap(eachHole)
// a piece of card: outline (for the seam) and body (outline plus holes, filled with evenodd)
function card(outline, ...holes) {
  const o = facets(toPts(outline)), line = new Path2D(), body = new Path2D()
  trace(line, o); trace(body, o)
  for (const h of eachHole(holes)) { const q = toPts(h); trace(body, q.raw ? q : facets(q, 2.6, .12)) }
  return { line, body, pts: o }
}
// holes
const dot = (x, y, r, n = 7) => { const a = hash(cutSeed++) * 6, p = []; for (let i = 0; i < n; i++) { const w = a + i / n * TAU; p.push([x + cos(w) * r, y + sin(w) * r]) } p.raw = 1; return p }
const ring = (x, y, r1, r2, n = 12) => [dot(x, y, r1, n), dot(x, y, r2, n)]
const dia = (x, y, w, h, k = 0) => { const p = [[x + k, y - h], [x + w, y], [x - k, y + h], [x - w, y]]; p.raw = 1; return p }
const tri = (x, y, w, h) => { const p = [[x, y - h], [x + w, y], [x - w, y]]; p.raw = 1; return p }
const slit = (x1, y1, x2, y2, w = 1.1) => { const l = hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / l * w * .5, ny = (x2 - x1) / l * w * .5, mx = (x1 + x2) / 2, my = (y1 + y2) / 2; const p = [[x1, y1], [mx + nx, my + ny], [x2, y2], [mx - nx, my - ny]]; p.raw = 1; return p }
const bar = (x1, y1, x2, y2, w = 1.4) => { const l = hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / l * w * .5, ny = (x2 - x1) / l * w * .5; const p = [[x1 + nx, y1 + ny], [x2 + nx, y2 + ny], [x2 - nx, y2 - ny], [x1 - nx, y1 - ny]]; p.raw = 1; return p }
const row = (n, x1, y1, x2, y2, f) => { const o = []; for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) : .5; o.push(f(lerp(x1, x2, u), lerp(y1, y2, u), i)) } return o }
const star5 = (x, y, r, q = .45, n = 5, a0 = -PI / 2) => { const p = []; for (let i = 0; i < n * 2; i++) { const w = a0 + i / n * PI, k = i % 2 ? r * q : r; p.push([x + cos(w) * k, y + sin(w) * k]) } p.raw = 1; return p }
const heart = (x, y, r) => [[x, y + r, 0], [x - r, y - r * .2, 1], [x - r * .5, y - r * .85, 1], [x, y - r * .35, 0], [x + r * .5, y - r * .85, 1], [x + r, y - r * .2, 1]]
// a limb: rows of [y, back, front], end = points of the hand from thumb side to back
const limb = (rows, end = [], ...holes) => card([...rows.map(r => [r[2], r[0], !r[3]]), ...end, ...rows.slice().reverse().map(r => [-r[1], r[0], !r[3]])], ...holes)
const HANDS = {
  mit: (y, s = 1) => [[3, 0], [7.6, 2.5, 1], [7.6, 6, 1], [3.6, 6.2], [3.4, 10.5, 1], [0, 13, 1], [-3.8, 9.5, 1], [-3.4, 3, 1]].map(p => [p[0] * s, p[1] * s + y, p[2]]),
  long: (y, s = 1) => [[2.2, 0], [7.5, 5], [6.6, 7], [3, 5.2], [4.6, 15], [3, 15.6], [1.2, 9.6], [.6, 17], [-1, 17], [-1.4, 9.4], [-3, 14.6], [-4.4, 14], [-3.2, 5], [-2.6, 0]].map(p => [p[0] * s, p[1] * s + y, p[2]]),
  glove: (y, s = 1) => [[4.6, -3], [5, 0], [3.4, 1], [8.4, 4.5, 1], [8, 7.6, 1], [4.4, 7], [5, 13], [2.6, 14.2], [1.4, 10.6], [.8, 15], [-1.8, 14.8], [-2, 10.4], [-3.6, 13], [-5, 11.6], [-4, 3], [-5, 0], [-5, -3]].map(p => [p[0] * s, p[1] * s + y, p[2]]),
}

/* ------------------------------------------------------------------ the cast */
export const CAST = {
  tilly:       { name: 'TILLY', role: 'a girl with a kite', h: 125, walk: 75, run: 170, hold: null },
  mayor:       { name: 'MAYOR ZWICK', role: 'a very tall mayor', h: 232, walk: 62, run: 150, hold: 'cane' },
  baker:       { name: 'HERR KRUME', role: 'the baker', h: 170, walk: 48, run: 115, hold: null },
  widow:       { name: 'FRAU AMSEL', role: 'a widow with opinions', h: 150, walk: 30, run: 80, hold: 'parasol' },
  professor:   { name: 'PROFESSOR QUILL', role: 'a man of science', h: 205, walk: 66, run: 170, hold: null },
  constable:   { name: 'CONSTABLE BOLT', role: 'the law', h: 200, walk: 64, run: 150, hold: null },
  fiddler:     { name: 'JASPER', role: 'a fiddler passing through', h: 190, walk: 70, run: 165, hold: 'violin' },
  lamplighter: { name: 'OLD WICK', role: 'he lights the lamps', h: 172, walk: 38, run: 90, hold: 'pole' },
  cat:         { name: 'SOOT', role: 'nobody owns him', h: 45, walk: 55, run: 210, hold: null },
}

const SPEC = {}
const eyeAt = (x, y, w, h = w * .8) => [[x - w, y + h * .15, 0], [x - w * .1, y - h, 1], [x + w, y - h * .1, 0], [x, y + h * .8, 1]]

SPEC.tilly = () => ({
  hip: 41, th: 18, sh: 18, an: 5, hipX: 2.5, tor: 36, sho: [1.5, -29], up: 15, fo: 14, fist: 7,
  S: 74, duty: .56, lift: 9, sp0: .02,
  thigh: limb([[-4, 4, 4], [0, 5, 5], [10, 4.6, 4.8], [18, 3.6, 3.8], [21, 2, 2]]),
  shin: limb([[-3.5, 2, 2], [0, 3.8, 3.8], [5, 4.6, 3.6], [6, 5.6, 4.6, 1], [8, 5.4, 4.6, 1], [14, 4.2, 4], [19, 4.4, 4.2]], [], row(3, 1.4, 9.6, 1.6, 16, (x, y) => slit(x - 1.4, y, x + 1.8, y - .4, 1))),
  foot: card('-5,-4 4,-4 6,-1s 12,.6s 14,3.6s 13,5 -5.6,5 -6,1'),
  torso: card('-5,6 -9,-6s -9,-22s -7,-31s -5,-36 -6,-39 0,-37s 7,-39 6,-35 8.4,-28s 9.6,-14s 8,6'),
  skirt: card('-5,-24 -11,-10s -17,6s -26,26 -22,29.5 -17.5,27 -13,30.4 -8,27.8 -3,31 2,28 7,30.8 12,27.6 17,30 21,27 25.5,28 17,6s 9.5,-12s 6,-24',
    row(4, 7.2, -10, 13.5, 13, (x, y) => dot(x - 2.4, y, 1.5)), row(6, -19.5, 21.5, 18.5, 22, (x, y) => dia(x, y, 1.7, 2.6)), slit(-9, 4, -1, 6, 1.6), row(5, -16.5, 16.6, 15, 17, (x, y) => dot(x, y, .8, 5))),
  skP: [0, -10], skK: 1, over: 1,
  upper: limb([[-4.5, 2.5, 2.5], [0, 5, 4.8], [8, 4.8, 4.8], [15, 4, 4.2], [18, 2, 2]]),
  fore: limb([[-3.5, 2.4, 2.4], [0, 4.2, 4.2], [8, 4.6, 4.6], [12, 5.2, 5, 1], [12.4, 3, 2.8, 1]], HANDS.mit(12.5, .72)),
  neck: [0.5, -34],
  head: card('-5,4 -5,-3 -11,-7s -16,-16s -14.6,-28s -6,-36.5s 4,-38.5s 13.4,-34 17.6,-25.6 13.6,-28 15.2,-23 13.6,-20.4 20.6,-19.6s 20.4,-16.2s 14.8,-14.8 17,-12s 13.6,-10.2 4,-7 5,4',
    [eyeAt(8.2, -20, 3.4, 3.2)], slit(-13, -21, 2, -33, 1.3), slit(-14, -17, -2, -27, 1)),
  jaw: card('13.4,-10.4 16,-8.6s 12.4,-3s 4,-.6s -3,-5 -1,-12 6,-11'), jawP: [1, -9],
  eye: [8.2, -20, 1.6], earY: -16,
  braid: card('0,-4.4 -6,-5.6s -10,-3 -15,-6s -20,-2.8 -25,-5.4s -29,-1.6 -35,-7.6 -34,-1 -42,-4.6 -39,1 -43,5 -34,2.6 -35.6,7.6 -29,2 -25,5s -20,2.4 -15,5.4s -10,2.6 -6,5s 0,3.6', slit(-8, -3.6, -4, 3, 1.1), slit(-17.4, -3.6, -13, 3.4, 1.1), slit(-26.6, -3, -22.6, 3, 1.1)),
  braids: [[-12.5, -20, -.5], [-9, -21, .22]],
  hang: [-6, -78], headY: 96, hatP: null,
})

SPEC.mayor = () => ({
  hip: 94, th: 44, sh: 44, an: 6, hipX: 2, tor: 57, sho: [-1, -48], up: 31, fo: 31, fist: 9,
  S: 118, duty: .6, lift: 17, sp0: -.05, hd0: -.1,
  thigh: limb([[-5, 3, 3], [0, 6, 5.6], [16, 5, 5], [36, 3.4, 3.4], [44, 3.6, 3.8], [48, 2, 2]]),
  shin: limb([[-4, 2.4, 2.4], [0, 3.8, 3.8], [12, 4.4, 3], [30, 2.6, 2.6], [40, 2.8, 3.2, 1], [41, 4.4, 4.4, 1], [46, 4.4, 4.6]], [], [slit(-2, 5, -1.4, 34, .9)]),
  foot: card('-5,-3 4,-4 9,-.6s 19,2.4s 24,3.6 23,6 6,6 3,4.6 -1,6 -6,6 -6,1'),
  torso: card('-6,7 -8.4,-6s -6.6,-22s -10.6,-38s -8,-51s -4,-55 -6,-62 -1,-59 6,-63 5,-55 9.4,-49s 14.6,-38s 11.6,-24s 6,-11s 8,0 7,7',
    row(4, 8.6, -34, 4.6, -7, (x, y) => dot(x, y, 1.1)), slit(3, -54, 6.6, -30, 1.6), row(5, -4, -50, 1.6, -33, (x, y) => dia(x, y, 1.3, 1.6)), star5(3, -27.6, 4.2, .5, 6)),
  tail: card('6,-8 7,4 0,10 -7,30s -13,58 -17,47 -20,55 -19,30s -14,8s -9,-9', slit(-8, 12, -14, 48, 1.2), dot(-6, 1, 1.3), dot(-1.6, 1.2, 1.3)), tailP: [-2, -6], tailK: 1,
  upper: limb([[-5, 3, 3], [0, 5.6, 5], [10, 4, 4], [24, 3.2, 3.4], [31, 3.4, 3.4], [34.5, 2, 2]]),
  fore: limb([[-3.5, 2, 2], [0, 3.6, 3.6], [14, 3.2, 3.2], [24, 3.8, 3.8, 1], [25, 5, 5, 1], [28.6, 5, 5, 1], [29, 2.4, 2.4, 1]], HANDS.long(29, .92), [bar(-4, 26.8, 4, 26.8, .9)]),
  neck: [0, -53],
  head: card('-4.4,6 -4.4,-5 -10.6,-8s -12,-18s -9.6,-27s -2,-31.6s 6,-29s 9.4,-24 9.8,-19.6 24,-13.6 42,-2 23,-8.8 11.2,-12.6 12.4,-11.4 9,-9.4 2,-7 4,6',
    [ring(4, -18.6, 5.2, 4.1), eyeAt(4, -18.6, 2.9, 2.6)], slit(-9, -11, -4.6, -20, 1.4)),
  jaw: card('9,-9.8 11.6,-7.4 11,-3 14.6,3 17.4,12 9,3.6 3,-1 -5,-4 -4,-11 3,-11'), jawP: [-1, -9],
  eye: [4, -18.6, 1.4],
  hat: card('-17,3.4 -19.6,-1.4 -10.4,-2.4 -10.4,-26 -13.4,-58 -1,-61.6 15,-58 11.4,-28 10.6,-3.4 20.4,-4 18.4,1.6 0,4s', [bar(-9.4, -7.6, 9.8, -8.2, 2.6)], slit(-7, -14, -9, -52, 1), slit(8.4, -40, 10.6, -53, .9)), hatP: [-1.6, -26.6, -.07],
  hang: [-7, -146], headY: 172,
})

SPEC.baker = () => ({
  hip: 48, th: 21, sh: 21, an: 6, hipX: 7, tor: 58, sho: [0, -44], up: 23, fo: 21, fist: 8,
  S: 56, duty: .64, lift: 5.5, sp0: -.06, roll: .085,
  thigh: limb([[-6, 5, 5], [0, 9, 9], [10, 8, 8], [21, 6, 6], [25, 3, 3]]),
  shin: limb([[-5, 3, 3], [0, 6, 6], [9, 6.6, 5.6], [18, 5.6, 5.6, 1], [23, 5.4, 5.4]]),
  foot: card('-7,-4 5,-4 10,-1s 16,1.6s 17,4.6s 15,6 -8,6 -9,1'),
  torso: card('-14,13 -27,6s -34,-8s -33,-26s -24,-44s -11,-55s -6,-60 7,-60 14,-54s 28,-40s 37,-22s 39,-4s 32,9s 16,15s 0,14',
    slit(20, -46, 30.6, -4, 1.6), slit(31, -4, 12, -1.6, 1.4), slit(12, -1.6, -31, -13, 1.6), row(4, 11, -47, 18.6, -14, (x, y) => dot(x, y, 1.5)), row(4, 3, -45, 10, -12, (x, y) => dot(x, y, 1.5)), heart(22, 3, 5), slit(-19, -45, -29, -18, 1.4), slit(-10, -50, -14, -17, 1.2), row(8, -27, -8.4, 8, 1.4, (x, y) => dia(x, y, 1.3, 2)), slit(-22, 6, -12, 11, 1.2), slit(-6, 10, 8, 12, 1.2)),
  skirt: card('-24,6 -26,10 -24,15 -19,21 -13,18.6 -8,23 -2,20 4,24.4 10,20.6 16,23.6 21,19 27,20.6 31,9 28,5', row(7, -18, 13.4, 26, 14.6, (x, y) => dot(x, y, 1.7)), row(6, -14, 8.4, 24, 9.4, (x, y) => dia(x, y, 1, 1.5))), skP: [0, -4], skK: .5,
  bow: card('0,-1.6 -7,-9s -16,-9.4s -16,-1s -5,1.6 -12,9 -19,21 -14.6,22.6 -11.6,19 -4,6 -5,18 -8,27 -3.6,27.6 -1,16 1.6,3', [[-13.4, -5.6, 1], [-8, -6, 1], [-5, -1.6, 1], [-12, -2.6, 1]]), bowP: [-32, -14],
  upper: limb([[-6, 4, 4], [0, 9, 8.6], [8, 9.6, 9], [18, 7.4, 7.4], [23, 6, 6], [27, 3, 3]]),
  fore: limb([[-5, 3, 3], [0, 6, 6], [8, 5.6, 5.6], [13, 5, 5, 1], [14, 6.6, 6.6, 1], [18.4, 6.4, 6.4, 1], [19, 3.8, 3.8, 1]], HANDS.mit(19, .95), [bar(-5, 16.2, 5, 16.2, .9)]),
  neck: [5, -56],
  head: card('-9,8 -10,-1 -14.6,-6s -15.6,-17s -11,-28s 0,-32s 9,-29s 12.8,-23s 12,-19.6 18.4,-21.6s 23,-18s 21,-13.8s 15.4,-13.6 24,-14.6s 30.6,-20.4s 33,-26 34,-19s 29.4,-9.6s 20,-6.6s 12.6,-8.8 3,-6 9,8',
    [eyeAt(7.4, -21, 2.9, 2.7)], slit(-11.6, -11, -8.4, -18, 1.4), slit(18, -10.6, 29.6, -14, 1)),
  jaw: card('13,-9 14.6,-5.4s 15,-.6s 9,3.4s 0,4s -6,0 -4,-9 6,-10'), jawP: [0, -8],
  eye: [7.4, -21, 1.5],
  hat: card('-13.6,4 -14.4,-8 -23,-13s -25,-24s -17,-31s -10,-30 -7,-37s 3,-41s 11,-35 19,-35.6s 25,-27s 21.6,-17s 13.6,-11 13.4,2 0,5.6s', [bar(-12.4, -3.6, 12, -5, 1.2)], slit(-9, -11, -14.6, -24, 1.4), slit(-1, -11, -1.6, -31, 1.5), slit(7.6, -11.6, 13, -26, 1.4)), hatP: [-1.4, -29, -.1],
  hang: [-7, -108], headY: 126,
})

SPEC.widow = () => ({
  hip: 60, th: 28, sh: 26, an: 6, hipX: 3, tor: 44, sho: [0, -31], up: 21, fo: 21, fist: 8,
  S: 34, duty: .7, lift: 3, sp0: .42, hd0: -.24, headFront: true,
  thigh: limb([[-4, 3, 3], [0, 5, 5], [28, 4, 4], [31, 2, 2]]),
  shin: limb([[-3, 2, 2], [0, 4, 4], [14, 4, 3.6], [27, 3.2, 3.2]], [], row(3, 0, 14, 0, 24, (x, y) => dot(x + 1, y, .8, 5))),
  foot: card('-4,-4 3,-4 7,0s 15,2.6s 17,5 16,6 3,6 1,4.6 -1.6,6 -5.6,6 -5,0'),
  torso: card('-7,6 -10,-6s -17,-20s -18,-33s -10,-44s 2,-47s 9,-43 14,-35s 13.6,-22s 8,-8s 8,6',
    row(4, 10.4, -32, 6.4, -9, (x, y) => dot(x, y, 1.2)), slit(-14, -27, 6, -20, 1.4), row(6, -14.4, -22, 3, -16, (x, y) => tri(x, y + 3, 1.5, 3.4)), dia(9.6, -38.6, 2, 2.6)),
  skirt: card('7,-7 -8,-8 -20,-9s -31,-4s -35,7s -30,15 -36,22s -33,31 -38,42s -42,53 -38,57.6 -33.6,54.6 -29,58 -24,55 -19,58.4 -14,55.4 -9,58.6 -4,55.6 1,58.6 6,55.4 11,58.4 16,55 21,57.6 26,53 21,34s 12.6,12s',
    slit(-30, 9, -8, -1, 1.7), slit(-31.6, 25, -6, 13, 1.7), slit(-34, 40, -4, 29, 1.6), row(9, -33, 49, 20.6, 49.6, (x, y) => tri(x, y + 1.6, 2.1, 5)), row(8, -29.6, 42.4, 15.6, 43, (x, y, i) => dot(x, y + (i % 2) * .4, 1)), row(7, 4, 0, 14.4, 35, (x, y) => dia(x, y, 1, 1.9))), skP: [0, -2], skK: .45,
  upper: limb([[-5, 3, 3], [0, 7.4, 7], [8, 7, 7], [17, 4.4, 4.4], [21, 4, 4], [24, 2, 2]]),
  fore: limb([[-4, 2, 2], [0, 4, 4], [9, 3.4, 3.4], [14, 5.6, 6, 1], [16.6, 4.6, 5, 1], [17, 2.4, 2.4, 1]], HANDS.long(17, .74)),
  neck: [6, -40],
  head: card('-6,5 -6,-3 -11,-9s -11.6,-20s -5,-28s 4,-28.6s 9.6,-24 9.4,-24 10.2,-19.4 18.6,-17.6s 23.4,-13s 22.4,-10.4 18.4,-12.6 12.6,-12.6 13.8,-10.2 9.6,-8.4 2,-6 5,5',
    [eyeAt(7, -17, 2.9, 2.3)], slit(1, -12, 5, -8.6, .9)),
  jaw: card('9,-9.4 12.2,-8 11.4,-5 17,-2s 15.4,2s 9,2s 0,0s -5,-3 -3,-10 4,-11'), jawP: [-1, -8],
  eye: [7, -17, 1.3],
  hat: card('2,9 -1,12.6s -10,10s -16,2s -17,-9s -10,-19.6s 1,-22s 8,-19.6s 13.4,-15.4 10.6,-13.4 12.6,-10.6 8.8,-9 9.6,-6 5.6,-5.4 6,-2.4 3,-1.6 3.6,2', slit(8, -15, 2.4, 6, 1.5), row(6, -11.6, 6, 1, -15, (x, y) => dot(x - 1, y, 1.3)), slit(-12, -4, -3, -16, 1.3)), hatP: [-1.6, -19, -.1],
  plume: card('0,0 -5,-6s -14,-13s -26,-14s -35,-7 -31,-6 -36,-1 -29,-2.6 -30,2.6 -23,-2.6 -22,2 -16,-3.4 -14,1.4 -9,-2.4 -4,3', slit(-6, -4.4, -29, -8.4, 1.2)), plumeP: [-10, -37, .35],
  hang: [-13, -100], headY: 116,
})

SPEC.professor = () => ({
  hip: 101, th: 47, sh: 48, an: 6, hipX: 2, tor: 46, sho: [-1, -37], up: 28, fo: 29, fist: 9,
  S: 112, duty: .62, lift: 30, sp0: .2, hd0: -.12, stork: 1,
  thigh: limb([[-4, 3, 3], [0, 4.6, 4.6], [14, 3, 3], [40, 2.4, 2.4], [45, 3.8, 4.2], [50, 3.4, 3.6], [51.5, 2, 2]]),
  shin: limb([[-4, 2.4, 2.4], [0, 4, 4.2], [6, 2.6, 2.8], [18, 2.8, 2], [34, 2, 2, 1], [35, 3.4, 3.4, 1], [37, 3, 3, 1], [37.4, 1.8, 1.8, 1], [48, 2.4, 2.4]], [], [bar(-2.6, 36, 2.6, 36, .7)]),
  foot: card('-4,-3 3,-3 8,0s 20,2.4s 23,4.8 21,6 -5,6 -5,1'),
  torso: card('-7,8 -11,-8s -12.6,-24s -9,-38s -4,-44 -6,-49 0,-47 6,-50 5,-43 9,-37s 10,-22s 7.6,-6s 8,8',
    row(4, 6.8, -30, 5, -4, (x, y) => dot(x, y, 1.1)), slit(1.6, -44, 4, -22, 1.5), bar(-6.4, -25, .4, -26, 1.2), slit(-5, -25, -5, -32, 1), slit(-2.4, -25.6, -2.2, -34, 1)),
  tail: card('6,-14 9,-2 13,18s 16,42 11,46 7,42.6 2,47.6 -4,43 -9,49 -14,44 -21,48 -25,40 -20,16s -11,-13', slit(2, 0, 3, 38, 1.3), bar(5.6, 8, 11, 7, 1.2), bar(-15, 9, -7, 11.6, 1.5), row(3, 8, 16, 10.6, 32, (x, y) => dot(x - 1.4, y, 1)), slit(-12, 18, -15.6, 41, 1)), tailP: [0, -3], tailK: .8, tailFront: true, over: 1,
  upper: limb([[-4, 3, 3], [0, 5, 5], [10, 3.8, 3.8], [22, 3.4, 3.4], [28, 4, 3.6], [31.5, 2, 2]]),
  fore: limb([[-3.6, 2, 2], [0, 3.6, 3.6], [12, 3.2, 3.2], [24, 5, 5.4, 1], [24.6, 2, 2, 1], [27, 2, 2, 1]], HANDS.long(26, .95), dia(-.4, 5, 1.2, 2)),
  neck: [2, -42],
  head: card('-4,6 -4,-4 -9,-7s -11.4,-17s -8,-28s 1,-32.6s 8.6,-28s 11,-21 10.4,-18.6 22,-13s 27,-6.6s 24.6,-6s 17.4,-10.4s 11,-11 12.4,-9.4 9.4,-8 2,-6 3.6,6', [eyeAt(5.6, -20, 1.2, 1.2)], slit(-7, -10, -3, -16, 1.2)),
  hairB: card('4,-29 9,-37 3,-35 3,-46 -3,-37 -8,-49 -10,-37 -20,-45 -17,-34 -29,-36 -21,-27 -33,-23 -21,-20 -31,-12 -19,-13 -25,-3 -14,-7 -14,1 -7,-6 -4,-20', slit(-7, -27, -15, -36, 1.2), slit(-9, -20, -21, -22, 1.2), slit(-8, -30, -8.6, -40, 1.1), slit(-9, -14, -18, -10, 1.1)),
  jaw: card('9.4,-8.4 11.6,-6.6 10.4,-1.6s 5,.6s -4,-2 -3,-9 4,-10'), jawP: [-1, -8],
  specs: card('4.6,-20.6 -8,-19.8 -8,-18.4 4,-18.2 7,-13s 13.4,-12.6s 18,-16.6s 17.8,-22.4s 13,-26s 7,-24.8s', [dot(11.3, -19.3, 4.8, 11)]), eye: [11.3, -19.3, 1.7], bigEye: true,
  hang: [-8, -146], headY: 164,
})

SPEC.constable = () => ({
  hip: 84, th: 38, sh: 39, an: 7, hipX: 4, tor: 60, sho: [-3, -49], up: 28, fo: 26, fist: 9,
  S: 104, duty: .58, lift: 10, sp0: -.07, march: 1,
  thigh: limb([[-6, 5, 5], [0, 9, 8], [14, 9.4, 8], [30, 5.6, 5.4], [38, 5, 5], [42, 3, 3]]),
  shin: limb([[-4, 3, 3], [-1, 5, 5.4, 1], [3, 5.6, 6.2, 1], [12, 6.8, 5], [28, 4.6, 4.6], [40, 5, 5]], [], slit(-1, 6, -2, 33, 1.1)),
  foot: card('-6,-4 5,-4 10,-1s 19,1.6s 21,5s 20,7 5,7 4,5.4 1,5.4 0,7 -7,7 -7,1'),
  torso: card('-10,10 -10,0 -11.4,-9 -14,-26s -15,-42s -9,-55 -5,-57 -6,-63 6,-63 6,-57 12,-52s 21,-36s 19.4,-20s 15,-9 16,0 17,10 2,12s',
    [bar(-10, -5.4, 9.4, -5.4, 1.1), bar(-10, -.6, 9.4, -.6, 1.1)], [ring(12.6, -3, 2.9, 1.6)], row(5, 14.4, -43, 13, -13, (x, y) => dot(x, y, 1.5)), row(5, 5.6, -44, 6.4, -13, (x, y) => dot(x, y, 1.5)), [bar(-4, -59.6, 4.4, -59.6, 1.1)], star5(-3.4, -30, 4, .45)),
  skirt: card('-11,-6 -16,14s -18,24 -8,27 -2,24 4,27 14,26 20,22 17,8s 14.6,-6', slit(-4, 2, -6.6, 22, 1.2), dot(7, 6, 1.3), dot(8.4, 13, 1.3)), skP: [0, -2], skK: .5, over: 1,
  bow: card('-2,-3 2,-3 2,4 4,8 4,38 2,42 -2,42 -4,38 -4,8 -2,4', [bar(-3, 11, 3, 11, 1), bar(-3, 13.6, 3, 13.6, 1)]), bowP: [-8, -2],
  upper: limb([[-6, 3, 3], [-4, 8.6, 8, 1], [-1, 9.6, 9, 1], [8, 6.6, 6.6], [20, 5.6, 5.6], [28, 4.6, 5], [32, 3, 3]], [], row(4, -6.4, -.6, 6, -.6, (x, y) => dot(x, y, 1, 5))),
  fore: limb([[-4, 3, 3], [0, 5, 5], [10, 4.6, 4.8], [18, 5, 5, 1], [19, 6.8, 6.8, 1], [23, 6.4, 6.4, 1], [23.4, 3.4, 3.4, 1]], HANDS.glove(25, .82), [bar(-5, 21, 5, 21, .9)]),
  neck: [0, -57],
  head: card('-8,6 -8,-3 -12,-7s -13,-17s -10,-27s 0,-30s 9,-27s 12,-22.6 11.4,-20 17,-19.4s 20.6,-15.6s 17,-13.4 14,-13 24,-14.4s 32,-20.6s 32.4,-27.4s 38,-21.4s 35.6,-10.8s 25,-5.6s 13,-7.6 3,-5 8,6',
    [eyeAt(7.4, -17.6, 2.9, 2.5)], slit(-9.4, -10, -5.4, -17, 1.3), slit(16, -10.4, 30, -13.8, 1.1), slit(17, -8.2, 27, -9.4, .8)),
  jaw: card('13,-8 15.4,-5 17,1s 12,6s 2,5s -6,1 -5,-9 5,-10'), jawP: [0, -8],
  eye: [7.4, -17.6, 1.5],
  hat: card('-15,8 -18,4 -14.6,-1 -15,-12s -8,-22s -2,-24.6 -2.6,-27 -1.4,-28 .4,-42 2.6,-28 4,-27 3.4,-24.6s 11,-20s 15.4,-9s 15.4,-2 24.6,3 23,5.6 10,3.6 -4,5', [bar(-13.4, -2.6, 13.8, -3.4, 1.2)], star5(8, -12, 5, .42, 8), slit(-7, -7, -4, -20, 1)), hatP: [-1, -28.4, -.06],
  hang: [-9, -142], headY: 160,
})

SPEC.fiddler = () => ({
  hip: 86, th: 40, sh: 40, an: 6, hipX: 2.5, tor: 47, sho: [0, -38], up: 26, fo: 26, fist: 8,
  S: 104, duty: .58, lift: 14, sp0: -.03, bounce: 1,
  thigh: limb([[-5, 4, 4], [0, 6.4, 6.4], [14, 6, 5.6], [30, 4.6, 4.6], [40, 4.4, 4.6], [44, 2.4, 2.4]], [], dia(.6, 22, 2.2, 3.4)),
  shin: limb([[-4, 2.4, 2.4], [0, 4.4, 4.4], [6, 5, 4.6, 1], [8, 3.6, 3.4, 1], [18, 4, 3], [34, 2.6, 2.6], [41, 3, 3]], [], row(4, 0, 13, 0, 31, (x, y, i) => bar(-2.8, y, 2.4, y + 1.2, 1.3))),
  foot: card('-5,-4 3,-4 8,0s 17,2.6s 22,-1s 21.6,-6 25.6,-1.6s 22,5s 14,6 -5,6 -5.6,1', dot(-1, -.4, 1)),
  torso: card('-6,7 -7.6,-8s -7,-24s -9,-36s -5,-42 -7,-47 0,-45 7,-47.6 5,-42 9,-36s 9.4,-22s 6.4,-8s 7,7', row(5, 5.6, -36, 4.6, -6, (x, y) => dia(x, y, 1.2, 1.7)), [bar(-6, -1.6, 5.4, -1.6, 1.3)]),
  tail: card('5,-6 8,-1 2,6 -4,22s -8,42 -13,38 -17,51 -22,43 -28,54 -31,42 -38,46 -33,24s -20,6s -8,-5',
    dia(-7, 9, 2.6, 4), dia(-14, 17, 3.4, 5), dia(-10, 28, 3, 4.6), dia(-19, 30, 3.8, 5.6), dia(-26, 37, 3, 4.6), dia(-14, 38, 2, 3.2), dia(-23, 21, 2.2, 3.4)), tailP: [0, -38], tailK: 1.5,
  upper: limb([[-4, 3, 3], [0, 6.4, 6], [8, 7.4, 7], [16, 6, 6], [26, 3.6, 3.8], [29.5, 2, 2]], [], row(3, -3, 9, 3.4, 9, (x, y) => slit(x, y - 5, x, y + 4, 1.2))),
  fore: limb([[-3.6, 2, 2], [0, 3.8, 3.8], [10, 3.4, 3.4], [19, 3.6, 3.6, 1], [20, 5, 5.4, 1], [22.6, 4.4, 4.6, 1], [23, 2.4, 2.4, 1]], HANDS.long(23, .82)),
  neck: [.6, -42],
  head: card('-4.6,6 -5,0 -13,2 -10,-3 -17,-4 -12.4,-9 -15,-19s -9,-29s 2,-31s 9,-27s 11.6,-22 10.8,-20 19.4,-13.6 17.6,-12 12.4,-12.2 14,-10.4 11,-9 3,-6.6 4.4,6', [eyeAt(6.4, -19.6, 2.8, 2.3)], slit(-10.6, -5, -9.4, -15, 1.2), slit(-7, -3.6, -5.6, -13, 1)),
  jaw: card('11,-9.4 13.4,-8 13,-5.4 15,-2.6s 11.6,.4s 4,-.4s -4,-3 -3,-10 5,-11'), jawP: [-1, -8],
  eye: [6.4, -19.6, 1.4],
  hat: card('15,4 22,8.4s 18,-1s 11.4,-6s 9.6,-12s 1,-18s -10,-15s -13.4,-8s -22,-6s -32,2s -26,3.4s -12,3s 2,2s', [bar(-11, -5.6, 9.6, -5.4, 1.6)], slit(-6, -9, -3, -15, 1)), hatP: [-1, -24, -.1],
  plume: card('0,0 -2,-9s -10,-22s -24,-32s -37,-33 -31,-29 -38,-26 -28,-24.6 -32,-19 -22,-19.6 -23,-13 -14,-13.6 -13,-7 -7,-7 -4,2', slit(-3, -6, -29, -29, 1.3)), plumeP: [-10, -31, 0],
  hang: [-7, -132], headY: 152,
})

SPEC.lamplighter = () => ({
  hip: 72, th: 33, sh: 33, an: 6, hipX: 3.5, tor: 52, sho: [-1, -41], up: 25, fo: 24, fist: 8,
  S: 56, duty: .66, lift: 6, sp0: .16, hd0: -.02, limp: 1, headFront: true,
  thigh: limb([[-5, 4, 4], [0, 7.4, 7.4], [16, 6.6, 6.6], [33, 5, 5], [37, 3, 3]], [], [bar(-1, 19, 4.6, 18.4, 1.1), bar(-1, 25, 4, 24.6, 1.1), slit(-1.4, 18.6, -1.2, 25.4, 1), slit(4.4, 18.4, 4, 25, 1)]),
  shin: limb([[-4, 3, 3], [0, 5, 5], [12, 5.6, 5], [24, 5.6, 5.8, 1], [26, 4, 4, 1], [34, 4.2, 4.2]]),
  foot: card('-6,-5 4,-5 8,-2s 15,-.6s 18,3s 17,6 -6.6,6 -7,0'),
  torso: card('-10,9 -13,-6s -15.6,-24s -13,-40s -5,-50s 4,-52 9,-46s 12.6,-32s 11.4,-14s 11,9',
    row(4, 9, -34, 8.4, -4, (x, y) => dot(x, y, 1.3)), [bar(-10, -17, -3, -18.6, 1.2), bar(-10.6, -8.6, -3, -9.8, 1.2)], row(3, -9, -21, -4, -22, (x, y) => slit(x, y - 1.4, x + .4, y + 6, 1))),
  skirt: card('-12,-8 -17,12s -20,28 -14,26 -9,31 -3,27 3,31 9,27 15,29.6 14,8s 11.6,-8', slit(-5, 0, -8, 22, 1.3), [bar(3, 8, 10, 7, 1.3)]), skP: [0, -2], skK: .6, over: 1,
  upper: limb([[-5, 3, 3], [0, 7, 7], [10, 6.4, 6.4], [20, 5.4, 5.4], [25, 5, 5], [29, 3, 3]], [], [bar(-4, 13, 2.6, 12, 1), bar(-4, 18, 2.4, 17, 1)]),
  fore: limb([[-4, 3, 3], [0, 4.8, 4.8], [12, 5, 5], [19, 6, 6, 1], [19.6, 3, 3, 1]], HANDS.mit(20, .84)),
  neck: [5, -46],
  head: card('-7,6 -7,-3 -12,-7s -13,-17s -8,-27s 2,-29s 9,-25s 11.6,-20 18,-19.6s 22.6,-15s 20,-10.8s 13.6,-11.6 11,-10 3,-6 6,6', [eyeAt(6.4, -17.6, 2.8, 2.4)], slit(-10, -9, -7, -16, 1.2)),
  jaw: card('12,-10 13,-6s 8,0s -3,0 -4,-9 5,-10'), jawP: [0, -8],
  beard: card('13.6,-9.4 21,-8.4s 24,-2 19.6,3s 21,16s 17,31s 19.6,44s 13,58s 9,76 7,64 2,69 1.6,53s -4,42s -2,28s -8,14s -7,2s -11,-6s -8,-12 2,-9s', slit(11, 0, 9, 24, 1.5), slit(3.6, 4, 4.4, 30, 1.4), slit(14.6, 18, 11, 46, 1.4), slit(6.6, 34, 8, 60, 1.3), slit(-1, 0, 0, 16, 1.1)), beardP: [1, -6],
  eye: [6.4, -17.6, 1.4],
  hat: card('-15,4 -17.6,-3s -13,-10.6s 0,-14s 13,-11.6s 21,-4s 27,2.6s 24,5 13,2.6 0,3s', slit(-11, -5, 12, -8.4, 1.3), dot(1, -11.6, 1.2), slit(14, -1.4, 22, 1.4, .9)), hatP: [-1.4, -25, -.04],
  hang: [-10, -118], headY: 138,
})

// The second half brings more people, things and habits. They live in puppets2.js and register here, always behind the old ones.
const MORE = { mode: {}, hold: {}, prop: {} }
/** A new person: cast = a row like those in CAST, fn() = the pieces like SPEC. Only appended, so the edges of the old people stay as they are. */
export function addCast(id, cast, fn) { if (!CAST[id]) CAST[id] = cast; SPEC[id] = fn }
/** Tilly, or one of her years that still walks and stands like a child. Takes a puppet or an id. */
export const isKid = p => { const id = typeof p === 'string' ? p : p && p.id; return id === 'tilly' || !!(CAST[id] && CAST[id].kid) }
const built = {}
const spec = id => { if (!built[id]) { cutSeed = 101 + Object.keys(CAST).indexOf(id) * 997; built[id] = SPEC[id]() } return built[id] }

/* ------------------------------------------------------------------ shared scratch sheet (one canvas for all puppets) */
let sheetC = null, sheetG = null
const sheet = (w, h) => { if (!sheetC) { sheetC = document.createElement('canvas'); sheetC.width = 64; sheetC.height = 64; sheetG = sheetC.getContext('2d') } if (sheetC.width < w || sheetC.height < h) { sheetC.width = max(sheetC.width, w); sheetC.height = max(sheetC.height, h) } return sheetG }
const BOX = { l: 175, r: 175, t: 300, b: 62 }, SEAM = 2.3
let bare = false                                                // true: the back of a figure, plain paper without seams and patterns
const seam = (g, line, w = SEAM) => { if (bare) return; g.globalCompositeOperation = 'destination-out'; g.lineWidth = w; g.lineJoin = 'round'; g.stroke(line); g.globalCompositeOperation = 'source-over' }
// lay a piece down so that light falls through its holes, whatever lies behind it
const lay = (g, c) => { if (bare) { g.fill(c.line); return } g.globalCompositeOperation = 'destination-out'; g.fill(c.line); g.globalCompositeOperation = 'source-over'; g.fill(c.body, 'evenodd') }
const pin = (g, x, y, r = 2.3) => { if (bare) r *= .55; g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over'; g.beginPath(); g.arc(x, y, r * .52, 0, TAU); g.fill() }

/* ------------------------------------------------------------------ pose channels */
const K = ['px', 'py', 'rot', 'sp', 'hd', 'jaw', 'aN', 'eN', 'aF', 'eF', 'lN', 'kN', 'fN', 'lF', 'kF', 'fF', 'sk', 'skY', 'lid', 'sq', 'hop', 'shk', 'tl', 'ox', 'oy']
const SIM = new Set(['rot', 'sp', 'hd', 'aN', 'eN', 'aF', 'eF', 'lN', 'kN', 'fN', 'lF', 'kF', 'fF']) // moved by the pendulums while dangling
const blank = () => { const o = {}; for (const k of K) o[k] = 0; o.skY = 1; return o }
const FOOTED = new Set(['walk', 'run', 'idle', 'talk', 'wave', 'point', 'lookup', 'play', 'carry', 'push', 'shiver', 'cheer', 'dance', 'cower'])
const HOLD_ARM = { // near arm: shoulder, elbow (kept while standing, walking and so on)
  umbrella: [.9, 1.2], parasol: [.5, .35], cane: [.42, .42], pole: [.85, .8], kite: [1.62, .5], loaf: [.35, 1.75], lantern: [.95, .55], violin: [-.12, .25], broom: [.7, 1], fork: [.8, 1], flag: [.95, 1.1], telescope: [1.25, 1.35], sign: [.8, 1.25], ladder: [.55, 1.35], bouquet: [.45, 1.7], whistle: [1.0, 2.05], hat: [.4, 1.5],
}

const LOAD = new Set(['lantern', 'loaf', 'whistle', 'bouquet'])   // things that would hang in front of the face when the arm goes up
const id0 = (p, a, b) => isKid(p) ? a : b
class Spring { constructor() { this.a = 0; this.v = 0 } step(t, k, c, h) { this.v += (k * (t - this.a) - c * this.v) * h; this.a += this.v * h; if (this.a > 2.2) { this.a = 2.2; this.v *= -.3 } if (this.a < -2.2) { this.a = -2.2; this.v *= -.3 } } }

/* Two black papers on top of each other would be one black blot. A thread of light runs round the upper one; blended with
   'lighten' it only shows where something darker lies behind, on the bright sky there is nothing to see. */
let rimC = null, rimG = null
const RIM = '#686868'
/* sets.js empties ctx._under at the start of each picture. Only the piece of paper that really lies over an earlier one gets the
   thread, so people who stand alone cost nothing, and the see-through sheet of the seats (no _under) never gets one. */
const RIMMED = new Set(['cannon', 'cart', 'telescope', 'trunk', 'loaf', 'tophat', 'cannonball', 'kite'])
function over(ctx, x, y, w, h) {   // the part of this box that lies over earlier boxes, or null
  const U = ctx._under; if (!U) return null; let a = 1e9, b = 1e9, c = -1e9, d = -1e9
  for (const u of U) { const l = max(x, u[0]), t = max(y, u[1]), r = min(x + w, u[2]), m = min(y + h, u[3]); if (r > l && m > t) { a = min(a, l); b = min(b, t); c = max(c, r); d = max(d, m) } }
  U.push([x, y, x + w, y + h]); return c > a ? [floor(a), floor(b), ceil(c), ceil(d)] : null
}
function rim(ctx, W, H, ix, iy, r) {   // r: half the width of a body, the empty rest of the sheet does not count
  const o = over(ctx, ix + W / 2 - r, iy, r * 2, H); if (!o) return
  const x = max(0, o[0] - ix), y = max(0, o[1] - iy), w = min(W, o[2] - ix) - x, h = min(H, o[3] - iy) - y; if (w < 1 || h < 1) return
  if (!rimC) { rimC = document.createElement('canvas'); rimG = rimC.getContext('2d') } if (rimC.width < W || rimC.height < H) { rimC.width = max(W, rimC.width); rimC.height = max(H, rimC.height) }
  const g = rimG; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h); for (const [u, v] of [[-2, 0], [2, 0], [0, -2]]) g.drawImage(sheetC, x, y, w, h, u, v, w, h)
  g.globalCompositeOperation = 'source-in'; g.fillStyle = RIM; g.fillRect(0, 0, w, h); ctx.globalCompositeOperation = 'lighten'; ctx.drawImage(rimC, 0, 0, w, h, ix + x, iy + y, w, h); ctx.globalCompositeOperation = 'source-over'
}

/* The Mayor's hat after the scissors: the same hat, only half of it. Clips to the lower (0) or the upper part (1). */
const SNIP = [[-40, -25], [-4, -30.5], [-2.6, -28.6], [40, -36]], SNIPB = [[-60, -41], [2, -47], [3.4, -45], [60, -52]]
const snip = (g, up, L = SNIP) => { g.beginPath(); L.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q[0], q[1])); const y = up ? -200 : 60; g.lineTo(L[3][0], y); g.lineTo(L[0][0], y); g.closePath(); g.clip() }

export class Puppet {
  constructor(id = 'tilly', seed = 1) {
    if (!CAST[id]) id = 'tilly'
    this.id = id; this.seed = seed; this.mode = 'idle'; this.facing = 1; this.look = null; this.hold = CAST[id].hold; this.speed = 0
    this.vel = { x: 0, y: 0 }; this.hatOff = 0; this.hang = { x: 0, y: 0 }; this.headY = 0
    this.short = false; this.open = CAST[id].open; this.gait = null; this.also = null // short: the Mayor after the scissors. open: umbrella 0..1. gait: 'tiptoe' instead of walking. also: 'kite' or 'string' in the far hand
    this.t = hash(seed * 7 + id.length) * 20; this.phase = hash(seed * 13 + 5); this.mt = 0; this.calm = 0
    this._m = ''; this._f = 1; this._hf = 1; this._x = null; this._y = 0; this._b = 1; this._hat = 0; this._ld = 0; this._pv = { x: 0, y: 0 }; this._blink = 1 + hash(seed * 3) * 3
    this.cur = blank(); this.from = blank(); this.tg = blank()
    this.spr = { tail: new Spring, skirt: new Spring, bN: new Spring, bF: new Spring, beard: new Spring, plume: new Spring, bow: new Spring, prop: new Spring }
    this.W = null
    if (id === 'cat') { this.cat = new CatRig(this); this.hang.x = 16; this.hang.y = -34; this.headY = 34 }
    else { this.S = spec(id); this.headY = this.S.headY; this._setHang() }
    this.update(1e-4); this._b = 1; for (const k of K) this.cur[k] = this.tg[k]
  }
  get name() { return CAST[this.id].name }
  /** Another cut of the same person: Tilly gets a year older in the middle of a step. Step, turn, mode and thing in the hand stay. */
  become(id) {
    if (!CAST[id] || id === this.id || id === 'cat' || this.cat) return this
    const k = this._st && this.S ? spec(id).S / this.S.S : 1; this.id = id; this.S = spec(id); this.headY = this.S.headY; if (this._st) this._st *= k; this._setHang(); this._new = 1
    this._tip = 0; this._pose(this.tg, this.mode); if (this.mode !== 'dangle') Object.assign(this.cur, this.tg); this._b = 1; return this
  }
  /** where the seat is when mode is 'sit': offset from the feet to the underside of the thighs */
  get seat() { if (this.cat) return { x: 0, y: 0 }; const S = this.S; return { x: -S.th * .45 * this.facing, y: -(S.sh + S.an + S.th * .12 - 5) } }
  get cruise() { return CAST[this.id].walk }
  _setHang() { this.hang.x = this.S.hang[0] * this.facing; this.hang.y = this.S.hang[1] }
  // two bone leg: foot target in puppet space -> joint angles
  _leg(o, side, fx, lift, f) {
    const S = this.S, hx = o.px + (side === 'N' ? S.hipX : -S.hipX) * .5, hy = -S.hip + o.py
    const dx = fx - hx, dy = max(4, -S.an - lift - hy), L = S.th + S.sh, d = clamp(hypot(dx, dy), abs(S.th - S.sh) + 3, L * .9995)
    const b = atan2(dx, dy), A = acos(clamp((S.th * S.th + d * d - S.sh * S.sh) / (2 * S.th * d), -1, 1)), k = PI - acos(clamp((S.th * S.th + S.sh * S.sh - d * d) / (2 * S.th * S.sh), -1, 1))
    o['l' + side] = b + A; o['k' + side] = k; o['f' + side] = f
  }
  _gait(o, run) {
    const S = this.S, c = CAST[this.id], v = abs(this.speed) || (run ? c.run : c.walk), v0 = run ? c.run : c.walk, duty = run ? min(.42, S.duty) : S.duty
    const st = S.S * (run ? 1.45 : 1) * clamp(Math.pow(v / v0, .55), .42, 1.35), A = st * duty
    this._st = st; const L = S.hip - S.an, ph = this.phase
    let need = 0
    for (let i = 0; i < 2; i++) {
      const p = (ph + i * .5) % 1; if (p < duty) { const x = A / 2 - A * (p / duty), drop = L - sqrt(max(1, L * L * .996 - x * x)); need = max(need, drop) }
    }
    const flight = run ? (.5 - .5 * cos(ph * 2 * TAU + .4)) * S.hip * .1 : 0
    const skip = run ? 0 : S.skip ?? (this.id === 'tilly' ? 1 : 0)
    o.py = need * (run ? 1.05 : 1) + (S.march ? .2 : .6) + (run ? S.hip * .06 : 0) - (run ? flight : 0)
    let hop = 0
    if (skip) hop = max(0, sin(ph * 2 * TAU + 2.2)) * 5 * skip
    if (S.bounce) o.py += (1 + sin(ph * 2 * TAU)) * 1.1
    for (let i = 0; i < 2; i++) {
      const side = i ? 'F' : 'N', p = (ph + i * .5) % 1; let x, lift = 0, f = 0
      if (p < duty) {
        const u = p / duty; x = A / 2 - A * u
        if (u < .16) f = -.34 * (1 - u / .16) * (run ? .3 : S.id === 'widow' ? .3 : 1)
        else if (u > .7) { const w = (u - .7) / .3; f = w * w * .62; lift = sin(f) * S.an * 1.2 }
        if (f < 0) lift = -f * 1.5
      } else {
        const u = (p - duty) / (1 - duty), e = S.stork ? (u < .5 ? smooth(0, .62, u) * .62 : lerp(.548, 1, smooth(.45, 1, u))) : lerp(u, u * u * (3 - 2 * u), .7)
        x = -A / 2 + A * e
        const H = S.lift * (run ? 1.9 : 1) * clamp(v / v0, .5, 1.25)
        lift = sin(PI * Math.pow(u, S.stork ? .8 : .85)) * H + (1 - u) * sin(.62) * S.an * 1.2
        f = lerp(.62, -.34, smooth(.1, .95, u)) + (S.stork ? sin(PI * u) * .55 : 0) - (S.march ? sin(PI * u) * .3 : 0)
      }
      if (S.limp && i) lift *= .45
      this._leg(o, side, x + (run ? S.hip * .04 : 0), lift, f)
    }
    o.hop = hop
    return ph
  }
  _stand(o, spread, bend = 0) { const S = this.S; o.py = max(o.py, S.hip * .004 + bend); this._leg(o, 'N', o.px + spread, 0, 0); this._leg(o, 'F', o.px - spread, 0, 0) }
  _pose(o, m) {
    const S = this.S, t = this.t, mt = this.mt, sd = this.seed, id = this.id, L = S.hip, kid = isKid(this); if (this.gait && (m === 'walk' || m === 'run' || m === 'idle')) m = this.gait
    for (const k of K) o[k] = 0; o.skY = 1
    const br = sin(t * 1.9 + sd), mv = abs(this.speed) > 4 && m !== 'run'
    o.sp = S.sp0 + br * .012; o.hd = (S.hd0 || 0) - br * .012
    o.aN = .1 + br * .02; o.eN = .28; o.aF = -.12 - br * .02; o.eF = .3
    const U = kid ? 1.98 : id === 'mayor' ? 2.12 : id === 'baker' ? 1.94 : 2.3
    const spread = id === 'baker' ? 8 : id === 'widow' ? 5 : S.march ? 7 : L * .07 + 2
    // legs first
    if (m === 'walk' || m === 'run' || (mv && FOOTED.has(m))) {
      const run = m === 'run', ph = this._gait(o, run), s = sin(ph * TAU + .5), c2 = sin(ph * 2 * TAU)
      const sw = run ? .95 : S.sw ? S.sw : S.march ? .62 : id === 'widow' ? .12 : kid ? .8 : id === 'professor' ? .16 : id === 'mayor' ? .34 : .42
      o.aN = -s * sw + (run ? .15 : .04); o.aF = s * sw + (run ? .15 : 0)
      o.eN = run ? 1.5 : S.march ? .12 : .35 + max(0, -s) * .35; o.eF = run ? 1.5 : S.march ? .12 : .35 + max(0, s) * .35
      o.sp = S.sp0 + (run ? .26 : .035) + c2 * .02; o.hd -= run ? .14 : 0
      if (id === 'mayor' && !run) { o.sp = -.07 + c2 * .025; o.hd = -.1 - c2 * .05; o.aF = -.75; o.eF = -.0 + .9 } // one fist on the back
      if (id === 'baker') { o.rot = sin(ph * TAU + .3) * S.roll; o.aN = .5 - s * .22; o.eN = .5; o.aF = -.5 + s * .22; o.eF = .5 }
      if (id === 'widow') { o.hd += sin(ph * 2 * TAU) * .05; o.aN = .55; o.eN = 1.2; o.aF = .5; o.eF = 1.25 }
      if (id === 'professor' && !run) { o.aN = -.55 + s * .06; o.eN = 1.0; o.aF = -.62; o.eF = 1.1; const j = (ph * 2) % 1; o.hd = S.hd0 + (j < .35 ? lerp(-.2, .3, smooth(0, .35, j)) : lerp(.3, -.2, smooth(.35, 1, j))); o.sp = .2 + c2 * .05 } // hands behind the back, head goes like a pigeon
      if (id === 'fiddler') { o.sp = -.06 + c2 * .05; o.hd = s * .1; o.rot = s * .03 }
      if (id === 'lamplighter') { o.rot = sin(ph * TAU) * .05; o.sp = S.sp0 + .05 + sin(ph * TAU) * .05 }
      if (id === 'constable' && !run) { o.sp = -.1; o.hd = .02 + c2 * .02 }
      if (kid && !run) { o.sp = .02 + c2 * .05; o.hd = -.06 - c2 * .06 }
    } else if (FOOTED.has(m)) { o.px = sin(t * .5 + sd) * 1.2; this._stand(o, spread) }
    const glance = this._glance(); if (m === 'idle') o.hd += glance * .22
    if (m === 'idle') {
      if (id === 'mayor') { o.aF = -.7; o.eF = .95 }
      if (id === 'baker') { o.aN = .5 + br * .03; o.eN = .95; o.aF = -.45; o.eF = .4 }
      if (id === 'widow') { o.aN = .5; o.eN = 1.3; o.aF = .45; o.eF = 1.4 }
      if (id === 'professor') { o.aN = -.5; o.eN = .95; o.aF = -.6; o.eF = 1.05 }
      if (id === 'constable') { o.aN = -.62 + br * .02; o.eN = 1.25; o.aF = -.7; o.eF = 1.3; o.sp -= .02 + br * .015 }
      if (kid) { const w = sin(t * 1.3 + sd); o.rot = w * .025; o.aN = -.25 + w * .12; o.aF = -.32 - w * .12; o.eN = .15; o.eF = .15 }
      if (id === 'fiddler') { o.aN = .1; o.eN = .4; o.aF = -.5; o.eF = 1.2; o.px += 2; this._leg(o, 'F', -10, 0, 0); this._leg(o, 'N', 13, 1 + max(0, sin(t * 5)) * 2, -.12 - max(0, sin(t * 5)) * .1) }
      if (id === 'lamplighter') { o.aF = -.2; o.eF = .35 }
    }
    const h = this.hold && HOLD_ARM[this.hold]
    if (h && (m === 'idle' || m === 'walk' || m === 'lookup' || m === 'shiver' || m === 'run' || m === 'cower' || (m === 'talk' && this.hold !== 'violin'))) {
      const sw = m === 'walk' ? sin(this.phase * TAU + .5) : 0
      o.aN = h[0] - S.sp0 * .5 + (this.hold === 'cane' || this.hold === 'parasol' ? -sw * .26 : sw * .03) + br * .015; o.eN = h[1]
      if (this.hold === 'ladder') { o.aF = h[0]; o.eF = h[1] }
      if (this.hold === 'violin') { o.aF = .5 + sw * .1; o.eF = .55 }
      if (this.hold === 'bouquet') { o.aF = .5; o.eF = 1.6 }
    }
    if (m === 'idle' && mt > 1.2 && !mv) this._habit(o, spread)
    const q = sin(t * 26 + sd * 5)
    switch (m) {
      case 'sit': { const lk = sin(t * 1.4 + sd) * .06, R = S.th + S.sh   // down on the ground (or on the palm), knees drawn up, like children in front of a puppet theatre
        o.py = S.hip - max(S.an + 5, id === 'baker' ? 13 : id === 'constable' ? 11 : 8); o.px = -R * .3; this._leg(o, 'N', o.px + R * .66, 0, 0); this._leg(o, 'F', o.px + R * .76, 0, 0); o.tl = 1.35; o.sk = .7; o.skY = .8
        o.sp = S.sp0 * .6 + .08 + lk * .4 + br * .015; o.aN = .95 + lk; o.eN = .4; o.aF = .85 + lk; o.eF = .5; o.hd = (S.hd0 || 0) - .16 + glance * .2; break }
      case 'sleep': { o.px = -4; o.py = S.hip - (id === 'baker' ? 13 : id === 'constable' ? 11 : 8); const b = sin(t * 1.15); o.lN = 1.75; o.kN = 1.05; o.lF = 1.5; o.kF = .4; o.fN = -.2; o.fF = -.5; this._leg(o, 'N', o.px + (S.th + S.sh) * .84, 1, -1.05); this._leg(o, 'F', o.px + (S.th + S.sh) * .95, 1, -1.25); o.tl = 1.35; o.sp = .14 + b * .035; o.hd = .5 - b * .07; o.aN = .55; o.eN = .85; o.aF = .4; o.eF = 1; o.lid = 1; o.sk = .7; o.skY = .8; o.jaw = .1 + max(0, b) * .18; break }
      case 'fall': { const a = t * 13; o.sp = -.12 + sin(a * .5) * .1; o.hd = -.25; o.jaw = .5; o.aN = U + sin(a) * .5; o.eN = .3 + cos(a) * .3; o.aF = -U + .1 + sin(a + 2) * .5; o.eF = .3; o.lN = .75 + sin(a * .9) * .5; o.kN = .9 + cos(a * .9) * .5; o.lF = -.25 - sin(a * .9) * .5; o.kF = .8 - cos(a * .9) * .4; o.fN = .5; o.fF = .7; break }
      case 'land': { const c = mt < .09 ? smooth(0, .09, mt) : exp(-(mt - .09) * 6) * cos((mt - .09) * 11), w = max(c, -.16); o.py = S.hip * .42 * w; o.sp = S.sp0 + .5 * w; o.hd = -.4 * w; o.aN = .3 + 1 * w; o.eN = .4; o.aF = -.4 - 1.1 * w; o.eF = .25; this._stand(o, spread + 7 * max(0, w)); o.lid = w > .5 ? 1 : 0; o.jaw = w > .2 ? .25 : 0; o.sq = .05 * w; break }
      case 'cower': { o.py = S.hip * (.42 + q * .006); o.px = -6; o.sp = .74 + q * .018; o.hd = .42 + q * .02; if (this.hold !== 'umbrella') { o.aN = 2.35 + q * .04; o.eN = 1.75 } o.aF = 2.15 - q * .04; o.eF = 1.9; this._stand(o, spread + 2, o.py); o.lid = sin(t * 1.7) > .2 ? 0 : 1; o.jaw = .12; o.shk = 1; o.sk = .2; o.skY = .68; break }
      case 'shiver': { o.py = S.hip * .07; o.sp = S.sp0 + .2 + q * .02; o.hd = .2 + q * .03; if (!h) { o.aN = .62 + q * .03; o.eN = 1.95 } o.aF = .5 - q * .03; o.eF = 2.1; this._stand(o, 3, o.py); o.shk = 1.5; o.jaw = .05 + .07 * q; break }
      case 'kneel': { const g = sin(t * 1.6 + sd); o.py = S.hip - S.th - 4.5; o.px = 0; o.lN = .06; o.kN = 1.6; o.fN = 2.95; o.lF = 1.5; o.kF = 1.5; o.fF = 0; o.sp = .02 + g * .05; o.hd = -.38 - g * .04; o.aN = 1.15 + g * .12; o.eN = 1.05; o.aF = 1.05 + g * .12; o.eF = 1.15; o.sk = .3; o.skY = .62; break }
      case 'cheer': { const b = abs(sin(t * 5.4 + sd)), a = sin(t * 10.8 + sd); o.hop = b * S.hip * .16; o.py = (1 - b) * S.hip * .1; this._stand(o, spread + 2, o.py); if (b > .5) { o.kN += .3 * b; o.fN = .5 * b; o.fF = .45 * b } o.aN = U + a * .2; o.eN = .42 + a * .16; o.aF = (this.hold === 'violin' ? -1.42 : -U) + a * .2; o.eF = -.25; if (h && LOAD.has(this.hold)) { o.aN = 1.5 + a * .16; o.eN = .12 } o.sp = -.08; o.hd = -.24 + a * .05; o.jaw = .42; break }
      case 'lookup': { o.sp = S.sp0 - .16; o.hd = (S.hd0 || 0) - .5 + sin(t * .7) * .05; o.jaw = .18; if (!h) { o.aN = 1.75; o.eN = 1.95 } o.aF = -.35; o.eF = .5
        if (kid) { const w = sin(t * 1.3 + sd) * .05; if (!h) { o.aN = -.42 + w; o.eN = .1 } o.aF = -.58 - w; o.eF = .1; o.hd -= .1; o.sp += .05 } else if (!h && id === 'baker') { o.aN = .55; o.eN = 1.05 } else if (!h && id === 'constable') { o.aN = 1.12 + br * .03; o.eN = .72; o.aF = -.6; o.eF = .9 } // small arms do not reach over big heads: the chin does the work
        if (!mv) this._leg(o, 'F', -spread - 7, 0, .1); break }
      case 'wave': { const w = sin(t * 8.5); if (h && (LOAD.has(this.hold) || this.hold === 'umbrella')) { o.aN = h[0]; o.eN = h[1]; o.aF = (id === 'widow' ? 2.2 : 1.86) + w * .06; o.eF = .12 + w * .36 } else { if (kid || id === 'baker') { o.aN = 1.74 + w * .1; o.eN = .1 + w * .3; o.rot += w * .018 } else { o.aN = U - .1 + w * .08; o.eN = .55 + w * .5 } o.aF = -.2; o.eF = .4 } o.hd -= .1; o.sp -= .05; o.rot += w * .012; o.jaw = .12; break }
      case 'talk': { this._talk(o, t + sd * 3, h); break }
      case 'dance': { this._dance(o, t, spread); break }
      case 'carry': { o.aN = 1.15 + br * .03; o.eN = .62; o.aF = 1.05 + br * .03; o.eF = .7; o.sp = S.sp0 - .07; break }
      case 'point': { const j = max(0, sin(t * 2.6)) * .08; o.aN = PI / 2 + j - (this.look ? this._ld : 0) + S.sp0 + .1; o.eN = -.02; if (this.look && this._hf < 0) { o.aN = -PI / 2 - j + this._ld; o.aF = .35 } // he points over his shoulder
        o.aF = -.55; o.eF = 1.15; o.sp = S.sp0 + .1 + j * .5; o.hd -= .08; o.jaw = .14 + .2 * max(0, sin(t * 7)); if (!mv) { o.px = 5; this._stand(o, spread + 6, 2); o.py += 1 } break }
      case 'play': { const b = sin(t * 6.4), c = sin(t * 1.6); o.sp = S.sp0 - .02 + c * .09; o.hd = .2 + c * .05; o.aF = 1.62; o.eF = .42 + sin(t * 3.1) * .06; o.aN = .5 + b * .2; o.eN = 1.42 - b * .42; o.lid = c > .1 ? 1 : 0; if (!mv) { o.px = c * 4; this._leg(o, 'F', -9, 0, 0); this._leg(o, 'N', 13, max(0, sin(t * 6.4)) * 3, -max(0, sin(t * 6.4)) * .3); o.py = 2.4 } break }
      case 'push': { o.sp = .55 - S.sp0 * .4; o.hd = -.3; o.aN = 1.15; o.eN = .22; o.aF = 1.05; o.eF = .3; if (!mv) { o.px = -4; o.py = S.hip * .1; this._leg(o, 'N', 6, 0, 0); this._leg(o, 'F', -S.hip * .42, 3, .4); } break }
      case 'climb': { const a = this.speed ? this.phase * TAU : t * 4.5, s = sin(a); o.py = S.hip * .12; o.sp = .06; o.hd = -.3; o.aN = 2.25 + s * .4; o.eN = .75 - s * .4; o.aF = 2.25 - s * .4; o.eF = .75 + s * .4; this._leg(o, 'N', 9, S.hip * .16 * (1 + s), 0); this._leg(o, 'F', 9, S.hip * .16 * (1 - s), 0); break }
      case 'dangle': this._dangle(o); break
      default: MORE.mode[m]?.pose?.(this, o, spread, br, glance)
    }
    if (S.act) S.act(this, o, m, br)
    MORE.hold[this.hold]?.arms?.(this, o, m); if (this.also) MORE.also(this, o, m)
    if (this.hold === 'whistle' && m !== 'dangle' && m !== 'fall') { this._reach(o, 'N', 16, -8, 1); o.jaw = .06 }
    const u = max(this._hat, this._tip || 0)
    if (u > .01 && S.hat && this.hold !== 'hat' && m !== 'dangle' && m !== 'fall') this._reach(o, this.hold && this.hold !== 'violin' ? 'F' : 'N', S.hatP[0] + 15 + u * 12, S.hatP[1] + 1 - u * 13, smooth(0, .3, u))
    if (this.hold === 'telescope' && (m === 'idle' || m === 'lookup')) { o.aF = o.aN + .22; o.eF = .5 }
  }
  // hand to a point on the head (given in head space), weight w; elbow points down and forward
  _reach(o, side, hx, hy, w) {
    const S = this.S, c = cos(o.hd), n = sin(o.hd), dx = S.neck[0] + hx * c - hy * n - S.sho[0], dy = S.neck[1] + hx * n + hy * c - S.sho[1], A = S.up, B = S.fo + S.fist * .75, d = clamp(hypot(dx, dy), abs(A - B) + 2, (A + B) * .995)
    let b = atan2(dx, dy); if (b < -.6) b += TAU
    const a = b - acos(clamp((A * A + d * d - B * B) / (2 * A * d), -1, 1)), e = PI - acos(clamp((A * A + B * B - d * d) / (2 * A * B), -1, 1)), i = 'a' + side, j = 'e' + side
    o[i] = lerp(o[i], a, w); o[j] = lerp(o[j], e, w)
  }
  // hand to a point in puppet space, weight w; bend 1: the elbow points down and forward, -1: up and back
  _grab(o, side, X, Y, w = 1, bend = 1) {
    const S = this.S, c = cos(o.sp), n = sin(o.sp), dx = X - (o.px + S.sho[0] * c - S.sho[1] * n), dy = Y - (-S.hip + o.py + S.sho[0] * n + S.sho[1] * c), A = S.up, B = S.fo + S.fist * .8, d = clamp(hypot(dx, dy), abs(A - B) + 2, (A + B) * .998)
    let b = atan2(dx, dy); if (b < -1.3) b += TAU
    const a = b - bend * acos(clamp((A * A + d * d - B * B) / (2 * A * d), -1, 1)) + o.sp, e = bend * (PI - acos(clamp((A * A + B * B - d * d) / (2 * A * B), -1, 1))), i = 'a' + side, j = 'e' + side
    o[i] = lerp(o[i], a, w); o[j] = lerp(o[j], e, w)
  }
  _habit(o, spread) {
    const P = 6.4 + hash(this.seed * 5) * 2.4, u = (this.t + this.seed * 1.9) % P, D = 2.1; if (u > D) return
    const e = smooth(0, .28, u) * (1 - smooth(D - .35, D, u)), w = sin(u * 15), S = this.S, to = (k, v) => { o[k] = lerp(o[k], v, e) }, free = !this.hold
    switch (isKid(this) ? 'tilly' : this.id) {
      case 'tilly': { const k = sin(clamp((u - .3) / .5) * PI); this._leg(o, 'N', o.px + spread - 7 * e + 17 * k, 5 * k + 1.5 * e, .3 * e - .5 * k); o.sp -= .07 * k; if (free) { to('aN', -.5); to('aF', -.45) } to('hd', .3); break } // kicks a pebble
      case 'mayor': { const k = max(0, sin(u * 9)) * e; if (this.hold === 'cane') { o.aN += k * .16; o.eN += k * .1 } to('hd', -.32); o.sp -= .05 * e; break } // taps his cane, chin up
      case 'baker': if (free) { to('hd', -.12); this._reach(o, 'N', 25 + w * 1.6, -15 - w * 2, e) } break // twirls the moustache
      case 'widow': o.hd += w * .09 * e; if (!free) { o.aN += max(0, w) * .13 * e; o.eN += max(0, w) * .16 * e } break // tuts
      case 'professor': if (free) { to('aN', 2.35 + w * .05); to('eN', 1.75 + w * .16); to('hd', .3) } break // scratches the explosion
      case 'constable': { const k = (.5 - .5 * cos(u * 6)) * e; this._leg(o, 'N', o.px + spread, k * 4, k * .42); this._leg(o, 'F', o.px - spread, k * 4, k * .42); o.py -= k * 3.4; this._leg(o, 'N', spread + o.px, k * 4, k * .42); this._leg(o, 'F', o.px - spread, k * 4, k * .42); o.sp -= .05 * k; break } // up on his toes
      case 'fiddler': if (this.hold !== 'hat') this._tip = e * .55; break // tips his hat to nobody
      case 'lamplighter': { const v = (u * 1.4) % 1; to('aF', .95 - v * .35); to('eF', 1.5 - v * .55); to('hd', .14); break } // strokes the beard
      default: S.habit?.(this, o, u, e, w, to)
    }
  }
  _glance() { const n = floor(this.t / 2.3 + this.seed), u = (this.t / 2.3 + this.seed) % 1, a = hash(n * 31) * 2 - 1, b = hash(n * 31 + 31) * 2 - 1; return lerp(a, b, smooth(.86, 1, u)) }
  _talk(o, t, h) { // the big gestures of silent film: each phrase another one, held long enough to read
    const D = 1.05, n = floor(t / D), u = (t / D) % 1, G = [[1.9, .6, -.3, .9, -.12], [.95, 1.85, .8, 1.9, .1], [1.6, .1, -.6, .8, .1], [2.02, .55, -2.0, -.4, -.16], [.35, 2.3, -.5, 1.3, .04], [1.25, .5, 1.05, .7, .16], [.8, 2.2, 1.7, .2, -.04]]
    const a = G[(hash(n * 7 + this.seed) * G.length) | 0], b = G[(hash(n * 7 + 7 + this.seed) * G.length) | 0], w = smooth(.76, 1, u), bt = exp(-u * 5) * .22 * sin(u * 24)
    if (!h) { o.aN = lerp(a[0], b[0], w) + bt; o.eN = lerp(a[1], b[1], w) - bt } o.aF = lerp(a[2], b[2], w) - bt; o.eF = lerp(a[3], b[3], w)
    o.sp += lerp(a[4], b[4], w) + bt * .2; o.hd += -.05 + sin(t * 5.1) * .09 + sin(t * 2.3) * .06
    o.jaw = max(0, sin(t * 13) * .6 + sin(t * 8.1) * .5) * .42
  }
  _dance(o, t, spread) {
    const S = this.S, w = t * TAU * .95, b = sin(w), c = cos(w), a2 = abs(sin(w)), sd = this.seed
    o.hop = a2 * S.hip * .07; o.py = 2 + (1 - a2) * S.hip * .05; o.rot = b * .05; o.px = b * 4
    this._stand(o, spread, o.py)
    if (b > 0) { o.lN = 1.05 * b + .1; o.kN = .75 * b * (1 - .6 * b) + .1; o.fN = -.1 + .3 * b } else { o.lF = 1.0 * -b; o.kF = .5 * -b + .1; o.fF = .2 }
    if (this.id === 'mayor') { o.aN = 2.1; o.eN = .35 + b * .2; o.aF = -.7; o.eF = 1.2; o.hd = -.2; o.sp = -.12 }
    else if (this.id === 'widow') { o.sp = .18 - .1 * a2; o.lN *= .62; o.aN = 1.4 + b * .3; o.eN = .3; o.aF = .4; o.eF = 1.6; o.sk = -b * .28 }
    else if (this.id === 'professor') { o.aN = 1.4 + b * .9; o.eN = 1.2; o.aF = -1.4 + b * .9; o.eF = -1.0; o.sp = .1 }
    else if (this.id === 'baker') { o.aN = 1.7 + c * .26; o.eN = .6; o.aF = -1.8 + c * .3; o.eF = -.7; o.rot = b * .1 }
    else { o.aN = id0(this, 1.72, 2.1) + b * .34; o.eN = .5; o.aF = -1.9 + b * .5; o.eF = -.4; o.sp = -b * .1 }
    if (LOAD.has(this.hold)) { o.aN = 1.3 + b * .2; o.eN = .2 } else if (this.hold === 'violin') { o.aF = -1.42 + b * .3; o.eF = -.2 }
    o.jaw = .22; o.hd += -.1 + b * .1; o.sk += b * .1
  }
  _enterDangle() {
    const c = this.cur, mk = a => ({ a, v: 0 }); this.calm = 0
    this.W = { body: mk(-c.rot), hd: mk(c.hd), uN: mk(c.aN), eN: mk(c.eN), uF: mk(c.aF), eF: mk(c.eF), tN: mk(c.lN), kN: mk(c.kN), tF: mk(c.lF), kF: mk(c.kF), fN: mk(c.fN), fF: mk(c.fF), sp: mk(c.sp) }
  }
  _simDangle(dt) {
    const W = this.W, f = this.facing < 0 ? -1 : 1, vx = clamp(this.vel.x * f, -1500, 1500), vy = clamp(this.vel.y, -1500, 1500)
    const ax = clamp((vx - this._pv.x) / max(dt, .008), -9000, 9000), ay = clamp((vy - this._pv.y) / max(dt, .008), -9000, 9000); this._pv.x = vx; this._pv.y = vy
    const drv = hypot(vx, vy) + hypot(ax, ay) * .04; if (drv > 260) this.calm = max(0, this.calm - dt * 5); this.calm += dt
    const eq = clamp(-vx * .001 - ax * .00011, -1.05, 1.05), up = clamp(vy * .0012 + ay * .00006, -.5, 1)
    const E = exp(-this.calm / 1.5), t = this.t, S = this.S, child = isKid(this), kk = E * (child ? 1.1 : this.id === 'mayor' || this.id === 'professor' ? 1 : .8), a = t * (child ? 13 : 10.5)
    const lz = 1 - E, q = this._glance(), sw = sin(t * 2.1) * .05 * lz
    const n = max(1, ceil(dt / .008)), h = dt / n, st = (o, tg, k, c) => { o.v += (k * (tg - o.a) - c * o.v) * h; o.a = clamp(o.a + o.v * h, -3.4, 3.4) }
    for (let i = 0; i < n; i++) {
      st(W.body, eq * .8 + sw + kk * sin(a * .5) * .07, 42, 3.4)
      const b = W.body.a
      st(W.tN, eq * 1.15 + b * .2 + .3 + kk * (.25 + .75 * sin(a)) + up * .5, 62, 3.6); st(W.tF, eq * 1.15 + b * .2 - .06 + kk * (.25 - .75 * sin(a)) + up * .3, 56, 3.4)
      st(W.kN, clamp(.42 + kk * (.5 + .7 * sin(a - 1.2)) + (b - W.tN.a) * .25 + up * .5, 0, 2.2), 74, 3.6); st(W.kF, clamp(.5 + kk * (.5 - .7 * sin(a - 1.2)) + (b - W.tF.a) * .25 + up * .4, 0, 2.2), 66, 3.4)
      if (W.kN.a < 0) { W.kN.a = 0; W.kN.v *= -.2 } if (W.kF.a < 0) { W.kF.a = 0; W.kF.v *= -.2 }
      st(W.fN, .62 + kk * .3 * sin(a + 1), 80, 6); st(W.fF, .72, 80, 6)
      // held at the scruff the shoulders ride up and the arms stand off the body
      st(W.uN, .62 + (eq - b) * .8 + kk * (.6 + .9 * sin(a * .9 + 1)) + up * 1.5 + lz * sin(t * 1.3) * .05, 50, 3.3); st(W.uF, -.55 + (eq - b) * .8 + kk * (-.6 + .9 * sin(a * .9 + 3.4)) - up * 1.4, 46, 3.2)
      st(W.eN, .35 + kk * .6 + (eq - b) * .3, 70, 3.4); st(W.eF, .12 + kk * .4 + (eq - b) * .3, 64, 3.2)
      st(W.hd, -.06 + kk * .16 * sin(a * .7) - (eq - b) * .35 + lz * (.2 + q * .36), 60, 6); st(W.sp, S.sp0 * .6 + .1 + kk * .1 * sin(a), 60, 7)
    }
  }
  _dangle(o) {
    const W = this.W; if (!W) return
    const b = W.body.a
    o.ox = this.S.hang[0]; o.oy = this.S.hang[1]; o.rot = -b; o.lN = W.tN.a - b; o.kN = W.kN.a; o.lF = W.tF.a - b; o.kF = W.kF.a; o.fN = W.fN.a; o.fF = W.fF.a; o.aN = W.uN.a; o.eN = W.eN.a; o.aF = W.uF.a; o.eF = W.eF.a; o.hd = W.hd.a; o.sp = W.sp.a
    o.py = 1; const E = exp(-this.calm / 1.5); o.jaw = E * (.25 + .2 * sin(this.t * 9)); o.sk = .06
  }
  update(dt = 1 / 60) {
    dt = clamp(dt, 0, .12)
    if (this.S && this.S.pics && this._m && this.mode !== 'dangle' && this.mode !== 'fall') { if ((this._jk = (this._jk || 0) + dt) < .108) return; dt = min(.12, this._jk); this._jk = 0; this._pic = ((this._pic || 0) + 1) % this.S.pics } // cut for eleven pictures and no more
    this.t += dt; this.mt += dt
    const f = this.facing < 0 ? -1 : 1; this._f = f > 0 ? min(1, this._f + dt * 11) : max(-1, this._f - dt * 11) // about four film pictures for the paper flip
    this._hat += clamp(this.hatOff - this._hat, -dt * 5, dt * 5)
    this._blink -= dt; if (this._blink < -.13) this._blink = 1.4 + hash((this.t * 97) | 0) * 3.4
    if (f !== this._lf) { this._pv.x *= -1; this._lf = f }
    if (this.cat) { this.cat.update(dt); return }
    if (this.open !== undefined) MORE.brolly(this, dt); if (this._new > 0) this._new = max(0, this._new - dt * 6)
    const S = this.S, m = this.mode
    if (m !== this._m) { this.mt = 0; Object.assign(this.from, this.cur); this._b = this._m === '' ? 1 : 0; if (m === 'dangle') { this._pv.x = this.vel.x * f; this._pv.y = this.vel.y; this._enterDangle() } this._m = m }
    this._setHang()
    const run = m === 'run', v = abs(this.speed) || (run ? CAST[this.id].run : m === 'walk' ? CAST[this.id].walk : 0)
    if (m === 'walk' || run || (v > 4 && FOOTED.has(m)) || m === 'climb') { if (this._st) this.phase = (this.phase + v * dt / this._st) % 1; else this._st = S.S }
    // where the head wants to look
    let ld = 0, hf = 1
    if (this.look && this._x !== null) { const sc = this._s || 1, dx = (this.look.x - this._x) * f, dy = this.look.y - (this._y + S.headY * -sc); if (dx < -14 * sc) hf = -1; ld = clamp(atan2(dy, max(18, abs(dx))), -1.15, .8) }
    this._ld += clamp(ld - this._ld, -dt * 6, dt * 6); this._hf = hf > 0 ? min(1, this._hf + dt * 12) : max(-1, this._hf - dt * 12)
    if (m === 'dangle') this._simDangle(dt)
    this._tip = 0; this._pose(this.tg, m); this._tp = this._tip
    this._lw = clamp((this._lw || 0) + (this.look && m !== 'sleep' && m !== 'cower' && m !== 'play' ? dt : -dt) * 6)
    if (this._lw > 0) this.tg.hd = lerp(this.tg.hd, clamp(this.tg.hd * .4 + this._ld * .62 - this.tg.sp * .5, -.85, .6), this._lw)
    this._b = min(1, this._b + dt / .15)
    const c = this.cur, a = this.from, g = this.tg, w = smooth(0, 1, this._b), air = m === 'dangle'
    for (let i = 0; i < K.length; i++) { const k = K[i]; c[k] = w >= 1 || (air && SIM.has(k)) ? g[k] : lerp(a[k], g[k], w) }
    if (!air) { const n = floor(this.t * 9) + this.seed * 57, e = .016; c.aN += (hash(n) - .5) * e; c.aF += (hash(n + 1e3) - .5) * e; c.hd += (hash(n + 2e3) - .5) * e; c.sp += (hash(n + 3e3) - .5) * e * .4 } // fingers never put a paper arm back exactly
    this._dangly(dt, m, v, f); MORE.hold[this.hold]?.step?.(this, dt)
  }
  _dangly(dt, m, v, f) { // cloth, hair and beard hang on springs and arrive late
    const s = this.spr, S = this.S, c = this.cur, air = m === 'dangle' || m === 'fall', vx = air ? this.vel.x * f : v * (v > 0 ? 1 : 0), vy = air ? this.vel.y : 0
    const bob = v > 0 ? sin(this.phase * 2 * TAU) * clamp(v / 90, 0, 1.4) : 0, drag = clamp(vx * .0024, -1, 1), lift = clamp(vy * .0016, -.6, 1.1), hopV = m === 'cheer' || m === 'dance' ? sin(this.t * 10.8) * .22 : 0, wind = sin(this.t * 1.1 + this.seed) * .03
    const n = max(1, ceil(dt / .01)), h = dt / n, lean = c.sp + c.rot
    const stiff = MORE.mode[m]?.cloth?.(this) ?? 1
    const legs = v > 0 && !air ? -clamp((c.lN + c.lF) * .16, -.12, .12) : 0
    for (let i = 0; i < n; i++) {
      s.tail.step(-lean * .75 + drag * .9 + bob * .13 + lift * .8 + hopV + wind, 55, 5, h)
      s.skirt.step((-lean * .9 + drag * .5 + legs + bob * .06 + hopV * .5 + wind) * (S.skK || .5) * 1.3 * stiff, 70, 6, h)
      s.bow.step(-lean * .8 + drag * 1.1 + bob * .3 + lift + hopV + wind * 2, 60, 4, h)
      s.bN.step(drag * -.12 + bob * .3 + lift * 1.1 + hopV * 1.4 - c.hd * .2, 120, 5.5, h); s.bF.step(drag * -.1 - bob * .26 + lift * .9 - hopV * 1.2 - c.hd * .2, 100, 5, h)
      s.beard.step(-(lean + c.hd) * .92 + drag * .7 + bob * .1 + lift * .9 + hopV + wind, 46, 4.2, h)
      s.plume.step(drag * .35 + bob * .22 + lift * .5 + hopV * 1.2 + wind * 1.6, 90, 4, h)
      s.prop.step(drag * .5 + bob * .2 + wind * 2, 50, 3.2, h)
    }
  }
  draw(ctx, x, y, scale = 1, opt) {
    const o = opt || {}; this._x = x; this._y = y; this._s = scale
    const alpha = o.alpha === undefined ? 1 : o.alpha; if (alpha <= .003 || scale <= 0) return
    const m = ctx.getTransform(), z = hypot(m.a, m.b) * scale, cat = !!this.cat
    const wee = this.id === 'tilly' && (!this.hold || this.hold === 'loaf' || this.hold === 'bouquet' || this.hold === 'whistle') && !this.also, mo = MORE.mode[this.mode], BX = (cat ? mo && mo.catBox : mo && mo.box || (!this.hold && !this.also && this.S.box)) || null, bl = BX ? BX[0] : cat ? 80 : wee ? 105 : max(BOX.l, MORE.hold[this.hold]?.wide?.(this) || 0), bt = BX ? BX[1] : cat ? 90 : wee ? 165 : this.also ? 360 : BOX.t, bb = BX ? BX[2] : cat ? 50 : BOX.b, bw = bl * 2, bh = bt + bb, k = min(z, 1500 / bh), W = ceil(bw * k) + 2, H = ceil(bh * k) + 2
    const g = sheet(W, H), flat = abs(m.b) < 1e-6 && abs(m.c) < 1e-6 && k === z && m.a > 0 && m.d > 0
    // land exactly on device pixels so the cut stays crisp
    const dx = m.a * x + m.e - bl * k, dy = m.d * y + m.f - bt * k, ix = flat ? floor(dx) : 0, iy = flat ? floor(dy) : 0, ox = flat ? dx - ix : 0, oy = flat ? dy - iy : 0
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W + 2, H + 2)
    g.setTransform(k, 0, 0, k, bl * k + ox, bt * k + oy); g.fillStyle = g.strokeStyle = o.ink || '#000'
    if (o.rot) { if (o.pivot === 'hang') { g.translate(this.hang.x, this.hang.y); g.rotate(o.rot); g.translate(-this.hang.x, -this.hang.y) } else g.rotate(o.rot) }
    const fl = abs(this._f) < .1 ? .1 * (this._f < 0 ? -1 : 1) : this._f; g.scale(fl, 1); if (this._new > 0) g.scale(1 + this._new * .1, 1 - this._new * .07)
    const air = !!(mo && mo.air) || this.mode === 'dangle' || this.mode === 'fall' || this.mode === 'climb' || (cat && this.cat.o.long > .02) || this.cur.oy < -1
    if (!air) { g.save(); g.beginPath(); g.rect(-400, -500, 800, 501.8); g.clip() } // paper lies flat on the ground, nothing pokes through it
    if (cat) this.cat.paint(g); else this._paint(g, o)
    if (!air) g.restore()
    const ga = ctx.globalAlpha; ctx.globalAlpha = ga * alpha
    if (flat) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); rim(ctx, W, H, ix, iy, (BX && mo && mo.rim || (MORE.hold[this.hold] && MORE.hold[this.hold].rim) || 62) * k); ctx.drawImage(sheetC, 0, 0, W, H, ix, iy, W, H); ctx.restore() }
    else ctx.drawImage(sheetC, 0, 0, W, H, x - bl * scale, y - bt * scale, W / k * scale, H / k * scale)
    ctx.globalAlpha = ga
  }
  // where a hand is, in puppet space (before the flip): [x, y, angle of the forearm]
  _hand(side, out) {
    const S = this.S, c = this.cur, r = c.sp, sx = S.sho[0], sy = S.sho[1] - S.tor * 0, px = c.px, py = -S.hip + c.py
    const X = px + sx * cos(r) - sy * sin(r), Y = py + sx * sin(r) + sy * cos(r), a = (side === 'N' ? c.aN : c.aF) - r, e = a + (side === 'N' ? c.eN : c.eF)
    out[0] = X + sin(a) * S.up + sin(e) * (S.fo + S.fist * .8); out[1] = Y + cos(a) * S.up + cos(e) * (S.fo + S.fist * .8); out[2] = e
    return out
  }
  /** world position of a hand ('N' near, 'F' far), as last drawn */
  handAt(side = 'N') { if (this.cat) return { x: this._x || 0, y: (this._y || 0) - 20 }; const h = this._hand(side, []), s = this._s || 1, f = this._f; return { x: (this._x || 0) + h[0] * f * s, y: (this._y || 0) + (h[1] - this.cur.hop) * s } }
  /** world position of a point given in head space (0,0 = neck, the eye is near 8,-20), as last drawn */
  headAt(hx = 6, hy = -18) {
    if (this.cat) return { x: (this._x || 0) + (this.cat.o.hx + hx * .3) * this._f, y: (this._y || 0) + this.cat.o.hy + hy * .3 }
    const S = this.S, c = this.cur, q = c.sp + c.hd, X = c.px + S.neck[0] * cos(c.sp) - S.neck[1] * sin(c.sp) + hx * cos(q) - hy * sin(q), Y = -S.hip + c.py + S.neck[0] * sin(c.sp) + S.neck[1] * cos(c.sp) + hx * sin(q) + hy * cos(q)
    const s = this._s || 1, x = X - c.ox, y = Y - c.oy; return { x: (this._x || 0) + (c.ox + x * cos(c.rot) - y * sin(c.rot)) * this._f * s, y: (this._y || 0) + (c.oy + x * sin(c.rot) + y * cos(c.rot) - c.hop) * s }
  }
  _limb(g, a, e, A, B, la, front) {
    g.save(); g.rotate(-a); if (front) seam(g, A.line)
    g.save(); g.translate(0, la); g.rotate(-e); if (front) { seam(g, B.line); lay(g, B) } else g.fill(B.body, 'evenodd'); g.restore()
    if (front) lay(g, A); else g.fill(A.body, 'evenodd'); g.restore()
  }
  _paint(g, opt) {
    const hold = this.hold || MORE.mode[this.mode]?.brings || null
    const S = this.S, c = this.cur, s = this.spr, shx = c.shk ? sin(this.t * 61) * .5 * c.shk : 0
    g.translate(shx, -c.hop); if (S.pics && this._pic === 0 && !c.oy) g.translate(-2.4, -1) // the splice between the last picture and the first
    if (c.rot) { const hx = c.ox, hy = c.oy; g.translate(hx, hy); g.rotate(c.rot); g.translate(-hx, -hy) }
    if (c.sq) g.scale(1 + c.sq, 1 - c.sq)
    const px = c.px, py = -S.hip + c.py, hn = this._hn || (this._hn = [0, 0, 0]), hf = this._hfar || (this._hfar = [0, 0, 0]); this._hand('N', hn); this._hand('F', hf)
    const spine = () => { g.translate(px, py); g.rotate(c.sp) }
    // far arm and what it holds
    if (hold) paintHeld(g, this, hold, hn, hf, 'back')
    g.save(); spine(); g.translate(S.sho[0] + 1.5, S.sho[1] + .5); this._limb(g, c.aF, c.eF, S.upper, S.fore, S.up, false); g.restore()
    // cloth behind the legs
    if (S.tail && !S.tailFront) { g.save(); spine(); g.translate(S.tailP[0], S.tailP[1]); { const q = s.tail.a * S.tailK - c.sk * .4 + c.tl; g.rotate(q); g.scale(1, this._fold(S.tail, S.tailP, q, 1, 1)) } g.fill(S.tail.body, 'evenodd'); g.restore() }
    if (S.bow) { g.save(); spine(); g.translate(S.bowP[0], S.bowP[1]); g.rotate(s.bow.a); g.fill(S.bow.body, 'evenodd'); g.restore() }
    if (this.also) MORE.alsoPaint(g, this, hf); if (S.bits) this._bits(g, spine, 'back')
    this._drawLeg(g, px - S.hipX * .5, py, c.lF, c.kF, c.fF, false); this._drawLeg(g, px + S.hipX * .5, py, c.lN, c.kN, c.fN, true)
    const cloth = S.skirt || (S.tailFront && S.tail)
    if (cloth) {
      const sk = S.skirt ? s.skirt.a : s.tail.a * S.tailK + c.tl * .3, P = S.skirt ? S.skP : S.tailP, wide = clamp(1 + (abs(c.lN - c.lF) - .5) * .16, .94, 1.22)
      g.save(); spine(); g.translate(P[0], P[1]); const fy = this._sky = this._fold(cloth, P, sk - c.sk, wide, c.skY); g.rotate(sk - c.sk); g.scale(wide, fy); seam(g, cloth.line, 1.8); if (!S.over) lay(g, cloth); g.restore()
      this._skr = sk - c.sk; this._skw = wide
    }
    const head = () => this._head(g, spine, S, c, s)
    if (!S.headFront) head()
    g.save(); spine(); if (!S.headFront) seam(g, S.torso.line, 1.9); lay(g, S.torso); g.restore()
    if (cloth && S.over) { const P = S.skirt ? S.skP : S.tailP; g.save(); spine(); g.translate(P[0], P[1]); g.rotate(this._skr); g.scale(this._skw, this._sky); lay(g, cloth); g.restore() }
    if (S.headFront) head()
    if (S.bits) { this._bits(g, spine, 'front'); this._bits(g, () => { const h = this._hf < 0 ? min(-.12, this._hf) : max(.12, this._hf); spine(); g.translate(S.neck[0], S.neck[1]); g.rotate(c.hd * h - (h < 0 ? c.sp * .8 : 0)); g.scale(h, 1) }, 'nape') }
    // near arm
    if (hold) paintHeld(g, this, hold, hn, hf, 'mid')
    g.save(); spine(); g.translate(S.sho[0], S.sho[1]); this._limb(g, c.aN, c.eN, S.upper, S.fore, S.up, true)
    pin(g, 0, 0, 2.4); g.rotate(-c.aN); g.translate(0, S.up); pin(g, 0, 0, 1.9); g.restore()
    if (S.bits) this._bits(g, spine, 'top')
    if (hold) paintHeld(g, this, hold, hn, hf, 'front')
  }
  // pieces that only some people wear: {at: 'back' | 'front' | 'top' (over the arm) on the body, 'hair' | 'over' | 'nape' (over the back) on the head, c: card, p: [x, y], r: angle, sp: spring, k: how much of it, s: scale, pin}
  _bits(g, spine, at) {
    for (const b of this.S.bits) { if (b.at !== at) continue
      g.save(); if (spine) spine(); g.translate(b.p[0], b.p[1]); if (b.pin) pin(g, 0, 0, 2); g.rotate((b.r || 0) + (b.sp ? this.spr[b.sp].a * (b.k ?? 1) : 0)); if (b.s) g.scale(b.s, b.s)
      if (at === 'back' || at === 'hair') g.fill(b.c.body, 'evenodd'); else { seam(g, b.c.line, 1.7 / (b.s || 1)); lay(g, b.c) } g.restore()
      if (b.pin) { g.save(); if (spine) spine(); pin(g, b.p[0], b.p[1], 2); g.restore() } }
  }
  // how much a hanging cloth has to fold so that it does not go through the floor
  _fold(c0, P, r, wide, want) {
    const c = this.cur, sp = c.sp, S = this.S; if (c.py < S.hip * .1 || this.mode === 'dangle' || this.mode === 'fall') return want
    const h = S.hip - c.py - (P[0] * sin(sp) + P[1] * cos(sp)) + 1, a = sp + r, sn = sin(a), cs = max(.25, cos(a)); let m = want
    for (const q of c0.pts) if (q[1] > 8) m = min(m, (h - q[0] * wide * sn) / (q[1] * cs))
    return max(.22, m)
  }
  _drawLeg(g, x, y, l, k, f, near) {
    const S = this.S; g.save(); g.translate(x, y); g.rotate(-l); if (near) seam(g, S.thigh.line, 1.9)
    g.save(); g.translate(0, S.th); g.rotate(k); if (near) seam(g, S.shin.line, 1.9)
    g.save(); g.translate(0, S.sh); g.rotate(f + l - k); if (near) seam(g, S.foot.line, 1.7); near ? lay(g, S.foot) : g.fill(S.foot.body, 'evenodd'); g.restore()
    near ? lay(g, S.shin) : g.fill(S.shin.body, 'evenodd'); g.restore(); near ? lay(g, S.thigh) : g.fill(S.thigh.body, 'evenodd'); if (near) pin(g, 0, S.th, 1.9); g.restore()
  }
  _head(g, spine, S, c, s) {
    g.save(); spine(); g.translate(S.neck[0], S.neck[1])
    const hf = abs(this._hf) < .12 ? .12 * (this._hf < 0 ? -1 : 1) : this._hf; g.rotate(c.hd * hf - (hf < 0 ? c.sp * .8 : 0)); g.scale(hf, 1)
    if (S.headFront) { seam(g, S.head.line); if (S.beard) { g.save(); g.translate(S.beardP[0], S.beardP[1]); g.rotate(s.beard.a); g.translate(-S.beardP[0], -S.beardP[1]); seam(g, S.beard.line); g.restore() } }
    if (S.bits) this._bits(g, null, 'hair')
    if (S.braid) { const [B, C] = S.braids; g.save(); g.translate(C[0], C[1]); g.rotate(-C[2] - s.bF.a * .8); g.scale(.94 * (S.brK || 1), .94 * (S.brK || 1)); g.fill(S.braid.body, 'evenodd'); g.restore(); this._bp = B }
    if (S.hairB) { g.save(); g.rotate(s.plume.a * .12); g.fill(S.hairB.body, 'evenodd'); g.restore() }
    if (S.jaw) { g.save(); g.translate(S.jawP[0], S.jawP[1]); g.rotate(c.jaw); g.translate(-S.jawP[0], -S.jawP[1]); g.fill(S.jaw.body, 'evenodd'); g.restore() }
    lay(g, S.head)
    if (S.braid) { const B = S.braids[0]; g.save(); g.translate(B[0], B[1]); g.rotate(-B[2] - s.bN.a); if (S.brK) g.scale(S.brK, S.brK); seam(g, S.braid.line, 1.7); g.fill(S.braid.body, 'evenodd'); g.restore(); pin(g, B[0] + .6, B[1] + .4, 2) }
    if (S.beard) { g.save(); g.translate(S.beardP[0], S.beardP[1]); g.rotate(s.beard.a); g.translate(-S.beardP[0], -S.beardP[1]); lay(g, S.beard); g.restore() }
    if (S.specs) { seam(g, S.specs.line, 1.2); lay(g, S.specs) }
    // the eye: a black bead swims in the hole
    const E = S.eye, shut = c.lid > .5 || this._blink < 0, gl = this.look ? 1 : this._glance() * .7, ey = this.look ? clamp(this._ld * 1.3, -1, 1) : (this.mode === 'lookup' ? -.8 : 0)
    if (shut) { g.beginPath(); g.ellipse(E[0], E[1], S.bigEye ? 5.4 : 4, S.bigEye ? 3.4 : 3.6, 0, 0, TAU); g.fill(); g.globalCompositeOperation = 'destination-out'; g.lineWidth = .8; g.beginPath(); g.moveTo(E[0] - 3, E[1] + .4); g.quadraticCurveTo(E[0], E[1] + 1.8, E[0] + 3, E[1]); g.stroke(); g.globalCompositeOperation = 'source-over' }
    else { g.beginPath(); g.arc(E[0] + (gl * .5 + .5) * (S.bigEye ? 2 : 1.1), E[1] + ey * (S.bigEye ? 2 : 1), E[2], 0, TAU); g.fill() }
    if (S.plume && this.hold !== 'hat') { const u = max(this._hat, this._tp || 0); g.save(); g.translate(S.plumeP[0] + u * 12, S.plumeP[1] - u * 13); g.rotate(S.plumeP[2] * -1 - s.plume.a + u * .5); g.fill(S.plume.body, 'evenodd'); g.restore() }
    if (S.hat && this.hold !== 'hat') { const u = max(this._hat, this._tp || 0); g.save(); g.translate(S.hatP[0] + u * 12, S.hatP[1] - u * 13); g.rotate(S.hatP[2] + u * .42); if (this.short && this.id === 'mayor') snip(g, 0); if (u < .3) seam(g, S.hat.line, 1.5); lay(g, S.hat); g.restore() }
    if (S.bits) this._bits(g, null, 'over')
    g.restore()
  }
}

/* ------------------------------------------------------------------ things people hold */
const lazy = f => { let v; return () => v || (cutSeed = 7001 + f.toString().length, v = f()) }
const H = {
  umbrella: lazy(() => ({
    can: card('0,-104 2,-99 16,-95s 33,-84s 46,-64 38,-68s 31,-66 23,-71s 15,-66 7,-71s 0,-66 -8,-71s -15,-66 -23,-71s -31,-66 -38,-68s -46,-63 -34,-84s -16,-95s -2,-99', slit(-1, -96, -14, -70, 1.1), slit(1, -96, 14, -70, 1.1), slit(-3, -96, -30, -70, 1), slit(3, -96, 30, -70, 1), row(5, -36, -73, 36, -73, (x, y) => dot(x, y + abs(x) * .06, 1.1, 5))),
    pole: card('-1.1,-72 1.1,-72 1.3,6 2,12s 7,13s 8,8 10,9s 8,16s 1,15s -1.4,8'),
  })),
  parasol: lazy(() => card('-1.3,-10 -2.6,-14s -7.6,-15s -7.4,-19.6s -2,-19.6s 1.6,-15 1.6,-7 5,2s 6.6,14s 3,34s .9,52 .6,60 -.6,60 -.9,52 -3.4,34s -6,14s -4.4,2s', slit(-1, 4, -.6, 44, 1.1), slit(2.4, 8, 1.4, 38, .9))),
  cane: lazy(() => card('-3.6,-3 -4,-7s 0,-9.4s 4,-7s 3.6,-3 1.3,-2 1.5,60 .8,72 -.8,72 -1.3,60 -1.3,-2')),
  pole: lazy(() => card('-1.5,72 -1.2,-96 -3.4,-98 -3.2,-104 -6,-106 -7,-118 0,-126 7,-118 6,-106 3.4,-104 3.4,-98 1.2,-97 1.4,-86 7,-86s 11,-91s 9,-97 13,-91s 9,-82s 1.4,-81.6 1.7,72', card('0,-122 4.4,-117 3.6,-108 -3.6,-108 -4.4,-117').pts, slit(0, -104, 0, -99, 1))),
  loaf: lazy(() => card('-22,3s -19,-6s -6,-10s 10,-9s 22,-3s 21,5s 8,9s -10,9s', slit(-12, -6, -8, 4, 1.8), slit(-3, -7.6, 1, 4, 1.8), slit(7, -7, 11, 4, 1.8))),
  lantern: lazy(() => card('-1,-3 0,-5 1,-3 1.4,0 6,3s 7,8 9,9 8,13 9,14 10.6,33 8,34 9,38 -9,38 -8,34 -10.6,33 -9,14 -8,13 -9,9 -7,8 -6,3s -1.4,0', [[-6.4, 15.4, 0], [-1.2, 15.4, 0], [-1.2, 32, 0], [-7.8, 32, 0]], [[1.2, 15.4, 0], [6.4, 15.4, 0], [7.8, 32, 0], [1.2, 32, 0]], [[-3.4, 4.6, 1], [0, 2.6, 0], [3.4, 4.6, 1], [0, 6.6, 1]])),
  violin: lazy(() => card('-19,0 -20,-6s -14,-9.6s -8,-7.4s -4.4,-4.4 -1,-6s 6,-7.4s 11,-3.6s 12.4,-1.7 33,-1.4 35,-3.6s 39,-1.4s 37,1.6s 33,1.4 12.4,1.7 11,3.6s 6,7.4s -1,6s -4.4,4.4 -8,7.4s -14,9.6s -20,6s', slit(-7, -5, -1, -3, 1.5), slit(-7, 5, -1, 3, 1.5), slit(-16, 0, 10, 0, .9), dot(35.4, -.4, .9))),
  bow: lazy(() => card('-26,-1 30,-2.6 34,-1 31,1.4 -26,1.8 -29,.6', slit(-24, .4, 28, -.6, .8))),
  broom: lazy(() => card('-1.4,-62 1.4,-62 1.6,40 5,43 5,49 10,72 6,69 5,75 1.6,70 0,76 -3,70 -6,75 -7,69 -11,71 -5,49 -5,43 -1.6,40', [bar(-4.4, 45, 4.4, 45, 1.2)], slit(-3, 52, -6, 66, 1), slit(1, 52, 1, 68, 1), slit(4, 52, 6.6, 66, 1))),
  fork: lazy(() => card('-1.4,66 -1.3,-54 -6,-57 -9,-63s -9.6,-88 -7.4,-64s -4,-60 -1.2,-60 -.9,-92 1,-92 1.2,-60 4,-60 7.4,-64s 9.6,-88 9,-63s 6,-57 1.3,-54 1.6,66')),
  flagpole: lazy(() => card('-1.5,72 -1.2,-104 0,-112 1.4,-104 1.6,72')),
  telescope: lazy(() => card('-20,-3 -19,-3.6 -18.6,-3 -6,-3.4 -6,-4.6 -4,-4.8 -4,-4.2 12,-5 12,-6.4 14.4,-6.6 14.4,-5.8 30,-6.8 30,-8.4 33.6,-8.4 33.6,8.4 30,8.4 30,6.8 14.4,5.8 14.4,6.6 12,6.4 12,5 -4,4.2 -4,4.8 -6,4.6 -6,3.4 -18.6,3 -19,3.6 -20,3', [bar(-2, -2.8, -2, 2.8, .9), bar(16.6, -4.4, 16.6, 4.4, 1), bar(27.6, -5.4, 27.6, 5.4, 1)])),
  sign: lazy(() => card('-1.6,66 -1.6,-46 -30,-45 -31,-84 32,-86 31,-47 1.6,-46 1.8,66', dot(-27.6, -81, 1), dot(28, -82.6, 1), dot(-27, -48.6, 1), dot(28, -50, 1))),
  heart: lazy(() => card(heart(0, -65, 13.5))),
  ladder: lazy(() => { const hs = []; for (let i = 0; i < 9; i++) hs.push([[-5.6, -72 + i * 17, 0], [5.6, -72 + i * 17, 0], [6, -72 + i * 17 + 14, 0], [-6, -72 + i * 17 + 14, 0]]); return card('-8,-80 -5.6,-80 -5.6,-74 5.6,-74 5.6,-80 8,-80 9.4,84 6.4,84 6.2,80 -6.2,80 -6.4,84 -9.4,84', hs) }),
  bouquet: lazy(() => card('-2,12 -4,4 -9,-2 -13,-1s -16,-6s -12,-10 -15,-15s -10,-19s -6,-16 -5,-23s 1,-25s 4,-19 9,-22s 14,-17s 11,-12 17,-10s 16,-4s 10,-3 4,4 3,12 6,18 -5,18', star5(-9.6, -9, 3, .5), star5(0, -17, 3.4, .5), star5(9.6, -11, 3, .5), dot(0, -7, 1.6), slit(-2, 3, 2, 3, 1.2))),
  whistle: lazy(() => card('-4,-1.8 5,-2.2 5,.6 1.6,1s .6,5s -3.6,5s -4.4,1.6s', dot(-1.4, 2, 1.2))),
}
const FLAG = [[0, 0], [14, -3], [28, 2], [42, -2], [55, 3]]
function paintFlag(g, p, x, y, w = 58, h = 34) { // cloth on the wind, cut anew each picture
  const t = p.t * 5; g.beginPath(); g.moveTo(x, y)
  for (let i = 1; i <= 8; i++) { const u = i / 8; g.lineTo(x + u * w, y + sin(t - u * 5) * 4.4 * u + u * 3) }
  g.lineTo(x + w * .82, y + h * .5 + sin(t - 4.4) * 4)
  for (let i = 8; i >= 0; i--) { const u = i / 8; g.lineTo(x + u * w, y + h + sin(t - u * 5 - .4) * 4.4 * u + u * 3) }
  g.closePath(); const hx = x + w * .36, hy = y + h * .5 + sin(t - 1.8) * 2; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - PI / 2, r = i % 2 ? 4 : 9; g[i ? 'lineTo' : 'moveTo'](hx + cos(a) * r, hy + sin(a) * r) } g.closePath(); g.fill('evenodd')
}
function paintHeld(g, p, name, n, f, layer) {
  const S = p.S, c = p.cur, m = p.mode, put = (c0, x, y, r = 0, sm = 1.6) => { g.save(); g.translate(x, y); g.rotate(r); if (sm) seam(g, c0.line, sm); lay(g, c0); g.restore() }
  const sw = p.spr.prop.a, back = layer === 'back', mid = layer === 'mid', front = layer === 'front', air = m === 'dangle' || m === 'fall'
  const dyn = air || m === 'cheer' || m === 'dance' || m === 'wave' || m === 'land' // the prop goes with the arm instead of standing on the ground
  const staff = (c0, len, r) => { // stands on the ground and still runs through the fist
    if (dyn) return put(c0, n[0], n[1], r)
    const step = m === 'walk' || m === 'run' ? max(0, sin(p.phase * TAU + 2)) * 6 : 0, Y = -len * cos(r) - step - c.hop; put(c0, n[0] - (Y - n[1]) * Math.tan(r), Y, r)
  }
  switch (name) {
    case 'umbrella': if (p.open !== undefined && p._op !== 1) { if (back) MORE.hold.umbrella.paint(g, p, n, sw, air); break } if (back) { const r = (S.umb ?? -.15) + sw * .4 + (air ? sw * .6 - n[2] * .2 : 0) + c.rot * -.6; put(H.umbrella().pole, n[0], n[1], r); put(H.umbrella().can, n[0], n[1], r) } break
    case 'parasol': case 'cane': if (mid) { const C = H[name](), len = name === 'cane' ? 72 : 60, drop = -n[1] - (dyn ? 0 : 0); let r = air ? -n[2] * .22 + sw * 1.1 + sin(p.t * 3) * .06 : m === 'dance' && name === 'parasol' ? sw * .9 + .06 : dyn ? -n[2] * .8 + .1 : clamp(-asinSafe((n[0] - (S.hip * .16 + 12)) / len) * .5, -.5, .5); const gap = drop / len; g.save(); g.translate(n[0], n[1]); g.rotate(r); if (!dyn) g.scale(1, clamp(gap / max(.6, cos(r)), .72, 1.25)); seam(g, C.line, 1.5); g.fill(C.body, 'evenodd'); g.restore() } break
    case 'pole': if (mid) staff(H.pole(), 72, dyn ? .25 - (air ? 0 : n[2] * .3) + sw : .035 + c.sp * .1 + sw * .15); break
    case 'broom': if (mid) staff(H.broom(), 74, dyn ? -n[2] * .4 : .1 + sw * .2); break
    case 'fork': if (mid) staff(H.fork(), 66, dyn ? -n[2] * .3 : .08 + sw * .15); break
    case 'flag': if (mid) { const q = .09 + sw * .2, Y = dyn ? n[1] : -72; g.save(); g.translate(n[0] - (Y - n[1]) * Math.tan(q), Y); g.rotate(q); seam(g, H.flagpole().line, 1.5); g.fill(H.flagpole().body); paintFlag(g, p, 1, -103); g.restore() } break
    case 'sign': if (mid) { // a heart is cut out of it, or p.signText
      const q = .04 + sw * .3 + (m === 'cheer' ? sin(p.t * 10.8) * .15 : 0), Y = dyn ? n[1] - 8 : p.id === 'tilly' ? -66 * cos(q) : max(n[1] - 58, -CAST[p.id].h + 40), X = n[0] - (Y - n[1]) * Math.tan(q); put(H.sign(), X, Y, q) // held above the hat, not in front of the face
      g.save(); g.translate(X, Y); g.rotate(q); g.globalCompositeOperation = 'destination-out'
      if (p.signText) { g.translate(0, -65.4); g.scale(p._f < 0 ? -1 : 1, 1); signLines(g, String(p.signText), 0, 0, 54, 31, '#000') } else g.fill(H.heart().line)
      g.restore()
    } break
    case 'ladder': if (mid) put(H.ladder(), n[0] - 4, -S.hip + c.py + S.sho[1] - 5, air ? 1.2 : 1.45, 1.8); break
    case 'loaf': if (mid) put(H.loaf(), n[0] + 5, n[1] - 5, -.3); break
    case 'bouquet': if (mid) put(H.bouquet(), n[0] + 1, n[1] - 9, .3 + sw * .3); break
    case 'lantern': if (front) put(H.lantern(), n[0], n[1] - 1, sw * 1.2 + sin(p.t * 1.7) * .05, 1.4); break
    case 'whistle': if (mid) put(H.whistle(), n[0] + 1, n[1] - 1, 0, 1.2); break
    case 'hat': if (front && p.short && p.id === 'mayor') { g.save(); g.translate(n[0] + 4, n[1] + 2); g.rotate(.1 + sw * .3); snip(g, 0); seam(g, S.hat.line, 1.6); lay(g, S.hat); g.restore() } else if (front) put(S.hat || spec('mayor').hat, n[0] + 4, n[1] + 2, .1 + sw * .3); break
    case 'telescope': if (mid) { // to the eye
      const r = c.sp + c.hd + (p._ld || 0) * .3, ex = c.px, ey = -S.hip + c.py; const nx = S.neck[0], ny = S.neck[1], X = ex + nx * cos(c.sp) - ny * sin(c.sp), Y = ey + nx * sin(c.sp) + ny * cos(c.sp), q = c.sp + c.hd, ax = S.eye[0] + 20, ay = S.eye[1]
      if (dyn) put(H.telescope(), n[0], n[1], -n[2] + PI / 2); else put(H.telescope(), X + ax * cos(q) - ay * sin(q), Y + ax * sin(q) + ay * cos(q), r)
    } break
    case 'violin': if (m === 'play') {
      if (mid) { const nx = S.neck[0], ny = S.neck[1] - 1, X = c.px + nx * cos(c.sp) - ny * sin(c.sp) + 30, Y = -S.hip + c.py + nx * sin(c.sp) + ny * cos(c.sp); p._vx = X; p._vy = Y; p._vr = atan2(f[1] - Y, f[0] - X); g.save(); g.translate(X, Y); g.rotate(clamp(p._vr, -.42, .1)); g.scale(p.id === 'tilly' ? .8 : 1.15, p.id === 'tilly' ? .8 : 1.15); seam(g, H.violin().line, 1.8); lay(g, H.violin()); g.restore() }
      if (front) { const B = H.bow(), q = p.id === 'tilly' ? .7 : 1; g.save(); g.translate(n[0], n[1]); g.rotate(atan2(p._vy - n[1], p._vx - 2 - n[0]) + PI); g.scale(q, q); g.translate(-29, 0); seam(g, B.line, 1.5); g.fill(B.body, 'evenodd'); g.restore() }
    } else if (back) { g.save(); g.translate(f[0], f[1]); g.rotate(-f[2] * .35 - 1.25 + sw * .4); g.translate(-26, 0); g.fill(H.violin().body, 'evenodd'); g.restore() } else if (mid) put(H.bow(), n[0], n[1], -n[2] + 1.9, 1.3)
      break
    case 'kite': if (mid) { const L = p.kiteLine || 92, a = -.5 + sin(p.t * 1.3) * .1 - sw * .4, kx = n[0] + sin(a) * L, ky = n[1] - cos(a) * L; g.lineWidth = .9; g.beginPath(); g.moveTo(n[0], n[1]); g.quadraticCurveTo(n[0] - 6, n[1] - L * .3, kx, ky + 8); g.stroke(); paintKite(g, kx, ky, .66, -.35 + sin(p.t * 1.7) * .12 + sw * .3, p.t) } break
    default: MORE.hold[name]?.paint(g, p, n, f, layer, sw, air)
  }
}
const asinSafe = x => Math.asin(clamp(x, -1, 1))

/* ------------------------------------------------------------------ Soot, the cat */
const CATP = lazy(() => ({
  body: card('17,-22s 15,-15s 10,-12.4s 0,-13.6s -10,-12.6s -18,-12s -22,-18s -21,-26s -13,-33s -2,-36s 8,-34s 15,-29s', slit(-15, -20, -11, -28, 1.1), slit(-8, -20, -5, -31, 1.1), slit(0, -21, 2, -31, 1.1)),
  long: card('-5,0s -6,8s -7.4,20s -7.6,31s -3,36s 4,35.6s 7.6,30s 6.4,18s 5.4,7s 4,-1s', slit(-3, 10, 3, 12, 1.1), slit(-4, 18, 3, 20, 1.1), slit(-4, 26, 4, 28, 1.1)),
  head: card('-8,3s -9.4,-5s -7.4,-10 -9,-19.6 -2.6,-13.4 2.4,-13.6 6,-20.4 7.4,-11 10.4,-7s 12.6,-3.8 12,-1.4s 9.8,2.4s 4,5s -3,5.4s', eyeAt(5.4, -6.6, 2.6, 2.6), eyeAt(-1.4, -6.8, 1.9, 2.2), slit(11, -.6, 21, -3.4, .1)),
  w: 1,
  up: limb([[-3, 3, 3], [0, 4, 4], [8, 2.6, 2.6], [10, 1.6, 1.6]]), lo: limb([[-2, 1.6, 1.6], [0, 2.4, 2.4], [8, 1.7, 1.7], [9.4, 2.2, 4.6], [11, 2.4, 5.4]]),
}))
class CatRig {
  constructor(p) { this.p = p; this.o = { x: 0, y: 0, rot: 0, long: 0, arch: 0, hd: 0, hx: 17, hy: -27, tail: 0, f: [0, 0, 0, 0], l: [0, 0, 0, 0], sit: 0, lie: 0 }; this.from = { ...this.o }; this.tg = { ...this.o, f: [0, 0, 0, 0], l: [0, 0, 0, 0] }; this.b = 1; this.m = ''; this.rot = new Spring; this.legs = [0, 1, 2, 3].map(() => new Spring); this.tl = new Spring; this.kick = 0 }
  update(dt) {
    const p = this.p, m = p.mode, t = p.t, c = CAST.cat, f = p.facing < 0 ? -1 : 1
    if (m !== this.m) { for (const k in this.o) this.from[k] = Array.isArray(this.o[k]) ? this.o[k].slice() : this.o[k]; this.b = this.m ? 0 : 1; this.m = m; p.mt = 0; this.kick = 1 }
    this.b = min(1, this.b + dt / .15); this.kick *= exp(-dt * .8)
    const g = this.tg, run = m === 'run', go = m === 'walk' || run || abs(p.speed) > 4, v = abs(p.speed) || (run ? c.run : go ? c.walk : 0), S = run ? 86 : 34 * clamp(Math.pow(v / 55, .5), .6, 1.5)
    p.hang.x = 9 * f; p.hang.y = -36; p.headY = 32
    Object.assign(g, { x: 0, y: 0, rot: 0, long: 0, arch: 0, hd: p._glance() * .18, hx: 17, hy: -28, tail: 0, sit: 0, lie: 0 })
    const X = [11, -13, 14, -16]; for (let i = 0; i < 4; i++) { g.f[i] = X[i]; g.l[i] = 0 }
    if (go) {
      p.phase = (p.phase + v * dt / S) % 1; const d = run ? .38 : .62, off = run ? [0, .55, .12, .67] : [0, .75, .5, .25]
      for (let i = 0; i < 4; i++) { const q = (p.phase + off[i]) % 1, A = S * d; if (q < d) { g.f[i] += A / 2 - A * q / d } else { const u = (q - d) / (1 - d); g.f[i] += -A / 2 + A * u; g.l[i] = sin(PI * u) * (run ? 9 : 5) } }
      g.y = sin(p.phase * TAU * (run ? 1 : 2)) * (run ? 3.4 : .7) - (run ? 2 : 0); g.rot = run ? sin(p.phase * TAU + 1) * .16 : 0; g.arch = run ? sin(p.phase * TAU) * .16 : .02; g.hd = -.05 + sin(p.phase * TAU * 2) * .05; g.tail = run ? 1 : .3; g.hy = -29
    } else switch (m) {
      case 'sit': case 'lookup': case 'idle': if (m !== 'idle' || true) { g.sit = 1; g.rot = -.62; g.y = 1; g.x = -2; g.hx = 9; g.hy = -38; g.f[0] = 10; g.f[2] = 13; g.f[1] = 3; g.f[3] = 0; if (m === 'lookup') g.hd = -.5; if (m === 'idle') { const u = (t + p.seed) % 8.5, e = smooth(0, .3, u) * (1 - smooth(2.4, 2.8, u)); if (e > 0) { const k = sin(u * 11); g.f[0] = lerp(10, 17, e); g.l[0] = (25 + k * 2.4) * e; g.hd = lerp(g.hd, .32 + k * .09, e); g.hy += (1.5 + k) * e } } } break
      case 'play': case 'point': case 'talk': { const k = sin(t * 9), h2 = sin(t * 2.2) > -.3 ? 1 : .2; g.sit = 1; g.rot = -.75; g.y = 1; g.x = -3; g.hx = 7; g.hy = -40; g.hd = -.12 + k * .04; g.f[0] = 21 + k * 5 * h2; g.l[0] = (28 + k * 7) * h2; g.f[2] = 11; g.f[1] = 2; g.f[3] = -1; break }
      case 'sleep': g.lie = 1; g.y = 12; g.hx = 15; g.hy = -20 + sin(t * 1.2) * .5; g.hd = .3; g.f[0] = 20; g.f[2] = 23; g.f[1] = -6; g.f[3] = -9; g.hx = 17; g.arch = .1 + sin(t * 1.2) * .03; g.tail = -1; break
      case 'cower': case 'shiver': g.arch = .42; g.y = -2 + sin(t * 40) * .3; g.hx = 15; g.hy = -22; g.hd = .1; g.f[0] = 6; g.f[1] = -7; g.f[2] = 9; g.f[3] = -10; g.tail = 2; break
      case 'land': g.y = 9 * exp(-p.mt * 7); break
      case 'cheer': case 'dance': case 'wave': g.rot = -1.05; g.y = -4 - abs(sin(t * 6)) * 5; g.x = -6; g.hx = 3; g.hy = -46; g.f[1] = -5; g.f[3] = -9; g.f[0] = 18 + sin(t * 12) * 4; g.l[0] = 40; g.f[2] = 16 - sin(t * 12) * 4; g.l[2] = 36; break
      case 'tiptoe': g.rot = .04; g.y = -1; g.arch = .22; g.hy = -24; g.hx = 19; g.hd = -.1; g.tail = .3; break
      case 'drawer': { const k = 1 - clamp(p.peek ?? 1); g.sit = 1; g.y = 25 + 13 * k; g.hx = 9; g.hy = -38; g.f[0] = 17; g.l[0] = 28; g.f[2] = 4; g.l[2] = 28; g.f[1] = 3; g.f[3] = 0; g.rot = -.62; break }
      case 'climb': g.rot = -1.4; g.y = -8; g.hx = 3; g.hy = -48; for (let i = 0; i < 4; i++) { g.f[i] = 12; g.l[i] = (i % 2 ? 4 : 32) + sin(t * 9 + i * 2) * 6 } break
      case 'dangle': case 'fall': case 'plank': case 'hung': g.long = 1; break
    }
    const o = this.o, w = smooth(0, 1, this.b)
    for (const k in o) { if (Array.isArray(o[k])) for (let i = 0; i < 4; i++) o[k][i] = lerp(this.from[k][i], g[k][i], w); else o[k] = lerp(this.from[k], g[k], w) }
    if (p.look && p._x !== null && !g.long) { const s = p._s || 1; o.hd = clamp(atan2(p.look.y - (p._y - 34 * s), abs(p.look.x - p._x) + 10), -.8, .5) }
    const vx = p.vel.x * f, eq = clamp(-vx * .0016, -1.2, 1.2), n = max(1, ceil(dt / .01)), h = dt / n
    for (let i = 0; i < n; i++) { this.rot.step(g.long ? eq + sin(t * 2) * .05 : 0, 44, 3, h); for (let j = 0; j < 4; j++) this.legs[j].step(g.long ? eq + sin(t * (12 + j) + j * 2) * this.kick * .9 + (j < 2 ? .35 : .1) : 0, 60, 3, h); this.tl.step(go ? .3 : 0, 40, 5, h) }
  }
  _tail(g, x, y, mode, long) { // the tail writes question marks
    const t = this.p.t, n = 13, pts = this.pts || (this.pts = new Float32Array(28)); let a = long ? PI + .1 : mode < -.5 ? -2.15 : mode > 1.5 ? .15 : lerp(-1.25, -2.0, clamp(mode, 0, 1)) + .55, px = x, py = y
    const w = sin(t * 1.5), L = mode > 1.5 ? 3.4 : 3.5
    if (long) a = 2.9 + this.rot.a
    for (let i = 0; i < n; i++) {
      pts[i * 2] = px; pts[i * 2 + 1] = py; const u = i / (n - 1)
      let bend
      if (long) bend = sin(t * 3 - u * 4) * .16; else if (mode < -.5) bend = u < .45 ? .09 : .34; else if (mode > 1.5) bend = sin(t * 30 + i) * .06; else if (mode > .7) bend = -.05 + sin(t * 9 - u * 5) * .12
      else bend = u < .3 ? .26 + w * .05 : u < .52 ? -.05 : .56 + w * .12 // up, then the hook
      a += bend; px += sin(a) * L; py -= cos(a) * L
    }
    g.beginPath(); const wd = i => mode > 1.5 ? 3.4 - i * .12 + (i % 2) * 1.6 : 2.5 - i * .1
    for (let s = 0; s < 2; s++) for (let q = 0; q < n; q++) { const i = s ? n - 1 - q : q, j = min(n - 2, i), dx = pts[j * 2 + 2] - pts[j * 2], dy = pts[j * 2 + 3] - pts[j * 2 + 1], l = hypot(dx, dy) || 1, k = (s ? -1 : 1) * wd(i); g[s || q ? 'lineTo' : 'moveTo'](pts[i * 2] - dy / l * k, pts[i * 2 + 1] + dx / l * k) }
    g.closePath(); g.fill()
    if (mode > -.5 && mode < .7 && !long) { const i = n - 1; g.beginPath(); g.arc(pts[i * 2], pts[i * 2 + 1], 2.1, 0, TAU); g.fill() }
  }
  paint(g) {
    const P = CATP(), o = this.o, p = this.p
    if (o.long > .5) { // a cat held at the scruff is twice as long
      const hx = 9, hy = -36, flat = p.mode === 'plank'; g.save(); if (flat) { g.translate(41, -22); g.rotate(PI / 2) } else { g.translate(hx, hy); g.rotate(-this.rot.a) }
      this._tail(g, -2, 33, 0, true)
      for (const [j, x, y] of [[2, 3, 7], [3, 3, 31], [0, -1, 7], [1, -1, 32]]) { g.save(); g.translate(x, y); g.rotate(flat ? (j % 2 ? -.08 : -2.85) : -(this.legs[j].a - this.rot.a + (j % 2 ? .1 : .5))); if (j < 2) { seam(g, P.up.line, 1.5) } g.fill(P.up.body); g.translate(0, 8); g.rotate(j % 2 ? .5 : -.4); g.fill(P.lo.body); g.restore() }
      g.fill(P.long.body, 'evenodd'); g.translate(1, 0); g.rotate(p.look ? 0 : p._glance() * .3); this._face(g, P, 1); g.restore(); return
    }
    g.save(); g.translate(o.x, o.y)
    const bx = 0, by = -24, c = cos(o.rot), s = sin(o.rot), at = (x, y) => [bx + x * c - (y - by) * s, by + x * s + (y - by) * c]
    const [tx, ty] = at(-19, -25); this._tail(g, tx, ty, o.tail)
    const leg = (i, sx, sy, near) => { const [hx, hy] = at(sx, sy), fx = o.f[i] - o.x, fy = -2 - o.l[i] - o.y, dx = fx - hx, dy = fy + 9 - hy - 9, d = clamp(hypot(dx, dy), 3, 17.6), b = atan2(dx, dy), A = acos(clamp((64 + d * d - 100) / (16 * d), -1, 1)), k = PI - acos(clamp((64 + 100 - d * d) / 160, -1, 1)), dir = i % 2 ? 1 : -1, a = b + A * dir; g.save(); g.translate(hx, hy); g.rotate(-a); if (near) seam(g, P.up.line, 1.4); g.fill(P.up.body); g.translate(0, 8); g.rotate(k * dir); g.fill(P.lo.body); g.restore() }
    leg(2, 12, -20, false); leg(3, -14, -19, false)
    g.save(); g.translate(bx, by); g.rotate(o.rot); g.transform(1, 0, 0, 1 + o.arch, 0, -o.arch * 6); g.translate(0, -by); g.fill(P.body.body, 'evenodd'); g.restore()
    leg(0, 10, -20, true); leg(1, -15, -19, true)
    // neck
    const [nx, ny] = at(12, -26); g.beginPath(); g.moveTo(nx - 6, ny - 5); g.lineTo(nx + 3, ny + 8); g.lineTo(o.hx + 6, o.hy + 2); g.lineTo(o.hx - 7, o.hy - 1); g.fill()
    g.translate(o.hx, o.hy); g.rotate(o.hd); this._face(g, P, 1); g.restore()
  }
  _face(g, P) {
    const p = this.p; seam(g, P.head.line, 1.4); g.fill(P.head.body, 'evenodd')
    g.lineWidth = .5; for (let i = -1; i < 2; i++) { g.beginPath(); g.moveTo(9.6, .4 + i * .5); g.lineTo(20, -1 + i * 3); g.stroke() }
    if (p.mode === 'sleep' || p._blink < 0) { g.beginPath(); g.arc(5.4, -6.6, 3, 0, TAU); g.arc(-1.4, -6.8, 2.6, 0, TAU); g.fill() }
    else { const q = p.look ? .5 : p._glance() * .7; g.beginPath(); g.ellipse(5.4 + q, -6.6, .8, 2.3, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(-1.4 + q, -6.8, .7, 2, 0, 0, TAU); g.fill() }
  }
}

/* ------------------------------------------------------------------ props that stand or fly on their own */
const PR = {
  kite: lazy(() => card('0,-44 27,-10 0,46 -27,-10', slit(-1.2, -39, -1.2, -13, 1), eyeAt(-8.6, -17, 4.2, 3.6), eyeAt(8.6, -17, 4.2, 3.6), [[-11, -1, 0], [-6, 5.4, 1], [0, 7.4, 1], [6, 5.4, 1], [11, -1, 0], [6, 10.6, 1], [0, 13.6, 1], [-6, 10.6, 1]], slit(-22, -10, 22, -10, 1.1), tri(0, -4, 1.6, 4.6), slit(0, 18, 0, 38, 1.2))),
  wheel: lazy(() => { const hs = [dot(0, 0, 2.2)]; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, b = (i + 1) / 10 * TAU, q = (r, w) => [cos(w) * r, sin(w) * r, 0], g1 = .085, g2 = .24; hs.push([q(27.4, a + g1), q(28.2, (a + b) / 2), q(27.4, b - g1), q(8, b - g2), q(8, a + g2)]) } const o = []; for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; o.push([cos(a) * 34, sin(a) * 34, 0]) } return card(o, hs, row(10, 0, 0, 9, 0, (x) => dot(cos((x + .5) / 10 * TAU) * 31, sin((x + .5) / 10 * TAU) * 31, .9, 5))) }),
  barrel: lazy(() => card('-44,-4 -52,-7s -56,-1s -52,6s -44,5 -40,15s -31,18 -31,20 -26,20 -26,17.6 8,14 8,16.6 13,16.4 13,13.6 62,10 62,13 66,16 78,18 80,-17 67,-14 63,-11 62,-9 13,-12.4 13,-15 8,-15 8,-13 -10,-14.4 -12,-20s -18,-22s -20,-15.4 -26,-16 -26,-19 -31,-19 -31,-17 -40,-14s', [bar(-22, -12, -22, 13.4, 1.6), bar(17.4, -9.6, 18, 10.6, 1.4), bar(22, -9.4, 22.4, 10.2, 1.4)], star5(-3, 0, 8, .5, 8), [bar(69, -9.6, 69.6, 12, 1.4)], row(4, 32, -.4, 55, -.2, (x, y) => dia(x, y, 2.2, 4)))),
  carriage: lazy(() => card('8,-28 11,-50 9,-70 1,-73 -9,-69 -13,-46 -44,-21s -78,-6s -92,-9 -96,-3 -90,1 -70,1 -40,-5 -4,-22', slit(-30, -20, -68, -5, 1.6), dot(-86, -4, 2))),
  ball: lazy(() => card('0,-11s 8,-8s 11,0s 8,8s 0,11s -8,8s -11,0s -8,-8s', slit(-6.4, -3, -2, -7, 1.6))),
  basket: lazy(() => card('-26,-26 -28,-30 -20,-31 -18,-46s 0,-58s 18,-46s 20,-31 28,-30 26,-26 21,-3 18,0 -18,0 -21,-3', [[-16, -31, 0], [-14, -44, 1], [0, -53.6, 1], [14, -44, 1], [16, -31, 0]], row(6, -20, -20, 20, -20, (x, y, i) => slit(x - 3, y - 3 + (i % 2), x + 3, y + 3 - (i % 2), 1.6)), row(5, -15, -12, 15, -12, (x, y, i) => slit(x - 3, y + 3, x + 3, y - 3, 1.6)), row(5, -14.6, -5, 14.6, -5, (x, y) => slit(x - 3, y - 2, x + 3, y + 2, 1.5)))),
  cart: lazy(() => card('-62,-34 -66,-58 48,-56 50,-36 96,-48 98,-44 50,-28 44,-24 -56,-24', row(5, -54, -46, 38, -45, (x, y) => [[x - 7, y - 7, 0], [x + 7, y - 6.6, 0], [x + 6.4, y + 7, 0], [x - 6.6, y + 7, 0]]), [bar(-54, -31, 40, -31, 1.4)])),
  star: lazy(() => card(star5(0, 0, 22, .46, 5).map(q => [q[0], q[1], 0]), star5(0, 0, 11, .46, 5), row(5, 0, 0, 4, 0, x => dot(cos(-PI / 2 + x / 5 * TAU) * 15, sin(-PI / 2 + x / 5 * TAU) * 15, 1, 5)))),
  moon: lazy(() => card('14,-69 -8,-70s -38,-60s -62,-34s -70,0s -62,34s -38,60s -8,70s 22,67 6,58s -10,44s -11,33 -3,29s -1,23s -9,19 -4,16.6 -10,12 -1,7.6s 9,1.4 8,-3 -8,-11s -14,-20s -10,-30s -6,-48s', [eyeAt(-24, -15, 8, 5)], [[-31, 27, 0], [-22, 31, 1], [-12.6, 26.6, 0], [-21, 34.6, 1]], star5(-46, -8, 5, .45), star5(-40, 24, 3.6, .45), star5(-29, 48, 4.4, .45), star5(-31, -42, 4, .45), slit(-34, -25, -17, -26, 2), dot(-54, 12, 1.8), dot(-14, 56, 1.8), dot(-49, -29, 1.8), slit(-28, 8, -21, 13, 1.4))),
  sheep: lazy(() => ({
    body: card('-29,-22s -34,-29s -29,-36s -27,-42s -18,-44s -12,-49s -3,-46s 5,-49s 13,-45s 21,-43s 24,-36s 29,-31s 25,-24s 23,-17s 14,-16s 8,-12s 0,-15s -8,-12s -15,-16s -24,-15s', [[-18, -30, 1], [-14, -35, 1], [-10, -31, 1], [-13.4, -28.6, 1], [-14, -31, 1], [-16, -28, 1]], [[2, -32, 1], [6, -37, 1], [10, -33, 1], [6.6, -30.6, 1], [6, -33, 1], [4, -30, 1]], [[-8, -21, 1], [-4, -26, 1], [0, -22, 1], [-3.4, -19.6, 1], [-4, -22, 1], [-6, -19, 1]], [[12, -22, 1], [15, -26, 1], [18.6, -22.6, 1], [15.6, -20.6, 1], [15, -22.6, 1], [13.6, -20, 1]]),
    head: card('-5,-6s -1,-11s 5,-10s 8,-7 15,1s 16,6s 11,8.4s 3,5s -4,3s', eyeAt(5.6, -3, 2.2, 1.9), slit(11.6, 5.6, 14.6, 4.4, .9)), ear: card('0,-1.6 -6,-1s -10,4s -5,4.6s 1,1.6'), leg: limb([[0, 2.4, 2.4], [8, 1.7, 1.7], [14, 1.7, 1.7, 1], [18, 2.4, 2.8, 1]]),
  })),
  goat: lazy(() => ({
    body: card('-30,-32s -31,-42s -24,-46 -10,-43s 6,-45s 17,-50s 24,-46s 24,-34s 17,-25s 4,-24s -12,-22s -24,-24s', slit(-20, -30, -14, -40, 1.2), slit(-10, -28, -6, -39, 1.2), slit(0, -28, 4, -40, 1.2), slit(10, -29, 13, -42, 1.2)),
    head: card('-6,8 -7,-2s -5,-9 -9,-22s -20,-31s -10,-28s -2,-19s 0,-11 6,-9s 17,1s 17,5s 11,6.6 12,12 9,18 6,9 1,8', eyeAt(5, -3.6, 2.4, 1.8), slit(-3.6, -13, -8.6, -23, 1)), ear: card('0,-1.6 -7,-3s -12,0s -6,2.6s 1,1.6'), leg: limb([[-4, 3.6, 3.6], [0, 3.4, 3.4], [12, 1.8, 1.8], [22, 1.6, 1.6, 1], [26, 2.4, 3, 1]]), tail: card('0,3 -7,-6 -10,-14 -4,-9 -5,-13 1,-5 4,1'),
  })),
  fish: lazy(() => card('24,0 17,-7s 4,-10.6s -8,-6s -15,-1.6 -26,-9 -22,0 -26,9 -15,1.6 -8,6s 0,9s -2,13 6,9s 17,6s', eyeAt(15.6, -2, 2.4, 2.2), row(3, 8, -4, -4, -2.6, (x, y) => [[x, y - 2, 0], [x - 3, y + 2, 1], [x, y + 6, 0], [x - 1.4, y + 2, 1]]), slit(20, 2, 16.6, 3.4, .9))),
  pigeonB: lazy(() => card('13,-13 9.6,-14.4s 8,-18.4s 3.4,-19s .6,-15.4s -1,-11s -8,-9s -15,-6.6 -24,-5 -23,-2.6 -13,-1.6s -4,.6s 4,-1.6s 8,-7s 8.6,-12', dot(6, -15.6, 1.3), slit(-1, -6, -12, -4.4, 1.3), slit(1, -3.4, -8, -2.2, 1))),
  pigeonW: lazy(() => card('4,1 1,-7s -5,-17s -16,-27 -14,-20 -20,-21 -16,-14 -20,-13 -14,-8 -16,-6 -8,-1s -3,3s', slit(-2, -4, -10, -17, 1.1), slit(-4, -3, -12, -11, 1))),
  pigeonL: lazy(() => card('-.7,0 .7,0 .6,5 4,6 .6,6.6 -2,6.4 -.6,5')),
  monument: lazy(() => ({
    plinth: card('-52,0 -53,-9 -45,-10 -43,-17 -38,-18 -36,-72 -42,-74 -44,-81 -37,-86 38,-87 45,-81 43,-74 37,-72 39,-18 44,-17 46,-10 54,-9 53,0', [[[-29, -62, 0], [29, -63, 0], [30, -27, 0], [-29, -26, 0]], [[-26.6, -59.6, 0], [26.6, -60.6, 0], [27.4, -29.4, 0], [-26.6, -28.6, 0]]], [bar(-33, -78, 33, -79, 1.6), bar(-42, -13, 42, -13, 1.4)], [[-20, -33, 0], [-17, -45, 1], [-9, -52, 1], [-13, -44, 1], [-14, -34, 0]], [[20, -33, 0], [17, -45, 1], [9, -52, 1], [13, -44, 1], [14, -34, 0]], star5(0, -45, 7.4, .45), [bar(-9, -34.6, 9, -34.6, 1.8)]),
    // a gloved civic hand, raised as if to swear an oath or to order tea: the little finger insists
    hand: card('-25,-84 -28,-104 -31,-106 -30,-116 -22,-118 -25,-132s -36,-142s -52,-153s -61,-165s -58,-175s -48,-174s -35,-162s -25,-153 -22,-164 -26,-196s -25,-218s -17,-223s -10,-216s -8,-192 -5,-170 -2,-171 -2,-204s 2,-233s 9,-237s 15,-230s 14,-204 12,-171 15,-170 21,-196s 26,-212s 33,-213s 36,-205s 32,-186s 26,-162 30,-161s 43,-179s 56,-194s 63,-193s 63,-186s 53,-168s 41,-150s 32,-137s 27,-126s 24,-117 31,-115 31,-105 28,-103 26,-84', [bar(-27, -111, 27, -110, 2)], row(6, -21, -97, 21, -96, (x, y) => dia(x, y, 2, 4.4)), slit(-14, -160, 16, -157, 1.8), slit(-20, -148, 10, -128, 2), slit(-16, -132, -4, -152, 1.6), slit(20, -146, 6, -124, 1.6), slit(-21, -213, -14, -214, 1.6), slit(4.6, -227, 11, -227, 1.6), slit(27, -204, 32, -202, 1.6), slit(54.6, -189, 59.4, -185, 1.5), slit(-55, -167, -50, -171, 1.6), [bar(-21, -190, -12, -191.6, 1.3), bar(0, -196, 12, -196, 1.3), bar(19, -186, 29, -183, 1.3)]),
    wreath: card('-37,-94 -41,-101s -34,-104 -31,-98 -24,-102s -20,-97 -13,-101s -9,-95 -2,-99s 3,-94 9,-99s 14,-94 20,-100s 25,-96 31,-102s 38,-101 37,-95s 31,-90 24,-91 18,-86s 13,-90 7,-85s 1,-89 -5,-85s -10,-90 -16,-86s -21,-91 -27,-87s -31,-91', row(7, -28, -95, 28, -94.6, (x, y) => slit(x - 3, y + 2, x + 3, y - 2, 1.1))),
  })),
  candle: lazy(() => card('-13,0 -14,-3 -5,-5 -5.4,-34 -7,-36s -4,-39s -1,-38 -.6,-42 .6,-42 1,-38 5,-39 5,-5 10,-6s 17,-9s 18,-3s 13,0', ring(13.4, -5, 2.4, 0.1).slice(0, 1), slit(-2, -10, -2, -30, 1.2))),
  flame: lazy(() => card('0,2 -4,-2s -4.6,-8s -1,-14s 0,-21 3,-13s 4.8,-7s 3.6,-1s', [[0, -1.4, 0], [-2, -5, 1], [0, -11, 0], [2.2, -5, 1]])),
  boat: lazy(() => card('-34,-14 -12,-13 0,-36 13,-13 35,-15 22,1 -21,1', slit(-31, -12.6, -10, -2, 1.2), slit(31, -13, 9, -2, 1.2), slit(0, -31, 0, -13, 1.2), slit(-10, -12.4, 10, -12.4, 1))),
  bucket: lazy(() => card('-15,-30 -16,-33 16,-33.6 15,-30 11,0 -11,0', [bar(-13, -25, 13, -25, 1.5), bar(-11, -7, 11, -7, 1.5)], row(4, -7, -16, 7, -16, (x, y) => slit(x, y - 6, x * .92, y + 6, .9)))),
  trunk: lazy(() => card('-36,0 -37,-24 -38,-32s -30,-39 30,-40 38,-32s 37,-24 36,0 30,0 30,-2 -30,-2 -30,0', [bar(-36, -24, -6, -24, 1.6), bar(6, -24, 36, -24, 1.6)], [[-4, -27, 0], [4, -27, 0], [4, -18, 0], [0, -16, 0], [-4, -18, 0]], [bar(-22, -37, -22, -27, 1.6), bar(-22, -21, -22, -4, 1.6), bar(22, -37, 22, -27, 1.6), bar(22, -21, 22, -4, 1.6)], row(4, -32, -5, -26, -5, (x, y) => dot(x, y, .8)), star5(-12.6, -11, 4, .45), heart(12, -11, 4))),
  tube: lazy(() => card('-62,-5 -58,-6 -57,-4.6 -30,-7 -30,-9.6 -25,-10 -25,-8 14,-11 14,-14 20,-14.6 20,-12 70,-16 70,-20 78,-20.6 78,20.6 70,20 70,16 20,12 20,14.6 14,14 14,11 -25,8 -25,10 -30,9.6 -30,7 -57,4.6 -58,6 -62,5', [bar(-20, -5.6, -20, 5.6, 1.4), bar(26, -9, 26, 9, 1.4), bar(65, -13, 65, 13, 1.6)], star5(44, 0, 8, .45, 6), row(4, -14, 0, 8, 0, (x, y) => dia(x, y, 1.8, 3.4)))),
  tripod: lazy(() => card('-4,-104 5,-104 6,-96 9,-60 27,-1 31,0 21,0 6,-52 2,-55 2,0 -2,0 -2,-55 -6,-52 -20,0 -31,0 -27,-1 -9,-60 -6,-96', dot(0, -98, 2.2), [[-5, -76, 0], [5, -76, 0], [5.4, -64, 0], [-5.4, -64, 0]].map(q => q), dot(0, -86, 2))),
  signP: lazy(() => card('-3,0 -2.6,-52 -40,-50 -42,-86 42,-89 40,-53 2.8,-52 3.4,0')),
}
function signLines(g, str, x, y, w, h, color) {
  const L = tr(str).split('\n'), T = lettering.text, M = lettering.measure; g.save(); g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'
  let fs = min(20, h / L.length * .94); const font = () => { g.font = '700 ' + fs + 'px "Futura","Gill Sans",sans-serif' }; font()
  const wide = max(...L.map(l => T && M ? M(l, fs) : g.measureText(l).width)); if (wide > w) { fs *= w / wide; font() }
  L.forEach((l, i) => { const Y = y + (i - (L.length - 1) / 2) * fs * 1.12; if (T) T(g, l, x, Y + fs * lettering.shift, fs, { align: 'center', color, wobble: .5 }); else g.fillText(l, x, Y + fs * .04) }); g.restore()
}
function paintKite(g, x, y, s, rot, t) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s)
  // tail first: a string with paper bows
  const n = 14, L = 96; let px = 0, py = 44; g.lineWidth = 1.3; g.beginPath(); g.moveTo(px, py); const bows = []
  for (let i = 1; i <= n; i++) { const u = i / n, qx = sin(t * 2.6 - u * 5.4) * 17 * u - u * 34, qy = 44 + u * L * (.92 + .06 * sin(t * 1.7)); g.lineTo(qx, qy); if (i % 3 === 0) bows.push(qx, qy, atan2(qy - py, qx - px)); px = qx; py = qy } g.stroke()
  for (let i = 0; i < bows.length; i += 3) { g.save(); g.translate(bows[i], bows[i + 1]); g.rotate(bows[i + 2]); g.beginPath(); g.moveTo(-1, 0); g.lineTo(-4, -9); g.lineTo(4, -8); g.lineTo(1, 0); g.lineTo(4, 8.4); g.lineTo(-4, 9); g.closePath(); g.fill(); g.restore() }
  g.fill(PR.kite().body, 'evenodd'); g.restore()
}
/** All props are drawn straight onto ctx in pure black (opt.ink). Things that stand have their origin at the ground, things that fly in their middle. */
export function drawProp(ctx, name, x, y, s = 1, opt) {
  if (ctx._under && (RIMMED.has(name) || MORE.prop[name]?.rim) && !opt?.ink) { const m = ctx.getTransform(), R = 110 * s * hypot(m.a, m.b), X = m.a * x + m.c * y + m.e, Y = m.b * x + m.d * y + m.f; if (over(ctx, X - R, Y - R * 1.2, R * 2, R * 1.4)) { ctx.save(); ctx.globalCompositeOperation = 'lighten'; for (const [u, v] of [[-1.7, 0], [1.7, 0], [0, -1.7]]) drawProp(ctx, name, x + u, y + v, s, { ...opt, ink: RIM, thread: true }); ctx.restore() } }
  const o = opt || {}, t = o.t || 0, g = ctx, fl = o.flip === true || o.flip === -1 ? -1 : 1, eo = 'evenodd'
  g.save(); g.translate(x, y); g.scale(s * fl, s); if (o.rot && name !== 'cannon' && name !== 'telescope') g.rotate(o.rot); if (o.alpha !== undefined) g.globalAlpha *= o.alpha
  g.fillStyle = g.strokeStyle = o.ink || '#000'
  const strings = (pts, up) => { g.lineWidth = .9 / max(.5, s) * max(.5, s); g.beginPath(); for (const [a, b] of pts) { g.moveTo(a, b); g.lineTo(a * .96, b - up) } g.stroke() }
  switch (name) {
    case 'kite': if (o.to) { const tx = (o.to.x - x) / (s * fl), ty = (o.to.y - y) / s; g.save(); if (o.rot) g.rotate(-o.rot); g.lineWidth = 1.1 / s; g.beginPath(); g.moveTo(0, -8); g.quadraticCurveTo(tx * .5, ty * .5 + (o.slack === undefined ? 30 : o.slack) / s, tx, ty); g.stroke(); g.restore() } paintKite(g, 0, 0, 1, 0, t); break // opt.to = world point where the string is held
    case 'cannon': { // origin on the ground under the axle, opt.rot = elevation, both signs mean up (a cannon never aims at its own feet), opt.recoil 0..1
      const rc = (o.recoil || 0) * 16; g.translate(-rc, 0); g.fill(PR.carriage().body, eo); g.save(); g.translate(1, -68); g.rotate(o.rot === undefined ? -.32 : -abs(o.rot)); g.translate(-rc * .5, 0); g.fill(PR.barrel().body, eo); g.restore(); g.save(); g.translate(0, -34); g.rotate(-rc / 34 + (o.roll || 0)); g.fill(PR.wheel().body, eo); g.restore(); break }
    case 'cannonball': g.fill(PR.ball().body, eo); break
    case 'loaf': g.fill(H.loaf().body, eo); break
    case 'violin': g.fill(H.violin().body, eo); break
    case 'basket': g.fill(PR.basket().body, eo); if (o.full) { g.save(); g.translate(-6, -36); g.rotate(-.5); g.fill(H.loaf().body, eo); g.restore() } break
    case 'cart': g.fill(PR.cart().body, eo); g.save(); g.translate(-8, -24); g.scale(.7, .7); g.rotate(o.roll || 0); g.fill(PR.wheel().body, eo); g.restore(); break
    case 'umbrella': { const u = H.umbrella(); if (o.open !== undefined && o.open !== 1) { MORE.hold.umbrella.prop(g, o.open); break } g.fill(u.pole.body, eo); g.fill(u.can.body, eo); break }
    case 'tophat': g.fill(spec('mayor').hat.body, eo); break
    case 'ladder': g.translate(0, -84); g.fill(H.ladder().body, eo); break
    case 'net': { // a landing net on a long stick, origin at the grip
      g.lineWidth = 2.6; g.beginPath(); g.moveTo(0, 30); g.lineTo(.6, -52); g.stroke(); g.lineWidth = 2.2; g.beginPath(); g.ellipse(2, -96, 19, 7, .1, 0, TAU); g.stroke(); g.lineWidth = .8; const w = sin(t * 2) * 5; for (let i = 0; i <= 6; i++) { const u = i / 6 * 2 - 1; g.beginPath(); g.moveTo(2 + u * 19, -95 + sqrt(1 - u * u) * 5); g.quadraticCurveTo(2 + u * 17, -66, 4 + w + u * 4, -48); g.stroke() } for (let j = 1; j < 5; j++) { const v = j / 5, r = lerp(19, 5, v * v); g.beginPath(); g.moveTo(2 - r + w * v, -92 + v * 42); g.quadraticCurveTo(2 + w * v, -84 + v * 42, 2 + r + w * v, -92 + v * 42); g.stroke() } break }
    case 'star': { const w = sin(t * .9 + x * .01) * .1; g.translate(0, -(o.string || 120)); g.rotate(w); strings([[0, (o.string || 120) - 21]], (o.string || 120) - 21); g.translate(0, o.string || 120); g.rotate(w); g.scale(.9 + .1 * cos(t * .7 + x), 1); if (o.lit) { g.save(); g.globalAlpha *= o.lit; g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 11, 0, TAU); g.fill(); g.restore() } g.fill(PR.star().body, eo); break }
    case 'moon': { const L = o.string === undefined ? 200 : o.string, w = sin(t * .6) * .03; g.rotate(w); if (L) strings([[-34, -60], [6, -68]], L); if (o.lit) { g.save(); g.globalAlpha *= clamp(o.lit); g.fillStyle = '#fff'; g.fill(PR.moon().line); g.restore() } g.fill(PR.moon().body, eo); g.save(); g.beginPath(); const op = o.sleep ? 0 : 1; if (op) g.arc(-21 + sin(t * .5) * 2, -15, 3, 0, TAU); g.fill(); g.restore(); break }
    case 'pigeon': if (o.fly) { const f = sin(t * 17), k = .35 + .75 * f; g.save(); g.translate(-1, -9); g.save(); g.scale(.9, k); g.rotate(.3); g.fill(PR.pigeonW().body, eo); g.restore(); g.restore(); g.save(); g.rotate(-.12); g.fill(PR.pigeonB().body, eo); g.restore(); g.save(); g.translate(1, -8); g.scale(1, k * 1.05); g.fill(PR.pigeonW().body, eo); g.restore() }
      else { const u = (t * .37 + hash(round(x))) % 1, pk = u < .4 ? max(0, sin(u / .4 * PI * 3)) : 0; g.fill(PR.pigeonL().body); g.save(); g.translate(3, 0); g.fill(PR.pigeonL().body); g.restore(); g.translate(0, .6); g.rotate(pk * .95); g.fill(PR.pigeonB().body, eo) } break
    case 'sheep': case 'goat': { // opt.walk = step phase in turns, opt.eat 0..1
      const A = PR[name](), gt = name === 'goat', ph = o.walk === undefined ? null : o.walk * TAU, yy = gt ? -26 : -18, xs = gt ? [18, -20, 14, -24] : [15, -14, 10, -19], eat = o.eat === undefined ? max(0, sin(t * .5 + x)) * .9 : o.eat
      xs.forEach((q, i) => { g.save(); g.translate(q, yy); if (ph !== null) g.rotate(sin(ph + [0, PI, PI, 0][i]) * .42); g.fill(A.leg.body); g.restore() })
      if (gt) { g.save(); g.translate(-28, -42); g.rotate(sin(t * 9) * .2 * (sin(t) > .2 ? 1 : 0)); g.fill(A.tail.body); g.restore() }
      g.fill(A.body.body, eo); g.save(); g.translate(gt ? 21 : 26, gt ? -50 : -32); g.rotate((gt ? .9 : .75) * eat + (gt ? -.05 : .1)); if (eat > .5) g.translate(sin(t * 8) * .6, 0); g.fill(A.head.body, eo); g.translate(gt ? -5 : -1, gt ? -5 : -6); g.rotate(.2 + sin(t * 2.3) * .18); g.fill(A.ear.body); g.restore(); break }
    case 'fish': g.rotate(sin(t * 6) * .05); g.scale(1, 1); g.fill(PR.fish().body, eo); break
    case 'sign': { g.fill(PR.signP().body, eo); if (o.text) { g.save(); g.scale(fl, 1); g.rotate(-.03 * fl); signLines(g, String(o.text), 1 * fl, -69.6, 74, 31, o.light || '#fff'); g.restore() } break }
    case 'monument': { const M = PR.monument(); g.fill(M.plinth.body, eo); if (!o.noHand) { g.fill(M.hand.body, eo); g.fill(M.wreath.body, eo); if (o.pigeon !== false) { g.save(); g.translate(8, -241); g.scale(.8, .8); drawProp(g, 'pigeon', 0, 0, 1, { t, ink: o.ink }); g.restore() } } break }
    case 'candle': g.fill(PR.candle().body, eo); if (o.lit !== 0) { g.save(); g.translate(0, -41); g.transform(1, 0, sin(t * 7) * .1 + sin(t * 2.7) * .1, 1 + sin(t * 11) * .07, 0, 0); g.fill(PR.flame().body, eo); g.restore() } break
    case 'paperboat': g.rotate(sin(t * 1.7) * .06); g.fill(PR.boat().body, eo); break
    case 'bouquet': g.translate(0, -18); g.fill(H.bouquet().body, eo); break
    case 'lantern': g.translate(0, -38); g.rotate(sin(t * 1.6) * (o.hang ? .09 : 0)); g.fill(H.lantern().body, eo); break
    case 'telescope': g.fill(PR.tripod().body, eo); g.save(); g.translate(0, -104); g.rotate(o.rot === undefined ? -.5 : o.rot); g.fill(PR.tube().body, eo); g.restore(); break
    case 'bucket': g.lineWidth = 1.6; g.beginPath(); g.ellipse(0, -32, 14.6, 17, 0, PI, TAU); g.stroke(); g.fill(PR.bucket().body, eo); break
    case 'trunk': g.fill(PR.trunk().body, eo); break
    case 'shorthat': snip(g, 0); g.fill(spec('mayor').hat.body, eo); break
    case 'hattop': g.translate(0, 30); snip(g, 1); g.fill(spec('mayor').hat.body, eo); break   // the half that fell off, origin = middle of the cut
    default: if (MORE.prop[name]) { MORE.prop[name].draw(g, o, t, s, fl); break } g.beginPath(); g.arc(0, 0, 6, 0, TAU); g.fill()
  }
  g.restore()
}
/** set lettering.text and lettering.measure (from titles.js) and signs are written in the film's own alphabet (shift = baseline offset in font sizes) */
export const lettering = { text: null, measure: null, shift: .36 }
export const PROPS = ['kite', 'cannon', 'cannonball', 'loaf', 'basket', 'cart', 'umbrella', 'tophat', 'ladder', 'net', 'star', 'moon', 'pigeon', 'sheep', 'goat', 'fish', 'sign', 'monument', 'candle', 'paperboat', 'bouquet', 'lantern', 'telescope', 'bucket', 'trunk', 'violin']

/* ------------------------------------------------------------------ people from behind, in cinema seats */
// sh = shoulders (bottom edge at 0), hd = back of the head (origin at the neck), hp = scale of the profile when turned
const BUST = lazy(() => ({
  tilly: { sh: card('-33,2 -31,-16s -22,-27s -9,-31 -7,-38 7,-38 9,-31 22,-27s 31,-16s 33,2'), ny: -34, hd: card('-6,6 -13,2s -19,-9s -19,-23s -11,-35s 0,-39 11,-35s 19,-23s 19,-9s 13,2s 6,6', slit(0, -37, 0, 0, 1.5)), extra: 'braids', arm: 6, ps: 1.06 },
  mayor: { sh: card('-34,2 -33,-20s -26,-31s -8,-37 -9,-50 -4,-53 4,-53 9,-50 8,-37 26,-31s 33,-20s 34,2', slit(0, -34, 0, 0, 1.2)), ny: -48, hd: card('-6,8 -11,0s -13,-12s -11,-24s 0,-28s 11,-24s 13,-12s 11,0s 6,8', slit(-8, 0, 8, 0, 1)), hat: card('-24,-17 -25,-21 -14,-22 -14,-46 -17,-74 0,-77 17,-73 14,-46 14,-22 25,-22 24,-17 0,-14s', [bar(-13, -27, 13, -27, 2.6)]), arm: 5, ps: 1.05 },
  baker: { sh: card('-50,2 -49,-17s -38,-31s -14,-36 14,-36 38,-31s 49,-17s 50,2', slit(-30, 0, -9, -33, 1.6), slit(30, 0, 9, -33, 1.6)), ny: -34, hd: card('-10,6 -18,0s -21,-10s -17,-22s 0,-28s 17,-22s 21,-10s 18,0s 10,6', slit(-10, 0, 10, 0, 1.2)), hat: card('-17,-15 -17,-26 -28,-32s -31,-44s -22,-53s -14,-51 -9,-59s 4,-61s 11,-54 21,-55s 30,-45s 26,-33s 17,-26 17,-15 0,-12s', [bar(-15, -20, 15, -20, 1.4)], slit(-9, -28, -14, -45, 1.5), slit(0, -28, 0, -51, 1.5), slit(9, -28, 15, -45, 1.5)), arm: 9, ps: .95 },
  widow: { sh: card('-37,2 -36,-15s -26,-27s -8,-32 8,-32 26,-27s 36,-15s 37,2', row(7, -27, -9, 27, -9, (x, y) => tri(x, y - (27 - abs(x)) * .4, 2, 5)), row(6, -22, -18, 22, -18, (x, y) => dot(x, y - (22 - abs(x)) * .25, 1.1))), ny: -28, hd: card('-8,8 -15,5s -21,-8s -18,-25s -7,-35s 7,-35s 18,-25s 21,-8s 15,5s 8,8', row(5, -13, -3, 13, -3, (x, y) => dot(x, y + abs(x) * -.2, 1.4)), slit(-13, -10, 0, -30, 1.2), slit(13, -10, 0, -30, 1.2), slit(0, -8, 0, -30, 1.1)), extra: 'plume', arm: 5, ps: 1.02 },
  professor: { sh: card('-31,2 -30,-17s -21,-29s -7,-34 -8,-43 8,-43 7,-34 21,-29s 30,-17s 31,2'), ny: -42, hd: card('-6,8 -11,2 -22,6 -17,-2 -31,-4 -21,-10 -37,-19 -24,-20 -35,-35 -20,-30 -25,-49 -12,-37 -9,-56 0,-40 9,-57 12,-38 26,-48 21,-31 36,-33 24,-20 37,-17 21,-10 31,-2 17,-1 22,7 11,2 6,8', slit(-9, -14, -22, -22, 1.3), slit(9, -14, 23, -20, 1.3), slit(-4, -20, -10, -38, 1.3), slit(4, -20, 12, -37, 1.3), slit(0, -8, 0, -26, 1.2)), arm: 4.6, ps: 1.08 },
  constable: { sh: card('-45,2 -45,-20 -47,-27s -36,-33 -11,-37 -11,-45 11,-45 11,-37 36,-33 47,-27s 45,-20 45,2', row(5, -42, -26, -28, -29, (x, y) => dot(x, y, 1.2)), row(5, 28, -29, 42, -26, (x, y) => dot(x, y, 1.2)), slit(0, -30, 0, 0, 1.2)), ny: -42, hd: card('-11,9 -15,2s -16,-8s -13,-18s 13,-18s 16,-8s 15,2s 11,9', slit(-10, 1, 10, 1, 1)), stache: card('-14,-6 -29,-3.6s -39,-7s -42,-14 -43,-3s -31,4s -13,3 13,3 31,4s 43,-3s 42,-14 39,-7s 29,-3.6s 14,-6'), hat: card('-20,-9 -19,-20s -13,-31s -3,-35 -4,-38 -2,-39 0,-55 2,-39 4,-38 3,-35 13,-31s 19,-20s 20,-9 0,-5s', [bar(-17, -13, 17, -13, 1.2)], slit(0, -32, 0, -16, 1.2)), arm: 7, ps: 1.02 },
  fiddler: { sh: card('-35,2 -36,-15s -26,-28s -8,-33 8,-33 26,-28s 36,-15s 35,2', dia(-20, -13, 3.6, 6), dia(0, -16, 4, 7), dia(20, -13, 3.6, 6), dia(-10, -5, 2.4, 4), dia(10, -5, 2.4, 4)), ny: -34, hd: card('-13,10 -10,4 -17,6 -14,-2 -17,-10s -13,-21s 0,-26s 13,-21s 17,-10s 14,-2 17,6 10,4 13,10 5,5 0,10 -5,5'), hat: card('-31,-9s -35,-14s -18,-19 -14,-29s 0,-35s 13,-31s 17,-20 33,-19s 32,-13s 0,-10s', [bar(-14, -20, 15, -22, 1.6)]), extra: 'feather', arm: 5.4, ps: 1.05 },
  lamplighter: { sh: card('-40,2 -40,-17s -29,-30s -10,-35 10,-35 29,-30s 40,-17s 40,2', [bar(-26, -18, -15, -20, 1.3), bar(-27, -9, -15, -10, 1.3)], row(3, -25, -15, -17, -16, (x, y) => slit(x, y - 4, x, y + 6, 1))), ny: -31, hd: card('-9,8 -18,9 -15,2 -16,-8s -13,-20s 0,-25s 13,-20s 16,-8s 15,2 18,9 9,8'), hat: card('-24,-9s -27,-17s -18,-27s 0,-31s 18,-27s 27,-17s 24,-9s 0,-6s', slit(-19, -14, 19, -14, 1.3), slit(0, -28, 0, -16, 1.1), dot(0, -29, 1.4)), arm: 6, ps: 1 },
  cat: { sh: card('-17,2 -19,-9s -12,-23s 0,-27s 12,-23s 19,-9s 17,2', slit(-6, -5, 6, -5, 1.3), slit(-7, -11, 7, -11, 1.3)), ny: -22, hd: card('-10,4 -15,-3s -15,-12s -13,-17 -16,-31 -6,-21 6,-21 16,-31 13,-17 15,-12s 15,-3s 10,4 0,6s', slit(-13, -26, -10, -19, 1.2), slit(13, -26, 10, -19, 1.2)), arm: 0, ps: 1.3 },
}))
export const BUSTS = ['tilly', 'mayor', 'baker', 'widow', 'professor', 'constable', 'fiddler', 'lamplighter', 'cat']
/** Someone in a cinema seat from behind. y = bottom edge. lean -1..1, turn -1 (looks left) .. 1 (looks right), cheer 0..1, clap 0..1, wave 0..1 (one hand), talk 0..1, short: the Mayor's hat after the scissors */
export function drawBust(ctx, id, x, y, s = 1, opt) {
  const o = opt || {}, B = BUST()[id] || BUST().tilly, t = o.t || 0, seed = BUSTS.indexOf(id) * 1.7, lean = clamp(o.lean || 0, -1, 1), cheer = clamp(o.cheer || 0), wave = clamp(o.wave || 0), clap = clamp(o.clap || 0), turn = clamp(o.turn || 0, -1, 1), g = ctx
  g.save(); g.fillStyle = g.strokeStyle = o.ink || '#000'; if (o.alpha !== undefined) g.globalAlpha *= o.alpha; g.translate(x, y); g.scale(s, s)
  const br = sin(t * 1.6 + seed), hop = cheer * abs(sin(t * 7 + seed)) * 7
  g.rotate(lean * .16); g.translate(lean * 5, -hop + br * .5)
  if (B.arm && (cheer > .02 || clap > .02 || wave > .02)) for (let k = wave > .02 ? 1 : -1; k < 2; k += 2) { // arms go up beside the head, or clap above it
    const w = B.arm, sx = k * (B.sh.pts[0][0] * -1 - 9), up = max(cheer, clap, wave), a = wave ? t * 7 : t * 12 + seed + k, ex = sx + k * 9 * up, ey = lerp(6, -36, up), cl = clap > cheer ? .5 + .5 * sin(t * 15 + seed) : 0, hx = lerp(sx + k * (wave ? 17 + 9 * sin(a) : 6 + 7 * sin(a)), k * (3 + 12 * cl), clap > cheer ? 1 : 0), hy = lerp(10, clap > cheer ? (id === 'baker' ? -112 : id === 'professor' || id === 'constable' ? -104 : -90) : -80 + 5 * cos(a), up)
    const L = (x1, y1, x2, y2, a1, a2) => { const d = hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / d, ny = (x2 - x1) / d; g.beginPath(); g.moveTo(x1 + nx * a1, y1 + ny * a1); g.lineTo(x2 + nx * a2, y2 + ny * a2); g.lineTo(x2 - nx * a2, y2 - ny * a2); g.lineTo(x1 - nx * a1, y1 - ny * a1); g.fill(); g.beginPath(); g.arc(x2, y2, a2, 0, TAU); g.fill() }
    L(sx, -10, ex, ey, w * 1.2, w * .86); L(ex, ey, hx, hy, w * .84, w * .56)
    g.beginPath(); const q = atan2(hy - ey, hx - ex); for (let i = 0; i < 9; i++) { const u = i / 8, r = i % 2 ? 7.4 : 11.4, b = q + (u - .5) * 2.3; g.lineTo(hx + cos(b) * r, hy + sin(b) * r) } g.lineTo(hx - cos(q) * 3 - sin(q) * 3, hy - sin(q) * 3 + cos(q) * 3); g.lineTo(hx - cos(q) * 3 + sin(q) * 3, hy - sin(q) * 3 - cos(q) * 3); g.closePath(); g.fill()
  }
  g.fill(B.sh.body, 'evenodd'); g.translate(0, B.ny); g.rotate(lean * .12 + br * .012 + cheer * sin(t * 7 + seed) * .06)
  const at = abs(turn), side = turn < 0 ? -1 : 1
  if (at < .34) { // from behind
    g.scale(1 - at * .5, 1); g.translate(turn * 5, 0)
    if (B.extra === 'braids') for (let k = -1; k < 2; k += 2) { g.save(); g.translate(k * 16, -15); g.scale(k, 1); g.rotate(-.42 + sin(t * 1.4 + k) * .04 - cheer * sin(t * 14) * .3); g.scale(-1, 1); g.fill(spec('tilly').braid.body, 'evenodd'); g.restore() }
    if (B.extra === 'plume') { g.save(); g.translate(2, -33); g.rotate(1.0 + br * .04); g.scale(1.1, 1.1); g.fill(spec('widow').plume.body, 'evenodd'); g.restore() }
    if (B.extra === 'feather') { g.save(); g.translate(12, -27); g.scale(-1, 1); g.rotate(.1 + br * .04); g.scale(1.1, 1.1); g.fill(spec('fiddler').plume.body, 'evenodd'); g.restore() }
    if (B.stache) g.fill(B.stache.body); g.fill(B.hd.body, 'evenodd'); if (B.hat) { if (o.short && id === 'mayor') snip(g, 0, SNIPB); g.fill(B.hat.body, 'evenodd') }
  } else { // turned to the neighbour: the profile is cut out of the light
    const k = lerp(.62, 1, smooth(.34, .75, at)) * B.ps; g.scale(side * k, B.ps)
    if (id === 'cat') { const P = CATP(); g.translate(0, -3); g.fill(P.head.body, 'evenodd'); g.beginPath(); g.ellipse(5.8, -6.6, .8, 2.2, 0, 0, TAU); g.ellipse(-1, -6.8, .7, 2, 0, 0, TAU); g.fill() } else bustHead(g, id, t, o, cheer)
  }
  g.restore()
}
function bustHead(g, id, t, o, cheer) {
  const S = spec(id), eo = 'evenodd', jaw = o.talk ? max(0, sin(t * 12)) * .3 * o.talk : cheer * .35
  g.translate(-1, 3)
  if (S.braid) { const [B, C] = S.braids; g.save(); g.translate(C[0], C[1]); g.rotate(-C[2]); g.fill(S.braid.body, eo); g.restore(); g.save(); g.translate(B[0], B[1]); g.rotate(-B[2]); g.fill(S.braid.body, eo); g.restore() }
  if (S.hairB) g.fill(S.hairB.body, eo)
  g.save(); g.translate(S.jawP[0], S.jawP[1]); g.rotate(jaw); g.translate(-S.jawP[0], -S.jawP[1]); g.fill(S.jaw.body, eo); g.restore()
  g.fill(S.head.body, eo); if (S.beard) { g.save(); g.beginPath(); g.rect(-40, -40, 90, 62); g.clip(); g.fill(S.beard.body, eo); g.restore() }
  if (S.specs) g.fill(S.specs.body, eo)
  g.beginPath(); g.arc(S.eye[0] + 1, S.eye[1], S.eye[2], 0, TAU); g.fill()
  if (S.plume) { g.save(); g.translate(S.plumeP[0], S.plumeP[1]); g.rotate(-S.plumeP[2]); g.fill(S.plume.body, eo); g.restore() }
  if (S.hat) { g.save(); g.translate(S.hatP[0], S.hatP[1]); g.rotate(S.hatP[2]); if (o.short && id === 'mayor') snip(g, 0); g.fill(S.hat.body, eo); g.restore() }
}
/** Builds every piece now, so that the first picture does not stutter. With a list of ids only these people, for example warmPuppets(AGES) under a title card. */
const NINE = Object.keys(SPEC)
export function warmPuppets(ids) { if (ids) { for (const id of ids) if (SPEC[id]) spec(id); return } for (const id of NINE) spec(id); CATP(); BUST(); for (const k in PR) PR[k](); for (const k in H) H[k]() }
export const MODES = ['idle', 'walk', 'run', 'sit', 'dangle', 'fall', 'land', 'cower', 'kneel', 'cheer', 'lookup', 'wave', 'talk', 'dance', 'carry', 'point', 'play', 'push', 'shiver', 'sleep', 'climb']
export const HOLDS = ['umbrella', 'kite', 'loaf', 'lantern', 'violin', 'cane', 'broom', 'fork', 'flag', 'telescope', 'sign', 'ladder', 'bouquet', 'whistle', 'hat', 'parasol', 'pole']
/** The scissors for other files. seed(n) before cutting makes the same edges every time. */
export const KIT = { card, facets, limb, dot, ring, dia, tri, slit, bar, row, star5, heart, eyeAt, HANDS, lazy, seed: n => { cutSeed = n }, back: v => { bare = v }, spec, seam, lay, pin, lettering, held: H, props: PR, paintKite, CAST, MORE, FOOTED, isKid, Puppet, drawProp }
/** More modes, things to hold and things to draw. mode: {pose(p, o, spread, br, glance), footed, box, air}, hold: {arms(p, o, m), step(p, dt), paint(g, p, n, f, layer, sway, air), rim}, prop: {draw(g, o, t, s, flip), rim} */
export function addMode(name, m) { MORE.mode[name] = m; if (m.footed) FOOTED.add(name); if (!MODES.includes(name)) MODES.push(name) }
export function addHold(name, h) { MORE.hold[name] = h; if (!HOLDS.includes(name)) HOLDS.push(name) }
export function addProp(name, p) { MORE.prop[name] = p; if (!PROPS.includes(name)) PROPS.push(name) }
partTwo(KIT, { addCast, addMode, addHold, addProp })
