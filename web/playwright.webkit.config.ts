/* Uji tool gambar dan Gabung PDF di WebKit (mesin Safari): npx playwright test -c playwright.webkit.config.ts. Tidak berjalan di CI. */
import { defineConfig, devices } from '@playwright/test';
import dasar from './playwright.config';

export default defineConfig({ ...dasar, testMatch: ['gambar.spec.ts', 'gabung.spec.ts'], projects: [{ name: 'webkit', use: { ...devices['Desktop Safari'] } }] });
