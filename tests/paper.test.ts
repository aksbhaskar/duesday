import { describe, expect, it } from 'vitest'
import { HEIGHT, WIDTH, poseAt, rail } from '../src/paper/geometry'

describe('paper turn', () => {
  it('rests flat and settles behind the binding even if the pointer overshoots', () => {
    const flat = poseAt(0)
    const turned = poseAt(1)
    expect(poseAt(-0.2)).toEqual(flat)
    expect(poseAt(1.2)).toEqual(turned)
    expect(flat).toMatchObject({ fold: HEIGHT, edge: HEIGHT, tilt: 0, rise: 0 })
    expect(turned).toMatchObject({ fold: 0, edge: 0, tilt: 0, rise: 0 })
    for (const side of [0, 1] as const) {
      const point = rail(flat, side)
      for (const y of [0, HEIGHT / 2, HEIGHT]) {
        expect(point(y)).toEqual({ x: side * WIDTH, y })
      }
    }
  })

  it('lifts the right corner first, crosses the rings, then drops down the back', () => {
    const lift = poseAt(2 / 47)
    expect(rail(lift, 0)(HEIGHT).y).toBe(HEIGHT)
    expect(rail(lift, 1)(HEIGHT).y).toBeLessThan(HEIGHT)
    const crossing = poseAt(21 / 47)
    expect(crossing.edge + crossing.tilt / 2).toBeGreaterThan(0)
    expect(crossing.edge - crossing.tilt / 2).toBeLessThan(0)
    const apex = poseAt(32 / 47)
    expect(apex.edge).toBeLessThan(-160)
    expect(apex.fold).toBeGreaterThan(0)
    const behind = poseAt(40 / 47)
    expect(behind.fold).toBe(0)
    expect(behind.edge).toBeGreaterThan(apex.edge)
    expect(behind.edge).toBeLessThan(0)
  })

  it('keeps both rails anchored and the print in order between control poses', () => {
    const steps = 47 * 4
    let lastFold = HEIGHT
    for (let i = 0; i <= steps; i++) {
      const pose = poseAt(i / steps)
      expect(pose.fold).toBeLessThanOrEqual(lastFold)
      lastFold = pose.fold
      for (const side of [0, 1] as const) {
        const point = rail(pose, side)
        const fold = pose.fold + (0.5 - side) * pose.rise
        const edge = pose.edge + (0.5 - side) * pose.tilt
        expect(point(0)).toEqual({ x: side * WIDTH, y: 0 })
        expect(point(HEIGHT).y).toBeCloseTo(fold)
        expect(edge).toBeLessThanOrEqual(fold)
        const rows = Array.from({ length: 35 }, (_, row) => point(row * 10))
        expect(rows.every(({ x }) => x >= -26 && x <= WIDTH + 26)).toBe(true)
        expect(rows.every(({ y }, row) => row === 0 || y >= rows[row - 1].y)).toBe(true)
      }
    }
  })
})
