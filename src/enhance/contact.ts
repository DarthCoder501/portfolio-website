const address = document.querySelector<HTMLElement>('#contact-address')!
const button = document.querySelector<HTMLButtonElement>('#copy-email')!
const feedback = document.querySelector<HTMLElement>('#copy-feedback')!
const manual = 'Select the email address and choose Copy.'

if (typeof navigator.clipboard?.writeText === 'function') {
  button.addEventListener('click', async () => {
    button.disabled = true
    feedback.textContent = ''
    try {
      await navigator.clipboard.writeText(address.textContent)
      feedback.textContent = 'Email copied.'
    } catch {
      feedback.textContent = manual
    } finally {
      button.disabled = false
    }
  })
  button.hidden = false
} else {
  feedback.textContent = manual
}

export {}
