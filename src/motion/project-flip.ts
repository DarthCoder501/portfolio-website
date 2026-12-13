export interface ProjectFlipState {
  readonly activeIndex: number
  readonly face: 'front' | 'back'
  readonly pendingSideFlipToken: number | null
}

export function selectFront(activeIndex: number): ProjectFlipState {
  return { activeIndex, face: 'front', pendingSideFlipToken: null }
}

export function beginSideFlip(activeIndex: number, token: number, reduced: boolean): ProjectFlipState {
  if (reduced) return { activeIndex, face: 'back', pendingSideFlipToken: null }
  return { activeIndex, face: 'front', pendingSideFlipToken: token }
}

export function cancelSideFlip(state: ProjectFlipState): ProjectFlipState {
  return { ...state, pendingSideFlipToken: null }
}

export function toggleFace(state: ProjectFlipState): ProjectFlipState {
  return { ...state, face: state.face === 'front' ? 'back' : 'front', pendingSideFlipToken: null }
}

export function finishSideFlip(state: ProjectFlipState, token: number): ProjectFlipState {
  if (state.pendingSideFlipToken !== token) return state
  return { ...state, face: 'back', pendingSideFlipToken: null }
}
