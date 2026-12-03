# glorp

A lil green alien cat that lives in the band above your Claude Code prompt and reacts to what you're doing, tamagotchi style.

- Looks up when Claude is thinking, down when it's reading or editing, darts its eyes while tests run
- Bounces and grins when tests pass, droops when they fail, panics with glowing eyes on `git push`
- Glances around, blinks and breathes while idle; falls asleep (zZ) after 10 quiet minutes
- Talks in a little typewriter speech bubble
- Press `p` to pet it and `b` to switch buddy (glorp, mogo, holmes, claude, dggL, duder). `s` cycles the looks of the buddies that have several (glorp's five: classic, chonk, antenna, derp, smol; Holmes's three: owl, horned, snowy; the duder's ten: duder, crab, wizard, hardhat, chef, pirate, santa, shades, app, soccer), and `c` cycles Holmes's colour schemes; those buttons only show for the buddies they apply to. Your picks are kept between sessions

## Drawn in sextants

Every buddy is drawn with sextant characters (🬀-🬻), which split a character into 2x3 pixels. A character can show only two colours, so every design is drawn to the character grid: each feature owns whole characters, extras (sparkles, rain, hearts, the ship) are only placed where a character keeps two colours, and nothing breathes by a pixel (they hop a character row on the beat instead). No character ever bleeds a third colour. Glorp is about 14x6 characters, Mogo, Holmes and Claude about 14x7, dggL 15x9, the duder 17x11. Your terminal font needs Unicode 13 sextants (Cascadia, GNOME Terminal and most current terminals have them). The desktop app, VS Code and the mobile app draw text in fonts that often lack them (Windows' do), so there the art is redrawn with half blocks (▀), which every font has: the same pixels and colours, a little wider.

## Mogo

The default look is a chibi Mogo, the living planet: pale poles, a green band round his middle and the lantern emblem on a white disc, turning slowly on his axis. He has no face, so he emotes with the planet itself, and while he's out every line is in his own voice (third person, planetary).

- Idle: turns, then pauses with the emblem toward you while it charges, pulsing green; every other turn a ship flies past
- Thinking: turns slowly, emblem pulsing, clouds swirling. Reading: a scan line sweeps down him. Coding: fast spin, rippling band
- Tests: the emblem flickers amber and green. Happy: fast spin, lime emblem and sparkles. Sad: faded colours, a storm cloud rains on him
- Shocked: shakes, emblem flashing red. Asleep: night side, aurora and stars. Petted: the emblem turns into a heart and hearts float up

## Holmes

Holmes is a detective owl in a tweed deerstalker (checked a character at a time, the tied-up ear flaps as a bow on top, a dark peak). He's dry and observant, and talks like a detective on a case, with the odd owl pun.

- Looks (`s`): **owl**, round and brown with pale eye discs meeting over an orange beak, two chevrons on his belly and little ear tufts beside the hat; **horned**, a great horned owl with tall ear tufts standing up beside the hat, stern dark brows running into its peak, yellow eyes and a dark body; **snowy**, a snowy owl, white with a few dark flecks, golden eyes and no tufts: the cleanest silhouette
- Colour schemes (`c`): **classic** (browns, a burgundy bow), **film noir** (black, white and greys, with a red hat band), **midnight** (navy and gold)
- Idle: breathes (a hop of a character row every 4s), glances left and right, and once every 12 seconds a slow wink. He blinks now and then in every mood but happy, love and sleep
- Thinking: looks up and to the side. Reading: a notebook at his feet (the colour of his hat's bow), eyes half lidded, following the lines. Coding: writing in the notebook, a line of ink a pixel at a time, then a fresh page
- Tests: eyes darting left and right. Happy: ^ ^ eyes and a hop. Sad: drooping lids, eyes down
- Shocked: pinprick pupils, and his hat pops up off his head. Asleep: the hat slides down over his eyes, zZ. Petted: heart eyes, with hearts
- The first time he's shown he introduces himself; after that he says hello like the others

Every mood and frame, in every look and scheme, keeps each character to two colours (`tests/holmes.test.tsx` checks all of them).

## Claude

The claude look is the orange Claude spark: a ring of uneven rays that turns and breathes and drifts round its corner in a slow figure eight while idle. It talks in its own cheerful voice.

- Thinking: a wave of stretching rays travels round the ring, the longest ones glowing. Reading: a highlight walks from ray to ray
- Coding: spins fast with a sparkle or two. Tests: wobbles and flickers amber. Happy: spins and hops, with sparkles
- Sad: faded, rays drooping, in the rain. Shocked: rays at full stretch, shaking and flashing white
- Asleep: curled small at the bottom of its corner under the stars. Petted: turns pink, with hearts

## dggL

dggL as DGG drew it on r/place 2022 (before the Nordic union gave it a viking helmet): blue swoopy hair, cyan face, dot eyes, a big smile, pink blush, hugging an orange heart, pixel for pixel in r/place's flat palette. It blinks, hops on the beat, and its heart (redrawn with a one-pixel outline so it fits the grid) flashes pink when petted. It puts the heart down to type on a keyboard while Claude edits or runs commands, wears glasses while reading or searching, and pulls on a nightcap to sleep. Its face changes with the mood: it glances left and right and now and then talks while idle, looks up with a sideways "hmm" while thinking, eyes down at the keys while coding, ^ ^ eyes and an open grin (with a bounce) when happy, a frown and a rolling tear when sad, big eyes, an O mouth and a jump when shocked, and heart eyes when petted. dggL moves every 250ms rather than every 500ms, so it has in-between frames: a quick blink, a moment of taking it in as each mood begins (a squint before the happy grin, a blink before the shocked stare), a mouth that moves while its line types out, a tear that rolls down onto its jacket, faster typing, a snore, and a heart that swells and glows with each beat (a lub-dub every 4s at rest, faster when happy, pounding in love, racing when shocked). It talks like a friendly chatter.

## The duder

The Claude crab as a cowboy, copied pixel for pixel from a Claude Code ad ("Here for the flaky test"): brown hat with a dark band, a lasso held up on a rope, the crab a little tilted with one arm up. The art was resampled from a screenshot of the ad on its own pixel grid (34 x 31) and its colours read off the image; nothing is redrawn. It is about 17x11 characters, bigger than the other buddies, because that is what its pixels need. He talks like a laid-back cowpoke.

- Looks (`s`): **duder**, the ad's art; **crab**, the same crab with the hat and lasso off; and the crab in costume (0.21.0, ideas from the Crabby desktop pet's outfits): **wizard** (purple hat, its star twinkling, a sparkle hopping by the tip), **hardhat** (its lamp blinking), **chef** (a toque, steam curling off it), **pirate** (a hat with a skull and a patch over one eye), **santa** (the pom-pom swinging) and **shades** (sunglasses he lowers into place when he says hello or celebrates)
- The crab, hat and rope stay exactly as copied; everything that moves is drawn around them (top left, or on his right) or on whole characters of his body, so nothing bleeds. His eyes (2x2 pixels) glance, wink, look up or down, dart, shut and turn to hearts, and the lasso spins (fast while he codes or celebrates)
- He has a pose for each thing Claude does, not just each mood: **hello** a HI speech bubble; **waking** a steaming mug; **thinking** a thought bubble filling with dots; **reading** an open book, pages turning; **editing** writing in the book; **a shell command** a little terminal with a blinking cursor; **web search** a magnifying glass sweeping; **an agent** a little crab scuttling beside him; **tests running** flickering lightning; **tests pass** a green tick drawing itself, with confetti; **tests fail** a red cross and a rain cloud; **an error** a turning spiral; **denied** a no-entry sign; **git push** exclamation marks; **pushed** a rising arrow and sparkles; **committed** a page writing itself; **done** confetti; **asleep** z's; **petted** floating hearts. Hello, waking and done show for six seconds, then he settles
- Two frames a second (0.19.1; four a second and a 12-frame lasso turn were tried in 0.19.0 and the owner preferred it calmer): while it spins the lasso is a flat loop swapping between two places over the ad's rope, and held still it is the ad's own loop; the book's page turns; and when a push lands he flies, cape streaming. His arms move (0.20.0): the left one lifts to wave hello (and now and then while idle), taps up and down while he's busy, and goes up when he's happy or petted; the duder's right arm holds the rope and stays put, the crab's drops when he's sad, asleep or reading and taps along while he's busy
- Things over his head sit above the hat for the duder and just over him for the crab
- **soccer** (0.24.0): the crab playing keepy-uppy, copied frame for frame from the owner's GIF of the Claude desktop app (13 frames on the app's half-pixel grid, 33 x 22 pixels; 0.25.0 adds two in-between frames after each, the ball sliding smoothly between the app's positions), drawn in half blocks (two square pixels a character), 125ms a frame (`preview/soccer-crab.gif`). The 0.22.0 walk and clouds on the duder are gone again: the owner didn't like them
- **app** (0.23.0): the crab from the Claude app, copied frame for frame from the owner's GIF (36 frames, 19 different, 17 x 12 pixels on the GIF's own grid) and played at eight frames a second, with the GIF's own pauses. Drawn in square pixels (each two full blocks wide) on every surface, so no colour can bleed; he plays the app's loop whatever the mood (`preview/app-crab.gif`)
- The poses are drawn for this mod after the ideas in the mascot's illustrations (a bubble, a bulb, a book); only the cowboy himself is copied
- One character of the art would need three colours (where the rope meets the tip of the brim), so two brim pixels there take the rope's colour: 2 pixels of 1,054 differ from the ad. `tests/duder.test.tsx` checks the art against the copy and every mood and frame for two colours a character
- The first time he loads he's shown once; after that `b` brings him round like the others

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
