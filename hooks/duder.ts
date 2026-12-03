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
// his head, which the hat hid in the ad, is filled in). His eyes move (2x2 pixels; each mood shows a part of them,
// or hearts), the lasso spins, and each mood adds something around him (see "animation" below).
//
// Letters: O crab, E eyes, R hearts, H hat, B the hat's dark band, L the lasso, K F I the book, T thought bubble,
// S C P confetti (S also lightning and sparkles, C the HI bubble and the arrow), G cloud, U rain, X exclamation
// marks, cross and no-entry sign, Z the z's and the spiral, Q the tick. F is also the mug and the page, K the terminal.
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

// per mood: the eyes, a frame (500ms) at a time; the lasso: 0 held still, 1 spinning (a turn every 4s), 2 fast
const MOODS: Record<Mood, { eyes: string[]; lasso: number }> = {
  idle: {
    eyes: ['idle', 'idle', 'idle', 'idle', 'left', 'left', 'idle', 'idle', 'idle', 'right', 'right', 'idle',
      'idle', 'idle', 'idle', 'idle', 'idle', 'idle', 'wink', 'idle', 'idle', 'idle', 'idle', 'idle'],
    lasso: 1,
  },
  think: { eyes: ['up', 'up', 'up', 'right', 'up', 'up'], lasso: 0 },
  read: { eyes: ['down', 'down', 'left', 'down', 'down', 'right'], lasso: 0 },
  code: { eyes: ['down'], lasso: 2 },
  test: { eyes: ['left', 'right'], lasso: 0 },
  happy: { eyes: ['up'], lasso: 2 },
  sad: { eyes: ['down'], lasso: 0 },
  shock: { eyes: ['wide'], lasso: 0 },
  sleep: { eyes: ['shut'], lasso: 0 },
  love: { eyes: ['heart'], lasso: 1 },
}

// ---- animation (0.18.0). The ad's crab, hat and rope stay exactly as copied; what moves is drawn around them, in
// space the art leaves empty, or on whole characters of his body, so no character ever needs a third colour.
// Grid rows are art rows + 1 (the padding row).

// the lasso spinning: the ad's loop (art rows 0-8, x 20-33), then edge-on, then the ad's loop mirrored, then edge-on
// again. The rope below the loop (art rows 9-16) is the ad's and never moves.
const LOOP_ROWS = 9
const LOOP_X0 = 20
const EDGE_ON = [
  '..............',
  '..............',
  '..............',
  '...LLLLLLLL...',
  '.LL........LL.',
  '...LLLLLLLL...',
  '......L.......',
  '......L.......',
  '......L.......',
]

// reading and writing: an open book held in front of him (x 6-17, grid rows 24-26, whole characters of his body):
// a blue cover (K) at the edges and spine, white pages (F), lines of ink (I)
const BOOK = ['KFFFFKKFFFFK', 'KFIIFKKFIIFK', 'KFFFFKKFFFFK']
const INK = [2, 3, 8, 9]

// thinking: a thought bubble top left, dots appearing in it one by one
const BUBBLE = ['.TTTTTT.', 'T......T', 'T......T', 'T......T', '.TTTTTT.']
// tests running: a lightning bolt flickering between two places on his right
const BOLT = ['..SS', '.SS.', 'SSSS', '.SS.', 'SS..', 'S...']
// sad: a rain cloud top left, drops falling
const CLOUD = ['..GGGG...', '.GGGGGGG.', 'GGGGGGGGG']
// shocked: exclamation marks on his right
const BANG = ['XX', 'XX', 'XX', 'XX', '..', 'XX']
// asleep: a small z and a big Z top left
const Z_SMALL = ['ZZZ', '.Z.', 'ZZZ']
const Z_BIG = ['ZZZZZ', '...Z.', '..Z..', '.Z...', 'ZZZZZ']
// petted: hearts floating up
const HEART = ['R.R', 'RRR', '.R.']
// hello: a speech bubble with HI cut out of it, and its tail
const HI = ['.CCCCCCCCC.', 'CC.C.CC.CCC', 'CC...CC.CCC', 'CC.C.CC.CCC', '.CCCCCCCCC.', '.......CC..']
// waking up: a mug (steam is drawn above it)
const MUG = ['FFFF.', 'FFFFF', 'FFFF.', '.FF..']
// a shell command: a terminal window with a prompt and a cursor cut out of it
const TERMINAL = ['KKKKKKKK', 'K.KKKKKK', 'KK.KKKKK', 'K.KK..KK', 'KKKKKKKK']
// searching: a magnifying glass
const GLASS = ['.TTT..', 'T...T.', 'T...T.', 'T...T.', '.TTT..', '....TT', '.....T']
// an agent: a little crab, eyes cut out
const MINI = ['.OOOO.', 'O.OO.O', 'OOOOOO', '.O..O.']
// tests pass: a tick
const TICK = ['......Q', '.....QQ', 'Q...QQ.', 'QQ.QQ..', '.QQQ...']
// tests fail: a cross
const CROSS = ['X...X', '.X.X.', '..X..', '.X.X.', 'X...X']
// an error: a spiral
const SPIRAL = ['.ZZZZZ.', 'Z.....Z', 'Z.ZZZ.Z', 'Z.Z.Z.Z', 'Z.Z...Z', 'Z..ZZZ.']
// not allowed: a no-entry sign
const NO_ENTRY = ['.XXX.', 'X...X', 'XXXXX', 'X...X', '.XXX.']
// pushed: an arrow pointing up
const ARROW = ['..C..', '.CCC.', 'CCCCC', '..C..', '..C..']
// committed: a page with lines cut out of it
const PAGE = ['FFFFFF', 'F....F', 'FFFFFF', 'F...FF', 'FFFFFF', 'F..FFF', 'FFFFFF']
// happy: confetti falling in the empty corners; every piece keeps to its own column of characters
const CONFETTI: [number, number, number, string][] = [
  // x, first row, rows it falls through, colour
  [26, 18, 14, 'S'], [28, 22, 10, 'C'], [30, 19, 13, 'P'], [32, 24, 8, 'S'],
  [1, 0, 6, 'C'], [4, 2, 4, 'P'], [7, 0, 6, 'S'], [10, 1, 5, 'C'],
]

export const DUDER_PALETTE: Record<string, string> = {
  O: '#d87756', E: '#030002', R: '#ff4d6d', H: '#61380a', B: '#311801', L: '#bb863a',
  K: '#4a6fa5', F: '#f4f1ea', I: '#d87756', T: '#e9e5dc', S: '#f2c94c', C: '#2bb3a0', P: '#ff7aa8',
  G: '#9aa3ad', U: '#5aa9e6', X: '#ff5a4d', Z: '#b39ddb', Q: '#3fb950',
}

// the duder's letters for a face: 34 x 33
export const duderGrid = (f: Face, look: DuderLook): string[][] => {
  const grid = Array.from({ length: DUDER_H }, () => Array<string>(W).fill('.'))
  const stamp = (rows: string[], x0: number, y0: number) =>
    rows.forEach((row, dy) =>
      [...row].forEach((c, dx) => {
        const line = grid[y0 + dy]
        if (line && c !== '.' && x0 + dx >= 0 && x0 + dx < W) line[x0 + dx] = c
      }),
    )
  DUDER_AD_ART.forEach((row, y) => [...row].forEach((c, x) => (grid[y + PAD_TOP]![x] = c)))
  for (const [x, y, c] of FIX) grid[y + PAD_TOP]![x] = c
  const m = MOODS[f.mood]
  if (look === 'crab') {
    // hat and lasso off; the top of his head (art row 16, x 4-19), which the hat covered, filled in
    for (const row of grid) row.forEach((c, x) => (c === 'H' || c === 'B' || c === 'L') && (row[x] = '.'))
    for (let x = 4; x <= 19; x++) grid[16 + PAD_TOP]![x] = 'O'
  } else if (m.lasso) {
    const step = (m.lasso === 2 ? f.frame : f.frame >> 1) % 4
    if (step) {
      const loop = DUDER_AD_ART.slice(0, LOOP_ROWS).map(row => row.slice(LOOP_X0))
      for (let y = 0; y < LOOP_ROWS; y++) for (let x = LOOP_X0; x < W; x++) grid[y + PAD_TOP]![x] = '.'
      stamp(step === 2 ? loop.map(row => [...row].reverse().join('')) : EDGE_ON, LOOP_X0, PAD_TOP)
    }
  }
  const isBlink = f.blink && f.mood !== 'sleep' && f.mood !== 'happy' && f.mood !== 'love'
  const name = isBlink ? 'shut' : (m.eyes[f.frame % m.eyes.length] ?? 'idle')
  EYE_AT.forEach(([x, y], i) => {
    // a wink shuts the left eye only
    const shape = EYES[name === 'wink' ? (i === 0 ? 'shut' : 'idle') : name] ?? EYES.idle!
    ;[...shape].forEach((c, k) => (grid[y + PAD_TOP + (k >> 1)]![x + (k % 2)] = c))
  })
  const fr = f.frame
  // what he is doing: the event that set the mood if it has a pose of its own, else the mood. Greetings, waking up
  // and "done" show for 6 seconds, then he settles into the mood.
  const age = f.actAt === undefined ? 0 : (fr - f.actAt + 960_000) % 960_000
  const brief = f.act === 'hello' || f.act === 'wake' || f.act === 'done'
  const doing = f.act && f.act in POSES && !(brief && age >= 12) ? f.act : MOOD_POSE[f.mood]
  if (doing) POSES[doing]!(stamp, fr)
  return grid
}

type Stamp = (rows: string[], x0: number, y0: number) => void
// the mood's own pose, when the event has none (or none was given)
const MOOD_POSE: Record<Mood, string> = {
  idle: '', think: 'think', read: 'read', code: 'code', test: 'test', happy: 'done', sad: 'rain', shock: 'push',
  sleep: 'sleep', love: 'pet',
}
const book = (written: number): string[] => {
  const b = BOOK.map(row => [...row])
  INK.forEach((x, i) => {
    if (i >= written) b[1]![x] = 'F'
  })
  return b.map(row => row.join(''))
}
const confetti = (stamp: Stamp, fr: number, topOnly = false) => {
  for (const [x, y0, n, c] of CONFETTI) if (!topOnly || y0 < 6) stamp([c], x, y0 + ((fr * 2 + x) % n))
}
// Every pose is drawn top left (x 0-19, grid rows 0-5) or on his right (x 26-33, rows 18-32), where the ad's art is
// empty in both looks, or on whole characters of his body (the book), and uses one colour of its own per character.
const POSES: Record<string, (stamp: Stamp, fr: number) => void> = {
  // hello: a "HI" speech bubble pops up top left
  hello: (stamp, fr) => {
    if (fr % 8 !== 7) stamp(HI, 1, 0)
  },
  // waking up: a mug on his right, steam curling off it
  wake: (stamp, fr) => {
    stamp(MUG, 28, 27)
    stamp(['F'], 29 + (fr % 2), 25 - (fr % 3))
    stamp(['F'], 31 - (fr % 2), 24 - ((fr + 1) % 3))
  },
  // thinking: a thought bubble top left, dots appearing in it one by one
  think: (stamp, fr) => {
    stamp(BUBBLE, 1, 0)
    for (let i = 0; i < fr % 4; i++) stamp(['T'], 3 + 2 * i, 2)
    stamp(['T'], 10, 5)
  },
  // reading: an open book held in front of him; he turns the page every 3s
  read: (stamp, fr) => stamp(book(fr % 6 === 5 ? 0 : INK.length), 6, 24),
  // writing: the lines fill in a pixel a frame, then a fresh page
  code: (stamp, fr) => stamp(book(fr % (INK.length + 2)), 6, 24),
  // a shell command: a little terminal on his right, the cursor blinking after the prompt
  bash: (stamp, fr) => stamp(fr % 2 ? TERMINAL.map(r => r.replace('..KK', 'KKKK')) : TERMINAL, 26, 19),
  // searching the web: a magnifying glass sweeping left and right
  web: (stamp, fr) => stamp(GLASS, [26, 27, 28, 27][fr % 4]!, 19),
  // an agent sent off: a little crab scuttling beside him
  agent: (stamp, fr) => stamp(MINI, [26, 27, 28, 27][fr % 4]!, fr % 2 ? 27 : 28),
  // tests running: a lightning bolt flickering between two places on his right
  test: (stamp, fr) => stamp(BOLT, fr % 2 ? 29 : 27, fr % 2 ? 25 : 19),
  // tests pass: a green tick draws itself, confetti overhead
  testPass: (stamp, fr) => {
    stamp(TICK.map((r, y) => [...r].map((c, x) => (x < 2 + (fr % 6) * 2 || fr % 6 > 2 ? c : '.')).join('')), 26, 20)
    confetti(stamp, fr, true)
  },
  // tests fail: a red cross flashing, and the rain cloud
  testFail: (stamp, fr) => {
    if (fr % 4 !== 3) stamp(CROSS, 27, 20)
    POSES.rain!(stamp, fr)
  },
  // an error: a spiral turning over his head
  error: (stamp, fr) => stamp(fr % 2 ? SPIRAL.map(r => [...r].reverse().join('')) : SPIRAL, 2, 0),
  // not allowed: a no-entry sign
  denied: (stamp, fr) => {
    if (fr % 6 !== 5) stamp(NO_ENTRY, 27, 20)
  },
  // git push: exclamation marks
  push: (stamp, fr) => {
    stamp(BANG, 28, 18)
    if (fr % 2 === 0) stamp(BANG, 31, 22)
  },
  // pushed: an arrow rising on his right, sparkles overhead
  pushed: (stamp, fr) => {
    stamp(ARROW, 27, 28 - ((fr * 2) % 12))
    stamp(fr % 2 ? ['.S.', 'SSS', '.S.'] : ['S'], fr % 2 ? 4 : 5, fr % 2 ? 1 : 2)
    stamp(fr % 2 ? ['S'] : ['.S.', 'SSS', '.S.'], fr % 2 ? 13 : 12, fr % 2 ? 2 : 1)
  },
  // committed: a page on his right, its lines writing themselves, then stamped
  committed: (stamp, fr) => stamp(PAGE.map((r, y) => (y === 1 + 2 * (fr % 3) && fr % 6 < 3 ? 'FFFFFF' : r)), 27, 20),
  // done (and plain happy): confetti falling in the empty corners
  done: (stamp, fr) => confetti(stamp, fr),
  // sad: a rain cloud top left, drops falling
  rain: (stamp, fr) => {
    stamp(CLOUD, 1, 1)
    for (const [x, k] of [[2, 0], [5, 3]] as const) stamp(['U'], x, 6 + ((fr * 2 + k) % 6))
  },
  // asleep: a small z, then a big Z, top left
  sleep: (stamp, fr) => {
    if (fr % 4 === 1 || fr % 4 === 2) stamp(Z_SMALL, 2, 3)
    if (fr % 4 >= 2) stamp(Z_BIG, 8, 0)
  },
  // petted: hearts floating up
  pet: (stamp, fr) => {
    stamp(HEART, 27, 29 - ((fr * 2) % 12))
    stamp(HEART, 30, 29 - ((fr * 2 + 6) % 12))
    if (fr % 4 < 2) stamp(HEART, 3, 1)
  },
}
export const DUDER_ACTS = Object.keys(POSES)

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
export const DUDER_CYCLE = 48

export const drawDuder = (f: Face, look: DuderLook): Cell[][] => {
  const px = duderPixels(f, look)
  return toSextants(W, DUDER_H, (x, y) => px[y]?.[x])
}
