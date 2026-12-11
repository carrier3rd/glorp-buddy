// ------------------------------------------------------------------ the crab (buddy "crab", file name kept from 0.17)
// The Claude crab, copied frame for frame from the owner's GIFs of the Claude apps: **app** (the phone app's crab,
// 0.23.0) and **soccer** (keepy-uppy from the desktop app, 0.24.0, smoothed in 0.25.0). Both are drawn in square
// half-block pixels on every surface (NATIVE_HALF_LOOKS) and move on the 125ms clock (`sub` counts the ticks within
// the half-second frame). 0.26.0: the cowboy duder, the plain crab and the six costumes (0.17.0-0.22.0) are gone at
// the owner's word ("scrap any of the old ones you made like yesterday").
import type { Face } from '../types'
import type { Cell } from './cells'
import { APP_FRAMES, APP_PALETTE, APP_SEQ, APP_TICKS } from './appcrab_frames'
import { SOCCER_FRAMES, SOCCER_PALETTE, SOCCER_SEQ, SOCCER_TICKS } from './soccer_frames'
import { SOCCER_TILES } from './soccer_tiles'

// looks only ever go at the end, so a saved look keeps its meaning
export const DUDER_LOOKS = ['app', 'soccer', 'french'] as const
export type DuderLook = (typeof DUDER_LOOKS)[number]
// looks drawn in square half-block pixels on every surface (not sextants)
export const NATIVE_HALF_LOOKS: readonly string[] = ['app', 'soccer', 'french']

// tiles: draw keepy-uppy in the GlorpTiles18 font (the `soccerTileFont` setting, terminal only); otherwise half blocks
export const drawDuder = (f: Face, look: DuderLook, tiles = false): Cell[][] =>
  look === 'soccer' ? (tiles ? drawSoccerTiles(f) : drawSoccer(f)) : look === 'french' ? drawFrench(f) : drawAppCrab(f)

// ------------------------------------------------------------------ the app crab (0.23.0)
// The crab from the Claude app, frame for frame (hooks/appcrab_frames.ts), at eight frames a second: the clock ticks
// every 125ms and, while this look is shown, `sub` counts the ticks within the half-second frame (0-3). Drawn in
// square pixels: each of his pixels is two characters wide and one tall (full blocks), so nothing ever shares a
// character and no colour can bleed. He plays the app's own loop whatever the mood.
export const APP_SCALE = 2
// which frame of a sequence shows at a 125ms tick
const frameAt = (seq: number[], ticks: number[], tick: number): number => {
  const total = ticks.reduce((a, b) => a + b, 0)
  let t = ((tick % total) + total) % total
  for (let i = 0; i < seq.length; i++) {
    if (t < ticks[i]!) return seq[i]!
    t -= ticks[i]!
  }
  return seq[0]!
}
export const appFrameAt = (tick: number): number => frameAt(APP_SEQ, APP_TICKS, tick)
export const soccerFrameAt = (tick: number): number => frameAt(SOCCER_SEQ, SOCCER_TICKS, tick)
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

// ------------------------------------------------------------------ keepy-uppy (0.24.0; tile font 0.29.0)
// The crab juggling a ball, from the Claude desktop app (hooks/soccer_frames.ts), timed by SOCCER_SEQ/TICKS on the
// 125ms clock. By default (0.30.0) it is drawn in half blocks, which every font has: two of the art's 33 x 22 pixels
// a character, 33 x 11 characters. With the `soccerTileFont` setting on (the owner's PC, 0.29.0) the terminal draws it
// in GlorpTiles18 font tiles instead (hooks/soccer_tiles.ts, made by tools/make_soccer_tiles.py): each cell a 5 x 10
// pixel tile of the 1:1 art, 14 x 6 cells. That needs the font after Cascadia Mono in Windows Terminal (cellWidth
// 0.6, cellHeight 1.2); without it the tiles show as boxes, which is why it is off by default.
export const drawSoccer = (f: Face): Cell[][] => {
  const art = SOCCER_FRAMES[soccerFrameAt(4 * f.frame + (f.sub ?? 0))]!
  const colorAt = (x: number, y: number) => {
    const c = art[y]?.[x]
    return c === undefined || c === '.' ? undefined : SOCCER_PALETTE[c]
  }
  const rows: Cell[][] = []
  for (let y = 0; y < art.length; y += 2) {
    const cells: Cell[] = []
    for (let x = 0; x < art[y]!.length; x++) {
      const top = colorAt(x, y)
      const bot = colorAt(x, y + 1)
      const cell: Cell =
        !top && !bot ? { ch: ' ' }
        : !top ? { ch: '▄', color: bot }
        : !bot ? { ch: '▀', color: top }
        : top === bot ? { ch: '█', color: top }
        : { ch: '▀', color: top, bg: bot }
      const last = cells[cells.length - 1]
      if (last && last.color === cell.color && last.bg === cell.bg && last.ch[0] === cell.ch) last.ch += cell.ch
      else cells.push(cell)
    }
    rows.push(cells)
  }
  return rows
}

export const drawSoccerTiles = (f: Face): Cell[][] => {
  const frame = SOCCER_TILES[soccerFrameAt(4 * f.frame + (f.sub ?? 0))]!
  return frame.map(row => {
    const cells: Cell[] = []
    for (const [cp, fg, bg] of row) {
      const cell: Cell = cp === 0x20 ? { ch: ' ', ...(bg ? { bg } : {}) } : { ch: String.fromCodePoint(cp), color: fg, ...(bg ? { bg } : {}) }
      const last = cells[cells.length - 1]
      if (last && last.color === cell.color && last.bg === cell.bg) last.ch += cell.ch
      else cells.push(cell)
    }
    return cells
  })
}


// ------------------------------------------------------------------ the French crab (0.32.0)
// The owner's ask: "my claude crab ... a french dude so a mustache and beret and he can paint". The app crab's body
// (same colours, same square pixels two characters wide) in a navy beret with a split handlebar mustache (clear of
// his eyes, which sit closer together than the app crab's, and of his mouth a row below), painting a little
// landscape on an easel: one dab every other 125ms tick, the brush tip on the pixel being painted, then the finished
// canvas is admired for 3s and a fresh one goes up. He blinks; like the other crabs he paints whatever the mood.
const FRENCH_BODY = [
  '....................',
  '.......K............',
  '....KKKKK....FFFFFFF',
  '..KKKKKKKK...F.....F',
  '..OOOOOOOO...F.....F',
  '..OOEOOEOO...F.....F',
  'OOMOOOOOOMO..F.....F',
  'OOOMMOOMMOO..FFFFFFF',
  '..OOOOOOOO....F.F.F.',
  '..OOOmmOOO....F.F.F.',
  '..O.O..O.O...F..F..F',
  '..O.O..O.O...F..F..F',
]
// the picture, painted row by row into the canvas (columns 14-18, rows 3-6)
const FRENCH_PICTURE = ['bbbyb', 'bbbbb', 'ggggg', 'ggrgg']
const FRENCH_PALETTE: Record<string, string> = {
  ...APP_PALETTE,
  K: '#1d2340', // beret
  M: '#2b1a10', // mustache
  m: '#7a2a1a', // mouth
  F: '#8a5a2b', // easel and frame
  C: '#f4efe6', // bare canvas
  H: '#a0703c', // brush handle
  b: '#6fb6ff', y: '#ffd23f', g: '#5fbf4a', r: '#e8193c',
}
const FRENCH_DABS = FRENCH_PICTURE.length * FRENCH_PICTURE[0]!.length // 20 dabs, two ticks each
const FRENCH_CYCLE = 2 * FRENCH_DABS + 24 // then 24 ticks (3s) to admire it

export const frenchGrid = (f: Face): string[][] => {
  const grid = FRENCH_BODY.map(row => row.split(''))
  const t = (4 * f.frame + (f.sub ?? 0)) % FRENCH_CYCLE
  const painted = Math.min(FRENCH_DABS, Math.floor(t / 2) + 1)
  const W = FRENCH_PICTURE[0]!.length
  FRENCH_PICTURE.forEach((row, y) =>
    row.split('').forEach((p, x) => {
      grid[3 + y]![14 + x] = y * W + x < painted ? p : 'C'
    }),
  )
  // a blink: L, a shut eye, is drawn as a thin dark line in the eye's lower half (owner: a body-coloured eye just vanished)
  if (f.blink) grid[5]![4] = grid[5]![7] = 'L'
  // the brush: from his claw (11, 7) to the pixel being painted, the tip in its colour; resting by his side after
  const painting = t < 2 * FRENCH_DABS
  const at = Math.min(FRENCH_DABS - 1, Math.floor(t / 2))
  const [tx, ty] = painting ? [14 + (at % W), 3 + Math.floor(at / W)] : [12, 4]
  const [x0, y0] = [11, 7]
  const steps = Math.max(Math.abs(tx - x0), Math.abs(ty - y0))
  for (let i = 0; i < steps; i++) {
    const x = Math.round(x0 + ((tx - x0) * i) / steps)
    const y = Math.round(y0 + ((ty - y0) * i) / steps)
    if (grid[y]![x] === '.' || grid[y]![x] === 'F' || i > 0) grid[y]![x] = 'H'
  }
  grid[ty]![tx] = painting ? FRENCH_PICTURE[Math.floor(at / W)]![at % W]! : 'H'
  // a dab: the tip pokes in on the first tick of each pair
  if (painting && t % 2 === 1) grid[ty]![tx] = FRENCH_PICTURE[Math.floor(at / W)]![at % W]!
  return grid
}
export const drawFrench = (f: Face): Cell[][] =>
  frenchGrid(f).map(row => {
    const cells: Cell[] = []
    for (const c of row) {
      if (c === 'L') {
        cells.push({ ch: '▄'.repeat(APP_SCALE), color: FRENCH_PALETTE.E, bg: FRENCH_PALETTE.O })
        continue
      }
      const color = c === '.' ? undefined : FRENCH_PALETTE[c]
      const ch = (color ? '█' : ' ').repeat(APP_SCALE)
      const last = cells[cells.length - 1]
      if (last && last.color === color) last.ch += ch
      else cells.push(color ? { ch, color } : { ch })
    }
    return cells
  })
