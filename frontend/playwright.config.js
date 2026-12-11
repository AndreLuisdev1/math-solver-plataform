import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  workers: 1,
  use: {
    ...devices['Desktop Chrome'],
    baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:8085',
    trace: 'retain-on-failure',
    // Os testes de conteúdo leem a lousa pronta. A escrita animada tem a própria suíte, em lousa.spec.js.
    reducedMotion: 'reduce',
  },
})
