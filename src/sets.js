// The paper stage of KLEINLICHT. Everything is black paper in front of a lamp:
// a sheet is black with an alpha, two crossing sheets get darker by themselves, a hole lets the lamp through.
import { FW, FH, GROUND, TAU, clamp, lerp, smooth, rnd } from './const.js'
import './sets2.js'                  // the places of the second half, they announce themselves with addSet

let props = null                     // puppets.drawProp once that module is there
import('./puppets.js').then(m => { props = m.drawProp || null }).catch(() => {})
export const useProps = fn => { props = fn }

/* ------------------------------------------------------------------ kit */
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c }
let FIB = null
function fibres() {                  // long hair-thin fibres and cloudy thickness, used as "let more light through"
  if (FIB) return FIB
  const c = mk(512, 512), g = c.getContext('2d'), r = rnd(77)
  for (let i = 0; i < 90; i++) {
    const x = r() * 512, y = r() * 512, s = 30 + r() * 90
    for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) {
      if (x + ox < -s || x + ox > 512 + s || y + oy < -s || y + oy > 512 + s) continue
      const q = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, s); q.addColorStop(0, 'rgba(0,0,0,.16)'); q.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = q; g.fillRect(x + ox - s, y + oy - s, s * 2, s * 2)
    }
  }
  g.lineCap = 'round'
  for (let i = 0; i < 850; i++) {
    const x = r() * 512, y = r() * 512, a = r() * TAU, l = 8 + r() * 46, b = (r() - .5) * 26, w = .4 + r() * .8, al = .1 + r() * .4
    g.strokeStyle = `rgba(0,0,0,${al})`; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l / 2 - Math.sin(a) * b, y + Math.sin(a) * l / 2 + Math.cos(a) * b, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke()
  }
  return FIB = c
}
const arc = (cx, cy, rx, ry = rx, a0 = 0, a1 = TAU, n = 0) => { n = n || Math.max(6, Math.round(Math.abs(a1 - a0) * Math.sqrt(Math.max(rx, ry)) * 1.1)); const o = []; for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); o.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]) } return o }
const box = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]
const spiral = (cx, cy, r, turns, dir = 1, a0 = 0) => { const o = [], n = Math.ceil(turns * 14); for (let i = 0; i <= n; i++) { const k = i / n, a = a0 + dir * k * turns * TAU; o.push([cx + Math.cos(a) * r * (1 - k * .86), cy + Math.sin(a) * r * (1 - k * .86)]) } return o }
const bez = (a, b, c, d, n = 14) => { const o = []; for (let i = 0; i <= n; i++) { const t = i / n, s = 1 - t; o.push([s * s * s * a[0] + 3 * s * s * t * b[0] + 3 * s * t * t * c[0] + t * t * t * d[0], s * s * s * a[1] + 3 * s * s * t * b[1] + 3 * s * t * t * c[1] + t * t * t * d[1]]) } return o }
const star = (cx, cy, R, r, n = 5, a0 = -Math.PI / 2) => { const o = []; for (let i = 0; i < n * 2; i++) { const a = a0 + i * Math.PI / n, q = i % 2 ? r : R; o.push([cx + Math.cos(a) * q, cy + Math.sin(a) * q]) } return o }
const drop = (x, y, a, l, w) => { const c = Math.cos(a), s = Math.sin(a), f = (u, v) => [x + c * u * l - s * v * w, y + s * u * l + c * v * w]; return [f(0, 0), f(.35, .42), f(.7, .4), f(1, 0), f(.7, -.4), f(.35, -.42)] }
const poly = (g, pts) => { g.beginPath(); for (let i = 0; i < pts.length; i++) i ? g.lineTo(pts[i][0], pts[i][1]) : g.moveTo(pts[i][0], pts[i][1]); g.closePath() }
// a tapered strip of paper along a line of points
function ribbon(pts, w0, w1 = w0, wm = null) {
  const L = [], R = [], n = pts.length
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; let dx = b[0] - a[0], dy = b[1] - a[1]; const d = Math.hypot(dx, dy) || 1, k = n > 1 ? i / (n - 1) : 0
    const w = (wm == null ? lerp(w0, w1, k) : k < .5 ? lerp(w0, wm, k * 2) : lerp(wm, w1, k * 2 - 1)) / 2; dx /= d; dy /= d
    L.push([pts[i][0] - dy * w, pts[i][1] + dx * w]); R.push([pts[i][0] + dy * w, pts[i][1] - dx * w])
  }
  return L.concat(R.reverse())
}

class Plane {                        // one sheet of the multiplane table, crops itself to what the camera can see
  constructor(S, { y0 = -40, y1 = 940, x0 = null, x1 = null, res = 1.5, p = 1, seed = 1, tex = .3 }) {
    const half = Math.max(0, S.width / 2 - 600) * p + (p === 1 ? 700 : 690)
    this.x0 = x0 ?? S.cx - half; this.x1 = x1 ?? S.cx + half; this.y0 = y0; this.y1 = y1; this.res = res; this.p = p; this.tex = tex; this.S = S
    this.c = mk((this.x1 - this.x0) * res, (y1 - y0) * res); this.g = this.c.getContext('2d'); this.r = rnd(seed * 31 + 7)
    this.g.scale(res, res); this.g.translate(-this.x0, -this.y0); this.g.fillStyle = '#000'
    S.planes.push(this)
  }
  trace(pts, w = .7, step = 26) {    // scissors: small facets, never a perfect line
    const g = this.g, r = this.r, n = pts.length
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n], d = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.round(d / step)), nx = -(b[1] - a[1]) / (d || 1), ny = (b[0] - a[0]) / (d || 1)
      if (!i) g.moveTo(a[0], a[1])
      for (let k = 1; k <= m; k++) { const t = k / m, j = k === m ? 0 : (r() - .5) * 2 * w; if (k === m && i === n - 1) break; g.lineTo(a[0] + (b[0] - a[0]) * t + nx * j, a[1] + (b[1] - a[1]) * t + ny * j) }
    }
    g.closePath()
  }
  sheet(pts, a = 1, w = .7, step = 26) { const g = this.g; g.beginPath(); this.trace(pts, w, step); g.globalAlpha = a; g.fill(); g.globalAlpha = 1; return this }
  lace(list, a = 1, w = .3) { const g = this.g; g.beginPath(); for (const p of list) this.trace(p, w, 40); g.globalAlpha = a; g.fill('evenodd'); g.globalAlpha = 1; return this }
  cut(pts, a = 1, w = .4) { const g = this.g; g.globalCompositeOperation = 'destination-out'; this.sheet(pts, a, w); g.globalCompositeOperation = 'source-over'; return this }
  strip(pts, w0, w1, a = 1) { return this.sheet(ribbon(pts, w0, w1), a, .25, 40) }
  slit(pts, w0, w1, a = 1) { return this.cut(ribbon(pts, w0, w1), a, .2) }
  inside(pts, fn) { const g = this.g; g.save(); poly(g, pts); g.clip(); fn(); g.restore() }
  torn(pts, a, amp = 5) { const g = this.g; g.beginPath(); this.trace(pts, amp * 1.25, 9); g.globalAlpha = a * .5; g.fill(); g.beginPath(); this.trace(pts, amp, 7); g.globalAlpha = a * .62; g.fill(); g.globalAlpha = 1 }
  mist(y0, y1, k) { const g = this.g, q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, `rgba(0,0,0,${k})`); g.globalCompositeOperation = 'destination-out'; g.fillStyle = q; g.fillRect(this.x0, y0, this.x1 - this.x0, y1 - y0); g.fillStyle = '#000'; g.globalCompositeOperation = 'source-over' }
  opaque(pts) { const b = this.backing ||= new Path2D(); pts.forEach((p, i) => i ? b.lineTo(p[0], p[1]) : b.moveTo(p[0], p[1])); b.closePath() }   // a pale sheet glued behind, so the far town does not shine through
  done(blur = 0) {
    const g = this.g, q = g.createPattern(fibres(), 'repeat')
    g.save(); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = this.tex; g.fillStyle = q; g.scale(.8, .8); g.fillRect(this.x0 * 1.25, this.y0 * 1.25, (this.x1 - this.x0) * 1.25, (this.y1 - this.y0) * 1.25); g.restore()
    if (blur) { const d = mk(this.c.width, this.c.height), e = d.getContext('2d'); e.filter = `blur(${blur * this.res}px)`; e.drawImage(this.c, 0, 0); this.c.width = 1; this.c = d }
    this.g = null; return this
  }
  enter(ctx, cam) { const z = cam.zoom || 1, p = this.p, zp = 1 + (z - 1) * (p >= 1 ? p : .3 + .7 * p), cx = this.S.cx; ctx.save(); ctx.translate(600 - (cx + (cam.x - cx) * p) * zp, 450 - (450 + (cam.y - 450) * p) * zp); ctx.scale(zp, zp) }
  draw(ctx, cam, a = 1) { if (a <= .003) return; this.enter(ctx, cam); ctx.globalAlpha = a; ctx.drawImage(this.c, this.x0, this.y0, this.x1 - this.x0, this.y1 - this.y0); ctx.restore() }
}

/* ------------------------------------------------- small cut-out figures (feet at 0,0, y down) */
const FIG = {
  cat: [[[-12, 0], [-14, -12], [-8, -24], [-9, -32], [-11, -43], [-5, -37], [1, -37], [6, -43], [5, -31], [4, -24], [12, -12], [13, -3], [22, -2], [28, -8], [30, -19], [34, -17], [31, -4], [23, 3], [10, 3]]],
  mouse: [[[-13, 0], [-13, -5], [-7, -10], [2, -11], [5, -9], [6, -14], [11, -14], [12, -8], [18, -4], [14, -1], [8, 0]], [[-12, -2], [-20, 0], [-27, -4], [-34, 0], [-27, -2], [-20, 2]]],
  bird: [[[-10, -6], [-2, -10], [3, -14], [8, -14], [13, -10], [8, -8], [6, -3], [1, -2], [1, 1], [0, 1], [-1, -2], [-6, -3], [-15, 0]]],
  crow: [[[-14, -8], [-2, -14], [2, -20], [8, -20], [17, -15], [8, -14], [7, -6], [2, -3], [2, 1], [0, 1], [0, -3], [-4, -4], [-20, 1]]],
  bottle: [[[-4, 0], [-4, -13], [-1.5, -17], [-1.5, -23], [1.5, -23], [1.5, -17], [4, -13], [4, 0]]],
  pot: [[[-7, 0], [-9, -10], [9, -10], [7, 0]], [[-1, -10], [-9, -20], [-6, -22], [0, -14], [-2, -28], [2, -28], [1, -14], [8, -21], [10, -18], [2, -10]]],
  candle: [[[-6, 0], [-6, -2], [-2, -3], [-2, -14], [2, -14], [2, -3], [6, -2], [6, 0]], [[0, -14], [-2.4, -19], [0, -25], [2.4, -19]]],
  boot: [[[-6, -24], [5, -24], [5, -10], [16, -5], [17, 0], [2, 0], [1, -2], [-6, 0]]],
  key: [[[0, -3], [30, -3], [30, 5], [26, 5], [26, 0], [22, 0], [22, 5], [18, 5], [18, 0], [0, 0]], arc(-6, -1.5, 8, 8, 0, TAU, 9), arc(-6, -1.5, 4, 4, 0, TAU, 7)],
  skull: [[[-10, -12], [-8, -21], [0, -24], [8, -21], [10, -12], [6, -7], [6, 0], [-6, 0], [-6, -7]], arc(-4, -13, 2.6, 3, 0, TAU, 6), arc(4, -13, 2.6, 3, 0, TAU, 6), [[0, -10], [-1.6, -6], [1.6, -6]]],
  man: [[[-15, 0], [-16, -26], [-7, -32], [-8, -42], [-4, -49], [4, -49], [8, -42], [7, -32], [16, -26], [15, 0]]],
  lady: [[[-14, 0], [-13, -22], [-6, -30], [-9, -38], [-6, -47], [-3, -48], [-2, -54], [4, -54], [5, -48], [8, -44], [8, -36], [5, -30], [13, -22], [14, 0]]],
  child: [[[-8, 0], [-8, -14], [-4, -18], [-9, -20], [-6, -30], [0, -33], [6, -30], [9, -20], [4, -18], [8, -14], [8, 0]]],
  snail: [[[-16, 0], [-10, -3], [-8, -13], [2, -17], [10, -12], [11, -4], [17, -6], [18, -14], [20, -14], [20, -7], [22, -13], [23, -12], [21, -2], [16, 0]], arc(1, -8, 4, 4, 0, TAU, 7)],
  mole: [[[-16, 0], [-15, -9], [-6, -15], [6, -14], [13, -8], [21, -6], [15, -2], [16, 3], [10, 1], [8, 0]]],
  fishbone: [[[-20, -5], [-14, -1], [14, -1], [16, -7], [25, -4], [27, 0], [25, 4], [16, 7], [14, 1], [-14, 1], [-20, 5]], [[-9, -8], [-7, -8], [-4, 0], [-7, 8], [-9, 8], [-7, 0]], [[-2, -9], [0, -9], [3, 0], [0, 9], [-2, 9], [0, 0]], [[5, -8], [7, -8], [10, 0], [7, 8], [5, 8], [7, 0]]],
  kettle: [[[-11, 0], [-13, -8], [-8, -15], [8, -15], [12, -9], [20, -15], [21, -12], [13, -2], [11, 0]], [[-7, -15], [-6, -23], [6, -23], [7, -15], [5, -15], [4, -21], [-4, -21], [-5, -15]]],
  owl: [[[-10, 0], [-13, -16], [-10, -30], [-11, -37], [-5, -34], [5, -34], [11, -37], [10, -30], [13, -16], [10, 0], [3, 3], [0, 0], [-3, 3]], arc(-4.4, -26, 3.2, 3.2, 0, TAU, 8), arc(4.4, -26, 3.2, 3.2, 0, TAU, 8)],
  bat: [[[0, -2], [-3, 6], [-9, 4], [-14, 9], [-19, 3], [-29, 5], [-21, -8], [-9, -7], [-4, -5], [-3, -11], [0, -8], [3, -11], [4, -5], [9, -7], [21, -8], [29, 5], [19, 3], [14, 9], [9, 4], [3, 6]]],
  bathang: [[[-1, -26], [1, -26], [2, -20], [7, -14], [6, -3], [2, 4], [3, 9], [0, 6], [-3, 9], [-2, 4], [-6, -3], [-7, -14], [-2, -20]]],
  hat: [[[-14, 0], [-14, -3], [-8, -3], [-9, -20], [9, -20], [8, -3], [14, -3], [14, 0]]],
  helmet: [[[-14, 0], [-12, -10], [-4, -16], [-1.4, -26], [1.4, -26], [4, -16], [12, -10], [14, 0], [22, 2], [22, 4], [-16, 4]]],
  frog: [[[-14, 0], [-12, -7], [-3, -11], [2, -16], [7, -15], [11, -9], [7, -6], [10, 0], [3, -1], [-2, 0]]],
  rat: [[[-15, 0], [-15, -7], [-6, -13], [5, -11], [8, -16], [12, -12], [20, -5], [15, -2], [10, 0]], [[-14, -3], [-24, -8], [-33, -2], [-40, -6], [-33, 1], [-24, -4]]],
  teddy: [[[-10, 0], [-11, -8], [-7, -14], [-13, -14], [-12, -18], [-6, -18], [-8, -25], [-9, -31], [-4, -30], [4, -30], [9, -31], [8, -25], [6, -18], [12, -18], [13, -14], [7, -14], [11, -8], [10, 0]]],
  horse: [[[-26, 0], [-18, -8], [-17, -20], [-22, -24], [-20, -28], [-10, -27], [4, -27], [9, -38], [8, -44], [13, -42], [21, -34], [20, -30], [14, -31], [13, -20], [16, -8], [26, 0], [12, -4], [0, -5], [-12, -4]], [[-11, -8], [-10, -18], [6, -18], [9, -8]]],
}
const fig = (L, name, x, y, s = 1, { a = 1, flip = 1, rot = 0 } = {}) => { if (L.p === 1 && y > 800 && y < 890) s *= 1.36; const c = Math.cos(rot), q = Math.sin(rot); L.lace(FIG[name].map(P => P.map(([u, v]) => { u *= s * flip; v *= s; return [x + u * c - v * q, y + u * q + v * c] })), a, .15) }
function pretzel(L, x, y, s, a = 1) {
  const o = []; for (let i = 0; i <= 40; i++) { const t = lerp(-.12, 1.12, i / 40) * Math.PI * 2 - Math.PI / 2, k = 1 + .32 * Math.cos(2 * t); o.push([x + Math.sin(t * 1.0) * s * k * .98 * Math.cos(.0), y - Math.cos(t * 1.0) * s * .78 + Math.sin(t * 2) * s * .1]) }
  L.lace([arc(x - s * .42, y - s * .12, s * .56, s * .52), arc(x - s * .42, y - s * .12, s * .33, s * .3)], a); L.lace([arc(x + s * .42, y - s * .12, s * .56, s * .52), arc(x + s * .42, y - s * .12, s * .33, s * .3)], a)
  L.strip(bez([x - s * .85, y + s * .1], [x - s * .7, y + s * .9], [x + s * .1, y + s * .8], [x + s * .3, y + s * .1]), s * .2, s * .16, a); L.strip(bez([x + s * .85, y + s * .1], [x + s * .7, y + s * .9], [x - s * .1, y + s * .8], [x - s * .3, y + s * .1]), s * .2, s * .16, a)
}
const curl = (L, x, y, r, dir = 1, a0 = 0, w = 4, a = 1) => L.strip(spiral(x, y, r, 1.35, dir, a0), w, w * .5, a)
// wrought iron arm that carries a sign; returns nothing, d = direction
function signArm(L, x, y, len, d, a = 1) {
  L.strip([[x, y], [x + d * len, y - 3]], 4.5, 3, a); L.strip(bez([x, y + len * .55], [x + d * len * .1, y + len * .2], [x + d * len * .5, y + len * .3], [x + d * len * .72, y]), 3.4, 2, a)
  curl(L, x + d * len * .28, y + len * .13, len * .13, d, 0, 3, a); curl(L, x + d * (len + 7), y - 7, 9, -d, Math.PI / 2, 3, a); L.strip([[x, y - 12], [x, y + len * .62]], 5, 5, a); L.sheet(star(x + d * len * .55, y - 11, 7, 2.6, 4), a)
}

/* ------------------------------------------------------------------ windows and houses */
// A window is a hole. Behind it the set draws a warm white pane when the lamps are lit.
function win(L, S, q, o = {}) {      // q = four corners tl,tr,br,bl
  const [A, B, C, D] = q, at = (u, v) => [lerp(lerp(A[0], B[0], u), lerp(D[0], C[0], u), v), lerp(lerp(A[1], B[1], u), lerp(D[1], C[1], u), v)]
  const w = Math.hypot(B[0] - A[0], B[1] - A[1]), h = Math.hypot(D[0] - A[0], D[1] - A[1]), fr = o.frame ?? .4, m = 5 / w, n = 5 / h
  let hole = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)]
  if (o.arch) { hole = [at(0, 1), at(0, .34)]; for (let i = 1; i < 8; i++) { const a = Math.PI * (1 - i / 8); hole.push(at(.5 + Math.cos(a) * .5, .34 - Math.sin(a) * .34)) } hole.push(at(1, .34), at(1, 1)) }
  if (fr) { L.sheet(o.arch ? arc(...at(.5, .36), w * .62, h * .42, Math.PI, TAU, 9).concat([at(1 + m, 1 + n), at(-m, 1 + n)]) : [at(-m, -n * 1.4), at(1 + m, -n * 1.4), at(1 + m, 1 + n), at(-m, 1 + n)], fr); L.sheet([at(-m * 2.2, 1 + n * .4), at(1 + m * 2.2, 1 + n * .4), at(1 + m * 1.6, 1 + n * 2), at(-m * 1.6, 1 + n * 2)], .55) }
  if (o.shut) for (const s of o.shut === 1 ? [-1] : [-1, 1]) { const u0 = s < 0 ? -.52 : 1.04, k = [at(u0, -.04), at(u0 + .48, .02), at(u0 + .48, 1.0), at(u0, 1.05)]; L.sheet(k, .55); const c = at(u0 + .24, .28), z = w * .07; L.cut([[c[0], c[1] + z * 1.6], [c[0] - z * 1.3, c[1]], [c[0] - z * .7, c[1] - z], [c[0], c[1] - z * .3], [c[0] + z * .7, c[1] - z], [c[0] + z * 1.3, c[1]]], .9); for (let i = 0; i < 4; i++) L.slit([at(u0 + .08, .5 + i * .11), at(u0 + .4, .51 + i * .11)], 1.6, 1.6, .5) }
  L.cut(hole, 1)
  const path = new Path2D(); hole.forEach((p, i) => i ? path.lineTo(p[0], p[1]) : path.moveTo(p[0], p[1])); path.closePath()
  const c = at(.5, .5); S.windows.push({ path, x: c[0], y: c[1], r: Math.max(w, h), k: L.r(), dark: !!o.dark, L })
  L.sheet(hole, o.tissue ?? .1); if (L === S.main && C[1] > 800) L.opaque(hole)
  L.inside(hole, () => {
    if (o.cur) { for (const s of [0, 1]) { const e = s ? 1 : 0, d = s ? -1 : 1; L.sheet([at(e, 0), at(e + d * .46, 0), at(e + d * .34, .4), at(e + d * .1, .7), at(e, 1)], .42); L.sheet([at(e, 0), at(e + d * .3, 0), at(e + d * .16, .5), at(e, .8)], .3) } }
    if (o.who) fig(L, o.who, ...at(o.whoU ?? .5, 1), (o.whoS ?? .9) * h / 55, { flip: o.whoFlip || 1 })
    const b = o.bar ?? 2.6
    if (o.kind === 'lattice') { for (let i = -5; i < 9; i++) { L.strip([at(i / 5, 0), at(i / 5 + h / w * .9, 1)], 1.3, 1.3, .9); L.strip([at(i / 5 + h / w * .9, 0), at(i / 5, 1)], 1.3, 1.3, .9) } }
    else if (o.kind === 'six') { L.strip([at(.5, 0), at(.5, 1)], b, b, .95); L.strip([at(0, .34), at(1, .33)], b * .8, b * .8, .95); L.strip([at(0, .67), at(1, .66)], b * .8, b * .8, .95) }
    else if (o.kind === 'sun') { for (let i = 0; i < 6; i++) { const a = Math.PI + i * Math.PI / 5; L.strip([at(.5, .36), [at(.5, .36)[0] + Math.cos(a) * w, at(.5, .36)[1] + Math.sin(a) * w]], 1.8, 1.8, .95) } L.strip([at(0, .37), at(1, .36)], b, b, .95); L.strip([at(.5, .36), at(.5, 1)], b, b, .95) }
    else if (o.kind !== 'none') { L.strip([at(.51, 0), at(.49, 1)], b, b, .95); L.strip([at(0, .38), at(1, .4)], b, b, .95) }
  })
  if (o.box) { L.sheet([at(-.1, 1.04), at(1.1, 1.04), at(1.02, 1.26), at(-.02, 1.26)], .8); for (let i = 0; i < 6; i++) { const p = at(i / 5, 1.04), t = 6 + L.r() * 8; L.strip([p, [p[0] + (L.r() - .5) * 8, p[1] - t]], 1.6, 1, .85); L.sheet(star(p[0] + (L.r() - .5) * 6, p[1] - t, 4.4, 2, 5, L.r()), .85) } }
}
function tiles(L, pts, rowH, a) {     // roof tiles cut as scallops, each row lies over the next
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]) }
  L.inside(pts, () => {
    const w = rowH * 1.25; let k = 0
    for (let y = y0; y < y1 + rowH; y += rowH, k++) {
      const row = [[x0 - w, y - 3]], n = Math.ceil((x1 - x0) / w) + 3
      for (let i = 0; i < n; i++) { const x = x0 - w + i * w + (k % 2 ? w / 2 : 0), d = (L.r() - .5) * 3, miss = L.r() < .025 ? -rowH * .7 : 0; row.push([x + 1, y + rowH * .55 + d + miss], [x + w * .25, y + rowH + d + miss], [x + w * .72, y + rowH + d + miss], [x + w - 1, y + rowH * .55 + d + miss]) }
      row.push([x1 + w * 2, y - 3]); L.sheet(row, a, .2, 60)
    }
  })
}
function house(L, S, o) {
  const { x, w, h, lean = 0, flare = 0, a = .4, base = GROUND } = o, M = (u, v) => [x + u * w + (u - .5) * flare * v / h + lean * v / h, base - v], r = L.r
  const body = [M(0, 0), M(0, h * .34), [M(0, h * .34)[0] - 7, base - h * .35], M(0, h), M(1, h), [M(1, h * .34)[0] + 7, base - h * .35], M(1, h * .34), M(1, 0)]
  L.sheet(body, a, 1.1); const solid = L === S.main; if (solid) L.opaque(body)
  if (solid) L.inside(body, () => { const k = r() < .5 ? 0 : 1, f = (u, v) => M(k ? 1 - u : u, v); L.sheet([f(-.1, h), f(.62 + r() * .2, h), f(.1, h * (.36 + r() * .1)), f(-.1, h * .5)], .085); L.sheet([f(-.1, h * 1.0), f(.36 + r() * .15, h), f(-.02, h * .62)], .085); L.sheet([f(1.1, 0), f(.42 + r() * .2, 0), f(1.1, h * .34)], .07); for (let i = 0; i < 4 + h / 90; i++) { const u = .06 + r() * .84, v = h * (.06 + r() * .88), c = M(u, v); L.strip([c, [c[0] + 6, c[1] + 5], [c[0] + 3, c[1] + 13], [c[0] + 9, c[1] + 20 + r() * 12]], 1.6, .5, .3); if (r() < .6) for (let j = 0; j < 3; j++) L.sheet(box(c[0] + 14 + (j % 2) * 7, c[1] + j * 7, 12, 5), .13, .4) } })
  L.sheet([M(-.02, h * .335), M(1.02, h * .345), M(1.015, h * .315), M(-.015, h * .305)], .4)
  // roof
  const rh = o.rh ?? w * .7, e = o.eave ?? 16, A = M(0, h), B = M(1, h), top = [(A[0] + B[0]) / 2 + lean * rh / h + (o.tip || 0), A[1] - rh], ra = o.ra ?? a + .14
  if (o.roof === 'step') { const n = 5, P = [[A[0] - 4, A[1] + 6]]; for (let i = 0; i < n; i++) { const k = i / n, k1 = (i + 1) / n; P.push([lerp(A[0] - 4, top[0] - 12, k), lerp(A[1], top[1], k1) + 4], [lerp(A[0] - 4, top[0] - 12, k1), lerp(A[1], top[1], k1)]) } for (let i = n - 1; i >= 0; i--) { const k = i / n, k1 = (i + 1) / n; P.push([lerp(B[0] + 4, top[0] + 12, k1), lerp(B[1], top[1], k1)], [lerp(B[0] + 4, top[0] + 12, k), lerp(B[1], top[1], k1) + 4]) } P.push([B[0] + 4, B[1] + 6]); L.sheet(P, a + .04, 1); if (solid) L.opaque(P); L.sheet([[top[0] - 3, top[1]], [top[0], top[1] - 34], [top[0] + 3, top[1]]], .8); L.sheet(arc(top[0], top[1] - 20, 6), .8) }
  else if (o.roof === 'bell') { const P = [[A[0] - 6, A[1] + 6]].concat(bez([A[0] - 6, A[1]], [A[0] + w * .02, A[1] - rh * .5], [A[0] + w * .3, A[1] - rh * .2], [top[0] - w * .16, top[1] + rh * .3]), arc(top[0], top[1] + rh * .26, w * .16, rh * .24, Math.PI, TAU, 9), bez([top[0] + w * .16, top[1] + rh * .3], [B[0] - w * .3, B[1] - rh * .2], [B[0] - w * .02, B[1] - rh * .5], [B[0] + 6, B[1]]), [[B[0] + 6, B[1] + 6]]); L.sheet(P, a + .04, .6); if (solid) L.opaque(P); curl(L, A[0] + 14, A[1] - 16, 17, 1, Math.PI, 5, .5); curl(L, B[0] - 14, B[1] - 16, 17, -1, 0, 5, .5) }
  else if (o.roof === 'side') { const P = [[A[0] - e, A[1] + 9], [A[0] + w * .1 + lean * .2, top[1]], [B[0] - w * .07 + lean * .2, top[1] - 8], [B[0] + e, B[1] + 9]]; L.sheet(P, ra - .1, 1); if (solid) L.opaque(P); tiles(L, P, 15, .13); L.strip([[P[1][0] - 7, P[1][1]], [(P[1][0] + P[2][0]) / 2, P[1][1] + 3], [P[2][0] + 7, P[2][1]]], solid ? 8 : 5, solid ? 8 : 5, solid ? .66 : a) }
  else if (o.roof !== 'none') { const P = [[A[0] - e, A[1] + 12], top, [B[0] + e, B[1] + 12]]; L.sheet(P, a + .02, 1); if (solid) L.opaque(P); if (o.tiled) tiles(L, P, 15, .13); const bw = solid ? 12 : Math.min(8, w * .075), ba = solid ? .56 : a * .75; L.strip([[A[0] - e - 4, A[1] + 16], [lerp(A[0], top[0], .5) + 5, lerp(A[1], top[1], .5) + 4], [top[0] + 3, top[1] - 7]], bw, bw * .7, ba); L.strip([[B[0] + e + 4, B[1] + 16], [lerp(B[0], top[0], .5) - 5, lerp(B[1], top[1], .5) + 4], [top[0] - 3, top[1] - 7]], bw, bw * .7, ba); L.strip([top, [top[0], top[1] - 26]], solid ? 4 : 2.6, 1, solid ? .8 : a * 1.6) }
  // timber framing
  if (o.timber) {
    const ta = o.ta ?? .3, T = (u0, v0, u1, v1, t = 8) => L.strip([M(u0, v0), [lerp(M(u0, v0)[0], M(u1, v1)[0], .5) + (r() - .5) * 3, lerp(M(u0, v0)[1], M(u1, v1)[1], .5) + (r() - .5) * 3], M(u1, v1)], t, t * .9, ta)
    const v0 = h * .345, n = o.timber, rows = o.rows || 2
    for (let i = 0; i <= n; i++) T(i / n * .96 + .02, v0, i / n * .96 + .02, h, 8)
    for (let k = 0; k <= rows; k++) T(0, lerp(v0, h, k / rows) - 3, 1, lerp(v0, h, k / rows) - 3 + (r() - .5) * 6, 9)
    for (let k = 0; k < rows; k++) for (let i = 0; i < n; i++) if ((i + k) % 2 === (o.par || 0)) { const a0 = lerp(v0, h, k / rows), a1 = lerp(v0, h, (k + 1) / rows), u0 = i / n * .96 + .02, u1 = (i + 1) / n * .96 + .02; T(u0, a0, u1, a1, 6); if (r() < .6) T(u1, a0, u0, a1, 6) }
  }
  for (const [u, v, ww, hh, k] of o.wins || []) { const c = M(u, v), j = () => (r() - .5) * 5, sk = (lean + flare * (u - .5) * .5) / h * hh; win(L, S, [[c[0] - ww / 2 + sk + j(), c[1] - hh + j()], [c[0] + ww / 2 + sk + j(), c[1] - hh + j()], [c[0] + ww / 2 + j() * .6, c[1] + j() * .6], [c[0] - ww / 2 + j() * .6, c[1] + j() * .6]], k) }
  return { M, top }
}
function door(L, S, x, y, w, h, o = {}) {
  L.sheet(arc(x, y - h * .68, w * .66, h * .42, Math.PI, TAU, 9).concat([[x + w * .66, y], [x - w * .66, y]]), .35); L.sheet(arc(x, y - h * .68, w * .52, h * .32, Math.PI, TAU, 9).concat([[x + w * .52, y], [x - w * .52, y]]), o.a ?? .45)
  win(L, S, [[x - w * .34, y - h * .86], [x + w * .34, y - h * .86], [x + w * .34, y - h * .5], [x - w * .34, y - h * .5]], { arch: 1, kind: o.kind || 'sun', frame: 0, ...o.win })
  for (const s of [-1, 1]) L.slit([[x + s * w * .32, y - h * .42], [x + s * w * .3, y - h * .08]], 2, 2, .5); L.slit([[x - w * .3, y - h * .08], [x + w * .3, y - h * .08]], 2, 2, .5); L.slit([[x - w * .3, y - h * .43], [x + w * .3, y - h * .42]], 2, 2, .5)
  L.cut(arc(x + w * .38, y - h * .4, 2.6), .9); L.sheet([[x - w * .8, y + 2], [x - w * .72, y - 6], [x + w * .72, y - 7], [x + w * .8, y + 2]], .6)
}
function chimney(L, x, y, w, h, a, o = {}) { L.sheet([[x - w / 2, y], [x - w * .42 + (o.lean || 0), y - h], [x + w * .42 + (o.lean || 0), y - h], [x + w / 2, y]], a); const t = x + (o.lean || 0); L.sheet(box(t - w * .62, y - h - 7, w * 1.24, 9), a); for (const i of o.pots || [0]) L.sheet([[t + i * w * .4 - 5, y - h - 6], [t + i * w * .4 - 7, y - h - 24], [t + i * w * .4 + 7, y - h - 24], [t + i * w * .4 + 5, y - h - 6]], a); for (let i = 1; i < h / 12; i++) L.slit([[x - w * .4 + (o.lean || 0) * i * 12 / h, y - i * 12], [x + w * .4 + (o.lean || 0) * i * 12 / h, y - i * 12 + 1]], 1.2, 1.2, .3) }

/* ------------------------------------------------------------------ plants, lamps, ground */
function crown(L, cx, cy, R, a) {     // a round of lace: scalloped edge, rings of leaf holes, a rosette
  const r = L.r, n = Math.round(R / 5.5) + 5, H = [], E = []; const sq = .82 + r() * .3
  for (let i = 0; i < n * 4; i++) { const t = i / (n * 4) * TAU, k = R * (1 + (i % 4 === 0 ? -.09 : i % 4 === 2 ? .05 : 0) + (r() - .5) * .04); E.push([cx + Math.cos(t) * k, cy + Math.sin(t) * k * sq]) }
  H.push(E); const a0 = r() * TAU
  for (const [q, m, l, w] of [[.72, n, .2, .13], [.45, Math.round(n * .66), .2, .13], [.2, 6, .18, .13]]) for (let i = 0; i < m; i++) { const t = a0 + (i + (q < .5 ? .5 : 0)) / m * TAU; H.push(drop(cx + Math.cos(t) * R * q, cy + Math.sin(t) * R * q * sq, t + .25, R * l, R * w)) }
  H.push(arc(cx, cy, R * .08, R * .08, 0, TAU, 7)); L.lace(H, a, .2)
}
function tree(L, x, y, h, a, o = {}) {
  const r = L.r, lean = o.lean || 0, tips = []
  const grow = (px, py, ang, len, w, d) => { const b = (r() - .5) * .5, m = [px + Math.cos(ang + b) * len * .5, py + Math.sin(ang + b) * len * .5], e = [px + Math.cos(ang) * len, py + Math.sin(ang) * len]; L.strip(bez([px, py], m, m, e, 6), w, w * .55, a); if (d <= 0) { tips.push([e[0], e[1], len]); return } const n = d > 2 ? 2 : 2 + (r() < .4); for (let i = 0; i < n; i++) grow(e[0], e[1], ang + (i - (n - 1) / 2) * (.75 + r() * .4) + (r() - .5) * .3, len * (.66 + r() * .16), w * .56, d - 1) }
  L.sheet([[x - h * .07, y + 4], [x - h * .03, y - h * .06], [x + h * .03, y - h * .06], [x + h * .08, y + 4]], a)
  grow(x, y, -Math.PI / 2 + lean, h * .36, h * .07, o.depth ?? 3)
  if (o.bare) for (const t of tips) { L.strip([[t[0], t[1]], [t[0] + (r() - .5) * 22, t[1] - 8 - r() * 16]], 2, .6, a) }
  else for (const t of tips) crown(L, t[0], t[1], h * (.085 + r() * .06), a * (o.leaf ?? .8))
  return tips
}
function tuft(L, x, y, h, a = 1, n = 7) { for (let i = 0; i < n; i++) { const d = (i - (n - 1) / 2) / n, l = h * (.5 + L.r() * .6); L.strip(bez([x + d * h * .35, y + 3], [x + d * h * .4, y - l * .5], [x + d * h * .8, y - l * .9], [x + d * h * 1.7, y - l * (.95 - Math.abs(d) * .7)], 5), h * .08, .5, a) } }
function fern(L, x, y, h, dir, a = 1) { const P = bez([x, y], [x + dir * h * .1, y - h * .6], [x + dir * h * .4, y - h], [x + dir * h * .95, y - h * .8], 13); L.strip(P, 4, 1, a); for (let i = 1; i < 13; i++) { const k = 1 - i / 14, p = P[i], q = P[i - 1], t = Math.atan2(p[1] - q[1], p[0] - q[0]); for (const s of [-1, 1]) L.sheet(drop(p[0], p[1], t + s * 1.15, h * .26 * k + 4, h * .1 * k + 2), a, .1) } }
function lamppost(L, S, x, y, h, a = .92) {
  L.sheet([[x - 17, y + 2], [x - 14, y - 8], [x - 8, y - 12], [x - 6, y - 40], [x - 9, y - 44], [x - 3.4, y - 50], [x - 2.6, y - h + 52], [x + 2.6, y - h + 52], [x + 3.4, y - 50], [x + 9, y - 44], [x + 6, y - 40], [x + 8, y - 12], [x + 14, y - 8], [x + 17, y + 2]], a)
  const t = y - h; for (const s of [-1, 1]) { curl(L, x + s * 13, t + 66, 11, s, Math.PI / 2 * (1 - s) + Math.PI, 3, a); L.sheet(drop(x, y - h * .55, s > 0 ? -.4 : Math.PI + .4, 15, 9), a) } L.sheet(arc(x, y - h * .55, 5), a)
  L.sheet([[x - 13, t + 50], [x - 21, t + 8], [x + 21, t + 8], [x + 13, t + 50]], a); L.sheet([[x - 26, t + 10], [x - 12, t - 8], [x - 4, t - 12], [x, t - 26], [x + 4, t - 12], [x + 12, t - 8], [x + 26, t + 10]], a)
  const g = [[x - 10, t + 46], [x - 16.5, t + 12], [x + 16.5, t + 12], [x + 10, t + 46]]; L.cut(g, 1); L.sheet(g, .12); L.strip([[x - 1, t + 10], [x, t + 48]], 2, 2, a); L.strip([[x - 14, t + 28], [x + 14, t + 28]], 1.6, 1.6, a)
  S.lamps.push({ x, y: t + 29 })
}
function floorSheet(L, S, x0, x1, o = {}) {   // the black card the actors stand on, with cobbles cut into it as thin slits of light
  const r = L.r, y0 = o.y || GROUND, P = [[x0, 1010]]; for (let x = x0; x <= x1; x += 13) P.push([x, y0 - 1 + (o.cob === false ? Math.sin(x * .05) * 1.5 + (r() - .5) * 2 : ((x / 13) & 1) ? -1.5 : 1.6)]); P.push([x1, y0], [x1, 1010]); L.sheet(P, o.a ?? .93, .1)
  if (o.cob !== false) for (let k = 0; k < 3; k++) { const y = y0 + 9 + k * 12, w = 25 + k * 7; for (let x = x0 + (k % 2) * w / 2; x < x1; x += w) { if (r() < .1 + k * .2) continue; const q = w * (.4 + r() * .06); L.slit(arc(x + (r() - .5) * 4, y + 4, q, 7 + k, Math.PI * 1.06, Math.PI * 1.94, 6), 1.8, .7, .62 - k * .14) } }
}
function burrow(L, S, x, y, w, h, o = {}) {   // a lit hole under the street, the world of the small ones
  const P = arc(x, y, w / 2, h / 2, 0, TAU, 26).map(([a, b], i) => [a + (L.r() - .5) * 6, Math.min(b, y + h * .36) + (L.r() - .5) * 2.5]); L.cut(P, .5, 1.5); const Q = P.map(([a, b]) => [x + (a - x) * .95, y + (b - y) * .9]); L.cut(Q, 1, 1); L.sheet(Q, .14); L.opaque(Q)
  const path = new Path2D(); Q.forEach((p, i) => i ? path.lineTo(p[0], p[1]) : path.moveTo(p[0], p[1])); path.closePath(); S.windows.push({ path, x, y, r: w, k: L.r(), L, dark: o.dark })
  return y + h * .33
}
const root = (L, x, y, l, d = 1) => L.slit(bez([x, y], [x + d * 6, y + l * .4], [x - d * 10, y + l * .6], [x + d * 8, y + l], 8), 2.4, .5, .5)

function ivy(L, x, y0, y1, w, a = .6) { const r = L.r; for (let k = 0; k < 3; k++) { let px = x + (k - 1) * w * .22, y = y0; const P = [[px, y]]; const end = lerp(y0, y1, k === 1 ? 1 : .55 + r() * .3); while (y > end) { y -= 13 + r() * 9; px += (r() - .5) * w * .34 + (x - px) * .12; P.push([px, y]) } L.strip(P, 3, 1, a); for (let i = 1; i < P.length; i++) { const s = 1 - i / P.length * .5; for (const d of [-1, 1]) if (r() < .85) { const t = (d < 0 ? Math.PI : 0) + (r() - .5) * 1.4, l = (9 + r() * 8) * s, qx = P[i][0], qy = P[i][1]; L.sheet([[qx, qy], [qx + Math.cos(t - .7) * l * .6, qy + Math.sin(t - .7) * l * .6], [qx + Math.cos(t - .3) * l * .62, qy + Math.sin(t - .3) * l * .62], [qx + Math.cos(t) * l * 1.15, qy + Math.sin(t) * l * 1.15], [qx + Math.cos(t + .3) * l * .62, qy + Math.sin(t + .3) * l * .62], [qx + Math.cos(t + .7) * l * .6, qy + Math.sin(t + .7) * l * .6]], a, .1) } } } }
function poster(L, x, y, w, h, rot, kind) { const c = Math.cos(rot), q = Math.sin(rot), m = P => P.map(([u, v]) => [x + u * c - v * q, y + u * q + v * c]); L.cut(m(box(-w / 2, -h / 2, w, h)), .8); L.lace([m(box(-w / 2, -h / 2, w, h)), m(box(-w / 2 + 2.4, -h / 2 + 2.4, w - 4.8, h - 4.8))], .5); if (kind === 'hand') L.sheet(m(HANDP.map(([a, b]) => [a * w / 150, h * .22 + b * h / 420])), .9, .1); else fig(L, kind, x, y + h * .22, w / 60, { a: .9 }); for (let i = 0; i < 2; i++) L.strip(m([[-w * .33 + i * 3, h * .3 + i * 6], [w * .33 - i * 4, h * .3 + i * 6]]), 2.2, 2.2, .75) ; L.cut(m([[w / 2 - 9, h / 2 + 1], [w / 2 + 1, h / 2 - 9], [w / 2 + 1, h / 2 + 1]]), .5) }
function nest(L, x, y, a = .85) { for (let i = 0; i < 16; i++) L.strip([[x - 22 + L.r() * 14, y - L.r() * 9], [x + 8 + L.r() * 16, y - L.r() * 9]], 1.8, 1, a); L.strip([[x + 2, y - 8], [x + 3, y - 34]], 1.8, 1.8, a); L.sheet([[x - 20, y - 36], [x - 8, y - 46], [x + 8, y - 44], [x + 13, y - 60], [x + 18, y - 64], [x + 23, y - 60], [x + 42, y - 54], [x + 22, y - 55], [x + 18, y - 42], [x + 8, y - 32], [x - 6, y - 32]], a, .2) }
function sweep(L, x, y, a = .92) { fig(L, 'man', x, y, 1, { a }); fig(L, 'hat', x, y - 44, .6, { a }); for (const d of [0, 9]) L.strip([[x + 12 + d, y], [x + 26 + d, y - 74]], 1.9, 1.9, a); for (let i = 1; i < 8; i++) L.strip([[x + 12 + i * 1.8, y - i * 9.4], [x + 21 + i * 1.8, y - i * 9.4]], 1.7, 1.7, a); L.strip([[x - 14, y - 22], [x - 24, y - 66]], 1.8, 1.8, a); for (let i = 0; i < 9; i++) { const t = -Math.PI / 2 - .25 + (i - 4) * .35; L.strip([[x - 24, y - 66], [x - 24 + Math.cos(t) * 11, y - 66 + Math.sin(t) * 11]], 1.4, .8, a) } }
const HANDP = [[-34, 0], [-28, -20], [-20, -40], [-30, -78], [-54, -112], [-62, -132], [-52, -140], [-38, -128], [-24, -108], [-30, -170], [-33, -204], [-24, -210], [-17, -200], [-10, -140], [-6, -190], [-4, -226], [6, -228], [10, -214], [9, -140], [18, -196], [24, -214], [33, -210], [33, -196], [24, -132], [36, -168], [44, -182], [51, -176], [49, -160], [36, -96], [26, -52], [22, -36], [28, -20], [34, 0]]
const FP = {}                          // the same figures as quick paths for things that live and move
const quick = (ctx, name, x, y, s, flip = 1) => { const p = FP[name] ||= (() => { const q = new Path2D(); for (const P of FIG[name]) { P.forEach(([a, b], i) => i ? q.lineTo(a, b) : q.moveTo(a, b)); q.closePath() } return q })(); ctx.save(); ctx.translate(x, y); ctx.scale(s * flip, s); ctx.fillStyle = '#000'; ctx.fill(p, 'evenodd'); ctx.restore() }
const perch = (S, x, y, s = .9, flip = 1, kind = 'crow') => S.birds.push({ x, y, s, flip, kind, tau: -1, k: (x * .37) % 1, d: 1 })
function drawBirds(S, ctx, cam, t, env, dt) {   // they sit, hop, look about; when the shadow of the hand touches them they are gone for a while
  const z = cam.zoom || 1; for (const b of S.birds) {
    const fx = (b.x - cam.x) * z + 600, fy = (b.y - 10 - cam.y) * z + 450
    if (b.tau < 0) { if (env.shade && fx > -20 && fx < 1220 && env.shade(fx, fy) > .3) { b.tau = -b.k * .25 + .0001; b.d = env.shade(fx + 50, fy) > env.shade(fx - 50, fy) ? -1 : 1; b.tau = Math.max(0, b.tau) } else { const h = Math.sin(t * .9 + b.k * 30), hop = Math.max(0, Math.sin(t * 7 + b.k * 9)) * (((t * .13 + b.k) % 1) > .93 ? 5 : 0); ctx.globalAlpha = .92; quick(ctx, b.kind, b.x, b.y - hop, b.s, h > .55 ? -b.flip : b.flip); continue } }
    b.tau += dt; const T = b.tau; if (T > 11.4 && env.shade && env.shade(fx, fy) > .2) b.tau = 11.4; let x, y, d = b.d
    if (T < 5) { const u = T; x = b.x + d * (u * 60 + u * u * 74); y = b.y - 12 - (95 * u + 34 * u * u) * (.8 + b.k * .4) + Math.sin(u * 5) * 8 } else if (T < 11.4) continue; else if (T < 14.4) { const u = 1 - (T - 11.4) / 3, e = u * u; x = b.x + d * e * 640; y = b.y - e * 330 - Math.sin(u * Math.PI) * 26; d = -d } else { b.tau = -1; b.flip = d > 0 ? 1 : -1; continue }
    const f = Math.sin(t * 21 + b.k * 7) * (T > 13.2 ? 1.1 : .9), s = b.s * 1.05; ctx.save(); ctx.translate(x, y); ctx.scale(s * d, s); ctx.rotate(T < 5 ? -.35 : .12); ctx.globalAlpha = .92; ctx.fillStyle = '#000'
    poly(ctx, [[20, -3], [11, -7], [2, -6], [-10, -3], [-24, -4], [-20, 2], [-6, 4], [6, 3], [12, 0]]); ctx.fill(); for (const q of [1, .72]) { poly(ctx, [[8, -4], [2 * q, -14 * f * q - 5], [-8, -31 * f * q - 3], [-13, -26 * f * q], [-13, -20 * f * q], [-18, -17 * f * q], [-10, -8 * f * q], [-9, 0]]); ctx.fill() } ctx.restore()
  }
  ctx.globalAlpha = 1
}
// somebody walks past the inside of a window now and then
const passer = (S, x, y, name, every, off, sc = 1) => { let w = null; return (ctx, t) => { if (!w) { let d = 1e9; for (const q of S.windows) { const k = Math.hypot(q.x - x, q.y - y); if (k < d) { d = k; w = q } } } const u = ((t + off) % every) / 4.2; if (u > 1) return; const dir = Math.floor((t + off) / every) % 2 ? 1 : -1; ctx.save(); ctx.clip(w.path); quick(ctx, name, w.x + dir * (u - .5) * (w.r + 70 * sc), w.y + w.r * .52 + Math.abs(Math.sin(u * 14)) * -2, sc, dir); ctx.restore() } }
// bunting between two houses
const bunting = (x0, y0, x1, y1, sag, n, a = .7) => (ctx, t, env) => { ctx.globalAlpha = a; ctx.fillStyle = ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5; const wi = env.wind || 0, P = u => [lerp(x0, x1, u), lerp(y0, y1, u) + Math.sin(u * Math.PI) * sag + Math.sin(t * 1.4 + u * 6) * 2.5]; ctx.beginPath(); for (let i = 0; i <= 24; i++) ctx.lineTo(...P(i / 24)); ctx.stroke(); ctx.beginPath(); for (let i = 0; i < n; i++) { const p = P((i + .2) / n), q = P((i + .8) / n), k = wi * 14 + Math.sin(t * 2.6 + i * 1.7) * 3.4; ctx.moveTo(...p); ctx.lineTo(...q); if (i % 2) ctx.lineTo((p[0] + q[0]) / 2 + k, (p[1] + q[1]) / 2 + 24); else { ctx.lineTo(q[0] + k * .8, q[1] + 20); ctx.lineTo((p[0] + q[0]) / 2 + k * .6, (p[1] + q[1]) / 2 + 13); ctx.lineTo(p[0] + k * .8, p[1] + 20) } ctx.closePath() } ctx.fill() }
// paper birds that cross the sky, wings are two folds
const flock = (n, y, v, s = 1) => (ctx, cam, t) => { ctx.fillStyle = '#000'; ctx.globalAlpha = .5; const X = ((t * v) % 2600) - 300 - (cam.x - 1200) * .12; ctx.beginPath(); for (let i = 0; i < n; i++) { const x = X - Math.abs(i - (n >> 1)) * 34 * s, yy = y + (i - (n >> 1)) * 17 * s + Math.sin(t * .9 + i) * 5, f = Math.sin(t * 6.5 + i * 1.3) * 8 * s; if (x < -40 || x > 1240) continue; ctx.moveTo(x + 9 * s, yy); ctx.lineTo(x + 1 * s, yy - 2 * s); ctx.lineTo(x - 5 * s, yy - 4 * s - f); ctx.lineTo(x - 5 * s, yy); ctx.lineTo(x - 12 * s, yy + 2 * s); ctx.lineTo(x - 4 * s, yy + 3 * s); ctx.lineTo(x - 9 * s, yy + 1 * s - f * .8); ctx.closePath() } ctx.fill(); ctx.globalAlpha = 1 }

/* ------------------------------------------------------------------ sky, clouds, glow */
function makeSky(S, sx, sy, { rays = 26, base = .84, disc = 62, tilt = .1, night = false } = {}) {
  const res = .8, W = 1480, H = 1120, c = mk(W * res, H * res), g = c.getContext('2d'), r = rnd(S.seed + 5), X = sx + 140, Y = sy + 110
  g.scale(res, res); g.fillStyle = `rgb(${base * 255 | 0},${base * 255 | 0},${base * 255 | 0})`; g.fillRect(0, 0, W, H)
  const q = g.createRadialGradient(X, Y, 20, X, Y, 980), wh = k => `rgba(255,255,255,${k})`; q.addColorStop(0, wh(.98)); q.addColorStop(.12, wh(.86)); q.addColorStop(.32, wh(.5)); q.addColorStop(.62, wh(.15)); q.addColorStop(1, wh(0)); g.fillStyle = q; g.fillRect(0, 0, W, H)
  g.fillStyle = '#000'   // rays: long wedges of tissue, they cross and get darker
  for (let i = 0; i < rays; i++) { const a = tilt + i / rays * TAU + (r() - .5) * .1, d = .035 + r() * .07, R = 1700, r0 = disc * (1.7 + r() * .9); g.globalAlpha = .028 + r() * .034; g.beginPath(); g.moveTo(X + Math.cos(a) * r0, Y + Math.sin(a) * r0); g.lineTo(X + Math.cos(a - d) * R, Y + Math.sin(a - d) * R); g.lineTo(X + Math.cos(a + d) * R, Y + Math.sin(a + d) * R); g.fill() }
  for (const [R, a] of [[disc * 5.4, .035], [disc * 3.5, .04], [disc * 2.2, .04]]) { g.globalAlpha = a; g.beginPath(); g.rect(0, 0, W, H); const P = arc(X, Y, R, R, 0, TAU, 30); P.forEach((p, i) => i ? g.lineTo(p[0] + (r() - .5) * 5, p[1] + (r() - .5) * 5) : g.moveTo(p[0], p[1])); g.closePath(); g.fill('evenodd') }
  if (disc && !night) {   // the lamp of the projector is the sun of this world: glass bulb, filament, two posts
    S.sun = { x: sx, y: sy, r: disc }; g.globalAlpha = 1; g.fillStyle = '#fff'; poly(g, arc(X, Y, disc * 1.05, disc * 1.05, 0, TAU, 40)); g.fill(); g.fillStyle = '#000'
    const ln = (p, w0, wm, al) => { g.globalAlpha = al; poly(g, ribbon(p, w0, w0, wm)); g.fill() }, D = disc
    ln(arc(X, Y, D, D, 0, TAU, 44), 1.6, 4.4, .17); ln(arc(X, Y, D * .8, D * .8, 2.5, 4.1, 14), .6, 5, .1); ln(arc(X, Y, D * .84, D * .84, -.5, .7, 12), .6, 3, .07)
    const f = [], n = 13; for (let i = 0; i <= n; i++) f.push([X + (i / n - .5) * D * .96, Y - D * .06 + (i === 0 || i === n ? D * .2 : (i % 2 ? -.19 : .1) * D) + Math.sin(i / n * Math.PI) * -D * .1]); ln(f, 2, 3, .42)
    for (const q of [-1, 1]) ln(bez([X + q * D * .48, Y + D * .14], [X + q * D * .44, Y + D * .4], [X + q * D * .14, Y + D * .5], [X + q * D * .13, Y + D * .97]), 2, 2.4, .26)
    ln([[X - D * .2, Y + D * .62], [X, Y + D * .57], [X + D * .2, Y + D * .62]], 2, 5, .2)
  }
  g.globalAlpha = .13; g.fillStyle = g.createPattern(fibres(), 'repeat'); g.fillRect(0, 0, W, H); S.sky = c; S.extra.push(c)
  S.drawSky = (ctx, cam) => { const z = 1 + ((cam.zoom || 1) - 1) * .16, dx = -(cam.x - S.cx) * .05, dy = -(cam.y - 450) * .05; ctx.drawImage(c, 600 - (740 + 0) * z + dx, 450 - (560) * z + dy, W * z, H * z) }
}
function cloudSprite(S, w, h, a, seed) {
  const s = 1, c = mk(w * s, h * s), L = Object.create(Plane.prototype); L.g = c.getContext('2d'); L.r = rnd(seed); L.g.fillStyle = '#000'; L.S = S; L.x0 = 0; L.x1 = w; L.y0 = 0; L.y1 = h; L.res = s; L.c = c; L.tex = .4
  const P = [], n = 6; P.push([w * .04, h * .8]); for (let i = 0; i < n; i++) { const x = lerp(w * .13, w * .87, i / (n - 1)), R = h * (.2 + .2 * Math.sin((i + .5) / n * Math.PI) + L.r() * .08); P.push(...arc(x, h * .62 - R * .45, w / n * .62, R, Math.PI * 1.02, Math.PI * 1.98, 7)) } P.push([w * .96, h * .8], [w * .7, h * .9], [w * .3, h * .88])
  L.torn(P, a, 3); const Q = P.map(([x, y]) => [w / 2 + (x - w / 2) * .72 + w * .05, h * .8 + (y - h * .8) * .62]); L.torn(Q, a * .8, 3); for (let i = 0; i < 3; i++) curl(L, w * (.3 + i * .2), h * (.62 + L.r() * .08), h * .13, i % 2 ? 1 : -1, 0, 3, a * .7)
  L.done(1.1); S.extra.push(L.c); return { c: L.c, w, h }
}
function glowSprite() { const c = mk(256, 256), g = c.getContext('2d'), q = g.createRadialGradient(128, 128, 0, 128, 128, 128); q.addColorStop(0, 'rgba(255,255,255,.85)'); q.addColorStop(.12, 'rgba(255,255,255,.5)'); q.addColorStop(.35, 'rgba(255,255,255,.18)'); q.addColorStop(.7, 'rgba(255,255,255,.045)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 256, 256); return c }
let GLOW = null, HAZE = null
function hazeSprite() { const c = mk(4, 330), g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 330); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(.35, 'rgba(255,255,255,.22)'); q.addColorStop(.75, 'rgba(255,255,255,.8)'); q.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = q; g.fillRect(0, 0, 4, 330); return c }
function puffSprite(S, seed) {       // smoke: torn rounds of tissue pasted over each other
  const c = mk(260, 240), L = Object.create(Plane.prototype); L.g = c.getContext('2d'); L.r = rnd(seed); L.S = S; L.x0 = 0; L.x1 = 260; L.y0 = 0; L.y1 = 240; L.res = 1; L.c = c; L.tex = .45
  const cauli = (cx, cy, R, n, al) => { const P = [], a0 = L.r() * TAU; for (let i = 0; i < n; i++) { const t = a0 + i / n * TAU, k = R * (.72 + L.r() * .22), b = R * (.36 + L.r() * .14); P.push(...arc(cx + Math.cos(t) * k, cy + Math.sin(t) * k * .88, b, b, t - 1.25, t + 1.25, 7)) } L.lace([P, ribbon(spiral(cx + R * .1, cy, R * .42, 1.4, L.r() < .5 ? 1 : -1, a0), 5, 2)], al, .6) }
  cauli(130, 120, 88, 9, .3); cauli(104, 132, 52, 7, .34); cauli(162, 104, 42, 7, .34); cauli(140, 160, 30, 6, .3)
  L.done(.6); S.extra.push(L.c); return { c: L.c, w: 260, h: 240 }
}

/* ------------------------------------------------------------------ rain that knows the hand */
const COLS = 100, CX0 = -60, CDX = 1320 / (COLS - 1), NOF = 1e6
class Rain {
  constructor(seed) {
    const n = this.n = 640, r = this.r = rnd(seed + 99); this.x = new Float32Array(n); this.y = new Float32Array(n); this.k = new Float32Array(n); this.on = new Uint8Array(n)
    for (let i = 0; i < n; i++) { this.x[i] = -200 + r() * 1600; this.y[i] = -900 * r() - 20; this.k[i] = r() }
    const m = this.m = 1000; this.px = new Float32Array(m); this.py = new Float32Array(m); this.vx = new Float32Array(m); this.vy = new Float32Array(m); this.life = new Float32Array(m); this.size = new Float32Array(m); this.kind = new Uint8Array(m); this.head = 0
    this.f = new Float32Array(COLS).fill(NOF); this.wet = new Float32Array(COLS); this.bead = new Float32Array(26); this.bv = new Float32Array(26); for (let i = 0; i < 26; i++) this.bead[i] = -999
    this.ends = [0, 1, 2, 3].map(() => ({ x: 0, y: 0, d: 1, on: 0 })); this.runs = 0; this.cam = null; this.wind = 0; this.amount = 0; this.has = false
  }
  dry() { this.life.fill(0); this.wet.fill(0); this.bead.fill(-999); for (const q of this.ends) q.on = 0 }   // after a cut no water hangs in the air
  spawn(x, y, vx, vy, life, size, kind) { const i = this.head = (this.head + 1) % this.m; this.px[i] = x; this.py[i] = y; this.vx[i] = vx; this.vy[i] = vy; this.life[i] = life; this.size[i] = size; this.kind[i] = kind }
  floorAt(x) { const u = (x - CX0) / CDX, i = Math.floor(u); if (i < 0 || i >= COLS - 1) return NOF; const a = this.f[i], b = this.f[i + 1]; return a === NOF ? b : b === NOF ? a : Math.abs(a - b) > 70 ? (u - i < .5 ? a : b) : lerp(a, b, u - i) }
  update(dt, env, S, cam) {
    const r = this.r, rain = env.rain || 0; this.amount = rain; this.wind = lerp(this.wind, env.wind || 0, 1 - Math.exp(-dt * 1.5))
    const z = cam.zoom || 1; if (this.cam) { const dx = -(cam.x - this.cam.x) * z, dy = -(cam.y - this.cam.y) * z; if (Math.abs(dx) + Math.abs(dy) < 300 && (dx || dy)) { for (let i = 0; i < this.n; i++) { this.x[i] += dx; this.y[i] += dy } for (let i = 0; i < this.m; i++) { this.px[i] += dx; this.py[i] += dy } } else if (Math.abs(dx) + Math.abs(dy) >= 300) this.dry() } else this.cam = {}
    this.cam.x = cam.x; this.cam.y = cam.y
    this.has = false; const F = this.f
    if (env.floor && (rain > .01 || this.life.some(l => l > 0))) for (let i = 0; i < COLS; i++) { const y = env.floor(CX0 + i * CDX); F[i] = y == null || y > 900 ? NOF : y; if (F[i] !== NOF) this.has = true }
    else F.fill(NOF)
    for (let i = 0; i < COLS; i++) this.wet[i] = clamp(this.wet[i] + (F[i] !== NOF ? rain * 1.6 : -2.5) * dt)
    const gy = fx => { const wx = (fx - 600) / z + cam.x, g = S.ground(wx); return g == null ? 960 : (g - cam.y) * z + 450 }
    // drops
    const slant = this.wind * 420, act = this.n * clamp(rain)
    for (let i = 0; i < this.n; i++) {
      const sp = (980 + this.k[i] * 420) * (.8 + .2 * z); let x = this.x[i] + slant * dt, y = this.y[i], y1 = y + sp * dt, dead = 0
      if (this.on[i] || y < -10) {
        if (this.has && y > -40) {
          const f = this.floorAt(x); if (f !== NOF && y < f + 6 && y1 >= f) { dead = 1; const s = this.k[i]; for (let q = 0; q < 3; q++) this.spawn(x + (r() - .5) * 6, f - 5, (r() - .5) * 190 + slant * .15, -70 - r() * 130, .22 + r() * .2, 1.2 + r() * 1.5, 0); if (s > .6) { const b = (r() * 26) | 0; if (this.bead[b] < -900) { this.bead[b] = x; this.bv[b] = 0 } } }
          else if (env.shade && f === NOF && this.on[i] && (i & 3) === 0 && env.shade(x, y1) > .6) dead = 1
        }
        if (!dead) { const g = gy(x); if (y1 >= g) { dead = 1; if (this.on[i] && x > -20 && x < 1220) { if (g < 930) { for (let q = 0; q < 2; q++) this.spawn(x, g - 1, (r() - .5) * 120, -40 - r() * 95, .2 + r() * .14, 1 + r(), 0); this.spawn(x, g + 2 + r() * 14, 0, 0, .3, 5 + r() * 9, 2) } } } }
      } else dead = 1
      if (dead) { y1 = -30 - r() * 260; x = -260 + r() * 1720 - this.wind * 260; this.k[i] = r(); this.on[i] = i < act ? 1 : 0 }
      this.x[i] = x; this.y[i] = y1
    }
    // ends of every wet stretch: where the water leaves the hand
    let e = 0; this.ends.forEach(q => q.on = Math.max(0, q.on - dt * 5))
    if (this.has) {
      let a = -1; const runs = []; for (let i = 0; i <= COLS; i++) { const ok = i < COLS && F[i] !== NOF; if (ok && a < 0) a = i; if (!ok && a >= 0) { if (i - a >= 3) runs.push([a, i - 1]); a = -1 } }
      runs.sort((p, q) => (q[1] - q[0]) - (p[1] - p[0]))
      for (const [i0, i1] of runs.slice(0, 2)) for (const s of [-1, 1]) {
        const i = s < 0 ? i0 : i1; if (i === 0 || i === COLS - 1) { e++; continue }
        let inn = CX0 + i * CDX, out = inn + s * CDX, y = F[i]; for (let k = 0; k < 5; k++) { const m = (inn + out) / 2, v = env.floor(m); if (v != null && v < 900) { inn = m; y = v } else out = m }
        // where the arm goes down steeply the water jumps off at the shoulder of the edge instead of at the far end
        let top = NOF; for (let k = i0; k <= i1; k++) top = Math.min(top, F[k]); let steep = false
        if (y > top + 150) { let k = i; while (k !== (s < 0 ? i1 : i0) && F[k] > top + 74) k -= s; inn = CX0 + (k + s * .7) * CDX; y = this.floorAt(inn); if (y === NOF) y = F[k]; steep = true }
        const q = this.ends[e++]; q.x = inn + s * 2; q.y = y; q.d = s; q.steep = steep; q.g = gy(q.x + (steep ? s * 40 : s * 6)); const w = this.wet[i]; q.on = Math.max(q.on, w * clamp(rain * 1.5)); q.i = i
        const rate = 150 * q.on * dt; let n = Math.floor(rate + r()); while (n-- > 0) this.spawn(q.x + (r() - .5) * 5, q.y + r() * 16, s * (steep ? 46 + r() * 60 : 5 + r() * 13) + slant * .05, 30 + r() * 130, 1.8, 1.5 + r() * 2, 1)
      }
    }
    // beads run along the edge to the lower side
    for (let b = 0; b < 26; b++) { let x = this.bead[b]; if (x < -900) continue; const f = this.floorAt(x); if (f === NOF) { this.bead[b] = -999; continue } const sl = (this.floorAt(x + 12) - this.floorAt(x - 12)) / 24; const bias = Math.abs(sl) < .06 ? ((b & 1) ? 1 : -1) * .16 : 0; this.bv[b] = clamp(this.bv[b] + (clamp(sl, -1, 1) + bias) * 900 * dt, -420, 420); this.bead[b] = x + this.bv[b] * dt }
    // droplets and strings
    for (let i = 0; i < this.m; i++) { if (this.life[i] <= 0) continue; this.life[i] -= dt; if (this.kind[i] === 2) continue; this.vy[i] += 1150 * dt; this.px[i] += this.vx[i] * dt; this.py[i] += this.vy[i] * dt; if (this.vy[i] > 0) { const g = gy(this.px[i]); if (this.py[i] > g) { if (this.kind[i] === 1) { for (let q = 0; q < 2; q++) this.spawn(this.px[i], g - 1, (r() - .5) * 170, -60 - r() * 120, .2 + r() * .15, 1.2 + r(), 0); if (r() < .3) this.spawn(this.px[i], g + 3 + r() * 6, 0, 0, .35, 8 + r() * 14, 2) } this.life[i] = 0 } } }
  }
  back(ctx, t) {      // the rain far behind: grey tissue strips, no physics
    const a = this.amount; if (a < .01) return; const s = this.wind * .4; ctx.fillStyle = '#000'; ctx.globalAlpha = .24 * Math.min(1, a * 1.4); ctx.beginPath()
    for (let i = 0; i < 130 * a; i++) { const k = (i * .61803) % 1, y = ((t * (620 + k * 200) + k * 5113 + i * 97) % 1000) - 80, x = ((i * 137.5 + k * 300 + y * s) % 1360 + 1360) % 1360 - 80, l = 34 + k * 40, f = this.has ? this.floorAt(x) : NOF; if (y > 700 + k * 60 || y > f) continue; ctx.moveTo(x, y); ctx.lineTo(x + l * s, y + l); ctx.lineTo(x + l * s + 1.6, y + l); ctx.lineTo(x + 1.2, y) }
    ctx.fill(); ctx.globalAlpha = 1
  }
  front(ctx, t) {
    const a = this.amount, s = this.wind * 420 / 1180; ctx.fillStyle = '#fff'
    if (a > .01) for (const [q, al, w] of [[0, .8, 2.3], [1, .4, 1.3]]) {
      ctx.globalAlpha = al; ctx.beginPath()
      for (let i = q; i < this.n; i += 2) { if (!this.on[i]) continue; const x = this.x[i], y = this.y[i]; if (y < -60 || x < -60 || x > 1260) continue; const l = (30 + this.k[i] * 42) * (q ? .8 : 1), ww = w * (.7 + this.k[i] * .6); ctx.moveTo(x - ww / 2, y); ctx.lineTo(x - l * s, y - l); ctx.lineTo(x - l * s + ww * .4, y - l); ctx.lineTo(x + ww / 2, y - 1) }
      ctx.fill()
    }
    // droplets: little diamonds, and long drops in the strings
    for (const kind of [0, 1]) { ctx.globalAlpha = kind ? .92 : .95; ctx.beginPath(); for (let i = 0; i < this.m; i++) { if (this.life[i] <= 0 || this.kind[i] !== kind) continue; const x = this.px[i], y = this.py[i], q = this.size[i]; if (kind) { const l = clamp(this.vy[i] * .034, 5, 26), dx = this.vx[i] * .034; ctx.moveTo(x - dx, y - l); ctx.lineTo(x + q * .62, y - q); ctx.lineTo(x, y + q); ctx.lineTo(x - q * .62, y - q) } else { ctx.moveTo(x, y - q * 1.4); ctx.lineTo(x + q, y); ctx.lineTo(x, y + q * 1.2); ctx.lineTo(x - q, y) } } ctx.fill() }
    // rings on the ground
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.1; ctx.globalAlpha = .4; ctx.beginPath(); for (let i = 0; i < this.m; i++) if (this.life[i] > 0 && this.kind[i] === 2) { const k = 1 - this.life[i] / .35, w = this.size[i] * (.3 + k); ctx.moveTo(this.px[i] + w, this.py[i]); ctx.ellipse(this.px[i], this.py[i], w, w * .22, 0, 0, TAU) } ctx.stroke()
    if (this.has) {
      // the skin of water on the edge of the hand
      ctx.globalAlpha = .9; ctx.beginPath(); let pen = false
      const F = this.f, W = i => Math.min(this.wet[i], this.wet[Math.min(COLS - 1, i + 1)])
      for (let i = 0; i < COLS - 1; i++) { if (F[i] === NOF || F[i + 1] === NOF || Math.abs(F[i] - F[i + 1]) > 44 || W(i) < .08) { pen = false; continue }
        for (let k = 0; k < 3; k++) { const u = k / 3, x = CX0 + (i + u) * CDX, y = lerp(F[i], F[i + 1], u) - 3.2 - Math.sin(x * .09 - t * 7) * .9 - Math.sin(x * .031 + t * 4) * .8; pen ? ctx.lineTo(x, y) : ctx.moveTo(x, y); pen = true } }
      ctx.lineWidth = 2.6; ctx.stroke(); ctx.globalAlpha = .32; ctx.lineWidth = 6.5; ctx.stroke()
      ctx.globalAlpha = .98; ctx.beginPath(); for (let b = 0; b < 26; b++) { const x = this.bead[b]; if (x < -900) continue; const f = this.floorAt(x); if (f === NOF) continue; const l = 5 + Math.min(16, Math.abs(this.bv[b]) * .04), d = Math.sign(this.bv[b]) || 1; ctx.moveTo(x + 4 * d, f - 3); ctx.lineTo(x, f - 9); ctx.lineTo(x - l * d, f - 4); ctx.lineTo(x, f - 1.5) } ctx.fill()
    }
    ctx.fillStyle = '#fff'
    for (const q of this.ends) if (q.on > .05) for (const j of q.steep ? [0] : [0, 1, 2]) {   // two or three strands that wind around each other while the string is unbroken
      const p = [], n = 11, len = [15, 21, 10][j], amp = [.6, 1.1, 1.5][j]; for (let i = 0; i <= n; i++) { const yy = i * len + i * i * .5; if (q.y + yy > q.g && i > 1) break; p.push([q.x + q.d * ((q.steep ? 4.2 : .7) * i + (q.steep ? 0 : 0)) + Math.sin(t * 10 - i * 1.15 + j * 2.1 + q.x * .05) * amp * (.6 + i * .28) + this.wind * i * i * .42, q.y - 4 + yy]) }
      ctx.globalAlpha = [.92, .7, .8][j] * q.on; poly(ctx, ribbon(p, [5.5, 3, 3.4][j], .5, [2.8, 1.7, 1.5][j])); ctx.fill()
    }
    ctx.fillStyle = ctx.strokeStyle = '#000'
    ctx.globalAlpha = 1
  }
}

/* ------------------------------------------------------------------ the set object */
class PaperSet {
  constructor(id, width, seed) { this.id = id; this.width = width; this.seed = seed; this.cx = width / 2; this.planes = []; this.windows = []; this.lamps = []; this.anchors = {}; this.state = {}; this.extra = []; this.far = []; this.mids = []; this.fronts = []; this.behind = []; this.over = []; this.clouds = []; this.birds = []; this.nightK = .57; this.blown = 0; this.storm = null; this.lastT = null; GLOW = GLOW || glowSprite(); HAZE = HAZE || hazeSprite() }
  ground(x) { return GROUND }
  finish() {
    this.rain = new Rain(this.seed); const st = new Plane({ width: 1200, cx: 600, planes: this.planes }, { y0: -40, y1: 330, x0: -120, x1: 1320, res: .7, p: .1, seed: this.seed + 3, tex: .35 })
    for (let k = 0; k < 3; k++) { const P = [[-120, -40]]; for (let x = -120; x <= 1320; x += 60) P.push(...arc(x + 30, 60 + k * 62 + st.r() * 34, 46, 26 + st.r() * 30, Math.PI, 0, 6)); P.push([1320, -40]); st.torn(P, .42 - k * .06, 3) }
    this.storm = st.done(1.4); this.puffs = [0, 1, 2].map(i => puffSprite(this, this.seed + 40 + i)); return this
  }
  bytes() { let n = 0; for (const p of this.planes) n += p.c.width * p.c.height * 4; for (const c of this.extra) n += c.width * c.height * 4; return n }
  warm(ctx) { const e = { lampsLit: 1, dt: 0.001 }; this.drawBack(ctx, { x: this.cx, y: 450, zoom: 1 }, 0, e); this.drawFront(ctx, { x: this.cx, y: 450, zoom: 1 }, 0, e) }   // one picture behind a title card sends all sheets to the graphics card
  dispose() { for (const p of this.planes) p.c.width = p.c.height = 0; for (const c of this.extra) c.width = c.height = 0; this.planes = []; this.extra = []; this.dead = true }
  lit(ctx, cam, P, t, env) {
    const L = env.lampsLit || 0; if (L < .01) return; P.enter(ctx, cam); ctx.fillStyle = '#fff'
    for (const w of this.windows) if (w.L === P && (P === this.main || w.y < 752)) { const k = smooth(w.k * .6, w.k * .6 + .35, L) * (w.dark ? .2 : w.y > 772 ? .34 + .05 * Math.sin(t * 2.3 + w.k * 40) : .93 + .07 * Math.sin(t * (1.1 + w.k * 2) + w.k * 40));   // the cellars only have candles: the bright spot of the picture is up where people act
      if (k > .01) { ctx.globalAlpha = k; ctx.fill(w.path) } } ctx.restore()
  }
  puffsAt(ctx, cam, t, n, a, y0, y1, sp, seed) { for (let i = 0; i < n; i++) { const p = this.puffs[i % 3], k = (i * .618 + seed) % 1, life = (t * sp * (.6 + k * .5) + k * 7) % 1, x = ((i * 397 + seed * 900 + life * 260 - (cam.x - this.cx) * .8) % 1700 + 1700) % 1700 - 300, s = .7 + life * 1.5 + k * .4; ctx.globalAlpha = a * Math.sin(life * Math.PI); ctx.drawImage(p.c, x, lerp(y0, y1, k) - life * 130 - p.h * s / 2, p.w * s, p.h * s) } ctx.globalAlpha = 1 }
  drawBack(ctx, cam, t, env = {}) { ctx._under = [];   // what lies on this picture so far, see rim() in puppets.js
   
    if (this.dead) return; const main = this.main, night = env.night || 0, rain = env.rain || 0
    this.drawSky(ctx, cam)
    for (const c of this.clouds) {   // clouds hang on strings, as in a toy theatre
      const W = 1700, x = ((c.x + t * c.v * (1 + (env.wind || 0)) - (cam.x - this.cx) * c.p) % W + W) % W - 300, y = c.y + Math.sin(t * .5 + c.x) * 3; ctx.globalAlpha = c.a; ctx.drawImage(c.s.c, x, y, c.s.w * c.k, c.s.h * c.k); ctx.globalAlpha = .3; ctx.fillStyle = '#000'; for (const u of [.32, .68]) ctx.fillRect(x + c.s.w * c.k * u, -20, 1.1, y + c.s.h * c.k * .42 + 20)
    }
    ctx.globalAlpha = 1; if (this.skyExtra) this.skyExtra(ctx, cam, t, env)
    for (const p of this.far) p.draw(ctx, cam)
    if (rain > .01) this.storm.draw(ctx, { x: 600 + (cam.x - this.cx) * .6 + Math.sin(t * .3) * 60, y: 450, zoom: 1 }, clamp(rain * 1.3))
    const dk = 1 - (1 - night * this.nightK) * (1 - rain * .42) * (1 - (env.smoke || 0) * .12) - (this.state.moonLit ? .13 * clamp(this.state.moonLit) : 0); if (dk > .003) { ctx.fillStyle = `rgba(0,0,0,${dk})`; ctx.fillRect(-10, -10, 1220, 920) }
    if (this.afterDark) this.afterDark(ctx, cam, t, env)
    if (this.skyLife && rain < .3) this.skyLife(ctx, cam, t)
    if (rain > .01) this.rain.back(ctx, t)
    for (const p of this.mids) { this.lit(ctx, cam, p, t, env); p.draw(ctx, cam) }
    if (env.smoke > .01) this.puffsAt(ctx, cam, t, 13, .72 * env.smoke, 300, 680, .1, .3)
    const gv = 190 * (1 - dk * .8) | 0; main.enter(ctx, cam); ctx.globalAlpha = .95; ctx.fillStyle = `rgb(${gv},${gv},${gv})`; for (const [a, b] of this.gap ? [[main.x0, this.gap[0] - 50], [this.gap[1] + 50, main.x1]] : [[main.x0, main.x1]]) ctx.fillRect(a, 766, b - a, 400); ctx.restore()
    if (main.backing) { const v = (this.backV ?? 226) * (1 - dk) | 0; main.enter(ctx, cam); ctx.globalAlpha = .94; ctx.fillStyle = `rgb(${v},${v},${v})`; ctx.fill(main.backing); ctx.restore() }
    main.enter(ctx, cam); ctx.fillStyle = '#000'; ctx.globalAlpha = .2; for (const w of this.windows) if (w.L === main && w.y > 772) ctx.fill(w.path); ctx.restore()
    const hz = clamp((this.hazeK ?? .06) + dk * .36, 0, .4); if (this.gap) { main.enter(ctx, cam); ctx.globalAlpha = hz; ctx.drawImage(HAZE, main.x0, 480, main.x1 - main.x0, 400); ctx.restore() }
    this.lit(ctx, cam, main, t, env)
    if (this.behind.length) { main.enter(ctx, cam); for (const f of this.behind) { ctx.save(); f(ctx, t, env); ctx.restore() } ctx.restore() }
    main.draw(ctx, cam); this.cellar(ctx, cam, main)
    if (this.birds.length) { const bd = env.dt > 0 ? Math.min(env.dt, .1) : 1 / 18; main.enter(ctx, cam); drawBirds(this, ctx, cam, t, env, bd); ctx.restore() }
    if (this.over.length) { main.enter(ctx, cam); for (const f of this.over) { ctx.save(); f(ctx, t, env); ctx.restore() } ctx.restore() }
    if (this.sun) { const k = .5 * clamp(1 - dk * 1.9), z = 1 + ((cam.zoom || 1) - 1) * .16, R = this.sun.r * 5.2; if (k > .01) { ctx.globalAlpha = k; ctx.drawImage(GLOW, 600 + (this.sun.x - 600) * z - (cam.x - this.cx) * .05 - R, 450 + (this.sun.y - 450) * z - (cam.y - 450) * .05 - R, R * 2, R * 2) } }   // the lamp eats into every edge that stands before it
    main.enter(ctx, cam); ctx.globalAlpha = this.gap ? hz * .7 : hz; for (const [a, b] of this.gap ? [[main.x0, this.gap[0]], [this.gap[1], main.x1]] : [[main.x0, main.x1]]) ctx.drawImage(HAZE, a, 430, b - a, 329); ctx.restore(); ctx.globalAlpha = 1   // light hangs over the ground, so black paper people always read
    const L = env.lampsLit || 0; if (L > .01) { main.enter(ctx, cam); this.lamps.forEach((l, i) => { if (l.off) return; const k = L * (.95 + .05 * Math.sin(t * 3.1 + i * 2)) * (.45 + .55 * Math.max(night, rain * .6)), R = 190; ctx.globalAlpha = k; ctx.drawImage(GLOW, l.x - R, l.y - R, R * 2, R * 2); ctx.globalAlpha = L; ctx.fillStyle = '#fff'; poly(ctx, [[l.x - 8, l.y + 14], [l.x - 14, l.y - 15], [l.x + 14, l.y - 15], [l.x + 8, l.y + 14]]); ctx.fill(); if (rain > .05) for (let q = 0; q < 8; q++) { const w = (17 - q * 1.7) * (.7 + .3 * Math.sin(t * 5 + q * 2.3 + i)); ctx.globalAlpha = L * rain * (.6 - q * .07); ctx.fillRect(l.x - w + Math.sin(t * 3 + q * 1.7) * 2, 763 + q * 4.6, w * 2, 2) } }); ctx.restore(); ctx.globalAlpha = 1 }
  }
  drawFront(ctx, cam, t, env = {}) {
    if (this.dead) return; let dt = env.dt; if (!(dt > 0)) dt = this.lastT == null ? 1 / 18 : clamp(t - this.lastT, 0, .1); this.lastT = t; dt = Math.min(dt, .1)
    if ((env.rain || 0) > .003 || this.rain.amount > 0 || this.rain.has) { const n = dt > .034 ? 2 : 1; for (let i = 0; i < n; i++) this.rain.update(dt / n, env, this, cam); this.rain.front(ctx, t) }
    if (env.smoke > .01) this.puffsAt(ctx, cam, t + 40, 6, .4 * env.smoke, 660, 860, .13, .7)
    this.leaves(ctx, cam, t, env, dt)
    for (const p of this.fronts) { p.draw(ctx, cam); if (p.y1 >= 930 && p.x1 - p.x0 > 900 && !this.gap) this.cellar(ctx, cam, p) }
    ctx.globalAlpha = 1; ctx.fillStyle = '#000'
  }
  leaves(ctx, cam, t, env, dt) {     // paper leaves, more of them the harder it blows
    const w = env.wind || 0; this.blown += (w * 330 + (this.leafy ? 26 : 0)) * dt; const n = Math.round((this.leafy || 0) + Math.abs(w) * 22 * (this.leafy ? 1.4 : .7)); if (!n) return; ctx.fillStyle = '#000'; ctx.globalAlpha = .82; ctx.beginPath()
    for (let i = 0; i < n; i++) { const k = (i * .61803) % 1, q = (i * .7548 + .2) % 1, W = 1500, x = ((i * 211 + this.blown * (.6 + k * .7) - (cam.x - this.cx) * (cam.zoom || 1)) % W + W) % W - 150, y = ((q * 760 + t * (26 + k * 30)) % 800) + Math.sin(t * 1.7 + i * 2) * 24 - 30; if (y > 752) continue; const a = t * (1.6 + k * 2) + i, s = 6 + k * 6, c = Math.cos(a), d = Math.sin(a), f = Math.cos(t * (2.3 + q) + i * 3) * .45; const P = [[-s, 0], [-s * .2, s * f], [s, 0], [s * 1.5, s * .12], [s, 0], [-s * .2, -s * f]]; P.forEach(([u, v], j) => j ? ctx.lineTo(x + u * c - v * d, y + u * d + v * c) : ctx.moveTo(x + u * c - v * d, y + u * d + v * c)); ctx.closePath() }
    ctx.fill(); ctx.globalAlpha = 1
  }
  cellar(ctx, cam, p) { if ((cam.y - 450) * p.p + 450 + 450 / (cam.zoom || 1) < p.y1 - 4) return; p.enter(ctx, cam); ctx.globalAlpha = 1; ctx.fillStyle = '#000'; ctx.fillRect(p.x0, p.y1 - 2, p.x1 - p.x0, 500); ctx.restore() }   // black below the lowest sheet
}
const setAt = (S, o) => new Plane(S, o)
// things that move in the wind, painted fresh every picture
const flag = (x, y, w, h, o = {}) => (ctx, t, env) => { const wi = (env.wind || 0) + .35 * (o.dir || 1), d = Math.sign(wi) || 1, k = Math.min(1, Math.abs(wi) + .3), T = [], B = [], n = 7; for (let i = 0; i <= n; i++) { const u = i / n, sag = (1 - k) * u * h * .9, wv = Math.sin(t * (5 + k * 3) - u * 5 + x) * h * .16 * u; T.push([x + d * u * w * (.55 + .45 * k), y + sag + wv]); B.push([x + d * u * w * (.55 + .45 * k) - (o.swallow && i === n ? d * w * .2 : 0), y + h * (1 - (o.taper || 0) * u) + sag + wv]) } if (o.swallow) T.push([T[n][0] - d * w * .24, (T[n][1] + B[n][1]) / 2]); ctx.globalAlpha = o.a ?? .85; ctx.fillStyle = '#000'; poly(ctx, T.concat(B.reverse())); if (o.hole) { const c = T[2], e = T[3]; const m = arc((c[0] + e[0]) / 2, y + h * .45 + (1 - k) * .35 * h * .9, h * .17, h * .17, 0, TAU, 8); m.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath() } ctx.fill('evenodd') }
function washing(x0, y0, x1, y1, items, a = .7) {   // laundry on a line, every piece swings by itself
  const SH = { shirt: [[-14, 0], [14, 0], [24, 14], [17, 20], [12, 14], [12, 40], [-12, 40], [-12, 14], [-17, 20], [-24, 14]], pants: [[-12, 0], [12, 0], [14, 44], [4, 44], [0, 16], [-4, 44], [-14, 44]], sock: [[-4, 0], [4, 0], [4, 16], [11, 21], [9, 25], [-2, 24], [-4, 18]], sheet: [[-24, 0], [24, 0], [22, 46], [8, 43], [-8, 47], [-23, 44]], bloom: [[-16, 0], [16, 0], [22, 24], [14, 30], [4, 27], [0, 12], [-4, 27], [-14, 30], [-22, 24]], bib: [[-7, 0], [7, 0], [10, 13], [0, 20], [-10, 13]] }
  return (ctx, t, env) => { ctx.fillStyle = '#000'; ctx.strokeStyle = '#000'; const sag = u => lerp(y0, y1, u) + Math.sin(u * Math.PI) * 20; ctx.globalAlpha = a; ctx.lineWidth = 1.3; ctx.beginPath(); for (let i = 0; i <= 12; i++) ctx.lineTo(lerp(x0, x1, i / 12), sag(i / 12)); ctx.stroke(); items.forEach(([n, u, s = 1], i) => { ctx.save(); ctx.translate(lerp(x0, x1, u), sag(u)); ctx.transform(1, 0, (env.wind || 0) * -.6 + Math.sin(t * 1.7 + i * 1.9) * .09, 1, 0, 0); ctx.scale(s, s); poly(ctx, SH[n]); ctx.fill(); ctx.fillRect(-9, -4, 2.4, 7); ctx.fillRect(7, -4, 2.4, 7); ctx.restore() }) }
}
function hills(L, y, amp, a, k = 1) { const r = L.r, P = [[L.x0, 900]]; let v = r() * 9; for (let x = L.x0; x <= L.x1; x += 34) P.push([x, y + Math.sin(x * .0042 * k + v) * amp + Math.sin(x * .013 * k + v * 2) * amp * .3]); P.push([L.x1, 900]); L.torn(P, a, 2.5) }
function town(L, S, x0, x1, base, hmin, hmax, a, winOn = true) {   // a row of small far houses, nobody is straight
  const r = L.r; let x = x0; while (x < x1) { const w = 58 + r() * 66, h = lerp(hmin, hmax, r()), le = (r() - .5) * 34, k = r(), W = []; if (winOn) for (let i = 0; i < 2 + (w > 90); i++) for (let j = 0; j < Math.floor(h / 62); j++) if (r() < .7) W.push([(i + .7) / (2.4 + (w > 90)), h * .28 + j * 54 + 8, 13, 22, { frame: 0, bar: 2, tissue: .05, kind: r() < .5 ? 'cross' : 'six' }]); house(L, S, { x, w, h, base, lean: le, a, ra: a + .06, roof: k < .4 ? 'gable' : k < .6 ? 'step' : k < .78 ? 'bell' : 'side', rh: w * (.7 + r() * .7), wins: W }); if (r() < .5) chimney(L, x + w * .7 + le, base - h - w * .2, 13, 44, a + .06, { lean: 4 }); x += w * (.82 + r() * .2) }
}

function wing(S, side, kind) {        // side -1 left, +1 right. u = distance from the edge of the picture when the camera stands at that end
  const p = 1.22, half = S.width / 2 - 600, E = S.cx + side * (half * p + 600), L = setAt(S, { p, res: 1.2, x0: side < 0 ? E - 70 : E - 270, x1: side < 0 ? E + 270 : E + 70, y0: -40, y1: 950, seed: 70 + side + S.width, tex: .02 }), X = u => E - side * (u + (kind === 'drape' ? 14 : 30)), m = P => P.map(([u, v]) => [X(u), v])
  if (kind === 'trunk') { L.sheet(m([[-70, 960], [-70, -50], [30, -50], [26, 60], [34, 170], [27, 300], [36, 430], [30, 560], [38, 690], [56, 790], [92, 850], [150, 884], [150, 960]]), 1, 2.5, 20); L.strip(m(bez([26, 210], [70, 190], [96, 150], [150, 142])), 15, 3); L.strip(m([[84, 172], [104, 120]]), 6, 1.5); for (const [u, v, r] of [[106, 118, 22], [150, 140, 26], [124, 160, 20], [92, 100, 15]]) crown(L, X(u), v, r, 1); L.cut(arc(X(8), 366, 13, 20, 0, TAU, 14), 1); fig(L, 'owl', X(8), 388, .8); for (let i = 0; i < 9; i++) L.slit(m(bez([-2 + L.r() * 22, 440 + i * 46], [6 + L.r() * 16, 455 + i * 46], [2 + L.r() * 18, 470 + i * 46], [4 + L.r() * 20, 488 + i * 46], 6)), 2, .6, .4); L.cut([[X(14), 640], [X(4), 626], [X(8), 618], [X(14), 623], [X(20), 618], [X(24), 626]], .7); tuft(L, X(110), 892, 70, 1, 9); fern(L, X(60), 890, 130, -side) }
  if (kind === 'column') { L.sheet(m([[-70, 960], [-70, 250], [62, 250], [62, 960]]), 1, .6); L.sheet(m([[-70, 254], [-70, 190], [-10, 170], [6, 128], [20, 170], [80, 232], [76, 254]]), 1); L.sheet(arc(X(6), 124, 9), 1); for (let i = 0; i < 7; i++) L.sheet(drop(X(-20 + i * 15), 252, Math.PI / 2, 20, 10), 1); const card = (u, v, w, h, fn) => { L.cut(m([[u, v], [u + w, v + 3], [u + w - 2, v + h], [u + 1, v + h - 3]]), .92); fn() }; card(-2, 300, 54, 86, () => { L.sheet(HANDP.map(([a, b]) => [X(25) + a * .3, 372 + b * .28]), 1, .1); L.strip(m([[6, 378], [44, 379]]), 3, 3) }); card(-8, 408, 58, 60, () => { fig(L, 'cat', X(20), 456, .85); L.strip(m([[2, 416], [40, 417]]), 3, 3) }); card(2, 490, 50, 96, () => { for (let i = 0; i < 8; i++) L.strip(m([[8, 502 + i * 10], [44 - (i * 7) % 15, 503 + i * 10]]), i ? 2.4 : 5, i ? 2.4 : 5) }); L.sheet(m([[62, 960], [62, 850], [78, 846], [84, 960]]), 1); tuft(L, X(96), 896, 44, 1, 8); fig(L, 'cat', X(112), 893, 1.5, { flip: side }) }
  if (kind === 'box') { L.sheet(m([[-70, 960], [-70, 300], [-10, 250], [66, 306], [62, 326], [58, 960]]), 1, .6); L.sheet(arc(X(-6), 246, 10), 1); for (let i = 0; i < 10; i++) L.cut(m([[28, 372 + i * 52], [53, 350 + i * 52], [53, 372 + i * 52], [28, 394 + i * 52]]), .55); L.cut(m([[-30, 420], [14, 420], [14, 520], [-30, 520]]), .8); fig(L, 'helmet', X(-4), 482, 1.1); fig(L, 'man', X(-4), 522, .84); L.strip(m([[84, 960], [98, 380]]), 6, 4); L.sheet(m([[94, 384], [99, 330], [104, 384]]), 1); L.strip(m([[80, 408], [116, 400]]), 5, 2); L.strip(m([[84, 700], [58, 690]]), 4, 4); tuft(L, X(120), 896, 50, 1, 8) }
  if (kind === 'drape') { for (let i = 0; i < 5; i++) { const w = 66 - i * 13; L.sheet(m([[-70, -50], [w, -50], ...bez([w, 120], [w - 8, 300], [w * .5 - 14, 470], [w * .3 - 26, 610], 9), ...bez([w * .3 - 20, 640], [w * .5, 740], [w * .8 + 12, 840], [w + 22, 960], 7), [-70, 960]]), 1) } for (let i = 0; i < 4; i++) L.slit(m(bez([44 - i * 17, -40], [38 - i * 17, 240], [16 - i * 11, 440], [-2 - i * 7, 604], 14)), 1, 2.6, .42); for (let i = 0; i < 4; i++) L.slit(m(bez([-6 - i * 6, 646], [10 - i * 9, 740], [38 - i * 13, 840], [56 - i * 17, 960], 9)), 2.4, 1, .36); L.strip(m([[-60, 626], [8, 622]]), 20, 14); L.strip(m([[2, 628], [6, 690]]), 4, 4); L.sheet(m([[-5, 688], [16, 688], [20, 740], [13, 732], [8, 744], [2, 732], [-6, 742]]), 1) }
  S.fronts.push(L.done(.7))
}

/* ------------------------------------------------------------------ 1. the market square of KLEINLICHT */
function buildSquare(S) {
  S.anchors = { left: { x: 120, y: GROUND }, right: { x: 2280, y: GROUND }, bakery: { x: 566, y: GROUND }, plinth: { x: 905, y: 672 }, fountain: { x: 1180, y: GROUND }, tower: { x: 1522, y: 250 }, cafe: { x: 1800, y: GROUND }, lamp1: { x: 372, y: GROUND }, lamp2: { x: 752, y: GROUND }, lamp3: { x: 1404, y: GROUND }, lamp4: { x: 2040, y: GROUND } }
  makeSky(S, 640, 262, { tilt: .06 })
  let L = setAt(S, { p: .2, res: .7, y0: 330, y1: 800, seed: 11, tex: .4 }); hills(L, 610, 40, .13); { const x = 1010, y = 560; L.sheet([[x - 26, y + 90], [x - 14, y], [x + 14, y], [x + 26, y + 90]], .16); L.sheet([[x - 17, y + 4], [x, y - 22], [x + 17, y + 4]], .2); for (let i = 0; i < 4; i++) { const a = .5 + i * Math.PI / 2, e = [x + Math.cos(a) * 62, y - 4 + Math.sin(a) * 62]; L.strip([[x, y - 4], e], 3, 2, .2); L.lace([ribbon([[x + Math.cos(a) * 16, y - 4 + Math.sin(a) * 16], e], 13, 15)], .12) } } hills(L, 662, 26, .12, 1.5); for (let i = 0; i < 12; i++) crown(L, L.x0 + 60 + i * 118 + L.r() * 50, 668 + L.r() * 16, 14 + L.r() * 12, .14); S.far.push(L.done(1.5))
  L = setAt(S, { p: .42, res: .8, y0: 180, y1: 800, seed: 12, tex: .38 }); { // the hill with the crooked castle, houses crawl up to it
    const P = [[L.x0, 820], [L.x0, 640], [900, 660], [1100, 640], [1290, 560], [1420, 470], [1540, 440], [1660, 476], [1800, 600], [L.x1, 630], [L.x1, 820]]; L.torn(P, .2, 3)
    for (const [x, w, h, le, k] of [[1440, 40, 150, -14, 'gable'], [1484, 66, 104, 4, 'step'], [1552, 34, 190, 12, 'gable'], [1586, 52, 92, 8, 'side']]) house(L, S, { x, w, h, base: 470, lean: le, a: .17, ra: .22, roof: k, rh: w * 1.5, wins: [[.5, h * .55, 9, 18, { frame: 0, bar: 1.6, tissue: .05 }]] })
    for (let i = 0; i < 9; i++) { const x = 1240 + i * 66, y = i < 4 ? 610 - i * 38 : 520 + (i - 4) * 26; house(L, S, { x, w: 44, h: 46, base: y + 30, lean: (L.r() - .5) * 14, a: .14, roof: 'gable', rh: 38 }) } for (let i = 0; i < 14; i++) crown(L, L.x0 + 40 + i * 70, 650 + L.r() * 20, 17 + L.r() * 16, .15)
    for (const [x, d] of [[1300, 1], [1330, -1], [1372, 1]]) L.strip([[x - 7, 300 + d * 9], [x, 305 + d * 9], [x + 8, 297 + d * 9]], 1, 2, .4)
  } L.mist(560, 790, .45); S.far.push(L.done(.9))
  L = setAt(S, { p: .72, res: 1, y0: 130, y1: 800, seed: 13, tex: .34 }); town(L, S, L.x0 - 20, 800, 770, 210, 330, .24); town(L, S, 1500, L.x1, 770, 230, 380, .24)
  { const x = 1290, b = 770; for (const [d, h, le] of [[-34, 400, -10], [30, 372, 12]]) house(L, S, { x: x + d - 25, w: 50, h, base: b, lean: le, a: .2, roof: 'gable', rh: 150, eave: 6, wins: [[.5, h * .8, 15, 38, { arch: 1, frame: .15, bar: 2 }], [.5, h * .55, 14, 34, { arch: 1, frame: .15, bar: 2 }]] }); house(L, S, { x: x - 64, w: 130, h: 200, base: b, a: .2, roof: 'gable', rh: 90, wins: [[.5, 110, 54, 54, { kind: 'sun', arch: 1, frame: .2 }]] }) } town(L, S, 830, 1200, 772, 90, 150, .2); town(L, S, 1350, 1520, 772, 100, 170, .2)
  { const y = 392; L.strip([[620, y - 30], [700, y - 6], [800, y]], 1.4, 1.4, .5); fig(L, 'cat', 762, 545, .7, { a: .5 }) } L.mist(500, 780, .55); S.mids.push(L.done(.5))
  // the actors' table
  L = S.main = setAt(S, { p: 1, res: 1.5, seed: 14, tex: .26 }); const lt = (S.width, {})
  house(L, S, { x: -96, w: 262, h: 470, lean: 60, flare: 30, a: .42, roof: 'gable', rh: 210, timber: 3, rows: 3, wins: [[.24, 372, 34, 54, { shut: 2, who: 'cat', whoS: .7 }], [.72, 372, 36, 54, { shut: 2, cur: 1 }], [.25, 266, 36, 58, { kind: 'six', who: 'lady', whoS: .75, whoU: .38 }], [.74, 268, 38, 56, { kind: 'lattice', box: 1 }], [.5, 548, 26, 46, { arch: 1, who: 'owl', whoS: .75, frame: .2 }], [.3, 52, 74, 84, { kind: 'six', who: 'bottle', whoU: .7, whoS: .5 }]] })
  door(L, S, 118, 758, 58, 122)
  { const x = 208, y = 470; signArm(L, x - 12, y, 62, 1, .92); L.strip([[x + 26, y], [x + 26, y + 16]], 2, 2, .9); L.lace([arc(x + 26, y + 40, 25, 25, 0, TAU, 16), arc(x + 26, y + 40, 19, 19, 0, TAU, 14)], .95); L.strip([[x + 26, y + 41], [x + 26, y + 25]], 2.6, 1.6, 1); L.strip([[x + 26, y + 41], [x + 18, y + 27]], 2, 1.4, 1); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; L.strip([[x + 26 + Math.cos(a) * 16, y + 40 + Math.sin(a) * 16], [x + 26 + Math.cos(a) * 19.5, y + 40 + Math.sin(a) * 19.5]], 1.4, 1.4, 1) } } // the watchmaker's sign: five to twelve, for ever
  house(L, S, { x: 212, w: 178, h: 338, lean: -34, flare: 18, a: .38, roof: 'step', rh: 190, wins: [[.44, 212, 34, 60, { arch: 1, cur: 1 }], [.84, 214, 34, 60, { arch: 1, who: 'candle', whoS: 1 }], [.5, 356, 32, 44, { kind: 'lattice' }], [.5, 446, 22, 30, { arch: 1, who: 'bird' }], [.33, 58, 58, 78, { kind: 'lattice', who: 'skull', whoS: .7 }]] }); door(L, S, 346, 758, 46, 112, { win: { kind: 'lattice' } })
  L.lace([[[236, 596], [292, 590], [294, 612], [238, 618]], box(243, 599, 44, 11)], .8); fig(L, 'bottle', 254, 616, .7); fig(L, 'bottle', 270, 615, .9); // apothecary board
  // bakery: low, warm, its roof is one long slope down to the market
  house(L, S, { x: 432, w: 292, h: 236, lean: 20, a: .36, roof: 'side', rh: 128, eave: 26, wins: [[.22, 158, 36, 50, { shut: 2, box: 1 }], [.82, 158, 36, 50, { shut: 2, who: 'pot', whoS: 1 }]] }); door(L, S, 566, 758, 66, 132, { kind: 'lattice' })
  win(L, S, [[622, 640], [712, 636], [710, 724], [624, 724]], { kind: 'none', frame: .4 }); L.strip([[622, 682], [712, 680]], 3, 3, .8); for (let i = 0; i < 4; i++) { L.sheet(arc(638 + i * 21, 681, 9, 8, Math.PI, TAU, 6), .85); L.sheet(arc(640 + i * 20, 723, 10, 10 - (i % 2) * 3, Math.PI, TAU, 6), .85) }
  win(L, S, [[466, 660], [512, 658], [512, 722], [468, 722]], { who: 'kettle', whoS: 1, frame: .35 }); { let P = [[606, 636], [728, 628], [742, 654]]; for (let i = 0; i < 9; i++) P.push([742 - i * 17 - 4, 662 + (i % 1)], [742 - i * 17 - 15, 654]); L.sheet(P.slice(0, 3).concat(P.slice(3).reverse().reverse(), [[592, 652]]), .4) }
  signArm(L, 540, 552, 58, 1, .95); L.strip([[584, 550], [584, 560]], 2, 2, .95); pretzel(L, 584, 580, 23, .97)
  house(L, S, { x: 520, w: 56, h: 60, base: 474, lean: 5, a: .4, roof: 'gable', rh: 44, eave: 8, wins: [[.5, 12, 30, 38, { who: 'cat', whoS: 1, bar: 2 }]] }); chimney(L, 672, 446, 40, 92, .6, { lean: -9, pots: [-.6, .6] }); L.sheet([[640, 436], [648, 424], [656, 436]], .7)
 perch(S, 616, 398, .9, -1)
  // plinth, waiting for something
  { const x = 905; L.opaque([[x - 74, 762], [x - 60, 740], [x - 52, 694], [x - 60, 674], [x + 61, 672], [x + 53, 693], [x + 60, 740], [x + 74, 762]]); L.sheet([[x - 74, 762], [x - 72, 744], [x - 60, 740], [x - 52, 694], [x - 62, 688], [x - 60, 674], [x + 61, 672], [x + 62, 687], [x + 53, 693], [x + 60, 740], [x + 73, 745], [x + 74, 762]], .66); L.cut([[x - 36, 704], [x + 37, 702], [x + 41, 731], [x - 39, 732]], .55); for (let i = 0; i < 3; i++) L.strip([[x - 27 + i * 2, 710 + i * 8], [x + 26 - i * 5, 709 + i * 8]], 2, 2, .7); L.slit([[x - 52, 690], [x + 52, 689]], 1.6, 1.6, .7); fig(L, 'snail', x + 40, 673, .62, { a: .95, flip: -1 }); tuft(L, x - 70, 760, 16, .8, 5) }
  // fountain with a fish that has swallowed the moon
  { const x = 1180, a = .58; L.opaque([[x - 116, 762], [x - 104, 716], [x - 112, 700], [x + 112, 698], [x + 104, 716], [x + 116, 762]]); L.opaque([[x - 15, 702], [x - 12, 646], [x - 50, 630], [x - 20, 606], [x - 10, 584], [x + 10, 574], [x + 24, 556], [x + 42, 558], [x + 24, 600], [x + 50, 630], [x + 12, 646], [x + 15, 702]]); L.sheet([[x - 116, 762], [x - 110, 748], [x - 104, 716], [x - 114, 710], [x - 112, 700], [x + 112, 698], [x + 114, 709], [x + 104, 716], [x + 110, 748], [x + 116, 762]], a); for (let i = -4; i <= 4; i++) L.cut(arc(x + i * 22.5, 736, 8, 14, Math.PI, TAU, 7).concat([[x + i * 22.5 + 8, 743], [x + i * 22.5 - 8, 743]]), .55); L.slit([[x - 104, 714], [x + 104, 712]], 1.8, 1.8, .7); L.sheet([[x - 15, 702], [x - 9, 650], [x - 14, 640], [x + 14, 640], [x + 9, 650], [x + 15, 702]], a); L.sheet(arc(x, 634, 48, 13, 0, Math.PI, 12).concat([[x - 52, 628], [x + 52, 628]]), a)
    const F = [[x - 14, 630], [x - 22, 606], [x - 12, 584], [x + 8, 574], [x + 24, 556], [x + 18, 540], [x + 34, 548], [x + 50, 538], [x + 42, 560], [x + 30, 576], [x + 24, 600], [x + 14, 630]]; L.sheet(F, .8, .5); L.cut(arc(x - 9, 604, 3.4), .95); for (let i = 0; i < 4; i++) L.slit(arc(x + 6 + i * 3, 604 - i * 9, 6, 7, -1, 1.2, 5), 1.6, 1, .7); L.sheet([[x - 22, 606], [x - 31, 600], [x - 24, 612], [x - 31, 618], [x - 16, 620]], .8); fig(L, 'frog', x + 74, 700, 1, { a: .95 }); fig(L, 'bird', x - 38, 628, .9, { a: .95 }) }
  // clock tower
  { const T = house(L, S, { x: 1500, w: 128, h: 296, lean: -36, flare: 0, a: .48, roof: 'none', rh: 0, eave: 0, wins: [[.5, 214, 24, 44, { arch: 1, who: 'candle', whoS: .7 }], [.36, 262, 0.1, 0.1, { frame: 0 }]] }); L.sheet([[1458, 470], [1448, 338], [1602, 332], [1602, 470]], .3, 1); L.opaque([[1458, 470], [1448, 338], [1602, 332], [1602, 470]]); L.sheet([[1450, 474], [1446, 460], [1610, 458], [1606, 474]], .55); for (let i = 0; i < 8; i++) L.sheet(drop(1460 + i * 20, 472, Math.PI / 2, 17, 9), .5)
    L.sheet([[1432, 346], [1470, 316], [1498, 296], [1517, 262], [1527, 262], [1552, 298], [1584, 312], [1622, 342]], .72, 1); tiles(L, [[1432, 346], [1470, 316], [1517, 262], [1527, 262], [1584, 312], [1622, 342]], 12, .2); L.strip([[1522, 270], [1522, 224]], 4, 2, .95); L.sheet(arc(1522, 262, 6), .95)
    { const y = 246; L.strip([[1492, y + 6], [1552, y - 6]], 2.4, 2.4, .95); L.sheet([[1552, y - 6], [1541, y - 12], [1544, y + 2]], .95); L.sheet([[1497, y - 2], [1488, y - 22], [1500, y - 14], [1506, y - 26], [1514, y - 12], [1524, y - 10], [1530, y - 24], [1537, y - 27], [1536, y - 20], [1543, y - 18], [1535, y - 13], [1530, y - 2], [1515, y + 3]], .97); L.strip([[1510, y + 28], [1534, y + 24]], 2, 2, .95); L.sheet(star(1509, y + 28, 4, 2, 4), .95); L.sheet([[1534, y + 19], [1539, y + 25], [1534, y + 29]], .95) } // the bent weather cock
    L.cut(arc(1524, 404, 42, 42, 0, TAU, 26), 1); L.sheet(arc(1524, 404, 42, 42, 0, TAU, 26), .06); L.lace([arc(1524, 404, 48, 48, 0, TAU, 26), arc(1524, 404, 41, 41, 0, TAU, 26)], .8); for (let i = 0; i < 12; i++) { const a = i * TAU / 12, k = i % 3 ? 34 : 30; L.strip([[1524 + Math.cos(a) * k, 404 + Math.sin(a) * k], [1524 + Math.cos(a) * 39, 404 + Math.sin(a) * 39]], i % 3 ? 2 : 4, i % 3 ? 2 : 4, .95) }
    const cp = new Path2D(); arc(1524, 404, 41).forEach((p, i) => i ? cp.lineTo(...p) : cp.moveTo(...p)); S.windows.push({ path: cp, x: 1524, y: 404, r: 41, k: .02, L }); S.clock = { x: 1524, y: 404 }
    L.cut(arc(1552, 690, 36, 50, Math.PI, TAU, 12).concat([[1588, 762], [1516, 762]]), .72); L.lace([arc(1552, 690, 46, 60, Math.PI, TAU, 12).concat([[1598, 762], [1506, 762]]), arc(1552, 690, 36, 50, Math.PI, TAU, 12).concat([[1588, 762], [1516, 762]])], .3); for (let i = 0; i < 9; i++) for (const s of [0, 1]) if (L.r() < .55) L.slit([[1494 + s * 86 + L.r() * 10, 480 + i * 22], [1512 + s * 86 + L.r() * 10, 480 + i * 22]], 1.6, 1.6, .4); fig(L, 'bathang', 1572, 654, .7, { a: .9 }) }
  // cafe
  house(L, S, { x: 1664, w: 300, h: 252, lean: 20, flare: 14, a: .37, roof: 'bell', rh: 190, timber: 0, wins: [[.16, 150, 40, 66, { arch: 1, box: 1 }], [.5, 150, 54, 70, { kind: 'sun', arch: 1, who: 'lady', whoU: .3, whoS: .8 }], [.84, 150, 40, 66, { arch: 1, box: 1, who: 'cat', whoS: .8 }], [.5, 300, 34, 34, { arch: 1, who: 'man', whoS: .9 }], [.18, 46, 74, 74, { kind: 'none', who: 'kettle', whoS: .6 }]] }); door(L, S, 1836, 758, 60, 124, { kind: 'lattice' })
  { for (let i = 0; i < 10; i++) { const x = 1674 + i * 30, d = i % 2 ? .3 : .55; L.sheet([[x + 5, 632], [x + 33, 631], [x + 29, 660], ...arc(x + 15, 660, 14, 9, 0, Math.PI, 6), [x + 1, 660]], d) } } // awning
  { const y = 476; L.lace([[[1752, y + 1], [1896, y - 4], [1899, y + 27], [1754, y + 32]], [[1757, y + 6], [1891, y + 1], [1893, y + 22], [1759, y + 27]]], .85); let x = 1780; const Z = { C: [[[11, 1], [3, 1], [0, 6], [0, 10], [4, 15], [12, 14]]], A: [[[0, 15], [6, 0]], [[6, 0], [12, 15]], [[2, 10], [10, 10]]], F: [[[0, 0], [0, 15]], [[0, 1], [10, 0]], [[0, 7], [8, 7]]], E: [[[0, 0], [0, 15]], [[0, 1], [10, 0]], [[0, 7], [8, 7]], [[0, 14], [11, 14]]] }; for (const ch of 'CAFE') { for (const z of Z[ch]) L.strip(z.map(([a, b]) => [x + a, y + 8 + b - (x - 1780) * .03]), 3.8, 3.2, .97); x += 26 } fig(L, 'kettle', 1828, y - 1, .8, { a: .9 }) }
  for (const [x, s] of [[1712, 1], [1932, -1]]) { L.strip([[x - 24, 722], [x + 24, 720]], 4, 4, .8); L.strip([[x, 722], [x + 2, 756]], 3, 3, .8); L.strip([[x - 12, 761], [x + 2, 752], [x + 14, 761]], 3, 3, .8); L.sheet([[x - 9, 720], [x - 10, 712], [x + 1, 711], [x, 720]], .9); L.strip([[x + s * 34, 732], [x + s * 32, 761]], 2.4, 2.4, .8); L.strip(bez([x + s * 48, 760], [x + s * 50, 720], [x + s * 56, 700], [x + s * 46, 690]), 3, 3, .8); L.strip([[x + s * 28, 732], [x + s * 49, 731]], 3.6, 3.6, .8) }
  fig(L, 'cat', 1938, 719, .55, { a: .95, flip: -1 }); fig(L, 'mouse', 1704, 712, .45, { a: .95 })
  // the high right corner of the town
  house(L, S, { x: 2070, w: 186, h: 420, lean: -48, flare: 26, a: .42, roof: 'gable', rh: 220, timber: 2, rows: 3, par: 1, wins: [[.3, 330, 36, 54, { shut: 2, who: 'man', whoS: .8 }], [.72, 332, 34, 54, { cur: 1 }], [.28, 238, 38, 54, { box: 1, kind: 'six' }], [.72, 238, 36, 56, { shut: 2, who: 'bird', whoS: 1.1 }], [.5, 474, 26, 40, { arch: 1 }], [.27, 54, 60, 76, { kind: 'lattice', who: 'boot', whoS: 1 }]] }); door(L, S, 2196, 758, 54, 120)
  signArm(L, 2044, 540, 56, -1, .95); L.strip([[2000, 538], [2000, 556]], 2, 2, .95); fig(L, 'boot', 1996, 600, 1.2, { a: .96 })
  house(L, S, { x: 2268, w: 260, h: 540, lean: -66, flare: 20, a: .5, roof: 'gable', rh: 180, tiled: 1, timber: 2, rows: 4, wins: [[.2, 440, 36, 60, { kind: 'lattice', who: 'candle' }], [.2, 330, 38, 60, { shut: 2 }], [.2, 230, 38, 58, { cur: 1, who: 'lady', whoS: .8 }], [.22, 60, 60, 84, { kind: 'six', who: 'teddy', whoS: .8 }]] })
  ivy(L, 1514, 760, 500, 46, .62); ivy(L, 1636, 760, 610, 26, .5); ivy(L, 2250, 760, 440, 50, .62); ivy(L, 392, 760, 560, 34, .6); poster(L, 1590, 636, 30, 44, .05, 'hand'); poster(L, 2140, 700, 34, 46, -.06, 'hand'); poster(L, 446, 640, 24, 34, .08, 'cat'); nest(L, 676, 326); sweep(L, 2208, 232, .9); perch(S, 1692, 474, .8, 1); perch(S, 2036, 536, .75, -1); perch(S, 1470, 314, .8, 1); fig(L, 'cat', 268, 236, .7, { a: .9 })
  for (const k of ['lamp1', 'lamp2', 'lamp3', 'lamp4']) lamppost(L, S, S.anchors[k].x, 760, 226, .86)
  L.sheet([[1010, 762], [1006, 738], [1014, 734], [1038, 734], [1044, 740], [1040, 762]], .6); for (const y of [741, 755]) L.slit([[1006, y], [1042, y]], 1.6, 1.6, .7); fig(L, 'cat', 1025, 734, .8, { a: .95 }) // barrel with Soot's cousin
  { L.strip([[232, 761], [240, 690]], 3, 2.4, .85); L.sheet([[224, 762], [230, 742], [236, 742], [242, 762]], .85) } L.strip([[474, 760], [470, 700]], 3, 3, .85); L.sheet([[460, 762], [466, 738], [476, 738], [482, 762]], .85)
  tuft(L, 1452, 762, 22, .7); tuft(L, 740, 762, 16, .7, 5); tuft(L, 2010, 762, 20, .7); L.mist(520, 768, .34)
  floorSheet(L, S, L.x0, L.x1)
  let y = burrow(L, S, 1130, 846, 250, 62); [0, 1, 2, 3, 4].forEach(i => fig(L, 'mouse', 1044 + i * 42 + (i > 1 ? 8 : 0), y - (i === 1 || i === 2 ? 0 : 0), .82)); L.sheet([[1072, y - 15], [1080, y - 23], [1132, y - 23], [1138, y - 15], [1130, y - 10], [1078, y - 10]], .95); L.strip([[1100, y - 23], [1100, y - 31]], 2, 2); L.strip([[1096, y - 28], [1104, y - 28]], 2, 2); L.strip([[1221, y], [1221, y - 24]], 1.6, 1.6); L.sheet([[1221, y - 24], [1234, y - 20], [1221, y - 15]], 1) // the funeral of a mouse
  y = burrow(L, S, 1700, 848, 210, 60); L.cut(box(1748, y - 36, 34, 25), 1); L.lace([box(1745, y - 39, 40, 31), box(1749, y - 35, 32, 23)], 1); fig(L, 'mouse', 1766, y - 14, .5, { a: 1 }); for (let i = 0; i < 4; i++) fig(L, 'mouse', 1630 + i * 27, y, .62); // a cinema for mice
  y = burrow(L, S, 640, 846, 190, 58); fig(L, 'mole', 610, y, 1.1); fig(L, 'candle', 654, y, .9); L.strip([[640, y - 1], [716, y - 1]], 2, 2); fig(L, 'hat', 690, y, .7); L.strip([[634, y], [632, y - 17], [674, y - 17], [676, y]], 2, 2)
  y = burrow(L, S, 240, 850, 180, 52); fig(L, 'skull', 206, y, .8); fig(L, 'key', 236, y - 4, .9); fig(L, 'bottle', 290, y, .9, { rot: 1.4 }); y = burrow(L, S, 2130, 848, 200, 56); fig(L, 'fishbone', 2090, y - 8, 1); fig(L, 'rat', 2170, y, 1.05, { flip: -1 }); burrow(L, S, 1440, 858, 74, 34, { dark: 1 }); fig(L, 'snail', 1440, 868, .8); burrow(L, S, 880, 862, 90, 34, { dark: 1 }); fig(L, 'boot', 880, 872, .8, { rot: -.3 })
  for (const x of [330, 460, 770, 980, 1290, 1560, 1860, 2010, 2280]) root(L, x, 800, 50 + L.r() * 30, L.r() < .5 ? 1 : -1); L.done()
  const T = S.clock; S.over.push((ctx, t) => { const h = S.state.clock ?? (10.2 + t / 45), a = h * TAU / 12 - Math.PI / 2, m = Math.floor(h * 60) / 60 * TAU - Math.PI / 2; ctx.fillStyle = '#000'; for (const [q, l, w] of [[a, 21, 6], [m, 33, 4]]) { poly(ctx, [[T.x - Math.cos(q) * 8 - Math.sin(q) * 1, T.y - Math.sin(q) * 8 + Math.cos(q)], [T.x + Math.cos(q) * l * .7 - Math.sin(q) * w * .7, T.y + Math.sin(q) * l * .7 + Math.cos(q) * w * .7], [T.x + Math.cos(q) * l, T.y + Math.sin(q) * l], [T.x + Math.cos(q) * l * .7 + Math.sin(q) * w * .7, T.y + Math.sin(q) * l * .7 - Math.cos(q) * w * .7]]); ctx.fill() } ctx.fillRect(T.x - 3, T.y - 3, 6, 6) })
  S.behind.push((ctx, t, env) => { const m = env.monument || 0; if (m < .005) return; const x = 905, y = 674; ctx.beginPath(); ctx.rect(x - 200, y - 400, 400, 401); ctx.clip(); const dy = (1 - m) * 262 + (m < 1 ? Math.sin(t * 23) * 1.2 : 0); if (props) { try { ctx.save(); props(ctx, 'monument', x, y + dy, 1, { t }); ctx.restore(); return } catch { ctx.restore() } } statue(ctx, x, y + dy) })
  S.over.push((ctx, t) => { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.globalAlpha = .8; ctx.setLineDash([9, 5]); ctx.lineDashOffset = -t * 60; for (const [d, a] of [[-1, 58], [-1, 40], [1, 46]]) { ctx.beginPath(); ctx.moveTo(1180 + (d < 0 ? -28 : 40), d < 0 ? 611 : 628); ctx.quadraticCurveTo(1180 + d * a - 8, d < 0 ? 596 : 626, 1180 + d * (a + 14), 698); ctx.stroke() } ctx.setLineDash([]) })
  S.over.push(washing(150, 330, 262, 380, [['shirt', .2, .7], ['sock', .42, .8], ['pants', .62, .7], ['bib', .82, .8]], .7), flag(2062, 246, 44, 24, { swallow: 1, a: .8 }))
  S.behind.push(washing(1950, 400, 2090, 392, [['bloom', .18, .8], ['shirt', .42, .75], ['sock', .62, .8], ['sock', .7, .8], ['sheet', .86, .6]], .6))
  S.behind.push(bunting(718, 470, 1470, 420, 74, 26, .62), passer(S, 1816, 580, 'lady', 13, 2, 1.1), passer(S, 672, 680, 'man', 17, 9, 1.2), passer(S, 104, 400, 'child', 15, 5, 1.2)); S.skyLife = flock(7, 170, 46)
  // black card right in front of the lens: only corners and the lowest edge
  L = setAt(S, { p: 1.22, res: 1.4, y0: -40, y1: 250, seed: 15, tex: .03 }); { for (const [x, y, r] of [[-84, 40, 52], [-20, 12, 46], [-112, 120, 40], [40, -14, 36]]) crown(L, x, y, r, 1)
    const br = (x, d) => { L.strip(bez([x, -40], [x + d * 40, 10], [x + d * 120, 30], [x + d * 220, 20]), 14, 2, 1); for (const [u, v, r] of [[30, 6, 42], [96, 30, 38], [160, 24, 32], [214, 22, 24]]) crown(L, x + d * u, v, r, 1) }; br(604, 1); br(1800, -1); br(2540, -1)
    const X = 1080; L.strip([[X, -40], [X, 26]], 3, 3); L.strip([[X + 60, -40], [X + 60, 24]], 3, 3); L.lace([[[X - 26, 26], [X + 88, 22], [X + 92, 66], [X - 24, 70]], [[X - 18, 33], [X + 80, 30], [X + 83, 59], [X - 16, 62]]], 1); fig(L, 'fishbone', X + 32, 47, 1.35); X; const Y = 1330; L.strip([[Y, -40], [Y, 40]], 2.4, 2.4); L.lace([[[Y - 20, 40], [Y + 20, 40], [Y + 14, 82], [Y - 14, 82]], [[Y - 13, 47], [Y + 13, 47], [Y + 9, 76], [Y - 9, 76]]], 1); L.strip([[Y, 40], [Y, 82]], 2, 2) } S.fronts.push(L.done(.7))
  L = setAt(S, { p: 1.22, res: 1.25, y0: 770, y1: 940, seed: 16, tex: .02 }); { const P = [[L.x0, 950]]; for (let x = L.x0; x < L.x1; x += 24) P.push([x, 893 + Math.sin(x * .02) * 4 + (L.r() - .5) * 4]); P.push([L.x1, 950]); L.sheet(P, 1); for (const x of [-124, -84, 470, 1010, 1480, 1960, 2500, 2545]) tuft(L, x, 896, 34 + L.r() * 26, 1, 8); for (const [x, d] of [[-134, 1], [2548, -1]]) fern(L, x, 900, 96, d); fig(L, 'frog', 1040, 893, 1.2); fig(L, 'snail', 1370, 892, 1.2) } S.fronts.push(L.done(.7))
  for (const [x, y, k, v, p] of [[120, 60, .9, 5, .1], [930, 120, .62, 3, .08], [1270, 36, 1.05, 6, .12]]) S.clouds.push({ s: S.cs, x, y, k, v, p, a: .5 })
}
function statue(ctx, x, y) { ctx.fillStyle = '#000'; ctx.globalAlpha = .8; const P = HANDP || [[-34, 0], [-28, -20], [-20, -40], [-30, -78], [-54, -112], [-62, -132], [-52, -140], [-38, -128], [-24, -108], [-30, -170], [-33, -204], [-24, -210], [-17, -200], [-10, -140], [-6, -190], [-4, -226], [6, -228], [10, -214], [9, -140], [18, -196], [24, -214], [33, -210], [33, -196], [24, -132], [36, -168], [44, -182], [51, -176], [49, -160], [36, -96], [26, -52], [22, -36], [28, -20], [34, 0]]; poly(ctx, P.map(([a, b]) => [x + a, y + b])); ctx.fill(); ctx.globalAlpha = 1 }

/* ------------------------------------------------------------------ 2. the river gorge */
function buildRiver(S) {
  const GL = 1000, GR = 1290; S.anchors = { bankL: { x: GL, y: GROUND }, bankR: { x: GR, y: GROUND }, mill: { x: 1650, y: GROUND }, wheel: { x: 1914, y: 624 }, left: { x: 100, y: GROUND }, right: { x: 1900, y: GROUND }, shrine: { x: 560, y: GROUND }, lamp1: { x: 806, y: GROUND } }; S.ground = x => x > GL && x < GR ? null : GROUND; S.gap = [GL, GR]
  makeSky(S, 700, 210, { tilt: .2, disc: 54 })
  let L = setAt(S, { p: .16, res: .7, y0: 240, y1: 900, seed: 21, tex: .4 }); { const pk = (y, a, st, am) => { const P = [[L.x0, 920]]; for (let x = L.x0, i = 0; x <= L.x1 + st; x += st, i++) P.push([x + (L.r() - .5) * st * .4, y - (i % 2 ? am * (.5 + L.r() * .7) : 0)]); P.push([L.x1, 920]); L.torn(P, a, 3) }; pk(560, .12, 120, 200); pk(640, .13, 92, 130); hills(L, 690, 20, .1) } S.far.push(L.done(1.7))
  L = setAt(S, { p: .36, res: .8, y0: 260, y1: 900, seed: 22, tex: .38 }); { const P = [[L.x0, 920], [L.x0, 470], [480, 520], [700, 640], [930, 730], [1080, 760], [1240, 690], [1420, 640], [1700, 600], [L.x1, 560], [L.x1, 920]]; L.torn(P, .2, 3); for (let i = 0; i < 22; i++) { const x = L.x0 + 20 + i * 66, y = x < 1050 ? lerp(470, 740, clamp((x - 200) / 850)) : lerp(740, 570, clamp((x - 1050) / 600)); fir(L, x, y + 14, 60 + L.r() * 70, .22) }
    house(L, S, { x: 470, w: 46, h: 130, base: 540, lean: -16, a: .2, roof: 'step', rh: 40, wins: [[.5, 80, 12, 22, { frame: 0, bar: 2 }]] }); L.cut([[492, 372], [500, 392], [512, 380], [520, 350], [480, 350]], 1) } L.mist(560, 860, .4); S.far.push(L.done(1))
  L = setAt(S, { p: .66, res: 1, y0: 120, y1: 960, seed: 23, tex: .34 }); { const P = [[L.x0, 980], [L.x0, 690], [760, 716], [930, 742], [1010, 800], [1050, 980]], Q = [[1200, 980], [1235, 800], [1300, 742], [1500, 720], [L.x1, 700], [L.x1, 980]]; L.torn(P, .3, 3); L.torn(Q, .3, 3); for (const [x, h, le] of [[260, 330, .1], [420, 380, -.05], [590, 300, .12], [760, 230, .1], [1390, 240, -.12], [1540, 300, -.05], [1690, 350, .08], [1830, 320, -.1]]) tree(L, x, x < 1100 ? 712 : 726, h, .3, { lean: le, leaf: .8 }); for (let i = 0; i < 9; i++) fir(L, (i < 5 ? 330 + i * 116 : 960 + i * 112), 730, 100 + L.r() * 60, .24) } L.mist(520, 760, .52); S.mids.push(L.done(.5))
  L = S.main = setAt(S, { p: 1, res: 1.5, seed: 24, tex: .24, y1: 960 })
  // left bank: one great leaning willow, a shrine, a fingerpost that points into the void
  tree(L, 96, 762, 560, .6, { lean: .14, depth: 4, leaf: .9 }); for (let i = 0; i < 26; i++) { const x = 60 + i * 13 + L.r() * 8, y = 190 + L.r() * 160; const l = 120 + L.r() * 170; L.strip(bez([x, y], [x + 6, y + l * .4], [x - 5, y + l * .7], [x + 4, y + l]), 1.6, .8, .5); for (let k = 1; k < 8; k++) for (const s of [-1, 1]) L.sheet(drop(x + 2, y + l * k / 8, Math.PI / 2 + s * .7, 11, 5), .5, .1) }
  fig(L, 'owl', 206, 440, 1.1, { a: .9 }); L.strip([[196, 441], [262, 432]], 4, 2, .7)
  { L.strip([[300, 360], [303, 520]], 1.6, 1.6, .6); L.strip([[338, 350], [336, 520]], 1.6, 1.6, .6); L.sheet([[294, 520], [345, 518], [345, 526], [294, 528]], .75); fig(L, 'teddy', 318, 519, .9, { a: .8 }) } // a swing, someone left a bear on it
  { const x = 560; L.sheet([[x - 18, 762], [x - 13, 650], [x + 13, 650], [x + 18, 762]], .5); L.sheet([[x - 34, 652], [x - 30, 580], [x + 30, 578], [x + 34, 652]], .5); L.sheet([[x - 46, 584], [x, 534], [x + 46, 582]], .66); tiles(L, [[x - 46, 584], [x, 534], [x + 46, 582]], 10, .2); L.strip([[x, 536], [x, 508]], 4, 3, .9); L.strip([[x - 9, 518], [x + 9, 517]], 3, 3, .9); win(L, S, [[x - 20, 594], [x + 20, 592], [x + 20, 645], [x - 20, 646]], { arch: 1, kind: 'none', frame: .2, who: 'candle', whoS: 1.1 }); S.lamps.push({ x, y: 622 }); fig(L, 'pot', x - 32, 762, .8, { a: .8 }); fig(L, 'pot', x + 34, 762, .9, { a: .8 }) }
  { L.strip([[430, 762], [424, 640]], 7, 6, .7); for (const [y, d, l] of [[652, 1, 66], [676, -1, 52], [698, 1, 44]]) { const x = 426; L.sheet(d > 0 ? [[x - 8, y - 8], [x + l, y - 13], [x + l + 14, y - 4], [x + l, y + 5], [x - 8, y + 8]] : [[x + 8, y - 8], [x - l, y - 11], [x - l - 13, y], [x - l, y + 8], [x + 8, y + 8]], .7); for (let i = 0; i < 4; i++) L.slit([[x + d * (6 + i * l * .21), y - 4], [x + d * (12 + i * l * .21), y + 3]], 1.8, 1.8, .8) } perch(S, 424, 641, .9) }
  lamppost(L, S, 806, 760, 214, .84); { L.lace([[[846, 700], [930, 694], [932, 736], [848, 740]], box(853, 706, 72, 27)], .7); L.strip([[860, 738], [862, 762]], 4, 4, .7); L.strip([[918, 734], [916, 762]], 4, 4, .7); for (let i = 0; i < 3; i++) L.strip([[861, 712 + i * 8], [914 - i * 11, 711 + i * 8]], 2.6, 2.6, .8) }
  // right bank: the mill
  house(L, S, { x: 1558, w: 276, h: 300, lean: -20, flare: 34, a: .42, roof: 'side', rh: 168, eave: 30, timber: 4, rows: 2, wins: [[.16, 218, 38, 54, { cur: 1, who: 'lady', whoS: .75 }], [.5, 218, 38, 54, { shut: 2, box: 1 }], [.84, 216, 38, 54, { who: 'cat', whoS: .8 }], [.13, 134, 38, 50, { kind: 'lattice' }], [.62, 134, 38, 50, { kind: 'six', who: 'child', whoS: 1 }], [.72, 40, 62, 64, { kind: 'six', who: 'bottle', whoU: .3, whoS: .8 }]] }); door(L, S, 1650, 758, 66, 132)
  house(L, S, { x: 1640, w: 64, h: 56, base: 388, lean: -4, a: .45, roof: 'gable', rh: 50, eave: 9, wins: [[.5, 10, 32, 40, { who: 'owl', whoS: .9 }]] }); chimney(L, 1766, 330, 36, 84, .62, { lean: 10, pots: [0] }); L.strip([[1702, 296], [1698, 214]], 4, 2, .9); fig(L, 'fishbone', 1702, 222, .95, { a: .95 }) // the mill weather fish
  { L.sheet([[1838, 470], [2130, 440], [2130, 456], [1838, 488]], .72); for (const x of [1872, 1960, 2050]) { L.strip([[x, 478], [x - 8, 762]], 9, 11, .55) } L.strip([[1866, 700], [1960, 560]], 5, 5, .5); L.sheet([[1905, 762], [1908, 630], [1920, 630], [1923, 762]], .6); S.wheel = { x: 1914, y: 624, r: 116 } }
  { for (const [x, h] of [[1462, 34], [1490, 40], [1516, 30]]) { L.sheet([[x - 16, 762], [x - 19, 762 - h * .5], [x - 11, 762 - h], [x + 11, 762 - h + 2], [x + 18, 762 - h * .5], [x + 15, 762]], .62); L.sheet([[x - 9, 762 - h], [x - 13, 750 - h], [x + 12, 750 - h], [x + 9, 762 - h]], .62) } fig(L, 'mouse', 1490, 714, .8, { a: .95 }); fig(L, 'rat', 1424, 761, .8, { a: .9 }) }
  tree(L, 1392, 762, 300, .5, { lean: -.22, bare: 1, depth: 4 }); perch(S, 1352, 560, .9, -1); perch(S, 1590, 292, .8); for (const [x, h] of [[30, 40], [250, 26], [500, 20], [690, 24], [742, 32], [960, 22], [1330, 26], [1560, 22], [1850, 34]]) tuft(L, x, 762, h, .75); L.mist(540, 768, .3)
  ivy(L, 1572, 760, 520, 44, .62); poster(L, 1782, 640, 32, 44, .06, 'hand'); nest(L, 1776, 236)
  // the broken bridge: ropes, posts, half planks; cliff faces with cut layers of rock
  const cliff = (x0, x1, edge, d) => { const P = [[x0, 1010], [x0, 760]]; if (d < 0) { P.length = 0; P.push([x0, 1010]); for (let x = x0; x < edge - 6; x += 13) P.push([x, 759 + ((x / 13) & 1) * 2]); P.push([edge, 759], [edge + 2, 772], [edge - 16, 790], [edge - 8, 822], [edge - 30, 850], [edge - 24, 890], [edge - 46, 930], [edge - 40, 1010]) } else { P.length = 0; P.push([edge + 34, 1010], [edge + 44, 930], [edge + 22, 896], [edge + 30, 846], [edge + 8, 816], [edge + 14, 786], [edge - 2, 772], [edge, 759]); for (let x = edge + 8; x < x1; x += 13) P.push([x, 759 + ((x / 13) & 1) * 2]); P.push([x1, 1010]) } L.sheet(P, .95, 1) }
  cliff(L.x0, 0, GL, -1); cliff(0, L.x1, GR, 1)
  for (let k = 0; k < 7; k++) { const y = 784 + k * 24; for (const [e, d] of [[GL - 26, -1], [GR + 28, 1]]) { let x = e + d * L.r() * 8; for (let i = 0; i < 5; i++) { const l = 16 + L.r() * 46; L.slit([[x, y + L.r() * 5], [x + d * l * .5, y + 4 + L.r() * 5], [x + d * l, y + L.r() * 6]], 2.2, .8, .55 - i * .09); x += d * (l + 8 + L.r() * 14) } } }
  for (const [e, d] of [[GL, -1], [GR, 1]]) { for (const [o, h, le] of [[8, 88, 0], [82, 80, 3], [156, 76, -4]]) { const x = e + d * o; L.sheet([[x - 5, 764], [x - 5 + le, 764 - h], [x + le, 757 - h], [x + 5 + le, 764 - h], [x + 6, 764]], .72); L.sheet(arc(x + le, 754 - h, 6, 6, 0, TAU, 8), .72) } L.strip(bez([e + d * 156 - 4, 694], [e + d * 130, 716], [e + d * 104, 714], [e + d * 82, 690]), 3.4, 3.4, .72); L.strip(bez([e + d * 82, 690], [e + d * 56, 714], [e + d * 30, 710], [e + d * 8, 684]), 3.4, 3.4, .72) }
  for (const [e, d, k] of [[GL, 1, 1], [GR, -1, .74]]) { const q = bez([e - d * 34, 930], [e - d * 6, 862], [e + d * 22 * k, 824], [e + d * 88 * k, 806], 16), P = ribbon(q, 40, 25); P.splice(17, 0, [e + d * 98 * k, 797], [e + d * 90 * k, 804], [e + d * 101 * k, 813]); L.sheet(P, .95, 1); for (let i = 2; i < 16; i += 2) { const p = q[i], o = q[i - 1], t = Math.atan2(p[1] - o[1], p[0] - o[0]) + Math.PI / 2; L.slit([[p[0] - Math.cos(t) * 13, p[1] - Math.sin(t) * 13], [p[0] + Math.cos(t) * 12, p[1] + Math.sin(t) * 12]], 1.7, 1.3, .5) } L.sheet([[e - d * 30, 772], [e + d * 10, 774], [e + d * 34 * k, 800], [e + d * 22 * k, 822], [e - d * 20, 850]], .95, 1); tuft(L, e + d * 70 * k, 798, 15, .9, 5) }   // what is left of the stone arch
  { const x = 1150; L.sheet([[x - 30, 1010], [x - 25, 900], [x - 31, 892], [x - 24, 862], [x - 12, 868], [x - 4, 848], [x + 10, 856], [x + 16, 872], [x + 25, 866], [x + 27, 893], [x + 22, 902], [x + 30, 1010]], .7, 1); for (let k = 0; k < 5; k++) L.slit([[x - 24 + (k % 2) * 7, 880 + k * 13], [x + 6 + (k % 2) * 12, 879 + k * 13]], 1.8, 1.2, .5); L.strip([[x - 3, 848], [x - 2, 822]], 1.8, 1.8, .92); L.sheet([[x - 22, 822], [x - 10, 811], [x + 5, 813], [x + 8, 796], [x + 13, 791], [x + 18, 794], [x + 35, 800], [x + 17, 800], [x + 14, 814], [x + 4, 825], [x - 10, 826]], .92, .2) }
  L.sheet([[996, 760], [1026, 763], [1021, 769], [1033, 772], [996, 774]], .95); L.sheet([[992, 776], [1012, 779], [1004, 786], [990, 786]], .95); L.sheet([[1294, 760], [1262, 764], [1268, 769], [1254, 773], [1294, 775]], .95); fig(L, 'bathang', 1262, 790, .7)
  let y = burrow(L, S, 780, 842, 210, 62); fig(L, 'mole', 730, y, 1.1); L.strip([[752, y - 8], [790, y - 30]], 2.4, 2.4); L.sheet([[790, y - 34], [800, y - 26], [786, y - 22]], 1); fig(L, 'mole', 850, y, .9, { flip: -1 }); fig(L, 'candle', 818, y, .7); y = burrow(L, S, 480, 850, 190, 56); fig(L, 'fishbone', 440, y - 8, 1.1); fig(L, 'cat', 510, y, .8, { flip: -1 }); y = burrow(L, S, 180, 846, 190, 56); fig(L, 'helmet', 140, y, .9); fig(L, 'skull', 178, y, .8); fig(L, 'key', 210, y - 5, .8); y = burrow(L, S, 1500, 846, 220, 60); for (let i = 0; i < 3; i++) fig(L, 'mouse', 1440 + i * 32, y, .8); L.sheet([[1530, y], [1534, y - 22], [1572, y - 22], [1576, y]], 1); fig(L, 'candle', 1552, y - 22, .6); y = burrow(L, S, 1800, 850, 190, 54); fig(L, 'frog', 1760, y, 1); fig(L, 'frog', 1790, y, .7); fig(L, 'frog', 1812, y, .55); fig(L, 'boot', 1850, y, 1); for (const x of [90, 330, 620, 1650, 1930]) root(L, x, 790, 60, 1); L.done()
  S.skyLife = flock(5, 150, 38); S.behind.push(passer(S, 1690, 542, 'man', 14, 3, .95), passer(S, 1600, 540, 'cat', 19, 8, .9))
  const w = S.wheel; S.behind.push((ctx, t, env) => { ctx.fillStyle = '#000'; for (let k = 0; k < 4; k++) { const y = 846 + k * 19, a = [.3, .4, .5, .6][k], v = (k % 2 ? 1 : -1) * (16 + k * 7); ctx.globalAlpha = a; ctx.beginPath(); ctx.moveTo(930, 1000); const s = 22 + k * 5, o = ((t * v) % s + s) % s; for (let x = 930 - s + o; x < 1370; x += s) { const b = Math.sin(x * .05 + t * 2 + k) * 2.5; ctx.lineTo(x, y + 5 + b); ctx.quadraticCurveTo(x + s * .35, y + 5 + b, x + s * .55, y - 5 + b); ctx.quadraticCurveTo(x + s * .72, y - 6 + b, x + s * .62, y + 1 + b) } ctx.lineTo(1380, 1000); ctx.fill(); if (k === 1) { ctx.globalAlpha = .95; const bx = 1040 + ((t * 9) % 210), by = 862 + Math.sin(t * 2) * 2; poly(ctx, [[bx - 15, by - 4], [bx + 15, by - 4], [bx + 9, by + 5], [bx - 9, by + 5]]); ctx.fill(); poly(ctx, [[bx - 9, by - 4], [bx, by - 20], [bx + 9, by - 4]]); ctx.fill() } } ctx.globalAlpha = 1 })
  S.behind.push((ctx, t, env) => { ctx.translate(w.x, w.y); ctx.rotate(t * (.35 + (env.rain || 0) * .3)); ctx.fillStyle = '#000'; ctx.globalAlpha = .72; ctx.beginPath(); const ad = (P) => { P.forEach((p, i) => i ? ctx.lineTo(...p) : ctx.moveTo(...p)); ctx.closePath() }; ad(arc(0, 0, w.r, w.r, 0, TAU, 32)); ad(arc(0, 0, w.r - 9, w.r - 9, 0, TAU, 32)); ad(arc(0, 0, w.r - 22, w.r - 22, 0, TAU, 30)); ad(arc(0, 0, w.r - 27, w.r - 27, 0, TAU, 30)); ctx.fill('evenodd'); for (let i = 0; i < 12; i++) { ctx.rotate(TAU / 12); ctx.fillRect(w.r - 26, -3, 36, 5); if (i % 2) ctx.fillRect(8, -3, w.r - 30, 6) } poly(ctx, arc(0, 0, 15, 15, 0, TAU, 9)); ctx.fill() })
  S.over.push((ctx, t) => { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.globalAlpha = .75; ctx.setLineDash([16, 7]); ctx.lineDashOffset = -t * 90; for (const o of [0, 9, 18]) { ctx.beginPath(); ctx.moveTo(1862 - o * .4, 478); ctx.quadraticCurveTo(1832 - o * .5, 500, 1822 - o * .5 + 6, 620); ctx.lineTo(1824 - o * .5, 758); ctx.stroke() } ctx.setLineDash([]) }, (ctx, t, env) => { ctx.fillStyle = '#000'; ctx.strokeStyle = '#000'; ctx.lineWidth = 2; for (const [x, y, d, l] of [[1006, 772, 1, 62], [1284, 772, -1, 78]]) { const a = Math.sin(t * 1.4 + x) * .1 + (env.wind || 0) * .25; const px = x + Math.sin(a) * l, py = y + Math.cos(a) * l; for (const o of [0, 9]) { ctx.beginPath(); ctx.moveTo(x + o * d, y); ctx.lineTo(px + o * d, py); ctx.stroke() } for (let i = 1; i <= 3; i++) { const u = i / 3; ctx.save(); ctx.translate(lerp(x, px, u) + 4 * d, lerp(y, py, u)); ctx.rotate(-a + (i - 2) * .12); ctx.fillRect(-14, -3, 28, 6); ctx.restore() } } })
  L = setAt(S, { p: 1.24, res: 1.3, y0: -40, y1: 270, seed: 25, tex: .03 }); { const br = (x, d, k = 1) => { L.strip(bez([x, -40], [x + d * 60 * k, 0], [x + d * 150 * k, 60], [x + d * 260 * k, 50]), 18, 2); for (const [u, v, r] of [[20, -4, 50], [80, 22, 44], [140, 48, 36], [200, 54, 28], [252, 50, 20], [60, 64, 26]]) crown(L, x + d * u * k, v, r * k, 1) }; br(-140, 1, 1.15); br(1010 + 640, -1, .9); br(2130, -1, 1.1); L.strip([[330, -40], [330, 60]], 1.6, 1.6); const sp = [330, 66]; L.sheet(arc(sp[0], sp[1], 6, 8), 1); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) L.strip([[sp[0], sp[1] - 2 + i], [sp[0] + s * 12, sp[1] - 12 + i * 6], [sp[0] + s * 16, sp[1] - 2 + i * 7]], 1.4, 1) } S.fronts.push(L.done(.8))
  L = setAt(S, { p: 1.24, res: 1.2, y0: 760, y1: 960, seed: 26, tex: .02 }); { for (const [a, b] of [[L.x0, 850], [1330, L.x1]]) { const P = [[a, 970]]; for (let x = a; x < b; x += 24) P.push([x, 893 + Math.sin(x * .02) * 5 + (L.r() - .5) * 4 + (a < 0 || a < 800 ? smooth(b - 90, b, x) : 1 - smooth(a, a + 90, x)) * 70]); P.push([b, 970]); L.sheet(P, 1) } for (const x of [-130, -80, 250, 640, 1660, 2060, 2120]) tuft(L, x, 898, 44 + L.r() * 26, 1, 9); for (const [x, d] of [[-140, 1], [2136, -1]]) fern(L, x, 902, 110, d) } S.fronts.push(L.done(.8))
  for (const [x, y, k, v, p] of [[0, 30, 1.1, 7, .08], [560, 90, .7, 5, .06], [1130, 40, .95, 8, .1]]) S.clouds.push({ s: S.cs, x, y, k, v, p, a: .55 })
}
function fir(L, x, y, h, a) { const P = [[x, y - h]], n = 5; for (let i = 1; i <= n; i++) { const w = h * .3 * i / n; P.push([x + w, y - h + h * .92 * i / n], [x + w * .5, y - h + h * .87 * i / n]) } P.push([x + h * .03, y], [x - h * .03, y]); for (let i = n; i >= 1; i--) { const w = h * .3 * i / n; P.push([x - w * .5, y - h + h * .87 * i / n], [x - w, y - h + h * .92 * i / n]) } L.sheet(P, a, .5) }

/* ------------------------------------------------------------------ 3. the rampart */
function buildRampart(S) {
  S.anchors = { cannon: { x: 1180, y: GROUND }, gate: { x: 1500, y: GROUND }, field: { x: 420, y: GROUND }, left: { x: 90, y: GROUND }, right: { x: 1710, y: GROUND }, lamp1: { x: 1380, y: GROUND }, lamp2: { x: 1620, y: GROUND } }
  makeSky(S, 330, 380, { tilt: .12, disc: 74, rays: 32 })
  let L = setAt(S, { p: .18, res: .7, y0: 380, y1: 820, seed: 31, tex: .4 }); hills(L, 628, 26, .14); for (let i = 0; i < 9; i++) { const x = 330 + i * 52, h = 22 + L.r() * 16; L.sheet([[x - h, 640], [x, 640 - h * 1.2], [x + h, 640]], .22); L.strip([[x, 640 - h * 1.2], [x, 640 - h * 1.2 - 16]], 1.6, 1.2, .3); L.sheet([[x, 640 - h * 1.2 - 16], [x + 13, 640 - h * 1.2 - 12], [x, 640 - h * 1.2 - 8]], .3) } hills(L, 676, 14, .12, 2); S.far.push(L.done(1.4)) // the tents of the others
  L = setAt(S, { p: .4, res: .85, y0: 260, y1: 820, seed: 32, tex: .36 }); { hills(L, 690, 16, .18, 1.4); const x = 620, y = 700; L.strip([[x - 60, y], [x - 8, y - 96]], 7, 5, .34); L.strip([[x + 60, y], [x + 8, y - 96]], 7, 5, .34); L.strip([[x - 84, y - 2], [x + 84, y - 2]], 7, 7, .34); L.strip([[x + 84, y - 40], [x, y - 98], [x - 104, y - 176]], 8, 4, .34); L.sheet(box(x + 66, y - 62, 34, 34), .34); L.lace([arc(x - 62, y - 4, 15), arc(x - 62, y - 4, 9)], .34); L.lace([arc(x + 58, y - 4, 15), arc(x + 58, y - 4, 9)], .34); L.strip([[x - 104, y - 176], [x - 110, y - 130]], 1.5, 1.5, .34); L.sheet(arc(x - 110, y - 124, 9, 9), .34) // a catapult, loaded with a cheese
    for (let i = 0; i < 34; i++) { const px = 250 + i * 10 + L.r() * 5, h = 50 + L.r() * 26; L.strip([[px, 706], [px + 5, 706 - h]], 1.4, 1.1, .32); L.sheet([[px + 3, 706 - h], [px + 5, 696 - h], [px + 8, 706 - h]], .32) } house(L, S, { x: 820, w: 60, h: 90, base: 700, lean: 10, a: .22, roof: 'gable', rh: 60, wins: [[.5, 40, 14, 22, { frame: 0, bar: 2 }]] }); tree(L, 930, 704, 170, .24, { bare: 1 }) } L.mist(560, 800, .4); S.far.push(L.done(.9))
  L = setAt(S, { p: .7, res: 1, y0: 60, y1: 820, seed: 33, tex: .34 }); { hills(L, 716, 9, .2, 2); for (const [x, h, le] of [[210, 330, .16], [380, 250, .05], [700, 280, -.1], [850, 200, .1]]) tree(L, x, 726, h, .26, { lean: le }); town(L, S, 1080, L.x1, 640, 180, 330, .22); L.sheet([[1000, 820], [1020, 560], [L.x1, 380], [L.x1, 820]], .12) } L.mist(500, 780, .52); S.mids.push(L.done(.5))
  L = S.main = setAt(S, { p: 1, res: 1.5, seed: 34, tex: .26 })
  // the wall climbs out of the picture: the strong diagonal of this set
  const top = x => 452 - (x - 1040) * .235, W = [[1030, 762], [1042, top(1040)]]; let up = true; for (let x = 1040; x < 1710; x += up ? 40 : 28, up = !up) { const w = up ? 40 : 28; if (up) W.push([x, top(x) - 40], [x + w, top(x + w) - 40]); else W.push([x, top(x)], [x + w, top(x + w)]) } W.push([1712, top(1712)], [1712, 762]); L.sheet(W, .42, 1); L.opaque(W); L.sheet([[1030, top(1030) + 34], [1712, top(1712) + 30], [1712, top(1712) + 44], [1030, top(1030) + 48]], .28)
  for (let i = 0; i < 13; i++) { const x = 1052 + i * 52; L.sheet([[x, top(x) + 44], [x + 20, top(x + 20) + 44], [x + 16, top(x) + 62], [x + 6, top(x) + 66]], .4) }
  for (let k = 0; k < 9; k++) { const y0 = 742 - k * 32; for (let x = 1046 + (k % 2) * 26; x < 1700; x += 52) { const y = y0 - (x - 1040) * .235 * (k / 9); if (y < top(x) + 74 || L.r() < .25) continue; const w = 34 + L.r() * 12; L.slit([[x, y], [x + w, y - 3 - k * .7]], 1.8, 1.4, .38); if (L.r() < .5) L.slit([[x + w, y - 3], [x + w + 2, y - 26]], 1.5, 1.2, .3) } }
  for (const x of [1092, 1300, 1440]) { const y = top(x) + 110; L.cut([[x - 3, y - 26], [x + 3, y - 26], [x + 3, y + 26], [x - 3, y + 26]], .9); L.cut([[x - 12, y - 4], [x + 12, y - 5], [x + 12, y + 1], [x - 12, y + 2]], .9) } win(L, S, [[1186, 540], [1230, 536], [1230, 590], [1186, 592]], { arch: 1, kind: 'lattice', who: 'candle' })
  fig(L, 'cat', 1062, 414, .9, { a: .9 }); for (const [x, d] of [[1186, 1], [1208, -1], [1394, 1]]) perch(S, x, top(x) - 40, .85, d); { const x = 1262; fig(L, 'man', x, top(x) + 2, .9, { a: .85 }); fig(L, 'helmet', x, top(x) - 40, .56, { a: .85 }); L.strip([[x + 18, top(x)], [x + 24, top(x) - 92]], 2.6, 2, .85); L.sheet([[x + 21, top(x) - 90], [x + 25, top(x) - 108], [x + 28, top(x) - 90]], .85) } // the sleeping guard
  { const a = [1330, top(1330) + 60]; L.strip([[1330, top(1330) - 6], [1326, 640]], 1.6, 1.6, .7); L.lace([[[1312, 640], [1342, 638], [1338, 664], [1316, 666]], [[1319, 646], [1335, 645], [1333, 659], [1321, 660]]], .8) } // a basket on a rope, somebody's supper
  // gate
  L.lace([arc(1500, 650, 92, 108, Math.PI, TAU, 16).concat([[1592, 762], [1408, 762]]), arc(1500, 654, 68, 84, Math.PI, TAU, 14).concat([[1568, 762], [1432, 762]])], .45); L.cut(arc(1500, 654, 68, 84, Math.PI, TAU, 14).concat([[1568, 762], [1432, 762]]), .8); for (let i = 0; i < 7; i++) { const x = 1441 + i * 20, y = 574 + Math.abs(i - 3) ** 2 * 5; L.strip([[x, y], [x, 646]], 3.6, 3.6, .75); L.sheet([[x - 5, 644], [x, 660], [x + 5, 644]], .75) } for (const y of [604, 630]) L.strip([[1434, y], [1566, y]], 3.4, 3.4, .75); L.sheet([[1478, 536], [1522, 534], [1526, 572], [1500, 588], [1476, 573]], .6); fig(L, 'key', 1488, 562, .75, { a: 1 })
  // the round tower with its hat
  house(L, S, { x: 1704, w: 200, h: 560, lean: 16, flare: 10, a: .46, roof: 'gable', rh: 190, tiled: 1, wins: [[.25, 430, 34, 60, { arch: 1, who: 'lady', whoS: .8 }], [.62, 430, 34, 60, { arch: 1, cur: 1 }], [.42, 300, 30, 56, { arch: 1, kind: 'lattice' }], [.3, 90, 40, 60, { arch: 1, kind: 'six', who: 'rat' }]] }); for (let k = 0; k < 14; k++) for (let i = 0; i < 4; i++) if (L.r() < .5) L.slit([[1716 + i * 46 + (k % 2) * 20, 740 - k * 34], [1744 + i * 46 + (k % 2) * 20, 739 - k * 34]], 1.7, 1.3, .35)
  L.inside(W, () => { L.sheet([[1030, 380], [1330, 330], [1100, 762], [1030, 762]], .08); L.sheet([[1330, 300], [1712, 260], [1712, 470]], .09); for (let i = 0; i < 26; i++) { const x = 1050 + L.r() * 640, y = 480 + L.r() * 260; if (y > top(x) + 80 && Math.abs(x - 1500) > 100) L.sheet([[x, y], [x + 30 + L.r() * 14, y - 3], [x + 31 + L.r() * 14, y + 20], [x + 2, y + 23]], .1, 1) } L.strip([[1118, top(1118) + 60], [1126, 520], [1116, 560], [1132, 600], [1124, 640]], 3, .8, .45) }); ivy(L, 1070, 760, 500, 60, .62); ivy(L, 1690, 760, 420, 60, .62); poster(L, 1346, 700, 36, 50, -.05, 'hand'); poster(L, 1650, 690, 30, 42, .07, 'crow'); nest(L, 1590, top(1590) - 40)
  lamppost(L, S, 1380, 760, 196, .84); lamppost(L, S, 1622, 760, 196, .84)
  // field side
  tree(L, 70, 762, 470, .66, { lean: .12, depth: 4 }); tree(L, 250, 762, 250, .4, { lean: -.06 }); { const x = 560; L.strip([[x, 762], [x + 5, 610]], 7, 5, .7); L.strip([[x - 62, 650], [x + 68, 638]], 5, 4, .7); L.sheet([[x - 26, 646], [x + 32, 641], [x + 40, 712], [x + 20, 700], [x + 8, 720], [x - 8, 702], [x - 30, 716]], .58); for (const [a, b] of [[-62, 650], [68, 638]]) for (let i = -2; i < 3; i++) L.strip([[x + a, b], [x + a + Math.sign(a) * 14, b + i * 5]], 1.5, .7, .7); L.sheet(arc(x + 5, 612, 15, 17), .7); L.cut(arc(x, 610, 2.6), .9); L.cut(arc(x + 10, 609, 2.6), .9); L.slit([[x - 3, 619], [x + 4, 622], [x + 12, 617]], 1.8, 1.8, .9); fig(L, 'helmet', x + 4, 600, .9, { a: .75 }); perch(S, x + 62, 638, .9, -1); perch(S, x - 48, 649, .8, 1, 'bird') } // a scarecrow in uniform
  { const x = 800; L.sheet([[x - 26, 762], [x - 22, 716], [x, 704], [x + 22, 716], [x + 26, 762]], .55); L.slit([[x - 12, 726], [x + 12, 725]], 2, 2, .7); L.slit([[x - 14, 735], [x + 14, 734]], 2, 2, .7); L.slit([[x - 9, 744], [x + 9, 743]], 2, 2, .7); fig(L, 'snail', x + 2, 706, .6, { a: .95 }) } // milestone
  for (let i = 0; i < 6; i++) { const x = 930 + (i % 3) * 20 + (i > 2 ? 10 : 0) - (i > 4 ? -10 : 0), y = i < 3 ? 752 : i < 5 ? 736 : 720; L.sheet(arc(i === 5 ? 950 : x, y, 9.6, 9.6, 0, TAU, 14), .84) } L.lace([[[880, 762], [878, 728], [912, 726], [914, 762]], box(886, 736, 20, 3), box(886, 748, 20, 3)], .7); fig(L, 'mouse', 896, 727, .6, { a: .95 }); for (const [x, h] of [[20, 40], [170, 30], [330, 24], [470, 34], [660, 28], [740, 22], [850, 18], [1040, 26], [1330, 16], [1690, 26]]) tuft(L, x, 762, h, .7); for (let i = 0; i < 9; i++) { const x = 300 + i * 70 + L.r() * 30, h = 20 + L.r() * 20; L.strip([[x, 762], [x + 2, 762 - h]], 1.5, 1, .7); L.sheet(star(x + 2, 762 - h, 6, 2.6, 6), .7) } // poppies
  L.mist(540, 768, .32); floorSheet(L, S, L.x0, 1030, { cob: false }); floorSheet(L, S, 1028, L.x1)
  let y = burrow(L, S, 420, 846, 230, 62); fig(L, 'mole', 370, y, 1.1); fig(L, 'helmet', 372, y - 13, .55); fig(L, 'mole', 420, y, 1); fig(L, 'helmet', 422, y - 12, .55); fig(L, 'mole', 474, y, 1, { flip: -1 }); L.strip([[446, y], [446, y - 30]], 1.6, 1.6); L.sheet([[446, y - 30], [462, y - 26], [446, y - 21]], 1); y = burrow(L, S, 760, 848, 200, 56); fig(L, 'horse', 730, y, .75); fig(L, 'skull', 790, y, .8); y = burrow(L, S, 1130, 846, 220, 60); for (let i = 0; i < 4; i++) L.sheet(arc(1066 + i * 19, y - 9, 9, 9, 0, TAU, 12), 1); L.sheet(arc(1075, y - 24, 9, 9, 0, TAU, 12), 1); fig(L, 'candle', 1160, y, 1); fig(L, 'mouse', 1200, y, .9, { flip: -1 }); y = burrow(L, S, 1500, 850, 230, 56); fig(L, 'rat', 1430, y, 1); fig(L, 'bottle', 1490, y, 1); fig(L, 'bottle', 1506, y, .8); fig(L, 'teddy', 1550, y, .9); y = burrow(L, S, 130, 850, 170, 54); fig(L, 'fishbone', 120, y - 8, 1); y = burrow(L, S, 1740, 848, 150, 54); fig(L, 'boot', 1720, y, 1); fig(L, 'key', 1744, y - 5, .8); for (const x of [40, 260, 560, 640, 900]) for (const d of [-1, 1]) root(L, x + d * 8, 786, 60, d); L.done()
  for (const [x, k] of [[1140, .9], [1470, 1.05], [1660, 1.1]]) { S.behind.push(flag(x, top(x) - 40 - 92 * k, 74 * k, 40 * k, { swallow: 1, hole: 1, dir: -1, a: .74 }), (ctx) => { ctx.fillStyle = '#000'; ctx.globalAlpha = .8; ctx.fillRect(x - 1.6, top(x) - 40 - 100 * k, 3.4, 104 * k + 30) }) } S.skyLife = flock(9, 210, -40); S.behind.push(passer(S, 1770, 300, 'man', 13, 4, 1)); S.over.push(flag(1826, 8, 70, 34, { swallow: 1, dir: -1, a: .8 }), washing(1052, 470, 1176, 446, [['sock', .2, .8], ['bloom', .5, .8], ['sock', .8, .8]], .7))
  L = setAt(S, { p: 1.23, res: 1.3, y0: -40, y1: 290, seed: 35, tex: .03 }); { const x0 = L.x0; L.strip(bez([-120, -40], [-40, 30], [60, 70], [190, 60]), 20, 3); for (const [x, y, r] of [[-96, 10, 58], [-30, 30, 50], [40, 62, 42], [110, 70, 34], [172, 60, 24], [-90, 110, 34], [10, -20, 44]]) crown(L, x, y, r, 1); const E = 1900; L.strip([[930, -40], [930, 10]], 2.4, 2.4); L.lace([star(930, 34, 26, 11, 7), arc(930, 34, 6)], 1) } S.fronts.push(L.done(.8))
  L = setAt(S, { p: 1.23, res: 1.2, y0: 760, y1: 940, seed: 36, tex: .02 }); { const P = [[L.x0, 950]]; for (let x = L.x0; x < L.x1; x += 24) P.push([x, 894 + Math.sin(x * .017) * 5 + (L.r() - .5) * 4]); P.push([L.x1, 950]); L.sheet(P, 1); for (const x of [-110, -60, 250, 640, 1300, 1700, 1900, 1950]) tuft(L, x, 898, 40 + L.r() * 26, 1, 9); for (const [x, d] of [[-120, 1], [1960, -1]]) fern(L, x, 902, 106, d); L.strip([[1010, 900], [1040, 838]], 5, 4); L.lace([arc(1010, 880, 26, 26, 0, TAU, 18), arc(1010, 880, 19, 19, 0, TAU, 16)], 1); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; L.strip([[1010, 880], [1010 + Math.cos(a) * 22, 880 + Math.sin(a) * 22]], 2.6, 2.6) } } S.fronts.push(L.done(.8))
  for (const [x, y, k, v, p] of [[200, 30, .8, 9, .1], [820, 70, 1.1, 6, .07], [1400, 20, .8, 8, .1]]) S.clouds.push({ s: S.cs, x, y, k, v, p, a: .5 })
}

/* ------------------------------------------------------------------ 4. the roofs at night */
function moonSprite(S, lit) {        // a big paper disc with a face, hung up by two ropes. Asleep while its lamp is out
  const c = mk(330, 330), g = c.getContext('2d'), R = 100, r = rnd(5); g.scale(1.5, 1.5); g.translate(110, 110); const K = lit ? 1 : .46, col = v => { const q = Math.round(255 * v); return `rgb(${q},${q},${q})` }
  const P = arc(0, 0, R, R, 0, TAU, 44).map(([a, b]) => [a + (r() - .5) * 1.6, b + (r() - .5) * 1.6]); g.fillStyle = col(K); poly(g, P); g.fill(); g.save(); poly(g, P); g.clip(); g.fillStyle = '#000'
  g.globalAlpha = lit ? .1 : .2; poly(g, arc(26, 8, R * 1.06, R * 1.08, 0, TAU, 40)); g.rect(-120, -120, 240, 240); g.fill('evenodd'); g.globalAlpha = lit ? .07 : .13; for (const [x, y, q] of [[-52, 44, 15], [46, -58, 12], [58, 50, 10], [-18, 78, 9], [-66, -34, 8]]) { poly(g, arc(x, y, q, q * .8, 0, TAU, 11)); g.fill() }
  g.globalAlpha = .12; g.fillStyle = g.createPattern(fibres(), 'repeat'); g.fillRect(-110, -110, 220, 220); g.fillStyle = '#000'; g.globalAlpha = lit ? .82 : .72; const S2 = (p, a, b, m) => { poly(g, ribbon(p, a, b, m)); g.fill() }
  S2(bez([-60, -34], [-46, -54], [-28, -52], [-18, -38]), 3, 2, 7); S2(bez([18, -40], [30, -56], [50, -54], [60, -36]), 2, 3, 7)
  if (lit) for (const s of [-1, 1]) { S2(bez([s * 18, -10], [s * 24, -27], [s * 48, -28], [s * 58, -13]), 2, 2.4, 6.5); S2(bez([s * 21, -9], [s * 30, 1], [s * 46, 1], [s * 55, -11]), 1, 1, 2.6); g.save(); poly(g, bez([s * 18, -10], [s * 24, -25], [s * 48, -26], [s * 58, -13]).concat(bez([s * 55, -11], [s * 46, 1], [s * 30, 1], [s * 21, -9]))); g.clip(); poly(g, arc(s * 37 + 3, -13, 8, 9, 0, TAU, 12)); g.fill(); g.fillStyle = '#fff'; poly(g, arc(s * 37 + 6, -16, 2.6, 2.6, 0, TAU, 7)); g.fill(); g.fillStyle = '#000'; g.restore(); for (let i = 0; i < 5; i++) S2([[s * (24 + i * 8), -21 - (i === 2 ? 3 : i % 4 ? 2 : -3)], [s * (21 + i * 10), -31 - (i === 2 ? 2 : 0)]], 2, .8); S2(bez([s * 30, 10], [s * 38, 13], [s * 48, 12], [s * 56, 6]), .8, .8, 2) }
  else for (const s of [-1, 1]) { S2(bez([s * 20, -14], [s * 26, -2], [s * 46, -2], [s * 56, -15]), 2, 2, 5); for (let i = 0; i < 5; i++) S2([[s * (24 + i * 7), -8 + (i === 2 ? 3 : i % 4 ? 2 : 0)], [s * (22 + i * 9), 4]], 2, .8) }
  S2([[-4, -30], [-9, 2], [-15, 20], [-2, 25], [10, 21]], 2.4, 2, 5); if (lit) { S2(bez([-34, 38], [-18, 62], [20, 62], [38, 34]), 1.6, 1.6, 9); S2([[-38, 34], [-31, 42]], 3, 1); S2([[42, 30], [35, 40]], 3, 1) } else { S2(bez([-18, 48], [-6, 43], [8, 44], [18, 49]), 1.6, 1.6, 6); S2(bez([-13, 51], [-4, 58], [6, 58], [13, 51]), 1, 1, 3) } S2([[-6, 70], [6, 70]], 2, 2)
  g.restore(); g.globalAlpha = .55; g.strokeStyle = '#000'; g.lineWidth = 2.4; poly(g, P); g.stroke(); g.fillStyle = '#000'; g.globalAlpha = .9; for (const s of [-1, 1]) { poly(g, arc(s * 46, -88, 4, 4, 0, TAU, 8)); g.fill() } S.extra.push(c); return c
}
function buildRoof(S) {
  S.nightK = .34; S.backV = 128; S.hazeK = .2; S.state.moonLit = 0; const D = { x: 1190, y: 566, r: 172 }
  S.anchors = { moon: { x: 420, y: 230 }, dome: { x: 1128, y: 470 }, domeDoor: { x: 1096, y: GROUND }, scope: { x: 850, y: GROUND }, left: { x: 90, y: GROUND }, right: { x: 1500, y: GROUND }, chimney: { x: 250, y: 560 }, lamp1: { x: 1000, y: GROUND } }
  makeSky(S, 700, 640, { base: .4, night: true, disc: 90, tilt: .1, rays: 20 })
  const m0 = moonSprite(S, false), m1 = moonSprite(S, true), r = rnd(S.seed + 9), stars = []; for (let i = 0; i < 34; i++) { const x = 30 + i * 47 + r() * 30; let y = 40 + r() * 300; if (Math.abs(x - 420) < 130 && y > 90) y = 30 + r() * 50; stars.push({ x, y, R: 5 + r() * 9, n: r() < .7 ? 5 : r() < .6 ? 4 : 6, k: r() * 9, p: .55 + r() * .35 }) } S.stars = stars; S.main = null
  S.afterDark = (ctx, cam, t, env) => { const z = cam.zoom || 1, wi = env.wind || 0; for (const s of stars) { const zp = 1 + (z - 1) * s.p, a = Math.sin(t * .8 + s.k) * .02 + wi * .06, bx = 600 + (s.x - S.cx - (cam.x - S.cx) * s.p) * zp, by = 450 + (s.y - 450 - (cam.y - 450) * s.p) * zp; if (bx < -30 || bx > 1230) continue; const x = bx + Math.sin(a) * by, y = by; ctx.globalAlpha = .28; ctx.strokeStyle = '#fff'; ctx.lineWidth = .9; ctx.beginPath(); ctx.moveTo(bx, -20); ctx.lineTo(x, y); ctx.stroke(); const tw = .72 + .28 * Math.sin(t * (1.3 + s.k * .2) + s.k * 5), turn = Math.cos(t * .5 + s.k * 3); ctx.globalAlpha = tw; ctx.fillStyle = '#fff'; poly(ctx, star(0, 0, s.R * zp, s.R * .42 * zp, s.n, -Math.PI / 2 + a * 2).map(([u, v]) => [x + u * (.35 + .65 * Math.abs(turn)), y + v])); ctx.fill() }
    S.main.enter(ctx, cam); const M = S.anchors.moon, l = clamp(S.state.moonLit || 0), sw = Math.sin(t * .7) * .018 + wi * .03, mx = M.x + Math.sin(sw) * 0; ctx.globalAlpha = .75; ctx.fillStyle = '#000'; for (const s of [-1, 1]) { poly(ctx, ribbon([[mx + s * 60, -60], [mx + s * 46 - sw * 60, M.y - 86]], 2.4, 2.4)); ctx.fill() } if (l > .01) { ctx.globalAlpha = l * (.9 + .1 * Math.sin(t * 2.3)); ctx.drawImage(GLOW, mx - 420, M.y - 420, 840, 840) } ctx.translate(mx, M.y); ctx.rotate(sw); ctx.globalAlpha = 1; ctx.drawImage(m0, -110, -110, 220, 220); if (l > .01) { ctx.globalAlpha = l; ctx.drawImage(m1, -110, -110, 220, 220) } ctx.restore(); ctx.globalAlpha = 1 }
  let L = setAt(S, { p: .2, res: .7, y0: 380, y1: 840, seed: 41, tex: .36 }); hills(L, 600, 34, .2); town(L, S, L.x0, L.x1, 720, 60, 130, .2, false); S.far.push(L.done(1.4))
  L = setAt(S, { p: .44, res: .85, y0: 200, y1: 840, seed: 42, tex: .34 }); town(L, S, L.x0 - 20, L.x1, 800, 130, 240, .3); { const x = 770; house(L, S, { x, w: 58, h: 340, base: 800, lean: -14, a: .32, roof: 'gable', rh: 150, eave: 6, wins: [[.5, 270, 16, 36, { arch: 1, frame: 0, bar: 2 }]] }); L.cut(arc(x + 17, 510, 13, 13), .9); L.strip([[x + 17, 510], [x + 16, 500]], 2, 1.6, .9); L.strip([[x + 17, 510], [x + 12, 503]], 2, 1.6, .9) } L.mist(520, 780, .6); S.mids.push(L.done(.9))
  L = setAt(S, { p: .72, res: 1, y0: 260, y1: 860, seed: 43, tex: .32 }); town(L, S, L.x0 - 30, 560, 850, 170, 280, .34); town(L, S, 560, 1000, 850, 110, 170, .26); town(L, S, 1000, L.x1, 850, 160, 290, .34); L.mist(520, 770, .66); S.mids.push(L.done(.5))
  L = S.main = setAt(S, { p: 1, res: 1.5, seed: 44, tex: .22 })
  // observatory
  { const { x, y, r: R } = D; L.sheet([[x - 158, 762], [x - 150, y], [x + 152, y], [x + 160, 762]], .5, 1); L.sheet([[x - 172, y + 12], [x - 176, y - 6], [x + 178, y - 8], [x + 174, y + 12]], .7); for (let i = 0; i < 12; i++) L.sheet(box(x - 160 + i * 28, y + 12, 12, 10), .5)
    const dome = arc(x, y - 4, R, R * 1.04, Math.PI, TAU, 26); L.sheet(dome, .7); L.opaque(dome); L.opaque([[x - 158, 762], [x - 150, y], [x + 152, y], [x + 160, 762]]); for (const u of [-.78, -.5, .24, .52, .8]) L.slit(bez([x + u * R, y - 8], [x + u * R * .98, y - R * .5], [x + u * R * .62, y - R * .94], [x + u * R * .16, y - R * 1.02], 10), 2, 1, .4); for (const k of [.3, .62, .86]) { const w = R * Math.sqrt(1 - k * k); L.slit(bez([x - w, y - R * k], [x - w * .4, y - R * k + 7], [x + w * .4, y - R * k + 7], [x + w, y - R * k]), 1.8, 1.8, .4) }
    const sl = bez([x - 42, y - 20], [x - 58, y - 70], [x - 54, y - 130], [x - 22, y - R - 2], 12).concat(bez([x - 74, y - R * .93], [x - 108, y - 118], [x - 112, y - 70], [x - 100, y - 20], 12)); L.cut(sl, 1); L.sheet(sl, .1); const sp = new Path2D(); sl.forEach((p, i) => i ? sp.lineTo(...p) : sp.moveTo(...p)); S.windows.push({ path: sp, x: x - 70, y: y - 80, r: 90, k: .1, L }); for (const d of [0, 1]) L.strip(d ? sl.slice(0, 13) : sl.slice(13), 7, 6, .9); L.strip([[x - 84, y - 26], [x - 78, y - 100], [x - 140, y - 176]], 3, 3, .0001)
    L.sheet([[x - 48, y - 40], [x - 60, y - 54], [x - 132, y - 142], [x - 116, y - 156], [x - 40, y - 66]], .96); L.sheet([[x - 136, y - 140], [x - 114, y - 160], [x - 106, y - 152], [x - 129, y - 132]], .96); L.strip([[x, y - R * 1.03], [x, y - R - 52]], 4, 2, .95); L.lace([arc(x, y - R - 34, 13, 13), arc(x, y - R - 34, 9, 9)], .95); L.strip(bez([x - 20, y - R - 28], [x - 6, y - R - 44], [x + 6, y - R - 44], [x + 20, y - R - 40]), 2.4, 1.4, .95); L.sheet(star(x, y - R - 56, 8, 3, 4), .95) // Saturn on the roof
    door(L, S, x - 94, 758, 58, 118); win(L, S, [[x - 26, 612], [x + 18, 612], [x + 18, 676], [x - 26, 678]], { arch: 1, kind: 'six', who: 'owl', whoS: .8 }); win(L, S, [[x + 72, 610], [x + 118, 611], [x + 118, 676], [x + 72, 676]], { arch: 1, kind: 'none', who: 'skull', whoS: .9 }); L.sheet([[x + 64, 676], [x + 126, 677], [x + 122, 685], [x + 68, 684]], .6); win(L, S, [[x + 20, 706], [x + 60, 706], [x + 60, 740], [x + 20, 741]], { kind: 'cross' }) }
  // chimneys and dormers
  chimney(L, 250, 762, 74, 190, .62, { lean: -10, pots: [-.8, 0, .8] }); chimney(L, 96, 762, 58, 262, .66, { lean: 12, pots: [-.5, .6] }); chimney(L, 1452, 762, 66, 214, .64, { lean: 14, pots: [-.6, .5] }); chimney(L, 655, 762, 40, 96, .58, { lean: -5 }); S.smokes = [[240, 548], [108, 476], [1466, 524], [650, 640]]
  house(L, S, { x: 330, w: 122, h: 86, lean: 5, a: .48, roof: 'gable', rh: 84, eave: 14, tiled: 1, wins: [[.5, 18, 58, 62, { kind: 'six', who: 'fishbone', whoU: 5 }]] }); fig(L, 'cat', 392, 591, .9, { a: .97 }); L.strip([[516, 762], [512, 640]], 3, 2.2, .85); L.sheet([[484, 648], [540, 642], [541, 646], [485, 652]], .85); fig(L, 'cat', 520, 762, .8, { a: .9, flip: -1 }); { const x = 512, y = 640; L.sheet([[x - 12, y + 2], [x + 10, y], [x - 1, y - 16]], .9) }
  house(L, S, { x: 1494, w: 190, h: 220, lean: -16, a: .56, roof: 'gable', rh: 200, tiled: 1, wins: [[.32, 110, 52, 74, { kind: 'six', who: 'horse', whoS: .7 }]] })
  sweep(L, 296, 762, .92); fig(L, 'owl', 96 + 6, 473, .9, { a: .95 }); fig(L, 'cat', 1428, 548, .8, { a: .95, flip: -1 }); { L.strip([[722, 762], [726, 604]], 4, 2.6, .9); L.strip([[700, 640], [752, 634]], 2, 2, .9); L.strip([[706, 660], [746, 656]], 2, 2, .9); L.sheet([[752, 634], [742, 628], [743, 641]], .9); perch(S, 706, 640, .8, 1, 'bird'); perch(S, 738, 636, .75, -1, 'bird') }
  { for (let i = 0; i < 9; i++) L.strip([[548 + i * 11, 762], [548 + i * 11, 726]], 2.4, 2.4, .7); L.strip([[542, 728], [644, 727]], 4, 4, .7); for (let i = 0; i < 4; i++) L.lace([arc(558 + i * 22, 745, 7), arc(558 + i * 22, 745, 4.4)], .7) } fig(L, 'pot', 930, 762, 1, { a: .85 }); fig(L, 'pot', 952, 762, 1.25, { a: .85 }); lamppost(L, S, 1000, 760, 150, .84); L.mist(600, 770, .24)
  // the roof itself: tiles with light between them, rooms under it
  { const P = [[L.x0, 1010], [L.x0, 764]]; for (let x = L.x0; x < L.x1; x += 32) P.push([x, 763], [x + 3, 757], [x + 16, 755], [x + 29, 757], [x + 32, 763]); P.push([L.x1, 1010]); L.sheet(P, .95, .2); for (let k = 0; k < 6; k++) for (let x = L.x0 + (k % 2) * 17; x < L.x1; x += 34) if (L.r() > .1) L.slit(arc(x, 776 + k * 20, 15, 10, .12 * Math.PI, .88 * Math.PI, 6), 1.8, 1.4, .5 - k * .05) }
  const room = (x, w, o) => { win(L, S, [[x - w / 2, 806], [x + w / 2, 806], [x + w / 2 + 4, 876], [x - w / 2 - 4, 876]], { kind: 'none', frame: .8, tissue: .16, ...o }); return 875 }
  let y = room(200, 150, {}); fig(L, 'horse', 170, y, .9); fig(L, 'teddy', 226, y, .9); fig(L, 'hat', 256, y, .7); y = room(520, 170, {}); L.sheet([[450, y], [450, y - 22], [570, y - 18], [572, y]], 1); L.sheet(arc(470, y - 28, 11, 9), 1); L.sheet([[482, y - 24], [500, y - 34], [540, y - 32], [566, y - 18]], 1); fig(L, 'boot', 590, y, .7); y = room(820, 150, {}); fig(L, 'man', 790, y, .85); fig(L, 'candle', 822, y - 18, .7); L.strip([[806, y - 18], [850, y - 18]], 3, 3); L.strip([[828, y - 18], [828, y]], 3, 3); fig(L, 'lady', 866, y, .85); y = room(1110, 160, {}); for (let i = 0; i < 5; i++) fig(L, 'bathang', 1052 + i * 29, 834, .8 - (i === 3 ? .25 : 0)); y = room(1400, 160, {}); L.sheet(arc(1370, y - 24, 20, 18, 0, TAU, 14), 1); L.strip([[1356, y], [1370, y - 20], [1386, y]], 3, 3); fig(L, 'key', 1410, y - 6, .8); fig(L, 'mouse', 1440, y - 9, .7); L.done()
  S.behind.push(passer(S, 1186, 644, 'man', 12, 3, 1), passer(S, 392, 700, 'lady', 16, 7, 1)); S.skyLife = null
  S.over.push((ctx, t, env) => { S.smokes.forEach(([x, y], i) => { for (let k = 0; k < 6; k++) { const u = ((t * .11 + k / 6 + i * .17) % 1), p = S.puffs[(k + i) % 3], s = .1 + u * .5; ctx.globalAlpha = .55 * Math.sin(Math.min(1, u * 1.2) * Math.PI) * (1 - u * .4); ctx.drawImage(p.c, x + Math.sin(u * 5 + i * 2 + t * .4) * 12 * u + u * 90 * ((env.wind || 0) + .25) - p.w * s / 2, y - u * 210 - p.h * s * .7, p.w * s, p.h * s) } }); ctx.globalAlpha = 1 }, washing(262, 610, 338, 650, [['sock', .2, .7], ['sock', .4, .7], ['shirt', .7, .6]], .8))
  L = setAt(S, { p: 1.22, res: 1.3, y0: -40, y1: 230, seed: 45, tex: .03 }); { const cur = (x, d) => { for (let i = 0; i < 4; i++) { const w = 70 - i * 9; L.sheet([[x + d * (i * 34 - 60), -50], [x + d * (i * 34 - 60 + w), -50], ...bez([x + d * (i * 34 - 60 + w), 0], [x + d * (i * 34 - 74 + w), 60 - i * 8], [x + d * (i * 34 - 80 + w * .6), 120 - i * 24], [x + d * (i * 34 - 74), 190 - i * 42])], 1) } L.strip([[x + d * 90, -40], [x + d * 90, 22]], 2, 2); L.sheet([[x + d * 90 - 8, 22], [x + d * 90 + 8, 22], [x + d * 90 + 4, 46], [x + d * 90 - 4, 46]], 1) }; for (const x of [480, 830, 1170]) { L.strip([[x, -40], [x, 6]], 1.6, 1.6); L.lace([arc(x, 12, 6), arc(x, 12, 3)], 1) } } S.fronts.push(L.done(.8)) // toy theatre drapes, unused hooks
  L = setAt(S, { p: 1.22, res: 1.2, y0: 740, y1: 940, seed: 46, tex: .02 }); { const P = [[L.x0, 950]]; for (let x = L.x0; x < L.x1; x += 30) P.push([x, 898], [x + 14, 890 + (L.r() - .5) * 3], [x + 28, 898]); P.push([L.x1, 950]); L.sheet(P, 1); chimney(L, -60, 910, 70, 86, 1, { pots: [-.6, .6] }); chimney(L, 1720, 910, 74, 96, 1, { pots: [-.6, .6] }); fig(L, 'cat', 1100, 893, 1.1); fig(L, 'mouse', 1190, 892, 1) } S.fronts.push(L.done(.8))
  for (const [x, y, k, v, p] of [[620, 80, .7, 3, .2], [1240, 40, .85, 4, .25]]) S.clouds.push({ s: S.cs, x, y, k, v, p, a: .5 })
}

// More places live in other files (sets2.js). addSet('id', { width, build(S), leafy, wings: [left, right], own }) puts one on the list.
// build may be a generator: every yield is a place where the work can pause, see setMaker. own: build returns its own object, no paper stage around it.
// The table hangs on the function itself, because sets2.js calls it while this file is still being read (the two files need each other).
export function addSet(id, o) { (addSet.list ||= {})[id] = o }
const OLD = { square: [2400, buildSquare, 0, 'trunk', 'column'], river: [2000, buildRiver, 9, 'trunk', 'trunk'], rampart: [1800, buildRampart, 6, 'trunk', 'box'], roof: [1600, buildRoof, 0, 'drape', 'drape'] }
for (const id in OLD) { const [width, build, leafy, a, b] = OLD[id]; addSet(id, { width, build, leafy, wings: [a, b] }) }
function * making(id, seed, opts) {
  const o = addSet.list[id]; if (!o) throw Error('no such set: ' + id)
  const run = function * (S) { const r = o.build(S); return r && typeof r.next === 'function' ? yield * r : r }
  if (o.own) { const S = yield * run({ id, seed, opts }); S.opts = opts; return S }
  const S = new PaperSet(id, o.width, seed); S.opts = opts; S.cs = cloudSprite(S, 420, 170, .3, seed + 60); yield * run(S)
  if (id === 'roof') { const b = S.drawBack.bind(S); S.drawBack = (ctx, cam, t, env = {}) => b(ctx, cam, t, env.night == null ? { ...env, night: 1 } : env) }
  S.leafy = o.leafy || 0; const w = o.wings || []; if (w[0]) wing(S, -1, w[0]); if (w[1]) wing(S, 1, w[1])
  return S.finish()
}
export function buildSet(id, seed = 1, opts = {}) { const g = making(id, seed, opts); let r; do r = g.next(); while (!r.done); return r.value }
// The same work in small pieces, for behind a title card: const m = setMaker('cutting', 11); every picture m.step(4) -> the set when it is ready, else null.
export function setMaker(id, seed = 1, opts = {}) { const g = making(id, seed, opts); let set = null; return { get set() { return set }, step(ms = 4) { const t = performance.now(); while (!set) { const r = g.next(); if (r.done) set = r.value; else if (performance.now() - t >= ms) break } return set }, finish() { while (!this.step(1e9)); return set } } }
// everything a new place needs from here
export const SKIT = { mk, fibres, arc, box, spiral, bez, star, drop, poly, ribbon, Plane, PaperSet, setAt, FIG, fig, quick, HANDP, pretzel, curl, signArm, win, tiles, house, door, chimney, crown, tree, fir, tuft, fern, lamppost, floorSheet, burrow, root, ivy, poster, nest, perch, flock, passer, bunting, flag, washing, hills, town, wing, makeSky, cloudSprite, puffSprite, glow: () => GLOW ||= glowSprite(), haze: () => HAZE ||= hazeSprite() }

/* ------------------------------------------------------------------ the lens: what the professor sees */
let HALL = null
const LX = 600, LY = 236                    // the projector window, a small blinding star high in the back wall
const ROWS = [{ y: 372, s: .3, n: 15 }, { y: 398, s: .36, n: 15 }, { y: 430, s: .44, n: 14 }, { y: 470, s: .55, n: 13 }, { y: 522, s: .7, n: 11 }, { y: 592, s: .92, n: 9 }, { y: 690, s: 1.24, n: 8 }, { y: 836, s: 1.75, n: 6 }]
function hall() {
  if (HALL) return HALL; const c = mk(1200, 900), g = c.getContext('2d'), r = rnd(3), li = (p, w, a) => { g.globalAlpha = a; g.fillStyle = '#fff'; poly(g, ribbon(p, w, w)); g.fill() }
  g.fillStyle = '#060606'; g.fillRect(0, 0, 1200, 900); let q = g.createRadialGradient(LX, LY, 10, LX, LY, 640); q.addColorStop(0, 'rgba(255,255,255,.34)'); q.addColorStop(.2, 'rgba(255,255,255,.13)'); q.addColorStop(.55, 'rgba(255,255,255,.045)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 1200, 900)
  // ceiling ribs, side walls, balcony, two doors
  for (let i = -5; i <= 5; i++) li([[LX + i * 46, 176], [LX + i * 230, -20]], 1.3, .1); for (const [y, w] of [[150, 300], [96, 420], [30, 610]]) li(bez([LX - w, y + 26], [LX - w * .5, y - 12], [LX + w * .5, y - 12], [LX + w, y + 26]), 1.6, .1)
  for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) { const x = LX + s * (300 + i * 86 + i * i * 14), k = .8 + i * .34; li([[x, 190 - i * 34], [x, 400 + i * 60]], 1.6, .12); g.globalAlpha = .17; g.fillStyle = '#fff'; poly(g, [[x + s * 26 * k, 300 - i * 6], [x + s * 14 * k, 270 - i * 10], [x + s * 26 * k, 232 - i * 16], [x + s * 38 * k, 270 - i * 10]]); g.fill() } li([[LX + s * 200, 356], [LX + s * 200, 300], [LX + s * 236, 300], [LX + s * 236, 356]], 1.5, .16) }
  g.globalAlpha = 1; g.fillStyle = '#030303'; poly(g, [[LX - 470, 278], ...bez([LX - 470, 278], [LX - 160, 312], [LX + 160, 312], [LX + 470, 278]), [LX + 330, 338], ...bez([LX + 330, 338], [LX + 120, 356], [LX - 120, 356], [LX - 330, 338])]); g.fill(); li(bez([LX - 470, 278], [LX - 160, 312], [LX + 160, 312], [LX + 470, 278]), 2, .4); for (let i = -9; i <= 9; i++) li([[LX + i * 33, 306 - Math.abs(i) * 1.1], [LX + i * 34, 338 - Math.abs(i) * 1.2]], 1, .12)
  return HALL = c
}
export const lensSeats = ROWS         // seat rows of the lens picture, seen from the screen
const seatAt = (R, i) => { const w = 78 * R.s, x = LX + (i - (R.n - 1) / 2) * w; return [x, R.y + ((x - LX) / 600) ** 2 * 16 * R.s, w] }
export function drawLensView(ctx, t, o = {}) {
  const H = o.hand || { pose: 'open', x: 600, y: 420, grip: 0 }, aud = o.audience || [], br = Math.sin(t * 1.3) * 1.6
  ctx.save(); ctx.fillStyle = '#000'; ctx.fillRect(-10, -10, 1220, 920); ctx.drawImage(hall(), 0, 0)
  const sx = 600, sy = 640 + br, hx = 668 + (clamp(H.x, -300, 1500) - 600) * .2, hy = 344 + (clamp(H.y, -100, 1000) - 450) * .16   // the lone person and the raised hand
  // beam: rays from the window towards us, cut where the hand is
  const ha = Math.atan2(hy - 30 - LY, hx - LX); ctx.fillStyle = '#fff'
  for (let i = 0; i < 46; i++) { const a = i / 46 * TAU + Math.sin(i * 7.3) * .06 + t * .006, down = Math.max(0, Math.sin(a)), l = (190 + 240 * ((i * .618) % 1)) * (1 + down * 1.6), w = .008 + .016 * ((i * .377) % 1); let d = Math.abs(((a - ha) % TAU + TAU + Math.PI) % TAU - Math.PI); const cutK = smooth(.05, .16, d); ctx.globalAlpha = (.05 + .05 * down) * (.75 + .25 * Math.sin(t * .9 + i * 2.1)) * cutK; if (ctx.globalAlpha < .004) continue; for (const f of [1, .62]) { ctx.beginPath(); ctx.moveTo(LX, LY); ctx.lineTo(LX + Math.cos(a - w) * l * .55 * f, LY + Math.sin(a - w) * l * .55 * f); ctx.lineTo(LX + Math.cos(a) * l * 1.25 * f, LY + Math.sin(a) * l * 1.25 * f); ctx.lineTo(LX + Math.cos(a + w) * l * .55 * f, LY + Math.sin(a + w) * l * .55 * f); ctx.fill() } }
  ctx.globalAlpha = .5; ctx.drawImage(GLOW = GLOW || glowSprite(), LX - 330, LY - 330, 660, 660)
  // dust in the light
  for (let i = 0; i < 90; i++) { const k = (i * .61803) % 1, q = (i * .7548) % 1, u = (k + t * (.012 + q * .02)) % 1, a = -.3 + q * (Math.PI + .6), R = 40 + u * 620, x = LX + Math.cos(a) * R + Math.sin(t * .7 + i) * 9, y = LY + Math.sin(a) * R * .9 + Math.cos(t * .5 + i * 2) * 7; const d = Math.abs(a - ha); if (d < .1 && R > 120) continue; ctx.globalAlpha = Math.sin(u * Math.PI) * (.25 + .5 * ((i * .33) % 1)); const s = 1 + u * 2 * q; ctx.fillRect(x, y, s, s * .8) }
  // the star itself, behind the people: a hand that is held in front of it puts it out
  ctx.fillStyle = '#fff'; ctx.globalAlpha = .9; ctx.drawImage(GLOW, LX - 120, LY - 120, 240, 240); ctx.globalAlpha = 1; poly(ctx, [[LX - 15, LY - 11], [LX + 15, LY - 11], [LX + 15, LY + 11], [LX - 15, LY + 11]]); ctx.fill(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4 + .1, l = i % 2 ? 120 : 260; ctx.globalAlpha = .55; poly(ctx, [[LX - Math.cos(a) * l, LY - Math.sin(a) * l], [LX - Math.sin(a) * 2.6, LY + Math.cos(a) * 2.6], [LX + Math.cos(a) * l, LY + Math.sin(a) * l], [LX + Math.sin(a) * 2.6, LY - Math.cos(a) * 2.6]]); ctx.fill() }
  const drawPerson = () => { ctx.globalAlpha = .34; ctx.drawImage(GLOW, sx - 330, sy - 420, 660, 620); ctx.save(); ctx.translate(sx, sy + 50); ctx.scale(1.2, 1.2); ctx.translate(-sx, -sy - 50); loner(ctx, sx, sy, hx, hy + 34, H, t); ctx.restore() }
  ROWS.forEach((R, ri) => {
    for (let i = 0; i < R.n; i++) {
      const [x, y, w] = seatAt(R, i), ai = ri === 5 ? [2, 6, 1, 7, 0, 8].indexOf(i) : ri === 6 ? [1, 6, 0, 7].indexOf(i) : -1, id = ai < 0 ? null : aud[ai + (ri === 6 ? 6 : 0)]
      if (ri === 5 && i === 4) { drawPerson() } else if (ri >= 5 && ri < 7 && id) bust(ctx, id, x, y + 6, R.s, t + i)
      const h = 66 * R.s, P = [[x - w * .47, y + h * 2.2], [x - w * .47, y + h * .3], [x - w * .38, y + h * .06], [x, y - h * .05], [x + w * .38, y + h * .06], [x + w * .47, y + h * .3], [x + w * .47, y + h * 2.2]]; ctx.globalAlpha = 1; ctx.fillStyle = ri < 4 ? '#0a0a0a' : '#040404'; poly(ctx, P); ctx.fill()
      const e = clamp(1 - Math.abs(x - LX) / 760) * (.6 - ri * .045); ctx.globalAlpha = e; ctx.fillStyle = '#fff'; poly(ctx, ribbon(P.slice(1, 6), .5, .5, 2.2 * Math.sqrt(R.s))); ctx.fill(); ctx.globalAlpha = e * .2; poly(ctx, ribbon([[x - w * .25, y + h * .34], [x, y + h * .28], [x + w * .25, y + h * .34]], 1.2)); ctx.fill()
    }
  })
  ctx.globalAlpha = .22; ctx.drawImage(GLOW, LX - 150, LY - 150, 300, 300)
  // telescope tube: round picture, crossed hairs, a scale scratched in the glass, never quite centred
  const vx = 600 + Math.sin(t * .8) * 5, vy = 450 + Math.cos(t * .63) * 4, VR = 418; ctx.fillStyle = '#000'; ctx.globalAlpha = 1; ctx.beginPath(); ctx.rect(-20, -20, 1240, 940); ctx.arc(vx, vy, VR, 0, TAU, true); ctx.fill(); ctx.strokeStyle = '#000'; for (let i = 0; i < 7; i++) { ctx.globalAlpha = .34 - i * .045; ctx.lineWidth = 12; ctx.beginPath(); ctx.arc(vx, vy, VR - 6 - i * 11, 0, TAU); ctx.stroke() }
  ctx.strokeStyle = '#fff'; ctx.globalAlpha = .2; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(vx, vy, VR + 9, 0, TAU); ctx.moveTo(vx - VR, vy); ctx.lineTo(vx - 90, vy); ctx.moveTo(vx + 90, vy); ctx.lineTo(vx + VR, vy); ctx.moveTo(vx, vy + 250); ctx.lineTo(vx, vy + VR); for (let i = 0; i < 60; i++) { const a = i * TAU / 60, l = i % 5 ? 9 : 18; ctx.moveTo(vx + Math.cos(a) * (VR - 2), vy + Math.sin(a) * (VR - 2)); ctx.lineTo(vx + Math.cos(a) * (VR - l), vy + Math.sin(a) * (VR - l)) } ctx.stroke(); ctx.restore()
}
function bust(ctx, id, x, y, s, t) {   // a paper person in a seat, face to us
  const k = s * 1.2, b = Math.sin(t * 1.1) * 1.2, F = { tilly: [[-14, 0], [-13, -14], [-5, -19], [-9, -27], [-11, -34], [-19, -39], [-25, -33], [-28, -20], [-34, -18], [-33, -35], [-25, -46], [-12, -43], [-7, -51], [0, -54], [7, -51], [12, -43], [25, -46], [33, -35], [34, -18], [28, -20], [25, -33], [19, -39], [11, -34], [9, -27], [5, -19], [13, -14], [14, 0]],
    cat: [[-13, 0], [-12, -12], [-7, -18], [-14, -27], [-15, -47], [-7, -39], [7, -39], [15, -47], [14, -27], [7, -18], [12, -12], [13, 0]], professor: [[-19, 0], [-19, -22], [-6, -29], [-10, -38], [-20, -39], [-13, -46], [-21, -54], [-11, -54], [-11, -66], [-2, -58], [4, -68], [8, -57], [19, -61], [14, -51], [22, -45], [11, -42], [10, -38], [6, -29], [19, -22], [19, 0]],
    lamplighter: [[-19, 0], [-19, -22], [-6, -29], [-9, -40], [-10, -47], [-20, -48], [-17, -54], [-6, -60], [8, -60], [15, -54], [13, -47], [10, -46], [9, -40], [6, -29], [19, -22], [19, 0]], widow: [[-20, 0], [-19, -21], [-4, -28], [-10, -38], [-13, -49], [-7, -56], [-9, -65], [0, -71], [9, -65], [7, -56], [13, -49], [10, -38], [4, -28], [19, -21], [20, 0]],
    fiddler: [[-19, 0], [-19, -22], [-6, -29], [-9, -40], [-8, -47], [-21, -47], [-21, -51], [-9, -54], [-7, -63], [6, -63], [11, -67], [21, -83], [25, -80], [19, -64], [11, -54], [21, -51], [21, -47], [8, -47], [9, -40], [6, -29], [19, -22], [19, 0]], mayor: [[-18, 0], [-16, -26], [-5, -32], [-6, -42], [-7, -56], [-14, -57], [-14, -60], [-9, -61], [-9, -94], [9, -94], [9, -61], [14, -60], [14, -57], [7, -56], [6, -42], [5, -32], [16, -26], [18, 0]], baker: [[-29, 0], [-27, -20], [-10, -30], [-12, -42], [-20, -56], [-14, -68], [0, -72], [14, -68], [20, -56], [12, -42], [10, -30], [27, -20], [29, 0]], constable: [[-23, 0], [-22, -24], [-7, -30], [-9, -46], [-13, -48], [-9, -58], [-2, -63], [0, -75], [2, -63], [9, -58], [13, -48], [9, -46], [7, -30], [22, -24], [23, 0]] }[id] || [[-19, 0], [-19, -22], [-6, -29], [-10, -40], [-8, -52], [0, -57], [8, -52], [10, -40], [6, -29], [19, -22], [19, 0]]
  if (id === 'tilly') { const v = Math.sin(t * 5) * 7, side = x < LX ? -1 : 1, q = [[-8, -6], [-40, -16], [-42 + v, -56], [-53 + v, -64], [-45 + v, -64], [-49 + v, -78], [-41 + v, -68], [-38 + v, -82], [-34 + v, -68], [-27 + v, -77], [-31 + v, -61], [-34 + v, -56], [-33, -24], [-8, -15]].map(([a, c]) => [x + side * a * k, y + c * k + b]); ctx.globalAlpha = 1; ctx.fillStyle = '#000'; poly(ctx, q); ctx.fill(); ctx.globalAlpha = .6; ctx.fillStyle = '#fff'; poly(ctx, ribbon(q.slice(1, -1), .6, .6, 1.6)); ctx.fill() }   // she waves
  ctx.globalAlpha = 1; ctx.fillStyle = '#000'; const P = F.map(([a, c]) => [x + a * k, y + c * k + b]); poly(ctx, P); ctx.fill(); ctx.globalAlpha = .55; ctx.fillStyle = '#fff'; poly(ctx, ribbon(P.slice(1, -1), .6, .6, 1.8)); ctx.fill()
  const ey = { tilly: -36, cat: -31, mayor: -47, baker: -54, constable: -44 }[id] || -43, bl = (t * .37 + x * .013) % 1 < .03 ? .15 : 1; ctx.globalAlpha = .7; for (const q of [-1, 1]) { poly(ctx, arc(x + (q * 3.6 + .5) * k, y + ey * k + b, 1.5 * k, 1.4 * k * bl, 0, TAU, 7)); ctx.fill() }   // the neighbours look back, too
}
const HANDS = {   // fingers as [angle from the arm axis, length, bend], thumb first
  open: [[-1.0, 24, .1], [-.42, 38, 0], [-.12, 43, 0], [.16, 40, 0], [.46, 31, 0]], point: [[-.9, 18, .9], [-.22, 42, 0], [.05, 15, 1.6], [.25, 14, 1.6], [.45, 12, 1.6]],
  flat: [[-.5, 20, 0], [-1.28, 40, 0], [-1.36, 44, 0], [-1.44, 41, 0], [-1.52, 34, 0]], wolf: [[-.2, 26, 0], [-1.1, 42, 0], [-1.2, 44, 0], [-1.46, 40, 0], [-1.7, 34, .1]], bird: [[-.5, 26, .2], [-1.2, 42, -.2], [-1.0, 44, -.2], [-.8, 41, -.2], [-.6, 34, -.2]], rabbit: [[-.9, 16, 1.2], [-.24, 42, .1], [.12, 43, -.1], [.36, 14, 1.7], [.54, 12, 1.7]]
}
const HPOLY = {   // the classic hand shadows as cut pieces, wrist at 0,30, nose to the right
  wolf: g => [[-15, 34], [-20, 8], [-17, -10], [-13, -38], [-3, -20], [6, -17], [28, -15], [54, -6 - g * 5], [55, 1 - g * 5], [34, 5], [22, 8], [44, 13 + g * 12], [42, 20 + g * 13], [18, 25], [14, 34]],
  rabbit: g => [[-14, 34], [-19, 10], [-15, -8], [-25 - g * 6, -44], [-17 - g * 6, -52], [-10, -46], [-3, -15], [3 + g * 8, -52], [11 + g * 8, -55], [15 + g * 6, -47], [10, -12], [25, -3], [30, 7], [18, 15], [14, 34]],
  bird: g => [[-9, 34], [-12, 14], [-34, 6 - g * 14], [-68, -22 + g * 34], [-60, -30 + g * 34], [-44, -22 + g * 22], [-22, -10], [-7, -8], [-4, -22], [5, -25], [13, -17], [6, -8], [22, -10], [44, -22 + g * 22], [60, -30 + g * 34], [68, -22 + g * 34], [34, 6 - g * 14], [12, 14], [9, 34]],
  flat: g => [[-15, 34], [-19, 8], [-15, -9], [0, -15], [40, -14], [70, -11 - g * 4], [72, -5 - g * 4], [44, -4], [66, 1], [64, 6], [36, 4], [16, 12], [14, 34]]
}
function loner(ctx, x, y, hx, hy, H, t) {
  const lean = (hx - 668) * .1, g = H.grip ? clamp(+H.grip) : 0, X = x + lean * .4, S0 = [X + 40, y - 52], el = [lerp(S0[0], hx, .5) + 27, lerp(S0[1], hy, .5) + 18]
  const rim = (P, w, a) => { ctx.globalAlpha = a; ctx.fillStyle = '#fff'; poly(ctx, ribbon(P, .4, .4, w)); ctx.fill() }, ink = P => { ctx.globalAlpha = 1; ctx.fillStyle = '#000'; poly(ctx, P); ctx.fill() }
  const br = Math.sin(t * 1.3) * 1.1, body = [[X - 62, y + 90], [X - 60, y - 14], [X - 52, y - 46 - br], [X - 34, y - 61 - br], [X - 13, y - 71 - br], [X - 11, y - 90], [X + 13, y - 90], [X + 15, y - 71 - br], [X + 36, y - 63 - br], [X + 55, y - 46 - br], [X + 59, y - 12], [X + 60, y + 90]]; ink(body)
  const tl = lean * .008 + Math.sin(t * .6) * .025 + .05, T = P => P.map(([a, b]) => [X + 2 + a * Math.cos(tl) - b * Math.sin(tl), y - 82 + a * Math.sin(tl) + b * Math.cos(tl)])
  // head from the front: jaw, ears, untidy hair that catches the lamp behind it
  ink(T([[-7, 2], [-15, -6], [-20, -18], [-24, -22], [-25, -32], [-21, -34], [-23, -47], [-24, -54], [-19, -58], [-15, -64], [-8, -65], [-3, -69], [4, -67], [11, -67], [16, -61], [21, -57], [22, -50], [24, -44], [22, -34], [26, -32], [25, -22], [21, -18], [16, -6], [8, 2]]))
  rim(T([[-23, -47], [-24, -54], [-19, -58], [-15, -64], [-8, -65], [-3, -69], [4, -67], [11, -67], [16, -61], [21, -57], [22, -50], [24, -44]]), 3, .95); rim(T([[-20, -18], [-24, -22], [-25, -32], [-21, -34]]), 2, .8); rim(T([[22, -34], [26, -32], [25, -22], [21, -18]]), 2, .6)
  rim([body[1], body[2], body[3], [X - 20, y - 68 - br]], 3, .85); rim([[X + 48, y - 52 - br], body[9], body[10]], 2.4, .6)
  rim([[X - 17, y - 69 - br], [X - 7, y - 58], [X + 1, y - 49]], 1.8, .22); rim([[X + 19, y - 69 - br], [X + 10, y - 58], [X + 1, y - 49]], 1.8, .18)   // an open collar
  const bl = (t % 5.3) < .13 ? .15 : 1; for (const s of [-1, 1]) { ctx.globalAlpha = .62 * bl; ctx.fillStyle = '#fff'; const p = T([[s * 8.5 + lean * .06, -31]])[0]; poly(ctx, arc(p[0], p[1], 1.9, 1.5 * bl, 0, TAU, 7)); ctx.fill() }   // two wet glints: it looks back
  const wr = [hx, hy + 26]; ink(ribbon([[S0[0] - 6, S0[1] + 16], [lerp(S0[0], el[0], .5) + 1, lerp(S0[1], el[1], .5) + 4], el], 40, 27)); ink(ribbon([el, [lerp(el[0], hx, .5) + 1, lerp(el[1], wr[1], .5)], wr], 28, 17)); ink(arc(el[0], el[1], 14, 14, 0, TAU, 12))
  { const u = .52, c = [lerp(el[0], hx, u), lerp(el[1], wr[1], u)], a = Math.atan2(wr[1] - el[1], hx - el[0]), n = [-Math.sin(a), Math.cos(a)]; ink(ribbon([[c[0] - n[0] * 16, c[1] - n[1] * 16], [c[0] + n[0] * 16, c[1] + n[1] * 16]], 9)); rim([[c[0] - n[0] * 15, c[1] - n[1] * 15], [c[0] + n[0] * 15, c[1] + n[1] * 15]], 1.8, .5) }   // rolled-up sleeve
  rim([[S0[0] - 23, S0[1] - 8], [lerp(S0[0], el[0], .55) - 14, lerp(S0[1], el[1], .55) - 9], [el[0] - 14, el[1] - 5]], 2.4, .7); rim([[el[0] - 13, el[1] - 7], [lerp(el[0], hx, .5) - 11, lerp(el[1], wr[1], .5)], [hx - 9, wr[1]]], 2.6, .9); rim([[el[0] + 14, el[1] + 2], [lerp(el[0], hx, .5) + 12, lerp(el[1], wr[1], .5) + 4], [hx + 9, wr[1]]], 1.8, .5)
  const fl = H.flip || 1, sw = Math.sin(t * .9) * .03; if (HPOLY[H.pose]) { const P = HPOLY[H.pose](H.pose === 'bird' ? g * (.5 + .5 * Math.sin(t * 9)) : g).map(([a, b]) => { a *= fl * 1.12; b *= 1.12; return [hx + a * Math.cos(sw) - b * Math.sin(sw), hy + a * Math.sin(sw) + b * Math.cos(sw)] }); ink(P); const m = Math.ceil(P.length * .62); rim(P.slice(1, m), 2.4, .85); if (H.pose === 'wolf') { ctx.globalAlpha = .9; ctx.fillStyle = '#fff'; poly(ctx, [[hx + fl * 2, hy - 8], [hx + fl * 9, hy - 10], [hx + fl * 7, hy - 5]]); ctx.fill() } return }
  const ax = -Math.PI / 2 + lean * .01 + sw, pal = (u, v) => [hx + Math.cos(ax) * u - Math.sin(ax) * v, hy + Math.sin(ax) * u + Math.cos(ax) * v]; ink([pal(-30, -9), pal(-20, -15), pal(-4, -19), pal(13, -18), pal(19, -9), pal(20, 4), pal(15, 17), pal(-2, 18), pal(-18, 13), pal(-30, 9)]); rim([pal(-28, -9 * fl), pal(-18, -15 * fl), pal(-6, -19 * fl)], 2, .7)
  const F = HANDS[H.pose] || HANDS.open; F.forEach(([a, l, b], i) => { const v = i ? (i - 2.5) * 9.6 : -15, u = i ? 13 : -10, B = pal(u, v * fl), bb = b + (i ? g * 1.1 : -g * .9), a1 = ax + (a + Math.sin(t * .9 + i) * .025) * fl, k = 1.12, m = [B[0] + Math.cos(a1) * l * .55 * k, B[1] + Math.sin(a1) * l * .55 * k], e = [m[0] + Math.cos(a1 + bb * fl) * l * .5 * k, m[1] + Math.sin(a1 + bb * fl) * l * .5 * k], w = i ? 12.4 : 14; ink(ribbon([B, m, e], w, w * .72)); ink(arc(m[0], m[1], w * .45, w * .45, 0, TAU, 8)); ink(arc(e[0], e[1], w * .37, w * .37, 0, TAU, 9)); const n = [Math.sin(a1) * w * .42, -Math.cos(a1) * w * .42]; rim([[B[0] + n[0] + (m[0] - B[0]) * .3, B[1] + n[1] + (m[1] - B[1]) * .3], [m[0] + n[0], m[1] + n[1]], [e[0] + n[0] * .8, e[1] + n[1] * .8]], 2, .85); rim([[e[0] + n[0] * .8, e[1] + n[1] * .8], [e[0] + Math.cos(a1 + bb * fl) * w * .38, e[1] + Math.sin(a1 + bb * fl) * w * .38], [e[0] - n[0] * .7, e[1] - n[1] * .7]], 1.6, .7) })
}
