// How the terminal buddy reacts to your shell: what a command is (so the buddy can pick a mood and a line as it
// starts) and how it ended. Pure functions, no I/O, so `node --test cli/` can check them.
import type { Mood } from '../types'
import type { Lines } from '../hooks/buddies'

export type Kind = 'test' | 'push' | 'commit' | 'read' | 'web' | 'edit' | 'claude' | 'run'

// the first word of the command, without a path or .exe (`C:\tools\rg.exe foo` -> rg)
const firstWord = (cmd: string) =>
  (cmd.trim().split(/\s+/)[0] ?? '').replace(/^.*[\\/]/, '').replace(/\.(exe|cmd|bat|ps1)$/i, '').toLowerCase()

const TEST = /\b(pytest|jest|vitest|mocha|ava|tox|nox|rspec|phpunit|invoke-pester)\b|\b(npm|pnpm|yarn|bun|deno|cargo|go|dotnet|mvn|gradle|make|mix|swift|zig)\s+(run\s+)?test\b|-m\s+(pytest|unittest)\b|\bplugin\s+test\b/i
const READ = new Set(['cat', 'less', 'more', 'head', 'tail', 'grep', 'rg', 'ag', 'ls', 'll', 'dir', 'tree', 'find', 'fd',
  'bat', 'man', 'type', 'gc', 'get-content', 'get-childitem', 'gci', 'select-string', 'sls', 'jq', 'wc', 'diff'])
const WEB = new Set(['curl', 'wget', 'iwr', 'irm', 'invoke-webrequest', 'invoke-restmethod', 'http', 'https', 'xh', 'ping'])
const EDIT = new Set(['vim', 'nvim', 'vi', 'nano', 'emacs', 'code', 'hx', 'micro', 'notepad', 'subl', 'kak'])

export const classify = (cmd: string): Kind => {
  if (TEST.test(cmd)) return 'test'
  if (/\bgit\s+push\b/i.test(cmd)) return 'push'
  if (/\bgit\s+commit\b/i.test(cmd)) return 'commit'
  if (/\bgit\s+(log|show|diff|status|blame)\b/i.test(cmd)) return 'read'
  const w = firstWord(cmd)
  if (w === 'claude') return 'claude'
  if (READ.has(w)) return 'read'
  if (WEB.has(w)) return 'web'
  if (EDIT.has(w)) return 'edit'
  return 'run'
}

export type Reaction = { mood: Mood; act: string; pool: keyof Lines }

// as a command starts
export const onStart = (kind: Kind): Reaction => {
  switch (kind) {
    case 'test': return { mood: 'test', act: 'test', pool: 'test' }
    case 'push': return { mood: 'shock', act: 'push', pool: 'push' }
    case 'read': return { mood: 'read', act: 'read', pool: 'read' }
    case 'web': return { mood: 'read', act: 'web', pool: 'web' }
    case 'claude': return { mood: 'think', act: 'think', pool: 'think' }
    case 'edit':
    case 'commit': return { mood: 'code', act: 'code', pool: 'code' }
    default: return { mood: 'code', act: 'bash', pool: 'bash' }
  }
}

// as it ends: undefined means "nothing worth a new line" (a quick, plain success: the buddy just settles back to idle)
export const onEnd = (kind: Kind, exit: number, ms: number): Reaction | undefined => {
  // 130 is Ctrl+C in bash/zsh; a stopped command isn't a failure worth a sad face
  if (exit === 130) return { mood: 'idle', act: 'done', pool: 'done' }
  if (exit !== 0) return kind === 'test'
    ? { mood: 'sad', act: 'testFail', pool: 'testFail' }
    : { mood: 'sad', act: 'error', pool: 'error' }
  if (kind === 'test') return { mood: 'happy', act: 'testPass', pool: 'testPass' }
  if (kind === 'push') return { mood: 'happy', act: 'pushed', pool: 'pushed' }
  if (kind === 'commit') return { mood: 'happy', act: 'committed', pool: 'committed' }
  if (kind === 'claude' || ms >= 3000) return { mood: 'idle', act: 'done', pool: 'done' }
  return undefined
}

// one line of the event log the shell hooks append to: `start<TAB>pid<TAB>command` or `end<TAB>pid<TAB>exit`
export type Event = { type: 'start'; pid: string; cmd: string } | { type: 'end'; pid: string; exit: number }
export const parseEvent = (line: string): Event | undefined => {
  const [type, pid = '', rest = ''] = line.replace(/\r$/, '').split('\t')
  if (type === 'start' && rest.trim()) return { type, pid, cmd: rest }
  if (type === 'end') {
    const exit = Number.parseInt(rest, 10)
    return { type, pid, exit: Number.isFinite(exit) ? exit : 1 }
  }
  return undefined
}
