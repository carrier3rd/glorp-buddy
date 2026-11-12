# glorp

A lil green alien cat that lives in the band above your Claude Code prompt and reacts to what you're doing, tamagotchi style.

- Looks up when Claude is thinking, down when it's reading or editing, darts its eyes while tests run
- Bounces and grins when tests pass, droops when they fail, panics with glowing eyes on `git push`
- Glances around, blinks and breathes while idle; falls asleep (zZ) after 10 quiet minutes
- Talks in a little typewriter speech bubble
- Gains levels from activity, gets hungry if you don't prompt it, and keeps its stats between sessions
- Press `p` to pet it, `z` to switch between mini (default) and big, `s` to cycle its six looks: mogo (default), classic, chonk, antenna, derp and smol

## Mogo

The default look is a chibi Mogo, the living planet: pale poles, a green band round his middle and the lantern emblem on a white disc, turning slowly on his axis. He has no face, so he emotes with the planet itself, and while he's out every line is in his own voice (third person, planetary).

- Idle: turns, then pauses with the emblem toward you while it charges and a halo flickers; every other turn a ship flies past
- Thinking: turns slowly, emblem pulsing, clouds swirling. Reading: a scan line sweeps down him. Coding: fast spin, rippling band
- Tests: the emblem flickers amber and green. Happy: fast spin, lime emblem, halo and sparkles. Sad: faded colours, a storm cloud rains on him
- Shocked: shakes, emblem flashing red. Asleep: night side, aurora and stars. Petted: the emblem turns into a heart and hearts float up

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install glorp --marketplace carrier3rd/glorp-buddy
```

Answer `y` to add the marketplace, then pick a scope (user scope loads it in every session).

From a shell:

```
claude plugin install glorp --marketplace carrier3rd/glorp-buddy
```

This repository is private: installing needs read access to it on GitHub and a git credential for github.com on your machine (an SSH key, or `gh auth login` then `gh auth setup-git`).
