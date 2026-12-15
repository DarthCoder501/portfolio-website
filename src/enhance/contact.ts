const address = document.querySelector<HTMLElement>('#contact-address')!
const button = document.querySelector<HTMLButtonElement>('#copy-email')!
const feedback = document.querySelector<HTMLElement>('#copy-feedback')!
const manual = 'Select the email address and choose Copy.'
const copyLabel = button.textContent
let copiedTimer: number | undefined

if (typeof navigator.clipboard?.writeText === 'function') {
  const resetLabel = () => {
    button.textContent = copyLabel
    delete button.dataset.copied
    feedback.textContent = ''
  }
  button.addEventListener('click', async () => {
    button.disabled = true
    resetLabel()
    if (copiedTimer !== undefined) {
      window.clearTimeout(copiedTimer)
      copiedTimer = undefined
    }
    try {
      await navigator.clipboard.writeText(address.textContent)
      button.textContent = feedback.textContent = 'Email copied.'
      button.dataset.copied = 'true'
      copiedTimer = window.setTimeout(() => {
        resetLabel()
        copiedTimer = undefined
      }, 2400)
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
