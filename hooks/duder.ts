// ------------------------------------------------------------------ the duder
// The Claude crab as a cowboy, COPIED PIXEL FOR PIXEL from the Claude Code ad ("Here for the flaky test") the owner
// photographed on Dec 2 2026: the art was resampled from the screenshot on its own 8-pixel grid (34 x 31 art pixels:
// hat, lasso, the tilted crab with one arm up holding the rope) and its colours read off the image. Nothing is
// redrawn. (0.17.0 was my own drawing of him; the owner asked for the original instead.)
//
// It is shown in sextants (2x3 pixels a character) with a row of padding above, which is the alignment where the
// art needs a third colour in only ONE character: where the rope meets the tip of the hat's brim (brim, rope and
// background in one 2x3 block). There the two brim pixels are given the rope's colour: 2 pixels of 1,054 differ from
// the ad. Every other character holds two colours at most (duderBleed; tests/duder.test.tsx holds it at zero and
// checks the art against the copy below).
//
// Two looks (`s`): **duder**, the ad's art; **crab**, the same crab with the hat and lasso taken off (the top of
// his head, which the hat hid in the ad, is filled in). Only the eyes move: they are 2x2 pixels, and each mood shows
// a part of them (or hearts), which never adds a colour to a character.
//
// Letters: O crab, E eyes, R heart eyes, H hat, B the hat's dark band, L the lasso.
import type { Face, Mood } from '../types'
import { toSextants, type Cell } from './cells'

export const DUDER_LOOKS = ['duder', 'crab'] as const
export type DuderLook = (typeof DUDER_LOOKS)[number]

// the ad's art, exactly as resampled (34 x 31)
export const DUDER_AD_ART = [
  '......................LLLLLLLL....',
  '.....................L........LLL.',
  '....................L........L...L',
  '....................L........L...L',
  '....................L.......L....L',
  '....................L.......L....L',
  '.............HHH.....L.....L....L.',
  '........HHH.HHHHH.....L....LLLLL..',
  '.......HHHHHHHHHH......LLLLL......',
  '.......HHHHHHHHHHH........L.......',
  '......HHHHHHHHHHHH........L.......',
  '......HHHHHHHHHHHB..HHH..L........',
  '.HHH..BHHHHHBBBBBBHHHHHH.L........',
  'HHHHHHBBBBBBBBBBBHHHHHHHL.........',
  'HHHHHHHBBBBBHHHHHHHHHHHHL.........',
  'HHHHHHHHHHHHHHHHHHHHHH.L..........',
  '..HHHHHHHHHHHHHOOOOO...L..........',
  '....OOOOOOOOOOOOOEEOOOOO..........',
  '....OOOEEOOOOOOOOEEOOOOO..........',
  '....OOOEEOOOOOOOOOOOOOOO..........',
  'OOOOOOOOOOOOOOOOOOOOOOOO..........',
  'OOOOOOOOOOOOOOOOOOOO..............',
  'OOOOOOOOOOOOOOOOOOOO..............',
  'OOOOOOOOOOOOOOOOOOOO..............',
  '....OOOOOOOOOOOOOOOO..............',
  '....OOOOOOOOOOOOOOOO..............',
  '....OOOOOOOOOOOOOOOO..............',
  '....OO..OO....OO..OO..............',
  '....OO..OO....OO..OO..............',
  '....OO..OO....OO..OO..............',
  '....OO..OO....OO..OO..............',
]

const W = 34
const PAD_TOP = 1
export const DUDER_W = W
export const DUDER_H = 33 // 31 rows of art, one above (the alignment) and one below: 11 characters

// the one character that would need three colours: the brim's tip at art row 14, x 22-23, takes the rope's colour
const FIX: [number, number, string][] = [[22, 14, 'L'], [23, 14, 'L']]

// the eyes in the art: left at x 7-8, rows 18-19; right at x 17-18, rows 17-18 (he is tilted)
const EYE_AT: [number, number][] = [[7, 18], [17, 17]]
// which of an eye's 2x2 pixels show (top-left, top-right, bottom-left, bottom-right), and in which letter
const EYES: Record<string, string> = {
  idle: 'EEEE', left: 'EOEO', right: 'OEOE', up: 'EEOO', down: 'OOEE', shut: 'OOEE', wide: 'EOOO', heart: 'RRRR',
}

// per mood: the eyes, a frame (500ms) at a time
const MOODS: Record<Mood, string[]> = {
  idle: ['idle', 'idle', 'idle', 'idle', 'left', 'left', 'idle', 'idle', 'idle', 'right', 'right', 'idle',
    'idle', 'idle', 'idle', 'idle', 'idle', 'idle', 'wink', 'idle', 'idle', 'idle', 'idle', 'idle'],
  think: ['up', 'up', 'up', 'right', 'up', 'up'],
  read: ['down', 'down', 'left', 'down', 'down', 'right'],
  code: ['down'],
  test: ['left', 'right'],
  happy: ['up'],
  sad: ['down'],
  shock: ['wide'],
  sleep: ['shut'],
  love: ['heart'],
}

export const DUDER_PALETTE: Record<string, string> = {
  O: '#d87756', E: '#030002', R: '#ff4d6d', H: '#61380a', B: '#311801', L: '#bb863a',
}

// the duder's letters for a face: 34 x 33
export const duderGrid = (f: Face, look: DuderLook): string[][] => {
  const grid = Array.from({ length: DUDER_H }, () => Array<string>(W).fill('.'))
  DUDER_AD_ART.forEach((row, y) => [...row].forEach((c, x) => (grid[y + PAD_TOP]![x] = c)))
  for (const [x, y, c] of FIX) grid[y + PAD_TOP]![x] = c
  if (look === 'crab') {
    // hat and lasso off; the top of his head (art row 16, x 4-19), which the hat covered, filled in
    for (const row of grid) row.forEach((c, x) => (c === 'H' || c === 'B' || c === 'L') && (row[x] = '.'))
    for (let x = 4; x <= 19; x++) grid[16 + PAD_TOP]![x] = 'O'
  }
  const eyes = MOODS[f.mood]
  const isBlink = f.blink && f.mood !== 'sleep' && f.mood !== 'happy' && f.mood !== 'love'
  const name = isBlink ? 'shut' : (eyes[f.frame % eyes.length] ?? 'idle')
  EYE_AT.forEach(([x, y], i) => {
    // a wink shuts the left eye only
    const shape = EYES[name === 'wink' ? (i === 0 ? 'shut' : 'idle') : name] ?? EYES.idle!
    ;[...shape].forEach((c, k) => (grid[y + PAD_TOP + (k >> 1)]![x + (k % 2)] = c))
  })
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

// how many frames before every mood's cycle repeats
export const DUDER_CYCLE = 24

export const drawDuder = (f: Face, look: DuderLook): Cell[][] => {
  const px = duderPixels(f, look)
  return toSextants(W, DUDER_H, (x, y) => px[y]?.[x])
}
