// The sextant and half-block encoders every buddy's art goes through (moved out of register.tsx in 0.16.0 so the
// Holmes art, its tests and the preview script share them).

export type Cell = { ch: string; color?: string; bg?: string }

// ------------------------------------------------------------------ sextants
// A sextant character (U+1FB00-1FB3B) splits a cell into 2x3 near-square pixels: three times the half-blocks' detail
// in the same space. A cell still shows only two colours (foreground and background), so each 2x3 block keeps the two
// colours that lose the least, and every pixel takes the nearer of them. Sprites drawn for sextants line their
// features up with the 2x3 blocks so nothing is lost.
export const rgbOf = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
export const dist2 = (a: string | undefined, b: string | undefined) => {
  if (a === b) return 0
  if (a === undefined || b === undefined) return 3 * 160 * 160 // keep the transparent edge unless colour clearly wins
  const [p, q] = [rgbOf(a), rgbOf(b)]
  return (p[0]! - q[0]!) ** 2 + (p[1]! - q[1]!) ** 2 + (p[2]! - q[2]!) ** 2
}
export const lum = (hex: string) => {
  const [r, g, b] = rgbOf(hex)
  return 0.3 * r! + 0.59 * g! + 0.11 * b!
}
export const sextantChar = (bits: number) =>
  bits === 0 ? ' '
  : bits === 63 ? '█'
  : bits === 21 ? '▌'
  : bits === 42 ? '▐'
  : String.fromCodePoint(0x1fb00 + bits - 1 - (bits > 21 ? 1 : 0) - (bits > 42 ? 1 : 0))

export const toSextants = (W: number, H: number, at: (x: number, y: number) => string | undefined): Cell[][] => {
  const rows: Cell[][] = []
  for (let y = 0; y < H; y += 3) {
    const cells: Cell[] = []
    for (let x = 0; x < W; x += 2) {
      // pixel k of the block is column k % 2, row k / 2; bit k marks the sextant
      const px = [0, 1, 2, 3, 4, 5].map(k => at(x + (k % 2), y + (k >> 1)))
      const kinds = [...new Set(px)]
      let pair: (string | undefined)[] = kinds
      if (kinds.length > 2) {
        // losing a thin dark detail (an eye, a line of outline or smile: dark and only 1-2 pixels here) costs more
        // than losing the same amount of skin, so those survive where three colours meet
        const weight = (c: string | undefined) =>
          c !== undefined && lum(c) < 70 && px.filter(p => p === c).length <= 2 ? 2.5 : 1
        let best = Infinity
        for (let i = 0; i < kinds.length; i++)
          for (let j = i + 1; j < kinds.length; j++) {
            const e = px.reduce((s, c) => s + weight(c) * Math.min(dist2(c, kinds[i]), dist2(c, kinds[j])), 0)
            if (e < best) [best, pair] = [e, [kinds[i], kinds[j]]]
          }
      }
      // the foreground is a real colour; the background is the other colour, or nothing
      const fg = pair.find(c => c !== undefined)
      const bg = pair.find(c => c !== fg)
      let bits = 0
      px.forEach((c, k) => {
        if (fg !== undefined && dist2(c, fg) <= dist2(c, bg)) bits |= 1 << k
      })
      const cell: Cell = fg === undefined ? { ch: ' ' } : { ch: sextantChar(bits), color: fg, bg }
      const last = cells[cells.length - 1]
      if (last && last.color === cell.color && last.bg === cell.bg) last.ch += cell.ch
      else cells.push(cell)
    }
    rows.push(cells)
  }
  return rows
}

// ------------------------------------------------------------------ half blocks
// The desktop, editor and mobile apps draw text in their own fonts, and most of those (Windows' above all) have no
// sextants, so the art turned into tofu boxes there (an SVG instead drew nothing in the band). On those surfaces the
// same cells are turned back into their 2x3 pixels and redrawn with the upper half block (U+2580), which every font
// has: a character shows the pixel above in its colour and the one below in its background, so the art comes out
// twice as wide and half again as tall, in the same colours.
export const bitsOf = (ch: string) => {
  if (ch === ' ') return 0
  if (ch === '█') return 63
  if (ch === '▌') return 21
  if (ch === '▐') return 42
  const n = (ch.codePointAt(0) ?? 0) - 0x1fb00 + 1
  return n + (n >= 21 ? 1 : 0) + (n >= 41 ? 1 : 0)
}
export const toHalfBlocks = (art: Cell[][]): Cell[][] => {
  // the pixels, one row of colours (or nothing) per pixel row
  const px: (string | undefined)[][] = []
  for (const cells of art) {
    const chars = cells.flatMap(c => [...c.ch].map(ch => ({ bits: bitsOf(ch), color: c.color, bg: c.bg })))
    for (let py = 0; py < 3; py++)
      px.push(chars.flatMap(c => [0, 1].map(dx => ((c.bits >> (py * 2 + dx)) & 1 ? c.color : c.bg))))
  }
  return halfFromPx(px)
}
// pixels drawn with the upper half block: a character shows the pixel above in its colour and the one below in its bg
const halfFromPx = (px: (string | undefined)[][]): Cell[][] => {
  const width = Math.max(0, ...px.map(r => r.length))
  const rows: Cell[][] = []
  for (let y = 0; y < px.length; y += 2) {
    const cells: Cell[] = []
    for (let x = 0; x < width; x++) {
      const top = px[y]?.[x]
      const bottom = px[y + 1]?.[x]
      const cell: Cell =
        top === undefined && bottom === undefined ? { ch: ' ' }
        : top === undefined ? { ch: '▄', color: bottom }
        : { ch: top === bottom ? '█' : '▀', color: top, bg: top === bottom ? undefined : bottom }
      const last = cells[cells.length - 1]
      if (last && last.color === cell.color && last.bg === cell.bg) last.ch += cell.ch
      else cells.push(cell)
    }
    rows.push(cells)
  }
  return rows
}

// ------------------------------------------------------------------ one colour (0.31.0)
// For terminals that show no colour (NO_COLOR, TERM=dumb) or a person who picks it: every buddy in the terminal's
// own text colour, so it reads on a black or a white background. A coloured cell drawn without its colours would
// lose its background pixels and garble the art, so the cells are turned back into pixels and redrawn with one bit a
// pixel: drawn or not. A pixel is drawn where the art has colour, except small dark details inside the drawing (eyes,
// mouths, ink lines), which become cut-outs so a face still reads; big dark areas (a noir hat, a dark body) stay.

type Px = (string | undefined)[][]
// the art's pixels: 2x3 a character for sextant art, 1x2 a character for half-block art
export const pixelsOf = (art: Cell[][], layout: 'sextant' | 'half'): Px => {
  const px: Px = []
  for (const cells of art) {
    const chars = cells.flatMap(c => [...c.ch].map(ch => ({ ch, color: c.color, bg: c.bg })))
    if (layout === 'sextant') {
      const bits = chars.map(c => bitsOf(c.ch))
      for (let py = 0; py < 3; py++)
        px.push(chars.flatMap((c, i) => [0, 1].map(dx => ((bits[i]! >> (py * 2 + dx)) & 1 ? c.color : c.bg))))
    } else {
      const half = (c: { ch: string; color?: string; bg?: string }): [string | undefined, string | undefined] =>
        c.ch === '█' ? [c.color, c.color]
        : c.ch === '▀' ? [c.color, c.bg]
        : c.ch === '▄' ? [c.bg, c.color]
        : [c.bg, c.bg]
      px.push(chars.map(c => half(c)[0]), chars.map(c => half(c)[1]))
    }
  }
  return px
}

// which pixels are drawn in one colour
export const monoMask = (px: Px): boolean[][] => {
  const H = px.length
  const W = Math.max(0, ...px.map(r => r.length))
  const at = (x: number, y: number) => (x < 0 || y < 0 || y >= H || x >= W ? undefined : px[y]![x])
  const on = px.map(r => Array.from({ length: W }, (_, x) => r[x] !== undefined))
  const total = on.flat().filter(Boolean).length
  const cap = Math.max(12, Math.round(total * 0.08))
  const seen = px.map(() => new Array<boolean>(W).fill(false))
  const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const c = at(x, y)
      if (c === undefined || seen[y]![x]) continue
      // one patch of the same colour, and the coloured pixels round it
      const patch: [number, number][] = []
      const stack: [number, number][] = [[x, y]]
      seen[y]![x] = true
      const around: string[] = []
      let touchesOutside = false
      while (stack.length) {
        const [px0, py0] = stack.pop()!
        patch.push([px0, py0])
        for (const [dx, dy] of N4) {
          const nx = px0 + dx
          const ny = py0 + dy
          const n = at(nx, ny)
          if (n === undefined) touchesOutside = true
          else if (n === c) {
            if (!seen[ny]![nx]) {
              seen[ny]![nx] = true
              stack.push([nx, ny])
            }
          } else around.push(n)
        }
      }
      if (patch.length > cap || touchesOutside || around.length === 0) continue
      const aroundLum = around.reduce((s, n) => s + lum(n), 0) / around.length
      // a small patch clearly darker than what surrounds it: a detail, cut out
      if (lum(c) < aroundLum - 45) for (const [px0, py0] of patch) on[py0]![px0] = false
    }
  return on
}

// one-colour cells (no colour, no background: the terminal's text colour) in sextants or half blocks
export const toMono = (art: Cell[][], from: 'sextant' | 'half', to: 'sextant' | 'half'): Cell[][] => {
  const mask = monoMask(pixelsOf(art, from))
  const H = mask.length
  const W = Math.max(0, ...mask.map(r => r.length))
  const isOn = (x: number, y: number) => mask[y]?.[x] === true
  const rows: Cell[][] = []
  const push = (cells: Cell[], ch: string) => {
    const last = cells[cells.length - 1]
    if (last) last.ch += ch
    else cells.push({ ch })
  }
  if (to === 'sextant') {
    for (let y = 0; y < H; y += 3) {
      const cells: Cell[] = []
      for (let x = 0; x < W; x += 2) {
        let bits = 0
        for (let k = 0; k < 6; k++) if (isOn(x + (k % 2), y + (k >> 1))) bits |= 1 << k
        push(cells, sextantChar(bits))
      }
      rows.push(cells)
    }
  } else {
    for (let y = 0; y < H; y += 2) {
      const cells: Cell[] = []
      for (let x = 0; x < W; x++) {
        const t = isOn(x, y)
        const b = isOn(x, y + 1)
        push(cells, t && b ? '█' : t ? '▀' : b ? '▄' : ' ')
      }
      rows.push(cells)
    }
  }
  return rows
}

// ------------------------------------------------------------------ compact (0.32.0)
// Half-block art (the crabs) redrawn in sextants for a band too short for it (Claude Code full screen in a short
// terminal caps the band at half the rows, so the 11-row soccer crab was cut off). Sextant pixels are a third taller
// than wide, so every third column is drawn twice: same proportions, every pixel kept, two thirds of the rows
// (33x11 characters -> 22x8). Coarser shading: a character still holds two colours.
export const toCompact = (art: Cell[][]): Cell[][] => {
  const px = pixelsOf(art, 'half')
  const H = px.length
  const W = Math.max(0, ...px.map(r => r.length))
  const W2 = Math.ceil((W * 4) / 3)
  return toSextants(W2, H, (x, y) => px[y]?.[Math.floor((x * 3) / 4)])
}

// ------------------------------------------------------------------ bigger (0.33.0)
// The terminal buddy's pane is often much bigger than the art, so the small buddies looked lost in it. Every pixel
// becomes k x k, drawn in the same layout. In sextants at k = 2 or 3 a character still holds at most two colours, so
// nothing is lost.
export const toScaled = (art: Cell[][], layout: 'sextant' | 'half', k: number): Cell[][] => {
  if (k <= 1) return art
  const px = pixelsOf(art, layout)
  const W = Math.max(0, ...px.map(r => r.length))
  const big = Array.from({ length: px.length * k }, (_, y) => Array.from({ length: W * k }, (_, x) => px[Math.floor(y / k)]![Math.floor(x / k)]))
  return layout === 'sextant' ? toSextants(W * k, big.length, (x, y) => big[y]?.[x]) : halfFromPx(big)
}
