export type Mood = 'idle' | 'think' | 'read' | 'code' | 'test' | 'happy' | 'sad' | 'shock' | 'sleep' | 'love'

// shown: how many characters of `line` the typewriter has revealed; frame: the animation tick
// sub: the half of the frame we're in (0 or 1; dggL animates every 250ms); at: the frame its mood last changed
export type Face = { mood: Mood; line: string; blink: boolean; since: number; shown: number; frame: number; sub?: number; at?: number }

declare module 'claude-code' {
  interface PluginState {
    // variant: the look shown, an index into VARIANTS; scheme: Holmes's colour scheme, an index into HOLMES_SCHEMES
    glorp: { face: Face; variant: number; scheme: number }
  }
}
