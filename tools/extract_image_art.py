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

Run (from the repo root):  <python with Pillow + numpy> -I tools/extract_image_art.py [UPLOADS_DIR]
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageSequence

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / 'tools' / 'art'
UPLOADS = Path(sys.argv[1]) if len(sys.argv) > 1 else Path('C:/Users/carri/.claude/uploads/34ba9e1f-887c-4b22-b654-6af82ff81fa4')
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
    main_studio()
