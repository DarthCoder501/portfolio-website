// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { createVoyageEvents } from '../../src/enhance/registry'
import { mount } from '../../src/navigation/map-dialog'

const STOPS = [
  ['intro', 'Departure', 'Intro', '12%', '82%'], ['about', 'East Blue', 'About', '30%', '64%'],
  ['experience', 'Bounty Board', 'Experience', '52%', '72%'], ['projects', 'Grand Line', 'Projects', '74%', '42%'],
  ['contact', 'Raftel', 'Contact', '92%', '28%'],
] as const

const setupPage = (withPose = true) => {
  document.body.innerHTML = '<main><button id="bg" type="button">Bg</button>'
    + STOPS.map(([id]) => `<section id="${id}"><h2 id="${id}-heading">${id}</h2></section>`).join('')
    + '</main><div id="pre" inert></div>'
    + (withPose ? '<a class="log-pose" href="#voyage-route" data-island="about">Map</a>' : '')
}

afterEach(() => {
  vi.useRealTimers(); vi.restoreAllMocks(); window.location.hash = ''
  delete document.documentElement.dataset.mapOpen; document.body.replaceChildren()
})

it('N02-1+ opens via Enter/Space, renders 5 fixed stops with current marker, traps focus, and selects stops', () => {
  vi.useFakeTimers(); setupPage(true)
  const events = createVoyageEvents(); const selected = vi.fn(); events.on('route:select', selected)
  const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  const session = mount({ root: document, key: 'dialog', events })
  const pose = document.querySelector<HTMLElement>('.log-pose')!
  const backdrop = document.querySelector<HTMLElement>('.voyage-map-backdrop')!
  const dialog = document.getElementById('voyage-map-dialog')!
  const closeBtn = dialog.querySelector<HTMLButtonElement>('.voyage-map-close')!
  const svg = dialog.querySelector('svg')!; const links = [...dialog.querySelectorAll<HTMLAnchorElement>('a.voyage-map-stop')]

  expect([pose.getAttribute('role'), pose.getAttribute('aria-haspopup'), pose.getAttribute('aria-expanded'), pose.getAttribute('aria-controls')]).toEqual(['button', 'dialog', 'false', 'voyage-map-dialog'])
  expect([dialog.className, dialog.tabIndex, dialog.getAttribute('role'), dialog.getAttribute('aria-modal'), dialog.getAttribute('aria-labelledby')]).toEqual(['voyage-map-dialog', -1, 'dialog', 'true', 'voyage-map-title'])
  expect([dialog.querySelector('.voyage-map-header')?.children.length, document.getElementById('voyage-map-title')?.className, document.getElementById('voyage-map-title')?.textContent]).toEqual([2, 'voyage-map-title', 'Grand Line Voyage Map'])
  expect([closeBtn.type, closeBtn.textContent, closeBtn.getAttribute('aria-label')]).toEqual(['button', 'Close', 'Close voyage map'])
  expect([dialog.querySelector('.voyage-map-canvas')?.children.length, svg.namespaceURI, svg.getAttribute('class'), svg.getAttribute('viewBox'), svg.getAttribute('preserveAspectRatio'), svg.getAttribute('aria-hidden')]).toEqual([2, 'http://www.w3.org/2000/svg', 'voyage-map-route', '0 0 100 100', 'none', 'true'])
  expect(svg.querySelector('polyline')?.getAttribute('points')).toBe('12,82 30,64 52,72 74,42 92,28')
  expect([dialog.querySelector('ol')?.className, links[0].parentElement?.className, links[0].querySelector('.voyage-map-marker')?.getAttribute('aria-hidden'), links[0].querySelector('.voyage-map-marker')?.textContent]).toEqual(['voyage-map-stops', 'voyage-map-item', 'true', ''])
  expect(links.map(a => [a.dataset.island, a.querySelector('.voyage-map-lore')?.textContent, a.querySelector('.voyage-map-section')?.textContent, a.parentElement?.style.getPropertyValue('--stop-x'), a.parentElement?.style.getPropertyValue('--stop-y')])).toEqual(STOPS)
  expect(links.map(a => a.getAttribute('href'))).toEqual(['#intro', '#about', '#experience', '#projects', '#contact'])
  expect([links[0].getAttribute('aria-current'), links[1].getAttribute('aria-current'), links[1].querySelector<HTMLElement>('.voyage-map-current')?.textContent, links[1].querySelector<HTMLElement>('.voyage-map-current')?.hidden, links[0].querySelector<HTMLElement>('.voyage-map-current')?.hidden]).toEqual([null, 'location', 'Current stop', false, true])

  const badKey = new KeyboardEvent('keydown', { key: 'x', bubbles: true, cancelable: true })
  pose.dispatchEvent(badKey); expect([badKey.defaultPrevented, backdrop.hidden]).toEqual([false, true])
  const spaceEv = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })
  const closeFocus = vi.spyOn(closeBtn, 'focus')
  pose.dispatchEvent(spaceEv)
  expect([spaceEv.defaultPrevented, backdrop.hidden, document.activeElement, pose.getAttribute('aria-expanded')]).toEqual([true, false, closeBtn, 'true'])
  expect(closeFocus).toHaveBeenCalledWith({ preventScroll: true })

  const shiftX = new KeyboardEvent('keydown', { key: 'x', shiftKey: true, bubbles: true, cancelable: true })
  dialog.dispatchEvent(shiftX); expect([shiftX.defaultPrevented, document.activeElement]).toEqual([false, closeBtn])
  const shiftTab = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true })
  dialog.dispatchEvent(shiftTab); expect([shiftTab.defaultPrevented, document.activeElement]).toEqual([true, links[4]])
  const fwdTab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
  dialog.dispatchEvent(fwdTab); expect([fwdTab.defaultPrevented, document.activeElement]).toEqual([true, closeBtn])
  links[1].focus()
  for (const shiftKey of [false, true]) {
    const ev = new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true })
    dialog.dispatchEvent(ev); expect([ev.defaultPrevented, document.activeElement]).toEqual([false, links[1]])
  }
  dialog.focus()
  const dlgShiftTab = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true })
  dialog.dispatchEvent(dlgShiftTab); expect([dlgShiftTab.defaultPrevented, document.activeElement]).toEqual([true, links[4]])

  const poseFocus = vi.spyOn(pose, 'focus')
  const currentClick = new MouseEvent('click', { bubbles: true, cancelable: true })
  links[1].dispatchEvent(currentClick)
  expect([currentClick.defaultPrevented, backdrop.hidden, document.activeElement, pose.getAttribute('aria-expanded')]).toEqual([true, true, pose, 'false'])
  expect(poseFocus).toHaveBeenCalledWith({ preventScroll: true }); expect(scrollTo).toHaveBeenCalledWith(0, 0)
  expect(selected).toHaveBeenLastCalledWith({ islandId: 'about', source: 'map' })

  scrollTo.mockClear()
  const enterEv = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
  pose.dispatchEvent(enterEv); expect(enterEv.defaultPrevented).toBe(true)
  const heading = document.getElementById('projects-heading')!
  const headingFocus = vi.spyOn(heading, 'focus')
  const jumpClick = new MouseEvent('click', { bubbles: true, cancelable: true })
  links[3].dispatchEvent(jumpClick)
  window.dispatchEvent(new Event('hashchange'))
  expect([jumpClick.defaultPrevented, backdrop.hidden, scrollTo.mock.calls.length, document.activeElement, heading.getAttribute('tabindex')]).toEqual([false, true, 0, heading, '-1'])
  expect(headingFocus).toHaveBeenCalledWith({ preventScroll: true })
  headingFocus.mockClear(); vi.runAllTimers(); expect(headingFocus).toHaveBeenCalledTimes(1)
  expect(selected).toHaveBeenLastCalledWith({ islandId: 'projects', source: 'map' })

  window.location.hash = '#projects'; pose.click(); headingFocus.mockClear(); links[3].click()
  window.dispatchEvent(new Event('hashchange')); expect(headingFocus).not.toHaveBeenCalled()
  document.getElementById('contact-heading')!.remove(); pose.click(); links[4].click(); vi.runAllTimers()
  session.dispose?.()
})

it('N02-1− Escape/Close/backdrop restore scroll, lock background, avoid duplicate handlers, and dispose cleanly', () => {
  setupPage(false)
  const events = createVoyageEvents(); const selected = vi.fn(); events.on('route:select', selected)
  const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  let scrollYVal = 480
  vi.spyOn(window, 'scrollX', 'get').mockReturnValue(12); vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => scrollYVal)
  const emptySession = mount({ root: document, key: 'dialog', events }); emptySession.dispose?.()
  const invalidPose = document.createElement('a'); invalidPose.className = 'log-pose'; invalidPose.dataset.island = 'invalid'
  document.body.append(invalidPose)
  const invalidSession = mount({ root: document, key: 'dialog', events })
  expect(document.querySelector('a[data-island="intro"]')?.getAttribute('aria-current')).toBe('location')
  invalidSession.dispose?.(); invalidPose.remove()
  const session = mount({ root: document, key: 'dialog', events })
  const backdrop = document.querySelector<HTMLElement>('.voyage-map-backdrop')!
  const dialog = document.getElementById('voyage-map-dialog')!
  expect(dialog.querySelector('a[data-island="intro"]')?.getAttribute('aria-current')).toBe('location')
  const pose = document.createElement('a')
  pose.className = 'log-pose'; pose.href = '#voyage-route'; pose.setAttribute('role', 'link')
  document.body.append(pose)
  events.emit('island:change', { islandId: 'projects' })
  events.emit('island:change', { islandId: 'projects' })
  expect(dialog.querySelector('a[data-island="projects"]')?.getAttribute('aria-current')).toBe('location')

  const main = document.querySelector('main')!
  const clickEv = new MouseEvent('click', { bubbles: true, cancelable: true })
  pose.dispatchEvent(clickEv); scrollYVal = 999; pose.click(); scrollYVal = 480
  expect([clickEv.defaultPrevented, document.documentElement.dataset.mapOpen, main.getAttribute('inert'), backdrop.hasAttribute('inert')]).toEqual([true, 'true', '', false])
  dialog.dispatchEvent(new MouseEvent('click', { bubbles: true })); expect(backdrop.hidden).toBe(false)
  const escEv = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
  dialog.dispatchEvent(escEv)
  expect([escEv.defaultPrevented, backdrop.hidden, document.documentElement.dataset.mapOpen, main.hasAttribute('inert'), document.getElementById('pre')!.hasAttribute('inert'), document.activeElement]).toEqual([true, true, undefined, false, true, pose])
  expect(scrollTo).toHaveBeenCalledWith(12, 480)

  main.setAttribute('inert', ''); scrollTo.mockClear(); pose.click(); dialog.querySelector<HTMLButtonElement>('.voyage-map-close')!.click()
  expect([backdrop.hidden, document.activeElement, scrollTo.mock.calls.length, main.hasAttribute('inert')]).toEqual([true, pose, 1, true])
  main.removeAttribute('inert'); scrollTo.mockClear(); pose.click(); backdrop.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  expect([backdrop.hidden, document.activeElement, scrollTo.mock.calls.length]).toEqual([true, pose, 1])
  pose.click(); dialog.querySelector<HTMLAnchorElement>('a[data-island="projects"]')!.click()
  expect(selected).toHaveBeenCalledTimes(1)

  scrollTo.mockClear(); pose.click(); session.cancel?.('skip')
  expect([backdrop.hidden, document.activeElement, scrollTo.mock.calls.length]).toEqual([true, pose, 0])
  document.getElementById('bg')!.focus(); session.cancel?.('skip')
  expect(document.activeElement).toBe(document.getElementById('bg'))
  pose.click(); session.cancel?.('dispose')
  expect([backdrop.hidden, document.activeElement]).toEqual([true, dialog.querySelector('.voyage-map-close')])
  scrollTo.mockClear(); pose.click(); session.dispose?.()
  expect([backdrop.isConnected, document.documentElement.dataset.mapOpen, main.hasAttribute('inert'), pose.getAttribute('role'), pose.hasAttribute('aria-controls'), scrollTo.mock.calls.length, document.activeElement !== pose]).toEqual([false, undefined, false, 'link', false, 0, true])
  const afterClick = new MouseEvent('click', { bubbles: true, cancelable: true })
  pose.dispatchEvent(afterClick); expect(afterClick.defaultPrevented).toBe(false)
  const afterKey = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })
  pose.dispatchEvent(afterKey); expect(afterKey.defaultPrevented).toBe(false)
})
