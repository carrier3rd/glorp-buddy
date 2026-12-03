"""Soccer, copied 1:1 from the reference animation (owner, Dec 3 2026: 'just do the animation 1:1, you have so
many more pixels now'). The source is hooks/soccer_frames.ts: the Claude app's GIF copied pixel for pixel on its
half-pixel grid (33 x 22, 34 frames played in SOCCER_SEQ, 125 ms each, with the 0.25.0 in-betweens). Each source
cell becomes 2 x 2 tile pixels, so one app pixel (2 x 2 cells) is 4 x 4 tile pixels: the 4x size the owner chose.
Colours are the reference's own. The canvas offset is chosen to put the most edges on the 5 x 10 tile grid, so the
fewest tiles hold three colours.

usage: python -I crab_ref.py OUT_DIR
"""
import json, os, re, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import crab_rig as R
import crab_px as P
import crab_soccer as SC

HERE = os.path.dirname(os.path.abspath(__file__))
TS = os.path.join(HERE, "..", "..", "hooks", "soccer_frames.ts")
CODE = {".": 0, "O": 1, "S": 2, "E": 3, "W": 4}
SCALE = 2


def load():
    s = open(TS, encoding="utf-8").read()
    body = s[s.index("SOCCER_FRAMES"):s.index("export const SOCCER_SEQ")]
    frames = [re.findall(r"'([^']*)'", r) for r in re.findall(r"\[('[^\]]*')\]", body)]
    seq = json.loads(re.search(r"SOCCER_SEQ = (\[[^\]]*\])", s).group(1))
    return frames, seq


def raster(frame, ox, oy, W, H):
    a = np.array([[CODE[c] for c in row] for row in frame], np.uint8)
    a = np.kron(a, np.ones((SCALE, SCALE), np.uint8))
    cv = np.zeros((H, W), np.uint8)
    cv[oy:oy + a.shape[0], ox:ox + a.shape[1]] = a
    return cv


def three_colour_tiles(cv):
    n = 0
    for ty in range(0, cv.shape[0], R.TH):
        for tx in range(0, cv.shape[1], R.TW):
            c = set(cv[ty:ty + R.TH, tx:tx + R.TW].ravel().tolist())
            c = {0 if v == 3 else v for v in c}          # eyes are the background's black: one colour
            n += len(c) > 2
    return n


def build(out_dir):
    os.makedirs(out_dir, exist_ok=True)
    frames, seq = load()
    h, w = len(frames[0]) * SCALE, len(frames[0][0]) * SCALE
    W = -(-(w + 4) // R.TW) * R.TW
    H = -(-(h + 9) // R.TH) * R.TH
    # chosen with tile_check.py (Dec 3): no ball pixel lost, 20 background pixels lost over 39 frames; where a tile
    # holds three colours the body orange gives way first (the dark shading widens a little instead of vanishing)
    R.WEIGHT = {3: 8.0, 4: 10.0, 0: 3.0, 2: 1.0, 1: 0.5}
    ox, oy = 0, 6
    n = sum(three_colour_tiles(raster(frames[i], ox, oy, W, H)) for i in seq)
    # the reference's own colours
    R.PALETTE.update({1: (208, 106, 75), 2: (181, 92, 65), 4: (255, 255, 255)})
    R.FAMILY, R.BASE = "GlorpTiles17", 0xE800
    shapes, glyph_of = [], {}
    P.W, P.H = 60, 100
    keepy = [P.draw(i / 24) for i in range(24)]
    imgs = [raster(frames[i], ox, oy, W, H) for i in seq]
    fk, _ = SC.tiles_of(keepy, shapes, glyph_of)
    fs, _ = SC.tiles_of(imgs, shapes, glyph_of)
    R.make_font(shapes, os.path.join(out_dir, R.FAMILY + ".ttf"))
    pal = {str(c): R.PALETTE[c] for c in R.PALETTE}
    json.dump({"palette": pal, "tick_ms": 125, "anims": {"soccer": fs}}, open(os.path.join(out_dir, "soccer.json"), "w"))
    json.dump({"palette": pal, "tick_ms": 125, "anims": {"keepy": fk, "soccer": fs}},
              open(os.path.join(out_dir, "frames.json"), "w"))
    # GIF of exactly what the tiles will show
    from PIL import Image
    gif = []
    for rows in fs:
        im = np.zeros((len(rows) * R.TH, len(rows[0]) * R.TW, 3), np.uint8); im[:] = (12, 12, 12)
        for r, row in enumerate(rows):
            for c, (cp, fg, bg) in enumerate(row):
                bits = shapes[cp - R.BASE] if cp >= R.BASE else np.zeros((R.TH, R.TW), bool)
                im[r * R.TH:(r + 1) * R.TH, c * R.TW:(c + 1) * R.TW] = np.where(bits[..., None], R.rgb(fg), R.rgb(bg))
        gif.append(Image.fromarray(im).resize((im.shape[1] * 4, im.shape[0] * 4), Image.NEAREST))
    gif[0].save(os.path.join(out_dir, "soccer_ref.gif"), save_all=True, append_images=gif[1:], duration=125, loop=0)
    print(json.dumps({"canvas": [W, H], "cells": [W // R.TW, H // R.TH], "offset": [ox, oy],
                      "three_colour_tiles_total": n, "glyphs": len(shapes), "frames": len(fs)}))


if __name__ == "__main__":
    build(sys.argv[1])
