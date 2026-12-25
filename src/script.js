// What everybody has to know about the script: the numbers of the reels, their titles, the clock on the wall.
// This file imports nothing but the language, so every reel can read it.
import { DE } from './lang.js'
export const LAST = 10, END = 11, LATE = 20                    // 1 to 5 the first half, 6 to 10 the second, then the end. The late show stands apart
export const WORD = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
export const TITLES = {
  1: 'IN WHICH NOTHING HAPPENS', 2: 'IN WHICH IT RAINS', 3: 'IN WHICH THE MAYOR TAKES MEASURES', 4: 'IN WHICH THE PROFESSOR LOOKS UP', 5: 'IN WHICH',
  6: 'THERE IS REEL SIX', 7: 'IN WHICH SOMEBODY HANGS UP PAPER', 8: 'IN WHICH WE SEE THE OTHER SIDE', 9: 'IN WHICH IT IS RUN BACKWARDS', 10: 'REEL FIVE, THE REST',
}
// the place of every reel is built while its first words are up
export const NEED = { 1: 'square', 2: 'river', 3: 'rampart', 4: 'roof', 6: 'white', 7: 'dark', 8: 'cutting', 9: 'lighttable', 10: 'spring' }

export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
export const LIFTED = {                                        // what they say when the ground goes away for the first time
  tilly: 'Higher.', baker: 'I can see my own roof from here. It needs work.', widow: 'At my age!',
  constable: 'You are under arrest. Put me down, and you are under arrest.', mayor: 'I demand to be put down with ceremony.', professor: 'Fascinating. It has fingerprints.',
  fiddler: 'Play something, they said. See the world, they said.', lamplighter: 'Sixty years I needed a ladder for this.', cat: '...',
}

const uhr = now => {                                           // halb zehn, Viertel vor sieben, acht Uhr
  const h = now.getHours(), q = Math.round(now.getMinutes() / 15), N = ['zwölf', 'eins', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf'], a = N[h % 12], b = N[(h + 1) % 12]
  return q === 1 ? 'Viertel nach ' + a : q === 2 ? 'halb ' + b : q === 3 ? 'Viertel vor ' + b : (q ? b : a).replace('eins', 'ein') + ' Uhr'
}
const about = now => {                                         // half past nine, a quarter to seven, eight o'clock
  const h = now.getHours(), q = Math.round(now.getMinutes() / 15), N = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'], H = N[(h + (q > 2 ? 1 : 0)) % 12]
  return q === 1 ? 'a quarter past ' + H : q === 2 ? 'half past ' + H : q === 3 ? 'a quarter to ' + H : H + ' o\u2019clock'
}
// what the clock says on your side of the light, seen from inside the film
export function roomTime(now = new Date()) {
  if (DE) { const h = now.getHours(), t = uhr(now), x = now.getMonth() * 100 + now.getDate(); return (x === 1124 ? `Heute ist Heiligabend, ungefähr ${t}.` : x === 1125 || x === 1126 ? `Es ist Weihnachten, ungefähr ${t}.` : x === 1131 || x === 1 ? `Bei euch wechselt das Jahr. Es ist ungefähr ${t}.` : `Bei euch ist es ungefähr ${t}.`) + ' ' + (h < 5 ? 'Da sollte jemand längst im Bett sein.' : h < 11 ? 'Ein Film am Morgen. Dieser Mensch gefällt mir.' : h < 18 ? 'Draußen ist es hell. Jemand hat sich für das Dunkel entschieden.' : 'Ein ganzer Abend, und jemand hat ihn uns geschenkt.') }
  const h = now.getHours(), t = about(now), mo = now.getMonth(), da = now.getDate(), day = mo === 11 && da === 24 ? 'It is Christmas Eve, about ' + t + '.' : mo === 11 && (da === 25 || da === 26) ? 'It is Christmas, about ' + t + '.' : mo === 11 && da === 31 || !mo && da === 1 ? 'The year is changing in there. It is about ' + t + '.' : 'It is about ' + t + ' in there.'
  return day + ' ' + (h < 5 ? 'Somebody should be asleep.' : h < 11 ? 'A film in the morning. I like this person.' : h < 18 ? 'Outside it is day. Somebody chose the dark.' : 'A whole evening, and somebody gave it to us.')
}
// the same clock at the very end, when the man upstairs looks at it
export const closingTime = (now = new Date()) => DE ? `${now.getMonth() === 11 && now.getDate() === 24 ? 'Heute ist Heiligabend, ungefähr' : 'Es ist ungefähr'} ${uhr(now)}. Wir schließen.` : (now.getMonth() === 11 && now.getDate() === 24 ? 'It is Christmas Eve, about ' : 'It is about ') + about(now) + '. We are closing.'
