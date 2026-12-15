import { expect, test } from 'vitest'
import { beginSideFlip, cancelSideFlip, finishSideFlip, selectFront, toggleFace } from '../../src/motion/project-flip'

test('M07-1± · toggle on the same project and reset on selection', () => {
  const front = { activeIndex: 2, face: 'front', pendingSideFlipToken: null }
  expect(selectFront(2)).toEqual(front)
  const back = toggleFace(selectFront(2))
  expect(back).toEqual({ ...front, face: 'back' })
  expect(toggleFace(back)).toEqual(front)
  expect(toggleFace(beginSideFlip(2, 7, false))).toEqual(back)
  expect(selectFront(1)).toEqual({ ...front, activeIndex: 1 })
})

test('M07-2± · settle only the current token, or immediately with reduced motion', () => {
  const front = { activeIndex: 1, face: 'front', pendingSideFlipToken: null }
  const back = { ...front, face: 'back' }
  const pending = beginSideFlip(1, 4, false)
  expect(pending).toEqual({ ...front, pendingSideFlipToken: 4 })
  expect(finishSideFlip(pending, 4)).toEqual(back)
  expect(beginSideFlip(1, 4, true)).toEqual(back)
  expect(cancelSideFlip(pending)).toEqual(front)
  expect(finishSideFlip(cancelSideFlip(pending), 4)).toEqual(front)
  const newer = beginSideFlip(2, 5, false)
  expect(finishSideFlip(newer, 4)).toEqual(newer)
  expect(finishSideFlip(newer, 5)).toEqual({ ...back, activeIndex: 2 })
})
