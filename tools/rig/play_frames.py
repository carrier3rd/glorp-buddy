"""Plays frames.json from crab_rig.py in the terminal, all sizes side by side. Needs Windows Terminal with the
GlorpTiles2 font in its font list. Ctrl+C stops."""
import json, sys, time
sys.stdout.reconfigure(encoding="utf-8")
d = json.load(open(sys.argv[1], encoding="utf-8"))
pal = {int(k): v for k, v in d["palette"].items()}
anims = list(d["anims"].items())
H = max(len(f[0]) for _, f in anims)
E = "\x1b["
def cell(cp, fg, bg):
    s = ""
    s += E + "48;2;{};{};{}m".format(*pal[bg]) + E + "38;2;{};{};{}m".format(*pal[fg])
    return s + chr(cp) + E + "0m"
print("sizes, left to right: " + "   ".join(k + "x" for k, _ in anims) + "   (Ctrl+C to stop)\n")
print("\n" * H, end="")
sys.stdout.write(E + "?25l")
try:
    n = len(anims[0][1]); i = 0; end = time.time() + float(sys.argv[2] if len(sys.argv) > 2 else 20)
    while time.time() < end:
        out = E + f"{H}A\r"
        for r in range(H):
            line = "  "
            for _, frames in anims:
                rows = frames[i % n]
                pad = H - len(rows)
                line += (" " * len(rows[0]) if r < pad else "".join(cell(*c) for c in rows[r - pad])) + "    "
            out += line + "\n"
        sys.stdout.write(out + E + "?2026l"); sys.stdout.flush()
        i += 1; time.sleep(d["tick_ms"] / 1000)
except KeyboardInterrupt:
    pass
sys.stdout.write(E + "?25h\n")
