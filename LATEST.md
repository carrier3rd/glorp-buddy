# glorp-buddy: latest

## Shape
- A Claude Code mod (TypeScript: `hooks/register.tsx`, `holmes.ts`, `duder.ts`, `cells.ts`, frame data), drawing an
  animated buddy in the band above the prompt. The Python in `tools/` builds art assets only and isn't installed.
- Installed through Claude Code's own plugin marketplace: this repo is the marketplace (`.claude-plugin/marketplace.json`).
  `claude plugin install glorp --marketplace carrier3rd/glorp-buddy`; `claude plugin update glorp` / `uninstall glorp`.
- Checks: `claude plugin validate .` and `claude plugin test .` (12 tests, ~13 s, no login needed).
- CI: `.github/workflows/ci.yml` runs both on windows-latest, macos-latest and ubuntu-latest, plus a compile check of `tools/`.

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
- Branch `public-release` committed locally, not pushed. main untouched. Repo still private.

## Open
1. Owner: OK the email question, then push branch, merge to main, flip repo public (`gh repo edit --visibility public`).
2. Watch the first CI run on all three OSes; green on all three is the "it works" bar.
3. Then the resume hand-back below gets filled in (the job-hunt session adds it to the resume/LinkedIn).
4. Not done (by choice): preview GIFs are gitignored, so README links to `preview/` don't resolve on GitHub; no
   plugin icon (validator warning only matters for the Anthropic plugin directory).

## Resume hand-back (fill in once public and CI is green)
- Install: `claude plugin install glorp --marketplace carrier3rd/glorp-buddy`
- URL: https://github.com/carrier3rd/glorp-buddy
- Bullet: "glorp — animated terminal companion plugin for Claude Code (TypeScript, Python asset tools), installable from
  its public plugin marketplace, with CI on Windows, macOS and Linux."
