export type Mood = 'idle' | 'think' | 'read' | 'code' | 'test' | 'happy' | 'sad' | 'shock' | 'sleep' | 'love'

// shown: how many characters of `line` the typewriter has revealed; frame: the animation tick
export type Face = { mood: Mood; line: string; blink: boolean; since: number; shown: number; frame: number }

export type Pet = { xp: number; fedAt: number; pets: number }

declare module 'claude-code' {
  interface PluginState {
    glorp: { face: Face; pet: Pet; variant: number; mini: boolean }
  }
}
