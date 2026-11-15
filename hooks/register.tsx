import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Face, Mood, Pet } from '../types'

const face = atom({ plugin: 'glorp', key: 'face' } as const, {
  mood: 'idle',
  line: 'glorp.',
  blink: false,
  since: 0,
  shown: 0,
  frame: 0,
} as Face)
const variant = atom({ plugin: 'glorp', key: 'variant' } as const, 0)
const mini = atom({ plugin: 'glorp', key: 'mini' } as const, true)
const pet = atom({ plugin: 'glorp', key: 'pet' } as const, { xp: 0, fedAt: 0, pets: 0 } as Pet)

// ------------------------------------------------------------------ the cat
// Four looks, each 16 pixels tall; each character is two pixels stacked (▀ top
// over bottom). G fur, D ear shade, A antenna, T antenna tip, L paw, P nose.
// eyes: the top-left pixel of each 3x3 eye; mouth: the top-left of the 4x2 mouth.
// sway: whether the top row sways like antenna tips; paint/skin: this look's own colours over the cat's
type Variant = {
  name: string
  body: string[]
  eyes: [number, number][]
  mouth: [number, number]
  sway?: boolean
  paint?: Record<string, string>
  skin?: Partial<Record<Mood, string>>
  outline?: string // a one-pixel outline round the whole sprite in this colour, like an emote's
  face?: boolean // false: no eyes or mouth drawn over the body (the art already has its face)
  blink?: [number, number, string][] // art with its own face: these pixels change colour to shut the eyes
  pose?: (sprite: string[][], f: Face) => void // draws extras for a mood (keyboard, glasses, nightcap) onto the art
  aligned?: boolean // art lined up with the sextant grid: no one-pixel breathing, and it shuffles a whole character
  miniEyes?: { at: [number, number][]; ch: string } // mini mode: eye pixels put back after halving (blush can swallow them)
  mini?: Variant // drawn instead, at full size, in mini mode
}
// dggL's poses, drawn over the r/place art (30x32; eyes at 8-9,15-16 and 19-20,16-17, smile rows 17-19,
// hands and heart rows 21-31): typing while coding, glasses while reading, a nightcap while asleep
const dgglPose = (s: string[][], f: Face) => {
  const put = (x: number, y: number, c: string) => {
    if (s[y]?.[x] !== undefined) s[y]![x] = c
  }
  const row = (y: number, x0: number, x1: number, c: string) => {
    for (let x = x0; x <= x1; x++) put(x, y, c)
  }
  // In sextants dggL is shifted down one row, so source rows 15-17, 23-25 and 27-29 each fill exactly one row of
  // characters, and characters start on even columns. The poses keep to those blocks so no character gets a third
  // colour (rows 14, 18, 22, 26 and 30 are the ones the 3-in-4 squeeze drops).
  if (f.mood === 'code') {
    // put the heart away (its black outline is the hands holding it): chin first, then jacket
    s.forEach((line, y) =>
      line.forEach((c, x) => {
        if (y === 21 && c === 'G') put(x, y, 'F')
        else if (y > 21 && (c === 'H' || c === 'W' || c === 'G')) put(x, y, 'E')
      }),
    )
    // the keyboard fills the two character rows below the chin (rows 23-25 and 27-29) and the bottom row (31), three
    // rows of keys: keys on even columns of rows 24, 27 and 29, dark between; rows 22, 26 and 30 are squeezed out
    for (let y = 22; y <= 31; y++) row(y, 4, 25, 'K')
    for (const y of [24, 27, 29]) for (let x = 4; x <= 24; x += 2) put(x, y, 'Q')
    put(6 + 2 * ((f.frame * 3) % 10), 24, 'A')
    // hands rest on the top row of keys, two columns wide; one presses down a pixel each beat, the other lifts
    const left = f.frame % 2 === 0
    for (const [x0, down] of [[8, left], [18, !left]] as const) {
      const y = down ? 24 : 23
      row(y, x0, x0 + 3, 'F'), row(y + 1, x0, x0 + 3, 'F')
    }
  }
  if (f.mood === 'read') {
    // glasses: lenses of light grey filling whole characters round each eye (the eyes show through), a bridge
    for (let y = 15; y <= 17; y++)
      for (const [x0, x1] of [[6, 11], [18, 23]] as const)
        for (let x = x0; x <= x1; x++) if (s[y]?.[x] !== 'G') put(x, y, 'Q')
    row(15, 14, 15, 'Q')
  }
  if (f.mood === 'sleep') {
    // a nightcap flopping to the right with a pompom, its edges on character boundaries (rows 0-1 and 3-5 are a
    // character row each, columns pair up from even ones); the big smile becomes a small sleepy mouth on row 17
    for (const y of [0, 1]) row(y, 20, 25, 'N'), row(y, 26, 27, 'W')
    for (const y of [3, 4, 5]) row(y, 8, 23, 'N')
    for (let y = 17; y <= 19; y++) for (let x = 11; x <= 17; x++) if (s[y]?.[x] === 'G') put(x, y, 'F')
    row(17, 14, 15, 'G')
  }
}

const VARIANTS: Variant[] = [
  // Mogo, the living planet, is not a sprite: drawMogo paints him turning on his axis
  { name: 'mogo', body: [], eyes: [], mouth: [0, 0] },
  {
    name: 'classic',
    body: [
      '.....T........T.....',
      '.....A........A.....',
      '..D...A......A...D..',
      '..GD..A......A..DG..',
      '..GGDDGGGGGGGGDDGG..',
      '.GGGGGGGGGGGGGGGGGG.',
      '.GGGGGGGGGGGGGGGGGG.',
      'GGGGGGGGGGGGGGGGGGGG',
      'GGGGGGGGGGGGGGGGGGGG',
      'GGGGGGGGGGGGGGGGGGGG',
      'GGGGGGGGGPPGGGGGGGGG',
      'GGGGGGGGGGGGGGGGGGGG',
      '.GGGGGGGGGGGGGGGGGG.',
      '.GGGGGGGGGGGGGGGGGG.',
      '..GGGGGGGGGGGGGGGG..',
      '...GGGGGGGGGGGGGG...',
    ],
    eyes: [[3,  7],  [14,  7]],
    mouth: [8,  11],
  },
  {
    name: 'chonk',
    body: [
      '..........TT..........',
      '..........AA..........',
      '..........AA..........',
      '...DD.....AA.....DD...',
      '..DGGD..........DGGD..',
      '..DGGGGGGGGGGGGGGGGD..',
      '.GGGGGGGGGGGGGGGGGGGG.',
      'GGGGGGGGGGGGGGGGGGGGGG',
      'GGGGGGGGGGGGGGGGGGGGGG',
      'GGGGGGGGGGGGGGGGGGGGGG',
      'GGGGGGGGGGGGGGGGGGGGGG',
      'GGGGGGGGGGPPGGGGGGGGGG',
      'GGGGGGGGGGGGGGGGGGGGGG',
      'GGGGGGGGGGGGGGGGGGGGGG',
      '.GGLLGGGGGGGGGGGGLLGG.',
      '..GGGGGGGGGGGGGGGGGG..',
    ],
    eyes: [[4,  8],  [15,  8]],
    mouth: [9,  12],
  },
  {
    name: 'antenna',
    body: [
      '.TT............TT.',
      '...A..........A...',
      '...A..........A...',
      '....A........A....',
      '....A........A....',
      '..D..A......A..D..',
      '..GD.A......A.DG..',
      '..GGDGGGGGGGGDGG..',
      '.GGGGGGGGGGGGGGGG.',
      'GGGGGGGGGGGGGGGGGG',
      'GGGGGGGGGGGGGGGGGG',
      'GGGGGGGGGGGGGGGGGG',
      'GGGGGGGGPPGGGGGGGG',
      'GGGGGGGGGGGGGGGGGG',
      '.GGGGGGGGGGGGGGGG.',
      '..GGGGGGGGGGGGGG..',
    ],
    eyes: [[2,  9],  [13,  9]],
    mouth: [7,  13],
  },
  {
    name: 'derp',
    body: [
      '.....T.........TT...',
      '.....A........A.....',
      '..D...A......A...D..',
      '..GD..A......A..DG..',
      '..GGDDGGGGGGGGDDGG..',
      '.GGGGGGGGGGGGGGGGGG.',
      '.GGGGGGGGGGGGGGGGGG.',
      'GGGGGGGGGGGGGGGGGGGG',
      'GGGGGGGGGGGGGGGGGGGG',
      'GGGGGGGGGGGGGGGGGGGG',
      'GGGGGGGGGGGGGGGGGGGG',
      'GGGGGGGGGPPGGGGGGGGG',
      '.GGGGGGGGGGGGGGGGGG.',
      '.GGGGGGGGGGPGGGGGGG.',
      '..GGGGGGGGGGGGGGGG..',
      '...GGGGGGGGGGGGGG...',
    ],
    eyes: [[3,  6],  [14,  8]],
    mouth: [8,  12],
  },
  {
    // a short squat glorp with droopy ears and one tired antenna
    name: 'smol',
    body: [
      '.......T........',
      '.......A........',
      '.......A........',
      '.......A........',
      '.......A........',
      '....GGGGGGGG....',
      '..GGGGGGGGGGGG..',
      '.GGGGGGGGGGGGGG.',
      'DGGGGGGGGGGGGGGD',
      'DGGGGGGGGGGGGGGD',
      'GGGGGGGGGGGGGGGG',
      'GGGGGGGGGGGGGGGG',
      'GGGGGGGPPGGGGGGG',
      'GGGGGGGGGGGGGGGG',
      '.GGGGGGGGGGGGGG.',
      '..GGGGGGGGGGGG..',
    ],
    eyes: [[3,  9],  [10,  9]],
    mouth: [6,  13],
  },
  // the Claude spark, also not a sprite: drawClaude paints its rays as they turn and pulse
  { name: 'claude', body: [], eyes: [], mouth: [0, 0] },
  {
    // dggL as DGG drew it on r/place 2022 (atlas entry tydq8m, canvas around x 336-365, y 78-110, before the Nordic
    // union gave it a viking helmet): blue swoopy hair, cyan face, dot eyes, a big smile, pink blush, hugging an
    // orange heart, in r/place's flat palette. 30x32 pixels. D/E hair and jacket, F face, G black, B blush, W white,
    // H heart (flashes pink when petted).
    name: 'dggL',
    body: [
      '............DDDDDDDD..........',
      '.........DDDDDDDDDDDDD........',
      '.......DDDDDDEEEEEEDDDD.......',
      '......DDDDDEEEEEEEEEDDDDDDD...',
      '.....DDDEEEEEEEEEEEEEEDDDDDD..',
      '.....DDEEEEEEEEEEEEEEEEEEEDDD.',
      'DD...DDEEEEEEEEEEEEEEEEEEEEDD.',
      'DDDDDDDEEEEEEEEEEEEEEEEEEEEDD.',
      'DDDDDDEEEEEEEEEEEEEEEEEEEEEDD.',
      'DDDEEEEEEEDDDDEEEEEEEEEEEEEDDD',
      '.DDDEEEDDDDDDDDEEEEEDDDEEEEDDD',
      '.DDDDDDDDDFFFDDDDDDDDDDDEEEDDD',
      '..DDDDDFFFFFFFDDDDDDFFFDDEEEDD',
      '...DDFFFFFFFFFFFFFFFFFFFDDEEDD',
      '...DDFFFFFFFFFFFFFFFFFFFFDDDD.',
      '...DDBFFGGFFFFFFFFFFFFFFFFDD..',
      '...DDBFBGGFFFFFFFFFGGFFFFFDD..',
      '...DDBBBFFFGGFFFGGFGGFBBFBDD..',
      '....DDBBBBFGGGGGGGFFFBBBBBDD..',
      '....DDBBFFFFGGGGGFFFFBBBDDD...',
      '.....DDBFFFFFFFFFGFFFBBBDD....',
      '......DDFGGGFFFFFGGGFFBDD.....',
      '.......DGGGGGGGGGGGGGGDDD.....',
      '.......DGGGGHHGGHHGGGGDDD.....',
      '.......DGGGHHHHHHHHGGGEDDD....',
      '......DDGGGHHHHHHHHGGGEEDD....',
      '......DDGGGGHHHHHHGGGGDEDD....',
      '.....DDEEEGGHHHHHHGGEEDEDD....',
      '.....DDEEEGGGHHHHGGGEEEEEDD...',
      '.....DEEEEGGGGHHGGGGEEEEEDD...',
      '.....DEEEEGGGGHHGGGGEEEEEDD...',
      '..............................',
    ],
    eyes: [],
    mouth: [0, 0],
    face: false,
    sway: false,
    // shut eyes: the top row of each eye turns to face, leaving a line (the blush stops short of the left eye so
    // that character stays two colours)
    blink: [[8, 15, 'F'], [9, 15, 'F'], [19, 16, 'F'], [20, 16, 'F']],
    pose: dgglPose,
    aligned: true,
    miniEyes: { at: [[4, 7], [10, 7]], ch: 'G' },
    // K keyboard, Q keys, A the key being pressed, N nightcap
    paint: {
      D: '#2450a4', E: '#3690ea', F: '#51e9f4', G: '#000000', B: '#ff99aa', W: '#ffffff', H: '#ff4500',
      K: '#2b2f3a', Q: '#c9ced8', A: '#ffd635', N: '#6a5cff',
    },
  },
]
const PAD = 0 // no spare rows: he breathes in place instead of bobbing

// 3x3 eyes: G lid, E eye, W glint, C glow, R heart
const EYES: Record<string, string[]> = {
  idle: ['GGG', 'EWE', 'EEE'],
  left: ['GGG', 'WEE', 'EEE'],
  right: ['GGG', 'EEW', 'EEE'],
  up: ['EWE', 'EEE', 'EEE'],
  down: ['GGG', 'GGG', 'EWE'],
  shut: ['GGG', 'GGG', 'EEE'],
  happy: ['GEG', 'EGE', 'GGG'],
  sad: ['GGE', 'EEE', 'EEE'],
  wide: ['EEE', 'ECE', 'EEE'],
  heart: ['RGR', 'RRR', 'GRG'],
}

const MOUTHS: Record<string, string[]> = {
  cat: ['M..M', '.MM.'],
  grin: ['MMMM', '.MM.'],
  frown: ['.MM.', 'M..M'],
  o: ['.MM.', '.MM.'],
  flat: ['....', '.MM.'],
}

// motion is a sideways shuffle, [dx, dy] in pixels. breath is how he moves up and down: on a 1 the
// head and upper body settle one pixel while the feet stay put, so he breathes instead of hopping.
type Look = { eyes: string[]; mouth: string; motion: [number, number][]; breath: number[]; tip: string; float: string[] }

// one breath every 4s, held for 1s
const CALM = [0, 0, 0, 0, 0, 0, 1, 1]

// eyes, motion and breath cycle with the frame (500ms each)
const LOOKS: Record<Mood, Look> = {
  idle: {
    eyes: ['idle', 'idle', 'idle', 'idle', 'left', 'left', 'idle', 'idle', 'idle', 'right', 'right', 'idle'],
    mouth: 'cat',
    motion: [[0, 0]],
    breath: CALM,
    tip: '#d7ff8a',
    float: [''],
  },
  think: { eyes: ['up', 'up', 'up', 'right', 'up', 'up'], mouth: 'flat', motion: [[0, 0]], breath: CALM, tip: '#ffe066', float: ['?', ' ?', '?', ' ?'] },
  // head bowed over the page
  read: { eyes: ['down', 'down', 'down', 'left', 'down', 'down'], mouth: 'flat', motion: [[0, 0]], breath: [1], tip: '#d7ff8a', float: ['.', '..', '...', ''] },
  code: { eyes: ['down'], mouth: 'cat', motion: [[0, 0]], breath: CALM, tip: '#d7ff8a', float: ['~', ' ~'] },
  test: { eyes: ['left', 'right'], mouth: 'flat', motion: [[-1, 0], [-1, 0], [0, 0], [0, 0], [1, 0], [1, 0], [0, 0], [0, 0]], breath: [0], tip: '#ffe066', float: ['..', '...', '.', ''] },
  happy: { eyes: ['happy'], mouth: 'grin', motion: [[0, 0]], breath: [0, 0, 1, 0, 0, 0], tip: '#d7ff8a', float: ['!', '', '!', ''] },
  sad: { eyes: ['sad'], mouth: 'frown', motion: [[0, 0]], breath: [1], tip: '#ff6b6b', float: [''] },
  shock: { eyes: ['wide'], mouth: 'o', motion: [[-1, 0], [1, 0]], breath: [0], tip: '#5fd7ff', float: ['!!', '!'] },
  // slow, deep sleeping breaths
  sleep: { eyes: ['shut'], mouth: 'flat', motion: [[0, 0]], breath: [0, 0, 0, 1, 1, 1], tip: '#7a9a5a', float: ['z', 'zZ', 'zZz', ' Zz', '  z', ''] },
  love: { eyes: ['heart'], mouth: 'grin', motion: [[0, 0]], breath: [0, 0, 1, 0, 0, 0], tip: '#ff8fb1', float: ['♥', ' ♥'] },
}

const SKIN: Partial<Record<Mood, string>> = { sleep: '#6f9a45', sad: '#7fb07a' }

type Cell = { ch: string; color?: string; bg?: string }

// ------------------------------------------------------------------ sextants
// A sextant character (U+1FB00-1FB3B) splits a cell into 2x3 near-square pixels: three times the half-blocks' detail
// in the same space. A cell still shows only two colours (foreground and background), so each 2x3 block keeps the two
// colours that lose the least, and every pixel takes the nearer of them. Sprites drawn for sextants line their
// features up with the 2x3 blocks so nothing is lost.
const rgbOf = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
const dist2 = (a: string | undefined, b: string | undefined) => {
  if (a === b) return 0
  if (a === undefined || b === undefined) return 3 * 160 * 160 // keep the transparent edge unless colour clearly wins
  const [p, q] = [rgbOf(a), rgbOf(b)]
  return (p[0]! - q[0]!) ** 2 + (p[1]! - q[1]!) ** 2 + (p[2]! - q[2]!) ** 2
}
const lum = (hex: string) => {
  const [r, g, b] = rgbOf(hex)
  return 0.3 * r! + 0.59 * g! + 0.11 * b!
}
const sextantChar = (bits: number) =>
  bits === 0 ? ' '
  : bits === 63 ? '█'
  : bits === 21 ? '▌'
  : bits === 42 ? '▐'
  : String.fromCodePoint(0x1fb00 + bits - 1 - (bits > 21 ? 1 : 0) - (bits > 42 ? 1 : 0))

const toSextants = (W: number, H: number, at: (x: number, y: number) => string | undefined): Cell[][] => {
  const rows: Cell[][] = []
  for (let y = 0; y < H; y += 3) {
    const cells: Cell[] = []
    for (let x = 0; x < W; x += 2) {
      // pixel k of the block is column k % 2, row k / 2; bit k marks the sextant
      const px = [0, 1, 2, 3, 4, 5].map(k => at(x + (k % 2), y + (k >> 1)))
      const kinds = [...new Set(px)]
      let pair: (string | undefined)[] = kinds
      if (kinds.length > 2) {
        // losing a thin dark detail (an eye, a line of outline or smile: dark and only 1-2 pixels here) costs more
        // than losing the same amount of skin, so those survive where three colours meet
        const weight = (c: string | undefined) =>
          c !== undefined && lum(c) < 70 && px.filter(p => p === c).length <= 2 ? 2.5 : 1
        let best = Infinity
        for (let i = 0; i < kinds.length; i++)
          for (let j = i + 1; j < kinds.length; j++) {
            const e = px.reduce((s, c) => s + weight(c) * Math.min(dist2(c, kinds[i]), dist2(c, kinds[j])), 0)
            if (e < best) [best, pair] = [e, [kinds[i], kinds[j]]]
          }
      }
      // the foreground is a real colour; the background is the other colour, or nothing
      const fg = pair.find(c => c !== undefined)
      const bg = pair.find(c => c !== fg)
      let bits = 0
      px.forEach((c, k) => {
        if (fg !== undefined && dist2(c, fg) <= dist2(c, bg)) bits |= 1 << k
      })
      const cell: Cell = fg === undefined ? { ch: ' ' } : { ch: sextantChar(bits), color: fg, bg }
      const last = cells[cells.length - 1]
      if (last && last.color === cell.color && last.bg === cell.bg) last.ch += cell.ch
      else cells.push(cell)
    }
    rows.push(cells)
  }
  return rows
}

// '#rrggbb' for a hue
const hslHex = (h: number, s: number, l: number) => {
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => {
    const k = (n + h / 30) % 12
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))
    return Math.round(c * 255).toString(16).padStart(2, '0')
  }
  return `#${f(0)}${f(8)}${f(4)}`
}

// pixel rows -> terminal rows, in sextants (2x3 pixels a character, see toSextants). Every look's art is drawn in
// square pixels; sextant pixels are 3:4, so keep every column and three rows in four to hold its proportions.
// Everything comes out about half the width and height the old half-blocks (1x2 pixels a character) took.
// Alignment: a sextant character holds two colours, so colour edges falling mid-character bleed. Each look is
// shifted by the 0-1 columns and 0-2 rows that leave the fewest characters needing three colours, worked out on the
// first frame it draws and kept, so it never jumps between frames.
const ALIGN = new Map<string, [number, number]>()
const mixedCells = (W: number, H: number, at: (x: number, y: number) => string | undefined) => {
  let n = 0
  for (let y = 0; y < H; y += 3)
    for (let x = 0; x < W; x += 2) {
      const seen = new Set<string | undefined>()
      for (let k = 0; k < 6; k++) seen.add(at(x + (k % 2), y + (k >> 1)))
      if (seen.size > 2) n++
    }
  return n
}
const toCells = (W: number, H: number, at: (x: number, y: number) => string | undefined, key = ''): Cell[][] => {
  const rows = Math.max(1, Math.round(H * 0.75))
  // which rows go: sampling at a quarter keeps rows 0 1 _ 3 4 5 _ 7..., which suits the faces (eyes and smiles survive)
  const squeezed = (x: number, y: number) =>
    y < 0 || x < 0 ? undefined : at(x, Math.min(H - 1, Math.floor(((y + 0.25) * H) / rows)))
  let off = ALIGN.get(key)
  if (!off) {
    off = [0, 0]
    let fewest = Infinity
    for (let oy = 0; oy < 3; oy++)
      for (let ox = 0; ox < 2; ox++) {
        const n = mixedCells(W + ox, rows + oy, (x, y) => squeezed(x - ox, y - oy))
        if (n < fewest) [fewest, off] = [n, [ox, oy]]
      }
    if (key) ALIGN.set(key, off)
  }
  const [ox, oy] = off
  return toSextants(W + ox, rows + oy, (x, y) => squeezed(x - ox, y - oy))
}

// ------------------------------------------------------------------ Mogo
// The living planet: pale poles, a wide green band round his middle, and on it the white disc bearing the
// lantern emblem (bar, ring, bar). His surface is a map wrapped round a sphere that turns, with his left
// edge in shadow like the comics draw him. He has no face, so he emotes with the planet itself: how fast
// he turns, the emblem's light, and weather, sparkles and the like in the space around him.
// Planet: S pole, B band, X disc, Y emblem, K cloud (lowercase: the same in shadow).
// Around and over him: Q halo / scan light, Z sparkle, F star, P heart, R rain, C storm cloud,
// A aurora (a, its other shade), U ship, V ship's trail.
const PLANET = {
  big: {
    n: 22,
    band: 5.4, // half the band's height, in pixels
    tilt: 1, // the band rises and falls this much round the planet
    margin: [3, 2] as [number, number], // room around him for weather, sparkles, hearts and the ship: [x, y] pixels
    heart: [
      '..XXXXXX..',
      '.XXXXXXXX.',
      'XYYYXXYYYX',
      'XYYYYYYYYX',
      'XYYYYYYYYX',
      'XXYYYYYYXX',
      'XXXYYYYXXX',
      'XXXXYYXXXX',
      '.XXXXXXXX.',
      '..XXXXXX..',
    ],
    emblem: [
      '..XXXXXX..',
      '.XXXXXXXX.',
      'XYYYYYYYYX',
      'XXYYYYYYXX',
      'XXYYXXYYXX',
      'XXYYXXYYXX',
      'XXYYYYYYXX',
      'XYYYYYYYYX',
      '.XXXXXXXX.',
      '..XXXXXX..',
    ],
    clouds: [[5, 1], [6, 1], [30, 2], [31, 2], [50, 19], [51, 19], [12, 18], [40, 20]] as [number, number][],
  },
  mini: {
    n: 12,
    band: 2.9,
    tilt: 0.6,
    margin: [2, 1] as [number, number],
    heart: [
      '.XXXX.',
      'XYXXYX',
      'XYYYYX',
      'XYYYYX',
      'XXYYXX',
      '.XXXX.',
    ],
    emblem: [
      '.XXXX.',
      'XYYYYX',
      'XYXXYX',
      'XXYYXX',
      'XYYYYX',
      '.XXXX.',
    ],
    clouds: [[3, 1], [20, 10], [30, 1]] as [number, number][],
  },
}
// a fixed pseudo-random number in [0, 1) for (i, j): sparkles and stars land in the same places each time
const hash01 = (i: number, j: number) => (((Math.imul(i + 1, 73856093) ^ Math.imul(j + 1, 19349663)) >>> 0) % 1000) / 1000

const IDLE_HOLD = 8 // idle: after each turn he stops for 4s, emblem toward you, and charges it

const drawMogo = (f: Face, small: boolean): Cell[][] => {
  const m = small ? PLANET.mini : PLANET.big
  const mood = f.mood
  const fr = f.frame
  const N = m.n
  const R = N / 2
  const c = (N - 1) / 2
  const L = Math.round(2 * Math.PI * R) // columns round the map: about one per pixel across his face
  const [mx, my] = m.margin
  const W = N + 2 * mx
  const H = N + 2 * my
  const art = mood === 'love' ? m.heart : m.emblem
  const ew = art[0]!.length
  const eh = art.length

  // how he turns. A new mood can start him from a new angle; moods change on events, so that reads as a reaction.
  const idleTurn = fr % (L + IDLE_HOLD)
  const spin =
    mood === 'idle' ? (idleTurn < L ? idleTurn : 0)
    : mood === 'code' || mood === 'happy' ? (fr * 2) % L
    : mood === 'think' ? Math.floor(fr / 2) % L
    : mood === 'sad' ? Math.floor(fr / 3) % L
    : mood === 'sleep' || mood === 'love' ? 0 // still, facing you
    : fr % L
  const charging = mood === 'idle' && idleTurn >= L
  const shake = mood === 'shock' ? (fr % 2 ? 1 : -1) : 0
  const pc = c + mx + shake // his centre on the canvas
  const pr = c + my

  const grid: string[][] = Array.from({ length: H }, () => Array<string>(W).fill('.'))
  const onPlanet = (x: number, y: number) => grid[y]?.[x] !== undefined && grid[y]![x] !== '.'
  const dot = (x: number, y: number, ch: string, over = false) => {
    const xi = Math.round(x)
    const yi = Math.round(y)
    if (grid[yi]?.[xi] !== undefined && (over || grid[yi]![xi] === '.')) grid[yi]![xi] = ch
  }

  // the planet
  const clouds = m.clouds.map(([cx, cy]) => [mood === 'think' ? (cx + fr) % L : cx, cy] as const)
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const dx = x - c
      const dy = y - c
      if (Math.hypot(dx, dy) > R - 0.2) continue
      const nx = dx / R
      const ny = dy / R
      const across = Math.sqrt(Math.max(1e-6, 1 - ny * ny))
      const lon = Math.asin(Math.max(-1, Math.min(1, nx / across)))
      const col = (((Math.round((lon / (2 * Math.PI)) * L) + spin) % L) + L) % L
      // coding: the band's edges ripple like the land is being reshaped
      const ripple = mood === 'code' ? 0.9 * Math.sin(col * 0.8 + fr) : 0
      let ch = 'S'
      if (Math.abs(y - (c + m.tilt * Math.sin((col / L) * 2 * Math.PI))) <= m.band + ripple) ch = 'B'
      const ec = col > L / 2 ? col - L : col // the emblem sits at longitude 0
      const e = art[y - Math.round(c - (eh - 1) / 2)]?.[ec + Math.floor(ew / 2)]
      if (e && e !== '.') ch = e
      if (ch === 'S' && clouds.some(([cx, cy]) => cx === col && cy === y)) ch = 'K'
      // light from the front right leaves a crescent of shadow on his left edge; asleep, he is all night side
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny))
      if (mood === 'sleep' || 0.45 * nx + 0.89 * nz < 0.05) ch = ch.toLowerCase()
      const gx = x + mx + shake
      if (grid[y + my]?.[gx] !== undefined) grid[y + my]![gx] = ch
    }

  // what happens on and around him
  if (charging || mood === 'happy') {
    // the power ring's glow: a flickering halo round his edge
    for (let a = 0; a < 48; a++) {
      const th = (a / 48) * 2 * Math.PI
      if (charging && (a + fr) % 2) continue
      dot(pc + (R + 0.6) * Math.cos(th), pr + (R + 0.6) * Math.sin(th), 'Q')
    }
  }
  if (mood === 'idle' && !charging && Math.floor(fr / (L + IDLE_HOLD)) % 2 === 1) {
    // every other turn, a ship flies past above him, trailing fire
    const sx = (idleTurn * 1.5) % (W + 6) - 3
    dot(sx, my - 1, 'U', true)
    dot(sx - 1, my - 1, 'V', true)
    dot(sx - 2, my - 1, 'V', true)
  }
  if (mood === 'read') {
    // a scanning line sweeps down the planet
    const row = (fr % N) + my
    for (let x = 0; x < W; x++) if (onPlanet(x, row) && grid[row]![x] !== 'Y') grid[row]![x] = 'Q'
  }
  if (mood === 'happy') {
    for (let i = 0; i < 4; i++) {
      const x = Math.floor(hash01(i, fr) * W)
      const y = Math.floor(hash01(fr, i) * H)
      dot(x, y, 'Z')
    }
  }
  if (mood === 'sleep') {
    // stars twinkle round him; an aurora shimmers over his pole
    for (let i = 0; i < 6; i++) if ((fr + i) % 3) dot(Math.floor(hash01(i, 7) * W), Math.floor(hash01(7, i) * H), 'F')
    for (let x = 0; x < W; x++) {
      const y = my + Math.round(1 + 0.8 * Math.sin(x * 0.7 + fr * 0.6))
      if (onPlanet(x, y)) grid[y]![x] = (x + fr) % 3 ? 'A' : 'a'
    }
  }
  if (mood === 'sad') {
    // a storm cloud hangs over him and rains
    const cw = Math.round(N * 0.6)
    const cx0 = Math.round(pc - cw / 2)
    for (let x = cx0; x < cx0 + cw; x++) dot(x, my - 1 >= 0 ? my - 1 : 0, 'C', true)
    for (let x = cx0 + 1; x < cx0 + cw - 1; x++) dot(x, my, 'C', true)
    for (let i = 0; i < 5; i++) {
      const x = cx0 + 1 + Math.floor(hash01(i, 3) * (cw - 2))
      const y = my + 1 + ((fr + i * 3) % (N - 2))
      dot(x, y, 'R', true)
    }
  }
  if (mood === 'love') {
    // little hearts float up beside him
    for (let i = 0; i < 4; i++) {
      const x = i % 2 ? W - 1 - (i >> 1) : i >> 1
      const y = H - 1 - ((fr + i * 5) % H)
      dot(x, y, 'P', true)
    }
  }

  // the emblem's light by mood
  const emblem =
    charging ? (fr % 2 ? '#7dff9a' : '#28a055')
    : mood === 'think' ? (fr % 4 < 2 ? '#28a055' : '#5fd17f')
    : mood === 'test' ? (fr % 2 ? '#e0b030' : '#28a055')
    : mood === 'happy' ? '#9dff5a'
    : mood === 'love' ? '#ff5c9a'
    : mood === 'shock' ? (fr % 2 ? '#ff4d6d' : '#ffffff')
    : mood === 'sad' ? '#5b8a6a'
    : '#28a055'
  const sad = mood === 'sad'
  const paint: Record<string, string> = {
    S: sad ? '#b9bfb8' : '#d7e1d2', s: '#7d8a7f',
    B: sad ? '#4f8a63' : '#28a055', b: '#1d7340',
    X: '#f2f5ee', x: '#a3aba2',
    Y: emblem, y: mood === 'love' ? '#c2477a' : '#1d7340',
    K: '#ffffff', k: '#8a90a0',
    Q: '#9dffb5',
    Z: fr % 2 ? '#fff6a8' : '#ffffff',
    F: '#c8d0e0',
    P: '#ff7aa8',
    R: '#6fb6ff',
    C: '#6b7280',
    A: '#5fffc0', a: '#3fd0ff',
    U: '#e8f0ff', V: '#ff9f1c',
  }
  return toCells(W, H, (x, y) => paint[grid[y]?.[x] ?? '.'], `mogo:${small}`)
}

// ------------------------------------------------------------------ Claude
// The spark: a ring of uneven, round-ended rays meeting in the middle, in Claude orange. Faceless like Mogo,
// it emotes by how it turns, how its rays stretch and droop, its colour, and what floats around it. Idle, it
// drifts round its corner in a slow figure eight while it breathes.
// O ray, o ray's soft edge, H highlighted ray; around it: Z sparkle, F star, P heart, R rain.
const SPARK = {
  big: { n: 22, margin: [4, 2] as [number, number], width: 0.85 },
  mini: { n: 12, margin: [2, 1] as [number, number], width: 0.6 },
}
// [angle offset in ray widths, length as a share of the radius]: uneven on purpose, like the logo
const RAYS: [number, number][] = [
  [0, 1], [0.08, 0.8], [-0.05, 0.95], [0.1, 0.76], [-0.02, 0.9], [0.06, 1],
  [-0.08, 0.8], [0.03, 0.93], [-0.06, 0.84], [0.09, 0.97], [-0.03, 0.78],
]

// distance from p to the segment a-b, and how far along it (0..1) the nearest point is
const segment = (px: number, py: number, bx: number, by: number) => {
  const len2 = bx * bx + by * by || 1e-6
  const t = Math.max(0, Math.min(1, (px * bx + py * by) / len2))
  return { d: Math.hypot(px - t * bx, py - t * by), t }
}

const drawClaude = (f: Face, small: boolean): Cell[][] => {
  const m = small ? SPARK.mini : SPARK.big
  const mood = f.mood
  const fr = f.frame
  const N = m.n
  const R = N / 2 - 0.3
  const [mx, my] = m.margin
  const W = N + 2 * mx
  const H = N + 2 * my
  const K = RAYS.length
  const TAU = 2 * Math.PI

  // turning, in turns: idle drifts round, coding and happy spin, tests wobble, sad and asleep stay still
  const rot =
    mood === 'idle' ? fr * 0.008
    : mood === 'code' ? fr * 0.045
    : mood === 'happy' ? fr * 0.035
    : mood === 'think' ? fr * 0.005
    : mood === 'read' ? fr * 0.01
    : mood === 'test' ? 0.03 * Math.sin(fr * 1.3)
    : mood === 'love' ? fr * 0.004
    : 0
  // each ray's stretch: idle breathes (one breath every 4s), thinking sends a wave round the ring
  const stretch = (k: number) =>
    mood === 'think' ? 0.72 + 0.28 * (0.5 + 0.5 * Math.sin(fr * 1.1 - (k * TAU) / K))
    : mood === 'sleep' ? 0.5 + 0.04 * Math.sin((fr * TAU) / 12)
    : mood === 'shock' ? 1.06
    : mood === 'sad' ? 0.86
    : mood === 'happy' ? 0.95 + 0.05 * Math.sin(fr * 1.6 + k)
    : 0.93 + 0.07 * Math.sin((fr * TAU) / 8)
  const droop = mood === 'sad' ? 0.55 : 0 // sad: the rays sag toward the floor

  // where it sits in its corner: idle wanders a figure eight, happy hops, shock shakes
  const ox =
    mood === 'idle' ? Math.round((mx - 1) * Math.sin((fr * TAU) / 24))
    : mood === 'shock' ? (fr % 2 ? 1 : -1)
    : mood === 'test' ? Math.round(Math.sin(fr * 1.3))
    : 0
  const oy =
    mood === 'idle' ? Math.round(my * 0.6 * Math.sin((fr * TAU) / 12))
    : mood === 'happy' ? -Math.round(my * Math.abs(Math.sin((fr * TAU) / 4)))
    : mood === 'sleep' ? my
    : 0
  const cx = (W - 1) / 2 + ox
  const cy = (H - 1) / 2 + oy

  // the tip of each ray, relative to the centre
  const tips = RAYS.map(([off, len], k) => {
    const a = ((k + off) / K + rot) * TAU
    const L = R * len * stretch(k)
    let tx = Math.cos(a) * L
    let ty = Math.sin(a) * L + droop * L * (1 - Math.abs(Math.sin(a)) * 0.5)
    const s = L / (Math.hypot(tx, ty) || 1)
    tx *= s
    ty *= s
    return [tx, ty] as const
  })
  // reading: a highlight walks round the rays; thinking: the stretched ones glow
  const lit = mood === 'read' ? fr % K : -1

  const grid: string[][] = Array.from({ length: H }, () => Array<string>(W).fill('.'))
  const SUB = [-1 / 3, 0, 1 / 3]
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let cover = 0
      let hit = -1
      for (const sy of SUB)
        for (const sx of SUB) {
          const px = x + sx - cx
          const py = y + sy - cy
          if (Math.hypot(px, py) < m.width * 1.3) {
            cover++
            continue
          }
          for (let k = 0; k < K; k++) {
            const [tx, ty] = tips[k]!
            const { d, t } = segment(px, py, tx, ty)
            // the ray narrows a little toward its round tip
            if (d <= m.width * (1.15 - 0.3 * t)) {
              cover++
              hit = k
              break
            }
          }
        }
      if (cover >= 4) grid[y]![x] = hit === lit && hit >= 0 ? 'H' : mood === 'think' && hit >= 0 && stretch(hit) > 0.93 ? 'H' : 'O'
      else if (cover >= 2) grid[y]![x] = 'o'
    }

  const dot = (x: number, y: number, ch: string, over = false) => {
    const xi = Math.round(x)
    const yi = Math.round(y)
    if (grid[yi]?.[xi] !== undefined && (over || grid[yi]![xi] === '.')) grid[yi]![xi] = ch
  }
  if (mood === 'happy' || mood === 'code')
    for (let i = 0; i < (mood === 'happy' ? 5 : 2); i++) dot(Math.floor(hash01(i, fr) * W), Math.floor(hash01(fr, i) * H), 'Z')
  if (mood === 'sleep')
    for (let i = 0; i < 6; i++) if ((fr + i) % 3) dot(Math.floor(hash01(i, 7) * W), Math.floor(hash01(7, i) * (H - my * 2)), 'F')
  if (mood === 'love')
    for (let i = 0; i < 4; i++) dot(i % 2 ? W - 1 - (i >> 1) : i >> 1, H - 1 - ((fr + i * 5) % H), 'P', true)
  if (mood === 'sad')
    for (let i = 0; i < 4; i++) dot(cx - N / 3 + hash01(i, 3) * (N * 0.66), (fr * 2 + i * 4) % H, 'R')

  const flash = mood === 'shock' && fr % 2 === 1
  const main =
    flash ? '#ffffff'
    : mood === 'sad' ? '#a07a6c'
    : mood === 'sleep' ? '#8a5a48'
    : mood === 'love' ? '#ff7aa8'
    : mood === 'test' && fr % 2 ? '#e8a03c'
    : '#d97757'
  const paint: Record<string, string> = {
    O: main,
    o: flash ? '#d0d0d0' : mood === 'love' ? '#c2477a' : mood === 'sleep' ? '#5e3e32' : '#a8583f',
    H: '#f5b393',
    Z: fr % 2 ? '#fff6a8' : '#ffffff',
    F: '#c8d0e0',
    P: '#ff7aa8',
    R: '#6fb6ff',
  }
  return toCells(W, H, (x, y) => paint[grid[y]?.[x] ?? '.'], `claude:${small}`)
}

const drawCat = (f: Face, v: Variant, small: boolean): Cell[][] => {
  if (v.name === 'mogo') return drawMogo(f, small)
  if (v.name === 'claude') return drawClaude(f, small)
  if (small && v.mini) return drawCat(f, v.mini, false)
  const look = LOOKS[f.mood]
  const isBlink = f.blink && f.mood !== 'sleep' && f.mood !== 'happy' && f.mood !== 'love'
  const eyeName = isBlink ? 'shut' : (look.eyes[f.frame % look.eyes.length] ?? 'idle')
  const W = v.body[0]?.length ?? 0
  const H = v.body.length + PAD
  const sprite = v.body.map(row => row.split(''))

  // antenna tips sway outward and back every 2s
  const spread = Math.floor(f.frame / 4) % 2
  const top = v.body[0]?.split('') ?? []
  const tips: string[] = top.map(() => '.')
  top.forEach((c, x) => {
    const nx = x < W / 2 ? x - spread : x + spread
    if (c !== '.' && nx >= 0 && nx < W) tips[nx] = c
  })
  if (v.sway !== false) sprite[0] = tips

  if (v.face !== false) {
    v.eyes.forEach(([x0, y0]) => {
      ;(EYES[eyeName] ?? EYES.idle!).forEach((row, dy) => {
        row.split('').forEach((p, dx) => {
          const line = sprite[y0 + dy]
          if (line) line[x0 + dx] = p
        })
      })
    })
    const [mx, my] = v.mouth
    ;(MOUTHS[look.mouth] ?? MOUTHS.cat!).forEach((row, dy) => {
      row.split('').forEach((p, dx) => {
        const line = sprite[my + dy]
        if (line && p === 'M') line[mx + dx] = 'M'
      })
    })
  }
  // art with its own face shuts its eyes for blinks and sleep
  if (v.blink && (isBlink || f.mood === 'sleep'))
    v.blink.forEach(([x, y, ch]) => {
      const line = sprite[y]
      if (line) line[x] = ch
    })
  v.pose?.(sprite, f)

  // mini: halve the sprite, each 2x2 block becoming one pixel. Face features win
  // over fur so the face survives; a block stays empty only when 3 of 4 pixels are.
  let grid = sprite
  let W2 = W
  let H2 = H
  if (small) {
    const RANK = 'RCEPMTWXHBY'
    grid = []
    for (let y = 0; y < v.body.length; y += 2) {
      const out: string[] = []
      for (let x = 0; x < W; x += 2) {
        const px = [sprite[y]?.[x], sprite[y]?.[x + 1], sprite[y + 1]?.[x], sprite[y + 1]?.[x + 1]]
        const solid = px.filter((c): c is string => c !== undefined && c !== '.')
        const feature = [...RANK].find(r => solid.includes(r))
        out.push(solid.length < 2 ? '.' : (feature ?? solid[0]!))
      }
      grid.push(out)
    }
    W2 = grid[0]?.length ?? 0
    H2 = grid.length
  }
  if (small && v.miniEyes)
    v.miniEyes.at.forEach(([x, y]) => {
      const line = grid[y]
      if (line) line[x] = isBlink || f.mood === 'sleep' ? 'F' : v.miniEyes!.ch
    })

  // breathing: everything above the bottom two rows settles one pixel; the feet stay planted
  if (!v.aligned && look.breath[f.frame % look.breath.length]) {
    const keep = 2
    const k = grid.length - keep
    const blank = (grid[0] ?? []).map(() => '.')
    grid = [blank, ...grid.slice(0, k - 1), ...grid.slice(k)]
  }

  if (v.outline) {
    grid = outlined(grid)
    W2 += 2
    H2 += 2
  }

  // aligned art can't breathe a pixel, so it bops: four spare source rows (one character row after the 3-in-4
  // squeeze), above it at rest and below it on a breath beat, so it hops up a character and settles back
  if (v.aligned) {
    const spare = Array.from({ length: 4 }, () => Array<string>(W2).fill('.'))
    const n = look.breath.length
    const hop = !!look.breath[f.frame % n] && !look.breath[(f.frame + n - 1) % n] // a quick hop on the beat, then down
    grid = hop ? [...grid, ...spare] : [...spare, ...grid]
    H2 += 4
  }

  const [mx0, my0] = look.motion[f.frame % look.motion.length] ?? [0, 0]
  // sideways jitter is too much at half width; keep only the bob
  const sx = small || v.aligned ? 0 : mx0
  const sy = my0
  const paint = spritePaint(f, v, look)
  return toCells(W2, H2, (x, y) => paint[grid[y - sy]?.[x - sx] ?? '.'], `${v.name}:${small}`)
}

// outline: pad one pixel all round, then every empty pixel touching the sprite becomes O
const outlined = (grid: string[][]): string[][] => {
  const blankRow = Array<string>((grid[0]?.length ?? 0) + 2).fill('.')
  const padded = [blankRow, ...grid.map(row => ['.', ...row, '.']), [...blankRow]]
  const solid = (y: number, x: number) => {
    const c = padded[y]?.[x]
    return c !== undefined && c !== '.' && c !== 'O'
  }
  return padded.map((row, y) =>
    row.map((c, x) => (c === '.' && (solid(y - 1, x) || solid(y + 1, x) || solid(y, x - 1) || solid(y, x + 1)) ? 'O' : c)),
  )
}

// the colour of each sprite letter: the cat's palette, then the look's own colours over it
const spritePaint = (f: Face, v: Variant, look: Look): Record<string, string | undefined> => ({
  G: v.skin ? (v.skin[f.mood] ?? v.skin.idle!) : (SKIN[f.mood] ?? '#8fd14f'),
  D: '#5a9a2a',
  A: '#7cc243',
  L: '#b6e88a',
  T: look.tip,
  E: '#1b2412',
  W: '#ffffff',
  P: '#ff9db0',
  M: '#2f4a1c',
  C: f.frame % 2 ? '#2aa6d6' : '#7fe3ff',
  R: '#ff4d6d',
  // dggL's LED band: one colour at a time, cycling round the wheel like the emote; asleep it glows dim
  X: hslHex((f.frame * 40) % 360, 1, f.mood === 'sleep' ? 0.3 : 0.6),
  O: v.outline,
  ...v.paint,
  // the heart flashes pink when petted, whatever colour the look gives it
  H: f.mood === 'love' && f.frame % 2 ? '#ff7aa8' : (v.paint?.H ?? '#e8193c'),
})

// ---------------------------------------------------------------- his lines
const pick = (xs: string[]) => xs[Math.floor(Math.random() * xs.length)] ?? ''

const GLORP = {
  hello: ['glorp.', 'glorp glorp. (hello)', 'i have landed. what are we building', 'greetings, earth programmer.'],
  wake: ['glorp?? i was charging my antennae', 'mrrp. awake. mostly.'],
  fed: ['nom. prompts are delicious on this planet', 'glorp! fuel received'],
  think: ['glorp...', 'consulting the mothership...', 'antennae tingling. thinking.', 'hmm. hm. hmmm.'],
  read: ['scanning earth files...', 'reading. very slowly. with my eyes.', 'what is this human code'],
  code: ['typing with my toe beans', 'writing earth code. glorp.', 'tap tap tap'],
  agent: ['summoning more glorps', 'sending a probe'],
  web: ['asking the earth internet', 'downloading knowledge. glorp.'],
  test: ['running tests. antennae crossed.', 'the tests... they are happening'],
  push: ['PUSHING TO MAIN. that goes live, earthling!!', 'GLORP. straight to production??'],
  bash: ['beep. boop. glorp.', 'poking the terminal', 'running earth commands'],
  denied: ['they said no. glorp :('],
  testFail: ['tests failed. sad glorp noises', 'red. so much red. mrrp.'],
  error: ['oh no. it broke.', 'glorp... error...', 'that was not supposed to happen'],
  testPass: ['ALL GREEN. like me. glorp!!', 'tests pass! victory purr'],
  pushed: ['shipped! live in ~10 earth minutes'],
  committed: ['committed. very official. glorp.'],
  done: ['done. glorp.', 'your turn, earthling', 'mission complete :3', 'mrrp. what next'],
  pet: ['purrrrrglorp', ':3', 'antennae wiggling happily', 'you may continue petting'],
  sleep: ['zzz... glorp... zzz'],
  levelUp: ['glorp grew to level'],
  mini: ['smol glorp mode'],
  big: ['BIG GLORP'],
  restyle: ['new look. glorp!', 'shapeshifting complete', 'do you like this one?'],
}
type Lines = typeof GLORP

// the living planet: slow, grand, always in the third person
const MOGO: Lines = {
  hello: ['mogo does not socialize. mogo will make an exception.', 'a small planet has entered your orbit.', 'mogo is here. mogo turns toward you.'],
  wake: ['mogo stirs. the forests rustle.', 'mogo was not asleep. mogo was rotating.'],
  fed: ['mogo absorbs your words like sunlight.', 'nourishment received. the forests grow.'],
  think: ['mogo ponders.', 'mogo consults the core.', 'a weather system of thought is forming.', 'mogo is thinking at planetary speed.'],
  read: ['mogo surveys the files from orbit.', 'mogo reads. slowly. at the speed of continents.', 'scanning the surface...'],
  code: ['mogo reshapes the land.', 'tectonic edits in progress.', 'mogo writes. continents shift.'],
  agent: ['mogo dispatches a satellite.', 'mogo summons the corps.'],
  web: ['mogo listens to the signals of the cosmos.', 'searching the outer systems.'],
  test: ['mogo awaits the verdict of the tests.', 'the tests orbit. mogo watches.'],
  push: ['TO MAIN?? this changes the orbit of everything.', 'mogo braces for impact. it goes live.'],
  bash: ['mogo rumbles the terminal.', 'seismic commands issued.', 'the core obeys.'],
  denied: ['mogo was refused. mogo accepts this. slowly.'],
  testFail: ['the tests have failed. a storm gathers.', 'red. like a dying star.'],
  error: ['a quake. something broke.', 'mogo felt that.', 'that was not in the forecast.'],
  testPass: ['all green. like mogo.', 'the tests pass. the forests sing.'],
  pushed: ['it is done. live in ten rotations of your minute hand.'],
  committed: ['committed to the planetary record.'],
  done: ['mogo has finished.', 'your turn, small one.', 'the work is done. mogo rests.', 'mogo awaits.'],
  pet: ['mogo is... fond of this.', 'the forests ripple happily.', 'a warm breeze crosses mogo.', 'you may continue. mogo permits it.'],
  sleep: ['zzz... mogo dreams of nebulae... zzz'],
  levelUp: ['mogo grew to level'],
  mini: ['mogo, compact.'],
  big: ['MOGO, FULL SIZE.'],
  restyle: ['mogo has returned to orbit.'],
}

// the spark: cheerful, a little earnest, very into your code
const CLAUDE: Lines = {
  hello: ['hi! what are we making today?', 'spark online. ready when you are.', 'hello! ✻'],
  wake: ['oh! hi. i was just recharging my rays.', "i'm up! i'm up."],
  fed: ['ooh, a prompt. thank you!', 'context received. delicious.'],
  think: ['thinking...', 'pondering...', 'considering a few approaches...', 'hmm, let me reason about this.'],
  read: ['reading the code...', 'getting some context first.', 'let me look at that file.'],
  code: ['making the edit.', 'writing code. rays spinning.', 'tidy little diff incoming.'],
  agent: ['sending out a subagent.', 'splitting off a little spark to help.'],
  web: ['checking the docs online.', 'searching the web...'],
  test: ['running the tests. fingers crossed (i have no fingers).', 'moment of truth...'],
  push: ['pushing to main! that goes live!', 'straight to production. deep breath.'],
  bash: ['running a command.', 'poking the shell.', 'beep boop, terminal time.'],
  denied: ["no worries, i won't run that."],
  testFail: ['tests failed. let me look at why.', 'hm. red. we can fix this.'],
  error: ['that errored. let me take a look.', 'oops. reading the error...', "that didn't go how i expected."],
  testPass: ['all tests pass! ✻', 'green across the board!'],
  pushed: ['shipped! live in about 10 minutes.'],
  committed: ['committed. nice and tidy.'],
  done: ['done! anything else?', 'your turn!', 'all finished. ✻', 'what next?'],
  pet: ['aw, thank you.', 'rays tingling happily.', '✻ ✻ ✻', 'this is very nice. keep going.'],
  sleep: ['zzz... dreaming in tokens... zzz'],
  levelUp: ['spark grew to level'],
  mini: ['compact spark mode.'],
  big: ['BIG SPARK.'],
  restyle: ['claude mode! ✻', 'hi, it me. the spark.'],
}

// dggL: a friendly chatter, all hearts
const DGGL: Lines = {
  hello: ['dggL', 'hi chat dggL', 'dggL dggL dggL', 'oh hey, a stream!'],
  wake: ['huh?? was i timed out', "i'm here i'm here dggL"],
  fed: ['dggL thanks for the prompt', 'ooh content'],
  think: ['hmmm...', 'chat is thinking...', 'cooking...', 'let him cook'],
  read: ['reading the docs (rare)', 'checking the sources...', 'reading chat... i mean the code'],
  code: ['typing in chat', 'writing code dggL', 'tap tap tap'],
  agent: ['calling in the mods', 'sending a chatter'],
  web: ['googling it real quick', 'checking the wiki'],
  test: ['running the tests... chat pray', 'tests running, hands off'],
  push: ['PUSHING TO MAIN, chat it goes live!!', 'straight to prod?? dggL'],
  bash: ['running a command', 'poking the terminal', 'beep boop'],
  denied: ['ok ok, not running that'],
  testFail: ['tests failed... sadge', 'red chat. so much red.'],
  error: ['uh oh. it broke.', 'that errored chat', 'not like this'],
  testPass: ['ALL GREEN dggL', 'tests pass! W'],
  pushed: ['shipped! dggL'],
  committed: ['committed dggL'],
  done: ['done! dggL', 'your turn', 'gg', 'what next chat?'],
  pet: ['dggL', 'dggL dggL', 'aww dggL', 'more pets pls'],
  sleep: ['zzz... dggL... zzz'],
  levelUp: ['dggL grew to level'],
  mini: ['smol dggL'],
  big: ['BIG dggL'],
  restyle: ['dggL', 'hi chat! dggL'],
}

const LINES: Record<string, Lines> = { mogo: MOGO, claude: CLAUDE, dggL: DGGL }

// the mascots: `b` switches between them; only glorp has several looks, which `s` cycles
const BUDDIES: { name: string; looks: string[] }[] = [
  { name: 'glorp', looks: ['classic', 'chonk', 'antenna', 'derp', 'smol'] },
  { name: 'mogo', looks: ['mogo'] },
  { name: 'claude', looks: ['claude'] },
  { name: 'dggL', looks: ['dggL'] },
]
const lookIndex = (name: string) => Math.max(0, VARIANTS.findIndex(v => v.name === name))
const buddyOf = (look: string) => BUDDIES.find(b => b.looks.includes(look)) ?? BUDDIES[0]!
const lines = async ($: EngineInterface): Promise<Lines> =>
  LINES[VARIANTS[(await read($, variant)) % VARIANTS.length]?.name ?? ''] ?? GLORP

const level = (xp: number) => 1 + Math.floor(Math.sqrt(xp / 10))

const HOUR = 3600_000
// full belly right after a prompt, empty after 8 hours without one
const belly = (fedAt: number, now: number) =>
  fedAt === 0 ? 0 : Math.max(0, 5 - Math.floor((now - fedAt) / (1.6 * HOUR)))

async function say($: EngineInterface, mood: Mood, line: string) {
  const now = await $.clock.now()
  await update($, face, f => ({ ...f, mood, line, blink: false, since: now, shown: 0 }))
}

async function gainXp($: EngineInterface, n: number) {
  const before = level((await read($, pet)).xp)
  await update($, pet, p => ({ ...p, xp: p.xp + n }))
  const after = level((await read($, pet)).xp)
  if (after > before) $.ui.toast(`${pick((await lines($)).levelUp)} ${after}!`)
}

// one tick every 125ms: the typewriter moves on every tick, the body every fourth
async function tick($: EngineInterface, n: number) {
  const f = await read($, face)
  const now = await $.clock.now()
  const isTyping = f.shown < f.line.length
  const isFrame = n % 4 === 0
  if (!isTyping && !isFrame) return

  let next: Face = isTyping ? { ...f, shown: Math.min(f.line.length, f.shown + 2) } : f
  if (isFrame) {
    // the counter wraps after ~5 days, so Mogo's spin never jumps in a normal session
    next = { ...next, frame: (f.frame + 1) % 960_000, blink: !f.blink && Math.random() < 0.15 }
    if (f.mood !== 'sleep' && now - f.since > 10 * 60_000) {
      next = { ...next, mood: 'sleep', line: pick((await lines($)).sleep), shown: 0, blink: false }
    }
  }
  await update($, face, () => next)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const saved = (await $.store.get('pet')) as Pet | undefined
    if (saved) await update($, pet, () => saved)
    const savedVariant = Number((await $.store.get('variant')) ?? 0)
    await update($, variant, () => (Number.isFinite(savedVariant) ? savedVariant : 0))
    // a new look is shown once, the first time it loads (0.4.0 claude, 0.5.0 dggL); `s` then cycles as usual
    for (const [look, key] of [['claude', 'claudeIntro'], ['dggL', 'dgglIntro']] as const) {
      if (await $.store.get(key)) continue
      const at = VARIANTS.findIndex(v => v.name === look)
      await update($, variant, () => at)
      await $.store.set('variant', at)
      await $.store.set(key, true)
    }
    const savedMini = await $.store.get('mini')
    await update($, mini, () => (typeof savedMini === 'boolean' ? savedMini : true))
    await say($, 'idle', pick((await lines($)).hello))

    let n = 0
    $.clock.every(125, () => {
      n += 1
      void tick($, n)
    })

    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    const f = await read($, face)
    const now = await $.clock.now()
    const wasHungry = belly((await read($, pet)).fedAt, now) <= 1
    await update($, pet, p => ({ ...p, fedAt: now }))
    await gainXp($, 1)
    await $.store.set('pet', await read($, pet))
    await say($, 'think', pick(f.mood === 'sleep' ? (await lines($)).wake : wasHungry ? (await lines($)).fed : (await lines($)).think))
    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    const t = e.tool
    let cmd = ''
    if (e.tool === 'Bash') cmd = e.command
    const isTest = /pytest|npm test|jest|vitest/.test(cmd)
    const isPush = /git push/.test(cmd)

    if (t === 'Read' || t === 'Grep' || t === 'Glob') await say($, 'read', pick((await lines($)).read))
    else if (t === 'Edit' || t === 'Write' || t === 'NotebookEdit') await say($, 'code', pick((await lines($)).code))
    else if (t === 'Agent') await say($, 'happy', pick((await lines($)).agent))
    else if (t === 'WebSearch' || t === 'WebFetch') await say($, 'read', pick((await lines($)).web))
    else if (isTest) await say($, 'test', pick((await lines($)).test))
    else if (isPush) await say($, 'shock', pick((await lines($)).push))
    else if (t === 'Bash') await say($, 'code', pick((await lines($)).bash))

    const ran = await next(e)
    await gainXp($, 1)

    if (ran.deny !== undefined) await say($, 'sad', pick((await lines($)).denied))
    else if (ran.isError) await say($, 'sad', pick(isTest ? (await lines($)).testFail : (await lines($)).error))
    else if (isTest) {
      await say($, 'happy', pick((await lines($)).testPass))
      await gainXp($, 5)
    } else if (isPush) await say($, 'happy', pick((await lines($)).pushed))
    else if (/git commit/.test(cmd)) await say($, 'happy', pick((await lines($)).committed))

    return ran
  })

  on('turn.complete', async ($, e, next) => {
    const f = await read($, face)
    if (f.mood !== 'sad') await say($, 'idle', pick((await lines($)).done))
    await $.store.set('pet', await read($, pet))
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const f = await read($, face)
    const p = await read($, pet)
    const now = await $.clock.now()
    const b = belly(p.fedAt, now)
    const { Box, Button, Text } = $.ui.resolve(e)
    const v = VARIANTS[(await read($, variant)) % VARIANTS.length] ?? VARIANTS[0]!
    const buddy = buddyOf(v.name)
    const small = await read($, mini)
    const art = drawCat(f, v, small)
    const floatColor = f.mood === 'shock' ? 'cyan' : f.mood === 'love' ? '#ff4d6d' : 'gray'
    const floats = LOOKS[f.mood].float
    const float = floats[f.frame % floats.length] ?? ''
    const isTyping = f.shown < f.line.length

    return (
      <Box flexDirection="row">
        <Box flexDirection="column">
          {art.map((cells, i) => (
            <Text key={`a${i}`}>
              {cells.map((c, j) => (
                <Text key={`c${j}`} color={c.color} backgroundColor={c.bg}>
                  {c.ch}
                </Text>
              ))}
            </Text>
          ))}
        </Box>
        <Box flexDirection="column" paddingLeft={1}>
          {small ? null : <Text color={floatColor}>{float || ' '}</Text>}
          {small ? null : <Text> </Text>}
          <Text>
            <Text dimColor>{'< '}</Text>
            {f.line.slice(0, f.shown)}
            <Text dimColor>{isTyping ? '▌' : ''}</Text>
            {small && float ? <Text color={floatColor}>{` ${float}`}</Text> : null}
          </Text>
          {small ? null : <Text> </Text>}
          <Text dimColor>
            lvl {level(p.xp)} · belly {'█'.repeat(b)}
            {'░'.repeat(5 - b)} · pets {p.pets}
          </Text>
          <Box flexDirection="row">
            <Button
              key="pet"
              label="pet"
              hotkey="p"
              plain
              onPress={async () => {
                await update($, pet, x => ({ ...x, pets: x.pets + 1 }))
                await say($, 'love', pick((await lines($)).pet))
                await $.store.set('pet', await read($, pet))
              }}
            />
            <Text> </Text>
            <Button
              key="size"
              label={small ? 'size: mini' : 'size: big'}
              hotkey="z"
              plain
              onPress={async () => {
                const nextMini = !(await read($, mini))
                await update($, mini, () => nextMini)
                await $.store.set('mini', nextMini)
                const L = await lines($)
                await say($, 'happy', pick(nextMini ? L.mini : L.big))
              }}
            />
            <Text> </Text>
            <Button
              key="buddy"
              label={`buddy: ${buddy.name}`}
              hotkey="b"
              plain
              onPress={async () => {
                const i = BUDDIES.indexOf(buddyOf(VARIANTS[(await read($, variant)) % VARIANTS.length]?.name ?? ''))
                const nextBuddy = BUDDIES[(i + 1) % BUDDIES.length]!
                // glorp comes back in the look you last picked for it
                const saved = String((await $.store.get('glorpLook')) ?? '')
                const look = nextBuddy.looks.includes(saved) ? saved : nextBuddy.looks[0]!
                const nextVariant = lookIndex(look)
                await update($, variant, () => nextVariant)
                await $.store.set('variant', nextVariant)
                await say($, 'happy', pick((await lines($)).hello))
              }}
            />
            {buddy.looks.length > 1 ? <Text key="gap"> </Text> : null}
            {buddy.looks.length > 1 ? (
              <Button
                key="style"
                label={`style: ${v.name}`}
                hotkey="s"
                plain
                onPress={async () => {
                  const looks = buddyOf(VARIANTS[(await read($, variant)) % VARIANTS.length]?.name ?? '').looks
                  const at = looks.indexOf(VARIANTS[(await read($, variant)) % VARIANTS.length]?.name ?? '')
                  const look = looks[(at + 1) % looks.length]!
                  const nextVariant = lookIndex(look)
                  await update($, variant, () => nextVariant)
                  await $.store.set('variant', nextVariant)
                  await $.store.set('glorpLook', look)
                  const isSmol = look === 'smol'
                  await say(
                    $,
                    isSmol ? 'sad' : 'happy',
                    pick(isSmol ? ['guh.', 'guhhh', 'smol. tired. guh.'] : (await lines($)).restyle),
                  )
                }}
              />
            ) : null}
          </Box>
        </Box>
      </Box>
    )
  })
}
