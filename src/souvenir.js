// The projectionist keeps a few pictures of your show: stills for the credits and a strip to take home.
import { FW, FH, clamp, hash, rnd } from './const.js'
import { text } from './titles.js'

const SW = 480, SH = 360, BONE = '#efe6d2', INK = '#0b0908', RED = '#b3261e'
export const CAPTION = { notice: 'They look up.', lift: 'Gently.', letters: 'The good letters.', night: 'A quarter past nine.', bridge: 'Warm fingers.', wolf: 'The war.', bird: 'A dove!', rabbit: '...Ha.', moon: 'The moon.', fire: 'Hold on.', wave: 'Tilly.' }
export const ORDER = Object.keys(CAPTION)

// tapered capsules as plain shapes, for a hand that is only known by its bones
export function drawCaps(g, caps, n) {
  g.beginPath()
  for (let i = 0; i < n; i++) {
    const o = i * 8, [ax, ay, ra, bx, by, rb] = [caps[o], caps[o + 1], caps[o + 2], caps[o + 3], caps[o + 4], caps[o + 5]]; if (caps[o + 7] < 0) continue
    const d = Math.hypot(bx - ax, by - ay) || 1, a = Math.atan2(by - ay, bx - ax), q = Math.acos(clamp((ra - rb) / d, -1, 1))
    g.moveTo(ax + Math.cos(a + q) * ra, ay + Math.sin(a + q) * ra); g.arc(ax, ay, Math.max(.1, ra), a + q, a - q + Math.PI * 2); g.arc(bx, by, Math.max(.1, rb), a - q, a + q); g.closePath()
  }
  g.fill()
}
// one still: the film picture plus the shadow that was on it
export function still(film, hand, hand2, blank) {
  const c = document.createElement('canvas'); c.width = SW; c.height = SH; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'
  if (blank) { g.fillStyle = '#fff'; g.fillRect(0, 0, SW, SH) } else g.drawImage(film, 0, 0, SW, SH)
  if (hand && hand.present > .4 && hand.count) {
    const W = 240, H = 180, m = document.createElement('canvas'); m.width = W; m.height = H; const mg = m.getContext('2d'), im = mg.createImageData(W, H)
    for (let y = 0, i = 3; y < H; y++) for (let x = 0; x < W; x++, i += 4) im.data[i] = 255 * clamp(hand.shade((x + .5) * FW / W, (y + .5) * FH / H) * hand.present)
    mg.putImageData(im, 0, 0); g.drawImage(m, 0, 0, SW, SH)
  }
  if (hand2?.caps) { g.save(); g.scale(SW / FW, SH / FH); g.fillStyle = 'rgba(0,0,0,.93)'; drawCaps(g, hand2.caps, hand2.count); g.restore() }
  return c
}
// credits: where the stills stand between the lines of the list (same steps as drawCredits)
export function drawCreditStills(g, scroll, entries, stills) {
  let y = FH - scroll
  for (const e of entries) {
    if (e.gap) { if (e.stills && y < FH + 20 && y + e.gap > -20) { const n = e.stills.length, w = n > 1 ? 380 : 440, h = w * .75, x0 = 600 - (n * w + (n - 1) * 34) / 2
      e.stills.forEach((k, i) => { const x = x0 + i * (w + 34), t = y + (e.gap - h) / 2 + 6, r = (hash(k.length * 3 + i) - .5) * .035; g.save(); g.translate(x + w / 2, t + h / 2); g.rotate(r); g.fillStyle = '#000'; g.fillRect(-w / 2 - 9, -h / 2 - 9, w + 18, h + 18); g.drawImage(stills[k], -w / 2, -h / 2, w, h); g.restore() }) } y += e.gap }
    else y += e.head !== undefined ? 96 : 56
  }
}
export const creditRows = have => { const k = ORDER.filter(q => have[q]), out = []; for (let i = 0; i < k.length; i += 2) out.push({ gap: 350, stills: k.slice(i, i + 2) }); return out }

// the strip to take home, as a picture
export function strip(have, { seats = 0, date = new Date() } = {}) {
  const keys = ORDER.filter(k => have[k]).slice(-8), n = Math.max(keys.length, 3), per = Math.min(4, n), rows = Math.ceil(n / per), fw = 460, fh = 345, gap = 26, rowH = fh + 128, W = per * (fw + gap) + gap + 120, H = 330 + rows * (rowH + 34) + 110
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = BONE; g.fillRect(0, 0, W, H)
  g.fillStyle = 'rgba(60,40,20,.05)'; const R = rnd(5); for (let i = 0; i < W * H / 900; i++) g.fillRect(R() * W, R() * H, 1 + R() * 2, 1)
  text(g, 'NITRATE', 60, 190, 120, { color: INK, seed: 2 }); text(g, 'pictures from your show, ' + date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), 62, 262, 30, { color: INK, font: 'hand', seed: 3 })
  text(g, seats + ' of 9 seats taken', W - 60, 190, 34, { align: 'right', color: RED, seed: 4 })
  for (let r = 0; r < rows; r++) {
    const y = 310 + r * (rowH + 34), ks = keys.slice(r * per, r * per + per); g.fillStyle = INK; g.fillRect(0, y, W, rowH)
    g.fillStyle = BONE; for (let x = 14 - (r * 17) % 40; x < W; x += 42) for (const yy of [y + 12, y + rowH - 32]) { g.beginPath(); g.roundRect ? g.roundRect(x, yy, 22, 20, 5) : g.rect(x, yy, 22, 20); g.fill() }
    const EMPTY = ['Here the projectionist was eating.', 'You were asked to be quiet.', 'No picture. It was a good moment.']; for (let i = ks.length; i < per; i++) { const x = 60 + gap / 2 + i * (fw + gap), t = y + 44; g.fillStyle = '#2a211a'; g.fillRect(x, t, fw, fh); g.fillStyle = 'rgba(239,230,210,.09)'; for (let q = 0; q < 9; q++) g.fillRect(x + fw * hash(i * 9 + q), t, 1.5, fh); text(g, EMPTY[(i + r) % 3], x + 4, t + fh + 34, 21, { color: BONE, font: 'hand', seed: i }) }   // unexposed film
    ks.forEach((k, i) => { const x = 60 + gap / 2 + i * (fw + gap), t = y + 44; g.drawImage(have[k], x, t, fw, fh); g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = k === 'fire' ? '#ff9a5c' : k === 'night' || k === 'moon' ? '#a9bdf7' : '#ffe2ad'; g.fillRect(x, t, fw, fh); g.restore(); text(g, CAPTION[k], x + 4, t + fh + 34, 21, { color: BONE, font: 'hand', seed: i }) })
  }
  text(g, 'A film that can see your hand.  Highly flammable.', 62, H - 44, 26, { color: INK, font: 'hand', seed: 6 })
  return c
}
