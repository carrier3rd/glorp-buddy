import { expect, test } from 'claude-code/testing'

import type { Mood } from '../types'
import { bitsOf } from '../hooks/cells'
import { drawDuder, duderBleed, duderPixels, DUDER_CYCLE, DUDER_LOOKS } from '../hooks/duder'

const MOODS: Mood[] = ['idle', 'think', 'read', 'code', 'test', 'happy', 'sad', 'shock', 'sleep', 'love']

const every = function* () {
  for (const look of DUDER_LOOKS)
    for (const mood of MOODS)
      for (let frame = 0; frame < DUDER_CYCLE; frame++)
        for (const blink of [false, true])
          yield { look, f: { mood, line: '', blink, since: 0, shown: 0, frame } }
}

test('no character of the duder ever needs a third colour (every look, mood, frame and blink)', () => {
  const bad: string[] = []
  for (const { look, f } of every()) {
    const cells = duderBleed(f, look)
    if (cells.length) bad.push(`${look} ${f.mood} frame ${f.frame}${f.blink ? ' blink' : ''}: ${JSON.stringify(cells)}`)
  }
  expect(bad).toEqual([])
})

test('the sextants carry every pixel of the drawing', () => {
  let lost = 0
  for (const { look, f } of every()) {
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

test('the lasso spins while idle and the two looks differ', () => {
  const f = (frame: number) => ({ mood: 'idle' as Mood, line: '', blink: false, since: 0, shown: 0, frame })
  expect(JSON.stringify(duderPixels(f(0), 'duder'))).not.toBe(JSON.stringify(duderPixels(f(2), 'duder')))
  expect(JSON.stringify(duderPixels(f(0), 'duder'))).not.toBe(JSON.stringify(duderPixels(f(0), 'crab')))
})
