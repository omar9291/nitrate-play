// The world inside the film: people, things, gravity, and what the shadow of a real hand does to them.
// Film runs at 18 pictures a second. Whatever the hand touches is real and runs at 60.
import { FW, FH, FILM_FPS, GROUND, clamp, lerp, smooth, damp, hash, TAU } from './const.js'
import { Puppet, CAST, drawProp } from './puppets.js'

export const SOULS = ['tilly', 'baker', 'widow', 'constable', 'mayor', 'professor', 'fiddler', 'lamplighter', 'cat']
const G = 1500, STEP_UP = 48
// how each person meets a hand from the sky: nerve (how close it may come), gait speeds
const NATURE = {
  tilly: { nerve: 1, walk: 92, run: 215 }, baker: { nerve: .55, walk: 62, run: 150 }, widow: { nerve: .3, walk: 48, run: 120 },
  constable: { nerve: .4, walk: 78, run: 175 }, mayor: { nerve: .15, walk: 82, run: 190 }, professor: { nerve: .8, walk: 88, run: 185 },
  fiddler: { nerve: .7, walk: 80, run: 190 }, lamplighter: { nerve: .6, walk: 52, run: 125 }, cat: { nerve: .65, walk: 95, run: 290 },
  amsel: { nerve: .3, walk: 46, run: 110 },
}
const nature = id => NATURE[id] || (/^tilly/.test(id) ? { nerve: 1, walk: CAST[id]?.walk ?? 75, run: CAST[id]?.run ?? 170 } : NATURE.baker)   // the older she gets, the calmer she walks
export const SOLID_POSES = ['open', 'flat', 'point']           // figures people can stand on and that can pinch. Whatever else a hand becomes, it is no floor

export class Actor {
  constructor(world, id, x, facing = 1) {
    this.w = world; this.id = id; this.p = new Puppet(id, 7 + SOULS.indexOf(id)); this.p.facing = facing; this.n = nature(id); this.soul = id
    this.x = x; this.y = world.set?.ground(x) ?? GROUND; this.vx = 0; this.vy = 0; this.scale = 1; this.alpha = 1
    this.state = 'ground'; this.order = null; this.mode = 'idle'; this.modeT = 0; this.acc = hash(x) / FILM_FPS; this.free = null
    this.touched = false; this.ever = false; this.frozen = false; this.trust = id === 'tilly' ? .5 : .1; this.fear = 0; this.minds = true
    this.emo = null; this.fallFrom = 0; this.palm = null; this.calm = 0; this.seen = false; this.wet = 0; this.rot = 0; this.say = null; this.exitSide = 0; this.waitT = 0; this.z = 0
    this.by = null; this.pale = 0; this.wish = null; this.leaving = null
  }
  get h() { return (CAST[this.id] || CAST.tilly).h * this.scale }
  get live() { return this.state !== 'gone' && this.state !== 'saved' }
  walk(x, o = {}) { this.order = { x, run: !!o.run, face: o.face, then: o.then }; return this }
  get busy() { return !!this.order }
  act(mode, secs = 1e9) { this.mode = mode; this.modeT = secs; this.order = null; return this }
  relax() { this.mode = 'idle'; this.modeT = 0; this.order = null; return this }
  emote(kind, secs = 1.6) { this.emo = { kind, t: 0, secs } }
  speak(text, secs = 3.2) { this.say = { text, t: 0, secs } }
  like(d) { const a = this.trust; this.trust = clamp(this.trust + d, -.6, 1); if (d > .04) this.emote('heart'); if (d < -.04) this.emote('storm'); return this.trust - a }
  scare(d) { this.fear = clamp(this.fear + d) }
  body() { return { x: this.x, y: this.y - this.h * .55 } }
  // somebody grows: another puppet goes on in the same step. `soul` stays who it was, world.get() finds both names
  become(id) {
    if (id === this.id || !CAST[id]) return this; this.p.become(id); this.id = id; this.n = nature(id); return this
  }

  tick(dt) {                                                 // called every screen picture
    if (!this.live) return
    if (this.emo && (this.emo.t += dt) > this.emo.secs) this.emo = null
    if (this.say && (this.say.t += dt) > this.say.secs) this.say = null
    if (this.touched) { this.acc = 0; this.step(dt); this.p.update(dt); return }
    if (this.frozen) return
    this.acc += dt; const q = 1 / FILM_FPS
    if (this.acc >= q) { const n = Math.min(3, Math.floor(this.acc / q)); this.acc -= n * q; for (let i = 0; i < n; i++) this.step(q); this.p.update(q * n) }
  }

  step(dt) {
    const w = this.w, H = w.hand, p = this.p
    this.fear = Math.max(0, this.fear - dt * .12); this.calm = Math.max(0, this.calm - dt); this.modeT -= dt
    if (this.modeT < 0 && this.mode !== 'idle') this.mode = 'idle'
    if (this.state === 'held' && this.stuck > 0) {            // a frozen picture sticks to the film: it takes a moment to come off
      this.stuck -= dt; const k = w.toWorld(H.pinch.x, H.pinch.y); this.rot = clamp((k.x - this.x) * .0012, -.16, .16) + Math.sin(this.stuck * 90) * .03; p.vel = { x: 0, y: 0 }; p.speed = 0
      if (this.stuck <= 0) { this.emote('!', 1); w.sound?.event('snap', { gain: .9, pan: w.pan(this.x) }); w.on.unstuck?.(this) } return
    }
    if (this.state === 'carried' && !this.by) { this.state = 'air'; this.fallFrom = this.y }
    if (this.state === 'held' || this.state === 'carried') {
      const P = this.by ? this.by.h.pinch : H.pinch, k = w.toWorld(P.x, P.y), hx = p.hang?.x || 0, hy = p.hang?.y ?? -this.h * .85
      const tx = k.x - hx * this.scale * p.facing, ty = k.y - hy * this.scale, ox = this.x, oy = this.y
      this.x = damp(this.x, tx, 26, dt); this.y = damp(this.y, ty, 26, dt)
      this.vx = lerp(this.vx, (this.x - ox) / dt, .3); this.vy = lerp(this.vy, (this.y - oy) / dt, .3)
      this.rot = damp(this.rot, clamp(-this.vx * .0006, -.5, .5), 7, dt)
      p.mode = 'dangle'; p.vel = { x: this.vx, y: this.vy }; p.speed = 0; p.look = this.trust > .3 ? k : null
      return
    }
    if (this.state === 'air' && !w.grav) { this.state = 'float'; this.palm = null }
    if (this.state === 'float') { if (!w.grav) return this.float(dt); this.state = 'air'; this.fallFrom = this.y }
    this.rot = damp(this.rot, 0, 9, dt)
    if (this.state === 'air') {
      this.vy = Math.min(1500, this.vy + G * w.grav * dt); const py = this.y; this.x += this.vx * dt; this.vx *= Math.exp(-dt * .9); this.y += this.vy * dt
      const f = w.floorAt(this.x, py, Math.max(STEP_UP, this.vy * dt + 8), this)
      if (this.vy > 0 && f && this.y >= f.y && py <= f.y + STEP_UP) {
        const drop = f.y - this.fallFrom; this.y = f.y; this.vy = 0; this.vx = 0; this.state = 'ground'; this.palm = f.hand ? { x: f.hand.palm.x, y: f.hand.palm.y, h: f.hand } : null
        this.act('land', drop > 260 ? .9 : .35); w.sound?.event('land', { gain: clamp(drop / 500, .25, 1), pan: w.pan(this.x) })
        if (w.frozenAll) this.ever = true
        if (!f.hand && drop > 300) { this.like(-.18); this.scare(.5) }
        w.on.land?.(this, drop, f.hand)
      } else if (this.y > 1250) w.fellOut(this)
      p.mode = 'fall'; p.vel = { x: this.vx, y: this.vy }; p.speed = 0; return
    }
    // on the ground or on the hand
    if (this.palm) {                                          // carried along by the hand
      const P = this.palm.h?.palm || H.palm, sx = (P.x - this.palm.x) / w.cam.zoom, sy = (P.y - this.palm.y) / w.cam.zoom
      this.x += sx; this.y += sy; this.palm.x = P.x; this.palm.y = P.y
    }
    let speed = 0; if (this.ever && !this.order && !this.palm && !w.frozenAll && (this.x < w.minX || this.x > w.maxX)) this.walk(clamp(this.x, w.minX + 60, w.maxX - 60))
    const react = this.minds && this.react(dt)
    if (this.order && !react) {
      const o = this.order, d = o.x - this.x, v = (o.run ? this.n.run : this.n.walk) * (this.mode === 'carry' ? .8 : 1) * (o.slow ?? 1)
      if (Math.abs(d) <= v * dt + 1) { this.x = o.x; this.order = null; if (o.face) p.facing = o.face; o.then?.(this) }
      else {
        const nx = this.x + Math.sign(d) * v * dt, ahead = w.floorAt(nx + Math.sign(d) * 14, this.y, STEP_UP, this)
        if (ahead || o.leap) { this.x = nx; p.facing = Math.sign(d); speed = v; this.waitT = 0 }
        else { this.waitT += dt; p.facing = Math.sign(d) }     // stands at an abyss and waits
      }
    } else if (react?.vx) { const nx = this.x + react.vx * dt; if (w.floorAt(nx + Math.sign(react.vx) * 20, this.y, STEP_UP, this) && (react.out || (react.vx > 0 ? nx < w.maxX : nx > w.minX))) { this.x = nx; p.facing = Math.sign(react.vx); speed = Math.abs(react.vx) } else if (nx <= w.minX || nx >= w.maxX) react.mode = 'cower' }
    else if (this.free && !react && this.mode === 'idle' && this.modeT < -hash(this.x * 13 | 0) * 4 - 1) { const [a, b] = this.free; let best = this.x, bd = -1; for (let i = 0; i < 5; i++) { const x = a + hash((this.x * 7 + w.time * 31 + i * 77) | 0) * (b - a); let m = 1e9; for (const o of w.actors) if (o !== this && o.live) m = Math.min(m, Math.abs((o.order ? o.order.x : o.x) - x)); if (m > bd) { bd = m; best = x } } this.walk(best); this.modeT = 0 }
    const f = w.floorAt(this.x, this.y, STEP_UP, this) || (this.leaving != null ? { y: this.y, hand: null } : null)
    if (!f || f.y > this.y + 60) { this.state = 'air'; this.fallFrom = this.y; this.palm = null; this.vy = 0; return }
    this.y = f.hand && this.palm ? f.y : damp(this.y, f.y, 30, dt)
    if (f.hand && this.palm?.h !== f.hand) { const on = !this.palm; this.palm = { x: f.hand.palm.x, y: f.hand.palm.y, h: f.hand }; this.ever = true; if (on) w.on.aboard?.(this, f.hand) }
    if (!f.hand) this.palm = null
    p.speed = speed; p.vel = { x: 0, y: 0 }
    p.mode = speed ? (this.mode === 'push' || this.mode === 'carry' ? this.mode : speed > this.n.walk * 1.25 ? 'run' : 'walk') : react?.mode || (this.waitT > .2 ? 'lookup' : this.mode)
    p.look = react?.look || this.lookAt || null
  }

  // no ground and no weight: hang in the light, turn a little, sink gently onto whatever lies below
  float(dt) {
    const w = this.w, H = w.hand, p = this.p, k = SOULS.indexOf(this.soul) + 2, t = w.time, to = this.wish || (this.order && { x: this.order.x, y: this.y }), out = this.leaving != null; let ax = Math.cos(t * .43 + k * 1.7) * 9, ay = Math.sin(t * .71 + k * 2.3) * 17
    if (to) { ax += clamp((to.x - this.x) * 1.2, -110, 110); ay += clamp((to.y - this.y) * 1.2, -110, 110); if (this.order && Math.abs(to.x - this.x) < 14) { const o = this.order; this.order = null; if (o.face) p.facing = o.face; o.then?.(this) } }
    const top = Math.max(160, Math.min(this.h + 40, 420)); if (!out) { ax += (clamp(this.x, w.minX, w.maxX) - this.x) * 2.4; ay += (clamp(this.y, top, 740) - this.y) * 2.4 }
    if (H?.solid && H.present > .6 && H.pose !== 'flat') { const b = this.body(), f = w.toFilm(b.x, b.y), q = smooth(170, 30, H.sdf(f.x, f.y)); if (q) { ax += H.vx * .9 * q; ay += H.vy * .9 * q } }   // the air a hand moves
    this.vx = clamp((this.vx + ax * dt) * Math.exp(-dt * 1.3), -260, 260); this.vy = clamp((this.vy + ay * dt) * Math.exp(-dt * 1.3), -260, 260)
    const f = out || this.wish?.free ? null : w.surface(this.x, this.y, 14, this); if (f && f.y - this.y < 260) this.vy = damp(this.vy, 80, 3, dt)
    this.x += this.vx * dt; this.y += this.vy * dt; this.rot = damp(this.rot, clamp(this.vx * .0009, -.3, .3) + Math.sin(t * .37 + k) * .06, 2.4, dt)
    if (f && this.vy > 0 && this.y >= f.y) { this.y = f.y; this.vx = this.vy = 0; this.wish = null; this.state = 'ground'; this.palm = f.hand ? { x: f.hand.palm.x, y: f.hand.palm.y, h: f.hand } : null; this.act('land', .35); w.sound?.event('land', { gain: .22, pan: w.pan(this.x) }); w.on.land?.(this, 0, f.hand); if (f.hand) w.on.aboard?.(this, f.hand) }
    if (Math.abs(this.vx) > 24) p.facing = Math.sign(this.vx); p.mode = 'dangle'; p.vel = { x: this.vx, y: this.vy }; p.speed = 0; p.look = this.lookAt || null
  }

  // What does this person do about the hand right now? Returns null when nothing special.
  react(dt) {
    const w = this.w, H = w.hand
    if (this.palm?.h && this.palm.h !== H) { const R = this.palm.h; return this.order ? null : { mode: Math.hypot(R.vx, R.vy) > 700 ? 'cower' : this.trust > .25 ? 'sit' : 'cower', look: null } }
    if (w.frozenAll) return this.flee(dt)
    if (!H || H.present < .5) return null
    const b = this.body(), f = w.toFilm(b.x, b.y), pk = w.toWorld(H.palm.x, H.palm.y)
    if (H.pose === 'wolf' && H.solid && this.id !== 'tilly') {
      const d = Math.hypot(H.palm.x - f.x, H.palm.y - f.y)
      if (d < (H.grip > .5 ? 520 : 300)) { this.scare(dt * (H.grip > .5 ? 3 : .9)) }
    }
    if (this.palm) return this.order ? null : { mode: H.vy < -260 || Math.hypot(H.vx, H.vy) > 700 ? 'cower' : this.trust > .25 ? 'sit' : 'cower', look: null }
    if (this.fear > .55 && this.calm <= 0) {
      const s = Math.sign(this.x - pk.x) || 1; return { vx: s * this.n.run * (this.wall ? 0 : 1), mode: 'cower' }
    }
    if (this.fear > .3) return { mode: 'cower', look: pk }
    if (this.scripted) return null
    if (H.solid && this.id === 'cat' && H.pose === 'rabbit') { const dx = pk.x - this.x; if (!this.hunt) { this.hunt = 1; this.emote('!') } return Math.abs(dx) > 70 ? { vx: Math.sign(dx) * this.n.run * .8, mode: 'run', look: pk } : { mode: 'cheer', look: pk } } this.hunt = 0
    if (H.solid && H.pose === 'point' && this.trust > -.2) { const t = w.toWorld(H.tip.x, H.tip.y), dx = t.x + w.slot(this) - this.x; return Math.abs(dx) > 22 ? { vx: Math.sign(dx) * (Math.abs(dx) > 240 ? this.n.run * .8 : this.n.walk), mode: 'walk', look: t } : { mode: this.trust > .3 ? 'wave' : 'lookup', look: t } }
    if (H.solid) {
      const d = H.sdf(f.x, f.y), near = 60 + 110 * (1 - this.n.nerve) * (1 - Math.max(0, this.trust))
      if (d < near && Math.hypot(H.vx, H.vy) > 60) {
        if (!this.seen) { this.seen = true; this.emote('!'); w.on.firstLook?.(this) }
        if (this.trust > .3) return this.order ? null : { mode: 'wave', look: pk }
        return { mode: 'cower', look: pk }
      }
      if (d < 330 && !this.order && this.mode === 'idle') return { mode: 'lookup', look: pk }
    }
    return null
  }
  // the film is jammed and burning: those who were touched are alive and look for cool places
  flee() {
    const w = this.w, H = w.hand, B = w.burn, b = this.body(), f = w.toFilm(b.x, b.y)
    if (this.palm) return { mode: Math.hypot(H.vx, H.vy) > 500 ? 'cower' : 'sit' }
    if (!B) return null
    const heat = (dx) => B.heat(f.x + dx, f.y) + B.at(f.x + dx, f.y) * 2, here = heat(0), l = heat(-110) + heat(-60), r = heat(110) + heat(60)
    // a flat hand that lies near is a lifeboat for everybody who trusts it
    if (H.present > .6 && H.solid && H.pose === 'flat') {
      const px = w.toWorld(H.palm.x, H.palm.y), dx = px.x - this.x, fl = H.floor(w.toFilm(this.x + Math.sign(dx) * 30, 0).x)
      if (Math.abs(dx) < 340 && Math.abs(px.y - this.y) < 120 && this.trust > -.2) { if (Math.abs(dx) > 26) return { vx: Math.sign(dx) * this.n.run * .8, mode: 'run' }; return { mode: 'cheer' } }
    }
    if (H.present > .6 && H.solid && H.pose === 'point' && this.trust > .05) { const t = w.toWorld(H.tip.x, H.tip.y), way = H.tip.x < 170 ? -1 : H.tip.x > FW - 170 ? 1 : 0
      if (way && w.exits && !this.locked && this.trust > .3) {   // who trusts you leaves without being carried, one after the other
        if ((way < 0 ? f.x < 12 : f.x > FW - 12)) { w.save(this, f); return null }
        const ahead = w.actors.some(o => o !== this && o.live && !o.frozen && !o.palm && !o.locked && o.trust > .3 && (o.x - this.x) * way > 0 && (o.x - this.x) * way < 46); return ahead ? { mode: 'cheer', look: t } : { vx: way * this.n.run * .8, mode: 'run', look: t, out: true }
      }
      const dx = t.x + w.slot(this) - this.x; if (Math.abs(dx) > 24) return { vx: Math.sign(dx) * this.n.run, mode: 'run', look: t } }
    if (here > .18 || Math.max(l, r) > .5) { const s = l < r ? -1 : 1; if (Math.min(l, r) < .9) return { vx: s * this.n.run * .7, mode: 'run' } }
    return { mode: here > .1 ? 'cower' : hash((w.time * .7 + this.x) | 0) > .5 ? 'wave' : 'lookup', look: w.toWorld(H.palm.x, H.palm.y) }
  }
  draw(ctx) {
    if (!this.live) return
    this.p.draw(ctx, this.x, this.y, this.scale, { alpha: this.alpha * (this.pale ? lerp(1, .28, this.pale) : 1), rot: this.rot })
  }
}

export class Thing {
  constructor(world, name, x, y, o = {}) { Object.assign(this, { w: world, name, x, y, vx: 0, vy: 0, rot: 0, vr: 0, s: 1, r: 40, grab: true, fixed: false, state: 'rest', grav: 1, bounce: .25, t: hash(x | 0) * 9, acc: 0, live: true, touched: false, opt: {}, alpha: 1 }, o) }
  body() { return { x: this.x, y: this.y - (this.cy || 0) } }
  tick(dt) {
    if (!this.live) return; this.t += dt
    if (this.touched) return this.step(dt)
    if (this.w.frozenAll && !this.real) return
    this.acc += dt; const q = 1 / FILM_FPS; while (this.acc >= q) { this.acc -= q; this.step(q) }
  }
  step(dt) {
    const w = this.w, H = w.hand
    if (this.state === 'carried' && !this.by) this.state = 'free'
    if (this.state === 'held' || this.state === 'carried') {
      const P = this.by ? this.by.h.pinch : H.pinch, k = w.toWorld(P.x, P.y), ox = this.x, oy = this.y
      this.x = damp(this.x, k.x, 28, dt); this.y = damp(this.y, k.y + (this.cy || 0), 28, dt); this.vx = lerp(this.vx, (this.x - ox) / dt, .35); this.vy = lerp(this.vy, (this.y - oy) / dt, .35)
      this.rot = damp(this.rot, clamp(this.vx * .0009, -.7, .7), 8, dt); return
    }
    if (this.think) this.think(this, dt)
    if (this.fixed) return
    this.vy = Math.min(1500, this.vy + G * this.grav * w.grav * dt); if (!w.grav) { const q = Math.exp(-dt * 1.3); this.vx = (this.vx + (clamp(this.x, w.minX, w.maxX) - this.x) * 2.4 * dt) * q; this.vy = (this.vy + (clamp(this.y, 90, 790) - this.y) * 2.4 * dt) * q } if (this.drag) { this.vx *= Math.exp(-dt * this.drag); this.vy *= Math.exp(-dt * this.drag) }
    const py = this.y; this.x += this.vx * dt; this.y += this.vy * dt; this.rot += this.vr * dt
    const f = this.ghost ? null : w.floorAt(this.x, py, Math.max(30, this.vy * dt + 6))
    if (f && this.y >= f.y && this.vy >= 0) {
      this.y = f.y; if (this.vy > 160) w.sound?.event('drop', { gain: .5, pan: w.pan(this.x) }); this.vy = this.vy > 160 ? -this.vy * this.bounce : 0; this.vx *= f.hand ? .4 : .6; this.vr *= .5; if (!this.vy) this.rot = damp(this.rot, 0, 8, dt)
      if (f.hand) { this.x += (f.hand.vx * dt) / w.cam.zoom; this.onHand = true } else this.onHand = false
      this.onFloor?.(this)
    } else if (this.y > 1300) { this.live = false; this.onLost?.(this) }
  }
  draw(ctx) { if (this.live) drawProp(ctx, this.name, this.x, this.y, this.s, { rot: this.rot, t: this.t, alpha: this.alpha, ...this.opt }) }
}

export class World {
  constructor({ sound } = {}) { this.sound = sound; this.cam = { x: 600, y: 450, zoom: 1 }; this.camTo = null; this.actors = []; this.things = []; this.time = 0; this.on = {}; this.hand = null; this.set = null; this.held = null; this.frozenAll = false; this.burn = null; this.minX = 60; this.maxX = 2340
    this.env = { rain: 0, wind: 0, night: 0, lampsLit: 0, smoke: 0, monument: 0, shade: null, floor: null, dt: 0 }; this.dark = 0; this.saved = []; this.lost = []; this.exits = false; this.outside = []; this.shake = 0; this.home() }
  // what a place may change and the next place must not inherit
  home() { for (const l of this.layers || []) l.dispose?.(); this.layers = []; this.hands = []; this.grav = 1; this.gather = 66; this.tug = null; this.noFloor = false; this.shake = 0; this.env.haze = 0; this.env.monument = 0; this.gone = [] }
  use(set) { if (this.set !== set) this.set?.dispose?.(); this.home(); this.set = set; this.actors = []; this.things = []; this.on = {}; this.held = null; this.frozenAll = false; this.exits = false; this.minX = set.minX ?? 50; this.maxX = set.maxX ?? set.width - 50; this.cam = { x: 600, y: 450, zoom: 1 }; this.camTo = null }
  add(id, x, facing = 1, { y } = {}) { const a = new Actor(this, id, x, facing); if (y != null || !this.grav) { a.y = y ?? 460; a.fallFrom = a.y; const g = this.set?.ground(x); if (g == null || g > a.y + 4) a.state = 'air' } if (id === 'mayor') a.p.short = !!this.short; const m = this.memory?.[id]; if (m) { a.trust = m.trust; a.ever = m.ever; a.seen = m.seen } this.actors.push(a); return a }
  put(name, x, y, o) { const t = new Thing(this, name, x, y, o); this.things.push(t); return t }
  get(id) { return this.actors.find(a => a.id === id) || this.actors.find(a => a.soul === id) }
  remember() { this.memory ||= {}; for (const a of this.actors) this.memory[a.soul] = { trust: a.trust, ever: a.ever, seen: a.seen } }
  toFilm(x, y) { const c = this.cam; return { x: (x - c.x) * c.zoom + 600, y: (y - c.y) * c.zoom + 450 } }
  toWorld(x, y) { const c = this.cam; return { x: (x - 600) / c.zoom + c.x, y: (y - 450) / c.zoom + c.y } }
  pan(x) { return clamp((this.toFilm(x, 0).x - 600) / 700, -1, 1) }
  look(x, zoom = 1, y = 450, rate = 1.6) { this.camTo = { x, y, zoom, rate } }
  cut(x, zoom = 1, y = 450) { this.cam.x = x; this.cam.y = y; this.cam.zoom = zoom; this.camTo = null }

  slot(a) { const L = this.actors.filter(o => o.live && !o.palm); return (L.indexOf(a) - (L.length - 1) / 2) * this.gather }                    // everybody finds a place in the row around the finger
  // highest surface at x that is not more than `up` above the feet: ground, a layer, the hand of the player or another hand that carries. hand = whose, null = no hand
  floorAt(x, y, up = STEP_UP, who = null) {
    const f = this.surface(x, y, up, who); if (f || !who || who.state === 'air' || who.state === 'float') return f
    let a = null, b = null                                      // a crack between wrist and river bank is no abyss: feet are longer than that
    for (let k = 8; k <= 48 && !(a && b); k += 8) { a ||= this.surface(x - k, y, up, who); b ||= this.surface(x + k, y, up, who) }
    return a && b && Math.abs(a.y - b.y) < STEP_UP ? { y: Math.min(a.y, b.y), hand: a.hand && b.hand, layer: a.layer || b.layer } : null
  }
  surface(x, y, up, who) {
    let best = null; const g = this.set.ground(x)
    if (g != null && g >= y - up) best = { y: g, hand: null, layer: null }
    for (const l of this.layers) if (l.floor) { const ly = l.floor(x, y, up, who); if (ly != null && ly >= y - up && (!best || ly < best.y)) best = { y: ly, hand: null, layer: l } }
    const H = this.hand
    if (H && !this.noFloor && (!who || H.pose === 'flat' || who.state !== 'float' && (who.palm || who.state === 'air' || !who.scripted))) best = this.onHand(H, x, y, up, best)
    for (const h of this.hands) best = this.onHand(h, x, y, up, best)
    return best
  }
  onHand(H, x, y, up, best) {
    if (!H.solid || H.present <= .6 || !SOLID_POSES.includes(H.pose)) return best
    const f = this.toFilm(x, y), hy = H.floor(f.x); if (hy == null || !H.tray && !this.grav && hy > 880 || H.tray && (f.x < H.tray.x0 - 6 || f.x > H.tray.x1 + 6)) return best
    const wy = this.toWorld(0, hy).y; return wy >= y - up && (!best || wy < best.y) ? { y: wy, hand: H, layer: null } : best
  }
  nearest(x, y, r = 95) {                                    // who or what could be pinched at this point of the picture
    const k = this.toWorld(x, y); let best = null, bd = r / this.cam.zoom
    for (const t of this.things) if (t.live && t.grab && t.state !== 'held') { const b = t.body(), d = Math.hypot(b.x - k.x, b.y - k.y) - t.r; if (d < bd) { bd = d; best = t } }
    for (const a of this.actors) if (a.live && !a.locked && a.leaving !== 0) { const yy = clamp(k.y, a.y - a.h, a.y), d = Math.hypot(a.x - k.x, yy - k.y) - 22; if (d < bd) { bd = d; best = a } }
    return best
  }
  grabAt() {                                                 // the button went down: what is between thumb and finger?
    const H = this.hand; if (this.held) this.release(); if (!H?.solid || H.present < .6 || !SOLID_POSES.includes(H.pose)) return null
    const best = this.nearest(H.pinch.x, H.pinch.y)
    if (!best) return null
    if (best.by) { if (best.by.firm) { this.tug = best; this.on.tug?.(best); return best } best.by.drop() }   // out of his fingers, or he does not let go and both pull
    if (this.frozenAll && best instanceof Actor) best.stuck = best.woke && best.trust > .3 ? 0 : best.woke ? .25 : .6
    this.held = best; if (best instanceof Actor) { best.state = 'held'; best.palm = null; best.order = null; best.ever = true; best.liftedFrom = best.y } else { best.state = 'held'; best.fixed = false }
    this.sound?.event('grab', { pan: this.pan(best.x) }); if (best instanceof Actor) this.sound?.theme(best.id, 'lift'); this.on.grab?.(best); return best
  }
  release() {
    this.tug = null; const b = this.held; if (!b) return; this.held = null; const H = this.hand, k = this.grav ? .7 : .33
    const vx = clamp(H.vx / this.cam.zoom, -900, 900) * k, vy = clamp(H.vy / this.cam.zoom, -900, 700) * k
    const f = this.toFilm(b.x, b.y - (b.h || 0) * .5)
    if (b instanceof Actor) {
      if (this.exits && (f.x < 10 || f.x > FW - 10)) return this.save(b, f)
      b.state = 'air'; b.vx = vx; b.vy = vy; b.fallFrom = b.y; b.calm = 1.5
    } else { b.state = 'free'; b.vx = vx; b.vy = vy; b.vr = vx * .004 }
    this.on.drop?.(b)
  }
  save(a, f) { if (!a.live) return; a.state = 'saved'; a.palm = null; if (this.held === a) this.held = null; this.saved.push(a.id); this.outside.push({ id: a.id, x: f.x, y: f.y + a.h * .5, vy: 0, t: 0, side: f.x < 600 ? -1 : 1, p: a.p }); this.sound?.event('save', { pan: f.x < 600 ? -.7 : .7 }); this.on.saved?.(a) }
  // somebody goes on his own: -1 or 1 walks out of the picture on that side, 0 fades into the light. Nobody is saved and nobody is lost by it
  leave(a, dir = 1) {
    if (!a.live || a.leaving != null) return a; if (this.held === a) this.release(); a.by?.drop(); a.leaving = dir; a.minds = false; a.locked = a.scripted = true; a.wish = null
    if (dir) { const e = this.toWorld(dir < 0 ? -110 : FW + 110, 0).x; a.walk(e); a.order.leap = true; if (!this.grav) a.wish = { x: e + dir * 200, y: a.y, free: true } } else a.goT = 0; return a
  }
  lose(a) { if (!a.live || a.going) return; a.going = 1; this.on.losing?.(a) }
  fellOut(a) { this.sound?.event('splash', { pan: this.pan(a.x) }); a.state = 'ground'; a.vy = 0; if (this.on.fell) this.on.fell(a); else { a.x = clamp(a.x, this.minX, this.maxX); a.y = GROUND } }

  update(dt, film = dt) {                                    // dt = real time, film = film time (0 while the film stands still)
    const H = this.hand; this.time += film
    if (this.camTo && film) { const c = this.cam, k = this.camTo; c.x = damp(c.x, k.x, k.rate, film); c.y = damp(c.y, k.y, k.rate, film); c.zoom = damp(c.zoom, k.zoom, k.rate, film) }
    const half = 600 / this.cam.zoom; if (this.set) this.cam.x = clamp(this.cam.x, half, this.set.width - half)
    // how dark is it for the people? nine probes through the picture
    let s = 0; if (H && H.present > .1) for (let i = 0; i < 9; i++) s += H.shade(200 + (i % 3) * 400, 200 + ((i / 3) | 0) * 250); this.dark = damp(this.dark, (s / 9) * (H?.present || 0), 3, dt)
    for (const l of this.layers) l.tick?.(dt, film)
    for (const a of this.actors) {
      a.touched = false
      if (!a.live) continue
      if (this.held === a || a.palm || a.by) a.touched = true
      else if (H?.solid && H.present > .6) { const b = a.body(), f = this.toFilm(b.x, b.y); if (f.x > -200 && f.x < 1400 && H.sdf(f.x, f.y) < 6) { a.touched = true; if (!a.ever) { a.ever = true; this.on.touched?.(a) } } }
      if (this.frozenAll) { a.frozen = !a.ever; if (a.ever && !a.woke) { a.woke = true; this.on.woke?.(a) } } else a.frozen = false
      if (a.going) { a.going += dt; a.alpha = clamp(1.8 - a.going); a.y -= dt * 26; if (a.alpha <= 0) { a.state = 'gone'; this.lost.push(a.id); this.on.lost?.(a) } if (this.held === a) this.held = null; continue }
      if (a.pale > 0 && a.ever) a.pale = Math.max(0, a.pale - dt / 1.2)                    // the shadow makes them black again
      if (a.leaving === 0) { a.goT += film; a.alpha = 1 - smooth(.1, 1.3, a.goT) } else if (a.leaving) { const f = this.toFilm(a.x, 0).x; if (f < -90 || f > FW + 90) a.alpha = 0 }
      if (a.leaving != null && a.alpha <= 0) { a.by?.let(a); a.state = 'gone'; a.palm = null; this.gone.push(a.soul); this.on.left?.(a); continue }
      const real = a.touched || this.frozenAll; if (real || film) a.tick(real ? dt : film)
      if (this.exits && a.live && this.held !== a && !a.by && a.leaving == null) { const f = this.toFilm(a.x, a.y - a.h * .5); if (f.x < 4 || f.x > FW - 4) this.save(a, f) }
      if (this.burn && this.frozenAll && a.live) { const b = a.body(), f = this.toFilm(b.x, b.y); if (f.x > 0 && f.x < FW && this.burn.at(f.x, f.y) > .55 && this.held !== a) { a.cook = (a.cook || 0) + dt; if (a.cook > .7) this.lose(a) } else a.cook = 0 }
    }
    if (film || this.frozenAll) for (const a of this.actors) for (const b of this.actors) { if (a === b || a.scripted || a.order || a.palm || b.palm || a.frozen || a.state !== 'ground' || b.state !== 'ground' || !a.live || !b.live) continue; const dx = a.x - b.x || (a.z - b.z || .5), gap = 74; if (Math.abs(dx) < gap) { const nx = a.x + Math.sign(dx) * dt * 46; if (nx > this.minX && nx < this.maxX && this.floorAt(nx, a.y)) a.x = nx } }
    for (const t of this.things) { t.touched = this.held === t || t.onHand || t.real || !!t.by; if (t.touched || film) t.tick(t.touched ? dt : film) }
    this.things = this.things.filter(t => t.live)
    for (const o of this.outside) o.t += dt
    const e = this.env; e.dt = film; e.shade = H && H.present > .3 && H.solid ? (x, y) => H.shade(x, y) : null; e.floor = H && H.present > .3 && H.solid ? x => H.floor(x) : null
  }
  // true = something in the picture moves with a hand or with a layer, so it is painted 60 times a second
  anyTouched() { return !!this.held || this.layers.some(l => l.live) || this.actors.some(a => a.live && (a.touched || a.palm)) || this.things.some(t => t.touched) }

  draw(ctx, t) {
    const c = this.cam; this.set.drawBack(ctx, c, t, this.env)
    ctx.save(); ctx.translate(600, 450); ctx.scale(c.zoom, c.zoom); ctx.translate(-c.x, -c.y)
    if (this.env.haze) { const y = GROUND - 130, g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(255,255,255,${this.env.haze})`); g.addColorStop(.55, `rgba(255,255,255,${this.env.haze * .62})`); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.save(); ctx.translate(c.x, y); ctx.scale(760, 250); ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2); ctx.restore() }
    for (const l of this.layers) if (l.z === 'back') l.draw(ctx, this, t)
    for (const k of this.things) if (k.back) k.draw(ctx)
    for (const l of this.layers) if (l.z === 'mid') l.draw(ctx, this, t)
    const list = this.actors.filter(a => a.live && a !== this.held).sort((a, b) => a.z - b.z || a.y - b.y); for (const a of list) a.draw(ctx)
    for (const k of this.things) if (!k.back && k !== this.held) k.draw(ctx)
    if (this.held) this.held.draw(ctx)
    for (const a of this.actors) if (a.live && a.emo) drawEmo(ctx, a.emo, a.x, a.y - a.h - 34 / Math.sqrt(c.zoom))
    ctx.restore()
    this.set.drawFront(ctx, c, t, this.env)
    for (const l of this.layers) if (l.z === 'front') l.draw(ctx, this, t)
  }
}

// small cut paper signs above the heads
function drawEmo(ctx, e, x, y) {
  const k = smooth(0, .18, e.t) * (1 - smooth(e.secs - .3, e.secs, e.t)), s = 15 * k; if (s < .5) return
  ctx.save(); ctx.translate(x, y - 8 * k); ctx.rotate(Math.sin(Math.floor(e.t * 9)) * .06); ctx.fillStyle = '#000'; ctx.beginPath()
  if (e.kind === 'heart') { ctx.moveTo(0, s); ctx.lineTo(-s * 1.05, -s * .1); ctx.lineTo(-s * .95, -s * .75); ctx.lineTo(-s * .45, -s * .95); ctx.lineTo(0, -s * .45); ctx.lineTo(s * .5, -s); ctx.lineTo(s, -s * .7); ctx.lineTo(s * 1.02, -s * .05); ctx.closePath() }
  else if (e.kind === '!') { ctx.moveTo(-s * .34, -s * 1.3); ctx.lineTo(s * .4, -s * 1.38); ctx.lineTo(s * .16, s * .3); ctx.lineTo(-s * .16, s * .34); ctx.closePath(); ctx.rect(-s * .2, s * .55, s * .42, s * .42) }
  else if (e.kind === 'storm') { ctx.moveTo(s * .5, -s * 1.2); ctx.lineTo(-s * .6, s * .1); ctx.lineTo(-s * .05, s * .1); ctx.lineTo(-s * .45, s * 1.2); ctx.lineTo(s * .7, -s * .2); ctx.lineTo(s * .1, -s * .2); ctx.closePath() }
  else if (e.kind === 'note') { ctx.ellipse(-s * .4, s * .7, s * .42, s * .3, -.3, 0, TAU); ctx.rect(-s * .06, -s * 1.1, s * .16, s * 1.8); ctx.moveTo(s * .1, -s * 1.1); ctx.lineTo(s * .8, -s * .6); ctx.lineTo(s * .7, -s * .1); ctx.lineTo(s * .1, -s * .6) }
  else if (e.kind === 'z') { ctx.moveTo(-s * .7, -s * .8); ctx.lineTo(s * .7, -s * .8); ctx.lineTo(s * .75, -s * .5); ctx.lineTo(-s * .2, s * .5); ctx.lineTo(s * .75, s * .5); ctx.lineTo(s * .75, s * .85); ctx.lineTo(-s * .75, s * .85); ctx.lineTo(-s * .75, s * .5); ctx.lineTo(s * .15, -s * .45); ctx.lineTo(-s * .7, -s * .45); ctx.closePath() }
  ctx.fill(); ctx.restore()
}
