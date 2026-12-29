// How far the water stands above the lowest point of a w by h tank rolled by angle, when it fills the
// given share of it. Turning a tank must not change how much water is in it.
export function depthOf(share, angle, w, h) {
  const a = Math.abs(h * Math.cos(angle)), b = Math.abs(w * Math.sin(angle)), m = Math.min(a, b), M = Math.max(a, b)
  if (share < m / (2 * M)) return Math.sqrt(2 * m * M * share)             // a wedge in the corner
  if (share <= 1 - m / (2 * M)) return share * M + m / 2
  return m + M - Math.sqrt(2 * m * M * (1 - share))
}
