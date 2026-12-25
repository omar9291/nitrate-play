// The light keeps what holds still. A hand that stays for a moment leaves its shadow behind, black and solid, and people live on it.
// A layer of the world (world.layers, z 'mid'). Every piece is a frozen hand (hand.freeze) with a paper cut-out of its own, about 1 MB, because pieces are carried about, get doors and step back into the haze.
// Places inside a piece are counted from its palm. x, y of a piece = where its palm is now, in the world.
import { FH, TAU, clamp, lerp, smooth, damp, hash } from './const.js'
import { Hand } from './hand.js'
import { drawProp } from './puppets.js'
import { drawCaps } from './souvenir.js'

const HOLE = 63, SLEEVE = 40, RES = 1.2, STEP = 4, canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.ceil(w)), height: Math.max(1, Math.ceil(h)) })
export const KIND = { flat: 'flat', open: 'open', wolf: 'wolf', rabbit: 'rabbit', point: 'point', bird: 'bird', scissors: 'scissors' }

// ---------------------------------------------------------------- a distance field on a grid: measured once, cut at any depth afterwards
class Field {
  constructor(fn, x0, y0, x1, y1, step) {
    this.x = x0; this.y = y0; this.step = step; const nx = this.nx = Math.max(2, Math.ceil((x1 - x0) / step) + 1), ny = this.ny = Math.max(2, Math.ceil((y1 - y0) / step) + 1), v = this.v = new Float32Array(nx * ny)
    for (let j = 0, k = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[k++] = fn(x0 + i * step, y0 + j * step)
  }
  at(x, y) { const u = (x - this.x) / this.step, w = (y - this.y) / this.step, i = Math.floor(u), j = Math.floor(w); if (i < 0 || j < 0 || i >= this.nx - 1 || j >= this.ny - 1) return 99; const k = j * this.nx + i, v = this.v, a = u - i, b = w - j; return (v[k] * (1 - a) + v[k + 1] * a) * (1 - b) + (v[k + this.nx] * (1 - a) + v[k + this.nx + 1] * a) * b }
  // everything deeper than iso as one path (marching squares, full cells joined in runs)
  path(g, iso = 0) {
    const { nx, ny, v, step: s, x: x0, y: y0 } = this
    for (let j = 0; j < ny - 1; j++) { const y = y0 + j * s, r = j * nx; let run = -1
      for (let i = 0; i < nx; i++) {
        const a = v[r + i] - iso, b = v[r + i + 1] - iso, c = v[r + nx + i + 1] - iso, e = v[r + nx + i] - iso, full = i < nx - 1 && a < 0 && b < 0 && c < 0 && e < 0
        if (full) { if (run < 0) run = i; continue } if (run >= 0) { g.rect(x0 + run * s, y, (i - run) * s + .2, s + .3); run = -1 } if (i === nx - 1) break; if (a >= 0 && b >= 0 && c >= 0 && e >= 0) continue
        const x = x0 + i * s, X = x + s, Y = y + s; let first = true; const pt = (p, q) => { if (first) g.moveTo(p, q); else g.lineTo(p, q); first = false }
        if (a < 0) pt(x, y); if ((a < 0) !== (b < 0)) pt(x + s * a / (a - b), y); if (b < 0) pt(X, y); if ((b < 0) !== (c < 0)) pt(X, y + s * b / (b - c)); if (c < 0) pt(X, Y); if ((c < 0) !== (e < 0)) pt(X - s * c / (c - e), Y); if (e < 0) pt(x, Y); if ((e < 0) !== (a < 0)) pt(x, Y - s * e / (e - a)); g.closePath()
      } }
  }
}
// The forearm is the longest bone of the palm group. It is torn off a little below the wrist, and the coat stays with its owner
function arm(c, n) { let best = null, l = 0; for (let i = 0; i < n; i++) { const o = i * 8, d = Math.hypot(c[o + 3] - c[o], c[o + 4] - c[o + 1]); if (c[o + 7] === 0 && d > l) { l = d; best = o } } if (best == null) return null; return { x: c[best], y: c[best + 1], u: (c[best + 3] - c[best]) / l, v: (c[best + 4] - c[best + 1]) / l, r: c[best + 2], l } }
function bare(o) { const c = [], n0 = o.n; let n = 0; for (let i = 0; i < n0; i++) { const g = o.c[i * 8 + 7]; if (g >= SLEEVE && g !== HOLE) continue; for (let k = 0; k < 8; k++) c.push(o.c[i * 8 + k]); n++ } return { ...o, n, c } }
const LEG = { flat: 74, open: 128, point: 120, wolf: 118, rabbit: 124, bird: 40, scissors: 120 }
const root = (g, a, D, s, k) => { const x = a.x + a.u * D, y = a.y + a.v * D, r = a.r * .98, nx = -a.v, ny = a.u; for (const q of [-1, 1]) { g.moveTo(x + nx * q * r * .7 - a.u * 34 * s, y + ny * q * r * .7 - a.v * 34 * s); g.quadraticCurveTo(x + nx * q * r * 1.02 - a.u * 12 * s, y + ny * q * r * 1.02 - a.v * 12 * s, x + nx * q * r * (1.5 + k * .3), y + ny * q * r * (1.5 + k * .3) + 3 * s); g.lineTo(x + nx * q * r * .8, y + ny * q * r * .8 + 9 * s); g.lineTo(x + nx * q * r * .45, y + ny * q * r * .45 + 1 * s); g.lineTo(x + nx * q * r * .12, y + ny * q * r * .12 + 11 * s); g.lineTo(x, y - 12 * s); g.closePath() } }

// only the middle finger is up: every teenager will try it within a minute. Straightness of the four fingers, from whatever bones the hand has
export function lonelyFinger(o) {
  const up = [0, 0, 0, 0]; for (let f = 1; f <= 4; f++) { let a = null, b = null, way = 0; for (let i = 0; i < o.n; i++) { const k = i * 8, c = o.c; if (c[k + 7] !== f) continue; a ||= [c[k], c[k + 1]]; b = [c[k + 3], c[k + 4]]; way += Math.hypot(c[k + 3] - c[k], c[k + 4] - c[k + 1]) } if (a) up[f - 1] = Math.hypot(b[0] - a[0], b[1] - a[1]) / (o.s * 180), up[f - 1] *= way ? Math.min(1, Math.hypot(b[0] - a[0], b[1] - a[1]) / way + .08) : 0 }
  return up[1] > .62 && up[0] < .5 && up[2] < .5 && up[3] < .5 && up[1] > 1.6 * Math.max(up[0], up[2], up[3])
}

// a frozen hand becomes paper: outline, height of the upper edge, cut-out. cam = where the camera stood
function cutOut(data, kind, cam) {
  const z = cam ? 1 / cam.zoom : 1, o = bare(data), c = o.c.slice(), n = o.n; if (cam) for (let i = 0; i < n; i++) { const k = i * 8; c[k] = (c[k] - 600) * z + cam.x; c[k + 1] = (c[k + 1] - 450) * z + cam.y; c[k + 2] *= z; c[k + 3] = (c[k + 3] - 600) * z + cam.x; c[k + 4] = (c[k + 4] - 450) * z + cam.y; c[k + 5] *= z; c[k + 6] *= z }
  const p = (o.p || []).slice(); for (let i = 0; i < p.length; i += 2) { p[i] = cam ? (p[i] - 600) * z + cam.x : p[i]; p[i + 1] = cam ? (p[i + 1] - 450) * z + cam.y : p[i + 1] } const t = o.t && [cam ? (o.t[0] - 600) * z + cam.x : o.t[0], cam ? (o.t[1] - 600) * z + cam.x : o.t[1], cam ? (o.t[2] - 450) * z + cam.y : o.t[2]]
  const s = (o.s || 1) * z, big = kind === 'mountain', h = Hand.thaw({ ...o, c, p, t, s, w: big ? 0 : (o.w || 0) * z }), A = arm(c, n), D = (LEG[data.k] ?? 120) * s, rag = q => Math.sin(q * .21) * 3.4 + Math.sin(q * .53 + 2) * 2.2 + Math.sin(q * .09 + 1) * 3
  const cut = (x, y) => { const d = h.sdf(x, y); if (!A || big || d > 40) return d; const e = (x - A.x) * A.u + (y - A.y) * A.v, q = (x - A.x) * -A.v + (y - A.y) * A.u; return Math.max(d, e - D - rag(q) * s) }
  const st = big ? 14 : STEP, b = h.box, end = A ? Math.max(A.y + A.v * D, ...h.tips.map(q => q.y)) + 30 * s : b[3], x0 = Math.floor(b[0]) - 6, x1 = Math.ceil(b[2]) + 6, y0 = Math.floor(b[1]) - 6, y1 = big ? Math.max(FH + 60, y0 + 40) : Math.min(b[3], end + 10), f = new Field(cut, x0, y0, x1, y1, st)
  const res = big ? .4 : RES, pad = big ? 0 : 26, W = x1 - x0 + pad * 2, H = y1 - y0 + pad, C = canvas(W * res, H * res), g = C.getContext('2d'); g.scale(res, res); g.translate(pad - x0, -y0); g.fillStyle = '#000'; g.beginPath(); f.path(g, 0); g.fill()
  const X = h.palm.x, Y = h.palm.y; if (A && !big && kind !== 'bird' && kind !== 'flat') { g.beginPath(); root(g, A, D, s, hash(X | 0)); g.fill() } else if (A && kind === 'flat') { g.beginPath(); root(g, A, D, s * .8, 0); g.fill() }
  // paper is not quite black: a few fibres
  if (!big) { g.globalCompositeOperation = 'source-atop'; g.strokeStyle = '#fff'; g.lineCap = 'round'; for (let i = 0; i < 26; i++) { const u = hash(i * 7 + (X | 0)), v = hash(i * 13 + (Y | 0)), a = u * TAU, l = 7 + v * 16, qx = x0 + hash(i * 3 + 1 + (X | 0)) * (x1 - x0), qy = y0 + hash(i * 5 + 2 + (Y | 0)) * (y1 - y0); g.globalAlpha = .05 + .07 * v; g.lineWidth = .7 + u * .6; g.beginPath(); g.moveTo(qx, qy); g.quadraticCurveTo(qx + Math.cos(a) * l * .5 + 3, qy + Math.sin(a) * l * .5 - 3, qx + Math.cos(a + .5) * l, qy + Math.sin(a + .5) * l); g.stroke() } g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1 }
  // the upper edge, one number every four px
  const m = Math.ceil((x1 - x0) / STEP) + 1, top = new Float32Array(big ? 0 : m); for (let i = 0; i < top.length; i++) { const x = x0 + i * STEP, y = h.floor(x); top[i] = y == null || cut(x, y + 2) > 3 ? NaN : y - Y }
  return { h, f, C, res, ox: x0 - pad - X, oy: y0 - Y, x: X, y: Y, X0: X, Y0: Y, W, H, top, tx: x0 - X, tips: big ? [] : h.tips.map(q => ({ x: q.x - X, y: q.y - Y, r: q.r })), foot: A ? { x: A.x + A.u * D - X, y: A.y + A.v * D - Y, r: A.r } : { x: 0, y: y1 - Y, r: 30 }, wrist: A ? { x: A.x - X, y: A.y - Y, u: A.u, v: A.v, r: A.r } : null, s, D }
}

let IDS = 0
export class Piece {
  constructor(data, kind, cam) { Object.assign(this, cutOut(data, kind, cam), { id: ++IDS, data, kind, t: 0, drop: 0, k: .97, size: 1, state: 'rest', rot: 0, vx: 0, vy: 0, more: [], dust: [], spots: [], nod: 0, hill: 0 }); this.spots = this.places(); this.span = this.edge() }
  // upper edge at the world's x, or null
  height(x) { const u = (x - this.x - this.tx) / STEP, i = Math.floor(u), T = this.top; if (i < 0 || i >= T.length - 1) return null; const a = T[i], b = T[i + 1], y = Number.isNaN(a) ? b : Number.isNaN(b) ? a : lerp(a, b, u - i); return Number.isNaN(y) ? null : this.y + y }
  inside(x, y, m = 0) { return this.f.at(x - this.x + this.X0, y - this.y - this.drop + this.Y0) < m }
  // the level part of a flat hand: x0, x1 from the palm
  edge() {
    const t = this.data.t; if (this.kind !== 'flat') return null; const T = this.top, i0 = clamp(Math.round(-this.tx / STEP), 0, T.length - 1); let y = T[i0]; for (let k = 0; Number.isNaN(y) && k < 20; k++) y = T[clamp(i0 + (k % 2 ? k : -k), 0, T.length - 1)]; if (Number.isNaN(y)) return null
    let a = i0, b = i0; while (a > 0 && Math.abs(T[a - 1] - y) < 30) a--; while (b < T.length - 1 && Math.abs(T[b + 1] - y) < 30) b++; return { x0: this.tx + a * STEP + 6, x1: this.tx + b * STEP - 6, y, t: !!t }
  }
  // where somebody can be: land = there is an edge under the feet. Everything else hangs in the light beside it
  places() {
    const out = [], T = this.top, at = i => this.tx + i * STEP, s = this.s, add = (name, x, y, land, face, o = {}) => out.push({ name, x, y, land, face, who: null, piece: this, ...o })
    if (this.kind === 'flat') { const e = this.edge(); if (e) { const L = e.x1 - e.x0, n = clamp(Math.floor(L / 82), 1, 5); for (let i = 0; i < n; i++) add('seat', e.x0 + L * (i + .5) / n, e.y, true, i < n / 2 ? 1 : -1) } return out }
    if (this.kind === 'mountain' || this.kind === 'bird') return out
    // the deepest valley of the upper edge that is wide enough for a person
    let best = null, bd = 16; const N = T.length, w = Math.round(24 / STEP); let L = new Float32Array(N), R = new Float32Array(N), m = 1e9; for (let i = 0; i < N; i++) { if (!Number.isNaN(T[i])) m = Math.min(m, T[i]); L[i] = m } m = 1e9; for (let i = N - 1; i >= 0; i--) { if (!Number.isNaN(T[i])) m = Math.min(m, T[i]); R[i] = m }
    for (let i = w; i < N - w; i++) { if (Number.isNaN(T[i])) continue; let y = T[i]; for (let k = -w; k <= w; k++) if (!(T[i + k] >= y - 14 * s)) y = Math.min(y, Number.isNaN(T[i + k]) ? -1e9 : T[i + k]); const d = y - Math.max(L[i], R[i]); if (y > -1e8 && d > bd) { bd = d; best = i } }
    if (best != null && this.kind === 'open') add('crook', at(best), T[best], true, at(best) < 0 ? 1 : -1)
    if (this.kind !== 'open') { let i0 = -1, y = 1e9; for (let i = w; i < N - w; i++) { let q = -1e9, ok = true; for (let k = -w; k <= w; k++) { if (Number.isNaN(T[i + k])) { ok = false; break } q = Math.max(q, T[i + k]) } if (ok && q < y) { y = q; i0 = i } } if (i0 >= 0) add('top', at(i0), T[i0], true, 1) }
    const F = this.foot, far = Math.max(74, F.r * 1.5 + 46); for (const q of this.kind === 'open' ? [1, -1] : [-1, 1]) add(q < 0 ? 'left' : 'right', F.x + q * far, F.y + 6, false, -q)
    return out
  }
  draw(ctx, k = this.k) { ctx.save(); ctx.globalAlpha = k; ctx.translate(this.x, this.y + this.drop + this.nod); if (this.rot) ctx.rotate(this.rot); if (this.size !== 1) ctx.scale(this.size, this.size); ctx.drawImage(this.C, this.ox, this.oy, this.W, this.H); ctx.restore() }
  // scissors for the piece itself: fn draws in the measure of the piece, and that is light afterwards
  snip(fn) { const g = this.C.getContext('2d'); g.save(); g.setTransform(this.res, 0, 0, this.res, -this.ox * this.res, -this.oy * this.res); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1; g.fillStyle = g.strokeStyle = '#000'; fn(g); g.restore() }
  free() { this.C.width = this.C.height = 0; this.dead = true }
}

// a thin cut of light round a paper person, to be drawn before the person
let HALO = null
export function outlined(ctx, a, px = 2.6) {
  const S = 1.2, W = 340, H = 380, c = HALO ||= canvas(W * S, H * S), g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, c.width, c.height); g.setTransform(S, 0, 0, S, W / 2 * S, (H - 40) * S); a.p.draw(g, 0, 0, a.scale, { rot: a.rot }); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1; for (let i = 0; i < 8; i++) { const e = i * TAU / 8; ctx.drawImage(c, a.x - W / 2 + Math.cos(e) * px, a.y - H + 40 + Math.sin(e) * px, W, H) }
}

export class Stamps {
  constructor(w, { max = 8, calm } = {}) {
    this.w = w; this.max = max; this.z = 'mid'; this.live = false; this.list = []; this.hills = []; this.birds = []; this.on = { stamp: null, gone: null, moved: null }; this.calm = calm || (() => 0); this.armed = false; this.k = 0; this.rim = null; this.all = []; this.dim = 0; this.time = 0
    // the finger of a phone asks what lies under it before the hand is there: the question is remembered. And in a crowd nobody should have to aim past people
    const near = w.nearest, self = this; w.nearest = function (x, y, r = 95) { self.ask = this.toWorld(x, y); return near.call(this, x, y, Math.min(r, self.reach ?? 58)) }
  }
  // progress of a hand that holds still, 0..1. It is drawn from here on: a black sheet grows inside the shadow, and a rim of light opens around it
  still(hand, dt, k = this.calm()) {
    if (!this.other) k = k > this.k ? Math.min(k, this.k + dt / (this.secs || .5)) : Math.max(k, this.k - dt / .25); this.k = k; if (k < .22) { if (this.k0) this.rim = null; this.k0 = 0; return k } const R = this.rim, a = hand.at || hand.palm; this.k0 = k
    if (!R || R.h !== hand || R.pose !== hand.pose || Math.hypot(a.x - R.x, a.y - R.y) > 26 || this.time - R.t > .5) { const o = bare(hand.freeze()), h = Hand.thaw(o), b = h.box, y1 = Math.min(b[3], FH + 60), st = hand.scale > 1.6 ? 13 : 7; this.rim = { h: hand, pose: hand.pose, x: a.x, y: a.y, t: this.time, f: new Field((x, y) => h.sdf(x, y), b[0] - 24, b[1] - 24, b[2] + 24, y1, st), s: hand.scale } }
    return k
  }
  // the hand stays. kind = by default whatever the figure is
  stamp(hand, kind, o = {}) {
    const data = hand.freeze(); kind ||= lonelyFinger(data) && data.k !== 'wolf' && data.k !== 'rabbit' && data.k !== 'flat' ? 'hat' : hand.scale > 1.8 ? 'mountain' : KIND[data.k] || 'open'; this.rim = null; this.k0 = 0; return this.put(data, kind, this.w.cam, o)
  }
  put(data, kind, cam, { quiet = false, by = 'you' } = {}) {
    const p = new Piece(data, kind, cam); p.by = by; p.born = this.time; this.all.push({ kind, data, by }); if (this.all.length > 14) this.all.splice(this.all.findIndex(q => q.kind !== 'open'), 1)
    if (kind === 'mountain') { p.hill = 1; p.k = .97; p.state = 'pale'; this.hills.push(p); if (this.hills.length > 3) this.hills.shift().free() }
    else if (kind === 'bird') { p.state = 'bird'; this.list.push(p) }
    else {
      // a hand kept on top of another one: the old one makes room and becomes a hill far away
      for (const q of this.list.slice()) if (q.state === 'rest') { if (this.cover(p, q) > .6) this.back(q, p); else this.aside(q, p) }
      this.list.push(p); const n = this.list.filter(q => q.kind !== 'bird' && !q.gone); if (n.length > this.max) this.back(n[0])
    }
    if (!quiet) { p.state = p.state === 'rest' ? 'new' : p.state; for (let i = 0; i < 3; i++) p.dust.push({ x: (hash(p.id * 3 + i) - .5) * 200 * p.s, y: 20 + 30 * i, a: i * 2.1, l: 9 + 7 * hash(p.id + i * 9), t: -.05 * i, w: hash(i + p.id * 7) * 6 }) }
    if (kind !== 'mountain' && kind !== 'bird') this.handle(p); this.on.stamp?.(p); return p
  }
  // the same without a player: a hand of its own that nobody sees
  canned(kind, x, y, s = 1, { old = false, flip = 1, quiet = false } = {}) {
    const h = new Hand(); h.old = old; h.size = s; h.setPose(kind); h.setFlip(flip); h.setDepth(.06); h.setTarget(x, y); h.raise(); h.settle(); for (let i = 0; i < 8 + (Math.abs(x) | 0) % 9; i++) h.update(1 / 30); return this.put(h.freeze(), kind, this.w.cam, { quiet, by: 'him' })
  }
  // two hands that only touch are pushed apart, so that each one stays readable: the old one gives way as far as it has to
  aside(q, p) {
    const over = (o, dx, dy) => Math.max(this.cover(o, q, dx, dy), this.cover(q, o, -dx, -dy)); if (over(p, 0, 0) < .06) return; const L = this.list.filter(o => o !== q && o !== p && o.kind !== 'bird' && (o.state === 'rest' || o.state === 'new')); let best = null, bd = 1e9
    for (let dx = -330; dx <= 330; dx += 30) for (const dy of [0, -60, 60, -120, 120]) { const x = q.x + dx, y = q.y + dy; if (x < 150 || x > 1050 || dy && (y < (q.kind === 'flat' ? 310 : 230) || y > 600)) continue; let m = over(p, dx, dy) * 5200 + Math.hypot(dx, dy * 1.5); if (m > bd) continue; for (const o of L) m += over(o, dx, dy) * 4200; if (m < bd) { bd = m; best = [x, y] } }
    if (best && (best[0] !== q.x || best[1] !== q.y)) q.slide = best
  }
  cover(p, q, dx = 0, dy = 0) { let n = 0, m = 0; const f = q.f, st = 4, X = q.x - q.X0 + dx, Y = q.y - q.Y0 + dy; for (let j = 0; j < f.ny; j += st) for (let i = 0; i < f.nx; i += st) if (f.v[j * f.nx + i] < -2) { n++; if (p.inside(f.x + i * f.step + X, f.y + j * f.step + Y, 4)) m++ } return n ? m / n : 0 }
  // steps back into the haze, smaller and paler, and is a hill from then on
  back(q, by) { if (q.hill) return; q.hill = 1; q.state = 'back'; q.t0 = this.time; q.from = { x: q.x, y: q.y, k: q.k }; const side = q.x < 600 ? -1 : 1; q.to = { x: clamp(q.x + side * 70, 90, 1110), y: 560 + 60 * hash(q.id * 5) - (q.foot.y * .46) }; this.release(q); this.list = this.list.filter(o => o !== q); this.hills.push(q); this.on.gone?.(q, by || null) }
  release(q) { if (q.thing) { q.thing.live = false; if (this.w.held === q.thing) this.w.held = null; q.thing = null } }

  // ---- a kept piece can be pinched and carried like anything else, and thrown out of the picture
  handle(p) {
    const w = this.w, self = this, t = p.thing = w.put('paper', p.x, p.y, { r: -4, fixed: true, grab: true }); t.piece = p
    t.body = () => { const k = self.ask || w.toWorld(w.hand.pinch.x, w.hand.pinch.y); return self.fast || p.state !== 'rest' && p.state !== 'free' ? { x: 1e6, y: 1e6 } : p.inside(k.x, k.y, 6) ? { x: k.x, y: k.y } : { x: 1e6, y: 1e6 } }
    t.draw = () => {}; t.tick = dt => {
      if (!p.thing) return; const move = (dx, dy) => { p.x += dx; p.y += dy; self.on.moved?.(p, dx, dy) }
      if (t.state === 'held') { const k = w.toWorld(w.hand.pinch.x, w.hand.pinch.y); if (!t.hand) { t.hand = { x: k.x - p.x, y: k.y - p.y }; p.state = 'held'; p.slide = null } const ox = p.x, oy = p.y; move((k.x - t.hand.x - p.x) * (1 - Math.exp(-22 * dt)), (k.y - t.hand.y - p.y) * (1 - Math.exp(-22 * dt))); t.vx = lerp(t.vx, (p.x - ox) / dt, .35); t.vy = lerp(t.vy, (p.y - oy) / dt, .35); p.hv = [t.vx, t.vy]; p.rot = damp(p.rot, clamp(t.vx * .0004, -.16, .16), 8, dt); return }
      if (t.hand) {
        t.hand = null; if (p.hv) [t.vx, t.vy] = p.hv; p.hv = null; const v = Math.hypot(t.vx, t.vy), out = p.x < -10 || p.x > 1210 || p.y < 20 || p.y > 850; p.state = 'free'; if (v < 40) t.vx = t.vy = 0; else { t.vx *= .5; t.vy *= .5 }
        if (out || v > 780) { p.state = 'thrown'; const q = clamp(v, 420, 1300) / (v || 1); p.vx = v ? t.vx * q : p.x < 600 ? -420 : 420; p.vy = v ? t.vy * q : 60; self.release(p); w.sound?.event('paperfall', { gain: .8, pan: w.pan(p.x) }); self.on.gone?.(p, 'thrown'); return } }
      if (p.state === 'free') { const q = Math.exp(-dt * 5); t.vx *= q; t.vy *= q; let dx = t.vx * dt, dy = t.vy * dt; const lx = clamp(p.x, 165, 1035) - p.x, ly = clamp(p.y, 200, 660) - p.y; dx += lx * dt * 4; dy += ly * dt * 4; move(dx, dy); p.rot = damp(p.rot, 0, 7, dt); if (Math.hypot(t.vx, t.vy) < 6 && Math.abs(lx) + Math.abs(ly) < 3) { p.state = 'rest'; p.rot = 0; t.state = 'rest'; t.fixed = true; w.sound?.event('label', { gain: .5, pan: w.pan(p.x) }) } }
      t.x = p.x; t.y = p.y
    }
  }
  // height of what somebody can stand on here, or null. Flat hands carry everybody. Any other edge carries only the one who has his place there (who.spot)
  floor(x, y, up, who) {
    if (who?.ledge != null) return who.ledge; let best = null
    for (const p of this.list) { if (p.state === 'thrown' || p.state === 'bird') continue; const s = who?.spot, own = s && s.land && s.piece === p; if (p.kind !== 'flat' && !own) continue; if (p.kind === 'flat' ? !p.span || x < p.x + p.span.x0 - 4 || x > p.x + p.span.x1 + 4 : Math.abs(x - p.x - s.x) > 26) continue; const h = p.kind === 'flat' ? p.height(x) : p.y + s.y; if (h == null) continue; const q = h + p.drop + p.nod; if (q >= y - (up || 0) && (best == null || q < best)) best = q }
    return best
  }
  under(a) { let r = null; for (const p of this.list) if (p.kind === 'flat' && p.span && p.state !== 'thrown' && a.x > p.x + p.span.x0 - 6 && a.x < p.x + p.span.x1 + 6 && Math.abs(p.height(a.x) + p.drop - a.y) < 16) r = p; return a.spot?.land && a.spot.piece.kind !== 'flat' ? a.spot.piece : r }

  tick(dt, film) {
    this.time += dt; this.ask = null; const s = this.w.sound; let live = !!this.rim || this.dim > .003
    const o = this.other, H = o ? o.hand : this.armed && this.w.hand                            // the hand of the player, or somebody else's
    if (H) { const k = this.still(H, dt, o ? o.k : undefined); if (k > .22 && k < 1 && k > (this.kOld || 0)) s?.event('calm', { pitch: 1 + k, gain: .5 + k * .5 }); this.kOld = k } else { this.rim = null; this.k = this.k0 = 0 }
    this.dim = damp(this.dim, this.rim ? smooth(.22, .8, this.k) : 0, this.rim ? 7 : 10, dt)
    for (const p of this.list) {
      p.t += dt; if (p.nodT != null) { p.nodT += dt; p.nod = p.nodT > .6 ? 0 : -Math.sin(Math.min(1, p.nodT / .32) * Math.PI) * 13; if (p.nodT > .6) p.nodT = null; live = true }
      if (p.state === 'new') { const q = p.t / .25; p.drop = q >= 1.6 ? 12 : q < 1 ? 12 * q * q : 12 - Math.sin((q - 1) / .6 * Math.PI) * 3.4; live = true; if (q >= 1.6) { p.y += 12; p.drop = 0; p.state = 'rest'; this.on.moved?.(p, 0, 12, true); const x = clamp(p.x, p.kind === 'flat' ? 210 : 165, p.kind === 'flat' ? 990 : 1035), y = clamp(p.y, p.kind === 'flat' ? 300 : 215, 640); if (!p.slide && (Math.abs(x - p.x) > 6 || Math.abs(y - p.y) > 6)) p.slide = [x, y] } }
      else if (p.state === 'rest' && p.slide != null) { const q = 1 - Math.exp(-7 * dt), v = (p.slide[0] - p.x) * q, u = (p.slide[1] - p.y) * q; if (Math.hypot(v, u) < .12) p.slide = null; else { p.x += v; p.y += u; p.rot = clamp(v * .004, -.05, .05); this.on.moved?.(p, v, u); live = true } if (p.slide == null) p.rot = 0 }
      else if (p.state === 'thrown') { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.rot += clamp(p.vx * .0022, -2, 2) * dt; live = true; if (p.x < -420 || p.x > 1620 || p.y < -500 || p.y > 1400) p.gone = true }
      else if (p.state === 'held' || p.state === 'free') live = true; else if (p.state === 'bird') live = this.fly(p, dt) || live
      if (p.dust.length) { for (const q of p.dust) q.t += dt; p.dust = p.dust.filter(q => q.t < 1.5); live = true }
      for (const m of p.more) m.tick?.(dt, p)
    }
    if (this.list.some(p => p.gone)) { for (const p of this.list) if (p.gone) p.free(); this.list = this.list.filter(p => !p.gone) }
    for (const q of this.hills) { q.t += dt; if (q.state === 'pale') { q.k = lerp(.97, .15, smooth(.25, 1.5, q.t)); live = live || q.t < 1.7 } else if (q.state === 'back') { const u = smooth(0, 1.5, this.time - q.t0); q.x = lerp(q.from.x, q.to.x, u); q.y = lerp(q.from.y, q.to.y, u); q.size = lerp(1, .46, u); q.k = lerp(q.from.k, .17, u); live = live || u < 1; if (u >= 1) q.state = 'hill' } }
    for (const b of this.birds) this.bird(b, dt); this.birds = this.birds.filter(b => !b.gone); if (this.birds.some(b => b.fly)) live = true
    this.live = live
  }
  nodAll(p) { p.nodT = 0 }

  // ---- the bird did not want to stay: it beats its wings and is off
  fly(p, dt) {
    if (p.t < .55) { p.drop = 12 * Math.min(1, p.t / .25); return true }
    const F = p.wing ||= (() => { const h = new Hand(); h.setPose('bird'); h.setFlip(p.h.flip); h.setDepth(.06); h.size = p.h.scale / .975; h.setTarget(p.h.at.x, p.h.at.y); h.raise(); h.settle(); return { h, x: p.x, y: p.y + 12, vx: 0, vy: 30, dir: p.x < 600 ? 1 : -1, k: 1, c: new Float32Array(400) } })(), t = p.t - .55
    const beat = Math.floor(t / .17); F.h.setGrip(beat % 2 === 0); F.h.update(dt); if (beat % 2 === 0 && F.b !== beat) { F.b = beat; F.vy -= 150; if (beat % 4 === 0) this.w.sound?.event('flap', { gain: .5 * F.k, pan: this.w.pan(F.x) }) } F.vy += 330 * dt; F.vx = damp(F.vx, F.dir * 330, 1.1, dt); F.x += F.vx * dt; F.y += F.vy * dt; F.k = lerp(1, .34, smooth(.2, 3.2, t)); if (F.x < -300 || F.x > 1500 || F.y < -260 || t > 6) p.gone = true; return true
  }
  drawBird(ctx, p) {
    if (!p.wing) return p.draw(ctx); const F = p.wing, h = F.h, c = F.c, z = F.k; let n = 0; for (let i = 0; i < h.count; i++) { const o = i * 8, g = h.caps[o + 7]; if (g >= SLEEVE || g < 0) continue; for (let k = 0; k < 8; k++) c[n * 8 + k] = h.caps[o + k]; if (g === 0 && Math.abs(c[n * 8 + 4] - c[n * 8 + 1]) > 150 * h.scale) { c[n * 8 + 3] = lerp(c[n * 8], c[n * 8 + 3], .25); c[n * 8 + 4] = lerp(c[n * 8 + 1], c[n * 8 + 4], .25); c[n * 8 + 5] *= .4 } n++ }
    ctx.save(); ctx.globalAlpha = .97; ctx.translate(F.x, F.y); ctx.rotate(clamp(F.vx * .0006, -.24, .24)); ctx.scale(z, z); ctx.translate(-h.palm.x, -h.palm.y); ctx.fillStyle = '#000'; drawCaps(ctx, c, n); ctx.restore()
  }

  // ---- small life on the pieces: pigeons on finger tips, smoke out of chimneys, a door and a window, a hat
  land(p, i, delay = 0, from) { const side = from ?? (p.x < 600 ? -1 : 1), b = { p, i, t: -delay, fly: true, x: side < 0 ? -60 : 1260, y: 90 + 60 * hash(i * 9 + p.id), vx: 0, vy: 0, s: 1.05, f: side < 0 ? 1 : -1, hop: 0 }; this.birds.push(b); return b }
  bird(b, dt) {
    b.t += dt; if (b.t < 0) return; const T = b.p?.tips[b.i]; if (!b.p || b.p.dead || b.p.hill || b.p.state === 'thrown' || b.p.state === 'held' || !T) { if (!b.away) { b.away = b.x < 600 ? -1 : 1; b.fly = true; b.vy = -160 } }
    if (b.away) { b.vx = damp(b.vx, b.away * 380, 2, dt); b.vy = damp(b.vy, -170, 2, dt); b.x += b.vx * dt; b.y += b.vy * dt; b.f = b.away; if (b.x < -90 || b.x > 1290 || b.y < -90) b.gone = true; return }
    const x = b.p.x + T.x, y = b.p.y + T.y - T.r + b.p.drop + b.p.nod + 1; if (!b.fly) { b.hop = Math.max(0, b.hop - dt * 2.6); b.x = x; b.y = y - Math.sin(b.hop * Math.PI) * 26; return }
    const dx = x - b.x, dy = y - 26 - b.y, l = Math.hypot(dx, dy) || 1; if (l < 34 || b.low) { b.low = true; b.x = damp(b.x, x, 9, dt); b.y = damp(b.y, y, 9, dt); if (Math.hypot(x - b.x, y - b.y) < 2) { b.fly = b.low = false; b.f = hash(b.i * 3 + b.p.id) > .5 ? 1 : -1; this.w.sound?.event('step', { gain: .5, pan: this.w.pan(x) }) } return }
    const v = clamp(l * 2.2, 130, 430); b.vx = damp(b.vx, dx / l * v, 4, dt); b.vy = damp(b.vy, dy / l * v, 4, dt); b.x += b.vx * dt; b.y += b.vy * dt; if (Math.abs(b.vx) > 20) b.f = Math.sign(b.vx)
  }
  smoke(p, secs = 1e9) { const S = { t: 0, tick: (dt, q) => { S.t += dt }, draw: (ctx, q) => { if (S.t > secs + 4) return; ctx.strokeStyle = '#000'; ctx.lineCap = 'round'; q.tips.forEach((T, i) => { const per = 2.6 + i * .23; for (let k = 0; k < 2; k++) { const a = S.t - .25 * i - k * per * .5; if (a < 0) continue; const n = Math.floor(a / per), u = a / per - n, x = q.x + T.x + (u * 26 + Math.sin(u * 5 + i + n) * 7), y = q.y + T.y - T.r - 8 - u * 74, r = 4 + u * 11; if (n * per + .25 * i + k * per * .5 > secs) continue; ctx.globalAlpha = .5 * smooth(0, .12, u) * (1 - smooth(.45, 1, u)); ctx.lineWidth = 4.4 - u * 2.4; ctx.beginPath(); for (let j = 0; j <= 14; j++) { const e = j / 14 * 4.6 + n * 2 + i, R = r * (.25 + .75 * j / 14); j ? ctx.lineTo(x + Math.cos(e) * R, y + Math.sin(e) * R) : ctx.moveTo(x + Math.cos(e) * R, y + Math.sin(e) * R) } ctx.stroke() } }); ctx.globalAlpha = 1 } }; p.more.push(S); return S }
  // a house has a window and a door. They are cut out of the palm and the wrist while everybody watches, one snip after the other
  window(p) { const s = p.s, x = 0, y = -2 * s; p.snip(g => { g.beginPath(); g.moveTo(x - 21 * s, y + 24 * s); g.lineTo(x - 20 * s, y - 10 * s); g.quadraticCurveTo(x, y - 34 * s, x + 20 * s, y - 11 * s); g.lineTo(x + 21 * s, y + 25 * s); g.closePath(); g.fill(); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(x - 2 * s, y - 36 * s, 3.6 * s, 64 * s); g.fillRect(x - 23 * s, y - 2 * s, 46 * s, 3.4 * s) }); return { x: p.x + x, y: p.y + y } }
  door(p) { const F = p.foot, s = p.s, W = p.wrist, x = lerp(W?.x ?? F.x, F.x, .74), y = F.y - 5 * s, w = Math.min(17 * s, F.r * .42); p.snip(g => { g.beginPath(); g.moveTo(x - w, y); g.lineTo(x - w * .96, y - 44 * s); g.quadraticCurveTo(x, y - 64 * s, x + w * .98, y - 43 * s); g.lineTo(x + w, y + 1); g.closePath(); g.fill(); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.beginPath(); g.moveTo(x + w * .98, y); g.lineTo(x + w * .98, y - 46 * s); g.lineTo(x + w * .1, y - 40 * s); g.lineTo(x + w * .1, y + 4 * s); g.closePath(); g.fill() }); return { x: p.x + x, y: p.y + y - 30 * s } }
  hat(p, short) { const T = p.tips.slice().sort((a, b) => a.y - b.y)[0]; if (!T) return null; const o = { draw: (ctx, q) => drawProp(ctx, short ? 'shorthat' : 'tophat', q.x + T.x, q.y + T.y - T.r + 7 + q.drop, 1.05, { rot: .12 }) }; p.more.push(o); return o }
  // whoever stood in the way steps out of the paper and leaves a hole in his own shape
  hole(p, a) { const P = a.p; p.snip(g => { g.translate(-p.x, -p.y); const c = canvas(300, 360), k = c.getContext('2d'); k.translate(150, 320); P.draw(k, 0, 0, a.scale, { rot: a.rot }); g.drawImage(c, a.x - 150, a.y - 320); c.width = 0 }) }

  draw(ctx, w, t) {
    if (this.dim > .003) { ctx.globalAlpha = .17 * this.dim; ctx.fillStyle = '#000'; ctx.fillRect(-900, -600, 3600, 2300); ctx.globalAlpha = 1 }
    for (const p of this.hills) p.draw(ctx)
    for (const p of this.list) p.kind === 'bird' ? this.drawBird(ctx, p) : p.draw(ctx)
    for (const p of this.list) { for (const m of p.more) m.draw?.(ctx, p, t); if (p.dust.length) { ctx.strokeStyle = '#000'; ctx.lineCap = 'round'; for (const q of p.dust) { if (q.t < 0) continue; const x = p.x + q.x + Math.sin(q.t * 3 + q.w) * 16, y = p.y + q.y + q.t * 96, a = q.a + Math.sin(q.t * 4 + q.w) * .9; ctx.globalAlpha = .8 * (1 - smooth(.8, 1.5, q.t)); ctx.lineWidth = 1.7; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(a) * q.l * .5 + 3, y + Math.sin(a) * q.l * .5 - 3, x + Math.cos(a + .6) * q.l, y + Math.sin(a + .6) * q.l); ctx.stroke() } ctx.globalAlpha = 1 } }
    const R = this.rim; if (R && R.f) {                          // the live hand is grey. Inside it something black is growing, and between them it is light
      const h = R.h, a = h.at || h.palm, z = 1 / w.cam.zoom, k = this.k, j = Math.floor(t * 18), q = smooth(.22, 1, k), sh = .9 * Math.sin(j * 2.4) + .5 * Math.sin(j * 5.1); ctx.save(); ctx.translate(w.cam.x, w.cam.y); ctx.scale(z, z); ctx.translate(a.x - R.x - 600, a.y - R.y - 450); ctx.globalAlpha = 1
      ctx.fillStyle = '#fff'; ctx.beginPath(); R.f.path(ctx, lerp(1, 11, q) + sh); ctx.fill(); ctx.fillStyle = '#000'; ctx.globalAlpha = .97; ctx.beginPath(); R.f.path(ctx, lerp(-46 * R.s, -3.5, Math.pow(q, .8)) + sh * .6); ctx.fill(); ctx.restore(); ctx.globalAlpha = 1 }
    for (const b of this.birds) if (b.t >= 0) drawProp(ctx, 'pigeon', b.x, b.y, b.s, { fly: b.fly || b.hop > .1, flip: b.f, t: t + b.i * .7 })
    this.rims(ctx, w)
  }
  // black people in front of black paper: a thin cut of light runs round them
  rims(ctx, w) {
    for (const a of w.actors) {
      if (!a.live || a === w.held || a.pale > .6 || a.alpha < .5) continue; const h = a.h, r = Math.max(46, h * .42); let hit = false
      for (const p of this.list) { if (p.kind === 'bird') continue; const L = p.x + p.ox, T = p.y + p.oy; if (a.x + r < L || a.x - r > L + p.W || a.y < T || a.y - h > T + p.H) continue; for (const [u, v] of [[0, .15], [0, .5], [0, .85], [-.12, .3], [.12, .3], [-.14, .65], [.14, .65], [0, .02]]) if (p.inside(a.x + u * h, a.y - v * h, 7)) { hit = true; break } if (hit) break }
      if (hit) outlined(ctx, a, 2.6)
    }
  }
  // plain numbers for d.flags.stamps: {kind, data, by}. Reel ten makes trees out of the open ones
  save() { return this.all.filter(q => q.kind === 'open' || q.kind === 'rabbit' || q.kind === 'flat').slice(-10).map(q => ({ kind: q.kind, by: q.by, data: { ...q.data, c: q.data.c.slice() } })) }
  load(list) { for (const q of list || []) if (q?.data?.c) this.put(q.data, q.kind, null, { quiet: true, by: q.by }) }
  dispose() { delete this.w.nearest; for (const p of [...this.list, ...this.hills]) p.free(); this.list = []; this.hills = []; this.birds = []; this.rim = null; }
  // paints kept open hands as trees, the foot at x, y and s high: places = [{x, y, s, a}], list = d.flags.stamps
  static forest(g, places, list) {
    const L = (list || []).filter(q => q?.data?.c && q.kind === 'open'); if (!L.length) return 0
    places.forEach((q, i) => { const o = L[i % L.length], p = o._cut?.dead === false ? o._cut : new Piece(o.data, 'open'), h = p.foot.y - Math.min(...p.tips.map(t => t.y)), z = q.s / h; g.save(); g.globalAlpha = q.a ?? .6; g.translate(q.x - p.foot.x * z, q.y - p.foot.y * z); g.scale(z, z); g.drawImage(p.C, p.ox, p.oy, p.W, p.H); g.restore(); p.free() }); return L.length
  }
}
