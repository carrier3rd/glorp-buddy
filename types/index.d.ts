export type Mood = 'idle' | 'think' | 'read' | 'code' | 'test' | 'happy' | 'sad' | 'shock' | 'sleep' | 'love'

// shown: how many characters of `line` the typewriter has revealed; frame: the animation tick
// sub: the half of the frame we're in (0 or 1; dggL animates every 250ms); at: the frame its mood last changed
// act: what set the mood (hello, wake, think, read, code, agent, web, test, push, bash, denied, testFail, error,
// testPass, pushed, committed, done, pet), for buddies that have a pose per event (the duder, 0.18.0); actAt: the
// frame it was set
export type Face = { mood: Mood; line: string; blink: boolean; since: number; shown: number; frame: number; sub?: number; at?: number; act?: string; actAt?: number }

declare module 'claude-code' {
  interface PluginState {
    // variant: the look shown, an index into VARIANTS; scheme: Holmes's colour scheme, an index into HOLMES_SCHEMES
    glorp: { face: Face; variant: number; scheme: number }
  }
}
