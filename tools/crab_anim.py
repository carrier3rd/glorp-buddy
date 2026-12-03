"""Crab animation generator (glorp 0.25.0 work in progress, Dec 3 2026).

Every crab animation is built here on the desktop app's grid (the keepy-uppy GIF the owner sent: a 2x crab whose
details sit on half pixels), so all of them share its look: crisp edges, motion in half-pixel steps, and one light
from the front-left that keeps the shaded strip (S) on the side turned away from the viewer.

Canvas: 33 x 22 half pixels (33 characters x 11 rows in half blocks). Letters: O body, S shade, E black (eyes, ball
checks), W white, plus props: B blue water, b light water, Y yellow, R red heart, G grey cloud, K screen, P page, L
lid, Z z's. A frame is a list of 22 strings; an animation is a list of (frame, ticks), one tick = 125ms.
Run it to write ../hooks/crab_frames.ts and the preview GIFs (python tools/crab_anim.py OUT_DIR).
"""
import json, math, os, sys

W, H = 33, 22
PALETTE = {'O': '#d06a4b', 'S': '#b55c41', 'E': '#000000', 'W': '#ffffff', 'B': '#3d7cc9', 'b': '#8cc4f2',
           'Y': '#f2c94c', 'R': '#ff4d6d', 'G': '#6b7078', 'K': '#2b3a4a', 'P': '#f4f1ea', 'L': '#9aa3ad',
           'Z': '#b39ddb', 'C': '#2bb3a0'}


def blank():
    return [['.'] * W for _ in range(H)]


def put(g, x, y, c):
    if 0 <= x < W and 0 <= y < H and c != '.':
        g[y][x] = c


def rect(g, x0, y0, w, h, c):
    for y in range(y0, y0 + h):
        for x in range(x0, x0 + w):
            put(g, x, y, c)


def stamp(g, rows, x0, y0):
    for dy, row in enumerate(rows):
        for dx, c in enumerate(row):
            put(g, x0 + dx, y0 + dy, c)


def crab(g, dx=0, dy=0, face=0, eyes='open', look=(0, 0), arms=('out', 'out'), legs='stand', squash=0, clip=None):
    """The desktop crab, front view at (8,7): body 16x12, arms 4x4 at rows 11-14, legs 2x3, eyes 2x2.
    face: -1 turned to his left (viewer's left), 0 front, 1 to the right. The shaded strip (2 half pixels) runs down
    the side turned away. squash: half pixels taken off his height (body lower, wider by the same in the arms).
    clip: rows at and below this are hidden (under water)."""
    t = blank()
    bx, by = 8 + dx, 7 + dy + squash
    bh = 12 - squash
    rect(t, bx, by, 16, bh, 'O')
    # arms: 'out' level, 'up' raised 4, 'down' lowered 2, 'wave' raised 6 and out, 'in' tucked (none)
    for side, a in zip((-1, 1), arms):
        if a == 'in':
            continue
        if a in ('up', 'wave', 'wave2'):
            # a raised arm: a 2-wide column hugging the body, from above his head down to the shoulder; 'wave'
            # leans it out by one half pixel at the top, 'wave2' by two
            lean = {'up': 0, 'wave': 1, 'wave2': 2}[a]
            for k in range(8):
                xo = (lean if k < 3 else (1 if (lean and k < 5) else 0))
                x = (bx - 2 - xo) if side < 0 else (bx + 16 + xo)
                rect(t, x, by - 3 + k, 2, 1, 'O')
            continue
        ax = bx - 4 if side < 0 else bx + 16
        ay = by + 4 + {'out': 0, 'down': 2, 'tap': 1, 'tapup': -1}[a]
        rect(t, ax, ay, 4, 4, 'O')
    # legs: 4 of 2 x 3 at body offsets 0, 4, 10, 14; walk lifts alternate pairs by one half pixel, feet curl out
    lx = [0, 4, 10, 14]
    for i, ox in enumerate(lx):
        lift = 0
        if legs == 'walkA' and i % 2 == 0: lift = 1
        if legs == 'walkB' and i % 2 == 1: lift = 1
        if legs == 'tuck': lift = 2
        rect(t, bx + ox, by + bh, 2, 3 - lift, 'O')
    # shade: the side turned away, two half pixels wide, down body, that arm and the legs on that side
    if face != 0:
        sx = bx if face > 0 else bx + 14
        for y in range(H):
            for x in range(W):
                if t[y][x] == 'O' and ((face > 0 and x in (sx, sx + 1)) or (face < 0 and x in (sx, sx + 1))):
                    t[y][x] = 'S'
        # the far arm is all in shade
        for y in range(max(0, by), min(H, by + bh + 3)):
            for x in (range(0, bx) if face > 0 else range(bx + 16, W)):
                if t[y][x] == 'O':
                    t[y][x] = 'S'
    # eyes: 2x2 at (bx+2, by+2) and (bx+12, by+2), moved by look and by the turn
    ex = [min(bx + 12, max(bx + 1, bx + 2 + look[0] + face)), min(bx + 13, max(bx + 11, bx + 12 + look[0] + face))]
    ey = by + 2 + look[1]
    for x in ex:
        if eyes == 'open':
            rect(t, x, ey, 2, 2, 'E')
        elif eyes == 'shut':
            rect(t, x, ey + 1, 2, 1, 'E')
        elif eyes == 'happy':      # ^ ^ : a small arch, three half pixels wide
            put(t, x - 1 if x == ex[0] else x, ey + 1, 'E'); rect(t, x if x == ex[0] else x + 1, ey, 1, 1, 'E')
            put(t, x + 1 if x == ex[0] else x + 2, ey + 1, 'E')
        elif eyes == 'wide':
            rect(t, x, ey - 1, 2, 3, 'E')
        elif eyes == 'sad':
            rect(t, x, ey + 1, 2, 1, 'E'); put(t, x + (1 if x == ex[0] else 0), ey, 'E')
        elif eyes == 'heart':
            put(t, x, ey, 'R'); put(t, x + 1, ey, 'R'); put(t, x, ey + 1, 'R'); put(t, x + 1, ey + 1, 'R')
    for y in range(H):
        if clip is not None and y >= clip:
            continue
        for x in range(W):
            if t[y][x] != '.':
                g[y][x] = t[y][x]
    return g


def water(g, y, phase):
    """A water line at row y: a wavy light crest over dark water to the bottom of the canvas."""
    for x in range(W):
        crest = y + (1 if (x + phase) % 8 < 4 else 0)
        for yy in range(crest, H):
            g[yy][x] = 'b' if yy == crest else 'B'
    return g


def to_ts(name, frames):
    uniq, seq, ticks = [], [], []
    for f, t in frames:
        k = '/'.join(''.join(r) for r in f)
        if k not in uniq:
            uniq.append(k)
        seq.append(uniq.index(k)); ticks.append(t)
    return uniq, seq, ticks


# ---------------------------------------------------------------- the animations
def idle():
    fr = []
    for i in range(16):
        bob = 1 if i % 8 in (3, 4, 5, 6) else 0          # a slow breath: down half a pixel for half a second
        eyes = 'shut' if i == 11 else 'open'
        look = (0, 0) if i < 6 else ((-1, 0) if i < 9 else (1, 0) if i < 13 else (0, 0))
        fr.append((crab(blank(), dy=bob, eyes=eyes, look=look), 2))
    return fr


def hello():
    """Pops up out of the water, shakes off, waves."""
    fr = []
    line = 18
    for k, (dy, ticks) in enumerate([(18, 2), (16, 1), (14, 1), (12, 1), (10, 1), (8, 1), (6, 1), (4, 1), (2, 1), (0, 1),
                                     (-2, 1), (-3, 1), (-2, 1), (-1, 1), (0, 2)]):
        g = water(blank(), line, k)
        crab(g, dy=dy, eyes='shut' if dy > 4 else 'open', clip=line + (0 if dy > -1 else 0))
        water_top = blank(); water(water_top, line, k)
        for y in range(line, H):
            for x in range(W):
                g[y][x] = water_top[y][x] if not (dy <= 0 and y < line + 1 and g[y][x] in 'OSE') else g[y][x]
        if dy in (-2, -1):                            # splash drops
            for x, y in ((5, line - 3), (27, line - 4), (3, line - 1), (29, line - 2)):
                put(g, x, y, 'b')
        fr.append((g, ticks))
    for k in range(8):                                # wave
        g = water(blank(), line, 10 + k)
        crab(g, eyes='happy', arms=(('wave2', 'wave', 'up', 'wave')[k % 4], 'out'))
        wt = water(blank(), line, 10 + k)
        for y in range(line, H):
            for x in range(W):
                if g[y][x] not in 'OSE' or y > line:
                    g[y][x] = wt[y][x]
        fr.append((g, 2))
    return fr


def think():
    fr = []
    for i in range(12):
        g = crab(blank(), eyes='open', look=(1, -1), face=1, arms=('out', 'tapup'))
        n = (i // 3) % 4                              # three dots rising one by one
        for j in range(n):
            rect(g, 25 + j * 2, 4 - j * 2, 1, 1, 'W')
        fr.append((g, 2))
    return fr


def code():
    fr = []
    for i in range(8):
        g = crab(blank(), dy=0, look=(0, 1), arms=('tap' if i % 2 == 0 else 'out', 'out' if i % 2 == 0 else 'tap'))
        # a small laptop in front of him: lid and screen
        rect(g, 10, 15, 12, 5, 'L'); rect(g, 11, 16, 10, 3, 'K')
        for j in range(3):
            if (i + j) % 3:
                rect(g, 12 + j * 3, 16 + (j % 2), 2, 1, 'C')
        rect(g, 8, 20, 16, 1, 'L')
        fr.append((g, 1))
    return fr


def sleep():
    fr = []
    for i in range(16):
        bob = 1 if i % 8 >= 4 else 0
        g = crab(blank(), dy=bob, eyes='shut', squash=1, arms=('down', 'down'))
        z = i % 8
        for k, (zx, zy) in enumerate(((25, 6), (27, 3), (29, 0))):
            if z >= k * 2:
                stamp(g, ['ZZ', '.Z', 'ZZ'] if k < 2 else ['ZZZ', '.Z.', 'ZZZ'], zx, zy)
        fr.append((g, 2))
    return fr


def happy():
    fr = []
    seq = [(0, 1, 'out'), (0, 2, 'out'), (-1, 0, 'up'), (-3, 0, 'up'), (-5, 0, 'up'), (-6, 0, 'up'), (-7, 0, 'up'),
           (-7, 0, 'up'), (-6, 0, 'up'), (-5, 0, 'up'), (-3, 0, 'up'), (-1, 0, 'up'), (0, 2, 'out'), (0, 1, 'out'),
           (0, 0, 'out')]
    for dy, sq, arm in seq:
        g = crab(blank(), dy=dy, squash=sq, eyes='happy', arms=(arm, arm))
        fr.append((g, 1))
    fr.append((crab(blank(), eyes='happy'), 3))
    return fr


def sad():
    fr = []
    for i in range(12):
        g = crab(blank(), dy=1, squash=1, eyes='sad', look=(0, 1), arms=('down', 'down'))
        stamp(g, ['..GGGG...', '.GGGGGGG.', 'GGGGGGGGG'], 12, 0)
        for k in range(4):
            y = 4 + ((i * 2 + k * 3) % 4)
            put(g, 13 + k * 2, y, 'b')
        fr.append((g, 2))
    return fr


def love():
    fr = []
    for i in range(12):
        g = crab(blank(), dy=(1 if i % 4 < 2 else 0), eyes='happy', face=(1 if i % 8 < 4 else -1))
        for k in range(2):
            y = 5 - ((i + k * 6) % 12) // 2
            if y >= 0:
                stamp(g, ['R.R', 'RRR', '.R.'], 26 - k * 22, y)
        fr.append((g, 2))
    return fr


ANIMS = {'idle': idle, 'hello': hello, 'think': think, 'code': code, 'sleep': sleep, 'happy': happy, 'sad': sad,
         'love': love}

if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else '.'
    os.makedirs(out, exist_ok=True)
    data = {name: [[''.join(r) for r in f] for f, _ in fn()] for name, fn in ANIMS.items()}
    ticks = {name: [t for _, t in fn()] for name, fn in ANIMS.items()}
    json.dump({'frames': data, 'ticks': ticks, 'palette': PALETTE}, open(os.path.join(out, 'crab_anims.json'), 'w'))
    print({k: len(v) for k, v in data.items()})
