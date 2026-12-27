// The coil floats above a punched hole. Its highlight curves inwards as
// the wire drops into the page. All measurements use page-local units.
function paintRings(ctx: CanvasRenderingContext2D): void {
  ctx.save()
  ctx.translate(38.75, 0)

  const hole = ctx.createRadialGradient(0, 7.25, 0, 0, 8.6, 5.6)
  hole.addColorStop(0, '#353535')
  hole.addColorStop(0.58, '#747474')
  hole.addColorStop(0.89, '#9c9c9c')
  hole.addColorStop(0.94, '#aaa')
  hole.addColorStop(1, '#ccc')

  const lip = ctx.createLinearGradient(0, 2.65, 0, 7.85)
  lip.addColorStop(0, '#fff')
  lip.addColorStop(0.39, '#fff8')
  lip.addColorStop(1, '#fff0')

  const wire = ctx.createLinearGradient(-3.6, 0, 3.5, 0)
  wire.addColorStop(0, '#bababa')
  wire.addColorStop(0.1, '#a6a6a6')
  wire.addColorStop(0.27, '#fcfcfc')
  wire.addColorStop(0.51, '#ccc')
  wire.addColorStop(0.8, '#808080')
  wire.addColorStop(1, '#bcbcbc')

  const bend = ctx.createLinearGradient(0, -9.1, 0, 11.65)
  bend.addColorStop(0, '#fff7')
  bend.addColorStop(0.1, '#fff0')
  bend.addColorStop(0.77, '#0000')
  bend.addColorStop(1, '#0006')

  const glint = ctx.createRadialGradient(-0.9, 10.2, 0, -0.9, 10.2, 2.8)
  glint.addColorStop(0, '#fff8')
  glint.addColorStop(1, '#fff0')

  const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 4.8)
  shade.addColorStop(0, '#0008')
  shade.addColorStop(0.42, '#0004')
  shade.addColorStop(0.68, '#0001')
  shade.addColorStop(1, '#0000')

  for (let i = 0; i < 12; i++) {
    ctx.beginPath()
    ctx.arc(0, 8.6, 5.6, 0, Math.PI * 2)
    ctx.fillStyle = hole
    ctx.fill()
    ctx.fillStyle = lip
    ctx.fill()

    ctx.save()
    ctx.translate(1.2, 1.8)
    ctx.scale(1, 2.5)
    ctx.fillStyle = shade
    ctx.fillRect(-6, -6, 12, 12)
    ctx.restore()

    ctx.beginPath()
    ctx.roundRect(-3.6, -9.1, 7.1, 20.75, 3.55)
    ctx.fillStyle = wire
    ctx.fill()
    ctx.fillStyle = bend
    ctx.fill()
    ctx.fillStyle = glint
    ctx.fill()

    ctx.translate(27.5, 0)
  }
  ctx.restore()
}

// The binding is stationary, even while the sheet moves above and below it.
// Reuse one transparent strip at the current backing-store density.
let binding: HTMLCanvasElement | undefined

export function drawRings(ctx: CanvasRenderingContext2D): void {
  const density = ctx.getTransform().a
  if (!Number.isInteger(density) || density < 1 || density > 4 || typeof document === 'undefined') {
    return paintRings(ctx)
  }

  if (binding?.width !== 380 * density) {
    binding = document.createElement('canvas')
    binding.width = 380 * density
    binding.height = 28 * density
    const ink = binding.getContext('2d')!
    ink.scale(density, density)
    ink.translate(0, 12)
    paintRings(ink)
  }
  ctx.drawImage(binding, 0, -12, 380, 28)
}
