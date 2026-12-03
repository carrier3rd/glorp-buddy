"""Placement check for the GlorpTiles variants: each variant prints full, top, bottom, left and right test glyphs,
white on red, after a built-in full block reference. Red showing where white should be = a placement error."""
import sys, time
sys.stdout.reconfigure(encoding="utf-8")
E = "["
W, R = E + "38;2;255;255;255m", E + "48;2;200;0;0m"
sys.stdout.write("]0;GLORPCALIB" + E + "2J" + E + "H")
print("ref   " + W + R + "█" * 4 + E + "0m")
for v in range(4):
    line = f"v{v}    "
    for i in range(5):
        line += W + R + chr(0xEE00 + 16 * v + i) * 2 + E + "0m "
    print(line)
sys.stdout.flush()
time.sleep(float(sys.argv[1]) if len(sys.argv) > 1 else 6)
