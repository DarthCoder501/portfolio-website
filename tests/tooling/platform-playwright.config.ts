import { defineConfig } from '@playwright/test'
import bootstrap from '../bootstrap/playwright.config.ts'

const suite = process.env.PLATFORM_SUITE
const shell = 'bootstrap/shell.spec.ts'
const staticSpecs = [
  'motion/runtime.spec.ts', 'motion/ink.spec.ts', 'motion/reverse-mountain.spec.ts',
  'tooling/*.spec.ts', 'content/identity.spec.ts', 'contact/contact.spec.ts',
  'contact/resume-preview.spec.ts', 'visual/voyage-art.spec.ts', 'visual/posters.spec.ts',
]
const servers = bootstrap.webServer

export default defineConfig({
  ...bootstrap,
  testDir: '..',
  webServer: suite === 'static' && Array.isArray(servers) ? servers.slice(0, 1) : servers,
  testMatch: suite === 'shell' ? [shell] : suite === 'static' ? staticSpecs : [shell, ...staticSpecs],
  use: { ...bootstrap.use, screenshot: 'only-on-failure' },
  projects: bootstrap.projects?.flatMap(project => project.name === 'iphone' ? [project] :
    [{ width: 1366, height: 768 }, { width: 1440, height: 900 }].map((viewport, index) =>
      ({ ...project, name: index ? `${project.name}-large` : project.name, use: { ...project.use, viewport } }))),
})
