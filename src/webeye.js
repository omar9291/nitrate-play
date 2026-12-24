// NITRATE, the browser eye: camera picture -> worker (web/eye/worker.js) -> 21 points. Works in every newer browser, no program needed.
//   const eye = new WebEye({ line(m), state(name, share), fail(kind, text) }); eye.open(); eye.close()
// The camera is only opened by open(). Pictures go from the camera to our own thread and are thrown away there. Nothing is stored, nothing is sent.
export const canOpenEye = () => !!(globalThis.isSecureContext && location.protocol.startsWith('http') && navigator.mediaDevices?.getUserMedia && globalThis.Worker && globalThis.createImageBitmap && globalThis.OffscreenCanvas)

export class WebEye {
  constructor(on) { this.on = on; this.over = true; this.stream = this.video = this.worker = null; this.busy = false; this.ready = ''; this.took = 0 }
  async open() {
    this.over = false; const { line, state, fail } = this.on, end = (kind, text) => { if (this.over) return; this.close(); fail(kind, text) }
    state('asking'); let s
    try { s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } } }) }
    catch (e) { return end(/NotAllowed|Security/.test(e.name) ? 'denied' : /NotFound|Overconstrained/.test(e.name) ? 'nocamera' : /NotReadable|Abort/.test(e.name) ? 'busy' : 'failed', e.name + ' ' + e.message) }
    if (this.over) { for (const t of s.getTracks()) t.stop(); return } // changed their mind while the browser was asking
    this.stream = s; for (const t of s.getVideoTracks()) t.addEventListener('ended', () => end('nocamera', 'the camera went away'))
    const v = this.video = document.createElement('video'); v.muted = v.playsInline = v.autoplay = true; v.setAttribute('aria-hidden', 'true'); v.style.cssText = 'position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:.01;pointer-events:none'; v.srcObject = s; document.body.append(v)
    v.play().catch(() => {}); state('loading', 0)
    const u = new URL('../eye/worker.js', import.meta.url), q = new URLSearchParams(location.search).get('eyeon'); if (q) u.searchParams.set('on', q)
    const w = this.worker = new Worker(u, { type: 'module' }); w.onerror = e => end('nolib', e.message || 'the eye did not start')
    w.onmessage = ({ data: m }) => {
      if (this.over) return
      if (m.error) return end(m.error, m.text); if (m.load) return state('loading', m.load); if (m.refused) return this.refused = m.refused
      if (m.ready) { this.ready = m.ready; state('on'); return this._watch(v, w) }
      this.busy = false; this.took += (m.ms - this.took) * .1; line(m); if (this.late) { const go = this.late; this.late = null; go() }
    }
  }
  _watch(v, w) {
    let seen = -1; const send = async t => { if (this.over || this.busy || v.readyState < 2) return; this.busy = true; let b; try { b = await createImageBitmap(v) } catch { this.busy = false; return } if (this.over) return b.close(); w.postMessage({ bmp: b, t }, [b]) }
    const frame = (now, meta) => { if (this.over) return; next(); const t = meta?.captureTime ?? now; if (this.busy) this.late = () => send(t); else send(t) } // still thinking about the last picture: the newest one waits, older ones are dropped
    const poll = () => { if (this.over) return; if (v.currentTime !== seen) { seen = v.currentTime; frame(performance.now()) } else next() }
    const next = v.requestVideoFrameCallback ? () => v.requestVideoFrameCallback(frame) : () => setTimeout(poll, 8); next()
  }
  close() {
    this.over = true; this.busy = false; this.late = null; for (const t of this.stream?.getTracks() || []) t.stop(); this.worker?.terminate()
    if (this.video) { this.video.srcObject = null; this.video.remove() } this.stream = this.video = this.worker = null
  }
}
