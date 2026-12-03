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
import { APP_FRAMES, APP_PALETTE, APP_SEQ, APP_TICKS } from './appcrab_frames'

// the duder (the ad's cowboy), the plain crab, and the crab in costume (0.21.0). New looks only ever go at the end,
// so a saved look keeps its meaning.
export const DUDER_LOOKS = ['duder', 'crab', 'wizard', 'hardhat', 'chef', 'pirate', 'santa', 'shades', 'app'] as const
// looks drawn in square half-block pixels on every surface (not sextants): the app crab (0.23.0)
export const NATIVE_HALF_LOOKS: readonly string[] = ['app']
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

// the lasso spinning (0.19.1): the owner preferred the first draft's lasso to the 12-frame turn, so while it spins
// the loop is that draft's flat loop, swapping between two places a frame (500ms) at a time over the ad's rope.
// Held still, it is the ad's own loop. The rope below (art rows 9-16) is the ad's and never moves.
const LOOP_ROWS = 9
const LOOP_X0 = 20
const FLAT_LOOP = ['.LLLLLL.', 'L......L', '.LLLLLL.'] // at art rows 5-7; a pixel at row 8, x 26, joins it to the rope

// reading and writing: an open book held in front of him (x 6-17, grid rows 24-26, whole characters of his body):
// a blue cover (K) at the edges and spine, white pages (F), lines of ink (I)
const BOOK = ['KFFFFKKFFFFK', 'KFIIFKKFIIFK', 'KFFFFKKFFFFK']
const INK = [2, 3, 8, 9]
// turning the page (real frames): the right page lifts, crosses the spine, lands; then a fresh page
const FLIP = [
  ['KFFFFKKFFFKK', 'KFIIFKKFFFKK', 'KFFFFKKFFFKK'],
  ['KFFFFKKFKKKK', 'KFIIFKKFKKKK', 'KFFFFKKFKKKK'],
  ['KFFFFFFKKKKK', 'KFFFFFFKKKKK', 'KFFFFFFKKKKK'],
  ['KFFFFKKFFFFK', 'KFFFFKKFFFFK', 'KFFFFKKFFFFK'],
]

// thinking: a thought bubble top left, dots appearing in it one by one
const BUBBLE = ['.TTTTTT.', 'T......T', 'T......T', 'T......T', '.TTTTTT.']
// tests running: a lightning bolt flickering between two places on his right
const BOLT = ['..SS', '.SS.', 'SSSS', '.SS.', 'SS..', 'S...']
// sad: a rain cloud top left, drops falling
const CLOUD = ['..GGGG...', '.GGGGGGG.', 'GGGGGGGGG']
// 0.22.0, after the crab in the Claude app's Code tab (owner's screen recording, Dec 3 2026): he walks on the spot
// while two pixel clouds drift past behind him. The clouds are dim (M) and only ever drawn in characters that are
// otherwise empty, so they pass BEHIND him, his hat and his lasso, and never add a colour to a character.
const SKY = ['....MMM....', '.MM.MMMMM..', 'MMMMMMMMMMM']
// his four legs (2 pixels wide, art rows 27-30); a lifted leg loses its bottom pixel. Two lift, then the other two.
const LEGS = [4, 8, 14, 18]
const LEG_FOOT = 30
// walking: 4 frames (two seconds): down, legs 1 and 3 up, down, legs 2 and 4 up
const STILL: Mood[] = ['sleep', 'sad']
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
// pushed: he flies, cape streaming (drawn for this mod; every part sits on whole characters). x 2-31, rows 9-20.
const FLY_BODY = [
  ...Array(3).fill('..........OOOOOOOOOOOOOOOOOOOO'), // rows 12-14: the body and his fist out in front
  ...Array(3).fill('..........OOOOOOOOOOOOOOOO....'),
  ...Array(3).fill('....OO..OOOOOOOOOOOOOOOOOO....'), // legs trailing behind
] as string[]
const CAPES = [
  ['......XXXX', '....XXXXXX', '..XXXXXXXX', '.XXXXXXXXX', 'XXXXXXXXXX', 'XXXXXXXXXX', '.XXXXXXXXX', '...XXXXXXX', '.....XXXXX'],
  ['......XXXX', '.....XXXXX', '...XXXXXXX', '..XXXXXXXX', '.XXXXXXXXX', 'XXXXXXXXXX', 'XXXXXXXXXX', '..XXXXXXXX', '....XXXXXX'],
]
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
  W: '#6b4fbb', V: '#c9b8f0', Y: '#f2c230', N: '#1c1c22', M: '#5c636b',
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
  const t = f.frame * 2 // half-second frames (0.19.1: back from four frames a second, at the owner's wish)
  if (f.act === 'pushed') return flying(f.frame)
  if (look !== 'duder') {
    // hat and lasso off; the top of his head (art row 16, x 4-19), which the hat covered, filled in
    for (const row of grid) row.forEach((c, x) => (c === 'H' || c === 'B' || c === 'L') && (row[x] = '.'))
    for (let x = 4; x <= 19; x++) grid[16 + PAD_TOP]![x] = 'O'
  } else if (m.lasso) {
    for (let y = 0; y < LOOP_ROWS; y++) for (let x = LOOP_X0; x < W; x++) grid[y + PAD_TOP]![x] = '.'
    stamp(FLAT_LOOP, (m.lasso === 2 ? f.frame : f.frame >> 1) % 2 ? 22 : 24, 5 + PAD_TOP)
    stamp(['L'], 26, 8 + PAD_TOP)
  }
  // his arms (0.20.0; the scuttling legs and the jump are gone, at the owner's wish). In the ad his left arm is
  // out low (x 0-3, art rows 20-23) and his right is raised, holding the rope (x 20-23, art rows 17-20). The left
  // arm can lift to match the right one; on the crab, who holds no rope, the right arm can drop to match the left.
  // An arm is 4x4 pixels of crab on its own characters, so moving it never adds a colour to one.
  const arm = (x0: number, up: boolean) => {
    for (let dx = 0; dx < 4; dx++) {
      for (const y of [17, 18, 19]) grid[y + PAD_TOP]![x0 + dx] = up ? 'O' : '.'
      for (const y of [21, 22, 23]) grid[y + PAD_TOP]![x0 + dx] = up ? '.' : 'O'
    }
  }
  const fr0 = f.frame
  const greeting = f.act === 'hello' && (f.actAt === undefined || (fr0 - f.actAt + 960_000) % 960_000 < 12)
  const busy = f.act === 'code' || f.act === 'bash' || f.act === 'agent' || (!f.act && f.mood === 'code')
  // waving hello, a wave now and then while idle, tapping away while busy, both arms up when happy or petted
  const leftUp =
    greeting ? fr0 % 2 === 0
    : f.mood === 'happy' || f.mood === 'love' ? true
    : busy ? fr0 % 2 === 0
    : f.mood === 'idle' ? fr0 % 24 === 13 || fr0 % 24 === 15
    : false
  if (leftUp) arm(0, true)
  if (look !== 'duder') {
    const rightDown =
      busy ? fr0 % 2 === 0
      : f.mood === 'happy' || f.mood === 'love' ? fr0 % 4 === 3
      : f.mood === 'sad' || f.mood === 'sleep' || f.mood === 'read'
    if (rightDown) arm(20, false)
  }
  const isBlink = f.blink && f.mood !== 'sleep' && f.mood !== 'happy' && f.mood !== 'love'
  const name = isBlink ? 'shut' : (m.eyes[f.frame % m.eyes.length] ?? 'idle')
  EYE_AT.forEach(([x, y], i) => {
    // a wink shuts the left eye only
    const shape = EYES[name === 'wink' ? (i === 0 ? 'shut' : 'idle') : name] ?? EYES.idle!
    ;[...shape].forEach((c, k) => (grid[y + PAD_TOP + (k >> 1)]![x + (k % 2)] = c))
  })
  const fr = f.frame
  if (look in COSTUMES) COSTUMES[look]!(stamp, fr, f)
  // what he is doing: the event that set the mood if it has a pose of its own, else the mood. Greetings, waking up
  // and "done" show for 6 seconds, then he settles into the mood.
  const age = f.actAt === undefined ? 0 : (fr - f.actAt + 960_000) % 960_000
  const brief = f.act === 'hello' || f.act === 'wake' || f.act === 'done'
  const doing = f.act && f.act in POSES && !(brief && age >= 12) ? f.act : MOOD_POSE[f.mood]
  // over a hat the props stay at the top; over a bare head (the crab, the shades) they come down to just above him
  const drop = look === 'crab' || look === 'shades' ? 9 : 0
  if (doing) POSES[doing]!(stamp, fr, t, (rows, x0, y0) => stamp(rows, x0, y0 + drop))
  // walking on the spot (0.22.0): all legs down on even frames, then one pair lifted, then the other
  if (!STILL.includes(f.mood) && fr % 2 === 1)
    LEGS.forEach((x, i) => {
      if (i % 2 === (fr >> 1) % 2) for (const dx of [0, 1]) grid[LEG_FOOT + PAD_TOP]![x + dx] = '.'
    })
  sky(grid, fr)
  return grid
}

// the two clouds, drifting right to left at two speeds; each pixel only lands in a character that holds nothing else
const sky = (grid: string[][], fr: number) => {
  const span = W + SKY[0]!.length
  const empty = (cx: number, cy: number) => {
    for (let k = 0; k < 6; k++) if (grid[cy * 3 + (k >> 1)]?.[cx * 2 + (k % 2)] !== '.') return false
    return true
  }
  const free: boolean[][] = Array.from({ length: Math.ceil(DUDER_H / 3) }, (_, cy) =>
    Array.from({ length: W / 2 }, (_, cx) => empty(cx, cy)),
  )
  const cloud = (x0: number, y0: number) =>
    SKY.forEach((row, dy) =>
      [...row].forEach((c, dx) => {
        const x = x0 + dx, y = y0 + dy
        if (c !== '.' && x >= 0 && x < W && free[Math.floor(y / 3)]?.[x >> 1]) grid[y]![x] = c
      }),
    )
  cloud(W - (fr % span), 0)
  cloud(W - (((fr >> 1) + 20) % span), 3)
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
const confetti = (stamp: Stamp, top: Stamp, fr: number, topOnly = false) => {
  for (const [x, y0, n, c] of CONFETTI)
    if (y0 < 6) top([c], x, y0 + ((fr * 2 + x) % n))
    else if (!topOnly) stamp([c], x, y0 + ((fr * 2 + x) % n))
}
// Every pose is drawn top left (x 0-19, grid rows 0-5) or on his right (x 26-33, rows 18-32), where the ad's art is
// empty in both looks, or on whole characters of his body (the book), and uses one colour of its own per character.
// `top` stamps the things that float over his head: at the top for the duder (above the hat), three characters
// lower for the crab, who has no hat, so they sit just over him (0.19.0: the owner found them far too high).
const POSES: Record<string, (stamp: Stamp, fr: number, t: number, top: Stamp) => void> = {
  // hello: a "HI" speech bubble pops up top left
  hello: (_s, fr, _t, top) => {
    if (fr % 8 !== 7) top(HI, 1, 0)
  },
  // waking up: a mug on his right, steam curling off it
  wake: (stamp, fr) => {
    stamp(MUG, 28, 27)
    stamp(['F'], 29 + (fr % 2), 25 - (fr % 3))
    stamp(['F'], 31 - (fr % 2), 24 - ((fr + 1) % 3))
  },
  // thinking: a thought bubble top left, dots appearing in it one by one
  think: (_s, fr, _t, top) => {
    top(BUBBLE, 1, 0)
    for (let i = 0; i < fr % 4; i++) top(['T'], 3 + 2 * i, 2)
    top(['T'], 10, 5)
  },
  // reading: an open book held in front of him; every 4 seconds he turns the page, frame by frame
  read: (stamp, _fr, t) => stamp(t % 16 >= 12 ? FLIP[t % 16 - 12]! : book(INK.length), 6, 24),
  // writing: the lines fill in a pixel at a time, then the page turns
  code: (stamp, _fr, t) => stamp(t % 16 >= 12 ? FLIP[t % 16 - 12]! : book(Math.min(INK.length, (t % 16) >> 1)), 6, 24),
  // a shell command: a little terminal on his right, the cursor blinking after the prompt
  bash: (stamp, fr) => stamp(fr % 2 ? TERMINAL.map(r => r.replace('..KK', 'KKKK')) : TERMINAL, 26, 19),
  // searching the web: a magnifying glass sweeping left and right
  web: (stamp, fr) => stamp(GLASS, [26, 27, 28, 27][fr % 4]!, 19),
  // an agent sent off: a little crab scuttling beside him
  agent: (stamp, fr) => stamp(MINI, [26, 27, 28, 27][fr % 4]!, fr % 2 ? 27 : 28),
  // tests running: a lightning bolt flickering between two places on his right
  test: (stamp, fr) => stamp(BOLT, fr % 2 ? 29 : 27, fr % 2 ? 25 : 19),
  // tests pass: a green tick draws itself, confetti overhead
  testPass: (stamp, fr, _t, top) => {
    stamp(TICK.map((r, y) => [...r].map((c, x) => (x < 2 + (fr % 6) * 2 || fr % 6 > 2 ? c : '.')).join('')), 26, 20)
    confetti(stamp, top, fr, true)
  },
  // tests fail: a red cross flashing, and the rain cloud
  testFail: (stamp, fr, t, top) => {
    if (fr % 4 !== 3) stamp(CROSS, 27, 20)
    POSES.rain!(stamp, fr, t, top)
  },
  // an error: a spiral turning over his head
  error: (_s, fr, _t, top) => top(fr % 2 ? SPIRAL.map(r => [...r].reverse().join('')) : SPIRAL, 2, 0),
  // not allowed: a no-entry sign
  denied: (stamp, fr) => {
    if (fr % 6 !== 5) stamp(NO_ENTRY, 27, 20)
  },
  // git push: exclamation marks
  push: (stamp, fr) => {
    stamp(BANG, 28, 18)
    if (fr % 2 === 0) stamp(BANG, 31, 22)
  },
  // pushed: he flies (see flying)
  pushed: () => {},
  // committed: a page on his right, its lines writing themselves, then stamped
  committed: (stamp, fr) => stamp(PAGE.map((r, y) => (y === 1 + 2 * (fr % 3) && fr % 6 < 3 ? 'FFFFFF' : r)), 27, 20),
  // done (and plain happy): confetti falling in the empty corners
  done: (stamp, fr, _t, top) => confetti(stamp, top, fr),
  // sad: a rain cloud top left, drops falling
  rain: (_s, fr, _t, top) => {
    top(CLOUD, 1, 1)
    // two drops under its left end, where both looks have room
    for (const [x, k] of [[1, 0], [3, 1]] as const) top(['U'], x, 6 + ((fr + k) % 2))
  },
  // asleep: a small z, then a big Z, top left
  sleep: (_s, fr, _t, top) => {
    if (fr % 4 === 1 || fr % 4 === 2) top(Z_SMALL, 2, 3)
    if (fr % 4 >= 2) top(Z_BIG, 8, 0)
  },
  // petted: hearts floating up
  pet: (stamp, fr, _t, top) => {
    stamp(HEART, 27, 29 - ((fr * 2) % 12))
    stamp(HEART, 30, 29 - ((fr * 2 + 6) % 12))
    if (fr % 4 < 2) top(HEART, 3, 1)
  },
}
// the flying pose: its own drawing, not the ad's
const flying = (fr: number): string[][] => {
  const grid = Array.from({ length: DUDER_H }, () => Array<string>(W).fill('.'))
  const put = (rows: string[], x0: number, y0: number) =>
    rows.forEach((row, dy) => [...row].forEach((c, dx) => c !== '.' && grid[y0 + dy]?.[x0 + dx] !== undefined && (grid[y0 + dy]![x0 + dx] = c)))
  const bob = (fr >> 1) % 2 ? 3 : 0 // up and down a character row
  put(FLY_BODY, 2, 12 + bob)
  put(CAPES[fr % 2]!, 2, 9 + bob)
  put(['EE', 'EE'], 20, 13 + bob)
  put(['EE', 'EE'], 24, 13 + bob)
  // speed lines streaming past, above and below him
  for (const [y, k] of [[3, 0], [27, 5], [30, 11]] as const) put(['TTTT'], (40 - ((fr * 6 + k * 3) % 40)) - 6, y)
  return grid
}

// ---- costumes (0.21.0). Each sits on the bare crab: hats from grid row 9 to row 16, right on his head (row 17,
// x 4-19). The rule that keeps every character to two colours: in the character row the hat shares with his head
// (rows 15-17) the hat's two rows are one colour across each character, so a character holds hat and crab only.
// Each costume has a small animation of its own.
const COSTUMES: Record<string, (stamp: Stamp, fr: number, f: Face) => void> = {
  // a wizard's hat, its star twinkling, a sparkle hopping near the tip
  wizard: (stamp, fr) => {
    stamp([
      '..........WW..',
      '..........WW..',
      '........WWWW..',
      '........WWWWWW....',
      '......WWWW' + (fr % 2 ? 'FF' : 'SS') + 'WWWW',
      '......WWWW' + (fr % 2 ? 'FF' : 'SS') + 'WWWWWW',
      '..VVVVVVVVVVVVVVVVVVVV',
      '..VVVVVVVVVVVVVVVVVVVV',
    ], 0, 9)
    stamp(['S'], fr % 2 ? 15 : 13, fr % 2 ? 11 : 10)
  },
  // a hard hat, its lamp blinking
  hardhat: (stamp, fr) => {
    const lamp = fr % 2 ? 'FF' : 'XX'
    stamp([
      '',
      '..........' + lamp,
      '........YY' + lamp + 'YY',
      '......YYYYYYYYYYYY',
      '......YYYYYYYYYYYY',
      '......YYYYYYYYYYYY',
      '..YYYYYYYYYYYYYYYYYYYY',
      '..YYYYYYYYYYYYYYYYYYYY',
    ], 0, 9)
  },
  // a chef's toque, steam curling off it
  chef: (stamp, fr) => {
    stamp([
      '......FFFF..FFFF',
      '....FFFFFFFFFFFFFFFF',
      '....FFFFFFFFFFFFFFFF',
      '....FFFFFFFFFFFFFFFF',
      '......FFTFFFTFFFTF',
      '......FFTFFFTFFFTF',
      '......FFFFFFFFFFFF',
      '......FFFFFFFFFFFF',
    ], 0, 9)
    stamp(fr % 2 ? ['.T', 'T.', '.T'] : ['T.', '.T', 'T.'], 8, 6)
    stamp(fr % 2 ? ['T.', '.T', 'T.'] : ['.T', 'T.', '.T'], 14, 6)
  },
  // a pirate's hat with a skull, and a patch over his left eye
  pirate: stamp => {
    stamp([
      '',
      '..........NNNN',
      '......NNNNNNNNNNNN',
      '....NNNNNNFFNNNNNNNN',
      '..NNNNNNNNFFNNNNNNNNNN',
      '..NNNNNNNNNNNNNNNNNNNN',
      '..NNNNNNNNNNNNNNNNNNNN',
      '....NNNNNNNNNNNNNNNN',
    ], 0, 9)
    stamp(['..........N', '......NNNNN', '......NNNN', '......NNNN'], 0, 17)
  },
  // a Santa hat, its pom-pom swinging
  santa: (stamp, fr) => {
    // the tip flops up (pom-pom high) or down to his right (pom-pom low)
    stamp(fr % 2
      ? ['', '..............XX', '............XXXXXX', '..........XXXXXXXXFF']
      : ['................FF', '..............XXFF', '............XXXX', '..........XXXXXX'], 0, 9)
    if (fr % 2) stamp(['FF'], 18, 13)
    stamp([
      '........XXXXXXXX',
      '......XXXXXXXXXXXX',
      '....FFFFFFFFFFFFFFFF',
      '....FFFFFFFFFFFFFFFF',
    ], 0, 13)
  },
  // sunglasses; saying hello or celebrating he lowers them into place ("deal with it")
  shades: (stamp, fr, f) => {
    const raised = (f.act === 'hello' || f.mood === 'happy') && fr % 4 < 2
    if (raised) stamp(['......NNNN......NNNN', '......NNNN......NNNN', '......NNNNNNNNNNNNNN'], 0, 15)
    else stamp(['......NNNNNNNNNNNNNN', '......NNNN......NNNN', '......NNNN......NNNN'], 0, 18)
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

// how many frames before every mood's, pose's and costume's cycle repeats (the longest is the idle eyes: 24). The
// clouds drift on their own, longer cycle (45 and 90 frames); they cannot add a colour to a character by construction.
export const DUDER_CYCLE = 24
export const DUDER_SKY_CYCLE = 90

export const drawDuder = (f: Face, look: DuderLook): Cell[][] => {
  if (look === 'app') return drawAppCrab(f)
  const px = duderPixels(f, look)
  return toSextants(W, DUDER_H, (x, y) => px[y]?.[x])
}

// ------------------------------------------------------------------ the app crab (0.23.0)
// The crab from the Claude app, frame for frame (hooks/appcrab_frames.ts), at eight frames a second: the clock ticks
// every 125ms and, while this look is shown, `sub` counts the ticks within the half-second frame (0-3). Drawn in
// square pixels: each of his pixels is two characters wide and one tall (full blocks), so nothing ever shares a
// character and no colour can bleed. He plays the app's own loop whatever the mood.
export const APP_SCALE = 2
const APP_TOTAL = APP_TICKS.reduce((a, b) => a + b, 0)
export const appFrameAt = (tick: number): number => {
  let t = ((tick % APP_TOTAL) + APP_TOTAL) % APP_TOTAL
  for (let i = 0; i < APP_SEQ.length; i++) {
    if (t < APP_TICKS[i]!) return APP_SEQ[i]!
    t -= APP_TICKS[i]!
  }
  return APP_SEQ[0]!
}
export const drawAppCrab = (f: Face): Cell[][] => {
  const art = APP_FRAMES[appFrameAt(4 * f.frame + (f.sub ?? 0))]!
  return art.map(row => {
    const cells: Cell[] = []
    for (const c of row) {
      const color = c === '.' ? undefined : APP_PALETTE[c]
      const ch = (color ? '█' : ' ').repeat(APP_SCALE)
      const last = cells[cells.length - 1]
      if (last && last.color === color) last.ch += ch
      else cells.push(color ? { ch, color } : { ch })
    }
    return cells
  })
}

