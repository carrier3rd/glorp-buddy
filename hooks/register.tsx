import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Face, Mood } from '../types'
import { toHalfBlocks, toSextants, type Cell } from './cells'
import { drawHolmes, HOLMES_LOOKS, HOLMES_SCHEMES, SCHEME_LABEL, type HolmesLook } from './holmes'
import {
  drawDuder, DUDER_LOOKS, IMAGE_KEY, IMAGE_STYLES, imageAt, imageBox, imageLookOf, isImageStyle, NATIVE_HALF_LOOKS,
  styleOfLook, type DuderLook, type ImageStyle,
} from './duder'

const face = atom({ plugin: 'glorp', key: 'face' } as const, {
  mood: 'idle',
  line: 'glorp.',
  blink: false,
  since: 0,
  shown: 0,
  frame: 0,
} as Face)
const variant = atom({ plugin: 'glorp', key: 'variant' } as const, 0)
// Holmes's colour scheme, an index into HOLMES_SCHEMES (`c` cycles it)
const scheme = atom({ plugin: 'glorp', key: 'scheme' } as const, 0)
// image mode (0.27.0): whether this terminal draws the crab as a real picture. 'probe' until the first blit answers:
// a blit taken means 'on'; one refused because the Image draws its alt (Windows Terminal, no image support) means
// 'off' for the rest of the session, and he goes back to his half blocks
type ImageMode = 'probe' | 'on' | 'off'
const imageMode = atom({ plugin: 'glorp', key: 'imageMode' } as const, 'probe' as ImageMode)
// the site the band last drew the crab's Image in (its requestId), or none; and the alt refusals seen while probing
let imageSite: string | undefined
let imageDenies = 0
// while probing, the terminal may not have answered its image query yet (the Image draws its alt meanwhile), so it
// takes this many refusals in a row (2s of ticks) to decide it has no images; once a blit was taken, one is enough
const PROBE_DENIES = 16
const ALT_DENY = /^the Image draws its alt/
// image mode's own style (0.28.0), cycled by `s` while he is a picture; '' until picked (then the tile look's match)
const imageStyle = atom({ plugin: 'glorp', key: 'imageStyle' } as const, '' as string)
// the tick the session opened at (the pop-up plays from there), and the look the band last drew his Image in: a
// blit only swaps the picture, so a new look (another box) waits for a redraw
let popupFrom = Number.NEGATIVE_INFINITY
let imageShown: string | undefined
const styleNow = (saved: string, look: DuderLook): ImageStyle => (isImageStyle(saved) ? saved : styleOfLook(look))

// ------------------------------------------------------------------ the cat
// The looks. Mogo and Claude are drawn by code (drawMogo, drawClaude); the cats are drawn in sextant pixels (grid),
// and so is Holmes, the detective owl, whose three looks live in holmes.ts;
// dggL is square-pixel art squeezed onto the sextant grid (body). Letters: G fur, D ear shade, A antenna, T antenna
// tip, L paw, P nose, E eye, W glint, M mouth; paint/skin: a look's own colours over the cat's.
type Variant = {
  name: string
  body: string[]
  eyes: [number, number][]
  mouth: [number, number]
  paint?: Record<string, string>
  skin?: Partial<Record<Mood, string>>
  blink?: [number, number, string][] // art with its own face: these pixels change colour to shut the eyes
  pose?: (sprite: string[][], f: Face) => void // draws extras for a mood (keyboard, glasses, nightcap) onto the art
  hops?: Partial<Record<Mood, number[]>> // square-pixel art: its own breath pattern per mood (it hops a character row)
  // drawn straight in sextant pixels (2x3 a character): body rows, and where its eyes (two characters each), nose
  // (two pixels) and mouth (two characters) go; GRID_EYES and GRID_MOUTHS give their shapes
  grid?: { body: string[]; eyes: [number, number][]; nose: [number, number][]; mouth: [number, number] }
}
// dggL's expressions (0.14.0): the art's eyes and smile are wiped and redrawn per mood from LOOKS (eyes cycle with
// the frame, so he glances about, looks up to think, down to type). Eyes sit in character row 15-17, the mouth in
// 17 and 19-21 (18 is squeezed out); every shape keeps each 2x3 character to two colours (face and black, or face and
// blush, or face and heart), which `node measure.mjs dggL` checks over every mood and frame.
const DGGL_EYES: Record<string, [number, number, string][]> = {
  // [x, y, letter] in source pixels; the art's own eyes are left 8-9 x 15-16 and right 19-20 x 16-17
  idle: [[8, 15, 'G'], [9, 15, 'G'], [8, 16, 'G'], [9, 16, 'G'], [19, 16, 'G'], [20, 16, 'G'], [19, 17, 'G'], [20, 17, 'G']],
  // looking left the left eye moves into the blush's character, so the blush grows up beside it (two colours)
  left: [[7, 15, 'G'], [8, 15, 'G'], [7, 16, 'G'], [8, 16, 'G'], [6, 15, 'B'], [6, 16, 'B'],
    [18, 16, 'G'], [19, 16, 'G'], [18, 17, 'G'], [19, 17, 'G']],
  right: [[9, 15, 'G'], [10, 15, 'G'], [9, 16, 'G'], [10, 16, 'G'], [20, 16, 'G'], [21, 16, 'G'], [20, 17, 'G'], [21, 17, 'G']],
  up: [[8, 15, 'G'], [9, 15, 'G'], [8, 16, 'G'], [9, 16, 'G'], [19, 15, 'G'], [20, 15, 'G'], [19, 16, 'G'], [20, 16, 'G']],
  down: [[8, 16, 'G'], [9, 16, 'G'], [8, 17, 'G'], [9, 17, 'G'], [19, 16, 'G'], [20, 16, 'G'], [19, 17, 'G'], [20, 17, 'G']],
  shut: [[8, 16, 'G'], [9, 16, 'G'], [19, 17, 'G'], [20, 17, 'G']],
  // ^ ^
  happy: [[8, 16, 'G'], [9, 15, 'G'], [10, 16, 'G'], [19, 17, 'G'], [20, 16, 'G'], [21, 17, 'G']],
  // low and tilted, inner corners up
  sad: [[8, 16, 'G'], [9, 16, 'G'], [9, 15, 'G'], [19, 17, 'G'], [20, 17, 'G'], [19, 16, 'G']],
  // big round eyes, a whole character each, with a glint
  wide: [[8, 15, 'W'], [9, 15, 'G'], [8, 16, 'G'], [9, 16, 'G'], [8, 17, 'G'], [9, 17, 'G'],
    [20, 15, 'W'], [21, 15, 'G'], [20, 16, 'G'], [21, 16, 'G'], [20, 17, 'G'], [21, 17, 'G']],
  // little hearts, the same red as the one he holds (they flash pink together when petted)
  heart: [[8, 15, 'H'], [11, 15, 'H'], [8, 16, 'H'], [9, 16, 'H'], [10, 16, 'H'], [11, 16, 'H'], [9, 17, 'H'], [10, 17, 'H'],
    [18, 15, 'H'], [21, 15, 'H'], [18, 16, 'H'], [19, 16, 'H'], [20, 16, 'H'], [21, 16, 'H'], [19, 17, 'H'], [20, 17, 'H']],
}
const span = (y: number, x0: number, x1: number): [number, number, string][] =>
  Array.from({ length: x1 - x0 + 1 }, (_, i) => [x0 + i, y, 'G'])
const DGGL_MOUTHS: Record<string, [number, number, string][]> = {
  // the art's own smile
  cat: [[11, 17, 'G'], [12, 17, 'G'], [16, 17, 'G'], [17, 17, 'G'], ...span(19, 12, 16)],
  // open-mouthed, kept off row 21 so it doesn't run into the black under his chin
  grin: [[11, 17, 'G'], [17, 17, 'G'], ...span(19, 11, 17), ...span(20, 12, 16)],
  frown: [...span(17, 13, 15), [12, 19, 'G'], [16, 19, 'G'], [11, 20, 'G'], [17, 20, 'G']],
  o: [...span(17, 13, 15), [12, 19, 'G'], [16, 19, 'G'], ...span(20, 13, 15)],
  flat: span(19, 12, 16),
  // the grin without its corners, which would share a character with the heart eyes
  beam: [...span(19, 11, 17), ...span(20, 12, 16)],
  // half a mouth to the side: thinking it over
  hmm: span(19, 14, 17),
  // a flat mouth opening to talk, kept below row 17 (which the reading glasses' bridge shares)
  chat: [...span(19, 12, 16), ...span(20, 13, 15)],
  // talking: the smile opens and shuts
  open: [[11, 17, 'G'], [16, 17, 'G'], [17, 17, 'G'], [12, 17, 'G'], ...span(19, 12, 16), ...span(20, 13, 15)],
}
const DGGL_MOUTH_OF: Partial<Record<Mood, string[]>> = {
  idle: ['cat'],
  think: ['hmm', 'hmm', 'hmm', 'flat'],
  read: ['flat'],
  code: ['cat', 'flat'],
  test: ['flat', 'flat', 'hmm', 'flat'],
  happy: ['grin'],
  sad: ['frown'],
  shock: ['o'],
  love: ['beam'],
}
// while his line types out he talks: each mouth flaps to another every 250ms
const DGGL_TALK: Record<string, string> = {
  cat: 'open', open: 'cat', grin: 'open', beam: 'chat', flat: 'chat', chat: 'flat', hmm: 'flat', frown: 'flat', o: 'flat',
}
// the in-between frames as a mood begins, 250ms each (he takes it in before the face settles)
const DGGL_ENTRY: Partial<Record<Mood, [string, string][]>> = {
  happy: [['idle', 'open'], ['shut', 'grin']],
  shock: [['shut', 'flat'], ['wide', 'flat']],
  sad: [['down', 'flat'], ['shut', 'frown']],
  love: [['happy', 'grin'], ['shut', 'beam']],
  think: [['right', 'flat'], ['up', 'flat']],
  idle: [['shut', 'cat']],
}
// dggL's clock: 250ms steps (frame and its half)
const dgglTime = (f: Face) => 2 * f.frame + (f.sub ?? 0)
const dgglFace = (s: string[][], f: Face, put: (x: number, y: number, c: string) => void,
  _row: (y: number, x0: number, x1: number, c: string) => void) => {
  // wipe the art's eyes and smile
  for (let y = 15; y <= 21; y++) for (let x = 7; x <= 21; x++) if (s[y]?.[x] === 'G') put(x, y, 'F')
  const t = dgglTime(f)
  const look = LOOKS[f.mood]
  // a blink is a quick one, the first quarter second of the frame
  const blinking = f.blink && (f.sub ?? 0) === 0 && f.mood !== 'happy' && f.mood !== 'love'
  let eyes = blinking ? 'shut' : (look.eyes[f.frame % look.eyes.length] ?? 'idle')
  const mouths = DGGL_MOUTH_OF[f.mood] ?? ['cat']
  let mouth = mouths[f.frame % mouths.length]!
  const since = f.at === undefined ? 99 : t - 2 * f.at
  const entry = DGGL_ENTRY[f.mood]?.[since]
  if (entry && since >= 0) [eyes, mouth] = entry
  else if (f.shown < f.line.length && Math.floor(f.shown / 4) % 2 === 1) mouth = DGGL_TALK[mouth] ?? mouth
  for (const [x, y, c] of DGGL_EYES[eyes] ?? DGGL_EYES.idle!) put(x, y, c)
  for (const [x, y, c] of DGGL_MOUTHS[mouth] ?? DGGL_MOUTHS.cat!) put(x, y, c)
  // sad: a tear rolls down below the left eye in a character of its own, a pixel every 250ms, onto his jacket
  if (f.mood === 'sad') {
    const y = [19, 20, 21, 23][t % 8]
    if (y !== undefined) put(8, y, 'W')
  }
}
// the heart he holds beats, a stage every 250ms: 0 as drawn, 3 swelling (its lobes push up into the outline), 4
// swelling and glowing brighter. (A shrinking heart reads as a Y at this size, so it only grows.) Only heart and
// outline pixels change, so it never bleeds. A lub-dub every 4s at rest, every 2s when happy, a pounding heart in
// love, racing when shocked, slow when sad.
const DGGL_BEAT: Partial<Record<Mood, number[]>> = {
  idle: [3, 0, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  think: [3, 0, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  test: [3, 0, 4, 0, 0, 0, 0, 0],
  happy: [3, 0, 4, 0, 0, 0, 0, 0],
  love: [0, 4, 0, 3],
  shock: [3, 0],
  sad: [3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
}
const dgglBeat = (s: string[][], f: Face) => {
  const seq = DGGL_BEAT[f.mood]
  const stage = seq ? seq[dgglTime(f) % seq.length]! : 0
  if (stage < 3) return
  for (const x of [11, 12, 15, 16]) if (s[23]?.[x] === 'G') s[23]![x] = 'H'
  if (stage === 4) for (let y = 23; y <= 29; y++) for (let x = 10; x <= 17; x++) if (s[y]?.[x] === 'H') s[y]![x] = 'J'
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
  if (f.mood !== 'sleep') dgglFace(s, f, put, row)
  dgglBeat(s, f)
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
    put(6 + 2 * ((dgglTime(f) * 3) % 10), 24, 'A')
    // hands rest on the top row of keys, two columns wide; one presses down a pixel every 250ms, the other lifts
    const left = dgglTime(f) % 2 === 0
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
    // a snore every 3s: the mouth opens wider for three quarter-seconds
    const t = dgglTime(f) % 12
    if (t >= 6 && t <= 8) row(17, 13, 16, 'G')
  }
}

const VARIANTS: Variant[] = [
  // Mogo, the living planet, is not a sprite: drawMogo paints him turning on his axis
  { name: 'mogo', body: [], eyes: [], mouth: [0, 0] },
  {
    // two antennae, pointed ears
    name: 'classic',
    body: [],
    eyes: [],
    mouth: [0, 0],
    grid: {
      body: [
        '............................',
        '......TT............TT......',
        '......TT............TT......',
        '..GG....A..........A....GG..',
        '..GDG...A..........A...GDG..',
        '..GDGG...A........A...GGDG..',
        '...GGGGGGGGGGGGGGGGGGGGGG...',
        '..GGGGGGGGGGGGGGGGGGGGGGGG..',
        '.GGGGGGGGGGGGGGGGGGGGGGGGGG.',
        '.GGGGGGGGGGGGGGGGGGGGGGGGGG.',
        '.GGGGGGGGGGGGGGGGGGGGGGGGGG.',
        '.GGGGGGGGGGGGGGGGGGGGGGGGGG.',
        '.GGGGGGGGGGGGGGGGGGGGGGGGGG.',
        '.GGGGGGGGGGGGGGGGGGGGGGGGGG.',
        '.GGGGGGGGGGGGGGGGGGGGGGGGGG.',
        '.GGGGGGGGGGGGGGGGGGGGGGGGGG.',
        '..GGGGGGGGGGGGGGGGGGGGGGGG..',
        '...GGGGGGGGGGGGGGGGGGGGGG...',
      ],
      eyes: [[6, 9], [18, 9]],
      nose: [[13, 11], [14, 11]],
      mouth: [12, 12],
    },
  },
  {
    // wide, one stubby antenna, paws
    name: 'chonk',
    body: [],
    eyes: [],
    mouth: [0, 0],
    grid: {
      body: [
        '................................',
        '...............TT...............',
        '...............TT...............',
        '....GG.........A..........GG....',
        '....GDG.........A........GDG....',
        '....GDGG.......A........GGDG....',
        '..GGGGGGGGGGGGGGGGGGGGGGGGGGGG..',
        '.GGGGGGGGGGGGGGGGGGGGGGGGGGGGGG.',
        'GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG',
        'GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG',
        'GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG',
        'GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG',
        'GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG',
        'GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG',
        'GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG',
        'GGGGLLLLGGGGGGGGGGGGGGGGLLLLGGGG',
        '.GGGLLLLGGGGGGGGGGGGGGGGLLLLGGG.',
        '..GGGGGGGGGGGGGGGGGGGGGGGGGGGG..',
      ],
      eyes: [[6, 9], [22, 9]],
      nose: [[15, 11], [16, 11]],
      mouth: [14, 12],
    },
  },
  {
    // long antennae curving in beside its ears
    name: 'antenna',
    body: [],
    eyes: [],
    mouth: [0, 0],
    grid: {
      body: [
        '............................',
        '..TT....................TT..',
        '..TT....................TT..',
        '....A..................A....',
        '.....A................A.....',
        '.....A................A.....',
        '..GG..A..............A..GG..',
        '..GDG.A..............A.GDG..',
        '..GDGG.A............A.GGDG..',
        '...GGGGGGGGGGGGGGGGGGGGGG...',
        '..GGGGGGGGGGGGGGGGGGGGGGGG..',
        '.GGGGGGGGGGGGGGGGGGGGGGGGGG.',
        '.GGGGGGGGGGGGGGGGGGGGGGGGGG.',
        '.GGGGGGGGGGGGGGGGGGGGGGGGGG.',
        '.GGGGGGGGGGGGGGGGGGGGGGGGGG.',
        '.GGGGGGGGGGGGGGGGGGGGGGGGGG.',
        '.GGGGGGGGGGGGGGGGGGGGGGGGGG.',
        '.GGGGGGGGGGGGGGGGGGGGGGGGGG.',
        '.GGGGGGGGGGGGGGGGGGGGGGGGGG.',
        '..GGGGGGGGGGGGGGGGGGGGGGGG..',
        '...GGGGGGGGGGGGGGGGGGGGGG...',
      ],
      eyes: [[6, 12], [18, 12]],
      nose: [[13, 14], [14, 14]],
      mouth: [12, 15],
    },
  },
  {
    // one eye a row lower, a bent antenna, tongue out
    name: 'derp',
    body: [],
    eyes: [],
    mouth: [0, 0],
    grid: {
      body: [
        '............................',
        '......TT..............TT....',
        '......TT..............TT....',
        '..GG....A.........A.....GG..',
        '..GDG...A..........A...GDG..',
        '..GDGG...A.........A..GGDG..',
        '...GGGGGGGGGGGGGGGGGGGGGG...',
        '..GGGGGGGGGGGGGGGGGGGGGGGG..',
        '.GGGGGGGGGGGGGGGGGGGGGGGGGG.',
        '.GGGGGGGGGGGGGGGGGGGGGGGGGG.',
        '.GGGGGGGGGGGGGGGGGGGGGGGGGG.',
        '.GGGGGGGGGGGGGGGGGGGGGGGGGG.',
        '.GGGGGGGGGGGGGGGGGGGGGGGGGG.',
        '.GGGGGGGGGGGGGGGGGGGGGGGGGG.',
        '.GGGGGGGGGGGGGGGGGGGGGGGGGG.',
        '.GGGGGGGGGGGGPPGGGGGGGGGGGG.',
        '..GGGGGGGGGGGGPGGGGGGGGGGG..',
        '...GGGGGGGGGGGGGGGGGGGGGG...',
      ],
      eyes: [[6, 9], [18, 12]],
      nose: [[13, 11], [14, 11]],
      mouth: [12, 12],
    },
  },
  {
    // one tired antenna flopped over, ears drooping down its sides
    name: 'smol',
    body: [],
    eyes: [],
    mouth: [0, 0],
    grid: {
      body: [
        '........................',
        '................TT......',
        '................TT......',
        '............A...........',
        '............A...........',
        '.............A..........',
        '....GGGGGGGGGGGGGGGG....',
        '...GGGGGGGGGGGGGGGGGG...',
        '..GGGGGGGGGGGGGGGGGGGG..',
        'DDGGGGGGGGGGGGGGGGGGGGDD',
        'DDGGGGGGGGGGGGGGGGGGGGDD',
        'DDGGGGGGGGGGGGGGGGGGGGDD',
        'DDGGGGGGGGGGGGGGGGGGGGDD',
        'DDGGGGGGGGGGGGGGGGGGGGDD',
        'DDGGGGGGGGGGGGGGGGGGGGDD',
        '..GGGGGGGGGGGGGGGGGGGG..',
        '...GGGGGGGGGGGGGGGGGG...',
        '....GGGGGGGGGGGGGGGG....',
      ],
      eyes: [[4, 9], [16, 9]],
      nose: [[11, 11], [12, 11]],
      mouth: [10, 12],
    },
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
      '.....DDBFFFFFFFFFFFFFBBBDD....',
      '......DDFFFFFFFFFFFFFFBDD.....',
      '.......DEEGGGGGGGGEEEEDDD.....',
      '.......DEEGGGGGGGGEEEEDDD.....',
      '.......DEEGHHGGHHGEEEEEDDD....',
      '......DDEEGHHHHHHGEEEEEEDD....',
      '......DDEEGHHHHHHGEEEEEEDD....',
      '.....DDEEEGGHHHHGGEEEEDEDD....',
      '.....DDEEEEGGHHGGEEEEEEEEDD...',
      '.....DEEEEEEGGGGEEEEEEEEEDD...',
      '.....DEEEEEEGGGGEEEEEEEEEDD...',
      '..............................',
    ],
    eyes: [],
    mouth: [0, 0],
    // shut eyes: the top row of each eye turns to face, leaving a line (the blush stops short of the left eye so
    // that character stays two colours)
    blink: [[8, 15, 'F'], [9, 15, 'F'], [19, 16, 'F'], [20, 16, 'F']],
    pose: dgglPose,
    // bouncy when happy or in love, a startled jump when shocked
    hops: { happy: [0, 1, 0, 1, 0, 0, 0, 0], love: [0, 1, 0, 0], shock: [0, 1] },
    // K keyboard, Q keys, A the key being pressed, N nightcap, J the heart glowing on a beat
    paint: {
      D: '#2450a4', E: '#3690ea', F: '#51e9f4', G: '#000000', B: '#ff99aa', W: '#ffffff', H: '#ff4500',
      K: '#2b2f3a', Q: '#c9ced8', A: '#ffd635', N: '#6a5cff', J: '#ff8f4d',
    },
  },
  // Holmes's three looks (0.16.0), drawn by drawHolmes. They go last: the saved look is an index into this list, so
  // everyone else's keeps its meaning.
  ...HOLMES_LOOKS.map(name => ({ name, body: [], eyes: [], mouth: [0, 0] as [number, number] })),
  // the crab (0.17.0 as the cowboy duder; since 0.26.0 the two looks copied from the Claude apps), drawn by drawDuder
  ...DUDER_LOOKS.map(name => ({ name, body: [], eyes: [], mouth: [0, 0] as [number, number] })),
]
const isHolmes = (name: string): name is HolmesLook => (HOLMES_LOOKS as readonly string[]).includes(name)
const isDuder = (name: string): name is DuderLook => (DUDER_LOOKS as readonly string[]).includes(name)


// the grid cats' eyes and mouths: two characters each (4x3 sextant pixels), each character holding at most two
// colours whatever the fur (G lid, E eye, W glint, C glow, R heart; M mouth, '.' keeps the fur)
const GRID_EYES: Record<string, string[]> = {
  idle: ['EEEE', 'EEWE', 'EEEE'],
  left: ['EEEE', 'EWEE', 'EEEE'],
  right: ['EEEE', 'EEEW', 'EEEE'],
  up: ['EEWE', 'EEEE', 'EEEE'],
  down: ['GGGG', 'EEEE', 'EEEE'],
  shut: ['GGGG', 'GGGG', 'EEEE'],
  happy: ['GEEG', 'EGGE', 'GGGG'],
  sad: ['GGGG', 'GGEE', 'EEEE'],
  wide: ['CCCC', 'CEEC', 'CCCC'],
  heart: ['RGGR', 'RRRR', 'GRRG'],
}
const GRID_MOUTHS: Record<string, string[]> = {
  cat: ['M..M', '.MM.', '....'],
  grin: ['MMMM', 'MMMM', '.MM.'],
  frown: ['.MM.', 'M..M', '....'],
  o: ['.MM.', 'M..M', '.MM.'],
  flat: ['....', 'MMMM', '....'],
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
// ------------------------------------------------------------------ sextants and half blocks: see cells.ts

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
// Around and over him: Z sparkle, F star, P heart, R rain, C storm cloud,
// A aurora (a, its other shade), U ship, V ship's trail.
// Drawing straight onto the sextant grid: a look made by code (Mogo, Claude) samples its shapes once per sextant pixel
// (columns 0.5 wide, rows 0.667 tall, so a square-pixel design's y is scaled by 4/3) and goes to toSextants with no
// squeeze or alignment, so it knows exactly where each character's 2x3 block is. Its extras then go through cleanPut,
// which only places a pixel if its character still has at most two colours.
const cellKinds = (grid: string[][], x: number, y: number) => {
  const x0 = x - (x % 2)
  const y0 = y - (y % 3)
  const kinds = new Set<string>()
  for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) kinds.add(grid[y0 + j]?.[x0 + i] ?? '.')
  return kinds
}
const cleanPut = (grid: string[][], x: number, y: number, ch: string) => {
  const xi = Math.round(x)
  const yi = Math.round(y)
  if (grid[yi]?.[xi] === undefined) return
  const was = grid[yi]![xi]!
  grid[yi]![xi] = ch
  if (cellKinds(grid, xi, yi).size > 2) grid[yi]![xi] = was
}
const gridCells = (W: number, H: number, paint: Record<string, string | undefined>, grid: string[][]) =>
  toSextants(W, H, (x, y) => paint[grid[y]?.[x] ?? '.'])

const PLANET = {
  big: {
    n: 22,
    band: 5.4, // half the band's height, in pixels
    tilt: 1, // the band rises and falls this much round the planet
    margin: [3, 2] as [number, number], // room around him for weather, sparkles, hearts and the ship: [x, y] pixels
    // drawn in sextant pixels to sit exactly in the band's three character rows, four characters wide: the white
    // disc's corners are band (.), and no character mixes band, disc and emblem
    heart: [
      '.XXXXXX.',
      'XXXXXXXX',
      'XXYXXYXX',
      'XYYYYYYX',
      'XYYYYYYX',
      'XXYYYYXX',
      'XXXYYXXX',
      'XXXXXXXX',
      '.XXXXXX.',
    ],
    emblem: [
      '.XXXXXX.',
      'XXYYYYXX',
      'XXYYYYXX',
      'XXYXXYXX',
      'XXYXXYXX',
      'XXYXXYXX',
      'XXYYYYXX',
      'XXYYYYXX',
      '.XXXXXX.',
    ],
    clouds: [[5, 1], [6, 1], [30, 2], [31, 2], [50, 19], [51, 19], [12, 18], [40, 20]] as [number, number][],
  },
}
// a fixed pseudo-random number in [0, 1) for (i, j): sparkles and stars land in the same places each time
const hash01 = (i: number, j: number) => (((Math.imul(i + 1, 73856093) ^ Math.imul(j + 1, 19349663)) >>> 0) % 1000) / 1000

const IDLE_HOLD = 8 // idle: after each turn he stops for 4s, emblem toward you, and charges it

const drawMogo = (f: Face): Cell[][] => {
  const m = PLANET.big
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
  const TAU = 2 * Math.PI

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

  // drawn on the sextant grid (see cleanPut): Hd rows of 0.667-wide pixels; square row Y = (y + 0.5) * sy2 - 0.5
  const Hd = 3 * Math.round((H * 0.75) / 3)
  const sy2 = H / Hd
  const sq = (y: number) => (y + 0.5) * sy2 - 0.5
  const pc = c + mx // his centre, square pixels
  const pr = c + my
  const grid: string[][] = Array.from({ length: Hd }, () => Array<string>(W).fill('.'))
  const on = (x: number, y: number) => Math.hypot(x - pc, sq(y) - pr) <= R - 0.2
  const cellOn = (x0: number, y0: number) => {
    for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) if (!on(x0 + i, y0 + j)) return false
    return true
  }
  const each = (fn: (x0: number, y0: number) => void) => {
    for (let y0 = 0; y0 < Hd; y0 += 3) for (let x0 = 0; x0 < W; x0 += 2) fn(x0, y0)
  }
  const recolor = (x0: number, y0: number, map: (ch: string) => string) => {
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 2; i++) {
        const ch = grid[y0 + j]?.[x0 + i]
        if (ch !== undefined && ch !== '.') grid[y0 + j]![x0 + i] = map(ch)
      }
  }

  // the planet: pale poles, the band in whole character rows (rippling a character at a time while coding)
  each((x0, y0) => {
    const ripple = mood === 'code' ? Math.round(Math.sin(x0 * 0.8 + fr)) * 1.4 : 0
    const band = Math.abs(sq(y0 + 1) - pr) <= m.band + ripple
    for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) if (on(x0 + i, y0 + j)) grid[y0 + j]![x0 + i] = band ? 'B' : 'S'
  })
  // clouds drift on the poles with his turning: a character-wide puff, only in characters wholly on the planet
  const lonX = (col: number) => pc + R * Math.sin(((col - spin) / L) * TAU) // where longitude col shows on screen
  const facing = (col: number) => Math.cos(((col - spin) / L) * TAU) > 0.2
  for (const [col0, row] of m.clouds) {
    const col = mood === 'think' ? (col0 + fr) % L : col0
    if (!facing(col)) continue
    const x0 = 2 * Math.floor(lonX(col) / 2)
    const y0 = 3 * Math.floor((row * (Hd / H)) / 3)
    if (!cellOn(x0, y0) || grid[y0 + 1]?.[x0] !== 'S' || grid[y0 + 1]?.[x0 + 1] !== 'S') continue
    grid[y0 + 1]![x0] = 'K'
    grid[y0 + 1]![x0 + 1] = 'K'
  }
  // the emblem faces you at longitude 0: placed on even columns over the band; characters on the limb stay band
  if (facing(0)) {
    const ex = 2 * Math.round((lonX(0) - art[0]!.length / 2) / 2)
    const ey = 3 * Math.round((pr / sy2 - 0.5 - (art.length - 1) / 2) / 3)
    for (let j = 0; j < art.length; j += 3)
      for (let i = 0; i < art[0]!.length; i += 2) {
        if (!cellOn(ex + i, ey + j)) continue
        for (let jj = 0; jj < 3; jj++)
          for (let ii = 0; ii < 2; ii++) {
            const ch = art[j + jj]?.[i + ii]
            if (ch && ch !== '.') grid[ey + j + jj]![ex + i + ii] = ch
          }
      }
  }
  // light from the front right leaves his left edge in shadow, a character at a time; asleep he is all night side
  each((x0, y0) => {
    const nx = (x0 + 1 - pc) / R
    const ny = (sq(y0 + 1) - pr) / R
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny))
    if (mood === 'sleep' || 0.45 * nx + 0.89 * nz < 0.05) recolor(x0, y0, ch => ch.toLowerCase())
  })

  // what happens on and around him: every extra pixel goes through cleanPut, which keeps each character to two colours
  const dot = (x: number, y: number, ch: string) => cleanPut(grid, x, y / sy2, ch)
  if (mood === 'idle' && !charging && Math.floor(fr / (L + IDLE_HOLD)) % 2 === 1) {
    // every other turn, a ship flies past above him, trailing fire
    const sx = 2 * Math.round(((idleTurn * 1.5) % (W + 6) - 3) / 2)
    dot(sx, 0, 'U')
    dot(sx - 1, 0, 'V')
    dot(sx - 2, 0, 'V')
  }
  if (mood === 'read') {
    // a scan sweeps down him a character row at a time, lighting poles and band
    const y0 = 3 * (fr % (Hd / 3))
    for (let x0 = 0; x0 < W; x0 += 2) recolor(x0, y0, ch => (ch === 'S' ? 'J' : ch === 'B' ? 'I' : ch))
  }
  if (mood === 'happy') for (let i = 0; i < 4; i++) dot(Math.floor(hash01(i, fr) * W), Math.floor(hash01(fr, i) * H), 'Z')
  if (mood === 'sleep') {
    // stars twinkle round him; an aurora shimmers over his top pole, character by character
    for (let i = 0; i < 6; i++) if ((fr + i) % 3) dot(Math.floor(hash01(i, 7) * W), Math.floor(hash01(7, i) * H), 'F')
    for (let x0 = 0; x0 < W; x0 += 2) recolor(x0, 3, ch => (ch === 's' ? ((x0 / 2 + fr) % 3 ? 'A' : 'a') : ch))
  }
  if (mood === 'sad') {
    // a storm cloud hangs over him and rains
    const cw = Math.round(N * 0.6)
    const cx0 = Math.round(pc - cw / 2)
    for (let x = cx0; x < cx0 + cw; x++) {
      dot(x, my - 1, 'C')
      dot(x, my, 'C')
    }
    for (let i = 0; i < 5; i++) dot(cx0 + 1 + Math.floor(hash01(i, 3) * (cw - 2)), my + 2 + ((fr + i * 3) % (N - 2)), 'R')
  }
  if (mood === 'love')
    // little hearts float up beside him
    for (let i = 0; i < 4; i++) dot(i % 2 ? W - 1 - (i >> 1) : i >> 1, H - 1 - ((fr + i * 5) % H), 'P')
  // shocked, he shakes a whole character left and right
  if (mood === 'shock') {
    const d = fr % 2 ? 2 : -2
    for (const line of grid) {
      const copy = [...line]
      line.forEach((_, x) => (line[x] = copy[x - d] ?? '.'))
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
    Z: fr % 2 ? '#fff6a8' : '#ffffff',
    F: '#c8d0e0',
    P: '#ff7aa8',
    R: '#6fb6ff',
    C: '#6b7280',
    A: '#5fffc0', a: '#3fd0ff',
    U: '#e8f0ff', V: '#ff9f1c',
    J: '#f4fff0', I: '#5fd17f', // the read scan, over pole and band
  }
  return gridCells(W, Hd, paint, grid)
}

// ------------------------------------------------------------------ Claude
// The spark: a ring of uneven, round-ended rays meeting in the middle, in Claude orange. Faceless like Mogo,
// it emotes by how it turns, how its rays stretch and droop, its colour, and what floats around it. Idle, it
// drifts round its corner in a slow figure eight while it breathes.
// O ray, H highlighted ray; around it: Z sparkle, F star, P heart, R rain.
const SPARK = {
  big: { n: 22, margin: [4, 2] as [number, number], width: 0.85 },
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

const drawClaude = (f: Face): Cell[][] => {
  const m = SPARK.big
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

  // drawn on the sextant grid: Hd rows of 0.667-wide pixels cover the H square rows; a ray pixel is solid or empty
  // (no soft edge colour, which put a third colour in most characters)
  const Hd = 3 * Math.round((H * 0.75) / 3)
  const sy2 = H / Hd
  const grid: string[][] = Array.from({ length: Hd }, () => Array<string>(W).fill('.'))
  const glow: boolean[][] = Array.from({ length: Hd }, () => Array<boolean>(W).fill(false))
  const SUB = [-1 / 3, 0, 1 / 3]
  for (let y = 0; y < Hd; y++)
    for (let x = 0; x < W; x++) {
      let cover = 0
      let hit = -1
      for (const sy of SUB)
        for (const sx of SUB) {
          const px = x + sx - cx
          const py = (y + 0.5 + sy) * sy2 - 0.5 - cy
          if (Math.hypot(px, py) < m.width * 1.3) {
            cover++
            continue
          }
          for (let k = 0; k < K; k++) {
            const [tx, ty] = tips[k]!
            const { d, t } = segment(px, py, tx, ty)
            if (d <= m.width * (1.15 - 0.3 * t)) {
              cover++
              hit = k
              break
            }
          }
        }
      if (cover >= 4) {
        grid[y]![x] = 'O'
        glow[y]![x] = hit >= 0 && (hit === lit || (mood === 'think' && stretch(hit) > 0.93))
      }
    }
  // a highlighted ray lights up whole characters (every ray pixel in them), so no character mixes O, H and empty
  for (let y = 0; y < Hd; y += 3)
    for (let x = 0; x < W; x += 2) {
      let lights = false
      for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) lights ||= !!glow[y + j]?.[x + i]
      if (lights) for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) if (grid[y + j]?.[x + i] === 'O') grid[y + j]![x + i] = 'H'
    }

  const dot = (x: number, y: number, ch: string) => cleanPut(grid, x, y * (Hd / H), ch)
  if (mood === 'happy' || mood === 'code')
    for (let i = 0; i < (mood === 'happy' ? 5 : 2); i++) dot(Math.floor(hash01(i, fr) * W), Math.floor(hash01(fr, i) * H), 'Z')
  if (mood === 'sleep')
    for (let i = 0; i < 6; i++) if ((fr + i) % 3) dot(Math.floor(hash01(i, 7) * W), Math.floor(hash01(7, i) * (H - my * 2)), 'F')
  if (mood === 'love')
    for (let i = 0; i < 4; i++) dot(i % 2 ? W - 1 - (i >> 1) : i >> 1, H - 1 - ((fr + i * 5) % H), 'P')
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
    H: '#f5b393',
    Z: fr % 2 ? '#fff6a8' : '#ffffff',
    F: '#c8d0e0',
    P: '#ff7aa8',
    R: '#6fb6ff',
  }
  return gridCells(W, Hd, paint, grid)
}

const drawCat = (f: Face, v: Variant, schemeAt = 0): Cell[][] => {
  if (v.name === 'mogo') return drawMogo(f)
  if (isHolmes(v.name)) return drawHolmes(f, v.name, HOLMES_SCHEMES[schemeAt % HOLMES_SCHEMES.length]!)
  if (isDuder(v.name)) return drawDuder(f, v.name)
  if (v.name === 'claude') return drawClaude(f)
  if (v.grid) return drawGrid(f, v)
  // square-pixel art squeezed onto the sextant grid (dggL): blink, pose, then a hop on the breath beat
  const look = LOOKS[f.mood]
  const isBlink = f.blink && f.mood !== 'sleep' && f.mood !== 'happy' && f.mood !== 'love'
  const W = v.body[0]?.length ?? 0
  const sprite = v.body.map(row => row.split(''))
  if (v.blink && (isBlink || f.mood === 'sleep'))
    v.blink.forEach(([x, y, ch]) => {
      const line = sprite[y]
      if (line) line[x] = ch
    })
  v.pose?.(sprite, f)
  // it can't breathe a pixel (that would knock it off the grid), so it bops: four spare source rows (one character
  // row after the 3-in-4 squeeze), above it at rest and below it on the beat, so it hops up a character and back
  const spare = Array.from({ length: 4 }, () => Array<string>(W).fill('.'))
  const breath = v.hops?.[f.mood] ?? look.breath
  const n = breath.length
  const hop = !!breath[f.frame % n] && !breath[(f.frame + n - 1) % n]
  const grid = hop ? [...sprite, ...spare] : [...spare, ...sprite]
  const paint = spritePaint(f, v, look)
  return toCells(W, grid.length, (x, y) => paint[grid[y]?.[x] ?? '.'], v.name)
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
  ...v.paint,
  // the heart flashes pink when petted, whatever colour the look gives it
  H: f.mood === 'love' && f.frame % 2 ? '#ff7aa8' : (v.paint?.H ?? '#e8193c'),
})

// a look drawn straight in sextant pixels: eyes and mouth follow the mood (the antenna tips glow its colour), a
// blink shuts the eyes, and on a breath beat it hops up a character row (a pixel would break the grid)
const drawGrid = (f: Face, v: Variant): Cell[][] => {
  const g = v.grid!
  const look = LOOKS[f.mood]
  const isBlink = f.blink && f.mood !== 'sleep' && f.mood !== 'happy' && f.mood !== 'love'
  const eyeName = isBlink ? 'shut' : (look.eyes[f.frame % look.eyes.length] ?? 'idle')
  const W = g.body[0]?.length ?? 0
  let grid = g.body.map(row => row.split(''))
  const stamp = (art: string[], x0: number, y0: number) =>
    art.forEach((row, dy) =>
      row.split('').forEach((p, dx) => {
        const line = grid[y0 + dy]
        if (line && p !== '.') line[x0 + dx] = p
      }),
    )
  g.eyes.forEach(([x, y]) => stamp(GRID_EYES[eyeName] ?? GRID_EYES.idle!, x, y))
  g.nose.forEach(([x, y]) => stamp(['P'], x, y))
  stamp(GRID_MOUTHS[look.mouth] ?? GRID_MOUTHS.cat!, g.mouth[0], g.mouth[1])
  const spare = Array.from({ length: 3 }, () => Array<string>(W).fill('.'))
  const n = look.breath.length
  const hop = !!look.breath[f.frame % n] && !look.breath[(f.frame + n - 1) % n]
  grid = hop ? [...grid, ...spare] : [...spare, ...grid]
  return gridCells(W, grid.length, spritePaint(f, v, look), grid)
}

// ---------------------------------------------------------------- his lines
const pick = (xs: string[]) => xs[Math.floor(Math.random() * xs.length)] ?? ''

const GLORP = {
  hello: ['glorp.', 'glorp glorp. (hello)', 'i have landed. what are we building', 'greetings, earth programmer.'],
  wake: ['glorp?? i was charging my antennae', 'mrrp. awake. mostly.'],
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
  restyle: ['new look. glorp!', 'shapeshifting complete', 'do you like this one?'],
}
type Lines = typeof GLORP

// the living planet: slow, grand, always in the third person
const MOGO: Lines = {
  hello: ['mogo does not socialize. mogo will make an exception.', 'a small planet has entered your orbit.', 'mogo is here. mogo turns toward you.'],
  wake: ['mogo stirs. the forests rustle.', 'mogo was not asleep. mogo was rotating.'],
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
  restyle: ['mogo has returned to orbit.'],
}

// the spark: cheerful, a little earnest, very into your code
const CLAUDE: Lines = {
  hello: ['hi! what are we making today?', 'spark online. ready when you are.', 'hello! ✻'],
  wake: ['oh! hi. i was just recharging my rays.', "i'm up! i'm up."],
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
  restyle: ['claude mode! ✻', 'hi, it me. the spark.'],
}

// dggL: a friendly chatter, all hearts
const DGGL: Lines = {
  hello: ['dggL', 'hi chat dggL', 'dggL dggL dggL', 'oh hey, a stream!'],
  wake: ['huh?? was i timed out', "i'm here i'm here dggL"],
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
  restyle: ['dggL', 'hi chat! dggL'],
}

// Holmes, the detective owl: dry, observant, short, now and then an owl pun
const HOLMES: Lines = {
  hello: ['holmes. consulting detective. what is the case?', 'ah. you have a bug. i can tell by your posture.', 'a new case. how promising.', 'evening. i see you have been coding.'],
  wake: ['i was not asleep. i was observing with my eyes closed.', 'hm? ah. the case resumes.'],
  think: ['let me consider the evidence.', 'hm. curious.', 'one moment. deducing.', 'the facts do not fit yet. they will.'],
  read: ['examining the scene...', 'every file leaves a trace.', 'reading the fine print. all of it.'],
  code: ['amending the record.', 'noted.', 'a small correction, in ink.'],
  agent: ['dispatching an associate.', 'i have people for this.'],
  web: ['consulting the archives.', 'checking outside sources.'],
  test: ['now we test the theory.', 'the moment of proof.'],
  push: ['TO MAIN? bold. that goes live.', 'publishing the findings?! no retractions.'],
  bash: ['questioning the terminal.', 'a few discreet inquiries.', 'running the usual checks.'],
  denied: ['very well. that door stays shut.'],
  testFail: ['the theory has holes. back to the evidence.', 'red. someone is lying. probably the test.'],
  error: ['an unexpected twist.', 'that was not in my notes.', 'a clue, dressed as an error.'],
  testPass: ['all green. case closed.', 'the theory holds. naturally.'],
  pushed: ['the findings are public. live in about ten minutes.'],
  committed: ['entered into the record.'],
  done: ['case closed. for now.', 'your move.', 'the evidence is in. over to you.', 'whooo is next?'],
  pet: ['most irregular. carry on.', 'hoo. acceptable.', 'the feathers approve.', 'i shall allow it.'],
  sleep: ['zzz... reviewing the case files... zzz'],
  restyle: ['a disguise. naturally.', 'a change of coat. no one will suspect.', 'master of disguise, at your service.'],
}
// the first time Holmes is shown (once: `holmesIntro` in the store)
const HOLMES_INTRO = ['holmes, consulting owl. s for a disguise, c for the lighting.']
// `c`: a line per colour scheme
const HOLMES_SCHEME_LINES: Record<string, string> = {
  classic: 'back in the tweed.',
  noir: 'the city was grey. the hat band was not.',
  midnight: 'night shift. owls work best in the dark.',
}

// the crab (0.26.0; was the cowboy duder): the Claude crab from the apps. Cheerful, a bit sporty
const CRAB: Lines = {
  hello: ['hi!', 'oh hey. ready when you are.', "back from the beach. let's go.", 'crab reporting for duty.'],
  wake: ["huh? oh. i'm up.", 'stretching my claws. ok, go.'],
  think: ['hmm...', 'thinking it through.', 'let me juggle that a sec.', 'one moment.'],
  read: ['reading.', 'having a look.', 'scanning the file...'],
  code: ['editing.', 'claws on the keyboard.', 'making the change.'],
  agent: ['sending a helper.', 'calling in a friend.'],
  web: ['looking it up.', 'checking the web.'],
  test: ['running the tests.', 'fingers crossed. claws crossed.'],
  push: ['pushing to main?! careful!', 'straight to prod? whoa.'],
  bash: ['running a command.', 'poking the terminal.'],
  denied: ['ok, leaving that one.'],
  testFail: ['dropped the ball. trying again.', "red. we'll fix it."],
  error: ['whoops.', "that didn't go right."],
  testPass: ['all green!', 'goal! tests pass.'],
  pushed: ['shipped.'],
  committed: ['committed.'],
  done: ['done. what next?', 'all finished.', 'your move.'],
  pet: ['hehe.', 'aw, thanks.', 'that tickles.'],
  sleep: ['zzz...'],
  restyle: ['new look, same crab.', 'ta-da.'],
}

const LINES: Record<string, Lines> = { mogo: MOGO, holmes: HOLMES, claude: CLAUDE, dggL: DGGL, crab: CRAB }

// the mascots: `b` switches between them; glorp and Holmes have several looks, which `s` cycles (the one last picked
// is kept in the store as glorpLook / holmesLook), and Holmes has colour schemes, which `c` cycles (holmesScheme)
const BUDDIES: { name: string; looks: string[] }[] = [
  { name: 'glorp', looks: ['classic', 'chonk', 'antenna', 'derp', 'smol'] },
  { name: 'mogo', looks: ['mogo'] },
  { name: 'holmes', looks: [...HOLMES_LOOKS] },
  { name: 'claude', looks: ['claude'] },
  { name: 'dggL', looks: ['dggL'] },
  { name: 'crab', looks: [...DUDER_LOOKS] },
]
const lookIndex = (name: string) => Math.max(0, VARIANTS.findIndex(v => v.name === name))
const buddyOf = (look: string) => BUDDIES.find(b => b.looks.includes(look)) ?? BUDDIES[0]!
const shownLook = async ($: EngineInterface) => VARIANTS[(await read($, variant)) % VARIANTS.length]?.name ?? ''
const lines = async ($: EngineInterface): Promise<Lines> => LINES[buddyOf(await shownLook($)).name] ?? GLORP

// a buddy says hello as it appears; Holmes gives his intro instead the first time he's shown
async function greet($: EngineInterface, mood: Mood) {
  if (isHolmes(await shownLook($)) && !(await $.store.get('holmesIntro'))) {
    await $.store.set('holmesIntro', true)
    return say($, mood, pick(HOLMES_INTRO))
  }
  await say($, mood, pick((await lines($)).hello), 'hello')
}

async function say($: EngineInterface, mood: Mood, line: string, act?: string) {
  const now = await $.clock.now()
  await update($, face, f => ({ ...f, mood, line, act, actAt: f.frame, blink: false, since: now, shown: 0, at: mood !== f.mood ? f.frame : f.at }))
}

// one tick every 125ms: the typewriter moves on every tick, the body every fourth
async function tick($: EngineInterface, n: number) {
  const f = await read($, face)
  const now = await $.clock.now()
  const isTyping = f.shown < f.line.length
  const isFrame = n % 4 === 0
  // dggL animates every 250ms: halfway through each frame it moves on to the frame's second half
  const shownName = VARIANTS[(await read($, variant)) % VARIANTS.length]?.name ?? ''
  const isHalf = n % 4 === 2 && shownName === 'dggL'
  if (isHalf && !isTyping) return void (await update($, face, g => ({ ...g, sub: 1 })))
  // the app crab (0.23.0) moves on every 125ms tick: sub counts the ticks within the frame
  // image mode: the crab's picture is swapped by a blit, so no redraw between frames (see blitCrab)
  if (isDuder(shownName) && imageSite !== undefined && n % 4 !== 0) {
    const t = 4 * f.frame + (n % 4)
    const look = imageLookOf(f.mood, styleNow(await read($, imageStyle), shownName), t - popupFrom)
    // another look (the pop-up ending, a new mood) has another box: draw the band again instead of blitting
    if (look !== imageShown) return void (await update($, face, g => ({ ...g, sub: n % 4 })))
    await blitCrab($, look, t)
    if (!isTyping) return
  } else if (NATIVE_HALF_LOOKS.includes(shownName) && n % 4 !== 0 && !isTyping) return void (await update($, face, g => ({ ...g, sub: n % 4 })))
  if (!isTyping && !isFrame && !isHalf) return

  let next: Face = isTyping ? { ...f, shown: Math.min(f.line.length, f.shown + 2) } : f
  if (isHalf) next = { ...next, sub: 1 }
  if (NATIVE_HALF_LOOKS.includes(shownName) && n % 4 !== 0) next = { ...next, sub: n % 4 }
  if (isFrame) {
    // the counter wraps after ~5 days, so Mogo's spin never jumps in a normal session
    next = { ...next, frame: (f.frame + 1) % 960_000, sub: 0, blink: !f.blink && Math.random() < 0.15 }
    if (f.mood !== 'sleep' && now - f.since > 10 * 60_000) {
      next = { ...next, mood: 'sleep', line: pick((await lines($)).sleep), act: undefined, shown: 0, blink: false }
    }
  }
  await update($, face, () => next)
}

// swaps the crab's Image to the picture of `tick`, and learns from the answer whether this terminal draws images
async function blitCrab($: EngineInterface, look: string, tick: number) {
  const requestId = imageSite
  if (requestId === undefined) return
  // a blit that throws (no surface attached, nothing beneath to answer it) tells nothing either way
  const res = await $.ui.blit({ requestId, key: IMAGE_KEY, source: { png: imageAt(look, tick) } }).catch(() => undefined)
  if (res === undefined) return
  const mode = await read($, imageMode)
  if (res.deny === undefined) {
    imageDenies = 0
    if (mode !== 'on') await update($, imageMode, () => 'on' as ImageMode)
    return
  }
  // not mounted (a survey in the band, another look, a redraw under way) says nothing about the terminal
  if (!ALT_DENY.test(res.deny) || mode === 'off') return
  imageDenies += 1
  if (mode === 'on' || imageDenies >= PROBE_DENIES) {
    imageSite = undefined
    await update($, imageMode, () => 'off' as ImageMode)
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const savedVariant = Number((await $.store.get('variant')) ?? 0)
    await update($, variant, () => (Number.isFinite(savedVariant) ? savedVariant : 0))
    const savedScheme = (HOLMES_SCHEMES as readonly string[]).indexOf(String((await $.store.get('holmesScheme')) ?? ''))
    await update($, scheme, () => Math.max(0, savedScheme))
    // a new look is shown once, the first time it loads (0.4.0 claude, 0.5.0 dggL, 0.17.0 duder, 0.26.0 the crab); `s` then cycles as usual
    for (const [look, key] of [['claude', 'claudeIntro'], ['dggL', 'dgglIntro'], ['app', 'crabIntro']] as const) {
      if (await $.store.get(key)) continue
      const at = VARIANTS.findIndex(v => v.name === look)
      await update($, variant, () => at)
      await $.store.set('variant', at)
      await $.store.set(key, true)
    }
    const savedStyle = String((await $.store.get('crabImageStyle')) ?? '')
    await update($, imageStyle, () => (isImageStyle(savedStyle) ? savedStyle : ''))
    // image mode opens with the pop-up, from this tick
    popupFrom = 4 * (await read($, face)).frame
    await greet($, 'idle')

    let n = 0
    $.clock.every(125, () => {
      n += 1
      void tick($, n)
    })

    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    const f = await read($, face)
    await say($, 'think', pick(f.mood === 'sleep' ? (await lines($)).wake : (await lines($)).think), f.mood === 'sleep' ? 'wake' : 'think')
    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    const t = e.tool
    let cmd = ''
    if (e.tool === 'Bash') cmd = e.command
    const isTest = /pytest|npm test|jest|vitest/.test(cmd)
    const isPush = /git push/.test(cmd)

    if (t === 'Read' || t === 'Grep' || t === 'Glob') await say($, 'read', pick((await lines($)).read), 'read')
    else if (t === 'Edit' || t === 'Write' || t === 'NotebookEdit') await say($, 'code', pick((await lines($)).code), 'code')
    else if (t === 'Agent') await say($, 'happy', pick((await lines($)).agent), 'agent')
    else if (t === 'WebSearch' || t === 'WebFetch') await say($, 'read', pick((await lines($)).web), 'web')
    else if (isTest) await say($, 'test', pick((await lines($)).test), 'test')
    else if (isPush) await say($, 'shock', pick((await lines($)).push), 'push')
    else if (t === 'Bash') await say($, 'code', pick((await lines($)).bash), 'bash')

    const ran = await next(e)

    if (ran.deny !== undefined) await say($, 'sad', pick((await lines($)).denied), 'denied')
    else if (ran.isError) await say($, 'sad', pick(isTest ? (await lines($)).testFail : (await lines($)).error), isTest ? 'testFail' : 'error')
    else if (isTest) {
      await say($, 'happy', pick((await lines($)).testPass), 'testPass')
    } else if (isPush) await say($, 'happy', pick((await lines($)).pushed), 'pushed')
    else if (/git commit/.test(cmd)) await say($, 'happy', pick((await lines($)).committed), 'committed')

    return ran
  })

  on('turn.complete', async ($, e, next) => {
    const f = await read($, face)
    if (f.mood !== 'sad') await say($, 'idle', pick((await lines($)).done), 'done')
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const f = await read($, face)
    const { Box, Button, Text } = $.ui.resolve(e)
    const v = VARIANTS[(await read($, variant)) % VARIANTS.length] ?? VARIANTS[0]!
    const buddy = buddyOf(v.name)
    const schemeAt = await read($, scheme)
    const art = drawCat(f, v, schemeAt)
    // the buddy's look last picked with `s` (glorpLook, holmesLook)
    const lookKey = (name: string) => `${name}Look`
    const floatColor = f.mood === 'shock' ? 'cyan' : f.mood === 'love' ? '#ff4d6d' : 'gray'
    const floats = LOOKS[f.mood].float
    const float = floats[f.frame % floats.length] ?? ''
    const isTyping = f.shown < f.line.length
    // image mode: on the terminal, unless a blit already found it draws no images
    const mode = await read($, imageMode)
    const isImage = e.surface === 'terminal' && isDuder(v.name) && mode !== 'off'
    if (isImage) imageSite = e.requestId
    else if (imageSite === e.requestId) imageSite = undefined
    const style = isDuder(v.name) ? styleNow(await read($, imageStyle), v.name) : undefined
    const crab = (() => {
      if (!isImage || e.surface !== 'terminal' || !isDuder(v.name) || !style) return null // (the checks again narrow the surface and look)
      const { Image } = $.ui.resolve(e)
      const tick = 4 * f.frame + (f.sub ?? 0)
      const look = imageLookOf(f.mood, style, tick - popupFrom)
      imageShown = look
      const box = imageBox(look)
      return <Image key={IMAGE_KEY} source={{ png: imageAt(look, tick) }} columns={box.columns} rows={box.rows} alt=" " />
    })()
    if (!crab) imageShown = undefined

    return (
      <Box flexDirection="row">
        <Box flexDirection="column">
          {crab ?? (e.surface === 'terminal' || NATIVE_HALF_LOOKS.includes(v.name) ? art : toHalfBlocks(art)).map((cells, i) => (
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
          <Text color={floatColor}>{float || ' '}</Text>
          <Text> </Text>
          <Text>
            <Text dimColor>{'< '}</Text>
            {f.line.slice(0, f.shown)}
            <Text dimColor>{isTyping ? '▌' : ''}</Text>
          </Text>
          <Text> </Text>
          <Box flexDirection="row">
            <Button
              key="pet"
              label="pet"
              hotkey="p"
              plain
              onPress={async () => {
                await say($, 'love', pick((await lines($)).pet), 'pet')
              }}
            />
            <Text> </Text>
            <Button
              key="buddy"
              label={`buddy: ${buddy.name}`}
              hotkey="b"
              plain
              onPress={async () => {
                const i = BUDDIES.indexOf(buddyOf(await shownLook($)))
                const nextBuddy = BUDDIES[(i + 1) % BUDDIES.length]!
                // glorp and Holmes come back in the look you last picked for them
                const saved = String((await $.store.get(lookKey(nextBuddy.name))) ?? '')
                const look = nextBuddy.looks.includes(saved) ? saved : nextBuddy.looks[0]!
                const nextVariant = lookIndex(look)
                await update($, variant, () => nextVariant)
                await $.store.set('variant', nextVariant)
                await greet($, 'happy')
              }}
            />
            {buddy.looks.length > 1 ? <Text key="gap"> </Text> : null}
            {buddy.looks.length > 1 ? (
              <Button
                key="style"
                label={`style: ${crab && style ? style : v.name}`}
                hotkey="s"
                plain
                onPress={async () => {
                  // as a picture, the crab cycles image mode's own styles; his half-block looks stay as they were
                  const mode = await read($, imageMode)
                  const shownName = await shownLook($)
                  if (mode !== 'off' && isDuder(shownName) && imageSite !== undefined) {
                    const now = styleNow(await read($, imageStyle), shownName)
                    const nextStyle = IMAGE_STYLES[(IMAGE_STYLES.indexOf(now) + 1) % IMAGE_STYLES.length]!
                    await update($, imageStyle, () => nextStyle)
                    await $.store.set('crabImageStyle', nextStyle)
                    await say($, 'idle', pick((await lines($)).restyle))
                    return
                  }
                  const shown = buddyOf(await shownLook($))
                  const at = shown.looks.indexOf(await shownLook($))
                  const look = shown.looks[(at + 1) % shown.looks.length]!
                  const nextVariant = lookIndex(look)
                  await update($, variant, () => nextVariant)
                  await $.store.set('variant', nextVariant)
                  await $.store.set(lookKey(shown.name), look)
                  const isSmol = look === 'smol'
                  await say(
                    $,
                    isSmol ? 'sad' : 'happy',
                    pick(isSmol ? ['guh.', 'guhhh', 'smol. tired. guh.'] : (await lines($)).restyle),
                  )
                }}
              />
            ) : null}
            {isHolmes(v.name) ? <Text key="gap2"> </Text> : null}
            {isHolmes(v.name) ? (
              <Button
                key="colours"
                label={`colours: ${SCHEME_LABEL[HOLMES_SCHEMES[schemeAt % HOLMES_SCHEMES.length]!]}`}
                hotkey="c"
                plain
                onPress={async () => {
                  await update($, scheme, i => (i + 1) % HOLMES_SCHEMES.length)
                  const name = HOLMES_SCHEMES[(await read($, scheme)) % HOLMES_SCHEMES.length]!
                  await $.store.set('holmesScheme', name)
                  await say($, 'happy', HOLMES_SCHEME_LINES[name] ?? '')
                }}
              />
            ) : null}
          </Box>
        </Box>
      </Box>
    )
  })
}
