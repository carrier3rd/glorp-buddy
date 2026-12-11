import { expect, test } from 'claude-code/testing'

const BAND = {
  plugin: 'glorp',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false, isCollapsed: false, isWorking: false, bodyColumns: 80, maxRows: 12,
    scroll: { offset: 0, bodyRows: 40 }, view: {},
  },
} as const

const SEXTANT = /[\u{1FB00}-\u{1FB3B}]/u

test('apps get the art in half blocks, the terminal keeps the sextants', async ($, on) => {
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  // looks already introduced, so the default buddy (Mogo) shows
  on('store.get', (_, e) => ({ value: /Intro$/.test(e.key) ? true : undefined }))
  on('store.set', () => ({ value: undefined }))
  on('clock.now', () => ({ value: 1_000_000 }))
  on('clock.every', () => ({ value: undefined }))
  on('clock.after', () => ({ value: undefined }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  for (const surface of ['desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    const texts = await ui.findAll({ type: 'Text' })
    const all = texts.map(t => t.text ?? '').join('\n')
    expect(SEXTANT.test(all)).toBe(false)
    expect(all.includes('▀')).toBe(true)
    await ui.unmount()
  }

  const term = await $.ui.mount({ ...BAND, surface: 'terminal' })
  const termText = (await term.findAll({ type: 'Text' })).map(t => t.text ?? '').join('\n')
  expect(SEXTANT.test(termText)).toBe(true)
  await term.unmount()
})

// 0.30.0: the `art` setting, for terminal fonts without Unicode 13 sextants (they would show as boxes)
test('with art set to half blocks the terminal gets no sextants', { options: { art: 'half blocks' } }, async ($, on) => {
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('store.get', (_, e) => ({ value: /Intro$/.test(e.key) ? true : undefined }))
  on('store.set', () => ({ value: undefined }))
  on('clock.now', () => ({ value: 1_000_000 }))
  on('clock.every', () => ({ value: undefined }))
  on('clock.after', () => ({ value: undefined }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  const all = (await ui.findAll({ type: 'Text' })).map(t => t.text ?? '').join('\n')
  expect(SEXTANT.test(all)).toBe(false)
  expect(all.includes('▀')).toBe(true)
  await ui.unmount()
})

// 0.31.0: one colour, for black-and-white terminals: no colour or background anywhere in the art, every buddy
const monoStart = async ($: any, on: any, env: Record<string, string> = {}) => {
  on('session.start', (_: unknown, e: any) => ({ cwd: e.cwd }))
  on('store.get', (_: unknown, e: any) => ({ value: /Intro$/.test(e.key) ? true : undefined }))
  on('store.set', () => ({ value: undefined }))
  on('env.get', (_: unknown, e: any) => ({ value: env[e.name] }))
  on('clock.now', () => ({ value: 1_000_000 }))
  on('clock.every', () => ({ value: undefined }))
  on('clock.after', () => ({ value: undefined }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
}
const colouredArt = async (ui: any) =>
  (await ui.findAll({ type: 'Text' })).filter((t: any) => t.props?.color !== undefined || t.props?.backgroundColor !== undefined)

test('one colour: every buddy and look in the text colour alone, on every surface', { options: { colour: 'one colour' }, timeoutMs: 30_000 }, async ($, on) => {
  await monoStart($, on)
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    const seen = new Set<string>()
    for (let i = 0; i < 16; i++) {
      seen.add(String((await ui.find({ key: 'buddy' }))?.props.label))
      expect(await colouredArt(ui)).toEqual([])
      const all = (await ui.findAll({ type: 'Text' })).map((t: any) => t.text ?? '').join('\n')
      expect(/[\u{E000}-\u{F8FF}]/u.test(all)).toBe(false) // never the tile font
      if (surface !== 'terminal') expect(SEXTANT.test(all)).toBe(false)
      expect(await ui.find({ key: 'colours' })).toBeUndefined() // Holmes's colour schemes mean nothing here
      await ui.press({ key: (await ui.find({ key: 'style' })) && i % 2 ? 'style' : 'buddy' })
    }
    expect(seen.size).toBe(6)
    await ui.unmount()
  }
})

test('auto colour goes to one colour where NO_COLOR is set, and stays in colour where it is not', async ($, on) => {
  await monoStart($, on, { NO_COLOR: '1' })
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await colouredArt(ui)).toEqual([])
  await ui.unmount()
})

test('auto colour keeps the colours in an ordinary terminal', async ($, on) => {
  await monoStart($, on, { TERM: 'xterm-256color' })
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect((await colouredArt(ui)).length).toBeGreaterThan(0)
  await ui.unmount()
})

// 0.32.0: Claude Code full screen in a short terminal leaves the band maybe 8-9 rows; the soccer crab (11 rows in half
// blocks) used to be cut off by the band's scroll window. Too short, it is redrawn in sextants at 8 rows
test('a crab taller than the band is drawn smaller in sextants instead of being cut off', async ($, on) => {
  await monoStart($, on, { TERM: 'xterm-256color' })
  // the art's rows come first, each a Text as wide as the drawing (its coloured runs, also Texts, are narrower)
  const artRows = async (ui: any): Promise<string[]> => {
    const texts: string[] = (await ui.findAll({ type: 'Text' })).map((t: any) => [...(t.text ?? '')].length > 0 ? t.text : '')
    const width = [...(texts[0] ?? '')].length
    return texts.filter(t => [...t].length === width)
  }
  const toSoccer = async (ui: any) => {
    for (let i = 0; i < 8 && !String((await ui.find({ key: 'buddy' }))?.props.label).endsWith('crab'); i++) await ui.press({ key: 'buddy' })
    for (let i = 0; i < 3 && !String((await ui.find({ key: 'style' }))?.props.label).endsWith('soccer'); i++) await ui.press({ key: 'style' })
    expect(String((await ui.find({ key: 'style' }))?.props.label)).toBe('style: soccer')
  }
  const short = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, maxRows: 9 } })
  await toSoccer(short)
  const small = await artRows(short)
  expect(small.length).toBeLessThanOrEqual(9)
  expect(SEXTANT.test(small.join('\n'))).toBe(true)
  await short.unmount()

  const tall = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, maxRows: 20 } })
  const full = await artRows(tall)
  expect(full.length).toBeGreaterThanOrEqual(11) // a blank row whose one run fills it counts twice
  expect(SEXTANT.test(full.join('\n'))).toBe(false)
  await tall.unmount()
})

// 0.32.0: the French crab is reachable with b and s in Claude Code's band and draws there, full size and when short
test('the French crab shows in the band: b to the crab, s to french', async ($, on) => {
  await monoStart($, on, { TERM: 'xterm-256color' })
  for (const maxRows of [20, 9]) {
    const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, maxRows } })
    for (let i = 0; i < 8 && !String((await ui.find({ key: 'buddy' }))?.props.label).endsWith('crab'); i++) await ui.press({ key: 'buddy' })
    for (let i = 0; i < 3 && !String((await ui.find({ key: 'style' }))?.props.label).endsWith('french'); i++) await ui.press({ key: 'style' })
    expect(String((await ui.find({ key: 'style' }))?.props.label)).toBe('style: french')
    const texts = await ui.findAll({ type: 'Text' })
    // his beret's navy is in the art
    expect(texts.some((t: any) => t.props?.color === '#1d2340' || t.props?.backgroundColor === '#1d2340')).toBe(true)
    if (maxRows === 9) expect(SEXTANT.test(texts.map((t: any) => t.text ?? '').join('\n'))).toBe(true)
    await ui.unmount()
  }
})
