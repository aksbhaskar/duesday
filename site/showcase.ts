import { drawCurl, drawRings } from '../src/paper'
import { chargesForMonth, DEMO_DATE, demoLedger } from '../src/core'
import { layoutPage } from '../src/calendar/layout'
import { prepareCalendar } from '../src/calendar/marks'
import { printPage } from '../src/calendar/print'
import '../src/calendar/calendar.css'

/** The same two printed sheets as in the app, with a user-controlled clock. */
export async function showcase() {
  const model = document.querySelector<HTMLElement>('#model')!
  const front = model.querySelector<HTMLCanvasElement>('.leaf-turn')!.getContext('2d')!
  const back = model.querySelector<HTMLCanvasElement>('.leaf-face')!.getContext('2d')!
  const scrub = document.querySelector<HTMLInputElement>('#scrub')!
  const flip = document.querySelector<HTMLButtonElement>('#flip')!
  const output = document.querySelector('output')!
  const duration = Number(scrub.max)
  const density = devicePixelRatio > 2 ? 3 : 2
  front.canvas.width = 432 * density
  front.canvas.height = 590 * density
  back.canvas.width = 380 * density
  back.canvas.height = 340 * density
  const ledger = demoLedger()
  await prepareCalendar()

  function paper(month: string) {
    const events = chargesForMonth(ledger, month, DEMO_DATE).map((c) => ({
      date: c.date,
      name: c.subscription.name,
      icon: c.subscription.icon,
      paid: c.paid,
    }))
    return printPage(layoutPage(month, DEMO_DATE, 1, events), density)
  }
  back.drawImage(paper('2027-01'), 0, 0)
  const december = paper('2026-12')
  let animation = 0
  let direction = 1
  let time = 0

  function paint(next: number) {
    time = Math.min(duration, Math.max(0, next))
    drawCurl(front, december, time / duration, drawRings)
    scrub.value = String(Math.round(time))
    scrub.style.setProperty('--fill', (time / duration) * 100 + '%')
    output.value = scrub.value + ' ms'
    scrub.setAttribute('aria-valuetext', output.value)
  }
  function label() {
    flip.setAttribute(
      'aria-label',
      animation ? 'Pause page turn' : time === duration ? 'Reverse page turn' : 'Play page turn',
    )
    flip.querySelector('use')!.setAttribute('href', animation ? '#pause' : '#play')
  }
  function stop() {
    cancelAnimationFrame(animation)
    animation = 0
    label()
  }
  function play() {
    if (animation) return stop()
    if (time === duration) direction = -1
    if (time === 0) direction = 1
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      paint(direction === 1 ? duration : 0)
      stop()
      return
    }
    const from = time
    const start = performance.now()
    const step = (now: number) => {
      paint(from + direction * Math.max(0, now - start))
      if ((direction === 1 && time === duration) || (direction === -1 && time === 0)) stop()
      else animation = requestAnimationFrame(step)
    }
    animation = requestAnimationFrame(step)
    label()
  }
  flip.addEventListener('click', play)
  scrub.addEventListener('input', () => {
    direction = 1
    paint(scrub.valueAsNumber)
    stop()
  })
  let drag: { id: number; x: number; y: number; from: number; moved: boolean } | undefined
  model.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return
    stop()
    model.setPointerCapture(e.pointerId)
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: time, moved: false }
  })
  model.addEventListener('pointermove', (e) => {
    if (drag?.id !== e.pointerId) return
    const dx = drag.x - e.clientX,
      dy = drag.y - e.clientY
    const delta = Math.abs(dx) > Math.abs(dy) ? dx : dy
    if (Math.abs(delta) < 4 && !drag.moved) return
    drag.moved = true
    direction = delta >= 0 ? 1 : -1
    paint(drag.from + (delta * duration) / (model.clientWidth * 0.7))
    label()
  })
  model.addEventListener('pointerup', (e) => {
    if (drag?.id !== e.pointerId) return
    if (!drag.moved) play()
    drag = undefined
  })
  model.addEventListener('lostpointercapture', () => {
    drag = undefined
  })
  paint(0)
}
