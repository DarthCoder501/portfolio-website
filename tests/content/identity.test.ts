// @vitest-environment jsdom
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { within } from '@testing-library/dom'
import { describe, expect, it } from 'vitest'
import { renderDocument } from '../../scripts/render'

const pitch = 'I’m Joshua, a computer science student building machine learning systems and software people use.'
const resumeHref = '/joshua-peguero-resume.pdf'
const resumeSha256 = '6e918338bbfa87e2affcaee8322e52eabeb4f89d13a4fef69282d5574bbd8fa8'

function renderIdentity() {
  const staticDocument = new DOMParser().parseFromString(renderDocument(), 'text/html')
  document.body.innerHTML = staticDocument.body.innerHTML
  const page = within(document.body)
  return {
    document,
    departure: within(page.getByRole('region', { name: 'Joshua Peguero' })),
    eastBlue: within(page.getByRole('region', { name: 'East Blue · About' })),
  }
}

describe('C01-1+ Public identity matches the owner sources', () => {
  it('renders the name, pitch, both target roles, and exact public destinations', () => {
    expect(new DOMParser().parseFromString(renderDocument(), 'text/html').doctype?.name).toBe('html')
    const { departure } = renderIdentity()
    const heading = departure.getByRole('heading', { name: 'Joshua Peguero', level: 1 })
    expect(heading.textContent).toBe('Joshua Peguero')
    expect(departure.getByText(pitch)).toBeTruthy()
    expect(departure.getByText('Target roles: AI/ML Engineering and Software Engineering.')).toBeTruthy()

    const links = within(departure.getByRole('list', { name: 'Public profiles and résumé' }))
    expect(links.getByRole('link', { name: 'Résumé (PDF)' }).getAttribute('href')).toBe(resumeHref)
    expect(links.getByRole('link', { name: /GitHub/ }).getAttribute('href')).toBe('https://github.com/DarthCoder501')
    expect(links.getByRole('link', { name: 'LinkedIn' }).getAttribute('href')).toBe('https://www.linkedin.com/in/joshua-peguero/')
  })

  it('renders the updated East Blue origin bio', () => {
    const { eastBlue } = renderIdentity()
    expect(eastBlue.queryByText(/MS\s+Transverse/i)).toBeNull()
    expect(eastBlue.getByText(/Hello there! I’m Joshua, a CS student at St\. John’s University/))
      .toHaveProperty('textContent', expect.stringContaining('incoming Software Engineering Intern at Capital One'))
    expect(eastBlue.getByText(/NeurIPS and AAAI workshops/))
      .toHaveProperty('textContent', expect.stringContaining('President of GDG on Campus and Treasurer of ACM'))
    expect(eastBlue.getByText(/greatest anime of all time \(One Piece\)/)).toBeTruthy()
  })

  it('keeps the supplied PDF byte for byte', () => {
    const bytes = readFileSync('public/joshua-peguero-resume.pdf')
    expect(bytes.subarray(0, 5).toString()).toBe('%PDF-')
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(resumeSha256)
  })
})

describe('C01-1− Identity has a usable static fallback', () => {
  it('keeps a single semantic name, including when art is removed', () => {
    const { document, departure, eastBlue } = renderIdentity()
    expect(departure.queryByRole('img', { name: /Joshua Peguero/i })).toBeNull()
    expect(departure.queryByAltText(/Joshua Peguero/i)).toBeNull()
    document.querySelectorAll('img, svg, script, [data-art-slot]').forEach(element => element.remove())
    expect(departure.getByRole('heading', { level: 1, name: 'Joshua Peguero' })).toBeTruthy()
    expect(departure.getByText(pitch)).toBeTruthy()
    expect(eastBlue.getByText(/Hello there! I’m Joshua, a CS student at St\. John’s University/)).toBeTruthy()
    expect(departure.getByRole('link', { name: 'Résumé (PDF)' }).getAttribute('href')).toBe(resumeHref)
  })
})
