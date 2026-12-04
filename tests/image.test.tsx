import { expect, mock, test } from 'claude-code/testing'

import type { Mood } from '../types'
import { IMAGE_KEY, IMAGE_MOOD, IMAGE_STYLES, imageAt, imageBox, imageLookOf, POPUP } from '../hooks/duder'
import { IMAGE_ART, IMAGE_BOX, IMAGE_FRAMES, IMAGE_SEQ } from '../hooks/image_frames'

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
  // a store kept in a map (fresh: every intro unseen)
  const store = new Map<string, unknown>()
  on('store.get', (_, e) => ({ value: store.get(e.key) }))
  on('store.set', (_, e) => {
    store.set(e.key, e.value)
    return { value: undefined }
  })
  // the turn's own events answer with themselves
  on('prompt.submit', (_, e) => e)
  on('turn.complete', (_, e) => ({ ...e, text: 'done' }))
  const clock = mock.clock(on, { now: 1_000_000 })
  const blits: { key: string; png: string }[] = []
  on('ui.blit', (_, e) => {
    const src = (e as { source?: { png?: string } }).source
    blits.push({ key: (e as { key: string }).key, png: src?.png ?? '' })
    return { value: blit() }
  })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  return { clock, blits, store }
}

const MOODS: Mood[] = ['idle', 'think', 'read', 'code', 'test', 'happy', 'sad', 'shock', 'sleep', 'love']
const LOOKS = [...IMAGE_STYLES, POPUP, ...new Set(Object.values(IMAGE_MOOD).filter((m): m is string => !!m))]
// the PNG's width and height, read from its IHDR
const pngSize = (b64: string): [number, number] => {
  const bin = atob(b64.slice(0, 40))
  const at = (i: number) => ((bin.charCodeAt(i) << 24) | (bin.charCodeAt(i + 1) << 16) | (bin.charCodeAt(i + 2) << 8) | bin.charCodeAt(i + 3)) >>> 0
  return [at(16), at(20)]
}

test('every image look has frames, a loop on the 125ms clock and a box that keeps his shape (rerun tools/make_image_frames.py if not)', () => {
  expect([...IMAGE_STYLES]).toEqual(['laptop', 'soccer_turn', 'clouds', 'walk'])
  expect(LOOKS.length).toBe(4 + 1 + 7)
  for (const look of LOOKS) {
    const frames = IMAGE_FRAMES[look]!
    const seq = IMAGE_SEQ[look]!
    expect(frames.length).toBeGreaterThan(1)
    expect(seq.length).toBeGreaterThan(1)
    // every frame is shown, none twice over: the frames are deduplicated and all used
    expect(new Set(seq).size).toBe(frames.length)
    expect(new Set(frames).size).toBe(frames.length)
    for (const b64 of frames) {
      expect(b64.startsWith('iVBORw0KGgo')).toBe(true)
      // 10 x 20 image pixels a cell: the box keeps his shape exactly
      expect(pngSize(b64)).toEqual([IMAGE_BOX[look]!.columns * 10, IMAGE_BOX[look]!.rows * 20])
    }
    // the band's height hardly moves: 6 rows, the tall soccer and clouds pictures 7-8
    expect(IMAGE_BOX[look]!.rows).toBeGreaterThanOrEqual(6)
    expect(IMAGE_BOX[look]!.rows).toBeLessThanOrEqual(8)
    expect(IMAGE_ART[look]![0]).toBeLessThanOrEqual(IMAGE_BOX[look]!.columns * 10)
  }
  // all moods share one box, so a new mood never moves the band
  const moodBoxes = new Set(Object.values(IMAGE_MOOD).filter((m): m is string => !!m).map(m => JSON.stringify(IMAGE_BOX[m])))
  expect(moodBoxes.size).toBe(1)
  // the keepy-uppy loop keeps its 3 seconds; the laptop crab its own timing
  expect(IMAGE_SEQ.soccer_turn!.length).toBe(24)
  expect(IMAGE_SEQ.popup!.length).toBeLessThan(24)
})

test('each mood has its own animation; at rest he shows the style; the pop-up comes first', () => {
  expect(IMAGE_MOOD).toEqual({
    idle: undefined, think: 'mood_thinking', read: 'mood_reading', code: 'mood_writing', test: 'mood_commands',
    happy: 'mood_greeting', love: 'mood_greeting', sleep: 'mood_asleep', sad: 'mood_error', shock: 'mood_error',
  })
  for (const mood of MOODS) {
    for (const style of IMAGE_STYLES) {
      expect(imageLookOf(mood, style, 0)).toBe(POPUP)
      expect(imageLookOf(mood, style, IMAGE_SEQ.popup!.length)).toBe(mood === 'idle' ? style : IMAGE_MOOD[mood])
    }
  }
  expect(imageBox('nope')).toEqual(IMAGE_BOX.laptop!)
  // the loops wrap
  expect(imageAt('clouds', IMAGE_SEQ.clouds!.length + 3)).toBe(imageAt('clouds', 3))
})

test('where the terminal draws images, the crab is one keyed Image animated by blits', async ($, on) => {
  const { clock, blits } = await start($, on, () => ({}))
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  const img = await ui.find({ type: 'Image' })
  expect(img?.key).toBe(IMAGE_KEY)
  // a new session opens with the pop-up
  expect(img?.props.columns).toBe(IMAGE_BOX.popup!.columns)
  expect(img?.props.rows).toBe(IMAGE_BOX.popup!.rows)
  expect(img?.props.alt).toBe(' ')
  expect((img?.props.source as { png: string }).png).toBe(imageAt(POPUP, 0))
  // no half-block tiles drawn beside it
  const tiles = (await ui.findAll({ type: 'Text' })).map(t => t.text).join('')
  expect(tiles.includes('██')).toBe(false)

  await clock.advance(3000)
  expect(blits.length).toBeGreaterThan(10)
  expect(blits.every(b => b.key === IMAGE_KEY)).toBe(true)
  expect(new Set(blits.map(b => b.png)).size).toBeGreaterThan(3)
  // then the style he had in tiles (the app crab: the laptop) takes over, in its own box
  const after = await ui.find({ type: 'Image' })
  expect(after?.key).toBe(IMAGE_KEY)
  expect(after?.props.columns).toBe(IMAGE_BOX.laptop!.columns)
  expect(IMAGE_FRAMES.laptop).toContain((after?.props.source as { png: string }).png)
  expect(blits.slice(-4).every(b => IMAGE_FRAMES.laptop!.includes(b.png))).toBe(true)
  // the pop-up's frames were blitted, and only while it played
  expect(blits.some(b => IMAGE_FRAMES.popup!.includes(b.png))).toBe(true)
  await ui.unmount()
})

test('s cycles the image styles as a picture (kept in the store), and the label says which', async ($, on) => {
  const { clock, store } = await start($, on, () => ({}))
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  await clock.advance(3000)
  expect((await ui.find({ key: 'style' }))?.props.label).toBe('style: laptop')
  for (const style of ['soccer_turn', 'clouds', 'walk', 'laptop'] as const) {
    await ui.press({ key: 'style' })
    await clock.advance(500)
    expect((await ui.find({ key: 'style' }))?.props.label).toBe(`style: ${style}`)
    const img = await ui.find({ type: 'Image' })
    expect(img?.props.columns).toBe(IMAGE_BOX[style]!.columns)
    expect(img?.props.rows).toBe(IMAGE_BOX[style]!.rows)
    expect(IMAGE_FRAMES[style]).toContain((img?.props.source as { png: string }).png)
  }
  await ui.press({ key: 'style' })
  expect(store.get('crabImageStyle')).toBe('soccer_turn')
  await ui.unmount()
})

test('a mood shows its own animation, then back to the style when the turn is done', async ($, on) => {
  const { clock } = await start($, on, () => ({}))
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  await clock.advance(3000)
  await $.prompt.submit({ text: 'hi' })
  await clock.advance(500)
  let img = await ui.find({ type: 'Image' })
  expect(IMAGE_FRAMES.mood_thinking).toContain((img?.props.source as { png: string }).png)
  expect(img?.props.columns).toBe(IMAGE_BOX.mood_thinking!.columns)
  await $.turn.complete({ answer: 'done' })
  await clock.advance(500)
  img = await ui.find({ type: 'Image' })
  expect(IMAGE_FRAMES.laptop).toContain((img?.props.source as { png: string }).png)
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
  // the half blocks keep their own style button (the tile looks, as before 0.28.0)
  expect((await ui.find({ key: 'style' }))?.props.label).toBe('style: app')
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
