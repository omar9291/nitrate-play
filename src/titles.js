// NITRATE lettering: an own alphabet cut from paper, a chalk hand, title cards, pose icons, the poster, the credits,
// labels and pencil notes, the burnt title, the menu of the intermission.
// size = height of a capital letter in px, y = baseline. Lower case is set in small capitals ('cut') or in real lower case ('hand').
import { FW, FH, FILM_FPS, clamp, lerp, rnd, hash, TAU } from './const.js'
import { DE, tr } from './lang.js'
import { Hand } from './hand.js'
import * as PUP from './puppets.js'

export const BONE = '#ece2cd', RED = '#b3261e', INK = '#0b0908'

// ---------------------------------------------------------------- the cut alphabet
// Units: capital height 100, y down, 0 = top, 100 = baseline. Contours split by '|', a leading '!' is a hole.
const G = {
A: '38,0 56,-3 90,100 59,101 51,73 22,77 14,100 1,99|!41,24 48,61 25,65',
B: '0,2 42,-1 64,12 63,32 50,43 72,56 72,84 47,101 3,99|!27,13 40,12 44,21 43,31 35,37 27,38|!27,51 42,50 50,62 49,79 38,88 26,88',
C: '32,0 56,-2 73,8 67,37 57,33 54,16 40,11 29,24 25,50 30,77 42,89 57,84 66,65 75,69 69,90 50,101 26,100 6,83 0,52 6,20',
D: '0,0 40,1 68,16 81,46 75,78 49,98 2,101|!27,12 38,13 51,26 55,48 51,74 38,87 26,88',
E: '0,1 60,-4 57,23 27,11 26,42 49,33 49,59 26,54 27,88 62,73 66,100 2,100',
F: '0,0 60,-4 57,24 27,11 26,43 48,34 48,60 26,55 21,101 3,99',
G: '32,0 56,-2 74,8 68,36 59,32 55,16 41,11 29,24 25,50 30,77 42,89 56,84 57,63 42,65 43,50 79,46 76,101 66,100 60,92 46,101 24,99 6,83 0,52 6,20',
H: '0,0 27,2 25,42 64,36 64,0 79,-2 77,100 63,101 63,49 25,55 21,99 3,101',
I: '0,0 28,-2 22,100 3,101',
J: '32,0 58,-2 55,76 42,97 20,102 0,86 6,66 16,70 22,88 31,82',
K: '0,0 27,1 25,40 60,-2 76,3 40,45 84,99 54,102 25,58 21,100 3,99',
L: '0,1 27,-1 26,88 56,69 60,99 2,101',
M: '6,0 28,-2 51,50 74,-1 96,1 102,100 75,101 73,38 55,82 46,83 22,38 15,100 2,99',
N: '0,0 27,-2 66,60 66,1 80,-1 82,101 66,100 14,33 14,101 1,99',
O: '30,0 58,-1 78,18 84,50 76,82 54,101 28,100 6,82 0,50 6,18|!39,12 50,13 57,28 59,50 54,74 45,89 35,87 29,72 25,50 30,26',
P: '0,0 44,-2 68,13 70,38 53,57 26,60 21,100 3,101|!27,12 40,11 46,23 46,38 37,47 26,49',
Q: '30,0 58,-1 78,18 84,50 78,76 97,97 80,113 62,97 52,101 28,100 6,82 0,50 6,18|!39,12 50,13 57,28 59,50 57,64 48,56 41,68 48,83 44,88 35,87 29,72 25,50 30,26',
R: '0,0 44,-2 68,12 69,35 52,50 86,99 56,102 34,58 26,59 21,100 3,101|!27,12 40,11 46,22 45,34 37,43 26,46',
S: '24,0 48,-1 64,8 61,33 51,31 46,14 33,11 26,20 30,32 56,46 69,64 64,88 43,101 18,100 1,90 4,65 13,67 19,84 33,89 43,80 40,68 14,54 1,37 5,13',
T: '0,1 74,-4 73,24 49,11 46,101 22,99 26,12 1,26',
U: '0,1 27,-1 25,68 34,87 47,87 62,70 64,0 78,-2 76,74 59,98 28,102 4,82',
V: '0,1 29,-1 49,64 66,0 81,-2 54,100 36,101',
W: '0,1 28,-1 41,60 52,10 70,9 84,58 99,0 114,-2 91,100 75,101 59,46 47,100 28,101',
X: '0,1 30,-2 46,31 64,-1 79,1 54,46 86,99 56,102 38,64 15,100 -1,99 29,49',
Y: '0,1 29,-2 46,38 64,0 80,-2 52,58 49,100 25,101 28,60',
Z: '2,0 70,-3 66,14 24,87 67,69 72,100 0,101 0,88 43,12 6,27',
0: '26,0 48,-1 66,16 72,50 66,82 46,101 24,100 5,82 0,50 5,17|!32,12 41,13 47,28 48,50 45,74 38,88 31,87 26,72 23,50 26,27',
1: '0,22 28,-2 42,0 38,100 15,101 17,26 3,36',
2: '3,14 24,-1 48,0 65,14 64,36 46,58 27,87 64,69 68,100 0,101 0,88 36,46 44,30 42,15 30,11 20,18 14,36 4,34',
3: '4,2 60,-3 60,12 40,37 62,50 64,78 46,100 18,101 0,88 5,66 14,69 20,86 33,89 41,76 37,58 24,51 15,53 15,41 36,13 8,27',
4: '38,0 58,-2 57,60 72,55 71,75 57,73 55,100 34,101 34,73 0,77 -1,64|!35,28 34,61 14,63',
5: '8,0 58,-4 56,23 24,12 23,38 44,34 63,48 64,78 46,99 18,101 0,90 4,67 13,69 20,86 33,89 41,75 39,57 30,49 20,54 17,60 5,56',
6: '46,-2 60,6 54,20 40,20 26,36 48,34 66,48 68,78 50,100 24,101 4,84 0,54 8,26 26,6|!28,50 40,49 48,60 47,77 38,87 28,85 21,72 21,57',
7: '0,1 66,-3 67,14 42,100 17,101 44,12 4,28',
8: '22,0 48,-1 64,14 62,34 52,45 68,60 68,84 48,101 20,100 1,84 2,62 17,48 5,34 6,13|!30,14 40,14 45,23 43,34 35,39 26,33 25,22|!30,56 40,55 48,65 47,79 39,87 29,87 21,78 21,65',
9: '24,102 10,94 16,80 30,80 44,64 22,66 4,52 2,22 20,0 46,-1 66,16 70,46 62,74 44,94|!42,50 30,51 22,40 23,23 32,13 42,15 49,28 49,43',
'.': '0,81 21,79 23,99 2,101',
',': '1,81 22,79 22,98 8,120 0,115 7,99',
':': '0,34 21,32 23,51 2,53|0,81 21,79 23,99 2,101',
';': '0,34 21,32 23,51 2,53|1,81 22,79 22,98 8,120 0,115 7,99',
'!': '0,0 27,-3 19,69 8,70|2,81 22,79 23,99 4,101',
'?': '0,30 4,12 22,-1 44,-1 60,14 60,36 46,52 38,57 37,71 18,71 19,48 36,38 41,28 38,18 28,14 19,20 17,34|17,81 37,79 38,99 18,101',
"'": '1,-2 21,-3 15,31 5,31',
'\u2019': '1,-2 21,-3 20,14 8,33 0,29 6,14',
'\u2018': '20,32 0,33 1,16 13,-3 21,1 15,16',
'\u201c': '20,32 0,33 1,16 13,-3 21,1 15,16|47,32 27,33 28,16 40,-3 48,1 42,16',
'\u201d': '1,-2 21,-3 20,14 8,33 0,29 6,14|28,-2 48,-3 47,14 35,33 27,29 33,14',
'\u2026': '0,82 19,80 20,99 1,101|31,81 50,80 52,99 33,101|63,82 82,79 83,99 65,101',
'-': '0,46 36,42 36,58 1,61',
'\u2013': '0,46 60,42 60,57 1,61',
'(': '20,-6 34,-3 21,24 19,74 33,105 20,108 4,80 0,50 4,20',
')': '14,-6 0,-3 13,24 15,74 1,105 14,108 30,80 34,50 30,20',
'&': '30,0 52,-1 66,12 64,28 48,44 64,63 73,45 89,51 77,76 97,98 68,101 60,92 44,102 20,101 2,86 2,66 20,48 13,32 15,12|!36,13 44,13 49,20 46,28 37,35 31,24|!30,58 50,80 40,87 28,86 22,78 23,66',
'/': '30,-6 47,-4 16,106 0,104',
'+': '20,28 36,27 36,46 56,45 56,60 36,61 35,82 20,82 20,62 0,62 0,47 20,47',
'*': '14,0 24,-1 23,14 36,8 40,17 26,23 35,34 27,40 19,28 10,39 3,33 12,22 0,16 4,7 15,14',
'=': '0,34 44,31 44,46 1,48|0,60 44,57 44,72 1,74',
'\u00b7': '0,42 20,40 21,58 2,60',
}
const DOTS = { A: [16, 54], O: [16, 52], U: [14, 50] }
const pts = s => s.split(' ').map(p => p.split(',').map(Number))
const area = p => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1] } return a }
const orient = (p, sign) => Math.sign(area(p)) === sign ? p : p.slice().reverse()
const BANDS = 15, B0 = -8, BH = 8
const GL = {}
const make = (ch, contours) => {
  const c = contours.map(x => ({ hole: x.hole, p: orient(x.p, x.hole ? -1 : 1) }))
  let w = 0; const L = Array(BANDS).fill(1e3), R = Array(BANDS).fill(-1e3)
  for (const { hole, p } of c) { if (hole) continue
    for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; w = Math.max(w, a[0])
      for (let k = 0; k <= 12; k++) { const x = lerp(a[0], b[0], k / 12), n = clamp(Math.floor((lerp(a[1], b[1], k / 12) - B0) / BH), 0, BANDS - 1); L[n] = Math.min(L[n], x); R[n] = Math.max(R[n], x) } } }
  GL[ch] = { c, w, L, R }
}
for (const ch in G) make(ch, G[ch].split('|').map(s => ({ hole: s[0] === '!', p: pts(s.replace('!', '')) })))
for (const b in DOTS) { const [x1, x2] = DOTS[b], d = x => ({ hole: false, p: [[x, -26], [x + 11, -34], [x + 21, -23], [x + 9, -11]] })
  make({ A: 'Ä', O: 'Ö', U: 'Ü' }[b], [...GL[b].c, d(x1), d(x2)]) }

make('\u201e', GL['\u201d'].c.map(q => ({ ...q, p: q.p.map(([x, y]) => [x, y + 80]) })))   // German speech begins at the foot of the line

const SC = .76 // small capitals
const punct = /[^A-Za-z0-9ÄÖÜäöü]/
// typographer's quotes, no em dashes, no accents we do not own
const tidy = (s, opt) => String(tr(s)).replace(/\u2014/g, '\u2013').replace(/\.\.\./g, '\u2026').replace(/ß/g, opt?.font === 'hand' ? 'ß' : 'ss')
  .replace(/(^|[\s(\u2013-])"/g, '$1\u201c').replace(/"/g, '\u201d').replace(/(^|[\s(\u201c])'(?=\S)/g, '$1\u2018').replace(/'/g, '\u2019')
  .replace(/[À-ÿ]/g, c => /[äöüÄÖÜß]/.test(c) ? c : c.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))
const kc = new Map()
// optical kerning: every pair is pushed together until the white between the two edges is the same everywhere
function kern(a, sa, b, sb) {
  const key = a + sa + b + sb; let k = kc.get(key); if (k !== undefined) return k
  const A = GL[a], B = GL[b], cap = 34, ra = [], lb = []
  for (let i = 0; i < BANDS; i++) { const y = B0 + (i + .5) * BH
    const get = (g, s, arr, none) => { const yy = 100 - (100 - y) / s, n = Math.floor((yy - B0) / BH); return n < 0 || n >= BANDS || Math.abs(arr[n]) > 900 ? none : arr[n] * s }
    ra.push(get(A, sa, A.R, null)); lb.push(get(B, sb, B.L, null)) }
  const wa = A.w * sa, gap = (i, d) => (ra[i] === null ? cap : wa - ra[i]) + (lb[i] === null ? cap : lb[i]) + d
  let d = 12; const target = 18.5
  for (let it = 0; it < 14; it++) { let m = 0, n = 0; for (let i = 1; i < 14; i++) { if (ra[i] === null && lb[i] === null) continue; m += Math.min(gap(i, d), cap); n++ } d += (target - m / (n || 1)) * .8 }
  // never closer than 8 units anywhere, looking one band up and down as well
  let min = 1e3; for (let i = 0; i < BANDS; i++) if (ra[i] !== null) for (let j = Math.max(0, i - 1); j <= Math.min(BANDS - 1, i + 1); j++) if (lb[j] !== null) min = Math.min(min, wa - ra[i] + lb[j])
  if (min < 900) d = Math.max(d, (/[.,]/.test(b) ? 17 : 10) - min)   // a full stop under the arm of a T must not grow onto its stem
  if (/[\u201c\u201d\u2019]/.test(b) && /[.,]/.test(a)) d = Math.max(d, -9)
  d = clamp(d, -40, 16); kc.set(key, d); return d
}

// ---------------------------------------------------------------- the chalk hand
// Strokes split by '|', '~' = drawn as a flowing curve. Height 100, middle height starts at 40, tails go down to 130.
const H = {
a: '~46,48 30,38 12,48 6,72 14,94 30,98 45,82|47,41 46,82 54,99', b: '10,-2 9,97|~9,66 24,43 42,46 48,68 40,92 22,99 9,90', c: '~45,51 31,38 12,48 6,70 14,92 30,99 47,89',
d: '~45,52 30,39 12,48 6,72 14,94 30,98 46,80|49,-2 47,60 50,99', e: '~8,70 30,68 46,59 41,42 26,38 10,50 6,74 16,96 34,99 49,88', f: '~44,6 31,-2 21,10 18,40 17,100|3,44 37,41',
g: '~45,50 30,39 12,48 7,68 16,87 32,86 45,70|~47,41 47,90 42,118 26,128 8,120', h: '10,-2 9,99|~9,68 24,43 38,43 43,58 44,99', i: '9,41 9,98|9,17 10,20', j: '~17,41 18,100 10,124 -4,122|18,17 19,20',
k: '10,-2 9,99|41,42 11,71|20,64 43,99', l: '~10,-2 9,80 14,98 24,96', m: '8,42 8,99|~8,63 20,42 32,44 35,60 35,99|~35,63 48,42 60,44 64,60 65,99', n: '8,42 8,99|~8,65 22,42 36,42 42,58 43,99',
o: '~28,38 10,48 5,70 14,94 30,99 46,88 49,66 42,46 27,38', p: '9,42 8,130|~9,61 22,42 40,44 47,66 38,90 22,98 9,88', q: '~45,50 30,39 12,48 6,70 14,92 30,95 45,79|47,42 46,130 57,118',
r: '8,42 8,99|~8,68 18,46 32,40 41,47', s: '~41,48 26,38 11,44 13,60 30,69 41,82 32,98 16,99 3,90', t: '~19,10 17,84 26,99 39,94|3,42 37,39', u: '~8,42 7,80 16,98 30,96 43,74|44,42 44,82 51,99',
v: '5,42 23,99 43,40', w: '4,42 17,99 32,54 47,99 63,40', x: '6,42 43,99|43,40 4,99', y: '6,42 25,86|~45,40 27,92 14,124 0,126', z: '6,43 41,41 5,98 45,96', ß: '~9,99 8,40 12,8 26,-2 38,10 34,30 24,42|~24,42 40,54 46,76 36,96 20,98',
A: '3,100 32,0 60,100|14,66 50,63', B: '8,2 8,99|~8,3 34,0 48,14 42,36 12,46|~12,46 46,52 55,74 42,96 8,99', C: '~59,17 42,0 20,6 6,36 8,74 26,98 48,97 63,83', D: '8,2 8,99|~8,2 36,4 59,28 59,66 38,94 8,99',
E: '52,2 9,3 8,98 55,97|9,48 44,46', F: '53,1 9,3 8,100|9,48 43,46', G: '~59,17 42,0 20,6 6,36 8,74 26,98 46,97 60,80|40,58 62,56 61,100', H: '8,0 7,100|55,0 55,100|8,50 55,47', I: '10,0 9,100', J: '~37,0 38,70 28,97 12,96 3,80',
K: '8,0 8,100|51,0 9,57|22,45 56,100', L: '9,0 8,98 50,96', M: '5,100 13,0 38,62 63,0 72,100', N: '7,100 8,2 55,98 56,0', O: '~34,0 12,12 4,46 10,84 30,100 52,92 64,60 58,18 33,0', P: '8,0 8,100|~8,3 36,0 51,18 44,44 10,54',
Q: '~34,0 12,12 4,46 10,84 30,100 52,92 64,60 58,18 33,0|40,72 68,106', R: '8,0 8,100|~8,3 36,0 49,16 42,40 10,50|24,49 54,100', S: '~49,14 32,0 13,8 10,28 30,46 49,64 45,90 24,100 3,88', T: '0,3 58,0|29,2 28,100', U: '~7,0 6,66 18,97 38,97 53,70 55,0',
V: '3,0 29,100 56,0', W: '2,0 20,100 39,30 58,100 78,0', X: '5,0 55,100|54,0 3,100', Y: '3,0 29,50|56,0 29,50 27,100', Z: '5,3 53,0 4,98 58,96',
0: '~28,0 10,14 5,50 12,88 28,100 46,86 52,48 44,12 27,0', 1: '5,24 25,0 24,100', 2: '~6,20 20,0 40,6 44,28 30,58 5,98|5,98 51,96', 3: '~6,12 24,0 42,10 40,34 20,46|~20,46 44,54 48,80 30,100 4,90', 4: '36,0 4,66 55,64|41,36 39,100',
5: '46,1 14,3 10,43|~10,43 34,38 48,60 42,90 22,100 4,90', 6: '~42,2 20,20 6,60 14,94 32,99 46,80 38,56 20,56 8,72', 7: '4,3 48,1 20,100|15,52 42,49', 8: '~28,46 10,30 12,8 28,0 44,10 42,30 28,46 8,68 10,92 28,100 46,92 46,68 28,46', 9: '~45,30 34,48 14,44 8,22 20,2 38,4 46,24 42,64 26,100',
'.': '7,96 9,99', ',': '~10,92 10,102 3,114', ':': '8,56 9,59|7,96 9,99', ';': '9,56 10,59|~10,92 10,102 3,114', '!': '11,0 9,70|8,96 9,99', '?': '~4,20 16,0 36,4 42,24 28,44 22,70|21,96 22,99',
'\u2019': '~9,-2 10,8 3,22', '\u2018': '~8,-2 2,10 5,22', "'": '8,-2 6,20', '\u201c': '~8,-2 2,10 5,22|~23,-2 17,10 20,22', '\u201d': '~9,-2 10,8 3,22|~24,-2 25,8 18,22', '\u2026': '6,96 8,99|26,96 28,99|46,96 48,99',
'-': '4,64 32,61', '\u2013': '4,64 52,61', '(': '~24,-6 8,24 5,66 20,110', ')': '~4,-6 20,24 22,66 8,110', '&': '~54,98 20,40 14,14 28,0 40,12 32,34 8,64 8,90 26,100 46,84 56,60', '/': '36,-4 4,106', '+': '24,36 24,88|2,62 48,60', '*': '16,0 16,36|2,10 30,28|30,8 2,30', '=': '4,50 40,48|4,72 40,70', '\u00b7': '7,60 9,62',
}
const HD = {}
for (const ch in H) { const st = H[ch].split('|').map(s => ({ smooth: s[0] === '~', p: pts(s.replace('~', '')) })); HD[ch] = { st, w: Math.max(...st.flatMap(s => s.p.map(q => q[0]))) } }
for (const [u, b, l] of [['Ä', 'A', -14], ['Ö', 'O', -14], ['Ü', 'U', -14], ['ä', 'a', 18], ['ö', 'o', 18], ['ü', 'u', 18]]) HD[u] = { w: HD[b].w, st: [...HD[b].st, { p: [[HD[b].w * .3, l], [HD[b].w * .3 + 1, l + 3]] }, { p: [[HD[b].w * .72, l], [HD[b].w * .72 + 1, l + 3]] }] }

// ---------------------------------------------------------------- setting a line
const lru = (max) => { const m = new Map(); return { get(k) { const v = m.get(k); if (v !== undefined) { m.delete(k); m.set(k, v) } return v }, set(k, v) { m.set(k, v); if (m.size > max) m.delete(m.keys().next().value); return v } } }
const lines = lru(500), widths = lru(2000)
const trackU = (o, size) => { const t = o.track || 0; return Math.abs(t) >= 1 ? t / size * 100 : t * 100 }

// positions of all letters in units: [{ch, s, x, w}], total width
function place(str, font, tr) {
  const out = []; let x = 0, prev = null
  if (font === 'hand') {
    for (const ch of str) { const g = HD[ch]; if (!g) { x += 36 + tr; continue } out.push({ ch, s: 1, x, w: g.w }); x += g.w + 13 + tr }
    return { out, w: Math.max(0, x - 13 - tr) }
  }
  const low = /[a-zäöü]/.test(str)
  for (const c of str) {
    const up = c.toUpperCase(), g = GL[up]
    if (!g) { x += (low ? 33 : 38) + tr; prev = null; continue }
    const s = c !== up || (low && /[0-9&]/.test(c) && false) ? SC : 1
    if (prev) x += kern(prev.ch, prev.s, up, s) + tr
    out.push({ ch: up, s, x, w: g.w * s }); x += g.w * s; prev = { ch: up, s }
  }
  return { out, w: x }
}
function build(str, font, tr, wob, seed) {
  const key = font + '|' + tr.toFixed(2) + '|' + wob + '|' + seed + '|' + str; const c = lines.get(key); if (c) return c
  const { out, w } = place(str, font, tr), r = rnd(seed * 131 + str.length * 7 + 5), big = new Path2D(), small = new Path2D()
  let tilt = 0
  for (const l of out) {
    const rot = (r() - .5) * .062 * wob, sc = l.s * (1 + (r() - .5) * .055 * wob), dy = (r() - .5) * 4.4 * wob, ca = Math.cos(rot + tilt) * sc, sa = Math.sin(rot + tilt) * sc
    const cx = l.x + l.w / 2, gw = l.w / l.s / 2, J = (font === 'hand' ? 3 : 2.1) * wob
    const T = ([x, y]) => { const px = x - gw + (r() - .5) * J, py = y - 100 + (r() - .5) * J; return [cx + px * ca - py * sa, dy + px * sa + py * ca] }
    l.P = []
    if (font === 'hand') {
      for (const s of HD[l.ch].st) { const p = s.p.map(T)
        big.moveTo(p[0][0] - p[0][1] * .1, p[0][1]); const q = p.map(([x, y]) => [x - y * .1, y])
        if (s.smooth) { for (let i = 1; i < q.length - 1; i++) { const last = i === q.length - 2, e = last ? q[i + 1] : [(q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2]; big.quadraticCurveTo(q[i][0], q[i][1], e[0], e[1]) } if (q.length === 2) big.lineTo(q[1][0], q[1][1]) }
        else for (let i = 1; i < q.length; i++) big.lineTo(q[i][0], q[i][1]) }
    } else { const P = l.s < 1 && !punct.test(l.ch) ? small : big
      for (const { p } of GL[l.ch].c) { const c = p.map(T); c.forEach(([x, y], i) => { i ? P.lineTo(x, y) : P.moveTo(x, y) }); P.closePath(); l.P.push(c) } }
  }
  return lines.set(key, { big, small, w, out })
}
const fontOf = o => o.font === 'hand' ? 'hand' : 'cut'

/** Width in px of one line. */
export function measure(str, size, opt = {}) {
  const f = fontOf(opt), tr = trackU(opt, size), s = tidy(str, opt), k = f + tr.toFixed(2) + s; let w = widths.get(k)
  if (w === undefined) w = widths.set(k, Math.max(...s.split('\n').map(l => place(l, f, tr).w))) && widths.get(k)
  return (w || 0) * size / 100
}
const WEAK = DE ? /^(ein|eine|einen|einem|einer|der|die|das|den|dem|des|in|im|an|am|zu|zum|zur|und|oder|auf|für|mit|von|vom|ist|war|nicht|kein|keine|so|als|wenn|dass|aber|ich|du|er|sie|es|mein|dein|deine|bei|aus|nach|um|wie|wo|was)$/i : /^(a|an|the|in|of|to|and|or|at|on|by|for|with|its|his|her|my|your|is|was|that|not|no|so|as|if|but)$/i, NAME = DE ? /^(herr|frau|reihe|der|die|das|den|dem)$/i : /^(mr\.?|frau|herr|mayor|professor|constable|old|reel)$/i
const wraps = lru(300)
// the best way to break words into n lines: even lengths, breaks after commas and stops, never after a small word
function breaks(words, n, size, maxW, opt) {
  const sp = measure('n n', size, opt) - measure('nn', size, opt), w = words.map(x => measure(x, size, opt)), N = words.length, sum = [0]; w.forEach((x, i) => sum.push(sum[i] + x + sp))
  const len = (i, j) => sum[j] - sum[i] - sp, goal = (sum[N] - sp * n) / n, best = Array.from({ length: n + 1 }, () => Array(N + 1).fill(Infinity)), from = best.map(() => []); best[0][0] = 0
  for (let k = 1; k <= n; k++) for (let j = k; j <= N; j++) for (let i = k - 1; i < j; i++) { if (best[k - 1][i] === Infinity) continue; const l = len(i, j); if (l > maxW * .995 && j - i > 1) continue
    const last = words[j - 1]; let c = ((l - goal) / goal) ** 2; if (j < N) c += /[.!?\u2026][\u201c\u201d]?$/.test(last) ? -.36 : /[,;:\u2013]$/.test(last) ? -.12 : NAME.test(last) ? .6 : WEAK.test(last) ? .11 : 0; else if (k > 1 && l < goal * .45) c += .2
    if (best[k - 1][i] + c < best[k][j]) { best[k][j] = best[k - 1][i] + c; from[k][j] = i } }
  if (best[n][N] === Infinity) return null; const L = []; for (let k = n, j = N; k > 0; k--) { const i = from[k][j]; L.unshift(words.slice(i, j).join(' ')); j = i } return { L, cost: best[n][N] / n }
}
/** Balanced lines: as few as fit, evenly long, broken where a reader breathes. '\n' forces a break. opt.balance false = plain greedy. The array carries .cost */
export function wrap(str, size, maxW, opt = {}) {
  const key = [str, size.toFixed(1), maxW | 0, opt.track || 0, opt.font || '', opt.balance].join('|'), hit = wraps.get(key); if (hit) return hit
  const all = []; all.cost = 0
  for (const para of tidy(str, opt).split('\n')) {
    const words = para.split(/\s+/).filter(Boolean); if (!words.length) { all.push(''); continue }
    const L = []; let cur = ''; for (const w of words) { const t = cur ? cur + ' ' + w : w; if (cur && measure(t, size, opt) > maxW) { L.push(cur); cur = w } else cur = t } L.push(cur)
    const b = L.length > 1 && opt.balance !== false && words.length < 90 ? breaks(words, L.length, size, maxW, opt) || breaks(words, L.length + 1, size, maxW, opt) : null
    all.push(...(b ? b.L : L)); if (b) all.cost += b.cost
  }
  return wraps.set(key, all), all
}
/** Paints text, returns the width. opt: align, color, track (share of size, or px when >= 1), wobble 0..3, seed, font, alpha, leading, weight. */
export function text(ctx, str, x, y, size, opt = {}) {
  const f = fontOf(opt), tr = trackU(opt, size), al = opt.align || 'left', wob = opt.wobble ?? 1, seed = opt.seed ?? 1, k = size / 100, L = tidy(str, opt).split('\n'); let W = 0
  ctx.save(); ctx.fillStyle = ctx.strokeStyle = opt.color || '#fff'; if (opt.alpha !== undefined) ctx.globalAlpha *= opt.alpha
  ctx.lineJoin = f === 'hand' ? 'round' : 'miter'; ctx.miterLimit = 3; ctx.lineCap = 'round'
  L.forEach((s, i) => { if (!s) return
    const b = build(s, f, tr, wob, seed + i), w = b.w * k; W = Math.max(W, w)
    ctx.save(); ctx.translate(al === 'center' ? x - w / 2 : al === 'right' ? x - w : x, y + i * size * (opt.leading || 1.5)); ctx.scale(k, k)
    if (f === 'hand') { ctx.lineWidth = Math.max(9.5 * (opt.weight || 1), 1.7 / k); ctx.stroke(b.big) }
    else { ctx.fill(b.big); ctx.fill(b.small); ctx.lineWidth = 3.4; ctx.stroke(b.small); if (opt.weight) { ctx.lineWidth = opt.weight; ctx.stroke(b.big); ctx.stroke(b.small) } }
    ctx.restore() })
  ctx.restore(); return W
}

// ---------------------------------------------------------------- paper pieces
const poly = (ctx, p) => { ctx.beginPath(); p.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath(); ctx.fill() }
// a strip of paper: long, cut by hand, never quite the same width
function strip(ctx, x0, y0, x1, y1, w0, w1, r) {
  const d = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / d, ny = (x1 - x0) / d, n = Math.max(2, Math.round(d / 150)), a = [], b = []
  for (let i = 0; i <= n; i++) { const t = i / n, w = lerp(w0, w1, t) / 2 * (1 + (r() - .5) * .5), j = (r() - .5) * 2.4, x = lerp(x0, x1, t) + nx * j, y = lerp(y0, y1, t) + ny * j; a.push([x + nx * w, y + ny * w]); b.unshift([x - nx * w, y - ny * w]) }
  poly(ctx, [...a, ...b])
}
const ray = (ctx, cx, cy, a, r0, r1, w0, w1 = 0) => { const c = Math.cos(a), s = Math.sin(a); poly(ctx, [[cx + c * r0 - s * w0, cy + s * r0 + c * w0], [cx + c * r1 - s * w1, cy + s * r1 + c * w1], [cx + c * r1 + s * w1, cy + s * r1 - c * w1], [cx + c * r0 + s * w0, cy + s * r0 - c * w0]]) }
const disc = (ctx, cx, cy, rad, n, r, j = .025) => { const p = []; for (let i = 0; i < n; i++) { const a = i / n * TAU + .1, q = rad * (1 + (r() - .5) * j); p.push([cx + Math.cos(a) * q, cy + Math.sin(a) * q]) } poly(ctx, p) }
const starP = (ctx, x, y, s, rot = 0, n = 4, inn = .28) => { const p = []; for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, q = i % 2 ? s * inn : s; p.push([x + Math.cos(a) * q, y + Math.sin(a) * q]) } poly(ctx, p) }
// a limb along points with half widths, blunt faceted end. Adds a contour, always the same winding so pieces merge.
function limb(path, P, W) {
  const a = [], b = [], n = P.length
  for (let i = 0; i < n; i++) { const p = P[Math.max(0, i - 1)], q = P[Math.min(n - 1, i + 1)], d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / d, ny = (q[0] - p[0]) / d; a.push([P[i][0] + nx * W[i], P[i][1] + ny * W[i]]); b.unshift([P[i][0] - nx * W[i], P[i][1] - ny * W[i]]) }
  const e = P[n - 1], f = P[n - 2], d = Math.hypot(e[0] - f[0], e[1] - f[1]) || 1, ux = (e[0] - f[0]) / d, uy = (e[1] - f[1]) / d, w = W[n - 1]
  const tip = [[e[0] + ux * w * .75 - uy * w * .62, e[1] + uy * w * .75 + ux * w * .62], [e[0] + ux * w * 1.1 + uy * w * .25, e[1] + uy * w * 1.1 - ux * w * .25]]
  add(path, [...a, ...tip, ...b])
}
const add = (path, p) => { orient(p, 1).forEach((q, i) => i ? path.lineTo(q[0], q[1]) : path.moveTo(q[0], q[1])); path.closePath() }
// one finger with three bones and knuckles
function finger(path, bx, by, ang, L, w, bend) {
  const P = [[bx, by]], W = [w * 1.06]; let a = ang, x = bx, y = by
  ;[.42, .32, .26].forEach((q, i) => { const l = L * q, ww = w * [1, .9, .76][i]; P.push([x + Math.cos(a) * l * .5, y + Math.sin(a) * l * .5]); W.push(ww * .95); x += Math.cos(a) * l; y += Math.sin(a) * l; P.push([x, y]); W.push(i < 2 ? ww * 1.02 : ww * .7); a += bend })
  limb(path, P, W)
}
const D = Math.PI / 180
/** The open hand as a path, unit height about 100 (wrist to finger tip), wrist at 0,0, fingers up. o: long (finger length), spread, curl, arm (length), thumb */
function openHand(o = {}) {
  const p = new Path2D(), l = o.long || 1, sp = o.spread ?? 1, c = (o.curl || 0) * D, f = o.w || 1
  add(p, [[-13, 2], [-19, -18], [-20, -36], [-16, -46], [-6, -51], [6, -50], [15, -45], [18, -34], [16, -16], [12, 2]])
  finger(p, -14.5, -43, (-90 - 13 * sp) * D, 38 * l, 5.1 * f, c + 2 * D)
  finger(p, -4.6, -48, (-90 - 3 * sp) * D, 43 * l, 5.3 * f, c)
  finger(p, 5.6, -47, (-90 + 7 * sp) * D, 39 * l, 5 * f, c - 1 * D)
  finger(p, 14, -41, (-90 + 20 * sp) * D, 30 * l, 4.2 * f, c - 3 * D)
  const ta = (-90 - 52 * (o.thumb ?? 1)) * D, tx = -14 + Math.cos(ta) * 21, ty = -13 + Math.sin(ta) * 21, tb = ta + 24 * D
  limb(p, [[-8, -9], [-14 + Math.cos(ta) * 9, -13 + Math.sin(ta) * 9], [tx, ty], [tx + Math.cos(tb) * 9 * l, ty + Math.sin(tb) * 9 * l], [tx + Math.cos(tb) * 17 * l, ty + Math.sin(tb) * 17 * l]], [9, 7.6, 5.8 * f, 5.4 * f, 3.6 * f])
  const A = o.arm ?? 40; if (A) add(p, [[-13, 3], [-11.5, 12], [-13 - A * .06, A], [13 + A * .08, A], [11.5, 12], [12, 1], [0, -8]])
  return p
}
const HAND = openHand({ arm: 46 }), HANDLONG = openHand({ long: 1.3, spread: 1.55, thumb: 1.12, arm: 70, w: .92 })
const putHand = (ctx, p, x, y, s, rot = 0, flip = 1) => { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s * flip, s); ctx.fill(p); ctx.restore() }

// ---------------------------------------------------------------- the frames
const M = 54
function frameLines(ctx, r, m, w) { strip(ctx, m - 8, m, FW - m + 6, m + 2, w, w * .7, r); strip(ctx, FW - m, m - 6, FW - m - 2, FH - m + 8, w * .7, w, r); strip(ctx, FW - m + 8, FH - m, m - 6, FH - m - 2, w, w * .75, r); strip(ctx, m, FH - m + 6, m + 1, m - 8, w * .75, w, r) }
function corners(ctx, fn) { for (const [x, y, sx, sy] of [[0, 0, 1, 1], [FW, 0, -1, 1], [FW, FH, -1, -1], [0, FH, 1, -1]]) { ctx.save(); ctx.translate(x, y); ctx.scale(sx, sy); fn(); ctx.restore() } }
function crack(ctx, x, y, a, len, w, r, depth = 0) {
  const L = [], R = []; let px = x, py = y; const n = Math.max(3, Math.round(len / 46))
  for (let i = 0; i <= n; i++) { const k = 1 - i / n, ww = w * k * (.6 + r() * .8), nx = -Math.sin(a), ny = Math.cos(a); L.push([px + nx * ww, py + ny * ww]); R.unshift([px - nx * ww, py - ny * ww])
    if (depth < 2 && i > 1 && r() < .3) crack(ctx, px, py, a + (r() < .5 ? -1 : 1) * (.5 + r() * .5), len * .35 * k + 20, w * .6 * k, r, depth + 1)
    const b = a + (r() - .5) * 1.5, l = len / n * (.6 + r() * .8); px += Math.cos(b) * l; py += Math.sin(b) * l }
  poly(ctx, [...L, ...R])
}

// ---------------------------------------------------------------- the speaker
const cards = new Map(), pups = new Map()
/** Kept for early callers: everything is loaded with the module now. */
export const portraitsReady = Promise.resolve()
// The poster and the cards use the real hand of hand.js: its shadow is traced once and simplified to straight scissor cuts.
function trace(f, x0, y0, x1, y1, st) {
  const nx = Math.ceil((x1 - x0) / st) + 1, ny = Math.ceil((y1 - y0) / st) + 1, V = new Float32Array(nx * ny)
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[j * nx + i] = i && j && i < nx - 1 && j < ny - 1 ? f(x0 + i * st, y0 + j * st) : 1
  const seg = new Map(), E = (i, j, k) => (k === 0 ? [i, j, 0] : k === 1 ? [i + 1, j, 1] : k === 2 ? [i, j + 1, 0] : [i, j, 1]).join(','), P = new Map()
  const pt = (i, j, k) => { const id = E(i, j, k); if (!P.has(id)) { const a = [[i, j], [i + 1, j], [i, j + 1], [i, j]][k], b = [[i + 1, j], [i + 1, j + 1], [i + 1, j + 1], [i, j + 1]][k], va = V[a[1] * nx + a[0]], vb = V[b[1] * nx + b[0]], t = va / (va - vb || 1e-9); P.set(id, [x0 + lerp(a[0], b[0], t) * st, y0 + lerp(a[1], b[1], t) * st]) } return id }
  const T = [[], [[3, 0]], [[0, 1]], [[3, 1]], [[1, 2]], [[3, 0], [1, 2]], [[0, 2]], [[3, 2]], [[2, 3]], [[2, 0]], [[0, 1], [2, 3]], [[2, 1]], [[1, 3]], [[1, 0]], [[0, 3]], []]
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const c = (V[j * nx + i] < 0) | (V[j * nx + i + 1] < 0) << 1 | (V[(j + 1) * nx + i + 1] < 0) << 2 | (V[(j + 1) * nx + i] < 0) << 3; for (const [a, b] of T[c]) seg.set(pt(i, j, a), pt(i, j, b)) }
  const loops = []; while (seg.size) { const s0 = seg.keys().next().value; let k = s0; const L = []; while (seg.has(k)) { L.push(P.get(k)); const n = seg.get(k); seg.delete(k); k = n } if (L.length > 12) loops.push(L) } return loops
}
const cut = (L, eps) => { const go = (a, b) => { let m = 0, q = -1; const [ax, ay] = L[a], [bx, by] = L[b], d = Math.hypot(bx - ax, by - ay) || 1; for (let i = a + 1; i < b; i++) { const e = Math.abs((L[i][0] - ax) * (by - ay) - (L[i][1] - ay) * (bx - ax)) / d; if (e > m) { m = e; q = i } } return m > eps ? [...go(a, q), ...go(q, b)] : [L[a]] }; const h = L.length >> 1; return [...go(0, h), ...go(h, L.length - 1), L[L.length - 1]] }
// Shadows of the rig. 'open': finger tip to wrist = 100, wrist at 0,0, the forearm runs down. Other poses: same scale, 0,0 = palm.
const shadows = new Map()
export function handShadow(pose = 'open') {
  let R = shadows.get(pose); if (R !== undefined) return R
  try {
    const h = new Hand(); h.setPose(pose); if (pose === 'scissors' && h.pose !== pose) return null; h.setTarget(600, 470); h.setDepth(0); h.raise(); for (let i = 0; i < 240; i++) h.update(1 / 60)
    const b = h.box, loops = trace((x, y) => h.sdf(x, y), b[0] - 12, b[1] - 12, b[2] + 12, Math.min(b[3], 1300) + 12, 3.5).sort((a, b) => b.length - a.length)
    const S = 330 * (h.scale || 1), u = 100 / S, top = Math.min(...loops[0].map(q => q[1])), by = pose === 'open' ? top + S : h.palm.y, xs = loops[0].filter(q => q[1] < by).map(q => q[0]), x0 = Math.min(...xs), x1 = Math.max(...xs), cx = pose === 'open' ? (x0 + x1) / 2 : h.palm.x, path = new Path2D()
    loops.forEach((L, i) => { if (i && L.length < 16) return; cut(L, 1.9).forEach(([x, y], n) => { const X = (x - cx) * u, Y = (y - by) * u; n ? path.lineTo(X, Y) : path.moveTo(X, Y) }); path.closePath() })
    const all = loops[0]; let l = 1e9, rr = -1e9; for (const q of all) if (q[1] < top + S * 1.05) { l = Math.min(l, q[0]); rr = Math.max(rr, q[0]) }
    R = { path, w: (x1 - x0) * u, top: (top - by) * u, l: (l - cx) * u, r: (rr - cx) * u }
  } catch (e) { console.warn('titles: hand shadow', pose, e); R = null }
  shadows.set(pose, R); return R
}
const LOOK = { widow: [-.32, -.04, 1], professor: [-.24, -.16, 1.12], mayor: [-.04, .1, .92], cat: [-.05, .3, 1.02], tilly: [.1, 0, 1], lamplighter: [.06, -.02, 1] }
// a small still life for everybody who speaks: white paper on black, on a shelf in the lower right corner
const SHELF = [[806, 808], [905, 804], [1010, 806], [1124, 803], [1124, 809], [1020, 813], [900, 811]]
const prop = (g, n, x, y, s, o) => PUP.drawProp(g, n, x, y, s, { ink: '#fff', light: '#000', ...o })
const STILL = {
  tilly: (g, t) => { prop(g, 'kite', 1030 + Math.sin(t * 1.3) * 9, 622 + Math.sin(t * 2.1) * 6, 1.3, { t, rot: .22 + Math.sin(t * 1.3) * .09, to: { x: 868, y: 766 }, slack: 26 }); prop(g, 'bucket', 868, 807, 1.05) },
  baker: (g, t) => { prop(g, 'basket', 884, 807, 1.75, { full: 1 }); prop(g, 'loaf', 990, 791, 1.55); prop(g, 'loaf', 1066, 790, 1.5, { flip: 1 }); prop(g, 'loaf', 1030, 765, 1.5) },
  mayor: (g, t) => { prop(g, 'cannon', 1000, 807, 1.42, { rot: -.3 - Math.max(0, Math.sin(t * .9)) * .06 }); prop(g, 'cannonball', 828, 792, 1.25); prop(g, 'cannonball', 857, 792, 1.25); prop(g, 'cannonball', 842, 767, 1.25) },
  professor: (g, t) => { prop(g, 'telescope', 984, 807, 1.12, { rot: -.62 + Math.sin(t * .6) * .03 }); prop(g, 'star', 1102, 616, 1.05, { t, string: 60 }); prop(g, 'star', 1034, 578, .6, { t: t + 2, string: 60 }) },
  widow: (g, t) => { prop(g, 'umbrella', 940, 778, 1.65, { rot: Math.sin(t * .8) * .012 }); prop(g, 'pigeon', 1000, 806, 1.9, { t, flip: 1 }); prop(g, 'pigeon', 1070, 806, 1.6, { t: t + 3, flip: 1 }) },
  constable: (g, t) => { prop(g, 'sign', 956, 807, 1.75, { text: 'KEEP OFF' }); prop(g, 'pigeon', 976, 656, 1.6, { t }); prop(g, 'bucket', 1066, 807, 1.3) },
  fiddler: (g, t) => { prop(g, 'trunk', 920, 807, 1.75); prop(g, 'violin', 1046, 766, 2, { rot: -1.36 }); prop(g, 'pigeon', 900, 737, 1.6, { t }) },
  lamplighter: (g, t) => { prop(g, 'ladder', 892, 806, 1.12, { rot: .13 }); prop(g, 'lantern', 992, 807, 1.9, { t }); prop(g, 'candle', 1070, 806, 1.35, { t }) },
  cat: (g, t) => { prop(g, 'fish', 900, 790, 1.7, { t: 0 }); prop(g, 'bucket', 1010, 807, 1.7); prop(g, 'fish', 1012, 742, 1.4, { t, rot: 1.45 }) },
}
function portrait(ctx, who, cx, cy, rad, dt = 0, say = -1) {
  const A = LOOK[who]; if (A) { cx += A[0] * rad; cy += A[1] * rad; rad *= A[2] }
  ctx.fillStyle = '#000'
  try {
    if (PUP.CAST?.[who]) {
      let p = pups.get(who); if (!p) { p = new PUP.Puppet(who, 3); p.hold = null; p.mode = 'idle'; p.facing = 1; for (let i = 0; i < 12; i++) p.update(1 / 18); pups.set(who, p) }
      if (dt) p.update(dt); if (p.cur && who !== 'cat') { p.cur.jaw = say < 0 ? 0 : Math.max(0, Math.sin(say * 14) * .7 + Math.sin(say * 9.1) * .5) * .4; if (say >= 0) p.cur.hd += Math.sin(say * 5.3) * .03 }
      const cat = who === 'cat', top = PUP.CAST[who].h || 190, s = cat ? rad * 1.5 / top : rad * 2 / Math.min(top * .62, 105), head = cat ? top * .5 : (typeof p.headY === 'number' ? Math.abs(p.headY) : top * .85)
      p.draw(ctx, cx, cy + head * s + (cat ? 0 : rad * .02), s, { ink: '#000' }); return
    }
  } catch (e) { console.warn('titles: portrait', e) }
  // stand-in: a plain cut-out head in profile
  const u = rad / 100, P = q => q.map(([x, y]) => [cx + x * u, cy + y * u]); poly(ctx, P([[-80, 120], [-66, 58], [-24, 40], [-26, 18], [-44, -6], [-42, -44], [-16, -66], [20, -62], [38, -38], [38, -20], [54, 0], [40, 6], [40, 24], [28, 36], [10, 36], [12, 46], [56, 62], [74, 120]]))
}
// a small citizen who walks along the flat hand on the card of reel two
let walk = null
function walker(g, x, y, q) {
  try { walk ||= { p: new PUP.Puppet('tilly', 5), q: -1 }; const { p } = walk, go = q * 26 < 150; p.facing = 1; p.mode = go ? 'walk' : 'lookup'; p.speed = go ? 26 / .62 : 0
    if (q !== walk.q) { p.update(1 / FILM_FPS); walk.q = q } p.draw(g, x, y, .62, { ink: '#000' })
  } catch { g.save(); g.fillStyle = '#000'; g.translate(x, y + 6); g.scale(1.5, 1.5); g.fill(WALKER); g.restore() } }
const nameOf = who => PUP.CAST?.[who]?.name || String(who || '').toUpperCase()

PUP.lettering.text = text; PUP.lettering.measure = measure   // signs in the film are cut from the same alphabet
// ---------------------------------------------------------------- the cards
// the largest size at which the words fill the box and stay calm
function fit(str, maxW, maxH, hi, lo, lead, opt = {}) {
  let best = null, first = 0
  for (let z = hi; z >= lo; z -= 2) { const L = wrap(str, z, maxW, opt), h = (L.length - 1) * z * lead + z; if ((h > maxH || L.some(l => measure(l, z, opt) > maxW)) && z - 2 >= lo) continue
    first ||= z; if (z < first * .78) break; const score = L.cost + (1 - z / first) * .26 + L.length * .015; if (!best || score < best.score) best = { score, size: z, lines: L, lead, h } }
  return best }
const words = s => s.trim().split(/\s+/).length
// the same letters as text() paints, one by one as contours: [{ch, word, line, P, x, y, w, h, sw}]. word counts through the line, sw = width of the outline
function contours(l, x, y, size, opt, line) {
  const tr = trackU(opt, size), b = build(l, 'cut', tr, opt.wobble ?? 1, opt.seed ?? 1), k = size / 100, out = []; let n = 0, i = 0, gap = true
  for (const c of l) { if (!GL[c.toUpperCase()]) { gap = true; continue } if (gap && i) n++; gap = false; const o = b.out[i++], low = o.s < 1 && !punct.test(o.ch); out.push({ ch: o.ch, word: n, line, P: o.P.map(q => q.map(([a, d]) => [x + a * k, y + d * k])), x: x + o.x * k, y, w: o.w * k, h: size * o.s, sw: Math.max(low ? 3.4 : 0, opt.weight || 0) * k }) }
  return out }
function setBlock(C, f, cx, cy, opt = {}) {
  const c = C.ctx, y0 = cy - f.h / 2 + f.size
  f.lines.forEach((l, i) => { const y = y0 + i * f.size * f.lead, w = measure(l, f.size, opt), x = cx - w / 2 + (opt.hang && i === 0 && /^[\u201c\u201e\u2018]/.test(l) ? -f.size * .22 : 0)
    if (C.parts) C.parts.push(...contours(l, x, y, f.size, { ...opt, seed: (opt.seed || 1) + i * 3 }, C.line = (C.line ?? -1) + 1)); else text(c, l, x, y, f.size, { ...opt, seed: (opt.seed || 1) + i * 3 }); for (const o of place(l, 'cut', trackU(opt, f.size)).out) C.cov.push([x + o.x * f.size / 100, y, o.w * f.size / 100, f.size, Math.min(f.lead - .06, /[ÄÖÜ]/.test(o.ch) ? 1.42 : 1.09)]) })
  return { top: y0 - f.size, bottom: y0 - f.size + f.h, w: Math.max(...f.lines.map(l => measure(l, f.size, opt))) }
}
const FIGURE = { open: [4, 74, 2.3], flat: [32, -56, 2.1], wolf: [32, -52, 2.15], bird: [46, -52, 1.5], rabbit: [10, -20, 1.9], point: [10, 10, 1.9], scissors: [52, 18, 1.9] }
const WALKER = shape('-2,-44 5,-46 9,-39 6,-33 10,-23 17,-19 14,-15 8,-18 13,-7 7,-7 2,-16 -5,-7 -11,-8 -3,-20 -5,-24 -11,-19 -14,-22 -5,-32')
// the lamp of every reel shows another shadow. Without a reel number: the town, nobody knows about the hand yet
const figureFor = sub => { const m = /reel\s+(one|two|three|four|five|[1-5])/i.exec(sub || ''); return m ? { one: 'open', two: 'flat', three: 'wolf', four: 'bird', five: 'open', 1: 'open', 2: 'flat', 3: 'wolf', 4: 'bird', 5: 'open' }[m[1].toLowerCase()] : 'town' }
const BURNT = { y: 616, size: 80, edge: 686 }   // the last line of the burnt card, its height, and where the paper ends
const lean = (c, [b, a]) => { c.translate(600, 450); c.transform(1, b, a, 1, 0, 0); c.translate(-600, -450) }   // the angry words stand slanted
const STYLE = {
  narr(C, o, r) { const c = C.ctx
    frameLines(c, r, 46, 5); frameLines(c, r, 62, 2.2)
    corners(c, () => { c.fillStyle = '#000'; c.fillRect(30, 30, 84, 84); c.fillStyle = '#fff'; poly(c, [[40, 40], [112, 46], [60, 60], [46, 110]]); starP(c, 86, 87, 15, .3) })
    const f = fit(o.text, 890, o.sub ? 480 : 540, words(o.text) < 6 ? 78 : 62, 30, 1.56), b = setBlock(C, f, 600, 446, { seed: o.seed, wobble: .8 })
    const orn = (y, d) => { strip(c, 470, y, 572, y + 1, 2, 7, r); strip(c, 730, y, 628, y - 1, 2, 7, r); starP(c, 600, y, 19, d) }
    orn(Math.max(150, b.top - 78), .12); if (o.sub) text(c, o.sub, 600, Math.min(786, b.bottom + 92), 26, { align: 'center', track: .16, seed: o.seed }); else orn(Math.min(750, b.bottom + 78), .5) },
  title(C, o, r) { const c = C.ctx, cx = 600, fig = o.figure || figureFor(o.sub)
    frameLines(c, r, 40, 13); frameLines(c, r, 62, 3)
    corners(c, () => { c.fillStyle = '#000'; c.fillRect(20, 20, 92, 92); c.fillStyle = '#fff'; poly(c, [[34, 32], [150, 40], [74, 72], [42, 152]]); poly(c, [[84, 86], [128, 82], [90, 124]]) })
    if (o.sub) { const S = o.sub.toUpperCase(), z = Math.min(36, 36 * 700 / measure(S, 36, { track: .26 })), w = text(c, S, cx, 176, z, { align: 'center', track: .26, seed: o.seed }), l = Math.min(156, 470 - w / 2 - 34); if (l > 40) { strip(c, cx - w / 2 - 34 - l, 160, cx - w / 2 - 34, 158, 1.5, 9, r); strip(c, cx + w / 2 + 34 + l, 156, cx + w / 2 + 34, 159, 1.5, 9, r) } }
    const lead = /^(in which|in dem)\s+(\S.*)$/i.exec(o.text.trim())
    if (lead) { const z = 46, w = measure(lead[1], z, { track: .1 }); setBlock(C, { size: z, lines: [lead[1]], lead: 1.2, h: z }, cx, 252, { seed: o.seed, track: .1 }); strip(c, cx - w / 2 - 74, 254, cx - w / 2 - 26, 252, 7, 2, r); strip(c, cx + w / 2 + 74, 250, cx + w / 2 + 26, 252, 7, 2, r) }
    const f = fit(lead ? lead[2] : o.text, 980, lead ? 232 : 280, 190, 56, 1.18); setBlock(C, f, cx, lead ? 420 : o.sub ? 376 : 330, { seed: o.seed, wobble: 1.3 })
    C.live = (g, t) => { // the lamp behind the hand: rays turn slowly, picture by picture
      const q = Math.floor(t * FILM_FPS) / FILM_FPS, my = 800, n = 27; g.save(); g.beginPath(); g.rect(74, 540, 1052, 286); g.clip(); g.fillStyle = '#fff'
      for (let i = 0; i < n; i++) { const a = -Math.PI + (i + .5) / n * Math.PI * 1.0 + Math.sin(q * .35) * .05, long = i % 3 === 0 ? 1 : i % 3 === 1 ? .62 : .8; const lim = Math.min(520 / Math.max(.05, Math.abs(Math.cos(a))), (my - 566) / Math.max(.05, Math.abs(Math.sin(a))), 590); ray(g, cx, my, a, 198, 198 + (lim - 198) * (.42 + .58 * long * (.85 + .15 * hash(i + 9))), 3 + 2.5 * long, long === 1 ? 10 : 5) }
      disc(g, cx, my, 182, 38, rnd(4)); g.fillStyle = '#000'; const sw = Math.sin(q * .8) * .025; g.save()
      if (fig === 'town') { g.beginPath(); g.arc(cx, my, 176, 0, TAU); g.clip(); g.translate(cx + 8, my + 27); g.scale(.40, .40); town(g, '#fff', '#000') }
      else { const F = FIGURE[fig] || FIGURE.open, R = handShadow(FIGURE[fig] ? fig : 'open'); g.translate(cx + F[0], my + F[1]); g.rotate(sw + (F[3] || 0)); g.scale(F[2], F[2]); g.fill(R ? R.path : HAND) }
      g.restore(); if (fig === 'flat') walker(g, cx - 96 + Math.min(150, q * 26), my - 76, q); g.restore() } },
  speech(C, o, r) { const c = C.ctx, px = 232, py = 658, R = 146
    frameLines(c, r, 46, 6)
    corners(c, () => { c.fillStyle = '#000'; c.fillRect(30, 30, 60, 60); c.fillStyle = '#fff'; poly(c, [[38, 40], [98, 44], [56, 58], [42, 100]]) })
    let s = o.text.trim(); if (/^\.+$/.test(s)) s = ' . . . '; if (!/^["\u201c]/.test(s)) s = DE ? '\u201e' + s + '\u201c' : '\u201c' + s + '\u201d'
    const f = fit(s, 920, 356, words(s) < 4 ? 116 : words(s) < 7 ? 92 : 72, 32, 1.46), b = setBlock(C, f, 604, 290, { seed: o.seed, wobble: 1, hang: true })
    c.fillStyle = '#000'; c.beginPath(); c.arc(px, py, R + 26, 0, TAU); c.fill(); c.fillStyle = '#fff'
    for (let i = 0; i < 30; i++) { const a = i / 30 * TAU; ray(c, px, py, a, R + 9, R + (i % 2 ? 19 : 27), 5, 1) }
    disc(c, px, py, R, 26, r, .03)
    const say = .5 + words(s) * .24, near = STILL[o.who]; let q0 = -1   // the mouth moves although nobody hears it, and beside it stands what the speaker cares about
    C.live = (g, t) => { const q = Math.floor(t * FILM_FPS); g.save(); g.beginPath(); g.arc(px, py, R - 5, 0, TAU); g.clip(); g.fillStyle = '#fff'; g.fillRect(px - R, py - R, R * 2, R * 2); portrait(g, o.who, px, py - 14, R, q === q0 ? 0 : 1 / FILM_FPS, t < say ? t : -1); q0 = q; g.restore()
      if (near) { g.save(); g.fillStyle = '#fff'; poly(g, SHELF); try { near(g, q / FILM_FPS) } catch (e) { console.warn('titles: still life', e) } g.restore() } }
    c.fillStyle = '#fff'; const nm = tr(o.sub || nameOf(o.who)).toUpperCase(); if (nm) { const nw = text(c, nm, px + R + 56, py + 62, DE ? Math.min(30, 30 * 372 / measure(nm, 30, { track: .2 })) : 30, { track: .2, seed: 5 }); strip(c, px + R + 50, py + 82, px + R + 74 + nw, py + 80, 8, 2, r) }
    poly(c, [[px + R * .82, py - R * .86], [px + R * 1.5, Math.min(py - 150, b.bottom + 30)], [px + R * 1.06, py - R * .62]]) },
  angry(C, o, r) { const c = C.ctx
    // a frame that has been hit
    const seg = (x0, y0, x1, y1, n) => { for (let i = 0; i < n; i++) { const a = i / n + .006, b = (i + 1) / n - .006, dx = (r() - .5) * 20, dy = (r() - .5) * 20, k = (r() - .5) * 18; strip(c, lerp(x0, x1, a) + dx, lerp(y0, y1, a) + dy + k, lerp(x0, x1, b) + dx, lerp(y0, y1, b) + dy - k, 22 + r() * 10, 10 + r() * 14, r) } }
    seg(34, 50, 1166, 50, 5); seg(1150, 34, 1150, 866, 4); seg(1166, 850, 34, 850, 5); seg(50, 866, 50, 34, 4)
    const s = o.text.toUpperCase(), f = o.small ? fit(s, 760, 200, o.size || 48, 28, 1.4, { track: .05 }) : fit(s, words(s) < 6 ? 860 : 990, 620, o.size || (words(s) < 6 ? 158 : 112), 44, 1.3, { track: .035 }); C.slant = o.small ? [-.02, -.04] : [-.075, -.13]; c.save(); lean(c, C.slant)
    setBlock(C, f, 600, o.sub ? 430 : 452, o.small ? { seed: o.seed + 4, wobble: 1.3, weight: 3, track: .05 } : { seed: o.seed + 4, wobble: 2.1, weight: 4, track: .035 }); if (o.sub) text(c, o.sub, 600, 790, 30, { align: 'center', seed: o.seed }); c.restore(); if (o.small) return   // very small: nobody has hit this one
    // the plate itself is broken: one clean break, everything below it has slipped
    const k = C.cv.width / FW, cp = document.createElement('canvas'); cp.width = C.cv.width; cp.height = C.cv.height; cp.getContext('2d').drawImage(C.cv, 0, 0)
    const br = []; for (let i = 0; i <= 13; i++) br.push([800 - i * 21 + (i % 2 ? 1 : -1) * (4 + r() * 13), -20 + i * 72.5]); const path = () => { c.beginPath(); br.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.lineTo(1240, 940); c.lineTo(1240, -40); c.closePath() }
    c.save(); path(); c.clip(); c.fillStyle = '#000'; c.fillRect(0, 0, FW, FH); c.translate(7, 15); c.rotate(.004); c.drawImage(cp, 0, 0, FW, FH); c.restore()
    c.strokeStyle = '#000'; c.lineWidth = 5; c.lineJoin = 'miter'; c.beginPath(); br.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.stroke(); C.br = br
    c.fillStyle = '#fff'; crack(c, 1144, 60, 2.3, 170, 8, r); crack(c, 56, 838, -.8, 150, 8, r) },
  // the title of reel five came out of the fire: the old words at the old places on what is left of the card, light all around it
  burnt(C, o, r) { const c = C.ctx, q = rnd(57), parts = C.parts; STYLE.title(C, o, r); C.live = null
    const cp = document.createElement('canvas'); cp.width = C.cv.width; cp.height = C.cv.height; cp.getContext('2d').drawImage(C.cv, 0, 0)
    // fire eats in bites. Per side: how far it came, and where it came further [middle, depth, width]
    const Q = [[52, 44], [1152, 58], [1118, BURNT.edge - 40], [78, BURNT.edge - 26]], E = [], side = (k, n, out, bites) => { const [a, b] = [Q[k], Q[(k + 1) % 4]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / l, ny = (a[0] - b[0]) / l   // from corner to corner, bulging out to where the card once ended
      for (let i = 0; i < n; i++) { const u = i / n, d = out * (1 - Math.abs(2 * u - 1) ** 3.4) - Math.abs(Math.sin(u * n * .43 + n)) * 8 + (q() - .5) * 8 - bites.reduce((s, [m, a, w]) => s + a * Math.exp(-(((u - m) / w) ** 2)), 0); E.push([lerp(a[0], b[0], u) + nx * d, lerp(a[1], b[1], u) + ny * d]) } }
    side(0, 52, 34, [[.13, 34, .05], [.79, 66, .055]]); side(1, 30, 34, [[.4, 20, .08], [.72, 34, .07]]); side(2, 50, 34, [[.27, 20, .05], [.6, 14, .05], [.86, 30, .05]]); side(3, 30, 38, [[.3, 34, .1], [.74, 26, .06]])
    const H = []; for (const [x, y, s] of [[1052, 226, 21], [1093, 262, 8], [176, 236, 13], [148, 262, 6]]) { const p = [], n = 11; for (let i = 0; i < n; i++) { const a = i / n * TAU, k = s * (.72 + q() * .5); p.push([x + Math.cos(a) * k * 1.15, y + Math.sin(a) * k]) } H.push(p) }
    const P = new Path2D(); for (const L of [E, ...H]) { L.forEach((a, i) => i ? P.lineTo(a[0], a[1]) : P.moveTo(a[0], a[1])); P.closePath() }
    c.fillStyle = '#fff'; c.fillRect(0, 0, FW, FH); c.save(); c.clip(P, 'evenodd'); c.drawImage(cp, 0, 0, FW, FH); c.lineCap = 'round'
    for (const [col, w] of [['#0a0a0a', 46], ['#191919', 30], ['#303030', 18], ['#5a5a5a', 9], ['#a2a2a2', 3.4]]) { c.strokeStyle = col; for (const L of [E, ...H]) { const z = L === E ? 1 : .42; for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length]; c.lineWidth = w * z * (.55 + q() * .9); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke() } } }
    // two pencil lines, ruled by somebody who meant to go on writing
    if (!parts) for (const y of [BURNT.y + 7, BURNT.y - BURNT.size - 6]) { c.strokeStyle = '#3d3d3d'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(118, y + 2); c.quadraticCurveTo(520, y - 3, 1086, y + 1); c.stroke() }
    c.restore(); c.fillStyle = '#4a4a4a'; for (let i = 0; i < 26; i++) { const x = q() * FW, y = BURNT.edge + 6 + q() * 90, s = 1 + q() * 3.4; poly(c, [[x, y], [x + s * 1.6, y - s * .5], [x + s * 1.2, y + s]]) } c.fillStyle = '#fff' },
  end(C, o, r) { const c = C.ctx, cx = 600
    frameLines(c, r, 40, 10); frameLines(c, r, 60, 3)
    corners(c, () => { c.fillStyle = '#000'; c.fillRect(20, 20, 120, 120); c.fillStyle = '#fff'; for (let i = 0; i < 6; i++) ray(c, 36, 36, (i + .5) / 6 * Math.PI / 2, 26, i % 2 ? 90 : 124, 2, 9) ; poly(c, [[32, 32], [58, 34], [34, 58]]) })
    const f = fit(o.text, 900, 260, 200, 70, 1.15); setBlock(C, f, cx, 312, { seed: o.seed, wobble: 1.3, track: .03 })
    starP(c, cx, 142, 34, .1, 4, .2); strip(c, cx - 250, 143, cx - 54, 142, 1.5, 9, r); strip(c, cx + 250, 141, cx + 54, 142, 1.5, 9, r)
    if (o.sub) text(c, o.sub, cx, 496, 30, { align: 'center', track: .1, seed: o.seed })
    C.live = (g, t) => { const q = Math.floor(t * FILM_FPS) / FILM_FPS; g.save(); g.beginPath(); g.rect(74, 470, 1052, 354); g.clip(); g.fillStyle = '#fff'
      putHand(g, handShadow('open')?.path || HAND, 696, 786, 2.7, .1 + Math.sin(q * 1.7) * .05); putHand(g, handShadow('open')?.path || HAND, 474, 800, 1.3, -.12 + Math.sin(q * 5.2) * .16, -1); g.restore() } },
}
function card(o, scale) {
  const key = [o.style, o.text, o.sub, o.who, o.seed, o.figure, scale, o.small, o.size].join('|'); let C = cards.get(key); if (C) { cards.delete(key); cards.set(key, C); return C }
  const cv = cards.size >= 4 ? cards.values().next().value.cv : document.createElement('canvas'); if (cards.size >= 4) cards.delete(cards.keys().next().value)
  C = paintCard(cv, o, scale); cards.set(key, C); return C
}
function paintCard(cv, o, scale, parts = null) {
  cv.width = FW * scale; cv.height = FH * scale; const c = cv.getContext('2d'); c.scale(scale, scale); c.fillStyle = '#000'; c.fillRect(0, 0, FW, FH); c.fillStyle = '#fff'
  const C = { cv, ctx: c, cov: [], live: null, parts }; if (DE) o = { ...o, figure: o.figure || figureFor(o.sub), text: tr(o.text), sub: tr(o.sub) }; (STYLE[o.style] || STYLE.narr)(C, o, rnd(o.seed * 17 + 3)); return C
}
/** A card taken apart for LooseCard: {cv: the plate without its words, parts: every letter as contours in film space, br: the break of an angry plate, slant}. */
export function cardParts({ style = 'angry', text: str = '', sub = '', who = null, seed = 1, figure = '', small = false, size = 0 } = {}, scale = 1.5) {
  const C = paintCard(document.createElement('canvas'), { style, text: String(str), sub: sub || '', who, seed, figure, small, size }, scale, []), [b, a] = C.slant || [0, 0], M = (x, y) => [x + a * (y - 450), y + b * (x - 600)]
  for (const p of C.parts) { p.P = p.P.map(q => q.map(([x, y]) => M(x, y))); [p.fx, p.fy] = M(p.x + p.w / 2, p.y - p.h / 2) }
  return { cv: C.cv, parts: C.parts, br: C.br || null, slant: [b, a], live: C.live }
}
/** A full title card, white on black, 1200 x 900 in the current transform. t = seconds since shown. */
export function drawCard(ctx, { style = 'narr', text: str = '', sub = '', who = null, t = 9, seed = 1, figure = '', small = false, size = 0 } = {}) {
  const m = ctx.getTransform(), scale = clamp(Math.ceil(Math.hypot(m.a, m.b) * 2 - .02) / 2, .5, 2), C = card({ style, text: String(str), sub: sub || '', who, seed, figure, small, size }, scale)
  ctx.drawImage(C.cv, 0, 0, FW, FH); if (C.live) C.live(ctx, t)
  if (t < .42) { // black paper is pulled off the letters, one after the other
    const n = C.cov.length || 1; ctx.save(); ctx.fillStyle = '#000'; if (C.slant) lean(ctx, C.slant)
    C.cov.forEach(([x, y, w, h, up], i) => { const p = clamp((t - i / n * .3) / .1); if (p >= 1) return; const z = C.slant ? 14 : 0, a = x - 5 + (w + 10) * p, b = x + w + 7 + z, s = h * .22; ctx.beginPath(); ctx.moveTo(a + (p > 0 ? s : 0), y - h * up); ctx.lineTo(b, y - h * up); ctx.lineTo(b, y + h * .3 + z * 1.6); ctx.lineTo(a - (p > 0 ? s : 0), y + h * .3 + z * 1.6); ctx.fill() }); ctx.restore() }
}

// ---------------------------------------------------------------- his handwriting: labels, pencil notes, single letters
/** A paper label in the handwriting of the whispers. x, y = the hole at its upper edge. {flat: true} = a strip glued on a drawer or a can, then x, y = its middle.
 *  opt: size 22, maxW 300, minW, rot, seed, string (length, or [dx, dy] from the hole to the nail), paper, ink, edge, alpha. Returns the paper before it is turned: {x, y, w, h}. */
export function label(g, x, y, str, opt = {}) {
  const { size = 22, maxW = 300, minW = 0, rot = 0, seed = 1, string = 0, flat = false, paper = '#fff', ink = '#000', edge = ink } = opt, q = { font: 'hand', seed: seed + 2, color: ink, align: 'center' }
  const L = wrap(str, size, maxW, q), lh = size * 1.42, w = Math.max(minW, ...L.map(l => measure(l, size, q))) + size * (flat ? 1.5 : 1.8), top = size * (flat ? .55 : 1.15), h = top + size + (L.length - 1) * lh + size * .72, y0 = flat ? -h / 2 : -size * .52, r = rnd(seed * 29 + str.length * 3 + 1), j = k => (r() - .5) * size * k
  g.save(); g.translate(x, y); if (opt.alpha !== undefined) g.globalAlpha *= opt.alpha; g.lineJoin = 'round'; g.lineCap = 'round'
  if (string && !flat) { const [sx, sy] = Array.isArray(string) ? string : [0, -string]; g.strokeStyle = edge; g.lineWidth = Math.max(1, size * .065); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(sx * .5 + size * .16, sy * .5 + Math.abs(sx) * .12, sx, sy); g.moveTo(size * .1, 0); g.quadraticCurveTo(sx * .5 - size * .2, sy * .5 + Math.abs(sx) * .08, sx, sy); g.stroke() }
  g.rotate(rot); const c = flat ? 0 : Math.min(size * 1.05, w * .24), p = new Path2D(), P = flat ? [[-w / 2 + j(.2), y0 + j(.16)], [j(3), y0 + j(.12)], [w / 2 + j(.2), y0 + j(.16)], [w / 2 + j(.24), y0 + h * .5], [w / 2 + j(.2), y0 + h + j(.16)], [j(3), y0 + h + j(.12)], [-w / 2 + j(.2), y0 + h + j(.16)], [-w / 2 + j(.24), y0 + h * .5]]
    : [[-w / 2 + c, y0 + j(.12)], [w / 2 - c, y0 + j(.12)], [w / 2 + j(.14), y0 + c * .86], [w / 2 + j(.2), y0 + h + j(.2)], [j(4), y0 + h + j(.14)], [-w / 2 + j(.2), y0 + h + j(.2)], [-w / 2 + j(.14), y0 + c * .86]]
  P.forEach((a, i) => i ? p.lineTo(a[0], a[1]) : p.moveTo(a[0], a[1])); p.closePath(); if (!flat) { p.moveTo(size * .19, 0); p.arc(0, 0, size * .19, 0, TAU, true); p.closePath() }
  g.strokeStyle = edge; g.lineWidth = Math.max(1.4, size * .12); g.stroke(p); g.fillStyle = paper; g.fill(p, 'evenodd'); if (!flat) { g.lineWidth = Math.max(.8, size * .045); g.beginPath(); g.arc(0, 0, size * .33, 0, TAU); g.stroke() }
  L.forEach((l, i) => text(g, l, 0, y0 + top + size + i * lh, size, { ...q, seed: q.seed + i })); g.restore(); return { x: x - w / 2, y: y + y0, w, h }
}
let tooth = null
const notes = lru(24)
/** A note in pencil: the lead only catches on the grain of the paper. y = baseline. opt: size 24, align, color, alpha, maxW, rot, seed, weight, under (a line below it). Light lead (color '#bbb') writes on black. Returns the width. */
export function pencil(g, x, y, str, opt = {}) {
  const { size = 24, align = 'left', color = '#4a4a4a', alpha = .95, maxW = 0, rot = 0, seed = 1, weight = .8, under = false } = opt, q = { font: 'hand', seed, weight, leading: 1.42 }, L = maxW ? wrap(str, size, maxW, q) : tidy(str, q).split('\n'), w = Math.max(...L.map(l => measure(l, size, q))), h = size + (L.length - 1) * size * 1.42
  const m = g.getTransform(), k = clamp(Math.ceil(Math.hypot(m.a, m.b) * 2) / 2, 1, 3), pad = size * .5, key = [L.join('\n'), size, color, seed, weight, under, k, align].join('|'); let N = notes.get(key)
  if (!N) {
    if (!tooth) { tooth = document.createElement('canvas'); tooth.width = tooth.height = 128; const c = tooth.getContext('2d'), im = c.createImageData(128, 128), r = rnd(77); for (let i = 3; i < im.data.length; i += 4) { const v = r(); im.data[i] = v < .3 ? 210 : v < .62 ? 95 : 10 } c.putImageData(im, 0, 0) }
    const cv = document.createElement('canvas'); cv.width = Math.ceil((w + pad * 2) * k); cv.height = Math.ceil((h + pad * 2.2) * k); const c = cv.getContext('2d'); c.scale(k, k); const X = align === 'center' ? w / 2 + pad : align === 'right' ? w + pad : pad
    for (const [a, dx, dy, z] of [[.34, .035, .02, 1.7], [1, 0, 0, 1]]) L.forEach((l, i) => text(c, l, X + dx * size, pad + size + i * size * 1.42 + dy * size, size, { ...q, seed: seed + i, align, color, alpha: a, weight: weight * z }))
    if (under) { c.strokeStyle = color; c.lineWidth = size * .07; c.lineCap = 'round'; c.beginPath(); c.moveTo(pad - size * .1, pad + h + size * .3); c.quadraticCurveTo(pad + w * .55, pad + h + size * .16, pad + w + size * .14, pad + h + size * .26); c.stroke() }
    c.globalCompositeOperation = 'destination-out'; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = c.createPattern(tooth, 'repeat'); c.fillRect(0, 0, cv.width, cv.height); N = notes.set(key, { cv, W: cv.width / k, H: cv.height / k })
  }
  g.save(); g.translate(x, y); g.rotate(rot); g.globalAlpha *= alpha; g.drawImage(N.cv, -pad - (align === 'center' ? w / 2 : align === 'right' ? w : 0), -pad - size, N.W, N.H); g.restore(); return w
}
/** One letter of the cut alphabet. x = its middle, y = its foot, size = its height. */
export function drawLetter(g, ch, x, y, size, { color = '#fff', rot = 0, seed = 1, weight = 3 } = {}) { g.save(); g.translate(x, y - size / 2); g.rotate(rot); text(g, ch, 0, size / 2, size, { align: 'center', color, seed, weight }); g.restore() }
PUP.lettering.label = label; PUP.lettering.pencil = pencil
/** The empty place on the burnt card: where every letter of the last line has to go. [{ch, x (middle), y (foot), w, size, rot, i}] in film space, crooked, because the people of Kleinlicht put them up. */
export function burntSlots(str = 'SOMETHING HAPPENS') {
  const o = { track: .035 }, S = Math.min(BURNT.size, 95000 / measure(str, 100, o)), w = measure(str, S, o), x0 = 600 - w / 2; return place(tidy(str), 'cut', trackU(o, S)).out.map((l, i) => ({ ch: l.ch, x: x0 + (l.x + l.w / 2) * S / 100, y: BURNT.y + (hash(i * 7 + 3) - .5) * 13, w: l.w * S / 100, size: S * (.96 + hash(i + 40) * .09), rot: (hash(i * 5 + 1) - .5) * .2, i }))
}
/** Draws the first n letters of burntSlots(). A broken n shows the last one being pressed on. */
export function drawSlots(g, slots, n = slots.length, opt = {}) { slots.forEach((s, i) => { const k = clamp(n - i); if (k <= 0) return; const q = 1 - k; g.save(); g.translate(s.x, s.y - s.size / 2); g.scale(1 + q * .22, 1 + q * .22); drawLetter(g, s.ch, 0, s.size / 2 - q * 10, s.size, { seed: i + 2, ...opt, rot: s.rot * (1 - q) }); g.restore() }) }

// ---------------------------------------------------------------- pose icons
/** All figures of the hand in the order of the keys 1 to 7. */
export const FIGURES = ['open', 'flat', 'wolf', 'bird', 'rabbit', 'point', 'scissors']
function shape(...c) { const p = new Path2D(); for (const s of c) { const hole = s[0] === '!'; orient(pts(s.replace('!', '')), hole ? -1 : 1).forEach((q, i) => i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])); p.closePath() } return p }
const ICON = {
  flat: shape('-49,50 -34,4 -26,-3 -8,-6 47,-8 50,-4 46,0 22,3 10,9 -4,15 -23,50', '!20,-3 45,-4 45,-3 20,-2', '-2,-44 5,-46 9,-39 6,-33 10,-23 17,-19 14,-15 8,-18 13,-7 7,-7 2,-16 -5,-7 -11,-8 -3,-20 -5,-24 -11,-19 -14,-22 -5,-32'),
  wolf: shape('-38,50 -36,12 -32,-12 -24,-22 -21,-47 -6,-24 10,-16 45,-7 48,1 42,5 14,8 8,12 36,20 37,28 10,30 -2,38 -5,50', '!-6,-9 4,-7 1,-2 -7,-3'),
  rabbit: shape('-17,50 -14,32 -25,17 -23,0 -13,-9 -27,-42 -19,-49 -3,-13 0,-14 3,-49 13,-48 11,-10 24,-2 34,11 31,21 19,26 31,30 29,38 13,37 11,50', '!10,2 17,4 14,10 8,8'),
  bird: shape('0,-20 7,-12 6,-2 22,-20 47,-36 50,-29 41,-17 49,-15 45,-6 35,-4 42,1 37,8 27,6 31,13 20,18 9,23 4,40 0,46 -4,40 -9,23 -20,18 -31,13 -27,6 -37,8 -42,1 -35,-4 -45,-6 -49,-15 -41,-17 -50,-29 -47,-36 -22,-20 -6,-2 -7,-12'),
}
ICON.open = (() => { const p = new Path2D(); p.addPath(openHand({ arm: 14, w: 1.12 }), new DOMMatrix([1, 0, 0, 1, 3, 36])); return p })()
ICON.grab = (() => { const p = new Path2D(); limb(p, [[54, 40], [36, 14], [20, -8]], [12, 11, 14]); add(p, [[4, -30], [22, -28], [36, -14], [36, 4], [24, 14], [6, 12], [0, 2], [2, -14]]); limb(p, [[14, -18], [0, -33], [-14, -35], [-25, -27], [-29, -14]], [10, 8, 7, 6, 4]); limb(p, [[12, 2], [-4, -2], [-16, -5], [-25, -10]], [8, 7, 6, 4]); add(p, [[-31, -13], [-25, -13], [-22, -6], [-24, 1], [-19, 9], [-9, 4], [-7, 8], [-18, 17], [-13, 31], [-21, 32], [-20, 43], [-26, 43], [-27, 33], [-31, 33], [-34, 43], [-40, 42], [-37, 32], [-44, 30], [-36, 16], [-46, 7], [-43, 3], [-34, 9], [-31, 1], [-34, -6]]); return p })()
ICON.scissors = (() => { const p = new Path2D(); add(p, [[-2, -10], [10, -22], [22, -23], [33, -12], [54, 32], [44, 50], [27, 50], [18, 26], [4, 26], [-6, 18]]); limb(p, [[8, -10], [-14, -28], [-33, -45]], [7.4, 6.8, 5.2]); limb(p, [[2, 10], [-24, 11], [-49, 12]], [7.4, 6.8, 5.2]); p.addPath(shape('!-2,18 9,14 21,3 23,5 12,17 0,22')); for (const x of [-60, -45, -30]) add(p, [[x, -13.5], [x + 9, -15], [x + 9.4, -10.6], [x + .4, -9.4]]); return p })()   // two fingers, and the line they cut along
ICON.point = (() => { const p = new Path2D(); add(p, [[-12, 50], [-13, 28], [-20, 12], [-17, -6], [-4, -11], [12, -9], [21, -1], [22, 14], [18, 28], [13, 36], [13, 50]]); limb(p, [[-9, 4], [-10, -18], [-9, -42]], [7, 6.4, 4.6]); limb(p, [[-10, 22], [-21, 12], [-25, 0], [-19, -8]], [7, 6, 5, 3.6]); return p })()
/** Little paper hands. active = cut out of a disc of light. opt: color, active, bg, alpha */
export function drawPoseIcon(ctx, pose, x, y, size, opt = {}) {
  const col = opt.color || '#fff', k = size / 100, on = !!opt.active; ctx.save(); ctx.translate(x, y); ctx.scale(k, k); if (opt.alpha !== undefined) ctx.globalAlpha *= opt.alpha
  if (on) { ctx.fillStyle = col; disc(ctx, 0, 0, 62, 18, rnd(7), .05) }
  ctx.fillStyle = ctx.strokeStyle = on ? opt.bg || '#000' : col; const s0 = on ? .82 : 1
  const real = pose === 'open' || pose === 'near' || pose === 'far' || !ICON[pose], R = real && handShadow('open')
  if (real) { // the player's own hand, cut off at the wrist
    const z = (pose === 'near' ? .58 : pose === 'far' ? .96 : 1) * s0, H = R ? R.path : HAND; if (pose === 'near') ctx.translate(0, 12); ctx.scale(z, z); ctx.beginPath(); ctx.rect(-80, -80, 160, 129); ctx.clip(); ctx.translate(0, 50); ctx.lineJoin = 'round'; const a = ctx.globalAlpha
    if (pose === 'far') { for (const [w, q] of [[30, .1], [23, .12], [16, .15], [10, .2], [4, .25]]) { ctx.globalAlpha = a * q; ctx.lineWidth = w; ctx.stroke(H) } ctx.globalAlpha = a * .6 }
    ctx.fill(H) }
  else { ctx.scale(/flat|wolf|rabbit/.test(pose) ? -s0 : s0, s0); ctx.fill(ICON[pose]) }
  ctx.restore()
}

// ---------------------------------------------------------------- the poster
// houses: x, width, height, lean, roof height, roof top shift, windows, kind
const TOWN = [[-930, 120, 120, 8, 70, 20, 3], [-820, 90, 190, -12, 90, -20, 4], [-735, 120, 110, 6, 80, 34, 3], [-622, 80, 170, 14, 60, 12, 3], [-548, 130, 125, -8, 96, -30, 5], [-425, 74, 230, 10, 120, 10, 4], [-356, 116, 130, -10, 70, 30, 4], [-246, 104, 96, 12, 58, -10, 3], [-156, 120, 118, -6, 76, 22, 4],
  [-42, 84, 270, -14, 150, -8, 5, 'clock'], [48, 126, 128, 10, 82, -28, 5], [168, 82, 196, 14, 90, 20, 4], [246, 124, 112, -8, 90, 26, 4], [364, 70, 236, -14, 110, -14, 4], [430, 130, 134, 8, 74, -30, 5], [552, 92, 176, 12, 104, 18, 4], [640, 124, 116, -10, 72, 26, 4], [758, 80, 200, 10, 96, -12, 4], [834, 130, 126, -6, 90, 20, 4]]
let TP = null
function townPaths() { if (TP) return TP
  const r = rnd(12), wall = new Path2D(), lit = new Path2D(), bars = new Path2D()
  for (const [x, w, h, lean, rh, rs, n, kind] of TOWN) {
    const L = y => x + lean * y / h, W = y => x + w + lean * .5 * y / h, e = 9 + r() * 8
    add(wall, [[x - 12, 30], [L(h), -h], [L(h) - e, -h + 6], [x + w / 2 + rs + lean, -h - rh], [W(h) + e, -h + 3], [W(h), -h], [x + w + 12, 30]])
    if (r() < .6) { const cx = lerp(L(h), W(h), .72); add(wall, [[cx, -h], [cx + 3, -h - rh * .82], [cx + 15, -h - rh * .84], [cx + 14, -h]]) }
    const cols = w > 100 ? 3 : 2, ww = w / cols * .42
    for (let i = 0; i < n + 2; i++) { const c = i % cols, row = i / cols | 0, y = -h + 18 + row * 46 + r() * 7; if (y > -30 || (kind && row === 0) || r() < .22) continue; const wx = lerp(L(-y), W(-y), (c + .5) / cols) - ww / 2, sk = lean * .12
      add(lit, [[wx, y], [wx + ww, y - 3 + sk], [wx + ww + sk, y + 25], [wx + sk, y + 27]]); add(bars, [[wx + ww / 2 - 1.6, y - 5], [wx + ww / 2 + 1.6, y - 5], [wx + ww / 2 + 1.6 + sk, y + 29], [wx + ww / 2 - 1.6 + sk, y + 29]]) }
    if (kind) { const qx = x + w / 2 + lean * .8, qy = -h + 28, d = []; for (let i = 0; i < 12; i++) d.push([qx + Math.cos(i / 12 * TAU) * 28, qy + Math.sin(i / 12 * TAU) * 28]); add(lit, d); add(bars, [[qx - 3, qy + 3], [qx + 8, qy - 22], [qx + 11, qy - 20], [qx + 3, qy + 3]]); add(bars, [[qx + 2, qy + 4], [qx + 3, qy - 2], [qx - 15, qy - 8], [qx - 16, qy - 4]]) }
  }
  return TP = { wall, lit, bars } }
function town(ctx, light, dark) { const p = townPaths(); ctx.fillStyle = dark; ctx.fill(p.wall); ctx.fillStyle = light; ctx.fill(p.lit); ctx.fillStyle = dark; ctx.fill(p.bars) }
// the title hangs from a straight top edge and its feet follow an arch over the hand
let ARCH = null
function arch() { if (ARCH) return ARCH; const S = [1.02, .96, 1, 1, 1, .98, 1.03], tilt = [-.012, .02, -.012, .01, 0, .014, -.012], r = rnd(21), P = new Path2D(), W = [...'NITRATE'], gap = [16, 13, 12, 4, -3, 13]; let x = 0; const all = []
  W.forEach((ch, i) => { const g = GL[ch]; all.push({ g, x, i }); x += g.w * S[i] + (gap[i] ?? 0) }); const half = x / 2
  for (const { g, x: gx, i } of all) for (const { p } of g.c) { p.forEach(([a, b], n) => { const X = gx + a * S[i] + (b - 50) * tilt[i] + (r() - .5) * 2, k = (X - half) / half, Y = b * (.74 + .44 * k * k) + (r() - .5) * 2; n ? P.lineTo(X, Y) : P.moveTo(X, Y) }); P.closePath() }
  return ARCH = { P, w: x, h: 118 } }
const GIRL = shape('-13,0 -12,-14 -22,-18 -9,-50 -13,-55 -11,-60 -32,-52 -35,-57 -13,-68 -9,-76 -1,-80 6,-77 9,-71 15,-70 9,-64 7,-58 3,-53 6,-47 26,-60 29,-56 11,-38 20,-17 10,-14 11,0 3,0 1,-13 -3,-13 -4,0', '-12,-70 -33,-72 -34,-67 -12,-62')
let grain = null
function paper() { if (grain) return grain; grain = document.createElement('canvas'); grain.width = grain.height = 384; const c = grain.getContext('2d'), im = c.createImageData(384, 384), r = rnd(9); for (let i = 0; i < im.data.length; i += 4) { const v = r(); im.data[i] = im.data[i + 1] = im.data[i + 2] = v < .5 ? 0 : 255; im.data[i + 3] = 3 + r() * 9 } c.putImageData(im, 0, 0); c.lineWidth = .8; for (let i = 0; i < 70; i++) { c.strokeStyle = r() < .6 ? 'rgba(0,0,0,.09)' : 'rgba(255,255,255,.05)'; const x = r() * 384, y = r() * 384, a = r() * TAU; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9, x + Math.cos(a + .8) * 20, y + Math.sin(a + .8) * 20); c.stroke() } return grain }
/** The poster on the front of the cinema. The lower fifth stays black and empty for the start button. */
/** after = the film has been shown: daylight, the bridge is whole, the kite is in the sky, and three ways to hold two real hands. */
export function drawPoster(ctx, w, h, { seats = 0, t = 0, small = false, after = false } = {}) {
  const m = ctx.getTransform(), sc = clamp(Math.hypot(m.a, m.b), .25, 3), key = [w, h, sc.toFixed(3), Math.floor(t * FILM_FPS / 2), small, !!after].join('|'), W = Math.max(1, Math.round(w * sc)), H1 = Math.max(1, Math.round(h * sc))
  postCv ||= document.createElement('canvas'); if (postKey !== key) { if (postCv.width !== W || postCv.height !== H1) { postCv.width = W; postCv.height = H1 } const c = postCv.getContext('2d'); c.setTransform(W / w, 0, 0, H1 / h, 0, 0); (after ? paintAfter : paintPoster)(c, w, h, t, small); postKey = key }
  ctx.drawImage(postCv, 0, 0, w, h)
}
let postCv = null, postKey = ''
function paintPoster(ctx, w, h, t, small) {
  const r = rnd(3), q = Math.floor(t * FILM_FPS) / FILM_FPS, tall = h > w * 1.05, m = Math.min(w, h) * .022, iw = w - m * 2
  ctx.save(); ctx.fillStyle = BONE; ctx.fillRect(0, 0, w, h); ctx.fillStyle = INK; poly(ctx, [[m, m * 1.15], [w * .6, m * .92], [w - m * 1.15, m], [w - m * .95, h * .55], [w - m, h - m * 1.1], [w * .4, h - m * .95], [m * 1.1, h - m], [m * .92, h * .4]]); ctx.clip()
  // the title decides everything else
  const A = arch(), tw = iw * (tall ? .9 : .84), sx0 = tw / A.w, sy = Math.min(sx0 * (tall ? 2.5 : 1.15), h * (tall ? .2 : .255) / A.h), sx = Math.min(sx0, sy * 1.45), top = m + h * (tall ? .05 : .042), base = top + sy * A.h
  const yT = top + sy * 75 + h * .032, yS = base + h * .028, yG = h * .742, cx = w / 2, mh = yG - yT
  // red sky between two black masses, its upper edge follows the arch of the letters
  ctx.fillStyle = RED; const edge = []; for (let i = 0; i <= 10; i++) { const k = i / 5 - 1, kk = k * w / 2 / (A.w * sx / 2); edge.push([cx + k * w / 2, Math.min(yT + (yS - yT) * kk * kk, yS + h * .03) + (hash(i + 3) - .5) * h * .008]) }
  const sky = () => { ctx.beginPath(); edge.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.lineTo(w, yG + 10); ctx.lineTo(0, yG + 10); ctx.closePath() }
  sky(); ctx.fill()
  const mR = Math.min(mh * .45, w * .42), my = yT + mh * .47; ctx.save(); sky(); ctx.clip()
  ctx.fillStyle = INK; const nr = 30, far = Math.hypot(w, h) * .6; for (let i = 0; i < nr; i++) { const a = (i + hash(i) * .4) / nr * TAU + Math.sin(q * .16) * .03; ray(ctx, cx, my, a, mR * 1.12, far, 1.2, far * (.03 + .045 * hash(i + 50))) }
  ctx.fillStyle = BONE; disc(ctx, cx, my, mR, 44, rnd(6), .014); ctx.restore()
  // the hand rises from behind the town, right up under the letters
  const ts = Math.max(mh * .00068, w / 6400), roof = 300 * ts, R = handShadow('open'), hs = Math.min((mh * .955 - roof * .62) / 113, w * .8 / (R ? R.w : 78)), sway = Math.sin(q * .6) * .014
  const wy = Math.min(yT + mh * .035 + hs * 100, yG - roof * .62 - hs * 8); ctx.fillStyle = INK; ctx.save(); ctx.translate(cx, wy + hs * 60); ctx.rotate(sway); ctx.translate(0, -hs * 60); ctx.scale(hs, hs); ctx.fill(R ? R.path : HANDLONG); ctx.restore(); if (small && R) { ctx.save(); ctx.translate(cx - mR * .66, yG - roof * .5 - hs * 6); ctx.rotate(-.1); ctx.scale(hs * .36, hs * .36); ctx.fill(R.path); ctx.restore() } ctx.fillRect(0, yG - 62 * ts, w, 80 * ts)
  // the town, far too small, and one girl on a roof who looks up
  const tw1 = 1868 * ts, n = Math.ceil(w / 2 / tw1 + .5); for (let i = -n; i <= n; i++) { ctx.save(); ctx.translate(cx + i * tw1, yG); ctx.scale(i % 2 ? -ts : ts, ts); town(ctx, BONE, INK); ctx.restore() }
  if (!small) { ctx.save(); ctx.translate(cx - 196 * ts, yG - 150 * ts); ctx.scale(ts * 2.3, ts * 2.3); ctx.fillStyle = INK; ctx.fill(GIRL); ctx.restore() }   // once she is saved she sits in row A and not on this roof
  ctx.fillStyle = INK; ctx.fillRect(0, yG - .5, w, h - yG + 1)
  ctx.save(); ctx.translate(cx - A.w * sx / 2, top); ctx.scale(sx, sy); ctx.fillStyle = BONE; ctx.fill(A.P); ctx.restore()
  const ls = Math.min(h * .03, iw * .9 / (measure('A film that can see your hand', 100, { track: .1 }) / 100)); text(ctx, 'A film that can see your hand', w / 2, h * .796, ls, { align: 'center', color: BONE, track: .1, seed: 2 })
  ctx.fillStyle = ctx.createPattern(paper(), 'repeat'); ctx.fillRect(0, 0, w, h); ctx.restore()
}

// ---------------------------------------------------------------- the poster after the end
// How two real hands make a bird, a rabbit and a wolf, seen by the person who does it. Cut from the bones of hand.js, so every finger bends where a finger bends.
// a = the hand behind, b = the hand in front, then the piece: 1 to 4 = index to little finger, t thumb, p palm and forearm, c cuff, * the sleeve that runs out of the picture.
const HOW = {
  bird: { box: [-284,-233,284,279], p: 'a1-198,-229 -204,-224 -206,-214 -185,-185 -113,-106 -103,-103 -93,-104 -83,-116 -82,-126 -86,-134 -163,-209 -188,-228|a2-256,-199 -263,-191 -263,-181 -236,-155 -138,-80 -128,-77 -118,-80 -108,-94 -109,-104 -114,-111 -216,-182|a3-276,-136 -284,-128 -282,-118 -251,-96 -148,-45 -131,-46 -123,-53 -121,-60 -123,-70 -129,-78 -236,-125|a4-254,-60 -263,-51 -261,-44 -257,-40 -199,-21 -144,-9 -132,-11 -126,-19 -124,-26 -127,-34 -134,-41 -192,-53|ap-105,-141 -115,-136 -125,-121 -140,-113 -147,-103 -159,-63 -155,-43 -158,-26 -155,-17 -118,6 -30,42 69,224 80,234 95,242 110,244 125,243 145,233 160,214 165,194 162,172 41,-26 -7,-66 -8,-74 6,-86 5,-96 -3,-101 -28,-96 -43,-99 -90,-138|at28,-191 -4,-168 -10,-158 -23,-108 -36,-36 -32,-21 -20,-10 -7,-8 3,-11 11,-18 15,-28 17,-91 23,-136 44,-178 41,-188|ac58,220 95,279 200,210 160,152|a*61,255 443,1031 672,899 193,179|b1190,-233 135,-188 86,-138 82,-128 84,-118 90,-110 98,-107 108,-108 115,-113 187,-190 206,-220 202,-230|b2249,-203 180,-163 114,-115 108,-105 109,-95 114,-87 124,-82 139,-85 201,-131 261,-183 263,-195 259,-201|b3269,-140 197,-113 129,-82 123,-74 121,-64 125,-54 134,-48 147,-49 212,-80 279,-118 284,-124 284,-132 279,-138|b4245,-63 193,-57 133,-44 125,-35 125,-25 132,-15 143,-13 200,-25 258,-44 262,-50 262,-58 255,-63|bp96,-145 46,-104 33,-101 6,-105 -2,-102 -5,-92 9,-77 7,-70 -41,-30 -158,160 -165,185 -159,211 -142,231 -117,240 -89,236 -67,218 31,37 118,1 150,-15 156,-21 158,-30 155,-45 159,-70 150,-90 146,-110 139,-117 125,-125 113,-142|bt-6,-218 -15,-210 -20,-165 -16,-122 -16,-35 -12,-25 -4,-16 16,-13 30,-22 36,-40 10,-207 6,-215|bc-160,148 -200,206 -95,275 -58,216|b*-193,175 -672,895 -443,1027 -61,251' },
  wolf: { box: [-331,-204,296,186], p: 'ap-12,-92 -44,-72 -62,-67 -77,-68 -127,-83 -137,-82 -145,-76 -151,-51 -161,-38 -163,-28 -157,14 -143,32 -137,51 -127,58 -89,59 8,52 139,124 196,154 216,156 233,152 253,137 263,117 264,94 255,72 236,54 36,-41 -12,-51 -16,-56 -15,-61 -1,-73 2,-81 -1,-88|a4-128,25 -183,37 -240,55 -246,63 -245,70 -238,75 -228,75 -175,69 -115,56 -108,48 -107,35 -115,26|a3-288,-30 -297,-20 -295,-12 -288,-7 -211,13 -141,26 -131,25 -122,18 -119,5 -124,-5 -133,-11 -206,-23|a2-300,-52 -308,-49 -311,-40 -309,-32 -303,-28 -223,-16 -138,-10 -127,-17 -123,-30 -128,-42 -138,-48 -220,-54|a1-135,-82 -150,-76 -158,-69 -159,-56 -153,-46 -143,-42 -93,-46 -66,-51 -63,-61 -67,-69 -113,-76|at-28,-204 -35,-198 -37,-191 -36,-148 -30,-106 -35,-21 -31,-11 -23,-2 -13,1 -1,0 11,-8 17,-21 12,-98 2,-153 -12,-196 -18,-203|ac182,156 245,186 296,71 231,44|a*204,184 932,622 1053,388 273,49|bp-49,-93 -72,-76 -87,-72 -147,-87 -157,-86 -165,-80 -171,-57 -181,-42 -183,-32 -177,10 -163,28 -156,48 -147,54 -109,55 -12,48 124,123 178,151 198,152 216,147 233,132 244,110 244,88 234,65 216,50 16,-45 -39,-57 -44,-65 -36,-85 -39,-90|b4-148,21 -203,33 -260,51 -266,59 -265,66 -258,71 -248,71 -195,65 -135,52 -128,44 -127,31 -135,22|b3-308,-34 -317,-24 -315,-16 -308,-11 -231,9 -161,22 -151,21 -142,14 -139,1 -144,-9 -153,-15 -226,-27|b2-320,-56 -328,-53 -331,-44 -329,-36 -323,-32 -243,-20 -158,-14 -147,-21 -143,-34 -148,-46 -158,-52 -240,-58|b1-155,-86 -170,-80 -178,-73 -179,-60 -173,-50 -163,-46 -113,-50 -86,-55 -83,-65 -87,-73 -133,-80|bt-102,-193 -109,-188 -110,-178 -75,-100 -53,-18 -47,-9 -37,-3 -27,-2 -17,-5 -5,-18 -4,-33 -31,-103 -60,-156 -89,-190|bc162,152 225,182 276,67 211,40|b*184,180 912,618 1033,384 253,45' },
  rabbit: { box: [-142,-335,327,329], p: 'a1-57,-306 -64,-300 -65,-290 -37,-235 -17,-155 -5,-143 10,-144 19,-150 22,-163 3,-238 -20,-277 -45,-303|a257,-335 47,-327 31,-257 -3,-172 0,-154 14,-146 24,-148 34,-157 64,-234 73,-284 73,-322 68,-332|ap1,-186 -12,-178 -18,-168 -24,-109 -45,-88 -44,-80 -29,-71 -26,-63 -37,0 6,226 13,240 26,252 41,259 58,261 81,256 98,242 108,222 110,200 38,-5 37,-35 45,-130 41,-165 36,-176 26,-184 16,-188|a4-33,-164 -57,-128 -47,-91 -38,-83 -28,-88 -29,-118 -21,-131 25,-117 37,-123 39,-136 30,-148 -20,-165|a3-50,-185 -58,-179 -80,-139 -82,-127 -66,-89 -60,-86 -53,-86 -46,-97 -50,-127 -39,-144 -33,-148 25,-135 37,-142 41,-157 36,-167 27,-172|at-133,-150 -142,-140 -138,-129 -61,-86 -54,-77 -28,-17 -13,-8 4,-10 16,-22 18,-40 -26,-114 -83,-141|ac-4,215 8,284 131,258 115,190|a*-9,257 148,1045 403,976 138,217|bt75,46 65,52 58,62 42,137 7,217 8,224 15,231 23,231 30,226 57,192 82,144 106,77 106,64 100,54 90,47|b1-41,74 -104,107 -111,114 -130,154 -129,190 -121,197 -110,194 -99,159 -85,139 -26,108 -20,102 -18,92 -21,82 -29,75|b2-52,79 -64,87 -113,154 -113,207 -94,242 -87,247 -80,247 -73,242 -71,234 -80,199 -77,167 -29,102 -29,92 -34,84|bp103,25 63,44 -49,73 -65,86 -69,96 -68,106 -57,122 -27,132 38,123 68,133 77,128 83,111 93,111 103,121 161,218 198,277 216,289 236,293 261,287 281,271 290,248 288,223 278,204 136,36 123,27|b3-48,87 -58,94 -61,107 -49,179 -43,189 -28,194 20,182 27,176 32,163 44,137 41,127 35,123 27,123 5,151 -15,154 -24,97 -33,88|b4-28,96 -37,101 -41,111 -36,171 -32,181 -18,187 17,180 25,176 31,161 43,139 40,129 35,126 27,127 7,151 -3,152 -8,106 -15,98|bc187,273 229,329 327,250 281,197|b*193,308 624,1010 839,856 317,220' },
}
let howP = null
const howTo = () => howP ||= Object.fromEntries(Object.entries(HOW).map(([n, { box, p }]) => { const dark = new Path2D(), L = p.split('|').map(s => { const q = pts(s.slice(2)), path = new Path2D(); add(path, q); add(dark, q); return { far: s[0] === 'a', kind: s[1], path } }); return [n, { box, L: L.filter(l => l.kind !== '*'), dark }] }))
/** Two real hands in front of a lamp: 'bird', 'rabbit' or 'wolf'. x, y = the middle, s = scale (about 570 units wide). dark = only their shadow, sleeves included. */
export function drawHow(g, name, x, y, s, { dark = false, near = BONE, far = '#a9c4c6', line = INK } = {}) {
  const A = howTo()[name], b = A.box; g.save(); g.translate(x, y); g.scale(s, s); g.translate(-(b[0] + b[2]) / 2, -(b[1] + b[3]) / 2); g.lineJoin = 'round'
  if (dark) { g.fillStyle = typeof dark === 'string' ? dark : INK; g.fill(A.dark) } else for (const l of A.L) { g.strokeStyle = line; g.lineWidth = Math.max(7, 2.2 / s); g.stroke(l.path); g.fillStyle = l.far ? far : near; g.fill(l.path) }
  g.restore()
}
// any lamp will do: a candle, a torch, a bulb. The light leaves at 0,0 and goes to the right, up = it goes up
const LAMP = {
  bird(g) { poly(g, [[-5, 13], [5, 12], [6, 40], [-6, 41]]); poly(g, [[-17, 40], [17, 39], [12, 46], [-12, 47]]); poly(g, [[0, -14], [5, -3], [5, 4], [0, 9], [-5, 4], [-4, -4]]) },
  rabbit(g, up) { g.save(); if (up) g.rotate(-Math.PI / 2); poly(g, [[-1, -13], [-1, 13], [-13, 8], [-46, 7], [-46, -7], [-13, -8]]); poly(g, [[2, -12], [6, -7], [6, 7], [2, 12]]); g.fillStyle = INK; poly(g, [[-31, -3], [-22, -3], [-22, 2], [-31, 2]]); g.restore() },
  wolf(g, up) { disc(g, 0, 0, 12, 14, rnd(3), .05); const k = up ? 1 : -1; poly(g, [[-6, k * 11], [6, k * 11], [5, k * 22], [-5, k * 22]]); strip(g, 0, k * 21, up ? 14 : 3, k * 46, 2.4, 2, rnd(5)); g.fillStyle = INK; poly(g, [[-4, 5], [-2, -4], [0, 2], [2, -4], [4, 5], [2.4, 5], [1.6, 0], [0, 5], [-1.6, 0], [-2.4, 5]]) },
}
const HINT = { bird: 'hook your thumbs, then fly', rabbit: 'the thumb holds two fingers', wolf: 'the little fingers bite' }
function tile(g, n, x0, y0, w, h, up) {
  const b = HOW[n].box, bw = b[2] - b[0], bh = b[3] - b[1], z = up ? clamp(w * .1, 11.5, 19) : clamp(h * .118, 13, 26), R = up ? Math.min(w * .37, h * .17) : Math.min(h * .39, w * .16), s = up ? Math.min(w / bw, h * .39 / bh) : Math.min(h / bh, w * .47 / bw), k = up ? Math.min(1.3, w / 135) : h / 118
  const D = up ? [x0 + w / 2, y0 + R] : [x0 + w * .81, y0 + R], L = up ? [x0 + w / 2, y0 + h - z * 2.7 - 42 * k] : [x0 + w * (n === 'rabbit' ? .1 : .05), y0 + h * .46], A = up ? [x0 + w / 2, D[1] + R + h * .014 + s * bh / 2] : [x0 + w * (n === 'bird' ? .36 : .385), y0 + h * .5]
  g.save(); g.globalAlpha *= .13; g.fillStyle = BONE; poly(g, up ? [L, [D[0] - R, D[1]], [D[0] + R, D[1]]] : [L, [D[0], D[1] - R], [D[0], D[1] + R]]); g.restore()
  g.fillStyle = BONE; disc(g, D[0], D[1], R, 30, rnd(9), .02); g.save(); g.beginPath(); g.arc(D[0], D[1], R * .985, 0, TAU); g.clip(); drawHow(g, n, D[0], D[1] + (n === 'rabbit' ? R * .14 : n === 'bird' ? R * .12 : 0), R * 1.72 / Math.max(bw, bh * .92), { dark: true }); g.restore()
  g.save(); g.translate(L[0], L[1]); g.scale(k, k); g.fillStyle = BONE; for (let i = 0; i < 7; i++) { const a = (up ? -Math.PI / 2 : 0) + (i - 3) * .42; ray(g, 0, 0, a, 19, 27 + (i % 2) * 6, 1.6, .5) } LAMP[n](g, up); g.restore()
  drawHow(g, n, A[0], A[1], s); const o = { font: 'hand', align: 'center', color: BONE, seed: 3 }
  if (up) wrap(HINT[n], z, w, o).forEach((l, i) => text(g, l, x0 + w / 2, y0 + h - z * 1.4 + i * z * 1.4, z, o)); else if (h > 92) text(g, HINT[n], D[0], D[1] + R + z * 1.9, z, o)   // on a phone the drawing has to do
}
const WATCH = [['cat', -.05, 1], ['lamplighter', -.36, 1], ['widow', -.24, 1], ['fiddler', -.155, 1], ['baker', .09, 1], ['mayor', .19, 1], ['constable', .29, -1], ['professor', .385, 1]]
function paintAfter(ctx, w, h) {
  const r = rnd(8), tall = h > w * 1.05, m = Math.min(w, h) * .022, iw = w - m * 2, cx = w / 2, SKY = '#a9c4c6'
  ctx.save(); ctx.fillStyle = BONE; ctx.fillRect(0, 0, w, h); ctx.fillStyle = SKY; poly(ctx, [[m, m * 1.15], [w * .6, m * .92], [w - m * 1.15, m], [w - m * .95, h * .55], [w - m, h - m * 1.1], [w * .4, h - m * .95], [m * 1.1, h - m], [m * .92, h * .4]]); ctx.clip()
  const A = arch(), sx0 = iw * (tall ? .9 : .84) / A.w, sy = Math.min(sx0 * (tall ? 2 : 1.05), h * (tall ? .16 : .235) / A.h), sx = Math.min(sx0, sy * 1.5), top = m + h * (tall ? .04 : .036)
  const yW = h * (tall ? .478 : .604), yB = yW - h * (tall ? .056 : .088), line = tall ? 'This film has been shown.\nAny lamp will do.' : 'This film has been shown. Any lamp will do.', ls = Math.min(h * (tall ? .024 : .031), iw * .86 / (measure(line, 100, { track: .06 }) / 100)), yL = top + sy * (tall ? 116 : 84) + ls * (tall ? 1.35 : 1.8), yE = yL + ls * (tall ? 1.5 : 0)
  // morning: the lamp of the first poster is a sun now, and the river runs under it
  const free = yB - yE - ls * .7, R = Math.min(free * .8, w * .25), sunY = yB - R * .1; ctx.fillStyle = BONE; for (let i = 0; i < 26; i++) { const a = -Math.PI + (i + .5) / 26 * Math.PI, up = (free - R * .1) / Math.max(.05, -Math.sin(a)); ray(ctx, cx, sunY, a, R * 1.12, Math.max(R * 1.13, Math.min(up, R * (1.5 + .7 * hash(i + 4)) + w * .02)), 1.2, R * .036) } disc(ctx, cx, sunY, R, 44, rnd(6), .014)
  const gap = Math.min(w * (tall ? .62 : .36), h * .72), xa = cx - gap / 2, xb = cx + gap / 2, ts = tall ? Math.max(h * .00021, w / 3200) : Math.max(h * .00029, w / 7600), dk = (yW - yB) * .2
  ctx.fillStyle = INK; for (const [x, y, k, o] of [[0, 0, -1, 0], [0, 0, 1, 0]]) { const e = k < 0 ? xa : xb, far = k < 0 ? -20 : w + 20; poly(ctx, [[far, yB - 1], [e, yB - 1], [e + k * -gap * .02, yB + (yW - yB) * .4], [e + k * gap * .015, yB + (yW - yB) * .7], [e - k * gap * .05, yW + 4], [far, yW + 4]]) }
  for (const k of [-1, 1]) { const e = k < 0 ? xa : xb; for (let i = 0, x = e + k * 975 * ts; i < 4 && (k < 0 ? x > -960 * ts : x < w + 960 * ts); i++, x += k * 1868 * ts) { ctx.save(); ctx.translate(x, yB); ctx.scale(k * ts, ts); town(ctx, SKY, INK); ctx.restore() } } ctx.fillStyle = INK; ctx.fillRect(0, yB - 1, xa, dk + 32 * ts); ctx.fillRect(xb, yB - 1, w - xb, dk + 32 * ts)
  // light on the water
  ctx.fillStyle = BONE; for (let i = 0; i < 15; i++) { const u = (i + .5) / 15, y = lerp(yB + (yW - yB) * .5, yW - 3, u), l = R * (.25 + .8 * hash(i + 2)), x = cx + (hash(i + 31) - .5) * R * .9; strip(ctx, x - l, y, x + l, y + 1, 1, 1.6 + u * 1.8, r) }
  // the bridge is whole
  const hump = dk * 1.1, n = 3, B = new Path2D(), deck = x => yB - hump * Math.cos((x - cx) / gap * Math.PI) - dk * .1; for (let i = 0; i <= 12; i++) { const x = lerp(xa - gap * .03, xb + gap * .03, i / 12); B[i ? 'lineTo' : 'moveTo'](x, deck(clamp(x, xa, xb))) } B.lineTo(xb + gap * .03, yW + 6); B.lineTo(xa - gap * .03, yW + 6); B.closePath()
  for (let i = 0; i < n; i++) { const a = lerp(xa, xb, (i + .11) / n), b = lerp(xa, xb, (i + .89) / n), q = (a + b) / 2, y1 = yW + 9, y0 = deck(q) + dk * 1.05, k = 7; B.moveTo(a, y1); for (let j = 0; j <= k; j++) { const u = Math.PI - j / k * Math.PI; B.lineTo(q + Math.cos(u) * (b - a) / 2, y0 + (yW - y0) * .78 - Math.sin(u) * (yW - y0) * .78) } B.lineTo(b, y1); B.closePath() }
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, yW); ctx.clip(); ctx.fill(B, 'evenodd'); ctx.fillStyle = INK; ctx.fill(B, 'evenodd'); ctx.restore()
  // eight people look after a kite that nobody holds. Painted five times: they are too small for the cuts of light inside them
  const kx = cx + (tall ? w * .27 : w * .235), ky = lerp(yE, yB, tall ? .26 : .27), ks = Math.min(h * .00085, w * .0011) * (tall ? 1.05 : 1), ps = dk * 2.5 / 190
  for (const [id, u, f] of WATCH) try { let p = pups.get('poster ' + id); if (!p) { p = new PUP.Puppet(id, 7); p.hold = null; p.mode = 'lookup'; for (let i = 0; i < 20; i++) p.update(1 / 18); pups.set('poster ' + id, p) } p.facing = f; const x = cx + u * gap, e = h * (tall ? .0007 : .0011); for (const [dx, dy] of [[0, 0], [e, 0], [-e, 0], [0, -e], [e * .7, e * .7]]) p.draw(ctx, x + dx, deck(x) + 1 + dy, ps * (id === 'cat' ? 1.5 : 1), { ink: INK }) } catch (e) { console.warn('titles: poster', e) }
  ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, h * .0016); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(kx - 9 * ks, ky + 40 * ks); ctx.bezierCurveTo(kx + 24 * ks, ky + 66 * ks, kx + 44 * ks, ky + 58 * ks, kx + 66 * ks, ky + 82 * ks); ctx.bezierCurveTo(kx + 84 * ks, ky + 104 * ks, kx + 108 * ks, ky + 84 * ks, kx + 96 * ks, ky + 68 * ks); ctx.stroke()   // the string goes with the wind, to nobody
  try { PUP.drawProp(ctx, 'kite', kx, ky, ks, { t: .4, rot: .32, ink: RED, light: SKY }) } catch (e) { console.warn('titles: kite', e) }
  ctx.fillStyle = INK; const E = [[0, yW]]; for (let i = 1; i < 16; i++) E.push([w * i / 16, yW + (hash(i + 70) - .5) * h * .006]); poly(ctx, [...E, [w, yW], [w, h], [0, h]])
  ctx.save(); ctx.translate(cx - A.w * sx / 2, top); ctx.scale(sx, sy); ctx.fillStyle = INK; ctx.fill(A.P); ctx.restore(); text(ctx, line, cx, yL, ls, { align: 'center', color: INK, track: .06, seed: 2 })
  // the rest of the poster is a lesson
  const N = ['bird', 'rabbit', 'wolf'], y0 = yW + h * (tall ? .024 : .024), y1 = h * (tall ? .806 : .808), full = Math.min(iw * .97, (y1 - y0) * (tall ? 9 : 10.4)), tw = full / 3; N.forEach((k, i) => tile(ctx, k, cx - full / 2 + i * tw + tw * .02, y0, tw * .96, y1 - y0, tall))
  ctx.fillStyle = ctx.createPattern(paper(), 'repeat'); ctx.fillRect(0, 0, w, h); ctx.restore()
}

// ---------------------------------------------------------------- the credits
const LEFT = [84, 764]
// how far an entry moves the list on, and the lines of a long right side
function creditStep(e, left) {
  if (e.gap) return { h: e.gap === true ? 60 : e.gap }; if (e.head !== undefined) return { h: 140 }; if (e.hand !== undefined) return { h: 110 }
  if (!left || e.right === undefined || e.left === undefined) return { h: 56 }; const free = LEFT[1] - LEFT[0] - measure(e.left, 27) - 70, R = measure(e.right, 27) > free ? wrap(e.right, 27, Math.max(free, 300)) : null; return { h: 56 + (R ? (R.length - 1) * 42 : 0), R }
}
/** Height of one entry in the list, for pictures that stand between the lines. */
export const creditHeight = (e, left = false) => creditStep(e, left).h
/** Rolling credits. scrollY 0 = the list waits just below the picture, scrollY = height + 900 = all gone. Returns the height of the list. opt.bg null keeps what is behind.
 *  opt.left = the lines keep to the left two thirds, so that a bird can fly beside them. Entries: {left, right}, {head}, {gap}, {hand: 'the end'} = small, in handwriting.
 *  e.sag = this line hangs through by so many pixels, deepest at e.sagX (somebody hangs on it). */
export function drawCredits(ctx, scrollY, entries, opt = {}) {
  const col = opt.color || '#fff', bg = opt.bg === undefined ? '#000' : opt.bg, [X0, X1] = opt.left ? LEFT : [210, 990], XM = (X0 + X1) / 2; if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, FW, FH) }
  let y = FH - scrollY; const y0 = y; ctx.save(); ctx.fillStyle = col
  entries.forEach((e, n) => { const i = n + (opt.seed || 0), S = creditStep(e, opt.left)
    if (e.gap) { y += S.h; return }
    if (e.head !== undefined) { y += 96; if (y > -40 && y < FH + 90) { const w = text(ctx, e.head, XM, y, 44, { align: 'center', color: col, track: .08, seed: i + 1 }), r = rnd(i + 2); ctx.fillStyle = col; strip(ctx, XM - w / 2 - 120, y - 21, XM - w / 2 - 28, y - 20, 1.5, 6, r); strip(ctx, XM + w / 2 + 120, y - 21, XM + w / 2 + 28, y - 20, 1.5, 6, r) } y += 44; return }
    if (e.hand !== undefined) { y += S.h; if (y > -60 && y < FH + 60) text(ctx, e.hand, XM, y - 24, e.size || 34, { align: 'center', color: col, font: 'hand', seed: i + 1 }); return }   // he has no capitals left
    y += 56; const yy = y; y += S.h - 56; if (y < -40 || yy > FH + 60) return
    if (e.sag) { hanging(ctx, e, i, yy, X0, X1, col); return }
    if (e.right === undefined || e.left === undefined) { text(ctx, e.left ?? e.right ?? '', XM, yy, 27, { align: 'center', color: col, seed: i + 1 }); return }
    const R = S.R || [e.right], a = X0 + text(ctx, e.left, X0, yy, 27, { color: col, seed: i + 1, wobble: .8 }) + 18, b = X1 - text(ctx, R[0], X1, yy, 27, { align: 'right', color: col, seed: i + 9, wobble: .8 }) - 14; for (let k = 1; k < R.length; k++) text(ctx, R[k], X1, yy + k * 42, 27, { align: 'right', color: col, seed: i + 9 + k, wobble: .8 })
    ctx.fillStyle = col; for (let x = X1 - Math.floor((X1 - a) / 17) * 17; x < b; x += 17) if (x >= a) { const s = 1.9 + hash(x + i * 7); ctx.beginPath(); ctx.moveTo(x - s, yy - 3); ctx.lineTo(x, yy - 3 - s * 1.1); ctx.lineTo(x + s, yy - 3.4); ctx.lineTo(x, yy - 3 + s); ctx.fill() }
  }); ctx.restore(); return y - y0 + 40
}

// one line that hangs through, because somebody sits on it: painted straight, then set down again in narrow strips
let sagC = null
function hanging(ctx, e, i, y, X0, X1, col) {
  const Z = 2, H = 80, c = sagC ||= document.createElement('canvas'); if (c.width !== FW * Z) { c.width = FW * Z; c.height = H * Z } const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.setTransform(Z, 0, 0, Z, 0, 0)
  drawCredits(g, FH, [{ ...e, sag: 0 }], { color: col, bg: null, left: X0 === LEFT[0], seed: i })
  const mx = clamp(e.sagX ?? (X0 + X1) / 2, X0 + 40, X1 - 40), f = x => { const u = x < mx ? (x - X0) / (mx - X0) : (X1 - x) / (X1 - mx), k = clamp(u); return e.sag * (.72 * k + .28 * (1 - (1 - k) * (1 - k))) }, w = 4
  for (let x = X0 - 20; x < X1 + 20; x += w) ctx.drawImage(c, x * Z, 0, w * Z, H * Z, x, y - 56 + f(x + w / 2), w + .4, H)
}
// ---------------------------------------------------------------- the row of figures, the lines of the house, the menu of the intermission
const LIT = '#efe6d2'
/** The little hands beside the picture, below it on a small phone. poses = the figures to show, pose = the one of the hand. Up to six stand where they always stood, more move closer together.
 *  Draws them and returns the places to press: [{id, x, y, w, h}]. */
export function drawIcons(g, W, H, { poses = FIGURES, pose = '', small = W < 760, hover = null, nums = !small, color = LIT } = {}) {
  const P = FIGURES.filter(p => poses.includes(p)), n = P.length, room = small ? W - 14 : H - 44, gap = n * ((small ? 44 : 46) + 8) > room ? 6 : 8, sz = Math.min(small ? 44 : 46, room / Math.max(1, n) - gap), x0 = small ? W / 2 - (n * (sz + gap)) / 2 : W - 22 - sz, y0 = small ? H - sz - 14 : H - 24 - n * (sz + gap)
  return P.map((p, i) => { const x = small ? x0 + i * (sz + gap) : x0, y = small ? y0 : y0 + i * (sz + gap), on = pose === p; g.save(); g.globalAlpha = on ? 1 : hover === p ? .85 : .5; drawPoseIcon(g, p, x + sz / 2, y + sz / 2, sz * .82, { color, active: on }); if (nums) text(g, String(FIGURES.indexOf(p) + 1), x - 12, y + sz * .66, 17, { align: 'center', color, seed: i }); g.restore(); return { id: p, x: x - gap / 2, y, w: sz + gap, h: sz + 4 } })
}
/** The line under the button of the poster. */
export const houseLine = W => W < 620 ? 'half an hour, with sound. The picture flickers.' : 'half an hour, with sound. The picture flickers. For the camera hand, leave a lamp on.'
/** The controls, for the foot of the intermission. */
export const helpLine = touch => touch ? 'Your finger is your hand. Hold on somebody to pinch. Two fingers apart: closer to the lamp. The small pictures change the figure.' : 'Mouse: your hand.  Hold: pinch.  Scroll, or W and S: distance to the lamp.  1 to 7: shadow figures.  F: other side.  M: sound.'
const NUM = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
// a film can seen from above. The ones after the fire have a singed rim
function can(g, x, y, r, n, on, hot, color, dark) {
  const q = rnd(n * 13 + 2); g.save(); g.translate(x, y); g.rotate((q() - .5) * .5); g.strokeStyle = g.fillStyle = color
  if (on || hot) { disc(g, 0, 0, r, 20, q, .05) } else { g.lineWidth = Math.max(1.2, r * .11); g.beginPath(); for (let i = 0; i <= 20; i++) { const a = i / 20 * TAU, k = r * (1 + (hash(n * 21 + i % 20) - .5) * .05); g[i && !(n > 5 && hash(n * 7 + i) < .2) ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k) } g.stroke() }
  g.restore(); const z = r * (n > 9 ? .78 : .95); text(g, String(n), x, y + z / 2, z, { align: 'center', color: on || hot ? dark : color, seed: n, track: n > 9 ? .02 : 0 })
}
/** The whole intermission. top = the last reel the player has reached (1..10), titles[r] = the names from script.js, now = the reel that is running, hover = the id under the pointer, eye = the line for the camera ('' = none).
 *  Five reels stand in one column, more in two. Returns the places to press: [{id, x, y, w, h}] with the ids go, reel:1 .. reel:10, sound, eye, leave. hits.glass = a free place for the looking glass {x, y, r}. */
export function drawIntermission(g, W, H, { top = 1, titles = {}, now = 0, hover = null, muted = false, eye = '', touch = false, help = helpLine(touch), color = LIT, veil = 'rgba(8,6,5,.88)' } = {}) {
  const hits = [], dark = '#0b0908', low = H < 480, slim = W < 620, two = top > 5, n = two ? 5 : top, s = clamp(Math.min(W / 22, H / (low ? 14 : 13.5)), 22, 54), x = W / 2; if (veil) { g.fillStyle = veil; g.fillRect(0, 0, W, H) }
  const button = (id, str, x, y, size, o = {}, hit = Math.max(44, size * 1.6)) => { const w = measure(str, size, o), on = hover === id; text(g, str, x, y, size, { align: 'center', color: on ? '#fff' : color, seed: 5, ...o }); if (on) { g.fillStyle = RED; g.fillRect(x - w / 2, y + size * .22, w, Math.max(2, size * .08)) } hits.push({ id, x: x - w / 2 - 16, y: y - size * .35 - hit / 2, w: w + 32, h: hit }) }
  const hs = clamp(W / 74, 15, 20), hl = wrap(help, hs, W * .92, { font: 'hand' }), foot = hl.length * hs * 1.5 + 22; hl.forEach((l, i) => text(g, l, x, H - 34 + (low ? 16 : 0) - (hl.length - 1 - i) * hs * 1.5, hs, { align: 'center', color, font: 'hand', seed: 2 }))
  // three things to switch: side by side where there is room
  const B = [['sound', muted ? 'SOUND IS OFF' : 'SOUND IS ON', {}], ...(eye ? [['eye', eye, { font: 'hand' }]] : []), ['leave', 'LEAVE THE CINEMA', {}]], bz = Math.max(15, s * .46), bw = B.map(b => measure(b[1], bz, b[2])), bt = bw.reduce((a, w) => a + w + 62, -62), flat = bt < W * .92, bh = flat ? bz * 2.4 : B.length * 44
  const head = s * (low ? 1.5 : 2.5), go = s * (low ? 1.55 : 1.9), row = clamp((H - foot - bh - head - go - (low ? 8 : 40)) / n, 34, slim ? 60 : 50), sum = head + go + n * row + bh; let y = Math.max(low ? 6 : 14, (H - foot - sum) * .45)
  text(g, 'INTERMISSION', x, y + head * (low ? .84 : .72), s * (low ? .95 : 1.25), { align: 'center', color, seed: 3 }); y += head; button('go', 'GO ON', x, y + go * (low ? .52 : .44), s * .74); y += go
  const cw = slim && two ? (W - 30) / 2 : two ? Math.min(W * .47, 590) : Math.min(W * .92, 640), r0 = Math.min(row * .4, slim ? 15 : 19), tx = r0 * 2 + (slim ? 8 : 14), tw = cw - tx - (slim ? 0 : 10), o = { track: .03 }, all = Array.from({ length: top }, (_, i) => String(titles[i + 1] || 'Reel ' + NUM[i + 1]))
  let z = slim ? 11.5 : clamp(W / 66, 12, 20); if (!slim) while (z > 12 && all.some(t => measure(t, z, o) > tw)) z -= .5
  const wide = i => Math.max(...wrap(all[i], z, tw, o).map(l => measure(l, z, o))), W1 = tx + Math.max(...all.slice(0, 5).map((_, i) => wide(i))), W2 = two ? tx + Math.max(...all.slice(5).map((_, i) => wide(i + 5))) : 0, gap = !two ? 0 : slim ? 10 : clamp(W * .06, 34, 80), L = x - (W1 + W2 + gap) / 2
  all.forEach((t, i) => { const k = i + 1, col = i / 5 | 0, X = Math.max(10, L) + col * (W1 + gap), Y = y + (i % 5 + .5) * row, on = k === now, hot = hover === 'reel:' + k, ls = wrap(t, z, tw, o); can(g, X + r0, Y, r0, k, on, hot, hot ? '#fff' : color, dark)
    ls.forEach((l, q) => { const by = Y + z / 2 + (q - (ls.length - 1) / 2) * z * 1.42; text(g, l, X + tx, by, z, { ...o, color: hot ? '#fff' : color, seed: k + q, alpha: on || hot ? 1 : .86 }) }); if (hot) { g.fillStyle = RED; g.fillRect(X + tx, Y + z / 2 + (ls.length - 1) / 2 * z * 1.42 + z * .42, wide(i), 2) }
    hits.push({ id: 'reel:' + k, x: X - 6, y: Y - row / 2, w: (col ? W2 : W1) + 12, h: row }) }); y += n * row
  if (flat) { let bx = x - bt / 2; B.forEach((b, i) => { button(b[0], b[1], bx + bw[i] / 2, y + bh * .78, bz, b[2]); bx += bw[i] + 62 }) } else B.forEach((b, i) => button(b[0], b[1], x, y + i * 44 + 30, bz, b[2], 44))
  hits.glass = slim ? { x: 46, y: Math.max(64, H * .1), r: 30 } : { x: Math.max(74, W * .1), y: Math.max(74, H * .16), r: clamp(Math.min(W, H) * .075, 34, 58) }; return hits
}

// trace the other shadows while nobody is waiting (about 30 to 100 ms each)
if (typeof requestIdleCallback === 'function') { const todo = [...FIGURES], next = () => { const p = todo.shift(); if (p) { handShadow(p); requestIdleCallback(next, { timeout: 4000 }) } }; requestIdleCallback(next, { timeout: 4000 }) }
