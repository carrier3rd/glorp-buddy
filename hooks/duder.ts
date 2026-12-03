// ------------------------------------------------------------------ the duder
// The Claude crab (the orange pixel mascot: a wide block of a body, little arms, four legs, two square eyes) as a
// cowboy, the way a Claude Code ad drew him: a brown hat and a lasso held up and spinning. Two looks (`s`): **duder**
// (hat and lasso) and **crab** (just the crab). Drawn straight in sextant pixels like Holmes: 28x18 pixels (14x6
// characters) plus a spare character row for the hop on the breath beat and the hat popping up when he's shocked.
//
// Every feature owns whole 2x3 characters or shares one with a single other colour, so no character ever needs a
// third colour in any mood, frame or look (duderBleed counts them; tests/duder.test.tsx holds it at zero). The body
// is 16 pixels wide on even columns, the arms a character row, the legs a character row, each eye one character; the
// hat's band shares characters only with its crown and brim, and the lasso keeps right of the crown and the brim.
//
// Letters: O crab, E eyes, R heart eyes, H hat, B hat band, L rope, K book cover, F pages, I ink, S and C confetti,
// T thought dots.
import type { Face, Mood } from '../types'
import { toSextants, type Cell } from './cells'

export const DUDER_LOOKS = ['duder', 'crab'] as const
export type DuderLook = (typeof DUDER_LOOKS)[number]

const W = 28
const SPARE = 3
export const DUDER_W = W
export const DUDER_H = 18 + SPARE

const dots = (n: number) => '.'.repeat(n)
const HAT = [
  dots(10) + 'HH....HH' + dots(10), // the crown, dented on top
  dots(10) + 'HHHHHHHH' + dots(10),
  dots(10) + 'HHHHHHHH' + dots(10),
  dots(10) + 'BBBBBBBB' + dots(10), // the band
  dots(4) + 'H'.repeat(20) + dots(4), // the brim
  dots(4) + 'H'.repeat(20) + dots(4),
]
const TRUNK = dots(6) + 'O'.repeat(16) + dots(6)
const bodyRows = (armsUp: boolean): string[] => [
  ...Array(3).fill(dots(W)), // room for the hat's crown
  ...Array(3).fill(TRUNK), // the forehead (the hat's band and brim sit on it)
  ...Array(3).fill(armsUp ? dots(2) + 'O'.repeat(24) + dots(2) : TRUNK), // raised arms join the top of the body
  ...Array(3).fill(armsUp ? TRUNK : dots(2) + 'O'.repeat(24) + dots(2)), // the arms, out to the sides
  ...Array(3).fill(TRUNK),
  ...Array(3).fill(dots(6) + 'OO..OO....OO..OO' + dots(6)), // four legs, in two pairs
]
// raised arms: the claws stand up a character row above the shoulders (x 2-3 and 24-25)
const CLAWS = ['OO' + dots(20) + 'OO', 'OO' + dots(20) + 'OO', 'OO' + dots(20) + 'OO']

// the open book he holds in front while reading or writing (x 8-19, y 12-14): a blue cover (K) at the edges and
// spine, white pages (F), lines of ink (I). Every character of it holds only cover and page, or page and ink. While
// writing, the line fills in a pixel a frame, then a fresh page.
const BOOK = ['KFFFFKKFFFFK', 'KFIIFKKFIIFK', 'KFFFFKKFFFFK']
const INK = [2, 3, 8, 9]

// thinking: dots rising beside his head (left of the hat), one more each frame
const THOUGHT: [number, number][] = [[3, 5], [1, 3], [2, 1]]

// celebrating: confetti in the empty corners, two colours that never share a character
const CONFETTI: [number, number, string][][] = [
  [[1, 10, 'S'], [26, 11, 'C'], [3, 14, 'C'], [25, 13, 'S']],
  [[0, 12, 'C'], [27, 9, 'S'], [2, 10, 'S'], [26, 14, 'C']],
]

// the lasso: a loop held up beside the hat (x 18-27, the character row of the crown), the rope running down at x 24
// to his right arm. It spins by swapping between two places.
const LOOP = ['.LLLLLL.', 'L......L', '.LLLLLL.']
const ROPE_X = 24

// the eyes, one character each (2x3 pixels; left eye at x 10, right at x 16, both at y 6, just under the brim);
// '.' keeps the crab. Shapes that look somewhere are the same in both eyes; the others are mirrored for the right.
const EYES: Record<string, string[]> = {
  idle: ['EE', 'EE', '..'],
  left: ['E.', 'E.', '..'],
  right: ['.E', '.E', '..'],
  up: ['EE', '..', '..'],
  down: ['..', 'EE', 'EE'],
  shut: ['..', '..', 'EE'],
  happy: ['..', 'EE', '..'],
  sad: ['..', 'E.', '.E'],
  wide: ['..', 'E.', '..'],
  heart: ['RR', 'RR', '..'],
}
const MIRRORED = new Set(['sad', 'wide'])

// per mood: the eyes, a frame (500ms) at a time; the breath (a hop of a character row on a 1 after a 0); the lasso:
// 0 put away, 1 held still, 2 spinning, 4 spinning fast
const CALM = [0, 0, 0, 0, 0, 0, 1, 1]
const MOODS: Record<Mood, { eyes: string[]; breath: number[]; lasso: number }> = {
  idle: {
    eyes: ['idle', 'idle', 'idle', 'idle', 'left', 'left', 'idle', 'idle', 'idle', 'right', 'right', 'idle',
      'idle', 'idle', 'idle', 'idle', 'idle', 'idle', 'wink', 'idle', 'idle', 'idle', 'idle', 'idle'],
    breath: CALM,
    lasso: 2,
  },
  think: { eyes: ['up', 'up', 'up', 'right', 'up', 'up'], breath: CALM, lasso: 1 },
  read: { eyes: ['down', 'down', 'left', 'down', 'down', 'right'], breath: [1], lasso: 1 },
  code: { eyes: ['down'], breath: CALM, lasso: 4 },
  test: { eyes: ['left', 'right'], breath: [0], lasso: 1 },
  happy: { eyes: ['happy'], breath: [0, 0, 1, 0, 0, 0], lasso: 4 },
  sad: { eyes: ['sad'], breath: [1], lasso: 0 },
  shock: { eyes: ['wide'], breath: [0], lasso: 0 },
  sleep: { eyes: ['shut'], breath: [0, 0, 0, 1, 1, 1], lasso: 0 },
  love: { eyes: ['heart'], breath: [0, 0, 1, 0, 0, 0], lasso: 2 },
}

export const DUDER_PALETTE: Record<string, string> = {
  O: '#d97757', E: '#1f1a17', R: '#ff4d6d', H: '#7a4a24', B: '#3b2414', L: '#d4b483',
  K: '#4a6fa5', F: '#f4f1ea', I: '#d97757', S: '#f2c94c', C: '#2bb3a0', T: '#9a8f86',
}

// the duder's letters for a face: 28 x 21, the spare character row above him at rest and below him on a hop
export const duderGrid = (f: Face, look: DuderLook): string[][] => {
  const m = MOODS[f.mood]
  const isBlink = f.blink && f.mood !== 'sleep' && f.mood !== 'happy' && f.mood !== 'love'
  const eyeName = isBlink ? 'shut' : (m.eyes[f.frame % m.eyes.length] ?? 'idle')
  const n = m.breath.length
  const hop = !!m.breath[f.frame % n] && !m.breath[(f.frame + n - 1) % n]
  const top = hop ? 0 : SPARE
  const grid = Array.from({ length: DUDER_H }, () => Array<string>(W).fill('.'))
  const stamp = (rows: string[], x0: number, y0: number) =>
    rows.forEach((row, dy) =>
      [...row].forEach((c, dx) => {
        const line = grid[y0 + dy]
        if (line && c !== '.' && x0 + dx >= 0 && x0 + dx < W) line[x0 + dx] = c
      }),
    )
  const armsUp = f.mood === 'happy'
  stamp(bodyRows(armsUp), 0, top)
  const left = eyeName === 'wink' ? 'shut' : eyeName
  const right = eyeName === 'wink' ? 'idle' : eyeName
  stamp(EYES[left] ?? EYES.idle!, 10, top + 6)
  const r = EYES[right] ?? EYES.idle!
  stamp(MIRRORED.has(right) ? r.map(row => [...row].reverse().join('')) : r, 16, top + 6)
  if (f.mood === 'read' || f.mood === 'code') {
    const book = BOOK.map(row => [...row])
    if (f.mood === 'code') {
      const written = f.frame % (INK.length + 2)
      INK.forEach((x, i) => {
        if (i >= written) book[1]![x] = 'F'
      })
    }
    stamp(book.map(row => row.join('')), 8, top + 12)
  }
  if (f.mood === 'think') THOUGHT.slice(0, (f.frame % 4) + 1).forEach(([x, y]) => stamp(['T'], x, top + y))
  if (f.mood === 'happy') for (const [x, y, c] of CONFETTI[f.frame % 2]!) stamp([c], x, top + y)
  if (look === 'duder') {
    if (m.lasso) {
      const step = m.lasso === 1 ? 0 : Math.floor((f.frame * m.lasso) / 4) % 2
      stamp(LOOP, step ? 18 : 20, top)
      stamp(['L', 'L', 'L', 'L', 'L', 'L'], ROPE_X, top + 3)
    }
    if (armsUp) stamp(CLAWS, 2, top + 3)
    // the hat: popped up a character row when shocked, pulled down over his eyes asleep
    stamp(HAT, 0, top + (f.mood === 'shock' ? -3 : f.mood === 'sleep' ? 3 : 0))
  }
  if (look === 'crab' && armsUp) stamp(CLAWS, 2, top + 3)
  return grid
}

export const duderPixels = (f: Face, look: DuderLook): (string | undefined)[][] =>
  duderGrid(f, look).map(row => row.map(c => (c === '.' ? undefined : DUDER_PALETTE[c])))

// how many characters would need more than two colours (always 0; the tests check every mood, frame and look)
export const duderBleed = (f: Face, look: DuderLook): [number, number][] => {
  const px = duderPixels(f, look)
  const bad: [number, number][] = []
  for (let y = 0; y < DUDER_H; y += 3)
    for (let x = 0; x < W; x += 2) {
      const seen = new Set<string | undefined>()
      for (let k = 0; k < 6; k++) seen.add(px[y + (k >> 1)]?.[x + (k % 2)])
      if (seen.size > 2) bad.push([x / 2, y / 3])
    }
  return bad
}

// how many frames before every mood's cycle repeats (the eyes, the breath and the lasso)
export const DUDER_CYCLE = 48

export const drawDuder = (f: Face, look: DuderLook): Cell[][] => {
  const px = duderPixels(f, look)
  return toSextants(W, DUDER_H, (x, y) => px[y]?.[x])
}
