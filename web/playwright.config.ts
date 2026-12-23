import { defineConfig, devices } from '@playwright/test';

/* Uji E2E berjalan pada hasil ekspor statis (jalankan `npm run build` lebih dulu).
   Bila build memakai NEXT_PUBLIC_BASE_PATH (mis. /praktisin), jalankan uji dengan nilai yang sama:
   out/ dilayani di bawah subpath itu seperti GitHub Pages, di port lain agar tidak tertukar.
   Di CI: tanpa uji ulang (uji yang tidak stabil harus terlihat gagal), test.only ditolak, dan laporan HTML beserta
   trace uji yang gagal disimpan untuk diunggah sebagai artifact. */
const CI = !!process.env.CI;
const BASE = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(/\/+$/, '');
const PORT = BASE ? 4174 : 4173;
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  fullyParallel: true,
  workers: 4,
  retries: 0,
  forbidOnly: CI,
  reporter: CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  use: { baseURL: `http://localhost:${PORT}`, acceptDownloads: true, locale: 'id-ID', timezoneId: 'Asia/Jakarta', trace: CI ? 'retain-on-failure' : 'off' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: { command: `node scripts/serve.mjs out ${PORT} ${BASE}`, port: PORT, reuseExistingServer: !CI },
});
