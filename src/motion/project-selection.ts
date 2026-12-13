export const PANEL_COUNT = 3
export const PANEL_ANGLE = 120
interface ProjectSelection { readonly index: number; readonly angle: number }
export interface ProjectSelectionChange {
  readonly previousIndex: number
  readonly nextIndex: number
  readonly trigger: 'previous' | 'next' | 'side' | 'swipe' | 'api'
  readonly targetFace: 'front' | 'back'
  readonly transitionToken: number
}
export function selectProject(current: ProjectSelection, index: number): ProjectSelection | undefined {
  if (!Number.isInteger(index) || index < 0 || index >= PANEL_COUNT) return
  const delta = (index - current.index + PANEL_COUNT + 1) % PANEL_COUNT - 1
  return { index, angle: current.angle + delta * PANEL_ANGLE }
}
