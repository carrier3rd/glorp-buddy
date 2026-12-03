import { expect, mock, test } from 'claude-code/testing'

import { IMAGE_BOX, IMAGE_KEY, imageAt } from '../hooks/duder'
import { APP_FRAMES } from '../hooks/appcrab_frames'
import { SOCCER_FRAMES } from '../hooks/soccer_frames'
import { IMAGE_FRAMES, IMAGE_INDEX, IMAGE_SCALE, IMAGE_SIZE } from '../hooks/image_frames'

const BAND = {
  plugin: 'glorp',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false, isCollapsed: false, isWorking: false, bodyColumns: 80, maxRows: 12,
    scroll: { offset: 0, bodyRows: 40 }, view: {},
  },
} as const

const ALT = 'the Image draws its alt here: the terminal draws neither kitty placeholder images (no) nor iTerm2 inline images (no)'

// a fresh store: every intro unseen, so the session ends on the newest, the app crab
const start = async ($: Parameters<Parameters<typeof test>[1]>[0], on: Parameters<Parameters<typeof test>[1]>[1], blit: () => { deny?: string }) => {
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  mock.store(on)
  const clock = mock.clock(on, { now: 1_000_000 })
  const blits: { key: string; png: string }[] = []
  on('ui.blit', (_, e) => {
    const src = (e as { source?: { png?: string } }).source
    blits.push({ key: (e as { key: string }).key, png: src?.png ?? '' })
    return { value: blit() }
  })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  return { clock, blits }
}

test('the generated PNG frames line up with the source frames (rerun tools/make_image_frames.py if not)', () => {
  expect(IMAGE_INDEX.app!.length).toBe(APP_FRAMES.length)
  expect(IMAGE_INDEX.soccer!.length).toBe(SOCCER_FRAMES.length)
  expect(IMAGE_SIZE.app).toEqual([17 * IMAGE_SCALE, 12 * IMAGE_SCALE])
  expect(IMAGE_SIZE.soccer).toEqual([33 * IMAGE_SCALE, 22 * IMAGE_SCALE])
  for (const look of ['app', 'soccer'] as const) {
    expect(Math.max(...IMAGE_INDEX[look]!)).toBe(IMAGE_FRAMES[look]!.length - 1)
    // each PNG starts with the PNG signature
    for (const b64 of IMAGE_FRAMES[look]!) expect(b64.startsWith('iVBORw0KGgo')).toBe(true)
  }
  // about 14 columns wide, keeping his shape on 1:2 cells
  expect(IMAGE_BOX.app).toEqual({ columns: 14, rows: 5 })
  expect(IMAGE_BOX.soccer).toEqual({ columns: 15, rows: 5 })
})

test('where the terminal draws images, the crab is one keyed Image animated by blits', async ($, on) => {
  const { clock, blits } = await start($, on, () => ({}))
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  const img = await ui.find({ type: 'Image' })
  expect(img?.key).toBe(IMAGE_KEY)
  expect(img?.props.columns).toBe(14)
  expect(img?.props.rows).toBe(5)
  expect(img?.props.alt).toBe(' ')
  expect((img?.props.source as { png: string }).png).toBe(imageAt('app', 0))
  // no half-block tiles drawn beside it
  const tiles = (await ui.findAll({ type: 'Text' })).map(t => t.text).join('')
  expect(tiles.includes('██')).toBe(false)

  await clock.advance(3000)
  expect(blits.length).toBeGreaterThan(10)
  expect(blits.every(b => b.key === IMAGE_KEY)).toBe(true)
  expect(new Set(blits.map(b => b.png)).size).toBeGreaterThan(3)
  expect((await ui.find({ type: 'Image' }))?.key).toBe(IMAGE_KEY)
  await ui.unmount()
})

test('a blit refused because the Image draws its alt turns image mode off: back to the half blocks', async ($, on) => {
  const { clock, blits } = await start($, on, () => ({ deny: ALT }))
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await ui.find({ type: 'Image' })).toBeDefined()
  await clock.advance(3000)
  expect(blits.length).toBeGreaterThan(0)
  expect(await ui.find({ type: 'Image' })).toBeUndefined()
  const tiles = (await ui.findAll({ type: 'Text' })).map(t => t.text).join('')
  expect(tiles.includes('██')).toBe(true)
  // and it stays off: no more blits
  const seen = blits.length
  await clock.advance(2000)
  expect(blits.length).toBe(seen)
  await ui.unmount()
})

test('a refusal that says nothing about images (not mounted) keeps image mode', async ($, on) => {
  const { clock } = await start($, on, () => ({ deny: 'nothing of this plugin is mounted there' }))
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  await clock.advance(3000)
  expect((await ui.find({ type: 'Image' }))?.key).toBe(IMAGE_KEY)
  await ui.unmount()
})

test('the apps never get the Image', async ($, on) => {
  await start($, on, () => ({}))
  for (const surface of ['desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    expect(await ui.find({ type: 'Image' })).toBeUndefined()
    await ui.unmount()
  }
})
