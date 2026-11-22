# glorp

A lil green alien cat that lives in the band above your Claude Code prompt and reacts to what you're doing, tamagotchi style.

- Looks up when Claude is thinking, down when it's reading or editing, darts its eyes while tests run
- Bounces and grins when tests pass, droops when they fail, panics with glowing eyes on `git push`
- Glances around, blinks and breathes while idle; falls asleep (zZ) after 10 quiet minutes
- Talks in a little typewriter speech bubble
- Gains levels from activity, gets hungry if you don't prompt it, and keeps its stats between sessions
- Press `p` to pet it, `b` to switch buddy (glorp, mogo, claude, dggL), and `s` to cycle glorp's five looks (classic, chonk, antenna, derp, smol); the style button only shows for glorp, the others have one look each

## Drawn in sextants

Every buddy is drawn with sextant characters (🬀-🬻), which split a character into 2x3 pixels. A character can show only two colours, so every design is drawn to the character grid: each feature owns whole characters, extras (sparkles, rain, hearts, the ship) are only placed where a character keeps two colours, and nothing breathes by a pixel (they hop a character row on the beat instead). No character ever bleeds a third colour. Glorp is about 14x6 characters, Mogo and Claude about 14x7, dggL 15x9. Your terminal font needs Unicode 13 sextants (Cascadia, GNOME Terminal and most current terminals have them). The desktop app, VS Code and the mobile app draw text in fonts that often lack them (Windows' do), so there the art is redrawn with half blocks (▀), which every font has: the same pixels and colours, a little wider.

## Mogo

The default look is a chibi Mogo, the living planet: pale poles, a green band round his middle and the lantern emblem on a white disc, turning slowly on his axis. He has no face, so he emotes with the planet itself, and while he's out every line is in his own voice (third person, planetary).

- Idle: turns, then pauses with the emblem toward you while it charges, pulsing green; every other turn a ship flies past
- Thinking: turns slowly, emblem pulsing, clouds swirling. Reading: a scan line sweeps down him. Coding: fast spin, rippling band
- Tests: the emblem flickers amber and green. Happy: fast spin, lime emblem and sparkles. Sad: faded colours, a storm cloud rains on him
- Shocked: shakes, emblem flashing red. Asleep: night side, aurora and stars. Petted: the emblem turns into a heart and hearts float up

## Claude

The claude look is the orange Claude spark: a ring of uneven rays that turns and breathes and drifts round its corner in a slow figure eight while idle. It talks in its own cheerful voice.

- Thinking: a wave of stretching rays travels round the ring, the longest ones glowing. Reading: a highlight walks from ray to ray
- Coding: spins fast with a sparkle or two. Tests: wobbles and flickers amber. Happy: spins and hops, with sparkles
- Sad: faded, rays drooping, in the rain. Shocked: rays at full stretch, shaking and flashing white
- Asleep: curled small at the bottom of its corner under the stars. Petted: turns pink, with hearts

## dggL

dggL as DGG drew it on r/place 2022 (before the Nordic union gave it a viking helmet): blue swoopy hair, cyan face, dot eyes, a big smile, pink blush, hugging an orange heart, pixel for pixel in r/place's flat palette. It blinks, hops on the beat, and its heart (redrawn with a one-pixel outline so it fits the grid) flashes pink when petted. It puts the heart down to type on a keyboard while Claude edits or runs commands, wears glasses while reading or searching, and pulls on a nightcap to sleep. Its face changes with the mood: it glances left and right and now and then talks while idle, looks up with a sideways "hmm" while thinking, eyes down at the keys while coding, ^ ^ eyes and an open grin (with a bounce) when happy, a frown and a rolling tear when sad, big eyes, an O mouth and a jump when shocked, and heart eyes when petted. dggL moves every 250ms rather than every 500ms, so it has in-between frames: a quick blink, a moment of taking it in as each mood begins (a squint before the happy grin, a blink before the shocked stare), a mouth that moves while its line types out, a tear that rolls down onto its jacket, faster typing, a snore, and a heart that swells and glows with each beat (a lub-dub every 4s at rest, faster when happy, pounding in love, racing when shocked). It talks like a friendly chatter.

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
