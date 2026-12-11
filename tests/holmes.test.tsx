import { expect, test, type TestBody } from 'claude-code/testing'

import type { Mood } from '../types'
import { bitsOf } from '../hooks/cells'
import { drawHolmes, holmesBleed, holmesPixels, HOLMES_CYCLE, HOLMES_LOOKS, HOLMES_SCHEMES } from '../hooks/holmes'

const MOODS: Mood[] = ['idle', 'think', 'read', 'code', 'test', 'happy', 'sad', 'shock', 'sleep', 'love']
const SEXTANT = /[\u{1FB00}-\u{1FB3B}]/u

const BAND = {
  plugin: 'glorp',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false, isCollapsed: false, isWorking: false, bodyColumns: 80, maxRows: 12,
    scroll: { offset: 0, bodyRows: 40 }, view: {},
  },
} as const

const every = function* () {
  for (const look of HOLMES_LOOKS)
    for (const scheme of HOLMES_SCHEMES)
      for (const mood of MOODS)
        for (let frame = 0; frame < HOLMES_CYCLE; frame++)
          for (const blink of [false, true])
            yield { look, scheme, f: { mood, line: '', blink, since: 0, shown: 0, frame } }
}

test('no character of Holmes ever needs a third colour (every look, scheme, mood, frame and blink)', () => {
  const bad: string[] = []
  for (const { look, scheme, f } of every()) {
    const cells = holmesBleed(f, look, scheme)
    if (cells.length) bad.push(`${look} ${scheme} ${f.mood} frame ${f.frame}${f.blink ? ' blink' : ''}: ${JSON.stringify(cells)}`)
  }
  expect(bad).toEqual([])
})

// exhaustive: about 8s on the owner's PC, slower on CI runners, so it gets 60s
test('the sextants carry every pixel of the drawing', { timeoutMs: 60_000 }, () => {
  let lost = 0
  for (const { look, scheme, f } of every()) {
    if (f.frame > 24) continue
    const want = holmesPixels(f, look, scheme)
    drawHolmes(f, look, scheme).forEach((cells, row) => {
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

test('the looks and schemes differ', () => {
  const f = { mood: 'idle' as Mood, line: '', blink: false, since: 0, shown: 0, frame: 0 }
  const key = (look: (typeof HOLMES_LOOKS)[number], scheme: (typeof HOLMES_SCHEMES)[number]) =>
    JSON.stringify(holmesPixels(f, look, scheme))
  const all = HOLMES_LOOKS.flatMap(look => HOLMES_SCHEMES.map(scheme => key(look, scheme)))
  expect(new Set(all).size).toBe(9)
})

// a store kept in a map, as $.store keeps it across sessions
const withStore = (on: Parameters<TestBody>[1], seed: Record<string, unknown> = {}) => {
  const store = new Map<string, unknown>(Object.entries(seed))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('store.get', (_, e) => ({ value: store.get(e.key) }))
  on('store.set', (_, e) => {
    store.set(e.key, e.value)
    return { value: undefined }
  })
  on('clock.now', () => ({ value: 1_000_000 }))
  on('clock.every', () => ({ value: undefined }))
  on('clock.after', () => ({ value: undefined }))
  return store
}
const textOf = async (ui: { findAll: (q: { type: string }) => Promise<{ text: string }[]> }) =>
  (await ui.findAll({ type: 'Text' })).map(t => t.text ?? '').join('\n')

test('b brings Holmes after Mogo; s cycles his looks, c his colours, both kept in the store', async ($, on) => {
  const store = withStore(on, { claudeIntro: true, dgglIntro: true, crabIntro: true })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  // the default buddy is still Mogo, with no style or colours buttons
  expect((await ui.find({ key: 'buddy' }))?.props.label).toBe('buddy: mogo')
  expect(await ui.find({ key: 'style' })).toBeUndefined()
  expect(await ui.find({ key: 'colours' })).toBeUndefined()

  await ui.press({ key: 'buddy' })
  expect((await ui.find({ key: 'buddy' }))?.props.label).toBe('buddy: holmes')
  expect((await ui.find({ key: 'style' }))?.props.label).toBe('style: owl')
  expect((await ui.find({ key: 'colours' }))?.props.label).toBe('colours: classic')
  // his intro, once
  expect(store.get('holmesIntro')).toBe(true)
  expect(SEXTANT.test(await textOf(ui))).toBe(true)

  await ui.press({ key: 'style' })
  expect((await ui.find({ key: 'style' }))?.props.label).toBe('style: horned')
  expect(store.get('holmesLook')).toBe('horned')
  await ui.press({ key: 'colours' })
  expect((await ui.find({ key: 'colours' }))?.props.label).toBe('colours: film noir')
  expect(store.get('holmesScheme')).toBe('noir')
  await ui.press({ key: 'colours' })
  await ui.press({ key: 'colours' })
  expect(store.get('holmesScheme')).toBe('classic')

  // round the buddies and back: Holmes returns in the look last picked
  for (let i = 0; i < 6; i++) await ui.press({ key: 'buddy' })   // six buddies since the duder (0.17.0; the crab since 0.26.0)
  expect((await ui.find({ key: 'style' }))?.props.label).toBe('style: horned')
  await ui.unmount()
})

test('a saved buddy and scheme load as they were', async ($, on) => {
  // variant 0 is Mogo; Holmes's looks were added at the end, so a saved index keeps its meaning
  withStore(on, { claudeIntro: true, dgglIntro: true, crabIntro: true, variant: 0, holmesScheme: 'midnight' })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect((await ui.find({ key: 'buddy' }))?.props.label).toBe('buddy: mogo')
  await ui.press({ key: 'buddy' })
  expect((await ui.find({ key: 'colours' }))?.props.label).toBe('colours: midnight')
  await ui.unmount()
})

test('Holmes is drawn in half blocks in the apps', async ($, on) => {
  withStore(on, { claudeIntro: true, dgglIntro: true, crabIntro: true, holmesIntro: true, variant: 8 })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  for (const surface of ['desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    expect((await ui.find({ key: 'buddy' }))?.props.label).toBe('buddy: holmes')
    const all = await textOf(ui)
    expect(SEXTANT.test(all)).toBe(false)
    expect(all.includes('▀')).toBe(true)
    await ui.unmount()
  }
})

test('the band has no stats line (no level, belly or pets counter)', async ($, on) => {
  withStore(on, { claudeIntro: true, dgglIntro: true, crabIntro: true, pet: { xp: 500, fedAt: 1, pets: 9 } })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  await ui.press({ key: 'pet' })
  const all = await textOf(ui)
  expect(/lvl|belly|pets/.test(all)).toBe(false)
  expect(all.includes('█░')).toBe(false)
  // petting still works: the pet button is there and he answers
  expect((await ui.find({ key: 'pet' }))?.props.label).toBe('pet')
  await ui.unmount()
})
