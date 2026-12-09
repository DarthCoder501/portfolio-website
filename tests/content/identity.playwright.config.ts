import { defineConfig } from '@playwright/test'
import bootstrap from '../bootstrap/playwright.config'

export default defineConfig({
  ...bootstrap,
  testMatch: 'identity.spec.ts',
  webServer: Array.isArray(bootstrap.webServer) ? bootstrap.webServer[0] : bootstrap.webServer,
})
