// Shared numbers and small maths. Film space is 1200 x 900, y points down.
export const FW = 1200, FH = 900, FILM_FPS = 18, GROUND = 760, TAU = Math.PI * 2
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x
export const lerp = (a, b, t) => a + (b - a) * t
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a || 1e-9)); return t * t * (3 - 2 * t) }
export const hash = n => { let x = (n | 0) ^ 0x9e3779b9; x = Math.imul(x ^ (x >>> 16), 0x85ebca6b); x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35); return ((x ^ (x >>> 16)) >>> 0) / 4294967296 }
export const rnd = seed => { let a = (seed * 2654435761) >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt))
