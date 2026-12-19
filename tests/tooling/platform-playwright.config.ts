import { defineConfig } from '@playwright/test'
import bootstrap from '../bootstrap/playwright.config.ts'

export default defineConfig({
  ...bootstrap,
  testDir: '..',
  testMatch: ['bootstrap/shell.spec.ts', 'motion/runtime.spec.ts', 'motion/ink.spec.ts', 'motion/reverse-mountain.spec.ts', 'tooling/*.spec.ts', 'content/identity.spec.ts', 'contact/contact.spec.ts', 'contact/resume-preview.spec.ts', 'visual/voyage-art.spec.ts', 'visual/posters.spec.ts'],
  use: { ...bootstrap.use, screenshot: 'only-on-failure' },
  projects: bootstrap.projects?.flatMap(project => project.name === 'iphone' ? [project] :
    [{ width: 1366, height: 768 }, { width: 1440, height: 900 }].map((viewport, index) =>
      ({ ...project, name: index ? `${project.name}-large` : project.name, use: { ...project.use, viewport } }))),
})
