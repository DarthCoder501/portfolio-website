import { defineConfig } from '@playwright/test'
import bootstrap from '../bootstrap/playwright.config'

export default defineConfig({
  ...bootstrap,
  testMatch: 'contact.spec.ts',
  webServer: Array.isArray(bootstrap.webServer) ? bootstrap.webServer[0] : bootstrap.webServer,
})
