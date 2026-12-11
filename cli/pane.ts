// The terminal buddy's pane: draws the buddy full screen in whatever terminal (or split pane) it runs in, keeps the
// same 125ms clock and typewriter as the Claude Code band, and reacts to the commands your shells log
// (see shells.ts). Keys: p pet, b buddy, s style, c colours (Holmes), q quit.
import fs from 'node:fs'

import type { Face, Mood } from '../types'
import { toCompact, toHalfBlocks, toMono, toScaled, type Cell } from '../hooks/cells'
import { HOLMES_SCHEMES, SCHEME_LABEL } from '../hooks/holmes'
import { NATIVE_HALF_LOOKS } from '../hooks/duder'
import {
  BUDDIES, buddyOf, drawCat, GLORP, HOLMES_INTRO, HOLMES_SCHEME_LINES, isHolmes, LINES, lookIndex, LOOKS, pick, VARIANTS,
  type Lines,
} from '../hooks/buddies'
import { classify, onEnd, onStart, parseEvent, type Kind } from './react'

export type Config = {
  variant: number
  scheme: number
  looks: Record<string, string> // the look last picked for each buddy with several (glorp, holmes, crab)
  holmesIntro?: boolean
}
export type PaneOptions = { log: string; configFile: string; halfBlocks: boolean; mono: boolean }

const ESC = '\x1b['
const hexSgr = (hex: string | undefined, layer: 38 | 48) => {
  if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return ''
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
  return `${ESC}${layer};2;${r};${g};${b}m`
}
const NAMED: Record<string, string> = { cyan: '#5fd7ff', gray: '#8a8a8a' }

const readConfig = (file: string): Config => {
  try {
    const c = JSON.parse(fs.readFileSync(file, 'utf8')) as Partial<Config>
    return { variant: Number(c.variant) || 0, scheme: Number(c.scheme) || 0, looks: c.looks ?? {}, holmesIntro: c.holmesIntro }
  } catch {
    return { variant: 0, scheme: 0, looks: {} }
  }
}

// greedy word wrap; a word longer than the width is cut
const wrap = (text: string, width: number): string[] => {
  const out: string[] = []
  let line = ''
  for (const word of text.split(' ')) {
    if (!line) line = word
    else if (line.length + 1 + word.length <= width) line += ' ' + word
    else { out.push(line); line = word }
    while (line.length > width) { out.push(line.slice(0, width)); line = line.slice(width) }
  }
  if (line || !out.length) out.push(line)
  return out
}

export function runPane(opts: PaneOptions) {
  const out = process.stdout
  const config = readConfig(opts.configFile)
  const save = () => {
    try { fs.writeFileSync(opts.configFile, JSON.stringify(config, null, 2)) } catch { /* a read-only home just doesn't remember */ }
  }
  let face: Face = { mood: 'idle', line: 'glorp.', blink: false, since: Date.now(), shown: 0, frame: 0 }
  const look = () => VARIANTS[config.variant % VARIANTS.length] ?? VARIANTS[0]!
  const lines = (): Lines => LINES[buddyOf(look().name).name] ?? GLORP

  const say = (mood: Mood, line: string, act?: string) => {
    face = { ...face, mood, line, act, actAt: face.frame, blink: false, since: Date.now(), shown: 0, at: mood !== face.mood ? face.frame : face.at }
  }
  const greet = (mood: Mood) => {
    if (isHolmes(look().name) && !config.holmesIntro) {
      config.holmesIntro = true
      save()
      return say(mood, pick(HOLMES_INTRO))
    }
    say(mood, pick(lines().hello), 'hello')
  }

  // ------------------------------------------------------------ shell events
  // the log is read from where it ended when the pane opened; it is emptied once it passes 256 KB
  let offset = 0
  try { offset = fs.statSync(opts.log).size } catch { /* no log yet: the first command makes it */ }
  const running = new Map<string, { kind: Kind; at: number }>()
  let settleAt = 0 // a quick plain command: back to idle at this time, without a new line
  const readEvents = () => {
    let size = 0
    try { size = fs.statSync(opts.log).size } catch { return }
    if (size < offset) offset = 0
    if (size === offset) return
    let text = ''
    try {
      const fd = fs.openSync(opts.log, 'r')
      const buf = Buffer.alloc(size - offset)
      fs.readSync(fd, buf, 0, buf.length, offset)
      fs.closeSync(fd)
      // only whole lines: a hook may be halfway through writing one
      const s = buf.toString('utf8')
      const end = s.lastIndexOf('\n') + 1
      text = s.slice(0, end)
      offset += Buffer.byteLength(text)
    } catch { return }
    for (const raw of text.split('\n')) {
      const e = parseEvent(raw)
      if (!e) continue
      if (e.type === 'start') {
        const kind = classify(e.cmd)
        running.set(e.pid, { kind, at: Date.now() })
        settleAt = 0
        if (face.mood === 'sleep') { say('think', pick(lines().wake), 'wake'); continue }
        const r = onStart(kind)
        say(r.mood, pick(lines()[r.pool]), r.act)
      } else {
        const run = running.get(e.pid)
        running.delete(e.pid)
        if (!run) continue
        const r = onEnd(run.kind, e.exit, Date.now() - run.at)
        if (r) say(r.mood, pick(lines()[r.pool]), r.act)
        else settleAt = run.at + 3000
      }
    }
    if (offset > 256 * 1024 && offset === size) {
      try { fs.truncateSync(opts.log, 0); offset = 0 } catch { /* someone has it open: try again later */ }
    }
  }

  // ------------------------------------------------------------ the clock
  let n = 0
  const tick = () => {
    n += 1
    readEvents()
    const now = Date.now()
    if (settleAt && now >= settleAt && face.shown >= face.line.length) {
      settleAt = 0
      if (face.mood !== 'sad' && face.mood !== 'sleep') face = { ...face, mood: 'idle', at: face.frame }
    }
    const isTyping = face.shown < face.line.length
    const isFrame = n % 4 === 0
    const name = look().name
    const isHalf = n % 4 === 2 && name === 'dggL'
    if (isTyping) face = { ...face, shown: Math.min(face.line.length, face.shown + 2) }
    if (isHalf) face = { ...face, sub: 1 }
    if (NATIVE_HALF_LOOKS.includes(name) && n % 4 !== 0) face = { ...face, sub: n % 4 }
    if (isFrame) {
      face = { ...face, frame: (face.frame + 1) % 960_000, sub: 0, blink: !face.blink && Math.random() < 0.15 }
      if (face.mood !== 'sleep' && now - face.since > 10 * 60_000) {
        face = { ...face, mood: 'sleep', line: pick(lines().sleep), act: undefined, shown: 0, blink: false }
      }
    }
    draw()
  }

  // ------------------------------------------------------------ drawing
  let last = ''
  const draw = (force = false) => {
    const cols = out.columns || 40
    const rows = out.rows || 20
    const v = look()
    const nativeHalf = NATIVE_HALF_LOOKS.includes(v.name)
    const sextants = !opts.halfBlocks
    const drawn = drawCat(face, v, config.scheme)
    // a crab taller than the pane leaves room for (the speech, the keys) is redrawn smaller, as in the Claude Code band
    const compact = sextants && nativeHalf && drawn.length > rows - 6
    const finish = (d: Cell[][]): Cell[][] => compact
      ? opts.mono ? toMono(toCompact(d), 'sextant', 'sextant') : toCompact(d)
      : opts.mono
      ? toMono(d, nativeHalf ? 'half' : 'sextant', sextants && !nativeHalf ? 'sextant' : 'half')
      : sextants || nativeHalf ? d : toHalfBlocks(d)
    // and one that leaves room spare is drawn bigger: the biggest whole size (up to 3x) that still fits beside the
    // float, a few lines of speech and the keys
    const widthOf = (a: Cell[][]) => Math.max(0, ...a.map(r => r.reduce((n, c) => n + [...c.ch].length, 0)))
    let art = finish(drawn)
    if (!compact)
      for (const k of [3, 2]) {
        const big = finish(toScaled(drawn, nativeHalf ? 'half' : 'sextant', k))
        if (big.length <= rows - 8 && widthOf(big) <= cols - 2) { art = big; break }
      }
    const artW = widthOf(art)
    const pad = (w: number) => ' '.repeat(Math.max(0, Math.floor((cols - w) / 2)))

    const body: string[] = []
    // the float (zZ, hearts, ?!) over the buddy, then the art, then the speech line typing out
    const floats = LOOKS[face.mood].float
    const float = floats[face.frame % floats.length] ?? ''
    const floatHex = face.mood === 'shock' ? NAMED.cyan : face.mood === 'love' ? '#ff4d6d' : NAMED.gray
    body.push(pad(float.length) + (opts.mono ? '' : hexSgr(floatHex, 38)) + float + `${ESC}0m`)
    for (const row of art) {
      let s = pad(artW)
      for (const c of row) s += (opts.mono ? '' : hexSgr(c.color, 38) + hexSgr(c.bg, 48)) + c.ch + `${ESC}0m`
      body.push(s)
    }
    body.push('')
    const width = Math.max(10, Math.min(cols - 4, 48))
    const typed = face.line.slice(0, face.shown) + (face.shown < face.line.length ? '▌' : '')
    for (const [i, l] of wrap(typed, width).entries()) body.push(pad(width + 2) + `${ESC}2m${i ? '  ' : '< '}${ESC}0m` + l)

    const buddy = buddyOf(v.name)
    const keys = ['p pet', `b ${buddy.name}`]
    if (buddy.looks.length > 1) keys.push(`s ${v.name}`)
    if (isHolmes(v.name) && !opts.mono) keys.push(`c ${SCHEME_LABEL[HOLMES_SCHEMES[config.scheme % HOLMES_SCHEMES.length]!]}`)
    keys.push('q quit')
    const help = keys.join(' · ')

    const top = Math.max(0, Math.floor((rows - 1 - body.length) / 2))
    const screen: string[] = []
    for (let y = 0; y < rows - 1; y++) screen.push(body[y - top] ?? '')
    screen.push(pad(help.length) + `${ESC}2m${help.slice(0, cols)}${ESC}0m`)
    const frame = screen.map(l => l + `${ESC}K`).join('\r\n')
    if (frame === last && !force) return
    last = frame
    out.write(`${ESC}H${frame}`)
  }

  // ------------------------------------------------------------ keys
  const press = (k: string) => {
    if (k === 'q' || k === '\x03') return quit()
    if (k === 'p') say('love', pick(lines().pet), 'pet')
    if (k === 'b') {
      const i = BUDDIES.indexOf(buddyOf(look().name))
      const next = BUDDIES[(i + 1) % BUDDIES.length]!
      const saved = config.looks[next.name] ?? ''
      config.variant = lookIndex(next.looks.includes(saved) ? saved : next.looks[0]!)
      save()
      greet('happy')
    }
    if (k === 's') {
      const buddy = buddyOf(look().name)
      if (buddy.looks.length < 2) return
      const at = buddy.looks.indexOf(look().name)
      const next = buddy.looks[(at + 1) % buddy.looks.length]!
      config.variant = lookIndex(next)
      config.looks[buddy.name] = next
      save()
      const isSmol = next === 'smol'
      say(isSmol ? 'sad' : 'happy', pick(isSmol ? ['guh.', 'guhhh', 'smol. tired. guh.'] : lines().restyle))
    }
    if (k === 'c' && isHolmes(look().name) && !opts.mono) {
      config.scheme = (config.scheme + 1) % HOLMES_SCHEMES.length
      save()
      say('happy', HOLMES_SCHEME_LINES[HOLMES_SCHEMES[config.scheme]!] ?? '')
    }
    draw()
  }

  // ------------------------------------------------------------ start and stop
  // the alternate screen (your scrollback is left alone), cursor hidden, line wrap off
  out.write(`${ESC}?1049h${ESC}?25l${ESC}?7l${ESC}2J`)
  let timer: ReturnType<typeof setInterval> | undefined
  let done = false
  function quit() {
    if (done) return
    done = true
    if (timer) clearInterval(timer)
    out.write(`${ESC}0m${ESC}?7h${ESC}?25h${ESC}?1049l`)
    if (process.stdin.isTTY) process.stdin.setRawMode(false)
    process.exit(0)
  }
  process.on('SIGINT', quit)
  process.on('SIGTERM', quit)
  process.on('exit', () => { if (!done) out.write(`${ESC}0m${ESC}?7h${ESC}?25h${ESC}?1049l`) })
  out.on('resize', () => { out.write(`${ESC}2J`); draw(true) })
  if (process.stdin.isTTY) {
    process.stdin.setRawMode(true)
    process.stdin.setEncoding('utf8')
    process.stdin.on('data', (d: string) => { for (const k of d) press(k.toLowerCase()) })
  }

  greet('idle')
  draw(true)
  timer = setInterval(tick, 125)
}
