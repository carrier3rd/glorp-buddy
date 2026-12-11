import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Face, Mood } from '../types'
import { toCompact, toHalfBlocks, toMono } from './cells'
import { HOLMES_SCHEMES, SCHEME_LABEL } from './holmes'
import { NATIVE_HALF_LOOKS } from './duder'
import {
  BUDDIES, buddyOf, drawCat, GLORP, HOLMES_INTRO, HOLMES_SCHEME_LINES, isHolmes, LINES, lookIndex, LOOKS, pick, VARIANTS,
  type Lines,
} from './buddies'

const face = atom({ plugin: 'glorp', key: 'face' } as const, {
  mood: 'idle',
  line: 'glorp.',
  blink: false,
  since: 0,
  shown: 0,
  frame: 0,
} as Face)
const variant = atom({ plugin: 'glorp', key: 'variant' } as const, 0)
// Holmes's colour scheme, an index into HOLMES_SCHEMES (`c` cycles it)
const scheme = atom({ plugin: 'glorp', key: 'scheme' } as const, 0)

// the art, moods and lines live in buddies.ts (shared with the standalone terminal buddy in cli/)
const shownLook = async ($: EngineInterface) => VARIANTS[(await read($, variant)) % VARIANTS.length]?.name ?? ''
const lines = async ($: EngineInterface): Promise<Lines> => LINES[buddyOf(await shownLook($)).name] ?? GLORP

// a buddy says hello as it appears; Holmes gives his intro instead the first time he's shown
async function greet($: EngineInterface, mood: Mood) {
  if (isHolmes(await shownLook($)) && !(await $.store.get('holmesIntro'))) {
    await $.store.set('holmesIntro', true)
    return say($, mood, pick(HOLMES_INTRO))
  }
  await say($, mood, pick((await lines($)).hello), 'hello')
}

async function say($: EngineInterface, mood: Mood, line: string, act?: string) {
  const now = await $.clock.now()
  await update($, face, f => ({ ...f, mood, line, act, actAt: f.frame, blink: false, since: now, shown: 0, at: mood !== f.mood ? f.frame : f.at }))
}

// one tick every 125ms: the typewriter moves on every tick, the body every fourth
async function tick($: EngineInterface, n: number) {
  const f = await read($, face)
  const now = await $.clock.now()
  const isTyping = f.shown < f.line.length
  const isFrame = n % 4 === 0
  // dggL animates every 250ms: halfway through each frame it moves on to the frame's second half
  const shownName = VARIANTS[(await read($, variant)) % VARIANTS.length]?.name ?? ''
  const isHalf = n % 4 === 2 && shownName === 'dggL'
  if (isHalf && !isTyping) return void (await update($, face, g => ({ ...g, sub: 1 })))
  // the app crab (0.23.0) moves on every 125ms tick: sub counts the ticks within the frame
  if (NATIVE_HALF_LOOKS.includes(shownName) && n % 4 !== 0 && !isTyping) return void (await update($, face, g => ({ ...g, sub: n % 4 })))
  if (!isTyping && !isFrame && !isHalf) return

  let next: Face = isTyping ? { ...f, shown: Math.min(f.line.length, f.shown + 2) } : f
  if (isHalf) next = { ...next, sub: 1 }
  if (NATIVE_HALF_LOOKS.includes(shownName) && n % 4 !== 0) next = { ...next, sub: n % 4 }
  if (isFrame) {
    // the counter wraps after ~5 days, so Mogo's spin never jumps in a normal session
    next = { ...next, frame: (f.frame + 1) % 960_000, sub: 0, blink: !f.blink && Math.random() < 0.15 }
    if (f.mood !== 'sleep' && now - f.since > 10 * 60_000) {
      next = { ...next, mood: 'sleep', line: pick((await lines($)).sleep), act: undefined, shown: 0, blink: false }
    }
  }
  await update($, face, () => next)
}

export const register: Register = (on, options) => {
  // settings (userConfig in plugin.json, 0.30.0): `art` "half blocks" draws every buddy in half blocks in the terminal
  // too, for fonts without Unicode 13 sextants (they show as boxes); `soccerTileFont` draws keepy-uppy in the
  // GlorpTiles18 font tiles, only for a terminal with that font installed (the owner's PC)
  const halfBlocksEverywhere = options?.art === 'half blocks'
  const soccerTileFont = options?.soccerTileFont === true
  // `colour` (0.31.0): "one colour" draws every buddy in the terminal's own text colour; "auto" (the default) does
  // that where the terminal says it shows no colour (NO_COLOR set, FORCE_COLOR=0, TERM=dumb), read at session start
  const colourSetting = String(options?.colour ?? 'auto')
  let colourless = false
  on('session.start', async ($, e, next) => {
    // an environment the engine won't read (or a host without one) counts as colour: never let it stop the start
    const safe = (p: Promise<string | undefined>) => p.then(v => v ?? '', () => '')
    const [noColor, forceColor, term] = await Promise.all([
      safe($.env.get('NO_COLOR')),
      safe($.env.get('FORCE_COLOR')),
      safe($.env.get('TERM')),
    ])
    colourless = noColor !== '' || forceColor === '0' || term === 'dumb'
    const savedVariant = Number((await $.store.get('variant')) ?? 0)
    await update($, variant, () => (Number.isFinite(savedVariant) ? savedVariant : 0))
    const savedScheme = (HOLMES_SCHEMES as readonly string[]).indexOf(String((await $.store.get('holmesScheme')) ?? ''))
    await update($, scheme, () => Math.max(0, savedScheme))
    // a new look is shown once, the first time it loads (0.4.0 claude, 0.5.0 dggL, 0.17.0 duder, 0.26.0 the crab); `s` then cycles as usual
    for (const [look, key] of [['claude', 'claudeIntro'], ['dggL', 'dgglIntro'], ['app', 'crabIntro']] as const) {
      if (await $.store.get(key)) continue
      const at = VARIANTS.findIndex(v => v.name === look)
      await update($, variant, () => at)
      await $.store.set('variant', at)
      await $.store.set(key, true)
    }
    await greet($, 'idle')

    let n = 0
    $.clock.every(125, () => {
      n += 1
      void tick($, n)
    })

    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    const f = await read($, face)
    await say($, 'think', pick(f.mood === 'sleep' ? (await lines($)).wake : (await lines($)).think), f.mood === 'sleep' ? 'wake' : 'think')
    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    const t = e.tool
    let cmd = ''
    if (e.tool === 'Bash') cmd = e.command
    const isTest = /pytest|npm test|jest|vitest/.test(cmd)
    const isPush = /git push/.test(cmd)

    if (t === 'Read' || t === 'Grep' || t === 'Glob') await say($, 'read', pick((await lines($)).read), 'read')
    else if (t === 'Edit' || t === 'Write' || t === 'NotebookEdit') await say($, 'code', pick((await lines($)).code), 'code')
    else if (t === 'Agent') await say($, 'happy', pick((await lines($)).agent), 'agent')
    else if (t === 'WebSearch' || t === 'WebFetch') await say($, 'read', pick((await lines($)).web), 'web')
    else if (isTest) await say($, 'test', pick((await lines($)).test), 'test')
    else if (isPush) await say($, 'shock', pick((await lines($)).push), 'push')
    else if (t === 'Bash') await say($, 'code', pick((await lines($)).bash), 'bash')

    const ran = await next(e)

    if (ran.deny !== undefined) await say($, 'sad', pick((await lines($)).denied), 'denied')
    else if (ran.isError) await say($, 'sad', pick(isTest ? (await lines($)).testFail : (await lines($)).error), isTest ? 'testFail' : 'error')
    else if (isTest) {
      await say($, 'happy', pick((await lines($)).testPass), 'testPass')
    } else if (isPush) await say($, 'happy', pick((await lines($)).pushed), 'pushed')
    else if (/git commit/.test(cmd)) await say($, 'happy', pick((await lines($)).committed), 'committed')

    return ran
  })

  on('turn.complete', async ($, e, next) => {
    const f = await read($, face)
    if (f.mood !== 'sad') await say($, 'idle', pick((await lines($)).done), 'done')
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const f = await read($, face)
    const { Box, Button, Text } = $.ui.resolve(e)
    const v = VARIANTS[(await read($, variant)) % VARIANTS.length] ?? VARIANTS[0]!
    const buddy = buddyOf(v.name)
    const schemeAt = await read($, scheme)
    const sextants = e.surface === 'terminal' && !halfBlocksEverywhere
    const mono = colourSetting === 'one colour' || (colourSetting === 'auto' && colourless && e.surface === 'terminal')
    const nativeHalf = NATIVE_HALF_LOOKS.includes(v.name)
    const tiles = e.surface === 'terminal' && soccerTileFont && !mono
    const drawn = drawCat(f, v, schemeAt, tiles)
    // 0.32.0: a crab taller than the band (full screen in a short terminal) is redrawn in sextants at two thirds the
    // height, rather than cut off by the band's scroll window
    const compact = sextants && nativeHalf && !(tiles && v.name === 'soccer') && drawn.length > e.props.maxRows
    const art = compact
      ? mono ? toMono(toCompact(drawn), 'sextant', 'sextant') : toCompact(drawn)
      : mono
      ? toMono(drawn, nativeHalf ? 'half' : 'sextant', sextants && !nativeHalf ? 'sextant' : 'half')
      : sextants || nativeHalf ? drawn : toHalfBlocks(drawn)
    // the buddy's look last picked with `s` (glorpLook, holmesLook)
    const lookKey = (name: string) => `${name}Look`
    const floatColor = f.mood === 'shock' ? 'cyan' : f.mood === 'love' ? '#ff4d6d' : 'gray'
    const floats = LOOKS[f.mood].float
    const float = floats[f.frame % floats.length] ?? ''
    const isTyping = f.shown < f.line.length

    return (
      <Box flexDirection="row">
        {/* the art never shrinks: a squeezed row would wrap and break the drawing; the speech column gives way */}
        <Box flexDirection="column" flexShrink={0}>
          {art.map((cells, i) => (
            <Text key={`a${i}`}>
              {cells.map((c, j) => (
                <Text key={`c${j}`} color={c.color} backgroundColor={c.bg}>
                  {c.ch}
                </Text>
              ))}
            </Text>
          ))}
        </Box>
        <Box flexDirection="column" paddingLeft={1}>
          <Text color={mono ? undefined : floatColor}>{float || ' '}</Text>
          <Text> </Text>
          <Text>
            <Text dimColor>{'< '}</Text>
            {f.line.slice(0, f.shown)}
            <Text dimColor>{isTyping ? '▌' : ''}</Text>
          </Text>
          <Text> </Text>
          <Box flexDirection="row">
            <Button
              key="pet"
              label="pet"
              hotkey="p"
              plain
              onPress={async () => {
                await say($, 'love', pick((await lines($)).pet), 'pet')
              }}
            />
            <Text> </Text>
            <Button
              key="buddy"
              label={`buddy: ${buddy.name}`}
              hotkey="b"
              plain
              onPress={async () => {
                const i = BUDDIES.indexOf(buddyOf(await shownLook($)))
                const nextBuddy = BUDDIES[(i + 1) % BUDDIES.length]!
                // glorp and Holmes come back in the look you last picked for them
                const saved = String((await $.store.get(lookKey(nextBuddy.name))) ?? '')
                const look = nextBuddy.looks.includes(saved) ? saved : nextBuddy.looks[0]!
                const nextVariant = lookIndex(look)
                await update($, variant, () => nextVariant)
                await $.store.set('variant', nextVariant)
                await greet($, 'happy')
              }}
            />
            {buddy.looks.length > 1 ? <Text key="gap"> </Text> : null}
            {buddy.looks.length > 1 ? (
              <Button
                key="style"
                label={`style: ${v.name}`}
                hotkey="s"
                plain
                onPress={async () => {
                  const shown = buddyOf(await shownLook($))
                  const at = shown.looks.indexOf(await shownLook($))
                  const look = shown.looks[(at + 1) % shown.looks.length]!
                  const nextVariant = lookIndex(look)
                  await update($, variant, () => nextVariant)
                  await $.store.set('variant', nextVariant)
                  await $.store.set(lookKey(shown.name), look)
                  const isSmol = look === 'smol'
                  await say(
                    $,
                    isSmol ? 'sad' : 'happy',
                    pick(isSmol ? ['guh.', 'guhhh', 'smol. tired. guh.'] : (await lines($)).restyle),
                  )
                }}
              />
            ) : null}
            {isHolmes(v.name) && !mono ? <Text key="gap2"> </Text> : null}
            {isHolmes(v.name) && !mono ? (
              <Button
                key="colours"
                label={`colours: ${SCHEME_LABEL[HOLMES_SCHEMES[schemeAt % HOLMES_SCHEMES.length]!]}`}
                hotkey="c"
                plain
                onPress={async () => {
                  await update($, scheme, i => (i + 1) % HOLMES_SCHEMES.length)
                  const name = HOLMES_SCHEMES[(await read($, scheme)) % HOLMES_SCHEMES.length]!
                  await $.store.set('holmesScheme', name)
                  await say($, 'happy', HOLMES_SCHEME_LINES[name] ?? '')
                }}
              />
            ) : null}
          </Box>
        </Box>
      </Box>
    )
  })
}
