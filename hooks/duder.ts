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
export const DUDER_LOOKS = ['app', 'soccer'] as const
export type DuderLook = (typeof DUDER_LOOKS)[number]
// looks drawn in square half-block pixels on every surface (not sextants)
export const NATIVE_HALF_LOOKS: readonly string[] = ['app', 'soccer']

// tiles: draw keepy-uppy in the GlorpTiles18 font (the `soccerTileFont` setting, terminal only); otherwise half blocks
export const drawDuder = (f: Face, look: DuderLook, tiles = false): Cell[][] =>
  look === 'soccer' ? (tiles ? drawSoccerTiles(f) : drawSoccer(f)) : drawAppCrab(f)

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

