// The invisible cinema pianist, a theatre organ, a violin, a drummer and the machine in the booth.
// Everything is synthesised: samples are computed once, the score is composed bar by bar while it plays.
import { clamp, lerp, rnd, TAU } from './const.js'

// ------------------------------------------------------------------ small signal kit (all samples at 32 kHz)
const SR = 32000
const mk = s => new Float32Array(Math.max(2, Math.round(s * SR)))
const wn = (s, R) => { const x = mk(s); for (let i = 0; i < x.length; i++) x[i] = R() * 2 - 1; return x }
const norm = (x, peak = 1) => { let m = 1e-9; for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > m) m = a } const g = peak / m; for (let i = 0; i < x.length; i++) x[i] *= g; return x }
const env = (x, f) => { for (let i = 0; i < x.length; i++) x[i] *= f(i / SR); return x }
const ad = (t, a, d) => t < 0 ? 0 : t < a ? t / a : Math.exp(-(t - a) / d)
const bell = (u, p = .4) => u <= 0 || u >= 1 ? 0 : u < p ? Math.sin(u / p * Math.PI / 2) ** 2 : Math.cos((u - p) / (1 - p) * Math.PI / 2) ** 2
const mix = (out, x, t = 0, g = 1) => { const o = Math.round(t * SR), n = Math.min(x.length, out.length - o); for (let i = Math.max(0, -o); i < n; i++) out[o + i] += x[i] * g; return out }
const sat = (x, k) => { const g = 1 / Math.tanh(k); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * k) * g; return x }
const tail = (x, s = .03) => { const n = Math.min(x.length, Math.round(s * SR)), o = x.length - n; for (let i = 0; i < n; i++) x[o + i] *= 1 - (i + 1) / n; return x }
// RBJ biquad in place, wrap=true filters a loop so that its seam cannot be heard
function bq(x, type, f, q = .7, db = 0, wrap = false) {
  const w = TAU * Math.min(f, SR * .48) / SR, c = Math.cos(w), al = Math.sin(w) / (2 * q), A = 10 ** (db / 40)
  let b0, b1, b2, a0, a1, a2
  if (type === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al }
  else if (type === 'hp') { b1 = -(1 + c); b0 = b2 = -b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al }
  else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al }
  else { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A }
  b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  if (wrap) for (let i = Math.max(0, x.length - 6000); i < x.length; i++) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y }
  for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y }
  return x
}
// state variable filter with a moving centre
function sweep(x, fc, q, mode = 'bp') {
  let lo = 0, bd = 0, g = 0, k = 1 / q, a1 = 0, a2 = 0, a3 = 0
  for (let i = 0; i < x.length; i++) {
    if (!(i & 31)) { g = Math.tan(Math.PI * clamp(fc(i / SR), 20, SR * .45) / SR); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2 }
    const v3 = x[i] - lo, v1 = a1 * bd + a2 * v3, v2 = lo + a2 * bd + a3 * v3
    bd = 2 * v1 - bd; lo = 2 * v2 - lo
    x[i] = mode === 'bp' ? v1 * k : mode === 'lp' ? v2 : x[i] - k * v1 - v2
  }
  return x
}
// a struck body: damped partials [frequency, amplitude, decay seconds]
function modes(out, t0, list, g = 1) {
  const i0 = Math.round(t0 * SR)
  for (const [f, a, tau] of list) {
    if (f > SR * .46) continue
    const w = TAU * f / SR, r = Math.exp(-1 / (tau * SR)), c = 2 * r * Math.cos(w), r2 = r * r
    let p = 0, y = a * g * r * Math.sin(w); const n = Math.min(out.length - i0, Math.round(tau * SR * 8))
    for (let i = 0; i < n; i++) { out[i0 + i] += p; const z = c * y - r2 * p; p = y; y = z }
  }
  return out
}
// slow wandering value, about `hz` turns a second
function drift(R, hz) { let a = R() * 2 - 1, b = R() * 2 - 1, u = 0; return () => { u += hz / SR; if (u >= 1) { u -= 1; a = b; b = R() * 2 - 1 } const s = u * u * (3 - 2 * u); return a + (b - a) * s } }
// a throat: pulses and breath through parallel formants
function throat(out, t0, dur, { f0, form, amp, breath = .12, g = 1, R, jit = .02, rough = 0 }) {
  const n = Math.round(dur * SR), src = new Float32Array(n), d = drift(R, 9), d2 = drift(R, 30); let ph = R(), odd = 0
  for (let i = 0; i < n; i++) {
    const u = i / n; ph += f0(u) * (1 + jit * d()) / SR; if (ph >= 1) { ph -= 1; odd ^= 1 }
    const q = 1 - ph; src[i] = ((q * q * q * 2 - .5) * (1 - rough * odd) + (R() * 2 - 1) * breath) * amp(u) * (1 + .12 * d2())
  }
  for (const [f, q, a] of form) { const y = bq(src.slice(), 'bp', f, q); mix(out, y, t0, a * g) }
}
const VOW = { a: [[760, 6, 1], [1180, 8, .6], [2550, 9, .25], [3500, 9, .1]], o: [[430, 6, 1], [820, 8, .5], [2500, 9, .1]], u: [[310, 5, 1], [720, 8, .28], [2300, 9, .05]], e: [[520, 7, 1], [1750, 9, .45], [2500, 9, .25]], h: [[560, 3, .6], [1350, 3, 1], [2700, 4, .7]] }
const vow = (v, s) => VOW[v].map(([f, q, a]) => [f * s, q, a])

// ------------------------------------------------------------------ the upright piano
const PITCH = [33, 38, 43, 48, 53, 58, 63, 68, 73, 78, 83, 88]
const hz = m => 440 * 2 ** ((m - 69) / 12)
const boardPeaks = [[115, .5, .35], [205, .9, .25], [340, .7, .22], [560, .6, .2], [980, .35, .25], [1700, .3, .3], [2700, .45, .28]]
const board = f => { let g = .62; for (const [p, a, w] of boardPeaks) { const x = Math.log(f / p) / w; g += a * Math.exp(-x * x) } return g * (f < 120 ? (f / 120) ** 1.3 : 1) }
function pianoNote(midi, loud, seed) {
  const R = rnd(seed), f0 = hz(midi), k = (midi - 33) / 55, len = lerp(4.1, 1.7, clamp(k)), n = Math.round(len * SR)
  const L = new Float32Array(n), Q = new Float32Array(n)
  const B = 2.4e-4 * Math.exp((midi - 33) * .052), spread = (1.3 + R() * 1.7) * (midi < 45 ? .7 : 1)
  // two strings: the first gives the blow (quick), the second keeps singing and beats against it
  const strings = [{ c: -spread * .5, a: 1, d: .38, l: .82, r: .56 }, { c: spread * .6 + .4, a: .46, d: 1.75, l: .55, r: .85 }]
  const T = 2.5 * Math.exp(-(midi - 33) * .027)
  for (const s of strings) for (let p = 1; p <= 46; p++) {
    const f = p * f0 * Math.sqrt(1 + B * p * p) * 2 ** ((s.c + (R() - .5) * .8) / 1200); if (f > 9800) break
    const strike = Math.abs(Math.sin(Math.PI * p * .124)) + .06
    const a = s.a * strike * p ** (loud ? -.62 : -.92) * Math.exp(-f / (loud ? 3000 : 1750)) * board(f) * (.8 + .4 * R())
    if (a < 4e-4) continue
    const tau = T * s.d / (1 + (f / 1500) ** 1.15), w = TAU * f / SR, r = Math.exp(-1 / (tau * SR)), c = 2 * r * Math.cos(w), r2 = r * r
    const ph = R() * .5, end = Math.min(n, Math.round(tau * SR * Math.log(a / 5e-5)))
    let y1 = a * Math.sin(ph - w) / r, y = a * Math.sin(ph); const l = s.l, q = s.r
    for (let i = 0; i < end; i++) { L[i] += y * l; Q[i] += y * q; const z = c * y - r2 * y1; y1 = y; y = z }
  }
  let e = 0; const m = Math.round(.22 * SR); for (let i = 0; i < m; i++) e += L[i] * L[i] + Q[i] * Q[i]
  const g = .17 / Math.sqrt(e / (2 * m)), at = loud ? .0007 : .0022
  // felt, key bed and case
  const kn = mk(.22), hit = (loud ? .25 : .13) * (.7 + .5 * clamp(k))
  modes(kn, 0, [[118, .5, .05], [187, .8, .045], [283, .8, .035], [431, .7, .025], [688, .5, .016], [1140, .35, .01], [1990, .22, .006]], hit * .5)
  mix(kn, env(bq(wn(.05, R), 'bp', loud ? 2600 : 1500, .6), t => ad(t, .0008, .006)), 0, hit * .9)
  for (let i = 0; i < n; i++) {
    const t = i / SR, up = 1 - Math.exp(-t / at), dn = i > n * .8 ? .5 + .5 * Math.cos((i / n - .8) / .2 * Math.PI) : 1, h = i < kn.length ? kn[i] : 0
    L[i] = (L[i] * g * up + h) * dn; Q[i] = (Q[i] * g * up + h * .8) * dn
  }
  return [L, Q]
}

// ------------------------------------------------------------------ the drummer's table, the street, the audience, the booth
const FX = {
  bd: R => { const x = mk(.9); modes(x, 0, [[63, 1, .2], [97, .8, .15], [141, .7, .11], [212, .6, .08], [318, .4, .05], [530, .2, .02]]); mix(x, env(bq(wn(.08, R), 'lp', 900), t => ad(t, .002, .014)), 0, 1.4); return tail(bq(sat(norm(x), 1.6), 'hp', 55)) },
  snare: R => { const x = mk(.3); modes(x, 0, [[196, .5, .04], [331, .35, .03]]); mix(x, env(bq(bq(wn(.3, R), 'hp', 1100), 'pk', 3300, 1, 5), t => ad(t, .001, .045)), 0, .55); return tail(norm(x)) },
  cym: R => { const x = mk(2.6), l = []; for (let i = 0; i < 46; i++) { const f = 420 * (1 + i * .33 + R() * .5); l.push([f, .3 + R() * .5, (.25 + R() * .5) * (f > 5000 ? .6 : 1)]) } modes(x, 0, l, .1); mix(x, env(bq(wn(2.6, R), 'hp', 3600), t => ad(t, .002, .09) * .8 + ad(t, .03, .5) * .4), 0, .5); return tail(norm(x), .4) },
  wood: R => { const x = mk(.16), f = 860; modes(x, 0, [[f, 1, .016], [f * 1.52, .7, .012], [f * 2.63, .4, .007], [f * 4.1, .2, .004]]); mix(x, env(wn(.01, R), t => ad(t, .0004, .002)), 0, .25); return tail(norm(x)) },
  tri: R => { const x = mk(2.2); modes(x, 0, [[1712, .35, .5], [2310, .3, .42], [3920, .6, .55], [4630, .4, .4], [6480, .4, .3], [8120, .3, .2]]); return tail(norm(x), .3) },
  notice: R => { const x = mk(.5), w = FX.wood(R); mix(x, w, 0, .55); const y = mk(.2); modes(y, 0, [[1240, 1, .018], [1900, .6, .012], [3270, .35, .006]]); mix(x, y, .085, .9); mix(x, paper(R, .12, 2600), .07, .3); return norm(x) },
  grab: R => { const x = mk(.32); mix(x, paper(R, .2, 2300), 0, .9); mix(x, paper(R, .1, 3500), .05, .6); modes(x, .012, [[520, .4, .012], [930, .3, .008]]); return norm(x) },
  drop: R => { const x = mk(.62); for (let i = 0, t = 0; t < .5; i++) { mix(x, paper(R, .07, 2600 - i * 190), t, .9 - t); t += .052 + i * .006 } return norm(x) },
  land: R => { const x = mk(.42); modes(x, 0, [[112, .5, .05], [178, .8, .045], [259, .7, .035], [402, .5, .022], [655, .3, .012]], .8); mix(x, env(bq(wn(.15, R), 'bp', 720, .7), t => ad(t, .002, .03)), 0, 1.7); mix(x, paper(R, .18, 1900), .014, .5); return tail(norm(x)) },
  thunder: function* (R) {
    const s = 4.6, x = mk(s), a = wn(s, R), d = drift(R, 7), bumps = []; for (let i = 0; i < 13; i++) bumps.push([.1 + R() * R() * 3, .3 + R() * .7])
    env(a, t => { let e = 0; for (const [p, g] of bumps) e += g * ad(t - p, .05, .24); return (e + .25 * ad(t, .02, 1.3)) * (1 + .5 * d()) })
    yield; const b = a.slice(); mix(x, sweep(a, t => 260 + 1500 * Math.exp(-t * 2.4), .6, 'lp'), 0, 1)
    for (const f of [131, 173, 229, 307, 388, 511, 640, 870]) { yield; mix(x, bq(b.slice(), 'bp', f * (.97 + R() * .06), 14), 0, 1.6) }   // the iron sheet
    yield; const c = wn(.6, R); env(c, t => ad(t, .001, .03) + (R() < .012 ? 1.2 : .1) * ad(t, .01, .16)); mix(x, bq(bq(c, 'hp', 700), 'lp', 5200), 0, .5)
    yield; return tail(norm(bq(sat(norm(x), 2.6), 'hp', 95)), .7)
  },
  cannon: R => { const x = mk(2.6); mix(x, FX.bd(R), 0, 1); mix(x, FX.bd(R), .012, .8); mix(x, sweep(env(wn(2.6, R), t => ad(t, .001, .16) + .35 * ad(t, .05, .6)), t => 220 + 5200 * Math.exp(-t * 11), .6, 'lp'), 0, 2.4); mix(x, env(bq(wn(.1, R), 'hp', 1600), t => ad(t, .0006, .016)), 0, .9); return tail(norm(bq(sat(norm(x), 4), 'hp', 80)), .6) },
  bell: R => { const x = mk(5.5), f = 293.7, l = [[.5, .5, 2.6], [1, .8, 1.7], [1.004, .4, 1.9], [1.19, .75, 1.2], [1.5, .35, .9], [2, 1, 1], [2.51, .4, .55], [2.66, .35, .5], [3.01, .45, .45], [4.17, .3, .3], [5.43, .22, .2], [6.8, .15, .13], [8.2, .1, .08]]; modes(x, 0, l.map(([r, a, d]) => [f * r, a, d]), .3); mix(x, env(bq(wn(.06, R), 'bp', 2400, .8), t => ad(t, .001, .008)), 0, .5); return tail(norm(x), 1) },
  whistle: R => { const x = mk(.95); for (const [t0, d] of [[0, .2], [.27, .6]]) { const y = mk(d), n = wn(d, R); let p = 0, q = 0; const w = drift(R, 25); for (let i = 0; i < y.length; i++) { const t = i / SR, u = t / d, e = Math.min(1, u * 18) * Math.min(1, (1 - u) * 9); p += 37 / SR; const pea = .5 + .5 * Math.sin(TAU * p); q += (2380 + 190 * pea + 60 * w()) / SR; y[i] = (Math.sin(TAU * q) * .7 + .22 * Math.sin(2 * TAU * q) + .1 * Math.sin(3 * TAU * q)) * (.35 + .65 * pea) * e; n[i] *= e * (.4 + .6 * pea) } mix(x, y, t0, 1); mix(x, bq(n, 'bp', 2700, 1.6), t0, 1.3) } return norm(x) },
  bark: R => { const x = mk(.8); for (const [t, g, p] of [[0, 1, 1], [.31, .9, 1.05]]) { throat(x, t, .13, { f0: u => (370 + 280 * bell(u, .4)) * p, form: [[820, 2, 1], [1700, 3, .9], [3000, 4, .5]], amp: u => bell(u, .28), breath: .6, g, R, jit: .08, rough: .55 }) } return norm(sat(norm(x), 5)) },
  howl: function* (R) { const x = mk(2.5); const f = u => u < .22 ? lerp(230, 455, Math.sin(u / .22 * Math.PI / 2)) : u < .72 ? 455 + 16 * Math.sin(u * 42) * (u - .15) : lerp(462, 250, ((u - .72) / .28) ** 1.6); throat(x, 0, 2.35, { f0: f, form: [[520, 4, 1], [900, 6, .5], [2300, 7, .09]], amp: u => bell(u, .3) ** .7, breath: .16, R, jit: .016 }); yield; throat(x, .03, 2.3, { f0: u => f(u) * 1.006, form: [[600, 4, .5], [1000, 6, .3]], amp: u => bell(u, .35), breath: .3, R, jit: .03, g: .5 }); return norm(x) },
  flap: R=>{const x=mk(.9);for(let i=0;i<5;i++){const t=i*.13+R()*.015,s=.1;mix(x,env(bq(wn(s,R),'lp',1500),v=>bell(v/s,.2)**1.5),t,(1-i*.14));mix(x,env(bq(wn(.05,R),'bp',2600,.7),v=>ad(v,.004,.012)),t+.03,.5*(1-i*.14))}return norm(x)},
  hop: R => { const x = mk(.4); for (const [t, f, g] of [[0, 520, .8], [.105, 690, 1]]) modes(x, t, [[f, 1, .026], [f * 1.59, .5, .016], [f * 2.71, .3, .009], [f * 4.3, .15, .005]], g); mix(x, paper(R, .08, 2100), .1, .25); return norm(x) },
  gasp: function* (R) { const x = mk(1.1); for (let i = 0; i < 8; i++) { yield; const f = .9 + R() * .35, d = .4 + R() * .25, t = R() * .1; throat(x, t, d, { f0: u => (260 + 160 * u) * f, form: vow('a', f), amp: u => bell(u, .55) ** 1.2, breath: 1.4, R, g: .9, jit: .05 }); mix(x, env(bq(wn(d, R), 'bp', 1700 * f, 1), v => bell(v / d, .7)), t, .35) } return norm(x) },
  laugh: function* (R) { const x = mk(2.4); for (let i = 0; i < 12; i++) { yield; const man = R() < .5, p = man ? 125 + R() * 55 : 225 + R() * 110, s = man ? .95 : 1.13, rate = .15 + R() * .07; let t = R() * .5; const n = 4 + (R() * 7 | 0), g = .35 + R() * .65, v = 'aaeo'[R() * 4 | 0]; for (let k = 0; k < n && t < 2.1; k++) { throat(x, t, .11, { f0: u => p * (1.32 - k * .035 - .12 * u), form: vow(v, s), amp: u => bell(u, .3), breath: .5, g: g * (1 - k / n * .7), R, jit: .05 }); t += rate * (1 + k * .03) } } return tail(norm(x), .2) },
  applause: R => { const x = mk(4.6); for (let i = 0; i < 46; i++) { const f = 800 + R() * 1500, sp = .17 + R() * .1, g = (.25 + R() * .75), w = env(bq(wn(.05, R), 'bp', f, 1.3), t => ad(t, .0006, .005 + R() * .0001)); mix(w, bq(w.slice(), 'bp', f * .5, 2), .001, .7); for (let t = R() * .7; t < 4.3; t += sp * (.92 + R() * .16)) { const e = Math.min(1, t * 2.2) * (t > 2 ? Math.exp(-(t - 2) * 1.35) : 1); if (t > 2.2 && R() < .07) break; mix(x, w, t, g * e * (.8 + R() * .3)) } } return tail(norm(sat(norm(x), 1.6)), .8) },
  boo: function* (R) { const x = mk(2.1); for (let i = 0; i < 11; i++) { yield; const s = .86 + R() * .3, p = 105 + R() * 95, t = R() * .35, d = 1 + R() * .6; throat(x, t, d, { f0: u => p * (1.12 - .24 * u), form: vow('u', s).concat([[1200, 6, .1]]), amp: u => bell(u, .2) ** .6, breath: .14, g: .5 + R() * .5, R, jit: .03 }) } return tail(norm(x), .2) },
  cough: R => { const x = mk(1.1); for (const [t, d, g] of [[0, .3, 1], [.38, .34, .85]]) { throat(x, t, d, { f0: u => 250 - 130 * u, form: [[720, 4, 1], [1250, 5, .8], [2600, 6, .5], [3700, 6, .25]], amp: u => ad(u * d, .003, .06), breath: .55, g: 1.2 * g, R, jit: .18, rough: .5 }); const n = wn(d, R), e = v => ad(v, .002, .03) + .3 * bell(v / d, .35); for (const [f, q, a] of [[900, 2, 1], [1700, 2.5, .8], [3000, 2.5, .5]]) mix(x, env(bq(n.slice(), 'bp', f, q), e), t, .9 * g * a) } return norm(sat(norm(x), 2.2)) },
  jam: R => { const x = mk(1.5); let t = 0; for (let i = 0; i < 17 && t < 1.2; i++) { clack(x, t, R, .5 + R() * .5, 1 - i * .012); t += .042 + i * i * .0008 + R() * .016 } mix(x, rip(R, .3), .12, .8); mix(x, FX.bd(R), .1, .3); modes(x, .14, [[612, .4, .09], [977, .4, .07], [1630, .3, .05], [2470, .2, .04]], .6); return tail(norm(sat(norm(x), 1.7)), .1) },
  tear: R => { const x = mk(1); for (const [t0, s, f0, f1] of [[0, .32, 80, 170], [.36, .5, 70, 260]]) { const y = wn(s, R); let ph = 0, a = 1; env(y, t => { const u = t / s; ph += (f0 + (f1 - f0) * u) / SR; if (ph >= 1) { ph -= 1; a = .3 + R() } return bell(u, .6) * (.12 + a * Math.exp(-ph * 6)) }); mix(x, bq(bq(y, 'hp', 700), 'pk', 2800, .8, 8), t0, 1) } return tail(norm(sat(norm(x), 2.2))) },
  sizzle: R=>{const s=1.7,d=drift(R,45),x=env(bq(bq(wn(s,R),'hp',2200),'lp',9000),t=>bell(t/s,.15)*(.35+.3*Math.abs(d())));for(let i=0;i<150;i++){const t=R()**1.3*1.5;mix(x,crack(R),t,(.1+R()**2*.7)*(1-t/1.7))}return norm(x)},
  cool: R => { const s = 1.05; const x = env(sweep(wn(s, R), t => 5200 * Math.exp(-t * 1.5) + 900, .7), t => ad(t, .02, .23)); for (let i = 0; i < 9; i++) mix(x, crack(R), R() * .5, .16); return norm(x) },
  start: R => { const x = mk(2.5); mix(x, motor(R, 2.4, t => 16 + 84 * (1 - Math.exp(-t * 1.5)), t => Math.min(1, t * 2) * (t > 1.7 ? Math.max(0, (2.4 - t) / .7) : 1)), .05, .6); modes(x, 0, [[340, .5, .03], [780, .4, .015]], .5); let t = .15, d = .24; while (t < 2.25) { clack(x, t, R, .5 * (t > 1.7 ? (2.35 - t) / .65 : 1), .85); d = Math.max(.0556, d * .87); t += d } return norm(x) },
  stop: R => { const x = mk(2.2); mix(x, motor(R, 2, t => 14 + 100 * Math.exp(-t * 1.3), t => Math.max(0, 1 - t / 2)), 0, .75); let t = 0, d = .0556; while (t < 1.8) { clack(x, t, R, .4 * (1 - t / 2.3), .85); d *= 1.11; t += d } modes(x, 1.85, [[330, .5, .03], [760, .35, .015]], .5); return norm(x) },
  splash: R => { const x = mk(1.3); mix(x, env(sweep(wn(.9, R), t => 900 + 3200 * Math.exp(-t * 7), .7), t => ad(t, .006, .11) + .3 * ad(t - .09, .03, .16)), 0, 2.2); for (let i = 0; i < 34; i++) { const f = 420 + R() * 1500, t = .05 + R() ** 1.7 * .95; modes(x, t, [[f, .5, .011 + R() * .014], [f * 1.03, .3, .012]], (1 - t) * (.3 + R() * .5)) } mix(x, FX.bd(R), 0, .3); return tail(norm(x), .2) },
  step: R => { const x = mk(.11); modes(x, 0, [[310, .5, .012], [620, .5, .008], [1180, .3, .005]]); mix(x, paper(R, .06, 1700), .002, .7); return norm(x) },
  pop: R => { const x = mk(.3); modes(x, 0, [[430, 1, .02], [560, .8, .014], [890, .35, .009]]); mix(x, env(bq(wn(.03, R), 'bp', 1500, .7), t => ad(t, .0005, .004)), 0, 1.3); mix(x, env(bq(wn(.2, R), 'hp', 2400), t => ad(t, .02, .05)), .02, .12); return norm(x) },
  curtain: R => { const s = 3.1, x = env(sweep(wn(s, R), t => 520 + 620 * bell(t / s, .45), .7), t => bell(t / s, .35) * (1 + .3 * Math.sin(t * 23) * Math.sin(t * 5.3))); for (let i = 0; i < 38; i++) { const t = .1 + i * .075 + R() * .03, f = 1900 + R() * 1700; modes(x, t, [[f, .6, .02], [f * 1.47, .4, .013]], .1 * bell(t / s, .4)) } mix(x, env(bq(wn(s, R), 'bp', 2500, .8), t => bell(t / s, .4)), 0, .18); return norm(x) },
  gong: function* (R) {const x=mk(6);modes(x,0,[[131,.5,1.8],[146.8,.8,2],[147.9,.5,1.9],[262,1,1.6],[263.4,.6,1.5],[349,.7,1.3],[438,.6,1.1],[554,.5,1]],.6);for(let i=0;i<80;i++){if(i%2)yield;const f=600*(8**R());const y=mk(3.6),up=.1+f/6000*.6;modes(y,0,[[f,.1+R()*.16,.25+500/f*.8]]);env(y,t=>1-Math.exp(-t/up));mix(x,tail(y,.8),0,1)}mix(x,env(bq(wn(.15,R),'bp',420,.7),t=>ad(t,.003,.03)),0,.9);return tail(norm(x),1.5)},
  kite: R => { const s = 1.15, d = drift(R, 6); let p = 0; return norm(env(bq(wn(s, R), 'bp', 1500, .7), t => { p += (17 + 7 * d()) / SR; const q = p % 1; return bell(t / s, .3) * (.1 + Math.exp(-q * 6)) })) },
  save: R => { const x = mk(1.9); const t = FX.tri(R); mix(x, t, .34, .22); mix(x, paper(R, .2, 2500), 0, .12); return x },
  moon: R => { const s = 3.4, x = env(bq(wn(s, R), 'hp', 5200), t => bell(t / s, .5) * .16); for (let i = 0; i < 22; i++) { const f = 2300 + R() * 3600; modes(x, .3 + i * .1 + R() * .05, [[f, .13, .28], [f * 2.02, .05, .14]], bell(i / 22, .5) + .2) } return tail(norm(x), .5) },
  card: R => { const x = mk(.6); mix(x, paper(R, .26, 2300), 0, .8); mix(x, paper(R, .2, 3400), .12, .8); mix(x, env(bq(wn(.3, R), 'bp', 1900, .6), t => bell(t / .3, .6)), .02, .5); for (let i = 0; i < 14; i++) mix(x, crack(R), .05 + R() * .35, .2 * R()); mix(x, env(bq(wn(.06, R), 'bp', 900, .7), t => ad(t, .001, .012)), .36, .8); return norm(x) },
  creak: R=>{const s=1.3,y=mk(s),d=drift(R,3),x=mk(s);let t=.02;while(t<1.2){y[Math.round(t*SR)]=(.5+R()*.5)*bell(t/1.25,.5);t+=1/(38+130*bell(t/1.25,.6)+18*d())}for(const [f,q,a] of [[420,5,.8],[760,6,1],[1240,7,.9],[2050,8,.7],[3300,7,.4]])mix(x,bq(y.slice(),'bp',f,q),0,a);return norm(x)},
  goodbye: R => { const x = mk(3.4); mix(x, FX.bell(R).subarray(0, 3.4 * SR), 0, .3); return tail(x, 1.4) },
  snap: R => { const x = mk(.16); modes(x, .012, [[1650, 1, .006], [2380, .8, .005], [3300, .4, .003], [900, .5, .007]]); mix(x, env(bq(wn(.05, R), 'bp', 2100, 1), t => ad(t, .0004, .005)), .012, 1.6); mix(x, env(bq(wn(.014, R), 'hp', 2500), t => t / .014), 0, .12); return norm(x) },
}
function motor(R, s, rev, g) { const m = mk(s), d = drift(R, 8); let p = 0; for (let i = 0; i < m.length; i++) { const t = i / SR; p += rev(t) * (1 + .02 * d()) / SR; const q = p % 1; m[i] = ((1 - q) ** 2 * 2 - .66 + (R() * 2 - 1) * .5 * (1 - q)) * g(t) } const o = mk(s); for (const [f, q, a] of [[420, 1.2, 1], [900, 1.5, .8], [1900, 2, .5]]) mix(o, bq(m.slice(), 'bp', f, q), 0, a); return norm(o) }
function paper(R, s, f) { const x = wn(s, R), g = drift(R, 90); env(x, t => bell(t / s, .22) * Math.abs(g()) ** 1.7 * 2); return norm(bq(bq(x, 'bp', f, .8), 'hp', 500)) }
function crack(R) { const s = .012 + R() * .02, f = 1300 + R() * 3600; return norm(env(bq(wn(s, R), 'bp', f, 1.4), t => ad(t, .0004, s * .2))) }
function rip(R, s) { const x = mk(s), n = Math.round(s * 330); for (let i = 0; i < n; i++) { const u = (i + R()) / n; mix(x, crack(R), u * (s - .04), (.25 + R() * .75) * bell(u, .6)) } mix(x, env(sweep(wn(s, R), t => 1500 + 2600 * t / s, .8), t => bell(t / s, .65)), 0, .55); return tail(norm(x)) }
function clack(x, t, R, g, p) { const v = () => .94 + R() * .12; modes(x, t, [[780 * v() * p, .5, .008], [1430 * v() * p, .6, .006], [2360 * v() * p, .45, .004], [3700 * v() * p, .25, .003]], g); mix(x, env(bq(wn(.018, R), 'bp', 2400 * p, .8), q => ad(q, .0006, .004)), t, g * .8) }

// ---- the second half: scissors, wet paper, wood, film between two fingers
function blip(x, t, s, f0, f1, g) { const i0 = Math.round(t * SR), n = Math.min(x.length - i0, Math.round(s * SR)); let p = 0; for (let i = 0; i < n; i++) { const u = i / n; p += f0 * (f1 / f0) ** u / SR; x[i0 + i] += Math.sin(TAU * p) * bell(u, .25) * g } }   // a small wet bubble
// dry things that stick and slip: pulses at a wandering rate through the body they sit in
function rub(R, s, rate, e, body) { const y = mk(s), x = mk(s), d = drift(R, 5); let t = .004; while (t < s - .03) { y[Math.round(t * SR)] = (.4 + .6 * R()) * e(t); t += 1 / Math.max(6, rate(t) * (1 + .22 * d())) } for (const [f, q, a] of body) mix(x, bq(y.slice(), 'bp', f, q), 0, a); return norm(x) }
Object.assign(FX, {
  // two blades pass each other and the paper gives way in small fibres, then the blades meet
  snip: R => {
    const s = .1 + R() * .05, x = mk(.34), n = 9 + (R() * 7 | 0)
    mix(x, env(sweep(wn(s, R), t => 2300 + 3400 * (t / s) ** 1.6, 1.6), t => bell(t / s, .75) * .8), 0, .9)
    for (let i = 0; i < n; i++) { const u = ((i + R() * .8) / n) ** .8; mix(x, crack(R), u * s, .16 + .5 * u * R()) }
    const p = .9 + R() * .25; modes(x, s, [[1890 * p, .5, .007], [2930 * p, .55, .012], [4370 * p, .4, .016], [6120 * p, .25, .013], [560 * p, .7, .01], [1180 * p, .5, .008]], .8); mix(x, env(bq(wn(.012, R), 'hp', 2400), t => ad(t, .0004, .002)), s, .5); return tail(norm(x))
  },
  // a cut piece sails down: left, right, left, and lies flat
  paperfall: R => { const x = mk(1.7); let t = 0; for (let i = 0; i < 4; i++) { const s = .36 - i * .035, f = 1250 - i * 170; mix(x, env(sweep(wn(s, R), u => f * (.75 + .6 * bell(u / s, .5)), .9), u => bell(u / s, .45) ** 1.4), t, .26 + .07 * i); mix(x, paper(R, .08, 2100), t + s * .8, .1); t += s * .84 } mix(x, paper(R, .15, 1700), t, .75); mix(x, env(bq(wn(.09, R), 'lp', 700), u => ad(u, .0015, .018)), t, 1.3); modes(x, t, [[176, .5, .03], [268, .4, .022]], .5); return tail(norm(x), .2) },
  // the light presses the shadow into the paper: a soft heavy plate, then the thin hiss of light
  stamp: R => { const x = mk(.62); mix(x, env(bq(wn(.02, R), 'bp', 2300, 1), t => ad(t, .0004, .003)), 0, .8); modes(x, .002, [[138, .9, .05], [219, .8, .042], [337, .6, .03], [512, .35, .018], [905, .2, .009]], .85); mix(x, env(bq(wn(.14, R), 'lp', 1300), t => ad(t, .002, .022)), .002, 1.3); mix(x, paper(R, .1, 1500), .004, .35); mix(x, env(bq(wn(.5, R), 'hp', 4800), t => bell(t / .5, .12) ** 1.6), .03, .07); return tail(norm(x), .1) },
  // a rim of light opens: the overtones come in one after the other
  calm: R => { const s = .95, x = mk(s), f = 587.33; for (const [k, a, t0] of [[1, 1, 0], [2, .5, .07], [3.005, .32, .15], [4.02, .2, .22], [5.04, .14, .29]]) for (const b of [-.8, .8]) { const w = TAU * (f * k + b * k ** .5) / SR, i0 = Math.round(t0 * SR), ph = R() * TAU; for (let i = i0; i < x.length; i++) { const u = (i - i0) / (x.length - i0); x[i] += Math.sin(w * i + ph) * a * .5 * Math.sin(Math.PI * Math.min(1, u * 1.9) / 2) ** 2 * Math.cos(Math.PI * u / 2) ** 2 } } mix(x, env(bq(wn(s, R), 'hp', 5000), t => bell(t / s, .4) ** 2), 0, .05); return norm(x) },
  // wet paper, full of paste, slapped on
  patch: R => { const x = mk(.6); mix(x, env(bq(wn(.2, R), 'lp', 2700), t => ad(t, .0008, .02)), 0, 1.1); mix(x, env(bq(wn(.3, R), 'bp', 460, .8), t => ad(t, .001, .045)), 0, 1.6); modes(x, 0, [[104, .6, .05], [158, .7, .045], [247, .5, .03]], .7); mix(x, env(sweep(wn(.34, R), t => 380 + 1700 * Math.exp(-t * 13), 4), t => ad(t - .012, .012, .07)), 0, 1.5); for (let i = 0; i < 17; i++) { const f = 480 + R() * 900; blip(x, .03 + R() ** 1.5 * .3, .012 + R() * .016, f, f * (1.4 + R()), .1 + .16 * R()) } return tail(norm(sat(norm(x), 1.7)), .1) },
  drawer: R => {
    const x = mk(1.6); mix(x, rub(R, 1.05, t => 34 + 74 * bell(t / 1.05, .6), t => bell(t / 1.05, .55), [[205, 5, 1], [342, 6, .9], [588, 7, .7], [960, 6, .4], [1900, 4, .2]]), 0, .75); mix(x, env(bq(wn(1.05, R), 'bp', 520, .6), t => bell(t / 1.05, .6)), 0, .55)
    for (let i = 0; i < 15; i++) { const t = .12 + R() * .85, f = 900 + R() * 2300; modes(x, t, [[f, .5, .008], [f * 1.63, .3, .005]], .1 + .16 * R()) } mix(x, paper(R, .3, 2100), .6, .16)   // what lies in it slides along
    modes(x, 1.04, [[93, .25, .05], [148, .55, .05], [231, .9, .042], [377, .75, .028], [640, .45, .015]], .8); mix(x, env(bq(wn(.06, R), 'lp', 1500), t => ad(t, .001, .009)), 1.04, 1); for (const t of [1.055, 1.13, 1.18]) modes(x, t, [[1470, .3, .03], [2230, .22, .024], [3610, .12, .014]], .4 * (1.6 - t)); return tail(norm(x), .2)
  },
  label: R => { const x = mk(.3); mix(x, paper(R, .07, 3000), 0, .6); for (const [t, g] of [[.045, 1], [.12, .4]]) { modes(x, t, [[830, .7, .007], [1370, .6, .005], [2480, .3, .003]], g); mix(x, env(bq(wn(.014, R), 'bp', 2100, .8), u => ad(u, .0004, .003)), t, .6 * g) } return tail(norm(x)) },
  peg: R => { const x = mk(.34), p = .93 + R() * .14; for (const [t, g] of [[0, .8], [.052, 1]]) { modes(x, t, [[1130 * p, .9, .011], [1790 * p, .7, .008], [2980 * p, .35, .005], [470 * p, .5, .01]], g); mix(x, env(wn(.006, R), u => ad(u, .0003, .001)), t, .4 * g) } modes(x, .004, [[2340 * p, .16, .05], [3130 * p, .13, .042], [4650 * p, .08, .028]], .8); return tail(norm(x)) },
  // a strip of film: it crackles a little, the perforation takes hold twice, the window closes
  piece: R => { const x = mk(.5); for (let i = 0; i < 11; i++) mix(x, crack(R), .01 + R() * .13, .1 + .22 * R()); mix(x, env(bq(wn(.15, R), 'bp', 3100, .9), t => bell(t / .15, .5)), 0, .22); clack(x, .16, R, .55, 1.25); clack(x, .222, R, .7, 1.15); modes(x, .3, [[262, .5, .03], [430, .7, .022], [905, .5, .013], [1620, .35, .008]], .9); mix(x, env(bq(wn(.03, R), 'lp', 2400), t => ad(t, .0006, .005)), .3, .7); return tail(norm(x), .06) },
  // the film stutters in the window and does not get through
  gate: R => { const x = mk(1.25); let t = .01; for (let i = 0; i < 17; i++) { const g = 1 - i / 21; clack(x, t, R, .5 * g * (.75 + .5 * R()), 1.05 + R() * .1); mix(x, env(bq(wn(.02, R), 'hp', 2700), u => ad(u, .003, .005)), t + .012, .28 * g); if (i % 4 === 1) modes(x, t, [[318, .5, .016], [502, .4, .012]], .7 * g); t += 1 / 18 + (R() - .5) * .016 } modes(x, t + .03, [[205, .5, .03], [330, .6, .024], [610, .4, .014]], .28); return tail(norm(x), .12) },
  // the latch, a tall door on old hinges, it falls to, then the drape on its rings
  doorhall: function* (R) {
    const x = mk(3.7); modes(x, 0, [[640, .5, .016], [1180, .6, .014], [2050, .4, .01], [3300, .2, .006], [228, .5, .03]], .5); mix(x, env(bq(wn(.03, R), 'bp', 1500, .7), t => ad(t, .0006, .004)), 0, .4)
    mix(x, rub(R, 1.15, t => 21 + 26 * bell(t / 1.15, .7), t => bell(t / 1.15, .6), [[172, 7, .8], [305, 8, 1], [498, 8, .6], [870, 7, .3]]), .16, .3); yield
    mix(x, env(bq(wn(1.7, R), 'bp', 210, .5), t => bell(t / 1.7, .68)), .1, .8); yield   // the air it moves
    modes(x, 1.46, [[66, .3, .18], [94, .55, .15], [134, .8, .13], [197, 1, .1], [283, .85, .075], [418, .6, .05], [655, .35, .03]], 1); mix(x, env(bq(wn(.3, R), 'lp', 1500), t => ad(t, .002, .036)), 1.46, 1.5); modes(x, 1.53, [[590, .3, .02], [1090, .3, .016]], .4); yield
    const s = 1.75; mix(x, env(sweep(wn(s, R), t => 430 + 520 * bell(t / s, .4), .7), t => bell(t / s, .3) * (1 + .35 * Math.sin(t * 15) * Math.sin(t * 4.1))), 1.85, .95); for (let i = 0; i < 15; i++) { const t = 1.93 + i * .066 + R() * .03, f = 1500 + R() * 1300; modes(x, t, [[f, .6, .017], [f * 1.52, .4, .011]], .07 * bell((i + 1) / 16, .4)) }
    return tail(norm(bq(x, 'hp', 70)), .5)
  },
  // the catch, eight ribs, the cloth jumps tight
  umbrella: R => { const x = mk(.72); modes(x, 0, [[1320, .5, .01], [2170, .4, .007]], .5); mix(x, env(sweep(wn(.24, R), t => 480 + 1500 * (t / .24) ** 2, .8), t => bell(t / .24, .85)), .02, .55); for (let i = 0; i < 8; i++) modes(x, .2 + i * .005 + R() * .012, [[2300 + R() * 1700, .3, .007], [980 + R() * 500, .3, .006]], .3); mix(x, env(bq(wn(.2, R), 'lp', 1100), t => ad(t, .002, .028)), .235, 1.7); modes(x, .235, [[148, .4, .045], [231, .7, .04], [352, .7, .028], [560, .35, .016]], .8); mix(x, env(bq(wn(.36, R), 'bp', 820, .7), t => bell(t / .36, .15) * (1 + .6 * Math.sin(t * 95))), .27, .16); return tail(norm(x), .15) },
  // a lid, close to your ear: it shuts, it sticks, it opens
  eye: R => { const x = mk(.42), wet = (t, up, g) => { mix(x, env(bq(wn(.03, R), 'bp', 1500, 1.1), u => bell(u / .03, .3)), t, .28 * g); for (let i = 0; i < 6; i++) { const f = (up ? 780 : 1900) * (.75 + .6 * R()); blip(x, t + i * .011 + R() * .006, .009 + R() * .009, f, f * (up ? 2.4 : .45), g * (.7 - i * .09)); mix(x, crack(R), t + i * .01, .22 * g) } }; wet(.005, false, .75); mix(x, env(bq(wn(.14, R), 'bp', 700, 1.2), u => bell(u / .14, .5)), .05, .1); wet(.21, true, 1); return tail(norm(x), .08) },
  // steel as high as a church gets up, slowly, and stands open
  scissorsup: function* (R) {
    const s = 5.2, x = mk(s), d = drift(R, 6), n = env(wn(s, R), t => t < 3.25 ? bell(t / 3.25, .8) ** 1.2 * (.3 + .7 * Math.abs(d())) : 0)
    for (const [f, q, a] of [[196, 26, .8], [311, 34, 1], [523, 42, .9], [831, 48, .8], [1397, 52, .6], [2217, 54, .4], [3520, 48, .22]]) { yield; mix(x, norm(sweep(n.slice(), t => f * (.94 + .09 * clamp(t / 3.2) ** 1.5), q)), 0, a * .34) }
    yield; const m = env(wn(1.5, R), t => bell(t / 1.5, .86) ** 1.6); mix(x, sweep(m, t => 1500 + 5200 * (t / 1.5) ** 2, 1.3), 1.72, .34)
    yield; modes(x, 3.18, [[208, .5, 1], [331, .7, .95], [557, .8, .85], [558.6, .5, .8], [886, .7, .65], [1490, .5, .5], [2364, .35, .33], [3754, .2, .2]], .5); mix(x, env(bq(wn(.03, R), 'hp', 1500), t => ad(t, .0007, .005)), 3.18, .35); modes(x, 3.18, [[86, .6, .16], [131, .5, .12]], .5); return tail(norm(x), 1)
  },
  // a wooden capital lands, tips over, lies still
  letterfall: R => { const x = mk(.52), f = 480 + R() * 210; let t = .002, d = .125 + R() * .03, g = 1; for (let i = 0; i < 4; i++) { modes(x, t, [[f * .41, .7, .03], [f, 1, .018], [f * 1.57, .6, .012], [f * 2.63, .35, .007], [f * 4.2, .15, .004]].map(([a, b, c]) => [a * (.96 + R() * .08), b, c]), g); mix(x, env(bq(wn(.02, R), 'bp', 1700, .7), u => ad(u, .0005, .004)), t, .5 * g); t += d; d *= .58; g *= .5 } mix(x, paper(R, .12, 1600), .01, .2); return tail(norm(x), .06) },
  ageing: R => { const x = mk(.4); mix(x, env(bq(wn(.012, R), 'hp', 2600), t => t / .012), 0, .12); modes(x, .012, [[880, .9, .045], [1762, .34, .022], [2655, .3, .012], [4710, .12, .006]], .9); mix(x, env(bq(wn(.03, R), 'bp', 2500, 1), t => ad(t, .0004, .004)), .012, 1); mix(x, paper(R, .07, 3000), .02, .18); return tail(norm(x), .08) },
  // mains hum in a tin letter box: it tries twice, then it stays on and calms down
  sign: R => {
    const s = 3, x = mk(s), y = mk(s), on = [[.02, .09], [.31, .47], [.72, 9]], d = drift(R, 11); let p = 0
    for (let i = 0; i < y.length; i++) { const t = i / SR; p += 100 / SR; const q = p % 1; let e = 0; for (const [a, b] of on) if (t > a && t < b) e = Math.min(1, (t - a) / .004, (b - t) / .012) * (a > .6 ? .3 + .7 * Math.exp(-(t - a) / .38) : 1); y[i] = ((1 - q) ** 5 - .16 + (R() * 2 - 1) * .1 * (1 - q)) * e * (1 + .25 * d()) }
    for (const [f, q, a] of [[300, 2, .55], [1150, 2.2, 1], [2450, 2.6, .8], [4100, 3, .35]]) mix(x, bq(y.slice(), 'bp', f, q), 0, a); norm(x); for (const [t] of on) modes(x, t, [[2900, .4, .006], [1720, .4, .008], [760, .3, .01]], .4); modes(x, .74, [[3140, .06, .5], [4720, .04, .35]], .6); return tail(norm(env(x, t => t < 1.5 ? 1 : Math.cos((t - 1.5) / 1.5 * Math.PI / 2) ** 2)), .3)
  },
  // a needle comes through the paper from behind
  prick: R => { const x = mk(.16), p = .85 + R() * .35; mix(x, env(bq(wn(.02, R), 'bp', 1500 * p, 1), t => t / .02), 0, .16); modes(x, .02, [[640 * p, .8, .009], [1130 * p, .6, .006], [2390 * p, .3, .003]], .8); mix(x, env(bq(wn(.012, R), 'bp', 3300, .9), t => ad(t, .0003, .0018)), .02, 1); mix(x, paper(R, .06, 2600), .024, .16); return tail(norm(x), .05) },
  // a cloth on the glass: there, and back
  wipe: R => { const x = mk(.95); for (const [t0, s, a, b] of [[0, .4, 870, 1290], [.46, .36, 1240, 900]]) { const y = mk(s), d = drift(R, 26), e = drift(R, 60); let p = 0; for (let i = 0; i < y.length; i++) { const u = i / y.length; p += (a + (b - a) * u + 60 * d()) / SR; y[i] = (Math.sin(TAU * p) + .45 * Math.sin(2 * TAU * p) + .2 * Math.sin(3 * TAU * p)) * bell(u, .55) ** 1.6 * clamp(.3 + .9 * e()) } mix(x, y, t0, .3); mix(x, env(bq(wn(s, R), 'bp', 1900, .7), t => bell(t / s, .4)), t0, .75) } return tail(norm(x), .08) },
  // the same steel laid down as carefully as one can
  scissorsdown: R => { const x = mk(1.7); for (const [t, g] of [[0, 1], [.21, .6]]) { modes(x, t, [[121, .4, .05], [178, .8, .045], [266, .8, .035], [415, .5, .022]], .8 * g); modes(x, t + .002, [[331, .4, .2], [557, .5, .26], [559, .3, .24], [886, .4, .2], [1490, .28, .15], [2364, .18, .1]], .42 * g); mix(x, env(bq(wn(.05, R), 'lp', 1700), u => ad(u, .002, .009)), t, .6 * g) } mix(x, env(sweep(wn(.17, R), t => 1500 + 900 * t / .17, 5), t => bell(t / .17, .5)), .04, .22); return tail(norm(x), .4) },
  // only for the band: the flat of the hand on the low strings, and a clock on the wall
  heart: R => { const x = mk(.55); modes(x, .002, [[73.4, .4, .1], [110.2, .55, .09], [147.5, .8, .08], [221, 1, .065], [296, .8, .05], [368, .55, .042], [445, .42, .032], [595, .25, .022]], .8); mix(x, env(bq(wn(.12, R), 'lp', 700), t => ad(t, .004, .02)), 0, 1.1); return tail(norm(sat(norm(x), 1.4)), .1) },
  clock: R => { const x = mk(.12); modes(x, 0, [[1240, .6, .007], [2130, .8, .006], [3480, .5, .004], [410, .5, .012]]); mix(x, env(bq(wn(.008, R), 'hp', 1800), t => ad(t, .0003, .0012)), 0, .35); return tail(norm(x)) },
})
// a string plucked with the finger: no hammer, dull, soon gone
const PLUCKED = [36, 43, 50, 57, 64]
function pluckNote(midi, seed) {
  const R = rnd(seed), f0 = hz(midi), k = (midi - 36) / 28, n = Math.round(lerp(1.5, .95, k) * SR), L = new Float32Array(n), Q = new Float32Array(n), T = lerp(.52, .3, k)
  for (let p = 1; p <= 30; p++) {
    const f = p * f0 * Math.sqrt(1 + 9e-5 * p * p); if (f > 5200) break
    const a = Math.abs(Math.sin(Math.PI * p * .19)) / p ** .95 * Math.exp(-f / 1500) * board(f) * (.85 + .3 * R()), tau = T / (1 + (f / 620) ** 1.1), w = TAU * f / SR, r = Math.exp(-1 / (tau * SR)), c = 2 * r * Math.cos(w), r2 = r * r, l = .75 + .25 * R(), q = .75 + .25 * R()
    let y1 = 0, y = a * r * Math.sin(w); for (let i = 1; i < n; i++) { L[i] += y * l; Q[i] += y * q; const z = c * y - r2 * y1; y1 = y; y = z }
  }
  let e = 0; const m = Math.round(.22 * SR); for (let i = 0; i < m; i++) e += L[i] * L[i] + Q[i] * Q[i]; const g = .15 / Math.sqrt(e / (2 * m)), kn = mk(.05)
  mix(kn, env(bq(wn(.05, R), 'lp', 900), t => ad(t, .002, .009)), 0, .2); mix(kn, env(bq(wn(.02, R), 'bp', 2300, 1), t => ad(t, .0004, .002)), 0, .09)
  for (let i = 0; i < n; i++) { const dn = i > n * .7 ? .5 + .5 * Math.cos((i / n - .7) / .3 * Math.PI) : 1, up = Math.min(1, i / 40), h = i < kn.length ? kn[i] : 0; L[i] = (L[i] * g * up + h) * dn; Q[i] = (Q[i] * g * up + h * .9) * dn }
  return [L, Q]
}

// ---- loops: written into a ring, so there is no seam
const ring = (out, x, t, g) => { let o = Math.round(t * SR) % out.length; for (let i = 0; i < x.length; i++) { out[o] += x[i] * g; if (++o === out.length) o = 0 } }
const ringNoise = (s, R, a) => { const x = wn(s, R); for (const f of a) bq(x, f[0], f[1], f[2] || .7, f[3] || 0, true); return x }
const LOOPS = {
  projector: R => {   // claw, loop slap, shutter, belt: 18 pictures a second, 108 pictures long, no two alike
    const s = 6, N = 108, x = mk(s), sh = norm(ringNoise(s, R, [['bp', 720, .7]])), hiss = norm(ringNoise(s, R, [['bp', 2600, .6]])), belt = norm(ringNoise(s, R, [['bp', 330, 2]]))
    for (let i = 0; i < x.length; i++) { const p = i / x.length * N % 1, b = i / x.length * 9 % 1, two = .5 + .5 * Math.cos(TAU * p * 2); x[i] = sh[i] * (.1 + .2 * two * two) + hiss[i] * (.02 + .1 * Math.exp(-(((p - .3) / .1) ** 2))) + belt[i] * (.13 + .08 * Math.sin(TAU * b)) }
    for (let i = 0; i < N; i++) { const y = mk(.05), g = .8 + R() * .4; clack(y, 0, R, .34 * g, .72); ring(x, y, i / 18 + R() * .0016, 1); const z = mk(.04); clack(z, 0, R, .13 * g, 1.15); ring(x, z, (i + .42) / 18 + R() * .002, 1); if (i % 12 === 5) { const w = mk(.05); modes(w, 0, [[410, .3, .01], [660, .25, .008]]); ring(x, w, i / 18 + .02, .35) } }
    return norm(bq(bq(x, 'lp', 5200, .6, 0, true), 'hp', 170, .7, 0, true))
  },
  rain: function* (R) { const s = 7, x = norm(ringNoise(s, R, [['hp', 520], ['pk', 2300, .7, 5], ['lp', 6500]]), .5); yield; for (let i = 0; i < 3200; i++) { if (i % 400 === 399) yield; const f = 900 + R() * 3300, y = mk(.022), g = R() ** 3; modes(y, 0, [[f, .6, .0035], [f * 1.7, .3, .002]]); mix(y, env(wn(.006, R), t => ad(t, .0003, .001)), 0, .3); ring(x, y, R() * s, .42 * g + .03) } yield; return norm(bq(x, 'lp', 7500, .7, 0, true)) },
  wind: R => norm(ringNoise(8, R, [['lp', 2400], ['hp', 170]])),
  fire: R => { const s = 7, x = norm(ringNoise(s, R, [['bp', 260, .5], ['lp', 1200]]), .1), d = drift(R, 5); for (let i = 0; i < x.length; i++) x[i] *= 1 + .6 * d() * Math.min(1, Math.min(i, x.length - i) / 4000); for (let i = 0; i < 120; i++) ring(x, crack(R), R() * s, .04 + .4 * R() ** 4); for (let k = 0; k < 40; k++) { const t = R() * s, y = mk(.09), f = 500 + R() * 900; modes(y, 0, [[f, .7, .006], [f * 1.9, .5, .004], [f * 3.3, .4, .002]]); mix(y, env(wn(.03, R), q => ad(q, .0003, .003)), 0, .7); ring(x, y, t, .35 + .65 * R()); const m = R() * 6 | 0; let u = t; for (let j = 0; j < m; j++) { u += .012 + R() * .07; ring(x, crack(R), u, .15 + .5 * R()) } } return norm(x) },
  river: function* (R) {const s=7,x=norm(ringNoise(s,R,[['bp',900,.4],['pk',420,1,5]]),.55);yield;for(let i=0;i<900;i++){if(i%150===149)yield;const f=380+R()**1.6*1900,y=mk(.07);modes(y,0,[[f,.5,.005+R()*.009]]);env(y,t=>1-Math.exp(-t/.0015));ring(x,y,R()*s,.05+.3*R()**2)}yield;return norm(bq(x,'hp',200,.7,0,true))},
  crowd: function* (R) { const s = 8, x = mk(s); for (let i = 0; i < 13; i++) { yield; const man = R() < .55, p = man ? 98 + R() * 45 : 185 + R() * 60, z = man ? .95 : 1.14; let t = R() * .8, g = .3 + R() * .7; while (t < s - .1) { if (R() < .13) { t += .4 + R() * 1.3; g = .3 + R() * .7; continue } const d = .09 + R() * .15, y = mk(d), q = p * (.9 + R() * .3); throat(y, 0, d, { f0: u => q * (1.04 - .1 * u), form: vow('aoeu'[R() * 4 | 0], z), amp: u => bell(u, .3), breath: .16, R, jit: .03 }); ring(x, y, t, g); t += d * (.75 + R() * .5) } } return norm(bq(bq(x, 'lp', 1900, .6, 0, true), 'hp', 180, .7, 0, true)) },
  // behind a drape: people who are warm, two glasses, somebody laughs
  foyer: function* (R) {
    const s = 9, x = mk(s), voice = (t, d, f, v, z, g, br) => { const y = mk(d); throat(y, 0, d, { f0: u => f * (1.05 - .12 * u), form: vow(v, z), amp: u => bell(u, .3), breath: br, R, jit: .03 }); ring(x, y, t, g) }
    for (let i = 0; i < 11; i++) { yield; const man = R() < .5, p = man ? 100 + R() * 40 : 190 + R() * 55, z = man ? .95 : 1.13; let t = R() * 2, g = .3 + R() * .7; while (t < s - .1) { if (R() < .17) { t += .5 + R() * 1.6; g = .3 + R() * .7; continue } const d = .1 + R() * .16; voice(t, d, p * (.88 + R() * .34), 'aoeu'[R() * 4 | 0], z, g, .14); t += d * (.75 + R() * .55) } }
    yield; for (const [t0, p, z] of [[2.1, 238, 1.13], [6.4, 142, .95]]) for (let k = 0; k < 5; k++) voice(t0 + k * .17, .11, p * (1.25 - k * .04), 'a', z, .8 * (1 - k * .13), .4)
    // walls and cloth between them and us
    yield; const y = x.slice(); for (const [t, g] of [[.031, .6], [.053, .5], [.083, .42], [.131, .3], [.197, .2]]) { const o = Math.round(t * SR), n = x.length; for (let i = 0; i < n; i++) x[(i + o) % n] += y[i] * g } bq(bq(x, 'lp', 820, .7, 0, true), 'lp', 1500, .6, 0, true); norm(x)
    yield; const air = norm(ringNoise(s, R, [['bp', 240, .6], ['lp', 700]])); for (let i = 0; i < x.length; i++) x[i] += air[i] * .13; for (const [t, f] of [[1.3, 2093], [4.7, 2480], [4.78, 1865], [7.9, 2217]]) { const z = mk(.5); modes(z, 0, [[f, .5, .07], [f * 2.32, .3, .045], [f * 3.9, .1, .02]]); ring(x, tail(z), t, .055) }
    return norm(bq(x, 'hp', 130, .7, 0, true))
  },
  // the film runs through a small window right in front of you: pull, stand, pull. One splice in fifteen pictures
  gate: R => {
    const s = 5, N = 90, x = mk(s), skin = norm(ringNoise(s, R, [['bp', 3200, .8]])), wood = norm(ringNoise(s, R, [['bp', 480, 1.2]])); for (let i = 0; i < x.length; i++) { const p = i / x.length * N % 1; x[i] = skin[i] * (.025 + .2 * bell(p / .38, .3)) + wood[i] * (.07 + .1 * bell(p / .5, .4)) }
    for (let i = 0; i < N; i++) { const y = mk(.05), g = .75 + R() * .5; clack(y, 0, R, .32 * g, 1.05); ring(x, y, i / 18 + R() * .003, 1); const z = mk(.03); modes(z, 0, [[1950, .4, .004], [3120, .3, .003]]); ring(x, z, (i + .4) / 18 + R() * .003, .3 * g); if (i % 15 === 7) { const w = mk(.07); modes(w, 0, [[330, .7, .014], [540, .6, .01], [1100, .3, .006]]); ring(x, w, i / 18 + .008, .75) } }
    return norm(bq(bq(x, 'lp', 6500, .6, 0, true), 'hp', 190, .7, 0, true))
  },
}
const EV = { notice: .3, grab: .34, drop: .32, land: .5, thunder: .7, cannon: .95, bell: .42, whistle: .28, bark: .42, howl: .27, flap: .4, hop: .36, gasp: .42, laugh: .46, applause: .55, boo: .4, cough: .4, jam: .7, tear: .85, sizzle: .34, cool: .32, start: .4, stop: .4, splash: .5, step: .13, pop: .4, curtain: .36, gong: .5, kite: .3, save: .5, moon: .22, card: .3, creak: .4, goodbye: .8, snap: .5, bd: .6, snare: .3, cym: .3, wood: .3, tri: .16,
  snip: .3, paperfall: .36, stamp: .42, calm: .1, patch: .5, drawer: .46, label: .25, peg: .3, piece: .3, gate: .3, doorhall: .66, umbrella: .42, eye: .17, scissorsup: .4, letterfall: .32, ageing: .24, sign: .32, prick: .2, wipe: .15, scissorsdown: .3 }
// when one of these sounds in a loud mood the pianist steps back: [how far, how long]
const DUCK = { goodbye: [.25, 2], tear: [.3, .7], save: [.42, .8], creak: [.45, .9], gasp: [.5, .8], drop: [.55, .5], kite: [.5, .8], howl: [.5, 1.7], laugh: [.6, 1.3], boo: [.6, 1.4], cough: [.5, .5], bark: [.6, .5], sizzle: [.6, .7], cool: [.55, .4], whistle: [.6, .7], notice: [.5, .3], bell: [.6, 1], flap: [.55, .6], moon: [.5, 1.6], start: [.5, 1.5], stop: [.5, 1.5], applause: [.75, 2], jam: [.3, 1], gong: [.6, 1.5],
  snip: [.75, .3], patch: [.45, .8], drawer: [.6, 1.2], gate: [.55, 1.2], doorhall: [.5, 2.6], umbrella: [.6, .5], eye: [.3, .9], scissorsup: [.35, 3.4], sign: [.65, 1.2], paperfall: [.7, 1] }
const WET = { thunder: .5, cannon: .5, bell: .6, howl: .6, applause: .35, gong: .4, whistle: .35, laugh: .35, gasp: .3, boo: .35, moon: .6, tri: .4, bark: .18, snip: .1, paperfall: .25, stamp: .3, calm: 0, doorhall: .55, scissorsup: .5, sign: .35, letterfall: .22, eye: .06, label: .08, peg: .12, scissorsdown: .4 }
const LV = { projector: .085, rain: .2, wind: .3, fire: .24, river: .16, crowd: .12, foyer: .13, gate: .17 }

// the samples are shared by all instances
const BANK = { piano: {}, fx: {}, loop: {}, back: {}, pluck: {} }
const toBuf = chans => { const b = new AudioBuffer({ numberOfChannels: chans.length, length: chans[0].length, sampleRate: SR }); chans.forEach((c, i) => b.copyToChannel(c, i)); return b }
const pause = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r() }; c.port2.postMessage(0) })
const breathe = () => typeof requestAnimationFrame === 'function' && !document.hidden ? new Promise(r => { let d = 0; const f = () => { if (!d) { d = 1; r() } }; requestAnimationFrame(f); setTimeout(f, 24) }) : pause()
let pianoJob = null, restJob = null
const buildPiano = () => pianoJob ||= (async () => { let t0 = performance.now(); for (const lo of [0, 1]) for (const p of PITCH) { BANK.piano[p + (lo ? 'f' : 'p')] = toBuf(pianoNote(p, lo, p * 7 + lo)); if (performance.now() - t0 > 14) { await breathe(); t0 = performance.now() } } })()
const VARIANTS = { step: 4, land: 3, grab: 3, flap: 2, notice: 2, card: 2, hop: 2, crack: 1, tear: 2, sizzle: 3, drop: 2, snare: 3, laugh: 2, gasp: 2, splash: 2, thunder: 2, snap: 2, creak: 2, bark: 2, snip: 6, stamp: 2, label: 3, peg: 3, piece: 3, letterfall: 4, ageing: 2, paperfall: 2, prick: 4 }
const isGen = x => typeof x?.next === 'function', all = x => { if (!isGen(x)) return x; let r; do r = x.next(); while (!r.done); return r.value }
const slowly = async x => { if (!isGen(x)) return x; for (;;) { const r = x.next(); if (r.done) return r.value; await breathe() } }   // long recipes are cooked in small spoons
const seedOf = (name, i) => rnd(name.length * 131 + name.charCodeAt(0) * 17 + i * 977 + 5)
const getFx = name => BANK.fx[name] ||= Array.from({ length: VARIANTS[name] || 1 }, (_, i) => toBuf([all(FX[name](seedOf(name, i)))]))
const makeFx = async name => { if (BANK.fx[name]) return; const a = []; for (let i = 0; i < (VARIANTS[name] || 1); i++) { a.push(toBuf([await slowly(FX[name](seedOf(name, i)))])); await breathe() } BANK.fx[name] ||= a }
const loopSeed = name => rnd(name.length * 77 + 3), wrapLoop = (name, x) => { const n = x.length, h = n * .41 | 0, y = new Float32Array(n); for (let i = 0; i < n; i++) y[i] = x[(i + h) % n]; return toBuf([x, name === 'projector' ? x : y]) }
const getLoop = name => BANK.loop[name] ||= wrapLoop(name, all(LOOPS[name](loopSeed(name))))
const makeLoop = async name => { if (BANK.loop[name]) return; const x = await slowly(LOOPS[name](loopSeed(name))); await breathe(); BANK.loop[name] ||= wrapLoop(name, x) }
const buildRest = () => restJob ||= (async () => { await makeLoop('projector'); for (const n of ['bd', 'snare', 'gong', 'curtain', 'start']) await makeFx(n); for (const n of Object.keys(LOOPS)) await makeLoop(n); for (const n of Object.keys(FX)) await makeFx(n); for (const p of PLUCKED) { getPluck(p); await breathe() } })()
const getPluck = p => BANK.pluck[p] ||= toBuf(pluckNote(p, p * 11 + 3))
const getBack = p => BANK.back[p] ||= (() => { const a = BANK.piano[p + 'p']; return toBuf([0, 1].map(i => a.getChannelData(i).slice().reverse())) })()   // the same strings, the film runs the other way
// a very large empty room: dark, soft, three and a half seconds
const FAR = {}
function farIR(c, sr) {
  const id = c + ':' + sr; if (FAR[id]) return FAR[id]; const s = 3.5, n = Math.round(s * sr), R = rnd(311 + c), d = new Float32Array(n), lp = f => 1 - Math.exp(-TAU * f / sr), ka = lp(1270), kb = lp(260); let a = 0, b = 0, e = 1, g = 1; const ke = Math.exp(-1 / (.62 * sr)), kg = Math.exp(-1 / (.26 * sr))
  for (let i = 0; i < n; i++) { const w = R() * 2 - 1; a += (w - a) * ka; b += (w - b) * kb; e *= ke; g *= kg; d[i] = ((a - b) * .8 * g + b * 1.7 * e) * Math.min(1, i / (.045 * sr)) * Math.min(1, (n - i) / (.6 * sr)) }
  return FAR[id] = d
}
function hallIR(ctx) {
  const sr = ctx.sampleRate, s = 1.75, n = Math.round(s * sr), b = ctx.createBuffer(2, n, sr)
  for (let c = 0; c < 2; c++) {
    const R = rnd(91 + c), d = b.getChannelData(c); let l1 = 0, l2 = 0
    for (let i = 0; i < n; i++) { const t = i / sr, w = R() * 2 - 1; l1 += (w - l1) * .28; l2 += (w - l2) * .055; d[i] = ((w - l1) * .3 * Math.exp(-t / .1) + (l1 - l2) * Math.exp(-t / .2) + l2 * 1.5 * Math.exp(-t / .29)) * Math.min(1, t / .012) * .5 * clamp((s - t) / .3) }
    for (const [t, g] of [[.011, .5], [.019, .42], [.027, .3], [.041, .26], [.058, .16]]) d[Math.round((t + (c ? .0013 : 0)) * sr)] += g * (R() < .5 ? -1 : 1) * .8
  }
  return b
}

// ------------------------------------------------------------------ harmony
const MODE = { min: [0, 2, 3, 5, 7, 8, 10], maj: [0, 2, 4, 5, 7, 9, 11] }
const Q = { M: [0, 4, 7], m: [0, 3, 7], D: [0, 4, 7, 10], h: [0, 3, 6, 10], d: [0, 3, 6, 9], n: [0, 3, 7, 10], J: [0, 4, 7, 11], s: [0, 5, 7], x: [0, 4, 8], S: [0, 4, 7, 9] }
const mod = (a, n) => ((a % n) + n) % n
const chord = (str, key) => { const m = /^(\d+)([A-Za-z])(?:\/(\d+))?$/.exec(str), r = +m[1], pcs = Q[m[2]].map(x => mod(key.t + r + x, 12)); return { str, root: mod(key.t + r, 12), pcs, bass: mod(key.t + (m[3] ? +m[3] : r), 12), fifth: pcs[2], q: m[2] } }
const deg = (key, d, acc = 0) => { const k = mod(d, 7); if (key.mode === 'maj' && k === 6 && acc > 0) acc = 0; return key.t + 12 + 12 * Math.floor(d / 7) + MODE[key.mode][k] + acc }
const line = (key, str) => { let b = 0; return str.split(' ').filter(Boolean).map(w => { const [p, d = '1'] = w.split(':'), o = { b, d: +d }; b += +d; if (p[0] !== 'r') o.m = p[0] === 's' ? key.t + 12 + +p.slice(1) : deg(key, parseInt(p), p.endsWith('#') ? 1 : p.endsWith('b') ? -1 : 0); return o }).filter(o => o.m !== undefined) }
const inRange = (pc, lo) => lo + mod(pc - lo, 12)
const nearPc = (m, pcs) => { let best = m, d = 99; for (let k = -6; k <= 6; k++) if (pcs.includes(mod(m + k, 12)) && Math.abs(k) < d) { d = Math.abs(k); best = m + k } return best }
const ladder = (key, ch) => { const s = MODE[key.mode].map(x => mod(key.t + x, 12)), out = s.filter(p => ch.pcs.includes(p) || !ch.pcs.some(c => !s.includes(c) && [1, 11].includes(mod(p - c, 12)))); for (const c of ch.pcs) if (!out.includes(c)) out.push(c); return out }
const walk = (m, steps, pcs) => { const s = Math.sign(steps); let n = Math.abs(steps); while (n > 0) { m += s; if (pcs.includes(mod(m, 12))) n-- } return m }

// ------------------------------------------------------------------ the tunes. 0 = the key note, whole steps along the scale, # sharpened
// The waltz of Kleinlicht. A: hesitating, climbs a fourth and falls back. B: the sun comes out for eight bars.
const WALTZ = {
  min: {
    A: ['-3 0 1|0m', '2:2 1|0m/3', '0 -2 0|5m', '-3:3|0D/4', '-2 0 2|5n', '3:2 2|2h', '1 -1# 1|7D', '-3:2 r|7D', '-3 0 1|0m', '2:2 4|8M', '5:2 4|5m', '3 2 0|2h/5', '2:1.5 1:.5 0|0m/7', '-1# 1 -3|7D', '0:3|0m', '0 r:2|0m'],
    B: ['-1 2 4|3M', '3:2 1|10D', '2 4 6|3M', '5:2 3|10D/2', '3 5 7|5m', '4:2 2|0m/3', '1 3# 5#|2D', '4:2 3|7D'],
  },
  maj: {
    A: ['-3 0 1|0M', '2:2 1|0M/4', '0 -2 0|5M', '-3:3|0M/7', '-2 0 2|9n', '3:2 2|2n', '1 -1# 1|7D', '-3:2 r|7D', '-3 0 1|0M', '2:2 4|0D/4', '5:2 4|5M', '3 2 0|5m', '2:1.5 1:.5 0|0M/7', '-1# 1 -3|7D', '0:3|0M', '0 r:2|0M'],
    B: ['3 5 7|5M', '4:2 2|0M/4', '1 3 5|2n', '4:2 3|7D', '2 4# 6|4D', '7:2 5|9m', '5 3# 1|2D', '4:2 3|7D'],
  },
}
// The second half. TILLY is her calling card gone on to the end of the thought: the first four bars are the card itself, in the
// metre of the waltz, so that her tune and the waltz of Kleinlicht (his tune) can sound at the same time. GROWN: other chords under it.
const TILLY = ['4:2 7|0M', '5:2 4|0M/4', '2:2 4|9n', '7:3|0M/7', '5:2 7|9n', '8:2 7|2n', '6:2 5|7D', '4:3|7D', '4:2 7|0M', '7:2 6b|0D/4', '5:2 7|5M', '7:2 5b|5m', '4:2 7|0M/7', '8:2 6|7D', '7:3|0M', '7 r:2|0M']
const GROWN = '9n 4n 5J 0M/4 2n 10M 7D 7D 9n 0D/4 5J 5m 0M/7 7D 9n 2n'.split(' ')
const HIS = WALTZ.maj.A.map((x, i) => i === 11 ? '3 1 0|5m' : x)   // one note turned aside so that he does not step on hers
// the dark: somebody asks low down, somebody answers. Degrees move with the harmony
const DARK = {
  ask: ['0 r 0:.5 2:.5 r', '0 r -3 r', '0:.5 0:.5 r 2 r', '0 r 1:.5 2:.5 r', '0:1.5 0:.5 4 r'],
  say: ['r 4:.5 4:.5 r 2', 'r:1.5 3#:.5 4 r', 'r:2 2:.5 1:.5 0', 'r 4 r 7', 'r:2.5 7:.5 4 r'],
  way: [[0, '0m'], [0, '0m'], [3, '5m'], [3, '5m'], [0, '0m'], [5, '8M'], [4, '7D']],
}
const LULL = ['4:2 2|0M', '4:2 2|0M/4', '5 4 2|5M', '1:3|7D', '3:2 1|2n', '3:2 1|7D/11', '4 3 1|7D', '2:3|0M', '4:2 2|0M', '7:2 4|0D/4', '5 6 7|5M', '4:3|5m', '2:2 4|0M/7', '3 1 -1#|7D', '0:3|0M', 'r:3|0M']
const MARCH = ['0:1.5 0:.5 2 0|0m', '4:2 2:1.5 0:.5|0m/7', '3:1.5 3:.5 5 3|5m', '4:3 r|7D', '4:1.5 4:.5 7 4|0m', '5:2 4 2|8M', '3 1 -1# 1|7D', '0:2 r -3|0m', '2:1.5 2:.5 4 2|3M', '6:2 4:1.5 2:.5|3M/10', '5:1.5 5:.5 3 1|10D', '2:3 r|3M', '3 3 2 1|5m', '2 2 1 0|0m/7', '-1#:1.5 1:.5 3 1|7D', '0:2 r:2|0m']
// one calling card for each person, len in beats, oct moves it, low = left hand notes
const CARD = {
  tilly: { len: 4, mel: '4:.7 7:.3 5:.7 4:.3 2:.7 4:.3 7:1', six: 1, st: .55, v: .55 },
  mayor: { len: 5, mel: '0:.75 0:.25 2:.75 0:.25 4:1 s6:.5 4:1', oct: -1, dbl: -12, wrong: 1, st: .8, v: .7 },
  baker: { len: 4, mel: '2:.5 3:.5 4:.5 2:.5 0 0:.5', oom: 1, oct: -1, st: .6, v: .55 },
  widow: { len: 6, mel: '4:1.5 s6:.5 3:1.5 s4:.5 2:2', oct: 0, v: .34, slow: 1.15, third: 1 },
  professor: { len: 4, mel: 's0:.25 s2:.25 s4:.25 s6:.25 s8:.25 s10:.25 s12:1 s11:.12 s12:.8', v: .45, st: .9 },
  constable: { len: 4, mel: '0:.5 r:.5 0:.5 r:.5 -3:.5 -1#:.5 0:1', oct: -2, dbl: 12, st: .6, v: .72 },
  fiddler: { len: 4, mel: '0:.33 4:.34 7:.33 8:.33 7:.34 4:.33 5:.33 4:.34 2:.33 4:1', i: 'v', v: .5, fifth: 1 },
  lamplighter: { len: 7, mel: '4:1.5 2:1.5 0:1.5 -3:2.5', oct: 1, v: .38, slow: 1.2, bells: 1 },
  amsel: { len: 6, mel: '6:1.5 5#:.5 5:1.5 4#:.5 4:2', v: .34, slow: 1.15, low: 1 },   // the widow's tune a third higher: begun in the same moment the two of them fit
  cat: { len: 3.6, mel: 's7:.22 s8:.22 s9:.22 s10:.22 s11:.66 r:.4 s6:.3 s7:1.2', v: .36, st: 1 },
}
// moods: key note of the bass (62 = D), metre, tempo, how loud, how the hands move
const MOODS = {
  silence: null,
  overture: { key: [62, 'min'], m: 3, bpm: 144, v: .64, vol: .95, form: 'waltz', lh: 'waltz', plan: ['A', 'B', 'A', 'C'], err: .016, rub: .05, organ: .5, open: 1 },
  morning: { key: [65, 'maj'], m: 4, bpm: 126, v: .52, vol: 1, form: 'free', lh: 'stride', err: .014, rub: .03, st: .62, reg: 76, cells: ['.5 .5 .5 .5 1 1', '1 .5 .5 1 1', '1.5 .5 1 1', '.5 .5 1 .5 .5 1'], prog: ['0M 9n 2n 7D 0M 0D/4 5M 7D', '0M 4D 9m 2D 7D 7D 0M 0M', '0M 5M 0M/7 7D 9m 2D 7D 0M', '5M 5m 0M/7 9D 2D 7D 0M 0M'], quote: .3 },
  curious: { key: [67, 'min'], m: 4, bpm: 108, v: .42, vol: 1.1, form: 'free', lh: 'tiptoe', err: .01, rub: .05, st: .38, reg: 74, rest: .3, chroma: .35, grace: .3, wood: 1, cells: ['.5 .5 1 r.5 .5 1', 'r.5 .5 .5 .5 1 r1', '.5 .5 .5 .5 2', '1 r1 .5 .5 1'], prog: ['0m 0m 2h 7D 0m 8M 1M 7D', '0m 11d 0m 5m 2D 7D 0m 0m', '0m 8D 7D 0m 5m 0m/7 7D 0m'] },
  storm: { key: [62, 'min'], m: 4, bpm: 152, v: .6, vol: .8, form: 'storm', lh: 'tremolo', err: .012, rub: .07, reg: 74, prog: ['0m 0m 11d 0m 5m 2h 7D 7D', '0m 8M 11d 7D 0m 6d 7D 0m', '5m 11d/2 0m 8M 1M 7D 0m 0D'] },
  war: { key: [67, 'min'], m: 4, bpm: 118, v: .66, vol: .9, form: 'march', lh: 'march', err: .03, rub: .012, st: .72, drums: 1 },
  night: { key: [62, 'min'], m: 3, bpm: 76, v: .32, vol: .95, form: 'night', lh: 'arp', err: 0, rub: .09, reg: 74, organ: .32, pedal: 1, prog: ['0m 5n 10D 3J 8J 2h 7D 0m', '0m 0m/10 8J 7D 0m 5m 7D 0m'], cells: ['2 1', '1 1 1', '3', '1.5 .5 1'] },
  lullaby: { key: [65, 'maj'], m: 3, bpm: 88, v: .34, vol: 1.2, form: 'lull', lh: 'rock', err: 0, rub: .07, pedal: 1 },
  nitrate: { key: [62, 'min'], m: 4, bpm: 176, v: .66, vol: .8, form: 'hurry', lh: 'gallop', err: .03, rub: .02, push: 1.6, reg: 74, prog: ['0m 0m 11d 0m 5m 0m 7D 7D', '0m 10D 8M 7D 0m 6d 7D 0m', '0m 8M 1M 7D 11d 11d 7D 0D'] },
  elegy: { key: [62, 'min'], m: 3, bpm: 66, v: .34, vol: 1.35, form: 'elegy', lh: 'none', err: 0, rub: .12, pedal: 1 },
  finale: { key: [62, 'maj'], m: 3, bpm: 138, v: .74, vol: .65, form: 'waltz', lh: 'grand', plan: ['A', 'B', 'A', 'B'], err: .006, rub: .08, violin: 1, organ: .75, drums: 1, open: 1 },
  credits: { key: [62, 'maj'], m: 4, bpm: 184, v: .6, vol: .9, form: 'rag', lh: 'stride', err: .014, rub: .01, st: .7, plan: ['A', 'B', 'A'], drums: .5 },
  // ---- the second half. bare: no bar of transition into it, room: how much of the big empty room, lead: what he plays calling cards on
  white: { key: [65, 'maj'], m: 4, bpm: 56, v: .3, vol: 1, form: 'white', err: 0, rub: .06, pedal: 1, bare: 1, room: 1.3, still: 1 },
  dark: { key: [67, 'min'], m: 4, bpm: 104, v: .56, vol: .8, form: 'dark', err: 0, rub: .03, bare: 1, lead: 'k' },
  search: { key: [62, 'min'], m: 2, bpm: 104, v: .5, vol: 1, form: 'search', err: 0, rub: 0, push: 15, bare: 1, still: 1, stay: 1 },
  table: { key: [62, 'min'], m: 3, bpm: 88, v: .42, vol: 1.1, form: 'table', err: .004, rub: 0 },
  backwards: { key: [65, 'maj'], m: 3, bpm: 80, v: .3, vol: .9, form: 'backwards', err: 0, rub: .05, bare: 1, room: .45, still: 1, stay: 1 },
  spring: { key: [65, 'maj'], m: 3, bpm: 122, v: .42, vol: 1.05, form: 'spring', err: 0, rub: .07 },
  together: { key: [67, 'maj'], m: 3, bpm: 126, v: .52, vol: .8, form: 'together', err: 0, rub: .08, organ: .5 },
}

// tunes note by note: [degree, chord of its bar, first note of the bar]
const TUNES = Object.fromEntries(Object.entries({ tilly: TILLY, lullaby: LULL, waltz: WALTZ.maj.A }).map(([id, T]) => [id, T.flatMap(x => { const [mel, ch] = x.split('|'); return mel.split(' ').map(w => w.split(':')[0]).filter(p => p[0] !== 'r').map((p, i) => [p, ch, !i]) })]))

// ------------------------------------------------------------------ the man at the piano: writes the next bar
class Pianist {
  constructor(seed) { this.R = rnd(seed); this.key = { t: 62, mode: 'min' }; this.hand = [53, 57, 62]; this.last = 74; this.tens = 0; this.set('silence') }
  pick(a) { return a[this.R() * a.length | 0] }
  set(name) { this.mood = name; this.M = MOODS[name]; this.bar = 0; this.pass = 0; this.queue = []; this.shift = 0; if (this.M) this.key = { t: this.M.key[0], mode: this.M.key[1] } }
  voicing(ch, centre = 57, n = 3) {
    centre = Math.round(centre); let best = null, cost = 1e9; const pcs = ch.pcs.length > 3 && n === 3 ? ch.pcs.filter((_, i) => i !== 2) : ch.pcs
    for (let lo = centre - 9; lo <= centre + 3; lo++) { if (!pcs.includes(mod(lo, 12))) continue; const v = [lo]; let m = lo; while (v.length < pcs.length) { m++; if (pcs.includes(mod(m, 12))) v.push(m) } let c = Math.abs((v[0] + v[v.length - 1]) / 2 - centre) * .8; v.forEach((x, i) => c += Math.abs(x - (this.hand[i] ?? x))); if (c < cost) { cost = c; best = v } }
    this.hand = best; return best
  }
  // left hand figures
  left(out, style, ch, beats, v, bar) {
    const lo = inRange(ch.bass, 34), alt = inRange(ch.str.includes('/') ? ch.root : ch.fifth, 33), P = (b, m, d, vv, x) => out.push({ b, m, d, v: vv, i: 'p', r: 'lh', ...x }), R = this.R
    if (style === 'waltz' || style === 'grand') {
      const c = this.voicing(ch, style === 'grand' ? 59 : 56), g = style === 'grand'
      P(0, bar % 2 && !ch.str.includes('/') ? alt : lo, beats * .96, v * .95); if (g || R() < .12) P(0, (bar % 2 && !ch.str.includes('/') ? alt : lo) + 12, 1.2, v * .6)
      for (const b of [1, 2]) { if (!g && b === 2 && R() < .07) continue; c.forEach((m, i) => P(b + i * .012, m, g ? .8 : .55, v * (b === 1 ? .56 : .48))) }
    } else if (style === 'stride') {
      const c = this.voicing(ch, 58); P(0, lo, .85, v * .92); if (R() < .4) P(0, lo + 12, .7, v * .5); c.forEach(m => P(1, m, .42, v * .54)); P(2, R() < .25 ? inRange(ch.pcs[1], 34) : alt, .85, v * .8); c.forEach(m => P(3, m, .42, v * .5))
    } else if (style === 'march') {
      const c = this.voicing(ch, 57); for (const [b, m] of [[0, lo], [2, alt]]) { P(b, m, .6, v * .95); P(b, m + 12, .6, v * .7) } for (const b of [1, 3]) c.forEach(m => P(b, m, .35, v * .6)); if (bar % 4 === 3) { P(3.5, alt + 2, .4, v * .7); P(3.75, alt + 4, .3, v * .7) }
    } else if (style === 'tiptoe') { P(0, lo + 12, .3, v * .8); if (R() < .85) P(2, alt + 12, .3, v * .7); if (R() < .35) P(3.5, inRange(ch.bass, 34) + 11, .22, v * .55); if (R() < .4) this.voicing(ch, 58).forEach(m => P(1, m, .22, v * .4)) }
    else if (style === 'tremolo') { const s = 1 / 6; for (let k = 0; k < beats / s; k++) { const b = k * s, w = .5 + .5 * Math.sin((b / beats + bar * .5) * Math.PI); P(b, lo + (k % 2 ? 12 : 0), .3, v * (.4 + .4 * w)) } }
    else if (style === 'arp') { const t = [lo, inRange(ch.fifth, lo + 5), ...[ch.pcs[1], ch.root, ch.fifth].map(p => inRange(p, 55))].sort((a, b) => a - b); const o = [0, 1, 2, 3, 4, 3]; for (let k = 0; k < beats * 2; k++) P(k / 2, t[o[k % 6]], beats - k / 2 + .3, v * (k ? .52 : .8)) }
    else if (style === 'rock') { const c = this.voicing(ch, 60); const o = [lo + 12, c[1], c[2], c[0], c[2], c[1]]; for (let k = 0; k < 6; k++) P(k / 2, o[k], 1.4, v * (k ? .45 : .7)) }
    else if (style === 'gallop') { for (let b = 0; b < beats; b++) { const m = b % 2 ? alt : lo; P(b, m, .4, v * .85); P(b, m + 12, .3, v * .6); const c = this.voicing(ch, 55); for (const s of [.5, .75]) c.slice(0, 2).forEach(x => P(b + s, x, .2, v * .5)) } }
  }
  // the bar of a written tune
  tune(str, tr = 0) { const [mel, ch] = str.split('|'); const notes = line(this.key, mel); if (tr) notes.forEach(n => n.m += tr); return { notes, ch: chord(ch, this.key) } }
  sing(out, notes, v, o = {}) {
    const { ch, dress = 0, oct = 0, st = 1, i = 'p' } = o, R = this.R; let prev = null
    notes.forEach((n, k) => {
      const m = n.m + oct, d = n.d * (st < 1 && n.d <= 1 ? st : 1.02), acc = n.b === 0 ? 1.08 : n.b % 1 ? .86 : .95
      if (i === 'p' && dress > .2 && n.d >= 1 && R() < .1 + dress * .16) out.push({ b: n.b - .11, m: m + (R() < .5 ? 1 : -1), d: .1, v: v * .5, i, r: 'mel' })   // crushed note
      if (i === 'p' && dress > .5 && n.d >= 2 && R() < .45) { const c = ladder(this.key, ch); const up = walk(m, 1, c); [[0, m, .5], [.5, up, .25], [.75, m, .25], [1, walk(m, -1, c), .5], [1.5, m, n.d - 1.5]].forEach(([b, x, q]) => out.push({ b: n.b + b, m: x, d: q * 1.02, v: v * acc * (b ? .8 : 1), i, r: 'mel' })) }   // turn on a long note
      else if (i === 'p' && dress > .35 && prev !== null && n.d >= 1 && Math.abs(prev - m) > 2 && R() < dress * .4) { out.push({ b: n.b, m, d: d * .55, v: v * acc, i, r: 'mel' }); const nx = notes[k + 1]; out.push({ b: n.b + .5, m: nx ? walk(nx.m + oct, nx.m > n.m ? -1 : 1, ladder(this.key, ch)) : nearPc(m + 4, ch.pcs), d: .5, v: v * .7, i, r: 'mel' }) }   // passing note
      else out.push({ b: n.b, m, d, v: v * acc, i, r: 'mel' })
      prev = m
    })
    this.last = prev ?? this.last
  }
  under(out, notes, ch, v, oct = 0, all = false) { for (const n of notes) if (all || n.b === 0) { let m = n.m + oct - 3; while (!ch.pcs.includes(mod(m, 12)) && m > n.m + oct - 10) m--; out.push({ b: n.b, m, d: n.d * .95, v: v * .58, i: 'p', r: 'ch' }) } }
  runTo(out, target, from, beats, v, key, steps, chroma) { const n = Math.round(beats * steps), dir = Math.sign(target - from) || 1, pcs = MODE[key.mode].map(x => mod(key.t + x, 12)); let m = target; const a = []; for (let k = 0; k < n; k++) { m = chroma ? m - dir : walk(m, -dir, pcs); a.unshift(m) } const s = 1 / steps, b0 = out.off || 0; a.forEach((x, k) => out.push({ b: b0 + k * s, m: clamp(x, 31, 90), d: s * 1.1, v: v * (.55 + .5 * k / n), i: 'p', r: 'mel' })) }
  // the turn from one mood into the next: a bar on the dominant of the new key
  turn(from) {
    const M = this.M, R = this.R, out = [], k = this.key, V = chord(this.R() < .3 ? '11d' : '7D', k), v = M.v, beats = M.m, tgt = k.t + 12
    const low = inRange(V.bass, 34)
    if (['storm', 'nitrate'].includes(this.mood)) { out.push({ b: 0, m: low, d: 1.5, v: v * 1.05, i: 'p', r: 'lh' }, { b: 0, m: low + 12, d: 1.5, v, i: 'p', r: 'lh' }); this.voicing(V, 58).forEach(m => out.push({ b: 0, m, d: .8, v: v * .8, i: 'p', r: 'ch' })); out.off = 1; this.runTo(out, tgt + 12, tgt - 12, beats - 1, v, k, 6, true) }
    else if (['elegy', 'night', 'lullaby', 'table', 'spring', 'together'].includes(this.mood)) { [low, ...this.voicing(V, 58), tgt + 1 + (k.mode === 'maj' ? 1 : 1)].forEach((m, i) => out.push({ b: i * .32, m, d: beats - i * .32, v: v * .7, i: 'p', r: 'ch' })) }
    else { out.push({ b: 0, m: low, d: beats * .8, v: v * .9, i: 'p', r: 'lh' }); this.voicing(V, 57).forEach((m, i) => out.push({ b: .02 * i, m, d: .7, v: v * .7, i: 'p', r: 'ch' })); out.off = 1; this.runTo(out, tgt, tgt - 12, beats - 1, v * .9, k, beats === 3 ? 4 : 3, false) }
    if (M.drums) out.push({ b: beats - .5, m: 60, d: 1, v: .3, i: 'snare', r: 'dr' }, { b: beats - .25, m: 60, d: 1, v: .4, i: 'snare', r: 'dr' })
    return { beats, notes: out, rit: .12, ch: V, turn: true }
  }
  write() {
    const M = this.M, R = this.R, t = this.tens, out = [], n = this.bar++, v = M.v * (1 + .12 * t); let bar = { beats: M.m, notes: out, rit: 0, pos: (n % 8) / 8 }
    bar = this[M.form](M, out, n, v, bar) || bar
    // dread creeps in under everything
    if (t > .32 && !['elegy', 'credits', 'storm', 'white', 'search', 'backwards', 'together'].includes(this.mood)) {
      const a = (t - .32) / .68, ch = bar.ch, lo = inRange(ch.bass, 36), d = a > .5 ? [lo, lo + 12] : [lo + 12, lo + 15], s = this.mood === 'lullaby' || this.mood === 'night' ? 1 / 4 : 1 / 3
      for (let b = 0, k = 0; b < bar.beats - .01; b += s, k++) out.push({ b, m: d[k % 2], d: s * 1.6, v: (.12 + .3 * a) * (.7 + .5 * b / bar.beats) * (M.v * 1.15 + .08), i: 'p', r: 'trem' })
      if (a > .35 && R() < a * .7) { const D = chord('11d', this.key), b = bar.beats - 1 - (R() < .5 ? 1 : 0); this.voicing(D, 64 + a * 8, 4).forEach((m, i) => out.push({ b: b + i * .02, m, d: .8, v: M.v * (.5 + .32 * a), i: 'p', r: 'ch' })) }
    }
    return bar
  }
  // ---------- forms
  waltz(M, out, n, v, bar) {
    const W = WALTZ[this.key.mode], R = this.R
    if (M.open && n < 2) { const V = chord('7D', this.key), a = this.voicing(V, 57); if (n === 0) { [inRange(V.bass, 33), ...a, ...a.map(m => m + 12), 81].forEach((m, i) => out.push({ b: i * .16, m, d: 6 - i * .16, v: v * (.62 + i * .045), i: 'p', r: 'ch' })); if (M.drums) out.push({ b: 0, m: 60, d: 1, v: .5, i: 'cym', r: 'dr' }) } else { out.off = .5; this.runTo(out, this.key.t + 7, this.key.t + 24, 2.5, v * .75, this.key, 4, false); bar.rit = .3 } bar.ch = V; return bar }
    if (!this.queue.length) { const sec = M.plan[this.pass % M.plan.length]; this.sec = sec; this.pass++; this.at = 0; if (sec === 'C') this.queue = this.interlude(); else this.queue = W[sec].slice() ; this.len = this.queue.length }
    const k = this.at++, T = this.tune(this.queue.shift()), ch = T.ch, again = this.pass > 3 || (this.sec === 'A' && this.pass > 1), grand = M.lh === 'grand'
    const box = !grand && this.sec === 'A' && this.pass % 4 === 1 && k < 8   // the first time it is a music box, high and thin
    const arc = .84 + .26 * Math.sin(Math.PI * Math.min(1, (k % 8 + 1) / 7)), dyn = v * arc * (this.sec === 'B' ? 1.08 : 1)
    this.left(out, M.lh, ch, 3, dyn * (box ? .62 : 1), k)
    const oct = box ? 12 : grand && this.sec === 'A' && this.pass > 2 ? 12 : 0
    this.sing(out, T.notes, dyn * (box ? .8 : 1.12), { ch, dress: box ? .1 : again ? .75 : .3, oct })
    if (grand) { this.sing(out, T.notes, dyn * .8, { ch, oct: oct - 12 }); this.under(out, T.notes, ch, dyn, oct, true) } else if (!box) this.under(out, T.notes, ch, dyn)
    if (M.violin) this.sing(out, T.notes, this.sec === 'B' ? .62 : .5, { ch, i: 'v' })
    if (M.violin && this.pass > 1) for (const x of T.notes) if (x.d >= 1) out.push({ b: x.b, m: walk(x.m, x.b ? -1 : -2, ch.pcs), d: x.d, v: .3, i: 'v2', r: 'mel' })   // the second time a second violin joins, below
    if (M.organ && (this.sec === 'B' || grand)) this.pad(out, ch, 3, M.organ * dyn)
    if (M.drums) { out.push({ b: 0, m: 60, d: 1, v: .34 * arc, i: 'bd', r: 'dr' }); if (k % 8 === 0) out.push({ b: 0, m: 60, d: 1, v: .42, i: 'cym', r: 'dr' }); for (const b of [1, 2]) out.push({ b, m: 60, d: 1, v: .1, i: 'tri', r: 'dr' }) }
    bar.ch = ch; bar.pos = (k % 8) / 8; bar.rit = k % 8 === 7 ? .2 : k === this.len - 2 ? .1 : 0
    if (k % 8 === 7 && this.sec !== 'C' && R() < .7) { const r = [{ b: 1.5, m: walk(this.last, 2, ch.pcs) }, { b: 2, m: walk(this.last, 1, ch.pcs) }, { b: 2.5, m: walk(this.last, 3, ch.pcs) }]; r.forEach(x => out.push({ ...x, m: clamp(x.m, 50, 90), d: .5, v: dyn * .5, i: 'p', r: 'mel' })) }
    return bar
  }
  interlude() { return this.pick([['7:2 5|5m', '4 2 0|0m/3', '3:2 1|10D', '2:3|3M', '5:2 3|8M', '2 0 -2|5m', '-1# 1 3|7D', '4:3|7D'], ['0 -1# 0|0m', '1:2 r|7D/11', '2 1 2|3M', '3:2 r|10D', '4 3# 4|0m/7', '5:2 3|5m', '2 1 -1#|7D', '-3:3|7D']]).slice() }
  pad(out, ch, beats, v) { this.voicing(ch, 62).forEach(m => out.push({ b: 0, m, d: beats * .99, v, i: 'o', r: 'pad' })); out.push({ b: 0, m: inRange(ch.bass, 43), d: beats * .99, v: v * .8, i: 'o', r: 'pad' }) }
  free(M, out, n, v, bar) {
    const R = this.R
    if (!this.queue.length) {   // plan eight bars: idea, answer, idea again, close
      this.prog = this.pick(M.prog).split(' '); this.pass++; this.at = 0; this.quoteNow = M.quote && this.pass % 3 === 0 && R() < .8
      const cell = () => { const r = this.pick(M.cells).split(' ').map(x => x[0] === 'r' ? -x.slice(1) : +x); let c = 0; return r.map((d, i) => ({ d, s: i ? (c += this.pick([-2, -1, -1, 1, 1, 2, 0]), c = clamp(c, -4, 4)) : 0 })) }
      const a = cell(), b = cell(), c = cell(); this.queue = [a, a, b, c, a, a, c, b]; this.start = 0
    }
    const k = this.at++, cell = this.queue.shift(), ch = chord(this.tens > .5 && R() < this.tens * .35 ? '11d' : this.prog[k], this.key), pcs = ladder(this.key, ch), arc = .86 + .24 * Math.sin(Math.PI * (k + 1) / 8.5), dyn = v * arc
    this.left(out, M.lh, ch, M.m, dyn, k)
    if (k === 7 || k === 3) { const m = nearPc(k === 7 ? this.key.t + 12 : this.last, ch.pcs); out.push({ b: 0, m, d: M.m * .5, v: dyn, i: 'p', r: 'mel' }); this.last = m; this.answer(out, m, ch, dyn, k) }
    else if (this.quoteNow && k < 3) { const q = line(this.key, ['-3 0 1 r', '2:2 1 r', '0 -2 0 r'][k]); this.sing(out, q, dyn * 1.05, { ch, dress: .2 }) }
    else {
      let base = nearPc(Math.round(lerp(this.last, M.reg + 4 * Math.sin(k * .9), .55)), ch.pcs), b = 0; const notes = []
      for (const { d, s } of cell) { const len = Math.abs(d); if (d > 0 && !(M.rest && b > 0 && R() < M.rest * .5)) { let m = walk(base, s, pcs); if (b % 2 === 0 || len >= 1.5) m = nearPc(m, ch.pcs); if (M.chroma && b % 1 && R() < M.chroma) m += R() < .5 ? 1 : -1; notes.push({ b, d: len, m: clamp(m, 60, 89) }) } b += len }
      this.sing(out, notes, dyn, { ch, dress: M.grace || .25, st: M.st || 1 }); if (M.lh === 'stride' && R() < .5) this.under(out, notes, ch, dyn * .9)
    }
    if (M.wood && R() < .55) for (const b of this.pick([[1], [3], [1, 3], [3, 3.5]])) out.push({ b, m: 60, d: .2, v: .13, i: 'wood', r: 'dr' })
    bar.ch = ch; bar.pos = k / 8; bar.rit = k === 7 ? .14 : 0; return bar
  }
  // what the hands do while the tune takes a breath
  answer(out, m, ch, v, k) {
    const add = (b, x, d, g, r = 'mel') => out.push({ b, m: clamp(x, 36, 88), d, v: v * g, i: 'p', r }), low = nearPc(50, ch.pcs)
    const what = this.fill = (this.fill === undefined ? 0 : this.fill + 1 + (this.R() * 4 | 0)) % 6
    if (what === 0) [2, 2.5, 3, 3.5].forEach((b, i) => add(b, walk(m, [1, 2, 1, 3][i], ch.pcs), .4, .55))
    else if (what === 1) [2, 2.5, 3].forEach((b, i) => add(b, walk(low, i, ch.pcs), i === 2 ? .9 : .45, .8, 'lh'))   // the left hand answers
    else if (what === 2) { add(2.67, walk(m, -1, ch.pcs), .3, .5); add(3, m, .3, .55); add(3.33, walk(m, 1, ch.pcs), .3, .55); add(3.67, walk(m, 2, ch.pcs), .3, .6) }
    else if (what === 3) for (const b of [2.5, 3]) [m, walk(m, -1, ch.pcs), walk(m, -2, ch.pcs)].forEach(x => add(b, x - (b === 3 ? 12 : 0), .28, .5, 'ch'))   // two dry chords
    else if (what === 4) [2, 2.25, 2.5, 2.75, 3].forEach((b, i) => add(b, walk(m + 12, -i, ladder(this.key, ch)), i === 4 ? .8 : .24, .45 + i * .03))   // a little run down
    void k   // 5: he only listens
  }
  storm(M, out, n, v, bar) {
    const R = this.R, k = n % 8; if (!k) this.prog = this.pick(M.prog).split(' ')
    const ch = chord(k === 2 ? '0m' : k === 6 ? '0m/3' : R() < this.tens * .3 ? '11d' : this.prog[k], this.key), gust = .65 + .45 * Math.sin((n * .37 + .3) * TAU / 2) ** 2, dyn = v * gust
    this.left(out, 'tremolo', ch, 4, dyn * .92, n)
    if (k % 4 === 0 || k === 5) { const up = R() < .6; out.off = 0; this.runTo(out, up ? 86 : 62, up ? 62 : 86, 2, dyn * .7, this.key, 6, R() < .6); const m = nearPc(up ? 86 : 62, ch.pcs); this.voicing(ch, m - 5).concat(m).forEach(x => out.push({ b: 2, m: clamp(x, 48, 90), d: .5, v: dyn * 1.05, i: 'p', r: 'ch' })); this.last = m }
    else if (k === 2 || k === 6) { const f = line(this.key, k === 2 ? '-3 0 1 r' : '2:2 1 0'); f.forEach(x => { out.push({ b: x.b, m: x.m - 24, d: x.d, v: dyn * 1.05, i: 'p', r: 'mel' }, { b: x.b, m: x.m - 12, d: x.d, v: dyn, i: 'p', r: 'mel' }) }); for (let b = .5; b < 4; b++) out.push({ b, m: nearPc(80, ch.pcs), d: .25, v: dyn * .5, i: 'p', r: 'ch' }, { b, m: nearPc(80, ch.pcs) + 0, d: .25, v: dyn * .1, i: 'p', r: 'ch' }) }
    else for (const b of R() < .5 ? [.5, 1, 2.5, 3] : [0, 1.5, 3]) { const c = this.voicing(ch, 70); c.concat(nearPc(c[0] + 12, ch.pcs)).forEach(m => out.push({ b, m, d: .3, v: dyn * (b % 1 ? .7 : .95), i: 'p', r: 'ch' })) }
    if (k % 4 === 0) out.push({ b: 0, m: 60, d: 1, v: .5 * gust, i: 'bd', r: 'dr' }); if (k === 7) for (let b = 2; b < 4; b += 1 / 6) out.push({ b, m: 60, d: .2, v: .1 + (b - 2) * .12, i: 'bd', r: 'dr' })
    bar.ch = ch; bar.rit = k === 7 ? .1 : 0; return bar
  }
  march(M, out, n, v, bar) {
    const R = this.R, k = n % 16, T = this.tune(MARCH[k]), dyn = v * (k < 8 ? 1 : .86); this.left(out, 'march', T.ch, 4, dyn, k)
    const oct = n % 32 > 15 ? 0 : -12; this.sing(out, T.notes, dyn * 1.1, { ch: T.ch, st: M.st, dress: .15, oct }); T.notes.forEach(x => out.push({ b: x.b, m: x.m + oct + 12, d: x.d * M.st, v: dyn * .7, i: 'p', r: 'mel' }))
    if (R() < .09) { const x = this.pick(T.notes); if (x) out.push({ b: x.b, m: x.m + oct + 1, d: x.d * .5, v: dyn * .8, i: 'p', r: 'mel' }) }   // the mayor is always a little wrong
    const D = (b, g) => out.push({ b, m: 60, d: .2, v: g, i: 'snare', r: 'dr' }); for (const [b, g] of [[0, .2], [1, .3], [1.5, .13], [1.75, .15], [2, .2], [3, .3], [3.5, .16]]) D(b, g); if (k % 8 === 7) for (let b = 2; b < 4; b += .125) D(b, .08 + (b - 2) * .1)
    out.push({ b: 0, m: 60, d: 1, v: .42, i: 'bd', r: 'dr' }, { b: 2, m: 60, d: 1, v: .3, i: 'bd', r: 'dr' }); if (k % 8 === 0) out.push({ b: 0, m: 60, d: 1, v: .3, i: 'cym', r: 'dr' })
    bar.ch = T.ch; return bar
  }
  night(M, out, n, v, bar) {
    const R = this.R; if (!this.queue.length) { this.pass++; this.at = 0; this.who = this.pass % 2 ? 'v' : 'p'; this.prog = this.pick(M.prog).split(' '); this.queue = this.who === 'v' ? WALTZ.min.A.slice() : Array(8).fill(0) }
    const k = this.at++, q = this.queue.shift(), arc = .8 + .3 * Math.sin(Math.PI * (k % 8 + 1) / 9)
    if (q) { const T = this.tune(q); bar.ch = T.ch; this.left(out, 'arp', T.ch, 3, v * arc * .85, k); this.sing(out, T.notes, .4 * arc, { ch: T.ch, i: 'v' }); if (k % 4 === 3) { const h = walk(86, 0, T.ch.pcs); out.push({ b: 1.5, m: nearPc(h, T.ch.pcs), d: 2, v: v * .55, i: 'p', r: 'mel' }, { b: 2, m: nearPc(h - 4, T.ch.pcs), d: 2, v: v * .45, i: 'p', r: 'mel' }) } }
    else { const ch = chord(this.prog[k], this.key), pcs = ladder(this.key, ch); bar.ch = ch; this.left(out, 'arp', ch, 3, v * arc, k); let b = 0; const m0 = nearPc(Math.round(lerp(this.last, 77, .5)), ch.pcs); const c = this.pick(M.cells).split(' ').map(Number); if (R() < .85) c.forEach((d, i) => { const m = i ? walk(m0, this.pick([-1, 1, 2, -2]), i % 2 ? pcs : ch.pcs) : m0; out.push({ b, m, d: d + .6, v: v * arc * 1.1, i: 'p', r: 'mel' }); this.last = m; b += d }) }
    this.pad(out, bar.ch, 3, M.organ * .5 * arc); bar.rit = k % 8 === 7 ? .22 : 0; bar.pos = (k % 8) / 8; return bar
  }
  lull(M, out, n, v, bar) {
    if (!this.queue.length) { this.pass++; this.at = 0; this.queue = this.pass % 2 ? LULL.slice() : WALTZ.maj.A.slice() }
    const k = this.at++, T = this.tune(this.queue.shift(), 0), arc = .85 + .22 * Math.sin(Math.PI * (k % 8 + 1) / 9); bar.ch = T.ch; this.left(out, 'rock', T.ch, 3, v * arc * .8, k)
    this.sing(out, T.notes, v * arc * 1.15, { ch: T.ch, dress: this.pass > 2 ? .4 : .05 }); if (this.pass > 1) T.notes.forEach(x => x.b === 0 && out.push({ b: 0, m: Math.min(90, x.m + 12), d: x.d, v: v * .45, i: 'p', r: 'mel' }))
    bar.rit = k % 8 === 7 ? .25 : 0; bar.pos = (k % 8) / 8; return bar
  }
  hurry(M, out, n, v, bar) {
    const R = this.R, k = n % 8, t = this.tens; if (!k) { this.prog = this.pick(M.prog).split(' '); if (n && this.shift < 4) { this.shift++; this.key = { t: M.key[0] + this.shift, mode: 'min' } } }
    const ch = chord(this.prog[k], this.key); bar.ch = ch; this.left(out, 'gallop', ch, 4, v * .9, k)
    if (k === 3 || k === 7) { out.off = 0; this.runTo(out, 86, 60, k === 7 ? 4 : 2, v * .85, this.key, 4, k === 7); if (k === 3) this.voicing(ch, 74).forEach(m => [2, 2.5, 3].forEach(b => out.push({ b, m, d: .25, v, i: 'p', r: 'ch' }))) }
    else if (k % 4 === 2) { const f = line(this.key, '2:.5 2:.5 1:.5 1:.5 0:.5 0:.5 -1#:.5 1:.5'); this.sing(out, f, v * 1.05, { ch, st: .7 }); f.forEach(x => out.push({ b: x.b, m: x.m - 12, d: .3, v: v * .6, i: 'p', r: 'mel' })) }
    else { const a = [], m0 = nearPc(k % 4 ? 78 : 74, ch.pcs); for (const s of [0, 1, 2, 1]) a.push(walk(m0, s, ch.pcs)); const nb = walk(m0, 1, ladder(this.key, ch)), pat = R() < .5 ? [a[0], nb, a[0], a[1], a[2], a[1], a[0], a[1]] : [a[2], a[1], a[0], a[1], a[2], a[3], a[2], a[0]]; for (let j = 0; j < 16; j++) out.push({ b: j / 4, m: pat[j % 8], d: .24, v: v * (j % 4 ? .7 : 1), i: 'p', r: 'mel' }) }
    // the more it burns, the less he finds the keys
    if (t > .25) {
      const a = (t - .25) / .75
      for (let j = out.length - 1; j >= 0; j--) { const x = out[j]; if (R() < a * .3) out.splice(j, 1); else if (R() < a * .22) x.m += R() < .5 ? 1 : -1; else x.b += (R() - .5) * a * .14 }
      if (R() < a * .55) { const b = R() * 3 | 0; for (let m = 0; m < 5; m++) out.push({ b, m: 34 + m, d: 1.4, v: v * (.4 + .4 * a), i: 'p', r: 'lh' }) }   // a fist
      if (R() < a * .45) { const cut = 1.5 + (R() * 3 | 0) * .5; for (let j = out.length - 1; j >= 0; j--) if (out[j].b >= cut) out.splice(j, 1); if (R() < .5) bar.beats = 3 }   // he stops, listens, goes on
      bar.lurch = (R() - .5) * a * .34
    }
    out.push({ b: 0, m: 60, d: 1, v: .28, i: 'bd', r: 'dr' }); return bar
  }
  elegy(M, out, n, v, bar) {   // he remembers the waltz of the overture, with one finger. The first time it is all there, later notes are missing
    const R = this.R; if (!this.queue.length) { this.queue = WALTZ.min.A.slice(); this.pass++; this.at = 0 }
    const k = this.at++, T = this.tune(this.queue.shift()), ch = T.ch, whole = this.pass === 1, arc = .88 + .2 * Math.sin(Math.PI * (k % 8 + 1) / 9); bar.ch = ch
    T.notes.forEach((x, j) => { if (!whole && j && R() < .3) return; out.push({ b: x.b, m: x.m, d: 3.4 - x.b, v: v * arc * (j ? .8 : 1), i: 'p', r: 'mel' }) })
    if (k % 2 === 0) out.push({ b: 0, m: inRange(ch.bass, 38), d: 6, v: v * .62, i: 'p', r: 'lh' })
    else { out.push({ b: 1, m: inRange(ch.pcs[1], 55), d: 2.4, v: v * .42, i: 'p', r: 'ch' }); if (k % 4 === 1) out.push({ b: 2, m: inRange(ch.fifth, 55), d: 1.5, v: v * .38, i: 'p', r: 'ch' }) }
    bar.pos = (k % 8) / 8; bar.rit = k % 8 === 7 ? .3 : k % 4 === 3 ? .16 : .04; return bar
  }
  rag(M, out, n, v, bar) {
    const R = this.R; if (n < 2) { const f = n ? '4 r 4 r' : '7:.5 5:.5 4:.5 5:.5 3:.5 4:.5 2:.5 1:.5'; const q = line(this.key, f); bar.ch = chord(n ? '7D' : '0M', this.key); q.forEach(x => [0, -12, -24].forEach(o => out.push({ b: x.b, m: x.m + o, d: .45, v: v * (o ? .75 : 1), i: 'p', r: 'mel' }))); return bar }
    if (!this.queue.length) { this.sec = M.plan[this.pass++ % 3]; this.queue = WALTZ.maj[this.sec].slice(); this.at = 0 }
    const k = this.at++, T = this.tune(this.queue.shift()), ch = T.ch, N = T.notes, c = m => walk(m, R() < .5 ? 1 : -1, ch.pcs), pat = this.pick([[0, 1, 3, 4, 6], [0, .5, 1.5, 2, 3], [.5, 1, 1.5, 2.5, 3, 3.5], [0, 1.5, 2, 2.5, 3.5]].map(p => p.some(x => x > 3.5) ? p.map(x => x / 2) : p))
    this.left(out, 'stride', ch, 4, v * .95, k); if (k % 4 === 3) { const lo = inRange(ch.bass, 34);[[2, lo], [3, lo + 2 > 45 ? lo - 1 : lo + 2]].forEach(([b, m]) => out.push({ b, m, d: .7, v: v * .5, i: 'p', r: 'lh' })) }
    const seq = N.length >= 3 ? [N[0].m, N[0].m, N[1].m, c(N[1].m), N[2].m, N[2].m] : N.length === 2 ? [N[0].m, c(N[0].m), N[0].m, c(N[1].m), N[1].m, N[1].m] : [N[0]?.m ?? 74, c(N[0]?.m ?? 74), N[0]?.m ?? 74]
    seq[1] = c(seq[0]); const oct = this.pass % 3 === 0 ? 12 : 0
    pat.forEach((b, i) => { if (i >= seq.length) return; const nx = pat[i + 1] ?? 4, d = Math.min(1, nx - b) * .85, m = clamp(seq[i] + oct, 55, 90); out.push({ b, m, d, v: v * (b % 1 ? 1.08 : .95), i: 'p', r: 'mel' }); if (i % 2 === 0) out.push({ b, m: m - 12, d, v: v * .6, i: 'p', r: 'mel' }); else { let u = m - 3; while (!ch.pcs.includes(mod(u, 12))) u--; out.push({ b, m: u, d, v: v * .6, i: 'p', r: 'ch' }) } })
    for (const b of [1, 3]) out.push({ b, m: 60, d: .2, v: .1, i: 'wood', r: 'dr' }); if (k % 8 === 7) out.push({ b: 3, m: 60, d: 1, v: .2, i: 'cym', r: 'dr' })
    bar.ch = ch; return bar
  }
  // ---------- the second half
  // white: there is hardly anything yet. One high note, much room, now and then nothing at all
  white(M, out, n, v, bar) {
    const R = this.R, k = n % 8, open = [0, 2, 4, 7, 9].map(x => mod(this.key.t + x, 12)); bar.ch = chord('0M', this.key); if (k === 3 || k === 7 || (n && !this.hush && R() < .25)) { this.hush = 1; return bar }
    this.hush = 0; let m = walk(nearPc(84, open), this.pick([-3, -2, -1, 1, 1, 2]), open); if (m === this.last) m = walk(m, m > 84 ? -1 : 1, open); if (m > 89) m = walk(m, -2, open); this.last = m; const b = this.pick([.5, 1, 1.5])
    out.push({ b, m, d: 5, v: v * (.85 + .3 * R()), i: 'p', r: 'mel' }); if (R() < .3) out.push({ b: b + this.pick([1, 1.5]), m: walk(m, this.pick([-2, -1]), open), d: 4, v: v * .6, i: 'p', r: 'mel' })
    if (k === 5) out.push({ b: 0, m: this.key.t - 12, d: 6, v: v * .5, i: 'p', r: 'lh' }); return bar
  }
  // dark: he cannot see the keys, so he reaches into the piano and plucks. Low voices, small steps, and once in eight bars somebody stands on somebody's foot
  dark(M, out, n, v, bar) {
    const R = this.R, k = n % 8, K = (m, b, d, x) => out.push({ b, m: clamp(m, 33, 72), d, v: v * x, i: 'k', r: m > 53 ? 'mel' : 'lh' })
    if (k === 7) { bar.ch = chord('7D', this.key); const x = this.key.t - 24; K(x, 0, .5, 1.1); K(x + 1, .06, .4, 1); if (R() < .6) { K(x + 18, 1.5, .2, .7); K(x + 19, 1.75, .3, .85) } return bar }   // the foot
    if (n % 24 === 16 || n % 24 === 17) { const T = line({ t: this.key.t, mode: 'min' }, n % 24 === 16 ? '4:1.4 7:.6 5:1.4 4:.6' : '2:1.4 4:.6 7:1'); bar.ch = chord('0m', this.key); T.forEach(x => K(x.m - 36, x.b, .5, 1)); if (n % 24 === 17) K(this.key.t, 3, .3, .6); return bar }   // Tilly, on tiptoe
    const [sh, c] = DARK.way[k], str = (k % 2 ? DARK.say : DARK.ask); let i = R() * str.length | 0; if (i === this.said?.[k % 2]) i = (i + 1) % str.length; (this.said ||= [])[k % 2] = i
    bar.ch = chord(c, this.key); for (const x of line(this.key, str[i].replace(/(^| )(-?\d+)/g, (_, a, d) => a + (+d + (k % 2 ? 0 : sh))))) K(k % 2 && !bar.ch.pcs.includes(mod(x.m, 12)) && x.d >= 1 ? nearPc(x.m - 24, bar.ch.pcs) : x.m - (k % 2 ? 24 : 36), x.b + (x.b % 1 ? .06 : 0), Math.min(.6, x.d * .6), (k % 2 ? .72 : .95) * (x.b % 1 ? .8 : 1))
    if (!(k % 2) && R() < .35) K(inRange(bar.ch.fifth, 36), 3.5, .3, .55); if (R() < .25) out.push({ b: this.pick([2, 3]), m: 60, d: .2, v: .07, i: 'wood', r: 'dr' }); return bar
  }
  // search: one bar is one beat of the heart, so that it follows the danger at once. Lub with the flat hand on the low strings, dub a little higher and softer
  search(M, out, n, v, bar) {
    const R = this.R, t = this.tens, a = clamp((t - .35) / .65), k = this.key.t, h = .34 + .5 * t, P = (b, m, d, x, r = 'lh') => out.push({ b, m, d, v: x, i: 'p', r }); bar.ch = chord('0m', this.key)
    if (t > .6) this.fear = 1; else if (this.fear && t < .3) { this.fear = 0; this.climb = 0; this.at = 0; bar.beats = 3.4; P(1.1, k + 7, 1.8, .24, 'mel'); P(1.1, k - 2, 1.8, .2, 'ch'); P(1.75, k + 5, 1.6, .2, 'mel'); return bar }   // he looks the other way: the heart leaves out one beat
    const dub = lerp(.5, .84, t); out.push({ b: 0, m: 60, d: .3, v: h, i: 'heart', r: 'dr' }, { b: dub, m: 63, d: .3, v: h * .62, i: 'heart', r: 'dr' }); P(0, k - 24, .2, h * .82); P(dub, k - 29, .16, h * .5); if (t > .55) P(0, k - 23, .16, h * .5)
    if (a > 0) { this.climb = t > .5 ? Math.min((this.climb || 0) + .25, 5) : Math.max(0, (this.climb || 0) - 1); const top = k + 7 + Math.floor(this.climb); for (let b = 0, j = 0; b < 1.99; b += .25, j++) P(b, top + j % 2, .3, (.07 + .2 * a) * (.75 + .25 * Math.sin(b / 2 * Math.PI)), 'trem') }
    else if (n % 4 === 2) { const s = [-3, 0, 1, 2, 1, 0, -2, 0, -3], i = this.at = ((this.at ?? -1) + 1) % s.length; P(.5, deg(this.key, s[i]) - 12, 2.6, .27, 'mel'); if (i % 3 === 2) P(.5, deg(this.key, s[i] - 2) - 12, 2.6, .17, 'ch') }   // the waltz, one note at a time, because he listens for steps
    return bar
  }
  // table: the other side of the waltz. The tune lies in the left hand, the chords hang above it, and the clock on his wall takes no part
  table(M, out, n, v, bar) {
    if (!this.queue.length) { const up = [0, 2, 4].flatMap(s => ['4:2 7|0m', '5:2 4|5m', '2:2 4|8M', '7:3|0m'].map(x => [x, s, -24])), W = WALTZ.min.A.map(x => [x, 0, -12]); this.queue = this.pass++ % 2 ? [...W, 0] : [...W.slice(0, 8), ...up, 0, ...W.slice(8), 0]; this.at = 0 }
    const k = this.at++, q = this.queue.shift(); for (let b = 0; b < 3; b++) out.push({ b, m: (n * 3 + b) % 2 ? 57 : 60, d: .2, v: .11, i: 'clock', r: 'dr' })
    if (!q) { this.key = { t: M.key[0], mode: 'min' }; bar.ch = chord('0m', this.key); if (this.queue.length) out.push({ b: 0, m: this.key.t - 17, d: 2.4, v: v * .5, i: 'p', r: 'lh' }); return bar }   // only the clock
    this.key = { t: M.key[0] + q[1], mode: 'min' }; const T = this.tune(q[0]), ch = T.ch, arc = .86 + .22 * Math.sin(Math.PI * (k % 8 + 1) / 9); bar.ch = ch; this.sing(out, T.notes, v * arc * 1.15, { ch, oct: q[2] }); for (const x of out) if (x.r === 'mel') x.r = 'lh'
    const c = this.voicing(ch, 75); for (const b of [1, 2]) if (b === 1 || k % 4 !== 3) c.forEach((m, i) => out.push({ b: b + i * .02, m, d: .3, v: v * (b === 1 ? .46 : .36), i: 'p', r: 'mel' })); if (k % 2 === 0) out.push({ b: 0, m: inRange(ch.bass, 34), d: 1.6, v: v * .5, i: 'p', r: 'lh' }); return bar
  }
  // backwards: the lullaby from its last note to its first. Every tone swells and ends where the hammer fell
  backwards(M, out, n, v, bar) {
    const k = n % 16, T = this.tune(LULL[(30 - k) % 16]), ch = T.ch, arc = .86 + .22 * Math.sin(Math.PI * (k % 8 + 1) / 9), left = [], back = (x, d, g) => out.push({ b: 3 - x.b - d, m: x.m, d, v: g, i: 'b', r: x.r || 'mel' })
    this.left(left, 'rock', ch, 3, v * arc * .85, k); for (const x of left) back(x, Math.min(1, 3 - x.b), x.v); for (const x of T.notes) back(x, Math.min(x.d, 3 - x.b), v * arc * 1.2); bar.ch = ch; bar.pos = (k % 8) / 8; bar.rit = k % 8 === 7 ? .16 : 0; return bar
  }
  // spring: her tune an octave lower, because she has grown, over chords that go somewhere. The second voice is the old hand: first only one long note in a bar, late and shaking,
  // the second time his whole waltz
  spring(M, out, n, v, bar) {
    const R = this.R; if (!this.queue.length) { const s = this.pass++ % 3; this.sec = s === 1 ? 'B' : 'A'; this.whole = this.pass > 2; this.queue = s === 1 ? WALTZ.maj.B.map(x => [x]) : TILLY.map((x, i) => [x.split('|')[0] + '|' + (s === 2 && i > 13 ? '0M' : GROWN[i]), HIS[i]]); this.at = 0 }
    const k = this.at++, [a, his] = this.queue.shift(), T = this.tune(a), ch = T.ch, arc = .82 + .28 * Math.sin(Math.PI * (k % 8 + 1) / 9), dyn = v * arc * (this.sec === 'B' ? 1.12 : this.whole ? 1.1 : 1); bar.ch = ch
    this.left(out, 'arp', ch, 3, dyn * .74, k); this.sing(out, T.notes, dyn * 1.2, { ch, dress: this.whole ? .28 : .08, oct: this.sec === 'B' ? 0 : -12 }); if (this.sec === 'B') this.under(out, T.notes, ch, dyn)
    if (this.whole && this.sec === 'A' && k > 7) T.notes.forEach(x => out.push({ b: x.b, m: x.m, d: x.d, v: dyn * .5, i: 'p', r: 'mel' }))
    if (his) for (const x of this.tune(his).notes) { if (!this.whole && x.b) continue; const m = nearPc(x.m - 24, ch.pcs), late = this.whole ? .03 : .1 + R() * .08, d = this.whole ? x.d : 2.7; if (!this.whole && k < 12 && R() < .45) out.push({ b: x.b + late, m, d: .16, v: dyn * .5, i: 'p', r: 'old' }, { b: x.b + late + .2, m, d: d - .3, v: dyn * .9, i: 'p', r: 'old' }); else out.push({ b: x.b + late, m, d, v: dyn * .95, i: 'p', r: 'old' }) }
    bar.pos = (k % 8) / 8; bar.rit = k % 8 === 7 ? .2 : k % 8 === 3 ? .07 : 0; return bar
  }
  // together: four hands at one piano, her tune in both of hers and his bass under it, and above it the violin with his waltz. Both tunes complete, at the same time
  together(M, out, n, v, bar) {
    if (!this.queue.length) { const p = this.pass++, B = p > 0 && p % 3 === 2; this.no = p; this.sec = B ? 'B' : 'A'; this.queue = B ? WALTZ.maj.B.map(x => [x, x]) : TILLY.map((x, i) => [x, HIS[i]]); this.at = 0 }
    const k = this.at++, p = this.no, B = this.sec === 'B', [a, his] = this.queue.shift(), T = this.tune(a), ch = T.ch, arc = .82 + .28 * Math.sin(Math.PI * (k % 8 + 1) / 9), big = p > 2, dyn = v * arc * (p === 0 ? .78 : B ? .9 : big ? 1.14 : 1), P = (b, m, d, x, r = 'lh') => out.push({ b, m, d, v: dyn * x, i: 'p', r }); bar.ch = ch
    const lo = inRange(ch.bass, 31); P(0, lo, 3, .85); if (big) P(0, lo + 12, 2.6, .5); P(1, inRange(ch.fifth, lo + 10), 1.9, .46); P(2, inRange(ch.pcs[1], lo + 14), .95, .42)   // he
    this.sing(out, T.notes, dyn * 1.15, { ch, oct: -24, dress: big ? .2 : 0 }); if (!B) T.notes.forEach(x => P(x.b, x.m - 36, x.d, .78)); else this.under(out, T.notes, ch, dyn, -24, true); if (big && !B) T.notes.forEach(x => P(x.b, x.m - 12, x.d, .62, 'mel'))   // she
    if (p || k > 7) { const V = this.tune(his).notes, g = p === 0 ? .34 : B ? .56 : big ? .56 : .48; for (const x of V) out.push({ b: x.b, m: x.m - (B ? 12 : 0), d: x.d * 1.01, v: g * arc, i: 'v', r: 'mel' }); if (big) for (const x of V) if (x.d >= 1) out.push({ b: x.b, m: walk(x.m - (B ? 12 : 0), x.b ? -1 : -2, ch.pcs), d: x.d, v: .26 * arc, i: 'v2', r: 'mel' }) }
    if (M.organ && p && (big || k > 7)) this.pad(out, ch, 3, M.organ * dyn * (big ? 1 : .7)); if (k % 8 === 0 && p) out.push({ b: 0, m: 60, d: 1, v: .09, i: 'tri', r: 'dr' }); if (big && k === 0) out.push({ b: 0, m: 60, d: 1, v: .2, i: 'cym', r: 'dr' })
    bar.pos = (k % 8) / 8; bar.rit = k % 8 === 7 ? .22 : k === 13 ? .1 : 0; return bar
  }
  // he comes to an end like a musician: a bar over the fifth, the fifth, home
  cadence(k) {
    const M = this.M, key = this.key = { t: M.key[0], mode: this.key.mode }, min = key.mode === 'min', ch = chord([min ? '0m/7' : '0M/7', '7D', min ? '0m' : '0M'][k], key), out = [], v = Math.max(.3, M.v) * (1 - k * .08), P = (b, m, d, x) => out.push({ b, m, d, v: v * x, i: 'p', r: 'ch' }), mel = [[4, 2], [3, 1], [0]][k]
    P(0, inRange(ch.bass, 34), 6, .85); if (k < 2) { this.voicing(ch, 59).forEach(m => P(1, m, 2, .5)); mel.forEach((d, i) => P(i * 2, deg(key, d) - (key.t > 64 ? 12 : 0), 2, 1 - i * .15)) } else { [...this.voicing(ch, 58), nearPc(72, [mod(key.t, 12)])].forEach((m, i) => P(.12 + i * .13, m, 8, .72)); }
    return { beats: k < 2 ? 3 : 6, notes: out, rit: [.1, .3, 0][k], ch, pos: 0 }
  }
}

// ------------------------------------------------------------------ the engine
const AHEAD = .2, LOOK = .34
export const MOOD_NAMES = Object.keys(MOODS), EVENT_NAMES = 'notice grab drop land thunder cannon bell whistle bark howl flap hop gasp laugh applause boo cough jam tear sizzle cool start stop splash step pop curtain gong kite save moon card creak goodbye snap snip paperfall stamp calm patch drawer label peg piece gate doorhall umbrella eye scissorsup letterfall ageing sign prick wipe scissorsdown'.split(' '), LOOP_NAMES = Object.keys(LOOPS), THEME_NAMES = Object.keys(CARD), TUNE_NAMES = Object.keys(TUNES)

const NEW = new Set('snip paperfall stamp calm patch drawer label peg piece gate doorhall umbrella eye scissorsup letterfall ageing sign prick wipe scissorsdown'.split(' '))

export class Sound {
  constructor({ ctx = null, seed = (Date.now() % 1e6) + 1 } = {}) {
    this.ctx = ctx; this.given = !!ctx; this.R = rnd(seed); this.man = new Pianist(seed + 7)
    this.ready = false; this.muted = false; this.volume = 1; this.tens = 0; this.q = []; this.beatAt = []; this.live = new Set(); this.nextBar = 0; this.wantLoop = {}; this.loops = {}; this.wish = null; this.closing = -1; this.spb = .5; this.motifEnd = 0; this.recent = {}; this.played = 0
  }
  start() {
    if (this.job) { if (!this.given && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return this.job }
    return this.job = this._start()
  }
  async _start() {
    const C = typeof AudioContext !== 'undefined' ? AudioContext : typeof webkitAudioContext !== 'undefined' ? webkitAudioContext : null
    if (!this.ctx) { if (!C) return; try { this.ctx = new C({ latencyHint: 'interactive' }); this.ctx.resume().catch(() => {}) } catch { return } }
    this._graph(); await buildPiano()
    if (this.given) await buildRest(); else buildRest().then(async () => { for (const i of [0, 1]) { await breathe(); farIR(i, this.ctx.sampleRate) } })
    this.ready = true; this.nextBar = this.ctx.currentTime + .08
    if (this.wish) { const [n, f] = this.wish; this.wish = null; this.mood(n, f) }
    for (const k in this.wantLoop) this.loop(k, this.wantLoop[k])
    if (!this.given) this.timer = setInterval(() => this.pump(), 45)
    if (!this.given && typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { document.hidden ? this.suspend() : this.resume() })   // a hidden page has no pianist
  }
  _graph() {
    const c = this.ctx, G = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g }, F = (type, f, q, db) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (db) b.gain.value = db; return b }
    // master: rumble filter, limiter, then a ceiling that cannot be crossed
    const ceil = c.createWaveShaper(), N = 8193, cv = new Float32Array(N), top = .86, knee = .62
    for (let i = 0; i < N; i++) { const x = (i / (N - 1) * 2 - 1) * 1.6, a = Math.abs(x); cv[i] = Math.sign(x) * (a < knee ? a : knee + (top - knee) * Math.tanh((a - knee) / (top - knee))) }
    ceil.curve = cv; ceil.connect(c.destination); const pre = G(1 / 1.6, ceil)
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 5; lim.ratio.value = 14; lim.attack.value = .003; lim.release.value = .16; lim.connect(pre)
    const hp = F('highpass', 48, .7); hp.connect(lim); this.master = G(this.muted ? 0 : this.volume ** 1.5, hp); this.analyser = c.createAnalyser(); this.analyser.fftSize = 2048; ceil.connect(this.analyser)
    // the hall
    const con = c.createConvolver(); con.normalize = true; con.buffer = hallIR(c); const wetHp = F('highpass', 190, .6); this.hall = G(1, wetHp); wetHp.connect(con); con.connect(G(1.15, this.master))
    this.duck = G(1, this.master); this.music = G(1, this.duck); this.say = G(.9, this.master)   // say: what he plays to the picture. It never ducks and does not follow the level of the mood
    this.foley = G(1, this.master); this.air = G(1, this.master)
    // piano stands left below the screen, five places from bass to treble
    this.pianoBus = G(.62); const warm = F('peaking', 380, .8, 1.5), felt = F('highshelf', 3600, .7, -2.5); this.pianoBus.connect(warm); warm.connect(felt); felt.connect(this.music); felt.connect(G(.3, this.hall))
    { const p = c.createStereoPanner(), a = F('peaking', 380, .8, 1.5), b = F('highshelf', 3600, .7, -2.5), g = G(.62, p); this.sayBus = g; p.pan.value = -.25; p.connect(a); a.connect(b); b.connect(this.say); this.say.connect(G(.3, this.hall)) }
    this.place = [-.5, -.38, -.24, -.1, .05].map(p => { const s = c.createStereoPanner(); s.pan.value = p; s.connect(this.pianoBus); return s })
    this.felt = felt; this.farPiano = G(0)   // the way into the big room, see _space
    // violin body
    let n = this.vioBus = G(1); for (const f of [F('highpass', 210, .8), F('peaking', 285, 3, 5), F('peaking', 470, 3, 5), F('peaking', 760, 2, -3), F('peaking', 1180, 2.5, 3), F('peaking', 2700, 1.2, 6), F('lowpass', 4500, .6)]) { n.connect(f); n = f } const vp = c.createStereoPanner(); vp.pan.value = .22; n.connect(vp); vp.connect(this.music); vp.connect(G(.5, this.hall))
    // organ chamber
    this.orgBus = G(1); const ol = F('lowpass', 3400, .6), oh = F('highpass', 130, .7), op = c.createStereoPanner(); op.pan.value = .35; this.orgBus.connect(ol); ol.connect(oh); oh.connect(op); op.connect(this.music); op.connect(G(.55, this.hall))
    this.drumBus = G(.8, this.music); this.drumBus.connect(G(.3, this.hall))
    const wave = a => { const im = new Float32Array(a.length + 1); a.forEach((x, i) => im[i + 1] = x); return c.createPeriodicWave(new Float32Array(im.length), im) }
    const saw = []; for (let i = 1; i <= 22; i++) saw.push((i % 2 ? 1 : .86) / i ** .92 * (i === 1 ? .8 : 1)); this.wVio = wave(saw); this.wFlute = wave([1, .22, .1, .035, .02, .01]); this.wReed = wave([.7, .5, .55, .35, .3, .2, .16, .1, .08, .05]); this.wHum = wave([.5, 1, .55, .4, .22, .16, .08, .05])
    const nb = c.createBuffer(1, SR * 3, SR); { const R = rnd(5), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1 } this.noiseBuf = nb
    const wb = c.createBuffer(1, SR * 5, SR); { const R = rnd(6), d = wb.getChannelData(0), g = drift(R, 7), h = drift(R, 2.3); for (let i = 0; i < d.length; i++) d[i] = (g() * .5 + h() * .7) * Math.min(1, Math.min(i, d.length - i) / 4000) } this.wobBuf = wb
    this.wob = null; this.wobUsers = 0
  }
  // the big empty room of the second half. It is only built when somebody plays into it, so the first half does not pay for it
  _space() {
    if (this.far) return this.far; const c = this.ctx, G = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g }, v = c.createConvolver(), h = c.createBiquadFilter(), b = c.createBuffer(2, farIR(0, c.sampleRate).length, c.sampleRate)
    for (const i of [0, 1]) b.copyToChannel(farIR(i, c.sampleRate), i); v.buffer = b; h.type = 'highpass'; h.frequency.value = 220; this.far = G(1, h); h.connect(v); v.connect(G(1.3, this.duck)); this.farPiano.connect(this.far)
    this.noteBus = G(.62, this.say); this.noteBus.connect(G(.8, this.far)); this.noteBus.connect(G(.25, this.hall)); this.notePan = c.createStereoPanner(); this.notePan.connect(this.noteBus); return this.far
  }
  _wobble() { if (!this.wob) { const s = this.ctx.createBufferSource(); s.buffer = this.wobBuf; s.loop = true; s.start(); this.wob = s } return this.wob }
  _voice(nodes, last, end) { const v = { nodes, end }; this.live.add(v); last.onended = () => { for (const n of nodes) try { n.disconnect() } catch {} this.live.delete(v) }; return v }

  // ---- instruments
  _piano(m, t, d, v, say, bus) {
    m = Math.round(clamp(m, 31, 90)); v = clamp(v, .02, 1); let k = 0, best = 99; for (const p of PITCH) if (Math.abs(p - m) < best) { best = Math.abs(p - m); k = p }
    const c = this.ctx, loud = v > .47, b = BANK.piano[k + (loud ? 'f' : 'p')]; if (!b) return
    if (this.live.size > (say ? 130 : 90)) return
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = 2 ** ((m - k) / 12)
    const a = (loud ? .16 + 1.02 * (v - .47) ** 1.1 + .2 : .05 + .72 * v ** 1.35 + .02) * (m > 80 ? .8 : 1), rel = m > 84 ? .16 : lerp(.11, .045, clamp((m - 33) / 45)), off = t + Math.max(.05, d)
    g.gain.setValueAtTime(a, t); g.gain.setTargetAtTime(0, off, rel); s.connect(g); g.connect(bus || (say ? this.sayBus : this.place[clamp(Math.floor((m - 31) / 12), 0, 4)])); s.start(t); s.stop(off + rel * 9); const vo = this._voice([s, g], s, off); vo.g = g; vo.t0 = t
  }
  // plucked with the finger
  _pluck(m, t, d, v) {
    m = Math.round(clamp(m, 31, 74)); let k = PLUCKED[0]; for (const p of PLUCKED) if (Math.abs(p - m) < Math.abs(k - m)) k = p; if (this.live.size > 90) return
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), off = t + Math.max(.12, d), a = .16 + 1.1 * clamp(v) ** 1.3; s.buffer = getPluck(k); s.playbackRate.value = 2 ** ((m - k) / 12)
    g.gain.setValueAtTime(a, t); g.gain.setTargetAtTime(0, off, .055); s.connect(g); g.connect(this.place[clamp(Math.floor((m - 26) / 10), 0, 4)]); s.start(t); s.stop(off + .5); const vo = this._voice([s, g], s, off); vo.g = g; vo.t0 = t
  }
  // the film runs backwards, so the tone comes out of nothing, grows, and stops at the hammer
  _back(m, t, d, v, bus) {
    m = Math.round(clamp(m, 31, 90)); let k = PITCH[0]; for (const p of PITCH) if (Math.abs(p - m) < Math.abs(k - m)) k = p; if (!BANK.piano[k + 'p'] || this.live.size > 90) return
    const c = this.ctx, b = getBack(k), rate = 2 ** ((m - k) / 12), L = Math.min(Math.max(.25, d), b.duration / rate - .01), s = c.createBufferSource(), g = c.createGain(), a = (.09 + 1.15 * clamp(v) ** 1.25) * (m > 80 ? .8 : 1)
    s.buffer = b; s.playbackRate.value = rate; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + L * .72); s.connect(g); g.connect(bus || this.place[clamp(Math.floor((m - 31) / 12), 0, 4)]); s.start(t, b.duration - L * rate); const vo = this._voice([s, g], s, t + L); vo.g = g; vo.t0 = t
  }
  _violin(m, t, d, v, from) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(), f = hz(m), wg = c.createGain(), ns = c.createBufferSource(), nf = c.createBiquadFilter(), ng = c.createGain()
    o.setPeriodicWave(this.wVio); const a = clamp(v) * .15, at = Math.min(.11, d * .35), end = t + d + .16
    if (from && Math.abs(from - m) < 13 && from !== m) { o.frequency.setValueAtTime(hz(from + (m - from) * .35), t); o.frequency.exponentialRampToValueAtTime(f, t + .085) } else { o.frequency.setValueAtTime(f * .985, t); o.frequency.exponentialRampToValueAtTime(f, t + .06) }
    l.frequency.value = 5.3 + this.R() * .8; lg.gain.setValueAtTime(0, t); lg.gain.setValueAtTime(0, t + Math.min(.14, d * .3)); lg.gain.linearRampToValueAtTime(d > .4 ? 21 : 8, t + Math.min(.6, d * .8)); l.connect(lg); lg.connect(o.detune)
    wg.gain.value = 9; this._wobble().connect(wg); wg.connect(o.detune)
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a * .8, t + at); g.gain.linearRampToValueAtTime(a, t + d * .55); g.gain.setValueAtTime(a, t + d * .8 + .001); g.gain.setTargetAtTime(0, t + d * .93, .05)
    ns.buffer = this.noiseBuf; nf.type = 'bandpass'; nf.frequency.value = 2600; nf.Q.value = .7; ng.gain.setValueAtTime(0, t); ng.gain.linearRampToValueAtTime(a * .2, t + .03); ng.gain.setTargetAtTime(a * .05, t + .05, .08); ng.gain.setTargetAtTime(0, t + d * .9, .04); ns.connect(nf); nf.connect(ng); ng.connect(this.vioBus)
    o.connect(g); g.connect(this.vioBus); o.start(t); l.start(t); ns.start(t, this.R() * 2, end + .1 - t); o.stop(end + .1); l.stop(end + .1); const vo = this._voice([o, g, l, lg, ns, nf, ng, wg], o, end); vo.g = g; vo.n = ng; vo.t0 = t
  }
  _organ(m, t, d, v) {
    const c = this.ctx, o = c.createOscillator(), p = c.createOscillator(), g = c.createGain(), pg = c.createGain(), wg = c.createGain(), a = clamp(v) * .1, end = t + d + .3
    o.setPeriodicWave(this.wFlute); p.setPeriodicWave(this.wReed); o.frequency.value = hz(m); p.frequency.value = hz(m); p.detune.value = 7; pg.gain.value = .3
    // tremulant: one slow bellows for every pipe
    const l = c.createOscillator(), lg = c.createGain(), la = c.createGain(); l.frequency.value = 5.9; lg.gain.value = 7; la.gain.value = a * .13; l.connect(lg); lg.connect(o.detune); lg.connect(p.detune); l.connect(la); la.connect(g.gain); wg.gain.value = 1
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + .09); g.gain.setValueAtTime(a, t + Math.max(.1, d)); g.gain.linearRampToValueAtTime(0, t + Math.max(.1, d) + .16); la.gain.setValueAtTime(a * .13, t); la.gain.setValueAtTime(a * .13, t + Math.max(.1, d)); la.gain.linearRampToValueAtTime(0, t + Math.max(.1, d) + .16)
    o.connect(g); p.connect(pg); pg.connect(g); g.connect(wg); wg.connect(this.orgBus); for (const x of [o, p, l]) { x.start(t); x.stop(end) } const vo = this._voice([o, p, g, pg, l, lg, la, wg], o, end); vo.g = wg; vo.t0 = t
  }
  _shot(name, t, g, { rate = 1, pan = 0, bus = this.foley, wet = WET[name] ?? .16, far = 0 } = {}) {
    const set = getFx(name), b = set[(this.recent[name] = ((this.recent[name] ?? -1) + 1 + (set.length > 2 ? this.R() * (set.length - 1) | 0 : 0))) % set.length], c = this.ctx, s = c.createBufferSource(), a = c.createGain(), p = c.createStereoPanner(), w = c.createGain()
    s.buffer = b; s.playbackRate.value = rate; a.gain.value = g; p.pan.value = clamp(pan, -1, 1) * .8; w.gain.value = wet; s.connect(a); a.connect(p); p.connect(bus); p.connect(w); w.connect(this.hall); s.start(t); const all = [s, a, p, w]; if (far) { const z = c.createGain(); z.gain.value = far; p.connect(z); z.connect(this._space()); all.push(z) } return this._voice(all, s, t + b.duration / rate)
  }

  // ---- the clockwork
  pump() {
    if (!this.ready) return; const now = this.ctx.currentTime, man = this.man
    if (man.M && this.nextBar < now - .6) { this.q.length = 0; this.nextBar = now + .06 }   // the page slept
    let guard = 0; while ((man.M || this.pend) && this.nextBar < now + LOOK && guard++ < 8) this._bar(now)
    while (this.q.length && this.q[0].t < now + AHEAD) { const n = this.q.shift(); if (n.t > now - .12) this._note(n, Math.max(n.t, now + .002)) }
    if (this.autoNote && now > this.autoNote) this.note('tilly', (this.noteAt?.tilly ?? -1) + 1, { gain: this.autoGain, pan: this.autoPan })   // something stayed and nobody asked for its note
    if (this.farOpen && !this.hadRoom && now > this.farShut) { this.farOpen = false; this.felt.disconnect(this.farPiano) }   // an unused room costs nothing
    this._weather(now)
  }
  _note(n, t) {
    this.played++; const v = n.v
    if (n.i === 'p') this._piano(n.m, t, n.d, v); else if (n.i === 'v') { this._violin(n.m, t, n.d, v, this.vioLast && t - this.vioLast.end < .12 ? this.vioLast.m : 0); this.vioLast = { m: n.m, end: t + n.d } } else if (n.i === 'v2') this._violin(n.m, t, n.d, v, 0); else if (n.i === 'o') this._organ(n.m, t, n.d, v); else if (n.i === 'k') this._pluck(n.m, t, n.d, v); else if (n.i === 'b') this._back(n.m, t, n.d, v)
    else if (n.i === 'heart' || n.i === 'clock') this._shot(n.i, t, v * .9, { bus: this.drumBus, wet: .12, rate: 2 ** ((n.m - 60) / 12) * (1 + (this.R() - .5) * .02), pan: n.i === 'clock' ? -.45 : -.1 }); else this._shot(n.i, t, v * .9, { bus: this.drumBus, wet: 0, rate: 1 + (this.R() - .5) * .05, pan: n.i === 'cym' ? .5 : n.i === 'wood' ? .35 : .45 })
  }
  _bar(now) {
    const man = this.man; let bar
    if (this.pend) { const p = this.pend, from = man.mood; this.pend = null; this.closing = -1; man.set(p); if (!man.M) return; this.vioLast = null; this._level(man.M.vol, .05); if (from !== 'silence' && !this.cut && !man.M.open && !man.M.bare) bar = man.turn(from); this.cut = false }
    if (!man.M) return
    if (this.carry) { if (!bar && this._hang(now)) return; this.carry = null }
    if (this.closing >= 0 && !bar) { if (this.closing > 2) { this.closing = -1; man.set('silence'); this.moodName = 'silence'; return } bar = man.cadence(this.closing++) }
    man.tens = this.tens; bar ||= man.write()
    const M = man.M, R = this.R, T0 = Math.max(this.nextBar, now + .01), beats = bar.beats, t = this.tens
    this.wander = clamp((this.wander || 0) + (R() - .5) * .02, -.02, .02)
    const bpm = M.bpm * (1 + this.wander + M.rub * Math.sin(Math.PI * (bar.pos || 0)) * .8 + .09 * t * (M.push || 1) + (bar.lurch || 0)), spb = 60 / bpm, rit = (bar.rit || 0) * (1 + M.rub * 4)
    const at = b => T0 + spb * (b + rit * b * Math.abs(b) / beats)
    this.spb = spb; this.nextBar = at(beats); this.key = man.key; this.beatAt = this.beatAt.filter(x => x > now - 1); for (let b = 0; b < beats; b++) this.beatAt.push(at(b)); this.barNo = (this.barNo || 0) + 1
    const slur = M.v < .45 ? .022 : .009, waltz = M.m === 3 && (M.lh === 'waltz' || M.lh === 'grand')
    for (const n of bar.notes) {
      if (n.r === 'mel' && n.i === 'p' && at(n.b) < this.motifEnd) continue
      let b = n.b; if (waltz && n.r === 'lh' && Math.floor(b) === 1) b -= .055
      let tt = at(b) + (R() + R() - 1) * (n.i === 'p' ? .007 : .003) + (n.r === 'mel' && n.i === 'p' ? slur : 0), d = Math.max(.05, at(n.b + n.d) - at(n.b)), v = n.v * (1 + (R() - .5) * .16)
      if (M.pedal && n.i === 'p' && n.r !== 'old') d = Math.max(d, this.nextBar - tt + .05)
      const e = { t: Math.max(T0 - .06, tt), m: n.m, d, v, i: n.i, r: n.r }
      if (n.r === 'mel' && n.i === 'p' && R() < M.err * (1 + 2 * t)) { this.q.push({ ...e, m: e.m + (R() < .5 ? 1 : -1), d: .07, v: v * .8 }); e.t += .085 + R() * .04; if (R() < .25) e.v *= .5 }   // wrong key, quickly put right
      this.q.push(e)
    }
    this.q.sort((a, b) => a.t - b.t)
  }
  _level(v, s) { const t = this.ctx.currentTime, room = v && (this.pend ? MOODS[this.pend] : this.man.M)?.room || 0; if (room) { this._space(); if (!this.farOpen) { this.farOpen = true; this.felt.connect(this.farPiano) } } if (room || this.hadRoom) { this.hadRoom = room; this.farPiano.gain.setTargetAtTime(room, t, .05); this.farShut = t + 1 }
    for (const [g, x] of [[this.music.gain, v], [this.say.gain, v ? .9 : 0]]) { g.cancelScheduledValues(t); g.setTargetAtTime(x, t, Math.max(.008, s / 3)) } }
  _damp(rel = .06) {
    const t = this.ctx.currentTime
    for (const v of this.live) for (const n of [v.g, v.n]) if (n) { const a = n.gain; if (v.t0 > t) { a.cancelScheduledValues(0); a.setValueAtTime(0, t) } else { if (a.cancelAndHoldAtTime) a.cancelAndHoldAtTime(t); else a.cancelScheduledValues(t); a.setTargetAtTime(0, t, rel) } }   // a note that has not begun never will
  }

  mood(name, fade = 1) {
    if (!(name in MOODS)) return; if (!this.ready) { this.wish = [name, fade]; return }
    this.moodName = name; this.closing = -1; const now = this.ctx.currentTime, man = this.man; if (man.mood !== name) this.carry = null
    if (name === 'silence') { this.pend = null; man.set('silence'); this.q = this.q.filter(n => n.t < now + Math.min(fade * .6, 1.5)); this._level(0, fade); const id = this.sil = {}; const done = () => { if (this.sil === id && !man.M) { this.q.length = 0; this._damp(.03) } }; this.endAt = now + fade * 1.7 + .05; this.endFn = done; return }
    this.sil = this.endFn = null
    if (!man.M) { this.pend = name; this.q.length = 0; this._damp(.05); this._level(MOODS[name].vol, .02); this.nextBar = now + .05; return }
    if (man.mood === name) { this.pend = null; this._level(MOODS[name].vol, .3); return }
    this.pend = name; this._level(MOODS[name].vol, Math.max(.05, fade))
    if (fade < .25) { this.q.length = 0; this._damp(.035); this.cut = true; this.nextBar = now + .03 }
    else { const lim = now + Math.max(.35, fade), c = this.beatAt.find(x => x > now + .1); if (this.nextBar > lim && c && c < this.nextBar) { this.nextBar = c; this.q = this.q.filter(n => n.t < c - .02) } }
  }
  tension(x) { this.tens = clamp(+x || 0) }
  // one note of a tune, for things that are built one by one: note('tilly', 0), note('tilly', 1), ... Whoever calls it 27 times has heard the whole tune.
  // Also 'lullaby' and 'waltz'. back: the tone runs backwards. low: the bass note that belongs to it sounds with the first note of every bar. Returns the midi number
  note(id, n = 0, { gain = 1, pan = 0, back = false, low = true } = {}) {
    const T = TUNES[id]; if (!T) return null; n = mod(Math.round(+n || 0), T.length); (this.noteAt ||= {})[id] = n; const [p, ch, first] = T[n], key = { t: this.key?.t ?? 65, mode: 'maj' }, sh = 12 * Math.round((74 - deg(key, 4)) / 12), m = deg(key, parseInt(p), p.endsWith('#') ? 1 : p.endsWith('b') ? -1 : 0) + sh
    if (!this.ready) return m; const t = this.ctx.currentTime + .012; this.autoNote = 0; if (!this.man.M) this._pianoAlone(); this._space(); this.noteT = t; const to = this.notePan
    this.notePan.pan.setValueAtTime(clamp(pan, -1, 1) * .5, t)
    if (back) this._back(m, t, 1.1, .32 * gain, to); else { this._piano(m, t, 2.6, .44 * gain, true, to); this._piano(m + 12, t + .014, 2.2, .2 * gain, true, to); if (first && low) this._piano(inRange(chord(ch, key).bass, 41), t + .03, 3.2, .25 * gain, true, to) }
    this.motifEnd = Math.max(this.motifEnd, t + 1.1); return m
  }
  // he brings the piece to an end like a musician, three bars, and is silent then. Returns the seconds until the last chord
  finish() {
    if (!this.ready || !this.man.M || this.pend) { this.mood('silence', .5); return 0 }
    if (this.closing < 0) { this.closing = 0; this.carry = null } return Math.max(0, this.nextBar - this.ctx.currentTime) + 6.9 * 60 / this.man.M.bpm
  }

  // the notes of a calling card, beats from 0
  _card(id, key, v, ins, up = 0) {
    const K = CARD[id], out = [], oct = 12 * (K.oct || 0) + up, add = (b, m, d, vv, i = 'p') => out.push({ b, m, d, v: vv, i })
    const mode = MODE[key.mode].map(x => mod(key.t + x, 12))
    line(key, K.mel).forEach((n, i) => {
      const m = clamp(n.m + oct, 33, 90), d = n.d * (K.st || 1.05); add(n.b, m, d, v * (n.b % 1 ? .85 : 1), ins); if (K.low) add(n.b, m - 12, d, v * .72)
      if (K.six) add(n.b, walk(m, -5, mode), d, v * .7); if (K.dbl) add(n.b, m + K.dbl, d, v * .75); if (K.third && i % 2 === 0) add(n.b, walk(m, -2, mode), d * 1.2, v * .7)
      if (K.fifth && n.b % 1 < .1) add(n.b, key.t - 12, .3, v * .6), add(n.b, key.t - 5, .3, v * .5); if (K.bells) { add(n.b, m - 5, 2.5, v * .5); add(n.b + .02, m - 24, 2.5, v * .6) }
      if (K.wrong && i === 4) add(n.b, m + 1, .4, v * .55)
    })
    if (K.oom) for (const [b, a] of [[0, [key.t - 24]], [1, [key.t - 5, key.t + (key.mode === 'maj' ? 4 : 3)]], [2, [key.t - 29]], [3, [key.t - 5, key.t + 2]]]) a.forEach(m => add(b, m, .45, v * .75))
    return out
  }
  // how: 'soft' 'fast' 'happy' 'violin' 'organ', or 'lift' (somebody was picked up: stays in the air until event land, save, splash or theme(id, 'down'))
  theme(id, how = '') {
    const K = CARD[id]; if (!this.ready) return; if (how === 'down') return this.carry && this._down('land', 1); if (!K) return; if (how === 'lift') return this._lift(id); if (this.carry) this._down('', 1)
    const now = this.ctx.currentTime, M = this.man.M, sad = /sad|quiet|soft|slow|night|elegy/.test(how), fast = /fast|scared|panic|run|happy/.test(how)
    let key = this.key && M ? this.key : { t: 62, mode: 'min' }; if (/happy|proud|save|major/.test(how)) key = { t: key.t, mode: 'maj' }
    const spb = clamp(M ? this.spb * (this.spb < .37 ? 1.4 : 1) : .46, .3, .62) * (K.slow || 1) * (sad ? 1.35 : fast ? .78 : 1), t0 = (M && this.beatAt.find(x => x > now + .05 && x < now + .9)) || now + .03, ins = /violin/.test(how) ? 'v' : /organ/.test(how) ? 'o' : K.i || 'p', v = K.v * (sad ? .62 : 1) * (M && M.v < .35 ? .75 : 1)
    if (!M) this._pianoAlone()
    const end = t0 + K.len * spb; if (M) this.q = this.q.filter(n => !(n.r === 'mel' && n.i === 'p' && n.t >= t0 - .03 && n.t < end)); this.motifEnd = Math.max(this.motifEnd, end)
    const card = this._card(id, key, v, ins), lead = M?.lead; if (/cut/.test(how)) { const b = Math.max(...card.map(n => n.b)); for (let i = card.length - 1; i >= 0; i--) if (card[i].b >= b) card.splice(i, 1) }   // 'cut': it breaks off before the last note
    for (const n of card) this.q.push({ t: t0 + n.b * spb, m: lead && n.m > 72 ? n.m - 12 : n.m, d: n.d * spb, v: n.v, i: lead && n.i === 'p' ? lead : n.i, r: 'card' })
    this.q.sort((a, b) => a.t - b.t)
  }
  // Whoever hangs in the air, the music hangs there too: the band stops, only this person's tune over a bass that will not come home,
  // and again half a step higher, and again. Feet on the ground: pa-DUM, home, and the film goes on.
  _lift(id) {
    const now = this.ctx.currentTime, man = this.man; this.lifts ||= {}; const no = this.lifts[id] = (this.lifts[id] ?? -1) + 1
    if (!man.M || this.pend || man.M.stay || this.closing >= 0) return this.theme(id, no % 2 ? 'fast' : '')
    const t0 = this.beatAt.find(x => x > now + .13 && x < now + .42) || now + .15
    this.q = this.q.filter(n => n.t < t0 - .02); this.nextBar = t0; this.vioLast = null
    this.carry = { id, no, k: 0, base: man.key.t, mode: no % 4 === 2 ? (man.key.mode === 'min' ? 'maj' : 'min') : man.key.mode }; for (const v of this.live) if (v.end > t0 + .1) for (const n of [v.g, v.n]) if (n) { const a = n.gain; if (a.cancelAndHoldAtTime) a.cancelAndHoldAtTime(t0); a.setTargetAtTime(0, t0, .07) }
  }
  _hang(now) {   // one bar in the air
    const C = this.carry, K = CARD[C.id], M = this.man.M, k = C.k++, wait = k > 4; if (k > 7) { this.carry = null; return false }   // he cannot wait for ever: he shrugs and plays on
    const key = { t: C.base + Math.min(k, 4), mode: C.mode }, hot = M.v > .6, T0 = Math.max(this.nextBar, now + .01), len = wait ? 4 : Math.ceil(K.len - .01)
    const spb = clamp(60 / M.bpm * (60 / M.bpm < .37 ? 1.25 : 1), .3, .6) * (K.slow || 1) * (C.no % 4 === 3 ? .72 : 1) * (1 - Math.min(k, 4) * .035), v = (K.v * .5 + M.v * .42 + (hot ? .14 : 0)) * (.94 + .03 * Math.min(k, 4)), dom = inRange(mod(key.t + 7, 12), 38)
    const add = (b, m, d, vv, i = 'p', r = 'hang') => this.q.push({ t: T0 + b * spb, m, d: d * spb, v: vv, i, r })
    if (!wait) for (const n of this._card(C.id, key, v, K.i || 'p', C.no % 4 === 1 && (K.oct || 0) < 1 ? 12 : 0)) add(n.b, n.m, n.d, n.v, n.i)
    else if (k === 6) { this.spb = spb; this.nextBar = T0 + 4 * spb; for (const b of [0, 1, 2, 3]) add(b, 60, .2, .2, 'wood', 'dr'); this.q.sort((a, b) => a.t - b.t); return true }   // only the clock ticks
    else { const top = key.t + 19; for (let b = 0; b < 3; b += .25) add(b, top + (b * 4 % 2 ? 1 : 0), .24, v * (.4 + .12 * Math.sin(b * 2))); if (k % 2) add(3.5, top + 5, .3, v * .6) }   // he runs out of tune, trembles on one note and looks at the hand
    // where there is nothing, there is nothing under it either
    if (M.still) {} else if (!K.oom || wait) for (let b = 0; b < len; b++) { if (b % 2 === 0) { add(b, dom, .5, v * .62); if (hot) add(b, dom + 12, .4, v * .45) } else if (!K.bells) { add(b, dom + 16, .28, v * .36); add(b, dom + 22, .28, v * .33) } if (hot) for (let j = 1; j < 3; j++) add(b + j / 3, dom + (j % 2 ? 12 : 0), .3, v * .34) }
    else add(0, dom, len, v * .5)
    if (!M.still) for (let b = wait ? 0 : 1; b < len; b += 2) add(b, 60, .2, .1 + .02 * Math.min(k, 5), 'wood', 'dr')
    this.spb = spb; this.key = key; this.nextBar = T0 + len * spb; this.beatAt = this.beatAt.filter(x => x > now - 1 && x < T0 - .01); for (let b = 0; b < len; b++) this.beatAt.push(T0 + b * spb); this.barNo = (this.barNo || 0) + 1; this.q.sort((a, b) => a.t - b.t); return true
  }
  _down(why, gain) {   // home again
    const C = this.carry, now = this.ctx.currentTime, M = this.man.M; this.carry = null; if (!C || !M) return
    this.q.length = 0; this._damp(.035); this.key = this.man.key; const T = C.base, mode = this.man.key.mode, g = .5 + .5 * clamp(gain), v = Math.max(.5, M.v) * g * 1.05, spb = clamp(60 / M.bpm, .34, .7), P = (dt, m, d, x) => this._piano(m, now + .01 + dt, d, v * x, true)
    if (why === 'land') { for (const m of [T - 17, T - 5, T + 5, T + 11]) P(0, m, .09, .75); for (const m of [T - 24, T - 12, T, T + (mode === 'min' ? 3 : 4), T + 7, T + 12]) P(.17, m, .22, 1); this.nextBar = now + .18 + Math.max(.5, spb * 1.5) }
    else if (why === 'splash') { for (let i = 0; i < 8; i++) P(i * .05, T + 12 - i * 3, .08, .7 - i * .03); this.nextBar = now + 1 }
    else this.nextBar = now + (why ? .75 : .1)
    this.beatAt = this.beatAt.filter(x => x <= now); this.vioLast = null
  }

  event(name, { pan = 0, gain = 1, pitch = 1, speed, n } = {}) {
    if (!Number.isFinite(pan)) pan = 0; if (!Number.isFinite(gain)) gain = 1; if (!Number.isFinite(pitch)) pitch = 1   // a sound without a place comes from the middle. It never stops the film
    if (!this.ready || !(name in EV)) return; const now = this.ctx.currentTime, R = this.R; this.lastEv ||= {}; if (now - (this.lastEv[name] ?? -1) < (name === 'step' ? .03 : name === 'snip' ? lerp(.2, .075, clamp((speed ?? 1200) / 1500)) : name === 'calm' ? .11 : .045)) return; this.lastEv[name] = now
    if (NEW.has(name)) return this._second(name, now, pan, gain, pitch, speed, n)
    const home = this.carry && /^(land|save|splash)$/.test(name); if (home) this._down(name, gain)
    const jit = ['bell', 'gong', 'save', 'goodbye', 'moon'].includes(name) ? 1 : 1 + (R() - .5) * .08, k = this.key || { t: 62, mode: 'min' }
    const bellRate = name === 'bell' || name === 'goodbye' ? 2 ** ((mod(k.t - 62 + 6, 12) - 6) / 12) : 1
    this._shot(name, now + .004, EV[name] * gain * (1 + (R() - .5) * .14), { rate: pitch * jit * bellRate, pan })
    if (this.man.M && DUCK[name] && this.man.M.v * this.man.M.vol > .42) { const [x, d] = DUCK[name], g = this.duck.gain, y = 1 - (1 - x) * clamp(gain * 1.2), end = now + d; if (!(this.duckEnd > end && this.duckTo <= y)) { g.cancelScheduledValues(now); g.setTargetAtTime(y, now, .025); g.setTargetAtTime(1, end, .28); this.duckEnd = end; this.duckTo = y } }
    if (home && name === 'land') { this.stingAt = now; return }
    // the pianist has eyes too
    const busy = now - (this.stingAt ?? -9) < .55 && /notice|grab|drop|land/.test(name); if (busy) return; this.stingAt = now   // he does not comment on everything
    if (!this.man.M) this._pianoAlone(); const P = (dt, m, d, v) => this._piano(m, now + .01 + dt, d, v * gain, true), maj = [0, 4, 7, 12, 16, 19, 24], T = k.t
    if (name === 'notice') { P(.02, T + 23, .06, .3); P(.075, T + 24, .5, .36) }
    else if (name === 'save') maj.forEach((x, i) => P(i * .055, T + x, 1.5 - i * .06, .34 + i * .035))
    else if (name === 'moon') [0, 7, 14, 16, 19, 23, 26].forEach((x, i) => P(i * .19, T + x, 3 - i * .15, .24 + i * .012))
    else if (name === 'goodbye') { P(0, T + 16, 1.4, .42); P(.62, T + 12, 2.6, .4); P(.62, T + 7, 2.6, .3); P(.64, T - 12, 2.8, .32) }
    else if (name === 'drop') for (let i = 0; i < 9; i++) P(.02 + i * .042, T + 24 - i * 2 - (i > 4 ? 1 : 0), .07, .34 - i * .012)
    else if (name === 'land') { P(0, T - 12, .1, .36); P(0, T - 11, .08, .26) }
    else if (name === 'grab') { P(0, T + 11, .05, .26); P(.05, T + 12, .16, .32) }
    else if (name === 'cannon' || name === 'thunder') for (const x of [0, 1, 3, 6]) P(name === 'thunder' ? .05 : 0, 34 + x, 2.2, .6)
    else if (name === 'jam') for (const x of [0, 1, 2, 5, 6, 11, 13]) P(.1 + x * .006, 50 + x, .5, .62)
    else if (name === 'gasp') { const c = [59, 62, 65, 68]; for (let i = 0; i < 8; i++) c.forEach((m, j) => (i + j) % 2 && P(.1 + i * .06, m, .09, .2 + i * .015)) }
  }
  // the noises of the second half. The pianist does not comment on them, with two exceptions: in the white (or in silence) he plays the next note of her tune when something stays,
  // unless the reel asks for it itself with note('tilly', n), and he climbs one step when she grows
  _second(name, now, pan, gain, pitch, speed, n) {
    const R = this.R, key = this.key || { t: 65, mode: 'maj' }; let rate = pitch * (1 + (R() - .5) * .08), far = 0
    if (name === 'snip') { let r; do r = (R() - .5) * .26; while (Math.abs(r - (this.snipR ?? 9)) < .035); this.snipR = r; const v = clamp((speed ?? 700) / 1500); rate = pitch * (1 + r) * lerp(.86, 1.24, v); gain *= lerp(.75, 1.1, v) }
    else if (name === 'calm') { const s = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], x = s[clamp(Math.round((pitch - 1) * 10), 0, 10)]; rate = 2 ** ((x + mod(key.t - 74 + 6, 12) - 6 - (pitch < .95 ? 5 : 0)) / 12); far = .5 }   // pitch 1 to 2 climbs a ladder of eleven steps
    else if (name === 'ageing') {
      const i = this.age = n ?? (now - (this.ageAt ?? -99) > 45 || this.age > 12 ? 0 : (this.age ?? -1) + 1); this.ageAt = now; const m = deg({ t: key.t, mode: 'maj' }, i) - 12; rate = 2 ** ((m - 69) / 12)
      if (!this.man.M) this._pianoAlone(); this._piano(m, now + .016, .9, .4 * gain, true); if (m < 79) this._piano(m + 12, now + .024, .5, .24 * gain, true)
    } else if (name === 'letterfall') rate = pitch * lerp(.84, 1.2, R())
    else if (name === 'stamp') { far = .35; if ((!this.man.M || this.man.mood === 'white') && now - (this.noteT ?? -9) > .15) { this.autoNote = now + .06; this.autoGain = gain; this.autoPan = pan } }
    else if (name === 'sign' || name === 'doorhall' || name === 'scissorsup') rate = pitch
    this._shot(name, now + .004, EV[name] * gain * (1 + (R() - .5) * .14), { rate, pan, far })
    if (this.man.M && DUCK[name] && this.man.M.v * this.man.M.vol > .3) this._step(name, gain, now)
  }
  _step(name, gain, now) { const [x, d] = DUCK[name], g = this.duck.gain, y = 1 - (1 - x) * clamp(gain * 1.2), end = now + d; if (!(this.duckEnd > end && this.duckTo <= y)) { g.cancelScheduledValues(now); g.setTargetAtTime(y, now, .025); g.setTargetAtTime(1, end, .28); this.duckEnd = end; this.duckTo = y } }   // he steps back
  _pianoAlone() { const f = this.endFn; this.endFn = null; if (f) f(); this._level(.85, f ? .06 : .01) }   // he had stopped, but this he must comment

  loop(name, level = 0) {
    if (!(name in LOOPS)) return; level = clamp(+level || 0); this.wantLoop[name] = level; if (!this.ready) return
    let L = this.loops[name]; const c = this.ctx, t = c.currentTime
    if (!L) { if (level < .003) return; const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(), w = c.createGain(); s.buffer = getLoop(name); s.loop = true; f.type = name === 'wind' ? 'bandpass' : 'lowpass'; f.frequency.value = name === 'wind' ? 620 : 9000; f.Q.value = name === 'wind' ? 1.3 : .5; g.gain.value = 0; w.gain.value = name === 'projector' ? .12 : .25; s.connect(f); f.connect(g); g.connect(this.air); g.connect(w); w.connect(this.hall); s.start(t, this.R() * s.buffer.duration); L = this.loops[name] = { s, g, f, w, level: -1 } }
    if (Math.abs(L.level - level) > .004) { L.level = level; L.dead = level < .003 ? t + 1.6 : 0; if (name !== 'wind') L.g.gain.setTargetAtTime(L.dead ? 0 : LV[name] * level ** 1.2, t, name === 'foyer' ? .5 : .22); if (name === 'rain' || name === 'fire') L.f.frequency.setTargetAtTime(2200 + 6500 * level, t, .3) }
  }
  _weather(now) {
    if (this.endFn && now > this.endAt) { const f = this.endFn; this.endFn = null; f() }
    if (now - (this.wAt || 0) < .22) return; this.wAt = now; const R = this.R
    for (const k in this.loops) { const L = this.loops[k]; if (L.dead && now > L.dead) { try { L.s.stop() } catch {} for (const n of [L.s, L.g, L.f, L.w]) n.disconnect(); delete this.loops[k]; continue }
      if (k === 'wind') { if (now > (L.next || 0)) { L.next = now + .7 + R() * 1.8; L.gust = .35 + R() * R() * .9; L.f.frequency.setTargetAtTime(330 + 620 * L.gust * (.5 + L.level), now, .7); } L.g.gain.setTargetAtTime(L.dead ? 0 : LV.wind * L.level * (L.gust || .6), now, L.dead ? .25 : .6) }
      if (k === 'projector' && now > (L.next || 0)) { L.next = now + 1.5 + R() * 2; L.s.playbackRate.setTargetAtTime(1 + (R() - .5) * .014, now, .8) } }
    if (this.hum && this.hum.off && now > this.hum.off) { const H = this.hum; for (const n of H.src) try { n.stop() } catch {} for (const n of H.all) n.disconnect(); this.hum = null }
  }
  // the shadow hums: near the lamp deep and wide, at the screen a thin string
  hand({ present = 0, scale = 1, speed = 0, solid = false } = {}) {
    if (!this.ready) return; const c = this.ctx, t = c.currentTime; if (t - (this.hAt || 0) < .045) return; this.hAt = t
    let H = this.hum
    if (!H) { if (present < .02) return; const o = c.createOscillator(), p = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), n = c.createBufferSource(), nf = c.createBiquadFilter(), ng = c.createGain(), w = c.createGain(), wg = c.createGain(); o.setPeriodicWave(this.wHum); p.setPeriodicWave(this.wHum); p.detune.value = 9; f.type = 'lowpass'; f.frequency.value = 500; g.gain.value = 0; n.buffer = this.noiseBuf; n.loop = true; nf.type = 'bandpass'; nf.frequency.value = 700; nf.Q.value = .8; ng.gain.value = 0; w.gain.value = .5; wg.gain.value = 8; const wob = this._wobble(); wob.connect(wg); wg.connect(o.detune); wg.connect(p.detune); o.connect(f); p.connect(f); f.connect(g); g.connect(this.air); g.connect(w); w.connect(this.hall); n.connect(nf); nf.connect(ng); ng.connect(this.air); o.start(); p.start(); n.start(); H = this.hum = { o, p, f, g, nf, ng, src: [o, p, n], all: [o, p, n, f, g, nf, ng, w, wg] } }
    const k = this.key || { t: 62 }, big = clamp((scale - .9) / 2.5), m = k.t - (big > .55 ? 12 : big > .2 ? 5 : 0) - (k.t > 66 ? 12 : 0), sp = clamp(speed / 1600), mute = this.moodName === 'silence' ? .5 : 1
    H.o.frequency.setTargetAtTime(hz(m), t, .18); H.p.frequency.setTargetAtTime(hz(m), t, .22); H.f.frequency.setTargetAtTime(420 + 500 * sp + (solid ? 260 : 0), t, .1); H.g.gain.setTargetAtTime(present * (.0055 + .0075 * big + .0065 * sp) * mute, t, .16)
    H.nf.frequency.setTargetAtTime(420 + 900 * sp, t, .07); H.ng.gain.setTargetAtTime(present * (.001 + .02 * sp * (.6 + big)), t, .07); H.off = present < .02 ? H.off || t + 1.5 : 0
  }

  setMuted(b) { this.muted = !!b; this._vol() }
  setVolume(v) { this.volume = clamp(+v || 0); this._vol() }
  _vol() { if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume ** 1.5, this.ctx.currentTime, .012) }
  // extras for the game: beat position to dance to, and numbers for tests
  get beat() { if (!this.ready || !this.man.M) return { on: false, phase: 0, spb: .5 }; const t = this.ctx.currentTime; let a = 0; for (const x of this.beatAt) if (x <= t) a = x; return { on: true, phase: clamp((t - a) / this.spb), spb: this.spb, bar: this.barNo | 0 } }
  level() { if (!this.analyser) return 0; const d = this._lv ||= new Float32Array(2048); this.analyser.getFloatTimeDomainData(d); let s = 0; for (let i = 0; i < d.length; i++) s += d[i] * d[i]; return Math.sqrt(s / d.length) }
  suspend() { return this.ctx && !this.given ? this.ctx.suspend().catch(() => {}) : null }
  resume() { return this.ctx && !this.given ? this.ctx.resume().catch(() => {}) : null }
  stats() { let n = 0; for (const v of this.live) n += v.nodes.length; return { voices: this.live.size, nodes: n, queue: this.q.length, loops: Object.keys(this.loops).length, played: this.played } }
}

export const _score = { Pianist, MOODS, CARD, TUNES, EV, pianoNote, pluckNote, SR, FX, LOOPS, chord, MODE, kit: { all, mk, wn, norm, env, ad, bell, mix, sat, tail, bq, sweep, modes, drift, throat, vow, crack, paper, rip, ring, ringNoise } }   // for the note checks in work/sound
