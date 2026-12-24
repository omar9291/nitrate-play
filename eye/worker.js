// NITRATE, the browser eye. Runs in a thread of its own: gets one camera picture, answers with 21 points per hand, forgets the picture.
// in  {bmp, t}                          out  {load: 0..1} while loading, {ready: 'GPU'|'CPU'}, {error, text}
//                                            {t: ms, a: width/height, hands: [{chir, conf, p: [[x, y, c] x 21]}], ms: time it took}   the same line as tools/eye/eye.swift
// The lock comes first: this thread can only read files of the film itself. Nothing can be sent anywhere.
const home = u => { try { const x = new URL(u, self.location.href); return x.protocol === 'blob:' || x.protocol === 'data:' || x.origin === self.location.origin } catch { return false } }
const get = self.fetch.bind(self), refused = []
const no = u => { refused.push(String(u).slice(0, 80)); return new TypeError('NITRATE keeps this thread inside the cinema') }
self.fetch = (u, o) => { const a = u instanceof Request ? u.url : u; return home(a) && !(o?.method && o.method !== 'GET') ? get(u, o) : Promise.reject(no(a)) }
const open = self.XMLHttpRequest?.prototype.open; if (open) self.XMLHttpRequest.prototype.open = function (m, u, ...r) { if (!home(u) || m.toUpperCase() !== 'GET') throw no(u); return open.call(this, m, u, ...r) }
for (const n of ['WebSocket', 'WebSocketStream', 'WebTransport', 'EventSource', 'RTCPeerConnection', 'BroadcastChannel']) if (n in self) self[n] = undefined

const LIB = new URL('../vendor/mediapipe/', import.meta.url).href, WASM = 13793942, MODEL = 7819105
let eye = null, last = 0

async function load() {
  let got = 0, told = 0; const tell = n => { got += n; const p = Math.min(.99, got / (WASM + MODEL)); if (p - told > .01) { told = p; postMessage({ load: p }) } }
  const file = async name => {
    const r = await fetch(LIB + name); if (!r.ok) throw Error(name + ' ' + r.status)
    if (!r.body) { const b = new Uint8Array(await r.arrayBuffer()); tell(b.length); return b }
    const parts = [], R = r.body.getReader(); let n = 0; for (;;) { const { done, value } = await R.read(); if (done) break; parts.push(value); n += value.length; tell(value.length) }
    const all = new Uint8Array(n); let o = 0; for (const p of parts) { all.set(p, o); o += p.length } return all
  }
  const [{ HandLandmarker }, wasm, model] = await Promise.all([import(LIB + 'vision_bundle.mjs'), file('vision_wasm_module_internal.wasm'), file('hand_landmarker.task')])
  const bin = URL.createObjectURL(new Blob([wasm], { type: 'application/wasm' })), want = new URL(self.location.href).searchParams.get('on'); let why
  for (const delegate of want ? [want] : ['GPU', 'CPU']) try {
    eye = await HandLandmarker.createFromOptions({ wasmLoaderPath: LIB + 'vision_wasm_module_internal.js', wasmBinaryPath: bin }, { baseOptions: { modelAssetBuffer: model.slice(), delegate }, runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: .5, minHandPresenceConfidence: .5, minTrackingConfidence: .5 })
    const c = new OffscreenCanvas(64, 48); c.getContext('2d').fillRect(0, 0, 64, 48); eye.detectForVideo(c, last = 1) // the first look is slow, it happens here
    URL.revokeObjectURL(bin); return postMessage({ ready: delegate })
  } catch (e) { why = e; try { eye?.close() } catch {} eye = null }
  throw why
}

onmessage = e => {
  const { bmp, t, ask } = e.data; if (ask) return postMessage({ refused }); if (!eye) { bmp?.close(); return postMessage({ t, a: 4 / 3, hands: [], ms: 0 }) }
  const t0 = performance.now(), a = bmp.width / bmp.height; let r
  try { r = eye.detectForVideo(bmp, last = Math.max(last + 1, Math.round(t))) } catch (x) { bmp.close(); return postMessage({ error: 'failed', text: String(x?.message || x) }) } bmp.close()
  const hands = r.landmarks.map((p, i) => { const h = r.handedness[i]?.[0], c = +(h?.score ?? .9).toFixed(2)
    return { chir: h?.categoryName === 'Left' ? 'right' : 'left', conf: c, p: p.map(q => [1 - q.x, q.y, q.x < -.02 || q.x > 1.02 || q.y < -.02 || q.y > 1.02 ? .3 : c]) } }) // mirrored like a mirror. Points outside the picture are only guessed
  postMessage({ t, a, hands, ms: performance.now() - t0 })
}
load().catch(e => postMessage({ error: 'nolib', text: String(e?.message || e) }))
