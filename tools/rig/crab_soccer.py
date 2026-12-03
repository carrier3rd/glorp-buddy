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
    """v3 (owner: the reference's magic is the SHADING and the brow deforming as he turns in 3D). A turn value
    tau in [-1, 1] follows the ball (+1 = facing his right). As he turns: the back side darkens (a shade column, its
    nub and its legs), the top edge steps down on the back side (the brow), the front nub rides up to eye level and
    the back nub drops, and the eyes slide toward the front. Body edges sit on the 5-pixel tile grid so the shade
    column never shares a tile with a third colour."""
    P.W, P.H = SW, SH
    cv = np.zeros((SH, SW), np.uint8)
    cx = SW // 2
    feet = SH - 2
    kick = bump(t, 0.0, 0.10)
    wind = bump(t, 0.92, 0.05)
    knee = bump(t, 0.5, 0.12)
    squash = -2 if (bump(t, 0.95, 0.04) > 0.5 or bump(t, 0.45, 0.04) > 0.5) else 0
    leg_h = 8 + (squash // 2)
    body_bot = feet - leg_h
    body_top = body_bot - 24 - squash
    bx0, bx1 = cx - 15, cx + 15                    # 35..65 on a 100-wide canvas: on the tile grid
    # ball path first (the turn follows it)
    S = (cx + 26, feet - 13)
    E = (cx - 28, feet - 8 - 2 - 7)
    if t < 0.5:
        u, a, b = t / 0.5, S, E
    else:
        u, a, b = (t - 0.5) / 0.5, E, S
    x = a[0] + (b[0] - a[0]) * u
    base = a[1] + (b[1] - a[1]) * u
    apex = body_top - 40
    y = base - (min(a[1], b[1]) - apex) * 4 * u * (1 - u)
    tau = max(-1.0, min(1.0, (x - cx) / 24))
    tau = math.copysign(smooth(abs(tau)), tau)
    turn = abs(tau)
    back = -1 if tau >= 0 else 1                   # the side turned away from us
    SHADE = 2
    def side_col(side, c_front, c_back):
        return c_back if (side == back and turn > 0.25) else c_front
    # middle legs (the shade column below darkens whatever falls in it, outer leg included)
    for lx in (bx0 + 9, bx1 - 13):
        P.rrect(cv, lx, body_bot - 2, lx + 4, feet, BODY)
    hipR = (bx1 - 3, body_bot - 1)
    ang = math.radians(-65 * kick + 20 * wind)
    L = feet - 2 - hipR[1]
    footR = (round(hipR[0] - L * math.sin(ang)), round(hipR[1] + L * math.cos(ang)))
    thick(cv, hipR, footR)
    hipL = (bx0 + 3, body_bot)
    kneeL = (round(bx0 + 3 - 12 * knee), round(body_bot + 4 - 6 * knee))
    footL = (round(bx0 + 3 - 12 * knee), round(feet - 2 - 5 * knee))
    thick(cv, hipL, kneeL); thick(cv, kneeL, footL)
    # body with the brow step: the top rows pull in on the back side as he turns
    P.rrect(cv, bx0, body_top, bx1, body_bot, BODY, r=4)
    brow = round(7 * turn)
    if brow:
        if back < 0:
            cv[body_top:body_top + 4, bx0:bx0 + brow] = 0
        else:
            cv[body_top:body_top + 4, bx1 - brow:bx1] = 0
    # the shade column on the back side (exactly one tile column wide)
    if turn > 0.25:
        sx0 = bx0 if back < 0 else bx1 - 5
        col = cv[body_top:feet + 1, sx0:sx0 + 5]
        col[col == BODY] = SHADE
    # nubs: the front one rides up toward eye level, the back one drops and is shaded
    for side in (-1, 1):
        front = (side != back)
        dy = (-6 if front else 4) * turn
        dy += (-2 * kick if side > 0 else 0) + (-2 * knee if side < 0 else 0)
        ax0 = bx0 - 7 if side < 0 else bx1 - 1
        ay = round(body_top + 8 + dy)
        P.rrect(cv, ax0, ay, ax0 + 8, ay + 8, side_col(side, BODY, SHADE), r=3)
    ball(cv, round(x), round(y), spin=2 * t)
    # eyes slide toward the front; the back eye narrows when turned far
    shift = round(4 * tau)
    look_up = 2 if y < body_top - 6 else (1 if y < body_top + 4 else 0)
    blink = abs(t - 0.27) < 0.02
    for k, ex in enumerate((cx - 9, cx + 5)):
        is_back = (k == 0 and back < 0) or (k == 1 and back > 0)
        w = 3 if (is_back and turn > 0.6) else 4
        exs = ex + shift + (1 if (is_back and back < 0 and w == 3) else 0)
        ey = body_top + 6 - look_up + (1 if brow >= 4 else 0)
        if blink:
            cv[ey + 3:ey + 4, exs:exs + w] = DARK
        else:
            P.rrect(cv, exs, ey, exs + w, ey + 6, DARK, r=1)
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
    R.FAMILY, R.BASE = "GlorpTiles15", 0xE400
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
