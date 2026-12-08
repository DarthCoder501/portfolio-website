// The portfolio is readable before this optional browser entry loads.
import './styles/base.css'
import { createDefaultEnhancements, mountEnhancements } from './enhance/registry'

export const sessionPromise = mountEnhancements(document, createDefaultEnhancements())
