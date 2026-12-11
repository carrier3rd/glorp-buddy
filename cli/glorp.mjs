#!/usr/bin/env node
// The `glorp` command's entry: checks the Node version, hides Node's TypeScript notice, then runs main.ts (through
// loader.mjs, which lets the shared .ts art import without file extensions).
const [major, minor] = process.versions.node.split('.').map(Number)
if (major < 22 || (major === 22 && minor < 18)) {
  process.stderr.write(`glorp needs Node 22.18 or newer (this is ${process.version})\n`)
  process.exit(1)
}

// Node prints a one-time notice that running TypeScript is experimental; it would land on the buddy's screen
const emit = process.emitWarning
process.emitWarning = (warning, ...rest) => {
  if (String(warning).includes('Type Stripping')) return
  return emit.call(process, warning, ...rest)
}

await import('./loader.mjs')
await import('./main.ts')
