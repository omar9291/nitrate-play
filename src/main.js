// NITRATE: glue. Loads everything, listens to the mouse, turns the projector.
import { FW, FH, FILM_FPS, clamp, lerp, smooth, damp, hash, TAU } from './const.js'
import { asset } from './assets.js'
import { Hand } from './hand.js'
import { World, SOULS } from './world.js'
import { Director } from './director.js'
import { film } from './reels.js'
import { Projector } from './projector.js'
import { Sound } from './sound.js'
import { drawBust, drawProp, warmPuppets } from './puppets.js'
import { useProps } from './sets.js'
import { still, strip, drawCreditStills } from './souvenir.js'
import { RealHand, realWords } from './realhand.js'
import { canOpenEye } from './webeye.js'
import { text, measure, drawPoster, drawPoseIcon, drawCredits, wrap } from './titles.js'

const Q = new URLSearchParams(location.search), $ = id => document.getElementById(id)
const gl = $('gl'), ui = $('ui'), U = ui.getContext('2d')
const FQ = 1.2, filmC = document.createElement('canvas'); filmC.width = FW * FQ; filmC.height = FH * FQ; const F = filmC.getContext('2d', { alpha: false })
const store = { get() { try { return JSON.parse(localStorage.getItem('nitrate.v1')) || {} } catch { return {} } }, set(o) { try { localStorage.setItem('nitrate.v1', JSON.stringify({ ...this.get(), ...o })) } catch {} } }
const keep = store.get(), speed = +(Q.get('speed') || 1)

const hand = new Hand(), sound = new Sound(), world = new World({ sound }), proj = new Projector(gl)
world.hand = hand
let d, state = 'load', layout = null, masks = [], clock = 0, filmAcc = 1, filmT = 0, W = 0, H = 0, dpr = 1, last = 0, muted = !!keep.muted, raf = 0, startReel = 0
const seatsC = document.createElement('canvas'), S = seatsC.getContext('2d'), M = document.createElement('canvas'), MX = M.getContext('2d')
const mouse = { x: 0, y: 0, moved: false, down: false, depth: .06, t: 0 }, keys = new Set(), hits = []; let hover = null, child = null

function newShow(reel = 0) {
  world.memory = null; world.saved = []; world.lost = []; world.outside = []; world.actors = []; world.things = []; world.held = null; world.frozenAll = false; world.set = null; world.exits = false; Object.assign(world.env, { monument: 0, haze: 0 }); hand._ev = {}; sound.tension(0); hand.setPose('open'); hand.lower(); mouse.moved = false; mouse.depth = .06
  d = new Director({ world, sound, hand }); d.seated = (keep.seated || []).slice(); d.theatre.seats = seatsC; d.said = {}; d.shows = keep.shows || 0
  d.on = { saved: id => { keep.seated = d.seated; store.set({ seated: d.seated }) }, finished: () => { keep.reel = 0; keep.mem = null; store.set({ mem: null }); keep.shows = (store.get().shows || 0) + 1; store.set({ reel: 0, shows: keep.shows }) } }
  d.checkpoint = r => { if (r > 1 && r < 6) { keep.reel = r; keep.mem = { people: world.memory, flags: { ...d.flags } }; store.set({ reel: r, mem: keep.mem }) } }   // whoever goes on later is still remembered
  if (reel > 1 && reel < 6 && keep.mem) { world.memory = JSON.parse(JSON.stringify(keep.mem.people || null)); Object.assign(d.flags, keep.mem.flags) }
  if (reel > 1) d.learn('near', 'flat'); if (reel > 3) d.learn('wolf', 'bird', 'rabbit'); if (reel > 4) d.learn('point')
  d.start(film(d, reel)); child = null
}
function resize() { W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2); ui.width = W * dpr; ui.height = H * dpr; proj.resize(); posterDirty = true }
let posterDirty = true

// ---------------------------------------------------------------- input
const SECOND = ['', 'one', 'two', 'three', 'four', 'five'], POSE = { Digit1: 'open', Digit2: 'flat', Digit3: 'wolf', Digit4: 'bird', Digit5: 'rabbit', Digit6: 'point' }
function setPose(p) { if (state !== 'show') return; if (p !== 'open' && !['open', 'flat', 'point'].includes(p) && world.held) world.release(); hand.setPose(p); d.learn(p); sound.event('snap', { gain: .5 }) }
function grip(on) { mouse.down = on; hand.setGrip(on); if (state !== 'show') return; const loose = d.cardNow?.loose; if (on) { if (loose) loose.grab(hand); else if (d.cardNow) { if (d.cardNow.style !== 'angry') d.skip = true } else world.grabAt(); drop = false } else { loose?.drop(hand); if (d.cardNow && !loose && world.held) drop = true; else world.release() } }
let drop = false                                               // whoever lets go behind a title card lets go after it
const at = e => { mouse.x = e.clientX; mouse.y = e.clientY - (e.pointerType === 'touch' && state === 'show' ? 46 : 0); if (d) d.touch = e.pointerType === 'touch'; hover = hits.filter(h => e.clientX >= h.x && e.clientX <= h.x + h.w && e.clientY >= h.y && e.clientY <= h.y + h.h).sort((a, b) => Math.abs(a.y + a.h / 2 - e.clientY) - Math.abs(b.y + b.h / 2 - e.clientY))[0] || null }
addEventListener('pointercancel', () => grip(false)); addEventListener('pointermove', e => { at(e); if (mouse.down && !(e.buttons & 1) && !real.active) grip(false); if (state === 'show' && !mouse.moved) { mouse.moved = true; hand.raise() } mouse.t = clock })
addEventListener('pointerdown', async e => { at(e); if (e.button === 2) return; if (hover) { hover.act(); return } if (state === 'poster') { begin(0); return } if (state === 'show') { if (!mouse.moved) { mouse.moved = true; hand.raise() } grip(true) } })
addEventListener('pointerup', e => { if (e.button !== 2 || mouse.down) grip(false) }); addEventListener('blur', () => { grip(false); keys.clear() })
addEventListener('contextmenu', e => { e.preventDefault(); if (state === 'show') (mouse.side = true, hand.setFlip(-hand.flip)) })
addEventListener('wheel', e => { e.preventDefault(); if (state !== 'show') return; const y = clamp(e.deltaY, -120, 120); if (d.task?.id === 'near' && !mouse.way) { mouse.sum = (mouse.sum || 0) + y; if (Math.abs(mouse.sum) > 50) mouse.way = mouse.sum > 0 ? -1 : 1; mouse.depth = clamp(mouse.depth + Math.abs(y) * .0011) } else mouse.depth = clamp(mouse.depth - y * .0011 * (mouse.way || 1)) }, { passive: false })
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return; keys.add(e.code)
  if (e.repeat) return
  if (e.code === 'KeyM') return mute(!muted)
  if (e.code === 'KeyC') { if (real.active || real.status === 'starting' || !canSee || clock2() - askEye < 6) { askEye = -9; return eye() } askEye = clock2(); return }   // nobody opens a camera by accident
  if (state === 'poster') { if (e.code === 'Enter' || e.code === 'Space') begin(0); return }
  if (e.code === 'Escape' || e.code === 'KeyP') return pause(state !== 'pause')
  if (state !== 'show') return
  if (d.keys?.[e.code]) d.keys[e.code](); else if (POSE[e.code]) setPose(POSE[e.code]); else if (e.code === 'KeyF') (mouse.side = true, hand.setFlip(-hand.flip)); else if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); d.skip = true }
}); addEventListener('keyup', e => keys.delete(e.code))
// the player's own hand by camera. Off until the player asks for it (key C or the button). The browser looks (webeye.js), or with ?eye=mac the little Mac program of play.mjs
const webEye = !Q.has('eye') || Q.get('eye') === 'web', real = new RealHand(hand, { web: webEye }), clock2 = () => performance.now() / 1000; let canSee = false, askEye = -9
if (webEye) canSee = canOpenEye() && !globalThis.__PACKED && (!Q.has('test') || Q.has('eye')); else if (location.protocol.startsWith('http')) fetch('/eye/status', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(s => { canSee = !!s?.available }).catch(() => {})
real.on('grip', on => { if (state !== 'show' || (on && d.cardNow && !d.cardNow.loose)) return; grip(on) }).on('pose', p => { if (state === 'show') setPose(p) })
function eye(on = !real.active && real.status !== 'starting') { if (!on) return real.stop(); if (canSee) { real.start(); if (state === 'show') { mouse.moved = true; hand.raise() } } }
const EYE = () => real.active || real.status === 'starting' ? 'close the camera, play with the mouse' : 'play with your real hand (camera)'
let pinchD = 0
addEventListener('touchmove', e => { e.preventDefault(); if (e.touches.length === 2) { const a = e.touches[0], b = e.touches[1], q = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pinchD) mouse.depth = clamp(mouse.depth + (q - pinchD) * .003); pinchD = q } }, { passive: false }); addEventListener('touchend', () => pinchD = 0)
document.addEventListener('visibilitychange', () => { document.title = document.hidden && state !== 'poster' ? 'Where did the hand go?' : 'NITRATE'; if (document.hidden && state === 'show' && !Q.has('test')) pause(true) })
addEventListener('resize', resize)
function mute(m) { muted = m; sound.setMuted(m || state === 'pause'); store.set({ muted: m }) }
function pause(on) { if (on && state === 'show') { grip(false); state = 'pause'; away = Date.now(); sound.setMuted(true) } else if (!on && state === 'pause') { state = 'show'; sound.setMuted(muted); missed((Date.now() - away) / 1000) } }
let away = 0; function missed(s) {   // they stood still in the dark and counted
  const a = s > 20 && d && !d.cardNow && !d.black && !d.credits && d.reel > 0 && d.reel !== 6 && world.actors.filter(a => a.live && !a.frozen && !a.palm && a.alpha > .9 && a !== world.held && a.id !== 'cat' && SOULS.includes(a.id)).sort((p, q) => q.trust - p.trust)[0]; if (!a || !d.flags.noticed && d.reel < 2) return
  const m = Math.round(s / 60), long = s < 50 ? Math.round(s) + ' seconds' : m < 2 ? 'a minute' : m < 60 ? m + ' minutes' : m < 90 ? 'an hour' : Math.round(m / 60) + ' hours'; a.speak(a.trust > .1 ? `You were gone for ${long}. We did not dare to move.` : `${long[0].toUpperCase() + long.slice(1)} without the hand. It was very peaceful.`, 4.2)
}
async function begin(reel) { if (state === 'starting') return; state = 'starting'; try { await sound.start() } catch (e) { console.warn('sound', e) } sound.setMuted(muted); newShow(reel); state = 'show'; mouse.moved = false; clock = 0 }

// ---------------------------------------------------------------- people in the seats and shadows that left the picture
const toPlate = (fx, fy) => ({ x: layout.screen.x + fx / FW * layout.screen.w, y: layout.screen.y + fy / FH * layout.screen.h })
const busts = {}
function seatOf(id) { const row = layout.rows[0], i = [4, 5, 3, 7, 1, 6, 2, 0, 8][SOULS.indexOf(id)]; return row.seats[Math.min(i, row.seats.length - 1)] }
let seatAcc = 1, clapT = 0
const ring = sound.event.bind(sound); sound.event = (n, o) => { if (n === 'applause' || n === 'save' || n === 'laugh') clapT = 2.4; return ring(n, o) }   // row A claps along
function drawSeats(dt) {
  seatAcc += dt; clapT -= dt; const lively = world.outside.some(o => o.t < 4) || (world.held && heldOut()); if (seatAcc < 1 / FILM_FPS && !lively) return; seatAcc = 0
  if (d) d.theatre.seatsDirty = true
  const k = seatsC.width / layout.w; S.setTransform(1, 0, 0, 1, 0, 0); S.clearRect(0, 0, seatsC.width, seatsC.height); S.setTransform(k, 0, 0, k, 0, 0)
  const row = layout.rows[0], ids = d?.seated || keep.seated || [], cheer = d?.credits ? (Math.sin(clock * .8) > -.3 ? 1 : 0) : 0
  if (ids.length) {
    MX.setTransform(1, 0, 0, 1, 0, 0); MX.globalCompositeOperation = 'source-over'; MX.clearRect(0, 0, M.width, M.height); MX.setTransform(k, 0, 0, k, 0, 0)
    for (const id of ids) {
      const o = world.outside.find(q => q.id === id), rise = o ? smooth(2.4, 3.6, o.t) : 1; if (rise <= 0) continue
      const s = seatOf(id), i = SOULS.indexOf(id), r = (row.scale || 1) * (id === 'tilly' ? 1.3 : id === 'cat' ? 1.15 : 1.5), eye = world.held?.p && d && !d.cardNow ? toPlate(world.toFilm(world.held.x, 0).x, 0).x : null, turn = eye != null ? clamp((eye - s.x) / 620, -.34, .34) : Math.sin(clock * .23 + i * 2.1) > .82 ? (i % 2 ? 1 : -1) : 0
      drawBust(MX, id, s.x, s.y - (id === 'tilly' ? 10 : id === 'cat' ? 14 : 4) + (1 - rise) * 90 * r, r, { t: clock, lean: Math.sin(clock * .5 + i * 1.7) * .05 + turn * .06, cheer: cheer && (id !== 'mayor' || d?.flags.play) ? 1 : 0, clap: !cheer && clapT > 0 && !(o && o.t < 5) ? 1 : 0, turn })
    }
    if (masks[0]) { MX.setTransform(1, 0, 0, 1, 0, 0); MX.globalCompositeOperation = 'destination-out'; MX.drawImage(masks[0], 0, 0, M.width, M.height) }
    S.setTransform(1, 0, 0, 1, 0, 0); S.drawImage(M, 0, 0); S.setTransform(k, 0, 0, k, 0, 0)
  }
  const z = layout.screen.w / FW, floorY = layout.screen.y + layout.screen.h * 1.075
  const outside = fn => { S.save(); S.beginPath(); S.rect(0, 0, layout.w, layout.h); S.rect(layout.screen.x, layout.screen.y, layout.screen.w, layout.screen.h); S.clip('evenodd'); fn(); S.restore() }
  for (const o of world.outside) { if (o.t > 3) continue
    const p = toPlate(o.x, o.y), tx = seatOf(o.id).x; let y = Math.min(floorY, p.y + 900 * o.t * o.t), x = p.x; const land = Math.sqrt(Math.max(0, floorY - p.y) / 900); if (o.t > land) { const run = (o.t - land) * 420; x = p.x + clamp(tx - p.x, -run, run) }
    o.p.mode = o.t > land ? 'run' : 'fall'; o.p.speed = 200; o.p.facing = Math.sign(tx - p.x) || 1; o.p.update(dt || .016); outside(() => o.p.draw(S, x, y, z, { alpha: 1 - smooth(2.2, 2.9, o.t) })) }
  if (world.held?.p && heldOut()) { const a = world.held, f = world.toFilm(a.x, a.y), p = toPlate(f.x, f.y); outside(() => a.p.draw(S, p.x, p.y, a.scale * world.cam.zoom * z, { rot: a.rot })) }
}
function heldOut() { const a = world.held; if (!a?.p) return false; const f = world.toFilm(a.x, a.y - a.h * .5); return f.x < 70 || f.x > FW - 70 || f.y < 60 }

// a child's hand: the same rig, half the size, shrunk around a point
function childHand(dt) {
  const s = d.small; if (!s) return null
  if (!child) { child = { h: new Hand(), y: 1250 }; child.h.setFlip(-1); child.h.setDepth(0); child.h.raise() }
  s.t += dt; const seat = seatOf('tilly'), bx = (seat.x - layout.screen.x) / layout.screen.w * FW - 40, up = s.on ? smooth(0, 3.2, s.t) : 1 - smooth(0, 2, (s.off = (s.off || 0) + dt))
  const wv = s.wave && !s.touch ? Math.sin(clock * 6.2) * 34 : 0; let tx = bx + wv, ty = lerp(1330, 610, up)
  if (s.touch) { s.touch = Math.min(2, s.touch + dt * .35); const q = smooth(1, 2, s.touch), px = hand.palm.x + (hand.palm.x > bx ? -105 : 105), py = hand.palm.y + 40; if (Math.hypot(px - bx, py - 560) < 620) { tx = lerp(tx, px, q); ty = lerp(ty, py, q) } child.h.setGrip(q > .8) }
  if (s.pose) { if (child.h.pose !== s.pose) child.h.setPose(s.pose); if (s.pose !== 'open') { tx = bx - 30; ty = 560; child.h.setGrip(Math.sin(clock * 6) > .2) } }   // she shows you what she learned
  child.h.setTarget(tx, ty); child.h.update(dt); s.at = { x: child.h.palm.x, y: child.h.palm.y }
  const C = child.caps ||= new Float32Array(child.h.caps.length), k = .56, ox = child.h.palm.x, oy = child.h.palm.y, c = child.h.caps
  for (let i = 0; i < child.h.count * 8; i += 8) { C[i] = ox + (c[i] - ox) * k; C[i + 1] = oy + (c[i + 1] - oy) * k; C[i + 2] = c[i + 2] * k; C[i + 3] = ox + (c[i + 3] - ox) * k; C[i + 4] = oy + (c[i + 4] - oy) * k; C[i + 5] = c[i + 5] * k; C[i + 6] = c[i + 6] * k; C[i + 7] = c[i + 7] }
  return { caps: C, count: child.h.count, blur: 5, darkness: .93, present: 1, scale: .6, solid: true, palm: child.h.palm }
}

const forTouch = s => s.replace(/^No script tonight.*/, 'No script tonight. The small pictures are your figures. The words at the top make rain and turn to the next place.').replace(/Press ([2-6])\.? ?/, (m, n) => 'Tap figure ' + ['', 'one', 'two', 'three', 'four', 'five', 'six'][n] + '. ').replace(/(Tap figure \w+)\. (for a|and)/, '$1 $2').replace(/Move the mouse and raise/, 'Touch the picture and raise').replace(/HOLD the (mouse )?button/, 'HOLD your finger down').replace(/([Hh])old the button/, '$1old your finger down').replace(/Scroll, or hold W/, 'Move two fingers apart').replace(/Scroll the other way, or hold S,/, 'Move two fingers together').replace('click three times', 'tap three times')
// ---------------------------------------------------------------- the usher's whispers, the little paper hands
const BONE = '#efe6d2', RED = '#b3261e'
function hud(dt) {
  U.setTransform(dpr, 0, 0, dpr, 0, 0); U.clearRect(0, 0, W, H); hits.length = 0; const small = W < 760
  if (state === 'show') {
    const a = proj.toClient(0, 0), b = proj.toClient(FW, FH), q = (b.x - a.x) / FW
    if (d.mark && !d.cardNow) { const m = d.mark(); if (m) { const p = proj.toClient(m.x, m.y), r = m.side ? 0 : Math.sin(clock * 5) * 7; U.save(); U.translate(p.x, p.y - 30 * q - 20 + r); if (m.side) { U.translate(m.x > 600 ? 26 + Math.sin(clock * 5) * 8 : -26 - Math.sin(clock * 5) * 8, 40); U.rotate(m.x > 600 ? -Math.PI / 2 : Math.PI / 2) } U.beginPath(); U.moveTo(-15, -30); U.lineTo(13, -33); U.lineTo(10, -8); U.lineTo(25, -10); U.lineTo(-1, 22); U.lineTo(-24, -6); U.lineTo(-11, -7); U.closePath(); U.lineWidth = 5; U.strokeStyle = 'rgba(12,8,6,.75)'; U.lineJoin = 'round'; U.stroke(); U.fillStyle = RED; U.fill(); U.restore() } }
    const w = d.whisperNow
    if (w) { const t = d.time - w.t0, al = smooth(0, .4, t) * (w.end ? 1 - smooth(0, .5, d.time - w.end) : 1); if (w.end && d.time - w.end > .6) d.whisperNow = null
      if (al > .01) { const size = clamp(W / 46, 19, 31), maxW = Math.min(W * (small ? .92 : .7), 980), L = w.lines && w.lw === maxW && w.eye === real.active ? w.lines : (w.lw = maxW, w.eye = real.active, w.lines = wrap(real.active ? realWords(w.text) : d.touch ? forTouch(w.text) : w.text, size, maxW, { font: 'hand' })), lh = size * 1.42, y0 = H - (small ? 92 : 40) - (L.length - 1) * lh
        U.save(); U.globalAlpha = al; const ww = Math.max(...L.map(l => measure(l, size, { font: 'hand' }))) + 70, cy = y0 + (L.length - 1) * lh / 2 - size * .32, hh = L.length * lh + 34; const G = U.createRadialGradient(0, 0, 0, 0, 0, 1); G.addColorStop(0, 'rgba(6,4,3,.86)'); G.addColorStop(.72, 'rgba(6,4,3,.72)'); G.addColorStop(1, 'rgba(6,4,3,0)'); U.save(); U.translate(W / 2, cy); U.scale(ww * .68, hh * .85); U.fillStyle = G; U.beginPath(); U.arc(0, 0, 1, 0, TAU); U.fill(); U.restore()
        L.forEach((l, i) => text(U, l, W / 2, y0 + i * lh, size, { align: 'center', color: BONE, font: 'hand', seed: 2 })); U.restore() } }
    eyeLine()
    // poses the player has met so far
    const ALL = ['open', 'flat', 'wolf', 'bird', 'rabbit', 'point'], P = ALL.filter(p => d.learned.has(p)), sz = small ? 44 : 46, gap = 8
    if (P.length > 1 && !d.credits && d.reel !== 6) { const x0 = small ? W / 2 - (P.length * (sz + gap)) / 2 : W - 22 - sz, y0 = small ? H - sz - 14 : H - 24 - P.length * (sz + gap)
      P.forEach((p, i) => { const x = small ? x0 + i * (sz + gap) : x0, y = small ? y0 : y0 + i * (sz + gap), on = hand.pose === p; U.save(); U.globalAlpha = on ? 1 : hover?.id === p ? .85 : .5; drawPoseIcon(U, p, x + sz / 2, y + sz / 2, sz * .82, { color: BONE, active: on }); if (!d.touch && !small) text(U, String(ALL.indexOf(p) + 1), x - 12, y + sz * .66, 17, { align: 'center', color: on ? BONE : BONE, seed: i }); U.restore(); hits.push({ id: p, x: x - 4, y, w: sz + 8, h: sz + 4, act: () => setPose(p) }) }) }
    // no keys on a phone: the words at the top do what Esc, R and N do
    if (d.touch && !real.active) { const q = clamp(W / 26, 16, 20), o = { font: 'hand', hit: 44 }; let x = 18; for (const [l, f] of [['intermission', () => pause(true)], ...(d.reel === 7 && d.keys?.KeyR ? [['rain', d.keys.KeyR], ['next place', d.keys.KeyN]] : [])]) { const w = measure(l, q, o); if (W > H) { button(l, 18 + w / 2, x + 14, q, f, o); x += 44 } else { button(l, x + w / 2, 26 + q * .35, q, f, o); x += w + 34 } } }   // beside the picture, never on it
    if (d.done) { d.done = false; state = 'poster'; posterDirty = true; sound.hAt = 0; sound.hand(); sound.mood('silence', 1) }
  }
  if (state === 'poster' || state === 'starting' || state === 'load') poster()
  if (state === 'pause') intermission()
  if (state !== 'show') eyeLine(true)
  ui.style.cursor = gl.style.cursor = state === 'show' ? (hover ? 'pointer' : 'none') : hover ? 'pointer' : 'default'
}
let posterC = null, lastStills = null
function takeHome() { const a = document.createElement('a'); strip(lastStills, { seats: (keep.seated || []).length }).toBlob(b => { a.href = URL.createObjectURL(b); a.download = 'nitrate-your-show.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000) }, 'image/png') }
function button(label, x, y, size, act, o = {}) { const w = measure(label, size, o), id = 'b:' + label, on = hover?.id === id; text(U, label, x, y, size, { align: 'center', color: on ? '#fff' : o.color || BONE, seed: 5, ...o }); if (on) { U.fillStyle = RED; U.fillRect(x - w / 2, y + size * .22, w, Math.max(2, size * .08)) } hits.push({ id, x: x - w / 2 - 16, y: y - size * .35 - (o.hit || Math.max(44, size * 1.6)) / 2, w: w + 32, h: o.hit || Math.max(44, size * 1.6), act }) }
// what the camera has to say, on every screen
function eyeLine(plate) {
  const s = clock2() - askEye < 6 ? 'Press C once more to open the camera. Only the joints of your hand are read, no picture is kept.'  : real.active && state !== 'show' ? real.sees ? 'The projector sees your hand. ' + (state === 'pause' ? 'Go on when you like.' : 'Take your seat.') : 'Raise your real hand in front of the camera.' : real.text; if (!s) return
  const q = clamp(W / 60, 16, 24), L = wrap(s, q, Math.min(W * .92, 980), { font: 'hand' }); if (plate) { U.fillStyle = 'rgba(8,6,5,.9)'; U.fillRect(0, 0, W, 30 + L.length * q * 1.4) }
  L.forEach((l, i) => text(U, l, W / 2, 20 + q + i * q * 1.4, q, { align: 'center', color: BONE, font: 'hand', seed: 4 }))
}
function poster() {
  if (posterDirty || !posterC) { posterC ||= document.createElement('canvas'); posterC.width = W * dpr; posterC.height = H * dpr; const p = posterC.getContext('2d'); p.setTransform(dpr, 0, 0, dpr, 0, 0); drawPoster(p, W, H, { seats: (keep.seated || []).length, t: 1, small: (keep.seated || []).includes('tilly') }); posterDirty = false }
  U.setTransform(1, 0, 0, 1, 0, 0); U.drawImage(posterC, 0, 0); U.setTransform(dpr, 0, 0, dpr, 0, 0)
  const s = clamp(Math.min(W / 18.5, H / 20), 15, 38), y = H * .822 + s
  if (state !== 'poster') { text(U, state === 'load' ? 'THE PROJECTIONIST IS THREADING THE FILM' : 'PLEASE BE SEATED', W / 2, y, Math.min(s * .8, W / 30), { align: 'center', color: BONE, seed: 5 }); return }
  const n = (keep.seated || []).length, r = keep.reel || 0, line = n ? `${n} of 9 seats in row A are taken` : (W < 620 ? 'ten minutes, with sound. The picture flickers.' : 'ten minutes, with sound, best in a dark room. The picture flickers.'), fs = clamp(s * .6, 14, 22), y1 = y + s * .5 + fs, o = { font: 'hand', hit: 28 }
  const more = []; if (r > 1) more.push(['go on with reel ' + SECOND[r], () => begin(r)])
  if (lastStills && Object.keys(lastStills).length > 1) more.push(['keep the pictures of your show', takeHome])
  if (keep.shows) more.push(['the late show, without a script', () => begin(7)])
  if (canSee) more.push([EYE(), () => eye()])
  if (n) more.push(['empty the seats', () => { keep.seated = []; store.set({ seated: [] }); posterDirty = true; seatAcc = 1 }])
  button('CLICK TO TAKE YOUR SEAT', W / 2, y, s, () => begin(0), { hit: s * 1.7 }); const tight = H < 520 && more.length; if (tight) more.unshift(['The picture flickers.', null]); else text(U, line, W / 2, y1, fs, { align: 'center', color: BONE, font: 'hand', seed: 2 })
  const put = (m, x, y) => m[1] ? button(m[0], x, y, fs, m[1], o) : text(U, m[0], x, y, fs, { align: 'center', color: BONE, font: 'hand', seed: 2 })
  const ws = more.map(m => measure(m[0], fs, o)), tot = ws.reduce((q, w) => q + w + 54, -54), lh = Math.min(32, (H - 16 - y1) / Math.max(1, more.length))
  if (tot < W * .92) { let x = W / 2 - tot / 2; more.forEach((m, i) => { put(m, x + ws[i] / 2, tight ? y1 + 4 : Math.min(y1 + fs * 1.6, H - 24)); x += ws[i] + 54 }) } else more.forEach((m, i) => put(m, W / 2, y1 + (i + 1) * lh))
}
function intermission() {
  U.fillStyle = 'rgba(8,6,5,.88)'; U.fillRect(0, 0, W, H); const s = clamp(Math.min(W / 22, H / 13), 22, 54), x = W / 2, low = H < 480, N = Math.min(5, Math.max(keep.best || 1, keep.reel || 1, d?.reel || 1)); let y = H * (low ? .16 : .2)
  text(U, 'INTERMISSION', x, y, s * 1.25, { align: 'center', color: BONE, seed: 3 }); y += s * 1.6
  button('GO ON', x, y, s * .72, () => pause(false)); y += s * 1.15
  const top = Math.max(keep.best || 1, keep.reel || 1, d?.reel || 1); if (keep.best !== Math.min(5, top)) { keep.best = Math.min(5, top); store.set({ best: keep.best }) }
  for (let r = 1; r <= 5; r++) { if (r > top) break; button('Reel ' + ['', 'one', 'two', 'three', 'four', 'five'][r], low ? x + (r - (N + 1) / 2) * s * 3.4 : x, y, s * .5, () => { sound.setMuted(muted); begin(r) }, { font: 'hand' }); if (!low || r === N) y += s * (low ? 1.1 : .8) }
  y += s * .3; button(muted ? 'SOUND IS OFF' : 'SOUND IS ON', x, y, s * .5, () => { mute(!muted); sound.setMuted(true) }); y += s * .95
  if (canSee) { button(EYE(), x, y, s * .46, () => eye(), { font: 'hand' }); y += s * .85 }
  button('LEAVE THE CINEMA', x, y, s * .5, () => { real.stop(); state = 'poster'; posterDirty = true; sound.hAt = 0; sound.hand(); sound.setMuted(muted); sound.mood('silence', .5); for (const l of ['projector', 'rain', 'wind', 'fire', 'river', 'crowd']) sound.loop(l, 0) })
  const hs = clamp(W / 74, 15, 20), hl = wrap(d?.touch ? 'Your finger is your hand. Hold on somebody to pinch. Two fingers apart: closer to the lamp. The small pictures change the figure.' : 'Mouse: your hand.  Hold: pinch.  Scroll, or W and S: distance to the lamp.  1 to 6: shadow figures.  F: other side.  M: sound.', hs, W * .92, { font: 'hand' }); hl.forEach((l, i) => text(U, l, x, H - 34 - (hl.length - 1 - i) * hs * 1.5, hs, { align: 'center', color: BONE, font: 'hand', seed: 2 }))
}

// ---------------------------------------------------------------- one picture
function tick(now) {
  raf = requestAnimationFrame(tick); let dt = clamp((now - last) / 1000, 0, .05); last = now
  const err = frame(dt); if (err) throw err
}
function frame(dt) {
  if (state === 'show') {
    const n = Math.max(1, Math.round(speed)); for (let i = 0; i < n; i++) step(dt * speed / n)
    const busy = world.anyTouched() || d.burning || d.cardNow?.loose?.fallen; filmAcc += dt * speed; let dirty = false
    if (filmAcc >= 1 / FILM_FPS) { filmT += Math.floor(filmAcc * FILM_FPS) / FILM_FPS; filmAcc %= 1 / FILM_FPS; dirty = true }
    if (dirty || busy) { dirty = true; F.setTransform(FQ, 0, 0, FQ, 0, 0)
      if (d.credits) { F.fillStyle = '#000'; F.fillRect(0, 0, FW, FH); const sc = d.credits.t * 78; d.credits.h = drawCredits(F, sc, d.credits.entries); F.globalCompositeOperation = 'difference'; F.fillStyle = '#fff'; F.fillRect(0, 0, FW, FH); F.globalCompositeOperation = 'source-over'; drawCreditStills(F, sc, d.credits.entries, d.stills); d.to.blank = 0 }
      else d.draw(F, filmT) }
    drawSeats(dt); const h2 = childHand(dt)
    if (d.wantStill && (d.wantStill.k === 'letters' ? d.cardNow?.loose : !d.cardNow && !d.black) && (d.wantStill.t -= dt * speed) <= 0) { d.stills[d.wantStill.k] = still(filmC, hand, h2, d.reel > 5); lastStills = d.stills; d.wantStill = null }
    proj.render({ film: filmC, filmDirty: dirty, hand, hand2: h2, look: d.look, theatre: d.theatre, burn: d.burning ? d.burn : null, time: clock, dt }); d.theatre.seatsDirty = false
  }
  hud(dt)
}
function step(dt) {
  if (!(dt > 0)) return
  clock += dt
  if (keys.has('KeyW') || keys.has('ArrowUp')) mouse.depth = clamp(mouse.depth + dt * .75); if (keys.has('KeyS') || keys.has('ArrowDown')) mouse.depth = clamp(mouse.depth - dt * .95)
  if (drop && !d.cardNow && mouse.rest < .08) { drop = false; world.release() }
  hand.setDepth(mouse.depth); const p = proj.toFilm(mouse.x, mouse.y); const rest = d.cardNow && !d.cardNow.over && d.cardNow.style !== 'angry' && d.reel < 6 && !world.actors.some(a => a.palm) ? 1 : 0; mouse.rest = damp(mouse.rest || 0, rest, rest ? 5 : 9, dt); p.y = lerp(p.y, Math.max(p.y, 965), mouse.rest)   // you lower your hand to read
  const big = hand.present > .5 ? smooth(1.35, 2.5, hand.scale) : 0, a0 = hand._p || hand.pinch; hand.setTarget(p.x + d.off.x + d.knock.x + (big ? (a0.x - hand.palm.x) * big : 0), p.y + d.off.y + d.knock.y + (big ? (a0.y - hand.palm.y - 40) * big : 0)); hand.update(dt); if (real.active) real.apply(dt, d.off.x + d.knock.x, d.off.y + d.knock.y); { const far = clamp((hand.scale - .9) / 2.5); hand.blur = 3 + (hand.blur - 3) * .5; hand.darkness = lerp(.996, .95, far) }   // light does not go through a hand
  if (hand.pose !== 'wolf') { mouse.side = false; if (mouse.wolf) { mouse.wolf = false; hand.setFlip(1) } } else if (!mouse.side && !hand.grip) {   // the wolf turns to whoever is afraid of it. F still decides
    let q = null, best = 1e9; for (const a of world.actors) if (a.live && a.alpha > .5 && !a.palm) { const f = world.toFilm(a.x, a.y), k = Math.abs(f.x - hand.palm.x) - (a.id === 'mayor' ? 900 : 0); if (f.x > 0 && f.x < FW && k < best) { best = k; q = f } }
    if (q && Math.abs(q.x - hand.palm.x) > 70) { mouse.wolf = true; hand.setFlip(q.x > hand.palm.x ? -1 : 1) }
  }
  d.update(dt); if (d.credits) d.credits.t += dt
  world.shake = Math.max(0, world.shake - dt * 3); world.update(dt, d.filmRuns && !world.frozenAll ? dt : 0)
  sound.hand({ present: hand.present, scale: hand.scale, speed: Math.hypot(hand.vx, hand.vy), solid: hand.solid })
}

const image = name => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error('picture missing: ' + name)); i.src = asset(name) })
async function load() {
  resize(); requestAnimationFrame(function wait() { if (state === 'load') { hud(0); requestAnimationFrame(wait) } })
  useProps?.(drawProp); warmPuppets?.(); await proj.load(); try { layout = await (await fetch(asset('theatre/layout.json'))).json() } catch { layout = null }
  layout ||= { w: 2560, h: 1440, screen: { x: 704, y: 130, w: 1152, h: 864 }, rows: [{ y: 1130, scale: 1, seats: Array.from({ length: 9 }, (_, i) => ({ x: 640 + i * 160, y: 1130 })) }] }
  masks = await Promise.all(layout.rows.slice(0, 1).map(r => r.mask ? image('theatre/' + r.mask).catch(() => null) : null))
  seatsC.width = M.width = layout.w / 2; seatsC.height = M.height = layout.h / 2; drawSeats(1); resize()
  state = 'poster'; if (Q.has('reel') || Q.has('go')) await begin(+(Q.get('reel') || 0)); last = performance.now(); raf = requestAnimationFrame(tick)
  window.__n = { get d() { return d }, world, hand, real, sound, proj, mouse, begin, pause, frame, step, get state() { return state }, layout, hits }; window.__ready = true
}
load().catch(e => { console.error(e); state = 'broken'; ui.style.display = 'none'; $('err').textContent = 'The projector does not start on this computer. Please try another browser.' })
proj.onlost = () => pause(true)
