// ------------------------------------------------------------------ the crab (buddy "crab", file name kept from 0.17)
// The Claude crab, copied frame for frame from the owner's GIFs of the Claude apps: **app** (the phone app's crab,
// 0.23.0) and **soccer** (keepy-uppy from the desktop app, 0.24.0, smoothed in 0.25.0). Both are drawn in square
// half-block pixels on every surface (NATIVE_HALF_LOOKS) and move on the 125ms clock (`sub` counts the ticks within
// the half-second frame). 0.26.0: the cowboy duder, the plain crab and the six costumes (0.17.0-0.22.0) are gone at
// the owner's word ("scrap any of the old ones you made like yesterday").
import type { Face, Mood } from '../types'
import type { Cell } from './cells'
import { APP_FRAMES, APP_PALETTE, APP_SEQ, APP_TICKS } from './appcrab_frames'
import { SOCCER_FRAMES, SOCCER_PALETTE, SOCCER_SEQ, SOCCER_TICKS } from './soccer_frames'
import { IMAGE_BOX, IMAGE_FRAMES, IMAGE_SEQ } from './image_frames'

// looks only ever go at the end, so a saved look keeps its meaning
export const DUDER_LOOKS = ['app', 'soccer'] as const
export type DuderLook = (typeof DUDER_LOOKS)[number]
// looks drawn in square half-block pixels on every surface (not sextants)
export const NATIVE_HALF_LOOKS: readonly string[] = ['app', 'soccer']

export const drawDuder = (f: Face, look: DuderLook): Cell[][] => (look === 'soccer' ? drawSoccer(f) : drawAppCrab(f))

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

// ------------------------------------------------------------------ keepy-uppy (0.24.0)
// The crab juggling a ball, from the Claude desktop app (hooks/soccer_frames.ts): 13 frames, 375ms each (the GIF's
// 330ms on the 125ms clock). His pixels here are on the app's half-pixel grid, so each is one half block: two pixels
// a character, one above the other (top colour and bottom colour), square on screen. 33 x 11 characters.
export const drawSoccer = (f: Face): Cell[][] => {
  const art = SOCCER_FRAMES[soccerFrameAt(4 * f.frame + (f.sub ?? 0))]!
  const rows: Cell[][] = []
  for (let y = 0; y < art.length; y += 2) {
    const cells: Cell[] = []
    for (let x = 0; x < art[y]!.length; x++) {
      const top = art[y]![x] === '.' ? undefined : SOCCER_PALETTE[art[y]![x]!]
      const bot = art[y + 1]?.[x] === undefined || art[y + 1]![x] === '.' ? undefined : SOCCER_PALETTE[art[y + 1]![x]!]
      const cell: Cell =
        !top && !bot ? { ch: ' ' }
        : !top ? { ch: '▄', color: bot }
        : top === bot || !bot ? (top === bot ? { ch: '█', color: top } : { ch: '▀', color: top })
        : { ch: '▀', color: top, bg: bot }
      const last = cells[cells.length - 1]
      if (last && last.color === cell.color && last.bg === cell.bg && last.ch[0] === cell.ch) last.ch += cell.ch
      else cells.push(cell)
    }
    rows.push(cells)
  }
  return rows
}


// ------------------------------------------------------------------ image mode (0.27.0, new looks 0.28.0)
// Where the terminal draws real pictures (kitty, Ghostty, iTerm2 3.5+), the crab is one keyed `Image` of PNG frames
// (hooks/image_frames.ts, made by tools/make_image_frames.py) and the 125ms clock swaps its picture with `$.ui.blit`
// instead of drawing the band again. Elsewhere (Windows Terminal) he stays in half blocks exactly as before.
// 0.28.0: image mode has its own looks (owner, Dec 3 2026): at rest he shows the style picked with `s`
// (IMAGE_STYLES); while a mood is on he shows its animation from the mascot studio sheet (IMAGE_MOOD); and a new
// session opens with him popping up from the bottom edge (POPUP), once, before the style takes over.
export const IMAGE_KEY = 'crab'
export const IMAGE_STYLES = ['laptop', 'soccer_turn', 'clouds', 'walk'] as const
export type ImageStyle = (typeof IMAGE_STYLES)[number]
export const POPUP = 'popup'
export const IMAGE_MOOD: Record<Mood, string | undefined> = {
  idle: undefined, think: 'mood_thinking', read: 'mood_reading', code: 'mood_writing', test: 'mood_commands',
  happy: 'mood_greeting', love: 'mood_greeting', sleep: 'mood_asleep', sad: 'mood_error', shock: 'mood_error',
}
// the style a tile look maps to, the first time image mode is seen (app crab -> laptop, keepy-uppy -> soccer_turn)
export const styleOfLook = (look: DuderLook): ImageStyle => (look === 'soccer' ? 'soccer_turn' : 'laptop')
export const isImageStyle = (s: string): s is ImageStyle => (IMAGE_STYLES as readonly string[]).includes(s)
export const popupTicks = (): number => IMAGE_SEQ[POPUP]!.length
// which picture he shows: the pop-up while it plays (`sincePopup` ticks since the session opened), else the mood's
// animation, else the style
export const imageLookOf = (mood: Mood, style: ImageStyle, sincePopup: number): string =>
  sincePopup >= 0 && sincePopup < popupTicks() ? POPUP : (IMAGE_MOOD[mood] ?? style)
export const imageBox = (look: string): { columns: number; rows: number } => IMAGE_BOX[look] ?? IMAGE_BOX.laptop!
// the PNG (base64) a look shows at a 125ms tick (looping; the pop-up is only ever asked for while it plays)
export const imageAt = (look: string, tick: number): string => {
  const seq = IMAGE_SEQ[look] ?? IMAGE_SEQ.laptop!
  const frames = IMAGE_FRAMES[look] ?? IMAGE_FRAMES.laptop!
  return frames[seq[((tick % seq.length) + seq.length) % seq.length]!]!
}
