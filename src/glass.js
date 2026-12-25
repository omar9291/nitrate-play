// NITRATE, the looking glass: a small round hole in a piece of black card. Behind it, in the light of the lamp, a cut paper hand on split pins does what the camera believes the player's hand is doing.
// It comes by itself when the camera has trouble, says ONE thing in the voice of the usher, and leaves by itself. Only for people who play with their own hand. Never a camera picture, only the 21 points.
//   const glass = new Glass(); every frame: glass.look(dt, real, { need, quiet, show }); glass.draw(U, x, y, r, dpr)
import { TAU, clamp, lerp, smooth } from './const.js'
const RED = '#b3261e', INK = '#0b0908'

export const GLASS_TEXT = {
  dark: 'It is dark at your place. Turn on a lamp.', palm: 'Show me your open palm for a moment.', near: 'Further away from the camera.', far: 'Closer to the camera.',
  left: 'A little to the left.', right: 'A little to the right.', up: 'A little higher.', down: 'A little lower.',
}
const WAIT = { dark: 1.2, near: .6, far: 1, left: .8, right: .8, up: 1, down: .8, palm: 0 } // seconds a trouble has to last before anybody talks about it
const STEP = 1 / 12, TURN = { up: 0, right: 1, down: 2, left: 3 }
const hash = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s) }
// an open palm for the empty glass, 21 points, wrist = 0, lengths in palms
const PALM = [[0, 0], [-.3, -.2], [-.55, -.45], [-.76, -.68], [-.93, -.88], [-.33, -.95], [-.42, -1.36], [-.47, -1.62], [-.51, -1.84], [-.07, -1], [-.08, -1.47], [-.09, -1.76], [-.09, -2], [.17, -.95], [.24, -1.38], [.28, -1.64], [.31, -1.86], [.38, -.82], [.53, -1.13], [.62, -1.32], [.7, -1.5]]

export class Glass {
  constructor() { this.a = 0; this.say = ''; this.why = ''; this.t = 0; this._for = {}; this._well = 0; this._since = 0; this._lost = 0; this._q = 0; this._key = ''; this._c = null }
  // what is wrong right now? '' = nothing. Pure numbers, so that the tests can ask without a screen
  trouble(real, need) {
    const M = real.main, seen = M.live && real.clock() - M.at < .3, lost = this._lost, dark = real.light != null && real.light < .13 && (!seen || M.conf < .6 || real.miss > .35)
    if (dark) return 'dark'
    if (seen) return M.size > .62 ? 'near' : M.size < .085 ? 'far' : M.out ? M.out > 0 ? 'left' : 'right' : M.low < 0 ? 'down' : M.low > 0 && need && M.size < .3 ? 'up' : ''
    if (!M.live && !real.tape.length) return '' // the camera is only just opening
    if (M.live && M.last > .5 && lost < 6) return 'near'
    if (M.live && (M.out || M.low)) return need && lost > 3.5 ? 'palm' : M.out && lost > .4 && lost < 3 ? M.out > 0 ? 'left' : 'right' : '' // taken away on purpose? Then nobody nags before the film needs a hand
    return lost > 1.3 && (need || lost < 9) ? 'palm' : ''
  }
  // need = the film waits for the hand, quiet = a card or the credits are on the screen, show = the film is running (in the intermission and on the poster the glass stays open)
  look(dt, real, { need = false, quiet = false, show = true } = {}) {
    if (!real.active) { this._lost = this._well = 0; this._for = {}; this.why = this.say = ''; this.a = Math.max(0, this.a - dt * 5); this._real = null; return }
    this._real = real; const M = real.main, seen = M.live && real.clock() - M.at < .3, mouse = show && !seen && real.clock() - real._mouse < 4; this._lost = seen ? 0 : this._lost + dt; this.t += dt
    let w = this.trouble(real, need); for (const k in WAIT) this._for[k] = k === w ? (this._for[k] || 0) + dt : 0; if (w && this._for[w] < WAIT[w]) w = this.why === w ? w : 'wait'
    if (quiet || mouse) w = ''
    if (w && w !== 'wait') { this._well = 0; if (w !== this.why && (!this.why || this.t - this._since > 1)) { this.why = w; this._since = this.t } }
    else if (this.why) { this._well += dt; if (quiet || mouse || (this._well > .8 && this.t - this._since > 1.6)) this.why = '' }
    this.say = GLASS_TEXT[this.why] || ''; const open = (this.why || !show) && !mouse; this.a = clamp(this.a + (open ? dt / .4 : -dt / .35))
  }
  // x, y = middle, r = radius of the hole
  draw(U, x, y, r, dpr = 1) {
    if (this.a <= 0) return; const q = Math.floor(this.t / STEP), k = Math.round(r) + '|' + dpr, R = r * 1.42, n = Math.ceil(R * 2 * dpr)
    if (q !== this._q || k !== this._key || !this._c) { this._q = q; this._key = k; const c = this._c ||= document.createElement('canvas'); if (c.width !== n) c.width = c.height = n; const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, n, n); g.setTransform(dpr * r / 100, 0, 0, dpr * r / 100, n / 2, n / 2); this._paint(g, q) }
    const e = smooth(0, 1, this.a), s = lerp(.55, 1, e) * (1 + .05 * Math.sin(Math.PI * e)); U.save(); U.globalAlpha *= clamp(this.a * 1.6); U.translate(x, y); U.rotate((1 - e) * -.5); U.scale(s, s); U.drawImage(this._c, -n / 2 / dpr, -n / 2 / dpr, n / dpr, n / dpr); U.restore()
  }
  // the strip of card for the words, cut by hand like everything here
  tag(U, x, y, w, h) {
    const P = [[-1, -.94], [-.3, -1.05], [.45, -.96], [1.01, -1.03], [.985, .2], [1.015, .97], [.2, 1.04], [-.55, .95], [-1.012, 1.03], [-.985, -.1]], go = () => { U.beginPath(); for (const [a, b] of P) U.lineTo(x + a * w / 2, y + b * h / 2); U.closePath() }
    U.save(); U.translate(2, 4); go(); U.fillStyle = 'rgba(0,0,0,.4)'; U.fill(); U.translate(-2, -4); go(); U.fillStyle = '#17110d'; U.fill(); U.lineWidth = 1; U.strokeStyle = 'rgba(236,212,170,.3)'; U.stroke(); U.restore()
  }
  // everything in units of a hole with radius 100
  _paint(g, q) {
    const real = this._real, M = real?.main, now = real ? real.clock() : 0, seen = !!M?.live && now - M.at < .45, dim = this.why === 'dark' ? .3 : 1, cut = (n, rad, wob, seed) => { g.beginPath(); for (let i = 0; i < n; i++) { const a = (i + (hash(i + seed) - .5) * .5) / n * TAU, l = rad * (1 + (hash(i * 3 + seed) - .5) * wob); g.lineTo(Math.cos(a) * l, Math.sin(a) * l) } g.closePath() }
    // the card, a little askew, with a light rim where the lamp catches the cut
    g.save(); g.rotate(-.05); g.fillStyle = 'rgba(0,0,0,.45)'; g.save(); g.translate(4, 7); cut(17, 129, .07, 3); g.fill(); g.restore(); g.fillStyle = '#17110d'; cut(17, 129, .07, 3); g.fill(); g.lineWidth = 1.6; g.strokeStyle = 'rgba(236,212,170,.34)'; g.stroke(); g.restore()
    // the hole and the lamp behind it
    g.save(); cut(26, 102, .035, 8); g.fillStyle = '#ffe9b8'; g.fill(); cut(26, 99, .035, 8); g.clip(); const fl = (.94 + .06 * hash(q)) * dim, G = g.createRadialGradient(-12, -16, 6, 0, 0, 108); G.addColorStop(0, `rgb(${255 * fl | 0},${236 * fl | 0},${190 * fl | 0})`); G.addColorStop(.6, `rgb(${240 * fl | 0},${196 * fl | 0},${120 * fl | 0})`); G.addColorStop(1, `rgb(${188 * fl | 0},${118 * fl | 0},${52 * fl | 0})`); g.fillStyle = G; g.fillRect(-110, -110, 220, 220)
    if (seen) { const asp = real._asp || 4 / 3, z = 152, s = M.size * z, cx = (M.P[0] - asp / 2) * z, cy = (M.P[1] - .5) * z, p = []; for (let i = 0; i < 21; i++) p.push([cx + M.R[i * 2] * s, cy + M.R[i * 2 + 1] * s]); this._hand(g, p, s, INK, '#ffe2a6') }
    else { const b = 1 + .035 * Math.sin(q * .55), s = 46 * b, p = PALM.map(o => [o[0] * s + 4, o[1] * s + 52]); this._hand(g, p, s, dim < 1 ? 'rgba(255,220,160,.2)' : 'rgba(92,44,14,.3)', null) }
    // shadow of the card on the paper behind
    g.lineWidth = 13; g.strokeStyle = 'rgba(40,16,4,.3)'; g.save(); g.translate(3, 6); cut(26, 105, .035, 8); g.stroke(); g.restore(); g.restore()
    if (this.why in TURN) { const d = 7 * Math.sin(q * .9); g.save(); g.rotate(TURN[this.why] * TAU / 4); g.translate(0, -84 - d); g.beginPath(); for (const [a, b] of [[-13, 31], [-11, 6], [-27, 7], [1, -25], [26, 5], [10, 6], [14, 29]]) g.lineTo(a, b); g.closePath(); g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = '#17110d'; g.stroke(); g.fillStyle = RED; g.fill(); g.restore() }
  }
  // a hand of cut paper: every bone its own strip with blunt ends, held together by split pins
  _hand(g, p, s, color, pin) {
    const L = new Path2D(), quad = (a, b, w0, w1, over = .5) => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1, ux = x / l, uy = y / l, e = w0 * over, f = w1 * over; const P = [[a[0] - ux * e - uy * w0, a[1] - uy * e + ux * w0], [b[0] + ux * f - uy * w1, b[1] + uy * f + ux * w1], [b[0] + ux * f * 1.5, b[1] + uy * f * 1.5], [b[0] + ux * f + uy * w1, b[1] + uy * f - ux * w1], [a[0] - ux * e + uy * w0, a[1] - uy * e - ux * w0]]; L.moveTo(...P[0]); for (const c of P.slice(1)) L.lineTo(...c); L.closePath() }
    const w = s * .115, wr = p[0], m = p[9], ux = (wr[0] - m[0]) / s, uy = (wr[1] - m[1]) / s
    quad(wr, [wr[0] + ux * s * 1.5, wr[1] + Math.max(uy, .35) * s * 1.7], w * 2.1, w * 2.7, .2) // the arm
    for (const i of [5, 9, 13, 17]) quad(wr, p[i], w * 1.9, w * 1.35); L.moveTo(...p[0]); for (const i of [1, 5, 9, 13, 17]) L.lineTo(...p[i]); L.closePath()
    quad(p[1], p[2], w * 1.5, w * 1.1); quad(p[2], p[3], w * 1.1, w * .95); quad(p[3], p[4], w, w * .7); quad(wr, p[1], w * 1.4, w * 1.4)
    for (let f = 0; f < 4; f++) { const b = 5 + f * 4, z = f === 3 ? .84 : 1; quad(p[b], p[b + 1], w * 1.08 * z, w * .98 * z); quad(p[b + 1], p[b + 2], w * .98 * z, w * .88 * z); quad(p[b + 2], p[b + 3], w * .88 * z, w * .66 * z) }
    g.fillStyle = color; g.fill(L, 'nonzero'); if (!pin) return
    g.fillStyle = pin; const r = Math.max(1.5, w * .3); g.beginPath(); for (const i of [0, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15, 17, 18, 19]) { g.moveTo(p[i][0] + r, p[i][1]); g.arc(p[i][0], p[i][1], r, 0, TAU) } g.fill()
  }
}
