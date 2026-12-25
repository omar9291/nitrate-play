// The projectionist keeps a few pictures of your show: stills for the credits and a strip to take home.
import { FW, FH, clamp, hash, rnd } from './const.js'
import { DE, tr } from './lang.js'
import { text, creditHeight } from './titles.js'

const SW = 480, SH = 360, BONE = '#efe6d2', INK = '#0b0908', RED = '#b3261e'
export const CAPTION = { notice: 'They look up.', lift: 'Gently.', letters: 'The good letters.', night: 'A quarter past nine.', bridge: 'Warm fingers.', wolf: 'The war.', bird: 'A dove!', rabbit: '...Ha.', moon: 'The moon.', fire: 'Hold on.', wave: 'Tilly.',
  forest: 'All thumbs.', holes: 'That was good paper.', eye: 'It blinked.', amsel: 'Picture twelve.', strip: 'The right way round.', bridge10: 'Ten fingers.', ageing: 'As one does.', bird11: 'It took two.' }   // bird is the dove of reel four, bird11 the last one, made by two hands
export const ORDER = Object.keys(CAPTION)
const LATER = new Set(ORDER.slice(ORDER.indexOf('forest')))   // pictures of the second half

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
// One still: the film picture plus the shadows that were on it. still(film, hands, blank, dark): hands = all hands in the light, the player's first (a Hand, an OldHand, a small hand that only has bones, or nothing),
// blank = bare light instead of the picture, dark = how black the player's shadow is just now (d.handK). The old call still(film, hand, hand2, blank) works as before.
export function still(film, hands, blank, dark = 1) {
  if (!Array.isArray(hands)) { hands = [hands, blank && blank.caps ? { caps: blank.caps, count: blank.count } : null]; blank = dark === 1 ? false : dark; dark = 1 }
  const c = document.createElement('canvas'); c.width = SW; c.height = SH; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'
  if (blank) { g.fillStyle = '#fff'; g.fillRect(0, 0, SW, SH) } else g.drawImage(film, 0, 0, SW, SH)
  const W = 240, H = 180, L = hands.map(h => h?.h || h), soft = L.map((h, i) => h?.shade && h.present > .4 && h.count ? [h, h.present * (i ? 1 : dark)] : null).filter(Boolean)
  if (soft.length) { // two shadows on one spot are not darker than one
    const m = document.createElement('canvas'); m.width = W; m.height = H; const mg = m.getContext('2d'), im = mg.createImageData(W, H)
    for (const [h, k] of soft) { const e = h.blur + 6, B = h.box || [0, 0, FW, FH], x0 = clamp(Math.floor((B[0] - e) / FW * W), 0, W), x1 = clamp(Math.ceil((B[2] + e) / FW * W), 0, W), y0 = clamp(Math.floor((B[1] - e) / FH * H), 0, H), y1 = clamp(Math.ceil((B[3] + e) / FH * H), 0, H)
      for (let y = y0; y < y1; y++) for (let x = x0, i = (y * W + x0) * 4 + 3; x < x1; x++, i += 4) { const v = 255 * clamp(h.shade((x + .5) * FW / W, (y + .5) * FH / H) * k); if (v > im.data[i]) im.data[i] = v } }
    mg.putImageData(im, 0, 0); g.drawImage(m, 0, 0, SW, SH)
  }
  for (const h of L) if (h?.caps && !h.shade) { g.save(); g.scale(SW / FW, SH / FH); g.fillStyle = 'rgba(0,0,0,.93)'; drawCaps(g, h.caps, h.count); g.restore() }
  return c
}
// credits: where the stills stand between the lines of the list (same steps as drawCredits, and the same opt.left)
export function drawCreditStills(g, scroll, entries, stills, { left = false } = {}) {
  let y = FH - scroll; const mid = left ? 424 : 600
  for (const e of entries) {
    const step = creditHeight(e, left); if (e.gap && e.stills && y < FH + 20 && y + step > -20) { const S = e.stills.filter(k => stills[k]), n = S.length, w = left ? Math.min(n > 1 ? 322 : 420, (e.gap - 62) / .75) : n > 1 ? 380 : 440, h = w * .75, x0 = mid - (n * w + (n - 1) * 34) / 2
      S.forEach((k, i) => { const x = x0 + i * (w + 34), t = y + (e.gap - h) / 2 + 6, r = (hash(k.length * 3 + i) - .5) * .035; g.save(); g.translate(x + w / 2, t + h / 2); g.rotate(r); g.fillStyle = '#000'; g.fillRect(-w / 2 - 9, -h / 2 - 9, w + 18, h + 18); g.drawImage(stills[k], -w / 2, -h / 2, w, h); g.restore() }) }
    y += step
  }
}
// the pictures of a long evening: everything from the second half, and of the first half as many as there is room for, spread over the evening
const pick = (have, max) => { const k = ORDER.filter(q => have[q]); if (k.length <= max) return k; const late = k.filter(q => LATER.has(q)).slice(-max), old = k.filter(q => !LATER.has(q)), n = max - late.length; return [...old.filter((q, i) => Math.floor((i + 1) * n / old.length) > Math.floor(i * n / old.length)), ...late] }
/** Two stills per row, in the order of the film. max = not more pictures than that. */
export const creditRows = (have, { max = 99, gap = 350 } = {}) => { const k = pick(have, max), out = []; for (let i = 0; i < k.length; i += 2) out.push({ gap, stills: k.slice(i, i + 2) }); return out }
/** The last credits: names = [[id, name], ..] in the order of the seats, stills = the pictures, carried, filed = numbers, hat = the Mayor was cut shorter. Ends in handwriting, for drawCredits(.., {left: true}). */
export function lastCredits({ names, stills = {}, carried = 0, filed = 0, hat = false, max = 12 }) {
  const own = { tilly: 'out', widow: 'and Herr Amsel, eleven pictures' }, R = creditRows(stills, { max, gap: 310 }), E = [{ head: 'KLEINLICHT' }, { gap: 40 }], row = n => E.push(...R.splice(0, n)), line = (left, right) => E.push({ left, right })
  for (const [id, name] of names) line(name, own[id] || 'row A'); E.push({ gap: 40 }); line('THE HAND', 'YOU'); const a = Math.ceil(R.length / 3), b = Math.ceil((R.length - a) / 2)
  row(a); E.push({ gap: 30 }); line('Trees by', 'the hand'); line('Stars by', 'the hand'); if (hat) line('Hats shortened', '1'); row(b); E.push({ gap: 30 }); line('People carried', String(carried)); if (filed) line('People filed', String(filed)); row(9)
  E.push({ gap: 30 }); line('Directed by', 'the man upstairs'); line('Whispers', 'the same'); line('Glove', 'has been collected'); E.push({ gap: 120 }, { hand: 'the end' }); return E
}

// the strip to take home, as a picture
const COLD = { night: '#a9bdf7', moon: '#a9bdf7', eye: '#b9c6e4', bridge10: '#cfe6e4', ageing: '#cfe6e4', forest: '#f3efe6', bird11: '#f3efe6' }
export function strip(have, { seats = 0, date = new Date(), ended = !!have.bird11 } = {}) {
  const keys = ORDER.some(k => LATER.has(k) && have[k]) ? pick(have, 12) : ORDER.filter(k => have[k]).slice(-8), n = Math.max(keys.length, 3), per = Math.min(4, n), rows = Math.ceil(n / per), fw = 460, fh = 345, gap = 26, rowH = fh + 128, W = per * (fw + gap) + gap + 120, H = 330 + rows * (rowH + 34) + 110
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = BONE; g.fillRect(0, 0, W, H)
  g.fillStyle = 'rgba(60,40,20,.05)'; const R = rnd(5); for (let i = 0; i < W * H / 900; i++) g.fillRect(R() * W, R() * H, 1 + R() * 2, 1)
  text(g, 'NITRATE', 60, 190, 120, { color: INK, seed: 2 }); text(g, tr('pictures from your show, ') + date.toLocaleDateString(DE ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), 62, 262, 30, { color: INK, font: 'hand', seed: 3 })
  text(g, ended ? 'Tilly is out.' : seats + ' of 9 seats taken', W - 60, 190, 34, { align: 'right', color: RED, seed: 4 })
  for (let r = 0; r < rows; r++) {
    const y = 310 + r * (rowH + 34), ks = keys.slice(r * per, r * per + per); g.fillStyle = INK; g.fillRect(0, y, W, rowH)
    g.fillStyle = BONE; for (let x = 14 - (r * 17) % 40; x < W; x += 42) for (const yy of [y + 12, y + rowH - 32]) { g.beginPath(); g.roundRect ? g.roundRect(x, yy, 22, 20, 5) : g.rect(x, yy, 22, 20); g.fill() }
    const EMPTY = ['Here the projectionist was eating.', 'You were asked to be quiet.', 'No picture. It was a good moment.']; for (let i = ks.length; i < per; i++) { const x = 60 + gap / 2 + i * (fw + gap), t = y + 44; g.fillStyle = '#2a211a'; g.fillRect(x, t, fw, fh); g.fillStyle = 'rgba(239,230,210,.09)'; for (let q = 0; q < 9; q++) g.fillRect(x + fw * hash(i * 9 + q), t, 1.5, fh); text(g, EMPTY[(i + r) % 3], x + 4, t + fh + 34, 21, { color: BONE, font: 'hand', seed: i }) }   // unexposed film
    ks.forEach((k, i) => { const x = 60 + gap / 2 + i * (fw + gap), t = y + 44; g.drawImage(have[k], x, t, fw, fh); g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = k === 'fire' ? '#ff9a5c' : COLD[k] || '#ffe2ad'; g.fillRect(x, t, fw, fh); g.restore(); text(g, CAPTION[k], x + 4, t + fh + 34, 21, { color: BONE, font: 'hand', seed: i }) })
  }
  text(g, 'A film that can see your hand.  Highly flammable.', 62, H - 44, 26, { color: INK, font: 'hand', seed: 6 }); if (ended) text(g, 'the end', W - 60, H - 44, 26, { align: 'right', color: INK, font: 'hand', seed: 8 })
  return c
}
