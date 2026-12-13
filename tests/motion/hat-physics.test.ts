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
    expect([s.vx, s.vy, s.x, s.y, s.angularVelocity, s.angle]).toEqual([
      200 * expLin, -100 * expLin, 100 + 200 * expLin * 0.016, 100 - 100 * expLin * 0.016,
      100 * expAng, 10 + 100 * expAng * 0.016,
    ])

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

  test('reflects along penetration normal with strict energy loss on all 4 obstacle faces, 4 walls, ties, zero-normal & duration cap', () => {
    const obs: Rect = { left: 200, top: 200, right: 300, bottom: 300 }
    for (const [x, y, vx, vy, axis, sign, pos] of [
      [150, 226, 300, 0, 'vx', -1, [152, 226]], [302, 226, -300, 0, 'vx', 1, [300, 226]],
      [226, 150, 0, 300, 'vy', -1, [226, 152]], [226, 302, 0, -300, 'vy', 1, [226, 300]],
    ] as const) {
      const e = createHatPhysics({ x, y }, { drag: 0, angularDrag: 0, restitution: 0.5 })
      const start = e.fling({ vx, vy, angularVelocity: 200 }), after = e.step(16, VIEWPORT, [obs])
      expect([Math.sign(after[axis]), Math.round(Math.abs(after[axis])), Math.round(after.angularVelocity), after.x, after.y])
        .toEqual([sign, 150, 100, pos[0], pos[1]])
      expect(energy(after)).toBeLessThan(energy(start))
    }
    // Zero-normal overlap separates without damping; exact touching edges do not collide; tie-breaks resolve deterministically
    for (const [x, y, vx, vy, ex, ey] of [
      [160, 226, 0, 100, 152, 227.6], [290, 226, 0, 100, 300, 227.6], [226, 160, 100, 0, 227.6, 152], [226, 290, 100, 0, 227.6, 300],
      [152, 226, 0, 100, 152, 227.6], [300, 226, 0, 100, 300, 227.6], [226, 152, 100, 0, 227.6, 152], [226, 300, 100, 0, 227.6, 300],
    ] as const) {
      const e = createHatPhysics({ x, y }, { drag: 0, angularDrag: 0, restitution: 0.5 })
      e.fling({ vx, vy, angularVelocity: 80 })
      const after = e.step(16, VIEWPORT, [obs])
      expect([after.x, after.y, after.vx, after.vy, after.angularVelocity]).toEqual([ex, ey, vx, vy, 80])
    }
    expect(createHatPhysics({ x: 162, y: 162 }).clampToBounds(VIEWPORT, [obs])).toMatchObject({ x: 152, y: 162 })
    expect(createHatPhysics({ x: 226, y: 226 }).clampToBounds(VIEWPORT, [{ left: 200, top: 100, right: 300, bottom: 400 }])).toMatchObject({ x: 152, y: 226 })
    expect(createHatPhysics({ x: 226, y: 226 }).clampToBounds(VIEWPORT, [{ left: 100, top: 200, right: 400, bottom: 300 }])).toMatchObject({ x: 226, y: 152 })

    for (const [x, y, vx, vy, axis, sign] of [
      [18, 100, -300, 0, 'vx', 1], [566, 100, 300, 0, 'vx', -1], [100, 22, 0, -300, 'vy', 1], [100, 370, 0, 300, 'vy', -1],
    ] as const) {
      const e = createHatPhysics({ x, y }, { drag: 0, angularDrag: 0, restitution: 0.6 })
      const start = e.fling({ vx, vy, angularVelocity: 100 }), after = e.step(16, VIEWPORT)
      expect([Math.sign(after[axis]), Math.round(Math.abs(after[axis])), Math.round(after.angularVelocity)]).toEqual([sign, 180, 60])
      expect(energy(after)).toBeLessThan(energy(start))
    }
    // Exact arrival at wall boundary (body.x === min/max) and zero-normal outside do not reflect
    for (const [x, y, vx, vy] of [[17.6, 100, -100, 0], [566.4, 100, 100, 0], [10, 100, 0, 100], [580, 100, 0, 100]] as const) {
      const e = createHatPhysics({ x, y }, { drag: 0, angularDrag: 0, restitution: 0.5 })
      e.fling({ vx, vy, angularVelocity: 80 })
      expect(e.step(16, VIEWPORT)).toMatchObject({ vx, vy, angularVelocity: 80 })
    }
    const cap = createHatPhysics({ x: 100, y: 100 }, { drag: 0, maxFlightMs: 64, maxDtMs: 32, minSpeed: 50 })
    cap.fling({ vx: 50, vy: 0, angularVelocity: 0 }); expect(cap.step(32, VIEWPORT).status).toBe('settled')
    const cap2 = createHatPhysics({ x: 100, y: 100 }, { drag: 0, maxFlightMs: 64, maxDtMs: 32, minSpeed: 24 })
    cap2.fling({ vx: 100, vy: 0, angularVelocity: 0 })
    expect(cap2.step(32, VIEWPORT).status).toBe('flying'); expect(cap2.step(32, VIEWPORT)).toMatchObject({ status: 'settled', elapsedMs: 64 })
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
    expect(engine.step(0, VIEWPORT)).toBe(flying)
    expect(engine.step(-10, VIEWPORT)).toBe(flying)
    expect(engine.step(Number.NaN, VIEWPORT)).toBe(flying)
    const spiked = engine.step(5000, VIEWPORT, degenerate)
    expect(spiked).toMatchObject({ elapsedMs: 32, vx: 400, y: 100 }); expect(spiked.x).toBeCloseTo(60 + 400 * 0.032, 6)
    expect(engine.clampToBounds({ left: 10, top: 10, right: 40, bottom: 30 })).toMatchObject({ x: 10, y: 10 })
    const obs: Rect = { left: 140, top: 80, right: 200, bottom: 140 }
    const inv = createHatPhysics({ x: 150, y: 90 }).clampToBounds({ left: 300, top: 250, right: 100, bottom: 50 }, [obs])
    expect(inv.x >= 100 && inv.y >= 50 && !intersects(inv.x, inv.y, 48, 48, obs)).toBe(true)
  })
})

describe('M06-2+ · exclusion-zone settling keeps resting coordinates clear of interactive controls', () => {
  test('relocates hat to nearest valid side (L/R/T/B), ignores degenerate exclusions, uses all 4 corner fallbacks or clamped bounds', () => {
    const copyEmail: Rect = { left: 200, top: 200, right: 320, bottom: 260 }
    for (const [x, y, ex, ey] of [[175, 210, 152, 210], [295, 210, 320, 210], [240, 180, 240, 152], [240, 235, 240, 260]] as const) {
      const e = createHatPhysics({ x, y }, { minSpeed: 500 })
      e.fling({ vx: 0, vy: 0, angularVelocity: 0 })
      expect(e.step(16, VIEWPORT, [], [copyEmail])).toMatchObject({ status: 'settled', x: ex, y: ey })
    }
    expect(createHatPhysics({ x: 230, y: 210 }).clampToBounds(VIEWPORT, [], [{ left: 240, top: 200, right: 240, bottom: 250 }])).toMatchObject({ x: 230, y: 210 })
    // Multi-exclusion blocks direct sides -> falls back to nearest free viewport corner (TL, TR, BL, BR)
    const box: Rect = { left: 200, top: 160, right: 300, bottom: 240 }
    expect(createHatPhysics({ x: 210, y: 170 }).clampToBounds(VIEWPORT, [], [box, { left: 100, top: 100, right: 500, bottom: 300 }])).toMatchObject({ x: 16, y: 20 })
    expect(createHatPhysics({ x: 280, y: 170 }).clampToBounds(VIEWPORT, [], [box, { left: 0, top: 0, right: 500, bottom: 300 }])).toMatchObject({ x: 568, y: 20 })
    expect(createHatPhysics({ x: 210, y: 220 }).clampToBounds(VIEWPORT, [], [box, { left: 100, top: 0, right: 500, bottom: 300 }])).toMatchObject({ x: 16, y: 372 })
    expect(createHatPhysics({ x: 280, y: 220 }).clampToBounds(VIEWPORT, [], [box, { left: 0, top: 0, right: 500, bottom: 420 }])).toMatchObject({ x: 568, y: 372 })
    expect(createHatPhysics({ x: 200, y: 200 }).clampToBounds(VIEWPORT, [], [{ left: 0, top: 0, right: 700, bottom: 500 }])).toMatchObject({ x: 200, y: 200 })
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
    ok.fling(1)
    expect(() => ok.step(16, { left: Number.NaN, top: 0, right: 100, bottom: 100 })).toThrow(/bounds/)
  })
})
