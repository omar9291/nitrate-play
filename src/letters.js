// The letters on the angry cards are only paper. What the hand touches becomes real, and real letters fall down.
// Two ways to use it:
//   new LooseCard(card)                                              every letter for itself, the hand sweeps them off (reels one to five)
//   new LooseCard(text, 'angry', { words: true, word, stuck, .. })   whole words that can be pulled off, see class Words below:
//     word: the one that comes off (none = every word does), stuck: a word, a list, {word} or true = does not move at all, small: a very small card, seed, sound: Sound for the noises,
//     over: true = no plate, black letters over the running picture, size and x, y (the middle) place them, ink and edge colour them.
//     .grab(x, y) -> the word under the pinch or false, .drag(x, y), .drop() -> 'off' | 'back' | null, .step(dt, hand?, sound?), .draw(g), .gone = off and the gap is closed, .at(word) -> {x, y},
//     .reveal(n) = only the first n letters, a broken n presses the last one on, .count = all letters, .fall(word) = old glue, .fallAll({every, shake, last, wait}), .text = what is left, .tried = the stuck word somebody pulled at.
import { FW, FH, TAU, clamp, hash, lerp, smooth } from './const.js'
import { DE, tr } from './lang.js'
import { drawCard, cardParts } from './titles.js'

const L0 = 86, R0 = FW - 86, T0 = 84, FLOOR = 818, G = 1900
export class LooseCard {
  constructor(card, style, opts) {
    if (opts?.words) return new Words(card, style, opts); if (typeof card === 'string') card = { ...opts, text: card, style: style || 'angry' }
    const c = this.bg = document.createElement('canvas'); c.width = FW; c.height = FH; const g = c.getContext('2d', { willReadFrequently: true }); drawCard(g, { ...card, t: 9 })
    const im = g.getImageData(0, 0, FW, FH), px = im.data, W = FW / 2, H = FH / 2, lab = new Int32Array(W * H), on = i => { const x = i % W, y = (i / W) | 0; return px[(y * 2 * FW + x * 2) * 4] + px[(y * 2 * FW + x * 2 + 1) * 4] + px[((y * 2 + 1) * FW + x * 2) * 4] > 330 }
    this.L = []; const st = []; let n = 0
    for (let i = 0; i < W * H; i++) {                          // every white island is one letter
      if (lab[i] || !on(i)) continue; n++; lab[i] = n; st.push(i); let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1, a = 0
      while (st.length) { const j = st.pop(), x = j % W, y = (j / W) | 0; a++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y
        for (const k of [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, j - W, j + W]) if (k >= 0 && k < W * H && !lab[k] && on(k)) { lab[k] = n; st.push(k) } }
      x0 *= 2; y0 *= 2; x1 = x1 * 2 + 2; y1 = y1 * 2 + 2; if (a < 9 || x1 - x0 > 330 || y1 - y0 > 240 || x0 < L0 - 6 || x1 > R0 + 6 || y0 < T0 || y1 > 800) continue
      this.L.push({ id: n, x0, y0, w: x1 - x0, h: y1 - y0, x: (x0 + x1) / 2, y: (y0 + y1) / 2, vx: 0, vy: 0, rot: 0, vr: 0, r: Math.max(9, (Math.min(x1 - x0, y1 - y0) + (x1 - x0 + y1 - y0) / 2) * .27), free: false })
    }
    for (const l of this.L) {                                  // cut it out of the card
      const w = l.w + 8, h = l.h + 8, s = l.cv = document.createElement('canvas'); s.width = w; s.height = h; const q = s.getContext('2d'), o = q.createImageData(w, h)
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = l.x0 - 4 + x, Y = l.y0 - 4 + y; if (X < 0 || Y < 0 || X >= FW || Y >= FH) continue; const cx = X >> 1, cy = Y >> 1; let mine = false; for (let v = -1; v < 2 && !mine; v++) for (let u = -1; u < 2; u++) if (lab[(cy + v) * W + cx + u] === l.id) { mine = true; break }
        if (!mine) continue; const k = (Y * FW + X) * 4, e = (y * w + x) * 4; o.data[e] = o.data[e + 1] = o.data[e + 2] = 255; o.data[e + 3] = px[k]; l.wipe = true; px[k] = px[k + 1] = px[k + 2] = 0 }
      q.putImageData(o, 0, 0)
    }
    g.putImageData(im, 0, 0); this.fallen = 0; this.hit = -9; this.t = 0; this.held = null
  }
  get share() { return this.L.length ? this.fallen / this.L.length : 0 }
  get busy() { return this.t - this.hit < 1.5 }
  grab(hand) { let b = null, bd = 70; for (const l of this.L) { const d = Math.hypot(l.x - hand.pinch.x, l.y - hand.pinch.y) - l.r; if (d < bd) { bd = d; b = l } } if (b) { this.held = b; this.loosen(b) } return b }
  drop(hand) { const l = this.held; if (l) { l.vx = clamp(hand.vx, -1100, 1100) * .8; l.vy = clamp(hand.vy, -1100, 900) * .8; this.held = null } }
  loosen(l) { if (!l.free) { l.free = true; this.fallen++; this.hit = this.t } }
  step(dt, hand, sound) {
    this.t += dt; if (!(dt > 0)) return; const live = hand.present > .6 && hand.solid && hand.count, F = this.L
    for (const l of F) {
      if (l === this.held) { l.x += (hand.pinch.x - l.x) * Math.min(1, dt * 26); l.y += (hand.pinch.y - l.y) * Math.min(1, dt * 26); l.rot += (clamp(hand.vx * .0008, -.6, .6) - l.rot) * dt * 8; this.hit = this.t; continue }
      if (!l.free) {
        if (live && Math.hypot(hand.vx, hand.vy) > 40 && (hand.sdf(l.x, l.y) < l.r * .4 || hand.sdf(l.x - l.w * .4, l.y) < 0 || hand.sdf(l.x + l.w * .4, l.y) < 0)) {
          this.loosen(l); l.vx = clamp(hand.vx, -1300, 1300) * (.45 + hash(l.id) * .4); l.vy = clamp(hand.vy, -1200, 500) * .5 - 130 - hash(l.id + 7) * 160; l.vr = (hash(l.id + 3) - .5) * 9 + l.vx * .004
          if (this.t - (this.snd || -1) > .07) { this.snd = this.t; sound?.event('snap', { gain: .45, pan: (l.x - 600) / 700 }) }
        } continue
      }
      l.vy = Math.min(1700, l.vy + G * dt); l.x += l.vx * dt; l.y += l.vy * dt; l.rot += l.vr * dt
      if (live) { const d = hand.sdf(l.x, l.y), m = l.r * .8; if (d < m) { const e = 5; let nx = hand.sdf(l.x + e, l.y) - hand.sdf(l.x - e, l.y), ny = hand.sdf(l.x, l.y + e) - hand.sdf(l.x, l.y - e); const q = Math.hypot(nx, ny) || 1; nx /= q; ny /= q; const push = Math.min(m - d, 40); l.x += nx * push; l.y += ny * push; const rv = (l.vx - hand.vx) * nx + (l.vy - hand.vy) * ny; if (rv < 0) { l.vx -= rv * 1.2 * nx; l.vy -= rv * 1.2 * ny; l.vr += (hand.vx * -ny + hand.vy * nx) * .003 } if (Math.hypot(hand.vx, hand.vy) > 60) this.hit = this.t } }
      const hh = (Math.abs(Math.cos(l.rot)) * l.h + Math.abs(Math.sin(l.rot)) * l.w) / 2
      if (l.y > FLOOR - hh) { l.y = FLOOR - hh; if (l.vy > 420 && this.t - (this.thud || -1) > .05) { this.thud = this.t; sound?.event('drop', { gain: clamp(l.vy / 3000, .08, .4), pan: (l.x - 600) / 700 }) } l.vy = l.vy > 90 ? -l.vy * .28 : 0; l.vx *= .78; l.vr *= .6; const flat = Math.round(l.rot / (Math.PI / 2)) * Math.PI / 2; l.rot += (flat - l.rot) * Math.min(1, dt * 9) }
      if (l.x < L0 + l.r) { l.x = L0 + l.r; l.vx = Math.abs(l.vx) * .4 } else if (l.x > R0 - l.r) { l.x = R0 - l.r; l.vx = -Math.abs(l.vx) * .4 }
      l.vx = clamp(l.vx, -1500, 1500); l.vr = clamp(l.vr, -14, 14)
    }
    for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) {
      const a = F[i], b = F[j]; if (!a.free && !b.free) continue; const dx = b.x - a.x, dy = b.y - a.y, m = (a.r + b.r) * .86, q = dx * dx + dy * dy; if (q >= m * m || !(a.free && b.free)) continue
      const d = Math.sqrt(q) || 1, p = (m - d) * .42, nx = dx / d, ny = dy / d; if (a !== this.held) { a.x -= nx * p; a.y -= ny * p } if (b !== this.held) { b.x += nx * p; b.y += ny * p } const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (rv < 0) { a.vx += rv * .4 * nx; a.vy += rv * .4 * ny; b.vx -= rv * .4 * nx; b.vy -= rv * .4 * ny }
    }
  }
  draw(ctx) {
    ctx.drawImage(this.bg, 0, 0, FW, FH)
    for (const l of this.L) { if (!l.free) ctx.drawImage(l.cv, l.x0 - 4, l.y0 - 4); else { ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(l.rot); ctx.drawImage(l.cv, -l.w / 2 - 4, -l.h / 2 - 4); ctx.restore() } }
  }
}

// ---------------------------------------------------------------- whole words
// A word on a strike card is glued on. It stretches, small threads of glue tear one after the other, then it comes off with a jerk.
// All other words hang on a rubber band. When the word is gone, its neighbours close the gap and bump into each other.
const REACH = 34, SPRING = TAU * 5.3, DAMP = .15, BAND = 112
const plain = s => String(s).toUpperCase().replace(/[^A-Z0-9\u00c0-\u00dd]/g, ''), dist = (x, y) => Math.sqrt(x * x + y * y)
const dense = (c, step = 15) => { const o = []; c.forEach(([x, y], i) => { const [u, v] = c[(i + 1) % c.length], n = Math.max(1, Math.ceil(dist(u - x, v - y) / step)); for (let k = 0; k < n; k++) o.push(lerp(x, u, k / n), lerp(y, v, k / n)) }); return new Float32Array(o) }
// the plate of an angry card is broken: x of the break at the height y
const breakAt = (br, y) => { for (let i = 1; i < br.length; i++) if (y <= br[i][1] || i === br.length - 1) return lerp(br[i - 1][0], br[i][0], clamp((y - br[i - 1][1]) / (br[i][1] - br[i - 1][1]))) }
const slip = ([x, y]) => [x - y * .004 + 7, y + x * .004 + 15]
// cuts one contour along the break and keeps the side s (-1 left, 1 right), m = distance from the break
function side(c, br, s, m) {
  const f = p => (p[0] - breakAt(br, p[1])) * s - m, out = []; let hit = null
  const walk = (a, b) => { const L = br.filter(q => a[1] < b[1] ? q[1] > a[1] && q[1] < b[1] : q[1] < a[1] && q[1] > b[1]); if (a[1] > b[1]) L.reverse(); for (const q of L) out.push([q[0] + s * m, q[1]]) }
  c.forEach((a, i) => { const b = c[(i + 1) % c.length], u = f(a), v = f(b); if (u >= 0) out.push(a); if (u >= 0 !== v >= 0) { let lo = 0, hi = 1; for (let k = 0; k < 14; k++) { const t = (lo + hi) / 2; f([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]) >= 0 === u >= 0 ? lo = t : hi = t } const p = [lerp(a[0], b[0], lo), lerp(a[1], b[1], lo)]; if (u >= 0) { out.push(p); hit = p } else { if (hit) walk(hit, p); hit = null; out.push(p) } } })
  if (hit) { const p = out.find(q => Math.abs(f(q)) < .6); if (p) walk(hit, p) } return out.length > 2 ? out : null
}
// the word that comes off stands between its neighbours, so that there is somebody to close the gap
const between = (str, word) => { const L = str.trim().split(/\s+/), i = L.findIndex(q => plain(q) === word); return str.includes('\n') || L.length < 5 || i < 1 || i > L.length - 2 ? str : DE ? L.slice(0, i + 1).join(' ') + '\n' + L.slice(i + 1).join(' ') : [L.slice(0, i - 1), L.slice(i - 1, i + 2), L.slice(i + 2)].filter(q => q.length).map(q => q.join(' ')).join('\n') }
class Words {
  constructor(card, style, o = {}) {
    let c = typeof card === 'string' ? { text: card, style: style || 'angry' } : card; if (DE) { c = { ...c, text: tr(c.text) }; o = { ...o, word: tr(o.word), stuck: o.stuck === true || !o.stuck ? o.stuck : [].concat(o.stuck).map(q => tr(q.word || q)) } } if (o.word && c.style === 'angry' && !(o.small ?? c.small)) c = { ...c, text: between(String(c.text), plain(o.word)) }; const S = cardParts({ ...c, seed: o.seed ?? c.seed ?? 4, small: o.small ?? c.small, size: o.size ?? c.size })
    this.card = c; this.plate = S.cv; this.slant = S.slant; this.over = !!o.over; this.ink = o.ink || (this.over ? '#000' : '#fff'); this.edge = o.edge || (this.over ? '#fff' : '#000'); this.sound = o.sound || null; this.floor = o.floor ?? 1400
    this.ground = o.floor ?? (this.over ? 1400 : FLOOR); this.t = 0; this.hit = -9; this.held = null; this.want = null; this.tried = null; this.res = null; this.rev = Infinity; this.off = 0; this.closing = null; this.bits = []; this.falls = null; this.idle = 0
    this.word = o.word ? plain(o.word) : null; const st = o.stuck; this.stuck = st === true ? true : st ? [].concat(st).map(q => plain(q.word || q)) : []
    const W = new Map(), mx = o.x === undefined ? 0 : o.x - 600, my = o.y === undefined ? 0 : o.y - 450; this.L = []
    for (const p of S.parts) {
      const key = p.line + ':' + p.word, id = this.L.length; let w = W.get(key), P = p.P, x = p.fx, y = p.fy
      if (S.br && !this.over) { // the letters are cut by the break exactly like on the card
        const m = 2.5 + p.sw / 2, all = P.flat(), d = all.map(q => q[0] - breakAt(S.br, q[1])), right = all.map(slip).map(q => q[0] - breakAt(S.br, q[1])); if (Math.max(...d) > -m) { if (Math.min(...right) > m) { P = P.map(q => q.map(slip)); [x, y] = slip([x, y]) } else P = [...P.map(q => side(q, S.br, -1, m)), ...P.map(q => side(q.map(slip), S.br, 1, m))].filter(Boolean) } }
      P = P.map(q => dense(q.map(([x, y]) => [x + mx, y + my]))); x += mx; y += my
      if (!w) W.set(key, w = { str: '', key: '', line: p.line, L: [], x0: 1e9, x1: -1e9, y: p.y, lx: 0, ly: 0, sx: 0, sy: 0, st: 'rest', dx: 0, dy: 0, vx: 0, vy: 0, px: 0, py: 0, R: 0, Z: 1, th: 0, om: 0, mix: 0, mv: 0, bump: 9, dir: 0, hist: new Float32Array(32) })
      const q = P[0], glue = [0, 1, 2, 3, 4].map(i => { const n = q.length / 2, k = Math.floor((i + hash(id * 3 + i)) / 5 * n) % n; return { x: lerp(q[k * 2], x, .16), y: lerp(q[k * 2 + 1], y, .16), brk: 34 + hash(id * 5 + i * 11) * 96, torn: false } })
      const l = { i: id, w, P, x, y, bw: p.w, bh: p.h, sw: p.sw, glue, k: (w.L.length), free: 0, dx: 0, dy: 0, vx: 0, vy: 0, rot: 0, vr: 0, r: Math.max(9, (Math.min(p.w, p.h) + (p.w + p.h) / 2) * .27) }; w.L.push(l); this.L.push(l)
      w.str += p.ch; w.x0 = Math.min(w.x0, p.x); w.x1 = Math.max(w.x1, p.x + p.w); w.h = Math.max(w.h || 0, p.h)
    }
    this.mx = mx; this.my = my; this.W = [...W.values()]; for (const w of this.W) { w.key = plain(w.str); w.cx = (w.L[0].x + w.L.at(-1).x) / 2; w.cy = w.L.reduce((s, l) => s + l.y, 0) / w.L.length; w.w = w.x1 - w.x0; w.far = Math.max(...w.L.map(l => dist(l.x - w.cx, l.y - w.cy))) + w.h * .6; w.path = this.outline(w, true) }
  }
  // ---- what others ask
  get count() { return this.L.length }
  get share() { return 0 }
  get moving() { return !!this.held || !!this.closing || !!this.bits.length || !!this.falls && !this.fell || this.W.some(w => !/rest|down|gone/.test(w.st) || w.bump < .7) }
  get fallen() { return this.moving ? 1 : 0 }                 // main.js draws at full speed while this is true
  get busy() { return this.t - this.hit < 1.5 }
  get gone() { return this.falls ? !!this.fell : this.off > 0 && !this.closing }
  get text() { const L = []; for (const w of this.W) if (!w.out) (L[w.line] ||= []).push(w.str); return L.filter(Boolean).map(l => l.join(' ')).join('\n') }
  find(word) { const k = plain(tr(word) ?? this.word ?? ''); return this.W.find(w => w.key === k) || null }
  /** The middle of a word where it is now, or null. */
  at(word) { const w = this.find(word); return w ? this.mid(w) : null }
  mid(w) { if (w.rigid) return { x: w.cx + w.dx, y: w.cy + w.dy }; const [x, y] = this.put(w, w.cx, w.cy, 0); return { x, y } }
  reveal(n) { this.rev = n; this.told = true; return this }
  takes(w) { return !(this.stuck === true || this.stuck.includes(w.key)) }
  // ---- the pinch
  grab(a, b) {
    const own = typeof a === 'object', x = own ? a.pinch.x : a, y = own ? a.pinch.y : b; this.touch = this.t; if (this.held) { this.want = [x, y]; return this.held.key } if (this.falls) return false; let best = null, bd = REACH
    for (const w of this.W) { let d; if (w.rigid) { if (w.st === 'gone') continue; const c = Math.cos(-w.th), s = Math.sin(-w.th), u = x - w.cx - w.dx, v = y - w.cy - w.dy; d = dist(Math.max(0, Math.abs(u * c - v * s) - w.w / 2), Math.max(0, Math.abs(u * s + v * c) - w.h / 2)) }
      else { const [B, A] = this.slant, q = 1 - A * B, u = x - this.mx - 600 - w.sx, v = y - this.my - 450 - w.sy, X = 600 + (u - A * v) / q, Y = 450 + (v - B * u) / q; d = dist(Math.max(0, w.x0 - X, X - w.x1), Math.max(0, w.y - w.h - Y, Y - w.y)) } if (w.key === this.word) d -= 10; if (d < bd) { bd = d; best = w } }
    if (!best) return false; const w = this.held = best; this.byHand = own; this.want = [x, y]; this.hit = this.t; this.res = null; this.hv = [0, 0]; this.last = [x, y]
    if (!w.rigid) { if (!this.takes(w)) { this.tried = w.key; return w.key } if (w.st === 'back') { w.dx = w.dy = 0 } w.px = x - w.sx; w.py = y - w.sy; w.creep = 0; w.st = 'held'; w.vx = w.vy = 0 }
    else { const c = Math.cos(-w.th), s = Math.sin(-w.th), u = clamp(x - w.cx - w.dx, -w.w / 2, w.w / 2), v = y - w.cy - w.dy; w.px = w.cx + u * c - v * s; w.py = w.cy + u * s + v * c; w.st = 'loose' }
    return w.key
  }
  drag(x, y) { if (this.held) { this.want = [x, y]; this.touch = this.t } }
  /** Opens the fingers: 'off' = the word is off the card, 'back' = it stays (stuck words too), null = there was none. */
  drop(h) {
    const w = this.held; let r = this.res; this.res = null; if (w) { this.held = null; r = 'back'; if (w.rigid) { r = 'off'; w.st = 'fall'; const [u, v] = this.hv, [x, y] = [w.cx + w.dx - this.want[0], w.cy + w.dy - this.want[1]]; w.vx = clamp(u, -900, 900) * .8 - w.om * y * .5; w.vy = clamp(v, -900, 700) * .8 + w.om * x * .5; this.say('paperfall', .5, w) } else if (this.takes(w)) this.release(w) }
    if (h && typeof h === 'object') this.res = r; return r    // main.js opens the fingers first, the director asks afterwards
  }
  release(w) { w.st = 'back'; w.zero = 0; this.hit = this.t; if (dist(w.dx, w.dy) > 26) this.say('snap', .4, w) }
  say(n, gain, w, t = 0) { if (t && this.t - (this['_' + n] ?? -9) < t) return; this['_' + n] = this.t; const p = this.mid(w); this.sound?.event(n, { gain, pan: clamp((p.x - 600) / 700, -1, 1) }) }
  // ---- off by itself. fall('NO') = old glue. fallAll() = every letter for itself, in reading order
  fall(word) { const w = this.find(word); if (w && !w.rigid) { w.px = w.cx + w.w * .3; w.py = w.cy; this.tear(w); w.st = 'fall'; w.vx = 30; w.vy = 0; w.om = .9; this.say('paperfall', .5, w) } return this }
  /** every = seconds between two letters, shake = how long each one trembles first, last = how much longer the last one holds on. */
  fallAll({ every = .16, shake = .32, last = 0, wait = 0 } = {}) { if (this.falls) return this; this.held = null; this.told = true; const L = this.L.filter(l => !l.w.out && l.i < this.rev); this.rev = Infinity; for (const l of this.L) if (!L.includes(l)) l.free = 3; this.falls = { t: -wait, every, shake, last, L }; this.fell = !L.length; return this }
  tear(w) {
    w.rigid = true; w.out = true; w.mix = 1; w.mv = 0; w.th = 0; w.om = 0; w.st = 'loose'; this.off++; this.hit = this.t; w.fx = w.dx; w.fy = w.dy; this.say('tear', .35, w); this.say('snap', .7, w)
    for (const l of w.L) for (const g of l.glue) { if (hash(l.i * 9 + g.x) < .4) this.bits.push({ x: g.x + w.sx, y: g.y + w.sy, vx: (hash(g.x) - .5) * 260 + w.dx * .6, vy: -60 - hash(g.y) * 190 + w.dy * .5, r: hash(g.x + 3) * 6, vr: (hash(g.y + 5) - .5) * 14, s: 2.2 + hash(g.x + g.y) * 4.4 }); this.snap(g, w, l) }
    this.plan(w)
  }
  snap(g, w, l) { if (g.torn) return; g.torn = true; const [x, y] = this.put(w, g.x, g.y, l.k), X = g.x + w.sx, Y = g.y + w.sy; if (dist(x - X, y - Y) > 8) this.bits.push({ stub: 1, x: X, y: Y, u: x - X, v: y - Y, t: 0 }, { stub: 1, x, y, u: X - x, v: Y - y, t: 0 }) }
  // where the others go: the line closes and stands in the middle again, an empty line is closed by the lines above and below
  plan(gone) {
    const [B, A] = this.slant, line = this.W.filter(w => w.line === gone.line), rest = line.filter(w => !w.out), M = []
    if (rest.length) { const gaps = []; for (let i = 1; i < line.length; i++) gaps.push(line[i].x0 - line[i - 1].x1); const gap = gaps.length ? gaps.reduce((s, q) => s + q, 0) / gaps.length : 20, mid = (line[0].x0 + line.at(-1).x1) / 2, sum = rest.reduce((s, w) => s + w.w, gap * (rest.length - 1)); let x = mid - sum / 2; for (const w of rest) { M.push([w, x - w.x0, w.ly]); x += w.w + gap } }
    else { const lines = [...new Set(this.W.filter(w => !w.out).map(w => w.line))], up = lines.filter(l => l < gone.line), down = lines.filter(l => l > gone.line), lead = this.W.find(w => w.line !== gone.line); if (lead) { const h = Math.abs(gone.y - lead.y) / Math.abs(gone.line - lead.line); for (const w of this.W) if (!w.out) M.push([w, w.lx, w.ly + (up.length && down.length ? (w.line < gone.line ? h / 2 : -h / 2) : (w.line < gone.line ? h / 2 : -h / 2))]) } }
    this.closing = { t: -.34, gone, M: M.map(([w, lx, ly]) => ({ w, a: [w.sx, w.sy], b: [lx + A * ly, ly + B * lx], lx, ly })) }
  }
  // ---- geometry: where a point of a word is now. k = the number of its letter in the word
  put(w, x, y, k) {
    let X = x + w.sx, Y = y + w.sy; if (w.bump < .7) { const q = Math.exp(-6 * w.bump), n = w.dir < 0 ? w.L.length - 1 - k : k; Y -= 9 * q * Math.abs(Math.sin(w.bump * 17 - n * .55)) * (w.bump * 17 > n * .55 ? 1 : 0); X += w.dir * 8 * q * Math.sin(w.bump * 24) }
    if (w.rigid) { const c = Math.cos(w.th), s = Math.sin(w.th), u = x - w.cx, v = y - w.cy, rx = w.cx + w.dx + u * c - v * s, ry = w.cy + w.dy + u * s + v * c; if (Math.abs(w.mix) < .004) return [rx, ry]; const f = this.field(w, x, y); return [lerp(rx, X + w.fx * f, w.mix), lerp(ry, Y + w.fy * f, w.mix)] }
    if (w.st === 'held' || w.st === 'back') { const f = this.field(w, x, y); if (f > 0) { const h = w.hist, lag = w.st === 'back' ? Math.min(7, dist(x - w.px, y - w.py) / 34 | 0) * 2 : 0; X += h[lag] * f; Y += h[lag + 1] * f } }
    else if (w.lift > .01) { const d = 1 - smooth(4, 74, dist(x - w.qx, y - w.qy)); X -= 7 * d * w.lift; Y -= 12 * d * w.lift }
    return [X, Y]
  }
  field(w, x, y) { return 1 - smooth(w.R, w.R + w.Z, dist(x - w.px, y - w.py)) }
  step(dt, hand, sound) {
    if (sound) this.sound = sound; if (!(dt > 0)) return; this.idle = 0; this.t += dt; if (this.over && this.t < .6 && !this.told) this.rev = this.t * 2.2 * this.L.length; else if (this.over && !this.told) this.rev = Infinity; if (hand && this.held && this.byHand) this.drag(hand.pinch.x, hand.pinch.y); if (this.held && this.t - this.touch > .2) this.res = this.drop()   // whoever stops asking has let go
    if (this.held) { const [x, y] = this.want, k = Math.min(1, dt * 14); this.hv[0] += ((x - this.last[0]) / dt - this.hv[0]) * k; this.hv[1] += ((y - this.last[1]) / dt - this.hv[1]) * k; this.last = [x, y] }
    const n = Math.max(1, Math.ceil(dt / .009)); for (let i = 0; i < n; i++) for (const w of this.W) this.move(w, dt / n)
    if (this.closing) { const C = this.closing; C.t += dt; const p = clamp(C.t / .27), q = p * p * (.4 + .6 * p); for (const m of C.M) { m.w.sx = lerp(m.a[0], m.b[0], q); m.w.sy = lerp(m.a[1], m.b[1], q) }
      if (p >= 1 && !C.done) { C.done = true; for (const m of C.M) { m.w.lx = m.lx; m.w.ly = m.ly; const d = m.b[0] - m.a[0]; if (dist(d, m.b[1] - m.a[1]) > 3) { m.w.bump = 0; m.w.dir = Math.sign(-d) || 0 } } if (C.M.length) this.say('drop', .3, C.M[0].w) } if (C.t > .55) this.closing = null }
    // the loose corner: the word that comes off shows it by itself
    const w = this.find(); if (w && !w.rigid && !this.over && this.takes(w)) { const u = (this.t - 1.3) % 3.3; w.lift = w.st === 'rest' && this.t > 1.3 ? smooth(0, .35, u) * (1 - smooth(.75, 1, u)) * (1 + .25 * Math.sin(u * 34)) : 0; const l = w.L.at(-1); w.qx = l.x + l.bw * .6; w.qy = l.y + l.bh * .55 }
    for (const b of this.bits) { if (b.stub) { b.t += dt / .13; continue } b.vy += 900 * dt; b.vx *= 1 - dt * 1.6; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt } this.bits = this.bits.filter(b => b.stub ? b.t < 1 : b.y < Math.min(this.floor, 940)); if (this.falls) this.rain(dt)
  }
  move(w, dt) {
    if (w.bump < 9) w.bump += dt
    if (w.st === 'held') {
      const x = this.want[0] - w.sx - w.px, y = this.want[1] - w.sy - w.py, d = dist(x, y) || 1, good = !this.word || w.key === this.word, lim = clamp(w.h * 1.15, 66, 146); let f, S
      if (good) { w.creep += clamp(d / lim - .3) * dt * .5; S = d / lim + w.creep; f = lerp(.66, .92, clamp(S)); w.R = Math.pow(clamp(S), 2.8) * w.far * 1.5; w.Z = 46 + w.far * .6 } else { S = 0; f = BAND * (1 - Math.exp(-d / BAND)) / d; w.R = 8; w.Z = Math.min(230, w.far + 60) }
      const k = 1 - Math.exp(-dt * 38); w.dx += (x * f - w.dx) * k; w.dy += (y * f - w.dy) * k; this.trail(w); if (d > 12) this.hit = this.t
      if (good) { for (const l of w.L) for (const g of l.glue) if (!g.torn && this.field(w, g.x, g.y) * dist(w.dx, w.dy) > g.brk * clamp(w.h / 110, .5, 1)) { this.snap(g, w, l); this.say('snap', .16, w, .05) } if (S >= 1) this.tear(w) }
      else if (d > 215) { this.held = null; this.res = 'back'; this.release(w) }                                                    // it slips out of the fingers
    } else if (w.st === 'back') { w.vx += (-SPRING * SPRING * w.dx - 2 * DAMP * SPRING * w.vx) * dt; w.vy += (-SPRING * SPRING * w.dy - 2 * DAMP * SPRING * w.vy) * dt; w.dx += w.vx * dt; w.dy += w.vy * dt; this.trail(w); if (dist(w.dx, w.dy) < .5 && dist(w.vx, w.vy) < 16) { w.st = 'rest'; w.dx = w.dy = w.vx = w.vy = 0; w.hist.fill(0) } }
    if (!w.rigid) return; w.mv += (-900 * w.mix - 15 * w.mv) * dt; w.mix += w.mv * dt
    if (w.st === 'loose') { // hangs from two fingers and swings
      const c = Math.cos(w.th), s = Math.sin(w.th), u = w.cx - w.px, v = w.cy - w.py, lx = u * c - v * s, ly = u * s + v * c, I = lx * lx + ly * ly + w.w * w.w / 12, ax = (this.hv[0] - (w.hx || 0)) / Math.max(dt, .004); w.hx = lerp(w.hx || 0, this.hv[0], .2)
      w.om += ((lx * 1500 + ly * clamp(ax, -4000, 4000) * .25) / I - w.om * 2.6) * dt; w.th += w.om * dt; const k = 1 - Math.exp(-dt * 34), X = this.want[0] + lx, Y = this.want[1] + ly; w.dx += (X - w.cx - w.dx) * k; w.dy += (Y - w.cy - w.dy) * k; this.hit = this.t
    } else if (w.st === 'fall') { // paper falls, but it does not fall straight
      w.vy = Math.min(1250, w.vy + 1650 * dt); w.vx += Math.sin(this.t * 6.5 + w.cx) * 420 * dt; w.vx *= 1 - .9 * dt; w.om += (Math.cos(this.t * 6.5 + w.cx) * 5 - w.om * 1.1) * dt; w.dx += w.vx * dt; w.dy += w.vy * dt; w.th += w.om * dt
      const hh = (Math.abs(Math.cos(w.th)) * w.h + Math.abs(Math.sin(w.th)) * w.w) / 2, hw = (Math.abs(Math.cos(w.th)) * w.w + Math.abs(Math.sin(w.th)) * w.h) / 2, X = w.cx + w.dx; if (!this.over && X < L0 + hw) { w.dx += L0 + hw - X; w.vx = Math.abs(w.vx) * .3 } else if (!this.over && X > R0 - hw) { w.dx -= X - R0 + hw; w.vx = -Math.abs(w.vx) * .3 }
      const flat = Math.round(w.th / Math.PI) * Math.PI; if (w.cy + w.dy > this.floor - hh) { w.dy = this.floor - hh - w.cy; if (w.vy > 260) this.say('drop', clamp(w.vy / 1900, .1, .55), w, .08); w.vy = w.vy > 110 ? -w.vy * .24 : 0; w.vx *= .7; w.om = w.om * .5 + (flat - w.th) * 5; if (Math.abs(flat - w.th) < .02 && !w.vy) { w.th = flat; w.st = 'down' } } if (w.cy + w.dy > 1000 + hh) { w.st = 'gone'; this.say('drop', .3, w) }
    }
  }
  trail(w) { const h = w.hist; h.copyWithin(2, 0, 30); h[0] = w.dx; h[1] = w.dy }
  // every letter for itself
  rain(dt) {
    const F = this.falls; F.t += dt; let all = true, n = 0; for (const l of F.L) {
      const t0 = n++ * F.every + (n === F.L.length ? F.last : 0), t = F.t - t0; if (l.free === 2) continue; all = false
      if (l.free === 0) { l.shake = clamp(t / F.shake + (n === F.L.length && F.last ? clamp(F.t / t0) * .55 : 0)); if (t < F.shake) continue; l.free = 1; l.shake = 0; const p = this.put(l.w, l.x, l.y, l.k); l.dx = p[0] - l.x; l.dy = p[1] - l.y; l.vx = (hash(l.i + 5) - .5) * 90; l.vy = 20; l.vr = (hash(l.i + 8) - .5) * 5; this.hit = this.t; this.sound?.event('letterfall', { gain: .4, pan: clamp((l.x - 600) / 700, -1, 1) }) }
      l.vy = Math.min(1500, l.vy + 1700 * dt); l.dx += l.vx * dt; l.dy += l.vy * dt; l.rot += l.vr * dt; if (l.y + l.dy > 1050) { l.free = 2; continue }
      const hh = (Math.abs(Math.cos(l.rot)) * l.bh + Math.abs(Math.sin(l.rot)) * l.bw) / 2; if (l.y + l.dy > this.ground - hh) { l.dy = this.ground - hh - l.y; if (l.vy > 300 && this.t - (this._ld ?? -9) > .05) { this._ld = this.t; this.sound?.event('drop', { gain: clamp(l.vy / 4200, .05, .3), pan: clamp((l.x - 600) / 700, -1, 1) }) } l.vy = l.vy > 120 ? -l.vy * .26 : 0; l.vx *= .7; l.rest = (l.rest || 0) + dt; const flat = Math.round(l.rot / (Math.PI / 2)) * Math.PI / 2; l.vr = l.vr * .5 + (flat - l.rot) * 6; if (!l.vy && Math.abs(flat - l.rot) < .03 && Math.abs(l.vx) < 9) { l.rot = flat; l.free = 2 } }
      if (!this.over) for (const m of F.L) { if (m === l || m.free === 0) continue; const x = l.x + l.dx - m.x - m.dx, y = l.y + l.dy - m.y - m.dy, r = (l.r + m.r) * .8, d = dist(x, y) || 1; if (d < r) { const q = (r - d) * .5; l.dx += x / d * q; l.dy += Math.min(0, y / d * q); l.vx += x / d * 30; if (y < 0 && l.vy > 0) { l.vy *= .3; l.vr *= .8; l.rest = (l.rest || 0) + dt } } }
      if (!this.over) l.dx = clamp(l.dx, L0 + l.r - l.x, R0 - l.r - l.x); if (l.rest > .55) l.free = 2
    }
    if (all) this.fell = true
  }
  // ---- painting
  outline(w, still, only) {
    const p = new Path2D(); for (const l of w.L) { if (only !== undefined && l !== only) continue; for (const c of l.P) { for (let i = 0; i < c.length; i += 2) { let x = c[i], y = c[i + 1]; if (!still) [x, y] = this.put(w, x, y, l.k); i ? p.lineTo(x, y) : p.moveTo(x, y) } p.closePath() } } return p
  }
  ink1(g, p, sw, rim) { g.lineJoin = 'miter'; g.miterLimit = 3; if (rim) { g.strokeStyle = this.edge; g.lineWidth = sw + rim; g.stroke(p) } g.fillStyle = g.strokeStyle = this.ink; g.fill(p); if (sw) { g.lineWidth = sw; g.stroke(p) } }
  letter(g, l, rim) { // one letter that is trembling, falling, lying, or just being pressed on
    if (l.free === 3) return; const q = l.i - this.rev; if (q >= 0) return; const k = q > -1 && this.rev < this.L.length + 1 ? 1 - clamp(-q) : 0, s = l.shake || 0; g.save()
    if (l.free) { g.translate(l.x + l.dx, l.y + l.dy); g.rotate(l.rot) } else { const [x, y] = this.put(l.w, l.x, l.y, l.k), T = this.t * 60; g.translate(x + Math.sin(T * .9 + l.i) * 2.6 * s, y + Math.sin(T * 1.13 + l.i * 2) * 2 * s); g.rotate(Math.sin(T * .7 + l.i * 3) * .05 * s); g.scale(1 + k * .38, 1 + k * .38) }
    g.translate(-l.x, -l.y); l.path ||= this.outline(l.w, true, l); this.ink1(g, l.path, l.sw, rim); g.restore()
  }
  draw(g) {
    if (this.falls && !this.fell && ++this.idle > 2) { const now = performance.now() / 1000; if (this.clock) { const i = this.idle; this.step(clamp(now - this.clock, 0, .05)); this.idle = i } this.clock = now } else this.clock = 0   // letters that fall need no one to count the time for them
    const rim = this.over ? 7 : 0; g.save(); if (!this.over) g.drawImage(this.plate, 0, 0, FW, FH)
    if (this.falls || this.rev < this.L.length + 1) { for (const l of this.L) if (!l.w.rigid) this.letter(g, l, l.free ? Math.max(rim, 6) : rim) }
    else for (const w of this.W) { if (w.rigid || w.st === 'held' || w.st === 'back') continue; const still = !(w.lift > .01) && w.bump >= .7; if (still) { g.save(); g.translate(w.sx, w.sy); this.ink1(g, w.path, w.L[0].sw, rim); g.restore() } else this.ink1(g, this.outline(w), w.L[0].sw, rim) }
    if (!this.falls && !this.over && this.t > 0 && this.t < .42 && this.rev === Infinity) this.wipe(g)
    if (!this.over) for (const w of this.W) if (w.rigid && this.closing?.gone === w) { g.fillStyle = '#3c3c3c'; const k = 1 - clamp(this.closing.t / .2); for (const l of w.L) for (const q of l.glue) { g.beginPath(); g.ellipse(q.x + w.sx, q.y + w.sy, 5.5 * k, 3 * k, q.brk, 0, TAU); g.fill() } }   // dried glue
    for (const w of this.W) if (w.st === 'held' || w.st === 'back') this.threads(g, w)
    for (const w of this.W) if (w.st !== 'gone' && (w.rigid || w.st === 'held' || w.st === 'back')) this.ink1(g, this.outline(w), w.L[0].sw, 9)
    g.fillStyle = this.ink; g.strokeStyle = this.over ? this.ink : '#d6d6d6'; for (const b of this.bits) { if (b.stub) { const k = 1 - b.t; g.lineWidth = 2.4 * k; g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x + b.u * .34 * k, b.y + b.v * .34 * k + 9 * b.t); g.stroke(); continue } const c = Math.cos(b.r) * b.s, s = Math.sin(b.r) * b.s; g.beginPath(); g.moveTo(b.x + c, b.y + s); g.lineTo(b.x - s * .8, b.y + c * .8); g.lineTo(b.x - c * .7 + s * .4, b.y - s * .7 - c * .4); g.fill() }
    g.restore()
  }
  threads(g, w) { // the longer, the thinner
    g.fillStyle = this.over ? this.ink : '#d6d6d6'; for (const l of w.L) for (const q of l.glue) { if (q.torn) continue; const [x, y] = this.put(w, q.x, q.y, l.k), X = q.x + w.sx, Y = q.y + w.sy, u = x - X, v = y - Y, d = dist(u, v); if (d < 5) continue; const a = clamp(5 - d * .028, 1.5, 5), m = a * clamp(1 - d / 95, .24, 1), nx = -v / d, ny = u / d, cx = (x + X) / 2, cy = (y + Y) / 2; g.beginPath(); g.moveTo(X + nx * a, Y + ny * a); g.quadraticCurveTo(cx + nx * m, cy + ny * m, x + nx * a, y + ny * a); g.lineTo(x - nx * a, y - ny * a); g.quadraticCurveTo(cx - nx * m, cy - ny * m, X - nx * a, Y - ny * a); g.fill() }
  }
  wipe(g) { // black paper is pulled off the letters, one after the other, as on every other card
    const [B, A] = this.slant, n = this.L.length; g.save(); g.fillStyle = '#000'; g.translate(this.mx + 600, this.my + 450); g.transform(1, B, A, 1, 0, 0); g.translate(-600, -450)
    for (const w of this.W) { let i = this.L.indexOf(w.L[0]); for (const l of w.L) { const p = clamp((this.t - i++ / n * .3) / .1); if (p >= 1) continue; const [B2, A2] = [B, A], q = 1 - A2 * B2, u = l.x - this.mx - 600, v = l.y - this.my - 450, x = 600 + (u - A2 * v) / q - l.bw / 2, y = 450 + (v - B2 * u) / q + l.bh / 2, a = x - 7 + (l.bw + 14) * p, b = x + l.bw + 22, s = l.bh * .22; g.beginPath(); g.moveTo(a + (p > 0 ? s : 0), y - l.bh * 1.12); g.lineTo(b, y - l.bh * 1.12); g.lineTo(b, y + l.bh * .3 + 22); g.lineTo(a - (p > 0 ? s : 0), y + l.bh * .3 + 22); g.fill() } } g.restore()
  }
}
