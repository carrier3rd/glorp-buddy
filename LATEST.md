# glorp-buddy: latest

## Shape
- Two front ends over one set of art. **Terminal buddy** (`cli/`, Node 22.18+, no build, no dependencies): `glorp`
  draws the buddy full screen in a side pane; shell hooks (`glorp hook powershell|bash|zsh|fish`) append start/end
  lines to `~/.glorp/events.log`, which the pane reads every 125ms. Installed from a clone with `npm install -g .`.
  **Claude Code mod** (`hooks/register.tsx`): the band above the prompt. Both draw from `hooks/buddies.ts` (+ `cells.ts`,
  `holmes.ts`, `duder.ts`, frame data). The Python in `tools/` builds art assets only and isn't installed.
- Installed through Claude Code's own plugin marketplace: this repo is the marketplace (`.claude-plugin/marketplace.json`).
  `claude plugin install glorp --marketplace carrier3rd/glorp-buddy`; `claude plugin update glorp` / `uninstall glorp`.
- Checks: `npm test` (terminal buddy, `cli/selftest.ts`), `claude plugin validate .` and `claude plugin test .`
  (15 tests, ~10 s, no login needed). The Node tests can't be named `*.test.ts`: the plugin runner loads those.
- CI: `.github/workflows/ci.yml` runs both on windows-latest, macos-latest, ubuntu-latest, ubuntu-22.04 and
  ubuntu-24.04-arm, plus a compile check of `tools/`.
- Settings (userConfig): `art` (sextants / half blocks), `colour` (auto / full colour / one colour), `soccerTileFont`.

## 2026-12-11 (night): 0.33.0, buddies drawn bigger in the pane (branch `bigger-buddies`)
Owner, after trying `glorp split`: "the pane is a little too large for some of the smaller duders, either the split can
be in a smaller section or each guy needs to be bigger". Picked bigger (a smaller fixed split can't suit both the
12-column glorp and the 40-column French crab).
- `hooks/cells.ts`: `toScaled(art, layout, k)`: art -> pixels -> every pixel k x k -> same layout. Lossless at k = 2, 3
  in sextants (a character still holds two colours). Half-block drawing split out of `toHalfBlocks` as `halfFromPx`.
- `cli/pane.ts`: draws the buddy at 3x, else 2x, else 1x: the biggest that fits in rows - 8 and cols - 2; follows
  pane resizes. Art width now counts characters, not cells (centring was off for wide runs).
- `cli/selftest.ts`: every look at 2x and 3x keeps every pixel. `npm test` 6 pass; `claude plugin test .` 18 pass.
- Checked headless at 60x40: glorp 12 -> 34 columns, Holmes/owl 36, the app crab doubles, the French crab stays 1x
  (2x would be 80 wide); at 90x40 the soccer crab doubles. Claude Code band unchanged.
- The owner's global `glorp` is a link to this clone, so the change is already live on the PC.

## 2026-12-11 (evening): 0.32.0, glorp as a terminal buddy outside Claude Code (branch `terminal-buddy`)
Owner: "i want glorp to just be a terminal buddy rather than just for claude code". Owner's picks: a **side pane**
(not a still pose above each prompt); then asked for a Python library, and on the trade-off (pure-Python port with
two copies of the art vs. a PyPI wrapper needing Node) chose **Node only, no PyPI**.
- `hooks/buddies.ts` (new): everything pure from register.tsx (art, LOOKS, VARIANTS, lines, BUDDIES) moved out
  unchanged; register.tsx imports it. Plugin tests unchanged and green.
- `cli/glorp.mjs` (entry: Node version check, hides the TypeScript notice), `cli/loader.mjs` (resolve hook adding `.ts`
  so the shared extensionless imports work), `cli/main.ts` (commands: pane, `split` for Windows Terminal/tmux,
  `hook <shell>`, `event start|end`, flags `--half-blocks`, `--one-colour`, `--colour`; `GLORP_HOME`),
  `cli/pane.ts` (alt screen, same tick/typewriter/sleep as the mod, keys p/b/s/c/q, picks in `~/.glorp/config.json`,
  log emptied past 256 KB), `cli/react.ts` (command -> mood: tests, push, commit, read, web, editors, `claude`;
  fails sad, Ctrl+C not; quick plain successes just settle), `cli/shells.ts` (the four hooks: plain shell, never Node,
  errors swallowed).
- bash hook: a DEBUG trap counts a command only when it's a new history entry, so other tools' PROMPT_COMMAND items
  aren't logged; precmd logs anything preexec missed, like `(exit 3)`. PowerShell: PSReadLine Enter handler + prompt
  wrapper (must sit after oh-my-posh/starship).
- `cli/selftest.ts` (5 tests + zsh where present), `package.json` (private, bin `glorp`, `npm test`), CI runs `npm test`
  and `npm install -g .` on all five systems. README: "In any terminal" section; plugin 0.32.0.
- Checked here: all tests; bash hook in Git Bash; PowerShell hook parses, binds Enter, logs exit codes (the Enter
  handler itself needs a real console: not run by me); `npm install -g .` into a scratch prefix; pane frames captured
  headless; then opened live in the owner's Windows Terminal with `glorp split` and fed a demo through `glorp event`.
- Later the same evening, on the same branch: **band clipping fixed** (owner: the soccer crab clips in Claude Code but
  not in the pane). Cause, from the engine's types: full screen caps the band at half the terminal rows (prompt
  included); the soccer crab is 11 rows, the app crab 12, the others 7-10. Owner picked "smaller crab": `toCompact`
  (cells.ts) redraws half-block art in sextants with every third column doubled (33x11 -> 22x8, proportions kept)
  when taller than `maxRows`; art column `flexShrink={0}`. Same in the pane. Test in art.test.tsx.
- **French crab** (owner: "a french dude so a mustache and beret and he can paint"): third crab look `french`
  (duder.ts `frenchGrid`/`drawFrench`): app crab body, navy beret, split handlebar mustache (owner: eyes and mustache
  ran together, so the eyes moved in a pixel each and the mouth went a row lower), small mouth, blinks to a thin
  lower-half line (a body-coloured blink made the eyes vanish), paints a 5x4
  landscape on an easel (a dab every 250ms, 3s admiring, fresh canvas), blinks. 20x12 pixels, 40x12 characters.
  Not copied from any reference: drawn by me, preview `preview/french-crab.gif` (gitignored). Owner to judge by eye.
  Uses the crab's lines (no French lines yet). Test in duder.test.tsx.
- Not checked: zsh and fish hooks by hand (zsh is tested in CI on macOS), tmux split.

## 2026-12-11 (later): 0.31.0, one colour; repo made PUBLIC; CI green on 5 systems
Owner: "go public as is (email in commits accepted), make sure it works with many kinds of systems; it's not made for
black and white, so make everything a single colour".
- `hooks/cells.ts`: `pixelsOf`, `monoMask`, `toMono`. Art turned back into pixels and redrawn one bit a pixel in the
  terminal's text colour (no colour/background), sextants or half blocks. Small dark patches inside the drawing
  (eyes, mouths; at most 8% of the drawing and 45+ luminance darker than around them) become cut-outs.
- `hooks/register.tsx`: `colour` setting; auto = one colour when NO_COLOR is non-empty, FORCE_COLOR=0 or TERM=dumb
  (read with `$.env.get` at session start, failures count as colour). In one colour the float line loses its colour,
  Holmes's `c` colours button hides and the soccer tile font is never used.
- `tests/art.test.tsx`: one colour on all 4 surfaces x every buddy/look; auto follows NO_COLOR; normal stays coloured.
  15 tests pass locally.
- CI matrix adds ubuntu-22.04 (older glibc) and ubuntu-24.04-arm.
- Shipped: repo flipped PUBLIC (`gh repo edit`), branch `public-release` pushed and fast-forwarded into main
  (31ac78f), CI run 48872856428 green on all five. A clean install into an empty Claude config
  (`claude plugin install glorp --marketplace carrier3rd/glorp-buddy`) worked: 0.31.0, enabled.
- Owner's PC: update with `claude plugin update glorp`, then turn on the soccer tile font setting if wanted.

## 2026-12-11: 0.30.0, getting ready to go public (branch `public-release`, commit d8b4009)
Asked for (PYPI-BRIEF.md, from the job-hunt session): publish glorp on PyPI, cross-platform, for the resume.

**Decision: no PyPI (owner agreed).** Nothing shipped is Python, and Claude Code's marketplace already installs, updates
and uninstalls plugins. A PyPI wrapper would duplicate that or write into `~/.claude/plugins` internals. Instead:
make the repo public so anyone can install it, and prove cross-platform with CI. Owner's picks: public, MIT,
half-block soccer as the default.

What changed (all on the PC "Victoire", repo only):
- `hooks/duder.ts`: the soccer crab is drawn in half blocks by default again (`drawSoccer`, 33x11 characters). The
  0.29.0 GlorpTiles18 tiles are now `drawSoccerTiles`, used only with the new `soccerTileFont` setting (terminal only).
  Why: without that font installed the tiles show as boxes on every other machine and in the apps.
- `hooks/register.tsx`: `register(on, options)` reads two settings. `art` = "half blocks" draws everything in half
  blocks in the terminal too, for fonts without Unicode 13 sextants. `soccerTileFont` turns the tiles back on.
- `.claude-plugin/plugin.json`: version 0.30.0, author/homepage/licence, and `userConfig` for those two settings.
  `marketplace.json`: a description (cleared a validate warning).
- `tests/`: soccer test covers both drawings; a new test for `art: half blocks`; the exhaustive Holmes sextant test
  gets 60 s (it took ~8 s against the 5 s default and was failing before this change).
- New `LICENSE` (MIT, "carrier3rd"), `.github/workflows/ci.yml`, README (CI badge, install/update/remove, Settings,
  Development, License), `.gitignore` gets `__pycache__/`.
- `PYPI-BRIEF.md` is left untracked (an internal brief, not committed).
- Checked before going public: no tokens/keys in history, no local paths, no real name. **The commit author email is
  in 30 commits' metadata** and becomes public with the repo (owner to decide).

**Owner's own PC after updating:** the soccer crab will be in half blocks until you turn on "Soccer crab in the
GlorpTiles18 font" in `/plugin` → glorp settings.

## State left in
- 0.33.0 (`bigger-buddies`) pushed and fast-forwarded into main (6e337b3) at the owner's word. CI run 48886745948
  was still running when the owner closed the session: check with `gh run view 48886745948`.
- `$PROFILE` (PowerShell 7) has the hook. Windows PowerShell 5.1 (the owner's default tab) blocks scripts and has no
  hook: use the "PowerShell" (7) tab, or set CurrentUser to RemoteSigned + add the hook to 5.1's profile (not done,
  owner didn't decide).
- Branch `terminal-buddy` (0.32.0) pushed; CI run 48884359014 green on all five systems (bash hook tested on all five,
  incl. macOS's bash 3.2 and Windows Git Bash; zsh hook on macOS). Merged into main (fast-forward, 5e4f043) at the owner's word; owner's Claude Code updated 0.29.0 -> 0.32.0
  (`claude plugin update glorp`, needs a restart). Branch `terminal-buddy` can be deleted. Branch `public-release` still exists on GitHub (same as main; can be deleted).

## Open
0. Terminal buddy: merged; `glorp` installed globally on the PC on Dec 11 (`npm install -g .` from this clone, no
   downloads). `$PROFILE` created with the hook line (owner's go); it loads cleanly. Owner to try it by eye: new
   PowerShell window, `glorp split`. To undo: delete that line from `$PROFILE`, `npm uninstall -g glorp`.
1. Job-hunt session: add the resume bullet below once the owner says go.
2. Not checked by eye: one colour in a real black-and-white terminal (only tests and text previews so far). The
   owner can try it with `NO_COLOR=1 claude` or by setting Colour to "one colour".
3. Not done (by choice): preview GIFs are gitignored, so README links to `preview/` don't resolve on GitHub; no
   plugin icon (validator warning only matters for the Anthropic plugin directory).

## Resume hand-back (LIVE: public, CI green on Windows, macOS, Linux x64 and ARM)
- Install: `claude plugin install glorp --marketplace carrier3rd/glorp-buddy`
- URL: https://github.com/carrier3rd/glorp-buddy
- Bullet (updated for 0.32.0): "glorp — animated terminal companion (TypeScript/Node, no dependencies) that reacts to
  shell commands through hooks for PowerShell, bash, zsh and fish, and also ships as a Claude Code plugin from its
  public marketplace; CI on Windows, macOS and Linux (x64 and ARM), with a one-colour mode for black-and-white
  terminals."
