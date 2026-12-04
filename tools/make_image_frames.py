"""Render the crab's image-mode looks as PNG frames and write hooks/image_frames.ts (0.28.0).

Looks (all drawn so the crab is one size: about 96 image pixels across, his art pixel at 8 image pixels):
    laptop       the app crab at his laptop: hooks/appcrab_frames.ts (17 x 12, 8px a pixel)
    soccer_turn  keepy-uppy with the 3D turn: tools/rig/crab_soccer.py draw(t), 36 frames over 3s (2px a rig pixel:
                 the rig draws at 4x his pixel)
    clouds, popup, walk, mood_*   text art in tools/art/*.json, cut from the owner's GIFs by tools/extract_image_art.py

Every art pixel becomes a unit x unit block (nearest neighbour), on a transparent background, as a palette PNG.
Each look's picture is padded (centred, feet on the bottom) to whole terminal cells at 10 x 20 image pixels a cell,
and to at least MIN_ROWS rows, so the box keeps his shape and the band height barely moves between looks.
IMAGE_FRAMES[look] holds each different PNG once; IMAGE_SEQ[look][k] is the one shown at the k-th 125ms tick of
the look's loop; IMAGE_BOX[look] is the box in cells.

Run (from the repo root):  <python with Pillow + numpy> tools/make_image_frames.py
"""
import base64
import io
import json
import math
import re
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
HOOKS = ROOT / 'hooks'
ART = ROOT / 'tools' / 'art'
CELL_W, CELL_H = 10, 20
MIN_ROWS = 6
TICK = 125
MOODS = ['idle', 'thinking', 'reading', 'writing', 'commands', 'greeting', 'asleep', 'error']


def rgb(hexc: str):
    return tuple(int(hexc[i:i + 2], 16) for i in (1, 3, 5))


def parse_ts(path: Path, name: str):
    src = path.read_text(encoding='utf-8')
    m = re.search(rf'export const {name}(?:: [^=]+)? = (.*?)\n(?:export|$)', src + '\nexport', re.S)
    body = m.group(1).strip()
    body = re.sub(r',\s*\]', ']', body.replace("'", '"'))
    body = re.sub(r'([{,]\s*)(\w+):', r'\1"\2":', body)
    return json.loads(body)


def laptop():
    frames = parse_ts(HOOKS / 'appcrab_frames.ts', 'APP_FRAMES')
    palette = parse_ts(HOOKS / 'appcrab_frames.ts', 'APP_PALETTE')
    seq = parse_ts(HOOKS / 'appcrab_frames.ts', 'APP_SEQ')
    ticks = parse_ts(HOOKS / 'appcrab_frames.ts', 'APP_TICKS')
    order = [f for f, t in zip(seq, ticks) for _ in range(t)]
    return frames, palette, order, 8


def soccer_turn():
    sys.path.insert(0, str(ROOT / 'tools' / 'rig'))
    import crab_soccer as S       # read only: the rig draws the frames
    from crab_rig import PALETTE
    n, loop_ms = 36, 3000
    ticks = loop_ms // TICK
    shown = [math.floor(k * TICK * n / loop_ms) for k in range(ticks)]
    raw = {i: S.draw(i / n) for i in sorted(set(shown))}
    # colour 0 is transparent; 3 (eyes, the ball's patches) is opaque black in a picture
    pal = {'1': '#%02x%02x%02x' % PALETTE[1], '2': '#%02x%02x%02x' % PALETTE[2], '3': '#000000',
           '4': '#%02x%02x%02x' % PALETTE[4]}
    ys, xs = [], []
    for cv in raw.values():
        yy, xx = (cv > 0).nonzero()
        ys += [yy.min(), yy.max()]
        xs += [xx.min(), xx.max()]
    y0, y1, x0, x1 = min(ys), max(ys) + 1, min(xs), max(xs) + 1
    frames, index = [], {}
    for i, cv in raw.items():
        index[i] = len(frames)
        frames.append([''.join('.' if v == 0 else str(v) for v in row[x0:x1]) for row in cv[y0:y1]])
    return frames, pal, [index[i] for i in shown], 2


def from_art(name):
    d = json.loads((ART / f'{name}.json').read_text(encoding='utf-8'))
    return d['frames'], d['palette'], d['seq'], d['unit']


def png_of(frame, palette, unit, size):
    h, w = len(frame), len(frame[0])
    W, H = size
    keys = sorted(palette)
    img = Image.new('P', (W, H), 0)
    flat = [0, 0, 0] + [c for k in keys for c in rgb(palette[k])]
    img.putpalette(flat + [0] * (768 - len(flat)))
    ox, oy = (W - w * unit) // 2, H - h * unit
    px = img.load()
    for y, row in enumerate(frame):
        for x, ch in enumerate(row):
            if ch == '.':
                continue
            v = keys.index(ch) + 1
            for dy in range(unit):
                for dx in range(unit):
                    px[ox + x * unit + dx, oy + y * unit + dy] = v
    buf = io.BytesIO()
    img.save(buf, format='PNG', optimize=True, transparency=0)
    return base64.b64encode(buf.getvalue()).decode('ascii')


def main() -> None:
    looks = {'laptop': laptop(), 'soccer_turn': soccer_turn()}
    for name in ['clouds', 'walk', 'popup']:
        looks[name] = from_art(name)
    for m in MOODS:
        looks[f'mood_{m}'] = from_art(f'mood_{m}')
    frames_out, seq_out, box_out, size_out = {}, {}, {}, {}
    total = 0
    for look, (frames, palette, seq, unit) in looks.items():
        w, h = len(frames[0][0]) * unit, len(frames[0]) * unit
        cols, rows = math.ceil(w / CELL_W), max(MIN_ROWS, math.ceil(h / CELL_H))
        size = (cols * CELL_W, rows * CELL_H)
        pngs = [png_of(fr, palette, unit, size) for fr in frames]
        uniq, idx = [], []
        for p in pngs:
            if p not in uniq:
                uniq.append(p)
            idx.append(uniq.index(p))
        used = sorted(set(idx[i] for i in seq))         # frames the loop never shows are dropped
        frames_out[look] = [uniq[i] for i in used]
        seq_out[look] = [used.index(idx[i]) for i in seq]
        box_out[look] = {'columns': cols, 'rows': rows}
        size_out[look] = [w, h]
        kb = sum(len(b) for b in frames_out[look]) * 3 / 4 / 1024
        total += sum(len(b) for b in frames_out[look])
        print(f'{look}: {len(frames_out[look])} frames, {len(seq)} ticks ({len(seq) * TICK / 1000:.1f}s), '
              f'art {w}x{h} px in {size[0]}x{size[1]} = {cols}x{rows} cells, {kb:.1f} KiB', file=sys.stderr)
    out = [
        '// GENERATED by tools/make_image_frames.py; do not edit by hand. Sources: hooks/appcrab_frames.ts (laptop),',
        '// tools/rig/crab_soccer.py (soccer_turn) and tools/art/*.json (cut from the owner\'s GIFs by',
        '// tools/extract_image_art.py). Each look\'s PNGs (base64, transparent, nearest neighbour) once each in',
        '// IMAGE_FRAMES[look]; IMAGE_SEQ[look][k] is the one shown at the k-th 125ms tick of its loop; IMAGE_BOX[look]',
        f'// its box in terminal cells ({CELL_W} x {CELL_H} image pixels a cell, so his shape keeps); IMAGE_ART[look] the',
        '// picture\'s own size before padding.',
        f'export const IMAGE_BOX: Record<string, {{ columns: number; rows: number }}> = {json.dumps(box_out)}',
        f'export const IMAGE_ART: Record<string, [number, number]> = {json.dumps(size_out)}',
        f'export const IMAGE_SEQ: Record<string, number[]> = {json.dumps(seq_out, separators=(",", ":"))}',
        'export const IMAGE_FRAMES: Record<string, string[]> = {',
    ]
    for look, uniq in frames_out.items():
        out.append(f'  {look}: [')
        out.extend(f"    '{b}'," for b in uniq)
        out.append('  ],')
    out.append('}')
    (HOOKS / 'image_frames.ts').write_text('\n'.join(out) + '\n', encoding='utf-8', newline='\n')
    print(f'wrote hooks/image_frames.ts ({total // 1024} KiB of base64)', file=sys.stderr)


if __name__ == '__main__':
    main()
