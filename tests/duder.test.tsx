import { expect, test } from 'claude-code/testing'

import type { Face } from '../types'
import { appFrameAt, drawAppCrab, drawDuder, drawSoccer, drawSoccerTiles, soccerFrameAt, DUDER_LOOKS, NATIVE_HALF_LOOKS } from '../hooks/duder'
import { APP_FRAMES, APP_SEQ, APP_TICKS } from '../hooks/appcrab_frames'
import { SOCCER_FRAMES, SOCCER_SEQ } from '../hooks/soccer_frames'
import { SOCCER_TILES } from '../hooks/soccer_tiles'

const face = (tick: number): Face => ({ mood: 'idle', line: '', blink: false, since: 0, shown: 0, frame: tick >> 2, sub: tick % 4 })

test('the crab has two looks, both copied from the Claude apps and drawn in half blocks', () => {
  expect([...DUDER_LOOKS]).toEqual(['app', 'soccer'])
  for (const look of DUDER_LOOKS) expect(NATIVE_HALF_LOOKS).toContain(look)
})

test("the app crab plays the app's 36 frames, 17 x 12 pixels, each pixel two full blocks wide", () => {
  expect(APP_SEQ.length).toBe(36)
  expect(APP_TICKS.length).toBe(36)
  for (const fr of APP_FRAMES) {
    expect(fr.length).toBe(12)
    expect(new Set(fr.map(r => r.length))).toEqual(new Set([17]))
  }
  const width = (cells: { ch: string }[]) => cells.reduce((n, c) => n + c.ch.length, 0)
  const art = drawAppCrab(face(0))
  expect(art.length).toBe(12)
  expect(new Set(art.map(width))).toEqual(new Set([34]))
  expect(art.flat().every(c => /^[█ ]+$/.test(c.ch))).toBe(true)
  // it moves on the 125ms ticks, and the first frame holds for three of them (the GIF's 390ms)
  expect(appFrameAt(0)).toBe(appFrameAt(2))
  expect(appFrameAt(3)).not.toBe(appFrameAt(0))
  const total = APP_TICKS.reduce((a, b) => a + b, 0)
  expect(new Set(Array.from({ length: total }, (_, t) => appFrameAt(t))).size).toBe(APP_FRAMES.length)
  expect(drawDuder(face(5), 'app')).toEqual(drawAppCrab(face(5)))
})

test("keepy-uppy: the desktop app's 13 frames with two in-betweens each, 33 x 22 pixels as 14 x 6 font tiles, 125ms a frame", () => {
  expect(SOCCER_SEQ.length).toBe(39)
  for (const fr of SOCCER_FRAMES) {
    expect(fr.length).toBe(22)
    expect(new Set(fr.map(r => r.length))).toEqual(new Set([33]))
  }
  // 0.30.0: by default drawn in half blocks (any font), two pixels a character, 33 x 11 characters, no font tiles
  const art = drawSoccer(face(0))
  expect(art.length).toBe(11)
  expect(new Set(art.map(cells => cells.reduce((n, c) => n + c.ch.length, 0)))).toEqual(new Set([33]))
  expect(art.flat().every(c => /^[ ▀▄█]+$/.test(c.ch))).toBe(true)
  // 0.29.0, behind the soccerTileFont setting: GlorpTiles18 font tiles, one tile frame per source frame, 14 x 6 cells
  expect(SOCCER_TILES.length).toBe(SOCCER_FRAMES.length)
  const tiles = drawSoccerTiles(face(0))
  expect(tiles.length).toBe(6)
  expect(new Set(tiles.map(cells => cells.reduce((n, c) => n + c.ch.length, 0)))).toEqual(new Set([14]))
  expect(drawDuder(face(7), 'soccer', true)).toEqual(drawSoccerTiles(face(7)))
  // a new picture on every tick while the ball is in the air
  for (let t = 0; t < 30; t++) expect(soccerFrameAt(t + 1)).not.toBe(soccerFrameAt(t))
  // the app's own frames sit every third tick; the ball is in each of the first eleven
  for (let k = 0; k < 11; k++) expect(SOCCER_FRAMES[soccerFrameAt(3 * k)]!.join('')).toContain('W')
  expect(drawDuder(face(7), 'soccer')).toEqual(drawSoccer(face(7)))
})
