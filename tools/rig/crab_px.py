"""Crab v2: drawn at full resolution in whole pixels (owner picked the 4x size, Dec 3 2026).

The first rig drew a 12 x 8 unit crab at fractional positions and then pixelized it: at 4x every square corner
showed, and parts moving by a third of a pixel grew one-pixel notches. Here every part is placed in whole output
pixels each frame, with rounded corners, claws with a pincer notch, legs with feet, and taller oval eyes.
Tiles, font and preview reuse crab_rig.py (5 x 10 tiles, measured placement).

usage: python -I crab_px.py OUT_DIR
"""
import json, math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import crab_rig as R

W, H = 60, 100               # canvas in pixels: 12 x 10 cells of 5 x 10
GROUND = H - 2               # feet stand here (y grows downward)
BODY, DARK, BALL = 1, 3, 4


def rrect(cv, x0, y0, x1, y1, c, r=0):
    """Filled rectangle [x0, x1) x [y0, y1) in whole pixels with corners cut by radius r."""
    x0, y0, x1, y1 = int(x0), int(y0), int(x1), int(y1)
    for y in range(max(y0, 0), min(y1, H)):
        dy = min(y - y0, y1 - 1 - y)
        cut = 0
        if dy < r:
            cut = r - int(round(math.sqrt(max(r * r - (r - dy - 0.5) ** 2, 0))))
        a, b = max(x0 + cut, 0), min(x1 - cut, W)
        if a < b:
            cv[y, a:b] = c


def disc(cv, cx, cy, rad, c):
    ys, xs = np.mgrid[0:H, 0:W]
    cv[((xs + 0.5 - cx) ** 2 + (ys + 0.5 - cy) ** 2) <= rad * rad] = c


def draw(t):
    """One keepy-uppy frame at loop time t in [0, 1). Contact with the ball is at t = 0."""
    cv = np.zeros((H, W), np.uint8)
    # ball: launched at t=0 from his head, apex at t=0.5, back at t=1 (parabola)
    hit_in = (1 - t) if t > 0.5 else None       # time left until the next hit
    since = t                                    # time since the last hit
    # body squash/stretch: crouch just before the hit, stretch right after, settle in between
    squash = 0
    if hit_in is not None and hit_in < 0.22:
        squash = -round(4 * (1 - hit_in / 0.22) ** 1.5)      # up to 4 px shorter
    if since < 0.12:
        squash = round(3 * (1 - since / 0.12))                # up to 3 px taller
    leg_h = 8 + (squash // 2 if squash < 0 else 1 if squash > 0 else 0)
    hop = 2 if since < 0.08 else (1 if since < 0.14 else 0)   # tiny lift off the ground at the bop
    body_h = 24 + squash
    feet = GROUND - hop
    body_bot = feet - leg_h
    body_top = body_bot - body_h
    cx = W // 2
    bx0, bx1 = cx - 16, cx + 16
    # legs with feet: four, the outer pair splaying a pixel when squashed
    splay = 1 if squash < -2 else 0
    for i, lx in enumerate((bx0 + 1, bx0 + 9, bx1 - 13, bx1 - 5)):   # the app crab's spacing: pairs apart
        off = (-splay if i == 0 else splay if i == 3 else 0)
        rrect(cv, lx + off, body_bot - 2, lx + off + 4, feet, BODY)
    rrect(cv, bx0, body_top, bx1, body_bot, BODY, r=4)
    # claws: raised at the bop, then relaxing; a dark pincer notch at the tip
    lift = round(6 * max(0.0, 1 - since / 0.25)) if since < 0.25 else 0
    if hit_in is not None and hit_in < 0.22:
        lift = -1                                 # tucked during the crouch
    ay = body_top + 8 - lift
    for side in (-1, 1):
        ax0 = bx0 - 7 if side < 0 else bx1 - 1
        rrect(cv, ax0, ay, ax0 + 8, ay + 9, BODY, r=3)
        nx = ax0 if side < 0 else ax0 + 5
        cv[ay + 3:ay + 5, max(nx, 0):nx + 3] = 0   # pincer notch (open to the outside)
    # ball
    r = 6
    apex = 40
    h = apex * 4 * t * (1 - t)
    by = body_top - r - round(h)
    bxp = cx + round(2 * math.sin(2 * math.pi * t))
    disc(cv, bxp, by, r, BALL)
    # eyes: tall ovals that look up at the ball (up to 2 px) and slightly toward it
    look_up = min(2, round(h / 12))
    look_x = 1 if bxp > cx + 1 else (-1 if bxp < cx - 1 else 0)
    blink = abs(t - 0.62) < 0.03
    for ex in (cx - 9, cx + 5):
        ey = body_top + 6 - look_up + (1 if squash < -2 else 0)
        if blink:
            cv[ey + 3:ey + 4, ex + look_x:ex + look_x + 4] = DARK
        else:
            rrect(cv, ex + look_x, ey, ex + look_x + 4, ey + 6, DARK, r=1)
    return cv


def build(out_dir, n=24):
    os.makedirs(out_dir, exist_ok=True)
    R.FAMILY, R.BASE = "GlorpTiles11", 0xE900
    shapes, glyph_of, frames, conflicts = [], {}, [], 0
    imgs = [draw(i / n) for i in range(n)]
    for img in imgs:
        rows = []
        for ty in range(0, H, R.TH):
            row = []
            for tx in range(0, W, R.TW):
                t = img[ty:ty + R.TH, tx:tx + R.TW]
                bits, fg, bg, err = R.tile_two_colours(t)
                conflicts += len(set(t.ravel().tolist())) > 2
                if not bits.any():
                    row.append([0x20, 0, bg]); continue
                key, inv = bits.tobytes(), (~bits).tobytes()
                if key in glyph_of:
                    cp = glyph_of[key]
                elif inv in glyph_of:
                    cp = glyph_of[inv]; fg, bg = bg, fg
                else:
                    cp = R.BASE + len(shapes); glyph_of[key] = cp; shapes.append(bits.copy())
                row.append([cp, fg, bg])
            rows.append(row)
        frames.append(rows)
    assert len(shapes) < 0xEE00 - R.BASE
    R.make_font(shapes, os.path.join(out_dir, R.FAMILY + ".ttf"))
    json.dump({"palette": {str(c): R.PALETTE[c] for c in R.PALETTE}, "tick_ms": 83, "anims": {"4.0": frames}},
              open(os.path.join(out_dir, "frames.json"), "w"))
    R.preview({"4.0": frames}, shapes, os.path.join(out_dir, "preview.png"))
    print(json.dumps({"glyphs": len(shapes), "conflict_tiles": conflicts, "frames": n}))


if __name__ == "__main__":
    build(sys.argv[1])
