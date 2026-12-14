// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest'

const email = 'joshua.peguero24@my.stjohns.edu'
const manual = 'Select the email address and choose Copy.'

beforeEach(() => {
  vi.resetModules()
  document.body.innerHTML = `<span id="contact-address">${email}</span>
    <button id="copy-email" hidden>Copy email</button><p id="copy-feedback" role="status"></p>`
})

async function mount(clipboard?: Partial<Clipboard>) {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: clipboard })
  await import('../../src/enhance/contact')
  return {
    button: document.querySelector('button')!,
    feedback: document.querySelector('[role=status]')!,
    address: document.querySelector('#contact-address')!,
  }
}

it('C04-1+ writes exactly once per activation and announces only after resolution', async () => {
  const pending = Promise.withResolvers<void>()
  const writeText = vi.fn().mockReturnValue(pending.promise)
  const { button, feedback } = await mount({ writeText })
  expect(button.hidden).toBe(false)
  expect(writeText).not.toHaveBeenCalled()
  button.click()
  button.click()
  expect(writeText.mock.calls).toEqual([[email]])
  expect(feedback.textContent).toBe('')
  pending.resolve()
  await pending.promise
  expect(feedback.textContent).toBe('Email copied.')
  expect(button.disabled).toBe(false)
  expect(button.textContent).toBe('Email copied.')

  button.click()
  expect(button.textContent).toBe('Copy email')
  expect(feedback.textContent).toBe('')
})

it('C04-1− a denied write preserves the address and allows a retry', async () => {
  const writeText = vi.fn().mockRejectedValueOnce(new DOMException('Denied', 'NotAllowedError'))
    .mockResolvedValueOnce(undefined)
  const { button, address, feedback } = await mount({ writeText })
  button.click()
  await vi.waitFor(() => expect(feedback.textContent).toBe(manual))
  expect(address.textContent).toBe(email)
  button.click()
  await vi.waitFor(() => expect(feedback.textContent).toBe('Email copied.'))
})

it.each([undefined, {}])('C04-1− missing clipboard support offers manual copy', async clipboard => {
  const { button, address, feedback } = await mount(clipboard)
  expect(button.hidden).toBe(true)
  expect(address.textContent).toBe(email)
  expect(feedback.textContent).toBe(manual)
})

it('C04-1± ships the static panel with the contact module, a hidden control and a status region', async () => {
  const { createElement } = await import('react')
  const { renderToStaticMarkup } = await import('react-dom/server')
  const { createVoyageRoute } = await import('../../src/content/route')
  const { Raftel } = await import('../../src/sections/Raftel')
  const stop = createVoyageRoute().find(stop => stop.id === 'contact')!
  document.body.innerHTML = renderToStaticMarkup(createElement(Raftel, { stop }))
  const panel = document.querySelector<HTMLElement>('#contact')!
  expect(panel.querySelector('#contact-address')?.textContent).toBe(email)
  expect(panel.querySelector<HTMLButtonElement>('#copy-email')?.hidden).toBe(true)
  expect(panel.querySelector('script[type=module]')?.getAttribute('src')).toBe('/src/enhance/contact.ts')
  expect(panel.querySelector('[role=status]')?.textContent).toBe('')
  expect(panel.style.paddingBlockEnd).toBe('4rem')
  const address = panel.querySelector<HTMLElement>('#contact-address')!
  expect([address.style.userSelect, address.style.overflowWrap]).toEqual(['text', 'anywhere'])
  expect(address.getAttribute('style')).toContain('-webkit-user-select:text')
  const layout = address.parentElement!.style
  expect([layout.display, layout.flexWrap, layout.alignItems, layout.gap])
    .toEqual(['flex', 'wrap', 'center', '0.75rem'])
  expect([...panel.querySelectorAll('a')].map(link => link.getAttribute('href'))).toEqual([
    'https://github.com/DarthCoder501', 'https://www.linkedin.com/in/joshua-peguero/', '/joshua-peguero-resume.pdf',
  ])
})
