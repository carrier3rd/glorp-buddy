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
