import { expect, it } from 'vitest'
import { createSeaMistPool, mistChance, MIST_PALETTE } from '../../src/motion/spray'

it('keeps seeded motion and opacity consistent through gusts, wrapping and reseeding', () => {
  const pool = createSeaMistPool()
  expect(MIST_PALETTE).toEqual(['#faf1da', '#d8eff3', '#c2e5eb'])
  expect(pool.step(0, 1, 1).count).toBe(64)
  for (const count of [64, 28]) {
    pool.configure(count)
    pool.triggerGust(-1)
    for (let i = 0; i <= 160; i++) {
      const frame = pool.step(i === 0 ? -1 : 50, 960, 540)
      if (![0, 1, 10, 160].includes(i)) continue
      const particles = frame.particles.slice(0, count)
      const totals = Object.fromEntries((['x', 'y', 'alpha', 'radius', 'stretchX', 'stretchY', 'disintegration', 'life'] as const)
        .map(key => [key, +particles.reduce((sum, p) => sum + p[key], 0).toFixed(6)]))
      expect({ ...totals, colors: MIST_PALETTE.map(color => particles.filter(p => p.color === color).length) }).toMatchSnapshot()
    }
  }
})

it('clamps capacity and freezes inactive slots and negative elapsed time', () => {
  const pool = createSeaMistPool()
  const frame = pool.step(0, 10, 20)
  pool.configure(1.9)
  expect(frame.count).toBe(1)
  const second = { ...frame.particles[1] }
  pool.step(50, 10, 20)
  expect(frame.particles[1]).toEqual(second)
  pool.configure(-1)
  expect(frame.count).toBe(0)
  pool.configure(100)
  expect(frame.count).toBe(64)
  pool.triggerGust(1)
  pool.step(-100, 10, 20)
  expect(pool.getGustStrength()).toBe(1)
  pool.step(130, 10, 20)
  expect(pool.getGustStrength()).toBe(0.5625)
  pool.step(400, 10, 20)
  expect([pool.getGustDirection(), pool.getGustStrength()]).toEqual([0, 0])
})

it('uses a half-open interval for mist spawn probabilities', () => {
  expect([0, 0.249, 0.25, 0.8].map(sample => mistChance(sample, 0.25))).toEqual([true, true, false, false])
})

it('keeps exact shoreline endpoints and respawns at the end of a lifetime', () => {
  const pool = createSeaMistPool()
  const wisp = pool.step(0, 1, 1).particles[0]
  for (const x of [0.03, 0.97]) {
    Object.assign(wisp, { nx: x, vx: 0, life: 0 })
    pool.step(16, 1, 1)
    expect(wisp.x).toBe(x)
  }
  Object.assign(wisp, { life: 0.99, duration: 1 })
  pool.step(10, 1, 1)
  expect(wisp.life).toBe(0)
  expect(wisp.alpha).toBe(0)
})

it('retains the repeating distribution of wisps and droplets across every active slot', () => {
  const { particles } = createSeaMistPool().step(0, 1, 1)
  const wisps = [0, 1, 2, 4, 8, 14, 15, 17]
  expect(particles.map(p => p.kind)).toEqual(Array.from({ length: 64 }, (_, i) => wisps.includes(i % 20) ? 'wisp' : 'droplet'))
})
