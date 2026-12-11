// The terminal buddy's tests: `node --import ./cli/loader.mjs --test cli/selftest.ts` (npm test). They check how
// commands are read, the event log format, the shell hooks in a real bash (where there is one), and that the
// `glorp` command loads on this system.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { classify, onEnd, onStart, parseEvent } from './react'
import { hookFor, SHELLS } from './shells'
import { pixelsOf, toScaled } from '../hooks/cells'
import { drawCat, VARIANTS } from '../hooks/buddies'
import { NATIVE_HALF_LOOKS } from '../hooks/duder'

const GLORP = fileURLToPath(new URL('./glorp.mjs', import.meta.url))

test('commands are read the way the buddy should react to them', () => {
  assert.equal(classify('npm test'), 'test')
  assert.equal(classify('python -m pytest -q'), 'test')
  assert.equal(classify('cargo test --release'), 'test')
  assert.equal(classify('claude plugin test .'), 'test')
  assert.equal(classify('git push origin main'), 'push')
  assert.equal(classify('git commit -m "x"'), 'commit')
  assert.equal(classify('git status'), 'read')
  assert.equal(classify('C:\\tools\\rg.exe foo'), 'read')
  assert.equal(classify('Get-Content notes.txt'), 'read')
  assert.equal(classify('curl -s https://example.com'), 'web')
  assert.equal(classify('nvim x.ts'), 'edit')
  assert.equal(classify('claude'), 'claude')
  assert.equal(classify('make build'), 'run')
})

test('how a command ends picks the mood', () => {
  assert.equal(onStart('push').mood, 'shock')
  assert.equal(onEnd('test', 0, 10).pool, 'testPass')
  assert.equal(onEnd('test', 1, 10).pool, 'testFail')
  assert.equal(onEnd('run', 2, 10).mood, 'sad')
  assert.equal(onEnd('run', 130, 10).mood, 'idle') // Ctrl+C isn't a failure
  assert.equal(onEnd('push', 0, 10).pool, 'pushed')
  assert.equal(onEnd('run', 0, 500), undefined) // quick plain success: just settle back
  assert.equal(onEnd('run', 0, 5000)?.pool, 'done')
})

test('the pane draws a buddy 2x and 3x bigger without losing or changing a pixel', () => {
  const face = { mood: 'idle', frame: 0, sub: 0, blink: false, line: '', shown: 0, since: 0, at: 0 } as never
  for (const v of VARIANTS) {
    const layout = NATIVE_HALF_LOOKS.includes(v.name) ? 'half' : 'sextant'
    const px = pixelsOf(drawCat(face, v, 0), layout)
    for (const k of [2, 3]) {
      const big = pixelsOf(toScaled(drawCat(face, v, 0), layout, k), layout)
      for (let y = 0; y < px.length * k; y++)
        for (let x = 0; x < (px[0]?.length ?? 0) * k; x++)
          assert.equal(big[y]?.[x], px[Math.floor(y / k)]?.[Math.floor(x / k)], `${v.name} ${k}x at ${x},${y}`)
    }
  }
})

test('event log lines parse, and junk is ignored', () => {
  assert.deepEqual(parseEvent('start\t42\tnpm test'), { type: 'start', pid: '42', cmd: 'npm test' })
  assert.deepEqual(parseEvent('end\t42\t1\r'), { type: 'end', pid: '42', exit: 1 })
  assert.equal(parseEvent('start\t42\t'), undefined)
  assert.equal(parseEvent('hello'), undefined)
})

test('the glorp command loads here and prints every shell hook', () => {
  for (const shell of SHELLS) {
    const r = spawnSync(process.execPath, [GLORP, 'hook', shell], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stdout, /glorp terminal buddy/)
  }
  const bad = spawnSync(process.execPath, [GLORP, 'hook', 'cmd'], { encoding: 'utf8' })
  assert.equal(bad.status, 1)
})

const hasBash = spawnSync('bash', ['-c', 'exit 0']).status === 0
test('the bash hook logs each typed command once, with its exit code', { skip: !hasBash && 'no bash here' }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'glorp-'))
  const log = path.join(dir, 'events.log')
  fs.writeFileSync(path.join(dir, 'hook.bash'), hookFor('bash', log))
  const hook = path.join(dir, 'hook.bash').replace(/\\/g, '/')
  // another tool adding to PROMPT_COMMAND after glorp must not show up as typed commands
  const typed = [
    `source '${hook}'`,
    'PROMPT_COMMAND="${PROMPT_COMMAND};true"',
    'echo hi | cat',
    'false',
    '',
    'for i in 1 2 3; do true; done',
    '(exit 3)',
    'exit',
  ].join('\n') + '\n'
  spawnSync('bash', ['--norc', '-i'], { input: typed, env: { ...process.env, HISTFILE: '/dev/null' }, encoding: 'utf8' })
  const events = fs.readFileSync(log, 'utf8').trim().split('\n').map(l => l.split('\t'))
  const pairs = events.map(([type, , x]) => `${type} ${x}`)
  assert.deepEqual(pairs, [
    'start PROMPT_COMMAND="${PROMPT_COMMAND};true"', 'end 0',
    'start echo hi | cat', 'end 0',
    'start false', 'end 1',
    'start for i in 1 2 3; do true; done', 'end 0',
    'start (exit 3)', 'end 3',
    'start exit',
  ])
})

const hasZsh = spawnSync('zsh', ['-fc', 'exit 0']).status === 0
test('the zsh hook logs each typed command once, with its exit code', { skip: !hasZsh && 'no zsh here' }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'glorp-'))
  const log = path.join(dir, 'events.log')
  fs.writeFileSync(path.join(dir, 'hook.zsh'), hookFor('zsh', log))
  const typed = [`source '${path.join(dir, 'hook.zsh')}'`, 'echo hi | cat', 'false', '(exit 3)', 'exit'].join('\n') + '\n'
  spawnSync('zsh', ['-f', '-i'], { input: typed, encoding: 'utf8' })
  const pairs = fs.readFileSync(log, 'utf8').trim().split('\n').map(l => l.split('\t')).map(([type, , x]) => `${type} ${x}`)
  assert.deepEqual(pairs, ['start echo hi | cat', 'end 0', 'start false', 'end 1', 'start (exit 3)', 'end 3', 'start exit'])
})
