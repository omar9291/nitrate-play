// NITRATE, the browser eye: camera picture -> worker (web/eye/worker.js) -> 21 points. Works in every newer browser, no program needed.
//   const eye = new WebEye({ line(m), state(name, share), fail(kind, text) }); eye.open(); eye.close()
// In the Mac app (nitrate:, app/main.swift) macOS has asked once, so a lost camera may be opened again there.
// The camera is only opened by open(). Pictures go from the camera to our own thread and are thrown away there. Nothing is stored, nothing is sent.
// A watchdog looks after it twice a second: an answer that never comes, a dead thread, a lost graphics chip, a computer that slept, a camera that stopped sending. All of that is repaired without a word and without asking for the camera again.
export const canOpenEye = () => !!(globalThis.isSecureContext && /^(http|nitrate)/.test(location.protocol) && navigator.mediaDevices?.getUserMedia && globalThis.Worker && globalThis.createImageBitmap && globalThis.OffscreenCanvas)
const WANT = { audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } } }
const TICK = 400, SILENT = 1500, FIRST = 6000, QUIET = 900, STALLED = 2000, STUCK = 30000 // ms: watchdog, no answer for one picture, the same for the first picture of a thread, no new picture from the camera (play again), still none (start over), no progress while loading

export class WebEye {
  constructor(on) { this.on = on; this.over = true; this.stream = this.video = this.worker = null; this.busy = false; this.ready = ''; this.took = 0; this.light = -1; this.repairs = []; this._cpu = false; this._run = 0 }
  _end(kind, text) { if (this.over) return; this.close(); this.on.fail(kind, text) }
  async open() {
    this.over = false; const run = ++this._run, { state } = this.on
    state('asking'); let s
    try { s = await navigator.mediaDevices.getUserMedia(WANT) }
    catch (e) { if (run === this._run) this._end(/NotAllowed|Security/.test(e.name) ? 'denied' : /NotFound|Overconstrained/.test(e.name) ? 'nocamera' : /NotReadable|Abort/.test(e.name) ? 'busy' : 'failed', e.name + ' ' + e.message); return }
    if (this.over || run !== this._run) { for (const t of s.getTracks()) t.stop(); return } // changed their mind while the browser was asking
    const v = this.video = document.createElement('video'); v.muted = v.playsInline = v.autoplay = true; v.setAttribute('aria-hidden', 'true'); v.style.cssText = 'position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:.01;pointer-events:none'; document.body.append(v)
    this._film(s); state('loading', 0); this._thread(); this._watch(v)
    this._tick = performance.now(); this._dog = setInterval(() => this._look(), TICK); this._seen = () => { if (!document.hidden) this._wake() }; document.addEventListener('visibilitychange', this._seen)
  }
  // ---- the camera
  _film(s) {
    this.stream = s; this._dim = 0; this._helped = false
    for (const t of s.getVideoTracks()) { t.addEventListener('ended', () => { if (this.stream === s) this._again() }); t.addEventListener('unmute', () => { if (this.stream === s) this._wake() }) }
    this.video.srcObject = s; this.video.play().catch(() => {}); this._frame = performance.now(); this._nudged = 0
  }
  // the camera went away (sleep, another program, a loose plug). It is opened again only where the browser does not have to ask the player again
  async _again(soft) {
    if (this.over || this._opening) return; this._opening = true; const run = this._run; let s = null, may = ''; try { may = globalThis.NITRATE_APP ? 'granted' : (await navigator.permissions.query({ name: 'camera' })).state } catch {}
    for (let i = 0; i < 6 && !s && may === 'granted' && !this.over && run === this._run; i++) { if (i) await new Promise(r => setTimeout(r, 700)); if (this.over || run !== this._run) break; try { s = await navigator.mediaDevices.getUserMedia(WANT) } catch (e) { if (/NotAllowed|Security/.test(e.name)) break } }
    if (run !== this._run || this.over) { for (const t of s?.getTracks() || []) t.stop(); return } // closed in the meantime, a newer open() has its own
    this._opening = false; if (!s) return soft || this._end('nocamera', 'the camera went away'); const old = this.stream; this._film(s); for (const t of old?.getTracks() || []) t.stop()
  }
  _wake() { if (this.over || !this.video) return; const now = performance.now(); if (this.busy) this._asked = now; this._frame = now; this._nudged = 0; this._tick = now; this.video.play().catch(() => {}); this._next?.() }
  // dark room: ask the camera for more light, once, and only a camera that offers it
  _dark(light) {
    this.light = light; this._dim = light < .16 ? this._dim + 1 : 0; if (this._helped || this._dim < 45) return; this._helped = true
    const t = this.stream?.getVideoTracks()[0], c = t?.getCapabilities?.() || {}, k = c.exposureCompensation, b = c.brightness, set = k && k.max > 0 ? { exposureCompensation: Math.min(k.max, 1.5) } : b && b.max > b.min ? { brightness: b.min + (b.max - b.min) * .7 } : null
    if (set) t.applyConstraints({ ...WANT.video, advanced: [set] }).catch(() => {})
  }
  // ---- the thread
  _thread() {
    this.worker?.terminate(); this.busy = false; this.late = null; this._up = false; this._first = true; this._load = performance.now()
    const u = new URL('../eye/worker.js', import.meta.url), q = this._cpu ? 'CPU' : new URLSearchParams(location.search).get('eyeon'); if (q) u.searchParams.set('on', q)
    const w = this.worker = new Worker(u, { type: 'module' }), { line, state } = this.on; w.onerror = e => { if (this.worker === w) this._repair('nolib', e.message || 'the eye did not start') }
    w.onmessage = ({ data: m }) => {
      if (this.over || this.worker !== w) return
      if (m.error) return this._repair(m.error, m.text); if (m.load) { this._load = performance.now(); if (!this.ready) state('loading', m.load); return } if (m.refused) return this.refused = m.refused
      if (m.ready) { const again = this.ready; this.ready = m.ready; this._up = true; this._frame = performance.now(); if (!again) state('on'); return this._next?.() }
      this.busy = this._first = false; this.took += (m.ms - this.took) * .1; if (m.light >= 0) this._dark(m.light); line(m); if (this.late) { const go = this.late; this.late = null; go() }
    }
  }
  // a new thread for the same camera. When the graphics chip fails twice within a minute (or anything three times) it is left alone, the fifth time it is over. Before the eye was ever open a fault is told at once
  _repair(kind, text) {
    if (this.over) return; const now = performance.now(), l = this.repairs = this.repairs.filter(r => now - r.at < 60000); l.push({ at: now, kind, text }); if (!this.ready || l.length > 4) return this._end(kind === 'nolib' ? 'nolib' : 'failed', text)
    console.info('camera hand: ' + kind + ', ' + text + '. A new eye is put in'); if (l.filter(r => /lost|failed/.test(r.kind)).length > 1 || l.length > 2 && kind !== 'nolib') this._cpu = true; this._thread()
  }
  _look() {
    if (this.over) return; const now = performance.now(), slept = now - this._tick > TICK * 5; this._tick = now; if (slept) return this._wake()
    if (!this._up) { if (now - this._load > STUCK) this._repair('nolib', 'loading stopped'); return }
    if (this.busy && now - this._asked > (this._first ? FIRST : SILENT)) return this._repair('silent', 'no answer')
    const t = this.stream?.getVideoTracks()[0]; if (document.hidden || this._opening || now - this._frame < (this._nudged ? STALLED * (1 + this._nudged) : QUIET)) return
    if (t && t.readyState === 'ended') return this._again(); if (t?.muted) { this._frame = now; return } // muted = the system holds the pictures back, 'unmute' tells when they come
    if (++this._nudged > 3) { this._nudged = 0; this._frame = now; return this._again(true) } const v = this.video; if (this._nudged > 1) { v.srcObject = null; v.srcObject = this.stream } v.play().catch(() => {}); this._next?.()
  }
  _watch(v) {
    let seen = -1, n = 0; const send = async t => { const w = this.worker; if (this.over || this.busy || !this._up || v.readyState < 2) return; this.busy = true; this._asked = performance.now(); let b; try { b = await createImageBitmap(v) } catch { this.busy = false; return } if (this.over || this.worker !== w) return b.close(); w.postMessage({ bmp: b, t }, [b]) }
    const frame = (now, meta) => { if (this.over) return; next(); this._frame = performance.now(); this._nudged = 0; const t = meta?.captureTime ?? now; if (this.busy) this.late = () => send(t); else send(t) } // still thinking about the last picture: the newest one waits, older ones are dropped
    const poll = me => { if (this.over || me !== n) return; if (v.currentTime !== seen) { seen = v.currentTime; frame(performance.now()) } else next() }
    const next = this._next = v.requestVideoFrameCallback ? () => { const me = ++n; v.requestVideoFrameCallback((a, b) => { if (me === n) frame(a, b) }) } : () => { const me = ++n; setTimeout(poll, 8, me) }; next() // a second next() replaces the first, there is never more than one chain
  }
  close() {
    this.over = true; this._run++; this.busy = this._opening = false; this.late = this._next = null; clearInterval(this._dog); if (this._seen) document.removeEventListener('visibilitychange', this._seen); for (const t of this.stream?.getTracks() || []) t.stop(); this.worker?.terminate()
    if (this.video) { this.video.srcObject = null; this.video.remove() } this.stream = this.video = this.worker = null
  }
}
