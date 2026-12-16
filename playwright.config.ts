import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './tests',
  outputDir: './node_modules/.cache/test-results',
  use: { baseURL: 'http://127.0.0.1:5196', browserName: 'chromium', hasTouch: true, reducedMotion: 'reduce' },
  webServer: { command: 'npm run preview', url: 'http://127.0.0.1:5196', reuseExistingServer: true },
})
