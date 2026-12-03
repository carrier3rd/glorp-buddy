import { expect, test } from 'claude-code/testing'

import type { Face, Mood } from '../types'
import { bitsOf } from '../hooks/cells'
import { drawDuder, duderBleed, duderGrid, duderPixels, DUDER_ACTS, DUDER_AD_ART, DUDER_CYCLE, DUDER_LOOKS } from '../hooks/duder'

const MOODS: Mood[] = ['idle', 'think', 'read', 'code', 'test', 'happy', 'sad', 'shock', 'sleep', 'love']

const every = function* () {
  for (const look of DUDER_LOOKS)
    for (const mood of MOODS)
      for (let frame = 0; frame < DUDER_CYCLE; frame++)
        for (const blink of [false, true])
          for (const sub of [0, 1])
            yield { look, f: { mood, line: '', blink, since: 0, shown: 0, frame, sub } as Face }
  // every pose an event gives him, in the moods those events set
  for (const look of DUDER_LOOKS)
    for (const act of DUDER_ACTS)
      for (const mood of ['idle', 'think', 'read', 'code', 'happy', 'sad', 'shock'] as Mood[])
        for (let frame = 0; frame < DUDER_CYCLE; frame++)
          for (const sub of [0, 1])
            yield { look, f: { mood, line: '', blink: false, since: 0, shown: 0, frame, act, sub } as Face }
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
    if (f.frame > 11) continue // the first 6 seconds of each: every shape appears in them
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
  const f = { mood: 'idle' as Mood, line: '', blink: false, since: 0, shown: 0, frame: 0 }
  const grid = duderGrid(f, 'duder')
  let differ = 0
  DUDER_AD_ART.forEach((row, y) => [...row].forEach((c, x) => (differ += grid[y + 1]![x] !== c ? 1 : 0)))
  expect(differ).toBe(2)
  expect(DUDER_AD_ART.length).toBe(31)
  expect(new Set(DUDER_AD_ART.map(r => r.length))).toEqual(new Set([34]))
  expect(JSON.stringify(duderGrid(f, 'crab'))).not.toBe(JSON.stringify(grid))
})

test('the lasso spins through real frames and comes back to the ad art; the rope under it never moves', () => {
  const at = (q: number) => duderGrid({ mood: 'idle' as Mood, line: '', blink: false, since: 0, shown: 0, frame: q >> 1, sub: q % 2 }, 'duder')
  const loop = (g: string[][]) => g.slice(0, 10).map(r => r.join('')).join('/')
  const rest = (g: string[][]) => g.slice(10).map(r => r.join('').replace(/E/g, 'O')).join('/')
  // idle: a new loop every half second, 12 in a turn, 5 different shapes
  const turn = Array.from({ length: 12 }, (_, i) => loop(at(i * 2)))
  expect(new Set(turn).size).toBe(5)
  expect(loop(at(24))).toBe(turn[0]!)
  expect(new Set(Array.from({ length: 12 }, (_, i) => rest(at(i * 2)))).size).toBe(1)
})

test('his legs scuttle while he works, he jumps when happy, and he flies when a push lands', () => {
  const g = (mood: Mood, q: number, act?: string) =>
    duderGrid({ mood, line: '', blink: false, since: 0, shown: 0, frame: q >> 1, sub: q % 2, act }, 'crab').map(r => r.join('')).join('/')
  expect(new Set([0, 1, 2, 3].map(q => g('code', q, 'bash'))).size).toBeGreaterThan(2)
  expect(g('happy', 3, 'done')).toContain('G')
  expect(g('happy', 0, 'done')).not.toContain('G')
  expect(g('happy', 0, 'pushed')).toContain('X')
  expect(new Set([0, 1, 2, 3].map(q => g('happy', q, 'pushed'))).size).toBe(4)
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
