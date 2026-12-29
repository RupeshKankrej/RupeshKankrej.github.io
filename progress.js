// Scroll position to flight position. Stop i is held for a short drift (i ± HOLD)
// while its section is pinned; the flight to the next stop happens in between.
export const HOLD = 0.12

// sections: [{ top, height }] in document order
export function progressAt(y, view, sections) {
  const last = sections.length - 1
  const marks = sections.flatMap(({ top, height }, i) => [
    [top, i === 0 ? 0 : i - HOLD],
    [top + height - view, i === last ? last : i + HOLD],
  ])
  if (y <= marks[0][0]) return 0
  for (let m = 1; m < marks.length; m++) {
    const [y0, p0] = marks[m - 1], [y1, p1] = marks[m]
    if (y <= y1) return p0 + (p1 - p0) * (y - y0) / (y1 - y0)
  }
  return last
}
