// Where each role sits on the career track, and what date the counter shows there. Pure, so it can be tested.
// Roles come from the Career list in index.html: { from: '2023-07', to: '2026-03' | 'now', size }.
const month = (s, now) => s === 'now' ? now : s.includes('-') ? +s.slice(0, 4) * 12 + +s.slice(5) - 1 : +s * 12

export function layout(roles, today = new Date()) {
  const now = today.getFullYear() * 12 + today.getMonth()
  let at = 0
  return roles.map(r => {
    const start = at
    at += r.size
    return { start, end: at, from: month(r.from, now), to: month(r.to, now), yearsOnly: !r.from.includes('-') }
  })
}

export const roleAt = (track, s) => Math.max(0, track.findLastIndex(r => s >= r.start))

// Months since year 0 at distance s. Roles given in years only move a year at a time.
export function dateAt(track, s) {
  const r = track[roleAt(track, s)], f = Math.min(1, Math.max(0, (s - r.start) / (r.end - r.start)))
  const steps = r.yearsOnly ? (r.to - r.from) / 12 : r.to - r.from + 1
  return r.from + Math.min(steps - 1, Math.floor(f * steps)) * (r.yearsOnly ? 12 : 1)
}
