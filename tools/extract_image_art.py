"""Cut the crab's image-mode animations (0.28.0) out of the owner's GIFs (Dec 3 2026) onto their own pixel grids and
write them as text art in tools/art/*.json, for tools/make_image_frames.py to render.

Each source is a screen capture of pixel art drawn at a non-integer scale. For each one: classify every pixel by
colour (crab, shade, eye, extras; background and UI are dropped), fit the art's own pixel grid (pitch and phase
chosen by the least reconstruction error), take each grid cell's colour from its middle, then drop repeated frames
and turn the GIF's frame times into a sequence on glorp's 125ms clock (the loop length is kept).

    studio   32889d3c  "mascot studio" sheet: idle, thinking, reading, writing, commands, greeting, asleep, error
                       (the costumed cells are ignored: the owner scrapped costumes)
    devices  e1f0641d  the Devices panel (120ms take): the crab turning under two dithered clouds -> "clouds" look,
                       and his ears-up pose -> the pop-up hello (rising from the bottom edge, as in the capture)
    walk     21aa0574  the usage-widget crab: peeks up, stands, walks -> "walk" look (walk cycle in place)

Run (from the repo root):  <python with Pillow + numpy> -I tools/extract_image_art.py [UPLOADS_DIR or -] [studio devices walk]
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageSequence

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / 'tools' / 'art'
UPLOADS = Path(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1] != '-' else Path('C:/Users/carri/.claude/uploads/34ba9e1f-887c-4b22-b654-6af82ff81fa4')
TICK = 125
# output palette (one letter each); '.' is transparent
PAL = {'O': '#d97757', 'S': '#b5654a', 'E': '#000000', 'W': '#fffdf5', 'Y': '#d9a441', 'G': '#3aab7c',
       'R': '#b94236', 'L': '#8a8a8a', 'D': '#4a4a4a'}


def frames_of(path: Path):
    im = Image.open(path)
    out = []
    for f in ImageSequence.Iterator(im):
        out.append((np.asarray(f.convert('RGB')).astype(int), int(f.info.get('duration', 100))))
    return out


def nearest(a, refs):
    """refs: list of (rgb, label). Returns the label of the nearest reference colour for every pixel."""
    cols = np.array([r for r, _ in refs], float)
    d = ((a[..., None, :] - cols) ** 2).sum(-1)
    labs = np.array([l for _, l in refs], dtype='<U1')
    return labs[d.argmin(-1)]


def sample(L, p, ox, oy, nx, ny, centre=0.5):
    """Cell colours of label image L on a grid of pitch p, phase (ox, oy): the most common label in the cell's
    middle (`centre` of its width and height)."""
    H, W = L.shape
    rows = []
    for j in range(ny):
        row = []
        for i in range(nx):
            x0, x1 = ox + i * p, ox + (i + 1) * p
            y0, y1 = oy + j * p, oy + (j + 1) * p
            m = (1 - centre) / 2 * p
            xs = slice(max(0, int(round(x0 + m))), min(W, max(int(round(x0 + m)) + 1, int(round(x1 - m)))))
            ys = slice(max(0, int(round(y0 + m))), min(H, max(int(round(y0 + m)) + 1, int(round(y1 - m)))))
            v = L[ys, xs].ravel()
            if v.size == 0:
                row.append('.')
                continue
            u, c = np.unique(v, return_counts=True)
            row.append(str(u[c.argmax()]))
        rows.append(''.join(row))
    return rows


def sample_cover(L, p, ox, oy, nx, ny, thr=0.4):
    """Cell colours for small details (dots, the Zs): the most common non-background label in the whole cell if it
    covers at least `thr` of it."""
    H, W = L.shape
    rows = []
    for j in range(ny):
        row = []
        for i in range(nx):
            xs = slice(max(0, int(round(ox + i * p))), min(W, int(round(ox + (i + 1) * p))))
            ys = slice(max(0, int(round(oy + j * p))), min(H, int(round(oy + (j + 1) * p))))
            v = L[ys, xs].ravel()
            v = v[v != '.'] if v.size else v
            if v.size == 0:
                row.append('.')
                continue
            u, c = np.unique(v, return_counts=True)
            area = max(1, (xs.stop - xs.start) * (ys.stop - ys.start))
            row.append(str(u[c.argmax()]) if c.max() / area >= thr else '.')
        rows.append(''.join(row))
    return rows


def refine(coarse, fine):
    """The coarse grid doubled, with the fine grid's small details added where the coarse one has background."""
    out = []
    for j, frow in enumerate(fine):
        crow = coarse[j // 2] if j // 2 < len(coarse) else '.' * (len(frow) // 2)
        out.append(''.join(crow[i // 2] if i // 2 < len(crow) and crow[i // 2] != '.' else c for i, c in enumerate(frow)))
    return out


def recon_error(L, p, ox, oy):
    H, W = L.shape
    ix = np.floor((np.arange(W) - ox) / p).astype(int)
    iy = np.floor((np.arange(H) - oy) / p).astype(int)
    cx = np.clip(np.round(ox + (ix + 0.5) * p).astype(int), 0, W - 1)
    cy = np.clip(np.round(oy + (iy + 0.5) * p).astype(int), 0, H - 1)
    return float((L != L[cy][:, cx]).mean())


def fit(Ls, pitches):
    """The pitch and phase with the least reconstruction error over some label images (non-background only)."""
    best = None
    for p in pitches:
        for ox in np.arange(0, p, 0.25):
            for oy in np.arange(0, p, 0.25):
                e = sum(recon_error(L, p, ox, oy) for L in Ls)
                if best is None or e < best[0]:
                    best = (e, p, ox, oy)
    return best


def ticks(durs):
    """Frame index shown at each 125ms tick of one loop (loop length = the GIF's own, rounded to the clock)."""
    total = sum(durs)
    n = max(1, round(total / TICK))
    starts = np.cumsum([0] + durs[:-1])
    seq = []
    for k in range(n):
        t = (k + 0.5) * total / n
        seq.append(int(np.searchsorted(starts, t, side='right') - 1))
    return seq


def pack(name, frames, seq, unit, note):
    """Dedupe frames; seq indexes the unique frames."""
    uniq, idx = [], []
    for fr in frames:
        if fr not in uniq:
            uniq.append(fr)
        idx.append(uniq.index(fr))
    used = sorted(set(PAL) & set(''.join(''.join(r) for r in uniq)))
    data = {'note': note, 'unit': unit, 'palette': {c: PAL[c] for c in used},
            'seq': [idx[i] for i in seq], 'frames': uniq}
    (ART / f'{name}.json').write_text(json.dumps(data, indent=0).replace('\n', '') + '\n', encoding='utf-8', newline='\n')
    print(f'{name}: {len(frames)} source frames, {len(uniq)} different, {len(seq)} ticks, '
          f'{len(uniq[0][0])}x{len(uniq[0])} cells of {unit}px', file=sys.stderr)


def trim(frames, keep_bottom=True):
    """Crop every frame of a look to the union of their non-empty cells."""
    H, W = len(frames[0]), len(frames[0][0])
    xs = [x for fr in frames for r in fr for x, c in enumerate(r) if c != '.']
    ys = [y for fr in frames for y, r in enumerate(fr) if r.strip('.')]
    x0, x1, y0, y1 = min(xs), max(xs) + 1, min(ys), max(ys) + 1
    return [[r[x0:x1] for r in fr[y0:y1]] for fr in frames]


def pad(frames, w, h):
    """Centre horizontally, sit on the bottom row."""
    out = []
    for fr in frames:
        fh, fw = len(fr), len(fr[0])
        lx = (w - fw) // 2
        rows = ['.' * w] * (h - fh) + ['.' * lx + r + '.' * (w - fw - lx) for r in fr]
        out.append(rows)
    return out


# ------------------------------------------------------------------ the mascot studio sheet: one look per mood
STUDIO_REFS = [((238, 233, 221), '.'), ((245, 242, 235), '.'), ((221, 119, 91), 'O'), ((0, 0, 0), 'E'),
               ((255, 253, 245), 'W'), ((217, 164, 65), 'Y'), ((58, 171, 124), 'G'), ((185, 66, 54), 'R')]
STUDIO_CELLS = [32, 220, 408, 596]            # left edge of each of the four cells; each 173 x 156 from y 284
STUDIO_PAGES = {0: ['idle', 'thinking', 'reading', 'writing'], 1: ['commands', 'greeting', 'asleep', 'error']}
STUDIO_PITCH = 3.66                           # half of the art's 7.32px pixel: the book, laptop text and Zs need it


def studio(path):
    fr = frames_of(path)
    # which page a frame shows: the first cell of page 1 is the idle crab with no white, page 2's is the laptop
    ref0 = frames_of(path)[0][0][455:470, 32:205]
    page_of = [0 if np.abs(a[455:470, 32:205] - ref0).mean() < 8 else 1 for a, _ in fr]
    looks = {}
    for page, names in STUDIO_PAGES.items():
        idx = [i for i, p in enumerate(page_of) if p == page]
        for k, name in enumerate(names):
            cx = STUDIO_CELLS[k]
            Ls = [nearest(fr[i][0][284:440, cx:cx + 173], STUDIO_REFS) for i in idx]
            e, p, ox, oy = fit(Ls[::max(1, len(Ls) // 6)], [STUDIO_PITCH])
            nx, ny = int((173 - ox) // p), int((156 - oy) // p)
            cells = [refine(sample(L, p, ox, oy, nx, ny), sample_cover(L, p / 2, ox, oy, 2 * nx, 2 * ny)) for L in Ls]
            looks[name] = (cells, ticks([fr[i][1] for i in idx]), e)
    return looks


# ------------------------------------------------------------------ the Devices panel: clouds look and pop-up hello
DEV_CLEAN = list(range(34, 48)) + list(range(0, 15))   # the panel at rest (the rest is the capture scrolling)
DEV_POSE = 32                                          # the ears-up pose, clean
DEV_BOX = (249, 54, 699, 232)                          # x0, y0, x1, y1: 40 of his pixels wide, crab in the middle
DEV_PITCH = (5.55, 5.70)                               # half of his 11.24px pixel: his shaded side is half a pixel
DEV_SKY = 9                                            # the frame whose two clouds are used (both whole)


def dev_labels(a):
    """O body, S his shaded side, '.' everything else (the panel, the clouds, his eyes: they are panel-dark)."""
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    crab = (r > 150) & (r - b > 70)
    return np.where(crab & (r < 203), 'S', np.where(crab, 'O', '.'))


def holes_to_eyes(rows):
    """Background cells the outside can't reach (4-connected) are his eyes: they are as dark as the panel."""
    h, w = len(rows), len(rows[0])
    seen = [[False] * w for _ in range(h)]
    stack = [(x, y) for y in range(h) for x in (0, w - 1)] + [(x, y) for x in range(w) for y in (0, h - 1)]
    while stack:
        x, y = stack.pop()
        if 0 <= x < w and 0 <= y < h and not seen[y][x] and rows[y][x] == '.':
            seen[y][x] = True
            stack += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
    return [''.join('E' if c == '.' and not seen[y][x] else c for x, c in enumerate(r)) for y, r in enumerate(rows)]


def cloud_mask(a):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = ((np.abs(r - g) < 10) & (np.abs(g - b) < 10) & (r > 45) & (r < 200)).astype(float)
    # the capture's texture is fine stripes: blur over 7 x 7 px so the cloud reads as one shape
    k = 7
    c = np.pad(m, ((k // 2 + 1, k // 2), (k // 2 + 1, k // 2))).cumsum(0).cumsum(1)
    box = c[k:, k:] - c[:-k, k:] - c[k:, :-k] + c[:-k, :-k]
    return box / (k * k) > 0.25


def devices(path):
    fr = frames_of(path)
    x0, y0, x1, y1 = DEV_BOX
    crop = lambda i: fr[i][0][y0:y1, x0:x1]
    e, p, ox, oy = fit([dev_labels(crop(40)), dev_labels(crop(6))], np.arange(DEV_PITCH[0], DEV_PITCH[1], 0.01))
    print(f'  devices grid: pitch {p:.2f}, phase {ox:.2f},{oy:.2f}, error {e / 2:.4f}', file=sys.stderr)
    nx, ny = int((x1 - x0 - ox) // p), int((y1 - y0 - oy) // p)
    crab_at = lambda i: holes_to_eyes(sample(dev_labels(crop(i)), p, ox, oy, nx, ny))
    # the sky: the two clouds of one frame, kept still (in the capture they drift and the clean frames jump), the
    # left one moved in next to him so both fit in the picture; dithered in a light/dark grey checker
    a = fr[DEV_SKY][0][y0:y1]
    gx0 = ox + x0 - p * np.ceil((ox + x0) / p)           # the same grid over the whole panel width
    # (on his whole-pixel grid, twice the cell, like the capture's blocky clouds; then back to cells)
    big = sample_cover(np.where(cloud_mask(a), 'L', '.'), 2 * p, gx0, oy, int((a.shape[1] - gx0) // (2 * p)), ny // 2 + 1, thr=0.5)
    full = [''.join(c * 2 for c in big[y // 2]) for y in range(ny)]
    cols = [any(r[i] != '.' for r in full) for i in range(len(full[0]))]
    runs, i = [], 0
    while i < len(cols):
        if cols[i]:
            j = i
            while j < len(cols) and cols[j]:
                j += 1
            runs.append((i, j))
            i = j
        else:
            i += 1
    runs = [r for r in runs if r[1] - r[0] > 6][:2]      # the two clouds (left, right)
    sky = [['.'] * nx for _ in range(ny)]
    places = [2, nx - (runs[1][1] - runs[1][0]) - 2]      # left cloud at the left edge, right one at the right
    for (c0, c1), at in zip(runs, places):
        for y in range(ny):
            for x in range(c0, c1):
                if full[y][x] != '.' and 0 <= at + x - c0 < nx:
                    sky[y][at + x - c0] = 'L' if (at + x - c0 + y) % 2 == 0 else 'D'
    clouds_frames = []
    for i in DEV_CLEAN:
        crab = crab_at(i)
        clouds_frames.append([''.join(c if c != '.' else k for c, k in zip(cr, sr)) for cr, sr in zip(crab, sky)])
    clouds_seq = ticks([fr[i][1] for i in DEV_CLEAN])
    # the pop-up: the ears-up pose rises from the bottom edge with the capture's own easing (his distance from
    # where he settles in frames 26-32: 91, 45, 25, 11, 2, 0 px = 16, 8, 4, 2, 0 cells), holds, then turns into
    # the walking crab (frames 34-41)
    # (in that frame the capture has scrolled 136px down: the same box lower, its grid phase fitted again)
    a = fr[DEV_POSE][0][y0 + 136:y1 + 136, x0:x1]
    _, _, pox, poy = fit([dev_labels(a)], [p])
    pose = trim([holes_to_eyes(sample(dev_labels(a), p, pox, poy, nx, ny))])[0]
    walk = trim([crab_at(i) for i in range(34, 42)])
    w = max(len(pose[0]), len(walk[0][0]))
    h = max(len(pose), len(walk[0]))
    pose_p = pad([pose], w, h)[0]
    rise = []
    for d in (h, 16, 8, 4, 2, 0, 0, 0, 0):
        rise.append(['.' * w] * d + pose_p[:h - d] if d < h else ['.' * w] * h)
    popup = rise + pad(walk, w, h)
    return (clouds_frames, clouds_seq), (popup, ticks([120] * len(popup)))


def main_devices():
    (cf, cs), (pf, ps) = devices(UPLOADS / 'e1f0641d-image.gif')
    pack('clouds', cf, cs, 4, 'Devices panel (e1f0641d, 120ms take): the crab turning under two dithered clouds, '
         'on his 5.62px half-pixel grid')
    pack('popup', pf, ps, 4, 'Devices panel (e1f0641d): the ears-up crab rising from the bottom edge, then turning')


# ------------------------------------------------------------------ the usage widget: the walk
WALK_BOX = (175, 78, 335, 126)    # the strip above the usage bar the crab walks along (no hearts, no bar)
WALK_PITCH = (2.45, 2.95)


def walk_labels(a):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    return np.where((r > 150) & (r - b > 70), 'O', '.')


def notches_to_eyes(rows):
    """His eyes here are panel-dark notches in his top edge: a background cell with body below it and body to its
    left and right in the same row is an eye."""
    out = [list(r) for r in rows]
    for y in range(len(rows) - 2, -1, -1):          # bottom up: a notch two cells deep is all eye
        r = rows[y]
        for x, c in enumerate(r):
            if c == '.' and out[y + 1][x] in 'OE' and 'O' in r[:x] and 'O' in r[x + 1:]:
                out[y][x] = 'E'
    return [''.join(r) for r in out]


def walk(path, first, last):
    fr = frames_of(path)
    x0, y0, x1, y1 = WALK_BOX
    Ls = [walk_labels(fr[i][0][y0:y1, x0:x1]) for i in range(first, last)]
    e, p, _, _ = fit(Ls[::12], np.arange(WALK_PITCH[0], WALK_PITCH[1], 0.01))
    print(f'  walk grid: pitch {p:.2f}, error {e / len(Ls[::12]):.4f}', file=sys.stderr)
    nx, ny = int((x1 - x0) // p) - 1, int((y1 - y0) // p)
    out = []
    for L in Ls:
        _, _, ox, oy = fit([L], [p])             # he travels: the phase is fitted on every frame
        rows = notches_to_eyes(sample_cover(L, p, ox, oy, nx, ny, thr=0.5))
        # in place: line every frame up on the left end of his top row (his back, which the legs don't move)
        top = next(r for r in rows if 'O' in r)
        sx = top.index('O')
        lead = 6                                 # his arms stick out left of his back: keep room for them
        out.append([('.' * max(0, lead - sx) + r[max(0, sx - lead):] + '.' * nx)[:nx] for r in rows])
    return out, ticks([fr[i][1] for i in range(first, last)])


def main_walk():
    frames, seq = walk(UPLOADS / '21aa0574-image.gif', 48, 119)
    pack('walk', pad(trim(frames), len(trim(frames)[0][0]), len(trim(frames)[0])), seq, 6,
         'usage widget (21aa0574): the walk, frames 48-118, in place (his travel taken out), on his 2.7px grid')


def main_studio():
    looks = studio(UPLOADS / '32889d3c-image.gif')
    trimmed = {k: trim(v[0]) for k, v in looks.items()}
    w = max(len(f[0][0]) for f in trimmed.values())
    h = max(len(f[0]) for f in trimmed.values())
    for k, (cells, seq, e) in looks.items():
        print(f'  {k}: grid error {e / max(1, len(cells)):.4f}', file=sys.stderr)
        pack(f'mood_{k}', pad(trimmed[k], w, h), seq, 2, f'mascot studio sheet (32889d3c), cell "{k}", on a 3.66px grid, small details on 1.83px')


if __name__ == '__main__':
    ART.mkdir(exist_ok=True)
    which = sys.argv[2:] or ['studio', 'devices', 'walk']
    if 'studio' in which:
        main_studio()
    if 'devices' in which:
        main_devices()
    if 'walk' in which:
        main_walk()
