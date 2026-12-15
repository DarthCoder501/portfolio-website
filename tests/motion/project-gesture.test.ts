import { expect, test } from 'vitest'
import { gestureCancel, gestureEnd, gestureMove, gestureStart, idleGesture } from '../../src/motion/project-gesture'

const idle = { phase: 'idle', pointerId: null, activeIds: [], startX: 0, startY: 0 }
const begin = (x = 100, y = 100, id = 1) => gestureStart(idleGesture(), id, x, y)
const drag = (dx: number, dy: number, moves: Array<[number, number]> = [[dx, dy]]) => {
  let state = begin()
  for (const [mx, my] of moves) state = gestureMove(state, 1, 100 + mx, 100 + my)
  return { state, end: gestureEnd(state, 1, 100 + dx, 100 + dy) }
}

test('M08-1+ · horizontal release yields one signed step at exact thresholds', () => {
  expect([drag(-48, 0).end, drag(48, 0).end]).toEqual([{ state: idle, step: 'next' }, { state: idle, step: 'prev' }])
  expect([drag(-120, 20, [[-20, 2], [-80, 10], [-120, 20]]).end.step, drag(120, -20, [[30, 0], [120, -20]]).end.step]).toEqual(['next', 'prev'])
  expect([gestureEnd(begin(), 1, 160, 100).step, drag(-60, 0, []).state.phase, drag(-60, 0).state.phase]).toEqual(['prev', 'pending', 'horizontal'])
  expect([drag(-47, 0).end.step, drag(47, 0).end.step, drag(60, 40, []).end.step, drag(60, 40, [[20, 0]]).end.step, drag(61, 40).end.step, drag(-61, -40).end.step])
    .toEqual([undefined, undefined, undefined, undefined, 'prev', 'next'])
})

test('M08-1− · dead zone, vertical lock and steep diagonals never swipe', () => {
  expect([drag(6, 0).state.phase, drag(6, 0).end.step, gestureMove(begin(), 1, 106, 107).phase, gestureMove(begin(), 1, 106, 108).phase]).toEqual(['pending', undefined, 'pending', 'vertical-scroll'])
  expect([gestureMove(begin(), 1, 109, 100).phase, gestureMove(begin(), 1, 110, 100).phase]).toEqual(['pending', 'horizontal'])
  expect([gestureMove(begin(), 1, 115, 110).phase, gestureMove(begin(), 1, 116, 110).phase]).toEqual(['vertical-scroll', 'horizontal'])
  expect([drag(10, 120).end.step, drag(60, 100).end.step, drag(-100, 100).end.step]).toEqual([undefined, undefined, undefined])
  const locked = drag(200, 20, [[0, 25], [200, 20]])
  expect([locked.state.phase, locked.end]).toEqual(['vertical-scroll', { state: idle, step: undefined }])
})

test('M08-1− · cancel, multi-touch in any release order, blocked starts and foreign ids do nothing', () => {
  const cancelledOne = gestureCancel(begin(), 1)
  expect(cancelledOne).toEqual({ phase: 'cancelled', pointerId: null, activeIds: [], startX: 0, startY: 0 })
  expect(gestureCancel(begin(), 2)).toEqual(begin())
  expect(gestureStart(cancelledOne, 2, 10, 20)).toEqual({ phase: 'pending', pointerId: 2, activeIds: [2], startX: 10, startY: 20 })
  const pinch = gestureStart(begin(), 2, 300, 100)
  expect(pinch).toEqual({ phase: 'cancelled', pointerId: null, activeIds: [1, 2], startX: 0, startY: 0 })
  expect([gestureStart(pinch, 1, 0, 0), gestureStart(pinch, 3, 0, 0).activeIds, gestureMove(pinch, 1, 400, 100)]).toEqual([pinch, [1, 2, 3], pinch])
  const afterFirstUp = gestureEnd(pinch, 1, 400, 100)
  expect(afterFirstUp).toEqual({ state: { phase: 'cancelled', pointerId: null, activeIds: [2], startX: 0, startY: 0 } })
  expect([gestureStart(afterFirstUp.state, 3, 0, 0).activeIds, gestureCancel(pinch, 2), gestureEnd(afterFirstUp.state, 2, 0, 100)])
    .toEqual([[2, 3], { phase: 'cancelled', pointerId: null, activeIds: [1], startX: 0, startY: 0 }, { state: idle, step: undefined }])
  const blocked = gestureStart(idleGesture(), 7, 5, 6, true)
  expect([blocked, gestureEnd(blocked, 7, 400, 6).step, gestureStart(blocked, 8, 0, 0, false).activeIds])
    .toEqual([{ phase: 'cancelled', pointerId: 7, activeIds: [7], startX: 5, startY: 6 }, undefined, [7, 8]])
  const live = begin()
  expect([gestureMove(live, 2, 400, 100), gestureEnd(live, 2, 400, 100)]).toEqual([live, { state: live }])
  expect([gestureStart(live, 1, 5, 6), gestureEnd(idleGesture(), 1, 400, 100)])
    .toEqual([{ phase: 'pending', pointerId: 1, activeIds: [1], startX: 5, startY: 6 }, { state: idle }])
})
