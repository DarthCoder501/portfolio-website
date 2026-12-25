import { AUTHORITATIVE_RESUME_PATH } from '../content/identity'
import type { VoyageEventBus } from './registry'
import '../styles/resume-preview.css'

const MIN_ZOOM = 50
const MAX_ZOOM = 200
const ZOOM_STEP = 25
const DEFAULT_ZOOM = 100
const LINK_ATTRS = ['aria-haspopup', 'aria-expanded', 'aria-controls'] as const
const STOP_EVENTS = ['wheel', 'touchstart', 'touchend', 'keydown'] as const
const CORNER_POSITIONS = ['tl', 'tr', 'bl', 'br'] as const

type FitMode = 'page' | 'width'

export function mountResumePreview(root: Document, events: VoyageEventBus) {
  const PREVIEW_IMAGE_PATH = '/art/resume-preview-p1.webp'
  const DOWNLOAD_FILENAME = 'Joshua-Peguero-Resume.pdf'
  const DIALOG_ID = 'resume-preview-dialog'
  const TITLE_ID = 'resume-preview-title'
  const SVG_NS = 'http://www.w3.org/2000/svg'
  const triggers = [...root.querySelectorAll<HTMLAnchorElement>(`a[href="${AUTHORITATIVE_RESUME_PATH}"]`)]
  if (triggers.length === 0) return () => {}

  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = '') => {
    const node = root.createElement(tag)
    node.className = className
    node.textContent = text
    return node
  }

  const createCorner = (position: (typeof CORNER_POSITIONS)[number]) => {
    const svg = root.createElementNS(SVG_NS, 'svg')
    svg.setAttribute('class', `resume-preview-corner resume-preview-corner--${position}`)
    svg.setAttribute('viewBox', '0 0 28 28')
    svg.setAttribute('aria-hidden', 'true')
    const outer = root.createElementNS(SVG_NS, 'path')
    outer.setAttribute('d', 'M3 25 C3 14 4 6 6 5 C9 4 17 3 25 3 M8 17 C8 11 11 8 17 8')
    outer.setAttribute('fill', 'none')
    outer.setAttribute('stroke', 'currentColor')
    outer.setAttribute('stroke-width', '2.1')
    outer.setAttribute('stroke-linecap', 'round')
    const rivet = root.createElementNS(SVG_NS, 'circle')
    rivet.setAttribute('cx', '10')
    rivet.setAttribute('cy', '10')
    rivet.setAttribute('r', '1.4')
    rivet.setAttribute('fill', 'currentColor')
    svg.append(outer, rivet)
    return svg
  }

  const createDownloadLink = (className: string) => {
    const link = el('a', className, 'Download PDF')
    link.href = AUTHORITATIVE_RESUME_PATH
    link.download = DOWNLOAD_FILENAME
    return link
  }

  const createOpenLink = (className: string) => {
    const link = el('a', className, 'Open in new tab')
    link.href = AUTHORITATIVE_RESUME_PATH
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    return link
  }

  const backdrop = el('div', 'resume-preview-backdrop')
  backdrop.hidden = true

  const dialog = el('div', 'resume-preview-dialog')
  dialog.id = DIALOG_ID
  dialog.tabIndex = -1
  dialog.setAttribute('role', 'dialog')
  dialog.setAttribute('aria-modal', 'true')
  dialog.setAttribute('aria-labelledby', TITLE_ID)

  const header = el('div', 'resume-preview-header')
  const heading = el('div', 'resume-preview-heading')
  const title = el('h2', 'resume-preview-title', 'Joshua Peguero · Résumé')
  title.id = TITLE_ID
  const pageStatus = el('span', 'resume-preview-page', 'Page 1 of 1')
  heading.append(title, pageStatus)

  const closeBtn = el('button', 'resume-preview-close', 'Close')
  closeBtn.type = 'button'
  closeBtn.setAttribute('aria-label', 'Close résumé preview')
  header.append(heading, closeBtn)

  const toolbar = el('div', 'resume-preview-toolbar')
  toolbar.setAttribute('role', 'toolbar')
  toolbar.setAttribute('aria-label', 'Résumé preview controls')

  const controls = el('div', 'resume-preview-controls')
  const zoomOutBtn = el('button', 'resume-preview-btn resume-preview-btn--icon', '\u2212')
  zoomOutBtn.type = 'button'
  zoomOutBtn.setAttribute('aria-label', 'Zoom out')
  const zoomResetBtn = el('button', 'resume-preview-btn resume-preview-btn--zoom')
  zoomResetBtn.type = 'button'
  const zoomInBtn = el('button', 'resume-preview-btn resume-preview-btn--icon', '+')
  zoomInBtn.type = 'button'
  zoomInBtn.setAttribute('aria-label', 'Zoom in')
  const fitToggleBtn = el('button', 'resume-preview-btn resume-preview-btn--fit')
  fitToggleBtn.type = 'button'
  controls.append(zoomOutBtn, zoomResetBtn, zoomInBtn, fitToggleBtn)

  const actions = el('div', 'resume-preview-actions')
  const printBtn = el('button', 'resume-preview-btn', 'Print')
  printBtn.type = 'button'
  const openLink = createOpenLink('resume-preview-btn')
  const downloadLink = createDownloadLink('resume-preview-btn resume-preview-btn--primary')
  actions.append(printBtn, openLink, downloadLink)
  toolbar.append(controls, actions)

  const stage = el('div', 'resume-preview-stage')
  const viewport = el('div', 'resume-preview-viewport')
  const sheet = el('div', 'resume-preview-sheet')
  const previewImg = el('img', 'resume-preview-image')
  previewImg.loading = 'lazy'
  previewImg.alt = 'Preview of Joshua Peguero’s résumé'
  previewImg.width = 1700
  previewImg.height = 2200
  previewImg.decoding = 'async'
  sheet.append(previewImg)

  const fallback = el('div', 'resume-preview-fallback')
  fallback.hidden = true
  fallback.setAttribute('role', 'status')
  const fallbackText = el('p', 'resume-preview-fallback-text', 'Preview image unavailable. Open or download the PDF directly.')
  const fallbackActions = el('div', 'resume-preview-fallback-actions')
  const fallbackDownload = createDownloadLink('resume-preview-btn resume-preview-btn--primary')
  const fallbackOpen = createOpenLink('resume-preview-btn')
  fallbackActions.append(fallbackDownload, fallbackOpen)
  fallback.append(fallbackText, fallbackActions)

  viewport.append(sheet, fallback)
  stage.append(...CORNER_POSITIONS.map(createCorner), viewport)
  dialog.append(header, toolbar, stage)
  backdrop.append(dialog)
  root.body.append(backdrop)

  let isOpen = false
  let zoom = DEFAULT_ZOOM
  let fitMode: FitMode = 'page'
  let opener: HTMLAnchorElement | null = null
  let savedX: number
  let savedY: number
  const inerted = new Set<Element>()
  const savedAttrs = new Map<HTMLAnchorElement, Map<(typeof LINK_ATTRS)[number], string | null>>()
  const listeners = new AbortController()
  const listenerOptions = { signal: listeners.signal }

  const syncView = () => {
    viewport.dataset.fit = fitMode
    viewport.style.setProperty('--resume-zoom', String(zoom / 100))
    zoomResetBtn.textContent = `${zoom}%`
    zoomResetBtn.setAttribute('aria-label', `${zoom}% Reset zoom`)
    zoomOutBtn.disabled = zoom === MIN_ZOOM
    zoomInBtn.disabled = zoom === MAX_ZOOM
    fitToggleBtn.textContent = fitMode === 'page' ? 'Fit width' : 'Fit page'
  }

  const setZoom = (next: number) => {
    zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next))
    syncView()
  }

  const close = (restoreFocus: boolean, restoreScroll: boolean) => {
    if (!isOpen) return
    isOpen = false
    backdrop.hidden = true
    delete root.documentElement.dataset.resumeOpen
    for (const node of inerted) node.removeAttribute('inert')
    inerted.clear()
    opener!.setAttribute('aria-expanded', 'false')
    if (restoreScroll) window.scrollTo(savedX, savedY)
    if (restoreFocus) opener!.focus({ preventScroll: true })
  }

  const open = (trigger: HTMLAnchorElement) => {
    if (isOpen) return
    opener = trigger
    savedX = window.scrollX
    savedY = window.scrollY
    isOpen = true
    zoom = DEFAULT_ZOOM
    fitMode = 'page'
    syncView()
    viewport.scrollTop = 0
    viewport.scrollLeft = 0
    root.documentElement.dataset.resumeOpen = 'true'
    for (const node of root.body.children) {
      if (node !== backdrop && !node.hasAttribute('inert')) {
        node.setAttribute('inert', '')
        inerted.add(node)
      }
    }
    if (!previewImg.src) previewImg.src = PREVIEW_IMAGE_PATH
    backdrop.hidden = false
    trigger.setAttribute('aria-expanded', 'true')
    closeBtn.focus({ preventScroll: true })
  }

  for (const link of triggers) {
    const prior = new Map<(typeof LINK_ATTRS)[number], string | null>()
    for (const attr of LINK_ATTRS) prior.set(attr, link.getAttribute(attr))
    savedAttrs.set(link, prior)
    link.setAttribute('aria-haspopup', 'dialog')
    link.setAttribute('aria-expanded', 'false')
    link.setAttribute('aria-controls', DIALOG_ID)
    link.addEventListener('click', event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      event.preventDefault()
      open(link)
    }, listenerOptions)
  }

  zoomOutBtn.addEventListener('click', () => setZoom(zoom - ZOOM_STEP), listenerOptions)
  zoomResetBtn.addEventListener('click', () => setZoom(DEFAULT_ZOOM), listenerOptions)
  zoomInBtn.addEventListener('click', () => setZoom(zoom + ZOOM_STEP), listenerOptions)
  fitToggleBtn.addEventListener('click', () => {
    fitMode = fitMode === 'page' ? 'width' : 'page'
    setZoom(DEFAULT_ZOOM)
  }, listenerOptions)
  printBtn.addEventListener('click', () => window.print(), listenerOptions)
  closeBtn.addEventListener('click', () => close(true, true), listenerOptions)
  backdrop.addEventListener('click', event => {
    if (event.target === backdrop) close(true, true)
  }, listenerOptions)

  previewImg.addEventListener('error', () => {
    sheet.hidden = true
    fallback.hidden = false
  }, listenerOptions)
  previewImg.addEventListener('load', () => {
    sheet.hidden = false
    fallback.hidden = true
  }, listenerOptions)

  dialog.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault()
      close(true, true)
    } else if (event.key === 'Tab') {
      const last = fallback.hidden ? downloadLink : fallbackOpen
      const active = root.activeElement
      if (event.shiftKey) {
        if (active === closeBtn || active === dialog) {
          event.preventDefault()
          last.focus()
        }
      } else if (active === last) {
        event.preventDefault()
        closeBtn.focus()
      }
    } else if (!event.metaKey && !event.ctrlKey && !event.altKey) {
      if (event.key === '+' || event.key === '=') {
        event.preventDefault()
        setZoom(zoom + ZOOM_STEP)
      } else if (event.key === '-') {
        event.preventDefault()
        setZoom(zoom - ZOOM_STEP)
      } else if (event.key === '0') {
        event.preventDefault()
        setZoom(DEFAULT_ZOOM)
      }
    }
  }, listenerOptions)

  for (const type of STOP_EVENTS) {
    backdrop.addEventListener(type, event => event.stopPropagation(), listenerOptions)
  }

  syncView()

  const unsubs = [
    events.on('route:select', () => close(false, false)),
    events.on('effect:cancel', ({ cause }) => {
      if (cause === 'dispose' || cause === 'route' || cause === 'skip') {
        close(cause !== 'dispose', false)
      }
    }),
  ]

  return function dispose() {
    close(false, false)
    listeners.abort()
    for (const off of unsubs) off()
    for (const [link, prior] of savedAttrs) {
      for (const [attr, value] of prior) {
        if (value === null) link.removeAttribute(attr)
        else link.setAttribute(attr, value)
      }
    }
    backdrop.remove()
  }
}
