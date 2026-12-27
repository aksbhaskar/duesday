import { tilts } from '../art'
import { marks, monogram } from './marks'
import { monthName, weekdays, type CalendarMark, type Cell, type Page } from './layout'

type Ink = CanvasRenderingContext2D
const black = '#101011'

function font(ctx: Ink, size: number, weight: number, spacing: number) {
  ctx.font = `${weight} ${size}px "Duesday Inter", sans-serif`
  ctx.letterSpacing = spacing + 'px'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
}

function shadow(ctx: Ink, blur: number, down: number, opacity: number) {
  const density = ctx.canvas.width / 380
  ctx.shadowOffsetY = down * density
  ctx.shadowBlur = blur * density
  ctx.shadowColor = `rgb(0 0 0 / ${opacity})`
}

function sticker(ctx: Ink, item: CalendarMark, x: number, y: number, size: number, tilt: number) {
  const image = item.image ?? marks.get(item.icon)
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate((tilt * Math.PI) / 180)
  shadow(ctx, 4.5, 2, 0.15)
  if (image) {
    ctx.drawImage(image, -size / 2, -size / 2, size, size)
  } else {
    const { color, initial } = monogram(item)
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.roundRect(-size / 2, -size / 2, size, size, size * 0.28)
    ctx.fill()
    ctx.shadowColor = 'transparent'
    font(ctx, size * 0.55, 650, 0)
    ctx.fillStyle = 'white'
    ctx.fillText(initial, 0, size * 0.2, size * 0.85)
  }
  ctx.restore()
}

function dateBadge(ctx: Ink, day: string, paid: boolean, today: boolean) {
  const width = (day.length === 1 ? 15 : 18) + (paid ? 10 : 0)
  ctx.save()
  shadow(ctx, 3.2, 1.05, 0.17)
  ctx.fillStyle = today ? black : 'white'
  ctx.beginPath()
  ctx.roundRect(-width / 2, -8, width, 16, 6.3)
  ctx.fill()
  ctx.shadowColor = 'transparent'
  if (paid) {
    const left = -width / 2 + 3.5
    ctx.beginPath()
    ctx.moveTo(left, -0.1)
    ctx.lineTo(left + 2.25, 2.2)
    ctx.lineTo(left + 6.8, -2.45)
    ctx.lineWidth = 1.45
    ctx.strokeStyle = today ? '#50eac0' : '#00aa78'
    ctx.stroke()
  }
  font(ctx, 11, 590, -0.45)
  ctx.fillStyle = today ? 'white' : black
  ctx.fillText(day, paid ? 5 : 0, 4)
  ctx.restore()
}

function printDate(ctx: Ink, cell: Cell, dense: boolean, lift = 0) {
  const { x, y, day, inMonth, current, events } = cell
  ctx.save()
  ctx.translate(x, y - 3.3 * lift)
  if (events.length) {
    ctx.scale(1 + lift * 0.135, 1 + lift * 0.135)
    if (dense) ctx.scale(0.87, 0.87)
    const item = events[0]
    const angle = Object.hasOwn(tilts, item.icon) ? tilts[item.icon] : -6
    const multi = events.length > 1
    if (multi) sticker(ctx, events[1], 4.75, -2.3, 29, 10)
    sticker(
      ctx,
      item,
      multi ? -5.5 : -1.55,
      -1.75,
      multi ? 30 : 31.5,
      (multi ? -10 : angle) * (1 - lift),
    )
    if (events.length > 2) {
      ctx.beginPath()
      ctx.arc(-13, -12, 8, 0, 2 * Math.PI)
      ctx.fillStyle = black
      ctx.fill()
      ctx.lineWidth = 1.6
      ctx.strokeStyle = 'white'
      ctx.stroke()
      font(ctx, 9, 650, -0.25)
      ctx.fillStyle = 'white'
      ctx.fillText(events.length > 99 ? '99+' : String(events.length), -13, -8.85, 13)
    }
    ctx.translate(13.2, 14.5)
    dateBadge(
      ctx,
      day,
      events.every((event) => event.paid),
      current,
    )
  } else {
    if (current) {
      ctx.fillStyle = '#151515'
      ctx.beginPath()
      ctx.arc(0, 0, 16.1, 0, 2 * Math.PI)
      ctx.fill()
    }
    font(ctx, 16.25, current ? 410 : 480, -0.45)
    ctx.fillStyle = current ? 'white' : inMonth ? black : '#cacacc'
    ctx.fillText(day, 0, 5.8)
  }
  ctx.restore()
}

export type Lifts = Record<string, number>

export function emphasize(ctx: Ink, page: Page, lifts: Lifts) {
  ctx.save()
  const density = ctx.canvas.width / 380
  ctx.scale(density, density)
  ctx.lineCap = ctx.lineJoin = 'round'
  for (const cell of page.cells) {
    const lift = lifts[cell.date]
    if (!(lift > 0) || !cell.events.length) continue
    // Redraw the marked cell only. Its neighbors stay on the static page.
    const top = cell.y - page.height * 0.46
    ctx.fillStyle = '#fff'
    ctx.fillRect(cell.x - 24, top, 48, page.height)
    printDate(ctx, cell, page.height < 45, lift)
  }
  ctx.restore()
}

function chevron(ctx: Ink, x: number, direction: number) {
  ctx.beginPath()
  ctx.moveTo(x - 3 * direction, 31.6)
  ctx.lineTo(x + 3.1 * direction, 37.95)
  ctx.lineTo(x - 3 * direction, 44.15)
  ctx.lineWidth = 2.15
  ctx.strokeStyle = '#858588'
  ctx.stroke()
}

/** Print once per month. The same artwork sits flat and wraps around the curl. */
export function printPage(page: Page, density: number) {
  const face = document.createElement('canvas')
  face.width = 380 * density
  face.height = 340 * density
  const ctx = face.getContext('2d')!
  ctx.scale(density, density)
  ctx.imageSmoothingQuality = 'high'
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.roundRect(0, 0, 380, 340, 22)
  ctx.fillStyle = '#fff'
  ctx.fill()
  const title = monthName(page.month)
  font(ctx, 20.5, 590, -0.84)
  ctx.textAlign = 'left'
  ctx.fillStyle = black
  ctx.fillText(title, 21, 44)
  const width = ctx.measureText(title).width
  font(ctx, 20.3, 480, -0.52)
  ctx.textAlign = 'left'
  ctx.fillStyle = '#9c9c9f'
  ctx.fillText(page.month.slice(0, 4), 28 + width, 44)
  chevron(ctx, 305.6, -1)
  chevron(ctx, 350.7, 1)
  font(ctx, 13, 455, -0.28)
  ctx.fillStyle = '#99999c'
  page.cells.slice(0, 7).forEach(({ x }, index) => {
    ctx.fillText(weekdays[(index + page.firstDay) % 7], x, 76.9)
  })
  for (const cell of page.cells) printDate(ctx, cell, page.height < 45)
  return face
}
