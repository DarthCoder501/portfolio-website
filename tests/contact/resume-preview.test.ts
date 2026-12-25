// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { createVoyageEvents } from '../../src/enhance/registry'
import { mountResumePreview } from '../../src/enhance/resume-preview'

const RESUME_PATH = '/joshua-peguero-resume.pdf'

function setupLinks(presetOnFirst = false) {
  document.body.innerHTML =
    `<main>`
    + `<section id="intro"><a id="intro-resume" href="${RESUME_PATH}"${presetOnFirst ? ' aria-haspopup="menu"' : ''}>Résumé (PDF)</a></section>`
    + `<section id="contact"><a id="contact-resume" href="${RESUME_PATH}">Résumé (PDF)</a></section>`
    + `<button id="other" type="button">Other</button>`
    + `</main><div id="pre" inert></div>`
}

afterEach(() => {
  vi.restoreAllMocks()
  delete document.documentElement.dataset.resumeOpen
  document.body.replaceChildren()
})

it('returns a safe noop when no résumé links exist', () => {
  document.body.innerHTML = '<main><a href="https://example.com">Other</a></main>'
  const dispose = mountResumePreview(document, createVoyageEvents())
  expect(document.getElementById('resume-preview-dialog')).toBeNull()
  expect(() => dispose()).not.toThrow()
})

it('renders hand-drawn modal structure, toolbar controls, zoom clamps, fit toggle, and print action', () => {
  setupLinks()
  const events = createVoyageEvents()
  const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  const print = vi.spyOn(window, 'print').mockImplementation(() => {})
  const dispose = mountResumePreview(document, events)

  const introLink = document.getElementById('intro-resume') as HTMLAnchorElement
  const contactLink = document.getElementById('contact-resume') as HTMLAnchorElement
  const backdrop = document.querySelector<HTMLElement>('.resume-preview-backdrop')!
  const dialog = document.getElementById('resume-preview-dialog')!
  const title = document.getElementById('resume-preview-title')!
  const pageStatus = dialog.querySelector<HTMLElement>('.resume-preview-page')!
  const closeBtn = dialog.querySelector<HTMLButtonElement>('.resume-preview-close')!
  const toolbar = dialog.querySelector<HTMLElement>('.resume-preview-toolbar')!
  const zoomOutBtn = dialog.querySelector<HTMLButtonElement>('button[aria-label="Zoom out"]')!
  const zoomResetBtn = dialog.querySelector<HTMLButtonElement>('.resume-preview-btn--zoom')!
  const zoomInBtn = dialog.querySelector<HTMLButtonElement>('button[aria-label="Zoom in"]')!
  const fitBtn = dialog.querySelector<HTMLButtonElement>('.resume-preview-btn--fit')!
  const printBtn = [...dialog.querySelectorAll<HTMLButtonElement>('.resume-preview-actions button')][0]
  const openLink = dialog.querySelector<HTMLAnchorElement>('.resume-preview-actions a[target="_blank"]')!
  const downloadLink = dialog.querySelector<HTMLAnchorElement>('.resume-preview-actions a[download]')!
  const stage = dialog.querySelector<HTMLElement>('.resume-preview-stage')!
  const viewport = dialog.querySelector<HTMLElement>('.resume-preview-viewport')!
  const sheet = dialog.querySelector<HTMLElement>('.resume-preview-sheet')!
  const img = dialog.querySelector<HTMLImageElement>('.resume-preview-image')!
  const fallback = dialog.querySelector<HTMLElement>('.resume-preview-fallback')!
  const corners = [...stage.querySelectorAll('svg.resume-preview-corner')]

  expect([backdrop.hidden, dialog.className, dialog.tabIndex, dialog.getAttribute('role'), dialog.getAttribute('aria-modal'), dialog.getAttribute('aria-labelledby')])
    .toEqual([true, 'resume-preview-dialog', -1, 'dialog', 'true', 'resume-preview-title'])
  expect([title.className, title.textContent, pageStatus.textContent, closeBtn.type, closeBtn.textContent, closeBtn.getAttribute('aria-label')])
    .toEqual(['resume-preview-title', 'Joshua Peguero · Résumé', 'Page 1 of 1', 'button', 'Close', 'Close résumé preview'])
  expect([dialog.querySelector('.resume-preview-header')?.children.length, dialog.querySelector('.resume-preview-heading')?.children.length])
    .toEqual([2, 2])
  expect([toolbar.getAttribute('role'), toolbar.getAttribute('aria-label'), dialog.querySelector('.resume-preview-controls')?.children.length, dialog.querySelector('.resume-preview-actions')?.children.length])
    .toEqual(['toolbar', 'Résumé preview controls', 4, 3])
  expect([zoomOutBtn.type, zoomOutBtn.className, zoomOutBtn.textContent, zoomOutBtn.disabled])
    .toEqual(['button', 'resume-preview-btn resume-preview-btn--icon', '\u2212', false])
  expect([zoomResetBtn.type, zoomResetBtn.className, zoomResetBtn.textContent, zoomResetBtn.getAttribute('aria-label')])
    .toEqual(['button', 'resume-preview-btn resume-preview-btn--zoom', '100%', '100% Reset zoom'])
  expect([zoomInBtn.type, zoomInBtn.className, zoomInBtn.textContent, zoomInBtn.disabled])
    .toEqual(['button', 'resume-preview-btn resume-preview-btn--icon', '+', false])
  expect([fitBtn.type, fitBtn.className, fitBtn.textContent, printBtn.type, printBtn.className, printBtn.textContent, viewport.dataset.fit, viewport.style.getPropertyValue('--resume-zoom')])
    .toEqual(['button', 'resume-preview-btn resume-preview-btn--fit', 'Fit width', 'button', 'resume-preview-btn', 'Print', 'page', '1'])
  expect([openLink.className, openLink.textContent, openLink.getAttribute('href'), openLink.target, openLink.rel])
    .toEqual(['resume-preview-btn', 'Open in new tab', RESUME_PATH, '_blank', 'noopener noreferrer'])
  expect([downloadLink.className, downloadLink.textContent, downloadLink.getAttribute('href'), downloadLink.download])
    .toEqual(['resume-preview-btn resume-preview-btn--primary', 'Download PDF', RESUME_PATH, 'Joshua-Peguero-Resume.pdf'])

  expect(corners.map(svg => [svg.namespaceURI, svg.getAttribute('class'), svg.getAttribute('viewBox'), svg.getAttribute('aria-hidden')])).toEqual([
    ['http://www.w3.org/2000/svg', 'resume-preview-corner resume-preview-corner--tl', '0 0 28 28', 'true'],
    ['http://www.w3.org/2000/svg', 'resume-preview-corner resume-preview-corner--tr', '0 0 28 28', 'true'],
    ['http://www.w3.org/2000/svg', 'resume-preview-corner resume-preview-corner--bl', '0 0 28 28', 'true'],
    ['http://www.w3.org/2000/svg', 'resume-preview-corner resume-preview-corner--br', '0 0 28 28', 'true'],
  ])
  const cornerPath = corners[0].querySelector('path')!
  const cornerCircle = corners[0].querySelector('circle')!
  expect([
    cornerPath.getAttribute('d'),
    cornerPath.getAttribute('fill'),
    cornerPath.getAttribute('stroke'),
    cornerPath.getAttribute('stroke-width'),
    cornerPath.getAttribute('stroke-linecap'),
  ]).toEqual(['M3 25 C3 14 4 6 6 5 C9 4 17 3 25 3 M8 17 C8 11 11 8 17 8', 'none', 'currentColor', '2.1', 'round'])
  expect([cornerCircle.getAttribute('cx'), cornerCircle.getAttribute('cy'), cornerCircle.getAttribute('r'), cornerCircle.getAttribute('fill')])
    .toEqual(['10', '10', '1.4', 'currentColor'])

  expect([img.getAttribute('src'), img.alt, img.width, img.height, img.loading, img.decoding, sheet.textContent])
    .toEqual([null, 'Preview of Joshua Peguero’s résumé', 1700, 2200, 'lazy', 'async', ''])
  expect([fallback.hidden, fallback.getAttribute('role'), fallback.querySelector('.resume-preview-fallback-text')?.textContent])
    .toEqual([true, 'status', 'Preview image unavailable. Open or download the PDF directly.'])
  const fbDownload = fallback.querySelector<HTMLAnchorElement>('a[download]')!
  const fbOpen = fallback.querySelector<HTMLAnchorElement>('a[target="_blank"]')!
  expect([fbDownload.className, fbDownload.textContent, fbDownload.getAttribute('href'), fbDownload.download])
    .toEqual(['resume-preview-btn resume-preview-btn--primary', 'Download PDF', RESUME_PATH, 'Joshua-Peguero-Resume.pdf'])
  expect([fbOpen.className, fbOpen.textContent, fbOpen.getAttribute('href'), fbOpen.target, fbOpen.rel])
    .toEqual(['resume-preview-btn', 'Open in new tab', RESUME_PATH, '_blank', 'noopener noreferrer'])
  expect(fallback.querySelector('.resume-preview-fallback-actions')?.children.length).toBe(2)

  for (const link of [introLink, contactLink]) {
    expect([link.getAttribute('aria-haspopup'), link.getAttribute('aria-expanded'), link.getAttribute('aria-controls')])
      .toEqual(['dialog', 'false', 'resume-preview-dialog'])
  }

  // Modified and non-primary clicks bypass modal interception
  for (const init of [
    { button: 1 },
    { button: 0, metaKey: true },
    { button: 0, ctrlKey: true },
    { button: 0, shiftKey: true },
    { button: 0, altKey: true },
  ]) {
    const ev = new MouseEvent('click', { bubbles: true, cancelable: true, ...init })
    introLink.dispatchEvent(ev)
    expect([ev.defaultPrevented, backdrop.hidden]).toEqual([false, true])
  }

  // Open from Departure link
  viewport.scrollTop = 45
  viewport.scrollLeft = 20
  const closeFocus = vi.spyOn(closeBtn, 'focus')
  const openEv = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 })
  introLink.dispatchEvent(openEv)
  expect(img.getAttribute('src')).toBe('/art/resume-preview-p1.webp')
  expect([
    openEv.defaultPrevented,
    backdrop.hidden,
    document.documentElement.dataset.resumeOpen,
    introLink.getAttribute('aria-expanded'),
    contactLink.getAttribute('aria-expanded'),
    document.activeElement,
    viewport.scrollTop,
    viewport.scrollLeft,
    viewport.dataset.fit,
    viewport.style.getPropertyValue('--resume-zoom'),
  ]).toEqual([true, false, 'true', 'true', 'false', closeBtn, 0, 0, 'page', '1'])
  expect(closeFocus).toHaveBeenCalledWith({ preventScroll: true })

  // Zoom in to 200% and clamp at max
  zoomInBtn.click()
  expect([zoomResetBtn.textContent, zoomResetBtn.getAttribute('aria-label'), viewport.style.getPropertyValue('--resume-zoom'), zoomInBtn.disabled, zoomOutBtn.disabled])
    .toEqual(['125%', '125% Reset zoom', '1.25', false, false])
  // Second open call while already open is ignored without resetting zoom or opener
  contactLink.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }))
  expect([zoomResetBtn.textContent, contactLink.getAttribute('aria-expanded')]).toEqual(['125%', 'false'])

  zoomInBtn.click()
  zoomInBtn.click()
  expect([zoomResetBtn.textContent, zoomInBtn.disabled]).toEqual(['175%', false])
  zoomInBtn.click()
  expect([zoomResetBtn.textContent, viewport.style.getPropertyValue('--resume-zoom'), zoomInBtn.disabled]).toEqual(['200%', '2', true])
  // Keyboard '+' at max stays clamped at 200%
  const plusAtMax = new KeyboardEvent('keydown', { key: '+', bubbles: true, cancelable: true })
  dialog.dispatchEvent(plusAtMax)
  expect([plusAtMax.defaultPrevented, zoomResetBtn.textContent, zoomInBtn.disabled]).toEqual([true, '200%', true])

  // Reset zoom button
  zoomResetBtn.click()
  expect([zoomResetBtn.textContent, viewport.style.getPropertyValue('--resume-zoom'), zoomInBtn.disabled, zoomOutBtn.disabled])
    .toEqual(['100%', '1', false, false])

  // Zoom out to 50% and clamp at min
  zoomOutBtn.click()
  expect([zoomResetBtn.textContent, viewport.style.getPropertyValue('--resume-zoom'), zoomOutBtn.disabled]).toEqual(['75%', '0.75', false])
  zoomOutBtn.click()
  expect([zoomResetBtn.textContent, viewport.style.getPropertyValue('--resume-zoom'), zoomOutBtn.disabled]).toEqual(['50%', '0.5', true])
  // Keyboard '-' at min stays clamped at 50%
  const minusAtMin = new KeyboardEvent('keydown', { key: '-', bubbles: true, cancelable: true })
  dialog.dispatchEvent(minusAtMin)
  expect([minusAtMin.defaultPrevented, zoomResetBtn.textContent, zoomOutBtn.disabled]).toEqual([true, '50%', true])

  // Keyboard '=', '+', '-', '0', unrelated key, and modified keys
  const eqKey = new KeyboardEvent('keydown', { key: '=', bubbles: true, cancelable: true })
  dialog.dispatchEvent(eqKey)
  expect([eqKey.defaultPrevented, zoomResetBtn.textContent]).toEqual([true, '75%'])
  const plusKey = new KeyboardEvent('keydown', { key: '+', bubbles: true, cancelable: true })
  dialog.dispatchEvent(plusKey)
  expect([plusKey.defaultPrevented, zoomResetBtn.textContent]).toEqual([true, '100%'])
  const minusKey = new KeyboardEvent('keydown', { key: '-', bubbles: true, cancelable: true })
  dialog.dispatchEvent(minusKey)
  expect([minusKey.defaultPrevented, zoomResetBtn.textContent]).toEqual([true, '75%'])
  const zeroKey = new KeyboardEvent('keydown', { key: '0', bubbles: true, cancelable: true })
  dialog.dispatchEvent(zeroKey)
  expect([zeroKey.defaultPrevented, zoomResetBtn.textContent]).toEqual([true, '100%'])
  const otherKey = new KeyboardEvent('keydown', { key: 'x', bubbles: true, cancelable: true })
  dialog.dispatchEvent(otherKey)
  expect([otherKey.defaultPrevented, zoomResetBtn.textContent]).toEqual([false, '100%'])
  for (const mod of [{ ctrlKey: true, key: '+' }, { metaKey: true, key: '-' }, { altKey: true, key: '0' }]) {
    const ev = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...mod })
    dialog.dispatchEvent(ev)
    expect([ev.defaultPrevented, zoomResetBtn.textContent]).toEqual([false, '100%'])
  }

  // Fit mode toggle switches page <-> width and resets zoom to 100%
  fitBtn.click()
  expect([viewport.dataset.fit, fitBtn.textContent, zoomResetBtn.textContent]).toEqual(['width', 'Fit page', '100%'])
  zoomInBtn.click()
  expect(zoomResetBtn.textContent).toBe('125%')
  fitBtn.click()
  expect([viewport.dataset.fit, fitBtn.textContent, zoomResetBtn.textContent]).toEqual(['page', 'Fit width', '100%'])

  // Reopening after changing fit and zoom resets view to fit-page at 100%
  fitBtn.click()
  zoomInBtn.click()
  expect([viewport.dataset.fit, zoomResetBtn.textContent]).toEqual(['width', '125%'])
  closeBtn.click()
  const reload = vi.spyOn(img, 'src', 'set')
  introLink.click()
  expect(reload).not.toHaveBeenCalled()
  expect([viewport.dataset.fit, fitBtn.textContent, zoomResetBtn.textContent, viewport.style.getPropertyValue('--resume-zoom')])
    .toEqual(['page', 'Fit width', '100%', '1'])

  // Print button calls window.print
  printBtn.click()
  expect(print).toHaveBeenCalledTimes(1)

  // Close via button restores focus and scroll
  scrollTo.mockClear()
  const introFocus = vi.spyOn(introLink, 'focus')
  closeBtn.click()
  expect([backdrop.hidden, document.activeElement, introLink.getAttribute('aria-expanded'), scrollTo.mock.calls.length])
    .toEqual([true, introLink, 'false', 1])
  expect(introFocus).toHaveBeenCalledWith({ preventScroll: true })

  dispose()
})

it('traps focus in preview & fallback states, stops flythrough events, handles bus events, and restores attributes on dispose', () => {
  setupLinks(true)
  const events = createVoyageEvents()
  const unsubSpies: Array<ReturnType<typeof vi.fn>> = []
  const origOn = events.on.bind(events)
  vi.spyOn(events, 'on').mockImplementation((type, listener) => {
    const realOff = origOn(type, listener)
    const spy = vi.fn(() => realOff())
    unsubSpies.push(spy)
    return spy
  })
  const print = vi.spyOn(window, 'print').mockImplementation(() => {})
  const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  vi.spyOn(window, 'scrollX', 'get').mockReturnValue(14)
  vi.spyOn(window, 'scrollY', 'get').mockReturnValue(320)
  const dispose = mountResumePreview(document, events)

  const introLink = document.getElementById('intro-resume') as HTMLAnchorElement
  const contactLink = document.getElementById('contact-resume') as HTMLAnchorElement
  const main = document.querySelector('main')!
  const pre = document.getElementById('pre')!
  const other = document.getElementById('other') as HTMLButtonElement
  const backdrop = document.querySelector<HTMLElement>('.resume-preview-backdrop')!
  const dialog = document.getElementById('resume-preview-dialog')!
  const closeBtn = dialog.querySelector<HTMLButtonElement>('.resume-preview-close')!
  const zoomInBtn = dialog.querySelector<HTMLButtonElement>('button[aria-label="Zoom in"]')!
  const zoomOutBtn = dialog.querySelector<HTMLButtonElement>('button[aria-label="Zoom out"]')!
  const zoomResetBtn = dialog.querySelector<HTMLButtonElement>('.resume-preview-btn--zoom')!
  const fitBtn = dialog.querySelector<HTMLButtonElement>('.resume-preview-btn--fit')!
  const printBtn = [...dialog.querySelectorAll<HTMLButtonElement>('.resume-preview-actions button')][0]
  const downloadLink = dialog.querySelector<HTMLAnchorElement>('.resume-preview-actions a[download]')!
  const sheet = dialog.querySelector<HTMLElement>('.resume-preview-sheet')!
  const img = dialog.querySelector<HTMLImageElement>('.resume-preview-image')!
  const fallback = dialog.querySelector<HTMLElement>('.resume-preview-fallback')!
  const fbOpen = fallback.querySelector<HTMLAnchorElement>('a[target="_blank"]')!

  // Open from Raftel link
  contactLink.click()
  expect([backdrop.hidden, main.getAttribute('inert'), backdrop.hasAttribute('inert'), pre.hasAttribute('inert'), contactLink.getAttribute('aria-expanded')])
    .toEqual([false, '', false, true, 'true'])

  // Tab trap (preview mode): Shift+Tab from closeBtn -> downloadLink; Tab from downloadLink -> closeBtn
  const shiftFromClose = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true })
  dialog.dispatchEvent(shiftFromClose)
  expect([shiftFromClose.defaultPrevented, document.activeElement]).toEqual([true, downloadLink])

  const tabFromLast = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
  dialog.dispatchEvent(tabFromLast)
  expect([tabFromLast.defaultPrevented, document.activeElement]).toEqual([true, closeBtn])

  // Shift+Tab from dialog itself wraps to last focusable
  dialog.focus()
  const shiftFromDialog = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true })
  dialog.dispatchEvent(shiftFromDialog)
  expect([shiftFromDialog.defaultPrevented, document.activeElement]).toEqual([true, downloadLink])

  // Middle element Tab / Shift+Tab does not prevent default
  zoomResetBtn.focus()
  for (const shiftKey of [false, true]) {
    const ev = new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true })
    dialog.dispatchEvent(ev)
    expect([ev.defaultPrevented, document.activeElement]).toEqual([false, zoomResetBtn])
  }

  // Image error shows fallback panel and updates last focusable in Tab trap; load restores sheet
  img.dispatchEvent(new Event('error'))
  expect([sheet.hidden, fallback.hidden]).toEqual([true, false])
  closeBtn.focus()
  const shiftToFallback = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true })
  dialog.dispatchEvent(shiftToFallback)
  expect([shiftToFallback.defaultPrevented, document.activeElement]).toEqual([true, fbOpen])
  const tabFromFallback = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
  dialog.dispatchEvent(tabFromFallback)
  expect([tabFromFallback.defaultPrevented, document.activeElement]).toEqual([true, closeBtn])
  img.dispatchEvent(new Event('load'))
  expect([sheet.hidden, fallback.hidden]).toEqual([false, true])

  // Wheel, touchstart, touchend, keydown inside backdrop do NOT bubble to document/window
  const docSpy = vi.fn()
  const winSpy = vi.fn()
  for (const type of ['wheel', 'touchstart', 'touchend', 'keydown'] as const) {
    document.addEventListener(type, docSpy)
    window.addEventListener(type, winSpy)
  }
  dialog.dispatchEvent(new Event('wheel', { bubbles: true }))
  dialog.dispatchEvent(new Event('touchstart', { bubbles: true }))
  dialog.dispatchEvent(new Event('touchend', { bubbles: true }))
  dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
  expect([docSpy.mock.calls.length, winSpy.mock.calls.length]).toEqual([0, 0])
  for (const type of ['wheel', 'touchstart', 'touchend', 'keydown'] as const) {
    document.removeEventListener(type, docSpy)
    window.removeEventListener(type, winSpy)
  }

  // Clicking inside dialog keeps modal open; clicking backdrop closes and restores scroll & focus
  dialog.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  expect(backdrop.hidden).toBe(false)
  backdrop.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  expect([backdrop.hidden, document.documentElement.dataset.resumeOpen, main.hasAttribute('inert'), pre.hasAttribute('inert'), document.activeElement])
    .toEqual([true, undefined, false, true, contactLink])
  expect(scrollTo).toHaveBeenCalledWith(14, 320)

  // Escape closes and restores scroll & focus
  scrollTo.mockClear()
  introLink.click()
  const escEv = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
  dialog.dispatchEvent(escEv)
  expect([escEv.defaultPrevented, backdrop.hidden, document.activeElement]).toEqual([true, true, introLink])
  expect(scrollTo).toHaveBeenCalledWith(14, 320)

  // Pre-inerted main stays inert across open/close
  main.setAttribute('inert', '')
  introLink.click()
  closeBtn.click()
  expect(main.hasAttribute('inert')).toBe(true)
  main.removeAttribute('inert')

  // Event bus behavior: reduced-motion & hidden keep modal open; route & skip close restoring focus without scroll; dispose & route:select close without focus/scroll
  scrollTo.mockClear()
  introLink.click()
  events.emit('effect:cancel', { cause: 'reduced-motion' })
  events.emit('effect:cancel', { cause: 'hidden' })
  expect(backdrop.hidden).toBe(false)

  events.emit('effect:cancel', { cause: 'route' })
  expect([backdrop.hidden, document.activeElement, scrollTo.mock.calls.length]).toEqual([true, introLink, 0])

  contactLink.click()
  events.emit('effect:cancel', { cause: 'skip' })
  expect([backdrop.hidden, document.activeElement, scrollTo.mock.calls.length]).toEqual([true, contactLink, 0])

  introLink.click()
  events.emit('effect:cancel', { cause: 'dispose' })
  expect([backdrop.hidden, document.activeElement, scrollTo.mock.calls.length]).toEqual([true, closeBtn, 0])

  contactLink.click()
  events.emit('route:select', { islandId: 'intro', source: 'map' })
  expect([backdrop.hidden, document.activeElement, scrollTo.mock.calls.length]).toEqual([true, closeBtn, 0])

  // Calling route:select while already closed is a noop
  other.focus()
  events.emit('route:select', { islandId: 'about', source: 'hash' })
  expect([document.activeElement, scrollTo.mock.calls.length]).toEqual([other, 0])

  // Dispose removes DOM, restores prior attributes, and detaches listeners
  introLink.click()
  dispose()
  expect([
    backdrop.isConnected,
    document.documentElement.dataset.resumeOpen,
    main.hasAttribute('inert'),
    introLink.getAttribute('aria-haspopup'),
    introLink.hasAttribute('aria-expanded'),
    introLink.hasAttribute('aria-controls'),
    contactLink.hasAttribute('aria-haspopup'),
    contactLink.hasAttribute('aria-expanded'),
    contactLink.hasAttribute('aria-controls'),
    scrollTo.mock.calls.length,
    document.activeElement !== introLink,
  ]).toEqual([false, undefined, false, 'menu', false, false, false, false, false, 0, true])

  const afterClick = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 })
  introLink.dispatchEvent(afterClick)
  expect(afterClick.defaultPrevented).toBe(false)
  expect(unsubSpies.map(spy => spy.mock.calls.length)).toEqual([1, 1])

  // Verify aborted DOM listeners no longer react after dispose
  zoomInBtn.click()
  zoomOutBtn.click()
  zoomResetBtn.click()
  fitBtn.click()
  printBtn.click()
  closeBtn.click()
  img.dispatchEvent(new Event('error'))
  const afterKey = new KeyboardEvent('keydown', { key: '+', bubbles: true, cancelable: true })
  dialog.dispatchEvent(afterKey)
  const afterWheel = new Event('wheel', { bubbles: true })
  const stopSpy = vi.spyOn(afterWheel, 'stopPropagation')
  dialog.dispatchEvent(afterWheel)
  expect([zoomResetBtn.textContent, fitBtn.textContent, print.mock.calls.length, fallback.hidden, afterKey.defaultPrevented, stopSpy.mock.calls.length])
    .toEqual(['100%', 'Fit width', 0, true, false, 0])
})
