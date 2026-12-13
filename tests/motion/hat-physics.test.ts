import { describe, expect, test } from 'vitest'
import { createFlingImpulse, createHatPhysics, type Rect } from '../../src/motion/hat-physics'

const VIEWPORT: Rect = { left: 16, top: 20, right: 616, bottom: 420 }
const energy = (s: { vx: number; vy: number; angularVelocity: number }) => 0.5 * (s.vx * s.vx + s.vy * s.vy + s.angularVelocity * s.angularVelocity)
const intersects = (x: number, y: number, w: number, h: number, r: Rect) => x < r.right && x + w > r.left && y < r.bottom && y + h > r.top

describe('M06-1+ · bounded 2D momentum, AABB reflection, energy decay and re-fling', () => {
  test('seeded impulse is deterministic with signed spin, drag/angle integrate accurately, and bounded flight settles then re-flings', () => {
    const s1 = createFlingImpulse(1), s2 = createFlingImpulse(2)
    expect(s1.vx).toBeCloseTo(41.9775, 3); expect(s1.vy).toBeCloseTo(492.0669, 3); expect(s1.angularVelocity).toBeCloseTo(306.879, 2)
    expect(s2.angularVelocity).toBeCloseTo(-313.5419, 2); expect(createFlingImpulse(Number.NaN)).toEqual(s1)

    const dragCheck = createHatPhysics({ x: 100, y: 100, angle: 10 }, { drag: 2, angularDrag: 4 })
    expect(dragCheck.step(16, VIEWPORT).status).toBe('idle')
    dragCheck.fling({ vx: 200, vy: -100, angularVelocity: 100 })
    const s = dragCheck.step(16, VIEWPORT), expLin = Math.exp(-2 * 0.016), expAng = Math.exp(-4 * 0.016)
    expect(s).toMatchObject({ vx: 200 * expLin, vy: -100 * expLin, x: 100 + 200 * expLin * 0.016,
      y: 100 - 100 * expLin * 0.016, angularVelocity: 100 * expAng, angle: 10 + 100 * expAng * 0.016 })

    const engine = createHatPhysics({ x: 100, y: 180 })
    let prev = engine.fling(42)
    for (let i = 0; i < 400 && engine.getState().status === 'flying'; i++) {
      const next = engine.step(16, VIEWPORT, [{ left: 260, top: 150, right: 360, bottom: 250 }])
      expect(next.x >= VIEWPORT.left && next.x + 48 <= VIEWPORT.right && next.y >= VIEWPORT.top && next.y + 48 <= VIEWPORT.bottom).toBe(true)
      expect(energy(next)).toBeLessThanOrEqual(energy(prev))
      prev = next
    }
    expect(engine.getState()).toMatchObject({ status: 'settled', vx: 0, vy: 0, angularVelocity: 0 })
    expect(engine.getState().elapsedMs).toBeLessThan(4500)
    expect(engine.fling()).toMatchObject({ status: 'flying', elapsedMs: 0, vx: s1.vx, vy: s1.vy })
  })

  test('reflects along the contact normal with strict energy loss', () => {
    const obs: Rect = { left: 200, top: 200, right: 300, bottom: 300 }
    for (const [x, y, vx, vy, axis, sign, pos] of [
      [150, 226, 300, 0, 'vx', -1, [152, 226]], [302, 226, -300, 0, 'vx', 1, [300, 226]],
      [226, 150, 0, 300, 'vy', -1, [226, 152]], [226, 302, 0, -300, 'vy', 1, [226, 300]],
      [150, 150, 300, 300, 'vx', -1, [152, 152]], [226, 150, 100, 300, 'vy', -1, [226 + 2 / 3, 152]],
    ] as const) {
      const e = createHatPhysics({ x, y }, { drag: 0, angularDrag: 0, restitution: 0.5 })
      const start = e.fling({ vx, vy, angularVelocity: 200 }), after = e.step(16, VIEWPORT, [obs])
      expect([Math.sign(after[axis]), Math.round(Math.abs(after[axis])), Math.round(after.angularVelocity), after.x, after.y])
        .toEqual([sign, 150, 100, pos[0], pos[1]])
      expect(energy(after)).toBeLessThan(energy(start))
    }
    for (const [x, y, vx, vy, ex, ey] of [
      [160, 226, 0, 100, 152, 227.6], [290, 226, 0, 100, 300, 227.6], [226, 160, 100, 0, 227.6, 152], [226, 290, 100, 0, 227.6, 300],
      [152, 226, 0, 100, 152, 227.6], [300, 226, 0, 100, 300, 227.6], [226, 152, 100, 0, 227.6, 152], [226, 300, 100, 0, 227.6, 300],
      [152, 226, -100, 0, 150.4, 226], [144, 292, 1000, 1000, 160, 308],
    ] as const) {
      const e = createHatPhysics({ x, y }, { drag: 0, angularDrag: 0, restitution: 0.5 })
      e.fling({ vx, vy, angularVelocity: 80 })
      const after = e.step(16, VIEWPORT, [obs])
      expect([after.x, after.y, after.vx, after.vy, after.angularVelocity]).toEqual([ex, ey, vx, vy, 80])
    }
    expect(createHatPhysics({ x: 162, y: 162 }).clampToBounds(VIEWPORT, [obs])).toMatchObject({ x: 152, y: 162 })
    for (const [x, y, vx, vy, axis, sign, ex, ey] of [
      [18, 100, -300, 0, 'vx', 1, 16, 100], [566, 100, 300, 0, 'vx', -1, 568, 100],
      [100, 22, 100, -300, 'vy', 1, 100 + 2 / 3, 20], [100, 370, 0, 300, 'vy', -1, 100, 372],
    ] as const) {
      const e = createHatPhysics({ x, y }, { drag: 0, angularDrag: 0, restitution: 0.6 })
      const start = e.fling({ vx, vy, angularVelocity: 100 }), after = e.step(16, VIEWPORT)
      expect([Math.sign(after[axis]), Math.abs(after[axis]), after.angularVelocity, after.x, after.y]).toEqual([sign, 180, 60, ex, ey])
      expect(energy(after)).toBeLessThan(energy(start))
    }
    for (const [x, y, vx, vy] of [[18, 100, -125, 0], [100, 22, 0, -125], [10, 100, 0, 100], [580, 100, 0, 100]] as const) {
      const e = createHatPhysics({ x, y }, { drag: 0, angularDrag: 0, restitution: 0.5 })
      e.fling({ vx, vy, angularVelocity: 80 })
      expect(e.step(16, VIEWPORT)).toMatchObject({ vx, vy, angularVelocity: 80 })
    }
    const cap = createHatPhysics({ x: 100, y: 100 }, { drag: 0, maxFlightMs: 64, minSpeed: 50 })
    cap.fling({ vx: 50, vy: 0, angularVelocity: 0 }); expect(cap.step(32, VIEWPORT).status).toBe('settled')
    cap.fling({ vx: 100, vy: 0, angularVelocity: 0 })
    expect(cap.step(32, VIEWPORT).status).toBe('flying'); expect(cap.step(32, VIEWPORT)).toMatchObject({ status: 'settled', elapsedMs: 64 })
  })
})

describe('M06-1− · extreme dt spikes, degenerate obstacles and shrunken viewports', () => {
  test('clamps 5000 ms dt spike, ignores zero-area/NaN obstacles on path, and clamps shrunken/inverted viewports', () => {
    const degenerate: Rect[] = [
      { left: 100, top: 90, right: 100, bottom: 160 }, { left: 90, top: 120, right: 160, bottom: 120 },
      { left: Number.NaN, top: 90, right: 160, bottom: 160 },
    ]
    const engine = createHatPhysics({ x: 60, y: 100 }, { drag: 0, maxDtMs: 32 })
    const flying = engine.fling({ vx: 400, vy: 0, angularVelocity: 120 })
    for (const dt of [0, -10, NaN]) expect(engine.step(dt, VIEWPORT)).toBe(flying)
    const spiked = engine.step(5000, VIEWPORT, degenerate)
    expect(spiked).toMatchObject({ elapsedMs: 32, vx: 400, y: 100 }); expect(spiked.x).toBeCloseTo(60 + 400 * 0.032, 6)
    expect(engine.clampToBounds({ left: 10, top: 10, right: 40, bottom: 30 })).toMatchObject({ x: 10, y: 10 })
    const obs: Rect = { left: 140, top: 80, right: 200, bottom: 140 }
    const inv = createHatPhysics({ x: 150, y: 90 }).clampToBounds({ left: 300, top: 250, right: 100, bottom: 50 }, [obs])
    expect(inv.x >= 100 && inv.y >= 50 && !intersects(inv.x, inv.y, 48, 48, obs)).toBe(true)
    const thin = { left: 149, top: 90, right: 150, bottom: 101 }
    const sweep = createHatPhysics({ x: 100, y: 100 }, { drag: 0 })
    sweep.fling({ vx: 600, vy: 100, angularVelocity: 0 })
    expect(sweep.step(5000, VIEWPORT, [thin])).toMatchObject({ elapsedMs: 32, x: 101, y: 100 + 1 / 6, vx: -432, vy: 100 })
  })

  test('separates overlapping obstacles deterministically and settles', () => {
    const obstacles = [{ left: 200, top: 200, right: 300, bottom: 300 }, { left: 280, top: 200, right: 380, bottom: 300 }]
    const run = (rects: Rect[]) => {
      const e = createHatPhysics({ x: 270, y: 226 }, { maxFlightMs: 48, drag: 0 })
      e.fling({ vx: 0, vy: 100, angularVelocity: 0 })
      return Array.from({ length: 3 }, () => e.step(16, VIEWPORT, rects))
    }
    const frames = run(obstacles); expect(frames).toEqual(run([...obstacles].reverse()))
    expect(frames.every(s => obstacles.every(r => !intersects(s.x, s.y, 48, 48, r)))).toBe(true)
    expect(frames[2].status).toBe('settled')
  })
})

describe('M06-2+ · exclusion-zone settling keeps resting coordinates clear of interactive controls', () => {
  test('uses the nearest clear position, ignoring degenerate exclusions', () => {
    const copyEmail: Rect = { left: 200, top: 200, right: 320, bottom: 260 }
    for (const [x, y, ex, ey] of [[175, 210, 152, 210], [295, 210, 320, 210], [240, 180, 240, 152], [240, 235, 240, 260]] as const) {
      const e = createHatPhysics({ x, y }, { minSpeed: 500 })
      e.fling({ vx: 0, vy: 0, angularVelocity: 0 })
      expect(e.step(16, VIEWPORT, [], [copyEmail])).toMatchObject({ status: 'settled', x: ex, y: ey })
    }
    expect(createHatPhysics({ x: 230, y: 210 }).clampToBounds(VIEWPORT, [], [{ left: 240, top: 200, right: 240, bottom: 250 }])).toMatchObject({ x: 230, y: 210 })
    const crossing = [{ left: 0, top: 0, right: 180, bottom: 420 }, { left: 0, top: 0, right: 616, bottom: 170 }]
    expect(createHatPhysics({ x: 100, y: 100 }).clampToBounds(VIEWPORT, [], crossing)).toMatchObject({ x: 180, y: 170 })
    expect(createHatPhysics({ x: 0, y: 0 }).clampToBounds(VIEWPORT, [], [{ left: 0, top: 0, right: 700, bottom: 500 }])).toMatchObject({ x: 16, y: 20 })
  })

  test('settles clear of all exclusions even when their union blocks all four corners', () => {
    const zones = [{ left: 200, top: 160, right: 300, bottom: 240 }, { left: 140, top: 90, right: 500, bottom: 330 },
      { left: 0, top: 0, right: 80, bottom: 420 }, { left: 540, top: 0, right: 616, bottom: 420 }]
    const e = createHatPhysics({ x: 210, y: 170 })
    e.fling({ vx: 0, vy: 0, angularVelocity: 0 })
    expect(e.step(16, VIEWPORT, [], zones)).toMatchObject({ status: 'settled', x: 92, y: 170 })
  })
})

describe('M06-2− · idempotent mid-flight fling and invalid config fail-fast validation', () => {
  test('ignores re-entrant fling() while flying and rejects invalid configs, initial state, impulses and bounds', () => {
    const engine = createHatPhysics({ x: 100, y: 100 })
    const first = engine.fling({ vx: 300, vy: -200, angularVelocity: 90 })
    expect(engine.fling({ vx: 900, vy: 900, angularVelocity: 500 })).toBe(first)
    for (const cfg of [
      { width: 0 }, { width: -10 }, { height: Number.NaN }, { maxFlightMs: 0 }, { maxDtMs: -16 },
      { restitution: 0 }, { restitution: 1 }, { restitution: 1.2 }, { restitution: -0.5 }, { restitution: Number.NaN },
      { drag: -0.1 }, { angularDrag: -1 }, { minSpeed: -5 },
    ]) expect(() => createHatPhysics({ x: 0, y: 0 }, cfg)).toThrow(/finite|Restitution/)
    expect(() => createHatPhysics({ x: Number.NaN, y: 0 })).toThrow(/Initial/)
    expect(() => createHatPhysics({ x: 0, y: 0, angle: Number.POSITIVE_INFINITY })).toThrow(/Initial/)
    const ok = createHatPhysics({ x: 20, y: 20 })
    expect(() => ok.fling({ vx: Number.NaN, vy: 0, angularVelocity: 0 })).toThrow(/impulse/)
    ok.fling(1); expect(() => ok.step(16, { left: Number.NaN, top: 0, right: 100, bottom: 100 })).toThrow(/bounds/)
  })
})
