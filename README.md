# glorp

[![ci](https://github.com/carrier3rd/glorp-buddy/actions/workflows/ci.yml/badge.svg)](https://github.com/carrier3rd/glorp-buddy/actions/workflows/ci.yml)

A lil green alien cat that lives in your terminal and reacts to what you're doing, tamagotchi style. Run it in a side pane next to any shell (PowerShell, bash, zsh, fish), or as a Claude Code mod in the band above the prompt. Same buddies, same art, either way.

- Looks up when Claude (or `claude`) is thinking, down when you or Claude read or edit, darts its eyes while tests run
- Bounces and grins when tests pass, droops when they fail, panics with glowing eyes on `git push`
- Glances around, blinks and breathes while idle; falls asleep (zZ) after 10 quiet minutes
- In a shell it also frowns when a command fails, and settles back when it's done
- Talks in a little typewriter speech bubble
- Press `p` to pet it and `b` to switch buddy (glorp, mogo, holmes, claude, dggL, crab). `s` cycles the looks of the buddies that have several (glorp's five: classic, chonk, antenna, derp, smol; Holmes's three: owl, horned, snowy; the crab's three: app, soccer, french), and `c` cycles Holmes's colour schemes; those buttons only show for the buddies they apply to. Your picks are kept between sessions

## Drawn in sextants

Every buddy is drawn with sextant characters (🬀-🬻), which split a character into 2x3 pixels. A character can show only two colours, so every design is drawn to the character grid: each feature owns whole characters, extras (sparkles, rain, hearts, the ship) are only placed where a character keeps two colours, and nothing breathes by a pixel (they hop a character row on the beat instead). No character ever bleeds a third colour. Glorp is about 14x6 characters, Mogo, Holmes and Claude about 14x7, dggL 15x9. The crab is the exception: he is drawn in half blocks everywhere, square pixels, about 33x11. Your terminal font needs Unicode 13 sextants (Cascadia, GNOME Terminal and most current terminals have them). The desktop app, VS Code and the mobile app draw text in fonts that often lack them (Windows' do), so there the art is redrawn with half blocks (▀), which every font has: the same pixels and colours, a little wider. If your terminal shows the buddy as boxes, its font lacks sextants: set glorp's **Art** option to `half blocks` (see Settings) or switch to a font that has them.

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

## The crab

The Claude crab, copied frame for frame from the owner's GIFs of the Claude apps (`s` switches):

- **app** (0.23.0): the phone app's crab, 36 frames (19 different), 17 x 12 pixels on the GIF's own grid, eight frames a second with the GIF's pauses (`preview/app-crab.gif`)
- **soccer** (0.24.0, smoothed in 0.25.0): keepy-uppy from the desktop app, its 13 frames on the app's half-pixel grid (33 x 22 pixels) with two in-between frames after each, 125ms a frame (`preview/soccer-crab.gif`). Drawn in half blocks; with the **Soccer crab in the GlorpTiles18 font** option on, a terminal that has that font (made by `tools/make_soccer_tiles.py`) draws it in the font's tiles instead (0.29.0)
- **french** (0.32.0): the app crab in a navy beret with a handlebar mustache, painting a little landscape (sky, sun, hills, a red flower) on an easel a dab at a time, admiring it, then starting a fresh canvas (`preview/french-crab.gif`)
- All three are drawn in square half-block pixels on every surface and move on the 125ms clock. They play their loop whatever the mood, for now. When Claude Code's band is too short for them (full screen in a short terminal), they're redrawn in sextants at two thirds the height instead of being cut off
- 0.26.0: the cowboy duder (0.17.0), the plain crab and the six costumes (0.21.0) are gone, at the owner's word. Their history is in git

## In any terminal

Needs [Node.js](https://nodejs.org) 22.18 or newer and git. Works on Windows, macOS and Linux.

1. Get the `glorp` command:

   ```
   git clone https://github.com/carrier3rd/glorp-buddy
   cd glorp-buddy
   npm install -g .
   ```

   (Keep the folder: the command runs from it. `git pull` updates it; `npm uninstall -g glorp-buddy` removes it.)

2. Let it see your commands: add one line to your shell's profile, then open a new shell.

   | Shell | Profile | Line |
   |---|---|---|
   | PowerShell 7 | `$PROFILE` (`notepad $PROFILE`) | `glorp hook powershell \| Out-String \| Invoke-Expression` |
   | bash | `~/.bashrc` | `eval "$(glorp hook bash)"` |
   | zsh | `~/.zshrc` | `eval "$(glorp hook zsh)"` |
   | fish | `~/.config/fish/config.fish` | `glorp hook fish \| source` |

   Put it after any prompt theme (oh-my-posh, starship). The hook is a few lines of plain shell: it appends one line to
   `~/.glorp/events.log` as each command starts and ends, never starts Node, and ignores errors, so it can't break your
   prompt. `glorp hook <shell>` prints it if you'd rather read it first.

3. Open the buddy: `glorp split` opens it in a side pane (Windows Terminal or tmux), or open a pane yourself and run
   `glorp`. It draws in whatever space the pane has; about 40 columns is plenty. Keys: `p` pet, `b` buddy, `s` style,
   `c` Holmes's colours, `q` quit. Your picks are kept in `~/.glorp/config.json`.

What it reacts to: tests (`npm test`, `pytest`, `cargo test` and the like: eyes darting, then a cheer or a droop),
`git push` (panic, then relief), `git commit`, reading (`cat`, `less`, `rg`, `git diff`...), editors, `curl`,
`claude` (thinking), and any command that fails (sad). Quick commands that work just pass; it sleeps after 10 quiet
minutes and wakes on your next command. Every shell with the hook feeds the same buddy. Any other tool can too:
`glorp event start <command>` and `glorp event end <exit code>`.

Options: `--half-blocks` if the buddy shows as boxes (your font lacks Unicode 13 sextants), `--one-colour` to draw in
your terminal's text colour (the default when `NO_COLOR` is set), `--colour` to force full colour.

## In Claude Code

Needs [Claude Code](https://code.claude.com). Works on Windows, macOS and Linux (x64 and ARM), in any terminal Claude Code runs in, in colour or black and white (CI checks all of them).

At the prompt of a Claude Code session:

```
/plugin install glorp --marketplace carrier3rd/glorp-buddy
```

Answer `y` to add the marketplace, then pick a scope (user scope loads it in every session).

From a shell:

```
claude plugin install glorp --marketplace carrier3rd/glorp-buddy
```

Update with `claude plugin update glorp`, remove with `claude plugin uninstall glorp`.

## Settings

Set in Claude Code's plugin config menu (`/plugin`, then glorp):

- **Art**: `sextants` (default, sharper) or `half blocks` (pick this if the buddy shows as boxes: your terminal font lacks Unicode 13 sextants)
- **Colour**: `auto` (default: full colour, or one colour where the terminal shows none: `NO_COLOR` set, `FORCE_COLOR=0` or `TERM=dumb`), `full colour`, or `one colour`: every buddy in your terminal's own text colour, for black-and-white terminals or a theme the colours clash with. In one colour the art is redrawn pixel by pixel in a single colour; small dark details (eyes, mouths) become cut-outs so faces still read
- **Soccer crab in the GlorpTiles18 font**: off by default; only for a terminal with that font installed as a fallback font

## Development

All the art, moods and lines are in `hooks/buddies.ts` (with `cells.ts`, `holmes.ts`, `duder.ts`); the Claude Code mod
(`hooks/register.tsx`) and the terminal buddy (`cli/`) both draw from it, so a new look shows up in both. The terminal
buddy has no build step: Node runs the TypeScript directly.

`npm test` runs the terminal buddy's tests (`cli/selftest.ts`: how commands are read, the event log, the bash and zsh
hooks in a real shell where there is one). `claude plugin validate .` checks the manifests and `claude plugin test .`
runs the mod's tests in `tests/` (no login needed). The Python in `tools/` builds art assets (frames, the tile font) and is not part of the installed mod.

## License

MIT
