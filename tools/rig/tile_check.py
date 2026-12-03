"""Tile checker: how the terminal will draw each frame vs the source art, pixel by pixel (Dec 3 2026: so problems
like ball holes and colour bleed are caught by numbers, not by looking at screenshots).

check(frames_src, frames_tiles, shapes) -> per-frame count of wrong pixels, by kind, and a sheet image that shows,
for each frame with errors, source | terminal | errors (magenta = wrong pixel), zoomed.
Colour 3 (eyes, ball patches) and 0 (empty) are the same black on screen, so they count as equal.
"""
import numpy as np
from PIL import Image
import crab_rig as R

KIND = {1: "body", 2: "shade", 4: "ball white", 0: "background"}


def as_drawn(rows, shapes):
    H, W = len(rows) * R.TH, len(rows[0]) * R.TW
    out = np.zeros((H, W), np.uint8)
    for r, row in enumerate(rows):
        for c, (cp, fg, bg) in enumerate(row):
            bits = shapes[cp - R.BASE] if cp >= R.BASE else np.zeros((R.TH, R.TW), bool)
            out[r * R.TH:(r + 1) * R.TH, c * R.TW:(c + 1) * R.TW] = np.where(bits, fg, bg)
    return out


def check(src_frames, tile_frames, shapes, sheet_path=None, zoom=6):
    report, panels = [], []
    for i, (src, rows) in enumerate(zip(src_frames, tile_frames)):
        got = as_drawn(rows, shapes)
        a = np.where(src == 3, 0, src); b = np.where(got == 3, 0, got)
        wrong = a != b
        kinds = {}
        for k, name in KIND.items():
            n = int((wrong & (a == k)).sum())
            if n:
                kinds[f"{name} lost"] = n
        report.append({"frame": i, "wrong": int(wrong.sum()), **kinds})
        if wrong.any() and sheet_path:
            def rgb(x):
                im = np.zeros(x.shape + (3,), np.uint8)
                for k in R.PALETTE:
                    im[x == k] = R.rgb(k)
                return im
            err = rgb(b).copy(); err[wrong] = (255, 0, 255)
            panels.append(np.concatenate([rgb(a), np.full((a.shape[0], 2, 3), 80, np.uint8), rgb(b),
                                          np.full((a.shape[0], 2, 3), 80, np.uint8), err], 1))
    if sheet_path and panels:
        w = max(p.shape[1] for p in panels)
        panels = [np.pad(p, ((0, 3), (0, w - p.shape[1]), (0, 0)), constant_values=80) for p in panels[:12]]
        sheet = np.concatenate(panels, 0)
        Image.fromarray(sheet).resize((sheet.shape[1] * zoom, sheet.shape[0] * zoom), Image.NEAREST).save(sheet_path)
    return report
