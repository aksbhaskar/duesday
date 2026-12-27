import { HEIGHT, WIDTH, poseAt, rail, sample, smooth, type Pose } from './geometry'
export { drawRings } from '../art/rings'

/** Duration in milliseconds of a complete page turn. */
export const turnDuration = (47 / 60) * 1000

type Context = CanvasRenderingContext2D
const radius = 22
const paddingX = 26
const paddingY = 220

function fillPaper(ctx: Context, path: Path2D, fill: string | CanvasGradient, shade: number) {
  // A few concentric strokes approximate a Gaussian falloff without blurring
  // the full sheet on every frame. The center will be covered by the paper.
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#101018'
  ctx.globalAlpha *= shade / 14
  for (const width of [1, 3, 5, 8, 11, 15, 21]) {
    ctx.lineWidth = width
    ctx.stroke(path)
  }
  ctx.restore()
  ctx.fillStyle = fill
  ctx.fill(path)
}

// The sheet throws a broad soft shadow on the stack as it lifts. Its length
// collapses again as the fold approaches the binding.
function castShadow(ctx: Context, { time, rise, fold }: Pose) {
  const strength = smooth(0, 3, time) * (1 - smooth(31, 36, time))
  if (strength <= 0) return
  const length = 12 + 72 * smooth(0, 8, time) * (1 - smooth(22, 35, time))
  ctx.save()
  const sheet = new Path2D()
  sheet.roundRect(0, 0, WIDTH, HEIGHT, radius)
  ctx.clip(sheet)
  ctx.transform(1, -rise / WIDTH, 0, 1, 0, fold + rise / 2)
  const shadow = ctx.createLinearGradient(0, 0, 0, length)
  shadow.addColorStop(0, 'rgba(16, 16, 24, .17)')
  shadow.addColorStop(0.18, 'rgba(16, 16, 24, .12)')
  shadow.addColorStop(0.6, 'rgba(16, 16, 24, .05)')
  shadow.addColorStop(1, 'rgba(16, 16, 24, 0)')
  ctx.fillStyle = shadow
  ctx.globalAlpha *= strength
  ctx.fillRect(0, -4, WIDTH, length + 4)
  ctx.restore()
}

function front(ctx: Context, face: HTMLCanvasElement, pose: Pose) {
  const left = rail(pose, 0)
  const right = rail(pose, 1)
  const a = right(HEIGHT)
  const b = left(HEIGHT)
  // Once the back is visible, tuck the print just beneath the fold. This
  // keeps antialiasing at the meeting point from revealing a thread of ink.
  const tuck = 2 * smooth(6, 10, pose.time)
  a.y -= tuck
  b.y -= tuck
  const slope = (b.y - a.y) / (a.x - b.x)
  const path = new Path2D()
  path.moveTo(0, radius)
  path.arcTo(0, 0, radius, 0, radius)
  path.arcTo(WIDTH, 0, WIDTH, radius, radius)
  for (let s = radius; s < HEIGHT - radius; s += 6) {
    const point = right(s)
    if (point.y >= a.y) break
    path.lineTo(point.x, point.y)
  }
  path.quadraticCurveTo(a.x, a.y, a.x - radius, a.y + slope * radius)
  path.lineTo(b.x + radius, b.y - slope * radius)
  const corner = left(HEIGHT - radius)
  path.quadraticCurveTo(b.x, b.y, corner.x, Math.min(b.y, corner.y))
  for (let s = HEIGHT - radius; s > radius; s -= 6) {
    const point = left(s)
    if (point.y < b.y) path.lineTo(point.x, point.y)
  }
  path.closePath()
  const shadow = smooth(0, 4, pose.time) * (1 - smooth(12, 21, pose.time))
  fillPaper(ctx, path, 'white', 0.14 * shadow)

  // Project narrow strips of the actual page down both rails. Overlap by the
  // change in slope plus a device pixel to prevent subpixel seams at any DPR.
  ctx.save()
  ctx.clip(path)
  const scale = ctx.getTransform().a
  const texels = face.height / HEIGHT
  let l = left(0)
  let r = right(0)
  let s = 0
  while (s < HEIGHT) {
    // Look ten units down the rails. Limit the change in their separation
    // to about 1.6 px per strip (0.8 px of error at either side).
    const bend = Math.abs(left(s + 10).y - l.y - right(s + 10).y + r.y)
    const step = Math.min(
      HEIGHT - s,
      s < 120 ? 32 : s < 240 ? 18 : 12,
      Math.max(3, Math.floor(16 / bend)),
    )
    const nextL = left(s + step)
    const nextR = right(s + step)
    const dy = nextL.y - l.y
    const dyRight = nextR.y - r.y
    const stretch = (dy + dyRight) / (2 * step)
    if (stretch < 0.01) break
    const overlap = (Math.abs(dy - dyRight) / 2 + 0.8 / scale) / stretch
    const strip = Math.min(HEIGHT - s, step + overlap)
    ctx.save()
    ctx.transform(
      (r.x - l.x) / WIDTH,
      (r.y - l.y) / WIDTH,
      (nextL.x - l.x + nextR.x - r.x) / (2 * step),
      stretch,
      l.x,
      l.y,
    )
    ctx.drawImage(face, 0, s * texels, face.width, strip * texels, 0, 0, WIDTH, strip)
    ctx.restore()
    s += step
    l = nextL
    r = nextR
    if (l.y > pose.edge + pose.tilt / 2 + 5 && r.y > pose.edge - pose.tilt / 2 + 5) break
  }
  if (pose.time < 12) {
    // Grazing light washes out the print as the tangent approaches vertical.
    ctx.transform(1, -slope, 0, 1, b.x, b.y)
    const rim = ctx.createLinearGradient(0, -12, 0, 0)
    rim.addColorStop(0, 'rgba(255, 255, 255, 0)')
    rim.addColorStop(0.69, 'rgba(238, 238, 238, .12)')
    rim.addColorStop(1, 'rgba(222, 222, 222, .68)')
    ctx.globalAlpha *= smooth(1, 6, pose.time) * (1 - smooth(9, 12, pose.time))
    ctx.fillStyle = rim
    ctx.fillRect(-2, -12, a.x - b.x + 4, 13)
  }
  ctx.restore()
}

// Soft overhead light moves across the reverse as its surface normal rotates.
// The samples are luminances from the free edge to the shadowed fold.
const light = [
  [0, 242, 239, 236, 230, 224, 220, 215],
  [10, 231, 219, 210, 198, 195, 193, 191],
  [14, 245, 226, 221, 214, 202, 195, 185],
  [22, 247, 245, 242, 230, 217, 208, 185],
  [28, 255, 255, 255, 242, 224, 215, 186],
  [30, 242, 255, 255, 244, 227, 217, 188],
  [32, 217, 248, 255, 247, 228, 218, 191],
  [35, 211, 244, 255, 245, 229, 221, 193],
  [36, 207, 241, 255, 244, 230, 222, 195],
  [38, 225, 236, 236, 242, 238, 234, 216],
  [41, 228, 234, 242, 254, 255, 255, 248],
  [47, 230, 234, 237, 240, 243, 244, 238],
]

function reverse(ctx: Context, { time, fold, rise, edge, tilt }: Pose) {
  // Perspective offsets at the free corners and at the fold, respectively.
  const [x1, x2, x3, x4] = sample(time, [
    [0, 0, 0, 0, 0],
    [7, -10, 3, -10, 3],
    [12, -18, 3, -14, 4],
    [20, -22, 3, -10, 5],
    [27, -20, 1, -6, 5],
    [32, -12, -5, -3, 3],
    [36, -2, -4, 0, 0],
    [41, 4, -4, 1, -1],
    [47, 1, -1, 1, -1],
  ])
  const tl = edge + tilt / 2
  const tr = edge - tilt / 2
  const bl = fold + rise / 2
  const br = fold - rise / 2
  const rt = radius * (1 - smooth(29, 33, time))
  const rb = radius * smooth(34, 38, time)
  const rl = Math.min(rt, (bl - tl) * 0.6)
  const rr = Math.min(rt, (br - tr) * 0.6)
  const rbY = Math.min(rb, (fold - edge) * 0.56)
  const bow = 3 * smooth(6, 20, time)
  const path = new Path2D()
  path.moveTo(x1 + rt, tl - (rt * tilt) / WIDTH)
  const camber = 3 * smooth(8, 15, time) * (1 - smooth(19, 26, time))
  path.quadraticCurveTo(WIDTH / 2, edge - camber, WIDTH + x2 - rt, tr + (rt * tilt) / WIDTH)
  path.quadraticCurveTo(WIDTH + x2, tr, WIDTH + x2, tr + rr)
  path.quadraticCurveTo(WIDTH + x4 + bow, (tr + rr + br - rbY) / 2, WIDTH + x4, br - rbY)
  path.quadraticCurveTo(WIDTH + x4, br, WIDTH + x4 - rb, br)
  path.lineTo(x3 + rb, bl)
  path.quadraticCurveTo(x3, bl, x3, bl - rbY)
  path.quadraticCurveTo(x1 - bow, (tl + rl + bl - rbY) / 2, x1, tl + rl)
  path.quadraticCurveTo(x1, tl, x1 + rt, tl - (rt * tilt) / WIDTH)
  path.closePath()

  const slope = (tilt + rise) / (2 * WIDTH)
  const shading = ctx.createLinearGradient(WIDTH / 2, edge, WIDTH / 2 + slope * (fold - edge), fold)
  const values = sample(time, light)
  const stops = [0, 0.1, 0.22, 0.5, 0.78, 0.88, 1]
  values.forEach((value, i) => {
    const y = Math.round(value)
    const warm = Math.min(3, Math.max(0, (y - 220) / 4), 255 - y)
    shading.addColorStop(stops[i], `rgb(${y} ${y} ${y - warm})`)
  })
  ctx.save()
  ctx.globalAlpha *= smooth(6, 9, time) * (1 - smooth(44, 47, time))
  fillPaper(ctx, path, shading, 0.13)
  ctx.strokeStyle = 'rgba(0,0,0,.055)'
  ctx.lineWidth = 0.65
  ctx.stroke(path)
  ctx.restore()
}

/**
 * Draw a page curling away from the viewer. The caller places the destination
 * page under this transparent 432 × 590 overlay. The 380 × 340 printed face
 * starts at (26, 220) to leave room above the binding. All inputs are scalable.
 * The renderer owns no timing or mutable state, so scrubbing works both ways.
 */
export function drawCurl(
  ctx: Context,
  face: HTMLCanvasElement,
  progress: number,
  drawRings: (ctx: Context) => void,
): void {
  ctx.save()
  ctx.resetTransform()
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  const scale = ctx.canvas.width / (WIDTH + paddingX * 2)
  ctx.setTransform(scale, 0, 0, scale, paddingX * scale, paddingY * scale)
  const pose = poseAt(progress)
  const { time } = pose
  if (time === 0) ctx.drawImage(face, 0, 0, WIDTH, HEIGHT)
  else if (time < 47) {
    castShadow(ctx, pose)
    if (time < 22) front(ctx, face, pose)
  }

  // The metal loops occlude the face until the free edge climbs over them.
  // On the return side reveal the loops from their punched holes upward.
  if (time < 35) drawRings(ctx)
  if (time > 6 && time < 47) reverse(ctx, pose)
  if (time >= 35) {
    if (time < 38) {
      const left = pose.fold + pose.rise / 2 - 12 * smooth(35.4, 37.8, time)
      const right = pose.fold - pose.rise / 2 - 12 * smooth(35, 37, time)
      const holes = new Path2D()
      holes.moveTo(0, left)
      holes.lineTo(WIDTH, right)
      holes.lineTo(WIDTH, 30)
      holes.lineTo(0, 30)
      ctx.clip(holes)
    }
    drawRings(ctx)
  }
  ctx.restore()
}
