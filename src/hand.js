// NITRATE, module 1: the player's own hand as a shadow.
// A 3D bone rig (hand frame: x to the little finger, y to the finger tips, z to the viewer, palm looks to -z)
// is posed by springs, projected with mild perspective into film space and written out as tapered capsules.
// One formula turns the capsules into a distance field. It exists twice, in JS (field) and in GLSL (HAND_GLSL).
import { FH, TAU, clamp, lerp, smooth } from './const.js'

export const POSES = ['open', 'flat', 'wolf', 'bird', 'rabbit', 'point', 'scissors'] // new ones only at the end
export const MAX_CAPS = 48
const D2R = Math.PI / 180, HOLE = 63, SLAB = 40, CAMD = 1500
const S_MIN = .9, S_MAX = 3.4, SOLID = 1.45

// ---------------------------------------------------------------- anatomy, 1 mm = 1.746 units (wrist to middle finger tip = 330)
const MCP = [[-51, 156, 0], [-16, 165, 3], [20, 157, 1], [52, 139, -5]]
const CARP = [[-23, 30, 0], [-8, 26, 2], [9, 26, 1], [23, 30, -3]]
const BONE = [[69, 39, 34], [78, 46, 37], [72, 45, 37], [57, 32, 34]]
const FR = [[19.4, 17.4, 17.8, 15.4, 15.6, 12.6], [19.8, 17.8, 18.2, 15.7, 15.9, 12.8], [19, 17, 17.4, 15, 15.2, 12.2], [16.8, 15, 15.3, 13.2, 13.4, 10.8]]
const KNR = [20, 20, 19, 17]
const TCMC = [-25, 32, -4], TB = [72, 56, 44], TR = [26, 20, 20, 17.4, 19, 13]

// ---------------------------------------------------------------- poses. Angles in degrees.
// i,m,r,l = [spread, knuckle, middle joint, end joint]; th = three thumb bones as [sideways, forward]; rot = [roll, yaw, pitch]
// el = where the elbow lies beside the wrist; lean = how much the hand follows the forearm; still = 1 calms the tremor
const P = {
  open:   { i: [-10, 5, 9, 6], m: [-1, 3, 7, 5], r: [8, 5, 9, 6], l: [19, 8, 12, 8], th: [54, 22, 45, 18, 35, 14], rot: [-3, 8, -4], el: 40, lean: .75 },
  flat:   { i: [0, 0, 0, 0], m: [0, 1, 1, 1], r: [0, 9, 6, 5], l: [0, 17, 10, 8], th: [14, 34, 8, 30, 2, 22], rot: [-90, 101, 0], el: 190, lean: 0, still: 1, level: 1 },
  wolf:   { i: [7, 72, 80, 30], m: [1, 2, 4, 10], r: [-10, 8, 8, 10], l: [0, 6, 10, 6], th: [80, 28, 80, 32, 76, 28], rot: [-84, 180, 0], el: 150, lean: .25, wolf: 1, eye: 1 },
  bird:   { i: [-15, 8, 12, 8], m: [-3, 5, 10, 6], r: [10, 6, 12, 8], l: [25, 10, 14, 10], th: [66, 20, 78, 14, 92, 8], rot: [62, 14, 0], el: -150, lean: .1, bird: 1 },
  rabbit: { i: [-8, 20, 6, 8], m: [4, -8, 5, 5], r: [0, 84, 96, 50], l: [2, 84, 92, 50], th: [8, 40, 0, 40, -10, 62], rot: [6, 58, 0], el: 40, lean: .5, eye: 1, rab: 1 },
  point:  { i: [-3, 3, 5, 4], m: [0, 74, 88, 52], r: [2, 68, 92, 54], l: [5, 60, 92, 52], th: [54, 6, 42, -4, 20, -6], rot: [-66, 126, 0], el: 130, lean: .5 },
  scissors: { i: [-19, 2, 1, 0], m: [19, 2, 1, 0], r: [0, 84, 100, 60], l: [0, 84, 98, 60], th: [80, 4, 14, 0, -72, 4], rot: [-8, 0, 0], el: 60, lean: .8, sci: 1 },
}
const G = {
  open:   { i: [-4, 49.4, 47.4, 24.8], m: [0, 20, 28, 17], r: [4, 5, 24, 15], l: [10, -10, 20, 13], th: [20.2, 39.9, 10.3, 43.9, 2.3, 39.9], rot: [-34, 66, 0], el: 120, lean: .5 },
  wolf:   { ...P.wolf, i: [5, 70, 84, 30], m: [-3, 0, 2, 8], r: [-14, 8, 8, 10], l: [27, 4, 8, 4], th: [98, 30, 100, 34, 102, 30], rot: [-74, 180, 0] },
  bird:   { ...P.bird },
  rabbit: { ...P.rabbit, i: [-8, 24, 62, 26], m: [4, -10, 4, 5] },
  scissors: { ...P.scissors, i: [7, 2, 1, 0], m: [-4, 2, 1, 0], th: [70, 4, 10, 0, -76, 4] },
}
G.flat = G.open; G.point = G.open
// something lies in the closed hand. hand.fingers opens it one finger after the other, the little one first and the thumb last
const FIST = { i: [1, 74, 92, 46], m: [0, 76, 94, 48], r: [2, 74, 94, 50], l: [6, 70, 92, 50], th: [34, 44, -22, 46, -50, 34], rot: [-6, 14, -4], el: 50, lean: .7 }, LET = { ...FIST, i: [-10, 6, 9, 6], m: [-1, 4, 8, 5], r: [8, 6, 9, 6], l: [19, 9, 12, 8], th: [54, 22, 45, 18, 35, 14] }

// the pose as one flat vector of joints
const N = 34, J = { roll: 22, yaw: 23, pitch: 24, ax: 25, ay: 26, el: 27, lean: 28, still: 29, level: 30, wolf: 31, bird: 32, eye: 33 }
const RAB = 34, SCI = 35, NJ = 36
function vec(p) {
  const v = new Float32Array(NJ); [p.i, p.m, p.r, p.l].forEach((f, k) => f.forEach((a, j) => v[k * 4 + j] = a * D2R)); p.th.forEach((a, j) => v[16 + j] = a * D2R)
  p.rot.forEach((a, j) => v[22 + j] = a * D2R); v[J.el] = p.el; v[J.lean] = p.lean; v[J.still] = p.still || 0; v[J.level] = p.level || 0; v[J.wolf] = p.wolf || 0; v[J.bird] = p.bird || 0; v[J.eye] = p.eye || 0; v[RAB] = p.rab || 0; v[SCI] = p.sci || 0
  return v
}
// spring speed and damping per joint: the index leads, the little finger comes last
const W = new Float32Array(NJ).fill(19), Z = new Float32Array(NJ).fill(.84);
[24, 21.5, 18.5, 15.5].forEach((w, k) => { for (let j = 0; j < 4; j++) { W[k * 4 + j] = w - j * .9; Z[k * 4 + j] = .74 } })
for (let j = 16; j < 22; j++) { W[j] = 21; Z[j] = .78 }
W[J.roll] = W[J.yaw] = 17; W[J.level] = W[J.still] = 22; Z[J.level] = Z[J.still] = 1; Z[J.eye] = 1; W[J.eye] = 24; Z[SCI] = 1

// ---------------------------------------------------------------- distance field, JS side
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / Math.max(k, 1e-4); return Math.min(a, b) - h * h * k * .25 }
function capD(c, o, x, y, e2) {
  const ax = c[o], ay = c[o + 1], ra = c[o + 2], bx = c[o + 3] - ax, by = c[o + 4] - ay, px = x - ax, py = y - ay
  const l2 = Math.max(bx * bx + by * by, 1e-4), l = Math.sqrt(l2), s = clamp((ra - c[o + 5]) / l, -.95, .95)
  const u = (px * bx + py * by) / l, w = Math.abs(px * by - py * bx) / l, h = clamp((u - w * s / Math.sqrt(1 - s * s)) / l, 0, 1)
  const dx = u - h * l, r = ra + (c[o + 5] - ra) * h
  return Math.sqrt(dx * dx + w * w + e2) - Math.sqrt(r * r + e2)
}
function slabD(c, o, x, y) {
  const ax = c[o], ay = c[o + 1], bx = c[o + 3] - ax, by = c[o + 4] - ay, px = x - ax, py = y - ay, l = Math.sqrt(Math.max(bx * bx + by * by, 1e-4))
  const u = (px * bx + py * by) / l, X = Math.max(-u, u - l), Y = Math.abs(px * by - py * bx) / l - lerp(c[o + 2], c[o + 5], clamp(u / l))
  return Math.hypot(Math.max(X, 0), Math.max(Y, 0)) + Math.min(Math.max(X, Y), 0)
}
export const HAND_GLSL = `
uniform vec4 uCapA[48]; uniform vec4 uCapB[48]; uniform int uCapN; uniform float uHandBlur; uniform float uHandDark; uniform vec4 uHandBox;
float handSmin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/max(k,1e-4); return min(a,b)-h*h*k*.25; }
// uCapA = start xy, direction xy   uCapB = length, radius, radius slope, group * 1024 + softness (made in uploadHand)
float handCap(vec2 p,vec4 A,vec4 B,float e){
  vec2 q=p-A.xy; float u=dot(q,A.zw), w=abs(q.x*A.w-q.y*A.z), t=clamp(B.z,-.95,.95), h=clamp(u+w*t*inversesqrt(1.-t*t),0.,B.x), r=B.y+B.z*h;
  u-=h; return sqrt(u*u+w*w+e)-sqrt(r*r+e);
}
float handSlab(vec2 p,vec4 A,vec4 B){ // cloth: a strip with cut ends
  vec2 q=p-A.xy; float u=dot(q,A.zw), w=abs(q.x*A.w-q.y*A.z), X=max(-u,u-B.x), Y=w-B.y-B.z*clamp(u,0.,B.x);
  return length(max(vec2(X,Y),0.))+min(max(X,Y),0.);
}
float handSDF(vec2 p){
  float palm=1e5, res=1e5, cur=1e5, hole=1e5, kw=0., wide=max(uHandBlur-8.,0.), kx=5.+wide*.55, e=wide*wide*.09, g=0.;
  for(int i=0;i<48;i++){
    if(i>=uCapN) break;
    vec4 A=uCapA[i], B=uCapB[i]; float gi=floor(B.w/1024.), k=B.w-gi*1024., d=gi>${SLAB}.5||gi==${SLAB}.?(gi>${HOLE-1}.5?handCap(p,A,B,e):handSlab(p,A,B)):handCap(p,A,B,e);
    if(gi>${HOLE-1}.5){ hole=min(hole,d); continue; }
    if(gi<.5){ palm=handSmin(palm,d,k); continue; }
    if(gi!=g){ if(g>.5) res=handSmin(res,handSmin(cur,palm,kw),kx); g=gi; cur=d; kw=k; }
    else cur=handSmin(cur,d,min(k*.16,6.));
  }
  if(g>.5) res=handSmin(res,handSmin(cur,palm,kw),kx);
  return max(min(res,palm),-hole);
}
float handShade(vec2 p){
  if(uCapN<1) return 0.;
  if(uHandBox.z>uHandBox.x && (p.x<uHandBox.x||p.y<uHandBox.y||p.x>uHandBox.z||p.y>uHandBox.w)) return 0.;
  float t=clamp(.5-handSDF(p)/(2.*max(uHandBlur,.5)),0.,1.); return uHandDark*t*t*(3.-2.*t);
}
`
// the same GLSL with other names, for a second hand in the same shader: handGLSL('2') has handShade2, uCapA2 ...
export const handGLSL = (suffix = '') => HAND_GLSL.replace(/\b(uCapA|uCapB|uCapN|uHandBlur|uHandDark|uHandBox|handSmin|handCap|handSlab|handSDF|handShade)\b/g, '$1' + suffix)
const LOC = new WeakMap(), UA = new Float32Array(MAX_CAPS * 4), UB = new Float32Array(MAX_CAPS * 4)
export function uploadHand(gl, prog, hand, suffix = '') {
  let m = LOC.get(prog); if (!m) LOC.set(prog, m = {})
  let L = m[suffix]
  if (!L) { L = m[suffix] = {}; for (const n of ['uCapA', 'uCapB', 'uCapN', 'uHandBlur', 'uHandDark', 'uHandBox']) L[n] = gl.getUniformLocation(prog, n + suffix + (n < 'uCapN' ? '[0]' : '')) }
  const n = hand ? hand.count : 0, c = hand && hand.caps
  gl.uniform1i(L.uCapN, n); gl.uniform1f(L.uHandBlur, hand ? hand.blur : 1); gl.uniform1f(L.uHandDark, hand ? hand.darkness : 0)
  if (!n) return
  for (let i = 0, a = 0; i < n; i++, a += 4) {
    const o = i * 8, dx = c[o + 3] - c[o], dy = c[o + 4] - c[o + 1], l = Math.sqrt(Math.max(dx * dx + dy * dy, 1e-4))
    UA[a] = c[o]; UA[a + 1] = c[o + 1]; UA[a + 2] = dx / l; UA[a + 3] = dy / l; UB[a] = l; UB[a + 1] = c[o + 2]; UB[a + 2] = (c[o + 5] - c[o + 2]) / l; UB[a + 3] = c[o + 7] * 1024 + Math.min(c[o + 6], 1000)
  }
  gl.uniform4fv(L.uCapA, UA.subarray(0, n * 4)); gl.uniform4fv(L.uCapB, UB.subarray(0, n * 4))
  const b = hand.box, e = hand.blur + 2; b ? gl.uniform4f(L.uHandBox, b[0] - e, b[1] - e, b[2] + e, b[3] + e) : gl.uniform4f(L.uHandBox, 0, 0, 0, 0) // a plain {caps,count,blur,darkness} works too
}

// ---------------------------------------------------------------- the rig
const rot = new Float64Array(9), JP = new Float64Array(3 * 40)
function setRot(roll, yaw, pitch) {
  const cr = Math.cos(roll), sr = Math.sin(roll), cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch)
  // Rx(pitch), then Ry(yaw), then in-plane roll (clockwise)
  const m = [cy, sy * sp, sy * cp, 0, cp, -sp, -sy, cy * sp, cy * cp]
  rot[0] = cr * m[0] + sr * m[3]; rot[1] = cr * m[1] + sr * m[4]; rot[2] = cr * m[2] + sr * m[5]
  rot[3] = -sr * m[0] + cr * m[3]; rot[4] = -sr * m[1] + cr * m[4]; rot[5] = -sr * m[2] + cr * m[5]
  rot[6] = m[6]; rot[7] = m[7]; rot[8] = m[8]
}
const Q = { x: 0, y: 0, s: 1 }
function proj(x, y, z) { // hand frame -> screen offset from the wrist (y down), s = perspective size
  const X = rot[0] * x + rot[1] * y + rot[2] * z, Y = rot[3] * x + rot[4] * y + rot[5] * z, Zz = rot[6] * x + rot[7] * y + rot[8] * z
  const s = CAMD / (CAMD - Zz); Q.x = X * s; Q.y = -Y * s; Q.s = s; return Q
}
const sinA = Math.sin, cosA = Math.cos
// whose hand is it? All factors of the player are 1 and all angles 0, so the first half of the film keeps every capsule it had
// wide = width of the palm, palm, core, wrist, arm, cuff, coat = thickness, fr = thickness of a finger at the two ends of its three bones, bl = length of the bones, tr = thumb
// dev, bend = crooked joints per finger, sideways and inwards (degrees), knob = thick joints, thread = the cuff is worn out, button = light through the button holes
const ONE = [1, 1, 1, 1, 1, 1], NIL = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], deg = a => a.map(f => f.map(v => v * D2R))
const BODY = {
  me:    { wide: 1, palm: 1, core: 1, wrist: 1, arm: 1, cuff: 1, coat: 1, end: 1, fr: ONE, bl: [1, 1, 1], tr: ONE, dev: NIL, bend: NIL },
  old:   { wide: .98, palm: .92, core: .94, wrist: .82, arm: .76, cuff: .98, coat: 1, end: 1, fr: [.92, .74, .8, .7, .76, .74], bl: [1.05, 1.04, 1.04], tr: [.9, .78, .84, .72, .78, .84], dev: deg([[-2, 6, 15], [0, 3, -4], [5, -12, -40], [-1, -4, -9]]), bend: deg([[0, 9, 7], [2, 10, 5], [6, 30, 20], [4, 14, 8]]), knob: .93, thread: 1 },
  woman: { wide: .84, palm: .84, core: .84, wrist: .72, arm: .68, cuff: .7, coat: .66, end: .62, fr: [.8, .76, .76, .7, .7, .56], bl: [1.03, 1.04, 1.05], tr: [.8, .76, .76, .72, .72, .6], dev: NIL, bend: NIL, button: 1 },
}
let B = BODY.me
// writes capsules for one hand in wrist-local units (scale 1). out.push(ax,ay,ra,bx,by,rb,k,g)
class Out {
  constructor() { this.a = new Float32Array(MAX_CAPS * 8); this.n = 0; this.arm = new Uint8Array(MAX_CAPS) } // arm = 1: belongs to the forearm, not to the hand
  cap(ax, ay, ra, bx, by, rb, k, g) { if (this.full = this.n >= MAX_CAPS) return; const o = this.n++ * 8, a = this.a; a[o] = ax; a[o + 1] = ay; a[o + 2] = ra; a[o + 3] = bx; a[o + 4] = by; a[o + 5] = rb; a[o + 6] = k; a[o + 7] = g; this.arm[this.n - 1] = 0 }
  mark() { if (!this.full) this.arm[this.n - 1] = 1 }
}
const info = { ix: 0, iy: 0, tx: 0, ty: 0, mx: 0, my: 0, px: 0, py: 0, jx: 0, jy: 0 }

// own = {w, p: three points seen from the target, r: six radii, m: -1 mirrored}: the thumb leaves its bones and takes part in a puppet
function thumb(out, q, g, k, da, taper, own) {
  let x = TCMC[0] * B.wide, y = TCMC[1], z = TCMC[2], p = proj(x, y, z), X = p.x, Y = p.y + clamp(q[J.level]) * 14, S = p.s, webx = 0, weby = 0
  const br = B.tr
  for (let b = 0; b < 3; b++) {
    const a = q[16 + b * 2] + da, e = q[17 + b * 2], ce = cosA(e)
    x += -sinA(a) * ce * TB[b]; y += cosA(a) * ce * TB[b]; z -= sinA(e) * TB[b]
    p = proj(x, y, z)
    let r0 = TR[b * 2] * S * br[b * 2], r1 = TR[b * 2 + 1] * p.s * (b === 2 ? taper : 1) * br[b * 2 + 1], px = p.x, py = p.y; S = p.s
    if (B.knob && knobs && b === 1) out.cap(px, py, TR[3] * B.knob * S * (1 - (own ? own.w : 0) * .4), px + 2, py, TR[3] * B.knob * S * (1 - (own ? own.w : 0) * .4), k, g)
    if (own) { const w = own.w; px = lerp(px, own.p[b * 2] * own.m + own.ox, w); py = lerp(py, own.p[b * 2 + 1] + own.oy, w); r0 = lerp(r0, own.r[b * 2], w); r1 = lerp(r1, own.r[b * 2 + 1], w) }
    out.cap(X, Y, r0, px, py, r1, k, g)
    if (b === 0) { webx = X + (px - X) * .8; weby = Y + (py - Y) * .8 }
    X = px; Y = py
  }
  info.tx = X; info.ty = Y
  return [webx, weby]
}

function buildHand(out, q, armx, army, lite, part) {
  const small = q[J.bird] > .02, g0 = lite ? 6 : 1, level = q[J.level], side = Math.abs(sinA(q[J.yaw])), kp = 20
  // palm: four metacarpals, ball of the little finger, soft skin
  const thin = lerp(1, 1.12, side), topR = 24
  let kx = [0, 0, 0, 0], ky = [0, 0, 0, 0], ks = [1, 1, 1, 1]
  const bw = B.wide, bp = B.palm; knobs = !!B.knob && q[J.wolf] < .02 && q[RAB] < .02 && !lean48
  for (let f = 0; f < 4; f++) {
    const c = CARP[f], m = MCP[f]; let p = proj(c[0] * bw, c[1], c[2]); const cx = p.x, cs = p.s; let cy = p.y
    p = proj(m[0] * bw, m[1], m[2]); kx[f] = p.x; ky[f] = p.y; ks[f] = p.s
    if (level > .001 && f < 2) { ky[f] = lerp(ky[f], KNR[f] - topR + 8, level); cy = lerp(cy, 23 - topR + 13, level) }
    out.cap(cx, cy, 23 * cs * bp, kx[f], ky[f], KNR[f] * p.s * bp, kp, 0)
  }
  { const p = proj(0, 62, 0), a = p.x, b = p.y; proj(0, 122, 0); const rc = lerp(50, 21, side) * B.core; out.cap(a, b + level * 12, rc, Q.x, Q.y + level * 10, rc, kp, 0) } // the core keeps the middle dark under a wide penumbra
  info.mx = kx[1]; info.my = ky[1]
  let p = proj(30 * bw, 44, -6); const hx = p.x, hy = p.y; p = proj(43 * bw, 104, -7); out.cap(hx, hy, 23 * bp, p.x, p.y, 19 * bp, kp, 0)
  p = proj(-6, 92, -2); info.px = p.x; info.py = p.y
  // thumb with its ball and the web of skin to the index finger
  const [wx, wy] = thumb(out, q, g0 + 4, 30, 0, 1, part); const tx = info.tx, ty = info.ty
  p = proj(-34 * bw, 92, -2); if (!small) out.cap(p.x, p.y, 15 * bp, wx, wy, 11 * bp, 26, 0)
  // forearm
  const L = Math.hypot(armx, army) || 1, ux = armx / L, uy = army / L, wr = lerp(47, 36, side) * B.wrist * (1 - .14 * clamp(q[SCI]))
  out.cap(-ux * 4 - level * 8, -uy * 4 + level * 38 * up, wr, ux * 215, uy * 215, 54 * B.arm, 26, 0); out.mark()
  if (knobs) { p = proj(27, 8, 8); const x = p.x, y = p.y + level * 22; p = proj(22, -26, 4); out.cap(x, y, 17, p.x, p.y + level * 22, 12, 22, 0) } // the bone at the wrist of a thin arm
  // fingers
  const ear = lite ? 0 : clamp(q[RAB]), jaw = 1 + .22 * clamp(q[J.wolf]), br = B.fr, sci = clamp(q[SCI])
  for (let f = 0; f < 4; f++) {
    const a0 = q[f * 4], r = FR[f], bone = BONE[f], m = MCP[f], dv = B.dev[f], bd = B.bend[f]; let x = m[0] * bw, y = m[1], z = m[2], th = 0, X = kx[f], Y = ky[f], s = ks[f]
    for (let b = 0; b < 3; b++) {
      const j = q[f * 4 + 1 + b], a = a0 + dv[b], len = bone[b] * B.bl[b] * (sci > 0 && f < 2 ? 1 + sci * (f ? .16 : .39) : 1), sa = sinA(a), ca = cosA(a) // a finger that is bent already does not bend twice
      th += j + bd[b] * clamp(1.15 - j); const c = cosA(th) * len; x += sa * c; y += ca * c; z -= sinA(th) * len
      p = proj(x, y, z); let py = p.y; if (level > .001 && f < 2) py = lerp(py, r[b * 2 + 1] - topR + f * .6, level)
      let w0 = ear && f < 2 ? 1 + ear * EARW[b] : f > 2 ? jaw : 1, w1 = ear && f < 2 ? 1 + ear * EARW[b + 1] : f > 2 ? jaw : 1
      if (sci > 0 && f < 2) { w0 = lerp(w0, BLADE[b] / r[b * 2], sci); w1 = lerp(w1, BLADE[b + 1] / r[b * 2 + 1], sci) }
      if (knobs && b) { const R = r[b * 2] * s * B.knob * (f < 2 ? 1 - .4 * sci : 1); out.cap(X, Y, R, X + 2, Y, R, 22, g0 + f) } // before its bone: the last capsule of a finger stays the finger tip
      out.cap(X, Y, r[b * 2] * s * w0 * br[b * 2], p.x, py, r[b * 2 + 1] * p.s * w1 * br[b * 2 + 1], 22, g0 + f)
      X = p.x; Y = py; s = p.s
    }
    if (f === 0) { info.ix = X; info.iy = Y } else if (f === 1) { info.jx = X; info.jy = Y }
  }
  info.tx = tx; info.ty = ty
  // sleeve: shirt cuff and the wider coat sleeve with cut edges, so that the arm is somebody's arm
  const cu = 210, g = g0 + SLAB, tilt = .06, vx = ux - uy * tilt, vy = uy + ux * tilt // the cuff sits a little crooked
  out.cap(ux * cu, uy * cu, 61 * B.cuff, ux * cu + vx * 70, uy * cu + vy * 70, 63 * B.cuff, 4, g); out.mark()
  out.cap(ux * (cu + 36), uy * (cu + 36), 76 * B.coat, armx * 1.6 + ux * 500, army * 1.6 + uy * 500, 132 * B.end, 4, g + 1); out.mark()
  if (B.thread && !lean48) for (const t of THREAD) { // loose threads hang out of the worn cuff. side of the arm, length, bend, where it starts, thickness
    const x0 = ux * (cu + t[3]) - uy * t[0], y0 = uy * (cu + t[3]) + ux * t[0]; out.cap(x0, y0, t[4], x0 - ux * t[1] - uy * t[2], y0 - uy * t[1] + ux * t[2], .7, 1, t[5]); out.mark() }
}
let knobs = false, lean48 = false, up = 1 // lean48 = no room for the small things, up = -1: the arm of a lying hand comes from above
const THREAD = [[-59, 27, -9, 3, 2, 21], [-31, 17, 5, 2, 1.7, 22], [-8, 12, -6, 2, 1.6, 23], [22, 22, 7, 2, 1.8, 24], [50, 34, 5, 3, 1.9, 25], [57, 13, 12, 3, 1.8, 26]]

export class Hand {
  constructor() {
    this.caps = new Float32Array(MAX_CAPS * 8); this.count = 0; this.poly = null; this.box = new Float32Array(4)
    this.scale = 1; this.blur = 3; this.solid = true; this.darkness = .97; this.present = 0; this.pose = 'open'; this.grip = 0; this.flip = 1
    this.pinch = { x: 600, y: 500 }; this.palm = { x: 600, y: 600 }; this.tip = { x: 600, y: 400 }; this.angle = 0; this.vx = 0; this.vy = 0; this.time = 0
    this._out = new Out(); this._o2 = new Out()
    this._t = { x: 600, y: 520 }; this._p = { x: 600, y: 520 }; this._depth = depthOf(1); this._dt = this._depth; this._dv = 0
    this._up = 0; this._gripT = 0; this._fl = 1; this._flv = 0; this._drag = 0; this._dragv = 0; this._dragy = 0; this._dragyv = 0
    this._q = VEC.open.slice(); this._v = new Float32Array(NJ); this._e = new Float32Array(NJ); this._beat = 0
    this._kx = 5; this._soft = 0; this._bb = new Float32Array(MAX_CAPS * 4); this._near = new Int16Array(MAX_CAPS); this._quiet = 0; this._ev = {}; this._tray = { x0: 0, x1: 0, y: 0 }; this.tray = null; this._gx = track(); this._gy = track(); this._gripAt = -9; this._cool = 0
    // the second half of the film. Every default means: as before
    this.size = 1 // bigger or smaller than the player's hand (geometry and tray, not blur and solid)
    this.over = false // true: the arm comes from above and the fingers hang down. A flat hand stays a tray, only its arm comes from above
    this.tremble = 0 // 0..1, whoever stands on the hand feels it
    this.old = false; this.woman = false // whose hand it is
    this.half = 0 // pose bird only: 1 = the hand with head and beak, 2 = the other wing. Two Hands at the same target make one bird
    this.beat = null // another Hand: beats its wings with that one
    this.fingers = null // 0..5: a closed hand that opens one finger after the other, 0 = holds tight, 5 = has let go
    this.locked = false; this.frozen = false; this.snips = 0 // snips = how often the scissors have closed, the event 'snip' says it too
    this.cut = { x: 600, y: 400 } // scissors: the point between the two finger tips, exactly on the target. Other figures: the tip of the index finger
    this.at = { x: 600, y: 520 } // the point the hand is held at (the springs are in it), for a second hand that has to stay with this one
    this._half = 0; this._chew = 0; this._gape = 0; this._first = false; this._aim = 0; this._want = null; this._seed = 1.7 * (MADE++ % 7)
    this._rebuild(0)
  }
  // while a figure is locked setPose() only remembers what is wished. Works for every kind of hand, because only position and grip are used
  lockPose(name, half = 0) { if (!this.locked) this._want = this.pose; this.locked = false; this.setPose(name); this.half = half; this.locked = true }
  unlock() { if (!this.locked) return; this.locked = false; this.half = 0; this.setPose(this._want || 'open'); this._want = null }
  // the light keeps what holds still: a hand as plain numbers, about 1 KB of JSON, and back into something people can stand on
  freeze() {
    const r = v => Math.round(v * 10) / 10, c = [], t = this.tray; for (let i = 0; i < this.count * 8; i++) c.push(r(this.caps[i]))
    const o = { k: this.pose, s: Math.round(this.scale * 1000) / 1000, f: this.flip, n: this.count, c, w: r((this._kx - 5) / .55), p: [this.palm, this.tip, this.pinch].flatMap(q => [r(q.x), r(q.y)]) }
    if (t) o.t = [r(t.x0), r(t.x1), r(t.y)]; return o
  }
  static thaw(o) {
    const h = new Hand(), n = h.count = Math.min(o.n, MAX_CAPS), c = h.caps, bb = h._bb, w = o.w || 0, p = o.p || []; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; c.set(o.c.slice(0, n * 8))
    for (let i = 0; i < n; i++) { const a = i * 8, j = i * 4; bb[j] = Math.min(c[a] - c[a + 2], c[a + 3] - c[a + 5]); bb[j + 1] = Math.min(c[a + 1] - c[a + 2], c[a + 4] - c[a + 5]); bb[j + 2] = Math.max(c[a] + c[a + 2], c[a + 3] + c[a + 5]); bb[j + 3] = Math.max(c[a + 1] + c[a + 2], c[a + 4] + c[a + 5]); if (c[a + 7] !== HOLE) { x0 = Math.min(x0, bb[j]); y0 = Math.min(y0, bb[j + 1]); x1 = Math.max(x1, bb[j + 2]); y1 = Math.max(y1, bb[j + 3]) } }
    const m = 8 * o.s + w * .6; h.box.set([x0 - m, y0 - m, x1 + m, y1 + m]); h._kx = 5 + w * .55; h._soft = w * w * .09
    h.frozen = true; h.pose = o.k; h.scale = o.s; h.flip = h._fl = o.f; h.present = h._up = 1; h.solid = true; h.blur = 3; h.darkness = .97; h.vx = h.vy = 0
    ;[h.palm, h.tip, h.pinch].forEach((q, i) => { q.x = p[i * 2] ?? (x0 + x1) / 2; q.y = p[i * 2 + 1] ?? y0 }); h.cut.x = h.tip.x; h.cut.y = h.tip.y; h.at.x = h.palm.x; h.at.y = h.palm.y
    h.tray = o.t ? { x0: o.t[0], x1: o.t[1], y: o.t[2] } : null; return h
  }
  // the five finger tips from thumb to little finger, wherever the capsules came from: [{x, y, r}]
  get tips() { const c = this.caps, out = []; for (const g of [5, 1, 2, 3, 4]) for (let i = this.count - 1; i >= 0; i--) if (c[i * 8 + 7] === g) { out.push({ x: c[i * 8 + 3], y: c[i * 8 + 4], r: c[i * 8 + 5] }); break } return out }
  on(type, fn) { (this._ev[type] ||= []).push(fn); return () => { this._ev[type] = this._ev[type].filter(f => f !== fn) } }
  _emit(type, x) { for (const f of this._ev[type] || []) f(x) }
  setTarget(x, y) { if (Math.abs(x - this._t.x) + Math.abs(y - this._t.y) > 1.5) this._quiet = 0; this._t.x = x; this._t.y = y }
  setGrip(b) { b = b ? 1 : 0; if (b === this._gripT) return; this._gripT = b; if (b) { this._gripAt = this.time; this._first = true; this._chew = 0 } else if (this.time - this._gripAt < .2) this._emit('snap') }
  setPose(name) { if (!P[name]) return; if (this.locked) { this._want = name; return } if (name === this.pose) return; this.pose = name; this._emit('pose', name) }
  setFlip(s) { this.flip = s < 0 ? -1 : 1 }
  nudgeDepth(d) { this._dt = clamp(this._dt + d) }
  setDepth(d) { this._dt = clamp(d) }
  get depth() { return this._dt }
  raise() { this._up = 1 }
  lower() { this._up = 0 }
  // jump to the current goals without any animation (for cuts and tests)
  settle(calm = true) { if (this.frozen) return this; this._chew = this._gape = this._aim = 0; this.present = this._up; this.grip = this._gripT; this._depth = this._dt; this._dv = 0; this._p.x = this._t.x; this._p.y = this._t.y; this.vx = this.vy = 0; this._fl = this.flip; this._flv = 0; this._drag = this._dragv = this._dragy = this._dragyv = 0; this._goal(); this._q.set(this._e); this._v.fill(0); this._rebuild(calm ? 0 : 1); return this }
  _goal() {
    const a = VEC[this.pose], b = GVEC[this.pose], g = this.pose === 'scissors' ? this.grip * (1 - .85 * this._gape) : this.grip, e = this._e; for (let j = 0; j < NJ; j++) e[j] = a[j] + (b[j] - a[j]) * g
    if (this.fingers != null) for (let j = 0; j < NJ; j++) { const k = j < 16 ? 3 - (j >> 2) : 4, w = j < 22 ? smooth(k, k + 1, this.fingers) : 0; e[j] = FISTV[j] + (LETV[j] - FISTV[j]) * w }
  }
  // the scissors: closed by the button. While they travel they bite again and again, and they lean the way they go
  _snip(dt) {
    const v = Math.hypot(this.vx, this.vy), on = this.pose === 'scissors', bite = () => { this.snips++; this._emit('snip') }
    if (on && this._gripT && this._first && this.grip >= 1) { this._first = false; bite() }
    if (on && this._gripT && !this._first && (v > 40 || this._chew > 0)) { this._chew += dt * clamp(v / 95, 1.6, 4.2); if (this._chew >= 1) { this._chew = v > 40 ? this._chew - 1 : 0; bite() } } else this._chew = 0
    const s = Math.sin(this._chew * Math.PI); this._gape = s * s; this._aim += ((on ? 40 * D2R * smooth(30, 240, v) * this.vx / Math.max(v, 1) : 0) - this._aim) * (1 - Math.exp(-dt * 5))
  }
  update(dt) {
    dt = Math.min(dt, .1); if (!(dt > 0)) return; this.time += dt; if (this.frozen) return; this._quiet += dt; const slow = this.old ? .62 : 1
    this.present = clamp(this.present + (this._up ? dt / .55 : -dt / .5))
    this.grip = this._gripT ? Math.min(1, this.grip + dt * slow / .13) : Math.max(0, this.grip - dt * slow / .17); this._snip(dt)
    this._goal()
    const n = Math.ceil(dt / .009), h = dt / n, p = this._p, t = this._t, q = this._q, v = this._v, e = this._e
    for (let s = 0; s < n; s++) {
      const w = 44; let ax = w * w * (t.x - p.x) - 2 * w * .95 * this.vx, ay = w * w * (t.y - p.y) - 2 * w * .95 * this.vy
      this.vx += ax * h; this.vy += ay * h; p.x += this.vx * h; p.y += this.vy * h
      for (let j = 0; j < NJ; j++) { const wj = W[j] * slow; v[j] += (wj * wj * (e[j] - q[j]) - 2 * wj * Z[j] * v[j]) * h; q[j] += v[j] * h }
      const dw = 13, dg = clamp(this.vx / 2600, -.55, .55), dy = clamp(this.vy / 2600, -.5, .5)
      this._dragv += (dw * dw * (dg - this._drag) - 2 * dw * .42 * this._dragv) * h; this._drag += this._dragv * h
      this._dragyv += (dw * dw * (dy - this._dragy) - 2 * dw * .45 * this._dragyv) * h; this._dragy += this._dragyv * h
      this._dv += (144 * (this._dt - this._depth) - 24 * .9 * this._dv) * h; this._depth += this._dv * h
      this._flv += (400 * (this.flip - this._fl) - 40 * .8 * this._flv) * h; this._fl += this._flv * h
    }
    this._beat += dt * lerp(1.15, 2.7, this.grip) * TAU; if (this.beat) this._beat = this.beat._beat
    this._gestures(dt); this._rebuild(1)
  }
  _gestures(dt) {
    this._cool -= dt; const a = stroke(this._gy, this._t.y, this.time), b = stroke(this._gx, this._t.x, this.time)
    if (this._cool > 0 || this.present < .5) return
    if (a >= 4 && this._gx.travel < this._gy.travel * .6) { this._cool = 1; reset(this._gx); reset(this._gy); this._emit('nod') }
    else if (b >= 4 && this._gy.travel < this._gx.travel * .6) { this._cool = 1; reset(this._gx); reset(this._gy); this._emit('shake') }
  }
  _rebuild(live) {
    const q = this._q, T = this.time, S0 = scaleOf(this._depth), S = this.scale = S0 * this.size, out = this._out, fl = this._fl, still = clamp(q[J.still]), alive = live * lerp(1, .08, still), F = POSEBUF
    const far = clamp((S0 - S_MIN) / (S_MAX - S_MIN)); this.blur = 3 + 87 * Math.pow(far, 1.7); this.solid = S0 < SOLID; this.darkness = lerp(.97, .8, smooth(0, 1, far))
    const up0 = smooth(0, 1, this.present); if (this.present <= .002) { this.count = 0; this.box.fill(0); this.tray = null; this._setPoints(0, 0, S, fl); return }
    F.set(q)
    // life: slow drift of every joint, breath, the fine tremor of a held arm, fingers trailing behind a fast move
    const g = this.grip, calm = 1 - still * .8, dr = this._drag * calm, dy = this._dragy * calm
    for (let f = 0; f < 4; f++) {
      const n = f * 1.7, late = .5 + f * .22
      F[f * 4] += alive * D2R * 1.1 * sinA(T * (.7 + f * .13) + n) - dr * .22 * late * fl
      F[f * 4 + 1] += alive * D2R * (1.7 * sinA(T * (.93 + f * .11) + n * 2.1) + .35 * sinA(T * 53 + n * 3)) + Math.abs(dr) * .25 * late + dy * .2 * late
      F[f * 4 + 2] += alive * D2R * 1.8 * sinA(T * (.8 + f * .17) + n * 1.3) + Math.abs(dr) * .3 * late
    }
    if (this._quiet > 5 && this.pose === 'open' && g < .1) { const u = (this._quiet - 5) % 9.5; for (let f = 0; f < 4; f++) { const b = smooth(0, .28, u - .13 * f) * (1 - smooth(.3, .75, u - .13 * f)); F[f * 4 + 1] += live * D2R * 26 * b; F[f * 4 + 2] += live * D2R * 30 * b } }
    F[16] += alive * D2R * 1.5 * sinA(T * .83); F[18] += alive * D2R * 1.8 * sinA(T * .71 + 1)
    const bird = q[J.bird], wolf = q[J.wolf], rab = q[RAB]
    if (bird > .01) { // wing beat: the wrist leads, the finger feathers follow
      const b = this.beat ? this.beat._beat : this._beat, amp = bird * live * lerp(.27, .42, this.beat ? this.beat.grip : g)
      F[J.roll] += -amp * sinA(b) ; F[J.yaw] += amp * .9 * cosA(b)
      for (let f = 0; f < 4; f++) { F[f * 4 + 1] += amp * (.55 + .12 * f) * (1 + sinA(b - 1 - f * .28)) * .8; F[f * 4 + 2] += amp * .6 * (1 + sinA(b - 1.5 - f * .3)); F[f * 4] -= amp * .12 * (f - 1.2) * sinA(b - .9) }
    }
    if (rab > .01) { // ears listen, paws paddle, the nose never rests
      const tw = Math.pow(Math.max(0, sinA(T * 1.3) * sinA(T * .47 + 1)), 6), fast = g * live
      F[1] += rab * live * D2R * (14 * tw * sinA(T * 27)) + rab * fast * D2R * 11 * sinA(T * 17); F[5] += rab * fast * D2R * 9 * sinA(T * 17 + 2)
      F[9] += rab * fast * D2R * 13 * sinA(T * 15); F[13] += rab * fast * D2R * 13 * sinA(T * 15 + 2.6); F[20] += rab * live * D2R * 2.2 * sinA(T * 21)
    }
    if (wolf > .01) { const pant = wolf * g * live; F[12] += pant * D2R * 3 * sinA(T * 9); F[J.roll] += pant * D2R * 1.6 * sinA(T * 4.5) }

    // an old hand never lies quite still: a slow wandering, and on top of it a fine quick tremble that swells and fades
    const tm = clamp(this.tremble) * live, ps = this._seed, sw = tm > 0 ? .5 + .5 * sinA(T * .83 + ps) * sinA(T * 1.37 + ps * 2) : 0, tq = tm * (.45 + .55 * sw)
    const tx = tm > 0 ? tm * (1.5 * sinA(T * 1.9 + ps) + sinA(T * 3.1 + ps * 3)) + tq * 1.5 * sinA(T * 30.4 + ps) : 0, ty = tm > 0 ? tm * (1.6 * sinA(T * 2.3 + ps * 2) + sinA(T * 3.7 + ps)) + tq * 2.4 * sinA(T * 33.1 + ps * 2) : 0, rz = tm > 0 ? tm * .009 * sinA(T * 2.7 + ps) + tq * .017 * sinA(T * 33.1 + ps * 2 + .6) : 0
    if (tm > 0) { for (let f = 0; f < 4; f++) { F[f * 4 + 1] += D2R * (tm * 1.6 * sinA(T * 2.1 + f * 1.3 + ps) + tq * 2.6 * sinA(T * 33.1 + f * .9 + ps)); F[f * 4 + 2] += D2R * tq * 3 * sinA(T * 33.1 + f * .9 + ps + .7) } F[16] += D2R * tq * 2.4 * sinA(T * 33.1 + ps + 2) }

    // where the wrist is: the pose's anchor point (pinch, finger tip, middle of the tray ...) sits on the target
    const shake = alive * (.45 * sinA(T * 57.3) + .3 * sinA(T * 71.1 + 2)), sway = alive * 2.4 * sinA(T * .9), breath = alive * 2.8 * sinA(T * 1.45)
    // seen from the arm: a hand from above is calculated upside down and turned over at the very end
    const ov = this.over, py0 = ov ? FH - this._p.y : this._p.y, X = this._p.x + (sway + shake) * S + tx, hide = (1 - up0) * (FH + 300 * S - Math.min(py0, FH)), Y = py0 + (breath + shake * .7) * S + ty + hide
    const ex = 600 + (X - 600) * .74, reach = Math.max(1240, Y + 430 * S)
    const lean0 = Math.atan2((X - ex), reach - Y) // how far the forearm tips over
    const sci = clamp(q[SCI]), tilt = lean0 * q[J.lean] * fl + dr * .8 * fl * (1 - bird) + this._aim * sci * fl, ca = cosA(lean0 * q[J.lean] * fl), sa = sinA(lean0 * q[J.lean] * fl)
    const ox = q[J.ax] * ca - q[J.ay] * sa, oy = q[J.ax] * sa + q[J.ay] * ca // anchor seen from the wrist
    let wx = -ox, wy = -oy // the wrist seen from the target
    const lv = ov ? clamp(q[J.level]) : 0, sy = lv > 0 ? (lv < .5 ? 1 : -1) * Math.max(.12, Math.abs(1 - 2 * lv)) : 1 // a tray is a tray: people walk on its upper side, wherever the arm comes from
    // the elbow in the same mirrored, unscaled frame
    const elx = ((ex - X) * fl) / S + wx * 0 + q[J.el] + lv * 470, ely = (reach - Y) / S, ey = ely - wy * sy
    out.n = 0; setRot(F[J.roll] + tilt, F[J.yaw], F[J.pitch] + dy * .5)
    if (this.half || bird <= .02 || this.pose === 'bird') this._half = this.half
    const half = bird > .02 ? this._half : 0, turn = half === 2 ? 1 - 2 * smooth(0, 1, bird) : 1 // the second wing: the hand turns over, 1 = as it was, -1 = the other hand
    B = this.old ? BODY.old : this.woman ? BODY.woman : BODY.me; lean48 = bird > .02 && !half || wolf > .02 || rab > .02; up = sy < 0 ? -1 : 1
    if (turn > 0) buildHand(out, F, elx - wx, ey, false, bird > .01 ? own('bird1', bird, -wx, -wy, 1) : rab > .01 ? own('rabbit', rab, -wx, -wy, 1) : wolf > .01 ? own('ear1', wolf, -wx + g * 18, -wy - g * 8, 1) : null)
    const inf = { ...info }
    if (turn > 0 && turn < 1) for (let i = 0; i < out.n; i++) { const a = out.a, o = i * 8; a[o] = (a[o] + wx) * turn - wx; a[o + 3] = (a[o + 3] + wx) * turn - wx }
    if (bird > .02 && half !== 1 && turn === 1 || turn <= 0) { // the other hand, mirrored, comes up from below and hooks its thumb into ours
      const o2 = this._o2; o2.n = 0; F[J.roll] += .05; buildHand(o2, F, elx - wx, ey, true, own('bird2', bird, -wx, -wy, -1))
      const down = half ? 0 : (1 - smooth(0, 1, bird)) * 900, a = o2.a, w2 = -wx - 0, k = turn < 0 ? -turn : 1
      out.n = Math.min(out.n, 48 - o2.n); const m = o2.n
      for (let i = 0; i < m && out.n < MAX_CAPS; i++) { const o = i * 8; out.cap(-a[o] + w2 - wx, a[o + 1] + down, a[o + 2], -a[o + 3] + w2 - wx, a[o + 4] + down, a[o + 5], a[o + 6], a[o + 7]); if (o2.arm[i]) out.mark() }
      if (half) { if (k < 1) for (let i = 0; i < out.n; i++) { const o = i * 8, a = out.a; a[o] = (a[o] + wx) * k - wx; a[o + 3] = (a[o + 3] + wx) * k - wx } for (const n of ['ix', 'tx', 'jx', 'mx', 'px']) inf[n] = n === 'mx' ? -info[n] : (-info[n] - wx) * k - wx; for (const n of ['iy', 'ty', 'jy', 'my', 'py']) inf[n] = info[n] }
      sortPalm(out)
    } else if (half) sortPalm(out)
    if (wolf > .02) { // second hand lies exactly behind the first: only its thumb shows, the other ear
      thumb(out, F, 12, 30, 0, 1, own('ear2', wolf, -wx + g * 24, -wy + g * 4, 1))
      // the arm behind ours makes the neck strong, its finger tips are the fur of the ruff
      const nl = Math.hypot(elx - wx, ely - wy), nx = (elx - wx) / nl, ny = (ely - wy) / nl, br = 1 + .05 * live * sinA(T * lerp(1.8, 9, g))
      out.cap(4, 10, 46, 4 + nx * 190, 10 + ny * 190, lerp(46, 62, wolf), 26, 0)
      for (let i = 0; i < 3; i++) { const d = 26 + i * 47, x = nx * d - 26 - i * 5, y = ny * d; out.cap(x, y, 24, x - (56 + i * 6) * wolf * br, y + 46 * wolf, 2.5, 16, 14 + i) }
      { const x = nx * 30 + 34, y = ny * 30 - 6; out.cap(x, y, 22, x + 50 * wolf * br, y + 36 * wolf, 2.5, 16, 17); out.cap(x + nx * 52 + 4, y + ny * 52, 18, x + nx * 52 + 4 + 50 * wolf * br, y + ny * 52 + 40 * wolf, 2.5, 16, 18) }
      let p = proj(-38, 150, 0); const cx = p.x, cy = p.y; p = proj(-33, 150 + 46 * wolf, 0); out.cap(cx, cy, 20, p.x, p.y, 17, 30, 0)
      const seg = (x0, y0, r0, x1, y1, r1, k, gr) => { let p = proj(x0, y0, 0); const a = p.x, b = p.y; p = proj(x1, y1, 0); out.cap(a, b, r0, p.x, p.y, r1, k, gr) }
      seg(0, 160, 26, lerp(2, -6, g), 160 + 128 * wolf, lerp(18, 16, g), 24, 0); seg(-14, 300, 13 * wolf, -27, 319, 9.5 * wolf, 10, 0)
      if (g > .05) { seg(14 - g * 10, 272, 8, 14 + 20 * g * wolf, 268, 1.2, 6, 19); seg(24 - g * 6, 232, 8, 26 + 19 * g * wolf, 228, 1.2, 6, 20) } // fangs
      sortPalm(out)
    }
    if (rab > .02) { // the second arm behind the first makes a chest, two of its fingers look out in front: the paws
      const pw = g * live * 9; out.cap(-4, -20, lerp(38, 54, rab), lerp(0, -14, rab), 138, lerp(46, 82, rab), 26, 0); sortPalm(out)
      for (let i = 0; i < 2; i++) { const y0 = -18 + i * 45, len = rab * (92 + i * 4), sw = pw * sinA(T * 15 + i * 2.6), x1 = -22 - len, y1 = y0 - 14 + sw; out.cap(-14, y0, 20, x1, y1, 16, 16, 14 + i); out.cap(x1, y1, 16.5, x1 - 16 * rab, y1 + 26 * rab + sw * .4, 13, 16, 14 + i) }
    }
    if (sci > .02) { // two rings of light for the grip and a rivet: the shadow of a hand that is a pair of scissors
      const seg = (x0, y0, r0, x1, y1, r1, k, gr) => { let p = proj(x0, y0, 0); const a = p.x, b = p.y; p = proj(x1, y1, 0); out.cap(a, b, r0, p.x, p.y, r1, k, gr) }, w = 40 * sci - 7 * g, e = 5 * g
      seg(44, 138, 17, 52 + w, 122, 15, 14, 14); seg(52 + w, 122, 15, 65 + w, 92, 14.5, 14, 14); seg(65 + w, 92, 14.5, 54 + w, 58, 15, 14, 14); seg(54 + w, 58, 15, 28, 42, 18, 14, 14); sortPalm(out)
      const r = Math.max(0, 19 * sci - this.blur * .12 / S); if (r > .3) { seg(35 + w, 104, r * .84, 33 + w, 78, r, 0, HOLE); seg(-77 + e, 96, r * .84, -74 + e, 70, r, 0, HOLE); seg(-3, 149, r * .28, -3, 148, r * .28, 0, HOLE) }
    }
    if (B.button) for (let i = 0; i < 2; i++) { const L = Math.hypot(elx - wx, ey), ux = (elx - wx) / L, uy = ey / L, d = 226 + i * 22, x = ux * d - uy * 24, x1 = turn < 0 ? -x - 2 * wx : x; out.cap(x1, uy * d + ux * 24, 3.4, x1 + 1, uy * d + ux * 24, 3.4, 0, HOLE); out.mark() } // two buttons: light through their holes
    const eye = clamp(q[J.eye])
    if (eye > .05 && (wolf > .3 || rab > .3)) {
      const blink = Math.pow(Math.max(0, sinA(T * .77) * sinA(T * .31 + 2)), 40) * live, r = Math.max(0, eye * (1 - blink) * (rab > .3 ? 5.2 : 4.4) - this.blur * .12 / S)
      if (r > .3) { const k = rab > .3 ? EYE.rabbit : EYE.wolf; let p = proj(k[0], k[1], 0); const a = p.x, b = p.y; p = proj(k[2], k[3], 0); out.cap(a, b, r, p.x, p.y, r * k[4], 0, HOLE) }
    }
    const mx = (inf.ix + inf.jx) / 2, my = (inf.iy + inf.jy) / 2, ml = Math.hypot(mx - inf.mx, my - inf.my) || 1, kx = lerp(inf.ix, mx + (mx - inf.mx) / ml * 13, sci), ky = lerp(inf.iy, my + (my - inf.my) / ml * 13, sci) // just in front of the blades, so that the light in the cut is never under them
    if (sci > 0) { wx += (-wx - kx) * sci; wy += (-wy - ky) * sci } // whoever cuts wants to cut exactly there
    B = BODY.me; lean48 = false; up = 1
    // to film space
    const c = this.caps, a = out.a, n = this.count = out.n, bb = this._bb, wide = Math.max(this.blur - 8, 0), Wx = X + wx * fl * S, Wy = Y + wy * sy * S, rc = cosA(rz), rs = sinA(rz); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9
    for (let i = 0; i < n; i++) {
      const o = i * 8, ra = c[o + 2] = a[o + 2] * S, rb = c[o + 5] = a[o + 5] * S; let ax = X + (a[o] + wx) * fl * S, ay = Y + (a[o + 1] + wy) * S, bx = X + (a[o + 3] + wx) * fl * S, by = Y + (a[o + 4] + wy) * S
      if (sy !== 1) { const v = out.arm[i] ? 1 : sy, w = out.arm[i] ? wy * sy : wy; ay = Y + (a[o + 1] + w) * v * S; by = Y + (a[o + 4] + w) * v * S }
      if (rz && !out.arm[i]) { let x = ax - Wx, y = ay - Wy; ax = Wx + x * rc - y * rs; ay = Wy + x * rs + y * rc; x = bx - Wx; y = by - Wy; bx = Wx + x * rc - y * rs; by = Wy + x * rs + y * rc }
      if (ov) { ay = FH - ay; by = FH - by }
      c[o] = ax; c[o + 1] = ay; c[o + 3] = bx; c[o + 4] = by
      c[o + 6] = a[o + 6] * S + (a[o + 7] === 0 ? 1.1 : .8) * wide; c[o + 7] = a[o + 7]
      const j = i * 4; bb[j] = Math.min(ax - ra, bx - rb); bb[j + 1] = Math.min(ay - ra, by - rb); bb[j + 2] = Math.max(ax + ra, bx + rb); bb[j + 3] = Math.max(ay + ra, by + rb)
      if (a[o + 7] !== HOLE) { x0 = Math.min(x0, bb[j]); y0 = Math.min(y0, bb[j + 1]); x1 = Math.max(x1, bb[j + 2]); y1 = Math.max(y1, bb[j + 3]) }
    }
    const m = 8 * S + wide * .6; this.box[0] = x0 - m; this.box[1] = y0 - m; this.box[2] = x1 + m; this.box[3] = y1 + m
    this._kx = 5 + wide * .55; this._soft = wide * wide * .09
    const f = (o, px, py) => { let x = X + (px + wx) * fl * S, y = Y + (py + wy) * sy * S; if (rz) { const a = x - Wx, b = y - Wy; x = Wx + a * rc - b * rs; y = Wy + a * rs + b * rc } o.x = x; o.y = ov ? FH - y : y }
    f(this.tip, inf.ix, inf.iy); f(this.palm, inf.px, inf.py); f(this.pinch, (inf.ix + inf.tx) / 2, (inf.iy + inf.ty) / 2); f(this.cut, kx, ky); f(this.at, -wx, -wy); if (this.fingers != null) f(this.pinch, -wx, -wy) // what it holds does not move while the fingers open
    if (q[J.level] > .8 && this.solid) { const t = this._tray, a = X - 170 * S * fl, b = X + (158 - 75 * lv) * S * fl; t.x0 = Math.min(a, b); t.x1 = Math.max(a, b); t.y = this.at.y; this.tray = t } else this.tray = null
    this.angle = Math.atan2(inf.mx * fl, (ov ? 1 : -1) * sy * inf.my) // 0 = fingers up, positive = clockwise
  }
  _setPoints() { const p = this._p; for (const o of [this.tip, this.palm, this.pinch, this.cut, this.at]) { o.x = p.x; o.y = this.over ? -400 : FH + 400 } }
  sdf(x, y) {
    const n = this.count; if (!n) return 1e5
    return this._field(x, y, true, null, n)
  }
  _field(x, y, holes, list, n) {
    const c = this.caps, kx = this._kx, e2 = this._soft; let palm = 1e5, res = 1e5, cur = 1e5, hole = 1e5, kw = 0, g = 0
    for (let i = 0; i < n; i++) {
      const o = (list ? list[i] : i) * 8, gi = c[o + 7]
      if (gi === HOLE) { if (holes) hole = Math.min(hole, capD(c, o, x, y, e2)); continue }
      const d = gi >= SLAB ? slabD(c, o, x, y) : capD(c, o, x, y, e2)
      if (gi === 0) { palm = smin(palm, d, c[o + 6]); continue }
      if (gi !== g) { if (g > 0) res = smin(res, smin(cur, palm, kw), kx); g = gi; cur = d; kw = c[o + 6] }
      else cur = smin(cur, d, Math.min(c[o + 6] * .16, 6))
    }
    if (g > 0) res = smin(res, smin(cur, palm, kw), kx)
    return Math.max(Math.min(res, palm), -hole)
  }
  shade(x, y) {
    if (!this.count) return 0
    const b = this.box, e = this.blur + 2; if (x < b[0] - e || y < b[1] - e || x > b[2] + e || y > b[3] + e) return 0
    const t = clamp(.5 - this.sdf(x, y) / (2 * Math.max(this.blur, .5)), 0, 1); return this.darkness * t * t * (3 - 2 * t)
  }
  // top edge at x: start just above the highest capsule that this column can meet and walk down the distance field
  floor(x) {
    const n = this.count, b = this.box; if (!n || x < b[0] || x > b[2]) return null
    const bb = this._bb, c = this.caps, L = this._near; let m = 0, y = 1e9, bot = -1e9
    for (let i = 0, j = 0; i < n; i++, j += 4) {
      const k = c[i * 8 + 6]; if (c[i * 8 + 7] === HOLE || x < bb[j] - k || x > bb[j + 2] + k) continue
      L[m++] = i; const top = c[i * 8 + 7] >= SLAB ? bb[j + 1] : capTop(c, i * 8, x, k * .55 + 1.5); if (top < y) y = top; if (bb[j + 3] > bot) bot = bb[j + 3]
    }
    if (!m || y > 1e8) return null
    y -= 1
    for (let s = 0; s < 60; s++) { const d = this._field(x, y, false, L, m); if (d < .15) return y + d; y += Math.max(d, .15); if (y > bot + 8) return null }
    return y
  }
}
// a height that is surely above one tapered capsule in the column x (1e9 when the column misses it):
// the circles that meet the column form an interval of the axis, and the highest circle top lies at one of its ends
function capTop(c, o, x, more) { // more = how far the soft unions can swell the shape
  const ax = c[o], ra = c[o + 2] + more, dx = c[o + 3] - ax, dr = c[o + 5] + more - ra; let t0 = 0, t1 = 1
  for (let s = -1; s <= 1; s += 2) { const p = s * (x - ax) - ra, m = s * dx + dr; if (Math.abs(m) < 1e-6) { if (p > 0) return 1e9 } else if (m > 0) t0 = Math.max(t0, p / m); else t1 = Math.min(t1, p / m) }
  if (t0 > t1) return 1e9
  const ay = c[o + 1], dy = c[o + 4] - ay; return Math.min(ay + dy * t0 - ra - dr * t0, ay + dy * t1 - ra - dr * t1)
}
// Thumb parts in the puppets, points seen from the target. Bird: linked thumbs are neck, head and beak and stay calm while the hands beat.
const EARW = [-.05, .3, .28, -.1], BLADE = [21, 17.5, 13, 4.6]
const OWN = {
  bird1: { p: [6, -84, 3, -128, -52, -120], r: [30, 25, 21, 22, 19, 4] }, bird2: { p: [-6, -84, -4, -122, -13, -134], r: [30, 25, 21, 22, 22, 20] },
  rabbit: { p: [-2, -20, -26, -6, -64, 5], r: [40, 60, 58, 47, 44, 25] },
  ear1: { p: [122, -58, 121, -104, 122, -158], r: [26, 31, 31, 20, 20, 4] }, ear2: { p: [156, -50, 160, -92, 168, -140], r: [26, 30, 30, 19, 19, 4] },
}
function own(name, w, ox, oy, m) { const o = OWN[name]; o.w = clamp(w); o.ox = ox; o.oy = oy; o.m = m; return o }
const TMP = new Float32Array(MAX_CAPS * 8), TMA = new Uint8Array(MAX_CAPS)
function sortPalm(out) { // palm capsules (group 0) must come first
  const a = out.a; let m = 0; for (let pass = 0; pass < 2; pass++) for (let i = 0; i < out.n; i++) if ((a[i * 8 + 7] === 0) === (pass === 0)) { TMP.set(a.subarray(i * 8, i * 8 + 8), m * 8); TMA[m++] = out.arm[i] }
  a.set(TMP.subarray(0, m * 8)); out.arm.set(TMA.subarray(0, m))
}
const EYE = { wolf: [-43, 126, -33, 150, .6], rabbit: [-20, 118, -20, 121, 1] }
const POSEBUF = new Float32Array(NJ)
let MADE = 0
const scaleOf = d => S_MIN * Math.pow(S_MAX / S_MIN, clamp(d, -.02, 1.02)), depthOf = s => Math.log(s / S_MIN) / Math.log(S_MAX / S_MIN)
export { scaleOf, depthOf }
export const RIG = { P, G, vec, setRot, buildHand, info, Out, J }

// ---- gestures: strokes in one axis that change direction
const track = () => ({ ext: 0, last: 0, dir: 0, n: 0, t: 0, travel: 0, init: false })
const reset = k => { k.n = 0; k.dir = 0; k.travel = 0; k.ext = k.last }
function stroke(k, v, t) {
  if (!k.init) { k.init = true; k.ext = k.last = v }
  k.travel += Math.abs(v - k.last); k.last = v
  if (t - k.t > .5) { k.n = 0; k.dir = 0; k.ext = v; k.travel = 0; k.t = t }
  const d = v - k.ext
  if (k.dir === 0) { if (Math.abs(d) > 22) { k.dir = Math.sign(d); k.n = 1; k.ext = v; k.t = t } }
  else if (d * k.dir > 0) { k.ext = v; if (Math.abs(d) > 1) k.t = t }
  else if (Math.abs(d) > 22) { k.dir = -k.dir; k.n++; k.ext = v; k.t = t }
  return k.n
}

// ---- where each pose is held: measured once on the rig itself, so that it always fits
const VEC = {}, GVEC = {}
function anchor(name, v, grip) {
  const o = new Out(); setRot(v[J.roll], v[J.yaw], v[J.pitch]); buildHand(o, v, v[J.el], 430, false, null); const i = info
  if (name === 'open' || name === 'fist' || (grip && (name === 'flat' || name === 'point'))) { v[J.ax] = (i.ix + i.tx) / 2; v[J.ay] = (i.iy + i.ty) / 2 }
  else if (name === 'point') { v[J.ax] = i.ix; v[J.ay] = i.iy }
  else if (name === 'flat') { v[J.ax] = -171; v[J.ay] = -24 }
  else if (name === 'wolf') { v[J.ax] = -170; v[J.ay] = -10 }
  else if (name === 'bird') { v[J.ax] = -14; v[J.ay] = -60 }
  else if (name === 'scissors') { v[J.ax] = (i.ix + i.jx) / 2; v[J.ay] = (i.iy + i.jy) / 2 - 13 }
  else { v[J.ax] = -40; v[J.ay] = -120 }
}
for (const n of POSES) { VEC[n] = vec(P[n]); GVEC[n] = vec(G[n]); anchor(n, VEC[n], false); anchor(n, GVEC[n], true) }
const FISTV = vec(FIST), LETV = vec(LET); anchor('fist', FISTV, true)

// ---------------------------------------------------------------- plain canvas: marching squares over the same field, cells in one path
export function drawHand2D(ctx, hand, step = 5) {
  if (!hand.count) return
  const b = hand.box, x0 = Math.max(b[0], -520), y0 = b[1], x1 = Math.min(b[2], 1720), y1 = Math.min(b[3], FH + 20), nx = Math.ceil((x1 - x0) / step) + 1, ny = Math.ceil((y1 - y0) / step) + 1
  if (nx < 2 || ny < 2) return
  let A = new Float32Array(nx), B = new Float32Array(nx); const row = (R, j) => { for (let i = 0; i < nx; i++) R[i] = hand.sdf(x0 + i * step, y0 + j * step) }
  row(A, 0); ctx.beginPath()
  for (let j = 0; j < ny - 1; j++) {
    row(B, j + 1); const y = y0 + j * step; let run = -1
    for (let i = 0; i < nx; i++) {
      const full = i < nx - 1 && A[i] < 0 && A[i + 1] < 0 && B[i] < 0 && B[i + 1] < 0
      if (full) { if (run < 0) run = i; continue }
      if (run >= 0) { ctx.rect(x0 + run * step, y, (i - run) * step, step + .3); run = -1 }
      if (i === nx - 1) break
      const v = [A[i], A[i + 1], B[i + 1], B[i]]; if (v[0] >= 0 && v[1] >= 0 && v[2] >= 0 && v[3] >= 0) continue
      const X = [0, 1, 1, 0], Y = [0, 0, 1, 1], x = x0 + i * step; let first = true
      const pt = (u, w) => { first ? ctx.moveTo(x + u * step, y + w * step) : ctx.lineTo(x + u * step, y + w * step); first = false }
      for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; if (v[k] < 0) pt(X[k], Y[k]); if ((v[k] < 0) !== (v[m] < 0)) { const t = v[k] / (v[k] - v[m]); pt(lerp(X[k], X[m], t), lerp(Y[k], Y[m], t)) } }
      ctx.closePath()
    }
    [A, B] = [B, A]
  }
  ctx.fill()
}
