// The black paper he hangs up when he does not want to look, and the holes the player cuts into it.
// A layer of the world (world.layers, z 'front', film coordinates). The sheet is also a grid of cells: 0 paper, 1 open, 2 cut.
// Whatever no longer hangs on the upper edge falls down. So every drawing in the air works: loops, eights, scribbles, tiny rings, rings around everything, cuts from edge to edge.
import { FW, FH, clamp, lerp, smooth, damp, hash, rnd, TAU } from './const.js'

const C = 2.5, GW = FW / C, GH = FH / C, N = GW * GH, K = 1.2, FLOOR = 761, HEAL = 5
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.ceil(w)), height: Math.max(1, Math.ceil(h)) })
const cell = (x, y) => clamp(Math.floor(y / C), 0, GH - 1) * GW + clamp(Math.floor(x / C), 0, GW - 1)
const line = P => { const p = new Path2D(); P.forEach((q, i) => i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])); p.closePath(); return p }
let glowC = null, bumpC = null
const glow = () => { if (glowC) return glowC; glowC = canvas(128, 128); const g = glowC.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [a, b] of [[0, 1], [.12, .72], [.3, .3], [.6, .07], [1, 0]]) q.addColorStop(a, `rgba(255,255,255,${b})`); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return glowC }
// somebody leans against the paper from behind: a soft hill with creases, light from above on the left
const bump = () => {
  if (bumpC) return bumpC; const n = 160, H = new Float32Array(n * n); bumpC = canvas(n, n); const g = bumpC.getContext('2d'), I = g.createImageData(n, n), D = I.data
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = (x - n / 2) / (n / 2), v = (y - n / 2) / (n / 2), a = Math.atan2(v, u), r = Math.hypot(u, v) * (1 + .1 * Math.sin(a * 3 + 1) + .06 * Math.sin(a * 5)); H[y * n + x] = smooth(.92, .12, r) + .1 * smooth(1, .5, r) * smooth(.12, .5, r) * Math.pow(Math.abs(Math.cos(a * 3.5 + .6 + r * 1.4)), 9) }
  for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) { const s = ((H[y * n + x + 1] - H[y * n + x - 1]) * .6 + (H[(y + 1) * n + x] - H[(y - 1) * n + x]) * .8) * 13, i = (y * n + x) * 4; D[i] = D[i + 1] = D[i + 2] = s > 0 ? 255 : 0; D[i + 3] = clamp(Math.abs(s) * (s > 0 ? .5 : 1.5)) * 255 }
  g.putImageData(I, 0, 0); return bumpC
}

// a sheet of black paper: not quite black, with fibres, clouds, two old folds and three nails
let sheetC = null
function sheet() {
  if (sheetC) return sheetC; const c = sheetC = canvas(FW * K, FH * K), g = c.getContext('2d'), R = rnd(77); g.scale(K, K); g.fillStyle = '#1b1a18'; g.fillRect(0, 0, FW, FH); g.lineCap = 'round'
  let q = g.createRadialGradient(600, 420, 40, 600, 420, 800); q.addColorStop(0, 'rgba(255,255,255,.085)'); q.addColorStop(.5, 'rgba(255,255,255,.035)'); q.addColorStop(1, 'rgba(0,0,0,.12)'); g.fillStyle = q; g.fillRect(0, 0, FW, FH)
  for (let i = 0; i < 230; i++) { const x = R() * FW, y = R() * FH, r = 24 + R() * R() * 190, k = R() < .55 ? '255,255,255' : '0,0,0'; q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${k},${.018 + R() * .03})`); q.addColorStop(1, `rgba(${k},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2) }
  for (let i = 0; i < 2600; i++) { const x = R() * FW, y = R() * FH, a = R() * TAU, l = 8 + R() * R() * 120, b = a + (R() - .5) * 1.6, lit = R() < .68; g.strokeStyle = lit ? `rgba(255,250,240,${.03 + R() * R() * .2})` : `rgba(0,0,0,${.1 + R() * .22})`; g.lineWidth = .4 + R() * R() * 1.5; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * .5, y + Math.sin(a) * l * .5, x + (Math.cos(a) + Math.cos(b)) * l * .5, y + (Math.sin(a) + Math.sin(b)) * l * .5); g.stroke() }
  for (let i = 0; i < 1500; i++) { g.fillStyle = R() < .6 ? `rgba(255,255,255,${.03 + R() * .09})` : `rgba(0,0,0,${.12 + R() * .2})`; g.fillRect(R() * FW, R() * FH, .7 + R() * 1.3, .7 + R() * 1.3) }
  for (const [x0, y0, x1, y1] of [[612, 0, 604, FH], [0, 452, FW, 446]]) { const n = 60, w = x1 - x0 > 400; for (const [o, col, lw] of [[2.6, 'rgba(0,0,0,.3)', 5], [-1.4, 'rgba(255,255,255,.15)', 1.5], [-9, 'rgba(255,255,255,.028)', 17]]) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); for (let i = 0; i <= n; i++) { const u = i / n, j = (hash(i * 3 + (w ? 9 : 0)) - .5) * 1.8, x = lerp(x0, x1, u) + (w ? 0 : j + o), y = lerp(y0, y1, u) + (w ? j + o : 0); g[i ? 'lineTo' : 'moveTo'](x, y) } g.stroke() } }
  for (const [x, y] of [[52, 34], [606, 24], [1150, 36]]) { g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.arc(x + 2, y + 4, 8, 0, TAU); g.fill(); g.fillStyle = '#0b0b0a'; g.beginPath(); g.arc(x, y, 7, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,255,.42)'; g.lineWidth = 1.4; g.beginPath(); g.arc(x, y, 6, 3.4, 5.2); g.stroke() }
  return c
}

// the outline of a set of cells: walk along the cracks with the piece on the right hand, then let the scissors make small facets of it
function outline(g, W, H, ox, oy) {
  let i0 = 0; while (i0 < W * H && !g[i0]) i0++; if (i0 >= W * H) return null
  const at = (x, y) => x >= 0 && y >= 0 && x < W && y < H && g[y * W + x], sx = i0 % W, sy = i0 / W | 0; let x = sx, y = sy, d = 0; const P = []
  for (let n = 0; n < 40000; n++) {
    const dx = d === 0 ? 1 : d === 2 ? -1 : 0, dy = d === 1 ? 1 : d === 3 ? -1 : 0; P.push([x + dx * .5, y + dy * .5]); x += dx; y += dy
    const r = d === 0 ? at(x, y) : d === 1 ? at(x - 1, y) : d === 2 ? at(x - 1, y - 1) : at(x, y - 1), l = d === 0 ? at(x, y - 1) : d === 1 ? at(x, y) : d === 2 ? at(x - 1, y) : at(x - 1, y - 1)
    if (!r) d = (d + 1) & 3; else if (l) d = (d + 3) & 3; if (x === sx && y === sy && d === 0) break
  }
  let Q = P; for (let k = 0; k < 2; k++) { const n = Q.length, w = n > 24 ? [1, 2, 3, 2, 1] : [0, 1, 2, 1, 0], s = w[0] * 2 + w[1] * 2 + w[2]; Q = Q.map((_, i) => { let a = 0, b = 0; for (let j = -2; j <= 2; j++) { const q = Q[(i + j + n) % n]; a += q[0] * w[j + 2]; b += q[1] * w[j + 2] } return [a / s, b / s] }) }
  Q = Q.map(q => [(q[0] + ox) * C, (q[1] + oy) * C]); const keep = new Uint8Array(Q.length), far = (a, b) => { const A = Q[a], B = Q[b % Q.length], L = Math.hypot(B[0] - A[0], B[1] - A[1]); let m = -1, md = .85; for (let i = a + 1; i < b; i++) { const q = Q[i], e = L > .01 ? Math.abs((B[0] - A[0]) * (A[1] - q[1]) - (A[0] - q[0]) * (B[1] - A[1])) / L : Math.hypot(q[0] - A[0], q[1] - A[1]); if (e > md) { md = e; m = i } } if (m > 0) { keep[m] = 1; far(a, m); far(m, b) } }
  const h = Q.length >> 1; keep[0] = keep[h] = 1; far(0, h); far(h, Q.length); return Q.filter((_, i) => keep[i])
}
// the largest circle in a set of cells: there is room for a face
function room(g, W, H) {
  const D = new Float32Array(W * H); let b = 0, bi = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; D[i] = !g[i] || !x || !y || x === W - 1 || y === H - 1 ? 0 : Math.min(D[i - 1] + 1, D[i - W] + 1, D[i - W - 1] + 1.414, D[i - W + 1] + 1.414) }
  for (let y = H - 2; y > 0; y--) for (let x = W - 2; x > 0; x--) { const i = y * W + x; if (!g[i]) continue; const v = D[i] = Math.min(D[i], D[i + 1] + 1, D[i + W] + 1, D[i + W + 1] + 1.414, D[i + W - 1] + 1.414); if (v > b) { b = v; bi = i } }
  return { x: bi % W, y: bi / W | 0, r: b }
}

export class BlackPaper {
  constructor(w, d = null) {
    this.w = w; this.d = d; this.z = 'front'; this.live = false; this.holes = []; this.on = { hole: null, patch: null, tap: null }; this.t = 0; this.id = 0; this.R = rnd(5)
    this.m = new Uint8Array(N); this.L = new Uint16Array(N); this.Q = new Int32Array(N); this.S = []; this.pieces = []; this.sheets = []; this.pricks = []; this.bumps = []; this.stars = []; this.over = []; this.lamp = null; this.other = null; this.zoom = null; this.fresh = null
    this.sharp = false; this.low = false; this.free = 0; this.lastOpen = -9; this.lastCut = -99; this.armT = 0; this.A = this._cutter(true); this.B = this._cutter(false); this.goal = null; this.spot = { x: 600, y: 450, k: 0 }
    this.P = canvas(FW * K, FH * K); this.g = this.P.getContext('2d'); this.g.drawImage(sheet(), 0, 0); this.g.lineJoin = this.g.lineCap = 'round'; glow(); bump()
  }
  _cutter(mine) { return { mine, cur: null, was: false, wait: 0, t: 0, x0: 0, y0: 0, far: 0, v: 0, still: 0, sx: 0, sy: 0, seen: 0, gone: 9, fx: 0, fy: 0, snips: 0 } }
  get by() { const d = this.d; return d?.by === 'real' ? 'real' : d?.touch ? 'touch' : 'mouse' }
  get cutting() { return !!this.A.cur }
  _event(n, o) { this.w.sound?.event?.(n, o) }
  _pan(x) { return clamp((x - 600) / 700, -1, 1) }

  // ------------------------------------------------------------------ the scissors
  // every step: is somebody cutting here? Mouse and finger: while the button is down. Camera: two fingers, seen a moment and moving
  snip(H, dt) {
    const k = this.A, d = this.d, by = this.by; let on, x = H.cut?.x ?? H.tip.x, y = H.cut?.y ?? H.tip.y; const here = this.sharp && H.pose === 'scissors' && H.present > .62
    this.spot.k = damp(this.spot.k, here ? 1 : 0, 9, dt)
    if (by === 'real') {
      const R = d.real2?.() || {}; if (Math.hypot(x - H.tip.x, y - H.tip.y) > 150 * (H.scale || 1)) { x = H.tip.x; y = H.tip.y } this.armT += here ? dt : 0
      const want = H._want, two = R.two ?? want === 'rabbit', ok = here && (two || this.armT > 8 && (want === 'point' || want === 'wolf') || this.armT > 20)
      k.fx = k.seen || k.cur ? damp(k.fx, x, 16, dt) : x; k.fy = k.seen || k.cur ? damp(k.fy, y, 16, dt) : y; x = k.fx; y = k.fy
      if (ok) { if (!k.seen) { k.x0 = x; k.y0 = y } k.seen += dt; k.gone = 0 } else { k.gone += dt; if (k.gone > .35 || !here) k.seen = 0 }
      on = !!k.seen && (k.cur || k.seen > .11 && Math.hypot(x - k.x0, y - k.y0) > 40); if (on && !k.cur) { this._start(k, k.x0, k.y0) }
      if ((R.snips || 0) > k.snips) { k.snips = R.snips; this.on.tap?.({ x, y }) }
    } else {
      const g = here && !!H._gripT, T = H._t || { x, y }, arrived = Math.hypot(T.x - x, T.y - y) < 30
      if (g && !k.was) { k.wait = 0; k.t = 0; k.far = 0; k.down = true; k.x0 = T.x; k.y0 = T.y; k.pre = []; k.direct = false } if (g) { if (!k.cur && k.pre.length < 240) k.pre.push([T.x, T.y]); k.t += dt; k.far = Math.max(k.far, Math.hypot(T.x - k.x0, T.y - k.y0)) }
      on = g && (k.cur || arrived || (k.wait += dt) > .3) && k.far > 7
      // a finger that lands far away: the scissors are still on their way. Until they are there the cut follows the finger, else it would run straight across the picture
      if (on && !k.cur) { this._start(k, k.x0, k.y0); if (k.wait > 0) { for (const [a, b] of k.pre) this._add(k, a, b); k.lx = T.x; k.ly = T.y; k.direct = true } }
      if (!on) k.direct = false; else if (k.direct) { if (Math.hypot(T.x - x, T.y - y) < 12) k.direct = false; else { x = T.x; y = T.y } }
      if (!g && k.was && k.down && k.far <= 14 && k.t < .6 && here) { this._stop(k, false); this.on.tap?.({ x: k.x0, y: k.y0 }) } k.was = g
    }
    this.spot.x = x; this.spot.y = y; this._go(k, x, y, on, dt)
  }
  _start(k, x, y) { k.cur = { P: [], len: 0, end: null, near: 1e9 }; this.S.push(k.cur); k.still = 0; k.sx = x; k.sy = y; k.v = 0; k.lx = x; k.ly = y; this._add(k, x, y) }
  _go(k, x, y, on, dt) {
    if (!on) { if (k.cur) this._stop(k); if (k.mine) this.goal = null; return } if (!k.cur) this._start(k, x, y)
    k.v = damp(k.v, Math.hypot(x - k.lx, y - k.ly) / dt, 14, dt); k.lx = x; k.ly = y; this._add(k, x, y); this._close(k)
    if (Math.hypot(x - k.sx, y - k.sy) > 8) { k.sx = x; k.sy = y; k.still = 0 } else if ((k.still += dt) > .6) { k.still = -1e9; this._shut(k) }
  }
  _add(k, x, y) {
    const s = k.cur, p = s.P[s.P.length - 1]; x = clamp(x, 2, FW - 2); y = clamp(y, 2, FH - 2); if (!p) { s.P.push({ x, y, l: 0 }); this._stamp(x, y, x, y); return }
    const D = Math.hypot(x - p.x, y - p.y); if (D < 5) return; const fast = k.v > 900, n = Math.ceil(D / 13); if (fast && this.t - (this.tearT ?? -9) > .8) { this.tearT = this.t; this._event('tear', { gain: .5, pan: this._pan(x) }) }
    let a = p; for (let i = 1; i <= n; i++) { const u = i / n, j = fast && i < n ? (i & 1 ? 1 : -1) * (3 + this.R() * 5) : 0, q = { x: clamp(lerp(p.x, x, u) - (y - p.y) / D * j, 2, FW - 2), y: clamp(lerp(p.y, y, u) + (x - p.x) / D * j, 2, FH - 2), l: p.l + D * u }; s.P.push(q); this._stamp(a.x, a.y, q.x, q.y); a = q }
    s.len = p.l + D; this.dirty = true; this.lastCut = this.t
  }
  _stamp(x0, y0, x1, y1, v = 2) {                              // three cells wide, so that nothing leaks through a diagonal
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / C * 1.4)), m = this.m; for (let i = 0; i <= n; i++) { const X = Math.floor(lerp(x0, x1, i / n) / C), Y = Math.floor(lerp(y0, y1, i / n) / C); for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const u = X + a, w = Y + b; if (u >= 0 && w >= 0 && u < GW && w < GH && m[w * GW + u] !== 1) m[w * GW + u] = v } }
  }
  // the ring wants to close. It does so where it is nearest, a little earlier than the hand thinks
  _close(k) {
    const s = k.cur, h = s.P[s.P.length - 1], d = this.d, by = this.by, ease = d?.ease || 1, R = (k.mine ? by === 'real' ? 90 : by === 'touch' ? 70 : 45 : 24) * ease; let best = null, bd = 1e9
    for (const q of this.S) { const own = q === s, L = q.P.length; if (!own && (q.join === s || s.join === q || s.len < 120)) continue; for (let i = 0; i < L; i++) { const p = q.P[i]; if (p.off || own && s.len - p.l < 260 || !own && i && i < L - 1) continue; const D = Math.hypot(p.x - h.x, p.y - h.y); if (D < bd) { bd = D; best = { p, q } } } }
    const a = s.P[0]; if (k.mine) { const D = Math.hypot(a.x - h.x, a.y - h.y), was = this.goal; this.goal = !a.off && s.len > 260 && D < 160 ? { x: a.x, y: a.y, d: D, k: Math.min(1, (was?.k || 0) + .08) } : null; if (this.goal && this.t - (this.toneT ?? -9) > .16 && D < (this.toneD ?? 1e9) - 4) { this.toneT = this.t; this.toneD = D; this._event('calm', { pitch: 1 + clamp(1 - D / 160), gain: .7 }) } if (!this.goal) this.toneD = 1e9 }
    if (best && bd < R) { if (bd > s.near + 1.5 || bd < 11) { const { p, q } = best; s.near = 1e9; if (q !== s) { s.join = q } this._to(k, p.x, p.y); return } s.near = Math.min(s.near, bd) } else s.near = 1e9
    // a door: up, over and down again. The floor is the fourth side
    const up = this.low ? d?.finger || 0 : 0; if (a.y + up > 690 && !a.off && h.y + up > FLOOR - 8 && Math.abs(h.x - a.x) > 46 && s.len > 300) this._sole(k); else if (h.y > FLOOR - 8 && s.len > 90) this._side(k)
    if (this.dirty && this.t - (this.checkT ?? -1) > .07) this._check(k)
  }
  _to(k, x, y) { const s = k.cur, h = s.P[s.P.length - 1], D = Math.hypot(x - h.x, y - h.y); if (D > 1) { s.len += D; s.P.push({ x, y, l: s.len }); this._stamp(h.x, h.y, x, y) } this._check(k) }
  _sole(k) { const s = k.cur, h = s.P[s.P.length - 1], a = s.P[0]; this._stamp(h.x, h.y, h.x, FLOOR); this._stamp(h.x, FLOOR, a.x, FLOOR); this._stamp(a.x, FLOOR, a.x, a.y); this._check(k) }
  // a door that gets wider: from its open edge down to the floor. The floor closes it, as with a whole door
  _side(k) {
    const s = k.cur, m = this.m, h = s.P[s.P.length - 1], hole = (x, y) => m[clamp(Math.floor(y / C), 0, GH - 1) * GW + clamp(Math.floor(x / C), 0, GW - 1)] === 1; if (s.sided || !s.P.some(p => [[0, 0], [9, 0], [-9, 0], [0, 9], [0, -9]].some(([a, b]) => hole(p.x + a, p.y + b)))) return false
    for (let q = 6; q < 460; q += C) for (const e of [-1, 1]) { const x = h.x + e * q; if (x < 0 || x > FW || !hole(x, FLOOR - 9)) continue; s.sided = true; this._stamp(h.x, h.y, h.x, FLOOR); this._stamp(h.x, FLOOR, x, FLOOR); this._check(k); return true } return false
  }
  _shut(k) {                                                   // the hand rests or lets go: is this nearly a ring?
    const s = k.cur; if (!s || s.P.length < 3) return; const h = s.P[s.P.length - 1], a = s.P[0], ease = this.d?.ease || 1, gap = Math.hypot(h.x - a.x, h.y - a.y), low = this.low ? 610 : 690
    if (h.y > low && s.len > 90 && this._side(k)) return
    if (!a.off && a.y > low && h.y > low && Math.abs(h.x - a.x) > 46 && s.len > gap * 1.7 && s.len > 260) return this._sole(k)
    if (a.off) return; if (s.len > 56 && gap < s.len * Math.min(.6, .35 * ease * (this.by === 'mouse' ? 1 : 1.15))) this._to(k, a.x, a.y)
  }
  _stop(k, shut = true) { const s = k.cur; if (!s) return; if (shut) this._shut(k); const c = k.cur; k.cur = null; if (c) c.end = this.t; if (k.mine) this.goal = null }

  // ------------------------------------------------------------------ what still hangs together
  _check(k) {
    this.checkT = this.t; this.dirty = false; const m = this.m, L = this.L, Q = this.Q, A = []; L.fill(0); let id = 0
    for (let i = 0; i < N; i++) {
      if (m[i] || L[i]) continue; id++; let a = 0, b = 0; Q[b++] = i; L[i] = id; const c = { id, n: 0, top: 0, x0: GW, x1: 0, y0: GH, y1: 0 }
      while (a < b) { const j = Q[a++], x = j % GW, y = j / GW | 0; c.n++; if (y < 1) c.top++; if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y
        if (x && !m[j - 1] && !L[j - 1]) { L[j - 1] = id; Q[b++] = j - 1 } if (x < GW - 1 && !m[j + 1] && !L[j + 1]) { L[j + 1] = id; Q[b++] = j + 1 } if (y && !m[j - GW] && !L[j - GW]) { L[j - GW] = id; Q[b++] = j - GW } if (y < GH - 1 && !m[j + GW] && !L[j + GW]) { L[j + GW] = id; Q[b++] = j + GW } }
      A.push(c); if (id > 60000) break
    }
    let hangs = null; for (const c of A) if (c.top && (!hangs || c.n > hangs.n)) hangs = c; const F = A.filter(c => c !== hangs).sort((a, b) => b.n - a.n); if (!F.length) return null
    let first = null; for (const c of F) { if (c.n < 9) { this._crumb(c); continue } const h = this._hole(c, k, first); first ||= h }
    this._prune(); let o = 0; for (let i = 0; i < N; i++) if (m[i] === 1) o++; this.free = o / N
    if (first && k?.cur) { const s = k.cur, h = s.P[s.P.length - 1]; s.end = this.t; k.cur = { P: [{ x: h.x, y: h.y, l: 0 }], len: 0, end: null, near: 1e9 }; this.S.push(k.cur); if (k.mine) this.goal = null }   // the hand is still down: the next cut starts here
    if (first) this.on.hole?.(first); return first
  }
  _crumb(c) { const m = this.m, L = this.L, g = this.g; g.globalCompositeOperation = 'destination-out'; g.setTransform(K, 0, 0, K, 0, 0); g.fillStyle = '#000'; for (let y = c.y0; y <= c.y1; y++) for (let x = c.x0; x <= c.x1; x++) if (L[y * GW + x] === c.id) { m[y * GW + x] = 1; g.fillRect(x * C - .6, y * C - .6, C + 1.2, C + 1.2) } g.globalCompositeOperation = 'source-over' }
  _hole(c, k, first) {
    const m = this.m, L = this.L, ox = c.x0 - 2, oy = c.y0 - 2, W = c.x1 - c.x0 + 5, H = c.y1 - c.y0 + 5, g = new Uint8Array(W * H), out = new Uint8Array(W * H), at = (x, y) => (y + oy) * GW + x + ox, inside = (x, y) => x + ox >= 0 && y + oy >= 0 && x + ox < GW && y + oy < GH
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (inside(x, y) && L[at(x, y)] === c.id) for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (inside(x + a, y + b)) g[(y + b) * W + x + a] = 1   // up to the middle of the cut
    const st = [0]; out[0] = 1; while (st.length) { const i = st.pop(), x = i % W, y = i / W | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + a, v = y + b; if (u >= 0 && v >= 0 && u < W && v < H && !out[v * W + u] && !g[v * W + u]) { out[v * W + u] = 1; st.push(v * W + u) } } }
    for (let i = 0; i < W * H; i++) g[i] = out[i] ? 0 : 1; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g[y * W + x]) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { if (!inside(x + a, y + b)) continue; const i = at(x + a, y + b); if (g[y * W + x] && !a && !b || m[i] === 2) m[i] = 1 }
    const O = outline(g, W, H, ox, oy); if (!O || O.length < 3) return null; const r = room(g, W, H); let ar = 0, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, cx = 0, cy = 0
    O.forEach((p, i) => { p[0] = clamp(p[0], -4, FW + 4); p[1] = clamp(p[1], -4, FH + 4); if (p[0] < 8) p[0] = -4; if (p[1] < 8) p[1] = -4; if (p[0] > FW - 8) p[0] = FW + 4; if (p[1] > FH - 8) p[1] = FH + 4 })
    O.forEach((p, i) => { const q = O[(i + 1) % O.length], z = p[0] * q[1] - q[0] * p[1]; ar += z; cx += (p[0] + q[0]) * z; cy += (p[1] + q[1]) * z; x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]) }); ar /= 2; cx /= 6 * ar || 1; cy /= 6 * ar || 1
    const h = { id: ++this.id, path: line(O), poly: O, box: [x0, y0, x1, y1], cx, cy, area: Math.abs(ar), r: r.r * C, ix: (r.x + ox + .5) * C, iy: (r.y + oy + .5) * C, patched: false, gone: false, born: this.t, view: null, more: first || null, inner: [], small: c.n < 60 }
    for (const q of this.holes) if (!q.gone && !q.patched) { const x = Math.floor(q.ix / C) - ox, y = Math.floor(q.iy / C) - oy; if (x >= 0 && y >= 0 && x < W && y < H && g[y * W + x]) { q.gone = true; h.inner.push(q) } }
    { let P = null; for (const q of this.holes) if (q.patched && q.view && q.box[0] < x1 && q.box[2] > x0 && q.box[1] < y1 && q.box[3] > y0) { if (!P) { P = new Path2D(); P.rect(-9, -9, FW + 18, FH + 18); P.addPath(h.path) } (q.not ||= []).push(P) } }   // what is cut open again belongs to the new hole
    // the piece that falls: a copy of this part of the sheet, with a cut edge that catches the light
    const wait = clamp(this.lastOpen + (Math.abs(ar) > 9000 ? .5 : .09) - this.t, 0, 1.2); this.lastOpen = this.t + wait; const hold = .24 + wait, bx = Math.max(x0 - 3, -6), by = Math.max(y0 - 3, -6), bw = Math.min(x1 + 3, FW + 6) - bx, bh = Math.min(y1 + 3, FH + 6) - by, pc = canvas(bw * K, bh * K), p = pc.getContext('2d'); p.setTransform(K, 0, 0, K, -bx * K, -by * K); p.lineJoin = 'round'
    p.save(); p.clip(h.path); p.drawImage(this.P, 0, 0, FW, FH); p.fillStyle = 'rgba(255,255,255,.05)'; p.fillRect(bx, by, bw, bh); p.globalCompositeOperation = 'source-atop'; p.strokeStyle = 'rgba(255,255,255,.16)'; p.lineWidth = 9; p.stroke(h.path); p.strokeStyle = 'rgba(255,255,255,.62)'; p.lineWidth = 3; p.stroke(h.path); p.restore()
    const big = clamp(Math.max(bw, bh) / 620); h.at = this.t + hold; const hd = k?.cur?.P[k.cur.P.length - 1]; this.pieces.push({ c: pc, x: bx + bw / 2, y: by + bh / 2, w: bw, h: bh, t: 0, hold, big, ph: this.R() * TAU, dir: this.R() < .5 ? -1 : 1, hx: hd ? clamp(hd.x, x0, x1) : cx, hy: hd ? clamp(hd.y, y0, y1) : y0, told: false })
    const s = this.g; s.setTransform(K, 0, 0, K, 0, 0); s.globalCompositeOperation = 'destination-out'; s.strokeStyle = s.fillStyle = '#000'; s.lineWidth = 3.2; s.fill(h.path); s.stroke(h.path); s.globalCompositeOperation = 'source-atop'; for (const [lw, a] of [[90, .022], [54, .034], [28, .055], [13, .1], [6.5, .3], [4.6, .85]]) { s.strokeStyle = `rgba(255,252,244,${a})`; s.lineWidth = lw; s.stroke(h.path) } s.globalCompositeOperation = 'source-over'
    this.holes.push(h); return h
  }
  _prune() {                                                   // what is left of the lines once a piece has fallen
    const m = this.m; for (const s of this.S) for (const p of s.P) if (!p.off && m[cell(p.x, p.y)] === 1) p.off = true
    this.S = this.S.filter(s => s === this.A.cur || s === this.B.cur || s.P.some(p => !p.off)); this.pricks = this.pricks.filter(p => m[cell(p.x, p.y)] !== 1); this.stars = this.stars.filter(p => m[cell(p.x, p.y)] !== 1)
  }
  _reslit() { const m = this.m; for (let i = 0; i < N; i++) if (m[i] === 2) m[i] = 0; for (const s of this.S) for (let i = 0; i < s.P.length; i++) { const a = s.P[Math.max(0, i - 1)], b = s.P[i]; if (!b.off) a.off ? this._stamp(b.x, b.y, b.x, b.y) : this._stamp(a.x, a.y, b.x, b.y) } }

  // ------------------------------------------------------------------ cuts nobody has to draw
  _ring(P) { P.forEach((p, i) => { const q = P[(i + 1) % P.length]; this._stamp(p[0], p[1], q[0], q[1]) }); return this._check(null) }
  close(P) { return P?.length > 2 ? this._ring(P.map(p => Array.isArray(p) ? p : [p.x, p.y])) : null }
  circle(x, y, r, { tear = false } = {}) { const n = Math.max(10, Math.round(r / (tear ? 5 : 7))), a = this.R() * 9; if (tear) this._event('tear', { gain: .7, pan: this._pan(x) }); return this._ring(Array.from({ length: n }, (_, i) => { const t = i / n * TAU, q = r * (1 + (tear ? (i & 1 ? .07 : -.05) + (this.R() - .5) * .06 : Math.sin(t * 2 + a) * .035 + Math.sin(t * 3 + a * 2) * .02)); return [x + Math.cos(t) * q, y + Math.sin(t) * q] })) }
  door(x, w, h, { tear = false } = {}) { const a = w / 2, y = FLOOR - h, P = []; if (tear) this._event('tear', { gain: .8, pan: this._pan(x) }); const seg = (x0, y0, x1, y1) => { const D = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(D / 13)); for (let i = 0; i < n; i++) { const j = tear && i ? (i & 1 ? 1 : -1) * (2 + this.R() * 4) : 0; P.push([lerp(x0, x1, i / n) - (y1 - y0) / D * j, lerp(y0, y1, i / n) + (x1 - x0) / D * j]) } }; seg(x - a, FLOOR, x - a + 5, y + 5); seg(x - a + 5, y + 5, x + a - 3, y - 3); seg(x + a - 3, y - 3, x + a, FLOOR); P.push([x + a, FLOOR]); return this._ring(P) }
  prick(x, y) { this.pricks.push({ x, y, t: this.t }); this._event('prick', { gain: .8, pan: this._pan(x) }) }
  star(x, y, s = 1) { if (this.open(x, y)) return null; const q = { x, y, s, lit: 0, to: 0, t: this.t, a: this.R() * TAU }; this.stars.push(q); return q }
  bulge(x, y, r, secs = .5, k = 1) { const b = { x, y, r, k: 0, to: k, end: this.t + secs }; this.bumps.push(b); return b }

  open(x, y) { return x < 0 || y < 0 || x >= FW || y >= FH || this.m[cell(x, y)] === 1 }
  openness(a) { const f = this.w.toFilm(a.x, a.y), h = (a.h || 100) * this.w.cam.zoom; let n = 0; for (const u of [.12, .35, .6, .85]) if (this.open(f.x, f.y - h * u)) n++; return n / 4 }
  // the widest way through that reaches the floor
  doorway(top = 545) { const m = this.m, a = Math.ceil(top / C), b = Math.floor(742 / C); let run = 0, best = null; for (let x = 0; x <= GW; x++) { let ok = x < GW; for (let y = a; ok && y < b; y++) if (m[y * GW + x] !== 1) ok = false; if (ok) run++; else { if (run && (!best || run * C > best.w)) best = { x0: (x - run) * C, x1: x * C, w: run * C }; run = 0 } } if (!best || best.w < 30) return null; best.x = (best.x0 + best.x1) / 2; let y = a, X = Math.floor(best.x / C); while (y > 0 && m[(y - 1) * GW + X] === 1) y--; best.top = y * C; return best }

  // ------------------------------------------------------------------ patches
  // a torn piece of the same paper. It comes with `lead` (a function that says where the hand is) or slaps on by itself. crooked: one corner lets go again
  patch(h, { crooked = false, lead = null, grow = 1 } = {}) {
    if (typeof h === 'number') h = this.holes.find(q => q.id === h); if (!h) return null; const R = this.R, [x0, y0, x1, y1] = h.box, w = Math.max(90, x1 - x0 + 58 * grow), H = Math.max(84, y1 - y0 + 52 * grow), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, P = [], C4 = [[-w / 2, -H / 2 + R() * 9], [w / 2 - R() * 8, -H / 2 - R() * 6], [w / 2 + R() * 6, H / 2 - R() * 9], [-w / 2 + R() * 10, H / 2]]
    C4.forEach((a, i) => { const b = C4[(i + 1) % 4], D = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.round(D / 15)); for (let j = 0; j < n; j++) { const u = j / n, o = j ? (R() - .5) * 8 : 0; P.push([lerp(a[0], b[0], u) - (b[1] - a[1]) / D * o, lerp(a[1], b[1], u) + (b[0] - a[0]) / D * o]) } })
    const pad = 12, c = canvas((w + pad * 2) * K, (H + pad * 2) * K), g = c.getContext('2d'), path = line(P); g.setTransform(K, 0, 0, K, c.width / 2, c.height / 2); g.lineJoin = 'round'; g.save(); g.clip(path); const sx = R() * Math.max(0, FW - w), sy = R() * Math.max(0, FH - H); g.save(); g.scale(-1, 1); g.drawImage(sheet(), -sx - w / 2 - pad, -sy - H / 2 - pad, FW, FH); g.drawImage(sheet(), -sx - w / 2 - pad + FW, -sy - H / 2 - pad, FW, FH); g.restore(); g.fillStyle = 'rgba(255,250,240,.045)'; g.fillRect(-w, -H, w * 2, H * 2)
    for (let i = 0; i < 4; i++) { const a = C4[i], b = C4[(i + 1) % 4]; g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 13 + R() * 12; g.beginPath(); g.moveTo(a[0] * .86, a[1] * .84); g.quadraticCurveTo((a[0] + b[0]) * .4, (a[1] + b[1]) * .42, b[0] * .86, b[1] * .84); g.stroke() } g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 7; g.stroke(path); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2.2; g.stroke(path); g.restore()
    const q = { h, c, w, H, path, P, x: cx, y: cy, rot: (R() - .5) * .09, k: 1.3, t: 0, lead, crooked, slap: !lead, done: false, hang: 0, a: 0, va: 0 }; this.sheets.push(q); return q
  }
  press(q) { q.slap = true; q.lead = null }                    // the hand hits it onto the hole
  _stick(q) {
    const g = this.g, h = q.h; q.done = true; q.k = 1; this._event('patch', { gain: 1, pan: this._pan(q.x) }); this.w.shake = Math.max(this.w.shake || 0, .5); this.on.patch?.(h, q); if (q.crooked) { q.hang = .55; return }
    g.setTransform(K, 0, 0, K, 0, 0); g.save(); g.translate(q.x, q.y); g.rotate(q.rot); g.globalCompositeOperation = 'source-atop'; g.strokeStyle = 'rgba(0,0,0,.16)'; for (const lw of [22, 12, 6]) { g.lineWidth = lw; g.stroke(q.path) } g.globalCompositeOperation = 'source-over'; g.drawImage(q.c, -q.c.width / 2 / K, -q.c.height / 2 / K, q.c.width / K, q.c.height / K); g.restore()
    const cs = Math.cos(q.rot), sn = Math.sin(q.rot), T = q.P.map(p => [q.x + p[0] * cs - p[1] * sn, q.y + p[0] * sn + p[1] * cs]), m = this.m; for (let y = 0; y < GH; y++) { const Y = (y + .5) * C, X = []; for (let i = 0; i < T.length; i++) { const a = T[i], b = T[(i + 1) % T.length]; if (a[1] > Y !== b[1] > Y) X.push(a[0] + (Y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])) } X.sort((a, b) => a - b); for (let i = 0; i + 1 < X.length; i += 2) for (let x = Math.max(0, Math.ceil(X[i] / C - .5)); x < Math.min(GW, X[i + 1] / C - .5); x++) m[y * GW + x] = 0 }
    h.patched = true; for (const o of this.holes) if (!o.gone && !o.patched && m[cell(o.ix, o.iy)] === 0) o.patched = true; this.sheets = this.sheets.filter(o => o !== q); this._count()
  }
  _count() { let o = 0; for (let i = 0; i < N; i++) if (this.m[i] === 1) o++; this.free = o / N }
  // there is hardly any paper left: he hangs up a new sheet
  renew() { this._stop(this.A, false); this._stop(this.B, false); this.fresh = { t: 0 }; this._event('curtain', { gain: .5 }) }
  _renewed() { this.g.setTransform(1, 0, 0, 1, 0, 0); this.g.clearRect(0, 0, this.P.width, this.P.height); this.g.drawImage(sheet(), 0, 0); this.m.fill(0); this.S = []; this.pricks = []; this.stars = []; this.sheets = []; for (const h of this.holes) { h.patched = true; h.view = null } this.free = 0; this.fresh = null; this._event('patch', { gain: 1 }); this.w.shake = Math.max(this.w.shake || 0, .6) }
  // the picture goes through a hole: the paper grows past us and is gone
  through(x, y, secs = 2.2) { this.zoom = { x, y, t: 0, secs, k: 1, a: 1 } }
  lift(secs = 1.4) { this.zoom = { up: true, x: 600, y: 0, t: 0, secs, k: 1, a: 1 } }

  // ------------------------------------------------------------------ every step
  tick(dt, film) {
    if (!(dt > 0)) return; this.t += dt; const H = this.w.hand; if (film && !this.fresh && !this.zoom) this.snip(H, dt); else { if (this.A.cur) this._stop(this.A, false); this.A.was = false; this.A.down = false; this.goal = null }
    const o = film && this.other?.(); if (o) this._go(this.B, o.x, o.y, o.on, dt); else if (this.B.cur) this._stop(this.B)
    let healed = false; for (const s of this.S) if (s.end != null && this.t - s.end > HEAL) { s.eat = (s.eat || 0) + dt * 75; while (s.eat >= 1 && s.P.length) { s.eat--; s.P.pop(); s.P.shift(); healed = true } } this.S = this.S.filter(s => s.P.length); if (healed && this.t - (this.healT ?? -9) > .12) { this.healT = this.t; this._reslit() } else if (healed) this.healLate = true; else if (this.healLate) { this.healLate = false; this._reslit() }
    for (const p of this.pieces) { p.t += dt; if (!p.told && p.t > p.hold) { p.told = true; this._event('paperfall', { gain: clamp(.45 + p.big * .8, .4, 1.1), pan: this._pan(p.x) }) } } this.pieces = this.pieces.filter(p => !p.over)
    for (const q of this.sheets) { q.t += dt; if (q.lead) { const l = q.lead(); if (l) { q.x = l.x; q.y = l.y; q.k = l.k ?? 1.12 } } else if (q.slap && !q.done) { const b = q.h.box; q.x = damp(q.x, (b[0] + b[2]) / 2, 30, dt); q.y = damp(q.y, (b[1] + b[3]) / 2, 30, dt); q.k -= dt * 2.6; if (q.k <= 1) this._stick(q) } else if (q.done && (q.hang -= dt) < 0) { if (!q.slipped) { q.slipped = true; this._event('creak', { gain: .5, pan: this._pan(q.x) }); q.va = 2.4 } q.va += ((.62 - q.a) * 16 - q.va * 1.5) * dt; q.a += q.va * dt } }
    for (const b of this.bumps) b.k = damp(b.k, this.t < b.end ? b.to : 0, this.t < b.end ? 13 : 6, dt); this.bumps = this.bumps.filter(b => this.t < b.end || b.k > .02)
    for (const s of this.stars) s.lit = damp(s.lit, s.to, 7, dt)
    if (this.fresh && (this.fresh.t += dt) > .42) this._renewed(); const z = this.zoom; if (z) { z.t += dt; const q = smooth(0, 1, z.t / z.secs); z.k = z.up ? 1 : Math.exp(q * 1.9); z.dy = z.up ? -q * 960 : 0; z.a = z.up ? 1 : 1 - smooth(.55, 1, q); z.done = z.t >= z.secs }
    this.live = !!(this.sharp || this.pieces.length || this.S.length || this.sheets.length || this.fresh || z && !z.done || this.bumps.length)
  }

  // ------------------------------------------------------------------ drawing
  draw(ctx, w, t) {
    const z = this.zoom; if (z?.done) return; ctx.save(); if (z) { ctx.translate(z.x, z.y + (z.dy || 0)); ctx.scale(z.k, z.k); ctx.translate(-z.x, -z.y); ctx.globalAlpha = z.a }
    // a view with `one` shows the same thing in every hole (what is behind the door, the eye): all these holes are one window, or each further cut would draw the whole scene once more
    let same = null; for (const h of this.holes) if (h.view && !h.gone) {   // patched ones too: a corner may look out from under the patch
      if (h.view.one && !h.not) { same ||= new Map(); const L = same.get(h.view); if (L) L.push(h); else same.set(h.view, [h]); continue }
      ctx.save(); ctx.clip(h.path); if (h.not) for (const P of h.not) ctx.clip(P, 'evenodd'); h.view(ctx, t, h); ctx.restore() }
    if (same) for (const [view, L] of same) { let W = L[0].path; if (L.length > 1) { const key = L.map(h => h.id).join(); if (view.key !== key) { view.key = key; view.win = new Path2D(); for (const h of L) view.win.addPath(h.path) } W = view.win } ctx.save(); ctx.clip(W); view(ctx, t, L[0]); ctx.restore() }
    ctx.drawImage(this.P, 0, 0, FW, FH); if (this.fresh) { const q = this.fresh.t / .42; ctx.drawImage(sheet(), 0, -FH * (1 - q * q), FW, FH) }
    for (const b of this.bumps) { const r = b.r * 1.5; ctx.save(); ctx.globalAlpha *= b.k * .62; ctx.drawImage(bump(), b.x - r, b.y - r, r * 2, r * 2); ctx.restore() }
    if (this.lamp?.k > .01) { const l = this.lamp, r = l.r || 190; ctx.save(); ctx.globalAlpha *= l.k * .3; ctx.drawImage(glow(), l.x - r, l.y - r, r * 2, r * 2); ctx.globalAlpha *= .7; ctx.drawImage(glow(), l.x - r * .3, l.y - r * .3, r * .6, r * .6); ctx.restore() }
    for (const q of this.sheets) if (q.done) this._sheet(ctx, q); for (const s of this.stars) this._star(ctx, s, t); this._lines(ctx)
    for (const f of this.over) f(ctx, t); for (const q of this.sheets) if (!q.done) this._sheet(ctx, q); for (const p of this.pieces) this._piece(ctx, p)
    const s = this.spot; if (s.k > .02 && !z) { const a = this.A.cur ? 1 : .78 + .16 * Math.sin(this.t * 3.1); ctx.save(); ctx.globalAlpha = s.k * a * .5; ctx.drawImage(glow(), s.x - 26, s.y - 26, 52, 52); ctx.globalAlpha = s.k * a; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s.x, s.y, this.A.cur ? 4.2 : 3.3, 0, TAU); ctx.fill(); ctx.restore() }
    ctx.restore()
  }
  _lines(ctx) {
    ctx.save(); ctx.lineJoin = ctx.lineCap = 'round'; ctx.strokeStyle = ctx.fillStyle = '#fff'; const A = ctx.globalAlpha, p = new Path2D(); let any = false; for (const s of this.S) { let on = false; for (const q of s.P) { if (q.off) { on = false; continue } if (on) p.lineTo(q.x, q.y); else p.moveTo(q.x, q.y); on = any = true } }
    if (any) for (const [lw, a] of [[24, .05], [13, .1], [6.5, .24], [2.7, 1]]) { ctx.globalAlpha = A * a; ctx.lineWidth = lw; ctx.stroke(p) }
    for (const q of this.pricks) { const k = q.out != null ? 1 - clamp((this.t - q.out) / .8) : 1, n = 1 + 1.4 * Math.exp(-(this.t - q.t) * 7); if (k <= 0) continue; ctx.globalAlpha = A * k * .5; ctx.drawImage(glow(), q.x - 11 * n, q.y - 11 * n, 22 * n, 22 * n); ctx.globalAlpha = A * k; ctx.beginPath(); ctx.arc(q.x, q.y, 2.3 * Math.min(1.5, n), 0, TAU); ctx.fill() }
    const g = this.goal, c = this.A.cur; if (g && c) { const h = c.P[c.P.length - 1], n = Math.floor(g.d / 13); for (let i = 1; i <= n; i++) { const u = i / (n + 1); ctx.globalAlpha = A * g.k * .75; ctx.beginPath(); ctx.arc(lerp(h.x, g.x, u), lerp(h.y, g.y, u), 2, 0, TAU); ctx.fill() } ctx.globalAlpha = A * g.k * .6 * (1 - g.d / 200); ctx.drawImage(glow(), g.x - 30, g.y - 30, 60, 60) }
    ctx.restore()
  }
  _star(ctx, s, t) {
    const k = s.lit, b = smooth(0, .18, this.t - s.t), tw = 1 + .1 * k * Math.sin(t * 2.3 + s.a * 5), R = 11.5 * s.s * b * (1 + .22 * k); ctx.save(); ctx.translate(s.x, s.y); const A = ctx.globalAlpha; if (k > .02) { ctx.globalAlpha = A * k * .6 * tw; ctx.drawImage(glow(), -R * 4.6, -R * 4.6, R * 9.2, R * 9.2) }
    ctx.rotate(s.a * .06 - .1); ctx.globalAlpha = A * lerp(.34, 1, k); ctx.fillStyle = '#fff'; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - TAU / 4, r = i & 1 ? R * .44 : R * (1 + .14 * (hash(i * 7 + s.a * 100 | 0) - .5)); ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r) } ctx.closePath(); ctx.fill(); ctx.restore()
  }
  _sheet(ctx, q) { ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot); if (q.done) { const X = -q.w / 2 + 12, Y = -q.H / 2 + 12; ctx.translate(X, Y); ctx.rotate(q.a); ctx.translate(-X, -Y) } ctx.scale(q.k, q.k); ctx.drawImage(q.c, -q.c.width / 2 / K, -q.c.height / 2 / K, q.c.width / K, q.c.height / K); ctx.restore() }
  _piece(ctx, p) {
    const u = p.t - p.hold; ctx.save()
    if (u < 0) { const e = smooth(-.24, 0, u); ctx.translate(p.hx, p.hy); ctx.rotate(p.dir * .03 * e * (1 - p.big * .7)); ctx.scale(1 - .012 * e, 1 - .012 * e); ctx.translate(p.x - p.hx, p.y - p.hy) } else {
      const s = 1 - p.big * .82, e = smooth(0, .7, u), y = lerp(250, 520, p.big) * (u - (1 - Math.exp(-u * 2.6)) / 2.6), w = 3.3 - p.big, x = p.dir * Math.sin(u * w) * 46 * s * e, r = p.dir * (.03 * (1 - p.big * .7) + Math.sin(u * w + .5) * .42 * s * e), f = lerp(1, .5 + .5 * Math.abs(Math.cos(u * w * .8)), e * s); if (p.y + y - Math.hypot(p.w, p.h) / 2 > FH + 20) p.over = true
      ctx.translate(p.x + x, p.y + y); ctx.rotate(r); ctx.scale(.988, .988 * f) }
    ctx.drawImage(p.c, -p.w / 2, -p.h / 2, p.c.width / K, p.c.height / K); ctx.restore()
  }
  dispose() { this.holes = []; this.pieces = []; this.sheets = []; this.S = []; this.over = []; this.live = false; this.on = {} }
}
