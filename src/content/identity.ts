import { defineIdentity, type PublicIdentity } from './schema'

/** Authoritative résumé href (`/joshua-peguero-resume.pdf` from `public/`); phone omitted; optional fields use `undefined`. */
export const AUTHORITATIVE_RESUME_PATH = '/joshua-peguero-resume.pdf' as const

export function createPublicIdentity(): Readonly<PublicIdentity> {
  return defineIdentity({
    name: 'Joshua Peguero',
    pitch: 'I’m Joshua, a computer science student building machine learning systems and software people use.',
    pitchIsEditorialDraft: true,
    targetRoles: ['AI/ML Engineering', 'Software Engineering'],
    background: {
      hometown: 'Queens, New York', firstGenerationStudent: true, university: 'St. John’s University',
      major: 'Computer Science', gpa: '3.98', expectedGraduation: 'December 2027', featuredProjectExample: 'TheOneRec',
    },
    email: 'joshua.peguero24@my.stjohns.edu',
    links: { resume: AUTHORITATIVE_RESUME_PATH, github: 'https://github.com/DarthCoder501', linkedin: 'https://www.linkedin.com/in/joshua-peguero/' },
  })
}
export const PUBLIC_IDENTITY: Readonly<PublicIdentity> = createPublicIdentity()
