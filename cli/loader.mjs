// glorp's art is TypeScript shared with the Claude Code mod (hooks/), which imports without file extensions. Node
// (22.18+) runs .ts itself; this resolve hook adds the missing `.ts`. Used by glorp.mjs and the tests (--import).
import { registerHooks } from 'node:module'

registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context)
    } catch (err) {
      if (/^\.\.?\//.test(specifier) && !/\.[cm]?[jt]sx?$/.test(specifier)) return nextResolve(specifier + '.ts', context)
      throw err
    }
  },
})
