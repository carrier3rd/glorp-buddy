"""Crab v2 soccer: kick with the right foot, the ball arcs over his head, a left-knee tap sends it back (owner, Dec 3
2026: 'kicking a black and white soccer ball like the previous animation, the leg sticking out to catch the ball and
kick it, and the knee tap'). Same whole-pixel drawing as crab_px.py; one font holds both looks so one Terminal
restart shows both.

usage: python -I crab_soccer.py OUT_DIR
"""
import json, math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import crab_rig as R
import crab_px as P

SW, SH = 100, 100            # soccer canvas: 20 x 10 cells (room for a high, wide arc)
BODY, DARK, BALL = 1, 3, 4


def smooth(x):
    x = min(max(x, 0.0), 1.0)
    return x * x * (3 - 2 * x)


def bump(t, centre, half):
    """0 -> 1 -> 0 around centre (loop time, wraps), width 2*half, eased."""
    d = min(abs(t - centre), 1 - abs(t - centre))
    return smooth(1 - d / half) if d < half else 0.0


def thick(cv, a, b, w=4):
    """A limb from point a to point b, w pixels thick, in whole pixels."""
    (x0, y0), (x1, y1) = a, b
    n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
    for i in range(n + 1):
        f = i / max(n, 1)
        x, y = round(x0 + (x1 - x0) * f), round(y0 + (y1 - y0) * f)
        P.rrect(cv, x - w // 2, y - w // 2, x - w // 2 + w, y - w // 2 + w, BODY)


def ball(cv, cx, cy, spin):
    P.disc(cv, cx, cy, 5.5, BALL)
    a = 2 * math.pi * spin                         # the black patch orbits the centre: reads as spin
    px, py = round(cx - 0.5 + 2 * math.cos(a)), round(cy - 0.5 + 2 * math.sin(a))
    for dx, dy in ((0, 0), (-1, 0), (1, 0), (0, -1), (0, 1)):   # a small plus, like the app's ball
        if 0 <= py + dy < SH and 0 <= px + dx < SW:
            cv[py + dy, px + dx] = DARK
    ox, oy = round(cx - 0.5 - 4 * math.cos(a)), round(cy - 0.5 - 4 * math.sin(a))   # a patch on the far rim
    if 0 <= oy < SH and 0 <= ox < SW:
        cv[oy, ox] = DARK


def draw(t):
    P.W, P.H = SW, SH                              # crab_px's helpers clip to the current canvas
    cv = np.zeros((SH, SW), np.uint8)
    cx = SW // 2
    feet = SH - 2
    kick = bump(t, 0.0, 0.10)                      # right foot out at t = 0
    wind = bump(t, 0.92, 0.05)                     # wind-up just before
    knee = bump(t, 0.5, 0.12)                      # left knee up at t = 0.5
    squash = -2 if (bump(t, 0.95, 0.04) > 0.5 or bump(t, 0.45, 0.04) > 0.5) else 0
    leg_h = 8 + (squash // 2)
    body_bot = feet - leg_h
    body_top = body_bot - 24 - squash
    lean = 0                                       # v2: no lean (at this size it read as sliding; owner: 'whacky')
    bx0, bx1 = cx - 16 + lean, cx + 16 + lean
    # legs: the two middle ones stay planted; the outer right kicks, the outer left lifts its knee
    for lx in (bx0 + 9, bx1 - 13):
        P.rrect(cv, lx, body_bot - 2, lx + 4, feet, BODY)
    hipR = (bx1 - 3, body_bot - 1)
    ang = math.radians(-65 * kick + 20 * wind)     # 0 = straight down; negative swings out to his right
    L = feet - 2 - hipR[1]
    footR = (round(hipR[0] - L * math.sin(ang)), round(hipR[1] + L * math.cos(ang)))
    thick(cv, hipR, footR)                         # a stiff leg: same length at every angle
    hipL = (bx0 + 3, body_bot)
    kneeL = (round(bx0 + 3 - 12 * knee), round(body_bot + 4 - 6 * knee))     # thigh swings out level
    footL = (round(bx0 + 3 - 12 * knee), round(feet - 2 - 5 * knee))         # shin hangs from the knee
    thick(cv, hipL, kneeL); thick(cv, kneeL, footL)
    P.rrect(cv, bx0, body_top, bx1, body_bot, BODY, r=4)
    # nubs: the one on the ball's side tucks down out of its path, the other lifts for balance
    for side, lift in ((-1, round(6 * kick - 2 * knee)), (1, round(-2 * kick + 6 * knee))):
        ax0 = bx0 - 7 if side < 0 else bx1 - 1
        ay = body_top + 8 - lift
        P.rrect(cv, ax0, ay, ax0 + 8, ay + 8, BODY, r=3)
    # ball: right foot -> over his head -> left knee -> back
    S = (cx + 26, feet - 13)                       # at the kicking foot's reach
    E = (cx - 28, feet - 8 - 2 - 7)                # resting on the raised left thigh
    if t < 0.5:
        u, a, b = t / 0.5, S, E
    else:
        u, a, b = (t - 0.5) / 0.5, E, S
    x = a[0] + (b[0] - a[0]) * u                   # steady sideways speed, like a real ball
    base = a[1] + (b[1] - a[1]) * u
    apex = body_top - 40                           # high enough that the ball clears his nubs on the way up and down
    lift = (min(a[1], b[1]) - apex) * 4 * u * (1 - u)
    y = base - lift
    ball(cv, round(x), round(y), spin=2 * t)
    # eyes follow the ball
    look_x = max(-2, min(2, round((x - cx) / 10)))
    look_up = 2 if y < body_top - 6 else (1 if y < body_top + 4 else 0)
    blink = abs(t - 0.27) < 0.02
    for ex in (cx - 9 + lean, cx + 5 + lean):
        ey = body_top + 6 - look_up
        if blink:
            cv[ey + 3:ey + 4, ex + look_x:ex + look_x + 4] = DARK
        else:
            P.rrect(cv, ex + look_x, ey, ex + look_x + 4, ey + 6, DARK, r=1)
    return cv


def tiles_of(imgs, shapes, glyph_of):
    frames, conflicts = [], 0
    for img in imgs:
        H, W = img.shape
        rows = []
        for ty in range(0, H, R.TH):
            row = []
            for tx in range(0, W, R.TW):
                t = img[ty:ty + R.TH, tx:tx + R.TW]
                bits, fg, bg, err = R.tile_two_colours(t)
                conflicts += len(set(t.ravel().tolist()) - {0, 3} | ({0} if ({0, 3} & set(t.ravel().tolist())) else set())) > 2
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
    return frames, conflicts


def build(out_dir):
    os.makedirs(out_dir, exist_ok=True)
    R.FAMILY, R.BASE = "GlorpTiles14", 0xE200
    shapes, glyph_of = [], {}
    P.W, P.H = 60, 100
    keepy = [P.draw(i / 24) for i in range(24)]
    soccer = [draw(i / 36) for i in range(36)]
    fk, ck = tiles_of(keepy, shapes, glyph_of)
    fs, cs = tiles_of(soccer, shapes, glyph_of)
    assert len(shapes) < 0xEE00 - R.BASE
    R.make_font(shapes, os.path.join(out_dir, R.FAMILY + ".ttf"))
    anims = {"keepy": fk, "soccer": fs}
    json.dump({"palette": {str(c): R.PALETTE[c] for c in R.PALETTE}, "tick_ms": 83, "anims": anims},
              open(os.path.join(out_dir, "frames.json"), "w"))
    json.dump({"palette": {str(c): R.PALETTE[c] for c in R.PALETTE}, "tick_ms": 83, "anims": {"soccer": fs}},
              open(os.path.join(out_dir, "soccer.json"), "w"))
    R.preview({"soccer": fs}, shapes, os.path.join(out_dir, "preview_soccer.png"))
    print(json.dumps({"glyphs": len(shapes), "conflict_tiles": {"keepy": ck, "soccer": cs}}))


if __name__ == "__main__":
    build(sys.argv[1])
