import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  use: { baseURL: 'http://localhost:4174', locale: 'ru-RU', trace: 'retain-on-failure' },
  webServer: { command: 'npm run dev -- --port 4174 --strictPort', url: 'http://localhost:4174' },
})
