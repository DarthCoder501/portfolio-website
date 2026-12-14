import '../styles/departure.css'
import type { ClockAdapter } from './preferences'

const openingDuration = 2000

export function scheduleTunnelEnd(clock: Pick<ClockAdapter, 'setTimeout' | 'clearTimeout'>, finish: () => void) {
  const timer = clock.setTimeout(finish, openingDuration)
  return () => clock.clearTimeout(timer)
}
