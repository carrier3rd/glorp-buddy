// ------------------------------------------------------------------ Holmes
// Holmes, the detective owl, in his deerstalker. Three looks (owl, horned, snowy) and three colour schemes (classic,
// film noir, midnight), drawn straight in sextant pixels like the grid cats: 28x18 pixels (14x6 characters) plus a
// spare character row for the hop on the breath beat and the hat popping up when he's shocked.
//
// Every feature owns whole 2x3 characters or shares one with a single other colour, so no character ever needs a
// third colour, in any mood, frame, look or scheme: holmesBleed counts them and tests/holmes.test.ts holds it at
// zero. The eyes sit in an 8x6 box per eye (four characters by two): the pale disc, and a pupil that only ever
// shares a character with the disc (the glint is a notch of disc colour in the pupil, not a third colour). The
// tweed is checked a character at a time, the beak sits between the discs, the chevrons inside the belly.
//
// Letters: E pupil, P eye disc (owl), Y eye disc (horned, snowy), C body (owl) / belly (horned), D body (horned) /
// chevrons (owl), T belly (owl), O beak (owl), N beak (horned, snowy), A flecks (snowy), X and J tweed, B the bow,
// K the hat's peak and the horned owl's brows, F the notebook's pages, R heart. L in an eye shape is the look's lid.
import type { Face, Mood } from '../types'
import { toSextants, type Cell } from './cells'

export const HOLMES_LOOKS = ['owl', 'horned', 'snowy'] as const
export const HOLMES_SCHEMES = ['classic', 'noir', 'midnight'] as const
export type HolmesLook = (typeof HOLMES_LOOKS)[number]
export type HolmesScheme = (typeof HOLMES_SCHEMES)[number]
export const SCHEME_LABEL: Record<HolmesScheme, string> = { classic: 'classic', noir: 'film noir', midnight: 'midnight' }

const W = 28
const SPARE = 3
export const HOLMES_W = W
export const HOLMES_H = 18 + SPARE

type Art = {
  body: string[] // 18 rows, the hat drawn over it
  hat: string[] // 6 rows
  lid: string // the letter that closes over the eyes
}

// the deerstalker: a tweed dome checked a character at a time (X and J), the bow of the tied-up ear flaps on top, the
// dark peak in front. owl and snowy wear it 12 pixels wide; the horned owl's is 8, to leave room for his brows.
const HAT_WIDE = [
  '..........JJBBBBXX..........',
  '.........XJJXBBJXXJ.........',
  '........XXJJXXJJXXJJ........',
  '........JJXXJJXXJJXX........',
  '........JJXXJJXXJJXX........',
  '........JJKKKKKKKKXX........',
]
const HAT_NARROW = [
  '............BBBB............',
  '...........XJBBXJ...........',
  '..........XXJJXXJJ..........',
  '..........JJXXJJXX..........',
  '..........JJXXJJXX..........',
  '..........KKKKKKKK..........',
]

const ARTS: Record<HolmesLook, Art> = {
  // round body, pale eye discs meeting over the beak, a belly with two chevrons, ear tufts by the hat
  owl: {
    lid: 'C',
    hat: HAT_WIDE,
    body: [
      '............................',
      '............................',
      '............................',
      '......C..............C......',
      '......CC.CCCCCCCCCC.CC......',
      '......CCCCCCCCCCCCCCCC......',
      '.....CCCPPPPPCCPPPPPCCC.....',
      '....CCCPPPPPPPPPPPPPPCCC....',
      '...CCCPPPPPPPPPPPPPPPPCCC...',
      '...CCCPPPPPPPPPPPPPPPPCCC...',
      '..CCCCPPPPPPPOOPPPPPPPCCCC..',
      '..CCCCCPPPPPPOOPPPPPPCCCCC..',
      '..CCCCCCCCTTTOOTTTCCCCCCCC..',
      '..CCCCCCTTTTTTTTTTTTCCCCCC..',
      '...CCCCCTTTTTTTTTTTTCCCCC...',
      '...CCCCCTTDTTDDTTDTTCCCCC...',
      '.....CCCCCTDDTTDDTCCCCC.....',
      '........CCTTTTTTTTCC........',
    ],
  },
  // great horned owl: tall tufts standing up beside the hat, stern dark brows running into its peak, yellow discs,
  // a dark body with a paler belly
  horned: {
    lid: 'D',
    hat: HAT_NARROW,
    body: [
      '....D..................D....',
      '....DD................DD....',
      '.....DD..............DD.....',
      '......DDDDDDDDDDDDDDDD......',
      '......DKDDDDDDDDDDDDKD......',
      '......DDKKDDDDDDDDKKDD......',
      '.....DDDYYYYYDDYYYYYDDD.....',
      '....DDDYYYYYYYYYYYYYYDDD....',
      '...DDDYYYYYYYYYYYYYYYYDDD...',
      '...DDDYYYYYYYYYYYYYYYYDDD...',
      '..DDDDYYYYYYYNNYYYYYYYDDDD..',
      '..DDDDDYYYYYYNNYYYYYYDDDDD..',
      '..DDDDDDDDCCCNNCCCDDDDDDDD..',
      '..DDDDDDCCCCCCCCCCCCDDDDDD..',
      '...DDDDDCCCCCCCCCCCCDDDDD...',
      '...DDDDDCCCCCCCCCCCCDDDDD...',
      '.....DDDDDCCCCCCCCDDDDD.....',
      '........DDCCCCCCCCDD........',
    ],
  },
  // snowy owl: white with a few dark flecks, golden discs, no tufts: the cleanest silhouette
  snowy: {
    lid: 'P',
    hat: HAT_WIDE,
    body: [
      '............................',
      '............................',
      '............................',
      '............................',
      '.........PPPPPPPPPP.........',
      '........PPPPPPPPPPPP........',
      '.....PPPYYYYYPPYYYYYPPP.....',
      '....PPPYYYYYYYYYYYYYYPPP....',
      '...PPPYYYYYYYYYYYYYYYYPPP...',
      '...PPPYYYYYYYYYYYYYYYYPAP...',
      '..PPAPYYYYYYYNNYYYYYYYPPPP..',
      '..PPPPPYYYYYYNNYYYYYYPPPPP..',
      '..PPPPPPPPPPPNNPPPPPPPAPPP..',
      '..PPPPPAPPPPPPPPAPPPPPPPPP..',
      '...PPPPPPPPAPPPPPPPPPPPPP...',
      '...PPPPPPPPPPPPAPPPPPPPPP...',
      '.....PPPPAPPPPPPPPPAPPP.....',
      '........PPPPPPPPPPPP........',
    ],
  },
}

// the eyes, an 8x6 box each (left eye at x 6, right at x 14, both at y 6); '.' keeps the disc. A pupil only shares
// a character with the disc; its glint is a notch of disc colour. Shapes that look somewhere are drawn the same in
// both eyes; the others (lids, a sad droop) are mirrored for the right eye.
const EYES: Record<string, string[]> = {
  idle: ['........', '........', '...EE...', '...EE...', '........', '........'],
  left: ['........', '........', '..EE....', '..EE....', '........', '........'],
  right: ['........', '........', '....EE..', '....EE..', '........', '........'],
  up: ['........', '...EE...', '...EE...', '........', '........', '........'],
  upRight: ['........', '....EE..', '....EE..', '........', '........', '........'],
  // eyes lowered to the page: the lids come half down
  down: ['LLLLLLLL', 'LLLLLLLL', '........', '...EE...', '...EE...', '........'],
  downLeft: ['LLLLLLLL', 'LLLLLLLL', '........', '..EE....', '..EE....', '........'],
  downRight: ['LLLLLLLL', 'LLLLLLLL', '........', '....EE..', '....EE..', '........'],
  shut: ['LLLLLLLL', 'LLLLLLLL', 'LLLLLLLL', '..EEEE..', '........', '........'],
  // asleep: shut, a low lash line under the hat's brim
  sleep: ['LLLLLLLL', 'LLLLLLLL', 'LLLLLLLL', '........', '..EEEE..', '........'],
  happy: ['........', '........', '...EE...', '..E..E..', '........', '........'],
  // the lids droop at the outer corners, eyes lowered
  sad: ['LLLLLLLL', 'LLLLLLLL', 'LLLL....', '...EE...', '...EE...', '........'],
  // shocked: pinprick pupils
  wide: ['........', '........', '........', '...EE...', '........', '........'],
  heart: ['........', '..R..R..', '..RRRR..', '...RR...', '........', '........'],
}
const MIRRORED = new Set(['down', 'shut', 'sleep', 'happy', 'sad', 'wide', 'heart'])

// per mood: the eyes, cycling a frame (500ms) at a time, and the breath (a hop of a character row on a 1 after a 0)
const CALM = [0, 0, 0, 0, 0, 0, 1, 1]
const MOODS: Record<Mood, { eyes: string[]; breath: number[] }> = {
  // glances about, and once every 12 seconds a slow wink (the left eye shuts for a frame)
  idle: {
    eyes: ['idle', 'idle', 'idle', 'idle', 'left', 'left', 'idle', 'idle', 'idle', 'right', 'right', 'idle',
      'idle', 'idle', 'idle', 'idle', 'idle', 'idle', 'wink', 'idle', 'idle', 'idle', 'idle', 'idle'],
    breath: CALM,
  },
  think: { eyes: ['upRight', 'upRight', 'upRight', 'up', 'upRight', 'upRight'], breath: CALM },
  // reading his notebook: eyes along the lines
  read: { eyes: ['downLeft', 'downLeft', 'down', 'downRight', 'downRight', 'down'], breath: [1] },
  code: { eyes: ['down'], breath: CALM },
  // eyes darting left and right
  test: { eyes: ['left', 'right'], breath: [0] },
  happy: { eyes: ['happy'], breath: [0, 0, 1, 0, 0, 0] },
  sad: { eyes: ['sad'], breath: [1] },
  shock: { eyes: ['wide'], breath: [0] },
  sleep: { eyes: ['sleep'], breath: [0, 0, 0, 1, 1, 1] },
  love: { eyes: ['heart'], breath: [0, 0, 1, 0, 0, 0] },
}

// the notebook he holds while reading or writing, at his feet (x 8-19, y 15-17): a red cover (B, like the hat's
// bow) at the edges and spine, the cover's characters holding only cover and page, the lines of ink only page and ink.
// While coding the line writes itself out a pixel a frame, then he turns the page.
const BOOK = ['BFFFFBBFFFFB', 'BFEEFBBFEEFB', 'BFFFFBBFFFFB']
const INK = [10, 11, 16, 17]

const BASE: Record<string, string> = {
  E: '#0d0d10', P: '#f3efe6', Y: '#f4d35e', C: '#b8925a', D: '#7d5f36', T: '#d9c8a6', O: '#e8a33c', N: '#4a4d57',
  A: '#767a86', X: '#a3825a', J: '#6f5638', B: '#8c2f39', K: '#2a2a33', F: '#efe2c8', R: '#ff4d6d',
}
export const HOLMES_PALETTES: Record<HolmesScheme, Record<string, string>> = {
  classic: BASE,
  // black, white and greys, with a red hat band
  noir: {
    ...BASE, P: '#f0f0f0', Y: '#c8c8c8', C: '#8f8f8f', D: '#5a5a5a', T: '#c4c4c4', O: '#3a3a3a', A: '#7d7d7d', N: '#4b4b4b',
    X: '#9a9a9a', J: '#555555', B: '#b3261e', K: '#1b1b1b', F: '#dedede',
  },
  // blue and gold
  midnight: {
    ...BASE, Y: '#ffd66b', C: '#394a68', D: '#25304a', T: '#c9a25e', A: '#5e6b85', N: '#3a4560',
    X: '#4f6188', J: '#2f3b58', B: '#c9a25e', K: '#1c2332', F: '#ddd6c6',
  },
}

// Holmes's letters for a face: 28 x 21, the spare character row above him at rest and below him on a hop
export const holmesGrid = (f: Face, look: HolmesLook): string[][] => {
  const art = ARTS[look]
  const m = MOODS[f.mood]
  const isBlink = f.blink && f.mood !== 'sleep' && f.mood !== 'happy' && f.mood !== 'love'
  const eyeName = isBlink ? 'shut' : (m.eyes[f.frame % m.eyes.length] ?? 'idle')
  const n = m.breath.length
  const hop = !!m.breath[f.frame % n] && !m.breath[(f.frame + n - 1) % n]
  const top = hop ? 0 : SPARE
  const grid = Array.from({ length: HOLMES_H }, () => Array<string>(W).fill('.'))
  const stamp = (rows: string[], x0: number, y0: number, map = (c: string) => c) =>
    rows.forEach((row, dy) =>
      [...row].forEach((c, dx) => {
        const line = grid[y0 + dy]
        if (line && c !== '.' && x0 + dx >= 0 && x0 + dx < W) line[x0 + dx] = map(c)
      }),
    )
  stamp(art.body, 0, top)
  // the eyes; a wink shuts the left one only
  const lid = (c: string) => (c === 'L' ? art.lid : c)
  const left = eyeName === 'wink' ? 'shut' : eyeName
  const right = eyeName === 'wink' ? 'idle' : eyeName
  stamp(EYES[left] ?? EYES.idle!, 6, top + 6, lid)
  const r = EYES[right] ?? EYES.idle!
  stamp(MIRRORED.has(right) ? r.map(row => [...row].reverse().join('')) : r, 14, top + 6, lid)
  if (f.mood === 'read' || f.mood === 'code') {
    const book = BOOK.map(row => [...row])
    if (f.mood === 'code') {
      const written = f.frame % (INK.length + 2)
      INK.forEach((x, i) => {
        if (i >= written) book[1]![x - 8] = 'F'
      })
    }
    stamp(book.map(row => row.join('')), 8, top + 15)
  }
  // the hat: popped up a character row when shocked, pulled down over his eyes asleep
  const hatY = top + (f.mood === 'shock' ? -3 : f.mood === 'sleep' ? 3 : 0)
  stamp(art.hat, 0, hatY)
  return grid
}

// the colour (or nothing) of each pixel
export const holmesPixels = (f: Face, look: HolmesLook, scheme: HolmesScheme): (string | undefined)[][] => {
  const paint = HOLMES_PALETTES[scheme]
  return holmesGrid(f, look).map(row => row.map(c => (c === '.' ? undefined : paint[c])))
}

// how many characters would need more than two colours (always 0; the tests check every mood, frame, look and scheme)
export const holmesBleed = (f: Face, look: HolmesLook, scheme: HolmesScheme): [number, number][] => {
  const px = holmesPixels(f, look, scheme)
  const bad: [number, number][] = []
  for (let y = 0; y < HOLMES_H; y += 3)
    for (let x = 0; x < W; x += 2) {
      const seen = new Set<string | undefined>()
      for (let k = 0; k < 6; k++) seen.add(px[y + (k >> 1)]?.[x + (k % 2)])
      if (seen.size > 2) bad.push([x / 2, y / 3])
    }
  return bad
}

// how many frames before every mood's cycle repeats (the eyes, the breath and the ink)
export const HOLMES_CYCLE = 72

// the art, in sextants (the apps redraw these cells in half blocks)
export const drawHolmes = (f: Face, look: HolmesLook, scheme: HolmesScheme): Cell[][] => {
  const px = holmesPixels(f, look, scheme)
  return toSextants(W, HOLMES_H, (x, y) => px[y]?.[x])
}
