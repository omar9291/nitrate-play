// The letters on the angry cards are only paper. What the hand touches becomes real, and real letters fall down.
import { FW, FH, clamp, hash } from './const.js'
import { drawCard } from './titles.js'

const L0 = 86, R0 = FW - 86, T0 = 84, FLOOR = 818, G = 1900
export class LooseCard {
  constructor(card) {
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
