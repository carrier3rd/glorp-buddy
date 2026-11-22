import { expect, test } from 'claude-code/testing'

const BAND = {
  plugin: 'glorp',
  component: 'AbovePrompt',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, bodyColumns: 80 },
} as const

test('apps get Mogo as an SVG, the terminal keeps the sextants', async ($, on) => {
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  // looks already introduced, so the default buddy (Mogo) shows
  on('store.get', (_, e) => ({ value: /Intro$/.test(e.key) ? true : undefined }))
  on('store.set', () => ({ value: undefined }))
  on('clock.now', () => ({ value: 1_000_000 }))
  on('clock.every', () => ({ value: undefined }))
  on('clock.after', () => ({ value: undefined }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const desk = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const svg = await desk.find({ type: 'Svg' })
  expect(svg).toBeDefined()
  const source = String((svg?.props as { source?: string } | undefined)?.source ?? '')
  expect(source.startsWith('<svg')).toBe(true)
  expect(source.includes('<rect')).toBe(true)
  console.log('SVG_SOURCE ' + source)
  await desk.unmount()

  const term = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await term.find({ type: 'Svg' })).toBeUndefined()
  await term.unmount()
})
