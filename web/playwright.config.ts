import { defineConfig, devices } from '@playwright/test';

/* Uji E2E berjalan pada hasil ekspor statis (jalankan `npm run build` lebih dulu).
   Bila build memakai NEXT_PUBLIC_BASE_PATH (mis. /praktisin), jalankan uji dengan nilai yang sama:
   out/ dilayani di bawah subpath itu seperti GitHub Pages, di port lain agar tidak tertukar. */
const BASE = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(/\/+$/, '');
const PORT = BASE ? 4174 : 4173;
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  fullyParallel: true,
  workers: 4,
  reporter: [['list']],
  use: { baseURL: `http://localhost:${PORT}`, acceptDownloads: true, locale: 'id-ID', timezoneId: 'Asia/Jakarta' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: { command: `node scripts/serve.mjs out ${PORT} ${BASE}`, port: PORT, reuseExistingServer: true },
});
