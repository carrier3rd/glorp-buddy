import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Face, Mood, Pet } from '../types'

const face = atom({ plugin: 'glorp', key: 'face' } as const, {
  mood: 'idle',
  line: 'glorp.',
  blink: false,
  since: 0,
  shown: 0,
  frame: 0,
} as Face)
const variant = atom({ plugin: 'glorp', key: 'variant' } as const, 0)
const mini = atom({ plugin: 'glorp', key: 'mini' } as const, true)
const pet = atom({ plugin: 'glorp', key: 'pet' } as const, { xp: 0, fedAt: 0, pets: 0 } as Pet)

// ------------------------------------------------------------------ the cat
// Four looks, each 16 pixels tall; each character is two pixels stacked (▀ top
// over bottom). G fur, D ear shade, A antenna, T antenna tip, L paw, P nose.
// eyes: the top-left pixel of each 3x3 eye; mouth: the top-left of the 4x2 mouth.
type Variant = { name: string; body: string[]; eyes: [number, number][]; mouth: [number, number] }
const VARIANTS: Variant[] = [
  {
    name: 'classic',
    body: [
      '.....T........T.....',
      '.....A........A.....',
      '..D...A......A...D..',
      '..GD..A......A..DG..',
      '..GGDDGGGGGGGGDDGG..',
      '.GGGGGGGGGGGGGGGGGG.',
      '.GGGGGGGGGGGGGGGGGG.',
      'GGGGGGGGGGGGGGGGGGGG',
      'GGGGGGGGGGGGGGGGGGGG',
      'GGGGGGGGGGGGGGGGGGGG',
      'GGGGGGGGGPPGGGGGGGGG',
      'GGGGGGGGGGGGGGGGGGGG',
      '.GGGGGGGGGGGGGGGGGG.',
      '.GGGGGGGGGGGGGGGGGG.',
      '..GGGGGGGGGGGGGGGG..',
      '...GGGGGGGGGGGGGG...',
    ],
    eyes: [[3,  7],  [14,  7]],
    mouth: [8,  11],
  },
  {
    name: 'chonk',
    body: [
      '..........TT..........',
      '..........AA..........',
      '..........AA..........',
      '...DD.....AA.....DD...',
      '..DGGD..........DGGD..',
      '..DGGGGGGGGGGGGGGGGD..',
      '.GGGGGGGGGGGGGGGGGGGG.',
      'GGGGGGGGGGGGGGGGGGGGGG',
      'GGGGGGGGGGGGGGGGGGGGGG',
      'GGGGGGGGGGGGGGGGGGGGGG',
      'GGGGGGGGGGGGGGGGGGGGGG',
      'GGGGGGGGGGPPGGGGGGGGGG',
      'GGGGGGGGGGGGGGGGGGGGGG',
      'GGGGGGGGGGGGGGGGGGGGGG',
      '.GGLLGGGGGGGGGGGGLLGG.',
      '..GGGGGGGGGGGGGGGGGG..',
    ],
    eyes: [[4,  8],  [15,  8]],
    mouth: [9,  12],
  },
  {
    name: 'antenna',
    body: [
      '.TT............TT.',
      '...A..........A...',
      '...A..........A...',
      '....A........A....',
      '....A........A....',
      '..D..A......A..D..',
      '..GD.A......A.DG..',
      '..GGDGGGGGGGGDGG..',
      '.GGGGGGGGGGGGGGGG.',
      'GGGGGGGGGGGGGGGGGG',
      'GGGGGGGGGGGGGGGGGG',
      'GGGGGGGGGGGGGGGGGG',
      'GGGGGGGGPPGGGGGGGG',
      'GGGGGGGGGGGGGGGGGG',
      '.GGGGGGGGGGGGGGGG.',
      '..GGGGGGGGGGGGGG..',
    ],
    eyes: [[2,  9],  [13,  9]],
    mouth: [7,  13],
  },
  {
    name: 'derp',
    body: [
      '.....T.........TT...',
      '.....A........A.....',
      '..D...A......A...D..',
      '..GD..A......A..DG..',
      '..GGDDGGGGGGGGDDGG..',
      '.GGGGGGGGGGGGGGGGGG.',
      '.GGGGGGGGGGGGGGGGGG.',
      'GGGGGGGGGGGGGGGGGGGG',
      'GGGGGGGGGGGGGGGGGGGG',
      'GGGGGGGGGGGGGGGGGGGG',
      'GGGGGGGGGGGGGGGGGGGG',
      'GGGGGGGGGPPGGGGGGGGG',
      '.GGGGGGGGGGGGGGGGGG.',
      '.GGGGGGGGGGPGGGGGGG.',
      '..GGGGGGGGGGGGGGGG..',
      '...GGGGGGGGGGGGGG...',
    ],
    eyes: [[3,  6],  [14,  8]],
    mouth: [8,  12],
  },
  {
    // a short squat glorp with droopy ears and one tired antenna
    name: 'smol',
    body: [
      '.......T........',
      '.......A........',
      '.......A........',
      '.......A........',
      '.......A........',
      '....GGGGGGGG....',
      '..GGGGGGGGGGGG..',
      '.GGGGGGGGGGGGGG.',
      'DGGGGGGGGGGGGGGD',
      'DGGGGGGGGGGGGGGD',
      'GGGGGGGGGGGGGGGG',
      'GGGGGGGGGGGGGGGG',
      'GGGGGGGPPGGGGGGG',
      'GGGGGGGGGGGGGGGG',
      '.GGGGGGGGGGGGGG.',
      '..GGGGGGGGGGGG..',
    ],
    eyes: [[3,  9],  [10,  9]],
    mouth: [6,  13],
  },
]
const PAD = 0 // no spare rows: he breathes in place instead of bobbing

// 3x3 eyes: G lid, E eye, W glint, C glow, R heart
const EYES: Record<string, string[]> = {
  idle: ['GGG', 'EWE', 'EEE'],
  left: ['GGG', 'WEE', 'EEE'],
  right: ['GGG', 'EEW', 'EEE'],
  up: ['EWE', 'EEE', 'EEE'],
  down: ['GGG', 'GGG', 'EWE'],
  shut: ['GGG', 'GGG', 'EEE'],
  happy: ['GEG', 'EGE', 'GGG'],
  sad: ['GGE', 'EEE', 'EEE'],
  wide: ['EEE', 'ECE', 'EEE'],
  heart: ['RGR', 'RRR', 'GRG'],
}

const MOUTHS: Record<string, string[]> = {
  cat: ['M..M', '.MM.'],
  grin: ['MMMM', '.MM.'],
  frown: ['.MM.', 'M..M'],
  o: ['.MM.', '.MM.'],
  flat: ['....', '.MM.'],
}

// motion is a sideways shuffle, [dx, dy] in pixels. breath is how he moves up and down: on a 1 the
// head and upper body settle one pixel while the feet stay put, so he breathes instead of hopping.
type Look = { eyes: string[]; mouth: string; motion: [number, number][]; breath: number[]; tip: string; float: string[] }

// one breath every 4s, held for 1s
const CALM = [0, 0, 0, 0, 0, 0, 1, 1]

// eyes, motion and breath cycle with the frame (500ms each)
const LOOKS: Record<Mood, Look> = {
  idle: {
    eyes: ['idle', 'idle', 'idle', 'idle', 'left', 'left', 'idle', 'idle', 'idle', 'right', 'right', 'idle'],
    mouth: 'cat',
    motion: [[0, 0]],
    breath: CALM,
    tip: '#d7ff8a',
    float: [''],
  },
  think: { eyes: ['up', 'up', 'up', 'right', 'up', 'up'], mouth: 'flat', motion: [[0, 0]], breath: CALM, tip: '#ffe066', float: ['?', ' ?', '?', ' ?'] },
  // head bowed over the page
  read: { eyes: ['down', 'down', 'down', 'left', 'down', 'down'], mouth: 'flat', motion: [[0, 0]], breath: [1], tip: '#d7ff8a', float: ['.', '..', '...', ''] },
  code: { eyes: ['down'], mouth: 'cat', motion: [[0, 0]], breath: CALM, tip: '#d7ff8a', float: ['~', ' ~'] },
  test: { eyes: ['left', 'right'], mouth: 'flat', motion: [[-1, 0], [-1, 0], [0, 0], [0, 0], [1, 0], [1, 0], [0, 0], [0, 0]], breath: [0], tip: '#ffe066', float: ['..', '...', '.', ''] },
  happy: { eyes: ['happy'], mouth: 'grin', motion: [[0, 0]], breath: [0, 0, 1, 0, 0, 0], tip: '#d7ff8a', float: ['!', '', '!', ''] },
  sad: { eyes: ['sad'], mouth: 'frown', motion: [[0, 0]], breath: [1], tip: '#ff6b6b', float: [''] },
  shock: { eyes: ['wide'], mouth: 'o', motion: [[-1, 0], [1, 0]], breath: [0], tip: '#5fd7ff', float: ['!!', '!'] },
  // slow, deep sleeping breaths
  sleep: { eyes: ['shut'], mouth: 'flat', motion: [[0, 0]], breath: [0, 0, 0, 1, 1, 1], tip: '#7a9a5a', float: ['z', 'zZ', 'zZz', ' Zz', '  z', ''] },
  love: { eyes: ['heart'], mouth: 'grin', motion: [[0, 0]], breath: [0, 0, 1, 0, 0, 0], tip: '#ff8fb1', float: ['♥', ' ♥'] },
}

const SKIN: Partial<Record<Mood, string>> = { sleep: '#6f9a45', sad: '#7fb07a' }

type Cell = { ch: string; color?: string; bg?: string }

const drawCat = (f: Face, v: Variant, small: boolean): Cell[][] => {
  const look = LOOKS[f.mood]
  const isBlink = f.blink && f.mood !== 'sleep' && f.mood !== 'happy' && f.mood !== 'love'
  const eyeName = isBlink ? 'shut' : (look.eyes[f.frame % look.eyes.length] ?? 'idle')
  const W = v.body[0]?.length ?? 0
  const H = v.body.length + PAD
  const sprite = v.body.map(row => row.split(''))

  // antenna tips sway outward and back every 2s
  const spread = Math.floor(f.frame / 4) % 2
  const top = v.body[0]?.split('') ?? []
  const tips: string[] = top.map(() => '.')
  top.forEach((c, x) => {
    const nx = x < W / 2 ? x - spread : x + spread
    if (c !== '.' && nx >= 0 && nx < W) tips[nx] = c
  })
  sprite[0] = tips

  v.eyes.forEach(([x0, y0]) => {
    ;(EYES[eyeName] ?? EYES.idle!).forEach((row, dy) => {
      row.split('').forEach((p, dx) => {
        const line = sprite[y0 + dy]
        if (line) line[x0 + dx] = p
      })
    })
  })
  const [mx, my] = v.mouth
  ;(MOUTHS[look.mouth] ?? MOUTHS.cat!).forEach((row, dy) => {
    row.split('').forEach((p, dx) => {
      const line = sprite[my + dy]
      if (line && p === 'M') line[mx + dx] = 'M'
    })
  })

  // mini: halve the sprite, each 2x2 block becoming one pixel. Face features win
  // over fur so the face survives; a block stays empty only when 3 of 4 pixels are.
  let grid = sprite
  let W2 = W
  let H2 = H
  if (small) {
    const RANK = 'RCEPMTW'
    grid = []
    for (let y = 0; y < v.body.length; y += 2) {
      const out: string[] = []
      for (let x = 0; x < W; x += 2) {
        const px = [sprite[y]?.[x], sprite[y]?.[x + 1], sprite[y + 1]?.[x], sprite[y + 1]?.[x + 1]]
        const solid = px.filter((c): c is string => c !== undefined && c !== '.')
        const feature = [...RANK].find(r => solid.includes(r))
        out.push(solid.length < 2 ? '.' : (feature ?? solid[0]!))
      }
      grid.push(out)
    }
    W2 = grid[0]?.length ?? 0
    H2 = grid.length
  }

  // breathing: everything above the bottom two rows settles one pixel; the feet stay planted
  if (look.breath[f.frame % look.breath.length]) {
    const keep = 2
    const k = grid.length - keep
    const blank = (grid[0] ?? []).map(() => '.')
    grid = [blank, ...grid.slice(0, k - 1), ...grid.slice(k)]
  }

  const [mx0, my0] = look.motion[f.frame % look.motion.length] ?? [0, 0]
  // sideways jitter is too much at half width; keep only the bob
  const sx = small ? 0 : mx0
  const sy = my0
  const fur = SKIN[f.mood] ?? '#8fd14f'
  const paint: Record<string, string | undefined> = {
    G: fur,
    D: '#5a9a2a',
    A: '#7cc243',
    L: '#b6e88a',
    T: look.tip,
    E: '#1b2412',
    W: '#ffffff',
    P: '#ff9db0',
    M: '#2f4a1c',
    C: f.frame % 2 ? '#2aa6d6' : '#7fe3ff',
    R: '#ff4d6d',
  }
  const at = (x: number, y: number) => paint[grid[y - sy]?.[x - sx] ?? '.']

  const rows: Cell[][] = []
  for (let y = 0; y < H2; y += 2) {
    const cells: Cell[] = []
    for (let x = 0; x < W2; x++) {
      const t = at(x, y)
      const b = at(x, y + 1)
      const cell: Cell = t ? { ch: '▀', color: t, bg: b } : b ? { ch: '▄', color: b } : { ch: ' ' }
      const last = cells[cells.length - 1]
      if (last && last.color === cell.color && last.bg === cell.bg && last.ch[0] === cell.ch) last.ch += cell.ch
      else cells.push(cell)
    }
    rows.push(cells)
  }
  return rows
}

// ---------------------------------------------------------------- his lines
const pick = (xs: string[]) => xs[Math.floor(Math.random() * xs.length)] ?? ''

const LINES = {
  hello: ['glorp.', 'glorp glorp. (hello)', 'i have landed. what are we building', 'greetings, earth programmer.'],
  wake: ['glorp?? i was charging my antennae', 'mrrp. awake. mostly.'],
  fed: ['nom. prompts are delicious on this planet', 'glorp! fuel received'],
  think: ['glorp...', 'consulting the mothership...', 'antennae tingling. thinking.', 'hmm. hm. hmmm.'],
  read: ['scanning earth files...', 'reading. very slowly. with my eyes.', 'what is this human code'],
  code: ['typing with my toe beans', 'writing earth code. glorp.', 'tap tap tap'],
  agent: ['summoning more glorps', 'sending a probe'],
  web: ['asking the earth internet', 'downloading knowledge. glorp.'],
  test: ['running tests. antennae crossed.', 'the tests... they are happening'],
  push: ['PUSHING TO MAIN. that goes live, earthling!!', 'GLORP. straight to production??'],
  bash: ['beep. boop. glorp.', 'poking the terminal', 'running earth commands'],
  denied: ['they said no. glorp :('],
  testFail: ['tests failed. sad glorp noises', 'red. so much red. mrrp.'],
  error: ['oh no. it broke.', 'glorp... error...', 'that was not supposed to happen'],
  testPass: ['ALL GREEN. like me. glorp!!', 'tests pass! victory purr'],
  pushed: ['shipped! live in ~10 earth minutes'],
  committed: ['committed. very official. glorp.'],
  done: ['done. glorp.', 'your turn, earthling', 'mission complete :3', 'mrrp. what next'],
  pet: ['purrrrrglorp', ':3', 'antennae wiggling happily', 'you may continue petting'],
  sleep: ['zzz... glorp... zzz'],
}

const level = (xp: number) => 1 + Math.floor(Math.sqrt(xp / 10))

const HOUR = 3600_000
// full belly right after a prompt, empty after 8 hours without one
const belly = (fedAt: number, now: number) =>
  fedAt === 0 ? 0 : Math.max(0, 5 - Math.floor((now - fedAt) / (1.6 * HOUR)))

async function say($: EngineInterface, mood: Mood, line: string) {
  const now = await $.clock.now()
  await update($, face, f => ({ ...f, mood, line, blink: false, since: now, shown: 0 }))
}

async function gainXp($: EngineInterface, n: number) {
  const before = level((await read($, pet)).xp)
  await update($, pet, p => ({ ...p, xp: p.xp + n }))
  const after = level((await read($, pet)).xp)
  if (after > before) $.ui.toast(`glorp grew to level ${after}!`)
}

// one tick every 125ms: the typewriter moves on every tick, the body every fourth
async function tick($: EngineInterface, n: number) {
  const f = await read($, face)
  const now = await $.clock.now()
  const isTyping = f.shown < f.line.length
  const isFrame = n % 4 === 0
  if (!isTyping && !isFrame) return

  let next: Face = isTyping ? { ...f, shown: Math.min(f.line.length, f.shown + 2) } : f
  if (isFrame) {
    next = { ...next, frame: (f.frame + 1) % 120, blink: !f.blink && Math.random() < 0.15 }
    if (f.mood !== 'sleep' && now - f.since > 10 * 60_000) {
      next = { ...next, mood: 'sleep', line: pick(LINES.sleep), shown: 0, blink: false }
    }
  }
  await update($, face, () => next)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const saved = (await $.store.get('pet')) as Pet | undefined
    if (saved) await update($, pet, () => saved)
    const savedVariant = Number((await $.store.get('variant')) ?? 0)
    await update($, variant, () => (Number.isFinite(savedVariant) ? savedVariant : 0))
    const savedMini = await $.store.get('mini')
    await update($, mini, () => (typeof savedMini === 'boolean' ? savedMini : true))
    await say($, 'idle', pick(LINES.hello))

    let n = 0
    $.clock.every(125, () => {
      n += 1
      void tick($, n)
    })

    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    const f = await read($, face)
    const now = await $.clock.now()
    const wasHungry = belly((await read($, pet)).fedAt, now) <= 1
    await update($, pet, p => ({ ...p, fedAt: now }))
    await gainXp($, 1)
    await $.store.set('pet', await read($, pet))
    await say($, 'think', pick(f.mood === 'sleep' ? LINES.wake : wasHungry ? LINES.fed : LINES.think))
    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    const t = e.tool
    let cmd = ''
    if (e.tool === 'Bash') cmd = e.command
    const isTest = /pytest|npm test|jest|vitest/.test(cmd)
    const isPush = /git push/.test(cmd)

    if (t === 'Read' || t === 'Grep' || t === 'Glob') await say($, 'read', pick(LINES.read))
    else if (t === 'Edit' || t === 'Write' || t === 'NotebookEdit') await say($, 'code', pick(LINES.code))
    else if (t === 'Agent') await say($, 'happy', pick(LINES.agent))
    else if (t === 'WebSearch' || t === 'WebFetch') await say($, 'read', pick(LINES.web))
    else if (isTest) await say($, 'test', pick(LINES.test))
    else if (isPush) await say($, 'shock', pick(LINES.push))
    else if (t === 'Bash') await say($, 'code', pick(LINES.bash))

    const ran = await next(e)
    await gainXp($, 1)

    if (ran.deny !== undefined) await say($, 'sad', pick(LINES.denied))
    else if (ran.isError) await say($, 'sad', pick(isTest ? LINES.testFail : LINES.error))
    else if (isTest) {
      await say($, 'happy', pick(LINES.testPass))
      await gainXp($, 5)
    } else if (isPush) await say($, 'happy', pick(LINES.pushed))
    else if (/git commit/.test(cmd)) await say($, 'happy', pick(LINES.committed))

    return ran
  })

  on('turn.complete', async ($, e, next) => {
    const f = await read($, face)
    if (f.mood !== 'sad') await say($, 'idle', pick(LINES.done))
    await $.store.set('pet', await read($, pet))
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const f = await read($, face)
    const p = await read($, pet)
    const now = await $.clock.now()
    const b = belly(p.fedAt, now)
    const { Box, Button, Text } = $.ui.resolve(e)
    const v = VARIANTS[(await read($, variant)) % VARIANTS.length] ?? VARIANTS[0]!
    const small = await read($, mini)
    const art = drawCat(f, v, small)
    const floatColor = f.mood === 'shock' ? 'cyan' : f.mood === 'love' ? '#ff4d6d' : 'gray'
    const floats = LOOKS[f.mood].float
    const float = floats[f.frame % floats.length] ?? ''
    const isTyping = f.shown < f.line.length

    return (
      <Box flexDirection="row">
        <Box flexDirection="column">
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
          {small ? null : <Text color={floatColor}>{float || ' '}</Text>}
          {small ? null : <Text> </Text>}
          <Text>
            <Text dimColor>{'< '}</Text>
            {f.line.slice(0, f.shown)}
            <Text dimColor>{isTyping ? '▌' : ''}</Text>
            {small && float ? <Text color={floatColor}>{` ${float}`}</Text> : null}
          </Text>
          {small ? null : <Text> </Text>}
          <Text dimColor>
            lvl {level(p.xp)} · belly {'█'.repeat(b)}
            {'░'.repeat(5 - b)} · pets {p.pets}
          </Text>
          <Box flexDirection="row">
            <Button
              key="pet"
              label="pet"
              hotkey="p"
              plain
              onPress={async () => {
                await update($, pet, x => ({ ...x, pets: x.pets + 1 }))
                await say($, 'love', pick(LINES.pet))
                await $.store.set('pet', await read($, pet))
              }}
            />
            <Text> </Text>
            <Button
              key="size"
              label={small ? 'size: mini' : 'size: big'}
              hotkey="z"
              plain
              onPress={async () => {
                const nextMini = !(await read($, mini))
                await update($, mini, () => nextMini)
                await $.store.set('mini', nextMini)
                await say($, 'happy', nextMini ? 'smol glorp mode' : 'BIG GLORP')
              }}
            />
            <Text> </Text>
            <Button
              key="style"
              label={`style: ${v.name}`}
              hotkey="s"
              plain
              onPress={async () => {
                const nextVariant = ((await read($, variant)) + 1) % VARIANTS.length
                await update($, variant, () => nextVariant)
                await $.store.set('variant', nextVariant)
                const isSmol = VARIANTS[nextVariant]?.name === 'smol'
                await say(
                  $,
                  isSmol ? 'sad' : 'happy',
                  pick(isSmol ? ['guh.', 'guhhh', 'smol. tired. guh.'] : ['new look. glorp!', 'shapeshifting complete', 'do you like this one?']),
                )
              }}
            />
          </Box>
        </Box>
      </Box>
    )
  })
}
