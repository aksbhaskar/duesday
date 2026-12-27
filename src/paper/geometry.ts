export const WIDTH = 380
export const HEIGHT = 340

export function smooth(start: number, end: number, t: number) {
  const x = Math.min(1, Math.max(0, (t - start) / (end - start)))
  return x * x * (3 - 2 * x)
}

// Monotone cubic Hermite interpolation. Use the harmonic mean of adjacent
// slopes and a flat tangent at extrema so the paper never overshoots a pose.
export function sample(t: number, poses: readonly (readonly number[])[]) {
  let i = 0
  while (i < poses.length - 2 && t > poses[i + 1][0]) i++
  const a = poses[i]
  const b = poses[i + 1]
  const duration = b[0] - a[0]
  const u = (t - a[0]) / duration
  const weight = u * u * (3 - 2 * u)

  function slope(index: number, k: number) {
    const prev = poses[index - 1]
    const next = poses[index + 1]
    const here = poses[index]
    if (!prev || !next) return 0
    const left = (here[k] - prev[k]) / (here[0] - prev[0])
    const right = (next[k] - here[k]) / (next[0] - here[0])
    return left * right <= 0 ? 0 : (2 * left * right) / (left + right)
  }

  return a.slice(1).map((from, j) => {
    const k = j + 1
    const tangent = (1 - u) * slope(i, k) - u * slope(i + 1, k)
    return from + weight * (b[k] - from) + duration * u * (1 - u) * tangent
  })
}

// Time is measured in sixtieths of a second for the original 783 ms gesture.
// The fold is the apparent bottom of the sheet. Past vertical, the free edge
// travels faster than the fold, climbs above the rings, then falls behind them.
// Columns are time, left and right fold heights, then left and right edge heights.
const poses = [
  [0, 340, 340, 340, 340],
  [2, 340, 327.5, 340, 327.5],
  [4, 328.5, 297.5, 328.5, 297.5],
  [6, 300.5, 261.5, 300.5, 261.5],
  [8, 266.5, 229.5, 265, 223],
  [10, 233, 203, 227.5, 184.5],
  [13, 192, 168, 169, 128],
  [17, 147.5, 128.5, 90, 55],
  [22, 102, 88, -8, -36],
  [26, 71, 57, -84.5, -107.5],
  [29, 49.5, 34.5, -134.5, -153.5],
  [31, 36, 20, -156, -172],
  [32, 29, 13, -157.5, -172.5],
  [34, 11, 1, -153, -167],
  [36, 0, 0, -141.5, -152.5],
  [38, 0, 0, -120, -122],
  [41, 0, 0, -72, -70],
  [44, 0, 0, -21.5, -20.5],
  [47, 0, 0, 0, 0],
]

export function poseAt(progress: number) {
  const time = 47 * Math.min(1, Math.max(0, progress || 0))
  const [left, right, upperLeft, upperRight] = sample(time, poses)
  const fold = (left + right) / 2
  const rise = left - right
  // Until the page starts to double back the free edge is the silhouette.
  const edge = time <= 6 ? fold : (upperLeft + upperRight) / 2
  const tilt = time <= 6 ? rise : upperLeft - upperRight
  return { time, fold, rise, edge, tilt }
}

export type Pose = ReturnType<typeof poseAt>

// Each vertical rail is parameterized by distance s along the paper. The
// projected tangent k(1 − (s/m)^(p−1)) falls to zero at the silhouette m.
// Solving for m from the pose avoids a simulation or readback on every drag.
export function rail({ time, fold, rise }: Pose, side: 0 | 1) {
  // The right corner starts lifting first. Its bend travels up the page
  // before the body of the sheet has built up a noticeable tilt.
  const p = 2.5 + 10 / (1 + (time / 4) ** (4 / 3)) - 1.2 * side
  const k = 1 - 0.09 * smooth(4, 29, time - 6 * side)
  const peak = Math.max(0, Math.min(HEIGHT * k, fold + (0.5 - side) * rise))
  const threshold = k * (1 - 1 / p)
  const m = Math.min(HEIGHT, peak / threshold)
  const compression = k * m - peak

  return (distance: number) => {
    const s = Math.min(distance, m)
    const y = m > 0 ? k * s - compression * (s / m) ** p : 0
    // Approximate depth from the foreshortening of the curved rail, then
    // project out from the center. A diagonal turn drifts very slightly left.
    const z = Math.sqrt(Math.max(0, s * s - y * y)) * ((2 * Math.sqrt(p)) / (1 + p))
    const x = side * WIDTH + ((side - 0.5) * WIDTH * z) / 3400 - (s - y) * 0.074
    return { x, y }
  }
}
