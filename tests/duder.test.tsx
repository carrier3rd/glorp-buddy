import { expect, test } from 'claude-code/testing'

import type { Face, Mood } from '../types'
import { bitsOf } from '../hooks/cells'
import { appFrameAt, drawAppCrab, drawDuder, duderBleed, duderGrid, duderPixels, DUDER_ACTS, DUDER_AD_ART, DUDER_CYCLE, DUDER_LOOKS, DUDER_SKY_CYCLE, NATIVE_HALF_LOOKS } from '../hooks/duder'
import { APP_FRAMES, APP_SEQ, APP_TICKS } from '../hooks/appcrab_frames'

const MOODS: Mood[] = ['idle', 'think', 'read', 'code', 'test', 'happy', 'sad', 'shock', 'sleep', 'love']

// the sextant looks (the app crab is drawn in square pixels and tested on its own)
const SEXTANT_LOOKS = DUDER_LOOKS.filter(l => !NATIVE_HALF_LOOKS.includes(l))

const every = function* () {
  for (const look of SEXTANT_LOOKS)
    for (const mood of MOODS)
      for (let frame = 0; frame < DUDER_CYCLE; frame++)
        for (const blink of [false, true])
          yield { look, f: { mood, line: '', blink, since: 0, shown: 0, frame } as Face }
  // every pose an event gives him, in the moods those events set
  for (const look of SEXTANT_LOOKS)
    for (const act of DUDER_ACTS)
      for (const mood of ['idle', 'think', 'read', 'code', 'happy', 'sad', 'shock'] as Mood[])
        for (let frame = 0; frame < DUDER_CYCLE; frame++)
          yield { look, f: { mood, line: '', blink: false, since: 0, shown: 0, frame, act } as Face }
}

test('no character of the duder ever needs a third colour (every look, mood, frame and blink)', () => {
  const bad: string[] = []
  for (const { look, f } of every()) {
    const cells = duderBleed(f, look)
    if (cells.length) bad.push(`${look} ${f.mood} ${f.act ?? ''} frame ${f.frame}${f.blink ? ' blink' : ''}: ${JSON.stringify(cells)}`)
  }
  expect(bad).toEqual([])
})

test('the sextants carry every pixel of the drawing', () => {
  let lost = 0
  for (const { look, f } of every()) {
    if (f.frame > 3 || f.blink) continue // a sample (time limit); the bleed test above covers every frame
    const want = duderPixels(f, look)
    drawDuder(f, look).forEach((cells, row) => {
      const chars = cells.flatMap(c => [...c.ch].map(ch => ({ bits: bitsOf(ch), color: c.color, bg: c.bg })))
      for (let py = 0; py < 3; py++)
        chars.forEach((c, i) => {
          for (const dx of [0, 1])
            if (((c.bits >> (py * 2 + dx)) & 1 ? c.color : c.bg) !== want[row * 3 + py]?.[i * 2 + dx]) lost++
        })
    })
  }
  expect(lost).toBe(0)
})

test('the duder look is the ad art, pixel for pixel, but for the two brim pixels under the rope', () => {
  // thinking: the lasso is held still, so every pixel of the ad's art is shown (his eyes look up, so they are skipped)
  const f = { mood: 'think' as Mood, line: '', blink: false, since: 0, shown: 0, frame: 0 }
  const grid = duderGrid(f, 'duder')
  let differ = 0
  DUDER_AD_ART.forEach((row, y) => [...row].forEach((c, x) => (differ += c !== '.' && c !== 'E' && grid[y + 1]![x] !== c ? 1 : 0)))
  expect(differ).toBe(2)
  expect(DUDER_AD_ART.length).toBe(31)
  expect(new Set(DUDER_AD_ART.map(r => r.length))).toEqual(new Set([34]))
  expect(JSON.stringify(duderGrid(f, 'crab'))).not.toBe(JSON.stringify(grid))
})

test('the lasso swaps between two places while it spins and is the ad loop held still; the rope never moves', () => {
  const at = (mood: Mood, frame: number) => duderGrid({ mood, line: '', blink: false, since: 0, shown: 0, frame }, 'duder')
  const loop = (g: string[][]) => g.slice(0, 10).map(r => r.join('').replace(/M/g, '.')).join('/')
  // the body below the loop, without the walking feet (art row 30) and the clouds
  const rest = (g: string[][]) => g.slice(10, 31).map(r => r.join('').replace(/E/g, 'O').replace(/M/g, '.')).join('/')
  expect(new Set([0, 1, 2, 3].map(fr => loop(at('idle', fr)))).size).toBe(2)
  expect(loop(at('idle', 4))).toBe(loop(at('idle', 0)))
  expect(new Set([0, 1, 2, 3].map(fr => rest(at('idle', fr)))).size).toBe(1)
  // held still (thinking): the ad's own loop
  expect(loop(at('think', 0)).replace(/T/g, '.').split('/').slice(1).join('/')).toBe(DUDER_AD_ART.slice(0, 9).join('/'))
})

test('his arms move: a wave hello, both up when happy, tapping while busy; and he flies when a push lands', () => {
  const g = (look: 'duder' | 'crab', mood: Mood, frame: number, act?: string) =>
    duderGrid({ mood, line: '', blink: false, since: 0, shown: 0, frame, act }, look)
  const left = (grid: string[][]) => grid.slice(18, 25).map(r => r.slice(0, 4).join('')).join('/')
  const right = (grid: string[][]) => grid.slice(18, 25).map(r => r.slice(20, 24).join('')).join('/')
  const adLeft = left(g('duder', 'think', 0)), adRight = right(g('duder', 'think', 0))
  // a wave: the left arm up on one frame, as the ad drew it on the next
  expect(left(g('duder', 'idle', 0, 'hello'))).not.toBe(adLeft)
  expect(left(g('duder', 'idle', 1, 'hello'))).toBe(adLeft)
  expect(left(g('duder', 'happy', 0, 'done'))).toBe(left(g('duder', 'idle', 0, 'hello')))
  expect(new Set([0, 1].map(fr => left(g('duder', 'code', fr, 'bash')))).size).toBe(2)
  // the duder's right arm holds the rope and never moves; the crab's can drop
  for (const mood of ['idle', 'code', 'happy', 'sad', 'sleep', 'read'] as Mood[])
    for (let fr = 0; fr < 8; fr++) expect(right(g('duder', mood, fr))).toBe(adRight)
  expect(right(g('crab', 'sad', 0))).not.toBe(adRight)
  // flying
  expect(g('crab', 'happy', 0, 'pushed').flat()).toContain('X')
  expect(new Set([0, 1, 2, 3].map(fr => JSON.stringify(g('crab', 'happy', fr, 'pushed')))).size).toBe(4)
})

test('every mood moves', () => {
  for (const mood of ['idle', 'think', 'read', 'code', 'test', 'happy', 'sad', 'shock', 'sleep', 'love'] as Mood[])
    for (const look of DUDER_LOOKS) {
      const frames = new Set(Array.from({ length: 24 }, (_, frame) =>
        JSON.stringify(duderGrid({ mood, line: '', blink: false, since: 0, shown: 0, frame }, look))))
      expect(frames.size).toBeGreaterThan(1)
    }
})

test('greetings and done show for six seconds, then he settles', () => {
  const g = (frame: number, actAt: number) =>
    JSON.stringify(duderGrid({ mood: 'idle', line: '', blink: false, since: 0, shown: 0, frame, act: 'done', actAt }, 'crab'))
  const plain = (frame: number) => JSON.stringify(duderGrid({ mood: 'idle', line: '', blink: false, since: 0, shown: 0, frame }, 'crab'))
  expect(g(4, 0)).not.toBe(plain(4))
  expect(g(12, 0)).toBe(plain(12))
})

test('he walks on the spot (two legs lift, then the other two) and stands still asleep or sad', () => {
  const at = (mood: Mood, frame: number) => duderGrid({ mood, line: '', blink: false, since: 0, shown: 0, frame }, 'duder')
  const feet = (g: string[][]) => g[31]!.slice(0, 22).join('')
  expect(feet(at('idle', 0))).toBe('....OO..OO....OO..OO..')
  expect(feet(at('idle', 1))).toBe('........OO........OO..')
  expect(feet(at('idle', 2))).toBe(feet(at('idle', 0)))
  expect(feet(at('idle', 3))).toBe('....OO........OO......')
  for (let fr = 0; fr < 4; fr++) expect(feet(at('sleep', fr))).toBe(feet(at('idle', 0)))
})

test('two clouds drift past behind him and never share a character with anything else', () => {
  const at = (frame: number, look: (typeof DUDER_LOOKS)[number], mood: Mood = 'idle') =>
    duderGrid({ mood, line: '', blink: false, since: 0, shown: 0, frame }, look)
  const sky = (g: string[][]) => g.slice(0, 6).map(r => r.join('').replace(/[^M]/g, '.')).join('/')
  expect(sky(at(0, 'crab'))).not.toBe(sky(at(3, 'crab')))
  expect(at(5, 'crab').flat().filter(c => c === 'M').length).toBeGreaterThan(10)
  for (const look of SEXTANT_LOOKS)
    for (const mood of ['idle', 'think', 'sleep', 'happy', 'code'] as Mood[])
      for (let frame = 0; frame < DUDER_SKY_CYCLE; frame++) {
        const f = { mood, line: '', blink: false, since: 0, shown: 0, frame }
        expect(duderBleed(f, look)).toEqual([])
      }
})

test("the app crab plays the app's 36 frames, 17 x 12 pixels, each pixel two full blocks wide", () => {
  expect(APP_SEQ.length).toBe(36)
  expect(APP_TICKS.length).toBe(36)
  for (const fr of APP_FRAMES) {
    expect(fr.length).toBe(12)
    expect(new Set(fr.map(r => r.length))).toEqual(new Set([17]))
  }
  const face = (tick: number): Face => ({ mood: 'idle', line: '', blink: false, since: 0, shown: 0, frame: tick >> 2, sub: tick % 4 })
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
