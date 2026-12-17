// @vitest-environment jsdom
import { afterEach, onTestFinished, expect, it, vi } from 'vitest'
import { mountPosters } from '../../src/enhance/posters'
import { createVoyageEvents } from '../../src/enhance/registry'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(document, 'elementFromPoint')
  document.body.replaceChildren()
  delete document.documentElement.dataset.motion
  sessionStorage.clear()
})

function setup() {
  document.body.innerHTML = ['first', ''].map(id => `
    <article class="wanted-sheet"><div data-poster-portrait="${id}">
      <img><img data-poster-reveal>
    </div></article>`).join('')
  const portraits = [...document.querySelectorAll<HTMLElement>('div')]
  const [portrait, second] = portraits
  const rect = new DOMRect(10, 20, 200, 100)
  const size = { width: 200, height: 100 }
  const ready = { complete: true, width: 200 }
  const decode = vi.fn().mockResolvedValue(undefined)
  for (const el of portraits) {
    vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(rect)
    Object.defineProperties(el, {
      clientWidth: { get: () => size.width },
      clientHeight: { get: () => size.height },
    })
    Object.defineProperties(el.lastElementChild!, {
      complete: { get: () => ready.complete },
      naturalWidth: { get: () => ready.width },
      decode: { value: decode },
    })
  }
  const preference = { matches: false }
  vi.stubGlobal('matchMedia', () => preference)
  vi.stubGlobal('devicePixelRatio', 3)
  const frames = new Map<number, FrameRequestCallback>()
  let id = 0
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
    frames.set(++id, fn)
    return id
  })
  vi.stubGlobal('cancelAnimationFrame', (key: number) => frames.delete(key))
  const frame = () => {
    const pending = [...frames.values()]
    frames.clear()
    for (const fn of pending) fn(performance.now())
  }
  const clock = vi.spyOn(performance, 'now').mockReturnValue(125)
  vi.spyOn(Math, 'random').mockReturnValue(0.2)
  const trace: string[] = []
  const log = (op: string) => (...args: number[]) =>
    trace.push([op, ...args.map(n => Number(n.toFixed(4)))].join(' '))
  const ctx = {
    clearRect: log('clear'), save: log('save'), restore: log('restore'),
    beginPath: log('begin'), moveTo: log('move'), lineTo: log('line'),
    closePath: log('close'), fill: log('fill'), arc: log('arc'),
    set fillStyle(value: string) { trace.push(value) },
    set globalCompositeOperation(value: string) { trace.push(value) },
    drawImage(image: HTMLImageElement, ...args: number[]) {
      expect(image.matches('img[data-poster-reveal]')).toBe(true)
      log('image')(...args)
    },
  }
  const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockReturnValue(ctx as unknown as CanvasRenderingContext2D)
  const events = createVoyageEvents()
  const dispose = mountPosters(document, events)
  onTestFinished(dispose)
  function send(phase: string, clientX = 60, clientY = 80, pointerType = 'mouse', target = portrait) {
    target.parentElement!.dispatchEvent(Object.assign(new MouseEvent('pointer' + phase, {
      bubbles: phase === 'move', clientX, clientY,
    }), { pointerType }))
  }
  const hint = portrait.querySelector<HTMLElement>('[data-poster-ink-hint]')!
  return { portrait, second, hint, rect, size, ready, preference, decode, context, events,
    dispose, frames, frame, clock, trace, send }
}

it('draws a scaled moving mask, composites the portrait and fades the trail after exit', () => {
  const { portrait, send, frame, frames, trace, decode, context } = setup()
  expect(decode).toHaveBeenCalledTimes(2)
  expect(context).toHaveBeenCalledWith('2d')
  expect(portrait.dataset.ink).toBe('liquid')
  expect(portrait.querySelector('canvas')!.outerHTML).toMatchInlineSnapshot(`"<canvas class="liquid-reveal-canvas" aria-hidden="true"></canvas>"`)
  send('enter')
  send('move', 130, 55)
  expect(frames.size).toBe(1)
  expect(portrait.style.cssText).toBe('--ink-x: 60%; --ink-y: 35%;')
  frame()
  // Sample the outline and both kinds of drop without storing duplicate arc calls.
  expect([...new Set(trace)].join('\n')).toMatchInlineSnapshot(`
    "clear 0 0 400 200
    save
    source-over
    begin
    move 233.5619 103
    line 236.6171 123.3176
    line 225.0311 140.2888
    line 206.7472 150.1683
    line 190.6422 156.9732
    line 177.5805 165.2552
    line 163.5801 173.0132
    line 147.6 175.4018
    line 131.6924 172.6958
    line 115.5656 169.5202
    line 96.903 166.572
    line 78.1569 158.379
    line 67.7894 141.4348
    line 70.9328 120.4988
    line 81.5619 103
    line 88.428 89.4944
    line 88.0838 74.3385
    line 87.9088 55.3979
    line 95.8717 38.1348
    line 111.6302 28.3079
    line 129.7569 24.8242
    line 147.6 23.4018
    line 165.5156 24.5067
    line 181.5159 32.5729
    line 191.6735 47.7336
    line 196.9953 63.6086
    line 204.7367 75.4844
    line 219.1218 86.6756
    line 233.5619 103
    close
    #000
    fill
    arc 93.999 116.4901 74.6052 0 6.2832
    arc 252.7214 56.7891 50.5798 0 6.2832
    source-in
    image 0 0 400 200
    restore"
  `)
  expect(trace.filter(op => op.startsWith('arc'))).toHaveLength(8)
  trace.length = 0
  send('leave')
  expect(portrait.dataset.inkPointer).toBeUndefined()
  frame()
  expect([...new Set(trace)].join('\n')).toMatchInlineSnapshot(`
    "clear 0 0 400 200
    save
    source-over
    begin
    arc 95.1021 119.885 79.0626 0 6.2832
    #000
    fill
    arc 271.049 51.2591 53.6018 0 6.2832
    source-in
    image 0 0 400 200
    restore"
  `)
  for (let i = 0; i < 25; i++) frame()
  expect(frames.size).toBe(1)
  trace.length = 0
  frame()
  expect(trace).toEqual(['clear 0 0 400 200'])
  expect(frames.size).toBe(0)
})

it('bounds the trail and clamps the cursor even beyond the sheet', () => {
  const { send, frame, trace, portrait, size } = setup()
  for (let i = 0; i < 9; i++) send('down', -10, 200)
  expect(portrait.style.cssText).toBe('--ink-x: 10%; --ink-y: 90%;')
  frame()
  expect(trace.filter(op => op.startsWith('arc'))).toHaveLength(42)
  send('move', 300, 0)
  expect(portrait.style.cssText).toBe('--ink-x: 90%; --ink-y: 10%;')
  size.width = 0
  size.height = 0
  frame()
  expect(trace.at(-2)).toBe('image 0 0 1 1')
})

it('waits for complete artwork with pixels and resumes on load only while active', () => {
  const { ready, portrait, frames, frame, trace, send } = setup()
  const load = () => portrait.querySelector('img[data-poster-reveal]')!.dispatchEvent(new Event('load'))
  load()
  expect(frames.size).toBe(0)
  ready.complete = false
  send('down')
  frame()
  expect(frames.size).toBe(0)
  ready.complete = true
  ready.width = 0
  load()
  frame()
  expect(trace).toEqual([])
  ready.width = 50
  load()
  frame()
  expect(trace).toContain('image 0 0 400 200')
})

it('renders accessible decorative artwork and tracks only the portrait under the pointer', () => {
  const { hint, second, send, rect, preference, frames } = setup()
  expect(hint.outerHTML).toMatchInlineSnapshot(`"<div class="poster-ink-hint" data-poster-ink-hint="visible" aria-hidden="true"><span class="poster-ink-hint-badge"><svg class="poster-ink-hint-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" focusable="false" aria-hidden="true"><path d="M12 3.2 C12 3.2 7.2 9.1 7.2 13.1 A4.8 4.8 0 0 0 16.8 13.1 C16.8 9.1 12 3.2 12 3.2 Z" fill="#251e1a" stroke="#251e1a" stroke-width="1.6" stroke-linejoin="round"></path><path d="M10.4 13.4 C10.4 12.1 11.4 11.2 12.6 11.4 C13.7 11.6 14.1 12.8 13.4 13.8 C12.8 14.6 11.5 14.7 10.8 14" stroke="#faf1da" stroke-width="1.4" stroke-linecap="round"></path><path d="M5.2 18.6 C7.4 20.5 16.6 20.5 18.8 18.6" stroke="#251e1a" stroke-width="1.7" stroke-linecap="round"></path><circle cx="18.2" cy="7.2" r="1.4" fill="#251e1a"></circle></svg></span><span class="poster-ink-hint-copy"><span class="poster-ink-hint-fine">Swirl to ink</span><span class="poster-ink-hint-coarse">Touch &amp; drag to ink</span></span></div>"`)
  expect(hint.querySelector('svg')!.namespaceURI).toBe('http://www.w3.org/2000/svg')
  const active = () => document.querySelector('[data-poster-ink-hint-active]')
  preference.matches = true
  send('move')
  expect(frames.size).toBe(0)
  expect(active()).toBeNull()
  preference.matches = false
  document.documentElement.dataset.motion = 'reduced'
  send('down')
  expect(active()).toBeNull()
  delete document.documentElement.dataset.motion
  for (const [x,y] of [[10,20],[210,120]]) {
    send('enter', x, y)
    expect(active()).toBe(hint)
    send('leave')
    expect(active()).toBeNull()
  }
  for (const [x,y] of [[9,60],[211,60],[60,19],[60,121]]) {
    send('move', x, y)
    expect(active()).toBeNull()
  }
  send('down', 60, 80, 'touch', second)
  expect(active()?.parentElement).toBe(second)
  expect(document.querySelectorAll('[data-poster-ink-hint-active]')).toHaveLength(1)
  send('cancel', 60, 80, 'touch', second)
  expect(active()).toBeNull()
  rect.width = 0
  send('move', 10, 80)
  expect(active()).toBeNull()
  rect.width = 200
  rect.height = 0
  send('move', 60, 20)
  expect(active()).toBeNull()
})

it('dismisses once after two touch holds even if storage is blocked', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw Error() })
  const save = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw Error() })
  const { send, hint, portrait, clock, frames } = setup()
  const touch = (phase: string) => send(phase, 50, 60, 'touch')
  touch('enter')
  expect(frames.size).toBe(0)
  for (const time of [0, 500]) {
    clock.mockReturnValue(time)
    touch('down')
    expect(hint.dataset.posterInkHintActive).toBe('')
    clock.mockReturnValue(time + 300)
    touch('up')
    expect(portrait.dataset.inkPointer).toBeUndefined()
    expect(hint.dataset.posterInkHintActive).toBeUndefined()
  }
  send('move')
  expect(hint.dataset.posterInkHint).toBe('dismissed')
  expect(save).toHaveBeenCalledExactlyOnceWith('voyage-poster-ink-discovered', '1')
})

it('settles active effects and removes listeners and pending frames on disposal', () => {
  const { send, events, frames, portrait, second, hint, trace } = setup()
  send('move')
  second.parentElement!.setAttribute('inert', '')
  document.dispatchEvent(new Event('voyage:progress'))
  expect(hint.dataset.posterInkHintActive).toBe('')
  portrait.parentElement!.setAttribute('inert', '')
  document.dispatchEvent(new Event('voyage:progress'))
  expect(hint.dataset.posterInkHintActive).toBeUndefined()
  expect(frames.size).toBe(0)
  send('down')
  send('up')
  events.emit('motion:change', { reduced: false })
  expect(portrait.dataset.inkPointer).toBe('')
  for (const settle of [
    () => events.emit('motion:change', { reduced: true }),
    () => events.emit('visibility:change', { hidden: true }),
    () => events.emit('route:select', { islandId: 'intro', source: 'map' }),
    () => events.emit('effect:cancel', { cause: 'skip' }),
  ]) {
    send('move')
    expect(frames.size).toBe(1)
    expect(settle()).toBe(0)
    expect(frames.size).toBe(0)
    expect(hint.isConnected).toBe(true)
    expect(hint.dataset.posterInkHintActive).toBeUndefined()
    expect(portrait.style.cssText).toBe('')
    expect(portrait.dataset.inkPointer).toBeUndefined()
  }
  expect(trace).toContain('clear 0 0 300 150')
  window.dispatchEvent(new Event('scroll'))
  events.emit('effect:cancel', { cause: 'dispose' })
  send('move')
  expect(frames.size).toBe(0)
  expect(document.querySelector('canvas, .poster-ink-hint')).toBeNull()
  expect(portrait.dataset.ink).toBeUndefined()
})

it('coalesces scroll reveals and resets discovery only when entering another sheet', () => {
  const { send, portrait, second, hint, frames, frame } = setup()
  const hit = vi.fn().mockReturnValue(portrait)
  Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: hit })
  const scroll = () => window.dispatchEvent(new Event('scroll'))
  send('move', 60, 80, 'touch')
  scroll()
  expect(frames.size).toBe(1)
  send('move')
  scroll()
  scroll()
  expect(frames.size).toBe(2)
  frame()
  expect(hit).toHaveBeenCalledExactlyOnceWith(60, 80)
  expect(hint.dataset.posterInkHintActive).toBe('')
  hit.mockReturnValue(second)
  scroll()
  frame()
  expect(second.dataset.inkPointer).toBe('')
  expect(document.querySelector('[data-poster-ink-hint-active]')).toBeNull()
  scroll()
  document.documentElement.dispatchEvent(new Event('pointerleave'))
  frame()
  scroll()
  expect(frames.size).toBe(2)
  expect(hit).toHaveBeenCalledTimes(2)
})

it('handles missing artwork, standalone portraits and unavailable canvas contexts', () => {
  document.body.innerHTML = `
    <div data-poster-portrait><img></div>
    <div data-poster-portrait><img data-poster-reveal></div>
    <section data-poster-portrait><img><img data-poster-reveal></section>`
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => { throw Error() })
  const portrait = document.querySelector('section')!
  vi.spyOn(portrait, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 100))
  const dispose = mountPosters(document, createVoyageEvents())
  expect(document.querySelectorAll('[data-poster-ink-hint]')).toHaveLength(1)
  expect(portrait.dataset.ink).toBe('sketch')
  portrait.dispatchEvent(new PointerEvent('pointermove', { clientX: 50, clientY: 50 }))
  expect(portrait.querySelector('[data-poster-ink-hint-active]')).toBeTruthy()
  dispose()
})

it('resizes a single dimension at a time and keeps the cursor after the drops expire', () => {
  const { size, send, frame, trace, frames } = setup()
  vi.stubGlobal('devicePixelRatio', 1.25)
  send('move')
  frame()
  expect(trace.at(-2)).toBe('image 0 0 250 125')
  size.width = 201
  frame()
  expect(trace.at(-2)).toBe('image 0 0 251 125')
  size.height = 102
  frame()
  expect(trace.at(-2)).toBe('image 0 0 251 128')
  for (let i = 0; i < 66; i++) frame()
  expect(trace.at(-2)).toBe('image 0 0 251 128')
  trace.length = 0
  frame()
  expect(trace.some(op => op.startsWith('arc'))).toBe(false)
  expect(trace.some(op => op.startsWith('move'))).toBe(true)
  expect(frames.size).toBe(1)
})

it('listens passively for nested scrolling and forgets the prior sheet on route changes', () => {
  const listen = vi.spyOn(window, 'addEventListener')
  const { send, frame, hint, portrait, events } = setup()
  expect(listen).toHaveBeenCalledWith('scroll', expect.any(Function),
    expect.objectContaining({ capture: true, passive: true, signal: expect.any(AbortSignal) }))
  const hit = vi.fn().mockReturnValue(null)
  Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: hit })
  const scroll = () => {
    portrait.dispatchEvent(new Event('scroll'))
    frame()
  }
  send('move')
  scroll()
  expect(hint.dataset.posterInkHintActive).toBe('')
  hit.mockReturnValue(portrait)
  scroll()
  expect(hint.dataset.posterInkHintActive).toBeUndefined()
  send('move')
  events.emit('visibility:change', { hidden: true })
  expect(portrait.dataset.inkPointer).toBeUndefined()
  scroll()
  expect(portrait.dataset.inkPointer).toBe('')
  hit.mockReturnValue(document.body)
  scroll()
  document.dispatchEvent(new PointerEvent('pointermove', { clientX: 44, clientY: 66 }))
  scroll()
  expect(hit).toHaveBeenLastCalledWith(44, 66)
})

it('restores the discovery setting from a previous page load', async () => {
  sessionStorage.setItem('voyage-poster-ink-discovered', '1')
  vi.resetModules()
  const { INK_HINT_STORAGE_KEY } = await import('../../src/motion/ink')
  expect(INK_HINT_STORAGE_KEY).toBe('voyage-poster-ink-discovered')
  expect(setup().hint.dataset.posterInkHint).toBe('dismissed')
})

it('skips empty frames and avoids reallocating an unchanged canvas', () => {
  const { send, frame, frames, rect, portrait } = setup()
  rect.width = 0
  send('move')
  rect.width = 200
  rect.height = 0
  send('move')
  expect(frames.size).toBe(0)
  expect(portrait.style.cssText).toBe('')
  rect.height = 100
  const canvas = portrait.querySelector('canvas')!
  const resize = vi.spyOn(canvas, 'width', 'set')
  send('move')
  frame()
  frame()
  expect(resize).toHaveBeenCalledTimes(1)
})

it('clears the trail after a cancelled touch while artwork is pending', () => {
  const { send, ready, portrait, frames, frame, trace } = setup()
  ready.complete = false
  send('down', 50, 60, 'touch')
  frame()
  expect(frames.size).toBe(0)
  ready.complete = true
  send('cancel', 50, 60, 'touch')
  expect(portrait.dataset.inkPointer).toBeUndefined()
  expect(frames.size).toBe(1)
  frame()
  expect(trace.some(op => op.startsWith('move'))).toBe(false)
})

it('releases voyage listeners and cancels only pending animation frames', () => {
  const { send, events, dispose, portrait, frames, trace } = setup()
  const cancel = vi.spyOn(globalThis, 'cancelAnimationFrame')
  events.emit('visibility:change', { hidden: true })
  expect(cancel).not.toHaveBeenCalled()
  send('move')
  dispose()
  expect(frames.size).toBe(0)
  expect(portrait.style.cssText).toBe('')
  trace.length = 0
  events.emit('visibility:change', { hidden: true })
  expect(trace).toEqual([])
})

it('resets the active cursor before an image finishes loading', () => {
  const { send, events, portrait, frames } = setup()
  send('move')
  events.emit('visibility:change', { hidden: true })
  portrait.querySelector('[data-poster-reveal]')!.dispatchEvent(new Event('load'))
  expect(frames.size).toBe(0)
})

it('ignores sheets without artwork and bursts on scroll entry into mounted sheets', () => {
  const { portrait, frame, trace } = setup()
  const sheet = document.createElement('article')
  sheet.className = 'wanted-sheet'
  const hit = vi.fn().mockReturnValueOnce(sheet).mockReturnValue(portrait)
  Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: hit })
  document.dispatchEvent(new PointerEvent('pointermove', { clientX: 44, clientY: 66 }))
  for (let i = 0; i < 2; i++) {
    window.dispatchEvent(new Event('scroll'))
    frame()
  }
  frame()
  expect(trace.filter(op => op.startsWith('arc'))).toHaveLength(6)
})

it('shares active state across copies of a named poster but keeps unnamed portraits independent', () => {
  document.body.innerHTML = ['copy', 'copy', '', ''].map(id =>
    `<div data-poster-portrait="${id}"><img><img data-poster-reveal></div>`).join('')
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  const portraits = [...document.querySelectorAll('div')]
  for (const portrait of portraits) {
    vi.spyOn(portrait, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 100))
  }
  const dispose = mountPosters(document, createVoyageEvents())
  onTestFinished(dispose)
  const active = () => portraits.map(el => el.querySelector('[data-poster-ink-hint-active]') !== null)
  const enter = new PointerEvent('pointerenter', { clientX: 25, clientY: 50 })
  portraits[0].dispatchEvent(enter)
  expect(active()).toEqual([true, true, false, false])
  portraits[2].dispatchEvent(enter)
  expect(active()).toEqual([false, false, true, false])
})
