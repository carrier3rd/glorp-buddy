// `glorp`: the terminal buddy outside Claude Code. Commands:
//   glorp                  open the buddy here (best in a small split pane)
//   glorp split            open it in a new split pane (Windows Terminal or tmux)
//   glorp hook <shell>     print the lines for your shell profile (powershell, bash, zsh, fish)
//   glorp event start <cmd> | glorp event end <exit>   log an event by hand (any other shell or tool)
// Options: --half-blocks (fonts without Unicode 13 sextants), --one-colour / --colour (default: one colour when
// NO_COLOR is set, FORCE_COLOR=0 or TERM=dumb). GLORP_HOME moves the folder it keeps its log and picks in (~/.glorp).
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { runPane } from './pane'
import { hookFor, SHELLS, type Shell } from './shells'

const home = process.env.GLORP_HOME || path.join(os.homedir(), '.glorp')
const log = path.join(home, 'events.log')
const configFile = path.join(home, 'config.json')
const entry = fileURLToPath(new URL('./glorp.mjs', import.meta.url))

const args = process.argv.slice(2)
const flags = new Set(args.filter(a => a.startsWith('--')))
const [cmd = 'pane', ...rest] = args.filter(a => !a.startsWith('--'))

const USAGE = `glorp - a lil terminal buddy that reacts to your shell

  glorp                 open the buddy here (best in a small split pane)
  glorp split           open it in a new split pane (Windows Terminal or tmux)
  glorp hook <shell>    print the hook for your shell profile: ${SHELLS.join(', ')}
  glorp event start <command> | glorp event end <exit code>

options: --half-blocks   if the buddy shows as boxes (font without Unicode 13 sextants)
         --one-colour    draw in your terminal's text colour (default when NO_COLOR is set)
         --colour        always full colour

keys in the pane: p pet, b buddy, s style, c colours (Holmes), q quit
setup: https://github.com/carrier3rd/glorp-buddy#in-any-terminal`

const autoMono = (process.env.NO_COLOR ?? '') !== '' || process.env.FORCE_COLOR === '0' || process.env.TERM === 'dumb'
const mono = flags.has('--one-colour') || flags.has('--one-color') || (!flags.has('--colour') && !flags.has('--color') && autoMono)
const passOn = [...flags].filter(f => f !== '--help')

const fail = (msg: string): never => {
  process.stderr.write(msg + '\n')
  process.exit(1)
}

if (flags.has('--help') || cmd === 'help') {
  console.log(USAGE)
} else if (cmd === 'pane') {
  if (!process.stdout.isTTY) fail('glorp: run it in a terminal (it draws full screen). See `glorp help`.')
  fs.mkdirSync(home, { recursive: true })
  runPane({ log, configFile, halfBlocks: flags.has('--half-blocks'), mono })
} else if (cmd === 'hook') {
  const shell = (rest[0] ?? '').toLowerCase().replace(/^pwsh$/, 'powershell') as Shell
  if (!SHELLS.includes(shell)) fail(`glorp hook: pick a shell: ${SHELLS.join(', ')}`)
  process.stdout.write(hookFor(shell, log))
} else if (cmd === 'event') {
  const [type, ...words] = rest
  const pid = String(process.ppid)
  if (type === 'start' && words.length) {
    fs.mkdirSync(home, { recursive: true })
    fs.appendFileSync(log, `start\t${pid}\t${words.join(' ').replace(/[\t\r\n]+/g, ' ')}\n`)
  } else if (type === 'end') {
    fs.mkdirSync(home, { recursive: true })
    fs.appendFileSync(log, `end\t${pid}\t${Number.parseInt(words[0] ?? '0', 10) || 0}\n`)
  } else fail('glorp event: `glorp event start <command>` or `glorp event end <exit code>`')
} else if (cmd === 'split') {
  // the new pane runs this same Node and script, so it works without `glorp` on the PATH
  const run = [process.execPath, '--disable-warning=ExperimentalWarning', entry, ...passOn]
  if (process.env.TMUX) {
    // tmux runs the pane's command through the shell, so it goes as one quoted string
    const line = run.map(a => `'${a.replace(/'/g, `'\\''`)}'`).join(' ')
    const r = spawnSync('tmux', ['split-window', '-h', '-l', '40', line], { stdio: 'inherit' })
    process.exit(r.status ?? 1)
  } else if (process.env.WT_SESSION) {
    const r = spawnSync('wt', ['-w', '0', 'split-pane', '-V', '-s', '0.3', ...run], { stdio: 'inherit' })
    if (r.error) fail(`glorp split: couldn't start Windows Terminal's wt (${r.error.message})`)
    process.exit(r.status ?? 0)
  } else {
    fail('glorp split: works in Windows Terminal or tmux. In another terminal, open a split pane yourself and run `glorp` in it.')
  }
} else {
  fail(`glorp: unknown command "${cmd}"\n\n${USAGE}`)
}
