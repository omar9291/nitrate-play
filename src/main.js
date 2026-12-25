// NITRATE: glue. Loads everything, listens to the mouse, turns the projector.
import { FW, FH, FILM_FPS, clamp, lerp, smooth, damp, hash, TAU } from './const.js'
import { DE, tr } from './lang.js'
import { asset } from './assets.js'
import { Hand, drawHand2D } from './hand.js'
import { World, SOULS, SOLID_POSES } from './world.js'
import { Director, SCRIBBLE } from './director.js'
import { LAST, END, LATE, TITLES, WORD } from './script.js'
import { film } from './reels.js'
import { Projector } from './projector.js'
import { Sound } from './sound.js'
import { drawBust, drawProp, warmPuppets } from './puppets.js'
import { useProps } from './sets.js'
import { still, strip, drawCreditStills } from './souvenir.js'
import { RealHand, realWords } from './realhand.js'
import { canOpenEye } from './webeye.js'
import { Glass } from './glass.js'
import { text, measure, drawPoster, drawIcons, drawIntermission, drawCredits, wrap, houseLine, helpLine, FIGURES } from './titles.js'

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
  wound = false; for (const k in sound.wantLoop) if (k !== 'projector') sound.loop(k, 0)   // the rain of reel two does not come along through the menu
  world.memory = null; world.saved = []; world.lost = []; world.outside = []; world.actors = []; world.things = []; world.held = null; world.frozenAll = false; world.set = null; world.exits = false; Object.assign(world.env, { monument: 0, haze: 0 }); hand._ev = {}; hand.on('snip', () => sound.event('snip', { speed: Math.hypot(hand.vx, hand.vy), pan: clamp((hand.palm.x - 600) / 700, -1, 1) })); sound.tension(0); hand.setPose('open'); hand.lower(); mouse.moved = false; mouse.depth = .06; mouse.glide = null
  d = new Director({ world, sound, hand }); d.seated = (keep.seated || []).slice(); d.theatre.seats = seatsC; d.said = {}; d.shows = keep.shows || 0; d.ended = !!keep.ended; d.strict = Q.has('test'); d.seatAt = id => { const s = seatOf(id), q = layout.screen; return { x: (s.x - q.x) / q.w * FW, y: (s.y - q.y) / q.h * FH } }
  d.on = { saved: id => { keep.seated = d.seated; store.set({ seated: d.seated }) }, burned: () => { keep.shows = (store.get().shows || 0) + 1; store.set({ shows: keep.shows }) },
    depth: (to, secs = 1.5) => { if (!real.active) mouse.glide = { a: mouse.depth, b: clamp(to), t: 0, secs: Math.max(.05, secs) } },   // the hand goes nearer or farther by itself, until the player does it
    lampOut: () => { if (!real.active) return false; real.stop(); closed = clock2(); mouse.moved = false; hand.lower(); return true },   // the camera goes out in the same moment as the lamp
    finished: () => { wound = true; keep.reel = 0; keep.mem = null; keep.ended = true; keep.seated = (keep.seated || []).filter(q => q !== 'tilly'); store.set({ mem: null, reel: 0, ended: true, seated: keep.seated }); if (real.active) { real.stop(); closed = clock2() } } }   // the camera goes out with the lamp
  d.checkpoint = r => { if (r > 1 && r <= LAST) { keep.reel = r; keep.mem = { people: world.memory, flags: { ...d.flags }, stats: { ...d.stats } }; store.set({ reel: r, mem: keep.mem }) } }   // whoever goes on later is still remembered
  if (reel > 1 && reel <= LAST && keep.mem) { world.memory = JSON.parse(JSON.stringify(keep.mem.people || null)); Object.assign(d.flags, keep.mem.flags); Object.assign(d.stats, keep.mem.stats) }
  d.real2 = () => { if (!real.active) V2.active = V2.two = false; return V2 }
  if (reel > 1) d.learn('near', 'flat'); if (reel > 3) d.learn('wolf', 'bird', 'rabbit'); if (reel > 4) d.learn('point'); if (reel > 7 && reel < LATE) d.learn('scissors')
  d.start(film(d, reel)); child = null
}
function resize() { W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2); ui.width = W * dpr; ui.height = H * dpr; proj.resize(); posterDirty = true }
let posterDirty = true

// ---------------------------------------------------------------- input
const POSE = { Digit1: 'open', Digit2: 'flat', Digit3: 'wolf', Digit4: 'bird', Digit5: 'rabbit', Digit6: 'point', Digit7: 'scissors' }
// two real fingers up, the others folded, in any direction: a pair of scissors. In after .11 s, out after .35 s. A snip is once closed after they were open
const V2 = { active: false, two: false, snips: 0, gap: 1, wide: 0, t: 0, open: false }
function twoFingers(dt, sci) {
  const u = real.up, r = real.main.rel.x, q = real._q, see = real.vis > .5 && real.sees, is = see && u[0] && u[1] && !u[2] && !u[3]
  V2.active = see; V2.t = is === V2.two ? 0 : V2.t + dt; if (V2.t > (is ? .11 : .35)) { V2.two = is; V2.t = 0 }
  const g = V2.gap = see ? Math.hypot(r[16] - r[24], r[17] - r[25]) : 1; if (!is) { V2.wide = 0; V2.open = false } else { V2.wide = Math.max(g, V2.wide - dt * .12); if (g > .45 && g > V2.wide * .84) V2.open = true }   // measured against how wide the fingers were just before
  if (is && V2.open && g < Math.max(.38, V2.wide * .72)) { V2.open = false; V2.snips++; if (sci) { hand.snips++; hand._emit('snip') } }
  if (see) { hand.cut.x = V2.two || sci && is ? (q[16] + q[24]) / 2 : q[16]; hand.cut.y = V2.two || sci && is ? (q[17] + q[25]) / 2 : q[17] }
}
function setPose(p) { if (state !== 'show') return; if (!SOLID_POSES.includes(p) && world.held) world.release(); hand.setPose(p); d.learn(p); sound.event('snap', { gain: .5 }) }
function grip(on, sure) {
  if (on && !sure && d?.touch && !real.active && state === 'show' && d.reel > 5 && !d.late && SOLID_POSES.includes(hand.pose)) {   // a finger on the glass is only a pinch where there is something to pinch. The hand goes there first
    const p = proj.toFilm(mouse.x, mouse.y); mouse.down = true; hand.setGrip(false); if (hand.pose !== 'flat' && (d.cardNow?.strike || d.filmRuns && world.nearest(p.x, p.y))) mouse.tap = clock; else d.skip = !!(d.filmRuns ? d.voice : d.cardNow.style !== 'angry'); return
  }
  mouse.tap = 0; mouse.down = on; hand.setGrip(on); if (state !== 'show') return; const loose = d.cardNow?.loose || null; if (on) { if (loose) loose.grab(hand); else if (!d.filmRuns || d.cardNow?.strike) { if (d.cardNow.style !== 'angry') d.skip = true } else { const b = world.grabAt(); d.clicked(b); if (!b && d.voice && !real.active && hand.pose !== 'scissors') d.skip = true } drop = false } else { loose?.drop(hand); if (!d.filmRuns && !loose && world.held) drop = true; else world.release() } }
let drop = false                                               // whoever lets go behind a title card lets go after it
const at = e => { mouse.x = e.clientX; mouse.y = e.clientY - (e.pointerType === 'touch' && state === 'show' ? 46 : 0); if (d) d.touch = e.pointerType === 'touch'; hover = hits.filter(h => e.clientX >= h.x && e.clientX <= h.x + h.w && e.clientY >= h.y && e.clientY <= h.y + h.h).sort((a, b) => Math.abs(a.y + a.h / 2 - e.clientY) - Math.abs(b.y + b.h / 2 - e.clientY))[0] || null }
addEventListener('pointercancel', () => grip(false)); addEventListener('pointermove', e => { at(e); if (mouse.down && !(e.buttons & 1) && !real.active) grip(false); if (state === 'show' && !mouse.moved) { mouse.moved = true; hand.raise() } mouse.t = clock })
addEventListener('pointerdown', async e => { at(e); if (e.button === 2) return; if (hover) { hover.act(); return } if (state === 'poster') { begin(0); return } if (state === 'show') { if (!mouse.moved) { mouse.moved = true; hand.raise() } grip(true) } })
addEventListener('pointerup', e => { if (e.button !== 2 || mouse.down) grip(false) }); addEventListener('blur', () => { grip(false); keys.clear() })
addEventListener('contextmenu', e => { e.preventDefault(); if (state === 'show') (mouse.side = true, hand.setFlip(-hand.flip)) })
addEventListener('wheel', e => { e.preventDefault(); if (state !== 'show') return; mouse.glide = null; const y = clamp(e.deltaY, -120, 120); if (d.task?.id === 'near' && !mouse.way) { mouse.sum = (mouse.sum || 0) + y; if (Math.abs(mouse.sum) > 50) mouse.way = mouse.sum > 0 ? -1 : 1; mouse.depth = clamp(mouse.depth + Math.abs(y) * .0011) } else mouse.depth = clamp(mouse.depth - y * .0011 * (mouse.way || 1)) }, { passive: false })
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return; keys.add(e.code)
  if (e.repeat) return
  if (e.code === 'KeyM') return mute(!muted)
  if (e.code === 'KeyC') { if (real.active || real.status === 'starting' || !canSee || clock2() - askEye < 6) { askEye = -9; return eye() } askEye = clock2(); return }   // nobody opens a camera by accident
  if (e.code === 'KeyL' && real.active) return real.save()   // the black box: the last forty seconds of the camera hand as numbers
  if (state === 'poster') { if (e.code === 'Enter' || e.code === 'Space') begin(0); return }
  if (e.code === 'Escape' || e.code === 'KeyP') return pause(state !== 'pause')
  if (state !== 'show') return
  if (d.keys?.[e.code]) d.keys[e.code](); else if (POSE[e.code]) setPose(POSE[e.code]); else if (e.code === 'KeyF') (mouse.side = true, hand.setFlip(-hand.flip)); else if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); d.skip = true }
}); addEventListener('keyup', e => keys.delete(e.code))
// the player's own hand by camera. Off until the player asks for it (key C or the button). The browser looks (webeye.js), or with ?eye=mac the little Mac program of play.mjs
const webEye = !Q.has('eye') || Q.get('eye') === 'web', real = new RealHand(hand, { web: webEye, carrying: () => !!world.held || !!d?.cardNow?.sheet?.held || world.actors.some(a => a.live && a.palm), pointing: () => !!d?.learned.has('point') }), glass = new Glass(), clock2 = () => performance.now() / 1000; let canSee = false, askEye = -9, closed = -9
if (webEye) canSee = canOpenEye() && !globalThis.__PACKED && (!Q.has('test') || Q.has('eye')); else if (location.protocol.startsWith('http')) fetch('/eye/status', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(s => { canSee = !!s?.available }).catch(() => {})
real.on('grip', on => { if (state !== 'show' || (on && hand.locked && hand.pose === 'scissors') || (on && !d.filmRuns && !d.cardNow.loose && !d.cardNow.strike)) return; grip(on) }).on('pose', p => { if (state === 'show') setPose(p) })
function eye(on = !real.active && real.status !== 'starting') { if (!on) return real.stop(); if (canSee) { real.start(); if (state === 'show') { mouse.moved = true; hand.raise() } } }
const EYE = () => real.active || real.status === 'starting' ? 'close the camera, play with the mouse' : 'play with your real hand (camera)'
let pinchD = 0
addEventListener('touchmove', e => { e.preventDefault(); if (e.touches.length === 2) { const a = e.touches[0], b = e.touches[1], q = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pinchD) { mouse.glide = null; mouse.depth = clamp(mouse.depth + (q - pinchD) * .003) } pinchD = q } }, { passive: false }); addEventListener('touchend', () => pinchD = 0)
document.addEventListener('visibilitychange', () => { document.title = document.hidden && state !== 'poster' ? tr('Where did the hand go?') : 'NITRATE'; if (document.hidden && state === 'show' && !Q.has('test')) pause(true) })
addEventListener('resize', resize)
function mute(m) { muted = m; sound.setMuted(m || state === 'pause'); store.set({ muted: m }) }
function pause(on) { if (on && state === 'show') { grip(false); state = 'pause'; away = Date.now(); sound.setMuted(true) } else if (!on && state === 'pause') { state = 'show'; sound.setMuted(muted); missed((Date.now() - away) / 1000) } }
if (DE) document.documentElement.lang = 'de'
let away = 0; function missed(s) {   // they stood still in the dark and counted
  const a = s > 20 && d && !d.cardNow && !d.black && !d.credits && d.reel > 0 && !d.quiet && !d.voice && world.actors.filter(a => a.live && !a.frozen && !a.palm && a.alpha > .9 && a !== world.held && a.id !== 'cat' && SOULS.includes(a.id)).sort((p, q) => q.trust - p.trust)[0]; if (!a || !d.flags.noticed && d.reel < 2) return
  const m = Math.round(s / 60), long = s < 50 ? Math.round(s) + ' seconds' : m < 2 ? 'a minute' : m < 60 ? m + ' minutes' : m < 90 ? 'an hour' : Math.round(m / 60) + ' hours'; a.speak(a.trust > .1 ? `You were gone for ${long}. We did not dare to move.` : `${long[0].toUpperCase() + long.slice(1)} without the hand. It was very peaceful.`, 4.2)
}
async function begin(reel) { if (state === 'starting') return; state = 'starting'; if (!reel && keep.ended && keep.seated?.length) { keep.seated = []; store.set({ seated: [] }); seatAcc = 1 }   // wound back: they are all in the picture again
  try { await sound.start() } catch (e) { console.warn('sound', e) } sound.setMuted(muted); newShow(reel); state = 'show'; mouse.moved = false; clock = 0 }

// ---------------------------------------------------------------- people in the seats and shadows that left the picture
const toPlate = (fx, fy) => ({ x: layout.screen.x + fx / FW * layout.screen.w, y: layout.screen.y + fy / FH * layout.screen.h })
const busts = {}
function seatOf(id) { const row = layout.rows[0], i = [4, 5, 3, 7, 1, 6, 2, 0, 8][SOULS.indexOf(id)] ?? 4; return row.seats[Math.min(i, row.seats.length - 1)] }
let seatAcc = 1, clapT = 0; const heads = {}   // d.seatsLook: where row A looks. Everybody turns at their own speed
const ring = sound.event.bind(sound); sound.event = (n, o) => { if (n === 'applause' || n === 'save' || n === 'laugh') clapT = 2.4; return ring(n, o) }   // row A claps along
function drawSeats(dt) {
  seatAcc += dt; clapT -= dt; const lively = world.outside.some(o => o.t < 4) || outNow().length > 0; if (seatAcc < 1 / FILM_FPS && !lively) return; seatAcc = 0
  if (d) d.theatre.seatsDirty = true
  const k = seatsC.width / layout.w; S.setTransform(1, 0, 0, 1, 0, 0); S.clearRect(0, 0, seatsC.width, seatsC.height); S.setTransform(k, 0, 0, k, 0, 0)
  const row = layout.rows[0], ids = d?.hall ?? d?.seated ?? keep.seated ?? [], cheer = d?.credits && !d.hush ? (Math.sin(clock * .8) > -.3 ? 1 : 0) : 0
  if (ids.length) {
    MX.setTransform(1, 0, 0, 1, 0, 0); MX.globalCompositeOperation = 'source-over'; MX.clearRect(0, 0, M.width, M.height); MX.setTransform(k, 0, 0, k, 0, 0)
    for (const id of ids) {
      const o = world.outside.find(q => q.id === id), rise = o ? smooth(2.4, 3.6, o.t) : 1; if (rise <= 0) continue
      const s = seatOf(id), i = SOULS.indexOf(id), r = (row.scale || 1) * (id === 'tilly' ? 1.3 : id === 'cat' ? 1.15 : 1.5), eye = world.held?.p && d && !d.cardNow ? toPlate(world.toFilm(world.held.x, 0).x, 0).x : null, turn = eye != null ? clamp((eye - s.x) / 620, -.34, .34) : !d?.hush && Math.sin(clock * .23 + i * 2.1) > .82 ? (i % 2 ? 1 : -1) : 0
      const goal = d?.seatsLook, was = heads[id] ?? turn; if (goal != null) heads[id] = was + clamp(goal * .85 - was, -.2, .2) * (.5 + (i * 7 % 9) / 11); else if (heads[id] != null) { heads[id] = was + clamp(turn - was, -.13, .13); if (Math.abs(heads[id] - turn) < .02) delete heads[id] }
      drawBust(MX, id, s.x, s.y - (id === 'tilly' ? 10 : id === 'cat' ? 14 : 4) + (1 - rise) * 90 * r, r, { t: clock, lean: Math.sin(clock * .5 + i * 1.7) * .05 + turn * .06, cheer: cheer && (id !== 'mayor' || d?.flags.play) ? 1 : 0, clap: !cheer && !d?.hush && clapT > 0 && !(o && o.t < 5) ? 1 : 0, turn: heads[id] ?? turn, short: !!d?.flags.hat })
    }
    if (masks[0]) { MX.setTransform(1, 0, 0, 1, 0, 0); MX.globalCompositeOperation = 'destination-out'; MX.drawImage(masks[0], 0, 0, M.width, M.height) }
    S.setTransform(1, 0, 0, 1, 0, 0); S.drawImage(M, 0, 0); S.setTransform(k, 0, 0, k, 0, 0)
  }
  const z = layout.screen.w / FW, floorY = layout.screen.y + layout.screen.h * 1.075
  const outside = fn => { S.save(); S.beginPath(); S.rect(0, 0, layout.w, layout.h); S.rect(layout.screen.x, layout.screen.y, layout.screen.w, layout.screen.h); S.clip('evenodd'); fn(); S.restore() }
  for (const o of world.outside) { if (o.t > 3) continue
    const p = toPlate(o.x, o.y), tx = seatOf(o.id).x; let y = Math.min(floorY, p.y + 900 * o.t * o.t), x = p.x; const land = Math.sqrt(Math.max(0, floorY - p.y) / 900); if (o.t > land) { const run = (o.t - land) * 420; x = p.x + clamp(tx - p.x, -run, run) }
    o.p.mode = o.t > land ? 'run' : 'fall'; o.p.speed = 200; o.p.facing = Math.sign(tx - p.x) || 1; o.p.update(dt || .016); outside(() => o.p.draw(S, x, y, z, { alpha: 1 - smooth(2.2, 2.9, o.t) })) }
  for (const a of outNow()) { const f = world.toFilm(a.x, a.y), p = toPlate(f.x, f.y); outside(() => a.p.draw(S, p.x, p.y, a.scale * world.cam.zoom * z, { rot: a.rot })) }
}
// whoever hangs between fingers or stands on a hand is still there when the hand leaves the picture
const OUT = []; function outNow() { OUT.length = 0; if (!d || d.black && d.look.blank < .5) return OUT; for (const a of world.actors) if (a.live && (a === world.held || a.by || a.palm && d.reel > 5) && outOfPicture(a)) OUT.push(a); return OUT }
function outOfPicture(a) { const f = world.toFilm(a.x, a.y - a.h * .5); return f.x < 70 || f.x > FW - 70 || f.y < 60 || d.reel > 5 && world.toFilm(a.x, a.y).y > FH - 6 }

// a child's hand: the same rig, half the size, shrunk around a point
function childHand(dt) {
  const s = d.small; if (!s) return null
  if (child && child.s !== s) child = null
  if (!child) { child = { h: new Hand(), y: 1250, s }; child.h.setFlip(-1); child.h.setDepth(0); child.h.raise() }
  s.t += dt; const seat = seatOf('tilly'), bx = (seat.x - layout.screen.x) / layout.screen.w * FW - 40, up = s.on ? smooth(0, 3.2, s.t) : 1 - smooth(0, 2, (s.off = (s.off || 0) + dt))
  const wv = s.wave && !s.touch ? Math.sin(clock * 6.2) * 34 : 0; let tx = bx + wv, ty = lerp(1330, 610, up)
  if (s.touch) { s.touch = Math.min(2, s.touch + dt * .35); const q = smooth(1, 2, s.touch), px = hand.palm.x + (hand.palm.x > bx ? -105 : 105), py = hand.palm.y + 40; if (Math.hypot(px - bx, py - 560) < 620) { tx = lerp(tx, px, q); ty = lerp(ty, py, q) } child.h.setGrip(q > .8) }
  if (s.pose) { if (child.h.pose !== s.pose) child.h.setPose(s.pose); if (s.pose !== 'open') { tx = bx - 30; ty = 560; child.h.setGrip(Math.sin(clock * 6) > .2) } }   // she shows you what she learned
  if (s.to) { const q = smooth(0, 1.6, s.t), h = child.h; tx = lerp(bx, s.to.x + (h.pinch.x - h.palm.x) * .44, q); ty = lerp(1330, s.to.y + (h.pinch.y - h.palm.y) * .44, s.on ? q : up); h.setGrip(!!s.grip) }   // a place of its own, before everything else
  child.h.setTarget(tx, ty); child.h.update(dt); s.pinch = { x: child.h.palm.x + (child.h.pinch.x - child.h.palm.x) * .56, y: child.h.palm.y + (child.h.pinch.y - child.h.palm.y) * .56 }; s.at = { x: child.h.palm.x, y: child.h.palm.y }
  const C = child.caps ||= new Float32Array(child.h.caps.length), k = .56, ox = child.h.palm.x, oy = child.h.palm.y, c = child.h.caps
  for (let i = 0; i < child.h.count * 8; i += 8) { C[i] = ox + (c[i] - ox) * k; C[i + 1] = oy + (c[i + 1] - oy) * k; C[i + 2] = c[i + 2] * k; C[i + 3] = ox + (c[i + 3] - ox) * k; C[i + 4] = oy + (c[i + 4] - oy) * k; C[i + 5] = c[i + 5] * k; C[i + 6] = c[i + 6] * k; C[i + 7] = c[i + 7] }
  return { caps: C, count: child.h.count, blur: 5, darkness: .93, present: 1, scale: .6, solid: true, palm: child.h.palm }
}

const forTouch = s => s.replace(/^No script tonight.*/, 'No script tonight. The small pictures are your figures. The words at the top make rain and turn to the next place.').replace(/Press ([2-7])\.? ?/, (m, n) => 'Tap figure ' + WORD[n] + '. ').replace(/(Tap figure \w+)\. (for a|and)/, '$1 $2').replace(/Move the mouse and raise/, 'Touch the picture and raise').replace(/HOLD the (mouse )?button/, 'HOLD your finger down').replace(/([Hh])old the button/, '$1old your finger down').replace(/Scroll, or hold W/, 'Move two fingers apart').replace(/Scroll the other way, or hold S,/, 'Move two fingers together').replace('click three times', 'tap three times')
const eyeBy = () => real.active ? 'real' : d.touch ? 'touch' : 'mouse'
// ---------------------------------------------------------------- the usher's whispers, the little paper hands
const BONE = '#efe6d2', RED = '#b3261e'
// A shadow lies on a spoken line (the player's hand, or the old one that comes down exactly there): the covered letters shine through it, no line is ever lost
const LIT = document.createElement('canvas'), HOLE = document.createElement('canvas')
function shine(o, q) {
  const HD = [hand, d.small ? small : null, ...d.hands.filter(p => !p.ghost).map(p => p.h)].filter(h => h?.count && h.box), hi = d.look.hi || [1, .95, .84], col = `rgb(${hi.map(v => Math.round(Math.min(1, v) * 236))})`
  for (const s of d.lit) {
    const z = s.z, x0 = s.x - s.w / 2 - 8, x1 = s.x + s.w / 2 + 8, y0 = s.y - (s.L.length - 1) * 42 * z - 34 * z, y1 = s.y + 14 * z, on = HD.filter(h => h.box[0] < x1 && h.box[2] > x0 && h.box[1] < y1 && h.box[3] > y0); if (!on.length || s.al < .02) continue
    const k = q * dpr, w = Math.ceil((x1 - x0) * k), h = Math.ceil((y1 - y0) * k), [g, m] = [LIT, HOLE].map(c => { c.width = w; c.height = h; const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, -x0 * k, -y0 * k); return g })
    m.fillStyle = '#000'; for (const h of on) drawHand2D(m, Object.create(h, { box: { value: [Math.max(h.box[0], x0 - 12), Math.max(h.box[1], y0 - 12), Math.min(h.box[2], x1 + 12), Math.min(h.box[3], y1 + 12)] } }), 6)
    s.L.forEach((l, i) => text(g, l, s.x, s.y - (s.L.length - 1 - i) * 42 * z, 36 * z, { align: 'center', color: col, font: 'hand', seed: 4 })); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-in'; g.drawImage(HOLE, 0, 0)
    U.save(); U.globalAlpha = s.al * .7; U.drawImage(LIT, o.x + x0 * q, o.y + y0 * q, w / dpr, h / dpr); U.restore()
  }
}
function hud(dt) {
  U.setTransform(dpr, 0, 0, dpr, 0, 0); U.clearRect(0, 0, W, H); hits.length = 0; const small = W < 760
  if (state === 'show') {
    const a = proj.toClient(0, 0), b = proj.toClient(FW, FH), q = (b.x - a.x) / FW
    if (d.mark && !d.cardNow) { const m = d.mark(); if (m) { const p = proj.toClient(m.x, m.y), r = m.side ? 0 : Math.sin(clock * 5) * 7; U.save(); U.translate(p.x, p.y - 30 * q - 20 + r); if (m.side) { U.translate(m.x > 600 ? 26 + Math.sin(clock * 5) * 8 : -26 - Math.sin(clock * 5) * 8, 40); U.rotate(m.x > 600 ? -Math.PI / 2 : Math.PI / 2) } U.beginPath(); U.moveTo(-15, -30); U.lineTo(13, -33); U.lineTo(10, -8); U.lineTo(25, -10); U.lineTo(-1, 22); U.lineTo(-24, -6); U.lineTo(-11, -7); U.closePath(); U.lineWidth = 5; U.strokeStyle = 'rgba(12,8,6,.75)'; U.lineJoin = 'round'; U.stroke(); U.fillStyle = RED; U.fill(); U.restore() } }
    if (d.lit?.length && !d.cardNow) shine(a, q)
    const w = d.whisperNow
    if (w) { const t = d.time - w.t0, al = smooth(0, w.reveal ? .15 : .4, t) * (w.end ? 1 - smooth(0, .5, d.time - w.end) : 1); if (w.end && d.time - w.end > .6) d.whisperNow = null
      if (al > .01) { const size = clamp(W / 46, 19, 31), maxW = Math.min(W * (small ? .92 : .7), 980), L = w.lines && w.lw === maxW && w.eye === eyeBy() ? w.lines : (w.lw = maxW, w.eye = eyeBy(), w.lines = wrap(w.by ? w.by[eyeBy()] : real.active ? realWords(w.text) : d.touch ? forTouch(w.text) : w.text, size, maxW, { font: 'hand' })), lh = size * 1.42, y0 = H - (small ? 92 : 40) - (L.length - 1) * lh
        U.save(); U.globalAlpha = al; const ww = Math.max(...L.map(l => measure(l, size, { font: 'hand' }))) + 70, cy = y0 + (L.length - 1) * lh / 2 - size * .32, hh = L.length * lh + 34; const G = U.createRadialGradient(0, 0, 0, 0, 0, 1); G.addColorStop(0, 'rgba(6,4,3,.86)'); G.addColorStop(.72, 'rgba(6,4,3,.72)'); G.addColorStop(1, 'rgba(6,4,3,0)'); U.save(); U.translate(W / 2, cy); U.scale(ww * .68, hh * .85); U.fillStyle = G; U.beginPath(); U.arc(0, 0, 1, 0, TAU); U.fill(); U.restore()
        let left = w.reveal ? Math.floor(t * w.reveal) : 1e9; L.forEach((l, i) => {          // reveal = letters per second: he writes it while you read it. The whole line stands, the rest is still covered
          if (left <= 0) return; const cut = left < l.length, y = y0 + i * lh; if (cut) { U.save(); U.beginPath(); U.rect(0, y - size * 1.4, W / 2 - measure(l, size, { font: 'hand' }) / 2 + measure(l.slice(0, left), size, { font: 'hand' }) + 2, size * 2.2); U.clip() }
          text(U, l, W / 2, y, size, { align: 'center', color: BONE, font: 'hand', seed: 2 }); if (cut) U.restore(); left -= l.length + 1 }); U.restore() } }
    if (d.seatSay) { const s = d.seatSay, t = d.time - s.t0, f = d.seatAt(s.id), z = q * FW / layout.screen.w, p = proj.toClient(f.x, f.y), size = clamp(W / 46, 19, 31) * (s.loud ? 1.3 : 1), L = s.lines ||= wrap(s.text, size, Math.min(W * .8, 560), { font: 'hand' }), half = Math.max(...L.map(l => measure(l, size, { font: 'hand' }))) / 2 + size, y = Math.min(p.y - (s.id === 'tilly' ? 150 : 205) * z, H - 60)   // from row A, above the hat
      U.save(); U.globalAlpha = smooth(0, .25, t) * (1 - smooth(s.secs - .4, s.secs, t)); L.forEach((l, i) => SCRIBBLE(U, l, clamp(p.x, half + 8, W - half - 8), y - (L.length - 1 - i) * size * 1.2, i, size)); U.restore() }
    lens(dt); eyeLine()
    // poses the player has met so far
    const P = FIGURES.filter(p => d.figures && !d.late ? d.figures.includes(p) || p === hand.pose && !real.active && !hand.locked : d.learned.has(p))   // whoever is still a bird when only the open hand is asked for finds the way back here
    if (d.touch && d.reel > 5 && !d.late) while (P.length > 5) P.splice(P.findLastIndex(p => p !== hand.pose), 1)   // no more than fits under a thumb
    const row = P.length > 1 && !d.credits && !d.quiet; if (row && d.reel > 5 && !d.late) { const s = small ? 0 : 1, m = P.length * 27; if (s) shade(W - 45, H - 24 - m, 40, m + 26, .62); else shade(W / 2, H - 36, m + 26, 40, .62) }   // the bare light makes the curtain as pale as the figures
    if (row) for (const h of drawIcons(U, W, H, { poses: P, pose: hand.pose, small, hover: hover?.id, nums: !d.touch && !small })) hits.push({ ...h, act: () => setPose(h.id) })
    // no keys on a phone: the words at the top do what Esc, R and N do
    if (d.touch && !real.active) { const q = clamp(W / 26, 16, 20), o = { font: 'hand', hit: 44 }; if (d.reel > 5 && !d.late) { const w = measure('intermission', q, o); shade(18 + w / 2, W > H ? 14 + q * .8 : 26, w / 2 + 30, q * 1.5, .62) } let x = 18; for (const [l, f] of [['intermission', () => pause(true)], ...(d.late && d.keys?.KeyR ? [['rain', d.keys.KeyR], ['next place', d.keys.KeyN]] : [])]) { const w = measure(l, q, o); if (W > H) { button(l, 18 + w / 2, x + 14, q, f, o); x += 44 } else { button(l, x + w / 2, 26 + q * .35, q, f, o); x += w + 34 } } }   // beside the picture, never on it
    if (d.done) { d.done = false; state = 'poster'; posterDirty = true; sound.hAt = 0; sound.hand(); sound.mood('silence', 1) }
  }
  if (state === 'poster' || state === 'starting' || state === 'load') poster()
  if (state === 'pause') intermission()
  if (state !== 'show') { real.rest(); lens(dt); eyeLine(true) }
  ui.style.cursor = gl.style.cursor = state === 'show' ? (hover ? 'pointer' : 'none') : hover ? 'pointer' : 'default'
}
let posterC = null, lastStills = null, wound = false             // wound = the film of these pictures ran to its real end
function takeHome() { const a = document.createElement('a'); strip(lastStills, { seats: (keep.seated || []).length, ended: wound }).toBlob(b => { a.href = URL.createObjectURL(b); a.download = 'nitrate-your-show.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000) }, 'image/png') }
function shade(x, y, rx, ry, a) { const G = U.createRadialGradient(0, 0, 0, 0, 0, 1); G.addColorStop(0, `rgba(6,4,3,${a})`); G.addColorStop(.6, `rgba(6,4,3,${a * .8})`); G.addColorStop(1, 'rgba(6,4,3,0)'); U.save(); U.translate(x, y); U.scale(rx, ry); U.fillStyle = G; U.fillRect(-1, -1, 2, 2); U.restore() }
function button(label, x, y, size, act, o = {}) { const w = measure(label, size, o), id = 'b:' + label, on = hover?.id === id; text(U, label, x, y, size, { align: 'center', color: on ? '#fff' : o.color || BONE, seed: 5, ...o }); if (on) { U.fillStyle = RED; U.fillRect(x - w / 2, y + size * .22, w, Math.max(2, size * .08)) } hits.push({ id, x: x - w / 2 - 16, y: y - size * .35 - (o.hit || Math.max(44, size * 1.6)) / 2, w: w + 32, h: o.hit || Math.max(44, size * 1.6), act }) }
// what the camera has to say, on every screen
// in the ending nobody has to hold up a hand any more, and in reel six a hand may rest after every print (d.handRest): whoever took it down is not called back
const resting = () => state === 'show' && (d.reel === END && !d.task || d.reel === 6 && d.time < (d.handRest || 0)) && real.seen < 1e9 && ['searching', 'tracking'].includes(real.status) && !real.note
function eyeLine(plate) {
  const s = clock2() - closed < 7 ? 'The camera is closed.' : clock2() - askEye < 6 ? 'Press C once more to open the camera. Only the joints of your hand are read, no picture is kept.'  : real.active && state !== 'show' ? real.note || glass.say || (real.sees ? 'The projector sees your hand. ' + (state === 'pause' ? 'Go on when you like.' : 'Take your seat.') : 'Raise your real hand in front of the camera.') : glass.why && real.status === 'searching' && !real.note || resting() ? '' : real.text; if (!s) return
  const q = clamp(W / 60, 16, 24), L = wrap(s, q, Math.min(W * .92, 980), { font: 'hand' }); if (plate) { U.fillStyle = 'rgba(8,6,5,.9)'; U.fillRect(0, 0, W, 30 + L.length * q * 1.4) }
  else { const w = Math.max(...L.map(l => measure(l, q, { font: 'hand' }))) + 44, h = L.length * q * 1.4 + 18; U.save(); glass.tag(U, W / 2, 12 + h / 2, w, h); U.restore() }
  L.forEach((l, i) => text(U, l, W / 2, 20 + q + i * q * 1.4, q, { align: 'center', color: BONE, font: 'hand', seed: 4 }))
}
// the looking glass of the camera hand: beside the picture where there is room, else over it, else in its quiet upper corner
function lens(dt) {
  const show = state === 'show', w = d?.whisperNow; glass.look(dt, real, { show, need: !!d?.task || !!(w && !w.end), quiet: show && (!!(d.cardNow || d.credits) || resting()) }); if (glass.a <= 0) return
  const a = proj.toClient(0, 0), fs = clamp(W / 62, 16, 21), side = show ? Math.min(a.x, W - a.x) : 0; let r = clamp(Math.min(W, H) * .075, 34, 62), x, y, maxW = 0
  if (!show) { const free = W / 2 - 250; x = Math.max(r * 1.5 + 8, free / 2); y = H * .45; if (state === 'pause' && spot) ({ x, y, r } = spot) } else if (side > 120) { r = Math.min(r, side * .3); x = side / 2; y = Math.max(a.y, 0) + r * 1.6 + 14; maxW = side - 50 } else if (a.y > 120) { r = Math.min(r, a.y * .3); x = r * 1.5 + 10; y = a.y - r * 1.45 - 6 } else { r = Math.min(r, 46); x = a.x + 104; y = Math.max(a.y, 0) + r * 1.6; maxW = 160 }
  if (show && glass.say) { // the words hang on the glass on a strip of card
    const o = { font: 'hand', color: BONE, seed: 4 }, L = wrap(glass.say, fs, maxW || Math.min(W - x - r * 1.55 - 40, 420), o), w = Math.max(...L.map(l => measure(l, fs, o))) + 28, h = L.length * fs * 1.3 + 16, cx = maxW ? x : x + r * 1.3 + w / 2, cy = maxW ? y + r * 1.2 + h / 2 : y
    U.save(); U.globalAlpha = clamp(glass.a * 2 - 1); glass.tag(U, cx, cy, w + (maxW ? 0 : r * .4), h); L.forEach((l, i) => text(U, l, cx + (maxW ? 0 : r * .12), cy - h / 2 + 8 + fs * .98 + i * fs * 1.3, fs, { ...o, align: 'center' })); U.restore() }
  glass.draw(U, x, y, r, dpr)
}
function poster() {
  if (posterDirty || !posterC) { posterC ||= document.createElement('canvas'); posterC.width = W * dpr; posterC.height = H * dpr; const p = posterC.getContext('2d'); p.setTransform(dpr, 0, 0, dpr, 0, 0); drawPoster(p, W, H, { seats: (keep.seated || []).length, t: 1, small: (keep.seated || []).includes('tilly'), after: !!keep.ended }); posterDirty = false }
  U.setTransform(1, 0, 0, 1, 0, 0); U.drawImage(posterC, 0, 0); U.setTransform(dpr, 0, 0, dpr, 0, 0)
  const s = clamp(Math.min(W / 18.5, H / 20), 15, 38), y = H * .822 + s
  if (state !== 'poster') { text(U, state === 'load' ? 'THE PROJECTIONIST IS THREADING THE FILM' : 'PLEASE BE SEATED', W / 2, y, Math.min(s * .8, W / 30), { align: 'center', color: BONE, seed: 5 }); return }
  const n = (keep.seated || []).length, r = keep.reel || (keep.shows && !keep.ended ? 6 : 0), line = n && !keep.ended ? `${n} of 9 seats in row A are taken` : houseLine(W), fs = clamp(s * .6, 14, 22), y1 = y + s * .5 + fs, o = { font: 'hand', hit: 28 }
  const more = []; if (r > 1) more.push(['go on with reel ' + WORD[r], () => begin(r)])   // whoever saw the first five reels when there were only five goes on from there
  if (lastStills && Object.keys(lastStills).length > 1) more.push(['keep the pictures of your show', takeHome])
  if (keep.shows) more.push([keep.ended ? 'the late show' : 'the late show, without a script', () => begin(LATE)])
  if (canSee) more.push([EYE(), () => eye()])
  if (!Q.has('test') || Q.has('lang')) more.push([DE ? 'play in English' : 'auf Deutsch spielen', () => { store.set({ lang: DE ? 'en' : 'de' }); Q.has('lang') ? location.replace(location.href.replace(/([?&])lang=\w+&?/, '$1')) : location.reload() }])
  if (n && !keep.ended) more.push(['empty the seats', () => { keep.seated = []; store.set({ seated: [] }); posterDirty = true; seatAcc = 1 }])
  const main = keep.ended ? 'WIND IT BACK' : 'CLICK TO TAKE YOUR SEAT'; button(main, W / 2, y, Math.min(s, s * (W - 56) / measure(main, s)), () => begin(0), { hit: s * 1.7 }); const low = H * .977 - fs * .3, small = Math.max(14, fs * .66), wide = more.reduce((q, m) => q + measure(m[0], fs, o), 0), one = fs * (W * .92 - 22 * (more.length - 1)) / Math.max(1, wide) >= small, tight = more.length && (H < 520 || !one && low - y1 < fs * 2); if (tight) more.unshift(['The picture flickers.', null]); else text(U, line, W / 2, y1, fs, { align: 'center', color: BONE, font: 'hand', seed: 2 })
  // the small choices never lie on each other: one row (closer together and a little smaller if need be), else one below the other, else several rows
  const put = (m, x, y, q, hit) => m[1] ? button(m[0], x, y, q, m[1], { ...o, hit }) : text(U, m[0], x, y, q, { align: 'center', color: BONE, font: 'hand', seed: 2 })
  const ws = more.map(m => measure(m[0], fs, o)), sum = ws.reduce((q, w) => q + w, 0), N = more.length, room = W * .92, gap = clamp((room - sum) / Math.max(1, N - 1), 22, 54), k = Math.min(1, (room - gap * (N - 1)) / Math.max(1, sum)), rowAt = (L, y, q, g, hit) => { const u = q / fs, tot = L.reduce((a, m) => a + ws[more.indexOf(m)] * u + g, -g); let x = W / 2 - tot / 2; for (const m of L) { const w = ws[more.indexOf(m)] * u; put(m, x + w / 2, y, q, hit); x += w + g } }
  if (k * fs >= small) rowAt(more, tight ? y1 + 4 : Math.min(y1 + fs * 1.6, H - 22), fs * k, gap, 28)
  else if ((H - 16 - y1) / N >= fs * 1.25) { const lh = Math.min(32, (H - 16 - y1) / N); more.forEach((m, i) => put(m, W / 2, y1 + (i + 1) * lh, fs, 28)) }
  else { const q = Math.max(13, fs * .74), R = [[]]; let x = 0; more.forEach((m, i) => { const w = ws[i] * q / fs; if (x && x + w > room) { R.push([]); x = 0 } R.at(-1).push(m); x += w + 30 }); const top = tight ? y + 3 : y1, lh = Math.min(q * 1.7, (low - top) / R.length); R.forEach((L, i) => rowAt(L, top + (i + 1) * lh, q, 30, Math.min(28, lh))) }
}
let spot = null
function intermission() {
  const now = !d || d.late ? 1 : Math.min(LAST, d.reel || 1), top = Math.min(LAST, Math.max(keep.best || 1, keep.reel || 1, now)); if (keep.best !== top) { keep.best = top; store.set({ best: top }) }
  const act = { go: () => pause(false), sound: () => { mute(!muted); sound.setMuted(true) }, eye: () => eye(), leave: () => { real.stop(); state = 'poster'; posterDirty = true; sound.hAt = 0; sound.hand(); sound.setMuted(muted); sound.mood('silence', .5); for (const l of ['projector', 'rain', 'wind', 'fire', 'river', 'crowd', 'foyer', 'gate']) sound.loop(l, 0) } }
  const L = drawIntermission(U, W, H, { top, titles: TITLES, now, hover: hover?.id, muted, eye: canSee ? EYE() : '', touch: !!d?.touch, help: tr(helpLine(!!d?.touch)) + (real.active && !d?.touch ? tr('  L: when the camera hand gets stuck, this keeps its last forty seconds in a file. Only numbers, no picture.') : '') }); spot = L.glass
  for (const h of L) hits.push({ ...h, act: act[h.id] || (() => { sound.setMuted(muted); begin(+h.id.slice(5)) }) })
}

// ---------------------------------------------------------------- one picture
function tick(now) {
  raf = requestAnimationFrame(tick); const dt = clamp((now - last) / 1000, 0, .3); last = now   // a slow computer gets fewer pictures, but the story and its help keep real time
  if (state === 'show') real.film = lerp(real.film || dt, dt, .1)
  const err = frame(dt); if (err) throw err
}
const HS = []; let small = null
function frame(dt) {
  if (state === 'show') {
    const n = Math.max(1, Math.round(speed), Math.ceil(dt * speed / .05 - .01)); for (let i = 0; i < n && state === 'show'; i++) step(dt * speed / n)
    const busy = world.anyTouched() || d.burning || d.cardNow?.loose?.fallen || d.cardNow?.sheet || d.cardNow?.fall; filmAcc += dt * speed; let dirty = false
    if (filmAcc >= 1 / FILM_FPS) { filmT += Math.floor(filmAcc * FILM_FPS) / FILM_FPS; filmAcc %= 1 / FILM_FPS; dirty = true }
    if (dirty || busy) { dirty = true; F.setTransform(FQ, 0, 0, FQ, 0, 0)
      if (d.credits) { F.fillStyle = '#000'; F.fillRect(0, 0, FW, FH); const sc = d.credits.y || 0; d.credits.h = drawCredits(F, sc, d.credits.entries, { left: d.credits.left }); F.globalCompositeOperation = 'difference'; F.fillStyle = '#fff'; F.fillRect(0, 0, FW, FH); F.globalCompositeOperation = 'source-over'; drawCreditStills(F, sc, d.credits.entries, d.stills, { left: d.credits.left }); d.to.blank = 0 }
      else d.draw(F, filmT) }
    const soft = Math.min(dt, .05); drawSeats(soft); const h2 = d.small ? small : null
    if (d.wantStill && (d.wantStill.k === 'letters' ? d.cardNow?.loose : !d.cardNow && !d.black) && (d.wantStill.t -= dt * speed) <= 0) { d.stills[d.wantStill.k] = still(filmC, [hand, ...d.hands.filter(o => !o.ghost).map(o => o.h), h2], d.bare || d.look.blank > .5, d.handK); lastStills = d.stills; d.wantStill = null }
    HS.length = 0; for (const o of d.hands) HS.push(o.h)
    proj.render({ film: filmC, filmDirty: dirty, hand, hands: HS, hand2: h2, handDark: d.handK, look: d.look, theatre: d.theatre, burn: d.burning ? d.burn : null, time: clock, dt: soft }); d.theatre.seatsDirty = false
  }
  hud(Math.min(dt, .05))
}
function step(dt) {
  if (!(dt > 0)) return
  clock += dt
  if (['KeyW', 'KeyS', 'ArrowUp', 'ArrowDown'].some(k => keys.has(k))) mouse.glide = null; const gd = mouse.glide; if (gd) { gd.t += dt; mouse.depth = lerp(gd.a, gd.b, smooth(0, gd.secs, gd.t)); if (gd.t >= gd.secs) mouse.glide = null }
  if (keys.has('KeyW') || keys.has('ArrowUp')) mouse.depth = clamp(mouse.depth + dt * .75); if (keys.has('KeyS') || keys.has('ArrowDown')) mouse.depth = clamp(mouse.depth - dt * .95)
  if (drop && d.filmRuns && mouse.rest < .08) { drop = false; world.release() }
  hand.setDepth(mouse.depth); const p = proj.toFilm(mouse.x, mouse.y); const rest = d.cardNow && !d.cardNow.over && d.cardNow.style !== 'angry' && d.lower && !world.actors.some(a => a.palm) ? 1 : 0; mouse.rest = damp(mouse.rest || 0, rest, rest ? 5 : 9, dt); p.y = lerp(p.y, Math.max(p.y, 965), mouse.rest)   // you lower your hand to read
  const big = hand.present > .5 ? smooth(1.35, 2.5, hand.scale) : 0, a0 = hand._p || hand.pinch; hand.setTarget(p.x + d.off.x + d.knock.x + (big ? (a0.x - hand.palm.x) * big : 0), p.y + d.off.y + d.knock.y + (big ? (a0.y - hand.palm.y - 40) * big : 0)); hand.update(dt); if (real.active) { const sci = hand.locked && hand.pose === 'scissors'; if (sci) real._eye = 0; real.apply(dt, d.off.x + d.knock.x, d.off.y + d.knock.y); if (sci) hand.grip = real.gripV = 0; twoFingers(dt, sci); if (real.gripOn && !mouse.down && real.vis > .5 && (d.filmRuns || d.cardNow.loose || d.cardNow.strike)) grip(true) } { const far = clamp((hand.scale - .9) / 2.5); hand.blur = 3 + (hand.blur - 3) * .5; hand.darkness = lerp(.996, .95, far) }   // light does not go through a hand
  if (hand.pose !== 'wolf') { mouse.side = false; if (mouse.wolf) { mouse.wolf = false; hand.setFlip(1) } } else if (!mouse.side && !hand.grip) {   // the wolf turns to whoever is afraid of it. F still decides
    let q = null, best = 1e9; for (const a of world.actors) if (a.live && a.alpha > .5 && !a.palm) { const f = world.toFilm(a.x, a.y), k = Math.abs(f.x - hand.palm.x) - (a.id === 'mayor' ? 900 : 0); if (f.x > 0 && f.x < FW && k < best) { best = k; q = f } }
    if (q && Math.abs(q.x - hand.palm.x) > 70) { mouse.wolf = true; hand.setFlip(q.x > hand.palm.x ? -1 : 1) }
  }
  if (mouse.tap && (Math.hypot(hand.pinch.x - p.x, hand.pinch.y - p.y) < 40 || clock - mouse.tap > .5)) grip(true, true)
  d.by = eyeBy(); d.down = mouse.down; d.finger = d.touch ? proj.toFilm(mouse.x, mouse.y + 46).y - proj.toFilm(mouse.x, mouse.y).y : 0; d.update(dt); small = childHand(dt)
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
