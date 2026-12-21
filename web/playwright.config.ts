import { defineConfig, devices } from '@playwright/test';

/* Uji E2E berjalan pada hasil ekspor statis (jalankan `npm run build` lebih dulu). */
const PORT = 4173;
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  fullyParallel: true,
  workers: 4,
  reporter: [['list']],
  use: { baseURL: `http://localhost:${PORT}`, acceptDownloads: true, locale: 'id-ID', timezoneId: 'Asia/Jakarta' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: { command: `node scripts/serve.mjs out ${PORT}`, port: PORT, reuseExistingServer: true },
});
