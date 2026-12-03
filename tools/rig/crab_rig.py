"""Crab rig -> pixel tiles (the "animate smooth, then pixelize" pipeline, Dec 3 2026).

1. POSE RIG: the crab is drawn from parts (body, eyes, arms, legs, ball) placed by numbers (a Pose). Parts sit at
   fractional positions, so motion is continuous; nothing is hand-drawn per frame.
2. SMOOTH RENDER: each frame is drawn on a fine canvas (SS sub-pixels per output pixel), then each output pixel takes
   the colour that covers most of it (empty counts too). This is the "pixelize" step.
3. TILES: the frame is cut into 4 x 8 pixel tiles (one terminal cell each, the GlorpTiles font's grid). A tile may
   hold only 2 colours, so each tile keeps the best 2 (least error) and the rest snap to the nearer one. Empty is a
   colour: it becomes the terminal's own background.
4. FONT: every distinct tile shape becomes one glyph in the Private Use Area (from U+E200); a shape and its inverse
   share a glyph (colours swap). Output: GlorpTiles.ttf + frames.json (each cell: code point, fg, bg) + a preview PNG.

Body plan in crab units (the app crab, 12 x 8): body 8 x 6, two arms 2 x 2 each side, eyes 1 x 1, four 1 x 2 legs.
usage: python -I crab_rig.py OUT_DIR
"""
import json, math, sys
from dataclasses import dataclass, field
import numpy as np
from PIL import Image

TW, TH = 5, 10           # tile size in pixels (one terminal cell). v5 (Dec 3): the owner's screen is at 125%,
                         # Windows Terminal is set to cellWidth 0.6 / cellHeight 1.2 em = 10 x 20 screen px, so
                         # each tile pixel is exactly 2 x 2 screen px (4 x 8 tiles gave 2.5 px and hairlines)
SS = 8                   # sub-pixels per output pixel for the smooth render
FAMILY = "GlorpTiles10"
BASE = 0xE800            # each build numbers its tiles from its own base, so a stale font shows boxes, not wrong tiles   # a new family name per font build: Windows keeps an old font loaded until sign-out
PALETTE = {0: (12, 12, 12), 1: (217, 119, 87), 2: (176, 86, 60), 3: (12, 12, 12), 4: (245, 242, 235)}  # eyes = Windows Terminal's black
NAMES = {0: "empty", 1: "body", 2: "shade", 3: "dark", 4: "white"}
BGRGB = (12, 12, 12)     # what "empty" looks like, for colour error only
WEIGHT = {3: 8.0}        # importance of keeping each colour in a crowded tile (3 = eyes)


@dataclass
class Pose:
    x: float = 0.0        # crab offset in units (+ right)
    y: float = 0.0        # crab lift in units (+ up)
    squash: float = 1.0   # body height scale, feet stay put (<1 squashed, >1 stretched)
    arm_l: float = 0.0    # arm raise in units
    arm_r: float = 0.0
    eye_dx: float = 0.0   # gaze
    eye_dy: float = 0.0   # (+ up)
    blink: float = 0.0    # 0 open, 1 shut
    leg_l: float = 0.0    # leg lift (left pair / right pair) in units
    leg_r: float = 0.0
    ball: tuple | None = None   # (x, y) of ball centre in units, y up from the ground
    ball_r: float = 1.5
    spin: float = 0.0     # ball spin phase in turns


def render(p: Pose, k: float, wu: float, hu: float, cx: float):
    """Draw pose p at k output pixels per crab unit on a wu x hu unit canvas; crab centred at cx units.
    Returns an int array (h, w) of palette indices."""
    W = math.ceil(wu * k / TW) * TW
    H = math.ceil(hu * k / TH) * TH
    f = k * SS                                   # sub-pixels per unit
    cv = np.zeros((H * SS, W * SS), np.uint8)
    def box(x0, y0, x1, y1, c):                  # units, y up from the ground; filled rectangle
        a, b = int(round(x0 * f)), int(round(x1 * f))
        top, bot = int(round((hu - y1) * f)), int(round((hu - y0) * f))
        cv[max(top, 0):max(bot, 0), max(a, 0):max(b, 0)] = c
    x0 = cx - 6 + p.x                            # left edge of the 12-unit crab
    g = p.y                                      # ground under his feet
    leg_h = 2.0
    bh = 6.0 * p.squash                          # body height
    by0 = g + leg_h                              # body bottom
    for lx, lift in ((2, p.leg_l), (4, p.leg_l), (7, p.leg_r), (9, p.leg_r)):
        box(x0 + lx, g + lift, x0 + lx + 1, by0, 1)
    box(x0 + 2, by0, x0 + 10, by0 + bh, 1)
    # (no shaded side: in a 2-colour tile it fights the edge and flickers; Dec 3 first render)
    arm_y = by0 + 2.0 * p.squash
    box(x0 + 0, arm_y + p.arm_l, x0 + 2, arm_y + 2 + p.arm_l, 1)
    box(x0 + 10, arm_y + p.arm_r, x0 + 12, arm_y + 2 + p.arm_r, 1)
    es = max(1, round(k)) / k                    # eye size snapped to whole output pixels: no shimmer
    eh = es if p.blink < 0.5 else 1 / k          # a shut eye is one pixel row
    ey = by0 + 3.6 * p.squash + p.eye_dy * 0.6
    ey = round(ey * k) / k                       # eyes snap to whole pixels too, so they never change size
    for ex in (3.2, 7.8):
        exs = round((x0 + ex + p.eye_dx * 0.6) * k) / k
        box(exs, ey, exs + es, ey + eh, 3)
    if p.ball:
        bx, byc = p.ball
        r = p.ball_r
        ys, xs = np.mgrid[0:H * SS, 0:W * SS]
        ux, uy = (xs + 0.5) / f, hu - (ys + 0.5) / f
        d2 = (ux - bx) ** 2 + (uy - byc) ** 2
        inside = d2 <= r * r
        cv[inside] = 4                            # plain white: a dark patch merges with the background in 2-colour tiles
    # pixelize: each output pixel takes its most common sub-pixel colour
    blocks = cv.reshape(H, SS, W, SS).transpose(0, 2, 1, 3).reshape(H, W, SS * SS)
    counts = np.stack([(blocks == c).sum(-1) for c in range(5)], -1)
    counts[..., 0] = counts[..., 0] * 0.9         # a half-covered pixel goes to the crab: keeps thin parts alive
    return counts.argmax(-1).astype(np.uint8)


def rgb(c):
    return np.array(PALETTE[c] if PALETTE[c] else BGRGB, float)


def tile_two_colours(t):
    """t: (8, 4) palette indices. Returns (bits, fg, bg, err): bits 1 = fg. Empty is always the bg when present."""
    present = sorted(set(t.ravel().tolist()))
    if len(present) == 1:
        c = present[0]
        return np.zeros_like(t, bool), c, c, 0.0
    best = None
    w = np.array([WEIGHT.get(int(c), 1.0) for c in t.ravel()])   # per-colour importance (eyes 8; ball may be raised)
    for i, a in enumerate(present):
        for b in present[i + 1:]:
            da = ((np.stack([rgb(c) for c in t.ravel()]) - rgb(a)) ** 2).sum(-1)
            db = ((np.stack([rgb(c) for c in t.ravel()]) - rgb(b)) ** 2).sum(-1)
            err = (np.minimum(da, db) * w).sum()
            if best is None or err < best[0]:
                best = (err, a, b, (da <= db).reshape(t.shape))
    err, a, b, isa = best
    # the colour touching more of the cell's border becomes the cell BACKGROUND: backgrounds tile with no seams,
    # glyph edges can leave a hairline where two cells meet (seen on the owner's screen, Dec 3)
    edge = np.zeros(t.shape, bool); edge[0, :] = edge[-1, :] = edge[:, 0] = edge[:, -1] = True
    if (isa & edge).sum() > (~isa & edge).sum():
        return ~isa, b, a, float(err)
    return isa, a, b, float(err)


def keepy_uppy(n=24):
    """One 2-second loop: the crab bops the ball on his head, eyes on the ball, squashing before each hit."""
    out = []
    head = 8.0                                     # top of his body, units above ground
    for i in range(n):
        t = i / n
        h = 9.0 * 4 * t * (1 - t)                  # ball height above his head (parabola, apex 9 units)
        hit = min(t, 1 - t)                        # distance in loop time from the hit
        squash = 1.0 - 0.18 * max(0.0, 1 - hit / 0.12) if t > 0.5 else 1.0 + 0.10 * max(0.0, 1 - t / 0.10)
        lift = 0.6 * max(0.0, 1 - t / 0.12) if t < 0.5 else 0.0
        look = min(1.0, h / 4.0)
        arms = 1.2 * max(0.0, 1 - hit / 0.15) + 0.4 * look
        sway = 0.6 * math.sin(2 * math.pi * t)
        r = 1.5
        out.append(Pose(x=sway * 0.5, y=lift, squash=squash, arm_l=arms, arm_r=arms, eye_dy=look,
                        eye_dx=0.4 * math.sin(2 * math.pi * t), blink=1.0 if i == 17 else 0.0,
                        leg_l=0.5 if 0.3 < t < 0.45 else 0.0, leg_r=0.5 if 0.55 < t < 0.7 else 0.0,
                        ball=(6.0 + sway, 2.0 + head * squash + lift + r + h), ball_r=r, spin=t))
    return out


def build(out_dir, scales=(3.0, 3.5, 4.0)):
    import os
    os.makedirs(out_dir, exist_ok=True)
    poses = keepy_uppy()
    shapes, glyph_of = [], {}
    anims, report = {}, {}
    for k in scales:
        frames, conflicts, cells_total = [], 0, 0
        for p in poses:
            img = render(p, k, wu=14, hu=23, cx=7)   # 23: the ball clipped the top at 22
            H, W = img.shape
            rows = []
            for ty in range(0, H, TH):
                row = []
                for tx in range(0, W, TW):
                    t = img[ty:ty + TH, tx:tx + TW]
                    bits, fg, bg, err = tile_two_colours(t)
                    cells_total += 1
                    conflicts += len(set(t.ravel().tolist())) > 2
                    if not bits.any():                      # solid tile: a space on the colour
                        row.append([0x20, 0, bg]); continue
                    key = bits.tobytes()
                    inv = (~bits).tobytes()
                    if key in glyph_of:
                        cp = glyph_of[key]
                    elif inv in glyph_of:                   # reuse the inverse shape with colours swapped
                        cp = glyph_of[inv]; fg, bg = bg, fg
                    else:
                        cp = BASE + len(shapes); glyph_of[key] = cp; shapes.append(bits.copy())
                    row.append([cp, fg, bg])
                rows.append(row)
            frames.append(rows)
        anims[str(k)] = frames
        report[str(k)] = {"cells": f"{len(frames[0][0])} x {len(frames[0])}", "conflict_tiles": conflicts,
                          "tiles_seen": cells_total}
    assert len(shapes) < 0xEE00 - BASE, "too many tiles: they would run into the placement-check glyphs at U+EE00"
    make_font(shapes, os.path.join(out_dir, FAMILY + ".ttf"))
    json.dump({"palette": {str(c): PALETTE[c] for c in PALETTE}, "tick_ms": 83, "anims": anims},
              open(os.path.join(out_dir, "frames.json"), "w"))
    preview(anims, shapes, os.path.join(out_dir, "preview.png"))
    report["glyphs"] = len(shapes)
    print(json.dumps(report, indent=1))


def make_font(shapes, path):
    from fontTools.fontBuilder import FontBuilder
    from fontTools.pens.ttGlyphPen import TTGlyphPen
    # the cell Windows Terminal draws with cellWidth 0.6 and cellHeight 1.2 (em = 2048 units): 1228.8 wide and
    # 2457.6 tall. MEASURED on the owner's screen (calib.py + a window capture, Dec 3): the baseline sits 18.05 px
    # below the cell top (Cascadia's winAscent, not its typo ascent), so the cell runs from +2218 to -240 units;
    # glyphs also land about 0.2 px right of the cell, so everything moves 25 units left
    UPM, ADV = 2048, 1228                               # never wider than the 1228.8-unit cell
    ASC, DESC = 2218, -240
    XOFF = 0
    YOFF = -246                                         # v9: measured 2 px (one tile row) too high in v8
    PX, PY = ADV / TW, (ASC - DESC) / TH
    BLEED = 0                                           # v8: no overhang (suspected of triggering re-fitting)
    def glyph(bits):
        pen = TTGlyphPen(None)
        for y in range(TH):
            x = 0
            while x < TW:
                if bits[y, x]:
                    x1 = x
                    while x1 < TW and bits[y, x1]:
                        x1 += 1
                    top, bot = round(ASC - y * PY) + YOFF, round(ASC - (y + 1) * PY) + YOFF
                    l, r = round(x * PX) + XOFF, round(x1 * PX) + XOFF
                    # bleed a little past the cell where the shape reaches its edge, so neighbours overlap
                    l -= BLEED * (x == 0); r += BLEED * (x1 == TW)
                    top += BLEED * (y == 0); bot -= BLEED * (y == TH - 1)
                    pen.moveTo((l, bot)); pen.lineTo((l, top)); pen.lineTo((r, top)); pen.lineTo((r, bot)); pen.closePath()
                    x = x1
                else:
                    x += 1
        return pen.glyph()
    cal = []
    for kind in ("full", "top", "bottom", "left", "right"):
        b = np.zeros((TH, TW), bool)
        {"full": lambda: b.fill(True), "top": lambda: b.__setitem__((0, slice(None)), True),
         "bottom": lambda: b.__setitem__((-1, slice(None)), True), "left": lambda: b.__setitem__((slice(None), 0), True),
         "right": lambda: b.__setitem__((slice(None), -1), True)}[kind]()
        cal.append(b)
    shapes = list(shapes)
    cps = [BASE + i for i in range(len(shapes))]
    # placement-check variants (calib.py): U+EE00 + 16*v + {full, top, bottom, left, right}
    VARIANTS = [(1228, 0, 0), (1228, 0, -123), (1228, 0, -246), (1228, 0, -369)]   # (advance, bleed, y offset)
    vglyphs, vadv = {}, {}
    for v, (adv, bl, xo) in enumerate(VARIANTS):
        for i, b in enumerate(cal):
            n = f"uni{0xEE00 + 16 * v + i:04X}"
            pen = TTGlyphPen(None)
            ys, xs = np.where(b)
            for y in sorted(set(ys.tolist())):
                row = b[y]; x = 0
                while x < TW:
                    if row[x]:
                        x1 = x
                        while x1 < TW and row[x1]:
                            x1 += 1
                        PXv = adv / TW
                        top, bot = round(ASC - y * PY) + xo, round(ASC - (y + 1) * PY) + xo   # (xo is a y offset here)
                        l, r = round(x * PXv), round(x1 * PXv)
                        l -= bl * (x == 0); r += bl * (x1 == TW); top += bl * (y == 0); bot -= bl * (y == TH - 1)
                        pen.moveTo((l, bot)); pen.lineTo((l, top)); pen.lineTo((r, top)); pen.lineTo((r, bot)); pen.closePath()
                        x = x1
                    else:
                        x += 1
            vglyphs[n] = pen.glyph(); vadv[n] = adv
    names = [".notdef", "space"] + [f"uni{c:04X}" for c in cps] + list(vglyphs)
    fb = FontBuilder(UPM, isTTF=True)
    fb.setupGlyphOrder(names)
    fb.setupCharacterMap({0x20: "space", **{c: f"uni{c:04X}" for c in cps}, **{int(n[3:], 16): n for n in vglyphs}})
    empty = TTGlyphPen(None).glyph()
    fb.setupGlyf({".notdef": empty, "space": empty, **{f"uni{c:04X}": glyph(s) for c, s in zip(cps, shapes)}, **vglyphs})
    allg = fb.font["glyf"].glyphs
    def lsb(g):
        if not getattr(g, "numberOfContours", 0):
            return 0
        g.recalcBounds(None)
        return g.xMin
    fb.setupHorizontalMetrics({n: (vadv.get(n, ADV), lsb(allg[n])) for n in names})
    fb.setupHorizontalHeader(ascent=ASC, descent=DESC)
    fb.setupNameTable({"familyName": FAMILY, "styleName": "Regular"})
    fb.setupOS2(version=4, sTypoAscender=ASC, sTypoDescender=DESC, sTypoLineGap=0, usWinAscent=2226,
                usWinDescent=520, fsSelection=0x40 | 0x80)
    fb.font["OS/2"].panose.bFamilyType = 2
    fb.font["OS/2"].panose.bProportion = 9
    fb.setupPost(isFixedPitch=1)
    fb.save(path)


def preview(anims, shapes, path, zoom=4):
    """What the terminal will show: every 3rd frame of each scale, tiles drawn from the glyph shapes."""
    strips = []
    for k, frames in anims.items():
        pics = []
        for rows in frames[::3]:
            H, W = len(rows) * TH, len(rows[0]) * TW
            im = np.zeros((H, W, 3), np.uint8); im[:] = BGRGB
            for r, row in enumerate(rows):
                for c, (cp, fg, bg) in enumerate(row):
                    bits = shapes[cp - BASE] if cp >= BASE else np.zeros((TH, TW), bool)
                    blk = np.where(bits[..., None], rgb(fg), rgb(bg))
                    im[r * TH:(r + 1) * TH, c * TW:(c + 1) * TW] = blk
            pics.append(np.pad(im, ((0, 0), (0, 6), (0, 0)), constant_values=40))
        strips.append(np.concatenate(pics, 1))
    w = max(s.shape[1] for s in strips)
    strips = [np.pad(s, ((0, 6), (0, w - s.shape[1]), (0, 0)), constant_values=40) for s in strips]
    Image.fromarray(np.concatenate(strips, 0)).resize((w * zoom, sum(s.shape[0] for s in strips) * zoom),
                                                     Image.NEAREST).save(path)


if __name__ == "__main__":
    build(sys.argv[1])
