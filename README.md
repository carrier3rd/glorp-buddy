# glorp

A lil green alien cat that lives in the band above your Claude Code prompt and reacts to what you're doing, tamagotchi style.

- Looks up when Claude is thinking, down when it's reading or editing, darts its eyes while tests run
- Bounces and grins when tests pass, droops when they fail, panics with glowing eyes on `git push`
- Glances around, blinks and breathes while idle; falls asleep (zZ) after 10 quiet minutes
- Talks in a little typewriter speech bubble
- Gains levels from activity, gets hungry if you don't prompt it, and keeps its stats between sessions
- Press `p` to pet it, `z` to switch between mini (default) and big, `s` to cycle its eight looks: mogo (default), classic, chonk, antenna, derp, smol, claude and dggL

## Mogo

The default look is a chibi Mogo, the living planet: pale poles, a green band round his middle and the lantern emblem on a white disc, turning slowly on his axis. He has no face, so he emotes with the planet itself, and while he's out every line is in his own voice (third person, planetary).

- Idle: turns, then pauses with the emblem toward you while it charges and a halo flickers; every other turn a ship flies past
- Thinking: turns slowly, emblem pulsing, clouds swirling. Reading: a scan line sweeps down him. Coding: fast spin, rippling band
- Tests: the emblem flickers amber and green. Happy: fast spin, lime emblem, halo and sparkles. Sad: faded colours, a storm cloud rains on him
- Shocked: shakes, emblem flashing red. Asleep: night side, aurora and stars. Petted: the emblem turns into a heart and hearts float up

## Claude

The claude look is the orange Claude spark: a ring of uneven rays that turns and breathes and drifts round its corner in a slow figure eight while idle. It talks in its own cheerful voice.

- Thinking: a wave of stretching rays travels round the ring, the longest ones glowing. Reading: a highlight walks from ray to ray
- Coding: spins fast with a sparkle or two. Tests: wobbles and flickers amber. Happy: spins and hops, with sparkles
- Sad: faded, rays drooping, in the rain. Shocked: rays at full stretch, shaking and flashing white
- Asleep: curled small at the bottom of its corner under the stars. Petted: turns pink, with hearts

## dggL

The destiny.gg heart emote. Big mode is the real emote pixel for pixel (33x35, so it stands 18 rows tall, about twice the other looks), because the art turns to mush when shrunk. Its LED band cycles through the colour wheel like the emote, dims when it sleeps, and it breathes and shuffles like the others. Mini mode shows a hand-drawn version of DGG's blue mascot (pale skin, royal-blue hair strands, glinting eyes, blush, a beanie whose LED band spells DGG, a heart) that blinks, glances around and gets heart eyes when petted. It talks like a friendly chatter.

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
