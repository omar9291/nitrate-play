// NITRATE, the browser eye. Runs in a thread of its own: gets one camera picture, answers with 21 points per hand, forgets the picture.
// in  {bmp, t}                          out  {load: 0..1} while loading, {ready: 'GPU'|'CPU'}, {error, text}
//                                            {t: ms, a: width/height, hands: [{chir, conf, p: [[x, y, c] x 21]}], ms: time it took, light: 0..1, how: 'track'|'search'|'crop'}   the same line as tools/eye/eye.swift
//                                            conf = how sure the net is that this IS a hand. light = mean brightness of the picture. how = which way the hand was looked for
// The lock comes first: this thread can only read files of the film itself. Nothing can be sent anywhere.
const home = u => { try { const x = new URL(u, self.location.href); return x.protocol === 'blob:' || x.protocol === 'data:' || x.origin === self.location.origin } catch { return false } }
const get = self.fetch.bind(self), refused = []
const no = u => { refused.push(String(u).slice(0, 80)); return new TypeError('NITRATE keeps this thread inside the cinema') }
self.fetch = (u, o) => { const a = u instanceof Request ? u.url : u; return home(a) && !(o?.method && o.method !== 'GET') ? get(u, o) : Promise.reject(no(a)) }
const open = self.XMLHttpRequest?.prototype.open; if (open) self.XMLHttpRequest.prototype.open = function (m, u, ...r) { if (!home(u) || m.toUpperCase() !== 'GET') throw no(u); return open.call(this, m, u, ...r) }
for (const n of ['WebSocket', 'WebSocketStream', 'WebTransport', 'EventSource', 'RTCPeerConnection', 'BroadcastChannel']) if (n in self) self[n] = undefined

const LIB = new URL('../vendor/mediapipe/', import.meta.url).href, WASM = 13793942, MODEL = 7819105
// take = a new hand has to look this much like a hand, keep = a hand that is followed only this much, find = how weak a palm may be to be worth a look, doubt = below this a followed hand is compared with what lies beside it, other = what a second hand needs, second = every n-th picture looks for another hand, memory = ms the last place is remembered
// sure and again: a hand close to the lens has its wrist outside the picture, and then the finder's square sits too low and the second net says no. When the finder was this sure, the second net gets one more look with the square it asks for itself, and must then be this sure
// hand and proof = a face, an elbow or a lamp looks like a hand for one picture and then only half. So everything new has to be better than 'hand' until that adds up to 'proof' (a real hand: two pictures), before anybody hears of it. Whoever has proved it once may look bad for a second. faint = the same in a dark room, where a real hand often gives only .55. Measured on a recording from a dark room: what was no hand gave .47 on average
// dark = below this brightness the finder gets a calm picture: blend = share of the newest picture, soft = blur, bright and gain = how much brighter. slow = ms: a look that takes longer than this means a slow computer
const K = { take: .5, keep: .3, find: .2, doubt: .72, other: .65, second: 3, sure: .7, again: .7, memory: 2500, hand: .62, faint: .5, proof: .45, dark: .3, blend: .3, soft: 1.5, bright: .3, gain: 2, slow: 14 }
let eye = null

// ---- MediaPipe's own two nets, each with a door of its own. find = where are palms (square around each of them), read = 21 points inside a square, with the answer to "is this a hand at all".
// Google's ready made HandLandmarker hides that answer and runs the finder only over the whole picture, with one fixed plan. So the graph is written here, in protobuf by hand.
const cat = a => { const o = new Uint8Array(a.reduce((s, b) => s + b.length, 0)); let k = 0; for (const b of a) { o.set(b, k); k += b.length } return o }
const num = n => { const o = []; do { const b = n % 128; n = Math.floor(n / 128); o.push(n ? b | 128 : b) } while (n); return Uint8Array.from(o) }
const msg = (f, b) => cat([num(f * 8 + 2), num(b.length), b]), str = (f, s) => msg(f, new TextEncoder().encode(s)), int = (f, v) => cat([num(f * 8), num(v)]), flt = (f, v) => cat([num(f * 8 + 5), new Uint8Array(new Float32Array([v]).buffer)])
const dec = u => { const d = new DataView(u.buffer, u.byteOffset, u.length), o = {}; let i = 0; const V = () => { let r = 0, m = 1, b; do { b = u[i++]; r += (b & 127) * m; m *= 128 } while (b & 128); return r }
  while (i < u.length) { const t = V(), w = t & 7; let v; if (w === 5) { v = d.getFloat32(i, true); i += 4 } else if (w === 2) { const n = V(); v = u.subarray(i, i + n); i += n } else if (w === 1) i += 8; else v = V(); (o[Math.floor(t / 8)] ??= []).push(v) } return o }
const box = b => { const d = dec(b); return { x: d[1]?.[0] ?? 0, y: d[2]?.[0] ?? 0, h: d[3]?.[0] ?? 0, w: d[4]?.[0] ?? 0, r: d[5]?.[0] ?? 0 } }

function nets(M, model, delegate) {
  const f = {}, v = new DataView(model.buffer, model.byteOffset, model.length) // the .task file is a zip without compression
  for (let i = 0; i < model.length - 30;) { if (v.getUint32(i, true) !== 0x04034b50) { i++; continue } const n = v.getUint32(i + 18, true), l = v.getUint16(i + 26, true), at = i + 30 + l + v.getUint16(i + 28, true); f[new TextDecoder().decode(model.subarray(i + 30, i + 30 + l))] = model.subarray(at, at + n); i = at + n }
  const base = n => msg(1, cat([msg(1, msg(1, f[n])), int(2, 0), msg(3, msg(delegate === 'GPU' ? 2 : 4, new Uint8Array(0)))])), T = 'mediapipe.tasks.vision.', G = {}, bad = [], name = (s, go) => { const p = M.stringToNewUTF8(s); go(p); M._free(p) }
  const node = (calc, ins, outs, ext, opt) => msg(1, cat([str(2, T + calc), ...ins.map(s => str(3, s)), ...outs.map(s => str(4, s)), msg(7, msg(ext, cat(opt)))]))
  const graph = cat([
    node('hand_detector.HandDetectorGraph', ['IMAGE:pic_a', 'NORM_RECT:box_a'], ['PALM_DETECTIONS:palms', 'HAND_RECTS:boxes'], 464864288, [base('hand_detector.tflite'), flt(2, K.find), int(3, 4)]),
    node('hand_landmarker.SingleHandLandmarksDetectorGraph', ['IMAGE:pic_b', 'HAND_RECT:box_b'], ['LANDMARKS:points', 'HAND_RECT_NEXT_FRAME:next', 'PRESENCE_SCORE:sure', 'HANDEDNESS:side'], 474472470, [base('hand_landmarks_detector.tflite'), flt(2, .05)]),
    ...['pic_a', 'box_a', 'pic_b', 'box_b'].map(s => str(10, s)), ...['palms', 'boxes', 'points', 'next', 'sure', 'side'].map(s => str(15, s))])
  M.canvas = new OffscreenCanvas(1, 1); M._setAutoRenderToScreen(0); M.errorListener = (c, t) => bad.push(t); M.simpleListeners = {}; M.emptyPacketListeners = {}
  const on = (s, kind, go) => { M.simpleListeners[s] = go; name(s, p => M[`_attach${kind}Listener`](p, false)) }, list = (s, go) => on(s, 'ProtoVector', (b, done) => { if (!done) G[s].push(go(b)) })
  list('palms', b => { const d = dec(b)[3]?.[0]; return d?.length ? new DataView(d.buffer, d.byteOffset).getFloat32(0, true) : d ?? .5 }); list('boxes', box); on('sure', 'Float', x => { G.sure = x }); on('next', 'Proto', b => { G.next = box(b) })
  on('points', 'Proto', b => { G.points = dec(b)[1].map(q => { const d = dec(q); return [d[1]?.[0] ?? 0, d[2]?.[0] ?? 0] }) }); on('side', 'Proto', b => { const c = dec(dec(b)[1][0]); G.left = (new TextDecoder().decode(c[3]?.[0]) === 'Left' ? 1 : -1) * (c[2]?.[0] ?? .5) })
  const check = () => { if (bad.length) throw Error(bad.splice(0).join(' ').slice(0, 300)) }; let t = 1, gl
  M._registerModelResourcesGraphService(); { const p = M._malloc(graph.length); M.HEAPU8.set(graph, p); M._changeBinaryGraph(graph.length, p); M._free(p) } check()
  const run = (pic, r, a) => {
    t++; const b = cat([flt(1, r.x), flt(2, r.y), flt(3, r.h), flt(4, r.w), flt(5, r.r || 0)]), at = M._malloc(b.length); M.HEAPU8.set(b, at); name('mediapipe.NormalizedRect', k => name('box_' + a, s => M._addProtoToInputStream(at, b.length, k, s, t))); M._free(at)
    name('pic_' + a, s => { M._bindTextureToStream(s); gl ??= M.canvas.getContext('webgl2') || M.canvas.getContext('webgl'); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pic); if (M.canvas.width !== pic.width || M.canvas.height !== pic.height) { M.canvas.width = pic.width; M.canvas.height = pic.height } M._addBoundTextureAsImageToStream(s, pic.width, pic.height, t) })
    M._waitUntilIdle(); check()
  }
  return {
    canvas: M.canvas, find(pic, r) { G.palms = []; G.boxes = []; run(pic, r, 'a'); return G.boxes.map((q, i) => ({ ...q, s: G.palms[i] })) },
    read(pic, r) { G.points = G.next = null; G.sure = G.left = 0; run(pic, r, 'b'); return { p: G.points, next: G.next, s: G.points ? G.sure : 0, left: G.left } },
  }
}

async function load() {
  let got = 0, told = 0; const tell = n => { got += n; const p = Math.min(.99, got / (WASM + MODEL)); if (p - told > .01) { told = p; postMessage({ load: p }) } }
  const file = async name => {
    const r = await fetch(LIB + name); if (!r.ok) throw Error(name + ' ' + r.status)
    if (!r.body) { const b = new Uint8Array(await r.arrayBuffer()); tell(b.length); return b }
    const parts = [], R = r.body.getReader(); let n = 0; for (;;) { const { done, value } = await R.read(); if (done) break; parts.push(value); n += value.length; tell(value.length) }
    const all = new Uint8Array(n); let o = 0; for (const p of parts) { all.set(p, o); o += p.length } return all
  }
  const [{ default: Factory }, wasm, model] = await Promise.all([import(LIB + 'vision_wasm_module_internal.js'), file('vision_wasm_module_internal.wasm'), file('hand_landmarker.task')])
  const bin = URL.createObjectURL(new Blob([wasm], { type: 'application/wasm' })), want = new URL(self.location.href).searchParams.get('on'); let why
  for (const delegate of want ? [want] : ['GPU', 'CPU']) try {
    const e = nets(await Factory({ locateFile: () => bin }), model, delegate), c = new OffscreenCanvas(64, 48); c.getContext('2d').fillRect(0, 0, 64, 48); e.find(c, ALL); e.read(c, ALL) // the first look is slow, it happens here
    e.canvas.addEventListener('webglcontextlost', () => { eye = null; postMessage({ error: 'lost', text: 'the graphics chip was taken away' }) })
    URL.revokeObjectURL(bin); eye = e; return postMessage({ ready: delegate })
  } catch (e) { why = e }
  throw why
}

// ---- following and searching
const ALL = { x: .5, y: .5, w: 1, h: 1, r: 0 }, PALM = [0, 5, 9, 13, 17]
let T = [], lost = null, turn = 0, light = -1, last = 0, W = 640, H = 480, small, soft, pile, fresh = true, cost = 8, looks = 3, spot = 0 // T = hands that are followed, lost = the last one that got away, cost = ms of one look through a net, looks = how many of them one picture may take
const len = (p, a, b) => Math.hypot((p[a][0] - p[b][0]) * W, (p[a][1] - p[b][1]) * H), mid = p => PALM.reduce((c, k) => [c[0] + p[k][0] * W / 5, c[1] + p[k][1] * H / 5], [0, 0])
const size = p => Math.max(len(p, 0, 9), len(p, 0, 5), len(p, 0, 17), len(p, 5, 17) * 1.35) // length of the palm in pixels, also when it is tipped or edge on
const square = (x, y, px, r = 0) => ({ x: x / W, y: y / H, w: px / W, h: px / H, r })
// 21 points that no hand can make: all in a heap, or a finger longer than two palms
function odd(p, r) { const s = size(p); if (s < 9 || s < r.w * W * .1) return true; for (let f = 0; f < 5; f++) { const a = f * 4 + 1; if (len(p, a, a + 1) + len(p, a + 1, a + 2) + len(p, a + 2, a + 3) > s * 1.9) return true } return false }
function take(q, t, old) {
  const c = mid(q.p), k = old || { v: [0, 0], left: q.left, born: t, seen: t, ok: t }, dt = Math.max(8, t - k.seen), need = fresh ? K.hand : K.faint
  if (old && dt < 200) for (const i of [0, 1]) k.v[i] += ((c[i] - k.c[i]) / dt - k.v[i]) * .7; else k.v = [0, 0]
  k.left += (q.left - k.left) * (old ? .25 : 1); k.p = q.p; k.r = q.next; k.c = c; k.e = old ? k.e + (q.s - k.e) * .3 : q.s; k.proof = Math.max(0, Math.min(1.2, (k.proof || 0) + (q.s - need) * (k.sure && q.s < need ? .2 : 1))); k.sure = k.sure ? k.proof > 0 : k.proof >= K.proof; k.s = q.s; k.raw = q.raw; k.size = size(q.p); k.seen = t; return k
}
const ahead = (k, t) => { const dt = Math.min(120, t - k.seen), x = k.v[0] * dt * .7, y = k.v[1] * dt * .7, g = 1 + Math.min(.35, Math.hypot(x, y) / k.size * .5); return { x: k.r.x + x / W, y: k.r.y + y / H, w: k.r.w * g, h: k.r.h * g, r: k.r.r } } // where it will be by now, the square a little wider when it is fast
// one hand found twice? Distance of the palms plus mean distance of the points, in palms. Measured: a small hand counted twice gives up to 1.4, two real hands crossing each other at least 1.7
const same = (a, b) => Math.hypot(a.c[0] - b.c[0], a.c[1] - b.c[1]) + a.p.reduce((s, q, i) => s + Math.hypot((q[0] - b.p[i][0]) * W, (q[1] - b.p[i][1]) * H), 0) / 21 < 1.5 * Math.min(a.size, b.size)

// a dark picture is full of grain, and the finder is blind for palms in grain (the second net is not). So it gets a calm picture: the last few laid over each other at half size, a little soft, a little brighter
// While a hand is followed the pile moves along with it, so the hand stays sharp and the wall behind it gets smeared
function calm(bmp, dx, dy) {
  const w = W >> 1, h = H >> 1, ctx = () => { const g = new OffscreenCanvas(w, h).getContext('2d', { alpha: false }); g.imageSmoothingQuality = 'medium'; return g }, A = pile?.canvas.width === w && pile.canvas.height === h ? pile : (soft = ctx(), fresh = true, pile = ctx()), B = soft
  if (!fresh && Math.abs(dx) + Math.abs(dy) > .6) { A.globalAlpha = 1; A.drawImage(A.canvas, dx / 2, dy / 2) } A.globalAlpha = fresh ? 1 : K.blend; A.drawImage(bmp, 0, 0, w, h); fresh = false; B.globalCompositeOperation = 'source-over'; [[0, 0], [K.soft, 0], [-K.soft, 0], [0, K.soft], [0, -K.soft]].forEach(([x, y], i) => { B.globalAlpha = 1 / (i + 1); B.drawImage(A.canvas, x, y) })
  B.globalAlpha = 1; const g = Math.min(K.gain, K.bright / Math.max(.02, light)); if (g > 1.05) { const v = Math.round(255 * (1 - 1 / g)); B.globalCompositeOperation = 'color-dodge'; B.fillStyle = `rgb(${v},${v},${v})`; B.fillRect(0, 0, w, h) } return B.canvas
}
function look(bmp, t) {
  W = bmp.width; H = bmp.height; if (t - last > 1500) { T = []; lost = null; fresh = true } last = t; turn++; let how = 'track', left = turn % 3 ? looks : 3 // also a slow computer gets three looks now and then, or it would never see a second hand
  if (light < 0 || turn % 8 === 0) { small ??= new OffscreenCanvas(16, 12).getContext('2d', { willReadFrequently: true }); small.drawImage(bmp, 0, 0, 16, 12); const d = small.getImageData(0, 0, 16, 12).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; s /= 192 * 255; light = light < 0 ? s : light + (s - light) * .3 }
  const dim = light < K.dark, m = T[0], d = m ? Math.min(120, t - m.seen) : 0, still = dim ? calm(bmp, d && m.v[0] * d, d && m.v[1] * d) : bmp; fresh = !dim
  const round = (k, more = 0) => !dim && k.size > H * .1 ? ALL : square(k.c[0], k.c[1], k.size * (4.5 + more), turn % 3 ? k.r.r : 0) // the surroundings of a hand. A big one in good light is found in the whole picture
  let weak = null; const seen = [], add = (q, old, heir) => { const k = take(q, t, old); if (!old && heir?.sure && t - heir.seen < 600 && Math.hypot(k.c[0] - heir.c[0], k.c[1] - heir.c[1]) < 2.5 * heir.size && q.s > K.take) { k.sure = true; k.proof = Math.max(.3, heir.proof * .6) } if (!T.includes(k)) T.push(k); seen.push(k); return k } // heir = the hand that was here a moment ago does not have to prove itself again
  const net = (f, pic, r) => { left--; const a = performance.now(), q = eye[f](pic, r); cost += (performance.now() - a - cost) * .05; return q }
  const read = (r, min, k) => { // in the dark there are two pictures to choose from: the calm one is better for a still hand, the raw one for a fast hand. The one that worked last comes first
    for (const pic of !dim ? [bmp] : k?.raw ? [bmp, still] : [still, bmp]) { if (left < 1) return null; const q = net('read', pic, r); if (q.p && q.s >= min && !odd(q.p, r)) { q.raw = pic === bmp; return q } if (q.p && q.s > .1) weak = q.next } return null }
  // the finder over one piece of the picture, then the best places through the second net. near = the place where the hand was, old = a doubtful hand that may be replaced
  const search = (area, tries, { near, old, heir, min = K.take } = {}) => {
    if (left < 2) return 0; const far = b => near ? Math.hypot(b.x * W - near[0], b.y * H - near[1]) : -b.s, l = net('find', still, area).filter(b => !seen.some(k => k !== old && Math.hypot(b.x * W - k.r.x * W, b.y * H - k.r.y * H) < k.size * .6)).sort((a, b) => far(a) - far(b)); let n = 0
    for (const b of l.slice(0, tries)) { weak = null; let q = read(b, min); if (!q && weak && b.s > K.sure) { left++; q = read(weak, Math.max(min, K.again)) } if (!q || seen.length > 1 && !old) continue; const c = { p: q.p, c: mid(q.p), size: size(q.p) }; if (seen.some(k => k !== old && same(k, c))) continue; if (old) { T.splice(T.indexOf(old), 1); seen.splice(seen.indexOf(old), 1) } add(q, null, old || heir || lost); lost = null; n++; if (old) break } return n }
  for (const k of [...T]) { const q = read(ahead(k, t), K.keep, k); if (q) add(q, k) }
  for (const k of [...T]) if (!seen.includes(k)) { // just slipped away: look again at once, with a closer and upright piece around the place
    T.splice(T.indexOf(k), 1); if (k.trial) continue; if (!seen.length && search(round(k), 1, { near: k.c, heir: k })) how = 'crop'; else if (k.sure && (!lost || k.born < lost.born || t - lost.seen > 500)) lost = k }
  if (T.length === 2 && same(T[0], T[1])) { const i = T[0].s < T[1].s ? 0 : 1; seen.splice(seen.indexOf(T[i]), 1); T.splice(i, 1) }
  if (lost && t - lost.seen > K.memory) lost = null
  if (!seen.length) { // nobody. Every picture tries something else: the last place, all of it, one of six pieces (a small hand is twice as big in there, and grain hurts less)
    how = 'search'; const k = lost, n = turn % 4, piece = i => dim ? square([.5, .24, .76][i % 3] * W, (i % 6 < 3 ? .32 : .68) * H, H * .62) : square([.5, .28, .72][i % 3] * W, (i % 6 < 3 ? .375 : .625) * H, H * .75)
    if (k && t > k.seen) { // it was here a moment ago
      if (n === 0) { const q = read(k.r, K.take); if (q) { add(q, null, lost); lost = null; how = 'crop' } } else if (n === 2 || dim) { if (search(round(k, (t - k.seen) / 400), 1, { near: k.c })) how = 'crop' } }
    if (!seen.length && (turn % 2 || k && !dim)) search(ALL, 2)
    while (!seen.length && left > 1) if (search(piece(spot++ % 6), 1)) how = 'crop'
  } else {
    const k = seen.find(k => k.e < K.doubt); if (k && turn % 2) { if (search(square(k.c[0], k.c[1], k.size * 4.5), 1, { near: k.c, old: k, min: Math.max(K.take, k.s + .12) })) how = 'crop' } // a hand that hardly looks like one: maybe the real one is right beside it
    else if (seen.length < 2 && !seen[0].sure) search(ALL, 2) // only something doubtful so far: keep looking everywhere
    else if (seen.length < 2 && turn % K.second === 0) search(turn % (K.second * 2) ? ALL : square(seen[0].c[0], seen[0].c[1], seen[0].size * 5), 1, { min: K.other })
  }
  // a second hand is only told when it has been one for three pictures, things on a shelf are not that good at it
  if (seen.length > 1) { const k = seen[0].born <= seen[1].born ? seen[1] : seen[0]; if (k.born === t) k.trial = k.s > .9 || !seen.some(q => q !== k && q.sure) ? 1 : 3; if (k.trial) { if (k.s >= K.other) k.trial--; else { T.splice(T.indexOf(k), 1); seen.splice(seen.indexOf(k), 1) } } } else if (seen[0]) seen[0].trial = 0
  looks = cost > K.slow ? 2 : 3
  return { how, hands: seen.filter(k => !k.trial && k.sure).map(k => { const c = +k.s.toFixed(2); return { chir: k.left > 0 ? 'right' : 'left', conf: c, p: k.p.map(q => [1 - q[0], q[1], q[0] < -.02 || q[0] > 1.02 || q[1] < -.02 || q[1] > 1.02 ? .3 : c]) } }) } // mirrored like a mirror. Points outside the picture are only guessed
}

onmessage = e => {
  const { bmp, t, ask } = e.data; if (ask) return postMessage({ refused }); if (!eye) { bmp?.close(); return postMessage({ t, a: 4 / 3, hands: [], ms: 0 }) }
  const t0 = performance.now(), a = bmp.width / bmp.height; let r
  try { r = look(bmp, t) } catch (x) { bmp.close(); return postMessage({ error: 'failed', text: String(x?.message || x) }) } bmp.close()
  postMessage({ t, a, hands: r.hands, ms: performance.now() - t0, light: +light.toFixed(3), how: r.how })
}
load().catch(e => postMessage({ error: 'nolib', text: String(e?.message || e) }))
