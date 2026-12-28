/* Uji tool file di WebKit (mesin Safari): npx playwright test -c playwright.webkit.config.ts. Tidak berjalan di CI. */
import { defineConfig, devices } from '@playwright/test';
import dasar from './playwright.config';

export default defineConfig({ ...dasar, testMatch: ['rusak.spec.ts', 'gambar.spec.ts', 'gabung.spec.ts', 'foto.spec.ts', 'dng.spec.ts', 'kompres.spec.ts', 'ukuran.spec.ts', 'atur.spec.ts', 'cap.spec.ts', 'kecil.spec.ts', 'massal.spec.ts', 'video.spec.ts'], projects: [{ name: 'webkit', use: { ...devices['Desktop Safari'] } }] });
